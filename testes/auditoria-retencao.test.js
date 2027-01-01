// O prazo do registo das ações (a audit_log): cada linha vive 2 anos, e o nome
// de quem apaga a conta sai logo das linhas que ficam. Aqui prova-se a poda
// pelas fronteiras, que o que a app decidia por uma linha antiga (quem vê o
// perfil, quem pode apagar a conta pelo «Não fui eu») continua a decidir-se
// igual depois de ela sair, e que apagar uma conta não mexe nas linhas das
// outras, mesmo com o nome igual. Contra o SQL a sério (testes/lib/bd.js).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, estado, casa, comproprietario, dadoGlobal, auditoria } from './lib/api.js';
import { podarRegisto, limparRegistoDasApagadas, CRON_DIARIO } from '../worker/src/lib/auditoria.js';
import { purgeAccount, apagarCasa } from '../worker/src/lib/acesso.js';
import { handleApi } from '../worker/src/api.js';
import worker from '../worker/src/index.js';

const DIA = 86400000;
const AGORA = Date.UTC(2029, 5, 15, 9);
const HA_2_ANOS = Date.UTC(2027, 5, 15, 9);

/* Uma linha do registo escrita direto na base.
   Recebe: env; l — { at, quem, nome, acao, alvo, detalhe, papel } (o que faltar leva um valor qualquer).
   Devolve: a promessa do id da linha. */
const linha = async (env, l) => (await env.DB.prepare(
  'INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id'
).bind(l.at ?? HA_2_ANOS, l.quem ?? 'membro:1', l.nome ?? 'Equipa', l.papel ?? 'master', l.acao, l.alvo ?? null, l.detalhe ?? null).first()).id;

// Uma linha pelo id. Recebe: env; id. Devolve: a promessa da linha, ou null.
const ler = (env, id) => env.DB.prepare('SELECT * FROM audit_log WHERE id = ?').bind(id).first();
// As linhas de house_gestos. Recebe: env. Devolve: a promessa da lista.
const gestos = async (env) => (await env.DB.prepare('SELECT * FROM house_gestos ORDER BY house_id, user_id').all()).results.map((r) => ({ ...r }));

/* O que o dono de uma casa recebe do perfil de outra pessoa.
   Recebe: env; quem — o dono; de — a outra conta.
   Devolve: promessa de true quando vai o perfil completo. */
async function vePerfil(env, quem, de) {
  const p = ((await estado(env, quem)).profiles || []).find((x) => x.userId === de.id);
  return !!(p && p.data && p.data.nif === '222222222');
}

/* A Ana com o T2 partilhado com o Rui, que tem perfil.
   Recebe: env.
   Devolve: promessa de { A, B, lig }. */
async function doisNumaCasa(env) {
  const A = await conta(env, 'Ana'), B = await conta(env, 'Rui');
  await dadoGlobal(env, B, 'profile', 'main', { name: 'Rui', nif: '222222222' });
  await casa(env, A, 'H', { name: 'T2' });
  return { A, B, lig: await comproprietario(env, A, B, ['H']) };
}

describe('KAN-542: cada linha do registo das ações vive 2 anos', () => {
  test('sai a de 2 anos e 1 dia, ficam a de 2 anos certos e a de 2 anos menos 1 dia, e a segunda passagem não faz nada', async () => {
    const env = ambiente();
    const velha = await linha(env, { at: HA_2_ANOS - DIA, acao: 'equipa.entrar' });
    const umMs = await linha(env, { at: HA_2_ANOS - 1, acao: 'equipa.entrar' });
    const certa = await linha(env, { at: HA_2_ANOS, acao: 'equipa.entrar' });
    const nova = await linha(env, { at: HA_2_ANOS + DIA, acao: 'equipa.entrar' });
    assert.deepEqual(await podarRegisto(env, AGORA), { ok: true, apagadas: 2 });
    assert.deepEqual((await auditoria(env)).map((l) => l.id), [certa, nova]);
    assert.equal(await ler(env, velha), null);
    assert.equal(await ler(env, umMs), null);
    const antes = JSON.stringify([await auditoria(env), await gestos(env)]);
    assert.deepEqual(await podarRegisto(env, AGORA), { ok: true, apagadas: 0 });
    assert.equal(JSON.stringify([await auditoria(env), await gestos(env)]), antes);
  });

  test('tira no máximo 5000 de cada vez, das mais velhas para as mais novas, e acaba no dia seguinte', async () => {
    const env = ambiente();
    await env.DB.prepare(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 5003)
      INSERT INTO audit_log (at, quem, nome, papel, acao) SELECT 10000 - i, 'x', '', 'dev', 'equipa.entrar' FROM n`).run();
    assert.deepEqual(await podarRegisto(env, AGORA), { ok: true, apagadas: 5000 });
    assert.deepEqual((await auditoria(env)).map((l) => l.at).sort(), [9997, 9998, 9999]);
    assert.deepEqual(await podarRegisto(env, AGORA), { ok: true, apagadas: 3 });
  });

  test('se guardar o que a app precisa falhar, nenhuma linha sai', async () => {
    const env = ambiente();
    await linha(env, { at: 1, acao: 'equipa.entrar' });
    await env.DB.prepare('DROP TABLE house_gestos').run();
    assert.deepEqual(await podarRegisto(env, AGORA), { ok: false, apagadas: 0 });
    assert.equal((await auditoria(env)).length, 1);
  });

  test('o cron diário poda e limpa, e o de hora a hora não', async () => {
    const env = ambiente();
    const B = await conta(env, 'Rui');
    await purgeAccount(env, B.id);
    await linha(env, { at: HA_2_ANOS - DIA, acao: 'equipa.entrar' });
    const tarde = await linha(env, { at: AGORA - DIA, acao: 'conta.apagar.feito', alvo: B.id, detalhe: 'conta apagada de vez (' + B.email + ')' });
    const correr = async (cron) => {
      const fundo = [];
      await worker.scheduled({ cron, scheduledTime: AGORA }, env, { waitUntil(p) { fundo.push(p); } });
      await Promise.all(fundo);
      return env.DB.prepare("SELECT ok, detalhe FROM op_log WHERE op = 'registo'").first();
    };
    assert.equal(await correr('0 * * * *'), null);
    assert.equal((await auditoria(env)).length, 2);
    const op = await correr(CRON_DIARIO);
    assert.deepEqual({ ...op }, { ok: 1, detalhe: '1 linhas podadas · 1 limpas de contas apagadas' });
    const ficou = await auditoria(env);
    assert.deepEqual(ficou.map((l) => [l.id, l.detalhe]), [[tarde, null]]);
  });
});

describe('KAN-542: o dia 29 de fevereiro', () => {
  test('nenhuma linha sai antes de fazer 2 anos', async () => {
    const env = ambiente();
    const nova = await linha(env, { at: Date.UTC(2026, 2, 1, 8), acao: 'x' });
    const velha = await linha(env, { at: Date.UTC(2026, 1, 28, 8), acao: 'x' });
    assert.equal((await podarRegisto(env, Date.UTC(2028, 1, 29, 9))).apagadas, 1);
    assert.ok(await ler(env, nova), 'a de 1 de março de 2026 só sai a 1 de março de 2028');
    assert.ok(!(await ler(env, velha)), 'a de 28 de fevereiro já saiu');
  });
});

describe('KAN-542: o que a app decidia por uma linha antiga fica igual depois de ela sair', () => {
  const ANTIGO = HA_2_ANOS - 10 * DIA;

  test('quem aprovou ou propôs as quotas continua a mostrar o perfil ao dono; quem não o fez, não', async () => {
    for (const acao of ['quotas.aprovar', 'quotas.propor']) {
      const env = ambiente();
      const { A, B } = await doisNumaCasa(env);
      assert.equal(await vePerfil(env, A, B), false, 'sem gesto nenhum');
      await linha(env, { at: ANTIGO, quem: B.id, nome: 'Rui', papel: 'utilizador', acao, alvo: 'H', detalhe: '{}' });
      assert.equal(await vePerfil(env, A, B), true, 'com a linha');
      assert.equal((await podarRegisto(env, AGORA)).apagadas, 1);
      assert.equal(await vePerfil(env, A, B), true, acao + ', depois de a linha sair');
      assert.deepEqual(await gestos(env), [{ house_id: 'H', user_id: B.id, quotas_em: ANTIGO, saiu_em: 0 }]);
    }
  });

  test('quem aprovou, saiu e voltou continua sem o mostrar, saiam as linhas juntas ou em passagens diferentes', async () => {
    for (const passagens of [[AGORA], [AGORA - 7 * DIA, AGORA]]) {
      const env = ambiente();
      const { A, B } = await doisNumaCasa(env);
      await linha(env, { at: ANTIGO, quem: B.id, acao: 'quotas.aprovar', alvo: 'H' });
      await linha(env, { at: ANTIGO + 5 * DIA, quem: B.id, acao: 'casa.sair', alvo: 'H' });
      for (const p of passagens) {
        assert.equal((await podarRegisto(env, p)).apagadas, 2 / passagens.length);
        assert.equal(await vePerfil(env, A, B), false);
      }
      assert.deepEqual(await gestos(env), [{ house_id: 'H', user_id: B.id, quotas_em: ANTIGO, saiu_em: ANTIGO + 5 * DIA }]);
      // e um gesto novo, depois de voltar, conta
      await linha(env, { at: AGORA - DIA, quem: B.id, acao: 'quotas.aprovar', alvo: 'H' });
      assert.equal(await vePerfil(env, A, B), true);
    }
  });

  test('não se guarda nada de um imóvel removido, nem de uma conta apagada', async () => {
    const env = ambiente();
    const { A, B } = await doisNumaCasa(env);
    const C = await conta(env, 'Eva');
    await casa(env, A, 'MORTA', {}, 1);
    for (const h of ['MORTA', 'H']) for (const q of [B, C]) await linha(env, { at: ANTIGO, quem: q.id, acao: 'quotas.aprovar', alvo: h });
    await env.DB.prepare('UPDATE users SET deleted_at = 5 WHERE id = ?').bind(B.id).run();
    await podarRegisto(env, AGORA);
    assert.deepEqual((await gestos(env)).map((g) => [g.house_id, g.user_id]), [['H', C.id]], 'só o da Eva, no imóvel que existe');
  });

  test('o que ficou guardado sai com o imóvel, e com a conta', async () => {
    const env = ambiente();
    const { A, B } = await doisNumaCasa(env);
    const C = await conta(env, 'Eva');
    for (const h of ['H2', 'H3']) await casa(env, A, h, {});
    for (const h of ['H', 'H2', 'H3']) for (const q of [B, C]) await linha(env, { at: ANTIGO, quem: q.id, acao: 'quotas.aprovar', alvo: h });
    await podarRegisto(env, AGORA);
    assert.equal((await gestos(env)).length, 6);
    await apagarCasa(env, 'H2', A.id);
    assert.deepEqual((await gestos(env)).map((g) => g.house_id), ['H', 'H', 'H3', 'H3']);
    await purgeAccount(env, B.id);
    assert.deepEqual((await gestos(env)).map((g) => g.user_id), [C.id, C.id]);
    await purgeAccount(env, A.id);
    assert.deepEqual(await gestos(env), []);
  });

  test('o «Não fui eu» continua a recusar a conta a que a equipa mudou o email', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana'), B = await conta(env, 'Rui'), C = await conta(env, 'Eva');
    await env.DB.prepare('UPDATE users SET email_verified_at = 5 WHERE id = ?').bind(C.id).run();
    await linha(env, { at: ANTIGO, acao: 'conta.email', alvo: A.id });
    await linha(env, { at: ANTIGO, acao: 'conta.email', alvo: C.id });
    await podarRegisto(env, AGORA);
    assert.deepEqual(await auditoria(env), []);
    const marcas = (await env.DB.prepare('SELECT id, email_da_equipa AS m FROM users').all()).results;
    assert.deepEqual(Object.fromEntries(marcas.map((u) => [u.id, u.m])), { [A.id]: 1, [B.id]: 0, [C.id]: 0 }, 'só a que continua por confirmar');
    const apagar = async (q, n) => {
      const t = String(n).repeat(64);
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
      await env.DB.prepare('INSERT INTO email_verifications (token_hash, user_id, email, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
        .bind(hash, q.id, q.email, Date.now(), Date.now() + DIA).run();
      await handleApi(new Request('https://app.x.pt/api/auth/nao-fui-eu/apagar', { method: 'POST',
        headers: { 'CF-Connecting-IP': '10.9.9.' + n, 'X-Rendorium-Token': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ t }) }), env, { waitUntil() {} });
      return !!(await env.DB.prepare('SELECT deleted_at FROM users WHERE id = ?').bind(q.id).first()).deleted_at;
    };
    assert.equal(await apagar(A, 1), false, 'a que a equipa mudou fica');
    assert.equal(await apagar(B, 2), true, 'uma por confirmar sem a marca apaga-se, como sempre');
  });
});

describe('KAN-542: apagar a conta tira logo o nome e os textos dela do registo', () => {
  test('saem o nome, o email e os textos; ficam a ação, a hora, o id e os detalhes só com ids; as outras contas ficam iguais', async () => {
    const env = ambiente();
    const A = await conta(env, 'Joana Prata'), B = await conta(env, 'Joana Prata');
    const meu = (acao, alvo, detalhe) => linha(env, { quem: A.id, nome: 'Joana Prata', papel: 'utilizador', acao, alvo, detalhe });
    const quotas = await meu('quotas.propor', 'H', '{"' + A.id + '":100}');
    const grupo = await meu('grupo.criar', 'G', 'Família Prata');
    const criar = await linha(env, { acao: 'conta.criar', alvo: A.email, detalhe: 'Pediu por telefone' });
    const feito = await linha(env, { acao: 'conta.criar.feito', alvo: A.id, detalhe: A.email });
    const motivo = await linha(env, { acao: 'conta.suspender', alvo: A.id, detalhe: 'A Joana não respondeu' });
    const servico = await linha(env, { acao: 'conta.servico.ligar', alvo: A.id, detalhe: 'irs (IRS)' });
    await env.DB.prepare(`INSERT INTO tickets (id, user_id, kind, category, subject, body, status, created_at, updated_at)
      VALUES ('T1', ?, 'duvida', 'user', 's', 'b', 'novo', 1, 1), ('T2', ?, 'duvida', 'user', 's', 'b', 'novo', 1, 1)`).bind(A.id, B.id).run();
    const pedido = await linha(env, { acao: 'pedido.responder', alvo: 'T1', detalhe: 'Olá Joana' });
    // as da outra Joana, e as da equipa que não são com ela
    const doutra = [
      await linha(env, { quem: B.id, nome: 'Joana Prata', papel: 'utilizador', acao: 'grupo.criar', alvo: 'G2', detalhe: 'Família Prata' }),
      await linha(env, { acao: 'conta.criar', alvo: B.email, detalhe: 'Pediu por email' }),
      await linha(env, { acao: 'conta.criar.feito', alvo: B.id, detalhe: B.email }),
      await linha(env, { acao: 'pedido.responder', alvo: 'T2', detalhe: 'Olá Joana' }),
      await linha(env, { acao: 'equipa.entrar', alvo: '1', detalhe: 'chave de acesso' }),
    ];
    const antes = JSON.stringify(await Promise.all(doutra.map((id) => ler(env, id))));
    const total = (await auditoria(env)).length;

    await purgeAccount(env, A.id);

    assert.equal((await auditoria(env)).length, total, 'nenhuma linha sai');
    assert.equal(JSON.stringify(await Promise.all(doutra.map((id) => ler(env, id)))), antes, 'as outras ficam iguais');
    const l = async (id) => { const x = await ler(env, id); return [x.quem, x.nome, x.acao, x.alvo, x.detalhe, x.at]; };
    assert.deepEqual(await l(quotas), [A.id, 'Conta apagada', 'quotas.propor', 'H', '{"' + A.id + '":100}', HA_2_ANOS]);
    assert.deepEqual(await l(grupo), [A.id, 'Conta apagada', 'grupo.criar', 'G', null, HA_2_ANOS]);
    assert.deepEqual(await l(criar), ['membro:1', 'Equipa', 'conta.criar', A.id, null, HA_2_ANOS]);
    assert.deepEqual(await l(feito), ['membro:1', 'Equipa', 'conta.criar.feito', A.id, null, HA_2_ANOS]);
    assert.deepEqual(await l(motivo), ['membro:1', 'Equipa', 'conta.suspender', A.id, null, HA_2_ANOS]);
    assert.deepEqual(await l(servico), ['membro:1', 'Equipa', 'conta.servico.ligar', A.id, 'irs (IRS)', HA_2_ANOS]);
    assert.deepEqual(await l(pedido), ['membro:1', 'Equipa', 'pedido.responder', 'T1', null, HA_2_ANOS]);
  });

  test('o texto de uma pesquisa da equipa sai quando pode ter sido por ela, e as outras ficam', async () => {
    const env = ambiente();
    const A = await conta(env, 'Zé Conceição'), B = await conta(env, 'Marta');
    await env.DB.prepare("UPDATE users SET email = 'jm@exemplo.pt' WHERE id = ?").bind(A.id).run();
    await linha(env, { acao: 'conta.email.feito', alvo: A.id, detalhe: 'email: antigo.nome@exemplo.pt → jm@exemplo.pt, por confirmar' });
    const ids = {};
    for (const q of ['conceicao', 'Conceição', 'once', 'JM@exemplo.pt', 'antigo.nome@exemplo.pt', 'Zé', 'Marta', B.email, 'Rodrigo']) {
      ids[q] = await linha(env, { acao: 'pessoa.procurar', detalhe: q });
    }
    await purgeAccount(env, A.id);
    const ficam = [];
    for (const q of Object.keys(ids)) if ((await ler(env, ids[q])).detalhe !== null) ficam.push(q);
    assert.deepEqual(ficam, ['Marta', B.email, 'Rodrigo']);
  });

  test('o varrimento de cada dia limpa as contas que se apagaram antes desta regra, e à segunda não muda nada', async () => {
    const env = ambiente();
    const A = await conta(env, 'Joana Prata'), B = await conta(env, 'Joana Prata');
    await env.DB.prepare("UPDATE users SET deleted_at = 5, name = 'Conta apagada', email = 'apagada@x' WHERE id = ?").bind(A.id).run();
    const criar = await linha(env, { acao: 'conta.criar', alvo: 'joana@exemplo.pt', detalhe: 'Motivo' });
    await linha(env, { acao: 'conta.criar.feito', alvo: A.id, detalhe: 'joana@exemplo.pt' });
    const dela = await linha(env, { quem: A.id, nome: 'Joana Prata', acao: 'grupo.criar', alvo: 'G', detalhe: 'Família Prata' });
    const viva = await linha(env, { quem: B.id, nome: 'Joana Prata', acao: 'grupo.criar', alvo: 'G2', detalhe: 'Família Prata' });
    const semPedido = await linha(env, { acao: 'pedido.nota', alvo: 'T-QUE-JA-SAIU', detalhe: 'Ligar à Joana' });
    await env.DB.prepare(`INSERT INTO collab_invites (token_hash, owner_id, role_id, house_ids, label, created_at, expires_at, used_at, used_by)
      VALUES ('h1', ?, 'R', '[]', 'Joana Prata', 1, 2, 1, ?)`).bind(B.id, A.id).run();
    const r = await limparRegistoDasApagadas(env);
    assert.equal(r.ok, true);
    assert.equal((await env.DB.prepare('SELECT label FROM collab_invites').first()).label, '', 'o convite que aceitou também');
    assert.ok(r.linhas > 0);
    assert.deepEqual([(await ler(env, criar)).alvo, (await ler(env, dela)).nome, (await ler(env, dela)).detalhe, (await ler(env, semPedido)).detalhe],
      [A.id, 'Conta apagada', null, null]);
    assert.deepEqual([(await ler(env, viva)).nome, (await ler(env, viva)).detalhe], ['Joana Prata', 'Família Prata']);
    assert.doesNotMatch(JSON.stringify((await auditoria(env)).filter((l) => l.id !== viva)), /joana|prata/i);
    assert.deepEqual(await limparRegistoDasApagadas(env), { ok: true, linhas: 0 });
  });

  test('a nota da equipa num erro que a app dela comunicou, e o nome que lhe deram no convite', async () => {
    const env = ambiente();
    const D = await conta(env, 'Dono'), J = await conta(env, 'Joana Prata');
    await env.DB.prepare(`INSERT INTO tickets (id, user_id, kind, category, subject, body, status, created_at, updated_at)
      VALUES ('T1', ?, 'erro', 'client', 's', 'b', 'novo', 1, 1)`).bind(J.id).run();
    const nota = await linha(env, { acao: 'pedido.nota', alvo: 'T1', detalhe: 'A Joana disse que foi no telemóvel' });
    await env.DB.prepare(`INSERT INTO collab_invites (token_hash, owner_id, role_id, house_ids, label, created_at, expires_at, used_at, used_by)
      VALUES ('h1', ?, 'R', '[]', 'Joana Prata', 1, 2, 1, ?), ('h2', ?, 'R', '[]', 'Rui', 1, 2, NULL, NULL)`).bind(D.id, J.id, D.id).run();
    await purgeAccount(env, J.id);
    assert.equal((await ler(env, nota)).detalhe, null);
    assert.deepEqual((await env.DB.prepare('SELECT label, used_by FROM collab_invites ORDER BY token_hash').all()).results.map((r) => ({ ...r })),
      [{ label: '', used_by: null }, { label: 'Rui', used_by: null }]);
  });

  test('pela app: quem apaga a própria conta deixa o registo sem o nome', async () => {
    const env = ambiente();
    const A = await conta(env, 'Joana Prata', { pass: 'Forte#2026x' });
    assert.equal((await resp(pedir(env, A, '/api/shared-groups/G1', 'PUT', { name: 'Família Prata' }))).status, 201);
    assert.ok((await auditoria(env)).some((l) => l.nome === 'Joana Prata'), 'o grupo ficou no registo com o nome');
    assert.equal((await resp(pedir(env, A, '/api/me', 'DELETE', { confirm: 'APAGAR', password: 'Forte#2026x' }))).status, 200);
    const ficou = await auditoria(env);
    assert.ok(ficou.some((l) => l.quem === A.id && l.acao === 'grupo.criar'), 'a linha fica, com o id');
    assert.doesNotMatch(JSON.stringify(ficou), /joana|prata/i);
  });
});
