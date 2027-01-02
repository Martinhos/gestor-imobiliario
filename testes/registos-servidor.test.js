// Os registos do servidor (Workers Logs, KAN-484): a configuração dos dois
// ambientes, o que o worker lá escreve e o scripts/registos.mjs, que os lê.
// A conta da Cloudflare nunca é chamada: as respostas são inventadas.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { limparRegisto, registarErro, recordReport } from '../worker/src/lib/relatos.js';
import { rateLimit } from '../worker/src/lib/limites.js';
import { ambiente } from './lib/api.js';
import { correr, lerArgumentos, linhaDe, tokenDosRegistos } from '../scripts/registos.mjs';

const RAIZ = new URL('../', import.meta.url);
const ler = (f) => readFileSync(new URL(f, RAIZ), 'utf8').replace(/\r\n/g, '\n');

/* As secções de um wrangler.toml, com os pares simples (sem listas de várias linhas).
   Recebe: texto — o ficheiro. Devolve: {'nome.da.secção': {chave: valor em texto}}. */
function seccoes(texto) {
  const s = { '': {} };
  let onde = '';
  for (const l of texto.split('\n')) {
    const t = l.trim();
    if (!t || t.startsWith('#')) continue;
    const cab = t.match(/^\[\[?([\w.]+)\]\]?$/);
    if (cab) { onde = cab[1]; s[onde] = s[onde] || {}; continue; }
    const par = t.match(/^([\w.]+)\s*=\s*(.+)$/);
    if (par) s[onde][par[1]] = par[2];
  }
  return s;
}

/* O que o console escreve enquanto fn corre.
   Recebe: fn — função (pode devolver promessa). Devolve: promessa da lista dos primeiros argumentos. */
async function registoDe(fn) {
  const antes = console.error;
  const vistos = [];
  console.error = (...a) => vistos.push(a.length === 1 ? a[0] : a);
  try { await fn(); } finally { console.error = antes; }
  return vistos;
}

describe('KAN-484: os registos ligados sem gravar quem pediu', () => {
  const s = seccoes(ler('wrangler.toml'));

  for (const [nome, pre] of [['produção', ''], ['dev', 'env.dev.']]) {
    test(nome + ': ligados, sem o registo por pedido (que leva o IP e os cabeçalhos) e com os parâmetros dos endereços fora', () => {
      const logs = s[pre + 'observability.logs'];
      assert.ok(logs, 'o bloco dos registos existe neste ambiente');
      assert.equal(logs.enabled, 'true');
      assert.equal(logs.invocation_logs, 'false', 'por omissão vem ligado e grava o cf-connecting-ip');
      assert.equal(logs.head_sampling_rate, '1', 'um erro não pode calhar fora da amostra');
      assert.equal(s[pre + 'observability'].redact_query_string, 'true', 'por omissão o que vem depois do «?» fica guardado');
      assert.equal(s[pre + 'observability.traces'].enabled, 'false');
      assert.equal(s[pre + 'observability.issues'].enabled, 'false');
    });
  }

  test('nada sai da Cloudflare: nem logpush, nem tail consumers, nem destinos', () => {
    const w = ler('wrangler.toml').split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
    assert.doesNotMatch(w, /^\s*(logpush|tail_consumers|destinations)\b/m);
    assert.doesNotMatch(w, /\[\[?[\w.]*tail_consumers/);
  });
});

describe('KAN-484: a função que limpa', () => {
  const HEX = 'ab12'.repeat(16);
  const casos = [
    ['um email', 'resend 422: Invalid `to` field: ana.silva+x@exemplo.pt', /ana|exemplo\.pt/, /resend 422/],
    ['um IPv4', 'limite de 203.0.113.77 atingido', /203\.0/, /limite de \(ip\) atingido/],
    ['um IPv6', 'veio de 2001:db8:85a3::8a2e:370:7334 agora', /2001|7334/, /veio de \(ip\) agora/],
    ['um NIF', 'NIF 123456789 inválido', /123456789/, /NIF \(número\) inválido/],
    ['um telemóvel em grupos', 'telefone 912 345 678 repetido', /912|678/, /repetido/],
    ['um IBAN', 'iban PT50 0002 0123 1234 5678 9015 4 mau', /0002|9015/, /mau/],
    ['um token de 64 hexadecimais', 'chave ' + HEX, /ab12/, /chave \(token\)/],
    ['um token hexadecimal curto', 'chave ab12cd34ef56ab78 gasta', /ab12/, /chave \(token\) gasta/],
    ['uma chave em base64', 'chave Xk3_vT9-qLmZ0pRs7WuYbN2c gasta', /Xk3|YbN/, /chave \(token\) gasta/],
    ['um JWT', 'token ' + ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'dozjgNryP4J3jVmNHl0w5N'].join('.'), /eyJ|dozj/, /^token /],
    ['um cabeçalho de autorização', 'mandou Bearer abc.def', /abc/, /Bearer …/],
    ['o valor de um parâmetro', 'GET /?repor=segredo&x=1', /segredo|x=1/, /\?repor=…&x=…/],
    ['uma ligação de convite', 'GET /api/convite/' + HEX, /ab12/, /\/api\/convite\/…/],
    ['o id de um registo', 'casa 3f2504e0-4f89-41d3-9a0c-0305e82c3301 sem dono', /3f2504e0/, /casa \(id\) sem dono/],
    ['o id de uma conta', 'conta K7QM2XWP sem base', /K7QM2XWP/, /conta \(conta\) sem base/],
  ];
  for (const [nome, entra, naoPode, temDe] of casos) {
    test('tira ' + nome + ' e deixa o resto', () => {
      const sai = limparRegisto(entra);
      assert.doesNotMatch(sai, naoPode);
      assert.match(sai, temDe);
    });
  }

  test('o JSON.parse cita o que não leu: o texto da pessoa não passa', () => {
    let erro;
    try { JSON.parse('Maria Silva, Rua das Flores'); } catch (e) { erro = e; }
    assert.match(erro.message, /Maria/, 'controlo: a mensagem do motor leva mesmo o texto');
    const sai = limparRegisto(erro);
    assert.doesNotMatch(sai, /Maria|Silva|Flores/);
    assert.match(sai, /^SyntaxError: /);
  });

  test('de um erro fica o nome e a mensagem, nunca a pilha nem os campos; de outro objeto, nada', () => {
    const e = Object.assign(new TypeError('falhou a leitura'), { corpo: 'Maria', stack: 'at segredo' });
    assert.equal(limparRegisto(e), 'TypeError: falhou a leitura');
    assert.equal(limparRegisto(new Error('a base não responde')), 'a base não responde');
    assert.equal(limparRegisto({ nome: 'Maria', nif: '1' }), '(sem mensagem)');
    assert.equal(limparRegisto(null), '(sem mensagem)');
  });

  test('uma mensagem normal da base passa inteira, e uma enorme é cortada depois de limpa', () => {
    for (const m of ['D1_ERROR: UNIQUE constraint failed: users.email: SQLITE_CONSTRAINT', "Cannot read properties of undefined (reading 'house_id')",
      'D1_ERROR: no such column: conta_apagada_em at offset 120: SQLITE_ERROR']) assert.equal(limparRegisto(m), m);
    const longa = limparRegisto('x '.repeat(145) + 'ana@exemplo.pt ' + 'y '.repeat(400));
    assert.equal(longa.length, 300);
    assert.doesNotMatch(longa, /ana@/, 'cortar antes de limpar deixava meio endereço');
  });

  test('registarErro escreve uma linha só, limpa dos dois lados', async () => {
    const v = await registoDe(() => registarErro('equipa.recuperar', new Error('sem rota para ana@exemplo.pt')));
    assert.deepEqual(v, ['equipa.recuperar: sem rota para (email)']);
  });
});

describe('KAN-484: o que os relatos e os limites deixam nos registos', () => {
  const semBase = { DB: { prepare: () => ({ bind: () => ({ first: async () => null, run: async () => ({}) }), first: async () => null, all: async () => ({ results: [] }) }) } };
  const ctx = { waitUntil() {} };

  test('um erro do servidor leva a mensagem e o contexto limpos, e não diz de quem foi', async () => {
    const v = await registoDe(() => recordReport(semBase, ctx, 'server', 'falhou para ana@exemplo.pt', 'pilha', 'K7QM2XWP',
      { versao: 161, contexto: 'GET /api/casas/3f2504e0-4f89-41d3-9a0c-0305e82c3301' }));
    assert.deepEqual(v, [{ relato: 'server', msg: 'falhou para (email)', contexto: 'GET /api/casas/(id)', versao: '161' }]);
  });

  test('um relato do browser deixa só a categoria: a mensagem é texto de fora', async () => {
    const v = await registoDe(() => recordReport(semBase, ctx, 'client', 'Maria Silva, Rua das Flores', '', 'K7QM2XWP', { versao: 'Maria', contexto: 'ecrã Maria' }));
    assert.deepEqual(v, [{ relato: 'client' }]);
  });

  test('um limite atingido diz qual foi, sem a conta nem o IP', async () => {
    for (const chave of ['login:203.0.113.77', 'acct:K7QM2XWP', 'nova:203.0.113.77']) {
      const env = ambiente();
      const v = await registoDe(async () => { await rateLimit(env, chave, 1, 900); await rateLimit(env, chave, 1, 900); });
      assert.equal(v.length, 1, chave + ': uma linha por janela');
      assert.deepEqual(Object.keys(v[0]), ['relato', 'limite']);
      assert.ok(v[0].limite, 'um prefixo que a lista não tem também diz alguma coisa');
      assert.doesNotMatch(JSON.stringify(v[0]), /203\.0|K7QM2XWP/);
    }
  });
});

/* Os console.* do código do worker, com os argumentos.
   Devolve: [{f, l, args}] — ficheiro, linha e o texto dos argumentos numa linha só. */
function consolas() {
  const out = [];
  const ver = (d) => {
    for (const e of readdirSync(new URL(d, RAIZ), { withFileTypes: true })) {
      const f = join(d, e.name).replace(/\\/g, '/');
      if (e.isDirectory()) { ver(f + '/'); continue; }
      if (!f.endsWith('.js') || f.endsWith('docs-gerados.js')) continue;
      // os comentários saem com as linhas no sítio
      const t = ler(f).replace(/(^|\s)\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/^\s*\/\/.*$/gm, '');
      for (const m of t.matchAll(/\bconsole\s*(?:\.\s*\w+|\[[^\]]*\])\s*(?:\(|(?=[^\s(]))/g)) {
        const ini = m.index + m[0].length;
        let i = ini, n = 1, aspas = '';
        for (; i < t.length && n; i++) {
          const c = t[i];
          if (aspas) { if (c === '\\') i++; else if (c === aspas) aspas = ''; } else if (/['"`]/.test(c)) aspas = c; else if (c === '(') n++; else if (c === ')') n--;
        }
        out.push({ f: f.replace('worker/src/', ''), l: t.slice(0, m.index).split('\n').length,
          args: m[0].endsWith('(') ? t.slice(ini, i - 1).replace(/\s+/g, ' ').trim() : '(a função passada sem ser chamada)' });
      }
    }
  };
  ver('worker/src/');
  return out;
}

// o nome de um erro, sem a mensagem
const SO_O_NOME = "String((e && e.name) || 'Error').slice(0, 40)";
/* Os que não são só texto fixo e foram vistos um a um: o que lá vai é o nome
   de um erro, um código HTTP ou uma palavra de uma lista fechada. */
const VISTOS = new Set([
  'limparRegisto(onde) + \': \' + limparRegisto(erro)',
  "nosso ? { relato: categoria, msg: limparRegisto(msg), contexto: limparRegisto(contexto), versao: limparRegisto(versao || '') } : { relato: categoria }",
  "{ relato: 'seguranca', limite: rotuloDoLimite(key) || 'um limite sem nome' }",
  "'foto da Google: ' + f.motivo",
  "'sino: o registo das mudanças falhou (' + " + SO_O_NOME + " + ')'",
  "'sino: o registo da notificação falhou (' + " + SO_O_NOME + " + ')'",
  "'calculadora do guia (' + " + SO_O_NOME + " + ')'",
  "'FCM: envio falhou (' + " + SO_O_NOME + " + ')'",
  "'FCM: envio falhou (' + (r ? 'HTTP ' + r.status + codigoDoErro(j) : 'sem resposta') + ')'",
  "'FCM: a Google recusou a conta de serviço (HTTP ' + r.status + codigoDoErro(j) + ')'",
  "'Web Push: o serviço recusou o envio (HTTP ' + Number(r.status) + ')'",
  "'mcp ' + m + ' ' + (ferramenta || '-') + ' ' + estado + ' ' + cliente",
]);
const soTexto = (args) => /^(?:'(?:[^'\\]|\\.)*'[\s+,]*)+$/.test(args);
// chamadas por trocar: nenhuma
const POR_TROCAR = {};

describe('KAN-484: o que o worker pode escrever num console.*', () => {
  test('texto fixo, ou o registarErro: um erro inteiro, um campo de uma pessoa ou uma mensagem por limpar não passam', () => {
    const todos = consolas();
    assert.ok(todos.length >= 15, 'controlo: a procura acha os que existem (' + todos.length + ')');
    const maus = {};
    for (const c of todos) if (!soTexto(c.args) && !VISTOS.has(c.args)) (maus[c.f] = maus[c.f] || []).push(c.f + ':' + c.l + '  ' + c.args);
    for (const [f, l] of Object.entries(maus)) {
      assert.ok(l.length <= (POR_TROCAR[f] || 0), 'usa o registarErro de lib/relatos.js, que limpa:\n' + l.join('\n'));
    }
  });

  test('a regra apanha o que não pode entrar', () => {
    for (const mau of ["'API error', e", "'x', e && e.message", "'x: ' + me.email", 'JSON.stringify(corpo)', "{ relato: 'server', quem: userId }", "'x ' + e.stack", '`x ${url}`', "'pedido', request.headers.get('Cookie')"]) {
      assert.ok(!soTexto(mau) && !VISTOS.has(mau), mau);
    }
    assert.ok(soTexto("'a base não responde'") && soTexto("'a', 'b'"));
  });
});

/* ------------------------------------------------ scripts/registos.mjs */

// um evento como a API o devolve (os campos da documentação), com valores inventados
const EVENTO = { dataset: 'cloudflare-workers', timestamp: Date.UTC(2027, 0, 1, 12, 0, 0), source: { level: 'error', message: 'rasto: poda: a base não responde' },
  $metadata: { id: '01KE', requestId: 'R1', service: 'gestor-imobiliario-dev', level: 'error', message: 'rasto: poda: a base não responde' },
  $workers: { scriptName: 'gestor-imobiliario-dev', outcome: 'ok', eventType: 'fetch', requestId: 'R1', scriptVersion: { id: '11112222-3333-4444-8555-666677778888' } } };
const resposta = (evs) => ({ success: true, errors: [], result: { events: { count: evs.length, events: evs } } });

/* Corre o script contra uma Cloudflare de faz-de-conta.
   Recebe: argv; responder — (url, corpo) → {estado, corpo}.
   Devolve: promessa de {codigo, saida, pedidos}. */
async function correrCom(argv, responder) {
  const saida = [], pedidos = [];
  const codigo = await correr(lerArgumentos(argv), { token: 'segredo-do-token', agora: EVENTO.timestamp + 1000, ambiente: {},
    escrever: (l) => saida.push(l),
    pedir: async (url, token, corpo) => { pedidos.push({ url, corpo }); return /\/accounts$/.test(url) ? { estado: 200, corpo: { result: [{ id: 'conta1' }] } } : responder(url, corpo); } });
  return { codigo, saida: saida.join('\n'), pedidos };
}

describe('KAN-484: o scripts/registos.mjs', () => {
  test('pede só os registos do worker escolhido, na janela escolhida, e mostra-os numa linha', async () => {
    const r = await correrCom(['--dev', '--horas', '2'], () => ({ estado: 200, corpo: resposta([EVENTO]) }));
    assert.equal(r.codigo, 0);
    const q = r.pedidos[1];
    assert.match(q.url, /\/accounts\/conta1\/workers\/observability\/telemetry\/query$/);
    assert.deepEqual(q.corpo.parameters.filters, [{ key: '$metadata.service', operation: 'eq', type: 'string', value: 'gestor-imobiliario-dev' }]);
    assert.equal(q.corpo.timeframe.to - q.corpo.timeframe.from, 2 * 3600000);
    assert.match(r.saida, /error {2}11112222 {2}rasto: poda: a base não responde/);
    assert.doesNotMatch(r.saida, /segredo-do-token/);
  });

  test('sem alvo lê a produção e o dev; uma opção desconhecida ou fora dos 7 dias é recusada', () => {
    assert.deepEqual(lerArgumentos([]).alvos, ['prod', 'dev']);
    assert.equal(lerArgumentos(['--prod', '--horas=168']).horas, 168);
    for (const mau of [['--local'], ['--horas', '169'], ['--horas', '0'], ['--horas'], ['--limite', '2001']]) assert.throws(() => lerArgumentos(mau), { codigo: 2 });
  });

  test('uma exceção que ninguém apanhou não passou pela limpeza do worker: limpa-se ao mostrar', () => {
    const l = linhaDe({ ...EVENTO, source: {}, $metadata: { level: 'error', error: 'sem rota para ana@exemplo.pt' }, $workers: { ...EVENTO.$workers, outcome: 'exception' } });
    assert.match(l, /\[exception\] {2}sem rota para \(email\)/);
  });

  test('sem permissão diz a que falta e onde ver no painel; uma resposta que não se percebe não passa por «sem registos»', async () => {
    const sem = { estado: 403, corpo: { success: false, errors: [{ code: 10000, message: 'Authentication error' }] } };
    await assert.rejects(correrCom(['--prod'], () => sem), /Workers Observability · Read[\s\S]*CF_REGISTOS_TOKEN[\s\S]*Workers & Pages › gestor-imobiliario › Observability/);
    await assert.rejects(correrCom(['--prod'], () => ({ estado: 200, corpo: { success: true, result: {} } })), /não traz a lista/);
    await assert.rejects(correrCom(['--prod'], () => ({ estado: 429, corpo: null })), /5 minutos/);
  });

  test('o token é o da variável própria, depois o guardado no Windows, e só no fim a sessão do wrangler', () => {
    const nunca = () => assert.fail('não se devia ter ido buscar');
    assert.equal(tokenDosRegistos({ CF_REGISTOS_TOKEN: ' so-leitura\r\n' }, nunca, nunca), 'so-leitura');
    assert.equal(tokenDosRegistos({}, () => 'do-windows', nunca), 'do-windows');
    assert.equal(tokenDosRegistos({ CF_REGISTOS_TOKEN: '', CLOUDFLARE_API_TOKEN: 'outro' }, () => '', () => 'da-sessao'), 'da-sessao');
    assert.throws(() => tokenDosRegistos({}, () => '', () => { throw new Error('sem sessão'); }), /sem sessão/);
  });

  test('--privacidade: acha o IP, o browser, os cabeçalhos e o parâmetro, diz o campo e nunca o valor', async () => {
    const mau = { ...EVENTO, $workers: { ...EVENTO.$workers, event: { request: { url: 'https://dev.exemplo.pt/x?repor=abc', headers: { 'cf-connecting-ip': '203.0.113.77', 'user-agent': 'Mozilla/5.0 (X11)' }, cf: { city: 'Porto' } } } } };
    const r = await correrCom(['--dev', '--privacidade'], () => ({ estado: 200, corpo: resposta([EVENTO, mau]) }));
    assert.equal(r.codigo, 1);
    for (const re of [/request\.headers\.cf-connecting-ip: IP \(1\)/, /user-agent: browser \(1\)/, /request\.headers: cabeçalhos \(1\)/, /request\.url: parâmetro de endereço \(1\)/, /request\.cf: localização do pedido \(1\)/]) assert.match(r.saida, re);
    assert.doesNotMatch(r.saida, /203\.0|Mozilla|repor=abc|Porto/);
  });

  test('--privacidade: limpo diz que está limpo; sem nenhum registo não diz que está', async () => {
    const limpo = await correrCom(['--dev', '--privacidade'], () => ({ estado: 200, corpo: resposta([EVENTO]) }));
    assert.equal(limpo.codigo, 0);
    assert.match(limpo.saida, /SEM DADOS PESSOAIS/);
    const vazio = await correrCom(['--dev', '--privacidade'], () => ({ estado: 200, corpo: resposta([]) }));
    assert.equal(vazio.codigo, 1);
    assert.match(vazio.saida, /nada se confirmou/);
  });
});
