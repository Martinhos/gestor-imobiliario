// A ferramenta do kanban (scripts/kanban.mjs), com que o Claude lê e escreve o
// quadro da equipa no dev: lê os argumentos e recusa os que não conhece (sem
// chegar ao wrangler), só escreve no dev ou na base isolada (a produção só se
// lê, e só com SELECT), e o SQL de cada comando corre contra o esquema
// verdadeiro (SQLite com as migrações): criar com o número seguinte, editar e
// mover com o histórico, comentar, ligar, importar a exportação do Jira
// (estados, tipos, etiquetas, comentários, datas; idempotente pela chave, com
// o contador acertado) e sincronizar os cartões dos pedidos aceites sem os
// duplicar. E o scripts/qa.mjs a mover o cartão de um ticket de QA depois do
// comecar, do resolver e do reabrir, sem nunca fazer falhar o ticket.
// E a fila de trabalho: a fila (a ordem, os bloqueios, a origem com o
// comando, os por responder, numa só leitura), o anexo (do R2, com a extensão
// do tipo verdadeiro), o comecar (que recusa tudo quando um falha), o
// resolver (com o publicadoDev trocado: publicado e por publicar) e o reabrir.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseDeTeste } from './lib/bd.js';
import { passosDaSincronizacao, sqlEmTexto, cartaoDoTicketQa } from '../worker/src/lib/kanban.js';
import {
  lerArgumentos, confereAlvo, confereLeitura, soLeitura, alvoDe, ALVOS, PRODUCAO, principal, ErroKanban, textoDoFicheiro,
  msDoJira, dataValida, confereEtiquetas, erroDoWrangler, mensagemPorMigrar, planoDoJira, USO, COMANDOS, sqlFila, notaDoResolver,
} from '../scripts/kanban.mjs';
import { sqlDoCartao, acertarCartao, sqlNaColuna, sqlUm, notaDaResolucao } from '../scripts/qa.mjs';
import { PONTOS } from '../scripts/pontos-cegos.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/kanban.mjs', import.meta.url));
const HOSTIL = "Não abre; DROP TABLE kanban_cartoes; --\nsegunda linha com 'plicas', \"aspas\", /* e */ \\ barra, um ? solto;\nBEGIN TRANSACTION; e COMMIT; no meio\u0000";
const SEM_NULO = HOSTIL.replace(/\u0000/g, '');

let seq = 0;
let relogio = 1000000;

// Recebe: nada.
// Devolve: a base em memória (SQLite com as migrações), com uma conta para os pedidos.
function novaBase() {
  const db = baseDeTeste()._db;
  db.exec("INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at) VALUES ('U1', 'maria@x.pt', 'Maria', 'h', 's', 1)");
  /* a 0028 semeia o contador no KAN-78 (a última chave do Jira); estas bases
     começam do zero, para os números dos casos serem pequenos — o arranque
     verdadeiro prova-se à parte, em «a base nova continua a numeração do Jira» */
  db.exec('UPDATE kanban_contador SET ultimo = 0');
  return db;
}

// Recebe: db — a base.
// Devolve: a mesma base sem as tabelas do kanban (o dev antes do deploy da 0028).
function semKanban(db) {
  ['kanban_colunas', 'kanban_contador', 'kanban_cartoes', 'kanban_etiquetas', 'kanban_comentarios', 'kanban_historico', 'kanban_ligacoes', 'kanban_anexos']
    .forEach((t) => db.exec('DROP TABLE ' + t));
  return db;
}

// Recebe: bases — { dev, local, prod }, a base SQLite de cada alvo.
// Devolve: { ler, escrever, chamadas } — executores como os do wrangler, que
// passam pelas mesmas guardas (a leitura só SELECT, a escrita nunca na
// produção), correm a escrita numa transação pelo texto do ficheiro, e guardam
// cada chamada (tipo, alvo, instruções).
function executoresDe(bases) {
  const chamadas = [];
  return {
    chamadas,
    ler(a, instrucoes) {
      confereLeitura(a, instrucoes);
      chamadas.push({ tipo: 'ler', alvo: a.nome, instrucoes });
      try {
        return instrucoes.map((s) => bases[a.nome].prepare(s).all());
      } catch (e) {
        const w = erroDoWrangler(e.message);
        const x = new ErroKanban(w.tipo === 'por-migrar' ? mensagemPorMigrar(a, w.tabela) : w.mensagem);
        x.tipo = w.tipo;
        throw x;
      }
    },
    escrever(a, instrucoes) {
      confereAlvo(a);
      chamadas.push({ tipo: 'escrever', alvo: a.nome, instrucoes });
      const db = bases[a.nome];
      db.exec('BEGIN');
      try { db.exec(textoDoFicheiro(instrucoes, 'teste')); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

// as respostas aos pontos cegos que o resolver pede com --commit, sem nada por testar (kanban-pontos-cegos.test.js)
const PONTOS_CEGOS = ['--pontos-cegos', 'pontos.json'];
const respostas = () => JSON.stringify({ pontos: Object.fromEntries(PONTOS.map((p) => [p.id, { estado: 'testado', prova: 'testes/' + p.id + '.test.js' }])) });

// Recebe: argv — os argumentos; bases — { dev, local, prod }; extra (opcional) — dependências a juntar.
// Devolve: { codigo, out, err, chamadas } do principal, com o relógio e os ids previsíveis.
function corre(argv, bases, extra = {}) {
  let out = '', err = '';
  const ex = executoresDe(bases);
  const deps = Object.assign({ ler: ex.ler, escrever: ex.escrever, agora: () => (relogio += 1000), uuid: () => 'u-' + String(++seq).padStart(5, '0'), lerFicheiro: respostas }, extra);
  const codigo = principal(argv, deps, { out: (x) => { out += x; }, err: (x) => { err += x; } });
  return { codigo, out, err, chamadas: ex.chamadas };
}

// Recebe: db; numero — o N.
// Devolve: a linha do cartão KAN-N.
const cartaoN = (db, numero) => db.prepare('SELECT * FROM kanban_cartoes WHERE numero = ?').get(numero);
// Recebe: db; numero.
// Devolve: as linhas do histórico do KAN-N (campo, antes, depois, autor_id), pela ordem.
const historicoDe = (db, numero) => db.prepare('SELECT h.campo, h.antes, h.depois, h.autor_id FROM kanban_historico h JOIN kanban_cartoes c ON c.id = h.cartao_id WHERE c.numero = ? ORDER BY h.id')
  .all(numero).map((r) => ({ ...r }));
// Recebe: db; numero.
// Devolve: as etiquetas do KAN-N, pela ordem do alfabeto.
const etiquetasDe = (db, numero) => db.prepare('SELECT e.etiqueta FROM kanban_etiquetas e JOIN kanban_cartoes c ON c.id = e.cartao_id WHERE c.numero = ? ORDER BY e.etiqueta')
  .all(numero).map((r) => r.etiqueta);
// Recebe: db; coluna — o id.
// Devolve: os números dos cartões da coluna, de cima para baixo.
const ordemDe = (db, coluna) => db.prepare('SELECT numero FROM kanban_cartoes WHERE coluna_id = ? AND removed_at IS NULL ORDER BY posicao, numero').all(coluna).map((r) => r.numero);
// Recebe: s — uma data do Jira. Devolve: o instante em ms (com o fuso escrito como o ISO pede).
const MS = (s) => Date.parse(s.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));

// Recebe: db; numero; coluna (opcional) — o id; extra (opcional) — colunas a mais.
// Devolve: nada; insere o KAN-N à mão, como se já lá estivesse.
function poeCartao(db, numero, coluna = 'a-fazer', extra = {}) {
  const l = Object.assign({ id: 'k' + numero, numero, titulo: 'Cartão ' + numero, coluna_id: coluna, posicao: numero, relator_id: 'claude', created_at: 1, updated_at: 1 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO kanban_cartoes (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
  db.exec('UPDATE kanban_contador SET ultimo = MAX(ultimo, ' + Number(numero) + ')');
}

// Recebe: argv — os argumentos. Devolve: o ErroKanban que lerArgumentos lançou (falha o teste se não lançar).
function recusa(argv) {
  try { lerArgumentos(argv); } catch (e) { assert.ok(e instanceof ErroKanban, 'ErroKanban: ' + e); return e; }
  assert.fail('devia recusar ' + JSON.stringify(argv));
}

describe('os argumentos', () => {
  test('listar: por omissão o dev, sem as colunas de fim, em texto', () => {
    const o = lerArgumentos(['listar']);
    assert.deepEqual([o.comando, o.local, o.todos, o.json, o.coluna, o.etiqueta], ['listar', false, false, false, null, null]);
    const b = lerArgumentos(['listar', '--local', '--todos', '--json', '--coluna', 'Human Tests', '--etiqueta=QA']);
    assert.deepEqual([b.local, b.todos, b.json, b.coluna, b.etiqueta], [true, true, true, 'Human Tests', 'qa']);
  });

  test('as chaves aceitam KAN-77, kan-77 e 77', () => {
    for (const k of ['KAN-77', 'kan-77', '77']) assert.equal(lerArgumentos(['ver', k]).numero, 77);
    const l = lerArgumentos(['ligar', 'KAN-5', 'Bloqueado', 'kan-9', '--local']);
    assert.deepEqual([l.numero, l.ligacao, l.outro, l.local], [5, 'bloqueado', 9, true]);
    assert.deepEqual([lerArgumentos(['mover', '77', 'human-tests']).coluna, lerArgumentos(['importar-jira', 'jira.json']).ficheiro], ['human-tests', 'jira.json']);
  });

  test('criar: os valores de omissão, e os nomes dos tipos e das prioridades', () => {
    const o = lerArgumentos(['criar', '--titulo', '  Exportar   em PDF ']);
    assert.equal(o.coluna, 'a-fazer');
    assert.deepEqual(o.campos, { titulo: 'Exportar em PDF', descricao: '', tipo: 'tarefa', etiquetas: [], prioridade: 3, pai: null, prazo: null });
    const b = lerArgumentos(['criar', '--titulo=X', '--tipo', 'História', '--etiquetas', ' QA, design,qa ', '--prioridade', 'alta', '--pai', 'kan-5', '--prazo', '2026-12-01', '--coluna', 'para-depois']);
    assert.deepEqual(b.campos, { titulo: 'X', descricao: '', tipo: 'historia', etiquetas: ['design', 'qa'], prioridade: 2, pai: 5, prazo: '2026-12-01' });
    assert.equal(lerArgumentos(['criar', '--titulo', 'X', '--tipo', 'ERRO', '--prioridade', '5']).campos.tipo, 'erro');
  });

  test('editar: só os campos dados; «nenhum» tira o pai e o prazo, e "" as etiquetas', () => {
    assert.deepEqual(lerArgumentos(['editar', 'KAN-3', '--pai', 'nenhum', '--prazo', 'nenhum', '--etiquetas', '']).campos, { pai: null, prazo: null, etiquetas: [] });
    assert.deepEqual(lerArgumentos(['editar', '3', '--descricao=']).campos, { descricao: '' });
    assert.equal(lerArgumentos(['comentar', 'KAN-3', '--texto', '  olá  ']).texto, 'olá');
  });

  test('recusa o que não conhece, com o código 2 e o uso', () => {
    for (const argv of [[], ['apagar', 'KAN-1'], ['remover', 'KAN-1'], ['listar', '--loca'], ['listar', '--prod'], ['listar', 'a mais'],
      ['ver'], ['ver', 'KAN-0'], ['ver', 'X-7'], ['ver', "KAN-1' OR 1=1"], ['criar'], ['criar', '--titulo', '   '], ['criar', '--titulo', 'x', '--prod'],
      ['criar', '--titulo', 'x', '--tipo', 'bug'], ['criar', '--titulo', 'x', '--prioridade', '7'], ['criar', '--titulo', 'x', '--prazo', '2026-02-30'],
      ['criar', '--titulo', 'x', '--etiquetas', 'e'.repeat(41)], ['criar', '--titulo', 'x', '--titulo', 'y'], ['criar', '--titulo', 'x'.repeat(201)],
      ['editar', 'KAN-1'], ['editar', 'KAN-1', '--coluna', 'concluido'], ['mover', 'KAN-1'], ['comentar', 'KAN-1'], ['comentar', 'KAN-1', '--texto', ' '],
      ['comentar', 'KAN-1', '--texto', 'a'.repeat(8001)], ['ligar', 'KAN-1', 'bloqueia'], ['ligar', 'KAN-1', 'parte', 'KAN-2'], ['ligar', 'KAN-1', 'relaciona', 'kan-1'],
      ['importar-jira'], ['sincronizar', '--prod'], ['listar', '--json=sim'], ['criar', '--titulo']]) {
      const e = recusa(argv);
      assert.equal(e.codigo, 2, JSON.stringify(argv));
    }
    assert.match(recusa(['listar', '--prod']).message, /não aceita a opção --prod[\s\S]*Uso:/);
  });

  test('a linha de comandos sai com 2 e o uso, sem pilha, sem avisos do Node e sem chamar o wrangler', () => {
    const r = spawnSync(process.execPath, [SCRIPT, 'mover', 'KAN-3'], { encoding: 'utf8', env: Object.assign({}, process.env, { KANBAN_VERBOSO: '1' }) });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /^kanban: Falta a coluna\./);
    assert.match(r.stderr, /node scripts\/kanban\.mjs importar-jira <ficheiro\.json>/);
    assert.doesNotMatch(r.stderr, /\bat \S+:\d+|\[kanban\] wrangler|Warning/);
    assert.equal(r.stdout, '');
    assert.ok(USO.includes('sincronizar'));
  });
});

describe('a guarda: escreve no dev ou na isolada; a produção só se lê, e só com SELECT', () => {
  test('aceita só os dois alvos de escrita, tal e qual', () => {
    assert.deepEqual(confereAlvo(alvoDe(false)), { nome: 'dev', local: false, base: 'gestor-imobiliario-dev' });
    assert.deepEqual(confereAlvo(alvoDe(true)), { nome: 'local', local: true, base: 'gestor-imobiliario' });
  });

  test('recusa escrever na produção e em qualquer mistura', () => {
    const maus = [PRODUCAO, { nome: 'dev', local: false, base: 'gestor-imobiliario' }, { nome: 'local', local: false, base: 'gestor-imobiliario' },
      { nome: 'prod', local: true, base: 'gestor-imobiliario' }, { local: false, base: 'gestor-imobiliario-dev' }, null];
    for (const a of maus) assert.throws(() => confereAlvo(a), /A produção não se toca/, JSON.stringify(a));
    const a = alvoDe(false);
    a.base = 'gestor-imobiliario';
    assert.equal(ALVOS.remoto.base, 'gestor-imobiliario-dev', 'o alvo é uma cópia');
    assert.throws(() => confereAlvo(a));
  });

  test('as leituras: os três sítios, e só um SELECT por instrução', () => {
    assert.equal(confereLeitura(PRODUCAO, ['SELECT 1', "SELECT 'a;b -- c /* d' AS x"]), PRODUCAO);
    assert.equal(soLeitura("SELECT id FROM tickets WHERE subject = 'it''s; DROP'"), true);
    for (const mau of ['INSERT INTO tickets (id) VALUES (1)', 'SELECT 1; DELETE FROM tickets', 'SELECT 1 -- e mais', 'UPDATE tickets SET status = 1',
      ' WITH x AS (SELECT 1) DELETE FROM tickets', "SELECT 'a'; DROP TABLE tickets", '']) {
      assert.equal(soLeitura(mau), false, mau);
      assert.throws(() => confereLeitura(PRODUCAO, [mau]), /só SELECT/);
    }
    assert.throws(() => confereLeitura(PRODUCAO, []), /Nada para ler/);
    assert.throws(() => confereLeitura({ nome: 'prod', local: false, base: 'outra' }, ['SELECT 1']), /Recuso ler/);
  });

  test('nenhum comando chega à produção para escrever: a escrita passa sempre pela guarda', () => {
    const prod = novaBase();
    const ex = executoresDe({ prod });
    assert.throws(() => ex.escrever(PRODUCAO, ['DELETE FROM tickets']), /A produção não se toca/);
    assert.equal(ex.chamadas.length, 0);
  });
});

describe('o SQL de cada comando, contra o esquema verdadeiro', () => {
  test('a base nova continua a numeração do Jira: o primeiro cartão é o KAN-79, e importar o Jira não colide com ele', () => {
    const dev = baseDeTeste()._db;
    assert.equal(dev.prepare('SELECT ultimo FROM kanban_contador').get().ultimo, 78, 'a 0028 começa na última chave do Jira');
    const r = corre(['criar', '--titulo', 'Antes da importação'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^KAN-79 criado/);
  });

  test('criar: KAN-1 numa base vazia; depois do KAN-76, o KAN-77, no topo da coluna, com etiquetas, histórico e rasto', () => {
    const dev = novaBase();
    let r = corre(['criar', '--titulo', 'Primeiro'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^KAN-1 criado em «A fazer» no dev \(gestor-imobiliario-dev\): Primeiro/);
    poeCartao(dev, 76, 'a-fazer', { posicao: -5000 });
    r = corre(['criar', '--titulo', 'Exportar', '--descricao', HOSTIL, '--tipo', 'historia', '--etiquetas', 'qa,design', '--prioridade', '2', '--prazo', '2026-12-01'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^KAN-77 criado/);
    const k = cartaoN(dev, 77);
    assert.deepEqual([k.tipo, k.titulo, k.descricao, k.prioridade, k.prazo, k.relator_id, k.relator_nome, k.concluido_at],
      ['historia', 'Exportar', SEM_NULO.trim(), 2, '2026-12-01', 'claude', 'Claude', null]);
    assert.deepEqual(ordemDe(dev, 'a-fazer'), [77, 76, 1], 'no topo da coluna');
    assert.deepEqual(etiquetasDe(dev, 77), ['design', 'qa']);
    assert.deepEqual(historicoDe(dev, 77), [{ campo: 'criado', antes: null, depois: 'a-fazer', autor_id: 'claude' }]);
    assert.equal(dev.prepare('SELECT ultimo FROM kanban_contador').get().ultimo, 77);
    assert.deepEqual({ ...dev.prepare("SELECT quem, papel, acao, alvo FROM audit_log WHERE alvo = 'KAN-77'").get() }, { quem: 'claude', papel: 'script', acao: 'kanban.criar', alvo: 'KAN-77' });
    const escrita = r.chamadas.find((c) => c.tipo === 'escrever');
    assert.equal(escrita.alvo, 'dev');
    assert.doesNotMatch(textoDoFicheiro(escrita.instrucoes, 'x'), /BEGIN TRANSACTION/, 'o wrangler tiraria o BEGIN TRANSACTION de dentro do texto');
  });

  test('criar numa coluna de fim põe o concluido_at; e pelo nome da coluna', () => {
    const dev = novaBase();
    assert.equal(corre(['criar', '--titulo', 'Feito', '--coluna', 'Concluído'], { dev }).codigo, 0);
    assert.equal(cartaoN(dev, 1).coluna_id, 'concluido');
    assert.ok(cartaoN(dev, 1).concluido_at > 0);
    const r = corre(['criar', '--titulo', 'X', '--coluna', 'nao-existe'], { dev });
    assert.equal(r.codigo, 1);
    assert.match(r.err, /Não há a coluna «nao-existe»\. As colunas são: a-fazer \(«A fazer»\), auto-tests/);
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
  });

  test('criar com pai: as regras da rota (épico sem pai, subtarefa com pai que não é épico), sem escrever quando recusa', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'a-fazer', { tipo: 'epico' });
    poeCartao(dev, 2, 'a-fazer', { tipo: 'tarefa' });
    for (const [argv, msg] of [
      [['criar', '--titulo', 'S', '--tipo', 'subtarefa'], /precisa de --pai/],
      [['criar', '--titulo', 'E', '--tipo', 'epico', '--pai', 'KAN-2'], /Um épico não tem pai/],
      [['criar', '--titulo', 'S', '--tipo', 'subtarefa', '--pai', 'KAN-1'], /não pode ser um épico/],
      [['criar', '--titulo', 'T', '--pai', 'KAN-9'], /KAN-9 não existe/],
    ]) {
      const r = corre(argv, { dev });
      assert.equal(r.codigo, 1, argv.join(' '));
      assert.match(r.err, msg);
      assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
    }
    assert.equal(corre(['criar', '--titulo', 'S', '--tipo', 'subtarefa', '--pai', 'KAN-2'], { dev }).codigo, 0);
    assert.equal(cartaoN(dev, 3).pai_id, 'k2');
  });

  test('editar: uma linha de histórico por campo que mudou, o updated_at e o rasto; nada mudou, nada se escreve; sem ciclos', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'a-fazer', { tipo: 'epico' });
    poeCartao(dev, 2, 'a-fazer', { tipo: 'tarefa', descricao: 'antes' });
    dev.exec("INSERT INTO kanban_etiquetas (cartao_id, etiqueta) VALUES ('k2', 'qa')");
    const r = corre(['editar', 'KAN-2', '--titulo', 'Novo', '--prioridade', '1', '--etiquetas', 'qa,montra', '--pai', 'KAN-1', '--prazo', '2026-11-30', '--descricao', 'depois'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /KAN-2 editado no dev \(gestor-imobiliario-dev\): título, descrição, prioridade, prazo, etiquetas, pai\./);
    const k = cartaoN(dev, 2);
    assert.deepEqual([k.titulo, k.prioridade, k.prazo, k.pai_id, k.descricao], ['Novo', 1, '2026-11-30', 'k1', 'depois']);
    assert.ok(k.updated_at > 1);
    assert.deepEqual(etiquetasDe(dev, 2), ['montra', 'qa']);
    assert.deepEqual(historicoDe(dev, 2).map((h) => [h.campo, h.antes, h.depois]), [
      ['titulo', 'Cartão 2', 'Novo'], ['descricao', 'antes', 'depois'], ['prioridade', '3', '1'], ['prazo', null, '2026-11-30'],
      ['etiquetas', 'qa', 'montra,qa'], ['pai', null, 'KAN-1'],
    ]);
    assert.equal(dev.prepare("SELECT detalhe FROM audit_log WHERE acao = 'kanban.editar'").get().detalhe, 'titulo, descricao, prioridade, prazo, etiquetas, pai');
    const igual = corre(['editar', 'KAN-2', '--titulo', 'Novo', '--prioridade', 'mais alta'], { dev });
    assert.match(igual.out, /Nada mudou no KAN-2/);
    assert.ok(!igual.chamadas.some((c) => c.tipo === 'escrever'));
    const ciclo = corre(['editar', 'KAN-1', '--tipo', 'tarefa', '--pai', 'KAN-2'], { dev });
    assert.equal(ciclo.codigo, 1);
    assert.match(ciclo.err, /KAN-2 não pode ser o pai de KAN-1: está por baixo dele/);
    assert.equal(corre(['editar', 'KAN-2', '--pai', 'nenhum'], { dev }).codigo, 0);
    assert.equal(cartaoN(dev, 2).pai_id, null);
  });

  test('editar: a descrição fica no histórico cortada aos 1000 caracteres; um cartão com subtarefas não passa a épico', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'a-fazer', { tipo: 'tarefa' });
    poeCartao(dev, 2, 'a-fazer', { tipo: 'subtarefa', pai_id: 'k1' });
    assert.equal(corre(['editar', 'KAN-1', '--descricao', 'x'.repeat(1500)], { dev }).codigo, 0);
    assert.equal(cartaoN(dev, 1).descricao.length, 1500, 'a descrição guarda-se inteira');
    const h = historicoDe(dev, 1)[0];
    assert.deepEqual([h.campo, h.antes, h.depois.length, h.depois.slice(-1)], ['descricao', null, 1000, '…']);
    const r = corre(['editar', 'KAN-1', '--tipo', 'epico'], { dev });
    assert.equal(r.codigo, 1);
    assert.match(r.err, /KAN-1 tem subtarefas: não pode ser um épico/);
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
  });

  test('mover: para o topo da coluna, com a linha «coluna» e o concluido_at; na mesma coluna, sem linha', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'human-tests', { origem_tipo: 'qa', origem_id: 'q1', origem_estado: 'human-tests' });
    poeCartao(dev, 2, 'concluido');
    poeCartao(dev, 3, 'a-fazer');
    let r = corre(['mover', 'KAN-1', 'Concluído'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /KAN-1: «Human Tests» → «Produção» \(no topo\) no dev \(gestor-imobiliario-dev\)\. O ticket de QA q1 foi com ele\./);
    let k = cartaoN(dev, 1);
    assert.deepEqual([k.coluna_id, k.origem_estado], ['concluido', 'concluido']);
    assert.ok(k.concluido_at > 0);
    assert.deepEqual(ordemDe(dev, 'concluido'), [1, 2]);
    assert.deepEqual(historicoDe(dev, 1), [{ campo: 'coluna', antes: 'human-tests', depois: 'concluido', autor_id: 'claude' }]);
    r = corre(['mover', '1', 'a-fazer'], { dev });
    k = cartaoN(dev, 1);
    assert.deepEqual([k.coluna_id, k.concluido_at], ['a-fazer', null], 'sair do fim tira o concluido_at');
    assert.deepEqual(ordemDe(dev, 'a-fazer'), [1, 3]);
    corre(['mover', 'KAN-3', 'a-fazer'], { dev });
    assert.deepEqual(ordemDe(dev, 'a-fazer'), [3, 1], 'sobe ao topo da mesma coluna');
    assert.equal(historicoDe(dev, 3).length, 0, 'reordenar não deixa linha');
    const fora = corre(['mover', 'KAN-3', 'em-revisao'], { dev });
    assert.equal(fora.codigo, 1);
    assert.match(fora.err, /Não há a coluna «em-revisao»/);
    dev.exec("UPDATE kanban_cartoes SET removed_at = 5 WHERE numero = 3");
    assert.match(corre(['mover', 'KAN-3', 'auto-tests'], { dev }).err, /foi removido/);
  });

  test('comentar: o texto hostil fica tal e qual, assinado pelo Claude, e conta no listar', () => {
    const dev = novaBase();
    poeCartao(dev, 4);
    const r = corre(['comentar', 'KAN-4', '--texto', HOSTIL], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /Comentário escrito no KAN-4/);
    const m = dev.prepare('SELECT * FROM kanban_comentarios').get();
    assert.deepEqual([m.cartao_id, m.autor_id, m.autor_nome, m.texto], ['k4', 'claude', 'Claude', SEM_NULO.trim()]);
    assert.ok(cartaoN(dev, 4).updated_at > 1);
    assert.equal(dev.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 1, 'o DROP ficou dentro das plicas');
    assert.match(corre(['listar'], { dev }).out, /KAN-4 · Tarefa · Média — Cartão 4 \(1 comentário\)/);
  });

  test('ligar: bloqueia, bloqueado (ao contrário) e relaciona, uma linha no histórico de cada lado; repetir não duplica', () => {
    const dev = novaBase();
    [1, 2, 3].forEach((n) => poeCartao(dev, n));
    let r = corre(['ligar', 'KAN-1', 'bloqueia', 'KAN-2'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^KAN-1 bloqueia KAN-2 no dev/);
    assert.match(corre(['listar'], { dev }).out, /KAN-2 · Tarefa · Média — Cartão 2 \(bloqueado\)/);
    r = corre(['ligar', 'KAN-3', 'bloqueado', 'KAN-2'], { dev });
    assert.match(r.out, /KAN-3 é bloqueado por KAN-2/);
    assert.deepEqual(dev.prepare('SELECT de_id, para_id, tipo FROM kanban_ligacoes ORDER BY created_at').all().map((l) => ({ ...l })), [
      { de_id: 'k1', para_id: 'k2', tipo: 'bloqueia' }, { de_id: 'k2', para_id: 'k3', tipo: 'bloqueia' },
    ]);
    assert.deepEqual(historicoDe(dev, 2).map((h) => h.depois), ['bloqueado KAN-1', 'bloqueia KAN-3']);
    assert.match(corre(['ligar', 'KAN-2', 'bloqueado', 'KAN-1'], { dev }).out, /Já estava ligado/);
    assert.match(corre(['ligar', 'KAN-2', 'relaciona', 'KAN-1'], { dev }).out, /KAN-2 relaciona-se com KAN-1/);
    const outra = corre(['ligar', 'KAN-1', 'relaciona', 'KAN-2'], { dev });
    assert.match(outra.out, /Já estava ligado/);
    assert.ok(!outra.chamadas.some((c) => c.tipo === 'escrever'));
    assert.equal(dev.prepare('SELECT COUNT(*) AS n FROM kanban_ligacoes').get().n, 3);
    corre(['mover', 'KAN-1', 'concluido'], { dev });
    assert.doesNotMatch(corre(['listar'], { dev }).out, /Cartão 2 \(bloqueado/, 'quem bloqueia acabou: deixa de estar bloqueado');
    assert.match(corre(['ver', 'KAN-2'], { dev }).out, /Ligações:\n {2}é bloqueado por KAN-1 «Cartão 1» \(Produção\)\n {2}bloqueia KAN-3 «Cartão 3» \(A fazer\)\n {2}relaciona-se com KAN-1/);
  });

  test('listar: sem as colunas de fim, com --todos, por coluna e por etiqueta, e o --json na forma da rota', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'a-fazer', { tipo: 'erro', prioridade: 1, origem_tipo: 'qa', origem_id: 'q1', origem_estado: 'aberto' });
    poeCartao(dev, 2, 'concluido');
    poeCartao(dev, 3, 'a-fazer', { pai_id: 'k2', tipo: 'subtarefa' });
    dev.exec("INSERT INTO kanban_etiquetas (cartao_id, etiqueta) VALUES ('k1', 'qa'), ('k1', 'design')");
    let r = corre(['listar'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^Kanban no dev \(gestor-imobiliario-dev\): 2 cartões\. As colunas Staging \(0\), Adiado \(0\), Produção \(1\) ficam escondidas \(--todos mostra-as\)\./);
    assert.match(r.out, /## A fazer \(2\)\n {2}KAN-1 · Erro · Mais alta · design, qa — Cartão 1 \(ticket de QA\)\n {2}KAN-3 · Subtarefa · Média — Cartão 3 \(pai KAN-2\)/);
    assert.match(r.out, /## Human Tests \(0\)\n {2}\(vazia\)/);
    assert.doesNotMatch(r.out, /## (Staging|Adiado|Produção)/);
    assert.match(corre(['listar', '--todos'], { dev }).out, /## Produção \(1\)\n {2}KAN-2 · Tarefa · Média — Cartão 2 \(subtarefas 0\/1\)/);
    assert.match(corre(['listar', '--coluna', 'concluido'], { dev }).out, /^Kanban no dev \(gestor-imobiliario-dev\): 1 cartão\.\n\n## Produção \(1\)/);
    assert.match(corre(['listar', '--etiqueta', 'qa', '--local'], { local: dev }).out, /^Kanban na base isolada \(--local\), com a etiqueta «qa»: 1 cartão\.[\s\S]*## A fazer \(1 de 2\)/);
    const j = JSON.parse(corre(['listar', '--json', '--todos'], { dev }).out);
    assert.deepEqual(j.colunas.map((c) => [c.id, c.total, c.fim]), [['a-fazer', 2, false], ['auto-tests', 0, false], ['human-tests', 0, false], ['staging', 0, true], ['adiado', 0, true], ['concluido', 1, true], ['para-depois', 0, false]]);
    assert.deepEqual(Object.keys(j.cartoes[0]).sort(), ['anexos', 'bloqueado', 'chave', 'coluna_id', 'comentarios', 'concluido_at', 'created_at', 'etiquetas', 'id', 'numero',
      'origem', 'pai', 'posicao', 'prazo', 'prioridade', 'responsavel', 'sub', 'subtarefas', 'tipo', 'titulo', 'updated_at']);
    assert.deepEqual(j.cartoes[0].origem, { tipo: 'qa', id: 'q1', estado: 'aberto' });
    assert.ok(r.chamadas.every((c) => c.tipo === 'ler' && c.instrucoes.every(soLeitura)), 'o listar só lê');
  });

  test('listar numa base sem as tabelas do kanban não é erro: diz-se', () => {
    const r = corre(['listar'], { dev: semKanban(novaBase()) });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^Tabelas por migrar\. A tabela kanban_\w+ ainda não existe no dev: a migração 0028 chega lá com o próximo deploy do ramo dev\./);
    assert.equal(JSON.parse(corre(['listar', '--json'], { dev: semKanban(novaBase()) }).out).porMigrar, true);
    assert.match(corre(['ver', 'KAN-1', '--local'], { local: semKanban(novaBase()) }).err, /0028_kanban\.sql/);
  });

  test('ver: tudo — a descrição, a origem, as subtarefas, os comentários e o histórico; --json na forma da rota', () => {
    const dev = novaBase();
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q1', 'U1', 'O botão não responde', 'aberto', 1, 1)");
    poeCartao(dev, 7, 'a-fazer', { descricao: 'Linha 1\nLinha 2', origem_tipo: 'qa', origem_id: 'q1', origem_estado: 'aberto' });
    poeCartao(dev, 8, 'concluido', { pai_id: 'k7', tipo: 'subtarefa' });
    corre(['comentar', 'KAN-7', '--texto', 'Visto.'], { dev });
    corre(['mover', 'KAN-7', 'auto-tests'], { dev });
    const r = corre(['ver', 'kan-7'], { dev });
    assert.equal(r.codigo, 0, r.err);
    for (const re of [/^KAN-7 · Tarefa · Média · «Auto Tests» \(no dev/, /\nOrigem: ticket de QA q1 \(último estado visto: auto-tests\):\n {2}O botão não responde/,
      /\nDescrição:\n {2}Linha 1\n {2}Linha 2/, /\nSubtarefas \(1 de 1 feitas\):\n {2}KAN-8 · Subtarefa/, /\nComentários \(1\):\n {2}Claude · .+\n {4}Visto\./,
      /\nHistórico:\n {2}.+ · Claude · coluna: «A fazer» → «Auto Tests»/]) assert.match(r.out, re);
    const j = JSON.parse(corre(['ver', 'KAN-7', '--json'], { dev }).out);
    assert.equal(j.cartao.chave, 'KAN-7');
    assert.equal(j.cartao.descricao, 'Linha 1\nLinha 2');
    assert.deepEqual(j.cartao.relator, { id: 'claude', nome: '' });
    assert.equal(j.origem.resumo, 'O botão não responde');
    assert.deepEqual(j.subtarefas.map((s) => s.chave), ['KAN-8']);
    assert.deepEqual(j.historico.map((h) => h.campo), ['coluna']);
    const nada = corre(['ver', 'KAN-99'], { dev });
    assert.equal(nada.codigo, 1);
    assert.match(nada.err, /Não há nenhum cartão KAN-99 no dev/);
  });
});

/* ------------------------- o importar-jira ------------------------------ */

// Recebe: key, o estado, o tipo, a prioridade (ou null), as etiquetas, as datas
// de criação e de atualização, e extra ({descricao, comentarios, pai, prazo}).
// Devolve: uma tarefa como a exportação do Jira a escreve.
function noJira(key, estadoJira, tipo, prioridade, etiquetas, criado, atualizado, extra = {}) {
  return {
    key,
    fields: {
      summary: 'Tarefa ' + key, status: { name: estadoJira }, issuetype: { name: tipo }, labels: etiquetas,
      priority: prioridade == null ? null : { name: prioridade }, created: criado, updated: atualizado, duedate: extra.prazo || null,
      parent: extra.pai ? { key: extra.pai } : null, description: extra.descricao == null ? '' : extra.descricao,
      comment: { comments: extra.comentarios || [] },
    },
  };
}

const COMENTARIO = { author: { displayName: 'Rendorium' }, body: '**Corrigido**: ' + HOSTIL, created: '2026-11-09T09:19:00.565+0000', updated: '2026-11-09T09:20:00.000+0000' };
const JIRA = {
  issues: {
    totalCount: 6,
    nodes: [
      noJira('KAN-4', 'Concluído', 'Tarefa', 'Medium', ['design'], '2026-11-08T13:00:44.217+0000', '2026-11-09T09:44:49.984+0000', { descricao: 'Feito.\n\n**O que testar**', comentarios: [COMENTARIO] }),
      noJira('KAN-14', 'Para depois', 'Task', 'High', ['a-espera', 'creditos'], '2026-11-08T13:03:00.862+0000', '2026-11-08T13:03:32.137+0000'),
      noJira('KAN-71', 'Human Tests', 'Bug', 'Lowest', ['plataforma', 'qa'], '2026-11-09T09:46:20.163+0000', '2026-11-09T09:58:13.153+0000'),
      noJira('KAN-73', 'Human Tests', 'História', 'Média', ['qa'], '2026-11-09T11:28:00.227+0000', '2026-11-09T11:59:16.057+0000', { pai: 'KAN-76' }),
      noJira('KAN-76', 'A fazer', 'Épico', null, [], '2026-11-09T11:59:26.960+0100', '2026-11-09T12:13:00.422+0100', { prazo: '2026-12-01' }),
      noJira('KAN-77', 'Auto Tests', 'Subtarefa', 'Highest', ['design', 'plataforma'], '2026-11-09T12:54:17.447+0000', '2026-11-09T12:54:22.686+0000', { pai: 'KAN-71' }),
    ],
  },
};

describe('o importar-jira', () => {
  test('as datas do Jira lêem-se com o fuso sem os dois pontos; sem fuso, não', () => {
    assert.equal(msDoJira('2026-11-08T13:00:44.217+0000'), Date.UTC(2026, 10, 8, 13, 0, 44, 217));
    assert.equal(msDoJira('2026-11-08T14:00:44.217+0100'), Date.UTC(2026, 10, 8, 13, 0, 44, 217));
    assert.equal(msDoJira('2026-11-08T13:00:44Z'), Date.UTC(2026, 10, 8, 13, 0, 44));
    for (const mau of ['2026-11-08T13:00:44.217', '2026-11-08', 'ontem', null, 17]) assert.equal(msDoJira(mau), null, String(mau));
    assert.equal(dataValida('2026-02-28'), true);
    assert.equal(dataValida('2026-02-30'), false);
    assert.deepEqual(confereEtiquetas(['QA', 'a-espera', 'qa', ' Em  espera ']), ['a-espera', 'em-espera', 'qa'], 'normalizadas como nas rotas');
  });

  test('importa: colunas pelos estados, tipos, prioridades, etiquetas, pai, prazo, comentários do «Claude (Jira)», as datas e a ordem', () => {
    const dev = novaBase();
    const r = corre(['importar-jira', 'jira.json'], { dev }, { lerFicheiro: () => '\uFEFF' + JSON.stringify(JIRA) });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^Importei 6 cartões do Jira no dev \(gestor-imobiliario-dev\): A fazer 1, Auto Tests 1, Human Tests 2, Produção 1, Para depois 1; 1 comentário\. O contador ficou em KAN-77\./);
    assert.equal(r.chamadas.filter((c) => c.tipo === 'escrever').length, 1, 'tudo numa escrita só');
    const linhas = dev.prepare('SELECT numero, tipo, coluna_id, prioridade, prazo FROM kanban_cartoes ORDER BY numero').all().map((l) => [l.numero, l.tipo, l.coluna_id, l.prioridade, l.prazo]);
    assert.deepEqual(linhas, [[4, 'tarefa', 'concluido', 3, null], [14, 'tarefa', 'para-depois', 2, null], [71, 'erro', 'human-tests', 5, null],
      [73, 'historia', 'human-tests', 3, null], [76, 'epico', 'a-fazer', 3, '2026-12-01'], [77, 'subtarefa', 'auto-tests', 1, null]]);
    const k4 = cartaoN(dev, 4);
    assert.deepEqual([k4.titulo, k4.descricao, k4.created_at, k4.updated_at, k4.concluido_at, k4.relator_id],
      ['Tarefa KAN-4', 'Feito.\n\n**O que testar**', MS('2026-11-08T13:00:44.217+0000'), MS('2026-11-09T09:44:49.984+0000'), MS('2026-11-09T09:44:49.984+0000'), 'claude']);
    assert.equal(cartaoN(dev, 76).created_at, Date.UTC(2026, 10, 9, 10, 59, 26, 960), 'o fuso +0100 conta');
    assert.equal(cartaoN(dev, 14).concluido_at, null);
    assert.deepEqual([etiquetasDe(dev, 14), etiquetasDe(dev, 77), etiquetasDe(dev, 76)], [['a-espera', 'creditos'], ['design', 'plataforma'], []]);
    assert.equal(cartaoN(dev, 73).pai_id, cartaoN(dev, 76).id);
    assert.equal(cartaoN(dev, 77).pai_id, cartaoN(dev, 71).id);
    const c = dev.prepare('SELECT * FROM kanban_comentarios').get();
    assert.deepEqual([c.cartao_id, c.autor_id, c.autor_nome, c.texto, c.created_at, c.updated_at],
      [k4.id, 'claude', 'Claude (Jira)', ('**Corrigido**: ' + SEM_NULO).trim(), MS(COMENTARIO.created), MS(COMENTARIO.updated)]);
    assert.deepEqual(historicoDe(dev, 71), [{ campo: 'criado', antes: null, depois: 'human-tests', autor_id: 'claude' }]);
    assert.equal(dev.prepare("SELECT at FROM kanban_historico h JOIN kanban_cartoes k ON k.id = h.cartao_id WHERE k.numero = 71").get().at, MS('2026-11-09T09:46:20.163+0000'));
    assert.deepEqual(ordemDe(dev, 'human-tests'), [73, 71], 'a mais recente em cima');
    assert.equal(dev.prepare('SELECT ultimo FROM kanban_contador').get().ultimo, 77);
    assert.match(dev.prepare("SELECT detalhe FROM audit_log WHERE acao = 'kanban.importar'").get().detalhe, /^6 cartões do Jira \(KAN-4 a KAN-77\)$/);
  });

  test('é idempotente pela chave: de novo não escreve nada; com uma chave nova, só ela entra, por baixo das que lá estão', () => {
    const dev = novaBase();
    const ler = () => JSON.stringify(JIRA);
    corre(['importar-jira', 'jira.json'], { dev }, { lerFicheiro: ler });
    const outra = corre(['importar-jira', 'jira.json'], { dev }, { lerFicheiro: ler });
    assert.equal(outra.codigo, 0, outra.err);
    assert.match(outra.out, /^Nada a importar no dev \(gestor-imobiliario-dev\): as 6 tarefas já existiam\./);
    assert.ok(!outra.chamadas.some((c) => c.tipo === 'escrever'));
    assert.equal(dev.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 6);
    dev.exec("UPDATE kanban_cartoes SET titulo = 'Mudado à mão' WHERE numero = 14");
    const mais = { issues: { nodes: JIRA.issues.nodes.concat([noJira('KAN-80', 'Human Tests', 'Tarefa', 'Medium', [], '2026-11-01T10:00:00.000+0000', '2026-11-01T10:00:00.000+0000')]) } };
    const r = corre(['importar-jira', 'jira.json'], { dev }, { lerFicheiro: () => JSON.stringify(mais) });
    assert.match(r.out, /^Importei 1 cartão do Jira .*O contador ficou em KAN-80\.\nSaltei 6 chaves que já existiam: KAN-4, KAN-14, KAN-71, KAN-73, KAN-76, KAN-77\./);
    assert.match(r.out, /Atenção: o KAN-14 que já existe tem outro título \(«Mudado à mão»\)/);
    assert.deepEqual(ordemDe(dev, 'human-tests'), [73, 71, 80]);
    assert.equal(dev.prepare('SELECT COUNT(*) AS n FROM kanban_historico').get().n, 7);
  });

  test('o contador fica no maior número, também quando a base já tinha cartões criados por cima', () => {
    const dev = novaBase();
    poeCartao(dev, 90);
    corre(['importar-jira', 'jira.json'], { dev }, { lerFicheiro: () => JSON.stringify(JIRA) });
    assert.equal(dev.prepare('SELECT ultimo FROM kanban_contador').get().ultimo, 90);
    corre(['criar', '--titulo', 'Depois'], { dev });
    assert.ok(cartaoN(dev, 91), 'o seguinte é o 91');
  });

  test('um estado, um tipo ou uma prioridade que não conhece param tudo antes de escrever, com a lista', () => {
    const dev = novaBase();
    const mau = { issues: { nodes: JIRA.issues.nodes.concat([
      noJira('KAN-90', 'Em revisão', 'Tarefa', 'Medium', [], '2026-11-01T10:00:00.000+0000', '2026-11-01T10:00:00.000+0000'),
      noJira('KAN-91', 'A fazer', 'Spike', 'Urgente', [], '2026-11-01T10:00:00.000+0000', 'ontem'),
      noJira('KAN-0', 'A fazer', 'Tarefa', 'Medium', [], '2026-11-01T10:00:00.000+0000', '2026-11-01T10:00:00.000+0000'),
      noJira('KAN-92', 'A fazer', 'Tarefa', 'Medium', [], '2026-11-01T10:00:00.000+0000', '2026-11-01T10:00:00.000+0000', { pai: 'KAN-500' }),
    ]) } };
    const r = corre(['importar-jira', 'jira.json'], { dev }, { lerFicheiro: () => JSON.stringify(mau) });
    assert.equal(r.codigo, 1);
    for (const re of [/Não importei nada/, /Estados que não conheço: «Em revisão» \(conheço: A fazer, Auto Tests, Human Tests, Concluído, Para depois\)/,
      /Tipos que não conheço: «Spike»/, /Prioridades que não conheço: «Urgente»/, /KAN-91: a data de atualização «ontem» não se lê/,
      /KAN-0: a chave não é KAN-N/, /KAN-92: o pai KAN-500 não está no ficheiro nem na base/]) assert.match(r.err, re);
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
    assert.equal(dev.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 0);
    assert.throws(() => planoDoJira({ nada: 1 }, [], []), /forma da exportação do Jira/);
    assert.match(corre(['importar-jira', 'x.json'], { dev }, { lerFicheiro: () => '{' }).err, /Não consegui ler o JSON de x\.json/);
  });
});

/* ------------------------- o sincronizar -------------------------------- */

// Recebe: db; linhas — [id, status, extra] dos pedidos a inserir (extra: colunas a mais).
// Devolve: nada.
function poePedidos(db, linhas) {
  linhas.forEach(([id, status, extra = {}]) => {
    const l = Object.assign({ id, user_id: 'U1', kind: 'sugestao', subject: 'Pedido ' + id, body: 'Queria ' + id + '.', status, category: 'user', created_at: 1, updated_at: 1 }, extra);
    const cols = Object.keys(l);
    db.prepare('INSERT INTO tickets (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
  });
}

describe('o sincronizar', () => {
  // Recebe: nada. Devolve: { prod, dev } — os pedidos de cada lado.
  function bases() {
    const prod = novaBase(), dev = novaBase();
    poePedidos(prod, [
      ['p-aceite', 'criado', { accepted_at: 10 }], ['p-res', 'resolucao', { accepted_at: 11 }],
      ['p-prop', 'resolucao', { accepted_at: 12, draft_reply: 'Olá' }], ['p-fim', 'concluido', { accepted_at: 13, accepted_changes: 'Só o PDF.' }],
      ['p-decidir', 'criado'], ['p-recusado', 'concluido', { accepted_at: 14, refused_at: 15 }], ['e-erro', 'criado', { category: 'client', accepted_at: 16 }],
    ]);
    poePedidos(dev, [['d-aceite', 'criado', { accepted_at: 20 }]]);
    return { prod, dev };
  }

  test('cria os cartões dos pedidos aceites (da produção e do dev) no dev, pela regra; a produção só se lê', () => {
    const b = bases();
    const r = corre(['sincronizar'], b);
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^Sincronização dos pedidos aceites no dev \(gestor-imobiliario-dev\): 6 pedidos lidos \(5 da produção, 1 do dev\)\.\nCriei 5 cartões: /);
    assert.match(r.out, /Não movi nenhum cartão\.\nOs outros: 1 recusado \(sem cartão\)\./);
    const porOrigem = (id) => b.dev.prepare("SELECT * FROM kanban_cartoes WHERE origem_tipo = 'pedido' AND origem_id = ?").get(id);
    assert.deepEqual(['p-aceite', 'p-res', 'p-prop', 'p-fim', 'd-aceite'].map((id) => [porOrigem(id).coluna_id, porOrigem(id).origem_estado, porOrigem(id).tipo]), [
      ['a-fazer', 'aceite', 'historia'], ['auto-tests', 'resolucao', 'historia'], ['human-tests', 'proposta', 'historia'], ['concluido', 'concluido', 'historia'], ['a-fazer', 'aceite', 'historia'],
    ]);
    assert.match(porOrigem('p-fim').descricao, /Só o PDF\.\n\nPedido #PFIM\.$/);
    assert.equal(porOrigem('p-fim').relator_id, 'claude');
    assert.equal(b.dev.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 5);
    assert.equal(b.prod.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'kanban_cartoes'").get().n, 1);
    assert.equal(b.prod.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 0, 'nada se escreveu na produção');
    const naProducao = r.chamadas.filter((c) => c.alvo === 'prod');
    assert.ok(naProducao.length >= 1 && naProducao.every((c) => c.tipo === 'ler' && c.instrucoes.every(soLeitura)), 'na produção, só SELECT');
    assert.deepEqual(r.chamadas.filter((c) => c.tipo === 'escrever').map((c) => c.alvo), ['dev']);
  });

  test('repetir não escreve nem duplica; um pedido que mudou move o cartão, uma vez', () => {
    const b = bases();
    corre(['sincronizar'], b);
    let r = corre(['sincronizar'], b);
    assert.match(r.out, /Nada a acertar: criei 0 cartões e movi 0\.\nOs outros: 5 já em dia, 1 recusado \(sem cartão\)\./);
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
    b.prod.exec("UPDATE tickets SET status = 'resolucao' WHERE id = 'p-aceite'");
    r = corre(['sincronizar'], b);
    assert.match(r.out, /Não criei nenhum cartão\.\nMovi 1 cartão: KAN-\d+ A fazer → Auto Tests\./);
    assert.equal(b.dev.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 5);
    const k = b.dev.prepare("SELECT id FROM kanban_cartoes WHERE origem_id = 'p-aceite'").get();
    assert.deepEqual(b.dev.prepare("SELECT campo, antes, depois, autor_id FROM kanban_historico WHERE cartao_id = ? AND campo = 'coluna'").all(k.id).map((h) => ({ ...h })),
      [{ campo: 'coluna', antes: 'a-fazer', depois: 'auto-tests', autor_id: 'claude' }]);
    assert.match(corre(['sincronizar'], b).out, /Nada a acertar/);
  });

  test('um cartão movido à mão para Concluído não sai de lá; um removido fica como está', () => {
    const b = bases();
    corre(['sincronizar'], b);
    b.dev.exec("UPDATE kanban_cartoes SET coluna_id = 'concluido' WHERE origem_id = 'p-res'");
    b.dev.exec("UPDATE kanban_cartoes SET removed_at = 9 WHERE origem_id = 'p-prop'");
    b.prod.exec("UPDATE tickets SET status = 'concluido' WHERE id IN ('p-res', 'p-prop')");
    const r = corre(['sincronizar'], b);
    assert.match(r.out, /1 cartão mudou só o estado visto/);
    assert.match(r.out, /1 com o cartão removido \(fica como está\)/);
    assert.equal(b.dev.prepare("SELECT coluna_id FROM kanban_cartoes WHERE origem_id = 'p-res'").get().coluna_id, 'concluido');
  });

  test('com --local lê e escreve só na base isolada', () => {
    const local = novaBase();
    poePedidos(local, [['l-1', 'criado', { accepted_at: 1 }]]);
    const r = corre(['sincronizar', '--local'], { local });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^Sincronização dos pedidos aceites na base isolada \(--local\): 1 pedido lido\.\nCriei 1 cartão: KAN-1 «Pedido l-1» \(A fazer\)\./);
    assert.deepEqual([...new Set(r.chamadas.map((c) => c.alvo))], ['local']);
  });
});

/* ------------------------- o qa.mjs e o cartão do ticket ---------------- */

describe('o qa.mjs move o cartão do ticket, depois do ticket e sem nunca o fazer falhar', () => {
  const ID = 'aaaaaaaa-1111-4222-8333-444444444444';
  // Recebe: db. Devolve: a função que corre um texto de SQL numa transação (como uma chamada ao wrangler).
  const correrEm = (db) => (sql) => { db.exec('BEGIN'); try { db.exec(sql); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } };
  // Recebe: comCartao — se o ticket já tem o cartão. Devolve: a base com o ticket de QA (e o cartão, criado pela regra).
  function comTicket(comCartao) {
    const db = novaBase();
    db.exec("INSERT INTO qa_tickets (id, user_id, body, severity, status, created_at, updated_at) VALUES ('" + ID + "', 'U1', 'O Guardar não responde', 'bloqueia', 'a-fazer', 1, 1)");
    if (comCartao) {
      const ev = { tipo: 'qa', id: ID, estado: 'a-fazer', agora: 2, novo: { uuid: 'cartao-qa', ...cartaoDoTicketQa({ id: ID, body: 'O Guardar não responde', severity: 'bloqueia' }) } };
      correrEm(db)(passosDaSincronizacao(ev).map(sqlEmTexto).join(';\n'));
    }
    return db;
  }
  const novoCartao = () => ({ uuid: 'cartao-novo', ...cartaoDoTicketQa({ id: ID, body: 'O Guardar não responde', severity: 'bloqueia' }) });

  test('comecar, resolver (com a nota e o commit como comentário) e reabrir levam o cartão, assinado pelo Claude', () => {
    const db = comTicket(true);
    const correr = correrEm(db);
    correr(sqlNaColuna(ID, 'auto-tests', 10));
    assert.equal(acertarCartao(correr, { id: ID, estado: 'auto-tests', agora: 10, novo: novoCartao() }), '');
    assert.equal(db.prepare(sqlUm(ID)).get().status, 'auto-tests');
    assert.equal(db.prepare("SELECT coluna_id FROM kanban_cartoes WHERE id = 'cartao-qa'").get().coluna_id, 'auto-tests');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 1, 'o cartão que já existe não se duplica');
    const nota = notaDaResolucao("Corrigido o encaixe; BEGIN TRANSACTION e 'plicas'", 'abc1234');
    correr(sqlNaColuna(ID, 'human-tests', 20, nota));
    assert.equal(acertarCartao(correr, { id: ID, estado: 'human-tests', agora: 20, novo: novoCartao(), comentario: { uuid: 'com-1', texto: nota } }), '');
    assert.doesNotMatch(sqlDoCartao({ id: ID, estado: 'human-tests', agora: 20, comentario: { uuid: 'c', texto: nota } }), /BEGIN TRANSACTION/);
    assert.doesNotMatch(sqlNaColuna(ID, 'human-tests', 20, nota), /BEGIN TRANSACTION/);
    const k = db.prepare("SELECT coluna_id, origem_estado FROM kanban_cartoes WHERE id = 'cartao-qa'").get();
    assert.deepEqual({ ...k }, { coluna_id: 'human-tests', origem_estado: 'human-tests' });
    assert.equal(db.prepare(sqlUm(ID)).get().resolution, nota);
    assert.deepEqual({ ...db.prepare('SELECT autor_id, autor_nome, texto FROM kanban_comentarios').get() }, { autor_id: 'claude', autor_nome: 'Claude', texto: nota });
    correr(sqlNaColuna(ID, 'a-fazer', 30));
    assert.equal(acertarCartao(correr, { id: ID, estado: 'a-fazer', agora: 30, novo: novoCartao() }), '');
    assert.equal(db.prepare("SELECT coluna_id FROM kanban_cartoes WHERE id = 'cartao-qa'").get().coluna_id, 'a-fazer');
    assert.equal(db.prepare(sqlUm(ID)).get().resolution, nota, 'a resolução fica');
    assert.deepEqual(db.prepare("SELECT antes, depois, autor_id FROM kanban_historico WHERE campo = 'coluna' ORDER BY id").all().map((h) => ({ ...h })), [
      { antes: 'a-fazer', depois: 'auto-tests', autor_id: 'claude' }, { antes: 'auto-tests', depois: 'human-tests', autor_id: 'claude' },
      { antes: 'human-tests', depois: 'a-fazer', autor_id: 'claude' },
    ]);
  });

  test('um ticket antigo, sem cartão, ganha-o ao mudar de coluna (e o mover leva-o a Para depois)', () => {
    const db = comTicket(false);
    const correr = correrEm(db);
    correr(sqlNaColuna(ID, 'auto-tests', 10));
    assert.equal(acertarCartao(correr, { id: ID, estado: 'auto-tests', agora: 10, novo: novoCartao() }), '');
    assert.deepEqual({ ...db.prepare("SELECT coluna_id, origem_tipo, origem_id FROM kanban_cartoes").get() }, { coluna_id: 'auto-tests', origem_tipo: 'qa', origem_id: ID });
    correr(sqlNaColuna(ID, 'para-depois', 20));
    assert.equal(acertarCartao(correr, { id: ID, estado: 'para-depois', agora: 20, novo: novoCartao() }), '');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n, 1);
    assert.equal(db.prepare('SELECT coluna_id FROM kanban_cartoes').get().coluna_id, 'para-depois');
    assert.equal(db.prepare(sqlUm(ID)).get().status, 'para-depois');
  });

  test('se o kanban falha, o ticket já mudou e o cartão só deixa uma linha a dizer porquê', () => {
    const db = comTicket(false);
    const correr = correrEm(db);
    correr(sqlNaColuna(ID, 'auto-tests', 10));
    assert.equal(db.prepare(sqlUm(ID)).get().status, 'auto-tests', 'o ticket mudou antes de se tocar no cartão');
    const semTabelas = () => { throw new Error('D1_ERROR: no such table: kanban_cartoes: SQLITE_ERROR'); };
    assert.equal(acertarCartao(semTabelas, { id: ID, estado: 'auto-tests', agora: 10, novo: novoCartao() }),
      'O cartão do kanban não se acertou: esta base ainda não tem as tabelas do kanban (a migração 0028). O ticket ficou como devia.');
    const nenhumaTabela = semKanban(comTicket(false));
    assert.match(acertarCartao(correrEm(nenhumaTabela), { id: ID, estado: 'auto-tests', agora: 10, novo: novoCartao() }), /não se acertou: esta base ainda não tem as tabelas do kanban/);
    assert.match(acertarCartao(() => { throw new Error('rede em baixo\nmais'); }, { id: ID, estado: 'a-fazer', agora: 1 }), /não se acertou: rede em baixo\. O ticket/);
  });

  test('nos quatro comandos, o ticket muda primeiro e sozinho, e o cartão vem depois, numa chamada à parte, com a linha na saída', () => {
    const src = readFileSync(new URL('../scripts/qa.mjs', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const corpoDe = (nome) => src.slice(src.indexOf('function ' + nome + '('), src.indexOf('\n}\n', src.indexOf('function ' + nome + '(')));
    const lc = corpoDe('levarParaColuna');
    const iUpdate = lc.indexOf('executar(a, sqlNaColuna(l.id, coluna, agora, opcoes.resolucao))');
    const iConfere = lc.indexOf('umTicket(a, l.id)');
    const iCartao = lc.indexOf('acertarCartao((sql) => executar(a, sql),');
    assert.ok(iUpdate > 0 && iConfere > iUpdate && iCartao > iConfere, 'o UPDATE sozinho, a confirmação, e só depois o cartão');
    assert.match(lc, /novo: cartaoNovo\(l\)/, 'com um cartão novo para os tickets antigos');
    for (const [cmd, coluna] of [['cmdComecar', 'QA_EM_CURSO'], ['cmdResolver', 'QA_RESOLVIDO'], ['cmdReabrir', 'QA_NOVO'], ['cmdMover', 'c.id']]) {
      const corpo = corpoDe(cmd);
      assert.match(corpo, new RegExp('levarParaColuna\\(a, \\w+, ' + coluna.replace('.', '\\.')), cmd + ' leva o ticket para ' + coluna);
      assert.match(corpo, /\(aviso \? '\\n' \+ aviso : ''\)/, cmd + ' junta a linha do cartão à saída');
    }
    assert.match(src, /comentario: \{ uuid: randomUUID\(\), texto: resolucao/);
  });
});

/* ------------------------- a fila de trabalho -------------------------- */

const MARTINHO = { id: '123456789', nome: 'Martinho Santos' };
const EU = { id: 'claude', nome: 'Claude' };
const SHA = 'abc1234def5678abc1234def5678abc1234def56';
// os primeiros bytes de um PNG e de um WebP (tipoDaImagem lê os 12 primeiros)
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x10, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

// Recebe: db; numero — o N do cartão; autor — {id, nome}; texto; quando — ms.
// Devolve: nada; insere o comentário no KAN-N.
function poeComentario(db, numero, autor, texto, quando) {
  db.prepare('INSERT INTO kanban_comentarios (id, cartao_id, autor_id, autor_nome, texto, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('m-' + (++seq), 'k' + numero, autor.id, autor.nome, texto, quando, quando);
}

// Recebe: db; de e para — os N; tipo (opcional) — 'bloqueia' ou 'relaciona'.
// Devolve: nada; liga os dois cartões.
function poeLigacao(db, de, para, tipo = 'bloqueia') {
  db.prepare('INSERT INTO kanban_ligacoes (id, de_id, para_id, tipo, autor_id, created_at) VALUES (?, ?, ?, ?, ?, ?)').run('l-' + (++seq), 'k' + de, 'k' + para, tipo, 'claude', seq);
}

// Recebe: db; numero; id — o do anexo; extra (opcional) — colunas a mais (chave, nome, tipo).
// Devolve: nada; insere o anexo no KAN-N, com a chave do R2 que as rotas dão.
function poeAnexo(db, numero, id, extra = {}) {
  const l = Object.assign({ id, cartao_id: 'k' + numero, chave: 'kanban/k' + numero + '/' + id, nome: 'captura.png', tipo: 'image/png', tamanho: 2048, autor_id: MARTINHO.id, autor_nome: MARTINHO.nome, created_at: 5 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO kanban_anexos (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
}

// Recebe: db; coluna (opcional). Devolve: as linhas do audit_log do Claude (acao, alvo), pela ordem.
const rastoDe = (db) => db.prepare("SELECT acao, alvo, detalhe FROM audit_log WHERE quem = 'claude' ORDER BY id").all().map((r) => ({ ...r }));

// Recebe: nada. Devolve: um publicadoDev que conta as chamadas e diz «publicado».
function publicadoSim() {
  const f = (sha) => { f.vezes.push(sha); return { publicado: true, sha, razao: 'Testes e Deploy verdes.' }; };
  f.vezes = [];
  return f;
}

// Recebe: argv. Devolve: { codigo, err, chamadas } do principal sem bases: qualquer chamada ao wrangler rebentava.
function semWrangler(argv) {
  const r = corre(argv, {}, { publicadoDev: () => assert.fail('publicadoDev'), descarregar: () => assert.fail('descarregar') });
  return r;
}

describe('fila, anexo, comecar, resolver e reabrir: os argumentos', () => {
  test('os comandos novos estão no COMANDOS e no USO, com as opções da interface', () => {
    for (const c of ['fila', 'anexo', 'comecar', 'resolver', 'reabrir']) {
      assert.ok(COMANDOS.includes(c), c);
      assert.match(USO, new RegExp('node scripts/kanban\\.mjs ' + c + ' '));
    }
    assert.ok(USO.includes('node scripts/kanban.mjs resolver <KAN-N> --nota "…" (--commit <sha> --pontos-cegos <ficheiro.json> | --sem-commit) [--provas <provas.json> | (--testar "…" | --teste "Título :: 1. … 2. …" --teste "…") --sem-provas "razão"] [--foto "nome=<imagem>"]… [--local]'));
    assert.ok(USO.includes('node scripts/kanban.mjs partir <KAN-N> (--provas <provas.json> | --teste "Título :: 1. … 2. …" --teste "…" --sem-provas "razão") [--local]'));
    assert.ok(USO.includes('node scripts/kanban.mjs anexo <KAN-N> [<id-do-anexo>] [--para <pasta>] [--local]'));
  });

  test('fila, anexo, comecar e reabrir: o que se lê de cada um', () => {
    assert.deepEqual([lerArgumentos(['fila']).json, lerArgumentos(['fila', '--json', '--local']).local], [false, true]);
    const a = lerArgumentos(['anexo', 'KAN-5', 'abc-123', '--para', ' C:/tmp/x ']);
    assert.deepEqual([a.numero, a.anexo, a.para, a.local], [5, 'abc-123', 'C:/tmp/x', false]);
    assert.equal(lerArgumentos(['anexo', '5']).anexo, null);
    const c = lerArgumentos(['comecar', 'KAN-5', 'kan-7', '5', '9', '--local']);
    assert.deepEqual([c.numero, c.numeros, c.local], [5, [5, 7, 9], true]);
    assert.equal(lerArgumentos(['reabrir', 'KAN-3']).numero, 3);
  });

  test('resolver: a nota, um de --commit e --sem-commit, e o --testar', () => {
    const r = lerArgumentos(['resolver', 'KAN-5', '--nota', '  Feito.  ', '--commit', 'ABC1234', ...PONTOS_CEGOS, '--testar=Abre o quadro.', '--sem-provas', 'só no telemóvel']);
    assert.deepEqual([r.numero, r.nota, r.commit, r.semCommit, r.testar], [5, 'Feito.', 'abc1234', false, 'Abre o quadro.']);
    const s = lerArgumentos(['resolver', 'KAN-5', '--nota=Sem código.', '--sem-commit', '--local']);
    assert.deepEqual([s.commit, s.semCommit, s.testar, s.local], [null, true, null, true]);
    assert.equal(notaDoResolver('Feito.', SHA), 'Feito.\n\nCommit: abc1234');
    assert.equal(notaDoResolver(' Feito. ', null), 'Feito.');
  });

  test('fila, anexo, comecar, resolver e reabrir recusam o que não serve com o código 2, sem chegar ao wrangler', () => {
    for (const argv of [['fila', '--todos'], ['fila', 'KAN-1'], ['fila', '--coluna', 'a-fazer'], ['anexo'], ['anexo', 'KAN-1', 'a', 'b'], ['anexo', 'KAN-1', "x' OR 1=1"],
      ['anexo', 'KAN-1', '--para', '  '], ['anexo', 'KAN-1', '--json'], ['comecar'], ['comecar', 'KAN-1', 'KAN-0'], ['comecar', 'KAN-1', '--sem-commit'],
      ['resolver', 'KAN-1'], ['resolver', 'KAN-1', '--nota', 'x'], ['resolver', 'KAN-1', '--nota', 'x', '--commit', SHA, '--sem-commit'],
      ['resolver', 'KAN-1', '--nota', '  ', '--sem-commit'], ['resolver', 'KAN-1', '--nota', 'x', '--commit', 'zzz1234'], ['resolver', 'KAN-1', '--nota', 'x', '--commit', 'abc12'],
      ['resolver', 'KAN-1', '--nota', 'x'.repeat(4001), '--sem-commit'], ['resolver', 'KAN-1', '--nota', 'x', '--sem-commit', '--testar', ' '],
      ['resolver', 'KAN-1', '--nota', 'x', '--sem-commit=1'], ['resolver', '--nota', 'x', '--sem-commit'], ['resolver', 'KAN-1', 'KAN-2', '--nota', 'x', '--sem-commit'],
      ['reabrir'], ['reabrir', 'KAN-1', '--coluna', 'a-fazer'], ['reabrir', 'KAN-1', 'KAN-2']]) {
      const r = semWrangler(argv);
      assert.equal(r.codigo, 2, JSON.stringify(argv) + ': ' + r.err);
      assert.equal(r.chamadas.length, 0, JSON.stringify(argv));
    }
    assert.match(semWrangler(['resolver', 'KAN-1', '--nota', 'x']).err, /precisa de --commit <sha> \(a mudança, publicada no dev\) ou de --sem-commit/);
    assert.match(semWrangler(['resolver', 'KAN-1', '--nota', 'x', '--commit', SHA, '--sem-commit']).err, /Ou --commit ou --sem-commit, não os dois/);
  });

  test('a linha de comandos: o resolver sem commit sai com 2 e o uso, sem chamar o wrangler nem o git', () => {
    const r = spawnSync(process.execPath, [SCRIPT, 'resolver', 'KAN-5', '--nota', 'x'], { encoding: 'utf8', env: Object.assign({}, process.env, { KANBAN_VERBOSO: '1' }) });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /^kanban: O resolver precisa de --commit/);
    assert.match(r.stderr, /node scripts\/kanban\.mjs fila \[--json\] \[--local\]/);
    assert.doesNotMatch(r.stderr, /\[kanban\] (wrangler|git|gh)|Warning|\bat \S+:\d+/);
  });
});

describe('a fila', () => {
  // Recebe: nada. Devolve: a base com uma fila que mostra tudo: prioridades, um bloqueado, origens, comentários e anexos.
  function comFila() {
    const dev = novaBase();
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q-1', 'U1', 'O Guardar não responde', 'a-fazer', 1, 1)");
    poePedidos(dev, [['d-pedido', 'resolucao', { accepted_at: 3 }]]);
    poeCartao(dev, 1, 'a-fazer', { posicao: 10, prioridade: 3, descricao: 'Fazer a coisa.\nCom duas linhas.' });
    poeCartao(dev, 2, 'a-fazer', { posicao: 30, prioridade: 1, titulo: 'Urgente', tipo: 'erro' });
    poeCartao(dev, 3, 'a-fazer', { posicao: 20, prioridade: 1, titulo: 'Urgente de cima' });
    poeCartao(dev, 4, 'auto-tests', { posicao: 1, origem_tipo: 'qa', origem_id: 'q-1', origem_estado: 'auto-tests', tipo: 'erro' });
    poeCartao(dev, 5, 'a-fazer', { posicao: 40, prioridade: 5, origem_tipo: 'pedido', origem_id: 'p-da-producao', origem_estado: 'aceite' });
    poeCartao(dev, 6, 'auto-tests', { posicao: 2, prioridade: 4, origem_tipo: 'pedido', origem_id: 'd-pedido', origem_estado: 'resolucao' });
    poeCartao(dev, 7, 'human-tests');
    poeCartao(dev, 8, 'para-depois');
    poeCartao(dev, 9, 'concluido', { titulo: 'Já feito' });
    poeCartao(dev, 10, 'a-fazer', { removed_at: 7, titulo: 'Removido' });
    poeCartao(dev, 11, 'concluido', { pai_id: 'k1', tipo: 'subtarefa', titulo: 'Sub feita' });
    poeLigacao(dev, 7, 2);           // o KAN-7 (Human Tests) bloqueia o KAN-2
    poeLigacao(dev, 9, 3);           // o KAN-9 (Concluído) já não bloqueia o KAN-3
    poeComentario(dev, 1, MARTINHO, 'Primeiro, antes do Claude.', 10);
    poeComentario(dev, 1, EU, 'Respondido.', 20);
    poeComentario(dev, 1, MARTINHO, 'E agora isto?', 30);
    poeComentario(dev, 1, { id: 'automatico', nome: 'Sincronização' }, 'Movido.', 40);
    poeComentario(dev, 3, MARTINHO, 'Sem resposta ainda.', 5);
    poeAnexo(dev, 1, 'anx-1');
    return dev;
  }

  test('fila: só A fazer e Auto Tests, pela ordem do quadro, e em cada uma pela prioridade e pela posição', () => {
    const r = corre(['fila'], { dev: comFila() });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^Fila do kanban no dev \(gestor-imobiliario-dev\): A fazer 4, Auto Tests 2 \(6 cartões\); 2 comentários por responder, 1 bloqueado, 1 de um ticket de QA, 2 de pedidos \(tratam-se pela skill ticket\)\.\n/);
    const chaves = [...r.out.matchAll(/^### (KAN-\d+)/gm)].map((m) => m[1]);
    assert.deepEqual(chaves, ['KAN-3', 'KAN-2', 'KAN-1', 'KAN-5', 'KAN-4', 'KAN-6']);
    assert.ok(r.out.indexOf('## A fazer (4)') < r.out.indexOf('## Auto Tests (2)'));
    assert.doesNotMatch(r.out, /### KAN-(7|8|9|10|11) |Título: Removido/, 'nem Human Tests, nem Para depois, nem Concluído, nem removidos, nem as subtarefas à parte');
    assert.doesNotMatch(r.out, /Histórico:/);
  });

  test('fila: o cartão por extenso, com os bloqueios à cabeça, os anexos com o comando e os comentários por responder marcados e contados', () => {
    const r = corre(['fila'], { dev: comFila() });
    assert.match(r.out, /### KAN-2 · Erro · Mais alta\nBLOQUEADO por KAN-7 «Cartão 7» \(em «Human Tests»\)\.\n/);
    assert.match(r.out, /### KAN-3 · Tarefa · Mais alta · 1 comentário por responder\nTítulo: Urgente de cima/, 'quem bloqueia acabou: sem destaque');
    assert.match(r.out, /Ligações:\n {2}é bloqueado por KAN-9 «Já feito» \(Produção\)/);
    assert.match(r.out, /### KAN-1 · Tarefa · Média · 1 comentário por responder\n/);
    assert.match(r.out, /Descrição:\n {2}Fazer a coisa\.\n {2}Com duas linhas\.\nSubtarefas \(1 de 1 feitas\):\n {2}KAN-11 · Subtarefa/);
    assert.match(r.out, /Anexos \(1; busca-se com node scripts\/kanban\.mjs anexo KAN-1\):\n {2}captura\.png \(image\/png, 2 KB\) — Martinho Santos, .+ — node scripts\/kanban\.mjs anexo KAN-1 anx-1\n/);
    assert.match(r.out, /Comentários \(4, 1 por responder\):\n {2}Martinho Santos · .+\n {4}Primeiro, antes do Claude\.\n {2}Claude · .+\n {4}Respondido\.\n {2}Martinho Santos · [^\n]+ · POR RESPONDER\n {4}E agora isto\?\n {2}Sincronização · [^\n]+\n {4}Movido\./);
    assert.doesNotMatch(r.out, /Primeiro, antes do Claude\.[^\n]*POR RESPONDER|Sincronização · [^\n]*POR RESPONDER/);
  });

  test('fila: o cartão de um ticket de QA trata-se aqui e mostra o ticket; o de um pedido diz o comando do ticket.mjs (do dev; da produção)', () => {
    const r = corre(['fila'], { dev: comFila() });
    assert.match(r.out, /### KAN-4[\s\S]*Origem: ticket de QA q-1 \(último estado visto: auto-tests\):\n {2}O Guardar não responde\n {2}Quem: Maria <maria@x\.pt> · .+\n {2}Gravidade: nenhuma escolhida\n {2}Captura: não\n {2}Contexto: nenhum\n {2}Trata-se aqui, pela chave: o comecar, o resolver e o reabrir levam o ticket com o cartão\.\n/);
    assert.doesNotMatch(r.out, /qa\.mjs|skill qa/, 'a fila já não manda nada para o qa.mjs');
    assert.match(r.out, /Origem: pedido d-pedido \(último estado visto: resolucao\):\n {2}Pedido d-pedido\n {2}Este cartão trata-se pelo scripts\/ticket\.mjs \(a skill ticket\), com o id do pedido: node scripts\/ticket\.mjs comecar d-pedido --dev\n/);
    assert.match(r.out, /Origem: pedido p-da-producao \(último estado visto: aceite\) — não está nesta base \(um pedido da produção\)\n {2}Este cartão trata-se pelo scripts\/ticket\.mjs \(a skill ticket\), com o id do pedido: node scripts\/ticket\.mjs comecar p-da-producao --prod\n/);
    const local = corre(['fila', '--local'], { local: comFila() });
    assert.match(local.out, /^Fila do kanban na base isolada \(--local\)/);
    assert.match(local.out, /node scripts\/ticket\.mjs comecar d-pedido --local\n/);
    assert.match(local.out, /node scripts\/kanban\.mjs anexo KAN-1 anx-1 --local\n/);
  });

  test('fila: o ticket de QA por extenso — quem (o Discord do /test), a gravidade, a captura com o comando, o contexto e a resolução anterior; removido, diz-se', () => {
    const dev = comFila();
    const ctx = { ecra: { tab: 'casas', modal: 'Nova renda' }, janela: { w: 384, h: 785, dpr: 2.8 }, tema: { escolhido: 'auto', escuro: true, forcado: true }, ponteiro: 'touch' };
    dev.prepare("UPDATE qa_tickets SET severity = 'incomoda', image_key = 'qa/q-1', discord_id = '99', discord_nome = 'Martinho', context = ?, resolution = 'Tentei X.' WHERE id = 'q-1'").run(JSON.stringify(ctx));
    const r = corre(['fila'], { dev });
    assert.match(r.out, /\n {2}Quem: Martinho \(Discord 99\), com uma conta de teste · .+\n {2}Gravidade: incomoda\n {2}Captura: sim — node scripts\/kanban\.mjs anexo KAN-4 captura\n {2}Contexto:\n {4}Ecrã: separador «casas», janela aberta «Nova renda»\n {4}Janela: 384×785 px a 2\.8x\n {4}Tema: escolhido «auto», a ver escuro, escurecido à força pelo browser\n {4}Ponteiro: touch\n {2}Resolução anterior \(foi reaberto — o que já se tentou\):\n {4}Tentei X\.\n/);
    const j = JSON.parse(corre(['fila', '--json'], { dev }).out).cartoes.find((c) => c.chave === 'KAN-4');
    assert.equal(j.origem.captura, 'node scripts/kanban.mjs anexo KAN-4 captura');
    assert.equal(j.origem.ticket.severity, 'incomoda');
    dev.exec("UPDATE qa_tickets SET removed_at = 5 WHERE id = 'q-1'");
    assert.match(corre(['fila'], { dev }).out, /O TICKET FOI REMOVIDO na app: não se mexe no cartão/);
  });

  test('fila: numa só leitura, sejam quantos forem os cartões, e só com SELECT', () => {
    const pouca = corre(['fila'], { dev: comFila() });
    const muita = comFila();
    for (let n = 20; n < 60; n++) { poeCartao(muita, n, n % 2 ? 'a-fazer' : 'auto-tests'); poeComentario(muita, n, MARTINHO, 'Olá ' + n, n); poeAnexo(muita, n, 'a' + n); }
    const r = corre(['fila'], { dev: muita });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /\(46 cartões\)/);
    assert.equal(pouca.chamadas.length, 1);
    assert.equal(r.chamadas.length, 1, 'uma chamada, com 46 cartões como com 6');
    assert.equal(r.chamadas[0].instrucoes.length, sqlFila().length);
    assert.ok(r.chamadas.every((c) => c.tipo === 'ler' && c.instrucoes.every(soLeitura)));
  });

  test('fila --json: as colunas e os cartões com os detalhes, comentariosPorResponder, bloqueadoPor e os comandos', () => {
    const j = JSON.parse(corre(['fila', '--json'], { dev: comFila() }).out);
    assert.equal(j.alvo, 'dev');
    assert.deepEqual(j.colunas, [{ id: 'a-fazer', nome: 'A fazer', cartoes: 4 }, { id: 'auto-tests', nome: 'Auto Tests', cartoes: 2 }]);
    assert.deepEqual(j.cartoes.map((c) => c.chave), ['KAN-3', 'KAN-2', 'KAN-1', 'KAN-5', 'KAN-4', 'KAN-6']);
    const k1 = j.cartoes.find((c) => c.chave === 'KAN-1');
    assert.equal(k1.descricao, 'Fazer a coisa.\nCom duas linhas.');
    assert.deepEqual(k1.comentariosPorResponder.map((m) => m.texto), ['E agora isto?']);
    assert.deepEqual(k1.comentarios.map((m) => m.porResponder), [false, false, true, false]);
    assert.equal(k1.anexos[0].comando, 'node scripts/kanban.mjs anexo KAN-1 anx-1');
    assert.deepEqual(k1.subtarefas_lista.map((s) => s.chave), ['KAN-11']);
    assert.deepEqual(j.cartoes.find((c) => c.chave === 'KAN-2').bloqueadoPor, [{ chave: 'KAN-7', titulo: 'Cartão 7', coluna_id: 'human-tests' }]);
    const k4 = j.cartoes.find((c) => c.chave === 'KAN-4');
    assert.deepEqual([k4.origem.script, k4.origem.skill, k4.origem.comando, k4.origem.captura], ['scripts/kanban.mjs', 'ticket', 'node scripts/kanban.mjs comecar KAN-4', null]);
    assert.deepEqual([k4.origem.ticket.severity, k4.origem.ticket.removido, k4.origem.ticket.autor.nome], [null, false, 'Maria']);
    assert.equal(j.cartoes.find((c) => c.chave === 'KAN-5').origem.comando, 'node scripts/ticket.mjs comecar p-da-producao --prod');
    assert.ok(!('removed_at' in k1));
  });

  test('fila: as secções pela ordem do quadro e com o nome que as colunas têm (o master renomeia e reordena)', () => {
    const dev = comFila();
    dev.exec("UPDATE kanban_colunas SET nome = 'Por fazer', ordem = 9 WHERE id = 'a-fazer'");
    const r = corre(['fila'], { dev });
    assert.match(r.out, /^Fila do kanban no dev \(gestor-imobiliario-dev\): Auto Tests 2, Por fazer 4 \(6 cartões\)/);
    assert.ok(r.out.indexOf('## Auto Tests (2)') < r.out.indexOf('## Por fazer (4)'));
    assert.deepEqual([...r.out.matchAll(/^### (KAN-\d+)/gm)].map((m) => m[1]), ['KAN-4', 'KAN-6', 'KAN-3', 'KAN-2', 'KAN-1', 'KAN-5']);
    assert.deepEqual(JSON.parse(corre(['fila', '--json'], { dev }).out).colunas.map((k) => k.nome), ['Auto Tests', 'Por fazer']);
  });

  test('fila vazia: uma frase; sem as tabelas: diz-se e sai bem', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'human-tests');
    poeCartao(dev, 2, 'a-fazer', { removed_at: 3 });
    const r = corre(['fila'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.equal(r.out, 'Não há cartões por resolver em A fazer nem em Auto Tests no dev (gestor-imobiliario-dev).\n');
    assert.deepEqual(JSON.parse(corre(['fila', '--json'], { dev }).out).cartoes, []);
    const sem = corre(['fila'], { dev: semKanban(novaBase()) });
    assert.equal(sem.codigo, 0, sem.err);
    assert.match(sem.out, /^Tabelas por migrar\. A tabela kanban_\w+ ainda não existe no dev/);
    assert.equal(JSON.parse(corre(['fila', '--json', '--local'], { local: semKanban(novaBase()) }).out).porMigrar, true);
  });

  test('o ver também conta e marca os por responder, mostra os bloqueios e diz por onde se trata um cartão com origem', () => {
    const r = corre(['ver', 'KAN-4'], { dev: comFila() });
    assert.match(r.out, /Gravidade: nenhuma escolhida\n[\s\S]*Trata-se aqui, pela chave: o comecar, o resolver e o reabrir levam o ticket com o cartão\./);
    assert.match(corre(['ver', 'KAN-6'], { dev: comFila() }).out, /Este cartão trata-se pelo scripts\/ticket\.mjs \(a skill ticket\), com o id do pedido: node scripts\/ticket\.mjs comecar d-pedido --dev/);
    assert.match(r.out, /\nHistórico:/);
    const um = corre(['ver', 'KAN-1'], { dev: comFila() });
    assert.match(um.out, /^KAN-1 · Tarefa · Média · «A fazer» \(no dev \(gestor-imobiliario-dev\)\) · 1 comentário por responder\n/);
    assert.match(corre(['ver', 'KAN-2'], { dev: comFila() }).out, /\nBLOQUEADO por KAN-7 «Cartão 7» \(em «Human Tests»\)\./);
  });

  test('os anexos de uma resposta da pílula (KAN-165): a fila e o ver dizem de que comentário vêm, e o --json traz o comentario_id', () => {
    const dev = comFila();
    dev.prepare('INSERT INTO kanban_comentarios (id, cartao_id, autor_id, autor_nome, texto, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('m-resp', 'k4', MARTINHO.id, MARTINHO.nome, 'Anexei 2 ficheiros.', 50, 50);
    poeAnexo(dev, 4, 'anx-r1', { nome: 'ecra.webp', tipo: 'image/webp', comentario_id: 'm-resp', created_at: 51 });
    poeAnexo(dev, 4, 'anx-r2', { nome: 'fatura.pdf', tipo: 'application/pdf', comentario_id: 'm-resp', created_at: 52 });
    poeAnexo(dev, 4, 'anx-orfao', { nome: 'velho.pdf', tipo: 'application/pdf', comentario_id: 'm-que-saiu', created_at: 53 });
    poeAnexo(dev, 4, 'anx-t', { nome: 'novo.png', created_at: 6 });
    const r = corre(['fila'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /\n {2}ecra\.webp \(image\/webp, 2 KB\) — Martinho Santos, .+ — do comentário de Martinho Santos de .+ — node scripts\/kanban\.mjs anexo KAN-4 anx-r1\n/);
    assert.match(r.out, /\n {2}velho\.pdf \(application\/pdf, 2 KB\) — Martinho Santos, .+ — de um comentário removido — node scripts\/kanban\.mjs anexo KAN-4 anx-orfao\n/);
    assert.match(r.out, /\n {2}novo\.png \(image\/png, 2 KB\) — Martinho Santos, [^—\n]+ — node scripts\/kanban\.mjs anexo KAN-4 anx-t\n/, 'o do cartão não diz comentário');
    assert.match(r.out, /\n {4}Anexei 2 ficheiros\.\n {4}Com 2 anexos: ecra\.webp \(node scripts\/kanban\.mjs anexo KAN-4 anx-r1\), fatura\.pdf \(node scripts\/kanban\.mjs anexo KAN-4 anx-r2\)\n/);
    assert.match(corre(['ver', 'KAN-4'], { dev }).out, /fatura\.pdf \(application\/pdf, 2 KB\) — .+ — do comentário de Martinho Santos/);
    const k4 = JSON.parse(corre(['fila', '--json'], { dev }).out).cartoes.find((c) => c.chave === 'KAN-4');
    assert.deepEqual(k4.anexos.map((a) => [a.id, a.comentario_id]), [['anx-t', null], ['anx-r1', 'm-resp'], ['anx-r2', 'm-resp'], ['anx-orfao', 'm-que-saiu']]);
    assert.ok(k4.anexos.every((a) => !('chave' in a)), 'a chave do R2 não sai no --json');
  });

  test('uma base de antes da 0034 (sem o comentario_id) continua a dar a fila e o ver', () => {
    const dev = comFila();
    dev.exec('DROP INDEX IF EXISTS idx_kanban_anexos_comentario');
    dev.exec('ALTER TABLE kanban_anexos DROP COLUMN comentario_id');
    const r = corre(['fila'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /node scripts\/kanban\.mjs anexo KAN-1 anx-1/);
    assert.equal(corre(['ver', 'KAN-1'], { dev }).codigo, 0);
  });
});

describe('comecar', () => {
  test('comecar: leva os cartões ao topo de Auto Tests, numa escrita, com o histórico e o rasto; um que já lá estava fica e diz-se', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'a-fazer');
    poeCartao(dev, 2, 'para-depois');
    poeCartao(dev, 3, 'auto-tests', { posicao: 5 });
    const r = corre(['comecar', 'KAN-1', 'KAN-2', 'KAN-3'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.equal(r.out, 'KAN-1: «A fazer» → «Auto Tests» (no topo) no dev (gestor-imobiliario-dev).\nKAN-2: «Para depois» → «Auto Tests» (no topo) no dev (gestor-imobiliario-dev).\nKAN-3 já estava em «Auto Tests».\n');
    assert.deepEqual(ordemDe(dev, 'auto-tests'), [1, 2, 3], 'o primeiro dado fica no topo');
    assert.equal(r.chamadas.filter((c) => c.tipo === 'escrever').length, 1, 'uma só escrita');
    assert.deepEqual(historicoDe(dev, 1), [{ campo: 'coluna', antes: 'a-fazer', depois: 'auto-tests', autor_id: 'claude' }]);
    assert.deepEqual(historicoDe(dev, 3), [], 'o que já lá estava não mexe');
    assert.deepEqual(rastoDe(dev).map((x) => [x.acao, x.alvo]), [['kanban.comecar', 'KAN-2'], ['kanban.comecar', 'KAN-1']]);
    const outra = corre(['comecar', 'KAN-3'], { dev });
    assert.equal(outra.out, 'KAN-3 já estava em «Auto Tests».\n');
    assert.ok(!outra.chamadas.some((c) => c.tipo === 'escrever'));
  });

  test('comecar: recusa tudo, sem mexer em nenhum, quando um falha — e diz cada razão, com o comando certo', () => {
    const dev = novaBase();
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q-9', 'U1', 'Falha', 'a-fazer', 1, 1)");
    poePedidos(dev, [['d-1', 'criado', { accepted_at: 2 }]]);
    poeCartao(dev, 1, 'a-fazer');
    poeCartao(dev, 2, 'human-tests');
    poeCartao(dev, 3, 'concluido');
    poeCartao(dev, 4, 'a-fazer', { removed_at: 99 });
    poeCartao(dev, 5, 'a-fazer', { origem_tipo: 'qa', origem_id: 'q-9', origem_estado: 'a-fazer' });
    poeCartao(dev, 6, 'a-fazer', { origem_tipo: 'pedido', origem_id: 'd-1', origem_estado: 'aceite' });
    poeCartao(dev, 7, 'a-fazer', { origem_tipo: 'pedido', origem_id: 'p-prod', origem_estado: 'aceite' });
    poeCartao(dev, 8, 'staging');
    poeCartao(dev, 9, 'adiado');
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at, removed_at) VALUES ('q-fora', 'U1', 'Removido', 'a-fazer', 1, 1, 3)");
    poeCartao(dev, 10, 'a-fazer', { origem_tipo: 'qa', origem_id: 'q-fora', origem_estado: 'a-fazer' });
    const r = corre(['comecar', 'KAN-1', 'KAN-2', 'KAN-3', 'KAN-4', 'KAN-5', 'KAN-6', 'KAN-7', 'KAN-8', 'KAN-9', 'KAN-10', 'KAN-40'], { dev });
    assert.equal(r.codigo, 1);
    for (const re of [/^kanban: Não mexi em nenhum cartão:\n/, /- KAN-2 está em «Human Tests»: reabre-o primeiro \(node scripts\/kanban\.mjs reabrir KAN-2\)\./,
      /- KAN-3 está em «Produção»: reabre-o primeiro/, /- KAN-4 foi removido a .+ \(repor é do master, no back office\)\./,
      /- KAN-6 vem do pedido d-1: trata-se pelo scripts\/ticket\.mjs \(a skill ticket\), com o id do pedido: node scripts\/ticket\.mjs comecar d-1 --dev\./,
      /- KAN-7 vem do pedido p-prod: .+node scripts\/ticket\.mjs comecar p-prod --prod\./,
      /- KAN-8 está em «Staging»: reabre-o primeiro/, /- KAN-9 está em «Adiado»: reabre-o primeiro/,
      /- KAN-10 vem do ticket de QA q-fora, que foi removido na app: não se mexe/, /- KAN-40 não existe no dev/]) assert.match(r.err, re);
    assert.doesNotMatch(r.err, /KAN-[15][ :]/, 'o que podia ir (também o de um ticket de QA) não tem razão');
    assert.doesNotMatch(r.err, /qa\.mjs/);
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'), 'nada escrito');
    assert.equal(cartaoN(dev, 1).coluna_id, 'a-fazer', 'nem o que podia ir');
    assert.equal(r.chamadas.length, 1, 'uma leitura para os conferir todos');
  });

  test('comecar de um cartão de QA leva o ticket a Auto Tests na mesma escrita, antes do cartão', () => {
    const dev = novaBase();
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q-9', 'U1', 'Falha', 'a-fazer', 1, 1)");
    poeCartao(dev, 1, 'a-fazer');
    poeCartao(dev, 5, 'a-fazer', { origem_tipo: 'qa', origem_id: 'q-9', origem_estado: 'a-fazer' });
    const r = corre(['comecar', 'KAN-5', 'KAN-1', '--local'], { local: dev });
    assert.equal(r.codigo, 0, r.err);
    assert.equal(r.out, 'KAN-5: «A fazer» → «Auto Tests» (no topo) na base isolada (--local). O ticket de QA q-9 foi com ele.\nKAN-1: «A fazer» → «Auto Tests» (no topo) na base isolada (--local).\n');
    assert.deepEqual({ ...dev.prepare("SELECT status, resolved_at FROM qa_tickets WHERE id = 'q-9'").get() }, { status: 'auto-tests', resolved_at: null });
    assert.deepEqual(ordemDe(dev, 'auto-tests'), [5, 1]);
    const escrita = r.chamadas.filter((c) => c.tipo === 'escrever');
    assert.equal(escrita.length, 1, 'uma só escrita, com o ticket e os cartões');
    const i = escrita[0].instrucoes.findIndex((s) => /^UPDATE qa_tickets/.test(s));
    const j = escrita[0].instrucoes.findIndex((s) => /^UPDATE kanban_cartoes SET coluna_id/.test(s) && /'k5'/.test(s));
    assert.ok(i >= 0 && i < j, 'o ticket antes do seu cartão');
  });
});

describe('resolver', () => {
  test('resolver --commit: com o publicadoDev a dizer publicado, a nota com o commit e o que testar, e o cartão em Human Tests, numa escrita', () => {
    const dev = novaBase();
    poeCartao(dev, 5, 'auto-tests');
    poeCartao(dev, 6, 'human-tests', { posicao: 3 });
    const pub = publicadoSim();
    const r = corre(['resolver', 'KAN-5', '--nota', "Feito; com 'plicas'.", '--commit', SHA, ...PONTOS_CEGOS, '--testar', 'Abre o quadro e arrasta.', '--sem-provas', 'só no telemóvel.'], { dev }, { publicadoDev: pub });
    assert.equal(r.codigo, 0, r.err);
    assert.equal(r.out, 'KAN-5: «Auto Tests» → «Human Tests» (no topo) no dev (gestor-imobiliario-dev), com a nota (commit abc1234) e o que testar, como comentários do Claude.\n');
    assert.deepEqual(pub.vezes, [SHA], 'o publicadoDev correu, com o sha');
    assert.equal(cartaoN(dev, 5).coluna_id, 'human-tests');
    assert.deepEqual(ordemDe(dev, 'human-tests'), [5, 6]);
    const coms = dev.prepare("SELECT autor_id, autor_nome, texto FROM kanban_comentarios WHERE cartao_id = 'k5' ORDER BY created_at").all().map((m) => ({ ...m }));
    assert.deepEqual(coms, [
      { autor_id: 'claude', autor_nome: 'Claude', texto: "Feito; com 'plicas'.\n\nNão percorri estes passos na app: só no telemóvel.\n\nCommit: abc1234" },
      { autor_id: 'claude', autor_nome: 'Claude', texto: 'O que testar: Abre o quadro e arrasta.' },
    ]);
    assert.deepEqual(historicoDe(dev, 5), [{ campo: 'coluna', antes: 'auto-tests', depois: 'human-tests', autor_id: 'claude' }]);
    assert.deepEqual(rastoDe(dev), [{ acao: 'kanban.resolver', alvo: 'KAN-5', detalhe: 'auto-tests → human-tests' }]);
    assert.equal(r.chamadas.filter((c) => c.tipo === 'escrever').length, 1);
  });

  test('resolver --commit por publicar: recusa com «POR PUBLICAR: <razão>» e não escreve nada', () => {
    const dev = novaBase();
    poeCartao(dev, 5, 'a-fazer');
    const r = corre(['resolver', 'KAN-5', '--nota', 'Feito.', '--commit', 'abc1234', ...PONTOS_CEGOS], { dev },
      { publicadoDev: (sha) => ({ publicado: false, sha, razao: 'em curso: Deploy em abc1234.' }) });
    assert.equal(r.codigo, 1);
    assert.equal(r.err, 'kanban: O commit abc1234 ainda não está publicado no dev, e não mexi no KAN-5. POR PUBLICAR: em curso: Deploy em abc1234.\n');
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
    assert.equal(cartaoN(dev, 5).coluna_id, 'a-fazer');
    assert.equal(dev.prepare('SELECT COUNT(*) AS n FROM kanban_comentarios').get().n, 0);
  });

  test('resolver --sem-commit e sem --testar: só a nota, e o publicadoDev não corre; com --local e --commit, também não', () => {
    const dev = novaBase();
    poeCartao(dev, 5, 'a-fazer');
    const r = corre(['resolver', 'KAN-5', '--nota', 'Não era código: era uma conta.', '--sem-commit'], { dev }, { publicadoDev: () => assert.fail('não devia ver o CI') });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /«A fazer» → «Human Tests» .+, com a nota \(sem commit\), como comentário do Claude\.\n$/);
    assert.deepEqual(dev.prepare('SELECT texto FROM kanban_comentarios').all().map((m) => m.texto), ['Não era código: era uma conta.']);
    const local = novaBase();
    poeCartao(local, 5, 'auto-tests');
    const l = corre(['resolver', 'KAN-5', '--nota', 'Feito.', '--commit', 'abc1234', ...PONTOS_CEGOS, '--local'], { local }, { publicadoDev: () => assert.fail('a base isolada não tem deploy') });
    assert.equal(l.codigo, 0, l.err);
    assert.equal(cartaoN(local, 5).coluna_id, 'human-tests');
    assert.equal(local.prepare('SELECT texto FROM kanban_comentarios').get().texto, 'Feito.\n\nCommit: abc1234');
  });

  test('resolver: recusa o que não está em A fazer nem em Auto Tests, os de pedidos (com o comando certo) e os de um ticket de QA removido, antes de ver o CI', () => {
    const dev = novaBase();
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q-9', 'U1', 'Falha', 'auto-tests', 1, 1)");
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at, removed_at) VALUES ('q-fora', 'U1', 'Removido', 'auto-tests', 1, 1, 3)");
    poeCartao(dev, 1, 'human-tests');
    poeCartao(dev, 2, 'para-depois');
    poeCartao(dev, 3, 'auto-tests', { origem_tipo: 'qa', origem_id: 'q-fora', origem_estado: 'auto-tests' });
    poeCartao(dev, 4, 'auto-tests', { origem_tipo: 'pedido', origem_id: 'p-prod', origem_estado: 'resolucao' });
    poeCartao(dev, 5, 'a-fazer', { removed_at: 9 });
    poeCartao(dev, 6, 'adiado', { origem_tipo: 'qa', origem_id: 'q-9', origem_estado: 'adiado' });
    const casos = [
      ['KAN-1', /^kanban: KAN-1 está em «Human Tests»: o resolver só leva a Human Tests um cartão de A fazer ou de Auto Tests \(este já lá está\)\. Não mexi no cartão\./],
      ['KAN-2', /KAN-2 está em «Para depois»: .+\(se voltou ao trabalho, reabre-o primeiro: node scripts\/kanban\.mjs reabrir KAN-2\)/],
      ['KAN-3', /KAN-3 vem do ticket de QA q-fora, que foi removido na app: não se mexe/],
      ['KAN-4', /KAN-4 vem do pedido p-prod: trata-se pelo scripts\/ticket\.mjs .+node scripts\/ticket\.mjs propor p-prod --resposta "…" --nota "…" \(--commit <sha> \| --sem-commit\) --prod\./],
      ['KAN-5', /KAN-5 foi removido/], ['KAN-50', /KAN-50 não existe no dev/],
      ['KAN-6', /KAN-6 está em «Adiado»: .+reabre-o primeiro: node scripts\/kanban\.mjs reabrir KAN-6/],
    ];
    for (const [chave, re] of casos) {
      const r = corre(['resolver', chave, '--nota', 'x', '--commit', 'abc1234', ...PONTOS_CEGOS], { dev }, { publicadoDev: () => assert.fail('o CI só se vê depois de o cartão poder ir') });
      assert.equal(r.codigo, 1, chave);
      assert.match(r.err, re, chave);
      assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'), chave);
    }
    assert.equal(dev.prepare("SELECT status FROM qa_tickets WHERE id = 'q-fora'").get().status, 'auto-tests', 'o ticket de QA não se mexeu');
  });

  test('resolver de um cartão de QA: o ticket vai a Human Tests com a resolução (a nota, o commit e o que testar), na mesma escrita que o cartão', () => {
    const dev = novaBase();
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, resolution, created_at, updated_at) VALUES ('q-9', 'U1', 'Falha', 'auto-tests', 'Antiga.', 1, 1)");
    poeCartao(dev, 3, 'auto-tests', { origem_tipo: 'qa', origem_id: 'q-9', origem_estado: 'auto-tests' });
    const pub = publicadoSim();
    const r = corre(['resolver', 'KAN-3', '--nota', 'O Guardar já grava.', '--commit', SHA, ...PONTOS_CEGOS, '--testar', '1. Abre a renda. 2. Guarda.', '--sem-provas', 'só no telemóvel'], { dev }, { publicadoDev: pub });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^KAN-3: «Auto Tests» → «Human Tests» \(no topo\) no dev .+como comentários do Claude\. O ticket de QA q-9 foi com ele, com a resolução\.\n$/);
    const q = dev.prepare("SELECT status, resolution, resolved_at FROM qa_tickets WHERE id = 'q-9'").get();
    assert.equal(q.status, 'human-tests');
    assert.equal(q.resolution, 'O Guardar já grava.\n\nNão percorri estes passos na app: só no telemóvel.\n\nCommit: ' + SHA + '\n\nO que testar: 1. Abre a renda. 2. Guarda.');
    assert.ok(q.resolved_at > 0);
    assert.equal(cartaoN(dev, 3).coluna_id, 'human-tests');
    assert.equal(r.chamadas.filter((c) => c.tipo === 'escrever').length, 1);
    // reabrir: o ticket volta a A fazer e guarda a resolução (a pílula mostra-a como «Resolução anterior»)
    const re = corre(['reabrir', 'KAN-3'], { dev });
    assert.equal(re.codigo, 0, re.err);
    assert.match(re.out, /O ticket de QA q-9 foi com ele \(a resolução fica à vista, como «Resolução anterior»\)\.\n$/);
    assert.deepEqual({ ...dev.prepare("SELECT status, resolution, resolved_at FROM qa_tickets WHERE id = 'q-9'").get() },
      { status: 'a-fazer', resolution: q.resolution, resolved_at: null });
  });
});

describe('reabrir', () => {
  test('reabrir: de qualquer coluna para o topo de A fazer (o concluido_at sai); já em A fazer sai 0 sem escrever', () => {
    const dev = novaBase();
    poeCartao(dev, 1, 'concluido', { concluido_at: 50 });
    poeCartao(dev, 2, 'a-fazer', { posicao: -100 });
    let r = corre(['reabrir', 'KAN-1'], { dev });
    assert.equal(r.codigo, 0, r.err);
    assert.equal(r.out, 'KAN-1 reaberto: «Produção» → «A fazer» (no topo) no dev (gestor-imobiliario-dev).\n');
    assert.deepEqual([cartaoN(dev, 1).coluna_id, cartaoN(dev, 1).concluido_at], ['a-fazer', null]);
    assert.deepEqual(ordemDe(dev, 'a-fazer'), [1, 2]);
    assert.deepEqual(historicoDe(dev, 1), [{ campo: 'coluna', antes: 'concluido', depois: 'a-fazer', autor_id: 'claude' }]);
    assert.deepEqual(rastoDe(dev).map((x) => x.acao), ['kanban.reabrir']);
    r = corre(['reabrir', 'KAN-2'], { dev });
    assert.equal(r.codigo, 0);
    assert.equal(r.out, 'KAN-2 já está em «A fazer» no dev (gestor-imobiliario-dev): não mexi.\n');
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
    poeCartao(dev, 3, 'human-tests');
    assert.match(corre(['reabrir', 'KAN-3', '--local'], { local: dev }).out, /^KAN-3 reaberto: «Human Tests» → «A fazer» \(no topo\) na base isolada/);
  });

  test('reabrir: o de um pedido não — pela equipa ou pelo ticket.mjs reabrir; o de QA sim, de Staging, com o ticket', () => {
    const dev = novaBase();
    poePedidos(dev, [['d-1', 'resolucao', { accepted_at: 2 }]]);
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, resolved_at, created_at, updated_at) VALUES ('q-1', 'U1', 'Falha', 'staging', 7, 1, 1)");
    poeCartao(dev, 1, 'staging', { origem_tipo: 'qa', origem_id: 'q-1', origem_estado: 'staging', concluido_at: 7 });
    poeCartao(dev, 2, 'human-tests', { origem_tipo: 'pedido', origem_id: 'd-1', origem_estado: 'proposta' });
    const p = corre(['reabrir', 'KAN-2'], { dev });
    assert.equal(p.codigo, 1);
    assert.match(p.err, /KAN-2 vem do pedido d-1: reabrir um pedido é da equipa, no back office, ou, se estiver em resolução, node scripts\/ticket\.mjs reabrir d-1 --dev\./);
    assert.ok(!p.chamadas.some((c) => c.tipo === 'escrever'));
    const q = corre(['reabrir', 'KAN-1'], { dev });
    assert.equal(q.codigo, 0, q.err);
    assert.match(q.out, /^KAN-1 reaberto: «Staging» → «A fazer» \(no topo\) no dev/);
    assert.deepEqual({ ...dev.prepare("SELECT status, resolved_at FROM qa_tickets WHERE id = 'q-1'").get() }, { status: 'a-fazer', resolved_at: null });
    assert.equal(cartaoN(dev, 1).concluido_at, null);
  });

  test('o mover e o reabrir de um cartão de QA levam o ticket com ele (o gatilho kanban_qa_coluna da 0029); o de um pedido não mexe no pedido', () => {
    const dev = novaBase();
    dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q-1', 'U1', 'Falha', 'a-fazer', 1, 1)");
    poePedidos(dev, [['d-1', 'resolucao', { accepted_at: 2 }]]);
    poeCartao(dev, 1, 'a-fazer', { origem_tipo: 'qa', origem_id: 'q-1', origem_estado: 'a-fazer' });
    poeCartao(dev, 2, 'auto-tests', { origem_tipo: 'pedido', origem_id: 'd-1', origem_estado: 'resolucao' });
    assert.equal(corre(['mover', 'KAN-1', 'human-tests'], { dev }).codigo, 0);
    assert.equal(dev.prepare("SELECT status FROM qa_tickets WHERE id = 'q-1'").get().status, 'human-tests');
    assert.equal(corre(['mover', 'KAN-2', 'concluido'], { dev }).codigo, 0);
    assert.equal(dev.prepare("SELECT status FROM tickets WHERE id = 'd-1'").get().status, 'resolucao');
  });
});

describe('anexo', () => {
  // Recebe: nada. Devolve: { dev, pasta } — a base com o KAN-3 e cinco anexos (duas imagens, um binário que
  // não é de nenhum tipo, um PDF e um CSV), e uma pasta nova para os descarregar.
  function comAnexos() {
    const dev = novaBase();
    poeCartao(dev, 3, 'a-fazer');
    poeCartao(dev, 4, 'a-fazer');
    poeAnexo(dev, 3, 'anx-png', { nome: 'ecra.png', created_at: 1 });
    poeAnexo(dev, 3, 'anx-webp', { nome: 'engana.png', tipo: 'image/webp', created_at: 2 });
    poeAnexo(dev, 3, 'anx-txt', { nome: 'estranho.png', created_at: 3 });
    poeAnexo(dev, 3, 'anx-pdf', { nome: 'FINE.pdf', tipo: 'application/pdf', created_at: 4 });
    poeAnexo(dev, 3, 'anx-csv', { nome: 'rendas.csv', tipo: 'text/csv', created_at: 5 });
    return { dev, pasta: mkdtempSync(path.join(os.tmpdir(), 'kanban-anexo-')) };
  }
  // Recebe: bytes — por chave do R2 (o que o R2 tem). Devolve: um descarregar que escreve esses bytes e guarda as chamadas.
  function r2(bytes) {
    const f = (a, chave, ficheiro) => {
      confereAlvo(a);
      f.vezes.push({ alvo: a.nome, chave });
      if (!bytes[chave]) return { status: 1, stdout: '', stderr: '✘ [ERROR] The specified key does not exist.' };
      writeFileSync(ficheiro, bytes[chave]);
      return { status: 0, stdout: '', stderr: '' };
    };
    f.vezes = [];
    return f;
  }
  const R2 = { 'kanban/k3/anx-png': PNG, 'kanban/k3/anx-webp': WEBP, 'kanban/k3/anx-txt': Buffer.from([0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0]),
    'kanban/k3/anx-pdf': Buffer.from('%PDF-1.7\n%%EOF\n'), 'kanban/k3/anx-csv': Buffer.from('data;valor\n2026-11-12;650,00\n') };

  test('anexo: todos os de um cartão, com a extensão do tipo verdadeiro (não do nome), na pasta dada', () => {
    const { dev, pasta } = comAnexos();
    try {
      const desc = r2(R2);
      const r = corre(['anexo', 'KAN-3', '--para', pasta], { dev }, { descarregar: desc });
      assert.equal(r.codigo, 0, r.err);
      assert.match(r.out, /^5 anexos do KAN-3 no dev \(gestor-imobiliario-dev\):\n/);
      assert.deepEqual(readdirSync(pasta).sort(), ['KAN-3-anx-csv.csv', 'KAN-3-anx-pdf.pdf', 'KAN-3-anx-png.png', 'KAN-3-anx-txt.bin', 'KAN-3-anx-webp.webp']);
      assert.ok(readFileSync(path.join(pasta, 'KAN-3-anx-png.png')).equals(PNG));
      assert.ok(readFileSync(path.join(pasta, 'KAN-3-anx-pdf.pdf')).equals(R2['kanban/k3/anx-pdf']));
      assert.match(r.out, /KAN-3-anx-webp\.webp \(webp, 1 KB\) — «engana\.png»/);
      assert.match(r.out, /KAN-3-anx-pdf\.pdf \(pdf, 1 KB\) — «FINE\.pdf»/);
      assert.match(r.out, /KAN-3-anx-csv\.csv \(csv, 1 KB\) — «rendas\.csv»/);
      assert.match(r.out, /KAN-3-anx-txt\.bin \(tipo desconhecido: os bytes não são de nenhum dos tipos dos anexos, 1 KB\)/);
      assert.deepEqual(desc.vezes.map((x) => [x.alvo, x.chave]),
        [['dev', 'kanban/k3/anx-png'], ['dev', 'kanban/k3/anx-webp'], ['dev', 'kanban/k3/anx-txt'], ['dev', 'kanban/k3/anx-pdf'], ['dev', 'kanban/k3/anx-csv']]);
      assert.ok(r.chamadas.every((c) => c.tipo === 'ler'));
    } finally { rmSync(pasta, { recursive: true, force: true }); }
  });

  test('anexo com o id: só esse; --local vai à base isolada; um id que o cartão não tem, ou um cartão sem anexos, diz-se', () => {
    const { dev, pasta } = comAnexos();
    try {
      const desc = r2(R2);
      const r = corre(['anexo', 'KAN-3', 'anx-webp', '--para', pasta, '--local'], { local: dev }, { descarregar: desc });
      assert.equal(r.codigo, 0, r.err);
      assert.match(r.out, /^1 anexo do KAN-3 na base isolada \(--local\):\n {2}.+KAN-3-anx-webp\.webp/);
      assert.deepEqual(desc.vezes, [{ alvo: 'local', chave: 'kanban/k3/anx-webp' }]);
      const outro = corre(['anexo', 'KAN-3', 'nao-ha', '--para', pasta], { dev }, { descarregar: desc });
      assert.equal(outro.codigo, 1);
      assert.match(outro.err, /O KAN-3 não tem o anexo nao-ha\. Os dele: anx-png \(«ecra\.png»\), anx-webp/);
      assert.match(corre(['anexo', 'KAN-4'], { dev }, { descarregar: desc }).err, /O KAN-4 não tem anexos no dev/);
      assert.match(corre(['anexo', 'KAN-9'], { dev }, { descarregar: desc }).err, /Não há nenhum cartão KAN-9 no dev/);
      assert.equal(desc.vezes.length, 1);
    } finally { rmSync(pasta, { recursive: true, force: true }); }
  });

  test('anexo: uma chave fora do espaço kanban/ não se descarrega (nenhum), e um objeto que falta no R2 diz-se, com os que ficaram', () => {
    const { dev, pasta } = comAnexos();
    try {
      dev.exec("UPDATE kanban_anexos SET chave = 'qa/../segredo' WHERE id = 'anx-txt'");
      const desc = r2(R2);
      const r = corre(['anexo', 'KAN-3', '--para', pasta], { dev }, { descarregar: desc });
      assert.equal(r.codigo, 1);
      assert.match(r.err, /A chave do R2 de anx-txt \(«qa\/\.\.\/segredo»\) não é do espaço kanban\/: não descarrego nada\./);
      assert.equal(desc.vezes.length, 0);
      dev.exec("UPDATE kanban_anexos SET chave = 'kanban/k3/apagado' WHERE id = 'anx-txt'");
      const falta = corre(['anexo', 'KAN-3', '--para', pasta], { dev }, { descarregar: desc });
      assert.equal(falta.codigo, 1);
      assert.match(falta.err, /^kanban: 4 anexos do KAN-3 no dev .+:\n.+KAN-3-anx-png\.png[\s\S]*Não consegui descarregar 1 anexo do KAN-3:\n {2}- anx-txt \(«estranho\.png»\): não está no R2/);
      assert.ok(!existsSync(path.join(pasta, 'KAN-3-anx-txt.descarregar')), 'o ficheiro a meio sai');
    } finally { rmSync(pasta, { recursive: true, force: true }); }
  });

  test('anexo num cartão de QA: a captura do ticket (qa/<id>) vem como o anexo «captura»; sem captura, ou com o ticket removido, não', () => {
    const dev = novaBase();
    const pasta = mkdtempSync(path.join(os.tmpdir(), 'kanban-captura-'));
    try {
      dev.exec("INSERT INTO qa_tickets (id, user_id, body, status, image_key, created_at, updated_at) VALUES ('q-1', 'U1', 'Falha', 'a-fazer', 'qa/q-1', 1, 1)");
      poeCartao(dev, 5, 'a-fazer', { origem_tipo: 'qa', origem_id: 'q-1', origem_estado: 'a-fazer' });
      const desc = r2({ 'qa/q-1': PNG });
      const r = corre(['anexo', 'KAN-5', 'captura', '--para', pasta], { dev }, { descarregar: desc });
      assert.equal(r.codigo, 0, r.err);
      assert.match(r.out, /^1 anexo do KAN-5 no dev .+:\n {2}.+KAN-5-captura\.png \(png, 1 KB\) — «captura do ticket de QA q-1»/);
      assert.deepEqual(desc.vezes, [{ alvo: 'dev', chave: 'qa/q-1' }]);
      dev.exec("UPDATE qa_tickets SET image_key = 'qa/../fora' WHERE id = 'q-1'");
      assert.match(corre(['anexo', 'KAN-5', '--para', pasta], { dev }, { descarregar: desc }).err, /não é do espaço kanban\/: não descarrego nada/);
      dev.exec("UPDATE qa_tickets SET image_key = 'qa/q-1', removed_at = 4 WHERE id = 'q-1'");
      assert.match(corre(['anexo', 'KAN-5'], { dev }, { descarregar: desc }).err, /O KAN-5 não tem anexos no dev/);
      assert.equal(desc.vezes.length, 1);
    } finally { rmSync(pasta, { recursive: true, force: true }); }
  });
});
