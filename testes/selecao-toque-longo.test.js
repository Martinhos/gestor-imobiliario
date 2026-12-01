// O toque longo num movimento a meio da lista entra na seleção sem mexer na
// página: a linha tocada fica debaixo do dedo. O render mede as abas da área
// (navegacao.js:abasAssentar), e medir obriga o browser a fazer o layout
// naquele instante. Duas coisas não podem estar a meio quando isso acontece:
// - a lista dos Movimentos, que o render põe vazia (o #txLista) e o «depois»
//   do separador enche (lista-movimentos.js:pintarListaTx): com ela vazia a
//   página ficava mais curta do que o ecrã e o browser prendia o scroll a 0
//   — a página ia ao topo a cada repintura (o toque longo, o «Selecionar
//   vários», o Cancelar, a sincronização);
// - o cabeçalho e o corpo da página da seleção (cloud/selecao.js:
//   selVestirPagina): o #selCab entrava com o título ainda à vista, o
//   cabeçalho crescia 39px nesse layout, e a ancoragem do scroll do browser
//   descia a página para não voltar a subir.
// Estes testes seguem a ordem das peças dentro do render: as abas medem-se
// com a lista já cheia e com o body já no modo de agora, ao entrar e ao sair.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, limpar, repor } from './arnes.js';

const app = carregarTudo({ hoje: '2026-09-06' });
afterEach(() => repor(app));

/* Um elemento do DOM falso com classes e atributos de verdade — o do arnês
   diz sempre que não tem a classe.
   Devolve: o elemento. */
function elemento() {
  const e = { attrs: {}, innerHTML: '', className: '', removido: false };
  const cs = () => e.className.split(/\s+/).filter(Boolean);
  e.classList = {
    contains: (c) => cs().includes(c),
    add: (c) => { if (!cs().includes(c)) e.className = cs().concat(c).join(' '); },
    remove: (c) => { e.className = cs().filter((x) => x !== c).join(' '); },
    toggle: (c, on) => { if (on === undefined ? !cs().includes(c) : on) e.classList.add(c); else e.classList.remove(c); },
  };
  e.setAttribute = (k, v) => { e.attrs[k] = String(v); };
  e.getAttribute = (k) => (k in e.attrs ? e.attrs[k] : null);
  e.removeAttribute = (k) => { delete e.attrs[k]; };
  e.remove = () => { e.removido = true; };
  e.appendChild = (x) => x;
  e.addEventListener = () => {};
  return e;
}

/* Grava, por ordem, o que o render faz: quando enche a lista dos Movimentos
   e quando mede as abas — e, nesse instante, as classes do body.
   Devolve: {passos, body}: passos é [{p:'lista'|'abas', classes}]. */
function gravar() {
  const body = elemento();
  app.document.body = body;
  const passos = [];
  const lista = app.pintarListaTx, abas = app.abasAssentar;
  app.pintarListaTx = function () { passos.push({ p: 'lista', classes: body.className }); return lista.apply(this, arguments); };
  app.abasAssentar = function () { passos.push({ p: 'abas', classes: body.className }); return abas.apply(this, arguments); };
  return { passos, body };
}

beforeEach(() => {
  limpar(app);
  app.db.transactions.push(app.normTx({ id: 'A', kind: 'expense', label: 'Luz', amount: 50, date: '2026-03-12' }));
  app.db.transactions.push(app.normTx({ id: 'B', kind: 'income', label: 'Renda', amount: 500, date: '2026-03-02' }));
  app.tab = 'transactions';
  app.CW.selReset();
});

describe('o render mede as abas só com a vista inteira', () => {
  test('nos Movimentos, a lista enche-se antes de as abas se medirem', () => {
    const g = gravar();
    app.render();
    const ordem = g.passos.map((x) => x.p);
    assert.ok(ordem.includes('lista') && ordem.includes('abas'), 'o render passou pelas duas: ' + ordem);
    assert.ok(ordem.indexOf('lista') < ordem.indexOf('abas'), 'com o #txLista vazio a página encolhia e o scroll ia a 0: ' + ordem);
  });
});

describe('entrar e sair da seleção sem o cabeçalho a meio', () => {
  test('o toque longo (window.lpLongo, como o componentes.js o chama) entra com o body já em seleção quando as abas se medem', () => {
    const g = gravar();
    (app.window.lpLongo || app.lpMenu)('tx:A');
    assert.equal(app.CW.selMode, true);
    const abas = g.passos.filter((x) => x.p === 'abas');
    assert.ok(abas.length > 0, 'o render mediu as abas');
    abas.forEach((x) => {
      assert.match(x.classes, /\bsel-on\b/, 'o título já saiu do cabeçalho no layout do render');
      assert.match(x.classes, /\bsel-mov\b/, 'e o espaço da barra do fundo já é o da seleção');
    });
    assert.match(g.body.className, /\bsel-on\b/);
  });

  test('o «Selecionar vários» do cabeçalho também', () => {
    const g = gravar();
    app.hdrFiltToggle();
    assert.equal(app.CW.selMode, true);
    g.passos.filter((x) => x.p === 'abas').forEach((x) => assert.match(x.classes, /\bsel-on\b.*\bsel-mov\b|\bsel-mov\b.*\bsel-on\b/));
  });

  test('o Cancelar sai com o body já fora da seleção quando as abas se medem', () => {
    app.CW.selEntrar('A');
    const g = gravar();
    g.body.className = 'sel-on sel-mov';
    app.CW.selSair();
    const abas = g.passos.filter((x) => x.p === 'abas');
    assert.ok(abas.length > 0);
    abas.forEach((x) => assert.doesNotMatch(x.classes, /\bsel-(on|mov)\b/, 'o título volta antes do layout do render'));
    assert.doesNotMatch(g.body.className, /\bsel-(on|mov)\b/);
  });

  test('noutro separador a seleção dos Movimentos não mexe no body antes do render (as Casas vestem o delas)', () => {
    app.tab = 'properties';
    const g = gravar();
    g.body.className = 'sel-on lst-sel';
    let noRender = null;
    const abas = app.abasAssentar;
    app.abasAssentar = function () { if (noRender === null) noRender = g.body.className; return abas.apply(this, arguments); };
    app.render();
    assert.equal(noRender, 'sel-on lst-sel', 'o sel-on das Casas fica durante o render delas');
  });
});
