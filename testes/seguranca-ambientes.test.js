// Cada cargo só entra no back office do seu ambiente (KAN-509, o modelo do
// Martinho de 2026-12-11): o dev só no do dev, o suporte e o admin só no de
// produção, o master nos dois, e quem tem o cargo de dev e outro entra nos
// dois, com todos os seus papéis. A regra é uma só (lib/papeis.js) e vale em
// cada porta: o /entrar do bot, o POST do /equipa/entrar, a passagem da
// sessão de teste do dev e cada pedido com uma sessão já aberta, que cai. O
// percurso do CI (ENV_NAME percurso) entra como antes. Corre o worker
// inteiro (index.js) contra o SQL a sério; o Discord é um fetch fingido.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto, { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { criarBilhete } from '../worker/src/equipa.js';
import { ligacaoTeste } from '../worker/src/teste.js';
import {
  papeisDoAmbiente, entraNoAmbiente, recusaDoAmbiente, ambienteDaEquipa, PAPEIS_DO_AMBIENTE,
} from '../worker/src/lib/papeis.js';
import { ambiente } from './lib/api.js';

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

const ORIGEM = 'https://app.rendorium.com';
const EQ = '__Host-gi_equipa';
const SERVIDOR = '987654321098765432';
const { privateKey: PRIV, publicKey } = crypto.generateKeyPairSync('ed25519');
const PUB = Buffer.from(publicKey.export({ format: 'der', type: 'spki' })).subarray(-32).toString('hex');

// as pessoas de cada combinação: o id de Discord é o cargo (as listas abaixo)
const PESSOAS = {
  'só-dev': { id: '100000000000000001', cargos: ['cargo-dev'], papeis: ['dev'] },
  'só-suporte': { id: '100000000000000002', cargos: ['cargo-suporte'], papeis: ['suporte'] },
  'só-admin': { id: '100000000000000003', cargos: ['cargo-admin'], papeis: ['admin'] },
  'dev + suporte': { id: '100000000000000004', cargos: ['cargo-dev', 'cargo-suporte'], papeis: ['dev', 'suporte'] },
  master: { id: '100000000000000005', cargos: ['cargo-master'], papeis: ['master'] },
};
// quem entra em cada ambiente, por combinação
const ENTRA = {
  dev: { 'só-dev': true, 'só-suporte': false, 'só-admin': false, 'dev + suporte': true, master: true },
  producao: { 'só-dev': false, 'só-suporte': true, 'só-admin': true, 'dev + suporte': true, master: true },
};
// o que ouve quem é recusado, em cada ambiente
const RECUSA = {
  dev: {
    'só-suporte': 'O teu cargo (suporte) entra no back office de produção, em equipa.rendorium.com: corre o /entrar do bot de produção.',
    'só-admin': 'O teu cargo (admin) entra no back office de produção, em equipa.rendorium.com: corre o /entrar do bot de produção.',
  },
  producao: {
    'só-dev': 'O teu cargo (dev) entra no back office do dev, em equipa-dev.rendorium.com: corre o /entrar do bot do dev.',
  },
};

/* O worker de um ambiente, com as listas de cargos do Discord, a chave do
   bot e o token dele.
   Recebe: qual — 'dev' ou 'producao'; extra (opcional) — o que se troca.
   Devolve: o env. */
function doAmbiente(qual, extra) {
  return ambiente(Object.assign({
    ENV_NAME: qual === 'dev' ? 'dev' : undefined,
    DISCORD_PUBLIC_KEY: PUB, DISCORD_BOT_TOKEN: 'bot',
    DISCORD_MASTER: 'cargo-master', DISCORD_ADMINS: 'cargo-admin', DISCORD_DEVS: 'cargo-dev', DISCORD_SUPORTE: 'cargo-suporte',
    ASSETS: { fetch: async () => new Response('não há', { status: 404 }) },
  }, qual === 'dev' ? { TESTE_CHAVE: 'chave-das-ligacoes' } : {}, extra || {}));
}

/* Um pedido ao worker inteiro, como chega da Cloudflare.
   Recebe: env; caminho; o (opcional) — {method, headers, body}; origem (opcional).
   Devolve: a promessa da Response. */
async function aoWorker(env, caminho, o, origem) {
  const op = o || {};
  const fundo = [];
  const r = await worker.fetch(new Request((origem || ORIGEM) + caminho, { method: op.method || 'GET', headers: op.headers || {}, body: op.body }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

/* O /entrar do bot, numa interação assinada com a chave do worker.
   Recebe: env; p — a pessoa ({id, cargos}).
   Devolve: a promessa do texto da resposta. */
async function entrarNoBot(env, p) {
  const corpo = JSON.stringify({ type: 2, id: '1', application_id: '1', token: 'x', guild_id: SERVIDOR,
    member: { user: { id: p.id, username: 'pessoa' }, roles: p.cargos }, data: { name: 'entrar', options: [] } });
  const ts = String(Math.floor(Date.now() / 1000));
  const assinatura = crypto.sign(null, Buffer.from(ts + corpo), PRIV).toString('hex');
  const r = await aoWorker(env, '/api/discord', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Signature-Ed25519': assinatura, 'X-Signature-Timestamp': ts }, body: corpo,
  });
  return (await r.json()).data.content;
}

/* O POST do /equipa/entrar com um bilhete destes papéis, como o botão da página.
   Recebe: env; papeis — a lista do bilhete; id (opcional) — o id de Discord.
   Devolve: a promessa da Response. */
async function entrarComBilhete(env, papeis, id) {
  const b = await criarBilhete(env, { discordId: id || '1', nome: 'Pessoa', papel: papeis[0], papeis, guildId: SERVIDOR });
  const f = new FormData();
  f.set('t', b.token);
  return aoWorker(env, '/equipa/entrar', { method: 'POST', body: f, headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-origin' } });
}

/* Uma sessão de equipa aberta antes da regra, posta direto no KV, verificada agora.
   Recebe: env; papeis.
   Devolve: a promessa do cookie. */
async function sessaoAntiga(env, papeis) {
  const t = crypto.randomBytes(32).toString('hex');
  const agora = Date.now();
  await env.SESSIONS.put('equipa:' + t, JSON.stringify({
    discordId: '42', nome: 'Antiga', papel: papeis[0], papeis, desde: agora, guildId: null, verificadoEm: agora,
  }));
  return { cookie: EQ + '=' + t, token: t };
}

/* O Discord fingido: o bot está num servidor, e a pessoa tem lá estes cargos.
   Recebe: id — o id de Discord da pessoa; cargos — os ids dos cargos.
   Devolve: nada (troca o fetch global). */
function discordCom(id, cargos) {
  const json = (corpo, estado) => new Response(JSON.stringify(corpo), { status: estado || 200 });
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.endsWith('/users/@me/guilds')) return json([{ id: SERVIDOR, name: 'S' }]);
    const m = /\/guilds\/(\d+)\/members\/(\d+)$/.exec(u);
    if (m) return m[2] === id ? json({ roles: cargos, user: { id } }) : json({ code: 10007 }, 404);
    return json({ message: 'não fingido' }, 404);
  };
}

describe('a regra, em lib/papeis.js', () => {
  test('o ambiente lê-se do ENV_NAME: dev, produção (sem ele) e o resto', () => {
    assert.equal(ambienteDaEquipa({ ENV_NAME: 'dev' }), 'dev');
    assert.equal(ambienteDaEquipa({}), 'producao');
    assert.equal(ambienteDaEquipa({ ENV_NAME: 'percurso' }), 'outro');
    assert.equal(ambienteDaEquipa({ ENV_NAME: 'teste' }), 'outro');
    assert.deepEqual(PAPEIS_DO_AMBIENTE, { dev: ['master', 'dev'], producao: ['master', 'admin', 'suporte'] });
  });

  for (const qual of ['dev', 'producao']) {
    const env = { ENV_NAME: qual === 'dev' ? 'dev' : undefined };
    for (const [nome, p] of Object.entries(PESSOAS)) {
      test(qual + ': ' + nome + (ENTRA[qual][nome] ? ' entra, com todos os papéis' : ' não entra, e ouve onde entra'), () => {
        assert.equal(entraNoAmbiente(env, p.papeis), ENTRA[qual][nome]);
        assert.deepEqual(papeisDoAmbiente(env, p.papeis), ENTRA[qual][nome] ? p.papeis : []);
        if (!ENTRA[qual][nome]) assert.equal(recusaDoAmbiente(env, p.papeis), RECUSA[qual][nome]);
      });
    }
  }

  test('os cargos somam, e a recusa a dois cargos fala no plural', () => {
    assert.equal(recusaDoAmbiente({ ENV_NAME: 'dev' }, ['admin', 'suporte']),
      'Os teus cargos (admin + suporte) entram no back office de produção, em equipa.rendorium.com: corre o /entrar do bot de produção.');
    assert.equal(recusaDoAmbiente({}, ['comercial']), 'Não tens um cargo que entre no back office.');
  });

  test('o percurso, o local e os testes entram como antes, com qualquer papel', () => {
    for (const nome of ['percurso', 'teste']) {
      for (const p of Object.values(PESSOAS)) assert.deepEqual(papeisDoAmbiente({ ENV_NAME: nome }, p.papeis), p.papeis);
      assert.equal(entraNoAmbiente({ ENV_NAME: nome }, []), true, 'como hoje: a regra não olha');
    }
  });
});

describe('o /entrar do bot', () => {
  for (const qual of ['dev', 'producao']) {
    for (const [nome, p] of Object.entries(PESSOAS)) {
      test(qual + ': ' + nome + (ENTRA[qual][nome] ? ' recebe a ligação' : ' é recusado, sem bilhete'), async () => {
        const env = doAmbiente(qual);
        const texto = await entrarNoBot(env, p);
        const bilhetes = (await env.DB.prepare('SELECT payload FROM team_links').all()).results;
        if (ENTRA[qual][nome]) {
          assert.match(texto, /\/equipa\/entrar\?t=[a-f0-9]{64}/);
          assert.equal(bilhetes.length, 1);
          assert.deepEqual(JSON.parse(bilhetes[0].payload).papeis, p.papeis, 'o bilhete leva todos os papéis');
        } else {
          assert.equal(texto, RECUSA[qual][nome]);
          assert.equal(bilhetes.length, 0, 'sem bilhete');
        }
      });
    }
  }

  test('o percurso (ENV_NAME percurso, sem listas, EQUIPA_SEM_LISTAS master) continua a entrar', async () => {
    const env = ambiente({ ENV_NAME: 'percurso', DISCORD_PUBLIC_KEY: PUB, EQUIPA_SEM_LISTAS: 'master' });
    assert.match(await entrarNoBot(env, { id: '888', cargos: [] }), /\/equipa\/entrar\?t=[a-f0-9]{64}/);
  });
});

describe('o POST do /equipa/entrar', () => {
  for (const qual of ['dev', 'producao']) {
    for (const [nome, p] of Object.entries(PESSOAS)) {
      test(qual + ': um bilhete de ' + nome + (ENTRA[qual][nome] ? ' abre a sessão' : ' não abre sessão, e diz onde se entra'), async () => {
        const env = doAmbiente(qual);
        const r = await entrarComBilhete(env, p.papeis);
        const sessoes = [...env.SESSIONS.m.keys()].filter((k) => k.startsWith('equipa:'));
        if (ENTRA[qual][nome]) {
          assert.equal(r.status, 303);
          assert.equal(sessoes.length, 1);
          assert.deepEqual(JSON.parse(await env.SESSIONS.get(sessoes[0])).papeis, p.papeis, 'a sessão leva todos os papéis');
        } else {
          assert.equal(r.status, 403);
          assert.equal((await r.text()).trim(), RECUSA[qual][nome]);
          assert.equal(r.headers.get('Set-Cookie'), null, 'sem cookie');
          assert.deepEqual(sessoes, [], 'sem sessão');
          const linha = await env.DB.prepare("SELECT * FROM audit_log WHERE acao = 'equipa.recusado'").first();
          assert.ok(linha, 'a recusa fica na auditoria');
        }
      });
    }
  }

  test('o percurso continua a abrir sessão com um bilhete de master', async () => {
    const env = ambiente({ ENV_NAME: 'percurso', ASSETS: { fetch: async () => new Response('', { status: 404 }) } });
    assert.equal((await entrarComBilhete(env, ['master'])).status, 303);
  });
});

describe('uma sessão aberta antes da regra', () => {
  for (const qual of ['dev', 'producao']) {
    for (const [nome, p] of Object.entries(PESSOAS)) {
      test(qual + ': a de ' + nome + (ENTRA[qual][nome] ? ' continua' : ' cai no primeiro pedido, com a linha na auditoria'), async () => {
        const env = doAmbiente(qual);
        const { cookie, token } = await sessaoAntiga(env, p.papeis);
        const r = await aoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie } });
        if (ENTRA[qual][nome]) {
          assert.equal(r.status, 200);
          assert.ok(await env.SESSIONS.get('equipa:' + token), 'a sessão fica');
        } else {
          assert.equal(r.status, 401, 'sem sessão');
          assert.equal(await env.SESSIONS.get('equipa:' + token), null, 'apagada do KV');
          const linha = await env.DB.prepare("SELECT * FROM audit_log WHERE acao = 'equipa.sair'").first();
          assert.ok(linha, 'a saída fica na auditoria');
          assert.match(linha.detalhe, /não entra no back office deste ambiente: sessão terminada/);
          assert.equal(linha.papel, p.papeis.join('+'));
          const outra = await aoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie } });
          assert.equal(outra.status, 401, 'e não volta');
        }
      });
    }
  }

  test('a página do /equipa também a fecha: volta a página de entrada', async () => {
    const env = doAmbiente('producao');
    const { cookie, token } = await sessaoAntiga(env, ['dev']);
    const r = await aoWorker(env, '/equipa', { headers: { Cookie: cookie } });
    assert.equal(r.status, 401);
    assert.equal(await env.SESSIONS.get('equipa:' + token), null);
  });

  test('a verificação dos cargos no Discord fecha a de quem passou a ter só cargos do outro ambiente', async () => {
    const env = doAmbiente('dev');
    const p = PESSOAS['dev + suporte'];
    const t = crypto.randomBytes(32).toString('hex');
    const ha = Date.now() - 20 * 60000;
    await env.SESSIONS.put('equipa:' + t, JSON.stringify({ discordId: p.id, nome: 'X', papel: 'dev', papeis: p.papeis, desde: ha, guildId: SERVIDOR, verificadoEm: ha }));
    discordCom(p.id, ['cargo-suporte']);   // tiraram-lhe o cargo de dev
    const r = await aoWorker(env, '/api/equipa/eu', { headers: { Cookie: EQ + '=' + t } });
    assert.equal(r.status, 401);
    const linha = await env.DB.prepare("SELECT * FROM audit_log WHERE acao = 'equipa.sair'").first();
    assert.match(linha.detalhe, /o cargo \(suporte\) não entra no back office deste ambiente/);
  });

  test('no percurso, uma sessão de qualquer papel continua', async () => {
    const env = ambiente({ ENV_NAME: 'percurso', ASSETS: { fetch: async () => new Response('', { status: 404 }) } });
    for (const p of Object.values(PESSOAS)) {
      const { cookie } = await sessaoAntiga(env, p.papeis);
      assert.equal((await aoWorker(env, '/api/equipa/eu', { headers: { Cookie: cookie } })).status, 200);
    }
  });
});

describe('a passagem da sessão de teste do dev', () => {
  const DA_PILULA = { 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' };
  const APP_DEV = 'https://dev.rendorium.com';
  for (const [nome, p] of Object.entries(PESSOAS)) {
    test(nome + (ENTRA.dev[nome] ? ' passa, com todos os papéis' : ' não passa: fica a página de entrada'), async () => {
      const env = doAmbiente('dev');
      const lig = new URL(await ligacaoTeste(env, APP_DEV, false, false, p.id, false, '', 'Pessoa'));
      const aberta = await aoWorker(env, lig.pathname + lig.search, {}, APP_DEV);
      const cookie = /gi_session=[a-f0-9]{64}/.exec(aberta.headers.get('Set-Cookie') || '')[0];
      discordCom(p.id, p.cargos);
      const r = await aoWorker(env, '/equipa', { headers: Object.assign({ Cookie: cookie }, DA_PILULA) }, APP_DEV);
      const bilhetes = (await env.DB.prepare('SELECT payload FROM team_links').all()).results;
      if (ENTRA.dev[nome]) {
        assert.equal(r.status, 303);
        assert.equal(bilhetes.length, 1);
        assert.deepEqual(JSON.parse(bilhetes[0].payload).papeis, p.papeis);
      } else {
        assert.equal(r.status, 401, 'o caminho de sempre: a página de entrada');
        assert.equal(bilhetes.length, 0, 'sem bilhete');
      }
    });
  }
});
