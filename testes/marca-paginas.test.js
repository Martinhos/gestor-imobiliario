// A marca das páginas públicas é a casa da app (KAN-226): a montra, os
// guias, a lista dos guias, os documentos legais e a entrada de teste
// desenham no quadrado cobalto a mesma casa do cabeçalho da app (o SVG da
// .brand .marca do index.html), com a mesma proporção (a casa a 60 % do
// quadrado, os 18 em 30 da app), e nenhuma usa a marca antiga dos dois
// arcos em gradiente.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { paginaLanding, CSS_LANDING } from '../worker/src/landing.js';
import { paginaGuia, paginaGuias, CSS_GUIA } from '../worker/src/guia-vista.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { paginaLegal, CSS_LEGAL } from '../worker/src/legal-vista.js';
import { rotaTeste, CSS_TESTE } from '../worker/src/teste.js';

const INDEX = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const ESTILOS = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8');

/* A casa da app: os caminhos do SVG dentro da .marca do cabeçalho.
   Devolve: {caminhos, lado} — os d de cada <path> e o lado do SVG em px. */
function casaDaApp() {
  const m = /<div class="brand">\s*<span class="marca" aria-hidden="true"><svg width="(\d+)"[^>]*>([\s\S]*?)<\/svg><\/span>/.exec(INDEX);
  assert.ok(m, 'o index.html tem a marca da app no cabeçalho');
  return { lado: Number(m[1]), caminhos: [...m[2].matchAll(/<path d="([^"]+)"\/>/g)].map((x) => x[1]) };
}
const CASA = casaDaApp();

const PAGINAS = {
  montra: async () => paginaLanding({ raiz: true }).text(),
  guia: async () => paginaGuia({ raiz: true }).text(),
  guias: async () => paginaGuias({ raiz: true, guias: GUIAS }).text(),
  termos: async () => paginaLegal('termos', { raiz: true }).text(),
  'entrada de teste': async () => {
    const url = new URL('https://rendorium.com/t/entrar');
    return (await rotaTeste({ env: {}, url, request: new Request(url) })).text();
  },
};
const CSS = { montra: CSS_LANDING, guia: CSS_GUIA, termos: CSS_LEGAL, 'entrada de teste': CSS_TESTE };

describe('a marca das páginas públicas é a casa da app (KAN-226)', () => {
  test('a casa da app tem os três traços e ocupa 60 % do quadrado', () => {
    assert.deepEqual(CASA.caminhos, ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9.5 21v-5h5v5']);
    const lado = Number(/\n\.marca\{width:(\d+)px;height:\1px;/.exec(ESTILOS)[1]);
    assert.equal(CASA.lado / lado, 0.6, 'os 18 em 30 da app');
  });

  for (const [nome, html] of Object.entries(PAGINAS)) {
    test(nome + ': cada marca desenha a casa, e nenhuma fica vazia', async () => {
      const h = await html();
      const marcas = [...h.matchAll(/<span class="mark"[^>]*>([\s\S]*?)<\/span>/g)];
      assert.ok(marcas.length >= 1, 'a página tem a marca');
      for (const [tudo, dentro] of marcas) {
        assert.match(tudo, /^<span class="mark" aria-hidden="true">/, 'escondida dos leitores de ecrã');
        assert.match(dentro, /^<svg viewBox="0 0 24 24" focusable="false">(<path d="[^"]+"\/>){3}<\/svg>$/);
        assert.deepEqual([...dentro.matchAll(/<path d="([^"]+)"\/>/g)].map((x) => x[1]), CASA.caminhos);
      }
      assert.doesNotMatch(h, /style=/, 'sem estilo em linha (a CSP estrita)');
    });
  }

  for (const [nome, css] of Object.entries(CSS)) {
    test(nome + ': o quadrado cobalto com a casa branca a 60 %, e sem os arcos', () => {
      const mark = /\n\.mark\{([^}]*)\}/.exec(css);
      assert.ok(mark, 'a regra .mark');
      assert.match(mark[1], /display:grid;place-items:center;/);
      assert.match(mark[1], /background:var\(--marca\);color:var\(--marca-casa\)/);
      assert.doesNotMatch(mark[1], /gradient/, 'os dois arcos saíram');
      assert.match(css, /\n\.mark svg\{display:block;width:60%;height:60%;fill:none;stroke:currentColor;stroke-width:1\.8;\s*stroke-linecap:round;stroke-linejoin:round\}/);
      assert.match(css, /--marca:#2952D9;--marca-casa:#FFFFFF/, 'o cobalto e o branco da app (estilos.css:.marca)');
      assert.doesNotMatch(css, /--marca-arco/);
    });
  }
});
