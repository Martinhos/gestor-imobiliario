// A sessão renova-se com o uso (KAN-590): quem usa a app não volta a entrar
// de 30 em 30 dias, e quem não a abre durante 30 dias tem de entrar outra vez.
// Renova-se só no GET /api/state, uma vez por dia no máximo, no KV e nos avisos
// do telemóvel; o cookie dura 400 dias e só volta a ir perto do fim. Sair, mudar a palavra-passe e terminar as outras
// sessões continuam a fechá-la logo, e um pedido que já ia a caminho não a
// volta a abrir (a tabela sessoes_fechadas).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir } from './lib/api.js';
import worker from '../worker/src/index.js';
import { getSessionUser, renovarSessao, destroySession, podarSessoesFechadas, SESSION_TTL, RENOVAR_APOS, COOKIE_TTL } from '../worker/src/auth.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { podarAparelhos } from '../worker/src/lib/push.js';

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
  test('uma sessão com mais de um dia volta a ter o prazo inteiro, e a de antes troca o cookie de 30 dias pelo de 400', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29, { a: 'Chrome · Android' });
    assert.ok(diasQueFaltam(await noKv(env, q)) < 2.1, 'faltavam dois dias');
    const r = await comCookie(env, q, '/api/state');
    assert.equal(r.status, 200);
    assert.deepEqual(r.headers.getSetCookie(), [`gi_session=${q.token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_TTL}`]);
    assert.equal(COOKIE_TTL, 400 * 86400);
    const k = await noKv(env, q);
    assert.ok(diasQueFaltam(k) > 30.9, 'e voltou aos 31');
    assert.equal(k.metadata.a, 'Chrome · Android', 'o browser da sessão continua lá');
    assert.ok(Date.now() - k.metadata.t > 28 * DIA, 'a hora do login também');
    assert.ok(Date.now() - k.metadata.r < 60000);
    assert.equal((await getSessionUser(env, new Request('https://app.x.pt/api/me', { headers: cookieDe(q) }))).id, q.id);
  });

  test('três anos a abrir a app de dez em dez dias nunca obrigam a entrar, e o cookie vai três vezes', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    const inicio = Date.now();
    const pedido = new Request('https://app.x.pt/api/state', { headers: cookieDe(q) });
    let doCookie = inicio + COOKIE_TTL * 1000, foram = 0;
    for (let d = 10; d <= 1095; d += 10) {
      const t = inicio + d * DIA;
      assert.ok(t < doCookie, 'ao dia ' + d + ' o browser ainda tem o cookie');
      const me = await getSessionUser(env, pedido);
      if (await renovarSessao(env, pedido, me, t)) { doCookie = t + COOKIE_TTL * 1000; foram++; }
      assert.equal((await noKv(env, q)).metadata.r, t, 'ao dia ' + d + ' a sessão renovou-se');
    }
    assert.equal(foram, 3);
  });

  test('o estado que chega atrasado não traz o cookie antigo por cima do de uma entrada nova', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana', { pass: 'Forte#2026x' });
    await comIdade(env, q, 10, { c: Date.now() - 10 * DIA });
    const r = await comCookie(env, q, '/api/state');
    assert.ok(Date.now() - (await noKv(env, q)).metadata.r < 60000, 'renovou-se');
    assert.deepEqual(r.headers.getSetCookie(), [], 'e a resposta não mexe no cookie');
  });

  test('quem está no ecrã de confirmar o email também renova a sessão', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await env.DB.prepare('UPDATE users SET email_verified_at = NULL, created_at = ? WHERE id = ?').bind(Date.now() - 20 * DIA, q.id).run();
    await comIdade(env, q, 20);
    assert.equal((await comCookie(env, q, '/api/state')).status, 403);
    assert.ok(diasQueFaltam(await noKv(env, q)) > 30.9);
  });

  test('quem abre a app um instante antes de ela se renovar fica na mesma com 30 dias', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    const quase = (RENOVAR_APOS - 60000) / DIA;
    await comIdade(env, q, quase);
    assert.deepEqual((await comCookie(env, q, '/api/state')).headers.getSetCookie(), [], 'ainda não era altura de renovar');
    assert.ok(diasQueFaltam(await noKv(env, q)) >= 30, 'os 30 dias prometidos contam desta abertura');
  });

  test('uma sessão renovada há menos de um dia não escreve nada', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29, { r: Date.now() - RENOVAR_APOS + 60000 });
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

  test('sair enquanto o estado vai a caminho: a renovação chega depois e a sessão não volta', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 10);
    const put = env.SESSIONS.put.bind(env.SESSIONS);
    let solta, chegou;
    const espera = new Promise((r) => { solta = r; }), la = new Promise((r) => { chegou = r; });
    env.SESSIONS.put = async (...a) => { chegou(); await espera; return put(...a); };
    const aCaminho = comCookie(env, q, '/api/state');
    await la;
    assert.equal((await comCookie(env, q, '/api/auth/logout', 'POST', {})).status, 200);
    solta();
    await aCaminho;
    assert.ok(await noKv(env, q), 'a renovação voltou a escrevê-la no KV');
    assert.equal((await comCookie(env, q, '/api/me')).status, 401, 'e mesmo assim já não vale');
  });

  test('o KV atrasado de outra região não reabre uma sessão de que se saiu', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 10);
    const antiga = await env.SESSIONS.getWithMetadata(chave(q));
    await comCookie(env, q, '/api/auth/logout', 'POST', {});
    env.SESSIONS.getWithMetadata = async () => antiga;
    assert.equal((await comCookie(env, q, '/api/state')).status, 401);
    assert.equal(await noKv(env, q), undefined, 'nem se volta a escrever');
  });

  test('o KV em baixo a ler: sair fecha na mesma, e fecha as duas quando o aparelho traz duas', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana'), b = await conta(env, 'Bruno');
    const get = env.SESSIONS.get.bind(env.SESSIONS);
    env.SESSIONS.get = async () => { throw new Error('KV GET failed: 500'); };
    assert.equal((await comCookie(env, q, '/api/auth/logout', 'POST', {}, { Authorization: 'Bearer ' + b.token })).status, 200);
    env.SESSIONS.get = get;
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM sessoes_fechadas').first()).n, 2);
    for (const x of [q, b]) assert.equal((await comCookie(env, x, '/api/me')).status, 401);
  });

  test('os telemóveis de sessões que já não valem saem no cron, e os outros ficam', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana'), b = await conta(env, 'Bruno');
    const por = (fid, uid, epoch, ate) => env.DB.prepare(`INSERT INTO push_aparelhos (fid, user_id, plataforma, ambiente, sessao_hash, sess_epoch, sessao_ate, visto_at)
      VALUES (?, ?, 'android', 'dev', ?, ?, ?, 1)`).bind(fid, uid, 'h' + fid, epoch, ate).run();
    const depois = Date.now() + 10 * DIA;
    await por('bom', q.id, 0, depois); await por('acabou', q.id, 0, 5); await por('outra-epoca', b.id, 3, depois);
    assert.equal(await podarAparelhos(env), 2);
    assert.deepEqual((await env.DB.prepare('SELECT fid FROM push_aparelhos').all()).results.map((l) => l.fid), ['bom']);
  });

  test('o KV a recusar o apagar: a saída vale na mesma; sem KV nem base, diz que falhou', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    env.SESSIONS.delete = async () => { throw new Error('KV DELETE failed: 429'); };
    assert.equal((await comCookie(env, q, '/api/auth/logout', 'POST', {})).status, 200);
    assert.equal((await comCookie(env, q, '/api/me')).status, 401);
    const r = await conta(env, 'Rui');
    await assert.rejects(destroySession(Object.assign({}, env, { DB: { prepare() { throw new Error('D1 em baixo'); } } }), r.token), /429/);
  });

  test('sair com um token inventado não escreve na base', async () => {
    const env = ambiente();
    for (const t of ['a'.repeat(64), 'b'.repeat(64)]) await comCookie(env, { token: t }, '/api/auth/logout', 'POST', {});
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM sessoes_fechadas').first()).n, 0);
  });

  test('as sessões fechadas saem da base quando já não podem estar no KV', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await destroySession(env, q.token);
    const l = await env.DB.prepare('SELECT * FROM sessoes_fechadas').first();
    assert.ok(!JSON.stringify(l).includes(q.token), 'guarda-se o resumo, nunca o token');
    assert.equal(await podarSessoesFechadas(env, Date.now() + SESSION_TTL * 1000), 0, 'enquanto o KV a pode ter, fica');
    assert.equal(await podarSessoesFechadas(env, l.ate + 1), 1);
  });

  test('apagar a conta: a sessão que fica no KV já não serve', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await purgeAccount(env, q.id);
    assert.equal((await comCookie(env, q, '/api/me')).status, 401);
  });

  test('só o estado renova: os outros pedidos deixam o prazo como estava', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 29);
    for (const [path, method, corpo] of [['/api/me'], ['/api/tickets'], ['/api/sync', 'POST', { ops: [] }]]) {
      assert.deepEqual((await comCookie(env, q, path, method, corpo)).headers.getSetCookie(), [], path);
    }
    assert.ok(diasQueFaltam(await noKv(env, q)) < 2.1);
  });

  test('uma sessão revogada não volta a valer por se pedir o estado', async () => {
    const env = ambiente();
    const q = await conta(env, 'Ana');
    await comIdade(env, q, 20);
    await env.DB.prepare('UPDATE users SET sess_epoch = 1 WHERE id = ?').bind(q.id).run();
    const r = await comCookie(env, q, '/api/state');
    assert.equal(r.status, 401);
    assert.deepEqual(r.headers.getSetCookie(), []);
    assert.ok(diasQueFaltam(await noKv(env, q)) < 12, 'nem o prazo muda');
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
    assert.ok(await fimDoAparelho() < 2.1);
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
