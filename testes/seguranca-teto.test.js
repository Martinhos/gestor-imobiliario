// O teto de espaço de cada conta (files.js:TETO_POR_CONTA) aguenta envios em
// paralelo: o espaço reserva-se na mesma instrução que grava a linha do
// anexo, e por isso dez envios ao mesmo tempo com espaço para três deixam
// entrar três, como um a um. Se o R2 falhar, a reserva larga-se: a linha
// nova sai, e a de um anexo que já existia volta a ser a de antes. Contra o
// SQL a sério (testes/lib/bd.js).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, resp } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { TETO_POR_CONTA } from '../worker/src/files.js';

const MB = 1024 * 1024;

/* Um envio de um anexo (PUT /api/files/:id), sem casa.
   Recebe: env; quem — a conta; id; bytes — o tamanho do corpo.
   Devolve: a promessa da Response. */
const enviar = (env, quem, id, bytes) => handleApi(new Request('https://app.x.pt/api/files/' + id, {
  method: 'PUT', body: new Uint8Array(bytes).fill(65),
  headers: { Authorization: 'Bearer ' + quem.token, 'X-Ficheiro-Tipo': 'application/pdf', 'X-Ficheiro-Nome': id + '.pdf' },
}), env, { waitUntil() {} });

/* Quanto a conta ocupa, pela soma dos anexos dela.
   Recebe: env; quem — a conta.
   Devolve: a promessa dos bytes. */
const ocupa = async (env, quem) => (await env.DB.prepare('SELECT COALESCE(SUM(size), 0) AS n FROM files WHERE owner_id = ?')
  .bind(quem.id).first()).n;

/* Uma conta com o espaço quase cheio: uma linha de enchimento que deixa
   `livres` bytes até ao teto (só a linha: o teto só lê a soma).
   Recebe: livres — os bytes que sobram.
   Devolve: {env, A}. */
async function quaseCheia(livres) {
  const env = ambiente();
  const A = await conta(env, 'Conta cheia');
  await env.DB.prepare(
    "INSERT INTO files (id, owner_id, house_id, name, type, size, created_at) VALUES ('enchimento', ?, NULL, 'e.pdf', 'application/pdf', ?, 1)"
  ).bind(A.id, TETO_POR_CONTA - livres).run();
  return { env, A };
}

describe('o teto de cada conta', () => {
  test('dez envios em paralelo com espaço para três: entram três, e a conta fica dentro do teto', async () => {
    const { env, A } = await quaseCheia(3 * MB);
    const estados = await Promise.all(Array.from({ length: 10 }, (_, i) => enviar(env, A, 'par' + i, MB).then((r) => r.status)));
    assert.equal(estados.filter((s) => s === 200).length, 3, JSON.stringify(estados));
    assert.equal(estados.filter((s) => s === 413).length, 7, JSON.stringify(estados));
    assert.ok(await ocupa(env, A) <= TETO_POR_CONTA, 'a conta não passa o teto');
    assert.equal(await ocupa(env, A), TETO_POR_CONTA);
    const ids = (await env.DB.prepare("SELECT id FROM files WHERE id LIKE 'par%'").all()).results.map((r) => r.id);
    for (const id of ids) assert.ok(await env.FILES.head(id), id + ' tem objeto no R2');
    assert.equal(ids.length, 3, 'só as linhas que entraram');
  });

  test('um a um, o mesmo — e a recusa diz quanto sobra', async () => {
    const { env, A } = await quaseCheia(3 * MB);
    const estados = [];
    for (let i = 0; i < 5; i++) estados.push((await enviar(env, A, 'um' + i, MB)).status);
    assert.deepEqual(estados, [200, 200, 200, 413, 413]);
    const r = await resp(enviar(env, A, 'mais', MB));
    assert.equal(r.status, 413);
    assert.match(r.error, /cada conta tem 500 MB e sobram 0 MB/);
  });

  test('trocar o conteúdo de um anexo não conta o anexo duas vezes', async () => {
    const { env, A } = await quaseCheia(2 * MB);
    assert.equal((await enviar(env, A, 'f1', 2 * MB)).status, 200);
    assert.equal((await enviar(env, A, 'f1', 2 * MB)).status, 200, 'o mesmo tamanho cabe');
    assert.equal((await enviar(env, A, 'f1', MB)).status, 200, 'mais pequeno também');
    assert.equal((await enviar(env, A, 'f1', 3 * MB)).status, 413, 'maior do que o que sobra, não');
    assert.equal((await env.DB.prepare("SELECT size FROM files WHERE id = 'f1'").first()).size, MB, 'a recusa não mexeu na linha');
  });

  test('o id de outra conta continua a dar 409, sem lhe tocar', async () => {
    const { env, A } = await quaseCheia(10 * MB);
    const B = await conta(env, 'Outra');
    assert.equal((await enviar(env, B, 'deB', MB)).status, 200);
    assert.equal((await enviar(env, A, 'deB', 2 * MB)).status, 409);
    const f = await env.DB.prepare("SELECT owner_id, size FROM files WHERE id = 'deB'").first();
    assert.equal(f.owner_id, B.id);
    assert.equal(f.size, MB);
  });

  test('se o R2 falhar, a reserva larga-se: a linha nova sai e a de antes volta', async () => {
    const { env, A } = await quaseCheia(5 * MB);
    assert.equal((await enviar(env, A, 'velho', MB)).status, 200);
    const antes = await ocupa(env, A);
    const put = env.FILES.put;
    env.FILES.put = async () => { throw new Error('o R2 caiu'); };
    try {
      const novo = await enviar(env, A, 'novo', 2 * MB).catch((e) => e);
      assert.ok(novo instanceof Error || novo.status >= 500, 'o envio falha');
      assert.equal(await env.DB.prepare("SELECT 1 AS n FROM files WHERE id = 'novo'").first(), null, 'a linha nova saiu');
      const troca = await enviar(env, A, 'velho', 3 * MB).catch((e) => e);
      assert.ok(troca instanceof Error || troca.status >= 500);
      const v = await env.DB.prepare("SELECT size, name FROM files WHERE id = 'velho'").first();
      assert.equal(v.size, MB, 'a linha de antes voltou');
      assert.equal(v.name, 'velho.pdf');
    } finally {
      env.FILES.put = put;
    }
    assert.equal(await ocupa(env, A), antes, 'o espaço reservado voltou');
    assert.equal((await enviar(env, A, 'novo', 4 * MB)).status, 200, 'e chega para o que cabia');
  });
});
