// A caução e as rendas antecipadas acima do que a lei deixa: o Código Civil,
// art. 1076.º (na redação da Lei n.º 24-D/2022, em vigor a 1 de janeiro de
// 2023), limita a caução a duas rendas (n.º 2) e a antecipação da renda a
// dois meses, com acordo escrito (n.º 1). O campo «Rendas antecipadas» do
// formulário conta todas as rendas pagas na assinatura, e só uma, a do mês em
// curso, pode já vencer-se nesse dia: com mais de três passa sempre dos dois
// meses, e o aviso sai aí. A frase não diz que a primeira se vence na
// celebração: o art. 1075.º n.º 2 só vale sem convenção em contrário
// (correção do verificador). O formulário mostra um aviso âmbar (contrato.js:ctAvisoCaucao), sem
// bloquear: os contratos celebrados antes de 2023 ficam sem ele.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-10-20' });
afterEach(() => repor(app));

/* Um contrato com a renda de 900 € e a celebração dada.
   Recebe: deposit — a caução; advance — as rendas antecipadas; celebracao.
   Devolve: o contrato normalizado. */
function contrato(deposit, advance, celebracao) {
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2', use: 'investimento', ownerIds: ['O1'] })];
  return app.normContract({ id: 'C1', propertyId: 'P1', rent: 900, deposit, advance, start: '2026-11-01', end: '2029-10-31',
    fisco: { estado: 'declarado', finalidade: 'hp', celebracao } });
}

describe('KAN-442 · a caução e as rendas antecipadas (CC art. 1076.º)', () => {
  test('caução de três rendas: o aviso diz o limite de duas', () => {
    assert.match(app.ctAvisoCaucao(contrato(2700, 0, '2026-10-25')),
      /^A lei limita a caução a duas rendas \(Código Civil, art\. 1076\.º n\.º 2\): com esta renda, até 1\s?800,00\s?€\.$/u);
  });

  test('seis rendas na assinatura: o aviso diz o teto, a que já se vence e as dos dois meses seguintes', () => {
    assert.match(app.ctAvisoCaucao(contrato(0, 6, '2026-10-25')),
      /^A lei só deixa antecipar a renda até dois meses, com acordo escrito \(Código Civil, art\. 1076\.º n\.º 1\): na assinatura, a renda que já se vence nesse dia e, no máximo, as dos dois meses seguintes\.$/);
  });

  test('correção do verificador: o aviso não dá o art. 1075.º n.º 2 como regra, e o teto fica em três', () => {
    assert.doesNotMatch(app.ctAvisoCaucao(contrato(0, 6, '2026-10-25')), /1075|vence na celebração/);
    assert.equal(app.ctAvisoCaucao(contrato(0, 3, '2026-10-25')), '', 'três rendas na assinatura podem caber nos dois meses');
    assert.match(app.ctAvisoCaucao(contrato(0, 4, '2026-10-25')), /dois meses seguintes/);
  });

  test('o formulário mostra o aviso por baixo da caução, sem bloquear', () => {
    let corpo = '';
    app.openModal = (t, b) => { corpo = b; };
    const c = contrato(2700, 6, '2026-10-25');
    app.db.contracts = [c];
    app.ctModal('C1');
    assert.match(corpo, /<p class="hint ct-colado" id="c_caucaoAviso"><b class="amber">A lei limita a caução a duas rendas/);
    assert.match(corpo, /id="c_dep"[^>]*data-input="liveNet\(\)"/);
  });

  test('controlo: duas rendas de caução e três na assinatura não avisam', () => {
    assert.equal(app.ctAvisoCaucao(contrato(1800, 3, '2026-10-25')), '');
  });

  test('controlo: um contrato celebrado antes de 2023 não avisa', () => {
    assert.equal(app.ctAvisoCaucao(contrato(2700, 6, '2020-10-25')), '');
  });

  test('um contrato novo, sem celebração nem início, avisa', () => {
    const c = contrato(2700, 0, '');
    c.start = '';
    assert.match(app.ctAvisoCaucao(c), /duas rendas/);
  });
});
