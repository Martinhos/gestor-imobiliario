// Um contrato tem um planeado da renda, e só um (KAN-568).
//
// A renda de uma casa pedia-se duas vezes: ao lado do planeado de janeiro
// estava o de dezembro, já confirmado, que tinha voltado de um aparelho com
// uma cópia velha. O ctRecOf só via o primeiro, e apagar um à mão desligava a
// renda automática do contrato, que levava o outro.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-12-25' });
afterEach(() => repor(app));

const mes = (n) => (2026 + Math.floor(n / 12)) + '-' + String((n % 12) + 1).padStart(2, '0') + '-01';
const ano = 2026, agora = 11;   // dezembro

/* Uma casa com um contrato em vigor e os planeados dados.
   Recebe: recs — [{id, next, …}] os planeados automáticos da renda.
   Devolve: o contrato. */
function armar(recs) {
  app.db.properties = [app.normProp({ id: 'P1', name: 'Soure' })];
  app.db.contracts = [app.normContract({ id: 'C1', propertyId: 'P1', rent: 650, payDay: 1, payDayTo: 8, start: (ano - 1) + '-01-01', end: (ano + 3) + '-12-31' })];
  app.db.transactions = [];
  app.db.recurring = recs.map((r) => app.normRec(Object.assign({ auto: true, name: 'Renda', every: 'month',
    tx: { kind: 'income', label: 'Renda', amount: 650, propertyId: 'P1', contractId: 'C1' } }, r)));
  return app.db.contracts[0];
}
const daRenda = () => app.db.recurring.filter((r) => r.auto && r.tx.contractId === 'C1');

describe('a renda repetida', () => {
  for (const ordem of ['o velho primeiro', 'o velho no fim']) {
    test('fica só o que vai mais à frente (' + ordem + ')', () => {
      const velho = { id: 'velho', next: mes(agora) }, bom = { id: 'bom', next: mes(agora + 1), muted: true };
      const c = armar(ordem === 'o velho primeiro' ? [velho, bom] : [bom, velho]);
      app.db.transactions = [app.normTx({ id: 'M1', kind: 'income', amount: 650, date: mes(agora), propertyId: 'P1', contractId: 'C1', category: 'Rendas', sub: 'Renda mensal' })];
      app.syncContractRec(c);
      assert.deepEqual(daRenda().map((r) => r.id), ['bom']);
      assert.equal(daRenda()[0].muted, true, 'com o que a pessoa lhe escolheu');
      assert.equal(daRenda()[0].next, mes(agora + 1), 'e sem voltar ao mês já recebido');
    });
  }

  test('com o mesmo dia, dois aparelhos escolhem o mesmo', () => {
    const c = armar([{ id: 'b', next: mes(agora + 1) }, { id: 'a', next: mes(agora + 1) }]);
    app.syncContractRec(c);
    assert.deepEqual(daRenda().map((r) => r.id), ['a']);
  });

  test('com a renda automática desligada no contrato, não fica nenhum', () => {
    const c = armar([{ id: 'a', next: mes(agora) }, { id: 'b', next: mes(agora + 1) }]);
    c.autoRec = false;
    app.syncContractRec(c);
    assert.deepEqual(daRenda(), []);
  });
});

describe('o que não é repetido fica', () => {
  test('o planeado feito à mão com o mesmo contrato, e o de outro contrato', () => {
    const c = armar([{ id: 'a', next: mes(agora + 1) }]);
    app.db.contracts.push(app.normContract({ id: 'C2', propertyId: 'P1', rent: 300, start: (ano - 1) + '-01-01', end: (ano + 3) + '-12-31' }));
    app.db.recurring.push(app.normRec({ id: 'mao', auto: false, name: 'Garagem', every: 'month', next: mes(agora), tx: { kind: 'income', label: 'Garagem', amount: 50, propertyId: 'P1', contractId: 'C1' } }));
    app.db.recurring.push(app.normRec({ id: 'outro', auto: true, name: 'Renda', every: 'month', next: mes(agora), tx: { kind: 'income', label: 'Renda', amount: 300, propertyId: 'P1', contractId: 'C2' } }));
    app.syncContractRec(c);
    assert.deepEqual(app.db.recurring.map((r) => r.id).sort(), ['a', 'mao', 'outro']);
  });
});
