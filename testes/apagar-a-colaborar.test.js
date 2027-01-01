// O que um colaborador apaga num imóvel de outra pessoa (KAN-597). Sem «Editar
// a ficha», o «del» nunca saía do aparelho: o que a pessoa apagava ficava no
// servidor e voltava-lhe. E a outra metade, que é a razão de haver uma guarda:
// perder o acesso, um estado incompleto ou uma conta trocada não apagam nada.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, casa, registo, cargo, darCargo, estado } from './lib/api.js';
import { aparelho, ler, enviar } from './lib/aparelho.js';

const HOJE = '2027-01-05';
const SEM_FICHA = ['tx.add', 'rec.add', 'visit.add', 'contract.add', 'report.view', 'tenant.view'];

/* Duas casas da Ana, com o Bruno a colaborar nas duas: na H1, um contrato e dois
   movimentos dele; na H2, um movimento dela.
   Recebe: perms (opcional) — as permissões do cargo.
   Devolve: promessa de { env, ana, bruno, b — o aparelho do Bruno, já em dia }. */
async function montar(perms = SEM_FICHA) {
  const env = ambiente();
  const ana = await conta(env, 'Ana', { plano: 'pro' }), bruno = await conta(env, 'Bruno', { plano: 'pro' });
  for (const h of ['H1', 'H2']) await casa(env, ana, h, { id: h, name: 'Casa ' + h, use: 'investimento', loans: [] });
  const tx = (id, h) => ({ id, kind: 'expense', category: 'Obras', propertyId: h, amount: 10, date: '2026-12-02' });
  await registo(env, 'H1', 'contract', 'C1', { id: 'C1', propertyId: 'H1', rent: 500, start: '2026-01-01', end: '', payDay: 1, active: true, autoRec: false }, bruno);
  await registo(env, 'H1', 'tx', 'T1', tx('T1', 'H1'), bruno);
  await registo(env, 'H1', 'tx', 'T2', tx('T2', 'H1'), bruno);
  await registo(env, 'H2', 'tx', 'T3', tx('T3', 'H2'), ana);
  await cargo(env, ana, 'Cargo', perms, 'G1'); await darCargo(env, ana, bruno, 'G1', ['H1', 'H2']);
  const b = await aparelho(env, bruno, { hoje: HOJE }); await enviar(b);
  return { env, ana, bruno, b };
}

/* O que está vivo na base.
   Recebe: env. Devolve: promessa de 'casa/id', por ordem. */
const vivos = async (env) => (await env.DB.prepare('SELECT house_id, id FROM records WHERE deleted = 0').all()).results.map((r) => r.house_id + '/' + r.id).sort();
const TODOS = ['H1/C1', 'H1/T1', 'H1/T2', 'H2/T3'];

/* Tira do aparelho os registos de um imóvel, sem os apagar um a um.
   Recebe: b — a app; h — o imóvel. Devolve: nada. */
function semRegistos(b, h) {
  for (const k of ['contracts', 'transactions', 'visits']) b.db[k] = b.db[k].filter((r) => r.propertyId !== h);
}

describe('KAN-597: o que um colaborador apaga chega ao servidor', () => {
  test('sem «Editar a ficha», o movimento e o contrato que criou desaparecem também ao dono', async () => {
    for (const perms of [SEM_FICHA, [...SEM_FICHA, 'house.edit']]) {
      const { env, ana, b } = await montar(perms);
      b.db.transactions = b.db.transactions.filter((t) => t.id !== 'T1'); b.db.contracts = []; b.save(); await enviar(b);
      assert.deepEqual(await vivos(env), ['H1/T2', 'H2/T3']);
      const a = await aparelho(env, ana, { hoje: HOJE });
      assert.deepEqual([...a.db.transactions.map((t) => t.id)].sort(), ['T2', 'T3']);
      await ler(b);
      assert.ok(!b.db.transactions.some((t) => t.id === 'T1'), 'e não volta a quem o apagou');
    }
  });
  test('apagado sem rede, não volta quando a leitura chega antes do envio', async () => {
    const { env, b } = await montar();
    b.db.transactions = b.db.transactions.filter((t) => t.id !== 'T1');
    await ler(b);
    assert.ok(!b.db.transactions.some((t) => t.id === 'T1'));
    await enviar(b);
    assert.deepEqual(await vivos(env), ['H1/C1', 'H1/T2', 'H2/T3']);
  });
  test('o que não criou continua a ser do dono', async () => {
    const { env, b } = await montar();
    b.db.transactions = b.db.transactions.filter((t) => t.id !== 'T3'); b.save(); await enviar(b);
    assert.deepEqual(await vivos(env), TODOS);
    await ler(b);
    assert.ok(b.db.transactions.some((t) => t.id === 'T3'), 'e volta a quem o tentou apagar');
  });
});

describe('KAN-597: deixar de ver não é apagar', () => {
  const casos = {
    'o aparelho esvaziado': (b) => { b.db.properties = []; semRegistos(b, 'H1'); semRegistos(b, 'H2'); },
    'sair do imóvel': (b) => { b.casasQueDeixei(['H1']); },
    'tirado do imóvel, e o aparelho por saber': async (b, { env }) => {
      await env.DB.prepare("DELETE FROM collaborator_houses WHERE house_id = 'H1'").run();
      b.db.properties = b.db.properties.filter((p) => p.id !== 'H1'); semRegistos(b, 'H1');
    },
    'uma leitura sem registos': async (b, { env, bruno }) => { const s = await estado(env, bruno); s.records = []; b.applyState(s); },
    'uma leitura sem o imóvel': async (b, { env, bruno }) => { const s = await estado(env, bruno); s.houses = s.houses.filter((h) => h.id !== 'H1'); b.applyState(s); },
    'o cargo encolhido, antes de o retrato se refazer': (b) => { for (const h of ['H1', 'H2']) b.CW.cargos[h].perms = []; },
    'o cargo encolhido pelo dono': async (b, { env }) => { await env.DB.prepare("UPDATE roles SET perms = '[\"visit.view\"]'").run(); await ler(b); },
    'uma cópia reposta sem os registos do imóvel': (b) => { semRegistos(b, 'H1'); b.armarReposicao(Date.now() + 1e6); },
    'outra conta no mesmo aparelho': async (b, { env }) => {
      const c = await conta(env, 'Carla', { plano: 'pro' });
      b.startSync = () => {};   // o ciclo de 30 segundos deixava o teste aberto
      b.finishLogin({ id: c.id, name: c.name, email: c.email }); b.CW.user.token = c.token;
    },
  };
  for (const [nome, fazer] of Object.entries(casos)) {
    test(nome, async () => {
      const x = await montar();
      await fazer(x.b, x); await enviar(x.b); await ler(x.b); await enviar(x.b);
      assert.deepEqual(await vivos(x.env), TODOS);
    });
  }
});
