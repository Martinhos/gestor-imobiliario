// O cartão «O que o art. 41.º do CIRS deixa deduzir» (KAN-423): além do IMI
// e do selo (n.º 5), a lei deixa deduzir as obras de conservação e manutenção
// pagas nos 24 meses antes do início do arrendamento, se o imóvel não teve
// outro uso entretanto (n.º 7). A app trata-as na coluna «Obras antes do
// arrendamento (24 meses)», e o cartão diz as duas exceções.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-12-19' });
afterEach(() => repor(app));

describe('o cartão do art. 41.º', () => {
  test('diz as duas exceções, com a condição do n.º 7 e a coluna da app', () => {
    const nota = (app.cartaoDoArt41().match(/<p class="small">([\s\S]*?)<\/p>/) || ['', ''])[1];
    assert.match(nota, /Há duas exceções\./);
    assert.match(nota, /O IMI e o imposto do selo contam os do ano em que o imóvel deu rendas, mesmo pagos com ele vazio \(art\. 41\.º n\.º 5\)/);
    assert.match(nota, /obras de conservação e manutenção pagas nos 24 meses antes do início do arrendamento também contam, se o imóvel não teve outro uso entretanto/);
    assert.match(nota, /«Obras antes do arrendamento \(24 meses\)» \(art\. 41\.º n\.º 7\)/);
  });
  test('a coluna que o cartão nomeia é a da app', () => {
    const col = app.IRS_COLUNAS.find(x => x[0] === 'obras24');
    assert.ok(app.cartaoDoArt41().includes('«' + col[1] + '»'));
  });
});
