// O script dos objetivos (scripts/objetivos.mjs), com que o Claude escreve os
// roadmaps que a equipa pede no back office: lê os argumentos e recusa os que
// não conhece (sem chegar ao wrangler; o --prod saiu, com a razão), escolhe o
// alvo (a base da equipa por omissão, a base isolada com --local) e o SQL de
// cada comando corre contra o esquema verdadeiro (SQLite com as migrações da
// base da equipa): os pedidos com o contexto todo, o ver em árvore e em JSON,
// o escrever e o detalhar num só lote (os passos do Claude com o nome dele,
// as ligações e o pedido limpo), relidos pelos uuids; uma recusa não gera SQL
// nenhum, e a guarda de cada instrução não deixa nada se o objetivo mudou
// entre a leitura e a escrita. O juntar está em objetivos-partilhados.test.js.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { baseDaEquipa } from './lib/bd.js';
import { MAX_NIVEIS, MAX_PASSOS, PASSO_POSICAO } from '../worker/src/lib/objetivos.js';
import {
  lerArgumentos, alvoDe, confereAlvo, confereLeitura, principal, ErroObjetivos, textoDoFicheiro, sqlPedidos, sqlObjetivo, sqlPasso,
  sqlReler, dadosDosPedidos, textoDosPedidos, planoDoRoadmap, planoDoDetalhe, objetivoDasLinhas, escolherUm, diasAte, mensagemPorMigrar,
  ALVOS, ORIGENS, COMANDOS,
} from '../scripts/objetivos.mjs';
import { erroDoWrangler } from '../scripts/kanban.mjs';

// 2026-12-11, 10:00 em Lisboa (inverno: UTC)
const AGORA = Date.parse('2026-12-11T10:00:00Z');
const HOJE = '2026-12-11';
const HOSTIL = "Não abre; DROP TABLE objetivos; --\nsegunda linha com 'plicas', \"aspas\", /* e */ um ? solto;\nBEGIN TRANSACTION; e COMMIT; no meio";
const ID_O = '1a2b3c4d-0000-4000-8000-000000000001';
const ID_O2 = '1a2b3c4d-0000-4000-8000-000000000002';
const ID_O3 = '9f9f9f9f-0000-4000-8000-000000000003';

let seq = 0;

// Recebe: nada.
// Devolve: a base da equipa em memória (SQLite com as migrações de migrations-equipa/).
const novaBase = () => baseDaEquipa()._db;

// Recebe: db; extra — as colunas a mudar.
// Devolve: o id; insere um objetivo à mão, como se a rota o tivesse criado.
function poeObjetivo(db, extra = {}) {
  const l = Object.assign({ id: ID_O, dono_id: '111', dono_nome: 'Marina', titulo: 'Lançar a app em Espanha', descricao: 'Ter 50 senhorios espanhóis.',
    data_alvo: '2027-03-31', pedido_at: AGORA - 86400000, pedido_nota: 'Começa pela parte legal.', created_at: 1, updated_at: 1 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO objetivos (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
  return l.id;
}

// Recebe: db; extra — as colunas (id e titulo pelo menos).
// Devolve: o id; insere um passo à mão.
function poePasso(db, extra) {
  const l = Object.assign({ objetivo_id: ID_O, pai_id: null, nota: '', inicio: null, fim: null, posicao: PASSO_POSICAO, autor_id: '111', created_at: 2, updated_at: 2 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO objetivos_passos (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
  return l.id;
}

// Recebe: db.
// Devolve: as contagens das três tabelas (para provar que uma recusa não mexeu em nada).
const contagens = (db) => Object.fromEntries(['objetivos', 'objetivos_passos', 'objetivos_ligacoes']
  .map((t) => [t, db.prepare('SELECT COUNT(*) AS n FROM ' + t).get().n]));

// Recebe: bases — { equipa, local }, a base SQLite de cada alvo.
// Devolve: { ler, escrever, chamadas } — executores como os do wrangler, que passam
// pelas mesmas guardas e correm a escrita numa transação pelo texto do ficheiro.
function executoresDe(bases) {
  const chamadas = [];
  return {
    chamadas,
    ler(a, instrucoes) {
      confereLeitura(a, instrucoes);
      chamadas.push({ tipo: 'ler', alvo: a.nome, instrucoes });
      try {
        return instrucoes.map((s) => bases[a.nome].prepare(s).all());
      } catch (e) {
        const w = erroDoWrangler(e.message);
        throw new ErroObjetivos(w.tipo === 'por-migrar' ? mensagemPorMigrar(a, w.tabela) : w.mensagem);
      }
    },
    escrever(a, instrucoes) {
      confereAlvo(a);
      chamadas.push({ tipo: 'escrever', alvo: a.nome, instrucoes });
      const db = bases[a.nome];
      db.exec('BEGIN');
      try { db.exec(textoDoFicheiro(instrucoes, 'teste')); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

// Recebe: argv; bases — { equipa, local }; ficheiros (opcional) — { caminho: texto }.
// Devolve: { codigo, out, err, chamadas } do principal, com o relógio e os ids previsíveis.
function corre(argv, bases, ficheiros = {}) {
  let out = '', err = '';
  const ex = executoresDe(bases);
  const deps = {
    ler: ex.ler, escrever: ex.escrever, agora: () => AGORA, uuid: () => 'p0000000-0000-4000-8000-' + String(++seq).padStart(12, '0'),
    lerFicheiro: (f) => { if (!(f in ficheiros)) { const e = new Error('não há'); e.code = 'ENOENT'; throw e; } return ficheiros[f]; },
  };
  const codigo = principal(argv, deps, { out: (x) => { out += x; }, err: (x) => { err += x; } });
  return { codigo, out, err, chamadas: ex.chamadas };
}

// Um roadmap de exemplo: quatro passos abrangentes, com datas e dependências, e um com subpassos.
const ROADMAP = {
  passos: [
    { ref: 'legal', titulo: 'Perceber a lei do arrendamento espanhola', inicio: '2026-12-11', fim: '2027-01-10', nota: HOSTIL },
    { ref: 'produto', titulo: 'Adaptar a app', inicio: '2027-01-10', fim: '2027-02-28', depende: ['legal'],
      passos: [{ ref: 'textos', titulo: 'Traduzir os textos', inicio: '2027-01-10', fim: '2027-01-31' }] },
    { ref: 'mercado', titulo: 'Encontrar os primeiros senhorios', inicio: '2027-01-01', fim: '2027-02-28' },
    { ref: 'lancar', titulo: 'Lançar', inicio: '2027-03-01', fim: '2027-03-31', depende: ['produto', 'mercado'] },
  ],
};
const json = (x) => JSON.stringify(x);

describe('os argumentos e o alvo', () => {
  test('lê os cinco comandos, o alvo (a base da equipa por omissão, --local) e o --ficheiro nas duas formas', () => {
    assert.deepEqual(COMANDOS, ['pedidos', 'ver', 'escrever', 'detalhar', 'juntar']);
    assert.deepEqual(lerArgumentos(['pedidos']), { comando: 'pedidos', alvo: 'equipa', json: false, id: null, ficheiro: null });
    assert.equal(lerArgumentos(['pedidos', '--json']).json, true);
    assert.equal(lerArgumentos(['ver', ID_O, '--local']).alvo, 'local');
    assert.deepEqual(lerArgumentos(['escrever', '1a2b3c4d', '--ficheiro', 'r.json']), { comando: 'escrever', alvo: 'equipa', json: false, id: '1a2b3c4d', ficheiro: 'r.json' });
    assert.equal(lerArgumentos(['detalhar', '1a2b3c4d', '--ficheiro=--estranho.json', '--local']).ficheiro, '--estranho.json');
    assert.equal(lerArgumentos(['juntar', '--local']).alvo, 'local');
  });

  test('recusa com o uso (código 2) o que não conhece, antes de qualquer leitura', () => {
    const casos = [
      [[], /Falta o comando/], [['apagar'], /Não conheço o comando/], [['pedidos', '--loca'], /não aceita a opção --loca/],
      [['ver'], /Falta o id do objetivo/], [['ver', ID_O, 'outro'], /Não sei o que fazer/], [['ver', 'abc'], /não serve/],
      [['ver', "1a2b3c4d' OR 1=1"], /não serve/], [['escrever', ID_O], /precisa de --ficheiro/], [['pedidos', '--prod'], /O --prod saiu.*base só/],
      [['escrever', ID_O, '--ficheiro', 'r.json', '--prod'], /O --prod saiu/], [['juntar', '--json'], /não aceita a opção --json/],
      [['escrever', ID_O, '--ficheiro', 'a', '--ficheiro', 'b'], /vem duas vezes/], [['pedidos', '--json=1'], /não leva valor/],
      [['detalhar', ID_O, '--ficheiro'], /precisa de um valor/],
    ];
    for (const [argv, re] of casos) {
      assert.throws(() => lerArgumentos(argv), (e) => e instanceof ErroObjetivos && e.codigo === 2 && re.test(e.message) && /Uso:/.test(e.message), argv.join(' '));
    }
    const bases = { equipa: novaBase(), local: novaBase() };
    const r = corre(['pedidos', '--loca'], bases);
    assert.equal(r.codigo, 2);
    assert.equal(r.chamadas.length, 0);
  });

  test('só os dois alvos passam, tal e qual, e as bases dos ambientes só se leem; as leituras são só SELECT', () => {
    for (const n of ['equipa', 'local']) assert.deepEqual(confereAlvo(alvoDe(n)), ALVOS[n]);
    assert.deepEqual(ALVOS.equipa, { nome: 'equipa', local: false, base: 'gestor-imobiliario-equipa' });
    assert.deepEqual(ALVOS.local, { nome: 'local', local: true, base: 'gestor-imobiliario-equipa' });
    for (const mau of [{ nome: 'local', local: false, base: 'gestor-imobiliario-equipa' }, { nome: 'equipa', local: true, base: 'gestor-imobiliario-equipa' },
      { nome: 'equipa', local: false, base: 'gestor-imobiliario' }, ORIGENS.prod, ORIGENS.dev, ORIGENS['local-ambiente'], null, {}]) {
      assert.throws(() => confereAlvo(mau), ErroObjetivos, JSON.stringify(mau));
    }
    for (const o of Object.values(ORIGENS)) assert.doesNotThrow(() => confereLeitura(o, ['SELECT 1']), o.nome);
    assert.throws(() => confereLeitura({ nome: 'prod', local: true, base: 'gestor-imobiliario' }, ['SELECT 1']), /Recuso ler/);
    assert.throws(() => alvoDe('staging'), ErroObjetivos);
    assert.throws(() => alvoDe('prod'), ErroObjetivos, 'a produção não é um alvo');
    for (const s of [...sqlPedidos(), ...sqlObjetivo('1a2b3c4d'), ...sqlPasso("1a2b'--x"), ...sqlReler(['a', 'b'], ID_O, null)]) {
      assert.doesNotThrow(() => confereLeitura(alvoDe('equipa'), [s]), s);
    }
    assert.throws(() => confereLeitura(alvoDe('equipa'), ['DELETE FROM objetivos']), /só SELECT/);
    assert.throws(() => confereLeitura(alvoDe('equipa'), ['SELECT 1; DELETE FROM objetivos']), /só SELECT/);
  });

  test('cada comando vai ao alvo pedido: a base da equipa por omissão e a base isolada com --local', () => {
    const bases = { equipa: novaBase(), local: novaBase() };
    poeObjetivo(bases.local, { titulo: 'Só na isolada' });
    assert.match(corre(['pedidos'], bases).out, /Não há pedidos .*na base da equipa/);
    const p = corre(['pedidos', '--local'], bases);
    assert.match(p.out, /Só na isolada/);
    assert.deepEqual(p.chamadas.map((c) => c.alvo), ['local']);
    const ficheiros = { 'r.json': json(ROADMAP) };
    const e = corre(['escrever', ID_O.slice(0, 8), '--ficheiro', 'r.json', '--local'], bases, ficheiros);
    assert.equal(e.codigo, 0, e.err);
    assert.deepEqual([...new Set(e.chamadas.map((c) => c.alvo))], ['local']);
    assert.equal(contagens(bases.equipa).objetivos_passos, 0);
    assert.equal(contagens(bases.local).objetivos_passos, 5);
  });
});

describe('os pedidos', () => {
  // Recebe: nada. Devolve: a base com objetivos e passos de todos os casos.
  function baseComPedidos() {
    const db = novaBase();
    poeObjetivo(db);                                                                                  // pedido aberto, sem passos: entra
    poeObjetivo(db, { id: ID_O2, titulo: 'Sem pedido', pedido_at: null });                            // sem pedido: fica de fora
    poeObjetivo(db, { id: 'removido-0000', titulo: 'Removido', removed_at: 5 });                      // removido: fica de fora
    poeObjetivo(db, { id: 'compassos-000', titulo: 'Com passos' });                                   // tem passos vivos: fica de fora
    poePasso(db, { id: 'vivo-0000', objetivo_id: 'compassos-000', titulo: 'Vivo' });
    poeObjetivo(db, { id: ID_O3, titulo: 'Abrir escritório', data_alvo: '2027-06-30', pedido_at: null, dono_nome: 'Rui', dono_id: '222' });
    poePasso(db, { id: 'pa-0000000', objetivo_id: ID_O3, titulo: 'Escolher a cidade', inicio: '2026-12-01', fim: '2027-01-31', posicao: 1024 });
    poePasso(db, { id: 'pb-0000000', objetivo_id: ID_O3, titulo: 'Arrendar o espaço', inicio: '2027-02-01', fim: '2027-04-30', posicao: 2048 });
    poePasso(db, { id: 'pc-0000000', objetivo_id: ID_O3, titulo: 'Contratar', inicio: '2026-11-01', fim: '2026-12-01', posicao: 3072 });
    poePasso(db, { id: 'pb1-000000', objetivo_id: ID_O3, pai_id: 'pb-0000000', titulo: 'Visitar espaços', inicio: '2027-02-01', fim: '2027-03-15',
      nota: 'Três por semana.', detalhe_pedido_at: AGORA - 3600000, detalhe_pedido_nota: 'Parte em visitas e negociação.' });
    poePasso(db, { id: 'pb2-000000', objetivo_id: ID_O3, pai_id: 'pb-0000000', titulo: 'Assinar', inicio: '2027-03-16', fim: '2027-04-30', posicao: 2048 });
    poePasso(db, { id: 'morto-0000', objetivo_id: ID_O3, titulo: 'Removido', detalhe_pedido_at: 9, removed_at: 10 });  // removido: fica de fora
    poePasso(db, { id: 'dorem-0000', objetivo_id: 'removido-0000', titulo: 'De um removido', detalhe_pedido_at: 9 }); // objetivo removido: fica de fora
    return db;
  }

  test('mostra os objetivos com pedido aberto e sem passos vivos, e os passos vivos de objetivos vivos com pedido de detalhe', () => {
    const db = baseComPedidos();
    const linhas = sqlPedidos().map((s) => db.prepare(s).all());
    const d = dadosDosPedidos(linhas, HOJE);
    assert.deepEqual(d.objetivos.map((o) => o.id), [ID_O]);
    assert.deepEqual(d.passos.map((p) => p.id), ['pb1-000000']);
    const o = d.objetivos[0];
    assert.deepEqual(o.dono, { id: '111', nome: 'Marina' });
    assert.equal(o.dias, 110);
    assert.deepEqual(o.intervalo, { inicio: HOJE, fim: '2027-03-31' });
    assert.equal(o.pedido.nota, 'Começa pela parte legal.');
    const p = d.passos[0];
    assert.equal(p.nivel, 2);
    assert.deepEqual(p.caminho, [{ id: 'pb-0000000', titulo: 'Arrendar o espaço' }]);
    assert.deepEqual(p.irmaos, [{ id: 'pb2-000000', titulo: 'Assinar', inicio: '2027-03-16', fim: '2027-04-30', estado: 'por-fazer' }]);
    assert.deepEqual(p.intervalo, { inicio: '2027-02-01', fim: '2027-03-15' });
    assert.equal(p.objetivo.titulo, 'Abrir escritório');
    assert.equal(p.recusa, null);
  });

  test('o texto dos pedidos tem o contexto todo e o comando com o alvo', () => {
    const db = baseComPedidos();
    const d = dadosDosPedidos(sqlPedidos().map((s) => db.prepare(s).all()), HOJE);
    const t = textoDosPedidos(d, alvoDe('local'));
    for (const frase of ['na base isolada (--local)', 'Objetivo 1a2b3c4d — «Lançar a app em Espanha»', 'Dono: Marina (111)', 'Ter 50 senhorios espanhóis.',
      'Data-alvo: 2027-03-31 (faltam 110 dias)', 'os passos vão de 2026-12-11 a 2027-03-31', 'Começa pela parte legal.',
      'node scripts/objetivos.mjs escrever 1a2b3c4d --ficheiro <roadmap.json> --local', 'Passo pb1-0000 — «Visitar espaços» (nível 2; os subpassos ficam no nível 3)',
      'Caminho: «Abrir escritório» › «Arrendar o espaço» › «Visitar espaços»', 'Datas: 2027-02-01 a 2027-03-15', 'Três por semana.',
      '[por fazer] «Assinar» (2027-03-16 a 2027-04-30)', 'Parte em visitas e negociação.', 'detalhar pb1-0000 --ficheiro <subpassos.json> --local']) {
      assert.ok(t.includes(frase), 'falta «' + frase + '» em:\n' + t);
    }
    assert.match(textoDosPedidos({ hoje: HOJE, objetivos: [], passos: [] }, alvoDe('equipa')), /^Não há pedidos de roadmap nem de detalhe na base da equipa/);
    assert.equal(diasAte(HOJE, '2026-12-12'), 'falta 1 dia');
    assert.equal(diasAte(HOJE, HOJE), 'é hoje');
    assert.equal(diasAte(HOJE, '2026-12-08'), 'passou há 3 dias');
  });

  test('pedidos --json dá a mesma forma, e diz quando o escrever ou o detalhar os recusaria', () => {
    const db = baseComPedidos();
    poeObjetivo(db, { id: 'passado-0000', titulo: 'Passado', data_alvo: '2026-12-01' });
    poePasso(db, { id: 'pb11-00000', objetivo_id: ID_O3, pai_id: 'pb1-000000', titulo: 'Já há um', inicio: '2027-02-01', fim: '2027-02-10' });
    const r = corre(['pedidos', '--json'], { equipa: db });
    assert.equal(r.codigo, 0, r.err);
    const j = JSON.parse(r.out);
    assert.equal(j.alvo, 'equipa');
    assert.equal(j.hoje, HOJE);
    const passado = j.objetivos.find((o) => o.id === 'passado-0000');
    assert.equal(passado.intervalo, null);
    assert.match(passado.recusa, /já passou/);
    assert.match(j.passos[0].recusa, /já tem 1 subpasso vivo/);
    assert.equal(r.chamadas.length, 1);
  });

  test('sem as tabelas, diz que falta a migração da base da equipa conforme o sítio', () => {
    const db = novaBase();
    db.exec('DROP TABLE objetivos_passos');
    const r = corre(['pedidos', '--local'], { local: db });
    assert.equal(r.codigo, 1);
    assert.match(r.err, /objetivos_passos ainda não existe na base isolada da equipa: aplica as migrações com .npx wrangler d1 migrations apply gestor-imobiliario-equipa --local/);
    assert.match(mensagemPorMigrar(alvoDe('equipa'), 'objetivos'), /migrations-equipa\/ chegam lá com o próximo deploy do ramo dev/);
    assert.match(mensagemPorMigrar(ORIGENS.prod, 'objetivos'), /não existe na produção .*nada|não há objetivos de antes/);
  });
});

describe('o escrever', () => {
  test('grava o roadmap num só lote: os passos do Claude em árvore, com o nome dele, as ligações e o pedido limpo', () => {
    const db = novaBase();
    poeObjetivo(db);
    const r = corre(['escrever', '1a2b3c4d', '--ficheiro', 'r.json'], { equipa: db }, { 'r.json': json(ROADMAP) });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /5 passos \(de 5\) e 3 ligações, de 2026-12-11 a 2027-03-31; o pedido ficou limpo/);
    assert.deepEqual(r.chamadas.map((c) => c.tipo), ['ler', 'escrever', 'ler']);
    const ps = db.prepare('SELECT * FROM objetivos_passos ORDER BY created_at, posicao').all();
    assert.equal(ps.length, 5);
    const porTitulo = Object.fromEntries(ps.map((p) => [p.titulo, p]));
    assert.ok(ps.every((p) => p.autor_id === 'claude' && p.autor_nome === 'Claude' && p.objetivo_id === ID_O && p.created_at === AGORA && p.removed_at == null));
    assert.equal(porTitulo['Traduzir os textos'].pai_id, porTitulo['Adaptar a app'].id);
    assert.equal(porTitulo['Adaptar a app'].pai_id, null);
    assert.deepEqual(['Perceber a lei do arrendamento espanhola', 'Adaptar a app', 'Encontrar os primeiros senhorios', 'Lançar'].map((t) => porTitulo[t].posicao),
      [1024, 2048, 3072, 4096]);
    assert.equal(porTitulo['Perceber a lei do arrendamento espanhola'].nota, HOSTIL);
    const ligs = db.prepare('SELECT passo_id, depende_de FROM objetivos_ligacoes').all().map((l) => [l.passo_id, l.depende_de].map((id) => ps.find((p) => p.id === id).titulo));
    assert.deepEqual(ligs.sort(), [['Adaptar a app', 'Perceber a lei do arrendamento espanhola'], ['Lançar', 'Adaptar a app'], ['Lançar', 'Encontrar os primeiros senhorios']].sort());
    const o = db.prepare('SELECT * FROM objetivos WHERE id = ?').get(ID_O);
    assert.equal(o.pedido_at, null);
    assert.equal(o.pedido_nota, '');
    assert.equal(o.updated_at, AGORA);
    // a base da equipa não tem audit_log: o rasto de uma escrita do Claude são os passos dele
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'audit_log'").get().n, 0);
    assert.doesNotMatch(r.chamadas.find((c) => c.tipo === 'escrever').instrucoes.join('\n'), /audit_log/);
  });

  test('recusa um objetivo que já tem passos vivos, sem gerar SQL', () => {
    const db = novaBase();
    poeObjetivo(db);
    poePasso(db, { id: 'vivo-0000', titulo: 'Um passo à mão', inicio: '2026-12-11', fim: '2026-12-20' });
    const antes = contagens(db);
    const r = corre(['escrever', ID_O, '--ficheiro', 'r.json'], { equipa: db }, { 'r.json': json(ROADMAP) });
    assert.equal(r.codigo, 1);
    assert.match(r.err, /já tem 1 passo vivo/);
    assert.deepEqual(r.chamadas.map((c) => c.tipo), ['ler']);
    assert.deepEqual(contagens(db), antes);
    // um passo removido não conta como vivo
    db.prepare('UPDATE objetivos_passos SET removed_at = 5').run();
    assert.equal(corre(['escrever', ID_O, '--ficheiro', 'r.json'], { equipa: db }, { 'r.json': json(ROADMAP) }).codigo, 0);
  });

  test('recusa um JSON com uma data fora do intervalo (de hoje à data-alvo), sem gerar SQL', () => {
    const db = novaBase();
    poeObjetivo(db);
    const antes = contagens(db);
    for (const [inicio, fim] of [['2026-12-10', '2027-01-10'], ['2027-01-01', '2027-04-01']]) {
      const mau = { passos: [{ ref: 'a', titulo: 'Fora', inicio, fim }] };
      const r = corre(['escrever', ID_O, '--ficheiro', 'r.json'], { equipa: db }, { 'r.json': json(mau) });
      assert.equal(r.codigo, 1);
      assert.match(r.err, /O JSON não serve: O passo «a» sai de 2026-12-11 a 2027-03-31\. Nada foi escrito\./);
      assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
    }
    assert.throws(() => planoDoRoadmap({ objetivo: db.prepare('SELECT * FROM objetivos').get(), passos: [], entrada: { passos: [{ ref: 'a', titulo: 'x' }] },
      hoje: HOJE, agora: AGORA, novoId: () => 'x' }), /precisa do início e do fim/);
    assert.deepEqual(contagens(db), antes);
  });

  test('recusa um objetivo removido ou com a data-alvo já passada, um ficheiro que não é JSON e um que não existe', () => {
    const db = novaBase();
    poeObjetivo(db, { removed_at: AGORA - 1000 });
    poeObjetivo(db, { id: ID_O3, data_alvo: '2026-12-10' });
    const f = { 'r.json': json(ROADMAP), 'mau.json': '{"passos": [', 'bom.json': '﻿' + json({ passos: [{ ref: 'a', titulo: 'x', inicio: HOJE, fim: HOJE }] }) };
    const antes = contagens(db);
    assert.match(corre(['escrever', ID_O, '--ficheiro', 'r.json'], { equipa: db }, f).err, /foi removido/);
    assert.match(corre(['escrever', ID_O3, '--ficheiro', 'r.json'], { equipa: db }, f).err, /data-alvo do objetivo 9f9f9f9f \(2026-12-10\) já passou/);
    const naoJson = corre(['escrever', ID_O3, '--ficheiro', 'mau.json'], { equipa: db }, f);
    assert.match(naoJson.err, /não é JSON/);
    assert.equal(naoJson.chamadas.length, 0);
    assert.match(corre(['escrever', ID_O3, '--ficheiro', 'falta.json'], { equipa: db }, f).err, /não existe/);
    assert.deepEqual(contagens(db), antes);
    // a data-alvo hoje ainda serve (o intervalo é de um dia), e o BOM do ficheiro não atrapalha
    db.prepare('UPDATE objetivos SET data_alvo = ? WHERE id = ?').run(HOJE, ID_O3);
    assert.equal(corre(['escrever', ID_O3, '--ficheiro', 'bom.json'], { equipa: db }, f).codigo, 0);
  });

  test('sem data-alvo, os passos ficam sem datas (e um passo com datas recusa-se)', () => {
    const db = novaBase();
    poeObjetivo(db, { data_alvo: null });
    const comDatas = corre(['escrever', ID_O, '--ficheiro', 'r.json'], { equipa: db }, { 'r.json': json(ROADMAP) });
    assert.match(comDatas.err, /fica sem datas/);
    const semDatas = { passos: [{ ref: 'a', titulo: 'Primeiro' }, { ref: 'b', titulo: 'Segundo', depende: ['a'] }] };
    const r = corre(['escrever', ID_O, '--ficheiro', 'r.json'], { equipa: db }, { 'r.json': json(semDatas) });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /2 passos \(de 2\) e 1 ligação, sem datas/);
    assert.ok(db.prepare('SELECT * FROM objetivos_passos').all().every((p) => p.inicio == null && p.fim == null));
  });

  test('o teto de passos conta com os removidos que o Anular pode repor', () => {
    const db = novaBase();
    poeObjetivo(db, { data_alvo: null });
    const ins = db.prepare("INSERT INTO objetivos_passos (id, objetivo_id, titulo, autor_id, created_at, updated_at, removed_at) VALUES (?, ?, 'r', '111', 1, 1, 5)");
    for (let i = 0; i < MAX_PASSOS - 1; i++) ins.run('rem-' + i, ID_O);
    const dois = { passos: [{ ref: 'a', titulo: 'A' }, { ref: 'b', titulo: 'B' }] };
    const r = corre(['escrever', ID_O, '--ficheiro', 'r.json'], { equipa: db }, { 'r.json': json(dois) });
    assert.match(r.err, new RegExp('até ' + MAX_PASSOS + ' passos'));
    assert.ok(!r.chamadas.some((c) => c.tipo === 'escrever'));
  });

  test('se o objetivo mudou entre a leitura e a escrita, a guarda não deixa nada (nem o rasto)', () => {
    for (const mexer of [
      (db) => poePasso(db, { id: 'entretanto', titulo: 'Escrito entretanto', inicio: HOJE, fim: HOJE }),
      (db) => db.prepare("UPDATE objetivos SET data_alvo = '2027-02-01'").run(),
      (db) => db.prepare('UPDATE objetivos SET removed_at = 7').run(),
    ]) {
      const db = novaBase();
      poeObjetivo(db);
      const objetivo = db.prepare('SELECT * FROM objetivos').get();
      const plano = planoDoRoadmap({ objetivo, passos: [], entrada: ROADMAP, hoje: HOJE, agora: AGORA, novoId: () => 'g-' + (++seq) });
      mexer(db);
      const antes = contagens(db);
      db.exec('BEGIN');
      db.exec(textoDoFicheiro(plano.sql, 'teste'));
      db.exec('COMMIT');
      assert.deepEqual(contagens(db), antes);
      assert.notEqual(db.prepare('SELECT pedido_at FROM objetivos').get().pedido_at, null);
    }
    // e o comando di-lo, em vez de dizer que escreveu
    const db = novaBase();
    poeObjetivo(db);
    const ex = executoresDe({ equipa: db });
    let err = '';
    const codigo = principal(['escrever', ID_O, '--ficheiro', 'r.json'], {
      ler: ex.ler, agora: () => AGORA, uuid: () => 'h-' + (++seq), lerFicheiro: () => json(ROADMAP),
      escrever: (a, sql) => { poePasso(db, { id: 'corrida', titulo: 'Corrida', inicio: HOJE, fim: HOJE }); ex.escrever(a, sql); },
    }, { out: () => {}, err: (x) => { err += x; } });
    assert.equal(codigo, 1);
    assert.match(err, /Nada ficou escrito: o objetivo mudou entre a leitura e a escrita/);
  });
  test('se a escrita falha no wrangler, diz o erro e quantos passos a releitura encontrou', () => {
    const db = novaBase();
    poeObjetivo(db);
    const ex = executoresDe({ equipa: db });
    let err = '';
    const codigo = principal(['escrever', ID_O, '--ficheiro', 'r.json'], {
      ler: ex.ler, agora: () => AGORA, uuid: () => 'f-' + (++seq), lerFicheiro: () => json(ROADMAP),
      escrever: () => { throw new ErroObjetivos('O wrangler falhou: rede.'); },
    }, { out: () => {}, err: (x) => { err += x; } });
    assert.equal(codigo, 1);
    assert.match(err, /O wrangler falhou: rede\. Ficaram 0 de 5 passos\./);
    assert.equal(contagens(db).objetivos_passos, 0);
  });
});

describe('os ids e o ver', () => {
  test('os ids aceitam os primeiros 8 caracteres (sem caixa) quando só servem a um', () => {
    const db = novaBase();
    poeObjetivo(db);
    poeObjetivo(db, { id: ID_O2, titulo: 'Outro com o mesmo começo' });
    assert.match(corre(['ver', ID_O2], { equipa: db }).out, /Outro com o mesmo começo/);
    assert.match(corre(['ver', ID_O2.toUpperCase()], { equipa: db }).out, /Outro com o mesmo começo/);
    const amb = corre(['ver', '1a2b3c4d'], { equipa: db });
    assert.equal(amb.codigo, 1);
    assert.match(amb.err, /serve a mais do que um objetivo/);
    const nada = corre(['ver', 'ffffffff'], { equipa: db });
    assert.match(nada.err, /Não há nenhum objetivo «ffffffff» na base da equipa/);
    assert.throws(() => escolherUm([], 'abcdefgh', 'passo', alvoDe('local')), /na base isolada/);
  });

  test('o ver mostra a árvore, os estados, o progresso e só as ligações entre passos vivos; --json dá a forma Objetivo', () => {
    const db = novaBase();
    poeObjetivo(db, { pedido_at: null });
    poePasso(db, { id: 'a-00000000', titulo: 'Feito', inicio: '2026-11-01', fim: '2026-11-30', feito_at: 5, posicao: 1024 });
    poePasso(db, { id: 'b-00000000', titulo: 'Atrasado', inicio: '2026-11-15', fim: '2026-12-10', posicao: 2048, autor_id: 'claude' });
    poePasso(db, { id: 'c-00000000', titulo: 'A decorrer', inicio: '2026-12-01', fim: '2027-01-10', posicao: 3072 });
    poePasso(db, { id: 'b1-0000000', pai_id: 'b-00000000', titulo: 'Sub atrasado', inicio: '2026-11-15', fim: '2026-11-20', posicao: 1024,
      detalhe_pedido_at: AGORA, detalhe_pedido_nota: 'Mais fino.' });
    poePasso(db, { id: 'x-00000000', titulo: 'Removido', removed_at: 9 });
    db.prepare('INSERT INTO objetivos_ligacoes (passo_id, depende_de, objetivo_id, created_at) VALUES (?, ?, ?, 1), (?, ?, ?, 1)')
      .run('c-00000000', 'b-00000000', ID_O, 'c-00000000', 'x-00000000', ID_O);
    const t = corre(['ver', ID_O], { equipa: db }).out;
    assert.match(t, /Feitos: 1 de 3 passos de cima; 2 atrasados \(em todos os níveis\)\./);
    assert.match(t, /\n {2}\[feito\] «Feito» \(2026-11-01 a 2026-11-30\) · a-000000\n/);
    assert.match(t, /\n {2}\[atrasado\] «Atrasado» \(2026-11-15 a 2026-12-10\) · b-000000 · do Claude\n {5}\[atrasado\] «Sub atrasado»/);
    assert.match(t, /pedido de detalhe a .*: Mais fino\./);
    assert.match(t, /\[a decorrer\] «A decorrer».*\n {5}depende de: «Atrasado»\n/);
    assert.ok(!t.includes('Removido'));
    const j = JSON.parse(corre(['ver', ID_O, '--json'], { equipa: db }).out).objetivo;
    assert.deepEqual(j.passos.map((p) => [p.id, p.nivel, p.estado]), [['a-00000000', 1, 'feito'], ['b-00000000', 1, 'atrasado'], ['b1-0000000', 2, 'atrasado'],
      ['c-00000000', 1, 'a-decorrer']]);
    assert.deepEqual(j.ligacoes, [{ passo_id: 'c-00000000', depende_de: 'b-00000000' }]);
    assert.deepEqual(j.progresso, { feitos: 1, total: 3 });
    assert.equal(j.atrasados, 2);
    assert.equal(j.hoje, HOJE);
    assert.deepEqual(j.passos[1].autor, { id: 'claude', nome: 'Claude' });
    assert.deepEqual(j.passos[0].autor, { id: '111', nome: 'Marina' });
    assert.deepEqual(j.passos[2].detalhe_pedido, { at: AGORA, nota: 'Mais fino.' });
    assert.equal(objetivoDasLinhas(db.prepare('SELECT * FROM objetivos').get(), [], [], HOJE).passos.length, 0);
  });
});

describe('o detalhar', () => {
  // Recebe: nada. Devolve: a base com um objetivo e o passo «p1» (com pedido de detalhe) e um irmão.
  function baseDoDetalhe() {
    const db = novaBase();
    poeObjetivo(db, { pedido_at: null });
    poePasso(db, { id: 'p1-0000000', titulo: 'Adaptar a app', inicio: '2027-01-10', fim: '2027-02-28', detalhe_pedido_at: AGORA - 5000, detalhe_pedido_nota: 'Parte isto.' });
    poePasso(db, { id: 'p2-0000000', titulo: 'Lançar', inicio: '2027-03-01', fim: '2027-03-31', posicao: 2048 });
    return db;
  }
  const SUB = { passos: [
    { ref: 'textos', titulo: 'Traduzir os textos', inicio: '2027-01-10', fim: '2027-01-31' },
    { ref: 'moeda', titulo: 'Rever impostos e moeda', inicio: '2027-01-10', fim: '2027-02-15' },
    { ref: 'testar', titulo: 'Testar com senhorios', inicio: '2027-02-15', fim: '2027-02-28', depende: ['textos', 'moeda'] },
  ] };

  test('grava os subpassos no nível seguinte, dentro das datas do passo, e limpa o pedido de detalhe', () => {
    const db = baseDoDetalhe();
    const r = corre(['detalhar', 'p1-00000', '--ficheiro', 's.json', '--local'], { local: db }, { 's.json': json(SUB) });
    assert.equal(r.codigo, 0, r.err);
    assert.match(r.out, /3 subpassos \(de 3, a partir do nível 2\) e 2 ligações, de 2027-01-10 a 2027-02-28; o pedido de detalhe ficou limpo/);
    assert.match(r.out, /ver 1a2b3c4d --local/);
    const subs = db.prepare("SELECT * FROM objetivos_passos WHERE pai_id = 'p1-0000000' ORDER BY posicao").all();
    assert.deepEqual(subs.map((s) => [s.titulo, s.posicao, s.autor_id]), [['Traduzir os textos', 1024, 'claude'], ['Rever impostos e moeda', 2048, 'claude'],
      ['Testar com senhorios', 3072, 'claude']]);
    const p1 = db.prepare("SELECT * FROM objetivos_passos WHERE id = 'p1-0000000'").get();
    assert.equal(p1.detalhe_pedido_at, null);
    assert.equal(p1.detalhe_pedido_nota, '');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM objetivos_ligacoes').get().n, 2);
    assert.ok(subs.every((s) => s.autor_nome === 'Claude'), 'com o nome do Claude no passo');
  });

  test('recusa um passo que já tem subpassos, datas fora das do passo, o último nível e um passo removido, sem gerar SQL', () => {
    const db = baseDoDetalhe();
    poePasso(db, { id: 'p1a-000000', pai_id: 'p1-0000000', titulo: 'Já está', inicio: '2027-01-10', fim: '2027-01-20' });
    const f = { 's.json': json(SUB), 'fora.json': json({ passos: [{ ref: 'a', titulo: 'Fora', inicio: '2027-01-01', fim: '2027-01-20' }] }) };
    const antes = contagens(db);
    const r = corre(['detalhar', 'p1-0000000', '--ficheiro', 's.json'], { equipa: db }, f);
    assert.match(r.err, /já tem 1 subpasso vivo/);
    assert.deepEqual(r.chamadas.map((c) => c.tipo), ['ler']);
    assert.match(corre(['detalhar', 'p2-0000000', '--ficheiro', 'fora.json'], { equipa: db }, f).err, /sai de 2027-03-01 a 2027-03-31/);
    // uma cadeia até ao último nível
    let pai = 'p2-0000000';
    for (let n = 2; n <= MAX_NIVEIS; n++) pai = poePasso(db, { id: 'n' + n + '-0000000', pai_id: pai, titulo: 'Nível ' + n, inicio: '2027-03-01', fim: '2027-03-31' });
    assert.match(corre(['detalhar', pai, '--ficheiro', 's.json'], { equipa: db }, f).err, new RegExp('nível ' + MAX_NIVEIS + ', o último'));
    db.prepare("UPDATE objetivos_passos SET removed_at = 3 WHERE id = 'p2-0000000'").run();
    assert.match(corre(['detalhar', 'p2-0000000', '--ficheiro', 'fora.json'], { equipa: db }, f).err, /foi removido/);
    const antesDoObjetivo = contagens(db);
    assert.deepEqual(antesDoObjetivo.objetivos_passos - antes.objetivos_passos, MAX_NIVEIS - 1);
    db.prepare('UPDATE objetivos SET removed_at = 4').run();
    assert.match(corre(['detalhar', 'p1a-000000', '--ficheiro', 's.json'], { equipa: db }, f).err, /objetivo 1a2b3c4d deste passo foi removido/);
    assert.deepEqual(contagens(db), antesDoObjetivo);
  });

  test('um passo sem datas recebe subpassos sem datas, e a guarda apanha datas mudadas entretanto', () => {
    const db = novaBase();
    poeObjetivo(db, { data_alvo: null, pedido_at: null });
    poePasso(db, { id: 's1-0000000', titulo: 'Sem datas', detalhe_pedido_at: 1 });
    const sem = { passos: [{ ref: 'a', titulo: 'A' }, { ref: 'b', titulo: 'B', depende: ['a'], passos: [{ ref: 'b1', titulo: 'B1' }] }] };
    const ps = db.prepare('SELECT * FROM objetivos_passos').all();
    const plano = planoDoDetalhe({ passo: ps[0], objetivo: db.prepare('SELECT * FROM objetivos').get(), passos: ps, entrada: sem, agora: AGORA, novoId: () => 'd-' + (++seq) });
    assert.equal(plano.nivel, 2);
    assert.equal(plano.intervalo, null);
    assert.deepEqual(plano.itens.map((i) => [i.ref, i.nivel]), [['a', 2], ['b', 2], ['b1', 3]]);
    db.prepare("UPDATE objetivos_passos SET inicio = '2027-01-01', fim = '2027-01-31'").run();
    const antes = contagens(db);
    db.exec('BEGIN'); db.exec(textoDoFicheiro(plano.sql, 'teste')); db.exec('COMMIT');
    assert.deepEqual(contagens(db), antes);
    db.prepare('UPDATE objetivos_passos SET inicio = NULL, fim = NULL').run();
    db.exec('BEGIN'); db.exec(textoDoFicheiro(plano.sql, 'teste')); db.exec('COMMIT');
    assert.equal(contagens(db).objetivos_passos, 4);
    assert.equal(db.prepare("SELECT detalhe_pedido_at FROM objetivos_passos WHERE id = 's1-0000000'").get().detalhe_pedido_at, null);
  });
});
