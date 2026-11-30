// Os quartos do formulário do imóvel e o «É só meu» dos donos (a ronda de
// 2026-11-30 dos subtickets do IRS):
// - KAN-152-5: cada quarto num cartão, com o nome, a parte da casa e o
//   remover numa linha; o cabeçalho tem as mesmas três colunas, recuado o
//   contorno e a folga do cartão, e por isso «Parte da casa» fica por cima
//   dos campos da parte (antes, o remover depois da parte empurrava o título
//   para o fim da linha);
// - KAN-154-6: com nuvem, tocar em «É só meu» ocupa logo os botões dessa casa
//   («A guardar…», aria-busy, aria-disabled) e um segundo toque não manda
//   outra proposta; com a resposta, o aviso sai pelo estado novo e fica a
//   confirmação; numa falha, os botões voltam e o aviso diz porquê. Um
//   repinte a meio desenha os botões já ocupados (na Declaração e no cartão
//   das quotas).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarTudo, limpar, repor } from './arnes.js';

const app = carregarTudo({ hoje: '2026-11-30' });
afterEach(() => repor(app));
const CSS = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'estilos.css'), 'utf8').replace(/\r\n/g, '\n');

/* As declarações de uma regra do CSS de topo (a última com esse seletor
   exato no começo de uma linha: as de dentro de um @media ficam de fora).
   Recebe: sel — o seletor, tal como está escrito.
   Devolve: {propriedade: valor}. */
function regra(sel) {
  const re = new RegExp('(?:^|\\n)' + sel.replace(/[.*+?^${}()|[\]\\>]/g, '\\$&') + '\\{([^}]*)\\}', 'g');
  let m, ultimo = null;
  while ((m = re.exec(CSS))) ultimo = m[1];
  assert.ok(ultimo !== null, 'a regra ' + sel + ' existe');
  const o = {};
  ultimo.split(';').forEach((d) => { const i = d.indexOf(':'); if (i > 0) o[d.slice(0, i).trim()] = d.slice(i + 1).trim(); });
  return o;
}

describe('KAN-152-5 · os quartos em cartões, com o cabeçalho alinhado às percentagens', () => {
  /* O formulário de um imóvel por quartos, pintado.
     Devolve: o HTML. */
  function formulario() {
    limpar(app);
    app.CW.user = null;
    app._imvForaPT = null;
    app.pForm = app.normProp({ id: 'Q1', name: 'T4', rentalMode: 'quartos', rooms: [{ id: 'r1', name: 'Quarto A', parte: 18 }, { id: 'r2', name: 'Quarto B' }] });
    app.imvForaIniciar('p', app.pForm.comproprietariosFora);
    return app.propBody();
  }

  test('cada quarto é um cartão com o nome, a parte e o remover, por esta ordem', () => {
    const h = formulario();
    const cartoes = h.match(/<div class="roomrow imv-quarto" data-parte="q-r\d">[\s\S]*?<\/button><\/div>/g) || [];
    assert.equal(cartoes.length, 2, 'um cartão por quarto');
    cartoes.forEach((c, i) => {
      const id = 'r' + (i + 1);
      const ordem = [c.indexOf('id="p_room_' + id + '"'), c.indexOf('<span class="imv-pct"><input id="p_room_parte_' + id + '"'), c.indexOf('data-click="delRoom(\'' + id + '\')"')];
      assert.ok(ordem.every((x) => x > 0) && ordem[0] < ordem[1] && ordem[1] < ordem[2], 'nome, parte e remover: ' + ordem);
    });
  });

  test('o cabeçalho tem as três colunas: o título, «Parte da casa» e o «?», irmãos', () => {
    const h = formulario();
    assert.match(h, /<div class="imv-quartos-cab"><div class="flabel">Quartos <span class="imv-quartos-nome">\(nome&nbsp;opcional\)<\/span><\/div>\s*<span class="imv-quartos-parte">Parte da casa<\/span><button type="button" class="imv-ajuda" data-toca="camada" data-click="imvExplicarParte\(\)"[^>]*>[\s\S]*?<\/button><\/div>/);
  });

  test('o cabeçalho e o cartão usam as mesmas colunas, e o cabeçalho recua o contorno e a folga do cartão', () => {
    const cab = regra('.imv-quartos-cab'), card = regra('.imv-quarto');
    assert.equal(cab.display, 'grid');
    assert.equal(card.display, 'grid');
    assert.equal(cab['grid-template-columns'], card['grid-template-columns'], 'as mesmas colunas');
    assert.match(card['grid-template-columns'], /^minmax\(0,1fr\) 104px 44px$/, 'o nome estica, a parte com os 104px do campo, o remover com 44');
    assert.equal(cab['column-gap'], card['column-gap']);
    const px = (v) => Number(String(v).replace('px', ''));
    const [, cardX] = card.padding.split(/\s+/);
    const borda = px((card.border || '').split(/\s+/)[0]);
    const [, cabX] = cab.padding.split(/\s+/);
    assert.equal(px(cabX), borda + px(cardX), 'o recuo do cabeçalho = o contorno + a folga do cartão');
    assert.equal(regra('.imv-quartos-cab>.imv-quartos-parte')['grid-column'], '2', '«Parte da casa» por cima da coluna da parte');
    assert.equal(regra('.imv-quartos-cab>.imv-quartos-parte')['justify-self'], 'center');
    assert.equal(regra('.imv-quartos-cab>.imv-ajuda')['grid-column'], '3', 'o «?» por cima do remover');
    assert.match(card.border, /var\(--line\)/, 'o contorno por token (fica no escuro forçado)');
  });

  test('o erro de uma parte continua a ir para baixo do cartão do quarto', () => {
    const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'app', 'imovel.js'), 'utf8');
    assert.match(src, /const linha=e\.closest\('\.roomrow'\);if\(linha\)linha\.insertAdjacentElement\('afterend',p\)/);
    assert.match(formulario(), /class="roomrow imv-quarto"/, 'o cartão é um .roomrow');
  });
});
