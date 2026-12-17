// A Política e os Termos abertos por cima da app (ajuda.js:CW.readDoc): o
// cabeçalho «Voltar» fica preso ao topo da camada #cwDoc enquanto o texto
// rola, e nenhuma linha do texto se vê por cima dele. Com o enchimento de
// cima na camada, o cabeçalho prendia-se abaixo desse enchimento e o texto
// passava a rolar por cima dele, na faixa da barra de estado mais 16px. O
// espaço de cima é do próprio cabeçalho, com o fundo dele, e conta o
// --inset-top, para o botão não ficar debaixo da barra de estado na APK.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ajuda = readFileSync(new URL('../web/cloud/ajuda.js', import.meta.url), 'utf8');
const folha = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8');

const corpo = ajuda.slice(ajuda.indexOf('CW.readDoc = function'), ajuda.indexOf('CW.closeDoc = function'));
const cssCamada = [...(corpo.match(/\.style\.cssText\s*=\s*((?:'[^'\n]*'\s*\+?\s*)+)/) || ['', ''])[1].matchAll(/'([^'\n]*)'/g)]
  .map((m) => m[1]).join('');
const classesTopo = ((corpo.match(/class="([^"]*u-pos-sticky[^"]*)/) || [])[1] || '').split(/\s+/);

test('a camada do documento e o cabeçalho preso acham-se', () => {
  assert.match(cssCamada, /overflow:auto/, 'a camada #cwDoc rola');
  assert.ok(classesTopo.includes('u-t-0'), 'o cabeçalho prende-se no topo da camada');
});

test('a camada que rola não tem enchimento em cima do cabeçalho preso', () => {
  const pad = (cssCamada.match(/(?:^|;)padding:([^;]+)/) || [])[1] || '';
  const cima = (cssCamada.match(/(?:^|;)padding-top:([^;]+)/) || [])[1] || pad.trim().split(/\s+(?![^(]*\))/)[0];
  assert.match(cima || '0', /^0(px)?$/, 'o enchimento de cima da camada (' + cima + ') deixa o texto à vista por cima do cabeçalho');
});

test('o cabeçalho leva o espaço da barra de estado, com o fundo dele', () => {
  assert.ok(classesTopo.includes('cw-doc-topo'), 'o cabeçalho tem a classe cw-doc-topo');
  assert.ok(classesTopo.includes('u-bg-v-bg'), 'o cabeçalho tem fundo, que tapa o texto que rola por baixo');
  const regra = (folha.match(/\.cw-doc-topo\{([^}]*)\}/) || [])[1] || '';
  assert.match(regra, /padding:calc\(var\(--inset-top[^)]*\)\s*\+\s*\d+px\)/, 'o enchimento de cima do cabeçalho conta o --inset-top');
});
