// O perfil completo (NIF, Cartão de Cidadão, nascimento, morada fiscal,
// telemóvel) só vai para quem a pessoa escolheu (KAN-463). Receber uma casa
// numa ligação não abre o perfil de quem a recebe: quem a partilhou fica com
// o nome. Vai o perfil do dono da casa a todos os comproprietários dela, o
// de quem a deu (numa ligação, num grupo ou numa transferência) a quem a
// recebeu, e para o dono o de quem fez um gesto expresso nela: propôs ou
// aprovou uma divisão das quotas, entrou por um pedido que aceitou, por um
// grupo ou por uma transferência. Os comproprietários continuam todos donos
// em `people`, com o nome; o meu perfil vem-me sempre. Contra o SQL a sério.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, estado, casa, comproprietario, dadoGlobal } from './lib/api.js';

/* ------------------------------ armações ------------------------------- */

/* Escreve o perfil completo de uma conta, com um NIF próprio.
   Recebe: env; quem — a conta; nif — o NIF (texto).
   Devolve: a promessa do run. */
const perfil = (env, quem, nif) => dadoGlobal(env, quem, 'profile', 'main', {
  name: quem.name, nif, cc: '12345678 9 ZX4', ccValid: '2031-05-01', birth: '1980-02-29',
  taxAddress: 'Rua Privada 1, 1000-001 Lisboa', phone: '912345678',
});

/* O que uma conta recebe do perfil de outra no /api/state.
   Recebe: env; quem — quem lê; de — a conta lida.
   Devolve: 'perfil' (com o NIF certo), 'nome' (só o nome), ou 'nada'. */
async function vePerfil(env, quem, de) {
  const st = await estado(env, quem);
  const p = (st.profiles || []).find((x) => x.userId === de.id);
  if (!p) return 'nada';
  if (!p.data) { assert.equal(p.name, de.name); return 'nome'; }
  assert.equal(p.data.nif, de.nif, 'o perfil certo');
  return 'perfil';
}

/* Três contas com perfil (Ana 111, Rui 222, Eva 333).
   Recebe: env.
   Devolve: {A, B, C}. */
async function tres(env) {
  const out = {};
  for (const [k, nome, nif] of [['A', 'Ana', '111111111'], ['B', 'Rui', '222222222'], ['C', 'Eva', '333333333']]) {
    out[k] = Object.assign(await conta(env, nome), { nif });
    await perfil(env, out[k], nif);
  }
  return out;
}

/* Uma proposta de divisão das quotas, pela API.
   Recebe: env; quem; hid; shares — { userId: percentagem }.
   Devolve: promessa de {status, ...}. */
const propor = (env, quem, hid, shares) => resp(pedir(env, quem, '/api/houses/' + hid + '/proposal', 'POST', { shares }));

/* Aprova a proposta pendente da casa, pela API.
   Recebe: env; quem; hid.
   Devolve: promessa de {status, ...}. */
const aprovar = (env, quem, hid) => resp(pedir(env, quem, '/api/houses/' + hid + '/proposal/accept', 'POST', {}));

/* Um grupo partilhado com as casas e os membros, escrito na base.
   Recebe: env; id; dono — quem o criou; casas — [[houseId, quem a pôs]]; membros — as contas.
   Devolve: nada. */
async function grupo(env, id, dono, casas, membros) {
  const t = Date.now();
  await env.DB.prepare('INSERT INTO shared_groups (id, owner_id, name, created_at, updated_at, deleted) VALUES (?, ?, ?, ?, ?, 0)')
    .bind(id, dono.id, 'Grupo ' + id, t, t).run();
  for (const m of membros) {
    await env.DB.prepare('INSERT INTO shared_group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').bind(id, m.id, t).run();
  }
  for (const [h, quem] of casas) {
    await env.DB.prepare('INSERT INTO shared_group_houses (group_id, house_id, added_by, added_at) VALUES (?, ?, ?, ?)')
      .bind(id, h, quem.id, t).run();
  }
}

/* -------------------------- a ligação (o ataque) -------------------------- */

describe('numa ligação, receber uma casa não abre o perfil de quem a recebe', () => {
  test('B partilha a casa dele com A: B fica com o nome de A, A recebe o perfil de B', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, B, 'HB', { name: 'Casa isca' });
    await comproprietario(env, B, A, ['HB']);
    assert.equal(await vePerfil(env, B, A), 'nome', 'o ataque falha: A não fez gesto nenhum');
    assert.equal(await vePerfil(env, A, B), 'perfil', 'B escolheu partilhar com A');
    // A continua a ser dona da casa para B (o nome e o papel), e vê-se a si própria
    const stB = await estado(env, B);
    assert.equal(stB.people.find((p) => p.id === A.id).kind, 'owner');
    assert.deepEqual(stB.houses.find((h) => h.id === 'HB').participants, [B.id, A.id]);
    assert.equal(await vePerfil(env, A, A), 'perfil');
  });

  test('uma ligação aceite sem casa comum continua só com o nome, dos dois lados', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await comproprietario(env, A, B, []);
    assert.equal(await vePerfil(env, A, B), 'nome');
    assert.equal(await vePerfil(env, B, A), 'nome');
  });
});

/* ------------------------------ as quotas --------------------------------- */

describe('a divisão das quotas é um gesto: quem a aprova abre o perfil ao dono', () => {
  test('o caso de sempre: A partilha com B, B aprova a divisão e A passa a ter o perfil de B para o contrato', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, A, 'H', { name: 'T2' });
    await comproprietario(env, A, B, ['H']);
    assert.equal(await vePerfil(env, A, B), 'nome', 'antes do gesto, só o nome');
    assert.equal((await propor(env, A, 'H', { [A.id]: 60, [B.id]: 40 })).status, 201);
    assert.equal(await vePerfil(env, A, B), 'nome', 'a proposta de A não é um gesto de B');
    const r = await aprovar(env, B, 'H');
    assert.equal(r.status, 200);
    assert.equal(r.applied, true, 'com os dois, a divisão entra logo (e a proposta sai da base)');
    assert.equal(await vePerfil(env, A, B), 'perfil', 'B confirmou a divisão');
    assert.equal(await vePerfil(env, B, A), 'perfil');
  });

  test('com a proposta pendente: quem já aprovou abre o perfil ao dono, quem falta não', async () => {
    const env = ambiente();
    const { A, B, C } = await tres(env);
    await casa(env, A, 'H', { name: 'T3' });
    await comproprietario(env, A, B, ['H']);
    await comproprietario(env, A, C, ['H']);
    assert.equal((await propor(env, A, 'H', { [A.id]: 50, [B.id]: 30, [C.id]: 20 })).status, 201);
    const r = await aprovar(env, B, 'H');
    assert.equal(r.applied, false, 'falta a Eva');
    assert.equal(await vePerfil(env, A, B), 'perfil');
    assert.equal(await vePerfil(env, A, C), 'nome');
    // entre comproprietários que não são donos, nada: o gesto é para o dono
    assert.equal(await vePerfil(env, C, B), 'nome');
    assert.equal(await vePerfil(env, B, C), 'nome');
  });

  test('quem aprovou, saiu e voltou por uma partilha simples não traz o gesto de antes', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, A, 'H', { name: 'T2' });
    const lig = await comproprietario(env, A, B, ['H']);
    assert.equal((await propor(env, A, 'H', { [A.id]: 60, [B.id]: 40 })).status, 201);
    assert.equal((await aprovar(env, B, 'H')).applied, true);
    assert.equal(await vePerfil(env, A, B), 'perfil');
    // B sai da casa (o casa.sair fica no rasto e nos avisos), e A volta a partilhá-la
    await new Promise((r) => setTimeout(r, 5));
    assert.equal((await resp(pedir(env, B, '/api/houses/H/participacao', 'DELETE'))).status, 200);
    await new Promise((r) => setTimeout(r, 5));
    await env.DB.prepare('INSERT INTO shares (connection_id, owner_id, house_id) VALUES (?, ?, ?)').bind(lig, A.id, 'H').run();
    assert.deepEqual((await estado(env, A)).houses.find((h) => h.id === 'H').participants, [A.id, B.id], 'B voltou');
    assert.equal(await vePerfil(env, A, B), 'nome', 'a aprovação de antes da saída não conta');
    // um gesto novo, depois de voltar, conta
    await new Promise((r) => setTimeout(r, 5));
    assert.equal((await propor(env, A, 'H', { [A.id]: 70, [B.id]: 30 })).status, 201);
    assert.equal((await aprovar(env, B, 'H')).applied, true);
    assert.equal(await vePerfil(env, A, B), 'perfil');
  });

  test('o mesmo quando a partilha deixou de lhe dar a casa (o aviso casa.sair, sem o rasto)', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, A, 'H', { name: 'T2' });
    await comproprietario(env, A, B, ['H']);
    await env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (1000, ?, '', 'utilizador', 'quotas.aprovar', 'H', '')")
      .bind(B.id).run();
    assert.equal(await vePerfil(env, A, B), 'perfil');
    await env.DB.prepare("INSERT INTO house_events (id, user_id, kind, house_id, house_name, actor_id, actor_name, created_at) VALUES ('E1', ?, 'casa.sair', 'H', 'T2', ?, 'Rui', 2000)")
      .bind(A.id, B.id).run();
    assert.equal(await vePerfil(env, A, B), 'nome');
  });

  test('quem propõe uma divisão numa casa que não é dele também fez um gesto', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, A, 'H', { name: 'T2' });
    await comproprietario(env, A, B, ['H']);
    assert.equal((await propor(env, B, 'H', { [A.id]: 30, [B.id]: 70 })).status, 201);
    assert.equal(await vePerfil(env, A, B), 'perfil');
  });

  test('uma aprovação antiga (no rasto) conta, mas só na casa em que se fez e só para o dono dela', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, A, 'H1', { name: 'T1' });
    await casa(env, B, 'H2', { name: 'T2' });
    await comproprietario(env, A, B, ['H1']);
    await env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, ?, '', 'utilizador', 'quotas.aprovar', 'H2', '')")
      .bind(Date.now(), B.id).run();
    assert.equal(await vePerfil(env, A, B), 'nome', 'aprovou noutra casa');
    await env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, ?, '', 'utilizador', 'quotas.aprovar', 'H1', '')")
      .bind(Date.now(), B.id).run();
    assert.equal(await vePerfil(env, A, B), 'perfil');
  });
});

/* --------------------- o pedido, o grupo, a transferência ------------------- */

describe('os outros caminhos de entrar numa casa', () => {
  test('entrar por um pedido aceite: quem aceitou abre o perfil ao dono da casa', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, A, 'H', { name: 'T2' });
    await comproprietario(env, A, B, ['H']);
    await env.DB.prepare("INSERT INTO share_requests (id, from_user, to_user, house_id, status, created_at, decided_at) VALUES ('R1', ?, ?, 'H', 'accepted', 1, 2)")
      .bind(A.id, B.id).run();
    assert.equal(await vePerfil(env, A, B), 'perfil');
    assert.equal(await vePerfil(env, B, A), 'perfil');
  });

  test('um pedido recusado ou pendente não conta', async () => {
    const env = ambiente();
    const { A, B } = await tres(env);
    await casa(env, A, 'H', { name: 'T2' });
    await comproprietario(env, A, B, ['H']);
    await env.DB.prepare("INSERT INTO share_requests (id, from_user, to_user, house_id, status, created_at) VALUES ('R1', ?, ?, 'H', 'rejected', 1)")
      .bind(A.id, B.id).run();
    assert.equal(await vePerfil(env, A, B), 'nome');
  });

  test('num grupo: quem pôs a casa e os membros trocam o perfil; os membros entre si ficam pelo nome', async () => {
    const env = ambiente();
    const { A, B, C } = await tres(env);
    await casa(env, A, 'H', { name: 'T2' });
    await grupo(env, 'G1', A, [['H', A]], [A, B, C]);
    assert.equal(await vePerfil(env, B, A), 'perfil', 'A pôs a casa no grupo');
    assert.equal(await vePerfil(env, A, B), 'perfil', 'B entrou no grupo');
    assert.equal(await vePerfil(env, A, C), 'perfil');
    assert.equal(await vePerfil(env, B, C), 'nome', 'Eva não partilhou nada com o Rui');
    // quem saiu da casa deixa de ser comproprietário dela, e o perfil vai com isso
    await env.DB.prepare("INSERT INTO house_exits (house_id, user_id, created_at) VALUES ('H', ?, 1)").bind(B.id).run();
    assert.equal(await vePerfil(env, A, B), 'nome');
    assert.equal(await vePerfil(env, B, A), 'nome');
  });

  test('a transferência com «Continuar como comproprietário»: os dois trocam o perfil, e a partilha que ela cria não abre o de mais ninguém', async () => {
    const env = ambiente();
    const { A, B, C } = await tres(env);
    // A criou a casa, partilhou-a com B e com C e passou o controlo a B, ficando;
    // é o que rotas/casas.js deixa: B dono, a partilha que dava a casa a C passou
    // para a ligação de B, e A fica pela ligação a C com o owner_id de C
    await casa(env, B, 'H', { name: 'T2' });
    const ab = await comproprietario(env, A, B, []);
    const bc = await comproprietario(env, B, C, ['H']);
    const ac = await comproprietario(env, A, C, []);
    await env.DB.prepare('INSERT INTO shares (connection_id, owner_id, house_id) VALUES (?, ?, ?)').bind(ac, C.id, 'H').run();
    await env.DB.prepare(
      "INSERT INTO house_transfers (id, lote, house_id, from_user, to_user, ficar, status, created_at, decided_at) VALUES ('T1', 'L1', 'H', ?, ?, 1, 'accepted', 1, 2)"
    ).bind(A.id, B.id).run();
    assert.ok(ab && bc);
    assert.deepEqual((await estado(env, A)).houses.find((h) => h.id === 'H').participants.sort(), [A.id, B.id, C.id].sort());
    assert.equal(await vePerfil(env, A, B), 'perfil', 'o dono novo');
    assert.equal(await vePerfil(env, B, A), 'perfil', 'A passou-lhe a casa');
    assert.equal(await vePerfil(env, A, C), 'nome', 'a partilha que a transferência criou não é um gesto da Eva');
    assert.equal(await vePerfil(env, C, B), 'perfil');
    assert.equal(await vePerfil(env, C, A), 'nome');
  });
});
