// A entrada da equipa com chave de acesso (KAN-514): o master convida, quem é
// convidado cria a chave pela ligação e entra, e daí em diante entra com ela,
// sem nome e sem o Discord; os cargos vivem na base e é o master quem os muda;
// o master recupera o acesso por um email de uso único para um endereço fixo.
// Aqui: o registo pelo convite e a entrada; as recusas (origem e RP ID
// errados, desafio reutilizado, convite gasto ou expirado, contador que recua,
// sem a verificação da pessoa); as guardas de pedidos de fora; o não-master que
// não gere a equipa; o último master protegido; o membro removido e os cargos
// mudados a seguirem a sessão; os limites e o rasto; a recuperação com e sem o
// segredo; os cargos de cada ambiente; o arranque do master pelo Discord; e o
// Discord a entrar como sempre. E as correções da revisão de segurança: o teto
// global que não tranca, o «Perdi» com limites por IP e por dia e a ligação
// viva, as sessões do Discord que seguem a base, o contador que não desce, a
// base em baixo, o host em falta, o rasto do arranque e a origem de cada
// chave. Corre o worker inteiro (index.js) contra o SQL a sério, com um
// autenticador de faz-de-conta (testes/lib/chave-de-acesso.js) e o Resend
// fingido.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { criarBilhete, COOKIE } from '../worker/src/equipa.js';
import { RECUSA, FRASE_RECUPERAR, aparelhoDe, rpDe } from '../worker/src/equipa-chaves.js';
import { criarMembro, criarConvite, chaveUsada } from '../worker/src/lib/equipa-membros.js';
import { paginaEquipa, GUIAO_ENTRADA } from '../worker/src/equipa-vista.js';
import { LIMITES } from '../worker/src/lib/limites.js';
import { ambiente } from './lib/api.js';
import { autenticador } from './lib/chave-de-acesso.js';

const EQUIPA = 'https://equipa.rendorium.com';
const EQUIPA_DEV = 'https://equipa-dev.rendorium.com';
const DO_BACK_OFFICE = { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', 'X-Rendorium-Equipa': '1' };
const ASSETS = { fetch: async () => new Response('não há', { status: 404 }) };

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

/* A produção (sem ENV_NAME) com o host da equipa, ou o dev.
   Recebe: extra (opcional) — o que se troca; dev (opcional) — true para o dev.
   Devolve: o env. */
const producao = (extra) => ambiente(Object.assign({ ENV_NAME: undefined, EQUIPA_HOST: 'equipa.rendorium.com', ASSETS }, extra || {}));
const dev = (extra) => ambiente(Object.assign({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa-dev.rendorium.com', ASSETS }, extra || {}));

let ip = 0;
/* Um pedido ao worker inteiro. Cada um vem de um IP novo (os limites por IP
   têm o seu teste), a não ser que o teste o diga.
   Recebe: env; url; o (opcional) — {method, headers, body (objeto vai em JSON)}.
   Devolve: a promessa da Response. */
async function aoWorker(env, url, o) {
  const op = o || {};
  const h = Object.assign({ 'CF-Connecting-IP': '10.0.' + Math.floor(++ip / 250) + '.' + (ip % 250) }, op.headers || {});
  const body = op.body === undefined ? undefined : typeof op.body === 'string' || op.body instanceof FormData ? op.body : JSON.stringify(op.body);
  const fundo = [];
  const r = await worker.fetch(new Request(url, { method: op.method || 'GET', headers: h, body, redirect: 'manual' }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}
/* Um POST do cliente do back office (o cabeçalho, o JSON, a mesma origem).
   Recebe: env; url; corpo; extra (opcional) — cabeçalhos a juntar (o Cookie, outra Origin).
   Devolve: a promessa de {status, j (o JSON), r}. */
async function postar(env, url, corpo, extra) {
  const r = await aoWorker(env, url, { method: 'POST', headers: Object.assign({}, DO_BACK_OFFICE, extra || {}), body: corpo || {} });
  let j = {};
  try { j = await r.clone().json(); } catch (e) { /* sem JSON */ }
  return { status: r.status, j, r };
}
/* O cookie da equipa de uma resposta, no formato do cabeçalho Cookie.
   Recebe: r — a Response.
   Devolve: 'nome=valor', ou null. */
const cookieDe = (r) => {
  const m = new RegExp('^' + COOKIE.replace(/[-]/g, '\\-') + '=([a-f0-9]{64});').exec(r.headers.get('Set-Cookie') || '');
  return m ? COOKIE + '=' + m[1] : null;
};
/* Uma sessão do Discord, pelo /equipa/entrar de sempre (o bilhete do bot).
   Recebe: env; origem; quem (opcional) — {discordId, nome, papeis}.
   Devolve: a promessa do cookie. */
async function sessaoDoDiscord(env, origem, quem) {
  const q = Object.assign({ discordId: 'm1', nome: 'Mestre', papeis: ['master'] }, quem || {});
  const b = await criarBilhete(env, Object.assign({ papel: q.papeis[0] }, q));
  const f = new FormData();
  f.set('t', b.token);
  const r = await aoWorker(env, origem + '/equipa/entrar', { method: 'POST', body: f, headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-origin' } });
  assert.equal(r.status, 303, 'o Discord entra como sempre');
  return cookieDe(r);
}
/* Quem a sessão é, pelo /api/equipa/eu.
   Recebe: env; origem; cookie.
   Devolve: a promessa de {status, ...o JSON}. */
async function eu(env, origem, cookie) {
  const r = await aoWorker(env, origem + '/api/equipa/eu', { headers: { Cookie: cookie, 'Sec-Fetch-Site': 'same-origin' } });
  return Object.assign({ status: r.status }, await r.json());
}
/* As linhas do rasto de uma ação.
   Recebe: env; acao.
   Devolve: a lista das linhas. */
const rasto = (env, acao) => env.DB._db.prepare('SELECT * FROM audit_log WHERE acao = ? ORDER BY id').all(acao);
/* O token de uma ligação de convite ou de recuperação.
   Recebe: ligacao — o URL; p — 'c' ou 'r'.
   Devolve: o token. */
const tokenDe = (ligacao, p) => new URL(ligacao).searchParams.get(p || 'c');

/* Cria a chave pelo convite e entra: as opções, o autenticador, o registo.
   Recebe: env; origem; token; aut — o autenticador; o (opcional) — o que o
   autenticador erra de propósito; caminho (opcional) — 'convite' ou 'recuperar'.
   Devolve: a promessa de {status, j, r, cookie, opcoes}. */
async function registarPeloConvite(env, origem, token, aut, o, caminho) {
  const base = origem + '/equipa/' + (caminho || 'convite');
  const op = await postar(env, base + '/opcoes', { token });
  assert.equal(op.status, 200, 'as opções do registo: ' + JSON.stringify(op.j));
  const resposta = await aut.registar(op.j.opcoes, o);
  const r = await postar(env, base + '/registar', { token, resposta });
  return Object.assign(r, { cookie: cookieDe(r.r), opcoes: op.j.opcoes, resposta });
}
/* Entra com a chave guardada no autenticador.
   Recebe: env; origem; aut; o (opcional) — o que o autenticador erra.
   Devolve: a promessa de {status, j, r, cookie, resposta}. */
async function entrarComChave(env, origem, aut, o) {
  const op = await postar(env, origem + '/equipa/chave/opcoes');
  assert.equal(op.status, 200);
  const resposta = await aut.entrar(op.j.opcoes, o);
  const r = await postar(env, origem + '/equipa/chave/entrar', { resposta });
  return Object.assign(r, { cookie: cookieDe(r.r), resposta, opcoes: op.j.opcoes });
}
/* O master convida alguém (pela sessão dele) e devolve a ligação.
   Recebe: env; origem; cookie — o do master; nome; cargos.
   Devolve: a promessa de {status, j}. */
const convidarNaEquipa = (env, origem, cookie, nome, cargos) => postar(env, origem + '/api/equipa/membros', { nome, cargos }, { Cookie: cookie });

/* Um membro master já com chave (pelo convite feito direto na base), e a sessão dele.
   Recebe: env; origem; nome (opcional).
   Devolve: a promessa de {membro, aut, cookie}. */
async function masterComChave(env, origem, nome) {
  const membro = await criarMembro(env, { nome: nome || 'Marta', papeis: ['master'], criadoPor: 'teste' });
  const c = await criarConvite(env, membro.id, 'convite', 'teste');
  const u = new URL(origem);
  const aut = autenticador({ rpID: u.hostname, origem });
  const r = await registarPeloConvite(env, origem, c.token, aut);
  assert.equal(r.status, 200, JSON.stringify(r.j));
  return { membro, aut, cookie: r.cookie };
}

describe('o convite e a entrada com a chave de acesso', () => {
  test('o master convida, o convidado cria a chave pela ligação e entra; depois entra só com a chave, sem nome', async () => {
    const env = producao();
    const master = await sessaoDoDiscord(env, EQUIPA);
    const c = await convidarNaEquipa(env, EQUIPA, master, 'Sofia Lima', ['suporte']);
    assert.equal(c.status, 200, JSON.stringify(c.j));
    assert.match(c.j.ligacao, /^https:\/\/equipa\.rendorium\.com\/equipa\/convite\?c=[a-f0-9]{64}$/);
    const token = tokenDe(c.j.ligacao);
    // na base fica só o hash
    const linha = env.DB._db.prepare('SELECT * FROM equipa_convites').get();
    assert.notEqual(linha.hash, token);
    assert.match(linha.hash, /^[a-f0-9]{64}$/);
    assert.ok(linha.expires_at - Date.now() > 23.9 * 3600000 && linha.expires_at - Date.now() <= 24 * 3600000, '24 horas');

    // abrir a ligação mostra a página e não gasta nada
    const pag = await aoWorker(env, c.j.ligacao);
    assert.equal(pag.status, 200);
    assert.equal(pag.headers.get('Referrer-Policy'), 'no-referrer');
    const html = await pag.text();
    assert.match(html, /Sofia Lima/);
    assert.match(html, /data-chave="convite"/);
    assert.match(html, /<script src="\/equipa\/entrar\.js"><\/script>/);

    const aut = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    const r = await registarPeloConvite(env, EQUIPA, token, aut);
    // as opções: descobrível e verificação obrigatórias, atestação none, o RP ID do host da equipa
    assert.equal(r.opcoes.rp.id, 'equipa.rendorium.com');
    assert.equal(r.opcoes.authenticatorSelection.residentKey, 'required');
    assert.equal(r.opcoes.authenticatorSelection.userVerification, 'required');
    assert.equal(r.opcoes.attestation, 'none');
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.ok(r.cookie, 'entra logo, com o cookie da equipa');
    assert.ok(env.DB._db.prepare('SELECT usada_at FROM equipa_chaves').get().usada_at, 'criar pelo convite conta como a primeira entrada');
    const quem = await eu(env, EQUIPA, r.cookie);
    assert.equal(quem.status, 200);
    assert.equal(quem.nome, 'Sofia Lima');
    assert.equal(quem.papel, 'suporte');
    assert.equal(quem.origem, 'chave');

    // sai e volta a entrar só com a chave: as opções não dizem que chaves existem
    await aoWorker(env, EQUIPA + '/api/equipa/sair', { method: 'POST', headers: { Cookie: r.cookie, 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal((await eu(env, EQUIPA, r.cookie)).status, 401);
    const e = await entrarComChave(env, EQUIPA, aut);
    assert.equal(e.status, 200, JSON.stringify(e.j));
    assert.deepEqual(e.opcoes.allowCredentials || [], [], 'sem lista de chaves: entrada sem nome');
    assert.equal(e.opcoes.userVerification, 'required');
    assert.equal(e.opcoes.rpId, 'equipa.rendorium.com');
    assert.equal((await eu(env, EQUIPA, e.cookie)).nome, 'Sofia Lima');
    // o contador ficou guardado
    assert.equal(env.DB._db.prepare('SELECT contador FROM equipa_chaves').get().contador, 1);

    // o rasto: o convite, a chave, as duas entradas
    assert.equal(rasto(env, 'equipa.convidar').length, 1);
    assert.equal(rasto(env, 'equipa.chave.adicionar').length, 1);
    const entradas = rasto(env, 'equipa.entrar').filter((l) => /chave de acesso/.test(l.detalhe || ''));
    assert.equal(entradas.length, 2);
  });

  test('a página de entrada tem a chave, o «Perdi a minha chave de acesso» e o Discord; sem PublicKeyCredential diz onde se entra', async () => {
    const html = await new Response(paginaEquipa(null).body).text();
    assert.match(html, /data-chave-acao="entrar">Entrar com a chave de acesso</);
    assert.match(html, /data-chave-acao="perdi">Perdi a minha chave de acesso</);
    assert.match(html, /\/entrar/, 'o Discord continua explicado até ao KAN-516');
    assert.match(html, /<script src="\/equipa\/entrar\.js"><\/script>/);
    assert.match(html, /Este ecrã não tem chaves de acesso\. Abre o back office no browser ou na app instalada\./);
    assert.match(GUIAO_ENTRADA, /if \(!chavesNoAparelho\(\)\)/);
    assert.match(GUIAO_ENTRADA, /'X-Rendorium-Equipa': '1'/);
  });

  test('o nome do aparelho sai do User-Agent', () => {
    assert.equal(aparelhoDe('Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0 Mobile Safari/537.36'), 'Android · Samsung Internet');
    assert.equal(aparelhoDe('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'), 'Windows · Chrome');
    assert.equal(aparelhoDe(''), '');
  });

  test('o RP ID: o host da equipa; a origem local só no percurso e só um localhost', () => {
    const u = new URL('https://app.rendorium.com/equipa/chave/opcoes');
    assert.deepEqual(rpDe({ EQUIPA_HOST: 'equipa.rendorium.com' }, u), { rpID: 'equipa.rendorium.com', origem: 'https://equipa.rendorium.com' });
    assert.deepEqual(rpDe({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa-dev.rendorium.com', EQUIPA_ORIGEM_LOCAL: 'http://localhost:8792' }, u),
      { rpID: 'equipa-dev.rendorium.com', origem: 'https://equipa-dev.rendorium.com' }, 'com host, a variável local não conta');
    assert.deepEqual(rpDe({ ENV_NAME: 'percurso', EQUIPA_HOST: 'equipa.rendorium.com', EQUIPA_ORIGEM_LOCAL: 'http://localhost:8792' }, u), { rpID: 'localhost', origem: 'http://localhost:8792' });
    assert.deepEqual(rpDe({ ENV_NAME: 'percurso', EQUIPA_ORIGEM_LOCAL: 'http://equipa.localhost:8792' }, u), { rpID: 'equipa.localhost', origem: 'http://equipa.localhost:8792' });
    for (const fora of ['https://evil.pt', 'http://localhost.evil.pt:8792', 'http://evil.pt/localhost', 'http://localhost:8792/']) {
      assert.deepEqual(rpDe({ ENV_NAME: 'percurso', EQUIPA_ORIGEM_LOCAL: fora }, u), { rpID: 'app.rendorium.com', origem: 'https://app.rendorium.com' }, fora);
    }
    assert.equal(rpDe({ ENV_NAME: 'dev', EQUIPA_ORIGEM_LOCAL: 'http://localhost:8792' }, u), null, 'só no percurso; o dev sem host não tem RP ID');
    assert.deepEqual(rpDe({ ENV_NAME: 'teste' }, u), { rpID: 'app.rendorium.com', origem: 'https://app.rendorium.com' }, 'fora da produção e do dev, o do pedido');
  });
});

describe('as recusas', () => {
  test('origem errada e RP ID errado: no registo e na entrada, com a frase de sempre e a razão no rasto', async () => {
    const env = producao();
    const { aut } = await masterComChave(env, EQUIPA);
    // a origem da app, e o RP ID da app: a chave não serve fora do host da equipa
    let e = await entrarComChave(env, EQUIPA, aut, { origem: 'https://app.rendorium.com' });
    assert.equal(e.status, 401);
    assert.equal(e.j.error, RECUSA);
    assert.equal(e.cookie, null);
    e = await entrarComChave(env, EQUIPA, aut, { rpID: 'rendorium.com' });
    assert.equal(e.status, 401);
    assert.equal(e.j.error, RECUSA);
    // sem a verificação da pessoa
    e = await entrarComChave(env, EQUIPA, aut, { uv: false });
    assert.equal(e.status, 401);
    const recusas = rasto(env, 'equipa.recusado');
    assert.equal(recusas.length, 3);
    assert.ok(recusas.every((l) => /^chave de acesso: /.test(l.detalhe)));

    // no registo também
    const m = await criarMembro(env, { nome: 'Rui', papeis: ['suporte'], criadoPor: 'teste' });
    const c = await criarConvite(env, m.id, 'convite', 'teste');
    const outro = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    let r = await registarPeloConvite(env, EQUIPA, c.token, outro, { origem: 'https://app.rendorium.com' });
    assert.equal(r.status, 400);
    r = await registarPeloConvite(env, EQUIPA, c.token, outro, { rpID: 'app.rendorium.com' });
    assert.equal(r.status, 400);
    assert.equal(env.DB._db.prepare('SELECT COUNT(*) n FROM equipa_chaves WHERE membro_id = ?').get(m.id).n, 0, 'nenhuma chave ficou');
    // e o convite continua bom: a recusa não o gastou
    r = await registarPeloConvite(env, EQUIPA, c.token, outro);
    assert.equal(r.status, 200);
  });

  test('um desafio serve uma vez, e só para o seu fim', async () => {
    const env = producao();
    const { aut } = await masterComChave(env, EQUIPA);
    const e = await entrarComChave(env, EQUIPA, aut);
    assert.equal(e.status, 200);
    // a mesma resposta outra vez: o desafio já se gastou
    const outra = await postar(env, EQUIPA + '/equipa/chave/entrar', { resposta: e.resposta });
    assert.equal(outra.status, 401);
    assert.equal(outra.j.error, RECUSA);
    assert.ok(rasto(env, 'equipa.recusado').some((l) => /desafio gasto/.test(l.detalhe)));
    // um desafio de registo não serve para entrar
    const m = await criarMembro(env, { nome: 'Rui', papeis: ['suporte'], criadoPor: 'teste' });
    const c = await criarConvite(env, m.id, 'convite', 'teste');
    const op = await postar(env, EQUIPA + '/equipa/convite/opcoes', { token: c.token });
    const errada = await aut.entrar({ challenge: op.j.opcoes.challenge });
    assert.equal((await postar(env, EQUIPA + '/equipa/chave/entrar', { resposta: errada })).status, 401);
  });

  test('o convite gasto e o convite expirado não servem, e dizem uma frase só', async () => {
    const env = producao();
    const m = await criarMembro(env, { nome: 'Rui', papeis: ['suporte'], criadoPor: 'teste' });
    const c = await criarConvite(env, m.id, 'convite', 'teste');
    const aut = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    assert.equal((await registarPeloConvite(env, EQUIPA, c.token, aut)).status, 200);
    // gasto
    let op = await postar(env, EQUIPA + '/equipa/convite/opcoes', { token: c.token });
    assert.equal(op.status, 410);
    assert.match(op.j.error, /^Este convite já não serve: foi usado, expirou ou não existe\./);
    let pag = await aoWorker(env, EQUIPA + '/equipa/convite?c=' + c.token);
    assert.equal(pag.status, 410);
    // expirado
    const c2 = await criarConvite(env, m.id, 'convite', 'teste');
    env.DB._db.prepare('UPDATE equipa_convites SET expires_at = ? WHERE used_at IS NULL').run(Date.now() - 1);
    op = await postar(env, EQUIPA + '/equipa/convite/opcoes', { token: c2.token });
    assert.equal(op.status, 410);
    pag = await aoWorker(env, EQUIPA + '/equipa/convite?c=' + c2.token);
    assert.equal(pag.status, 410);
    // um que nunca existiu diz o mesmo
    op = await postar(env, EQUIPA + '/equipa/convite/opcoes', { token: 'a'.repeat(64) });
    assert.equal(op.status, 410);
    assert.match(op.j.error, /^Este convite já não serve/);
  });

  test('o contador que recua é recusado e fica no rasto como clone possível', async () => {
    const env = producao();
    const { aut } = await masterComChave(env, EQUIPA);
    assert.equal((await entrarComChave(env, EQUIPA, aut, { contador: 5 })).status, 200);
    const e = await entrarComChave(env, EQUIPA, aut, { contador: 3 });
    assert.equal(e.status, 401);
    assert.equal(e.j.error, RECUSA);
    assert.equal(rasto(env, 'equipa.chave.clone').length, 1);
    assert.equal(env.DB._db.prepare('SELECT contador FROM equipa_chaves').get().contador, 5, 'o contador guardado não desce');
    // o mesmo contador também não serve
    assert.equal((await entrarComChave(env, EQUIPA, aut, { contador: 5 })).status, 401);
    assert.equal((await entrarComChave(env, EQUIPA, aut, { contador: 6 })).status, 200);
  });

  test('uma chave desconhecida e uma chave de um membro removido dizem o mesmo que as outras recusas', async () => {
    const env = producao();
    const { aut, membro } = await masterComChave(env, EQUIPA);
    const solto = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    await solto.registar({ challenge: 'x', user: { id: 'AAAA' } });
    const e = await entrarComChave(env, EQUIPA, solto);
    assert.equal(e.status, 401);
    assert.equal(e.j.error, RECUSA);
    // um userHandle de outro membro
    const trocado = await entrarComChave(env, EQUIPA, aut, { userHandle: 'AAAAAAAAAAAAAAAAAAAAAA' });
    assert.equal(trocado.status, 401);
    assert.equal(trocado.j.error, RECUSA);
    env.DB._db.prepare('UPDATE equipa_membros SET removed_at = 1 WHERE id = ?').run(membro.id);
    const r = await entrarComChave(env, EQUIPA, aut);
    assert.equal(r.status, 401);
    assert.equal(r.j.error, RECUSA);
  });

  test('as guardas de pedidos de fora valem nas rotas novas: sem o cabeçalho do back office, de outra origem, ou de um subdomínio vizinho', async () => {
    const env = producao();
    const sem = await aoWorker(env, EQUIPA + '/equipa/chave/opcoes', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'same-origin' }, body: {} });
    assert.equal(sem.status, 403);
    const daApp = await postar(env, EQUIPA + '/equipa/chave/opcoes', {}, { Origin: 'https://app.rendorium.com' });
    assert.equal(daApp.status, 403);
    const vizinho = await postar(env, EQUIPA + '/equipa/recuperar', {}, { 'Sec-Fetch-Site': 'same-site' });
    assert.equal(vizinho.status, 403);
    const form = new FormData();
    form.set('token', 'a'.repeat(64));
    const formulario = await aoWorker(env, EQUIPA + '/equipa/convite/opcoes', { method: 'POST', body: form, headers: { 'X-Rendorium-Equipa': '1' } });
    assert.equal(formulario.status, 403, 'só JSON');
    // e no host da app as rotas novas não existem
    const naApp = await postar(env, 'https://app.rendorium.com/equipa/chave/opcoes', {});
    assert.equal(naApp.status, 404);
    // e a sessão da app não entra no back office
    assert.equal((await aoWorker(env, EQUIPA + '/api/equipa/membros', { headers: { Authorization: 'Bearer ' + 'a'.repeat(64) } })).status, 401);
  });
});

describe('a equipa, só do master', () => {
  test('um não-master não vê nem mexe na equipa, mas vê as suas chaves', async () => {
    const env = producao();
    const master = await sessaoDoDiscord(env, EQUIPA);
    const c = await convidarNaEquipa(env, EQUIPA, master, 'Sofia', ['suporte']);
    const aut = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    const s = await registarPeloConvite(env, EQUIPA, tokenDe(c.j.ligacao), aut);
    const lista = await aoWorker(env, EQUIPA + '/api/equipa/membros', { headers: { Cookie: s.cookie, 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal(lista.status, 403);
    assert.equal((await convidarNaEquipa(env, EQUIPA, s.cookie, 'Outro', ['suporte'])).status, 403);
    const id = c.j.membro.id;
    assert.equal((await postar(env, EQUIPA + '/api/equipa/membros/' + id + '/cargos', { cargos: ['master'], motivo: 'dar-me o master' }, { Cookie: s.cookie })).status, 403);
    // as chaves dela, sim
    const minhas = await aoWorker(env, EQUIPA + '/api/equipa/chaves', { headers: { Cookie: s.cookie, 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal(minhas.status, 200);
    const j = await minhas.json();
    assert.equal(j.chaves.length, 1);
    assert.equal(j.origem, 'chave');
    // e a última não se remove: é a única forma de entrar
    const rem = await postar(env, EQUIPA + '/api/equipa/chaves/' + j.chaves[0].id + '/remover', {}, { Cookie: s.cookie });
    assert.equal(rem.status, 409);
  });

  test('o último master não se remove nem perde o cargo; com outro master, já pode', async () => {
    const env = producao();
    const a = await masterComChave(env, EQUIPA, 'Marta');
    let r = await postar(env, EQUIPA + '/api/equipa/membros/' + a.membro.id + '/cargos', { cargos: ['admin'], motivo: 'passar a admin' }, { Cookie: a.cookie });
    assert.equal(r.status, 409);
    assert.match(r.j.error, /último master/);
    r = await postar(env, EQUIPA + '/api/equipa/membros/' + a.membro.id + '/remover', { motivo: 'sair da equipa' }, { Cookie: a.cookie });
    assert.equal(r.status, 409);
    assert.equal((await eu(env, EQUIPA, a.cookie)).papel, 'master', 'ficou tudo igual');
    // sem motivo não se faz
    const b = await masterComChave(env, EQUIPA, 'Bruno');
    r = await postar(env, EQUIPA + '/api/equipa/membros/' + a.membro.id + '/cargos', { cargos: ['admin'] }, { Cookie: b.cookie });
    assert.equal(r.status, 400);
    r = await postar(env, EQUIPA + '/api/equipa/membros/' + a.membro.id + '/cargos', { cargos: ['admin'], motivo: 'passar a admin' }, { Cookie: b.cookie });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    // agora o Bruno é o último
    r = await postar(env, EQUIPA + '/api/equipa/membros/' + b.membro.id + '/remover', { motivo: 'sair da equipa' }, { Cookie: b.cookie });
    assert.equal(r.status, 409);
    assert.ok(rasto(env, 'equipa.cargos').length >= 2);
    assert.ok(rasto(env, 'equipa.cargos.falhou').length >= 1);
  });

  test('um membro removido perde a sessão no pedido seguinte; os cargos mudados seguem a sessão', async () => {
    const env = producao();
    const a = await masterComChave(env, EQUIPA);
    const c = await convidarNaEquipa(env, EQUIPA, a.cookie, 'Sofia', ['suporte']);
    const aut = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    const s = await registarPeloConvite(env, EQUIPA, tokenDe(c.j.ligacao), aut);
    assert.equal((await eu(env, EQUIPA, s.cookie)).papel, 'suporte');
    // o master muda os cargos: a sessão segue-os logo
    let r = await postar(env, EQUIPA + '/api/equipa/membros/' + c.j.membro.id + '/cargos', { cargos: ['admin', 'suporte'], motivo: 'passa a operar' }, { Cookie: a.cookie });
    assert.equal(r.status, 200);
    assert.equal((await eu(env, EQUIPA, s.cookie)).papel, 'admin');
    assert.equal(rasto(env, 'equipa.papeis').length, 1, 'a mudança na sessão fica no rasto');
    // a lista do master mostra os cargos e a chave
    const lista = await (await aoWorker(env, EQUIPA + '/api/equipa/membros', { headers: { Cookie: a.cookie, 'Sec-Fetch-Site': 'same-origin' } })).json();
    const sofia = lista.membros.find((m) => m.nome === 'Sofia');
    assert.deepEqual(sofia.papeis, ['admin', 'suporte']);
    assert.equal(sofia.chaves.length, 1);
    assert.ok(!('chave_publica' in sofia.chaves[0]), 'a lista não leva chaves públicas');
    // removido: a sessão cai, as chaves saem, e não volta a entrar
    r = await postar(env, EQUIPA + '/api/equipa/membros/' + c.j.membro.id + '/remover', { motivo: 'saiu da empresa' }, { Cookie: a.cookie });
    assert.equal(r.status, 200);
    assert.equal((await eu(env, EQUIPA, s.cookie)).status, 401);
    assert.ok(rasto(env, 'equipa.sair').some((l) => /removido/.test(l.detalhe)));
    assert.equal(env.DB._db.prepare('SELECT COUNT(*) n FROM equipa_chaves WHERE membro_id = ?').get(c.j.membro.id).n, 0);
    assert.equal((await entrarComChave(env, EQUIPA, aut)).status, 401);
    assert.equal(rasto(env, 'equipa.membro.remover').length, 1);
  });

  test('uma chave removida pelo master fecha as sessões abertas com ela', async () => {
    const env = producao();
    const a = await masterComChave(env, EQUIPA);
    const c = await convidarNaEquipa(env, EQUIPA, a.cookie, 'Sofia', ['suporte']);
    const s = await registarPeloConvite(env, EQUIPA, tokenDe(c.j.ligacao), autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA }));
    const k = env.DB._db.prepare('SELECT id FROM equipa_chaves WHERE membro_id = ?').get(c.j.membro.id).id;
    const r = await postar(env, EQUIPA + '/api/equipa/membros/' + c.j.membro.id + '/chaves/' + k + '/remover', { motivo: 'telemóvel perdido' }, { Cookie: a.cookie });
    assert.equal(r.status, 200);
    assert.equal((await eu(env, EQUIPA, s.cookie)).status, 401);
    assert.equal(rasto(env, 'equipa.chave.remover').length, 1);
  });
});

describe('os cargos de cada ambiente', () => {
  test('no dev só se atribuem master e dev; na produção, master, admin e suporte', async () => {
    const envDev = dev();
    const masterDev = await sessaoDoDiscord(envDev, EQUIPA_DEV);
    assert.equal((await convidarNaEquipa(envDev, EQUIPA_DEV, masterDev, 'Sofia', ['suporte'])).status, 400);
    const c = await convidarNaEquipa(envDev, EQUIPA_DEV, masterDev, 'Dina', ['dev']);
    assert.equal(c.status, 200);
    assert.match(c.j.ligacao, /^https:\/\/equipa-dev\.rendorium\.com\/equipa\/convite\?c=/);
    const lista = await (await aoWorker(envDev, EQUIPA_DEV + '/api/equipa/membros', { headers: { Cookie: masterDev, 'Sec-Fetch-Site': 'same-origin' } })).json();
    assert.deepEqual(lista.cargos, ['master', 'dev']);
    // a chave do dev fica presa ao host do dev
    const aut = autenticador({ rpID: 'equipa-dev.rendorium.com', origem: EQUIPA_DEV });
    const r = await registarPeloConvite(envDev, EQUIPA_DEV, tokenDe(c.j.ligacao), aut);
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.equal(r.opcoes.rp.id, 'equipa-dev.rendorium.com');
    assert.equal((await eu(envDev, EQUIPA_DEV, r.cookie)).papel, 'dev');

    const envProd = producao();
    const masterProd = await sessaoDoDiscord(envProd, EQUIPA);
    assert.equal((await convidarNaEquipa(envProd, EQUIPA, masterProd, 'Dina', ['dev'])).status, 400);
    assert.equal((await convidarNaEquipa(envProd, EQUIPA, masterProd, 'Ana', ['admin'])).status, 200);
    assert.equal((await convidarNaEquipa(envProd, EQUIPA, masterProd, 'Sem cargos', [])).status, 400);
    assert.equal((await convidarNaEquipa(envProd, EQUIPA, masterProd, '', ['admin'])).status, 400);
  });

  test('um membro cujo cargo não entra neste back office não abre sessão', async () => {
    const env = dev();
    const m = await criarMembro(env, { nome: 'Sílvia', papeis: ['suporte'], criadoPor: 'teste' });
    const c = await criarConvite(env, m.id, 'convite', 'teste');
    const r = await registarPeloConvite(env, EQUIPA_DEV, c.token, autenticador({ rpID: 'equipa-dev.rendorium.com', origem: EQUIPA_DEV }));
    assert.equal(r.status, 403);
    assert.equal(r.cookie, null);
    assert.match(r.j.error, /back office de produção/);
  });
});

describe('o arranque pelo Discord', () => {
  test('o master que entra pelo Discord cria a sua chave, e com ela o seu membro ligado ao Discord; os outros pedem um convite', async () => {
    const env = producao();
    const master = await sessaoDoDiscord(env, EQUIPA, { discordId: '111', nome: 'Martinho', papeis: ['master', 'admin'] });
    let j = await (await aoWorker(env, EQUIPA + '/api/equipa/chaves', { headers: { Cookie: master, 'Sec-Fetch-Site': 'same-origin' } })).json();
    assert.equal(j.membro, null);
    assert.equal(j.podeCriar, true);
    assert.equal(j.origem, 'discord');
    const op = await postar(env, EQUIPA + '/api/equipa/chaves/opcoes', {}, { Cookie: master });
    assert.equal(op.status, 200);
    const aut = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    const resposta = await aut.registar(op.j.opcoes);
    const r = await postar(env, EQUIPA + '/api/equipa/chaves', { resposta }, { Cookie: master });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    const m = env.DB._db.prepare('SELECT * FROM equipa_membros').get();
    assert.equal(m.discord_id, '111');
    assert.equal(m.papeis, 'master,admin');
    j = await (await aoWorker(env, EQUIPA + '/api/equipa/chaves', { headers: { Cookie: master, 'Sec-Fetch-Site': 'same-origin' } })).json();
    assert.equal(j.chaves.length, 1);
    // a sessão da chave lê os cargos da base, e é a mesma pessoa (o id do Discord)
    const e = await entrarComChave(env, EQUIPA, aut);
    assert.equal(e.status, 200);
    const quem = await eu(env, EQUIPA, e.cookie);
    assert.equal(quem.discordId, '111');
    assert.equal(quem.origem, 'chave');
    // com o Discord ainda ligado, a última chave pode sair
    const rem = await postar(env, EQUIPA + '/api/equipa/chaves/' + j.chaves[0].id + '/remover', {}, { Cookie: master });
    assert.equal(rem.status, 200);

    // um dev do Discord não cria membro sozinho
    const envDev = dev();
    const so = await sessaoDoDiscord(envDev, EQUIPA_DEV, { discordId: '222', nome: 'Dina', papeis: ['dev'] });
    assert.equal((await postar(envDev, EQUIPA_DEV + '/api/equipa/chaves/opcoes', {}, { Cookie: so })).status, 403);
    // e o Discord continua a entrar como sempre, com os cargos do Discord
    assert.equal((await eu(envDev, EQUIPA_DEV, so)).origem, 'discord');
  });
});

describe('os limites e a recuperação do master', () => {
  test('as entradas com chave têm teto por IP, com o ticket de segurança', async () => {
    const env = producao();
    const h = { 'CF-Connecting-IP': '203.0.113.9' };
    let ultimo;
    for (let i = 0; i < 31; i++) ultimo = await postar(env, EQUIPA + '/equipa/chave/opcoes', {}, h);
    assert.equal(ultimo.status, 429);
    const t = env.DB._db.prepare("SELECT * FROM tickets WHERE category = 'seguranca'").all();
    assert.ok(t.some((x) => /entradas da equipa com chave de acesso · IP 203\.0\.113\.9/.test(x.subject + ' ' + x.body)), JSON.stringify(t.map((x) => x.subject)));
    for (const k of ['eqip:', 'eqg:', 'eqdes:', 'eqconv:', 'eqrecip:', 'eqrec:', 'eqrecd:', 'eqchave:']) assert.ok(LIMITES[k] && !LIMITES[k].fora, k);
  });

  test('com o segredo: o email vai para o endereço fixo, com uma ligação de 30 minutos que cria a chave nova do master mais antigo', async () => {
    const env = producao({ EQUIPA_RECUPERACAO_EMAIL: 'dono@exemplo.pt', RESEND_API_KEY: 'k' });
    const a = await masterComChave(env, EQUIPA, 'Marta');
    await masterComChave(env, EQUIPA, 'Bruno');
    const enviados = [];
    globalThis.fetch = async (u, o) => {
      if (String(u).includes('api.resend.com')) { enviados.push(JSON.parse(o.body)); return new Response('{}', { status: 200 }); }
      return fetchReal(u, o);
    };
    const r = await postar(env, EQUIPA + '/equipa/recuperar', {});
    assert.equal(r.status, 200);
    assert.equal(r.j.mensagem, FRASE_RECUPERAR);
    assert.equal(enviados.length, 1);
    assert.deepEqual(enviados[0].to, ['dono@exemplo.pt']);
    const ligacao = /https:\/\/equipa\.rendorium\.com\/equipa\/recuperar\?r=[a-f0-9]{64}/.exec(enviados[0].text)[0];
    const v = env.DB._db.prepare("SELECT * FROM equipa_convites WHERE tipo = 'recuperacao'").get();
    assert.equal(v.membro_id, a.membro.id, 'o master mais antigo');
    assert.ok(v.expires_at - Date.now() <= 30 * 60000 && v.expires_at - Date.now() > 29 * 60000, '30 minutos');
    const pag = await aoWorker(env, ligacao);
    assert.equal(pag.status, 200);
    const novo = autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA });
    const reg = await registarPeloConvite(env, EQUIPA, tokenDe(ligacao, 'r'), novo, {}, 'recuperar');
    assert.equal(reg.status, 200, JSON.stringify(reg.j));
    assert.equal((await eu(env, EQUIPA, reg.cookie)).nome, 'Marta');
    assert.equal(env.DB._db.prepare('SELECT COUNT(*) n FROM equipa_chaves WHERE membro_id = ?').get(a.membro.id).n, 2, 'a chave antiga fica');
    // uma vez só
    const outra = await postar(env, EQUIPA + '/equipa/recuperar/opcoes', { token: tokenDe(ligacao, 'r') });
    assert.equal(outra.status, 410);
    assert.equal(rasto(env, 'equipa.recuperar').length, 1);
    assert.match(rasto(env, 'equipa.recuperar.pedido')[0].detalhe, /enviada/);
    // um convite não serve na recuperação, nem o contrário
    const conv = await criarConvite(env, a.membro.id, 'convite', 'teste');
    assert.equal((await postar(env, EQUIPA + '/equipa/recuperar/opcoes', { token: conv.token })).status, 410);
  });

  test('sem o segredo não se envia nada, e a resposta é a mesma; o back office do master diz que não está configurada; o teto da hora é de todos', async () => {
    const env = producao({ RESEND_API_KEY: 'k' });
    const a = await masterComChave(env, EQUIPA);
    const enviados = [];
    globalThis.fetch = async (u, o) => {
      if (String(u).includes('api.resend.com')) { enviados.push(o); return new Response('{}', { status: 200 }); }
      return fetchReal(u, o);
    };
    const r = await postar(env, EQUIPA + '/equipa/recuperar', {});
    assert.equal(r.status, 200);
    assert.equal(r.j.mensagem, FRASE_RECUPERAR);
    assert.equal(enviados.length, 0);
    assert.match(rasto(env, 'equipa.recuperar.pedido')[0].detalhe, /sem o segredo/);
    const lista = await (await aoWorker(env, EQUIPA + '/api/equipa/membros', { headers: { Cookie: a.cookie, 'Sec-Fetch-Site': 'same-origin' } })).json();
    assert.equal(lista.recuperacao, false);

    // com o segredo, o quarto email da hora (de IPs diferentes, cada ligação usada entretanto) não sai, e diz o mesmo
    const env2 = producao({ EQUIPA_RECUPERACAO_EMAIL: 'dono@exemplo.pt', RESEND_API_KEY: 'k' });
    await masterComChave(env2, EQUIPA);
    const respostas = [];
    for (let i = 0; i < 4; i++) {
      respostas.push(await postar(env2, EQUIPA + '/equipa/recuperar', {}));
      env2.DB._db.prepare("UPDATE equipa_convites SET used_at = 1 WHERE tipo = 'recuperacao'").run();
    }
    assert.ok(respostas.every((x) => x.status === 200 && x.j.mensagem === FRASE_RECUPERAR));
    assert.equal(enviados.length, 3);
    assert.ok(rasto(env2, 'equipa.recuperar.pedido').some((l) => /limite/.test(l.detalhe)));
  });
});

/* Parte a base para as instruções que batem num padrão (a D1 em baixo).
   Recebe: env; padrao — a expressão que escolhe o SQL que falha.
   Devolve: a função que a repõe. */
function partirABase(env, padrao) {
  const original = env.DB.prepare;
  env.DB.prepare = function (sql) {
    if (padrao.test(sql)) throw new Error('a base não responde');
    return original.call(this, sql);
  };
  return () => { env.DB.prepare = original; };
}
/* O arranque de quem entra pelo Discord: as opções e a chave nova.
   Recebe: env; origem; cookie — o da sessão do Discord.
   Devolve: a promessa de {status, j} do registo. */
async function arrancar(env, origem, cookie) {
  const op = await postar(env, origem + '/api/equipa/chaves/opcoes', {}, { Cookie: cookie });
  assert.equal(op.status, 200, JSON.stringify(op.j));
  const aut = autenticador({ rpID: new URL(origem).hostname, origem });
  return postar(env, origem + '/api/equipa/chaves', { resposta: await aut.registar(op.j.opcoes) }, { Cookie: cookie });
}

describe('as correções da revisão de segurança', () => {
  test('M1: as opções de muitos IPs não trancam a equipa; as recusas fazem soar o alarme sem trancar', async () => {
    const env = producao();
    const { aut } = await masterComChave(env, EQUIPA);
    for (let i = 0; i < 305; i++) {
      const r = await postar(env, EQUIPA + '/equipa/chave/opcoes', {});
      assert.equal(r.status, 200, 'pedido ' + i);
    }
    assert.equal((await entrarComChave(env, EQUIPA, aut)).status, 200, 'quem é da equipa entra na mesma');
    for (let i = 0; i < 302; i++) {
      const r = await postar(env, EQUIPA + '/equipa/chave/entrar', { resposta: { nada: 1 } });
      assert.equal(r.status, 401, 'recusa ' + i);
    }
    const t = env.DB._db.prepare("SELECT * FROM tickets WHERE category = 'seguranca'").all();
    assert.ok(t.some((x) => /recusadas/.test(x.subject + ' ' + x.body)), 'o alarme das recusas abriu o ticket');
    assert.equal((await entrarComChave(env, EQUIPA, aut)).status, 200, 'e a equipa continua a entrar');
  });

  test('M2: com uma ligação viva, o «Perdi» não manda outra nem a apaga; 1 por hora por IP; teto por dia', async () => {
    const env = producao({ EQUIPA_RECUPERACAO_EMAIL: 'dono@exemplo.pt', RESEND_API_KEY: 'k' });
    await masterComChave(env, EQUIPA);
    const enviados = [];
    globalThis.fetch = async (u, o) => {
      if (String(u).includes('api.resend.com')) { enviados.push(JSON.parse(o.body)); return new Response('{}', { status: 200 }); }
      return fetchReal(u, o);
    };
    await postar(env, EQUIPA + '/equipa/recuperar', {});
    await postar(env, EQUIPA + '/equipa/recuperar', {});
    assert.equal(enviados.length, 1, 'a segunda não sai');
    const ligacao = /https:\/\/equipa\.rendorium\.com\/equipa\/recuperar\?r=[a-f0-9]{64}/.exec(enviados[0].text)[0];
    assert.equal((await aoWorker(env, ligacao)).status, 200, 'a ligação do master continua a servir');
    assert.match(rasto(env, 'equipa.recuperar.pedido')[1].detalhe, /já há uma ligação por usar/);

    // o mesmo IP, com a ligação já usada: 1 por hora
    env.DB._db.prepare("UPDATE equipa_convites SET used_at = 1 WHERE tipo = 'recuperacao'").run();
    const h = { 'CF-Connecting-IP': '198.51.100.7' };
    await postar(env, EQUIPA + '/equipa/recuperar', {}, h);
    env.DB._db.prepare("UPDATE equipa_convites SET used_at = 1 WHERE tipo = 'recuperacao'").run();
    const r = await postar(env, EQUIPA + '/equipa/recuperar', {}, h);
    assert.equal(r.j.mensagem, FRASE_RECUPERAR);
    assert.equal(enviados.length, 2, 'o segundo do mesmo IP não sai');

    // o teto do dia, de todos
    env.DB._db.prepare("INSERT OR REPLACE INTO rate_limits (k, n, expires_at) VALUES ('eqrecd:', 7, ?)").run(Date.now() + 86400000);
    env.DB._db.prepare("DELETE FROM rate_limits WHERE k = 'eqrec:'").run();
    await postar(env, EQUIPA + '/equipa/recuperar', {});
    assert.equal(enviados.length, 2, 'com o teto do dia cheio, não sai');
    assert.ok(rasto(env, 'equipa.recuperar.pedido').filter((l) => /limite/.test(l.detalhe)).length >= 2);
  });

  test('B1: o «Perdi» responde antes de fazer o trabalho, para o tempo não dizer nada', async () => {
    const env = producao({ EQUIPA_RECUPERACAO_EMAIL: 'dono@exemplo.pt', RESEND_API_KEY: 'k' });
    await masterComChave(env, EQUIPA);
    globalThis.fetch = async () => new Response('{}', { status: 200 });
    const fundo = [];
    const r = await worker.fetch(new Request(EQUIPA + '/equipa/recuperar', { method: 'POST', headers: Object.assign({ 'CF-Connecting-IP': '198.51.100.9' }, DO_BACK_OFFICE), body: '{}' }),
      env, { waitUntil(p) { fundo.push(p); } });
    assert.equal(r.status, 200);
    assert.equal(rasto(env, 'equipa.recuperar.pedido').length, 0, 'a resposta saiu antes do rasto');
    assert.equal(env.DB._db.prepare("SELECT COUNT(*) n FROM equipa_convites WHERE tipo = 'recuperacao'").get().n, 0, 'e antes da base');
    await Promise.all(fundo);
    assert.equal(rasto(env, 'equipa.recuperar.pedido').length, 1);
  });

  test('R1: um email que não sai anula a ligação, e o «Perdi» seguinte manda outra; um erro no caminho fica no rasto', async () => {
    const env = producao({ EQUIPA_RECUPERACAO_EMAIL: 'dono@exemplo.pt', RESEND_API_KEY: 'k' });
    await masterComChave(env, EQUIPA);
    let falha = true;
    const enviados = [];
    globalThis.fetch = async (u, o) => {
      if (String(u).includes('api.resend.com')) {
        if (falha) return new Response('{"message":"falhou"}', { status: 500 });
        enviados.push(JSON.parse(o.body));
        return new Response('{}', { status: 200 });
      }
      return fetchReal(u, o);
    };
    const vivas = () => env.DB._db.prepare("SELECT COUNT(*) n FROM equipa_convites WHERE tipo = 'recuperacao' AND used_at IS NULL").get().n;
    assert.equal((await postar(env, EQUIPA + '/equipa/recuperar', {})).j.mensagem, FRASE_RECUPERAR);
    assert.equal(vivas(), 0, 'a ligação que não chegou a ninguém foi anulada');
    assert.ok(rasto(env, 'equipa.recuperar.falhou').length >= 1);
    assert.match(rasto(env, 'equipa.recuperar.pedido')[0].detalhe, /não saiu/);
    falha = false;
    await postar(env, EQUIPA + '/equipa/recuperar', {});
    assert.equal(enviados.length, 1, 'o pedido seguinte manda outra');
    assert.equal(vivas(), 1);
    // a base em baixo a meio: a resposta é a mesma, e o erro fica no rasto (e na consola), não engolido
    const env2 = producao({ EQUIPA_RECUPERACAO_EMAIL: 'dono@exemplo.pt', RESEND_API_KEY: 'k' });
    await masterComChave(env2, EQUIPA);
    const repor = partirABase(env2, /FROM equipa_membros/);
    const erroReal = console.error;
    const consola = [];
    console.error = (...x) => consola.push(x.join(' '));
    try {
      assert.equal((await postar(env2, EQUIPA + '/equipa/recuperar', {})).j.mensagem, FRASE_RECUPERAR);
    } finally {
      console.error = erroReal;
      repor();
    }
    assert.ok(rasto(env2, 'equipa.recuperar.falhou').some((l) => /a base não responde/.test(l.detalhe)));
    assert.ok(consola.some((l) => /equipa\.recuperar: a base não responde/.test(l)));
  });

  test('M3: a sessão do Discord de quem tem membro segue a base: despromovido muda, removido fecha e não volta a entrar', async () => {
    const env = producao();
    const disc = await sessaoDoDiscord(env, EQUIPA, { discordId: '111', nome: 'Martinho', papeis: ['master', 'admin'] });
    assert.equal((await arrancar(env, EQUIPA, disc)).status, 200);
    const membro = env.DB._db.prepare("SELECT * FROM equipa_membros WHERE discord_id = '111'").get();
    const b = await masterComChave(env, EQUIPA, 'Bruno');
    // despromovido na base: a sessão do Discord deixa de ser master no pedido seguinte
    let r = await postar(env, EQUIPA + '/api/equipa/membros/' + membro.id + '/cargos', { cargos: ['admin'], motivo: 'deixa de ser master' }, { Cookie: b.cookie });
    assert.equal(r.status, 200, JSON.stringify(r.j));
    assert.equal((await eu(env, EQUIPA, disc)).papel, 'admin');
    r = await aoWorker(env, EQUIPA + '/api/equipa/membros', { headers: { Cookie: disc, 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal(r.status, 403, 'já não gere a equipa, nem se volta a dar o master');
    // removido: a sessão do Discord fecha
    r = await postar(env, EQUIPA + '/api/equipa/membros/' + membro.id + '/remover', { motivo: 'saiu da equipa' }, { Cookie: b.cookie });
    assert.equal(r.status, 200);
    assert.equal((await eu(env, EQUIPA, disc)).status, 401);
    assert.ok(rasto(env, 'equipa.sair').some((l) => /sessão do Discord terminada/.test(l.detalhe)));
    // e o /entrar do Discord já não abre sessão
    const bil = await criarBilhete(env, { discordId: '111', nome: 'Martinho', papel: 'master', papeis: ['master', 'admin'] });
    const fd = new FormData();
    fd.set('t', bil.token);
    const ent = await aoWorker(env, EQUIPA + '/equipa/entrar', { method: 'POST', body: fd, headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-origin' } });
    assert.equal(ent.status, 403);
    assert.match(await ent.text(), /Foste removido da equipa do back office/);
    assert.equal(env.DB._db.prepare("SELECT COUNT(*) n FROM equipa_membros WHERE discord_id = '111' AND removed_at IS NULL").get().n, 0, 'e não renasce');
    // quem não tem membro entra pelo Discord como sempre
    assert.equal((await eu(env, EQUIPA, await sessaoDoDiscord(env, EQUIPA, { discordId: '222', papeis: ['master'] }))).papel, 'master');
  });

  test('B2: o contador guardado nunca desce', async () => {
    const env = producao();
    await masterComChave(env, EQUIPA);
    const k = env.DB._db.prepare('SELECT id FROM equipa_chaves').get().id;
    await chaveUsada(env, k, 9);
    await chaveUsada(env, k, 6);
    assert.equal(env.DB._db.prepare('SELECT contador FROM equipa_chaves').get().contador, 9);
  });

  test('B3: sem a base, a sessão de chave não vale nesse pedido, e volta quando a base responde', async () => {
    const env = producao();
    const { cookie } = await masterComChave(env, EQUIPA);
    const repor = partirABase(env, /equipa_membros/);
    try {
      assert.equal((await eu(env, EQUIPA, cookie)).status, 401);
    } finally {
      repor();
    }
    assert.equal((await eu(env, EQUIPA, cookie)).status, 200, 'a sessão ficou no KV');
  });

  test('B4: em produção e no dev, sem o host da equipa, as chaves não abrem', async () => {
    for (const env of [producao({ EQUIPA_HOST: undefined }), dev({ EQUIPA_HOST: undefined })]) {
      const r = await postar(env, 'https://app.rendorium.com/equipa/chave/opcoes', {});
      assert.equal(r.status, 503);
      assert.match(r.j.error, /não estão configuradas/);
    }
  });

  test('B5: o arranque escreve o rasto antes de criar o membro; um desafio cruzado no registo fica no rasto', async () => {
    const env = producao();
    const disc = await sessaoDoDiscord(env, EQUIPA, { discordId: '333', nome: 'Rita', papeis: ['master'] });
    const op = await postar(env, EQUIPA + '/api/equipa/chaves/opcoes', {}, { Cookie: disc });
    const resposta = await autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA }).registar(op.j.opcoes);
    const repor = partirABase(env, /INSERT INTO audit_log/);
    let r;
    try {
      r = await postar(env, EQUIPA + '/api/equipa/chaves', { resposta }, { Cookie: disc });
    } finally {
      repor();
    }
    assert.equal(r.status, 500);
    assert.equal(env.DB._db.prepare('SELECT COUNT(*) n FROM equipa_membros').get().n, 0, 'sem rasto, o membro não nasce');

    // o desafio do convite de um, usado no convite de outro
    const m1 = await criarMembro(env, { nome: 'Um', papeis: ['suporte'], criadoPor: 'teste' });
    const m2 = await criarMembro(env, { nome: 'Dois', papeis: ['suporte'], criadoPor: 'teste' });
    const c1 = await criarConvite(env, m1.id, 'convite', 'teste');
    const c2 = await criarConvite(env, m2.id, 'convite', 'teste');
    const op1 = await postar(env, EQUIPA + '/equipa/convite/opcoes', { token: c1.token });
    const cruzada = await autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA }).registar(op1.j.opcoes);
    const x = await postar(env, EQUIPA + '/equipa/convite/registar', { token: c2.token, resposta: cruzada });
    assert.equal(x.status, 400);
    assert.ok(rasto(env, 'equipa.recusado').some((l) => l.alvo === m2.id && /desafio gasto, expirado ou de outro membro/.test(l.detalhe)));
  });

  test('B6: cada chave diz como nasceu, ao dono e ao master', async () => {
    const env = producao();
    const a = await masterComChave(env, EQUIPA, 'Marta');
    const c = await convidarNaEquipa(env, EQUIPA, a.cookie, 'Sofia', ['suporte']);
    const s = await registarPeloConvite(env, EQUIPA, tokenDe(c.j.ligacao), autenticador({ rpID: 'equipa.rendorium.com', origem: EQUIPA }));
    const minhas = await (await aoWorker(env, EQUIPA + '/api/equipa/chaves', { headers: { Cookie: s.cookie, 'Sec-Fetch-Site': 'same-origin' } })).json();
    assert.equal(minhas.chaves[0].como, 'pelo convite de Marta');
    const lista = await (await aoWorker(env, EQUIPA + '/api/equipa/membros', { headers: { Cookie: a.cookie, 'Sec-Fetch-Site': 'same-origin' } })).json();
    assert.equal(lista.membros.find((m) => m.nome === 'Sofia').chaves[0].como, 'pelo convite de Marta');
    assert.equal(env.DB._db.prepare('SELECT origem FROM equipa_chaves WHERE membro_id = ?').get(c.j.membro.id).origem, 'convite:membro:' + a.membro.id);
    // o arranque e a chave adicionada pelo próprio
    const disc = await sessaoDoDiscord(env, EQUIPA, { discordId: '444', nome: 'Rui', papeis: ['master'] });
    await arrancar(env, EQUIPA, disc);
    await arrancar(env, EQUIPA, disc);
    const rui = await (await aoWorker(env, EQUIPA + '/api/equipa/chaves', { headers: { Cookie: disc, 'Sec-Fetch-Site': 'same-origin' } })).json();
    assert.deepEqual(rui.chaves.map((k) => k.como), ['no arranque, pelo Discord', 'pelo próprio']);
  });
});
