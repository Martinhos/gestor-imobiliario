// A ficha de um planeado: o «Confirmar» do rodapé confirma logo, e o ⋯ tem
// «Rever e confirmar», que abre o formulário (KAN-557, decisão do Martinho a
// 2026-12-25). Confirmada a ocorrência, a ficha fecha: aberta, repintava-se
// com a seguinte, que também se confirma antes do dia, e um segundo toque no
// mesmo sítio registava o mês a seguir. Com a ocorrência por resolver (um
// pagamento parcial, uma pergunta cancelada) fica aberta. O Confirmar dos
// cartões e do «Pede atenção» não tem ficha e não fecha janela nenhuma.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor, igual } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarApp({ hoje: '2027-01-20' });
afterEach(() => repor(app));

/* espera que corra o que a app deixou para depois (as perguntas do Confirmar
   abrem depois de quem o chamou acabar) */
const tique = () => new Promise((r) => setTimeout(r, 0));

/* Uma conta com um imóvel meu, um contrato declarado de 1 000 € ao dia 8 com
   as rendas pagas até janeiro, e uma despesa planeada, tudo antes do dia
   previsto. As janelas ficam numa pilha observável, e os avisos em `avisos`.
   Devolve: {renda, despesa, avisos} — os dois planeados e os avisos dados. */
function monta() {
  limpar(app);
  app.definirServicosDesligados([]);
  if (app.CW) { app.CW.cargos = {}; app.CW.user = null; app.CW._fillQueue = []; }
  app.modalStack.length = 0;
  janelasFalsas(app, 'render', 'buildNav', 'save', 'refreshDetail');
  const avisos = [];
  app.toast = (m) => { avisos.push(m); };
  app.avisoComVer = (m) => { avisos.push(m); };
  app.db.owners.push(app.normPerson({ id: 'eu', name: 'Eu' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Inquilino', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'p1', name: 'T2 Arroios', ownerIds: ['eu'], use: 'investimento' }));
  const c = app.normContract({ id: 'C1', name: 'C1', propertyId: 'p1', tenantIds: ['t1'], rent: 1000, payDay: 8,
    start: '2026-01-01', active: true, fisco: { estado: 'declarado', numero: '999', finalidade: 'hp' } });
  app.db.contracts.push(c);
  for (let i = 0; i < 13; i++) {
    const mes = i < 12 ? '2026-' + String(i + 1).padStart(2, '0') : '2027-01';
    app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 1000, contractId: 'C1',
      propertyId: 'p1', date: mes + '-08', recibo: true }));
  }
  app.syncAllContractRecs();
  const despesa = app.normRec({ id: 'R1', name: 'Limpeza', every: 'month', next: '2027-02-05',
    tx: { kind: 'expense', category: 'Manutenção', label: 'Limpeza', amount: 30, propertyId: 'p1' } });
  app.db.recurring.push(despesa);
  return { renda: app.ctRecOf(c), despesa, avisos };
}

/* A ação do botão azul do rodapé, tirada do HTML que a ficha pintou.
   Recebe: L — a camada da ficha. Devolve: {act, toca, rotulo}. */
function botaoDoRodape(L) {
  const m = /class="btn primary" data-toca="([^"]*)" data-click="([^"]*)">([^<]*)</.exec(L.f);
  return m ? { toca: m[1], act: m[2], rotulo: m[3] } : null;
}

describe('KAN-557 · o Confirmar da ficha confirma logo', () => {
  test('o rodapé regista e o ⋯ abre o formulário, cada um com o seu nome', () => {
    const { despesa } = monta();
    app.recView(despesa.id);
    const L = app.modalStack.at(-1);
    igual(botaoDoRodape(L), { toca: 'dados', act: "quickConfirmRec('R1')", rotulo: 'Confirmar' });
    assert.match(L.m, /data-toca="camada"[^>]*confirmRec\('R1'\)[^>]*>[\s\S]*?Rever e confirmar/);
    assert.doesNotMatch(L.m, /sem rever/, 'o nome antigo saiu');
    assert.doesNotMatch(L.m, /quickConfirmRec/, 'o menu não repete o que o rodapé faz');
  });

  test('confirmada, a ficha fecha: o segundo toque não regista o mês a seguir', () => {
    for (const qual of ['renda', 'despesa']) {
      const m = monta(), r = m[qual], n = app.db.transactions.length;
      app.recView(r.id);
      app.quickConfirmRec(r.id);
      assert.equal(app.db.transactions.length, n + 1, qual + ': regista um movimento');
      igual({ date: app.db.transactions.at(-1).date, periodo: app.db.transactions.at(-1).periodo }, { date: '2027-01-20', periodo: '2027-02' });
      assert.equal(app.modalStack.length, 0, qual + ': a ficha fecha, e com ela o botão');
      assert.equal(m.avisos.at(-1), 'Movimento confirmado.');
    }
  });

  test('«Confirmar e emiti o recibo», do ⋯, fecha-a também', () => {
    const { renda } = monta();
    app.recView(renda.id);
    app.recConfirmarComRecibo(renda.id);
    assert.equal(app.db.transactions.at(-1).recibo, true);
    assert.equal(app.modalStack.length, 0);
  });

  test('a renda que já lá estava faz saltar o planeado, e a ficha fecha', () => {
    const { renda, avisos } = monta();
    app.recView(renda.id);
    app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 1000, contractId: 'C1',
      propertyId: 'p1', date: '2027-01-19', periodo: '2027-02', recibo: true }));
    const n = app.db.transactions.length;
    app.quickConfirmRec(renda.id);
    assert.equal(app.db.transactions.length, n, 'não regista outra');
    assert.match(avisos.at(-1), /^Já havia a renda deste contrato/);
    assert.equal(app.modalStack.length, 0);
  });

  test('uma pergunta por responder deixa a ficha aberta por baixo; respondida, fecham as duas', async () => {
    const { renda } = monta();
    app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 1000, contractId: 'C1',
      propertyId: 'p1', date: '2027-01-19', periodo: '2027-01', recibo: true }));
    app.pickModal = (t, itens, cb) => { app.openModal(t, '', ''); app.__responder = cb; };
    const n = app.db.transactions.length;
    app.recView(renda.id);
    app.quickConfirmRec(renda.id);
    await tique();
    assert.equal(app.modalStack.length, 2, 'a ficha e a pergunta das duas rendas');
    assert.equal(app.db.transactions.length, n, 'ainda não registou');
    app.closeModal();
    assert.equal(app.modalStack.length, 1, 'cancelada, fica a ficha');
    app.quickConfirmRec(renda.id);
    await tique();
    app.__responder({ v: 'nova' });
    assert.equal(app.db.transactions.length, n + 1);
    assert.equal(app.modalStack.length, 0);
  });

  test('o formulário do «Rever e confirmar» fecha também a ficha de baixo; um pagamento parcial deixa-a', () => {
    for (const parcial of [false, true]) {
      const { renda } = monta(), antes = renda.next;
      app.recView(renda.id);
      app.confirmRec(renda.id);
      assert.equal(app.modalStack.length, 2);
      app.collectTx = () => {};
      if (parcial) { app.tForm.amount = 400; app.tForm.parcial = true; }
      app.txGuardarMovimento(null);
      assert.equal(app.modalStack.length, parcial ? 1 : 0, parcial ? 'o resto da renda continua por confirmar' : 'a ocorrência ficou resolvida');
      assert.equal(app.ctRecOf(app.contract('C1')).next === antes, parcial);
    }
  });

  test('o Confirmar dos cartões, sem ficha, não fecha a janela que estiver aberta', () => {
    const { despesa, renda } = monta();
    app.openModal('Pede atenção', '', '');
    app.quickConfirmRec(despesa.id);
    assert.equal(app.modalStack.length, 1);
    app.modalStack.length = 0;
    app.recView(renda.id);
    app.quickConfirmRec(despesa.id);
    assert.equal(app.modalStack.length, 1, 'a ficha de outro planeado também fica');
  });
});
