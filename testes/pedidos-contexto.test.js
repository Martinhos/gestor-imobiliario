// O que o back office mostra de quem escreveu um pedido de ajuda: os erros que
// a app lhe apanhou nos 7 dias antes, e se o email está confirmado
// (equipa-api.js:errosAntesDoPedido e a ficha).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { MASTER, SUPORTE, chamar, corpoDe } from './lib/equipa.js';
import { recordReport } from '../worker/src/lib/relatos.js';

const DIA = 86400000;
const ver = async (env, eu, id) => corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pedidos/' + id));

/* Uma conta com um pedido, e um erro apanhado em cada um dos instantes dados,
   contados do pedido para trás.
   Recebe: erros — [[mensagem, ms antes do pedido, categoria (opcional)]].
   Devolve: promessa de { env, A, id, quando — a hora do pedido }. */
async function comErros(erros) {
  const env = ambiente(), A = await conta(env, 'Ana');
  const id = (await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'Ajuda', body: 'x' }))).id;
  const quando = (await env.DB.prepare('SELECT created_at FROM tickets WHERE id = ?').bind(id).first()).created_at;
  for (const [msg, antes, cat] of erros) {
    await recordReport(env, null, cat || 'client', msg, 'pilha', A.id, { versao: 150 });
    await env.DB.prepare('UPDATE ticket_users SET first_at = ? WHERE fingerprint = ? AND user_id = ?').bind(quando - antes, (cat || 'client') + ':' + msg, A.id).run();
  }
  return { env, A, id, quando };
}

describe('KAN-524: os erros da pessoa antes do pedido', () => {
  test('mostra os dos 7 dias antes, do mais recente para trás, e nem os de antes nem os de depois', async () => {
    const { env, id, quando } = await comErros([['há pouco', 1000], ['há 3 dias', 3 * DIA], ['na fronteira', 7 * DIA], ['há mais', 7 * DIA + 1], ['depois', -1]]);
    const e = (await ver(env, MASTER, id)).erros;
    assert.deepEqual(e.lista.map((x) => x.subject), ['há pouco', 'há 3 dias', 'na fronteira']);
    assert.deepEqual([e.lista[0].at, String(e.lista[0].versao), e.lista[0].abre, e.mais], [quando - 1000, '150', true, false]);
    assert.equal((await ver(env, MASTER, e.lista[0].id)).pedido.subject, 'há pouco', 'a ligação abre o erro');
  });

  test('os erros de outra pessoa e os tickets de segurança não entram', async () => {
    const { env, id, quando } = await comErros([['da Ana', 1000], ['um limite', 1000, 'seguranca']]), B = await conta(env, 'Bia');
    await recordReport(env, null, 'client', 'da Bia', '', B.id);
    await env.DB.prepare('UPDATE ticket_users SET first_at = ? WHERE user_id = ?').bind(quando - 5, B.id).run();
    assert.deepEqual((await ver(env, MASTER, id)).erros.lista.map((x) => x.subject), ['da Ana']);
  });

  test('quem não vê os erros lê a mensagem, e o servidor não lhe abre o erro', async () => {
    const { env, id } = await comErros([['rebentou', 1000]]);
    const x = (await ver(env, SUPORTE, id)).erros.lista[0];
    assert.deepEqual([x.subject, x.abre], ['rebentou', false]);
    assert.ok(!('body' in x));
    assert.equal((await ver(env, SUPORTE, x.id)).status, 403);
  });

  test('sem erros a lista vem vazia, e com muitos diz que há mais', async () => {
    const a = await comErros([]); assert.deepEqual((await ver(a.env, MASTER, a.id)).erros, { lista: [], mais: false });
    const b = await comErros(Array.from({ length: 21 }, (_, i) => ['erro ' + i, 1000 + i])), e = (await ver(b.env, MASTER, b.id)).erros;
    assert.deepEqual([e.lista.length, e.mais], [20, true]);
  });
});

describe('KAN-524: o email confirmado', () => {
  test('a ficha de quem escreveu diz se o email está confirmado', async () => {
    const { env, A, id } = await comErros([]);
    for (const em of [null, 5]) {
      await env.DB.prepare('UPDATE users SET email_verified_at = ? WHERE id = ?').bind(em, A.id).run();
      assert.equal((await ver(env, SUPORTE, id)).quem.emailConfirmado, em != null);
    }
  });
});
