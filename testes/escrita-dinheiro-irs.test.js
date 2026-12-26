// As palavras do dinheiro e do IRS: cada coisa tem um nome só e escreve-se da
// mesma maneira nos Movimentos, nos Planeados, nos Créditos, na Análise, nas
// Definições, no IRS e nas notificações do telemóvel. Cada teste chama a
// função que escreve o texto e confere o que a pessoa lê (a auditoria de
// textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const HOJE = '2026-12-10';
const app = carregarApp({ hoje: HOJE });
afterEach(() => repor(app));

/* O que se lê de um pedaço de HTML: sem etiquetas e com os espaços juntos.
   Recebe: html — o HTML. Devolve: o texto. */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();

/* Uma base com o imóvel P1 da Ana, e o que pinta e grava calado.
   Devolve: {avisos, perguntas, janelas} — o que os toasts disseram, as
   confirmações pedidas ({txt, sim}) e as janelas abertas ({t, b, gravar}). */
function monta() {
  limpar(app);
  app.modalStack.length = 0;
  app.localStorage.clear();
  app.db.owners = [app.normPerson({ id: 'ana', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Arroios', ownerIds: ['ana'], use: 'investimento' })];
  const o = { avisos: [], perguntas: [], janelas: [] };
  for (const n of ['render', 'buildNav', 'save', 'closeModal', 'closeAllModals']) app[n] = () => {};
  app.toast = (m) => { o.avisos.push(m); };
  app.confirmModal = (t, h, sim) => { o.perguntas.push({ txt: lido(h), sim }); };
  app.openModal = (t, b, f, gravar) => { o.janelas.push({ t, b: lido(b), gravar }); };
  return o;
}

/* Os lembretes que a app entrega ao telemóvel.
   Devolve: a lista de {title, text}. */
function lembretes() {
  let lista = null;
  app.setTimeout = (f) => { f(); return 1; };
  app.clearTimeout = () => {};
  app.window.Android = { scheduleReminders: (j) => { lista = JSON.parse(j); } };
  try { app.scheduleReminders(); } finally { delete app.window.Android; }
  return [...lista];
}

describe('KAN-287: as aspas são as angulares, «…»', () => {
  test('nas notificações de um planeado', () => {
    monta();
    app.db.recurring = [app.normRec({ id: 'R1', name: 'Condomínio', every: 'month', next: '2099-01-08', tx: { kind: 'expense', amount: 40, propertyId: 'P1' } })];
    assert.deepEqual(lembretes().map((x) => lido(x.text)), [
      '«Condomínio» (40,00 €) entrou hoje para os movimentos por confirmar.',
      '«Condomínio» (40,00 €) passou o prazo sem confirmação.']);
  });

  test('ao apagar um grupo e um modelo, e na conta dos saldos', () => {
    const o = monta();
    app.db.groups = [app.normGroup({ id: 'G1', name: 'Família', type: 'owner', memberIds: ['ana'] })];
    app.db.templates = [app.normTpl({ id: 'M1', name: 'Limpeza', kind: 'expense' })];
    app.delGroup('G1');
    app.delTpl('M1');
    assert.match(o.perguntas[0].txt, /^Apagar o grupo «Família»\?/);
    assert.equal(o.perguntas[1].txt, 'Apagar o modelo «Limpeza»?');
  });
});

describe('KAN-309: o género concorda com o que se nomeia', () => {
  test('silenciar um planeado diz «Silenciado», e a ficha dele também', () => {
    const o = monta();
    app.db.recurring = [app.normRec({ id: 'R1', name: 'Seguro', every: 'month', next: '2026-12-20', tx: { kind: 'expense', amount: 9, propertyId: 'P1' } })];
    app.skipRec('R1');
    assert.equal(o.avisos.pop(), 'Silenciado: fica em Planeados à espera de confirmação, sem avisos.');
    assert.match(lido(app.recFicha('R1')), /Em dia · silenciado/);
  });

  test('apagar o planeado da renda diz «Esta é a renda de um contrato.», e o da hipoteca fica como estava', () => {
    const o = monta();
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01' })];
    app.syncContractRec(app.contract('C1'));
    app.delRec(app.ctRecOf(app.contract('C1')).id);
    assert.match(o.perguntas[0].txt, /^Esta é a renda de um contrato\. Apagar deixa de a pedir todos os meses/);
  });

  test('o que se deduz fala do Modelo 2 no masculino', () => {
    monta();
    assert.match(lido(app.cartaoDoArt41()), /só se o contrato os incluir na renda e o Modelo 2 o disser/);
  });
});

describe('KAN-326: um contrato a correr está «em vigor»', () => {
  test('na Visão geral, no texto da Avaliação e nas Projeções sem contratos', () => {
    monta();
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01' })];
    app.db.transactions = [app.normTx({ kind: 'expense', category: 'Impostos', amount: 10, propertyId: 'P1', date: '2026-11-02' })];
    const vg = lido(app.vDashboard());
    assert.match(vg, /Imóveis · contratos em vigor 1 · 1/);
    assert.match(vg, /Contratos em vigor 1/);
    assert.match(app.reportText(), /Imóveis: 1 · contratos em vigor: 1/);
    app.db.contracts = [];
    assert.match(lido(app.vProjections()), /Nenhum contrato em vigor As projeções partem das rendas contratadas\./);
  });
});

describe('KAN-327: a entidade são «as Finanças» e o sítio é o «Portal das Finanças»', () => {
  test('num contrato declarado sem número, os avisos, a falta da linha e a lista de «A tratar» dizem o mesmo nome', () => {
    monta();
    app.fiscoAno = '2026';
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-01-01', fisco: { estado: 'declarado', finalidade: 'hp' } })];
    app.db.transactions = [app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1', propertyId: 'P1', date: '2026-03-08' })];
    const r = app.resumoFiscal(2026), l = r.linhas[0];
    assert.ok([...l.faltas].includes('n.º do contrato nas Finanças'), [...l.faltas].join('; '));
    assert.ok(r.avisos.some((a) => a.texto === 'Contrato Rua A: declarado às Finanças, sem o n.º do contrato'), r.avisos.map((a) => a.texto).join('\n'));
    const t = lido(app.vFisco());
    assert.doesNotMatch(t, /(?<!\()\bAT\b/, 'nenhuma «AT» na página do IRS');
    assert.match(t, /Falta: n\.º do contrato nas Finanças/);
    assert.match(app.fiscoQuadroResumoHtml(r, [l], '4.1', false), /<span class="badge red">N\.º do contrato<\/span>/, 'o selo da linha, ao lado do valor, vai curto');
  });

  test('com quem paga uma cedência identificado, a falta do número do contrato de arrendamento sai da linha', () => {
    monta();
    const l = { faltas: ['n.º do contrato nas Finanças', 'artigo matricial'] };
    app.fiscoPoePagador(l, { nif: '123456789', numero: '77', nome: 'Antenas' });
    assert.deepEqual([...l.faltas], ['artigo matricial']);
  });
});
