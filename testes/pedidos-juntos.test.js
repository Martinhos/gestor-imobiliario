// Juntar os pedidos de ajuda do mesmo problema e responder a todos de uma vez
// (lib/pedidos-juntos.js e as rotas do equipa-api.js). Juntar é só uma marca:
// separar deixa o pedido como estava, e nenhuma pessoa vê o que outra escreveu.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { MASTER, SUPORTE, ADMIN, DEV, chamar, corpoDe } from './lib/equipa.js';
import { numeroDoCartao, passosDaProposta, propostaDaVersao, MAX_JUNTOS } from '../worker/src/lib/pedidos-juntos.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { proporAosLigados } from '../scripts/ticket.mjs';

// como na produção, onde não há kanban para conferir o número de um cartão
const semKanban = () => ambiente({ ENV_NAME: '' });
const novo = async (env, quem, assunto, corpo) => (await resp(pedir(env, quem, '/api/tickets', 'POST', { subject: assunto, body: corpo || assunto }))).id;
const linha = (env, id) => env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
const rota = async (env, eu, id, acao, corpo) => corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));
const ver = async (env, eu, id) => corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pedidos/' + id));
const aceite = async (env, id, eu = SUPORTE) => { await rota(env, eu, id, 'atribuir'); assert.equal((await rota(env, eu, id, 'aceitar')).status, 200); };
const vistos = (d) => d.grupo.juntos.map((j) => ({ id: j.id, ultima: j.ultima }));
const acoes = async (env, alvo) => (await env.DB.prepare("SELECT acao FROM audit_log WHERE alvo = ? AND acao LIKE 'pedido.%' ORDER BY rowid").bind(alvo).all()).results.map((r) => r.acao);

/* Três pessoas com o mesmo problema, os pedidos da Bia e do Rui juntos ao da Ana.
   Devolve: promessa de { env, A, B, C, a, b, c }. */
async function tres() {
  const env = semKanban(), A = await conta(env, 'Ana'), B = await conta(env, 'Bia'), C = await conta(env, 'Rui');
  const a = await novo(env, A, 'Não abre', 'segredo da Ana'), b = await novo(env, B, 'Fica em branco', 'segredo da Bia'), c = await novo(env, C, 'Ecrã vazio', 'segredo do Rui');
  for (const x of [b, c]) assert.equal((await rota(env, SUPORTE, x, 'juntar', { a: '#' + a.slice(0, 8).toUpperCase() })).status, 200);
  return { env, A, B, C, a, b, c };
}

describe('KAN-531: juntar e separar', () => {
  test('os pedidos juntos aparecem no principal, e o junto diz a quem está junto', async () => {
    const { env, a, b, c } = await tres();
    const d = await ver(env, SUPORTE, a);
    assert.deepEqual(d.grupo.juntos.map((j) => [j.id, j.nome, j.trecho, j.direto]).sort(), [[b, 'Bia', 'segredo da Bia', true], [c, 'Rui', 'segredo do Rui', true]].sort());
    assert.equal((await ver(env, SUPORTE, b)).grupo.principal.id, a);
    const l = (await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas&estado=abertos'))).pedidos;
    assert.equal(l.find((p) => p.id === a).juntos, 2);
    assert.equal(l.find((p) => p.id === b).junto_a, a);
  });

  test('separar deixa o pedido exatamente como estava', async () => {
    const env = semKanban(), A = await conta(env, 'Ana'), B = await conta(env, 'Bia');
    const a = await novo(env, A, 'um'), b = await novo(env, B, 'dois'), antes = await linha(env, b);
    await rota(env, SUPORTE, b, 'juntar', { a });
    assert.equal((await linha(env, b)).junto_a, a);
    assert.equal((await rota(env, SUPORTE, b, 'separar', { de: 'pedido' })).status, 200);
    assert.deepEqual(await linha(env, b), antes);
    await rota(env, SUPORTE, b, 'juntar', { a: 'KAN-12' });
    assert.equal((await linha(env, b)).cartao, 12);
    await rota(env, SUPORTE, b, 'separar', { de: 'cartao' });
    assert.deepEqual(await linha(env, b), antes);
    assert.deepEqual(await acoes(env, b), ['pedido.juntar', 'pedido.separar', 'pedido.juntar', 'pedido.separar']);
    assert.equal((await rota(env, SUPORTE, b, 'separar', { de: 'pedido' })).status, 409);
  });

  test('dois pedidos ligados ao mesmo cartão são do mesmo grupo, com os juntos a cada um', async () => {
    const { env, a, b, c } = await tres(), D = await conta(env, 'Dora'), d = await novo(env, D, 'quatro');
    for (const x of [a, d]) assert.equal((await rota(env, SUPORTE, x, 'juntar', { a: 'kan-7' })).status, 200);
    assert.deepEqual((await ver(env, SUPORTE, d)).grupo.juntos.map((j) => j.id).sort(), [a, b, c].sort());
    assert.deepEqual((await ver(env, SUPORTE, a)).grupo.juntos.map((j) => j.id).sort(), [b, c, d].sort());
  });

  test('recusa o próprio, um que já está junto, um principal com juntos, um concluído e o que não existe', async () => {
    const { env, A, a, b } = await tres(), d = await novo(env, A, 'outro'), feito = await novo(env, A, 'feito');
    await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(feito).run();
    const r = async (id, x) => (await rota(env, SUPORTE, id, 'juntar', { a: x })).status;
    assert.equal(await r(a, a), 400);
    assert.equal(await r(b, d), 409, 'já está junto a outro');
    assert.equal(await r(d, b), 409, 'junta-se ao principal, e não a um junto');
    assert.equal(await r(a, d), 409, 'um principal com juntos não se junta');
    assert.equal(await r(d, feito), 409);
    assert.equal(await r(feito, a), 409);
    assert.equal(await r(d, 'ffffffff'), 404);
    assert.equal(await r(d, 'qualquer coisa'), 400);
    assert.equal((await linha(env, d)).junto_a, null);
  });

  test('só quem vê os pedidos das pessoas os junta, e os erros não se juntam', async () => {
    const env = semKanban(), A = await conta(env, 'Ana'), a = await novo(env, A, 'um'), b = await novo(env, A, 'dois');
    for (const eu of [ADMIN, DEV]) for (const acao of ['juntar', 'separar', 'enviar-a-todos']) assert.equal((await rota(env, eu, b, acao, { a, texto: 'x' })).status, 403, eu.papel + ' ' + acao);
    await env.DB.prepare("UPDATE tickets SET category = 'client' WHERE id = ?").bind(a).run();
    assert.equal((await rota(env, MASTER, a, 'juntar', { a: b })).status, 400);
    assert.equal((await rota(env, MASTER, b, 'juntar', { a })).status, 404);
  });

  test('sem auditoria não se junta', async () => {
    const env = semKanban(), A = await conta(env, 'Ana'), a = await novo(env, A, 'um'), b = await novo(env, A, 'dois');
    await env.DB.prepare('DROP TABLE audit_log').run();
    assert.equal((await rota(env, SUPORTE, b, 'juntar', { a })).status, 500);
    assert.equal((await linha(env, b)).junto_a, null);
  });

  test('no dev, um cartão que não existe recusa-se', async () => {
    const env = ambiente({ ENV_NAME: 'dev' }), A = await conta(env, 'Ana'), a = await novo(env, A, 'um');
    assert.equal((await rota(env, MASTER, a, 'juntar', { a: 'KAN-9999' })).status, 404);
  });

  test('a conta do principal apagada separa os que lhe estavam juntos', async () => {
    const { env, A, a, b } = await tres();
    await purgeAccount(env, A.id);
    assert.equal(await linha(env, a), null);
    assert.equal((await linha(env, b)).junto_a, null);
  });

  test('o número de um cartão escrito de várias maneiras', () => {
    assert.deepEqual(['KAN-12', 'kan 12', '12', 'KAN-0', '#12', '1a2b3c4d', ''].map(numeroDoCartao), [12, 12, 12, null, null, null, null]);
  });
});

describe('KAN-531: o que a pessoa vê', () => {
  test('nenhuma pessoa recebe nada dos outros pedidos, nem que o dela está junto', async () => {
    const { env, A, B, a, b } = await tres();
    for (const [quem, outro] of [[A, /Bia|Rui/], [B, /Ana|Rui/]]) {
      const t = JSON.stringify(await resp(pedir(env, quem, '/api/tickets')));
      assert.doesNotMatch(t, outro); assert.doesNotMatch(t, /junto_a|cartao|grupo/);
      assert.ok(!t.includes(quem === A ? b : a));
    }
  });
});

describe('KAN-531: enviar a todos', () => {
  const rede = globalThis.fetch;
  afterEach(() => { globalThis.fetch = rede; });

  test('cada pessoa recebe a resposta no pedido dela e por email, e os pedidos ficam concluídos', async () => {
    const { env, A, B, a, b, c } = await tres(), emails = [];
    await aceite(env, a);
    env.RESEND_API_KEY = ['re', 'teste'].join('_');
    globalThis.fetch = async (u, o) => { emails.push(JSON.parse(o.body)); return new Response('{}'); };
    await env.DB.prepare("UPDATE tickets SET draft_reply = 'x', draft_at = 1").run();
    const r = await rota(env, SUPORTE, a, 'enviar-a-todos', { texto: 'Já está corrigido.', ultima: '', vistos: vistos(await ver(env, SUPORTE, a)) });
    assert.deepEqual([r.status, r.enviados, r.porEnviar], [200, 3, []]);
    for (const id of [a, b, c]) {
      const t = await linha(env, id);
      assert.deepEqual([t.status, t.reply, t.draft_reply, t.assignee, !!t.accepted_at], ['concluido', 'Já está corrigido.', null, 's1', true], id);
    }
    for (const q of [A, B]) assert.match(JSON.stringify(await resp(pedir(env, q, '/api/tickets'))), /Já está corrigido/);
    assert.deepEqual(emails.map((e) => e.to.length), [1, 1, 1]);
    const daBia = emails.find((e) => e.to[0] === B.email);
    assert.match(daBia.text, /Fica em branco/);
    assert.doesNotMatch(daBia.text, /Não abre|Ecrã vazio|segredo|Ana|Rui/);
    assert.deepEqual(await acoes(env, b), ['pedido.juntar', 'pedido.fechar']);
    assert.ok((await acoes(env, a)).includes('pedido.enviar-a-todos'));
  });

  test('o pedido em que a pessoa escreveu entretanto fica por enviar, e diz-se qual', async () => {
    const { env, B, a, b, c } = await tres(); await aceite(env, a);
    const v = vistos(await ver(env, SUPORTE, a));
    await resp(pedir(env, B, '/api/tickets/' + b + '/mensagens', 'POST', { texto: 'Afinal é outra coisa.' }));
    const r = await rota(env, SUPORTE, a, 'enviar-a-todos', { texto: 'Feito.', ultima: '', vistos: v });
    assert.deepEqual([r.enviados, r.porEnviar.map((p) => p.id)], [2, [b]]);
    assert.equal((await linha(env, b)).status, 'criado'); assert.equal((await linha(env, b)).reply, null);
    assert.equal((await linha(env, c)).status, 'concluido');
  });

  test('se foi a pessoa do pedido aberto que escreveu, não sai nenhuma', async () => {
    const { env, A, a, b } = await tres(); await aceite(env, a);
    const v = vistos(await ver(env, SUPORTE, a));
    await resp(pedir(env, A, '/api/tickets/' + a + '/mensagens', 'POST', { texto: 'Mais uma coisa.' }));
    const r = await rota(env, SUPORTE, a, 'enviar-a-todos', { texto: 'Feito.', ultima: '', vistos: v });
    assert.deepEqual([r.status, r.erro], [409, 'mensagem-nova']);
    assert.equal((await linha(env, b)).reply, null);
  });

  test('um pedido que se juntou depois de a janela abrir, ou que se separou, não recebe', async () => {
    const { env, a, b, c } = await tres(), D = await conta(env, 'Dora'), d = await novo(env, D, 'tarde'); await aceite(env, a);
    const v = vistos(await ver(env, SUPORTE, a));
    await rota(env, SUPORTE, d, 'juntar', { a }); await rota(env, SUPORTE, c, 'separar', { de: 'pedido' });
    const r = await rota(env, SUPORTE, a, 'enviar-a-todos', { texto: 'Feito.', ultima: '', vistos: v });
    assert.deepEqual([r.enviados, r.porEnviar.map((p) => p.id)], [2, [d]]);
    assert.equal((await linha(env, c)).reply, null); assert.equal((await linha(env, b)).status, 'concluido');
  });

  test('só com o pedido tomado e aceite, com texto e com outros por concluir', async () => {
    const { env, a, b, c } = await tres(), corpo = { texto: 'Feito.', ultima: '', vistos: [{ id: b, ultima: '' }] };
    assert.equal((await rota(env, SUPORTE, a, 'enviar-a-todos', corpo)).status, 409);
    await aceite(env, a);
    assert.equal((await rota(env, SUPORTE, a, 'enviar-a-todos', Object.assign({}, corpo, { texto: ' ' }))).status, 400);
    for (const x of [b, c]) await rota(env, SUPORTE, x, 'separar', { de: 'pedido' });
    assert.equal((await rota(env, SUPORTE, a, 'enviar-a-todos', corpo)).status, 409);
    assert.equal((await linha(env, b)).reply, null, 'um id que não é do grupo não recebe, mesmo que se peça');
  });

  test('quem já foi recusado ou concluído não recebe outra vez, e um decidido mantém quem o decidiu', async () => {
    const { env, a, b, c } = await tres(); await aceite(env, a); await aceite(env, c, MASTER);
    await rota(env, MASTER, b, 'atribuir'); await rota(env, MASTER, b, 'recusar', { texto: 'Não.' });
    const r = await rota(env, SUPORTE, a, 'enviar-a-todos', { texto: 'Feito.', ultima: '', vistos: vistos(await ver(env, SUPORTE, a)) });
    assert.equal(r.enviados, 2);
    assert.equal((await linha(env, b)).reply, 'Não.');
    assert.deepEqual([(await linha(env, c)).assignee, (await linha(env, c)).accepted_by], ['m1', 'm1']);
  });

  test('um grupo maior do que o teto recusa-se inteiro', async () => {
    const { env, a } = await tres(); await aceite(env, a);
    const D = await conta(env, 'Dora');
    for (let i = 0; i < MAX_JUNTOS; i++) await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at, junto_a) VALUES (?, ?, 'problema', 's', '', 'criado', 'user', 1, 1, ?)").bind('x' + i, D.id, a).run();
    const r = await rota(env, SUPORTE, a, 'enviar-a-todos', { texto: 'Feito.', ultima: '', vistos: vistos(await ver(env, SUPORTE, a)) });
    assert.equal(r.status, 409); assert.equal((await linha(env, a)).reply, null);
  });
});

describe('KAN-531: a resposta proposta quando o cartão chega à produção', () => {
  const correr = async (env, p) => { for (const i of passosDaProposta(p)) await env.DB.prepare(i.sql).bind(...i.params).run(); };

  test('fica em todos os pedidos ligados, por enviar, e em mais nenhum', async () => {
    const { env, a, b, c } = await tres(), D = await conta(env, 'Dora'), d = await novo(env, D, 'outro'), e = await novo(env, D, 'solto');
    await aceite(env, a); await rota(env, SUPORTE, d, 'juntar', { a: 'KAN-7' });
    await correr(env, { cartao: 7, origem: a, texto: propostaDaVersao(157), agora: 50 });
    for (const id of [a, b, c, d]) {
      const t = await linha(env, id);
      assert.match(t.draft_reply, /versão 157/, id); assert.equal(t.reply, null); assert.notEqual(t.status, 'concluido');
    }
    assert.equal((await linha(env, a)).status, 'resolucao'); assert.equal((await linha(env, b)).status, 'criado', 'um por decidir continua por decidir');
    assert.equal((await linha(env, e)).draft_reply, null);
    assert.deepEqual((await ver(env, SUPORTE, a)).grupo.juntos.map((j) => j.id).sort(), [b, c, d].sort(), 'o de origem fica no grupo do cartão');
    assert.ok((await acoes(env, d)).includes('pedido.propor'));
  });

  test('o fechar do promove escreve-a pelo scripts/ticket.mjs, com o texto de cada cartão ou o geral', async () => {
    const { env, a, b, c } = await tres(), D = await conta(env, 'Dora'), d = await novo(env, D, 'outro');
    await rota(env, SUPORTE, d, 'juntar', { a: 'KAN-7' });
    const executar = (alvo, sqls) => sqls.map((s) => (/^SELECT/.test(s) ? env.DB._db.prepare(s).all() : (env.DB._db.exec(s), [])));
    const r = proporAosLigados('local', [{ numero: 9, origem: a }, { numero: 7, origem: '', texto: "D'agora em diante, abre." }, { numero: 5, origem: 'nenhum' }], 157, { executar, agora: () => 1000 });
    assert.deepEqual(r, [{ numero: 9, pedidos: 3 }, { numero: 7, pedidos: 1 }]);
    for (const id of [a, b, c]) assert.match((await linha(env, id)).draft_reply, /versão 157/);
    assert.equal((await linha(env, d)).draft_reply, "D'agora em diante, abre.");
  });

  test('não toca nos concluídos nem nos recusados, e só passa por cima de outra proposta quando se pede', async () => {
    const { env, a, b, c } = await tres();
    await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(b).run();
    await env.DB.prepare("UPDATE tickets SET draft_reply = 'à mão', draft_at = 1 WHERE id = ?").bind(c).run();
    await correr(env, { cartao: 7, origem: a, texto: 'geral', agora: 50 });
    assert.deepEqual([(await linha(env, a)).draft_reply, (await linha(env, b)).draft_reply, (await linha(env, c)).draft_reply], ['geral', null, 'à mão']);
    await correr(env, { cartao: 7, origem: a, texto: 'deste cartão', agora: 60, porCima: true });
    assert.equal((await linha(env, c)).draft_reply, 'deste cartão');
  });
});
