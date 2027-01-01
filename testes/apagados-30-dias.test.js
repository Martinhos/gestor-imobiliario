// O conteúdo do que se apagou na app sai da base ao fim de 30 dias
// (worker/src/lib/esvaziar-apagados.js, KAN-595), e nada vivo perde o dele.
// Contra o SQL a sério, com linhas vivas e apagadas misturadas.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';
import '../web/legal.js';
import { ambiente, conta, pedir, resp, estado } from './lib/api.js';
import { CRON_DIARIO } from '../worker/src/lib/auditoria.js';
import { esvaziarApagados, DIAS_DO_APAGADO, POR_VOLTA, VOLTAS } from '../worker/src/lib/esvaziar-apagados.js';

const DIA = 86400000, AGORA = Date.UTC(2027, 1, 10, 3);
const HA = (dias) => AGORA - dias * DIA;

/* Uma linha em cada uma das cinco tabelas, com conteúdo que se reconhece.
   Recebe: env; A — a conta; nome — o que as distingue; apagada — 0 ou 1; quando — o updated_at (ms).
   Devolve: promessa de nada. */
async function poe(env, A, nome, apagada, quando) {
  const d = JSON.stringify({ name: 'Conteúdo ' + nome });
  const corre = (sql, ...v) => env.DB.prepare(sql).bind(...v).run();
  await corre('INSERT INTO houses (id, owner_id, data, updated_at, deleted) VALUES (?, ?, ?, ?, ?)', 'h-' + nome, A.id, d, quando, apagada);
  await corre("INSERT INTO records (house_id, kind, id, data, updated_at, deleted, author, created_by) VALUES ('h-viva', 'tx', ?, ?, ?, ?, ?, ?)", 'r-' + nome, d, quando, apagada, A.id, A.id);
  await corre("INSERT INTO user_records (user_id, kind, id, data, updated_at, deleted) VALUES (?, 'tenant', ?, ?, ?, ?)", A.id, 'u-' + nome, d, quando, apagada);
  await corre('INSERT INTO roles (id, owner_id, name, perms, created_at, updated_at, deleted) VALUES (?, ?, ?, ?, 1, ?, ?)', 'c-' + nome, A.id, 'Conteúdo ' + nome, '["tx.view"]', quando, apagada);
  await corre('INSERT INTO shared_groups (id, owner_id, name, created_at, updated_at, deleted) VALUES (?, ?, ?, 1, ?, ?)', 'g-' + nome, A.id, 'Conteúdo ' + nome, quando, apagada);
}
const COM_APAGADOS = ['houses', 'records', 'user_records', 'roles', 'shared_groups'];
// todas as linhas das cinco tabelas, por tabela e id
const tudo = (env) => Object.fromEntries(COM_APAGADOS.flatMap((t) => env.DB._db.prepare('SELECT * FROM ' + t).all().map((l) => [t + ':' + l.id, { ...l }])));
const escritas = (env) => env.DB._db.prepare('SELECT total_changes() AS n').get().n;
const op = (quem, env, ops) => resp(pedir(env, quem, '/api/sync', 'POST', { ops }));

describe('KAN-595: o que se apagou sai ao fim de 30 dias', () => {
  test('31 dias sai, 29 fica, e nada vivo muda, por mais antigo que seja; o id, a marca e a data continuam', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await poe(env, A, 'viva', 0, HA(400));
    await poe(env, A, 'viva2', 0, HA(31));
    await poe(env, A, 'ha29', 1, HA(29));
    await poe(env, A, 'ha31', 1, HA(31));
    await poe(env, A, 'ha400', 1, HA(400));
    const antes = tudo(env);
    assert.deepEqual(await esvaziarApagados(env, AGORA), { ok: true, esvaziados: 10, falta: false });
    const depois = tudo(env);
    assert.equal(Object.keys(depois).length, 25, 'nenhuma linha desaparece');
    for (const k of Object.keys(antes)) {
      if (!/ha31|ha400/.test(k)) { assert.deepEqual(depois[k], antes[k], k); continue; }
      const vazio = k.startsWith('roles') ? { name: '', perms: '[]' } : k.startsWith('shared') ? { name: '' } : { data: '{}' };
      assert.deepEqual(depois[k], Object.assign({}, antes[k], vazio), k);
      assert.doesNotMatch(JSON.stringify(depois[k]), /Conteúdo/);
    }
  });

  test('o limite é ao milissegundo: aos 30 dias certos ainda fica', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await poe(env, A, 'certo', 1, HA(DIAS_DO_APAGADO));
    assert.equal(DIAS_DO_APAGADO, 30);
    assert.equal((await esvaziarApagados(env, AGORA)).esvaziados, 0);
    assert.equal((await esvaziarApagados(env, AGORA + 1)).esvaziados, 5);
  });

  test('a segunda passagem não escreve nada', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await poe(env, A, 'ha31', 1, HA(31));
    await esvaziarApagados(env, AGORA);
    const n = escritas(env);
    assert.deepEqual(await esvaziarApagados(env, AGORA + DIA), { ok: true, esvaziados: 0, falta: false });
    assert.equal(escritas(env), n);
  });

  test('o que se repôs a meio fica com o conteúdo, mesmo que a limpeza passe entre ler e gravar', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await poe(env, A, 'viva', 0, HA(1));
    await poe(env, A, 'ha31', 1, HA(31));
    const lote = env.DB.batch;
    let passou = 0;
    env.DB.batch = async (s) => { if (!passou++) { env.DB.batch = lote; await esvaziarApagados(env, AGORA); } return lote.call(env.DB, s); };
    const r = await op(A, env, [
      { op: 'put', scope: 'record', houseId: 'h-viva', kind: 'tx', id: 'r-ha31', data: { id: 'r-ha31', label: 'De volta' } },
      { op: 'put', scope: 'user', kind: 'tenant', id: 'u-ha31', data: { id: 'u-ha31', name: 'De volta' } },
      { op: 'put', scope: 'house', houseId: 'h-ha31', data: { id: 'h-ha31', name: 'De volta' } },
    ]);
    assert.deepEqual(r.results.map((x) => x.ok), [true, true, true]);
    assert.ok(passou, 'a limpeza correu a meio');
    env.DB.batch = lote;
    await esvaziarApagados(env, AGORA + 60 * DIA);
    const t = tudo(env);
    for (const k of ['records:r-ha31', 'user_records:u-ha31', 'houses:h-ha31']) {
      assert.equal(t[k].deleted, 0, k);
      assert.match(t[k].data, /De volta/, k);
    }
  });

  test('um telemóvel que volta à rede não faz renascer nada, nem volta a contar os 30 dias', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await poe(env, A, 'viva', 0, HA(1));
    await poe(env, A, 'ha31', 1, HA(31));
    await poe(env, A, 'ha29', 1, HA(29));
    await esvaziarApagados(env, AGORA);
    const antes = tudo(env);
    // ainda tinha por enviar o apagar de tudo
    const r = await op(A, env, ['ha31', 'ha29'].flatMap((n) => [
      { op: 'del', scope: 'record', houseId: 'h-viva', kind: 'tx', id: 'r-' + n },
      { op: 'del', scope: 'user', kind: 'tenant', id: 'u-' + n },
      { op: 'del', scope: 'house', houseId: 'h-' + n },
    ]));
    assert.ok(r.results.every((x) => x.ok), JSON.stringify(r.results));
    assert.deepEqual(tudo(env), antes, 'as datas em que se apagaram ficam');
    const s = JSON.stringify(await estado(env, A));
    assert.match(s, /h-viva/);
    assert.doesNotMatch(s, /ha31|ha29/);
  });

  test('apagar a casa não dá mais 30 dias ao que nela já estava apagado', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await poe(env, A, 'viva', 0, HA(1));
    await poe(env, A, 'ha29', 1, HA(29));
    await op(A, env, [{ op: 'del', scope: 'house', houseId: 'h-viva' }]);
    const t = tudo(env);
    assert.equal(t['records:r-ha29'].updated_at, HA(29));
    assert.deepEqual([t['records:r-viva'].deleted, t['houses:h-viva'].deleted], [1, 1]);
    assert.notEqual(t['records:r-viva'].updated_at, HA(1));
  });

  test('há um teto por dia: três lotes, cada um conta como uma consulta, e o resto fica para amanhã', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), total = POR_VOLTA * VOLTAS + 5;
    env.DB._db.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${total})
      INSERT INTO records (house_id, kind, id, data, updated_at, deleted) SELECT 'h', 'tx', 'r' || i, '{"a":1}', ${HA(31)}, 1 FROM n`);
    await poe(env, A, 'ha31', 1, HA(31));
    const lote = env.DB.batch, tamanhos = [];
    env.DB.batch = (s) => { tamanhos.push(s.length); return lote.call(env.DB, s); };
    assert.deepEqual(await esvaziarApagados(env, AGORA), { ok: true, esvaziados: POR_VOLTA * VOLTAS + 4, falta: true });
    assert.deepEqual(tamanhos, [5, 1, 1], 'só volta à tabela que encheu');
    assert.deepEqual(await esvaziarApagados(env, AGORA + DIA), { ok: true, esvaziados: 6, falta: false });
  });

  test('uma base que falha não rebenta o cron', async (t) => {
    t.mock.method(console, 'error', () => {});
    const env = ambiente();
    env.DB.batch = async () => { throw new Error('D1_ERROR'); };
    assert.deepEqual(await esvaziarApagados(env, AGORA), { ok: false, esvaziados: 0, falta: true });
  });

  test('corre no cron de cada dia e deixa no op_log quantas linhas ficaram sem conteúdo', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), fundo = [];
    await poe(env, A, 'ha31', 1, HA(31));
    await worker.scheduled({ cron: CRON_DIARIO, scheduledTime: AGORA }, env, { waitUntil(p) { fundo.push(p); } });
    await Promise.all(fundo);
    const l = await env.DB.prepare("SELECT ok, detalhe FROM op_log WHERE op = 'apagados'").first();
    assert.deepEqual({ ...l }, { ok: 1, detalhe: '5 linhas apagadas há mais de 30 dias ficaram sem conteúdo' });
    assert.equal(tudo(env)['houses:h-ha31'].data, '{}');
  });

  test('a Política diz os 30 dias e as cópias de segurança, no ponto 7 e no que muda para todos', () => {
    const L = globalThis.LEGAL, P = L.privacidade;
    const sete = P.slice(P.indexOf('7. Durante quanto tempo'), P.indexOf('8. Os teus direitos'));
    assert.match(sete, /<li>O que apagas na aplicação, [^<]*deixa logo de se ver\. O conteúdo sai da base de dados ao fim de <b>30 dias<\/b>, e as cópias de segurança podem guardá-lo até 12 meses\.<\/li>/);
    const l = L.mudaDesde('2027-01-01'), i = l.findIndex((x) => x.startsWith('O que apagas na app'));
    assert.ok(i >= 0 && i < l.findIndex((x) => x.startsWith('Estas mudanças já valem para todos')));
    assert.doesNotMatch(L.versoes['2027-01-01'].privacidade, /O que apagas na aplicação/);
  });
});
