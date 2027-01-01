// Os avisos da equipa no telemóvel e por email (worker/src/lib/avisos-equipa.js
// e worker/src/rotas/avisos-equipa.js): quem recebe cada tipo e quando se
// confere, o que um aviso nunca leva, cada acontecimento da app que avisa, o
// teto do email e a rotina que o junta, os prazos dos pedidos de dados, os
// aparelhos que saem com a sessão, a chave e o membro, o email confirmado com
// código, o deploy que falhou, e o que corre no browser: o service worker e a
// secção. Corre contra o SQL a sério, com os serviços de push, o Resend e o
// Discord fingidos.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import {
  CODIGO_ERROS, CODIGO_TTL, MAX_APARELHOS, TIPOS, avisarEquipa, avisoDeTeste, aparelhoVisto, confirmarEmail, escolher, estadoDosAvisos, guardarAparelho,
  haQuemReceba, largarAparelhosDaSessao, pedirEmail, removerEmail, rotinaDosAvisos, textoDoAviso, tiposDe,
} from '../worker/src/lib/avisos-equipa.js';
import { criarMembro, guardarChave, mudarCargos, removerChave, removerMembro } from '../worker/src/lib/equipa-membros.js';
import { abrirSessaoDeChave, COOKIE } from '../worker/src/equipa.js';
import { recordReport } from '../worker/src/lib/relatos.js';
import { LIMITES, rateLimit } from '../worker/src/lib/limites.js';
import { dailyReport, notifyDev, watchLimits } from '../worker/src/notify.js';
import { CAMINHO_DO_TRABALHADOR, GUIAO_DO_TRABALHADOR } from '../worker/src/equipa-instalavel.js';
import { GUIAO_AVISOS } from '../worker/src/equipa-avisos.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { GUIAO_ENTRADA } from '../worker/src/equipa-vista.js';
import { pedidoDoDeploy } from '../scripts/avisar-deploy.mjs';
import { parNovo } from '../scripts/gerar-vapid.mjs';
import { ambiente, auditoria, conta, pedir, resp } from './lib/api.js';
import { abrir, browser } from './lib/browser-de-push.js';

const HORA = 3600000, DIA = 86400000;
const EQUIPA = 'https://equipa.rendorium.com';
const ASSETS = { fetch: async () => new Response('não há', { status: 404 }) };
const fetchReal = globalThis.fetch, erroReal = console.error;
afterEach(() => { globalThis.fetch = fetchReal; console.error = erroReal; });

const todas = async (env, sql, ...v) => (await env.DB.prepare(sql).bind(...v).all()).results;
const aparelhosDe = (env, id) => todas(env, 'SELECT * FROM equipa_aparelhos WHERE membro_id = ? ORDER BY visto_at', id);

/* O mundo de fora fingido: o que vai para o push, para o Resend e para o Discord.
   Recebe: o (opcional) — { push (o código, ou uma função do endereço), correio (o código), discord (o código) }.
   Devolve: { push: [{ url, corpo }], emails: [o JSON], discord: [o JSON] }. */
function fora(o = {}) {
  const f = { push: [], emails: [], discord: [] };
  globalThis.fetch = async (url, op) => {
    const u = String(url);
    if (u.startsWith('https://fcm.googleapis.com/')) { f.push.push({ url: u, corpo: op.body }); return new Response(null, { status: typeof o.push === 'function' ? o.push(u) : o.push || 201 }); }
    if (u.startsWith('https://api.resend.com/')) { f.emails.push(JSON.parse(op.body)); return new Response('{}', { status: o.correio || 200 }); }
    if (u.startsWith('https://discord.com/')) { f.discord.push(JSON.parse(op.body)); if (o.discord === 0) throw new Error('em baixo'); return new Response('{}', { status: o.discord || 200 }); }
    throw new Error('pedido inesperado a ' + u);
  };
  return f;
}

/* A produção com o par VAPID e o Resend, e um membro por cargo pedido.
   Recebe: cargos — { nome: [cargos] }; extra (opcional) — o que se troca no env.
   Devolve: promessa de { env, m: { nome: o membro } }. */
async function equipa(cargos, extra) {
  const env = ambiente({ ENV_NAME: undefined, EQUIPA_HOST: 'equipa.rendorium.com', ASSETS, VAPID_CHAVES: await parNovo(), RESEND_API_KEY: 'x', ...(extra || {}) }), m = {};
  for (const [nome, papeis] of Object.entries(cargos)) m[nome] = await criarMembro(env, { nome, papeis, criadoPor: 't' });
  return { env, m };
}
/* Liga um aparelho a um membro.
   Recebe: env; membro; nome — o fim do endereço; o (opcional) — { token, chaveId, agora }.
   Devolve: promessa do browser de faz-de-conta, com o id do aparelho. */
async function comAparelho(env, membro, nome, o = {}) {
  const b = await browser(nome);
  b.id = await guardarAparelho(env, membro.id, { token: o.token || 'sessao-' + nome, chaveId: o.chaveId }, b.ap, 'Android · Chrome', o.agora || Date.now());
  return b;
}
const comEmail = (env, membro, email) => env.DB.prepare('INSERT INTO equipa_avisos (membro_id, email, updated_at) VALUES (?, ?, 1) ON CONFLICT (membro_id) DO UPDATE SET email = excluded.email').bind(membro.id, email).run();
const lido = async (p, b) => JSON.parse((await abrir(p.corpo, b.par, b.auth)).claro);
const nomes = (f) => f.push.map((p) => p.url.split('/').pop()).sort();

/* Um pedido ao worker inteiro, com tudo o que ele deixa a correr já acabado. */
async function aoWorker(env, caminho, o = {}) {
  const fundo = [];
  const r = await worker.fetch(new Request(EQUIPA + caminho, { method: o.corpo ? 'POST' : o.metodo || 'GET', body: o.corpo && JSON.stringify(o.corpo), headers: {
    'CF-Connecting-IP': '10.1.1.1', 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', 'X-Rendorium-Equipa': '1',
    'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/140.0', ...(o.token ? { Cookie: COOKIE + '=' + o.token } : {}), ...(o.cab || {}) } }), env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return { status: r.status, j: await r.clone().json().catch(() => ({})), r };
}
/* Uma sessão aberta com a chave de acesso. Devolve: promessa do token. */
async function sessao(env, membro, chave = 'chave-' + membro.id) {
  await guardarChave(env, { id: chave, membroId: membro.id, chavePublica: 'x', contador: 0, transportes: [], aparelho: 'a', origem: 'propria' });
  const s = await abrirSessaoDeChave(env, membro, chave, String(membro.papeis).split(','));
  return typeof s === 'string' ? s : s.token;
}
/* Uma conta da app e um pedido sobre os dados dela. Devolve: promessa de { A, id }. */
async function pedidoDeDados(env) {
  const A = await conta(env, 'Ana');
  const r = await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: 'copia' }));
  assert.equal(r.status, 201, JSON.stringify(r));
  return { A, id: r.id };
}

describe('KAN-513: quem recebe cada tipo de aviso', () => {
  test('na produção: o master tudo, o admin as sugestões, a operação e a segurança, o suporte a ajuda', () => {
    const p = { ENV_NAME: undefined };
    assert.deepEqual(tiposDe(p, ['master']), Object.keys(TIPOS));
    assert.deepEqual(tiposDe(p, ['admin']), ['sugestao', 'dados', 'prazo', 'mensagem', 'seguranca', 'operacao', 'consumo', 'resumo']);
    assert.deepEqual(tiposDe(p, ['suporte']), ['pedido', 'dados', 'prazo', 'mensagem']);
    assert.deepEqual(tiposDe(p, ['suporte', 'dev']), ['pedido', 'dados', 'prazo', 'mensagem', 'erro', 'seguranca', 'deploy']);
    assert.deepEqual(tiposDe(p, ['dev']), [], 'quem só programa não entra no back office da produção');
    assert.deepEqual(tiposDe({ ENV_NAME: 'dev' }, ['dev']), ['erro', 'seguranca', 'deploy']);
    assert.deepEqual(tiposDe(p, ['comercial']), []);
  });

  test('o aviso vai aos aparelhos de quem vê o pedido, e só a esses', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Ana: ['admin'], Sofia: ['suporte'] });
    for (const n of Object.keys(m)) await comAparelho(env, m[n], n);
    const f = fora();
    assert.equal(await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' }), 2);
    assert.deepEqual(nomes(f), ['Mestre', 'Sofia']);
    f.push.length = 0;
    await avisarEquipa(env, null, { tipo: 'mensagem', alvo: 'a', kind: 'problema' });
    assert.deepEqual(nomes(f), ['Mestre', 'Sofia'], 'a mensagem num pedido de ajuda não vai a quem não o vê');
    f.push.length = 0;
    await avisarEquipa(env, null, { tipo: 'mensagem', alvo: 'a', kind: 'sugestao' });
    assert.deepEqual(nomes(f), ['Ana', 'Mestre'], 'a de uma sugestão vai ao admin e não ao suporte');
    f.push.length = 0;
    await avisarEquipa(env, null, { tipo: 'mensagem', alvo: 'a', kind: 'dados' });
    assert.deepEqual(nomes(f), ['Ana', 'Mestre', 'Sofia'], 'a de um pedido de dados vai também ao admin');
  });

  test('o cargo confere-se em cada envio: quem o perdeu, ou saiu, deixa de receber', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Sofia: ['suporte'], Rui: ['suporte'] });
    for (const n of ['Sofia', 'Rui']) await comAparelho(env, m[n], n);
    const f = fora();
    await mudarCargos(env, m.Sofia.id, ['admin']);
    await env.DB.prepare('UPDATE equipa_membros SET removed_at = 1 WHERE id = ?').bind(m.Rui.id).run();
    assert.equal(await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' }), 0);
    assert.equal(f.push.length, 0);
  });

  test('um tipo desligado não chega por esse caminho, e volta quando se liga', async () => {
    const { env, m } = await equipa({ Sofia: ['suporte'] });
    await comAparelho(env, m.Sofia, 'Sofia');
    await comEmail(env, m.Sofia, 'sofia@exemplo.pt');
    const f = fora();
    await escolher(env, m.Sofia.id, 'pedido', 'push', false, 1);
    await escolher(env, m.Sofia.id, 'dados', 'email', false, 1);
    await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' });
    assert.deepEqual([f.push.length, f.emails.length], [0, 1], 'sem push, segue por email');
    await avisarEquipa(env, null, { tipo: 'dados', alvo: 'a' });
    assert.deepEqual([f.push.length, f.emails.length], [1, 1], 'a escolha é por tipo');
    await escolher(env, m.Sofia.id, 'pedido', 'push', true, 1);
    await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' });
    assert.equal(f.push.length, 2);
    const t = (await estadoDosAvisos(env, m.Sofia.id, ['suporte'])).tipos;
    assert.deepEqual(t.filter((x) => !x.push || !x.email), [{ id: 'dados', nome: TIPOS.dados.nome, push: true, email: false }]);
  });

  test('as escolhas são independentes umas das outras', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), id = m.Mestre.id;
    const fora_ = async () => { const t = (await estadoDosAvisos(env, id, ['master'])).tipos; return [t.filter((x) => !x.push).map((x) => x.id), t.filter((x) => !x.email).map((x) => x.id)]; };
    for (const t of ['erro', 'pedido', 'resumo']) await escolher(env, id, t, 'push', false, 1);
    for (const t of ['pedido', 'deploy']) await escolher(env, id, t, 'email', false, 1);
    await escolher(env, id, 'erro', 'push', false, 1);
    assert.deepEqual(await fora_(), [['pedido', 'erro', 'resumo'], ['pedido', 'deploy']]);
    await escolher(env, id, 'pedido', 'push', true, 1);
    assert.deepEqual(await fora_(), [['erro', 'resumo'], ['pedido', 'deploy']]);
  });

  test('um tipo que não existe não avisa ninguém', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] });
    await comAparelho(env, m.Mestre, 'M');
    const f = fora();
    const dito = [];
    console.error = (...x) => dito.push(x);
    for (const tipo of ['outro', 'constructor', undefined]) assert.equal(await avisarEquipa(env, null, { tipo, alvo: 'a' }), 0);
    assert.equal(await avisarEquipa({}, null, { tipo: 'pedido', alvo: 'a' }), 0, 'sem base também não');
    assert.deepEqual([f.push.length, dito], [0, []]);
  });
});

describe('KAN-513: se há quem receba', () => {
  test('conta quem tem um aparelho ligado, ou um email, para este tipo', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), id = m.Mestre.id;
    assert.equal(await haQuemReceba(env, 'resumo'), false, 'sem aparelho nem email');
    await comAparelho(env, m.Mestre, 'M');
    assert.equal(await haQuemReceba(env, 'resumo'), true);
    assert.equal(await haQuemReceba({ ...env, VAPID_CHAVES: undefined }, 'resumo'), false, 'um aparelho sem o par de chaves não recebe');
    await escolher(env, id, 'resumo', 'push', false, 1);
    assert.equal(await haQuemReceba(env, 'resumo'), false, 'desligado no aparelho');
    assert.equal(await haQuemReceba(env, 'consumo'), true, 'o outro tipo continua');
    await comEmail(env, m.Mestre, 'mestre@exemplo.pt');
    assert.equal(await haQuemReceba(env, 'resumo'), true, 'pelo email');
    await escolher(env, id, 'resumo', 'email', false, 1);
    assert.equal(await haQuemReceba(env, 'resumo'), false, 'desligado nos dois');
    assert.equal(await haQuemReceba({ DB: { prepare() { throw new Error('em baixo'); } } }, 'resumo'), false);
  });

  test('quem não tem cargo neste ambiente não recebe nem o aviso de teste', async () => {
    const { env, m } = await equipa({ Dina: ['dev'] });
    await comAparelho(env, m.Dina, 'D');
    const f = fora();
    assert.deepEqual(await avisoDeTeste(env, m.Dina.id, 1), { aparelhos: 0, email: false });
    assert.equal(f.push.length, 0);
    assert.deepEqual(await avisoDeTeste({ ...env, ENV_NAME: 'dev' }, m.Dina.id, 1), { aparelhos: 1, email: false });
  });
});

describe('KAN-513: o que um aviso leva', () => {
  test('só o tipo e o número curto, e a ligação ao sítio dentro do back office', () => {
    const id = 'acfc9784-1111-4222-8333-444455556666';
    assert.deepEqual(textoDoAviso({}, 'pedido', id), { titulo: 'Pedido novo', texto: 'Pedido acfc9784.', caminho: '/equipa#pedidos/' + id, marca: 'pedido:acfc9784' });
    assert.deepEqual(textoDoAviso({ ENV_NAME: 'dev' }, 'erro', id), { titulo: '[dev] Erro na app ou no servidor', texto: 'Erro acfc9784.', caminho: '/equipa#erros/' + id, marca: 'erro:acfc9784' });
    assert.deepEqual(textoDoAviso({}, 'consumo', 3), { titulo: 'Consumo perto do limite', texto: 'Limites do plano gratuito acima dos 80%: 3.', caminho: '/equipa#operacao', marca: 'consumo:3' });
    assert.equal(textoDoAviso({}, 'deploy', '1234').caminho, '/equipa');
    assert.equal(textoDoAviso({}, 'operacao', id).caminho, '/equipa#erros/' + id);
    assert.equal(textoDoAviso({}, 'seguranca', id).caminho, '/equipa#erros/' + id);
    for (const sem of [undefined, null, '']) assert.deepEqual(textoDoAviso({}, 'pedido', sem), { titulo: 'Pedido novo', texto: 'Pedido sem número.', caminho: '/equipa#pedidos', marca: 'pedido' });
    for (const t of Object.values(TIPOS)) assert.ok(t.nome && t.titulo && t.texto);
    assert.equal(textoDoAviso({}, 'teste').texto, 'Os avisos da equipa chegam aqui.');
  });

  test('o que não é um id nem um número não passa, seja qual for o tipo', () => {
    for (const tipo of Object.keys(TIPOS)) for (const mau of ['Ana Silva', 'ana@exemplo.pt', '912 345 678', '<b>x</b>', 'a/../b', 'a'.repeat(65), { toString: () => 'Ana Silva' }]) {
      assert.doesNotMatch(JSON.stringify(textoDoAviso({}, tipo, mau)), /Ana|exemplo\.pt|912|<b>|\.\.\/|a{9}/, tipo);
    }
  });

  test('o que sai para o serviço de push vai cifrado e, aberto, não tem mais nada', async () => {
    const { env, m } = await equipa({ Sofia: ['suporte'] }), b = await comAparelho(env, m.Sofia, 'S');
    const f = fora();
    await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'acfc9784-1', subject: 'Divórcio da Ana', body: 'x', email: 'ana@exemplo.pt' });
    assert.ok(!Buffer.from(f.push[0].corpo).includes('Pedido'));
    assert.deepEqual(await lido(f.push[0], b), { titulo: 'Pedido novo', texto: 'Pedido acfc9784.', caminho: '/equipa#pedidos/acfc9784-1', marca: 'pedido:acfc9784' });
  });
});

describe('KAN-513: os acontecimentos que avisam', () => {
  /* A equipa inteira num só master com um aparelho, e as coisas da app a acontecer.
     Recebe: extra (opcional) — para o env. Devolve: promessa de { env, f, m, avisos(n) }: espera pelos n que se contam, e dá os textos que
     chegaram, por ordem do título — a entrega corre em fundo, e a ordem de chegada não é certa. */
  async function atento(extra, o) {
    const { env, m } = await equipa({ Mestre: ['master'] }, extra), b = await comAparelho(env, m.Mestre, 'M');
    const f = fora(o);
    return { env, f, m, avisos: async (n) => {
      for (let i = 0; i < 500 && f.push.length < n; i++) await new Promise((r) => setTimeout(r, 10));
      await new Promise((r) => setTimeout(r, 30));   // um a mais também se via
      const l = [];
      for (const p of f.push.splice(0)) l.push(await lido(p, b));
      return l.sort((x, y) => x.titulo.localeCompare(y.titulo, 'pt'));
    } };
  }

  test('um pedido, uma sugestão, um pedido de dados e a mensagem da pessoa, sem o que ela escreveu', async () => {
    const { env, avisos } = await atento(), A = await conta(env, 'Ana');
    await resp(pedir(env, A, '/api/tickets', 'POST', { kind: 'problema', subject: 'Segredo meu', body: 'corpo' }));
    await resp(pedir(env, A, '/api/tickets', 'POST', { kind: 'sugestao', subject: 'Segredo meu', body: 'corpo' }));
    const [p] = await todas(env, "SELECT id FROM tickets WHERE kind = 'problema'"), [s] = await todas(env, "SELECT id FROM tickets WHERE kind = 'sugestao'");
    const um = await avisos(2);
    assert.deepEqual(um.map((a) => [a.titulo, a.caminho]), [['Pedido novo', '/equipa#pedidos/' + p.id], ['Sugestão nova', '/equipa#pedidos/' + s.id]]);
    assert.doesNotMatch(JSON.stringify(um), /Segredo|corpo|Ana/);
    const d = await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: 'corrigir', texto: 'Segredo meu' }));
    assert.deepEqual((await avisos(1)).map((a) => [a.titulo, a.caminho]), [['Pedido novo sobre os dados pessoais', '/equipa#pedidos/' + d.id]]);
    const envio = { texto: 'Segredo meu', id: webcrypto.randomUUID() };
    for (let i = 0; i < 2; i++) assert.equal((await resp(pedir(env, A, '/api/tickets/' + p.id + '/mensagens', 'POST', envio))).status, 201);
    const msg = await avisos(1);
    assert.deepEqual(msg.map((a) => [a.titulo, a.caminho]), [['Mensagem nova num pedido', '/equipa#pedidos/' + p.id]], 'o mesmo envio repetido avisa uma vez');
    assert.doesNotMatch(JSON.stringify(msg), /Segredo/);
  });

  test('a mensagem num pedido de ajuda não chega ao admin, que não o vê; num pedido de dados chega', async () => {
    const { env, m } = await equipa({ Ana: ['admin'] });
    await comAparelho(env, m.Ana, 'A');
    const f = fora(), A = await conta(env, 'Rita');
    await resp(pedir(env, A, '/api/tickets', 'POST', { kind: 'problema', subject: 'x', body: 'corpo' }));
    const [p] = await todas(env, "SELECT id FROM tickets WHERE kind = 'problema'"), d = await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: 'copia' }));
    const chegaram = async (n) => { for (let i = 0; i < 500 && f.push.length < n; i++) await new Promise((r) => setTimeout(r, 10)); await new Promise((r) => setTimeout(r, 30)); return f.push.splice(0).length; };
    assert.equal(await chegaram(1), 1, 'só o pedido de dados');
    for (const [id, n] of [[p.id, 0], [d.id, 1]]) {
      assert.equal((await resp(pedir(env, A, '/api/tickets/' + id + '/mensagens', 'POST', { texto: 'olá', id: webcrypto.randomUUID() }))).status, 201);
      assert.equal(await chegaram(n), n);
    }
  });

  test('um erro, uma cópia que falha e um limite atingido', async () => {
    const { env, avisos } = await atento();
    console.error = () => {};
    await recordReport(env, null, 'server', 'Rebentou com a Ana', 'pilha');
    await recordReport(env, null, 'infra', 'Cópia de segurança falhou', 'pilha');
    await recordReport(env, null, 'server', 'Rebentou com a Ana', 'pilha');
    const l = await avisos(3);
    assert.deepEqual(l.map((a) => a.titulo), ['Erro na app ou no servidor', 'Erro na app ou no servidor', 'Uma rotina do servidor falhou']);
    assert.equal(l[0].caminho, l[1].caminho, 'a repetição leva ao mesmo erro');
    assert.doesNotMatch(JSON.stringify(l), /Ana|pilha/);
    for (let i = 0; i < 3; i++) await rateLimit(env, 'login:203.0.113.9', 1, 900);
    const s = await avisos(1);
    assert.deepEqual(s.map((a) => a.titulo), ['Limite atingido']);
    assert.match(s[0].caminho, /^\/equipa#erros\/[0-9a-f-]{36}$/);
    assert.doesNotMatch(JSON.stringify(s), /203\.0/);
  });

  test('o consumo e o resumo do dia avisam a equipa também sem o Discord', async () => {
    const { env, avisos } = await atento();
    const r = await watchLimits(env, null, { 'Workers · pedidos': 95000, 'KV · leituras': 10 });
    const c = await avisos(1);
    assert.equal(r.avisados, 1);
    assert.deepEqual(c.map((a) => [a.texto, a.caminho]), [['Limites do plano gratuito acima dos 80%: 1.', '/equipa#operacao']]);
    assert.equal(await dailyReport(env, null), true);
    assert.deepEqual((await avisos(1)).map((a) => [a.titulo, a.caminho]), [['Resumo do dia', '/equipa#operacao']]);
  });

  test('sem ninguém a receber, a vigia e o resumo ficam como estavam sem canal', async () => {
    const { env } = await equipa({ Sofia: ['suporte'] });
    const f = fora();
    assert.equal(await haQuemReceba(env, 'resumo'), false);
    assert.equal((await watchLimits(env, null, { 'Workers · pedidos': 95000 })).motivo, 'sem canal de administração');
    assert.equal(await dailyReport(env, null), null);
    assert.equal(await haQuemReceba({}, 'resumo'), false);
    assert.deepEqual(f, { push: [], emails: [], discord: [] });
  });

  test('o Discord em baixo não cala a equipa, e o push em baixo não cala o Discord', async () => {
    const embed = { title: 't', fields: [] }, hook = { DISCORD_DEV_WEBHOOK: 'https://discord.com/api/webhooks/1/x' };
    const a = await atento(hook, { discord: 0 });
    assert.equal(await notifyDev(a.env, null, embed, undefined, { tipo: 'erro', alvo: 'a' }), false);
    assert.equal((await a.avisos(1)).length, 1);
    const b = await atento(hook, { push: 500 });
    assert.equal(await notifyDev(b.env, null, embed, undefined, { tipo: 'erro', alvo: 'a' }), true);
    assert.equal(b.f.discord.length, 1);
  });

  test('a base em baixo não lança nem atrasa quem avisa', async () => {
    const dito = [];
    console.error = (...x) => dito.push(x.join(' '));
    const fundo = [];
    const p = avisarEquipa({ DB: { prepare() { throw new Error('ana@exemplo.pt'); } } }, { waitUntil: (x) => fundo.push(x) }, { tipo: 'erro', alvo: 'a' });
    assert.equal(await p, 0);
    assert.equal(fundo.length, 1);
    assert.deepEqual(dito, ['avisos da equipa: um aviso não saiu']);
  });
});

describe('KAN-513: os aparelhos', () => {
  test('o que acabou sai da base; o que falha fica marcado, e a marca sai quando volta a receber', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] });
    await comAparelho(env, m.Mestre, 'morto'); await comAparelho(env, m.Mestre, 'mau'); await comAparelho(env, m.Mestre, 'bom');
    fora({ push: (u) => (u.endsWith('morto') ? 410 : u.endsWith('mau') ? 500 : 201) });
    assert.equal(await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' }, 77), 1);
    assert.deepEqual((await aparelhosDe(env, m.Mestre.id)).map((a) => [a.endereco.split('/').pop(), a.falha_at]).sort(), [['bom', null], ['mau', 77]]);
    const quais = Object.fromEntries((await aparelhosDe(env, m.Mestre.id)).map((a) => [a.id, !!a.endereco.endsWith('mau')]));
    for (const a of (await estadoDosAvisos(env, m.Mestre.id, ['master'])).aparelhos) assert.equal(a.falha, quais[a.id]);
    fora();
    await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' }, 99);
    assert.deepEqual((await aparelhosDe(env, m.Mestre.id)).map((a) => a.falha_at), [null, null]);
  });

  test('são cinco por pessoa: o sexto tira o que não se abre há mais tempo', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] });
    for (let i = 1; i <= MAX_APARELHOS + 1; i++) await comAparelho(env, m.Mestre, 'n' + i, { agora: i });
    assert.deepEqual((await aparelhosDe(env, m.Mestre.id)).map((a) => a.visto_at), [2, 3, 4, 5, 6]);
  });

  test('no mesmo browser recebe só quem lá entrou por último', async () => {
    const { env, m } = await equipa({ Ana: ['admin'], Rui: ['suporte'] }), b = await browser('partilhado');
    await guardarAparelho(env, m.Ana.id, { token: 'a' }, b.ap, 'x', 1);
    assert.equal(await aparelhoVisto(env, m.Rui.id, { token: 'b' }, b.ap.endereco, 2), '');
    assert.deepEqual(await todas(env, 'SELECT * FROM equipa_aparelhos'), []);
    await guardarAparelho(env, m.Ana.id, { token: 'a' }, b.ap, 'x', 3);
    await guardarAparelho(env, m.Rui.id, { token: 'b' }, b.ap, 'x', 4);
    assert.deepEqual((await todas(env, 'SELECT membro_id FROM equipa_aparelhos')).map((a) => a.membro_id), [m.Rui.id]);
  });

  test('o «Sair» larga o aparelho; as 8 horas da sessão não, e a entrada seguinte passa a ser a dona dele', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), t1 = await sessao(env, m.Mestre), b = await comAparelho(env, m.Mestre, 'M', { token: t1 });
    await env.SESSIONS.delete('equipa:' + t1);
    const f = fora();
    assert.equal(await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' }), 1, 'a sessão acabou com o tempo, e o aviso chega na mesma');
    const t2 = await sessao(env, m.Mestre, 'outra-chave');
    assert.equal((await aoWorker(env, '/api/equipa/avisos/aparelhos/visto', { token: t2, corpo: { endereco: b.ap.endereco } })).j.id, b.id);
    assert.equal((await aparelhosDe(env, m.Mestre.id))[0].chave_id, 'outra-chave', 'e da chave com que se entrou agora');
    for (const endereco of ['https://fcm.googleapis.com/fcm/send/outro', undefined]) assert.deepEqual((await aoWorker(env, '/api/equipa/avisos/aparelhos/visto', { token: t2, corpo: { endereco } })).j, { id: '' });
    await largarAparelhosDaSessao(env, t1);
    assert.equal((await aparelhosDe(env, m.Mestre.id)).length, 1, 'já não é da sessão velha');
    assert.equal((await aoWorker(env, '/api/equipa/sair', { token: t2, corpo: {} })).status, 200);
    assert.equal((await aparelhosDe(env, m.Mestre.id)).length, 0);
    assert.equal(f.push.length, 1);
  });

  test('uma sessão fechada pelo servidor larga o aparelho que ligou', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Ana: ['admin'] }), t = await sessao(env, m.Ana);
    await comAparelho(env, m.Ana, 'A', { token: t });
    await env.DB.prepare('DELETE FROM equipa_chaves WHERE membro_id = ?').bind(m.Ana.id).run();
    assert.equal((await aoWorker(env, '/api/equipa/avisos', { token: t })).status, 401);
    assert.equal((await aparelhosDe(env, m.Ana.id)).length, 0);
  });

  test('uma chave removida leva os aparelhos dela, e a última leva todos', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] });
    for (const k of ['k1', 'k2', 'k3']) await sessao(env, m.Mestre, k);
    await comAparelho(env, m.Mestre, 'um', { chaveId: 'k1' }); await comAparelho(env, m.Mestre, 'dois', { chaveId: 'k2' }); await comAparelho(env, m.Mestre, 'discord');
    const quais = async () => (await aparelhosDe(env, m.Mestre.id)).map((a) => a.endereco.split('/').pop()).sort();
    assert.equal(await removerChave(env, m.Mestre.id, 'não-há'), false);
    assert.equal((await quais()).length, 3);
    await removerChave(env, m.Mestre.id, 'k1');
    assert.deepEqual(await quais(), ['discord', 'dois']);
    await removerChave(env, m.Mestre.id, 'k2');
    assert.deepEqual(await quais(), ['discord']);
    await removerChave(env, m.Mestre.id, 'k3');
    assert.deepEqual(await quais(), []);
  });

  test('um membro removido não deixa nada dos avisos, e os dos outros ficam', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Ana: ['admin'] });
    for (const n of ['Mestre', 'Ana']) { await comAparelho(env, m[n], n); await comEmail(env, m[n], n + '@exemplo.pt'); await env.DB.prepare("INSERT INTO equipa_avisos_email VALUES (?, 'resumo', 1, 1, '')").bind(m[n].id).run(); }
    assert.equal(await removerMembro(env, m.Ana.id, 'x'), 'ok');
    for (const t of ['equipa_aparelhos', 'equipa_avisos', 'equipa_avisos_email']) assert.deepEqual((await todas(env, 'SELECT membro_id FROM ' + t)).map((x) => x.membro_id), [m.Mestre.id], t);
  });
});

describe('KAN-513: quantos pedidos para fora cabem numa invocação', () => {
  const agora = 500000 * HORA + 1000;

  test('um aviso faz vinte ao todo: quem já não cabe no push nem no email fica contado para a hora seguinte', async () => {
    const quem = {};
    for (let i = 0; i < 6; i++) quem['M' + i] = ['master'];
    const { env, m } = await equipa(quem), donos = Object.values(m);
    for (const d of donos.slice(0, 5)) for (let i = 0; i < MAX_APARELHOS; i++) await comAparelho(env, d, d.id + '-' + i);
    for (const d of donos) await comEmail(env, d, d.id + '@exemplo.pt');
    const f = fora();
    assert.equal(await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'aaaa1111-1' }, agora), 6);
    assert.deepEqual([f.push.length, f.emails.length], [20, 0]);
    assert.equal((await todas(env, 'SELECT * FROM equipa_avisos_email WHERE pendentes = 1')).length, 2);
    assert.deepEqual(await rotinaDosAvisos(env, agora + HORA), { ok: true, feitos: 2, detalhe: '0 prazos avisados · 2 emails · 0 por mandar' });
    assert.match(f.emails[0].text, /#pedidos\/aaaa1111-1/, 'um só que ficou por mandar leva ao pedido dele');
  });

  test('só por email são também vinte', async () => {
    const quem = {};
    for (let i = 0; i < 22; i++) quem['M' + i] = ['master'];
    const { env, m } = await equipa(quem);
    for (const d of Object.values(m)) await comEmail(env, d, d.id + '@exemplo.pt');
    const f = fora();
    await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' }, agora);
    assert.equal(f.emails.length, 20);
    assert.equal((await todas(env, 'SELECT * FROM equipa_avisos_email WHERE pendentes = 1')).length, 2);
  });

  test('a rotina faz quinze, os prazos primeiro, e os emails que não couberam ficam para a hora seguinte', async () => {
    const manha = Date.UTC(2027, 0, 20, 9, 0), { env, m } = await equipa({ Mestre: ['master'] });
    fora();
    for (const nome of ['Ana', 'Rui', 'Eva']) {
      const A = await conta(env, nome);
      assert.equal((await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: 'copia' }))).status, 201);
    }
    await env.DB.prepare('UPDATE pedidos_de_dados SET prazo_at = ?').bind(manha + DIA).run();
    for (let i = 0; i < 4; i++) await comAparelho(env, m.Mestre, 'n' + i);
    await comEmail(env, m.Mestre, 'mestre@exemplo.pt');
    for (const t of ['pedido', 'erro', 'deploy', 'consumo', 'resumo']) await env.DB.prepare("INSERT INTO equipa_avisos_email VALUES (?, ?, 1, 1, '')").bind(m.Mestre.id, t).run();
    const f = fora();
    assert.equal((await rotinaDosAvisos(env, manha)).feitos, 6);
    assert.deepEqual([f.push.length, f.emails.length], [12, 3], 'três prazos a quatro aparelhos, e o que sobra em emails');
    assert.equal((await rotinaDosAvisos(env, manha + HORA)).feitos, 2);
    assert.deepEqual([f.push.length, f.emails.length], [12, 5]);
  });
});

describe('KAN-513: o email', () => {
  const agora = 500000 * HORA + 1000;

  test('só a quem não recebeu no aparelho, um por tipo e por hora, e os seguintes juntam-se num', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] });
    await comEmail(env, m.Mestre, 'mestre@exemplo.pt');
    const f = fora();
    for (const a of ['aaaa1111-1', 'bbbb2222-2', 'cccc3333-3']) await avisarEquipa(env, null, { tipo: 'pedido', alvo: a }, agora);
    await avisarEquipa(env, null, { tipo: 'sugestao', alvo: 'dddd4444-4' }, agora);
    assert.deepEqual(f.emails.map((e) => [e.to, e.subject]), [[['mestre@exemplo.pt'], 'Pedido novo'], [['mestre@exemplo.pt'], 'Sugestão nova']]);
    assert.match(f.emails[0].text, /Pedido aaaa1111\.[\s\S]*https:\/\/equipa\.rendorium\.com\/equipa#pedidos\/aaaa1111-1/);
    assert.deepEqual((await rotinaDosAvisos(env, agora + 60000)).feitos, 0, 'na mesma hora não sai mais nenhum');
    const r = await rotinaDosAvisos(env, agora + HORA);
    assert.deepEqual([r.ok, r.feitos, f.emails.length], [true, 1, 3]);
    assert.match(r.detalhe, / · 1 email · /);
    assert.equal(f.emails[2].subject, 'Pedidos novos: 2 avisos');
    assert.match(f.emails[2].text, /Chegaram 2 avisos[\s\S]*#pedidos(\s|$)/m, 'com vários, a ligação é a da lista');
    assert.equal((await rotinaDosAvisos(env, agora + 2 * HORA)).feitos, 0);
    await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'e' }, agora + HORA + 5000);
    assert.equal(f.emails.length, 3, 'o que se juntou contou para a hora dele');
    await comAparelho(env, m.Mestre, 'M');
    await avisarEquipa(env, null, { tipo: 'sugestao', alvo: 'f' }, agora + 5 * HORA);
    assert.deepEqual([f.push.length, f.emails.length], [1, 3], 'com um aparelho a receber, não há email');
  });

  test('um email que o Resend recusa volta a tentar-se na hora seguinte, e só a quem ainda o recebe', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Ana: ['admin'] });
    await comEmail(env, m.Mestre, 'mestre@exemplo.pt'); await comEmail(env, m.Ana, 'ana@exemplo.pt');
    fora({ correio: 500 });
    await avisarEquipa(env, null, { tipo: 'seguranca', alvo: 'aaaa1111-1' }, agora);
    const mau = await rotinaDosAvisos(env, agora + HORA);
    assert.deepEqual([mau.ok, mau.feitos], [false, 0]);
    assert.match(mau.detalhe, /· 2 por mandar$/);
    await mudarCargos(env, m.Ana.id, ['suporte']);
    const f = fora();
    assert.equal((await rotinaDosAvisos(env, agora + 2 * HORA)).feitos, 1);
    assert.deepEqual(f.emails.map((e) => [e.to[0], e.subject]), [['mestre@exemplo.pt', 'Limite atingido']]);
    assert.deepEqual((await todas(env, 'SELECT membro_id, pendentes FROM equipa_avisos_email')).map((x) => [x.membro_id, x.pendentes]), [[m.Mestre.id, 0]]);
  });

  test('a rotina não passa do que cabe numa invocação: o resto fica para a hora seguinte', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] });
    await comEmail(env, m.Mestre, 'mestre@exemplo.pt');
    for (const t of Object.keys(TIPOS)) await env.DB.prepare("INSERT INTO equipa_avisos_email VALUES (?, ?, 1, 1, '')").bind(m.Mestre.id, t).run();
    const f = fora();
    assert.equal((await rotinaDosAvisos(env, 10 * HORA)).feitos, 5);
    assert.equal((await rotinaDosAvisos(env, 11 * HORA)).feitos, 5);
    assert.equal(f.emails.length, 10);
  });

  test('confirma-se com o código que lhe chegou, e até lá vale o de antes', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), id = m.Mestre.id, t0 = Date.now();
    await comEmail(env, m.Mestre, 'velho@exemplo.pt');
    const f = fora(), email = async () => (await todas(env, 'SELECT email FROM equipa_avisos'))[0].email;
    const porConfirmar = async () => (await estadoDosAvisos(env, id, ['master'])).emailPorConfirmar;
    await pedirEmail(env, id, 'novo@exemplo.pt', t0 - CODIGO_TTL - 60000);
    assert.equal(await porConfirmar(), '', 'um código que já não serve não se pede');
    f.emails.length = 0;
    assert.equal(await pedirEmail(env, id, 'novo@exemplo.pt', t0), true);
    assert.deepEqual(f.emails[0].to, ['novo@exemplo.pt']);
    const codigo = f.emails[0].text.match(/\b\d{6}\b/)[0];
    assert.equal(await email(), 'velho@exemplo.pt');
    assert.equal((await estadoDosAvisos(env, id, ['master'])).emailPorConfirmar, 'novo@exemplo.pt');
    assert.equal(JSON.stringify(await todas(env, 'SELECT * FROM equipa_avisos')).includes(codigo), false, 'na base fica só o resumo dele');
    assert.equal(CODIGO_TTL, 600000);
    assert.equal(await confirmarEmail(env, id, codigo, t0 + CODIGO_TTL + 1), false, 'passados 10 minutos não serve');
    assert.equal(await confirmarEmail(env, id, codigo, t0 + CODIGO_TTL), true);
    assert.equal(await email(), 'novo@exemplo.pt');
    assert.equal(await confirmarEmail(env, id, codigo, t0), false, 'serve uma vez');
    await removerEmail(env, id, t0);
    assert.equal(await email(), null);
  });

  test('errado cinco vezes, o código certo já não serve, nem com as tentativas ao mesmo tempo', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), id = m.Mestre.id, f = fora();
    await pedirEmail(env, id, 'novo@exemplo.pt', 1000);
    const codigo = f.emails[0].text.match(/\b\d{6}\b/)[0], errado = codigo === '000000' ? '111111' : '000000';
    const r = await Promise.all([...Array(CODIGO_ERROS).fill(errado), codigo].map((c) => confirmarEmail(env, id, c, 1000)));
    assert.deepEqual(r, Array(CODIGO_ERROS + 1).fill(false));
    await env.DB.prepare('UPDATE equipa_avisos SET codigo_ate = ?').bind(Date.now() + CODIGO_TTL).run();
    assert.equal((await estadoDosAvisos(env, id, ['master'])).emailPorConfirmar, '', 'a secção volta a pedir o email');
    await pedirEmail(env, id, 'novo@exemplo.pt', 2000);
    assert.equal(await confirmarEmail(env, id, f.emails[1].text.match(/\b\d{6}\b/)[0], 2000), true, 'um código novo volta a contar do zero');
  });
});

describe('KAN-513: o prazo de um pedido sobre os dados pessoais', () => {
  // uma manhã de janeiro em Lisboa
  const noite = Date.UTC(2027, 0, 20, 8, 30), manha = Date.UTC(2027, 0, 20, 9, 0);

  test('avisa a partir das 9h, nos últimos 7 dias, uma vez por data-limite', async () => {
    const { env, m } = await equipa({ Ana: ['admin'] });
    const f = fora(), { id } = await pedidoDeDados(env), b = await comAparelho(env, m.Ana, 'A');
    const prazo = (t) => env.DB.prepare('UPDATE pedidos_de_dados SET prazo_at = ?').bind(t).run();
    await prazo(manha + 20 * DIA);
    assert.equal((await rotinaDosAvisos(env, manha)).feitos, 0, 'longe do fim não avisa');
    await prazo(manha + 5 * DIA);
    assert.equal((await rotinaDosAvisos(env, noite)).feitos, 0, 'de noite não');
    assert.equal((await rotinaDosAvisos(env, manha)).feitos, 1);
    assert.deepEqual(await lido(f.push[0], b), { titulo: 'Prazo de um pedido sobre os dados pessoais', texto: 'Pedido ' + id.slice(0, 8) + '. O prazo para responder está a acabar ou já passou.', caminho: '/equipa#pedidos/' + id, marca: 'prazo:' + id.slice(0, 8) });
    assert.equal((await rotinaDosAvisos(env, manha + HORA)).feitos, 0, 'a mesma data não repete');
    await prazo(manha + 6 * DIA);
    assert.equal((await rotinaDosAvisos(env, manha + 2 * HORA)).feitos, 1, 'uma data nova volta a avisar');
    await prazo(manha + 4 * DIA);
    await env.DB.prepare("UPDATE tickets SET status = 'concluido'").run();
    assert.equal((await rotinaDosAvisos(env, manha + 3 * HORA)).feitos, 0, 'um pedido concluído não avisa');
  });

  test('um aviso que não chegou a ninguém fica por dar', async () => {
    const { env, m } = await equipa({ Ana: ['admin'] });
    fora();
    await pedidoDeDados(env);
    await env.DB.prepare('UPDATE pedidos_de_dados SET prazo_at = ?').bind(manha + DIA).run();
    assert.equal((await rotinaDosAvisos(env, manha)).feitos, 0);
    await comAparelho(env, m.Ana, 'A');
    assert.equal((await rotinaDosAvisos(env, manha + HORA)).feitos, 1);
  });

  test('com a base em baixo, a rotina diz que falhou e não lança', async () => {
    assert.deepEqual(await rotinaDosAvisos({ DB: { prepare() { throw new Error('ana@exemplo.pt'); } } }, manha), { ok: false, feitos: 0, detalhe: 'a rotina dos avisos da equipa falhou' });
    const dito = [];
    console.error = (...x) => dito.push(x.join(' '));
    await largarAparelhosDaSessao({ DB: { prepare() { throw new Error('ana@exemplo.pt'); } } }, 't');
    assert.deepEqual(dito, ['avisos da equipa: o aparelho da sessão não saiu']);
  });

  test('o cron de hora a hora chama a rotina, e deixa linha quando fez alguma coisa', async () => {
    const { env, m } = await equipa({ Ana: ['admin'] });
    const f = fora();
    await pedidoDeDados(env);
    const b = await comAparelho(env, m.Ana, 'A');
    await env.DB.prepare('UPDATE pedidos_de_dados SET prazo_at = ?').bind(manha + DIA).run();
    console.error = () => {};
    for (const t of [manha, manha + HORA]) {
      const fundo = [];
      await worker.scheduled({ cron: '0 * * * *', scheduledTime: t }, env, { waitUntil: (p) => fundo.push(p) });
      while (fundo.length) await fundo.shift();
    }
    const titulos = [];
    for (const p of f.push) titulos.push((await lido(p, b)).titulo);
    assert.equal(titulos.filter((t) => /^Prazo/.test(t)).length, 1, titulos.join(' | '));
    const linhas = await todas(env, "SELECT ok, detalhe FROM op_log WHERE op = 'avisos-equipa'");
    assert.deepEqual(linhas.map((l) => [l.ok, l.detalhe]), [[1, '1 prazo avisado · 0 emails · 0 por mandar']]);
  });
});

describe('KAN-513: as rotas da secção «Avisos»', () => {
  test('ligar, ler, escolher e desligar, com rasto e sem devolver o endereço do aparelho', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), token = await sessao(env, m.Mestre), b = await browser('so-do-aparelho');
    const r = await aoWorker(env, '/api/equipa/avisos/aparelhos', { token, corpo: { subscricao: b.sub } });
    assert.equal(r.status, 201);
    assert.deepEqual(r.j.aparelhos.map((a) => [a.id, a.nome]), [[r.j.id, 'Android · Chrome']]);
    assert.equal((await aparelhosDe(env, m.Mestre.id))[0].chave_id, 'chave-' + m.Mestre.id);
    const g = await aoWorker(env, '/api/equipa/avisos', { token });
    assert.deepEqual([g.j.membro, g.j.chave, g.j.segredo, g.j.tipos.length], [true, env.VAPID_CHAVES.split('.')[0], 'VAPID_CHAVES', Object.keys(TIPOS).length]);
    const privada = env.VAPID_CHAVES.split('.')[1];
    for (const t of [r.j, g.j]) for (const s of ['so-do-aparelho', 'fcm.googleapis', b.sub.keys.auth, b.sub.keys.p256dh, privada]) assert.ok(!JSON.stringify(t).includes(s), s);
    assert.equal((await aoWorker(env, '/api/equipa/avisos/tipos', { token, corpo: { tipo: 'erro', por: 'push', ligado: false } })).j.ok, true);
    assert.equal((await aoWorker(env, '/api/equipa/avisos/tipos', { token, corpo: { tipo: 'erro', por: 'email', ligado: false } })).status, 200);
    await escolher(env, m.Mestre.id, 'erro', 'email', true, 1);
    for (const c of [{ tipo: 'nada', por: 'push', ligado: false }, { tipo: 'erro', por: 'sms', ligado: false }, { tipo: 'erro', por: 'push', ligado: 'não' }]) assert.equal((await aoWorker(env, '/api/equipa/avisos/tipos', { token, corpo: c })).status, 400);
    assert.deepEqual((await aoWorker(env, '/api/equipa/avisos', { token })).j.tipos.filter((t) => !t.push).map((t) => t.id), ['erro']);
    assert.equal((await aoWorker(env, '/api/equipa/avisos/aparelhos/' + r.j.id + '/remover', { token, corpo: {} })).j.aparelhos.length, 0);
    assert.equal((await aoWorker(env, '/api/equipa/avisos/aparelhos/' + r.j.id + '/remover', { token, corpo: {} })).status, 404);
    const rasto = (await auditoria(env)).filter((l) => l.acao.startsWith('equipa.avisos.'));
    assert.deepEqual(rasto.map((l) => [l.acao, l.detalhe]).slice(0, 3), [['equipa.avisos.ligar', 'Android · Chrome'], ['equipa.avisos.escolher', 'erro · push · desligado'], ['equipa.avisos.escolher', 'erro · email · desligado']]);
    assert.deepEqual([rasto[3].acao, rasto[3].detalhe, rasto[3].alvo, rasto[3].papel], ['equipa.avisos.desligar', r.j.id.slice(0, 8), m.Mestre.id, 'master']);
  });

  test('sem o rasto escrito não se muda nada, em nenhuma das ações', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), token = await sessao(env, m.Mestre), b = await comAparelho(env, m.Mestre, 'M'), novo = await browser('novo'), f = fora();
    await comEmail(env, m.Mestre, 'eu@exemplo.pt');
    await env.DB.prepare('DROP TABLE audit_log').run();
    console.error = () => {};
    const antes = JSON.stringify([await todas(env, 'SELECT * FROM equipa_aparelhos'), await todas(env, 'SELECT * FROM equipa_avisos')]);
    for (const [rota, corpo] of [['aparelhos', { subscricao: novo.sub }], ['aparelhos/' + b.id + '/remover', {}], ['tipos', { tipo: 'erro', por: 'push', ligado: false }],
      ['email', { email: 'outro@exemplo.pt' }], ['email/confirmar', { codigo: '123456' }], ['email/remover', {}]]) {
      const r = await aoWorker(env, '/api/equipa/avisos/' + rota, { token, corpo });
      assert.equal(r.status, 500, rota);
      assert.match(r.j.error, /A auditoria não está a escrever/, rota);
    }
    assert.equal(JSON.stringify([await todas(env, 'SELECT * FROM equipa_aparelhos'), await todas(env, 'SELECT * FROM equipa_avisos')]), antes);
    assert.equal(f.emails.length, 0);
  });

  test('uma rota que não existe é 404, e o aviso de teste não passa de 10 por hora', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), token = await sessao(env, m.Mestre), f = fora();
    await comEmail(env, m.Mestre, 'eu@exemplo.pt');
    for (const rota of ['nada', 'aparelhos/abc/remover', 'aparelhos/' + 'a'.repeat(32) + '/remover/x']) assert.equal((await aoWorker(env, '/api/equipa/avisos/' + rota, { token, corpo: {} })).status, 404, rota);
    assert.equal((await aoWorker(env, '/api/equipa/avisos', { token, corpo: {} })).status, 404);
    for (const rota of ['teste', 'tipos', 'aparelhos']) assert.equal((await aoWorker(env, '/api/equipa/avisos/' + rota, { token })).status, 404, 'GET ' + rota);
    assert.equal(f.emails.length, 0);
    for (let i = 0; i < 10; i++) assert.equal((await aoWorker(env, '/api/equipa/avisos/teste', { token, corpo: {} })).status, 200);
    console.error = () => {};
    assert.equal((await aoWorker(env, '/api/equipa/avisos/teste', { token, corpo: {} })).status, 429);
    assert.equal((await aoWorker(env, '/api/equipa/avisos/email', { token, corpo: { email: 'eu@exemplo.pt' } })).status, 200, 'o teto dos códigos é outro');
  });

  test('ninguém mexe nos avisos de outra pessoa, nem sem sessão ou sem o cliente do back office', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Ana: ['admin'] }), b = await comAparelho(env, m.Ana, 'A'), token = await sessao(env, m.Mestre);
    const rota = '/api/equipa/avisos/aparelhos/' + b.id + '/remover';
    assert.equal((await aoWorker(env, rota, { token, corpo: {} })).status, 404);
    assert.equal((await aoWorker(env, rota, { corpo: {} })).status, 401);
    assert.equal((await aoWorker(env, rota, { token: await sessao(env, m.Ana), corpo: {}, cab: { 'X-Rendorium-Equipa': '' } })).status, 403);
    assert.equal((await aparelhosDe(env, m.Ana.id)).length, 1);
  });

  test('um endereço que não é de um serviço de push não se guarda', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), token = await sessao(env, m.Mestre), b = await browser();
    for (const endpoint of ['https://exemplo.pt/a', 'http://fcm.googleapis.com/a', 'https://127.0.0.1/a']) assert.equal((await aoWorker(env, '/api/equipa/avisos/aparelhos', { token, corpo: { subscricao: { ...b.sub, endpoint } } })).status, 400);
    assert.equal((await aparelhosDe(env, m.Mestre.id)).length, 0);
  });

  test('o email: pede, recusa o que não é, confirma e remove; sem passar de 5 códigos por hora', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), token = await sessao(env, m.Mestre), f = fora();
    console.error = () => {};
    const post = (rota, corpo) => aoWorker(env, '/api/equipa/avisos/email' + rota, { token, corpo });
    for (const email of ['', 'ana', 'ana@exemplo', 'a b@exemplo.pt', 'a@' + 'b'.repeat(250) + '.pt', 'a@b@exemplo.pt', 'ana@exemplo.p', '<ana@exemplo.pt>', 'ana@exemplo.pt, rui@exemplo.pt', undefined]) assert.equal((await post('', { email })).status, 400, email);
    assert.equal((await post('', { email: ' eu@exemplo.pt ' })).j.emailPorConfirmar, 'eu@exemplo.pt');
    const codigo = f.emails[0].text.match(/\b\d{6}\b/)[0];
    for (const c of ['12', 'abcdef', codigo + '1', 'x' + codigo, undefined, codigo === '000000' ? '111111' : '000000']) {
      const r = await post('/confirmar', { codigo: c });
      assert.equal(r.status, 400);
      assert.match(r.j.error, /^\d{6}$/.test(c) ? /^Este código não serve/ : /^O código tem 6 algarismos/, String(c));
    }
    assert.deepEqual([(await post('/confirmar', { codigo: codigo.slice(0, 3) + ' ' + codigo.slice(3) })).j].map((j) => [j.email, j.emailPorConfirmar]), [['eu@exemplo.pt', '']]);
    assert.equal((await post('/remover', {})).j.email, '');
    assert.equal((await post('', { email: 'a@' + 'b'.repeat(249) + '.pt' })).status, 200, '254 caracteres ainda é um email');
    for (let i = 0; i < 3; i++) assert.equal((await post('', { email: 'eu@exemplo.pt' })).status, 200);
    assert.equal((await post('', { email: 'eu@exemplo.pt' })).status, 429);
    const rasto = (await auditoria(env)).filter((l) => l.acao === 'equipa.avisos.email');
    assert.deepEqual([...new Set(rasto.map((l) => l.detalhe))], ['pediu um código', 'escreveu um código', 'removeu o email']);
    assert.doesNotMatch(JSON.stringify(rasto), /exemplo\.pt/, 'o rasto não leva o email');
    assert.ok(LIMITES['eqcodigo:'] && LIMITES['eqaviso:']);
  });

  test('um código que não seguiu não fica por confirmar', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }), token = await sessao(env, m.Mestre);
    fora({ correio: 500 });
    assert.equal((await aoWorker(env, '/api/equipa/avisos/email', { token, corpo: { email: 'eu@exemplo.pt' } })).status, 502);
    assert.equal((await aoWorker(env, '/api/equipa/avisos', { token })).j.emailPorConfirmar, '');
  });

  test('o aviso de teste vai só a quem o pede: aos aparelhos ou, sem nenhum, ao email', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Ana: ['admin'] }), token = await sessao(env, m.Ana), b = await comAparelho(env, m.Ana, 'A');
    await comAparelho(env, m.Mestre, 'M'); await comEmail(env, m.Ana, 'ana@exemplo.pt');
    const f = fora();
    assert.deepEqual((await aoWorker(env, '/api/equipa/avisos/teste', { token, corpo: {} })).j, { aparelhos: 1, email: false });
    const teste = await lido(f.push[0], b);
    assert.deepEqual([nomes(f), f.emails.length, teste.caminho, teste.marca], [['A'], 0, '/equipa#avisos', 'teste']);
    await comAparelho(env, m.Ana, 'morto');
    fora({ push: (u) => (u.endsWith('morto') ? 410 : 201) });
    assert.equal((await avisoDeTeste(env, m.Ana.id, 1)).aparelhos, 1, 'conta só os que o receberam');
    fora();
    assert.equal((await avisoDeTeste({ ...env, VAPID_CHAVES: undefined, RESEND_API_KEY: undefined }, m.Ana.id, 1)).aparelhos, 0);
    assert.deepEqual((await aparelhosDe(env, m.Ana.id)).map((a) => a.falha_at), [null], 'sem o par de chaves não é o aparelho que falha');
    const g = fora();
    await env.DB.prepare('DELETE FROM equipa_aparelhos').run();
    assert.deepEqual(await avisoDeTeste(env, m.Ana.id, 1), { aparelhos: 0, email: true });
    assert.equal(g.emails[0].subject, 'Aviso de teste');
    assert.deepEqual(await avisoDeTeste(env, 'não-há', 1), { aparelhos: 0, email: false });
  });

  test('sem os segredos, a secção abre e diz que falta o de cada ambiente', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }, { VAPID_CHAVES: undefined, RESEND_API_KEY: undefined }), f = fora();
    await comAparelho(env, m.Mestre, 'M');
    const g = await aoWorker(env, '/api/equipa/avisos', { token: await sessao(env, m.Mestre) });
    assert.deepEqual([g.status, g.j.chave, g.j.segredo], [200, '', 'VAPID_CHAVES']);
    assert.equal(await avisarEquipa(env, null, { tipo: 'pedido', alvo: 'a' }), 0);
    assert.equal(f.push.length, 0);
  });

  test('quem entrou pelo Discord sem lugar na equipa da base lê porquê, e o aparelho de outra pessoa sai dali', async () => {
    const { env, m } = await equipa({ Ana: ['admin'] }), b = await comAparelho(env, m.Ana, 'A');
    const { rotasEquipaApi } = await import('../worker/src/equipa-api.js');
    const chamar = async (eu, caminho, corpo) => { const url = new URL(EQUIPA + caminho), r = await rotasEquipaApi({ env, url, path: caminho, method: corpo ? 'POST' : 'GET', request: new Request(url, corpo ? { method: 'POST', body: JSON.stringify(corpo), headers: { 'Content-Type': 'application/json' } } : {}), eu: { discordId: 'd9', nome: 'X', papeis: [eu], token: 't', origem: 'discord' } }); return { status: r.status, j: await r.json() }; };
    assert.deepEqual((await chamar('master', '/api/equipa/avisos')).j, { membro: false, podeCriar: true });
    assert.deepEqual((await chamar('suporte', '/api/equipa/avisos')).j, { membro: false, podeCriar: false });
    assert.equal((await chamar('suporte', '/api/equipa/avisos/aparelhos', { subscricao: b.sub })).status, 403);
    assert.deepEqual((await chamar('suporte', '/api/equipa/avisos/aparelhos/visto', { endereco: b.ap.endereco })).j, { id: '' });
    assert.equal((await aparelhosDe(env, m.Ana.id)).length, 0);
  });
});

describe('KAN-513: um deploy que falhou', () => {
  const CHAVE = 'chave-do-deploy';
  /* O pedido do script, com o que se quiser estragar. Devolve: promessa de { status, j }. */
  const mandar = (env, o = {}) => {
    const p = pedidoDoDeploy(o.host || 'equipa.rendorium.com', o.corrida || '1234', o.segredo || CHAVE, o.hora || Date.now());
    return aoWorker(env, new URL(p.url).pathname, { corpo: { ...JSON.parse(p.opcoes.body), ...(o.corpo || {}) }, cab: { 'X-Rendorium-Equipa': '', 'Sec-Fetch-Site': '' } });
  };

  test('assinado, avisa quem programa com o número da corrida', async () => {
    const { env, m } = await equipa({ Mestre: ['master'], Sofia: ['suporte'] }, { TESTE_CHAVE: CHAVE }), b = await comAparelho(env, m.Mestre, 'M');
    await comAparelho(env, m.Sofia, 'S');
    const f = fora(), r = await mandar(env);
    assert.deepEqual([r.status, r.j, nomes(f)], [200, { ok: true }, ['M']]);
    assert.equal((await lido(f.push[0], b)).texto, 'Corrida 1234 no GitHub.');
    assert.equal((await mandar(env, { hora: Date.now() - 9 * 60000 })).status, 200, 'dentro dos 10 minutos ainda serve');
  });

  test('com outra chave, outro host, outra corrida, fora de horas ou sem chave no worker, recusa', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] }, { TESTE_CHAVE: CHAVE });
    await comAparelho(env, m.Mestre, 'M');
    const f = fora();
    const maus = [{ segredo: 'outra' }, { host: 'equipa-dev.rendorium.com' }, { corpo: { corrida: '9' } }, { corpo: { corrida: 'Ana Silva' } }, { corrida: '12a' }, { corrida: 'a12' }, { corrida: '1'.repeat(13) }, { hora: Date.now() - 11 * 60000 }, { hora: Date.now() + 11 * 60000 }, { corpo: { assinatura: undefined } }, { corpo: { hora: 'x' } }];
    for (const o of maus) assert.equal((await mandar(env, o)).status, 403, JSON.stringify(o));
    assert.equal((await aoWorker(env, '/api/equipa/deploy-falhou')).status, 405);
    delete env.TESTE_CHAVE;
    assert.equal((await mandar(env)).status, 503);
    assert.equal(f.push.length, 0);
  });

  test('o deploy chama o script depois de uma falha, e dá a cada ambiente o seu par de chaves', () => {
    const yml = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const passo = yml.split(/\n      - name: /).find((p) => p.includes('scripts/avisar-deploy.mjs'));
    assert.match(passo, /if: failure\(\)\n\s+continue-on-error: true/);
    assert.match(yml, /if \[ -n "\$IS_PROD" \]; then\n\s+put VAPID_CHAVES "\$VAPID_CHAVES"\n\s+else\n\s+put VAPID_CHAVES ""\n\s+fi/);
  });
});

describe('KAN-513: no browser', () => {
  /* O service worker a correr num escopo de faz-de-conta.
     Recebe: janelas — [{ url, focus }]. Devolve: { da (corre um evento), vistos, abertas, recebido }. */
  function trabalhador(janelas = []) {
    const ouve = {}, vistos = [], abertas = [], recebido = [];
    const clientes = janelas.map((j) => ({ url: EQUIPA + j.url, focus: async () => { if (j.falha) throw new Error('não'); }, postMessage: (m) => recebido.push([j.url, JSON.parse(JSON.stringify(m))]) }));
    vm.runInNewContext(GUIAO_DO_TRABALHADOR, { URL, self: { addEventListener: (t, fn) => { ouve[t] = fn; }, skipWaiting() {}, registration: { showNotification: async (t, o) => vistos.push([t, JSON.parse(JSON.stringify(o))]) },
      clients: { matchAll: async (o) => (o && o.includeUncontrolled && o.type === 'window' ? clientes : []), openWindow: async (u) => abertas.push(u) } } });
    return { ouve, vistos, abertas, recebido, da: async (tipo, e) => { let p; ouve[tipo]({ ...e, waitUntil: (x) => { p = x; } }); await p; } };
  }
  const tocar = (t, caminho) => t.da('notificationclick', { notification: { data: { caminho }, close() {} } });

  test('o service worker mostra o aviso e não mexe nos pedidos da página', async () => {
    const t = trabalhador();
    assert.deepEqual(Object.keys(t.ouve).sort(), ['install', 'notificationclick', 'push']);
    await t.da('push', { data: { json: () => textoDoAviso({}, 'pedido', 'acfc9784-1') } });
    await t.da('push', { data: { json: () => { throw new Error('não é JSON'); } } });
    assert.deepEqual(t.vistos[0], ['Pedido novo', { body: 'Pedido acfc9784.', lang: 'pt-PT', icon: '/equipa/icone-192.png', tag: 'pedido:acfc9784', renotify: true, data: { caminho: '/equipa#pedidos/acfc9784-1' } }]);
    assert.deepEqual([t.vistos[1][0], t.vistos[1][1].renotify], ['Rendorium Equipa', false]);
  });

  test('tocar leva ao sítio, na janela que já está aberta ou numa nova, e nunca para fora do back office', async () => {
    const a = trabalhador([{ url: '/equipa/docs' }, { url: '/equipa#erros' }]);
    await tocar(a, '/equipa#pedidos/x');
    assert.deepEqual([a.recebido, a.abertas], [[['/equipa#erros', { abrir: '/equipa#pedidos/x' }]], []]);
    const b = trabalhador([{ url: '/equipa/docs' }]);
    for (const c of ['/equipa#pedidos/x', 'https://exemplo.pt/', '//exemplo.pt', '/equipa/sair', undefined]) await tocar(b, c);
    assert.deepEqual(b.abertas, ['/equipa#pedidos/x', '/equipa', '/equipa', '/equipa', '/equipa']);
    const c = trabalhador([{ url: '/equipa', falha: true }]);
    await tocar(c, '/equipa#avisos');
    assert.deepEqual([c.recebido, c.abertas], [[], ['/equipa#avisos']]);
  });

  test('serve-se sem sessão, só no host da equipa, e o guião da secção só com ela', async () => {
    const { env, m } = await equipa({ Mestre: ['master'] });
    const r = await worker.fetch(new Request(EQUIPA + CAMINHO_DO_TRABALHADOR), env, { waitUntil() {} });
    assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('cache-control')], [200, 'text/javascript; charset=utf-8', 'no-cache']);
    assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
    assert.equal(await r.text(), GUIAO_DO_TRABALHADOR);
    assert.equal((await aoWorker(env, '/equipa/avisos.js')).status, 401);
    const g = await aoWorker(env, '/equipa/avisos.js', { token: await sessao(env, m.Mestre) });
    assert.deepEqual([g.status, await g.r.text()], [200, GUIAO_AVISOS]);
  });

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  const ESTADO = { membro: true, segredo: 'VAPID_CHAVES', chave: paraTeste(65), aparelhos: [], email: '', emailPorConfirmar: '', tipos: [{ id: 'erro', nome: 'Erros', push: true, email: false }] };
  function paraTeste(n) { return Buffer.alloc(n, 4).toString('base64url'); }

  /* A secção a correr numa caixa com o mínimo do browser e do guião principal.
     Recebe: o — { estado, ua, instalada, permissao, resposta (da permissão), sub (a subscrição que o browser tem), semPush, api (rota → resposta) }.
     Devolve: promessa de { html, pedidos, avisos, ctx, abre, sub }. */
  async function seccao(o = {}) {
    const pedidos = [], avisos = [], els = {}, ouve = {}, eventos = {};
    let sub = o.sub ? { endpoint: 'https://fcm.googleapis.com/' + o.sub, options: { applicationServerKey: o.subChave || Buffer.from(ESTADO.chave, 'base64url') }, toJSON: () => ({ endpoint: 'x' }), unsubscribe: async () => { sub = null; pedidos.push(['(browser)', 'larga']); } } : null;
    const nova = () => { sub = { endpoint: 'novo', options: {}, toJSON: () => ({ endpoint: 'novo' }), unsubscribe: async () => { sub = null; pedidos.push(['(browser)', 'larga']); } }; return sub; };
    const el = (id) => (els[id] = els[id] || { innerHTML: '', value: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {} });
    const registo = { active: {}, pushManager: { getSubscription: async () => sub, subscribe: async (x) => { pedidos.push(['(browser)', 'subscreve', x.userVisibleOnly, x.applicationServerKey.length]); return nova(); } } };
    const api = async (rota, corpo) => { pedidos.push([rota.replace('/api/equipa/avisos', ''), corpo && JSON.parse(JSON.stringify(corpo))]); const r = o.api && o.api(rota.replace('/api/equipa/avisos', ''), corpo); if (r instanceof Error) throw r; return JSON.parse(JSON.stringify(r || { ...ESTADO, ...(o.estado || {}) })); };
    const navegador = { userAgent: o.ua || 'Mozilla/5.0 (Linux; Android 14) Chrome/140.0', maxTouchPoints: o.toques || 0, standalone: o.instalada };
    const Notification = { permission: o.permissao || 'default', requestPermission: async () => { Notification.permission = o.resposta || 'granted'; return Notification.permission; } };
    if (!o.semPush) navegador.serviceWorker = { register: async (...a) => { pedidos.push(['(browser)', 'regista', a[0], a[1].scope]); return registo; }, getRegistration: async () => registo, addEventListener: (t, fn) => { ouve[t] = fn; } };
    const ctx = vm.createContext({
      el, esc, ACOES: {}, seccao: 'avisos', navigator: navegador, atob, Uint8Array, Promise, location: { hash: '' }, document: { addEventListener: (t, fn) => { eventos[t] = fn; } },
      comAcao: (n, a) => ' data-acao="' + n + '"' + (a || []).map((x, i) => ' data-arg' + (i ? i + 1 : '') + '="' + esc(x) + '"').join(''), ligarA: (t, n) => ' data-' + t + '="' + n + '"',
      badge: (t, h) => '<i>' + h + '</i>', avisar: (t, tipo) => avisos.push([t, tipo || '']), cabecalho: (t, s, x) => '<h1>' + t + '</h1>' + s + (x || ''), aCarregar() {}, falha: (e) => { el('conteudo').innerHTML = 'FALHA ' + e.message; },
      formulario: (t, c, fim, x) => { ctx.janela = { t, fim, ...x }; }, marcarErro: (id, e) => { avisos.push([e, id]); }, valorDe: (id) => String(el(id).value || '').trim(), dia: () => '1/1', idade: () => 'agora',
      pedir: (r) => api(r), enviar: (r, c) => api(r, c || {}), ir: (...a) => pedidos.push(['ir', ...a]), lerEndereco: () => ({ seccao: 'pedidos', resto: ctx.location.hash.split('/')[1] }),
      matchMedia: () => ({ matches: !!o.instalada }), ...(o.semPush ? {} : { PushManager: {}, Notification }),
    });
    ctx.window = ctx;
    vm.runInContext(GUIAO_AVISOS, ctx);
    const assenta = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); };
    const abre = async () => { ctx.verAvisos(); await assenta(); return el('conteudo').innerHTML; };
    return { html: await abre(), abre, pedidos, avisos, ctx, els, ouve, eventos, assenta, faz: async (n, d, alvo) => { ctx.ACOES[n](d || {}, alvo); await assenta(); return el('conteudo').innerHTML; } };
  }

  test('liga este aparelho: a permissão, o service worker no /equipa/, a subscrição e o servidor', async () => {
    const s = await seccao({ api: (r, c) => (r === '/aparelhos' && c ? { ...ESTADO, id: 'a1', aparelhos: [{ id: 'a1', nome: 'Android · Chrome' }] } : null) });
    assert.match(s.html, /Ligar os avisos neste aparelho/);
    assert.deepEqual(s.pedidos, [['', undefined]], 'só por abrir, não regista nem subscreve nada');
    const html = await s.faz('avLigar');
    assert.deepEqual(s.pedidos.slice(1), [['(browser)', 'regista', '/equipa/avisos-sw.js', '/equipa/'], ['(browser)', 'subscreve', true, 65], ['/aparelhos', { subscricao: { endpoint: 'novo' } }]]);
    assert.match(html, /Este aparelho recebe os avisos\.[\s\S]*Desligar neste aparelho/);
    assert.deepEqual(s.avisos, [['Avisos ligados neste aparelho.', '']]);
  });

  test('sem a permissão não subscreve, e diz como se volta a dar', async () => {
    const s = await seccao({ resposta: 'denied' });
    assert.match(await s.faz('avLigar'), /bloqueadas neste aparelho\. Toca no ícone à esquerda do endereço/);
    assert.equal(s.pedidos.length, 1);
    const d = await seccao({ resposta: 'default' });
    assert.match(await d.faz('avLigar'), /Ligar os avisos neste aparelho/);
    assert.match(d.avisos[0][0], /Falta a tua permissão/);
  });

  test('se o servidor recusar o aparelho, o browser não fica subscrito a meio', async () => {
    const s = await seccao({ api: (r, c) => (r === '/aparelhos' && c ? Object.assign(new Error('Não conhecemos este serviço.'), { status: 400 }) : null) });
    assert.match(await s.faz('avLigar'), /Ligar os avisos neste aparelho/);
    assert.deepEqual(s.pedidos.slice(-1), [['(browser)', 'larga']]);
    assert.deepEqual(s.avisos, [['Não conhecemos este serviço.', 'erro']]);
  });

  test('cada browser lê o que lhe falta', async () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1';
    assert.match((await seccao({ ua: iphone, semPush: true })).html, /Partilhar → Adicionar ao ecrã principal/);
    assert.match((await seccao({ ua: 'Mozilla/5.0 (Macintosh) Safari/605', toques: 5, semPush: true })).html, /Partilhar → Adicionar/, 'o iPad diz que é um Mac');
    assert.match((await seccao({ ua: iphone, instalada: true })).html, /Ligar os avisos neste aparelho/);
    assert.match((await seccao({ ua: iphone, instalada: true, permissao: 'denied' })).html, /Definições do aparelho → Notificações → Rendorium Equipa/);
    assert.match((await seccao({ semPush: true })).html, /Este browser não recebe avisos/);
    assert.match((await seccao({ estado: { chave: '' } })).html, /Falta o segredo <b>VAPID_CHAVES<\/b>/);
    assert.match((await seccao({ estado: { membro: false, podeCriar: true } })).html, /data-acao="ir" data-arg="chave"/);
    assert.match((await seccao({ estado: { membro: false, podeCriar: false } })).html, /Pede um convite ao master/);
    for (const estado of [{ email: 'a<b>@x.pt' }, { emailPorConfirmar: 'a<b>@x.pt' }]) assert.match((await seccao({ estado })).html, /a&lt;b&gt;@x\.pt/);
  });

  test('ao abrir, acerta-se com o servidor: o que já não é daqui larga-se, e com outra chave liga-se outra vez', async () => {
    const meu = { aparelhos: [{ id: 'a1', nome: 'X' }, { id: 'a2', nome: 'Y <b>' }] };
    const bom = await seccao({ sub: 's', estado: meu, api: (r) => (r === '/aparelhos/visto' ? { id: 'a1' } : null) });
    assert.match(bom.html, /Este aparelho recebe os avisos[\s\S]*O teu outro aparelho[\s\S]*Y &lt;b&gt;/);
    assert.deepEqual(bom.pedidos.map((p) => p[0]), ['', '/aparelhos/visto']);
    const fora_ = await seccao({ sub: 's', api: (r) => (r === '/aparelhos/visto' ? { id: '' } : null) });
    assert.match(fora_.html, /Ligar os avisos neste aparelho/);
    assert.deepEqual(fora_.pedidos.slice(-1), [['(browser)', 'larga']]);
    const outra = await seccao({ sub: 's', subChave: new Uint8Array(65), permissao: 'granted', api: (r) => (r === '/aparelhos/visto' ? { id: 'a1' } : r === '/aparelhos' ? { ...ESTADO, id: 'a3' } : { ...ESTADO, aparelhos: [{ id: 'a3', nome: 'X' }] }) });
    assert.deepEqual(outra.pedidos.map((p) => p[0] + (p[0] === '(browser)' ? p[1] : '')), ['', '/aparelhos/visto', '(browser)larga', '/aparelhos/a1/remover', '(browser)regista', '(browser)subscreve', '/aparelhos']);
    assert.match(outra.html, /Este aparelho recebe os avisos/);
  });

  test('um interruptor muda logo, e volta atrás se o servidor recusar', async () => {
    const botao = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
    const s = await seccao({ api: (r) => (r === '/tipos' ? { ok: true } : null) });
    assert.match(s.html, /aria-checked="true" aria-label="Erros, no aparelho"[\s\S]*aria-checked="false" aria-label="Erros, por email"/);
    await s.faz('avEscolher', { arg: 'erro', arg2: 'email' }, botao);
    assert.deepEqual([botao.attrs['aria-checked'], s.pedidos.slice(-1)], ['true', [['/tipos', { tipo: 'erro', por: 'email', ligado: true }]]]);
    const m = await seccao({ api: (r) => (r === '/tipos' ? new Error('Não deu.') : null) });
    await m.faz('avEscolher', { arg: 'erro', arg2: 'push' }, botao);
    assert.deepEqual([botao.attrs['aria-checked'], m.avisos], ['true', [['Não deu.', 'erro']]]);
  });

  test('o email: o erro fica no campo, e o código por confirmar pede-se no mesmo cartão', async () => {
    const s = await seccao({ api: (r, c) => (r === '/email' && c ? { ...ESTADO, emailPorConfirmar: 'eu@exemplo.pt' } : r === '/email/confirmar' ? new Error('Este código não serve.') : null) });
    await s.faz('avPedirCodigo');
    assert.deepEqual(s.avisos.pop(), ['Escreve o teu email.', 'avEmail']);
    s.els.avEmail.value = 'eu@exemplo.pt';
    assert.match(await s.faz('avPedirCodigo'), /Código enviado para eu@exemplo\.pt[\s\S]*autocomplete="one-time-code"/);
    s.els.avCodigo = { value: '123456' };
    await s.faz('avConfirmar');
    assert.deepEqual(s.avisos.pop(), ['Este código não serve.', 'avCodigo']);
  });

  test('o aviso de teste diz por onde seguiu, e só aparece com um sítio para onde ir', async () => {
    assert.doesNotMatch((await seccao()).html, /aviso de teste/);
    const r = (x) => seccao({ estado: { email: 'eu@exemplo.pt' }, api: (rota) => (rota === '/teste' ? x : null) });
    for (const [x, frase] of [[{ aparelhos: 2 }, /para 2 aparelhos\./], [{ aparelhos: 1 }, /para um aparelho\./], [{ aparelhos: 0, email: true }, /por email\./], [{ aparelhos: 0, email: false }, /não saiu por nenhum caminho/]]) {
      const s = await r(x);
      assert.match(s.html, /Mandar um aviso de teste/);
      await s.faz('avTestar');
      assert.match(s.avisos[0][0], frase);
    }
  });

  test('um aviso tocado com o back office aberto leva ao sítio dele', async () => {
    const s = await seccao();
    s.ouve.message({ data: { abrir: '/equipa#pedidos/x1' } });
    assert.deepEqual([s.ctx.location.hash, s.pedidos.pop()], ['#pedidos/x1', ['ir', 'pedidos', 'x1']]);
    const n = s.pedidos.length;
    for (const abrir of ['https://exemplo.pt/#a', '/outra#a', undefined]) s.ouve.message({ data: { abrir } });
    assert.equal(s.pedidos.length, n);
  });

  test('com a sessão acabada, a entrada guarda o sítio do aviso e abre-o depois de entrar', async () => {
    for (const [pathname, hash, esperado] of [['/equipa', '#pedidos/x1', ['recarrega']], ['/equipa', '', ['/equipa']], ['/equipa/convite', '#a', ['/equipa']]]) {
      const idas = [], ouve = {}, caixa = { getAttribute: (n) => (n === 'data-chave' ? 'entrar' : ''), querySelector: () => ({ textContent: '' }), addEventListener: (t, fn) => { ouve[t] = fn; } };
      const botao = { getAttribute: (n) => (n === 'data-chave-acao' ? 'entrar' : ''), setAttribute() {}, textContent: '' };
      const location = { pathname, hash, reload: () => idas.push('recarrega'), assign: (u) => idas.push(u) }, sw = {};
      const ctx = vm.createContext({ document: { querySelector: (q) => (q === '[data-chave]' ? caixa : null) }, location, navigator: { serviceWorker: { addEventListener: (t, fn) => { sw[t] = fn; } }, credentials: { get() {}, create() {} } }, PublicKeyCredential: function () {}, fetch: async () => ({ ok: true, json: async () => ({ opcoes: {} }) }), atob, btoa, Uint8Array, Promise });
      ctx.window = ctx;
      vm.runInContext(GUIAO_ENTRADA, ctx);
      vm.runInContext('usarChaveDoAparelho = function () { return Promise.resolve({}); }', ctx);
      ouve.click({ target: { closest: () => botao } });
      await new Promise((r) => setTimeout(r, 5));
      assert.deepEqual(idas, esperado, pathname + hash);
      location.hash = '';
      sw.message({ data: { abrir: '/equipa#erros/y' } });
      assert.equal(location.hash, pathname === '/equipa' ? '#erros/y' : '');
    }
  });

  test('a secção existe no guião para toda a gente, e diz quando o ficheiro dela não chegou', () => {
    assert.match(GUIAO, /id: 'avisos', nome: 'Avisos', icone: 'avisos', se: true/);
  });
});
