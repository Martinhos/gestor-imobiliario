// O back office (/equipa) dentro da APK, como a app: a área segura chega
// pelas --inset-* que a APK escreve no <html> (window.__setInsets), porque
// lá dentro o env(safe-area-inset-*) vale 0 e o cabeçalho ficava debaixo da
// barra de estado (KAN-218). Corre as funções do guião servido pelo
// /equipa/guiao.js numa página de faz-de-conta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

import { CSS_EQUIPA } from '../worker/src/equipa-vista.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { CSS_KANBAN, GUIAO_KANBAN } from '../worker/src/equipa-kanban.js';
import { montarCssDoQa } from '../worker/src/equipa-qa.js';

const ESTILOS_DA_APP = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8');

/* O texto de uma função de topo de um guião (function nome(…) { … }), pelas chavetas.
   Recebe: fonte — o guião; nome — o nome da função.
   Devolve: o texto da função. */
function funcao(fonte, nome) {
  const i = fonte.indexOf('\nfunction ' + nome + '(');
  assert.ok(i > -1, 'o guião tem a função ' + nome);
  let n = 0, j = fonte.indexOf('{', i);
  for (; j < fonte.length; j++) {
    if (fonte[j] === '{') n++;
    else if (fonte[j] === '}' && --n === 0) break;
  }
  return fonte.slice(i + 1, j + 1);
}

/* Um <html> de faz-de-conta: o estilo em linha (setProperty/removeProperty).
   Devolve: {el, estilo} — o elemento e o objeto com as variáveis escritas. */
function htmlFalso() {
  const estilo = {};
  return {
    estilo,
    el: { style: { setProperty: (k, v) => { estilo[k] = v; }, removeProperty: (k) => { delete estilo[k]; } } },
  };
}

describe('a área segura da APK (KAN-218)', () => {
  test('o guião define o window.__setInsets cedo, e ele escreve as quatro --inset-* no <html>', () => {
    const def = GUIAO.indexOf('window.__setInsets = margensDaApk');
    assert.ok(def > -1, 'o guião dá à APK o window.__setInsets');
    assert.ok(def < GUIAO.indexOf('function arrancar('), 'definido ao correr o guião, antes do arranque e do onPageFinished');
    const h = htmlFalso();
    const ctx = vm.createContext({ document: { documentElement: h.el } });
    vm.runInContext(funcao(GUIAO, 'margensDaApk'), ctx);
    ctx.margensDaApk(37, 24, 0, 0);
    assert.deepEqual({ ...h.estilo }, { '--inset-top': '37px', '--inset-bottom': '24px', '--inset-left': '0px', '--inset-right': '0px' });
    ctx.margensDaApk(40.5, 0, 12, 8);
    assert.deepEqual({ ...h.estilo }, { '--inset-top': '40.5px', '--inset-bottom': '0px', '--inset-left': '12px', '--inset-right': '8px' });
    // um valor que não é margem tira a variável: volta o env() do :root
    ctx.margensDaApk(undefined, 'x', -3, null);
    assert.deepEqual({ ...h.estilo }, {});
  });

  test('o guião corre inteiro sem window (os testes das outras partes) e com ele regista a função', () => {
    const h = htmlFalso(), janela = {};
    const ctx = vm.createContext({ document: { documentElement: h.el }, window: janela });
    vm.runInContext(funcao(GUIAO, 'margensDaApk') + '\nif (typeof window !== \'undefined\' && window) window.__setInsets = margensDaApk;', ctx);
    janela.__setInsets(37, 24, 0, 0);
    assert.equal(h.estilo['--inset-top'], '37px');
    assert.match(GUIAO, /if \(typeof window !== 'undefined' && window\) window\.__setInsets = margensDaApk;/);
  });

  test('o :root do CSS_EQUIPA dá às --inset-* o env() por omissão (fora da APK fica como era)', () => {
    const root = /:root\{color-scheme:light dark;[\s\S]*?\}/.exec(CSS_EQUIPA)[0];
    for (const lado of ['top', 'bottom', 'left', 'right']) {
      assert.match(root, new RegExp('--inset-' + lado + ':env\\(safe-area-inset-' + lado + ',0px\\)'), lado);
    }
  });

  test('o cabeçalho, a gaveta, a barra de baixo, o fundo da gaveta e o aviso leem as --inset-*', () => {
    assert.match(CSS_EQUIPA, /\.eq-topo\{[^}]*padding:calc\(6px \+ var\(--inset-top\)\) calc\(16px \+ var\(--inset-right\)\) 6px calc\(6px \+ var\(--inset-left\)\)/);
    assert.match(CSS_EQUIPA, /\.eq-lado\{position:fixed;[^}]*padding:calc\(10px \+ var\(--inset-top\)\) 14px 0 calc\(14px \+ var\(--inset-left\)\)/);
    assert.match(CSS_EQUIPA, /:root\{--eq-barra:calc\(76px \+ var\(--inset-bottom\)\)\}/);
    assert.match(CSS_EQUIPA, /\.eq-fundo\{[^}]*calc\(16px \+ var\(--inset-bottom\)\)/);
    assert.match(CSS_EQUIPA, /\.eq-toast\{[^}]*bottom:calc\(20px \+ var\(--inset-bottom\)\)/);
    assert.match(CSS_KANBAN, /\.kb-p-cab\{padding:calc\(6px \+ var\(--inset-top\)\) 6px 6px 16px\}/, 'a cabeça do cartão aberto no telemóvel');
    assert.match(CSS_KANBAN, /\.kb-p-decidir\{[^}]*calc\(12px \+ var\(--inset-bottom\)\)/);
    assert.match(CSS_KANBAN, /\.kb-j-pe\{padding:12px 16px calc\(12px \+ var\(--inset-bottom\)\)/, 'o pé da folha do kanban');
  });

  test('nenhum env(safe-area-inset-*) sobra no back office fora da definição das --inset-*', () => {
    const semDefinicoes = (t) => t.replace(/--inset-(top|bottom|left|right):env\(safe-area-inset-\1,0px\)/g, '');
    const fontes = {
      CSS_EQUIPA, CSS_KANBAN, GUIAO, GUIAO_KANBAN,
      '/equipa/qa.css': montarCssDoQa(ESTILOS_DA_APP, 'equipa'),
    };
    for (const [nome, t] of Object.entries(fontes)) {
      assert.doesNotMatch(semDefinicoes(t), /env\(safe-area-inset-(top|bottom|left|right)/, nome);
    }
    // e a camada da pílula não as volta a definir por cima do CSS_EQUIPA
    assert.doesNotMatch(montarCssDoQa(ESTILOS_DA_APP, 'equipa'), /--inset-(top|bottom|left|right):/);
  });
});
