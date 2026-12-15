// O ambiente de teste (/test): quem entra, o que se lava, e onde é que a
// porta nem sequer existe. As regras que se provam aqui são o contrato do
// comando: produção diz sempre que não; cada ligação encontra a casa vazia;
// e sair de uma conta de teste é apagá-la.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { rotaTeste, ligacaoTeste, decifrarLigacao, eContaDeTeste, CSS_TESTE } from '../worker/src/teste.js';
import { mexerNoCodigo, ligacaoExpirada, ligacaoAssinada } from './lib/ligacao-teste.js';
import { handleApi } from '../worker/src/api.js';
import { createSession, hashPassword } from '../worker/src/auth.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { ambiente as ambienteDoWorker } from './lib/api.js';

/* O ambiente de testes/lib/api.js, com o token do bot que o /test usa.
   Recebe: extra (opcional) — o que se troca (ENV_NAME: undefined é produção).
   Devolve: o env. */
const ambienteDoTeste = (extra = {}) => ambienteDoWorker(Object.assign({ DISCORD_BOT_TOKEN: 'tok-de-teste' }, extra));

// abre a ligação como um browser abriria: emite-a e entrega-a à rota
async function abrir(env, comDados, mexe, manter, quem, limpar, email) {
  let lig = await ligacaoTeste(env, 'https://dev.x.pt', comDados, manter, quem, limpar, email);
  if (mexe) lig = mexe(lig);
  const url = new URL(lig);
  return rotaTeste({ env, url, request: new Request(lig) });
}

// o token da sessão que a ligação deu: só no cookie (o endereço do 302 nunca o leva)
const tokenDe = (r) => /gi_session=([a-f0-9]{64})/.exec(r.headers.get('Set-Cookie') || '')[1];

const contas = async (env) => (await env.DB.prepare(
  "SELECT id, email, deleted_at FROM users ORDER BY created_at"
).all()).results;

describe('a porta /t/entrar', () => {
  test('em produção não existe, nem com assinatura boa', async () => {
    const env = ambienteDoTeste({ ENV_NAME: undefined });
    const r = await abrir(env, false);
    assert.equal(r.status, 404);
    assert.equal((await contas(env)).length, 0, 'produção não criou conta nenhuma');
  });

  test('código mexido é 403; expirada é 410; incompleta é 400', async () => {
    const env = ambienteDoTeste();
    const ma = await abrir(env, false, mexerNoCodigo);
    assert.equal(ma.status, 403);
    const lig = await ligacaoExpirada(env, 'https://dev.x.pt', false);
    const velha = await rotaTeste({ env, url: new URL(lig), request: new Request(lig) });
    assert.equal(velha.status, 410, 'a validade cifrada manda: uma ligação genuína velha morre aqui');
    const coxa = await abrir(env, false, (l) => l.replace(/\?c=.+$/, ''));
    assert.equal(coxa.status, 400);
    const cortada = await abrir(env, false, (l) => l.replace(/(\?c=.{20}).+$/, '$1'));
    assert.equal(cortada.status, 400, 'um código curto demais para ter o IV e a etiqueta');
    assert.equal((await contas(env)).length, 0);
  });

  test('no formato assinado (o da produção até ao promove), mexer no exp para esticar a validade rebenta na assinatura', async () => {
    const env = ambienteDoTeste();
    const lig = await ligacaoAssinada(env, 'https://dev.x.pt');
    const esticada = lig.replace(/exp=(\d+)/, (m, e) => 'exp=' + (Number(e) + 86400000));
    const r = await rotaTeste({ env, url: new URL(esticada), request: new Request(esticada) });
    assert.equal(r.status, 403);
    assert.equal((await rotaTeste({ env, url: new URL(lig), request: new Request(lig) })).status, 302, 'controlo: a genuína entra');
  });

  test('uma ligação boa entra: conta nova, sessão posta, e a marca de exemplo quando pedida', async () => {
    const env = ambienteDoTeste();
    const r = await abrir(env, false);
    assert.equal(r.status, 302);
    const destino = r.headers.get('Location');
    assert.equal(destino, '/?entrou=1', 'sem dados de exemplo, sem marca, e sem o token no endereço');
    assert.ok(await env.SESSIONS.get('sess:' + tokenDe(r)), 'a sessão existe mesmo');
    const vivas = (await contas(env)).filter((u) => !u.deleted_at);
    assert.equal(vivas.length, 1);
    assert.ok(eContaDeTeste(vivas[0].email));

    const env2 = ambienteDoTeste();
    const r2 = await abrir(env2, true);
    assert.match(r2.headers.get('Location'), /&exemplo=1$/, 'com dados, a marca vai no endereço ao criar');
  });

  test('por omissão retoma-se a conta com os dados intactos; limpar é que apaga', async () => {
    const env = ambienteDoTeste();
    await abrir(env, false, null, false, 'alice');
    const primeira = (await contas(env)).find((u) => !u.deleted_at);
    await env.DB.prepare(
      "INSERT INTO houses (id, owner_id, data, updated_at) VALUES ('H1', ?, '{}', 1)"
    ).bind(primeira.id).run();

    // no dia seguinte: a ligação nova retoma a MESMA conta, casa e tudo
    const r = await abrir(env, true, null, false, 'alice');
    assert.equal(r.status, 302);
    assert.ok(!/exemplo=1/.test(r.headers.get('Location')), 'retomar nunca semeia por cima');
    const vivas = (await contas(env)).filter((u) => !u.deleted_at);
    assert.equal(vivas.length, 1, 'não se criou outra');
    assert.equal(vivas[0].id, primeira.id, 'é a mesma conta');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM houses').first()).n, 1, 'a casa ficou');

    // limpar: aí sim, tudo fora e conta nova
    await abrir(env, false, null, false, 'alice', true);
    const todas = await contas(env);
    assert.equal(todas.filter((u) => !u.deleted_at).length, 1);
    assert.ok(todas.find((u) => u.id === primeira.id).deleted_at, 'a antiga ficou lápide');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM houses').first()).n, 0, 'a casa foi com ela');
  });
});

describe('as páginas de erro da porta', () => {
  /* Quem abre a porta é uma pessoa num browser. A página veste-se como as
     outras páginas públicas do worker: a marca da app, as letras da casa, o
     tema de quem lê — e nada de emojis a fazer de ícone. */
  test('levam a marca, um ícone de traço e a folha à parte, e ficam fora dos motores de busca', async () => {
    const r = await abrir(ambienteDoTeste({ ENV_NAME: undefined }), false);
    const html = await r.text();
    assert.match(html, /<html lang="pt-PT"><head>/);
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/, 'uma porta de testes não se indexa');
    assert.match(html, /<span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">(?:<path d="[^"]+"\/>){3}<\/svg><\/span><span class="nome">Rendorium<\/span>/, 'a marca da app');
    assert.match(html, /<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="[^"]+"\/><\/svg>/, 'o ícone é um traço');
    assert.ok(!/\p{Extended_Pictographic}/u.test(html), 'e não um emoji');
    assert.match(html, /<link rel="stylesheet" href="\/paginas\/teste\.css">/);
  });

  test('a folha traz as letras, os dois temas e a altura que acompanha o ecrã', () => {
    assert.match(CSS_TESTE, /@font-face\{font-family:'Geist';src:url\(\/fonts\/geist\.woff2\)/);
    assert.match(CSS_TESTE, /@font-face\{font-family:'Bricolage Grotesque';src:url\(\/fonts\/bricolage-grotesque\.woff2\)/);
    assert.match(CSS_TESTE, /:root\{[^}]*--bg:#F2F3F6;/, 'o fundo claro da app');
    assert.match(CSS_TESTE, /@media\(prefers-color-scheme:dark\)\{:root\{[^}]*--bg:#0B111E;/, 'e o escuro');
    assert.match(CSS_TESTE, /min-height:100vh;min-height:100dvh/, 'a altura em vh com o par em dvh');
  });

  /* O quadrado do ícone diz o peso: cinzento quando a porta não existe,
     âmbar quando é a ligação que está mal, vermelho quando o ambiente falha. */
  test('o quadrado do ícone diz o peso do erro', async () => {
    const icone = async (r) => /<div class="(icone[^"]*)">/.exec(await r.text())[1];
    assert.equal(await icone(await abrir(ambienteDoTeste({ ENV_NAME: undefined }), false)), 'icone', 'produção: 404, sem alarme');
    const ma = await abrir(ambienteDoTeste(), false, mexerNoCodigo);
    assert.equal(ma.status, 403, 'controlo: o código mexido');
    assert.equal(await icone(ma), 'icone aviso', 'a ligação está mal: âmbar');
    const semChave = ambienteDoTeste({ DISCORD_BOT_TOKEN: undefined });
    const r = await rotaTeste({ env: semChave, url: new URL('https://dev.x.pt/t/entrar'), request: new Request('https://dev.x.pt/t/entrar') });
    assert.equal(r.status, 503, 'controlo: o ambiente sem chave');
    assert.equal(await icone(r), 'icone perigo', 'o ambiente falha: vermelho');
  });
});

describe('a opção manter: conta extra sem lavar', () => {
  test('duas contas vivas ao mesmo tempo — e mexer no m rebenta a assinatura', async () => {
    const env = ambienteDoTeste();
    await abrir(env, false);
    const r2 = await abrir(env, false, null, true);
    assert.equal(r2.status, 302);
    const vivas = (await contas(env)).filter((u) => !u.deleted_at);
    assert.equal(vivas.length, 2, 'a primeira sobreviveu à extra');
    assert.equal((await decifrarLigacao(env, new URL(await ligacaoTeste(env, 'https://dev.x.pt', false, true)).searchParams.get('c'))).manter, '1',
      'na ligação cifrada o manter vai dentro do código');

    // no formato assinado: promover um link "lavar" a "manter" sem assinar de novo é 403
    const lig = (await ligacaoAssinada(env, 'https://dev.x.pt')).replace('&m=0&', '&m=1&');
    const mau = await rotaTeste({ env, url: new URL(lig), request: new Request(lig) });
    assert.equal(mau.status, 403, 'o manter está dentro do que se assina');
  });
});

describe('a TESTE_CHAVE partilhada manda sobre o token do bot', () => {
  test('dois ambientes com tokens diferentes mas a mesma chave entendem-se', async () => {
    const prod = ambienteDoTeste({ DISCORD_BOT_TOKEN: 'tok-prod', TESTE_CHAVE: 'chave-comum' });
    const dev = ambienteDoTeste({ DISCORD_BOT_TOKEN: 'tok-dev', TESTE_CHAVE: 'chave-comum' });
    const lig = await ligacaoTeste(prod, 'https://dev.x.pt', false, false, 'alice');
    const r = await rotaTeste({ env: dev, url: new URL(lig), request: new Request(lig) });
    assert.equal(r.status, 302, 'a ligação de um vale no outro');

    const semChave = ambienteDoTeste({ DISCORD_BOT_TOKEN: 'tok-dev' });
    const r2 = await rotaTeste({ env: semChave, url: new URL(lig), request: new Request(lig) });
    assert.equal(r2.status, 403, 'sem a chave comum, tokens diferentes não se entendem');
  });
});

describe('a assinatura antiga (só exp:dados) já não vale', () => {
  test('uma ligação assinada à moda antiga é recusada, com ou sem manter', async () => {
    const env = ambienteDoTeste();
    const exp = String(Date.now() + 300000);
    const sig = [...new Uint8Array(await crypto.subtle.sign('HMAC',
      await crypto.subtle.importKey('raw', new TextEncoder().encode('teste:' + env.DISCORD_BOT_TOKEN),
        { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']),
      new TextEncoder().encode(exp + ':0')))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const lig = 'https://dev.x.pt/t/entrar?exp=' + exp + '&dados=0&sig=' + sig;
    const r = await rotaTeste({ env, url: new URL(lig), request: new Request(lig) });
    assert.equal(r.status, 403, 'a ligação antiga já não entra');
    assert.equal((await contas(env)).length, 0, 'e não criou nada');

    // nem como "manter"
    const lig2 = 'https://dev.x.pt/t/entrar?exp=' + exp + '&dados=0&m=1&sig=' + sig;
    const r2 = await rotaTeste({ env, url: new URL(lig2), request: new Request(lig2) });
    assert.equal(r2.status, 403);
  });
});

// o que a ligação leva dentro do código cifrado (o parâmetro c)
// Recebe: env — o ambiente cuja chave decifra; lig — o URL da ligação. Devolve: promessa dos campos.
const dentroDe = (env, lig) => decifrarLigacao(env, new URL(lig).searchParams.get('c'));

describe('o email do dev viaja na ligação', () => {
  test('abrir a ligação grava o registo no KV; no formato assinado, mexer no email rebenta a assinatura', async () => {
    const env = ambienteDoTeste();
    await abrir(env, false, null, false, 'alice', false, 'Alice@Gmail.com');
    assert.equal(await env.SESSIONS.get('teste:email:alice'), 'alice@gmail.com', 'guardado, normalizado');

    const lig = (await ligacaoAssinada(env, 'https://dev.x.pt', { quem: 'alice', email: 'alice@gmail.com' }))
      .replace('alice%40gmail.com', 'ladrao%40mal.com');
    const mau = await rotaTeste({ env, url: new URL(lig), request: new Request(lig) });
    assert.equal(mau.status, 403, 'o destino do correio não se troca sem assinar');
  });
});

describe('o nome do dev no Discord viaja na ligação', () => {
  test('abrir a ligação grava o nome no KV; no formato assinado, mexer no nome rebenta a assinatura; sem dono não vai', async () => {
    const env = ambienteDoTeste();
    const lig = await ligacaoTeste(env, 'https://dev.x.pt', false, false, 'alice', false, '', '  Alice\u0007 Abreu ');
    assert.equal((await dentroDe(env, lig)).nome, 'Alice Abreu', 'limpo dos caracteres de controlo e aparado');
    const r = await rotaTeste({ env, url: new URL(lig), request: new Request(lig) });
    assert.equal(r.status, 302);
    assert.equal(await env.SESSIONS.get('teste:nome:alice'), 'Alice Abreu');

    const assinada = await ligacaoAssinada(env, 'https://dev.x.pt', { quem: 'alice', nome: 'Alice' });
    const trocada = assinada.replace('n=Alice', 'n=Outra');
    assert.equal((await rotaTeste({ env, url: new URL(trocada), request: new Request(trocada) })).status, 403,
      'o nome não se troca sem assinar');

    const semDono = await ligacaoTeste(env, 'https://dev.x.pt', false, false, '', false, '', 'Alice');
    assert.equal((await dentroDe(env, semDono)).nome, '', 'sem dono o nome não serve para nada e não vai');
  });

  test('uma ligação sem nome entra, e não grava nome nenhum', async () => {
    const env = ambienteDoTeste();
    const lig = await ligacaoTeste(env, 'https://dev.x.pt', false, false, 'bruno', false, 'bruno@rendorium.test');
    assert.equal((await dentroDe(env, lig)).nome, '');
    const r = await rotaTeste({ env, url: new URL(lig), request: new Request(lig) });
    assert.equal(r.status, 302);
    assert.equal(await env.SESSIONS.get('teste:nome:bruno'), null, 'sem nome, nada no KV');
  });

  test('uma ligação assinada sem nome (a de um /test que ainda não o sabia pôr) continua a valer', async () => {
    const env = ambienteDoTeste();
    const lig = await ligacaoAssinada(env, 'https://dev.x.pt', { quem: 'bruno' });
    assert.equal((await rotaTeste({ env, url: new URL(lig), request: new Request(lig) })).status, 302);
  });
});

describe('cada dev tem as suas contas', () => {
  test('o dono fica gravado, e a lavagem de um não toca nas do outro', async () => {
    const env = ambienteDoTeste();
    await abrir(env, false, null, false, 'alice');
    await abrir(env, false, null, true, 'bob');   // manter: junta-se
    let vivas = (await contas(env)).filter((u) => !u.deleted_at);
    assert.equal(vivas.length, 2);

    // alice limpa: a dela vai-se, a do bob fica
    await abrir(env, false, null, false, 'alice', true);
    vivas = (await contas(env)).filter((u) => !u.deleted_at);
    assert.equal(vivas.length, 2, 'a nova da alice e a do bob');
    const donos = await env.DB.prepare('SELECT test_owner FROM users WHERE deleted_at IS NULL ORDER BY test_owner').all();
    assert.deepEqual(donos.results.map((x) => x.test_owner), ['alice', 'bob']);
  });

  test('uma conta órfã é adotada pela primeira ligação com dono — não se cria outra ao lado', async () => {
    const env = ambienteDoTeste();
    // ligação à moda antiga (sem dono): nasce órfã, com uma casa
    await abrir(env, false);
    const orfa = (await contas(env)).find((u) => !u.deleted_at);
    await env.DB.prepare("INSERT INTO houses (id, owner_id, data, updated_at) VALUES ('H3', ?, '{}', 1)")
      .bind(orfa.id).run();

    const r = await abrir(env, false, null, false, 'alice');
    assert.equal(r.status, 302);
    const vivas = (await contas(env)).filter((u) => !u.deleted_at);
    assert.equal(vivas.length, 1, 'adotou em vez de criar');
    assert.equal(vivas[0].id, orfa.id);
    const dona = await env.DB.prepare('SELECT test_owner FROM users WHERE id = ?').bind(orfa.id).first();
    assert.equal(dona.test_owner, 'alice', 'a órfã passou a ter dono');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM houses').first()).n, 1, 'com os dados que lá estavam');
  });

  test('o seletor: lista só as do próprio, troca dentro delas, e cria extra', async () => {
    const env = ambienteDoTeste();
    const tAlice = tokenDe(await abrir(env, false, null, false, 'alice'));
    const tBob = tokenDe(await abrir(env, false, null, true, 'bob'));
    const chama = (token, path, metodo, corpo) => handleApi(new Request('https://dev.x.pt' + path, {
      method: metodo || 'GET',
      headers: Object.assign({ Authorization: 'Bearer ' + token },
        corpo ? { 'Content-Type': 'application/json' } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined,
    }), env, { waitUntil() {} });

    const lista = await (await chama(tAlice, '/api/teste/contas')).json();
    assert.equal(lista.contas.length, 1, 'a alice só vê a dela');
    assert.equal(lista.contas[0].atual, true);

    const deBob = (await (await chama(tBob, '/api/teste/contas')).json()).contas[0].id;
    const roubo = await chama(tAlice, '/api/teste/trocar', 'POST', { para: deBob });
    assert.equal(roubo.status, 404, 'a conta do bob não é trocável pela alice');

    const nova = await (await chama(tAlice, '/api/teste/nova', 'POST', {})).json();
    assert.ok(nova.token, 'a extra vem com sessão');
    assert.equal((await chama(tAlice, '/api/teste/contas')).status, 401, 'e a sessão que o browser trazia terminou');
    const lista2 = await (await chama(nova.token, '/api/teste/contas')).json();
    assert.equal(lista2.contas.length, 2, 'a alice passou a ter duas');

    const primeira = lista2.contas.find((x) => !x.atual).id;
    const troca = await (await chama(nova.token, '/api/teste/trocar', 'POST', { para: primeira })).json();
    assert.ok(troca.token);
    assert.equal((await chama(nova.token, '/api/me')).status, 401, 'trocar também termina a de antes');
    const eu = await (await chama(troca.token, '/api/me')).json();
    assert.equal(eu.id, primeira, 'o token da troca entra mesmo na outra conta');
  });

  test('o browser fica com uma sessão só: a ligação termina a do cookie, e as de outros aparelhos ficam', async () => {
    const env = ambienteDoTeste();
    const noTelemovel = tokenDe(await abrir(env, false, null, false, 'alice'));
    const noComputador = tokenDe(await abrir(env, false, null, false, 'alice'));
    // a ligação seguinte, aberta no telemóvel: o browser traz o cookie dele
    const lig = await ligacaoTeste(env, 'https://dev.x.pt', false, false, 'alice');
    const r = await rotaTeste({ env, url: new URL(lig), request: new Request(lig, { headers: { Cookie: 'gi_session=' + noTelemovel } }) });
    assert.equal(r.status, 302);
    assert.equal(await env.SESSIONS.get('sess:' + noTelemovel), null, 'a sessão que o telemóvel tinha terminou');
    assert.ok(await env.SESSIONS.get('sess:' + tokenDe(r)), 'a nova está lá');
    assert.ok(await env.SESSIONS.get('sess:' + noComputador), 'a do computador fica');
  });

  test('a pré-visualização de uma ligação (o Discord, o WhatsApp…) não entra, não cria e não limpa', async () => {
    const env = ambienteDoTeste();
    tokenDe(await abrir(env, false, null, false, 'alice'));
    for (const ua of ['Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)', 'WhatsApp/2.23.20.0 A', 'Slackbot-LinkExpanding 1.0']) {
      const lig = await ligacaoTeste(env, 'https://dev.x.pt', true, true, 'alice', true);
      const r = await rotaTeste({ env, url: new URL(lig), request: new Request(lig, { headers: { 'User-Agent': ua } }) });
      assert.equal(r.status, 200, ua);
      assert.equal(r.headers.get('Set-Cookie'), null, 'sem sessão: ' + ua);
    }
    const vivas = (await contas(env)).filter((u) => !u.deleted_at);
    assert.equal(vivas.length, 1, 'nem criou nem limpou');
    const sessoes = (await env.SESSIONS.list({ prefix: 'sess:' })).keys.length;
    assert.equal(sessoes, 1, 'só a sessão do browser');
  });

  test('em produção o seletor nem existe; e uma conta normal não lhe toca', async () => {
    const env = ambienteDoTeste();
    const t = tokenDe(await abrir(env, false, null, false, 'alice'));
    const semEnv = Object.assign({}, env, { ENV_NAME: undefined });
    const r = await handleApi(new Request('https://x.pt/api/teste/contas', {
      headers: { Authorization: 'Bearer ' + t },
    }), semEnv, { waitUntil() {} });
    assert.equal(r.status, 404);

    const pw = await hashPassword('Descartavel1!');
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at)
       VALUES ('N9', 'gente@x.pt', 'Gente', ?, ?, 1, ?, 1)`
    ).bind(pw.hash, pw.salt, TERMS_VERSION).run();
    const tNormal = await createSession(env, 'N9', 0);
    const r2 = await handleApi(new Request('https://dev.x.pt/api/teste/contas', {
      headers: { Authorization: 'Bearer ' + tNormal },
    }), env, { waitUntil() {} });
    assert.equal(r2.status, 403, 'uma conta a sério não mexe no seletor');
  });
});

describe('apagar uma conta de teste entrega logo a próxima', () => {
  const apagar = (env, token) => handleApi(new Request('https://dev.x.pt/api/me', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ confirm: 'APAGAR' }),
  }), env, { waitUntil() {} });

  test('com irmã, troca para ela; sem nenhuma, cria e entra — sem pedir palavra-passe', async () => {
    const env = ambienteDoTeste();
    tokenDe(await abrir(env, false, null, false, 'alice'));   // a principal: só tem de entrar
    const a1 = (await contas(env)).find((u) => !u.deleted_at);
    const tB = tokenDe(await abrir(env, false, null, true, 'alice'));   // extra

    // apagar a extra: aterra na irmã (a primeira), sem password nenhuma
    const r1 = await (await apagar(env, tB)).json();
    assert.ok(r1.proxima, 'veio a próxima');
    assert.equal(r1.proxima.id, a1.id, 'a irmã mais recente do mesmo dono');
    assert.ok(r1.proxima.token);

    // apagar a última: cria-se uma nova na hora, do mesmo dono
    const r2 = await (await apagar(env, r1.proxima.token)).json();
    assert.ok(r2.proxima, 'mesmo sem irmãs há próxima');
    assert.notEqual(r2.proxima.id, a1.id);
    const nova = await env.DB.prepare('SELECT test_owner, pass_hash FROM users WHERE id = ?')
      .bind(r2.proxima.id).first();
    assert.equal(nova.test_owner, 'alice');
    assert.equal(nova.pass_hash, '', 'sem palavra-passe de todo');
    const eu = await (await handleApi(new Request('https://dev.x.pt/api/me', {
      headers: { Authorization: 'Bearer ' + r2.proxima.token },
    }), env, { waitUntil() {} })).json();
    assert.equal(eu.id, r2.proxima.id, 'o token da próxima entra mesmo');
  });

  test('apagar termina também a sessão do cookie, se o browser trouxer outra', async () => {
    const env = ambienteDoTeste();
    tokenDe(await abrir(env, false, null, false, 'alice'));
    const tB = tokenDe(await abrir(env, false, null, true, 'alice'));
    const doCookie = tokenDe(await abrir(env, false, null, true, 'alice'));
    const r = await (await handleApi(new Request('https://dev.x.pt/api/me', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tB, Cookie: 'gi_session=' + doCookie },
      body: JSON.stringify({ confirm: 'APAGAR' }),
    }), env, { waitUntil() {} })).json();
    assert.ok(r.proxima && r.proxima.token);
    assert.equal(await env.SESSIONS.get('sess:' + doCookie), null, 'a do cookie terminou');
    assert.ok(await env.SESSIONS.get('sess:' + r.proxima.token), 'e a próxima está lá');
  });

  test('uma conta normal continua a exigir a palavra-passe para se apagar', async () => {
    const env = ambienteDoTeste();
    const pw = await hashPassword('Descartavel1!');
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at)
       VALUES ('N7', 'gente@x.pt', 'G', ?, ?, 1, ?, 1)`
    ).bind(pw.hash, pw.salt, TERMS_VERSION).run();
    const t = await createSession(env, 'N7', 0);
    const r = await apagar(env, t);
    assert.equal(r.status, 401, 'sem palavra-passe não se apaga');
  });
});

describe('sair de uma conta de teste NÃO apaga nada', () => {
  const sair = (env, token) => handleApi(
    new Request('https://dev.x.pt/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
    }), env, { waitUntil() {} });

  test('logout fecha a sessão e a conta fica — a ligação do dia seguinte retoma-a', async () => {
    const env = ambienteDoTeste();
    const r = await abrir(env, false, null, false, 'alice');
    const token = tokenDe(r);
    const deTeste = (await contas(env)).find((u) => !u.deleted_at);
    await env.DB.prepare(
      "INSERT INTO houses (id, owner_id, data, updated_at) VALUES ('H2', ?, '{}', 1)"
    ).bind(deTeste.id).run();

    // a conta normal, de controlo
    const pw = await hashPassword('Descartavel1!');
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at)
       VALUES ('N1', 'pessoa@x.pt', 'Pessoa', ?, ?, 1, ?, 1)`
    ).bind(pw.hash, pw.salt, TERMS_VERSION).run();
    const tokenNormal = await createSession(env, 'N1', 0);

    const s1 = await sair(env, token);
    assert.equal(s1.status, 200);
    assert.equal(await env.SESSIONS.get('sess:' + token), null, 'a sessão morreu');
    const depois = await contas(env);
    assert.equal(depois.find((u) => u.id === deTeste.id).deleted_at, null, 'a conta fica');

    // no dia seguinte: retomada, com a casa lá dentro
    const volta = await abrir(env, false, null, false, 'alice');
    assert.equal(volta.headers.get('Location'), '/?entrou=1');
    const vivas = (await contas(env)).filter((u) => !u.deleted_at && u.email.includes('@teste.'));
    assert.equal(vivas.length, 1);
    assert.equal(vivas[0].id, deTeste.id, 'a mesma conta de ontem');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM houses').first()).n, 1, 'os dados intactos');

    const s2 = await sair(env, tokenNormal);
    assert.equal(s2.status, 200);
    const normal = (await contas(env)).find((u) => u.id === 'N1');
    assert.equal(normal.deleted_at, null, 'a conta normal saiu e continua cá');
    assert.equal(normal.email, 'pessoa@x.pt');
  });
});
