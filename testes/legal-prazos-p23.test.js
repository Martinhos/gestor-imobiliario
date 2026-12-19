// As propostas da folha 2.3 para os ficheiros da folha 2.1 (contrato.js e
// movimento.js), aplicadas a 2026-12-19, um bloco por cartão:
// - KAN-461: num imóvel que arrendas e subarrendas, só se oferecem as
//   isenções do quadro 6E (contrato.js:ctIsencoesOferecidas), e nenhuma frase
//   da ficha diz «quadro 6D» (contrato.js:ctIsencaoQuadro).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar } from './arnes.js';

/* A app com um contrato num imóvel, subarrendado ou não.
   Recebe: fisco — o bloco fiscal; sub — true para o imóvel subarrendado;
   hoje — 'AAAA-MM-DD' (opcional); extra — campos do contrato (opcional).
   Devolve: {app, c}. */
function comContrato(fisco, sub, hoje = '2026-10-20', extra = {}) {
  const app = carregarApp({ hoje });
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2', use: 'investimento', ownerIds: ['O1'],
    subarrendamento: sub ? { ativo: true, nifSenhorio: '123456789', rendaMensal: 400 } : undefined })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · T2', propertyId: 'P1', tenantIds: ['T1'], rent: 500, start: '2026-01-10', end: '2029-01-09', active: true },
    extra, { fisco: Object.assign({ estado: 'declarado', finalidade: 'hp', celebracao: '2026-01-05' }, fisco) }))];
  app.db.transactions = [];
  return { app, c: app.db.contracts[0] };
}
const ids = (app, c) => app.ctIsencoesOferecidas(c).map((o) => o.v);

describe('KAN-461 · o subarrendamento e as isenções (propostas 2 e 3 da folha 2.3)', () => {
  test('num imóvel subarrendado só se oferecem as isenções do 6E; fora dele, as outras também', () => {
    const s = comContrato({}, true);
    const os = ids(s.app, s.c);
    assert.ok(os.includes('pma') && os.includes('pmae'), os.join());
    for (const x of ['paa', 'prerau', 'al']) assert.ok(!os.includes(x), x + ' não se oferece num imóvel subarrendado');
    const n = comContrato({}, false);
    assert.ok(ids(n.app, n.c).includes('paa'), 'sem subarrendamento o PAA continua');
  });

  test('a já escolhida fica, para se ver e trocar', () => {
    const s = comContrato({ isencao: 'paa' }, true);
    assert.ok(ids(s.app, s.c).includes('paa'));
  });

  test('a ficha e o «?» de um contrato subarrendado falam do 6E e do quadro 5, nunca do 6D', () => {
    const { app, c } = comContrato({ isencao: 'pma' }, true);
    const texto = app.ctIsencaoTexto('pma', c);
    assert.match(texto, /Declara-se no quadro 6E do Anexo F \(código 02\)\./);
    assert.doesNotMatch(texto, /6D/);
    const ficha = app.ctAtDaFicha(c);
    assert.doesNotMatch(ficha, /6D/);
    assert.match(ficha, /quadro 5 · sublocação isenta, quadro 6E/);
  });

  test('controlo: sem subarrendamento, o 6D e a linha do 4.1', () => {
    const { app, c } = comContrato({ isencao: 'pma' }, false);
    assert.match(app.ctIsencaoTexto('pma', c), /Declara-se no quadro 6D do Anexo F \(código 02\)\./);
    assert.match(app.ctAtDaFicha(c), /linha do quadro 4\.1 do Anexo F, sem imposto, e o quadro 6D aponta para ela \(código 02\)/);
  });
});
