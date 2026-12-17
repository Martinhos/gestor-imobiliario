// A vista da equipa é um ensaio (KAN-527, decisão de 2026-12-17): quem vê a
// conta adiciona, muda e remove como a pessoa, para testar de ponta a ponta,
// e nada disso fica. A app inteira corre numa janela da vista ligada ao
// worker: um imóvel adicionado fica no estado da janela e aguenta a leitura
// do servidor; nenhuma escrita sai para a rede, nada toca o armazenamento
// verdadeiro, os anexos ficam na memória da janela; o que só o servidor faz
// continua recusado com a frase; e depois do «Sair» a base inteira (a conta
// da pessoa e a conta própria de quem é da equipa) está como antes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, casa, registo, estado } from './lib/api.js';
import { MASTER } from './lib/equipa.js';
import { autorizarConta, abrirLeitura, appNaVista } from './lib/leitura.js';
import { retrato } from './lib/matriz-rotas.js';

const FRASE = 'Na vista, isto não se faz: mudava a conta da pessoa.';
// as tabelas que a vista escreve por abrir e fechar: dizem-se à parte
const DA_VISTA = ['vistas_equipa', 'audit_log'];

/* O retrato da base sem as tabelas da vista.
   Recebe: env.
   Devolve: a promessa do retrato. */
const retratoSemAVista = async (env) => {
  const r = await retrato(env);
  for (const t of DA_VISTA) delete r[t];
  return r;
};

/* A Ana com uma casa e uma renda, autorizada; a conta própria de quem é da
   equipa na app; a vista aberta pelo master; e a app inteira na janela dela.
   Devolve: a promessa de { env, A, M, vista, j, antes } — antes: o retrato
   da base com a vista já aberta. */
async function ensaio() {
  const env = ambiente();
  const A = await conta(env, 'Ana');
  const M = await conta(env, 'Mestre na app');
  await casa(env, A, 'h1', { name: 'T2 Arroios', ownerIds: [A.id] });
  await registo(env, 'h1', 'tx', 'tx1', { kind: 'in', label: 'Renda de dezembro', amount: 850, date: '2026-12-01', propertyId: 'h1' }, A);
  assert.equal((await autorizarConta(env, A)).status, 201);
  const vista = await abrirLeitura(env, MASTER, A.id);
  const antes = await retratoSemAVista(env);
  const j = await appNaVista(env, vista);
  return { env, A, M, vista, j, antes };
}

/* Adiciona um imóvel pelo fim do formulário (imovel.js:imvGravarFormulario),
   logo a seguir a um toque, como o «Guardar».
   Recebe: j — a janela de appNaVista; nome.
   Devolve: o id do imóvel. */
function adicionarImovel(j, nome) {
  const { app } = j;
  j.disparar('pointerdown');
  app.pForm = app.normProp(null);
  app.pForm.name = nome;
  app.imvGravarFormulario('');
  return app.pForm.id;
}

/* As escritas que saíram da janela para a rede (o «Sair» à parte).
   Recebe: j.
   Devolve: [ 'MÉTODO caminho' ]. */
const escritas = (j) => j.rede.filter((p) => p.metodo !== 'GET' && p.metodo !== 'HEAD' && p.caminho !== '/api/leitura/sair').map((p) => p.metodo + ' ' + p.caminho);

test('numa vista, adicionar um imóvel deixa-o no estado da janela, e ele aguenta a leitura do servidor', async () => {
  const { env, A, j } = await ensaio();
  const { app } = j;
  assert.deepEqual(app.db.properties.map((p) => p.name), ['T2 Arroios'], 'a vista abre na conta da Ana');
  const id = adicionarImovel(j, 'Casa do ensaio');
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(app.db.properties.map((p) => p.name), ['T2 Arroios', 'Casa do ensaio'], 'o imóvel fica');
  assert.ok(app.prop(id), 'e a app encontra-o');
  // mudar e remover também
  app.db.transactions[0].amount = 900;
  app.save();
  assert.equal(app.db.transactions[0].amount, 900);
  // a pessoa muda a conta dela entretanto: a leitura traz o dela e o ensaio fica por cima
  await registo(env, 'h1', 'tx', 'tx2', { kind: 'out', label: 'Condomínio', amount: 45, date: '2026-12-05', propertyId: 'h1' }, A);
  await app.pullNow(true);
  assert.deepEqual(app.db.properties.map((p) => p.name).sort(), ['Casa do ensaio', 'T2 Arroios'], 'o imóvel do ensaio aguenta a leitura');
  assert.deepEqual(app.db.transactions.map((t) => t.id + ':' + t.amount).sort(), ['tx1:900', 'tx2:45'], 'a renda mudada fica, e chega o que a pessoa fez');
  assert.deepEqual(escritas(j), []);
});

test('nada vai para a rede: nenhum POST, PUT, PATCH ou DELETE sai da janela', async () => {
  const { j } = await ensaio();
  const { app } = j;
  adicionarImovel(j, 'Casa do ensaio');
  app.db.transactions = [];
  app.save();
  await new Promise((r) => setTimeout(r, 1400));   // o envio agendado (1,2 s) teria saído
  await app.pushNow();
  await app.syncCycle();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(app.db.properties.length, 2, 'o ensaio está na janela');
  assert.deepEqual(escritas(j), [], 'nenhuma escrita saiu');
  assert.ok(j.rede.length >= 2 && j.rede.every((p) => p.cabecalho === j.app.CW_LEITURA.vistaId), 'e cada leitura levou o cabeçalho');
});

test('nada vai para o armazenamento verdadeiro, e os anexos ficam na memória da janela', async () => {
  const { j } = await ensaio();
  const { app } = j;
  const id = adicionarImovel(j, 'Casa do ensaio');
  await app.idbPut('f1', new Blob(['foto do ensaio'], { type: 'image/png' }));
  j.disparar('pointerdown');
  app.prop(id).photos = [{ id: 'f1', name: 'Sala', type: 'image/png', size: 14 }];
  app.save();
  const lido = await app.idbGet('f1');
  assert.equal(lido && lido.size, 14, 'o anexo do ensaio abre na janela');
  assert.equal(app.prop(id).photos[0].id, 'f1', 'e fica no imóvel do ensaio');
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(j.disco, [], 'nem o localStorage nem o sessionStorage verdadeiros');
  assert.equal(j.idb.aberturas, 0, 'nem o IndexedDB');
  assert.equal(app.window.indexedDB, undefined);
  assert.equal(app.window.caches, undefined);
  assert.deepEqual(escritas(j), [], 'o anexo não subiu');
  assert.ok(app.window.localStorage.length > 0, 'a base do ensaio vive no armazém da janela');
});

test('depois do «Sair», a conta da pessoa e a de quem é da equipa estão como antes', async () => {
  const { env, A, M, j, antes } = await ensaio();
  const { app } = j;
  const contaA = await estado(env, A), contaM = await estado(env, M);
  adicionarImovel(j, 'Casa do ensaio');
  app.db.transactions = [];
  app.save();
  await app.idbPut('f1', new Blob(['x']));
  await new Promise((r) => setTimeout(r, 1400));
  assert.deepEqual([app.db.properties.length, app.db.transactions.length], [2, 0], 'antes de sair, a janela tem o ensaio');
  await app.CW_LEITURA.sair();
  assert.ok(j.rede.some((p) => p.metodo === 'POST' && p.caminho === '/api/leitura/sair'), 'o «Sair» fechou a vista');
  assert.deepEqual(await retratoSemAVista(env), antes, 'a base inteira e os anexos estão iguais');
  assert.deepEqual(await estado(env, A), contaA, 'a conta da Ana');
  assert.deepEqual(await estado(env, M), contaM, 'a conta própria de quem é da equipa');
  assert.ok(!JSON.stringify(await estado(env, A)).includes('Casa do ensaio'));
});

test('a faixa diz de quem é a conta, que o que se muda não fica, e até quando', async () => {
  const { j } = await ensaio();
  const faixa = j.app.document.getElementById('leituraFaixa');
  assert.ok(faixa, 'a faixa está pintada');
  const txt = faixa.children.find((c) => c.className === 'leitura-faixa-txt');
  const texto = txt.children.map((c) => c.textContent).join('');
  assert.match(texto, /^A ver a conta de Ana · o que mudares não fica · até \d\d:\d\d$/);
  assert.ok(!/só leitura/i.test(texto));
  assert.equal(txt.children.find((c) => c.className === 'leitura-faixa-ate').textContent.slice(0, 4), 'até ', 'a hora num bloco que não se parte');
  assert.ok(faixa.children.some((c) => c.textContent === 'Sair'), 'e o «Sair»');
  // a 384px, um nome inteiro de três palavras cortava a hora: fica o primeiro nome
  const L = j.app.CW_LEITURA;
  assert.equal(L.nomeCurto('Maria Fernanda Albuquerque Gonçalves'), 'Maria');
  assert.equal(L.nomeCurto('ana.prova@exemplo.pt'), 'ana.prova');
  assert.equal(L.nomeCurto('um.email.muito.comprido@exemplo.pt'), 'um.email.muit…');
  assert.equal(L.nomeCurto(''), 'uma pessoa');
});

test('o que só o servidor faz continua recusado, com a frase, sem sair', async () => {
  const { j } = await ensaio();
  const { app } = j;
  for (const [nome, pedido] of [
    ['sair de uma casa', () => app.CW.sairDaCasa('h1')],
    ['um pedido de ajuda', () => app.api('POST', '/api/tickets', { subject: 'x', body: 'y' })],
    ['apagar a conta', () => app.api('DELETE', '/api/me', { password: 'x' })],
    ['convidar', () => app.api('POST', '/api/collab-invites', { roleId: 'r', houseIds: ['h1'] })],
  ]) {
    await assert.rejects(pedido(), (e) => e.message === FRASE && e.status === 403 && e.erro === 'so_leitura', nome);
  }
  assert.deepEqual(escritas(j), []);
});
