// Desde quando um pedido de ajuda espera pela equipa (KAN-532,
// lib/caixa-pedidos.js:sqlEsperaDesde): a primeira mensagem da pessoa ainda sem
// resposta. Quem insiste não vai para o fim da fila, e a lista do back office e
// o pedido aberto dizem o mesmo.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { SUPORTE, MASTER, chamar, corpoDe } from './lib/equipa.js';

const H = 3600000;

/* Um pedido com a conversa posta à hora certa.
   Devolve: promessa de { env, A, id, escreve, equipa, acerta, vez }. */
async function caso(assunto, com) {
  const env = com ? com.env : ambiente(), A = com ? com.A : await conta(env, 'Ana'), base = Date.now() - 100 * H;
  const id = (await resp(pedir(env, A, '/api/tickets', 'POST', { subject: assunto, body: 'x' }))).id;
  const acerta = (t, h) => env.DB.prepare(`UPDATE tickets SET ${t} = ? WHERE id = ?`).bind(base + h * H, id).run();
  await acerta('created_at', 0);
  // a última mensagem do fio passa a ter a hora dada; a nota de reabrir fica com a da mensagem
  const hora = (h) => env.DB.prepare('UPDATE ticket_msgs SET at = ?1 WHERE ticket_id = ?2 AND at > ?3').bind(base + h * H, id, Date.now() - 50000).run();
  const escreve = async (h, extra) => { assert.equal((await resp(pedir(env, A, '/api/tickets/' + id + '/mensagens', 'POST', Object.assign({ texto: 'Ainda.' }, extra)))).status, 201); await hora(h); };
  const equipa = async (h, acao, corpo) => { const r = await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}); assert.equal(r.status, 200, acao + ' ' + JSON.stringify(await corpoDe(r))); await hora(h); };
  const vez = async () => {
    const naLista = (await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas&estado=abertos'))).pedidos.find((p) => p.id === id);
    const aberto = (await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos/' + id))).vez;
    assert.deepEqual([naLista.vez, naLista.desde, naLista.atrasado], [aberto.vez, aberto.desde, aberto.atrasado], 'a lista e o pedido aberto dizem o mesmo');
    return [aberto.vez, (aberto.desde - base) / H];
  };
  return { env, A, id, escreve, equipa, vez };
}
const aceite = async (p) => { await p.equipa(1, 'atribuir'); await p.equipa(1, 'aceitar'); };

describe('KAN-532: a espera conta desde a primeira mensagem sem resposta', () => {
  test('quem insiste antes da primeira resposta continua a contar desde o pedido', async () => {
    const p = await caso('x');
    await p.escreve(20); await p.escreve(40);
    assert.deepEqual(await p.vez(), ['nossa', 0]);
  });

  test('depois de uma resposta, conta desde a primeira mensagem a seguir a ela, e não desde a última', async () => {
    const p = await caso('x');
    await aceite(p); await p.escreve(5); await p.equipa(10, 'responder', { texto: 'Estamos a ver.' });
    assert.deepEqual(await p.vez(), ['pessoa', 10]);
    await p.escreve(20); await p.escreve(30); await p.equipa(35, 'nota', { texto: 'só nossa' }); await p.escreve(40);
    assert.deepEqual(await p.vez(), ['nossa', 20], 'uma nota interna não é uma resposta');
    await p.equipa(50, 'responder', { texto: 'E assim?' }); await p.escreve(60);
    assert.deepEqual(await p.vez(), ['nossa', 60]);
  });

  test('um pedido que a pessoa reabriu conta desde essa mensagem, mesmo que tenha sido concluído sem resposta', async () => {
    const p = await caso('x');
    await aceite(p); await p.escreve(5); await p.equipa(10, 'fechar');
    await p.escreve(60, { reabrir: true }); await p.escreve(70);
    assert.deepEqual(await p.vez(), ['nossa', 60]);
  });

  test('um pedido que a equipa reabriu por engano continua a contar como antes', async () => {
    const p = await caso('x');
    await aceite(p); await p.equipa(10, 'responder', { texto: 'Estamos a ver.' }); await p.escreve(20); await p.equipa(30, 'fechar'); await p.equipa(40, 'reabrir');
    assert.deepEqual(await p.vez(), ['nossa', 20]);
  });

  test('o aviso de que demora mais não é uma resposta: a espera fica onde estava', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), base = Date.now() - 100 * H;
    const id = (await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: 'copia', texto: '' }))).id;
    await env.DB.prepare('UPDATE tickets SET created_at = ? WHERE id = ?').bind(base, id).run();
    const ve = async () => { const v = (await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos/' + id))).vez; assert.equal(v.atrasado, false); return [v.vez, (v.desde - base) / H]; };
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/atribuir', {});
    assert.equal((await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/prorrogar', { motivo: 'São dez anos de registos.' })).status, 200);
    assert.deepEqual(await ve(), ['nossa', 0]);
    await new Promise((r) => setTimeout(r, 5));
    await resp(pedir(env, A, '/api/tickets/' + id + '/mensagens', 'POST', { texto: 'Está bem.' }));
    assert.deepEqual(await ve(), ['nossa', 0], 'nem depois de a pessoa lhe responder');
    await new Promise((r) => setTimeout(r, 5));
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/responder', { texto: 'Aqui está.' });
    assert.equal((await ve())[0], 'pessoa', 'a resposta a sério, depois do aviso, passa a vez');
  });

  test('na caixa, quem insistiu fica à frente de quem chegou depois', async () => {
    const um = await caso('insistiu'), dois = await caso('chegou depois', um);
    await um.env.DB.prepare('UPDATE tickets SET created_at = created_at + ? WHERE id = ?').bind(10 * H, dois.id).run();
    await um.escreve(90);
    const l = (await corpoDe(await chamar(um.env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas&estado=abertos'))).pedidos;
    assert.deepEqual(l.map((p) => p.subject), ['insistiu', 'chegou depois']);
  });
});
