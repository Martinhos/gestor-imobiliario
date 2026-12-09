// Remover o próprio comentário de um ticket na pílula (KAN-221: «Devo poder
// apagar um comentário meu num ticket»), contra o SQL a sério
// (testes/lib/bd.js). O servidor: DELETE /api/qa/:id/comentarios/:comentario
// nas duas portas (a da app e das páginas, e a do back office), só quem o
// escreveu (o mesmo autor que o assinou), só um comentário vivo daquele
// cartão; remoção branda, com a linha do rasto (a mesma ação do kanban, com
// o papel de quem remove), sem mexer na coluna; os anexos do comentário saem
// com ele; um cartão sem ticket pela chave; em produção não existe. O
// cliente (web/cloud/qa.js): «Remover» só nos meus comentários já guardados,
// a pergunta antes (sem Anular), o DELETE e a conversa pedida outra vez, e a
// falha que devolve o comentário ao sítio.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import { ambiente, conta, pedir, resp } from './lib/api.js';
import { chamar, MASTER } from './lib/equipa.js';
import { handleApi } from '../worker/src/api.js';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

// um PDF mínimo: o que conta é a assinatura do começo
const PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');

/* Um ticket novo de quem, e o id dele.
   Recebe: env; quem; texto. Devolve: a promessa do id. */
async function ticket(env, quem, texto = 'O botão não responde') {
  const r = await resp(pedir(env, quem, '/api/qa', 'POST', { body: texto, severity: 'incomoda' }));
  assert.equal(r.status, 201);
  return r.id;
}

/* Um comentário de quem num item (ticket ou KAN-N), pela pílula da app.
   Recebe: env; quem; id; texto. Devolve: a promessa do comentário. */
async function comentar(env, quem, id, texto) {
  const r = await resp(pedir(env, quem, '/api/qa/' + id + '/comentarios', 'POST', { texto }));
  assert.equal(r.status, 201);
  return r.comentario;
}

/* Os ids dos comentários que a pílula lê de um item.
   Recebe: env; quem; id. Devolve: a promessa da lista. */
async function ids(env, quem, id) {
  return (await resp(pedir(env, quem, '/api/qa/' + id + '/comentarios'))).comentarios.map((c) => c.id);
}

/* As linhas do rasto da remoção de comentários.
   Recebe: env. Devolve: a promessa das linhas. */
async function rasto(env) {
  return (await env.DB.prepare("SELECT quem, nome, papel, alvo, detalhe FROM audit_log WHERE acao = 'kanban.comentario.remover' ORDER BY rowid").all()).results;
}

/* ------------------------------------------------------------- servidor */

describe('remover o próprio comentário no servidor (KAN-221)', () => {
  test('em produção (sem ENV_NAME) a rota não existe', async () => {
    const env = ambiente({ ENV_NAME: undefined });
    const a = await conta(env, 'Ana');
    assert.equal((await pedir(env, a, '/api/qa/x1/comentarios/c1', 'DELETE')).status, 404);
  });

  test('quem o escreveu remove-o: brando, sai da conversa, fica a linha do rasto, e a coluna não muda', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = await ticket(env, a);
    await env.DB.prepare("UPDATE kanban_cartoes SET coluna_id = 'human-tests' WHERE origem_tipo = 'qa' AND origem_id = ?").bind(id).run();
    // o comentário devolve-o a A fazer (KAN-140); depois põe-se em Human Tests outra vez para ver que remover não mexe
    const c1 = await comentar(env, a, id, 'ticket 9c58e5d5… | Ontem às 08:40');
    const c2 = await comentar(env, a, id, 'report acfc9784… Foi este, não o anterior');
    await env.DB.prepare("UPDATE kanban_cartoes SET coluna_id = 'human-tests' WHERE origem_tipo = 'qa' AND origem_id = ?").bind(id).run();
    const colunaAntes = (await env.DB.prepare('SELECT status FROM qa_tickets WHERE id = ?').bind(id).first()).status;
    const r = await resp(pedir(env, a, '/api/qa/' + id + '/comentarios/' + c1.id, 'DELETE'));
    assert.deepEqual([r.status, r.ok], [200, true]);
    assert.deepEqual(await ids(env, a, id), [c2.id], 'o GET já não o devolve');
    const linha = await env.DB.prepare('SELECT removed_at FROM kanban_comentarios WHERE id = ?').bind(c1.id).first();
    assert.ok(linha && linha.removed_at > 0, 'brando: a linha fica, com o removed_at');
    assert.equal((await env.DB.prepare('SELECT status FROM qa_tickets WHERE id = ?').bind(id).first()).status, colunaAntes, 'a coluna do ticket não muda');
    const k = await env.DB.prepare("SELECT numero, coluna_id FROM kanban_cartoes WHERE origem_tipo = 'qa' AND origem_id = ?").bind(id).first();
    assert.equal(k.coluna_id, 'human-tests', 'nem a do cartão');
    const rs = await rasto(env);
    assert.equal(rs.length, 1);
    assert.deepEqual([rs[0].quem, rs[0].nome, rs[0].papel, rs[0].alvo], [a.id, 'Ana', 'utilizador', 'KAN-' + k.numero]);
    assert.match(rs[0].detalhe, /^ticket 9c58e5d5… \| Ontem às 08:40 \(pílula\)$/);
    // outra vez: já não existe (404), e o rasto não ganha outra linha
    const de2 = await resp(pedir(env, a, '/api/qa/' + id + '/comentarios/' + c1.id, 'DELETE'));
    assert.equal(de2.status, 404);
    assert.equal(de2.error, 'Esse comentário já não existe neste ticket.');
    assert.equal((await rasto(env)).length, 1);
  });

  test('o comentário de outra pessoa não (403), e continua lá', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana'), b = await conta(env, 'Bruno');
    const id = await ticket(env, a);
    const c = await comentar(env, a, id, 'Da Ana');
    const r = await resp(pedir(env, b, '/api/qa/' + id + '/comentarios/' + c.id, 'DELETE'));
    assert.equal(r.status, 403);
    assert.equal(r.error, 'Só quem escreveu o comentário o pode remover.');
    assert.deepEqual(await ids(env, b, id), [c.id]);
    assert.equal((await rasto(env)).length, 0);
  });

  test('um comentário de outro ticket, um id sem forma, um ticket removido: 404; e GET ou POST com cinco pedaços também', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = await ticket(env, a), outro = await ticket(env, a, 'Outro');
    const doOutro = await comentar(env, a, outro, 'Noutro');
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/comentarios/' + doOutro.id, 'DELETE')).status, 404, 'de outro ticket');
    assert.deepEqual(await ids(env, a, outro), [doOutro.id], 'e fica no dele');
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/comentarios/x%20y', 'DELETE')).status, 404, 'sem forma de id');
    assert.equal((await pedir(env, a, '/api/qa/' + outro + '/comentarios/' + doOutro.id)).status, 404, 'GET de um comentário');
    assert.equal((await pedir(env, a, '/api/qa/' + outro + '/comentarios/' + doOutro.id, 'POST', { texto: 'x' })).status, 404, 'POST num comentário');
    assert.equal((await pedir(env, a, '/api/qa/' + outro + '/imagem/' + doOutro.id, 'DELETE')).status, 404, 'cinco pedaços noutro sítio');
    assert.equal((await pedir(env, a, '/api/qa/' + outro, 'DELETE')).status, 200, 'remove-se o ticket');
    assert.equal((await pedir(env, a, '/api/qa/' + outro + '/comentarios/' + doOutro.id, 'DELETE')).status, 404, 'o ticket removido');
  });

  test('os anexos do comentário saem com ele: nem na conversa nem pelo endereço; os do ticket ficam', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = await ticket(env, a);
    const anexar = (comentario, nome) => resp(handleApi(new Request('https://app.x.pt/api/qa/' + id + '/anexos', {
      method: 'PUT', body: PDF,
      headers: Object.assign({ Authorization: 'Bearer ' + a.token, 'Content-Type': 'application/pdf', 'X-Nome': nome }, comentario ? { 'X-Comentario': comentario } : {}),
    }), env, { waitUntil() {} }));
    const doTicket = await anexar(null, 'do-ticket.pdf');
    const c = await comentar(env, a, id, 'Com anexo');
    const doComentario = await anexar(c.id, 'do-comentario.pdf');
    assert.equal(doComentario.status, 201);
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/anexos/' + doComentario.anexo.id)).status, 200, 'antes, serve-se');
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/comentarios/' + c.id, 'DELETE')).status, 200);
    const conv = await resp(pedir(env, a, '/api/qa/' + id + '/comentarios'));
    assert.deepEqual([conv.comentarios.length, conv.anexos.map((x) => x.nome)], [0, ['do-ticket.pdf']]);
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/anexos/' + doComentario.anexo.id)).status, 404, 'o anexo do comentário removido já não se serve');
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/anexos/' + doTicket.anexo.id)).status, 200, 'o do ticket sim');
  });

  test('no back office: a pessoa da equipa remove o seu (com o papel dela no rasto), e não o de uma conta; a conta não remove o dela', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = await ticket(env, a);
    const doMestre = await (await chamar(env, MASTER, 'POST', '/api/equipa/qa/' + id + '/comentarios', { texto: 'Do back office' })).json();
    const daAna = await comentar(env, a, id, 'Da app');
    assert.equal(doMestre.comentario.meu, true);
    assert.equal((await chamar(env, MASTER, 'DELETE', '/api/equipa/qa/' + id + '/comentarios/' + daAna.id)).status, 403, 'o de uma conta não');
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/comentarios/' + doMestre.comentario.id, 'DELETE')).status, 403, 'nem a conta o da equipa');
    const r = await chamar(env, MASTER, 'DELETE', '/api/equipa/qa/' + id + '/comentarios/' + doMestre.comentario.id);
    assert.equal(r.status, 200);
    assert.deepEqual(await ids(env, a, id), [daAna.id]);
    const rs = await rasto(env);
    assert.deepEqual([rs.length, rs[0].quem, rs[0].nome, rs[0].papel], [1, 'm1', 'Mestre', 'master']);
  });

  test('um cartão sem ticket, pela chave: o autor remove o seu, outro não; o cartão de um pedido nunca', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana'), b = await conta(env, 'Bruno');
    const criado = await (await chamar(env, MASTER, 'POST', '/api/equipa/kanban/cartoes', { tipo: 'erro', titulo: 'Um erro sem ticket' })).json();
    const chave = criado.cartao.chave;
    const c = await comentar(env, a, chave, 'No cartão');
    assert.equal((await pedir(env, b, '/api/qa/' + chave + '/comentarios/' + c.id, 'DELETE')).status, 403);
    assert.equal((await pedir(env, a, '/api/qa/' + chave + '/comentarios/' + c.id, 'DELETE')).status, 200);
    assert.deepEqual(await ids(env, a, chave), []);
    assert.equal((await rasto(env))[0].alvo, chave);
    const pedido = await (await chamar(env, MASTER, 'POST', '/api/equipa/kanban/cartoes', { tipo: 'historia', titulo: 'Um pedido', etiquetas: ['suporte'] })).json();
    // é de um pedido pela origem, que só a sincronização põe (KAN-238: a etiqueta não chega)
    await env.DB.prepare("UPDATE kanban_cartoes SET origem_tipo = 'pedido', origem_id = 'p1' WHERE numero = ?").bind(Number(pedido.cartao.chave.slice(4))).run();
    assert.equal((await pedir(env, a, '/api/qa/' + pedido.cartao.chave + '/comentarios/c1', 'DELETE')).status, 404);
  });
});

/* --------------------------------------------------------------- cliente */

const app = carregarTudo();
afterEach(() => repor(app));
afterEach(() => vm.runInContext('qaLista={tickets:null,falhou:false,aPedir:null,colunas:null};qaCamadaTicket=null;qaOcupado={};modalStack.length=0;CW.ambiente="producao";CW.user=null;', app.__ctx));

/* Uma API simulada: guarda cada pedido e responde pelo que o teste disser.
   Recebe: respostas — {'MÉTODO /caminho': valor, Error ou função}.
   Devolve: a lista dos pedidos ([método, caminho]). */
function apiFalsa(respostas = {}) {
  const pedidos = [];
  app.api = (m, p) => {
    pedidos.push([m, p]);
    const r = (m + ' ' + p) in respostas ? respostas[m + ' ' + p] : (m === 'GET' ? { tickets: [] } : { ok: true });
    if (r instanceof Error) return Promise.reject(r);
    return Promise.resolve(typeof r === 'function' ? r() : r);
  };
  return pedidos;
}

const ESPERA = () => new Promise((r) => setTimeout(r, 0));
const T1 = { id: 'T1', body: 'Um ticket', titulo: 'Um ticket', ticket: true, prioridade: 3, context: {}, imagem: false, status: 'a-fazer', cartao: 'KAN-221',
  created_at: 1, updated_at: 1, autor: { id: 'u2', nome: 'Rui' } };
const MEU = { id: 'k1', autor: { id: '4242', nome: 'Martinho' }, texto: 'ticket 9c58e5d5…', created_at: Date.UTC(2026, 11, 3, 10, 0), meu: true };
const DELE = { id: 'k2', autor: { id: 'claude', nome: 'Claude' }, texto: 'Corrigido.', created_at: Date.UTC(2026, 11, 3, 11, 0), meu: false };

describe('remover o próprio comentário no cliente (KAN-221)', () => {
  test('«Remover» só nos meus comentários já guardados, na linha de quem e quando, sem style= nem on…=', () => {
    const h = app.qaHtmlListaComentarios([MEU, DELE, { id: 'a-enviar', autor: { nome: 'Eu' }, texto: 'a ir', meu: true, aEnviar: true }]);
    const itens = h.split('<li ').slice(1);
    assert.equal(itens.length, 3);
    assert.match(itens[0], /^class="qa-com"><div class="qa-com-cab"><p class="small qa-quem">Martinho \(eu\) · [^<]+<\/p><button type="button" class="qa-com-remover" data-toca="camada" data-risco="destroi" data-click="qaRemoverComentario\('k1'\)" aria-label="Remover o meu comentário de [^"]+">Remover<\/button><\/div><p class="qa-com-txt">/);
    assert.doesNotMatch(itens[1], /Remover/, 'o de outra pessoa não');
    assert.doesNotMatch(itens[2], /Remover/, 'o que ainda vai a caminho não');
    assert.doesNotMatch(h, /\sstyle=|\son[a-z]+\s*=/i);
    // um id com plica não parte a ação
    assert.match(app.qaHtmlListaComentarios([Object.assign({}, MEU, { id: "k'1" })]), /data-click="qaRemoverComentario\('k\\&#039;1'\)"/);
  });

  test('tocar em «Remover» pergunta antes; «Remover» na pergunta faz o DELETE, tira-o logo, e pede a conversa outra vez', async () => {
    const pedidos = apiFalsa({
      'GET /api/qa': { tickets: [T1] },
      'GET /api/qa/T1/comentarios': { comentarios: [MEU, DELE] },
    });
    const abertas = janelasFalsas(app, 'render', 'save');
    const avisos = [];
    app.toast = (m) => avisos.push(m);
    app.CW.ambiente = 'percurso';
    app.CW.user = { id: 'u1', name: 'Maria' };
    await app.qaCarregar();
    app.qaAbrirTicket('T1');
    await ESPERA();
    const L = abertas[0];
    assert.match(L.el.querySelector('.qa-coms-lista').innerHTML, /qaRemoverComentario\('k1'\)/);
    app.qaRemoverComentario('k1');
    const P = abertas[1];
    assert.ok(P, 'abriu a pergunta por cima');
    assert.equal(P.t, 'Remover o comentário?');
    assert.match(P.b, /O comentário sai do ticket e não volta\./);
    const pe = P.f;
    assert.match(pe, /data-click="closeModal\(\)">Cancelar<\/button><button type="button" class="btn qa-remover" data-toca="dados" data-risco="destroi" data-click="qaConfirmarRemoverComentario\('T1','k1'\)">Remover<\/button>/);
    pedidos.length = 0;
    const p = app.qaConfirmarRemoverComentario('T1', 'k1');
    assert.equal(app.modalTop(), L, 'a pergunta fechou e o ticket ficou');
    assert.deepEqual(Array.from(L.qaComs, (c) => c.id), ['k2'], 'sai logo da conversa');
    assert.doesNotMatch(L.el.querySelector('.qa-coms-lista').innerHTML, /ticket 9c58e5d5/);
    assert.equal(await p, true);
    await ESPERA();
    assert.deepEqual(pedidos.map((x) => x[0] + ' ' + x[1]), ['DELETE /api/qa/T1/comentarios/k1', 'GET /api/qa/T1/comentarios']);
    assert.ok(avisos.includes('Comentário removido.'));
    assert.ok(!pedidos.some((x) => /mover|reabrir/.test(x[1])), 'não mexe na coluna');
  });

  test('num cartão sem ticket a pergunta diz «cartão»; e um remover que falha devolve o comentário e diz porquê', async () => {
    const K = Object.assign({}, T1, { id: 'KAN-9', ticket: false, context: null });
    apiFalsa({
      'GET /api/qa': { tickets: [K] },
      'GET /api/qa/KAN-9/comentarios': { comentarios: [MEU, DELE] },
      'DELETE /api/qa/KAN-9/comentarios/k1': Object.assign(new Error('Só quem escreveu o comentário o pode remover.'), { status: 403 }),
    });
    const abertas = janelasFalsas(app, 'render', 'save');
    const avisos = [];
    app.toast = (m) => avisos.push(m);
    app.CW.ambiente = 'percurso';
    app.CW.user = { id: 'u1', name: 'Maria' };
    await app.qaCarregar();
    app.qaAbrirTicket('KAN-9');
    await ESPERA();
    const L = abertas[0];
    app.qaRemoverComentario('k1');
    assert.match(abertas[1].b, /O comentário sai do cartão e não volta\./);
    assert.equal(await app.qaConfirmarRemoverComentario('KAN-9', 'k1'), false);
    assert.deepEqual(Array.from(L.qaComs, (c) => c.id), ['k1', 'k2'], 'volta ao sítio');
    assert.match(L.el.querySelector('.qa-coms-lista').innerHTML, /qaRemoverComentario\('k1'\)/);
    assert.deepEqual(avisos, ['Só quem escreveu o comentário o pode remover.']);
  });
});
