// A autorização da equipa na Ajuda e na ficha de um pedido (KAN-528): o
// botão «Autorizar a equipa a ver a minha conta», a janela com o prazo (24
// horas ou 7 dias) e o que a equipa vê e não pode fazer, o estado
// «Autorizada até sábado, 19/12, 10:40» com «Remover a autorização», e a
// lista das vistas, «Vista por Ana (equipa) a 12/12, 10:40».

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarTudo();
afterEach(() => repor(app));

const DIA = 24 * 3600 * 1000;
const ANO = new Date().getFullYear();

/* A Ajuda com a autorização já lida (ou por ler) e as janelas e os avisos
   observáveis; o render e o carregar dos pedidos calados.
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
  app.CW.tickets = [];
  return { janelas, avisos, pedidos };
}

/* Uma resposta do servidor com a autorização em vigor.
   Recebe: expiraAt — até quando vale (ms); vistas (opcional).
   Devolve: o estado, como o GET o devolve. */
const autorizada = (expiraAt, vistas) => ({ autorizacao: { criadaAt: expiraAt - DIA, expiraAt }, vistas: vistas || [] });

describe('a secção da Ajuda (KAN-528)', () => {
  test('sem autorização: a frase do que é, o botão e «Ninguém da equipa viu a tua conta»', () => {
    montar({ autorizacao: null, vistas: [] });
    const h = app.vAjuda();
    assert.match(h, /<h2>A equipa e a tua conta<\/h2>/);
    assert.match(h, /data-click="CW\.autorizacaoAbrir\(\)">Autorizar a equipa a ver a minha conta<\/button>/);
    assert.match(h, /podes deixar a equipa ver a tua conta durante um tempo, só para ler/);
    assert.match(h, /Ninguém da equipa viu a tua conta\./);
    assert.doesNotMatch(h, /Remover a autorização/);
    // a secção vem depois dos pedidos e antes do rodapé
    assert.ok(h.indexOf('Os teus pedidos') < h.indexOf('A equipa e a tua conta'));
    assert.ok(h.indexOf('A equipa e a tua conta') < h.indexOf('aj-rodape'));
  });

  test('autorizada: «Autorizada até» o dia da semana, o dia e a hora, e «Remover a autorização»', () => {
    const expira = Date.now() + 3 * DIA;
    montar(autorizada(expira));
    const h = app.vAjuda();
    assert.match(h, new RegExp('<b class="az-on">Autorizada</b> até ' + app.ateQuandoAutorizada(expira).replace(/[/]/g, '\\/') + '</p>'));
    assert.match(h, /data-click="CW\.autorizacaoRemover\(\)">Remover a autorização<\/button>/);
    assert.doesNotMatch(h, /Autorizar a equipa a ver a minha conta/);
  });

  test('a data lê-se como em Portugal, com o dia da semana, e o ano só quando não é o deste ano', () => {
    const sab = new Date(2026, 11, 19, 10, 40).getTime();
    assert.equal(app.ateQuandoAutorizada(sab), 'sábado, 19/12' + (ANO !== 2026 ? '/2026' : '') + ', 10:40');
    assert.equal(app.diaEHoraDaAutorizacao(new Date(ANO, 0, 5, 9, 3).getTime()), '05/01, 09:03');
    assert.equal(app.diaEHoraDaAutorizacao(new Date(ANO - 1, 11, 12, 10, 40).getTime()), '12/12/' + (ANO - 1) + ', 10:40');
  });

  test('uma autorização que expirou com a página aberta já não se diz autorizada', () => {
    montar(autorizada(Date.now() - 1000));
    const h = app.vAjuda();
    assert.doesNotMatch(h, /Autorizada/);
    assert.match(h, /Autorizar a equipa a ver a minha conta/);
  });

  test('a lista das vistas: «Vista por Ana (equipa) a 12/12, 10:40», da mais recente para trás, com o nome escapado', () => {
    montar(autorizada(Date.now() + DIA, [
      { nome: 'Ana', inicioAt: new Date(ANO, 11, 12, 10, 40).getTime(), fimAt: null },
      { nome: 'Rui <b>', inicioAt: new Date(ANO, 11, 10, 9, 5).getTime(), fimAt: new Date(ANO, 11, 10, 9, 20).getTime() },
    ]));
    const h = app.vAjuda();
    const itens = h.match(/<li>Vista por [\s\S]*?<\/li>/g) || [];
    assert.equal(itens.length, 2);
    assert.equal(itens[0].replace(/<[^>]+>/g, ''), 'Vista por Ana (equipa) a 12/12, 10:40');
    assert.equal(itens[1].replace(/<[^>]+>/g, ''), 'Vista por Rui &lt;b&gt; (equipa) a 10/12, 09:05');
    assert.doesNotMatch(h, /Ninguém da equipa viu/);
  });

  test('antes de saber não afirma nada; se a leitura falhou diz isso, com «Tentar de novo»', () => {
    const { pedidos } = montar(null);
    app.CW._autzEm = 0;
    let h = app.vAjuda();
    assert.match(h, /À espera do servidor\.<\/b> Já te dizemos se a equipa pode ver a tua conta/);
    assert.doesNotMatch(h, /Autorizar a equipa a ver a minha conta|Ninguém da equipa/);
    assert.deepEqual(pedidos.filter((p) => p[1] === '/api/conta/autorizacao-equipa').map((p) => p[0]), ['GET']);
    app.CW._autzFalhou = true;
    h = app.vAjuda();
    assert.match(h, /Não deu para saber se a equipa pode ver a tua conta\./);
    assert.match(h, /data-click="CW\.autorizacaoDeNovo\(\)">Tentar de novo/);
  });

  test('o HTML não leva style= nem on…= (a CSP), e nenhum texto tem uma data ISO', () => {
    montar(autorizada(Date.now() + DIA, [{ nome: 'Ana', inicioAt: Date.now(), fimAt: null }]));
    const h = app.vAjuda();
    const sec = h.slice(h.indexOf('A equipa e a tua conta'));
    assert.doesNotMatch(sec, /\sstyle=|\son[a-z]+=/);
    assert.doesNotMatch(sec.replace(/<[^>]+>/g, ''), /\d{4}-\d{2}-\d{2}/);
  });
});

describe('a janela do prazo, autorizar e remover', () => {
  test('a janela: 24 horas escolhidas ao abrir, 7 dias, o que a equipa vê e o que não pode fazer', () => {
    const { janelas, pedidos } = montar({ autorizacao: null, vistas: [] });
    app.CW.autorizacaoAbrir();
    assert.equal(janelas.length, 1);
    const { t, b, f } = janelas[0];
    assert.equal(t, 'Autorizar a equipa');
    assert.match(b, /role="radio" aria-checked="true" data-az="24h"[^>]*>24 horas</);
    assert.match(b, /role="radio" aria-checked="false" data-az="7d"[^>]*>7 dias</);
    assert.match(b, /<li><b>Para quê:<\/b> só para te ajudarmos com o que nos pediste na Ajuda\./, 'a finalidade vem primeiro');
    assert.match(b, /data-click="CW\.readDoc\(event,'privacidade'\)">Política de Privacidade<\/a> explica o resto \(pontos 4, 5 e 7\)/);
    assert.match(b, /<b>A equipa vê<\/b> tudo o que tens na app, só para ler/);
    assert.match(b, /<b>A equipa não pode<\/b> mudar nem apagar nada, nem ver a tua palavra-passe/);
    assert.match(b, /fica na lista da Ajuda, com o nome e a hora\. Podes remover a autorização quando quiseres/);
    assert.doesNotMatch(b, /RGPD/);
    assert.match(f, /data-click="closeModal\(\)">Cancelar/);
    assert.match(f, /class="btn primary"[^>]*data-click="CW\.autorizacaoDar\(\)">Autorizar</);
    assert.equal(pedidos.filter((p) => p[0] !== 'GET').length, 0, 'abrir a janela não autoriza nada');
  });

  test('«Autorizar» com 7 dias envia o prazo, fecha a janela e diz até quando vale', async () => {
    const { janelas, avisos, pedidos } = montar({ autorizacao: null, vistas: [] });
    const expira = Date.now() + 7 * DIA;
    app.api = (m, p, d) => { pedidos.push([m, p, d]); return Promise.resolve(autorizada(expira)); };
    app.CW.autorizacaoAbrir();
    app.CW.autorizacaoPrazo('7d');
    app.CW.autorizacaoDar();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(pedidos.map((p) => [p[0], p[1], JSON.stringify(p[2])]), [['POST', '/api/conta/autorizacao-equipa', '{"prazo":"7d"}']]);
    assert.equal(janelas.length, 1);
    assert.equal(app.modalStack.length, 0, 'a janela fechou');
    assert.deepEqual(avisos, ['Autorizada até ' + app.ateQuandoAutorizada(expira) + '.']);
    assert.equal(app.CW.autorizacao.autorizacao.expiraAt, expira);
  });

  test('o erro do servidor fica escrito na janela, e a janela não fecha', async () => {
    montar({ autorizacao: null, vistas: [] });
    const erro = { textContent: '' };
    const doc = app.document.getElementById;
    app.document.getElementById = (id) => (id === 'az_e' ? erro : doc.call(app.document, id));
    try {
      app.api = () => Promise.reject(new Error('Mudaste a autorização muitas vezes seguidas. Espera um pouco.'));
      app.CW.autorizacaoAbrir();
      app.CW.autorizacaoDar();
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(erro.textContent, 'Mudaste a autorização muitas vezes seguidas. Espera um pouco.');
      assert.equal(app.modalStack.length, 1);
    } finally {
      app.document.getElementById = doc;
    }
  });

  test('«Remover a autorização» pede o DELETE, diz que a equipa deixa de ver e mostra o estado novo', async () => {
    const { avisos, pedidos } = montar(autorizada(Date.now() + DIA));
    app.api = (m, p, d) => { pedidos.push([m, p, d]); return Promise.resolve({ autorizacao: null, vistas: [] }); };
    app.CW.autorizacaoRemover();
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(pedidos.map((p) => p[0] + ' ' + p[1]), ['DELETE /api/conta/autorizacao-equipa']);
    assert.deepEqual(avisos, ['Autorização removida. A equipa deixa de ver a tua conta.']);
    assert.match(app.vAjuda(), /Autorizar a equipa a ver a minha conta/);
  });
});

describe('na ficha de um pedido', () => {
  /* Os pedidos da Ajuda: um em curso e um concluído.
     Devolve: nada — enche CW.tickets. */
  const pedidos = () => {
    app.CW.tickets = [
      { id: 'p-em-curso', kind: 'problema', subject: 'O recibo não abre', body: 'x', status: 'resolucao', created_at: Date.now(), updated_at: Date.now(), respostas: [] },
      { id: 'p-concluido', kind: 'problema', subject: 'Já está', body: 'y', status: 'concluido', created_at: Date.now(), updated_at: Date.now(), respostas: [] },
    ];
  };

  test('um pedido em curso tem o mesmo botão, por baixo das respostas', () => {
    const { janelas } = montar({ autorizacao: null, vistas: [] });
    pedidos();
    app.CW.pedidoAbrir('p-em-curso');
    const { b, f } = janelas[0];
    assert.match(b, /<div class="flabel">A equipa e a tua conta<\/div>/);
    assert.match(b, /data-click="CW\.autorizacaoAbrir\(\)">Autorizar a equipa a ver a minha conta<\/button>/);
    assert.ok(b.indexOf('Resposta') < b.indexOf('A equipa e a tua conta'));
    assert.match(f, /Fechar/);
    assert.doesNotMatch(f, /Autorizar/, 'o rodapé da ficha continua só com «Fechar»');
  });

  test('autorizada, a ficha diz até quando e deixa remover, mesmo num pedido concluído', () => {
    const expira = Date.now() + 2 * DIA;
    const { janelas } = montar(autorizada(expira));
    pedidos();
    app.CW.pedidoAbrir('p-concluido');
    assert.match(janelas[0].b, /Autorizada<\/b> até /);
    assert.match(janelas[0].b, /Remover a autorização/);
  });

  test('num pedido concluído sem autorização não aparece', () => {
    const { janelas } = montar({ autorizacao: null, vistas: [] });
    pedidos();
    app.CW.pedidoAbrir('p-concluido');
    assert.doesNotMatch(janelas[0].b, /A equipa e a tua conta/);
  });

  test('abrir a ficha sem a autorização lida vai buscá-la', () => {
    const { pedidos: feitos } = montar(null);
    pedidos();
    app.CW.pedidoAbrir('p-em-curso');
    assert.deepEqual(feitos.map((p) => p[0] + ' ' + p[1]), ['GET /api/conta/autorizacao-equipa']);
  });
});
