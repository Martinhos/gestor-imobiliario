// O back office abre os pedidos em produção (KAN-186, ticket de QA 44a04bb8):
// abrir um pedido pede ao mesmo tempo o detalhe e as respostas-tipo
// (GET /api/equipa/modelos, equipa-api.js), e o Lab do back office estava no
// mesmo caminho e era encaminhado antes delas (index.js), com 404 «Rota
// desconhecida» fora do dev — nenhum pedido abria. O Lab passou a
// /api/equipa/lab/modelos (rotas/modelos.js:LAB_DA_EQUIPA). Corre o worker
// inteiro (index.js), com a sessão de equipa no KV, em produção e no dev.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { COOKIE } from '../worker/src/equipa.js';
import { ambiente, novaConta } from './lib/api.js';

/* Um pedido ao worker inteiro, com o cookie da equipa.
   Recebe: env; origem; caminho; cookie.
   Devolve: a promessa de {status, j}. */
async function pedirComEquipa(env, origem, caminho, cookie) {
  const fundo = [];
  const r = await worker.fetch(new Request(origem + caminho, { headers: { Cookie: cookie } }), env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  return { status: r.status, j };
}

/* A sessão de equipa do master no KV (como o /equipa/entrar a deixa), já
   verificada agora: o getEquipa não pergunta ao Discord.
   Recebe: env.
   Devolve: a promessa do cookie. */
async function sessaoDoMaster(env) {
  const t = 'e'.repeat(64);
  await env.SESSIONS.put('equipa:' + t, JSON.stringify({ discordId: 'm1', nome: 'Mestre', papel: 'master', papeis: ['master'], desde: Date.now(), verificadoEm: Date.now() }));
  return COOKIE + '=' + t;
}

/* Um pedido de uma pessoa, aceite, como os três da Marina. */
async function umPedido(env) {
  const uid = await novaConta(env, { nome: 'Marina' });
  const id = crypto.randomUUID();
  await env.DB.prepare(`INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at)
    VALUES (?, ?, 'problema', 'Bloquear zoom do tlm', 'Bloquear', 'em_resolucao', 'user', ?, ?)`).bind(id, uid, Date.now(), Date.now()).run();
  return id;
}

for (const [nome, extra, origem] of [['em produção', { ENV_NAME: undefined }, 'https://app.rendorium.com'], ['no dev', { ENV_NAME: 'dev' }, 'https://dev.rendorium.com']]) {
  describe('o back office ' + nome, () => {
    test('as respostas-tipo e o detalhe de um pedido respondem: o pedido abre', async () => {
      const env = ambiente(extra);
      const cookie = await sessaoDoMaster(env);
      const id = await umPedido(env);
      const m = await pedirComEquipa(env, origem, '/api/equipa/modelos', cookie);
      assert.equal(m.status, 200, 'GET /api/equipa/modelos: ' + JSON.stringify(m.j));
      assert.ok(Array.isArray(m.j.modelos), 'são as respostas-tipo ({modelos})');
      assert.ok(!('base' in m.j) && !('cenarios' in m.j), 'e não a lista do Lab');
      const d = await pedirComEquipa(env, origem, '/api/equipa/pedidos/' + id, cookie);
      assert.equal(d.status, 200, 'o detalhe do pedido: ' + JSON.stringify(d.j));
      assert.equal(d.j.pedido.id, id);
    });
  });
}

describe('o Lab do back office tem o seu caminho', () => {
  test('em produção, /api/equipa/lab/modelos é 404; no dev responde', async () => {
    const prod = ambiente({ ENV_NAME: undefined });
    const p = await pedirComEquipa(prod, 'https://app.rendorium.com', '/api/equipa/lab/modelos', await sessaoDoMaster(prod));
    assert.equal(p.status, 404);
    const dev = ambiente({ ENV_NAME: 'dev' });
    const d = await pedirComEquipa(dev, 'https://dev.rendorium.com', '/api/equipa/lab/modelos', await sessaoDoMaster(dev));
    assert.notEqual(d.status, 404, 'no dev o Lab responde: ' + JSON.stringify(d.j));
  });
});
