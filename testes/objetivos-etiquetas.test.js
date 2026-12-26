// As etiquetas dos objetivos (KAN-556), no servidor: cada objetivo leva as
// suas, com as regras das etiquetas do kanban (minúsculas, os espaços a hífen,
// até 40 caracteres cada e 20 por objetivo, sem caracteres de controlo, por
// ordem); criar e editar levam-nas, o objetivo e a lista devolvem-nas, e a
// lista devolve também as já usadas — as dos objetivos que a pessoa vê (as
// suas; ao master, as de todos), pela regra «cada um vê os seus», sem outra
// leitura. O rasto diz que as etiquetas mudaram, nunca quais. Os ecrãs estão
// em objetivos-cliente.test.js.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ambiente, auditoria } from './lib/api.js';
import { chamar, corpoDe, MASTER, DEV, ADMIN } from './lib/equipa.js';
import { etiquetaNormal, etiquetasValidas, lerEtiquetas, MAX_ETIQUETA, MAX_ETIQUETAS } from '../worker/src/lib/objetivos.js';

const O = '/api/equipa/objetivos';

// Recebe: env; eu; method; path; corpo (opcional). Devolve: promessa de {status, ...o JSON}.
const ir = async (env, eu, method, path, corpo) => corpoDe(await chamar(env, eu, method, path, corpo));

// Recebe: env. Devolve: as linhas dos objetivos na base da equipa, com as etiquetas como estão guardadas.
const guardadas = (env) => env.EQUIPA_DB._db.prepare('SELECT id, etiquetas FROM objetivos ORDER BY created_at, id').all().map((r) => ({ ...r }));

/* Recebe: fn — uma função que deve lançar a recusa da lib.
   Devolve: a recusa ({status, frase, campo}). */
function recusaDe(fn) {
  try { fn(); } catch (e) { return e.recusa; }
  assert.fail('não recusou');
}

describe('as regras das etiquetas (lib/objetivos.js)', () => {
  test('normaliza como o kanban: minúsculas, os espaços e as vírgulas a hífen, sem repetidas e por ordem', () => {
    assert.equal(etiquetaNormal('  Redes Sociais  '), 'redes-sociais');
    assert.equal(etiquetaNormal('IOS,android'), 'ios-android');
    assert.equal(etiquetaNormal('Divulgação'), 'divulgação', 'os acentos ficam');
    assert.equal(etiquetaNormal('a\tb\nc'), 'a-b-c', 'as quebras são espaços');
    assert.deepEqual(etiquetasValidas(['ios', 'Divulgação', ' IOS ', '', '   ', 'app store']), ['app-store', 'divulgação', 'ios']);
    assert.deepEqual(etiquetasValidas(null), []);
    assert.deepEqual(etiquetasValidas(undefined), []);
    assert.deepEqual(etiquetasValidas([]), []);
  });

  test('recusa no campo etiquetas: o que não é lista, o que não é texto, as longas, as de controlo e a 21.ª', () => {
    assert.deepEqual(recusaDe(() => etiquetasValidas('ios')), { status: 400, frase: 'As etiquetas vão numa lista.', campo: 'etiquetas' });
    assert.deepEqual(recusaDe(() => etiquetasValidas([1])), { status: 400, frase: 'Cada etiqueta é um texto.', campo: 'etiquetas' });
    assert.deepEqual(recusaDe(() => etiquetasValidas(['x'.repeat(MAX_ETIQUETA + 1)])),
      { status: 400, frase: 'Uma etiqueta tem até 40 caracteres.', campo: 'etiquetas' });
    assert.deepEqual(etiquetasValidas(['x'.repeat(MAX_ETIQUETA)]), ['x'.repeat(40)], 'a de 40 passa');
    for (const m of ['a\u0001b', 'a\u007fb', 'a\u0085b', 'a‮b', 'a​b', 'a⁦b']) {
      assert.match(recusaDe(() => etiquetasValidas([m])).frase, /caracteres de controlo/, JSON.stringify(m));
    }
    const vinte = Array.from({ length: MAX_ETIQUETAS }, (_, i) => 'e' + String(i).padStart(2, '0'));
    assert.equal(etiquetasValidas(vinte.concat(['E00', 'e01'])).length, 20, 'as repetidas não contam');
    assert.deepEqual(recusaDe(() => etiquetasValidas(vinte.concat(['mais']))), { status: 400, frase: 'Um objetivo leva até 20 etiquetas.', campo: 'etiquetas' });
  });

  test('lê o que está guardado sem confiar nele', () => {
    assert.deepEqual(lerEtiquetas('["a","b"]'), ['a', 'b']);
    for (const mau of [null, undefined, '', 'não é json', '{"a":1}', '[1,null,""]', 7]) assert.deepEqual(lerEtiquetas(mau), [], String(mau));
    assert.deepEqual(lerEtiquetas('["a",2,"b"]'), ['a', 'b']);
  });

  test('a migração junta uma coluna com valor de omissão, sem mexer no que lá está', () => {
    const sql = readFileSync(new URL('../migrations-equipa/0002_objetivos_etiquetas.sql', import.meta.url), 'utf8');
    assert.match(sql, /^ALTER TABLE objetivos ADD COLUMN etiquetas TEXT NOT NULL DEFAULT '\[\]';$/m);
    const env = ambiente();
    env.EQUIPA_DB._db.prepare("INSERT INTO objetivos (id, dono_id, titulo, created_at, updated_at) VALUES ('x', 'd1', 'De antes', 1, 1)").run();
    assert.equal(guardadas(env)[0].etiquetas, '[]', 'um objetivo sem etiquetas guarda a lista vazia');
  });
});

describe('as rotas com as etiquetas', () => {
  test('criar leva as etiquetas normalizadas e por ordem; o objetivo e a lista devolvem-nas; o rasto diz o campo, não as etiquetas', async () => {
    const env = ambiente();
    const r = await ir(env, DEV, 'POST', O, { titulo: 'Lançar no iOS', etiquetas: ['iOS', 'Divulgação', 'app store'] });
    assert.equal(r.status, 201, JSON.stringify(r));
    assert.deepEqual(r.objetivo.etiquetas, ['app-store', 'divulgação', 'ios']);
    assert.deepEqual(guardadas(env).map((g) => g.etiquetas), ['["app-store","divulgação","ios"]']);
    assert.deepEqual((await ir(env, DEV, 'GET', O + '/' + r.objetivo.id)).objetivo.etiquetas, ['app-store', 'divulgação', 'ios']);
    const lista = await ir(env, DEV, 'GET', O);
    assert.deepEqual(lista.objetivos[0].etiquetas, ['app-store', 'divulgação', 'ios']);
    assert.deepEqual(lista.etiquetas, ['app-store', 'divulgação', 'ios']);
    const a = await auditoria(env);
    assert.equal(a.length, 1);
    assert.equal(a[0].detalhe, 'campos=titulo,etiquetas');
    assert.ok(!JSON.stringify(a).includes('divulga'), 'as etiquetas não vão para o rasto');
    const sem = await ir(env, DEV, 'POST', O, { titulo: 'Sem etiquetas' });
    assert.deepEqual(sem.objetivo.etiquetas, []);
    assert.equal((await auditoria(env)).at(-1).detalhe, 'campos=titulo');
  });

  test('uma recusa não cria nada: fica ao lado do campo etiquetas', async () => {
    const env = ambiente();
    for (const etiquetas of ['ios', [3], ['a\u0001'], ['x'.repeat(41)], Array.from({ length: 21 }, (_, i) => 't' + i)]) {
      const r = await ir(env, DEV, 'POST', O, { titulo: 'Recusado', etiquetas });
      assert.equal(r.status, 400, JSON.stringify(etiquetas));
      assert.equal(r.campo, 'etiquetas');
    }
    assert.deepEqual(guardadas(env), []);
    assert.deepEqual(await auditoria(env), []);
  });

  test('editar troca a lista inteira; a mesma lista (noutra ordem ou forma) não escreve; [] e null tiram-nas', async () => {
    const env = ambiente();
    const o = (await ir(env, DEV, 'POST', O, { titulo: 'Um', etiquetas: ['ios'] })).objetivo;
    const p = await ir(env, DEV, 'PATCH', O + '/' + o.id, { etiquetas: ['Android', 'ios'] });
    assert.equal(p.status, 200);
    assert.deepEqual(p.objetivo.etiquetas, ['android', 'ios']);
    assert.equal((await auditoria(env)).at(-1).detalhe, 'campos=etiquetas');
    const antes = (await auditoria(env)).length;
    const igual = await ir(env, DEV, 'PATCH', O + '/' + o.id, { etiquetas: ['IOS', ' android'] });
    assert.deepEqual(igual.objetivo.etiquetas, ['android', 'ios']);
    assert.equal((await auditoria(env)).length, antes, 'sem mudança, sem rasto nem escrita');
    const titulo = await ir(env, DEV, 'PATCH', O + '/' + o.id, { titulo: 'Outro' });
    assert.deepEqual(titulo.objetivo.etiquetas, ['android', 'ios'], 'sem o campo, ficam como estavam');
    assert.deepEqual((await ir(env, DEV, 'PATCH', O + '/' + o.id, { etiquetas: [] })).objetivo.etiquetas, []);
    await ir(env, DEV, 'PATCH', O + '/' + o.id, { etiquetas: ['a'] });
    assert.deepEqual((await ir(env, DEV, 'PATCH', O + '/' + o.id, { etiquetas: null })).objetivo.etiquetas, []);
    const mau = await ir(env, DEV, 'PATCH', O + '/' + o.id, { titulo: 'Não muda', etiquetas: ['ok', 'x'.repeat(41)] });
    assert.equal(mau.status, 400);
    assert.equal(mau.campo, 'etiquetas');
    assert.equal((await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo.titulo, 'Outro', 'a recusa não deixa nada a meio');
  });

  test('as etiquetas já usadas são as dos objetivos que a pessoa vê: as suas; ao master, as de todos; nunca as de um removido', async () => {
    const env = ambiente();
    await ir(env, DEV, 'POST', O, { titulo: 'Da Dina', etiquetas: ['ios', 'divulgação'] });
    await ir(env, DEV, 'POST', O, { titulo: 'Também da Dina', etiquetas: ['ios'] });
    await ir(env, ADMIN, 'POST', O, { titulo: 'Da Ana', etiquetas: ['contas', 'segredo-da-ana'] });
    const removido = (await ir(env, DEV, 'POST', O, { titulo: 'Removido', etiquetas: ['antiga'] })).objetivo;
    await ir(env, DEV, 'DELETE', O + '/' + removido.id);
    const dina = await ir(env, DEV, 'GET', O);
    assert.deepEqual(dina.etiquetas, ['divulgação', 'ios']);
    assert.ok(!JSON.stringify(dina).includes('segredo-da-ana'), 'as da Ana não chegam à Dina');
    assert.deepEqual((await ir(env, ADMIN, 'GET', O)).etiquetas, ['contas', 'segredo-da-ana']);
    assert.deepEqual((await ir(env, MASTER, 'GET', O)).etiquetas, ['contas', 'divulgação', 'ios', 'segredo-da-ana']);
  });

  test('o master edita as etiquetas do objetivo de outra pessoa; quem não é dono não chega lá', async () => {
    const env = ambiente();
    const o = (await ir(env, DEV, 'POST', O, { titulo: 'Da Dina' })).objetivo;
    assert.deepEqual((await ir(env, MASTER, 'PATCH', O + '/' + o.id, { etiquetas: ['rever'] })).objetivo.etiquetas, ['rever']);
    assert.equal((await ir(env, ADMIN, 'PATCH', O + '/' + o.id, { etiquetas: ['minha'] })).status, 404);
    assert.deepEqual(guardadas(env).map((g) => g.etiquetas), ['["rever"]']);
  });

  test('uma coluna estragada à mão não deita a lista abaixo', async () => {
    const env = ambiente();
    const o = (await ir(env, DEV, 'POST', O, { titulo: 'Um', etiquetas: ['ios'] })).objetivo;
    env.EQUIPA_DB._db.prepare("UPDATE objetivos SET etiquetas = 'não é json' WHERE id = ?").run(o.id);
    const l = await ir(env, DEV, 'GET', O);
    assert.equal(l.status, 200);
    assert.deepEqual(l.objetivos[0].etiquetas, []);
    assert.deepEqual(l.etiquetas, []);
  });
});

describe('as etiquetas no script do Claude (scripts/objetivos.mjs)', () => {
  /* Corre um comando do script contra uma base da equipa em SQLite, pelas mesmas guardas.
     Recebe: argv; db — o SQLite da base da equipa.
     Devolve: {codigo, out, err}. */
  async function corre(argv, db) {
    const { principal, confereLeitura } = await import('../scripts/objetivos.mjs');
    let out = '', err = '';
    const deps = {
      ler(a, instrucoes) { confereLeitura(a, instrucoes); return instrucoes.map((s) => db.prepare(s).all()); },
      escrever() { throw new Error('nada se escreve aqui'); },
      agora: () => Date.parse('2026-12-18T10:00:00Z'),
    };
    const codigo = principal(argv, deps, { out: (x) => { out += x; }, err: (x) => { err += x; } });
    return { codigo, out, err };
  }

  test('o ver e os pedidos mostram as etiquetas do objetivo (o contexto do roadmap), em texto e em JSON', async () => {
    const env = ambiente();
    const o = (await ir(env, DEV, 'POST', O, { titulo: 'Lançar no iOS', etiquetas: ['ios', 'divulgação'] })).objetivo;
    await ir(env, DEV, 'POST', O + '/' + o.id + '/pedido', {});
    const db = env.EQUIPA_DB._db;
    const ver = await corre(['ver', o.id.slice(0, 8)], db);
    assert.equal(ver.codigo, 0, ver.err);
    assert.match(ver.out, /\nEtiquetas: divulgação, ios\n/);
    assert.deepEqual(JSON.parse((await corre(['ver', o.id, '--json'], db)).out).objetivo.etiquetas, ['divulgação', 'ios']);
    const pedidos = await corre(['pedidos'], db);
    assert.match(pedidos.out, /\n {4}Etiquetas: divulgação, ios\n/);
    assert.deepEqual(JSON.parse((await corre(['pedidos', '--json'], db)).out).objetivos[0].etiquetas, ['divulgação', 'ios']);
  });

  test('numa base sem a 0002, diz que falta a migração da coluna, com o comando no caso da base isolada', async () => {
    const { mensagemPorMigrar, ALVOS } = await import('../scripts/objetivos.mjs');
    assert.match(mensagemPorMigrar(ALVOS.local, 'objetivos.etiquetas'),
      /^A coluna objetivos\.etiquetas ainda não existe na base isolada \(--local\): falta uma migração de migrations-equipa\/ \(aplica-as com `npx wrangler d1 migrations apply gestor-imobiliario-equipa --local --persist-to /);
    assert.match(mensagemPorMigrar(ALVOS.equipa, 'objetivos.etiquetas'), /na base da equipa .*: falta uma migração de migrations-equipa\/, que chega lá com o próximo deploy do ramo dev\.$/);
  });
});
