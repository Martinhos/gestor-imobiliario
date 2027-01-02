// O que as páginas públicas têm de cumprir no Lighthouse (KAN-472).
//
// O Lighthouse corre num browser, num job do interface.yml. Aqui prova-se o que
// decide: o que se lê de um relatório, a mediana contra o limite, e o que falta
// medir. E que a entrada de testes do servidor mostra as páginas como o Google
// as vê.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { ler, conferir, proposta } from './ui/lighthouse.mjs';
import servidor from './ui/servidor-da-montra.mjs';

const LIMITES = createRequire(import.meta.url)('./ui/lighthouse-limites.js');
// Um relatório a fingir. Recebe: performance — de 0 a 1, ou null; lcp; cls. Devolve: o lhr.
const relatorio = (performance, lcp = 1500.4, cls = 0.0104) => ({
  categories: { performance: { score: performance }, accessibility: { score: 1 }, 'best-practices': { score: 0.96 }, seo: { score: 0.92 } },
  audits: { 'largest-contentful-paint': { numericValue: lcp }, 'cumulative-layout-shift': { numericValue: cls }, 'total-byte-weight': { numericValue: 204800 } },
});
const limites = { montra: { minimos: { desempenho: 90 }, maximos: { 'LCP (ms)': 2500 } } };
const falhas = (...lhrs) => conferir({ montra: lhrs.map(ler) }, limites).falhas;

describe('KAN-472: a comparação com os limites', () => {
  test('lê as notas de 0 a 100 e os tamanhos', () => {
    assert.deepEqual(ler(relatorio(0.987)), { minimos: { desempenho: 99, acessibilidade: 100, 'boas práticas': 96, pesquisa: 92 }, maximos: { 'LCP (ms)': 1500, CLS: 0.01, 'peso (KB)': 200 } });
  });

  test('vale a mediana: uma volta má não chumba, duas chumbam', () => {
    assert.deepEqual(falhas(relatorio(0.95), relatorio(0.2), relatorio(0.9)), []);
    assert.deepEqual(falhas(relatorio(0.95), relatorio(0.2), relatorio(0.89)), ['montra · desempenho: 89, e o limite é 90']);
    assert.deepEqual(falhas(relatorio(1, 2501), relatorio(1, 2600), relatorio(1, 900)), ['montra · LCP (ms): 2501, e o limite é 2500']);
  });

  test('uma página que ele não leu rebenta, e uma nota em falta chumba', () => {
    assert.throws(() => ler({ runtimeError: { message: 'Status code: 404' } }), /não leu a página: Status code: 404/);
    assert.deepEqual(falhas(relatorio(null), relatorio(1), relatorio(1)), ['montra · desempenho: não se mediu']);
  });

  test('uma página sem limites, ou limites sem página, chumbam', () => {
    assert.deepEqual(conferir({ outra: [ler(relatorio(1))] }, limites).falhas, ['montra: não se mediu', 'outra: sem limites escritos']);
  });

  test('um limite por medir diz-se e não chumba', () => {
    const r = conferir({ montra: [ler(relatorio(0.1))] }, { montra: { minimos: { desempenho: null }, maximos: {} } });
    assert.deepEqual([r.falhas, r.porMedir], [[], ['montra · desempenho']]);
  });

  test('a proposta sai do pior que se mediu, com folga', () => {
    const p = proposta({ montra: [ler(relatorio(0.98, 1000)), ler(relatorio(0.91, 2000))] }, { montra: { minimos: { desempenho: 1 }, maximos: { 'LCP (ms)': 1, CLS: 1 } } }).montra;
    assert.deepEqual(p, { minimos: { desempenho: 86 }, maximos: { 'LCP (ms)': 2500, CLS: 0.1 } }, 'e só com as medidas que têm limite');
  });

  test('as quatro páginas têm todos os limites medidos: um null só avisa', () => {
    assert.deepEqual(Object.keys(LIMITES).toSorted(), ['404', 'guia', 'guias', 'montra']);
    for (const [pagina, l] of Object.entries(LIMITES)) for (const [nome, n] of [...Object.entries(l.minimos), ...Object.entries(l.maximos)]) assert.ok(n > 0, pagina + ' · ' + nome);
  });
});

describe('KAN-472: o servidor mostra as páginas como o rendorium.com', () => {
  const ctx = { waitUntil() {}, passThroughOnException() {} };
  const pedir = (caminho) => servidor.fetch(new Request('http://127.0.0.1:8788' + caminho), { ENV_NAME: 'percurso' }, ctx);

  test('a raiz é a montra, aberta aos motores de busca e sem a pílula do QA', async () => {
    const r = await pedir('/'), html = await r.text();
    assert.equal(r.status, 200);
    assert.match(html, /<link rel="canonical" href="https:\/\/rendorium\.com\/?"/);
    assert.doesNotMatch(html, /noindex|qaPilula|paginas\/qa\.js/);
  });

  test('a lista dos guias e um guia abrem, e o que não existe é a 404 própria', async () => {
    for (const [caminho, estado] of [['/guias', 200], ['/guias/declarar-rendas', 200], ['/uma-pagina-que-nao-existe', 404]]) {
      const r = await pedir(caminho);
      assert.equal(r.status, estado, caminho);
      assert.match(await r.text(), /<h1/, caminho);
    }
  });

  test('o worker publicado não conhece esta entrada', () => {
    for (const f of ['wrangler.toml', '.github/workflows/deploy.yml']) assert.doesNotMatch(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), /servidor-da-montra/, f);
  });
});
