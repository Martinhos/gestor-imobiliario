// «Tornar privado» um grupo partilhado — o servidor (rotas/grupos.js, POST
// /api/shared-groups/:id/privado), contra o SQL a sério: só o dono, e só
// quando está sozinho; o grupo fica com o mesmo id, o mesmo nome e os mesmos
// imóveis, agora como registo da conta (user_records); a ligação, os pedidos
// e as linhas do grupo saem; e pode partilhar-se outra vez. A corrida com um
// pedido aceite no mesmo instante deixa tudo como estava.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { ambiente, conta, pedir, resp, estado, casa, desligar, fotografia, auditoria } from './lib/api.js';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const DO_GRUPO = ['shared_group_members', 'shared_group_houses', 'shared_group_links', 'shared_group_requests'];

/* D partilha o grupo G1 («Família», com H1 e H2) de uma vez; M é outra conta.
   Recebe: nada.
   Devolve: {env, D, M, token} — o token da ligação, em claro. */
async function armar() {
  const env = ambiente();
  const D = await conta(env, 'Dono'), M = await conta(env, 'Membro');
  await casa(env, D, 'H1', { name: 'T2 Lisboa' });
  await casa(env, D, 'H2', { name: 'T1 Porto' });
  const r = await partilhar(env, D);
  assert.equal(r.status, 201, JSON.stringify(r));
  return { env, D, M, token: new URL(r.url).searchParams.get('grupo') };
}

// Recebe: env; quem — a conta. Devolve: a promessa da resposta do POST …/partilhar do G1.
const partilhar = (env, quem) => resp(pedir(env, quem, '/api/shared-groups/G1/partilhar', 'POST', { name: 'Família', houseIds: ['H1', 'H2'] }));
// Recebe: env; quem — a conta. Devolve: a promessa da resposta do POST …/privado do G1.
const privado = (env, quem) => resp(pedir(env, quem, '/api/shared-groups/G1/privado', 'POST', {}));
// Recebe: env; quem — quem pede; token — o da ligação. Devolve: a promessa da resposta.
const entrar = (env, quem, token) => resp(pedir(env, quem, '/api/grupo/' + token + '/entrar', 'POST', {}));
// Recebe: env; quem — o dono; uid — quem pediu. Devolve: a promessa da resposta.
const deixarEntrar = (env, quem, uid) => resp(pedir(env, quem, '/api/shared-groups/G1/requests/' + uid + '/accept', 'POST', {}));

// Recebe: env.
// Devolve: a promessa do número de linhas do G1 em cada tabela dos grupos partilhados.
async function linhas(env) {
  const out = {};
  for (const t of DO_GRUPO) out[t] = (await env.DB.prepare('SELECT COUNT(*) AS n FROM ' + t + " WHERE group_id = 'G1'").first()).n;
  out.shared_groups = (await env.DB.prepare("SELECT COUNT(*) AS n FROM shared_groups WHERE id = 'G1'").first()).n;
  return out;
}
const SEM_LINHAS = { shared_group_members: 0, shared_group_houses: 0, shared_group_links: 0, shared_group_requests: 0, shared_groups: 0 };

describe('POST /api/shared-groups/:id/privado', () => {
  test('o dono sozinho: o grupo passa a registo da conta com o mesmo id, nome e imóveis; a ligação e os pedidos saem', async () => {
    const { env, D, M, token } = await armar();
    assert.equal((await entrar(env, M, token)).status, 201, 'um pedido por responder');
    assert.deepEqual(await privado(env, D), { status: 200, ok: true, id: 'G1' });
    assert.deepEqual(await linhas(env), SEM_LINHAS, 'nem lápide: a linha do grupo sai');
    const st = await estado(env, D);
    assert.deepEqual(st.sharedGroups, []);
    const g = st.userRecords.filter((r) => r.kind === 'group');
    assert.equal(g.length, 1);
    assert.equal(g[0].id, 'G1');
    assert.deepEqual(g[0].data, { id: 'G1', kind: 'prop', name: 'Família', ids: ['H1', 'H2'] });
    assert.deepEqual(st.houses.map((h) => h.id).sort(), ['H1', 'H2'], 'os imóveis ficam');
    assert.equal((await entrar(env, M, token)).status, 404, 'a ligação deixa de servir');
    const dele = await estado(env, M);
    assert.deepEqual(dele.sharedGroupRequests.outgoing, [], 'quem pediu já não espera por nada');
    const a = (await auditoria(env)).filter((x) => x.acao === 'grupo.tornar-privado');
    assert.equal(a.length, 1);
    assert.equal(a[0].quem, D.id);
    assert.equal(a[0].alvo, 'G1');
  });

  test('por cima da lápide do grupo privado de antes, e pode partilhar-se outra vez com o mesmo id', async () => {
    const { env, D } = await armar();
    // o u:group antigo, apagado pelo cliente quando o grupo se partilhou
    await env.DB.prepare("INSERT INTO user_records (user_id, kind, id, data, updated_at, deleted) VALUES (?, 'group', 'G1', ?, 1, 1)")
      .bind(D.id, JSON.stringify({ id: 'G1', kind: 'prop', name: 'Antigo', ids: [] })).run();
    assert.equal((await privado(env, D)).status, 200);
    const g = (await estado(env, D)).userRecords.find((r) => r.kind === 'group' && r.id === 'G1');
    assert.equal(g.data.name, 'Família', 'vivo, e com o nome de agora');
    const r = await partilhar(env, D);
    assert.equal(r.status, 201, JSON.stringify(r));
    const st = await estado(env, D);
    assert.deepEqual(st.sharedGroups.map((x) => [x.id, x.houses.length, x.members.length]), [['G1', 2, 1]]);
  });

  test('com outra pessoa no grupo recusa com 409 e nada muda; depois de ela sair, já dá', async () => {
    const { env, D, M, token } = await armar();
    await entrar(env, M, token);
    assert.equal((await deixarEntrar(env, D, M.id)).status, 200);
    const foto = await fotografia(env);
    const r = await privado(env, D);
    assert.equal(r.status, 409);
    assert.equal(r.error, 'Ainda há outras pessoas no grupo. Remove-as primeiro para o tornares privado.');
    assert.deepEqual(await fotografia(env), foto, 'nem uma linha');
    assert.equal((await resp(pedir(env, M, '/api/shared-groups/G1/members/' + M.id, 'DELETE'))).status, 200);
    assert.equal((await privado(env, D)).status, 200);
  });

  test('só o dono: a um membro, a um estranho e num grupo que não existe, o mesmo 404; com os Colaboradores desligados, 403', async () => {
    const { env, D, M, token } = await armar();
    const X = await conta(env, 'Estranho');
    await entrar(env, M, token);
    await deixarEntrar(env, D, M.id);
    const foto = await fotografia(env);
    for (const quem of [M, X]) assert.deepEqual(await privado(env, quem), { status: 404, error: 'Grupo não encontrado.' });
    assert.equal((await resp(pedir(env, D, '/api/shared-groups/OUTRO/privado', 'POST', {}))).status, 404);
    assert.deepEqual(await fotografia(env), foto);
    await desligar(env, D, 'colaboradores');
    assert.equal((await privado(env, D)).status, 403);
  });

  test('alguém aceite no mesmo instante: o lote não apanha nada, responde 409 e o grupo fica partilhado', async () => {
    const { env, D, M, token } = await armar();
    await entrar(env, M, token);
    // o membro entra entre as leituras e o lote do «Tornar privado»
    const batch = env.DB.batch.bind(env.DB);
    let vez = 0;
    env.DB.batch = async (stmts) => {
      if (!vez++) await env.DB.prepare("INSERT INTO shared_group_members (group_id, user_id, joined_at) VALUES ('G1', ?, 1)").bind(M.id).run();
      return batch(stmts);
    };
    const r = await privado(env, D);
    env.DB.batch = batch;
    assert.equal(r.status, 409, JSON.stringify(r));
    const st = await estado(env, D);
    assert.equal(st.sharedGroups.length, 1);
    assert.equal(st.sharedGroups[0].members.length, 2);
    assert.equal(st.sharedGroups[0].houses.length, 2);
    assert.ok(!st.userRecords.some((x) => x.kind === 'group'), 'nenhum grupo privado a dobrar');
    assert.equal((await linhas(env)).shared_group_links, 1, 'a ligação continua');
  });
});
