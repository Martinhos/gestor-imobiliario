// O que se lê na Visão geral, na Avaliação, nas Projeções e nas Definições:
// a língua de um senhorio, com um nome só para cada coisa. Cada teste chama a
// função que escreve o texto e confere o que a pessoa lê.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarApp({ hoje: '2026-09-06' });
afterEach(() => repor(app));

/* O que se lê de um pedaço de HTML: sem etiquetas e com os espaços juntos.
   Recebe: html — o HTML. Devolve: o texto. */
const lido = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* Os avisos (toast) que a app escreve, por ordem, em vez de os pintar.
   Recebe: nada. Devolve: o array onde vão ficando. */
function avisos() {
  const a = [];
  app.toast = (t) => { a.push(t); };
  return a;
}

beforeEach(() => {
  limpar(app);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }), app.normPerson({ id: 'bruno', name: 'Bruno' }));
  app.db.properties.push(app.normProp({ id: 'casa', name: 'Casa', value: 200000, purchase: 150000, ownerIds: ['ana', 'bruno'] }),
    app.normProp({ id: 'casa2', name: 'Casa 2', value: 100000, purchase: 80000, ownerIds: ['ana', 'bruno'] }));
  app.db.groups.push(app.normGroup({ id: 'G', name: 'Arrendadas', kind: 'prop', ids: ['casa', 'casa2'] }));
});
const mov = (extra) => app.db.transactions.push(app.normTx(Object.assign({ kind: 'expense', amount: 200, date: '2026-03-15', propertyId: 'casa', paidBy: 'bruno' }, extra)));

describe('KAN-322: acertar as contas entre proprietários chama-se sempre «acerto»', () => {
  test('a janela conta os acertos no número certo e diz o nome com que ficam nos Movimentos', () => {
    const abertas = janelasFalsas(app, 'render', 'save');
    mov();
    app.settleModal(null);
    const um = lido(abertas[0].b);
    assert.match(um, /Vai ser registado 1 acerto, 100,00 € no total\. Os saldos ficam a zero\./);
    assert.match(um, /Cada acerto fica nos Movimentos com o nome «Transferência entre proprietários», e podes editá-lo lá\./);
    assert.doesNotMatch(um, /Acertos anteriores/, 'sem acertos ainda');
    mov({ propertyId: 'casa2' });
    mov({ kind: 'settle', amount: 20, paidBy: 'ana', toId: 'bruno' });
    app.settleModal(null);
    const dois = lido(abertas[1].b);
    assert.match(dois, /Vão ser registados 2 acertos, 180,00 € no total\./);
    assert.match(dois, /Acertos anteriores 15\/03\/2026 · Casa · Ana → Bruno 20,00 €/);
    assert.doesNotMatch(um + dois, /transferências|[Ll]iquid/);
    assert.match(lido(abertas[1].f), /Registar pagamentos/, 'o botão fica');
  });

  test('os avisos dizem quantos acertos ficaram, e que não há nada por acertar', () => {
    janelasFalsas(app, 'render', 'save');
    const a = avisos();
    mov();
    app.doSettle(null);
    assert.equal(app.db.transactions.at(-1).label, 'Transferência entre proprietários', 'o nome gravado não muda');
    mov(); mov({ propertyId: 'casa2' });
    app.doSettle(null);
    app.doSettle(null);
    app.settleModal(null);
    assert.deepEqual(a, ['1 acerto registado. Saldos a zero.', '2 acertos registados. Saldos a zero.', 'Não há contas por acertar.', 'Não há contas por acertar.']);
  });

  test('com as contas em dia, os cartões da Visão geral e da Avaliação dizem que está tudo acertado', () => {
    mov(); mov({ kind: 'settle', amount: 100, paidBy: 'ana', toId: 'bruno' });
    assert.match(lido(app.contasCard(null)), /Está tudo acertado: ninguém deve nada a ninguém\./);
    assert.match(lido(app.avaContasCard(app.metrics(2026, null, { share: true }), null, null)), /Está tudo acertado\./);
  });
});
