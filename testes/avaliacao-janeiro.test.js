// A Avaliação no princípio do ano (KAN-591): enquanto o ano não tem rendas, o
// resultado anual é o dos 12 meses anteriores, e o ecrã di-lo. Antes, a 1 de
// janeiro, um imóvel arrendado valia «0 €», «-100,0 %».
//
// As contas, à mão, com a rentabilidade de 5 % que a app conta sem outra
// escolha: o valor por rendimento é o resultado anual vezes 20.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor, relogioFixo, igual, perto } from './arnes.js';

const app = carregarApp({ hoje: '2027-01-01' });
const texto = (html) => html.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0\u202f]+/g, ' ');
const FRASE = 'Ainda sem rendas em 2027: o resultado anual é o dos últimos 12 meses, de jan 2026 a dez 2026.';

/* Põe a app num dia, com o ano acertado como no primeiro desenho dele.
   Recebe: dia — 'AAAA-MM-DD'. Devolve: nada. */
const noDia = (dia) => { app.Date = relogioFixo(dia); app.acertarAno(); };
let n = 0;
const mov = (kind, amount, date, propertyId) => app.db.transactions.push(app.normTx({ id: 'm' + (++n), kind, amount, date, propertyId: propertyId || 'p1', label: kind, category: kind === 'income' ? 'Rendas' : 'Impostos' }));
const conta = (pid) => app.metrics(app.YEAR, pid || 'p1', { share: true });
const mes = (m) => m.y + '-' + m.m;

describe('KAN-591: a Avaliação enquanto o ano não tem rendas', () => {
  // p1: 120 000 €, 600 € por mês em 2026 e um IMI de 300 € em dezembro; a renda de dezembro de 2025 já está fora
  beforeEach(() => {
    const db = limpar(app);
    app.definirServicosDesligados([]);
    app.repProp = ''; app.ownerFilter = '';
    db.properties.push(app.normProp({ id: 'p1', name: 'T2 Lisboa', value: 120000, purchase: 90000 }));
    mov('income', 600, '2025-12-31');
    for (let m = 1; m <= 12; m++) mov('income', 600, '2026-' + String(m).padStart(2, '0') + '-01');
    mov('expense', 300, '2026-12-15');
    noDia('2027-01-01');
  });
  afterEach(() => repor(app));

  test('a 1 e a 31 de janeiro: as rendas e as despesas de janeiro a dezembro de 2026', () => {
    for (const dia of ['2027-01-01', '2027-01-31']) {
      noDia(dia);
      const m = conta();
      perto(m.noiAnual, 6900);            // 12 × 600 − 300
      perto(m.cap, 0.0575);               // 6900 ÷ 120 000
      const v = app.valuationOf(m.noiAnual, m.value);
      perto(v.valuation, 138000); perto(v.diff, 0.15);
      igual([mes(m.doze[0]), mes(m.doze[11]), m.doze.length], ['2026-1', '2026-12', 12]);
      igual([m.income, m.op, m.noi, m.cf], [0, 0, 0, 0], 'as contas do ano continuam a ser as do ano');
    }
  });

  test('a 1 de fevereiro, ainda sem rendas: a janela anda um mês, e a despesa de janeiro entra nela', () => {
    mov('expense', 50, '2027-01-10');
    noDia('2027-01-31');
    perto(conta().noiAnual, 6900);        // janeiro está a meio: nem a renda nem a despesa dele
    noDia('2027-02-01');
    perto(conta().noiAnual, 6250);        // 11 × 600 − 300 − 50
    igual([mes(conta().doze[0]), mes(conta().doze[11])], ['2026-2', '2027-1']);
  });

  test('com a primeira renda do ano, a conta é a do ano, levada a 12 meses', () => {
    mov('income', 600, '2027-01-01'); mov('expense', 50, '2027-01-10');
    noDia('2027-01-31');
    perto(conta().noiAnual, 6600);        // (600 − 50) × 12
    assert.equal(conta().doze, null);
    noDia('2027-02-01');
    perto(conta().noiAnual, 3300);        // (600 − 50) × 12 ÷ 2
    assert.doesNotMatch(texto(app.portCard(null)) + app.reportText(), /Ainda sem rendas|12 meses de|com os últimos 12 meses/);
  });

  test('um contrato com três meses dá as três rendas que entraram', () => {
    app.db.transactions = app.db.transactions.filter((t) => t.date >= '2026-10-01' && t.kind === 'income');
    perto(conta().noiAnual, 1800);
    perto(app.valuationOf(conta().noiAnual, 120000).valuation, 36000);
  });

  test('sem rendas nos 12 meses, fica como estava', () => {
    app.db.transactions = []; mov('income', 600, '2025-12-31'); mov('expense', 300, '2026-12-15');
    igual([conta().noiAnual, conta().doze], [0, null]);
    mov('expense', 50, '2027-01-01');
    perto(conta().noiAnual, -600);        // −50 × 12
  });

  test('um ano que já acabou não muda', () => {
    const m = app.metrics(2025, 'p1', { share: true });
    igual([m.noiAnual, m.doze], [600, null]);
    igual(app.metrics(2024, 'p1', { share: true }).doze, null);
  });

  test('na quota de um proprietário, a regra é a mesma', () => {
    app.db.owners = [app.normPerson({ id: 'o1', name: 'Ana' }), app.normPerson({ id: 'o2', name: 'Rui' })];
    Object.assign(app.db.properties[0], { ownerIds: ['o1', 'o2'], ownerShares: { o1: 25, o2: 75 } });
    app.ownerFilter = 'o1';
    perto(conta().noiAnual, 1725);        // um quarto de 6900
    perto(conta().cap, 0.0575);
  });

  test('num grupo de imóveis também, com as despesas do grupo', () => {
    app.db.groups = [app.normGroup({ id: 'G', name: 'Lisboa', kind: 'prop', ids: ['p1'] })];
    app.db.transactions.push(app.normTx({ id: 'g1', kind: 'expense', amount: 100, date: '2026-06-01', groupId: 'G', label: 'Obra', category: 'Obras' }));
    perto(conta('g:G').noiAnual, 6800);
    assert.ok(texto(app.portCard('g:G')).includes(FRASE));
  });

  test('o ecrã e o texto partilhado dizem o período, e o valor deixa de ser 0 €', () => {
    const port = texto(app.portCard(null)), casa = texto(app.repCard(app.db.properties[0])), partilha = app.reportText();
    for (const t of [port, casa, texto(partilha)]) { assert.ok(t.includes(FRASE), t.slice(0, 300)); assert.match(t, /138 ?000 €/); assert.doesNotMatch(t, /-100,0/); }
    assert.match(port, /6 ?900 € 12 meses/, 'a linha da tabela');
    assert.match(port, /resultado dos últimos 12 meses, sem o crédito/, 'a Rentabilidade líquida');
    assert.match(casa, /6 ?900 € dos últimos 12 meses/, 'os indicadores');
    assert.match(partilha, /\(com os últimos 12 meses\)/, 'a linha do imóvel na partilha');
    assert.equal(app.evoValuation(app.db.properties[0], 'val').note, FRASE);
    assert.equal(app.evoRatio('cap', 'p1').note, FRASE);
  });

  test('com um imóvel com renda do ano e outro sem ela, só a linha do segundo usa os 12 meses', () => {
    app.db.properties.push(app.normProp({ id: 'p2', name: 'T1 Porto', value: 100000 }));
    mov('income', 500, '2027-01-01', 'p2');
    assert.equal(conta('p2').doze, null); perto(conta('p2').noiAnual, 6000);
    perto(conta('p1').noiAnual, 6900);
    const html = app.avaTabela(app.db.properties, null);
    assert.equal(html.split('<div class="small">12 meses</div>').length - 1, 1);
    assert.match(texto(html), /Com «12 meses» por baixo: ainda sem rendas em 2027/);
  });
});
