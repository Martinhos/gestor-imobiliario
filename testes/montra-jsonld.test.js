// Os dados estruturados da montra (KAN-242): o que dizem às máquinas, e que
// nada do que dizem é inventado.
//
// A raiz da montra (rendorium.com) leva, num bloco application/ld+json como o
// dos guias, a Organization (quem somos), o WebSite e a WebApplication (a app),
// ligados por @id. A pré-visualização não leva nenhum, como não leva og nem
// canonical. O bloco é dados, não corre, e a CSP da página fica como estava.
// Desde o KAN-243 leva também o FAQPage, ligado aos outros por @id, com as
// perguntas frequentes que a montra mostra: o Google só aceita as que se leem
// na página, e este teste exige que cada pergunta e cada resposta dos dados
// estejam à letra no texto visível, pela mesma ordem, de 6 a 10.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paginaLanding } from '../worker/src/landing.js';
import { CSP_ESTRITA } from '../worker/src/lib/http.js';
import '../web/legal.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(AQUI, '..', 'web');

const RE_BLOCO = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;

/* A resposta da montra de uma vez, e os blocos de dados que ela leva.
   Recebe: op — as opções do paginaLanding. Devolve: {resposta, html, blocos}. */
async function montra(op) {
  const resposta = paginaLanding(op);
  const html = await resposta.text();
  return { resposta, html, blocos: [...html.matchAll(RE_BLOCO)].map((m) => m[1]) };
}

/* O texto que quem lê vê: sem scripts, sem estilos, sem marcas, com os espaços
   juntos e as entidades que a página escreve já desfeitas.
   Recebe: html. Devolve: o texto corrido. */
function textoVisivel(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ');
}

/* O @graph do bloco único da raiz. Recebe: blocos. Devolve: {dados, grafo}. */
function grafoDe(blocos) {
  assert.equal(blocos.length, 1, 'um só bloco de dados');
  const dados = JSON.parse(blocos[0]);
  assert.equal(dados['@context'], 'https://schema.org');
  assert.ok(Array.isArray(dados['@graph']) && dados['@graph'].length > 0, 'um @graph com nós');
  return { dados, grafo: dados['@graph'] };
}

/* A largura e a altura de um PNG, lidas do cabeçalho. Recebe: ficheiro (em
   web/). Devolve: {w, h}. */
function medidasDoPng(ficheiro) {
  const b = fs.readFileSync(path.join(WEB, ficheiro));
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const { html: HTML_RAIZ, blocos: BLOCOS_RAIZ, resposta: RESPOSTA_RAIZ } = await montra({ raiz: true });
const { grafo: GRAFO } = grafoDe(BLOCOS_RAIZ);
const por = (tipo) => GRAFO.filter((n) => n['@type'] === tipo);
const VISIVEL = textoVisivel(HTML_RAIZ);

describe('os dados estruturados da montra: o bloco', () => {
  test('na raiz há um só bloco, JSON válido, e o texto dele não fecha o script antes do tempo', () => {
    assert.equal(BLOCOS_RAIZ.length, 1);
    assert.doesNotThrow(() => JSON.parse(BLOCOS_RAIZ[0]));
    assert.ok(!BLOCOS_RAIZ[0].includes('<'), 'nenhum «<» por escapar dentro do bloco');
    assert.ok(!/<\/script/i.test(BLOCOS_RAIZ[0]));
    // o bloco está na cabeça, ao lado do canonical, e não no corpo
    const cabeca = HTML_RAIZ.slice(0, HTML_RAIZ.indexOf('</head>'));
    assert.ok(cabeca.includes('<script type="application/ld+json">'), 'na cabeça');
    assert.ok(cabeca.indexOf('rel="canonical"') < cabeca.indexOf('application/ld+json'));
  });

  test('na pré-visualização (fora da raiz) não há dados estruturados', async () => {
    const { html, blocos } = await montra({ raiz: false });
    assert.equal(blocos.length, 0);
    assert.ok(!html.includes('ld+json'));
    const sem = await montra();
    assert.equal(sem.blocos.length, 0, 'sem opções, o mesmo');
  });

  test('quem recusou ou aceitou o rasto recebe os mesmos dados', async () => {
    for (const escolha of ['sim', 'nao']) {
      const { blocos } = await montra({ raiz: true, escolha });
      assert.deepEqual(blocos, BLOCOS_RAIZ, escolha);
    }
  });

  test('a CSP da página fica a CSP_ESTRITA e o único script em linha é o bloco de dados', () => {
    assert.equal(RESPOSTA_RAIZ.headers.get('Content-Security-Policy'), CSP_ESTRITA);
    assert.ok(!/unsafe-inline/.test(CSP_ESTRITA));
    const emLinha = [...HTML_RAIZ.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]).filter((a) => !/\bsrc=/.test(a));
    assert.deepEqual(emLinha, [' type="application/ld+json"'], 'só o bloco de dados, que a CSP não corre');
    assert.ok(!/\sstyle=|\son[a-z]+=/i.test(HTML_RAIZ.replace(RE_BLOCO, '')), 'nem style= nem on…=');
  });
});

describe('os dados estruturados da montra: os tipos e as propriedades', () => {
  test('a Organization, o WebSite, a WebApplication e o FAQPage, um de cada', () => {
    for (const t of ['Organization', 'WebSite', 'WebApplication', 'FAQPage']) assert.equal(por(t).length, 1, t);
    assert.equal(GRAFO.length, 4, 'nenhum nó a mais');
  });

  test('FAQPage: ligado ao sítio, à app e a quem publica por @id, e com a âncora da secção que existe', () => {
    const f = por('FAQPage')[0];
    assert.equal(f['@id'], 'https://rendorium.com/#perguntas');
    assert.equal(f.url, f['@id']);
    assert.equal(f.inLanguage, 'pt-PT');
    assert.deepEqual(f.isPartOf, { '@id': por('WebSite')[0]['@id'] });
    assert.deepEqual(f.about, { '@id': por('WebApplication')[0]['@id'] });
    assert.deepEqual(f.publisher, { '@id': por('Organization')[0]['@id'] });
    assert.match(HTML_RAIZ, /<section [^>]*id="perguntas"/, 'a âncora leva à secção à vista');
  });

  test('cada nó tem um @id do domínio, único, e as referências por @id apontam para um nó que existe', () => {
    const ids = GRAFO.map((n) => n['@id']);
    for (const id of ids) assert.match(id, /^https:\/\/rendorium\.com\/#[a-z]+$/);
    assert.equal(new Set(ids).size, ids.length, 'ids únicos');
    const refs = [];
    JSON.stringify(GRAFO, (k, v) => {
      if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && v['@id']) refs.push(v['@id']);
      return v;
    });
    assert.ok(refs.length >= 3, 'o WebSite e a app apontam para a Organization');
    for (const r of refs) assert.ok(ids.includes(r), r + ' existe no grafo');
    for (const n of [por('WebSite')[0], por('WebApplication')[0]]) {
      assert.deepEqual(n.publisher, { '@id': por('Organization')[0]['@id'] }, n['@type']);
    }
  });

  test('Organization: nome, endereço, logótipo de pelo menos 112 px que existe, e o contacto público das páginas legais', () => {
    const o = por('Organization')[0];
    assert.equal(o.name, 'Rendorium');
    assert.equal(o.url, 'https://rendorium.com/');
    assert.equal(o.logo['@type'], 'ImageObject');
    const ficheiro = o.logo.url.replace('https://rendorium.com/', '');
    assert.ok(fs.existsSync(path.join(WEB, ficheiro)), 'o logótipo existe em web/');
    const { w, h } = medidasDoPng(ficheiro);
    assert.ok(w >= 112 && h >= 112, `${w}x${h}`);
    assert.deepEqual([o.logo.width, o.logo.height], [w, h], 'as medidas ditas são as do ficheiro');
    assert.equal(o.contactPoint['@type'], 'ContactPoint');
    assert.equal(o.contactPoint.email, globalThis.LEGAL.email, 'o email é o das páginas legais');
    assert.ok(o.contactPoint.contactType);
  });

  test('WebSite: nome e endereço da montra, em português de Portugal', () => {
    const s = por('WebSite')[0];
    assert.equal(s.name, 'Rendorium');
    assert.equal(s.url, 'https://rendorium.com/');
    assert.equal(s.inLanguage, 'pt-PT');
  });

  test('WebApplication: o que o Google pede (nome, categoria, sistema, oferta) e a descrição é a da página', () => {
    const a = por('WebApplication')[0];
    assert.equal(a.name, 'Rendorium');
    assert.equal(a.url, 'https://rendorium.com/');
    assert.equal(a.applicationCategory, 'BusinessApplication');
    assert.ok(a.operatingSystem, 'o sistema operativo');
    assert.equal(a.offers['@type'], 'Offer');
    assert.equal(a.offers.price, '0');
    assert.equal(a.offers.priceCurrency, 'EUR');
    assert.equal(a.isAccessibleForFree, true);
    const meta = /<meta name="description" content="([^"]*)">/.exec(HTML_RAIZ)[1];
    assert.equal(a.description, meta, 'a descrição dos dados é a que a página dá aos motores');
    assert.ok(a.image.startsWith('https://rendorium.com/'));
    const imagem = a.image.replace('https://rendorium.com/', '');
    assert.ok(fs.existsSync(path.join(WEB, imagem)), 'a imagem existe em web/');
  });
});

describe('os dados estruturados da montra: só o que a página diz', () => {
  test('o grátis e as funções dos dados estão no texto que se vê', () => {
    assert.match(VISIVEL, /Grátis, sem planos e sem meio de pagamento/);
    const a = por('WebApplication')[0];
    assert.ok(a.featureList.length >= 4);
    for (const f of a.featureList) assert.ok(VISIVEL.includes(f), `«${f}» está na página`);
    assert.equal(a.audience.audienceType.toLowerCase(), 'senhorios');
    assert.match(VISIVEL.toLowerCase(), /senhorios/);
  });

  test('nada inventado: sem avaliações, sem números de utilizadores, sem classificações', () => {
    const texto = BLOCOS_RAIZ[0];
    for (const proibido of ['aggregateRating', 'Review', 'ratingValue', 'reviewCount', 'userInteractionCount', 'interactionStatistic', 'award']) {
      assert.ok(!texto.includes(proibido), proibido);
    }
  });

  test('nada de dados pessoais: só o email público das páginas legais, e nenhum nome de pessoa', () => {
    const texto = BLOCOS_RAIZ[0];
    assert.deepEqual(texto.match(/[\w.+-]+@[\w-]+\.[\w.]+/g), [globalThis.LEGAL.email]);
    assert.ok(!texto.includes(globalThis.LEGAL.operador), 'o operador não vai nos dados');
    assert.ok(!/\bPerson\b|\btelephone\b|\baddress\b|\bfounder\b|\bvatID\b|\btaxID\b/.test(texto));
  });

  test('o FAQPage tem as perguntas e as respostas que se leem à letra na página', () => {
    const faqs = GRAFO.filter((n) => n['@type'] === 'FAQPage');
    assert.equal(faqs.length, 1, 'a montra tem perguntas à vista, e o FAQPage delas');
    for (const f of faqs) {
      assert.ok(f.mainEntity.length >= 6 && f.mainEntity.length <= 10, 'de 6 a 10 perguntas: ' + f.mainEntity.length);
      for (const q of f.mainEntity) {
        assert.equal(q['@type'], 'Question');
        assert.ok(VISIVEL.includes(q.name.replace(/\s+/g, ' ')), 'pergunta visível: ' + q.name);
        assert.equal(q.acceptedAnswer['@type'], 'Answer');
        assert.ok(VISIVEL.includes(q.acceptedAnswer.text.replace(/\s+/g, ' ')), 'resposta visível: ' + q.name);
      }
    }
  });

  test('as perguntas dos dados são as da secção, todas e pela mesma ordem, e nenhuma se repete', () => {
    const seccao = /<section [^>]*id="perguntas"[\s\S]*?<\/section>/.exec(HTML_RAIZ)[0];
    const visiveis = [...seccao.matchAll(/<details class="pergunta">\s*<summary><h3 class="pergunta-p">([^<]+)<\/h3>[\s\S]*?<p class="pergunta-r">([^<]+)<\/p>/g)]
      .map((m) => ({ p: m[1], r: m[2] }));
    const dados = por('FAQPage')[0].mainEntity.map((q) => ({ p: q.name, r: q.acceptedAnswer.text }));
    assert.deepEqual(dados, visiveis, 'a mesma lista, à letra');
    assert.equal(new Set(dados.map((q) => q.p)).size, dados.length, 'perguntas únicas');
  });
});
