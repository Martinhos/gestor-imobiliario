// A janela dos tickets avisa quem está a testar numa versão antiga (KAN-416).
//
// O Martinho testou o KAN-416 com a v143 aberta no telemóvel, e os passos
// eram da v144: «Fala na Declaração do IRS». A app só procura versão nova ao
// arrancar, e nada o dizia. A lista e cada ticket passam a ter uma faixa com
// o «Atualizar» quando a versão publicada é mais nova do que a aberta.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarTudo, repor } from './arnes.js';

const app = carregarTudo();
const VERSAO = app.VERSAO;
afterEach(() => repor(app));
afterEach(() => { app.qaVersaoNova = 0; });

/* O /versao.json de mentira.
   Recebe: versao — a publicada, ou null sem rede.
   Devolve: os endereços pedidos (array que se vai enchendo). */
function publicada(versao) {
  const pedidos = [];
  app.fetch = (url, o) => {
    pedidos.push([url, o && o.cache]);
    return versao === null ? Promise.reject(new Error('sem rede')) : Promise.resolve({ ok: true, json: () => Promise.resolve({ versao, minima: 82 }) });
  };
  return pedidos;
}
const TICKET = { id: 'q1', cartao: 'KAN-9', ticket: true, status: 'human-tests', titulo: 'Um', body: 'x', created_at: 1, autor: { id: 'x', nome: 'Rita' } };

describe('a faixa da versão antiga nos tickets', () => {
  test('com uma mais nova publicada, a lista e o ticket dizem as duas versões e têm o «Atualizar»', async () => {
    const pedidos = publicada(VERSAO + 2);
    await app.qaVerVersao();
    assert.deepEqual(JSON.parse(JSON.stringify(pedidos)), [['/versao.json', 'no-store']], 'nunca da cache');
    app.qaLista.tickets = [];
    for (const h of [app.qaHtmlLista(), app.qaHtmlTopo(TICKET)]) {
      assert.ok(h.includes('Tens a versão ' + VERSAO + ' aberta, e já há a ' + (VERSAO + 2) + '.'), h.slice(0, 200));
      assert.match(h, /data-click="CW\.atualizarAgora\(\)">Atualizar<\/button>/);
    }
  });

  test('com a versão em dia, ou sem rede, não há faixa; e uma que deixa de haver sai', async () => {
    app.qaLista.tickets = [];
    publicada(VERSAO);
    await app.qaVerVersao();
    assert.doesNotMatch(app.qaHtmlLista() + app.qaHtmlTopo(TICKET), /qa-versao/);
    publicada(null);
    await app.qaVerVersao();
    assert.doesNotMatch(app.qaHtmlLista(), /qa-versao/);
    publicada(VERSAO + 1);
    await app.qaVerVersao();
    assert.match(app.qaHtmlLista(), /qa-versao/);
    publicada(VERSAO);
    await app.qaVerVersao();
    assert.doesNotMatch(app.qaHtmlLista(), /qa-versao/);
  });

  test('o ticket aberto repinta-se quando a versão muda', async () => {
    const antes = app.qaAssinatura(TICKET);
    publicada(VERSAO + 1);
    await app.qaVerVersao();
    assert.notEqual(app.qaAssinatura(TICKET), antes);
  });
});

describe('os botões de uma renda por confirmar no telemóvel (KAN-408)', () => {
  test('colunas iguais, e o «Confirmar e emiti o recibo» a toda a largura por baixo', () => {
    const css = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const i = css.indexOf('.acoes-renda{');
    assert.ok(i > 0);
    const bloco = css.slice(css.lastIndexOf('@media', i), css.indexOf('\n}', i));
    assert.match(bloco, /^@media\(max-width:520px\)/);
    assert.match(bloco, /\.acoes-renda>\.btn\{flex:1 1 0;min-width:0/, 'todos com a mesma largura');
    assert.match(bloco, /\.acoes-renda>\.btn\.com-recibo\{flex:1 0 100%;order:1\}/, 'o comprido numa linha só dele');
  });
});
