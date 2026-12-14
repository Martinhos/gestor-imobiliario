// Quem perde o acesso a uma casa deixa lá os anexos que carregou: passam ao
// dono da casa, como os de uma conta apagada, e quem saiu deixa de os ler,
// trocar e apagar. Um caminho por teste, contra o SQL a sério
// (testes/lib/bd.js): o colaborador removido, o que deixa de colaborar, a
// casa que sai da lista dele, a ligação cortada, a partilha desfeita, o
// grupo (sair, ser removido, a casa tirada, as casas regravadas, o grupo
// apagado), a saída do imóvel e a casa apagada que o dono traz de volta
// (volta sem as partilhas). Quem ainda chega à casa por outro caminho
// fica com os seus. E a pergunta em SQL que decide (chegaACasaSQL) dá o
// mesmo que a de sempre (acessoACasa).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, sync, casa, comproprietario, cargo, darCargo } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { acessoACasa, chegaACasaSQL } from '../worker/src/lib/acesso.js';

/* Carrega um anexo como a app o faz (PUT /api/files/:id).
   Recebe: env; quem — a conta; id; texto — o conteúdo; casaId (opcional).
   Devolve: a promessa do estado HTTP. */
const subir = (env, quem, id, texto, casaId) => handleApi(new Request(
  'https://app.x.pt/api/files/' + id + (casaId ? '?casa=' + casaId : ''), {
    method: 'PUT', body: new TextEncoder().encode(texto),
    headers: { Authorization: 'Bearer ' + quem.token, 'X-Ficheiro-Tipo': 'application/pdf', 'X-Ficheiro-Nome': 'fatura.pdf' },
  }), env, { waitUntil() {} }).then((r) => r.status);

/* Abre um anexo.
   Recebe: env; quem — a conta; id.
   Devolve: a promessa de {status, texto}. */
async function ler(env, quem, id) {
  const r = await pedir(env, quem, '/api/files/' + id);
  return { status: r.status, texto: r.status === 200 ? await r.text() : '' };
}

/* Um pedido que tem de passar.
   Recebe: env; quem; path; method; corpo (opcional).
   Devolve: a promessa da resposta; falha a asserção se não for 200. */
async function ok(env, quem, path, method, corpo) {
  const r = await resp(pedir(env, quem, path, method, corpo));
  assert.equal(r.status, 200, path + ': ' + JSON.stringify(r));
  return r;
}

/* X junta uma fatura à casa H (de D) e grava o movimento com ela.
   Recebe: env; X — quem junta; id (opcional) — o do anexo.
   Devolve: a promessa de nada. */
async function juntarFatura(env, X, id = 'F_x') {
  assert.equal(await subir(env, X, id, 'fatura original', 'H'), 200);
  const r = await sync(env, X, [{
    op: 'put', scope: 'record', houseId: 'H', kind: 'tx', id: 'tx_' + id,
    data: { kind: 'expense', amount: 10, date: '2026-12-01', files: [{ id }] },
  }]);
  assert.ok(r[0].ok, JSON.stringify(r));
}

/* Depois de X perder a casa H: a fatura que lá juntou é do dono D, X já não a
   lê, não a troca e não a apaga, e D abre o documento de sempre.
   Recebe: env; D — o dono; X — quem saiu; id (opcional) — o do anexo.
   Devolve: a promessa de nada. */
async function ficouComODono(env, D, X, id = 'F_x') {
  const f = await env.DB.prepare('SELECT owner_id, house_id, size FROM files WHERE id = ?').bind(id).first();
  assert.equal(f.owner_id, D.id, 'o anexo passou ao dono da casa');
  assert.equal(f.house_id, 'H', 'e continua na casa');
  assert.equal(f.size, 'fatura original'.length, 'com o mesmo tamanho');
  assert.equal((await ler(env, X, id)).status, 404, 'quem saiu já não o lê');
  assert.equal(await subir(env, X, id, 'fatura FALSA'), 409, 'nem o troca');
  assert.equal((await resp(pedir(env, X, '/api/files/' + id, 'DELETE'))).status, 200);
  const d = await ler(env, D, id);
  assert.equal(d.status, 200, 'nem o apaga');
  assert.equal(d.texto, 'fatura original');
}

/* D é dono das casas H e H2; X é a pessoa que vai juntar a fatura.
   Devolve: {env, D, X}. */
async function armar() {
  const env = ambiente();
  const D = await conta(env, 'Dono');
  const X = await conta(env, 'Pessoa');
  await casa(env, D, 'H', { name: 'Casa' });
  await casa(env, D, 'H2', { name: 'Outra casa' });
  return { env, D, X };
}

/* X com um cargo de movimentos e anexos nas casas dadas.
   Recebe: o cenário de armar; casas — as casas do cargo.
   Devolve: a promessa do id da linha de colaborador. */
async function colaborador({ env, D, X }, casas) {
  const R = await cargo(env, D, 'Contabilista', ['tx.add', 'file.add'], 'R_CON');
  await darCargo(env, D, X, R, casas);
  return (await env.DB.prepare('SELECT id FROM collaborators WHERE user_id = ?').bind(X.id).first()).id;
}

/* Um grupo partilhado de D, vivo, com X como membro e as casas dadas.
   Recebe: o cenário de armar; casas — as casas que D lá pôs.
   Devolve: a promessa de nada. */
async function grupo({ env, D, X }, casas) {
  const t = Date.now();
  await env.DB.prepare('INSERT INTO shared_groups (id, owner_id, name, created_at, updated_at, deleted) VALUES (?, ?, ?, ?, ?, 0)')
    .bind('G1', D.id, 'Grupo', t, t).run();
  for (const u of [D, X]) {
    await env.DB.prepare('INSERT INTO shared_group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').bind('G1', u.id, t).run();
  }
  for (const h of casas) {
    await env.DB.prepare('INSERT INTO shared_group_houses (group_id, house_id, added_by, added_at) VALUES (?, ?, ?, ?)')
      .bind('G1', h, D.id, t).run();
  }
}

describe('o colaborador', () => {
  test('removido pelo dono: a fatura que juntou passa ao dono', async () => {
    const c = await armar();
    const linha = await colaborador(c, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.D, '/api/collaborators/' + linha, 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });

  test('que deixa de colaborar: o mesmo', async () => {
    const c = await armar();
    const linha = await colaborador(c, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.X, '/api/collaborators/' + linha, 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });

  test('a casa sai da lista dele: passa o que lá juntou, e fica com o que juntou nas que mantém', async () => {
    const c = await armar();
    const linha = await colaborador(c, ['H', 'H2']);
    await juntarFatura(c.env, c.X);
    assert.equal(await subir(c.env, c.X, 'F_h2', 'da outra casa', 'H2'), 200);
    await ok(c.env, c.D, '/api/collaborators/' + linha, 'PUT', { houseIds: ['H2'] });
    await ficouComODono(c.env, c.D, c.X);
    assert.equal((await c.env.DB.prepare("SELECT owner_id FROM files WHERE id = 'F_h2'").first()).owner_id, c.X.id);
    assert.equal((await ler(c.env, c.X, 'F_h2')).status, 200);
  });

  test('sai de uma casa pela ficha dela: a fatura que juntou passa ao dono', async () => {
    const c = await armar();
    await colaborador(c, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.X, '/api/houses/H/participacao', 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });

  test('removido mas ainda comproprietário por uma ligação: fica com os seus', async () => {
    const c = await armar();
    const linha = await colaborador(c, ['H']);
    await juntarFatura(c.env, c.X);
    await comproprietario(c.env, c.D, c.X, ['H']);
    await ok(c.env, c.D, '/api/collaborators/' + linha, 'DELETE');
    assert.equal((await c.env.DB.prepare("SELECT owner_id FROM files WHERE id = 'F_x'").first()).owner_id, c.X.id);
    assert.equal((await ler(c.env, c.X, 'F_x')).status, 200);
  });
});

describe('o comproprietário por uma ligação', () => {
  test('a ligação cortada: a fatura que juntou passa ao dono', async () => {
    const c = await armar();
    const lig = await comproprietario(c.env, c.D, c.X, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.X, '/api/connections/' + lig, 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });

  test('a casa deixa de ser partilhada na ligação: o mesmo', async () => {
    const c = await armar();
    const lig = await comproprietario(c.env, c.D, c.X, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.D, '/api/connections/' + lig + '/shares', 'PUT', { houseIds: [] });
    await ficouComODono(c.env, c.D, c.X);
  });

  test('sai do imóvel: a fatura que juntou passa ao dono', async () => {
    const c = await armar();
    await comproprietario(c.env, c.D, c.X, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.X, '/api/houses/H/participacao', 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });
});

describe('o membro de um grupo', () => {
  test('sai do grupo: a fatura que juntou passa ao dono', async () => {
    const c = await armar();
    await grupo(c, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.X, '/api/shared-groups/G1/members/' + c.X.id, 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });

  test('removido pelo dono do grupo: o mesmo', async () => {
    const c = await armar();
    await grupo(c, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.D, '/api/shared-groups/G1/members/' + c.X.id, 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });

  test('a casa tirada do grupo: o mesmo', async () => {
    const c = await armar();
    await grupo(c, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.D, '/api/shared-groups/G1/houses/H', 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });

  test('as casas do grupo regravadas sem ela: o mesmo, e a que fica continua dele', async () => {
    const c = await armar();
    await grupo(c, ['H', 'H2']);
    await juntarFatura(c.env, c.X);
    assert.equal(await subir(c.env, c.X, 'F_h2', 'da outra casa', 'H2'), 200);
    await ok(c.env, c.D, '/api/shared-groups/G1/houses', 'PUT', { houseIds: ['H2'] });
    await ficouComODono(c.env, c.D, c.X);
    assert.equal((await c.env.DB.prepare("SELECT owner_id FROM files WHERE id = 'F_h2'").first()).owner_id, c.X.id);
  });

  test('o grupo apagado: o mesmo', async () => {
    const c = await armar();
    await grupo(c, ['H']);
    await juntarFatura(c.env, c.X);
    await ok(c.env, c.D, '/api/shared-groups/G1', 'DELETE');
    await ficouComODono(c.env, c.D, c.X);
  });
});

describe('a casa apagada e trazida de volta', () => {
  test('volta sem as partilhas: a fatura do comproprietário passa ao dono', async () => {
    const c = await armar();
    await comproprietario(c.env, c.D, c.X, ['H']);
    await juntarFatura(c.env, c.X);
    assert.ok((await sync(c.env, c.D, [{ op: 'del', scope: 'house', houseId: 'H' }]))[0].ok);
    const r = await sync(c.env, c.D, [{ op: 'put', scope: 'house', houseId: 'H', data: { name: 'Casa' } }]);
    assert.ok(r[0].ok, JSON.stringify(r));
    await ficouComODono(c.env, c.D, c.X);
  });
});

describe('a pergunta em SQL é a de acessoACasa', () => {
  test('dono, ligação, grupo, saída do grupo, cargo, cargo apagado, casa apagada e estranho', async () => {
    const env = ambiente();
    const D = await conta(env, 'Dono');
    const [L, M, S, C, K, E] = await Promise.all(['Ligacao', 'Membro', 'Saiu', 'Cargo', 'CargoApagado', 'Estranho'].map((n) => conta(env, n)));
    await casa(env, D, 'H', { name: 'Casa' });
    await casa(env, D, 'HA', { name: 'Apagada' }, 1);
    await comproprietario(env, D, L, ['H', 'HA']);
    await grupo({ env, D, X: M }, ['H']);
    await env.DB.prepare('INSERT INTO shared_group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').bind('G1', S.id, 1).run();
    await env.DB.prepare('INSERT INTO house_exits (house_id, user_id, created_at) VALUES (?, ?, ?)').bind('H', S.id, 1).run();
    await darCargo(env, D, C, await cargo(env, D, 'Visitas', ['visit.add'], 'R_V'), ['H']);
    await darCargo(env, D, K, await cargo(env, D, 'Velho', ['visit.add'], 'R_K'), ['H']);
    await env.DB.prepare("UPDATE roles SET deleted = 1 WHERE id = 'R_K'").run();
    for (const u of [D, L, M, S, C, K, E]) {
      for (const h of ['H', 'HA', 'NADA']) {
        const sql = (await env.DB.prepare(`SELECT ${chegaACasaSQL('?1', '?2')} AS n`).bind(h, u.id).first()).n;
        assert.equal(!!sql, (await acessoACasa(env, u.id, h)).ok, u.name + ' em ' + h);
      }
    }
  });
});
