// Sem as listas de papéis configuradas, ninguém tem papel (KAN-377): o bot
// recusa e o /entrar não dá bilhete de back office, em vez de dar master a
// quem estiver no servidor do Discord. Fora de produção, uma variável
// explícita (EQUIPA_SEM_LISTAS=master) devolve o comportamento antigo, para
// as provas no servidor local; em produção não vale nada.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { papel, papeisDe } from '../worker/src/lib/papeis.js';
import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';

const quem = (id, cargos = []) => ({ member: { user: { id }, roles: cargos } });

describe('sem listas, ninguém tem papel', () => {
  test('em produção, num servidor sem listas: nenhum papel, mesmo com a variável do local', () => {
    assert.deepEqual(papeisDe({}, quem('seja-quem-for')), []);
    assert.equal(papel({}, quem('seja-quem-for')), null);
    assert.deepEqual(papeisDe({ EQUIPA_SEM_LISTAS: 'master' }, quem('x')), [], 'a variável não vale em produção');
    assert.deepEqual(papeisDe({ DISCORD_MASTER: '', DISCORD_ADMINS: ' , ', DISCORD_DEVS: '\n', DISCORD_SUPORTE: undefined }, quem('x')), [],
      'listas vazias contam como não configuradas');
  });

  test('fora de produção, só com a variável explícita, e só com o valor master', () => {
    assert.deepEqual(papeisDe({ ENV_NAME: 'percurso' }, quem('x')), [], 'sem a variável, nada');
    assert.deepEqual(papeisDe({ ENV_NAME: 'percurso', EQUIPA_SEM_LISTAS: 'master' }, quem('x')), ['master']);
    assert.deepEqual(papeisDe({ ENV_NAME: 'dev', EQUIPA_SEM_LISTAS: 'sim' }, quem('x')), [], 'outro valor não abre');
    assert.deepEqual(papeisDe({ ENV_NAME: 'percurso', EQUIPA_SEM_LISTAS: 'master', DISCORD_MASTER: 'm1' }, quem('x')), [],
      'com listas, a variável não conta');
  });

  test('com as listas postas, nada muda', () => {
    const env = { DISCORD_MASTER: 'm1', DISCORD_SUPORTE: 'cargo-s' };
    assert.deepEqual(papeisDe(env, quem('m1')), ['master']);
    assert.deepEqual(papeisDe(env, quem('z', ['cargo-s'])), ['suporte']);
    assert.deepEqual(papeisDe(env, quem('z')), []);
  });
});

describe('o /entrar assinado pelo Discord, num worker sem listas', () => {
  /* Uma interação /entrar assinada com a chave do worker, de alguém sem cargo nenhum.
     Recebe: env (com a DISCORD_PUBLIC_KEY da chave); priv — a chave privada.
     Devolve: a promessa do JSON da resposta. */
  async function entrar(env, priv) {
    const corpo = JSON.stringify({ type: 2, id: '1', application_id: '1', token: 'x', guild_id: '999',
      member: { user: { id: '888', username: 'estranho' }, roles: [] }, data: { name: 'entrar', options: [] } });
    const ts = String(Math.floor(Date.now() / 1000));
    const assinatura = crypto.sign(null, Buffer.from(ts + corpo), priv).toString('hex');
    const r = await worker.fetch(new Request('https://app.rendorium.com/api/discord', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Signature-Ed25519': assinatura, 'X-Signature-Timestamp': ts }, body: corpo,
    }), env, { waitUntil() {} });
    return r.json();
  }

  test('quem não tem cargo não recebe bilhete; com a variável do local, recebe', async () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    const pub = Buffer.from(publicKey.export({ format: 'der', type: 'spki' })).subarray(-32).toString('hex');
    const prod = ambiente({ ENV_NAME: undefined, DISCORD_PUBLIC_KEY: pub });
    const j = await entrar(prod, privateKey);
    assert.doesNotMatch(JSON.stringify(j), /entrar\?t=/, 'sem bilhete');
    assert.match(j.data.content, /Não tens permissão/);
    assert.equal((await prod.DB.prepare('SELECT COUNT(*) AS n FROM team_links').first()).n, 0);

    const local = ambiente({ ENV_NAME: 'percurso', DISCORD_PUBLIC_KEY: pub, EQUIPA_SEM_LISTAS: 'master' });
    assert.match((await entrar(local, privateKey)).data.content, /entrar\?t=[a-f0-9]{64}/, 'o local das provas continua a entrar');
  });
});
