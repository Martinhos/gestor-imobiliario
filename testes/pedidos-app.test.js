// Os pedidos de ajuda do lado da app (KAN-527-6, KAN-527-7, KAN-545): o
// pedido da equipa para ver a conta chega ao sino sem abrir a Ajuda, com o
// assunto e o motivo, conta no número do sino, abre a Ajuda nesse pedido e
// sai quando a pessoa responde ou quando acaba; na ficha do pedido, o motivo
// vai por cima das regras; e a lista «Os teus pedidos» relê-se ao entrar na
// Ajuda e quando a marca dos pedidos muda (ao voltar à app, depois de um
// sync), para um pedido concluído no back office não ficar «Recebido».

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo();
// o arranque tal como fica mal os ficheiros carregam, antes de qualquer relógio ou do DOMContentLoaded
const arranqueLogo = app.startSync;
afterEach(() => repor(app));

const DIA = 24 * 3600 * 1000;
const P1 = '11111111-2222-4333-8444-555555555555';
const P2 = '66666666-7777-4888-9999-000000000000';

/* A app com sessão, os pedidos já lidos e a autorização dada; as janelas e
   os pedidos à API observáveis; o render calado.
   Recebe: estado — o GET da autorização (ou null); respostas (opcional) —
   { 'GET /caminho': o que devolve }; os outros ficam por responder.
   Devolve: { janelas, pedidos, idas } — idas: os go/goSet chamados. */
function montar(estado, respostas) {
  const janelas = janelasFalsas(app, 'render');
  app.modalStack.length = 0;
  app.toast = () => {};
  const pedidos = [];
  app.api = (m, p, d) => {
    pedidos.push(m + ' ' + p);
    const r = respostas && respostas[m + ' ' + p];
    if (r instanceof Error) return Promise.reject(r);
    return r ? Promise.resolve(r) : new Promise(() => {});
  };
  const idas = [];
  app.go = (id) => { idas.push('go ' + id); app.tab = id; };
  app.goSet = (p) => { idas.push('goSet ' + p); app.setPage = p; };
  app.CW.user = { id: 'u1', name: 'Ana' };
  app.CW.autorizacao = estado;
  app.CW._autzFalhou = false;
  app.CW._autzAPedir = false;
  app.CW._autzEm = Date.now();
  app.CW._ticketsAPedir = false;
  app.CW._ticketsFalhou = false;
  app.CW._ticketsMarca = '2:100';
  app.CW._ajRelidoEm = 0;
  app.CW._pedidoAAbrir = '';
  app.CW.tickets = [
    { id: P1, kind: 'problema', subject: 'A renda <de> março', body: 'x', status: 'criado', created_at: Date.now(), updated_at: 100, respostas: [] },
    { id: P2, kind: 'problema', subject: 'Outro', body: 'y', status: 'criado', created_at: Date.now(), updated_at: 50, respostas: [] },
  ];
  return { janelas, pedidos, idas };
}

/* Um pedido da equipa à espera, como o GET o devolve.
   Recebe: extra (opcional) — o que muda.
   Devolve: o objeto. */
const pedida = (extra) => Object.assign({ estado: 'pedida', pedidaAt: Date.now() - 1000, aceiteAt: null, expiraAt: Date.now() + 6 * DIA, fimAt: null,
  motivo: 'Ver a <b>renda</b> de março', assunto: 'A renda <de> março' }, extra || {});

/* Espera que as promessas pendentes corram.
   Devolve: promessa de nada. */
const assentar = () => new Promise((r) => setTimeout(r, 0));

describe('o sino sabe do pedido da equipa (KAN-527-6)', () => {
  test('o arranque lê-o sem esperar pelos últimos ficheiros da app (KAN-381)', () => {
    const { ajStartSyncDeAntes: motor, ajRelerComOTempo: reler } = app;
    const vezes = [];
    app.ajStartSyncDeAntes = () => { vezes.push('motor'); };
    app.ajRelerComOTempo = () => { vezes.push('pedidos da equipa'); };
    try { arranqueLogo(); } catch (e) { vezes.push(e.message); } finally { app.ajStartSyncDeAntes = motor; app.ajRelerComOTempo = reler; }
    assert.deepEqual(vezes, ['motor', 'pedidos da equipa']);
  });

  test('é um pedido por responder, conta no número, e diz o assunto, o pedido e o motivo', () => {
    montar({ pedidos: { [P1]: pedida() }, vistas: [] });
    const ps = app.notifPedidos();
    const c = ps.find((p) => p.tipo === 'conta');
    assert.ok(c, 'o pedido da equipa está nos pedidos: ' + JSON.stringify(ps));
    assert.equal(c.pedido, P1);
    assert.equal(c.titulo, 'A equipa pede para ver a tua conta');
    const antes = app.notifConta();
    app.CW.autorizacao = { pedidos: {}, vistas: [] };
    assert.equal(antes - app.notifConta(), 1, 'conta no número do sino');
    app.CW.autorizacao = { pedidos: { [P1]: pedida() }, vistas: [] };
    app._atencaoFiltro = 'pedidos';
    const h = app.atencaoCorpo().corpo;
    assert.match(h, /<b>A equipa pede para ver a tua conta<\/b>/);
    assert.match(h, /No pedido «A renda &lt;de&gt; março»/, 'o assunto, escapado');
    assert.match(h, /class="small az-motivo">Para: Ver a &lt;b&gt;renda&lt;\/b&gt; de março</, 'o motivo, escapado');
    assert.match(h, new RegExp('data-click="notifContaVer\\(\'' + P1 + '\'\\)">Ver o pedido</button>'));
  });

  test('sai quando a pessoa responde, quando acaba, ou quando o prazo passou no relógio do aparelho', () => {
    for (const e of [{ estado: 'em-vigor' }, { estado: 'recusada' }, { estado: 'acabou' }, { expiraAt: Date.now() - 1 }]) {
      montar({ pedidos: { [P1]: pedida(e) }, vistas: [] });
      assert.equal(app.notifPedidos().filter((p) => p.tipo === 'conta').length, 0, JSON.stringify(e));
    }
  });

  test('«Ver o pedido» fecha o sino e abre a Ajuda nesse pedido', () => {
    const { janelas, idas } = montar({ pedidos: { [P1]: pedida() }, vistas: [] });
    app.openModal('Pede atenção', '', '');
    app.notifContaVer(P1);
    assert.deepEqual(idas, ['go settings', 'goSet ajuda']);
    const ficha = janelas[janelas.length - 1];
    assert.match(ficha.t, /^Pedido #11111111/, 'o pedido abre por cima da Ajuda');
    assert.match(typeof ficha.b === 'function' ? ficha.b() : ficha.b, /A equipa quer ver a tua conta para/);
  });

  test('sem abrir a Ajuda: ler a autorização (ao entrar, ao voltar) chega para o sino', async () => {
    const { pedidos } = montar({ pedidos: {}, vistas: [] }, { 'GET /api/conta/autorizacao-equipa': { pedidos: { [P1]: pedida() }, vistas: [], marca: '2:100' } });
    app.tab = 'dashboard'; app.setPage = '';
    let sinos = 0;
    app.notifSino = () => { sinos++; };
    app.ajReler();
    await assentar();
    assert.deepEqual(pedidos, ['GET /api/conta/autorizacao-equipa'], 'fora da Ajuda, só a autorização; a marca igual não relê os pedidos');
    assert.ok(sinos >= 1, 'o sino volta a contar');
    assert.equal(app.notifPedidos().filter((p) => p.tipo === 'conta').length, 1);
    app.ajReler();
    assert.equal(pedidos.length, 1, 'no máximo uma vez em 20 segundos');
  });
});

describe('o motivo na ficha do pedido (KAN-527-7)', () => {
  test('à espera, o motivo vai por cima das regras e dos botões, escapado', () => {
    const { janelas } = montar({ pedidos: { [P1]: pedida() }, vistas: [] });
    app.CW.pedidoAbrir(P1);
    const b = typeof janelas[0].b === 'function' ? janelas[0].b() : janelas[0].b;
    assert.match(b, /<p class="az-motivo">A equipa quer ver a tua conta para: <b>Ver a &lt;b&gt;renda&lt;\/b&gt; de março<\/b><\/p>/);
    assert.ok(b.indexOf('az-motivo') < b.indexOf('az-regras'));
    assert.ok(b.indexOf('az-motivo') < b.indexOf('Autorizar'));
  });

  test('um pedido de antes, sem motivo, fica como era', () => {
    const { janelas } = montar({ pedidos: { [P1]: pedida({ motivo: '' }) }, vistas: [] });
    app.CW.pedidoAbrir(P1);
    const b = typeof janelas[0].b === 'function' ? janelas[0].b() : janelas[0].b;
    assert.doesNotMatch(b, /az-motivo/);
    assert.match(b, /Autorizar/);
  });
});

describe('a lista «Os teus pedidos» relê-se (KAN-545)', () => {
  test('cada entrada na Ajuda lê os pedidos outra vez; pintar de novo sem entrar, não', () => {
    const { pedidos } = montar({ pedidos: {}, vistas: [] });
    app.tab = 'settings'; app.setPage = 'ajuda';
    app._entrar = 1;
    app.vAjuda();
    assert.deepEqual(pedidos.filter((p) => p === 'GET /api/tickets'), ['GET /api/tickets']);
    app.CW._ticketsAPedir = false;
    app._entrar = 0;
    app.vAjuda();
    assert.equal(pedidos.filter((p) => p === 'GET /api/tickets').length, 1);
  });

  test('a marca dos pedidos mudou: relê a lista, e o pedido concluído no back office aparece concluído', async () => {
    const { pedidos } = montar({ pedidos: {}, vistas: [] }, {
      'GET /api/conta/autorizacao-equipa': { pedidos: {}, vistas: [], marca: '2:200' },
      'GET /api/tickets': { tickets: [{ id: P1, kind: 'problema', subject: 'A renda', body: 'x', status: 'concluido', created_at: 1, updated_at: 200, respostas: [] }], marca: '2:200' },
    });
    app.tab = 'dashboard'; app.setPage = '';
    app.ajReler();
    await assentar(); await assentar();
    assert.deepEqual(pedidos, ['GET /api/conta/autorizacao-equipa', 'GET /api/tickets']);
    assert.equal(app.CW.tickets[0].status, 'concluido');
    assert.equal(app.CW._ticketsMarca, '2:200');
    assert.match(app.linhaDoPedidoAjuda(app.CW.tickets[0]), /Concluído/);
  });

  test('uma releitura que falha deixa a lista que havia', async () => {
    montar({ pedidos: {}, vistas: [] }, { 'GET /api/tickets': new Error('sem rede') });
    const antes = app.CW.tickets;
    app.loadTickets();
    await assentar();
    assert.equal(app.CW.tickets, antes);
    assert.equal(app.CW._ticketsFalhou, false, 'não diz que não deu: a lista que há continua certa até prova em contrário');
  });
});
