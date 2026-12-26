// Um contrato que não se renova sozinho: a habitação não permanente, sem
// estipulação (Código Civil, art. 1096.º n.º 2, na redação da Lei n.º
// 13/2019), e o contrato que diz que não se renova (fisco.renovavel false; o
// n.º 1 renova «salvo estipulação em contrário»). A pergunta é uma só
// (prazos.js:pzRenovaSe), e os prazos, a ficha, a frase do formulário e a
// renovação mínima respondem com ela: sem oposição a avisar, o fim diz que o
// contrato acaba e, passado o termo, pede a renovação combinada ou o fim.
// Ficam como estavam a habitação permanente, a habitação não permanente com
// a renovação estipulada, a celebrada de 12/11/2012 a 12/02/2019 (a redação
// da Lei n.º 31/2012 só tirava a renovação aos contratos até 30 dias: um
// ponto por decidir, que a app deixa como era) e a de antes de 27/06/2006 (o
// RAU). A de 27/06/2006 a 11/11/2012 não se renova: a redação de 2006 do
// art. 1096.º n.º 1 (Lei n.º 6/2006) já a excluía (correção do verificador).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar } from './arnes.js';

/* A app num dia, com um contrato na base.
   Recebe: hoje — 'AAAA-MM-DD'; datas — {start, end}; fisco — o bloco fiscal.
   Devolve: {app, c, pz} — a app, o contrato e os prazos desse dia. */
function noDia(hoje, datas, fisco) {
  const app = carregarApp({ hoje });
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'Quarto', use: 'investimento', ownerIds: ['O1'] })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · Quarto', propertyId: 'P1', tenantIds: ['T1'], rent: 400, active: true }, datas,
    { fisco: Object.assign({ estado: 'declarado' }, fisco) }))];
  app.db.transactions = [];
  return { app, c: app.db.contracts[0], pz: app.prazosDe(hoje) };
}
const tipo = (pz, t) => pz.find((p) => p.tipo === t);
const ESTUDANTE = { start: '2026-09-01', end: '2027-06-30' };
const HNP = { finalidade: 'hnp', celebracao: '2026-08-25' };

describe('KAN-443 · a pergunta «renova-se?» (prazos.js:pzRenovaSe)', () => {
  test('não: habitação não permanente sem estipulação, e o contrato que diz que não se renova', () => {
    assert.equal(noDia('2027-05-15', ESTUDANTE, HNP).app.pzRenovaSe(noDia('2027-05-15', ESTUDANTE, HNP).c), false);
    const r = noDia('2026-10-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp', renovavel: false });
    assert.equal(r.app.pzRenovaSe(r.c), false);
    const n = noDia('2026-10-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'nh', renovavel: false });
    assert.equal(n.app.pzRenovaSe(n.c), false, 'o não habitacional também: art. 1110.º n.º 3, «salvo estipulação»');
  });

  test('sim: habitação permanente, por indicar, não habitacional, e a não permanente com a renovação estipulada', () => {
    for (const f of [{ finalidade: 'hp' }, { finalidade: '' }, { finalidade: 'nh' }, { finalidade: 'hnp', renovavel: true }]) {
      const r = noDia('2026-10-20', { start: '2024-01-01', end: '2026-12-31' }, f);
      assert.equal(r.app.pzRenovaSe(r.c), true, JSON.stringify(f));
    }
  });

  test('a habitação não permanente celebrada de 12/11/2012 a 12/02/2019 fica como era (renovável, INCERTO)', () => {
    const r = noDia('2026-10-20', { start: '2018-01-01', end: '2026-12-31' }, { finalidade: 'hnp', celebracao: '2017-12-20' });
    assert.equal(r.app.pzRenovaSe(r.c), true);
    for (const cel of ['2012-11-12', '2019-02-12']) {
      const s = noDia('2026-10-20', { start: cel, end: '2026-12-31' }, { finalidade: 'hnp', celebracao: cel });
      assert.equal(s.app.pzRenovaSe(s.c), true, cel);
    }
  });

  test('correção do verificador: a habitação não permanente de 27/06/2006 a 11/11/2012 não se renova (Lei n.º 6/2006, art. 1096.º n.º 1); a do RAU fica como era', () => {
    for (const cel of ['2006-06-27', '2010-05-01', '2012-11-11']) {
      const r = noDia('2026-10-20', { start: cel, end: '2026-12-31' }, { finalidade: 'hnp', celebracao: cel });
      assert.equal(r.app.pzRenovaSe(r.c), false, cel);
      assert.equal(tipo(r.pz, 'oposicao'), undefined, cel + ': sem oposição a avisar');
    }
    const rau = noDia('2026-10-20', { start: '2005-01-01', end: '2026-12-31' }, { finalidade: 'hnp', celebracao: '2006-06-26' });
    assert.equal(rau.app.pzRenovaSe(rau.c), true, 'antes de 27/06/2006 (o RAU) fica como era');
  });

  test('a renovação mínima responde com a mesma pergunta', () => {
    const r = noDia('2026-10-20', { start: '2025-01-01', end: '2025-12-31' }, { finalidade: 'hp', celebracao: '2024-12-20', renovavel: false });
    assert.equal(r.app.ctRenovacaoMinima(r.c), 0);
    r.c.fisco.renovavel = null;
    assert.equal(r.app.ctRenovacaoMinima(r.c), 36);
  });
});

describe('KAN-443 · os prazos, a ficha e o formulário de um contrato que não se renova', () => {
  test('sem oposição a avisar; o fim diz que acaba', () => {
    const { pz } = noDia('2027-05-15', ESTUDANTE, HNP);
    assert.equal(tipo(pz, 'oposicao'), undefined);
    const fim = tipo(pz, 'fim');
    assert.equal(fim.sub, 'Termina a 30/06/2027. Com o motivo da transitoriedade escrito no contrato, não se renova sozinho: não há oposição a avisar, e se continuar por acordo regista-se a renovação («Renovar…»). Sem o motivo escrito, renova-se, e para não renovar é preciso o aviso de oposição (Código Civil, art. 1095.º n.º 3).');
    assert.doesNotMatch(fim.sub, /renova-se automaticamente/);
  });

  test('passado o termo, pede a renovação combinada ou o fim', () => {
    const fim = tipo(noDia('2027-07-15', ESTUDANTE, HNP).pz, 'fim');
    assert.match(fim.sub, /^O prazo acabou a 30\/06\/2027\. Com o motivo da transitoriedade escrito no contrato, não se renova sozinho: se continuou depois disso por acordo, regista a renovação/);
    assert.match(fim.sub, /termina-o \(«Terminar contrato»\)\. Se o inquilino ficou sem acordo, opõe-te por escrito: ao fim de um ano no gozo da casa sem oposição, o contrato renova-se \(Código Civil, art\. 1056\.º\)\.$/, 'correção do verificador: o art. 1056.º');
  });

  test('o contrato que diz que não se renova: também sem oposição', () => {
    const { pz } = noDia('2026-09-01', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp', renovavel: false });
    assert.equal(tipo(pz, 'oposicao'), undefined, 'o aviso de 02/09/2026 não sai');
  });

  test('a frase do formulário e a da ficha deixam de falar em oposição', () => {
    const { app, c, pz } = noDia('2026-10-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp', renovavel: false });
    assert.equal(app.ctFraseDoPrazo(c), '3 anos. Não se renova sozinho: acaba a 31/12/2026, sem aviso de oposição. Se continuar por acordo, regista-se a renovação.');
    assert.equal(app.ctOposicao(c), null, 'sem os 120 dias inventados');
    const topo = app.ctTopoDaFicha(c, app.db.properties[0], pz);
    assert.match(topo, /<p class="small ct-op">Termina a 31\/12\/2026\. Este contrato não se renova sozinho/);
    assert.doesNotMatch(topo, /tem de chegar até/);
  });

  test('correção do verificador: na habitação não permanente a frase é condicional ao motivo escrito (CC art. 1095.º n.º 3; DL 160/2006, art. 2.º d)); no «não se renova» não', () => {
    const h = noDia('2027-05-15', ESTUDANTE, HNP);
    assert.equal(h.app.pzRenovaSe(h.c), false, 'a pergunta continua a dar não');
    assert.equal(h.app.ctFraseDoPrazo(h.c), '10 meses. Com o motivo da transitoriedade escrito no contrato, não se renova sozinho: acaba a 30/06/2027, sem aviso de oposição. Se continuar por acordo, regista-se a renovação. Sem o motivo escrito, renova-se, e para não renovar é preciso o aviso de oposição (Código Civil, art. 1095.º n.º 3).');
    assert.match(h.app.ctTopoDaFicha(h.c, h.app.db.properties[0], []), /Termina a 30\/06\/2027\. Com o motivo da transitoriedade escrito no contrato, não se renova sozinho/);
    const r = noDia('2026-10-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp', renovavel: false });
    assert.doesNotMatch(r.app.ctFraseDoPrazo(r.c), /motivo/);
    const n = noDia('2026-10-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hnp', renovavel: false });
    assert.doesNotMatch(n.app.ctFraseDoPrazo(n.c), /motivo/, 'a não permanente com «não se renova» escrito também não');
  });

  test('controlo: a habitação permanente continua com a oposição e o «tem de chegar até»', () => {
    const { app, c, pz } = noDia('2026-08-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp', celebracao: '2023-12-20' });
    assert.match(tipo(pz, 'oposicao').sub, /tem de chegar até 02\/09\/2026/);
    assert.match(app.ctFraseDoPrazo(c), /Para não renovar, o aviso ao inquilino tem de chegar até 02\/09\/2026/);
  });

  test('controlo: a habitação não permanente com a renovação estipulada tem a oposição', () => {
    const { pz } = noDia('2027-03-15', ESTUDANTE, Object.assign({ renovavel: true }, HNP));
    assert.match(tipo(pz, 'oposicao').sub, /tem de chegar até 01\/05\/2027 \(60 dias\)/);
  });
});
