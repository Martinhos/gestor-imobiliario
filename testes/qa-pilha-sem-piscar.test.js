// As janelas empilhadas da pílula fora da app (o back office, a montra e os
// guias: worker/src/equipa-qa.js) não piscam (KAN-216, «Está bom, mas vê-se
// flickering»). O piscar era o véu: ao abrir uma janela por cima, a de baixo
// passava logo a meio véu e o da de cima nascia do zero, e o ecrã clareava
// de uma vez antes de voltar a escurecer; e ao fechar, a folha sumia num
// frame. Prova que a janela de baixo fica com o véu inteiro e é a de cima
// que acrescenta o resto (--veu-pilha, o mesmo escuro final de antes, em
// claro e em escuro); que abrir por cima e voltar atrás não reescrevem o
// HTML da janela de baixo; que a janela que fecha sai pela animação
// (qaSaida), a partir do estilo de agora, e só depois deixa o DOM; e que com
// «menos movimento» sai logo.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import { CAMADA_QA, CAMADA_DAS_PAGINAS, CSS_QA_EQUIPA, CSS_QA_PAGINAS } from '../worker/src/equipa-qa.js';

/* O alfa de uma cor rgba() escrita no CSS.
   Recebe: c — o texto da cor. Devolve: o alfa (número). */
const alfa = (c) => Number(/rgba\([^)]*,\s*([\d.]+)\)/.exec(c)[1]);

/* O valor de um token num bloco de CSS.
   Recebe: css; bloco — a expressão que apanha o bloco; nome — o token.
   Devolve: o valor (texto). */
function token(css, bloco, nome) {
  const b = bloco.exec(css);
  assert.ok(b, 'falta o bloco ' + bloco);
  const m = new RegExp(nome + ':([^;}]+)').exec(b[0]);
  assert.ok(m, 'falta o ' + nome + ' em ' + b[0].slice(0, 60));
  return m[1];
}

/* O escuro de véus por cima uns dos outros: 1 − Π(1 − alfa).
   Recebe: alfas. Devolve: o escuro (0 a 1). */
const escuro = (...alfas) => 1 - alfas.reduce((k, a) => k * (1 - a), 1);

describe('o véu das janelas empilhadas (CSS)', () => {
  test('a janela de baixo não muda de véu; a de cima acrescenta o --veu-pilha', () => {
    assert.doesNotMatch(CSS_QA_EQUIPA, /\.under \.bg\{background/, 'a de baixo já não passa a meio véu quando outra abre');
    assert.match(CSS_QA_EQUIPA, /\.qa-camada\.empilhada \.bg\{background:var\(--veu-pilha\)\}/);
  });

  test('o escuro final da pilha é o de antes, em claro e em escuro, nos dois sítios', () => {
    const casos = [
      [CSS_QA_PAGINAS, /\.qa-pilula,\.qa-sonda,\.qa-camada,\.qa-aviso\{[^}]*\}/, /@media\(prefers-color-scheme:dark\)\{\.qa-pilula,\.qa-sonda,\.qa-camada,\.qa-aviso\{[^}]*\}/],
    ];
    for (const [css, claro, escuroB] of casos) {
      for (const bloco of [claro, escuroB]) {
        const veu = alfa(token(css, bloco, '--veu')), pilha = alfa(token(css, bloco, '--veu-pilha'));
        // antes: a de baixo a .3 e a de cima com o --veu inteiro
        assert.ok(Math.abs(escuro(veu, pilha) - escuro(0.3, veu)) < 1e-9, 'o mesmo escuro final');
        assert.ok(veu < escuro(veu, pilha), 'só sobe ao abrir por cima');
      }
    }
    // no back office o --veu vem do CSS da equipa; o --veu-pilha está no :root da camada
    assert.equal(alfa(token(CSS_QA_EQUIPA, /^[\s\S]*?:root\{[^}]*\}/, '--veu-pilha')), 0.3);
    assert.equal(alfa(token(CSS_QA_EQUIPA, /@media\(prefers-color-scheme:dark\)\{:root\{[^}]*\}/, '--veu-pilha')), 0.3);
  });

  test('a janela que sai não se toca e a entrada dela pára; com menos movimento nada entra a mexer', () => {
    assert.match(CSS_QA_EQUIPA, /\.qa-camada\.sai\{pointer-events:none\}/);
    assert.match(CSS_QA_EQUIPA, /\.qa-camada\.sai \.bg,\.qa-camada\.sai \.sheet\{animation:none\}/);
    assert.match(CSS_QA_EQUIPA, /@media\(prefers-reduced-motion:reduce\)\{\.qa-camada \.bg,\.qa-camada \.sheet,/);
  });
});

/* Uma janela de faz-de-conta: conta as vezes que o HTML dela (e o do corpo)
   é escrito, e regista as animações pedidas (element.animate).
   Recebe: reg — {animacoes: []}.
   Devolve: o elemento. */
function janela(reg) {
  const classes = new Set(), attrs = {};
  const no = (nome, extra) => Object.assign({
    nome, attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
  }, extra);
  const anima = (nome) => function (quadros, o) {
    const a = { nome, quadros, o, onfinish: null, oncancel: null };
    reg.animacoes.push(a);
    return a;
  };
  const corpo = no('body', { escritas: 0, _h: '', set innerHTML(h) { this.escritas++; this._h = h; }, get innerHTML() { return this._h; } });
  const cab = no('head', { querySelector: () => null, insertAdjacentHTML() {} });
  const filhos = {
    '.head': cab, '.head h2': { textContent: '' }, '.body': corpo, '.foot': { innerHTML: '' },
    '.sheet': no('sheet', { focus() {}, animate: anima('sheet'), estilo: { opacity: '1', transform: 'matrix(1, 0, 0, 1, 0, 120)' } }),
    '.bg': no('bg', { animate: anima('bg'), estilo: { opacity: '0.6' } }),
  };
  const el = {
    escritas: 0, corpo, filhos,
    set innerHTML(h) { el.escritas++; },
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: (k) => attrs[k],
    parentNode: null,
    querySelector: (q) => filhos[q] || null,
  };
  return el;
}

/* Corre a camada num browser de faz-de-conta.
   Recebe: camadaTexto; menos — true para «menos movimento».
   Devolve: {t, abertas, reg, temporizadores}. */
function correr(camadaTexto, menos) {
  const abertas = [], reg = { animacoes: [] }, temporizadores = [];
  const document = {
    getElementById: (id) => (id === 'dados-qa' ? { textContent: JSON.stringify({ ambiente: 'dev', id: 'c1', nome: 'Ana' }) } : null),
    addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    createElement: () => janela(reg),
    body: { appendChild: (e) => { abertas.push(e); e.parentNode = { removeChild: (n) => { abertas.splice(abertas.indexOf(n), 1); n.parentNode = null; } }; }, style: { top: '' }, classList: { contains: () => false } },
    documentElement: { clientWidth: 384, classList: { add() {}, remove() {}, contains: () => false } },
    contains: () => false, activeElement: null, title: '',
  };
  const ctx = {
    document, console, JSON, Object, Array, String, Number, Math, Date, RegExp, Error, Promise, URL,
    setTimeout: (f, ms) => { temporizadores.push([f, ms]); return temporizadores.length; }, clearTimeout() {},
    location: { href: 'https://dev.x.pt/montra', hash: '' }, navigator: { userAgent: 'teste' },
    innerWidth: 384, innerHeight: 785, addEventListener() {}, scrollTo() {},
    matchMedia: (q) => ({ matches: /reduce/.test(q) ? !!menos : /max-width:520px/.test(q) }),
    getComputedStyle: (e) => Object.assign({ getPropertyValue: (n) => (n === '--medio' ? '.2s' : n === '--curva-sai' ? 'cubic-bezier(.4,0,1,1)' : '') }, e.estilo || {}),
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    fetch: async () => new Response('{}'),
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext('(function () {\nvar ic = function () { return ""; };\n' + camadaTexto +
    '\nvar QA_ACOES = {};\nwindow.t = { openModal: openModal, closeModal: closeModal, modalStack: function () { return modalStack; } };\n})();', ctx);
  return { t: ctx.t, abertas, reg, temporizadores };
}

for (const [nome, camadaTexto] of [['no back office', CAMADA_QA], ['nas páginas públicas', CAMADA_DAS_PAGINAS]]) {
  describe('a pilha sem piscar (' + nome + ')', () => {
    test('abrir por cima e voltar atrás não reescrevem o HTML da janela de baixo', () => {
      const { t } = correr(camadaTexto);
      const lista = t.openModal('Tickets', '<p>lista</p>', '');
      const antes = { el: lista.el.escritas, corpo: lista.el.corpo.escritas };
      t.openModal('Ticket de QA', '<p>ticket</p>', '');
      t.closeModal('voltar');
      assert.deepEqual({ el: lista.el.escritas, corpo: lista.el.corpo.escritas }, antes, 'a de baixo fica como estava');
      assert.equal(lista.el.corpo.innerHTML, '<p>lista</p>');
    });

    test('a janela que fecha sai pela animação, a partir de onde está, e só no fim deixa o DOM', () => {
      const { t, abertas, reg } = correr(camadaTexto);
      const lista = t.openModal('Tickets', '', '');
      const ticket = t.openModal('Ticket de QA', '', '');
      t.closeModal('voltar');
      assert.equal(t.modalStack().length, 1);
      assert.ok(abertas.includes(ticket.el), 'ainda no ecrã, a sair');
      assert.ok(ticket.el.classList.contains('sai') && !ticket.el.classList.contains('open'), 'troca o .open pelo .sai');
      const folha = reg.animacoes.find((a) => a.nome === 'sheet'), veu = reg.animacoes.find((a) => a.nome === 'bg');
      assert.deepEqual(JSON.parse(JSON.stringify(folha.quadros[0])), { opacity: '1', transform: 'matrix(1, 0, 0, 1, 0, 120)' }, 'parte do estilo de agora (a meio da entrada)');
      assert.equal(folha.quadros[1].transform, 'translateY(100%)', 'no telemóvel desce, como entrou');
      assert.deepEqual(JSON.parse(JSON.stringify(veu.quadros)), [{ opacity: '0.6' }, { opacity: 0 }], 'o véu apaga-se de onde está');
      assert.equal(folha.o.duration, 200);
      assert.equal(folha.o.easing, 'cubic-bezier(.4,0,1,1)');
      assert.ok(!lista.el.classList.contains('sai'), 'a de baixo fica');
      folha.onfinish();
      assert.deepEqual(abertas, [lista.el], 'no fim sai do DOM');
    });

    test('o X com a pilha: saem todas ao mesmo tempo', () => {
      const { t, abertas, reg } = correr(camadaTexto);
      const a = t.openModal('Tickets', '', ''), b = t.openModal('Ticket de QA', '', '');
      t.closeModal('x');
      assert.equal(t.modalStack().length, 0);
      assert.ok(a.el.classList.contains('sai') && b.el.classList.contains('sai'));
      assert.equal(reg.animacoes.filter((x) => x.nome === 'sheet').length, 2);
      reg.animacoes.filter((x) => x.nome === 'sheet').forEach((x) => x.onfinish());
      assert.deepEqual(abertas, []);
    });

    test('com menos movimento, fecha logo e nada se anima', () => {
      const { t, abertas, reg } = correr(camadaTexto, true);
      t.openModal('Tickets', '', ''); t.openModal('Ticket de QA', '', '');
      t.closeModal('voltar');
      assert.equal(abertas.length, 1);
      t.closeModal('x');
      assert.equal(abertas.length, 0);
      assert.equal(reg.animacoes.length, 0);
    });
  });
}
