// O servidor exige os Termos em vigor aceites (KAN-338): antes, só o ecrã da
// app os pedia, e quem chamasse a API sem a app usava o serviço sem os ter
// aceitado. Uma conta com uma versão antiga (ou nenhuma, como a de quem
// entrou com o Google) não consegue sincronizar nem mudar nada; consegue ler
// e guardar a cópia dos dados, aceitar os Termos, recusá-los e apagar a
// conta, pedir ajuda, proteger a conta e retirar os consentimentos. Depois de
// aceitar, tudo volta a passar. E a versão subiu dos dois lados.
// Contra o SQL a sério (testes/lib/bd.js).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, casa, estado } from './lib/api.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import '../web/legal.js';

const op = (id) => ({ op: 'put', scope: 'record', houseId: 'H1', kind: 'tx', id,
  data: { id, kind: 'expense', label: 'Obras', amount: 100, date: '2026-03-01', propertyId: 'H1' } });

/* Uma conta com uma casa e com os Termos de uma versão antiga.
   Recebe: env; versao (opcional) — a versão aceite ('2026-11-28'; null para
   nenhuma, como a de quem criou a conta com o Google).
   Devolve: a conta, com a sessão. */
async function comTermosVelhos(env, versao) {
  const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
  await casa(env, A, 'H1');
  await env.DB.prepare('UPDATE users SET terms_version = ? WHERE id = ?').bind(versao === undefined ? '2026-11-28' : versao, A.id).run();
  return A;
}

// Recebe: r — {status, erro}. Devolve: se é o 403 dos termos.
const travado = (r) => r.status === 403 && r.erro === 'termos_por_aceitar';

describe('o servidor exige os Termos aceites (KAN-338)', () => {
  test('sem os Termos novos: sincronizar dá 403 «termos_por_aceitar» e não grava', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    const r = await resp(pedir(env, A, '/api/sync', 'POST', { ops: [op('T1')] }));
    assert.ok(travado(r), JSON.stringify(r));
    assert.equal(r.termsCurrent, TERMS_VERSION);
    assert.match(r.error, /Os Termos e Condições mudaram\. Aceita-os para continuar, ou guarda uma cópia dos teus dados e apaga a conta\./);
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM records WHERE id = 'T1'").first()).n, 0);
    assert.ok(travado(await resp(pedir(env, A, '/api/connections', 'POST', { peerId: 'X' }))), 'nem as outras escritas');
  });

  test('mas lê: o /api/me diz que faltam os Termos, e o estado vem inteiro, para a cópia', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    const me = await resp(pedir(env, A, '/api/me'));
    assert.equal(me.status, 200);
    assert.deepEqual([me.terms, me.termsCurrent], ['2026-11-28', TERMS_VERSION]);
    const st = await estado(env, A);
    assert.equal(st.status, 200);
    assert.ok(JSON.stringify(st).includes('"H1"'), 'a casa vem no estado');
  });

  test('aceitar destrava: depois, sincronizar grava', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    assert.equal((await resp(pedir(env, A, '/api/me/terms', 'POST', { accept: true }))).status, 200);
    const r = await resp(pedir(env, A, '/api/sync', 'POST', { ops: [op('T2')] }));
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM records WHERE id = 'T2'").first()).n, 1);
  });

  test('sem versão nenhuma (a conta que entrou com o Google) também fica travada até aceitar', async () => {
    const env = ambiente();
    const G = await comTermosVelhos(env, null);
    assert.ok(travado(await resp(pedir(env, G, '/api/sync', 'POST', { ops: [op('T3')] }))));
  });

  test('o essencial passa sem os Termos: apagar a conta, pedir ajuda, proteger a conta, retirar consentimentos', async () => {
    const env = ambiente();
    const A = await comTermosVelhos(env);
    const passam = [
      ['POST', '/api/tickets', { kind: 'problema', subject: 'Os termos', body: 'Não percebo uma coisa' }],
      ['DELETE', '/api/me/sessions', undefined],
      ['POST', '/api/rasto/escolha', { escolha: 'recusar' }],
      ['DELETE', '/api/push/aparelho', { token: 'x' }],
      ['DELETE', '/api/me/foto', undefined],
      ['DELETE', '/api/conta/autorizacao-equipa/P1', undefined],
      ['POST', '/api/me/terms', { accept: false, confirm: 'APAGAR' }],
    ];
    for (const [m, p, b] of passam) {
      const r = await resp(pedir(env, A, p, m, b));
      assert.ok(!travado(r), m + ' ' + p + ' passa (deu ' + r.status + ')');
    }
    // apagar a conta, numa conta à parte (a recusa de cima já apagou a primeira)
    const env2 = ambiente();
    const C = await comTermosVelhos(env2);
    const apagar = await resp(pedir(env2, C, '/api/me', 'DELETE', { confirm: 'APAGAR', password: 'Certa#2026' }));
    assert.ok(!travado(apagar), 'apagar a conta passa (deu ' + apagar.status + ')');
  });

  test('a versão subiu nos dois lados, e o ecrã dos termos diz o que muda', () => {
    assert.equal(globalThis.LEGAL.version, TERMS_VERSION);
    assert.equal(globalThis.LEGAL.mudancas.at(-1).versao, TERMS_VERSION);
    assert.ok(globalThis.LEGAL.muda.length >= 3);
  });
});
