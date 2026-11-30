// KAN-180: janelas empilhadas. Com duas ou mais janelas, a de cima tem uma
// seta para trás à esquerda do título que fecha só essa (pelo caminho do
// «voltar»: com alterações, pergunta «Sair sem guardar?»), e o X fecha todas
// de uma vez — com alterações em qualquer uma, pergunta uma vez, e
// «Continuar a editar» deixa tudo como estava. Na própria pergunta, o X e a
// seta fecham só a pergunta. O véu, o Escape, o «voltar» do Android e o
// arrasto continuam a ser um passo atrás. Com uma janela só, nada muda: sem
// seta, e o X fecha-a. A janela é a verdadeira (openModal, closeModal,
// fillModal do componentes.js) sobre um DOM pequeno que lembra o cabeçalho.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarApp, repor } from './arnes.js';

const app = carregarApp();
afterEach(() => { app.modalStack.length = 0; app._forcaFecho = false; app._saidaAte = 0; });
afterEach(() => repor(app));
const ler = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

/* Um elemento falso com classes, atributos e ouvintes.
   Recebe: extra — propriedades a juntar.
   Devolve: o elemento. */
function no(extra) {
  const classes = new Set();
  const n = {
    attrs: {}, ouvintes: {}, innerHTML: '', textContent: '', scrollTop: 0, style: {},
    classList: {
      add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c),
      toggle: (c, f) => ((f === undefined ? !classes.has(c) : f) ? classes.add(c) : classes.delete(c)),
    },
    setAttribute(k, v) { n.attrs[k] = String(v); }, getAttribute(k) { return k in n.attrs ? n.attrs[k] : null; },
    removeAttribute(k) { delete n.attrs[k]; },
    addEventListener(t, f) { (n.ouvintes[t] = n.ouvintes[t] || []).push(f); }, removeEventListener() {},
    querySelector: () => null, querySelectorAll: () => [], focus() { n.focado = (n.focado || 0) + 1; },
  };
  return Object.assign(n, extra || {});
}

/* Uma janela como a do modalLayer: .modal > .sheet > .head (h2, o menu e o
   X, com a seta posta à cabeça pelo insertAdjacentHTML('afterbegin')) +
   .body + .foot, e um campo de texto no corpo (para as alterações).
   Devolve: o elemento .modal. */
function janela() {
  const x = no(); x.attrs['data-click'] = "closeModal('x')"; x.attrs['aria-label'] = 'Fechar';
  const h2 = no(), menu = no(), corpo = no(), pe = no(), sheet = no();
  const campo = no({ type: 'text', value: '' });
  const cab = no({ seta: null, ordem: ['h2', 'menu', 'x'] });
  cab.querySelector = (s) => {
    if (s === '.jan-voltar') return cab.seta;
    if (s === `[data-click="closeModal('x')"]`) return x;
    return null;
  };
  cab.insertAdjacentHTML = (onde, html) => {
    cab.onde = onde;
    const seta = no({ html, remove() { cab.seta = null; cab.ordem.shift(); } });
    cab.seta = seta; cab.ordem.unshift('seta');
  };
  const el = no({ cab, x, h2, menu, corpo, pe, sheet, campo });
  el.classList.add('modal'); el.classList.add('open');
  el.querySelector = (s) => ({ '.head': cab, '.head h2': h2, '.head span': menu, '.body': corpo, '.foot': pe, '.sheet': sheet })[s] || null;
  el.querySelectorAll = (s) => (s === 'input,select,textarea' ? [campo] : []);
  el.remove = () => { el.removido = true; };
  return el;
}

/* Liga a janela falsa ao openModal verdadeiro, sem movimento (a saída é
   imediata), e devolve o que se abriu.
   Recebe: o (opcional) — {movimento: true} mantém a saída desenhada.
   Devolve: a lista dos elementos criados, pela ordem. */
function montar(o = {}) {
  const criadas = [];
  app.modalLayer = () => { const el = janela(); criadas.push(el); return el; };
  if (!o.movimento) app.semMovimento = () => true;
  return criadas;
}

/* Abre uma janela com título e devolve a camada.
   Recebe: t — o título. Devolve: a camada. */
const abrir = (t) => app.openModal(t, '<p>corpo</p>');

/* Escreve no campo da janela como um dedo: o valor muda e o input chega com
   isTrusted (é o que liga o «mexido» da camada).
   Recebe: L — a camada; v — o texto. */
function escrever(L, v) {
  L.el.campo.value = v;
  for (const f of L.el.ouvintes.input || []) f({ isTrusted: true });
}

// os títulos da pilha, de baixo para cima (passados para este lado da vm)
const titulos = () => JSON.parse(JSON.stringify(app.modalStack.map((L) => L.title)));
const pergunta = () => app.modalTop() && app.modalTop().title === 'Sair sem guardar?';

describe('a seta para trás numa pilha (KAN-180)', () => {
  test('com uma janela só não há seta, e o X diz «Fechar»', () => {
    montar();
    const L = abrir('Contrato');
    assert.equal(L.el.cab.seta, null, 'uma janela sozinha não tem seta');
    assert.equal(L.el.x.attrs['aria-label'], 'Fechar');
    assert.ok(!L.el.classList.contains('empilhada'));
  });

  test('com duas, a de cima tem a seta à esquerda do título, que é a primeira do foco e fecha só essa', () => {
    montar();
    const A = abrir('Contrato');
    const B = abrir('O que é a renda?');
    const seta = B.el.cab.seta;
    assert.ok(seta, 'por cima de outra, a seta aparece');
    assert.equal(B.el.cab.onde, 'afterbegin', 'à cabeça do cabeçalho: a ordem do foco começa nela');
    assert.deepEqual(B.el.cab.ordem, ['seta', 'h2', 'menu', 'x']);
    assert.match(seta.html, /^<button type="button" class="iconbtn jan-voltar" data-toca="camada" data-click="closeModal\('voltar'\)" aria-label="Voltar">/);
    assert.ok(seta.html.includes(app.ic('chev')), 'o ícone de voltar da casa (o chev)');
    assert.equal(B.el.x.attrs['aria-label'], 'Fechar todas as janelas', 'o X diz que fecha todas');
    assert.ok(B.el.classList.contains('empilhada'));
    app.closeModal('voltar');   // o data-click da seta
    assert.deepEqual(titulos(), ['Contrato'], 'a seta fecha só a de cima');
    assert.equal(A.el.cab.seta, null, 'sozinha outra vez, a de baixo não tem seta');
    assert.equal(A.el.x.attrs['aria-label'], 'Fechar');
    assert.ok(!A.el.classList.contains('empilhada'));
  });

  test('com três, a do meio volta a ser a de cima com a seta', () => {
    montar();
    abrir('Imóvel'); const B = abrir('Editar'); abrir('Explicação');
    app.closeModal('voltar');
    assert.deepEqual(titulos(), ['Imóvel', 'Editar']);
    assert.ok(B.el.cab.seta, 'a do meio, outra vez em cima de uma, tem a seta');
    assert.equal(B.el.x.attrs['aria-label'], 'Fechar todas as janelas');
  });

  test('a seta com alterações na janela de cima pergunta «Sair sem guardar?» só por essa', () => {
    montar();
    abrir('Ficha'); const B = abrir('Editar imóvel');
    escrever(B, 'T3 Porto');
    app.closeModal('voltar');
    assert.ok(pergunta(), 'pergunta antes de deitar fora');
    assert.match(app.modalTop().el.corpo.innerHTML, /nesta janela/);
    assert.equal(app.modalTop().pergunta, 'uma');
    app._sairSemGuardar();
    assert.deepEqual(titulos(), ['Ficha'], '«Sair sem guardar» fecha a pergunta e a de cima; a ficha fica');
  });
});

describe('o X numa pilha fecha todas (KAN-180)', () => {
  test('sem alterações, fecha todas de uma vez, de cima para baixo, cada uma com o seu aoFechar', () => {
    montar();
    const gatilho = { focus() { gatilho.n = (gatilho.n || 0) + 1; } };
    app.document.activeElement = gatilho;
    const A = abrir('Criar');
    app.document.activeElement = null;
    const B = abrir('Novo contrato');
    const C = abrir('O que é a caução?');
    const fechos = [];
    for (const [L, n] of [[A, 'A'], [B, 'B'], [C, 'C']]) L.aoFechar = (o) => fechos.push(n + ':' + o);
    app.closeModal('x');
    assert.equal(app.modalStack.length, 0, 'a pilha despeja-se');
    assert.deepEqual(fechos, ['C:x', 'B:x', 'A:x'], 'de cima para baixo, com a origem');
    assert.ok(A.el.removido && B.el.removido && C.el.removido, 'as três saem do ecrã');
    assert.equal(gatilho.n, 1, 'o foco volta a quem abriu a primeira');
  });

  test('com alterações em qualquer camada, pergunta uma vez; «Continuar a editar» deixa tudo como estava', () => {
    montar();
    const A = abrir('Novo contrato'); abrir('O que é a caução?');
    escrever(A, '650');   // a de baixo é que tem o trabalho
    app.closeModal('x');
    assert.ok(pergunta(), 'pergunta antes de despejar');
    assert.equal(app.modalTop().pergunta, 'todas');
    assert.match(app.modalTop().el.corpo.innerHTML, /Tens alterações por guardar nas janelas abertas\. Se saíres agora, perdes estas alterações\./);
    assert.match(app.modalTop().el.pe.innerHTML, /data-click="_sairSemGuardar\(\)">Sair sem guardar<\/button>[\s\S]*class="btn primary" data-toca="camada" data-click="closeModal\(\)">Continuar a editar</);
    assert.deepEqual(titulos(), ['Novo contrato', 'O que é a caução?', 'Sair sem guardar?'], 'nada fechou ainda');
    app.closeModal();   // «Continuar a editar»
    assert.deepEqual(titulos(), ['Novo contrato', 'O que é a caução?'], 'continuar deixa as duas');
    assert.equal(A.el.campo.value, '650');
    app.closeModal('x');
    assert.ok(pergunta(), 'e o X volta a perguntar');
  });

  test('na pergunta, o X, a seta, o véu e o Escape fecham só a pergunta — nunca tudo', () => {
    montar();
    const A = abrir('Novo contrato'); abrir('O que é a caução?');
    escrever(A, '650');
    for (const origem of ['x', 'voltar', 'fundo', 'esc']) {
      app.closeModal('x');
      assert.ok(pergunta());
      assert.ok(app.modalTop().el.cab.seta, 'a pergunta, por cima, também tem a seta');
      app.closeModal(origem);
      assert.deepEqual(titulos(), ['Novo contrato', 'O que é a caução?'], 'o ' + origem + ' da pergunta é o caminho seguro');
    }
  });

  test('«Sair sem guardar» vindo do X fecha a pergunta e todas as janelas, sem voltar a perguntar', () => {
    montar();
    const A = abrir('Tarefas · T2'); const B = abrir('Nova tarefa');
    escrever(A, 'Pintar'); escrever(B, 'Obras');
    const viu = [];
    A.aoFechar = (o) => viu.push(['A', o, app._forcaFecho]);
    B.aoFechar = (o) => viu.push(['B', o, app._forcaFecho]);
    app.closeModal('x');
    assert.ok(pergunta());
    app._sairSemGuardar();
    assert.equal(app.modalStack.length, 0, 'todas fecharam');
    assert.deepEqual(viu, [['B', 'x', true], ['A', 'x', true]], 'quem guarda rascunhos sabe que foi «Sair sem guardar» (o _forcaFecho)');
    assert.equal(app._forcaFecho, false);
  });

  test('os outros caminhos continuam a ser um passo atrás: véu, Escape, voltar do Android e arrasto', () => {
    montar();
    for (const origem of ['fundo', 'esc', 'voltar', 'arrasto']) {
      app.modalStack.length = 0;
      abrir('Ficha'); abrir('Editar');
      app.closeModal(origem);
      assert.deepEqual(titulos(), ['Ficha'], origem + ' fecha só a de cima');
    }
  });

  test('com uma janela só, o X é o de sempre: fecha-a, e com alterações pergunta «nesta janela»', () => {
    montar();
    abrir('Contrato');
    app.closeModal('x');
    assert.equal(app.modalStack.length, 0);
    const L = abrir('Contrato');
    escrever(L, 'Ana');
    app.closeModal('x');
    assert.ok(pergunta());
    assert.equal(app.modalTop().pergunta, 'uma');
    assert.match(app.modalTop().el.corpo.innerHTML, /nesta janela/);
    app._sairSemGuardar();
    assert.equal(app.modalStack.length, 0);
  });

  test('sob automação (navigator.webdriver) o X despeja sem perguntar, como o resto', () => {
    montar();
    const nav = app.navigator;
    try {
      Object.defineProperty(nav, 'webdriver', { value: true, configurable: true });
      const A = abrir('Novo contrato'); abrir('Explicação');
      escrever(A, '650');
      app.closeModal('x');
      assert.equal(app.modalStack.length, 0);
    } finally { try { delete nav.webdriver; } catch (e) { /* fica */ } }
  });

  test('os toques a meio da saída de todas engolem-se (KAN-140): o que fica por baixo é a página', () => {
    montar({ movimento: true });
    const [sm, md] = [app.semMovimento, app.msDoToken];
    try {
      app.semMovimento = () => false;
      app.msDoToken = (nome, omissao) => (nome === '--medio' ? 240 : omissao);
      const A = abrir('Criar'); const B = abrir('Novo contrato');
      app.closeModal('x');
      const agora = Date.now();
      assert.equal(app.modalStack.length, 0);
      assert.ok(A.el.classList.contains('sai') && B.el.classList.contains('sai'), 'saem as duas ao mesmo tempo, pela saída desenhada');
      assert.ok(A.el.classList.contains('under'), 'a de baixo não volta a acender pelo meio (sem promote)');
      assert.equal(app.cliqueASair({ isTrusted: true }, agora + 50), true, 'um segundo toque no X, a meio da saída, engole-se');
      assert.equal(app.cliqueASair({ isTrusted: true }, agora + 2000), false);
    } finally { app.semMovimento = sm; app.msDoToken = md; }
  });

  test('um aoFechar que abre uma janela pelo caminho deixa-a à frente, sozinha e sem seta', () => {
    montar();
    const A = abrir('Apresentação'); abrir('Por cima');
    A.aoFechar = () => { app.openModal('Queres continuar a ver?', '<p>…</p>'); };
    app.closeModal('x');
    assert.deepEqual(titulos(), ['Queres continuar a ver?']);
    assert.equal(app.modalTop().el.cab.seta, null);
    assert.ok(!app.modalTop().el.classList.contains('under'));
  });
});

describe('o cabeçalho no código e no CSS', () => {
  const comp = ler('web/app/componentes.js');
  const css = ler('web/estilos.css');

  test('o X do modalLayer é o de sempre, e é ele que despeja a pilha (closeModal(\'x\') → fecharTodas)', () => {
    assert.match(comp, /<button class="iconbtn" data-toca="camada" data-click="closeModal\('x'\)" aria-label="Fechar">/);
    assert.match(comp, /if\(L&&origem==='x'&&modalStack\.length>1&&!_forcaFecho\)\{\s*if\(L\.pergunta\)return closeModal\(\);[^\n]*\n\s*return fecharTodas\(origem\);/);
  });

  test('a seta corre sempre que a janela de cima muda', () => {
    const corpo = (nome) => comp.slice(comp.indexOf('function ' + nome + '('), comp.indexOf('\n}', comp.indexOf('function ' + nome + '(')));
    assert.match(corpo('openModal'), /setaDaPilha\(\)/);
    assert.match(corpo('closeModal'), /promote\(top\.el\);setaDaPilha\(\)/);
    assert.match(corpo('fecharTodas'), /promote\(top\.el\);setaDaPilha\(\)/);
  });

  test('o CSS: a seta não aperta o título, e o título corta com reticências sem empurrar o X', () => {
    const bloco = css.slice(css.indexOf('/* === kanban-11-30 leaf-1.3'), css.indexOf('/* === fim: kanban-11-30 leaf-1.3 === */'));
    assert.ok(bloco.length > 0, 'o bloco existe');
    assert.match(bloco, /\.jan-voltar\{flex:0 0 auto;margin:0\}/);
    assert.match(bloco, /@media\(pointer:coarse\)\{\.modal\.empilhada \.sheet \.head\{padding-left:8px\}\}/);
    assert.match(bloco, /\.modal:not\(\.qa-janela-ticket\) \.sheet \.head h2\{min-width:0;[^}]*-webkit-line-clamp:2;[^}]*overflow:hidden\}/);
    assert.doesNotMatch(bloco, /:hover/, 'nada de hover novo');
  });
});
