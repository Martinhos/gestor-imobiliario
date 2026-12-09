// A janela de um ticket não pisca por cima de outra janela (KAN-245
// reaberto: «Continua. Se abrir os tickets por cima de outro modal, por
// exemplo a ficha de um imóvel, pisca muito»; o que se via era a janela de
// trás, ao abrir, ao rolar e ao deslizar o ticket). Não se reproduz no PC,
// nem com a GPU e pouca memória: a folha de cima, com os cantos redondos, não
// é opaca para o browser, e as de baixo (a ficha com as fotos, a lista) eram
// pintadas e guardadas na mesma; no Android, a folha que se mexia chegava ao
// ecrã com bocados por pintar, transparentes. Prova que as janelas que uma
// janela parada e opaca tapa por inteiro ficam .tapada (componentes.js:
// janelasTapadas) e que voltam no instante em que a de cima se mexe (a
// entrar, puxada pelo dedo, a voltar ao sítio, a fechar, a fechar todas);
// que só tapa quem cobre a caixa toda, com a folha opaca; que uma folha que
// muda de tamanho volta a marcar (o ResizeObserver); e que o CSS esconde só o
// conteúdo da folha tapada (o fundo, a sombra e o véu ficam) e dá ao corpo do
// ticket o fundo opaco do cartão.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { carregarTudo, repor } from './arnes.js';

const css = fs.readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const app = carregarTudo();
const correr = (codigo, a = app) => vm.runInContext(codigo, a.__ctx);

afterEach(() => repor(app));
// a pilha e o arrasto são let da app: o repor não os vê
afterEach(() => correr('modalStack.length=0;_folhaArr=null;'));

// o telemóvel do ticket: 384×832, as folhas de 93dvh assentam a 58 px do topo
const LARGO = 384, ALTO = 832, TOPO = 58;
const cheia = () => ({ left: 0, top: TOPO, right: LARGO, bottom: ALTO, width: LARGO, height: ALTO - TOPO });

/* Uma lista de classes como a do browser.
   Devolve: {add, remove, contains, toggle}. */
function classes() {
  const s = new Set();
  return {
    add: (...c) => c.forEach((x) => s.add(x)),
    remove: (...c) => c.forEach((x) => s.delete(x)),
    contains: (c) => s.has(c),
    toggle(c, f) { const q = f === undefined ? !s.has(c) : !!f; if (q) s.add(c); else s.delete(c); return q; },
  };
}

/* Uma janela de brincar, com a folha numa caixa e a cor de fundo que o
   getComputedStyle dá (o stub de cada teste lê-a da folha).
   Recebe: nome; caixa — o retângulo da folha; opcoes — {entrou, fundo, opacidade}.
   Devolve: {L, folha, ouvintes, tapada()}. */
function janela(nome, caixa, opcoes = {}) {
  const ouvintes = {};
  const folha = {
    nome, style: {}, caixa, classList: classes(),
    fundo: opcoes.fundo || 'rgb(20, 28, 44)', opacidade: opcoes.opacidade || '1',
    getBoundingClientRect() { return this.caixa; },
    addEventListener(t, f) { (ouvintes[t] = ouvintes[t] || []).push(f); },
    removeEventListener() {}, setPointerCapture() {},
  };
  const el = {
    nome, classList: classes(), style: {},
    querySelector: (s) => (s === '.sheet' ? folha : null), querySelectorAll: () => [],
    setAttribute() {}, removeAttribute() {}, getAttribute: () => null, remove() {}, focus() {},
  };
  return { L: { el, title: nome, entrou: opcoes.entrou !== false, tocado: false }, folha, ouvintes, tapada: () => el.classList.contains('tapada') };
}

/* O getComputedStyle do contexto passa a ler a cor e a opacidade da folha.
   Recebe: a — a app. Devolve: nada. */
function estilosDasFolhas(a = app) {
  a.getComputedStyle = (x) => ({ backgroundColor: x && x.fundo, opacity: x && x.opacidade, transform: 'none', getPropertyValue: () => '' });
}

/* Empilha as janelas pela ordem dada (a primeira em baixo).
   Recebe: js — as janelas; a — a app. Devolve: nada. */
function empilhar(js, a = app) {
  for (const j of js) a.modalStack.push(j.L);
}

describe('as janelas tapadas por cima da ficha (KAN-245 reaberto)', () => {
  test('ficha › lista › ticket, todas paradas e de 93dvh: a ficha e a lista não se pintam, o ticket sim', () => {
    estilosDasFolhas();
    const ficha = janela('ficha', cheia()), lista = janela('lista', cheia()), ticket = janela('ticket', cheia());
    empilhar([ficha, lista, ticket]);
    app.janelasTapadas();
    assert.equal(ficha.tapada(), true, 'a ficha está tapada pela lista e pelo ticket');
    assert.equal(lista.tapada(), true, 'a lista está tapada pelo ticket');
    assert.equal(ticket.tapada(), false, 'a de cima nunca fica tapada');
  });

  test('o ticket a entrar: a lista vê-se por trás dele, a ficha continua tapada pela lista parada; ao acabar de entrar, a lista tapa-se', () => {
    estilosDasFolhas();
    app.semMovimento = () => false;
    const ficha = janela('ficha', cheia()), lista = janela('lista', cheia()), ticket = janela('ticket', cheia(), { entrou: false });
    empilhar([ficha, lista]);
    app.janelasTapadas();
    empilhar([ticket]);
    app.esperarEntrada(ticket.L);
    app.janelasTapadas();
    assert.equal(lista.tapada(), false, 'a folha de cima ainda sobe: a lista tem de se ver');
    assert.equal(ficha.tapada(), true, 'a ficha está atrás da lista, que está parada');
    const fim = ticket.ouvintes.animationend || [];
    assert.ok(fim.length > 0, 'o esperarEntrada ouve o fim da entrada da folha');
    // o fim de uma animação de dentro da folha (um menu, uma miniatura) não conta
    fim.forEach((f) => f({ target: {}, animationName: 'popEntra' }));
    assert.equal(ticket.L.entrou, false);
    assert.equal(lista.tapada(), false);
    fim.forEach((f) => f({ target: ticket.folha, animationName: 'folhaSobe' }));
    assert.equal(ticket.L.entrou, true);
    assert.equal(lista.tapada(), true, 'parado o ticket, a lista tapa-se');
  });

  test('sem o animationend (separador escondido, entrada cortada), a rede do tempo dá a folha por entrada', async () => {
    estilosDasFolhas();
    app.semMovimento = () => false;
    const lista = janela('lista', cheia()), ticket = janela('ticket', cheia(), { entrou: false });
    empilhar([lista, ticket]);
    app.esperarEntrada(ticket.L);
    app.janelasTapadas();
    assert.equal(lista.tapada(), false);
    await new Promise((r) => setTimeout(r, 340 + 120 + 30));
    assert.equal(ticket.L.entrou, true);
    assert.equal(lista.tapada(), true);
  });

  test('sem movimento a janela já entrou, e tapa logo', () => {
    estilosDasFolhas();
    app.semMovimento = () => true;
    const lista = janela('lista', cheia()), ticket = janela('ticket', cheia(), { entrou: false });
    empilhar([lista, ticket]);
    app.esperarEntrada(ticket.L);
    app.janelasTapadas();
    assert.equal(ticket.L.entrou, true);
    assert.equal(lista.tapada(), true);
  });

  test('puxar a folha de cima mostra a de baixo no mesmo instante; de volta ao sítio, tapa-se outra vez', () => {
    estilosDasFolhas();
    const ficha = janela('ficha', cheia()), lista = janela('lista', cheia()), ticket = janela('ticket', cheia());
    empilhar([ficha, lista, ticket]);
    app.janelasTapadas();
    assert.equal(lista.tapada(), true);
    // o dedo pousa no cabeçalho do ticket e desce (folhaPousar → folhaArrastoMove)
    const a = { id: 1, L: ticket.L, el: ticket.L.el, s: ticket.folha, bg: null, zona: 'cab', x0: 100, y0: 100, base: 0, dy: 0, desl: 0, vy: 0,
      ya: 100, ta: 1, ativo: false, mexe: true, h: 1 };
    app._folhaArr = a;
    app.folhaArrastoMove({ pointerId: 1, clientX: 100, clientY: 104, timeStamp: 10 });
    assert.equal(lista.tapada(), true, 'antes dos 10 px de decidir a folha ainda não se mexeu');
    app.folhaArrastoMove({ pointerId: 1, clientX: 100, clientY: 180, timeStamp: 20 });
    assert.equal(a.ativo, true, 'o gesto é da folha');
    assert.equal(lista.tapada(), false, 'a folha mexe-se: a lista vê-se');
    assert.equal(ficha.tapada(), true, 'a ficha continua atrás da lista, que está parada');
    assert.match(String(ticket.folha.style.transform), /translateY\(/);
    // um pointercancel nunca fecha: a folha volta ao sítio (folhaVoltaAoSitio)
    app.folhaArrastoFim({ pointerId: 1, type: 'pointercancel', clientY: 180, timeStamp: 30 });
    assert.equal(String(ticket.folha.style.transform), '');
    assert.equal(lista.tapada(), true, 'no sítio, a lista tapa-se outra vez');
  });

  test('a folha a voltar ao sítio, pela animação: a de baixo só se tapa no fim', () => {
    estilosDasFolhas();
    const lista = janela('lista', cheia()), ticket = janela('ticket', cheia());
    empilhar([lista, ticket]);
    let acabou = null;
    ticket.folha.animate = () => { const an = { cancel() {}, set onfinish(f) { acabou = f; } }; return an; };
    app.folhaVoltaAoSitio({ L: ticket.L, el: ticket.L.el, s: ticket.folha, bg: null, desl: 120, mexe: true, h: 774 });
    assert.equal(lista.tapada(), false, 'a folha ainda desce para o sítio');
    assert.equal(typeof acabou, 'function');
    acabou();
    assert.equal(lista.tapada(), true, 'acabou de voltar: a lista tapa-se');
  });

  test('fechar o ticket: a lista volta já; a ficha continua tapada pela lista; o X da pilha destapa todas as que descem', () => {
    estilosDasFolhas();
    app.semMovimento = () => false;
    const ficha = janela('ficha', cheia()), lista = janela('lista', cheia()), ticket = janela('ticket', cheia());
    empilhar([ficha, lista, ticket]);
    app.janelasTapadas();
    assert.equal(lista.tapada(), true);
    app.closeModal();
    assert.equal(app.modalStack.length, 2);
    assert.equal(lista.tapada(), false, 'a lista é a de cima: vê-se no instante em que o ticket começa a descer');
    assert.equal(ficha.tapada(), true, 'a ficha continua atrás da lista');
    assert.equal(ticket.L.el.classList.contains('sai'), true, 'o ticket sai pela saída desenhada');
    app.closeModal('x');   // duas janelas: o X fecha todas (fecharTodas)
    assert.equal(app.modalStack.length, 0);
    assert.equal(ficha.tapada(), false, 'as que descem juntas veem-se todas');
    assert.equal(lista.tapada(), false);
  });

  test('só tapa a folha opaca e parada que cobre a caixa toda', () => {
    estilosDasFolhas();
    const casos = [
      ['mais baixa do que a de trás', janela('t', { left: 0, top: 400, right: LARGO, bottom: ALTO, width: LARGO, height: ALTO - 400 })],
      ['com o fundo translúcido', janela('t', cheia(), { fundo: 'rgba(20, 28, 44, 0.9)' })],
      ['transparente (o .pronto sem movimento)', janela('t', cheia(), { opacidade: '0.72' })],
      ['com o fundo transparente', janela('t', cheia(), { fundo: 'rgba(0, 0, 0, 0)' })],
    ];
    for (const [nome, cima] of casos) {
      correr('modalStack.length=0;');
      const baixo = janela('lista', cheia());
      empilhar([baixo, cima]);
      app.janelasTapadas();
      assert.equal(baixo.tapada(), false, 'a de cima ' + nome + ' não tapa');
    }
    // no computador as folhas estão ao meio: a de trás mais larga não está tapada
    correr('modalStack.length=0;');
    const larga = janela('larga', { left: 100, top: 100, right: 700, bottom: 700, width: 600, height: 600 });
    const estreita = janela('estreita', { left: 110, top: 50, right: 690, bottom: 750, width: 580, height: 700 });
    empilhar([larga, estreita]);
    app.janelasTapadas();
    assert.equal(larga.tapada(), false);
    // meio pixel de arredondamento não conta
    correr('modalStack.length=0;');
    const quase = janela('quase', { left: 0, top: TOPO - 0.4, right: LARGO, bottom: ALTO, width: LARGO, height: ALTO - TOPO + 0.4 });
    const cima = janela('cima', cheia());
    empilhar([quase, cima]);
    app.janelasTapadas();
    assert.equal(quase.tapada(), true);
  });

  test('a cor opaca, nas formas que o getComputedStyle dá', () => {
    assert.equal(app.corOpaca('rgb(255, 255, 255)'), true);
    assert.equal(app.corOpaca('rgba(20, 28, 44, 1)'), true);
    assert.equal(app.corOpaca('rgba(0, 0, 0, 0)'), false);
    assert.equal(app.corOpaca('transparent'), false);
    assert.equal(app.corOpaca(''), false);
    assert.equal(app.corOpaca('color(srgb 1 1 1 / 0.5)'), false);
    assert.equal(app.corOpaca('oklch(0.2 0.03 260 / 100%)'), true);
    assert.equal(app.corOpaca('oklch(0.2 0.03 260)'), true);
  });

  test('uma folha que muda de tamanho volta a marcar (ResizeObserver), e a que sai deixa de ser observada', () => {
    const observadores = [];
    const app2 = carregarTudo({
      antes(j) {
        j.ResizeObserver = class {
          constructor(f) { this.f = f; this.vistos = new Set(); observadores.push(this); }
          observe(x) { this.vistos.add(x); } unobserve(x) { this.vistos.delete(x); } disconnect() {}
        };
      },
    });
    estilosDasFolhas(app2);
    app2.semMovimento = () => true;
    const lista = janela('lista', cheia()), ticket = janela('ticket', { left: 0, top: 400, right: LARGO, bottom: ALTO, width: LARGO, height: ALTO - 400 });
    for (const j of [lista, ticket]) { app2.modalStack.push(j.L); app2.esperarEntrada(j.L); }
    const ro = observadores.find((o) => o.vistos.has(lista.folha));
    assert.ok(ro && ro.vistos.has(ticket.folha), 'cada folha que abre é observada');
    const vistos = ro.vistos, resposta = ro.f;
    assert.equal(typeof resposta, 'function');
    resposta([]);
    assert.equal(lista.tapada(), false, 'o ticket curto não tapa a lista');
    ticket.folha.caixa = cheia();   // chegaram os comentários: o ticket cresce até aos 93dvh
    resposta([]);
    assert.equal(lista.tapada(), true);
    ticket.folha.caixa = { left: 0, top: 500, right: LARGO, bottom: ALTO, width: LARGO, height: ALTO - 500 };   // o seguinte é curto
    resposta([]);
    assert.equal(lista.tapada(), false, 'o ticket encolheu: a lista vê-se no mesmo fotograma');
    vm.runInContext('closeModal()', app2.__ctx);
    assert.equal(vistos.has(ticket.folha), false, 'a que sai deixa de ser observada');
    vm.runInContext('modalStack.length=0;', app2.__ctx);
    repor(app2);
  });

  test('o CSS: a tapada não pinta o conteúdo da folha (o fundo, a sombra e o véu ficam); o corpo do ticket é opaco', () => {
    assert.match(css, /\n\.modal\.tapada \.sheet \*\{visibility:hidden!important\}/);
    assert.doesNotMatch(css, /\.modal\.tapada(\s*\{|\s+\.sheet\s*\{|\s+\.bg\s*\{|\s*>)/, 'a folha, a sombra e o véu da tapada continuam a pintar-se: o ecrã fica igual');
    const m = /\n\.qa-janela-ticket \.body\{([^}]*)\}/.exec(css);
    assert.ok(m, 'falta a regra do corpo do ticket');
    assert.match(m[1], /background-color:var\(--card\)/, 'onde o telemóvel não pintou, vê-se o cartão e não a janela de trás');
    assert.match(m[1], /background-attachment:local/, 'o fundo rola com o conteúdo: é a camada que rola que fica opaca');
  });
});
