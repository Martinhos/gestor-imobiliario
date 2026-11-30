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
import { carregarTudo, limpar, repor, igual } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo({ hoje: '2026-11-30' });
afterEach(() => repor(app));
const CSS = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'estilos.css'), 'utf8').replace(/\r\n/g, '\n');
const espera = () => new Promise((r) => setTimeout(r, 5));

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

describe('KAN-154-6 · o «É só meu» dá sinal e manda uma proposta só', () => {
  /* Uma conta com nuvem e uma casa só minha (H1, a T2 Arroios), com os donos
     de fora por confirmar; a API responde quando o teste quiser.
     Devolve: {api, toasts, renders, responder(ok, erro), botoes}. */
  function nuvem() {
    limpar(app);
    const api = [], toasts = [], renders = [], pendentes = [];
    app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
    const st = {
      me: { id: 'EU' },
      houses: [{ id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], updatedAt: 1, data: { id: 'H1', name: 'T2 Arroios', comproprietariosFora: null } }],
      records: [], userRecords: [], profiles: [], connections: [], roles: [], collaborators: [], invites: [], people: [], proposals: [],
      shareLink: null, shareRequests: { incoming: [], outgoing: [] }, sharedGroupRequests: { incoming: [], outgoing: [] }, sharedGroups: [],
    };
    app.db = app.rebuildDb(st);
    app.CW.state = st;
    app.api = (m, p, b) => { api.push({ m, p, b: JSON.parse(JSON.stringify(b)) }); return new Promise((ok, ko) => pendentes.push({ ok, ko })); };
    app.pullNow = () => Promise.resolve();
    janelasFalsas(app, 'paintThumbs', 'buildNav', 'save', 'setSyncBadge', 'subirPendentes');
    app.render = () => { renders.push(1); };
    app.toast = (m) => { toasts.push(m); };
    /* os dois botões «É só meu» desta casa no ecrã (o do aviso e o do cartão das quotas) */
    const botoes = [botao("imvSoMeu('H1')", 'É só meu'), botao("imvSoMeu('H1')", 'É só meu'), botao("imvAbrirQuotas('H1','sim')", 'Há outros donos')];
    app.document.querySelectorAll = (s) => (s === 'button[data-click]' ? botoes : []);
    const responder = (ok, erro) => { const x = pendentes.shift(); if (ok) x.ok({ ok: true, applied: true }); else x.ko(new Error(erro)); };
    return { api, toasts, renders, responder, botoes };
  }
  /* Um botão do DOM com o que o imovel.js:imvBotoesOcupados lê e escreve.
     Recebe: acao — o data-click; texto — o rótulo.
     Devolve: o botão falso (at — os atributos). */
  function botao(acao, texto) {
    const at = { 'data-click': acao };
    let html = texto;
    return {
      at,
      get innerHTML() { return html; }, set innerHTML(v) { html = String(v); },
      get textContent() { return html.replace(/<[^>]*>/g, ''); }, set textContent(v) { html = String(v); },
      getAttribute: (k) => (k in at ? at[k] : null), setAttribute: (k, v) => { at[k] = String(v); }, removeAttribute: (k) => { delete at[k]; },
    };
  }

  test('dois toques seguidos: uma proposta só, e os botões ficam ocupados logo no primeiro', async () => {
    const { api, toasts, renders, responder, botoes } = nuvem();
    const p = app.imvSoMeu('H1');
    assert.equal(api.length, 1, 'a proposta partiu');
    const [a, b, outro] = botoes;
    [a, b].forEach((x) => {
      assert.equal(x.at['aria-busy'], 'true');
      assert.equal(x.at['aria-disabled'], 'true');
      assert.equal(x.at['data-rotulo'], 'É só meu');
      assert.equal(x.textContent, 'A guardar…');
      assert.match(x.innerHTML, /^<span class="imv-roda" aria-hidden="true"><\/span>A guardar…$/);
    });
    assert.equal(outro.at['aria-busy'], undefined, '«Há outros donos» fica como estava');
    assert.equal(app.imvSoMeu('H1'), undefined, 'o segundo toque não faz nada');
    assert.equal(api.length, 1, 'e não manda outra proposta');
    assert.equal(renders.length, 0, 'nada se repintou antes de o servidor responder');
    responder(true);
    await p;
    igual(api.map((x) => [x.m, x.p, x.b.shares, x.b.fora, x.b.desde]), [['POST', '/api/houses/H1/proposal', { EU: 100 }, [], 'sempre']]);
    assert.equal(toasts.at(-1), 'T2 Arroios: guardado que não há outros donos fora da app.');
    assert.equal(renders.length, 1, 'repinta com o estado novo (o aviso sai por ele)');
    [a, b].forEach((x) => {
      assert.equal(x.at['aria-busy'], undefined);
      assert.equal(x.at['data-rotulo'], undefined);
      assert.equal(x.textContent, 'É só meu');
    });
    assert.equal(app.imvAcaoACaminho("imvSoMeu('H1')"), false);
  });

  test('a falha devolve os botões e diz porquê; tocar outra vez manda outra proposta', async () => {
    const { api, toasts, renders, responder, botoes } = nuvem();
    const p = app.imvSoMeu('H1');
    responder(false, 'Sem ligação ao servidor.');
    await p;
    assert.equal(toasts.at(-1), 'A resposta não seguiu: Sem ligação ao servidor.');
    assert.equal(renders.length, 0, 'nada mudou: nada a repintar');
    assert.equal(botoes[0].at['aria-busy'], undefined);
    assert.equal(botoes[0].textContent, 'É só meu');
    const p2 = app.imvSoMeu('H1');
    assert.equal(api.length, 2, 'livre outra vez');
    responder(true);
    await p2;
    assert.equal(toasts.at(-1), 'T2 Arroios: guardado que não há outros donos fora da app.');
  });

  test('a resposta seguiu e só a leitura do estado falhou: confirma na mesma', async () => {
    const { toasts, responder } = nuvem();
    app.pullNow = () => Promise.reject(new Error('sem rede'));
    const p = app.imvSoMeu('H1');
    responder(true);
    await p;
    await espera();
    assert.equal(toasts.at(-1), 'T2 Arroios: guardado que não há outros donos fora da app.');
  });

  test('um repinte a meio desenha os botões já ocupados: o do aviso da Declaração e o do cartão das quotas', async () => {
    const { responder } = nuvem();
    const r = { ano: 2026, avisos: [{ texto: 'Imóvel T2 Arroios: há mais donos além de ti?', nivel: 'aviso', acao: "imvSoMeu('H1')", acaoTexto: 'É só meu', acaoToca: 'dados',
      abrir: "imvAbrirQuotas('H1','sim')", abrirTexto: 'Há outros donos', toca: 'camada' }] };
    assert.match(app.fiscoObrigacoesCard(r, false), /<button type="button" class="btn sm primary" data-toca="dados" data-click="imvSoMeu\('H1'\)">É só meu<\/button>/, 'em repouso, como antes');
    const p = app.imvSoMeu('H1');
    assert.match(app.fiscoObrigacoesCard(r, false),
      /<button type="button" class="btn sm primary" data-toca="dados" data-click="imvSoMeu\('H1'\)" aria-busy="true" aria-disabled="true" data-rotulo="É só meu"><span class="imv-roda" aria-hidden="true"><\/span>A guardar…<\/button><button type="button" class="btn sm" data-toca="camada" data-click="imvAbrirQuotas\('H1','sim'\)">Há outros donos<\/button>/);
    assert.match(app.propFicha('H1'), /data-toca="dados" data-click="imvSoMeu\('H1'\)" aria-busy="true" aria-disabled="true" data-rotulo="É só meu"><span class="imv-roda"/, 'o cartão das quotas também');
    responder(true);
    await p;
    assert.match(app.fiscoObrigacoesCard(r, false), /data-click="imvSoMeu\('H1'\)">É só meu<\/button>/, 'acabou: livre');
  });

  test('o aviso da Declaração declara que escreve (data-toca dados)', () => {
    const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'app', 'fisco-avisos.js'), 'utf8');
    assert.match(src, /fiscoAvAcao\('properties',`imvSoMeu\('\$\{jsq\(p\.id\)\}'\)`,'É só meu','dados'\)/);
  });

  test('o ocupado vê-se pela frente: a roda na cor da letra, sem o desbotado de desativado, e parada com menos movimento', () => {
    const roda = regra('.imv-roda');
    assert.match(roda.border, /currentColor/);
    assert.match(roda.animation, /^roda var\(--volta\) linear infinite$/);
    assert.match(CSS, /@media\(prefers-reduced-motion:reduce\)\{\.imv-roda\{animation:none\}\}/);
    const oc = regra('.btn[aria-busy="true"][data-rotulo]');
    assert.equal(oc.cursor, 'progress');
    assert.ok(Number(oc.opacity) > 0.5, 'menos desbotado do que um botão desativado');
  });
});
