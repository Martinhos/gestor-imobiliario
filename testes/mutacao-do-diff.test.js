// O scripts/mutacao-do-diff.mjs (KAN-474): que linhas se estragam, o que conta
// como sobrevivente, e quando é que o comando sai vermelho. O Stryker não está
// no package.json, por isso aqui é trocado por um de faz-de-conta; a ponte para
// o contexto de vm da app corre a sério, num processo à parte.

import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { linhasDoDiff, planoDoDiff, lerRelatorio, separarAceites, listaDosSobreviventes, blocoDe, lerArgumentos, principal, PONTE_URL } from '../scripts/mutacao-do-diff.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const DIFF = `diff --git a/worker/src/lib/a.js b/worker/src/lib/a.js
--- a/worker/src/lib/a.js
+++ b/worker/src/lib/a.js
@@ -3 +3 @@ function a() {
-  return x < 1;
+  return x <= 1;
@@ -10,2 +9,0 @@ function b() {
-  apagada();
-  apagada();
@@ -20,0 +18,3 @@ function c() {
+  um();
+  dois();
+  tres();
diff --git a/testes/a.test.js b/testes/a.test.js
--- a/testes/a.test.js
+++ b/testes/a.test.js
@@ -1 +1 @@
-x
+y
diff --git a/web/velho.js b/web/velho.js
--- a/web/velho.js
+++ /dev/null
@@ -1,2 +0,0 @@
-x
-y
`;
const CODIGO = 'function a(x) {\n  return x < 1;\n}\nconst q = "SELECT id FROM casas";\nconst t = "Guarda a casa";\n';
// Recebe: linha, de, ate — onde (colunas desde 1); o resto — o estrago. Devolve: um mutante como o Stryker o escreve.
const mutante = (linha, de, ate, mutatorName, replacement, status) => ({ id: '1', mutatorName, replacement, status, location: { start: { line: linha, column: de }, end: { line: linha, column: ate } } });
// Recebe: mutants — a lista. Devolve: o relatório de um ficheiro só.
const relatorio = (...mutants) => ({ files: { 'worker/src/lib/a.js': { source: CODIGO, mutants } } });
const VIVO = mutante(2, 10, 15, 'EqualityOperator', 'x <= 1', 'Survived');

/* O script sobre um repositório de faz-de-conta.
   Recebe: args — os argumentos; rel — o relatório que o Stryker deixa, ou uma
   função (testes) que devolve {rel} ou {saida}; ficheiros (opcional) — {nome: texto}.
   Devolve: {status, saida, configs}. */
function correr(args, rel, ficheiros = {}) {
  const pasta = mkdtempSync(path.join(tmpdir(), 'mutacao-teste-'));
  after(() => rmSync(pasta, { recursive: true, force: true }));
  for (const [f, t] of Object.entries({ 'worker/src/lib/a.js': CODIGO + '//\n'.repeat(20), ...ficheiros })) { mkdirSync(path.dirname(path.join(pasta, f)), { recursive: true }); writeFileSync(path.join(pasta, f), t); }
  const dito = [], configs = [];
  const status = principal(['--desde', 'abc', ...args], pasta, {
    diz: (t) => dito.push(t),
    git: (a) => (a.includes('diff') ? DIFF : ''),
    stryker: { bin: 'stryker.js', runner: path.join(pasta, 'runner.js') },
    correr: (a) => {
      const c = JSON.parse(readFileSync(a[2], 'utf8'));
      configs.push(c);
      const r = typeof rel === 'function' ? rel(c.tap.testFiles) : { rel };
      if (r.rel) writeFileSync(c.jsonReporter.fileName, JSON.stringify(r.rel));
      return { status: 0, saida: r.saida || '' };
    },
  });
  return { status, saida: dito.join('\n'), configs, pasta };
}

describe('KAN-474: a mutação só nas linhas mudadas', () => {
  test('conta as linhas novas e as mudadas, e não as que só se apagaram', () => {
    assert.deepEqual(linhasDoDiff(DIFF), { 'worker/src/lib/a.js': [[3, 3], [18, 20]], 'testes/a.test.js': [[1, 1]] });
    assert.deepEqual(linhasDoDiff(DIFF.replace(/\n/g, '\r\n')), linhasDoDiff(DIFF));
  });

  test('muta o código, e corre os testes do próprio diff se não se disserem outros', () => {
    const linhas = Object.assign(linhasDoDiff(DIFF), { 'docs/x.md': [[1, 2]], 'web/app/b.js': [[7, 7]], 'web/versao.js': [[1, 1]], 'worker/src/docs-gerados.js': [[1, 1]], 'testes/lib/api.js': [[1, 1]] });
    assert.deepEqual(planoDoDiff(linhas), { mutar: ['worker/src/lib/a.js:3-3', 'worker/src/lib/a.js:18-20', 'web/app/b.js:7-7'], testes: ['testes/a.test.js'] });
    assert.deepEqual(planoDoDiff(linhas, { so: ['web/app/b.js'], testes: ['testes/z.test.js'] }), { mutar: ['web/app/b.js:7-7'], testes: ['testes/z.test.js'] });
  });

  test('um estrago por onde nenhum teste passa é um sobrevivente; uma frase do ecrã só se conta', () => {
    const r = lerRelatorio(relatorio(
      VIVO,
      mutante(2, 3, 16, 'BlockStatement', '{}', 'NoCoverage'),
      mutante(2, 10, 15, 'ConditionalExpression', 'true', 'Killed'),
      mutante(2, 10, 15, 'ConditionalExpression', 'false', 'Timeout'),
      mutante(2, 10, 15, 'ConditionalExpression', 'x', 'RuntimeError'),
      mutante(4, 11, 33, 'StringLiteral', '""', 'Survived'),
      mutante(5, 11, 26, 'StringLiteral', '""', 'Survived'),
    ));
    assert.deepEqual(r.ficheiros, { 'worker/src/lib/a.js': { mortos: 2, vivos: 4 } });
    assert.equal(r.frases, 1);
    assert.deepEqual(r.sobreviventes.map((s) => [s.linha, s.de, s.para, s.coberto]), [
      [2, 'x < 1', 'x <= 1', true], [2, 'return x < 1;', '{}', false], [4, '"SELECT id FROM casas"', '""', true],
    ]);
    assert.equal(r.sobreviventes[0].texto, 'return x < 1;');
    // na lista, a linha sem teste nenhum diz-se uma vez só
    const s = { ...r.sobreviventes[1], linha: 1, texto: 'function a(x) {' };
    assert.equal(listaDosSobreviventes([s, { ...s, para: 'outro' }, r.sobreviventes[0]]),
      'worker/src/lib/a.js:1  nenhum destes testes passa aqui (2 estragos)\n    function a(x) {\n' +
      'worker/src/lib/a.js:2  EqualityOperator\n    de:   x < 1\n    para: x <= 1');
  });

  test('um aceite vale com a razão escrita, mesmo que a linha mude de sítio', () => {
    const [s] = lerRelatorio(relatorio(VIVO)).sobreviventes;
    const razao = 'o x é sempre inteiro, e a conta dá o mesmo';
    const ver = (a) => { const r = separarAceites([s], [a]); return [r.porExplicar.length, r.aceites.length, r.semRazao.length, r.aMais.length]; };
    assert.deepEqual(ver({ ...s, linha: 90, razao }), [0, 1, 0, 0]);
    assert.deepEqual(ver({ ...s, razao: '' }), [1, 0, 1, 0]);
    assert.deepEqual(ver({ ...s, razao: '  ok  ' }), [1, 0, 1, 0]);
    assert.deepEqual(ver({ ...s, para: 'x > 1', razao }), [1, 0, 0, 1]);
  });

  test('sai com 1 enquanto houver um por explicar, e com 0 depois de aceite', () => {
    const r = correr(['--guardar', 'vivos.json'], relatorio(VIVO));
    assert.equal(r.status, 1);
    assert.match(r.saida, /worker\/src\/lib\/a\.js:2 {2}EqualityOperator\n {4}de: {3}x < 1\n {4}para: x <= 1/);
    assert.deepEqual(r.configs[0].mutate, ['worker/src/lib/a.js:3-3', 'worker/src/lib/a.js:18-20']);
    const guardados = JSON.parse(readFileSync(path.join(r.pasta, 'vivos.json'), 'utf8'));
    assert.equal(guardados[0].razao, '');
    guardados[0].razao = 'o x é sempre inteiro, e a conta dá o mesmo';
    const aceite = correr(['--aceites', 'aceites.json'], relatorio(VIVO), { 'aceites.json': JSON.stringify(guardados) });
    assert.equal(aceite.status, 0, aceite.saida);
    assert.match(aceite.saida, /Levou \d+ s, [\d.]+ s por estrago/);
    assert.match(aceite.saida, /MUTACAO OK: 1 estragos, nenhum por explicar \(1 aceites\)/);
  });

  test('os blocos são a lista toda, sem repetir, e nunca cortam uma função ao meio', () => {
    const texto = ['// a', 'function a() {', '  um();', '}', '', 'export const b = 1;', 'function c() {', '  const x = 2;', '  return x;', '}'].join('\n');
    const textos = { 'a.js': texto, 'b.js': texto }, mutar = ['a.js:2-10', 'b.js:8-9'];
    const blocos = (n) => Array.from({ length: n }, (_, i) => blocoDe(mutar, textos, i + 1, n));
    assert.deepEqual(blocos(1), [['a.js:2-5', 'a.js:6-6', 'a.js:7-10', 'b.js:8-9']]);
    assert.deepEqual(blocos(2), [['a.js:2-5', 'a.js:6-6'], ['a.js:7-10', 'b.js:8-9']]);
    for (const n of [3, 4, 9]) assert.deepEqual(blocos(n).flat(), blocos(1)[0], String(n));
    const r = correr(['--parte', '2/2'], relatorio());
    assert.deepEqual(r.configs[0].mutate, ['worker/src/lib/a.js:18-20']);
    assert.match(r.saida, /MUTACAO OK.*no bloco 2 de 2/);
    for (const p of ['3/2', '0/2', 'x', '1']) assert.throws(() => lerArgumentos(['--desde', 'abc', '--parte', p]), /--parte/);
  });

  test('o que não se mediu nunca sai verde', () => {
    assert.equal(correr([], () => ({ saida: 'rebentou' })).status, 2);
    assert.equal(correr(['--so', 'web/app/outro.js'], relatorio()).status, 2);
    assert.equal(correr(['--aceites', 'a.json'], relatorio(VIVO), { 'a.json': '{' }).status, 2);
    assert.throws(() => lerArgumentos(['--testes', 'a']), /--desde/);
    assert.throws(() => lerArgumentos(['--desde', 'abc', '--outro', 'a']), /--outro/);
    assert.throws(() => lerArgumentos(['--desde']), /falta-lhe o valor/);
  });

  test('um teste que falha sem estrago nenhum sai da conta, e diz-se qual', () => {
    const r = correr(['--testes', 'testes/le.test.js,testes/a.test.js'], (testes) => (testes.includes('testes/le.test.js')
      ? { saida: 'DEBUG testes/a.test.js\nERROR DryRunExecutor One or more tests failed in the initial test run:\n\ttestes/le.test.js\n\t\tlê o texto\n' }
      : { rel: relatorio(mutante(2, 10, 15, 'EqualityOperator', 'x <= 1', 'Killed')) }));
    assert.equal(r.status, 0, r.saida);
    assert.match(r.saida, /Fora, porque falham sem estrago nenhum.*: testes\/le\.test\.js/);
    assert.deepEqual(r.configs.map((c) => c.tap.testFiles), [['testes/a.test.js', 'testes/le.test.js'], ['testes/a.test.js']]);
    // e se não sobrar teste nenhum, não se mediu
    assert.equal(correr([], () => ({ saida: 'There were failed tests in the initial test run: testes/a.test.js' })).status, 2);
  });
});

describe('KAN-474: o estrago chega ao código da app, que corre num contexto de vm', () => {
  // Recebe: codigo — um módulo; comPonte — se a ponte entra; id — o estrago ligado; mais (opcional) — variáveis. Devolve: a corrida.
  const filho = (codigo, comPonte, id, mais) => {
    const env = Object.assign({}, process.env, { __STRYKER_ACTIVE_MUTANT__: id }, mais);
    delete env.NODE_TEST_CONTEXT;
    return spawnSync(process.execPath, [...(comPonte ? ['--import', PONTE_URL] : []), '--input-type=module', '-e', codigo], { cwd: RAIZ, encoding: 'utf8', env });
  };

  test('o contexto em que os testes carregam a app vê o estrago ligado, e sem a ponte não via', () => {
    // o que o Stryker escreve no cimo de cada ficheiro, reduzido ao que decide
    const codigo = `
      import vm from 'node:vm';
      import { carregarApp } from './testes/arnes.js';
      const app = carregarApp();
      console.log('LIGADO', vm.runInContext("(globalThis.__stryker__ || {}).activeMutant === '7'", app.__ctx));`;
    assert.match(filho(codigo, true, '7').stdout, /LIGADO true/);
    assert.match(filho(codigo, false, '7').stdout, /LIGADO false/);
  });

  test('com o estrago ligado só correm os testes que passam nele, e todos se ele corre fora de um teste', () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'mutacao-ponte-'));
    after(() => rmSync(pasta, { recursive: true, force: true }));
    const mais = { MUTACAO_TESTES: pasta };
    // o passa() faz o que o Stryker escreve em cada estrago: conta que se passou ali
    const codigo = `
      import { test, describe, before, afterEach } from 'node:test';
      const passa = (id) => { const c = globalThis.__stryker__.mutantCoverage; if (c) c.static[id] = (c.static[id] || 0) + 1; };
      passa('carregar');
      describe('grupo', () => {
        before(() => passa('antes'));
        afterEach(() => passa('depois'));
        test('um', () => { console.log('CORREU um'); passa('a'); passa('carregar'); });
        test('dois', { timeout: 5000 }, async () => { await null; console.log('CORREU dois'); passa('b'); });
      });
      test('tres', (t) => { console.log('CORREU tres'); passa('a'); });`;
    const correram = (r) => [...r.stdout.matchAll(/CORREU (\w+)/g)].map((m) => m[1]).join(' ');
    assert.equal(correram(filho(codigo, true, '', mais)), 'um dois tres');
    const so = (id) => correram(filho(codigo, true, id, mais));
    assert.equal(so('a'), 'um tres');
    assert.equal(so('b'), 'dois');
    for (const id of ['carregar', 'antes', 'depois', 'desconhecido']) assert.equal(so(id), 'um dois tres', id);
  });

  test('o ficheiro de testes acaba no primeiro que apanha o estrago', () => {
    const codigo = `
      import { test } from 'node:test';
      test('passa', () => {});
      test('apanha', () => { throw new Error('apanhado'); });
      test('o de depois', async () => { await new Promise((r) => setTimeout(r, 1000)); console.log('CHEGOU'); });`;
    const com = filho(codigo, true, '7');
    assert.equal(com.status, 1);
    assert.match(com.stdout, /^not ok 1 - estrago apanhado$/m);
    assert.doesNotMatch(com.stdout, /CHEGOU/);
    // sem estrago ligado, o ficheiro corre até ao fim
    const sem = filho(codigo, true, '');
    assert.match(sem.stdout, /CHEGOU/);
    assert.doesNotMatch(sem.stdout, /estrago apanhado/);
  });
});
