// O que se lê nos Movimentos, nos Planeados e nos primeiros passos: as rendas
// em atraso contam-se uma a uma, um mês deixado vazio fica por pagar, e cada
// coisa tem um nome só (a auditoria de textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarApp, carregarTudo, limpar, repor, igual } from './arnes.js';
import { ambiente, conta, casa, registo } from './lib/api.js';
import { atrasosPorPessoa, datasEmAtraso } from '../worker/src/lib/avisos-atraso.js';

const HOJE = '2026-12-10';
const app = carregarTudo({ hoje: HOJE });
afterEach(() => repor(app));
const base = carregarApp({ hoje: HOJE });
afterEach(() => repor(base));

const ESP = String.fromCharCode(160);
/* o texto que se lê num HTML: sem etiquetas, com os espaços normais */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').split(ESP).join(' ').replace(/\s+/g, ' ').trim();

/* Uma base com o imóvel P1, sem cargos, e o que pinta e grava calado. Os
   avisos ficam em a.__avisos.
   Recebe: a — o contexto.
   Devolve: nada. */
function monta(a) {
  limpar(a);
  a.definirServicosDesligados([]);
  if (a.CW) { a.CW.cargos = {}; a.CW.user = null; a.CW._fillQueue = []; a.CW._pulled = true; }
  a.modalStack.length = 0;
  a.localStorage.clear();
  a.db.owners = [a.normPerson({ id: 'eu', name: 'Eu' })];
  a.db.properties = [a.normProp({ id: 'P1', name: 'T2 Arroios', ownerIds: ['eu'], use: 'investimento' })];
  a.__avisos = [];
  ['render', 'buildNav', 'save', 'closeAllModals', 'closeModal'].forEach((n) => { a[n] = () => {}; });
  a.toast = (m) => { a.__avisos.push(m); };
  a.avisoComVer = (m) => { a.__avisos.push(m); };
}

/* Um contrato de 600 € desde 01/10/2026, com renda ao dia 8, e o planeado dele.
   Recebe: a — o contexto; extra (opcional) — campos do contrato.
   Devolve: {c, r}. */
function contrato(a, extra) {
  const c = a.normContract(Object.assign({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01', payDay: 8 }, extra));
  a.db.contracts = [c];
  a.syncContractRec(c);
  return { c, r: a.ctRecOf(c) };
}

/* A renda de um mês do contrato C1, registada.
   Recebe: a — o contexto; mes — 'AAAA-MM'; extra (opcional) — campos do movimento.
   Devolve: nada. */
function renda(a, mes, extra) {
  a.db.transactions.push(a.normTx(Object.assign({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1',
    propertyId: 'P1', date: mes + '-08', periodo: mes }, extra)));
}

/* Um planeado de despesa no P1.
   Recebe: a — o contexto; extra — os campos que mudam.
   Devolve: o planeado. */
function despesa(a, extra) {
  const r = a.normRec(Object.assign({ id: 'R1', name: 'Obra', every: 'once', next: '2026-12-01',
    tx: { kind: 'expense', category: 'Manutenção', label: 'Obra', amount: 85, propertyId: 'P1' } }, extra));
  a.db.recurring.push(r);
  return r;
}

describe('KAN-389: três rendas por pagar contam como três', () => {
  test('o cartão «Por confirmar» diz as três, o total e os meses', () => {
    monta(app);
    const { r } = contrato(app);
    assert.equal(r.next, '2026-10-08');
    app.localStorage.setItem('gi_pend_shut', '0');
    const t = lido(app.pendingCard(true));
    assert.match(t, /Por confirmar 3 rendas em atraso 1 800,00 € 3 à espera/);
    assert.match(t, /out, nov e dez por pagar · 1 800,00 €/);
    assert.match(t, /\+?600,00 € Em atraso/, 'a linha guarda o valor do que o Confirmar regista agora');
    assert.match(lido(app.recLinha(r)), /out, nov e dez por pagar · 1 800,00 €/);
    assert.match(lido(app.recFicha(r.id)), /Em atraso desde 08\/10\/2026 · out, nov e dez por pagar/);
    igual(app.recCracha(), { n: 3, aviso: false });
    assert.equal(app.recEmAtrasoTexto(app.recLate(), ['movimento', 'movimentos']), '3 rendas em atraso');
  });

  test('confirmar regista uma renda só, a de outubro, e ficam duas', () => {
    monta(app);
    const { r } = contrato(app);
    app.quickConfirmRec(r.id);
    assert.equal(app.db.transactions.length, 1);
    igual([app.db.transactions[0].periodo, app.db.transactions[0].amount, app.db.transactions[0].date], ['2026-10', 600, HOJE]);
    assert.equal(r.next, '2026-11-08');
    assert.match(lido(app.pendingCard(true)), /2 rendas em atraso 1 200,00 €/);
  });

  test('uma despesa que vence uma vez continua a ser uma', () => {
    monta(app);
    despesa(app);
    assert.match(lido(app.pendingCard(true)), /Por confirmar 1 em atraso −85,00 € 1 à espera/);
    assert.equal(app.recPorPagarTexto(app.db.recurring[0]), '');
    assert.equal(app.recEmAtrasoTexto(app.recLate(), ['movimento', 'movimentos']), '1 movimento em atraso');
  });

  test('com tudo em dia não há atraso nenhum', () => {
    monta(app);
    const { c } = contrato(app);
    ['2026-10', '2026-11', '2026-12'].forEach((m) => renda(app, m));
    app.syncContractRec(c);
    assert.equal(app.ctRecOf(c).next, '2027-01-08');
    assert.equal(app.pendingCard(true), '');
    assert.equal(app.recNEmAtraso(app.db.recurring), 0);
    igual(app.recCracha(), { n: 0, aviso: true });
  });

  test('a renda com o dia ainda dentro do prazo espera, e não está em atraso', () => {
    monta(app);
    const { r } = contrato(app, { payDayTo: 15 });
    igual(app.recDatasPorConfirmar(r), ['2026-10-08', '2026-11-08', '2026-12-08']);
    igual(app.recDatasEmAtraso(r), ['2026-10-08', '2026-11-08'], 'a de dezembro paga-se até dia 15');
    assert.match(lido(app.pendingCard(true)), /2 rendas em atraso 1 800,00 € 3 à espera/);
  });

  test('um mês já registado à mão não conta, e uma renda paga em parte conta o resto', () => {
    monta(app);
    const { r } = contrato(app);
    renda(app, '2026-11');
    igual(app.recDatasPorConfirmar(r), ['2026-10-08', '2026-12-08']);
    renda(app, '2026-12', { amount: 200, parcial: true });
    igual(app.recDatasPorConfirmar(r), ['2026-10-08', '2026-12-08']);
    assert.equal(app.recValorPorConfirmar(r), 1000);
  });

  test('só com os Planeados e sem a nuvem dá o mesmo', () => {
    monta(base);
    contrato(base);
    assert.equal(base.recNEmAtraso(base.recLate()), 3);
  });

  test('o email conta as mesmas datas', async () => {
    igual(datasEmAtraso({ every: 'month', next: '2026-10-08', until: '' }, HOJE), ['2026-10-08', '2026-11-08', '2026-12-08']);
    igual(datasEmAtraso({ every: 'month', next: '2026-10-08', until: '2026-10-15' }, HOJE), ['2026-10-08', '2026-11-08']);
    igual(datasEmAtraso({ every: 'month', next: '2026-08-31', until: '', end: '2026-10-31' }, HOJE), ['2026-08-31', '2026-09-30', '2026-10-31']);
    igual(datasEmAtraso({ every: 'once', next: '2026-12-01', until: '' }, HOJE), ['2026-12-01']);
    igual(datasEmAtraso({ every: 'month', next: '2027-01-08', until: '' }, HOJE), []);
    const env = ambiente();
    const D = await conta(env, 'Dona');
    await casa(env, D, 'h1', { name: 'T2 Arroios' });
    await registo(env, 'h1', 'rec', 'r1', { name: 'Renda', every: 'month', next: '2026-10-08', until: '', tx: { kind: 'income', label: 'Renda', amount: 600, contractId: 'C1' } }, D);
    await registo(env, 'h1', 'tx', 't1', { kind: 'income', category: 'Rendas', amount: 600, contractId: 'C1', date: '2026-12-02', periodo: '2026-11' }, D);
    const l = [...(await atrasosPorPessoa(env, HOJE)).get(D.id).values()].map((a) => a.linha);
    igual(l.map((x) => [x.data, x.montante, x.datas]), [['2026-10-08', 600, ['2026-10-08', '2026-12-08']]]);
  });
});
