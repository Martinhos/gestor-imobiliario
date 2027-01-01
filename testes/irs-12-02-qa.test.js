// O aviso do reembolso do seguro em «A tratar antes de entregar» (KAN-183,
// 2026-12-02): «Porquê uma indemnização? E se eu não quiser classificar
// assim?». O texto diz primeiro porque pergunta — o imóvel tem seguro de renda,
// com o prémio, ou a app não sabe o que o seguro pagou — e põe as duas
// hipóteses lado a lado (fisco-avisos.js:fiscoAvTextoDoSeguro); o «Fechar»
// esconde os reembolsos do aviso, por pessoa e por movimento, com «Anular», e
// o «Mostrar» devolve-os (fisco.js:fiscoAvNaoE, fisco.js:fiscoAvMostrarVistos,
// fisco.js:fiscoObrigacoesCard). A receita não muda, e a Declaração também não.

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
/* um imóvel da Ana, com os donos fora da app confirmados
   Recebe: extra — o que muda (o id, o nome).
   Devolve: o imóvel normalizado. */
const imovel = (extra) => {
  const p = app.normProp(Object.assign({ id: 'v1', name: 'T2 Arroios', ownerIds: ['ana'], comproprietariosFora: [],
    freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651', fraction: 'A' }, extra || {}));
  app.db.properties.push(p);
  return p;
};
/* o contrato C1 no imóvel v1, declarado, com as rendas de 2026 */
const contratoComRendas = () => {
  app.db.contracts.push(app.normContract({ id: 'C1', name: 'C1', propertyId: 'v1', tenantIds: ['t1'], rent: 1000, start: '2026-01-01', active: true,
    fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hp', celebracao: '2025-12-15', comunicado: '2026-01-20' } }));
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].forEach((m) => mov({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 1000, contractId: 'C1',
    date: '2026-' + String(m).padStart(2, '0') + '-05', periodo: '2026-' + String(m).padStart(2, '0'), recibo: true }));
};
/* um reembolso do seguro em 2026 */
const reembolso = (label, amount, extra) => mov(Object.assign({ kind: 'income', category: 'Reembolsos', sub: 'Seguro', amount, date: '2026-06-10', label }, extra || {}));
const resumo = () => app.resumoFiscal(2026, 'ana');
/* os avisos do seguro de 2026 (da Ana) */
const doSeguro = () => json(resumo().avisos).filter((a) => /reembolsos? do seguro de 2026/i.test(a.texto));
/* o cartão «A tratar» deste resumo */
const cartao = () => app.fiscoObrigacoesCard(resumo(), false);
/* os rótulos dos botões de um aviso no cartão, pela ordem */
const rotulos = (h, texto) => {
  const i = h.indexOf(texto);
  assert.ok(i >= 0, 'o aviso está no cartão');
  const fim = h.indexOf('<div class="fis-ob">', i);
  return [...h.slice(i, fim < 0 ? undefined : fim).matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
};
/* corre o código de um botão (o data-click de um aviso) */
const correr = (codigo) => vm.runInContext(codigo, app.__ctx);

beforeEach(() => {
  limpar(app);
  ultimo = null;
  app.render = () => {}; app.buildNav = () => {}; app.save = () => {};
  app.toast = (m, o) => { ultimo = { m, o }; };
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
});

describe('KAN-183 — o aviso diz primeiro porque pergunta, com as duas hipóteses lado a lado', () => {
  test('sem seguro de renda: a app não sabe o que o seguro pagou; depois as rendas e a despesa, sem empurrar para uma', () => {
    imovel();
    reembolso('Devolução Seguro', 1215);
    const [a] = doSeguro();
    assert.equal(a.texto, 'Reembolso do seguro de 2026: Devolução Seguro, 1 215 €. A app não sabe o que o seguro pagou, e isso muda o IRS. '
      + 'Se pagou rendas que não recebeste (um seguro de renda), é uma indemnização e declara-se (natureza 05): '
      + 'toca em «É uma indemnização», que lhe muda a Categoria para Rendas e a Subcategoria para Indemnização, e liga-a ao contrato. '
      + 'Se pagou uma despesa (uma reparação), não é rendimento: toca em «Fechar» e abate o reembolso a essa despesa (diminui-lhe o valor) — só conta o que pagaste de facto (CIRS art. 41.º n.º 1)');
    const porque = a.texto.indexOf('não sabe o que o seguro pagou'), rendas = a.texto.indexOf('Se pagou rendas'), despesa = a.texto.indexOf('Se pagou uma despesa');
    assert.ok(porque > 0 && porque < rendas && rendas < despesa, 'o porquê vem antes das duas hipóteses');
    assert.equal((a.texto.match(/toca em «/g) || []).length, 2, 'as duas respostas lado a lado, cada uma com o seu botão');
    assert.doesNotMatch(a.texto, /\(s\)/);
  });

  test('com seguro de renda: diz o imóvel e o prémio pago, e por isso pode ser a indemnização', () => {
    imovel();
    mov({ kind: 'expense', category: 'Seguros', sub: 'Renda garantida', amount: 310.5, date: '2025-12-15', label: 'Prémio' });
    reembolso('Seguradora', 3000);
    const [a] = doSeguro();
    assert.match(a.texto, /^Reembolso do seguro de 2026: Seguradora, 3 000 €\. O imóvel T2 Arroios tem seguro de renda \(o prémio de 310,50 €, pago a 15\/12\/2025\), por isso este reembolso pode ser a indemnização das rendas\. /);
    assert.match(a.texto, /\. Se o seguro pagou rendas que não recebeste, é uma indemnização e declara-se \(natureza 05\): toca em «É uma indemnização»/);
    assert.match(a.texto, /\. Se pagou uma despesa \(uma reparação\), não é rendimento: toca em «Fechar» e abate o reembolso a essa despesa \(diminui-lhe o valor\)/);
    assert.doesNotMatch(a.texto, /um seguro de renda\)/, 'com o seguro de renda à vista, não se repete');
    // dois prémios (o do ano e o do anterior): o mais recente
    mov({ kind: 'expense', category: 'Seguros', sub: 'Renda garantida', amount: 320, date: '2026-12-10', label: 'Prémio 2027' });
    assert.match(doSeguro()[0].texto, /tem seguro de renda \(o último prémio, de 320 €, pago a 10\/12\/2026\), por isso/);
  });

  test('vários reembolsos: o total, as duas hipóteses no plural, e o «Fechar» para quando nenhum é indemnização', () => {
    imovel();
    const a1 = reembolso('Seguradora A', 500), a2 = reembolso('Seguradora B', 300, { date: '2026-07-10' });
    const [a] = doSeguro();
    assert.match(a.texto, /^2 reembolsos do seguro de 2026 \(800 €\): Seguradora A, 500 €; Seguradora B, 300 €\. A app não sabe o que o seguro pagou, e isso muda o IRS\. /);
    assert.match(a.texto, /Os que pagaram rendas que não recebeste \(um seguro de renda\) são indemnizações e declaram-se \(natureza 05\): muda-lhes a Categoria para Rendas e a Subcategoria para Indemnização \(Editar, na ficha de cada um\) e liga-os ao contrato\. /);
    assert.match(a.texto, /Os que pagaram uma despesa \(uma reparação\) não são rendimento: abate cada um à despesa que pagou \(diminui-lhe o valor\) — só conta o que pagaste de facto \(CIRS art\. 41\.º n\.º 1\)\. Se nenhum é uma indemnização, toca em «Fechar»$/);
    assert.equal(a.acao, undefined, 'com vários, sem o «É uma indemnização»');
    assert.equal(a.acao2, `fiscoAvNaoE(2026,'${a1.id},${a2.id}')`);
    assert.equal(a.acao2Aria, 'Fechar o aviso: nenhum é uma indemnização');
  });

  test('com seguro de renda em imóveis diferentes, sem nome nem prémio', () => {
    imovel(); imovel({ id: 'v2', name: 'T1 Graça', matrix: '4652' });
    mov({ kind: 'expense', category: 'Seguros', sub: 'Renda garantida', amount: 300, date: '2026-01-15' });
    mov({ kind: 'expense', category: 'Seguros', sub: 'Renda garantida', amount: 200, date: '2026-01-15', propertyId: 'v2' });
    reembolso('Seguradora A', 500); reembolso('Seguradora B', 300, { propertyId: 'v2' });
    assert.match(doSeguro()[0].texto, /\. Há seguro de renda nos imóveis deles, por isso podem ser a indemnização das rendas\. Os que pagaram rendas que não recebeste são indemnizações/);
  });

  test('um reembolso de um grupo de imóveis, com seguro de renda num deles: «Um dos imóveis dele»', () => {
    imovel(); imovel({ id: 'v2', name: 'T1 Graça', matrix: '4652' });
    app.db.groups = [{ id: 'g1', kind: 'properties', name: 'Lisboa', ids: ['v1', 'v2'] }];
    mov({ kind: 'expense', category: 'Seguros', sub: 'Renda garantida', amount: 300, date: '2026-01-15' });
    reembolso('Seguradora', 900, { propertyId: '', groupId: 'g1' });
    const [a] = doSeguro();
    assert.ok(a, 'o aviso existe');
    assert.match(a.texto, /^Reembolso do seguro de 2026: Seguradora, 900 €\. Um dos imóveis dele tem seguro de renda, por isso este reembolso pode ser a indemnização das rendas\. /);
  });
});

describe('KAN-183 — «Fechar» esconde, «Anular» repõe, «Mostrar» devolve', () => {
  test('esconde o reembolso do aviso por movimento, sem mudar a receita nem a Declaração', () => {
    imovel(); contratoComRendas();
    const t = reembolso('Devolução Seguro', 1215);
    const antes = json(Object.assign({}, resumo(), { avisos: null }));
    const [a] = doSeguro();
    correr(a.acao2);
    assert.equal(ultimo.m, 'Reembolso escondido do aviso: a receita fica como está.');
    assert.equal(ultimo.o.rotulo, 'Anular');
    assert.deepEqual(Object.keys(app.db.settings.avisosVistos), ['2026:nao_' + t.id], 'a marca é do movimento, nas definições da conta');
    assert.equal(t.category, 'Reembolsos'); assert.equal(t.sub, 'Seguro');
    assert.deepEqual(json(Object.assign({}, resumo(), { avisos: null })), antes, 'a Declaração conta-o como antes');
    const [b] = doSeguro();
    assert.equal(b.escondido, true, 'o PDF, o CSV e o texto levam-no');
    assert.equal(b.acao, undefined); assert.equal(b.acao2, undefined);
    const h = cartao();
    assert.doesNotMatch(h, /Devolução Seguro/, 'sai da lista');
    assert.match(h, /1 aviso fechado<\/span><button[^>]*data-click="fiscoAvMostrarVistos\(2026\)">Mostrar</);
    ultimo.o.fn();
    assert.deepEqual(Object.keys(app.db.settings.avisosVistos), []);
    assert.match(cartao(), /Devolução Seguro/, 'o Anular repõe');
  });

  test('o «Mostrar» devolve-o, com os dois botões outra vez', () => {
    imovel();
    reembolso('Devolução Seguro', 1215);
    correr(doSeguro()[0].acao2);
    assert.doesNotMatch(cartao(), /Devolução Seguro/);
    correr('fiscoAvMostrarVistos(2026)');
    const h = cartao();
    assert.match(h, /Devolução Seguro/);
    assert.deepEqual(rotulos(h, 'Devolução Seguro'), ['É uma indemnização', 'Fechar', 'Abrir movimento']);
  });

  test('um reembolso novo aparece sozinho; os já escondidos ficam escondidos', () => {
    imovel();
    reembolso('Seguradora A', 500);
    correr(doSeguro()[0].acao2);
    const n = reembolso('Seguradora B', 300, { date: '2026-08-01' });
    const vistos = doSeguro().filter((a) => !a.escondido), escondidos = doSeguro().filter((a) => a.escondido);
    assert.equal(vistos.length, 1);
    assert.match(vistos[0].texto, /^Reembolso do seguro de 2026: Seguradora B, 300 €\./);
    assert.equal(vistos[0].acao2, `fiscoAvNaoE(2026,'${n.id}')`, 'o «Fechar» é só dele');
    assert.match(escondidos[0].texto, /^Reembolso do seguro de 2026: Seguradora A, 500 €\./);
    const h = cartao();
    assert.match(h, /Seguradora B/);
    assert.doesNotMatch(h, /Seguradora A/);
    assert.match(h, /1 aviso fechado/);
  });

  test('com vários, esconde todos os que o aviso lista e diz quantos; o Anular repõe-nos', () => {
    imovel();
    reembolso('Seguradora A', 500); reembolso('Seguradora B', 300, { date: '2026-07-10' }); reembolso('Seguradora C', 200, { date: '2026-09-10' });
    correr(doSeguro()[0].acao2);
    assert.equal(ultimo.m, '3 reembolsos escondidos do aviso: as receitas ficam como estão.');
    assert.equal(Object.keys(app.db.settings.avisosVistos).length, 3);
    assert.doesNotMatch(cartao(), /Seguradora/);
    ultimo.o.fn();
    assert.match(cartao(), /3 reembolsos do seguro de 2026/);
  });

  test('com seguro de renda, o mesmo; noutro ano não conta; uma marca mal formada não entra', () => {
    imovel();
    mov({ kind: 'expense', category: 'Seguros', sub: 'Renda garantida', amount: 300, date: '2026-01-15' });
    const t = reembolso('Seguradora', 3000);
    correr(doSeguro()[0].acao2);
    assert.doesNotMatch(cartao(), /Seguradora/);
    assert.equal(app.fiscoAvNaoEscondido(2025, t.id), false);
    correr(`fiscoAvNaoE(2026,'x y,<b>')`);
    correr(`fiscoAvNaoE('ano','${t.id}')`);
    assert.deepEqual(Object.keys(app.db.settings.avisosVistos), ['2026:nao_' + t.id]);
  });

  test('as marcas de mais de três anos saem; as dos cinzentos ficam', () => {
    imovel();
    app.db.settings.avisosVistos = { '2020:nao_velho': true, '2025:id_00000000bbbbbbbb': true };
    const t = reembolso('Seguradora', 500);
    correr(doSeguro()[0].acao2);
    assert.deepEqual(Object.keys(app.db.settings.avisosVistos).sort(), ['2025:id_00000000bbbbbbbb', '2026:nao_' + t.id].sort());
  });
});

describe('KAN-183 — os botões no cartão', () => {
  test('um reembolso meu: «É uma indemnização» (primário), «Fechar» (secundário), e o que abre no fim', () => {
    imovel();
    const t = reembolso('Devolução Seguro', 1215);
    const h = cartao();
    assert.deepEqual(rotulos(h, 'Devolução Seguro'), ['É uma indemnização', 'Fechar', 'Abrir movimento']);
    assert.match(h, new RegExp(`<button type="button" class="btn sm" data-toca="dados" aria-label="Fechar o aviso: não é uma indemnização" data-click="fiscoAvNaoE\\(2026,'${t.id}'\\)">Fechar</button>`));
    assert.match(h, /class="btn sm primary"[^>]*>É uma indemnização</);
    assert.equal((h.match(/fiscoAvJaVi/g) || []).length, 0, 'um aviso com respostas só tem o «Fechar» dele');
  });

  test('sem o «É uma indemnização» (vários, ou uma receita de outra pessoa), o «Fechar» fica sozinho, à frente do que abre', () => {
    imovel();
    reembolso('Seguradora A', 500); reembolso('Seguradora B', 300, { date: '2026-07-10' });
    assert.deepEqual(rotulos(cartao(), '2 reembolsos do seguro'), ['Fechar', 'Ver os movimentos']);
    limpar(app);
    app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
    imovel();
    reembolso('Devolução Seguro', 1215);
    const pode = app.podeEditar;
    app.podeEditar = () => false;
    try {
      const [a] = doSeguro();
      assert.equal(a.acao, undefined);
      assert.match(a.texto, /\(Editar, na ficha dela\)/);
      assert.deepEqual(rotulos(cartao(), 'Devolução Seguro'), ['Fechar', 'Abrir movimento']);
      correr(a.acao2);
      assert.doesNotMatch(cartao(), /Devolução Seguro/, 'esconde para mim, mesmo sem a poder mudar');
    } finally { app.podeEditar = pode; }
  });

  test('o aviso escondido não conta na contagem do título nem na numeração', () => {
    imovel();
    reembolso('Devolução Seguro', 1215);
    const conta = (h) => (h.match(/fis-num">\d+</g) || []).length;
    const antes = conta(cartao());
    correr(doSeguro()[0].acao2);
    assert.equal(conta(cartao()), antes - 1);
  });
});
