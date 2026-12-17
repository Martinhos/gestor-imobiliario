// O motivo de «Pedir para ver a conta» (KAN-527-7): a equipa escreve-o ao
// pedir (obrigatório, de 5 a 300 caracteres), fica no pedido (a coluna motivo
// da 0044), na linha conta.pedir do rasto e no email, escapado; a pessoa lê-o
// no pedido antes de autorizar; o «Ver a conta» usa-o, sem o pedir de novo, e
// leva-o à vista e à linha conta.ver. Sai com a conta, como o resto.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { SUPORTE, chamar, corpoDe } from './lib/equipa.js';
import { tomarEAceitar } from './lib/leitura.js';
import { cartaPedidoVerConta } from '../worker/src/lib/correio.js';
import * as equipaApi from '../worker/src/equipa-api.js';

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

/* A pessoa com um pedido de ajuda, tomado e aceite pelo suporte.
   Recebe: extra (opcional) — o que se junta ao env.
   Devolve: promessa de { env, A, pedidoId }. */
async function pronto(extra) {
  const env = ambiente(extra);
  const A = await conta(env, 'Ana');
  const r = await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'A renda de março', body: 'Não aparece' }));
  assert.equal(r.status, 201);
  await tomarEAceitar(env, SUPORTE, r.id);
  return { env, A, pedidoId: r.id };
}

/* Pede para ver a conta, com o corpo dado.
   Recebe: env; pedidoId; corpo.
   Devolve: promessa de {status, ...o JSON}. */
const pedirConta = async (env, pedidoId, corpo) =>
  corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pedidoId + '/pedir-conta', corpo));

describe('o motivo ao pedir', () => {
  test('sem motivo, curto ou só espaços: 400, e nada fica pedido nem no rasto', async () => {
    const { env, pedidoId } = await pronto();
    for (const corpo of [{}, { motivo: '' }, { motivo: 'abcd' }, { motivo: '      ' }]) {
      const r = await pedirConta(env, pedidoId, corpo);
      assert.equal(r.status, 400, JSON.stringify(corpo));
      assert.match(r.error, /motivo/);
    }
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM autorizacoes_equipa').first()).n, 0);
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE acao = 'conta.pedir'").first()).n, 0);
  });

  test('fica no pedido (cortado a 300) e na linha conta.pedir; a pessoa lê-o com o assunto', async () => {
    const { env, A, pedidoId } = await pronto();
    const longo = 'Ver a renda  de março ' + 'x'.repeat(400);
    assert.equal((await pedirConta(env, pedidoId, { motivo: longo })).status, 201);
    const guardado = (await env.DB.prepare('SELECT motivo FROM autorizacoes_equipa').first()).motivo;
    assert.equal(guardado.length, 300);
    assert.ok(guardado.startsWith('Ver a renda de março x'), 'os espaços seguidos ficam um');
    const a = await env.DB.prepare("SELECT detalhe FROM audit_log WHERE acao = 'conta.pedir'").first();
    assert.equal(a.detalhe, 'pedido ' + pedidoId + ' · ' + guardado);
    assert.doesNotMatch(a.detalhe, /A renda de março/, 'o assunto (texto da pessoa) não entra no rasto');
    const lida = await resp(pedir(env, A, '/api/conta/autorizacao-equipa'));
    assert.equal(lida.pedidos[pedidoId].motivo, guardado);
    assert.equal(lida.pedidos[pedidoId].assunto, 'A renda de março');
    assert.ok(lida.marca, 'a marca dos pedidos vem com a autorização');
    // o back office vê-o no pedido
    const d = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + pedidoId));
    assert.equal(d.conta.motivo, guardado);
  });

  test('o email leva o motivo, escapado', async () => {
    const { env, pedidoId } = await pronto({ RESEND_API_KEY: 'k' });
    const enviados = [];
    globalThis.fetch = async (url, opts) => { enviados.push(JSON.parse(opts.body)); return new Response('{"id":"x"}'); };
    assert.equal((await pedirConta(env, pedidoId, { motivo: 'Ver a <b>renda</b> & o recibo' })).status, 201);
    assert.equal(enviados.length, 1);
    const e = enviados[0];
    assert.ok(e.text.includes('A equipa quer ver a tua conta para: Ver a <b>renda</b> & o recibo'));
    assert.ok(e.html.includes('A equipa quer ver a tua conta para: Ver a &lt;b&gt;renda&lt;/b&gt; &amp; o recibo'));
    assert.doesNotMatch(e.html, /<b>renda<\/b>/);
  });

  test('a carta sem motivo (um pedido de antes) fica como era', () => {
    const c = cartaPedidoVerConta({ APP_URL: 'https://x.test' }, 'abc', 'Assunto');
    assert.doesNotMatch(c.text || c.texto, /quer ver a tua conta para/);
  });
});

describe('o motivo ao ver a conta', () => {
  test('«Ver a conta» já não o pede: a vista e a linha conta.ver levam o do pedido', async () => {
    const { env, A, pedidoId } = await pronto();
    assert.equal((await pedirConta(env, pedidoId, { motivo: 'Ver a renda de março' })).status, 201);
    assert.equal((await resp(pedir(env, A, '/api/conta/autorizacao-equipa/' + pedidoId, 'POST', { resposta: 'autorizar' }))).status, 201);
    const r = await corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pessoas/' + A.id + '/ver', { pedidoId, motivo: 'outro qualquer' }));
    assert.equal(r.status, 201, JSON.stringify(r));
    const v = await env.DB.prepare('SELECT id, motivo FROM vistas_equipa').first();
    assert.equal(v.motivo, 'Ver a renda de março');
    const l = await env.DB.prepare("SELECT detalhe FROM audit_log WHERE acao = 'conta.ver'").first();
    assert.equal(l.detalhe, 'vista ' + v.id + ' · pedido ' + pedidoId + ' · Ver a renda de março');
  });
});

describe('a notificação do telemóvel (para o lib/push.js:notificar)', () => {
  test('só o tipo e a ligação: o título e o texto são os fixos do tipo, sem o assunto nem o motivo; abre o pedido, como o sino e o email', () => {
    const m = equipaApi.notificacaoDoPedidoDeConta({ id: 'abc-1', subject: 'A minha renda secreta' });
    assert.deepEqual(Object.keys(m).sort(), ['ligacao', 'tipo']);
    assert.equal(m.tipo, 'equipa.pedir');
    assert.equal(m.ligacao, '/?pedido=abc-1');
    assert.doesNotMatch(JSON.stringify(m), /secreta/);
  });
});
