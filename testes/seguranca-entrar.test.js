// O ?entrar=<token> no endereço (KAN-465): em produção sai do endereço e não
// faz mais nada; fora dela (o dev e as provas locais) entra sem sessão
// aberta, mas com a sessão de outra conta aberta pergunta primeiro «Entrar
// como …?» e não troca nada se a pessoa não disser que sim. Enquanto decide,
// o arranque da sessão aberta espera (sem corrida entre os dois /api/me). E a
// volta da ligação do /test (?entrou=1), que já não traz o token, entra com
// o cookie que o servidor deixou.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { carregarTudo, repor } from './arnes.js';

const app = carregarTudo();
afterEach(() => repor(app));
const ctx = app.__ctx;

const TOKEN = 'ab'.repeat(32);
const LS = 'gi_cloud_user';

/* Monta o browser à volta da entrada: o servidor fingido (o ambiente do
   /api/auth/config, quem é o token e quem é o cookie), a sessão aberta, e os
   espiões do recarregar, do endereço, da pergunta e dos avisos.
   Recebe: o — {ambiente, peloToken (a conta do Bearer, ou null), peloCookie
   (a do cookie, ou null), aberta (a sessão aberta no aparelho, ou null)}.
   Devolve: {pedidos, recargas, enderecos, perguntas, avisos}. */
function montar(o) {
  const pedidos = [], recargas = [], enderecos = [], perguntas = [], avisos = [];
  ctx.localStorage.clear();
  ctx.sessionStorage.clear();
  app.CW.user = o.aberta || null;
  if (o.aberta) ctx.localStorage.setItem(LS, JSON.stringify(o.aberta));
  app.CW._arranqueEmEspera = false;
  app.authCfg = undefined;
  ctx.location.pathname = '/';
  ctx.location.reload = () => recargas.push(1);
  ctx.history.replaceState = (a, b, url) => enderecos.push(url);
  ctx.fetch = (rota, op) => {
    const auth = op && op.headers && op.headers.Authorization;
    pedidos.push([rota, auth || '', op && op.credentials]);
    const resp = (corpo) => Promise.resolve({ ok: !!corpo, status: corpo ? 200 : 401, json: () => Promise.resolve(corpo) });
    if (rota === '/api/auth/config') return resp(o.ambiente === null ? { google: 'cid' } : { google: 'cid', ambiente: o.ambiente });
    if (rota === '/api/me') return resp(auth ? (auth === 'Bearer ' + TOKEN ? o.peloToken : null) : o.peloCookie);
    return resp(null);
  };
  app.confirmModal = (titulo, texto, sim) => perguntas.push({ titulo, texto, sim });
  app.toast = (m) => avisos.push(m);
  return { pedidos, recargas, enderecos, perguntas, avisos };
}

const guardada = () => JSON.parse(ctx.localStorage.getItem(LS) || 'null');
const ATACANTE = { id: 'ATK', email: 'atacante@x.pt', name: 'A' };
const VITIMA = { id: 'VIT', email: 'vitima@x.pt', name: 'V' };

describe('em produção o ?entrar= não faz nada', () => {
  test('sem sessão: sai do endereço, não pergunta ao servidor quem é o token, não guarda nada', async () => {
    const e = montar({ ambiente: 'producao', peloToken: ATACANTE });
    const r = await app.entrarPelaLigacao('?entrar=' + TOKEN);
    assert.equal(r, 'producao');
    assert.deepEqual(e.enderecos, ['/'], 'o endereço fica limpo logo');
    assert.ok(!e.pedidos.some((p) => p[0] === '/api/me'), 'o token nunca vai ao /api/me');
    assert.equal(guardada(), null);
    assert.deepEqual(e.recargas, []);
  });

  test('com sessão aberta: a da vítima fica, e a app arranca com ela', async () => {
    const e = montar({ ambiente: 'producao', peloToken: ATACANTE, aberta: VITIMA });
    assert.equal(await app.entrarPelaLigacao('?entrar=' + TOKEN + '&exemplo=1'), 'producao');
    assert.equal(guardada().id, 'VIT');
    assert.equal(ctx.sessionStorage.getItem('gi_exemplo'), null);
    assert.deepEqual(e.recargas, [1], 'recarrega para o arranque normal');
  });

  test('sem o ambiente na resposta (a porta do dev sem sessão) ou sem resposta, conta como produção', async () => {
    montar({ ambiente: null, peloToken: ATACANTE });
    assert.equal(await app.entrarPelaLigacao('?entrar=' + TOKEN), 'producao');
    assert.equal(guardada(), null);
    const e = montar({ ambiente: 'dev', peloToken: ATACANTE });
    ctx.fetch = () => Promise.reject(new Error('sem rede'));
    assert.notEqual(await app.entrarPelaLigacao('?entrar=' + TOKEN), 'trocou');
    assert.equal(guardada(), null);
    assert.deepEqual(e.recargas, []);
  });

  test('a volta da ligação do /test (?entrou=1) também não faz nada em produção', async () => {
    montar({ ambiente: 'producao', peloCookie: ATACANTE });
    assert.equal(await app.entrarPelaLigacao('?entrou=1'), 'producao');
    assert.equal(guardada(), null);
  });
});

describe('fora de produção, o ?entrar= com outra sessão aberta pergunta primeiro', () => {
  test('pergunta «Entrar como <email>?» e, sem resposta, não troca nada', async () => {
    const e = montar({ ambiente: 'percurso', peloToken: ATACANTE, aberta: VITIMA });
    const fim = app.entrarPelaLigacao('?entrar=' + TOKEN);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(e.perguntas.length, 1);
    assert.equal(e.perguntas[0].titulo, 'Entrar como atacante@x.pt?');
    assert.match(e.perguntas[0].texto, /vitima@x\.pt/, 'diz em que conta a pessoa está');
    assert.equal(guardada().id, 'VIT', 'enquanto não responde, fica a dela');
    assert.equal(app.CW._arranqueEmEspera, true, 'e o arranque espera pela resposta');
    assert.deepEqual(e.recargas, []);
    // a pessoa diz que sim: aí entra
    e.perguntas[0].sim();
    assert.equal(await fim, 'trocou');
    assert.deepEqual(guardada(), { id: 'ATK', email: 'atacante@x.pt', name: 'A', token: TOKEN });
    assert.deepEqual(e.recargas, [1]);
  });

  test('fechar a pergunta sem dizer que sim (Cancelar, o X, o fundo) não troca, e a app arranca na conta dela', async () => {
    const e = montar({ ambiente: 'dev', peloToken: ATACANTE, aberta: VITIMA });
    const camada = {};
    // a janela da casa: o confirmModal empilha uma camada, que o closeModal fecha com o aoFechar dela
    app.confirmModal = (titulo, texto, sim) => { e.perguntas.push({ titulo, texto, sim }); app.modalStack.push(camada); };
    const fim = app.entrarPelaLigacao('?entrar=' + TOKEN);
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(e.perguntas.length, 1);
    app.modalStack.pop();
    camada.aoFechar('fundo');
    assert.equal(await fim, 'recusou');
    assert.deepEqual(guardada(), VITIMA, 'a sessão dela fica');
    assert.deepEqual(e.recargas, [1], 'recarrega uma vez, para o arranque que esperou');
    assert.equal(app.CW._arranqueEmEspera, false);
  });

  test('o email que vai no texto da pergunta sai escapado', async () => {
    const e = montar({ ambiente: 'dev', peloToken: { id: 'ATK', email: '<b>x</b>@x.pt', name: 'A' }, aberta: VITIMA });
    app.entrarPelaLigacao('?entrar=' + TOKEN);
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(!e.perguntas[0].texto.includes('<b>x</b>'));
    assert.match(e.perguntas[0].texto, /&lt;b&gt;x&lt;\/b&gt;@x\.pt/);
  });

  test('a mesma conta não pergunta nem troca: segue com a sessão que já lá estava', async () => {
    const e = montar({ ambiente: 'dev', peloToken: VITIMA, aberta: VITIMA });
    assert.equal(await app.entrarPelaLigacao('?entrar=' + TOKEN), 'mesma');
    assert.equal(e.perguntas.length, 0);
    assert.deepEqual(guardada(), VITIMA);
  });

  test('sem sessão aberta entra como dantes, com a marca dos dados de exemplo', async () => {
    const e = montar({ ambiente: 'percurso', peloToken: ATACANTE });
    assert.equal(await app.entrarPelaLigacao('?entrar=' + TOKEN + '&exemplo=1'), 'trocou');
    assert.equal(e.perguntas.length, 0);
    assert.deepEqual(guardada(), { id: 'ATK', email: 'atacante@x.pt', name: 'A', token: TOKEN });
    assert.equal(ctx.sessionStorage.getItem('gi_exemplo'), '1');
    assert.deepEqual(e.recargas, [1]);
    assert.ok(e.pedidos.some((p) => p[0] === '/api/me' && p[1] === 'Bearer ' + TOKEN && p[2] === 'omit'),
      'o /api/me do token vai sem o cookie: um token que não vale não cai no cookie');
  });

  test('um token que não vale avisa e não guarda nada', async () => {
    const e = montar({ ambiente: 'dev', peloToken: null });
    assert.equal(await app.entrarPelaLigacao('?entrar=' + TOKEN), 'invalida');
    assert.equal(guardada(), null);
    assert.deepEqual(e.avisos, ['Essa ligação de entrada já não vale.']);
  });
});

describe('a volta da ligação do /test entra pelo cookie', () => {
  test('sem sessão aberta: guarda a conta do cookie, sem token, e recarrega', async () => {
    const e = montar({ ambiente: 'dev', peloCookie: { id: 'T1', email: 'teste-t1@teste.rendorium.com', name: 'Conta de teste' } });
    assert.equal(await app.entrarPelaLigacao('?entrou=1&exemplo=1'), 'trocou');
    assert.deepEqual(guardada(), { id: 'T1', email: 'teste-t1@teste.rendorium.com', name: 'Conta de teste' });
    assert.equal(ctx.sessionStorage.getItem('gi_exemplo'), '1');
    assert.deepEqual(e.enderecos, ['/']);
    assert.ok(e.pedidos.some((p) => p[0] === '/api/me' && p[1] === '' && p[2] === 'same-origin'), 'só com o cookie');
  });

  test('com outra conta de teste aberta: passa à do cookie sem perguntar (foi o servidor que a deu a este browser)', async () => {
    const e = montar({ ambiente: 'dev', peloCookie: { id: 'T2', email: 't2@teste.rendorium.com', name: 'T' }, aberta: { id: 'T1', email: 't1@teste.rendorium.com', token: TOKEN } });
    assert.equal(await app.entrarPelaLigacao('?entrou=1'), 'trocou');
    assert.equal(e.perguntas.length, 0);
    assert.deepEqual(guardada(), { id: 'T2', email: 't2@teste.rendorium.com', name: 'T' }, 'e sem o token antigo');
  });

  test('a mesma conta, já sem token: fica, e recarrega uma vez para o arranque que ficou à espera', async () => {
    const e = montar({ ambiente: 'dev', peloCookie: VITIMA, aberta: VITIMA });
    assert.equal(await app.entrarPelaLigacao('?entrou=1'), 'mesma');
    assert.deepEqual(guardada(), VITIMA);
    assert.deepEqual(e.recargas, [1]);
  });
});

describe('o arranque e o endereço', () => {
  test('sem nada no endereço não mexe em nada', async () => {
    const e = montar({ ambiente: 'dev', aberta: VITIMA });
    assert.equal(await app.entrarPelaLigacao(''), 'nada');
    assert.equal(await app.entrarPelaLigacao('?convite=x'), 'nada');
    assert.deepEqual(e.enderecos, []);
    assert.equal(app.CW._arranqueEmEspera, false);
  });

  test('um ?entrar= mal feito sai do endereço e fica por aí', async () => {
    const e = montar({ ambiente: 'dev', aberta: VITIMA });
    assert.equal(await app.entrarPelaLigacao('?entrar=xyz'), 'nada');
    assert.deepEqual(e.enderecos, ['/']);
    assert.equal(e.pedidos.length, 0);
  });

  test('o arranque da sessão aberta espera pela ligação: está antes do arranque com sessão', () => {
    const ent = readFileSync(new URL('../web/cloud/entrada.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const espera = ent.indexOf('if (CW._arranqueEmEspera) {');
    const sessao = ent.indexOf('if (CW.user) {\n  // sessão em cache');
    assert.ok(espera > -1 && sessao > espera, 'o «espera» vem primeiro');
    assert.ok(ent.indexOf('entrarPelaLigacao(location.search)') > -1 && ent.indexOf('entrarPelaLigacao(location.search)') < espera,
      'e a ligação lê-se antes do arranque');
  });
});
