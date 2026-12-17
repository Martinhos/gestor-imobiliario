// O back office num host só dele (KAN-467): equipa.rendorium.com em produção
// e equipa-dev.rendorium.com no dev. Uma página da app (mesmo com HTML ou um
// script injetado por um colaborador) deixava de passar pela conferência da
// origem só se o back office saísse da origem da app: um pedido com JSON e o
// cabeçalho do back office, da mesma origem, corria uma ação de master. Aqui:
// o host da app não serve o back office (a API dá 404, as páginas vão para o
// host da equipa), o cookie fica preso ao host da equipa, a Origin da app e
// um Sec-Fetch-Site same-site são recusados lá, as ligações do Discord e dos
// avisos apontam para o host da equipa, e a passagem do dev faz-se por um
// bilhete que abre a sessão uma vez só. Corre o worker inteiro (index.js)
// contra o SQL a sério; o Discord e o Resend são fetch fingidos.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto, { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { criarBilhete, COOKIE } from '../worker/src/equipa.js';
import { ligacaoDaEquipa } from '../worker/src/notify.js';
// por nome do módulo: uma função que falte falha no caso que a usa, não no ficheiro inteiro
import * as unico from '../worker/src/lib/endereco-unico.js';
import { ligacaoTeste } from '../worker/src/teste.js';
import { ambiente, conta } from './lib/api.js';

const APP = 'https://app.rendorium.com';
const EQUIPA = 'https://equipa.rendorium.com';
const APP_DEV = 'https://dev.rendorium.com';
const EQUIPA_DEV = 'https://equipa-dev.rendorium.com';
const DO_BACK_OFFICE = { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', 'X-Rendorium-Equipa': '1' };
const ler = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

// Os assets de faz-de-conta: nada de web/ responde.
const ASSETS = { fetch: async () => new Response('não há', { status: 404 }) };

/* A produção (sem ENV_NAME) com o host da equipa do wrangler.toml.
   Recebe: extra (opcional) — o que se troca.
   Devolve: o env. */
const producao = (extra) => ambiente(Object.assign({ ENV_NAME: undefined, EQUIPA_HOST: 'equipa.rendorium.com', ASSETS }, extra || {}));

/* Um pedido ao worker inteiro, num endereço absoluto (o host conta).
   Recebe: env; url — o endereço; o (opcional) — {method, headers, body}.
   Devolve: a promessa da Response. */
async function pedirNoHost(env, url, o) {
  const op = o || {};
  const fundo = [];
  const r = await worker.fetch(new Request(url, { method: op.method || 'GET', headers: op.headers || {}, body: op.body, redirect: 'manual' }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

/* Uma sessão de master pelo /equipa/entrar de um host (o formulário da
   própria página: Origin null pela Referrer-Policy, mesma origem).
   Recebe: env; origem — o host onde se entra.
   Devolve: a promessa de {r, cookie} — a resposta e o par «nome=valor» (ou null). */
async function entrarComo(env, origem) {
  const b = await criarBilhete(env, { discordId: 'm1', nome: 'Mestre', papel: 'master', papeis: ['master'] });
  const f = new FormData();
  f.set('t', b.token);
  const r = await pedirNoHost(env, origem + '/equipa/entrar', { method: 'POST', body: f, headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-origin' } });
  const m = new RegExp('^' + COOKIE.replace(/[-]/g, '\\-') + '=([a-f0-9]{64});').exec(r.headers.get('Set-Cookie') || '');
  return { r, cookie: m ? COOKIE + '=' + m[1] : null };
}

/* A ação «Suspender» de uma conta, como o guião do back office a manda, a partir de uma origem.
   Recebe: env; host — onde o pedido chega; cookie; id — a conta; h (opcional) — os cabeçalhos a juntar (a Origin, o Sec-Fetch-Site).
   Devolve: a promessa da Response. */
const suspender = (env, host, cookie, id, h) => pedirNoHost(env, host + '/api/equipa/pessoas/' + id + '/acao', {
  method: 'POST', headers: Object.assign({ Cookie: cookie }, DO_BACK_OFFICE, h || {}),
  body: JSON.stringify({ acao: 'suspender', motivo: 'prova do host da equipa' }),
});

// Recebe: env; id. Devolve: a promessa de quando a conta foi suspensa (null se não foi).
const suspensa = async (env, id) => (await env.DB.prepare('SELECT suspended_at FROM users WHERE id = ?').bind(id).first()).suspended_at;

describe('o back office não responde no host da app', () => {
  test('a API da equipa no host da app: 404, sem redirecionamento, mesmo com o cookie, a Origin e o cabeçalho da própria origem', async () => {
    const env = producao();
    const { cookie } = await entrarComo(env, EQUIPA);
    assert.ok(cookie, 'entrou no host da equipa');
    const v = await conta(env, 'Vera');
    // o pedido que um script injetado na app consegue mandar: da mesma origem, com JSON e o cabeçalho
    const r = await suspender(env, APP, cookie, v.id, { Origin: APP });
    assert.equal(r.status, 404, 'a ação de master não existe na origem da app');
    assert.equal(r.headers.get('Location'), null, 'um POST não se redireciona');
    assert.equal(await suspensa(env, v.id), null, 'a conta ficou como estava');
    for (const [method, caminho] of [['GET', '/api/equipa/eu'], ['GET', '/api/equipa/auditoria'], ['DELETE', '/api/equipa/kanban/cartoes/KAN-1'], ['POST', '/api/equipa/sair']]) {
      const x = await pedirNoHost(env, APP + caminho, { method, headers: Object.assign({ Cookie: cookie, Origin: APP }, DO_BACK_OFFICE) });
      assert.equal(x.status, 404, method + ' ' + caminho);
      assert.equal(x.headers.get('Location'), null, method + ' ' + caminho + ': sem redirecionamento');
      assert.equal(x.headers.get('Set-Cookie'), null, method + ' ' + caminho + ': sem cookie');
    }
    // o controlo: o mesmo pedido, no host da equipa e da origem dele, corre
    const ok = await suspender(env, EQUIPA, cookie, v.id, { Origin: EQUIPA });
    assert.equal(ok.status, 200, 'no host da equipa a ação corre');
    assert.ok(await suspensa(env, v.id) > 0);
  });

  test('um GET das páginas do back office na app, na raiz ou no www vai para o mesmo caminho no host da equipa, num salto', async () => {
    const env = producao();
    for (const [de, caminho] of [[APP, '/equipa'], [APP, '/equipa/'], [APP, '/equipa/docs'], [APP, '/equipa/guiao.js'],
      [APP, '/equipa/entrar?t=' + 'a'.repeat(64)], ['https://rendorium.com', '/equipa'], ['https://www.rendorium.com', '/equipa/docs'],
      ['http://www.rendorium.com', '/equipa'], ['https://gestor-imobiliario.martinhos.workers.dev', '/equipa']]) {
      const r = await pedirNoHost(env, de + caminho);
      assert.equal(r.status, 302, de + caminho);
      assert.equal(r.headers.get('Location'), EQUIPA + caminho, de + caminho + ': o mesmo caminho e a consulta, no host da equipa');
      assert.equal(r.headers.get('Set-Cookie'), null);
    }
    // o formulário de entrada e qualquer outro método nas páginas, fora do host da equipa: 404
    const f = new FormData();
    f.set('t', 'a'.repeat(64));
    assert.equal((await pedirNoHost(env, APP + '/equipa/entrar', { method: 'POST', body: f })).status, 404);
    assert.equal((await pedirNoHost(env, 'https://rendorium.com/equipa/entrar', { method: 'POST', body: f })).status, 404);
  });

  test('o host da equipa só serve o back office: a app, a montra, os guias e a API da app são um 404; o «/» vai para o /equipa', async () => {
    const env = producao();
    const raiz = await pedirNoHost(env, EQUIPA + '/');
    assert.equal(raiz.status, 302);
    assert.equal(raiz.headers.get('Location'), '/equipa');
    for (const [method, caminho] of [['GET', '/montra'], ['GET', '/guias'], ['GET', '/termos'], ['GET', '/manifest.webmanifest'],
      ['GET', '/api/me'], ['POST', '/api/auth/login'], ['POST', '/consentimento'], ['GET', '/t/entrar'], ['POST', '/api/discord'],
      ['GET', '/paginas/landing.css'], ['GET', '/.well-known/assetlinks.json']]) {
      const r = await pedirNoHost(env, EQUIPA + caminho, { method });
      assert.equal(r.status, 404, method + ' ' + caminho);
    }
    const robots = await pedirNoHost(env, EQUIPA + '/robots.txt');
    assert.equal(robots.status, 200);
    assert.match(await robots.text(), /Disallow: \//, 'o robots fecha tudo');
    const pagina = await pedirNoHost(env, EQUIPA + '/equipa');
    assert.equal(pagina.status, 401, 'sem sessão, a página de entrada');
    assert.match(await pagina.text(), /<meta name="robots" content="noindex,nofollow">/, 'e não se indexa');
    // em produção, o http vai para o https
    const http = await pedirNoHost(env, 'http://equipa.rendorium.com/equipa?x=1');
    assert.equal(http.status, 301);
    assert.equal(http.headers.get('Location'), EQUIPA + '/equipa?x=1');
  });

  test('sem o EQUIPA_HOST (os testes que montam o worker à mão) o back office responde em qualquer host, como antes', async () => {
    const env = producao({ EQUIPA_HOST: undefined });
    const { cookie } = await entrarComo(env, APP);
    assert.ok(cookie);
    assert.equal((await pedirNoHost(env, APP + '/api/equipa/eu', { headers: { Cookie: cookie } })).status, 200);
  });
});

describe('o cookie da equipa fica preso ao host da equipa', () => {
  test('__Host-, sem Domain, Path=/, HttpOnly, Secure, SameSite=Lax, posto pelo host da equipa', async () => {
    const env = producao();
    const { r, cookie } = await entrarComo(env, EQUIPA);
    assert.equal(r.status, 303);
    const linha = r.headers.get('Set-Cookie');
    assert.match(linha, /^__Host-gi_equipa=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800$/);
    assert.doesNotMatch(linha, /Domain=/i, 'sem Domain: não vai para a app nem para outro subdomínio');
    // um cookie com o nome antigo (que um subdomínio vizinho podia pôr em todo o domínio) não abre nada
    const token = cookie.split('=')[1];
    assert.equal((await pedirNoHost(env, EQUIPA + '/api/equipa/eu', { headers: { Cookie: 'gi_equipa=' + token } })).status, 401);
    assert.equal((await pedirNoHost(env, EQUIPA + '/api/equipa/eu', { headers: { Cookie: cookie } })).status, 200);
    // o sair apaga-o com o mesmo nome
    const s = await pedirNoHost(env, EQUIPA + '/api/equipa/sair', { method: 'POST', headers: { Cookie: cookie, 'Sec-Fetch-Site': 'same-origin' } });
    assert.match(s.headers.get('Set-Cookie'), /^__Host-gi_equipa=; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=0$/);
  });
});

describe('no host da equipa só passa a origem do host da equipa', () => {
  test('a Origin da app é recusada, numa escrita e numa leitura', async () => {
    const env = producao();
    const { cookie } = await entrarComo(env, EQUIPA);
    const v = await conta(env, 'Vera');
    for (const h of [{ Origin: APP, 'Sec-Fetch-Site': 'same-site' }, { Origin: APP }, { Origin: 'https://rendorium.com' }, { Origin: APP_DEV }]) {
      const r = await suspender(env, EQUIPA, cookie, v.id, h);
      assert.equal(r.status, 403, JSON.stringify(h));
    }
    const l = await pedirNoHost(env, EQUIPA + '/api/equipa/eu', { headers: { Cookie: cookie, Origin: APP } });
    assert.equal(l.status, 403, 'uma leitura com a Origin da app');
    assert.equal(await suspensa(env, v.id), null, 'a conta ficou como estava');
  });

  test('um Sec-Fetch-Site same-site é recusado em qualquer método, mesmo sem Origin; same-origin e none passam', async () => {
    const env = producao();
    const { cookie } = await entrarComo(env, EQUIPA);
    const v = await conta(env, 'Vera');
    // um <img>/<script> da app pede uma leitura same-site sem Origin, e o cookie Lax vai
    const leitura = await pedirNoHost(env, EQUIPA + '/api/equipa/eu', { headers: { Cookie: cookie, 'Sec-Fetch-Site': 'same-site', 'Sec-Fetch-Mode': 'no-cors' } });
    assert.equal(leitura.status, 403, 'uma leitura de um subdomínio vizinho');
    const escrita = await suspender(env, EQUIPA, cookie, v.id, { 'Sec-Fetch-Site': 'same-site' });
    assert.equal(escrita.status, 403, 'uma escrita de um subdomínio vizinho');
    const f = new FormData();
    f.set('t', (await criarBilhete(env, { discordId: 'm1', nome: 'Mestre', papel: 'master', papeis: ['master'] })).token);
    const entrar = await pedirNoHost(env, EQUIPA + '/equipa/entrar', { method: 'POST', body: f, headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-site' } });
    assert.equal(entrar.status, 403, 'o formulário de entrada vindo da app');
    assert.equal(await suspensa(env, v.id), null);
    // os do próprio back office e o endereço escrito à mão passam
    assert.equal((await pedirNoHost(env, EQUIPA + '/api/equipa/eu', { headers: { Cookie: cookie, 'Sec-Fetch-Site': 'same-origin' } })).status, 200);
    assert.equal((await pedirNoHost(env, EQUIPA + '/api/equipa/eu', { headers: { Cookie: cookie, 'Sec-Fetch-Site': 'none' } })).status, 200);
    assert.equal((await suspender(env, EQUIPA, cookie, v.id, { Origin: EQUIPA })).status, 200);
  });
});

describe('as ligações para o back office apontam para o host da equipa', () => {
  /* Uma interação do Discord assinada com a chave do worker, de um master.
     Recebe: env (com a DISCORD_PUBLIC_KEY); priv — a chave privada; comando — 'entrar' ou 'docs'.
     Devolve: a promessa do texto da resposta. */
  async function comando(env, priv, nome) {
    const corpo = JSON.stringify({ type: 2, id: '1', application_id: '1', token: 'x', guild_id: '999',
      member: { user: { id: 'm1', username: 'mestre' }, roles: [] }, data: { name: nome, options: [] } });
    const ts = String(Math.floor(Date.now() / 1000));
    const assinatura = crypto.sign(null, Buffer.from(ts + corpo), priv).toString('hex');
    const r = await pedirNoHost(env, APP + '/api/discord', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Signature-Ed25519': assinatura, 'X-Signature-Timestamp': ts }, body: corpo,
    });
    return ((await r.json()).data || {}).content || '';
  }

  test('o /entrar e o /docs do bot, em produção e no dev', async () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    const chave = Buffer.from(publicKey.export({ format: 'der', type: 'spki' })).subarray(-32).toString('hex');
    for (const [env, base] of [
      [producao({ DISCORD_PUBLIC_KEY: chave, DISCORD_MASTER: 'm1' }), EQUIPA],
      [ambiente({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa-dev.rendorium.com', DISCORD_PUBLIC_KEY: chave, DISCORD_MASTER: 'm1', ASSETS }), EQUIPA_DEV],
    ]) {
      const entrar = await comando(env, privateKey, 'entrar');
      assert.ok(entrar.includes(base + '/equipa/entrar?t='), entrar);
      assert.doesNotMatch(entrar, /https:\/\/(app|dev)\.rendorium\.com\/equipa/, 'nunca o host da app');
      const docs = await comando(env, privateKey, 'docs');
      assert.ok(docs.includes(base + '/equipa/entrar?t='), docs);
      assert.match(docs, /&depois=docs/);
    }
  });

  test('os avisos (um erro, um pedido) e os endereços do back office', () => {
    assert.equal(ligacaoDaEquipa({ EQUIPA_HOST: 'equipa.rendorium.com' }, 'erros', 'R1'), EQUIPA + '/equipa#erros/R1');
    assert.equal(ligacaoDaEquipa({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa-dev.rendorium.com' }, 'pedidos', 'a b'), EQUIPA_DEV + '/equipa#pedidos/a%20b');
    assert.equal(unico.enderecoDaEquipa({ ENV_NAME: 'teste', EQUIPA_HOST: 'equipa.localhost' }), 'http://equipa.localhost', 'um host local vai em http');
    assert.equal(unico.hostDaEquipa({ ENV_NAME: 'percurso', EQUIPA_HOST: 'equipa.rendorium.com' }), '',
      'o servidor local ignora-o: o wrangler dev reescreve o host para a primeira route');
    assert.equal(unico.enderecoDaEquipa({}), APP, 'sem EQUIPA_HOST, o endereço da app, como antes');
    // a partir de um pedido: a origem do back office e a da app
    assert.equal(unico.origemDaEquipa({ EQUIPA_HOST: 'equipa.rendorium.com' }, new URL('http://app.rendorium.com/equipa')), EQUIPA, 'em produção, sempre https');
    assert.equal(unico.origemDaEquipa({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa.rendorium.com' }, new URL('http://app.rendorium.com:8799/x')), 'http://equipa.rendorium.com:8799', 'no servidor local, o esquema e a porta do pedido');
    assert.equal(unico.origemDaApp({ EQUIPA_HOST: 'equipa.rendorium.com' }, new URL(EQUIPA + '/api/equipa/x')), APP);
    assert.equal(unico.origemDaApp({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa-dev.rendorium.com' }, new URL(EQUIPA_DEV + '/api/equipa/x')), APP_DEV);
    assert.equal(unico.origemDaApp({ EQUIPA_HOST: 'equipa.rendorium.com' }, new URL(APP + '/x')), APP, 'fora do host da equipa, a do pedido');
  });

  test('o que o back office escreve para a app abre na app: a confirmação de um email mudado e a ligação de teste', async () => {
    const enviados = [];
    globalThis.fetch = async (url, o) => {
      if (String(url) === 'https://api.resend.com/emails') { enviados.push(JSON.parse(o.body)); return new Response('{"id":"x"}', { status: 200 }); }
      return new Response('não fingido', { status: 404 });
    };
    const env = producao({ RESEND_API_KEY: 're_teste' });
    const { cookie } = await entrarComo(env, EQUIPA);
    const v = await conta(env, 'Vera');
    const r = await pedirNoHost(env, EQUIPA + '/api/equipa/pessoas/' + v.id + '/acao', {
      method: 'POST', headers: Object.assign({ Cookie: cookie, Origin: EQUIPA }, DO_BACK_OFFICE),
      body: JSON.stringify({ acao: 'email', motivo: 'a pessoa pediu', valor: 'vera.nova@exemplo.pt' }),
    });
    assert.equal(r.status, 200);
    const confirmacao = enviados.find((e) => e.to[0] === 'vera.nova@exemplo.pt');
    assert.match(confirmacao.text, /https:\/\/app\.rendorium\.com\/\?confirmar=[a-f0-9]{64}/, 'a ligação abre a app');
    assert.doesNotMatch(confirmacao.text, /equipa\.rendorium\.com/, 'nunca o host da equipa');

    const dev = ambiente({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa-dev.rendorium.com', TESTE_CHAVE: 'chave-das-ligacoes', ASSETS });
    const { cookie: doDev } = await entrarComo(dev, EQUIPA_DEV);
    const t = await pedirNoHost(dev, EQUIPA_DEV + '/api/equipa/operacao/teste', {
      method: 'POST', headers: Object.assign({ Cookie: doDev, Origin: EQUIPA_DEV }, DO_BACK_OFFICE), body: '{}',
    });
    assert.equal(t.status, 200);
    assert.ok((await t.json()).ligacao.startsWith(APP_DEV + '/t/entrar?'), 'a ligação de teste abre a app de teste');
  });
});

describe('no dev, a passagem da app de teste para o back office faz-se por um bilhete', () => {
  const DONO = '123456789012345678';
  const SERVIDOR = '987654321098765432';
  /* O dev publicado: a porta fechada, a chave do /test, o bot e as listas; o host da equipa. */
  const dev = () => ambiente({
    ENV_NAME: 'dev', PORTA_DEV: 'fechada', TESTE_CHAVE: 'chave-das-ligacoes', DISCORD_BOT_TOKEN: 'bot',
    DISCORD_MASTER: 'ninguem', DISCORD_DEVS: 'cargo-dev', EQUIPA_HOST: 'equipa-dev.rendorium.com', ASSETS,
  });
  /* O Discord fingido: o bot num servidor, onde o dono tem o cargo de dev (no
     dev só o dev e o master passam, KAN-509). */
  const discord = () => {
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.endsWith('/users/@me/guilds')) return new Response(JSON.stringify([{ id: SERVIDOR }]), { status: 200 });
      if (u.endsWith('/guilds/' + SERVIDOR + '/members/' + DONO)) return new Response(JSON.stringify({ roles: ['cargo-dev'] }), { status: 200 });
      return new Response('{}', { status: 404 });
    };
  };
  /* Entra na app de teste pela ligação do /test.
     Recebe: env. Devolve: a promessa do cookie «gi_session=…» do host da app. */
  async function sessaoDeTeste(env) {
    const lig = new URL(await ligacaoTeste(env, APP_DEV, false, false, DONO, false, '', 'Martinho'));
    const r = await pedirNoHost(env, lig.href);
    return 'gi_session=' + /gi_session=([a-f0-9]{64})/.exec(r.headers.get('Set-Cookie') || '')[1];
  }

  test('a pílula da app › «Back office»: um bilhete para o host da equipa, que abre a sessão uma vez só', async () => {
    const env = dev();
    const teste = await sessaoDeTeste(env);
    discord();
    const r = await pedirNoHost(env, APP_DEV + '/equipa', { headers: { Cookie: teste, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'navigate' } });
    assert.equal(r.status, 303);
    const lugar = new URL(r.headers.get('Location'));
    assert.equal(lugar.origin, EQUIPA_DEV, 'vai para o host da equipa');
    assert.equal(lugar.pathname, '/equipa/entrar');
    assert.match(lugar.searchParams.get('t'), /^[a-f0-9]{64}$/);
    assert.equal(r.headers.get('Set-Cookie'), null, 'o host da app não põe cookie da equipa');

    // a página do bilhete, no host da equipa, entra sozinha; a sessão abre-se pelo POST
    const pagina = await pedirNoHost(env, lugar.href);
    assert.match(await pagina.text(), /data-passagem="1"[\s\S]*<script src="\/equipa\/entrar\.js">/);
    const guiao = await pedirNoHost(env, EQUIPA_DEV + '/equipa/entrar.js');
    assert.equal(guiao.status, 200, 'o guião da passagem serve-se no host da equipa');
    const f = new FormData();
    f.set('t', lugar.searchParams.get('t'));
    const POST = { method: 'POST', body: f, headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-origin' } };
    const entrada = await pedirNoHost(env, EQUIPA_DEV + '/equipa/entrar', POST);
    assert.equal(entrada.status, 303);
    const m = /^__Host-gi_equipa=([a-f0-9]{64}); /.exec(entrada.headers.get('Set-Cookie') || '');
    assert.ok(m, 'a sessão de equipa, no host da equipa');
    const s = JSON.parse(await env.SESSIONS.get('equipa:' + m[1]));
    assert.equal(s.discordId, DONO);
    assert.equal(s.peloTeste, true);

    // o mesmo bilhete outra vez: já foi usado, não abre outra sessão
    const f2 = new FormData();
    f2.set('t', lugar.searchParams.get('t'));
    const outra = await pedirNoHost(env, EQUIPA_DEV + '/equipa/entrar', { method: 'POST', body: f2, headers: POST.headers });
    assert.equal(outra.status, 410, 'uma vez só');
    assert.equal(outra.headers.get('Set-Cookie'), null);
    assert.equal([...env.SESSIONS.m.keys()].filter((k) => k.startsWith('equipa:')).length, 1, 'uma sessão só');
    const linhas = (await env.DB.prepare("SELECT alvo, detalhe FROM audit_log WHERE acao = 'equipa.entrar'").all()).results;
    assert.equal(linhas.length, 1, 'uma entrada na auditoria');
    assert.match(linhas[0].detalhe, /sessão de teste do dev/);

    // o back office, no host da equipa, oferece a volta à app pela origem dela
    const bo = await pedirNoHost(env, EQUIPA_DEV + '/equipa', { headers: { Cookie: '__Host-gi_equipa=' + m[1] } });
    assert.equal(bo.status, 200);
    const dados = JSON.parse(/<script type="application\/json" id="dados-qa">([^<]*)<\/script>/.exec(await bo.text())[1]);
    assert.equal(dados.app, true);
    assert.equal(dados.appUrl, APP_DEV);
    const sair = await pedirNoHost(env, EQUIPA_DEV + '/api/equipa/sair', { method: 'POST', headers: { Cookie: '__Host-gi_equipa=' + m[1], 'Sec-Fetch-Site': 'same-origin' } });
    assert.deepEqual(await sair.json(), { ok: true, depois: APP_DEV + '/' }, 'o Sair volta à app');
  });

  test('o host da equipa do dev não passa pela porta do dev: o «/» vai para o /equipa, e o resto da app não existe lá', async () => {
    const env = dev();
    const raiz = await pedirNoHost(env, EQUIPA_DEV + '/');
    assert.equal(raiz.status, 302);
    assert.equal(raiz.headers.get('Location'), '/equipa');
    assert.equal((await pedirNoHost(env, EQUIPA_DEV + '/equipa')).status, 401, 'a página de entrada');
    assert.equal((await pedirNoHost(env, EQUIPA_DEV + '/montra')).status, 404);
    // no host da app sem sessão de teste: o /equipa vai para o host da equipa, sem bilhete
    const r = await pedirNoHost(env, APP_DEV + '/equipa');
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('Location'), EQUIPA_DEV + '/equipa');
  });
});

describe('a configuração dos dois ambientes', () => {
  test('o wrangler.toml: o host da equipa nas routes e no EQUIPA_HOST de cada ambiente', () => {
    const w = ler('wrangler.toml');
    const dev = w.slice(w.indexOf('[env.dev]'));
    const topo = w.slice(0, w.indexOf('[env.dev]'));
    assert.match(topo, /\{ pattern = "equipa\.rendorium\.com", custom_domain = true \}/);
    assert.match(topo, /\n\[vars\][\s\S]*\nEQUIPA_HOST = "equipa\.rendorium\.com"\n/);
    assert.match(dev, /\{ pattern = "equipa-dev\.rendorium\.com", custom_domain = true \}/);
    assert.match(dev.slice(dev.indexOf('[env.dev.vars]')), /\nEQUIPA_HOST = "equipa-dev\.rendorium\.com"\n/);
  });

  test('a APK 32.0: o host da equipa de cada flavor fica dentro da WebView, como o da app', () => {
    const g = ler('android/app/build.gradle');
    assert.match(g, /versionName "(3[2-9]|[4-9]\d)\.\d+"/, 'a 32.0 ou mais');
    const sabores = g.slice(g.indexOf('productFlavors {'));
    const flavor = (nome) => sabores.slice(sabores.indexOf(nome + ' {'), sabores.indexOf('}', sabores.indexOf(nome + ' {')));
    assert.match(flavor('producao'), /buildConfigField 'String', 'HOST_EQUIPA', '"equipa\.rendorium\.com"'/);
    assert.match(flavor('dev'), /buildConfigField 'String', 'HOST_EQUIPA', '"equipa-dev\.rendorium\.com"'/);
    const java = ler('android/app/src/main/java/pt/gestorimobiliario/app/MainActivity.java');
    assert.match(java, /private static final String HOST_EQUIPA = BuildConfig\.HOST_EQUIPA;/);
    assert.match(java, /if \(HOST\.equals\(u\.getHost\(\)\) \|\| HOST_EQUIPA\.equals\(u\.getHost\(\)\)\) return false;/,
      'o back office abre na app, não no browser');
  });
});
