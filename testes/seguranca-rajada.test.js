// Os travões em rajada: muitos pedidos ao mesmo tempo contra a mesma chave
// passam só até ao limite, e o ticket de segurança nasce uma vez por janela,
// quando o contador passa o limite pela primeira vez. Contar e decidir são um
// passo só na base (lib/limites.js:rateLimit); com a leitura e a escrita
// separadas, uma rajada lia o mesmo número em todos os pedidos e passava toda,
// sem ticket nenhum. Contra o SQL a sério (testes/lib/bd.js).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { rateLimit } from '../worker/src/lib/limites.js';

// Recebe: env. Devolve: os tickets de segurança.
async function deSeguranca(env) {
  return (await env.DB.prepare("SELECT * FROM tickets WHERE category = 'seguranca' ORDER BY created_at, id").all()).results;
}

// Recebe: env; k — a chave. Devolve: o n do contador (ou null).
async function contador(env, k) {
  const r = await env.DB.prepare('SELECT n FROM rate_limits WHERE k = ?').bind(k).first();
  return r ? r.n : null;
}

// As linhas que a base mudou desde agora (o total_changes do SQLite).
// Recebe: env. Devolve: função sem argumentos que dá as linhas mudadas.
function mudancas(env) {
  const total = () => Number(env.DB._db.prepare('SELECT total_changes() AS n').get().n);
  const base = total();
  return () => total() - base;
}

// n chamadas ao rateLimit todas ao mesmo tempo.
// Recebe: env; k; n; limite; janela (s). Devolve: quantas passaram.
async function rajada(env, k, n, limite, janela = 900) {
  const r = await Promise.all(Array.from({ length: n }, () => rateLimit(env, k, limite, janela)));
  return r.filter(Boolean).length;
}

// Um pedido à API como o index.js o faz, com o que fica em fundo esperado.
// Recebe: env; path; corpo; headers. Devolve: {status, ...o JSON}.
async function postComFundo(env, path, corpo, headers = {}) {
  const fundo = [];
  const r = await handleApi(new Request('https://app.x.pt' + path, {
    method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(corpo),
  }), env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  let j = null;
  try { j = await r.json(); } catch (e) {}
  return Object.assign({ status: r.status }, j || {});
}

describe('uma rajada não passa por cima do travão', () => {
  test('40 ao mesmo tempo contra um limite de 10: passam 10, o contador fica em 11 e nasce 1 ticket', async () => {
    const env = ambiente();
    assert.equal(await rajada(env, 'login:198.51.100.7', 40, 10), 10);
    assert.equal(await contador(env, 'login:198.51.100.7'), 11, 'para no limite + 1');
    const ts = await deSeguranca(env);
    assert.equal(ts.length, 1);
    assert.equal(ts[0].subject, 'Limite atingido: tentativas de entrada · IP 198.51.100.7');
    assert.equal(ts[0].n, 1);
  });

  test('outra rajada na mesma janela: não passa nenhuma, não escreve nada e o ticket não soma', async () => {
    const env = ambiente();
    await rajada(env, 'auth:203.0.113.9', 20, 5);
    const mudou = mudancas(env);
    assert.equal(await rajada(env, 'auth:203.0.113.9', 50, 5), 0);
    assert.equal(mudou(), 0, 'as recusas depois da primeira não mudam linha nenhuma');
    assert.equal(await contador(env, 'auth:203.0.113.9'), 6);
    assert.equal((await deSeguranca(env))[0].n, 1);
  });

  test('a janela seguinte recomeça do zero e soma 1 ao mesmo ticket', async () => {
    const env = ambiente();
    await rajada(env, 'login:198.51.100.8', 30, 10);
    await env.DB.prepare('UPDATE rate_limits SET expires_at = 1 WHERE k = ?').bind('login:198.51.100.8').run();
    assert.equal(await rajada(env, 'login:198.51.100.8', 30, 10), 10);
    const ts = await deSeguranca(env);
    assert.deepEqual([ts.length, ts[0].n], [1, 2]);
  });

  test('as chaves de fora (rp:) também seguram em rajada, sem ticket e com o contador no limite', async () => {
    const env = ambiente();
    assert.equal(await rajada(env, 'rpa:192.0.2.9', 25, 5, 3600), 5);
    assert.equal(await contador(env, 'rpa:192.0.2.9'), 5);
    assert.equal((await deSeguranca(env)).length, 0);
  });

  test('pela API: 40 entradas erradas em paralelo do mesmo IP → 10 avaliadas, 30 recusadas, 1 ticket', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const ip = { 'CF-Connecting-IP': '198.51.100.40' };
    const rs = await Promise.all(Array.from({ length: 40 }, (_, i) =>
      postComFundo(env, '/api/auth/login', { email: A.email, password: 'Errada#' + i }, ip)));
    const por = {};
    for (const r of rs) por[r.status] = (por[r.status] || 0) + 1;
    assert.deepEqual(por, { 401: 10, 429: 30 });
    const ts = await deSeguranca(env);
    assert.deepEqual(ts.map((t) => t.subject), ['Limite atingido: tentativas de entrada · IP 198.51.100.40']);
  });
});
