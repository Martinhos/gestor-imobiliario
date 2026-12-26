// A foto da conta Google (KAN-565: «Se a conta vier do google, utiliza essa
// foto»; a decisão de 2026-12-25: «Automática»), contra o SQL a sério
// (testes/lib/bd.js) e com a Google de faz-de-conta no fetch. Entra numa conta
// nova e numa antiga sem foto, muda quando muda na Google, não passa por cima
// da que a pessoa adicionou nem volta depois de removida, e não escreve nada
// quando é a mesma. O pedido só sai para https nos lh<n>.googleusercontent.com, sem
// seguir redirecionamentos, com tempo e tamanho limitados e o tipo conferido
// pelos bytes. Uma falha dela nunca falha nem atrasa a entrada, e o registo
// não leva o endereço nem o nome. O caminho da app Android pelo browser (as
// duas rotas da migração 0036) também a traz.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHash, generateKeyPairSync, sign as assinarNode } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, novaConta, pedir, estado, resp } from './lib/api.js';
import { entrarPelaGoogle } from '../worker/src/rotas/auth.js';
import { enderecoDaGoogle, fotoDaGoogle, guardarFoto, MAX_FOTO, ESPERA_DA_GOOGLE } from '../worker/src/lib/foto.js';

/* ------------------------------ armações ------------------------------- */

const FOTO = 'https://lh3.googleusercontent.com/a/ACg8ocK-segredo=s96-c';
const JPEG = [0xFF, 0xD8, 0xFF, 0xE0];
// Recebe: cor (1) — o enchimento; n (80) — os bytes. Devolve: os bytes de um JPEG de faz-de-conta.
const jpeg = (cor = 1, n = 80) => { const b = new Uint8Array(n).fill(cor); b.set(JPEG); return b; };

const fetchDeAntes = globalThis.fetch, erroDeAntes = console.error;
let pedidos = [], registo = [];
beforeEach(() => { pedidos = []; registo = []; console.error = (...a) => { registo.push(a.join(' ')); }; });
afterEach(() => { globalThis.fetch = fetchDeAntes; console.error = erroDeAntes; });

/* A Google de faz-de-conta: aponta cada pedido e responde com o que se der.
   Recebe: fazer — (url, opções) → Response (ou promessa, ou lança).
   Devolve: nada. */
const google = (fazer) => { globalThis.fetch = async (u, o) => { pedidos.push({ url: String(u), o: o || {} }); return fazer(String(u), o || {}); }; };
const daFoto = (cor) => google(() => new Response(jpeg(cor), { headers: { 'Content-Type': 'text/html' } }));

/* Uma entrada pela Google com o token já verificado, à espera do que corre
   depois da resposta.
   Recebe: env; payload — {sub, email, name, picture}.
   Devolve: a promessa de {status, ...o corpo}. */
async function entrar(env, payload) {
  const fundo = [];
  const r = await entrarPelaGoogle({ env, request: new Request('https://app.x.pt/api/auth/google', { method: 'POST' }),
    ctx: { waitUntil(p) { fundo.push(p); } } }, payload);
  const corpo = await r.json();
  await Promise.all(fundo);
  return Object.assign({ status: r.status }, corpo);
}
const TOKEN = { sub: 'g-1', email: 'gui@x.pt', name: 'Gui Silva', picture: FOTO };
// Recebe: env; id. Devolve: a promessa da linha {foto_versao, foto_origem}, em objeto simples.
const linha = async (env, id) => ({ ...(await env.DB.prepare('SELECT foto_versao, foto_origem FROM users WHERE id = ?').bind(id).first()) });

/* ---------------------------- quando entra ------------------------------ */

describe('a foto da Google entra sozinha', () => {
  test('numa conta nova; a pessoa vê-a, e o endereço da Google nunca chega à app', async () => {
    const env = ambiente();
    daFoto(1);
    const r = await entrar(env, TOKEN);
    assert.deepEqual([r.status, r.novo], [200, true]);
    const l = await linha(env, r.id);
    assert.equal(l.foto_origem, 'google');
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + r.id + '/' + l.foto_versao]);
    assert.deepEqual(env.FILES.m.get('perfil/' + r.id + '/' + l.foto_versao), jpeg(1));
    assert.equal(pedidos.length, 1);
    assert.equal(pedidos[0].url, 'https://lh3.googleusercontent.com/a/ACg8ocK-segredo=s256-c', 'pede a de 256 px');
    assert.equal(pedidos[0].o.redirect, 'manual');
    const { createSession } = await import('../worker/src/auth.js');
    const st = await estado(env, { token: await createSession(env, r.id, 0) });
    assert.deepEqual(st.fotos, { [r.id]: l.foto_versao });
    assert.doesNotMatch(JSON.stringify([r, st]), /googleusercontent|ACg8ocK/);
  });

  test('numa conta antiga sem foto, achada pelo email', async () => {
    const env = ambiente();
    const id = await novaConta(env, { email: 'gui@x.pt' });
    daFoto(1);
    assert.equal((await entrar(env, TOKEN)).id, id);
    assert.equal((await linha(env, id)).foto_origem, 'google');
  });

  test('a mesma foto na entrada seguinte não escreve nada; outra troca-a', async () => {
    const env = ambiente();
    daFoto(1);
    const { id } = await entrar(env, TOKEN);
    const antes = await linha(env, id);
    let escritas = 0;
    const put = env.FILES.put;
    env.FILES.put = (...a) => { escritas++; return put(...a); };
    await entrar(env, TOKEN);
    assert.deepEqual([escritas, await linha(env, id)], [0, antes]);
    daFoto(2);
    await entrar(env, TOKEN);
    const depois = await linha(env, id);
    assert.notEqual(depois.foto_versao, antes.foto_versao);
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + id + '/' + depois.foto_versao], 'e a velha saiu');
  });

  test('não passa por cima da que a pessoa adicionou nem da que removeu, e nem vai buscá-la', async () => {
    for (const origem of ['propria', 'removida']) {
      const env = ambiente();
      const id = await novaConta(env, { email: 'gui@x.pt' });
      const versao = origem === 'propria' ? 'c'.repeat(32) : null;
      await env.DB.prepare('UPDATE users SET foto_versao = ?, foto_origem = ?, email_verified_at = 1 WHERE id = ?').bind(versao, origem, id).run();
      daFoto(1);
      assert.equal((await entrar(env, TOKEN)).status, 200);
      assert.deepEqual(await linha(env, id), { foto_versao: versao, foto_origem: origem });
      assert.equal(pedidos.length, 0, origem + ': nenhum pedido à Google');
    }
  });

  test('se a pessoa adiciona a dela enquanto a da Google desce, ganha a dela', async () => {
    const env = ambiente();
    const id = await novaConta(env, { email: 'gui@x.pt' });
    google(async () => {
      await env.DB.prepare("UPDATE users SET foto_versao = ?, foto_origem = 'propria' WHERE id = ?").bind('d'.repeat(32), id).run();
      return new Response(jpeg(1));
    });
    await entrar(env, TOKEN);
    assert.deepEqual(await linha(env, id), { foto_versao: 'd'.repeat(32), foto_origem: 'propria' });
    assert.equal(env.FILES.m.size, 0, 'a que desceu não ficou no R2');
  });

  test('uma conta apagada a meio não fica com foto', async () => {
    const env = ambiente();
    const id = await novaConta(env, { email: 'gui@x.pt' });
    google(async () => { await env.DB.prepare('UPDATE users SET deleted_at = 1 WHERE id = ?').bind(id).run(); return new Response(jpeg(1)); });
    await fotoDaGoogle(env, id, FOTO);
    assert.equal(env.FILES.m.size, 0);
  });

  test('uma conta suspensa não entra, e não se vai buscar nada', async () => {
    const env = ambiente();
    const id = await novaConta(env, { email: 'gui@x.pt' });
    await env.DB.prepare('UPDATE users SET suspended_at = 1 WHERE id = ?').bind(id).run();
    daFoto(1);
    assert.equal((await entrar(env, TOKEN)).status, 403);
    assert.equal(pedidos.length, 0);
  });

  test('quem partilha com ela só a vê depois de os Termos estarem aceites', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    daFoto(1);
    const { id } = await entrar(env, TOKEN);
    await env.DB.prepare("INSERT INTO connections (id, requester_id, target_id, status, created_at) VALUES ('C1', ?, ?, 'accepted', 1)").bind(ana.id, id).run();
    assert.deepEqual((await estado(env, ana)).fotos, {}, 'a conta nova ainda não os aceitou');
    await env.DB.prepare("UPDATE users SET terms_version = '2026-12-26' WHERE id = ?").bind(id).run();
    assert.deepEqual(Object.keys((await estado(env, ana)).fotos), [id]);
  });
});

describe('uma conta que outra pessoa criou com este email, sem o confirmar', () => {
  test('a foto que lá estava sai, e entra logo a da Google', async () => {
    const env = ambiente();
    const { id } = await conta(env, 'Gui', { email: 'gui@x.pt' });
    await env.DB.prepare('UPDATE users SET email = ?, email_verified_at = NULL WHERE id = ?').bind('gui@x.pt', id).run();
    const dela = await guardarFoto(env, id, jpeg(9), 'image/jpeg', 'propria');
    daFoto(1);
    const r = await entrar(env, TOKEN);
    assert.deepEqual([r.status, r.id], [200, id]);
    const l = await linha(env, id);
    assert.equal(l.foto_origem, 'google');
    assert.notEqual(l.foto_versao, dela);
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + id + '/' + l.foto_versao], 'a de quem a criou já não está no R2');
  });

  test('numa conta já confirmada, a foto que a pessoa escolheu fica', async () => {
    const env = ambiente();
    const { id } = await conta(env, 'Gui');
    await env.DB.prepare('UPDATE users SET email = ?, email_verified_at = 1 WHERE id = ?').bind('gui@x.pt', id).run();
    const minha = await guardarFoto(env, id, jpeg(9), 'image/jpeg', 'propria');
    daFoto(1);
    assert.equal((await entrar(env, TOKEN)).id, id);
    assert.deepEqual(await linha(env, id), { foto_versao: minha, foto_origem: 'propria' });
  });
});

/* ------------------------- o que não se vai buscar ---------------------- */

describe('o endereço', () => {
  test('só https, sem porta nem credenciais, e só os servidores de fotos (lh3.googleusercontent.com e irmãos)', () => {
    for (const mau of [
      undefined, null, '', 7, {}, 'xpto', 'http://lh3.googleusercontent.com/a', 'https://lh3.googleusercontent.com:8443/a',
      'https://eu:ela@lh3.googleusercontent.com/a', 'https://googleusercontent.com/a', 'https://evilgoogleusercontent.com/a',
      'https://lh3.googleusercontent.com.evil.pt/a', 'https://evil.pt/lh3.googleusercontent.com', 'https://127.0.0.1/a',
      'https://10.20.30.40.bc.googleusercontent.com/a', 'https://translate.googleusercontent.com/a', 'https://a.lh3.googleusercontent.com/a',
      'https://evil.pt#.googleusercontent.com', 'data:image/png;base64,AA', 'https://lh3.googleusercontent.com/' + 'a'.repeat(1000),
    ]) assert.equal(enderecoDaGoogle(mau), null, String(mau).slice(0, 60));
    assert.equal(enderecoDaGoogle('https://lh3.googleusercontent.com/a/x=s96-c'), 'https://lh3.googleusercontent.com/a/x=s256-c');
    assert.equal(enderecoDaGoogle('https://lh3.googleusercontent.com/a/x'), 'https://lh3.googleusercontent.com/a/x', 'sem o tamanho, fica como veio');
  });

  test('um endereço de outro sítio não gera pedido nenhum, e a entrada passa', async () => {
    const env = ambiente();
    daFoto(1);
    const r = await entrar(env, Object.assign({}, TOKEN, { picture: 'https://evil.pt/a.jpg' }));
    assert.equal(r.status, 200);
    assert.deepEqual([pedidos.length, await linha(env, r.id)], [0, { foto_versao: null, foto_origem: null }]);
  });
});

describe('uma falha da foto nunca falha a entrada, nem deixa rasto da pessoa', () => {
  const FALHAS = {
    'um redirecionamento': () => new Response(null, { status: 302, headers: { Location: 'https://evil.pt/a.jpg' } }),
    'um 404': () => new Response('não', { status: 404 }),
    'um tipo falso (HTML que se diz JPEG)': () => new Response('<script>1</script>', { headers: { 'Content-Type': 'image/jpeg' } }),
    'um ficheiro grande de mais': () => new Response(jpeg(1, MAX_FOTO + 1)),
    'a rede em baixo': () => { throw new TypeError('fetch failed ' + FOTO); },
  };
  for (const [nome, fazer] of Object.entries(FALHAS)) {
    test(nome, async () => {
      const env = ambiente();
      google(fazer);
      const r = await entrar(env, TOKEN);
      assert.equal(r.status, 200);
      assert.deepEqual(await linha(env, r.id), { foto_versao: null, foto_origem: null });
      assert.equal(env.FILES.m.size, 0);
      assert.equal(pedidos.length, 1, 'um pedido só: o redirecionamento não se segue');
      assert.equal(registo.length, 1, 'fica um motivo no registo');
      assert.doesNotMatch(registo.join('\n'), /googleusercontent|ACg8ocK|https?:|Gui|gui@/);
    });
  }

  test('o R2 em baixo: a linha não aponta para uma foto que não existe', async () => {
    const env = ambiente();
    env.FILES.put = async () => { throw new Error('R2 em baixo ' + FOTO); };
    daFoto(1);
    const r = await entrar(env, TOKEN);
    assert.equal(r.status, 200);
    assert.deepEqual(await linha(env, r.id), { foto_versao: null, foto_origem: null });
    assert.doesNotMatch(registo.join('\n'), /googleusercontent/);
  });

  test('a Google sem responder: desiste ao fim do tempo, e a resposta da entrada não esperou', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const env = ambiente();
    google((u, o) => new Promise((ok, falha) => { o.signal.addEventListener('abort', () => falha(new Error('abortado'))); }));
    const fundo = [];
    const r = await entrarPelaGoogle({ env, request: new Request('https://app.x.pt/'), ctx: { waitUntil(p) { fundo.push(p); } } }, TOKEN);
    assert.equal(r.status, 200, 'a resposta saiu com a foto ainda a descer');
    while (!pedidos.length) await new Promise((x) => setImmediate(x));
    t.mock.timers.tick(ESPERA_DA_GOOGLE);
    await Promise.all(fundo);
    assert.deepEqual(registo, ['foto da Google: demorou de mais']);
  });
});

/* ----------------------- a app Android, pelo browser -------------------- */

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'kf', alg: 'RS256', use: 'sig' });

/* Um ID token da Google assinado com a chave deste ficheiro.
   Recebe: picture — a que leva. Devolve: o token. */
function idToken(picture) {
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64u({ alg: 'RS256', kid: 'kf', typ: 'JWT' });
  const corpo = b64u({ iss: 'https://accounts.google.com', aud: 'cid', exp: agora + 600, iat: agora, sub: 'g-9', email: 'apk@x.pt', email_verified: true, name: 'Apk', picture });
  return cab + '.' + corpo + '.' + assinarNode('sha256', Buffer.from(cab + '.' + corpo), privateKey).toString('base64url');
}

test('na app Android, pelo browser, a foto atravessa a troca; um endereço de fora nem se grava', async () => {
  for (const [picture, gravada] of [[FOTO, 'https://lh3.googleusercontent.com/a/ACg8ocK-segredo=s256-c'], ['https://evil.pt/a.jpg', null]]) {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    google((u) => (u.includes('/oauth2/') ? new Response(JSON.stringify({ keys: [jwk] })) : new Response(jpeg(1))));
    const v = Buffer.from(webcrypto.getRandomValues(new Uint8Array(32))).toString('base64url');
    const d = createHash('sha256').update(v).digest('base64url');
    const ida = await resp(pedir(env, null, '/api/auth/google/app', 'POST', { desafio: d, credential: idToken(picture) }));
    assert.equal(ida.status, 200, JSON.stringify(ida));
    assert.doesNotMatch(JSON.stringify(ida), /googleusercontent/, 'a página não o recebe de volta');
    assert.equal((await env.DB.prepare('SELECT picture FROM google_app_entradas').first()).picture, gravada);
    const volta = await resp(pedir(env, null, '/api/auth/google/app/trocar', 'POST', { verificador: v, codigo: ida.codigo }));
    assert.equal(volta.status, 200, JSON.stringify(volta));
    for (let i = 0; i < 200 && gravada && !env.FILES.m.size; i++) await new Promise((x) => setImmediate(x));
    assert.equal((await linha(env, volta.id)).foto_origem, gravada ? 'google' : null);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM google_app_entradas').first()).n, 0, 'a linha saiu com a troca');
  }
});
