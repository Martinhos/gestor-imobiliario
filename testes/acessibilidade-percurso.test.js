// A acessibilidade de cada estado do percurso (KAN-476).
//
// O axe-core corre num browser, num job do interface.yml. Aqui prova-se o que
// decide: um problema contado uma vez por elemento, a lista do que se aceita, e
// um problema novo que chumba. A parte que corre na página prova-se com um axe
// a fingir, que devolve o que o verdadeiro devolveria.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const { ETIQUETAS, dentroDaPagina, juntar, conferir, porExtenso } = require('./ui/acessibilidade.js');
const EXCECOES = require('./ui/acessibilidade-excecoes.js');
const ler = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

const estado = (ecra, nome, ...problemas) => ({ ecra, estado: nome, falhas: [], axe: { problemas, porDecidir: 0 } });
const semNome = (alvo) => ({ regra: 'button-name', alvo, impacto: 'critical', html: '<button>', detalhe: 'sem nome' });

/* Um elemento do DOM, só com o que a assinatura lê.
   Recebe: etiqueta; o — {id, classes, pai}. Devolve: o elemento. */
const elemento = (etiqueta, { id = '', classes = [], pai = null } = {}) => ({ nodeType: 1, tagName: etiqueta.toUpperCase(), id, classList: classes, parentElement: pai });

/* Corre o dentroDaPagina como na página: a função em texto, num âmbito só dela.
   Recebe: violacoes — as do axe; porDecidir — os incompletos.
   Devolve: promessa de {r, opcoes} — o resultado, e o que se pediu ao axe. */
async function naPagina(violacoes, porDecidir = []) {
  let opcoes;
  const document = { body: elemento('body') };
  const window = { axe: { run: async (_, o) => { opcoes = o; return { violations: violacoes, incomplete: porDecidir }; } } };
  const r = await vm.runInNewContext('(' + dentroDaPagina + ')', { window, document })(ETIQUETAS);
  return { r: JSON.parse(JSON.stringify(r)), opcoes };
}
const no = (element, data, message = 'frase') => ({ element, html: '<x>', target: ['x'], any: [{ data, message }], all: [], none: [] });

describe('KAN-476: o que se lê em cada estado', () => {
  test('o elemento diz-se pelas classes por ordem, ou por um id escrito à mão', async () => {
    const pai = elemento('nav', { id: 'tabbar' });
    const { r } = await naPagina([{ id: 'button-name', impact: 'critical', nodes: [
      no(elemento('button', { classes: ['b', 'a'] })),
      no(elemento('span', { pai: elemento('a', { pai }) })),
      no(elemento('div', { id: 'linha7', classes: ['txrow'] })),
    ] }]);
    assert.deepEqual(r.problemas.map((p) => p.alvo), ['button.a.b', 'nav#tabbar > a > span', 'div.txrow'], 'um id com números muda de corrida para corrida');
  });

  test('o contraste diz as cores e o que pede', async () => {
    const { r } = await naPagina([{ id: 'color-contrast', impact: 'serious', nodes: [no(elemento('p', { classes: ['x'] }), { fgColor: '#777', bgColor: '#fff', contrastRatio: 4.47, expectedContrastRatio: '4.5:1' })] }]);
    assert.equal(r.problemas[0].detalhe, '#777 em #fff: 4.47 (pede 4.5:1)');
  });

  test('um alvo tapado por outra camada não é pequeno; um alvo pequeno é', async () => {
    const { r } = await naPagina([{ id: 'target-size', impact: 'serious', nodes: [
      no(elemento('button', { classes: ['tapado'] }), { messageKey: 'partiallyObscured', width: 44, height: 7 }),
      no(elemento('button', { classes: ['pequeno'] }), { width: 20, height: 20 }),
    ] }]);
    assert.deepEqual(r.problemas.map((p) => p.alvo), ['button.pequeno']);
  });

  test('conta o que o axe não soube decidir, e deixa de fora o botão do Google', async () => {
    const { r, opcoes } = await naPagina([], [{ nodes: [1, 2] }, { nodes: [3] }]);
    assert.equal(r.porDecidir, 3);
    assert.equal(opcoes.iframes, false);
    assert.ok(opcoes.runOnly.values.includes('wcag2aa'));
  });
});

describe('KAN-476: um problema novo chumba', () => {
  const resultados = [estado('telemovel', 'a', semNome('button.x'), semNome('button.x')), estado('telemovel', 'b', semNome('button.x'), semNome('button.y')), { ecra: 'telemovel', estado: 'c', falhas: [] }];

  test('o mesmo elemento em vários estados é um problema só, com os sítios', () => {
    const [x, y] = juntar(resultados);
    assert.deepEqual([x.alvo, x.vezes, x.onde], ['button.x', 3, ['telemovel · a', 'telemovel · b']]);
    assert.deepEqual([y.alvo, y.onde], ['button.y', ['telemovel · b']]);
    assert.match(porExtenso(x), /\[button-name\] button\.x .*em 2 estados/);
  });

  test('só a regra e o elemento da lista se aceitam, e o resto é novo', () => {
    const p = juntar(resultados);
    assert.equal(conferir(p, []).novos.length, 2);
    const r = conferir(p, [{ regra: 'button-name', alvo: 'button.x' }]);
    assert.deepEqual([r.novos.map((n) => n.alvo), r.aceites.map((n) => n.alvo), r.semUso], [['button.y'], ['button.x'], []]);
    assert.equal(conferir(p, [{ regra: 'color-contrast', alvo: 'button.x' }]).novos.length, 2, 'outra regra no mesmo elemento não o desculpa');
    assert.equal(conferir(p, [{ regra: 'button-name', alvo: 'button' }]).novos.length, 2, 'um bocado do nome também não');
    assert.equal(conferir(p, [{ regra: 'button-name', alvo: /^button\./ }]).novos.length, 0);
  });

  test('uma exceção que já não apanha nada aparece para se apagar', () => {
    const velha = { regra: 'label', alvo: 'input.z' };
    assert.deepEqual(conferir(juntar(resultados), [velha]).semUso, [velha]);
  });
});

describe('KAN-476: a lista e o workflow', () => {
  test('cada exceção diz a regra, o elemento, a razão e o cartão, e não se repete', () => {
    for (const x of EXCECOES) {
      assert.ok(x.regra && x.alvo && x.porque && x.cartao, JSON.stringify(x));
      assert.ok(!(x.alvo instanceof RegExp) || !x.alvo.test(''), x.regra + ': uma expressão que apanha tudo desliga a regra');
    }
    const chaves = EXCECOES.map((x) => x.regra + ' ' + x.alvo);
    assert.equal(new Set(chaves).size, chaves.length);
  });

  test('o axe corre à versão, e a página só perde a CSP nesta medida', () => {
    const yml = ler('.github/workflows/interface.yml');
    const job = yml.slice(yml.indexOf('\n  acessibilidade:\n')).split(/\n {2}(?=[a-z]+:\n)/)[1];
    assert.match(job, /npm install --prefix \/tmp\/axe --no-save .*axe-core@\d+\.\d+\.\d+\n/);
    assert.match(job, /percorrer\.js --acessibilidade \/tmp\/axe\/node_modules\/axe-core\/axe\.min\.js/);
    assert.match(ler('testes/ui/percorrer.js'), /bypassCSP: !!AXE,/);
    assert.ok(!('axe-core' in { ...JSON.parse(ler('package.json')).devDependencies, ...JSON.parse(ler('package.json')).dependencies }));
  });
});
