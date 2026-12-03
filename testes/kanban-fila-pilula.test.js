// A fila do scripts/kanban.mjs conta A fazer como a pílula dos tickets (KAN-222):
// a pílula (web/cloud/qa.js:qaSeccoes, com o que vem de GET /api/equipa/qa) não
// mostra nem conta um pai virtual (um cartão com subtickets vivos), só os
// subtickets dele; a fila contava os dois. O caso é o do quadro do dev de
// 2026-12-03 às 11:47: 18 cartões, o KAN-213 com dois subtickets em A fazer
// (e um em Staging) e o KAN-205 com dois. A pílula dizia 20 e a fila 22.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente } from './lib/api.js';
import { chamar, corpoDe, MASTER } from './lib/equipa.js';
import { carregarTudo, repor } from './arnes.js';
import { numeroDoSubticket } from '../worker/src/lib/kanban.js';
import { principal, confereLeitura, erroDoWrangler, mensagemPorMigrar, ErroKanban } from '../scripts/kanban.mjs';

const app = carregarTudo();
afterEach(() => repor(app));

// Recebe: db; numero; coluna; extra. Devolve: nada; insere o KAN-N à mão.
function poeCartao(db, numero, coluna, extra = {}) {
  const l = Object.assign({ id: 'k' + numero, numero, titulo: 'Cartão ' + numero, coluna_id: coluna, posicao: Math.abs(numero), relator_id: 'claude', created_at: 1, updated_at: 1 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO kanban_cartoes (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
}

// Recebe: db; pai (N); x; coluna. Devolve: nada; insere o subticket KAN-N-X do pai.
function poeSubticket(db, pai, x, coluna) {
  poeCartao(db, numeroDoSubticket(pai, x), coluna, { id: 'k' + pai + '-' + x, sub: x, tipo: 'subtarefa', pai_id: 'k' + pai, titulo: 'Teste ' + x });
}

// Recebe: env. Devolve: nada; o quadro de 2026-12-03 às 11:47 (só o que conta para A fazer).
function comOQuadroDaManha(env) {
  const db = env.DB._db;
  [197, 198, 199, 200, 201, 202, 203, 204, 214, 215, 216, 217, 218, 219, 220, 221].forEach((n) => poeCartao(db, n, 'a-fazer'));
  poeCartao(db, 213, 'a-fazer', { titulo: 'Guias: resposta curta' });
  poeCartao(db, 205, 'a-fazer', { titulo: 'Guia do IRS: quatro perguntas' });
  poeSubticket(db, 213, 1, 'a-fazer');
  poeSubticket(db, 213, 2, 'staging');
  poeSubticket(db, 213, 3, 'a-fazer');
  poeSubticket(db, 205, 1, 'a-fazer');
  poeSubticket(db, 205, 2, 'a-fazer');
  poeCartao(db, 189, 'human-tests');
  poeCartao(db, 7, 'concluido');
}

// Recebe: db. Devolve: {codigo, out, err} do kanban.mjs fila na base (--local), só a ler.
function fila(db, extra = []) {
  let out = '', err = '';
  const deps = {
    ler(a, instrucoes) {
      confereLeitura(a, instrucoes);
      try { return instrucoes.map((s) => db.prepare(s).all()); } catch (e) {
        const w = erroDoWrangler(e.message);
        throw new ErroKanban(w.tipo === 'por-migrar' ? mensagemPorMigrar(a, w.tabela) : w.mensagem);
      }
    },
    escrever() { throw new Error('a fila não escreve'); },
    agora: () => 1, uuid: () => 'u',
  };
  const codigo = principal(['fila', '--local'].concat(extra), deps, { out: (x) => { out += x; }, err: (x) => { err += x; } });
  return { codigo, out, err };
}

describe('a fila e a pílula contam A fazer da mesma maneira (KAN-222)', () => {
  test('o caso da manhã: a pílula mostra 20 em A fazer, e a fila diz 20 e os 2 pais à parte', async () => {
    const env = ambiente();
    comOQuadroDaManha(env);
    const l = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/qa'));
    const naPilula = app.qaSeccoes(l.tickets).seccoes.find((s) => s.id === 'a-fazer').ts;
    assert.equal(naPilula.length, 20);
    assert.ok(!naPilula.some((t) => t.cartao === 'KAN-213' || t.cartao === 'KAN-205'), 'os pais virtuais não são linhas da pílula');

    const r = fila(env.DB._db);
    assert.equal(r.codigo, 0, r.err);
    const cabeca = r.out.split('\n')[0];
    assert.match(cabeca, /: A fazer 20, Auto Tests 0 \(20 cartões, contados como na pílula; mais 2 pais de subtickets, que a pílula não conta: KAN-(205|213), KAN-(205|213)\)/);
    assert.match(r.out, /\n## A fazer \(20; mais 2 pais de subtickets: KAN-\d+, KAN-\d+\)\n/);
    // os pais continuam na fila por extenso: é por eles que se trata (comecar, resolver)
    assert.match(r.out, /### KAN-213 /);
    assert.match(r.out, /### KAN-205 /);

    const j = JSON.parse(fila(env.DB._db, ['--json']).out);
    const aFazer = j.colunas.find((k) => k.id === 'a-fazer');
    assert.equal(aFazer.cartoes, naPilula.length);
    assert.deepEqual(aFazer.paisVirtuais.slice().sort(), ['KAN-205', 'KAN-213']);
    assert.equal(j.cartoes.length, 22, 'o --json leva os cartões todos, os pais também');
  });

  test('sem pais virtuais nada muda: o número da fila é o da pílula, sem frase a mais', async () => {
    const env = ambiente();
    const db = env.DB._db;
    [1, 2, 3].forEach((n) => poeCartao(db, n, 'a-fazer'));
    poeCartao(db, 4, 'auto-tests');
    const l = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/qa'));
    assert.equal(app.qaSeccoes(l.tickets).seccoes.find((s) => s.id === 'a-fazer').ts.length, 3);
    const r = fila(db);
    assert.match(r.out.split('\n')[0], /: A fazer 3, Auto Tests 1 \(4 cartões\)\.$/);
    assert.match(r.out, /\n## A fazer \(3\)\n/);
    assert.ok(!('paisVirtuais' in JSON.parse(fila(db, ['--json']).out).colunas[0]));
  });
});
