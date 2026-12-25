// A foto de perfil no servidor (KAN-565, migração 0046), contra o SQL a sério
// (testes/lib/bd.js). A parte que mais pesa: quem vê a de quem. Cada relação
// monta-se pelo caminho verdadeiro (as rotas, não linhas à mão) e confere-se
// nos dois sítios por onde a foto podia sair — a imagem (GET /api/foto) e a
// versão no estado —, nos dois sentidos: com partilha aceite vê-se; com um
// convite, um pedido ou uma ligação por aceitar, com uma partilha que acabou,
// com a conta apagada ou suspensa, ou com quem não aceitou os Termos que falam
// dela, dá o mesmo 404 e o estado não diz nada. Depois: guardar, trocar e
// remover, o que o servidor recusa, o ETag do estado, a purga da conta e a
// varredura dos anexos. A da conta Google está em
// testes/foto-de-perfil-google.test.js.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import {
  ambiente, conta, pedir, resp, estado, casa, cargo, convidar, aceitar, darCargo, comproprietario,
} from './lib/api.js';
import { fotosQueVejo, guardarFoto, FOTO_TERMOS, MAX_FOTO, tipoDaFoto } from '../worker/src/lib/foto.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { varrerAnexos } from '../worker/src/files.js';
import { TERMS_VERSION, CSP_ANEXO } from '../worker/src/lib/http.js';

/* ------------------------------ armações ------------------------------- */

const JPEG = [0xFF, 0xD8, 0xFF, 0xE0], PNG = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];

/* Uma imagem de faz-de-conta: a assinatura do tipo e enchimento.
   Recebe: assinatura — os primeiros bytes; n — quantos bytes ao todo; cor (1) — o enchimento.
   Devolve: os bytes. */
const imagem = (assinatura, n = 64, cor = 1) => {
  const b = new Uint8Array(n).fill(cor);
  b.set(assinatura);
  return b;
};

/* Um pedido à API com bytes no corpo (o pedir das armações só manda texto).
   Recebe: env; quem — a conta; bytes; extra (opcional) — cabeçalhos.
   Devolve: a promessa de {status, ...} do PUT /api/me/foto. */
async function por(env, quem, bytes, extra) {
  const { handleApi } = await import('../worker/src/api.js');
  return resp(handleApi(new Request('https://app.x.pt/api/me/foto', {
    method: 'PUT', headers: Object.assign({ Authorization: 'Bearer ' + quem.token }, extra), body: bytes,
  }), env, { waitUntil() {} }));
}

/* Uma conta com foto.
   Recebe: env; nome. Devolve: a conta, com a versão em foto. */
async function comFoto(env, nome) {
  const c = await conta(env, nome);
  const r = await por(env, c, imagem(JPEG));
  assert.equal(r.status, 200, JSON.stringify(r));
  return Object.assign(c, { foto: r.versao });
}

// Recebe: env; quem — quem pede; dono — a conta da foto (com foto).
// Devolve: a promessa da Response da imagem.
const ler = (env, quem, dono) => pedir(env, quem, '/api/foto/' + dono.id + '/' + dono.foto);

/* O que uma conta vê da foto de outra, nos dois sítios: têm de concordar.
   Recebe: env; quem; dono — a conta da foto.
   Devolve: a promessa de true (vê) ou false (404, e o estado calado). */
async function ve(env, quem, dono) {
  const r = await ler(env, quem, dono);
  const st = await estado(env, quem);
  assert.equal(st.status, 200);
  if (r.status === 200) {
    assert.equal(st.fotos[dono.id], dono.foto, 'a imagem abre e o estado diz a versão');
    return true;
  }
  assert.equal(r.status, 404);
  assert.deepEqual(await r.json(), { error: 'Foto não encontrada.' }, 'a frase de sempre, sem dizer porquê');
  assert.ok(!(dono.id in st.fotos), 'o estado não tem a conta em fotos');
  assert.ok(!JSON.stringify(st).includes(dono.foto), 'nem a versão em lado nenhum');
  return false;
}

/* Confere uma relação nos dois sentidos.
   Recebe: env; a, b — as contas (com foto); esperado — true ou false.
   Devolve: a promessa de nada. */
async function osDois(env, a, b, esperado) {
  assert.equal(await ve(env, a, b), esperado, a.name + ' vê ' + b.name);
  assert.equal(await ve(env, b, a), esperado, b.name + ' vê ' + a.name);
}

/* Duas contas com foto e uma casa da primeira.
   Devolve: a promessa de {env, ana, rui}. */
async function dupla() {
  const env = ambiente();
  const ana = await comFoto(env, 'Ana'), rui = await comFoto(env, 'Rui');
  await casa(env, ana, 'H1');
  return { env, ana, rui };
}

// Recebe: r — uma resposta da API (o status de uma ligação nova é o dela, 'pending', e não o do HTTP).
// Devolve: a mesma, depois de conferir que não foi recusada.
const passou = (r) => { assert.ok(!r.error && !(r.status >= 400), JSON.stringify(r)); return r; };

/* Um grupo da Ana com um pedido do Rui para entrar.
   Recebe: env; dono; quem — quem pede.
   Devolve: a promessa de nada. */
async function pedidoDeGrupo(env, dono, quem) {
  passou(await resp(pedir(env, dono, '/api/shared-groups/G1', 'PUT', { name: 'Prédio' })));
  const l = passou(await resp(pedir(env, dono, '/api/shared-groups/G1/link', 'POST', {})));
  passou(await resp(pedir(env, quem, '/api/grupo/' + /grupo=([a-f0-9]{64})/.exec(l.url)[1] + '/entrar', 'POST', {})));
}
const aceitarNoGrupo = async (env, dono, quem) =>
  passou(await resp(pedir(env, dono, '/api/shared-groups/G1/requests/' + quem.id + '/accept', 'POST', {})));

/* ---------------------------- quem a vê -------------------------------- */

describe('com partilha aceite, a foto vê-se nos dois sentidos', () => {
  test('a própria pessoa vê sempre a sua', async () => {
    const { env, ana } = await dupla();
    assert.equal(await ve(env, ana, ana), true);
  });

  test('uma ligação aceite, mesmo sem imóvel em comum', async () => {
    const { env, ana, rui } = await dupla();
    const c = passou(await resp(pedir(env, ana, '/api/connections', 'POST', { peerId: rui.id })));
    passou(await resp(pedir(env, rui, '/api/connections/' + c.id + '/accept', 'POST', {})));
    await osDois(env, ana, rui, true);
  });

  test('um cargo num imóvel: o dono e o colaborador', async () => {
    const { env, ana, rui } = await dupla();
    await cargo(env, ana, 'Contabilista', ['rec.view'], 'R1');
    await darCargo(env, ana, rui, 'R1', ['H1']);
    await osDois(env, ana, rui, true);
  });

  test('um grupo partilhado, mesmo sem imóveis', async () => {
    const { env, ana, rui } = await dupla();
    await pedidoDeGrupo(env, ana, rui);
    await aceitarNoGrupo(env, ana, rui);
    await osDois(env, ana, rui, true);
  });

  test('um pedido de partilha aceite', async () => {
    const { env, ana, rui } = await dupla();
    const p = await pedidoPorLigacao(env, ana, rui);
    passou(await resp(pedir(env, rui, '/api/share-requests/' + p + '/accept', 'POST', {})));
    await osDois(env, ana, rui, true);
  });
});

/* A Ana (dona da H1) pede ao Rui, pela ligação de partilha dele, que fique
   comproprietário.
   Recebe: env; ana; rui. Devolve: a promessa do id do pedido. */
async function pedidoPorLigacao(env, ana, rui) {
  const l = passou(await resp(pedir(env, rui, '/api/share-link', 'POST', {})));
  passou(await resp(pedir(env, ana, '/api/ligar/' + /ligar=([a-f0-9]{64})/.exec(l.url)[1] + '/pedir', 'POST', { houseIds: ['H1'] })));
  return (await env.DB.prepare('SELECT id FROM share_requests').first()).id;
}

describe('por aceitar, não se vê: nem a imagem, nem que ela existe', () => {
  test('uma ligação por aceitar, dos dois lados, mesmo com o nome já à vista', async () => {
    const { env, ana, rui } = await dupla();
    passou(await resp(pedir(env, ana, '/api/connections', 'POST', { peerId: rui.id })));
    const st = await estado(env, rui);
    assert.ok(st.people.some((p) => p.id === ana.id), 'o nome vem (a app mostra quem convida)');
    await osDois(env, ana, rui, false);
  });

  test('uma ligação por aceitar que já tem a partilha de um imóvel', async () => {
    const { env, ana, rui } = await dupla();
    const cid = await comproprietario(env, ana, rui, ['H1']);
    await env.DB.prepare("UPDATE connections SET status = 'pending' WHERE id = ?").bind(cid).run();
    await osDois(env, ana, rui, false);
  });

  test('um convite de colaborador por aceitar', async () => {
    const { env, ana, rui } = await dupla();
    await cargo(env, ana, 'Contabilista', ['rec.view'], 'R1');
    const inv = await convidar(env, ana, 'R1', ['H1']);
    assert.equal((await resp(pedir(env, rui, '/api/convite/' + inv.token))).status, 200, 'o Rui já abriu o convite');
    await osDois(env, ana, rui, false);
    assert.equal((await aceitar(env, rui, inv.token)).status, 200);
    await osDois(env, ana, rui, true);
  });

  test('um pedido para entrar num grupo por decidir', async () => {
    const { env, ana, rui } = await dupla();
    await pedidoDeGrupo(env, ana, rui);
    await osDois(env, ana, rui, false);
  });

  test('um pedido de partilha por responder, e um recusado', async () => {
    const { env, ana, rui } = await dupla();
    const p = await pedidoPorLigacao(env, ana, rui);
    await osDois(env, ana, rui, false);
    passou(await resp(pedir(env, rui, '/api/share-requests/' + p + '/reject', 'POST', {})));
    await osDois(env, ana, rui, false);
  });

  test('uma transferência do controlo por aceitar não dá nada a mais ninguém', async () => {
    const { env, ana, rui } = await dupla();
    await env.DB.prepare(
      "INSERT INTO house_transfers (id, lote, house_id, from_user, to_user, ficar, status, created_at) VALUES ('T1', 'L1', 'H1', ?, ?, 1, 'pending', 1)"
    ).bind(ana.id, rui.id).run();
    await osDois(env, ana, rui, false);
  });
});

describe('sem partilha, ou depois de ela acabar, não se vê', () => {
  test('um estranho, e um endereço que não é de ninguém: o mesmo 404', async () => {
    const { env, ana, rui } = await dupla();
    await osDois(env, ana, rui, false);
    const semNada = await conta(env, 'Sem foto');
    await comproprietario(env, ana, semNada, ['H1']);
    const v = 'a'.repeat(32);
    for (const alvo of ['NINGUEM1/' + v, semNada.id + '/' + v, rui.id + '/' + v, rui.id + '/xpto', 'a%20b/' + v]) {
      const r = await resp(pedir(env, ana, '/api/foto/' + alvo));
      assert.deepEqual(r, { status: 404, error: 'Foto não encontrada.' }, alvo);
    }
    assert.ok(!(semNada.id in (await estado(env, ana)).fotos), 'e o estado não diz quem não tem foto');
    assert.equal((await pedir(env, null, '/api/foto/' + ana.id + '/' + ana.foto)).status, 401, 'sem sessão não há foto nenhuma');
  });

  test('uma ligação desfeita', async () => {
    const { env, ana, rui } = await dupla();
    const cid = await comproprietario(env, ana, rui, ['H1']);
    await osDois(env, ana, rui, true);
    passou(await resp(pedir(env, ana, '/api/connections/' + cid, 'DELETE')));
    await osDois(env, ana, rui, false);
  });

  test('um ex-colaborador, um cargo apagado e o último imóvel do cargo apagado', async () => {
    const montar = async () => {
      const d = await dupla();
      await cargo(d.env, d.ana, 'Contabilista', ['rec.view'], 'R1');
      await darCargo(d.env, d.ana, d.rui, 'R1', ['H1']);
      await osDois(d.env, d.ana, d.rui, true);
      return d;
    };
    const a = await montar();
    const id = (await a.env.DB.prepare('SELECT id FROM collaborators').first()).id;
    passou(await resp(pedir(a.env, a.ana, '/api/collaborators/' + id, 'DELETE')));
    await osDois(a.env, a.ana, a.rui, false);
    const b = await montar();
    await b.env.DB.prepare('UPDATE roles SET deleted = 1').run();
    await osDois(b.env, b.ana, b.rui, false);
    const c = await montar();
    passou(await resp(pedir(c.env, c.ana, '/api/houses/H1', 'DELETE')));
    await osDois(c.env, c.ana, c.rui, false);
    // e se a linha da colaboração ficar, um imóvel apagado ou que já é de outra pessoa não a segura
    const d = await montar();
    await d.env.DB.prepare("UPDATE houses SET deleted = 1 WHERE id = 'H1'").run();
    await osDois(d.env, d.ana, d.rui, false);
    const e = await montar();
    const zé = await comFoto(e.env, 'Zé');
    await e.env.DB.prepare("UPDATE houses SET owner_id = ? WHERE id = 'H1'").bind(zé.id).run();
    await osDois(e.env, e.ana, e.rui, false);
  });

  test('dois proprietários do mesmo imóvel, sem nada aceite entre eles: nenhum vê o outro, e a dona vê os dois', async () => {
    const { env, ana, rui } = await dupla();
    const zé = await comFoto(env, 'Zé');
    await comproprietario(env, ana, rui, ['H1']);
    await comproprietario(env, ana, zé, ['H1']);
    assert.ok((await estado(env, rui)).people.some((p) => p.id === zé.id), 'o nome vem: são donos da mesma casa');
    await osDois(env, rui, zé, false);
    await osDois(env, ana, rui, true);
    await osDois(env, ana, zé, true);
    // com uma ligação aceite entre os dois, já se veem
    const c = passou(await resp(pedir(env, rui, '/api/connections', 'POST', { peerId: zé.id })));
    await osDois(env, rui, zé, false);
    passou(await resp(pedir(env, zé, '/api/connections/' + c.id + '/accept', 'POST', {})));
    await osDois(env, rui, zé, true);
  });

  test('um imóvel posto num grupo não mostra o grupo a quem é só proprietário dele; sair do imóvel não tira do grupo', async () => {
    const { env, ana, rui } = await dupla();
    const zé = await comFoto(env, 'Zé');
    await comproprietario(env, ana, zé, ['H1']);
    await pedidoDeGrupo(env, ana, rui);
    await aceitarNoGrupo(env, ana, rui);
    passou(await resp(pedir(env, ana, '/api/shared-groups/G1/houses', 'PUT', { houseIds: ['H1'] })));
    await osDois(env, rui, zé, false);
    passou(await resp(pedir(env, rui, '/api/houses/H1/participacao', 'DELETE')));
    await osDois(env, ana, rui, true);
  });

  test('quem saiu do grupo, e um grupo apagado', async () => {
    const { env, ana, rui } = await dupla();
    await pedidoDeGrupo(env, ana, rui);
    await aceitarNoGrupo(env, ana, rui);
    passou(await resp(pedir(env, rui, '/api/shared-groups/G1/members/' + rui.id, 'DELETE')));
    await osDois(env, ana, rui, false);
    const d = await dupla();
    await pedidoDeGrupo(d.env, d.ana, d.rui);
    await aceitarNoGrupo(d.env, d.ana, d.rui);
    await d.env.DB.prepare('UPDATE shared_groups SET deleted = 1').run();
    await osDois(d.env, d.ana, d.rui, false);
  });

  test('duas pessoas ligadas a uma terceira não se veem entre si', async () => {
    const { env, ana, rui } = await dupla();
    const zé = await comFoto(env, 'Zé');
    await casa(env, ana, 'H2');
    await comproprietario(env, ana, rui, ['H1']);
    await comproprietario(env, ana, zé, ['H2']);
    await osDois(env, rui, zé, false);
    await osDois(env, ana, zé, true);
  });

  test('dois colaboradores do mesmo dono, e um colaborador e um comproprietário, também não', async () => {
    const { env, ana, rui } = await dupla();
    const zé = await comFoto(env, 'Zé'), eva = await comFoto(env, 'Eva');
    await cargo(env, ana, 'Contabilista', ['rec.view'], 'R1');
    await darCargo(env, ana, rui, 'R1', ['H1']);
    await darCargo(env, ana, zé, 'R1', ['H1']);
    await comproprietario(env, ana, eva, ['H1']);
    await osDois(env, rui, zé, false);
    await osDois(env, rui, eva, false);
  });

  test('a conta suspensa e a conta apagada', async () => {
    const { env, ana, rui } = await dupla();
    await comproprietario(env, ana, rui, ['H1']);
    await env.DB.prepare('UPDATE users SET suspended_at = 1 WHERE id = ?').bind(rui.id).run();
    assert.equal(await ve(env, ana, rui), false);
    assert.equal((await ler(env, rui, ana)).status, 401, 'e a conta suspensa já não tem sessão');
    // a linha apagada sem o resto da purga: a regra não depende de a foto ter saído
    await env.DB.prepare('UPDATE users SET suspended_at = NULL, deleted_at = 1 WHERE id = ?').bind(rui.id).run();
    assert.equal(await ve(env, ana, rui), false);
  });
});

describe('os Termos que falam da foto', () => {
  test('quem não os aceitou não aparece aos outros, mas vê a sua e a dos outros', async () => {
    const { env, ana, rui } = await dupla();
    await comproprietario(env, ana, rui, ['H1']);
    for (const v of ['2026-12-19', null]) {
      await env.DB.prepare('UPDATE users SET terms_version = ? WHERE id = ?').bind(v, rui.id).run();
      assert.equal(await ve(env, ana, rui), false, 'versão ' + v);
      assert.equal(await ve(env, rui, rui), true);
      assert.equal(await ve(env, rui, ana), true);
    }
    assert.equal((await resp(pedir(env, rui, '/api/me/terms', 'POST', { accept: true }))).status, 200);
    assert.equal(await ve(env, ana, rui), true, 'aceitou: aparece');
  });

  test('uma versão futura dos Termos não esconde a foto de quem já aceitou esta', async () => {
    const { env, ana, rui } = await dupla();
    await comproprietario(env, ana, rui, ['H1']);
    await env.DB.prepare('UPDATE users SET terms_version = ? WHERE id = ?').bind('2027-06-01', rui.id).run();
    assert.equal(await ve(env, ana, rui), true);
    assert.equal(FOTO_TERMOS, '2026-12-25', 'a data em que a Política passou a falar da foto não anda com a versão');
    assert.ok(TERMS_VERSION >= FOTO_TERMOS);
  });
});

test('a vista só de leitura da equipa não recebe foto nenhuma, nem a da própria conta', async () => {
  const { env, ana, rui } = await dupla();
  await comproprietario(env, ana, rui, ['H1']);
  assert.deepEqual(Object.keys(await fotosQueVejo(env, { id: ana.id }, [ana.id, rui.id])).sort(), [ana.id, rui.id].sort());
  assert.deepEqual(await fotosQueVejo(env, { id: ana.id, leitura: { vistaId: 'V1' } }, [ana.id, rui.id]), {});
});

/* ------------------------ guardar, trocar, remover ---------------------- */

// Recebe: env; quem. Devolve: a promessa da linha {foto_versao, foto_origem}.
const linha = (env, quem) => env.DB.prepare('SELECT foto_versao, foto_origem FROM users WHERE id = ?').bind(quem.id).first();

describe('a minha foto', () => {
  test('adicionar guarda-a em perfil/<conta>/<versão>, e a imagem sai com os cabeçalhos dos anexos', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    assert.match(ana.foto, /^[a-f0-9]{32}$/);
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + ana.id + '/' + ana.foto]);
    assert.deepEqual({ ...(await linha(env, ana)) }, { foto_versao: ana.foto, foto_origem: 'propria' });
    const r = await ler(env, ana, ana);
    assert.equal(r.status, 200);
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()), imagem(JPEG));
    assert.equal(r.headers.get('Content-Type'), 'image/jpeg');
    assert.match(r.headers.get('Cache-Control'), /^private\b/);
    assert.equal(r.headers.get('Content-Disposition'), 'inline');
    assert.equal(r.headers.get('Content-Security-Policy'), CSP_ANEXO);
    assert.equal(r.headers.get('X-Content-Type-Options'), 'nosniff');
  });

  test('trocar apaga a velha, e o endereço dela deixa de abrir', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    const r = await por(env, ana, imagem(PNG));
    assert.equal(r.status, 200);
    assert.notEqual(r.versao, ana.foto);
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + ana.id + '/' + r.versao]);
    assert.equal((await ler(env, ana, ana)).status, 404);
  });

  test('remover apaga-a e deixa a conta «removida»; remover outra vez não faz mal', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    for (let i = 0; i < 2; i++) {
      assert.deepEqual(await resp(pedir(env, ana, '/api/me/foto', 'DELETE')), { status: 200, ok: true });
      assert.deepEqual({ ...(await linha(env, ana)) }, { foto_versao: null, foto_origem: 'removida' });
    }
    assert.equal(env.FILES.m.size, 0);
    assert.deepEqual((await estado(env, ana)).fotos, {});
  });

  test('só JPEG, PNG e WebP, pelos bytes: o tipo que o pedido diz não conta', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    const texto = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>1</script></svg>');
    for (const b of [texto, imagem([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), imagem([0x52, 0x49, 0x46, 0x46, 1, 0, 0, 0, 0x57, 0x41, 0x56, 0x45])]) {
      const r = await por(env, ana, b, { 'Content-Type': 'image/jpeg' });
      assert.equal(r.status, 415, JSON.stringify(r));
    }
    assert.equal(env.FILES.m.size, 0, 'nada ficou no R2');
    for (const s of [JPEG, PNG, WEBP]) assert.equal((await por(env, ana, imagem(s), { 'Content-Type': 'text/html' })).status, 200);
    assert.deepEqual([JPEG, PNG, WEBP, [0xFF, 0xD8]].map((s) => tipoDaFoto(new Uint8Array(s))), ['image/jpeg', 'image/png', 'image/webp', null]);
  });

  test('vazia ou grande de mais, não: com o tamanho dito no pedido e sem ele', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    assert.equal((await por(env, ana, new Uint8Array(0))).status, 400);
    assert.equal((await por(env, ana, imagem(JPEG, MAX_FOTO + 1))).status, 413, 'pelos bytes');
    assert.equal((await por(env, ana, imagem(JPEG), { 'Content-Length': String(MAX_FOTO + 1) })).status, 413, 'pelo cabeçalho');
    assert.equal((await por(env, ana, imagem(JPEG, MAX_FOTO))).status, 200, 'o máximo passa');
  });

  test('ao fim de 30 mudanças numa hora, 429', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    for (let i = 0; i < 30; i++) assert.equal((await por(env, ana, imagem(JPEG))).status, 200, 'a ' + (i + 1) + '.ª');
    assert.equal((await por(env, ana, imagem(JPEG))).status, 429);
    assert.equal(env.FILES.m.size, 1, 'e só há uma foto no R2');
  });

  test('duas trocas ao mesmo tempo acabam com uma foto só, a da linha', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    await Promise.all([por(env, ana, imagem(JPEG, 64, 2)), por(env, ana, imagem(PNG, 64, 3)), por(env, ana, imagem(WEBP, 64, 4))]);
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + ana.id + '/' + (await linha(env, ana)).foto_versao]);
  });

  test('a D1 grava e responde com erro: a imagem fica, e a linha não aponta para nada', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    const prepare = env.DB.prepare.bind(env.DB);
    let falhou = 0;
    env.DB.prepare = (sql) => {
      const s = prepare(sql);
      if (falhou || !/UPDATE users SET foto_versao = \?2/.test(sql)) return s;
      const bind = s.bind.bind(s);
      s.bind = (...a) => { const b = bind(...a), run = b.run.bind(b); b.run = async () => { await run(); falhou++; throw new Error('D1_ERROR'); }; return b; };
      return s;
    };
    await assert.rejects(guardarFoto(env, ana.id, imagem(PNG), 'image/png', 'propria'), /D1_ERROR/);
    assert.equal(falhou, 1, 'o erro veio depois de gravar');
    const l = await linha(env, ana);
    assert.notEqual(l.foto_versao, ana.foto);
    assert.ok(env.FILES.m.has('perfil/' + ana.id + '/' + l.foto_versao), 'a foto da linha existe no R2');
  });

  test('sem os Termos em vigor, não se adiciona, mas remove-se', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    await env.DB.prepare("UPDATE users SET terms_version = '2026-12-19' WHERE id = ?").bind(ana.id).run();
    assert.equal((await por(env, ana, imagem(PNG))).erro, 'termos_por_aceitar');
    assert.equal((await resp(pedir(env, ana, '/api/me/foto', 'DELETE'))).status, 200);
  });
});

/* ------------------------- o estado e a limpeza ------------------------- */

describe('o ETag do estado muda com a foto', () => {
  test('o meu e o de quem me vê; o de um estranho e o de quem só tem um pedido, não', async () => {
    const { env, ana, rui } = await dupla();
    const zé = await conta(env, 'Zé'), eva = await conta(env, 'Eva');
    await comproprietario(env, ana, rui, ['H1']);
    passou(await resp(pedir(env, ana, '/api/connections', 'POST', { peerId: eva.id })));
    const selo = async (q) => (await pedir(env, q, '/api/state')).headers.get('ETag');
    const antes = { ana: await selo(ana), rui: await selo(rui), zé: await selo(zé), eva: await selo(eva) };
    const de = (q, s) => pedir(env, q, '/api/state', 'GET', undefined, { 'If-None-Match': s });
    assert.equal((await de(rui, antes.rui)).status, 304, 'sem mudanças, 304');
    ana.foto = (await por(env, ana, imagem(PNG))).versao;
    const r = await de(rui, antes.rui);
    assert.equal(r.status, 200, 'a foto nova chega a quem a vê');
    assert.equal((await r.json()).fotos[ana.id], ana.foto);
    assert.equal((await de(ana, antes.ana)).status, 200);
    assert.equal((await de(zé, antes.zé)).status, 304);
    assert.equal((await de(eva, antes.eva)).status, 304, 'nem pelo ETag se percebe que a foto mudou');
  });
});

describe('a foto sai com a conta, e só com ela', () => {
  test('apagar a conta leva o objeto, e um que tenha ficado de uma troca a meio', async () => {
    const { env, ana, rui } = await dupla();
    await comproprietario(env, ana, rui, ['H1']);
    await env.FILES.put('perfil/' + rui.id + '/' + 'b'.repeat(32), imagem(JPEG));
    await purgeAccount(env, rui.id);
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + ana.id + '/' + ana.foto], 'a da Ana fica');
    assert.deepEqual({ ...(await linha(env, rui)) }, { foto_versao: null, foto_origem: null });
    assert.equal(await ve(env, ana, rui), false);
  });

  test('uma foto que sobe enquanto a conta se apaga não fica para trás', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    const list = env.FILES.list.bind(env.FILES);
    let subiu = null;
    env.FILES.list = async (o) => {
      const r = await list(o);
      if (!subiu) { subiu = 'a subir'; subiu = await guardarFoto(env, ana.id, imagem(PNG), 'image/png', 'propria'); }
      return r;
    };
    await purgeAccount(env, ana.id);
    assert.match(subiu, /^[a-f0-9]{32}$/, 'a subida entrou no meio e foi aceite');
    assert.deepEqual([...env.FILES.m.keys()], [], 'e a imagem saiu na mesma');
    assert.deepEqual({ ...(await linha(env, ana)) }, { foto_versao: null, foto_origem: null });
  });

  test('a varredura dos anexos não lhe toca', async () => {
    const env = ambiente();
    const ana = await comFoto(env, 'Ana');
    await env.FILES.put('f_velho', imagem(JPEG));
    await env.DB.prepare("INSERT INTO files (id, owner_id, house_id, name, type, size, created_at) VALUES ('f_velho', ?, 'H9', 'a', 'image/jpeg', 1, 1)").bind(ana.id).run();
    assert.equal(await varrerAnexos(env, Date.now() + 400 * 86400000), 1, 'a varredura correu mesmo');
    assert.deepEqual([...env.FILES.m.keys()], ['perfil/' + ana.id + '/' + ana.foto]);
  });
});
