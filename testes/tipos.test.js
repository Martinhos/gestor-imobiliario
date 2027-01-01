// Os tipos que o tsc confere no CI (tsconfig.tipos.json, KAN-478): a lista dos
// ficheiros conferidos bate com os que têm «// @ts-check», e cada função deles
// diz os seus tipos. Sem isto, apagar uma dessas linhas deixava o passo verde
// sem conferir nada.
//
// A prova de que um erro chumba precisa do TypeScript, que só o passo dos tipos
// instala: com o caminho dele na variável TSC, estraga-se uma cópia de
// propósito. Na bateria, sem ele, esse teste salta-se e diz porquê.

import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Recebe: f — um caminho do repositório. Devolve: o texto dele, com LF.
const ler = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// o tsconfig tem comentários, que são sempre linhas inteiras
const CONFIG = JSON.parse(ler('tsconfig.tipos.json').replace(/^\s*\/\/.*$/gm, ''));
const PASTAS = ['web', 'web/app', 'web/cloud', 'worker/src', 'worker/src/lib', 'worker/src/rotas', 'worker/src/guias', 'scripts'];

/* As funções de topo de um ficheiro que não dizem os tipos no comentário que
   têm por cima.
   Recebe: texto — o ficheiro.
   Devolve: os nomes. */
function semTipos(texto) {
  const ls = texto.split('\n');
  const faltam = [];
  ls.forEach((l, i) => {
    const m = /^(?:export )?(?:(?:async )?function (\w+)|const (\w+)\s*=\s*(?:async )?(?:\([^)]*\)|\w+)\s*=>)/.exec(l);
    if (!m) return;
    let j = i;
    while (j > 0 && ls[j - 1] !== '' && !/^[\w}]/.test(ls[j - 1])) j--;
    if (!/^\/\*\* .*@(param|returns) /m.test(ls.slice(j, i).join('\n'))) faltam.push(m[1] || m[2]);
  });
  return faltam;
}

describe('KAN-478: os tipos conferidos pelo tsc', () => {
  test('a lista do tsconfig é a dos ficheiros com «// @ts-check»', () => {
    const marcados = PASTAS.flatMap((d) => readdirSync(new URL('../' + d, import.meta.url)).filter((f) => /\.m?js$/.test(f)).map((f) => d + '/' + f))
      .filter((f) => f !== 'worker/src/docs-gerados.js' && /^\/\/ @ts-check$/m.test(ler(f)));
    assert.deepEqual(marcados.sort(), CONFIG.files.slice().sort());
    assert.equal(CONFIG.compilerOptions.strict, true);
    assert.equal(CONFIG.compilerOptions.noEmit, true);
  });

  test('cada função de topo dos ficheiros conferidos diz os seus tipos', () => {
    assert.deepEqual(semTipos('/** @param {string} a @returns {string} */\n/* Diz. */\nfunction boa(a){}\n/* Diz. */\nfunction nova(a){}\nconst outra=a=>a;'), ['nova', 'outra']);
    for (const f of CONFIG.files) assert.deepEqual(semTipos(ler(f)), [], f);
  });

  const tsc = process.env.TSC;
  test('uma propriedade mal escrita, um argumento trocado e um null por conferir chumbam', { skip: tsc ? false : 'sem o TypeScript (variável TSC)' }, () => {
    const pasta = mkdtempSync(path.join(tmpdir(), 'tipos-'));
    after(() => rmSync(pasta, { recursive: true, force: true }));
    // Recebe: de, para — um troço e o que fica no lugar dele. Devolve: a linha do erro no ficheiro estragado.
    const estragar = (f, de, para) => {
      const t = ler(f);
      assert.ok(t.includes(de), f + ' já não tem: ' + de);
      writeFileSync(path.join(pasta, f), t.replace(de, () => para));
      return t.slice(0, t.indexOf(de)).split('\n').length;
    };
    // Devolve: as linhas de erro do tsc sobre a cópia.
    const correr = () => {
      const r = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.tipos.json', '--pretty', 'false'], { cwd: pasta, encoding: 'utf8' });
      assert.equal(r.error, undefined);
      return { status: r.status, erros: r.stdout.split('\n').filter((l) => /error TS\d+/.test(l)) };
    };
    for (const d of ['web/app', 'worker/src/lib']) {
      mkdirSync(path.join(pasta, d), { recursive: true });
      for (const f of readdirSync(new URL('../' + d, import.meta.url)).filter((x) => x.endsWith('.js'))) writeFileSync(path.join(pasta, d, f), ler(d + '/' + f));
    }
    writeFileSync(path.join(pasta, 'tsconfig.tipos.json'), ler('tsconfig.tipos.json'));
    assert.deepEqual(correr(), { status: 0, erros: [] }, 'sem nada estragado, passa');

    const estragos = [
      ['web/app/irs.js', "const ini=(c&&c.start)||''", "const ini=(c&&c.inicio)||''", 'inicio'],
      ['web/app/irs-papeis.js', 'Number(t.retencao)', 'Number(t.retencoes)', 'retencoes'],
      ['web/app/irs-2026.js', "celebradoAte:'2026-08-31'", "celebradaAte:'2026-08-31'", 'celebradaAte'],
      ['worker/src/lib/simulador-irs.js', 'coletaPelosEscaloes(rcCom, !!e.conjunta, regras)', 'coletaPelosEscaloes(rcCom, regras, !!e.conjunta)', 'RegrasIrs'],
      ['worker/src/lib/irs-regras.js', "  if (!v) throw new Error('regras do IRS de ' + ano + ' por importar em lib/irs-regras.js');\n", '', 'null'],
    ];
    const linhas = estragos.map(([f, de, para]) => estragar(f, de, para));
    const { status, erros } = correr();
    assert.notEqual(status, 0);
    estragos.forEach(([f, , , palavra], i) => {
      assert.ok(erros.some((l) => l.startsWith(f + '(' + linhas[i] + ',') && l.includes(palavra)), f + ':' + linhas[i] + ' passou. Erros:\n' + erros.join('\n'));
    });
    assert.equal(new Set(erros.map((l) => l.split('(')[0])).size, estragos.length, 'e mais nenhum ficheiro');
  });
});
