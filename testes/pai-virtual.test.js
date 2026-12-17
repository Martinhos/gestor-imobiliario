// O pai virtual (a decisão do Martinho, 2026-11-28, KAN-171 e KAN-174: «O pai
// é virtual. É o resultado de todos os filhos. Portanto, onde houver
// subtarefas, deve haver um "container" que é o pai»). Prova: a ordem da
// coluna do pai pelos subtickets (lib/kanban.js:colunaDoPai e o SQL de
// passosDoPaiSegue a darem o mesmo), com cada caso de Para depois; o pai em
// Para depois a seguir o Voltar e o comentário de um filho; as rotas de quem
// testa a recusarem um pai com subtickets vivos («Decide-se em cada
// subticket»), com e sem ticket de QA, e o comentário no pai a devolver os
// filhos que esperam em Human Tests (o pai segue-os; sem nenhum, fica só no
// pai); o que é do Claude e do promove a continuar (o mover do
// scripts/kanban.mjs só para a coluna do resultado, o reabrir, o comecar); o
// lugar de um cartão que se move contado sem os pais; a pesquisa pela chave
// do pai a trazer os filhos; e os contentores na pílula (web/cloud/qa.js) e
// no quadro do back office (worker/src/equipa-kanban.js) em várias colunas.
// Um cartão sem subtickets, e um pai só com Subtarefas comuns, ficam como
// sempre.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import { baseDeTeste } from './lib/bd.js';
import { ambiente } from './lib/api.js';
import { chamar, corpoDe, MASTER } from './lib/equipa.js';
import { caixa } from './lib/kanban-caixa.js';
import { carregarTudo, repor } from './arnes.js';
import {
  chaveDe, numeroDoSubticket, passosDoPaiSegue, colunaDoPai, COLUNAS_QUE_SEGUEM, PAI_VIRTUAL, colunaDepoisDoComentario, passosDoComentarioNoPai,
} from '../worker/src/lib/kanban.js';
import { principal, confereLeitura, confereAlvo, textoDoFicheiro, erroDoWrangler, mensagemPorMigrar, ErroKanban, moverEmLote, sqlMoverSeAinda, alvoDe } from '../scripts/kanban.mjs';
import { CSS_KANBAN } from '../worker/src/equipa-kanban.js';

const app = carregarTudo();
afterEach(() => repor(app));
afterEach(() => {
  vm.runInContext('qaLista={tickets:null,falhou:false,aPedir:null,colunas:null};qaAbertos=null;qaCamadaLista=null;qaCamadaTicket=null;qaOcupado={};' +
    'qaDobrasAqui={};qaGesto=null;localStorage.clear();modalStack.length=0;CW.ambiente="producao";CW.user=null;', app.__ctx);
});

/* ------------------------------- armações ------------------------------- */

let relogio = 7000000, seq = 0;

// Recebe: nada. Devolve: a base em memória (SQLite com as migrações), com o contador a zero.
function novaBase() {
  const db = baseDeTeste()._db;
  db.exec('UPDATE kanban_contador SET ultimo = 0');
  return db;
}

// Recebe: db — a base do --local. Devolve: as dependências do principal do scripts/kanban.mjs nessa base.
function deps(db) {
  return {
    ler(a, instrucoes) {
      confereLeitura(a, instrucoes);
      try { return instrucoes.map((s) => db.prepare(s).all()); } catch (e) {
        const w = erroDoWrangler(e.message);
        const x = new ErroKanban(w.tipo === 'por-migrar' ? mensagemPorMigrar(a, w.tabela) : w.mensagem);
        x.tipo = w.tipo;
        throw x;
      }
    },
    escrever(a, instrucoes) {
      confereAlvo(a);
      db.exec('BEGIN');
      try { db.exec(textoDoFicheiro(instrucoes, 'teste')); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    agora: () => (relogio += 1000),
    uuid: () => 'pv-' + String(++seq).padStart(5, '0'),
  };
}

// Recebe: argv; db. Devolve: {codigo, out, err} do scripts/kanban.mjs na base (sempre --local).
function corre(argv, db) {
  let out = '', err = '';
  const codigo = principal(argv.concat(['--local']), deps(db), { out: (x) => { out += x; }, err: (x) => { err += x; } });
  return { codigo, out, err };
}

// Recebe: db; numero; coluna; extra. Devolve: nada; insere o cartão à mão.
function poeCartao(db, numero, coluna, extra = {}) {
  const l = Object.assign({ id: 'k' + numero, numero, titulo: 'Cartão ' + numero, coluna_id: coluna, posicao: numero, relator_id: 'claude', created_at: 1, updated_at: 1 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO kanban_cartoes (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
  if (numero > 0) db.exec('UPDATE kanban_contador SET ultimo = MAX(ultimo, ' + Number(numero) + ')');
}

/* Um pai com subtickets, cada um na sua coluna.
   Recebe: db; n — o N do pai; colPai — a coluna do pai; colunas — a de cada filho (o 1, o 2…); extra — do pai.
   Devolve: nada. */
function comFilhos(db, n, colPai, colunas, extra = {}) {
  poeCartao(db, n, colPai, Object.assign({ titulo: 'O pai ' + n }, extra));
  colunas.forEach((c, i) => poeCartao(db, numeroDoSubticket(n, i + 1), c,
    { id: 'k' + n + '-' + (i + 1), sub: i + 1, tipo: 'subtarefa', pai_id: 'k' + n, titulo: 'Teste ' + (i + 1), descricao: 'O que testar: 1. a 2. b', posicao: 1000 + i }));
}

// A coluna de um cartão pela chave. Recebe: db; chave. Devolve: o id da coluna.
const colunaDe = (db, chave) => {
  const m = /^KAN-(\d+)(?:-(\d+))?$/.exec(chave);
  const n = m[2] ? numeroDoSubticket(m[1], m[2]) : Number(m[1]);
  return db.prepare('SELECT coluna_id FROM kanban_cartoes WHERE numero = ?').get(n).coluna_id;
};
// Um POST da pílula do back office. Recebe: env; caminho; corpo. Devolve: {status, …}.
const posta = (env, caminho, corpo) => chamar(env, MASTER, 'POST', '/api/equipa/qa' + caminho, corpo).then(corpoDe);

/* ------------------------------- a ordem ------------------------------- */

describe('a coluna do pai é o resultado dos filhos', () => {
  const CASOS = [
    [['human-tests', 'para-depois', 'staging'], 'human-tests', 'algum por testar agora ganha a Para depois'],
    [['para-depois', 'staging'], 'para-depois', 'os outros decididos e um para depois'],
    [['para-depois', 'adiado', 'staging'], 'para-depois', 'Para depois ganha a Adiado'],
    [['para-depois', 'concluido'], 'para-depois', 'Para depois com um já em Produção'],
    [['para-depois'], 'para-depois', 'todos para depois'],
    [['para-depois', 'a-fazer'], 'a-fazer', 'um comentado ganha a tudo'],
    [['para-depois', 'auto-tests'], 'a-fazer', 'um em Auto Tests também'],
    [['para-depois', 'em-revisao'], 'human-tests', 'uma coluna que não está na lista conta como por testar'],
    [['adiado', 'staging'], 'adiado', 'um Adiado com os outros em Staging'],
    [['adiado', 'concluido'], 'adiado', 'um Adiado com os outros em Produção'],
    [['staging', 'concluido'], 'staging', 'Staging e Produção'],
    [['staging'], 'staging', 'todos em Staging'],
    [['concluido', 'concluido'], 'concluido', 'todos em Produção'],
  ];

  test('colunaDoPai, pela ordem: A fazer, Human Tests, Para depois, Adiado, Staging, Produção', () => {
    for (const [cols, alvo, porque] of CASOS) assert.equal(colunaDoPai(cols), alvo, porque);
    assert.equal(colunaDoPai([]), null);
    assert.ok(COLUNAS_QUE_SEGUEM.includes('para-depois'), 'um pai em Para depois segue os filhos');
    assert.ok(COLUNAS_QUE_SEGUEM.includes('a-fazer') && !COLUNAS_QUE_SEGUEM.includes('auto-tests'), 'em A fazer o pai segue os filhos (KAN-171); em Auto Tests é do Claude');
    assert.equal(PAI_VIRTUAL, 'Decide-se em cada subticket');
  });

  test('o SQL do pai que segue dá o mesmo que colunaDoPai, em cada caso', () => {
    const db = novaBase();
    db.prepare("INSERT INTO kanban_colunas (id, nome, ordem, fim, fixa, created_at, updated_at) VALUES ('em-revisao', 'Em revisão', 9, 0, 0, 1, 1)").run();
    CASOS.forEach(([cols, alvo, porque], i) => {
      const n = 300 + i;
      // o pai começa numa coluna que segue e que não é a do resultado
      comFilhos(db, n, alvo === 'human-tests' ? 'para-depois' : 'human-tests', cols);
      passosDoPaiSegue('k' + n + '-1', { chave: chaveDe(numeroDoSubticket(n, 1)) }, 9).forEach((p) => db.prepare(p.sql).run(...p.params));
      assert.equal(colunaDe(db, 'KAN-' + n), alvo, porque);
    });
  });

  test('um pai em A fazer segue (KAN-171); em Auto Tests fica (é do Claude); um pai sem subtickets, ou só com Subtarefas comuns, não segue nada', () => {
    const db = novaBase();
    comFilhos(db, 400, 'a-fazer', ['staging']);
    comFilhos(db, 401, 'auto-tests', ['para-depois']);
    poeCartao(db, 402, 'human-tests');
    poeCartao(db, 403, 'staging', { id: 'k403', pai_id: 'k402', tipo: 'subtarefa' });
    ['k400-1', 'k401-1', 'k403'].forEach((id) => passosDoPaiSegue(id, { chave: 'x' }, 9).forEach((p) => db.prepare(p.sql).run(...p.params)));
    assert.deepEqual(['KAN-400', 'KAN-401', 'KAN-402'].map((k) => colunaDe(db, k)), ['staging', 'auto-tests', 'human-tests']);
  });
});

/* ---------------------- o pai segue, pelas rotas ---------------------- */

describe('o pai segue o Para depois e o Voltar dos filhos, pela pílula', () => {
  test('filhos em Human Tests, Para depois e Staging: o pai fica em Human Tests; o último para depois leva-o a Para depois; o Voltar trá-lo; o comentário leva-o a A fazer', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 600, 'human-tests', ['human-tests', 'human-tests', 'staging']);
    assert.equal((await posta(env, '/KAN-600-1/para-depois')).status, 200);
    assert.equal(colunaDe(db, 'KAN-600'), 'human-tests', 'com o KAN-600-2 ainda por testar, o pai fica');
    assert.equal((await posta(env, '/KAN-600-2/para-depois')).status, 200);
    assert.equal(colunaDe(db, 'KAN-600'), 'para-depois', 'os que sobram estão em Para depois: o pai vai para lá');
    const h = db.prepare("SELECT autor_id, antes, depois FROM kanban_historico WHERE cartao_id = 'k600' AND campo = 'coluna' ORDER BY id DESC").get();
    assert.deepEqual({ ...h }, { autor_id: 'subtickets', antes: 'human-tests', depois: 'para-depois' });
    assert.equal((await posta(env, '/KAN-600-2/voltar')).status, 200);
    assert.equal(colunaDe(db, 'KAN-600'), 'human-tests', 'o Voltar de um filho devolve o pai a Human Tests');
    const c = await posta(env, '/KAN-600-2/comentarios', { texto: 'Ainda falha no Samsung.' });
    assert.equal(c.coluna, 'a-fazer');
    assert.deepEqual(['KAN-600', 'KAN-600-2'].map((k) => colunaDe(db, k)), ['a-fazer', 'a-fazer']);
  });
});

/* ------------------------------- as recusas ------------------------------- */

describe('um pai virtual não se decide nem se move à mão', () => {
  test('na pílula (pela chave): Para depois, Voltar, Mover (o Aceitar) e Reabrir recusam-se com a frase, e nada muda', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 610, 'human-tests', ['human-tests', 'staging']);
    for (const [fim, corpo] of [['/para-depois'], ['/voltar'], ['/mover', { coluna: 'staging' }], ['/mover', { coluna: 'adiado' }], ['/reabrir']]) {
      const r = await posta(env, '/KAN-610' + fim, corpo);
      assert.equal(r.status, 409, fim);
      assert.match(r.error, /^Decide-se em cada subticket: o KAN-610 é o resultado deles e segue-os\.$/, fim);
    }
    assert.equal(colunaDe(db, 'KAN-610'), 'human-tests');
    // um filho continua a decidir-se
    assert.equal((await posta(env, '/KAN-610-1/mover', { coluna: 'staging' })).status, 200);
    assert.equal(colunaDe(db, 'KAN-610'), 'staging');
  });

  test('um pai com ticket de QA: as recusas pelo id do ticket; o comentário no pai devolve os filhos em Human Tests, e o pai e o ticket seguem-nos', async () => {
    const env = ambiente();
    const db = env.DB._db;
    db.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q620', 'U1', 'Corrido.', 'human-tests', 1, 1)");
    comFilhos(db, 620, 'human-tests', ['human-tests', 'para-depois', 'staging', 'human-tests'], { origem_tipo: 'qa', origem_id: 'q620', origem_estado: 'human-tests' });
    for (const [fim, corpo] of [['/para-depois'], ['/mover', { coluna: 'staging' }], ['/reabrir']]) {
      const r = await posta(env, '/q620' + fim, corpo);
      assert.equal(r.status, 409, fim);
      assert.match(r.error, /Decide-se em cada subticket/);
    }
    const c = await posta(env, '/q620/comentarios', { texto: 'O total ainda falha.' });
    assert.equal(c.status, 201);
    assert.equal(c.coluna, 'a-fazer');
    assert.deepEqual(['KAN-620', 'KAN-620-1', 'KAN-620-2', 'KAN-620-3', 'KAN-620-4'].map((k) => colunaDe(db, k)),
      ['a-fazer', 'a-fazer', 'para-depois', 'staging', 'a-fazer'], 'os de Human Tests voltam; o de Para depois e o aceite ficam');
    assert.equal(db.prepare("SELECT status FROM qa_tickets WHERE id = 'q620'").get().status, 'a-fazer', 'o ticket vai com o pai');
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM kanban_comentarios WHERE cartao_id = 'k620'").get().n, 1, 'o comentário fica no pai');
    const h = db.prepare("SELECT autor_id, antes, depois FROM kanban_historico WHERE cartao_id = 'k620-1' AND campo = 'coluna' ORDER BY id DESC").get();
    assert.deepEqual({ ...h }, { autor_id: 'm1', antes: 'human-tests', depois: 'a-fazer' }, 'a linha do filho assinada por quem comentou');
    const hp = db.prepare("SELECT autor_id, antes, depois FROM kanban_historico WHERE cartao_id = 'k620' AND campo = 'coluna' ORDER BY id DESC").get();
    assert.deepEqual({ ...hp }, { autor_id: 'subtickets', antes: 'human-tests', depois: 'a-fazer' }, 'o pai seguiu-os');
    const topo = db.prepare("SELECT numero FROM kanban_cartoes WHERE coluna_id = 'a-fazer' AND sub IS NOT NULL ORDER BY posicao, numero").all().map((x) => chaveDe(x.numero));
    assert.deepEqual(topo, ['KAN-620-1', 'KAN-620-4'], 'no topo de A fazer, pelo X');
    // o resolver do Claude traz o pai e os filhos de volta a Human Tests; aí, pelo quadro, o mesmo
    db.exec("UPDATE kanban_cartoes SET coluna_id = 'human-tests' WHERE id IN ('k620', 'k620-1', 'k620-4')");
    const k = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/kanban/cartoes/KAN-620/comentarios', { texto: 'E no quadro.' }));
    assert.equal(k.coluna_id, 'a-fazer');
    assert.deepEqual(['KAN-620', 'KAN-620-1', 'KAN-620-4'].map((x) => colunaDe(db, x)), ['a-fazer', 'a-fazer', 'a-fazer']);
    // a lista diz que é virtual
    const l = await chamar(env, MASTER, 'GET', '/api/equipa/qa').then(corpoDe);
    assert.equal(l.tickets.find((t) => t.cartao === 'KAN-620').virtual, true);
    assert.equal(l.tickets.find((t) => t.cartao === 'KAN-620-1').virtual, undefined);
  });

  test('no quadro: mover e arrastar o pai recusam-se; um cartão sem subtickets, e um pai só com Subtarefas comuns, movem-se como sempre', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 630, 'human-tests', ['human-tests', 'staging']);
    poeCartao(db, 631, 'human-tests');
    poeCartao(db, 632, 'human-tests');
    poeCartao(db, 633, 'a-fazer', { id: 'k633', pai_id: 'k632', tipo: 'subtarefa' });
    const mover = (k, col, indice = 0) => chamar(env, MASTER, 'POST', '/api/equipa/kanban/cartoes/' + k + '/mover', { coluna_id: col, indice }).then(corpoDe);
    const r = await mover('KAN-630', 'staging');
    assert.equal(r.status, 409);
    assert.match(r.error, /^Decide-se em cada subticket: o KAN-630 é o resultado deles e segue-os\. Move os subtickets\.$/);
    assert.equal((await mover('KAN-630', 'human-tests', 2)).status, 409, 'nem reordenar na própria coluna');
    assert.equal(colunaDe(db, 'KAN-630'), 'human-tests');
    assert.equal((await mover('KAN-631', 'staging')).status, 200);
    assert.equal((await mover('KAN-632', 'adiado')).status, 200);
    assert.deepEqual(['KAN-631', 'KAN-632'].map((k) => colunaDe(db, k)), ['staging', 'adiado']);
    assert.equal(colunaDepoisDoComentario({ coluna_id: 'human-tests' }, 'm1'), 'a-fazer', 'um cartão normal volta a A fazer');
  });

  test('o comentário no pai sem filhos em Human Tests fica só no pai; o do Claude e o da sincronização nunca movem nada', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 660, 'para-depois', ['para-depois', 'staging']);
    const c = await posta(env, '/KAN-660/comentarios', { texto: 'Fica para depois.' });
    assert.equal(c.status, 201);
    assert.equal(c.coluna, 'para-depois');
    assert.deepEqual(['KAN-660', 'KAN-660-1', 'KAN-660-2'].map((k) => colunaDe(db, k)), ['para-depois', 'para-depois', 'staging']);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM kanban_comentarios WHERE cartao_id = 'k660'").get().n, 1);
    // o Claude e a sincronização, com filhos em Human Tests
    comFilhos(db, 661, 'human-tests', ['human-tests', 'staging']);
    for (const autor of [{ id: 'claude', nome: 'Claude' }, { id: 'automatico', nome: 'Sincronização' }]) {
      passosDoComentarioNoPai({ cartao: { id: 'k661', chave: 'KAN-661' }, autor, texto: 'Nota.', uuid: 'c-' + autor.id, agora: 5 }).forEach((p) => db.prepare(p.sql).run(...p.params));
    }
    assert.deepEqual(['KAN-661', 'KAN-661-1'].map((k) => colunaDe(db, k)), ['human-tests', 'human-tests']);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM kanban_comentarios WHERE cartao_id = 'k661'").get().n, 2);
  });

  test('o lugar de um cartão que se move conta-se sem os pais virtuais da coluna (o quadro não os mostra)', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 640, 'human-tests', ['staging']);
    db.prepare("UPDATE kanban_cartoes SET posicao = 1000 WHERE id = 'k640'").run();
    poeCartao(db, 641, 'human-tests', { posicao: 2000 });
    poeCartao(db, 642, 'human-tests', { posicao: 3000 });
    poeCartao(db, 643, 'a-fazer', { posicao: 1 });
    // no quadro, Human Tests é [KAN-641, KAN-642]: o indice 1 é entre os dois
    const r = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/kanban/cartoes/KAN-643/mover', { coluna_id: 'human-tests', indice: 1 }));
    assert.equal(r.status, 200);
    const ordem = db.prepare("SELECT numero FROM kanban_cartoes WHERE coluna_id = 'human-tests' AND sub IS NULL AND id <> 'k640' ORDER BY posicao").all().map((x) => chaveDe(x.numero));
    assert.deepEqual(ordem, ['KAN-641', 'KAN-643', 'KAN-642']);
    // o GET do quadro: o pai diz quantos subtickets tem, e a coluna não o conta
    const q = await chamar(env, MASTER, 'GET', '/api/equipa/kanban').then(corpoDe);
    assert.equal(q.cartoes.find((c) => c.chave === 'KAN-640').subtickets, 1);
    assert.equal(q.cartoes.find((c) => c.chave === 'KAN-641').subtickets, 0);
    assert.equal(q.colunas.find((c) => c.id === 'human-tests').total, 3, 'o KAN-641, o KAN-642 e o KAN-643; o pai não conta');
  });

  test('a pesquisa que apanha o pai pela chave ou pelo título traz os filhos dele', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 650, 'human-tests', ['human-tests', 'para-depois'], { titulo: 'A Declaração em cartões' });
    poeCartao(db, 651, 'human-tests', { titulo: 'Outro' });
    const q = (t) => chamar(env, MASTER, 'GET', '/api/equipa/kanban', null, '?q=' + encodeURIComponent(t)).then(corpoDe).then((j) => j.cartoes.map((c) => c.chave).sort());
    assert.deepEqual(await q('KAN-650'), ['KAN-650', 'KAN-650-1', 'KAN-650-2']);
    assert.deepEqual(await q('declaração em'), ['KAN-650', 'KAN-650-1', 'KAN-650-2']);
    assert.deepEqual(await q('KAN-650-2'), ['KAN-650-2'], 'a chave de um subticket só o traz a ele');
  });
});

/* ------------------- o que é do Claude e do promove ------------------- */

describe('o scripts/kanban.mjs com um pai virtual', () => {
  test('o mover recusa levar o pai a outra coluna e diz para mover os subtickets; para a coluna do resultado (o promover.mjs fechar) passa', () => {
    const db = novaBase();
    comFilhos(db, 700, 'staging', ['staging', 'staging']);
    const r = corre(['mover', 'KAN-700', 'concluido'], db);
    assert.equal(r.codigo, 1);
    assert.match(r.err, /Decide-se em cada subticket: o KAN-700 tem 2 subtickets \(KAN-700-1, KAN-700-2\) e é o resultado deles\. Move os subtickets \(node scripts\/kanban\.mjs mover KAN-700-1 <coluna> --local\); não mexi em nada\./);
    assert.equal(colunaDe(db, 'KAN-700'), 'staging');
    // como o fechar faz: os subtickets primeiro, e o pai segue-os; o mover do pai a seguir só o confirma lá
    assert.equal(corre(['mover', 'KAN-700-1', 'concluido'], db).codigo, 0);
    assert.equal(colunaDe(db, 'KAN-700'), 'staging');
    assert.match(corre(['mover', 'KAN-700-2', 'concluido'], db).out, /O pai KAN-700 seguiu os subtickets: «Staging» → «Produção»/);
    const fim = corre(['mover', 'KAN-700', 'concluido'], db);
    assert.equal(fim.codigo, 0, fim.err);
    assert.equal(colunaDe(db, 'KAN-700'), 'concluido');
  });

  test('o moverEmLote (o fechar): três chamadas ao wrangler; os subtickets levam o pai na mesma escrita, sem a linha «coluna» duas vezes; o pai que os filhos não levam fica, e diz-se', () => {
    const db = novaBase();
    comFilhos(db, 720, 'staging', ['staging', 'staging']);
    comFilhos(db, 730, 'staging', ['staging', 'para-depois']);
    poeCartao(db, 740, 'staging');
    poeCartao(db, 741, 'concluido', { posicao: 5 });
    let leituras = 0, escritas = 0;
    const d = deps(db);
    const contadas = Object.assign({}, d, { ler: (a, i) => { leituras++; return d.ler(a, i); }, escrever: (a, i) => { escritas++; return d.escrever(a, i); } });
    const r = moverEmLote(['KAN-720-1', 'KAN-720-2', 'KAN-720', 'KAN-730', 'KAN-740', 'KAN-799'], 'concluido', true, contadas);
    assert.deepEqual([leituras, escritas], [2, 1], 'lê, escreve uma vez, e lê para confirmar');
    assert.equal(r.coluna.id, 'concluido');
    assert.deepEqual(r.movidos, ['KAN-720-1', 'KAN-720-2', 'KAN-720', 'KAN-740']);
    assert.deepEqual(r.falhados.map((x) => x.chave), ['KAN-799', 'KAN-730']);
    assert.match(r.falhados[0].razao, /não está no quadro/);
    assert.match(r.falhados[1].razao, new RegExp('^' + PAI_VIRTUAL + ': tem 2 subtickets \\(KAN-730-1, KAN-730-2\\)'));
    for (const k of ['KAN-720', 'KAN-720-1', 'KAN-720-2', 'KAN-740']) assert.equal(colunaDe(db, k), 'concluido', k);
    assert.equal(colunaDe(db, 'KAN-730'), 'staging');
    const linhas = (id) => db.prepare("SELECT COUNT(*) AS n FROM kanban_historico WHERE cartao_id = ? AND campo = 'coluna'").get(id).n;
    assert.equal(linhas('k720'), 1, 'o pai seguiu os filhos, e o mover dele não escreveu outra linha');
    assert.equal(linhas('k740'), 1);
    const topo = db.prepare("SELECT numero FROM kanban_cartoes WHERE coluna_id = 'concluido' ORDER BY posicao LIMIT 1").get().numero;
    assert.equal(topo, 740, 'o último do lote fica no topo, como um a um');
    assert.ok(db.prepare("SELECT concluido_at FROM kanban_cartoes WHERE id = 'k740'").get().concluido_at > 0);
    // sem nada a mover, não escreve
    const vazio = moverEmLote(['KAN-799'], 'concluido', true, contadas);
    assert.deepEqual([vazio.movidos, escritas], [[], 1]);
  });

  test('o sqlMoverSeAinda não mexe num cartão que mudou de coluna depois de lido (nem histórico, nem rasto)', () => {
    const db = novaBase();
    poeCartao(db, 750, 'staging');
    const lido = { id: 'k750', chave: 'KAN-750', coluna_id: 'staging' };
    db.exec("UPDATE kanban_cartoes SET coluna_id = 'adiado' WHERE id = 'k750'");
    const rasto = () => db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE alvo = 'KAN-750'").get().n;
    deps(db).escrever(alvoDe(true), sqlMoverSeAinda(lido, { id: 'concluido', fim: true }, 123));
    assert.equal(colunaDe(db, 'KAN-750'), 'adiado');
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM kanban_historico WHERE cartao_id = 'k750'").get().n, 0);
    assert.equal(rasto(), 0);
    // ainda onde foi lido: vai, com uma linha de cada
    db.exec("UPDATE kanban_cartoes SET coluna_id = 'staging' WHERE id = 'k750'");
    deps(db).escrever(alvoDe(true), sqlMoverSeAinda(lido, { id: 'concluido', fim: true }, 124));
    assert.equal(colunaDe(db, 'KAN-750'), 'concluido');
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM kanban_historico WHERE cartao_id = 'k750'").get().n, 1);
    assert.equal(rasto(), 1);
  });

  test('o reabrir e o comecar continuam a mexer no pai (são do Claude)', () => {
    const db = novaBase();
    comFilhos(db, 710, 'human-tests', ['human-tests', 'staging']);
    const re = corre(['reabrir', 'KAN-710'], db);
    assert.equal(re.codigo, 0, re.err);
    assert.equal(colunaDe(db, 'KAN-710'), 'a-fazer');
    const co = corre(['comecar', 'KAN-710'], db);
    assert.equal(co.codigo, 0, co.err);
    assert.equal(colunaDe(db, 'KAN-710'), 'auto-tests');
  });
});

/* ------------------------------ a pílula ------------------------------ */

// as colunas do kanban como o GET /api/qa as manda
const COLUNAS = [
  { id: 'a-fazer', nome: 'A fazer', fim: false }, { id: 'auto-tests', nome: 'Auto Tests', fim: false },
  { id: 'human-tests', nome: 'Human Tests', fim: false }, { id: 'staging', nome: 'Staging', fim: true },
  { id: 'adiado', nome: 'Adiado', fim: true }, { id: 'concluido', nome: 'Produção', fim: true },
  { id: 'para-depois', nome: 'Para depois', fim: false },
];
// um cartão da pílula sem ticket de QA
const K = (id, o = {}) => Object.assign({ id, cartao: id, ticket: false, tipo: 'erro', titulo: 'Título ' + id, body: '', prioridade: 3, status: 'human-tests',
  resolution: null, resolved_at: 10, created_at: 1, updated_at: 1, imagem: false, anexos: 0, autor: { id: 'm1', nome: 'Mestre', email: '', discord: null } }, o);
// um subticket KAN-N-X
const S = (pai, x, o = {}) => K(pai + '-' + x, Object.assign({ tipo: 'subtarefa', sub: x, pai: { cartao: pai, titulo: 'O pai ' + pai } }, o));

/* A lista da pílula com um pai de três filhos (Human Tests, Para depois, Staging) e um ticket solto. Devolve: nada. */
async function listaComPai() {
  const ts = [
    K('KAN-90', { titulo: 'O pai KAN-90', virtual: true, subtickets: [
      { cartao: 'KAN-90-1', titulo: 'Título KAN-90-1', status: 'human-tests' }, { cartao: 'KAN-90-2', titulo: 'Título KAN-90-2', status: 'para-depois' },
      { cartao: 'KAN-90-3', titulo: 'Título KAN-90-3', status: 'staging' }] }),
    S('KAN-90', 1, { resolved_at: 30 }), S('KAN-90', 2, { status: 'para-depois', resolved_at: 29, veioDe: 'human-tests' }), S('KAN-90', 3, { status: 'staging', resolved_at: 28 }),
    K('KAN-91', { resolved_at: 50 }),
  ];
  app.api = (m, p) => Promise.resolve(m === 'GET' && p === '/api/qa' ? { colunas: COLUNAS, tickets: ts } : m === 'GET' ? { comentarios: [], anexos: [] } : { ok: true });
  app.CW.ambiente = 'percurso';
  app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
  await app.qaCarregar();
}

describe('na pílula, o pai é o contentor dos filhos', () => {
  test('um contentor em cada secção onde há filhos; o pai não é uma linha; as secções e a pílula contam os subtickets', async () => {
    await listaComPai();
    const h = app.qaHtmlLista();
    const seccao = (id) => { const i = h.indexOf('id="qaSec-' + id + '"'); const j = h.indexOf('id="qaSec-', i + 10); return h.slice(i, j < 0 ? h.length : j); };
    for (const [sec, x] of [['human-tests', 1], ['para-depois', 2], ['staging', 3]]) {
      const s = seccao(sec);
      assert.match(s, new RegExp('<div class="qa-pai" role="group" aria-label="Subticket do KAN-90: O pai KAN-90"><button type="button" class="qa-pai-cab" data-toca="camada" data-click="qaAbrirTicket\\(\'KAN-90\'\\)"'), sec);
      assert.match(s, new RegExp('<div class="qa-linhas qa-pai-linhas"><button type="button" class="qa-linha" data-toca="camada" data-click="qaAbrirTicket\\(\'KAN-90-' + x + '\'\\)">'), sec);
      assert.doesNotMatch(s, /<button type="button" class="qa-linha" data-toca="camada" data-click="qaAbrirTicket\('KAN-90'\)">/, 'o pai não é uma linha em ' + sec);
    }
    assert.match(seccao('human-tests'), /<span class="qa-sec-n">2<\/span>/, 'Human Tests: o KAN-91 e o KAN-90-1');
    assert.match(seccao('para-depois'), /<span class="qa-sec-n">1<\/span>/);
    assert.equal(app.qaAbertos, 4, 'os três subtickets e o KAN-91; o pai não conta');
    assert.doesNotMatch(h, /<button[^>]*class="qa-pai-cab"[^>]*>(?:(?!<\/button>)[\s\S])*<button/, 'nenhum botão dentro do cabeçalho');
  });

  test('as setas e o deslize passam só pelos subtickets; o pai abre sem setas, com a lista dos filhos e sem decisões', async () => {
    await listaComPai();
    const ordem = Array.from(app.qaOrdemDaLista(), (x) => x.id);
    assert.ok(!ordem.includes('KAN-90'), 'o pai fica fora da ordem da lista');
    assert.deepEqual(Array.from(app.qaNavDaLista('KAN-90-1')).filter((id) => /KAN-9/.test(id)), ['KAN-91', 'KAN-90-1', 'KAN-90-3'], 'Para depois está recolhida: o KAN-90-2 não se vê');
    assert.deepEqual(Array.from(app.qaNavDaLista('KAN-90')), ['KAN-90'], 'o pai: sem anterior nem seguinte');
    const pai = app.qaLista.tickets.find((t) => t.id === 'KAN-90');
    const pe = app.qaRodapeTicket(pai);
    assert.doesNotMatch(pe, /Enviar para produção|Adiar|Recusar|Para depois|Voltar|Mover|Reabrir|Remover/);
    assert.match(app.qaHtmlTopo(pai), /Decide-se em cada subticket \(1 por decidir\): este cartão segue-os\.[\s\S]*KAN-90-1[\s\S]*KAN-90-2[\s\S]*KAN-90-3/);
    assert.equal(app.qaColunaDepoisDoComentario(pai), 'a-fazer', 'com um filho em Human Tests, comentar o pai devolve-o, e o pai segue-o');
    assert.match(app.qaHtmlComentarios(null, pai), /Comentar devolve a A fazer os subtickets que esperam em Human Tests, e este cartão segue-os\./);
    const semEspera = Object.assign({}, pai, { subtickets: pai.subtickets.filter((x) => x.status !== 'human-tests') });
    assert.equal(app.qaColunaDepoisDoComentario(semEspera), 'human-tests', 'sem nenhum à espera, o pai fica');
    // um filho continua a ter as decisões dele
    assert.match(app.qaRodapeTicket(app.qaLista.tickets.find((t) => t.id === 'KAN-90-1')), /Para depois[\s\S]*Enviar para produção/);
    assert.match(app.qaRodapeTicket(app.qaLista.tickets.find((t) => t.id === 'KAN-90-2')), /Voltar a Human Tests/);
  });
});

/* ------------------------------ o quadro ------------------------------ */

describe('no quadro do back office, o pai é o contentor dos filhos em cada coluna', () => {
  const COLS = [
    { id: 'a-fazer', nome: 'A fazer', fim: false, ordem: 1 }, { id: 'human-tests', nome: 'Human Tests', fim: false, ordem: 3 },
    { id: 'staging', nome: 'Staging', fim: true, ordem: 4 }, { id: 'para-depois', nome: 'Para depois', fim: false, ordem: 7 },
  ];
  const C = (chave, coluna, extra) => Object.assign({ chave, tipo: 'tarefa', titulo: 'Título ' + chave, coluna_id: coluna, prioridade: 3, etiquetas: [], subtickets: 0 }, extra);
  const F = (pai, x, coluna) => C(pai + '-' + x, coluna, { tipo: 'subtarefa', sub: x, pai: { chave: pai, titulo: 'O pai ' + pai, tipo: 'tarefa' } });

  // Recebe: nada. Devolve: a caixa com o quadro (o pai KAN-90 com filhos em Human Tests, Para depois e Staging).
  function quadro() {
    const ctx = caixa();
    ctx.kbEstado = ctx.kbNormalizar({
      colunas: COLS, etiquetas: [], pessoas: [], eu: { id: 'eu1', nome: 'Eu', master: true },
      cartoes: [C('KAN-91', 'human-tests'), C('KAN-90', 'human-tests', { subtickets: 3 }), F('KAN-90', 1, 'human-tests'), F('KAN-90', 2, 'para-depois'),
        F('KAN-90', 3, 'staging'), C('KAN-92', 'human-tests')],
    });
    return ctx;
  }

  test('o pai sai dos cartões; em cada coluna, os filhos dentro do contentor, com o cabeçalho que abre o pai e sem pega nem «Mover»', () => {
    const ctx = quadro();
    assert.deepEqual(ctx.kbEstado.cartoes.map((c) => c.chave), ['KAN-91', 'KAN-90-1', 'KAN-90-2', 'KAN-90-3', 'KAN-92']);
    assert.equal(ctx.kbEstado.pais['KAN-90'].subtickets, 3);
    for (const [col, x] of [['human-tests', 1], ['para-depois', 2], ['staging', 3]]) {
      const h = ctx.kbColunaHtml(COLS.find((c) => c.id === col));
      assert.match(h, /<button type="button" class="kb-grupo-cab" data-grupo="KAN-90" data-acao="kbAbrir" data-arg="KAN-90"><span class="kb-grupo-chave n">KAN-90<\/span><span class="kb-grupo-tit">O pai KAN-90<\/span>/, col);
      assert.match(h, new RegExp('<article class="kb-cartao kb-no-grupo kb-grupo-fim" data-chave="KAN-90-' + x + '" data-grupo="KAN-90">'), col);
      assert.doesNotMatch(h, /data-chave="KAN-90"/, 'o pai não é um cartão em ' + col);
      const cab = /<button type="button" class="kb-grupo-cab"[\s\S]*?<\/button>/.exec(h)[0];
      assert.doesNotMatch(cab, /kb-pega|kbMoverPara|kb-mais/, 'o contentor não tem pega nem «Mover»');
      assert.doesNotMatch(h, /Pertence a/, 'dentro do contentor, o «Pertence a» não se repete');
    }
    const ht = ctx.kbColunaHtml(COLS[1]);
    assert.match(ht, /<span class="kb-col-n n"><span class="so-leitor">, <\/span>3<span class="so-leitor"> cartões<\/span><\/span>/, 'Human Tests conta 3 cartões: o KAN-91, o KAN-90-1 e o KAN-92');
    // o contentor fica no lugar do primeiro filho, e os cartões soltos à volta
    assert.ok(ht.indexOf('data-chave="KAN-91"') < ht.indexOf('kb-grupo-cab') && ht.indexOf('kb-grupo-cab') < ht.indexOf('data-chave="KAN-92"'));
    // o subticket arrasta-se como sempre: tem a pega e o ⋯
    assert.match(ht, /data-chave="KAN-90-1"[\s\S]*?<button type="button" class="kb-pega" aria-label="Mover KAN-90-1"/);
  });

  test('com filtros, o contentor aparece só onde algum filho aparece; dois filhos na mesma coluna ficam no mesmo contentor', () => {
    const ctx = quadro();
    ctx.kbEstado.cartoes.push(F('KAN-90', 4, 'human-tests'));
    let ht = ctx.kbColunaHtml(COLS[1]);
    assert.equal((ht.match(/kb-grupo-cab/g) || []).length, 1, 'um contentor só');
    assert.match(ht, /data-chave="KAN-90-1" data-grupo="KAN-90">[\s\S]*class="kb-cartao kb-no-grupo kb-grupo-fim" data-chave="KAN-90-4"/);
    assert.match(ht, />4<span class="so-leitor"> cartões/);
    ctx.kbFiltros.tipo = 'tarefa';
    ht = ctx.kbColunaHtml(COLS[1]);
    assert.doesNotMatch(ht, /kb-grupo-cab/, 'nenhum filho passa o filtro: sem contentor');
    assert.match(ht, />2 de 4<span class="so-leitor"> cartões/);
    ctx.kbFiltros.tipo = 'subtarefa';
    assert.match(ctx.kbColunaHtml(COLS[1]), /kb-grupo-cab[\s\S]*KAN-90-1[\s\S]*KAN-90-4/);
  });

  test('o pai aberto: o ⋯ sem «Mover para…», e a janela da pílula recebe-o como pai virtual, com os subtickets (decide-se em cada um)', () => {
    const ctx = quadro();
    const janelas = [];
    ctx.kbJanela = (titulo, corpo) => janelas.push(corpo);
    const subs = [F('KAN-90', 1, 'human-tests'), F('KAN-90', 2, 'para-depois')];
    const d = { cartao: C('KAN-90', 'para-depois', { subtickets: 2 }), subtarefas: subs, comentarios: [], historico: [], ligacoes: [], anexos: [], origem: null };
    ctx.kbDetalhe = d;
    ctx.kbMenuPainel('KAN-90');
    const p = janelas.pop();
    assert.doesNotMatch(p, /Mover para…/);
    assert.match(p, /Copiar a ligação/);
    const item = ctx.kbItemDoDetalhe(d);
    assert.equal(item.virtual, true, 'a pílula mostra-o como pai virtual (sem decisões: web/cloud/qa.js:qaRodapeTicket)');
    assert.deepEqual(JSON.parse(JSON.stringify(item.subtickets)), [{ cartao: 'KAN-90-1', titulo: 'Título KAN-90-1', status: 'human-tests' }, { cartao: 'KAN-90-2', titulo: 'Título KAN-90-2', status: 'para-depois' }]);
    // um cartão normal continua com o «Mover para…»
    ctx.kbDetalhe = { cartao: C('KAN-91', 'human-tests'), subtarefas: [], comentarios: [], historico: [], ligacoes: [], anexos: [], origem: null };
    ctx.kbMenuPainel('KAN-91');
    assert.match(janelas.pop(), /Mover para…/);
  });

  test('os estilos do contentor: a cor da frente, 44px, e o :hover atrás do portão', () => {
    assert.match(CSS_KANBAN, /\.kb-grupo-cab\{[^}]*min-height:44px[^}]*border:1px solid var\(--accent\)[^}]*color:var\(--accent-text\)/);
    assert.match(CSS_KANBAN, /\.kb-no-grupo::before\{[^}]*border:solid var\(--accent\)/);
    assert.doesNotMatch(CSS_KANBAN.replace(/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?\n\}/g, ''), /kb-grupo-cab:hover/);
  });
});
