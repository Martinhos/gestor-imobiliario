// Os guias públicos: o registo (worker/src/guias/indice.js), a página /guias,
// o desenho de qualquer guia a partir dos dados (worker/src/guia-vista.js) e
// o «Guias» no cabeçalho da montra e dos guias.
//
// O que aqui se guarda: que o registo tem os guias pela ordem, cada um no seu
// endereço, e que o index.js os serve em qualquer host (um que não existe é
// um 404); que a página /guias lista um cartão por guia, com o cabeçalho, o
// caminho, os metadados e os dados estruturados só na raiz; que cada guia
// leva o h1, o título e o caminho dos dados dele (Início › Guias › o nome
// curto); que os quatro blocos dos guias novos se desenham como a casa pede
// — a tabela (cartões no telemóvel), a calculadora sem JavaScript (o
// formulário GET, os valores lidos e calculados no servidor, o erro junto do
// campo, o dinheiro no formato da casa), a carta para copiar e o cartão da
// app —, desenhados de um guia de ensaio, para nada aqui depender do texto
// dos guias; e que o mapa do sítio os anuncia a todos.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';
import { paginaGuia, paginaGuias, lerValor, lerCalculadora, CSS_GUIA, GUIA_IRS, CAMINHO_GUIAS } from '../worker/src/guia-vista.js';
import { GUIAS, guiaPorSlug } from '../worker/src/guias/indice.js';
import { paginaLanding, sitemapXml } from '../worker/src/landing.js';
import { CSP_ESTRITA } from '../worker/src/lib/http.js';

// o espaço fino do dinheiro (U+202F), como na app
const FINO = ' ';
const ASSETS = { fetch: async () => new Response('', { status: 404 }) };

/* Um pedido ao worker inteiro, como a Cloudflare o faz.
   Recebe: url — o endereço inteiro; raiz — verdadeiro para o ambiente de produção.
   Devolve: promessa de {status, csp, html}. */
async function pedirPagina(url, raiz = true) {
  const env = raiz ? ambiente({ ASSETS, ENV_NAME: undefined }) : ambiente({ ASSETS });
  const r = await worker.fetch(new Request(url), env, { waitUntil() {} });
  return { status: r.status, csp: r.headers.get('Content-Security-Policy'), html: await r.text() };
}

// Recebe: h — o HTML. Devolve: o cabeçalho (<header>…</header>).
const cabecalho = (h) => /<header>[\s\S]*?<\/header>/.exec(h)[0];
// Recebe: h — o HTML. Devolve: o caminho (<nav class="caminho">…</nav>).
const caminho = (h) => /<nav class="caminho" aria-label="Caminho">[\s\S]*?<\/nav>/.exec(h)[0];
// Recebe: h — o HTML. Devolve: os nós do bloco de dados estruturados, ou null.
const dados = (h) => { const m = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h); return m ? JSON.parse(m[1])['@graph'] : null; };

/* Um guia de ensaio com todos os blocos, para o desenho se testar sem
   depender do texto dos guias de verdade. A calculadora sobe a renda 2,56 %. */
const ENSAIO = {
  slug: 'ensaio', h1: 'Um guia de ensaio', descricao: 'A descrição do guia de ensaio, que serve só para os testes do desenho dos guias.',
  nomeCurto: 'Ensaio', chapeu: 'Guia · Ensaio', sub: 'O parágrafo de baixo.', paraQuem: 'Para quem lê o {artigo 1.º|f1}.',
  publicado: '2026-12-01', revisto: '2026-12-02', intro: 'A introdução, com o {artigo 2.º|f1}.',
  partes: [
    { id: 'contas', titulo: 'As contas', blocos: [
      { p: 'Um parágrafo.' },
      { calculadora: true },
      { app: { titulo: 'A app lembra-te', texto: 'Um texto da app.' } },
    ] },
    { id: 'tabelas', titulo: 'As tabelas', blocos: [
      { tabela: { colunas: ['Ano', 'Taxa'], linhas: [['2026', '25 %'], ['2027', '{10 %|f1}']], legenda: 'Duas colunas.' } },
      { tabela: { colunas: ['Caso', 'Taxa', 'Fonte'], linhas: [['Habitação', '25 %', '{artigo 72.º|f1}']], legenda: 'Três colunas.' } },
    ] },
    { id: 'carta', titulo: 'A carta', blocos: [
      { minuta: { titulo: 'A carta ao inquilino', paragrafos: ['Caro [nome do inquilino],', 'A renda passa a [valor] a partir de [data].\nCumprimentos,'] } },
    ] },
    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'Antes de mudares', paragrafos: ['Um aviso com o {artigo 3.º|f1}.'] },
  fecho: { titulo: 'O fecho', texto: 'O texto do fecho.' },
  fontes: [{ id: 'f1', nome: 'Diário da República, uma lei de ensaio, versão consolidada', url: 'https://diariodarepublica.pt/dr/x' }],
  calculadora: {
    titulo: 'Calcula a renda nova', botao: 'Calcular',
    campos: [{ nome: 'renda', rotulo: 'Renda atual', tipo: 'euros', exemplo: 'Ex: 650,00', opcional: false },
      { nome: 'ano', rotulo: 'Ano', tipo: 'ano', exemplo: 'Ex: 2027', opcional: true }],
    calcular(v) {
      if (v.renda === 0) return { erro: 'A renda tem de ser maior do que zero.', campo: 'renda' };
      if (v.renda === 1) return { erro: 'Um erro que não é de um campo.' };
      if (v.renda === 2) throw new Error('rebentou');
      return { linhas: [{ rotulo: 'Aumento', valor: Math.round(v.renda * 2.56) / 100, tipo: 'euros' },
        { rotulo: 'Renda nova', valor: Math.round(v.renda * 102.56) / 100, tipo: 'euros', destaque: true },
        { rotulo: 'Desde', valor: 'o {artigo 4.º|f1}', tipo: 'texto' }], nota: 'Uma nota.' };
    },
  },
};
// Recebe: q — a consulta (texto, sem «?»), ou nada. Devolve: promessa do HTML do guia de ensaio, na raiz.
const ensaio = (q) => paginaGuia({ raiz: true, guia: ENSAIO, consulta: q == null ? null : new URLSearchParams(q) }).text();
// Recebe: h — o HTML. Devolve: o bloco da calculadora.
const calc = (h) => /<div class="calc" id="calculadora">[\s\S]*?\n {4}<\/div>/.exec(h)[0];

describe('o registo dos guias', () => {
  test('tem o do IRS e os dois novos, pela ordem, cada um no ficheiro com o nome do endereço', () => {
    assert.deepEqual(GUIAS.map((g) => g.slug), ['declarar-rendas', 'atualizar-a-renda', 'renda-moderada-e-rsaa']);
    assert.equal(GUIAS[0], GUIA_IRS);
    const ficheiros = readdirSync(new URL('../worker/src/guias/', import.meta.url)).filter((f) => f !== 'indice.js');
    assert.deepEqual(ficheiros.map((f) => f.replace(/\.js$/, '')).sort(), GUIAS.slice(1).map((g) => g.slug).sort());
    for (const g of GUIAS) {
      assert.equal(guiaPorSlug(g.slug), g);
      assert.match(g.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      for (const c of ['h1', 'descricao', 'nomeCurto', 'chapeu', 'revisto', 'publicado']) assert.equal(typeof g[c], 'string', g.slug + ': ' + c);
      assert.ok(g.fecho && g.fecho.titulo && g.fecho.texto, g.slug + ': o fecho');
    }
    assert.equal(guiaPorSlug('nao-existe'), null);
  });

  test('o index.js serve a lista e cada guia em qualquer host, e um guia que não existe é um 404', async () => {
    for (const raiz of [true, false]) {
      const host = raiz ? 'https://rendorium.com' : 'https://dev.x.pt';
      for (const p of ['/guias', ...GUIAS.map((g) => '/guias/' + g.slug)]) {
        const r = await pedirPagina(host + p, raiz);
        assert.equal(r.status, 200, host + p);
        assert.equal(r.csp, CSP_ESTRITA, host + p + ': a CSP_ESTRITA');
      }
      assert.equal((await pedirPagina(host + '/guias/nao-existe', raiz)).status, 404, host + ': o que não existe');
    }
    // a consulta chega ao guia: um valor que não se lê na calculadora marca o campo
    const comCalc = GUIAS.find((g) => g.calculadora);
    assert.ok(comCalc, 'controlo: há um guia com calculadora');
    const campo = comCalc.calculadora.campos.find((c) => !c.opcional) || comCalc.calculadora.campos[0];
    const r = await pedirPagina('https://rendorium.com/guias/' + comCalc.slug + '?' + campo.nome + '=abc');
    assert.match(r.html, new RegExp('<input id="calc-' + campo.nome + '"[^>]*aria-invalid="true"'), 'o campo marcado');
    assert.match(r.html, new RegExp('<link rel="canonical" href="https://rendorium\\.com/guias/' + comCalc.slug + '">'), 'e o canonical sem a consulta');
  });
});

describe('a página /guias', async () => {
  const html = await paginaGuias({ raiz: true, guias: GUIAS }).text();
  const previa = await paginaGuias({ raiz: false, guias: GUIAS }).text();

  test('um cartão por guia, pela ordem do registo: o chapéu, o título, a descrição, a data e a ligação', () => {
    const cartoes = html.match(/<li class="guia-item">[\s\S]*?<\/li>/g);
    assert.equal(cartoes.length, GUIAS.length);
    GUIAS.forEach((g, i) => {
      const c = cartoes[i];
      assert.ok(c.includes('<h2><a href="/guias/' + g.slug + '">'), g.slug + ': a ligação no título');
      assert.equal((c.match(/<a\b/g) || []).length, 1, g.slug + ': uma ligação só (o cartão inteiro), o leitor ouve o título');
      assert.match(c, /<span class="guia-ler" aria-hidden="true">Ler o guia/, g.slug + ': o «Ler o guia» é desenho');
      assert.match(c, new RegExp('<time datetime="' + g.revisto + '">'), g.slug + ': a data da verificação');
      assert.match(c, /<p class="chapeu">/);
      assert.match(c, /<p class="guia-desc">/);
    });
    assert.ok(html.includes('<h2><a href="/guias/declarar-rendas">IRS das rendas: como declarar e o que podes deduzir</a></h2>'));
  });

  test('o cabeçalho marca o «Guias» como a página atual, em linha e na gaveta, e o caminho é Início › Guias', () => {
    for (const h of [html, previa]) {
      const cab = cabecalho(h);
      assert.match(cab, /<a class="btn fantasma em-linha guias" href="\/guias" aria-current="page">Guias<\/a>/);
      assert.match(cab, /<a href="\/guias" aria-current="page"><span>Guias<\/span>/);
      const itens = caminho(h).match(/<li>[\s\S]*?<\/li>/g);
      assert.equal(itens.length, 2);
      assert.match(itens[1], /<span class="atual" aria-current="page">Guias<\/span>/);
    }
    assert.match(caminho(html), /<a href="\/">Início<\/a>/);
    assert.match(caminho(previa), /<a href="\/montra">Início<\/a>/);
  });

  test('título e descrição para a pesquisa; na raiz o canonical e os dados estruturados, fora dela noindex', () => {
    const titulo = /<title>([^<]+)<\/title>/.exec(html)[1];
    const desc = /<meta name="description" content="([^"]+)">/.exec(html)[1];
    assert.ok(titulo.length <= 60, 'título com ' + titulo.length);
    assert.ok(desc.length >= 110 && desc.length <= 160, 'descrição com ' + desc.length);
    assert.match(html, /<h1>Guias para senhorios<\/h1>/);
    assert.match(html, /<link rel="canonical" href="https:\/\/rendorium\.com\/guias">/);
    assert.match(html, /<meta name="robots" content="index,follow">/);
    const g = dados(html);
    assert.deepEqual(g.find((x) => x['@type'] === 'BreadcrumbList').itemListElement.map((i) => [i.position, i.name, i.item]),
      [[1, 'Início', 'https://rendorium.com/'], [2, 'Guias', 'https://rendorium.com/guias']]);
    assert.deepEqual(g.find((x) => x['@type'] === 'ItemList').itemListElement.map((i) => [i.position, i.url]),
      GUIAS.map((x, i) => [i + 1, 'https://rendorium.com/guias/' + x.slug]));
    assert.match(previa, /<meta name="robots" content="noindex,nofollow">/);
    assert.doesNotMatch(previa, /canonical|ld\+json|og:/, 'a pré-visualização não se apresenta como a original');
    assert.deepEqual(html.match(/<script\b[^>]*>/g), ['<script type="application/ld+json">'], 'nenhum JavaScript');
    assert.doesNotMatch(html, /\sstyle=|<style|\son[a-z]+=/i);
  });

  test('sem a lista, falha alto (o index.js passa-a sempre)', () => {
    assert.throws(() => paginaGuias({ raiz: true }), /lista dos guias/);
  });
});

describe('cada guia, desenhado dos dados dele', () => {
  test('o h1, o título, a descrição e o caminho Início › Guias › o nome curto; o «Guias» sem ser a página atual', async () => {
    for (const g of GUIAS) {
      const h = await paginaGuia({ raiz: true, guia: g }).text();
      const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      assert.ok(h.includes('<h1>' + esc(g.h1) + '</h1>'), g.slug + ': o h1');
      assert.ok(h.includes('<title>' + esc(g.h1) + '</title>'), g.slug + ': o título é o h1');
      assert.ok(h.includes('<meta name="description" content="' + esc(g.descricao) + '">'), g.slug + ': a descrição');
      const itens = caminho(h).match(/<li>[\s\S]*?<\/li>/g);
      assert.equal(itens.length, 3, g.slug);
      assert.match(itens[1], /<a href="\/guias">Guias<\/a>/);
      assert.ok(itens[2].includes('<span class="atual" aria-current="page">' + esc(g.nomeCurto) + '</span>'), g.slug + ': o nome curto');
      assert.match(cabecalho(h), /<a class="btn fantasma em-linha guias" href="\/guias">Guias<\/a>/, g.slug);
      assert.doesNotMatch(cabecalho(h), /aria-current/, g.slug + ': a página atual é o guia, e não a lista');
      assert.match(h, new RegExp('<link rel="canonical" href="https://rendorium\\.com/guias/' + g.slug + '">'));
      const art = dados(h).find((x) => x['@type'] === 'Article');
      assert.deepEqual([art.headline, art.dateModified, art.datePublished], [g.h1, g.revisto, g.publicado], g.slug + ': o artigo');
      // nenhum id repetido, e cada âncora do índice tem alvo
      const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      assert.equal(new Set(ids).size, ids.length, g.slug + ': ids repetidos: ' + ids.filter((x, i) => ids.indexOf(x) !== i));
      const indice = /<nav class="indice"[\s\S]*?<\/nav>/.exec(h)[0];
      for (const m of indice.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(m[1]), g.slug + ': #' + m[1]);
      const previa = await paginaGuia({ raiz: false, guia: g }).text();
      assert.match(previa, /<meta name="robots" content="noindex,nofollow">/, g.slug + ': noindex fora da raiz');
      assert.doesNotMatch(previa, /rel="canonical"|ld\+json/, g.slug);
      assert.doesNotMatch(h + previa, /\sstyle=|<style|\son[a-z]+=/i, g.slug + ': nada que a CSP recuse');
    }
  });

  test('os guias novos levam a criar conta no cartão da app e no fecho, e nunca fora da app de produção', async () => {
    for (const g of GUIAS.slice(1)) {
      const h = await paginaGuia({ raiz: true, guia: g }).text();
      const main = /<main[\s\S]*<\/main>/.exec(h)[0];
      assert.ok((main.match(/href="https:\/\/app\.rendorium\.com\/\?criar=1">Criar conta grátis<\/a>/g) || []).length >= 2, g.slug);
      assert.match(main, /<aside class="app-cartao"/, g.slug + ': o cartão da app');
    }
  });
});

describe('os blocos novos', () => {
  test('a tabela: a legenda, os cabeçalhos, a primeira coluna a dizer a linha, e cartões com três colunas ou mais', async () => {
    const h = await ensaio();
    const [duas, tres] = h.match(/<div class="tabela"[\s\S]*?<\/table>\s*<\/div>/g);
    assert.match(duas, /^<div class="tabela">/, 'duas colunas cabem: tabela');
    assert.match(tres, /^<div class="tabela" data-cartoes>/, 'três colunas: cartões no telemóvel');
    assert.match(duas, /<table role="table" aria-labelledby="(tab-\d+)">\s*<caption id="\1">Duas colunas\.<\/caption>/);
    assert.match(duas, /<th scope="col" role="columnheader">Ano<\/th><th scope="col" role="columnheader">Taxa<\/th>/);
    assert.match(duas, /<tr role="row"><th scope="row" role="rowheader">2026<\/th><td role="cell" data-col="Taxa">25 %<\/td><\/tr>/);
    assert.match(duas, /<td role="cell" data-col="Taxa"><a class="ref" href="https:\/\/diariodarepublica\.pt\/dr\/x" target="_blank" rel="noopener noreferrer">10 %<\/a><\/td>/,
      'as células aceitam referências');
    assert.match(tres, /data-col="Fonte"><a class="ref"/);
    // no telemóvel, os cartões: o cabeçalho sai da vista, e cada valor leva o nome da coluna antes
    const tel = /@media\(max-width:619px\)\{([\s\S]*?)\n\}/.exec(CSS_GUIA)[1];
    assert.match(tel, /\.tabela\[data-cartoes\] thead\{position:absolute;width:1px;height:1px/);
    assert.match(tel, /\.tabela\[data-cartoes\] td::before\{content:attr\(data-col\)/);
    assert.match(CSS_GUIA, /\.tabela\{overflow-x:auto;/, 'o scroll de lado, se faltar espaço, só dentro da tabela');
  });

  test('a calculadora: um formulário GET para a própria página, com os campos da casa e sem resultado nem erros', async () => {
    const c = calc(await ensaio());
    assert.match(c, /<h3 class="calc-tit">Calcula a renda nova<\/h3>/);
    assert.match(c, /<form class="calc-form" method="get" action="\/guias\/ensaio#calculadora">/);
    assert.match(c, /<label for="calc-renda">Renda atual<span class="req">\*<\/span><\/label>/, 'o * vermelho do obrigatório');
    assert.match(c, /<input id="calc-renda" name="renda" type="text" inputmode="decimal" autocomplete="off" placeholder="Ex: 650,00" value="" aria-required="true">/);
    assert.match(c, /<span class="unidade" aria-hidden="true">€<\/span>/);
    assert.match(c, /<label for="calc-ano">Ano \(opcional\)<\/label>/, 'o opcional di-lo no rótulo');
    assert.match(c, /<input id="calc-ano" name="ano" type="text" inputmode="numeric"[^>]*placeholder="Ex: 2027" value="">/);
    assert.match(c, /<button class="btn primary" type="submit">Calcular<\/button>/);
    assert.doesNotMatch(c, /aria-invalid|calc-resultado|calc-erro|Limpar/, 'sem pedido, nada mais');
  });

  test('com um valor certo, o resultado no formato da casa, e o que se escreveu volta ao campo', async () => {
    const c = calc(await ensaio('renda=1000'));
    assert.match(c, /value="1000"/);
    assert.match(c, /<div class="calc-resultado" role="status">/);
    assert.ok(c.includes('<div class="destaque"><dt>Renda nova</dt><dd>1' + FINO + '025,60' + FINO + '€</dd></div>'), 'o destaque, com o espaço fino');
    assert.ok(c.includes('<div><dt>Aumento</dt><dd>25,60' + FINO + '€</dd></div>'));
    assert.match(c, /<dt>Desde<\/dt><dd>o <a class="ref"[^>]*>artigo 4\.º<\/a><\/dd>/, 'o texto com as referências');
    assert.match(c, /<p class="calc-nota">Uma nota\.<\/p>/);
    assert.match(c, /<a class="btn fantasma" href="\/guias\/ensaio#calculadora">Limpar<\/a>/);
    assert.doesNotMatch(c, /aria-invalid/);
    // «1 234,56» e as outras formas de escrever lêem-se
    assert.ok(calc(await ensaio('renda=1%20234,56')).includes('<dd>1' + FINO + '266,16' + FINO + '€</dd>'));
    assert.ok(calc(await ensaio('renda=1.234,56')).includes('<dd>1' + FINO + '266,16' + FINO + '€</dd>'));
  });

  test('com um valor que não se lê, o erro junto do campo, com aria-invalid e aria-describedby, e sem resultado', async () => {
    const c = calc(await ensaio('renda=abc&ano=27'));
    assert.match(c, /<input id="calc-renda"[^>]*value="abc" aria-required="true" aria-invalid="true" aria-describedby="calc-renda-erro">/);
    assert.match(c, /<p class="erro-campo" id="calc-renda-erro"><svg class="i aviso"[^>]*>[\s\S]*?<\/svg><span>Não se lê como um valor em euros\. Escreve só o número, por exemplo 650,00\.<\/span><\/p>/);
    assert.match(c, /<input id="calc-ano"[^>]*aria-invalid="true" aria-describedby="calc-ano-erro">/);
    assert.match(c, /Escreve o ano com quatro algarismos, por exemplo 2027\./);
    assert.doesNotMatch(c, /calc-resultado/);
    // em branco, o obrigatório pede o valor; o opcional não
    const vazio = calc(await ensaio('renda=&ano='));
    assert.match(vazio, /<span>Escreve um valor em euros, por exemplo 650,00\.<\/span>/);
    assert.doesNotMatch(vazio, /calc-ano-erro/);
    // o que se escreveu volta escapado, nunca cru
    const mau = calc(await ensaio('renda=' + encodeURIComponent('"><img src=x onerror=alert(1)>')));
    assert.ok(mau.includes('value="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"'));
    assert.doesNotMatch(mau, /<img/);
  });

  test('o erro do calcular vai para o campo que diz, ou para o fim do formulário; uma conta que rebenta não parte a página', async () => {
    assert.match(calc(await ensaio('renda=0')), /<input id="calc-renda"[^>]*aria-invalid="true"[\s\S]*<span>A renda tem de ser maior do que zero\.<\/span>/);
    assert.match(calc(await ensaio('renda=1')), /<p class="calc-erro" role="alert"><svg class="i aviso"[\s\S]*?<span>Um erro que não é de um campo\.<\/span><\/p>/);
    const erros = [];
    const antes = console.error;
    console.error = (...a) => erros.push(a.join(' '));
    try {
      assert.match(calc(await ensaio('renda=2')), /<span>Não foi possível fazer a conta\. Confirma os valores e tenta outra vez\.<\/span>/);
    } finally { console.error = antes; }
    assert.equal(erros.length, 1, 'e fica no registo');
  });

  test('lerValor: as formas de escrever euros e anos', () => {
    for (const [t, v] of [['650', 650], ['650,5', 650.5], ['1 234,56', 1234.56], ['1 234,56', 1234.56], ['1' + FINO + '234,56', 1234.56],
      ['1234.56', 1234.56], ['1.234,56', 1234.56], ['1.234', 1234], ['12.5', 12.5], ['1,234.56', 1234.56], ['650 €', 650], ['0', 0]]) {
      assert.deepEqual(lerValor('euros', t), { valor: v, ilegivel: false }, t);
    }
    for (const t of ['abc', '6,505', '-5', '1.2.3', '12,', '€', '1e3']) assert.deepEqual(lerValor('euros', t), { valor: null, ilegivel: t !== '€' }, t);
    assert.deepEqual(lerValor('euros', ''), { valor: null, ilegivel: false });
    assert.deepEqual(lerValor('euros', null), { valor: null, ilegivel: false });
    assert.deepEqual(lerValor('ano', '2027'), { valor: 2027, ilegivel: false });
    for (const t of ['27', '20270', '2027,5']) assert.equal(lerValor('ano', t).ilegivel, true, t);
    // sem nenhum campo na consulta, não houve pedido
    assert.equal(lerCalculadora(ENSAIO.calculadora, new URLSearchParams('utm=x')).enviado, false);
  });

  test('a carta para copiar: o título, como se usa, e cada [campo] realçado pela frente', async () => {
    const h = await ensaio();
    const m = /<div class="minuta">[\s\S]*?\n {4}<\/div>/.exec(h)[0];
    assert.match(m, /<h3 class="minuta-tit" id="(min-\d+)">A carta ao inquilino<\/h3>[\s\S]*<div class="minuta-carta" role="group" aria-labelledby="\1">/);
    assert.match(m, /<p class="minuta-uso">Copia o texto e troca o que está <mark class="preencher">\[entre parênteses retos\]<\/mark> pelos teus dados\.<\/p>/);
    assert.match(m, /<p>Caro <mark class="preencher">\[nome do inquilino\]<\/mark>,<\/p>/);
    assert.match(m, /<mark class="preencher">\[data\]<\/mark>\.<br>Cumprimentos,<\/p>/, 'a quebra de linha passa a <br>');
    assert.match(CSS_GUIA, /mark\.preencher\{[^}]*color:var\(--accent-text\);font-weight:600;[^}]*text-decoration:underline dotted/,
      'o realce pela tinta, pelo peso e pelo sublinhado, que o escuro forçado não tira');
  });

  test('o cartão da app: a marca, o título, o texto e o «Criar conta grátis»', async () => {
    const h = await ensaio();
    const a = /<aside class="app-cartao"[\s\S]*?<\/aside>/.exec(h)[0];
    assert.match(a, /^<aside class="app-cartao" aria-labelledby="(app-\d+)">\s*<span class="mark" aria-hidden="true"><\/span>[\s\S]*<h3 id="\1">A app lembra-te<\/h3>/);
    assert.match(a, /<p>Um texto da app\.<\/p>/);
    assert.match(a, /<a class="btn primary" href="https:\/\/app\.rendorium\.com\/\?criar=1">Criar conta grátis<\/a>/);
  });

  test('o aviso do fim: a caixa do escudo, no índice pelo título', async () => {
    const h = await ensaio();
    assert.match(h, /<aside class="seguranca" id="seguranca" aria-labelledby="t-seguranca">[\s\S]*<h2 id="t-seguranca">Antes de mudares<\/h2>\s*<p>Um aviso com o <a class="ref"/);
    assert.match(/<nav class="indice"[\s\S]*?<\/nav>/.exec(h)[0], /<li><a href="#seguranca">Antes de mudares<\/a><\/li>\n {4}<\/ol>/);
    const sem = await paginaGuia({ raiz: true, guia: { ...ENSAIO, aviso: null } }).text();
    assert.doesNotMatch(sem, /seguranca/, 'sem aviso, nem a caixa nem a linha do índice');
  });

  test('um bloco que cita uma fonte que o guia não tem falha alto', () => {
    const mau = { ...ENSAIO, intro: 'Com o {artigo 9.º|naoexiste}.' };
    assert.throws(() => paginaGuia({ raiz: true, guia: mau }), /sem entrada nas fontes: naoexiste/);
    assert.throws(() => paginaGuia({ raiz: true, guia: { ...ENSAIO, calculadora: null } }), /sem GUIA\.calculadora/);
  });

  test('a folha: os campos e os botões com alvo de dedo, os estados pela frente, e o hover só com rato', () => {
    assert.match(CSS_GUIA, /a\.btn,button\.btn\{[^}]*min-height:44px/);
    assert.match(CSS_GUIA, /\.campo input\{[^}]*min-height:48px;[^}]*font-size:16px/, 'a caixa com 48 e a letra de 16 (o iPhone não aproxima)');
    assert.match(CSS_GUIA, /\.req\{color:var\(--danger\)/);
    assert.match(CSS_GUIA, /\.campo input\[aria-invalid="true"\]\{border-color:var\(--danger\)/);
    assert.match(CSS_GUIA, /\.erro-campo,\.calc-erro\{[^}]*color:var\(--danger\)/);
    assert.match(CSS_GUIA, /\.calc-resultado\{[^}]*border:2px solid var\(--accent\)\}/, 'o resultado pelo contorno');
    assert.match(CSS_GUIA, /\.guia-item:has\(a:focus-visible\)\{outline:2px solid var\(--accent\)/, 'o foco no cartão da lista');
    assert.match(CSS_GUIA, /\.guia-item h2 a::after\{content:'';position:absolute;inset:0/, 'o cartão inteiro é a ligação');
    const semPortao = CSS_GUIA.replace(/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?\n\}/g, '');
    assert.doesNotMatch(semPortao, /:hover/, 'nenhum :hover fora do portão');
    // a escala da montra: só os tamanhos de letra da skill (B1)
    const tamanhos = new Set([...CSS_GUIA.matchAll(/font-size:(\d+)px/g)].map((m) => Number(m[1])));
    for (const t of tamanhos) assert.ok([12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72].includes(t), 'fora da escala: ' + t + 'px');
  });
});

describe('o «Guias» na montra e o mapa do sítio', () => {
  test('a montra leva aos guias pelo cabeçalho, pela gaveta e pelo rodapé, e o mapa do sítio tem-nos todos', async () => {
    const montra = await paginaLanding({ raiz: true }).text();
    assert.match(cabecalho(montra), /<a class="btn fantasma pequeno em-linha guias" href="\/guias">Guias<\/a>/);
    assert.match(cabecalho(montra), /<a href="\/guias"><span>Guias<\/span>/);
    assert.match(/<footer[\s\S]*?<\/footer>/.exec(montra)[0], /<a href="\/guias">Guias<\/a>/);
    assert.match(montra, /<section class="wrap guia-seccao" id="guia"/, 'o cartão do guia do IRS fica');
    const sm = await sitemapXml().text();
    for (const p of [CAMINHO_GUIAS, ...GUIAS.map((g) => CAMINHO_GUIAS + '/' + g.slug)]) assert.ok(sm.includes('<loc>https://rendorium.com' + p + '</loc>'), p);
  });
});
