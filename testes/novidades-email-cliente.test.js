// A linha «Novidades por email» das Definições (KAN-581), na app: aparece com
// sessão, na secção «Comunicações» (KAN-583), a seguir aos «Avisos por email»; lê a escolha uma vez, diz o estado
// em palavras, grava a contrária ao toque e diz quando não deu; e a escolha de
// uma conta não passa para a seguinte. E é o único sítio onde se escolhem: nem o
// criar conta nem o ecrã dos Termos falam das novidades.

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
  test('só com sessão, logo a seguir aos avisos', () => {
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

  test('nem o criar conta nem o ecrã dos Termos falam das novidades por email', () => {
    const ler = (f) => readFileSync(new URL('../web/cloud/' + f, import.meta.url), 'utf8');
    const entrada = ler('entrada.js');
    assert.match(entrada, /id="cwa_terms"/, 'controlo: é este o formulário');
    assert.doesNotMatch(entrada, /novidades/i);
    app.document.getElementById = () => null;
    let ecra = null;
    app.document.body.appendChild = (el) => { if (el.id === 'cwTerms') ecra = el; return el; };
    app.showTermsGate('2026-12-26');
    assert.match(ecra.innerHTML, /Aceitar e continuar/, 'controlo: o ecrã da aceitação abriu');
    assert.doesNotMatch(ecra.innerHTML, /role="switch"/);
  });
});

describe('KAN-583: a secção «Comunicações» das Definições', () => {
  /* A secção tal como a raiz a pinta.
     Devolve: o HTML da secção, ou '' sem ela. */
  const seccao = () => (app.raizDasDefinicoes().match(/<section class="def-sec"><h2 class="def-sec-tit">Comunicações<\/h2>[\s\S]*?<\/section>/) || [''])[0];

  test('vem a seguir à Conta e junta os emails e as notificações, por esta ordem', () => {
    const titulos = [...app.raizDasDefinicoes().matchAll(/class="def-sec-tit">([^<]+)</g)].map((m) => m[1]);
    assert.deepEqual(titulos, ['Conta', 'Comunicações', 'Dinheiro e IRS', 'App']);
    const s = seccao();
    assert.deepEqual([...s.matchAll(/<b class="u-d-block">([^<]+)</g)].map((m) => m[1]), ['Avisos por email', 'Novidades por email', 'Notificações']);
    assert.match(s, /goSet\('notificacoes'\)/);
    assert.equal((app.raizDasDefinicoes().match(/>Notificações</g) || []).length, 1, 'o cartão antigo, na App, saiu');
  });

  test('diz que emails chegam sempre, e são os que o servidor manda sem perguntar', () => {
    assert.match(seccao(), /confirmar o email, repor a palavra-passe, as mudanças dos Termos e as respostas aos teus pedidos de ajuda\.<\/p>/);
    const correio = readFileSync(new URL('../worker/src/lib/correio.js', import.meta.url), 'utf8');
    for (const f of ['emailConfirmarEmail', 'emailReporPassword', 'emailTermos', 'emailRespostaPedido']) assert.ok(correio.includes('function ' + f + '('), f);
  });

  test('sem sessão não há secção', () => {
    app.CW.user = null;
    assert.equal(seccao(), '');
  });

  test('fora da app para Android, a linha e a página dizem que as notificações só chegam por ela', () => {
    app.Android = undefined;
    assert.match(seccao(), /Só na app para Android/);
    app.setPage = 'notificacoes';
    const p = app.vSettings();
    assert.match(p, /só chegam pela app para Android, e ativam-se lá/);
    assert.doesNotMatch(p, /avtMudarNasDefinicoes/, 'sem botão que não faria nada');
    app.Android = {};
    assert.match(app.vSettings(), /A app deste telemóvel ainda não as tem/);
  });
});
