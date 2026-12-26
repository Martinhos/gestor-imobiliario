// Um registo apagado noutro aparelho não volta por causa de uma cópia velha
// (KAN-568).
//
// Um planeado de uma vez só já confirmado voltou a pedir para se confirmar, e
// a renda de um contrato apareceu duas vezes: o aparelho do outro
// proprietário, sem abrir a app desde antes de uma versão que acrescentou um
// campo aos movimentos (tx.notaPropria), tinha os dois como a versão antiga os
// guardou. A normalização nova fazia-os diferir do retrato, a app tomava isso
// por uma edição feita ali e enviava-os por cima do que já estava apagado.
//
// Dois clientes a sério (a app inteira com a nuvem, o fetch ligado ao worker)
// contra a D1 de teste. Depois, os controlos: uma edição feita sem rede, um
// registo novo e o «Anular» de um apagar continuam a chegar ao servidor.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { carregarTudo } from './arnes.js';
import { ambiente, conta, casa, comproprietario, registo } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const PLANEADO = {
  name: 'Ajuste de obras', every: 'once', next: '2026-11-10',
  tx: { kind: 'expense', label: 'Ajuste de obras', amount: 91.3, propertyId: 'H1', category: 'Condomínio' },
};
const chave = (kind, id) => 'r:H1:' + kind + ':' + id;
const planeado = (app, id) => (app.db.recurring || []).find((r) => r.id === id);
const enviados = (app, id) => app.__ops.filter((o) => o.id === id).map((o) => o.op);

/* Um cliente a sério: a app inteira com a nuvem e o fetch ligado ao worker,
   com a sessão da conta; o que pinta calado. Os ops de cada envio ficam em
   app.__ops; com app.__semRede = true nada chega ao servidor.
   Recebe: env; quem — a conta; antes (opcional) — o que pôr no aparelho
   antes de a app carregar.
   Devolve: o proxy da app. */
function cliente(env, quem, antes) {
  const app = carregarTudo(antes ? { antes } : undefined);
  const ops = [];
  app.fetch = (url, opts) => {
    opts = opts || {};
    if (app.__semRede) return Promise.reject(new Error('sem rede'));
    if (url === '/api/sync' && opts.body) ops.push(...JSON.parse(opts.body).ops);
    return handleApi(new Request('https://app.x.pt' + url, { method: opts.method || 'GET', headers: opts.headers, body: opts.body }), env, { waitUntil() {} });
  };
  app.__ops = ops;
  for (const n of ['toast', 'setSyncBadge', 'render', 'buildNav', 'subirPendentes']) app[n] = () => {};
  app.CW.user = { id: quem.id, name: quem.name, email: quem.email, token: quem.token };
  return app;
}
// Lê o estado como o ciclo lê, e desarma o envio que ele agenda.
async function ler(app) { await app.pullNow(true); app.clearTimeout(app.pushTimer); }
// Envia já o que houver por enviar.
async function enviar(app) { app.clearTimeout(app.pushTimer); await app.pushNow(); app.clearTimeout(app.pushTimer); }

/* A casa H1 da Ana, partilhada com o Bruno, com um planeado de uma vez só (R1).
   Devolve: {env, A, B}. */
async function partilhada() {
  const env = ambiente();
  const A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
  await casa(env, A, 'H1', { name: 'Soure', address: '' });
  await comproprietario(env, A, B, ['H1']);
  await registo(env, 'H1', 'rec', 'R1', PLANEADO, A);
  return { env, A, B };
}

/* Fecha a app e abre outra no mesmo aparelho.
   Recebe: env; quem; app — a que fecha; deAntes — verdadeiro para deixar os
   planeados como uma versão sem o campo notaPropria os guardava: a base, e o
   retrato feito dela.
   Devolve: a app nova, com o retrato lido. */
function reabrir(env, quem, app, deAntes) {
  app.rawSet(app.KEY, JSON.stringify(app.db));
  const guardado = {};
  for (const k of [app.KEY, 'gi_cloud_snap_' + quem.id, 'gi_cloud_base_' + quem.id, 'gi_cloud_owner']) guardado[k] = app.localStorage.getItem(k);
  if (deAntes) {
    const db = JSON.parse(guardado[app.KEY]), snap = JSON.parse(guardado['gi_cloud_snap_' + quem.id]);
    const map = app.exportEntities();
    (db.recurring || []).forEach((r) => {
      delete r.tx.notaPropria;
      const d = JSON.parse(JSON.stringify(map[chave('rec', r.id)].data));
      delete d.tx.notaPropria;
      snap[chave('rec', r.id)] = app.resumoDeTexto(JSON.stringify(d));
    });
    guardado[app.KEY] = JSON.stringify(db);
    guardado['gi_cloud_snap_' + quem.id] = JSON.stringify(snap);
  }
  const outra = cliente(env, quem, (janela) => {
    Object.keys(guardado).forEach((k) => { if (guardado[k] != null) janela.localStorage.setItem(k, guardado[k]); });
  });
  outra.loadSnap();
  return outra;
}

// O planeado na D1: true quando está vivo.
async function vivo(env, id) {
  const r = await env.DB.prepare('SELECT deleted FROM records WHERE kind = ? AND id = ?').bind('rec', id).first();
  return !!r && !r.deleted;
}

// A Ana confirma (ou apaga) o planeado: sai da base dela e do servidor.
async function tirar(app, id) {
  app.db.recurring = app.db.recurring.filter((r) => r.id !== id);
  await enviar(app);
}

describe('um registo apagado noutro aparelho', () => {
  test('não volta por causa de uma cópia que só difere na forma (uma versão nova com mais um campo)', async () => {
    const { env, A, B } = await partilhada();
    const cA = cliente(env, A), cB = cliente(env, B);
    await ler(cA); await ler(cB);
    await tirar(cA, 'R1');
    assert.equal(await vivo(env, 'R1'), false, 'a Ana confirmou-o');

    const velho = reabrir(env, B, cB, true);
    assert.ok(planeado(velho, 'R1'), 'o aparelho do Bruno ainda o tem');
    assert.notEqual(velho.snap[chave('rec', 'R1')], velho.resumoDeTexto(JSON.stringify(velho.exportEntities()[chave('rec', 'R1')].data)),
      'e difere do retrato sem ninguém lhe ter mexido');
    await enviar(velho);
    await ler(velho);
    assert.equal(planeado(velho, 'R1'), undefined, 'sai do aparelho dele');
    await enviar(velho);
    assert.deepEqual(enviados(velho, 'R1'), [], 'e não sobe');
    assert.equal(await vivo(env, 'R1'), false, 'continua apagado');
    await ler(cA);
    assert.equal(planeado(cA, 'R1'), undefined, 'e não volta à Ana');
  });

  test('o mesmo com uma casa inteira apagada lá: nem ela nem os registos voltam', async () => {
    const { env, A, B } = await partilhada();
    const cB = cliente(env, B);
    await ler(cB);
    await env.DB.prepare('UPDATE records SET deleted = 1').run();
    await env.DB.prepare('UPDATE houses SET deleted = 1').run();
    const velho = reabrir(env, B, cB, true);
    velho.snap['h:H1'] = '#velho:1'; velho.bases = {};
    await ler(velho);
    await enviar(velho);
    assert.ok(!velho.db.properties.some((p) => p.id === 'H1'), 'a casa sai');
    assert.deepEqual(velho.__ops.filter((o) => o.op === 'put' && o.scope !== 'user').map((o) => o.id || o.houseId), []);
    assert.ok(A.id);
  });
});

describe('o que continua a subir', () => {
  test('uma edição feita sem rede a um registo que outro apagou', async () => {
    const { env, A, B } = await partilhada();
    const cA = cliente(env, A), cB = cliente(env, B);
    await ler(cA); await ler(cB);
    cB.__semRede = true;
    planeado(cB, 'R1').tx.amount = 95;
    await enviar(cB);
    await tirar(cA, 'R1');
    const depois = reabrir(env, B, cB, false);
    await ler(depois);
    await enviar(depois);
    assert.equal(planeado(depois, 'R1').tx.amount, 95, 'a edição fica');
    assert.equal(await vivo(env, 'R1'), true, 'e sobe, como sempre');
  });

  test('um registo novo, feito sem rede', async () => {
    const { env, B } = await partilhada();
    const cB = cliente(env, B);
    await ler(cB);
    cB.__semRede = true;
    cB.db.recurring.push(cB.normRec(Object.assign({ id: 'R2' }, PLANEADO)));
    await enviar(cB);
    const depois = reabrir(env, B, cB, false);
    await ler(depois);
    await enviar(depois);
    assert.equal(await vivo(env, 'R2'), true);
  });

  test('o «Anular» de um apagar já enviado', async () => {
    const { env, A } = await partilhada();
    const cA = cliente(env, A);
    await ler(cA);
    const copia = JSON.parse(JSON.stringify(planeado(cA, 'R1')));
    await tirar(cA, 'R1');
    assert.equal(await vivo(env, 'R1'), false);
    cA.db.recurring.push(copia);
    await enviar(cA);
    assert.equal(await vivo(env, 'R1'), true);
  });

  test('sem uma leitura do servidor, a conta do que falta enviar não muda', async () => {
    const { env, B } = await partilhada();
    const cB = cliente(env, B);
    await ler(cB);
    const semNada = reabrir(env, B, cB, false).alteracoesPorEnviar();
    assert.equal(reabrir(env, B, cB, true).alteracoesPorEnviar(), semNada + 1, 'o que difere do retrato conta, com ou sem base');
  });
});
