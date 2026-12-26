// O repor da palavra-passe não serve para encher a caixa de ninguém: no
// máximo REPOR_POR_CONTA emails por hora para a mesma conta, venham os
// pedidos de onde vierem, e REPOR_POR_DIA em todas as contas juntas. Passado
// um limite, a resposta é a mesma «Se esse email tiver conta…» e não sai
// nada. O envio corre depois da resposta (ctx.waitUntil): a resposta e o
// tempo dela são os mesmos com conta, sem conta e com o limite atingido.
// Contra o SQL a sério (testes/lib/bd.js).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { REPOR_POR_CONTA, REPOR_POR_DIA } from '../worker/src/rotas/auth.js';

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

let emails = [];
// O Resend de faz-de-conta: cada email fica em emails.
// Recebe: nada. Devolve: nada.
function armarCorreio() {
  emails = [];
  globalThis.fetch = async (url, opts) => {
    if (!String(url).startsWith('https://api.resend.com/')) throw new Error('fora do Resend: ' + url);
    emails.push(JSON.parse(opts.body));
    return new Response('{"id":"x"}', { status: 200 });
  };
}

let ips = 0;
// O POST /api/auth/repor de um IP novo, com o que fica em fundo esperado.
// Recebe: env; email; ip (opcional). Devolve: {status, json}.
async function repor(env, email, ip) {
  const fundo = [];
  const r = await handleApi(new Request('https://app.x.pt/api/auth/repor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip || '10.6.' + (Math.floor(++ips / 250) % 250) + '.' + (ips % 250) },
    body: JSON.stringify({ email }),
  }), env, { waitUntil(p) { fundo.push(p); } });
  const json = await r.json();
  await Promise.all(fundo);
  return { status: r.status, json };
}

// Recebe: env; id. Devolve: quantas ligações há para a conta.
async function ligacoes(env, id) {
  return (await env.DB.prepare('SELECT COUNT(*) AS n FROM password_resets WHERE user_id = ?').bind(id).first()).n;
}

const SEMPRE = { ok: true, msg: 'Se esse email tiver conta, recebes lá uma ligação para repor a palavra-passe.' };

describe('o travão do repor por conta', () => {
  test('30 pedidos de 30 IPs para o mesmo email: saem 3 emails, e todas as respostas são iguais', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    armarCorreio();
    const A = await conta(env, 'Ana');
    assert.equal(REPOR_POR_CONTA, 3);
    const rs = [];
    for (let i = 0; i < 30; i++) rs.push(await repor(env, A.email));
    assert.ok(rs.every((r) => r.status === 200 && JSON.stringify(r.json) === JSON.stringify(SEMPRE)));
    assert.equal(emails.length, 3);
    assert.equal(await ligacoes(env, A.id), 3);
    const ts = (await env.DB.prepare("SELECT subject, user_id FROM tickets WHERE category = 'seguranca'").all()).results.map((x) => ({ ...x }));
    assert.deepEqual(ts, [{ subject: 'Limite atingido: emails de repor a palavra-passe · conta ' + A.id, user_id: A.id }]);
  });

  test('em rajada, do mesmo IP: o travão por IP deixa 5, o da conta 3', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    armarCorreio();
    const A = await conta(env, 'Ana');
    const rs = await Promise.all(Array.from({ length: 30 }, () => repor(env, A.email, '10.5.5.5')));
    const por = {};
    for (const r of rs) por[r.status] = (por[r.status] || 0) + 1;
    assert.deepEqual(por, { 200: 5, 429: 25 });
    assert.equal(emails.length, 3);
    assert.equal(await ligacoes(env, A.id), 3);
  });

  test('passada a hora, volta a poder', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    armarCorreio();
    const A = await conta(env, 'Ana');
    for (let i = 0; i < 5; i++) await repor(env, A.email);
    assert.equal(emails.length, 3);
    await env.DB.prepare('UPDATE rate_limits SET expires_at = 1 WHERE k = ?').bind('reporc:' + A.id).run();
    await repor(env, A.email);
    assert.equal(emails.length, 4);
  });
});

describe('o teto do dia, em todas as contas', () => {
  test('REPOR_POR_DIA emails num dia; o seguinte não sai, responde igual e abre um ticket', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    armarCorreio();
    assert.equal(REPOR_POR_DIA, 50);
    const contas = [];
    for (let i = 0; i <= REPOR_POR_DIA; i++) contas.push(await conta(env, 'P' + i));
    for (const p of contas.slice(0, REPOR_POR_DIA)) assert.deepEqual((await repor(env, p.email)).json, SEMPRE);
    assert.equal(emails.length, REPOR_POR_DIA);
    const ultima = contas[REPOR_POR_DIA];
    assert.deepEqual(await repor(env, ultima.email), { status: 200, json: SEMPRE });
    assert.equal(emails.length, REPOR_POR_DIA, 'o teto do dia segura');
    assert.equal(await ligacoes(env, ultima.id), 0);
    const ts = (await env.DB.prepare("SELECT subject, user_id FROM tickets WHERE category = 'seguranca'").all()).results.map((x) => ({ ...x }));
    assert.deepEqual(ts, [{ subject: 'Limite atingido: emails de repor a palavra-passe, todas as contas', user_id: 'SISTEMA' }]);
  });

  test('um pedido travado pela conta não gasta o teto do dia', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    armarCorreio();
    const A = await conta(env, 'Ana');
    for (let i = 0; i < 10; i++) await repor(env, A.email);
    const g = await env.DB.prepare("SELECT n FROM rate_limits WHERE k = 'reporg:'").first();
    assert.equal(g.n, 3);
  });
});
