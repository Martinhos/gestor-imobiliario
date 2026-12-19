// O aumento anual da renda conta da última atualização, e não sempre do
// aniversário do contrato: na falta de cláusula, a primeira atualização pode
// ser exigida um ano depois do início e as seguintes um ano depois da
// anterior (Código Civil, art. 1077.º n.º 2 b)); com cláusula, vale a dela
// (n.º 1). O contrato guarda a última atualização (c.lastIncrease, o campo
// «Última atualização da renda» do formulário), e os prazos
// (prazos.js:pzProximoAumento), a ficha e a renda que se compara com o que
// entra (planeados.js:recRendaDoContrato, movimento.js:txRendaDoContratoNoMes)
// contam dela. Sem ela, fica o aniversário do início, e o aviso diz porquê.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar } from './arnes.js';

/* A app num dia, com um contrato de renda com aumento anual.
   Recebe: hoje — 'AAAA-MM-DD'; extra — campos do contrato.
   Devolve: {app, c, pz} — a app, o contrato e os prazos desse dia. */
function noDia(hoje, extra) {
  const app = carregarApp({ hoje });
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2', use: 'investimento', ownerIds: ['O1'] })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · T2', propertyId: 'P1', tenantIds: ['T1'], rent: 900, active: true,
    start: '2023-03-01', increase: 2, fisco: { estado: 'declarado', finalidade: 'hp' } }, extra))];
  app.db.transactions = [];
  return { app, c: app.db.contracts[0], pz: app.prazosDe(hoje) };
}
const aumento = (pz) => pz.find((p) => p.tipo === 'aumento');

describe('KAN-418 · o próximo aumento conta da última atualização (CC art. 1077.º n.º 2 b))', () => {
  test('atualizada a 01/07/2025: o próximo é a 01/07/2026, e não no aniversário de março', () => {
    const { app, c, pz } = noDia('2026-01-20', { lastIncrease: '2025-07-01' });
    assert.equal(app.pzProximoAumento(c, '2026-01-20'), '2026-07-01');
    assert.equal(aumento(pz), undefined, 'o aviso de 30/01/2026 para março não sai');
    const maio = aumento(noDia('2026-05-20', { lastIncrease: '2025-07-01' }).pz);
    assert.equal(maio.alvo, '2026-06-01');
    assert.match(maio.sub, /^Para valer a 01\/07\/2026, o aviso ao inquilino \(30 dias\) tem de chegar até 01\/06\/2026\./);
    assert.match(maio.sub, /É um ano depois da última atualização, a 01\/07\/2025 \(Código Civil, art\. 1077\.º n\.º 2 b\)\)\./);
    assert.match(maio.sub, /Se o contrato tem uma cláusula de atualização com outra data, vale a dela \(art\. 1077\.º n\.º 1\)\./);
  });

  test('a renda de antes da última atualização era outra: não se compara com a de hoje', () => {
    const { app, c } = noDia('2026-01-20', { lastIncrease: '2025-07-01' });
    assert.equal(app.recRendaDoContrato(c, '2025-05'), 0);
    assert.equal(app.recRendaDoContrato(c, '2025-07'), 900);
    assert.equal(app.txRendaDoContratoNoMes(c, '2025-05'), 0);
    assert.equal(app.txRendaDoContratoNoMes(c, '2025-09'), 900);
  });

  test('a última atualização que conta: um dia que existe, entre o início e hoje', () => {
    const { app } = noDia('2026-01-20', {});
    assert.equal(app.pzUltimaAtualizacao({ start: '2023-03-01', lastIncrease: '2025-07-01' }, '2026-01-20'), '2025-07-01');
    assert.equal(app.pzUltimaAtualizacao({ start: '2023-03-01', lastIncrease: '2027-07-01' }, '2026-01-20'), '', 'um dia depois de hoje não conta');
    assert.equal(app.pzUltimaAtualizacao({ start: '2023-03-01', lastIncrease: '2022-07-01' }, '2026-01-20'), '', 'nem um antes do início');
  });

  test('o formulário mostra o campo, com o dia guardado', () => {
    const { app } = noDia('2026-01-20', { lastIncrease: '2025-07-01' });
    let corpo = '';
    app.openModal = (t, b) => { corpo = b; };
    app.ctModal('C1');
    assert.match(corpo, /<label>Última atualização da renda \(opcional\)<input id="c_lastinc" type="date" value="2025-07-01"/);
    assert.match(corpo, /Sem cláusula no contrato, a seguinte só pode ser um ano depois dela \(Código Civil, art\. 1077\.º n\.º 2 b\)\)\./, 'correção do verificador: o n.º 2 só vale sem cláusula (n.º 1)');
  });

  test('controlo: sem ela, conta do aniversário do início, e o aviso diz que se pode indicar', () => {
    const { app, c, pz } = noDia('2026-01-20', {});
    assert.equal(app.pzProximoAumento(c, '2026-01-20'), '2026-03-01');
    const a = aumento(pz);
    assert.equal(a.alvo, '2026-01-30');
    assert.match(a.sub, /A data conta do início do contrato: se a renda já foi atualizada noutro dia, indica a última atualização no contrato/);
    assert.equal(app.recRendaDoContrato(c, '2025-05'), 900, 'desde o aniversário de 01/03/2025');
  });
});
