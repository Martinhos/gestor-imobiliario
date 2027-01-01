// O que a Política de Privacidade promete sobre a conservação (ponto 7) é o
// que o código apaga. Os tickets de segurança de um limite atingido (com o IP
// ou a conta por extenso) apagam-se 90 dias depois da última tentativa ou da
// última vez que a equipa tratou o registo (o updated_at, que sobe com as
// duas), com as mensagens e as contas ligadas, e a vigia de hora a hora é
// quem o faz (KAN-438); os mais novos ficam, e um limite que volte abre um novo.
// Apagar a conta leva os pedidos de ajuda que a pessoa escreveu, com as
// respostas, e os tickets de segurança da conta; os erros que a app relatou
// ficam na fila, passados para a conta do sistema, e a pessoa sai da lista de
// quem os apanhou. As contas de teste do dev ficam com os pedidos (KAN-439).
// As cópias de segurança guardam uma conta apagada até ao fim do ciclo delas,
// e a Política diz quanto: os dias das diárias e os meses da mensal, os
// mesmos que a poda das cópias usa (KAN-437).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta } from './lib/api.js';
import { rateLimit, limparLimites, podarSeguranca, DIAS_DA_SEGURANCA } from '../worker/src/lib/limites.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { aPodar, DIAS, MESES, PREFIXO } from '../worker/src/salvaguarda.js';
import '../web/legal.js';

const DIA = 86400000;
const L = globalThis.LEGAL;

/* Atinge um limite de tentativas de entrada por IP (abre o ticket) e
   recua-o no tempo.
   Recebe: env; ip; dias — quantos dias para trás fica a última tentativa.
   Devolve: promessa do id do ticket. */
async function limiteHaDias(env, ip, dias) {
  for (let i = 0; i < 11; i++) await rateLimit(env, 'login:' + ip, 10, 900);
  const t = await env.DB.prepare('SELECT id FROM tickets WHERE subject LIKE ?').bind('%' + ip).first();
  await env.DB.prepare('UPDATE tickets SET created_at = created_at - ?1, updated_at = updated_at - ?1 WHERE id = ?2').bind(dias * DIA, t.id).run();
  return t.id;
}

describe('os tickets de segurança têm prazo (KAN-438)', () => {
  test('a vigia apaga os de mais de 90 dias, com o fio e as contas, e deixa os novos', async () => {
    const env = ambiente();
    const velho = await limiteHaDias(env, '203.0.113.7', DIAS_DA_SEGURANCA + 1);
    const novo = await limiteHaDias(env, '203.0.113.8', DIAS_DA_SEGURANCA - 1);
    // um limite de uma conta, com a pessoa ligada ao ticket, também velho
    const q = await conta(env, 'Ana');
    await rateLimit(env, 'w:' + q.id, 0, 900);
    const daConta = await env.DB.prepare("SELECT id, fingerprint FROM tickets WHERE subject LIKE ?").bind('%' + q.id).first();
    await env.DB.prepare('UPDATE tickets SET updated_at = updated_at - ? WHERE id = ?').bind(200 * DIA, daConta.id).run();
    await env.DB.prepare("INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES ('m1', ?, 'nota', 'IP visto', 'm', 'M', 'master', 1)").bind(velho).run();
    await limparLimites(env);
    const ids = (await env.DB.prepare("SELECT id FROM tickets WHERE category = 'seguranca'").all()).results.map((r) => r.id);
    assert.deepEqual(ids, [novo], 'só o de 89 dias fica');
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM ticket_msgs WHERE ticket_id = ?").bind(velho).first()).n, 0, 'o fio sai com ele');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM ticket_users WHERE fingerprint = ?').bind(daConta.fingerprint).first()).n, 0, 'e quem lá bateu');
  });

  test('só os de segurança: um pedido de ajuda e um erro antigos ficam', async () => {
    const env = ambiente();
    const q = await conta(env, 'Bia');
    await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES ('P1', ?1, 'problema', 'a', 'b', 'concluido', 'user', 1, 1), ('E1', ?1, 'problema', 'a', 'b', 'concluido', 'client', 1, 1)").bind(q.id).run();
    assert.equal(await podarSeguranca(env), 0);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM tickets').first()).n, 2);
  });

  test('um registo antigo em que a equipa mexeu há pouco fica: conta a última vez que foi tratado', async () => {
    const env = ambiente();
    const id = await limiteHaDias(env, '203.0.113.9', DIAS_DA_SEGURANCA + 30);
    // a equipa muda o estado hoje: o updated_at sobe, a primeira recusa fica no created_at
    await env.DB.prepare("UPDATE tickets SET status = 'resolucao', updated_at = ? WHERE id = ?").bind(Date.now(), id).run();
    assert.equal(await podarSeguranca(env), 0);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM tickets WHERE id = ?').bind(id).first()).n, 1);
  });

  test('a Política e o ecrã da aceitação dizem o prazo como o código o conta, e não o «período curto»', () => {
    const frase = '90 dias<\/b> depois da última tentativa ou da última vez que a equipa tratou o registo\\.';
    assert.match(L.privacidade, new RegExp('registos de segurança, como o endereço IP[^.]*apagam-se <b>' + frase));
    assert.match(L.muda.join(' '), /limite de tentativas[^.]*, guardamos o endereço IP ou a conta\. Esse registo apaga-se 90 dias depois da última tentativa ou da última vez que a equipa o tratou\./);
    assert.doesNotMatch(L.privacidade, /período curto, proporcional/);
    assert.equal(DIAS_DA_SEGURANCA, 90);
  });
});

/* Uma conta com um pedido de ajuda (e uma resposta no fio), um erro que ela e
   outra pessoa apanharam e um limite da conta.
   Recebe: env; extra (opcional) — colunas a mudar na conta (ex.: test_owner).
   Devolve: promessa de { q, outra }. */
async function contaComPedidos(env, extra) {
  const q = await conta(env, 'Maria');
  const outra = await conta(env, 'Rui');
  if (extra) await env.DB.prepare('UPDATE users SET test_owner = ? WHERE id = ?').bind(extra.test_owner, q.id).run();
  await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES ('P1', ?, 'problema', 'O NIF', 'O inquilino Joao Silva', 'criado', 'user', 1, 1)").bind(q.id).run();
  await env.DB.prepare("INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES ('m1', 'P1', 'resposta', 'Ola Maria', 's1', 'S', 'suporte', 1)").run();
  await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, fingerprint, created_at, updated_at) VALUES ('E1', ?, 'problema', 'TypeError', 'd', 'criado', 'client', 'client:T', 1, 1)").bind(q.id).run();
  await env.DB.prepare("INSERT INTO ticket_users (fingerprint, user_id, first_at) VALUES ('client:T', ?1, 1), ('client:T', ?2, 1)").bind(q.id, outra.id).run();
  await rateLimit(env, 'w:' + q.id, 0, 900);
  return { q, outra };
}

describe('apagar a conta leva os pedidos de ajuda (KAN-439)', () => {
  test('os pedidos, as respostas e os limites da conta saem; o erro fica, sem a conta', async () => {
    const env = ambiente();
    const { q, outra } = await contaComPedidos(env);
    await purgeAccount(env, q.id);
    const ids = (await env.DB.prepare('SELECT id, user_id, category FROM tickets ORDER BY id').all()).results;
    assert.deepEqual(ids.map((t) => [t.id, t.user_id]), [['E1', 'SISTEMA']], 'só o erro fica, na conta do sistema');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM ticket_msgs').first()).n, 0, 'as respostas saem');
    const quem = (await env.DB.prepare('SELECT user_id FROM ticket_users').all()).results.map((r) => r.user_id);
    assert.deepEqual(quem, [outra.id], 'a outra pessoa continua a contar no erro');
    // o que a Política diz da linha que fica: o nome «Conta apagada», sem o email nem a palavra-passe
    const u = await env.DB.prepare('SELECT name, email, pass_hash FROM users WHERE id = ?').bind(q.id).first();
    assert.equal(u.name, 'Conta apagada');
    assert.notEqual(u.email, q.email);
    assert.equal(u.pass_hash, '');
  });

  test('uma conta de teste do dev fica com os pedidos (o QA da equipa)', async () => {
    const env = ambiente();
    const { q } = await contaComPedidos(env, { test_owner: 'd1' });
    await purgeAccount(env, q.id);
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM tickets WHERE id = 'P1'").first()).n, 1);
  });

  test('a Política diz o que sai e o que fica', () => {
    assert.match(L.privacidade, /Ao apagares a conta, os dados são eliminados de imediato, com os pedidos de ajuda que nos escreveste e as nossas respostas/);
    // a linha da conta fica, com o id ligado a outras tabelas: é pseudonimização, não anonimização (RGPD, considerando 26)
    assert.match(L.privacidade, /a tua identidade sai da conta, que fica pseudonimizada: o nome passa a «Conta apagada» e o email e a palavra-passe são apagados/);
    assert.doesNotMatch(L.privacidade, /anonimizad/);
    assert.match(L.privacidade, /Os erros técnicos que a app nos comunicou ficam, já sem ligação à tua conta/);
  });
});

describe('as cópias de segurança têm o prazo escrito (KAN-437)', () => {
  test('a Política diz os dias das diárias e os meses da mensal, os da poda', () => {
    assert.match(L.privacidade, new RegExp('as diárias ficam <b>' + DIAS + ' dias</b> e a do dia 1 de cada mês fica <b>' + MESES + ' meses</b>'));
    assert.match(L.privacidade, new RegExp('Depois de apagares a conta, os teus dados podem por isso continuar nessas cópias até ' + MESES + ' meses'));
    assert.doesNotMatch(L.privacidade, /por mais algum tempo até serem substituídas/);
  });

  test('e não promete o que a reposição não garante: o restaurar.js não volta a apagar as contas apagadas', () => {
    const restaurar = fs.readFileSync(new URL('../scripts/restaurar.js', import.meta.url), 'utf8');
    // enquanto a reposição não correr o apagar das contas sobre o que repõe, a Política tem de o dizer
    assert.doesNotMatch(restaurar, /purgeAccount|purgarConta|lápide|lapide/);
    assert.doesNotMatch(L.privacidade, /sem serem usados/);
    assert.match(L.privacidade, /As cópias não se usam no dia a dia: servem só para repor a base de dados depois de uma falha, e uma reposição pode trazer de volta os dados das contas apagadas depois de essa cópia ser feita\./);
  });

  test('e a poda guarda mesmo isso: nenhuma cópia passa dos 12 meses', () => {
    // a 5 de dezembro, a do dia 1 de dezembro do ano anterior já tem mais de 12 meses (369 dias)
    const agora = Date.UTC(2026, 11, 5);
    const chaves = [];
    for (let d = 0; d < 800; d++) chaves.push(PREFIXO + new Date(agora - d * DIA).toISOString().slice(0, 10) + '.ndjson.gz');
    const fora = new Set(aPodar(chaves, agora));
    const ficam = chaves.filter((k) => !fora.has(k));
    const maisVelha = Date.parse(ficam[ficam.length - 1].slice(PREFIXO.length, PREFIXO.length + 10));
    const umAno = new Date(agora); umAno.setUTCMonth(umAno.getUTCMonth() - MESES);
    assert.ok(maisVelha >= umAno.getTime(), 'a mais velha é de ' + new Date(maisVelha).toISOString().slice(0, 10) + ' e não pode ser de antes de ' + umAno.toISOString().slice(0, 10) + ' (' + MESES + ' meses)');
    const diarias = ficam.filter((k) => !k.endsWith('-01.ndjson.gz')).map((k) => Date.parse(k.slice(PREFIXO.length, PREFIXO.length + 10)));
    assert.ok(diarias.every((t) => agora - t <= DIAS * DIA), 'nenhuma diária passa dos ' + DIAS + ' dias');
  });
});
