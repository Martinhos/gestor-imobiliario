// Um endereço só para cada página pública (KAN-253, a ronda de SEO do
// Martinho): na raiz, o www e o http reencaminham com um 301 para
// https://rendorium.com; uma página pública com a barra no fim reencaminha
// para a mesma sem ela; na raiz, um caminho que não existe dá a 404 própria
// (com noindex e o estado 404), e só os caminhos da app continuam a ir para
// app.rendorium.com; e a montra liga a todos os guias do registo.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { caminhoDaApp, enderecoUnico } from '../worker/src/lib/endereco-unico.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { ambiente } from './lib/api.js';

// os ficheiros estáticos, lidos de web/ como o env.ASSETS os serviria
const ASSETS = {
  fetch: async (req) => {
    const p = new URL(typeof req === 'string' ? req : req.url).pathname;
    try { return new Response(readFileSync('web' + p, 'utf8'), { status: 200 }); } catch { return new Response('', { status: 404 }); }
  },
};

/* Um pedido ao worker inteiro, em produção (sem ENV_NAME).
   Recebe: url — o endereço inteiro; metodo (opcional).
   Devolve: promessa da Response. */
async function pedirNaRaiz(url, metodo) {
  const fundo = [];
  const r = await worker.fetch(new Request(url, { method: metodo || 'GET', redirect: 'manual' }),
    ambiente({ ASSETS, ENV_NAME: undefined }), { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

/* O destino do 301 de enderecoUnico, ou null.
   Recebe: url (texto); metodo (opcional); naRaiz.
   Devolve: o Location, ou null. */
function destino(url, metodo, naRaiz) {
  const r = enderecoUnico(new URL(url), metodo || 'GET', naRaiz);
  if (!r) return null;
  assert.equal(r.status, 301, url);
  return r.headers.get('Location');
}

describe('o endereço único', () => {
  test('na raiz, o www e o http vão para https://rendorium.com, com o caminho e a consulta', () => {
    assert.equal(destino('https://www.rendorium.com/', 'GET', true), 'https://rendorium.com/');
    assert.equal(destino('https://www.rendorium.com/guias/imi-e-aimi?x=1', 'GET', true), 'https://rendorium.com/guias/imi-e-aimi?x=1');
    assert.equal(destino('http://rendorium.com/', 'GET', true), 'https://rendorium.com/');
    assert.equal(destino('http://rendorium.com/termos', 'HEAD', true), 'https://rendorium.com/termos');
    assert.equal(destino('http://www.rendorium.com/guias/', 'GET', true), 'https://rendorium.com/guias', 'um salto só');
    assert.equal(destino('https://rendorium.com/', 'GET', true), null, 'o endereço único fica');
    assert.equal(destino('https://rendorium.com/guias/imi-e-aimi', 'GET', true), null);
  });

  test('a barra no fim de uma página pública sai, em qualquer host; o resto não se toca', () => {
    assert.equal(destino('https://rendorium.com/guias/', 'GET', true), 'https://rendorium.com/guias');
    assert.equal(destino('https://rendorium.com/guias/imi-e-aimi/?a=b', 'GET', true), 'https://rendorium.com/guias/imi-e-aimi?a=b');
    assert.equal(destino('https://dev.rendorium.com/termos/', 'GET', false), 'https://dev.rendorium.com/termos');
    assert.equal(destino('http://localhost:8788/guias/', 'GET', false), 'http://localhost:8788/guias', 'fora da raiz o http fica');
    assert.equal(destino('http://localhost:8788/', 'GET', false), null);
    assert.equal(destino('https://app.rendorium.com/api/me/', 'GET', false), null, 'a API não é uma página pública');
    assert.equal(destino('https://dev.rendorium.com/equipa/', 'GET', false), null, 'nem o back office');
    assert.equal(destino('https://rendorium.com/guias/a/b/', 'GET', true), null, 'só um nível de guia');
  });

  test('só nos GET e nos HEAD: o rasto e o consentimento (POST) seguem como estavam', () => {
    assert.equal(destino('https://www.rendorium.com/consentimento', 'POST', true), null);
    assert.equal(destino('http://rendorium.com/guias/', 'POST', true), null);
  });

  test('os caminhos da app', () => {
    for (const p of ['/api/me', '/api/x/y', '/equipa', '/equipa/docs', '/t/entrar', '/manifest.webmanifest']) assert.ok(caminhoDaApp(p), p);
    for (const p of ['/', '/naoexiste', '/apix', '/equipamento', '/t/entrar/x', '/guias', '']) assert.ok(!caminhoDaApp(p), p);
  });
});

describe('a raiz pelo worker inteiro', () => {
  test('o www e o http reencaminham com um 301; o robots.txt de cada host continua a responder', async () => {
    const w = await pedirNaRaiz('https://www.rendorium.com/guias/');
    assert.equal(w.status, 301);
    assert.equal(w.headers.get('Location'), 'https://rendorium.com/guias');
    const h = await pedirNaRaiz('http://rendorium.com/');
    assert.equal(h.status, 301);
    assert.equal(h.headers.get('Location'), 'https://rendorium.com/');
    assert.equal((await pedirNaRaiz('https://www.rendorium.com/robots.txt')).status, 200);
    assert.equal((await pedirNaRaiz('https://rendorium.com/')).status, 200, 'a montra');
  });

  test('um caminho que não existe dá a 404 própria, com noindex; um caminho da app continua a ir para ela', async () => {
    const r = await pedirNaRaiz('https://rendorium.com/naoexiste-xyz?a=1');
    assert.equal(r.status, 404);
    assert.match(r.headers.get('Content-Type'), /^text\/html/);
    const t = await r.text();
    assert.match(t, /<h1>Esta página não existe<\/h1>/);
    assert.match(t, /<meta name="robots" content="noindex,follow">/);
    assert.match(t, /<a class="btn" href="\/">Ir para o início<\/a>/);
    assert.match(t, /href="\/guias"/);
    assert.match(r.headers.get('Content-Security-Policy'), /default-src/);
    for (const p of ['/api/me', '/equipa', '/t/entrar', '/manifest.webmanifest']) {
      const a = await pedirNaRaiz('https://rendorium.com' + p + '?q=1');
      assert.equal(a.status, 302, p);
      assert.equal(a.headers.get('Location'), 'https://app.rendorium.com' + p + '?q=1', p);
    }
  });

  test('um guia que não existe também dá a 404 própria', async () => {
    const r = await pedirNaRaiz('https://rendorium.com/guias/nao-existe');
    assert.equal(r.status, 404);
    assert.match(await r.text(), /Esta página não existe/);
  });

  test('a montra liga a todos os guias do registo', async () => {
    const t = await (await pedirNaRaiz('https://rendorium.com/')).text();
    for (const g of GUIAS) assert.ok(t.includes('href="/guias/' + g.slug + '"'), g.slug);
    assert.match(t, /<nav class="guias-mais" aria-labelledby="t-guias-mais">/);
  });
});
