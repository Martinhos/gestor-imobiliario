// O back office instala-se à parte da app, como «Rendorium Equipa» (KAN-512):
// um manifest próprio e ícones próprios, servidos no host da equipa e sem
// sessão (quem ainda não entrou instala a partir da página de entrada), com o
// DEV no nome e nos ícones fora de produção. O host da app não os serve (manda
// o /equipa/ para o host da equipa), todas as páginas do back office apontam
// para eles, e os ícones são PNG do tamanho que o manifest diz. Corre o worker
// inteiro (index.js) com os dois hosts de cada ambiente.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { paginaEquipa, paginaEntrada } from '../worker/src/equipa-vista.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { GUIAO_DO_TRABALHADOR } from '../worker/src/equipa-instalavel.js';
import { ambiente } from './lib/api.js';
import { MASTER } from './lib/equipa.js';

const EQUIPA = 'https://equipa.rendorium.com';
const EQUIPA_DEV = 'https://equipa-dev.rendorium.com';
const MANIFEST = '/equipa/manifest.webmanifest';
// Os assets de faz-de-conta: nada de web/ responde.
const ASSETS = { fetch: async () => new Response('não há', { status: 404 }) };

/* Os dois ambientes, cada um com o host da equipa do wrangler.toml.
   Devolve: o env. */
const producao = () => ambiente({ ENV_NAME: undefined, EQUIPA_HOST: 'equipa.rendorium.com', ASSETS });
const dev = () => ambiente({ ENV_NAME: 'dev', EQUIPA_HOST: 'equipa-dev.rendorium.com', ASSETS });
const AMBIENTES = [
  { nome: 'produção', env: producao, equipa: EQUIPA, app: 'https://app.rendorium.com', titulo: 'Rendorium Equipa' },
  { nome: 'dev', env: dev, equipa: EQUIPA_DEV, app: 'https://dev.rendorium.com', titulo: 'Rendorium Equipa DEV' },
];

/* Um pedido ao worker inteiro, sem cookies, num endereço absoluto (o host conta).
   Recebe: env; url; metodo (opcional).
   Devolve: a promessa da Response. */
const pedirNoHost = (env, url, metodo) => worker.fetch(new Request(url, { method: metodo || 'GET', redirect: 'manual' }), env, { waitUntil() {} });

/* A largura e a altura de um PNG, lidas do IHDR.
   Recebe: b — os bytes (Uint8Array).
   Devolve: [largura, altura], ou null quando não é um PNG. */
function ladosDoPng(b) {
  const assinatura = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 24 || assinatura.some((x, i) => b[i] !== x)) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  return [v.getUint32(16), v.getUint32(20)];
}

/* O manifest de um ambiente, pedido ao host da equipa sem sessão.
   Recebe: a — um dos AMBIENTES.
   Devolve: a promessa de {r, m}: a resposta e o manifest lido. */
async function manifestDe(a) {
  const r = await pedirNoHost(a.env(), a.equipa + MANIFEST);
  return { r, m: r.status === 200 ? JSON.parse(await r.text()) : null };
}

describe('o manifest do back office', () => {
  for (const a of AMBIENTES) {
    test(a.nome + ': responde no host da equipa, sem sessão, com os campos para instalar à parte', async () => {
      const { r, m } = await manifestDe(a);
      assert.equal(r.status, 200, 'sem sessão também se serve');
      assert.match(r.headers.get('Content-Type') || '', /^application\/manifest\+json/);
      assert.equal(r.headers.get('X-Content-Type-Options'), 'nosniff', 'passa pelo harden');
      assert.equal(m.name, a.titulo);
      assert.equal(m.short_name, a.titulo);
      assert.equal(m.display, 'standalone');
      assert.equal(m.id, '/equipa');
      assert.equal(m.start_url, '/equipa');
      assert.equal(m.scope, '/equipa');
      // o /equipa (onde a entrada e o «Voltar» levam) e o /equipa/docs ficam dentro do alcance
      for (const c of ['/equipa', '/equipa/', '/equipa/docs']) assert.ok(c.startsWith(m.scope), c + ' dentro do alcance');
      assert.equal(m.theme_color, '#161A23', 'a grafite do back office, a do theme-color das páginas');
      assert.equal(m.background_color, '#161A23');
      assert.equal(m.serviceworker, undefined, 'o manifest não pede service worker: o dos avisos só se regista quando a pessoa os liga');
      const any = m.icons.filter((i) => i.purpose === 'any').map((i) => i.sizes);
      assert.ok(any.includes('192x192') && any.includes('512x512'), 'os dois tamanhos para instalar');
      assert.ok(m.icons.some((i) => i.purpose === 'maskable'), 'um maskable para o Android');
      for (const i of m.icons) {
        assert.equal(i.type, 'image/png');
        assert.match(i.src, /^\/equipa\/[a-z0-9-]+\.png$/, 'da mesma origem e debaixo do /equipa/');
      }
    });

    test(a.nome + ': cada ícone é um PNG do tamanho que o manifest diz, sem sessão', async () => {
      const { m } = await manifestDe(a);
      const icones = m.icons.map((i) => [i.src, Number(i.sizes.split('x')[0])]).concat([['/equipa/apple-touch-icon.png', 180]]);
      for (const [src, lado] of icones) {
        const r = await pedirNoHost(a.env(), a.equipa + src);
        assert.equal(r.status, 200, src);
        assert.equal(r.headers.get('Content-Type'), 'image/png', src);
        assert.deepEqual(ladosDoPng(new Uint8Array(await r.arrayBuffer())), [lado, lado], src + ' mede ' + lado);
        const h = await pedirNoHost(a.env(), a.equipa + src, 'HEAD');
        assert.equal(h.status, 200, src + ' com HEAD');
      }
      assert.equal((await pedirNoHost(a.env(), a.equipa + MANIFEST, 'POST')).status, 405, 'só GET e HEAD');
    });

    test(a.nome + ': o host da app não serve o manifest nem os ícones', async () => {
      const { m } = await manifestDe(a);
      for (const c of [MANIFEST, ...m.icons.map((i) => i.src), '/equipa/apple-touch-icon.png']) {
        const r = await pedirNoHost(a.env(), a.app + c);
        assert.equal(r.status, 302, c + ' vai para o host da equipa');
        assert.equal(r.headers.get('Location'), a.equipa + c);
        assert.equal((await pedirNoHost(a.env(), a.app + c, 'POST')).status, 404, c + ' noutro método');
      }
    });
  }

  test('os ícones do dev não são os de produção, e nenhum é o da app', async () => {
    const app = new Uint8Array(fs.readFileSync(new URL('../web/icon-192.png', import.meta.url)));
    const p = new Uint8Array(await (await pedirNoHost(producao(), EQUIPA + '/equipa/icone-192.png')).arrayBuffer());
    const d = new Uint8Array(await (await pedirNoHost(dev(), EQUIPA_DEV + '/equipa/icone-192.png')).arrayBuffer());
    assert.notDeepEqual(p, d, 'o de dev tem o DEV');
    assert.notDeepEqual(p, app, 'não é o ícone cobalto da app');
  });
});

describe('as páginas do back office apontam para o manifest', () => {
  // As que o pagina() escreve: a entrada sem sessão, a ferramenta, e as duas da ligação do Discord.
  const PAGINAS = [
    ['a entrada sem sessão', () => paginaEquipa(null)],
    ['a ferramenta (produção)', () => paginaEquipa(MASTER, { qa: '' })],
    ['a ferramenta (dev)', () => paginaEquipa(MASTER, { qa: 'dev', app: true, appUrl: 'https://dev.rendorium.com' })],
    ['a ligação boa', () => paginaEntrada('t'.repeat(64), { estado: 'boa', quem: MASTER })],
    ['a ligação gasta', () => paginaEntrada('t'.repeat(64), { estado: 'usada' })],
  ];
  for (const [nome, fazer] of PAGINAS) {
    test(nome, async () => {
      const html = await fazer().text();
      assert.match(html, /<link rel="manifest" href="\/equipa\/manifest\.webmanifest">/);
      assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="\/equipa\/apple-touch-icon\.png">/);
      assert.match(html, /<meta name="apple-mobile-web-app-title" content="Rendorium Equipa">/);
      assert.match(html, /<meta name="theme-color" content="#161A23">/);
    });
  }

  test('a Documentação, que escreve o seu próprio <head>, também', async () => {
    const { paginaDocs } = await import('../worker/src/docs-vista.js');
    const html = await paginaDocs().text();
    assert.match(html, /<link rel="manifest" href="\/equipa\/manifest\.webmanifest">/);
    assert.match(html, /<link rel="apple-touch-icon" sizes="180x180" href="\/equipa\/apple-touch-icon\.png">/);
  });

  test('no host da equipa, a página de quem ainda não entrou já leva o manifest', async () => {
    for (const a of AMBIENTES) {
      const r = await pedirNoHost(a.env(), a.equipa + '/equipa');
      assert.equal(r.status, 401, a.nome + ': o ecrã de entrada');
      assert.match(await r.text(), /<link rel="manifest" href="\/equipa\/manifest\.webmanifest">/, a.nome);
    }
  });

  test('o único service worker é o dos avisos, e não guarda nem interceta nada (nada de cache de dados da equipa no aparelho)', () => {
    assert.doesNotMatch(GUIAO, /serviceWorker/);
    assert.doesNotMatch(GUIAO_DO_TRABALHADOR, /['"]fetch['"]|caches|indexedDB|importScripts/);
  });
});
