// Os limites de uma conta grande num telemóvel fraco (KAN-479).
//
// A medida corre num browser, num job do interface.yml. Aqui prova-se o que
// decide: uma consulta a mais chumba logo, um tempo só quando passa em mais de
// metade das voltas, e o que se deixou de medir não passa por verde. E
// confere-se a contagem das consultas, com uma base a fingir.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { conferir, tabela } from './ui/desempenho.mjs';
import { contarConsultas } from './ui/contar-consultas.mjs';

const LIMITES = createRequire(import.meta.url)('./ui/desempenho-limites.js');
const limites = { consultas: { 'POST /api/sync': 30 }, tempos: { ficha: 500, pesquisa: 1000 } };
const boas = { consultas: { 'POST /api/sync': [20, 30] }, tempos: { 'ficha: imóvel': [200, 300, 250], 'pesquisa: por tecla': [90, 80, 95] } };
// As falhas das medidas boas com uma trocada. Recebe: tipo; nome; valores. Devolve: ['medida: porquê'].
const com = (tipo, nome, valores) => conferir({ ...boas, [tipo]: { ...boas[tipo], [nome]: valores } }, limites).falhas.map((f) => f.medida + ': ' + f.porque);

describe('KAN-479: os limites', () => {
  test('dentro deles, nada a dizer', () => {
    assert.deepEqual(conferir(boas, limites), { falhas: [], porMedir: [] });
  });

  test('uma consulta a mais num só pedido chumba', () => {
    assert.deepEqual(com('consultas', 'POST /api/sync', [20, 20, 31]), ['POST /api/sync: consultas a mais']);
  });

  test('um tempo chumba quando passa em duas de três voltas, e não numa', () => {
    assert.deepEqual(com('tempos', 'pesquisa: por tecla', [90, 5000, 80]), []);
    assert.deepEqual(com('tempos', 'pesquisa: por tecla', [90, 1200, 1300]), ['pesquisa: por tecla: lento em 2 de 3 voltas']);
    assert.deepEqual(com('tempos', 'ficha: imóvel', [501, 502, 100]), ['ficha: imóvel: lento em 2 de 3 voltas'], 'pelo limite da família');
  });

  test('o que se deixou de medir, ou nunca teve limite, chumba', () => {
    assert.deepEqual(com('tempos', 'pesquisa: por tecla', []), ['pesquisa: por tecla: não se mediu']);
    assert.deepEqual(com('tempos', 'gravar uma mudança', [1]), ['gravar uma mudança: sem limite escrito']);
    assert.deepEqual(conferir({ consultas: {}, tempos: boas.tempos }, limites).falhas.map((f) => f.medida + ': ' + f.porque), ['POST /api/sync: não se mediu']);
  });

  test('um limite por medir diz-se e não chumba, mas a medida tem de existir', () => {
    const porMedir = { consultas: limites.consultas, tempos: { ficha: null, pesquisa: 1000 } };
    assert.deepEqual(conferir(boas, porMedir), { falhas: [], porMedir: ['ficha: imóvel'] });
    assert.equal(conferir({ ...boas, tempos: { 'pesquisa: por tecla': [1] } }, porMedir).falhas[0].medida, 'ficha');
  });

  test('a tabela leva o limite de cada medida', () => {
    assert.match(tabela(boas, limites), /^ficha: imóvel +ms +200 +250 +300 +500$/m);
  });

  test('as consultas têm sempre limite: contam-se ao certo, e não esperam pelo runner', () => {
    for (const rota of ['GET /api/state', 'POST /api/sync']) {
      assert.ok(LIMITES.consultas[rota] > 0, rota);
      assert.ok(LIMITES.consultas[rota] <= 50, rota + ': longe do teto da D1, que é de 1000 por invocação');
    }
    assert.ok('pesquisa' in LIMITES.tempos, 'a pesquisa é a que congelou o telemóvel');
  });

  test('todos os tempos têm limite medido: um null só avisa', () => {
    assert.deepEqual(Object.entries(LIMITES.tempos).filter(([, ms]) => !(ms > 0)), []);
  });
});

describe('KAN-479: contar as consultas à D1', () => {
  test('cada leitura é uma, um batch inteiro é uma, e a base recebe as instruções dela', async () => {
    const dadas = [];
    const nativa = (sql, args = []) => ({ sql, args, bind: (...a) => nativa(sql, a), first: async () => sql, all: async () => args, run: async () => 'run', raw: async () => 'raw' });
    const env = { OUTRA: 7, DB: { prepare: (sql) => nativa(sql), batch: async (l) => { dadas.push(...l); return l.length; } } };
    const conta = { n: 0 }, e = contarConsultas(env, conta);
    assert.equal(e.OUTRA, 7);
    const st = e.DB.prepare('SELECT ?');
    assert.equal(conta.n, 0, 'preparar não é consultar');
    assert.deepEqual(await st.bind(1, 2).all(), [1, 2]);
    await st.first(); await st.run(); await st.raw();
    assert.equal(conta.n, 4);
    assert.equal(await e.DB.batch([st.bind(5), st.bind(6)]), 2);
    assert.equal(conta.n, 5);
    assert.deepEqual(dadas.map((d) => d.args), [[5], [6]], 'a D1 recusa num batch o que não for dela');
  });

  test('o worker publicado não conhece a entrada que conta', () => {
    for (const f of ['wrangler.toml', '.github/workflows/deploy.yml', 'worker/src/index.js']) {
      assert.doesNotMatch(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /servidor-medido|__percurso/, f);
    }
  });
});
