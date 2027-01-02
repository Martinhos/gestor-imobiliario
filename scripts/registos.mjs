// Os registos do servidor (Workers Logs, KAN-484), lidos da Cloudflare: o que
// o worker escreveu num console.* e as exceções que ninguém apanhou, nos
// últimos 7 dias. Só lê.
//
//   node scripts/registos.mjs [--dev|--prod] [--horas N] [--limite N] [--json]
//   node scripts/registos.mjs [--dev|--prod] [--horas N] --privacidade
//
// Sem alvo lê a produção e depois o dev. O --privacidade não mostra registos:
// diz que campos é que a Cloudflare guarda em cada um e se algum leva um IP,
// um email, um browser, cabeçalhos ou um parâmetro de endereço, sem nunca
// escrever o valor. É a conferência da wrangler.toml ([observability]).
//
// O token é o da variável CF_REGISTOS_TOKEN, só de leitura, que no Windows
// também se lê das variáveis do utilizador (um programa aberto antes de ela
// existir não a vê no ambiente). Não é a CLOUDFLARE_API_TOKEN de propósito:
// essa passava à frente da sessão do wrangler em todos os comandos. Sem
// variável usa-se a sessão do wrangler (`wrangler auth token`), que pode não
// ter a permissão: nesse caso o script diz qual falta e onde os mesmos
// registos se veem no painel. O token nunca é escrito.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { limparRegisto } from '../worker/src/lib/relatos.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WRANGLER = path.join(RAIZ, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const API = 'https://api.cloudflare.com/client/v4';
const PRAZO_MS = 20000;
const HORAS_MAX = 168;   // 7 dias, o que o plano gratuito guarda
const LIMITE_MAX = 2000;   // o teto da API por consulta

// os dois workers que o script lê, e só estes
export const ALVOS = { prod: 'gestor-imobiliario', dev: 'gestor-imobiliario-dev' };

export const USO = [
  'Uso:',
  '  node scripts/registos.mjs [--dev|--prod] [--horas N] [--limite N] [--json]',
  '  node scripts/registos.mjs [--dev|--prod] [--horas N] --privacidade',
  '',
  'Sem alvo lê a produção e o dev. --horas vai de 1 a 168 (24 por omissão); --limite, de 1 a 2000 (100).',
].join('\n');

// O erro que a linha de comandos mostra sem pilha: a mensagem chega para agir.
export class ErroRegistos extends Error {
  /* Recebe: mensagem — o que correu mal e o que fazer; codigo (opcional) — o código de saída (1).
     Devolve: o erro, com .codigo. */
  constructor(mensagem, codigo = 1) {
    super(mensagem);
    this.codigo = codigo;
  }
}

/* Lê a linha de comandos e recusa o que não conhece.
   Recebe: argv — os argumentos depois do script.
   Devolve: {alvos, horas, limite, json, privacidade}; lança ErroRegistos (código 2). */
export function lerArgumentos(argv) {
  const falha = (porque) => { throw new ErroRegistos(porque + '\n\n' + USO, 2); };
  const o = { alvos: [], horas: 24, limite: 100, json: false, privacidade: false };
  const lista = argv.flatMap((a) => (/^--\w+=/.test(a) ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a]));
  for (let i = 0; i < lista.length; i++) {
    const a = lista[i];
    if (a === '--prod' || a === '--dev') o.alvos.push(a.slice(2));
    else if (a === '--json' || a === '--privacidade') o[a.slice(2)] = true;
    else if (a === '--horas' || a === '--limite') {
      const n = Number(lista[++i]);
      const max = a === '--horas' ? HORAS_MAX : LIMITE_MAX;
      if (!Number.isInteger(n) || n < 1 || n > max) falha('O ' + a + ' é um número inteiro de 1 a ' + max + '.');
      o[a.slice(2)] = n;
    } else falha('Não conheço a opção «' + a + '».');
  }
  if (!o.alvos.length) o.alvos = ['prod', 'dev'];
  return o;
}

/* O pedido à API dos registos: os eventos de um worker numa janela.
   Recebe: worker — o nome; de, ate — os instantes (ms); limite — quantos eventos.
   Devolve: o corpo do pedido (objeto). */
export function corpoDaConsulta(worker, de, ate, limite) {
  return {
    queryId: 'rendorium-registos',
    timeframe: { from: de, to: ate },
    view: 'events',
    limit: limite,
    parameters: {
      filters: [{ key: '$metadata.service', operation: 'eq', type: 'string', value: worker }],
      filterCombination: 'and',
    },
  };
}

/* O que fazer quando a API recusa, em português e com o caminho no painel.
   Recebe: estado — o código HTTP; corpo — o JSON da resposta (ou null); worker — o nome.
   Devolve: o texto do erro. */
export function explicarRecusa(estado, corpo, worker) {
  const erros = ((corpo && corpo.errors) || []).map((e) => e && (e.code + ' ' + limparRegisto(e.message || ''))).filter(Boolean).join('; ');
  const painel = 'No painel: Workers & Pages › ' + worker + ' › Observability.';
  if (estado === 401 || estado === 403) {
    return 'A Cloudflare recusou a leitura dos registos (HTTP ' + estado + (erros ? ', ' + erros : '') + ').\n' +
      'Falta a permissão «Workers Observability · Read» (conta). O login do wrangler pode não a ter: cria um token só com ela em ' +
      'dash.cloudflare.com/profile/api-tokens e guarda-o na variável CF_REGISTOS_TOKEN.\n' + painel;
  }
  if (estado === 429) return 'A Cloudflare pediu para esperar (HTTP 429, mais de 1200 pedidos em 5 minutos). Tenta daqui a 5 minutos.\n' + painel;
  return 'A Cloudflare não respondeu aos registos (HTTP ' + estado + (erros ? ', ' + erros : '') + ').\n' + painel;
}

/* Os eventos de uma resposta da API. Uma resposta sem a lista não é «não há
   registos»: é uma leitura que não se percebeu, e diz-se.
   Recebe: corpo — o JSON da resposta.
   Devolve: a lista de eventos; lança ErroRegistos se não a houver. */
export function eventosDe(corpo) {
  const l = corpo && corpo.success !== false && corpo.result && corpo.result.events && corpo.result.events.events;
  if (!Array.isArray(l)) throw new ErroRegistos('A resposta da Cloudflare não traz a lista dos registos: a API pode ter mudado.');
  return l;
}

/* Um evento numa linha: a hora de Lisboa, o nível, a versão do worker, o que
   ditou o fim do pedido quando não foi «ok», e o texto. O texto volta a ser
   limpo aqui: uma exceção que ninguém apanhou não passou pela limpeza do worker.
   Recebe: ev — o evento da API.
   Devolve: o texto. */
export function linhaDe(ev) {
  const m = ev.$metadata || {}, w = ev.$workers || {};
  const quando = new Date(Number(ev.timestamp) || 0).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', hour12: false });
  const versao = String((w.scriptVersion && w.scriptVersion.id) || '').slice(0, 8) || '-';
  const s = ev.source;
  const campos = s && typeof s === 'object' && s.relato
    ? ['relato ' + s.relato, s.limite, s.msg, s.contexto].filter(Boolean).join(' · ') : '';
  const fim = w.outcome && w.outcome !== 'ok' ? ' [' + w.outcome + ']' : '';
  return quando + '  ' + (m.level || '-') + '  ' + versao + fim + '  ' + limparRegisto(campos || m.error || m.message || '(sem texto)');
}

// o que não pode estar num registo: o nome do que se procura e como se reconhece
const PROIBIDOS = [
  ['IP', (v) => /\b\d{1,3}(?:\.\d{1,3}){3}\b/.test(v) || /(?<![\w:])(?:[a-f0-9]{1,4}:){3,7}[a-f0-9]{1,4}(?![\w:])/i.test(v) || /(?<![\w:])(?:[a-f0-9]{1,4}:){1,6}(?::[a-f0-9]{1,4}){1,6}(?![\w:])/i.test(v)],
  ['email', (v) => /[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}/i.test(v)],
  ['browser', (v) => /\bMozilla\/\d|\bAppleWebKit\b/.test(v)],
  ['parâmetro de endereço', (v) => /\?[\w.-]{1,40}=(?!…|REDACTED|&|$)[^\s]/.test(v)],
];

/* Percorre os eventos à procura de dados pessoais. Diz em que campo estão e
   quantas vezes, nunca o valor: a saída desta conferência cola-se num cartão.
   Recebe: eventos — os da API.
   Devolve: {campos, achados} — os nomes dos campos por ordem, e
   [{campo, o, vezes}] com o que lá não devia estar. */
export function conferirPrivacidade(eventos) {
  const campos = new Set(), contas = new Map();
  const acha = (campo, o) => contas.set(campo + '\n' + o, (contas.get(campo + '\n' + o) || 0) + 1);
  const ver = (v, campo) => {
    if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        const c = Array.isArray(v) ? campo + '[]' : (campo ? campo + '.' : '') + k;
        if (!Array.isArray(v) && /^(headers|cf)$/i.test(k) && x && typeof x === 'object' && Object.keys(x).length) acha(c, k.toLowerCase() === 'cf' ? 'localização do pedido' : 'cabeçalhos');
        ver(x, c);
      }
      return;
    }
    campos.add(campo);
    if (typeof v !== 'string') return;
    for (const [o, tem] of PROIBIDOS) if (tem(v)) acha(campo, o);
  };
  for (const ev of eventos) ver(ev, '');
  return {
    campos: [...campos].sort(),
    achados: [...contas].map(([k, vezes]) => ({ campo: k.split('\n')[0], o: k.split('\n')[1], vezes })).sort((a, b) => a.campo.localeCompare(b.campo)),
  };
}

/* O texto da conferência de privacidade.
   Recebe: r — o de conferirPrivacidade; n — quantos registos se leram.
   Devolve: as linhas. */
export function textoDaPrivacidade(r, n) {
  if (!n) return ['Sem registos nesta janela: nada se confirmou. Provoca um erro e volta a correr daqui a um minuto.'];
  return [
    n + ' registos lidos. Campos que a Cloudflare guarda: ' + r.campos.join(', '),
    ...(r.achados.length
      ? ['DADOS A MAIS:', ...r.achados.map((a) => '  ' + a.campo + ': ' + a.o + ' (' + a.vezes + ')')]
      : ['SEM DADOS PESSOAIS: nenhum IP, email, browser, cabeçalho nem parâmetro de endereço.']),
  ];
}

/* Um pedido à API da Cloudflare, com prazo.
   Recebe: url; token; corpo (opcional) — vai em POST.
   Devolve: promessa de {estado, corpo} (corpo null se não for JSON). */
async function pedirApi(url, token, corpo) {
  const r = await fetch(url, {
    method: corpo ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(PRAZO_MS),
  });
  return { estado: r.status, corpo: await r.json().catch(() => null) };
}

/* O token da sessão do wrangler. Renova-se sozinho quando passou a hora.
   Devolve: o token; lança ErroRegistos sem sessão. */
function tokenDoWrangler() {
  const r = spawnSync(process.execPath, [WRANGLER, 'auth', 'token', '--json'], { cwd: RAIZ, encoding: 'utf8', windowsHide: true });
  let j = null;
  try { j = JSON.parse(String(r.stdout || '').slice(String(r.stdout || '').indexOf('{'))); } catch (e) { j = null; }
  if (!j || !j.token) throw new ErroRegistos('O wrangler não tem sessão. Corre `npx wrangler whoami`, que a renova, e tenta outra vez.');
  return j.token;
}

/* A CF_REGISTOS_TOKEN guardada nas variáveis do utilizador do Windows.
   Devolve: o valor, ou '' se não existir (ou fora do Windows). */
function variavelDoWindows() {
  if (process.platform !== 'win32') return '';
  const r = spawnSync('reg', ['query', 'HKCU\\Environment', '/v', 'CF_REGISTOS_TOKEN'], { encoding: 'utf8', windowsHide: true });
  const m = r.status === 0 && String(r.stdout || '').match(/CF_REGISTOS_TOKEN\s+REG_\w+\s+(\S+)/);
  return m ? m[1] : '';
}

/* O token com que se leem os registos: a variável própria, e só sem ela a sessão do wrangler.
   Recebe: ambiente — process.env; doWindows, daSessao — funções que devolvem o token
   guardado no Windows ('' sem ele) e o da sessão do wrangler.
   Devolve: o token; lança o erro do daSessao se não houver nenhum. */
export function tokenDosRegistos(ambiente, doWindows, daSessao) {
  return String(ambiente.CF_REGISTOS_TOKEN || '').trim() || doWindows() || daSessao();
}

/* A conta a ler: a variável CLOUDFLARE_ACCOUNT_ID, ou a única que o token vê.
   Recebe: token; pedir — pedirApi ou uma de faz-de-conta; ambiente — process.env.
   Devolve: promessa do id; lança ErroRegistos se não der para escolher. */
export async function contaDaCloudflare(token, pedir, ambiente) {
  if (ambiente.CLOUDFLARE_ACCOUNT_ID) return ambiente.CLOUDFLARE_ACCOUNT_ID;
  const r = await pedir(API + '/accounts', token);
  const l = (r.corpo && r.corpo.result) || [];
  if (r.estado !== 200 || l.length !== 1) {
    throw new ErroRegistos('Não deu para saber a conta da Cloudflare (' + (r.estado !== 200 ? 'HTTP ' + r.estado : l.length + ' contas') + '). Diz qual na variável CLOUDFLARE_ACCOUNT_ID.');
  }
  return l[0].id;
}

/* Lê e escreve os registos pedidos.
   Recebe: o — o de lerArgumentos; de fora — {token, pedir, agora, ambiente, escrever}.
   Devolve: promessa do código de saída: 1 quando a privacidade acha dados a mais ou não leu nada. */
export async function correr(o, { token, pedir, agora, ambiente, escrever }) {
  const conta = await contaDaCloudflare(token, pedir, ambiente);
  let codigo = 0;
  for (const alvo of o.alvos) {
    const worker = ALVOS[alvo];
    const r = await pedir(API + '/accounts/' + conta + '/workers/observability/telemetry/query', token,
      corpoDaConsulta(worker, agora - o.horas * 3600000, agora, o.privacidade ? LIMITE_MAX : o.limite));
    if (r.estado !== 200) throw new ErroRegistos(explicarRecusa(r.estado, r.corpo, worker));
    const evs = eventosDe(r.corpo);
    escrever('== ' + worker + ', últimas ' + o.horas + ' h');
    if (o.privacidade) {
      const p = conferirPrivacidade(evs);
      textoDaPrivacidade(p, evs.length).forEach((l) => escrever(l));
      if (p.achados.length || !evs.length) codigo = 1;
    } else if (o.json) escrever(JSON.stringify(evs, null, 2));
    else if (!evs.length) escrever('Sem registos.');
    else {
      evs.slice().sort((a, b) => a.timestamp - b.timestamp).forEach((ev) => escrever(linhaDe(ev)));
      if (evs.length >= o.limite) escrever('Há mais do que ' + o.limite + ': aumenta o --limite ou reduz o --horas.');
    }
  }
  return codigo;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    const o = lerArgumentos(process.argv.slice(2));
    process.exitCode = await correr(o, { token: tokenDosRegistos(process.env, variavelDoWindows, tokenDoWrangler), pedir: pedirApi, agora: Date.now(), ambiente: process.env, escrever: console.log });
  } catch (e) {
    console.error(e instanceof ErroRegistos ? e.message : 'A leitura falhou: ' + limparRegisto(e));
    process.exitCode = e instanceof ErroRegistos ? e.codigo : 1;
  }
}
