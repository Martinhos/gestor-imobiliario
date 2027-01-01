// A caixa dos pedidos de ajuda no back office (KAN-532): de quem é a vez em
// cada pedido, há quanto tempo espera, a ordem e os filtros de quem o tomou
// (lib/caixa-pedidos.js e equipa-api.js). O prazo da primeira resposta conta
// dias úteis em Lisboa, sem os fins de semana.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { MASTER, SUPORTE, chamar, corpoDe } from './lib/equipa.js';
import { depoisDeDiasUteis, vezDoPedido, ordenarCaixa } from '../worker/src/lib/caixa-pedidos.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { CSS_EQUIPA } from '../worker/src/equipa-vista.js';

const DIA = 86400000;
const t = (iso) => Date.parse(iso);

describe('KAN-532: os dias úteis contam-se em Lisboa', () => {
  const casos = [
    ['uma terça às 10h: quarta às 10h', '2026-12-01T10:00:00Z', '2026-12-02T10:00:00Z'],
    ['uma sexta à tarde: segunda à mesma hora', '2026-12-04T15:30:00Z', '2026-12-07T15:30:00Z'],
    ['um sábado: começa na segunda às 00:00', '2026-12-05T11:00:00Z', '2026-12-08T00:00:00Z'],
    ['um domingo à noite: o mesmo', '2026-12-06T23:59:59Z', '2026-12-08T00:00:00Z'],
    ['no verão, sexta às 23:30 em UTC já é sábado em Lisboa', '2026-07-03T23:30:00Z', '2026-07-06T23:00:00Z'],
    ['a hora muda no fim de semana: sexta às 10h em Lisboa, segunda às 10h em Lisboa', '2026-10-23T09:00:00Z', '2026-10-26T10:00:00Z'],
  ];
  for (const [nome, de, ate] of casos) {
    test(nome, () => assert.equal(new Date(depoisDeDiasUteis(t(de), 1)).toISOString(), new Date(t(ate)).toISOString()));
  }
});

describe('KAN-532: de quem é a vez', () => {
  const agora = t('2026-12-02T10:00:00Z'), chegou = t('2026-12-01T10:00:00Z');
  const vez = (o, em) => vezDoPedido(Object.assign({ status: 'criado', created_at: chegou, updated_at: chegou + 5, reply: null, ultima_de: null, ultima_em: null, espera_em: null }, o), em || agora);

  test('um pedido novo espera por nós desde que chegou', () => assert.deepEqual(vez({}), { vez: 'nossa', desde: chegou, atrasado: false }));
  test('a fronteira do prazo: a 1 dia útil ainda não passou, um milésimo depois passou', () => {
    assert.equal(vez({}, agora).atrasado, false);
    assert.equal(vez({}, agora + 1).atrasado, true);
  });
  test('depois de respondermos, espera pela pessoa, e já não há atraso', () => {
    assert.deepEqual(vez({ reply: 'x', ultima_de: 'resposta', ultima_em: 7 }, agora + 9 * DIA), { vez: 'pessoa', desde: 7, atrasado: false });
  });
  test('a pessoa voltou a escrever: a vez é nossa desde a primeira mensagem sem resposta; a primeira resposta já foi dada', () => {
    assert.deepEqual(vez({ reply: 'x', ultima_de: 'pessoa', ultima_em: 9, espera_em: 8 }, agora + 9 * DIA), { vez: 'nossa', desde: 8, atrasado: false });
  });
  test('a pessoa acrescentou sem ter tido resposta: espera desde o pedido, e o prazo também', () => {
    assert.deepEqual(vez({ ultima_de: 'pessoa', ultima_em: agora }, agora + 1), { vez: 'nossa', desde: chegou, atrasado: true });
  });
  test('uma resposta de antes do fio também passa a vez à pessoa', () => assert.deepEqual(vez({ reply: 'x' }), { vez: 'pessoa', desde: chegou + 5, atrasado: false }));
  test('um concluído não espera por ninguém', () => assert.deepEqual(vez({ status: 'concluido' }, agora + 9 * DIA), { vez: '', desde: null, atrasado: false }));

  test('a ordem: nós primeiro, depois a pessoa, e no fim os concluídos', () => {
    const l = [{ id: 'f1', vez: '', desde: null, updated_at: 1 }, { id: 'p2', vez: 'pessoa', desde: 8 }, { id: 'n2', vez: 'nossa', desde: 9 }, { id: 'f2', vez: '', desde: null, updated_at: 5 }, { id: 'p1', vez: 'pessoa', desde: 2 }, { id: 'n1', vez: 'nossa', desde: 3 }];
    assert.deepEqual(ordenarCaixa(l).map((p) => p.id), ['n1', 'n2', 'p1', 'p2', 'f2', 'f1']);
  });
});

/* Um pedido novo, com a hora a que chegou.
   Recebe: env; quem — a conta; assunto; ha — há quantos ms chegou.
   Devolve: promessa do id. */
async function pedido(env, quem, assunto, ha) {
  const r = await resp(pedir(env, quem, '/api/tickets', 'POST', { subject: assunto, body: 'x' }));
  await env.DB.prepare('UPDATE tickets SET created_at = ?, updated_at = ? WHERE id = ?').bind(Date.now() - ha, Date.now() - ha, r.id).run();
  return r.id;
}
const agir = async (env, eu, id, acao, corpo) => assert.equal((await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {})).status, 200, acao);
// a caixa (env, eu, query): promessa da lista dos pedidos
const caixa = async (env, eu, q) => (await corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas&estado=' + (q === undefined ? 'abertos' : q)))).pedidos;

describe('KAN-532: a lista do back office', () => {
  test('abre com os que esperam por nós, do mais antigo ao mais novo, e cada linha diz de quem é a vez', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const novo = await pedido(env, A, 'novo', 1000), respondido = await pedido(env, A, 'respondido', 9 * DIA), velho = await pedido(env, A, 'velho', 8 * DIA), voltou = await pedido(env, A, 'voltou', 20 * DIA);
    for (const id of [respondido, voltou]) { await agir(env, SUPORTE, id, 'atribuir'); await agir(env, SUPORTE, id, 'aceitar'); await agir(env, SUPORTE, id, 'responder', { texto: 'Estamos a ver.' }); }
    await resp(pedir(env, A, '/api/tickets/' + voltou + '/mensagens', 'POST', { texto: 'Ainda.' }));
    const l = await caixa(env, MASTER);
    assert.deepEqual(l.map((p) => [p.subject, p.vez, p.atrasado]), [['velho', 'nossa', true], ['novo', 'nossa', false], ['voltou', 'nossa', false], ['respondido', 'pessoa', false]]);
    assert.equal(l[1].id, novo); assert.equal(l[0].id, velho);
  });

  test('em Todos, os concluídos vão no fim, sem espera', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const feito = await pedido(env, A, 'feito', 30 * DIA); await pedido(env, A, 'aberto', DIA);
    await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(feito).run();
    assert.deepEqual((await caixa(env, MASTER, '')).map((p) => [p.subject, p.vez]), [['aberto', 'nossa'], ['feito', '']]);
  });

  test('«Meus» e «Sem dono» batem com quem tomou cada pedido, e juntam-se ao estado e à procura', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const meu = await pedido(env, A, 'meu', 3000), deOutro = await pedido(env, A, 'de outro', 2000); await pedido(env, A, 'de ninguém', 1000);
    await agir(env, SUPORTE, meu, 'atribuir'); await agir(env, MASTER, deOutro, 'atribuir');
    const nomes = async (q) => (await caixa(env, SUPORTE, q)).map((p) => p.subject);
    assert.deepEqual(await nomes('abertos&dono=meus'), ['meu']);
    assert.deepEqual(await nomes('abertos&dono=sem-dono'), ['de ninguém']);
    assert.deepEqual(await nomes('abertos&dono=sem-dono&q=outro'), []);
    assert.equal((await nomes('abertos&dono=outra-coisa')).length, 3);
    await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(meu).run();
    assert.deepEqual(await nomes('abertos&dono=meus'), []);
    assert.deepEqual(await nomes('&dono=meus'), ['meu']);
  });

  test('o pedido aberto diz de quem é a vez, e acompanha a resposta', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedido(env, A, 'x', 1000);
    const vez = async () => (await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + id))).vez;
    assert.equal((await vez()).vez, 'nossa');
    await agir(env, SUPORTE, id, 'atribuir'); await agir(env, SUPORTE, id, 'aceitar'); await agir(env, SUPORTE, id, 'nota', { texto: 'só nossa' });
    assert.equal((await vez()).vez, 'nossa', 'uma nota interna não passa a vez');
    await agir(env, SUPORTE, id, 'responder', { texto: 'Estamos a ver.' });
    await env.DB.prepare("UPDATE ticket_msgs SET at = 77 WHERE tipo = 'resposta'").run();
    await agir(env, SUPORTE, id, 'nota', { texto: 'outra nossa' });
    assert.deepEqual(await vez(), { vez: 'pessoa', desde: 77, atrasado: false }, 'espera desde a resposta, e não desde a nota');
  });

  test('os erros ficam como estavam: do que mudou há menos para trás, sem vez', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    for (const [id, at] of [['e1', 5], ['e2', 9], ['e3', 7]]) {
      await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES (?, ?, 'problema', ?, '', 'criado', 'client', 1, ?)").bind(id, A.id, id, at).run();
    }
    const l = (await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=erros&estado=abertos'))).pedidos;
    assert.deepEqual(l.map((p) => p.id), ['e2', 'e3', 'e1']);
    assert.ok(l.every((p) => !('vez' in p)));
  });
});

/* As funções da lista tiradas do guião, com o mínimo à volta.
   Recebe: nomes — as funções; agora — a hora do relógio.
   Devolve: o contexto, com as funções. */
function doGuiao(nomes, agora) {
  const tira = (n) => { const i = GUIAO.indexOf('function ' + n + '('), linha = GUIAO.slice(i, GUIAO.indexOf('\n', i)); return /\}$/.test(linha) ? linha : GUIAO.slice(i, GUIAO.indexOf('\n}', i) + 2); };
  const ctx = { esc: String, selo: () => '', badge: () => '', comAcao: () => '', curto: (s) => s, quando: () => 'ontem', CATS: {}, KINDS: {}, Date: { now: () => agora } };
  vm.runInNewContext(nomes.map(tira).join('\n'), ctx);
  return ctx;
}

describe('KAN-532: o que a lista mostra', () => {
  const g = doGuiao(['haQuantoEspera', 'mensagemPorLer', 'linhaPedido', 'linhasDaLista'], 10 * DIA);

  test('o tempo de espera por extenso, com o singular e o plural', () => {
    const ha = (ms) => g.haQuantoEspera(10 * DIA - ms);
    assert.deepEqual([0, 60000, 7200000, DIA, 2 * DIA + 1].map(ha), ['agora', 'espera há 1 minuto', 'espera há 2 horas', 'espera há 1 dia', 'espera há 2 dias']);
  });

  test('a linha atrasada di-lo por palavras, e não só pela cor, que o CSS da página tem', () => {
    const l = g.linhaPedido({ id: 'a', subject: 's', category: 'user', status: 'criado', vez: 'nossa', desde: 8 * DIA, atrasado: true });
    assert.match(l, /espera há 2 dias/);
    assert.match(l, /<b class="rq-atraso">sem resposta há mais de 1 dia útil<\/b>/);
    assert.doesNotMatch(g.linhaPedido({ id: 'a', subject: 's', category: 'user', status: 'criado', vez: 'nossa', desde: 8 * DIA }), /rq-atraso/);
    assert.match(g.linhaPedido({ id: 'a', subject: 's', category: 'user', status: 'concluido', vez: '', updated_at: 1 }), /ontem/);
    assert.match(CSS_EQUIPA, /\.rq-atraso\{color:var\(--danger\)/);
  });

  test('um pedido que muda de grupo à vista vai para o lugar dele pela espera', () => {
    const p = (id, desde) => ({ id, subject: id, category: 'user', status: 'criado', vez: 'pessoa', desde });
    const h = g.linhasDaLista({ tipo: 'pessoas', pedidos: [p('agora-respondido', 9), p('antigo', 2)] }, '');
    assert.ok(h.indexOf('antigo') < h.indexOf('agora-respondido'));
  });

  test('os grupos só aparecem com pedidos, e os erros não se agrupam', () => {
    const p = (id, vez) => ({ id, subject: id, category: 'user', status: vez ? 'criado' : 'concluido', vez, desde: 1 });
    const grupos = (l) => (g.linhasDaLista(l, '').match(/rq-grupo">[^<]*<span class="n">\d+/g) || []).map((s) => s.replace(/rq-grupo">|<span class="n">/g, ''));
    assert.deepEqual(grupos({ tipo: 'pessoas', pedidos: [p('a', 'nossa'), p('b', 'nossa'), p('c', '')] }), ['À espera de nós 2', 'Concluídos 1']);
    assert.deepEqual(grupos({ tipo: 'pessoas', pedidos: [p('a', 'pessoa')] }), ['À espera da pessoa 1']);
    assert.deepEqual(grupos({ tipo: 'erros', pedidos: [p('a')] }), []);
  });
});
