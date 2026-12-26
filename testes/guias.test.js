// Os guias públicos: o registo (worker/src/guias/indice.js), a página /guias,
// o desenho de qualquer guia a partir dos dados (worker/src/guia-vista.js) e
// o «Guias» no cabeçalho da montra e dos guias.
//
// O que aqui se guarda: que o registo tem os guias pela ordem, cada um no seu
// endereço, e que o index.js os serve em qualquer host (um que não existe é
// um 404); que a página /guias mostra os quatro guias em destaque pela época
// do ano (KAN-254), um cartão cada, com a pesquisa à vista e a ligação para
// todos, o cabeçalho, o caminho, os metadados e os dados estruturados (só os
// destaques) só na raiz — a página com todos e a pesquisa por GET estão no
// testes/guias-todos.test.js; que cada guia
// leva o h1, o título e o caminho dos dados dele (Início › Guias › o nome
// curto); que os quatro blocos dos guias novos se desenham como a casa pede
// — a tabela (cartões no telemóvel), a calculadora sem JavaScript (o
// formulário GET, os valores lidos e calculados no servidor, o erro junto do
// campo, o dinheiro no formato da casa), a carta para copiar e o cartão da
// app —, desenhados de um guia de ensaio, para nada aqui depender do texto
// dos guias; e que o mapa do sítio os anuncia a todos.
//
// A carta para copiar (KAN-210, KAN-211, KAN-212): o aviso de que é uma
// proposta e a responsabilidade é de quem a envia, por cima da carta; a carta
// por blocos, como uma carta portuguesa (o nome e a morada juntos, a data, o
// registo, o assunto, a saudação, o corpo, o fecho e a assinatura); o botão
// «Copiar a carta» no canto, escondido até o /paginas/guia.js o mostrar; e o
// texto que esse guião leva para a área de transferência, corrido aqui com um
// DOM de ensaio. O texto da carta do guia «Atualizar a renda» fica palavra a
// palavra.
//
// A resposta curta e as perguntas frequentes (KAN-213): a resposta logo por
// baixo do h1, as perguntas numa parte numerada antes das fontes, cada uma
// num <details> que abre sem JavaScript, e o FAQPage só na raiz, com o texto
// sem as marcas das ligações; um guia sem elas desenha-se como antes, e os
// dois campos conferem-se ao desenhar.
//
// As ligações entre guias (KAN-225): o nome de outro guia no texto,
// {nome|/guias/<slug>}, leva a esse guia noutra aba, e um guia fora do
// registo falha ao desenhar.
//
// As respostas em lista (KAN-205): uma resposta que enumera vem em blocos
// (parágrafos e listas de factos), desenhada com a <ul> das partes dentro do
// <details>, e no FAQPage em texto corrido, sem marcas e com o texto todo; os
// blocos conferem-se ao desenhar; e nenhum guia diz «na Modelo 3» (é «no
// Modelo 3», o nome do modelo da declaração).
//
// A seta de voltar ao topo (KAN-217): uma ligação só em cada guia, para o
// <body id="topo">, antes do rodapé, sem JavaScript; a lista /guias, curta,
// sem ela; igual ao «Topo» da app (o desenho, os 44 px ao centro a 20 px do
// fundo, o fundo, o contorno, a sombra, o premido, o foco, a entrada e a
// saída); no CSS, à vista na regra de base (um motor sem as animações do
// scroll mostra-a sempre), escondida até aos 420 px de descida só dentro do
// @supports, o salto suave só para o #topo e sem «menos movimento».

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';
import { paginaGuia, paginaGuias, lerValor, lerCalculadora, CSS_GUIA, GUIA_IRS, CAMINHO_GUIAS, blocosDaMinuta, textoDaMinuta,
  AVISO_DA_MINUTA, GUIAO_GUIA, partesDaPagina, semLigacoes, textoDaResposta } from '../worker/src/guia-vista.js';
import { GUIAS, guiaPorSlug } from '../worker/src/guias/indice.js';
import { guiasEmDestaque, FIXOS, EPOCAS } from '../worker/src/guias/pesquisa.js';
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
      { minuta: { titulo: 'A carta ao inquilino', remetente: '[O teu nome]\n[A tua morada]', destinatario: '[Nome do inquilino]\n[Morada]',
        data: '[Localidade], [data]', saudacao: 'Caro [nome do inquilino],',
        corpo: ['A renda passa a [valor] € ([renda] € × 1,0256) a partir de [data], pelo {artigo 1.º|f1}.', 'Os restantes termos mantêm-se.'],
        fecho: 'Cumprimentos,', assinatura: '[Assinatura]' } },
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
// Recebe: h — o HTML. Devolve: o bloco da primeira carta para copiar.
const minutaDe = (h) => /<div class="minuta">[\s\S]*?\n {4}<\/div>/.exec(h)[0];
// Recebe: t — o valor de um atributo, escapado. Devolve: o texto que o browser lê.
const desescapar = (t) => t.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/* Corre o /paginas/guia.js (GUIAO_GUIA) num DOM de ensaio com uma carta: o
   botão, a pílula, o anúncio e as duas linhas de como se usa. Os relógios
   ficam guardados e correm-se à mão, pela ordem.
   Recebe: texto — o data-texto do botão; op — {area}: a função writeText
   (por omissão, uma que guarda o texto e cumpre), ou null para não haver
   área de transferência.
   Devolve: {botao, estado, anuncio, sem, com, escritos, relogios, tocar(),
   correr(ms)} — tocar() carrega no botão e espera pela área de
   transferência; correr(ms) corre os relógios ainda por correr com esse
   tempo. */
function correrGuiao(texto, op = {}) {
  const atributos = () => ({ a: {}, setAttribute(k, v) { this.a[k] = String(v); }, getAttribute(k) { return k in this.a ? this.a[k] : null; },
    removeAttribute(k) { delete this.a[k]; } });
  const estado = { ...atributos(), textContent: '' };
  const anuncio = { ...atributos(), textContent: '' };
  const sem = { hidden: false }, com = { hidden: true };
  const minuta = { querySelectorAll: (q) => (q === '.uso-sem-botao' ? [sem] : q === '.uso-com-botao' ? [com] : []) };
  const folha = { parentNode: minuta, querySelector: (q) => (q === '.minuta-estado' ? estado : q === '.minuta-anuncio' ? anuncio : null) };
  const ouvintes = {};
  const botao = { ...atributos(), hidden: true, parentNode: folha, addEventListener: (t, f) => { ouvintes[t] = f; } };
  botao.setAttribute('data-texto', texto);
  const escritos = [];
  const area = op.area === undefined ? (t) => { escritos.push(t); return Promise.resolve(); } : op.area;
  const navegador = area === null ? {} : { clipboard: { writeText: area } };
  const documento = { querySelectorAll: (q) => (q === '.minuta-copiar[data-texto]' ? [botao] : []) };
  const relogios = [];
  new Function('navigator', 'document', 'setTimeout', 'clearTimeout', GUIAO_GUIA)(navegador, documento,
    (f, ms) => { relogios.push({ f, ms, feito: false }); return relogios.length; },
    (id) => { if (relogios[id - 1]) relogios[id - 1].feito = true; });
  return {
    botao, estado, anuncio, sem, com, escritos, relogios,
    tocar: async () => { ouvintes.click(); await new Promise((r) => setImmediate(r)); },
    correr: (ms) => { for (const r of relogios.filter((x) => !x.feito && x.ms === ms)) { r.feito = true; r.f(); } },
  };
}

describe('o registo dos guias', () => {
  test('tem o do IRS e os dois novos, pela ordem, cada um no ficheiro com o nome do endereço', () => {
    assert.deepEqual(GUIAS.map((g) => g.slug), ['declarar-rendas', 'atualizar-a-renda', 'renda-moderada-e-rsaa', 'renda-em-atraso', 'recibos-de-renda', 'comunicar-o-contrato', 'acabar-o-contrato', 'arrendar-quartos', 'imi-e-aimi', 'simulador-irs-rendas', 'mais-valias-casa-arrendada']);
    assert.equal(GUIAS[0], GUIA_IRS);
    // os módulos da pesquisa (KAN-254) vivem na mesma pasta e não são guias
    const ficheiros = readdirSync(new URL('../worker/src/guias/', import.meta.url)).filter((f) => f !== 'indice.js' && !/^pesquisa/.test(f));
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
  // um dia fixo, para os destaques não dependerem do mês em que o teste corre
  const DIA = new Date('2026-12-09T12:00:00Z');
  const html = await paginaGuias({ raiz: true, guias: GUIAS, data: DIA }).text();
  const previa = await paginaGuias({ raiz: false, guias: GUIAS, data: DIA }).text();
  const DESTAQUES = guiasEmDestaque(GUIAS, DIA);
  // Recebe: h — o HTML. Devolve: os endereços dos cartões, pela ordem.
  const cartoesDe = (h) => [...h.matchAll(/<li class="guia-item" data-slug="([^"]+)">/g)].map((m) => m[1]);

  test('os quatro em destaque, pela ordem da época: o chapéu, o título, a descrição, a data e a ligação', () => {
    assert.equal(DESTAQUES.length, 4, 'controlo: quatro em destaque');
    const cartoes = html.match(/<li class="guia-item" data-slug="[^"]+">[\s\S]*?<\/li>/g);
    assert.equal(cartoes.length, 4, 'só os destaques, e não os ' + GUIAS.length);
    assert.deepEqual(cartoesDe(html), DESTAQUES.map((g) => g.slug), 'pela ordem dos destaques');
    DESTAQUES.forEach((g, i) => {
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

  test('a época escolhe os destaques: em abril os do IRS, fora de época os fixos; e o título não promete datas', async () => {
    const em = async (iso) => cartoesDe(await paginaGuias({ raiz: true, guias: GUIAS, data: new Date(iso) }).text());
    const abril = await em('2026-04-15T12:00:00Z');
    assert.deepEqual(abril, FIXOS.filter((s) => EPOCAS[s].includes(4)).slice(0, 4), 'abril: os da época, pela ordem dos fixos');
    assert.equal(abril[0], 'declarar-rendas', 'abril abre com a declaração');
    assert.deepEqual(await em('2026-03-15T12:00:00Z'), FIXOS.slice(0, 4), 'março não é época de nenhum: os quatro primeiros fixos');
    assert.deepEqual(await em('2026-12-09T12:00:00Z'), DESTAQUES.map((g) => g.slug));
    assert.ok(DESTAQUES[0].slug === 'atualizar-a-renda', 'em dezembro, atualizar a renda à frente');
    // a época muda à meia-noite de Lisboa (desde 29 de março, uma hora à frente de Greenwich)
    assert.deepEqual(await em('2026-03-31T23:30:00Z'), abril, 'às 00:30 de 1 de abril em Lisboa já é abril');
    const sec = /<section class="destaques" aria-labelledby="t-destaques">\s*<h2 class="seccao-tit" id="t-destaques">([^<]+)<\/h2>/.exec(html);
    assert.ok(sec, 'a secção dos destaques com o título');
    assert.equal(sec[1], 'Em destaque');
    assert.doesNotMatch(sec[1], /\d|prazo|mês|época|janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro/i,
      'a época escolhe, mas não se anuncia');
  });

  test('a pesquisa à vista no topo do conteúdo, com as sugestões, e «Ver todos os N guias»', () => {
    for (const h of [html, previa]) {
      const main = /<main[\s\S]*<\/main>/.exec(h)[0];
      const form = /<form class="pesquisa-guias na-pagina" role="search" action="\/guias\/todos" method="get" data-pesquisa-guias data-mes="12">[\s\S]*?<\/form>/.exec(main);
      assert.ok(form, 'o form por GET para a /guias/todos, com o mês de Lisboa');
      assert.ok(main.indexOf(form[0]) < main.indexOf('<section class="destaques"'), 'antes dos destaques');
      assert.ok(main.indexOf('</h1>') < main.indexOf(form[0]), 'depois do h1');
      assert.match(form[0], /<label class="so-leitor" for="pesquisa-campo">Pesquisar nos guias<\/label>/);
      assert.match(form[0], /<input type="search" name="q" id="pesquisa-campo" data-campo-guias placeholder="Ex: IMI, fiador, dezembro 2026" autocomplete="off" enterkeyhint="search" value="">/);
      assert.match(form[0], /<div class="pesquisa-sugestoes" id="pesquisa-sugestoes" data-sugestoes-guias hidden><\/div>/);
      assert.doesNotMatch(form[0], /type="hidden"|pesquisa-limpar/, 'nem campos escondidos nem o «×», que são da /guias/todos');
      assert.match(main, new RegExp('<p class="ver-todos"><a class="btn" href="/guias/todos"><span>Ver todos os ' + GUIAS.length + ' guias</span><svg class="i seguir"'));
      // na /guias não há lupa nem campo na gaveta: o campo já está à vista
      assert.doesNotMatch(cabecalho(h), /data-pesquisa-guias|class="lupa"/);
      assert.equal((h.match(/data-pesquisa-guias/g) || []).length, 1, 'um campo só');
    }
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
      DESTAQUES.map((x, i) => [i + 1, 'https://rendorium.com/guias/' + x.slug]), 'a lista dos dados tem só os destaques');
    assert.match(previa, /<meta name="robots" content="noindex,nofollow">/);
    assert.doesNotMatch(previa, /canonical|ld\+json|og:/, 'a pré-visualização não se apresenta como a original');
    assert.deepEqual(html.match(/<script\b[^>]*>/g), ['<script type="application/ld+json">', '<script src="/paginas/guias-pesquisa.js" defer>'],
      'só o guião da pesquisa, de fora e com defer');
    assert.doesNotMatch(html, /\sstyle=|<style|\son[a-z]+=/i);
  });

  test('sem a lista, falha alto (o index.js passa-a sempre)', () => {
    assert.throws(() => paginaGuias({ raiz: true }), /lista dos guias/);
  });
});

describe('cada guia, desenhado dos dados dele', () => {
  test('o h1, o título, a descrição e o caminho Início › Guias › o nome curto; o «Guias» sem ser a página atual', async () => {
    for (const g of GUIAS) {
      const h = await paginaGuia({ raiz: true, guia: g, guias: GUIAS }).text();
      const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      // no corpo, o % não parte da linha do número (KAN-308); o título e a descrição ficam com o espaço normal
      assert.ok(h.includes('<h1>' + esc(g.h1).replace(/(\d) %/g, '$1&nbsp;%') + '</h1>'), g.slug + ': o h1');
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
      const previa = await paginaGuia({ raiz: false, guia: g, guias: GUIAS }).text();
      assert.match(previa, /<meta name="robots" content="noindex,nofollow">/, g.slug + ': noindex fora da raiz');
      assert.doesNotMatch(previa, /rel="canonical"|ld\+json/, g.slug);
      assert.doesNotMatch(h + previa, /\sstyle=|<style|\son[a-z]+=/i, g.slug + ': nada que a CSP recuse');
    }
  });

  test('os guias novos levam a criar conta no cartão da app e no fecho, e nunca fora da app de produção', async () => {
    for (const g of GUIAS.slice(1)) {
      const h = await paginaGuia({ raiz: true, guia: g, guias: GUIAS }).text();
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
    assert.match(duas, /<tr role="row"><th scope="row" role="rowheader">2026<\/th><td role="cell" data-col="Taxa">25&nbsp;%<\/td><\/tr>/);
    assert.match(duas, /<td role="cell" data-col="Taxa"><a class="ref" href="https:\/\/diariodarepublica\.pt\/dr\/x" target="_blank" rel="noopener noreferrer">10&nbsp;%<\/a><\/td>/,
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

  test('a carta para copiar: o título, o aviso, como se usa, e cada [campo] realçado pela frente', async () => {
    const h = await ensaio();
    const m = minutaDe(h);
    assert.match(m, /<h3 class="minuta-tit" id="(min-\d+)">A carta ao inquilino<\/h3>[\s\S]*<div class="minuta-carta" role="group" aria-labelledby="\1">/);
    assert.match(m, /<p class="minuta-uso"><span class="uso-sem-botao">Seleciona e copia o texto<\/span><span class="uso-com-botao" hidden>Copia a carta com o botão ao canto<\/span> e troca o que está <mark class="preencher">\[entre parênteses retos\]<\/mark> pelos teus dados\.<\/p>/,
      'sem JavaScript diz para selecionar; com ele, fala do botão');
    assert.match(m, /<p class="carta-saudacao">Caro <span class="junto"><mark class="preencher">\[nome do inquilino\]<\/mark>,<\/span><\/p>/);
    assert.match(CSS_GUIA, /mark\.preencher\{[^}]*color:var\(--accent-text\);font-weight:600;[^}]*text-decoration:underline dotted/,
      'o realce pela tinta, pelo peso e pelo sublinhado, que o escuro forçado não tira');
  });

  test('o aviso da carta (KAN-210): é uma proposta e a responsabilidade é do senhorio, à vista antes da carta', async () => {
    const m = minutaDe(await ensaio());
    assert.equal(AVISO_DA_MINUTA.titulo, 'Esta carta é só uma proposta');
    assert.match(AVISO_DA_MINUTA.texto, /a partir da lei/);
    assert.match(AVISO_DA_MINUTA.texto, /Confirmar o texto e adaptá-lo ao teu caso, antes de a enviares, é sempre responsabilidade tua, como senhorio\./);
    const aviso = m.indexOf('<div class="nota minuta-aviso" role="note">');
    assert.ok(aviso > m.indexOf('minuta-tit') && aviso < m.indexOf('minuta-uso') && aviso < m.indexOf('minuta-folha'),
      'logo a seguir ao título, antes de como se usa e da carta');
    assert.match(m.slice(aviso), /^<div class="nota minuta-aviso" role="note">\s*<svg class="i aviso"[^>]*>[\s\S]*?<p class="nota-tit">Esta carta é só uma proposta<\/p>\s*<p>Foi escrita a partir da lei/,
      'na caixa das notas (o âmbar dos cuidados), com o título a 600 e o texto em letra de texto');
    assert.match(CSS_GUIA, /\.nota-tit\{font-weight:600;color:var\(--ink\)\}/);
  });

  test('a carta por blocos (KAN-211): o nome e a morada juntos, cada parte com o seu papel, e os campos sem partir mal', async () => {
    const m = minutaDe(await ensaio());
    const carta = /<div class="minuta-carta"[^>]*>([\s\S]*?)<\/div>/.exec(m)[1];
    assert.doesNotMatch(carta, /<div/, 'só <p> dentro da carta (as referências tiram-na pela primeira </div>)');
    const papeis = [...carta.matchAll(/<p(?: class="carta-([a-z]+)")?>/g)].map((x) => x[1] || 'corpo');
    assert.deepEqual(papeis, ['remetente', 'destinatario', 'data', 'saudacao', 'corpo', 'corpo', 'fecho', 'assinatura'],
      'pela ordem de uma carta; sem registo nem assunto, porque esta não os tem');
    assert.match(carta, /<p class="carta-remetente"><span class="junto"><mark class="preencher">\[O teu nome\]<\/mark><\/span><br><span class="junto"><mark class="preencher">\[A tua morada\]<\/mark><\/span><\/p>/,
      'o nome e a morada num bloco, em linhas seguidas');
    assert.match(carta, /<span class="junto">\(<mark class="preencher">\[renda\]<\/mark>&nbsp;€<\/span> × 1,0256\)/,
      'o € e o parêntese presos ao campo');
    assert.match(carta, /<span class="junto"><mark class="preencher">\[data\]<\/mark>,<\/span> pelo <a class="ref" href="https:\/\/diariodarepublica\.pt\/dr\/x"/,
      'a vírgula presa ao campo, e a referência em ligação');
    assert.match(carta, /a partir de <span class="junto">/);
    for (const r of [/\.carta-destinatario,\.carta-data,\.carta-saudacao\{margin-top:8px\}/, /\.carta-data\{text-align:right\}/,
      /\.carta-assunto\{font-weight:600\}/, /\.carta-assinatura\{margin-top:32px\}/,
      /@container \(min-width:480px\)\{\s*\.carta-destinatario\{margin-left:50%\}/,
      /\.minuta-folha\{position:relative;max-width:70ch;container-type:inline-size\}/,
      /\.minuta-carta \.junto\{display:inline-block;max-width:100%\}/]) {
      assert.match(CSS_GUIA, r);
    }
  });

  test('as partes da carta: a ordem, as que podem faltar, e uma que falta falha alto', () => {
    const base = ENSAIO.partes.find((p) => p.id === 'carta').blocos[0].minuta;
    assert.deepEqual(blocosDaMinuta(base).map((b) => b.papel), ['remetente', 'destinatario', 'data', 'saudacao', 'corpo', 'corpo', 'fecho', 'assinatura']);
    const toda = { ...base, registo: 'Carta registada', assunto: 'Assunto: a renda' };
    assert.deepEqual(blocosDaMinuta(toda).map((b) => b.papel).slice(2, 6), ['data', 'registo', 'assunto', 'saudacao']);
    for (const falta of ['remetente', 'destinatario', 'data', 'saudacao', 'fecho', 'assinatura']) {
      assert.throws(() => blocosDaMinuta({ ...base, [falta]: undefined }), new RegExp('sem ' + falta), falta);
    }
    assert.throws(() => blocosDaMinuta({ ...base, corpo: [] }), /sem corpo/);
    assert.throws(() => blocosDaMinuta({ ...base, assunto: '  ' }), /sem assunto/, 'uma parte opcional escrita vazia é um engano');
    assert.throws(() => blocosDaMinuta({ titulo: 'x', paragrafos: ['a'] }), /formato antigo/);
  });

  test('o texto que se copia: a carta em texto simples, um bloco por parágrafo, uma linha em branco entre blocos', () => {
    const base = ENSAIO.partes.find((p) => p.id === 'carta').blocos[0].minuta;
    assert.equal(textoDaMinuta(base), '[O teu nome]\n[A tua morada]\n\n[Nome do inquilino]\n[Morada]\n\n[Localidade], [data]\n\n' +
      'Caro [nome do inquilino],\n\nA renda passa a [valor] € ([renda] € × 1,0256) a partir de [data], pelo artigo 1.º.\n\n' +
      'Os restantes termos mantêm-se.\n\nCumprimentos,\n\n[Assinatura]', 'os [campos] como estão, a referência sem chavetas, espaços normais');
  });

  test('o botão de copiar (KAN-212): no canto, escondido sem JavaScript, com o nome e o texto da carta', async () => {
    const h = await ensaio();
    const m = minutaDe(h);
    const b = /<button class="minuta-copiar" type="button" hidden aria-label="Copiar a carta" data-texto="([^"]*)">(.*?)<\/button>/.exec(m);
    assert.ok(b, 'o botão, escondido por omissão, com o nome acessível');
    assert.equal(desescapar(b[1]), textoDaMinuta(ENSAIO.partes.find((p) => p.id === 'carta').blocos[0].minuta), 'leva o texto da carta');
    assert.match(b[2], /^<svg class="i copiar"[^>]*aria-hidden="true"[\s\S]*<svg class="i visto"/, 'o ícone de copiar e o visto que o troca');
    assert.match(m, /<\/button>\s*<span class="minuta-estado" aria-hidden="true"><\/span>\s*<span class="so-leitor minuta-anuncio" role="status" aria-live="polite"><\/span>\s*<div class="minuta-carta"/,
      'a pílula à vista e o anúncio para o leitor de ecrã, antes da carta');
    assert.match(h, /<link rel="stylesheet" href="\/paginas\/guia\.css">\n<script src="\/paginas\/guias-pesquisa\.js" defer><\/script>\n<script src="\/paginas\/guia\.js" defer><\/script>\n<\/head>/,
      'o guião, só com defer, depois do da pesquisa');
    const semCarta = await paginaGuia({ raiz: true, guia: { ...ENSAIO, partes: ENSAIO.partes.filter((p) => p.id !== 'carta') } }).text();
    assert.doesNotMatch(semCarta, /guia\.js/, 'um guia sem carta não carrega o guião');
    assert.doesNotMatch(await paginaGuia({ raiz: true }).text(), /guia\.js/, 'o do IRS também não');
    for (const r of [/\.minuta-copiar\{position:absolute;top:4px;right:4px;[^}]*width:44px;height:44px;[^}]*border-radius:8px/,
      /\.minuta-copiar\[hidden\]\{display:none\}/, /\.minuta-copiar:not\(\[hidden\]\) ~ \.minuta-carta > :first-child\{padding-right:40px\}/,
      /\.minuta-copiar\[data-estado="copiado"\]\{color:var\(--in\);border-color:var\(--in\)\}/,
      /\.minuta-copiar\[data-estado="falhou"\]\{color:var\(--danger\);border-color:var\(--danger\)\}/,
      /\.minuta-estado\[data-estado="copiado"\]\{color:var\(--in\);border-color:var\(--in\)\}/,
      /\.minuta-copiar:active\{transform:scale\(\.97\)\}/, /\.minuta-copiar:focus-visible\{outline:2px solid var\(--accent\)/,
      /@media\(prefers-reduced-motion:reduce\)\{[^}]*\.minuta-copiar:active\{transform:none\}[\s\S]*?\.minuta-copiar \.i,\.minuta-estado\{transform:none!important\}/]) {
      assert.match(CSS_GUIA, r);
    }
    assert.match(/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?\n\}/.exec(CSS_GUIA)[0], /\.minuta-copiar:hover:not\(\[data-estado\]\)\{/, 'o hover só no portão');
  });

  test('o guião copia o texto da carta, diz que copiou (à vista e ao leitor de ecrã) e volta ao normal', async () => {
    const texto = desescapar(/data-texto="([^"]*)"/.exec(minutaDe(await ensaio()))[1]);
    const g = correrGuiao(texto);
    assert.equal(g.botao.hidden, false, 'com área de transferência, o botão aparece');
    assert.equal(g.sem.hidden, true);
    assert.equal(g.com.hidden, false, 'e a linha de como se usa fala dele');
    await g.tocar();
    assert.deepEqual(g.escritos, [textoDaMinuta(ENSAIO.partes.find((p) => p.id === 'carta').blocos[0].minuta)], 'copiou a carta inteira, uma vez');
    assert.equal(g.botao.getAttribute('data-estado'), 'copiado');
    assert.equal(g.estado.textContent, 'Carta copiada');
    assert.equal(g.estado.getAttribute('data-visivel'), '');
    g.correr(60);
    assert.equal(g.anuncio.textContent, 'Carta copiada', 'o leitor de ecrã ouve-o');
    g.correr(2000);
    assert.equal(g.botao.getAttribute('data-estado'), null, 'volta ao normal ao fim de 2 s');
    assert.equal(g.estado.getAttribute('data-visivel'), null);
    g.correr(250);
    assert.equal(g.estado.textContent, '');
    assert.equal(g.anuncio.textContent, '');
  });

  test('o guião: sem área de transferência não mostra o botão; uma falha diz-se', async () => {
    const sem = correrGuiao('x', { area: null });
    assert.equal(sem.botao.hidden, true, 'sem navigator.clipboard, a carta fica para selecionar à mão');
    assert.equal(sem.sem.hidden, false);
    for (const area of [() => Promise.reject(new Error('negado')), () => { throw new Error('rebentou'); }]) {
      const g = correrGuiao('x', { area });
      await g.tocar();
      assert.equal(g.botao.getAttribute('data-estado'), 'falhou');
      assert.equal(g.estado.textContent, 'Não foi possível copiar. Seleciona o texto e copia-o à mão.');
      g.correr(60);
      assert.equal(g.anuncio.textContent, g.estado.textContent, 'e ouve-se');
      assert.ok(g.relogios.some((r) => r.ms === 5000), 'fica 5 s, para se ler');
    }
  });

  test('a carta do guia «Atualizar a renda»: o texto palavra a palavra, por blocos, e o guião na página', async () => {
    const g = guiaPorSlug('atualizar-a-renda');
    const acha = (bs) => (bs || []).map((b) => b.minuta || (b.grupo && acha(b.blocos))).find(Boolean);
    const m = g.partes.map((p) => acha(p.blocos) || (p.seccoes || []).map((x) => acha(x.blocos)).find(Boolean)).find(Boolean);
    assert.equal(textoDaMinuta(m), [
      '[O teu nome]\n[A tua morada completa]',
      '[Nome do inquilino]\n[Morada da casa arrendada]',
      '[Localidade], [data]',
      'Carta registada com aviso de receção',
      'Assunto: atualização anual da renda',
      '[Exmo. Senhor ou Exma. Senhora] [nome do inquilino],',
      'Ao abrigo do artigo 1077.º, n.º 2, do Código Civil, comunico a atualização anual da renda do contrato de ' +
        'arrendamento de [data do contrato], relativo a [morada da casa arrendada].',
      'O coeficiente de atualização para 2027 é de 1,0256, publicado no Aviso n.º 24199/2026/2, no Diário da ' +
        'República de 1 de outubro de 2026.',
      'A renda mensal passa de [renda atual] € para [renda nova] € ([renda atual] € × 1,0256, arredondado ao ' +
        'cêntimo de cima, como manda o artigo 25.º do NRAU), a partir da renda de [mês e ano].',
      'Os restantes termos do contrato mantêm-se.',
      'Com os melhores cumprimentos,',
      '[Assinatura de cada senhorio]',
    ].join('\n\n'));
    const { html } = await pedirPagina('https://rendorium.com/guias/atualizar-a-renda');
    assert.match(html, /<script src="\/paginas\/guia\.js" defer><\/script>/);
    assert.match(minutaDe(html), /<p class="nota-tit">Esta carta é só uma proposta<\/p>/);
    for (const slug of ['declarar-rendas', 'renda-moderada-e-rsaa']) {
      assert.doesNotMatch((await pedirPagina('https://rendorium.com/guias/' + slug)).html, /guia\.js/, slug + ' não tem carta');
    }
  });

  test('o cartão da app: a marca, o título, o texto e o «Criar conta grátis»', async () => {
    const h = await ensaio();
    const a = /<aside class="app-cartao"[\s\S]*?<\/aside>/.exec(h)[0];
    assert.match(a, /^<aside class="app-cartao" aria-labelledby="(app-\d+)">\s*<span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">(?:<path d="[^"]+"\/>){3}<\/svg><\/span>[\s\S]*<h3 id="\1">A app lembra-te<\/h3>/);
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

  test('uma ligação a uma secção do mesmo guia abre no mesmo separador, e uma secção que não existe falha alto', async () => {
    const h = await paginaGuia({ raiz: true, guia: guiaPorSlug('atualizar-a-renda') }).text();
    for (const id of ['contratos-antigos', 'renda-acessivel', 'contrato-novo', 'contrato-com-clausula']) {
      const a = new RegExp('<a class="ref" href="#' + id + '">[^<]+</a>').exec(h);
      assert.ok(a, 'a ligação para #' + id);
      assert.doesNotMatch(a[0], /target=|rel=/, 'dentro da página, sem o separador novo das fontes');
      assert.match(h, new RegExp('<section[^>]* id="' + id + '"'), 'a secção #' + id + ' existe na página');
    }
    assert.match(h, /E se o contrato diz mais, como 10&nbsp;%\?/);
    const mau = { ...ENSAIO, intro: 'Vê {a parte que falta|#nao-existe}.' };
    assert.throws(() => paginaGuia({ raiz: true, guia: mau }), /secção do guia ensaio que não existe: nao-existe/);
  });

  /* KAN-225: o nome de outro guia leva a esse guia, noutra aba, e o guia
     tem de estar no registo (uma ligação para um 404 falha ao desenhar). */
  test('uma ligação a outro guia abre noutra aba, e um guia que não está no registo falha alto', async () => {
    const com = (intro) => ({ ...ENSAIO, intro });
    const h = await paginaGuia({ raiz: true, guia: com('Vê o guia «{IRS das rendas|/guias/declarar-rendas}».'), guias: GUIAS }).text();
    assert.ok(h.includes('Vê o guia «<a class="ref" href="/guias/declarar-rendas" target="_blank" rel="noopener">IRS das rendas</a>».'),
      'a ligação no texto, para o endereço do guia, noutra aba');
    assert.throws(() => paginaGuia({ raiz: true, guia: com('Vê {o guia|/guias/nao-existe}.'), guias: GUIAS }),
      /guia que não existe no registo, citado no guia ensaio: nao-existe/);
    assert.throws(() => paginaGuia({ raiz: true, guia: com('Vê {o guia|/guias/declarar-rendas}.') }), /sem o registo dos guias/);
    assert.throws(() => paginaGuia({ raiz: true, guia: com('Vê {este guia|/guias/ensaio}.'), guias: [...GUIAS, ENSAIO] }), /liga a si próprio/);
    assert.throws(() => paginaGuia({ raiz: true, guia: com('Vê {o guia|/outro/declarar-rendas}.'), guias: GUIAS }), /mal escrita/);
    assert.equal(semLigacoes('O guia «{IRS das rendas|/guias/declarar-rendas}» e {o artigo|f1}.'), 'O guia «IRS das rendas» e o artigo.');
    // os guias publicados: cada nome de outro guia citado no texto é uma ligação para ele
    for (const [slug, nome, alvo] of [['recibos-de-renda', 'Renda moderada e RSAA', 'renda-moderada-e-rsaa'],
      ['comunicar-o-contrato', 'IRS das rendas', 'declarar-rendas'], ['comunicar-o-contrato', 'Recibos de renda', 'recibos-de-renda']]) {
      const p = await paginaGuia({ raiz: true, guia: guiaPorSlug(slug), guias: GUIAS }).text();
      assert.ok(p.includes(`O guia «<a class="ref" href="/guias/${alvo}" target="_blank" rel="noopener">${nome}</a>»`), slug + ': ' + nome);
    }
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

/* A resposta curta e as perguntas frequentes (KAN-213): o pedaço que os
   motores de busca e os modelos de linguagem citam. Um guia de ensaio com os
   dois campos, para o desenho não depender do texto dos guias. */
const PERGUNTAS_ENSAIO = [
  { p: 'Tenho de declarar?', r: 'Sim, pelo {artigo 1.º|f1}; vê {as contas|#contas}.' },
  { p: 'Quando declaro?', r: 'De abril a junho, pelo {artigo 2.º|f1}.' },
  { p: 'Quanto pago?', r: 'Uma taxa, pelo {artigo 3.º|f1}.' },
  { p: 'E a carta < 2 & "3"?', r: 'Uma resposta sem referências.' },
];
const ENSAIO_FAQ = { ...ENSAIO, resposta: 'A resposta curta, com o número e a regra do {artigo 9.º|f1}.', perguntas: PERGUNTAS_ENSAIO };
// Recebe: g — os dados de um guia; raiz — verdadeiro na raiz. Devolve: promessa do HTML.
const pagina = (g, raiz = true) => paginaGuia({ raiz, guia: g, guias: GUIAS }).text();
// Recebe: h — o HTML; tipo — o @type. Devolve: o nó dos dados estruturados com esse tipo, ou undefined.
const no = (h, tipo) => (dados(h) || []).find((x) => x['@type'] === tipo);

describe('a resposta curta e as perguntas frequentes (KAN-213)', () => {
  test('a resposta curta: logo por baixo do h1 e do parágrafo de baixo, antes da ficha, com a fonte em ligação', async () => {
    const h = await pagina(ENSAIO_FAQ);
    const i = h.indexOf('<p class="sub">O parágrafo de baixo.</p>\n  </div>');
    const r = h.indexOf('<section class="resposta" aria-labelledby="t-resposta">');
    assert.ok(i > 0 && r > i && r < h.indexOf('<dl class="ficha">'), 'entre a cabeça e a ficha');
    assert.match(h.slice(i, h.indexOf('<dl class="ficha">')), /^<p class="sub">O parágrafo de baixo\.<\/p>\n {2}<\/div>\n\n {2}<section class="resposta"[^>]*>\n {4}<p class="resposta-tit" id="t-resposta">Em resumo<\/p>\n {4}<p class="resposta-texto">A resposta curta, com o número e a regra do <a class="ref" href="https:\/\/diariodarepublica\.pt\/dr\/x" target="_blank" rel="noopener noreferrer">artigo 9\.º<\/a>\.<\/p>\n {2}<\/section>\n\n {2}$/);
  });

  test('as perguntas: uma parte numerada antes das fontes, no índice, cada uma num <details> que abre sem JavaScript', async () => {
    const h = await pagina(ENSAIO_FAQ);
    const indice = /<nav class="indice"[\s\S]*?<\/nav>/.exec(h)[0];
    assert.deepEqual([...indice.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]), ['contas', 'tabelas', 'carta', 'perguntas', 'fontes', 'seguranca']);
    assert.match(indice, /<li><a href="#perguntas">Perguntas frequentes<\/a><\/li>/);
    const parte = /<section class="bloco" id="perguntas" aria-labelledby="t-perguntas">[\s\S]*?<\/section>/.exec(h)[0];
    assert.match(parte, /<h2 id="t-perguntas"><span class="num" aria-hidden="true">4<\/span>Perguntas frequentes<\/h2>/);
    assert.match(h, /<h2 id="t-fontes"><span class="num" aria-hidden="true">5<\/span>As fontes oficiais<\/h2>/, 'as fontes passam a 5');
    assert.ok(h.indexOf('id="carta"') < h.indexOf('id="perguntas"') && h.indexOf('id="perguntas"') < h.indexOf('id="fontes"'));
    const itens = parte.match(/<details class="pergunta">[\s\S]*?<\/details>/g);
    assert.equal(itens.length, 4, 'uma por pergunta');
    assert.doesNotMatch(parte, /<details[^>]*\sopen/, 'fechadas: a pessoa abre a que procura');
    assert.match(itens[0], /^<details class="pergunta">\n {8}<summary><h3 class="pergunta-p">Tenho de declarar\?<\/h3><svg class="i abrir" [^>]*aria-hidden="true"[^>]*><path d="M6 9l6 6 6-6"\/><\/svg><\/summary>\n {8}<div class="pergunta-r"><p>Sim, pelo <a class="ref" href="https:\/\/diariodarepublica\.pt\/dr\/x" target="_blank" rel="noopener noreferrer">artigo 1\.º<\/a>; vê <a class="ref" href="#contas">as contas<\/a>\.<\/p><\/div>\n {6}<\/details>$/);
    assert.match(itens[3], /<h3 class="pergunta-p">E a carta &lt; 2 &amp; &quot;3&quot;\?<\/h3>/, 'a pergunta escapada');
    assert.doesNotMatch(parte, /<summary>(?:(?!<\/summary>)[\s\S])*<a\b/, 'nada clicável dentro do summary');
  });

  test('o FAQPage: só na raiz, com cada pergunta e a resposta como se leem, sem as marcas das ligações', async () => {
    const h = await pagina(ENSAIO_FAQ);
    const faq = no(h, 'FAQPage');
    assert.ok(faq, 'o FAQPage na raiz');
    assert.equal(faq.inLanguage, 'pt-PT');
    assert.equal(faq.url, 'https://rendorium.com/guias/ensaio#perguntas');
    assert.deepEqual(faq.mainEntity.map((q) => [q['@type'], q.name, q.acceptedAnswer['@type'], q.acceptedAnswer.text]), [
      ['Question', 'Tenho de declarar?', 'Answer', 'Sim, pelo artigo 1.º; vê as contas.'],
      ['Question', 'Quando declaro?', 'Answer', 'De abril a junho, pelo artigo 2.º.'],
      ['Question', 'Quanto pago?', 'Answer', 'Uma taxa, pelo artigo 3.º.'],
      ['Question', 'E a carta < 2 & "3"?', 'Answer', 'Uma resposta sem referências.'],
    ]);
    assert.equal(no(h, 'Article').abstract, 'A resposta curta, com o número e a regra do artigo 9.º.', 'a resposta curta é o resumo do artigo');
    const bloco = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(h)[1];
    assert.doesNotMatch(bloco, /</, 'o «<» da pergunta sai escapado no bloco');
    for (const x of faq.mainEntity) assert.doesNotMatch(x.name + x.acceptedAnswer.text, /[{}|]/, 'sem as marcas das referências');
    const previa = await pagina(ENSAIO_FAQ, false);
    assert.doesNotMatch(previa, /ld\+json|FAQPage/, 'fora da raiz, nada');
    assert.match(previa, /<section class="bloco" id="perguntas"/, 'mas as perguntas leem-se na mesma');
    assert.match(previa, /<section class="resposta"/);
  });

  test('um guia sem os campos novos desenha-se como antes: sem resposta, sem a parte e sem o FAQPage', async () => {
    const h = await pagina(ENSAIO);
    assert.doesNotMatch(h, /class="resposta"|id="perguntas"|class="pergunta"|FAQPage|"abstract"/);
    assert.equal(partesDaPagina(ENSAIO), ENSAIO.partes, 'as mesmas partes');
    assert.match(h, /<h2 id="t-fontes"><span class="num" aria-hidden="true">4<\/span>/);
    const so = await pagina({ ...ENSAIO, resposta: 'Só a resposta, pelo {artigo 1.º|f1}.' });
    assert.match(so, /class="resposta"/);
    assert.doesNotMatch(so, /id="perguntas"|FAQPage/, 'a resposta sem perguntas');
    const sem = await pagina({ ...ENSAIO, perguntas: PERGUNTAS_ENSAIO });
    assert.doesNotMatch(sem, /class="resposta"|"abstract"/, 'as perguntas sem resposta');
    assert.ok(no(sem, 'FAQPage'));
  });

  test('os campos conferem-se ao desenhar: cada falha diz o que está mal', () => {
    const mau = (extra) => () => paginaGuia({ raiz: true, guia: { ...ENSAIO_FAQ, ...extra } });
    const q = (p, r = 'Uma resposta.') => ({ p, r });
    assert.throws(mau({ resposta: '  ' }), /ensaio: a resposta curta está vazia/);
    assert.throws(mau({ perguntas: PERGUNTAS_ENSAIO.slice(0, 3) }), /de 4 a 8 \(tem 3\)/);
    assert.throws(mau({ perguntas: Array.from({ length: 9 }, (_, i) => q('Pergunta ' + i + '?')) }), /de 4 a 8 \(tem 9\)/);
    assert.throws(mau({ perguntas: [...PERGUNTAS_ENSAIO.slice(0, 3), q('Sem ponto de interrogação')] }), /acaba em «\?»/);
    assert.throws(mau({ perguntas: [...PERGUNTAS_ENSAIO.slice(0, 3), q('Pelo {artigo 1.º|f1}?')] }), /sem referências/);
    assert.throws(mau({ perguntas: [...PERGUNTAS_ENSAIO.slice(0, 3), q('Outra?', ' ')] }), /sem resposta: Outra\?/);
    assert.throws(mau({ perguntas: [...PERGUNTAS_ENSAIO.slice(0, 3), q('Quanto pago?')] }), /repetida: Quanto pago\?/);
    assert.throws(mau({ perguntas: [...PERGUNTAS_ENSAIO.slice(0, 3), q('Outra?', 'Com a {fonte|naoexiste}.')] }), /sem entrada nas fontes: naoexiste/);
    assert.throws(mau({ partes: [{ id: 'perguntas', titulo: 'Já há', blocos: [{ p: 'x' }] }, ...ENSAIO.partes] }), /chave das perguntas: perguntas/);
    assert.equal(semLigacoes('O {artigo 1.º|f1} e {a parte|#contas}.'), 'O artigo 1.º e a parte.');
  });

  // uma resposta que enumera: o parágrafo que apresenta a lista, a lista, e o que vem depois
  const EM_LISTA = { p: 'Quem paga?', r: [
    { p: 'Paga quem cumpre as duas condições ({artigo 4.º|f1}):' },
    { info: ['Tem a casa arrendada.', 'Recebe a renda em {as contas|#contas}.'] },
    { p: 'O resto está no {artigo 5.º|f1}.' },
  ] };
  const ENSAIO_LISTA = { ...ENSAIO_FAQ, perguntas: [...PERGUNTAS_ENSAIO.slice(0, 3), EM_LISTA] };

  test('uma resposta em lista (KAN-205): os parágrafos e a <ul> das partes dentro do <details>, com as referências', async () => {
    const h = await pagina(ENSAIO_LISTA);
    const itens = h.match(/<details class="pergunta">[\s\S]*?<\/details>/g);
    assert.match(itens[0], /<div class="pergunta-r"><p>Sim, pelo /, 'uma resposta de um texto continua um parágrafo só, como era');
    const r = /<div class="pergunta-r">([\s\S]*?)<\/div>\n {6}<\/details>/.exec(itens[3])[1];
    const DR = '<a class="ref" href="https://diariodarepublica.pt/dr/x" target="_blank" rel="noopener noreferrer">';
    const PONTO = '<span class="ponto" aria-hidden="true"></span>';
    assert.equal(r, '\n          <p>Paga quem cumpre as duas condições (' + DR + 'artigo 4.º</a>):</p>' +
      '\n          <ul class="lista info">' +
      '\n      <li>' + PONTO + '<span>Tem a casa arrendada.</span></li>' +
      '\n      <li>' + PONTO + '<span>Recebe a renda em <a class="ref" href="#contas">as contas</a>.</span></li>' +
      '\n    </ul>' +
      '\n          <p>O resto está no ' + DR + 'artigo 5.º</a>.</p>\n        ');
    assert.doesNotMatch(itens[3], /\sstyle=|\son[a-z]+=/i, 'nada que a CSP recuse');
  });

  test('uma resposta em lista no FAQPage: o texto todo, corrido, pela ordem e sem as marcas', async () => {
    const h = await pagina(ENSAIO_LISTA);
    const texto = no(h, 'FAQPage').mainEntity[3].acceptedAnswer.text;
    assert.equal(texto, 'Paga quem cumpre as duas condições (artigo 4.º): Tem a casa arrendada. Recebe a renda em as contas. ' +
      'O resto está no artigo 5.º.');
    assert.equal(textoDaResposta(EM_LISTA.r), texto);
    assert.equal(textoDaResposta('Um {texto|f1} só.'), 'Um texto só.', 'uma resposta de um texto fica como era');
  });

  test('os blocos de uma resposta em lista conferem-se ao desenhar: cada falha diz o que está mal', () => {
    const com = (r) => () => paginaGuia({ raiz: true, guia: { ...ENSAIO_FAQ, perguntas: [...PERGUNTAS_ENSAIO.slice(0, 3), { p: 'Quem paga?', r }] } });
    const lista = { info: ['Uma.', 'Duas.'] };
    assert.throws(com([]), /sem resposta: Quem paga\?/, 'uma lista de blocos vazia');
    assert.throws(com([lista]), /começa por um parágrafo/);
    assert.throws(com([{ p: 'Sem dois pontos.' }, lista]), /acabado em «:»/);
    assert.throws(com([{ p: 'Uma só:' }, { info: ['Uma.'] }]), /duas linhas ou mais/);
    assert.throws(com([{ p: 'Linhas:' }, { info: ['Uma.', ''] }]), /duas linhas ou mais, nenhuma vazia/);
    assert.throws(com([{ p: 'Linhas:' }, { info: ['Uma.', 'Sem ponto'] }]), /acaba em ponto: Sem ponto/);
    assert.throws(com([{ p: 'Pode:' }, { sim: ['Uma.', 'Duas.'] }]), /é \{p\} ou \{info\}/, 'o visto das deduções não serve numa resposta');
    assert.throws(com([{ p: 'Dois:', info: ['Uma.', 'Duas.'] }]), /é \{p\} ou \{info\}/, 'um bloco de um tipo só');
    assert.throws(com([{ p: ' ' }]), /parágrafo vazio/);
    assert.throws(com([{ p: 'Com a {fonte|naoexiste}:' }, lista]), /sem entrada nas fontes: naoexiste/);
    assert.doesNotThrow(com([{ p: 'Linhas:' }, lista, { p: 'Fim.' }]));
  });

  test('a folha: a resposta em lista com o espaço da casa entre os blocos e as linhas mais juntas', () => {
    assert.match(CSS_GUIA, /\.pergunta-r\{[^}]*display:flex;flex-direction:column;gap:12px\}/);
    assert.match(CSS_GUIA, /\.pergunta-r \.lista\{gap:8px\}/);
  });

  test('os guias publicados: as respostas que enumeram são listas, e o FAQPage leva o texto todo de cada uma', async () => {
    const listas = {};
    for (const g of GUIAS.filter((x) => x.perguntas)) {
      listas[g.slug] = 0;
      const h = await pagina(g);
      const faq = no(h, 'FAQPage').mainEntity;
      const respostas = h.match(/<div class="pergunta-r">[\s\S]*?<\/div>\n {6}<\/details>/g);
      g.perguntas.forEach((q, i) => {
        const pedacos = typeof q.r === 'string' ? [q.r] : q.r.flatMap((b) => (b.info ? b.info : [b.p]));
        const texto = faq[i].acceptedAnswer.text;
        assert.equal(texto, pedacos.map(semLigacoes).join(' '), g.slug + ': ' + q.p);
        assert.doesNotMatch(texto, /[{}|<>]|^- |\n/, g.slug + ': sem marcas nem quebras');
        if (typeof q.r !== 'string') {
          listas[g.slug]++;
          const n = q.r.filter((b) => b.info).reduce((s, b) => s + b.info.length, 0);
          assert.equal((respostas[i].match(/<li>/g) || []).length, n, g.slug + ': uma <li> por linha: ' + q.p);
          assert.match(respostas[i], /<ul class="lista info">/, g.slug + ': ' + q.p);
        } else assert.doesNotMatch(respostas[i], /<ul/, g.slug + ': ' + q.p);
      });
    }
    // as oito que enumeram (KAN-205-1): quatro no do IRS, uma no «Atualizar a renda», três no «Renda moderada e RSAA»
    assert.deepEqual([listas['declarar-rendas'], listas['atualizar-a-renda'], listas['renda-moderada-e-rsaa']], [4, 1, 3],
      'as respostas em lista');
  });

  test('nenhum guia diz «na Modelo 3»: é «no Modelo 3», ou «da declaração Modelo 3» (KAN-213-1, KAN-205-2)', async () => {
    for (const g of GUIAS) {
      const h = await pagina(g);
      // o texto como se lê, com os espaços inquebráveis e finos como espaços e as linhas juntas
      const lido = h.replace(/<[^>]+>/g, ' ').replace(/[\s  ]+/g, ' ');
      assert.doesNotMatch(lido, /(?<![\p{L}])(a|na|da|à|pela|numa|uma|desta|dessa) Modelo 3/iu, g.slug);
      if (g === GUIA_IRS) {
        assert.match(lido, /declara-las no IRS desse ano, no Modelo 3, com o Anexo F/, 'em «Tens de declarar?»');
        assert.match(lido, /no Modelo 3, com o Anexo F \( artigo 57\.º do Código do IRS/, 'em «Em resumo»');
        assert.match(lido, /instruções do rosto do Modelo 3/);
      }
    }
  });

  test('uma ligação para as perguntas, de qualquer parte do guia, leva à parte delas', async () => {
    const h = await pagina({ ...ENSAIO_FAQ, intro: 'Tens as dúvidas mais comuns em {perguntas frequentes|#perguntas}.' });
    assert.match(h, /<a class="ref" href="#perguntas">perguntas frequentes<\/a>/);
    assert.throws(() => paginaGuia({ raiz: true, guia: { ...ENSAIO, intro: 'Vê {as perguntas|#perguntas}.' } }), /que não existe: perguntas/,
      'sem perguntas, a parte não existe');
  });

  test('os guias publicados: a resposta curta e de 4 a 8 perguntas, as mesmas no FAQPage', async () => {
    // os três: o do IRS (com o KAN-205), o «Atualizar a renda» e o «Renda moderada e RSAA»
    for (const slug of ['declarar-rendas', 'atualizar-a-renda', 'renda-moderada-e-rsaa', 'renda-em-atraso', 'recibos-de-renda', 'comunicar-o-contrato', 'acabar-o-contrato', 'arrendar-quartos', 'imi-e-aimi', 'simulador-irs-rendas', 'mais-valias-casa-arrendada']) assert.ok(guiaPorSlug(slug).perguntas, slug + ': as perguntas');
    for (const g of GUIAS.filter((x) => x.perguntas || x.resposta)) {
      assert.ok(typeof g.resposta === 'string' && g.resposta.length > 100, g.slug + ': a resposta curta');
      assert.ok(g.perguntas.length >= 4 && g.perguntas.length <= 8, g.slug + ': ' + g.perguntas.length + ' perguntas');
      const h = await pagina(g);
      const faq = no(h, 'FAQPage');
      assert.deepEqual(faq.mainEntity.map((x) => x.name), g.perguntas.map((x) => x.p), g.slug);
      for (const x of faq.mainEntity) assert.doesNotMatch(x.name + x.acceptedAnswer.text, /[{}|]/, g.slug + ': ' + x.name);
      assert.equal((h.match(/<details class="pergunta">/g) || []).length, g.perguntas.length, g.slug + ': uma por pergunta na página');
      assert.ok(h.indexOf('class="resposta"') < h.indexOf('<dl class="ficha">'), g.slug + ': a resposta por baixo do h1');
      const ultima = /<section class="bloco" id="([a-z-]+)"[^>]*>(?![\s\S]*<section class="bloco")/.exec(h)[1];
      assert.equal(ultima, 'fontes', g.slug + ': as fontes continuam a fechar o guia');
    }
  });

  test('a folha: a linha da pergunta com alvo de dedo, aberta pela frente e pela forma, e o movimento com menos movimento', () => {
    assert.match(CSS_GUIA, /\.pergunta summary\{[^}]*min-height:48px/, 'o alvo de dedo');
    assert.match(CSS_GUIA, /\.pergunta summary::-webkit-details-marker\{display:none\}/);
    assert.match(CSS_GUIA, /\.pergunta summary::marker\{content:''\}/);
    assert.match(CSS_GUIA, /\.pergunta summary:active,\.pergunta\[open\] summary\{color:var\(--accent-text\)\}/, 'aberta e premida, a tinta da marca');
    assert.match(CSS_GUIA, /\.pergunta\[open\] \.i\.abrir\{transform:rotate\(180deg\)/, 'o chevron vira');
    assert.match(CSS_GUIA, /\.pergunta summary:focus-visible\{outline:2px solid var\(--accent\)/, 'o foco à vista');
    assert.match(CSS_GUIA, /\.resposta-tit\{[^}]*color:var\(--accent-text\)/, 'o rótulo da resposta pela frente');
    assert.match(CSS_GUIA, /\.resposta\{[^}]*border:1px solid/, 'o contorno à volta toda');
    const menos = /@media\(prefers-reduced-motion:reduce\)\{[\s\S]*?\n\s*\.pergunta\[open\] \.pergunta-r\{animation:pergunta-funde[^}]*\}\}/.exec(CSS_GUIA);
    assert.ok(menos, 'com menos movimento, só a opacidade');
    assert.match(menos[0], /\.pergunta \.i\.abrir\{transition:none\}/);
    assert.match(CSS_GUIA, /@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*?\.pergunta summary:hover\{color:var\(--accent-text\)\}/);
  });
});

describe('a seta de voltar ao topo (KAN-217)', () => {
  const SETA = '<a class="topo-seta" href="#topo">';
  // a regra de base de um seletor (a primeira que começa por ele)
  const regra = (sel) => { const i = CSS_GUIA.indexOf('\n' + sel + '{'); return i < 0 ? null : CSS_GUIA.slice(i + 1, CSS_GUIA.indexOf('}', i) + 1); };

  test('cada guia (e um que venha) leva uma seta só, entre o </main> e o rodapé, para o <body id="topo">', async () => {
    const QA = '<div id="pilula-de-ensaio"></div>';
    for (const g of [...GUIAS, ENSAIO]) {
      for (const raiz of [true, false]) {
        const h = await paginaGuia({ raiz, guia: g, qa: QA, guias: GUIAS }).text();
        assert.equal(h.split(SETA).length - 1, 1, g.slug + ': uma seta só');
        const ids = [...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        assert.equal(ids.filter((x) => x === 'topo').length, 1, g.slug + ': o alvo existe, uma vez');
        assert.match(h, /<\/head><body id="topo">/, g.slug + ': o alvo é o princípio da página');
        assert.match(h, /<\/main>\n<a class="topo-seta" href="#topo"><svg class="i subir" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="[^"]+"\/><\/svg><span class="so-leitor">Voltar ao topo<\/span><\/a>\n<footer class="wrap rodape">/,
          g.slug + ': a seta, com o rótulo para o leitor de ecrã, filha do <body>, entre o </main> e o rodapé');
        assert.ok(h.endsWith('</footer>\n' + QA + '</body></html>'), g.slug + ': a pílula do QA continua logo a seguir ao rodapé');
        assert.doesNotMatch(h, /\sstyle=|<style|\son[a-z]+=/i, g.slug + ': nada que a CSP recuse');
        // a seta não traz JavaScript: o da pesquisa vai em todas (KAN-254), e só a página com a carta carrega o guia.js
        const scripts = (h.match(/<script\b[^>]*>/g) || []).filter((s) => !s.includes('application/ld+json'));
        const pesquisa = '<script src="/paginas/guias-pesquisa.js" defer>';
        assert.deepEqual(scripts, h.includes('<div class="minuta">') ? [pesquisa, '<script src="/paginas/guia.js" defer>'] : [pesquisa], g.slug);
      }
    }
  });

  test('a página /guias é curta (um cartão por guia) e não a leva', async () => {
    const h = await paginaGuias({ raiz: true, guias: GUIAS }).text();
    assert.ok(!h.includes('topo-seta'));
    assert.match(h, /<\/main>\n<footer class="wrap rodape">/);
  });

  test('igual ao «Topo» da app: o mesmo desenho, 44 px ao centro a 20 px do fundo, o fundo, o contorno, a sombra, o premido e o foco', async () => {
    const GUIA_HTML = await paginaGuia({ raiz: true, guia: GUIAS[0] }).text();
    const app = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
    const estilos = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    // o desenho: a mesma seta com haste, a 20 px e traço 2
    const dApp = /<button class="totop" id="toTop"[^>]*><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"[^>]*><path d="([^"]+)"\/><\/svg><\/button>/.exec(app);
    assert.ok(dApp, 'o «Topo» da app (index.html:#toTop) com o SVG de 20 px e traço 2');
    assert.ok(GUIA_HTML.includes(`<a class="topo-seta" href="#topo"><svg class="i subir" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${dApp[1]}"/></svg>`),
      'o mesmo caminho do SVG da app');
    assert.match(CSS_GUIA, /\n\.topo-seta \.i\{width:20px;height:20px;stroke-width:2\}/);
    // a caixa: as mesmas medidas, cores e sombra da .totop
    const totop = /\n\.totop\{([^}]*)\}/.exec(estilos)[1];
    for (const p of ['width:44px;height:44px', 'bottom:calc(20px + var(--inset-bottom))', 'border-radius:50%', 'border:1px solid var(--line)',
      'background:var(--card)', 'color:var(--ink)', 'box-shadow:0 8px 22px rgba(0,0,0,.24)', 'left:50%']) assert.ok(totop.includes(p), 'a .totop da app ainda tem ' + p);
    const base = regra('.topo-seta');
    assert.ok(base, 'a regra de base');
    assert.match(base, /position:fixed/);
    assert.match(base, /left:0;right:0;margin-inline:auto/, 'ao centro do ecrã, como a app');
    assert.match(base, /bottom:calc\(20px \+ var\(--inset-bottom\)\)/, 'a 20 px do fundo, por cima da área segura (a da APK também, KAN-223)');
    assert.match(base, /width:44px;height:44px;border-radius:50%/, 'alvo de 44 px, redonda');
    assert.match(base, /border:1px solid var\(--line\);background:var\(--card\);color:var\(--ink\);box-shadow:var\(--sombra-topo\)/,
      'o fundo, o contorno, a tinta e a sombra da app; o estado pela frente (a seta na tinta)');
    assert.match(CSS_GUIA, /--sombra-topo:0 8px 22px rgba\(0,0,0,\.24\)/, 'a sombra da .totop');
    assert.match(CSS_GUIA, /--medio:\.2s;/);
    assert.match(CSS_GUIA, /--curva:cubic-bezier\(\.22,1,\.36,1\);--curva-sai:cubic-bezier\(\.4,0,1,1\);/, 'as curvas da app (estilos.css :root)');
    assert.match(estilos, /--curva:cubic-bezier\(\.22,1,\.36,1\); --curva-entra:cubic-bezier\(0,0,\.2,1\);\n\s*--curva-sai:cubic-bezier\(\.4,0,1,1\);/, 'a app ainda tem estas curvas');
    assert.doesNotMatch(base, /opacity:0|visibility:hidden|display:none/, 'a regra de base mostra a seta: um motor sem suporte não a esconde');
    assert.doesNotMatch(base, /transition:all/);
    assert.match(base, /transition:opacity var\(--medio\) var\(--curva\),transform var\(--medio\) var\(--curva\),/, 'entra como a .totop.on');
    // o premido e o foco da app
    assert.match(estilos, /\.totop:active\{transform:translateX\(-50%\) scale\(\.94\)\}/);
    assert.match(CSS_GUIA, /\n\.topo-seta:active\{transform:scale\(\.94\);background:var\(--press\)\}/);
    assert.match(CSS_GUIA, /\n\.topo-seta:focus-visible\{outline:2px solid var\(--accent\);outline-offset:2px\}/, 'o anel da app');
    assert.ok(!CSS_GUIA.includes('.topo-seta:hover'), 'sem hover, como a .totop');
    assert.ok(!/qa-pilula[^{]*\.topo-seta/.test(CSS_GUIA), 'ao centro não se cruza com a pílula do dev: nenhuma regra a muda de lado');
    assert.match(CSS_GUIA, /body:has\(> \.topo-seta\) \.rodape\{padding-bottom:calc\(80px \+ var\(--inset-bottom\)\)\}/,
      'o rodapé ganha folga para a seta pousar no vazio no fim da página');
    assert.match(CSS_GUIA, /@media print\{\.topo-seta\{display:none\}\}/);
  });

  test('o CSS: escondida até aos 420 px de descida (os da app), dentro do @supports, com a entrada e a saída da app', () => {
    const app = readFileSync(new URL('../web/app/componentes.js', import.meta.url), 'utf8');
    assert.match(app, /getElementById\('toTop'\);if\(b\)b\.classList\.toggle\('on',window\.scrollY>420\)/, 'a app mostra o «Topo» aos 420 px');
    assert.match(CSS_GUIA, /@property --descido\{syntax:'<integer>';inherits:false;initial-value:0\}/);
    const sup = /@supports \(animation-timeline:scroll\(\)\)\{[\s\S]*?\n\}/.exec(CSS_GUIA);
    assert.ok(sup, 'o @supports');
    assert.match(sup[0], /body\{animation:descido steps\(1,end\) both;animation-timeline:scroll\(root\);animation-range:0 420px\}/,
      'o timeline depois do atalho animation, que o repõe; o degrau aos 420 px');
    const escondida = /@container style\(--descido:0\)\{\s*\.topo-seta\{([^}]*)\}/.exec(sup[0]);
    assert.ok(escondida, 'escondida só enquanto --descido é 0');
    assert.match(escondida[1], /opacity:0/);
    assert.match(escondida[1], /visibility:hidden/, 'escondida também do toque e do Tab');
    assert.match(escondida[1], /transform:scale\(\.9\)/, 'o resto de escala da .totop, nunca scale(0)');
    assert.match(escondida[1], /transition:opacity var\(--medio\) var\(--curva-sai\),transform var\(--medio\) var\(--curva-sai\),/, 'sai como a .totop');
    assert.match(escondida[1], /visibility 0s var\(--medio\)\s*$/, 'a saída esvai-se antes de a visibility mudar');
    // as outras regras que escondem a seta vivem todas no @supports
    const fora = CSS_GUIA.replace(sup[0], '');
    assert.doesNotMatch(fora, /\.topo-seta\{[^}]*(opacity:0|visibility:hidden)/);
  });

  test('o CSS: menos movimento sem escala, o salto suave só para o #topo e sem «menos movimento»', () => {
    assert.match(CSS_GUIA, /@media\(prefers-reduced-motion:reduce\)\{\.topo-seta,\.topo-seta:active\{transform:none\}\}/);
    const suaves = CSS_GUIA.match(/[^\n]*scroll-behavior:smooth[^\n]*/g);
    assert.deepEqual(suaves, ['@media(prefers-reduced-motion:no-preference){html:has(#topo:target){scroll-behavior:smooth}}'],
      'uma página aberta com âncora (#calculadora, #perguntas) não desliza desde o topo');
  });
});
