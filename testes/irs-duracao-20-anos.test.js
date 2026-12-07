// A fronteira dos 20 anos na redução do IRS pela duração (CIRS art. 72.º
// n.os 4 e 5, KAN-239): um contrato de 20 anos exatos (240 meses) fica no
// n.º 5, nos dois regimes que as regras da app têm.
//
// A letra da lei, no Diário da República:
// - Lei n.º 3/2019 (em vigor de 10 de janeiro a 30 de setembro de 2019):
//   n.º 4 «igual ou superior a dez anos e inferior a 20 anos», n.º 5
//   «duração superior a 20 anos» (os 20 anos exatos ficavam de fora dos dois);
// - Lei n.º 119/2019 (em vigor desde 1 de outubro de 2019): n.º 5 «com duração
//   igual ou superior a vinte anos» (redução de 18 pontos), e a Lei n.º 2/2020
//   manteve a frase ao juntar o DHD;
// - Lei n.º 56/2023 (contratos e renovações desde 7 de outubro de 2023): n.º 5
//   «com duração igual ou superior a 20 anos» (redução de 20 pontos).
// As regras da app são as dos rendimentos de 2025 e 2026, a que se aplica a
// redação desde 1 de outubro de 2019 (regime de 2019) ou a de 2023: em ambas,
// 240 meses ou mais é o n.º 5. O que aqui se guarda: 239, 240 e 241 meses em
// cada regime, nas regras dos dois anos e no simulador dos guias, que lê as
// regras de 2026 do mesmo ficheiro.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';
import { regrasIrs } from '../worker/src/lib/irs-regras.js';
import { simularIrsDasRendas } from '../worker/src/lib/simulador-irs.js';

const app = carregarApp({ hoje: '2027-02-01' });
afterEach(() => repor(app));

beforeEach(() => {
  limpar(app);
  app.db.owners.push(app.normPerson({ id: 'eu', name: 'Eu' }));
  app.db.tenants.push(app.normPerson({ id: 't1', name: 'Ana', nif: '123456789' }));
  app.db.properties.push(app.normProp({ id: 'P1', name: 'T2', ownerIds: ['eu'], freguesiaCodigo: '110658', tipoPredio: 'U', matrix: '1', purchaseDate: '2010-01-01' }));
});

/* Um contrato de habitação permanente na base, celebrado no dia em que começa,
   com a renda de 2 500 € (acima do limite da renda moderada de 2026, para a
   taxa ser só a da duração).
   Recebe: start, end — 'AAAA-MM-DD'.
   Devolve: o contrato (fica em db.contracts). */
function ct(start, end) {
  const c = app.normContract({ id: 'C1', name: 'T2', propertyId: 'P1', tenantIds: ['t1'], rent: 2500, active: true, start, end,
    fisco: { estado: 'declarado', numero: '1', finalidade: 'hp' } });
  Object.assign(c.fisco, { estado: 'declarado', numero: '1', finalidade: 'hp', celebracao: start });
  app.db.contracts.push(c);
  return c;
}

/* Os três prazos à volta dos 20 anos, a começar num dia 1 de março.
   Recebe: ano — o ano do início (o fim cai em fevereiro/março de ano + 20).
   Devolve: [[meses, fim]] — 239, 240 e 241 meses. */
function prazos(ano) {
  const f = ano + 20, bissexto = (f % 4 === 0 && f % 100 !== 0) || f % 400 === 0;
  return [[239, f + '-01-31'], [240, f + '-02-' + (bissexto ? '29' : '28')], [241, f + '-03-31']];
}

const casos = [
  { regime: 'de 2019 (Lei n.º 119/2019: «igual ou superior a vinte anos»)', inicio: 2020, taxas: { 239: [14, 4], 240: [10, 5], 241: [10, 5] } },
  { regime: 'de 2023 (Lei n.º 56/2023: «igual ou superior a 20 anos»)', inicio: 2024, taxas: { 239: [10, 4], 240: [5, 5], 241: [5, 5] } },
];

describe('KAN-239 · 20 anos exatos ficam no n.º 5 do art. 72.º', () => {
  for (const k of casos) {
    for (const ano of [2025, 2026]) {
      test('regime ' + k.regime + ', regras de ' + ano + ': 239, 240 e 241 meses', () => {
        for (const [meses, fim] of prazos(k.inicio)) {
          app.db.contracts.length = 0;
          const ini = k.inicio + '-03-01', c = ct(ini, fim);
          assert.equal(app.irsMeses(ini, fim), meses, 'controlo: a duração de ' + ini + ' a ' + fim);
          const p = app.irsCadeia(c, ano)[0];
          const [taxa, n] = k.taxas[meses];
          assert.equal(p.taxa, taxa, meses + ' meses: a taxa');
          assert.equal(p.n, n, meses + ' meses: o número do art. 72.º');
          assert.equal(app.irsTaxa(c, ano).taxa, taxa, meses + ' meses: a taxa do ano');
          assert.equal(app.irsTaxa(c, ano).motivo, 'duracao');
        }
      });
    }
  }

  test('celebrado a 1 de março de 2019 (ainda com a Lei n.º 3/2019) por 20 anos exatos: nos rendimentos de 2025 e 2026, n.º 5 a 10 %', () => {
    const c = ct('2019-03-01', '2039-02-28');
    assert.equal(app.irsMeses('2019-03-01', '2039-02-28'), 240);
    for (const ano of [2025, 2026]) {
      const p = app.irsCadeia(c, ano)[0];
      assert.equal(p.taxa, 10, ano + ': a taxa');
      assert.equal(p.n, 5, ano + ': o n.º 5');
    }
  });

  test('nas regras dos dois anos, o escalão mais longo de cada regime começa nos 240 meses e é o n.º 5', () => {
    for (const ano of [2025, 2026]) {
      const regs = app.irsAno(ano).taxas.duracao;
      assert.equal(regs.length, 2, ano + ': os dois regimes');
      for (const r of regs) {
        const maior = r.escaloes.slice().sort((a, b) => b.meses - a.meses)[0];
        assert.equal(maior.meses, 240, ano + ' ' + r.desde);
        assert.equal(maior.n, 5, ano + ' ' + r.desde);
      }
    }
  });
});

describe('KAN-239 · o simulador dos guias dá o mesmo nos 20 anos', () => {
  const R = regrasIrs(2026);
  for (const [inicio, t19, t20] of [['2020-03-01', 14, 10], ['2024-03-01', 10, 5]]) {
    test('início a ' + inicio + ': 19 anos ' + t19 + ' %, 20 anos ' + t20 + ' %', () => {
      const s19 = simularIrsDasRendas({ rendaMensal: 2500, finalidade: 'hp', inicio, prazo: 19 }, R);
      const s20 = simularIrsDasRendas({ rendaMensal: 2500, finalidade: 'hp', inicio, prazo: 20 }, R);
      assert.equal(s19.semEnglobar.taxa, t19);
      assert.equal(s20.semEnglobar.taxa, t20);
      assert.equal(s20.semEnglobar.motivo, 'duracao');
    });
  }
});
