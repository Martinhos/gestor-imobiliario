// O «?» do cartão Receita (KAN-424): a caução e os empréstimos ficam fora dos
// totais de gestão porque são dinheiro a devolver, mas a razão não diz que a
// caução «não é rendimento». No IRS, a AT conta a caução de um arrendamento
// como renda no ano em que se recebe (Ofício Circulado 20256/2023, ponto 4), e
// a Declaração da app já a conta.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-12-19' });
afterEach(() => repor(app));

describe('a caução no «?» da Receita', () => {
  test('diz porque fica de fora e o que o IRS faz com ela', () => {
    const t = app.WHY.receita;
    assert.match(t, /Cauções e empréstimos recebidos ficam de fora: são dinheiro a devolver\./);
    assert.doesNotMatch(t, /não rendimento/);
    assert.match(t, /No IRS, as Finanças contam a caução de um arrendamento como renda no ano em que a recebes \(Ofício Circulado 20256\/2023\)/);
  });
  test('e a Declaração conta-a, como o «?» diz', () => {
    limpar(app);
    app.fiscoAno = '2026';
    app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
    app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
    app.db.properties.push(app.normProp({ id: 'v1', name: 'T2', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651' }));
    app.db.contracts.push(app.normContract({ id: 'C1', name: 'A', propertyId: 'v1', tenantIds: ['t1'], rent: 700, deposit: 1400, start: '2026-01-01', end: '2031-12-31', active: true, fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hp' } }));
    app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 700, propertyId: 'v1', contractId: 'C1', date: '2026-01-05', recibo: true }));
    app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Caução', amount: 1400, propertyId: 'v1', contractId: 'C1', date: '2026-01-05', recibo: true }));
    const l = app.resumoFiscal(2026, '').linhas[0];
    assert.equal(l.caucao, 1400);
    assert.equal(l.rendas, 2100);
  });
});
