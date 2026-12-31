// O sino com tudo o que os outros, a equipa e a app fizeram na conta
// (KAN-381): o que o servidor regista e manda no estado
// (worker/src/lib/notificacoes.js), e como a app o mostra
// (web/app/notificacoes.js): as novas, as lidas durante 90 dias, o número, o
// repetido junto e o toque que leva ao registo.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, repor } from './arnes.js';
import {
  ambiente, conta, pedir, resp, estado, sync, casa, registo, dadoGlobal, comproprietario, cargo, darCargo, desligar,
} from './lib/api.js';
import { partesMudadas, podarNotificacoes } from '../worker/src/lib/notificacoes.js';
import { notificar } from '../worker/src/lib/push.js';
import { notificacaoDoPedidoDeConta } from '../worker/src/equipa-api.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';

const app = carregarApp();
afterEach(() => repor(app));

const DIA = 86400000;
const linhas = async (env) => (await env.DB.prepare('SELECT * FROM notificacoes ORDER BY id').all()).results;
const casaOp = (id, data) => ({ op: 'put', scope: 'house', houseId: id, kind: 'house', id, data });
const LOANS = [{ id: 'L1', bank: 'Banco', outstanding: 1000, spread: 1 }];

/* Grava a ficha de uma casa como a app: a da base com o que muda.
   Recebe: env; quem — a conta; id — a casa; muda — os campos novos.
   Devolve: promessa do resultado da operação. */
async function gravar(env, quem, id, muda) {
  const h = await env.DB.prepare('SELECT data FROM houses WHERE id = ?').bind(id).first();
  const [r] = await sync(env, quem, [casaOp(id, Object.assign(JSON.parse(h.data), muda))]);
  assert.equal(r.ok, true, JSON.stringify(r));
  return r;
}
/* Os tipos e as partes que uma conta recebe no estado.
   Recebe: env; quem — a conta.
   Devolve: promessa da lista de textos, por ordem alfabética. */
const recebe = async (env, quem) => (await estado(env, quem)).notificacoes.map((n) => n.tipo + (n.parte ? ':' + n.parte : '')).sort();
/* Um env que aponta as consultas que chegam à D1; um lote é uma, como na D1.
   Recebe: env.
   Devolve: { env, lista } — lista, o SQL de cada consulta. */
function aContar(env) {
  const lista = [];
  const DB = Object.assign({}, env.DB, {
    batch: (stmts) => { lista.push('LOTE'); return env.DB.batch(stmts.map((s) => ({ run: s._run }))); },
    prepare: (sql) => {
      const q = env.DB.prepare(sql);
      q._run = q.run;
      ['run', 'all', 'first'].forEach((m) => { const f = q[m]; q[m] = () => { lista.push(sql); return f(); }; });
      return q;
    },
  });
  return { env: Object.assign({}, env, { DB }), lista };
}

describe('KAN-381: o que os outros mudam na ficha de um imóvel', () => {
  test('cada parte aparece a quem partilha o imóvel, e nunca a quem a mudou', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1', { address: 'Rua A' });
    await comproprietario(env, ana, rui, ['P1']);
    await gravar(env, rui, 'P1', { address: 'Rua B', loans: LOANS, photos: [{ id: 'F1' }], value: 100, imi: 5, tarefas: { itens: [{ id: 'x', texto: 'y' }] }, notes: 'n', listing: 'l', rooms: [{ id: 'q', name: 'Quarto' }] });
    assert.deepEqual(await recebe(env, ana), ['anuncio', 'creditos', 'dados', 'fixas', 'fotos', 'notas', 'quartos', 'tarefas', 'valores'].map((p) => 'casa.editar:' + p));
    assert.deepEqual(await recebe(env, rui), []);
    const n = (await estado(env, ana)).notificacoes[0];
    assert.equal(n.quem, rui.id); assert.equal(n.houseId, 'P1');
    assert.ok(!JSON.stringify(await linhas(env)).includes('Rua B'), 'nenhum valor fica escrito');
  });

  test('só conta o que mudou mesmo: nem os campos vazios de uma app mais nova, nem o capital que a app acerta', () => {
    const a = { name: 'T2', loans: LOANS };
    assert.deepEqual(partesMudadas(a, Object.assign({}, a, { notes: '', imi: 0, subarrendamento: { ativo: false, nif: '' }, photos: [] })), []);
    assert.deepEqual(partesMudadas(a, { name: 'T2', loans: [Object.assign({}, LOANS[0], { outstanding: 900 })] }), []);
    assert.deepEqual(partesMudadas(a, { name: 'T2', loans: [Object.assign({}, LOANS[0], { spread: 2 })] }), ['creditos']);
    // o capital do início que a app calcula sozinha não é de ninguém; mudá-lo depois é
    const com = (v) => ({ name: 'T2', loans: [Object.assign({}, LOANS[0], { capitalInicio: v, nota: '' })] });
    assert.deepEqual(partesMudadas(a, com(1200)), []);
    assert.deepEqual(partesMudadas(com(1200), com(1500)), ['creditos']);
    assert.deepEqual(partesMudadas(a, { name: 'T3', loans: LOANS, ownerShares: { x: 1 } }), ['dados']);
  });

  test('gravar muitas vezes na mesma hora é uma linha, com a hora da última', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); await comproprietario(env, ana, rui, ['P1']);
    await gravar(env, rui, 'P1', { address: 'a' });
    await env.DB.prepare('UPDATE notificacoes SET created_at = created_at - 5000').run();
    const antes = (await linhas(env))[0].created_at;
    for (const x of ['b', 'c', 'd']) await gravar(env, rui, 'P1', { address: x });
    const l = (await linhas(env)).filter((x) => x.parte === 'dados');
    assert.ok(l.length <= 2, 'uma linha por hora (duas, se a hora virou a meio do teste)');
    assert.ok(Math.max(...l.map((x) => x.created_at)) > antes);
    await gravar(env, rui, 'P1', { address: 'd' });
    assert.equal((await linhas(env)).length, l.length, 'uma gravação igual não escreve');
  });

  test('uma casa de uma pessoa só não escreve nada', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); await casa(env, ana, 'P2');
    await comproprietario(env, ana, rui, ['P2']);
    await gravar(env, ana, 'P1', { address: 'a' });
    assert.equal((await linhas(env)).length, 0);
    await gravar(env, ana, 'P2', { address: 'a' });
    assert.equal((await linhas(env)).length, 1);
  });

  test('o registo a rebentar não estraga a gravação', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); await comproprietario(env, ana, rui, ['P1']);
    await env.DB.prepare('DROP TABLE notificacoes').run();
    const erro = console.error; console.error = () => {};
    try { await gravar(env, rui, 'P1', { address: 'nova' }); } finally { console.error = erro; }
    const e = await estado(env, ana);
    assert.equal(e.status, 200, 'o estado de uma base sem a migração sai na mesma');
    assert.deepEqual(e.notificacoes, []);
    assert.equal(e.houses[0].data.address, 'nova');
  });

  test('um pedido com 200 casas gasta uma consulta a mais, e o estado também', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    const ids = Array.from({ length: 200 }, (x, i) => 'P' + i);
    for (const id of ids) await casa(env, ana, id);
    await comproprietario(env, ana, rui, ids);
    const medir = async (ops) => { const c = aContar(env); const r = await sync(c.env, rui, ops); assert.ok(r.every((x) => x.ok)); return c.lista; };
    const dados = (n) => ids.map((id) => casaOp(id, { id, name: id, rooms: [], address: 'v' + n }));
    const com = await medir(dados(1));
    assert.equal((await linhas(env)).length, 200);
    const iguais = await medir(dados(1));
    assert.equal(com.filter((q) => q.includes('notificacoes')).length, 1);
    assert.equal(iguais.filter((q) => q.includes('notificacoes')).length, 0, 'sem mudança, nenhuma');
    assert.ok(com.length < 20, 'longe do teto: ' + com.length);
    const e = aContar(env); await estado(e.env, ana);
    assert.equal(e.lista.filter((q) => /notificacoes/.test(q)).length, 1);
  });
});

describe('KAN-381: quem vê o quê', () => {
  test('um cargo só recebe as partes que pode ver', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), bia = await conta(env, 'Bia'), caio = await conta(env, 'Caio');
    await casa(env, ana, 'P1');
    await cargo(env, ana, 'Visitas', ['visit.view'], 'R1'); await cargo(env, ana, 'Contas', ['loan.view', 'rec.view', 'tx.view'], 'R2');
    await darCargo(env, ana, bia, 'R1', ['P1']); await darCargo(env, ana, caio, 'R2', ['P1']);
    await registo(env, 'P1', 'tx', 'T1', { label: 'x' }, ana); await registo(env, 'P1', 'visit', 'V1', { nomes: 'x' }, ana);
    await gravar(env, ana, 'P1', { address: 'Rua', loans: LOANS, imi: 3, value: 9, notes: 'só minhas' });
    await sync(env, ana, [{ op: 'del', scope: 'record', houseId: 'P1', kind: 'tx', id: 'T1' }, { op: 'del', scope: 'record', houseId: 'P1', kind: 'visit', id: 'V1' }]);
    assert.deepEqual(await recebe(env, bia), ['casa.apagar:visit', 'casa.editar:dados']);
    assert.deepEqual(await recebe(env, caio), ['casa.apagar:tx', 'casa.editar:creditos', 'casa.editar:dados', 'casa.editar:fixas']);
  });

  test('quem perde o acesso deixa de receber, também para trás', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); const cid = await comproprietario(env, ana, rui, ['P1']);
    await gravar(env, ana, 'P1', { address: 'a' });
    assert.deepEqual(await recebe(env, rui), ['casa.editar:dados']);
    await env.DB.prepare('DELETE FROM shares WHERE connection_id = ?').bind(cid).run();
    assert.deepEqual(await recebe(env, rui), []);
  });

  test('o que se apaga diz quantos e quem, e quem apagou não o recebe', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); await comproprietario(env, ana, rui, ['P1']);
    for (const id of ['T1', 'T2', 'T3']) await registo(env, 'P1', 'tx', id, { label: 'segredo' }, ana);
    const del = (id) => ({ op: 'del', scope: 'record', houseId: 'P1', kind: 'tx', id });
    await sync(env, rui, [del('T1'), del('T2')]);
    await sync(env, rui, [del('T2'), del('T3')]);
    const l = (await estado(env, ana)).notificacoes.filter((n) => n.tipo === 'casa.apagar');
    assert.equal(l.reduce((s, n) => s + (n.n || 1), 0), 3, 'o T2 já estava apagado');
    assert.equal(l[0].quem, rui.id);
    assert.ok(!JSON.stringify(await linhas(env)).includes('segredo'));
    assert.deepEqual(await recebe(env, rui), []);
    await desligar(env, ana, 'transactions');
    assert.deepEqual((await recebe(env, ana)).filter((x) => x === 'casa.apagar:tx'), [], 'com os Movimentos desligados não sai');
  });

  test('as quotas, os grupos, os cargos, as ligações e a equipa, sem o detalhe nem o nome de quem é da equipa', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui'), eva = await conta(env, 'Eva');
    const t = Date.now();
    await casa(env, ana, 'P1'); await comproprietario(env, ana, rui, ['P1']);
    await env.DB.prepare("INSERT INTO shared_groups (id, name, owner_id, deleted, created_at, updated_at) VALUES ('G1', 'Lisboa', ?, 0, ?, ?)").bind(ana.id, t - DIA, t).run();
    const entra = (u, at) => env.DB.prepare("INSERT INTO shared_group_members (group_id, user_id, joined_at) VALUES ('G1', ?, ?)").bind(u.id, at).run();
    await entra(ana, t - DIA); await entra(rui, t - 5000); await entra(eva, t - 1000);
    const a = (quem, acao, alvo, detalhe, at = t) => env.DB.prepare('INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(at, quem, 'NOME', 'x', acao, alvo, detalhe).run();
    await a(ana.id, 'quotas.aprovar', 'P1', '{"seg":1}'); await a(ana.id, 'quotas.recusar', 'P1', null);
    await a(ana.id, 'grupo.renomear', 'G1', 'Lisboa'); await a(ana.id, 'grupo.imoveis', 'G1', 'P1', t - 9000);
    await a(ana.id, 'grupo.pedido.aceitar', rui.id, 'G1'); await a(ana.id, 'partilha.pedido.aceitar', rui.id, 'P1');
    await a(ana.id, 'colab.cargo', rui.id, 'cargo R9'); await a('999888', 'conta.ver', rui.id, 'motivo secreto');
    await a('999888', 'conta.limpar-limites.feito', rui.id, 'x'); await a(rui.id, 'quotas.aprovar', 'P1', 'x');
    const e = await estado(env, rui), por = (tipo) => e.notificacoes.filter((n) => n.tipo === tipo);
    assert.deepEqual(e.notificacoes.map((n) => n.tipo).sort(), ['colab.cargo', 'conta.ver', 'grupo.entrar', 'grupo.pedido.aceitar', 'grupo.renomear', 'partilha.pedido.aceitar', 'quotas.aprovar', 'quotas.recusar'],
      'sem o que se passou no grupo antes de entrar, nem o que fiz');
    assert.equal(por('conta.ver')[0].quem, null); assert.equal(por('grupo.entrar')[0].quem, eva.id);
    assert.equal(por('partilha.pedido.aceitar')[0].houseId, 'P1'); assert.equal(por('grupo.pedido.aceitar')[0].groupId, 'G1');
    for (const x of ['999888', 'secreto', 'NOME', 'cargo R9']) assert.ok(!JSON.stringify(e.notificacoes).includes(x), x);
    await desligar(env, rui, 'colaboradores');
    assert.deepEqual((await estado(env, rui)).notificacoes.map((n) => n.tipo).sort(), ['conta.ver', 'quotas.aprovar', 'quotas.recusar']);
  });

  test('aceitar um convite de ligação diz-se a quem o enviou, uma vez', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    const c = await resp(pedir(env, ana, '/api/connections', 'POST', { peerId: rui.id }));
    for (let i = 0; i < 2; i++) assert.equal((await resp(pedir(env, rui, '/api/connections/' + c.id + '/accept', 'POST', {}))).status, 200);
    assert.deepEqual(await recebe(env, ana), ['ligacao.aceitar']);
    assert.deepEqual(await recebe(env, rui), []);
  });

  test('o perfil de quem o vejo inteiro diz quando mudou; o meu não', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); await comproprietario(env, ana, rui, ['P1']);
    await dadoGlobal(env, ana, 'profile', 'main', { nif: '1' }); await dadoGlobal(env, rui, 'profile', 'main', { nif: '2' });
    const p = (await estado(env, rui)).profiles;
    assert.ok(p.find((x) => x.userId === ana.id).updatedAt > 0);
    assert.equal(p.find((x) => x.userId === rui.id).updatedAt, undefined);
    assert.equal((await estado(env, ana)).profiles.find((x) => x.userId === rui.id).updatedAt, undefined, 'o que não vejo inteiro não diz nada');
  });
});

describe('KAN-381: as notificações do telemóvel no sino', () => {
  test('fica registada sem a APK, sem o sim e sem a chave da Google, só com o tipo e a ligação', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    const aviso = notificacaoDoPedidoDeConta({ id: 'TK1', subject: 'assunto secreto' });
    assert.deepEqual(await notificar(env, null, ana.id, aviso), { enviadas: 0, falhadas: 0 });
    await notificar(env, null, ana.id, aviso);
    const l = await linhas(env);
    assert.equal(l.length, 1, 'a mesma ligação é a mesma linha');
    assert.equal(l[0].tipo, 'equipa.pedir'); assert.equal(l[0].ligacao, '/?pedido=TK1');
    assert.ok(!JSON.stringify(l).includes('secreto'));
    const n = (await estado(env, ana)).notificacoes[0];
    assert.equal(n.titulo, 'A equipa pede para ver a tua conta'); assert.equal(n.quem, null);
    assert.deepEqual(await recebe(env, rui), []);
    await notificar(env, null, ana.id, { tipo: 'inventado', ligacao: '/' });
    assert.equal((await linhas(env)).length, 1, 'um tipo que não existe não se regista');
  });

  test('fica escrita antes de sair, e com a base sem a migração não lança', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana');
    const espera = [];
    notificar(env, { waitUntil: (p) => espera.push(p) }, ana.id, { tipo: 'equipa.pedir', ligacao: '/?pedido=A' });
    assert.equal(espera.length, 1); await espera[0];
    assert.equal((await linhas(env)).length, 1);
    await env.DB.prepare('DROP TABLE notificacoes').run();
    const erro = console.error; console.error = () => {};
    try { assert.deepEqual(await notificar(env, null, ana.id, { tipo: 'equipa.pedir', ligacao: '/' }), { enviadas: 0, falhadas: 0 }); } finally { console.error = erro; }
  });
});

describe('KAN-381: 90 dias e apagar a conta', () => {
  test('ao fim de 90 dias saem do estado e da base', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana');
    const poe = (id, at) => env.DB.prepare("INSERT INTO notificacoes (id, onde, tipo, ligacao, created_at) VALUES (?, ?, 'equipa.pedir', ?, ?)").bind(id, 'u:' + ana.id, '/?pedido=' + id, at).run();
    await poe('velha', Date.now() - 91 * DIA); await poe('nova', Date.now() - 89 * DIA);
    assert.deepEqual((await estado(env, ana)).notificacoes.map((n) => n.id), ['nova']);
    assert.deepEqual(await podarNotificacoes(env), { ok: true, apagadas: 1 });
    assert.deepEqual((await linhas(env)).map((l) => l.id), ['nova']);
    await env.DB.prepare('DROP TABLE notificacoes').run();
    assert.deepEqual(await podarNotificacoes(env), { ok: false, apagadas: 0 });
  });

  test('apagar a conta leva as linhas dela e das casas dela, e as que falam dela perdem o nome', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); await casa(env, rui, 'P2');
    await comproprietario(env, ana, rui, ['P1']); await comproprietario(env, rui, ana, ['P2']);
    await gravar(env, rui, 'P1', { address: 'a' }); await gravar(env, ana, 'P2', { address: 'a' });
    await notificar(env, null, ana.id, { tipo: 'equipa.pedir', ligacao: '/' });
    await purgeAccount(env, ana.id);
    assert.deepEqual((await linhas(env)).map((l) => l.onde), ['h:P2']);
    const e = await estado(env, rui), n = e.notificacoes.find((x) => x.houseId === 'P2');
    assert.equal(e.people.find((p) => p.id === n.quem).name, 'Conta apagada');
  });

  test('o ETag continua a dar 304 sem nada de novo', async () => {
    const env = ambiente(), ana = await conta(env, 'Ana'), rui = await conta(env, 'Rui');
    await casa(env, ana, 'P1'); await comproprietario(env, ana, rui, ['P1']); await gravar(env, rui, 'P1', { address: 'a' });
    const selo = (await pedir(env, ana, '/api/state')).headers.get('ETag');
    assert.equal((await pedir(env, ana, '/api/state', 'GET', undefined, { 'If-None-Match': selo })).status, 304);
    await gravar(env, rui, 'P1', { notes: 'b' });
    assert.equal((await pedir(env, ana, '/api/state', 'GET', undefined, { 'If-None-Match': selo })).status, 200);
  });
});

/* A app com um imóvel partilhado, a marca de leitura há uma hora e o que o
   servidor mandou.
   Recebe: notificacoes — as linhas do estado; extra (opcional) — o resto do CW.
   Devolve: a hora de agora (ms). */
function monta(notificacoes, extra) {
  const agora = Date.now();
  app.CW = Object.assign({ user: { id: 'EU' }, state: { notificacoes: notificacoes || [], departures: [] } }, extra || {});
  app.window.CW = app.CW;
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Lisboa' }), app.normProp({ id: 'P2', name: 'Loja' })];
  app.db.owners = [app.normPerson({ id: 'ELA', name: 'Maria Costa' })];
  app.db.tenants = []; app.db.visits = []; app.db.recurring = []; app.db.contracts = []; app.db.groups = []; app.db.transactions = [];
  app.db.settings.notifLidoAte = agora - 3600000; delete app.db.settings.notifLidos;
  return agora;
}
const mov = (id, at, autor = 'ELA', pid = 'P1') => Object.assign(app.normTx({ id, label: 'Obra ' + id, propertyId: pid }), { _author: autor, _atServidor: at });
const texto = () => app.atencaoCorpo();
/* Corre uma parte do teste com as fichas e as janelas trocadas por quem só
   aponta o que se abriu e o que se disse (sem página, não há onde as abrir).
   Recebe: f — a função, que recebe a lista do que aconteceu.
   Devolve: nada. */
function semJanelas(f) {
  const feito = [], antes = {};
  ['txView', 'propView', 'toast', 'closeModal', 'render', 'openModal', 'go'].forEach((n) => {
    antes[n] = app[n]; app[n] = (x) => { feito.push(n + ' ' + (x || '')); };
  });
  try { f(feito); } finally { Object.assign(app, antes); }
}

describe('KAN-381: o sino na app', () => {
  test('diz cada atualização por palavras, só as dos outros, com o selo nas novas', () => {
    const t = Date.now() - 1000, n = (tipo, o) => Object.assign({ id: tipo + JSON.stringify(o || {}), tipo, at: t, quem: 'ELA' }, o);
    monta([n('casa.editar', { houseId: 'P1', parte: 'creditos' }), n('casa.apagar', { houseId: 'P2', parte: 'tx', n: 3 }), n('quotas.aprovar', { houseId: 'P1' }), n('quotas.recusar', { houseId: 'P2' }),
      n('grupo.sair', { groupId: 'G?' }), n('conta.email.feito', { quem: null }), n('casa.editar', { houseId: 'P2', parte: 'notas', quem: 'EU' }), n('do-futuro')]);
    const h = texto().corpo;
    for (const f of ['Maria Costa alterou os créditos de T2 Lisboa.', 'Maria Costa apagou 3 movimentos em Loja.', 'Maria Costa confirmou as novas quotas de T2 Lisboa.', 'Maria Costa recusou as novas quotas de Loja.',
      'Maria Costa saiu de um grupo partilhado.', 'A equipa mudou o email da tua conta.']) assert.ok(h.includes(f), f);
    assert.ok(!h.includes('as notas') && !h.includes('undefined'));
    assert.equal(h.split('>Nova<').length - 1, 6);
    assert.equal(app.notifConta(), 6);
  });

  test('ler uma passa-a para «Já lidas», deixa de contar, e as outras ficam', () => {
    const agora = monta();
    app.db.transactions = [mov('T1', agora - 2000), mov('T2', agora - 1000)];
    assert.equal(app.notifConta(), 2);
    texto(); assert.equal(app.notifConta(), 2, 'abrir o sino não marca nada');
    semJanelas((feito) => {
      app.notifAbrir('mov:T1@' + (agora - 2000));
      assert.ok(feito.includes('txView T1'), 'abre o movimento, e não o separador');
    });
    assert.equal(app.notifConta(), 1);
    const h = texto().corpo, i = h.indexOf('Já lidas');
    assert.ok(i > 0 && h.indexOf('Obra T2') < i && h.indexOf('Obra T1') > i);
    semJanelas(() => app.notifLido());
    assert.equal(app.notifConta(), 0);
    const d = texto();
    assert.ok(d.corpo.includes('Obra T1') && d.corpo.includes('Obra T2') && !d.corpo.includes('>Nova<'));
    assert.ok(d.corpo.includes('Tudo em dia') && !String(d.pe).includes('Marcar tudo'));
  });

  test('uma lida fica 90 dias, da mais recente para trás', () => {
    const agora = monta();
    app.db.transactions = [mov('T1', agora - 91 * DIA), mov('T2', agora - 89 * DIA), mov('T3', agora - 2 * DIA)];
    const h = texto().corpo;
    assert.ok(!h.includes('Obra T1') && h.indexOf('Obra T3') > 0 && h.indexOf('Obra T3') < h.indexOf('Obra T2'));
    assert.equal(app.notifConta(), 0);
  });

  test('30 movimentos importados de uma vez são uma linha, que se lê de um toque', () => {
    const agora = monta();
    app.db.transactions = Array.from({ length: 30 }, (x, i) => mov('T' + i, agora - 1000 - i * 1000, 'ELA', i % 2 ? 'P1' : 'P2'));
    const n = app.notifNovas();
    assert.equal(n.length, 1); assert.equal(n[0].titulo, '30 movimentos'); assert.match(n[0].sub, /^Maria Costa · 2 imóveis · /);
    assert.equal(app.notifConta(), 1);
    semJanelas((feito) => { app.notifAbrir(n[0].chave); assert.ok(feito.includes('go transactions')); });
    assert.equal(app.notifConta(), 0);
    assert.equal(Object.keys(app.db.settings.notifLidos).length, 1, 'uma chave só, e não trinta');
    app.db.transactions.push(mov('NOVO', agora));
    assert.equal(app.notifConta(), 1, 'o que chega depois é novo');
  });

  test('tocar leva ao registo; se já não existe, di-lo sem abrir nada', () => {
    const agora = monta([{ id: 'a', tipo: 'casa.apagar', parte: 'tx', houseId: 'P1', quem: 'ELA', at: Date.now() - 500 }]);
    app.db.transactions = [mov('T1', agora - 1000)];
    semJanelas((feito) => {
      app.notifAbrir('mov:T1@' + (agora - 1000));
      app.notifAbrir(app.notifNovas()[0].chave);
      app.db.transactions = [];
      app.notifAbrir('mov:T1@' + (agora - 1000));
      assert.deepEqual(feito.filter((x) => !x.startsWith('render')), ['txView T1', 'toast Já não há nada para abrir: foi apagado.', 'toast Esta atualização já não existe.']);
    });
  });

  test('várias partes do mesmo imóvel são uma linha, que diz quais', () => {
    const l = (partes) => { monta(partes.map((parte, i) => ({ id: parte, tipo: 'casa.editar', quem: 'O2', houseId: 'P1', parte, n: 1, at: Date.now() - 1000 * (i + 1) }))); return app.notifNovas(); };
    const tres = l(['creditos', 'tarefas', 'notas']);
    assert.equal(tres.length, 1);
    assert.match(tres[0].titulo, / alterou os créditos, as tarefas e as notas de /);
    assert.match(l(['creditos', 'tarefas', 'notas', 'fotos', 'dados'])[0].titulo, / alterou a ficha de /);
  });

  test('a lista longa vem por partes', () => {
    const agora = monta();
    app.db.transactions = Array.from({ length: 45 }, (x, i) => mov('T' + i, agora - DIA - i * 3600000));
    const linhasDe = (h) => h.split('atencao-linha').length - 1;
    semJanelas(() => {
      app.notifModal('');
      assert.equal(linhasDe(texto().corpo), 20); assert.ok(texto().corpo.includes('Ver mais (25)'));
      app.notifModal('atualizacoes');
      assert.equal(linhasDe(texto().corpo), 20);
      app.notifModal('prazos');
      assert.equal(linhasDe(texto().corpo), 0);
      app.notifModal('');
    });
  });

  test('o pedido da equipa aparece uma vez: como pedido enquanto espera, e já lido depois', () => {
    const at = Date.now() - 1000;
    const pedida = [{ pedidoId: 'TK1', assunto: 'Ajuda', motivo: 'ver' }];
    monta([{ id: 'x', tipo: 'equipa.pedir', titulo: 'A equipa pede para ver a tua conta', texto: 't', ligacao: '/?pedido=TK1', at, quem: null }],
      { pedidosDaEquipa: () => pedida, autorizacao: { pedidos: { TK1: { estado: 'pedida' } } } });
    assert.equal(app.notifConta(), 1); assert.equal(app.notifNovas().length + app.notifJaLidas().length, 0);
    pedida.length = 0; app.CW.autorizacao.pedidos.TK1 = { estado: 'em-vigor', aceiteAt: at };
    assert.equal(app.notifConta(), 0);
    assert.equal(app.notifJaLidas()[0].titulo, 'A equipa pediu para ver a tua conta.');
    app.CW.autorizacao = null;
    assert.equal(app.notifNovas().length + app.notifJaLidas().length, 0, 'sem saber da resposta, espera');
  });

  test('a vista da equipa não marca nada como lido', () => {
    const agora = monta();
    app.db.transactions = [mov('T1', agora - 1000)];
    app.window.CW_LEITURA = { vistaId: 'x' };
    try {
      const antes = JSON.stringify(app.db.settings);
      semJanelas((feito) => {
        app.notifAbrir('mov:T1@' + (agora - 1000)); app.notifLido(); app.notifLerAviso('e1');
        assert.deepEqual(feito, ['txView T1'], 'abre, e mais nada');
      });
      assert.equal(JSON.stringify(app.db.settings), antes);
      assert.equal(app.notifConta(), 1);
      assert.ok(!String(texto().pe).includes('Marcar tudo'));
      app.db.settings.notifLidoAte = null;
      assert.equal(app.notifNovas().length, 0); assert.equal(app.db.settings.notifLidoAte, null, 'nem a primeira marca');
    } finally { delete app.window.CW_LEITURA; }
  });

  test('uma app com um servidor de antes não rebenta', () => {
    monta(); delete app.CW.state.notificacoes;
    assert.equal(app.notifConta(), 0);
    assert.ok(texto().corpo.includes('Tudo em dia'));
  });
});
