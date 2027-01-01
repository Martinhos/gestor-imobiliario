// A pessoa continua um pedido de ajuda (KAN-534): responde-lhe enquanto está
// por concluir, e diz que não ficou resolvido até 30 dias depois de concluído
// (rotas/tickets.js:escreverNoPedido). Só quem o escreveu. Reabrir larga a
// decisão da equipa para ela decidir outra vez, e o que larga fica numa nota
// interna. Duas escritas ao mesmo tempo, ou a equipa a concluir enquanto a
// pessoa escreve, não perdem nada, e a equipa não responde por cima de uma
// mensagem que não viu (equipa-api.js:sqlSemMensagemNova). Uma app de antes
// não recebe as mensagens da pessoa como se fossem respostas da equipa.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { MASTER, SUPORTE, chamar, corpoDe } from './lib/equipa.js';
import { DIAS_PARA_REABRIR, reabrirAte } from '../worker/src/rotas/tickets.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { paginaEquipa } from '../worker/src/equipa-vista.js';
import { textoDoTicket } from '../scripts/ticket.mjs';

const app = carregarTudo();
afterEach(() => repor(app));

const DIA = 86400000;

/* Um pedido de ajuda novo, pela rota da app.
   Recebe: env; quem — a conta.
   Devolve: promessa do id. */
async function pedidoDe(env, quem) {
  const r = await resp(pedir(env, quem, '/api/tickets', 'POST', { subject: 'O gráfico não abre', body: 'Ficou em branco.' }));
  assert.equal(r.status, 201, JSON.stringify(r));
  return r.id;
}

/* Uma mensagem da pessoa num pedido.
   Recebe: env; quem — a conta; id; texto; reabrir (opcional).
   Devolve: promessa de {status, ...o JSON}. */
const escrever = (env, quem, id, texto, reabrir) => resp(pedir(env, quem, '/api/tickets/' + id + '/mensagens', 'POST', { texto, reabrir }));

/* Uma ação do back office.
   Recebe: env; eu — a sessão de equipa; id; acao; corpo (opcional).
   Devolve: promessa de {status, ...o JSON}. */
const agir = async (env, eu, id, acao, corpo) => corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));

// a linha do pedido na base (env, id): promessa da linha
const linha = (env, id) => env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
// o fio de um pedido, pela ordem (env, id): promessa de ['tipo: texto', …]
const fio = async (env, id) => (await env.DB.prepare('SELECT tipo, texto FROM ticket_msgs WHERE ticket_id = ? ORDER BY at, rowid').bind(id).all())
  .results.map((m) => m.tipo + ': ' + m.texto);
// o pedido como a pessoa o lê (env, quem, id): promessa do objeto do GET /api/tickets
const naApp = async (env, quem, id) => (await resp(pedir(env, quem, '/api/tickets'))).tickets.find((t) => t.id === id);

/* Um pedido tomado, aceite e concluído com uma resposta.
   Recebe: env; quem — a conta.
   Devolve: promessa do id. */
async function concluido(env, quem) {
  const id = await pedidoDe(env, quem);
  await agir(env, SUPORTE, id, 'atribuir');
  await agir(env, SUPORTE, id, 'aceitar', { texto: 'Só no telemóvel.' });
  assert.equal((await agir(env, SUPORTE, id, 'fechar', { texto: 'Já está corrigido.' })).status, 200);
  return id;
}

/* Corre uma escrita entre a leitura e o próximo batch da base, uma vez.
   Recebe: env; antes — função (com promessa) a correr antes do batch.
   Devolve: nada. */
function aMeio(env, antes) {
  const batch = env.DB.batch.bind(env.DB);
  env.DB.batch = async (ops) => { env.DB.batch = batch; await antes(); return batch(ops); };
}

describe('KAN-534: responder num pedido por concluir', () => {
  test('a mensagem fica no fio, e a equipa e a pessoa leem-na', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    const r = await escrever(env, A, id, '  É só no telemóvel.  ');
    assert.equal(r.status, 201, JSON.stringify(r));
    assert.deepEqual(await fio(env, id), ['pessoa: É só no telemóvel.']);
    assert.equal((await linha(env, id)).status, 'criado', 'o estado não muda');
    assert.deepEqual(r.tickets[0].mensagens.map((m) => m.de + ': ' + m.texto), ['pessoa: É só no telemóvel.'], 'a resposta já traz a conversa');
    assert.equal(r.marca, (await resp(pedir(env, A, '/api/tickets'))).marca);
    const d = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos/' + id));
    assert.deepEqual(d.msgs.map((m) => [m.tipo, m.autor, m.nome]), [['pessoa', A.id, '']]);
  });

  test('um pedido de outra conta, um erro da app e um id inventado não se encontram', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno'), id = await pedidoDe(env, A);
    assert.equal((await escrever(env, B, id, 'Olá')).status, 404);
    assert.equal((await escrever(env, A, 'nao-existe-1', 'Olá')).status, 404);
    await env.DB.prepare("UPDATE tickets SET category = 'client' WHERE id = ?").bind(id).run();
    assert.equal((await escrever(env, A, id, 'Olá')).status, 404, 'um erro não é da pessoa');
    assert.deepEqual(await fio(env, id), []);
  });

  test('sem texto e com mais de 4000 caracteres, 400; 4000 passam inteiros', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    assert.equal((await escrever(env, A, id, '   ')).status, 400);
    assert.equal((await escrever(env, A, id, 'a'.repeat(4001))).status, 400);
    assert.equal((await escrever(env, A, id, 'a'.repeat(4000))).status, 201);
    assert.equal((await fio(env, id))[0].length, 'pessoa: '.length + 4000);
  });

  test('a 11.ª mensagem numa hora leva 429', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    for (let i = 0; i < 10; i++) assert.equal((await escrever(env, A, id, 'n ' + i)).status, 201, 'a ' + (i + 1) + '.ª');
    assert.equal((await escrever(env, A, id, 'a mais')).status, 429);
    assert.equal((await fio(env, id)).length, 10);
  });

  test('duas mensagens ao mesmo tempo ficam as duas', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    // a segunda entra toda entre a leitura e a escrita da primeira
    let outra = null;
    aMeio(env, async () => { outra = await escrever(env, A, id, 'outra'); });
    const uma = await escrever(env, A, id, 'uma');
    assert.deepEqual([uma.status, outra.status], [201, 201]);
    assert.deepEqual((await fio(env, id)).sort(), ['pessoa: outra', 'pessoa: uma']);
  });

  test('as respostas que uma app antiga lê só levam as da equipa', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    await agir(env, SUPORTE, id, 'responder', { texto: 'Em que telemóvel?' });
    await agir(env, SUPORTE, id, 'nota', { texto: 'NOTA INTERNA' });
    await escrever(env, A, id, 'Num Samsung.');
    const p = await naApp(env, A, id);
    assert.deepEqual(p.respostas.map((x) => x.texto), ['Em que telemóvel?']);
    assert.equal(p.reply, 'Em que telemóvel?');
    assert.deepEqual(p.mensagens.map((m) => m.de + ': ' + m.texto), ['equipa: Em que telemóvel?', 'pessoa: Num Samsung.']);
    assert.doesNotMatch(JSON.stringify(p), /NOTA INTERNA|Sofia|s1/, 'nem as notas nem quem respondeu');
  });

  test('a resposta de um pedido de antes do fio continua antes da mensagem da pessoa', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    await env.DB.prepare("UPDATE tickets SET status = 'resolucao', reply = 'Resposta antiga.', updated_at = 5 WHERE id = ?").bind(id).run();
    await escrever(env, A, id, 'Obrigada, mas não.');
    await escrever(env, A, id, 'E mais isto.');
    assert.deepEqual((await naApp(env, A, id)).mensagens.map((m) => [m.de, m.texto]), [['equipa', 'Resposta antiga.'], ['pessoa', 'Obrigada, mas não.'], ['pessoa', 'E mais isto.']]);
    assert.equal((await naApp(env, A, id)).respostas[0].at, 5, 'com a hora dela');
  });
});

describe('KAN-534: dizer que não ficou resolvido', () => {
  test('reabre por decidir, com quem o tinha tomado, e a decisão de antes fica numa nota que a pessoa não vê', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await concluido(env, A);
    await env.DB.prepare("UPDATE tickets SET draft_reply = 'Proposta por enviar', draft_at = 9 WHERE id = ?").bind(id).run();
    const r = await escrever(env, A, id, 'Continua em branco.', true);
    assert.equal(r.status, 201, JSON.stringify(r));
    const t = await linha(env, id);
    assert.deepEqual([t.status, t.accepted_at, t.accepted_by, t.accepted_changes, t.refused_at, t.draft_reply, t.assignee], ['criado', null, null, null, null, null, 's1']);
    const notas = (await fio(env, id)).filter((m) => /^nota: A pessoa disse/.test(m));
    assert.equal(notas.length, 1);
    assert.match(notas[0], /Estava concluído desde \d\d\/\d\d\/\d{4} às \d\d:\d\d\./);
    assert.match(notas[0], /Aceite por Sofia a .*com alterações: Só no telemóvel\./);
    assert.match(notas[0], /não chegou a ser enviada: Proposta por enviar/);
    assert.equal((await fio(env, id)).pop(), 'pessoa: Continua em branco.');
    const p = await naApp(env, A, id);
    assert.equal(p.status, 'criado');
    assert.equal(p.reabrirAte, null);
    assert.doesNotMatch(JSON.stringify(p), /Sofia|Proposta por enviar/);
  });

  test('um pedido recusado também se reabre, e a equipa decide outra vez', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    await agir(env, SUPORTE, id, 'recusar', { texto: 'Não vamos fazer.' });
    assert.equal((await escrever(env, A, id, 'Mas preciso disto.', true)).status, 201);
    assert.equal((await linha(env, id)).refused_at, null);
    assert.ok((await fio(env, id)).some((m) => /^nota: [\s\S]*Recusado por Sofia/.test(m)));
    assert.equal((await agir(env, SUPORTE, id, 'aceitar')).status, 200);
  });

  test('a fronteira: até ao fim do 30.º dia reabre, um milésimo depois manda abrir um novo', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await concluido(env, A);
    // um mês depois, a conta já confirmou o email (api.js:portaoDoEmail)
    await env.DB.prepare('UPDATE users SET email_verified_at = 1 WHERE id = ?').bind(A.id).run();
    // concluído às 9h de 10/01/2027: a ficha diz «até 09/02/2027», e esse dia conta inteiro
    const C = Date.UTC(2027, 0, 10, 9), fim = Date.UTC(2027, 1, 10) - 1;
    await env.DB.prepare('UPDATE tickets SET concluded_at = ? WHERE id = ?').bind(C, id).run();
    assert.equal(DIAS_PARA_REABRIR, 30);
    assert.equal((await naApp(env, A, id)).reabrirAte, fim);
    const agora = Date.now;
    try {
      // uma conversa depois de concluído não estica o prazo: conta a conclusão, não o updated_at
      await env.DB.prepare('UPDATE tickets SET updated_at = ? WHERE id = ?').bind(C + 5 * DIA, id).run();
      Date.now = () => fim + 1;
      const tarde = await escrever(env, A, id, 'Voltou.', true);
      assert.equal(tarde.status, 409);
      assert.equal(tarde.erro, 'prazo');
      assert.match(tarde.error, /há mais de 30 dias\. Abre um pedido novo\./);
      assert.equal((await linha(env, id)).status, 'concluido');
      Date.now = () => fim;
      assert.equal((await escrever(env, A, id, 'Voltou.', true)).status, 201);
    } finally { Date.now = agora; }
  });

  test('um concluído de antes da hora guardada conta pelo updated_at', () => {
    const c = Date.UTC(2027, 0, 10, 9), u = Date.UTC(2027, 0, 12, 9);
    assert.equal(reabrirAte({ status: 'concluido', concluded_at: null, updated_at: u }), Date.UTC(2027, 1, 12) - 1);
    assert.equal(reabrirAte({ status: 'concluido', concluded_at: c, updated_at: u }), Date.UTC(2027, 1, 10) - 1);
    assert.equal(reabrirAte({ status: 'resolucao', concluded_at: c, updated_at: u }), null);
  });

  test('o prazo acaba à meia-noite de Lisboa, também quando a hora muda pelo meio', () => {
    const fim = (...c) => new Date(reabrirAte({ status: 'concluido', concluded_at: Date.UTC(...c), updated_at: 0 })).toISOString();
    assert.equal(fim(2027, 2, 1, 23, 30), '2027-03-31T22:59:59.999Z');   // entra a hora de verão a 28/03
    assert.equal(fim(2027, 1, 26, 10), '2027-03-28T22:59:59.999Z');      // acaba no próprio dia da mudança
    assert.equal(fim(2027, 9, 1, 22, 59), '2027-10-31T23:59:59.999Z');   // 01/10 às 23:59; acaba no dia em que a de inverno entra
    assert.equal(fim(2027, 9, 1, 23), '2027-11-01T23:59:59.999Z');       // já é 02/10 em Lisboa
  });

  test('a hora de concluir escreve-se por qualquer caminho, só nos pedidos das pessoas, e renova-se à segunda', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A), erro = await pedidoDe(env, A);
    await env.DB.prepare("UPDATE tickets SET category = 'client' WHERE id = ?").bind(erro).run();
    const fechar = (qual, em) => env.DB.prepare("UPDATE tickets SET status = 'concluido', updated_at = ? WHERE id = ?").bind(em, qual).run();
    await fechar(id, 50);
    assert.equal((await linha(env, id)).concluded_at, 50);
    await fechar(id, 60);
    assert.equal((await linha(env, id)).concluded_at, 50, 'já estava concluído');
    await env.DB.prepare("UPDATE tickets SET status = 'criado', updated_at = 70 WHERE id = ?").bind(id).run();
    await fechar(id, 80);
    assert.equal((await linha(env, id)).concluded_at, 80);
    await fechar(erro, 90);
    assert.equal((await linha(env, erro)).concluded_at, null);
  });
});

describe('KAN-534: ninguém perde o que escreveu', () => {
  test('a equipa conclui enquanto a pessoa escreve: nada se grava, diz-se, e enviar outra vez reabre', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    await agir(env, SUPORTE, id, 'aceitar');
    aMeio(env, () => agir(env, SUPORTE, id, 'fechar', { texto: 'Feito.' }));
    const r = await escrever(env, A, id, 'Falta isto.');
    assert.equal(r.status, 409, JSON.stringify(r));
    assert.equal(r.erro, 'concluido');
    assert.equal((await linha(env, id)).status, 'concluido', 'não reabriu sem a pessoa o dizer');
    assert.ok(!(await fio(env, id)).some((m) => /Falta isto/.test(m)));
    assert.equal((await escrever(env, A, id, 'Falta isto.', true)).status, 201);
    assert.equal((await linha(env, id)).status, 'criado');
  });

  test('a equipa reabre enquanto a pessoa diz que não ficou resolvido: fica como resposta, e a decisão não se larga', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await concluido(env, A);
    aMeio(env, () => agir(env, SUPORTE, id, 'reabrir'));
    assert.equal((await escrever(env, A, id, 'Ainda não.', true)).status, 201);
    assert.equal((await fio(env, id)).pop(), 'pessoa: Ainda não.');
    assert.ok((await linha(env, id)).accepted_at, 'quem a largou não foi esta mensagem');
    assert.ok(!(await fio(env, id)).some((m) => /^nota: A pessoa disse/.test(m)));
  });

  test('responder, concluir e recusar sem ter visto a última mensagem param, sem gravar; com ela vista, seguem', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    await agir(env, SUPORTE, id, 'atribuir');
    await escrever(env, A, id, 'Primeira.');
    const d = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + id));
    const vista = d.msgs.pop().id;
    await escrever(env, A, id, 'Segunda.');
    for (const acao of ['responder', 'recusar']) {
      const r = await agir(env, SUPORTE, id, acao, { texto: 'Resposta', ultima: vista });
      assert.equal(r.status, 409, acao);
      assert.equal(r.erro, 'mensagem-nova', acao);
    }
    await agir(env, SUPORTE, id, 'aceitar');
    assert.equal((await agir(env, SUPORTE, id, 'fechar', { texto: 'x', ultima: '' })).erro, 'mensagem-nova');
    assert.deepEqual(await fio(env, id), ['pessoa: Primeira.', 'pessoa: Segunda.']);
    const ultima = (await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + id))).msgs.pop().id;
    assert.equal((await agir(env, SUPORTE, id, 'responder', { texto: 'Visto.', ultima })).status, 200);
  });

  for (const acao of ['responder', 'fechar', 'recusar']) {
    test('a pessoa escreve entre a leitura e a escrita de ' + acao + ': a resposta não passa por cima', async () => {
      const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
      await agir(env, SUPORTE, id, 'atribuir');
      await agir(env, SUPORTE, id, 'aceitar');
      aMeio(env, () => escrever(env, A, id, 'Esperem.'));
      const r = await agir(env, SUPORTE, id, acao, { texto: 'Resposta', ultima: '' });
      assert.equal(r.status, 409, JSON.stringify(r));
      assert.equal(r.erro, 'mensagem-nova');
      assert.deepEqual(await fio(env, id), ['pessoa: Esperem.']);
      assert.notEqual((await linha(env, id)).status, 'concluido');
    });
  }

  test('a nota interna não espera por nada', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    await escrever(env, A, id, 'Olá.');
    assert.equal((await agir(env, SUPORTE, id, 'nota', { texto: 'Ver', ultima: '' })).status, 200);
  });
});

/* O guião do back office numa página de faz-de-conta.
   Devolve: promessa de { detalhe(pedido, msgs), linha(pedido) }, que dão o HTML. */
async function guiao() {
  const html = await new Response(paginaEquipa(MASTER).body).text();
  const dados = /<script type="application\/json" id="dados-equipa">([\s\S]*?)<\/script>/.exec(html)[1];
  const no = (id) => ({ id, innerHTML: '', textContent: id === 'dados-equipa' ? dados : '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] });
  const els = {}, el = (id) => els[id] || (els[id] = no(id));
  const ctx = vm.createContext({
    document: { readyState: 'loading', getElementById: el, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], body: el('body'), documentElement: el('html') },
    window: {}, location: { hash: '' }, history: { replaceState() {} }, localStorage: { getItem: () => null, setItem() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }), setTimeout, clearTimeout,
  });
  vm.runInContext(GUIAO, ctx);
  const f = (n) => vm.runInContext(n, ctx);
  return { detalhe: (p, msgs) => f('detalhePedido')({ pedido: p, msgs, quem: { id: 'U1', nome: 'Ana <b>' } }, 'pessoas', false), linha: (p) => f('linhaPedido')(p, false) };
}

describe('KAN-534: o mesmo envio repetido fica uma vez', () => {
  const ENVIO = '0a1b2c3d-0000-4000-8000-00000000000';
  const enviar = (env, quem, id, o) => resp(pedir(env, quem, '/api/tickets/' + id + '/mensagens', 'POST', Object.assign({ texto: 'Aqui está.' }, o)));
  const novo = (env, quem, o) => resp(pedir(env, quem, '/api/tickets', 'POST', Object.assign({ subject: 'O gráfico', body: 'Em branco.' }, o)));
  const quantos = async (env, tabela) => (await env.DB.prepare(tabela === 'msgs' ? "SELECT COUNT(*) AS n FROM ticket_msgs WHERE tipo = 'pessoa'" : 'SELECT COUNT(*) AS n FROM tickets').first()).n;

  test('uma mensagem: à segunda responde o mesmo e não grava, mesmo que as capturas já estejam presas e o pedido concluído', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A);
    assert.equal((await enviar(env, A, id, { id: ENVIO + '1' })).status, 201);
    await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(id).run();
    const r = await enviar(env, A, id, { id: ENVIO + '1', capturas: ['uma-que-ja-nao-esta-solta'] });
    assert.equal(r.status, 201, JSON.stringify(r));
    assert.deepEqual(r.tickets[0].mensagens.map((m) => m.texto), ['Aqui está.']);
    assert.equal((await linha(env, id)).status, 'concluido', 'repetir não reabre');
    await enviar(env, A, id, { id: ENVIO + '2', reabrir: true });
    assert.equal(await quantos(env, 'msgs'), 2, 'outro envio é outra mensagem');
  });

  test('um pedido novo: um pedido e um email', async () => {
    const env = ambiente({ RESEND_API_KEY: 'x' }), A = await conta(env, 'Ana'), idas = [], de = globalThis.fetch;
    globalThis.fetch = async (u) => { idas.push(String(u)); return new Response('{}', { status: 200 }); };
    try {
      for (let i = 0; i < 2; i++) assert.deepEqual(await novo(env, A, { id: ENVIO + '1' }), { status: 201, ok: true, id: ENVIO + '1' });
    } finally { globalThis.fetch = de; }
    assert.equal(await quantos(env), 1);
    assert.equal(idas.filter((u) => /resend/.test(u)).length, 1, idas.join());
  });

  test('os dois ao mesmo tempo: também', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A), lote = env.DB.batch.bind(env.DB);
    for (const faz of [() => enviar(env, A, id, { id: ENVIO + '1' }), () => novo(env, A, { id: ENVIO + '2' })]) {
      env.DB.batch = async (o) => { env.DB.batch = lote; assert.equal((await faz()).status, 201); return lote(o); };
      assert.equal((await faz()).status, 201);
    }
    assert.deepEqual([await quantos(env), await quantos(env, 'msgs')], [2, 1]);
  });

  test('o id de outra conta, de outro pedido ou com outra forma não diz nada: grava-se como novo', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    await novo(env, A, { id: ENVIO + '1' });
    const b = await novo(env, B, { id: ENVIO + '1' });
    assert.equal(b.status, 201);
    assert.notEqual(b.id, ENVIO + '1');
    const a2 = await pedidoDe(env, A);
    await enviar(env, A, ENVIO + '1', { id: ENVIO + '3' });
    for (const [q, p] of [[B, b.id], [A, a2]]) {
      const r = await enviar(env, q, p, { id: ENVIO + '3' });
      assert.equal(r.status, 201);
      assert.equal(r.tickets.find((t) => t.id === p).mensagens.length, 1);
    }
    for (const id of ['x', "' OR 1=1", 7, {}, null]) assert.equal((await enviar(env, B, b.id, { id })).status, 201);
    assert.equal(await quantos(env, 'msgs'), 8);
    for (const m of (await env.DB.prepare("SELECT id FROM ticket_msgs WHERE tipo = 'pessoa'").all()).results) assert.match(m.id, /^[0-9a-f-]{36}$/);
  });
});

describe('KAN-534: o back office e o terminal distinguem a mensagem da pessoa', () => {
  const P = { id: 'abc12345', category: 'user', kind: 'problema', subject: 'Gráfico', body: 'x', status: 'resolucao', created_at: 1, updated_at: 1, assignee: 'm1', assignee_nome: 'Mestre', accepted_at: 2 };

  test('no fio, com o nome dela, e não como resposta', async () => {
    const h = (await guiao()).detalhe(P, [{ id: 'a', tipo: 'resposta', texto: 'Olá', autor: 'm1', nome: 'Mestre', at: 3 }, { id: 'b', tipo: 'pessoa', texto: 'Ainda <i>não', autor: 'U1', nome: '', at: 4 }]);
    assert.match(h, /<div class="ms pessoa"><p class="ms-quem">Mensagem da pessoa · Ana &lt;b&gt; · [^<]*<\/p><p class="ms-texto">Ainda &lt;i&gt;não<\/p>/);
    assert.equal((h.match(/>Resposta · /g) || []).length, 1);
  });

  test('a linha diz que há uma mensagem nova, só por concluir e só se a última é da pessoa', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), id = await pedidoDe(env, A), g = await guiao();
    const naLista = async () => g.linha((await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas'))).pedidos.find((x) => x.id === id));
    assert.doesNotMatch(await naLista(), /mensagem nova/, 'um pedido novo ainda não tem mensagens');
    await escrever(env, A, id, 'Mais isto.');
    await agir(env, MASTER, id, 'nota', { texto: 'vi' });
    assert.match(await naLista(), /mensagem nova da pessoa/);
    await agir(env, MASTER, id, 'atribuir');
    await agir(env, MASTER, id, 'responder', { texto: 'Obrigado.' });
    assert.doesNotMatch(await naLista(), /mensagem nova/);
    assert.doesNotMatch(g.linha({ ...P, status: 'concluido', ultima_de: 'pessoa' }), /mensagem nova/);
  });

  test('uma proposta de antes da mensagem avisa; uma de depois, não', async () => {
    const g = await guiao(), msgs = [{ id: 'b', tipo: 'pessoa', texto: 'x', autor: 'U1', nome: '', at: 10 }];
    assert.match(g.detalhe({ ...P, draft_reply: 'Feito', draft_at: 5 }, msgs), /A pessoa escreveu depois desta proposta/);
    assert.doesNotMatch(g.detalhe({ ...P, draft_reply: 'Feito', draft_at: 15 }, msgs), /escreveu depois/);
  });

  test('o ticket.mjs listar diz de quem é, sem o id da conta', () => {
    const t = textoDoTicket({ ...P, user_id: 'U1', msgs: [{ tipo: 'pessoa', texto: 'Ainda não.', autor: 'U1', nome: '', at: 4 }] });
    assert.match(t, /· mensagem da pessoa:\n {4}Ainda não\./);
  });
});

/* A app com um pedido na lista, as janelas e os pedidos à API observáveis.
   Recebe: extra — o que muda no pedido; respostas (opcional) — o que a API dá, por ordem (um Error rejeita).
   Devolve: { janelas, pedidos, avisos, campos }. */
function montar(extra, respostas) {
  const janelas = janelasFalsas(app, 'render'), pedidos = [], avisos = [], campos = {};
  app.modalStack.length = 0;
  app.toast = (m) => avisos.push(m);
  app.api = (m, p, d) => { pedidos.push([m, p, d]); const r = (respostas || []).shift(); return r instanceof Error ? Promise.reject(r) : r ? Promise.resolve(r) : new Promise(() => {}); };
  app.CW.autorizacao = { pedidos: {}, vistas: [] };
  app.CW._ticketsAPedir = false;
  app.CW.tickets = [Object.assign({ id: 'p1', kind: 'problema', subject: 'Gráfico', body: 'x', status: 'resolucao', created_at: 1, updated_at: 1, respostas: [], mensagens: [], reabrirAte: null }, extra)];
  const de = app.document.getElementById;
  app.document.getElementById = (id) => /^(pm|tk)_/.test(id) ? (campos[id] = campos[id] || { id, value: '', textContent: '', addEventListener() {}, classList: { add() {}, remove() {} } }) : de.call(app.document, id);
  return { janelas, pedidos, avisos, campos };
}
// o corpo de um envio, sem o id que a app lhe dá (pedido): o objeto
const semId = (pedido) => { const { id, ...o } = JSON.parse(JSON.stringify(pedido[2])); assert.match(id, /^[0-9a-f-]{36}$/); return o; };
// espera que as promessas pendentes corram: promessa de nada
const assentar = () => new Promise((r) => setTimeout(r, 0));

describe('KAN-534: na app', () => {
  test('o botão da ficha é o passo seguinte: responder, não ficou resolvido, ou um pedido novo', () => {
    const rodape = (extra) => { const { janelas } = montar(extra); app.CW.pedidoAbrir('p1'); return janelas[0]; };
    assert.match(rodape({}).f, /data-click="CW\.pedidoResponder\('p1'\)">Responder</);
    const dentro = rodape({ status: 'concluido', reabrirAte: Date.now() + DIA });
    assert.match(dentro.f, /data-click="CW\.pedidoResponder\('p1'\)">Não ficou resolvido</);
    assert.match(dentro.b, /podes dizê-lo aqui até \d\d\/\d\d\/\d{4}/);
    const fora = rodape({ status: 'concluido', reabrirAte: Date.now() - 1 });
    assert.match(fora.f, /data-click="CW\.newTicket\('problema'\)">Novo pedido</);
    assert.match(fora.b, /há mais de 30 dias/);
  });

  test('a conversa diz de quem é cada mensagem; sem mensagens da pessoa fica como era', () => {
    const { janelas } = montar({ respostas: [{ texto: 'Olá', at: 1 }], mensagens: [{ de: 'equipa', texto: 'Olá', at: 1 }, { de: 'pessoa', texto: 'Ainda <b>não', at: 2 }] });
    app.CW.pedidoAbrir('p1');
    assert.match(janelas[0].b, />Conversa</);
    assert.match(janelas[0].b, /aj-resposta aj-ler-resp"><span class="small"><b>Equipa<\/b>[\s\S]*aj-minha aj-ler-resp"><span class="small"><b>Tu<\/b>[\s\S]*Ainda &lt;b&gt;não/);
    const so = montar({ respostas: [{ texto: 'Olá', at: 1 }], mensagens: [{ de: 'equipa', texto: 'Olá', at: 1 }] });
    app.CW.pedidoAbrir('p1');
    assert.match(so.janelas[0].b, />Resposta da equipa</);
  });

  test('enviar fecha a janela e fica com a conversa nova; vazio não envia; dois toques enviam uma vez', async () => {
    const novo = { ok: true, marca: '1:9', tickets: [{ id: 'p1', status: 'resolucao' }] };
    const { janelas, pedidos, avisos, campos } = montar({}, [novo]);
    app.CW.pedidoResponder('p1');
    assert.equal(janelas[0].t, 'Responder');
    app.CW.pedidoEnviarMensagem();
    assert.equal(pedidos.length, 0, 'vazio não sai');
    campos.pm_b.value = ' É a de março. ';
    app.CW.pedidoEnviarMensagem();
    app.CW.pedidoEnviarMensagem();
    await assentar();
    assert.deepEqual(pedidos.map((p) => p.slice(0, 2).join(' ')), ['POST /api/tickets/p1/mensagens']);
    assert.deepEqual(semId(pedidos[0]), { texto: 'É a de março.', reabrir: false });
    assert.equal(app.modalStack.length, 0);
    assert.equal(app.CW._ticketsMarca, '1:9');
    assert.equal(avisos.pop(), 'Mensagem enviada.');
  });

  test('concluído entretanto: o texto fica, a frase di-lo, e enviar outra vez reabre', async () => {
    const e = Object.assign(new Error('A equipa concluiu este pedido entretanto.'), { status: 409, erro: 'concluido' });
    const { pedidos, campos } = montar({}, [e]);
    app.CW.pedidoResponder('p1');
    campos.pm_b.value = 'Falta isto.';
    app.CW.pedidoEnviarMensagem();
    await assentar();
    assert.equal(app.modalStack.length, 1, 'a janela continua');
    assert.equal(campos.pm_b.value, 'Falta isto.');
    assert.match(campos.pm_e.textContent, /entretanto/);
    app.CW.pedidoEnviarMensagem();
    await assentar();
    assert.deepEqual(semId(pedidos.pop()), { texto: 'Falta isto.', reabrir: true });
  });

  test('a resposta perde-se: enviar outra vez leva o mesmo id, e um texto mudado leva outro', async () => {
    const perdida = () => new Error('Sem resposta a tempo.');
    const { pedidos, campos } = montar({}, [perdida(), perdida(), perdida(), perdida()]);
    app.CW.pedidoResponder('p1');
    for (const texto of ['Um.', 'Um.', 'Dois.']) { campos.pm_b.value = texto; app.CW.pedidoEnviarMensagem(); await assentar(); }
    const [a, b, c] = pedidos.map((p) => p[2].id);
    assert.equal(a, b);
    assert.notEqual(b, c);
    app.CW.newTicket('problema');
    campos.tk_s.value = 'Assunto'; campos.tk_b.value = 'Texto';
    app.CW.sendTicket(); await assentar(); app.CW.sendTicket();
    assert.equal(pedidos[3][2].id, pedidos[4][2].id);
  });

  test('«Sair sem guardar?» aberto durante o envio: com o envio feito, fecham a pergunta e a janela', async () => {
    for (const abrir of ['responder', 'novo']) {
      const { janelas, campos } = montar({}, []);
      let acabar;
      app.api = (m) => m === 'POST' ? new Promise((ok) => { acabar = ok; }) : new Promise(() => {});
      app.openModal('Ficha', '', '');
      if (abrir === 'novo') { app.CW.newTicket('problema'); campos.tk_s.value = campos.tk_b.value = 'x'; app.CW.sendTicket(); }
      else { app.CW.pedidoResponder('p1'); campos.pm_b.value = 'x'; app.CW.pedidoEnviarMensagem(); }
      app.perguntarSair(true);
      assert.equal(janelas.length, 3);
      acabar({ tickets: [], marca: '', id: 'p2' });
      await assentar();
      assert.deepEqual([...app.modalStack].map((L) => L.t), ['Ficha'], abrir);
    }
  });
});

describe('KAN-534: o texto que ficou por enviar', () => {
  const caiu = () => Object.assign(new Error('Sessão inválida.'), { status: 401 });
  // entra uma conta com esse id, com um pedido na lista (id, respostas da API): o que o montar devolve
  const entrar = (id, respostas) => { const m = montar({}, respostas); app.CW.user = { id, email: 'a@x.pt' }; return m; };

  test('a sessão acaba a meio: ao reabrir a mesma janela, o texto volta; a outra conta, não', async () => {
    const um = entrar('U1', [caiu()]);
    app.showAuth = () => {}; app.buildNav = () => {};
    app.CW.pedidoResponder('p1');
    um.campos.pm_b.value = 'Um texto <b>comprido';
    app.CW.pedidoEnviarMensagem();
    app.encerrarSessao({ mensagem: 'A sessão expirou.' });
    await assentar();
    const outra = entrar('U2');
    app.CW.pedidoResponder('p1');
    assert.doesNotMatch(outra.janelas[0].b, /comprido/);
    const volta = entrar('U1', [{ tickets: [{ id: 'p1', status: 'criado' }], marca: '' }]);
    app.CW.pedidoResponder('p1');
    assert.match(volta.janelas[0].b, /Este é o texto que ficou por enviar\.[\s\S]*>Um texto &lt;b&gt;comprido<\/textarea>/);
    volta.campos.pm_b.value = 'Um texto <b>comprido';
    app.CW.pedidoEnviarMensagem(); await assentar();
    assert.equal(volta.pedidos[0][2].id, um.pedidos[0][2].id, 'é ainda o mesmo envio');
    app.CW.pedidoResponder('p1');
    assert.doesNotMatch(volta.janelas[1].b, /comprido/, 'com o envio feito, sai');
  });

  test('num pedido novo voltam o tipo, o assunto e o texto, e a pergunta de um erro não os leva', async () => {
    const { janelas, campos } = entrar('U1', [caiu()]);
    app.CW.newTicket('sugestao');
    campos.tk_s.value = 'Rendas "em atraso"'; campos.tk_b.value = 'Gostava de as marcar.';
    app.CW.sendTicket(); await assentar();
    app.CW.newTicket('problema');
    assert.match(janelas[1].b, /aria-checked="true" data-tk="sugestao"/);
    assert.match(janelas[1].b, /value="Rendas &quot;em atraso&quot;"[\s\S]*>Gostava de as marcar\.<\/textarea>/);
    app.CW._ajErro = { id: 'mov-dividir', frase: 'Falhou.', tentei: 'dividir', contexto: '' };
    app.CW.newTicket('problema', 'erro');
    assert.doesNotMatch(janelas[2].b, /Gostava de as marcar/);
  });

  test('fechar por decisão larga o texto; sem lhe mexer, ou com mais de 30 dias, não há o que perder nem o que repor', async () => {
    const { janelas, campos } = entrar('U1', [caiu()]), ha = (n) => /por enviar/.test(janelas[n].b);
    app.CW.pedidoResponder('p1'); campos.pm_b.value = 'Olá';
    app.CW.pedidoEnviarMensagem(); await assentar();
    app.CW.pedidoResponder('p1'); assert.ok(ha(1));
    janelas[1].aoFechar('x');
    app.CW.pedidoResponder('p1'); assert.ok(ha(2), 'o X numa janela em que não se mexeu deixa-o');
    const agora = Date.now;
    try { Date.now = () => agora() + 31 * DIA; app.Date.now = Date.now; app.CW.pedidoResponder('p1'); assert.ok(!ha(3)); } finally { Date.now = agora; app.Date.now = agora; }
    janelas[2].aoFechar('');
    app.CW.pedidoResponder('p1'); assert.ok(!ha(4));
  });
});
