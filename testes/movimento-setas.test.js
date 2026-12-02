// A ficha de um movimento aberta de uma linha da lista dos Movimentos anda
// por ela (KAN-187), como a janela de um ticket de QA: no cabeçalho, as setas
// do anterior e do seguinte com «k de N», pela ordem das linhas que a lista
// mostrava quando a ficha abriu — com os filtros, a pesquisa e a ordem —,
// paradas nas pontas. Passar troca o movimento na mesma janela: o título, o
// corpo, o menu e o Editar passam a ser os dele. Um lote é uma linha. O que é
// apagado (ou deixa de passar no filtro) sai da ordem sem a partir; o que se
// via, apagado por baixo, dá o lugar ao seguinte. Aberta de outro sítio (um
// aviso, a Visão geral), a ficha não tem setas.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-09-06' });
afterEach(() => repor(app));

/* As setas que a ficha pôs no cabeçalho, lidas do HTML (fichaNavHtml): os
   botões com o lado, o rótulo e o desligado, e a posição. O fichaPintarNav
   acerta-as depois no próprio objeto, como no DOM.
   Recebe: html — o HTML inserido; cab — o cabeçalho falso.
   Devolve: o objeto das setas. */
function setasDe(html, cab) {
  const botoes = [...html.matchAll(/<button[^>]*data-nav="(-?1)"[^>]*aria-label="([^"]*)"([^>]*)>/g)].map((m) => ({
    d: Number(m[1]), rotulo: m[2], disabled: / disabled/.test(m[3]),
    getAttribute: (k) => (k === 'data-nav' ? m[1] : null),
  }));
  const pos = { textContent: (html.match(/ficha-nav-pos[^>]*>([^<]*)</) || [])[1] };
  return {
    html, botoes, pos,
    grupo: (html.match(/role="group" aria-label="([^"]*)"/) || [])[1],
    querySelectorAll: () => botoes,
    querySelector: (s) => (s === '.ficha-nav-pos' ? pos : null),
    remove() { cab.nav = null; },
  };
}

/* Uma janela falsa com o que a ficha lê e escreve: o título, o menu (o span
   antes do qual as setas entram), o corpo, o rodapé e as classes. */
function janelaFalsa() {
  const classes = new Set();
  const cl = () => ({ add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c), toggle() {} });
  const cab = { nav: null };
  const h2 = { textContent: '' };
  const menu = { innerHTML: '', insertAdjacentHTML(onde, html) { if (onde === 'beforebegin') cab.nav = setasDe(html, cab); } };
  cab.querySelector = (s) => (s === '.ficha-nav' ? cab.nav : s === '.head > span' || s === 'span' ? menu : null);
  const body = { innerHTML: '', scrollTop: 0, firstElementChild: null, classList: cl(), addEventListener() {}, querySelectorAll: () => [] };
  const foot = { innerHTML: '', classList: cl() };
  const sheet = { focus() {} };
  const el = {
    classes, classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    querySelector: (s) => ({ '.head': cab, '.head h2': h2, '.head span': menu, '.body': body, '.foot': foot, '.sheet': sheet })[s] || null,
    querySelectorAll: () => [], addEventListener() {}, contains: () => true,
  };
  return { el, cab, h2, menu, body, foot };
}

/* As janelas abrem falsas, empilhadas no modalStack da app, preenchidas pelo
   fillModal de verdade. Devolve o array das abertas. */
function janelas() {
  const abertas = [];
  app.openModal = (t, b, f, m) => {
    const J = janelaFalsa();
    const L = { el: J.el, title: t, onSave: null, tocado: false, J };
    app.fillModal(J.el, t, b, f, m);
    app.modalStack.push(L); abertas.push(L);
    return L;
  };
  app.closeModal = () => { const L = app.modalStack.pop(); if (L && L.aoFechar) L.aoFechar(''); };
  app.closeAllModals = () => { while (app.modalStack.length) app.closeModal(); };
  return abertas;
}

/* A base: dois imóveis, quatro despesas e uma receita em março, e um lote de
   «Todos os imóveis» (duas partes, uma linha). */
function semear() {
  limpar(app);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.properties.push(app.normProp({ id: 'p1', name: 'T2', ownerIds: ['ana'] }), app.normProp({ id: 'p2', name: 'T3', ownerIds: ['ana'] }));
  const tx = (id, kind, label, amount, date, pid) => app.db.transactions.push(app.normTx({ id, kind, label, amount, date, propertyId: pid, paidBy: 'ana' }));
  tx('A', 'expense', 'Água', 20, '2026-03-05', 'p1');
  tx('B', 'expense', 'Luz', 40, '2026-03-04', 'p1');
  tx('C', 'income', 'Renda', 700, '2026-03-03', 'p1');
  tx('D', 'expense', 'Condomínio', 55, '2026-03-02', 'p2');
  tx('E', 'expense', 'Gás', 30, '2026-03-01', 'p2');
  const L = { id: 'S', n: 2, total: 200, alvo: '*', modo: 'equal', partes: {} };
  for (const pid of ['p1', 'p2']) {
    const t = app.normTx({ id: 'S_' + pid, kind: 'expense', label: 'Seguro', amount: 100, date: '2026-02-20', propertyId: pid, paidBy: 'ana', lote: L });
    if (!t.lote) t.lote = L;
    app.db.transactions.push(t);
  }
  app.txFilter = ''; app.txProp = ''; app.txPaid = ''; app.txCat = ''; app.txSub = ''; app.txSearch = '';
  app.txDe = ''; app.txAte = ''; app.txSort = 'date'; app.txDir = 'desc'; app.txNoPayer = true; app.txEtiq = []; app.txCt = '';
  app.tab = 'transactions';
}

/* O clique numa linha da lista, como o browser o entrega ao txMarcarToque
   (na captura) e depois à ação da linha: txView('id').
   Recebe: id — o da linha.
   Devolve: a camada aberta (a de cima). */
function tocarNaLinha(id) {
  app.vTransactions();
  const linha = { getAttribute: (k) => (k === 'data-lp' ? 'tx:' + id : null) };
  app.txMarcarToque({ target: { closest: (s) => (/#txLista/.test(s) ? linha : null) } });
  app.txView(id);
  return app.modalStack[app.modalStack.length - 1];
}

const ordem = (L) => JSON.parse(JSON.stringify(L.ficha.nav.ids));
const setas = (L) => L.J.cab.nav;
const editar = (L) => (L.J.foot.innerHTML.match(/data-click="(editarMovimento\('[^']*'\))"/) || [])[1];

describe('a ficha do movimento anda pela lista filtrada (KAN-187)', () => {
  let abertas;
  beforeEach(() => { semear(); app.modalStack.length = 0; abertas = janelas(); });

  test('a ordem é a das linhas da lista, com o filtro, a pesquisa e a ordem de então', () => {
    let L = tocarNaLinha('B');
    assert.deepEqual(ordem(L), ['A', 'B', 'C', 'D', 'E', 'S_p1'], 'sem filtro: todas, da mais recente para a mais antiga');
    app.closeAllModals();
    app.txFilter = 'expense';
    L = tocarNaLinha('D');
    assert.deepEqual(ordem(L), ['A', 'B', 'D', 'E', 'S_p1'], 'só as despesas: a renda não entra');
    app.closeAllModals();
    app.txSort = 'amount'; app.txDir = 'asc';
    L = tocarNaLinha('D');
    assert.deepEqual(ordem(L), ['A', 'E', 'B', 'D', 'S_p1'], 'pelo valor, do menor para o maior');
    app.closeAllModals();
    app.txSort = 'date'; app.txDir = 'desc'; app.txFilter = ''; app.txSearch = 'luz';
    if (typeof app.onTxSearch === 'function') app.onTxSearch('luz');
    app.vTransactions();
    const n = app.txLista.length;
    L = tocarNaLinha(app.txLista[0].id);
    if (n < 2) assert.equal(setas(L), null, 'a pesquisa deixa uma linha só: sem setas');
    else assert.deepEqual(ordem(L), app.txLista.map((t) => t.id));
  });

  test('as setas: no cabeçalho, com os rótulos, «k de N», paradas nas pontas', () => {
    let L = tocarNaLinha('A');
    const s = setas(L);
    assert.ok(s, 'há setas');
    assert.equal(s.grupo, 'Percorrer os movimentos');
    assert.deepEqual(s.botoes.map((b) => b.rotulo), ['Movimento anterior', 'Movimento seguinte']);
    assert.equal(s.pos.textContent, '1 de 6');
    assert.deepEqual(s.botoes.map((b) => b.disabled), [true, false], 'no primeiro, a anterior desligada');
    assert.ok(L.el.classes.has('ficha-nav-janela'), 'a janela leva a marca do deslize');
    assert.equal(app.fichaPassar(-1), false, 'antes do primeiro não há nada');
    app.closeAllModals();
    L = tocarNaLinha('S_p1');
    assert.equal(setas(L).pos.textContent, '6 de 6');
    assert.deepEqual(setas(L).botoes.map((b) => b.disabled), [false, true], 'no último, a seguinte desligada');
    assert.equal(app.fichaPassar(1), false, 'depois do último não há nada');
    assert.equal(app.fichaVizinho(L, 1), null);
    assert.equal(app.fichaVizinho(L, -1), 'E');
  });

  test('passar troca o corpo, o título, o menu e o Editar, na mesma janela', () => {
    const L = tocarNaLinha('A');
    assert.equal(L.J.h2.textContent, 'Água');
    assert.equal(editar(L), "editarMovimento('A')");
    assert.match(L.J.body.innerHTML, /20,00/);
    assert.match(L.J.menu.innerHTML, /delTx\('A'\)/);
    assert.equal(app.fichaPassar(1), true);
    assert.equal(abertas.length, 1, 'nenhuma janela nova por cima');
    assert.equal(app.modalStack.length, 1);
    assert.equal(L.ficha.id, 'B');
    assert.equal(L.J.h2.textContent, 'Luz');
    assert.match(L.J.body.innerHTML, /40,00/);
    assert.doesNotMatch(L.J.body.innerHTML, /20,00/);
    assert.equal(editar(L), "editarMovimento('B')", 'o Editar segue o movimento à vista');
    assert.match(L.J.menu.innerHTML, /delTx\('B'\)/, 'o menu ⋯ também');
    assert.equal(setas(L).pos.textContent, '2 de 6');
    assert.deepEqual(setas(L).botoes.map((b) => b.disabled), [false, false]);
    app.fichaPassar(-1);
    assert.equal(L.J.h2.textContent, 'Água');
    assert.equal(setas(L).pos.textContent, '1 de 6');
    // o refrescar (o fim de cada render) repinta o que está à vista, e não o que abriu
    app.fichaPassar(1); app.fichaPassar(1);
    app.db.transactions.find((t) => t.id === 'C').label = 'Renda de março';
    app.refrescarFichas();
    assert.equal(L.J.h2.textContent, 'Renda de março');
  });

  test('← e → passam sem fita; não num campo', () => {
    const L = tocarNaLinha('B');
    const ev = (key, tagName) => ({ key, target: { tagName: tagName || 'DIV' }, preventDefault() { this.parou = true; } });
    assert.equal(app.fichaTecla(ev('ArrowLeft', 'INPUT')), false);
    const e = ev('ArrowRight');
    assert.equal(app.fichaTecla(e), true);
    assert.ok(e.parou);
    assert.equal(L.ficha.id, 'C');
    assert.equal(app.fichaTecla(ev('ArrowLeft')), true);
    assert.equal(L.ficha.id, 'B');
  });

  test('o deslize de lado: passado um quarto da largura vira; o vertical larga; o rato, um campo e o curto não passam', () => {
    const L = tocarNaLinha('B');
    const corpo = L.J.body, anima = [];
    corpo.clientWidth = 344; corpo.clientHeight = 500;
    corpo.appendChild = (v) => { corpo.viz = v; v.parentNode = { removeChild: () => { corpo.viz = null; } }; return v; };
    corpo.firstElementChild = { classList: { contains: () => false }, style: {}, offsetLeft: 20, offsetWidth: 304,
      animate: (k, o) => { const a = { k, o, cancel() {}, onfinish: null }; anima.push(a); return a; } };
    // o vizinho que entra colado: um nó com atributos que se leem e a WAAPI
    app.document.createElement = () => ({ style: {}, attrs: {}, innerHTML: '', className: '',
      setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
      animate: (k, o) => { const a = { k, o, cancel() {}, onfinish: null }; anima.push(a); return a; } });
    const alvo = { closest: () => null, parentElement: corpo };
    const ev = (type, x, y, extra) => Object.assign({ type, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y, currentTarget: corpo, target: alvo }, extra || {});
    const deslizar = (dx, dy, extra) => {
      app.fichaDeslizePousar(ev('pointerdown', 200, 300, extra));
      for (let i = 1; i <= 6; i++) app.fichaDeslizeMove(ev('pointermove', 200 + (dx * i) / 6, 300 + (dy * i) / 6, extra));
      app.fichaDeslizeFim(ev('pointerup', 200 + dx, 300 + dy, extra));
      app.fichaPararCorrida(L);
    };
    deslizar(-150, 4);
    assert.equal(L.ficha.id, 'C', 'para a esquerda: o seguinte');
    assert.ok(anima.length >= 2, 'a viagem largada correu pela WAAPI: o que se vê e o vizinho');
    assert.equal(corpo.viz, null, 'o vizinho saiu no fim');
    deslizar(150, -3);
    assert.equal(L.ficha.id, 'B', 'para a direita: o anterior');
    deslizar(-40, 0);
    assert.equal(L.ficha.id, 'B', 'curto e devagar: volta ao sítio');
    // um render (a sincronização) a meio do deslize não arranca o gesto ao dedo
    app.fichaDeslizePousar(ev('pointerdown', 200, 300));
    app.fichaDeslizeMove(ev('pointermove', 150, 301));
    app.fichaDeslizeMove(ev('pointermove', 100, 301));
    const corpoAntes = L.J.body.innerHTML;
    L.J.body.innerHTML = 'marca';
    app.refrescarFichas();
    assert.equal(L.J.body.innerHTML, 'marca', 'a ficha não se repinta por baixo do dedo');
    assert.ok(app._fichaGesto && app._fichaGesto.ativo, 'e o gesto continua');
    app.fichaDeslizeMove(ev('pointermove', 40, 301));
    app.fichaDeslizeFim(ev('pointerup', 40, 301));
    app.fichaPararCorrida(L);
    assert.equal(L.ficha.id, 'C', 'acaba onde o dedo o levou');
    assert.notEqual(L.J.body.innerHTML, 'marca', 'e pinta o movimento de agora');
    assert.ok(corpoAntes.length > 0);
    app.fichaPassar(-1); app.fichaPararCorrida(L);
    assert.equal(L.ficha.id, 'B');
    deslizar(-12, 120);
    assert.equal(L.ficha.id, 'B', 'na vertical é a rolagem (ou a folha)');
    assert.equal(app._fichaGesto, null, 'e o gesto largou-se');
    deslizar(-150, 0, { pointerType: 'mouse' });
    assert.equal(L.ficha.id, 'B', 'o rato não arrasta (seleciona texto)');
    deslizar(-150, 0, { target: { closest: () => ({}), parentElement: corpo } });
    assert.equal(L.ficha.id, 'B', 'de um campo, de um toque longo ou de um menu não começa');
    // sem movimento: não segue o dedo, e a troca é seca
    app.matchMedia = (q) => ({ matches: /reduce/.test(q), addEventListener() {}, addListener() {} });
    const antes = anima.length;
    deslizar(-150, 0);
    assert.equal(L.ficha.id, 'C', 'vira na mesma');
    assert.equal(anima.length, antes, 'sem animação nenhuma');
    assert.equal(corpo.firstElementChild.style.transform || '', '', 'e o que se vê nunca saiu do sítio');
  });

  test('sem lista não há setas: um aviso, a Visão geral, uma ligação', () => {
    app.vTransactions();
    let L = (app.txView('B'), app.modalStack[app.modalStack.length - 1]);
    assert.equal(L.ficha.nav, null, 'aberta sem tocar na linha');
    assert.equal(setas(L), null);
    assert.equal(app.fichaPassar(1), false);
    app.closeAllModals();
    // um toque numa linha que não é a do movimento que abre (o «Ver» de um aviso no mesmo clique)
    const linha = { getAttribute: () => 'tx:A' };
    app.txMarcarToque({ target: { closest: () => linha } });
    L = (app.txView('B'), app.modalStack[app.modalStack.length - 1]);
    assert.equal(L.ficha.nav, null);
    app.closeAllModals();
    // fora dos Movimentos (a Visão geral)
    app.vTransactions();
    app.tab = 'dashboard';
    app.txMarcarToque({ target: { closest: () => ({ getAttribute: () => 'tx:B' }) } });
    L = (app.txView('B'), app.modalStack[app.modalStack.length - 1]);
    assert.equal(L.ficha.nav, null);
    // e o toque fora de uma linha não marca nada
    assert.equal(app.txMarcarToque({ target: { closest: () => null } }), '');
  });

  test('um lote é uma linha: uma posição só, e passar mostra o lote inteiro', () => {
    const L = tocarNaLinha('E');
    assert.equal(ordem(L).filter((id) => id.startsWith('S_')).length, 1, 'as duas partes contam uma');
    assert.equal(setas(L).pos.textContent, '5 de 6');
    app.fichaPassar(1);
    assert.equal(L.ficha.id, 'S_p1');
    assert.equal(L.J.h2.textContent, 'Seguro');
    assert.match(L.J.body.innerHTML, /Divisão entre imóveis/);
    assert.match(L.J.body.innerHTML, /200,00/, 'o montante do lote, e não o da parte');
  });

  test('apagar um a meio: sai da ordem sem a partir; o que se via dá o lugar ao seguinte', () => {
    const L = tocarNaLinha('B');
    assert.equal(setas(L).pos.textContent, '2 de 6');
    // outro aparelho apaga o C: o render refaz a lista e repinta a ficha
    app.db.transactions = app.db.transactions.filter((t) => t.id !== 'C');
    app.vTransactions(); app.refrescarFichas();
    assert.deepEqual(ordem(L), ['A', 'B', 'D', 'E', 'S_p1']);
    assert.equal(setas(L).pos.textContent, '2 de 5');
    assert.equal(app.fichaPassar(1), true);
    assert.equal(L.ficha.id, 'D', 'salta o apagado');
    // o que se via é apagado por baixo: a ficha passa ao que ficou no lugar dele
    app.db.transactions = app.db.transactions.filter((t) => t.id !== 'D');
    app.vTransactions(); app.refrescarFichas();
    assert.equal(L.ficha.id, 'E');
    assert.equal(L.J.h2.textContent, 'Gás');
    assert.equal(setas(L).pos.textContent, '3 de 4');
    // um que deixa de passar no filtro (alterado por cima) também sai; o que está à vista fica
    app.txFilter = 'expense';
    app.db.transactions.find((t) => t.id === 'A').kind = 'income';
    app.vTransactions(); app.refrescarFichas();
    assert.deepEqual(ordem(L), ['B', 'E', 'S_p1']);
    app.db.transactions.find((t) => t.id === 'E').kind = 'income';
    app.vTransactions(); app.refrescarFichas();
    assert.deepEqual(ordem(L), ['B', 'E', 'S_p1'], 'o que está à vista não sai enquanto se vê');
    app.fichaPassar(1);
    assert.deepEqual(ordem(L), ['B', 'S_p1'], 'e sai logo que se passa');
    assert.equal(setas(L).pos.textContent, '2 de 2');
    // ficar só um: as setas saem
    app.db.transactions = app.db.transactions.filter((t) => t.id !== 'B');
    app.vTransactions(); app.refrescarFichas();
    assert.equal(setas(L), null);
  });
});

/* KAN-187-1: «a altura da janela muda com o conteúdo, e é fácil de clicar
   fora da janela por engano». Com setas, a janela tem a altura do máximo de
   cada caso, e não a do movimento à vista: o cabeçalho e as setas ficam
   parados ao passar. As regras lidas do estilos.css, sem os comentários. */
describe('a ficha com setas não muda de altura ao passar (KAN-187-1)', () => {
  const css = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const SEL = '.modal.ficha-nav-janela .sheet';
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  /* as declarações das regras com o seletor exato (as de fora e as de dentro
     de um @media), cada uma com o @media que a envolve ('' fora dele) */
  const regras = (sel) => [...css.matchAll(new RegExp('(@media[^{]*\\{)?' + esc(sel) + '\\{([^}]*)\\}', 'g'))]
    .map((m) => ({ media: (m[1] || '').trim(), decl: m[2] }));

  test('no computador, a janela centrada fica na altura máxima dela', () => {
    const r = regras(SEL).filter((x) => !x.media).map((x) => x.decl).join(';');
    assert.match(r, /height:min\(88vh,880px\);height:min\(88dvh,880px\)/, 'a altura do max-height da .sheet, com o vh antes para os browsers sem dvh');
  });

  test('no telemóvel, a folha de baixo fica nos 93 % do ecrã', () => {
    const r = regras(SEL).filter((x) => x.media === '@media(max-width:520px){').map((x) => x.decl).join(';');
    assert.match(r, /height:93vh;height:93dvh/);
  });

  test('o corpo estica, para o rodapé ficar em baixo; o max-height não sai', () => {
    assert.match(regras(SEL + ' .body').map((x) => x.decl).join(';'), /flex:1 1 auto/);
    assert.doesNotMatch(regras(SEL).map((x) => x.decl).join(';'), /max-height/, 'o max-height de cada caso (o teclado, o guia) continua a mandar');
  });
});
