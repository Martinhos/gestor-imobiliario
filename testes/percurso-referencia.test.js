// O percurso num dia fixo e a comparação dos ecrãs com a versão anterior (KAN-490).
//
// O percurso a sério corre num browser (interface.yml). Aqui prova-se o que
// decide: o relógio trocado, os ids que se repetem, o comparador de píxeis, que
// commit serve de referência e que mudanças estão ditas. E que a entrada do
// servidor que troca o relógio só existe para os testes.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { comparar, escreverPng, lerPng } from './ui/pixeis.mjs';
import { compararPastas, ecrasDitos, escolherReferencia, foiDito, linhaDoCommit } from './ui/referencia.mjs';

const exigir = createRequire(import.meta.url);
const { DIA, ROTA, trocarAcaso, trocarRelogio } = exigir('./ui/relogio.js');
const { CENAS, DA_REFERENCIA, ECRAS } = exigir('./ui/percorrer.js');
const RAIZ = fileURLToPath(new URL('../', import.meta.url));

/* Uma pasta temporária, apagada no fim.
   Recebe: f — o que fazer nela. Devolve: o que o f devolver. */
function numaPasta(f) {
  const d = mkdtempSync(join(tmpdir(), 'referencia-teste-'));
  try { return f(d); } finally { rmSync(d, { recursive: true, force: true }); }
}

// Uma imagem de 20 por 10, toda da mesma cor, com os píxeis dados por cima: [[x, y, cor]].
function imagem(caminho, pontos = [], cor = 120) {
  const px = Buffer.alloc(20 * 10 * 3, cor);
  for (const [x, y, c] of pontos) px.fill(c, (y * 20 + x) * 3, (y * 20 + x) * 3 + 3);
  escreverPng(caminho, 20, 10, px);
}

describe('KAN-490: o dia fixo', () => {
  test('o relógio trocado anda a partir do dia, e uma data dada fica como veio', () => {
    const c = vm.createContext({});
    vm.runInContext('(' + trocarRelogio.toString() + ')(' + (DIA - Date.now()) + ')', c);
    const r = vm.runInContext('({ agora: Date.now(), nova: new Date().getTime(), dada: new Date(5).getTime(), lida: Date.parse("1970-01-01T00:00:01Z"), e: new Date() instanceof Date, texto: typeof Date() })', c);
    assert.ok(Math.abs(r.agora - DIA) < 5000 && Math.abs(r.nova - DIA) < 5000, 'é o dia fixo, e não o de hoje');
    assert.deepEqual([r.dada, r.lida, r.e, r.texto], [5, 1000, true, 'string']);
    vm.runInContext('(' + trocarRelogio.toString() + ')(0)', c);
    assert.ok(Math.abs(vm.runInContext('Date.now()', c) - Date.now()) < 5000, 'acertado outra vez, não soma desvios');
  });

  test('os ids repetem-se de corrida para corrida, e não entre ecrãs', () => {
    const serie = (semente, n) => {
      const c = vm.createContext({ crypto: {}, location: { pathname: '/' } });
      vm.runInContext('(' + trocarAcaso.toString() + ')(' + JSON.stringify(semente) + ')', c);
      return Array.from({ length: n }, () => vm.runInContext('crypto.randomUUID()', c));
    };
    const a = serie('telemovel', 3000), b = serie('computador', 3000);
    assert.deepEqual(a, serie('telemovel', 3000));
    assert.equal(new Set(a.concat(b)).size, 6000, 'sem repetidos');
    assert.ok(a.every((x) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/.test(x)), a[0]);
  });

  test('o percurso corre no fuso e no idioma de quem usa a app, e não nos da máquina', () => {
    const t = readFileSync(join(RAIZ, 'testes/ui/percorrer.js'), 'utf8');
    assert.match(t, /locale: 'pt-PT',\s+timezoneId: 'Europe\/Lisbon',/);
  });

  test('a entrada que troca o relógio só existe para os testes', async () => {
    for (const f of ['wrangler.toml', '.github/workflows/deploy.yml', 'package.json']) {
      assert.doesNotMatch(readFileSync(join(RAIZ, f), 'utf8'), /servidor-dia-fixo|relogio\.js|__percurso/, f);
    }
    const noWorker = readdirSync(join(RAIZ, 'worker/src'), { recursive: true }).filter((f) => f.endsWith('.js') && !f.endsWith('docs-gerados.js'));
    for (const f of noWorker) assert.doesNotMatch(readFileSync(join(RAIZ, 'worker/src', f), 'utf8'), /__percurso|__desvioDoPercurso|servidor-dia-fixo/, f);

    const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
      const teste = (await import('./testes/ui/servidor-dia-fixo.mjs')).default, worker = (await import('./worker/src/index.js')).default;
      const pedir = (w) => w.fetch(new Request('http://127.0.0.1${ROTA}', { method: 'POST', body: '-86400000' }), { ENV_NAME: 'percurso', ASSETS: { fetch: async () => new Response('nada', { status: 404 }) } }, { waitUntil() {} });
      const real = Date.now();
      const publicado = await (await pedir(worker)).text(), antes = Date.now() - real;
      const doTeste = await (await pedir(teste)).text();
      console.log(JSON.stringify({ publicado, antes, doTeste, andou: Math.round((Date.now() - real) / 3600000), horarios: typeof teste.scheduled }));`], { cwd: RAIZ, encoding: 'utf8' });
    const dito = JSON.parse(r.stdout.trim().split('\n').pop() || '{}');
    assert.notEqual(dito.publicado, 'acertado', 'o worker publicado não conhece a rota');
    assert.ok(dito.antes < 60000, 'e fica na hora dele');
    assert.deepEqual([dito.doTeste, dito.andou, dito.horarios], ['acertado', -24, 'function'], r.stderr);
  });
});

describe('KAN-490: o comparador', () => {
  test('um só píxel mudado conta, com o sítio, e fica desenhado', () => numaPasta((d) => {
    imagem(join(d, 'a.png')); imagem(join(d, 'b.png'), [[7, 3, 200]]);
    assert.deepEqual(comparar(join(d, 'a.png'), join(d, 'b.png'), join(d, 'dif.png')), { dif: 1, caixa: [7, 3, 7, 3] });
    const r = lerPng(join(d, 'dif.png')), i = (3 * r.w + 7) * r.bpp;
    assert.deepEqual([...r.px.subarray(i, i + 3)], [255, 0, 200]);
    assert.notDeepEqual([...r.px.subarray(0, 3)], [255, 0, 200]);
  }));

  test('o arredondamento de uma cor não conta, e outro tamanho conta tudo', () => numaPasta((d) => {
    imagem(join(d, 'a.png')); imagem(join(d, 'b.png'), [], 126);
    assert.deepEqual(comparar(join(d, 'a.png'), join(d, 'b.png')), { dif: 0, caixa: null });
    escreverPng(join(d, 'c.png'), 20, 11, Buffer.alloc(660));
    assert.equal(comparar(join(d, 'a.png'), join(d, 'c.png')).dif, 220);
  }));

  test('lê o que um browser grava, com os filtros todos', () => {
    const r = lerPng(join(RAIZ, 'web/icon-192.png'));
    assert.deepEqual([r.w, r.h, r.px.length], [192, 192, 192 * 192 * r.bpp]);
    assert.ok(new Set(r.px).size > 2);
  });

  test('duas pastas: o que mudou leva o antes, o depois e a diferença; um ecrã novo não é uma mudança', () => numaPasta((d) => {
    for (const p of ['antes', 'depois']) mkdirSync(join(d, p));
    imagem(join(d, 'antes/t__igual.png')); imagem(join(d, 'depois/t__igual.png'));
    imagem(join(d, 'antes/t__botao.png')); imagem(join(d, 'depois/t__botao.png'), [[1, 1, 0]]);
    imagem(join(d, 'antes/t__velho.png')); imagem(join(d, 'depois/t__novo.png'));
    const r = compararPastas(join(d, 'antes'), join(d, 'depois'), join(d, 'saida'));
    assert.deepEqual(r, { mudadas: [{ nome: 't__botao', dif: 1, caixa: [1, 1, 1, 1] }], novas: ['t__novo'], saidas: ['t__velho'], iguais: 1 });
    assert.deepEqual(readdirSync(join(d, 'saida')).toSorted(), ['t__botao__antes.png', 't__botao__depois.png', 't__botao__diferenca.png']);
  }));
});

describe('KAN-490: a referência e o que está dito', () => {
  test('as linhas contam em todos os commits, e o * e o «todos» apanham o que dizem', () => {
    const ditos = ecrasDitos('KAN-1: um botão\n\nO porquê.\n\nEcras: vista-dashboard, modal-*\n\nKAN-2: outra coisa\n\nEcrãs: telemovel-claro__tutorial.\n\nfala de Ecras: aqui não conta');
    assert.deepEqual(ditos, ['vista-dashboard', 'modal-*', 'telemovel-claro__tutorial']);
    for (const n of ['telemovel__vista-dashboard', 'telemovel-claro__modal-pessoa', 'telemovel-claro__tutorial']) assert.ok(foiDito(n, ditos), n);
    for (const n of ['telemovel__vista-dashboards', 'telemovel__tutorial', 'telemovel__menu-no-fundo-do-modal']) assert.equal(foiDito(n, ditos), false, n);
    assert.ok(foiDito('telemovel__seja-o-que-for', ecrasDitos('Ecras: todos')));
    assert.equal(foiDito('telemovel__vista-dashboard', []), false);
    assert.equal(linhaDoCommit(['telemovel__tutorial', 'telemovel-claro__tutorial', 'telemovel__vista-visits']), 'Ecras: tutorial, vista-visits');
  });

  test('a referência é o verde mais próximo que seja antepassado', () => {
    const d = (m) => (sha) => (sha in m ? m[sha] : null);
    assert.deepEqual(escolherReferencia(['b', 'a'], d({ a: 9, b: 2 })), { sha: 'b', aviso: '' });
    const r = escolherReferencia(['outroramo', 'a', 'b'], d({ a: 9, b: 2 }));
    assert.equal(r.sha, 'b', 'o mais próximo, e não o primeiro da lista');
    assert.match(r.aviso, /não é antepassado/);
    assert.deepEqual([escolherReferencia([], d({})).sha, escolherReferencia(['x'], d({})).sha], [null, null]);
  });

  test('sem nenhum verde, diz que não comparou e passa', () => {
    const r = spawnSync(process.execPath, ['testes/ui/referencia.mjs', '--ci'], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, VERDES: '', GITHUB_STEP_SUMMARY: '' } });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /não se comparou/);
  });

  test('o que se compara existe no percurso', () => {
    for (const c of DA_REFERENCIA.cenas) assert.ok(CENAS.some((x) => x.nome === c), c);
    for (const e of DA_REFERENCIA.ecras) assert.ok(ECRAS.some((x) => x.nome === e), e);
  });
});
