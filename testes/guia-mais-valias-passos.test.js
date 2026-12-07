// O guia das mais-valias com as contas passo a passo (KAN-203). Dois
// comentários do Martinho: «No capítulo 8, nas mais valias do 1o exemplo,
// aparecem 20K que não se percebe de onde» e «Não se percebe bem a
// estimativa do IRS. Está texto corrido. Deve ser mais separado e
// segmentado».
//
// O que aqui se guarda: que cada exemplo da parte 8 tem a mais-valia em
// passos (o preço, o valor de aquisição vezes o coeficiente do ano, as
// despesas uma a uma com a soma, a mais-valia e o que conta) e o IRS em
// passos (os salários e as pensões, a dedução, o mínimo quando entra, o
// rendimento e o IRS sem a venda, os 50 %, o rendimento e o IRS com ela, e a
// diferença), em tabelas de duas colunas que fecham ao cêntimo; que o
// resultado do simulador traz a mesma conta numa tabela de passos, e não
// numa frase; que as contas não mudaram (o exemplo 1 dá 57 000,00 € de
// mais-valia, 28 500,00 € a contar e 10 731,79 € de IRS); e que a frase
// corrida de antes («Os salários dão … e … de imposto; com a venda, …») já
// não está no guia.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { GUIA } from '../worker/src/guias/mais-valias-casa-arrendada.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { paginaGuia, lerCalculadora, CSS_GUIA } from '../worker/src/guia-vista.js';

// Recebe: t — um valor escrito como o guia o escreve («−4 587,09 €»). Devolve: o número.
const numero = (t) => Number(String(t).replace(/[\s\u202F\u00A0]/g, '').replace('−', '-').replace('€', '').replace(',', '.'));
// Recebe: g — o bloco grupo de um exemplo. Devolve: {maisValia, irs} — as linhas das duas tabelas (ou null).
function tabelasDe(g) {
  const t = g.blocos.filter((b) => b.tabela).map((b) => b.tabela);
  return { maisValia: t.find((x) => x.legenda === 'A mais-valia'), irs: t.find((x) => x.legenda === 'O IRS estimado') || null };
}
// Recebe: linhas — as linhas de uma tabela de passos; rotulo — o começo do rótulo. Devolve: o valor dessa linha, em número.
const valorDe = (linhas, rotulo) => {
  const l = linhas.find((x) => x[0].startsWith(rotulo));
  assert.ok(l, 'sem a linha «' + rotulo + '»: ' + linhas.map((x) => x[0]).join(' | '));
  return typeof l[1] === 'object' ? l[1].valor : numero(l[1]);
};

/* Confere que uma conta do IRS em passos fecha: sem a venda, os brutos menos
   a dedução e o mínimo dão o rendimento; com ela, o rendimento antes do
   mínimo (ou o de sem a venda, quando não há mínimo), mais os 50 %, menos o
   mínimo com a venda, dá o rendimento com a venda; e o IRS da venda é a
   diferença dos dois IRS.
   Recebe: linhas — [[rotulo, valor]]. */
function confereOImposto(linhas) {
  const v = (r) => valorDe(linhas, r);
  const tem = (r) => linhas.some((x) => x[0].startsWith(r));
  const cent = (x) => Math.round(x * 100);
  const minimoSem = tem('Menos o mínimo de existência (') ? v('Menos o mínimo de existência (') : 0;
  assert.equal(cent(v('Salários e pensões brutos') + v('Menos a dedução específica') + minimoSem), cent(v('Rendimento coletável sem a venda')));
  const base = tem('Com a venda: os salários') ? v('Com a venda: os salários') : v('Rendimento coletável sem a venda');
  const mais = linhas.find((x) => /mais 50/i.test(x[0]));
  assert.ok(mais, 'a linha dos 50 %');
  const minimoCom = tem('Menos o mínimo de existência com a venda') ? v('Menos o mínimo de existência com a venda') : 0;
  assert.equal(cent(base + (typeof mais[1] === 'object' ? mais[1].valor : numero(mais[1])) + minimoCom), cent(v('Rendimento coletável com a venda')));
  assert.equal(cent(v('IRS com a venda') - v('IRS sem a venda')), cent(v('IRS desta venda')));
  assert.match(linhas[linhas.length - 1][0], /^IRS desta venda/, 'a última linha é o IRS da venda');
}

describe('o capítulo 8, os exemplos', () => {
  const partes = GUIA.partes.filter((p) => p.id !== 'fontes');
  const exemplos = GUIA.partes.find((p) => p.id === 'exemplos');
  const grupos = exemplos.blocos.filter((b) => b.grupo);

  test('é a 8.ª parte da página, e cada um dos três exemplos tem a conta passo a passo', () => {
    assert.equal(partes.indexOf(exemplos), 7, 'o «capítulo 8» do comentário');
    assert.equal(grupos.length, 3);
    for (const g of grupos) {
      const { maisValia } = tabelasDe(g);
      assert.ok(maisValia && maisValia.passos, g.grupo + ': a mais-valia em passos');
      assert.deepEqual(maisValia.colunas, ['A conta', 'Valor']);
    }
    assert.ok(tabelasDe(grupos[0]).irs && tabelasDe(grupos[1]).irs, 'os dois com mais-valia têm o IRS em passos');
    assert.equal(tabelasDe(grupos[2]).irs, null, 'a menos-valia não tem IRS');
  });

  test('o primeiro: os 20 000 € são as despesas, uma a uma, e as contas são as de sempre', () => {
    const { maisValia, irs } = tabelasDe(grupos[0]);
    const desp = maisValia.linhas.find((l) => l[0].startsWith('Despesas'));
    const rot = desp[0].replace(/\u202F/g, ' ');
    for (const parte of ['4 000 € de IMT, selo e escritura', '6 000 € de comissão da venda', '10 000 € de obras em 2018']) assert.ok(rot.includes(parte), parte);
    assert.equal(numero(desp[1]), -20000);
    assert.match(maisValia.linhas[1][0].replace(/\u202F/g, ' '), /^Valor de aquisição, 100 000 € × 1,43, o coeficiente de 2005/);
    assert.equal(numero(maisValia.linhas[1][1]), -143000);
    assert.equal(numero(maisValia.linhas[0][1]), 220000);
    // as linhas da mais-valia somam-se: o preço menos a aquisição corrigida menos as despesas
    assert.equal(numero(maisValia.linhas[0][1]) + numero(maisValia.linhas[1][1]) + numero(desp[1]), valorDe(maisValia.linhas, 'Mais-valia'));
    assert.equal(valorDe(maisValia.linhas, 'Mais-valia'), 57000);
    assert.equal(valorDe(maisValia.linhas, 'Conta para o IRS'), 28500);
    assert.equal(valorDe(irs.linhas, 'IRS desta venda'), 10731.79);
    assert.equal(valorDe(irs.linhas, 'IRS sem a venda'), 4700.27);
    assert.equal(valorDe(irs.linhas, 'IRS com a venda'), 15432.06);
    confereOImposto(irs.linhas);
  });

  test('o segundo e o terceiro fecham também', () => {
    const dois = tabelasDe(grupos[1]);
    assert.equal(valorDe(dois.maisValia.linhas, 'Mais-valia'), 46600);
    assert.equal(valorDe(dois.irs.linhas, 'Menos a dedução específica de cada um'), -9174.18);
    assert.equal(valorDe(dois.irs.linhas, 'IRS desta venda'), 6418.42);
    confereOImposto(dois.irs.linhas);
    const tres = tabelasDe(grupos[2]);
    assert.equal(valorDe(tres.maisValia.linhas, 'Menos-valia'), -34000);
    assert.equal(valorDe(tres.maisValia.linhas, 'Para abater nos cinco anos seguintes'), 17000);
  });

  test('a frase corrida de antes já não está no guia', () => {
    const tudo = JSON.stringify(GUIA.partes).replace(/\u202F/g, ' ');
    assert.doesNotMatch(tudo, /dão [\d ,]+€ e [\d ,]+€ de imposto/);
    assert.doesNotMatch(tudo, /− 20 000 € =/, 'a conta sem dizer de onde vêm os 20 000 €');
  });
});

describe('o resultado do simulador', () => {
  const EX1 = { venda: '220000', datavenda: '2026-06-15', despvenda: '6000', origem: 'compra', dataaquisicao: '2005-03-10',
    aquisicao: '100000', despcompra: '4000', obras: '10000', declaracao: 'sozinho', outros: '30000' };
  const resultado = (o) => lerCalculadora(GUIA.calculadora, new URLSearchParams(o)).resultado;

  test('o exemplo 1: o IRS em passos numa tabela de duas colunas, e os números de sempre', () => {
    const r = resultado(EX1);
    assert.equal(r.linhas.find((l) => l.destaque).valor, 10731.79);
    assert.ok(r.linhas.some((l) => /^Valor de aquisição × 1,43, o coeficiente de 2005$/.test(l.rotulo)));
    assert.ok(r.tabela && r.tabela.passos);
    assert.deepEqual(r.tabela.colunas, ['A conta', 'Valor']);
    assert.equal(r.tabela.destaque, r.tabela.linhas.length - 1);
    confereOImposto(r.tabela.linhas);
    assert.equal(valorDe(r.tabela.linhas, 'Com a venda: mais 50'), 28500);
    assert.ok(!r.notas.some((n) => /somam-se aos teus salários/.test(n)), 'a frase corrida saiu das notas');
  });

  test('com o mínimo de existência, em conjunto e numa venda pequena, a tabela fecha', () => {
    const casos = [
      { venda: '120000', datavenda: '2026-05-01', origem: 'heranca', dataaquisicao: '2000-01-01', aquisicao: '60000', declaracao: 'sozinho', outros: '10000' },
      { venda: '103000', datavenda: '2026-08-01', origem: 'compra', dataaquisicao: '2025-01-15', aquisicao: '100000', declaracao: 'sozinho', outros: '8000' },
      { venda: '120000', datavenda: '2026-08-01', origem: 'compra', dataaquisicao: '2025-01-15', aquisicao: '100000', declaracao: 'sozinho', outros: '8000' },
      { venda: '150000', datavenda: '2026-09-30', despvenda: '5000', origem: 'heranca', dataaquisicao: '2012-03-10', aquisicao: '80000',
        parte: '50', declaracao: 'conjunta', outros: '9000', outros2: '0' },
    ];
    for (const c of casos) {
      const r = resultado(c);
      assert.ok(r && r.tabela, JSON.stringify(c));
      confereOImposto(r.tabela.linhas);
      assert.equal(valorDe(r.tabela.linhas, 'IRS desta venda'), r.linhas.find((l) => l.destaque).valor);
      const minimo = r.tabela.linhas.find((l) => l[0].startsWith('Menos o mínimo de existência ('));
      const nota = r.notas.find((n) => /^Sem a venda, o mínimo de existência abate/.test(n));
      if (minimo && minimo[1].valor < 0) assert.ok(nota && nota.replace(/\u202F/g, ' ').includes((-minimo[1].valor).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')),
        'a nota diz o mesmo mínimo da tabela');
    }
  });

  test('sem salários, sem a tabela; a menos-valia também não a tem', () => {
    assert.equal(resultado({ ...EX1, outros: '' }).tabela, undefined);
    assert.equal(resultado({ ...EX1, venda: '150000' }).tabela, undefined);
  });

  test('a página desenha a tabela de passos, com o valor à direita e sem partir', async () => {
    const html = await paginaGuia({ raiz: true, guia: GUIA, consulta: new URLSearchParams(EX1), guias: GUIAS }).text();
    const res = /<div class="calc-resultado"[\s\S]*?<\/div>\s*<\/div>/.exec(html)[0];
    assert.match(res, /<div class="tabela passos">\s*<table role="table" aria-labelledby="tab-\d+">\s*<caption id="tab-\d+">O IRS desta venda, passo a passo<\/caption>/);
    assert.match(res, /<tr role="row" class="destaque"><th scope="row" role="rowheader">IRS desta venda, a diferença<\/th><td role="cell" data-col="Valor">10 731,79 €<\/td><\/tr>/);
    assert.equal((html.match(/<div class="tabela passos">/g) || []).length, 6, 'a do resultado e as cinco dos exemplos');
    assert.match(CSS_GUIA, /\.tabela\.passos td,\.tabela\.passos thead th:last-child\{text-align:right;white-space:nowrap;padding-left:8px\}/);
    assert.match(CSS_GUIA, /\.tabela\.passos tbody th\{font-weight:400\}/);
  });
});
