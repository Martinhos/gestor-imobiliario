// O que a app diz quando a rede ou o servidor falham, e o que se toca em
// qualquer ecrã: as frases do api() (cloud/nucleo.js) e do 500 do worker
// (worker/src/index.js). A app carrega-se inteira, com o fetch trocado por um
// que responde o que cada teste manda; o worker corre com a base que rebenta.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';
import { carregarTudo, repor } from './arnes.js';
import { ambiente, conta } from './lib/api.js';

const app = carregarTudo();
afterEach(() => repor(app));

/* Uma resposta de fetch. Recebe: status; corpo — um objeto (JSON), ou um texto
   que não é JSON (a página de erro da Cloudflare). Devolve: o que o fetch resolve. */
function resposta(status, corpo) {
  const t = typeof corpo === 'string' ? corpo : JSON.stringify(corpo === undefined ? {} : corpo);
  return { ok: status >= 200 && status < 300, status, headers: { get: () => null },
    json: async () => JSON.parse(t), text: async () => t };
}

/* A mensagem com que o api() rejeita um pedido.
   Recebe: responde — o fetch; sessao — verdadeiro com alguém dentro da app.
   Devolve: {msg, status}. */
async function erroDoApi(responde, sessao = true) {
  app.CW.user = sessao ? { id: 'EU', name: 'Eu', email: 'eu@x.pt' } : null;
  app.fetch = responde;
  try { await app.api('POST', '/api/connections', {}); } catch (e) { return { msg: e.message, status: e.status }; }
  return assert.fail('o pedido devia falhar');
}

describe('KAN-403: sem rede ou com o servidor em baixo, a frase é nossa e diz o que fazer', () => {
  const semRede = 'Sem ligação ao servidor. Tenta daqui a pouco.';
  const HTML = '<html><body>502 Bad Gateway</body></html>';

  test('sem rede, no Chrome e no Safari, a mensagem é em português e continua sem .status', async () => {
    for (const doBrowser of ['Failed to fetch', 'Load failed']) {
      const r = await erroDoApi(() => Promise.reject(new TypeError(doBrowser)));
      assert.deepEqual(r, { msg: semRede, status: undefined });
    }
  });

  test('uma página de erro sem JSON não mostra o número; o .status fica para quem decide por ele', async () => {
    const r = await erroDoApi(async () => resposta(502, HTML));
    assert.equal(r.msg, 'O servidor não está a responder. Tenta daqui a pouco. Se continuar, conta-nos em «Ajuda e sugestões».');
    assert.equal(r.status, 502);
  });

  test('no ecrã de entrada não se manda para uma Ajuda a que não se chega', async () => {
    assert.equal((await erroDoApi(async () => resposta(503, HTML), false)).msg, 'O servidor não está a responder. Tenta daqui a pouco.');
  });

  test('a frase do servidor, quando a há, continua a passar tal e qual', async () => {
    const r = await erroDoApi(async () => resposta(409, { error: 'Já estão ligados.' }));
    assert.deepEqual(r, { msg: 'Já estão ligados.', status: 409 });
  });

  test('sem resposta a tempo também diz o que fazer', async () => {
    await assert.rejects(app.comTempoLimite(new Promise(() => {}), 1, null, 'GET /x'),
      (e) => e.message === 'O servidor não respondeu a tempo. Tenta daqui a pouco.' && e.semResposta === true);
  });

  test('o 500 do worker diz o que fazer, e só aponta a Ajuda a quem já está dentro', async () => {
    const env = ambiente({ ENV_NAME: undefined }), eu = await conta(env, 'Ana');
    env.DB = { prepare() { throw new Error('a base caiu'); }, batch() { throw new Error('a base caiu'); } };
    const falha = async (caminho) => {
      const r = await worker.fetch(new Request('https://app.x.pt' + caminho, { method: 'POST', body: '{"email":"a@x.pt","password":"x"}',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + eu.token } }), env, { waitUntil(p) { Promise.resolve(p).catch(() => {}); } });
      return { status: r.status, erro: (await r.json()).error };
    };
    assert.deepEqual(await falha('/api/sync'), { status: 500, erro: 'O servidor teve um problema. Tenta daqui a pouco. Se continuar, conta-nos em «Ajuda e sugestões».' });
    assert.deepEqual(await falha('/api/auth/login'), { status: 500, erro: 'O servidor teve um problema. Tenta daqui a pouco.' });
  });
});
