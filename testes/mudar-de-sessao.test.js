// A resposta do GET /api/state pode trazer o cookie da sessão renovado
// (KAN-590). Se chegasse depois da de uma entrada, ou de uma palavra-passe
// nova, punha o cookie antigo por cima do novo e a pessoa ficava de fora. Por
// isso a app cancela o estado a caminho antes de mudar de sessão
// (web/cloud/nucleo.js:mudaASessao).

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor } from './arnes.js';

const app = carregarTudo();
afterEach(() => repor(app));

// um fetch que só responde quando se manda, e que sabe se o cancelaram
let pedidos;
beforeEach(() => {
  pedidos = [];
  app.estadosACaminho.length = 0;
  app.AbortController = AbortController;
  app.fetch = (path, opts) => new Promise((ok, falha) => {
    const p = { path, cancelado: false, responder: () => ok(new Response('{}', { status: 200 })) };
    if (opts.signal) opts.signal.addEventListener('abort', () => { p.cancelado = true; falha(new Error('AbortError')); });
    pedidos.push(p);
  });
});
const estado = () => { const r = app.api('GET', '/api/state'); r.catch(() => {}); return pedidos.at(-1); };

describe('KAN-590: mudar de sessão cancela o estado a caminho', () => {
  for (const [method, path] of [['POST', '/api/auth/login'], ['POST', '/api/auth/google'], ['POST', '/api/auth/logout'], ['POST', '/api/me/password'],
    ['DELETE', '/api/me/sessions'], ['DELETE', '/api/me'], ['POST', '/api/teste/trocar']]) {
    test(method + ' ' + path, async () => {
      const a = estado(), b = estado();
      const r = app.api(method, path, {});
      assert.deepEqual([a.cancelado, b.cancelado], [true, true]);
      assert.equal(pedidos.at(-1).cancelado, false, 'o próprio pedido segue');
      pedidos.at(-1).responder();
      await r;
    });
  }

  test('cancelado com o corpo a meio, rejeita em vez de dar um estado vazio, e a app não diz que ficou sem ligação', async () => {
    let soltar;
    app.fetch = () => Promise.resolve({ ok: true, status: 200, headers: new Headers(), text: () => new Promise((_, nao) => { soltar = nao; }), json: async () => ({}) });
    app.CW.user = { id: 'U1' };
    const aplicou = [], selos = [], antes = { a: app.applyState, s: app.setSyncBadge };
    app.applyState = (e) => aplicou.push(e); app.setSyncBadge = (s) => selos.push(s);
    try {
      const r = app.pullNow(true);
      await new Promise((ok) => setTimeout(ok, 5));
      app.api('POST', '/api/me/password', {}).catch(() => {});
      soltar(new Error('AbortError'));
      await r;
      assert.deepEqual(aplicou, []);
      assert.ok(!selos.includes('off'), selos.join());
    } finally { app.applyState = antes.a; app.setSyncBadge = antes.s; app.CW.user = null; }
  });

  test('os outros pedidos não mexem no estado a caminho, e ler a conta também não', () => {
    const a = estado();
    for (const [m, p] of [['POST', '/api/sync'], ['PUT', '/api/me/prefs'], ['GET', '/api/me'], ['POST', '/api/tickets']]) app.api(m, p, {}).catch(() => {});
    assert.equal(a.cancelado, false);
  });

  test('um estado que já chegou não fica na lista, e o seguinte volta a contar', async () => {
    const r = app.api('GET', '/api/state'); pedidos[0].responder(); await r;
    assert.equal(app.estadosACaminho.length, 0);
    const b = estado();
    app.api('POST', '/api/me/password', {}).catch(() => {});
    assert.equal(b.cancelado, true);
  });
});
