// O bot de cada ambiente segue a regra dos cargos do back office (KAN-508,
// lib/papeis.js:entraNoAmbiente): quem só é dev não corre nada no bot de
// produção, onde estão os pedidos das pessoas, e quem só é suporte ou admin
// não corre nada no do dev. A recusa diz onde a pessoa pode entrar. Percorre
// todos os comandos (os que o bot aceita e os que se registam no Discord) e
// todos os botões, com interações assinadas como as do Discord, contra o SQL
// a sério.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { handleInteraction, PERMISSOES } from '../worker/src/discord.js';
import { entraNoAmbiente, recusaDoAmbiente } from '../worker/src/lib/papeis.js';
import { ambiente } from './lib/api.js';

const { comandos } = createRequire(import.meta.url)('../scripts/discord-comandos-lista.js');
const PAR = generateKeyPairSync('ed25519');
const CHAVE = PAR.publicKey.export({ type: 'spki', format: 'der' }).slice(-32).toString('hex');
const fetchDeSempre = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeSempre; });

// Os comandos todos: um registado sem permissão, ou ao contrário, também conta.
const COMANDOS = [...new Set(Object.keys(PERMISSOES).concat(comandos.map((c) => c.name)))];
// Os botões e o menu que o bot desenha, lidos do próprio bot: um novo entra aqui sozinho.
const BOTOES = [...readFileSync(new URL('../worker/src/discord.js', import.meta.url), 'utf8').matchAll(/custom_id: '([^']+)'/g)].map((m) => m[1]);
const PESSOAS = { master: 'm1', admin: 'a1', dev: 'd1', suporte: 's1' };

/* O bot de um ambiente, com uma pessoa em cada cargo, um pedido de ajuda e um erro.
   Recebe: nome — 'dev' ou 'producao'. Devolve: a promessa do env. */
async function bot(nome) {
  const env = ambiente({
    ENV_NAME: nome === 'dev' ? 'dev' : undefined, DISCORD_PUBLIC_KEY: CHAVE,
    DISCORD_MASTER: 'm1', DISCORD_ADMINS: 'a1', DISCORD_DEVS: 'd1 sd1', DISCORD_SUPORTE: 's1 sd1',
  });
  await env.DB.prepare("INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at) VALUES ('U1', 'dona@x.pt', 'Dona', 'h', 's', 1)").run();
  for (const [id, categoria] of [['T1', 'user'], ['E1', 'client']]) {
    await env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at)
       VALUES (?, 'U1', 'problema', 'Ajuda com a renda', 'Não sei', 'criado', ?, 1, 1)`).bind(id, categoria).run();
  }
  // nada sai para a rede: o que o bot adia para depois da resposta morre aqui
  globalThis.fetch = async () => new Response('{}', { status: 200 });
  return env;
}

/* Uma interação assinada, como o Discord a entrega.
   Recebe: env; quem — o id da pessoa; tipo — o type do Discord; data — o que a interação traz.
   Devolve: a promessa do JSON da resposta. */
async function interagir(env, quem, tipo, data) {
  const raw = JSON.stringify({ type: tipo, guild_id: 'G1', application_id: 'app', token: 'tok',
    member: { user: { id: quem, username: quem }, roles: [] }, data });
  const ts = String(Math.floor(Date.now() / 1000));
  const fundo = [];
  const r = await handleInteraction(new Request('https://x.pt/api/discord', { method: 'POST', body: raw, headers: {
    'X-Signature-Ed25519': sign(null, Buffer.from(ts + raw), PAR.privateKey).toString('hex'), 'X-Signature-Timestamp': ts,
  } }), env, { waitUntil: (p) => fundo.push(p) });
  await Promise.all(fundo);
  return r.json();
}
const comando = (env, quem, nome) => interagir(env, quem, 2, { name: nome, options: [
  { name: 'id', value: 'T1' }, { name: 'texto', value: 'Já está.' }, { name: 'utilizador', value: 's1' }] });
// as tabelas que um comando ou um botão podiam mudar
const retrato = async (env) => JSON.stringify(await Promise.all(['tickets', 'ticket_msgs', 'audit_log', 'team_links']
  .map(async (t) => (await env.DB.prepare('SELECT * FROM ' + t).all()).results)));

describe('KAN-508: o bot segue a regra dos ambientes', () => {
  test('há comandos e botões para percorrer', () => {
    assert.ok(COMANDOS.length >= 13, COMANDOS.join(' '));
    assert.deepEqual(BOTOES.slice().sort(), ['ac:', 'acz:', 'tk:fim:', 'tk:res:']);
  });

  for (const nome of ['producao', 'dev']) {
    for (const [cargo, id] of Object.entries(PESSOAS)) {
      const entra = entraNoAmbiente({ ENV_NAME: nome === 'dev' ? 'dev' : undefined }, cargo);
      test('bot ' + nome + ', ' + cargo + ': ' + (entra ? 'os comandos e os botões correm' : 'recusado em todos'), async () => {
        for (const c of COMANDOS) {
          const env = await bot(nome);
          const antes = await retrato(env);
          const r = await comando(env, id, c);
          const recusa = recusaDoAmbiente(env, [cargo]);
          if (entra) assert.notEqual(r.data.content, recusa, '/' + c);
          else {
            assert.deepEqual(r, { type: 4, data: { content: recusa, embeds: [], flags: 64 } }, '/' + c);
            assert.equal(await retrato(env), antes, '/' + c + ' não mexeu em nada');
          }
        }
        for (const b of BOTOES) {
          const env = await bot(nome);
          const antes = await retrato(env);
          const r = await interagir(env, id, 3, { custom_id: b + (b.indexOf('tk:') === 0 ? (cargo === 'dev' ? 'E1' : 'T1') : 's1:suporte'), values: [] });
          const recusa = recusaDoAmbiente(env, [cargo]);
          if (entra) assert.notEqual(r.data.content, recusa, b);
          else {
            assert.equal(r.data.content, recusa, b);
            assert.equal(await retrato(env), antes, b + ' não mexeu em nada');
          }
        }
      });
    }
  }

  test('um comando, um botão ou uma interação que ainda não existem também são recusados', async () => {
    const env = await bot('producao');
    const recusa = recusaDoAmbiente(env, ['dev']);
    for (const [tipo, data] of [[2, { name: 'novo' }], [3, { custom_id: 'novo:1' }], [3, {}], [4, { name: 'pedidos' }], [5, { custom_id: 'janela' }]]) {
      assert.equal((await interagir(env, 'd1', tipo, data)).data.content, recusa, tipo + ' ' + JSON.stringify(data));
    }
  });

  test('a recusa diz onde a pessoa entra', async () => {
    assert.match((await comando(await bot('producao'), 'd1', 'pedidos')).data.content, /back office do dev, em equipa-dev\.rendorium\.com/);
    assert.match((await comando(await bot('dev'), 's1', 'pedidos')).data.content, /back office de produção, em equipa\.rendorium\.com/);
  });

  test('o dev continua a ver e a fechar os erros no bot do dev; o suporte, os pedidos no de produção', async () => {
    const dev = await bot('dev');
    assert.match(JSON.stringify(await comando(dev, 'd1', 'pedidos')), /E1/);
    assert.equal((await interagir(dev, 'd1', 3, { custom_id: 'tk:fim:E1' })).type, 7);
    assert.equal((await dev.DB.prepare("SELECT status FROM tickets WHERE id = 'E1'").first()).status, 'concluido');
    const prod = await bot('producao');
    assert.match(JSON.stringify(await comando(prod, 's1', 'pedidos')), /T1/);
    assert.equal((await interagir(prod, 's1', 3, { custom_id: 'tk:res:T1' })).type, 7);
  });

  test('um acesso dado à mão não passa por cima da regra, e quem tem os dois cargos corre nos dois', async () => {
    const prod = await bot('producao');
    await prod.SESSIONS.put('acesso:d1', JSON.stringify({ mais: ['uso', 'copias'], menos: [] }));
    assert.equal((await comando(prod, 'd1', 'uso')).data.content, recusaDoAmbiente(prod, ['dev']));
    for (const nome of ['producao', 'dev']) assert.match(JSON.stringify(await comando(await bot(nome), 'sd1', 'pedidos')), /T1/, nome);
  });
});
