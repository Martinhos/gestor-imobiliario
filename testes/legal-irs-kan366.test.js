// Os 10 % das rendas moderadas num ano sem versão própria (KAN-366): a
// Assembleia da República aprovou no Orçamento do Estado para 2027 a
// revogação do art. 45.º-C do EBF (votações de 20 e de 24 de novembro de
// 2026), por publicar. Nas rendas de 2027, contadas com a versão de 2026
// emprestada, a Declaração avisa que a taxa depende dessa lei. Nas de 2026,
// com a versão própria, não avisa: o art. 45.º-C continua em vigor.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2027-05-10' });
afterEach(() => repor(app));

/* Um contrato de habitação de 700 € por mês (uma renda moderada) com rendas
   no ano dado, e o resumo desse ano.
   Recebe: ano — o ano das rendas; extra (opcional) — campos a mais no fisco do contrato.
   Devolve: o resumo (resumoFiscal). */
function resumo(ano, extra) {
  limpar(app);
  app.fiscoAno = String(ano);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Tiago', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T2', ownerIds: ['ana'], freguesiaCodigo: '110623', tipoPredio: 'U', matrix: '4651' }));
  app.db.contracts.push(app.normContract({ id: 'C1', name: 'A', propertyId: 'v1', tenantIds: ['t1'], rent: 700, start: '2026-01-01', end: '2028-12-31', active: true,
    fisco: Object.assign({ estado: 'declarado', numero: '1234567', finalidade: 'hp' }, extra) }));
  for (let m = 1; m <= 4; m++) app.db.transactions.push(app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 700, propertyId: 'v1', contractId: 'C1', date: `${ano}-0${m}-05`, recibo: true }));
  return app.resumoFiscal(ano, '');
}
const AVISO = /A taxa de 10 % das rendas moderadas, que estas contas usam, depende do Orçamento do Estado para 2027/;

describe('os 10 % num ano emprestado', () => {
  test('nas rendas de 2027, com a versão de 2026, a Declaração avisa que dependem do OE 2027', () => {
    const r = resumo(2027);
    assert.equal(r.linhas[0].motivoTaxa, 'moderada');
    const a = r.avisos.find(x => AVISO.test(x.texto));
    assert.ok(a, 'o aviso dos 10 %');
    assert.match(a.texto, /votação final global foi a 24 de novembro de 2026/);
    assert.match(a.texto, /voltam à taxa base \(25 %\) ou à da duração/);
    assert.match(a.texto, /A mesma norma acaba com a retenção na fonte a 10 % destas rendas \(CIRS art\. 101\.º n\.º 1 f\)\)\.$/);
  });
  test('nas rendas de 2026, com a versão própria, não avisa', () => {
    assert.ok(!resumo(2026).avisos.some(x => AVISO.test(x.texto)));
  });
  test('sem rendas a 10 % (não habitacional), não avisa', () => {
    const r = resumo(2027, { finalidade: 'nh' });
    assert.notEqual(r.linhas[0].motivoTaxa, 'moderada');
    assert.ok(!r.avisos.some(x => AVISO.test(x.texto)));
  });
  test('o aviso dos 10 % não tira nem junta outro: um ano emprestado nunca diz que a app não tem as regras', () => {
    for (const extra of [undefined, { finalidade: 'nh' }]) {
      const r = resumo(2027, extra);
      assert.equal(r.avisos.filter(x => /^Ainda não há versão das regras de 2027\./.test(x.texto)).length, 1);
      assert.ok(!r.avisos.some(x => /A app não tem as regras de 2027/.test(x.texto)));
    }
  });
});
