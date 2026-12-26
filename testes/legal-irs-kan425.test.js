// A caução de um direito real de habitação duradoura na Declaração (KAN-425):
// não é rendimento quando se recebe (CIRS art. 8.º n.º 5 b): só a prestação
// anual, do 11.º ano em diante, ou a parte que o proprietário fica por
// incumprimento do morador), e a devolução não é gasto. A Declaração já o faz;
// este teste guarda-o, como referência para as frases do contrato e do
// movimento, que têm de dizer o mesmo.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-12-19' });
afterEach(() => repor(app));

/* Um DHD de 2026 com a caução da escritura recebida e devolvida depois do
   fim, e o resumo de 2026.
   Recebe: nada.
   Devolve: o resumo (resumoFiscal). */
function dhd() {
  limpar(app);
  app.fiscoAno = '2026';
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T2', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651' }));
  app.db.contracts.push(app.normContract({ id: 'C1', name: 'DHD', propertyId: 'v1', tenantIds: ['t1'], rent: 300, deposit: 20000, start: '2026-01-01', end: '2056-12-31', active: false,
    fisco: { estado: 'declarado', numero: '1234567', finalidade: 'dhd', cessacao: { data: '2026-10-31', motivo: '02' } } }));
  for (let m = 1; m <= 10; m++) app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 300, propertyId: 'v1', contractId: 'C1', date: `2026-${String(m).padStart(2, '0')}-05`, recibo: true }));
  app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Caução', amount: 20000, propertyId: 'v1', contractId: 'C1', date: '2026-01-05' }));
  app.db.transactions.push(app.normTx({ kind: 'expense', category: 'Devoluções', sub: 'Caução', amount: 20000, propertyId: 'v1', contractId: 'C1', date: '2026-11-10' }));
  return app.resumoFiscal(2026, '');
}

describe('a caução de um DHD na Declaração', () => {
  test('a caução recebida não entra nas rendas, e a devolução não entra nos gastos', () => {
    const r = dhd();
    const l = r.linhas.find(x => x.contratoId === 'C1' && x.papel !== 'caucaoDhd');
    assert.equal(l.quadro, '4.3');
    assert.equal(l.rendas, 3000);
    assert.equal(Number(l.caucao) || 0, 0);
    assert.equal(Object.values(l.gastos).reduce((a, b) => a + b, 0), 0);
    assert.ok(!(r.caucoesSemLinha || []).some(x => x.contratoId === 'C1'));
  });
  test('os avisos dizem que a caução não é rendimento e que a devolução não é gasto', () => {
    const ts = dhd().avisos.map(a => a.texto);
    assert.ok(ts.some(t => /a caução recebida em 2026 \(20.000.€\) não é rendimento/.test(t)));
    assert.ok(ts.some(t => /A parte que devolves não é gasto/.test(t)));
    // o 4.3 tem a coluna «Valor da caução»: a caução fica fora das rendas, não do quadro
    assert.ok(ts.some(t => /não é rendimento: no quadro 4\.3 vai só na coluna «Valor da caução» \(a da escritura\), e não nas rendas/.test(t)));
    assert.ok(!ts.some(t => /fica fora do quadro 4\.3/.test(t)));
    assert.ok(!ts.some(t => /caução devolvida .* é gasto/.test(t)));
  });
});
