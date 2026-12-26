// Os campos de número e de data de um registo, do lado do servidor (KAN-462).
//
// O /api/sync guardava qualquer JSON num registo: um colaborador com um cargo
// pequeno gravava HTML no dia do pagamento de um contrato ou na data de
// nascimento de um inquilino, e a app do dono pintava-o. A app escapa agora
// esses valores; o worker/src/lib/tipos-dos-campos.js é a segunda porta: diz
// que campos conhecidos de número ou de data trazem outra coisa, para o
// validarOp os recusar com 400.
//
// O que se prova: o HTML (e uma lista ou um objeto) num desses campos é
// apanhado, com o caminho; o que a app grava e o que as versões antigas
// gravavam (o «5» em texto, a vírgula, o null, o vazio) passa; e nenhum
// registo dos modelos do Lab, com os planeados que nascem deles, é recusado.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { camposComTipoErrado, valorServe, fraseTipoErrado, CAMPOS } from '../worker/src/lib/tipos-dos-campos.js';
import { carregarTudo } from './arnes.js';

const HTML = '<div class="modal open" data-click="delProp(\'P1\');_ok()"></div>';

describe('o que conta como número e como data', () => {
  test('os números que a app grava, e os que as versões antigas gravavam em texto', () => {
    for (const v of [0, 8, 2.5, -3, null, undefined, '', '5', '2,5', ' 1 200,50 ', '1.200,50', '-3', '25%', '800 €', true, false]) {
      assert.equal(valorServe(v, 'número'), true, JSON.stringify(v));
    }
  });

  test('as datas e as horas que a app grava (e um instante em número)', () => {
    for (const v of ['2026-12-10', '2026-12', '10/12/2026', '09:30', '2026-12-10T09:30:00.000Z', '', null, undefined, 1765360000000]) {
      assert.equal(valorServe(v, 'data'), true, JSON.stringify(v));
    }
  });

  test('texto com marcas, aspas ou letras não é número nem data', () => {
    for (const tipo of ['número', 'data']) {
      for (const v of [HTML, '8"><img src=x>', "8' data-click='x()'", 'oito', '5<b>', '&lt;', '2026-12-10<']) {
        assert.equal(valorServe(v, tipo), false, tipo + ' ' + JSON.stringify(v));
      }
    }
  });

  test('uma lista ou um objeto nunca serve (o String de [«<div…>»] é o próprio HTML)', () => {
    for (const tipo of ['número', 'data']) {
      assert.equal(valorServe([HTML], tipo), false);
      assert.equal(valorServe([5], tipo), false);
      assert.equal(valorServe({ a: 1 }, tipo), false);
    }
    assert.equal(valorServe(true, 'data'), false, 'um sim/não não é uma data');
  });
});

describe('camposComTipoErrado', () => {
  test('o contrato da auditoria: HTML no dia do pagamento e no aumento', () => {
    const c = { id: 'C1', propertyId: 'P1', rent: 800, payDay: HTML, payDayTo: null, increase: '2,5' + HTML, start: '2026-02-01', end: '' };
    assert.deepEqual(camposComTipoErrado('contract', c), ['payDay', 'increase']);
  });

  test('o inquilino da auditoria: HTML na data de nascimento e na validade do CC', () => {
    assert.deepEqual(camposComTipoErrado('tenant', { id: 'T1', name: 'Ana', birth: '">' + HTML, ccValid: [HTML] }), ['birth', 'ccValid']);
    assert.deepEqual(camposComTipoErrado('tenant', { id: 'T1', name: '<b>o nome é texto livre</b>', birth: '1990-04-02', ccValid: '' }), [],
      'o nome é texto (a app escapa-o); só os campos de número e de data se medem');
  });

  test('a ficha da casa: a data do certificado, as quotas, os quartos e cada hipoteca, pelo caminho', () => {
    const p = {
      id: 'P1', name: 'T2', value: 280000, purchaseDate: '2019-05-06', energyValid: HTML,
      ownerShares: { O1: 60, O2: HTML }, rooms: [{ id: 'r1', parte: 30 }, { id: 'r2', parte: HTML }],
      loans: [
        { id: 'L1', rate: 2, euribor: '2,1', spread: 1, start: '2020-01-10', produtos: [{ id: 'x', spread: 0.2, meses: 12 }] },
        { id: 'L2', rate: HTML, spread: [1], start: '2024-01-10', produtos: [{ id: 'y', tan: HTML }] },
      ],
      reabilitacao: { inicio: '2020-01-01', conclusao: HTML },
    };
    assert.deepEqual(camposComTipoErrado('house', p).sort(), [
      'energyValid', 'loans[1].produtos[0].tan', 'loans[1].rate', 'loans[1].spread', 'ownerShares.O2', 'reabilitacao.conclusao', 'rooms[1].parte',
    ]);
  });

  test('o contrato por dentro: o inventário, as chaves e o bloco fiscal', () => {
    const c = {
      id: 'C1', rent: '800', inventory: [{ id: 'i1', qty: 2 }, { id: 'i2', qty: HTML }], keys: [{ id: 'k1', qty: '1' }],
      fisco: { extrasMensais: 0, rendaAnterior: HTML, impostoEstrangeiro: { 2025: 120, 2026: HTML }, cessacao: { data: HTML, motivo: '01' },
        renovacoes: [{ inicio: '2027-02-01', fim: '2028-01-31' }] },
    };
    assert.deepEqual(camposComTipoErrado('contract', c).sort(),
      ['fisco.cessacao.data', 'fisco.impostoEstrangeiro.2026', 'fisco.rendaAnterior', 'inventory[1].qty']);
  });

  test('o movimento, o planeado (com o movimento dentro), o modelo e a visita', () => {
    assert.deepEqual(camposComTipoErrado('tx', { amount: HTML, date: '2026-11-01', retencao: 0, periodo: '2026-11', split: { mode: 'value', parts: { O1: '400', O2: HTML } } }),
      ['amount', 'split.parts.O2']);
    assert.deepEqual(camposComTipoErrado('rec', { next: '2026-12-01', until: HTML, tx: { amount: 800, date: HTML } }), ['until', 'tx.date']);
    assert.deepEqual(camposComTipoErrado('tpl', { name: 'Renda', tx: { amount: [800] } }), ['tx.amount']);
    assert.deepEqual(camposComTipoErrado('visit', { date: '2026-12-10', start: '09:30', end: HTML }), ['end']);
  });

  test('um kind sem campos conhecidos, um data que não é objeto e um caminho com outra forma não dão nada', () => {
    assert.deepEqual(camposComTipoErrado('group', { ids: [HTML] }), []);
    assert.deepEqual(camposComTipoErrado('settings', { growth: HTML }), []);
    assert.deepEqual(camposComTipoErrado('contract', null), []);
    assert.deepEqual(camposComTipoErrado('contract', [HTML]), []);
    assert.deepEqual(camposComTipoErrado('__proto__', {}), [], 'o kind não chega ao protótipo da tabela');
    assert.deepEqual(camposComTipoErrado('house', { loans: { 0: { rate: HTML } }, rooms: 'nada' }), [],
      'uma lista que não é lista não se percorre (a app não a pinta como tal)');
  });

  test('um registo antigo, com os números em texto e os campos em falta, passa inteiro', () => {
    const antigo = { id: 'c1', propertyId: 'p1', tenantIds: ['t1'], rent: '1250', taxRate: '25', deposit: '2500', payDay: '8',
      start: '2025-09-01', increase: '2.5', inventory: [{ id: 'i1', name: 'Sofá', qty: '1' }] };
    assert.deepEqual(camposComTipoErrado('contract', antigo), []);
  });

  test('a frase da recusa diz os três primeiros campos', () => {
    assert.equal(fraseTipoErrado(['payDay']), 'O registo traz texto onde se espera um número ou uma data (payDay).');
    assert.match(fraseTipoErrado(['a', 'b', 'c', 'd']), /\(a, b, c…\)\.$/);
  });

  test('cada caminho da tabela tem um tipo conhecido', () => {
    for (const [kind, t] of Object.entries(CAMPOS)) {
      for (const [c, tipo] of Object.entries(t)) assert.ok(tipo === 'número' || tipo === 'data' || tipo === 'texto', kind + ' ' + c);
    }
  });
});

describe('nenhum registo legítimo é recusado', () => {
  test('os modelos do Lab (o exemplo incluído), com os planeados que nascem deles, passam todos', () => {
    const app = carregarTudo({ hoje: '2026-12-10' });
    ['render', 'buildNav', 'toast', 'save', 'refreshDetail', 'avisoComVer'].forEach((k) => { app[k] = () => {}; });
    app.CW.user = { id: 'eu', name: 'Eu', email: 'eu@exemplo.pt' };
    const KIND = { properties: 'house', contracts: 'contract', tenants: 'tenant', owners: 'owner', transactions: 'tx', templates: 'tpl', recurring: 'rec' };
    let n = 0;
    const mal = [];
    for (const m of app.MODELOS_CENARIOS) {
      const d = m.construir();
      app.db.owners = d.owners.length ? d.owners : [app.normPerson({ id: 'eu', name: 'Eu' })];
      for (const k of ['properties', 'tenants', 'contracts', 'transactions', 'templates', 'recurring']) app.db[k] = d[k] || [];
      app.syncAllContractRecs(); app.syncAllLoanRecs(); app.syncAllPropRecs();
      for (const lista of Object.keys(KIND)) {
        for (const x of app.db[lista] || []) {
          n++;
          const r = camposComTipoErrado(KIND[lista], JSON.parse(JSON.stringify(x)));
          if (r.length) mal.push(m.id + ' ' + lista + ':' + x.id + ' ' + r.join(','));
        }
      }
    }
    assert.ok(n > 500, 'os modelos trouxeram registos (' + n + ')');
    assert.deepEqual(mal, []);
  });
});
