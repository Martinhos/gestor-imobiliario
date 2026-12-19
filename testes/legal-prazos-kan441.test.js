// O aviso do Modelo 2 de um contrato isento do imposto do selo: os contratos
// de arrendamento habitacional do Programa de Apoio ao Arrendamento estão
// isentos (Código do Imposto do Selo, art. 7.º n.º 1 y)), e desde 1 de
// setembro de 2026 as referências a esse programa leem-se como feitas ao RSAA
// (DL 97/2026, art. 14.º a) e art. 18.º n.º 1). Com a isenção «RSAA» ou «PAA»
// no contrato (fisco.isencao), o aviso deixa de mandar pagar o selo e de o
// registar como despesa (prazos.js:PZ_ISENTAS_DO_SELO). Os outros contratos
// continuam com a frase do selo, e o DHD com a do quadro do Anexo F.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar } from './arnes.js';

/* Os prazos de um dia, com um contrato por indicar na base.
   Recebe: hoje — 'AAAA-MM-DD'; datas — {start, end}; fisco — o bloco fiscal.
   Devolve: o aviso do Modelo 2 (ou undefined). */
function modelo2(hoje, datas, fisco) {
  const app = carregarApp({ hoje });
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2', use: 'investimento', ownerIds: ['O1'] })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · T2', propertyId: 'P1', tenantIds: ['T1'], rent: 700, active: true }, datas,
    { fisco: Object.assign({ estado: '', finalidade: 'hp' }, fisco) }))];
  app.db.transactions = [];
  return app.prazosDe(hoje).find((p) => p.tipo === 'modelo2');
}
const ISENTO = 'Este contrato está isento do imposto do selo (Código do Imposto do Selo, art. 7.º n.º 1 y)): não há selo a pagar nem despesa a registar.';

describe('KAN-441 · o Modelo 2 de um contrato isento do selo', () => {
  test('RSAA: sem o selo a pagar nem a despesa', () => {
    const a = modelo2('2026-10-20', { start: '2026-10-01', end: '2029-09-30' }, { isencao: 'rsaa' });
    assert.ok(a.sub.includes(ISENTO));
    assert.doesNotMatch(a.sub, /paga-se o imposto do selo|regista-o como despesa/);
  });

  test('PAA: o mesmo', () => {
    const a = modelo2('2026-08-20', { start: '2026-08-01', end: '2029-07-31' }, { isencao: 'paa' });
    assert.ok(a.sub.includes(ISENTO));
  });

  test('controlo: sem isenção, e com outra isenção, a frase do selo fica', () => {
    for (const isencao of ['', 'pma']) {
      const a = modelo2('2026-10-20', { start: '2026-10-01', end: '2029-09-30' }, { isencao });
      assert.match(a.sub, /Com ele paga-se o imposto do selo \(10 % de uma renda\), que é dedutível no Anexo F: regista-o como despesa\./, isencao || 'sem isenção');
    }
  });

  test('controlo: o DHD continua com a frase do quadro do Anexo F', () => {
    const a = modelo2('2026-10-20', { start: '2026-10-01', end: '2029-09-30' }, { finalidade: 'dhd' });
    assert.match(a.sub, /É esse registo que dá o n\.º do contrato que o quadro/);
  });
});
