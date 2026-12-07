// Com o teclado aberto, todas as janelas deixam o máximo ao formulário
// (KAN-237). Na APK, com o teclado do Samsung (uns 420px) e a barra de
// navegação (48px), a janela fica só no que se vê (html.kb-aberto,
// componentes.js:janelaSegueTeclado) e o corpo dela tinha 175px: o rodapé
// guardava a margem da barra de navegação, que está por trás do teclado, e o
// corpo os 180px de scroll-padding-bottom, que o browser respeita ao seguir o
// cursor de quem escreve; num corpo de 175px isso levava o campo para debaixo
// do cabeçalho, a cada letra, no movimento, no contrato e na tarefa. Só a
// janela do pedido novo da Ajuda (KAN-228) tinha a correção. Prova que as
// regras do teclado são as de todas as janelas, que nenhuma outra regra as
// desfaz, e que com elas um campo cabe inteiro, com a folga do campoAVista,
// no corpo de uma janela com o teclado da APK.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const comp = fs.readFileSync(new URL('../web/app/componentes.js', import.meta.url), 'utf8');
const folga = Number(/const KB_FOLGA=(\d+)/.exec(comp)[1]);

/* As regras do estilos.css (seletor e declarações), sem os comentários e
   com as de dentro dos @media.
   Devolve: [{sel, decl}]. */
function regras() {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(limpo))) {
    const sel = m[1].trim().replace(/^@media[^{]*\{/, '').trim();
    if (!sel.startsWith('@')) out.push({ sel, decl: m[2] });
  }
  return out;
}

/* As declarações de uma regra, pelo seletor exato. Devolve: texto ou null. */
function regra(sel) {
  const r = regras().find((x) => x.sel === sel);
  return r ? r.decl : null;
}

describe('as janelas com o teclado aberto (KAN-237)', () => {
  test('o rodapé de todas as janelas larga a margem da barra de navegação com o teclado', () => {
    assert.match(regra('.sheet .foot'), /padding:14px 20px calc\(14px \+ var\(--inset-bottom\)\)/, 'sem teclado fica acima da barra');
    assert.equal(regra('html.kb-aberto .sheet .foot'), 'padding-bottom:14px');
  });

  test('o corpo de todas as janelas fica com a folga do campoAVista no lugar dos 180px', () => {
    assert.match(regra('.sheet .body'), /scroll-padding-bottom:180px/);
    assert.equal(regra('html.kb-aberto .sheet .body'), 'scroll-padding-bottom:' + folga + 'px');
  });

  test('a correção que só valia para a janela do pedido saiu (é a de todas)', () => {
    assert.doesNotMatch(css, /html\.kb-aberto \.sheet:has\(\.tk-form\)/);
  });

  test('nenhuma outra regra mexe na margem de baixo do rodapé nem no scroll-padding do corpo de uma janela', () => {
    const conhecidas = new Set(['.sheet .foot', 'html.kb-aberto .sheet .foot', '.sheet .body', 'html.kb-aberto .sheet .body']);
    const ultimo = (s) => s.split(',').map((x) => x.trim().split(/\s+|>/).filter(Boolean).pop());
    const fora = regras().filter((r) => !conhecidas.has(r.sel) && (
      (ultimo(r.sel).some((u) => /\.foot\b/.test(u)) && /(^|;)\s*padding(-bottom)?\s*:/.test(r.decl)) ||
      (ultimo(r.sel).some((u) => /\.body\b/.test(u)) && /scroll-padding/.test(r.decl))));
    assert.deepEqual(fora.map((r) => r.sel), []);
  });

  test('com o teclado da APK, um campo cabe inteiro no corpo da janela, com a folga, onde o browser o deixa ao escrever', () => {
    /* Medido no headless 1234 a 384×832 com as margens da APK (29/48): o
       cabeçalho com a pega leva 83px, o rodapé 14 + 48 (o botão) + a margem de
       baixo + 1 da linha. A folha fica com 93% do que se vê. A escrever, o
       browser deixa o fundo do campo a scroll-padding-bottom do fundo do
       corpo; o campo (46px) tem de caber inteiro por baixo do cabeçalho. */
    const pad = Number(/scroll-padding-bottom:(\d+)px/.exec(regra('html.kb-aberto .sheet .body'))[1]);
    const padRodape = Number(/padding-bottom:(\d+)px/.exec(regra('html.kb-aberto .sheet .foot'))[1]);
    for (const teclado of [420, 470]) {
      const visivel = 832 - teclado;
      const corpo = Math.floor(visivel * 0.93) - 83 - (14 + 48 + padRodape + 1);
      assert.ok(corpo - pad >= 46 + folga, `com o teclado de ${teclado}px o campo cabe (corpo ${corpo}px, scroll-padding ${pad}px)`);
      // com a margem da barra e os 180px de antes, o campo ficava por baixo do cabeçalho
      const antes = Math.floor(visivel * 0.93) - 83 - (14 + 48 + 14 + 48 + 1);
      assert.ok(antes - 180 < 46, `antes, com ${teclado}px, não cabia (corpo ${antes}px)`);
    }
  });
});
