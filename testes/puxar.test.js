// Puxar para atualizar (web/cloud/puxar.js, KAN-236): arrastar para baixo no
// topo de uma página lê o estado ao servidor e repinta-a ali mesmo, na APK
// (que não tem gesto nenhum), na app instalada e numa aba. Prova a lógica pura
// do gesto (puxElastico, puxEixo, puxPasso), o DOM fino por cima num documento
// de mentira (quando começa, quando se recusa, o que pede ao largar, a falha
// sem rede), o registo do módulo e o CSS do indicador.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { carregarTudo, NUVEM, TUDO } from './arnes.js';

// metade da árvore é CRLF: lê-se já normalizado
const ler = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const FONTE = ler('web/cloud/puxar.js');

/* Um elemento de mentira com o que o puxar.js usa: classes de verdade, o
   style com setProperty, filhos e o closest (o seletor que o alvo «tem»).
   Recebe: o (opcional) — {fecha: true para o closest achar, pai, cs: o
   getComputedStyle dele, scrollWidth, clientWidth, scrollHeight,
   clientHeight, scrollTop, rect}.
   Devolve: o elemento. */
function elemento(o = {}) {
  const cl = new Set();
  const el = {
    id: '', textContent: '', innerHTML: '', attrs: {}, filhos: [],
    style: { setProperty(k, v) { this[k] = v; } },
    classList: { add: (c) => cl.add(c), remove: (c) => cl.delete(c), contains: (c) => cl.has(c) },
    get className() { return [...cl].join(' '); },
    set className(v) { cl.clear(); String(v).split(/\s+/).filter(Boolean).forEach((c) => cl.add(c)); },
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(x) { this.filhos.push(x); return x; },
    querySelector: (s) => (s === '.pux-seta' ? el.seta : null),
    closest: () => (o.fecha ? el : null),
    parentElement: o.pai || null,
    scrollWidth: o.scrollWidth || 0, clientWidth: o.clientWidth || 0,
    scrollHeight: o.scrollHeight || 0, clientHeight: o.clientHeight || 0, scrollTop: o.scrollTop || 0,
    _cs: o.cs || { touchAction: 'auto', overflowX: 'visible', overflowY: 'visible' },
    getBoundingClientRect: () => o.rect || { top: 0, left: 0, width: 384, height: 60, bottom: 60, right: 384 },
  };
  el.seta = { style: {} };
  return el;
}

/* Um contexto de vm com o documento de mentira e o puxar.js carregado.
   Recebe: o (opcional) — {semToque, scrollY, user (null para sem sessão),
   falha (o pullNow deixa a ligação caída)}.
   Devolve: {ctx, ouvintes, doc, chamadas, corre(código)}. */
function montar(o = {}) {
  const ouvintes = {};
  const porId = new Map();
  const html = elemento(), body = elemento();
  const header = elemento({ rect: { top: 0, left: 0, width: 384, height: 66, bottom: 66, right: 384 } });
  const main = elemento({ rect: { top: 0, left: 0, width: 384, height: 900, bottom: 900, right: 384 } });
  const doc = {
    documentElement: html, body,
    createElement: () => elemento(),
    getElementById: (id) => porId.get(id) || null,
    querySelector: (s) => (s === 'header.top' ? header : s === 'main' ? main : s === '.modal.open' ? ctx.__janelaAberta || null : null),
    addEventListener(t, f, op) { (ouvintes[t] = ouvintes[t] || []).push({ f, op }); },
    removeEventListener(t, f) { ouvintes[t] = (ouvintes[t] || []).filter((x) => x.f !== f); },
  };
  body.appendChild = (x) => { if (x.id) porId.set(x.id, x); body.filhos.push(x); return x; };
  const chamadas = { pullNow: [], render: 0, versao: 0 };
  const janela = {
    document: doc, navigator: { maxTouchPoints: o.semToque ? 0 : 5 },
    scrollY: o.scrollY || 0, innerWidth: 384,
    addEventListener(t, f, op) { (ouvintes['w:' + t] = ouvintes['w:' + t] || []).push({ f, op }); },
    getComputedStyle: (el) => el._cs,
    setTimeout, clearTimeout, Promise, Math, String, Date,
  };
  if (!o.semToque) janela.ontouchstart = null;
  janela.window = janela;
  const ctx = vm.createContext(janela);
  vm.runInContext('var modalStack = []; var semLigacao = false;', ctx);
  ctx.CW = { user: o.user === null ? null : { id: 'u1' }, verificarVersao() { chamadas.versao++; return Promise.resolve(); } };
  ctx.pullNow = (f) => { chamadas.pullNow.push(f); if (o.falha) vm.runInContext('semLigacao = true', ctx); return Promise.resolve(); };
  ctx.render = () => { chamadas.render++; };
  vm.runInContext(FONTE, ctx, { filename: 'puxar.js' });
  // sem espera nos testes: a roda mínima e a volta passam já
  vm.runInContext('PUX.minimo = 0; PUX.volta = 0;', ctx);
  const corre = (c) => vm.runInContext(c, ctx);
  return { ctx, ouvintes, doc, chamadas, corre, html };
}

/* Dispara um acontecimento nos ouvintes do documento.
   Recebe: m — o montado; tipo; ev. Devolve: o ev. */
function disparar(m, tipo, ev) {
  for (const { f } of m.ouvintes[tipo] || []) f(ev);
  return ev;
}

/* Um toque: pousa em (x, y) no alvo, anda pelos passos e larga.
   Recebe: m; alvo; passos — [[dx, dy], …]; o (opcional) — {cancelavel}.
   Devolve: quantos touchmove foram cancelados (preventDefault). */
function toque(m, alvo, passos, o = {}) {
  let cancelados = 0;
  const p = (x, y) => ({ identifier: 7, clientX: x, clientY: y });
  disparar(m, 'touchstart', { touches: [p(190, 200)], target: alvo });
  for (const [dx, dy] of passos) {
    disparar(m, 'touchmove', { touches: [p(190 + dx, 200 + dy)], cancelable: o.cancelavel !== false, preventDefault() { cancelados++; } });
  }
  disparar(m, 'touchend', { type: 'touchend', touches: [], changedTouches: [p(0, 0)] });
  return cancelados;
}
// um arrasto direito para baixo, de 0 a `ate` px, em passos de 10
const descer = (ate) => Array.from({ length: Math.ceil(ate / 10) }, (_, i) => [0, Math.min(ate, (i + 1) * 10)]);
/* Espera que o gesto acabe (o indicador de volta a parado), com as promessas
   e os temporizadores pelo meio; até 3 s, para uma máquina carregada.
   Recebe: m — o montado.
   Devolve: uma Promise. */
async function assentar(m) {
  const ate = Date.now() + 3000;
  do { await new Promise((r) => setTimeout(r, 10)); } while (m.corre('puxS.fase') !== 'parado' && Date.now() < ate);
}

describe('a lógica pura do gesto', () => {
  const m = montar();
  const { puxElastico, puxEixo, puxPasso, PUX } = { puxElastico: m.corre('puxElastico'), puxEixo: m.corre('puxEixo'), puxPasso: m.corre('puxPasso'), PUX: m.corre('PUX') };

  test('a resistência: zero para trás, sempre a subir, nunca passa do máximo, e o limiar chega-se a uns 100px de dedo', () => {
    assert.equal(puxElastico(0), 0);
    assert.equal(puxElastico(-40), 0);
    let antes = 0;
    for (let d = 5; d <= 1000; d += 5) {
      const v = puxElastico(d);
      assert.ok(v > antes, 'sobe aos ' + d + 'px');
      assert.ok(v < PUX.max, 'abaixo do máximo aos ' + d + 'px');
      assert.ok(v <= d, 'nunca à frente do dedo aos ' + d + 'px');
      antes = v;
    }
    assert.ok(puxElastico(95) < PUX.limiar && puxElastico(110) >= PUX.limiar, 'o limiar fica entre 95 e 110px de dedo');
    assert.ok(puxElastico(60) < PUX.limiar, 'um puxão de 60px é curto');
  });

  test('o eixo decide-se aos 10px, e nunca é deste quando o carrossel dos separadores o toma', () => {
    assert.equal(puxEixo(3, 9), '');
    assert.equal(puxEixo(0, 10), '');
    assert.equal(puxEixo(0, 11), 'baixo');
    assert.equal(puxEixo(-11, 12), 'baixo');
    assert.equal(puxEixo(0, -11), 'outro', 'para cima é a rolagem');
    assert.equal(puxEixo(12, 4), 'outro', 'de lado é o carrossel ou a lista');
    assert.equal(puxEixo(10, 10), 'outro', 'na fronteira o carrossel já pegou');
    /* a regra do carrossel (navegacao.js:sepArrastoMove): vertical quando
       |dy|>10 e |dy|>=|dx|, e só então larga; de lado quando |dx|>=10. Em
       nenhum ponto este diz «baixo» (ou espera) com o carrossel a pegar. */
    for (let dx = -30; dx <= 30; dx++) {
      for (let dy = -30; dy <= 30; dy++) {
        const sepVertical = Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx);
        const sepPega = !sepVertical && Math.abs(dx) >= 10;
        const meu = puxEixo(dx, dy);
        if (sepPega) assert.equal(meu, 'outro', 'em (' + dx + ',' + dy + ') o carrossel pega e este larga');
        if (meu === 'baixo') assert.ok(sepVertical, 'em (' + dx + ',' + dy + ') o carrossel já largou');
      }
    }
  });

  test('o caminho inteiro: pousar, puxar, armar, largar, atualizar, voltar', () => {
    let s = { fase: 'parado', dist: 0, toque: false };
    s = puxPasso(s, { tipo: 'pousar', livre: true });
    assert.deepEqual([s.fase, s.toque], ['parado', true]);
    const igual = puxPasso(s, { tipo: 'mover', dx: 2, dy: 6, cancelavel: true });
    assert.equal(igual, s, 'aquém da folga nada muda (o mesmo objeto)');
    s = puxPasso(s, { tipo: 'mover', dx: 1, dy: 14, cancelavel: true });
    assert.equal(s.fase, 'a-puxar');
    assert.equal(s.dist, 0, 'arranca de zero, sem o salto da folga');
    s = puxPasso(s, { tipo: 'mover', dx: 0, dy: 14 + 60, cancelavel: true });
    assert.equal(s.fase, 'a-puxar');
    assert.ok(s.dist > 0 && s.dist < PUX.limiar);
    s = puxPasso(s, { tipo: 'mover', dx: 0, dy: 14 + 200, cancelavel: true });
    assert.equal(s.fase, 'armado');
    s = puxPasso(s, { tipo: 'mover', dx: 0, dy: 14 + 80, cancelavel: true });
    assert.equal(s.fase, 'a-puxar', 'voltar para cima desarma');
    s = puxPasso(s, { tipo: 'mover', dx: 0, dy: 14 + 400, cancelavel: true });
    assert.equal(s.fase, 'armado');
    assert.ok(s.dist < PUX.max);
    s = puxPasso(s, { tipo: 'largar' });
    assert.deepEqual([s.fase, s.dist], ['a-atualizar', PUX.pouso]);
    const a = s;
    assert.equal(puxPasso(a, { tipo: 'pousar', livre: true }), a, 'a atualizar, um dedo novo não começa outro');
    assert.equal(puxPasso(a, { tipo: 'mover', dx: 0, dy: 300 }), a);
    assert.equal(puxPasso(a, { tipo: 'largar' }), a);
    s = puxPasso(s, { tipo: 'acabou' });
    assert.deepEqual([s.fase, s.dist], ['a-voltar', 0]);
    s = puxPasso(s, { tipo: 'voltou' });
    assert.deepEqual([s.fase, s.toque], ['parado', false]);
  });

  test('um puxão curto volta sem atualizar', () => {
    let s = puxPasso({ fase: 'parado', dist: 0 }, { tipo: 'pousar', livre: true });
    for (const dy of [12, 30, 60]) s = puxPasso(s, { tipo: 'mover', dx: 0, dy, cancelavel: true });
    assert.equal(s.fase, 'a-puxar');
    s = puxPasso(s, { tipo: 'largar' });
    assert.equal(s.fase, 'a-voltar');
    assert.equal(puxPasso(s, { tipo: 'acabou' }), s, 'sem pedido, não há fim de pedido');
  });

  test('não começa: num sítio que não é livre, para cima, de lado, nem quando o browser já não deixa cancelar', () => {
    const p0 = { fase: 'parado', dist: 0 };
    const desce = (s) => [14, 120, 300].reduce((x, dy) => puxPasso(x, { tipo: 'mover', dx: 0, dy, cancelavel: true }), s);
    assert.equal(desce(puxPasso(p0, { tipo: 'pousar', livre: false })).fase, 'parado', 'não livre');
    let s = puxPasso(puxPasso(p0, { tipo: 'pousar', livre: true }), { tipo: 'mover', dx: 0, dy: -14, cancelavel: true });
    assert.equal(desce(s).fase, 'parado', 'começou para cima: é a rolagem até o dedo levantar');
    s = puxPasso(puxPasso(p0, { tipo: 'pousar', livre: true }), { tipo: 'mover', dx: 20, dy: 3, cancelavel: true });
    assert.equal(desce(s).fase, 'parado', 'começou de lado');
    s = puxPasso(puxPasso(p0, { tipo: 'pousar', livre: true }), { tipo: 'mover', dx: 0, dy: 20, cancelavel: false });
    assert.equal(desce(s).fase, 'parado', 'o browser já é dono da rolagem');
  });

  test('cancelar a meio (o browser tirou o dedo, abriu uma janela) volta sem atualizar', () => {
    let s = puxPasso({ fase: 'parado', dist: 0 }, { tipo: 'pousar', livre: true });
    s = puxPasso(s, { tipo: 'mover', dx: 0, dy: 14, cancelavel: true });
    s = puxPasso(s, { tipo: 'mover', dx: 0, dy: 400, cancelavel: true });
    assert.equal(s.fase, 'armado');
    s = puxPasso(s, { tipo: 'cancelar' });
    assert.equal(s.fase, 'a-voltar');
  });

  test('é pura: não muda o estado que recebe', () => {
    const s = Object.freeze({ fase: 'parado', dist: 0, toque: true });
    const n = puxPasso(s, { tipo: 'mover', dx: 0, dy: 30, cancelavel: true });
    assert.equal(n.fase, 'a-puxar');
    assert.deepEqual({ ...s }, { fase: 'parado', dist: 0, toque: true });
    assert.equal(puxPasso(s, { tipo: 'coisa' }), s, 'um acontecimento desconhecido não muda nada');
    assert.equal(puxPasso(undefined, { tipo: 'pousar', livre: true }).toque, true, 'sem estado é parado');
  });
});

describe('o DOM por cima', () => {
  test('liga-se só com toque: o gesto do browser sai e o touchmove não é passivo', () => {
    const m = montar();
    assert.ok(m.html.classList.contains('pux-ligado'));
    assert.equal(m.ouvintes.touchstart.length, 1);
    assert.equal(m.ouvintes.touchmove.length, 1);
    assert.equal(m.ouvintes.touchmove[0].op.passive, false);
    assert.equal(m.ouvintes.touchstart[0].op.passive, true);
    const sem = montar({ semToque: true });
    assert.ok(!sem.html.classList.contains('pux-ligado'));
    assert.equal((sem.ouvintes.touchstart || []).length, 0, 'com rato não há gesto');
  });

  test('o touchmove que cancela só fica pendurado com a página no topo', () => {
    const m = montar();
    assert.equal(m.ouvintes.touchmove.length, 1);
    m.ctx.scrollY = 300;
    disparar(m, 'w:scroll', {});
    assert.equal((m.ouvintes.touchmove || []).length, 0, 'rolada, o browser rola sem esperar');
    m.ctx.scrollY = 0;
    disparar(m, 'w:scroll', {});
    assert.equal(m.ouvintes.touchmove.length, 1);
  });

  test('puxar no topo cancela a rolagem, pede o estado (forçado), vê a versão, repinta e volta', async () => {
    const m = montar();
    const alvo = elemento({ pai: elemento() });
    const fases = [];
    m.ctx._fases = fases;
    m.corre('var _pp = puxPintar; puxPintar = function (s, a) { _fases.push(s.fase); return _pp(s, a); };');
    const cancelados = toque(m, alvo, descer(260));
    assert.ok(cancelados > 15, 'os touchmove do arrasto foram cancelados (' + cancelados + ')');
    assert.deepEqual(m.chamadas.pullNow, [true], 'um pullNow, forçado');
    assert.equal(m.chamadas.versao, 1, 'e a versão vê-se');
    await assentar(m);
    assert.equal(m.chamadas.render, 1, 'a página repinta-se onde está');
    assert.equal(m.corre('puxS.fase'), 'parado');
    assert.ok(fases.includes('a-puxar') && fases.includes('armado') && fases.includes('a-atualizar') && fases.includes('a-voltar'), fases.join(' > '));
    const ind = m.doc.getElementById('puxar');
    assert.ok(ind.classList.contains('pux-parado'));
    assert.equal(ind.style.opacity, '0');
    assert.equal(ind.style['--pux-topo'], '66px', 'nasce debaixo do cabeçalho');
    assert.equal(ind.style['--pux-x'], '192px', 'ao meio da página');
    assert.equal(m.doc.getElementById('puxarEstado').attrs.role, 'status');
  });

  test('a meio do puxão o indicador segue o dedo, e a seta roda com ele', () => {
    const m = montar();
    const alvo = elemento();
    const p = (y) => ({ identifier: 7, clientX: 190, clientY: y });
    disparar(m, 'touchstart', { touches: [p(200)], target: alvo });
    for (const y of [212, 240, 260]) disparar(m, 'touchmove', { touches: [p(y)], cancelable: true, preventDefault() {} });
    const ind = m.doc.getElementById('puxar');
    assert.ok(ind.classList.contains('pux-a-puxar'));
    const desce = Number(/,([\d.]+)px/.exec(ind.style.transform)[1]);
    assert.ok(desce > 0 && desce < 48, 'desceu ' + desce + 'px com 48px de dedo');
    assert.match(ind.seta.style.transform, /^rotate\(\d+deg\)$/);
    for (const y of [330, 420]) disparar(m, 'touchmove', { touches: [p(y)], cancelable: true, preventDefault() {} });
    assert.ok(ind.classList.contains('pux-armado'));
    assert.equal(ind.seta.style.transform, 'rotate(270deg)');
    assert.equal(ind.style.opacity, '1');
  });

  test('puxão curto: volta sem pedir nada', async () => {
    const m = montar();
    toque(m, elemento(), descer(60));
    await assentar(m);
    assert.deepEqual(m.chamadas.pullNow, []);
    assert.equal(m.chamadas.render, 0);
    assert.equal(m.corre('puxS.fase'), 'parado');
  });

  test('não começa a meio da página, com uma janela, com a gaveta, num campo, numa lista de lado nem numa que rola e não está no topo', async () => {
    const casos = {
      'a meio da página': (m) => { m.ctx.scrollY = 400; return elemento(); },
      'uma janela aberta': (m) => { m.corre('modalStack.push({})'); return elemento(); },
      'a janela no DOM': (m) => { m.ctx.__janelaAberta = elemento(); return elemento(); },
      'a gaveta aberta': (m) => { m.doc.body.classList.add('open'); return elemento(); },
      'a página trancada': (m) => { m.html.classList.add('noscroll'); return elemento(); },
      'o painel em edição': (m) => { m.ctx.CW.editMode = true; return elemento(); },
      'a app trancada': (m) => { m.ctx.CW.trancado = true; return elemento(); },
      'alguém a escrever noutro campo (o teclado aberto)': (m) => { m.ctx.aEscreverNumCampo = () => true; return elemento(); },
      'um campo': () => elemento({ fecha: true }),
      'uma lista que rola de lado': () => elemento({ pai: elemento({ scrollWidth: 900, clientWidth: 380, cs: { touchAction: 'auto', overflowX: 'auto', overflowY: 'visible' } }) }),
      'uma caixa que rola e não está no topo': () => elemento({ pai: elemento({ scrollHeight: 900, clientHeight: 300, scrollTop: 40, cs: { touchAction: 'auto', overflowX: 'visible', overflowY: 'auto' } }) }),
      'um arrasto da app (touch-action:none)': () => elemento({ cs: { touchAction: 'none', overflowX: 'visible', overflowY: 'visible' } }),
    };
    for (const [nome, prep] of Object.entries(casos)) {
      const m = montar();
      const alvo = prep(m);
      const c = toque(m, alvo, descer(300));
      await assentar(m);
      assert.equal(c, 0, nome + ': nada cancelado, a rolagem e os outros gestos seguem');
      assert.deepEqual(m.chamadas.pullNow, [], nome + ': nada pedido');
    }
    // uma caixa que rola mas está no topo não impede (puxar para baixo nela é puxar a página)
    const m = montar();
    toque(m, elemento({ pai: elemento({ scrollHeight: 900, clientHeight: 300, scrollTop: 0, cs: { touchAction: 'auto', overflowX: 'visible', overflowY: 'auto' } }) }), descer(300));
    assert.deepEqual(m.chamadas.pullNow, [true]);
  });

  test('com o carrossel dos separadores a pegar no dedo, não é deste', () => {
    const m = montar();
    m.corre('var _sepArrasto = { ativo: true };');
    const c = toque(m, elemento(), descer(300));
    assert.equal(c, 0);
    assert.deepEqual(m.chamadas.pullNow, []);
  });

  test('uma janela que abre a meio (o toque longo) acaba o gesto sem atualizar', () => {
    const m = montar();
    const p = (y) => ({ identifier: 7, clientX: 190, clientY: y });
    disparar(m, 'touchstart', { touches: [p(200)], target: elemento() });
    for (const y of [215, 300, 420]) disparar(m, 'touchmove', { touches: [p(y)], cancelable: true, preventDefault() {} });
    assert.equal(m.corre('puxS.fase'), 'armado');
    m.corre('modalStack.push({})');
    disparar(m, 'touchmove', { touches: [p(430)], cancelable: true, preventDefault() {} });
    disparar(m, 'touchend', { type: 'touchend', touches: [], changedTouches: [p(430)] });
    assert.deepEqual(m.chamadas.pullNow, []);
  });

  test('dois dedos não puxam', () => {
    const m = montar();
    const p = (y, id = 7) => ({ identifier: id, clientX: 190, clientY: y });
    disparar(m, 'touchstart', { touches: [p(200)], target: elemento() });
    disparar(m, 'touchmove', { touches: [p(220)], cancelable: true, preventDefault() {} });
    disparar(m, 'touchstart', { touches: [p(220), p(300, 8)], target: elemento() });
    disparar(m, 'touchmove', { touches: [p(400), p(400, 8)], cancelable: true, preventDefault() {} });
    disparar(m, 'touchend', { type: 'touchend', touches: [], changedTouches: [p(400)] });
    assert.deepEqual(m.chamadas.pullNow, []);
  });

  test('sem rede: não repinta, e diz-se como a sincronização diz (a faixa do caiuALigacao), sem janela', async () => {
    const m = montar({ falha: true });
    toque(m, elemento(), descer(300));
    await assentar(m);
    assert.deepEqual(m.chamadas.pullNow, [true]);
    assert.equal(m.chamadas.render, 0);
    assert.equal(m.doc.getElementById('puxarEstado').textContent, 'Sem ligação ao servidor.');
    assert.equal(m.corre('puxS.fase'), 'parado', 'nada fica preso');
  });

  test('sem sessão: vai à versão da app e repinta (o pullNow sem sessão não faz nada)', async () => {
    const m = montar({ user: null });
    toque(m, elemento(), descer(300));
    await assentar(m);
    assert.equal(m.chamadas.versao, 1);
    assert.equal(m.chamadas.render, 1);
  });

  test('a roda fica o mínimo à vista, e não se puxa outra vez enquanto atualiza', async () => {
    const m = montar();
    m.corre('PUX.minimo = 1500;');
    toque(m, elemento(), descer(300));
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(m.corre('puxS.fase'), 'a-atualizar', 'ainda a atualizar aos 60ms');
    toque(m, elemento(), descer(300));
    assert.equal(m.chamadas.pullNow.length, 1, 'o segundo puxão não pede outra vez');
    await assentar(m);
    assert.equal(m.corre('puxS.fase'), 'parado');
  });
});

describe('o registo e o CSS', () => {
  test('carrega com a app inteira, depois dos modelos e antes do rasto, em todas as listas', () => {
    const app = carregarTudo();
    assert.equal(typeof app.puxPasso, 'function');
    const html = ler('web/index.html');
    const i = (s) => html.indexOf('<script src="cloud/' + s + '.js"></script>');
    assert.ok(i('modelos') > -1 && i('modelos') < i('puxar') && i('puxar') < i('rasto'), 'index.html: modelos, puxar, rasto');
    assert.ok(NUVEM.indexOf('puxar') === NUVEM.indexOf('rasto') - 1, 'arnes.js:NUVEM');
    assert.ok(TUDO.includes('cloud/puxar.js'));
    assert.match(ler('web/sw.js'), /'modelos', 'puxar', 'rasto'\]/);
    assert.ok(ler('scripts/gerar-docs.js').includes("'web/cloud/puxar.js'"), 'no MAPA');
  });

  const css = ler('web/estilos.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const corpo = (sel) => { const m = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{([^}]*)\\}').exec(css); return m ? m[1] : ''; };

  test('o gesto do browser sai onde este vive, e o indicador fica por baixo do cabeçalho', () => {
    assert.match(corpo('html.pux-ligado,html.pux-ligado body'), /overscroll-behavior-y:contain/);
    const z = Number(/z-index:(\d+)/.exec(corpo('.pux'))[1]);
    const zh = Number(/z-index:(\d+)/.exec(corpo('header.top'))[1]);
    assert.ok(z < zh, 'z ' + z + ' por baixo do cabeçalho (' + zh + ')');
    assert.match(corpo('.pux'), /pointer-events:none/, 'nunca apanha um toque');
  });

  test('armado diz-se pela frente (a cor e o contorno), e a atualizar gira a roda da casa', () => {
    const arm = corpo('.pux.pux-armado,.pux.pux-a-atualizar');
    assert.match(arm, /color:var\(--accent-text\)/);
    assert.match(arm, /border-color:var\(--accent\)/);
    assert.match(corpo('.pux-roda'), /animation:roda var\(--volta\) linear infinite/);
    assert.match(corpo('.pux.pux-a-atualizar,.pux.pux-a-voltar'), /transition:transform var\(--medio\) var\(--curva\),opacity var\(--medio\) var\(--curva\)/);
  });

  test('sem movimento, o aviso de que está a atualizar fica em texto', () => {
    const m = /@media\(prefers-reduced-motion:reduce\)\{\s*\.pux\.pux-a-atualizar\{[^}]*\}([\s\S]*?)\n\}/.exec(css);
    assert.ok(m, 'a regra do prefers-reduced-motion do indicador');
    assert.match(m[0], /\.pux\.pux-a-atualizar \.pux-texto\{display:inline\}/);
    assert.match(FONTE, /<span class="pux-texto">A atualizar<\/span>/);
  });
});
