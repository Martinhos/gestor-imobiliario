// A app aberta de um dia para o outro (KAN-586): quem a deixa aberta na noite
// de 31 de dezembro via, a 1 de janeiro, o ano velho com o mês novo, e o
// resultado anual vinha vezes 12. O ciclo de 30 segundos (cloud/nucleo.js:syncCycle)
// dá pelo dia novo e redesenha; o que a pessoa escolheu à mão não muda.
//
// As contas, à mão: 600 € por mês em 2026 dão 7200 € no ano. A 1 de janeiro de
// 2027, com a renda de janeiro registada, são 600 € num mês, 7200 € a 12 meses.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, limpar, repor, relogioFixo, igual, perto } from './arnes.js';

const app = carregarTudo({ hoje: '2026-12-31T23:30' });
const noEcra = () => app.document.getElementById('view').innerHTML.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0\u202f]+/g, ' ');
const anual = () => app.metrics(app.YEAR, null, { share: true }).noiAnual;
const passaPara = (quando) => { app.Date = relogioFixo(quando); };

/* A app aberta no Painel a 31 de dezembro às 23:30, já desenhada.
   Devolve: nada. */
function abre() {
  const db = limpar(app);
  app.definirServicosDesligados([]);
  app.CW.user = { id: 'u1', name: 'Ana', email: 'ana@teste.local' };
  app.CW.trancado = false;
  app.pushNow = () => Promise.resolve();
  app.pullNow = () => Promise.resolve();
  app.document.hidden = false;
  db.properties.push(app.normProp({ id: 'P1', name: 'T2', value: 120000, purchase: 90000 }));
  db.contracts.push(app.normContract({ id: 'C1', propertyId: 'P1', rent: 600, start: '2026-01-01', payDay: 1 }));
  for (let m = 1; m <= 13; m++) {
    const date = m > 12 ? '2027-01-01' : '2026-' + String(m).padStart(2, '0') + '-01';
    db.transactions.push(app.normTx({ id: 'r' + m, kind: 'income', label: 'Renda', category: 'Rendas', amount: 600, propertyId: 'P1', contractId: 'C1', date }));
  }
  passaPara('2026-12-31T23:30');
  app.tab = 'dashboard';
  app.render();
}

describe('KAN-586: a app aberta na passagem do ano', () => {
  beforeEach(abre);
  afterEach(() => repor(app));
  afterEach(() => { app.document.hidden = false; });

  test('depois da meia-noite, o ciclo redesenha o Painel com o ano novo e as contas certas', () => {
    assert.match(noEcra(), /acumulado 2026/);
    perto(anual(), 7200);
    passaPara('2027-01-01T00:01');
    app.syncCycle();
    assert.equal(app.YEAR, 2027);
    assert.match(noEcra(), /acumulado 2027/);
    assert.doesNotMatch(noEcra(), /acumulado 2026/);
    perto(anual(), 7200);
    assert.equal(app.fiscoAnoAtual(), 2026, 'a Declaração é a do ano que acabou');
  });

  test('no intervalo até ao ciclo, 2026 continua a ser um ano inteiro e não um mês vezes 12', () => {
    passaPara('2027-01-01T00:01');
    assert.equal(app.YEAR, 2026, 'ainda ninguém o acertou');
    perto(anual(), 7200);
  });

  test('qualquer desenho acerta o ano, sem esperar pelo ciclo', () => {
    passaPara('2027-01-01T00:01');
    app.render();
    assert.equal(app.YEAR, 2027);
    assert.match(noEcra(), /acumulado 2027/);
  });

  test('o que se escolheu à mão fica: o ano da Declaração, o período dos Movimentos e a página', () => {
    app.fiscoAno = 2025; app.txDe = '2026-01-01'; app.txAte = '2026-12-31'; app.tab = 'transactions';
    passaPara('2027-01-01T00:01');
    app.syncCycle();
    igual([app.YEAR, Number(app.fiscoAno), Number(app.fiscoAnoAtual()), app.txDe, app.txAte, app.tab], [2027, 2025, 2025, '2026-01-01', '2026-12-31', 'transactions']);
  });

  test('com uma janela aberta, alguém a escrever ou a app escondida, o ecrã espera pelo ciclo seguinte', () => {
    const casos = [
      [() => app.modalStack.push({}), () => app.modalStack.pop()],
      [() => { app.document.activeElement = { tagName: 'INPUT', type: 'text' }; }, () => { app.document.activeElement = null; }],
      [() => { app.document.hidden = true; }, () => { app.document.hidden = false; }],
    ];
    for (const [poe, tira] of casos) {
      passaPara('2026-12-31T23:30'); app.render();
      passaPara('2027-01-01T00:01');
      poe(); app.syncCycle();
      assert.match(noEcra(), /acumulado 2026/, 'não se mexe por baixo de quem está a meio');
      tira(); app.syncCycle();
      assert.match(noEcra(), /acumulado 2027/);
    }
  });

  test('sem rede também passa ao ano novo', async () => {
    app.pushNow = () => Promise.reject(new Error('sem rede')).catch(() => {});
    passaPara('2027-01-01T00:01');
    app.syncCycle();
    await new Promise((r) => setImmediate(r));
    assert.match(noEcra(), /acumulado 2027/);
  });

  test('a passagem de mês também redesenha, e dentro do mesmo dia não', () => {
    passaPara('2027-01-31T23:30'); app.render();
    let vezes = 0;
    const desenha = app.render;
    app.render = () => { vezes++; desenha(); };
    app.syncCycle();
    assert.equal(vezes, 0, 'o mesmo dia');
    passaPara('2027-02-01T00:01');
    app.syncCycle();
    assert.equal(vezes, 1);
    perto(anual(), 3600);   // 600 € em dois meses
    app.syncCycle();
    assert.equal(vezes, 1, 'só uma vez por dia');
  });
});
