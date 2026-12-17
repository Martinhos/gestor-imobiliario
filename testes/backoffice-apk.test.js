// O back office (/equipa) dentro da APK, como a app: a área segura chega
// pelas --inset-* que a APK escreve no <html> (window.__setInsets), porque
// lá dentro o env(safe-area-inset-*) vale 0 e o cabeçalho ficava debaixo da
// barra de estado (KAN-218); e o campo onde se escreve fica à vista acima
// do teclado, que só encolhe a janela visível (o pedido, o cartão do
// kanban, a janela, e as janelas da pílula do QA no back office e nas
// páginas públicas, KAN-220). Corre as funções do guião servido pelo
// /equipa/guiao.js e da camada da pílula numa página de faz-de-conta, com
// um visualViewport de faz-de-conta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

import { CSS_EQUIPA } from '../worker/src/equipa-vista.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { CSS_KANBAN, GUIAO_KANBAN } from '../worker/src/equipa-kanban.js';
import { montarCssDoQa, CAMADA_QA, CAMADA_DAS_PAGINAS } from '../worker/src/equipa-qa.js';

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
    // o cartão aberto é a folha do kanban (KAN-541): o inset de baixo é o do pé dela, a linha seguinte
    assert.doesNotMatch(CSS_KANBAN, /\.kb-p-decidir\{[^}]*inset-bottom/, 'a barra de decidir vive no pé, que já tem o inset');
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

/* O pedaço do teclado de um guião: do marcador de começo ao de fim (sem ele).
   Recebe: fonte — o guião; ini — o texto do começo; fim — o texto do fim (ou nada: até ao fim).
   Devolve: o texto. */
function pedaco(fonte, ini, fim) {
  const i = fonte.indexOf(ini);
  assert.ok(i > -1, 'o guião tem «' + ini + '»');
  const f = fim ? fonte.indexOf(fim, i) : fonte.length;
  assert.ok(f > i, 'o guião tem «' + fim + '» depois');
  return fonte.slice(i, f);
}

/* Uma janela visível de faz-de-conta (o teclado encolhe-a), com os ouvintes registados.
   Recebe: altura — a altura à vista (px); topo (opcional) — o offsetTop.
   Devolve: o visualViewport falso, com .ouvintes e .mudar(altura). */
function vvFalso(altura, topo = 0) {
  const ouvintes = {};
  const vv = {
    height: altura, offsetTop: topo, scale: 1, ouvintes,
    addEventListener: (t, f) => { (ouvintes[t] = ouvintes[t] || []).push(f); },
    removeEventListener: (t, f) => { ouvintes[t] = (ouvintes[t] || []).filter((x) => x !== f); },
    mudar(h) { vv.height = h; (ouvintes.resize || []).slice().forEach((f) => f()); },
  };
  return vv;
}

/* Corre o pedaço do teclado do guião numa página de faz-de-conta (384×832).
   Recebe: o (opcional) — {vv, pegados: {seletor: rect}}.
   Devolve: {ctx, doc, html, janela, ouvintes}. */
function paginaComTeclado(o = {}) {
  const classes = new Set(), estilo = {}, ouvintes = {};
  const html = {
    clientHeight: 832, style: { setProperty: (k, v) => { estilo[k] = v; }, removeProperty: (k) => { delete estilo[k]; } },
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
    estilo, classes,
  };
  const pegados = o.pegados || {};
  const doc = {
    documentElement: html, activeElement: null,
    addEventListener: (t, f) => { (ouvintes[t] = ouvintes[t] || []).push(f); },
    querySelector: (s) => (pegados[s] ? { getBoundingClientRect: () => pegados[s] } : null),
  };
  const janela = { innerHeight: 832, visualViewport: o.vv || null };
  const ctx = vm.createContext({ document: doc, window: janela, setTimeout, clearTimeout });
  vm.runInContext(pedaco(GUIAO, '/* ---------------------------- o teclado (KAN-220)', '/* Sem zoom no back office'), ctx);
  return { ctx, doc, html, janela, ouvintes };
}

/* Um campo de faz-de-conta: à altura top (px do ecrã), 44 de alto, dentro de
   uma moldura que rola (corpo) ou da página; o scroll do corpo mexe-o.
   Recebe: p — de paginaComTeclado; top; o (opcional) — {corpo: {top, bottom, pegados}, seletor do corpo, tipo, tag}.
   Devolve: {t, corpo}. */
function campoFalso(p, top, o = {}) {
  let corpo = null;
  if (o.corpo) {
    const pg = o.corpo.pegados || {};
    corpo = { scrollTop: 0, getBoundingClientRect: () => ({ top: o.corpo.top, bottom: o.corpo.bottom, height: o.corpo.bottom - o.corpo.top }),
      querySelector: (s) => (pg[s] ? { getBoundingClientRect: () => pg[s] } : null), contains: () => true };
  }
  const t = {
    tagName: o.tag || 'TEXTAREA', type: o.tipo || 'textarea', rolou: null,
    getBoundingClientRect: () => { const d = corpo ? corpo.scrollTop : 0; return { top: top - d, bottom: top + 44 - d, height: 44 }; },
    closest: (s) => (corpo && s.includes(o.seletor || '.kb-painel') ? corpo : null),
    scrollIntoView(op) { t.rolou = op; },
  };
  p.doc.activeElement = t;
  return { t, corpo };
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

describe('o teclado no back office (KAN-220)', () => {
  test('na página: o #resposta no fundo, tapado pelo teclado, vem ao centro do que se vê; um campo à vista fica', () => {
    const p = paginaComTeclado({ vv: vvFalso(532) });
    const { t } = campoFalso(p, 640);
    assert.equal(p.ctx.campoAVista(t), true, 'tapado pelo teclado (o que se vê acaba nos 532)');
    assert.deepEqual({ ...t.rolou }, { block: 'center' }, 'de uma vez, ao centro, sem suave');
    const outro = campoFalso(p, 200).t;
    assert.equal(p.ctx.campoAVista(outro), false, 'à vista: não se mexe');
    assert.equal(outro.rolou, null);
  });

  test('na página, o cabeçalho pegado e a barra de baixo tapam: contam como fora do que se vê', () => {
    // sem teclado: a barra de baixo (756..832) tapa um campo a 730
    const p = paginaComTeclado({ vv: vvFalso(832), pegados: { '#topo': { top: 0, bottom: 93, height: 93 }, '#tabbar': { top: 756, bottom: 832, height: 76 } } });
    assert.equal(p.ctx.campoAVista(campoFalso(p, 730).t), true, 'por trás da barra de baixo');
    assert.equal(p.ctx.campoAVista(campoFalso(p, 60).t), true, 'por trás do cabeçalho de 37 + 56');
    assert.equal(p.ctx.campoAVista(campoFalso(p, 300).t), false);
    // com o teclado a barra fica por trás dele e não conta
    const q = paginaComTeclado({ vv: vvFalso(532), pegados: { '#tabbar': { top: 756, bottom: 832, height: 76 } } });
    assert.equal(q.ctx.campoAVista(campoFalso(q, 400).t), false, 'o campo a 400..444 está à vista acima do teclado');
  });

  test('no painel do cartão: o comentário rola no painel até ao meio do que se vê, sem a barra de decidir', () => {
    const p = paginaComTeclado({ vv: vvFalso(532) });
    // o painel segue o que se vê (0..532); a barra de decidir pegada em baixo (452..532)
    const { t, corpo } = campoFalso(p, 470, { corpo: { top: 0, bottom: 532, pegados: { '.kb-p-cab': { top: 0, bottom: 93, height: 93 }, '.kb-p-decidir': { top: 452, bottom: 532, height: 80 } } } });
    assert.equal(p.ctx.campoAVista(t), true);
    const r = t.getBoundingClientRect();
    assert.ok(r.top >= 93 + 12 && r.bottom <= 452 - 12, 'entre a cabeça e a barra: ' + JSON.stringify(r));
    assert.equal(corpo.scrollTop, Math.round((470 + 514) / 2 - (93 + 452) / 2));
  });

  test('um campo que já perdeu o foco não se mexe', () => {
    const p = paginaComTeclado({ vv: vvFalso(532) });
    const { t } = campoFalso(p, 640);
    p.doc.activeElement = null;
    assert.equal(p.ctx.campoAVista(t), false);
    assert.equal(t.rolou, null);
  });

  test('espera o teclado assentar: o último resize da janela visível é o que conta, e o ouvinte sai', async () => {
    const vv = vvFalso(832);
    const p = paginaComTeclado({ vv });
    const { t } = campoFalso(p, 640);
    const antes = (vv.ouvintes.resize || []).length;
    p.ctx.campoAVistaQuandoAssentar(t);
    assert.equal(t.rolou, null, 'no foco, nada se mexe');
    vv.mudar(700); vv.mudar(532);
    await espera(120);
    assert.deepEqual({ ...t.rolou }, { block: 'center' }, 'depois de o teclado assentar, o campo vem para a vista');
    await espera(1300);
    assert.equal((vv.ouvintes.resize || []).length, antes, 'e o ouvinte da espera sai');
  });

  test('sem nenhum resize (o teclado já estava aberto), olha ao fim de 300 ms', async () => {
    const p = paginaComTeclado({ vv: vvFalso(532) });
    const { t } = campoFalso(p, 640);
    p.ctx.campoAVistaQuandoAssentar(t);
    await espera(200);
    assert.equal(t.rolou, null);
    await espera(200);
    assert.deepEqual({ ...t.rolou }, { block: 'center' });
  });

  test('janelaSegueTeclado: o html.teclado-aberto e as --vv-topo/--vv-alto entram com o teclado e saem com ele', () => {
    const vv = vvFalso(452.4, 120.2);
    const p = paginaComTeclado({ vv });
    assert.deepEqual({ ...p.ctx.janelaSegueTeclado() }, { topo: 120, alto: 452 });
    assert.ok(p.html.classes.has('teclado-aberto'));
    assert.deepEqual({ ...p.html.estilo }, { '--vv-topo': '120px', '--vv-alto': '452px' });
    vv.height = 776; vv.offsetTop = 0;
    assert.equal(p.ctx.janelaSegueTeclado(), null, 'as barras do browser não são um teclado');
    assert.ok(!p.html.classes.has('teclado-aberto'));
    assert.deepEqual({ ...p.html.estilo }, {});
    assert.equal(p.ctx.tecJanelaVisivel({ height: 392, offsetTop: 100, scale: 2 }, 832), null, 'com zoom fica como sempre');
    assert.equal(p.ctx.tecJanelaVisivel({ height: 200, offsetTop: 0, scale: 1 }, 384), null, 'deitado, com pouco à vista, fica como sempre');
  });

  test('ligarTeclado: o focusin dos campos de escrever e a janela visível; marca a página para a camada da pílula', async () => {
    const vv = vvFalso(832);
    const p = paginaComTeclado({ vv });
    assert.equal(p.janela.__tecladoDaPagina, true, 'o guião liga ao correr');
    assert.equal(p.ouvintes.focusin.length, 1);
    assert.equal(vv.ouvintes.resize.length, 1);
    assert.equal(vv.ouvintes.scroll.length, 1);
    vv.mudar(532);
    assert.ok(p.html.classes.has('teclado-aberto'), 'o resize da janela visível move as molduras');
    // um rádio (o Responder/Nota interna) não abre teclado: não se espera por nada
    const radio = campoFalso(p, 640, { tag: 'INPUT', tipo: 'radio' }).t;
    p.ouvintes.focusin[0]({ target: radio });
    await espera(400);
    assert.equal(radio.rolou, null);
    const caixa = campoFalso(p, 640).t;
    p.ouvintes.focusin[0]({ target: caixa });
    await espera(400);
    assert.deepEqual({ ...caixa.rolou }, { block: 'center' });
  });

  test('o CSS põe as molduras fixas no que se vê com o teclado aberto', () => {
    assert.match(CSS_EQUIPA, /html\.teclado-aberto dialog\.janela\{top:var\(--vv-topo,0px\);bottom:calc\(100% - var\(--vv-topo,0px\) - var\(--vv-alto,100dvh\)\);\s*max-height:calc\(var\(--vv-alto,100dvh\) - 32px\)\}/);
    // o cartão aberto é a janela de um ticket da pílula (KAN-541): segue o teclado pelas regras da .qa-camada, em baixo;
    // as janelas do kanban (o ⋯ do cartão e as listas dele) pelas duas daqui (a de cima e a da kb-dlg)
    assert.doesNotMatch(CSS_KANBAN, /kb-cartao-dlg|kb-painel-sitio/, 'a folha própria do cartão saiu');
    assert.match(CSS_KANBAN, /@media\(max-width:520px\)\{[^@]*html\.teclado-aberto dialog\.janela\.kb-dlg\{top:auto;bottom:calc\(100% - var\(--vv-topo,0px\) - var\(--vv-alto,100dvh\)\);\s*max-height:calc\(var\(--vv-alto,100dvh\) \* \.93\)\}/);
    const qa = montarCssDoQa(ESTILOS_DA_APP, 'paginas');
    assert.match(qa, /html\.teclado-aberto \.qa-camada\{top:var\(--vv-topo,0px\);bottom:auto;height:var\(--vv-alto,100dvh\)\}/);
    assert.match(qa, /@media\(max-width:520px\)\{html\.teclado-aberto \.qa-camada \.sheet\{max-height:calc\(var\(--vv-alto,100dvh\) \* \.93\)\}\}/);
  });
});

/* Corre o pedaço do teclado da camada da pílula numa página de faz-de-conta.
   Recebe: o — {vv, daPagina: true quando o guião do back office já ligou}.
   Devolve: {ctx, doc, janela, ouvintes, html}. */
function camadaComTeclado(o = {}) {
  const classes = new Set(), estilo = {}, ouvintes = {};
  const html = { clientHeight: 785, style: { setProperty: (k, v) => { estilo[k] = v; }, removeProperty: (k) => { delete estilo[k]; } },
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) }, classes, estilo };
  const doc = { documentElement: html, activeElement: null, addEventListener: (t, f) => { (ouvintes[t] = ouvintes[t] || []).push(f); } };
  const janela = { innerHeight: 785, visualViewport: o.vv || null, __tecladoDaPagina: !!o.daPagina };
  const ctx = vm.createContext({ document: doc, window: janela, setTimeout, clearTimeout });
  vm.runInContext(pedaco(CAMADA_DAS_PAGINAS, '/* ----------------------------------------------------------- o teclado */'), ctx);
  return { ctx, doc, janela, ouvintes, html };
}

describe('o teclado nas janelas da pílula fora da app (KAN-220)', () => {
  test('nas páginas públicas a camada liga o teclado; no back office não (o guião já o faz)', () => {
    const vv = vvFalso(785);
    const c = camadaComTeclado({ vv });
    assert.equal(c.ouvintes.focusin.length, 1);
    assert.equal(vv.ouvintes.resize.length, 1);
    vv.mudar(485);
    assert.ok(c.html.classes.has('teclado-aberto'), 'a camada segue o que se vê');
    const vv2 = vvFalso(832);
    const b = camadaComTeclado({ vv: vv2, daPagina: true });
    assert.equal(b.ouvintes.focusin, undefined, 'no back office não liga outra vez');
    assert.equal(vv2.ouvintes.resize, undefined);
    // a montagem: no back office o guião vem antes do /equipa/qa.js, e é ele que marca a página
    assert.ok(CAMADA_QA.includes('function qaTecLigar('), 'o mesmo núcleo nos dois sítios');
  });

  test('o «Novo ticket»: o campo da janela tapado pelo teclado vem ao meio do corpo que se vê', async () => {
    const vv = vvFalso(785);
    const c = camadaComTeclado({ vv });
    // a folha segue o que se vê (485 de alto): o corpo vai de 120 a 400, o rodapé por baixo
    const corpo = { scrollTop: 0, getBoundingClientRect: () => ({ top: 120, bottom: 400 }), contains: () => true };
    const camada = { querySelector: (s) => (s === '.body' ? corpo : null) };
    const t = { tagName: 'TEXTAREA', type: 'textarea',
      getBoundingClientRect: () => ({ top: 380 - corpo.scrollTop, bottom: 470 - corpo.scrollTop }),
      closest: (s) => (s === '.qa-camada' ? camada : null) };
    c.doc.activeElement = t;
    c.ouvintes.focusin[0]({ target: t });
    vv.mudar(485);
    await espera(150);
    const r = t.getBoundingClientRect();
    assert.ok(r.top >= 132 && r.bottom <= 388, 'à vista: ' + JSON.stringify(r));
    // fora da camada (a página do guia) não mexe
    const fora = { tagName: 'INPUT', type: 'text', closest: () => null };
    assert.equal(c.ctx.qaTecCampo(fora), false);
  });
});
