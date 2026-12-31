// A linha «Novidades por email» das Definições (KAN-581), na app: aparece com
// sessão, a seguir aos «Avisos por email»; lê a escolha uma vez, diz o estado
// em palavras, grava a contrária ao toque e diz quando não deu; e a escolha de
// uma conta não passa para a seguinte. E o interruptor das novidades no criar conta.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { carregarTudo, repor } from './arnes.js';

const app = carregarTudo();
const assentar = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setTimeout(r, 0)); };
let pedidos, avisos, responde;
afterEach(() => repor(app));

beforeEach(() => {
  pedidos = []; avisos = []; responde = () => ({ ligado: true });
  app.CW.user = { id: 'u' + Math.random(), name: 'Maria', email: 'maria@rendorium.test' };
  app.authEl = null; app.tab = 'settings'; app.setPage = '';
  app.toast = (m) => avisos.push(m);
  app.api = (m, p, d) => {
    if (p !== '/api/conta/novidades') return Promise.resolve({});
    pedidos.push([m, d ? d.ligado : undefined]);
    try { return Promise.resolve(responde(m, d)); } catch (e) { return Promise.reject(e); }
  };
});

describe('KAN-581: «Novidades por email» nas Definições', () => {
  test('só com sessão, na Conta, logo a seguir aos avisos', () => {
    const raiz = app.raizDasDefinicoes();
    assert.ok(raiz.indexOf('id="aveDefinicoes"') > 0 && raiz.indexOf('id="nveDefinicoes"') > raiz.indexOf('id="aveDefinicoes"'));
    app.CW.user = null;
    assert.doesNotMatch(app.raizDasDefinicoes(), /id="nveDefinicoes"/);
  });

  test('lê a escolha uma vez, e diz o estado em palavras e no interruptor', async () => {
    assert.match(app.nveLinhaDasDefinicoes(), /aria-checked="false" aria-busy="true"[\s\S]*A ler a tua escolha…/);
    app.nveLinhaDasDefinicoes();
    await assentar();
    assert.deepEqual(pedidos, [['GET', undefined]]);
    assert.match(app.nveLinhaDasDefinicoes(), /role="switch" aria-checked="true"[\s\S]*Ligado: um email com o que mudou, quando sai uma versão nova/);
    assert.equal(pedidos.length, 1);
  });

  test('o toque grava a contrária e diz como ficou; a meio de um pedido não faz nada', async () => {
    app.nveLinhaDasDefinicoes(); await assentar();
    responde = (m, d) => ({ ligado: d.ligado });
    const p = app.nveMudarNasDefinicoes();
    assert.equal(app.nveMudarNasDefinicoes(), null);
    assert.equal(await p, true);
    assert.match(app.nveLinhaDasDefinicoes(), /aria-checked="false"[\s\S]*Desligado: não recebes estes emails/);
    assert.equal(await app.nveMudarNasDefinicoes(), true);
    assert.deepEqual(pedidos.slice(1), [['POST', false], ['POST', true]]);
    assert.deepEqual(avisos, ['Novidades desligadas. Deixas de receber estes emails.', 'Novidades ligadas. Recebes um email quando sair uma versão nova.']);
  });

  test('sem conseguir gravar fica como estava e diz-o; sem conseguir ler, o toque lê outra vez', async () => {
    app.nveLinhaDasDefinicoes(); await assentar();
    responde = () => { throw new Error('sem rede'); };
    assert.equal(await app.nveMudarNasDefinicoes(), false);
    assert.match(app.nveLinhaDasDefinicoes(), /aria-checked="true"/);
    assert.equal(avisos[0], 'Não deu para mudar as novidades por email. Tenta outra vez.');
    app.CW.user = { ...app.CW.user, id: 'outra' };
    app.nveLinhaDasDefinicoes(); await assentar();
    const h = app.nveLinhaDasDefinicoes();
    assert.match(h, /Não deu para ler a tua escolha\. Toca para tentar outra vez/);
    assert.doesNotMatch(h, /aria-busy/, 'e deixa tocar');
    await assentar();
    assert.equal(pedidos.filter((p) => p[0] === 'GET').length, 2, 'não fica a pedir sem parar');
    responde = () => ({ ligado: false });
    await app.nveMudarNasDefinicoes(); await assentar();
    assert.match(app.nveLinhaDasDefinicoes(), /Desligado/);
  });

  test('a resposta de uma conta que já saiu não conta para a seguinte', async () => {
    let soltar;
    responde = () => new Promise((r) => { soltar = r; });
    app.nveLinhaDasDefinicoes(); await assentar();
    app.CW.user = { ...app.CW.user, id: 'seguinte' };
    app.nveDaConta();
    soltar({ ligado: false }); await assentar();
    assert.equal(app.nveEstado.ligado, null);
  });

  test('criar conta: o interruptor vem ligado, não é obrigatório, e a escolha segue com o registo', () => {
    const h = app.caixaDasNovidades('cwa_novidades', true);
    assert.match(h, /<input type="checkbox" role="switch" id="cwa_novidades" checked>/);
    assert.doesNotMatch(h, /class="req"/);
    const entrada = readFileSync(new URL('../web/cloud/entrada.js', import.meta.url), 'utf8');
    assert.match(entrada, /payload\.novidades = !!nov\.checked;/);
  });
});
