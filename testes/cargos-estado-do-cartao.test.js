// Em que ponto está o cartão de um pedido, visto do back office de produção
// (KAN-504, worker/src/lib/cartoes-da-equipa.js). Dois ambientes, cada um com a
// sua base, e a da equipa comum: o dev move os cartões no quadro dele, e a
// produção lê a coluna em palavras de quem atende.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { passarCartoes, pontoDoCartao, pontoDoPedido, avisarProducao, DIAS_DEPOIS_DE_PRODUCAO } from '../worker/src/lib/cartoes-da-equipa.js';
import { COLUNAS_FIXAS } from '../worker/src/lib/kanban.js';
import { ambiente, conta } from './lib/api.js';
import { baseDaEquipa } from './lib/bd.js';
import { MASTER, ADMIN, SUPORTE, DEV, chamar, corpoDe } from './lib/equipa.js';

const DIA = 86400000;
const erroDeSempre = console.error;
afterEach(() => { console.error = erroDeSempre; });
const P = (id, acao) => '/api/equipa/pedidos/' + id + (acao ? '/' + acao : '');
const C = (n, resto) => '/api/equipa/kanban/cartoes/KAN-' + n + (resto || '');

/* Os dois ambientes, com um pedido de ajuda e uma sugestão em cada base e um
   cartão no quadro do dev por cada um dos da produção, como o
   scripts/kanban.mjs sincronizar os cria.
   Devolve: promessa de { prod, dev, equipa }. */
async function cenario() {
  const equipa = baseDaEquipa();
  const prod = ambiente({ ENV_NAME: undefined, EQUIPA_DB: equipa }), dev = ambiente({ ENV_NAME: 'dev', EQUIPA_DB: equipa });
  const ana = await conta(prod, 'Ana Prova');
  for (const [id, kind] of [['ajuda-1', 'problema'], ['sugestao-1', 'sugestao'], ['sem-cartao', 'problema']]) await pedido(prod, ana.id, id, kind);
  await cartao(dev, 901, 'ajuda-1');
  await cartao(dev, 902, 'sugestao-1');
  await cartao(dev, 903, null);
  return { prod, dev, equipa, ana };
}
const pedido = (env, uid, id, kind) => env.DB.prepare(
  "INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES (?, ?, ?, ?, 'O texto.', 'criado', 'user', 1, 1)"
).bind(id, uid, kind, 'Assunto ' + id).run();
const cartao = (env, numero, origem) => env.DB.prepare(
  `INSERT INTO kanban_cartoes (id, numero, titulo, tipo, prioridade, coluna_id, posicao, relator_id, relator_nome, origem_tipo, origem_id, created_at, updated_at)
   VALUES (?, ?, 'Um segredo no título', 'tarefa', 3, 'a-fazer', ?, 'm1', 'Mestre', ?, ?, 1, 1)`
).bind('c' + numero, numero, numero, origem ? 'pedido' : null, origem).run();
const linhas = async (equipa) => (await equipa.prepare('SELECT numero, coluna, pedido_id FROM cartoes_do_kanban ORDER BY numero').all()).results.map((l) => ({ ...l }));
const abre = async (env, eu, id) => corpoDe(await chamar(env, eu, 'GET', P(id)));
const move = async (dev, n, coluna) => assert.equal((await chamar(dev, MASTER, 'POST', C(n, '/mover'), { coluna_id: coluna, indice: 0 })).status, 200, coluna);

describe('KAN-504: o ponto em que está o cartão, em produção', () => {
  // o que cada coluna diz a quem atende, e se já se pode responder
  const DIZ = {
    'a-fazer': 'À espera', 'auto-tests': 'Em curso', 'human-tests': 'Em testes', staging: 'Pronto para a próxima versão', concluido: 'Em produção', 'para-depois': 'À espera', adiado: 'À espera',
  };

  test('mover o cartão no dev muda a linha do pedido na produção, em cada coluna', async () => {
    const { prod, dev } = await cenario();
    for (const [coluna, nome] of [...Object.entries(DIZ), ['a-fazer', 'À espera']]) {
      await move(dev, 901, coluna === 'a-fazer' ? 'auto-tests' : 'a-fazer');
      await move(dev, 901, coluna);
      const { ponto } = await abre(prod, SUPORTE, 'ajuda-1');
      assert.deepEqual([ponto.chave, ponto.nome], ['KAN-901', nome], coluna);
      assert.equal(/Podes responder/.test(ponto.frase), coluna === 'concluido', coluna);
    }
    assert.deepEqual(COLUNAS_FIXAS.filter((c) => !DIZ[c]), [], 'uma coluna fixa nova precisa de palavras');
  });

  test('uma coluna que o master criou conta como à espera', () => {
    assert.equal(pontoDoCartao('uma-nova').nome, 'À espera');
    assert.equal(pontoDoCartao('constructor').nome, 'À espera');
  });

  test('cada cargo vê o ponto só nos pedidos que são dele', async () => {
    const { prod, dev } = await cenario();
    await passarCartoes(dev, Date.now());
    for (const [eu, ajuda, sugestao] of [[MASTER, 200, 200], [SUPORTE, 200, 403], [ADMIN, 403, 200], [DEV, 403, 403]]) {
      const a = await abre(prod, eu, 'ajuda-1'), s = await abre(prod, eu, 'sugestao-1');
      assert.deepEqual([a.status, s.status], [ajuda, sugestao], eu.nome);
      assert.deepEqual([a.ponto && a.ponto.chave, s.ponto && s.ponto.chave], [ajuda === 200 ? 'KAN-901' : undefined, sugestao === 200 ? 'KAN-902' : undefined], eu.nome);
    }
  });

  test('um pedido sem cartão não mostra a linha, e a produção não fica com o quadro', async () => {
    const { prod, dev } = await cenario();
    await passarCartoes(dev, Date.now());
    const d = await abre(prod, MASTER, 'sem-cartao');
    assert.deepEqual([d.ponto, d.cartao], [null, undefined]);
    assert.equal((await chamar(prod, MASTER, 'GET', '/api/equipa/kanban')).status, 404);
  });

  test('junto a outro pedido, ou ligado a um cartão à mão, vale o cartão desse', async () => {
    const { prod, dev, ana } = await cenario();
    await move(dev, 901, 'human-tests');
    await move(dev, 903, 'staging');
    await pedido(prod, ana.id, 'junto-1', 'problema');
    await prod.DB.prepare("UPDATE tickets SET junto_a = 'ajuda-1' WHERE id = 'junto-1'").run();
    assert.deepEqual([(await abre(prod, SUPORTE, 'junto-1')).ponto.chave, (await abre(prod, SUPORTE, 'junto-1')).ponto.nome], ['KAN-901', 'Em testes']);
    await prod.DB.prepare("UPDATE tickets SET cartao = 903 WHERE id = 'sem-cartao'").run();
    assert.equal((await abre(prod, SUPORTE, 'sem-cartao')).ponto.nome, 'Pronto para a próxima versão');
    await prod.DB.prepare("UPDATE tickets SET junto_a = 'sem-cartao' WHERE id = 'junto-1'").run();
    assert.equal((await abre(prod, SUPORTE, 'junto-1')).ponto.chave, 'KAN-903');
  });

  test('com dois cartões, vale o que está mais atrasado', async () => {
    const { prod, dev } = await cenario();
    await prod.DB.prepare("UPDATE tickets SET cartao = 903 WHERE id = 'ajuda-1'").run();
    await move(dev, 901, 'concluido');
    await move(dev, 903, 'auto-tests');
    assert.equal((await abre(prod, SUPORTE, 'ajuda-1')).ponto.nome, 'Em curso');
    await move(dev, 903, 'concluido');
    await move(dev, 901, 'para-depois');
    assert.equal((await abre(prod, SUPORTE, 'ajuda-1')).ponto.nome, 'À espera');
  });

  test('no dev a linha não aparece: o cartão está à mão', async () => {
    const { dev } = await cenario();
    const rui = await conta(dev, 'Rui Prova');
    await pedido(dev, rui.id, 'ajuda-1', 'problema');
    await passarCartoes(dev, Date.now());
    const d = await abre(dev, MASTER, 'ajuda-1');
    assert.deepEqual([d.ponto, d.cartao], [null, 'KAN-901']);
  });

  test('com a base da equipa em baixo, o pedido abre sem a linha e o cartão move-se na mesma', async () => {
    const { prod, dev } = await cenario();
    const ditos = [];
    console.error = (x) => ditos.push(String(x));
    prod.EQUIPA_DB = dev.EQUIPA_DB = { prepare() { throw new Error('em baixo'); }, batch() {} };
    assert.deepEqual([(await abre(prod, SUPORTE, 'ajuda-1')).status, (await abre(prod, SUPORTE, 'ajuda-1')).ponto], [200, null]);
    await move(dev, 901, 'staging');
    assert.ok(ditos.some((d) => /não ficou a par dos cartões/.test(d)));
    prod.EQUIPA_DB = undefined;
    assert.equal((await abre(prod, SUPORTE, 'ajuda-1')).ponto, null);
  });
});

describe('KAN-504: o que o dev escreve na base da equipa', () => {
  test('só o número, a coluna e o pedido de onde veio', async () => {
    const { dev, equipa } = await cenario();
    // o cartão de um ticket de QA não nasceu de um pedido de uma pessoa
    await dev.DB.prepare("UPDATE kanban_cartoes SET origem_tipo = 'qa', origem_id = 'qa-1' WHERE numero = 903").run();
    assert.deepEqual(await passarCartoes(dev, 5), { mudaram: 3, sairam: 0 });
    assert.deepEqual(await linhas(equipa), [
      { numero: 901, coluna: 'a-fazer', pedido_id: 'ajuda-1' }, { numero: 902, coluna: 'a-fazer', pedido_id: 'sugestao-1' }, { numero: 903, coluna: 'a-fazer', pedido_id: null },
    ]);
    assert.ok(!JSON.stringify((await equipa.prepare('SELECT * FROM cartoes_do_kanban').all()).results).includes('segredo'));
  });

  test('só escreve o que mudou, e um cartão removido sai e volta com ele', async () => {
    const { dev, equipa } = await cenario();
    await passarCartoes(dev, 5);
    assert.deepEqual(await passarCartoes(dev, 6), { mudaram: 0, sairam: 0 });
    await dev.DB.prepare("UPDATE kanban_cartoes SET coluna_id = 'staging' WHERE numero = 902").run();
    assert.deepEqual(await passarCartoes(dev, 7), { mudaram: 1, sairam: 0 });
    assert.equal((await equipa.prepare('SELECT updated_at FROM cartoes_do_kanban WHERE numero = 902').first()).updated_at, 7);
    assert.equal((await chamar(dev, MASTER, 'DELETE', C(901))).status, 200);
    assert.deepEqual((await linhas(equipa)).map((l) => l.numero), [902, 903]);
    assert.equal((await chamar(dev, MASTER, 'POST', C(901, '/repor'), {})).status, 200);
    assert.deepEqual((await linhas(equipa)).map((l) => l.numero), [901, 902, 903]);
  });

  test('um cartão sai 180 dias depois de chegar a Produção; em Staging fica', async () => {
    const { dev, equipa } = await cenario();
    assert.equal(DIAS_DEPOIS_DE_PRODUCAO, 180);
    await dev.DB.prepare("UPDATE kanban_cartoes SET coluna_id = 'concluido', concluido_at = ? WHERE numero = 901").bind(DIA).run();
    await dev.DB.prepare("UPDATE kanban_cartoes SET coluna_id = 'staging', concluido_at = ? WHERE numero = 902").bind(DIA).run();
    await passarCartoes(dev, 181 * DIA);
    assert.equal((await linhas(equipa)).length, 3);
    await passarCartoes(dev, 181 * DIA + 1);
    assert.deepEqual((await linhas(equipa)).map((l) => l.numero), [902, 903]);
  });

  test('aceitar e concluir um pedido no dev também passa o cartão', async () => {
    const { dev, equipa } = await cenario();
    const rui = await conta(dev, 'Rui Prova');
    await pedido(dev, rui.id, 'do-dev', 'problema');
    for (const [a, corpo] of [['atribuir', {}], ['aceitar', {}]]) assert.equal((await chamar(dev, MASTER, 'POST', P('do-dev', a), corpo)).status, 200);
    const meu = async () => (await linhas(equipa)).filter((l) => l.pedido_id === 'do-dev').map((l) => l.coluna);
    assert.deepEqual(await meu(), ['a-fazer']);
    assert.equal((await chamar(dev, MASTER, 'POST', P('do-dev', 'fechar'), { texto: 'Feito.' })).status, 200);
    assert.deepEqual(await meu(), ['staging']);
  });

  test('ler o quadro não escreve, e um movimento recusado também não', async () => {
    const { dev, equipa } = await cenario();
    await chamar(dev, MASTER, 'GET', '/api/equipa/kanban');
    assert.equal((await chamar(dev, MASTER, 'POST', C(901, '/mover'), { coluna_id: 'nao-existe' })).status >= 400, true);
    assert.deepEqual(await linhas(equipa), []);
  });

  test('a produção nunca escreve aqui, e com o contexto de execução quem mexe não espera', async () => {
    const { prod, dev, equipa } = await cenario();
    assert.equal(await passarCartoes(prod, 5), null);
    assert.equal(await passarCartoes({ ...dev, EQUIPA_DB: undefined }, 5), null);
    assert.deepEqual(await linhas(equipa), []);
    const espera = [];
    await avisarProducao(dev, { waitUntil: (p) => espera.push(p) });
    assert.equal(espera.length, 1);
    await Promise.all(espera);
    assert.equal((await linhas(equipa)).length, 3);
    // sem a ligação não há o que ler, e não é uma falha para registar
    const ditos = [];
    console.error = (x) => ditos.push(x);
    assert.equal(await pontoDoPedido({ ...prod, EQUIPA_DB: undefined }, { id: 'ajuda-1' }), null);
    assert.deepEqual(ditos, []);
  });

  test('o cron da hora certa apanha o que o scripts/kanban.mjs moveu', () => {
    assert.match(fs.readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8'), /await passarCartoes\(env, event\.scheduledTime/);
  });
});
