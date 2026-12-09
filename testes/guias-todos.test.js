// A página com todos os guias e a pesquisa no servidor (KAN-254): a
// /guias/todos e o campo da pesquisa no cabeçalho de cada guia.
//
// O que aqui se guarda: que a /guias/todos tem os onze guias sempre no
// HTML, pela ordem da pesquisa do núcleo (guias/pesquisa.js:procurar), e os
// que ela deixa de fora com hidden, depois; que sem JavaScript tudo vai por
// GET — o Enter manda o form com o tema e a ordem em campos escondidos, os
// chips dos temas e as ordens são ligações que guardam os outros
// parâmetros, e o «×» limpa só o texto; que um tema ou uma ordem que não
// existem contam como nenhum; que o que se escreveu volta ao campo,
// escapado; que sem parâmetros a página é indexável, com o canonical e os
// dados estruturados, e com eles leva noindex,follow e mais nada; que a
// contagem diz «1 guia» e «N guias», e o vazio composto aparece quando não
// passa nenhum; que cada guia tem a lupa no cabeçalho e o campo no topo da
// gaveta, e a /guias e a /guias/todos não (o campo está à vista); que o
// index.js serve a página em qualquer host, antes dos guias, e o mapa do
// sítio e o rasto a conhecem; e que o CSS diz os estados pela frente, com o
// hover só com rato e quieto com menos movimento.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';
import { paginaTodosOsGuias, paginaGuias, paginaGuia, CSS_GUIA, CAMINHO_TODOS } from '../worker/src/guia-vista.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { indiceDaPesquisa, procurar, temasDosGuias, mesEmLisboa } from '../worker/src/guias/pesquisa.js';
import { sitemapXml } from '../worker/src/landing.js';
import { CSP_ESTRITA } from '../worker/src/lib/http.js';

const ASSETS = { fetch: async () => new Response('', { status: 404 }) };
// um dia fixo (9 de dezembro), para a época não depender do mês em que o teste corre
const DIA = new Date('2026-12-09T12:00:00Z');
const INDICE = indiceDaPesquisa(GUIAS);
const TEMAS = temasDosGuias(INDICE);

/* A /guias/todos de um dia fixo, na raiz.
   Recebe: q — a consulta, sem «?» ('' para nenhuma); raiz — falso para a
   pré-visualização.
   Devolve: promessa do HTML. */
const todos = (q = '', raiz = true) => paginaTodosOsGuias({ raiz, guias: GUIAS, data: DIA, consulta: new URLSearchParams(q) }).text();

/* Um pedido ao worker inteiro, como a Cloudflare o faz.
   Recebe: url — o endereço inteiro; raiz — falso para o ambiente do dev;
   metodo — o método (por omissão GET).
   Devolve: promessa da Response. */
const abrir = (url, raiz = true, metodo = 'GET') =>
  worker.fetch(new Request(url, { method: metodo, redirect: 'manual' }), raiz ? ambiente({ ASSETS, ENV_NAME: undefined }) : ambiente({ ASSETS }), { waitUntil() {} });

// Recebe: h — o HTML. Devolve: [{slug, escondido}] pela ordem dos cartões.
const cartoes = (h) => [...h.matchAll(/<li class="guia-item" data-slug="([^"]+)"( hidden)?>/g)].map((m) => ({ slug: m[1], escondido: !!m[2] }));
// Recebe: h — o HTML. Devolve: os endereços dos cartões à vista, pela ordem.
const aVista = (h) => cartoes(h).filter((c) => !c.escondido).map((c) => c.slug);
// Recebe: op — {q, tema, ordem}. Devolve: os endereços que o núcleo dá, a 9 de dezembro.
const doNucleo = (op) => procurar(INDICE, { ...op, mes: 12 }).map((e) => e.slug);
// Recebe: h — o HTML. Devolve: os forms da pesquisa.
const forms = (h) => h.match(/<form class="pesquisa-guias[^"]*"[\s\S]*?<\/form>/g) || [];
// Recebe: h — o HTML. Devolve: o cabeçalho (<header>…</header>).
const cabecalhoDe = (h) => /<header>[\s\S]*?<\/header>/.exec(h)[0];
// Recebe: h — o HTML; atributo — o data-… do chip. Devolve: {valor: [href, ligado, n]} dos chips com esse atributo.
const chipsDe = (h, atributo) => Object.fromEntries([...h.matchAll(new RegExp('<a class="chip" href="([^"]+)" ' + atributo + '="([^"]*)"( aria-current="true")?>([^<]*)(?:<span class="chip-n" data-n>(\\d+)</span>)?</a>', 'g'))]
  .map((m) => [m[2], [m[1], !!m[3], m[5] == null ? null : Number(m[5])]]));
// Recebe: h — o HTML. Devolve: os nós do bloco de dados estruturados, ou null.
const dadosDe = (h) => { const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h); return m ? JSON.parse(m[1])['@graph'] : null; };

describe('a /guias/todos sem pesquisa', async () => {
  const html = await todos();
  const previa = await todos('', false);

  test('os onze guias à vista, pela relevância do mês, e o caminho Início › Guias › Todos os guias', () => {
    assert.deepEqual(cartoes(html).map((c) => c.slug), doNucleo({}));
    assert.equal(cartoes(html).length, GUIAS.length);
    assert.ok(cartoes(html).every((c) => !c.escondido));
    assert.match(html, /<ul class="guias-lista" role="list" data-lista-guias data-mes="12">/);
    assert.match(html, /<h1>Todos os guias<\/h1>/);
    const itens = /<nav class="caminho" aria-label="Caminho">[\s\S]*?<\/nav>/.exec(html)[0].match(/<li>[\s\S]*?<\/li>/g);
    assert.equal(itens.length, 3);
    assert.match(itens[1], /<a href="\/guias">Guias<\/a>/);
    assert.match(itens[2], /<span class="atual" aria-current="page">Todos os guias<\/span>/);
    assert.match(html, /<p class="guias-contagem" data-contagem-guias aria-live="polite" data-singular="\{n\} guia" data-plural="\{n\} guias">11 guias<\/p>/);
    assert.match(html, /<div class="guias-vazio" data-guias-vazio hidden>/);
  });

  test('indexável, com o canonical, o caminho e a lista toda nos dados; fora da raiz, noindex', () => {
    assert.match(html, /<meta name="robots" content="index,follow">/);
    assert.match(html, /<link rel="canonical" href="https:\/\/rendorium\.com\/guias\/todos">/);
    const titulo = /<title>([^<]+)<\/title>/.exec(html)[1];
    const desc = /<meta name="description" content="([^"]+)">/.exec(html)[1];
    assert.ok(titulo.length <= 60, 'título com ' + titulo.length);
    assert.ok(desc.length >= 110 && desc.length <= 160, 'descrição com ' + desc.length);
    const g = dadosDe(html);
    assert.deepEqual(g.find((x) => x['@type'] === 'BreadcrumbList').itemListElement.map((i) => [i.position, i.name, i.item]),
      [[1, 'Início', 'https://rendorium.com/'], [2, 'Guias', 'https://rendorium.com/guias'], [3, 'Todos os guias', 'https://rendorium.com/guias/todos']]);
    assert.deepEqual(g.find((x) => x['@type'] === 'ItemList').itemListElement.map((i) => i.url),
      doNucleo({}).map((s) => 'https://rendorium.com/guias/' + s));
    assert.match(previa, /<meta name="robots" content="noindex,nofollow">/);
    assert.doesNotMatch(previa, /canonical|ld\+json|og:/);
    assert.deepEqual(html.match(/<script\b[^>]*>/g), ['<script type="application/ld+json">', '<script src="/paginas/guias-pesquisa.js" defer>']);
    assert.doesNotMatch(html + previa, /\sstyle=|<style|\son[a-z]+=/i, 'nada que a CSP recuse');
  });

  test('um form só, no topo do conteúdo, sem sugestões nem campos escondidos; o «×» escondido', () => {
    const f = forms(html);
    assert.equal(f.length, 1);
    assert.match(f[0], /^<form class="pesquisa-guias na-pagina" role="search" action="\/guias\/todos" method="get" data-pesquisa-guias data-mes="12">/);
    assert.match(f[0], /<input type="search" name="q" id="pesquisa-campo" data-campo-guias placeholder="Ex: [^"]+" autocomplete="off" enterkeyhint="search" value="">/);
    assert.doesNotMatch(f[0], /data-sugestoes-guias|type="hidden"/);
    assert.match(f[0], /<a class="pesquisa-limpar" href="\/guias\/todos" aria-label="Limpar a pesquisa" data-limpar-guias hidden>/);
    const main = /<main[\s\S]*<\/main>/.exec(html)[0];
    assert.ok(main.indexOf('</h1>') < main.indexOf(f[0]) && main.indexOf(f[0]) < main.indexOf('data-lista-guias'), 'entre o h1 e a lista');
  });

  test('os chips dos temas (o «Todos» ligado) com quantos guias tem cada um, e as ordens (a relevância ligada)', () => {
    const temas = chipsDe(html, 'data-tema');
    assert.deepEqual(Object.keys(temas), ['', ...TEMAS.map((t) => t.tema)]);
    assert.deepEqual(temas[''], ['/guias/todos', true, GUIAS.length]);
    for (const t of TEMAS) assert.deepEqual(temas[t.tema], ['/guias/todos?tema=' + encodeURIComponent(t.tema).replace(/%20/g, '+'), false, t.n], t.tema);
    const ordens = chipsDe(html, 'data-ordem');
    assert.deepEqual(ordens, { relevancia: ['/guias/todos', true, null], recentes: ['/guias/todos?ordem=recentes', false, null], az: ['/guias/todos?ordem=az', false, null] });
    assert.match(html, />Relevância<\/a>/);
    assert.match(html, />Mais recentes<\/a>/);
    assert.match(html, />A a Z<\/a>/);
    assert.match(html, /<nav class="guias-temas" aria-label="Temas">/);
    assert.match(html, /<nav class="guias-ordens" aria-labelledby="t-ordem">\s*<span class="ordens-rotulo" id="t-ordem">Ordenar<\/span>/);
  });

  test('o cabeçalho: o «Guias» é a secção atual (aria-current="true"), sem lupa nem campo na gaveta', () => {
    for (const h of [html, previa]) {
      const cab = cabecalhoDe(h);
      assert.match(cab, /<a class="btn fantasma em-linha guias" href="\/guias" aria-current="true">Guias<\/a>/);
      assert.match(cab, /<a href="\/guias" aria-current="true"><span>Guias<\/span>/);
      assert.doesNotMatch(cab, /data-pesquisa-guias|class="lupa"|aria-current="page"/);
    }
  });

  test('ids únicos e a seta de voltar ao topo (a lista é comprida)', () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, 'ids repetidos');
    assert.match(html, /<\/main>\n<a class="topo-seta" href="#topo">/);
  });
});

describe('a /guias/todos com pesquisa, por GET', () => {
  test('os visíveis pela ordem do núcleo, os outros depois e escondidos, noindex,follow e mais nada', async () => {
    for (const [q, op] of [['q=imi', { q: 'imi' }], ['q=renda&ordem=recentes', { q: 'renda', ordem: 'recentes' }],
      ['tema=Arrendamento&ordem=az', { tema: 'Arrendamento', ordem: 'az' }], ['q=%22renda+em+atraso%22', { q: '"renda em atraso"' }],
      ['q=dezembro+2026', { q: 'dezembro 2026' }]]) {
      const h = await todos(q);
      const esperados = doNucleo(op);
      assert.deepEqual(aVista(h), esperados, q);
      assert.equal(cartoes(h).length, GUIAS.length, q + ': os onze no HTML');
      assert.deepEqual(cartoes(h).slice(0, esperados.length).map((c) => c.slug), esperados, q + ': os escondidos depois');
      assert.match(h, /<meta name="robots" content="noindex,follow">/, q);
      assert.doesNotMatch(h, /rel="canonical"|ld\+json|og:/, q + ': uma lista filtrada não se apresenta aos motores');
      assert.ok(h.includes('data-plural="{n} guias">' + esperados.length + ' guia' + (esperados.length === 1 ? '' : 's') + '</p>'), q + ': a contagem');
    }
  });

  test('um parâmetro vazio também é uma pesquisa (noindex), e outros parâmetros não', async () => {
    assert.match(await todos('q='), /<meta name="robots" content="noindex,follow">/);
    const utm = await todos('utm_source=x');
    assert.match(utm, /<meta name="robots" content="index,follow">/);
    assert.match(utm, /<link rel="canonical" href="https:\/\/rendorium\.com\/guias\/todos">/);
  });

  test('os chips e as ordens guardam os outros parâmetros; o form leva o tema e a ordem escondidos; o «×» só tira o texto', async () => {
    const h = await todos('q=renda&tema=Arrendamento&ordem=az');
    const temas = chipsDe(h, 'data-tema');
    assert.deepEqual(temas[''].slice(0, 2), ['/guias/todos?q=renda&amp;ordem=az', false]);
    assert.deepEqual(temas.Arrendamento.slice(0, 2), ['/guias/todos?q=renda&amp;tema=Arrendamento&amp;ordem=az', true]);
    const ordens = chipsDe(h, 'data-ordem');
    assert.deepEqual(ordens.relevancia.slice(0, 2), ['/guias/todos?q=renda&amp;tema=Arrendamento', false], 'a relevância é a ordem por omissão: sai do endereço');
    assert.deepEqual(ordens.az.slice(0, 2), ['/guias/todos?q=renda&amp;tema=Arrendamento&amp;ordem=az', true]);
    const f = forms(h)[0];
    assert.match(f, /value="renda">/, 'o que se escreveu volta ao campo');
    assert.match(f, /<input type="hidden" name="tema" value="Arrendamento">\s*<input type="hidden" name="ordem" value="az">/);
    assert.match(f, /<a class="pesquisa-limpar" href="\/guias\/todos\?tema=Arrendamento&amp;ordem=az" aria-label="Limpar a pesquisa" data-limpar-guias>/,
      'o «×» à vista, sem o q');
    assert.equal(aVista(h).length, doNucleo({ q: 'renda', tema: 'Arrendamento', ordem: 'az' }).length);
  });

  test('os chips contam pelos olhos do texto escrito, como os da app', async () => {
    const h = await todos('q=imi');
    const temas = chipsDe(h, 'data-tema');
    assert.equal(temas[''][2], doNucleo({ q: 'imi' }).length);
    for (const t of TEMAS) assert.equal(temas[t.tema][2], doNucleo({ q: 'imi', tema: t.tema }).length, t.tema);
  });

  test('um tema ou uma ordem que não existem contam como nenhum; o tema lê-se sem ligar a maiúsculas nem acentos', async () => {
    const h = await todos('tema=Nada&ordem=xpto');
    assert.deepEqual(aVista(h), doNucleo({}));
    assert.equal(chipsDe(h, 'data-tema')[''][1], true, 'o «Todos» ligado');
    assert.equal(chipsDe(h, 'data-ordem').relevancia[1], true, 'a relevância ligada');
    assert.doesNotMatch(forms(h)[0], /type="hidden"/);
    const m = await todos('tema=arrendamento');
    assert.equal(chipsDe(m, 'data-tema').Arrendamento[1], true);
    assert.deepEqual(aVista(m), doNucleo({ tema: 'Arrendamento' }));
    assert.match(forms(m)[0], /<input type="hidden" name="tema" value="Arrendamento">/, 'com o nome do índice');
  });

  test('o vazio composto quando não passa nenhum, e «1 guia» no singular', async () => {
    const h = await todos('q=xyzzy');
    assert.deepEqual(aVista(h), []);
    assert.equal(cartoes(h).length, GUIAS.length);
    const vazio = /<div class="guias-vazio" data-guias-vazio>([\s\S]*?)<\/div>/.exec(h);
    assert.ok(vazio, 'o vazio à vista');
    assert.match(vazio[1], /<p class="vazio-tit">Nenhum guia encontrado<\/p>/);
    assert.match(vazio[1], /<a class="btn" href="\/guias\/todos">Limpar a pesquisa<\/a>/);
    assert.match(h, />0 guias<\/p>/);
    const um = INDICE.find((e) => doNucleo({ q: e.slug.replace(/-/g, ' ') }).length === 1);
    assert.ok(um, 'controlo: uma pesquisa com um guia só');
    assert.match(await todos('q=' + encodeURIComponent(um.slug.replace(/-/g, ' '))), />1 guia<\/p>/);
  });

  test('o que se escreveu volta ao campo escapado, e nunca parte a página', async () => {
    const h = await todos('q=' + encodeURIComponent('<script>alert("x")</script> & \'a\''));
    assert.ok(h.includes('value="&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; \'a\'"'));
    assert.doesNotMatch(h.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ''), /<script>/);
    assert.doesNotMatch(h, /href="[^"]*["<>][^"]*alert/, 'os endereços dos chips vão codificados');
    assert.match(h, /href="\/guias\/todos\?q=%3Cscript%3Ealert%28%22x%22%29%3C%2Fscript%3E\+%26\+%27a%27"/);
  });

  test('sem a lista, falha alto', () => {
    assert.throws(() => paginaTodosOsGuias({ raiz: true }), /lista dos guias/);
  });
});

describe('a pesquisa no cabeçalho de cada guia', () => {
  test('a lupa ao lado do «Guias», com o form, e o form no topo da gaveta; ids únicos; o «Guias» não é a página atual', async () => {
    for (const g of GUIAS) {
      for (const raiz of [true, false]) {
        const h = await paginaGuia({ raiz, guia: g, guias: GUIAS, data: DIA }).text();
        const cab = cabecalhoDe(h);
        const lupa = /<details class="lupa">([\s\S]*?)<\/details>/.exec(cab);
        assert.ok(lupa, g.slug + ': a lupa');
        assert.ok(cab.indexOf('em-linha guias') < cab.indexOf('<details class="lupa">') && cab.indexOf('<details class="lupa">') < cab.indexOf('em-linha entrar'),
          g.slug + ': entre o «Guias» e o «Entrar»');
        assert.match(lupa[1], /^\s*<summary class="lupa-botao" aria-label="Pesquisar nos guias"><svg class="i procurar"[^>]*>[\s\S]*?<svg class="i cruz"/);
        assert.equal(forms(lupa[1]).length, 1, g.slug + ': o form na lupa');
        assert.match(lupa[1], /id="lupa-campo"[\s\S]*<div class="pesquisa-sugestoes" id="lupa-sugestoes" data-sugestoes-guias hidden><\/div>/);
        const gaveta = /<details class="gaveta">([\s\S]*?)<\/details>/.exec(cab)[1];
        assert.match(gaveta, /<div class="gaveta-painel">\s*<form class="pesquisa-guias na-gaveta"/, g.slug + ': o form no topo da gaveta');
        assert.match(gaveta, /<nav class="gaveta-ligacoes" aria-label="Menu">/);
        assert.match(gaveta, /id="gaveta-campo"[\s\S]*id="gaveta-sugestoes"/);
        assert.equal(forms(cab).length, 2);
        for (const f of forms(cab)) assert.match(f, /data-mes="12"/);
        assert.doesNotMatch(cab, /aria-current/);
        const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        assert.equal(new Set(ids).size, ids.length, g.slug + ': ids repetidos');
        assert.ok(h.includes('<script src="/paginas/guias-pesquisa.js" defer></script>'), g.slug);
      }
    }
  });

  test('na /guias e na /assistentes não há lupa; a /assistentes nem carrega o guião da pesquisa', async () => {
    const lista = await paginaGuias({ raiz: true, guias: GUIAS, data: DIA }).text();
    assert.doesNotMatch(cabecalhoDe(lista), /class="lupa"|data-pesquisa-guias/);
    const r = await abrir('https://rendorium.com/assistentes');
    const a = await r.text();
    assert.doesNotMatch(a, /class="lupa"|data-pesquisa-guias|guias-pesquisa\.js/);
  });
});

describe('a rota, o mapa do sítio e o rasto', () => {
  test('o index.js serve a /guias/todos em qualquer host, com a consulta, antes dos guias; POST é 405; a barra do fim sai', async () => {
    const mes = mesEmLisboa();
    for (const raiz of [true, false]) {
      const host = raiz ? 'https://rendorium.com' : 'https://dev.x.pt';
      const r = await abrir(host + CAMINHO_TODOS + '?q=imi', raiz);
      assert.equal(r.status, 200, host);
      assert.equal(r.headers.get('Content-Security-Policy'), CSP_ESTRITA);
      const h = await r.text();
      assert.deepEqual(aVista(h), procurar(INDICE, { q: 'imi', mes }).map((e) => e.slug), host + ': a consulta chega');
    }
    assert.equal((await abrir('https://rendorium.com/guias/todos', true, 'POST')).status, 405);
    const barra = await abrir('https://rendorium.com/guias/todos/?q=imi');
    assert.equal(barra.status, 301);
    assert.equal(barra.headers.get('Location'), 'https://rendorium.com/guias/todos?q=imi');
  });

  test('o mapa do sítio tem a /guias/todos com a data do guia revisto mais recente, e o rasto dá-lhe nome', async () => {
    const t = await sitemapXml().text();
    const recente = GUIAS.map((g) => g.revisto).sort().at(-1);
    assert.ok(t.includes('<loc>https://rendorium.com/guias/todos</loc><lastmod>' + recente + '</lastmod>'));
    const guiao = readFileSync(new URL('../worker/src/equipa-guiao.js', import.meta.url), 'utf8');
    assert.match(guiao, /'\/guias\/todos': 'Todos os guias'/);
  });
});

describe('o CSS da pesquisa', () => {
  test('os chips com raio 999 e 44 de altura; o ligado pela frente (a tinta e o contorno), e não só pelo fundo', () => {
    assert.match(CSS_GUIA, /\na\.chip\{[^}]*min-height:44px;[^}]*border-radius:999px/);
    const ligado = /\na\.chip\[aria-current="true"\]\{([^}]*)\}/.exec(CSS_GUIA);
    assert.ok(ligado);
    assert.match(ligado[1], /color:var\(--accent-text\)/);
    assert.match(ligado[1], /border-color:var\(--accent\)/);
    assert.match(CSS_GUIA, /\na\.chip:active\{transform:scale\(\.97\)\}/);
    assert.match(CSS_GUIA, /\na\.chip:focus-visible\{outline:2px solid var\(--accent\)/);
    assert.match(CSS_GUIA, /a\.btn\[aria-current="true"\],a\.btn\[aria-current="page"\]\{color:var\(--accent-text\)/, 'o «Guias» da /guias/todos pela frente');
  });

  test('o hidden ganha aos display dos cartões, do vazio, do «×» e das sugestões', () => {
    for (const s of ['.guia-item[hidden]', '.guias-vazio[hidden]', '.pesquisa-limpar[hidden]', '.pesquisa-sugestoes[hidden]']) {
      assert.ok(CSS_GUIA.includes('\n' + s + '{display:none}'), s);
    }
  });

  test('as sugestões que o guião escreve têm estilo, e a escolhida diz-se pela frente', () => {
    for (const s of ['.sugestoes-lista{', 'a.sugestao{', '.sugestao-nome{', '.sugestao-tema{', 'a.sugestoes-todos{', '.sugestoes-vazio{', '.so-leitor{']) {
      assert.ok(CSS_GUIA.includes(s), s);
    }
    assert.match(CSS_GUIA, /a\.sugestao\[aria-selected="true"\],a\.sugestao:active\{color:var\(--accent-text\);border-color:var\(--accent\)\}/);
    assert.match(CSS_GUIA, /\na\.sugestao\{[^}]*min-height:48px/);
  });

  test('a lupa: 44 de lado, aberta pela frente, o painel como a gaveta, e abaixo dos 560 o campo vai para a gaveta', () => {
    assert.match(CSS_GUIA, /\n\.lupa-botao\{[^}]*width:44px;height:44px;border-radius:12px/);
    assert.match(CSS_GUIA, /\n\.lupa\[open\] \.lupa-botao\{border-color:var\(--accent\);color:var\(--accent-text\)\}/);
    assert.match(CSS_GUIA, /\n\.lupa-painel\{[^}]*animation:gaveta-desce \.2s var\(--curva\)\}/);
    assert.match(CSS_GUIA, /\n\.lupa:not\(\[open\]\) \.lupa-painel\{display:none\}/);
    assert.match(CSS_GUIA, /@media\(max-width:559px\)\{\s*header:has\(> \.lupa\) a\.btn\.em-linha,\.lupa\{display:none\}\s*header:has\(> \.lupa\) \.gaveta\{display:block\}\s*\}/);
    assert.match(CSS_GUIA, /@media\(prefers-reduced-motion:reduce\)\{a\.chip:active,\.lupa-botao:active,\.pesquisa-limpar:active\{transform:none\}\.lupa-painel\{animation:none\}\}/);
  });

  test('o campo: 48 de altura, raio 12, 16 de letra (sem zoom no telemóvel), o «×» nativo fora', () => {
    assert.match(CSS_GUIA, /\.pesquisa-guias input\[type="search"\]\{[^}]*min-height:48px;[^}]*border-radius:12px;[^}]*font-size:16px/);
    assert.match(CSS_GUIA, /::-webkit-search-cancel-button/);
    assert.match(CSS_GUIA, /\.pesquisa-guias input:focus-visible\{outline:2px solid var\(--accent\)/);
  });
});
