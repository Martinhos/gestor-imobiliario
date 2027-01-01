// O cartão do kanban que nasce de um pedido aceite não leva o nome, o email
// nem os contactos de quem o escreveu, e fica depois de a conta se apagar
// (worker/src/lib/kanban.js:cartaoDoPedido, KAN-594).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta } from './lib/api.js';
import { SUPORTE, chamar, corpoDe } from './lib/equipa.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { cartaoDoPedido } from '../worker/src/lib/kanban.js';
import { principal } from '../scripts/kanban.mjs';
import '../web/legal.js';

/* Um pedido em que a pessoa escreveu o nome e os contactos em todo o lado.
   Recebe: env.
   Devolve: promessa de { A (a conta), id (o pedido) }. */
async function pedido(env) {
  const A = await conta(env, 'Benedita Falcão'), id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES (?, ?, 'problema', ?, ?, 'criado', 'user', 1, 1)")
    .bind(id, A.id, 'Benedita Falcão: recibos', `Sou a BENEDITA! (benedita falcão) Queria ordenar os recibos. Falem para ${A.email}, outra@exemplo.pt ou 912 345 678.\nobrigada, benedita`).run();
  return { A, id };
}
// tudo o que o kanban guarda, num texto só
const kanban = (env) => JSON.stringify(['kanban_cartoes', 'kanban_historico', 'kanban_comentarios', 'kanban_etiquetas'].map((t) => env.DB._db.prepare('SELECT * FROM ' + t).all()));
const PROIBIDO = /Benedita|Falc|@x\.pt|@exemplo|912 345/i;

describe('KAN-594: o cartão de um pedido não diz de quem é', () => {
  test('ao aceitar no back office, o cartão, o histórico e os comentários não levam o nome, o email nem a conta', async () => {
    const env = ambiente(), { A, id } = await pedido(env);
    const rota = async (acao, corpo) => corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));
    assert.equal((await rota('atribuir')).status, 200);
    assert.equal((await rota('aceitar', { texto: 'A Benedita Falcão quer por data.' })).status, 200);
    const c = await env.DB.prepare("SELECT * FROM kanban_cartoes WHERE origem_id = ?").bind(id).first();
    assert.equal(c.titulo, '[nome]: recibos');
    assert.match(c.descricao, /^Sou a \[nome\]! \(\[nome\]\) Queria ordenar os recibos\. Falem para \[email\], \[email\] ou \[telefone ou NIF\]\.\nobrigada, \[nome\]\n\nAlterações ao pedido[^\n]*\nA \[nome\] quer por data\.\n\nPedido #/);
    assert.doesNotMatch(kanban(env), PROIBIDO);
    assert.ok(!kanban(env).includes(A.id));
    // o pedido, no back office, fica como a pessoa o escreveu
    assert.match((await env.DB.prepare('SELECT subject FROM tickets WHERE id = ?').bind(id).first()).subject, /Benedita Falcão/);
  });

  test('o sincronizar, que traz os da produção, faz o mesmo', async () => {
    const env = ambiente(), { id } = await pedido(env), db = env.DB._db;
    await env.DB.prepare('UPDATE tickets SET accepted_at = 5 WHERE id = ?').bind(id).run();
    const escritas = [];
    let tudo = '';
    const diz = (x) => { tudo += x; };
    const deps = { ler: (a, sqls) => sqls.map((s) => db.prepare(s).all()), escrever: (a, sqls) => { escritas.push(...sqls); sqls.forEach((s) => db.exec(s)); }, agora: () => 9, uuid: () => crypto.randomUUID() };
    assert.equal(principal(['sincronizar', '--local'], deps, { out: diz, err: diz }), 0, tudo);
    assert.match(tudo, /Criei 1 cartão: KAN-\d+ «\[nome\]: recibos»/);
    // nem no que se escreve na base, que vai por um ficheiro temporário
    assert.ok(escritas.length);
    assert.doesNotMatch(tudo + escritas.join('\n'), PROIBIDO);
    assert.equal(db.prepare('SELECT titulo FROM kanban_cartoes WHERE origem_id = ?').get(id).titulo, '[nome]: recibos');
    assert.doesNotMatch(kanban(env), PROIBIDO);
  });

  test('o texto do cartão é o do pedido, aparado, com ou sem alterações', () => {
    const fim = '\n\nPedido #ABCD1234.', de = (t) => cartaoDoPedido(Object.assign({ id: 'abcd1234-0000', subject: 'x' }, t)).descricao;
    assert.equal(de({ body: '  Não abre.\n', accepted_changes: null }), 'Não abre.' + fim);
    assert.equal(de({ body: null, accepted_changes: '  Só a lista.  ' }), '\n\nAlterações ao pedido (mandam mais do que o pedido):\nSó a lista.' + fim);
  });

  test('o cartão fica depois de a conta se apagar, e o pedido não', async () => {
    const env = ambiente(), { A, id } = await pedido(env);
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/atribuir', {});
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/aceitar', {});
    await purgeAccount(env, A.id);
    assert.equal(await env.DB.prepare('SELECT 1 FROM tickets WHERE id = ?').bind(id).first(), null);
    assert.ok(await env.DB.prepare('SELECT 1 FROM kanban_cartoes WHERE origem_id = ?').bind(id).first());
  });

  test('a Política di-lo ao lado da frase dos pedidos que saem com a conta, e no que muda com os 30 dias de aviso', () => {
    const L = globalThis.LEGAL, P = L.privacidade;
    const F = 'Se aceitámos um pedido teu, o texto dele fica no quadro de tarefas da equipa, sem o teu nome nem o teu email, mesmo depois de apagares a conta.';
    const linha = P.split('<li>').find((x) => x.startsWith('Ao apagares a conta, os dados são eliminados'));
    assert.match(linha, /com os pedidos de ajuda que nos escreveste/);
    assert.ok(linha.includes(F));
    const l = L.mudaDesde('2027-01-01');
    assert.ok(l.indexOf(F) > l.indexOf('As que se seguem valem para ti a partir do dia que o aviso disser.'));
    assert.ok(!L.versoes['2027-01-01'].privacidade.includes(F));
  });
});
