// A sessão renova-se com o uso (KAN-590): quem usa a app não volta a entrar
// de 30 em 30 dias, e quem não a abre durante 30 dias tem de entrar outra vez.
// Renova-se só no GET /api/state, uma vez por semana, no KV, no cookie e nos
// avisos do telemóvel. Sair, mudar a palavra-passe e terminar as outras
// sessões continuam a fechá-la logo.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir } from './lib/api.js';
import worker from '../worker/src/index.js';
import { getSessionUser, renovarSessao, SESSION_TTL, RENOVAR_APOS } from '../worker/src/auth.js';

const DIA = 86400 * 1000;
const FID = 'cAAAAAAAAAAAAAAAAAAAAA';
const chave = (q) => 'sess:' + q.token;
const cookieDe = (q) => ({ Cookie: 'gi_session=' + q.token });

/* Envelhece a sessão: como se tivesse sido criada (ou renovada) há tantos dias.
   Recebe: env; q — a conta; dias; extra (opcional) — mais metadados. */
async function comIdade(env, q, dias, extra) {
  const valor = await env.SESSIONS.get(chave(q));
  await env.SESSIONS.put(chave(q), valor,
    { expirationTtl: SESSION_TTL - dias * 86400, metadata: Object.assign({ u: q.id, e: 0, t: Date.now() - dias * DIA }, extra) });
}

/* A chave da sessão, como o KV a lista: {expiration, metadata}, ou undefined se já saiu. */
const noKv = async (env, q) => (await env.SESSIONS.list({ prefix: chave(q) })).keys[0];
// um pedido com a sessão no cookie, como o browser e a APK o fazem
const comCookie = (env, q, path, method, corpo, mais) => pedir(env, null, path, method, corpo, Object.assign(cookieDe(q), mais));
const diasQueFaltam = (k) => (k.expiration * 1000 - Date.now()) / DIA;

describe('KAN-590: a sessão renova-se com o uso', () => {
  test('uma sessão com mais de uma semana volta a ter 30 dias, no KV e no cookie', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29, { a: 'Chrome · Android' });
    assert.ok(diasQueFaltam(await noKv(env, q)) < 1.1, 'faltava um dia');
    const r = await comCookie(env, q, '/api/state');
    assert.equal(r.status, 200);
    assert.deepEqual(r.headers.getSetCookie(), [`gi_session=${q.token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL}`]);
    const k = await noKv(env, q);
    assert.ok(diasQueFaltam(k) > 29.9, 'e voltou aos 30');
    assert.equal(k.metadata.a, 'Chrome · Android', 'o browser da sessão continua lá');
    assert.ok(Date.now() - k.metadata.t > 28 * DIA, 'a hora do login também');
    assert.ok(Date.now() - k.metadata.r < 60000);
    assert.equal((await getSessionUser(env, new Request('https://app.x.pt/api/me', { headers: cookieDe(q) }))).id, q.id);
  });

  test('um ano a abrir a app de dez em dez dias nunca obriga a entrar; 30 dias parada, sim', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    const inicio = Date.now();
    const pedido = new Request('https://app.x.pt/api/state', { headers: cookieDe(q) });
    let fim = inicio + SESSION_TTL * 1000;
    for (let d = 10; d <= 365; d += 10) {
      const t = inicio + d * DIA;
      assert.ok(t < fim, 'ao dia ' + d + ' a sessão ainda vale');
      const me = await getSessionUser(env, pedido);
      if (await renovarSessao(env, pedido, me, t)) fim = t + SESSION_TTL * 1000;
    }
    assert.ok(fim > inicio + 365 * DIA);
    assert.equal((await noKv(env, q)).metadata.r, inicio + 360 * DIA);
    assert.ok(RENOVAR_APOS < SESSION_TTL * 1000 / 2, 'renova-se muito antes de acabar');
  });

  test('uma sessão renovada há menos de uma semana não escreve nada', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29, { r: Date.now() - 6 * DIA });
    let escritas = 0;
    const put = env.SESSIONS.put;
    env.SESSIONS.put = function (...a) { if (String(a[0]).startsWith('sess:')) escritas++; return put.apply(this, a); };
    const r = await comCookie(env, q, '/api/state');
    assert.equal(r.status, 200);
    assert.deepEqual(r.headers.getSetCookie(), []);
    assert.equal(escritas, 0);
  });

  test('o estado que não mudou (304) também a renova', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    const selo = (await comCookie(env, q, '/api/state')).headers.get('ETag');
    await comIdade(env, q, 20);
    const r = await comCookie(env, q, '/api/state', 'GET', undefined, { 'If-None-Match': selo });
    assert.equal(r.status, 304);
    assert.equal(r.headers.getSetCookie().length, 1);
  });

  test('o cookie chega a quem pede pelo worker inteiro', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    const r = await worker.fetch(new Request('https://app.rendorium.com/api/state', { headers: cookieDe(q) }), Object.assign(env, { ENV_NAME: undefined }), { waitUntil() {} });
    assert.equal(r.status, 200);
    assert.match(r.headers.getSetCookie().join('\n'), new RegExp('^gi_session=' + q.token + '; .*HttpOnly; Secure'));
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
  });

  test('uma sessão antiga, sem metadados, renova-se e ganha-os', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await env.SESSIONS.put(chave(q), JSON.stringify({ userId: q.id, epoch: 0 }), { expirationTtl: 86400 });
    assert.equal((await comCookie(env, q, '/api/state')).headers.getSetCookie().length, 1);
    const k = await noKv(env, q);
    assert.ok(diasQueFaltam(k) > 29.9);
    assert.deepEqual([k.metadata.u, k.metadata.e, k.metadata.t], [q.id, 0, undefined], 'não se inventa a hora do login');
  });
});

describe('KAN-590: o que continua a fechar a sessão', () => {
  test('sair com uma sessão por renovar apaga-a, e nada a volta a escrever', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29);
    const r = await comCookie(env, q, '/api/auth/logout', 'POST', {});
    assert.equal(r.status, 200);
    assert.equal(await noKv(env, q), undefined);
    assert.equal((await comCookie(env, q, '/api/state')).status, 401);
    assert.equal(await noKv(env, q), undefined);
  });

  test('só o estado renova: os outros pedidos deixam o prazo como estava', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29);
    for (const [path, method, corpo] of [['/api/me'], ['/api/tickets'], ['/api/sync', 'POST', { ops: [] }]]) {
      assert.deepEqual((await comCookie(env, q, path, method, corpo)).headers.getSetCookie(), [], path);
    }
    assert.ok(diasQueFaltam(await noKv(env, q)) < 1.1);
  });

  test('uma sessão revogada não volta a valer por se pedir o estado', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    await env.DB.prepare('UPDATE users SET sess_epoch = 1 WHERE id = ?').bind(q.id).run();
    const r = await comCookie(env, q, '/api/state');
    assert.equal(r.status, 401);
    assert.deepEqual(r.headers.getSetCookie(), []);
    assert.ok(diasQueFaltam(await noKv(env, q)) < 11, 'nem o prazo muda');
  });

  test('revogada entre a leitura e a escrita: a renovação não a ressuscita', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    const pedido = new Request('https://app.x.pt/api/state', { headers: cookieDe(q) });
    const me = await getSessionUser(env, pedido);
    await env.DB.prepare('UPDATE users SET sess_epoch = 1 WHERE id = ?').bind(q.id).run();
    await renovarSessao(env, pedido, me);
    assert.equal(await getSessionUser(env, pedido), null);
  });

  test('a vista só de leitura da equipa não renova nada', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    const pedido = new Request('https://app.x.pt/api/state', { headers: cookieDe(q) });
    const me = await getSessionUser(env, pedido);
    assert.equal(await renovarSessao(env, pedido, Object.assign({}, me, { leitura: { vistaId: 'v1' } })), null);
    assert.equal((await noKv(env, q)).metadata.r, undefined);
  });
});

describe('KAN-590: quando alguma coisa falha, e o telemóvel', () => {
  test('o KV a recusar a escrita não deita a pessoa fora', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    env.SESSIONS.put = async () => { throw new Error('KV PUT failed: 429'); };
    const r = await comCookie(env, q, '/api/state');
    assert.equal(r.status, 200);
    assert.deepEqual(r.headers.getSetCookie(), [], 'o cookie não promete um prazo que o KV não tem');
  });

  test('um Bearer sem cookie renova no KV e não recebe cookie', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    assert.deepEqual((await pedir(env, q, '/api/state')).headers.getSetCookie(), []);
    assert.ok(diasQueFaltam(await noKv(env, q)) > 29.9);
  });

  test('os avisos do telemóvel acompanham a sessão, antes e depois de ela se renovar', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29);
    const regista = () => comCookie(env, q, '/api/push/aparelho', 'POST', { fid: FID, ambiente: 'dev' });
    const fimDoAparelho = async () => ((await env.DB.prepare('SELECT sessao_ate FROM push_aparelhos WHERE fid = ?').bind(FID).first()).sessao_ate - Date.now()) / DIA;
    assert.equal((await regista()).status, 200);
    assert.ok(await fimDoAparelho() < 1.1);
    await comCookie(env, q, '/api/state');
    assert.ok(await fimDoAparelho() > 29.9, 'a renovação leva o aparelho com ela');
    assert.equal((await regista()).status, 200);
    assert.ok(await fimDoAparelho() > 29.9, 'e voltar a registá-lo não o encurta');
  });

  test('sem a tabela dos avisos, a sessão renova-se na mesma', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    await env.DB.prepare('DROP TABLE push_aparelhos').run();
    assert.equal((await comCookie(env, q, '/api/state')).headers.getSetCookie().length, 1);
  });
});
