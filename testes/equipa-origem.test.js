// A API do back office só aceita escritas do próprio back office (KAN-447):
// a Origin e o Sec-Fetch-Site à entrada, o cabeçalho X-Rendorium-Equipa e o
// corpo em JSON nas escritas. Os pedidos são os dos ataques: um pedido
// «simples» (text/plain, sem preflight) de outro subdomínio do mesmo site, e
// um formulário HTML da própria origem (a cadeia do KAN-467, que a Origin
// sozinha não trava). Corre o worker inteiro (index.js) contra o SQL a sério.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import * as equipa from '../worker/src/equipa.js';
import { ambiente, novaConta } from './lib/api.js';

const { criarBilhete, escritaSemCliente, pedidoDeFora } = equipa;
const CABECALHO_DA_EQUIPA = 'X-Rendorium-Equipa';

const ORIGEM = 'https://app.rendorium.com';
const VIZINHO = 'https://ataque.rendorium.com';
const DO_BACK_OFFICE = { Origin: ORIGEM, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', [CABECALHO_DA_EQUIPA]: '1' };

/* A produção (sem ENV_NAME), sem Discord nem correio.
   Devolve: o env. */
const producao = () => ambiente({ ENV_NAME: undefined, ASSETS: { fetch: async () => new Response('não há', { status: 404 }) } });

/* Um pedido ao worker inteiro, como chega da Cloudflare.
   Recebe: env; caminho; o (opcional) — {method, headers, body}.
   Devolve: a promessa da Response. */
async function pedirAoWorker(env, caminho, o) {
  const op = o || {};
  const fundo = [];
  const r = await worker.fetch(new Request(ORIGEM + caminho, { method: op.method || 'GET', headers: op.headers || {}, body: op.body }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

/* Uma sessão de master, aberta pelo /equipa/entrar como o botão da página faz.
   Recebe: env.
   Devolve: a promessa do cookie «__Host-gi_equipa=…». */
async function sessaoDoMaster(env) {
  const b = await criarBilhete(env, { discordId: 'm1', nome: 'Mestre', papel: 'master', papeis: ['master'] });
  const f = new FormData();
  f.set('t', b.token);
  const r = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f });
  assert.equal(r.status, 303, 'entrou');
  return /__Host-gi_equipa=[a-f0-9]{64}/.exec(r.headers.get('Set-Cookie'))[0];
}

/* Um pedido técnico na fila (o que um relato anónimo abre), para se lhe escrever uma nota.
   Recebe: env.
   Devolve: a promessa do id. */
async function umPedido(env) {
  const r = await pedirAoWorker(env, '/api/reports', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Erro de prova', detail: 'x' }) });
  assert.equal(r.status, 200);
  return (await env.DB.prepare("SELECT id FROM tickets WHERE subject = 'Erro de prova'").first()).id;
}

// Recebe: env; id — o pedido. Devolve: a promessa das notas do fio.
const notas = async (env, id) => (await env.DB.prepare("SELECT texto FROM ticket_msgs WHERE ticket_id = ? AND tipo = 'nota'").bind(id).all()).results.map((m) => m.texto);

describe('a API da equipa confere de onde vem o pedido', () => {
  test('uma leitura com a Origin de outro site: 403, como na API da app', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const r = await pedirAoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie, Origin: 'https://ataque.example' } });
    assert.equal(r.status, 403);
    assert.equal((await pedirAoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie } })).status, 200, 'sem Origin (uma navegação) passa');
    assert.equal((await pedirAoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie, Origin: ORIGEM } })).status, 200, 'a própria origem passa');
  });

  test('o pedido «simples» de um subdomínio do mesmo site (text/plain, só o cookie) não escreve a nota', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const id = await umPedido(env);
    const r = await pedirAoWorker(env, '/api/equipa/pedidos/' + id + '/nota', {
      method: 'POST',
      headers: { Cookie: cookie, Origin: VIZINHO, 'Content-Type': 'text/plain;charset=UTF-8', 'Sec-Fetch-Site': 'same-site', 'Sec-Fetch-Mode': 'no-cors' },
      body: JSON.stringify({ texto: 'nota de outra origem' }),
    });
    assert.equal(r.status, 403);
    assert.deepEqual(await notas(env, id), [], 'nada no fio');
  });

  test('um formulário HTML da própria origem (enctype text/plain) não corre a ação de master', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const v = await novaConta(env, { email: 'vera@x.pt' });
    const campo = JSON.stringify({ acao: 'email', motivo: 'pedido do titular por email', valor: 'atacante@x.pt', x: '' }).slice(0, -2);
    const r = await pedirAoWorker(env, '/api/equipa/pessoas/' + v + '/acao', {
      method: 'POST',
      headers: { Cookie: cookie, Origin: ORIGEM, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'navigate', 'Content-Type': 'text/plain' },
      body: campo + '="}\r\n',
    });
    assert.equal(r.status, 403);
    assert.equal((await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(v).first()).email, 'vera@x.pt', 'o email ficou');
  });

  test('o cabeçalho do back office não chega com outro tipo de corpo, nem de outro sítio', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const id = await umPedido(env);
    const caminho = '/api/equipa/pedidos/' + id + '/nota';
    const corpo = JSON.stringify({ texto: 'x' });
    const casos = [
      [{ 'Content-Type': 'text/plain' }, 'text/plain com o cabeçalho'],
      [{ 'Content-Type': 'application/x-www-form-urlencoded' }, 'um formulário com o cabeçalho'],
      [{ 'Sec-Fetch-Site': 'cross-site' }, 'JSON e cabeçalho, mas de outro site'],
      [{ 'Sec-Fetch-Site': 'same-site' }, 'JSON e cabeçalho, mas de um subdomínio'],
      [{ Origin: VIZINHO }, 'a Origin de um subdomínio'],
      [{ [CABECALHO_DA_EQUIPA]: '0' }, 'o cabeçalho com outro valor'],
      [{ [CABECALHO_DA_EQUIPA]: undefined }, 'sem o cabeçalho'],
    ];
    for (const [troca, porque] of casos) {
      const h = Object.assign({ Cookie: cookie }, DO_BACK_OFFICE, troca);
      Object.keys(h).forEach((k) => { if (h[k] === undefined) delete h[k]; });
      assert.equal((await pedirAoWorker(env, caminho, { method: 'POST', headers: h, body: corpo })).status, 403, porque);
    }
    assert.deepEqual(await notas(env, id), [], 'nenhuma nota');
    const ok = await pedirAoWorker(env, caminho, { method: 'POST', headers: Object.assign({ Cookie: cookie }, DO_BACK_OFFICE), body: JSON.stringify({ texto: 'nota do back office' }) });
    assert.equal(ok.status, 200, 'o pedido do back office passa');
    const antigo = { Cookie: cookie, 'Content-Type': 'application/json; charset=utf-8', [CABECALHO_DA_EQUIPA]: '1' };
    const charset = await pedirAoWorker(env, caminho, { method: 'POST', headers: antigo, body: JSON.stringify({ texto: 'sem Origin nem Sec-Fetch-Site' }) });
    assert.equal(charset.status, 200, 'um browser antigo, sem estes cabeçalhos, com o charset no tipo');
    assert.deepEqual(await notas(env, id), ['nota do back office', 'sem Origin nem Sec-Fetch-Site']);
  });

  test('sem sessão, uma escrita sem o cabeçalho continua a dar o 401 de sempre', async () => {
    const env = producao();
    const r = await pedirAoWorker(env, '/api/equipa/pedidos/x/nota', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' });
    assert.equal(r.status, 401);
  });

  test('o sair não pede o cabeçalho, mas não vem de outro sítio', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const fora = await pedirAoWorker(env, '/api/equipa/sair', { method: 'POST', headers: { Cookie: cookie, Origin: VIZINHO } });
    assert.equal(fora.status, 403);
    assert.equal((await pedirAoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie } })).status, 200, 'a sessão ficou');
    const s = await pedirAoWorker(env, '/api/equipa/sair', { method: 'POST', headers: { Cookie: cookie, Origin: ORIGEM } });
    assert.equal(s.status, 200);
    assert.equal((await pedirAoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie } })).status, 401, 'saiu');
  });

  test('o /equipa/entrar: o formulário da própria página entra (Origin null pela Referrer-Policy); um de outro site não gasta o bilhete', async () => {
    const env = producao();
    const b = await criarBilhete(env, { discordId: 'm1', nome: 'Mestre', papel: 'master', papeis: ['master'] });
    const f = () => { const x = new FormData(); x.set('t', b.token); return x; };
    for (const [h, porque] of [
      [{ Origin: 'https://ataque.example', 'Sec-Fetch-Site': 'cross-site' }, 'de outro site'],
      [{ Origin: 'null', 'Sec-Fetch-Site': 'cross-site' }, 'de uma moldura isolada de outro site'],
      [{ Origin: VIZINHO, 'Sec-Fetch-Site': 'same-site' }, 'de um subdomínio'],
    ]) {
      const r = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f(), headers: h });
      assert.equal(r.status, 403, porque);
      assert.equal(r.headers.get('Set-Cookie'), null, porque + ': sem cookie');
    }
    assert.equal((await env.DB.prepare('SELECT used_at FROM team_links WHERE token = ?').bind(b.token).first()).used_at, null, 'o bilhete não se gastou');
    const r = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f(), headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal(r.status, 303, 'o botão da página entra');
    assert.match(r.headers.get('Set-Cookie') || '', /^__Host-gi_equipa=[a-f0-9]{64};/);
  });
});

describe('as duas conferências, uma a uma', () => {
  const pedido = (method, h, caminho) => new Request(ORIGEM + (caminho || '/api/equipa/x'), { method, headers: h || {} });
  const url = new URL(ORIGEM + '/api/equipa/x');

  test('pedidoDeFora: a Origin em qualquer método, o Sec-Fetch-Site só nas escritas', () => {
    assert.equal(pedidoDeFora(pedido('GET', { 'Sec-Fetch-Site': 'cross-site' }), url), null, 'uma ligação de fora para uma leitura não escreve nada');
    assert.equal(pedidoDeFora(pedido('GET', { Origin: VIZINHO }), url).status, 403);
    assert.equal(pedidoDeFora(pedido('DELETE', { 'Sec-Fetch-Site': 'same-site' }), url).status, 403);
    assert.equal(pedidoDeFora(pedido('PATCH', { 'Sec-Fetch-Site': 'none' }), url), null);
    assert.equal(pedidoDeFora(pedido('POST', { Origin: 'null' }), url).status, 403, 'a Origin null só serve ao /equipa/entrar');
    assert.equal(pedidoDeFora(pedido('POST', { Origin: 'null' }), url, true), null);
  });

  test('escritaSemCliente: os ficheiros levam o tipo deles, o resto JSON; um DELETE sem corpo passa', () => {
    const h = { [CABECALHO_DA_EQUIPA]: '1' };
    assert.equal(escritaSemCliente(pedido('DELETE', h), '/api/equipa/kanban/anexos/1'), null);
    assert.equal(escritaSemCliente(pedido('DELETE'), '/api/equipa/kanban/anexos/1').status, 403, 'mesmo sem corpo, sem o cabeçalho não');
    for (const c of ['/api/equipa/kanban/cartoes/KAN-1/anexos', '/api/equipa/qa/abc/imagem', '/api/equipa/qa/abc/anexos']) {
      assert.equal(escritaSemCliente(pedido('PUT', Object.assign({ 'Content-Type': 'image/png' }, h)), c), null, c);
      assert.equal(escritaSemCliente(pedido('PUT', { 'Content-Type': 'image/png' }), c).status, 403, c + ' sem o cabeçalho');
      assert.equal(escritaSemCliente(pedido('POST', Object.assign({ 'Content-Type': 'image/png' }, h)), c).status, 403, c + ' em POST não é um ficheiro');
    }
    assert.equal(escritaSemCliente(pedido('PUT', Object.assign({ 'Content-Type': 'image/png' }, h)), '/api/equipa/pessoas/x/servicos/casas').status, 403);
    assert.equal(escritaSemCliente(pedido('POST', Object.assign({ 'Content-Length': '12' }, h)), '/api/equipa/x').status, 403, 'um corpo sem tipo');
    assert.equal(escritaSemCliente(pedido('GET'), '/api/equipa/x'), null, 'as leituras não pedem nada');
  });
});

describe('os clientes do back office mandam o cabeçalho', () => {
  test('o pedir do guião (todas as escritas do guião e do quadro passam por ele)', async () => {
    const { GUIAO } = await import('../worker/src/equipa-guiao.js');
    const i = GUIAO.indexOf('function pedir(');
    const fonte = GUIAO.slice(i, GUIAO.indexOf('\n}\n', i) + 3);
    const vistos = [];
    const fetch = async (rota, o) => { vistos.push(o); return new Response('{}', { status: 200 }); };
    const pedir = new Function('fetch', 'location', fonte + 'return pedir;')(fetch, { reload() {} });
    await pedir('/api/equipa/x', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    await pedir('/api/equipa/sair', { method: 'POST' });
    assert.deepEqual(vistos.map((o) => o.headers), [
      { 'Content-Type': 'application/json', 'X-Rendorium-Equipa': '1' },
      { 'X-Rendorium-Equipa': '1' },
    ]);
    assert.equal(vistos[0].credentials, 'same-origin');
  });

  /* KAN-552 e KAN-554: o objApi dos objetivos nasceu antes do KAN-447 e ficou
     sem o cabeçalho; adicionar um objetivo ou marcar um passo dava 403. */
  test('o objApi dos objetivos leva o cabeçalho em todos os pedidos, e a recusa traz o campo', async () => {
    const { GUIAO_OBJETIVOS } = await import('../worker/src/equipa-objetivos.js');
    const i = GUIAO_OBJETIVOS.indexOf('function objApi(');
    assert.ok(i > -1, 'o objApi existe');
    const fonte = GUIAO_OBJETIVOS.slice(i, GUIAO_OBJETIVOS.indexOf('\n}\n', i) + 3);
    const vistos = [];
    let resposta = { status: 200, json: { ok: true } };
    const fetch = async (rota, o) => { vistos.push({ rota, o }); return new Response(JSON.stringify(resposta.json), { status: resposta.status }); };
    const objApi = new Function('fetch', 'location', 'OBJ_API', fonte + 'return objApi;')(fetch, { reload() {} }, '/api/equipa/objetivos');
    await objApi('POST', '', { titulo: 'Partilhar o Rendorium' });
    await objApi('PATCH', '/o1/passos/p1', { feito: true });
    await objApi('DELETE', '/o1/pedido');
    await objApi('GET', '');
    assert.deepEqual(vistos.map((v) => v.o.headers), [
      { 'X-Rendorium-Equipa': '1', 'Content-Type': 'application/json' },
      { 'X-Rendorium-Equipa': '1', 'Content-Type': 'application/json' },
      { 'X-Rendorium-Equipa': '1' },
      { 'X-Rendorium-Equipa': '1' },
    ]);
    assert.deepEqual(vistos.map((v) => v.rota), ['/api/equipa/objetivos', '/api/equipa/objetivos/o1/passos/p1', '/api/equipa/objetivos/o1/pedido', '/api/equipa/objetivos']);
    assert.ok(vistos.every((v) => v.o.credentials === 'same-origin'));
    assert.equal(vistos[2].o.body, undefined, 'um DELETE sem corpo vai sem corpo');
    resposta = { status: 422, json: { error: 'O título é obrigatório.', campo: 'titulo' } };
    await assert.rejects(objApi('POST', '', {}), (e) => e.status === 422 && e.campo === 'titulo' && e.message === 'O título é obrigatório.');
  });

  /* Cada fetch dos guiões que o back office serve (paginas-recursos.js, os
     /equipa/*.js, com os módulos que cada um junta) vive dentro de um dos
     clientes que levam o cabeçalho. Um guião novo com um fetch solto fica
     aqui vermelho, antes de chegar ao Martinho como um 403. A pílula do QA
     tem o seu teste (acima). */
  test('nenhum guião do back office tem um fetch fora dos clientes que levam o cabeçalho', async () => {
    const { CAMINHOS_DOS_RECURSOS, recursoDePagina } = await import('../worker/src/paginas-recursos.js');
    const CLIENTES = ['pedir', 'objApi', 'enviarJson'];
    const guioes = CAMINHOS_DOS_RECURSOS.filter((c) => /^\/equipa\/.+\.js$/.test(c));
    assert.ok(guioes.includes('/equipa/guiao.js') && guioes.includes('/equipa/objetivos.js') && guioes.includes('/equipa/kanban.js'), 'os guiões estão todos');
    const achados = [];
    for (const c of guioes) {
      const t = await (await recursoDePagina(c, 'GET', async () => true)).text();
      for (const m of t.matchAll(/\bfetch\(/g)) {
        const f = [...t.slice(0, m.index).matchAll(/function\s*([\w$]*)\s*\(/g)].pop();
        const nome = f ? f[1] : '';
        achados.push(c + ':' + nome);
        assert.ok(CLIENTES.includes(nome), c + ': um fetch em «' + (nome || 'uma função anónima') + '», fora dos clientes do back office (' + CLIENTES.join(', ') + ')');
        const corpo = t.slice(f.index, t.indexOf('\n}', m.index));
        assert.match(corpo, /'X-Rendorium-Equipa': '1'/, c + ': o ' + nome + ' leva o cabeçalho');
      }
    }
    assert.deepEqual(achados.sort(), ['/equipa/entrar.js:enviarJson', '/equipa/guiao.js:pedir', '/equipa/objetivos.js:objApi']);
  });

  test('a pílula do QA: o fetch da camada leva o cabeçalho no back office e não nas páginas públicas', () => {
    const t = fs.readFileSync(new URL('../worker/src/equipa-qa.js', import.meta.url), 'utf8');
    const corpos = [];
    let i = -1;
    while ((i = t.indexOf('function qaOpcoes(', i + 1)) > -1) corpos.push(t.slice(i, t.indexOf('\n}\n', i) + 3));
    assert.equal(corpos.length, 2, 'uma por cabeça: o back office e as páginas');
    const daEquipa = new Function(corpos[0] + 'return qaOpcoes;')();
    const dasPaginas = new Function(corpos[1] + 'return qaOpcoes;')();
    assert.deepEqual(daEquipa({ method: 'PUT', headers: { 'Content-Type': 'image/png' } }),
      { method: 'PUT', headers: { 'Content-Type': 'image/png', 'X-Rendorium-Equipa': '1' } });
    assert.deepEqual(daEquipa(undefined), { headers: { 'X-Rendorium-Equipa': '1' } });
    const o = { method: 'POST', headers: {} };
    assert.equal(dasPaginas(o), o, 'nas páginas fica tal e qual');
    assert.match(t, /window\.fetch\(typeof url === 'string' \? qaCaminho\(url\) : url, qaOpcoes\(o\)\)/, 'o fetch da camada usa-a');
  });
});
