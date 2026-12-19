// O Código Civil, art. 1096.º, só se cita onde ele renova o contrato. Na folha
// do «Terminar» com o termo já passado (contrato.js:ctRenovacaoNaFolha) e no
// «Reativar» (contrato.js:ctRenovar), um contrato que não se renova sozinho
// (prazos.js:pzRenovaSe: a habitação não permanente, art. 1096.º n.º 2, ou o
// contrato que diz que não se renova) já não lê «renovou-se (Código Civil,
// art. 1096.º)»: lê que o que continuou foi por acordo, e que se regista a
// renovação. A habitação permanente continua com o artigo, e o imóvel fora de
// Portugal sem ele.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar } from './arnes.js';

/* A app num dia, com um contrato ativo de termo passado na base.
   Recebe: hoje — 'AAAA-MM-DD'; datas — {start, end}; fisco — o bloco
   fiscal; pais (opcional) — o país do imóvel.
   Devolve: {app, c} — a app e o contrato. */
function noDia(hoje, datas, fisco, pais) {
  const app = carregarApp({ hoje });
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp(Object.assign({ id: 'P1', name: 'Quarto', use: 'investimento', ownerIds: ['O1'] }, pais ? { pais } : {}))];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · Quarto', propertyId: 'P1', tenantIds: ['T1'], rent: 400, active: true }, datas,
    { fisco: Object.assign({ estado: 'declarado' }, fisco) }))];
  app.db.transactions = [];
  return { app, c: app.db.contracts[0] };
}
/* O texto da folha do «Terminar» e o do «Reativar», sem as marcas.
   Recebe: app; c — o contrato.
   Devolve: {folha, reativar} — os dois textos. */
function frases(app, c) {
  const folha = app.ctRenovacaoNaFolha(c, app.irsFimEfetivo(c)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  let corpo = '';
  app.openModal = (t, b) => { corpo = b; };
  app.ctRenovar('C1', 1);
  return { folha, reativar: corpo.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') };
}

describe('KAN-349 · a citação do art. 1096.º só onde ele renova', () => {
  test('habitação não permanente: sem o artigo, por acordo', () => {
    const { app, c } = noDia('2027-07-15', { start: '2026-09-01', end: '2027-06-30' }, { finalidade: 'hnp', celebracao: '2026-08-25' });
    const f = frases(app, c);
    assert.doesNotMatch(f.folha, /1096/);
    assert.doesNotMatch(f.folha, /Se continuou depois disso, renovou-se/);
    assert.match(f.folha, /O prazo do contrato acabou a 30\/06\/2027\. Com o motivo da transitoriedade escrito no contrato, não se renova sozinho: se continuou depois disso por acordo, regista a renovação no contrato/);
    assert.match(f.reativar, /Com o motivo da transitoriedade escrito no contrato, não se renova sozinho: se continuou depois disso por acordo, a renovação começa a 01\/07\/2027/);
    assert.doesNotMatch(f.reativar, /renovou-se/);
  });

  test('o contrato que diz que não se renova: também por acordo', () => {
    const { app, c } = noDia('2027-01-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp', renovavel: false });
    const f = frases(app, c);
    assert.doesNotMatch(f.folha, /1096/);
    assert.match(f.folha, /Este contrato não se renova sozinho: se continuou depois disso por acordo/);
    assert.doesNotMatch(f.folha + f.reativar, /motivo da transitoriedade/, 'correção do verificador: sem a condição no «não se renova»');
  });

  test('correção do verificador: o Terminar e o Reativar dizem o art. 1056.º (um ano no gozo sem oposição renova)', () => {
    const F1056 = /Se o inquilino ficou sem acordo, opõe-te por escrito: ao fim de um ano no gozo da casa sem oposição, o contrato renova-se \(Código Civil, art\. 1056\.º\)\./;
    for (const fisco of [{ finalidade: 'hnp', celebracao: '2026-08-25' }, { finalidade: 'hp', renovavel: false }]) {
      const { app, c } = noDia('2027-07-15', { start: '2026-09-01', end: '2027-06-30' }, fisco);
      const f = frases(app, c);
      assert.match(f.folha, F1056, JSON.stringify(fisco));
      assert.match(f.reativar, F1056, JSON.stringify(fisco));
    }
    const { app, c } = noDia('2027-01-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp' });
    assert.doesNotMatch(frases(app, c).folha + frases(app, c).reativar, /1056/, 'o que se renova sozinho não precisa dele');
  });

  test('controlo: a habitação permanente continua a citar o art. 1096.º', () => {
    const { app, c } = noDia('2027-01-20', { start: '2024-01-01', end: '2026-12-31' }, { finalidade: 'hp' });
    const f = frases(app, c);
    assert.match(f.folha, /Se continuou depois disso, renovou-se \(Código Civil, art\. 1096\.º\)/);
    assert.match(f.reativar, /Se continuou depois disso, renovou-se: a renovação começa a 01\/01\/2027/);
  });

  test('controlo: fora de Portugal, sem o artigo e sem a regra daqui', () => {
    const { app, c } = noDia('2027-07-15', { start: '2026-09-01', end: '2027-06-30' }, { finalidade: 'hnp' }, 'Espanha');
    const f = frases(app, c);
    assert.match(f.folha, /Se continuou depois disso, renovou-se: a renovação regista-se/);
    assert.doesNotMatch(f.folha, /Código Civil/);
  });
});
