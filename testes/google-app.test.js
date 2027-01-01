// A entrada com o Google na app Android, pelo browser (KAN-189: na APK o
// ecrã ficava branco depois de escolher a conta). No servidor, contra o SQL a
// sério (testes/lib/bd.js, com a migração 0036): gravar com o desafio
// (POST /api/auth/google/app) e trocar com o verificador e o código
// (POST /api/auth/google/app/trocar) dá a sessão e o cookie do
// /api/auth/google, com o novo de uma conta nova e a mesma conta de uma que já
// existia; a troca é de uso único, expira, e não diz se a linha existiu; um
// desafio repetido dá 409 e derruba a linha; desafio mal formado 400; os
// endereços da casa e os tokens inválidos ficam à porta; a troca fica fora do
// teto auth: e tem o seu. Na app (o arnês): os três casos do loadSocial (o
// browser com o botão da Google, a APK nova com o botão próprio e a antiga com
// a frase), o toque que só passa o desafio à ponte e o regresso à frente. Na
// página do browser (web/entrar/google.js): o desafio, e o endereço «Voltar à
// app» de cada flavor, igual ao que o android/app/build.gradle declara.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHash, generateKeyPairSync, sign as assinarNode } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, novaConta, pedir } from './lib/api.js';
import { desafioDoVerificador, GOOGLE_APP_VALIDADE, TROCAS_POR_JANELA } from '../worker/src/rotas/auth.js';
import { carregarTudo, repor } from './arnes.js';

const RAIZ = new URL('../', import.meta.url);
// Recebe: p — caminho a partir da raiz. Devolve: o texto, com os fins de linha em \n.
const ler = (p) => readFileSync(new URL(p, RAIZ), 'utf8').replace(/\r\n/g, '\n');

// o vetor do RFC 7636 (apêndice B), tal como o RFC o escreve
const VERIFICADOR_RFC = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const DESAFIO_RFC = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';

/* ------------------------------ armações ------------------------------- */

const fetchDeAntes = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeAntes; });

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'kg', alg: 'RS256', use: 'sig' });

/* Um ID token da Google assinado com a chave deste ficheiro.
   Recebe: sub; email; nome (opcional).
   Devolve: o token (texto). */
function idToken(sub, email, nome = 'Gui') {
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64u({ alg: 'RS256', kid: 'kg', typ: 'JWT' });
  const corpo = b64u({ iss: 'https://accounts.google.com', aud: 'cid', exp: agora + 600, iat: agora, sub, email, email_verified: true, name: nome });
  return cab + '.' + corpo + '.' + assinarNode('sha256', Buffer.from(cab + '.' + corpo), privateKey).toString('base64url');
}
// As chaves públicas da Google, de faz-de-conta: o fetch do JWKS devolve a deste ficheiro.
// Devolve: nada.
const jwks = () => { globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 }); };

// cada pedido sem IP dado vem de um IP novo: o limite por IP não se mete
let ips = 0;

/* Um POST sem sessão à API (o pedir de testes/lib/api.js), com o IP dado e o
   token da sessão no corpo, como fora de produção.
   Recebe: env; path; corpo (opcional, vai em JSON); ip (opcional) — o
   CF-Connecting-IP (um novo por omissão).
   Devolve: a promessa de {status, cookie, ...o JSON}. */
async function postar(env, path, corpo, ip) {
  const r = await pedir(env, null, path, 'POST', corpo || {},
    { 'CF-Connecting-IP': ip || ('10.9.' + (++ips % 250) + '.' + ips), 'X-Rendorium-Token': '1' });
  let j = null;
  try { j = await r.json(); } catch (e) {}
  return Object.assign({ status: r.status, cookie: r.headers.get('Set-Cookie') }, j || {});
}

/* Um par verificador/desafio novo, como a app o faz.
   Devolve: a promessa de {v, d}. */
async function par() {
  const v = Buffer.from(webcrypto.getRandomValues(new Uint8Array(32))).toString('base64url');
  return { v, d: createHash('sha256').update(v).digest('base64url') };
}

// Recebe: env. Devolve: as linhas da tabela das entradas à espera.
const linhas = async (env) => (await env.DB.prepare('SELECT * FROM google_app_entradas').all()).results;

/* ------------------------------ a migração ----------------------------- */

describe('a migração 0036', () => {
  test('a tabela tem o desafio, o hash do código, o sub, o email, o nome e as datas; nada do token', () => {
    const nomes = readdirSync(new URL('migrations/', RAIZ)).filter((f) => f.endsWith('.sql')).sort();
    assert.ok(nomes.includes('0036_google_app.sql'));
    const db = new DatabaseSync(':memory:');
    for (const f of nomes) db.exec(readFileSync(new URL('migrations/' + f, RAIZ), 'utf8'));
    const cols = db.prepare('PRAGMA table_info(google_app_entradas)').all().map((c) => c.name);
    assert.deepEqual(cols, ['desafio', 'codigo_hash', 'google_sub', 'email', 'name', 'created_at', 'expires_at', 'picture']);
    assert.ok(db.prepare('PRAGMA index_list(google_app_entradas)').all().some((i) => /expira/.test(i.name)), 'com índice na expiração');
    const sql = ler('migrations/0036_google_app.sql');
    assert.doesNotMatch(sql.replace(/^--.*$/gm, ''), /ALTER TABLE|DROP|UPDATE /i, 'só a tabela nova: nada de mexer nas outras');
  });
});

/* --------------------------- o desafio (S256) -------------------------- */

describe('o desafio de um verificador', () => {
  test('o vetor do RFC 7636 dá o desafio certo, no servidor', async () => {
    assert.equal(await desafioDoVerificador(VERIFICADOR_RFC), DESAFIO_RFC);
  });
});

/* ------------------------------ o ciclo -------------------------------- */

describe('gravar com o desafio e trocar com o verificador', () => {
  test('uma conta nova: o gravar não dá sessão; a troca dá a sessão, o cookie e o novo, e a linha sai', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const { v, d } = await par();
    const cred = idToken('g-app-1', 'App.Nova@Exemplo.pt', 'Ana App');
    const g = await postar(env, '/api/auth/google/app', { credential: cred, desafio: d });
    assert.equal(g.status, 200);
    assert.equal(g.ok, true);
    assert.match(g.codigo, /^[a-f0-9]{64}$/, 'o código para o regresso');
    assert.equal(g.cookie, null, 'sem cookie: a página do browser nunca entra');
    assert.equal(g.token, undefined, 'nem token');
    assert.equal(g.id, undefined);
    const [l] = await linhas(env);
    assert.equal(l.desafio, d);
    assert.equal(l.codigo_hash, createHash('sha256').update(g.codigo).digest('hex'), 'só o hash do código');
    assert.equal(l.google_sub, 'g-app-1');
    assert.equal(l.email, 'app.nova@exemplo.pt');
    assert.equal(l.name, 'Ana App');
    assert.ok(Math.abs(l.expires_at - l.created_at - GOOGLE_APP_VALIDADE) < 5 && GOOGLE_APP_VALIDADE === 600000, '10 minutos');
    assert.ok(!Object.values(l).some((x) => String(x).includes(cred.split('.')[2].slice(0, 20))), 'o token não se grava');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n, 0, 'nem conta, antes da troca');

    const t = await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: g.codigo });
    assert.equal(t.status, 200);
    assert.equal(t.novo, true, 'a conta nasceu agora: as boas-vindas');
    assert.equal(t.email, 'app.nova@exemplo.pt');
    assert.equal(t.name, 'Ana App');
    assert.match(t.cookie, /^gi_session=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax/, 'o cookie da sessão, como o /api/auth/google');
    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(t.id).first();
    assert.equal(u.google_sub, 'g-app-1');
    assert.ok(u.email_verified_at, 'nasce confirmada');
    assert.deepEqual(await linhas(env), [], 'a linha gastou-se');
    // a sessão serve
    const me = await pedir(env, { token: t.token }, '/api/me');
    assert.equal(me.status, 200);
  });

  test('uma conta que já existe (pelo email): entra nela, sem o novo, e fica-lhe o google_sub', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    const id = await novaConta(env, { email: 'ja@exemplo.pt', nome: 'Já' });
    await env.DB.prepare('UPDATE users SET email_verified_at = 1 WHERE id = ?').bind(id).run();
    jwks();
    const { v, d } = await par();
    const g = await postar(env, '/api/auth/google/app', { credential: idToken('g-app-2', 'ja@exemplo.pt'), desafio: d });
    const t = await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: g.codigo });
    assert.equal(t.status, 200);
    assert.equal(t.id, id, 'a mesma conta');
    assert.equal(t.novo, undefined);
    assert.equal((await env.DB.prepare('SELECT google_sub FROM users WHERE id = ?').bind(id).first()).google_sub, 'g-app-2');
  });

  test('uso único: a segunda troca dá 404, com a mesma frase de um verificador errado', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const { v, d } = await par();
    const g = await postar(env, '/api/auth/google/app', { credential: idToken('g-app-3', 'u3@exemplo.pt'), desafio: d });
    assert.equal((await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: g.codigo })).status, 200);
    const outra = await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: g.codigo });
    assert.equal(outra.status, 404);
    assert.equal(outra.cookie, null);
    const errado = await postar(env, '/api/auth/google/app/trocar', { verificador: (await par()).v, codigo: g.codigo });
    assert.equal(errado.status, 404);
    assert.equal(errado.error, outra.error, 'não se diz se a linha existiu');
  });

  test('o verificador certo com o código errado não entra, e a linha fica para o par certo', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const { v, d } = await par();
    const g = await postar(env, '/api/auth/google/app', { credential: idToken('g-app-4', 'u4@exemplo.pt'), desafio: d });
    assert.equal((await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: 'a'.repeat(64) })).status, 404,
      'quem criou o desafio e mandou a ligação a outra pessoa tem o verificador, mas não o código');
    assert.equal((await postar(env, '/api/auth/google/app/trocar', { verificador: (await par()).v, codigo: g.codigo })).status, 404,
      'e o código sem o verificador também não');
    assert.equal((await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: g.codigo })).status, 200);
  });

  test('a expiração: passados os 10 minutos a troca dá 404, e o gravar seguinte apaga as linhas expiradas', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const a = await par();
    const g = await postar(env, '/api/auth/google/app', { credential: idToken('g-app-5', 'u5@exemplo.pt'), desafio: a.d });
    await env.DB.prepare('UPDATE google_app_entradas SET expires_at = ?').bind(Date.now() - 1).run();
    assert.equal((await postar(env, '/api/auth/google/app/trocar', { verificador: a.v, codigo: g.codigo })).status, 404);
    const b = await par();
    await postar(env, '/api/auth/google/app', { credential: idToken('g-app-6', 'u6@exemplo.pt'), desafio: b.d });
    assert.deepEqual((await linhas(env)).map((l) => l.desafio), [b.d], 'a expirada foi-se');
  });

  test('um desafio repetido dá 409, e nenhum dos dois entra: a linha cai', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const { v, d } = await par();
    const primeiro = await postar(env, '/api/auth/google/app', { credential: idToken('g-estranho', 'estranho@exemplo.pt'), desafio: d });
    assert.equal(primeiro.status, 200);
    const segundo = await postar(env, '/api/auth/google/app', { credential: idToken('g-dono', 'dono@exemplo.pt'), desafio: d });
    assert.equal(segundo.status, 409);
    assert.match(segundo.error, /já tinha sido usado/);
    assert.equal(segundo.codigo, undefined);
    assert.deepEqual(await linhas(env), [], 'a linha do primeiro também sai');
    assert.equal((await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: primeiro.codigo })).status, 404,
      'quem se adiantou com um desafio visto não mete a sua conta na app de outra pessoa');
  });

  test('desafio mal formado: 400, sem tocar na base', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const cred = idToken('g-app-7', 'u7@exemplo.pt');
    for (const desafio of [undefined, '', 'curto', DESAFIO_RFC + '=', DESAFIO_RFC.slice(0, 42) + '+', DESAFIO_RFC + 'A', 'é'.repeat(43)]) {
      const r = await postar(env, '/api/auth/google/app', { credential: cred, desafio });
      assert.equal(r.status, 400, String(desafio));
      assert.match(r.error, /não é válido/);
    }
    assert.deepEqual(await linhas(env), []);
    for (const corpo of [{}, { verificador: 'curto', codigo: 'a'.repeat(64) }, { verificador: VERIFICADOR_RFC, codigo: 'nao-hex' }]) {
      assert.equal((await postar(env, '/api/auth/google/app/trocar', corpo)).status, 400, JSON.stringify(corpo));
    }
  });

  test('os endereços da casa ficam à porta já no gravar, com a frase do /api/auth/google', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const { d } = await par();
    const r = await postar(env, '/api/auth/google/app', { credential: idToken('g-casa', 'alguem@rendorium.com'), desafio: d });
    assert.equal(r.status, 400);
    const web = await postar(env, '/api/auth/google', { credential: idToken('g-casa', 'alguem@rendorium.com') });
    assert.equal(r.error, web.error);
    assert.deepEqual(await linhas(env), []);
  });

  test('um token inválido dá 401 e não grava; sem client id, 400', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const { d } = await par();
    const bom = idToken('g-app-8', 'u8@exemplo.pt');
    const r = await postar(env, '/api/auth/google/app', { credential: bom.slice(0, -4) + 'AAAA', desafio: d });
    assert.equal(r.status, 401);
    assert.match(r.error, /O Google não confirmou a tua conta/);
    assert.equal((await postar(env, '/api/auth/google/app', { desafio: d })).status, 400, 'sem token');
    assert.deepEqual(await linhas(env), []);
    const semId = ambiente();
    assert.equal((await postar(semId, '/api/auth/google/app', { credential: bom, desafio: d })).status, 400);
  });

  test('o /api/auth/google de sempre: o mesmo corpo e o mesmo cookie, sem passar pela tabela nova', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const r = await postar(env, '/api/auth/google', { credential: idToken('g-web', 'web@exemplo.pt'), name: 'Nome do cliente' });
    assert.equal(r.status, 200);
    assert.equal(r.novo, true);
    assert.equal(r.name, 'Nome do cliente', 'o nome que o cliente mandou ganha ao do token numa conta nova');
    assert.match(r.cookie, /^gi_session=[a-f0-9]{64};/);
    assert.deepEqual(await linhas(env), []);
    const outra = await postar(env, '/api/auth/google', { credential: idToken('g-web', 'web@exemplo.pt') });
    assert.equal(outra.id, r.id);
    assert.equal(outra.novo, undefined);
  });
});

/* ------------------------------ os limites ----------------------------- */

describe('os limites por IP', () => {
  test('a troca fica fora do teto auth: de 5 (seis seguidas não dão 429) e tem o seu', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    const ip = '203.0.113.7';
    const { v } = await par();
    for (let i = 0; i < 6; i++) {
      assert.equal((await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: 'b'.repeat(64) }, ip)).status, 404, 'troca ' + (i + 1));
    }
    for (let i = 6; i < TROCAS_POR_JANELA; i++) await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: 'b'.repeat(64) }, ip);
    const travada = await postar(env, '/api/auth/google/app/trocar', { verificador: v, codigo: 'b'.repeat(64) }, ip);
    assert.equal(travada.status, 429, 'a ' + (TROCAS_POR_JANELA + 1) + '.ª trava');
    assert.ok(TROCAS_POR_JANELA > 5 && TROCAS_POR_JANELA <= 60, 'mais largo do que o auth:, mas com teto');
    // as trocas não gastaram o teto auth: do mesmo IP
    jwks();
    assert.equal((await postar(env, '/api/auth/google/app', { credential: idToken('g-ip', 'ip@exemplo.pt'), desafio: (await par()).d }, ip)).status, 200);
  });

  test('o gravar continua no teto auth: de 5, como o /api/auth/google', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    jwks();
    const ip = '203.0.113.8';
    const estados = [];
    for (let i = 0; i < 6; i++) estados.push((await postar(env, '/api/auth/google/app', { credential: idToken('g-t' + i, 't' + i + '@exemplo.pt'), desafio: (await par()).d }, ip)).status);
    assert.deepEqual(estados, [200, 200, 200, 200, 200, 429]);
  });
});

/* ----------------------------- na app (WebView) ------------------------ */

const app = carregarTudo();
afterEach(() => repor(app));

const GIS = 'https://accounts.google.com/gsi/client';
const ctx = app.__ctx;
// o browser tem btoa; o contexto do arnês não
ctx.btoa = globalThis.btoa;

/* Monta o ecrã de entrada como o loadSocial o encontra: sem sessão, a
   configuração com o client id em cache, e a ponte (ou nenhuma).
   Recebe: ponte — o window.Android (undefined no browser); host (opcional) — o location.hostname.
   Devolve: nada. */
function montar(ponte, host) {
  app.CW.user = null;
  app.authCfg = { google: 'cid' };
  ctx.Android = ponte;
  ctx.location.hostname = host || 'app.rendorium.com';
  app.localStorage.removeItem('gi_google_app');
  app.document.head.children.length = 0;
}
// Devolve: os src dos <script> que a página acrescentou ao <head>.
const scriptsNoHead = () => app.document.head.children.map((s) => s.src).filter(Boolean);
// Espera que as promessas pendentes andem. Devolve: a promessa.
const andar = () => new Promise((r) => setTimeout(r, 0));

describe('o loadSocial: browser, APK nova e APK antiga', () => {
  test('no browser (sem window.Android): o nosso botão, e o script da Google só depois do toque (KAN-436)', async () => {
    montar(undefined);
    app.loadSocial();
    await andar();
    assert.deepEqual(scriptsNoHead(), [], 'abrir a entrada não fala com a Google');
    assert.match(app.document.getElementById('cwa_gbtn').innerHTML, /id="cwa_gweb"[^>]*data-click="CW\.entrarComGoogleNoBrowser\(\)"/);
    app.CW.entrarComGoogleNoBrowser();
    assert.deepEqual(scriptsNoHead(), [GIS]);
    assert.equal(app.apkGoogleModo(), 'web');
  });

  test('na APK nova (com Android.entrarComGoogle): o botão próprio, sem o script da Google', async () => {
    montar({ entrarComGoogle() {} });
    app.loadSocial();
    await andar();
    assert.deepEqual(scriptsNoHead(), [], 'o GIS não se carrega: o botão dele abria o fluxo partido');
    const html = app.document.getElementById('cwa_gbtn').innerHTML;
    assert.match(html, /<button type="button" class="btn ent-gapp" id="cwa_gapp" data-toca="camada" data-click="CW\.entrarComGoogleNaApp\(\)">/);
    assert.match(html, /<span>Continuar com o Google<\/span>/);
    assert.match(html, /<svg class="ent-gapp-g"[^>]*aria-hidden="true"/, 'o «G» da Google');
    for (const cor of ['#EA4335', '#4285F4', '#FBBC05', '#34A853']) assert.ok(html.includes('fill="' + cor + '"'), cor);
    assert.doesNotMatch(html, /style=|on[a-z]+=/, 'nada que a CSP recuse');
    assert.match(html, /id="cwa_gapp_msg"[^>]*role="status"/, 'a linha de como correu');
    assert.equal(app.apkGoogleModo(), 'app');
  });

  test('na APK antiga (window.Android sem o método): a frase da versão nova, com a ligação só na produção', async () => {
    montar({ shareText() {} });
    app.loadSocial();
    await andar();
    assert.deepEqual(scriptsNoHead(), []);
    let html = app.document.getElementById('cwa_gbtn').innerHTML;
    assert.match(html, /Para entrar com o Google na app, instala a versão nova\./);
    assert.match(html, /<a href="https:\/\/rendorium\.com\/Rendorium\.apk" rel="noopener">Descarregar a versão nova<\/a>/,
      'pelo domínio raiz: abre no browser do sistema, que descarrega');
    assert.doesNotMatch(html, /<button/);
    montar({ shareText() {} }, 'dev.rendorium.com');
    app.loadSocial();
    await andar();
    html = app.document.getElementById('cwa_gbtn').innerHTML;
    assert.match(html, /instala a versão nova\./);
    assert.doesNotMatch(html, /<a /, 'noutro host, só a frase');
    assert.equal(app.apkGoogleModo(), 'app-antiga');
  });

  test('sem client id da Google, nenhum dos três mostra nada', async () => {
    for (const ponte of [undefined, { entrarComGoogle() {} }, {}]) {
      montar(ponte);
      app.authCfg = { google: null };
      app.loadSocial();
      await andar();
      assert.equal(app.document.getElementById('cwa_gbtn').innerHTML, '');
      assert.deepEqual(scriptsNoHead(), []);
    }
  });
});

describe('o toque no botão da APK nova', () => {
  test('o verificador fica no aparelho; a ponte só recebe o desafio, que é o SHA-256 dele', async () => {
    const recebidos = [];
    montar({ entrarComGoogle(d) { recebidos.push(d); } });
    await app.CW.entrarComGoogleNaApp();
    assert.equal(recebidos.length, 1);
    const p = JSON.parse(app.localStorage.getItem('gi_google_app'));
    assert.match(p.v, /^[A-Za-z0-9_-]{43}$/, '32 bytes em base64url');
    assert.ok(Math.abs(Date.now() - p.t) < 5000, 'com a hora');
    assert.equal(recebidos[0], createHash('sha256').update(p.v).digest('base64url'));
    assert.equal(recebidos[0].length, 43);
    assert.notEqual(recebidos[0], p.v, 'o verificador não sai');
    await app.CW.entrarComGoogleNaApp();
    assert.notEqual(JSON.parse(app.localStorage.getItem('gi_google_app')).v, p.v, 'cada toque, um verificador novo');
  });

  test('o desafio da app é o do servidor: o vetor do RFC 7636', async () => {
    assert.equal(await app.apkGoogleDesafio(VERIFICADOR_RFC), DESAFIO_RFC);
  });
});

describe('o regresso da app à frente (window.__appVoltou)', () => {
  /* Prepara um pedido pendente e os espiões da troca.
     Recebe: idade (opcional) — há quantos ms foi o toque; resposta — o que o
     api devolve (uma função que recebe os argumentos).
     Devolve: {chamadas, entradas, novas, v}. */
  function preparar(idade, resposta) {
    montar({ entrarComGoogle() {} });
    app.document.getElementById('cwa_gbtn').innerHTML = app.apkGoogleBotaoHtml();
    const v = VERIFICADOR_RFC;
    app.localStorage.setItem('gi_google_app', JSON.stringify({ v, t: Date.now() - (idade || 0) }));
    const chamadas = [], entradas = [], novas = [];
    app.api = (m, rota, corpo) => { chamadas.push([m, rota, corpo]); return resposta ? resposta(m, rota, corpo) : Promise.resolve({ id: 'G1', name: 'G', email: 'g@x.pt' }); };
    app.finishLogin = (u) => entradas.push(u.id);
    app.aprContaNova = (id) => novas.push(id);
    return { chamadas, entradas, novas, v };
  }
  const msg = () => app.document.getElementById('cwa_gapp_msg').textContent;
  const COD = 'c'.repeat(64);

  test('sem pedido pendente não faz nada nem diz nada', async () => {
    const { chamadas } = preparar();
    app.localStorage.removeItem('gi_google_app');
    await ctx.__appVoltou();
    await ctx.__appVoltou(COD);
    assert.equal(chamadas.length, 0);
    assert.equal(msg(), '');
  });

  test('com o pedido e sem código: diz que não chegou a acabar, e o pedido fica', async () => {
    const { chamadas } = preparar();
    await ctx.__appVoltou();
    assert.equal(chamadas.length, 0);
    assert.match(msg(), /A entrada com o Google não chegou a acabar\. Toca outra vez em «Continuar com o Google»/);
    assert.ok(app.localStorage.getItem('gi_google_app'), 'o browser ainda pode devolver o código');
  });

  test('com o código: troca o verificador e o código, e acaba no finishLogin; o pedido sai', async () => {
    const { chamadas, entradas, novas, v } = preparar();
    await ctx.__appVoltou(COD);
    assert.deepEqual(JSON.parse(JSON.stringify(chamadas)), [['POST', '/api/auth/google/app/trocar', { verificador: v, codigo: COD }]]);
    assert.deepEqual(entradas, ['G1']);
    assert.deepEqual(novas, [], 'uma conta de antes: sem boas-vindas');
    assert.equal(app.localStorage.getItem('gi_google_app'), null);
  });

  test('uma conta nova abre as boas-vindas, como o socialLogin', async () => {
    const { entradas, novas } = preparar(0, () => Promise.resolve({ id: 'N1', name: 'N', email: 'n@x.pt', novo: true }));
    await ctx.__appVoltou(COD);
    assert.deepEqual(novas, ['N1']);
    assert.deepEqual(entradas, ['N1']);
  });

  test('o servidor recusa (404): o pedido gasta-se e a frase dele fica junto do botão', async () => {
    const { entradas } = preparar(0, () => Promise.reject(Object.assign(new Error('Não há nenhuma entrada com o Google à espera. Tenta outra vez.'), { status: 404 })));
    await ctx.__appVoltou(COD);
    assert.deepEqual(entradas, []);
    assert.match(msg(), /Não há nenhuma entrada com o Google à espera/);
    assert.equal(app.localStorage.getItem('gi_google_app'), null);
  });

  test('sem rede: o pedido fica com o código, e o regresso seguinte tenta de novo com ele', async () => {
    let falha = true;
    const { chamadas, entradas } = preparar(0, () => (falha ? Promise.reject(new Error('Failed to fetch')) : Promise.resolve({ id: 'G2', name: 'G', email: 'g@x.pt' })));
    await ctx.__appVoltou(COD);
    assert.match(msg(), /Sem ligação ao servidor/);
    assert.equal(JSON.parse(app.localStorage.getItem('gi_google_app')).c, COD);
    falha = false;
    await ctx.__appVoltou();
    assert.equal(chamadas.length, 2);
    assert.equal(chamadas[1][2].codigo, COD);
    assert.deepEqual(entradas, ['G2']);
  });

  test('um pedido com mais de 10 minutos sai, sem troca nem frase; um estragado também', async () => {
    const { chamadas } = preparar(10 * 60 * 1000 + 1);
    await ctx.__appVoltou(COD);
    assert.equal(chamadas.length, 0);
    assert.equal(msg(), '');
    assert.equal(app.localStorage.getItem('gi_google_app'), null);
    app.localStorage.setItem('gi_google_app', '{"v":"curto","t":1}');
    await ctx.__appVoltou(COD);
    assert.equal(chamadas.length, 0);
    assert.equal(app.localStorage.getItem('gi_google_app'), null);
  });

  test('um código mal formado conta como nenhum', async () => {
    const { chamadas } = preparar();
    await ctx.__appVoltou('nao-e-hex');
    assert.equal(chamadas.length, 0);
    assert.match(msg(), /não chegou a acabar/);
  });
});

/* -------------------------- a página do browser ------------------------ */

/* Carrega web/entrar/google.js num contexto sem o #eg: só as peças puras
   ficam (window.EntrarGoogle), sem arrancar.
   Devolve: o EntrarGoogle. */
function pagina() {
  const janela = { document: { getElementById: () => null }, URLSearchParams, setTimeout };
  janela.window = janela;
  vm.runInNewContext(ler('web/entrar/google.js'), janela);
  return janela.EntrarGoogle;
}

describe('a página do browser (web/entrar/google.js)', () => {
  const EG = pagina();

  test('o desafio: 43 caracteres base64url, e nada mais', () => {
    assert.equal(EG.desafioValido(DESAFIO_RFC), true);
    for (const d of [null, undefined, '', 'curto', DESAFIO_RFC + '=', DESAFIO_RFC.slice(1) + '/', DESAFIO_RFC + 'x']) assert.equal(EG.desafioValido(d), false, String(d));
  });

  test('o «Voltar à app» de cada flavor: o esquema e o pacote do build.gradle', () => {
    assert.equal(EG.enderecoDeVolta('app.rendorium.com', 'f'.repeat(64)),
      'intent://google?codigo=' + 'f'.repeat(64) + '#Intent;scheme=rendorium;package=pt.gestorimobiliario.app;end');
    assert.equal(EG.enderecoDeVolta('dev.rendorium.com', 'f'.repeat(64)),
      'intent://google?codigo=' + 'f'.repeat(64) + '#Intent;scheme=rendorium-dev;package=pt.gestorimobiliario.app.dev;end');
    assert.equal(EG.appDoHost('localhost').esquema, 'rendorium', 'fora do dev, a produção');
    // os mesmos que o Gradle dá a cada flavor
    const gradle = ler('android/app/build.gradle');
    const flavors = gradle.slice(gradle.indexOf('productFlavors {'));
    const campo = (flavor, re) => (flavors.match(new RegExp('\\n\\s*' + flavor + ' \\{[^}]*' + re)) || [])[1];
    for (const [flavor, host] of [['producao', 'app.rendorium.com'], ['dev', 'dev.rendorium.com']]) {
      const a = EG.appDoHost(host);
      assert.equal(campo(flavor, "buildConfigField 'String', 'ESQUEMA_GOOGLE', '\"([^\"]+)\"'"), a.esquema, flavor + ': o esquema');
      assert.equal(campo(flavor, "manifestPlaceholders = \\[esquemaGoogle: '([^']+)'\\]"), a.esquema, flavor + ': o do manifesto');
      const sufixo = campo(flavor, "applicationIdSuffix '([^']+)'") || '';
      assert.equal('pt.gestorimobiliario.app' + sufixo, a.pacote, flavor + ': o pacote');
    }
  });

  test('a APK: o intent-filter do regresso, a ponte e o caminho da página', () => {
    const manifesto = ler('android/app/src/main/AndroidManifest.xml');
    const filtro = (manifesto.match(/<intent-filter>(?:(?!<\/intent-filter>)[\s\S])*\$\{esquemaGoogle\}[\s\S]*?<\/intent-filter>/) || [])[0];
    assert.ok(filtro, 'o intent-filter do esquema do flavor');
    assert.match(filtro, /android\.intent\.action\.VIEW/);
    assert.match(filtro, /android\.intent\.category\.BROWSABLE/, 'o browser só abre o que é BROWSABLE');
    assert.match(filtro, /android:host="google"/);
    assert.doesNotMatch(filtro, /autoVerify|https/);
    const java = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');
    assert.match(java, /@JavascriptInterface\s+public void entrarComGoogle\(final String desafio\)/, 'o método da ponte que a página procura');
    assert.match(java, /if \(!eDesafio\(desafio\)\) return;/, 'um desafio mal formado não abre nada');
    assert.match(java, /d\.matches\("\[A-Za-z0-9_-\]\{43\}"\)/);
    assert.match(java, /private static final String CAMINHO_GOOGLE = "\/entrar\/google";/);
    assert.ok(existsSync(new URL('web/entrar/google.html', RAIZ)), 'a página que a ponte abre');
    assert.match(java, /new CustomTabsIntent\.Builder\(\)/, 'num Custom Tab');
    assert.match(java, /window\.__appVoltou/, 'o gancho do regresso');
    assert.match(java, /protected void onResume\(\)\s*\{\s*super\.onResume\(\);\s*letraDoSistema\(\);[^\n]*\n\s*entregarRegresso\(\);/);
    assert.match(java, /c\.matches\("\[a-f0-9\]\{64\}"\)/, 'o código do regresso tem a forma do do servidor');
    assert.match(ler('android/app/build.gradle'), /implementation 'androidx\.browser:browser:[\d.]+'/);
    // a 24.0 trouxe a queda pelo browser; as seguintes sobem o número para instalar por cima
    const ver = ler('android/app/build.gradle').match(/versionCode (\d+)\n\s*versionName "(\d+)\.\d+"/);
    assert.ok(ver && Number(ver[1]) >= 21 && Number(ver[2]) >= 25, 'a APK nova instala por cima (a 25.0 ou mais: a escolha nativa, com esta queda)');
  });

  test('a página não escreve nada em linha nem cria sessão', () => {
    const html = ler('web/entrar/google.html');
    const js = ler('web/entrar/google.js');
    assert.doesNotMatch(html, /<script>|<style|\sstyle=|\son[a-z]+=/, 'a CSP sem unsafe-inline');
    assert.match(html, /<script src="\/entrar\/google\.js" defer><\/script>/);
    assert.match(html, /<link rel="stylesheet" href="\/estilos\.css">/);
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(js, /\/api\/auth\/google['"]|\/trocar|localStorage|document\.cookie/, 'só o gravar: nunca a sessão no browser');
    assert.match(js, /fetch\('\/api\/auth\/google\/app'/);
  });
});
