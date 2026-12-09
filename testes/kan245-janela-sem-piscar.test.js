// A janela de um ticket da pílula não pisca quando se mexe (KAN-245: «Na
// app, os modais dos tickets fazem muito flicker. Quando estou a ver um
// ticket específico, quando o mexo, pisca muito»). Medido a 384×832 com o
// dedo: cada passagem de ticket deitava fora o que a janela sabia dele, o
// vizinho do deslize entrava com «A carregar» e, depois de assentar, o corpo
// crescia aos saltos (949 px, 1413 com a captura, 2368 com os comentários),
// também ao voltar a um ticket já visto; e o vizinho era refeito a cada
// passagem do dedo pelo zero. Prova que a guarda da janela
// (cloud/qa.js:qaGuardaNova) faz voltar a um ticket já visto inteiro, sem
// pedir a captura outra vez; que os tickets ao lado se adiantam e o
// vizinho entra com o que fica (qaAdiantarVizinhos, qaHtmlTicket); que a
// mesma conversa vinda do servidor não reescreve a caixa (qaPorHtml); que o
// dedo a ir e vir não refaz os vizinhos (qaPintarVizinho); que a lista e os
// tickets partilham a guarda; e que fechar as janelas liberta os object URLs.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { carregarTudo, repor } from './arnes.js';

const app = carregarTudo();
afterEach(() => repor(app));
afterEach(() => {
  vm.runInContext('qaLista={tickets:null,falhou:false,aPedir:null,colunas:null};qaAbertos=null;qaCamadaLista=null;qaCamadaTicket=null;qaOcupado={};' +
    'qaDobrasAqui={};qaGesto=null;localStorage.clear();modalStack.length=0;CW.ambiente="producao";CW.user=null;', app.__ctx);
});

const COLUNAS = [
  { id: 'a-fazer', nome: 'A fazer', fim: false }, { id: 'auto-tests', nome: 'Auto Tests', fim: false },
  { id: 'human-tests', nome: 'Human Tests', fim: false }, { id: 'staging', nome: 'Staging', fim: true },
  { id: 'adiado', nome: 'Adiado', fim: true }, { id: 'concluido', nome: 'Produção', fim: true },
];
// um ticket de QA com captura
const T = (id) => ({ id, body: 'Texto do ticket ' + id, titulo: '', ticket: true, prioridade: 3, severity: 'incomoda', context: {}, imagem: true,
  status: 'a-fazer', cartao: 'KAN-' + id, resolution: null, resolved_at: null, created_at: 1, updated_at: 1, autor: { id: 'u2', nome: 'Rui Lopes', email: 'rui@rendorium.test' } });
const IDS = ['1', '2', '3'];

/* Deixa correr as promessas e os temporizadores de zero.
   Devolve: Promise. */
async function deixarCorrer() {
  for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0));
}

/* Uma caixa de uma janela de brincar: conta as vezes que o innerHTML é
   escrito, guarda os atributos e, no corpo, dá o .qa-ver e aceita filhos.
   Devolve: a caixa. */
function caixaFalsa() {
  const attrs = {};
  let html = '';
  const c = {
    escritas: 0, style: {}, value: '', textContent: '', scrollTop: 0, clientWidth: 344, clientHeight: 600, filhos: [],
    get innerHTML() { return html; }, set innerHTML(v) { html = v; c.escritas++; },
    classList: { add() {}, remove() {}, contains: () => false },
    getAttribute: (k) => (k in attrs ? attrs[k] : null), setAttribute: (k, v) => { attrs[k] = String(v); }, removeAttribute: (k) => { delete attrs[k]; },
    querySelector: (s) => (s === '.qa-ver' ? c.ver : null), querySelectorAll: () => [],
    appendChild(x) { x.parentNode = c; c.filhos.push(x); return x; },
    removeChild(x) { c.filhos = c.filhos.filter((y) => y !== x); x.parentNode = null; return x; },
    addEventListener() {}, setPointerCapture() {}, contains: () => true,
  };
  // sem animate: as setas trocam de uma vez (o teste do deslize dá-lho)
  c.ver = { style: {}, offsetLeft: 20, offsetWidth: 344 };
  return c;
}

/* As janelas abrem numa pilha com caixas de brincar (uma por seletor), e o
   closeModal corre o aoFechar, como o da app.
   Devolve: o array das camadas abertas. */
function janelas() {
  const abertas = [];
  app.openModal = (titulo, corpo) => {
    const caixas = {};
    const el = { classList: { add() {}, remove() {}, contains: () => false }, addEventListener() {},
      querySelector: (s) => (caixas[s] = caixas[s] || caixaFalsa()), querySelectorAll: () => [] };
    el.querySelector('.body').innerHTML = corpo;
    const L = { el, caixas, title: titulo };
    app.modalStack.push(L); abertas.push(L);
    return L;
  };
  app.closeModal = () => { const L = app.modalStack.pop(); if (L && typeof L.aoFechar === 'function') L.aoFechar(''); };
  app.render = () => {};
  app.toast = () => {};
  return abertas;
}

/* A API, o fetch e os object URLs de brincar: cada ticket com uma conversa
   e uma imagem anexa; a captura e os anexos vêm pelo fetch.
   Devolve: {pedidos, fetches, feitos, soltos}. */
function servidor() {
  const pedidos = [], fetches = [], feitos = [], soltos = [];
  app.api = (m, p) => {
    pedidos.push(m + ' ' + p);
    if (p === '/api/qa') return Promise.resolve({ colunas: COLUNAS, tickets: IDS.map(T) });
    const c = /^\/api\/qa\/([^/]+)\/comentarios$/.exec(p);
    if (c) {
      return Promise.resolve({ comentarios: [{ id: 'c' + c[1], autor: { id: 'u2', nome: 'Rui' }, texto: 'Conversa do ' + c[1], created_at: 5 }],
        anexos: [{ id: 'x' + c[1], nome: 'ecra-' + c[1] + '.png', tipo: 'image/png', tamanho: 2048, imagem: true }] });
    }
    return Promise.resolve({ ok: true });
  };
  app.fetch = (url) => { fetches.push(url); return Promise.resolve({ ok: true, status: 200, blob: () => Promise.resolve({ etiqueta: url }) }); };
  app.URL = { createObjectURL: (b) => { const u = 'blob:' + b.etiqueta; feitos.push(u); return u; }, revokeObjectURL: (u) => soltos.push(u) };
  return { pedidos, fetches, feitos, soltos };
}

/* Entra no dev, lê a lista e abre o ticket do meio da ordem dela.
   Devolve: {L, nav, meio}. */
async function abrirOMeio(abertas) {
  app.CW.ambiente = 'percurso';
  app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
  await app.qaCarregar();
  const nav = Array.from(app.qaNavDaLista('1'));
  const meio = nav[1];
  app.qaAbrirTicket(meio);
  await deixarCorrer();
  return { L: abertas[abertas.length - 1], nav, meio };
}

const corpoDe = (L) => L.el.querySelector('.body').innerHTML;

describe('a janela de um ticket não pisca quando se mexe (KAN-245)', () => {
  test('voltar a um ticket já visto mostra-o logo inteiro (a conversa, a captura, as miniaturas), sem a roda e sem pedir a captura outra vez', async () => {
    const abertas = janelas();
    const s = servidor();
    const { L, meio } = await abrirOMeio(abertas);
    assert.match(corpoDe(L), /qa-coms-espera/, 'na primeira vez, ainda não se sabia');
    assert.equal(app.qaPassarTicket(1), true);
    await deixarCorrer();
    assert.equal(app.qaPassarTicket(-1), true);
    // no mesmo instante em que volta, sem esperar por nenhum pedido
    const h = corpoDe(L);
    assert.equal(L.qaId, meio);
    assert.doesNotMatch(h, /qa-coms-espera/, 'sem «A carregar os comentários»');
    assert.match(h, /Conversa do /, 'a conversa vem logo');
    assert.doesNotMatch(h, /qa-ver-img a-carregar/, 'a captura não volta à roda');
    assert.match(h, new RegExp('<div class="qa-ver-img"><img src="blob:/api/qa/' + meio + '/imagem"'), 'a captura vem logo, a mesma');
    assert.match(h, new RegExp('<span class="qa-anexo-mini" data-anx="x' + meio + '"><img src="blob:/api/qa/' + meio + '/anexos/x' + meio + '"'), 'e a miniatura');
    assert.ok(Array.isArray(L.qaComs), 'a janela já tem a conversa');
    assert.equal(s.fetches.filter((u) => u === '/api/qa/' + meio + '/imagem').length, 1, 'a captura pediu-se uma vez só');
  });

  test('os tickets ao lado adiantam-se: o vizinho do deslize entra com a conversa e a captura, como fica depois de assentar', async () => {
    const abertas = janelas();
    const s = servidor();
    const { L, nav } = await abrirOMeio(abertas);
    for (const v of [nav[0], nav[2]]) {
      assert.ok(s.pedidos.includes('GET /api/qa/' + v + '/comentarios'), 'a conversa do ' + v + ' pediu-se antes de se passar a ele');
      assert.ok(s.fetches.includes('/api/qa/' + v + '/imagem'), 'e a captura');
      const h = app.qaHtmlTicket(app.qaLista.tickets.find((t) => t.id === v), L.qaGuarda);
      assert.match(h, new RegExp('Conversa do ' + v), 'o vizinho traz a conversa');
      assert.doesNotMatch(h, /qa-coms-espera|qa-ver-img a-carregar|qa-anexo-mini a-carregar/, 'e nada à espera');
    }
    // e passar a ele não pede a captura outra vez
    assert.equal(app.qaPassarTicket(1), true);
    await deixarCorrer();
    assert.equal(s.fetches.filter((u) => u === '/api/qa/' + nav[2] + '/imagem').length, 1);
  });

  test('a mesma conversa vinda outra vez do servidor não reescreve a caixa nem os anexos', async () => {
    const abertas = janelas();
    servidor();
    const { L } = await abrirOMeio(abertas);
    const lista = L.el.querySelector('.qa-coms-lista'), anx = L.el.querySelector('.qa-anx-item');
    const antes = [lista.escritas, anx.escritas];
    assert.equal(await app.qaCarregarComentarios(L), true);
    assert.deepEqual([lista.escritas, anx.escritas], antes, 'nada se escreveu');
    // uma conversa que mudou escreve-se
    L.qaComs = L.qaComs.concat([{ id: 'novo', autor: { nome: 'Ana' }, texto: 'Outra', created_at: 9 }]);
    app.qaPintarComentarios(L);
    assert.equal(lista.escritas, antes[0] + 1);
  });

  test('o dedo a ir e vir à volta do zero não refaz os vizinhos: um por lado, pintados uma vez', async () => {
    const abertas = janelas();
    servidor();
    const { L } = await abrirOMeio(abertas);
    const feitos = [];
    const doc = app.document, criar = doc.createElement;
    doc.createElement = () => {
      const attrs = {};
      const v = { style: {}, innerHTML: '', parentNode: null, getAttribute: (k) => (k in attrs ? attrs[k] : null), setAttribute: (k, x) => { attrs[k] = String(x); },
        animate: () => ({ cancel() {}, onfinish: null }) };
      feitos.push(v);
      return v;
    };
    try {
      const corpo = L.el.querySelector('.body');
      corpo.ver.animate = () => ({ cancel() {}, onfinish: null });
      const alvo = { closest: () => null, parentElement: corpo };
      const p = (x, o = {}) => Object.assign({ pointerId: 1, button: 0, isPrimary: true, pointerType: 'touch', clientX: x, clientY: 300, type: 'pointermove' }, o);
      app.qaDeslizePousar(Object.assign(p(200, { type: 'pointerdown' }), { currentTarget: corpo, target: alvo }));
      for (const x of [185, 215, 180, 220, 175, 225, 195]) app.qaDeslizeMove(p(x));
      assert.equal(feitos.length, 2, 'dois vizinhos, um de cada lado (vieram ' + feitos.length + ')');
      assert.equal(corpo.filhos.length, 2, 'os dois no corpo, o de trás estacionado fora da vista');
      app.qaDeslizeFim(p(195, { type: 'pointercancel' }));
      await new Promise((r) => setTimeout(r, 400));
      assert.equal(corpo.filhos.length, 0, 'acabado o gesto, saem os dois');
    } finally { doc.createElement = criar; }
  });

  test('a lista e os tickets partilham a guarda: abrir outra vez da lista mostra logo; fechar as janelas todas liberta os object URLs', async () => {
    const abertas = janelas();
    const s = servidor();
    app.CW.ambiente = 'percurso';
    app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
    app.qaVerTickets();
    await deixarCorrer();
    const lista = abertas[0];
    app.qaAbrirTicket('2');
    await deixarCorrer();
    const L1 = abertas[1];
    assert.equal(L1.qaGuarda, lista.qaGuarda, 'a guarda é a da lista');
    app.closeModal();
    assert.equal(lista.qaGuarda.solta, false, 'com a lista aberta, a guarda fica');
    app.qaAbrirTicket('2');
    const L2 = abertas[2];
    assert.doesNotMatch(corpoDe(L2), /qa-coms-espera|qa-ver-img a-carregar/, 'aberto outra vez da lista, vem logo inteiro');
    await deixarCorrer();
    assert.equal(s.fetches.filter((u) => u === '/api/qa/2/imagem').length, 1, 'sem pedir a captura outra vez');
    app.closeModal();
    app.closeModal();
    assert.equal(lista.qaGuarda.solta, true, 'sem janelas do QA, a guarda larga-se');
    assert.deepEqual([...s.soltos].sort(), [...s.feitos].sort(), 'e liberta todos os object URLs que fez');
  });
});
