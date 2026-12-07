// O texto dos guias sem a família de «caber» (KAN-241). O Martinho, no
// simulador do IRS das rendas: «Nos guias dizes muitas vezes que alguma
// coisa cabe. Não faz sentido. Diz que não se aplica ou assim. Dizer que não
// cabe é óbvio que foi AI».
//
// O que aqui se guarda: que nenhuma forma de «caber» (cabe, cabem, caber,
// coube, couber, caiba…) está no texto que a pessoa lê — a página de cada
// guia do registo, com os dados estruturados das perguntas frequentes, a
// lista /guias e os resultados dos dois simuladores, com entradas que passam
// pelos ramos dos rótulos da tabela das opções (a taxa geral por ser a única,
// a duração num período e com a renovação no ano, a renda moderada, uma opção
// a que o contrato tem direito mas que não ganha, o arrendamento não
// habitacional, o RSAA) e pelas notas do mínimo de existência das
// mais-valias. O texto lê-se do HTML desenhado: os comentários do código não
// entram. As citações à letra das fontes vão no texto entre aspas
// angulares, «…», e saem antes da procura: são da lei, e a lei pode dizer
// «caber». As palavras que só começam da mesma maneira («cabeça»,
// «cabeçalho») não contam: a procura pede o fim da palavra.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { paginaGuia, paginaGuias } from '../worker/src/guia-vista.js';
import { GUIAS, guiaPorSlug } from '../worker/src/guias/indice.js';

// a família de «caber», em qualquer pessoa e tempo que um texto use, como palavra inteira
const FAMILIA = /(?<!\p{L})(cabe|cabem|cabes|caber|caberá|caberão|caberia|caberiam|cabia|cabiam|cabido|cabida|cabendo|coube|couberam|couber|couberem|coubesse|coubessem|caiba|caibam|caibas)(?!\p{L})/giu;

/* O texto que a pessoa lê de uma página: o corpo sem os estilos, os scripts
   e as etiquetas, mais o título, a descrição e os dados estruturados (o que
   o motor de busca mostra), com as citações à letra («…») tiradas.
   Recebe: html — a página. Devolve: o texto. */
function textoLido(html) {
  const dados = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join(' ');
  const cabeca = [...html.matchAll(/<title>([\s\S]*?)<\/title>|<meta name="description" content="([^"]*)"/g)].map((m) => m[1] || m[2]).join(' ');
  const corpo = html.replace(/<head>[\s\S]*?<\/head>/i, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return [cabeca, corpo, dados].join(' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').replace(/«[^»]*»/g, '«»');
}

/* As ocorrências da família num texto, com um pedaço à volta para o erro dizer onde.
   Recebe: t — o texto. Devolve: [pedaço]. */
const ocorrencias = (t) => [...t.matchAll(FAMILIA)].map((m) => '… ' + t.slice(Math.max(0, m.index - 50), m.index + 40) + ' …');

/* A página de um guia com a calculadora enviada (o resultado à vista).
   Recebe: slug; campos — os valores do formulário. Devolve: promessa do HTML do resultado. */
async function resultado(slug, campos) {
  const html = await paginaGuia({ raiz: true, guia: guiaPorSlug(slug), consulta: new URLSearchParams(campos), guias: GUIAS }).text();
  const r = /<div class="calc-resultado"[\s\S]*?<\/div>\s*<\/div>/.exec(html);
  assert.ok(r, slug + ': sem resultado para ' + JSON.stringify(campos));
  return r[0];
}

// as entradas do simulador do IRS que passam por todos os rótulos da tabela das opções
const IRS = [
  { renda: '750', fim: 'hp', inicio: '2019-02-01', prazo: '5', declaracao: 'sozinho', outros: '20000' },
  { renda: '2500', fim: 'hp', declaracao: 'sozinho', outros: '20000' },
  { renda: '2500', fim: 'hp', inicio: '2021-06-01', prazo: '5', declaracao: 'sozinho', outros: '20000' },
  { renda: '2500', fim: 'hp', inicio: '2019-02-01', prazo: '5', declaracao: 'sozinho', outros: '20000' },
  { renda: '600', fim: 'nh', despesas: '700', declaracao: 'sozinho', outros: '14000' },
  { renda: '700', fim: 'hnp', inicio: '2026-09-01', prazo: '1', declaracao: 'conjunta', outros: '9000', outros2: '0' },
  { renda: '900', fim: 'hp', inicio: '2023-01-01', prazo: '2', declaracao: 'sozinho' },
];
// e as do simulador das mais-valias: o exemplo 1, uma herança em conjunto com uma parte, o mínimo perdido, uma venda
// pequena que o guarda, uma menos-valia e uma casa de antes de 1989
const MAIS_VALIAS = [
  { venda: '220000', datavenda: '2026-06-15', despvenda: '6000', origem: 'compra', dataaquisicao: '2005-03-10', aquisicao: '100000',
    despcompra: '4000', obras: '10000', declaracao: 'sozinho', outros: '30000' },
  { venda: '150000', datavenda: '2026-09-30', despvenda: '5000', origem: 'heranca', dataaquisicao: '2012-03-10', aquisicao: '80000',
    declaracao: 'conjunta', outros: '25000', outros2: '20000', parte: '50' },
  { venda: '120000', datavenda: '2026-05-01', origem: 'heranca', dataaquisicao: '2000-01-01', aquisicao: '60000', declaracao: 'sozinho', outros: '10000' },
  { venda: '103000', datavenda: '2026-08-01', origem: 'compra', dataaquisicao: '2025-01-15', aquisicao: '100000', declaracao: 'sozinho', outros: '8000' },
  { venda: '255000', datavenda: '2026-04-10', despvenda: '7000', origem: 'compra', dataaquisicao: '2022-05-20', aquisicao: '250000',
    despcompra: '12000', declaracao: 'sozinho', outros: '30000' },
  { venda: '200000', datavenda: '2026-04-10', vpt: '210000', origem: 'compra', dataaquisicao: '1985-05-20', aquisicao: '20000', declaracao: 'sozinho' },
];

describe('nenhum guia diz «cabe»', () => {
  test('a procura acha a família e deixa as outras palavras', () => {
    for (const t of ['Cabe: o período', 'nenhuma das de baixo cabe.', 'as que cabem no contrato', 'pode lá caber', 'se te couber',
      'que lhe coube', 'desde que caiba', 'Não cabem os móveis']) assert.equal(ocorrencias(t).length, 1, t);
    for (const t of ['o cabeça de casal', 'o cabeçalho', 'a cabeceira', 'decabe', 'cabelo']) assert.deepEqual(ocorrencias(t), [], t);
    assert.deepEqual(ocorrencias(textoLido('<p>«o que couber na lei»</p>')), [], 'uma citação à letra fica');
    assert.deepEqual(ocorrencias(textoLido('<p>ok</p><!-- --><script>/* cabe */</script>')), [], 'o código não conta');
  });

  test('em cada guia do registo, com as perguntas frequentes dos dados estruturados', async () => {
    assert.ok(GUIAS.length >= 11);
    const achados = [];
    for (const g of GUIAS) {
      const html = await paginaGuia({ raiz: true, guia: g, guias: GUIAS }).text();
      assert.match(html, /application\/ld\+json/, g.slug + ': na raiz, com os dados estruturados');
      for (const o of ocorrencias(textoLido(html))) achados.push(g.slug + ': ' + o);
    }
    assert.deepEqual(achados, []);
  });

  test('na lista /guias', async () => {
    assert.deepEqual(ocorrencias(textoLido(await paginaGuias({ raiz: true, guias: GUIAS }).text())), []);
  });

  test('nos resultados do simulador do IRS, por todos os rótulos da tabela das opções', async () => {
    const todos = [];
    for (const c of IRS) {
      const r = await resultado('simulador-irs-rendas', c);
      todos.push(r);
      assert.deepEqual(ocorrencias(textoLido(r)), [], JSON.stringify(c));
    }
    const junto = todos.join(' ');
    // os ramos por onde as entradas passaram, com o texto novo
    for (const ramo of ['É a que se aplica: o contrato não tem direito a nenhuma das de baixo.',
      'Arrendamento para habitação, quando o contrato não tem direito a nenhuma das de baixo.',
      'É a que se aplica: arrendamento não habitacional.', 'Aplica-se, mas há uma mais baixa: ', 'É a que se aplica: o período em curso',
      'na renovação, desde', 'É a que se aplica: contrato de habitação com a renda até', 'Não se aplica: a renda passa os',
      'Só se o contrato estiver no RSAA', 'Não se aplica: só contratos de 5 anos ou mais']) {
      assert.ok(junto.includes(ramo), 'o ramo «' + ramo + '»');
    }
  });

  test('nos resultados do simulador das mais-valias', async () => {
    const todos = [];
    for (const c of MAIS_VALIAS) {
      const r = await resultado('mais-valias-casa-arrendada', c);
      todos.push(r);
      assert.deepEqual(ocorrencias(textoLido(r)), [], JSON.stringify(c));
    }
    const junto = todos.join(' ');
    for (const ramo of ['o mínimo deixa de se aplicar', 'o mínimo abate', 'Menos-valia', 'antes de 1989', 'A parte do casal']) {
      assert.ok(junto.includes(ramo), 'o ramo «' + ramo + '»');
    }
  });
});
