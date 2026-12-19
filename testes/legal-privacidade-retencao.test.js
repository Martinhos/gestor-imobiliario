// O que a Política de Privacidade promete sobre a conservação (ponto 7) é o
// que o código apaga. Os tickets de segurança de um limite atingido (com o IP
// ou a conta por extenso) apagam-se 90 dias depois da última tentativa, com
// as mensagens e as contas ligadas, e a vigia de hora a hora é quem o faz
// (KAN-438); os mais novos ficam, e um limite que volte abre um novo.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta } from './lib/api.js';
import { rateLimit, limparLimites, podarSeguranca, DIAS_DA_SEGURANCA } from '../worker/src/lib/limites.js';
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

  test('a Política diz o prazo, e não o «período curto»', () => {
    assert.match(L.privacidade, /registos de segurança, como o endereço IP[^.]*apagam-se <b>90 dias<\/b> depois da última tentativa/);
    assert.doesNotMatch(L.privacidade, /período curto, proporcional/);
    assert.equal(DIAS_DA_SEGURANCA, 90);
  });
});
