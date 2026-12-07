// O tipo de uma minuta dos guias (KAN-235): uma carta envia-se, um contrato
// assina-se. A minuta do guia «Arrendar quartos» é um contrato e a página
// dizia «Esta carta é só uma proposta», «antes de a enviares» e «Copiar a
// carta».
//
// O que aqui se guarda: que o `minuta.tipo` 'contrato' diz «contrato» nos
// três sítios (o aviso por cima, a linha de como se usa com o botão e o nome
// do botão) e na confirmação de que se copiou (o data-copiado do botão, que
// o /paginas/guia.js mostra e anuncia), sem «carta» nenhuma à volta do
// contrato; que uma minuta sem tipo continua carta, desenhada como antes
// (sem o data-copiado); que um tipo que não existe falha ao desenhar; e que
// o guia dos quartos usa o tipo 'contrato' e os outros guias as cartas.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { paginaGuia, palavrasDaMinuta, TIPOS_DE_MINUTA, AVISO_DA_MINUTA, GUIAO_GUIA } from '../worker/src/guia-vista.js';
import { GUIAS, guiaPorSlug } from '../worker/src/guias/indice.js';

// Recebe: h — o HTML. Devolve: os blocos das minutas (<div class="minuta">…), pela ordem.
const minutas = (h) => [...h.matchAll(/<div class="minuta">[\s\S]*?\n {4}<\/div>/g)].map((m) => m[0]);
// Recebe: m — o bloco de uma minuta. Devolve: o que está à volta do texto dela (o título, o aviso, a linha de uso e o botão).
const moldura = (m) => m.replace(/<div class="minuta-carta"[\s\S]*$/, '').replace(/data-texto="[^"]*"/, '');
// Recebe: g — um guia. Devolve: as minutas dele, em qualquer parte, secção ou grupo.
function minutasDe(g) {
  const dos = (blocos) => (blocos || []).flatMap((b) => (b.minuta ? [b.minuta] : b.grupo ? dos(b.blocos) : []));
  return g.partes.flatMap((p) => [...dos(p.blocos), ...(p.seccoes || []).flatMap((s) => dos(s.blocos))]);
}

/* Corre o /paginas/guia.js com um botão de copiar de ensaio e carrega nele.
   Recebe: atributos — os atributos do botão (o data-texto e, num contrato, o data-copiado).
   Devolve: promessa do texto da pílula depois de copiar. */
async function confirmacao(atributos) {
  const comAtributos = () => ({ a: {}, setAttribute(k, v) { this.a[k] = String(v); }, getAttribute(k) { return k in this.a ? this.a[k] : null; },
    removeAttribute(k) { delete this.a[k]; } });
  const estado = { ...comAtributos(), textContent: '' };
  const anuncio = { ...comAtributos(), textContent: '' };
  const minuta = { querySelectorAll: () => [] };
  const folha = { parentNode: minuta, querySelector: (q) => (q === '.minuta-estado' ? estado : q === '.minuta-anuncio' ? anuncio : null) };
  let clique = null;
  const botao = { ...comAtributos(), hidden: true, parentNode: folha, addEventListener: (t, f) => { clique = f; } };
  for (const [k, v] of Object.entries(atributos)) botao.setAttribute(k, v);
  new Function('navigator', 'document', 'setTimeout', 'clearTimeout', GUIAO_GUIA)(
    { clipboard: { writeText: () => Promise.resolve() } },
    { querySelectorAll: (q) => (q === '.minuta-copiar[data-texto]' ? [botao] : []) },
    () => 0, () => {});
  clique();
  await new Promise((r) => setImmediate(r));
  return estado.textContent;
}

describe('o tipo da minuta', () => {
  test('sem tipo é uma carta; o contrato tem as suas palavras; um tipo que não existe falha', () => {
    assert.equal(palavrasDaMinuta({ titulo: 'x' }), TIPOS_DE_MINUTA.carta);
    assert.equal(palavrasDaMinuta({ titulo: 'x', tipo: 'carta' }), TIPOS_DE_MINUTA.carta);
    assert.equal(TIPOS_DE_MINUTA.carta.aviso, AVISO_DA_MINUTA, 'a carta guarda o aviso de sempre');
    const c = palavrasDaMinuta({ titulo: 'x', tipo: 'contrato' });
    assert.equal(c.aviso.titulo, 'Este contrato é só uma proposta');
    assert.match(c.aviso.texto, /^Foi escrito a partir da lei/);
    assert.match(c.aviso.texto, /antes de o assinares, é sempre responsabilidade tua, como senhorio\.$/);
    assert.equal(c.comBotao, 'Copia o contrato com o botão ao canto');
    assert.equal(c.copiar, 'Copiar o contrato');
    assert.equal(c.copiado, 'Contrato copiado');
    for (const p of [c.aviso.titulo, c.aviso.texto, c.comBotao, c.copiar, c.copiado]) assert.doesNotMatch(p, /carta|envi/i, p);
    assert.throws(() => palavrasDaMinuta({ titulo: 'O acordo', tipo: 'acordo' }), /O acordo.*tipo que não existe: acordo/);
  });

  test('o guia dos quartos: o contrato diz «contrato» no aviso, na linha do botão, no botão e na confirmação', async () => {
    const g = guiaPorSlug('arrendar-quartos');
    assert.deepEqual(minutasDe(g).map((m) => m.tipo), ['contrato']);
    const h = await paginaGuia({ raiz: true, guia: g, guias: GUIAS }).text();
    const [m] = minutas(h);
    assert.ok(m, 'a página tem a minuta');
    assert.match(m, /<p class="nota-tit">Este contrato é só uma proposta<\/p>\s*<p>Foi escrito a partir da lei[^<]*antes de o assinares, é sempre responsabilidade tua, como senhorio\.<\/p>/);
    assert.match(m, /<span class="uso-com-botao" hidden>Copia o contrato com o botão ao canto<\/span>/);
    assert.match(m, /<button class="minuta-copiar" type="button" hidden aria-label="Copiar o contrato" data-texto="[^"]*" data-copiado="Contrato copiado">/);
    assert.doesNotMatch(moldura(m), /carta|enviares/i, 'nada à volta do contrato fala de uma carta');
    const botao = /<button class="minuta-copiar"[^>]*>/.exec(m)[0];
    const texto = /data-texto="([^"]*)"/.exec(botao)[1];
    assert.equal(await confirmacao({ 'data-texto': texto, 'data-copiado': 'Contrato copiado' }), 'Contrato copiado');
  });

  test('as cartas dos outros guias continuam a dizer «carta», sem o data-copiado', async () => {
    let vistas = 0;
    for (const g of GUIAS) {
      const tipos = minutasDe(g).map((m) => m.tipo || 'carta');
      if (!tipos.length) continue;
      const h = await paginaGuia({ raiz: true, guia: g, guias: GUIAS }).text();
      const ms = minutas(h);
      assert.equal(ms.length, tipos.length, g.slug);
      ms.forEach((m, i) => {
        if (tipos[i] !== 'carta') return;
        vistas++;
        assert.match(m, /<p class="nota-tit">Esta carta é só uma proposta<\/p>/, g.slug);
        assert.match(m, /antes de a enviares/, g.slug);
        assert.match(m, /<span class="uso-com-botao" hidden>Copia a carta com o botão ao canto<\/span>/, g.slug);
        assert.match(m, /<button class="minuta-copiar" type="button" hidden aria-label="Copiar a carta" data-texto="[^"]*">/, g.slug);
        assert.doesNotMatch(m, /data-copiado|contrato é só/, g.slug);
      });
    }
    assert.ok(vistas >= 3, 'as cartas dos guias (atualizar a renda, renda em atraso, acabar o contrato): ' + vistas);
    assert.equal(await confirmacao({ 'data-texto': 'A carta.' }), 'Carta copiada', 'sem data-copiado, a carta');
  });
});
