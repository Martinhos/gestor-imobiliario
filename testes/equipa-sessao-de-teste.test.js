// O back office do dev abre com a sessão de teste (ticket de QA 68c59ce4,
// decisão do Martinho de 2026-11-09): quem entrou na app por uma ligação do
// /test e abre o /equipa sem sessão de equipa entra em nome da pessoa do
// Discord que pediu a ligação, com os cargos que o Discord lhe dá agora. É a
// porta dos dados da equipa, por isso os testes olham sobretudo para o que
// NÃO abre: fora do dev, sem cargo, com uma conta normal, pela API, de outro
// site, com o Discord em baixo. Corre o worker inteiro (index.js) contra o
// SQL a sério; o Discord é um fetch fingido. A passagem faz-se por um
// bilhete (KAN-467): o /equipa da app leva ao /equipa/entrar do host da
// equipa, cuja página carrega no Entrar sozinha; aqui, sem EQUIPA_HOST, o
// host da equipa é o mesmo, e o POST do formulário faz-se à mão.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { ligacaoTeste } from '../worker/src/teste.js';
import { criarBilhete } from '../worker/src/equipa.js';
import { createSession } from '../worker/src/auth.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { ambiente, conta } from './lib/api.js';

const ORIGEM = 'https://dev.rendorium.com';
// a pessoa do Discord que pede o /test, e os servidores onde o bot de dev está
const DONO = '123456789012345678';
const SERVIDOR = '987654321098765432';
const OUTRO_SERVIDOR = '987654321098765433';
const MIN = 60000;

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

/* O ambiente do dev publicado (ENV_NAME 'dev', a porta fechada, a chave das
   ligações do /test), com o token do bot e as listas de papéis do Discord.
   Recebe: extra (opcional) — o que se troca.
   Devolve: o env. */
const dev = (extra) => ambiente(Object.assign({
  ENV_NAME: 'dev', PORTA_DEV: 'fechada', TESTE_CHAVE: 'chave-das-ligacoes', DISCORD_BOT_TOKEN: 'bot',
  DISCORD_MASTER: 'ninguem', DISCORD_SUPORTE: 'cargo-suporte', DISCORD_DEVS: 'cargo-dev',
  ASSETS: { fetch: async () => new Response('não há', { status: 404 }) },
}, extra || {}));

/* Um pedido ao worker inteiro, como chega da Cloudflare.
   Recebe: env; caminho; o (opcional) — {method, headers, body}.
   Devolve: a promessa da Response. */
async function pedirAoWorker(env, caminho, o) {
  const op = o || {};
  const fundo = [];
  const r = await worker.fetch(new Request(ORIGEM + caminho, { method: op.method || 'GET', headers: op.headers || {}, body: op.body }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

// Recebe: r — uma Response. Devolve: as linhas Set-Cookie dela, uma por cookie.
const cookiesDe = (r) => r.headers.getSetCookie();
// Recebe: r — uma Response. Devolve: as linhas Set-Cookie da marca velha (equipa.js:MARCA_VELHA) que o sair do back office punha.
const marcasDe = (r) => cookiesDe(r).filter((c) => c.startsWith('gi_equipa_saiu='));
const MARCA = 'gi_equipa_saiu=1';
// o nome do cookie da sessão de equipa (equipa.js:COOKIE)
const EQ = '__Host-gi_equipa';

/* O resto da passagem, como o browser a faz: abre o /equipa/entrar do
   Location (a página que carrega no Entrar sozinha) e manda o formulário,
   como a página o manda (Origin null pela Referrer-Policy, mesma origem).
   Recebe: env; r — a resposta 303 da passagem.
   Devolve: a promessa de {pagina, entrada, token, cookie} — a página do
   bilhete, a resposta do POST, o token da sessão de equipa e o par do cookie. */
async function seguirPassagem(env, r) {
  assert.equal(r.status, 303, 'a passagem');
  const lugar = new URL(r.headers.get('Location'));
  const pagina = await pedirAoWorker(env, lugar.pathname + lugar.search);
  const t = lugar.searchParams.get('t');
  const f = new FormData();
  f.set('t', t);
  if (lugar.searchParams.get('depois')) f.set('depois', lugar.searchParams.get('depois'));
  const entrada = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f, headers: { Origin: 'null', 'Sec-Fetch-Site': 'same-origin' } });
  const m = new RegExp('^' + EQ + '=([a-f0-9]{64});').exec(entrada.headers.get('Set-Cookie') || '');
  return { pagina, entrada, token: m && m[1], cookie: m ? EQ + '=' + m[1] : null };
}

/* A passagem inteira a partir do /equipa (ou de outro caminho) da app.
   Recebe: env; cookie — o da sessão de teste; caminho (opcional) — '/equipa' por omissão; h (opcional) — mais cabeçalhos.
   Devolve: a promessa do que o seguirPassagem devolve, com a resposta da passagem em r. */
async function passar(env, cookie, caminho, h) {
  const r = await pedirAoWorker(env, caminho || '/equipa', { headers: Object.assign({ Cookie: cookie }, DA_PILULA, h || {}) });
  return Object.assign({ r }, await seguirPassagem(env, r));
}

/* Entra na app como um browser entra: abre a ligação do /test pelo worker
   (com o dono e o nome dele, como o bot a dá) e fica com o cookie.
   Recebe: env; quem (opcional) — o id de Discord do dono ('' para uma
   ligação sem dono); traz (opcional) — os cookies que o browser já tem.
   Devolve: a promessa do cookie «gi_session=…» (a resposta inteira dá-a o
   abrirLigacao). */
async function entrarPeloTeste(env, quem, traz) {
  return (await abrirLigacao(env, quem, traz)).cookie;
}

/* Abre uma ligação nova do /test pelo worker.
   Recebe: env; quem (opcional) — o id de Discord do dono; traz (opcional) —
   os cookies que o browser já tem.
   Devolve: a promessa de {cookie, resposta}. */
async function abrirLigacao(env, quem, traz) {
  const dono = quem === undefined ? DONO : quem;
  const lig = new URL(await ligacaoTeste(env, ORIGEM, false, false, dono, false, '', dono ? 'Martinho' : ''));
  const r = await pedirAoWorker(env, lig.pathname + lig.search, { headers: traz ? { Cookie: traz } : {} });
  const m = /gi_session=([a-f0-9]{64})/.exec(r.headers.get('Set-Cookie') || '');
  assert.ok(m, 'a ligação do /test deu sessão');
  return { cookie: 'gi_session=' + m[1], resposta: r };
}

/* O Discord fingido: a lista de servidores do bot e os cargos de cada um.
   Recebe: o — {servidores (os ids, por omissão [SERVIDOR]), cargos ({servidor:
   [ids de cargo]}; quem não está lá não é membro), rede (true: sem rede),
   estado (um estado HTTP para todas as respostas)}.
   Devolve: a lista dos URLs pedidos. */
function discord(o) {
  const vistos = [];
  const json = (corpo, estado) => new Response(JSON.stringify(corpo), { status: estado || 200 });
  globalThis.fetch = async (url) => {
    const u = String(url);
    vistos.push(u);
    if (o.rede) throw new Error('sem rede');
    if (o.estado) return json({}, o.estado);
    if (u.endsWith('/users/@me/guilds')) return json((o.servidores || [SERVIDOR]).map((id) => ({ id, name: 'S' + id })));
    const m = /\/guilds\/(\d+)\/members\/(\d+)$/.exec(u);
    if (m) {
      const c = (o.cargos || {})[m[1]];
      return c ? json({ roles: c, user: { id: m[2] } }) : json({ code: 10007, message: 'Unknown Member' }, 404);
    }
    if (/\/users\/\d+$/.test(u)) return json({ id: DONO, global_name: 'Do bot' });
    return json({ message: 'não fingido' }, 404);
  };
  return vistos;
}

// as chaves das sessões de equipa no KV de faz-de-conta
const sessoesDeEquipa = (env) => [...env.SESSIONS.m.keys()].filter((k) => k.startsWith('equipa:'));
// as entradas no back office registadas na auditoria
const entradas = async (env) => (await env.DB.prepare("SELECT * FROM audit_log WHERE acao = 'equipa.entrar' ORDER BY id").all()).results;

/* Confere que a resposta é a página de entrada de hoje (401, «Entra-se a
   partir do Discord»), sem cookie e sem sessão de equipa nenhuma criada.
   Recebe: env; r — a Response; onde — para a mensagem.
   Devolve: a promessa de nada. */
async function paginaDeEntrada(env, r, onde) {
  assert.equal(r.status, 401, onde + ': fica a página de entrada');
  assert.match(await r.text(), /Entra-se a partir do Discord/, onde);
  assert.equal(r.headers.get('Set-Cookie'), null, onde + ': sem cookie');
  assert.deepEqual(sessoesDeEquipa(env), [], onde + ': nenhuma sessão de equipa no KV');
  assert.deepEqual(await entradas(env), [], onde + ': nenhuma entrada na auditoria');
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM team_links').first()).n, 0, onde + ': nenhum bilhete');
}

const DA_PILULA = { 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document' };

describe('no dev, a sessão de teste de quem tem cargo abre o back office', () => {
  test('a pílula › «Back office»: 303 com um bilhete para o /equipa/entrar, a página entra sozinha, a sessão no KV e a entrada na auditoria', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    const vistos = discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });

    const r = await pedirAoWorker(env, '/equipa', { headers: Object.assign({ Cookie: cookie }, DA_PILULA) });
    assert.equal(r.status, 303);
    assert.match(r.headers.get('Location'), /^https:\/\/dev\.rendorium\.com\/equipa\/entrar\?t=[a-f0-9]{64}$/, 'vai com um bilhete para o host da equipa (aqui o mesmo)');
    assert.equal(r.headers.get('Set-Cookie'), null, 'a passagem não dá a sessão: dá o bilhete');
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    assert.equal(r.headers.get('Referrer-Policy'), 'no-referrer', 'o endereço leva o bilhete');
    assert.match(r.headers.get('Content-Security-Policy') || '', /default-src 'self'/, 'passou pelo harden');
    assert.deepEqual(await entradas(env), [], 'ainda não entrou: só com o POST do bilhete');

    const { pagina, entrada, token } = await seguirPassagem(env, r);
    const html = await pagina.text();
    assert.equal(pagina.status, 200);
    assert.match(html, /<form method="POST" action="\/equipa\/entrar" data-passagem="1">/, 'a página marca o formulário da passagem');
    assert.match(html, /<script src="\/equipa\/entrar\.js"><\/script>/, 'e carrega no Entrar sozinha');
    assert.equal(entrada.status, 303);
    assert.equal(entrada.headers.get('Location'), '/equipa');
    const m = new RegExp('^' + EQ + '=([a-f0-9]{64}); Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800$').exec(entrada.headers.get('Set-Cookie') || '');
    assert.ok(m && m[1] === token, 'o cookie da equipa, como o do /entrar: ' + entrada.headers.get('Set-Cookie'));

    const s = JSON.parse(await env.SESSIONS.get('equipa:' + m[1]));
    assert.equal(s.peloTeste, true, 'veio da app de teste: o back office oferece a volta');
    assert.equal(s.discordId, DONO, 'em nome de quem pediu o /test');
    assert.equal(s.nome, 'Martinho', 'com o nome que a ligação trouxe');
    assert.deepEqual(s.papeis, ['suporte'], 'com os cargos de agora no Discord');
    assert.equal(s.papel, 'suporte');
    assert.equal(s.guildId, SERVIDOR, 'e o servidor onde os papéis se voltam a perguntar');
    assert.ok(s.desde > 0 && s.verificadoEm === s.desde, 'verificada agora');
    assert.ok(vistos.some((u) => u.endsWith('/users/@me/guilds')), 'perguntou ao Discord onde está o bot');
    assert.ok(vistos.some((u) => u.endsWith('/guilds/' + SERVIDOR + '/members/' + DONO)), 'e os cargos da pessoa');

    const [linha] = await entradas(env);
    const contaDeTeste = await env.DB.prepare("SELECT id FROM users WHERE test_owner = ?").bind(DONO).first();
    assert.equal(linha.quem, DONO);
    assert.equal(linha.papel, 'suporte');
    assert.equal(linha.alvo, contaDeTeste.id, 'o alvo é a conta de teste de onde veio');
    assert.match(linha.detalhe, /sessão de teste do dev/, 'e diz de onde veio');

    // daí para a frente é uma sessão como as do /entrar, sem voltar ao Discord
    const antes = vistos.length;
    const equipa = EQ + '=' + m[1];
    const p = await pedirAoWorker(env, '/equipa', { headers: Object.assign({ Cookie: cookie + '; ' + equipa }, DA_PILULA) });
    assert.equal(p.status, 200, 'o back office abre');
    assert.match(await p.text(), /Martinho/);
    const eu = await pedirAoWorker(env, '/api/equipa/eu', { headers: { Cookie: equipa } });
    assert.equal(eu.status, 200);
    assert.equal((await eu.json()).discordId, DONO, 'e a API aceita a sessão criada');
    assert.equal(vistos.length, antes, 'acabada de verificar, sem perguntar outra vez');
    assert.equal(sessoesDeEquipa(env).length, 1, 'uma sessão só');
  });

  test('o /equipa/, o /equipa/docs e um endereço com query: aterra-se no back office ou nos docs, de uma lista fechada', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    discord({ cargos: { [SERVIDOR]: ['cargo-dev'] } });
    for (const [caminho, depois, destino] of [['/equipa/', '', '/equipa'], ['/equipa/docs', '&depois=docs', '/equipa/docs'],
      ['/equipa?depois=https://mau.example/x', '', '/equipa'], ['/equipa/docs?Location=//mau.example', '&depois=docs', '/equipa/docs']]) {
      const r = await pedirAoWorker(env, caminho, { headers: { Cookie: cookie } });
      assert.equal(r.status, 303, caminho);
      assert.match(r.headers.get('Location'), new RegExp('^https://dev\\.rendorium\\.com/equipa/entrar\\?t=[a-f0-9]{64}' + depois.replace('?', '\\?') + '$'), caminho + ': nenhum redirecionamento livre');
      const { entrada } = await seguirPassagem(env, r);
      assert.equal(entrada.headers.get('Location'), destino, caminho);
    }
  });

  test('o bot em dois servidores: conta o primeiro onde a pessoa tem papel, e é lá que os papéis se voltam a perguntar', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    discord({ servidores: [OUTRO_SERVIDOR, SERVIDOR], cargos: { [OUTRO_SERVIDOR]: ['cargo-qualquer'], [SERVIDOR]: ['cargo-dev', 'cargo-suporte'] } });
    await passar(env, cookie);
    const s = JSON.parse(await env.SESSIONS.get(sessoesDeEquipa(env)[0]));
    assert.equal(s.guildId, SERVIDOR);
    assert.deepEqual(s.papeis, ['dev', 'suporte'], 'dois cargos somam, como no bot');
  });

  test('os papéis revêem-se de 15 em 15 minutos como numa entrada pelo Discord: sem o cargo, a sessão morre', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    const { token } = await passar(env, cookie);
    const k = 'equipa:' + token;
    const s = JSON.parse(await env.SESSIONS.get(k));
    s.desde -= 20 * MIN;
    s.verificadoEm -= 20 * MIN;
    await env.SESSIONS.put(k, JSON.stringify(s));

    const vistos = discord({ cargos: { [SERVIDOR]: [] } });   // tiraram-lhe o cargo
    const eu = await pedirAoWorker(env, '/api/equipa/eu', { headers: { Cookie: EQ + '=' + token } });
    assert.equal(eu.status, 401, 'sem cargo, sem sessão');
    assert.ok(vistos.some((u) => u.endsWith('/guilds/' + SERVIDOR + '/members/' + DONO)), 'perguntou ao servidor guardado');
    assert.equal(await env.SESSIONS.get(k), null, 'e a sessão saiu do KV');
    // e a sessão de teste não a volta a abrir: o Discord diz que já não tem cargo
    await paginaDeEntradaSemEntradaNova(env, await pedirAoWorker(env, '/equipa', { headers: { Cookie: cookie } }));
  });
});

/* A página de entrada depois de já ter havido uma entrada: 401, sem cookie,
   sem sessão de equipa no KV e com uma entrada só na auditoria (a primeira).
   Recebe: env; r — a Response.
   Devolve: a promessa de nada. */
async function paginaDeEntradaSemEntradaNova(env, r) {
  assert.equal(r.status, 401);
  assert.match(await r.text(), /Entra-se a partir do Discord/);
  assert.equal(r.headers.get('Set-Cookie'), null);
  assert.deepEqual(sessoesDeEquipa(env), []);
  assert.equal((await entradas(env)).length, 1);
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM team_links').first()).n, 1, 'nenhum bilhete novo');
}

describe('o que a sessão de teste não abre', () => {
  test('sem cargo de equipa, ou sem ser membro do servidor: a página de entrada de hoje', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    const casos = [
      [{ cargos: { [SERVIDOR]: ['cargo-de-outra-coisa'] } }, 'com cargos, mas nenhum da equipa'],
      [{ cargos: { [SERVIDOR]: [] } }, 'sem cargo nenhum'],
      [{ cargos: {} }, 'não é membro do servidor (10007)'],
      [{ servidores: [], cargos: {} }, 'o bot não está em servidor nenhum'],
    ];
    for (const [o, porque] of casos) {
      const vistos = discord(o);
      await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa', { headers: Object.assign({ Cookie: cookie }, DA_PILULA) }), porque);
      assert.ok(vistos.length >= 1, porque + ': perguntou ao Discord');
    }
  });

  test('uma conta normal do dev, ou uma conta de teste sem dono: a página de entrada, sem perguntar ao Discord', async () => {
    const env = dev();
    const normal = await conta(env, 'Ana');
    const semDono = await entrarPeloTeste(env, '');
    const vistos = discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa', { headers: { Cookie: 'gi_session=' + normal.token } }), 'conta normal');
    await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa/docs', { headers: { Cookie: 'gi_session=' + normal.token } }), 'conta normal, docs');
    await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa', { headers: { Cookie: semDono } }), 'conta de teste sem dono');
    await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa', { headers: { Cookie: 'gi_session=' + 'a'.repeat(64) } }), 'sessão inventada');
    await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa'), 'sem sessão nenhuma');
    assert.deepEqual(vistos, [], 'o Discord nem foi perguntado');
  });

  test('em produção e no percurso, nada muda: nem o Discord nem o KV da sessão de teste', async () => {
    for (const nome of [undefined, 'percurso']) {
      const env = dev({ ENV_NAME: nome, PORTA_DEV: undefined });
      // uma conta de teste com dono, escrita direto (em produção o /t/entrar nem existe)
      await env.DB.prepare(
        `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at, test_owner)
         VALUES ('UT1', 'teste-ut1@teste.rendorium.com', 'Conta de teste', '', '', 1, ?, 1, ?)`
      ).bind(TERMS_VERSION, DONO).run();
      const token = await createSession(env, 'UT1', 0);
      const lidas = [];
      const get = env.SESSIONS.get.bind(env.SESSIONS);
      env.SESSIONS.get = async (k) => { lidas.push(k); return get(k); };
      const vistos = discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
      for (const caminho of ['/equipa', '/equipa/', '/equipa/docs']) {
        await paginaDeEntrada(env, await pedirAoWorker(env, caminho, { headers: Object.assign({ Cookie: 'gi_session=' + token }, DA_PILULA) }),
          (nome || 'produção') + ' ' + caminho);
      }
      assert.deepEqual(vistos, [], (nome || 'produção') + ': sem chamar o Discord');
      assert.deepEqual(lidas.filter((k) => k.startsWith('sess:')), [], (nome || 'produção') + ': sem ler a sessão de teste');
    }
  });

  test('a API do back office continua a pedir a sessão de equipa: com só a sessão de teste, 401', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    const vistos = discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    for (const [method, caminho] of [['GET', '/api/equipa/eu'], ['GET', '/api/equipa/qa'], ['GET', '/api/equipa/pedidos'],
      ['POST', '/api/equipa/qa'], ['GET', '/api/equipa/sessoes-teste']]) {
      const r = await pedirAoWorker(env, caminho, { method, headers: { Cookie: cookie } });
      assert.equal(r.status, 401, method + ' ' + caminho);
      assert.equal(r.headers.get('Set-Cookie'), null, method + ' ' + caminho + ': sem cookie');
    }
    assert.deepEqual(vistos, [], 'sem perguntar ao Discord');
    assert.deepEqual(sessoesDeEquipa(env), []);
  });

  test('só a navegar: um POST ou um HEAD à página, ou uma navegação vinda de outro site, não abrem nada', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    const vistos = discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    const casos = [
      ['POST', '/equipa', {}, 'um POST'],
      ['GET', '/equipa', { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Mode': 'navigate' }, 'uma ligação de outro site'],
      ['GET', '/equipa/docs', { 'Sec-Fetch-Site': 'same-site', 'Sec-Fetch-Mode': 'navigate' }, 'um subdomínio vizinho'],
    ];
    for (const [method, caminho, h, porque] of casos) {
      await paginaDeEntrada(env, await pedirAoWorker(env, caminho, { method, headers: Object.assign({ Cookie: cookie }, h) }), porque);
    }
    const head = await pedirAoWorker(env, '/equipa', { method: 'HEAD', headers: { Cookie: cookie } });
    assert.equal(head.status, 401, 'um HEAD');
    assert.equal(head.headers.get('Set-Cookie'), null);
    assert.deepEqual(vistos, [], 'sem perguntar ao Discord');
    assert.deepEqual(sessoesDeEquipa(env), []);
    // escrito à mão na barra de endereços (Sec-Fetch-Site: none) abre
    const r = await pedirAoWorker(env, '/equipa', { headers: { Cookie: cookie, 'Sec-Fetch-Site': 'none' } });
    assert.equal(r.status, 303, 'o endereço escrito à mão abre');
  });

  test('com o Discord a falhar, ou sem token do bot: a página de entrada, nunca um 500', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    const casos = [
      [{ rede: true }, 'sem rede'],
      [{ estado: 500 }, 'o Discord responde 500'],
      [{ estado: 429 }, 'o Discord trava o bot'],
    ];
    for (const [o, porque] of casos) {
      const vistos = discord(o);
      await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa', { headers: { Cookie: cookie } }), porque);
      assert.ok(vistos.length >= 1, porque + ': tentou');
    }
    // os servidores respondem, os cargos não
    globalThis.fetch = async (url) => (String(url).endsWith('/users/@me/guilds')
      ? new Response(JSON.stringify([{ id: SERVIDOR }]), { status: 200 })
      : new Response('{}', { status: 502 }));
    await paginaDeEntrada(env, await pedirAoWorker(env, '/equipa', { headers: { Cookie: cookie } }), 'os cargos falham');

    const semBot = dev({ DISCORD_BOT_TOKEN: undefined });
    const outro = await entrarPeloTeste(semBot);
    const vistos = discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    await paginaDeEntrada(semBot, await pedirAoWorker(semBot, '/equipa', { headers: { Cookie: outro } }), 'sem token do bot');
    assert.deepEqual(vistos.filter((u) => u.includes('/guilds')), [], 'sem token não há a quem perguntar');
  });

  test('sem a linha na auditoria não há sessão: o bilhete da passagem não a abre', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (sql) => {
      if (/^INSERT INTO audit_log/.test(sql)) throw new Error('D1 em baixo');
      return prepare(sql);
    };
    const { entrada, cookie: equipa } = await passar(env, cookie);
    assert.equal(entrada.status, 503, 'a auditoria falha: não entra');
    assert.equal(equipa, null, 'sem cookie da equipa');
    assert.deepEqual(sessoesDeEquipa(env), [], 'nenhuma sessão de equipa no KV');
  });
});

/* Entre a app de teste e o back office não há barreira (ticket de QA
   ab76041d, que revê a decisão de 2026-11-09 «Sair fica fora até novo
   /test»): sair do back office do dev leva à app, e voltar ao /equipa com a
   sessão de teste entra logo outra vez. A marca gi_equipa_saiu que travava a
   volta já não existe; a quem ainda a traz no browser manda-se apagar. Fora
   do dev nada muda. */
describe('sair do back office do dev leva à app, e voltar entra logo', () => {
  /* Entra pela sessão de teste e sai pelo botão «Sair» (o POST do guião).
     Recebe: env; cookie — o da sessão de teste; extra (opcional) — mais
     cookies que o browser traz.
     Devolve: a promessa da resposta do sair. */
  async function entrarESair(env, cookie, extra) {
    const { cookie: equipa } = await passar(env, cookie);
    assert.ok(equipa, 'entrou pela sessão de teste');
    return pedirAoWorker(env, '/api/equipa/sair', { method: 'POST', headers: { Cookie: cookie + '; ' + equipa + (extra ? '; ' + extra : '') } });
  }

  // Recebe: r — uma Response. Devolve: as linhas que mandam apagar a marca velha, em «nome= Max-Age=N».
  const apagadas = (r) => marcasDe(r).map((c) => c.split(';')[0] + ' ' + /Max-Age=\d+/.exec(c)[0]);

  test('sair e voltar ao /equipa com a sessão de teste abre outra sessão de equipa', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    const s = await entrarESair(env, cookie);
    assert.equal(s.status, 200);
    assert.ok(cookiesDe(s).some((c) => new RegExp('^' + EQ + '=; .*Max-Age=0$').test(c)), 'o cookie da equipa sai, como sempre');
    assert.deepEqual(marcasDe(s), [], 'e não fica marca nenhuma');
    assert.deepEqual(await s.json(), { ok: true, depois: ORIGEM + '/' }, 'veio da app de teste: o sair diz para voltar à raiz da app');
    assert.deepEqual(sessoesDeEquipa(env), [], 'a sessão saiu do KV');

    for (const caminho of ['/equipa', '/equipa/docs']) {
      const { r, cookie: equipa } = await passar(env, cookie, caminho);
      assert.equal(r.status, 303, caminho + ': entra logo');
      assert.ok(equipa, caminho + ': com o cookie da equipa');
    }
    assert.equal((await entradas(env)).length, 3, 'cada entrada fica na auditoria');
  });

  test('a marca velha de quem saiu já não trava, e manda-se apagar', async () => {
    const env = dev();
    const cookie = await entrarPeloTeste(env);
    discord({ cargos: { [SERVIDOR]: ['cargo-suporte'] } });
    // a entrada pela sessão de teste com a marca: entra, e a marca sai
    const r = await pedirAoWorker(env, '/equipa', { headers: Object.assign({ Cookie: cookie + '; ' + MARCA }, DA_PILULA) });
    assert.equal(r.status, 303, 'entra mesmo com a marca');
    assert.ok((await seguirPassagem(env, r)).cookie, 'com o cookie da equipa');
    assert.deepEqual(apagadas(r), ['gi_equipa_saiu= Max-Age=0'], 'e a marca manda-se apagar');
    // o sair com a marca: apaga-a também
    const s = await entrarESair(env, cookie, MARCA);
    assert.deepEqual(apagadas(s), ['gi_equipa_saiu= Max-Age=0'], 'o sair apaga a marca');
    // sem marca, nenhum dos dois mexe em cookies que não são deles
    const limpa = await pedirAoWorker(env, '/equipa', { headers: Object.assign({ Cookie: cookie }, DA_PILULA) });
    assert.deepEqual(cookiesDe(limpa), [], 'a passagem: nenhum cookie');
    assert.deepEqual(cookiesDe((await seguirPassagem(env, limpa)).entrada).map((c) => c.split('=')[0]), [EQ], 'a entrada: um cookie só');
    assert.deepEqual(cookiesDe(await entrarESair(env, cookie)).map((c) => c.split('=')[0]), [EQ], 'o sair: um cookie só');
  });

  test('sem sessão de teste, com a porta do dev fechada, o sair não diz para onde ir: recarrega-se', async () => {
    const env = dev();
    const b = await criarBilhete(env, { discordId: DONO, nome: 'Martinho', papel: 'suporte', papeis: ['suporte'], guildId: SERVIDOR });
    const f = new FormData();
    f.set('t', b.token);
    const e = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f });
    const equipa = new RegExp(EQ + '=[a-f0-9]{64}').exec(e.headers.get('Set-Cookie'))[0];
    const s = await pedirAoWorker(env, '/api/equipa/sair', { method: 'POST', headers: { Cookie: equipa } });
    assert.equal(s.status, 200);
    assert.deepEqual(await s.json(), { ok: true }, 'não veio da app de teste: sem depois');
    // uma conta normal do dev também não passa a porta
    const normal = await conta(env, 'Ana');
    const s2 = await pedirAoWorker(env, '/api/equipa/sair', { method: 'POST', headers: { Cookie: 'gi_session=' + normal.token } });
    assert.deepEqual(await s2.json(), { ok: true }, 'conta normal: sem depois');
  });

  test('o /test e o /entrar já não mexem na marca', async () => {
    const env = dev();
    const { resposta } = await abrirLigacao(env, DONO, MARCA);
    assert.equal(resposta.status, 302);
    assert.deepEqual(marcasDe(resposta), [], 'a ligação do /test');
    const b = await criarBilhete(env, { discordId: DONO, nome: 'Martinho', papel: 'suporte', papeis: ['suporte'], guildId: SERVIDOR });
    const f = new FormData();
    f.set('t', b.token);
    const r = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f, headers: { Cookie: MARCA } });
    assert.equal(r.status, 303);
    assert.deepEqual(cookiesDe(r).map((c) => c.split('=')[0]), [EQ], 'o /entrar: um cookie só');
  });

  /* O «Sair» do guião, a correr fora do browser: o pedir e o sair tirados
     do GUIAO, com um fetch e um location fingidos.
     Recebe: corpo — o JSON que o /api/equipa/sair responde.
     Devolve: a promessa de {pedidos, foi} — o que se pediu e o que o location fez. */
  async function sairNoGuiao(corpo) {
    const { GUIAO } = await import('../worker/src/equipa-guiao.js');
    const fn = (nome) => {
      const i = GUIAO.indexOf('function ' + nome + '(');
      assert.ok(i > -1, 'o guião tem ' + nome);
      return GUIAO.slice(i, GUIAO.indexOf('\n}\n', i) + 3);
    };
    const pedidos = [], foi = [];
    const fetch = async (rota, o) => { pedidos.push([o && o.method, rota]); return new Response(JSON.stringify(corpo), { status: 200 }); };
    const location = { reload: () => foi.push('reload'), assign: (u) => foi.push('assign ' + u), replace: (u) => foi.push('replace ' + u) };
    const regra = /^var SAIR_PARA = .*$/m.exec(GUIAO)[0];
    const sair = new Function('fetch', 'location', fn('pedir') + fn('sair') + regra + '\nreturn sair;')(fetch, location);
    sair();
    await new Promise((ok) => setTimeout(ok, 10));
    return { pedidos, foi };
  }

  test('o «Sair» do guião vai para o depois que o servidor diz, ou recarrega', async () => {
    const com = await sairNoGuiao({ ok: true, depois: '/' });
    assert.deepEqual(com.pedidos, [['POST', '/api/equipa/sair']]);
    assert.deepEqual(com.foi, ['assign /'], 'com depois, vai para a app');
    assert.deepEqual((await sairNoGuiao({ ok: true, depois: 'https://dev.rendorium.com/' })).foi, ['assign https://dev.rendorium.com/'], 'a raiz da app noutro host (KAN-467)');
    assert.deepEqual((await sairNoGuiao({ ok: true })).foi, ['reload'], 'sem depois, recarrega (produção, ou a app fechada)');
    for (const mau of ['//mau.example', 'https://mau.example/x', 'javascript:alert(1)//', '/equipa']) {
      assert.deepEqual((await sairNoGuiao({ ok: true, depois: mau })).foi, ['reload'], mau + ': só a raiz de uma origem conta');
    }
  });

  test('em produção e no percurso não há marca: o sair, o /entrar e o /t/entrar ficam como eram', async () => {
    for (const nome of [undefined, 'percurso']) {
      const onde = nome || 'produção';
      const env = dev({ ENV_NAME: nome, PORTA_DEV: undefined });
      const s = await pedirAoWorker(env, '/api/equipa/sair', { method: 'POST', headers: { Cookie: MARCA } });
      assert.equal(s.status, 200, onde);
      assert.deepEqual(cookiesDe(s).map((c) => c.split('=')[0]), [EQ], onde + ': o sair só apaga o cookie da equipa');
      assert.deepEqual(await s.json(), { ok: true }, onde + ': sem depois, recarrega como sempre');

      const b = await criarBilhete(env, { discordId: DONO, nome: 'Martinho', papel: 'suporte', papeis: ['suporte'], guildId: SERVIDOR });
      const f = new FormData();
      f.set('t', b.token);
      const e = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f, headers: { Cookie: MARCA } });
      assert.equal(e.status, 303, onde);
      assert.deepEqual(cookiesDe(e).map((c) => c.split('=')[0]), [EQ], onde + ': o /entrar não mexe na marca');
    }
    // o /t/entrar só existe fora de produção: no percurso abre, e não mexe na marca
    const percurso = dev({ ENV_NAME: 'percurso', PORTA_DEV: undefined });
    const { resposta } = await abrirLigacao(percurso, DONO, MARCA);
    assert.equal(resposta.status, 302);
    assert.deepEqual(marcasDe(resposta), [], 'percurso: a ligação não mexe na marca');
  });
});
