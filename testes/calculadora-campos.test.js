// Os campos e o resultado da calculadora dos guias (worker/src/guia-vista.js),
// os que nasceram com o simulador do IRS (KAN-197) e servem a qualquer guia:
// o inteiro com limites, a data (o <input type="date">, e a data escrita à
// mão), a escolha em botões de opção dentro de um <fieldset> (com a opção
// por omissão num formulário novo), a linha de ajuda ligada ao campo, os
// grupos de campos, e o resultado com uma tabela de opções lado a lado, a
// linha em destaque e várias notas. Tudo de um guia de ensaio, para nada
// aqui depender do texto dos guias de verdade; e o CSS das peças novas, com
// a escolha dita pela frente, o passar do rato só no portão e o premido sem
// movimento para quem pediu menos.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { paginaGuia, lerValor, lerCalculadora, CSS_GUIA } from '../worker/src/guia-vista.js';

// o espaço fino do dinheiro (U+202F), como na app
const FINO = ' ';

/* Um guia de ensaio com uma calculadora de todos os campos novos. A conta
   devolve uma tabela de duas opções e duas notas. */
const ENSAIO = {
  slug: 'ensaio-campos', h1: 'Um guia de ensaio', descricao: 'A descrição do guia de ensaio, que serve só para os testes dos campos da calculadora.',
  nomeCurto: 'Ensaio', chapeu: 'Guia · Ensaio', sub: 'O parágrafo de baixo.', paraQuem: 'Para quem lê o {artigo 1.º|f1}.',
  publicado: '2026-12-01', revisto: '2026-12-07', intro: 'A introdução, com o {artigo 2.º|f1}.',
  partes: [
    { id: 'contas', titulo: 'As contas', blocos: [{ calculadora: true }, { app: { titulo: 'A app', texto: 'Um texto da app.' } }] },
    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: null,
  fecho: { titulo: 'O fecho', texto: 'O texto do fecho.' },
  fontes: [{ id: 'f1', nome: 'Diário da República, uma lei de ensaio, versão consolidada', url: 'https://diariodarepublica.pt/dr/x' }],
  calculadora: {
    titulo: 'Simula', botao: 'Simular',
    campos: [
      { nome: 'valor', grupo: 'O valor', rotulo: 'Valor', tipo: 'euros', exemplo: 'Ex: 100,00', ajuda: 'O valor do {artigo 3.º|f1}.' },
      { nome: 'anos', grupo: 'O valor', rotulo: 'Anos', tipo: 'inteiro', min: 1, max: 12, exemplo: 'Ex: 5', opcional: true, ajuda: 'Em branco: 1.' },
      { nome: 'dia', grupo: 'O contrato', rotulo: 'Início', tipo: 'data', exemplo: 'Ex: 01/03/2024', opcional: true },
      { nome: 'tipo', grupo: 'O contrato', rotulo: 'O tipo', tipo: 'escolha', omissao: 'b', opcoes: [{ valor: 'a', rotulo: 'Primeiro' }, { valor: 'b', rotulo: 'Segundo' }] },
    ],
    calcular(v) {
      if (v.valor === 1) return { erro: 'Um erro do tipo.', campo: 'tipo' };
      return {
        titulo: 'As duas opções',
        linhas: [{ rotulo: 'Total', valor: v.valor * (v.anos || 1), tipo: 'euros', destaque: true }],
        tabela: { colunas: ['A opção', 'A taxa', 'O valor', 'Quando'], linhas: [
          ['Uma', '10 %', { valor: v.valor / 10, tipo: 'euros' }, 'Desde o {artigo 4.º|f1}.'],
          ['Outra', '—', '—', 'Nunca, no dia ' + v.dia + ', tipo ' + v.tipo + '.'],
        ], legenda: 'As opções lado a lado.', destaque: 0 },
        nota: 'A primeira nota.', notas: ['A segunda nota, com o {artigo 5.º|f1}.'],
      };
    },
  },
};
// Recebe: q — a consulta (texto, sem «?»), ou nada. Devolve: promessa do bloco da calculadora do guia de ensaio, até ao fim da parte.
const calc = async (q) => {
  const h = await paginaGuia({ raiz: true, guia: ENSAIO, consulta: q == null ? null : new URLSearchParams(q) }).text();
  return h.slice(h.indexOf('<div class="calc" id="calculadora">'), h.indexOf('</section>', h.indexOf('id="calculadora"')));
};

describe('a leitura dos campos novos', () => {
  test('o inteiro: só algarismos, dentro dos limites do campo', () => {
    const c = { min: 1, max: 12 };
    assert.deepEqual(lerValor('inteiro', '5', c), { valor: 5, ilegivel: false });
    assert.deepEqual(lerValor('inteiro', ' 12 ', c), { valor: 12, ilegivel: false });
    for (const t of ['5,5', '-1', 'cinco', '1e2']) assert.equal(lerValor('inteiro', t, c).ilegivel, true, t);
    assert.deepEqual(lerValor('inteiro', '13', c), { valor: null, ilegivel: true, fora: true });
    assert.deepEqual(lerValor('inteiro', '0', c), { valor: null, ilegivel: true, fora: true });
    assert.deepEqual(lerValor('inteiro', '', c), { valor: null, ilegivel: false });
  });

  test('a data: a do seletor e a escrita à mão, e só datas que existem', () => {
    assert.equal(lerValor('data', '2024-03-01').valor, '2024-03-01');
    assert.equal(lerValor('data', '01/03/2024').valor, '2024-03-01');
    assert.equal(lerValor('data', '1-3-2024').valor, '2024-03-01');
    assert.equal(lerValor('data', '29/02/2024').valor, '2024-02-29');
    for (const t of ['31/02/2024', '29/02/2023', '2024-13-01', '01/03/24', '1899-12-31', 'ontem']) assert.equal(lerValor('data', t).ilegivel, true, t);
  });

  test('a escolha: só o valor de uma das opções', () => {
    const c = { opcoes: [{ valor: 'a' }, { valor: 'b' }] };
    assert.deepEqual(lerValor('escolha', 'b', c), { valor: 'b', ilegivel: false });
    assert.equal(lerValor('escolha', 'c', c).ilegivel, true);
  });

  test('a escolha com omissão vem marcada num formulário novo, e não quando houve pedido sem ela', () => {
    assert.equal(lerCalculadora(ENSAIO.calculadora, null).campos[3].valor, 'b');
    const pedido = lerCalculadora(ENSAIO.calculadora, new URLSearchParams('valor=10'));
    assert.equal(pedido.campos[3].valor, null);
    assert.equal(pedido.campos[3].erro, 'Escolhe uma das opções.');
  });
});

describe('o desenho dos campos novos', () => {
  test('os grupos num <fieldset> com o nome na <legend>, e a ajuda ligada ao campo', async () => {
    const c = await calc();
    assert.match(c, /<fieldset class="calc-grupo">\s*<legend class="calc-grupo-tit">O valor<\/legend>\s*<div class="calc-campos">/);
    assert.match(c, /<fieldset class="calc-grupo">\s*<legend class="calc-grupo-tit">O contrato<\/legend>/);
    assert.match(c, /<input id="calc-valor" name="valor" type="text" inputmode="decimal"[^>]*aria-required="true" aria-describedby="calc-valor-ajuda">/);
    assert.match(c, /<p class="campo-ajuda" id="calc-valor-ajuda">O valor do <a class="ref" href="https:\/\/diariodarepublica\.pt\/dr\/x"[^>]*>artigo 3\.º<\/a>\.<\/p>/);
    assert.match(c, /<input id="calc-anos" name="anos" type="text" inputmode="numeric" autocomplete="off" placeholder="Ex: 5" value="" aria-describedby="calc-anos-ajuda">/);
  });

  test('a data num <input type="date">, sem exemplo, com a data escrita à mão a voltar no formato dele', async () => {
    assert.match(await calc(), /<input id="calc-dia" name="dia" type="date" autocomplete="off" value="">/);
    assert.match(await calc('valor=10&dia=01%2F03%2F2024&tipo=a'), /<input id="calc-dia" name="dia" type="date" autocomplete="off" value="2024-03-01">/);
    const mau = await calc('valor=10&dia=31%2F02%2F2024&tipo=a');
    assert.match(mau, /<input id="calc-dia"[^>]*aria-invalid="true" aria-describedby="calc-dia-erro">/);
    assert.match(mau, /Não se lê como uma data\. Escreve-a como 01\/03\/2024\./);
  });

  test('a escolha: um <fieldset> radiogroup, a pergunta na <legend> com o *, um cartão por opção, a escolhida marcada', async () => {
    const c = await calc();
    assert.match(c, /<fieldset class="campo escolha" role="radiogroup" aria-labelledby="calc-tipo-rot" aria-required="true">\s*<legend id="calc-tipo-rot">O tipo<span class="req">\*<\/span><\/legend>/);
    assert.match(c, /<label class="opcao"><input type="radio" id="calc-tipo-0" name="tipo" value="a"><span>Primeiro<\/span><\/label>/);
    assert.match(c, /<label class="opcao"><input type="radio" id="calc-tipo-1" name="tipo" value="b" checked><span>Segundo<\/span><\/label>/, 'a omissão');
    assert.match(await calc('valor=10&tipo=a'), /value="a" checked>/);
  });

  test('o erro de um inteiro fora dos limites, e o erro do calcular na escolha', async () => {
    assert.match(await calc('valor=10&anos=13&tipo=a'), /<span>Escreve um número de 1 a 12\.<\/span>/);
    const e = await calc('valor=1&tipo=a');
    assert.match(e, /<fieldset class="campo escolha" role="radiogroup" aria-labelledby="calc-tipo-rot" aria-required="true" aria-invalid="true" aria-describedby="calc-tipo-erro">/);
    assert.match(e, /<p class="erro-campo" id="calc-tipo-erro">[\s\S]*?<span>Um erro do tipo\.<\/span><\/p>\s*<\/fieldset>/);
  });

  test('o resultado: o título, as linhas, a tabela das opções com a linha em destaque e o dinheiro da casa, e as notas', async () => {
    const c = await calc('valor=1000&anos=2&dia=2024-03-01&tipo=a');
    assert.match(c, /<p class="calc-res-tit">[\s\S]*?<span>As duas opções<\/span><\/p>/);
    assert.ok(c.includes('<div class="destaque"><dt>Total</dt><dd>2' + FINO + '000,00' + FINO + '€</dd></div>'));
    assert.match(c, /<div class="tabela" data-cartoes>/);
    assert.match(c, /<tr role="row" class="destaque"><th scope="row" role="rowheader">Uma<\/th><td role="cell" data-col="A taxa">10&nbsp;%<\/td><td role="cell" data-col="O valor">100,00 €<\/td>/);
    assert.match(c, /<tr role="row"><th scope="row" role="rowheader">Outra<\/th>[\s\S]*?Nunca, no dia 2024-03-01, tipo a\./);
    assert.match(c, /<p class="calc-nota">A primeira nota\.<\/p>\s*<p class="calc-nota">A segunda nota, com o <a class="ref"/);
  });
});

describe('o CSS dos campos novos', () => {
  test('a opção é um cartão de 48 px que se toca inteiro, e a escolhida diz-se pela frente', () => {
    assert.match(CSS_GUIA, /\.opcao\{[^}]*min-height:48px;[^}]*border:1px solid var\(--line2\);[^}]*border-radius:12px/);
    assert.match(CSS_GUIA, /\.opcao:has\(input:checked\)\{border-color:var\(--accent\);box-shadow:0 0 0 1px var\(--accent\);color:var\(--accent-text\);font-weight:600\}/);
    assert.match(CSS_GUIA, /\.opcao:has\(input:focus-visible\)\{outline:2px solid var\(--accent\)/);
    assert.match(CSS_GUIA, /\.tabela tr\.destaque th,\.tabela tr\.destaque td\{color:var\(--accent-text\);font-weight:600\}/);
    assert.match(CSS_GUIA, /\.tabela\[data-cartoes\] tbody tr\.destaque\{border:2px solid var\(--accent\)\}/);
  });

  test('o passar do rato só no portão, e o premido sem movimento com menos movimento', () => {
    const portoes = [...CSS_GUIA.matchAll(/@media\(hover:hover\) and \(pointer:fine\)\{([\s\S]*?)\n\}/g)];
    assert.ok(portoes.some((p) => p[1].includes('.opcao:hover:not(:has(input:checked)){border-color:var(--muted)}')));
    assert.doesNotMatch(portoes.reduce((css, p) => css.replace(p[0], ''), CSS_GUIA), /\.opcao:hover/);
    assert.match(CSS_GUIA, /@media\(prefers-reduced-motion:reduce\)\{\.opcao:active\{transform:none\}\}/);
  });
});
