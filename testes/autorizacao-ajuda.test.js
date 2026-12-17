// A autorização da equipa do lado da pessoa (KAN-528): a equipa pede para ver
// a conta num pedido, e é na ficha desse pedido que a pessoa lê o que a equipa
// vê e não pode, por quanto tempo, e autoriza ou recusa; autorizada, vê até
// quando e remove-a. Na lista dos pedidos, a marca «A equipa pede para ver a
// tua conta». A Ajuda já não tem o botão da autorização geral: explica como
// funciona e mostra quem da equipa viu a conta. O email abre o pedido pelo
// endereço (?pedido=<id>).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo();
afterEach(() => repor(app));

const DIA = 24 * 3600 * 1000;
const ANO = new Date().getFullYear();
const P1 = '11111111-2222-4333-8444-555555555555';
const P2 = '66666666-7777-4888-9999-000000000000';

/* A Ajuda com o estado da autorização já lido (ou por ler) e as janelas e os
   avisos observáveis; o render e o carregar dos pedidos calados. Os pedidos
   da pessoa: P1 em curso e P2 concluído.
   Recebe: estado — o que o GET devolve, ou null (ainda não se sabe).
   Devolve: {janelas, avisos, pedidos} — os pedidos feitos à API. */
function montar(estado) {
  const janelas = janelasFalsas(app, 'render', 'loadTickets');
  app.modalStack.length = 0;
  const avisos = [];
  app.toast = (m) => avisos.push(m);
  const pedidos = [];
  app.api = (m, p, d) => { pedidos.push([m, p, d]); return new Promise(() => {}); };
  app.CW.autorizacao = estado;
  app.CW._autzFalhou = false;
  app.CW._autzAPedir = false;
  app.CW._autzEm = Date.now();
  app.CW.tickets = [
    { id: P1, kind: 'problema', subject: 'O recibo não abre', body: 'x', status: 'resolucao', created_at: Date.now(), updated_at: Date.now(), respostas: [] },
    { id: P2, kind: 'problema', subject: 'Já está', body: 'y', status: 'concluido', created_at: Date.now(), updated_at: Date.now(), respostas: [] },
  ];
  return { janelas, avisos, pedidos };
}

/* O estado de um pedido, como o GET o devolve.
   Recebe: estado — 'pedida', 'em-vigor', 'recusada' ou 'acabou'; expiraAt (opcional).
   Devolve: o objeto do pedido. */
const est = (estado, expiraAt) => ({ estado, pedidaAt: Date.now() - DIA, aceiteAt: estado === 'em-vigor' ? Date.now() - 1000 : null, expiraAt: expiraAt || Date.now() + 6 * DIA, fimAt: null });

/* O GET com um só pedido.
   Recebe: id; e — o estado do pedido; vistas (opcional).
   Devolve: o estado. */
const com = (id, e, vistas) => ({ pedidos: { [id]: e }, vistas: vistas || [] });

describe('na ficha do pedido em que a equipa pede (KAN-528)', () => {
  test('à espera: o título, o que a equipa vê e não pode, quanto tempo, e «Recusar» e «Autorizar»', () => {
    const { janelas, pedidos } = montar(com(P1, est('pedida')));
    app.CW.pedidoAbrir(P1);
    const { b, f } = janelas[0];
    assert.match(b, /<div class="flabel">A equipa pede para ver a tua conta para resolver este pedido<\/div>/);
    assert.match(b, /<b>A equipa vê<\/b> tudo o que tens na app, só para ler/);
    assert.match(b, /<b>A equipa não pode<\/b> mudar nem apagar nada, nem ver a tua palavra-passe/);
    assert.match(b, /<b>Quanto tempo:<\/b> enquanto este pedido estiver aberto, até 7 dias\. Podes remover a autorização quando quiseres\./);
    // recusar não muda nada, dito no sítio onde se decide (EDPB 05/2020, pontos 46 e 47)
    assert.match(b, /<b>Se recusares<\/b>, respondemos na mesma ao teu pedido, com o que nos contares\./);
    assert.match(b, /data-click="CW\.readDoc\(event,'privacidade'\)">Política de Privacidade<\/a>/);
    assert.match(b, new RegExp('data-click="CW\\.autorizacaoRecusar\\(\'' + P1 + '\'\\)">Recusar</button>'));
    assert.match(b, new RegExp('class="btn sm primary"[^>]*data-click="CW\\.autorizacaoAceitar\\(\'' + P1 + '\'\\)">Autorizar</button>'));
    // à espera vai logo a seguir ao assunto, antes do que a pessoa escreveu
    assert.ok(b.indexOf('A equipa pede para ver') < b.indexOf('Resposta'));
    assert.match(f, /Fechar/);
    assert.equal(pedidos.filter((p) => p[0] !== 'GET').length, 0, 'abrir o pedido não responde nada');
  });

  test('«Autorizar» faz o POST no pedido, diz até quando vale e mostra o estado novo', async () => {
    const { avisos, pedidos, janelas } = montar(com(P1, est('pedida')));
    const expira = Date.now() + 7 * DIA;
    app.api = (m, p, d) => { pedidos.push([m, p, d]); return Promise.resolve(com(P1, est('em-vigor', expira))); };
    app.CW.autorizacaoAceitar(P1);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(pedidos.map((p) => [p[0], p[1], JSON.stringify(p[2])]), [['POST', '/api/conta/autorizacao-equipa/' + P1, '{"resposta":"autorizar"}']]);
    assert.deepEqual(avisos, ['Autorizada até ' + app.ateQuandoAutorizada(expira) + ', ou até este pedido ficar concluído.']);
    app.CW.pedidoAbrir(P1);
    const b = janelas[janelas.length - 1].b;
    assert.match(b, new RegExp('<b class="az-on">Autorizada</b> até ' + app.ateQuandoAutorizada(expira).replace(/[/]/g, '\\/') + ', ou até este pedido ficar concluído'));
    assert.match(b, new RegExp('data-click="CW\\.autorizacaoRemover\\(\'' + P1 + '\'\\)">Remover a autorização</button>'));
    assert.doesNotMatch(b, />Autorizar</);
  });

  test('«Recusar» faz o POST com recusar e diz que a equipa não vê', async () => {
    const { avisos, pedidos } = montar(com(P1, est('pedida')));
    app.api = (m, p, d) => { pedidos.push([m, p, d]); return Promise.resolve(com(P1, est('recusada'))); };
    app.CW.autorizacaoRecusar(P1);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(pedidos.map((p) => JSON.stringify(p[2])), ['{"resposta":"recusar"}']);
    assert.deepEqual(avisos, ['Recusaste. A equipa não vê a tua conta neste pedido.']);
    assert.match(app.corpoDoPedidoAjuda(app.CW.tickets[0]), /Recusaste\. A equipa não vê a tua conta neste pedido\./);
  });

  test('«Remover a autorização» faz o DELETE desse pedido', async () => {
    const { avisos, pedidos } = montar(com(P1, est('em-vigor')));
    app.api = (m, p, d) => { pedidos.push([m, p, d]); return Promise.resolve(com(P1, Object.assign(est('acabou'), { fimAt: Date.now() }))); };
    app.CW.autorizacaoRemover(P1);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(pedidos.map((p) => p[0] + ' ' + p[1]), ['DELETE /api/conta/autorizacao-equipa/' + P1]);
    assert.deepEqual(avisos, ['Autorização removida. A equipa deixa de ver a tua conta.']);
    assert.match(app.corpoDoPedidoAjuda(app.CW.tickets[0]), /A autorização para a equipa ver a tua conta neste pedido acabou\./);
  });

  test('o erro do servidor vai para o aviso, e o estado lê-se de novo', async () => {
    const { avisos, pedidos } = montar(com(P1, est('pedida')));
    app.api = (m, p, d) => { pedidos.push([m, p, d]); return m === 'GET' ? new Promise(() => {}) : Promise.reject(new Error('A equipa não está à espera de autorização neste pedido.')); };
    app.CW.autorizacaoAceitar(P1);
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(avisos, ['A equipa não está à espera de autorização neste pedido.']);
    assert.deepEqual(pedidos.map((p) => p[0]), ['POST', 'GET']);
  });

  test('o prazo que passou com a página aberta já não se diz autorizado nem à espera', () => {
    montar(com(P1, est('em-vigor', Date.now() - 1000)));
    const h = app.corpoDoPedidoAjuda(app.CW.tickets[0]);
    assert.doesNotMatch(h, /Autorizada|Autorizar/);
    assert.match(h, /acabou/);
    montar(com(P1, est('pedida', Date.now() - 1000)));
    assert.doesNotMatch(app.corpoDoPedidoAjuda(app.CW.tickets[0]), /Autorizar/);
  });

  test('num pedido sem nada da equipa, nada aparece; num concluído, só a autorização em vigor', () => {
    montar({ pedidos: {}, vistas: [] });
    assert.doesNotMatch(app.corpoDoPedidoAjuda(app.CW.tickets[0]), /A equipa e a tua conta|A equipa pede/);
    montar(com(P2, Object.assign(est('acabou'), { fimAt: Date.now() })));
    assert.doesNotMatch(app.corpoDoPedidoAjuda(app.CW.tickets[1]), /A equipa e a tua conta|acabou/);
  });

  test('abrir a ficha sem o estado lido vai buscá-lo, e não afirma nada antes', () => {
    const { pedidos, janelas } = montar(null);
    app.CW.pedidoAbrir(P1);
    assert.deepEqual(pedidos.map((p) => p[0] + ' ' + p[1]), ['GET /api/conta/autorizacao-equipa']);
    assert.doesNotMatch(janelas[0].b, /A equipa pede|Autorizada/);
  });

  test('o HTML não leva style= nem on…= (a CSP), e nenhum texto tem uma data ISO', () => {
    montar(com(P1, est('pedida')));
    for (const e of ['pedida', 'em-vigor', 'recusada', 'acabou']) {
      app.CW.autorizacao = com(P1, est(e));
      const h = app.corpoDoPedidoAjuda(app.CW.tickets[0]) + app.linhaDoPedidoAjuda(app.CW.tickets[0]);
      assert.doesNotMatch(h, /\sstyle=|\son[a-z]+=/, e);
      assert.doesNotMatch(h.replace(/<[^>]+>/g, ''), /\d{4}-\d{2}-\d{2}/, e);
    }
  });
});

describe('na lista dos pedidos', () => {
  test('a marca «A equipa pede para ver a tua conta» à espera, e até quando, autorizada', () => {
    montar(com(P1, est('pedida')));
    assert.match(app.linhaDoPedidoAjuda(app.CW.tickets[0]), /<span class="az-marca az-marca-pede">A equipa pede para ver a tua conta<\/span>/);
    const expira = Date.now() + 2 * DIA;
    montar(com(P1, est('em-vigor', expira)));
    assert.match(app.linhaDoPedidoAjuda(app.CW.tickets[0]), new RegExp('A equipa pode ver a tua conta até ' + app.ateQuandoAutorizada(expira).replace(/[/]/g, '\\/')));
    montar(com(P1, est('recusada')));
    assert.doesNotMatch(app.linhaDoPedidoAjuda(app.CW.tickets[0]), /az-marca/);
  });
});

describe('a secção da Ajuda', () => {
  test('sem o botão da autorização geral: explica que é num pedido, e «Ninguém da equipa viu a tua conta»', () => {
    montar({ pedidos: {}, vistas: [] });
    const h = app.vAjuda();
    assert.match(h, /<h2>A equipa e a tua conta<\/h2>/);
    assert.match(h, /A equipa só vê a tua conta com a tua autorização, dada num pedido teu: a equipa pede no pedido, e tu autorizas ou recusas lá\./);
    assert.match(h, /Vale enquanto o pedido estiver aberto, até 7 dias\./);
    assert.match(h, /Ninguém da equipa viu a tua conta\./);
    assert.doesNotMatch(h, /autorizacaoAbrir|autorizacaoDar|autorizacaoPrazo|Autorizar a equipa a ver a minha conta|24 horas/);
    assert.ok(h.indexOf('Os teus pedidos') < h.indexOf('A equipa e a tua conta'));
    assert.ok(h.indexOf('A equipa e a tua conta') < h.indexOf('aj-rodape'));
    assert.equal(typeof app.CW.autorizacaoAbrir, 'undefined');
    assert.equal(typeof app.CW.autorizacaoDar, 'undefined');
  });

  test('a lista das vistas: «Vista por Ana (equipa) a 12/12, 10:40», com o nome escapado', () => {
    montar({ pedidos: {}, vistas: [
      { nome: 'Ana', inicioAt: new Date(ANO, 11, 12, 10, 40).getTime(), fimAt: null },
      { nome: 'Rui <b>', inicioAt: new Date(ANO, 11, 10, 9, 5).getTime(), fimAt: new Date(ANO, 11, 10, 9, 20).getTime() },
    ] });
    const itens = app.vAjuda().match(/<li>Vista por [\s\S]*?<\/li>/g) || [];
    assert.equal(itens.length, 2);
    assert.equal(itens[0].replace(/<[^>]+>/g, ''), 'Vista por Ana (equipa) a 12/12, 10:40');
    assert.equal(itens[1].replace(/<[^>]+>/g, ''), 'Vista por Rui &lt;b&gt; (equipa) a 10/12, 09:05');
  });

  test('a data lê-se como em Portugal, com o dia da semana, e o ano só quando não é o deste ano', () => {
    const sab = new Date(2026, 11, 19, 10, 40).getTime();
    assert.equal(app.ateQuandoAutorizada(sab), 'sábado, 19/12' + (ANO !== 2026 ? '/2026' : '') + ', 10:40');
    assert.equal(app.diaEHoraDaAutorizacao(new Date(ANO - 1, 11, 12, 10, 40).getTime()), '12/12/' + (ANO - 1) + ', 10:40');
  });

  test('antes de saber não afirma nada; se a leitura falhou diz isso, com «Tentar de novo»', () => {
    montar(null);
    let h = app.vAjuda();
    assert.match(h, /À espera do servidor\.<\/b> Já te dizemos quem da equipa viu a tua conta/);
    app.CW._autzFalhou = true;
    h = app.vAjuda();
    assert.match(h, /Não deu para saber quem da equipa viu a tua conta\./);
    assert.match(h, /data-click="CW\.autorizacaoDeNovo\(\)">Tentar de novo/);
  });
});

describe('o pedido que vem no endereço (o email)', () => {
  test('?pedido=<id> sai do endereço e fica guardado; um id que não é de pedido é ignorado', () => {
    const guardado = {};
    const loc = app.location;
    const ss = app.sessionStorage;
    const hist = app.history;
    let novo = null;
    try {
      app.sessionStorage = { setItem: (k, v) => { guardado[k] = v; }, getItem: (k) => guardado[k] || null, removeItem: (k) => { delete guardado[k]; } };
      app.history = { replaceState: (a, b, u) => { novo = u; } };
      app.location = { search: '?pedido=' + P1 + '&x=1', pathname: '/', hash: '' };
      assert.equal(app.ajPedidoDoEndereco(), P1);
      assert.equal(guardado.aj_pedido, P1);
      assert.equal(novo, '/?x=1');
      app.location = { search: '?pedido=..%2Fapi', pathname: '/', hash: '' };
      assert.equal(app.ajPedidoDoEndereco(), '');
    } finally {
      app.location = loc; app.sessionStorage = ss; app.history = hist;
    }
  });

  test('com sessão, abre a Ajuda e o pedido quando os pedidos chegam', () => {
    const { janelas } = montar(com(P1, est('pedida')));
    const guardado = { aj_pedido: P1 };
    const ss = app.sessionStorage;
    const idas = [];
    const go = app.go, goSet = app.goSet, user = app.CW.user, tickets = app.CW.tickets, auth = app.authEl;
    try {
      app.sessionStorage = { setItem: (k, v) => { guardado[k] = v; }, getItem: (k) => guardado[k] || null, removeItem: (k) => { delete guardado[k]; } };
      app.go = (t) => idas.push('go ' + t);
      app.goSet = (p) => idas.push('set ' + p);
      app.CW.user = { id: 'U1' };
      app.CW.tickets = null;
      // com o ecrã de entrada à vista, espera
      app.authEl = { style: { display: 'flex' } };
      assert.equal(app.ajTentarPedido(), false);
      assert.deepEqual(idas, []);
      app.authEl = { style: { display: 'none' } };
      assert.equal(app.ajTentarPedido(), true);
      assert.deepEqual(idas, ['go settings', 'set ajuda']);
      assert.equal(guardado.aj_pedido, undefined, 'só uma vez');
      assert.equal(janelas.length, 0, 'os pedidos ainda não chegaram');
      app.CW.tickets = tickets;
      app.ajAbrirPedidoGuardado();
      assert.equal(janelas.length, 1);
      assert.match(janelas[0].b, /A equipa pede para ver a tua conta/);
    } finally {
      app.sessionStorage = ss; app.go = go; app.goSet = goSet; app.CW.user = user; app.authEl = auth;
    }
  });
});
