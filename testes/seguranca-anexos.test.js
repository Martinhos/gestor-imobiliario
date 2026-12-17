// Os anexos seguem uma regra só: o solto é de quem o carregou, o preso segue
// a casa. Contra o SQL a sério (testes/lib/bd.js), prova-se o que deixou de
// passar e o que continua a passar a quem tem direito:
// - um anexo solto de outra conta não se prende a uma casa de quem só sabe o
//   id (nem pelo dono dessa casa, nem por um colaborador nela), e quem o
//   carregou continua a lê-lo e a prendê-lo às casas dele;
// - um anexo preso a uma casa decide-se pela casa para toda a gente, quem o
//   carregou incluído: sem acesso à casa não o lê, não o troca, não o apaga,
//   não o renomeia nem o leva para uma casa sua;
// - quem tem direito continua a ver, trocar, apagar e mover o que é seu;
// - na ficha do imóvel, um colaborador sem «Adicionar fotos e documentos»
//   não junta fotos nem documentos de hipoteca carregados soltos, e continua
//   a editar a ficha com o que já lá estava.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, sync, casa, registo, comproprietario, cargo, darCargo } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';

/* Carrega um anexo como a app o faz (PUT /api/files/:id), com a casa ou solto.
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

/* A linha do anexo na base.
   Recebe: env; id.
   Devolve: a promessa da linha (ou null). */
const linhaDe = (env, id) => env.DB.prepare('SELECT * FROM files WHERE id = ?').bind(id).first();

/* Um movimento numa casa, pelo /api/sync.
   Recebe: env; quem; houseId; id — o do movimento; ids — os anexos que refere.
   Devolve: a promessa do resultado da operação. */
const movimento = async (env, quem, houseId, id, ids) => (await sync(env, quem, [{
  op: 'put', scope: 'record', houseId, kind: 'tx', id,
  data: { kind: 'expense', amount: 10, date: '2026-12-01', files: ids.map((f) => ({ id: f })) },
}]))[0];

/* A, a vítima, com um recibo solto num movimento sem imóvel (o caminho normal
   de um recibo que fica na conta); B, outra conta com uma casa sua.
   Devolve: {env, A, B}. */
async function armarSolto() {
  const env = ambiente();
  const A = await conta(env, 'Vitima');
  const B = await conta(env, 'Outra conta');
  await casa(env, B, 'HB', { name: 'Casa de B' });
  assert.equal(await subir(env, A, 'F_recibo', 'recibo privado de A'), 200);
  const r = await sync(env, A, [{ op: 'put', scope: 'user', kind: 'tx', id: 'avulso1', data: { amount: 10, files: [{ id: 'F_recibo' }] } }]);
  assert.ok(r[0].ok, JSON.stringify(r));
  return { env, A, B };
}

describe('um anexo solto de outra conta não se prende a uma casa de quem só sabe o id', () => {
  test('o dono de uma casa que refere o id não o prende, não o lê e não o apaga', async () => {
    const { env, A, B } = await armarSolto();
    assert.equal((await ler(env, B, 'F_recibo')).status, 404);
    assert.ok((await movimento(env, B, 'HB', 'txB', ['F_recibo'])).ok, 'a gravação passa — é o anexo que fica onde estava');
    // e pela rota unitária, o mesmo
    const u = await resp(pedir(env, B, '/api/houses/HB/records/tx/txB2', 'PUT', { data: { amount: 1, files: [{ id: 'F_recibo' }] } }));
    assert.equal(u.status, 200);
    const f = await linhaDe(env, 'F_recibo');
    assert.equal(f.house_id, null, 'continua solto');
    assert.equal(f.owner_id, A.id);
    assert.equal((await ler(env, B, 'F_recibo')).status, 404, 'B não o lê');
    assert.equal((await resp(pedir(env, B, '/api/files/F_recibo', 'DELETE'))).status, 200, 'o DELETE do que não se pode apagar responde ok…');
    assert.ok(await linhaDe(env, 'F_recibo'), '…sem tocar em nada');
    const a = await ler(env, A, 'F_recibo');
    assert.equal(a.status, 200);
    assert.equal(a.texto, 'recibo privado de A');
  });

  test('um colaborador numa casa de outra pessoa também não o prende (o filtro estrito)', async () => {
    const { env, A, B } = await armarSolto();
    const C = await conta(env, 'Colaborador de B');
    const r = await cargo(env, B, 'Movimentos e anexos', ['tx.add', 'file.add'], 'R_TXF');
    await darCargo(env, B, C, r, ['HB']);
    assert.ok((await movimento(env, C, 'HB', 'txC', ['F_recibo'])).ok);
    assert.equal((await linhaDe(env, 'F_recibo')).house_id, null);
    assert.equal((await ler(env, B, 'F_recibo')).status, 404, 'o dono da casa não o passa a ler');
    assert.equal((await ler(env, C, 'F_recibo')).status, 404);
    assert.equal((await ler(env, A, 'F_recibo')).status, 200, 'e A continua a lê-lo');
  });

  test('o prender de um anexo que subiu depois do registo só serve a quem o carregou', async () => {
    const { env, A, B } = await armarSolto();
    await movimento(env, B, 'HB', 'txB', ['F_recibo']);
    // B a pedir para o prender, com a casa dele: não é dele
    assert.equal((await resp(pedir(env, B, '/api/files/F_recibo/prender?casa=HB', 'POST'))).status, 404);
    // A a pedir para o prender à casa de B: não tem acesso
    assert.equal((await resp(pedir(env, A, '/api/files/F_recibo/prender?casa=HB', 'POST'))).status, 403);
    assert.equal((await linhaDe(env, 'F_recibo')).house_id, null);
  });

  test('o que é de quem carregou continua a prender-se às casas dele, pela gravação e pelo prender', async () => {
    const { env, A } = await armarSolto();
    await casa(env, A, 'HA', { name: 'Casa de A' });
    assert.ok((await movimento(env, A, 'HA', 'txA', ['F_recibo'])).ok);
    let f = await linhaDe(env, 'F_recibo');
    assert.equal(f.house_id, 'HA');
    assert.equal(f.record_kind, 'tx');
    assert.equal(f.record_id, 'txA');
    // a foto que acaba de subir depois de o registo já estar gravado: o prender liga-a
    await registo(env, 'HA', 'tx', 'txA2', { amount: 5, files: [{ id: 'F_depois' }] }, A);
    assert.equal(await subir(env, A, 'F_depois', 'chegou depois'), 200);
    const p = await resp(pedir(env, A, '/api/files/F_depois/prender?casa=HA', 'POST'));
    assert.equal(p.preso, true, JSON.stringify(p));
    f = await linhaDe(env, 'F_depois');
    assert.equal(f.house_id, 'HA');
    assert.equal(f.record_id, 'txA2');
    // e pelo PUT com a casa, o mesmo
    await registo(env, 'HA', 'tx', 'txA3', { amount: 5, files: [{ id: 'F_put' }] }, A);
    assert.equal(await subir(env, A, 'F_put', 'pelo put', 'HA'), 200);
    assert.equal((await linhaDe(env, 'F_put')).record_id, 'txA3');
  });
});

/* D é dono da casa H (e da H2); P é comproprietário da H; C tem um cargo com
   movimentos e anexos na H e carregou para ela a fatura F_c, presa a um
   movimento.
   Devolve: {env, D, P, C, R}. */
async function armarPreso() {
  const env = ambiente();
  const D = await conta(env, 'Dono');
  const P = await conta(env, 'Comproprietario');
  const C = await conta(env, 'Contabilista');
  await casa(env, D, 'H', { name: 'Casa' });
  await casa(env, D, 'H2', { name: 'Outra casa' });
  await comproprietario(env, D, P, ['H']);
  const R = await cargo(env, D, 'Contabilista', ['tx.add', 'file.add'], 'R_CON');
  await darCargo(env, D, C, R, ['H']);
  assert.equal(await subir(env, C, 'F_c', 'fatura original', 'H'), 200);
  assert.ok((await movimento(env, C, 'H', 'tx1', ['F_c'])).ok);
  assert.equal((await linhaDe(env, 'F_c')).record_id, 'tx1');
  return { env, D, P, C, R };
}

describe('um anexo preso segue a casa, para quem o carregou também', () => {
  test('sem acesso à casa, quem o carregou não o lê, não o troca, não o apaga, não o renomeia, não lhe muda a miniatura', async () => {
    const { env, D, C } = await armarPreso();
    // o acesso sai sem passar pelas rotas (o caso de um caminho que não passa o anexo ao dono)
    await env.DB.prepare('DELETE FROM collaborator_houses').run();
    assert.equal((await ler(env, C, 'F_c')).status, 404, 'não o lê');
    assert.equal(await subir(env, C, 'F_c', 'fatura FALSA'), 403, 'não o troca');
    assert.equal(await subir(env, C, 'F_c', 'fatura FALSA', 'H'), 403, 'nem com a casa');
    assert.equal((await resp(pedir(env, C, '/api/files/F_c', 'DELETE'))).status, 200);
    assert.ok(await linhaDe(env, 'F_c'), 'não o apaga');
    assert.equal((await resp(pedir(env, C, '/api/files/F_c/prender?casa=H', 'POST', undefined, { 'X-Ficheiro-Nome': 'outro.pdf' }))).status, 404);
    assert.equal((await linhaDe(env, 'F_c')).name, 'fatura.pdf', 'não o renomeia');
    const mini = await handleApi(new Request('https://app.x.pt/api/files/F_c/miniatura', {
      method: 'PUT', body: new Uint8Array([1, 2]),
      headers: { Authorization: 'Bearer ' + C.token, 'X-Ficheiro-Tipo': 'image/jpeg' },
    }), env, { waitUntil() {} });
    assert.equal(mini.status, 404, 'nem a miniatura');
    const d = await ler(env, D, 'F_c');
    assert.equal(d.status, 200);
    assert.equal(d.texto, 'fatura original', 'o dono abre o documento de sempre');
  });

  test('quem perdeu a casa não leva o anexo para uma casa sua, nem pela gravação nem pelo PUT com a casa', async () => {
    const { env, D, C } = await armarPreso();
    await env.DB.prepare('DELETE FROM collaborator_houses').run();
    await casa(env, C, 'HC', { name: 'Casa de C' });
    assert.ok((await movimento(env, C, 'HC', 'txC', ['F_c'])).ok);
    assert.equal((await linhaDe(env, 'F_c')).house_id, 'H', 'a gravação não o move');
    assert.equal(await subir(env, C, 'F_c', 'fatura FALSA', 'HC'), 403, 'o PUT com a casa dele também não');
    const f = await linhaDe(env, 'F_c');
    assert.equal(f.house_id, 'H');
    assert.equal(f.size, 'fatura original'.length);
    assert.equal((await ler(env, C, 'F_c')).status, 404);
    assert.equal((await ler(env, D, 'F_c')).texto, 'fatura original');
  });

  test('com acesso, o colaborador continua a ver, trocar (com file.add) e apagar o que carregou', async () => {
    const { env, D, C } = await armarPreso();
    assert.equal((await ler(env, C, 'F_c')).texto, 'fatura original');
    assert.equal(await subir(env, C, 'F_c', 'fatura corrigida'), 200, 'troca com file.add');
    assert.equal((await ler(env, D, 'F_c')).texto, 'fatura corrigida');
    // o mesmo cargo sem file.add: vê e apaga o seu, mas não lhe troca o conteúdo
    const soTx = await cargo(env, D, 'Só movimentos', ['tx.add'], 'R_TX');
    await darCargo(env, D, C, soTx, ['H']);
    assert.equal((await ler(env, C, 'F_c')).status, 200);
    assert.equal(await subir(env, C, 'F_c', 'outra vez'), 403);
    assert.equal((await ler(env, D, 'F_c')).texto, 'fatura corrigida');
    assert.equal((await resp(pedir(env, C, '/api/files/F_c', 'DELETE'))).status, 200);
    assert.equal(await linhaDe(env, 'F_c'), null, 'apagou o que carregou');
  });

  test('o dono e o comproprietário veem, trocam, apagam e movem entre as casas a que chegam', async () => {
    const { env, D, P } = await armarPreso();
    assert.equal((await ler(env, P, 'F_c')).status, 200, 'o comproprietário vê o que o colaborador juntou');
    // o comproprietário carrega a sua e troca-lhe o conteúdo
    assert.equal(await subir(env, P, 'F_p', 'do comproprietario', 'H'), 200);
    assert.equal(await subir(env, P, 'F_p', 'do comproprietario, v2'), 200);
    assert.equal((await ler(env, D, 'F_p')).texto, 'do comproprietario, v2');
    // o dono move a sua fatura de uma casa sua para outra casa sua
    assert.equal(await subir(env, D, 'F_d', 'do dono', 'H'), 200);
    assert.ok((await movimento(env, D, 'H', 'txd', ['F_d'])).ok);
    assert.ok((await movimento(env, D, 'H2', 'txd2', ['F_d'])).ok);
    const f = await linhaDe(env, 'F_d');
    assert.equal(f.house_id, 'H2');
    assert.equal(f.record_id, 'txd2');
    // e apaga o que o colaborador juntou
    assert.equal((await resp(pedir(env, D, '/api/files/F_c', 'DELETE'))).status, 200);
    assert.equal(await linhaDe(env, 'F_c'), null);
  });

  test('numa casa apagada, os anexos ficam só com o criador (o Anular ainda a traz)', async () => {
    const { env, D, P, C } = await armarPreso();
    assert.equal(await subir(env, P, 'F_p', 'do comproprietario', 'H'), 200);
    const r = await sync(env, D, [{ op: 'del', scope: 'house', houseId: 'H' }]);
    assert.ok(r[0].ok, JSON.stringify(r));
    assert.equal((await ler(env, D, 'F_c')).texto, 'fatura original', 'o criador abre o que o colaborador juntou');
    assert.equal((await ler(env, D, 'F_p')).status, 200);
    assert.equal((await ler(env, P, 'F_p')).status, 404, 'o comproprietário perdeu a casa');
    assert.equal(await subir(env, P, 'F_p', 'trocado'), 403);
    assert.equal((await ler(env, C, 'F_c')).status, 404);
  });
});

/* D é dono da casa H, com uma foto e um documento de hipoteca dele; E tem um
   cargo na H, com as permissões dadas.
   Recebe: perms — as do cargo de E.
   Devolve: {env, D, E, ficha} — ficha(extra) é a ficha da H como a base a
   tem, com o que se junta por cima. */
async function armarFicha(perms) {
  const env = ambiente();
  const D = await conta(env, 'Dono');
  const E = await conta(env, 'Editor');
  const base = {
    name: 'Casa', photos: [{ id: 'F_fotoD' }],
    loans: [{ id: 'L1', bank: 'BCP', files: [{ id: 'F_docD' }] }],
  };
  await casa(env, D, 'H', base);
  assert.equal(await subir(env, D, 'F_fotoD', 'foto do dono', 'H'), 200);
  assert.equal(await subir(env, D, 'F_docD', 'documento do dono', 'H'), 200);
  await darCargo(env, D, E, await cargo(env, D, 'Editor', perms, 'R_ED'), ['H']);
  const ficha = (extra) => Object.assign({ id: 'H', rooms: [] }, base, extra);
  return { env, D, E, ficha };
}

describe('a ficha do imóvel segue a regra dos anexos do colaborador', () => {
  const frase = 'Sem permissão para adicionar fotos e documentos neste imóvel.';
  const gravar = async (env, quem, data) => (await sync(env, quem, [{ op: 'put', scope: 'house', houseId: 'H', data }]))[0];

  test('sem file.add, uma foto ou um documento de hipoteca carregados soltos não entram na ficha', async () => {
    const { env, D, E, ficha } = await armarFicha(['house.edit']);
    assert.equal(await subir(env, E, 'F_e1', 'foto de E', 'H'), 403, 'pela porta com a casa já não entrava');
    assert.equal(await subir(env, E, 'F_e1', 'foto de E'), 200, 'solto sobe');
    assert.equal(await subir(env, E, 'F_e2', 'documento de E'), 200);
    let r = await gravar(env, E, ficha({ photos: [{ id: 'F_fotoD' }, { id: 'F_e1' }] }));
    assert.equal(r.status, 422);
    assert.equal(r.error, frase);
    r = await gravar(env, E, ficha({ loans: [{ id: 'L1', bank: 'BCP', files: [{ id: 'F_docD' }, { id: 'F_e2' }] }] }));
    assert.equal(r.status, 422, 'nem num documento de hipoteca');
    const u = await resp(pedir(env, E, '/api/houses/H', 'PUT', { data: ficha({ photos: [{ id: 'F_fotoD' }, { id: 'F_e1' }] }) }));
    assert.equal(u.status, 422, 'a rota unitária também');
    assert.equal(u.error, frase);
    // o documento da hipoteca passado para as fotos conta como juntar
    assert.equal((await gravar(env, E, ficha({ photos: [{ id: 'F_fotoD' }, { id: 'F_docD' }] }))).status, 422);
    const h = JSON.parse((await env.DB.prepare("SELECT data FROM houses WHERE id = 'H'").first()).data);
    assert.deepEqual(h.photos.map((p) => p.id), ['F_fotoD'], 'a ficha ficou como estava');
    assert.deepEqual(h.loans[0].files.map((f) => f.id), ['F_docD']);
    for (const id of ['F_e1', 'F_e2']) assert.equal((await linhaDe(env, id)).house_id, null, id + ' continua solto');
    assert.equal((await ler(env, D, 'F_e1')).status, 404);
  });

  test('sem file.add, editar a ficha com o que já lá estava, ou tirando, continua a gravar', async () => {
    const { env, E, ficha } = await armarFicha(['house.edit']);
    assert.ok((await gravar(env, E, ficha({ name: 'Casa renovada' }))).ok, 'só o nome');
    assert.ok((await gravar(env, E, ficha({ name: 'Casa renovada', photos: [] }))).ok, 'sem a foto');
  });

  test('com file.add, junta e o anexo fica preso à ficha', async () => {
    const { env, D, E, ficha } = await armarFicha(['house.edit', 'file.add']);
    assert.equal(await subir(env, E, 'F_e1', 'foto de E'), 200);
    assert.ok((await gravar(env, E, ficha({ photos: [{ id: 'F_fotoD' }, { id: 'F_e1' }] }))).ok);
    const f = await linhaDe(env, 'F_e1');
    assert.equal(f.house_id, 'H');
    assert.equal(f.record_kind, 'house.photos');
    assert.equal((await ler(env, D, 'F_e1')).texto, 'foto de E');
  });
});
