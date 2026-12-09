// «Ir para a página» num ticket da pílula (KAN-215: «Os tickets devem ter um
// botão para navegar para a página de que estão a falar»), no cliente
// (web/cloud/qa.js): o contexto leva o caminho da página; o destino lê-se
// dele (a app, uma página pública com a âncora, o back office com a secção)
// e, num ticket de antes do caminho, deduz-se da página que a camada
// escreveu e do separador; sem sítio, nem botão; um caminho ou um endereço
// que não são de cá ficam de fora; do back office sem a app, só o back
// office; o botão com onde leva; na app, o separador, a página das
// Definições e a ficha (a que já não existe fica no separador e diz-se); fora
// da app, o endereço.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { carregarTudo, repor, igual, limpar } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo();
afterEach(() => repor(app));
afterEach(() => vm.runInContext('qaLista={tickets:null,falhou:false,aPedir:null,colunas:null};qaCamadaTicket=null;qaOcupado={};modalStack.length=0;' +
  'CW.ambiente="producao";CW.user=null;delete globalThis.QA_EQUIPA;delete globalThis.QA_PAGINAS;', app.__ctx));

const destino = (ecra) => JSON.parse(JSON.stringify(app.qaDestinoDoContexto({ ecra })));
const T = (id, o = {}) => Object.assign({ id, body: 'texto', titulo: 'texto', ticket: true, prioridade: 3, context: {}, imagem: false, status: 'a-fazer', cartao: 'KAN-1',
  created_at: 1, updated_at: 1, autor: { id: 'u2', nome: 'Rui' } }, o);

describe('o sítio de um ticket (KAN-215)', () => {
  test('o contexto leva o caminho da página, e a ficha de uma hipoteca leva os dois ids', () => {
    app.CW.ambiente = 'percurso';
    assert.equal(app.qaContexto().ecra.caminho, '/');
    igual(app.qaFichaDe({ ficha: { editar: { act: "mortModal('H1','L2')" } } }), { tipo: 'mortModal', id: 'H1', id2: 'L2' });
    igual(app.qaFichaDe({ ficha: { editar: { act: "propModal('H1')" } } }), { tipo: 'propModal', id: 'H1' });
    assert.equal(app.qaFichaDe({ ficha: { editar: { act: "x('a','b','c')" } } }), null);
  });

  test('os tickets novos: a app (separador, Definições, ficha), uma página pública com a âncora, o back office com a secção', () => {
    igual(destino({ caminho: '/', tab: 'properties', ficha: { tipo: 'propModal', id: 'H1' } }),
      { lugar: 'app', url: '/', tab: 'properties', pagina: '', ficha: { tipo: 'propModal', id: 'H1' } });
    igual(destino({ caminho: '/', tab: 'settings', pagina: 'categorias' }), { lugar: 'app', url: '/', tab: 'settings', pagina: 'categorias', ficha: null });
    igual(destino({ caminho: '/', tab: 'properties', ficha: { tipo: 'mortModal', id: 'H1', id2: 'L1' } }).ficha, { tipo: 'mortModal', id: 'H1', id2: 'L1' });
    igual(destino({ caminho: '/guias/declarar-rendas', pagina: '/guias/declarar-rendas · Declarar as rendas', hash: '#perguntas' }),
      { lugar: 'paginas', url: '/guias/declarar-rendas#perguntas' });
    igual(destino({ caminho: '/equipa', pagina: 'Back office › Pedidos', hash: '#pedidos/9c58e5d5-1111' }),
      { lugar: 'equipa', url: '/equipa#pedidos/9c58e5d5-1111', pagina: 'Back office › Pedidos' });
  });

  test('os tickets de antes do caminho: o back office e as páginas pela página que a camada escreveu, a app pelo separador', () => {
    igual(destino({ pagina: 'Back office › Kanban', hash: '#kanban/KAN-219' }), { lugar: 'equipa', url: '/equipa#kanban/KAN-219', pagina: 'Back office › Kanban' });
    igual(destino({ pagina: 'Back office' }), { lugar: 'equipa', url: '/equipa', pagina: 'Back office' });
    igual(destino({ pagina: '/guias · Guias para senhorios' }), { lugar: 'paginas', url: '/guias' });
    igual(destino({ tab: 'transactions', ficha: null, modal: null }), { lugar: 'app', url: '/', tab: 'transactions', pagina: '', ficha: null });
  });

  test('sem sítio, ou com o que não é de cá, nada: e o que vem de fora não entra no endereço', () => {
    for (const c of [null, 'x', {}, { ecra: null }, { ecra: {} }, { ecra: { modal: 'Ficha' } }]) assert.equal(app.qaDestinoDoContexto(c), null, JSON.stringify(c));
    assert.equal(app.qaDestinoDoContexto({ ecra: { caminho: '//mal.example/x' } }), null, 'outro anfitrião');
    assert.equal(app.qaDestinoDoContexto({ ecra: { caminho: 'javascript:alert(1)' } }), null);
    assert.equal(app.qaDestinoDoContexto({ ecra: { pagina: '//mal.example · x' } }), null);
    assert.equal(app.qaDestinoDoContexto({ ecra: { caminho: '/guias/a b"><img' } }), null, 'caracteres que não são de um caminho');
    igual(destino({ caminho: '/guias/x', hash: '#"><script>' }), { lugar: 'paginas', url: '/guias/x' }, 'o endereço estranho cai, o caminho fica');
    igual(destino({ caminho: '/', tab: '<b>', ficha: { tipo: 'apagarTudo', id: 'H1' } }), { lugar: 'app', url: '/', tab: '', pagina: '', ficha: null }, 'nem separador nem ficha que não se conheçam');
    assert.equal(app.qaDestinoDoContexto({ ecra: { tab: 'x y' } }), null);
  });

  test('o botão: num ticket com sítio, com onde leva; sem sítio, num cartão sem ticket ou num pedido, nenhum', () => {
    app.CW.ambiente = 'percurso';
    const h = app.qaHtmlIr(T('Q1', { context: { ecra: { caminho: '/guias/declarar-rendas' } } }));
    assert.match(h, /^<div class="qa-ir"><button type="button" class="btn" data-toca="ecra" data-click="qaIrParaPagina\('Q1'\)">Ir para a página <svg[\s\S]*<\/button><span class="small qa-ir-onde">\/guias\/declarar-rendas<\/span><\/div>$/);
    assert.doesNotMatch(h, /\sstyle=|\son[a-z]+\s*=/i);
    assert.match(app.qaHtmlIr(T('Q2', { context: { ecra: { caminho: '/', tab: 'properties', ficha: { tipo: 'propModal', id: 'H1' } } } })), /qa-ir-onde">Imóveis, com a ficha do imóvel</);
    assert.equal(app.qaHtmlIr(T('Q3', { context: { ecra: {} } })), '');
    assert.equal(app.qaHtmlIr(T('KAN-4', { ticket: false, context: { ecra: { caminho: '/guias' } } })), '');
    assert.equal(app.qaHtmlIr(T('KAN-5', { pedido: true, context: { ecra: { caminho: '/guias' } } })), '');
    // e vai no de cima da janela, a seguir à captura
    assert.match(app.qaHtmlTicket(T('Q1', { imagem: true, context: { ecra: { caminho: '/guias' } } })), /qa-ver-img[\s\S]*class="qa-ir"/);
  });

  test('do back office: o back office sempre; a app e as páginas só quando a app abre de lá; fora da app, a app sem prometer o ecrã', () => {
    const app1 = { context: { ecra: { caminho: '/', tab: 'properties' } } };
    vm.runInContext('globalThis.QA_EQUIPA = { ambiente: "dev" };', app.__ctx);
    assert.equal(app.qaHtmlIr(T('Q1', app1)), '', 'sem a app, a app não');
    assert.equal(app.qaHtmlIr(T('Q2', { context: { ecra: { caminho: '/guias' } } })), '', 'nem as páginas');
    assert.match(app.qaHtmlIr(T('Q3', { context: { ecra: { pagina: 'Back office › Pedidos', hash: '#pedidos/x1' } } })), /qa-ir-onde">Back office › Pedidos</);
    vm.runInContext('QA_EQUIPA.app = true;', app.__ctx);
    assert.match(app.qaHtmlIr(T('Q1', app1)), /qa-ir-onde">Abre a app: o ecrã procura-se lá\.</);
  });
});

describe('ir para a página (KAN-215)', () => {
  /* A lista com os tickets dados, a app no dev, as janelas a fingir, e as idas registadas.
     Recebe: ts — os tickets. Devolve: {idas, avisos}. */
  function preparar(ts) {
    app.CW.ambiente = 'percurso';
    vm.runInContext('qaLista.tickets = __ts; tab = "dashboard"; setPage = "";', Object.assign(app.__ctx, { __ts: ts }));
    janelasFalsas(app, 'render', 'save');
    const idas = [], avisos = [];
    app.toast = (m) => avisos.push(m);
    app.fecharTodas = () => { app.modalStack.length = 0; idas.push(['fecharTodas']); };
    app.go = (id) => { idas.push(['go', id]); if (id !== 'desligado') vm.runInContext('tab = ' + JSON.stringify(id) + '; setPage = "";', app.__ctx); };
    app.goSet = (p) => { idas.push(['goSet', p]); };
    // o imóvel H1, com a hipoteca L1, na base desta conta (o prop e o findLoan da app leem-na)
    limpar(app).properties.push({ id: 'H1', name: 'Casa da prova', loans: [{ id: 'L1' }] });
    app.propView = (id) => idas.push(['propView', id]);
    app.mortView = (p, l) => idas.push(['mortView', p, l]);
    return { idas, avisos };
  }

  test('na app: fecha as janelas, vai ao separador e abre a ficha', () => {
    const { idas } = preparar([T('Q1', { context: { ecra: { caminho: '/', tab: 'properties', ficha: { tipo: 'propModal', id: 'H1' } } } })]);
    app.modalStack.push({ el: {} });
    assert.equal(app.qaIrParaPagina('Q1'), true);
    igual(idas, [['fecharTodas'], ['go', 'properties'], ['propView', 'H1']]);
    assert.equal(app.modalStack.length, 0);
  });

  test('na app: a página das Definições, e a ficha de uma hipoteca com os dois ids', () => {
    const { idas } = preparar([
      T('Q1', { context: { ecra: { caminho: '/', tab: 'settings', pagina: 'categorias' } } }),
      T('Q2', { context: { ecra: { caminho: '/', tab: 'credits', ficha: { tipo: 'mortModal', id: 'H1', id2: 'L1' } } } }),
    ]);
    app.qaIrParaPagina('Q1');
    app.qaIrParaPagina('Q2');
    igual(idas, [['go', 'settings'], ['goSet', 'categorias'], ['go', 'credits'], ['mortView', 'H1', 'L1']]);
  });

  test('na app: a ficha que já não existe fica no separador e diz-se; o separador desligado fica onde está', () => {
    const { idas, avisos } = preparar([
      T('Q1', { context: { ecra: { caminho: '/', tab: 'properties', ficha: { tipo: 'propModal', id: 'H9' } } } }),
      T('Q2', { context: { ecra: { caminho: '/', tab: 'desligado', ficha: { tipo: 'propModal', id: 'H1' } } } }),
    ]);
    assert.equal(app.qaIrParaPagina('Q1'), false);
    assert.deepEqual(avisos, ['A ficha do imóvel já não existe nesta conta: ficaste em Imóveis.']);
    assert.equal(vm.runInContext('tab', app.__ctx), 'properties');
    assert.equal(app.qaIrParaPagina('Q2'), false);
    igual(idas, [['go', 'properties'], ['go', 'desligado']], 'nem abre a ficha por cima de outro separador');
  });

  test('para uma página ou o back office, e para a app fora dela: pelo endereço', () => {
    preparar([
      T('Q1', { context: { ecra: { caminho: '/guias/declarar-rendas', hash: '#perguntas' } } }),
      T('Q2', { context: { ecra: { pagina: 'Back office › Pedidos', hash: '#pedidos/9c58' } } }),
      T('Q3', { context: { ecra: { caminho: '/', tab: 'properties' } } }),
    ]);
    const antes = app.location.href, caminho = app.location.pathname;
    try {
      app.qaIrParaPagina('Q1');
      assert.equal(app.location.href, '/guias/declarar-rendas#perguntas');
      app.qaIrParaPagina('Q2');
      assert.equal(app.location.href, '/equipa#pedidos/9c58');
      // numa página pública (a pílula das páginas), a app pelo endereço
      vm.runInContext('globalThis.QA_PAGINAS = { ambiente: "dev" };', app.__ctx);
      app.location.pathname = '/guias';
      app.qaIrParaPagina('Q3');
      assert.equal(app.location.href, '/', 'fora da app, a app');
      // já lá estando (o mesmo caminho e o mesmo endereço), fica: só as janelas fecharam
      app.location.href = 'x';
      app.location.pathname = '/guias/declarar-rendas';
      app.location.hash = '#perguntas';
      app.qaIrParaPagina('Q1');
      assert.equal(app.location.href, 'x');
    } finally { app.location.href = antes; app.location.pathname = caminho; delete app.location.hash; }
  });

  test('um ticket sem sítio (ou que já saiu da lista) diz que não sabe, e fica', () => {
    const { idas, avisos } = preparar([T('Q1', { context: { ecra: {} } })]);
    assert.equal(app.qaIrParaPagina('Q1'), false);
    assert.equal(app.qaIrParaPagina('Q9'), false);
    assert.deepEqual(avisos, ['Este ticket não diz de que página fala.', 'Este ticket não diz de que página fala.']);
    igual(idas, []);
  });
});
