// Os objetivos da equipa numa base partilhada (KAN-555): são de cada pessoa da
// equipa, e não de cada ambiente. Os dois back offices leem e escrevem na
// mesma base (a ligação EQUIPA_DB, gestor-imobiliario-equipa): o que alguém
// cria no da produção aparece no do dev, e o rasto continua no audit_log da
// base do ambiente. As migrações dessa base (migrations-equipa/) só
// acrescentam, porque o dev migra a base que a produção usa; o deploy acha a
// base pelo nome e aplica-lhe as migrações nos dois ambientes; o terraform
// adota-a por um import, e o julgamento do plano deixa passar o import e
// continua a recusar uma destruição. O scripts/objetivos.mjs juntar copia os
// objetivos de antes (os da base de cada ambiente) só com SELECT do lado de
// lá e INSERT OR IGNORE do lado de cá, e repete-se sem duplicar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { ambiente, auditoria } from './lib/api.js';
import { baseDeTeste, baseDaEquipa } from './lib/bd.js';
import { chamar, corpoDe, MASTER, DEV } from './lib/equipa.js';
import {
  principal, confereLeitura, confereAlvo, textoDoFicheiro, sqlDaOrigem, sqlJuntar, planoDoJuntar, configRemota, ORIGENS, ALVOS, ErroObjetivos,
} from '../scripts/objetivos.mjs';

const require = createRequire(import.meta.url);
const RAIZ = new URL('../', import.meta.url);
const O = '/api/equipa/objetivos';

// Recebe: rel — o caminho a partir da raiz. Devolve: o texto, com os fins de linha da casa.
const lerTexto = (rel) => readFileSync(new URL(rel, RAIZ), 'utf8').replace(/\r\n/g, '\n');

// Recebe: env; eu; method; path; corpo (opcional). Devolve: promessa de {status, ...o JSON}.
const ir = async (env, eu, method, path, corpo) => corpoDe(await chamar(env, eu, method, path, corpo));

// Recebe: db — o SQLite; tabela. Devolve: quantas linhas tem.
const quantas = (db, tabela) => db.prepare('SELECT COUNT(*) AS n FROM ' + tabela).get().n;

/* ------------------------- as migrações só acrescentam ------------------------- */

const PASTA_EQUIPA = 'migrations-equipa/';
const MIGRACOES_EQUIPA = readdirSync(new URL(PASTA_EQUIPA, RAIZ)).filter((f) => f.endsWith('.sql')).sort();

/* O que uma migração da base da equipa faz que não seja acrescentar: a mesma
   base serve o código do dev antes de ele chegar à produção, por isso nada que
   o código de produção ainda use pode sair ou mudar de forma.
   Recebe: sql — o texto da migração.
   Devolve: a lista do que está mal (vazia quando só acrescenta). */
function oQueNaoAcrescenta(sql) {
  const codigo = sql.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/'(?:[^']|'')*'/g, "''");
  const mal = [];
  if (/\bDROP\b/i.test(codigo)) mal.push('DROP');
  if (/\bRENAME\b/i.test(codigo)) mal.push('RENAME');
  if (/\bALTER\s+TABLE\b(?![^;]*\bADD\s+(?:COLUMN\s+)?\w)/i.test(codigo)) mal.push('ALTER TABLE que não é ADD COLUMN');
  if (/\bALTER\s+COLUMN\b|\bMODIFY\b/i.test(codigo)) mal.push('mudança de tipo');
  if (/\bDELETE\s+FROM\b|\bUPDATE\s+\w+\s+SET\b/i.test(codigo)) mal.push('mexe em linhas');
  for (const m of codigo.matchAll(/\bALTER\s+TABLE\s+\w+\s+ADD\s+(?:COLUMN\s+)?([^;]*)/gi)) {
    if (/\bNOT\s+NULL\b/i.test(m[1]) && !/\bDEFAULT\b/i.test(m[1])) mal.push('coluna NOT NULL sem valor de omissão');
  }
  return mal;
}

describe('as migrações da base da equipa (KAN-555)', () => {
  test('estão numeradas de 0001 em diante, uma a uma, e criam as tabelas dos objetivos com o nome do autor no passo', () => {
    const numeros = MIGRACOES_EQUIPA.map((f) => (/^(\d{4})_[\w-]+\.sql$/.exec(f) || [])[1]);
    assert.deepEqual(numeros, MIGRACOES_EQUIPA.map((f, i) => String(i + 1).padStart(4, '0')), MIGRACOES_EQUIPA.join(', '));
    const db = baseDaEquipa()._db;
    const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((r) => r.name);
    for (const t of ['objetivos', 'objetivos_passos', 'objetivos_ligacoes']) assert.ok(tabelas.includes(t), t);
    assert.ok(!tabelas.includes('audit_log'), 'o rasto não vive aqui: fica na base de cada ambiente');
    const colunas = db.prepare('PRAGMA table_info(objetivos_passos)').all();
    assert.deepEqual(colunas.filter((c) => c.name === 'autor_nome').map((c) => [c.notnull, c.dflt_value]), [[1, "''"]]);
  });

  test('só acrescentam: nem DROP, nem RENAME, nem ALTER que não seja ADD COLUMN', () => {
    assert.ok(MIGRACOES_EQUIPA.length >= 1);
    for (const f of MIGRACOES_EQUIPA) assert.deepEqual(oQueNaoAcrescenta(lerTexto(PASTA_EQUIPA + f)), [], f);
    // e a regra apanha o que diz apanhar
    assert.deepEqual(oQueNaoAcrescenta('DROP TABLE objetivos;'), ['DROP']);
    assert.deepEqual(oQueNaoAcrescenta('ALTER TABLE objetivos RENAME TO metas;'), ['RENAME', 'ALTER TABLE que não é ADD COLUMN']);
    assert.deepEqual(oQueNaoAcrescenta('ALTER TABLE objetivos DROP COLUMN titulo;'), ['DROP', 'ALTER TABLE que não é ADD COLUMN']);
    assert.deepEqual(oQueNaoAcrescenta('ALTER TABLE objetivos RENAME COLUMN titulo TO nome;'), ['RENAME', 'ALTER TABLE que não é ADD COLUMN']);
    assert.deepEqual(oQueNaoAcrescenta('ALTER TABLE objetivos ADD COLUMN cor TEXT NOT NULL;'), ['coluna NOT NULL sem valor de omissão']);
    assert.deepEqual(oQueNaoAcrescenta('DROP INDEX idx_objetivos_dono;'), ['DROP']);
    assert.deepEqual(oQueNaoAcrescenta("ALTER TABLE objetivos ADD COLUMN cor TEXT NOT NULL DEFAULT '';\nCREATE INDEX IF NOT EXISTS i ON objetivos (cor);"), []);
    assert.deepEqual(oQueNaoAcrescenta("-- um DROP num comentário não conta\nCREATE TABLE IF NOT EXISTS x (a TEXT DEFAULT 'DROP');"), []);
  });
});

/* ----------------------------- as rotas ----------------------------- */

describe('as rotas leem e escrevem na base da equipa (KAN-555)', () => {
  test('o objetivo criado no back office da produção aparece no do dev, e ao contrário: a mesma base nos dois', async () => {
    const equipa = baseDaEquipa();
    const prod = ambiente({ ENV_NAME: undefined, EQUIPA_DB: equipa });
    const dev = ambiente({ ENV_NAME: 'dev', EQUIPA_DB: equipa });
    const naProd = await ir(prod, DEV, 'POST', O, { titulo: 'Escrito na produção' });
    assert.equal(naProd.status, 201, JSON.stringify(naProd));
    const lista = await ir(dev, DEV, 'GET', O);
    assert.deepEqual(lista.objetivos.map((o) => o.titulo), ['Escrito na produção'], 'o dev vê o da produção');
    const passo = await ir(dev, DEV, 'POST', O + '/' + naProd.objetivo.id + '/passos', { titulo: 'Passo no dev' });
    assert.equal(passo.status, 201);
    assert.deepEqual((await ir(prod, DEV, 'GET', O + '/' + naProd.objetivo.id)).objetivo.passos.map((p) => p.titulo), ['Passo no dev'],
      'e a produção vê o passo escrito no dev');
    // as tabelas antigas (0039) ficam na base de cada ambiente, sem uso
    for (const env of [prod, dev]) assert.equal(quantas(env.DB._db, 'objetivos') + quantas(env.DB._db, 'objetivos_passos'), 0);
    assert.equal(quantas(equipa._db, 'objetivos'), 1);
    // o rasto fica onde se fez
    assert.deepEqual((await auditoria(prod)).map((a) => a.acao), ['objetivos.criar']);
    assert.deepEqual((await auditoria(dev)).map((a) => a.acao), ['objetivos.passo.criar']);
    // e cada um continua a ver só os seus
    assert.deepEqual((await ir(dev, { ...DEV, discordId: 'outra', nome: 'Outra' }, 'GET', O)).objetivos, []);
    assert.equal((await ir(dev, MASTER, 'GET', O)).objetivos.length, 1, 'o master vê todos');
  });

  test('o nome de quem escreveu um passo fica no passo: lê-se sem o rasto, noutro ambiente', async () => {
    const equipa = baseDaEquipa();
    const prod = ambiente({ ENV_NAME: undefined, EQUIPA_DB: equipa });
    const dev = ambiente({ ENV_NAME: 'dev', EQUIPA_DB: equipa });
    const o = (await ir(prod, DEV, 'POST', O, { titulo: 'Um objetivo' })).objetivo;
    const outroMaster = { discordId: 'm2', nome: 'Mário', papel: 'master', papeis: ['master'] };
    await ir(prod, outroMaster, 'POST', O + '/' + o.id + '/passos', { titulo: 'Do Mário' });
    assert.equal(equipa._db.prepare("SELECT autor_nome FROM objetivos_passos WHERE titulo = 'Do Mário'").get().autor_nome, 'Mário');
    assert.equal(quantas(dev.DB._db, 'audit_log'), 0, 'o dev não tem rasto do Mário');
    const lido = (await ir(dev, DEV, 'GET', O + '/' + o.id)).objetivo;
    assert.deepEqual(lido.passos[0].autor, { id: 'm2', nome: 'Mário' });
  });

  test('sem a ligação EQUIPA_DB, 503 e nada se escreve na base do ambiente', async () => {
    const { baseDosObjetivos } = await import('../worker/src/rotas/objetivos.js');
    const env = ambiente({ EQUIPA_DB: undefined });
    assert.equal(baseDosObjetivos(env), null);
    for (const [method, corpo] of [['GET'], ['POST', { titulo: 'x' }]]) {
      const r = await ir(env, DEV, method, O, corpo);
      assert.equal(r.status, 503, method);
      assert.match(r.error, /base da equipa/);
    }
    assert.equal(quantas(env.DB._db, 'objetivos') + quantas(env.DB._db, 'audit_log'), 0);
    assert.equal(baseDosObjetivos(ambiente()) !== null, true);
  });

  test('as rotas não falam com a base do ambiente senão pelo rasto', () => {
    const src = lerTexto('worker/src/rotas/objetivos.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(src, /env\.DB\b/, 'nenhuma consulta dos objetivos na base do ambiente');
    assert.doesNotMatch(src, /audit_log/, 'nem ao rasto por SQL (o rasto é o auditar)');
    assert.match(src, /auditar\(env, eu, 'objetivos\.' \+ acao/);
  });
});

/* ------------------------- a infraestrutura ------------------------- */

/* Os blocos [[d1_databases]] de um wrangler.toml, com o ambiente de cada um.
   Recebe: toml — o texto.
   Devolve: [{amb: '' ou 'dev', campos: {binding, database_name, database_id, migrations_dir}}]. */
function basesDoToml(toml) {
  const out = [];
  for (const m of toml.matchAll(/^\[\[(env\.(\w+)\.)?d1_databases\]\]\n((?:[a-z_]+ = .*\n)+)/gm)) {
    const campos = Object.fromEntries([...m[3].matchAll(/^([a-z_]+) = "([^"]*)"/gm)].map((x) => [x[1], x[2]]));
    out.push({ amb: m[2] || '', campos });
  }
  return out;
}

describe('a base da equipa na infraestrutura (KAN-555)', () => {
  test('o wrangler.toml liga a mesma base aos dois ambientes, com a pasta das migrações dela', () => {
    const bases = basesDoToml(lerTexto('wrangler.toml'));
    const equipa = bases.filter((b) => b.campos.binding === 'EQUIPA_DB');
    assert.deepEqual(equipa.map((b) => b.amb), ['', 'dev'], 'no topo e no [env.dev]');
    for (const b of equipa) {
      assert.deepEqual(b.campos, { binding: 'EQUIPA_DB', database_name: 'gestor-imobiliario-equipa', database_id: 'PLACEHOLDER_D1_EQUIPA_ID',
        migrations_dir: 'migrations-equipa' });
    }
    assert.deepEqual(bases.filter((b) => b.campos.binding === 'DB').map((b) => b.campos.database_name), ['gestor-imobiliario', 'gestor-imobiliario-dev'],
      'as bases dos ambientes continuam as suas');
  });

  test('o deploy acha a base pelo nome antes das migrações, troca o id e aplica as migrações dela; cada PLACEHOLDER tem a sua troca', () => {
    const deploy = lerTexto('.github/workflows/deploy.yml');
    const achar = deploy.indexOf('- name: Achar a base da equipa'), migrar = deploy.indexOf('- name: Aplicar migrações D1');
    const configurar = deploy.indexOf('- name: Configurar wrangler.toml'), publicar = deploy.indexOf('- name: Publicar o worker e os segredos');
    assert.ok(configurar > 0 && achar > configurar && migrar > achar && publicar > migrar, 'configurar → achar → migrar → publicar');
    const passo = deploy.slice(achar, migrar);
    assert.match(passo, /npx wrangler d1 list --json > "\$RUNNER_TEMP\/bases\.json"/);
    assert.match(passo, /node scripts\/entrega\.js base gestor-imobiliario-equipa "\$RUNNER_TEMP\/bases\.json"/);
    assert.match(passo, /sed -i "s\/PLACEHOLDER_D1_EQUIPA_ID\/\$id\/g" wrangler\.toml/);
    assert.match(passo, /set -e/, 'sem o id, para');
    assert.doesNotMatch(passo, /terraform (?:init|plan|apply)/, 'o dev não depende do terraform');
    assert.match(deploy.slice(migrar, publicar), /npx wrangler d1 migrations apply gestor-imobiliario-equipa --remote \$ENV_FLAG/);
    const marcas = [...new Set(lerTexto('wrangler.toml').match(/PLACEHOLDER_\w+/g))];
    for (const m of marcas) assert.match(deploy, new RegExp('s/' + m + '/'), m + ' troca-se no deploy');
  });

  test('o percurso migra as duas bases locais, e corre quando a pasta nova muda', () => {
    const interfaceYml = lerTexto('.github/workflows/interface.yml');
    assert.match(interfaceYml, /npx wrangler d1 migrations apply gestor-imobiliario --local\n\s+npx wrangler d1 migrations apply gestor-imobiliario-equipa --local/);
    assert.match(interfaceYml, /^\s+paths: \[[^\]]*'migrations-equipa\/\*\*'/m, 'no push');
    assert.match(interfaceYml, /git diff --quiet HEAD\^1 HEAD -- [^;\n]* migrations-equipa /, 'e num PR');
  });

  test('o limpar-dev não toca na base da equipa', () => {
    const limpar = lerTexto('.github/workflows/limpar-dev.yml');
    assert.doesNotMatch(limpar, /gestor-imobiliario-equipa|EQUIPA_DB|migrations-equipa/);
    assert.match(limpar, /NOME_BD: gestor-imobiliario-dev\n/);
  });

  test('o terraform adota a base que já existe, sem a recriar, e protege-a como às outras', () => {
    const tf = lerTexto('terraform/main.tf');
    const bloco = (/resource "cloudflare_d1_database" "equipa" \{([\s\S]*?)\n\}/.exec(tf) || [])[1] || '';
    assert.match(bloco, /name\s+= "\$\{var\.app_name\}-equipa"/);
    assert.match(bloco, /prevent_destroy = true/);
    assert.match(bloco, /ignore_changes\s+= \[primary_location_hint, jurisdiction\]/, 'os atributos de criar não forçam uma substituição');
    assert.match(tf, /import \{\n\s+to = cloudflare_d1_database\.equipa\n\s+id = "\$\{var\.cloudflare_account_id\}\/a00a5cf1-39bf-41af-93ed-16fdec9b77c3"\n\}/);
    assert.match(tf, /required_version = ">= 1\.6"/, 'o id do import leva a variável da conta');
    assert.match(tf, /output "d1_equipa_id" \{\n\s+value = cloudflare_d1_database\.equipa\.id/);
  });
});

/* ------------------------- o julgamento do plano ------------------------- */

describe('o julgamento do plano com o import (KAN-555)', () => {
  const { analisarPlano, comandoPlano, idDaBase, jsonDoWrangler, comandoBase } = require('../scripts/entrega.js');
  // Recebe: mudancas — [{address, actions, importing}]. Devolve: um plano na forma do terraform show -json.
  const plano = (mudancas) => ({
    resource_changes: mudancas.map((m) => ({ address: m.address, change: Object.assign({ actions: m.actions }, m.importing ? { importing: { id: m.importing } } : {}) })),
  });
  const IMPORT = { address: 'cloudflare_d1_database.equipa', actions: ['no-op'], importing: 'conta/a00a5cf1-39bf-41af-93ed-16fdec9b77c3' };

  test('um import sem mais nada aplica-se (adotar muda o estado), e não é destruição', () => {
    const a = analisarPlano(plano([IMPORT, { address: 'cloudflare_d1_database.db', actions: ['no-op'] }]), []);
    assert.deepEqual(a, { muda: true, destruir: [], recusadas: [], adotar: ['cloudflare_d1_database.equipa'] });
    assert.equal(analisarPlano(plano([{ ...IMPORT, actions: ['update'] }]), []).recusadas.length, 0, 'um import com uma atualização também passa');
  });

  test('um import não abre a porta a uma substituição nem a uma destruição', () => {
    const troca = analisarPlano(plano([{ ...IMPORT, actions: ['delete', 'create'] }]), []);
    assert.deepEqual(troca.recusadas, ['cloudflare_d1_database.equipa'], 'importar e substituir é a base a nascer vazia');
    const outra = analisarPlano(plano([IMPORT, { address: 'cloudflare_d1_database.db', actions: ['delete'] }]), []);
    assert.deepEqual(outra.recusadas, ['cloudflare_d1_database.db']);
  });

  test('o comando plano diz «muda» num import, e recusa um destroy (código 1)', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'plano-equipa-'));
    const saidas = [];
    const log = console.log, erro = console.error;
    console.log = (t) => saidas.push(['out', String(t)]);
    console.error = (t) => saidas.push(['err', String(t)]);
    try {
      writeFileSync(join(tmp, 'import.json'), JSON.stringify(plano([IMPORT])));
      writeFileSync(join(tmp, 'destroy.json'), JSON.stringify(plano([IMPORT, { address: 'cloudflare_d1_database.equipa', actions: ['delete'] }])));
      const antes = process.env.ACEITAR_DESTRUICAO;
      process.env.ACEITAR_DESTRUICAO = '';
      try {
        assert.equal(comandoPlano(join(tmp, 'import.json')), 0);
        assert.deepEqual(saidas.filter((s) => s[0] === 'out'), [['out', 'muda']]);
        assert.ok(saidas.some((s) => s[0] === 'err' && /adota .*cloudflare_d1_database\.equipa/.test(s[1])));
        saidas.length = 0;
        assert.equal(comandoPlano(join(tmp, 'destroy.json')), 1);
        assert.deepEqual(saidas.filter((s) => s[0] === 'out'), [], 'sem veredicto, o apply não corre');
      } finally {
        if (antes === undefined) delete process.env.ACEITAR_DESTRUICAO; else process.env.ACEITAR_DESTRUICAO = antes;
      }
    } finally {
      console.log = log;
      console.error = erro;
      rmSync(tmp, { recursive: true, force: true });
    }
  });

  test('o id da base pelo nome: só um, e um uuid; o resto para o deploy', () => {
    const id = 'a00a5cf1-39bf-41af-93ed-16fdec9b77c3';
    const lista = [{ name: 'gestor-imobiliario', uuid: '11111111-1111-4111-8111-111111111111' }, { name: 'gestor-imobiliario-equipa', uuid: id }];
    assert.deepEqual(idDaBase(lista, 'gestor-imobiliario-equipa'), { id });
    assert.match(idDaBase(lista.slice(0, 1), 'gestor-imobiliario-equipa').erro, /não tem a base/);
    assert.match(idDaBase(lista.concat([{ name: 'gestor-imobiliario-equipa', uuid: id }]), 'gestor-imobiliario-equipa').erro, /há 2 bases/);
    assert.match(idDaBase([{ name: 'gestor-imobiliario-equipa', uuid: "x'; rm -rf /" }], 'gestor-imobiliario-equipa').erro, /estranho/);
    assert.match(idDaBase(null, 'x').erro, /lista/);
    assert.deepEqual(jsonDoWrangler('▲ [WARNING] um aviso\n' + JSON.stringify(lista)), lista, 'um aviso à frente não estraga a lista');
    const tmp = mkdtempSync(join(tmpdir(), 'bases-'));
    const log = console.log, erro = console.error, out = [];
    console.log = (t) => out.push(String(t));
    console.error = () => {};
    try {
      writeFileSync(join(tmp, 'b.json'), JSON.stringify(lista));
      assert.equal(comandoBase('gestor-imobiliario-equipa', join(tmp, 'b.json')), 0);
      assert.deepEqual(out, [id], 'só o id no stdout, que o sed usa');
      assert.equal(comandoBase('gestor-imobiliario-equipa', join(tmp, 'nao-ha.json')), 1);
    } finally {
      console.log = log;
      console.error = erro;
      rmSync(tmp, { recursive: true, force: true });
    }
  });
});

/* ------------------------------ o juntar ------------------------------ */

const AGORA = Date.parse('2026-12-18T10:00:00Z');

/* Uma base de um ambiente (com as migrações dele, a 0039 e o audit_log) com
   objetivos de antes do KAN-555.
   Recebe: prefixo — o começo dos ids; dono — {id, nome}.
   Devolve: o SQLite. */
function ambienteComObjetivos(prefixo, dono) {
  const db = baseDeTeste()._db;
  const oid = prefixo + '-objetivo-0000';
  db.prepare('INSERT INTO objetivos (id, dono_id, dono_nome, titulo, created_at, updated_at) VALUES (?, ?, ?, ?, 1, 1)').run(oid, dono.id, dono.nome, 'De ' + dono.nome);
  db.prepare('INSERT INTO objetivos (id, dono_id, dono_nome, titulo, created_at, updated_at, removed_at) VALUES (?, ?, ?, ?, 2, 2, 3)')
    .run(prefixo + '-removido-000', dono.id, dono.nome, 'Removido');
  const passo = (id, autor, pai) => db.prepare('INSERT INTO objetivos_passos (id, objetivo_id, pai_id, titulo, posicao, autor_id, created_at, updated_at)'
    + ' VALUES (?, ?, ?, ?, 1024, ?, 1, 1)').run(prefixo + '-' + id, oid, pai ? prefixo + '-' + pai : null, 'Passo ' + id, autor);
  passo('a', 'claude');
  passo('b', dono.id);
  passo('c', 'm2', 'b');
  db.prepare('INSERT INTO objetivos_ligacoes (passo_id, depende_de, objetivo_id, created_at) VALUES (?, ?, ?, 1)').run(prefixo + '-b', prefixo + '-a', oid);
  // o nome do outro master vinha do rasto: o mais recente dele
  db.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao) VALUES (1, 'm2', 'Mário antigo', 'master', 'x'), (5, 'm2', 'Mário', 'master', 'y')").run();
  return db;
}

/* Corre o juntar com as bases dadas no lugar do wrangler, pelas mesmas guardas.
   Recebe: argv; bases — {nome do alvo ou da origem: SQLite}.
   Devolve: {codigo, out, err, chamadas}. */
function correJuntar(argv, bases) {
  let out = '', err = '';
  const chamadas = [];
  const deps = {
    ler(a, instrucoes) {
      confereLeitura(a, instrucoes);
      chamadas.push({ tipo: 'ler', alvo: a.nome });
      return instrucoes.map((s) => bases[a.nome].prepare(s).all());
    },
    escrever(a, instrucoes) {
      confereAlvo(a);
      chamadas.push({ tipo: 'escrever', alvo: a.nome, n: instrucoes.length });
      const db = bases[a.nome];
      db.exec('BEGIN');
      try { db.exec(textoDoFicheiro(instrucoes, 'teste')); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    agora: () => AGORA,
  };
  const codigo = principal(argv, deps, { out: (x) => { out += x; }, err: (x) => { err += x; } });
  return { codigo, out, err, chamadas };
}

describe('o juntar copia os objetivos de antes para a base da equipa (KAN-555)', () => {
  test('lê a produção e o dev só com SELECT, escreve primeiro o que vai copiar, copia tudo uma vez e a segunda não duplica', () => {
    const bases = {
      prod: ambienteComObjetivos('p', { id: '334746', nome: 'Martinho' }),
      dev: ambienteComObjetivos('d', { id: 'membro:abc', nome: 'Rita' }),
      equipa: baseDaEquipa()._db,
    };
    const fotoDasOrigens = () => ['prod', 'dev'].map((n) => ['objetivos', 'objetivos_passos', 'objetivos_ligacoes', 'audit_log']
      .map((t) => JSON.stringify(bases[n].prepare('SELECT * FROM ' + t + ' ORDER BY rowid').all())).join('|'));
    const antes = fotoDasOrigens();
    const r1 = correJuntar(['juntar'], bases);
    assert.equal(r1.codigo, 0, r1.err);
    assert.ok(r1.out.indexOf('Vou copiar 4 objetivos, 6 passos e 2 ligações') > -1, r1.out);
    assert.ok(r1.out.indexOf('Vou copiar') < r1.out.indexOf('Ficaram'), 'primeiro o que vai copiar, depois o que ficou');
    assert.match(r1.out, /Lidos na produção \(gestor-imobiliario\): 2 objetivos, 3 passos e 1 ligação\./);
    assert.match(r1.out, /Lidos no dev \(gestor-imobiliario-dev\): 2 objetivos, 3 passos e 1 ligação\./);
    assert.match(r1.out, /p-objeti «De Martinho», de Martinho, 3 passos/);
    assert.match(r1.out, /Ficaram na base da equipa \(gestor-imobiliario-equipa\): 4 de 4 objetivos, 6 de 6 passos e 2 de 2 ligações \(4 objetivos novos\)\./);
    assert.deepEqual(r1.chamadas.filter((c) => c.tipo === 'escrever').map((c) => c.alvo), ['equipa'], 'só se escreve na base da equipa');
    assert.deepEqual(fotoDasOrigens(), antes, 'as bases dos ambientes ficam como estavam');
    const db = bases.equipa;
    assert.deepEqual([quantas(db, 'objetivos'), quantas(db, 'objetivos_passos'), quantas(db, 'objetivos_ligacoes')], [4, 6, 2]);
    const nomes = Object.fromEntries(db.prepare('SELECT id, autor_nome FROM objetivos_passos').all().map((p) => [p.id, p.autor_nome]));
    assert.deepEqual(nomes, { 'p-a': 'Claude', 'p-b': 'Martinho', 'p-c': 'Mário', 'd-a': 'Claude', 'd-b': 'Rita', 'd-c': 'Mário' },
      'o nome do autor sai do rasto de lá');
    assert.equal(db.prepare("SELECT removed_at FROM objetivos WHERE id = 'p-removido-000'").get().removed_at, 3, 'os removidos vêm, para o Anular');

    const foto = JSON.stringify(['objetivos', 'objetivos_passos', 'objetivos_ligacoes'].map((t) => db.prepare('SELECT * FROM ' + t + ' ORDER BY rowid').all()));
    const r2 = correJuntar(['juntar'], bases);
    assert.equal(r2.codigo, 0, r2.err);
    assert.match(r2.out, /Nada a copiar: tudo o que se leu já está na base da equipa/);
    assert.match(r2.out, /4 de 4 objetivos, 6 de 6 passos e 2 de 2 ligações; não se escreveu nada\./);
    assert.deepEqual(r2.chamadas.filter((c) => c.tipo === 'escrever'), [], 'a segunda corrida não escreve');
    assert.equal(JSON.stringify(['objetivos', 'objetivos_passos', 'objetivos_ligacoes'].map((t) => db.prepare('SELECT * FROM ' + t + ' ORDER BY rowid').all())), foto);
  });

  test('o que já lá está não se escreve por cima, e o INSERT OR IGNORE não duplica mesmo que corra duas vezes', () => {
    const prod = ambienteComObjetivos('p', { id: '334746', nome: 'Martinho' });
    const equipa = baseDaEquipa()._db;
    // o objetivo já foi mexido na base da equipa depois de uma primeira cópia
    assert.equal(correJuntar(['juntar'], { prod, dev: baseDeTeste()._db, equipa }).codigo, 0);
    equipa.prepare("UPDATE objetivos SET titulo = 'Mudado na equipa' WHERE id = 'p-objetivo-0000'").run();
    prod.prepare("INSERT INTO objetivos (id, dono_id, dono_nome, titulo, created_at, updated_at) VALUES ('p-novo-00000', '334746', 'Martinho', 'Novo', 9, 9)").run();
    const r = correJuntar(['juntar'], { prod, dev: baseDeTeste()._db, equipa });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /Vou copiar 1 objetivo, 0 passos e 0 ligações/);
    assert.equal(equipa.prepare("SELECT titulo FROM objetivos WHERE id = 'p-objetivo-0000'").get().titulo, 'Mudado na equipa');
    // o SQL do juntar corrido duas vezes seguidas continua sem duplicar
    const p = planoDoJuntar([{ alvo: ORIGENS.prod, linhas: sqlDaOrigem().map((s) => prod.prepare(s).all()) }], null);
    for (let i = 0; i < 2; i++) { equipa.exec('BEGIN'); equipa.exec(textoDoFicheiro(sqlJuntar(p.novas), 'x')); equipa.exec('COMMIT'); }
    assert.equal(quantas(equipa, 'objetivos'), 3);
    assert.equal(quantas(equipa, 'objetivos_passos'), 3);
  });

  test('com --de dev só lê o dev (a produção copia-se depois do promove, com --de prod); o --de não serve outra coisa', () => {
    const bases = {
      prod: ambienteComObjetivos('p', { id: '334746', nome: 'Martinho' }),
      dev: ambienteComObjetivos('d', { id: 'membro:abc', nome: 'Rita' }),
      equipa: baseDaEquipa()._db,
    };
    const soDev = correJuntar(['juntar', '--de', 'dev'], bases);
    assert.equal(soDev.codigo, 0, soDev.err);
    assert.deepEqual([...new Set(soDev.chamadas.map((c) => c.alvo))].sort(), ['dev', 'equipa'], 'a produção nem se lê');
    assert.doesNotMatch(soDev.out, /produção/);
    assert.deepEqual(bases.equipa.prepare('SELECT id FROM objetivos ORDER BY id').all().map((r) => r.id), ['d-objetivo-0000', 'd-removido-000']);
    const depois = correJuntar(['juntar', '--de=prod'], bases);
    assert.equal(depois.codigo, 0, depois.err);
    assert.match(depois.out, /Vou copiar 2 objetivos, 3 passos e 1 ligação/);
    assert.equal(quantas(bases.equipa, 'objetivos'), 4);
    for (const [argv, re] of [[['juntar', '--de', 'staging'], /O --de é prod ou dev/], [['juntar', '--de', 'dev', '--local'], /não vale com --local/],
      [['juntar', '--de'], /precisa de um valor/], [['ver', 'abcdefgh', '--de', 'dev'], /não aceita a opção --de/]]) {
      const r = correJuntar(argv, bases);
      assert.equal(r.codigo, 2, argv.join(' '));
      assert.match(r.err, re);
      assert.deepEqual(r.chamadas, []);
    }
  });

  test('com --local, a origem é a base isolada do ambiente e o destino a isolada da equipa; o dev e a produção não se tocam', () => {
    const bases = { 'local-ambiente': ambienteComObjetivos('l', { id: 'm1', nome: 'Mestre' }), local: baseDaEquipa()._db };
    const r = correJuntar(['juntar', '--local'], bases);
    assert.equal(r.codigo, 0, r.err);
    assert.deepEqual([...new Set(r.chamadas.map((c) => c.alvo))].sort(), ['local', 'local-ambiente']);
    assert.match(r.out, /Lidos na base isolada do ambiente/);
    assert.equal(quantas(bases.local, 'objetivos'), 2);
  });

  test('as origens só se leem: o script recusa escrever-lhes, e o SQL que lê lá é só SELECT', () => {
    for (const o of Object.values(ORIGENS)) {
      assert.throws(() => confereAlvo(o), ErroObjetivos, o.nome);
      assert.doesNotThrow(() => confereLeitura(o, sqlDaOrigem()));
    }
    for (const s of sqlJuntar({ objetivos: [{ id: 'x', titulo: "t'; DROP TABLE objetivos" }], objetivos_passos: [], objetivos_ligacoes: [] })) {
      assert.match(s, /^INSERT OR IGNORE INTO objetivos \(/);
    }
    assert.match(configRemota(ALVOS.equipa, 'a00a5cf1-39bf-41af-93ed-16fdec9b77c3'), /database_name = "gestor-imobiliario-equipa"\ndatabase_id = "a00a5cf1-39bf-41af-93ed-16fdec9b77c3"/);
    assert.throws(() => configRemota(ALVOS.local, 'a00a5cf1-39bf-41af-93ed-16fdec9b77c3'), /isolada/);
    assert.throws(() => configRemota(ALVOS.equipa, 'nao-e-um-id'), /estranho/);
  });
});
