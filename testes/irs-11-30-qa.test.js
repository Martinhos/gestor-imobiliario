// Os botões que resolvem os avisos de «A tratar antes de entregar» no próprio
// sítio (KAN-183, KAN-184): o «É uma indemnização» do reembolso do seguro
// (fisco-avisos.js:fiscoAvEIndemnizacao), o «Confirmar as N» das despesas que
// a AT não aceita (fisco-avisos.js:fiscoAvConfirmarNaoAceites) e o «Fechar»
// dos avisos cinzentos, com o «Mostrar» que os devolve (fisco.js:fiscoAvJaVi,
// fisco.js:fiscoAvMostrarVistos, fisco.js:fiscoObrigacoesCard).

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2027-05-10' });
afterEach(() => repor(app));

const json = (x) => JSON.parse(JSON.stringify(x).replace(/[  ]/g, ' '));
let ultimo = null;
/* um movimento na base (no imóvel v1, por omissão)
   Recebe: extra — os campos.
   Devolve: o movimento normalizado. */
const mov = (extra) => {
  const t = app.normTx(Object.assign({ propertyId: 'v1', date: '2026-03-05' }, extra));
  app.db.transactions.push(t);
  return t;
};
/* o imóvel v1, da Ana, com os donos fora da app confirmados
   Recebe: extra — o que muda.
   Devolve: o imóvel normalizado. */
const imovel = (extra) => {
  const p = app.normProp(Object.assign({ id: 'v1', name: 'T2 Arroios', ownerIds: ['ana'], comproprietariosFora: [],
    freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651', fraction: 'A' }, extra || {}));
  app.db.properties.push(p);
  return p;
};
/* o contrato C1 no imóvel v1, declarado
   Recebe: extra — o que muda.
   Devolve: o contrato normalizado. */
const contrato = (extra) => {
  const c = app.normContract(Object.assign({ id: 'C1', name: 'C1', propertyId: 'v1', tenantIds: ['t1'], rent: 1000,
    start: '2026-01-01', active: true }, extra || {}, { fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hp',
    celebracao: '2025-12-15', comunicado: '2026-01-20' } }));
  app.db.contracts.push(c);
  return c;
};
/* as rendas do C1 em 2026, todos os meses */
const rendas = () => [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach((m) => mov({ kind: 'income', category: 'Rendas', sub: 'Renda mensal',
  amount: 1000, contractId: 'C1', date: '2026-' + String(m).padStart(2, '0') + '-05', periodo: '2026-' + String(m).padStart(2, '0'), recibo: true }));
/* os avisos de 2026 (da Ana) que casam com a expressão */
const avisos = (re) => json(app.resumoFiscal(2026, 'ana').avisos).filter((a) => re.test(a.texto));
/* corre o código de um botão (o data-click de um aviso) */
const correr = (codigo) => vm.runInContext(codigo, app.__ctx);

beforeEach(() => {
  limpar(app);
  ultimo = null;
  app.render = () => {}; app.buildNav = () => {}; app.save = () => {};
  app.toast = (m, o) => { ultimo = { m, o }; };
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }), app.normPerson({ id: 'bruno', name: 'Bruno' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
});

describe('KAN-183 — «É uma indemnização» no aviso do reembolso do seguro', () => {
  test('sem contrato para ligar: muda a categoria pelo id, grava, e o Anular repõe', () => {
    imovel();
    const t = mov({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 1215, date: '2026-06-10', label: 'Devolução Seguro' });
    const [a] = avisos(/^Reembolso do seguro de 2026:/);
    assert.ok(a, 'o aviso existe');
    assert.match(a.texto, /toca em «É uma indemnização», que lhe muda a Categoria para Rendas e a Subcategoria para Indemnização, e liga-a ao contrato/);
    assert.equal(a.acaoTexto, 'É uma indemnização');
    assert.equal(a.acaoToca, 'dados', 'sem contrato não abre nada');
    correr(a.acao);
    assert.equal(t.category, 'Rendas');
    assert.equal(t.sub, 'Indemnização');
    assert.match(ultimo.m, /^A receita passou a Rendas › Indemnização\.$/);
    assert.equal(ultimo.o.rotulo, 'Anular');
    ultimo.o.fn();
    assert.equal(t.category, 'Reembolsos');
    assert.equal(t.sub, 'Seguro');
    assert.equal(avisos(/Rendas › Indemnização|Reembolso do seguro/).length, 1, 'o aviso volta com o Anular');
  });

  test('com os nomes mudados na conta, vai à subcategoria certa e o texto diz os nomes de agora', () => {
    imovel();
    app.renameCat('catsIn', 'Rendas', 'Arrendamento');
    const t = mov({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 500, date: '2026-06-10', label: 'Seguradora' });
    const [a] = avisos(/^Reembolso do seguro de 2026:/);
    assert.match(a.texto, /que lhe muda a Categoria para Arrendamento e a Subcategoria para Indemnização/);
    correr(a.acao);
    assert.equal(t.category, 'Arrendamento');
    assert.equal(t.sub, 'Indemnização');
    assert.equal(app.txCatIrsId(t, true), 'rendas/indemnizacao');
  });

  test('com um contrato para ligar: abre o formulário já com a categoria mudada, sem gravar', () => {
    imovel(); contrato(); rendas();
    const t = mov({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 1200, date: '2026-06-10', label: 'Seguradora' });
    const [a] = avisos(/^Reembolso do seguro de 2026:/);
    assert.equal(a.acaoToca, 'camada');
    let aberto = null;
    app.openModal = () => {}; // o arnês não tem as janelas: basta saber que abriu e o que ficou no formulário
    const txModal = app.txModal;
    app.txModal = (o) => { aberto = o; txModal(o); };
    try { correr(a.acao); } finally { app.txModal = txModal; }
    assert.equal(aberto && aberto.id, t.id, 'abre a receita');
    assert.equal(t.category, 'Reembolsos', 'a base não muda antes do Guardar');
    assert.equal(app.tForm.category, 'Rendas');
    assert.equal(app.tForm.sub, 'Indemnização');
    assert.match(ultimo.m, /^Escolhe o contrato e guarda: a receita passa a Rendas › Indemnização\.$/);
  });

  test('com vários reembolsos, ou sem poder alterar a receita, não há o botão e diz-se onde se muda', () => {
    imovel();
    mov({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 500, date: '2026-06-10', label: 'Seguradora A' });
    mov({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 300, date: '2026-07-10', label: 'Seguradora B' });
    const [a] = avisos(/reembolsos do seguro de 2026/);
    assert.equal(a.acao, undefined);
    assert.match(a.texto, /muda-lhes a Categoria para Rendas e a Subcategoria para Indemnização \(Editar, na ficha de cada um\) e liga-os ao contrato/);
    limpar(app);
    app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
    imovel();
    const t = mov({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 500, date: '2026-06-10', label: 'Seguradora' });
    const pode = app.podeEditar;
    app.podeEditar = () => false;
    try {
      const [b] = avisos(/^Reembolso do seguro de 2026:/);
      assert.equal(b.acao, undefined);
      assert.match(b.texto, /\(Editar, na ficha dela\)/);
      correr(`fiscoAvEIndemnizacao('${t.id}')`);
      assert.equal(t.category, 'Reembolsos', 'quem não pode não muda');
    } finally { app.podeEditar = pode; }
  });

  test('no formulário, a dica de uma receita em Reembolsos › Seguro diz os dois campos que a passam a indemnização', () => {
    imovel();
    const h = app.txDicaDaReceita(app.normTx({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 500, date: '2026-06-10', propertyId: 'v1' }));
    assert.match(h, /muda a Categoria para Rendas e a Subcategoria para Indemnização, e liga-a ao contrato\. Se pagou uma despesa \(uma reparação\), não é rendimento: abate o reembolso a essa despesa/);
    app.renameCat('catsIn', 'Rendas', 'Arrendamento');
    assert.match(app.txDicaDaReceita(app.normTx({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount: 500, date: '2026-06-10', propertyId: 'v1' })),
      /muda a Categoria para Arrendamento e a Subcategoria para Indemnização/);
  });
});

describe('KAN-184 — «Confirmar as N» no aviso das despesas que não contam', () => {
  const despesas = () => {
    imovel(); contrato(); rendas();
    return [
      mov({ kind: 'expense', category: 'Seguros', sub: 'Multirriscos', label: 'Seguro multirriscos', amount: 180, date: '2026-03-10' }),
      mov({ kind: 'expense', category: 'Manutenção e reparações', sub: 'Eletrodomésticos', label: 'Reparação da máquina', amount: 90, date: '2026-05-10' }),
      mov({ kind: 'expense', category: 'Serviços profissionais', sub: 'Avaliação', label: 'Avaliação', amount: 40, date: '2026-06-02', irsCol: '' }),
    ];
  };

  test('confirma as que posso alterar: ficam «Não dedutível», o aviso sai, os gastos não mudam e o Anular repõe', () => {
    const ds = despesas();
    const antes = json(app.resumoFiscal(2026, 'ana').gastos || null);
    const [a] = avisos(/não contam nos gastos/);
    assert.equal(a.nivel, 'info');
    assert.equal(a.acaoTexto, 'Confirmar as 3');
    assert.match(a.texto, /Se estão certas, confirma-as: cada uma fica com a coluna «Não dedutível» escolhida e sai daqui \(muda-se na ficha de cada uma\)$/);
    correr(a.acao);
    assert.deepEqual(ds.map((t) => t.irsCol), ['nao', 'nao', 'nao']);
    assert.equal(avisos(/não contam nos gastos/).length, 0, 'o aviso sai');
    assert.deepEqual(json(app.resumoFiscal(2026, 'ana').gastos || null), antes, 'os gastos da Declaração são os mesmos');
    assert.match(ultimo.m, /^3 despesas confirmadas: não contam nos gastos\.$/);
    ultimo.o.fn();
    assert.deepEqual(ds.map((t) => t.irsCol || ''), ['', '', '']);
    assert.equal(avisos(/não contam nos gastos/).length, 1, 'volta com o Anular');
  });

  test('uma despesa nova dessas traz o aviso de volta, só com ela', () => {
    despesas();
    correr(avisos(/não contam nos gastos/)[0].acao);
    mov({ kind: 'expense', category: 'Serviços profissionais', sub: 'Notário e registos', label: 'Registo predial', amount: 70, date: '2026-08-01' });
    const [a] = avisos(/não conta nos gastos/);
    assert.match(a.texto, /^Despesa de 2026 que não conta nos gastos: Registo predial, 70 €\./);
    assert.equal(a.acaoTexto, 'Confirmar');
    assert.match(a.texto, /Se está certa, confirma-a: fica com a coluna «Não dedutível» escolhida e sai daqui \(muda-se na ficha dela\)$/);
  });

  test('as que não posso alterar ficam, o toast diz porquê; sem nenhuma minha não há o botão', () => {
    const ds = despesas();
    const pode = app.podeEditar;
    app.podeEditar = (pid, acao, t) => !(t && t.id === ds[0].id);
    try {
      correr(avisos(/não contam nos gastos/)[0].acao);
      assert.deepEqual(ds.map((t) => t.irsCol || ''), ['', 'nao', 'nao']);
      assert.match(ultimo.m, /^2 despesas confirmadas: não contam nos gastos\. Outra foi registada por outra pessoa: só ela a pode confirmar\.$/);
      app.podeEditar = () => false;
      const [a] = avisos(/não conta nos gastos/);
      assert.equal(a.acao, undefined, 'sem nenhuma minha, sem o botão');
      assert.doesNotMatch(a.texto, /confirma-a/);
    } finally { app.podeEditar = pode; }
  });
});

describe('KAN-184, KAN-263 — «Fechar» nos avisos cinzentos', () => {
  /* um cartão «A tratar» com estes avisos */
  const cartao = (avs) => app.fiscoObrigacoesCard({ ano: 2026, avisos: avs }, false);
  const cinzento = { texto: 'Um aviso que só diz', abrir: '', toca: '', nivel: 'info' };
  const ambar = { texto: 'Um aviso a tratar', abrir: '', toca: '', nivel: 'aviso' };
  const comAcao = { texto: 'Um cinzento com botão', abrir: '', toca: '', nivel: 'info', acao: 'fazer()', acaoTexto: 'Fazer', acaoToca: 'dados' };

  test('só os cinzentos sem ação levam o «Fechar»', () => {
    const h = cartao([ambar, cinzento, comAcao]);
    assert.equal((h.match(/>Fechar</g) || []).length, 1);
    assert.doesNotMatch(h, /Já vi/, 'KAN-263: o botão diz o que faz');
    assert.match(h, new RegExp('data-click="fiscoAvJaVi\\(\'' + app.fiscoAvChaveVisto(2026, cinzento) + '\'\\)">Fechar<'));
  });

  test('o «Fechar» esconde-o, tira-o da numeração e da contagem, e o «Mostrar» devolve-o', () => {
    correr(`fiscoAvJaVi('${app.fiscoAvChaveVisto(2026, cinzento)}')`);
    assert.equal(ultimo.o.rotulo, 'Anular');
    const h = cartao([cinzento, ambar]);
    assert.doesNotMatch(h, /Um aviso que só diz/);
    assert.match(h, /fis-num">1<\/span><p>Um aviso a tratar/);
    assert.match(h, /Em 2026: 1 por tratar/);
    assert.match(h, /1 aviso fechado<\/span><button[^>]*data-click="fiscoAvMostrarVistos\(2026\)">Mostrar</);
    correr('fiscoAvMostrarVistos(2026)');
    assert.match(cartao([cinzento, ambar]), /Um aviso que só diz/);
  });

  test('KAN-191: o «Fechar» e o «Mostrar» são botões com contorno, como os outros do cartão, e não fantasmas', () => {
    const h = cartao([cinzento, ambar]);
    assert.match(h, /<button type="button" class="btn sm" data-toca="dados" data-click="fiscoAvJaVi\([^)]*\)">Fechar<\/button>/);
    correr(`fiscoAvJaVi('${app.fiscoAvChaveVisto(2026, cinzento)}')`);
    assert.match(cartao([cinzento, ambar]), /<button type="button" class="btn sm" data-toca="dados" data-click="fiscoAvMostrarVistos\(2026\)">Mostrar<\/button>/);
    assert.doesNotMatch(cartao([cinzento, ambar]) + h, /class="btn sm ghost"/, 'nenhum fantasma no cartão «A tratar»');
    ultimo.o.fn();
  });

  test('volta quando o texto muda; noutro ano não conta; o Anular devolve-o', () => {
    correr(`fiscoAvJaVi('${app.fiscoAvChaveVisto(2026, cinzento)}')`);
    assert.match(cartao([{ ...cinzento, texto: 'Um aviso que só diz, agora com mais uma despesa' }]), /agora com mais uma despesa/);
    assert.match(app.fiscoObrigacoesCard({ ano: 2025, avisos: [cinzento] }, false), /Um aviso que só diz/);
    ultimo.o.fn();
    assert.match(cartao([cinzento]), /Um aviso que só diz/);
  });

  test('todos fechados: sem o texto de «nada em falta», com a linha do Mostrar; as marcas antigas saem', () => {
    app.db.settings.avisosVistos = { '2020:id_00000000aaaaaaaa': true, '2025:id_00000000bbbbbbbb': true };
    correr(`fiscoAvJaVi('${app.fiscoAvChaveVisto(2026, cinzento)}')`);
    assert.deepEqual(Object.keys(app.db.settings.avisosVistos).sort(), ['2025:id_00000000bbbbbbbb', app.fiscoAvChaveVisto(2026, cinzento)].sort(),
      'as de mais de três anos saem');
    const h = cartao([cinzento]);
    assert.doesNotMatch(h, /A app não encontrou nada em falta/);
    assert.match(h, /1 aviso fechado/);
    correr("fiscoAvJaVi('nada')");
    assert.equal(Object.keys(app.db.settings.avisosVistos).length, 2, 'uma marca mal formada não entra');
  });

  test('o PDF, o CSV e o texto continuam com todos (o r.avisos não muda)', () => {
    imovel(); contrato(); rendas();
    mov({ kind: 'expense', category: 'Seguros', sub: 'Multirriscos', label: 'Seguro multirriscos', amount: 180, date: '2026-03-10' });
    app.podeEditar = () => false;
    const [a] = avisos(/não conta nos gastos/);
    correr(`fiscoAvJaVi('${app.fiscoAvChaveVisto(2026, a)}')`);
    assert.equal(avisos(/não conta nos gastos/).length, 1);
  });
});
