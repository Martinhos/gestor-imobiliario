// O prazo de um pedido sobre os dados pessoais que volta a abrir (KAN-525,
// lib/pedidos-de-dados.js:reabrirPrazo): a pessoa que o reabre ganha um mês a
// contar desse dia; quando é a equipa, o prazo antigo mantém-se.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp, auditoria } from './lib/api.js';
import { SUPORTE, chamar, corpoDe } from './lib/equipa.js';
import { prazoDoPedido, diaDoPrazo, reabrirPrazo } from '../worker/src/lib/pedidos-de-dados.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';

const DIA = 86400000, MOTIVO = 'São dez anos de registos.';
const rota = async (env, id, acao, corpo) => corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));
const ver = async (env, id) => (await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + id))).dados;
const linha = (env, id) => env.DB.prepare('SELECT * FROM pedidos_de_dados WHERE ticket_id = ?').bind(id).first();
const naApp = async (env, A, id) => (await resp(pedir(env, A, '/api/tickets'))).tickets.find((t) => t.id === id);
const reabrir = (env, A, id) => resp(pedir(env, A, '/api/tickets/' + id + '/mensagens', 'POST', { texto: 'Faltam os de 2024.', reabrir: true }));
const mesAPartirDe = (ms, n) => diaDoPrazo(prazoDoPedido(ms, n));

/* Um pedido de há 50 dias, com o prazo já passado, respondido e concluído.
   Recebe: prorrogado — se a equipa o tinha prorrogado.
   Devolve: promessa de { env, A, id, pedido (ms), prazo (ms) }. */
async function concluido(prorrogado) {
  const env = ambiente({ ENV_NAME: '' }), A = await conta(env, 'Ana');
  const id = (await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: 'copia', texto: '' }))).id;
  const pedido = Date.now() - 50 * DIA, prazo = prazoDoPedido(pedido, prorrogado ? 3 : 1);
  await env.DB.prepare('UPDATE pedidos_de_dados SET pedido_at = ?, prazo_at = ?, prorrogado_at = ? WHERE ticket_id = ?').bind(pedido, prazo, prorrogado ? pedido + DIA : null, id).run();
  assert.equal((await rota(env, id, 'atribuir')).status, 200);
  assert.equal((await rota(env, id, 'fechar', { texto: 'Aqui está.' })).status, 200);
  return { env, A, id, pedido, prazo };
}

describe('KAN-525: a pessoa reabre um pedido sobre os dados', () => {
  test('o prazo passa a um mês a contar da reabertura, na app e no back office, e o primeiro pedido não se perde', async () => {
    const { env, A, id, pedido, prazo } = await concluido();
    const antes = Date.now();
    assert.equal((await reabrir(env, A, id)).status, 201);
    const p = await linha(env, id), novo = mesAPartirDe(p.reaberto_at, 1);
    assert.ok(p.reaberto_at >= antes);
    assert.deepEqual([p.pedido_at, p.prazo_at, p.prorrogado_at], [pedido, prazoDoPedido(p.reaberto_at, 1), null]);
    assert.equal((await naApp(env, A, id)).dados.prazo, novo);
    const d = await ver(env, id);
    assert.deepEqual([d.prazo, d.aviso, d.pedidoEm, d.reabertoEm, d.podeProrrogar], [novo, '', diaDoPrazo(pedido), diaDoPrazo(p.reaberto_at), true]);
    const { texto: nota, nome } = await env.DB.prepare("SELECT texto, nome FROM ticket_msgs WHERE ticket_id = ? AND autor = 'sistema'").bind(id).first();
    assert.equal(nome, 'Rendorium');
    assert.ok(nota.includes('O prazo era ' + diaDoPrazo(prazo).split('-').reverse().join('/') + '.'), nota);
    assert.doesNotMatch(nota, /por decidir/);
    const a = (await auditoria(env)).find((x) => x.acao === 'dados.reabrir');
    assert.deepEqual([a.quem, a.nome, a.papel, a.alvo, a.detalhe], [A.id, 'Ana', 'utilizador', id, 'copia · até ' + novo]);
  });

  test('pode prorrogar-se outra vez, e os três meses contam da reabertura', async () => {
    const { env, A, id, prazo } = await concluido(true);
    await reabrir(env, A, id);
    const nota = (await env.DB.prepare("SELECT texto FROM ticket_msgs WHERE ticket_id = ? AND autor = 'sistema'").bind(id).first()).texto;
    assert.ok(nota.includes('O prazo era ' + diaDoPrazo(prazo).split('-').reverse().join('/') + ', já prorrogado.'), nota);
    assert.equal((await rota(env, id, 'prorrogar', { motivo: MOTIVO })).status, 200);
    const p = await linha(env, id), ate = mesAPartirDe(p.reaberto_at, 3);
    assert.equal(p.prazo_at, prazoDoPedido(p.reaberto_at, 3));
    const t = await naApp(env, A, id);
    assert.deepEqual([t.dados.prazo, t.dados.prorrogado], [ate, true]);
    assert.ok(t.respostas.pop().texto.includes('Respondemos até ' + ate.split('-').reverse().join('/') + '.'));
    assert.equal((await rota(env, id, 'prorrogar', { motivo: MOTIVO })).status, 409, 'só uma vez em cada prazo');
  });

  test('quando é a equipa a reabrir, o prazo antigo mantém-se', async () => {
    const { env, id, prazo } = await concluido();
    assert.equal((await rota(env, id, 'reabrir')).status, 200);
    const p = await linha(env, id), d = await ver(env, id);
    assert.deepEqual([p.prazo_at, p.reaberto_at], [prazo, null]);
    assert.deepEqual([d.aviso, d.reabertoEm], ['passou', null]);
    assert.ok(!(await auditoria(env)).some((a) => a.acao === 'dados.reabrir'));
  });

  test('uma resposta num pedido aberto não mexe no prazo, e um pedido que mudou entretanto também não', async () => {
    const { env, A, id, prazo } = await concluido();
    const t = await env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
    await rota(env, id, 'reabrir');
    await reabrirPrazo(env, t, Date.now()).run();
    await resp(pedir(env, A, '/api/tickets/' + id + '/mensagens', 'POST', { texto: 'Obrigada.' }));
    assert.deepEqual([(await linha(env, id)).prazo_at, (await linha(env, id)).reaberto_at], [prazo, null]);
    assert.ok(!(await auditoria(env)).some((a) => a.acao === 'dados.reabrir'), 'nem diz na auditoria que reabriu');
  });

  test('reabrir um pedido de ajuda normal não cria prazos nem auditoria', async () => {
    const env = ambiente({ ENV_NAME: '' }), A = await conta(env, 'Ana');
    const id = (await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'x', body: 'y' }))).id;
    for (const a of ['atribuir', 'aceitar', 'fechar']) assert.equal((await rota(env, id, a)).status, 200, a);
    assert.equal((await reabrir(env, A, id)).status, 201);
    assert.equal(await linha(env, id), null);
    assert.match((await env.DB.prepare("SELECT texto FROM ticket_msgs WHERE ticket_id = ? AND autor = 'sistema'").bind(id).first()).texto, /por decidir/);
    assert.ok(!(await auditoria(env)).some((a) => a.acao === 'dados.reabrir'));
  });

  test('o back office diz quando foi o primeiro pedido e quando reabriu', () => {
    const i = GUIAO.indexOf('function blocoDosDados('), f = GUIAO.slice(i, GUIAO.indexOf('\n}', i) + 2);
    const bloco = new Function('esc', 'comAcao', 'maiuscula', 'prazoDosDados', 'DIREITOS', f + '; return blocoDosDados;')(String, () => '', String, () => 'responder até 01/03/2027', {});
    const s = { prazo: '2027-03-01', pedidoEm: '2026-12-10', reabertoEm: '2027-02-01' };
    assert.match(bloco({ id: 'a' }, s, 'responder'), /Pedido a 10\/12\/2026, e reaberto pela pessoa a 01\/02\/2027\. O prazo conta da reabertura\./);
    assert.doesNotMatch(bloco({ id: 'a' }, Object.assign({}, s, { reabertoEm: null }), 'responder'), /reaberto/);
  });
});
