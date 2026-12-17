// O caminho de um pedido de ajuda de uma pessoa no back office (decisão do
// Martinho de 2026-12-17): primeiro tomá-lo; depois quem o tomou aceita ou
// recusa; aceite, responde-se, pede-se ou não para ver a conta, e só então se
// conclui. O servidor garante a ordem (equipa-api.js:foraDeOrdem), as notas
// internas não contam, e os erros e os tickets de segurança seguem as regras
// deles. A pessoa vê um pedido aceite «Em resolução» (rotas/tickets.js:
// estadoParaAPessoa), sem que o estado da base mude (o kanban e o
// scripts/ticket.mjs leem-no).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { MASTER, SUPORTE, DEV, chamar, corpoDe } from './lib/equipa.js';
import * as equipaApi from '../worker/src/equipa-api.js';

/* Um pedido de ajuda novo da pessoa, pela rota da app.
   Recebe: env; quem — a conta.
   Devolve: promessa do id do pedido. */
async function pedidoDe(env, quem) {
  const r = await resp(pedir(env, quem, '/api/tickets', 'POST', { subject: 'Não vejo a renda', body: 'Ajudem' }));
  assert.equal(r.status, 201, JSON.stringify(r));
  return r.id;
}

/* Uma ação do back office sobre o pedido.
   Recebe: env; eu — a sessão de equipa; id; acao; corpo (opcional).
   Devolve: promessa de {status, ...o JSON}. */
const agir = async (env, eu, id, acao, corpo) =>
  corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));

/* A linha do pedido na base.
   Recebe: env; id.
   Devolve: promessa da linha. */
const linha = (env, id) => env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();

/* O estado do pedido como a pessoa o lê na Ajuda.
   Recebe: env; quem — a conta; id.
   Devolve: promessa do status. */
async function estadoNaApp(env, quem, id) {
  const r = await resp(pedir(env, quem, '/api/tickets'));
  return r.tickets.find((t) => t.id === id).status;
}

const MOTIVO = { motivo: 'Ver porque a renda não aparece' };

describe('por tomar, nada se decide nem se responde', () => {
  test('aceitar, recusar, responder, pedir para ver a conta e concluir dão 409 «Toma o pedido primeiro»; a nota passa', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoDe(env, A);
    for (const [acao, corpo] of [['aceitar'], ['recusar', { texto: 'Não é connosco' }], ['responder', { texto: 'Olá' }],
      ['fechar', { texto: 'Feito' }], ['pedir-conta', MOTIVO]]) {
      const r = await agir(env, SUPORTE, id, acao, corpo);
      assert.equal(r.status, 409, acao + ': ' + JSON.stringify(r));
      assert.match(r.error, /Toma o pedido primeiro/, acao);
    }
    const t = await linha(env, id);
    assert.equal(t.status, 'criado');
    assert.equal(t.accepted_at, null);
    assert.equal(t.refused_at, null);
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM ticket_msgs WHERE tipo = 'resposta'").first()).n, 0, 'nenhuma resposta ficou no fio');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM autorizacoes_equipa').first()).n, 0);
    assert.equal((await agir(env, SUPORTE, id, 'nota', { texto: 'Ver amanhã' })).status, 200, 'a nota interna não conta');
  });
});

describe('tomado e por decidir', () => {
  test('só quem o tomou aceita ou recusa; os outros levam 409 com o nome', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoDe(env, A);
    assert.equal((await agir(env, SUPORTE, id, 'atribuir')).status, 200);
    for (const [acao, corpo] of [['aceitar'], ['recusar', { texto: 'Não' }]]) {
      const r = await agir(env, MASTER, id, acao, corpo);
      assert.equal(r.status, 409, acao);
      assert.match(r.error, /Só quem tomou o pedido decide: Sofia/);
    }
    assert.equal((await linha(env, id)).accepted_at, null);
    assert.equal((await agir(env, SUPORTE, id, 'aceitar')).status, 200);
    assert.ok((await linha(env, id)).accepted_at);
  });

  test('responder passa (para perguntar o que falta), sem o passar a em resolução; concluir e pedir para ver a conta, não', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    const r = await agir(env, MASTER, id, 'responder', { texto: 'De que mês é a renda?' });
    assert.equal(r.status, 200, JSON.stringify(r));
    const t = await linha(env, id);
    assert.equal(t.status, 'criado', 'ainda por decidir');
    assert.equal(t.reply, 'De que mês é a renda?');
    assert.equal(await estadoNaApp(env, A, id), 'criado');
    const f = await agir(env, SUPORTE, id, 'fechar', { texto: 'Feito' });
    assert.equal(f.status, 409);
    assert.match(f.error, /Aceita o pedido antes de o concluir/);
    const c = await agir(env, SUPORTE, id, 'pedir-conta', MOTIVO);
    assert.equal(c.status, 409);
    assert.match(c.error, /Aceita o pedido antes de pedir para ver a conta/);
    assert.equal((await linha(env, id)).status, 'criado');
  });

  test('recusar conclui com a justificação, como antes', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    assert.equal((await agir(env, SUPORTE, id, 'recusar', { texto: 'Não é connosco' })).status, 200);
    const t = await linha(env, id);
    assert.equal(t.status, 'concluido');
    assert.ok(t.refused_at);
    assert.equal(await estadoNaApp(env, A, id), 'concluido');
  });
});

describe('aceite: responder, pedir para ver a conta e concluir', () => {
  test('a pessoa vê «Em resolução» logo ao aceitar; a base continua criado até alguém responder', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    await agir(env, SUPORTE, id, 'aceitar');
    assert.equal((await linha(env, id)).status, 'criado', 'o kanban e o ticket.mjs não mudam ao aceitar');
    assert.equal(await estadoNaApp(env, A, id), 'resolucao');
    assert.equal((await agir(env, MASTER, id, 'responder', { texto: 'Estamos a ver' })).status, 200);
    assert.equal((await linha(env, id)).status, 'resolucao');
    assert.equal((await agir(env, SUPORTE, id, 'pedir-conta', MOTIVO)).status, 201);
    assert.equal((await agir(env, MASTER, id, 'fechar', { texto: 'Resolvido' })).status, 200, 'concluir é de quem quer, depois de aceite');
    assert.equal((await linha(env, id)).status, 'concluido');
    assert.equal(await estadoNaApp(env, A, id), 'concluido');
  });

  test('concluído, responder e pedir para ver a conta pedem para reabrir; reabrir continua a passar', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    await agir(env, SUPORTE, id, 'aceitar');
    await agir(env, SUPORTE, id, 'fechar', { texto: 'Feito' });
    for (const [acao, corpo] of [['responder', { texto: 'Mais' }], ['fechar', {}], ['pedir-conta', MOTIVO]]) {
      const r = await agir(env, SUPORTE, id, acao, corpo);
      assert.equal(r.status, 409, acao);
      assert.match(r.error, /concluído/, acao);
    }
    assert.equal((await agir(env, SUPORTE, id, 'reabrir')).status, 200);
    assert.equal((await linha(env, id)).status, 'criado');
    assert.equal((await agir(env, SUPORTE, id, 'responder', { texto: 'De volta' })).status, 200, 'reaberto e ainda aceite, responde-se');
  });

  test('a corrida: largado entre a leitura e a escrita, o UPDATE não passa', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    await agir(env, SUPORTE, id, 'aceitar');
    // outro pedido larga-o mesmo antes da escrita: o prepare do UPDATE corre depois da leitura
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (sql) => {
      if (/^\s*UPDATE tickets SET status/.test(sql)) env.DB._largar = true;
      return prepare(sql);
    };
    const batch = env.DB.batch.bind(env.DB);
    env.DB.batch = async (ops) => {
      if (env.DB._largar) { env.DB._largar = false; await prepare('UPDATE tickets SET assignee = NULL WHERE id = ?').bind(id).run(); }
      return batch(ops);
    };
    const r = await agir(env, SUPORTE, id, 'fechar', { texto: 'Feito' });
    assert.equal(r.status, 409, JSON.stringify(r));
    assert.match(r.error, /Toma o pedido primeiro/);
    const t = await linha(env, id);
    assert.equal(t.status, 'criado');
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM ticket_msgs WHERE tipo = 'resposta'").first()).n, 0, 'nem a mensagem fica');
  });
});

describe('concluir com uma autorização aberta', () => {
  /* Na D1, o changes de um UPDATE conta também as linhas que um gatilho muda:
     concluir um pedido com uma autorização aberta dá 2 (o pedido e a linha
     que o autorizacao_fim_do_pedido da 0043 acaba). A base dos testes conta
     só o pedido; aqui soma-se a do gatilho, como a D1 a soma. */
  for (const [acao, corpo] of [['fechar', { texto: 'Resolvido' }], ['recusar', { texto: 'Não é connosco' }]]) {
    test('«' + acao + '» passa e fica no rasto, mesmo com o changes do gatilho', async () => {
      const env = ambiente();
      const A = await conta(env, 'Ana');
      const id = await pedidoDe(env, A);
      await agir(env, SUPORTE, id, 'atribuir');
      if (acao === 'fechar') await agir(env, SUPORTE, id, 'aceitar');
      else await env.DB.prepare('UPDATE tickets SET accepted_at = NULL WHERE id = ?').bind(id).run();
      await env.DB.prepare(
        "INSERT INTO autorizacoes_equipa (id, user_id, pedido_id, pedida_por, pedida_nome, created_at, expira_at, motivo) VALUES ('az1', ?, ?, 's1', 'Sofia', ?, ?, 'Ver a renda')"
      ).bind(A.id, id, Date.now() - 1000, Date.now() + 86400000).run();
      const batch = env.DB.batch.bind(env.DB);
      env.DB.batch = async (ops) => (await batch(ops)).map((r) => ({ ...r, meta: { ...r.meta, changes: r.meta.changes ? r.meta.changes + 1 : 0 } }));
      const r = await agir(env, SUPORTE, id, acao, corpo);
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal((await linha(env, id)).status, 'concluido');
      assert.ok((await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE acao = ?").bind('pedido.' + acao).first()).n === 1, 'o rasto do ' + acao);
    });
  }
});

describe('os erros e os tickets de segurança seguem as regras deles', () => {
  test('foraDeOrdem só olha para os pedidos das pessoas', () => {
    for (const category of ['client', 'server', 'seguranca']) {
      assert.equal(equipaApi.foraDeOrdem({ category, status: 'criado', assignee: null }, SUPORTE, 'fechar'), null, category);
    }
    assert.equal(equipaApi.foraDeOrdem({ category: 'user', status: 'criado', assignee: null }, SUPORTE, 'nota'), null);
    assert.equal(equipaApi.foraDeOrdem({ category: 'user', status: 'concluido', assignee: null }, SUPORTE, 'reabrir'), null);
  });

  test('um erro da app responde-se e conclui-se sem o tomar, como antes', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await env.DB.prepare(
      "INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES ('erro-1', ?, 'problema', 'x', 'y', 'criado', 'client', 1, 1)"
    ).bind(A.id).run();
    assert.equal((await agir(env, DEV, 'erro-1', 'fechar', { texto: 'Visto' })).status, 200);
    assert.equal((await linha(env, 'erro-1')).status, 'concluido');
  });
});
