// Os pedidos sobre os dados pessoais (lib/pedidos-de-dados.js): o que a pessoa
// pede, a data-limite de um mês de calendário, quem da equipa os vê e quem pode
// apagar a conta, e a prorrogação com a pessoa avisada.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp, auditoria } from './lib/api.js';
import { MASTER, SUPORTE, ADMIN, DEV, chamar, corpoDe } from './lib/equipa.js';
import { prazoDoPedido, diaDoPrazo, avisoDoPrazo, prorrogar } from '../worker/src/lib/pedidos-de-dados.js';

const DIA = 86400000;
const producao = () => ambiente({ ENV_NAME: '' });
const em = (texto) => Date.parse(texto);
const pedirDados = (env, quem, direito, texto) => resp(pedir(env, quem, '/api/tickets/dados', 'POST', { direito, texto, context: 'v158' }));
const rota = async (env, eu, id, acao, corpo) => corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));
const ver = async (env, eu, id) => corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pedidos/' + id));
const lista = async (env, eu, q) => corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pedidos', undefined, '?' + new URLSearchParams(Object.assign({ tipo: 'pessoas', estado: 'abertos' }, q))));
const daPessoa = async (env, quem, id) => (await resp(pedir(env, quem, '/api/tickets'))).tickets.find((t) => t.id === id);
const osDados = (t) => [t.dados.direito, t.dados.prazo, t.dados.prorrogado];
const linha = (env, tabela, campo, id) => env.DB.prepare('SELECT * FROM ' + tabela + ' WHERE ' + campo + ' = ?').bind(id).first();

/* Um pedido da Ana, já tomado por quem se diz.
   Recebe: direito; eu — quem o toma (nada: fica por tomar).
   Devolve: promessa de { env, A, id }. */
async function comPedido(direito, eu) {
  const env = producao(), A = await conta(env, 'Ana'), r = await pedirDados(env, A, direito, 'O que preciso de dizer.');
  assert.equal(r.status, 201);
  if (eu) assert.equal((await rota(env, eu, r.id, 'atribuir')).status, 200);
  return { env, A, id: r.id };
}

describe('KAN-525: a data-limite', () => {
  test('é o mesmo dia do mês seguinte, ou o último de um mês que não o tem', () => {
    const casos = [['2027-01-15T10:00:00Z', '2027-02-15'], ['2027-01-31T10:00:00Z', '2027-02-28'], ['2028-01-31T10:00:00Z', '2028-02-29'],
      ['2027-02-28T10:00:00Z', '2027-03-28'], ['2027-05-31T10:00:00Z', '2027-06-30'], ['2027-12-31T10:00:00Z', '2028-01-31']];
    casos.forEach(([de, ate]) => assert.equal(diaDoPrazo(prazoDoPedido(em(de), 1)), ate, de));
  });
  test('o dia é o de Lisboa, e acaba no fim dele', () => {
    // 23h30 de 30 de junho em UTC já é 1 de julho em Lisboa
    assert.equal(diaDoPrazo(prazoDoPedido(em('2027-06-30T23:30:00Z'), 1)), '2027-08-01');
    assert.equal(prazoDoPedido(em('2027-01-15T10:00:00Z'), 1), em('2027-02-15T23:59:59.999Z'));
    assert.equal(prazoDoPedido(em('2027-03-10T10:00:00Z'), 1), em('2027-04-10T22:59:59.999Z'), 'depois da mudança da hora');
  });
  test('a prorrogação conta do pedido, e não do fim do primeiro mês', () => {
    assert.equal(diaDoPrazo(prazoDoPedido(em('2027-01-31T10:00:00Z'), 3)), '2027-04-30');
    assert.equal(diaDoPrazo(prazoDoPedido(em('2026-11-30T10:00:00Z'), 3)), '2027-02-28');
  });
  test('avisa nos últimos 7 dias, no próprio dia e depois', () => {
    const p = prazoDoPedido(em('2027-01-15T10:00:00Z'), 1), a = (t) => avisoDoPrazo(p, em(t));
    assert.deepEqual(a('2027-02-07T23:59:00Z'), { aviso: '', dias: 8 });
    assert.deepEqual(a('2027-02-08T00:01:00Z'), { aviso: 'perto', dias: 7 });
    assert.deepEqual(a('2027-02-15T23:59:00Z'), { aviso: 'perto', dias: 0 });
    assert.deepEqual(a('2027-02-16T00:00:00Z'), { aviso: 'passou', dias: -1 });
  });
});

describe('KAN-525: a pessoa pede', () => {
  test('fica um pedido de ajuda com o direito e a data-limite, que ela vê', async () => {
    const env = producao(), A = await conta(env, 'Ana'), antes = Date.now(), r = await pedirDados(env, A, 'copia');
    const t = await daPessoa(env, A, r.id), p = await linha(env, 'pedidos_de_dados', 'ticket_id', r.id);
    assert.deepEqual([t.kind, t.subject, t.body, t.status], ['dados', 'Os meus dados: uma cópia', 'Quero uma cópia dos meus dados.', 'criado']);
    assert.deepEqual(osDados(t), ['copia', diaDoPrazo(prazoDoPedido(t.created_at, 1)), false]);
    assert.ok(p.pedido_at >= antes && p.user_id === A.id);
    const a = (await auditoria(env)).find((x) => x.acao === 'dados.pedir');
    assert.deepEqual([a.quem, a.alvo, a.detalhe], [A.id, r.id, 'copia · até ' + t.dados.prazo]);
  });
  test('recusa um direito que não existe, e a correção ou a oposição sem explicação', async () => {
    const env = producao(), A = await conta(env, 'Ana');
    for (const d of [undefined, '', 'tudo', 'constructor']) assert.equal((await pedirDados(env, A, d)).status, 400, String(d));
    for (const d of ['corrigir', 'opor']) assert.equal((await pedirDados(env, A, d, '  ')).status, 400, d);
    assert.equal((await pedirDados(env, A, 'corrigir', 'x'.repeat(4001))).status, 400);
    assert.equal((await resp(pedir(env, A, '/api/tickets'))).tickets.length, 0);
  });
  test('o mesmo direito não se pede duas vezes ao mesmo tempo; outro, ou depois de concluído, sim', async () => {
    const { env, A, id } = await comPedido('copia', SUPORTE), B = await conta(env, 'Bia');
    assert.deepEqual([(await pedirDados(env, A, 'copia')).status, (await pedirDados(env, A, 'apagar')).status, (await pedirDados(env, B, 'copia')).status], [409, 201, 201]);
    assert.equal((await rota(env, SUPORTE, id, 'fechar', { texto: 'Feito.' })).status, 200);
    assert.equal((await pedirDados(env, A, 'copia')).status, 201);
  });
  test('conta para o travão dos pedidos', async () => {
    const env = producao(), A = await conta(env, 'Ana');
    for (let i = 0; i < 10; i++) await pedirDados(env, A, 'nenhum');
    assert.equal((await pedirDados(env, A, 'copia')).status, 429);
  });
});

describe('KAN-525: quem vê e quem trata', () => {
  test('o master, o suporte e o admin veem-no; quem programa não', async () => {
    const { env, id } = await comPedido('copia');
    for (const eu of [MASTER, SUPORTE, ADMIN]) {
      assert.equal((await ver(env, eu, id)).status, 200, eu.papel);
      assert.deepEqual((await lista(env, eu, { dono: 'dados' })).pedidos.map((p) => p.id), [id], eu.papel);
    }
    assert.equal((await ver(env, DEV, id)).status, 403);
    assert.deepEqual((await lista(env, DEV)).pedidos, []);
    assert.equal((await rota(env, DEV, id, 'atribuir')).status, 403);
  });
  test('o admin não ganha os outros pedidos da pessoa', async () => {
    const { env, A, id } = await comPedido('copia');
    const outro = (await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'Ajuda', body: 'privado' }))).id;
    assert.deepEqual((await lista(env, ADMIN)).pedidos.map((p) => p.id), [id]);
    assert.deepEqual([(await ver(env, ADMIN, outro)).status, (await rota(env, ADMIN, outro, 'nota', { texto: 'x' })).status], [403, 403]);
    assert.deepEqual([(await ver(env, ADMIN, id)).outros, (await ver(env, SUPORTE, id)).outros.length], [[], 1]);
    assert.deepEqual((await lista(env, ADMIN, { q: outro.slice(0, 8) })).pedidos, []);
    assert.deepEqual((await lista(env, ADMIN, { q: 'Ana' })).pedidos.map((p) => p.id), [id], 'procura pelo nome sem rebentar');
  });
  test('o suporte não apaga a conta, nem com o email certo', async () => {
    const { env, A, id } = await comPedido('apagar', SUPORTE);
    const r = await rota(env, SUPORTE, id, 'apagar-conta', { valor: A.email, motivo: 'pediu no pedido' });
    assert.equal(r.status, 403);
    assert.equal((await linha(env, 'users', 'id', A.id)).deleted_at, null);
    assert.ok(!(await auditoria(env)).some((a) => a.acao.startsWith('conta.apagar')));
    assert.deepEqual([(await ver(env, SUPORTE, id)).dados.tratar, (await ver(env, ADMIN, id)).dados.tratar], [false, true]);
  });
});

describe('KAN-525: responder', () => {
  test('não se aceita, não se recusa, não se junta e não se pede para ver a conta', async () => {
    const { env, A, id } = await comPedido('copia', MASTER);
    const outro = (await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'Ajuda', body: 'x' }))).id;
    for (const acao of ['aceitar', 'recusar']) assert.equal((await rota(env, MASTER, id, acao, { texto: 'não' })).status, 400, acao);
    assert.equal((await rota(env, MASTER, id, 'pedir-conta', { motivo: 'para ver a conta' })).status, 409);
    assert.equal((await rota(env, MASTER, id, 'juntar', { a: outro })).status, 400);
    assert.equal((await rota(env, MASTER, outro, 'juntar', { a: id })).status, 400);
    const t = await linha(env, 'tickets', 'id', id);
    assert.deepEqual([t.accepted_at, t.refused_at, t.status, t.junto_a], [null, null, 'criado', null]);
  });
  test('toma-se, responde-se e conclui-se, e não se conclui em silêncio', async () => {
    const { env, A, id } = await comPedido('opor');
    assert.equal((await rota(env, ADMIN, id, 'responder', { texto: 'Olá.' })).status, 409, 'por tomar');
    await rota(env, ADMIN, id, 'atribuir');
    assert.equal((await rota(env, ADMIN, id, 'fechar')).status, 400);
    assert.equal((await rota(env, ADMIN, id, 'responder', { texto: 'Estamos a ver.' })).pedido.status, 'resolucao');
    assert.equal((await rota(env, ADMIN, id, 'fechar', { texto: 'Parámos.' })).pedido.status, 'concluido');
    assert.deepEqual((await daPessoa(env, A, id)).respostas.map((r) => r.texto), ['Estamos a ver.', 'Parámos.']);
  });
  test('o número dos que têm o prazo a acabar vem na lista', async () => {
    const { env, id } = await comPedido('copia');
    assert.equal((await lista(env, SUPORTE)).dadosAAcabar, 0);
    await env.DB.prepare('UPDATE pedidos_de_dados SET prazo_at = ? WHERE ticket_id = ?').bind(Date.now() + 3 * DIA, id).run();
    const l = await lista(env, SUPORTE);
    assert.deepEqual([l.dadosAAcabar, l.pedidos[0].prazoAviso.aviso], [1, 'perto']);
    await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(id).run();
    assert.equal((await lista(env, SUPORTE)).dadosAAcabar, 0);
  });
});

describe('KAN-525: mais dois meses', () => {
  const MOTIVO = 'São dez anos de registos.';
  test('a pessoa recebe a data e o motivo, e fica na auditoria', async () => {
    const { env, A, id } = await comPedido('copia', SUPORTE), p = await linha(env, 'pedidos_de_dados', 'ticket_id', id);
    assert.equal((await rota(env, SUPORTE, id, 'prorrogar', { motivo: MOTIVO })).status, 200);
    const t = await daPessoa(env, A, id), ate = diaDoPrazo(prazoDoPedido(p.pedido_at, 3));
    assert.deepEqual(osDados(t), ['copia', ate, true]);
    assert.equal(t.respostas[0].texto, 'Precisamos de mais tempo para responder a este pedido. Respondemos até ' + ate.split('-').reverse().join('/') + '.\n\n' + MOTIVO);
    assert.ok((await auditoria(env)).some((a) => a.acao === 'dados.prorrogar' && a.alvo === id && a.detalhe === 'até ' + ate));
  });
  test('a vez continua a ser da equipa: o aviso não é a resposta, e a resposta é que a passa', async () => {
    const { env, id } = await comPedido('copia', SUPORTE), vez = async () => (await lista(env, SUPORTE)).pedidos.find((p) => p.id === id).vez;
    await rota(env, SUPORTE, id, 'prorrogar', { motivo: MOTIVO });
    assert.equal(await vez(), 'nossa');
    assert.equal((await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + id))).vez.vez, 'nossa', 'e no detalhe também');
    await new Promise((r) => setTimeout(r, 5));
    await rota(env, SUPORTE, id, 'responder', { texto: 'De que anos precisas?' });
    assert.equal(await vez(), 'pessoa');
  });
  test('só uma vez, só antes do prazo, com motivo, e só num pedido tomado sobre os dados', async () => {
    const { env, A, id } = await comPedido('copia');
    assert.equal((await rota(env, SUPORTE, id, 'prorrogar', { motivo: MOTIVO })).status, 409, 'por tomar');
    await rota(env, SUPORTE, id, 'atribuir');
    assert.equal((await rota(env, SUPORTE, id, 'prorrogar', { motivo: 'curto' })).status, 400);
    await env.DB.prepare('UPDATE pedidos_de_dados SET prazo_at = ? WHERE ticket_id = ?').bind(Date.now() - 1, id).run();
    assert.equal((await rota(env, SUPORTE, id, 'prorrogar', { motivo: MOTIVO })).status, 409, 'o prazo passou');
    await env.DB.prepare('UPDATE pedidos_de_dados SET prazo_at = ? WHERE ticket_id = ?').bind(Date.now() + DIA, id).run();
    assert.deepEqual([(await rota(env, SUPORTE, id, 'prorrogar', { motivo: MOTIVO })).status, (await rota(env, SUPORTE, id, 'prorrogar', { motivo: MOTIVO })).status], [200, 409]);
    const outro = (await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'Ajuda', body: 'x' }))).id;
    await rota(env, SUPORTE, outro, 'atribuir');
    assert.equal((await rota(env, SUPORTE, outro, 'prorrogar', { motivo: MOTIVO })).status, 400);
  });
  test('duas pessoas ao mesmo tempo: só uma prorroga, e a pessoa recebe uma mensagem', async () => {
    const { env, A, id } = await comPedido('copia', SUPORTE), p = await linha(env, 'pedidos_de_dados', 'ticket_id', id), agora = Date.now();
    assert.deepEqual([await prorrogar(env, SUPORTE, p, 'um', agora), await prorrogar(env, MASTER, p, 'dois', agora + 1)], [true, false]);
    assert.deepEqual((await daPessoa(env, A, id)).respostas.map((r) => r.texto), ['um']);
  });
});

describe('KAN-525: apagar a conta no pedido', () => {
  const corpo = (A, extra) => Object.assign({ valor: A.email, motivo: 'pediu no pedido' }, extra);
  test('o admin apaga a conta: saem ela, o pedido e a data-limite, e as de outra pessoa ficam', async () => {
    const { env, A, id } = await comPedido('apagar', ADMIN), B = await conta(env, 'Bia'), b = (await pedirDados(env, B, 'apagar')).id;
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', corpo(A))).status, 200);
    assert.ok((await linha(env, 'users', 'id', A.id)).deleted_at);
    assert.deepEqual([await linha(env, 'tickets', 'id', id), await linha(env, 'pedidos_de_dados', 'ticket_id', id)], [null, null]);
    assert.ok(await linha(env, 'tickets', 'id', b) && await linha(env, 'pedidos_de_dados', 'ticket_id', b));
    assert.deepEqual((await auditoria(env)).filter((a) => a.alvo === A.id && a.acao.startsWith('conta.')).map((a) => a.acao), ['conta.apagar', 'conta.apagar.feito']);
  });
  test('recusa sem o email exato, sem motivo, por tomar, e num pedido que não é para apagar', async () => {
    const { env, A, id } = await comPedido('apagar');
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', corpo(A))).status, 409, 'por tomar');
    await rota(env, ADMIN, id, 'atribuir');
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', corpo(A, { valor: 'outra@exemplo.pt' }))).status, 400);
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', corpo(A, { motivo: 'x' }))).status, 400);
    const copia = (await pedirDados(env, A, 'copia')).id;
    await rota(env, ADMIN, copia, 'atribuir');
    assert.equal((await rota(env, ADMIN, copia, 'apagar-conta', corpo(A))).status, 400);
    assert.equal((await linha(env, 'users', 'id', A.id)).deleted_at, null);
  });
});
