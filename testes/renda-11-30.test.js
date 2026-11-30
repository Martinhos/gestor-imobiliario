// A renda paga em parte no «Registar as rendas em falta» de um contrato
// (KAN-129-9): o mês com uma renda paga só em parte (t.parcial, D115) já tem
// renda, e por isso não estava nas datas em falta — a janela do
// preenchimento (cloud/painel.js:fillAbrir) não o mostrava e o botão da
// ficha não o contava. Agora o resto em dívida entra no lugar do seu mês
// (planeados.js:linhasPorPreencher), com o valor que falta escrito e
// «· resto» no rótulo; registar cria a renda desse mês com esse valor, e o
// mês deixa de estar em dívida.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, limpar, repor } from './arnes.js';

const HOJE = '2026-11-30';
const tudo = carregarTudo({ hoje: HOJE });
afterEach(() => repor(tudo));

const copia = (x) => JSON.parse(JSON.stringify(x));
/* os espaços dos números à portuguesa (o Intl usa o fino e o duro) como espaços simples */
const N = (s) => String(s).replace(/[  ]/g, ' ');

/* Uma casa, um inquilino e um contrato de 800 €/mês, pago ao dia 1, desde
   01/02/2026: as rendas de fevereiro a agosto inteiras, a de setembro paga
   só com 500 € (parcial), outubro e novembro por pagar — o modelo «Renda
   paga em parte» do Lab, com as datas fixas. As janelas apanhadas e o que
   pinta e grava calado.
   Recebe: o (opcional) — {semParcial, end} para mudar o contrato.
   Devolve: {c, corpo} — o contrato e uma função que devolve a última janela. */
function base(o) {
  o = o || {};
  limpar(tudo);
  tudo.db.owners = [tudo.normPerson({ id: 'eu', name: 'Eu' })];
  tudo.db.tenants = [tudo.normPerson({ id: 'I1', name: 'Ricardo' })];
  tudo.db.properties = [tudo.normProp({ id: 'P1', name: 'T2 Olivais', use: 'investimento', ownerIds: ['eu'] })];
  const c = tudo.normContract({ id: 'C1', propertyId: 'P1', tenantIds: ['I1'], rent: 800, payDay: 1, start: '2026-02-01', end: o.end || '2028-01-31' });
  tudo.db.contracts = [c];
  tudo.db.recurring = [];
  tudo.db.transactions = [];
  for (let m = 2; m <= 8; m++) renda('2026-' + String(m).padStart(2, '0'), 800);
  if (!o.semParcial) renda('2026-09', 500, true);
  let ultima = '';
  tudo.openModal = (t, b, f) => { ultima = t + '|' + b + '|' + (f || ''); };
  ['save', 'buildNav', 'render', 'toast', 'closeModal', 'closeAllModals'].forEach((n) => { tudo[n] = () => {}; });
  tudo.CW.fillNext = () => {};
  tudo.syncContractRec(c);
  return { c, corpo: () => N(ultima) };
}

/* Regista uma renda do contrato C1.
   Recebe: mes — 'AAAA-MM'; valor — euros; parcial (opcional) — true para a
   resposta «Pagamento parcial»; extra (opcional) — campos a juntar.
   Devolve: o movimento. */
function renda(mes, valor, parcial, extra) {
  const t = tudo.normTx(Object.assign({ kind: 'income', label: 'Renda T2 Olivais', amount: valor, date: mes + '-01', periodo: mes,
    propertyId: 'P1', contractId: 'C1', category: 'Rendas', sub: 'Renda mensal' }, parcial ? { parcial: true } : {}, extra || {}));
  tudo.db.transactions.push(t);
  return t;
}

describe('as linhas da janela (planeados.js:linhasPorPreencher)', () => {
  test('o resto de setembro entra no lugar do seu mês, com 300 €, antes das duas que faltam inteiras', () => {
    const { c } = base();
    const r = tudo.ctRecOf(c);
    assert.equal(r.next, '2026-09-01', 'o planeado continua a pedir setembro');
    assert.deepEqual(copia(tudo.datasEmFalta(r)), ['2026-10-01', '2026-11-01'], 'setembro não é uma data em falta: já tem renda');
    assert.deepEqual(copia(tudo.linhasPorPreencher(r)), [
      { date: '2026-09-01', resto: { amount: 300, retencao: 0 } },
      { date: '2026-10-01', resto: null },
      { date: '2026-11-01', resto: null }]);
  });

  test('um mês pago por inteiro não aparece — nem o que duas rendas em parte completam', () => {
    const { c } = base();
    renda('2026-09', 300, true);
    const r = tudo.ctRecOf(c);
    const meses = tudo.linhasPorPreencher(r).map((l) => l.date.slice(0, 7));
    assert.deepEqual(copia(meses), ['2026-10', '2026-11']);
    assert.ok(!meses.includes('2026-08'), 'agosto, pago por inteiro, nunca');
  });

  test('o resto leva a retenção que o Confirmar lhe daria (recRestoDaRenda)', () => {
    const { c } = base({ semParcial: true });
    const r = tudo.ctRecOf(c);
    r.tx.amount = 600; r.tx.retencao = 200;
    renda('2026-09', 375, true, { retencao: 125 });
    const l = tudo.linhasPorPreencher(r)[0];
    assert.deepEqual(copia(l), { date: '2026-09-01', resto: { amount: 225, retencao: 75 } });
  });

  test('fora das rendas de contrato não há restos', () => {
    base();
    const r = tudo.normRec({ id: 'R9', name: 'Limpeza', every: 'month', next: '2026-09-05', tx: { kind: 'expense', label: 'Limpeza', amount: 30, propertyId: 'P1' } });
    assert.deepEqual(copia(tudo.recRestosEmDivida(r)), []);
    assert.ok(tudo.linhasPorPreencher(r).every((l) => l.resto === null));
  });
});

describe('o botão da ficha do contrato conta o resto', () => {
  test('«Registar as 3 rendas em falta», com o resto e as duas inteiras', () => {
    const { c } = base();
    const por = tudo.ctRendasPorRegistar(c);
    assert.deepEqual(copia(por.datas), ['2026-09-01', '2026-10-01', '2026-11-01']);
    assert.equal(por.recId, tudo.ctRecOf(c).id);
    assert.match(tudo.ctValoresDaFicha(c), /data-click="CW\.fillContrato\('C1'\)">Registar as 3 rendas em falta</);
  });

  test('só com o resto: «Registar a renda em falta»', () => {
    const { c } = base();
    renda('2026-10', 800); renda('2026-11', 800);
    tudo.syncContractRec(c);
    assert.deepEqual(copia(tudo.ctRendasPorRegistar(c).datas), ['2026-09-01']);
    assert.match(tudo.ctValoresDaFicha(c), />Registar a renda em falta</);
  });

  test('sem renda paga em parte, uma só em falta continua sem botão (é a do «Registar renda»)', () => {
    const { c } = base({ semParcial: true });
    renda('2026-09', 800); renda('2026-10', 800);
    tudo.syncContractRec(c);
    assert.equal(tudo.ctRendasPorRegistar(c).datas.length, 0);
  });

  test('o ⋯ da linha por confirmar conta-o no «Preencher N em falta»', () => {
    const { c } = base();
    const r = tudo.ctRecOf(c);
    assert.ok(tudo.pendMenuItens(r, true, true).some((x) => x.label === 'Preencher 3 em falta'));
  });

  test('a faixa «vem de trás» dos Planeados conta-o no total e no botão, e diz que entra também', () => {
    base();
    const antes = tudo.CW._esperaFim;
    tudo.CW._esperaFim = true;   // o estado já se sabe (espera.js:sabemosOEstado)
    tudo.recusaConfirmar = () => '';
    let f;
    try { f = N(tudo.recRetroFaixa()); } finally { tudo.CW._esperaFim = antes; }
    assert.match(f, /Registamos 2 movimentos de 800,00 € e o resto da renda paga só em parte \(1 900,00 €\)/);
    assert.match(f, /Em dívida: 300,00 € da renda de setembro \(pagos 500,00 € de 800,00 €\)<\/b>: entra também, com o valor do resto\./);
    assert.match(f, /data-click="CW\.fillMissed\('[^']+'\)">Registar os 3</);
  });
});

describe('a janela e o registar (cloud/painel.js)', () => {
  test('a janela: 3 linhas, a de setembro com 300 e «set 2026 · resto», as outras com 800, total 1 900,00 €', () => {
    const { corpo } = base();
    tudo.CW.fillContrato('C1');
    const h = corpo();
    assert.match(h, /^Preencher 3 períodos\|/);
    assert.match(h, /Vais registar <b>3<\/b> movimentos/);
    assert.match(h, /A renda paga só em parte entra com o que falta dela\./);
    assert.match(h, /<span>set 2026 · resto<\/span><input id="fill_v_0" [^>]*value="300"[^>]*aria-label="Valor do resto de set 2026"/);
    assert.match(h, /<span>out 2026<\/span><input id="fill_v_1" [^>]*value="800"/);
    assert.match(h, /<span>nov 2026<\/span><input id="fill_v_2" [^>]*value="800"/);
    assert.equal((h.match(/id="fill_v_\d+"/g) || []).length, 3);
    assert.match(h, /<b id="fill_total">1 900,00 €<\/b>/);
  });

  test('registar cria a renda de setembro com 300 € (periodo, «Estimativa», sem «parcial») e fecha a dívida', () => {
    const { c } = base();
    const r = tudo.ctRecOf(c);
    tudo.CW.doFillMissed(r.id);
    const est = tudo.db.transactions.filter((t) => (t.tags || []).includes('Estimativa'))
      .map((t) => [t.date, t.periodo, t.amount, !!t.parcial]).sort((a, b) => a[0].localeCompare(b[0]));
    assert.deepEqual(copia(est), [['2026-09-01', '2026-09', 300, false], ['2026-10-01', '2026-10', 800, false], ['2026-11-01', '2026-11', 800, false]]);
    const c2 = tudo.contract('C1'), r2 = tudo.ctRecOf(c2);
    assert.deepEqual(copia(tudo.ctRendasEmDivida(c2)), [], 'a ficha do contrato e a do inquilino já não têm nada por receber');
    assert.equal(tudo.recEmDivida(r2), null);
    assert.ok(!tudo.recPending().some((x) => x.id === r2.id), 'nem por confirmar (Planeados, sino)');
    assert.equal(r2.next, '2026-12-01');
    assert.equal(tudo.ctRendasPorRegistar(c2).datas.length, 0, 'o botão sai da ficha');
    assert.doesNotMatch(N(tudo.ctValoresDaFicha(c2)), /em dívida|Rendas por receber|em falta/);
  });

  test('o valor escrito no resto é o que se regista, e vazio deixa-o por registar', () => {
    const { c } = base();
    const r = tudo.ctRecOf(c);
    const campos = ['250', '', '800'].map((value) => ({ value }));
    const antes = tudo.document.querySelectorAll;
    tudo.document.querySelectorAll = (s) => (s === '#fill_lista input' ? campos : antes.call(tudo.document, s));
    try { tudo.CW.doFillMissed(r.id); } finally { tudo.document.querySelectorAll = antes; }
    const est = tudo.db.transactions.filter((t) => (t.tags || []).includes('Estimativa')).map((t) => [t.periodo, t.amount]);
    assert.deepEqual(copia(est), [['2026-09', 250], ['2026-11', 800]]);
    const xs = copia(tudo.ctRendasEmDivida(tudo.contract('C1')));
    assert.deepEqual(xs.map((x) => [x.mes, x.valor, x.divida]), [['2026-09', 50, true], ['2026-10', 800, false]],
      'sobram 50 € de setembro (dos 250 escritos) e outubro');
  });

  test('o resto com retenção regista a retenção dele', () => {
    const { c } = base({ semParcial: true });
    const r = tudo.ctRecOf(c);
    r.tx.amount = 600; r.tx.retencao = 200;
    renda('2026-09', 375, true, { retencao: 125 });
    tudo.CW.doFillMissed(r.id);
    const s = tudo.db.transactions.find((t) => t.periodo === '2026-09' && (t.tags || []).includes('Estimativa'));
    assert.equal(s.amount, 225);
    assert.equal(s.retencao, 75);
    assert.deepEqual(copia(tudo.ctRendasEmDivida(tudo.contract('C1'))), []);
  });

  test('só com o resto, a janela está no singular', () => {
    const { c, corpo } = base();
    renda('2026-10', 800); renda('2026-11', 800);
    tudo.syncContractRec(c);
    tudo.CW.fillContrato('C1');
    const h = corpo();
    assert.match(h, /^Preencher 1 período\|/);
    assert.match(h, /Vais registar <b>1<\/b> movimento de <b>[^<]+<\/b>, a <b>01\/09\/2026<\/b>, com o que falta da renda paga só em parte\. Muda o valor se foi outro; vazio, não se regista\./);
    assert.match(h, /<b id="fill_total">300,00 €<\/b>/);
  });

  test('num contrato terminado, o resto de uma renda paga em parte entra também', () => {
    const { c, corpo } = base({ semParcial: true, end: '2026-10-31' });
    tudo.db.transactions = tudo.db.transactions.filter((t) => t.periodo !== '2026-08');
    renda('2026-08', 600, true);
    tudo.syncContractRec(c);
    assert.equal(tudo.ctRecOf(c), undefined, 'terminado, sem planeado');
    assert.deepEqual(copia(tudo.ctRendasPorRegistar(c).datas), ['2026-08-01', '2026-09-01', '2026-10-01']);
    tudo.CW.fillContrato('C1');
    assert.match(corpo(), /<span>ago 2026 · resto<\/span><input id="fill_v_0" [^>]*value="200"/);
    tudo.CW.doFillContrato('C1');
    const ago = tudo.db.transactions.filter((t) => t.periodo === '2026-08').map((t) => t.amount).sort();
    assert.deepEqual(copia(ago), [200, 600]);
    assert.deepEqual(copia(tudo.ctRendasEmDivida(tudo.contract('C1'))), []);
  });
});
