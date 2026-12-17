// A pessoa autoriza a equipa a ver a sua conta por 24 horas ou por 7 dias
// (KAN-528), vê até quando vale e remove-a quando quiser; cada vez que alguém
// da equipa entra fica uma vista, com o nome de quem viu, na lista que ela vê.
// As rotas são as de rotas/autorizacao.js, e as regras (e o que a vista só de
// leitura do KAN-527 usa) as de lib/autorizacao-equipa.js. Apagar a conta
// leva a autorização e as vistas.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import {
  autorizacaoAtiva, autorizar, abrirVista, fecharVista, vistaEmCurso, vistasDe, podarAutorizacoes, PRAZOS, GUARDA_MS,
} from '../worker/src/lib/autorizacao-equipa.js';

const CAMINHO = '/api/conta/autorizacao-equipa';
const HORA = 3600 * 1000;

/* As linhas de uma tabela que são de uma conta.
   Recebe: env; tabela; uid.
   Devolve: promessa das linhas. */
const linhas = async (env, tabela, uid) =>
  (await env.DB.prepare('SELECT * FROM ' + tabela + ' WHERE user_id = ?').bind(uid).all()).results;

/* Uma vista aberta pela lib, como o KAN-527 a vai abrir.
   Recebe: env; uid — a conta vista; extra (opcional) — o que muda.
   Devolve: promessa do id da vista (ou null). */
async function vista(env, uid, extra) {
  const a = await autorizacaoAtiva(env, uid);
  return abrirVista(env, Object.assign({
    userId: uid, autorizacaoId: a && a.id, quem: '99887766', nome: 'Ana', papel: 'suporte', motivo: 'MOTIVO INTERNO: ver o pedido',
  }, extra || {}));
}

describe('autorizar, ver até quando vale e remover (KAN-528)', () => {
  test('sem autorização: nada em vigor e nenhuma vista', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const r = await resp(pedir(env, A, CAMINHO));
    assert.equal(r.status, 200);
    assert.deepEqual(r.autorizacao, null);
    assert.deepEqual(r.vistas, []);
    assert.equal(await autorizacaoAtiva(env, A.id), null);
  });

  for (const [prazo, ms] of [['24h', 24 * HORA], ['7d', 7 * 24 * HORA]]) {
    test('autorizar por ' + prazo + ' vale exatamente esse tempo a contar de agora', async () => {
      const env = ambiente();
      const A = await conta(env, 'Ana');
      const antes = Date.now();
      const r = await resp(pedir(env, A, CAMINHO, 'POST', { prazo }));
      const depois = Date.now();
      assert.equal(r.status, 201);
      assert.ok(r.autorizacao, 'a resposta traz a autorização em vigor');
      assert.equal(r.autorizacao.expiraAt - r.autorizacao.criadaAt, ms);
      assert.ok(r.autorizacao.criadaAt >= antes && r.autorizacao.criadaAt <= depois);
      const lida = await resp(pedir(env, A, CAMINHO));
      assert.deepEqual(lida.autorizacao, r.autorizacao, 'o GET diz o mesmo prazo');
      assert.equal(PRAZOS[prazo], ms);
    });
  }

  test('um prazo que não é 24h nem 7d é recusado e não autoriza nada', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    for (const prazo of ['30d', '', undefined, 24, '__proto__', 'constructor']) {
      const r = await resp(pedir(env, A, CAMINHO, 'POST', { prazo }));
      assert.equal(r.status, 400, 'prazo ' + String(prazo));
    }
    assert.equal((await linhas(env, 'autorizacoes_equipa', A.id)).length, 0);
  });

  test('remover fecha-a logo: o GET diz que não há, e autorizacaoAtiva dá null', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await resp(pedir(env, A, CAMINHO, 'POST', { prazo: '7d' }));
    const r = await resp(pedir(env, A, CAMINHO, 'DELETE'));
    assert.equal(r.status, 200);
    assert.equal(r.autorizacao, null);
    assert.equal(await autorizacaoAtiva(env, A.id), null);
    const [linha] = await linhas(env, 'autorizacoes_equipa', A.id);
    assert.ok(linha.removida_at, 'fica o registo de quando foi removida');
    // remover sem nada em vigor não falha
    assert.equal((await resp(pedir(env, A, CAMINHO, 'DELETE'))).status, 200);
  });

  test('autorizar de novo substitui a anterior: uma só em vigor, com o prazo a contar do novo gesto', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const t0 = Date.UTC(2026, 11, 12, 10, 40);
    const a1 = await autorizar(env, A.id, '7d', t0);
    const a2 = await autorizar(env, A.id, '24h', t0 + 2 * HORA);
    assert.notEqual(a1.id, a2.id);
    const ativa = await autorizacaoAtiva(env, A.id, t0 + 3 * HORA);
    assert.equal(ativa.id, a2.id);
    assert.equal(ativa.expiraAt, t0 + 26 * HORA, 'não soma os 7 dias aos 24 horas');
    // passadas as 24 horas da nova, já não há nada, embora a primeira fosse de 7 dias
    assert.equal(await autorizacaoAtiva(env, A.id, t0 + 27 * HORA), null);
    const rs = await linhas(env, 'autorizacoes_equipa', A.id);
    assert.equal(rs.length, 2, 'as duas ficam registadas');
    assert.equal(rs.find((x) => x.id === a1.id).removida_at, t0 + 2 * HORA);
  });

  test('a autorização expirada já não conta', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const t0 = Date.UTC(2026, 11, 12, 10, 40);
    const a = await autorizar(env, A.id, '24h', t0);
    assert.equal((await autorizacaoAtiva(env, A.id, t0 + 24 * HORA - 1)).id, a.id);
    assert.equal(await autorizacaoAtiva(env, A.id, t0 + 24 * HORA), null);
    // e o GET também não a mostra (a base diz que expirou ontem)
    await env.DB.prepare('UPDATE autorizacoes_equipa SET created_at = ?, expira_at = ? WHERE id = ?')
      .bind(Date.now() - 25 * HORA, Date.now() - HORA, a.id).run();
    assert.equal((await resp(pedir(env, A, CAMINHO))).autorizacao, null);
  });

  test('outra conta não lê nem remove: B vê a sua, e o DELETE de B deixa a de A em vigor', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const B = await conta(env, 'Bruno');
    await resp(pedir(env, A, CAMINHO, 'POST', { prazo: '7d' }));
    await vista(env, A.id);
    const lidaB = await resp(pedir(env, B, CAMINHO));
    assert.equal(lidaB.autorizacao, null);
    assert.deepEqual(lidaB.vistas, []);
    assert.equal((await resp(pedir(env, B, CAMINHO, 'DELETE'))).status, 200);
    assert.ok(await autorizacaoAtiva(env, A.id), 'a de A continua');
    // um id de A no caminho ou no corpo não muda nada: a rota só lê a sessão
    assert.equal((await resp(pedir(env, B, CAMINHO + '/' + A.id, 'DELETE'))).status, 404);
    await resp(pedir(env, B, CAMINHO, 'DELETE', { userId: A.id }));
    assert.ok(await autorizacaoAtiva(env, A.id));
    // sem sessão, nada
    assert.equal((await resp(pedir(env, null, CAMINHO))).status, 401);
  });
});

describe('as vistas da equipa (o contrato do KAN-527)', () => {
  test('a lista mostra quem viu e quando, da mais recente para trás, sem o motivo nem o id de quem viu', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await resp(pedir(env, A, CAMINHO, 'POST', { prazo: '24h' }));
    const t = Date.now();
    const v1 = await vista(env, A.id, { nome: 'Rita', agora: t - 2 * HORA + 1 });
    assert.equal(v1, null, 'antes de a autorização existir não abre');
    const v2 = await vista(env, A.id, { nome: 'Rita', agora: t + 1000 });
    const v3 = await vista(env, A.id, { nome: 'Ana', agora: t + 2000 });
    assert.ok(v2 && v3);
    assert.equal(await fecharVista(env, v2, t + 1500), true);
    assert.equal(await fecharVista(env, v2, t + 9000), false, 'uma fechada fica com a hora que tinha');
    const r = await resp(pedir(env, A, CAMINHO));
    assert.deepEqual(r.vistas.map((v) => v.nome), ['Ana', 'Rita']);
    assert.deepEqual(Object.keys(r.vistas[0]).sort(), ['fimAt', 'inicioAt', 'nome']);
    assert.equal(r.vistas[1].fimAt, t + 1500);
    assert.doesNotMatch(JSON.stringify(r), /MOTIVO INTERNO|99887766|suporte/);
    // a equipa (KAN-527) pode pedir o motivo à lib
    const comMotivo = await vistasDe(env, A.id, { comMotivo: true });
    assert.equal(comMotivo[0].motivo, 'MOTIVO INTERNO: ver o pedido');
    assert.equal(comMotivo[0].quem, '99887766');
  });

  test('sem a autorização em vigor dessa conta não abre: outra conta, removida ou expirada', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const B = await conta(env, 'Bruno');
    const t0 = Date.UTC(2026, 11, 12, 10, 40);
    const aA = await autorizar(env, A.id, '24h', t0);
    await autorizar(env, B.id, '24h', t0);
    const base = { quem: '1', nome: 'Ana', papel: 'suporte', motivo: '' };
    assert.equal(await abrirVista(env, Object.assign({ userId: B.id, autorizacaoId: aA.id, agora: t0 + 1 }, base)), null,
      'a autorização de A não abre a conta de B');
    assert.equal(await abrirVista(env, Object.assign({ userId: A.id, autorizacaoId: aA.id, agora: t0 + 24 * HORA }, base)), null,
      'expirada');
    assert.ok(await abrirVista(env, Object.assign({ userId: A.id, autorizacaoId: aA.id, agora: t0 + 1 }, base)));
    await env.DB.prepare('UPDATE autorizacoes_equipa SET removida_at = ? WHERE id = ?').bind(t0 + 2, aA.id).run();
    assert.equal(await abrirVista(env, Object.assign({ userId: A.id, autorizacaoId: aA.id, agora: t0 + 3 }, base)), null,
      'removida');
  });

  test('remover a autorização fecha as vistas abertas: vistaEmCurso dá null logo', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await resp(pedir(env, A, CAMINHO, 'POST', { prazo: '7d' }));
    const v = await vista(env, A.id);
    const emCurso = await vistaEmCurso(env, v);
    assert.equal(emCurso.userId, A.id);
    await resp(pedir(env, A, CAMINHO, 'DELETE'));
    assert.equal(await vistaEmCurso(env, v), null);
    const [linha] = await linhas(env, 'vistas_equipa', A.id);
    assert.ok(linha.fim_at, 'a vista ficou com a hora do fim');
  });

  test('autorizar de novo também acaba a vista que abriu com a anterior', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const t0 = Date.UTC(2026, 11, 12, 10, 40);
    const a1 = await autorizar(env, A.id, '7d', t0);
    const v = await abrirVista(env, { userId: A.id, autorizacaoId: a1.id, quem: '1', nome: 'Ana', papel: 'suporte', motivo: '', agora: t0 + 1 });
    assert.ok(await vistaEmCurso(env, v, t0 + 2));
    await autorizar(env, A.id, '24h', t0 + 3);
    assert.equal(await vistaEmCurso(env, v, t0 + 4), null);
  });
});

describe('o que sai e quando', () => {
  test('apagar a conta leva a autorização e as vistas', async () => {
    const env = ambiente();
    const PASSE = 'Uma-Passe-2026!';
    const A = await conta(env, 'Ana', { pass: PASSE });
    const B = await conta(env, 'Bruno');
    await resp(pedir(env, A, CAMINHO, 'POST', { prazo: '7d' }));
    await resp(pedir(env, B, CAMINHO, 'POST', { prazo: '7d' }));
    await vista(env, A.id);
    await vista(env, B.id);
    const r = await resp(pedir(env, A, '/api/me', 'DELETE', { confirm: 'APAGAR', password: PASSE }));
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.equal((await linhas(env, 'autorizacoes_equipa', A.id)).length, 0);
    assert.equal((await linhas(env, 'vistas_equipa', A.id)).length, 0);
    assert.equal((await linhas(env, 'autorizacoes_equipa', B.id)).length, 1, 'as de B ficam');
    assert.equal((await linhas(env, 'vistas_equipa', B.id)).length, 1);
  });

  test('a poda leva as autorizações acabadas há mais de um ano e as vistas delas, e deixa as outras', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const t0 = Date.UTC(2025, 0, 1, 10, 0);
    const velha = await autorizar(env, A.id, '24h', t0);
    await abrirVista(env, { userId: A.id, autorizacaoId: velha.id, quem: '1', nome: 'Ana', papel: 'suporte', motivo: '', agora: t0 + 1 });
    const recente = await autorizar(env, A.id, '7d', t0 + GUARDA_MS);
    const agora = t0 + 24 * HORA + GUARDA_MS + 1;
    const vistaRecente = await abrirVista(env, { userId: A.id, autorizacaoId: recente.id, quem: '1', nome: 'Ana', papel: 'suporte', motivo: '', agora: t0 + GUARDA_MS + 1 });
    const [vv] = (await env.DB.prepare('SELECT id FROM vistas_equipa WHERE autorizacao_id = ?').bind(velha.id).all()).results;
    const auditar = (acao, detalhe) => env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, '1', 'Ana', 'suporte', ?, ?, ?)").bind(t0 + 2, acao, A.id, detalhe).run();
    await auditar('conta.ver', 'vista ' + vv.id + ' · sem pedido');
    await auditar('conta.ver.sair', 'saiu · vista ' + vv.id + ' · fim 2026-01-01T00:00:00.000Z');
    await auditar('conta.ver', 'vista ' + vistaRecente + ' · sem pedido');
    await auditar('conta.plano', 'outra coisa · vista ' + vv.id);
    const p = await podarAutorizacoes(env, agora);
    assert.deepEqual(p, { ok: true, autorizacoes: 1 });
    /* a lista de quem viu fica um ano e depois apaga-se (a Política, ponto 7):
       saem as linhas da vista podada; a da vista que fica e as outras ações ficam */
    const audit = (await env.DB.prepare('SELECT acao, detalhe FROM audit_log WHERE alvo = ? ORDER BY id').bind(A.id).all()).results;
    assert.deepEqual(audit.map((l) => l.acao + ' ' + l.detalhe), ['conta.ver vista ' + vistaRecente + ' · sem pedido', 'conta.plano outra coisa · vista ' + vv.id]);
    const rs = await linhas(env, 'autorizacoes_equipa', A.id);
    assert.deepEqual(rs.map((x) => x.id), [recente.id]);
    assert.deepEqual((await linhas(env, 'vistas_equipa', A.id)).map((x) => x.id), [vistaRecente]);
  });
});
