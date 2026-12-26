// O passe do aparelho no dev (KAN-189): a ligação do /test deixa, além da
// sessão, um cookie de 30 dias (gi_passe_dev, HttpOnly, Secure, SameSite=Lax)
// que abre a porta do dev a esse aparelho com a sessão de uma conta de teste,
// com a de uma conta normal ou sem sessão nenhuma, e que o «Sair» não apaga.
// Um passe falso, de outra chave, mal formado ou expirado não abre nada, nem
// vindo noutro sítio que não o cookie. Só nasce no dev com a porta fechada:
// o percurso, o dev aberto e a produção ficam como estavam. E a página do
// browser da entrada com o Google (a queda da escolha nativa) passa a porta
// sem sessão, sem abrir mais nada.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHmac } from 'node:crypto';

import worker from '../worker/src/index.js';
import { ligacaoTeste, passaNaPorta, passeNovo, passeValido, passeDoPedido, passeCookie, PASSE_VALIDADE, PASSE_COOKIE } from '../worker/src/teste.js';
import { ambiente, conta } from './lib/api.js';
import { mexerNoCodigo, ligacaoExpirada } from './lib/ligacao-teste.js';

const RAIZ = new URL('../', import.meta.url);
const ORIGEM = 'https://dev.rendorium.com';
const CHAVE = 'chave-das-ligacoes';

/* Os assets fingidos: servem web/, com «/» a dar o index.html e o caminho
   sem extensão a dar o .html (como o tratamento de HTML dos assets).
   Devolve: {fetch}. */
function assetsFalsos() {
  const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
  return {
    fetch: async (request) => {
      let rel = new URL(request.url).pathname;
      if (rel === '/') rel = '/index.html';
      if (!/\.[a-z0-9]+$/.test(rel) && existsSync(new URL('web' + rel + '.html', RAIZ))) rel += '.html';
      const ficheiro = new URL('web' + rel, RAIZ);
      if (!existsSync(ficheiro) || statSync(ficheiro).isDirectory()) return new Response('não há', { status: 404 });
      return new Response(readFileSync(ficheiro), { status: 200, headers: { 'Content-Type': tipos[rel.slice(rel.lastIndexOf('.'))] || 'application/octet-stream' } });
    },
  };
}

/* O ambiente do dev publicado (a porta fechada), com o que se troca por cima.
   Recebe: extra (opcional).
   Devolve: o env. */
const dev = (extra) => ambiente(Object.assign(
  { ENV_NAME: 'dev', PORTA_DEV: 'fechada', TESTE_CHAVE: CHAVE, GOOGLE_CLIENT_ID: 'cid', ASSETS: assetsFalsos() }, extra || {}));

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

/* Os Set-Cookie de uma resposta, um por linha.
   Recebe: r — a Response.
   Devolve: a lista. */
const cookiesDe = (r) => (typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [r.headers.get('Set-Cookie') || '']).filter(Boolean);

/* Abre a ligação do /test pelo worker e fica com os cookies que ela deixa.
   Recebe: env.
   Devolve: a promessa de {resposta, cookies, sessao, passe}. */
async function entrarPeloTeste(env) {
  const lig = new URL(await ligacaoTeste(env, ORIGEM, false));
  const r = await pedirAoWorker(env, lig.pathname + lig.search);
  const cookies = cookiesDe(r);
  const valor = (nome) => { const c = cookies.find((x) => x.startsWith(nome + '=')); return c ? c.slice(nome.length + 1).split(';')[0] : null; };
  return { resposta: r, cookies, sessao: valor('gi_session'), passe: valor(PASSE_COOKIE) };
}

// Recebe: r — a Response. Devolve: a promessa de true quando é o 404 seco da porta.
const e404 = async (r) => r.status === 404 && (await r.text()) === 'Não encontrado';

describe('o passe nasce na ligação do /test', () => {
  test('no dev fechado, a ligação deixa a sessão e o passe: HttpOnly, Secure, SameSite=Lax, 30 dias, em todo o domínio', async () => {
    const env = dev();
    const { resposta, cookies, sessao, passe } = await entrarPeloTeste(env);
    assert.equal(resposta.status, 302);
    assert.equal(cookies.length, 2, 'dois cookies: ' + cookies.join(' | '));
    assert.match(sessao, /^[a-f0-9]{64}$/);
    assert.match(passe, /^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);
    const linha = cookies.find((c) => c.startsWith(PASSE_COOKIE + '='));
    assert.equal(linha, PASSE_COOKIE + '=' + passe + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000');
    assert.equal(PASSE_VALIDADE, 30 * 24 * 3600 * 1000);
    const exp = Number(passe.split('.')[0]);
    assert.ok(Math.abs(exp - Date.now() - PASSE_VALIDADE) < 5000, 'vale 30 dias a partir de agora');
    assert.doesNotMatch(resposta.headers.get('Location'), /passe|gi_passe/, 'nunca no endereço');
    assert.equal(await passeValido(CHAVE, passe), true);
  });

  test('cada ligação, um passe novo', async () => {
    const env = dev();
    const a = await entrarPeloTeste(env);
    const b = await entrarPeloTeste(env);
    assert.notEqual(a.passe, b.passe);
  });

  test('uma ligação que não vale (sem assinatura, assinatura errada, expirada) não deixa passe nenhum', async () => {
    const env = dev();
    const errada = new URL(mexerNoCodigo(await ligacaoTeste(env, ORIGEM, false)));
    const velha = new URL(await ligacaoExpirada(env, ORIGEM, false));
    for (const u of ['/t/entrar', errada.pathname + errada.search, velha.pathname + velha.search]) {
      const r = await pedirAoWorker(env, u);
      assert.notEqual(r.status, 302, u);
      assert.deepEqual(cookiesDe(r), [], u + ': sem cookies');
    }
  });

  test('fora do dev fechado, a ligação não deixa passe: o percurso, o dev aberto, outro ENV_NAME', async () => {
    for (const extra of [{ ENV_NAME: 'percurso' }, { PORTA_DEV: undefined }, { PORTA_DEV: 'aberta' }, { ENV_NAME: 'teste' }]) {
      const env = dev(extra);
      const { resposta, cookies, passe } = await entrarPeloTeste(env);
      assert.equal(resposta.status, 302, JSON.stringify(extra));
      assert.equal(passe, null, JSON.stringify(extra) + ': sem passe');
      assert.equal(cookies.length, 1, 'só a sessão');
    }
  });

  test('na produção (sem ENV_NAME) a ligação é 404 e não deixa nada', async () => {
    const env = dev({ ENV_NAME: undefined });
    const lig = new URL(await ligacaoTeste(env, ORIGEM, false));
    const r = await pedirAoWorker(env, lig.pathname + lig.search);
    assert.equal(r.status, 404);
    assert.deepEqual(cookiesDe(r), []);
  });
});

describe('o passe abre a porta', () => {
  test('só com o passe (sem sessão): a página, os ficheiros e a entrada da app abrem; a API responde com o 401 dela', async () => {
    const env = dev();
    const { passe } = await entrarPeloTeste(env);
    const h = { Cookie: PASSE_COOKIE + '=' + passe };
    const pagina = await pedirAoWorker(env, '/', { headers: h });
    assert.equal(pagina.status, 200);
    assert.match(await pagina.text(), /Rendorium DEV/);
    for (const c of ['/cloud/nucleo.js', '/cloud/entrada.js', '/sw.js', '/manifest.webmanifest']) {
      assert.equal((await pedirAoWorker(env, c, { headers: h })).status, 200, c);
    }
    assert.equal((await pedirAoWorker(env, '/api/me', { headers: h })).status, 401, 'sem sessão, a API diz que não, sem o 404 da porta');
    const reg = await pedirAoWorker(env, '/api/auth/register', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: '{}' });
    assert.notEqual(reg.status, 404, 'o criar conta existe para este aparelho');
    const g = await pedirAoWorker(env, '/api/auth/google', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, h), body: '{}' });
    assert.equal(g.status, 400, 'e a entrada com o Google (sem token: o 400 dela)');
  });

  test('com o passe e a sessão de uma conta normal (a conta do Google no dev): a API abre', async () => {
    const env = dev();
    const { passe } = await entrarPeloTeste(env);
    const maria = await conta(env, 'Maria Costa');
    const h = { Cookie: 'gi_session=' + maria.token + '; ' + PASSE_COOKIE + '=' + passe };
    const eu = await pedirAoWorker(env, '/api/me', { headers: h });
    assert.equal(eu.status, 200);
    assert.equal((await eu.json()).id, maria.id);
    assert.ok(await e404(await pedirAoWorker(env, '/api/me', { headers: { Cookie: 'gi_session=' + maria.token } })), 'a mesma conta sem o passe: 404');
  });

  test('depois de «Sair», o passe fica e continua a abrir; a sessão sai', async () => {
    const env = dev();
    const { sessao, passe } = await entrarPeloTeste(env);
    const ambos = { Cookie: 'gi_session=' + sessao + '; ' + PASSE_COOKIE + '=' + passe };
    const sair = await pedirAoWorker(env, '/api/auth/logout', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', Origin: ORIGEM }, ambos), body: '{}' });
    assert.equal(sair.status, 200);
    const apagados = cookiesDe(sair);
    assert.ok(apagados.some((c) => /^gi_session=;.*Max-Age=0/.test(c)), 'apaga a sessão');
    assert.ok(!apagados.some((c) => c.startsWith(PASSE_COOKIE)), 'e não toca no passe');
    // o browser fica só com o passe
    const h = { Cookie: PASSE_COOKIE + '=' + passe };
    assert.equal((await pedirAoWorker(env, '/', { headers: h })).status, 200, 'o ecrã de entrada abre');
    assert.equal((await pedirAoWorker(env, '/cloud/entrada.js', { headers: h })).status, 200);
    assert.equal((await pedirAoWorker(env, '/api/me', { headers: ambos })).status, 401, 'a sessão de antes já não vale');
  });

  test('a porta confere o passe sem ler o KV', async () => {
    const env = dev();
    const { passe } = await entrarPeloTeste(env);
    const get = env.SESSIONS.get.bind(env.SESSIONS);
    let leituras = 0;
    env.SESSIONS.get = (k) => { leituras++; return get(k); };
    for (const c of ['/', '/estilos.css', '/cloud/nucleo.js', '/app/dados.js']) {
      assert.equal((await pedirAoWorker(env, c, { headers: { Cookie: PASSE_COOKIE + '=' + passe } })).status, 200, c);
    }
    assert.equal(leituras, 0);
  });
});

describe('um passe que não vale não abre nada', () => {
  test('falso, de outra chave, mal formado, expirado, com a validade mexida: o 404 seco', async () => {
    const env = dev();
    const { passe } = await entrarPeloTeste(env);
    const [exp, acaso, sig] = passe.split('.');
    const outraChave = await passeNovo('outra-chave');
    const expirado = await passeNovo(CHAVE, Date.now() - PASSE_VALIDADE - 1000);
    const falsos = [
      exp + '.' + acaso + '.' + 'f'.repeat(64),                    // assinatura inventada
      outraChave,                                                  // assinado com outra chave
      expirado,                                                    // passou dos 30 dias
      String(Number(exp) + 86400000) + '.' + acaso + '.' + sig,    // a validade esticada
      exp + '.' + 'a'.repeat(32) + '.' + sig,                      // o acaso trocado
      passe.toUpperCase(), passe + 'x', 'x' + passe, '', 'sim', exp + '.' + sig,
    ];
    for (const f of falsos) {
      assert.ok(await e404(await pedirAoWorker(env, '/', { headers: { Cookie: PASSE_COOKIE + '=' + f } })), 'não abre: ' + f.slice(0, 30));
      assert.equal(await passeValido(CHAVE, f), false, f.slice(0, 30));
    }
    assert.equal(await passeValido(CHAVE, expirado, Date.now() - PASSE_VALIDADE - 2000), true, 'o expirado era bom no seu tempo');
  });

  test('o passe só conta no cookie: no endereço, no Bearer ou noutro cookie não abre', async () => {
    const env = dev();
    const { passe } = await entrarPeloTeste(env);
    assert.ok(await e404(await pedirAoWorker(env, '/?' + PASSE_COOKIE + '=' + passe)));
    assert.ok(await e404(await pedirAoWorker(env, '/', { headers: { Authorization: 'Bearer ' + passe } })));
    assert.ok(await e404(await pedirAoWorker(env, '/', { headers: { Cookie: 'x' + PASSE_COOKIE + '=' + passe } })));
    assert.ok(await e404(await pedirAoWorker(env, '/', { headers: { 'X-Passe': passe } })));
  });

  test('rodar a TESTE_CHAVE tira o passe a todos os aparelhos', async () => {
    const env = dev();
    const { passe } = await entrarPeloTeste(env);
    env.TESTE_CHAVE = 'chave-nova';
    assert.ok(await e404(await pedirAoWorker(env, '/', { headers: { Cookie: PASSE_COOKIE + '=' + passe } })));
  });

  test('sem segredo nenhum, nenhum passe vale nem nasce', async () => {
    assert.equal(await passeNovo(''), null);
    assert.equal(await passeValido('', await passeNovo(CHAVE)), false);
  });
});

describe('fora do dev fechado, o passe não muda nada', () => {
  test('o percurso e a produção abrem como sempre; o dev aberto também', async () => {
    for (const extra of [{ ENV_NAME: 'percurso' }, { ENV_NAME: undefined }, { PORTA_DEV: undefined }]) {
      const env = dev(extra);
      assert.equal((await pedirAoWorker(env, '/')).status, 200, JSON.stringify(extra));
      assert.equal((await pedirAoWorker(env, '/', { headers: { Cookie: PASSE_COOKIE + '=lixo' } })).status, 200);
    }
  });

  test('a regra sozinha: o passe só pesa no dev fechado', () => {
    const p = (o) => passaNaPorta(Object.assign({ caminho: '/', metodo: 'GET', envName: 'dev', porta: 'fechada', sessaoDeTeste: false, passe: false }, o));
    assert.equal(p({}), false);
    assert.equal(p({ passe: true }), true);
    assert.equal(p({ passe: true, caminho: '/api/me', metodo: 'DELETE' }), true);
    assert.equal(p({ envName: 'percurso' }), true);
    assert.equal(p({ envName: undefined }), true);
  });
});

describe('as peças do passe', () => {
  test('o cookie do pedido: só o gi_passe_dev, só com a forma certa', async () => {
    const bom = await passeNovo(CHAVE);
    const req = (cookie) => new Request(ORIGEM + '/', { headers: cookie ? { Cookie: cookie } : {} });
    assert.equal(passeDoPedido(req('gi_session=' + 'a'.repeat(64) + '; gi_passe_dev=' + bom)), bom);
    assert.equal(passeDoPedido(req('gi_passe_dev=' + bom + '; outro=1')), bom);
    assert.equal(passeDoPedido(req('gi_passe_dev=nao')), null);
    assert.equal(passeDoPedido(req('')), null);
    assert.equal(passeCookie(bom), 'gi_passe_dev=' + bom + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000');
  });

  test('a chave do passe é só dele: uma assinatura feita com o mesmo segredo noutra derivação não serve', async () => {
    const exp = String(Date.now() + PASSE_VALIDADE);
    const acaso = 'b'.repeat(32);
    // o mesmo texto que o passe assina, com o segredo sozinho e com a derivação que as ligações tinham
    for (const rotulo of ['', 'teste:']) {
      const sig = createHmac('sha256', rotulo + CHAVE).update(exp + '.' + acaso).digest('hex');
      assert.equal(await passeValido(CHAVE, exp + '.' + acaso + '.' + sig), false, 'derivação «' + rotulo + '»');
    }
  });
});

describe('a página do browser da entrada com o Google passa a porta sem sessão', () => {
  test('a página, o script dela, os estilos e a configuração abrem; o gravar chega à rota; a troca e a app não', async () => {
    const env = dev();
    const pagina = await pedirAoWorker(env, '/entrar/google?desafio=' + 'Q'.repeat(43));
    assert.equal(pagina.status, 200);
    assert.match(await pagina.text(), /Entrar na app com o Google/);
    assert.equal((await pedirAoWorker(env, '/entrar/google.js')).status, 200);
    assert.equal((await pedirAoWorker(env, '/estilos.css')).status, 200);
    const cfg = await pedirAoWorker(env, '/api/auth/config');
    assert.equal(cfg.status, 200);
    assert.equal((await cfg.json()).google, 'cid');
    const json = { 'Content-Type': 'application/json' };
    const gravar = await pedirAoWorker(env, '/api/auth/google/app', { method: 'POST', headers: json, body: JSON.stringify({ credential: 'a.b.c', desafio: 'curto' }) });
    assert.equal(gravar.status, 400, 'o 400 da rota (desafio mal formado), não o 404 da porta');
    for (const [m, c] of [['POST', '/api/auth/google/app/trocar'], ['POST', '/api/auth/google'], ['GET', '/'], ['GET', '/cloud/entrada.js'], ['GET', '/entrar/google.html']]) {
      assert.ok(await e404(await pedirAoWorker(env, c, { method: m, headers: json, body: m === 'POST' ? '{}' : undefined })), m + ' ' + c);
    }
  });
});
