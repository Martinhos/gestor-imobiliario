// O scripts/mutacao-semanal.mjs (KAN-473): quando é que a semana fica vermelha,
// que sobreviventes são novos, e se o mutacao.yml mede mesmo o que a tabela do
// script diz. O Stryker é trocado por um de faz-de-conta; quem o corre a sério
// é o workflow.

import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { GRUPOS, comparar, lerPasta, pontos, principal, resumo, testesDoGrupo } from '../scripts/mutacao-semanal.mjs';
import { STRYKER } from '../scripts/mutacao-do-diff.mjs';

// Recebe: f — um caminho do repositório. Devolve: o texto dele, com LF.
const ler = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const YML = ler('.github/workflows/mutacao.yml');
const TABELA = { a: { ficheiros: ['worker/src/lib/a.js'], limiar: 0 }, b: { ficheiros: ['worker/src/lib/b.js'], limiar: 60 } };
// Recebe: n — um número. Devolve: um sobrevivente, diferente para cada número.
const vivo = (n) => ({ ficheiro: 'worker/src/lib/a.js', linha: n, texto: 'if (x < ' + n + ') {', mutador: 'EqualityOperator', de: 'x < ' + n, para: 'x <= ' + n, coberto: true });
// Recebe: grupo, mortos, total; o resto (opcional) — campos a trocar. Devolve: o resultado de um grupo.
const medido = (grupo, mortos, total, mais = {}) => ({ grupo, mortos, total, pontos: pontos(mortos, total), fora: [], sobreviventes: [], ...mais });
// Devolve: uma pasta temporária, apagada no fim.
const pastaNova = () => { const p = mkdtempSync(path.join(tmpdir(), 'semanal-')); after(() => rmSync(p, { recursive: true, force: true })); return p; };

describe('KAN-473: o que faz a semana falhar', () => {
  // Recebe: a e b — os resultados desta semana; antes — os da anterior. Devolve: os problemas.
  const problemas = (a, b, antes = {}) => comparar({ a, b }, antes, TABELA).problemas;
  const bom = medido('b', 80, 100);

  test('a pontuação que desce, e não a que se mantém, sobe ou varia um estrago', () => {
    const antes = { a: medido('a', 800, 1000), b: bom };
    assert.deepEqual(problemas(medido('a', 790, 1000), bom, antes), ['a: desceu de 80 para 79']);
    assert.deepEqual(problemas(medido('a', 795, 1000), bom, antes), ['a: desceu de 80 para 79.5']);
    for (const mortos of [796, 800, 900]) assert.deepEqual(problemas(medido('a', mortos, 1000), bom, antes), [], String(mortos));
  });

  test('a que fica abaixo do limiar do grupo, mesmo que na semana anterior já lá estivesse', () => {
    const baixo = medido('b', 59, 100);
    assert.deepEqual(problemas(medido('a', 1, 2), baixo, { b: baixo }), ['b: 59, abaixo do limiar de 60']);
    assert.deepEqual(problemas(medido('a', 1, 2), medido('b', 60, 100)), []);
  });

  test('um grupo por medir, e um teste que deixou de se poder correr', () => {
    assert.deepEqual(problemas(undefined, bom), ['a: não se mediu esta semana']);
    assert.deepEqual(problemas(medido('a', 0, 0), bom), ['a: não se mediu esta semana']);
    const fora = { fora: ['testes/x.test.js'] };
    assert.deepEqual(problemas(medido('a', 1, 2, fora), bom, { a: medido('a', 1, 2) }), ['a: deixou de se poder correr aqui testes/x.test.js']);
    assert.deepEqual(problemas(medido('a', 1, 2, fora), bom, { a: medido('a', 1, 2, fora) }), []);
  });

  test('um sobrevivente é novo se a semana anterior não o tinha, e mudar de linha não o faz novo', () => {
    const antes = { a: medido('a', 9, 10, { sobreviventes: [vivo(1)] }) };
    const agora = medido('a', 9, 10, { sobreviventes: [{ ...vivo(1), linha: 77 }, vivo(2)] });
    assert.deepEqual(comparar({ a: agora, b: bom }, antes, TABELA).novos.map((s) => s.linha), [2]);
    assert.deepEqual(comparar({ a: agora, b: bom }, {}, TABELA).novos, [], 'na primeira semana não há com que comparar');
  });

  test('o resumo traz a tabela e os novos prontos a virar um cartão', () => {
    const antes = { a: medido('a', 800, 1000), b: bom };
    const t = resumo(comparar({ a: medido('a', 700, 1000, { sobreviventes: Array.from({ length: 50 }, (_, i) => vivo(i)) }), b: bom }, antes, TABELA));
    assert.match(t, /^\| a \| 70 \| 80 \| 700 em 1000 \| 50 \|$/m);
    assert.match(t, /\*\*Falhou:\*\*\n- a: desceu de 80 para 70/);
    assert.match(t, /Título: Testes que deixaram de apanhar um erro \(50\)/);
    assert.match(t, /worker\/src\/lib\/a\.js:39 /);
    assert.doesNotMatch(t, /a\.js:40 /);
    assert.match(t, /e mais 10, no artefacto/);
    assert.match(resumo(comparar({ a: medido('a', 1, 2), b: bom }, {}, TABELA)), /A pontuação não desceu/);
  });
});

describe('KAN-473: medir, guardar e comparar', () => {
  /* Mede um grupo com um Stryker de faz-de-conta.
     Recebe: pasta — onde guardar; estado — o do único estrago; ou null para ele não chegar ao fim.
     Devolve: {status, config}. */
  function medir(pasta, estado) {
    const raiz = pastaNova();
    mkdirSync(path.join(raiz, 'testes'));
    writeFileSync(path.join(raiz, 'testes/a.test.js'), "import { x } from '../worker/src/lib/simulador-irs.js';");
    writeFileSync(path.join(raiz, 'testes/outro.test.js'), "import { x } from '../worker/src/lib/outra.js';");
    let config;
    const status = principal(['correr', '--grupo', 'simuladores', '--para', pasta], raiz, {
      diz() {}, stryker: { bin: 's', runner: path.join(raiz, 'r.js') },
      correr: (a) => {
        config = JSON.parse(readFileSync(a[2], 'utf8'));
        if (estado) writeFileSync(config.jsonReporter.fileName, JSON.stringify({ files: { 'worker/src/lib/simulador-irs.js': { source: 'x < 1', mutants: [{ id: '1', mutatorName: 'EqualityOperator', replacement: 'x <= 1', status: estado, location: { start: { line: 1, column: 1 }, end: { line: 1, column: 6 } } }] } } }));
        return { status: 0, saida: '' };
      },
    });
    return { status, config };
  }

  test('o que um grupo guarda lê-se na semana seguinte, na pasta de cada artefacto', () => {
    const pasta = pastaNova();
    const { status, config } = medir(path.join(pasta, 'mutacao-grupo-simuladores'), 'Survived');
    assert.equal(status, 0);
    assert.deepEqual(config.mutate, GRUPOS.simuladores.ficheiros);
    assert.deepEqual(config.tap.testFiles, ['testes/a.test.js'], 'só os testes que importam os módulos do grupo');
    assert.ok(config.htmlReporter.fileName.endsWith('simuladores.html'));
    const g = lerPasta(pasta).simuladores;
    assert.deepEqual([g.pontos, g.mortos, g.total, g.sobreviventes[0].de], [0, 0, 1, 'x < 1']);
    assert.deepEqual(lerPasta(path.join(pasta, 'nao-existe')), {});
  });

  test('uma corrida que não chega ao fim sai com erro e não guarda nada', () => {
    const pasta = pastaNova();
    assert.equal(medir(pasta, null).status, 2);
    assert.deepEqual(readdirSync(pasta), []);
  });

  test('o comparar sai com 1 quando desce, com 0 quando não, e escreve o resumo da corrida', () => {
    const [agora, antes, sitio] = [pastaNova(), pastaNova(), pastaNova()];
    const guardar = (p, mortos) => Object.keys(GRUPOS).forEach((g) => writeFileSync(path.join(p, 'grupo-' + g + '.json'), JSON.stringify(medido(g, mortos, 100))));
    const resumoEm = path.join(sitio, 'resumo.md');
    const sair = () => principal(['comparar', '--agora', agora, '--antes', antes], sitio, { diz() {}, resumoEm });
    guardar(antes, 90); guardar(agora, 90);
    assert.equal(sair(), 0);
    guardar(agora, 89);
    assert.equal(sair(), 1);
    assert.match(readFileSync(resumoEm, 'utf8'), /desceu de 90 para 89/);
    assert.equal(principal(['outra'], sitio, { diz() {} }), 2);
    assert.equal(principal(['correr', '--grupo', 'constructor'], sitio, { diz() {} }), 2);
  });
});

describe('KAN-473: o workflow mede o que a tabela diz', () => {
  test('os grupos, as versões e os nomes dos artefactos são os mesmos dos dois lados', () => {
    assert.deepEqual(/^ +grupo: \[(.+)\]$/m.exec(YML)[1].split(', '), Object.keys(GRUPOS));
    for (const [onde, texto] of [['mutacao.yml', YML], ['package.json', JSON.parse(ler('package.json')).scripts['test:mutacao']]]) {
      assert.deepEqual([...texto.matchAll(/@stryker-mutator\/[\w-]+@(\S+)/g)].map((m) => m[1]), [STRYKER, STRYKER], onde);
    }
    assert.equal(YML.match(/mutacao-semana\b(?!l)/g).length, 3, 'procura-se, descarrega-se e guarda-se com o mesmo nome');
  });

  test('guarda a semana antes de comparar, e só tem licença para ler', () => {
    assert.ok(YML.indexOf('path: agora/**/grupo-*.json') < YML.indexOf('mutacao-semanal.mjs comparar'));
    assert.doesNotMatch(YML, /:\s*write\b|secrets\./);
  });

  test('cada grupo tem os ficheiros e os testes que diz ter', () => {
    const textos = Object.fromEntries(readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.js')).map((f) => ['testes/' + f, ler('testes/' + f)]));
    for (const [nome, g] of Object.entries(GRUPOS)) {
      for (const f of g.ficheiros) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
      assert.ok(testesDoGrupo(g, textos).length >= 2, nome);
    }
  });
});
