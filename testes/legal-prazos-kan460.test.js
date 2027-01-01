// No não habitacional, nos cinco primeiros anos após o início do contrato, o
// senhorio não se pode opor à renovação (Código Civil, art. 1110.º n.º 4, na
// redação da Lei n.º 13/2019, em vigor a 13 de fevereiro de 2019). Os prazos,
// a ficha e a frase do formulário deixam de mandar enviar a oposição nesses
// anos e dizem até quando o senhorio não se pode opor (prazos.js:pzOposicao,
// semOposicaoAte; prazos.js:pzFraseCincoAnos). Guarda-se também o que fica:
// o contrato de seis anos, o não habitacional celebrado antes da Lei n.º
// 13/2019 (a decisão de 2026-12-07, contrato.js:CT_LEI_13_2019) e o contrato
// de cinco anos exatos continuam com o aviso da oposição e o «tem de chegar
// até»; e a habitação continua com os três anos do art. 1097.º n.º 3.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar } from './arnes.js';

/* A app num dia, com um contrato de uma loja na base.
   Recebe: hoje — 'AAAA-MM-DD'; datas — {start, end}; fisco — o bloco fiscal.
   Devolve: {app, c, pz} — a app, o contrato e os prazos desse dia. */
function noDia(hoje, datas, fisco) {
  const app = carregarApp({ hoje });
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'Loja', use: 'investimento', ownerIds: ['O1'] })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · Loja', propertyId: 'P1', tenantIds: ['T1'], rent: 900, active: true }, datas,
    { fisco: Object.assign({ estado: 'declarado' }, fisco) }))];
  app.db.transactions = [];
  return { app, c: app.db.contracts[0], pz: app.prazosDe(hoje) };
}
const tipo = (pz, t) => pz.find((p) => p.tipo === t);

describe('KAN-460 · não habitacional nos cinco primeiros anos (CC art. 1110.º n.º 4)', () => {
  const NH = { finalidade: 'nh', celebracao: '2024-12-20' };

  test('o pzOposicao diz até quando o senhorio não se pode opor', () => {
    const { app, c } = noDia('2026-08-20', { start: '2025-01-01', end: '2026-12-31' }, NH);
    assert.equal(app.pzOposicao(c).semOposicaoAte, '2029-12-31');
  });

  test('os prazos não mandam enviar a oposição, e o fim diz porquê', () => {
    let r = noDia('2026-08-20', { start: '2025-01-01', end: '2026-12-31' }, NH);
    assert.equal(tipo(r.pz, 'oposicao'), undefined, 'sem a oposição a 02/09/2026');
    r = noDia('2026-11-15', { start: '2025-01-01', end: '2026-12-31' }, NH);
    const fim = tipo(r.pz, 'fim');
    assert.ok(fim, 'o fim do prazo entra a 60 dias');
    assert.match(fim.sub, /Nos cinco primeiros anos do contrato, até 31\/12\/2029, o senhorio não se pode opor à renovação, salvo cláusula no contrato \(Código Civil, art\. 1110\.º n\.º 4\): a 31\/12\/2026 o contrato renova-se, salvo se o inquilino se opuser\./);
    assert.doesNotMatch(fim.sub, /Sem oposição/);
  });

  test('a frase do formulário e a da ficha dizem o mesmo, sem o «tem de chegar até» da oposição', () => {
    const { app, c, pz } = noDia('2026-08-20', { start: '2025-01-01', end: '2026-12-31' }, NH);
    const f = app.ctFraseDoPrazo(c);
    assert.match(f, /^2 anos\. Nos cinco primeiros anos do contrato, até 31\/12\/2029/);
    assert.doesNotMatch(f, /tem de chegar até/);
    const topo = app.ctTopoDaFicha(c, app.db.properties[0], pz);
    assert.match(topo, /<p class="small ct-op">Nos cinco primeiros anos do contrato, até 31\/12\/2029/);
    assert.doesNotMatch(topo, /tem de chegar até/);
  });

  test('correção do verificador: a frase ressalva a cláusula no contrato (art. 1110.º n.º 1) e a oposição do inquilino', () => {
    const { app, c } = noDia('2026-08-20', { start: '2025-01-01', end: '2026-12-31' }, NH);
    assert.equal(app.ctFraseDoPrazo(c), '2 anos. Nos cinco primeiros anos do contrato, até 31/12/2029, o senhorio não se pode opor à renovação, salvo cláusula no contrato (Código Civil, art. 1110.º n.º 4): a 31/12/2026 o contrato renova-se, salvo se o inquilino se opuser.');
  });

  test('controlo: com o termo depois dos cinco anos, a oposição volta com o «tem de chegar até»', () => {
    const { app, c } = noDia('2030-04-01', { start: '2025-01-01', end: '2030-12-31' }, NH);
    const o = app.pzOposicao(c);
    assert.equal(o.semOposicaoAte, undefined);
    assert.equal(o.alvo, '2030-05-05');
    assert.match(app.ctFraseDoPrazo(c), /Para não renovar, o aviso ao inquilino tem de chegar até 05\/05\/2030 \(240 dias\)/);
    const op = tipo(app.prazosDe('2030-04-01'), 'oposicao');
    assert.match(op.sub, /tem de chegar até 05\/05\/2030/);
  });

  test('controlo: o não habitacional celebrado antes de 13/02/2019 fica com a oposição', () => {
    const { pz } = noDia('2026-08-20', { start: '2018-01-01', end: '2026-12-31' },
      { finalidade: 'nh', celebracao: '2017-12-20', renovacoes: [{ inicio: '2023-01-01', fim: '2026-12-31' }] });
    assert.match(tipo(pz, 'oposicao').sub, /tem de chegar até 02\/09\/2026/);
  });

  test('controlo: sem a celebração, conta o início (antes de 2019 fica com a oposição)', () => {
    const r = noDia('2018-08-20', { start: '2018-01-01', end: '2018-12-31' }, { finalidade: 'nh' });
    assert.equal(r.app.pzOposicao(r.c).semOposicaoAte, undefined);
    const s = noDia('2026-08-20', { start: '2025-01-01', end: '2026-12-31' }, { finalidade: 'nh' });
    assert.equal(s.app.pzOposicao(s.c).semOposicaoAte, '2029-12-31');
  });

  test('controlo: o contrato de cinco anos exatos fica com a oposição (a regra do 1097.º n.º 3)', () => {
    const { pz } = noDia('2029-08-20', { start: '2025-01-01', end: '2029-12-31' }, NH);
    assert.match(tipo(pz, 'oposicao').sub, /tem de chegar até 02\/09\/2029/);
  });

  test('controlo: a habitação continua com os três anos do art. 1097.º n.º 3', () => {
    const { app, c, pz } = noDia('2026-08-20', { start: '2026-01-01', end: '2026-12-31' }, { finalidade: 'hp', celebracao: '2025-12-20' });
    assert.equal(app.pzOposicao(c).semOposicaoAte, undefined);
    assert.match(tipo(pz, 'oposicao').sub, /o contrato continua até 20\/12\/2028/);
  });
});
