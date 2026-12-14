// O /api/sync recusa HTML onde um registo tem um número ou uma data (KAN-462).
//
// Um colaborador com um cargo pequeno («Contratos», com contract.add) gravava
// pelo /api/sync um contrato com HTML no dia do pagamento, e a ficha do
// contrato do dono pintava-o: uma camada do tamanho do ecrã com um
// data-click, e o primeiro toque do dono corria a função (apagava o imóvel).
// A app escapa agora esses campos; o servidor recusa-os com 422, por operação
// (worker/src/lib/escritas.js:validarOp com o
// worker/src/lib/tipos-dos-campos.js:camposComTipoErrado), e o resto do
// pedido grava. O que a app grava, também os números em texto das versões
// antigas, continua a passar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { ambiente, conta, casa, sync, cargo, darCargo } from './lib/api.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const HTML = '<div class="modal open" data-click="delProp(\'H1\');_ok()"></div>';

/* A operação de um registo da casa H1.
   Recebe: kind; id; data — os campos (o id junta-se).
   Devolve: a operação, como o cliente a manda. */
const op = (kind, id, data) => ({ op: 'put', scope: 'record', houseId: 'H1', kind, id, data: Object.assign({ id }, data) });

/* O JSON de um registo da casa H1 na base.
   Recebe: env; kind; id.
   Devolve: a promessa do objeto, ou null. */
async function naBase(env, kind, id) {
  const r = await env.DB.prepare('SELECT data, deleted FROM records WHERE house_id = ? AND kind = ? AND id = ?').bind('H1', kind, id).first();
  return r && !r.deleted ? JSON.parse(r.data) : null;
}

/* Uma dona com a casa H1.
   Recebe: nada.
   Devolve: a promessa de { env, D }. */
async function dona() {
  const env = ambiente();
  const D = await conta(env, 'Dona');
  await casa(env, D, 'H1', { name: 'T2', purchaseDate: '2019-05-06' });
  return { env, D };
}

describe('o /api/sync e os campos de número e de data', () => {
  test('o ataque da auditoria: o colaborador com contract.add grava HTML no dia do pagamento, e é recusado', async () => {
    const { env, D } = await dona();
    const C = await conta(env, 'Colaborador');
    await cargo(env, D, 'Contratos', ['contract.view', 'contract.add'], 'RC');
    await darCargo(env, D, C, 'RC', ['H1']);
    const r = await sync(env, C, [
      op('contract', 'c1', { name: 'Ana', propertyId: 'H1', rent: 800, payDay: HTML, start: '2026-02-01' }),
      op('contract', 'c2', { name: 'Rui', propertyId: 'H1', rent: 700, payDay: 8, start: '2026-02-01' }),
    ]);
    assert.equal(r[0].ok, false);
    assert.equal(r[0].status, 422);
    assert.equal(r[0].error, 'O registo traz texto onde se espera um número ou uma data (payDay).');
    assert.deepEqual(r[1], { ok: true }, 'o resto do pedido grava');
    assert.equal(await naBase(env, 'contract', 'c1'), null, 'o recusado não fica na base');
    assert.equal((await naBase(env, 'contract', 'c2')).payDay, 8);
  });

  test('o inquilino, a ficha da casa, o movimento, o planeado e a visita, com HTML num campo de data ou de número', async () => {
    const { env, D } = await dona();
    const r = await sync(env, D, [
      op('tenant', 't1', { name: 'Ana', birth: '">' + HTML }),
      { op: 'put', scope: 'house', houseId: 'H1', data: { id: 'H1', name: 'T2', purchaseDate: '2019-05-06', energyValid: HTML, loans: [] } },
      op('tx', 'x1', { kind: 'expense', label: 'Obras', amount: [HTML], date: '2026-11-01', propertyId: 'H1' }),
      op('rec', 'r1', { name: 'Renda', next: '2026-12-01', tx: { amount: 800, date: HTML } }),
      op('visit', 'v1', { nomes: 'Ana', propertyId: 'H1', date: '2026-12-10', start: HTML }),
      { op: 'put', scope: 'user', kind: 'tenant', id: 'u1', data: { id: 'u1', name: 'Eva', ccValid: HTML } },
    ]);
    assert.deepEqual(r.map((x) => x.status), [422, 422, 422, 422, 422, 422]);
    assert.match(r[1].error, /\(energyValid\)/);
    assert.match(r[3].error, /\(tx\.date\)/);
    assert.equal(await naBase(env, 'tenant', 't1'), null);
    const h = await env.DB.prepare('SELECT data FROM houses WHERE id = ?').bind('H1').first();
    assert.equal(JSON.parse(h.data).energyValid, undefined, 'a ficha da casa ficou como estava');
  });

  test('o que a app grava passa: números, números em texto (versões antigas), a vírgula, null e o vazio', async () => {
    const { env, D } = await dona();
    const r = await sync(env, D, [
      op('contract', 'c1', { name: 'Ana', propertyId: 'H1', rent: '1250', taxRate: '25', payDay: '8', payDayTo: null, increase: '2,5',
        deposit: 2500, advance: 0, start: '2025-09-01', end: '', inventory: [{ id: 'i1', name: 'Sofá', qty: '1' }] }),
      op('tenant', 't1', { name: '<b>o nome é texto livre</b>', birth: '1990-04-02', ccValid: '' }),
      { op: 'put', scope: 'house', houseId: 'H1', data: { id: 'H1', name: 'T2', purchaseDate: '2019-05-06', energyValid: '2036-02-06',
        loans: [{ id: 'L1', name: 'Aquisição', rate: 0, euribor: 2.1, spread: '1,0', fixedYears: 5, start: '2020-01-10' }] } },
      op('visit', 'v1', { nomes: 'Ana', propertyId: 'H1', date: '2026-12-10', start: '09:30', end: '' }),
    ]);
    assert.deepEqual(r, [{ ok: true }, { ok: true }, { ok: true }, { ok: true }]);
  });
});
