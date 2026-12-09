// A data que o «Renovar…» e a folha do «Terminar» propõem para a renovação
// (contrato.js:ctRenovacaoSugerida, KAN-233). O Código Civil, na redação da
// Lei n.º 13/2019 (em vigor a 13 de fevereiro de 2019):
// - art. 1096.º n.º 1: «Salvo estipulação em contrário, o contrato celebrado
//   com prazo certo renova-se automaticamente no seu termo e por períodos
//   sucessivos de igual duração ou de três anos se esta for inferior»;
// - art. 1096.º n.º 2: sem renovação automática nos contratos do art. 1095.º
//   n.º 3 (habitação não permanente ou fins especiais transitórios);
// - art. 1110.º n.º 3 (não habitacional): «de igual duração ou de cinco anos
//   se esta for inferior».
// O que aqui se guarda: um contrato de habitação de 1, 2, 3 e 5 anos (os mais
// curtos renovam-se por três), o não habitacional (por cinco), a finalidade
// por indicar como habitação, e os casos em que a proposta repete a duração:
// a habitação não permanente, o DHD, o contrato que diz que não se renova, o
// imóvel fora de Portugal e o contrato celebrado antes de 13 de fevereiro de
// 2019; e as frases por baixo da data nas duas janelas.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-10-08' });
afterEach(() => repor(app));

/* Um contrato com o imóvel, o dono e a inquilina na base.
   Recebe: extra — campos do contrato; fisco (opcional) — campos do bloco
   fiscal (a finalidade é 'hp' sem ele); pais (opcional) — o país do imóvel.
   Devolve: o contrato guardado em db.contracts. */
function monta(extra, fisco, pais) {
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp(Object.assign({ id: 'P1', name: 'T2 Lisboa', use: 'investimento', ownerIds: ['O1'] }, pais ? { pais } : {}))];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · T2', propertyId: 'P1', tenantIds: ['T1'], rent: 900 }, extra,
    { fisco: Object.assign({ estado: 'declarado', finalidade: 'hp' }, fisco || {}) }))];
  app.db.transactions = [];
  return app.db.contracts[0];
}
const sugere = (start, end, fisco, pais) => app.ctRenovacaoSugerida(monta({ start, end }, fisco, pais));

describe('KAN-233 · habitação: igual duração, ou três anos se for inferior (CC art. 1096.º n.º 1)', () => {
  test('1 ano renova por 3', () => assert.equal(sugere('2025-03-01', '2026-02-28'), '2029-02-28'));
  test('2 anos renova por 3', () => assert.equal(sugere('2024-03-01', '2026-02-28'), '2029-02-28'));
  test('3 anos renova por 3', () => assert.equal(sugere('2023-03-01', '2026-02-28'), '2029-02-28'));
  test('5 anos renova por 5', () => assert.equal(sugere('2021-03-01', '2026-02-28'), '2031-02-28'));
  test('a finalidade por indicar conta como habitação', () => assert.equal(sugere('2025-03-01', '2026-02-28', { finalidade: '' }), '2029-02-28'));
  test('um contrato de habitação mais curto do que um mês renova por 3 anos, e não em dias', () =>
    assert.equal(sugere('2026-01-31', '2026-02-09'), '2029-02-09'));
  test('a última renovação de 2 anos (escrita à mão) dá lugar a uma de 3', () => {
    const c = monta({ start: '2021-03-01', end: '2026-02-28' }, { renovacoes: [{ inicio: '2024-03-01', fim: '2026-02-28' }] });
    assert.equal(app.ctRenovacaoSugerida(c), '2029-02-28');
  });
  test('a renovação de 5 anos depois de outra repete-a', () => {
    const c = monta({ start: '2020-01-01', end: '2024-12-31' }, { renovacoes: [{ inicio: '2025-01-01', fim: '2029-12-31' }] });
    assert.equal(app.ctRenovacaoSugerida(c), '2034-12-31');
  });
});

describe('KAN-233 · não habitacional: igual duração, ou cinco anos se for inferior (CC art. 1110.º n.º 3)', () => {
  test('1 ano renova por 5', () => assert.equal(sugere('2025-03-01', '2026-02-28', { finalidade: 'nh' }), '2031-02-28'));
  test('3 anos renova por 5', () => assert.equal(sugere('2023-03-01', '2026-02-28', { finalidade: 'nh' }), '2031-02-28'));
  test('6 anos renova por 6', () => assert.equal(sugere('2020-03-01', '2026-02-28', { finalidade: 'nh' }), '2032-02-29'));
});

describe('KAN-233 · sem a renovação mínima da lei, a proposta repete a duração', () => {
  test('habitação não permanente (art. 1096.º n.º 2: sem renovação automática)', () => {
    assert.equal(sugere('2025-03-01', '2026-02-28', { finalidade: 'hnp' }), '2027-02-28');
    assert.equal(sugere('2026-01-31', '2026-02-09', { finalidade: 'hnp' }), '2026-02-19', 'sem um mês inteiro, em dias');
  });
  test('direito real de habitação duradoura', () => assert.equal(sugere('2025-03-01', '2026-02-28', { finalidade: 'dhd' }), '2027-02-28'));
  test('o contrato diz que não se renova (fisco.renovavel false): a renovação é combinada', () =>
    assert.equal(sugere('2025-03-01', '2026-02-28', { renovavel: false }), '2027-02-28'));
  test('o contrato diz que se renova (true) ou não diz (null): a lei', () => {
    assert.equal(sugere('2025-03-01', '2026-02-28', { renovavel: true }), '2029-02-28');
    assert.equal(sugere('2025-03-01', '2026-02-28', { renovavel: null }), '2029-02-28');
  });
  test('imóvel fora de Portugal: a lei é a do país', () => assert.equal(sugere('2025-03-01', '2026-02-28', {}, 'Espanha'), '2027-02-28'));
  test('celebrado antes de 13 de fevereiro de 2019 (antes da Lei n.º 13/2019): fica a mesma duração', () => {
    assert.equal(sugere('2018-03-01', '2019-02-28', { celebracao: '2018-02-20' }), '2020-02-29');
    assert.equal(sugere('2018-03-01', '2019-02-28'), '2020-02-29', 'sem a celebração, o início');
    assert.equal(sugere('2019-03-01', '2020-02-29', { celebracao: '2019-02-13' }), '2023-02-28', 'celebrado no dia em que a lei entrou em vigor: três anos');
  });
  test('sem fim, nada', () => assert.equal(sugere('2025-03-01', ''), ''));
});

describe('KAN-233 · as frases por baixo da data', () => {
  test('habitação, não habitacional e sem mínimo', () => {
    assert.equal(app.ctRenovacaoDica(monta({ start: '2025-03-01', end: '2026-02-28' }), false),
      'A data proposta repete a duração do período que agora acaba, ou três anos se ele for mais curto (Código Civil, art. 1096.º).');
    assert.equal(app.ctRenovacaoDica(monta({ start: '2025-03-01', end: '2026-02-28' }, { finalidade: 'nh' }), true),
      'A data proposta repete a duração do período que acabou, ou cinco anos se ele foi mais curto (Código Civil, art. 1110.º).');
    assert.equal(app.ctRenovacaoDica(monta({ start: '2025-03-01', end: '2026-02-28' }, { finalidade: 'hnp' }), false),
      'A data proposta repete a duração do período que agora acaba.');
  });

  test('a janela «Renovar…» de um contrato de um ano propõe três anos e di-lo', () => {
    monta({ start: '2025-11-01', end: '2026-10-31' });
    const abertas = [];
    app.openModal = (titulo, corpo) => { abertas.push({ titulo, corpo }); return {}; };
    app.ctRenovar('C1');
    const j = abertas.pop();
    assert.equal(j.titulo, 'Renovar contrato');
    assert.match(j.corpo, /id="c_renfim" type="date" value="2029-10-31"/);
    assert.match(j.corpo, /ou três anos se ele for mais curto \(Código Civil, art\. 1096\.º\)/);
  });

  test('a folha do «Terminar» com o termo passado propõe três anos num contrato de um ano sem redução', () => {
    const c = monta({ start: '2022-01-01', end: '2022-12-31' });
    const h = app.ctRenovacaoNaFolha(c, '2022-12-31');
    assert.match(h, /id="c_cesRenFim" type="date" value="2025-12-31"/);
    assert.match(h, /A data proposta repete a duração do período que acabou, ou três anos se ele foi mais curto \(Código Civil, art\. 1096\.º\)\. Confirma-a no contrato\./);
  });
});
