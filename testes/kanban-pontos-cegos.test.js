// Os pontos cegos: o que não se testou diz-se, por escrito, antes de um cartão
// ir para quem testa. A lista fixa do scripts/pontos-cegos.mjs com as respostas
// que aceita e as que recusa, o próprio comando (modelo e conferir, pelos
// códigos de saída), e o scripts/kanban.mjs resolver --commit, que pede o
// ficheiro, o recusa por responder sem tocar no cartão, e deixa lá só a linha
// do que não se conseguiu testar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ambiente } from './lib/api.js';
import { PONTOS, faltasDosPontos, porTestar, lerRespostas, modelo } from '../scripts/pontos-cegos.mjs';
import { principal, lerArgumentos, textoDoFicheiro, ErroKanban } from '../scripts/kanban.mjs';
import { passosDoTexto } from '../worker/src/lib/kanban.js';

const SCRIPT = fileURLToPath(new URL('../scripts/pontos-cegos.mjs', import.meta.url));
const SHA = 'abc1234def';
const IDS = PONTOS.map((p) => p.id);

/* Respostas completas, com o que o teste quiser trocar.
   Recebe: trocas — {id: resposta}; resto (opcional) — campos a mais do ficheiro.
   Devolve: o objeto das respostas. */
function completas(trocas = {}, resto = {}) {
  const pontos = Object.fromEntries(IDS.map((id, i) => [id, i % 2 ? { estado: 'testado', prova: 'testes/' + id + '.test.js' } : { estado: 'nao-se-aplica', porque: 'não mexe em ' + id }]));
  return Object.assign({ pontos: Object.assign(pontos, trocas) }, resto);
}
const nao = (porque) => ({ estado: 'nao-consigo', porque });

describe('KAN-483: a lista e as respostas', () => {
  test('a lista tem os pontos do cartão, cada um com o nome e a pergunta, sem repetidos', () => {
    assert.deepEqual(IDS, ['motor-do-browser', 'aparelho-a-serio', 'fuso', 'data-critica', 'atualizacao', 'sem-rede', 'outra-conta', 'colaborador',
      'servico-desligado', 'escuro-forcado', 'conta-grande', 'sitios-irmaos']);
    for (const p of PONTOS) { assert.ok(p.nome, p.id); assert.match(p.pergunta, /\?$/, p.id); }
    assert.match(PONTOS[PONTOS.length - 1].pergunta, /montra.*back office.*guias.*APK/);
  });

  test('completas, aceitam-se; com um ponto a faltar, sem estado ou com um estado que não há, diz-se qual', () => {
    assert.deepEqual(faltasDosPontos(completas()), []);
    const sem = completas(); delete sem.pontos.fuso;
    assert.deepEqual(faltasDosPontos(sem), ['fuso: sem resposta']);
    assert.deepEqual(faltasDosPontos(completas({ fuso: { estado: ' ' }, 'sem-rede': null })), ['fuso: sem resposta', 'sem-rede: sem resposta']);
    assert.match(faltasDosPontos(completas({ fuso: { estado: 'talvez' } }))[0], /^fuso: o estado «talvez» não existe \(é testado, nao-se-aplica, nao-consigo\)$/);
    assert.match(faltasDosPontos(completas({ fusos: nao('não sei bem porquê') }))[0], /^fusos: não é um dos pontos$/);
    for (const mau of [null, 7, [], {}, { pontos: [] }]) assert.match(faltasDosPontos(mau)[0], /não tem os «pontos»/);
  });

  test('o porquê vazio, de duas palavras, ou o mesmo em todos, recusa-se', () => {
    for (const estado of ['nao-se-aplica', 'nao-consigo']) {
      assert.deepEqual(faltasDosPontos(completas({ fuso: { estado } })), ['fuso: falta o porquê'], estado);
      assert.match(faltasDosPontos(completas({ fuso: { estado, porque: 'não dá' } }))[0], /^fuso: o porquê «não dá» é curto de mais/, estado);
      assert.match(faltasDosPontos(completas({ fuso: { estado, porque: 'não dá … — .' } }))[0], /curto de mais/, 'a pontuação não conta como palavra');
      assert.deepEqual(faltasDosPontos(completas({ fuso: { estado, porque: 'não há datas' } })), [], estado);
    }
    const iguais = completas(Object.fromEntries(IDS.map((id, i) => [id, { estado: 'nao-se-aplica', porque: i % 2 ? 'Só muda um script.' : 'só  muda um SCRIPT' }])));
    assert.deepEqual(faltasDosPontos(iguais), ['o porquê é o mesmo em todos: diz o de cada um']);
    iguais.pontos.fuso = nao('não há datas');
    assert.deepEqual(faltasDosPontos(iguais), [], 'repetido em alguns, aceita-se');
  });

  test('testado leva a prova: um caminho, um comando ou o que se viu; «ok» não chega', () => {
    for (const [prova, bom] of [['testes/a.test.js', true], ['passos.mjs', true], ['visto em 384 px', true], ['', false], ['ok', false], ['vi bem', false]]) {
      assert.equal(faltasDosPontos(completas({ fuso: { estado: 'testado', prova } })).length, bom ? 0 : 1, prova);
    }
    assert.equal(faltasDosPontos(completas({ fuso: { estado: 'testado', porque: 'testei isto tudo' } }))[0], 'fuso: diz que se testou, e falta a prova');
  });

  test('a linha do cartão traz só o que não se conseguiu, pela ordem da lista; sem nenhum, nada', () => {
    assert.equal(porTestar(completas()), '');
    assert.equal(porTestar(completas({ 'escuro-forcado': nao('sem o Samsung  Internet aqui.'), 'aparelho-a-serio': nao('não há telemóvel ligado') })),
      'Ficou por testar: um aparelho a sério (não há telemóvel ligado); o escuro forçado (sem o Samsung Internet aqui).');
    assert.match(faltasDosPontos(completas({ fuso: nao('x y ' + 'z'.repeat(120)) }))[0], /passa dos 120 caracteres/, 'para a linha ficar curta');
  });
});

describe('KAN-483: o comando', () => {
  // Recebe: args. Devolve: {status, stdout, stderr} do programa verdadeiro.
  const corre = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: Object.assign({}, process.env, { NODE_NO_WARNINGS: '1' }) });

  test('modelo escreve um ficheiro por preencher, e não por cima de outro; conferir sai com 1 e o que falta, e com 0 quando está completo', () => {
    const d = mkdtempSync(path.join(os.tmpdir(), 'pontos-')), f = path.join(d, 'p.json');
    try {
      assert.equal(corre('modelo', f, '--cartao', 'kan-5').status, 0);
      const m = JSON.parse(readFileSync(f, 'utf8'));
      assert.equal(m.cartao, 'KAN-5');
      assert.deepEqual(Object.keys(m.pontos), IDS);
      const r = corre('conferir', f);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /PONTOS CEGOS POR RESPONDER[^]*- motor-do-browser: sem resposta[^]*- sitios-irmaos: sem resposta/);
      assert.equal(corre('modelo', f).status, 2);
      assert.equal(readFileSync(f, 'utf8'), modelo('KAN-5'), 'ficou como estava');
      // um ficheiro do PowerShell traz um BOM
      writeFileSync(f, '\uFEFF' + JSON.stringify(completas({ fuso: nao('só há esta máquina') }, { cartao: 'KAN-5' })));
      const b = corre('conferir', f, '--cartao', 'KAN-5');
      assert.equal(b.status, 0, b.stderr);
      assert.match(b.stdout, /^PONTOS CEGOS OK: 6 testados, 5 que não se aplicam, 1 por testar\.\nFicou por testar: outro fuso horário \(só há esta máquina\)\.\n$/);
      assert.match(corre('conferir', f, '--cartao', 'KAN-6').stderr, /as respostas são do KAN-5, não do KAN-6/);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });

  test('mal chamado, ou com um ficheiro que não se lê, sai com 2 e o uso', () => {
    for (const args of [[], ['conferir'], ['outro', 'x.json'], ['conferir', 'nao-existe.json'], ['conferir', SCRIPT], ['modelo', 'x.json', '--cartao', 'abc']]) {
      const r = corre(...args);
      assert.equal(r.status, 2, args.join(' '));
      assert.match(r.stderr, /Uso:\n {2}node scripts\/pontos-cegos\.mjs modelo/);
    }
  });
});

/* O resolver sobre uma base verdadeira com o KAN-500 em Auto Tests.
   Recebe: respostas — o objeto do --pontos-cegos (ou o texto do ficheiro).
   Devolve: {db, corre(argv) → {codigo, out, err}, textos() → os comentários pela ordem}. */
function banca(respostas) {
  const db = ambiente().DB._db;
  db.exec("INSERT INTO kanban_cartoes (id, numero, titulo, coluna_id, posicao, relator_id, created_at, updated_at) VALUES ('k500', 500, 'Cartão', 'auto-tests', 1, 'claude', 1, 1)");
  let relogio = 1000000, seq = 0;
  const corre = (argv) => {
    let out = '', err = '';
    const codigo = principal(argv, {
      agora: () => (relogio += 1000), uuid: () => 'u-' + String(++seq).padStart(5, '0'), publicadoDev: (sha) => ({ publicado: true, sha }),
      ler: (a, sql) => sql.map((s) => db.prepare(s).all()), escrever: (a, sql) => db.exec(textoDoFicheiro(sql, 'teste')),
      lerFicheiro: (f) => { if (f !== 'p.json') throw new Error('ENOENT'); return typeof respostas === 'string' ? respostas : JSON.stringify(respostas); },
    }, { out: (x) => { out += x; }, err: (x) => { err += x; } });
    return { codigo, out, err };
  };
  return { db, corre, textos: () => db.prepare("SELECT texto FROM kanban_comentarios WHERE cartao_id = 'k500' ORDER BY created_at").all().map((r) => r.texto) };
}
const RESOLVER = ['resolver', 'KAN-500', '--nota', 'Feito.'];
const PASSOS = ['--testar', '1. Abre o quadro. 2. Arrasta.', '--sem-provas', 'só no telemóvel'];

describe('KAN-483: o resolver', () => {
  test('com --commit pede os pontos cegos e diz o comando; com --sem-commit não', () => {
    assert.throws(() => lerArgumentos([...RESOLVER, '--commit', SHA]), (e) => e instanceof ErroKanban && e.codigo === 2 &&
      /^Com --commit, o resolver precisa de --pontos-cegos <ficheiro\.json>[^\n]*node scripts\/pontos-cegos\.mjs modelo <ficheiro\.json>/.test(e.message));
    assert.throws(() => lerArgumentos([...RESOLVER, '--commit', SHA, '--pontos-cegos', ' ']), /precisa de --pontos-cegos/);
    const b = banca({});
    assert.equal(b.corre([...RESOLVER, '--sem-commit']).codigo, 0);
    assert.deepEqual(b.textos(), ['Feito.']);
  });

  test('por responder, ilegível ou de outro cartão: recusa antes de tocar no cartão', () => {
    const fuso = completas(); delete fuso.pontos.fuso;
    for (const [respostas, frase] of [[fuso, /Os pontos cegos do KAN-500 estão por responder, e não mexi em nada:\n {2}- fuso: sem resposta/],
      ['isto não é JSON', /Não consegui ler os pontos cegos em p\.json/], [completas({}, { cartao: 'KAN-9' }), /são do KAN-9, não do KAN-500/]]) {
      const b = banca(respostas), r = b.corre([...RESOLVER, '--commit', SHA, '--pontos-cegos', 'p.json']);
      assert.equal(r.codigo, 2);
      assert.match(r.err, frase);
      assert.deepEqual(b.textos(), []);
      assert.equal(b.db.prepare("SELECT coluna_id FROM kanban_cartoes WHERE id = 'k500'").get().coluna_id, 'auto-tests');
    }
  });

  test('o que não se conseguiu testar fica numa linha por baixo do «O que testar», fora do último passo', () => {
    const b = banca(completas({ 'aparelho-a-serio': nao('não há telemóvel ligado') }));
    assert.equal(b.corre([...RESOLVER, '--commit', SHA, '--pontos-cegos', 'p.json', ...PASSOS]).codigo, 0);
    const [nota, testar] = b.textos();
    assert.doesNotMatch(nota, /Ficou por testar/);
    assert.equal(testar, 'O que testar: 1. Abre o quadro. 2. Arrasta.\n\nFicou por testar: um aparelho a sério (não há telemóvel ligado).');
    assert.deepEqual(passosDoTexto(testar), [{ antes: 'O que testar:', passos: ['Abre o quadro.', 'Arrasta.'] }, { texto: 'Ficou por testar: um aparelho a sério (não há telemóvel ligado).' }]);
  });

  test('sem «O que testar», a linha vai na nota, antes do commit; e quando não há nada por testar, nada se escreve', () => {
    const b = banca(completas({ fuso: nao('só há esta máquina') }));
    b.corre([...RESOLVER, '--commit', SHA, '--pontos-cegos', 'p.json']);
    assert.deepEqual(b.textos(), ['Feito.\n\nFicou por testar: outro fuso horário (só há esta máquina).\n\nCommit: abc1234']);
    const c = banca(completas());
    c.corre([...RESOLVER, '--commit', SHA, '--pontos-cegos', 'p.json', ...PASSOS]);
    assert.deepEqual(c.textos(), ['Feito.\n\nNão percorri estes passos na app: só no telemóvel.\n\nCommit: abc1234', 'O que testar: 1. Abre o quadro. 2. Arrasta.']);
  });

  test('num ticket de QA a linha vai também na resolução, e com subtickets fica no pai', () => {
    const b = banca(completas({ fuso: nao('só há esta máquina') }));
    b.db.exec("INSERT INTO qa_tickets (id, user_id, body, status, created_at, updated_at) VALUES ('q1', 'U1', 'Falha', 'auto-tests', 1, 1)");
    b.db.exec("UPDATE kanban_cartoes SET origem_tipo = 'qa', origem_id = 'q1', origem_estado = 'auto-tests' WHERE id = 'k500'");
    const r = b.corre([...RESOLVER, '--commit', SHA, '--pontos-cegos', 'p.json', '--teste', 'Um :: 1. Abre. 2. Vê.', '--teste', 'Dois :: 1. Fecha. 2. Vê.', '--sem-provas', 'só no telemóvel']);
    assert.equal(r.codigo, 0, r.err);
    const linha = /\n\nFicou por testar: outro fuso horário \(só há esta máquina\)\.$/;
    assert.match(b.textos()[1], linha);
    assert.match(b.db.prepare("SELECT resolution FROM qa_tickets WHERE id = 'q1'").get().resolution, linha);
    const filhos = b.db.prepare("SELECT descricao FROM kanban_cartoes WHERE pai_id = 'k500'").all();
    assert.equal(filhos.length, 2);
    for (const f of filhos) assert.doesNotMatch(f.descricao, /Ficou por testar/);
  });
});

test('KAN-483: as respostas leem-se com ou sem o BOM do PowerShell', () => {
  assert.deepEqual(lerRespostas('\uFEFF{"pontos":{}}'), { pontos: {} });
  assert.throws(() => lerRespostas('pontos'), SyntaxError);
});
