// A caixa do «Novo pedido» da Ajuda cabe por cima do teclado (KAN-228). Na
// APK, com o teclado do Samsung (uns 420px com a barra de navegação), a
// janela fica só no que se vê (html.kb-aberto, componentes.js:janelaSegueTeclado)
// e o corpo dela tinha 130 a 175px: a caixa da descrição, com 130px de base e
// a crescer até 60% da altura do layout, não cabia, ficava cortada nas duas
// pontas e, a escrever, o texto fugia para debaixo do cabeçalho (o browser
// segue o cursor respeitando os 180px de scroll-padding-bottom do corpo).
// Com o teclado aberto a caixa mede no máximo uma fração do que se vê, o
// corpo fica com a folga do campoAVista, e o rodapé da janela larga a margem
// da barra de navegação, que está por trás do teclado.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { carregarTudo } from './arnes.js';

const css = fs.readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const comp = fs.readFileSync(new URL('../web/app/componentes.js', import.meta.url), 'utf8');

/* As declarações de uma regra do estilos.css, pelo seletor exato.
   Recebe: sel — o seletor. Devolve: o texto entre as chavetas, ou null. */
function regra(sel) {
  const i = css.indexOf('\n' + sel + '{');
  if (i < 0) return null;
  const a = css.indexOf('{', i), b = css.indexOf('}', a);
  return css.slice(a + 1, b);
}

describe('a caixa do pedido novo com o teclado aberto (KAN-228)', () => {
  test('a caixa da descrição tem a medida dela (.tk-desc), e não a utilitária que ganhava a tudo', () => {
    const a = carregarTudo();
    let corpo = '';
    a.openModal = (t, b) => { corpo = b; return null; };
    a.CW.newTicket('problema');
    const caixa = /<textarea id="tk_b"[^>]*>/.exec(corpo)[0];
    assert.match(caixa, /class="tk-desc"/);
    // a utilitária vem como #raiz#raiz .u-minh-130px: nenhuma regra do teclado lhe ganhava
    assert.doesNotMatch(caixa, /u-minh-/);
    assert.equal(regra('.tk-desc'), 'min-height:130px', 'sem teclado, os 130px de sempre');
  });

  test('com o teclado, a caixa cabe no que se vê da janela, com a folga do campoAVista', () => {
    const r = regra('html.kb-aberto .tk-desc');
    assert.ok(r, 'há a regra do teclado para a caixa');
    const min = Number(/min-height:(\d+)px/.exec(r)[1]);
    const fr = Number(/var\(--vv-alto[^)]*\)\s*\*\s*([.\d]+)/.exec(r)[1]);
    const folga = Number(/const KB_FOLGA=(\d+)/.exec(comp)[1]);
    /* O que se vê na APK com o teclado do Samsung: 362 a 412px de janela
       visível (832 − 420/470). A janela fica com 93% disso; o cabeçalho com a
       pega, o rodapé sem a margem da barra (14 + 48 + 14) e o padding do corpo
       (18 + 18) levam uns 200px (medido no headless 1234 a 384×832). */
    for (const visivel of [362, 412, 532]) {
      const corpo = Math.floor(visivel * 0.93) - 200;
      const caixa = Math.max(min, visivel * fr);
      assert.ok(caixa + 2 * folga <= corpo, `com ${visivel}px à vista a caixa (${caixa}px) e a folga cabem no corpo (${corpo}px)`);
    }
    assert.match(r, /max-height:max\(/, 'a caixa não cresce para lá do que se vê: rola por dentro');
  });

  test('com o teclado, o cursor pode ir até ao fundo do corpo: sem os 180px de scroll-padding das janelas', () => {
    // a escrever, o browser leva o cursor para cima dos 180px; num corpo de 200px a caixa sumia por baixo do cabeçalho
    assert.match(regra('.sheet .body'), /scroll-padding-bottom:180px/);
    // a regra é a de todas as janelas (KAN-237), e a do pedido, que só valia para ela, saiu
    const r = regra('html.kb-aberto .sheet .body');
    assert.ok(r, 'há a regra do corpo com o teclado');
    const pad = Number(/scroll-padding-bottom:(\d+)px/.exec(r)[1]);
    assert.equal(pad, Number(/const KB_FOLGA=(\d+)/.exec(comp)[1]), 'a folga é a do campoAVista');
    assert.equal(regra('html.kb-aberto .sheet:has(.tk-form) .body'), null);
  });

  test('com o teclado, o rodapé da janela do pedido larga a margem da barra de navegação', () => {
    assert.equal(regra('html.kb-aberto .sheet .foot'), 'padding-bottom:14px');
    assert.equal(regra('html.kb-aberto .sheet:has(.tk-form) .foot'), null);
    assert.match(regra('.sheet .foot'), /calc\(14px \+ var\(--inset-bottom\)\)/, 'sem teclado continua com ela');
  });
});
