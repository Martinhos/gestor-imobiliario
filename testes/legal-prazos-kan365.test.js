// O aviso do cartão de cidadão a caducar já não diz que um contrato renovado
// precisa do documento válido: a renovação de um contrato com prazo certo é
// automática no termo (Código Civil, art. 1096.º n.º 1), e o número de
// identificação civil das partes é do contrato que se celebra (DL 160/2006,
// art. 2.º a)). O aviso continua a sair para a inquilina de um contrato ativo.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar } from './arnes.js';

describe('KAN-365 · o aviso do cartão de cidadão', () => {
  test('diz o contrato novo, e não o renovado', () => {
    const app = carregarApp({ hoje: '2026-10-20' });
    limpar(app);
    app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
    app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana', ccValid: '2026-11-15' })];
    app.db.properties = [app.normProp({ id: 'P1', name: 'T2', use: 'investimento', ownerIds: ['O1'] })];
    app.db.contracts = [app.normContract({ id: 'C1', propertyId: 'P1', tenantIds: ['T1'], rent: 700, start: '2025-01-01', end: '2027-12-31', active: true })];
    app.db.transactions = [];
    const cc = app.prazosDe('2026-10-20').find((p) => p.tipo === 'cc');
    assert.ok(cc, 'o aviso sai a menos de 60 dias');
    assert.equal(cc.sub, 'Caduca a 15/11/2026. Um contrato novo leva o número de identificação civil de cada parte (DL 160/2006, art. 2.º a)).');
    assert.doesNotMatch(cc.sub, /renovado/);
  });
});
