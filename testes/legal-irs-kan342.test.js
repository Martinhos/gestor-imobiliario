// O Anexo F de 2026 (KAN-342): a Portaria 104/2026/1 manteve em vigor o Anexo
// F da Portaria 72-B/2025/1 (art. 1.º n.º 3 a)) para os rendimentos «de 2015 e
// seguintes» (n.º 4). A Declaração de 2026 e o PDF não dizem que não há
// Anexo F aprovado: dizem que o em vigor serve 2026 e que não tem onde
// assinalar a taxa de 10 % nem o RSAA. As regras de 2026 continuam
// provisórias.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-12-19' });
afterEach(() => repor(app));

/* Um contrato com uma renda de 2026, e o resumo desse ano.
   Recebe: nada.
   Devolve: o resumo (resumoFiscal). */
function resumo2026() {
  limpar(app);
  app.fiscoAno = '2026';
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T2', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651' }));
  app.db.contracts.push(app.normContract({ id: 'C1', name: 'A', propertyId: 'v1', tenantIds: ['t1'], rent: 700, start: '2026-01-01', end: '2031-12-31', active: true, fisco: { estado: 'declarado', numero: '1234567', finalidade: 'hp' } }));
  app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 700, propertyId: 'v1', contractId: 'C1', date: '2026-03-05', recibo: true }));
  return app.resumoFiscal(2026, '');
}
/* O texto que o PDF escreve, dos operadores «(…) Tj», numa linha só.
   Recebe: bytes — o PDF (string latin-1).
   Devolve: o texto. */
const textoDoPdf = bytes => [...String(bytes).matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(m => m[1].replace(/\\(.)/g, '$1')).join(' ').replace(/\s+/g, ' ');

describe('o Anexo F em vigor nos rendimentos de 2026', () => {
  test('a versão continua provisória', () => {
    assert.equal(app.irsAno(2026).modelo.oficial, false);
  });
  test('a página diz que o Anexo F em vigor serve 2026, e o que lhe falta', () => {
    const r = resumo2026();
    const a = r.avisos.find(x => /Portaria 104\/2026\/1/.test(x.texto));
    assert.ok(a, 'o aviso das regras provisórias');
    assert.match(a.texto, /serve também os rendimentos de 2026/);
    assert.match(a.texto, /Não tem onde assinalar a taxa de 10 %/);
    assert.ok(!r.avisos.some(x => /Ainda não há Anexo F aprovado/.test(x.texto)));
  });
  test('o PDF e a novidade da versão dizem o mesmo', () => {
    const pdf = textoDoPdf(app.fiscoPdfDocumento(resumo2026(), 'Ana', '2026-12-19'));
    assert.match(pdf, /Regras de 2026 em versão provisória\. O Anexo F em vigor/);
    assert.doesNotMatch(pdf, /ainda não foi aprovado/);
    const nv = app.irsAno(2026).novidades.join(' ');
    assert.match(nv, /mantido pela Portaria 104\/2026\/1/);
    assert.doesNotMatch(nv, /ainda não foi aprovado/);
  });
});
