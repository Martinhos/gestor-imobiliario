// O repor pela ligação do email confirma o email: quem a abriu provou que
// o recebe. Contra o SQL a sério (testes/lib/bd.js).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHash } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp } from './lib/api.js';

// Uma ligação de repor por usar, escrita na base (o token só existe no email).
// Recebe: env; id — a conta; t — o token (64 hexadecimais).
// Devolve: a promessa do run.
const ligacao = (env, id, t) => env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
  .bind(createHash('sha256').update(t).digest('hex'), id, Date.now(), Date.now() + 3600000).run();

// Recebe: env; t; password. Devolve: {status, ...}.
const confirmar = (env, t, password) => resp(pedir(env, null, '/api/auth/repor/confirmar', 'POST', { t, password }));

// Uma conta por confirmar, criada há 8 dias.
// Recebe: env. Devolve: a conta, com a sessão.
async function porConfirmarHa8Dias(env) {
  const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
  await env.DB.prepare('UPDATE users SET created_at = ?, email_verified_at = NULL WHERE id = ?').bind(Date.now() - 8 * 86400000, A.id).run();
  return A;
}

describe('o repor pela ligação do email confirma o email', () => {
  test('a conta por confirmar há 8 dias repõe, fica confirmada e entra sem portão', async () => {
    const env = ambiente();
    const A = await porConfirmarHa8Dias(env);
    assert.equal((await resp(pedir(env, A, '/api/state'))).erro, 'email_por_confirmar');
    const t = 'ab'.repeat(32);
    await ligacao(env, A.id, t);
    assert.equal((await confirmar(env, t, 'Nova#20261')).status, 200);
    const u = await env.DB.prepare('SELECT email_verified_at FROM users WHERE id = ?').bind(A.id).first();
    assert.ok(u.email_verified_at > 0);
    const e = await resp(pedir(env, null, '/api/auth/login', 'POST', { email: A.email, password: 'Nova#20261' }, { 'X-Rendorium-Token': '1' }));
    assert.equal(e.status, 200);
    assert.equal((await resp(pedir(env, { token: e.token }, '/api/state'))).status, 200);
  });

  test('uma conta já confirmada guarda a data de antes', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    await env.DB.prepare('UPDATE users SET email_verified_at = 12345 WHERE id = ?').bind(A.id).run();
    const t = 'cd'.repeat(32);
    await ligacao(env, A.id, t);
    assert.equal((await confirmar(env, t, 'Nova#20261')).status, 200);
    assert.equal((await env.DB.prepare('SELECT email_verified_at FROM users WHERE id = ?').bind(A.id).first()).email_verified_at, 12345);
  });

  test('uma ligação gasta ou falsa não confirma nada', async () => {
    const env = ambiente();
    const A = await porConfirmarHa8Dias(env);
    assert.equal((await confirmar(env, 'ef'.repeat(32), 'Nova#20261')).status, 410);
    assert.equal((await env.DB.prepare('SELECT email_verified_at FROM users WHERE id = ?').bind(A.id).first()).email_verified_at, null);
  });
});
