// Recusar os termos apaga a conta, e por isso pede o mesmo que o «Apagar a
// minha conta» das Definições: escrever APAGAR e, numa conta com
// palavra-passe, a palavra-passe. E só se recusa o que há para recusar:
// com os termos em vigor já aceites, a recusa não apaga nada. Quem tiver a
// sessão de outra pessoa por instantes já não lhe apaga a conta por aqui.
// Contra o SQL a sério (testes/lib/bd.js).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp } from './lib/api.js';

// Uma conta com palavra-passe que aceitou uma versão antiga dos termos.
// Recebe: env; extra (opcional) — {pass: '' para uma conta só Google, email}.
// Devolve: a conta, com a sessão.
async function comTermosVelhos(env, extra = {}) {
  const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
  if (extra.pass === '') await env.DB.prepare("UPDATE users SET pass_hash = '', pass_salt = '', google_sub = 'g' WHERE id = ?").bind(A.id).run();
  if (extra.email) await env.DB.prepare('UPDATE users SET email = ? WHERE id = ?').bind(extra.email, A.id).run();
  await env.DB.prepare("UPDATE users SET terms_version = '2020-01-01' WHERE id = ?").bind(A.id).run();
  return A;
}

// Recebe: env; quem; corpo. Devolve: {status, ...o JSON}.
const recusar = (env, quem, corpo) => resp(pedir(env, quem, '/api/me/terms', 'POST', Object.assign({ accept: false, confirm: 'APAGAR' }, corpo)));

// Recebe: env; id. Devolve: se a conta continua viva.
async function viva(env, id) {
  const u = await env.DB.prepare('SELECT deleted_at FROM users WHERE id = ?').bind(id).first();
  return !!u && u.deleted_at == null;
}

describe('recusar os termos pede a palavra-passe', () => {
  test('o ataque do cartão: sem palavra-passe não apaga; vazia diz «Escreve a tua palavra-passe.»', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    const r = await recusar(env, A, {});
    assert.deepEqual(r, { status: 400, error: 'Escreve a tua palavra-passe.' });
    assert.equal((await recusar(env, A, { password: '   ' })).error, 'Escreve a tua palavra-passe.');
    assert.equal(await viva(env, A.id), true);
  });

  test('errada: 403 (não 401, que a app lê como sessão caída), e não apaga', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    const r = await recusar(env, A, { password: 'Errada#2026' });
    assert.deepEqual(r, { status: 403, error: 'A palavra-passe está errada.' });
    assert.equal(await viva(env, A.id), true);
    assert.equal((await resp(pedir(env, A, '/api/me'))).status, 200, 'a sessão continua');
  });

  test('certa: apaga a conta e fecha a sessão', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    const r = await recusar(env, A, { password: 'Certa#2026' });
    assert.deepEqual([r.status, r.deleted], [200, true]);
    assert.equal(await viva(env, A.id), false);
    assert.equal((await resp(pedir(env, A, '/api/me'))).status, 401);
  });

  test('uma conta só Google e uma conta de teste não têm palavra-passe a pedir', async () => {
    const env = ambiente();
    const G = await comTermosVelhos(env, { pass: '' });
    assert.equal((await resp(pedir(env, G, '/api/me'))).temPalavraPasse, false);
    assert.equal((await recusar(env, G, {})).status, 200);
    assert.equal(await viva(env, G.id), false);
    const T = await comTermosVelhos(env, { email: 'ana@teste.rendorium.com' });
    assert.equal((await resp(pedir(env, T, '/api/me'))).temPalavraPasse, false);
    assert.equal((await recusar(env, T, {})).status, 200);
  });

  test('o /api/me diz se a conta tem palavra-passe', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    assert.equal((await resp(pedir(env, A, '/api/me'))).temPalavraPasse, true);
  });

  test('as tentativas erradas contam no travão da palavra-passe (10 em 15 min)', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    for (let i = 0; i < 10; i++) assert.equal((await recusar(env, A, { password: 'Errada#' + i })).status, 403);
    assert.equal((await recusar(env, A, { password: 'Certa#2026' })).status, 429);
    assert.equal(await viva(env, A.id), true);
  });
});

describe('só se recusa o que há para recusar', () => {
  test('com os termos em vigor aceites: 400, e nada se apaga, nem com a palavra-passe certa', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const r = await recusar(env, A, { password: 'Certa#2026' });
    assert.equal(r.status, 400);
    assert.equal(r.error, 'Já aceitaste os termos em vigor. Para apagar a conta, usa Definições › Apagar a minha conta.');
    assert.equal(await viva(env, A.id), true);
  });

  test('sem APAGAR continua a pedir APAGAR; aceitar continua igual', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    assert.equal((await recusar(env, A, { confirm: 'apaga', password: 'Certa#2026' })).error, 'Escreve APAGAR para confirmar que queres apagar a conta.');
    const ok = await resp(pedir(env, A, '/api/me/terms', 'POST', { accept: true }));
    assert.equal(ok.status, 200);
    assert.equal(await viva(env, A.id), true);
  });
});
