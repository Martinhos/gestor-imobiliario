// O «?» de cada categoria (KAN-345): as explicações das colunas do Anexo F
// saíram de baixo das linhas da tabela (Definições › Categorias) e abrem numa
// janela, em frases curtas e sem termos de contabilidade. À vista fica só o que
// o «Fora dos totais» ligado muda, numa frase curta; o que ela não diz por
// inteiro está no «?». Na ficha do imóvel, a frase do condomínio diz o mesmo.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, limpar, repor, igual } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo({ hoje: '2026-12-25' });
let abertas;
beforeEach(() => {
  limpar(app);
  app.CW.user = null;
  abertas = janelasFalsas(app, 'render', 'save', 'toast');
});
afterEach(() => repor(app));

const NOTAS = Object.entries(app.IRS_MAPA_NOTAS);
/* As frases à vista por baixo das linhas da tabela. */
const aVista = (tk) => [...app.tabelaDeCategorias(tk).matchAll(/<p class="small def-cat-nota">([^<]*)<\/p>/g)].map((m) => m[1]);
/* Os «?» da tabela, pela ordem: o botão inteiro. */
const ajudas = (tk) => app.tabelaDeCategorias(tk).match(/<button type="button" class="ct-ajuda def-cat-ajuda"[^>]*>/g) || [];

describe('as notas das categorias', () => {
  test('sem nada escolhido, nenhuma nota à vista: cada uma no «?» da linha dela', () => {
    igual(aVista('cats'), []);
    const b = ajudas('cats');
    assert.equal(b.length, NOTAS.length - 1, 'a da quota mensal é a do Condomínio, e não se repete');
    for (const x of b) assert.match(x, /data-toca="camada" data-click="defCatExplicar\('cats','[^"]+"[^>]* aria-label="Explicar: [^"]+" aria-haspopup="dialog"/);
    igual(ajudas('catsIn'), [], 'as receitas não têm nada a explicar');
    assert.match(app.tabelaDeCategorias('cats'), /<b>Condomínio<\/b><button type="button" class="ct-ajuda/, 'ao lado do nome');
  });

  test('o «?» abre a nota inteira numa janela com o nome da categoria e um «Fechar»', () => {
    app.defCatExplicar('cats', 'Condomínio', '');
    app.defCatExplicar('cats', 'Obras e benfeitorias', 'Cozinha');
    assert.equal(abertas[0].t, 'Condomínio');
    assert.ok(abertas[0].b.includes('<p class="ct-explica">' + app.esc(app.IRS_MAPA_NOTAS['Condomínio']) + '</p>'));
    assert.match(abertas[0].f, /data-click="closeModal\(\)">Fechar</);
    assert.equal(abertas[1].t, 'Obras e benfeitorias › Cozinha');
    app.defCatExplicar('cats', 'Rendas', '');
    assert.equal(abertas.length, 2, 'sem nada a explicar, não abre');
  });

  test('são curtas e simples: frases até 150 letras, sem a percentagem nem os termos de antes', () => {
    for (const [k, t] of NOTAS) {
      assert.ok(t.length <= 240, k + ': ' + t.length);
      for (const f of t.split(/\. /)) assert.ok(f.length <= 150, k + ': ' + f);
      assert.doesNotMatch(t, /%|fundo comum|é conservação|acrescenta valor|benfeitoria/, k);
    }
  });

  test('uma categoria com aspas no nome não parte o botão', () => {
    app.db.settings.cats["D'Ávila \"x\""] = [];
    app.IRS_MAPA_NOTAS["D'Ávila \"x\""] = 'Nota';
    try {
      const b = ajudas('cats').at(-1);
      assert.ok(b.includes('aria-label="Explicar: ' + app.esc("D'Ávila \"x\"") + '"'), b);
      assert.equal((b.match(/"/g) || []).length % 2, 0);
    } finally { delete app.IRS_MAPA_NOTAS["D'Ávila \"x\""]; }
  });
});

describe('o «Fora dos totais» ligado', () => {
  const fora = (tk, cat, sub) => { app.db.settings.exclude = Object.assign({}, app.db.settings.exclude, { [app.excKey(tk, cat, sub)]: true }); };

  test('diz-se à vista em até 90 letras, e o que falta fica no «?»', () => {
    fora('cats', 'Impostos'); fora('cats', 'Devoluções ao inquilino'); fora('cats', 'Condomínio');
    fora('catsIn', 'Reembolsos'); fora('catsIn', 'Rendas');
    const v = aVista('cats').concat(aVista('catsIn'));
    assert.equal(v.length, 5);
    for (const t of v) assert.ok(t.length <= 90, t);
    assert.ok(v.includes('Sai dos totais, dos gráficos e do Anexo F: estas despesas não contam na Declaração.'));
    assert.match(app.defCatExplica('cats', 'Impostos', '')[0], /«IMI» e «Imposto do selo» continuam a declarar-se/);
    assert.match(app.defCatExplica('catsIn', 'Reembolsos', '')[0], /Um reembolso sem subcategoria sai da Declaração\.$/);
    igual(app.defCatExplica('catsIn', 'Rendas', ''), [], 'a frase curta já diz tudo');
    igual(app.defCatExplica('cats', 'Condomínio', ''), [app.IRS_MAPA_NOTAS['Condomínio']], 'a nota, sem repetir a frase à vista');
  });

  test('numa subcategoria: o reembolso do condomínio e o do Estado com o caso inteiro no «?»; com a categoria fora, nada se repete', () => {
    for (const s of ['Condomínio', 'Estado', 'Seguro']) fora('catsIn', 'Reembolsos', s);
    igual(aVista('catsIn').sort(), ['Sai dos totais e dos gráficos, mas continua a abater na Declaração ao gasto que devolve.',
      'Sai dos totais e dos gráficos, mas continua na Declaração.', 'Sai dos totais e dos gráficos, mas num imóvel continua na Declaração.'].sort());
    assert.match(app.defCatExplica('catsIn', 'Reembolsos', 'Condomínio')[0], /ligado a um contrato é renda; sem contrato abate ao condomínio/);
    assert.match(app.defCatExplica('catsIn', 'Reembolsos', 'Estado')[0], /o reembolso do IRS fica fora/);
    fora('catsIn', 'Reembolsos');
    assert.equal(aVista('catsIn').length, 1);
    igual(app.defCatExplica('catsIn', 'Reembolsos', 'Condomínio'), []);
  });
});

test('na ficha do imóvel, a frase do condomínio é a mesma, e diz o que escrever no campo', () => {
  assert.equal(app.imvFraseCondominio(60), app.IRS_MAPA_NOTAS['Condomínio / Quota mensal'] + ' Aqui, escreve a quota sem essa parte.');
  assert.ok(app.imvFraseCondominio(60).length <= 230);
  assert.equal(app.imvFraseCondominio(0), '');
});
