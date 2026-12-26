// O que se lê ao partilhar imóveis com outra conta, do código à saída: o
// código de partilha, as contas ligadas, a ligação que se envia, os convites,
// as quotas por confirmar, as recusas do servidor e a janela de apagar a
// conta. Cada texto lê-se de quem o escreve: a função do ecrã, ou a rota.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor, limpar } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, pedir, resp } from './lib/api.js';

const app = carregarTudo();
afterEach(() => repor(app));

const espera = () => new Promise((r) => setTimeout(r, 5));

/* O texto que se lê de um pedaço de HTML: sem etiquetas, com os espaços juntos.
   Recebe: h — o HTML.
   Devolve: o texto. */
const ler = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/* A app com sessão, com o estado do servidor dado na base e em CW.state, sem
   rede: as janelas, os avisos e os pedidos à API ficam em listas.
   Recebe: extra (opcional) — o que muda no estado.
   Devolve: {janelas, avisos, pedidos}. */
function entrar(extra) {
  limpar(app);
  const st = Object.assign({
    me: { id: 'EU' },
    houses: [
      { id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU', 'RUI'], updatedAt: 1, data: { id: 'H1', name: 'T2 Arroios' } },
      { id: 'H2', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU'], updatedAt: 1, data: { id: 'H2', name: 'T1 Graça' } },
    ],
    records: [], userRecords: [], people: [], proposals: [],
    profiles: [{ userId: 'EU', name: 'Eu', data: null }, { userId: 'RUI', name: 'Rui', data: null }],
    connections: [{ id: 'K1', status: 'accepted', incoming: false, peer: { id: 'RUI', name: 'Rui' }, myShares: ['H1'], peerShares: [] }],
    roles: [], collaborators: [], invites: [], shareLink: null, shareRequests: { incoming: [], outgoing: [] },
  }, extra);
  const avisos = [], pedidos = [];
  const janelas = janelasFalsas(app, 'render', 'setSyncBadge', 'subirPendentes');
  app.modalStack.length = 0;
  app.toast = (t) => { avisos.push(t); };
  app.pullNow = () => Promise.resolve();
  app.api = (m, p, b) => { pedidos.push(m + ' ' + p); return Promise.resolve({}); };
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt' };
  app.CW._pulled = 1;
  app.CW._esperaFim = 1;
  app.CW.state = st;
  app.db = app.rebuildDb(st);
  return { janelas, avisos, pedidos };
}

describe('KAN-399: o código de cada conta é o «código de partilha», e nunca «id»', () => {
  test('o cartão dos Proprietários, a pergunta frequente e a apresentação', () => {
    entrar({ connections: [{ id: 'K2', status: 'pending', incoming: false, peer: { id: 'A7KQ2MPX', name: 'Zé' }, myShares: [], peerShares: [] }] });
    const t = ler(app.comproprietariosHtml());
    assert.match(t, /O teu código de partilha EU Copiar O código do outro utilizador \* Ligar/);
    assert.match(t, /Escreve o código da pessoa com quem queres partilhar\. Cada conta tem o seu em Pessoas → Proprietários\./);
    assert.match(t, /Zé À espera que aceite o convite\. código A7KQ2MPX/);
    const faq = ler(app.PERGUNTAS_FREQUENTES.find((q) => q.id === 'partilha').resposta);
    assert.match(faq, /cada um tem o seu código de partilha, com «Copiar»/);
    const apr = ler(app.aprCDonosLigar());
    assert.match(apr, /O teu código de partilha/);
    for (const x of [t, faq, apr]) assert.doesNotMatch(x, /\bids?\b/i);
  });

  test('copiar o código e deixar o campo vazio dizem o que fazer', async () => {
    const { avisos } = entrar();
    app.navigator.clipboard = { writeText: () => Promise.resolve() };
    app.CW.copyId();
    await espera();
    delete app.navigator.clipboard;
    app.CW.copyId();
    assert.deepEqual(avisos, ['Código copiado. Envia-o à pessoa com quem queres partilhar: é com ele que se liga à tua conta.',
      'Não foi possível copiar. O teu código de partilha é EU.']);
    const falhas = [];
    app.falhaCampo = (c, m) => { falhas.push([c, m]); };
    app.CW.addConn();
    assert.deepEqual(falhas, [['cw_peer', 'Escreve o código que a outra pessoa te deu.']]);
  });

  test('as recusas do servidor, com o mesmo estado de sempre; um código certo continua a convidar', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    const ligar = async (peerId) => { const r = await resp(pedir(env, ana, '/api/connections', 'POST', { peerId })); return [r.status, r.error]; };
    assert.deepEqual(await ligar(''), [400, 'Escreve o código que a outra pessoa te deu.']);
    assert.deepEqual(await ligar(ana.id), [400, 'Esse código é o teu. Escreve o da pessoa com quem queres partilhar.']);
    assert.deepEqual(await ligar('NAOEXIST'), [404, 'Não há nenhuma conta com esse código. Confirma-o com a outra pessoa.']);
    assert.deepEqual(await ligar(rui.id), ['pending', undefined], 'o convite segue');
  });
});
