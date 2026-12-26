// Ao Discord vai só o número e a ligação ao back office (KAN-458, decisão do
// Martinho de 2026-12-19): um pedido de ajuda novo, um erro, um limite
// atingido e as respostas do bot (/pedidos, /pedido, /erros e os botões) não
// levam o assunto nem o texto do pedido, a mensagem nem o detalhe de um erro,
// o nome, o email, o id da conta nem o IP. Levam o número e a ligação. A
// Política de Privacidade não nomeia o Discord entre quem recebe dados, e o
// texto de um pedido fala muitas vezes de inquilinos. Prova-se pelo caminho
// real (POST /api/tickets, o rateLimit, o bot assinado), com o webhook fingido.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, generateKeyPairSync, sign } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { rateLimit } from '../worker/src/lib/limites.js';
import { handleInteraction } from '../worker/src/discord.js';

const WEBHOOK = 'https://discord.example/api/webhooks/9/y';
const TEXTO = 'O inquilino Joao Silva (NIF 123456789) nao aparece no contrato';
const IP = '203.0.113.77';

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

/* O webhook fingido: guarda cada embed que lhe chega.
   Devolve: a lista dos embeds. */
function armarWebhook() {
  const embeds = [];
  globalThis.fetch = async (url, o) => {
    if (String(url) === WEBHOOK) { embeds.push(...JSON.parse(o.body).embeds); return new Response(null, { status: 204 }); }
    return new Response('não fingido', { status: 404 });
  };
  return embeds;
}

/* O que um aviso não pode levar: o texto, o NIF, o nome, o email, o id da
   conta e o IP, procurados no JSON sem as barras do escape do markdown.
   Recebe: o — o embed (ou a resposta inteira do bot); quem — a conta.
   Devolve: a lista do que se encontrou (vazia quando não leva nada). */
function oQueLeva(o, quem) {
  const s = JSON.stringify(o).replace(/\\\\/g, '');
  const procura = { texto: 'Joao Silva', nif: '123456789', nome: quem.name, email: quem.email, conta: quem.id, ip: IP };
  return Object.keys(procura).filter((k) => procura[k] && s.includes(procura[k]));
}

describe('um pedido de ajuda novo, pelo caminho real', () => {
  test('o aviso leva o número e a ligação, e nada do que a pessoa escreveu nem de quem é', async () => {
    const embeds = armarWebhook();
    const env = ambiente({ DISCORD_SUPORTE_WEBHOOK: WEBHOOK });
    const quem = await conta(env, 'Maria Senhoria');
    const fundo = [];
    const r = await handleApi(new Request('https://app.x.pt/api/tickets', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + quem.token, 'Content-Type': 'application/json', 'CF-Connecting-IP': IP },
      body: JSON.stringify({ kind: 'problema', subject: 'O NIF do Joao Silva', body: TEXTO, context: 'v126 · ' + IP }),
    }), env, { waitUntil(p) { fundo.push(p); } });
    await Promise.all(fundo);
    assert.equal(r.status, 201);
    const { id } = await r.json();
    assert.equal(embeds.length, 1, 'um aviso no canal do suporte');
    assert.deepEqual(oQueLeva(embeds[0], quem), [], 'sem texto, nome, email, conta nem IP');
    assert.equal(embeds[0].url, 'https://dev.rendorium.com/equipa#pedidos/' + id, 'a ligação ao pedido no back office');
    assert.match(embeds[0].title, new RegExp('pedido ' + id.slice(0, 8)), 'o número do pedido');
  });
});

describe('um limite atingido por IP', () => {
  test('o aviso diz o limite e o número, sem o IP', async () => {
    const embeds = armarWebhook();
    const env = ambiente({ DISCORD_DEV_WEBHOOK: WEBHOOK });
    for (let i = 0; i < 11; i++) await rateLimit(env, 'login:' + IP, 10, 900);
    assert.equal(embeds.length, 1);
    assert.deepEqual(oQueLeva(embeds[0], {}), []);
    assert.match(embeds[0].title, /Limite atingido: tentativas de entrada/);
    assert.match(embeds[0].url, /\/equipa#erros\//);
    const t = await env.DB.prepare("SELECT subject FROM tickets WHERE category = 'seguranca'").first();
    assert.match(t.subject, new RegExp(IP.replace(/\./g, '\\.')), 'o IP fica no ticket, no back office');
  });
});

describe('as respostas do bot', () => {
  const PAR = generateKeyPairSync('ed25519');
  const ambienteDoBot = () => ambiente({
    DISCORD_PUBLIC_KEY: PAR.publicKey.export({ type: 'spki', format: 'der' }).slice(-32).toString('hex'),
    DISCORD_MASTER: 'm1', DISCORD_ADMINS: 'a1', DISCORD_DEVS: 'a1', DISCORD_SUPORTE: 's1',
  });
  // Assina e entrega uma interação como o Discord a entregaria, e lê a resposta.
  async function interagir(env, corpo) {
    const raw = JSON.stringify(corpo);
    const ts = String(Math.floor(Date.now() / 1000));
    const r = await handleInteraction(new Request('https://x.pt/api/discord', {
      method: 'POST', body: raw,
      headers: { 'X-Signature-Ed25519': sign(null, Buffer.from(ts + raw), PAR.privateKey).toString('hex'), 'X-Signature-Timestamp': ts },
    }), env, { waitUntil() {} });
    return r.json();
  }
  const quem = { id: 'U-BOT1', name: 'Maria Senhoria', email: 'maria@exemplo.pt' };
  const membro = { user: { id: 'm1', username: 'm1' }, roles: [] };
  const comando = (nome, op) => ({ type: 2, guild_id: 'G', application_id: 'a', token: 't', member: membro,
    data: { name: nome, options: Object.entries(op || {}).map(([name, value]) => ({ name, value })) } });
  async function comPedidoEErro(env) {
    await env.DB.prepare("INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at) VALUES (?, ?, ?, 'h', 's', 1)")
      .bind(quem.id, quem.email, quem.name).run();
    await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, context, reply, created_at, updated_at) VALUES ('T-BOT1', ?, 'problema', 'O NIF do Joao Silva', ?, 'criado', 'user', ?, 'Para o Joao Silva', 1, 1)")
      .bind(quem.id, TEXTO, IP).run();
    await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, fingerprint, context, created_at, updated_at) VALUES ('E-BOT1', ?, 'problema', 'Falhou com Joao Silva', 'NIF 123456789', 'criado', 'client', 'fp-bot', ?, ?, ?)")
      .bind(quem.id, IP, Date.now(), Date.now()).run();
  }

  test('o /pedido, o /pedidos, o /erros e o botão levam o número e a ligação, e nada da pessoa', async () => {
    const env = ambienteDoBot();
    await comPedidoEErro(env);
    const respostas = {
      pedido: await interagir(env, comando('pedido', { id: 'T-BOT1' })),
      pedidos: await interagir(env, comando('pedidos')),
      erros: await interagir(env, comando('erros')),
      botao: await interagir(env, { type: 3, guild_id: 'G', application_id: 'a', token: 't', member: membro, data: { custom_id: 'tk:res:T-BOT1' } }),
    };
    for (const [nome, r] of Object.entries(respostas)) {
      assert.ok(r.data.embeds.length >= 1, nome + ': responde com o pedido');
      assert.deepEqual(oQueLeva(r, quem), [], nome + ': sem texto, nome, email, conta nem IP');
      assert.ok(r.data.embeds.every((e) => /\/equipa#(pedidos|erros)\//.test(e.url)), nome + ': cada um com a ligação');
    }
    assert.match(respostas.pedido.data.embeds[0].title, /T-BOT1/, 'o /pedido diz o número');
    assert.equal(respostas.pedido.data.components.length, 1, 'e os botões continuam');
    assert.equal(respostas.pedido.data.flags, 64, 'e continua efémera');
  });
});
