// As fotografias num cartão (scripts/kanban.mjs resolver --foto e comentar
// --foto): cada imagem entra como anexo assinado pelo Claude, com as regras dos
// anexos da equipa (o tipo lido dos bytes, 10 MB, o teto do cartão), e é tudo
// ou nada: uma que falhe a meio não deixa o cartão resolvido nem o comentário
// escrito, e tira do R2 as que já tinham ido. O script corre contra o esquema
// verdadeiro (SQLite com as migrações), e as rotas do back office e da pílula
// leem o que ele deixou. No fim, o próprio programa corre com um wrangler
// falso, para se verem os argumentos que chegam ao R2 do dev.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { chamar, corpoDe, MASTER } from './lib/equipa.js';
import { principal, lerArgumentos, textoDoFicheiro, confereAlvo, confereFoto, ErroKanban } from '../scripts/kanban.mjs';
import { MAX_ANEXO, TETO_ANEXOS_CARTAO } from '../worker/src/lib/kanban.js';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
// a mesma imagem com um byte a mais no fim: outra, para o que a distingue pelos bytes
const PNG2 = Buffer.concat([PNG, Buffer.from([1])]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46]);
const FICHEIROS = { 'a.png': PNG, 'b.png': PNG2, 'c.jpg': JPG, 'vazio.png': Buffer.alloc(0), 'engana.png': Buffer.from('isto é texto'),
  'grande.png': Buffer.concat([PNG, Buffer.alloc(MAX_ANEXO)]), 'outra/a.png': PNG2 };
const RESOLVER = ['resolver', 'KAN-5', '--nota', 'Feito.', '--sem-commit'];

/* Um ambiente do worker com cartões, e o script a correr sobre a mesma base e o mesmo R2.
   Recebe: nada.
   Devolve: {env, db, r2, passos, corre} — passos é a ordem do que tocou no R2
   e na base; corre(argv, trocas) dá {codigo, out, err}. */
function banca() {
  const env = ambiente(), db = env.DB._db, r2 = env.FILES.m, passos = [];
  let relogio = 1000000, seq = 0;
  const corre = (argv, trocas = {}) => {
    let out = '', err = '';
    const bem = { status: 0, stdout: '', stderr: '' };
    const codigo = principal(argv, Object.assign({
      agora: () => (relogio += 1000), uuid: () => 'u-' + String(++seq).padStart(5, '0'),
      ler: (a, sql) => sql.map((s) => db.prepare(s).all()),
      escrever: (a, sql) => {
        passos.push('base');
        db.exec('BEGIN');
        try { db.exec(textoDoFicheiro(sql, 'teste')); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
      },
      lerBytes: (f) => { if (!FICHEIROS[f]) throw new Error('ENOENT'); return FICHEIROS[f]; },
      enviar: (a, chave, bytes, tipo) => { confereAlvo(a); passos.push('envia ' + tipo); r2.set(chave, new Uint8Array(bytes)); return bem; },
      apagar: (a, chave) => { confereAlvo(a); passos.push('apaga'); r2.delete(chave); return bem; },
    }, trocas), { out: (x) => { out += x; }, err: (x) => { err += x; } });
    return { codigo, out, err };
  };
  return { env, db, r2, passos, corre };
}

// Recebe: db; numero; coluna; extra (opcional) — colunas a mais.
// Devolve: nada; insere o KAN-N.
function poeCartao(db, numero, coluna, extra = {}) {
  const l = Object.assign({ id: 'k' + numero, numero, titulo: 'Cartão ' + numero, coluna_id: coluna, posicao: numero, relator_id: 'claude', created_at: 1, updated_at: 1 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO kanban_cartoes (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
}
const anexosDe = (db) => db.prepare('SELECT cartao_id, nome, tipo, tamanho, autor_id, autor_nome, comentario_id FROM kanban_anexos ORDER BY created_at, id').all().map((r) => ({ ...r }));
// tudo o que o comando podia ter mudado num cartão, para provar que não mudou
const retrato = (db) => JSON.stringify(['kanban_cartoes', 'kanban_comentarios', 'kanban_anexos', 'kanban_historico', 'audit_log'].map((t) => db.prepare('SELECT * FROM ' + t).all()));

describe('KAN-497: a --foto na linha de comandos', () => {
  test('o nome vem antes do «=», ou é o do ficheiro; um caminho com «=» continua a ser um caminho', () => {
    assert.deepEqual(confereFoto('depois-384-claro=C:\\fotos\\x.png'), { nome: 'depois-384-claro', ficheiro: 'C:\\fotos\\x.png' });
    assert.deepEqual(confereFoto('C:/fotos/depois.png'), { nome: 'depois.png', ficheiro: 'C:/fotos/depois.png' });
    assert.deepEqual(confereFoto('./a=b.png'), { nome: 'a=b.png', ficheiro: './a=b.png' });
    for (const mau of ['', '  ', 'nome=', '=x.png']) assert.throws(() => confereFoto(mau), (e) => e instanceof ErroKanban && e.codigo === 2, mau);
  });

  test('repete-se no resolver e no comentar, e os outros comandos não a aceitam', () => {
    const r = lerArgumentos(RESOLVER.concat(['--foto', 'um=a.png', '--foto=dois=b.png']));
    assert.deepEqual(r.fotos, [{ nome: 'um', ficheiro: 'a.png' }, { nome: 'dois', ficheiro: 'b.png' }]);
    assert.equal(lerArgumentos(['comentar', 'KAN-5', '--texto', 'Olá', '--foto', 'a.png']).fotos.length, 1);
    assert.deepEqual(lerArgumentos(RESOLVER).fotos, []);
    assert.throws(() => lerArgumentos(['mover', 'KAN-5', 'a-fazer', '--foto', 'a.png']), /não aceita a opção --foto/);
  });
});

describe('KAN-497: resolver com imagens', () => {
  test('as imagens vão ao R2 antes da base, ficam no cartão assinadas pelo Claude, e o cartão vai a Human Tests', () => {
    const { db, r2, passos, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    const r = corre(RESOLVER.concat(['--foto', 'depois-384-claro=a.png', '--foto', 'c.jpg']));
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /\nCom 2 imagens: «depois-384-claro», «c\.jpg»\.\n$/);
    assert.deepEqual(passos, ['envia image/png', 'envia image/jpeg', 'base']);
    assert.deepEqual(anexosDe(db), [
      { cartao_id: 'k5', nome: 'depois-384-claro', tipo: 'image/png', tamanho: PNG.length, autor_id: 'claude', autor_nome: 'Claude', comentario_id: null },
      { cartao_id: 'k5', nome: 'c.jpg', tipo: 'image/jpeg', tamanho: JPG.length, autor_id: 'claude', autor_nome: 'Claude', comentario_id: null },
    ]);
    const chaves = db.prepare('SELECT id, chave FROM kanban_anexos').all();
    assert.ok(chaves.every((a) => a.chave === 'kanban/k5/' + a.id && r2.has(a.chave)), 'a chave é a das rotas, e o ficheiro está lá');
    assert.equal(db.prepare("SELECT coluna_id FROM kanban_cartoes WHERE id = 'k5'").get().coluna_id, 'human-tests');
    assert.deepEqual(db.prepare("SELECT depois FROM kanban_historico WHERE campo = 'anexo' ORDER BY id").all().map((h) => h.depois), ['depois-384-claro', 'c.jpg']);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE acao = 'kanban.anexar' AND alvo = 'KAN-5'").get().n, 2);
  });

  test('a segunda imagem não chega ao R2: a primeira sai de lá, e o cartão fica tal e qual', () => {
    for (const como of ['status', 'rebenta']) {
      const { db, r2, passos, corre } = banca();
      poeCartao(db, 5, 'auto-tests');
      const antes = retrato(db);
      let n = 0;
      const r = corre(RESOLVER.concat(['--foto', 'um=a.png', '--foto', 'dois=b.png', '--foto', 'tres=c.jpg']), {
        enviar: (a, chave, bytes) => {
          if (++n === 2) { if (como === 'rebenta') throw new Error('sem rede'); return { status: 1, stdout: '', stderr: '✘ [ERROR] fetch failed' }; }
          r2.set(chave, new Uint8Array(bytes)); return { status: 0, stdout: '', stderr: '' };
        } });
      assert.equal(r.codigo, 1, como);
      assert.match(r.err, /^kanban: A imagem «dois» não chegou ao R2, e não mexi no KAN-5: /, como);
      assert.equal(n, 2, 'a terceira já não se tenta');
      assert.ok(!passos.includes('base'), como);
      assert.equal(retrato(db), antes, como);
      assert.equal(r2.size, 0, como);
    }
  });

  test('o que não se consegue apagar do R2 diz-se pela chave', () => {
    const { db, r2, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    const r = corre(RESOLVER.concat(['--foto', 'a.png', '--foto', 'b.png']), {
      enviar: (a, chave, bytes) => { if (r2.size) return { status: 1, stdout: '', stderr: 'caiu' }; r2.set(chave, bytes); return { status: 0, stdout: '', stderr: '' }; },
      apagar: () => ({ status: 1, stdout: '', stderr: 'caiu' }) });
    assert.equal(r.codigo, 1);
    assert.ok(r.err.includes('No R2 podem ter ficado ' + [...r2.keys()][0]), r.err);
  });

  test('a base recusa a escrita: as imagens saem do R2 e nada fica escrito', () => {
    const { db, r2, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    const antes = retrato(db);
    const r = corre(RESOLVER.concat(['--foto', 'a.png']), { escrever: () => { throw new ErroKanban('A base caiu.'); } });
    assert.equal(r.codigo, 1);
    assert.match(r.err, /^kanban: A base caiu\.\n$/);
    assert.equal(r2.size, 0);
    assert.equal(retrato(db), antes);
  });

  test('a escrita pegou mas a resposta perdeu-se, ou a base não responde: as imagens não se apagam, e diz-se', () => {
    const um = banca();
    poeCartao(um.db, 5, 'auto-tests');
    const r = um.corre(RESOLVER.concat(['--foto', 'a.png']), { escrever: (a, sql) => { um.db.exec(textoDoFicheiro(sql, 't')); throw new ErroKanban('Sem resposta.'); } });
    assert.equal(r.codigo, 1);
    assert.match(r.err, /As imagens ficaram no R2: a base já as conhece\. Vê o KAN-5 com o ver antes de repetir/);
    assert.equal(um.r2.size, 1, 'um anexo que a base conhece nunca fica sem ficheiro');
    const dois = banca();
    poeCartao(dois.db, 5, 'auto-tests');
    let caiu = false;
    const s = dois.corre(RESOLVER.concat(['--foto', 'a.png']), { escrever: () => { caiu = true; throw new ErroKanban('Sem rede.'); },
      ler: (a, sql) => { if (caiu) throw new ErroKanban('Sem rede.'); return sql.map((x) => dois.db.prepare(x).all()); } });
    assert.match(s.err, /a base não respondeu/);
    assert.equal(dois.r2.size, 1);
  });

  test('uma imagem que não serve recusa tudo antes de chegar à base, com todas as razões', () => {
    const nada = () => assert.fail('não devia chegar à base nem ao R2');
    const { corre } = banca();
    const r = corre(RESOLVER.concat(['--foto', 'a.png', '--foto', 'falta=nao-ha.png', '--foto', 'vazio.png', '--foto', 'engana.png', '--foto', 'grande.png', '--foto', 'outra/a.png']),
      { ler: nada, escrever: nada, enviar: nada });
    assert.equal(r.codigo, 2);
    assert.match(r.err, /não mexi em nada/);
    for (const re of [/«falta» \(nao-ha\.png\): não se consegue ler/, /«vazio\.png».*está vazio/, /«engana\.png».*não é uma imagem PNG, JPEG nem WebP/, /«grande\.png».*passa dos 10 MB/, /«a\.png» \(outra\/a\.png\): já há outra com esse nome/]) {
      assert.match(r.err, re);
    }
    assert.doesNotMatch(r.err, /- «a\.png» \(a\.png\)/, 'a que serve não vem na lista');
  });

  test('resolver outra vez não repete a mesma imagem, nem com outro nome; uma nova entra', () => {
    const { db, r2, passos, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    assert.equal(corre(RESOLVER.concat(['--foto', 'um=a.png', '--foto', 'igual=a.png'])).codigo, 0);
    assert.equal(anexosDe(db).length, 1, 'a mesma dada duas vezes conta uma');
    assert.equal(corre(['reabrir', 'KAN-5']).codigo, 0);
    passos.length = 0;
    const r = corre(RESOLVER.concat(['--foto', 'um-outra-vez=a.png', '--foto', 'dois=b.png']));
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /\nCom 1 imagem: «dois»\.\nJá lá estava, e não se repetiu: «um-outra-vez»\.\n$/);
    assert.deepEqual(passos, ['envia image/png', 'base']);
    assert.deepEqual(anexosDe(db).map((a) => a.nome), ['um', 'dois']);
    assert.equal(r2.size, 2);
  });

  test('contam para o teto do cartão: as que não cabem recusam tudo', () => {
    const { db, r2, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    for (let i = 0; i < TETO_ANEXOS_CARTAO - 1; i++) db.prepare("INSERT INTO kanban_anexos (id, cartao_id, chave, nome, tipo, tamanho, autor_id, created_at) VALUES (?, 'k5', 'kanban/k5/x', 'x', 'image/png', 1, 'm1', 1)").run('x' + i);
    const antes = retrato(db);
    const r = corre(RESOLVER.concat(['--foto', 'a.png', '--foto', 'b.png']));
    assert.equal(r.codigo, 1);
    assert.match(r.err, /O KAN-5 tem 49 anexos e leva até 50: não cabem mais 2\. Não mexi no cartão\./);
    assert.equal(retrato(db), antes);
    assert.equal(r2.size, 0);
    assert.equal(corre(RESOLVER.concat(['--foto', 'a.png'])).codigo, 0, 'uma ainda cabe');
  });

  test('num cartão com subtickets, as imagens ficam no pai', () => {
    const { db, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    const r = corre(RESOLVER.concat(['--teste', 'Um :: 1. a 2. b', '--teste', 'Dois :: 1. c 2. d', '--sem-provas', 'um teste do próprio script', '--foto', 'a.png']));
    assert.equal(r.codigo, 0, r.err);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM kanban_cartoes WHERE pai_id = 'k5'").get().n, 2);
    assert.deepEqual(anexosDe(db).map((a) => a.cartao_id), ['k5']);
  });
});

describe('KAN-497: comentar com imagens', () => {
  test('o comentário e as imagens entram juntos, e as imagens são dele', () => {
    const { db, passos, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    const r = corre(['comentar', 'KAN-5', '--texto', 'Vou fazer assim:', '--foto', 'maqueta=a.png', '--foto', 'b.png']);
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /^Comentário escrito no KAN-5 .+\nCom 2 imagens: «maqueta», «b\.png»\.\n$/);
    assert.deepEqual(passos, ['envia image/png', 'envia image/png', 'base']);
    const c = db.prepare('SELECT id, texto FROM kanban_comentarios').all();
    assert.deepEqual(c.map((x) => x.texto), ['Vou fazer assim:']);
    assert.deepEqual(anexosDe(db).map((a) => [a.nome, a.comentario_id]), [['maqueta', c[0].id], ['b.png', c[0].id]]);
    assert.equal(db.prepare("SELECT coluna_id FROM kanban_cartoes WHERE id = 'k5'").get().coluna_id, 'auto-tests', 'o cartão não muda de coluna');
  });

  test('uma imagem que falha não deixa o comentário escrito', () => {
    const { db, r2, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    const antes = retrato(db);
    const r = corre(['comentar', 'KAN-5', '--texto', 'Vou fazer assim:', '--foto', 'a.png', '--foto', 'b.png'], {
      enviar: (a, chave, bytes) => { if (r2.size) return { status: 1, stdout: '', stderr: 'caiu' }; r2.set(chave, bytes); return { status: 0, stdout: '', stderr: '' }; } });
    assert.equal(r.codigo, 1);
    assert.match(r.err, /«b\.png» não chegou ao R2, e não mexi no KAN-5/);
    assert.equal(retrato(db), antes);
    assert.equal(r2.size, 0);
  });
});

describe('KAN-497: o back office e a pílula mostram o que o script deixou', () => {
  test('o cartão traz as imagens e serve os bytes delas; as do comentário vêm com ele', async () => {
    const { env, db, corre } = banca();
    poeCartao(db, 5, 'auto-tests');
    assert.equal(corre(['comentar', 'KAN-5', '--texto', 'Vou fazer assim:', '--foto', 'maqueta=b.png']).codigo, 0);
    assert.equal(corre(RESOLVER.concat(['--foto', 'depois=a.png'])).codigo, 0);
    const bo = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/kanban/cartoes/KAN-5'));
    assert.deepEqual(bo.anexos.map((a) => [a.nome, a.autor.nome, !!a.comentario_id]).sort(), [['depois', 'Claude', false], ['maqueta', 'Claude', true]]);
    const img = await chamar(env, MASTER, 'GET', bo.anexos.find((a) => a.nome === 'depois').url);
    assert.equal(img.headers.get('Content-Type'), 'image/png');
    assert.equal(img.headers.get('Content-Disposition'), null, 'abre no sítio');
    const ana = await conta(env, 'Ana');
    const p = await resp(pedir(env, ana, '/api/qa/KAN-5/comentarios'));
    assert.equal(p.status, 200, JSON.stringify(p));
    assert.deepEqual(p.anexos.map((a) => [a.nome, a.imagem]), [['depois', true]]);
    assert.deepEqual(p.comentarios.find((c) => /Vou fazer/.test(c.texto)).anexos.map((a) => a.nome), ['maqueta']);
    const q = await pedir(env, ana, '/api/qa/KAN-5/anexos/' + p.anexos[0].id);
    assert.deepEqual(Buffer.from(await q.arrayBuffer()), PNG);
  });
});

// Um wrangler de faz-de-conta: escreve os argumentos de cada chamada e responde
// com a base SQLite e a pasta do R2 que o teste lhe deu, sem rede nenhuma.
const WRANGLER_FALSO = `
const fs = require('fs'), path = require('path');
const { DatabaseSync } = require('node:sqlite');
const a = process.argv.slice(2), D = process.env.FALSO, val = (o) => a[a.indexOf(o) + 1];
fs.appendFileSync(path.join(D, 'chamadas.jsonl'), JSON.stringify(a) + '\\n');
if (a[0] === 'd1' && a[1] === 'list') { console.log(JSON.stringify([{ name: 'gestor-imobiliario-dev', uuid: '00000000-0000-4000-8000-000000000000' }])); process.exit(0); }
if (a[0] === 'd1') {
  const db = new DatabaseSync(path.join(D, 'base.sqlite'));
  if (a.includes('--file')) { db.exec('BEGIN'); db.exec(fs.readFileSync(val('--file'), 'utf8')); db.exec('COMMIT'); console.log('[{"results":[],"success":true}]'); process.exit(0); }
  const sql = val('--command').split(/;\\s*(?=SELECT|$)/).filter((s) => s.trim());
  console.log(JSON.stringify(sql.map((s) => ({ results: db.prepare(s).all(), success: true }))));
  process.exit(0);
}
if (a[0] === 'r2') {
  const f = path.join(D, 'r2', a[3].replace(/\\//g, '_'));
  if (a[2] === 'put') {
    if (process.env.FALHA_NO && fs.readdirSync(path.join(D, 'r2')).length + 1 >= Number(process.env.FALHA_NO)) { console.error('X [ERROR] fetch failed'); process.exit(1); }
    fs.copyFileSync(val('--file'), f);
  } else if (a[2] === 'delete') fs.rmSync(f, { force: true });
  process.exit(0);
}
process.exit(9);
`;

describe('KAN-497: o programa inteiro, com um wrangler falso no lugar do verdadeiro', () => {
  // Recebe: nada. Devolve: {pasta, db, corre, chamadas, noR2} — uma cópia do script com o wrangler falso ao lado.
  function oficina() {
    const pasta = mkdtempSync(path.join(os.tmpdir(), 'kanban-fotos-'));
    mkdirSync(path.join(pasta, 'scripts'));
    readdirSync(path.join(RAIZ, 'scripts')).filter((f) => f.endsWith('.mjs')).forEach((f) => writeFileSync(path.join(pasta, 'scripts', f), readFileSync(path.join(RAIZ, 'scripts', f))));
    mkdirSync(path.join(pasta, 'worker/src/lib'), { recursive: true });
    readdirSync(path.join(RAIZ, 'worker/src/lib')).filter((f) => f.endsWith('.js')).forEach((f) => writeFileSync(path.join(pasta, 'worker/src/lib', f), readFileSync(path.join(RAIZ, 'worker/src/lib', f))));
    writeFileSync(path.join(pasta, 'wrangler.toml'), readFileSync(path.join(RAIZ, 'wrangler.toml')));
    writeFileSync(path.join(pasta, 'package.json'), '{"type":"module"}');
    const bin = path.join(pasta, 'node_modules/wrangler/bin');
    mkdirSync(bin, { recursive: true });
    writeFileSync(path.join(pasta, 'node_modules/wrangler/package.json'), '{"type":"commonjs"}');
    writeFileSync(path.join(bin, 'wrangler.js'), WRANGLER_FALSO);
    mkdirSync(path.join(pasta, 'r2'));
    mkdirSync(path.join(pasta, 'tmp'));
    writeFileSync(path.join(pasta, 'foto.png'), PNG);
    writeFileSync(path.join(pasta, 'outra foto.png'), PNG2);
    const db = new DatabaseSync(path.join(pasta, 'base.sqlite'));
    readdirSync(path.join(RAIZ, 'migrations')).filter((f) => f.endsWith('.sql')).sort().forEach((f) => db.exec(readFileSync(path.join(RAIZ, 'migrations', f), 'utf8')));
    poeCartao(db, 5, 'auto-tests');
    // a pasta temporária é a desta oficina: o wrangler.toml que o script lá escreve nunca é o de um comando a sério
    const env = Object.assign({}, process.env, { FALSO: pasta, TMPDIR: path.join(pasta, 'tmp'), TEMP: path.join(pasta, 'tmp'), TMP: path.join(pasta, 'tmp'), NODE_NO_WARNINGS: '1' });
    return { pasta, db,
      corre: (argv, extra) => spawnSync(process.execPath, [path.join(pasta, 'scripts/kanban.mjs')].concat(argv), { encoding: 'utf8', cwd: pasta, env: Object.assign({}, env, extra || {}) }),
      chamadas: () => readFileSync(path.join(pasta, 'chamadas.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)),
      noR2: () => readdirSync(path.join(pasta, 'r2')),
      fecha: () => { db.close(); rmSync(pasta, { recursive: true, force: true }); } };
  }

  test('o envio vai ao bucket do dev, com --remote, o ficheiro e o tipo; e os bytes chegam inteiros', () => {
    const o = oficina();
    try {
      const r = o.corre(RESOLVER.concat(['--foto', 'depois=foto.png', '--foto', 'outra foto.png']));
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, /no dev \(gestor-imobiliario-dev\)[\s\S]*Com 2 imagens: «depois», «outra foto\.png»\./);
      const puts = o.chamadas().filter((a) => a[0] === 'r2');
      assert.equal(puts.length, 2);
      const chaves = o.db.prepare('SELECT chave FROM kanban_anexos ORDER BY created_at').all().map((l) => l.chave);
      puts.forEach((a, i) => {
        assert.deepEqual(a.slice(0, 4), ['r2', 'object', 'put', 'gestor-imobiliario-dev/' + chaves[i]]);
        assert.ok(a.includes('--remote') && a.includes('-c') && !a.includes('--local'), a.join(' '));
        assert.equal(a[a.indexOf('--content-type') + 1], 'image/png');
      });
      assert.ok(readFileSync(path.join(o.pasta, 'r2', ('gestor-imobiliario-dev/' + chaves[0]).replace(/\//g, '_'))).equals(PNG));
      assert.deepEqual(readdirSync(path.join(o.pasta, 'tmp', 'rendorium-kanban')).filter((f) => f.startsWith('foto-')), [], 'não ficam cópias na pasta temporária');
    } finally { o.fecha(); }
  });

  test('a segunda falha no R2: a primeira apaga-se, e a base não muda', () => {
    const o = oficina();
    try {
      const r = o.corre(RESOLVER.concat(['--foto', 'foto.png', '--foto', 'outra foto.png']), { FALHA_NO: '2' });
      assert.equal(r.status, 1, r.stdout);
      assert.match(r.stderr, /^kanban: A imagem «outra foto\.png» não chegou ao R2, e não mexi no KAN-5/);
      assert.deepEqual(o.noR2(), []);
      assert.ok(!o.chamadas().some((a) => a[0] === 'd1' && a.includes('--file')), 'nenhuma escrita na base');
      assert.equal(o.db.prepare('SELECT coluna_id FROM kanban_cartoes').get().coluna_id, 'auto-tests');
      assert.equal(o.db.prepare('SELECT COUNT(*) AS n FROM kanban_comentarios').get().n, 0);
    } finally { o.fecha(); }
  });
});
