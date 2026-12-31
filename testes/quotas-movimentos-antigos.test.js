// A ficha do imóvel: o nome do cartão e da dobra com os dados da caderneta,
// do registo predial, da licença e do certificado energético, igual em todos
// os sítios onde se lê.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, limpar, repor } from './arnes.js';

const HOJE = '2026-12-31';
const app = carregarTudo({ hoje: HOJE });
afterEach(() => repor(app));

/* o texto que se lê num HTML: sem etiquetas, com os espaços normais */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

describe('KAN-579: os «dados registais» chamam-se «Dados oficiais»', () => {
  test('no cartão da ficha, na dobra do formulário, na dica da freguesia e na permissão do cargo', () => {
    limpar(app);
    app.db.properties = [app.normProp({ id: 'P1', name: 'T1 Graça', use: 'investimento', registry: '15937', freguesiaCodigo: '110623', licence: 'Alvará n.º 26/2013' })];
    const p = app.prop('P1');
    const cartao = lido(app.imvRegistais(p, true));
    assert.match(cartao, /^Dados oficiais /);
    assert.match(cartao, /descrição predial n\.º 15937/, 'o que lá está não mudou');
    app.pForm = app.normProp(JSON.parse(JSON.stringify(p)));
    const form = app.propBody(), dobra = form.slice(form.indexOf('id="fold_reg"'), form.indexOf('id="fold_text"'));
    assert.match(lido(dobra), /Dados oficiais/);
    assert.match(app.ROTULOS['house.edit'].hint, /quartos, dados oficiais, hipotecas/);
    for (const t of [cartao, lido(form), app.ROTULOS['house.edit'].hint]) assert.doesNotMatch(t, /regist(r)?ais/i);
  });
});
