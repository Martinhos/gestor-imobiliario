// Cada back office diz em que ambiente se está (KAN-553): a marca leva o selo
// «Dev» no do dev e «Produção» no de produção, no cabeçalho, na barra e no
// ecrã de entrada; e quem tem um cargo que entra no outro back office tem, no
// fundo da barra, a ligação para o /equipa de lá. Fora do dev e da produção
// (o percurso, o servidor local, os testes) nada disto aparece. Aqui: a
// função que diz qual é o outro (lib/papeis.js:outroBackOffice) nos três
// ambientes e com cada cargo, e a página inteira servida pelo worker
// (index.js) contra o SQL a sério, com a sessão aberta pelo /equipa/entrar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { criarBilhete } from '../worker/src/equipa.js';
import { outroBackOffice, entraNoAmbiente } from '../worker/src/lib/papeis.js';
import { CSS_EQUIPA, paginaChave, paginaEntrada } from '../worker/src/equipa-vista.js';
import { ambiente } from './lib/api.js';
import { MASTER, DEV, SUPORTE, ADMIN, SUPORTE_E_DEV } from './lib/equipa.js';

const ASSETS = { fetch: async () => new Response('não há', { status: 404 }) };
const PARA_PRODUCAO = { ambiente: 'producao', nome: 'Abrir o back office de produção', url: 'https://equipa.rendorium.com/equipa' };
const PARA_O_DEV = { ambiente: 'dev', nome: 'Abrir o back office do dev', url: 'https://equipa-dev.rendorium.com/equipa' };

// Os três ambientes, como o worker os vê: o dev, a produção (sem ENV_NAME) e o resto (aqui, os testes).
const ENVS = {
  dev: () => ambiente({ ENV_NAME: 'dev', ASSETS }),
  producao: () => ambiente({ ENV_NAME: undefined, ASSETS }),
  outro: () => ambiente({ ENV_NAME: 'teste', ASSETS }),
};

/* Um pedido ao worker inteiro, como chega da Cloudflare.
   Recebe: env; caminho; o (opcional) — {method, headers, body}.
   Devolve: a promessa da Response. */
async function pedirAoWorker(env, caminho, o) {
  const op = o || {};
  const fundo = [];
  const r = await worker.fetch(new Request('https://app.rendorium.com' + caminho, { method: op.method || 'GET', headers: op.headers || {}, body: op.body }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

/* A página do back office de quem tem estes cargos: a sessão aberta pelo
   /equipa/entrar, como o botão da página faz, e o /equipa com ela.
   Recebe: env; quem — a sessão (de testes/lib/equipa.js).
   Devolve: a promessa do HTML da página. */
async function paginaDe(env, quem) {
  const b = await criarBilhete(env, quem);
  const f = new FormData();
  f.set('t', b.token);
  const r = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f });
  assert.equal(r.status, 303, quem.nome + ' entra');
  const cookie = /__Host-gi_equipa=[a-f0-9]{64}/.exec(r.headers.get('Set-Cookie'))[0];
  const p = await pedirAoWorker(env, '/equipa', { headers: { Cookie: cookie } });
  assert.equal(p.status, 200);
  return p.text();
}

// O selo do ambiente na marca, e quantas vezes (o cabeçalho do telemóvel e a barra lateral).
const selos = (html) => (html.match(/<span class="eq-selo">Equipa<\/span><span class="eq-amb eq-amb-[a-z]+">[^<]+<\/span>/g) || []);
// A ligação ao outro back office, no fundo da barra.
const ligacao = (html) => /<a class="nv eq-outro" href="([^"]+)" target="_blank" rel="noopener"><svg[^>]*>[\s\S]*?<\/svg><span>([^<]+)<\/span><\/a>/.exec(html);

describe('o outro back office (lib/papeis.js:outroBackOffice)', () => {
  test('no dev: quem entra na produção (master, admin, suporte, dev + suporte) tem a ligação; o dev só não', () => {
    const env = ENVS.dev();
    assert.deepEqual(outroBackOffice(env, MASTER.papeis), PARA_PRODUCAO);
    assert.equal(outroBackOffice(env, DEV.papeis), null);
    assert.deepEqual(outroBackOffice(env, SUPORTE.papeis), PARA_PRODUCAO);
    assert.deepEqual(outroBackOffice(env, ADMIN.papeis), PARA_PRODUCAO);
    assert.deepEqual(outroBackOffice(env, SUPORTE_E_DEV.papeis), PARA_PRODUCAO);
  });

  test('na produção: quem entra no dev (master, dev, dev + suporte) tem a ligação; o suporte e o admin não', () => {
    const env = ENVS.producao();
    assert.deepEqual(outroBackOffice(env, MASTER.papeis), PARA_O_DEV);
    assert.deepEqual(outroBackOffice(env, DEV.papeis), PARA_O_DEV);
    assert.equal(outroBackOffice(env, SUPORTE.papeis), null);
    assert.equal(outroBackOffice(env, ADMIN.papeis), null);
    assert.deepEqual(outroBackOffice(env, SUPORTE_E_DEV.papeis), PARA_O_DEV);
  });

  test('fora do dev e da produção não há outro, com cargo nenhum', () => {
    const env = ENVS.outro();
    for (const quem of [MASTER, DEV, SUPORTE, ADMIN, SUPORTE_E_DEV]) assert.equal(outroBackOffice(env, quem.papeis), null, quem.nome);
  });

  test('quem vê a ligação é quem entra lá: a mesma regra da entrada (lib/papeis.js:entraNoAmbiente)', () => {
    const daqui = { dev: ENVS.dev(), producao: ENVS.producao() };
    const dela = { dev: { ENV_NAME: 'dev' }, producao: {} };
    for (const aqui of ['dev', 'producao']) {
      const ali = aqui === 'dev' ? 'producao' : 'dev';
      for (const quem of [MASTER, DEV, SUPORTE, ADMIN, SUPORTE_E_DEV, { nome: 'sem cargo', papeis: [] }]) {
        assert.equal(!!outroBackOffice(daqui[aqui], quem.papeis), entraNoAmbiente(dela[ali], quem.papeis), aqui + ', ' + quem.nome);
      }
    }
  });

  test('aceita um cargo só, em texto, como as outras funções dos papéis', () => {
    assert.deepEqual(outroBackOffice(ENVS.producao(), 'dev'), PARA_O_DEV);
    assert.equal(outroBackOffice(ENVS.producao(), ''), null);
  });
});

describe('a página do back office diz o ambiente (worker inteiro)', () => {
  test('no dev, o master: o selo «Dev» no cabeçalho e na barra, e a ligação para o de produção', async () => {
    const html = await paginaDe(ENVS.dev(), MASTER);
    assert.deepEqual(selos(html), Array(2).fill('<span class="eq-selo">Equipa</span><span class="eq-amb eq-amb-dev">Dev</span>'));
    const l = ligacao(html);
    assert.ok(l, 'a ligação no fundo da barra');
    assert.equal(l[1], 'https://equipa.rendorium.com/equipa');
    assert.equal(l[2], 'Abrir o back office de produção');
    assert.match(html, /<div class="eq-fundo">\s*<a class="nv eq-outro"[\s\S]*?<\/a>\s*<button type="button" class="nv" data-acao="ir" data-arg="avisos">[\s\S]*?<\/button>\s*<button type="button" class="nv" data-acao="ir" data-arg="chave">/,
      'por cima dos avisos e da tua chave de acesso');
  });

  test('no dev, quem só é dev: o selo, sem ligação (não entra na produção)', async () => {
    const html = await paginaDe(ENVS.dev(), DEV);
    assert.equal(selos(html).length, 2);
    assert.equal(ligacao(html), null);
    assert.doesNotMatch(html, /eq-outro/);
  });

  test('na produção, o suporte: o selo «Produção», sem ligação', async () => {
    const html = await paginaDe(ENVS.producao(), SUPORTE);
    assert.deepEqual(selos(html), Array(2).fill('<span class="eq-selo">Equipa</span><span class="eq-amb eq-amb-producao">Produção</span>'));
    assert.equal(ligacao(html), null);
  });

  test('na produção, quem é dev e suporte: a ligação para o do dev', async () => {
    const html = await paginaDe(ENVS.producao(), SUPORTE_E_DEV);
    assert.equal(selos(html).length, 2);
    const l = ligacao(html);
    assert.ok(l);
    assert.equal(l[1], 'https://equipa-dev.rendorium.com/equipa');
    assert.equal(l[2], 'Abrir o back office do dev');
  });

  test('fora do dev e da produção, o master: nem selo nem ligação, a marca de sempre', async () => {
    const html = await paginaDe(ENVS.outro(), MASTER);
    assert.doesNotMatch(html, /eq-amb/);
    assert.doesNotMatch(html, /eq-outro/);
    assert.match(html, /<span class="eq-nome">Rendorium<\/span><span class="eq-selo">Equipa<\/span><\/div>/);
  });

  test('o ecrã de entrada (sem sessão) também diz o ambiente, e fora deles não', async () => {
    const dev = await (await pedirAoWorker(ENVS.dev(), '/equipa')).text();
    assert.match(dev, /<div class="entrada-topo">[^]*?<span class="eq-amb eq-amb-dev">Dev<\/span><\/div>/);
    const prod = await (await pedirAoWorker(ENVS.producao(), '/equipa')).text();
    assert.match(prod, /<div class="entrada-topo">[^]*?<span class="eq-amb eq-amb-producao">Produção<\/span><\/div>/);
    const outro = await (await pedirAoWorker(ENVS.outro(), '/equipa')).text();
    assert.match(outro, /entrada-topo/);
    assert.doesNotMatch(outro, /eq-amb/);
  });

  test('a página do convite e a da ligação do Discord levam o selo quando recebem o ambiente', async () => {
    const convite = await paginaChave('convite', { token: 'a'.repeat(64), nome: 'Rui', papeis: ['dev'] }, ENVS.dev()).text();
    assert.match(convite, /<span class="eq-amb eq-amb-dev">Dev<\/span>/);
    const bilhete = await paginaEntrada('b'.repeat(64), { estado: 'usada' }, undefined, ENVS.producao()).text();
    assert.match(bilhete, /<span class="eq-amb eq-amb-producao">Produção<\/span>/);
    assert.doesNotMatch(await paginaChave('convite', null).text(), /eq-amb/, 'sem o ambiente, sem selo');
  });
});

describe('o selo pinta-se pela frente', () => {
  test('a letra e o contorno na cor do ambiente, por tokens; cada ambiente com a sua cor', () => {
    const dev = /--eq-dev:(#[0-9A-Fa-f]{6})/.exec(CSS_EQUIPA), prod = /--eq-prod:(#[0-9A-Fa-f]{6})/.exec(CSS_EQUIPA);
    assert.ok(dev && prod, 'os dois tokens');
    assert.notEqual(dev[1].toLowerCase(), prod[1].toLowerCase(), 'cores distintas');
    assert.match(CSS_EQUIPA, /\.eq-amb\{[^}]*border:1px solid currentColor/);
    assert.match(CSS_EQUIPA, /\.eq-amb-dev\{color:var\(--eq-dev\)\}/);
    assert.match(CSS_EQUIPA, /\.eq-amb-producao\{color:var\(--eq-prod\)\}/);
  });
});
