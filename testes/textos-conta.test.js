// O que lê quem entra, cria conta, recebe um email ou aceita os Termos: as
// recusas da entrada dizem o que fazer e a quem escrever, os emails dizem
// porque chegaram e o que fazer com eles (no texto e no HTML), e os ecrãs da
// conta não deixam ninguém a meio. As contas do servidor correm contra o SQL
// a sério (testes/lib/bd.js), e o fetch do Google e o do Resend são falsos.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, generateKeyPairSync, sign as assinarNode } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir } from './lib/api.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import {
  REMETENTES, cartaConfirmarEmail, cartaReporPassword, cartaRecuperarEquipa, cartaEmailMudou, cartaTermos,
} from '../worker/src/lib/correio.js';

const EMAIL_DO_SUPORTE = REMETENTES.suporte.responderA;
const PASS = 'Certa#2026';
const fetchDeAntes = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeAntes; });

/* O que se lê num email em HTML: sem etiquetas, com as entidades desfeitas e
   os espaços juntos.
   Recebe: html — o email.
   Devolve: o texto visível. */
const visivel = (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<title>[\s\S]*?<\/title>/, '')
  .replace(/<br>/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

// Recebe: c — a carta ({html, texto}). Devolve: as duas versões, já em texto.
const versoes = (c) => [c.texto, visivel(c.html)];

// cada pedido sem sessão vem de um IP novo: o limite por IP não se mete
let ips = 0;

/* Um POST sem sessão às rotas da entrada, fora de produção.
   Recebe: env; rota; corpo.
   Devolve: a promessa de {status, ...o JSON}. */
async function entrada(env, rota, corpo) {
  const r = await pedir(env, null, rota, 'POST', corpo, { 'CF-Connecting-IP': '10.12.' + (++ips % 250) + '.' + ips, 'X-Rendorium-Token': '1' });
  let j = null;
  try { j = await r.json(); } catch (e) {}
  return Object.assign({ status: r.status }, j || {});
}

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'kt', alg: 'RS256', use: 'sig' });

/* Um ID token do Google assinado com a chave deste ficheiro, e o fetch das
   chaves públicas a responder com ela.
   Recebe: extra — o que troca no conteúdo ({sub, email, aud, exp…}).
   Devolve: o token (texto). */
function tokenDoGoogle(extra) {
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  const corpo = Object.assign({ iss: 'https://accounts.google.com', aud: 'cid', exp: agora + 600, iat: agora, sub: 'g-1', email: 'g@exemplo.pt', email_verified: true, name: 'G' }, extra);
  const t = b64u({ alg: 'RS256', kid: 'kt', typ: 'JWT' }) + '.' + b64u(corpo);
  return t + '.' + assinarNode('sha256', Buffer.from(t), privateKey).toString('base64url');
}

describe('KAN-400: as recusas que só o suporte resolve dizem a quem escrever', () => {
  const SUSPENSA = 'Esta conta está suspensa. Para saberes porquê e o que podes fazer, escreve para ' + EMAIL_DO_SUPORTE + '.';

  test('com as contas todas ocupadas, o registo diz o que fazer; com lugar, cria a conta', async () => {
    const env = ambiente({ MAX_USERS: '1' });
    const nova = (email) => entrada(env, '/api/auth/register', { email, password: PASS, terms: TERMS_VERSION });
    assert.equal((await nova('a@exemplo.pt')).status, 201);
    const r = await nova('b@exemplo.pt');
    assert.equal(r.status, 503);
    assert.equal(r.error, 'O Rendorium chegou ao limite de contas que pode ter por agora. Tenta daqui a uns dias, ou escreve para ' + EMAIL_DO_SUPORTE + ' a pedir uma conta.');
  });

  test('a conta suspensa diz a quem escrever, só a quem prova ser o dono', async () => {
    const env = ambiente({ GOOGLE_CLIENT_ID: 'cid' });
    const A = await conta(env, 'Ana', { pass: PASS });
    await env.DB.prepare('UPDATE users SET suspended_at = 1 WHERE id = ?').bind(A.id).run();
    const certa = await entrada(env, '/api/auth/login', { email: A.email, password: PASS });
    assert.equal(certa.status, 403);
    assert.equal(certa.error, SUSPENSA);
    // quem só adivinha o email lê o mesmo que leria com um email sem conta
    const errada = await entrada(env, '/api/auth/login', { email: A.email, password: 'Errada#2026' });
    const semConta = await entrada(env, '/api/auth/login', { email: 'ninguem@exemplo.pt', password: 'Errada#2026' });
    assert.deepEqual(errada, semConta);
    assert.equal(errada.error, 'Email ou palavra-passe errados.');
    // e pelo Google, que também prova quem é
    const google = await entrada(env, '/api/auth/google', { credential: tokenDoGoogle({ email: A.email }) });
    assert.equal(google.status, 403);
    assert.equal(google.error, SUSPENSA);
  });
});

describe('KAN-394: cada email da conta diz o que fazer a quem não o pediu', () => {
  const URL_ = 'https://app.rendorium.com/?x=abc';

  test('o de confirmar manda responder, porque a conta já existe; nunca manda ignorar', () => {
    for (const t of versoes(cartaConfirmarEmail(URL_))) {
      assert.ok(t.includes('Se não foste tu a criar esta conta, responde a este email e apagamo-la.'), t);
      assert.doesNotMatch(t, /ignora/);
    }
    for (const t of versoes(cartaConfirmarEmail(URL_, true))) {
      assert.ok(t.includes('Se não pediste esta mudança, responde a este email. A equipa revê a mudança e fala contigo.'), t);
      assert.doesNotMatch(t, /criar esta conta|ignora/);
    }
    // a resposta tem de chegar a alguém
    assert.equal(REMETENTES.maquina.responderA, EMAIL_DO_SUPORTE);
  });

  test('os de repor e de recuperar dizem uma vez só que se pode ignorar, e o que fica na mesma', () => {
    for (const t of versoes(cartaReporPassword(URL_))) {
      assert.ok(t.includes('Se não pediste isto, ignora este email: a palavra-passe fica como está.'), t);
      assert.equal(t.match(/ignora/g).length, 1);
    }
    for (const t of versoes(cartaRecuperarEquipa(URL_))) assert.equal(t.match(/ignora/g).length, 1);
  });

  test('nenhum email leva a frase genérica, nem um rodapé vazio', () => {
    for (const c of [cartaConfirmarEmail(URL_), cartaReporPassword(URL_), cartaRecuperarEquipa(URL_), cartaEmailMudou('b@exemplo.pt'), cartaTermos({})]) {
      for (const t of versoes(c)) assert.doesNotMatch(t, /sem o teu clique|Se não foste tu, ignora —|undefined/);
      assert.match(c.html, /<td class="rd-rodape"[^>]*>[^<]+<\/td>/);
    }
  });
});
