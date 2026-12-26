// A ligação do /test abre uma vez só (KAN-376): a segunda abertura da mesma
// ligação não cria sessão nem passe; com a porta do dev fechada é o 404 seco
// das outras recusas, e com ela aberta uma página a dizer que já foi usada.
// O 302 vai para «/» só com o cookie: o token da sessão nunca vai no
// endereço (a marca dos dados de exemplo vai à parte, sem ele). Uma
// ligação assinada, com os campos à vista, já não vale. Duas ligações pedidas no mesmo instante
// são ligações diferentes, e a pré-visualização de uma ligação não a gasta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHmac } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { rotaTeste, ligacaoTeste } from '../worker/src/teste.js';
import { ambiente } from './lib/api.js';
import { mexerNoCodigo } from './lib/ligacao-teste.js';

const CHAVE = 'chave-das-ligacoes';
const ORIGEM = 'https://dev.rendorium.com';

/* O dev: a porta aberta por omissão (como o percurso com ENV_NAME dev), ou
   fechada com { PORTA_DEV: 'fechada' }.
   Recebe: extra (opcional) — o que se troca.
   Devolve: o env. */
const dev = (extra) => ambiente(Object.assign({ ENV_NAME: 'dev', TESTE_CHAVE: CHAVE }, extra || {}));

/* Abre a ligação pela rota, como um browser (sem cookies).
   Recebe: env; lig — o URL da ligação; cabecalhos (opcional).
   Devolve: a promessa da Response. */
const abrir = (env, lig, cabecalhos) => rotaTeste({ env, url: new URL(lig), request: new Request(lig, { headers: cabecalhos || {} }) });

/* Um pedido ao worker inteiro, como chega da Cloudflare.
   Recebe: env; lig — o URL da ligação.
   Devolve: a promessa da Response. */
async function pedirAoWorker(env, lig) {
  const u = new URL(lig);
  const fundo = [];
  const r = await worker.fetch(new Request(ORIGEM + u.pathname + u.search), env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

// Recebe: r — a Response. Devolve: os Set-Cookie, um por linha.
const cookiesDe = (r) => (typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [r.headers.get('Set-Cookie') || '']).filter(Boolean);
// Recebe: env. Devolve: a promessa de quantas sessões há no KV.
const sessoes = async (env) => (await env.SESSIONS.list({ prefix: 'sess:' })).keys.length;

describe('a ligação do /test serve uma vez', () => {
  test('a segunda abertura da mesma ligação não entra: nem sessão, nem cookie, nem conta nova', async () => {
    const env = dev();
    const lig = await ligacaoTeste(env, ORIGEM, false, false, 'alice');
    const primeira = await abrir(env, lig);
    assert.equal(primeira.status, 302);
    assert.equal(await sessoes(env), 1);
    for (const vez of [2, 3]) {
      const outra = await abrir(env, lig);
      assert.notEqual(outra.status, 302, vez + '.ª abertura');
      assert.equal(outra.status, 410, 'a porta aberta: a página de que já foi usada');
      assert.match(await outra.text(), /já foi usada/);
      assert.deepEqual(cookiesDe(outra), [], 'sem cookie de sessão nem passe');
    }
    assert.equal(await sessoes(env), 1, 'só a da primeira abertura');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n, 1);
  });

  test('com a porta do dev fechada, a ligação já usada é o 404 seco, sem passe', async () => {
    const env = dev({ PORTA_DEV: 'fechada' });
    const lig = await ligacaoTeste(env, ORIGEM, false, false, 'alice');
    const primeira = await pedirAoWorker(env, lig);
    assert.equal(primeira.status, 302);
    assert.equal(cookiesDe(primeira).length, 2, 'a sessão e o passe');
    const segunda = await pedirAoWorker(env, lig);
    assert.equal(segunda.status, 404);
    assert.equal(await segunda.text(), 'Não encontrado');
    assert.deepEqual(cookiesDe(segunda), [], 'nem sessão nem passe');
  });

  test('a marca de usada vive no KV o tempo que a ligação ainda valia, e guarda-se o hash, não o código', async () => {
    const env = dev();
    const lig = await ligacaoTeste(env, ORIGEM, false);
    await abrir(env, lig);
    const codigo = new URL(lig).searchParams.get('c');
    const marcas = (await env.SESSIONS.list({ prefix: 'teste:usada:' })).keys;
    assert.equal(marcas.length, 1);
    assert.ok(!marcas[0].name.includes(codigo), 'a chave não leva o código');
    assert.match(marcas[0].name, /^teste:usada:[a-f0-9]{64}$/);
    const falta = marcas[0].expiration - Math.floor(Date.now() / 1000);
    assert.ok(falta >= 60 && falta <= 10 * 60 + 1, 'até ao fim da validade (' + falta + ' s)');
  });

  test('duas ligações pedidas no mesmo instante são diferentes, e cada uma abre uma vez', async () => {
    const env = dev();
    const [a, b] = await Promise.all([ligacaoTeste(env, ORIGEM, false, false, 'alice'), ligacaoTeste(env, ORIGEM, false, false, 'alice')]);
    assert.notEqual(a, b);
    assert.equal((await abrir(env, a)).status, 302);
    assert.equal((await abrir(env, b)).status, 302);
  });

  test('a pré-visualização não gasta a ligação; uma ligação estragada também não', async () => {
    const env = dev();
    const lig = await ligacaoTeste(env, ORIGEM, false);
    assert.equal((await abrir(env, lig, { 'User-Agent': 'Mozilla/5.0 (compatible; Discordbot/2.0)' })).status, 200);
    assert.equal((await abrir(env, mexerNoCodigo(lig))).status, 403);
    assert.equal((await abrir(env, lig)).status, 302, 'a pessoa ainda entra');
  });
});

describe('o token da sessão nunca vai no endereço', () => {
  test('o 302 vai para «/» com a marca da entrada, e o token só no cookie', async () => {
    const env = dev();
    const r = await abrir(env, await ligacaoTeste(env, ORIGEM, false));
    assert.equal(r.headers.get('Location'), '/?entrou=1');
    const m = /gi_session=([a-f0-9]{64})/.exec(cookiesDe(r).join('\n'));
    assert.ok(m, 'a sessão vai no cookie');
    assert.ok(!r.headers.get('Location').includes(m[1]), 'e não no endereço');
    assert.equal(r.headers.get('Referrer-Policy'), 'no-referrer');
  });

  test('a conta nova com dados de exemplo leva a marca do exemplo, sem token', async () => {
    const env = dev();
    const r = await abrir(env, await ligacaoTeste(env, ORIGEM, true, true, 'alice'));
    assert.equal(r.headers.get('Location'), '/?entrou=1&exemplo=1');
  });
});

describe('uma ligação assinada já não vale (KAN-540)', () => {
  test('uma ligação assinada só sobre exp:dados é recusada, e não cria nada', async () => {
    const env = dev();
    const exp = String(Date.now() + 300000);
    const sig = createHmac('sha256', 'teste:' + CHAVE).update(exp + ':0').digest('hex');
    const r = await abrir(env, ORIGEM + '/t/entrar?exp=' + exp + '&dados=0&sig=' + sig);
    assert.equal(r.status, 400);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n, 0);
  });

  test('uma ligação assinada com todos os campos, e uma assinatura boa, é inválida; a cifrada entra', async () => {
    const env = dev();
    const exp = String(Date.now() + 300000);
    const sig = createHmac('sha256', 'teste:' + CHAVE).update(exp + ':0:0:aud:0:').digest('hex');
    const lig = ORIGEM + '/t/entrar?exp=' + exp + '&dados=0&m=0&l=0&q=aud&sig=' + sig;
    assert.equal((await abrir(env, lig)).status, 400, 'o formato que saiu');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n, 0, 'e não criou nada');
    assert.equal((await abrir(env, await ligacaoTeste(env, ORIGEM, false, false, 'aud'))).status, 302, 'controlo: a cifrada entra');
  });
});
