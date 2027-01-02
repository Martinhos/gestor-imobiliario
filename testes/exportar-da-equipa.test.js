// O que o suporte faz sem SQL (KAN-523): reenviar a confirmação do email, e
// enviar a cópia dos dados a quem a pediu. A cópia do servidor
// (lib/copia-dos-dados.js) compara-se com a que a pessoa tira na app
// (web/app/copias.js:driveSave), a partir da mesma conta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo } from './arnes.js';
import { ambiente, conta, pedir, resp, estado, auditoria, casa, registo, desligar, dadoGlobal, comproprietario, cargo, darCargo } from './lib/api.js';
import { MASTER, SUPORTE, ADMIN, DEV, chamar, corpoDe } from './lib/equipa.js';
import { copiaDaConta, podarCopias, prefixoDasCopias, DIAS_DA_COPIA, PASSOS_DA_COPIA } from '../worker/src/lib/copia-dos-dados.js';
import { rotasEstado } from '../worker/src/rotas/estado.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';

const DIA = 86400000;
const producao = (extra) => ambiente(Object.assign({ ENV_NAME: '' }, extra));
const rota = async (env, eu, id, acao, corpo) => corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));
const daPessoa = async (env, quem, id) => (await resp(pedir(env, quem, '/api/tickets'))).tickets.find((t) => t.id === id);
const copias = async (env) => (await env.DB.prepare('SELECT * FROM copias_de_dados').all()).results;
const noR2 = async (env, uid) => (await env.FILES.list({ prefix: prefixoDasCopias(uid) })).objects.length;
const MOTIVO = { motivo: 'pediu no pedido' };

/* Um pedido de uma cópia, tomado pelo admin.
   Devolve: promessa de { env, A, id }. */
async function comPedido(direito) {
  const env = producao(), A = await conta(env, 'Ana');
  const id = (await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: direito || 'copia', texto: 'x' }))).id;
  await rota(env, ADMIN, id, 'atribuir');
  return { env, A, id };
}
// o mesmo, com a cópia já enviada; copia é o que a pessoa vê dela
async function comCopia() {
  const o = await comPedido();
  assert.equal((await rota(o.env, ADMIN, o.id, 'copia', MOTIVO)).status, 200);
  return Object.assign(o, { copia: (await daPessoa(o.env, o.A, o.id)).dados.copia });
}
const descarregar = (env, quem, id) => pedir(env, quem, '/api/tickets/copias/' + id);

/* Uma conta com um pouco de tudo o que o estado traz: casas dela, uma de que é
   comproprietária e uma em que colabora, com registos de cada uma.
   Devolve: promessa de { env, A, D }. */
async function contaCheia() {
  const env = producao(), A = await conta(env, 'Ana'), B = await conta(env, 'Bia'), C = await conta(env, 'Caio'), D = await conta(env, 'Dora');
  await casa(env, A, 'h1', { id: 'h1', name: 'Rua da Prata', type: 'apt', ownerShares: { [A.id]: 100, JASAIU: 10 } });
  await casa(env, B, 'h2', { id: 'h2', name: 'Casa da Bia', ownerShares: { [A.id]: 40, [B.id]: 60 } });
  await casa(env, C, 'h3', { id: 'h3', name: 'Casa do Caio', ownerShares: { [C.id]: 100 } });
  await comproprietario(env, B, A, ['h2']);
  await darCargo(env, C, A, await cargo(env, C, 'Gestão', ['rec.view', 'tx.add'], 'gestao'), ['h3']);
  // a Dora só colabora na casa da Ana, e a Ana tem um grupo partilhado
  await darCargo(env, A, D, await cargo(env, A, 'Ajuda', ['rec.view', 'tx.add'], 'ajuda'), ['h1']);
  await resp(pedir(env, A, '/api/shared-groups/G1', 'PUT', { name: 'Prédio' }));
  await registo(env, 'h1', 'contract', 'c1', { id: 'c1', propertyId: 'h1', rent: 750, start: '2026-01-01', tenantIds: ['t1'] }, A);
  await registo(env, 'h1', 'tenant', 't1', { id: 't1', name: 'Rui', nif: '123456789' }, A);
  await registo(env, 'h1', 'tx', 'x1', { id: 'x1', propertyId: 'h1', kind: 'income', amount: 750, date: '2026-02-01', paidBy: A.id }, A);
  await registo(env, 'h2', 'tx', 'x2', { id: 'x2', propertyId: 'h2', kind: 'expense', amount: 33.33, date: '2026-03-01', paidBy: B.id }, B);
  await registo(env, 'h2', 'tenant', 't2', { id: 't2', name: 'Zé' }, B);
  await registo(env, 'h2', 'tenant', 't3', { id: 't3', name: 'Criada pela Ana' }, A);
  // a casa em que a Ana só colabora: a inquilina e a renda são do Caio
  await registo(env, 'h3', 'tenant', 't4', { id: 't4', name: 'Inquilina do Caio', nif: '222222220' }, C);
  await registo(env, 'h3', 'tx', 'x4', { id: 'x4', propertyId: 'h3', kind: 'income', amount: 900, date: '2026-02-01', paidBy: C.id }, C);
  await registo(env, 'h1', 'visit', 'v1', { id: 'v1', propertyId: 'h1', date: '2026-04-01' }, A);
  await registo(env, 'h1', 'rec', 'r1', { id: 'r1', propertyId: 'h1', kind: 'income', amount: 750, day: 1 }, A);
  await dadoGlobal(env, A, 'settings', 'settings', { theme: 'dark', tags: ['obra'] });
  await dadoGlobal(env, A, 'profile', 'profile', { name: 'Ana Dias', nif: '987654321' });
  await dadoGlobal(env, A, 'tx', 'x9', { id: 'x9', kind: 'expense', amount: 5, date: '2026-05-01' });
  await dadoGlobal(env, A, 'group', 'g1', { id: 'g1', kind: 'prop', name: 'Lisboa', ids: ['h1'] });
  await dadoGlobal(env, A, 'tenant', 't9', { id: 't9', name: 'Sem casa' });
  // a mesma ficha em duas chaves, com a da conta mais recente
  await dadoGlobal(env, A, 'tenant', 't1', { id: 't1', name: 'Rui Costa' });
  await env.DB.prepare("UPDATE user_records SET updated_at = updated_at + 5000 WHERE id = 't1'").run();
  return { env, A, D };
}

describe('KAN-523: a cópia do servidor é a da app', () => {
  test('a partir da mesma conta, as duas repõem a mesma base', async () => {
    const { env, A, D } = await contaCheia(), st = await estado(env, A), app = carregarTudo();
    app.CW.user = { id: A.id, name: A.name, email: A.email, token: 't' };
    app.applyState(st);
    let daApp = '';
    app.download = (_nome, _tipo, texto) => { daApp = texto; };
    app.exportarSoMeu(app.driveSave);   // como nas Definições: sem as casas em que só colabora
    const doServidor = await copiaDaConta(env, { id: A.id, name: A.name, email: A.email }, Date.now(), rotasEstado);
    // as duas pelo caminho da reposição, sem o cabeçalho e por ordem de id
    const repor = (texto) => {
      const d = JSON.parse(texto); delete d.copia;
      const n = JSON.parse(JSON.stringify(app.normalizarBase(d)));
      Object.keys(n).forEach((k) => { if (Array.isArray(n[k])) n[k].sort((a, b) => String(a.id).localeCompare(String(b.id))); });
      // do aparelho, e não da conta: o tema, e até onde o sino se leu, que a app carimba ao abrir pela primeira vez
      delete n.settings.theme; delete n.settings.notifLidoAte;
      return n;
    };
    const a = repor(daApp), b = repor(doServidor);
    assert.deepEqual([a.properties.length, a.transactions.length, a.tenants.length, a.owners.length >= 2], [2, 3, 4, true], 'a conta tem de facto um pouco de tudo');
    assert.deepEqual([a.groups.length, a.owners.some((o) => o.id === D.id)], [2, false], 'com um grupo partilhado, e sem quem só colabora entre os proprietários');
    assert.deepEqual(b, a);
    assert.equal(JSON.parse(doServidor).copia.servidorAte, JSON.parse(daApp).copia.servidorAte);
  });
  test('uma casa em que só se colabora não vai, nem quem lá vive', async () => {
    const { env, A } = await contaCheia(), st = await estado(env, A);
    assert.ok(st.houses.some((h) => h.id === 'h3') && st.records.some((r) => r.houseId === 'h3'), 'na app, a Ana vê a casa e o que lá está');
    const texto = await copiaDaConta(env, A, 1, rotasEstado);
    for (const dele of ['Casa do Caio', 'Inquilina do Caio', '222222220', '"x4"']) assert.ok(!texto.includes(dele), dele);
    assert.ok(texto.includes('Casa da Bia'), 'a de que é comproprietária vai');
  });
  test('leva também o que é de um serviço desligado, que a app não mostra', async () => {
    const { env, A } = await contaCheia(), antes = JSON.parse(await copiaDaConta(env, A, 1, rotasEstado));
    await desligar(env, A, 'visits');
    assert.ok(!(await estado(env, A)).records.some((r) => r.kind === 'visit'), 'o serviço está mesmo desligado');
    assert.deepEqual(JSON.parse(await copiaDaConta(env, A, 1, rotasEstado)), antes);
  });
});

describe('KAN-603: a cópia leva os pedidos de ajuda e o registo do que a pessoa fez', () => {
  /* A Ana com um pedido respondido e com uma nota interna, um erro que a app
     comunicou, ações na auditoria e passos no rasto; e o mesmo de outra conta.
     Devolve: promessa de { env, A, id, copia (o cabeçalho lido), texto (a cópia inteira) }. */
  async function comPassado() {
    const { env, A, id } = await comPedido(), B = await conta(env, 'Bia');
    const q = (sql, ...v) => env.DB.prepare(sql).bind(...v).run();
    await casa(env, A, 'h1', { id: 'h1', name: 'Rua da Prata' });
    const msg = (i, de, tipo, texto, at) => q("INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES (?, ?, ?, ?, 'DISCORD-9', 'Nome da Equipa', 'admin', ?)", i, de, tipo, texto, at);
    await msg('m1', id, 'resposta', 'Já vemos isso.', 1000); await msg('m2', id, 'nota', 'NOTA INTERNA', 2000); await msg('m3', id, 'pessoa', 'Obrigada.', 3000);
    await q("UPDATE tickets SET draft_reply = 'PROPOSTA', assignee = 'DISCORD-9', assignee_nome = 'Nome da Equipa', reply = 'Já vemos isso.' WHERE id = ?", id);
    await q("INSERT INTO pedido_capturas (id, ticket_id, msg_id, user_id, chave, tipo, tamanho, created_at) VALUES ('cap1', ?, 'm3', ?, 'CHAVE-R2', 'image/jpeg', 5, 1)", id, A.id);
    const pedido = (i, de, cat, texto) => q("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES (?, ?, 'problema', 'a', ?, 'criado', ?, 1, 1)", i, de, texto, cat);
    await pedido('err1', A.id, 'client_error', 'ERRO TECNICO'); await pedido('outro', B.id, 'user', 'PEDIDO DA BIA');
    const acao = (quem, a, alvo, detalhe) => q("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (5000, ?, 'N', 'utilizador', ?, ?, ?)", quem, a, alvo, detalhe);
    await acao(A.id, 'quotas.propor', 'h1', '{"' + B.id + '":40}'); await acao(A.id, 'ligacao.aceitar', B.id, null);
    await acao(B.id, 'grupo.criar', 'gB', 'GRUPO DA BIA'); await acao('DISCORD-9', 'conta.ver', A.id, 'MOTIVO DA EQUIPA');
    await q("INSERT INTO rasto_ids (pid, user_id, criado) VALUES ('PID-A', ?, 1), ('PID-B', ?, 1)", A.id, B.id);
    const passo = (pid, at, alvo) => q("INSERT INTO rasto_eventos (pid, sessao, at, origem, tipo, ecra, alvo) VALUES (?, 'SESSAO', ?, 'app', 'toque', 'contracts', ?)", pid, at, alvo);
    await passo('PID-A', 7000, 'Segundo'); await passo('PID-A', 6000, 'Primeiro'); await passo('PID-B', 6500, 'DA BIA');
    const texto = await copiaDaConta(env, A, 9000, rotasEstado);
    return { env, A, B, id, texto, copia: JSON.parse(texto).copia };
  }

  test('dois pedidos não trocam mensagens nem capturas, e o que está vazio não se escreve', async () => {
    const { env, A, id } = await comPassado();
    const q = (sql, ...v) => env.DB.prepare(sql).bind(...v).run();
    await q("INSERT INTO tickets (id, user_id, kind, subject, body, context, status, category, created_at, updated_at) VALUES ('p2', ?, 'problema', '', 'Outro', NULL, 'criado', 'user', 99999999999999, 99999999999999)", A.id);
    await q("INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES ('m9', 'p2', 'pessoa', 'Do segundo', '', '', '', 4000)");
    await q("INSERT INTO pedido_capturas (id, ticket_id, msg_id, user_id, chave, tipo, tamanho, created_at) VALUES ('cap2', 'p2', NULL, ?, 'K2', 'image/png', 7, 2)", A.id);
    await q("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo) VALUES (6000, ?, 'N', 'utilizador', 'pedido.criar', 'p2'), (6000, ?, 'N', 'utilizador', 'conta.nome', ?), (6000, ?, 'N', 'utilizador', 'grupo.criar', 'gA')", A.id, A.id, A.id, A.id);
    await q("INSERT INTO shared_groups (id, owner_id, name, created_at, updated_at) VALUES ('gA', ?, 'O meu grupo', 1, 1)", A.id);
    await q("INSERT INTO shared_group_members (group_id, user_id, joined_at) VALUES ('gA', ?, 1)", A.id);
    const { daConta, feitaEm } = JSON.parse(await copiaDaConta(env, A, 9000, rotasEstado)).copia;
    assert.equal(feitaEm, '1970-01-01T00:00:09.000Z');
    const [p1, p2] = [id, 'p2'].map((i) => daConta.pedidos.find((p) => p.id === i));
    assert.deepEqual(p1.mensagens.map((m) => m.texto), ['Já vemos isso.', 'Obrigada.'], 'a resposta que também está na linha do pedido não se repete');
    assert.ok(!p1.capturas && p1.mensagens[1].capturas.length === 1);
    assert.deepEqual(p2, { id: 'p2', tipo: 'problema', texto: 'Outro', estado: p2.estado, criado: p2.criado, atualizado: p2.atualizado,
      capturas: [{ id: 'cap2', tipo: 'image/png', tamanho: 7 }], mensagens: [{ de: 'pessoa', texto: 'Do segundo', quando: '1970-01-01T00:00:04.000Z' }] });
    assert.deepEqual(daConta.registo.acoes.filter((a) => a.quando.endsWith('06.000Z')).map((a) => a.sobre).sort(), ['gA', 'p2', A.id].sort());
  });

  test('os pedidos vão com a conversa e as capturas; o registo, com o que ela fez', async () => {
    const { A, id, copia } = await comPassado(), { pedidos, registo } = copia.daConta;
    assert.deepEqual(pedidos.map((p) => [p.id, p.tipo, p.texto, p.direito, p.estado]), [[id, 'dados', 'x', 'copia', 'criado']]);
    assert.deepEqual(pedidos[0].mensagens, [
      { de: 'equipa', texto: 'Já vemos isso.', quando: '1970-01-01T00:00:01.000Z' },
      { de: 'pessoa', texto: 'Obrigada.', quando: '1970-01-01T00:00:03.000Z', capturas: [{ id: 'cap1', tipo: 'image/jpeg', tamanho: 5 }] }]);
    const dela = registo.acoes.filter((a) => a.quando === '1970-01-01T00:00:05.000Z');
    assert.deepEqual(dela.sort((a, b) => b.acao.localeCompare(a.acao)), [
      { quando: '1970-01-01T00:00:05.000Z', acao: 'quotas.propor', sobre: 'h1', temPormenor: true },
      { quando: '1970-01-01T00:00:05.000Z', acao: 'ligacao.aceitar' }]);
    assert.deepEqual(registo.passos.map((p) => [p.quando, p.ecra, p.alvo]), [['1970-01-01T00:00:06.000Z', 'contracts', 'Primeiro'], ['1970-01-01T00:00:07.000Z', 'contracts', 'Segundo']]);
    assert.ok(!('passosCortados' in registo) && A.id);
  });

  test('nem notas internas, nem quem da equipa tratou, nem o que é de outras pessoas', async () => {
    const { B, texto } = await comPassado();
    for (const t of ['NOTA INTERNA', 'PROPOSTA', 'DISCORD-9', 'Nome da Equipa', 'CHAVE-R2', 'ERRO TECNICO', 'PEDIDO DA BIA', 'GRUPO DA BIA', 'MOTIVO DA EQUIPA', 'DA BIA', 'PID-', 'SESSAO', B.id]) {
      assert.ok(!texto.includes(t), t);
    }
  });

  test('um pedido de antes do fio leva a única resposta que tem', async () => {
    const env = producao(), A = await conta(env, 'Ana');
    await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, reply, created_at, updated_at) VALUES ('v', ?, 'problema', 'a', 'b', 'concluido', 'user', 'A resposta', 1000, 2000)").bind(A.id).run();
    await env.DB.prepare("INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES ('mv', 'v', 'pessoa', 'E depois?', '', '', '', 3000)").run();
    assert.deepEqual(JSON.parse(await copiaDaConta(env, A, 1, rotasEstado)).copia.daConta.pedidos[0].mensagens, [
      { de: 'equipa', texto: 'A resposta', quando: '1970-01-01T00:00:02.000Z' }, { de: 'pessoa', texto: 'E depois?', quando: '1970-01-01T00:00:03.000Z' }]);
  });

  test('com passos a mais, leva os mais recentes e di-lo', async () => {
    const env = producao(), A = await conta(env, 'Ana');
    await env.DB.prepare("INSERT INTO rasto_ids (pid, user_id, criado) VALUES ('P', ?, 1)").bind(A.id).run();
    const mete = (de, ate) => env.DB.prepare(`WITH RECURSIVE n(i) AS (SELECT ?1 UNION ALL SELECT i + 1 FROM n WHERE i < ?2)
      INSERT INTO rasto_eventos (pid, sessao, at, origem, tipo, ecra) SELECT 'P', 's', i * 1000, 'app', 'toque', 'e' FROM n`).bind(de, ate).run();
    const ler = async () => JSON.parse(await copiaDaConta(env, A, 1, rotasEstado)).copia.daConta.registo;
    await mete(1, PASSOS_DA_COPIA);
    assert.ok(!('passosCortados' in await ler()), 'no limite certo vão todos');
    await mete(PASSOS_DA_COPIA + 1, PASSOS_DA_COPIA + 5);
    const r = await ler();
    assert.deepEqual([r.passos.length, r.passos[0].quando, r.passosCortados], [PASSOS_DA_COPIA, '1970-01-01T00:00:06.000Z', true]);
  });

  test('a app repõe-a sem levar os pedidos nem o registo para a base', async () => {
    const { texto } = await comPassado(), app = carregarTudo();
    let cb = null; app.confirmModal = (_t, _h, f) => { cb = f; };
    for (const n of ['save', 'migrateInline', 'closeAllModals', 'applyTheme', 'buildNav', 'render', 'toast']) app[n] = () => {};
    app.bkLoad(texto, 'c.json'); cb();
    assert.equal(app.db.properties[0].name, 'Rua da Prata');
    assert.ok(!('copia' in app.db) && !JSON.stringify(app.db).includes('Já vemos isso'));
  });
});

describe('KAN-523: enviar a cópia', () => {
  test('fica no pedido da pessoa, que a descarrega com a sessão dela', async () => {
    const { env, A, id, copia } = await comCopia(), r = await descarregar(env, A, copia.id);
    assert.equal(r.status, 200);
    assert.deepEqual([r.headers.get('Cache-Control'), /^attachment; filename="gestor-imobiliario-\d{4}-\d\d-\d\d\.json"$/.test(r.headers.get('Content-Disposition'))], ['no-store', true]);
    assert.equal((await r.json()).owners[0].id, A.id);
    const t = await daPessoa(env, A, id);
    assert.deepEqual([t.status, /A cópia dos teus dados está pronta/.test(t.respostas[0].texto)], ['resolucao', true]);
    assert.ok(!t.respostas[0].texto.includes(copia.id));
    assert.deepEqual((await auditoria(env)).filter((a) => a.acao.startsWith('dados.copia')).map((a) => [a.acao, a.quem, a.alvo]), [['dados.copia', 'a1', A.id], ['dados.copia.feito', 'a1', A.id]]);
  });
  test('o suporte e quem programa não a enviam', async () => {
    const { env, id } = await comPedido();
    for (const eu of [SUPORTE, DEV]) assert.equal((await rota(env, eu, id, 'copia', MOTIVO)).status, 403, eu.papel);
    assert.deepEqual(await copias(env), []);
    assert.equal((await rota(env, MASTER, id, 'copia', MOTIVO)).status, 200);
  });
  test('recusa sem motivo, num pedido que não é de uma cópia, por tomar, e com a conta suspensa', async () => {
    const { env, A, id } = await comPedido();
    assert.equal((await rota(env, ADMIN, id, 'copia', { motivo: 'x' })).status, 400);
    const outro = (await resp(pedir(env, A, '/api/tickets/dados', 'POST', { direito: 'apagar' }))).id;
    assert.equal((await rota(env, ADMIN, outro, 'copia', MOTIVO)).status, 409, 'por tomar');
    await rota(env, ADMIN, outro, 'atribuir');
    assert.equal((await rota(env, ADMIN, outro, 'copia', MOTIVO)).status, 400);
    await env.DB.prepare('UPDATE users SET suspended_at = 1 WHERE id = ?').bind(A.id).run();
    assert.equal((await rota(env, ADMIN, id, 'copia', MOTIVO)).status, 409);
    assert.deepEqual(await copias(env), []);
  });
  test('a resposta à equipa e o detalhe nunca dizem onde a cópia está', async () => {
    const { env, id, copia } = await comCopia();
    const d = JSON.stringify(await corpoDe(await chamar(env, ADMIN, 'GET', '/api/equipa/pedidos/' + id)));
    assert.ok(!d.includes(copia.id) && !d.includes('copias-da-conta'));
    assert.ok(JSON.parse(d).dados.copiaAte);
    assert.ok(!JSON.stringify(await rota(env, ADMIN, id, 'copia', MOTIVO)).includes('copias-da-conta'));
  });
  test('se o ficheiro não se gravar, o pedido não anuncia nenhuma cópia', async () => {
    const { env, A, id } = await comPedido();
    env.FILES.put = async () => { throw new Error('R2 em baixo'); };
    assert.equal((await rota(env, ADMIN, id, 'copia', MOTIVO)).status, 500);
    const t = await daPessoa(env, A, id);
    assert.deepEqual([await copias(env), t.dados.copia, t.respostas.length], [[], null, 0]);
  });
  test('uma cópia nova substitui a anterior, na base e no R2', async () => {
    const { env, A, id, copia } = await comCopia();
    await rota(env, ADMIN, id, 'copia', MOTIVO);
    assert.deepEqual([(await copias(env)).length, await noR2(env, A.id)], [1, 1]);
    assert.equal((await descarregar(env, A, copia.id)).status, 404);
  });
  test('o email avisa, sem a cópia nem uma ligação para ela', async () => {
    const { cartaCopiaPronta } = await import('../worker/src/lib/correio.js');
    const c = cartaCopiaPronta({}, '1a2b3c4d-0000-4000-8000-000000000000', '08/01/2027');
    assert.ok(c.html.includes('?pedido=1a2b3c4d') && !/copias/.test(c.html + c.texto) && c.texto.includes('até 08/01/2027'));
  });
});

describe('KAN-523: quem não descarrega', () => {
  test('outra conta, ninguém sem sessão, e a vista só de leitura da equipa', async () => {
    const { env, A, copia } = await comCopia(), B = await conta(env, 'Bia');
    assert.equal((await descarregar(env, B, copia.id)).status, 404);
    assert.equal((await pedir(env, null, '/api/tickets/copias/' + copia.id)).status, 401);
    const { rotasTickets } = await import('../worker/src/rotas/tickets.js');
    const path = '/api/tickets/copias/' + copia.id;
    const r = await rotasTickets({ env, path, method: 'GET', seg: path.split('/').filter(Boolean), me: { id: A.id, leitura: { vistaId: 'v' } } });
    assert.equal(r.status, 403);
  });
  test('ninguém, passados os 7 dias, mesmo antes de a poda da noite passar', async () => {
    const { env, A, id, copia } = await comCopia(), c = (await copias(env))[0];
    // até ao fim do sétimo dia em Lisboa: a data que se escreve à pessoa vale até à meia-noite
    const dias = (c.expira_at - c.created_at) / DIA;
    assert.ok(dias >= DIAS_DA_COPIA - 1 / 24 && dias <= DIAS_DA_COPIA + 1 + 1 / 24, String(dias));
    assert.match(new Date(c.expira_at).toLocaleString('sv-SE', { timeZone: 'Europe/Lisbon' }), / 23:59:59$/);
    await env.DB.prepare('UPDATE copias_de_dados SET expira_at = ?').bind(Date.now() - 1).run();
    assert.equal((await descarregar(env, A, copia.id)).status, 404);
    assert.equal((await daPessoa(env, A, id)).dados.copia, null);
  });
  test('a poda tira as que passaram do prazo e deixa as outras', async () => {
    const { env, A } = await comCopia(), fim = (await copias(env))[0].expira_at;
    assert.deepEqual(await podarCopias(env, fim - 1), { ok: true, apagadas: 0 });
    assert.deepEqual(await podarCopias(env, fim), { ok: true, apagadas: 1 });
    assert.deepEqual([(await copias(env)).length, await noR2(env, A.id)], [0, 0]);
  });
  test('a cópia pendente sai com a conta', async () => {
    const { env, A, copia } = await comCopia();
    await purgeAccount(env, A.id);
    assert.deepEqual([(await copias(env)).length, await noR2(env, A.id)], [0, 0]);
    assert.notEqual((await descarregar(env, A, copia.id)).status, 200);
  });
  test('se a conta se apaga enquanto a cópia se guarda, não fica nenhum ficheiro', async () => {
    const { env, A, id } = await comPedido(), put = env.FILES.put.bind(env.FILES);
    env.FILES.put = async (...a) => { await purgeAccount(env, A.id); return put(...a); };
    assert.equal((await rota(env, ADMIN, id, 'copia', MOTIVO)).status, 500);
    assert.deepEqual([(await copias(env)).length, await noR2(env, A.id)], [0, 0]);
  });
});

describe('KAN-523: reenviar a confirmação do email', () => {
  const reenviar = async (env, eu, id, extra) => corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pessoas/' + id + '/acao', Object.assign({ acao: 'reenviar-confirmacao', motivo: 'não lhe chegou' }, extra)));
  const ligacoes = async (env, id) => (await env.DB.prepare('SELECT used_at FROM email_verifications WHERE user_id = ?').bind(id).all()).results;
  const porConfirmar = async () => { const env = producao(), A = await conta(env, 'Ana'); await env.DB.prepare('UPDATE users SET email_verified_at = NULL WHERE id = ?').bind(A.id).run(); return { env, A }; };

  test('o suporte e o master reenviam-na, com motivo, e fica na auditoria', async () => {
    const { env, A } = await porConfirmar();
    assert.equal((await reenviar(env, SUPORTE, A.id, { motivo: 'x' })).status, 400);
    assert.deepEqual([(await reenviar(env, SUPORTE, A.id)).status, (await reenviar(env, MASTER, A.id)).status], [200, 200]);
    assert.deepEqual((await ligacoes(env, A.id)).filter((l) => l.used_at == null).length, 1, 'só a última ligação vale');
    assert.deepEqual((await auditoria(env)).filter((a) => a.quem === 's1').map((a) => a.acao), ['conta.reenviar-confirmacao', 'conta.reenviar-confirmacao.feito']);
  });
  test('o travão é o mesmo de quando é a pessoa a pedir', async () => {
    const { env, A } = await porConfirmar();
    await resp(pedir(env, A, '/api/me/confirmar/reenviar', 'POST', {}));
    for (let i = 0; i < 2; i++) assert.equal((await reenviar(env, SUPORTE, A.id)).status, 200);
    assert.equal((await reenviar(env, SUPORTE, A.id)).status, 400);
    assert.equal((await resp(pedir(env, A, '/api/me/confirmar/reenviar', 'POST', {}))).status, 429);
  });
  test('não reenvia a quem já confirmou, e o resto das ações continua a ser só do master', async () => {
    const { env, A } = await porConfirmar();
    for (const acao of ['sessoes', 'email', 'apagar', 'suspender', 'constructor']) assert.equal((await reenviar(env, SUPORTE, A.id, { acao, valor: A.email })).status, 403, acao);
    for (const eu of [ADMIN, DEV]) assert.equal((await reenviar(env, eu, A.id)).status, 403, eu.papel);
    await env.DB.prepare('UPDATE users SET email_verified_at = 1 WHERE id = ?').bind(A.id).run();
    assert.equal((await reenviar(env, SUPORTE, A.id)).status, 400);
    assert.equal((await ligacoes(env, A.id)).length, 0);
  });
});
