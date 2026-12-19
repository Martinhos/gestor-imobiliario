// Os objetivos da equipa e os roadmaps no servidor (worker/src/rotas/objetivos.js):
// as rotas /api/equipa/objetivos pelo caminho do back office (equipa-api.js),
// com e sem ENV_NAME (existem nos dois ambientes, os dois na base da equipa,
// EQUIPA_DB; o rasto fica no audit_log da base do ambiente, DB). Quem
// entra (um papel da equipa), quem vê o quê (o dono e o master; a qualquer
// outra pessoa, 404 em todas as rotas de um objetivo que não é dela), as
// recusas no campo certo pelas regras da lib/objetivos.js, o remover brando
// dos passos com os descendentes e o repor, os pedidos ao Claude, o rasto
// antes de cada escrita (sem o título nem a nota), as leituras num número
// fixo de consultas e a pesquisa da lista (?q=), só no que a lista mostra.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { ambiente, auditoria } from './lib/api.js';
import { chamar, corpoDe, MASTER, SUPORTE, DEV, ADMIN, ADMIN_E_DEV, COMERCIAL, SEM_CARGO } from './lib/equipa.js';
import { rotasObjetivos } from '../worker/src/rotas/objetivos.js';
import {
  hojeEmLisboa, somarDias, semAcentos, termosDaPesquisa, casaPesquisa, MAX_OBJETIVOS, MAX_PASSOS, MAX_NIVEIS, MAX_PESQUISA, PASSO_POSICAO,
} from '../worker/src/lib/objetivos.js';

const O = '/api/equipa/objetivos';
const NAO_HA = 'Esse objetivo não existe.';
const hoje = hojeEmLisboa();
const ontem = somarDias(hoje, -1);
const amanha = somarDias(hoje, 1);
const daquiA = (n) => somarDias(hoje, n);

/* ------------------------------- armações ------------------------------- */

/* Uma chamada às rotas (pelo equipa-api.js) com o estado e o JSON juntos.
   Recebe: env; eu; method; path; corpo (opcional).
   Devolve: promessa de {status, ...o JSON}. */
const ir = async (env, eu, method, path, corpo) => corpoDe(await chamar(env, eu, method, path, corpo));

/* Cria um objetivo pela rota e confere o 201.
   Recebe: env; eu; corpo (opcional) — junta-se a {titulo: 'Um objetivo'}.
   Devolve: promessa do Objetivo. */
async function novoObjetivo(env, eu, corpo) {
  const r = await ir(env, eu, 'POST', O, Object.assign({ titulo: 'Um objetivo' }, corpo));
  assert.equal(r.status, 201, JSON.stringify(r));
  return r.objetivo;
}

/* Cria um passo pela rota e confere o 201.
   Recebe: env; eu; id — o do objetivo; corpo (opcional) — junta-se a {titulo: 'Um passo'}.
   Devolve: promessa do id do passo. */
async function novoPasso(env, eu, id, corpo) {
  const r = await ir(env, eu, 'POST', O + '/' + id + '/passos', Object.assign({ titulo: 'Um passo' }, corpo));
  assert.equal(r.status, 201, JSON.stringify(r));
  return r.passo;
}

/* A base de uma consulta: o audit_log na do ambiente (DB), os objetivos na da equipa (EQUIPA_DB).
   Recebe: env; sql.
   Devolve: o SQLite dessa base. */
const baseDe = (env, sql) => (/audit_log/.test(sql) ? env.DB : env.EQUIPA_DB)._db;

/* Uma linha (ou todas) da base, como objetos simples.
   Recebe: env; sql; a — os valores.
   Devolve: a linha ({…} ou undefined) / a lista. */
const uma = (env, sql, ...a) => { const r = baseDe(env, sql).prepare(sql).get(...a); return r ? { ...r } : r; };
const todas = (env, sql, ...a) => baseDe(env, sql).prepare(sql).all(...a).map((r) => ({ ...r }));

/* O estado das tabelas dos objetivos e do rasto: duas iguais provam que nada se escreveu.
   Recebe: env.
   Devolve: o texto JSON das quatro tabelas. */
const estadoDosObjetivos = (env) => JSON.stringify(['objetivos', 'objetivos_passos', 'objetivos_ligacoes', 'audit_log']
  .map((t) => todas(env, 'SELECT * FROM ' + t + ' ORDER BY rowid')));

/* As ações objetivos.* do audit_log, pela ordem.
   Recebe: env.
   Devolve: promessa da lista das linhas {acao, alvo, detalhe, quem}. */
const rastoObj = async (env) => (await auditoria(env)).filter((x) => x.acao.startsWith('objetivos.'))
  .map((x) => ({ acao: x.acao, alvo: x.alvo, detalhe: x.detalhe, quem: x.quem }));

/* Conta as consultas nas duas bases: cada prepare é uma (as de um batch também passam pelo prepare).
   Recebe: env.
   Devolve: {n} — o contador, que vai crescendo. */
function contar(env) {
  const c = { n: 0 };
  for (const b of [env.DB, env.EQUIPA_DB]) {
    const prepare = b.prepare.bind(b);
    b.prepare = (sql) => { c.n++; return prepare(sql); };
  }
  return c;
}

/* Escreve passos direto na base (para os tetos e as contas), filhos de pai.
   Recebe: env; objetivoId; n — quantos; extra (opcional) — {pai_id, autor_id, inicio, fim, feito_at}.
   Devolve: a lista dos ids. */
function passosNaBase(env, objetivoId, n, extra) {
  const e = extra || {};
  const ids = [];
  const st = env.EQUIPA_DB._db.prepare('INSERT INTO objetivos_passos (id, objetivo_id, pai_id, titulo, inicio, fim, feito_at, posicao, autor_id, created_at, updated_at)' +
    ' VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (let i = 0; i < n; i++) {
    const id = 'p' + crypto.randomUUID().slice(0, 12);
    st.run(id, objetivoId, e.pai_id || null, 'Passo ' + i, e.inicio || null, e.fim || null, e.feito_at || null, (i + 1) * PASSO_POSICAO, e.autor_id || 'claude', 1 + i, 1 + i);
    ids.push(id);
  }
  return ids;
}

/* Todas as rotas de um objetivo (e de um passo dele), com um corpo que serve a cada uma.
   Recebe: id — o do objetivo; pid — o de um passo.
   Devolve: [[method, path, corpo]]. */
const rotasDe = (id, pid) => [
  ['GET', O + '/' + id], ['PATCH', O + '/' + id, { titulo: 'Outro' }], ['DELETE', O + '/' + id],
  ['POST', O + '/' + id + '/repor'], ['POST', O + '/' + id + '/pedido', { nota: 'x' }], ['DELETE', O + '/' + id + '/pedido'],
  ['POST', O + '/' + id + '/passos', { titulo: 'x' }], ['PATCH', O + '/' + id + '/passos/' + pid, { titulo: 'x' }],
  ['DELETE', O + '/' + id + '/passos/' + pid], ['POST', O + '/' + id + '/passos/' + pid + '/repor'],
  ['POST', O + '/' + id + '/passos/' + pid + '/pedido', { nota: 'x' }], ['DELETE', O + '/' + id + '/passos/' + pid + '/pedido'],
];

/* Percorre todas as rotas de um objetivo com sucesso, pela ordem em que fazem sentido.
   Recebe: env; eu — quem percorre; id — o do objetivo (sem passos).
   Devolve: promessa da lista de 'MÉTODO rota estado'. */
async function percorrer(env, eu, id) {
  const out = [];
  const passo = async (method, resto, corpo) => {
    const r = await ir(env, eu, method, O + '/' + id + resto, corpo);
    out.push(method + ' ' + (resto || '/') + ' ' + r.status);
    return r;
  };
  await passo('GET', '');
  await passo('PATCH', '', { titulo: 'Mudado', data_alvo: daquiA(30) });
  await passo('POST', '/pedido', { nota: 'O que o Claude deve saber' });
  await passo('DELETE', '/pedido');
  const pid = (await passo('POST', '/passos', { titulo: 'Passo', inicio: hoje, fim: daquiA(5) })).passo;
  await passo('PATCH', '/passos/' + pid, { feito: true });
  await passo('POST', '/passos/' + pid + '/pedido', {});
  await passo('DELETE', '/passos/' + pid + '/pedido');
  await passo('DELETE', '/passos/' + pid);
  await passo('POST', '/passos/' + pid + '/repor');
  await passo('DELETE', '');
  await passo('POST', '/repor');
  return out;
}

/* ------------------------------- as portas ------------------------------- */

describe('as portas dos objetivos', () => {
  test('sem um papel da equipa, 403 em todas as rotas, sem escrever nada', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const pid = await novoPasso(env, DEV, o.id);
    const antes = estadoDosObjetivos(env);
    for (const eu of [SEM_CARGO, COMERCIAL]) {
      for (const [method, path, corpo] of [['GET', O], ['POST', O, { titulo: 'x' }]].concat(rotasDe(o.id, pid))) {
        const r = await ir(env, eu, method, path, corpo);
        assert.equal(r.status, 403, eu.nome + ' ' + method + ' ' + path);
        assert.match(r.error, /cargo/);
      }
    }
    assert.equal(estadoDosObjetivos(env), antes, 'nada mudou');
  });

  test('qualquer um dos quatro papéis cria e vê os seus, com e sem ENV_NAME', async () => {
    for (const extra of [{}, { ENV_NAME: undefined }]) {
      const env = ambiente(extra);
      for (const eu of [MASTER, ADMIN, DEV, SUPORTE, ADMIN_E_DEV]) {
        const o = await novoObjetivo(env, eu, { titulo: 'De ' + eu.nome });
        assert.deepEqual(o.dono, { id: eu.discordId, nome: eu.nome });
        const lido = await ir(env, eu, 'GET', O + '/' + o.id);
        assert.equal(lido.status, 200);
        assert.equal(lido.objetivo.titulo, 'De ' + eu.nome);
      }
      assert.equal(uma(env, 'SELECT COUNT(*) AS n FROM objetivos').n, 5, 'ENV_NAME=' + extra.ENV_NAME);
    }
  });

  test('outra pessoa da equipa recebe 404 em todas as rotas de um objetivo que não é dela, com e sem ENV_NAME, sem escrever', async () => {
    for (const extra of [{}, { ENV_NAME: undefined }]) {
      const env = ambiente(extra);
      const o = await novoObjetivo(env, ADMIN, { titulo: 'Segredo da Ana' });
      const pid = await novoPasso(env, ADMIN, o.id);
      const removido = await novoPasso(env, ADMIN, o.id);
      await ir(env, ADMIN, 'DELETE', O + '/' + o.id + '/passos/' + removido);
      const antes = estadoDosObjetivos(env);
      for (const eu of [DEV, SUPORTE, ADMIN_E_DEV]) {
        for (const [method, path, corpo] of rotasDe(o.id, pid).concat(rotasDe(o.id, removido))) {
          const r = await ir(env, eu, method, path, corpo);
          assert.equal(r.status, 404, eu.nome + ' ' + method + ' ' + path);
          assert.equal(r.error, NAO_HA);
        }
        const lista = await ir(env, eu, 'GET', O);
        assert.deepEqual(lista.objetivos.map((x) => x.id), [], eu.nome + ' vê o da Ana na lista');
      }
      // removido, também não se repõe nem se lê
      await ir(env, ADMIN, 'DELETE', O + '/' + o.id);
      const depois = estadoDosObjetivos(env);
      assert.equal((await ir(env, DEV, 'POST', O + '/' + o.id + '/repor')).status, 404);
      assert.equal((await ir(env, DEV, 'GET', O + '/' + o.id)).status, 404);
      assert.equal(estadoDosObjetivos(env), depois);
      assert.notEqual(antes, depois);
    }
  });

  test('o dono percorre todas as rotas do seu objetivo, com e sem ENV_NAME', async () => {
    for (const extra of [{}, { ENV_NAME: undefined }]) {
      const env = ambiente(extra);
      const o = await novoObjetivo(env, DEV);
      const estados = await percorrer(env, DEV, o.id);
      assert.deepEqual(estados.map((s) => s.split(' ').pop()), ['200', '200', '200', '200', '201', '200', '200', '200', '200', '200', '200', '200'], estados.join('\n'));
    }
  });

  test('o master percorre todas as rotas do objetivo de outra pessoa, com e sem ENV_NAME, e vê-o na lista', async () => {
    for (const extra of [{}, { ENV_NAME: undefined }]) {
      const env = ambiente(extra);
      const o = await novoObjetivo(env, SUPORTE, { titulo: 'Da Sofia' });
      const lista = await ir(env, MASTER, 'GET', O);
      assert.deepEqual(lista.objetivos.map((x) => x.id), [o.id]);
      assert.deepEqual(lista.eu, { id: MASTER.discordId, master: true });
      const estados = await percorrer(env, MASTER, o.id);
      assert.deepEqual(estados.map((s) => s.split(' ').pop()), ['200', '200', '200', '200', '201', '200', '200', '200', '200', '200', '200', '200'], estados.join('\n'));
      const lido = (await ir(env, SUPORTE, 'GET', O + '/' + o.id)).objetivo;
      assert.deepEqual(lido.dono, { id: SUPORTE.discordId, nome: SUPORTE.nome }, 'o dono não muda');
      assert.deepEqual(lido.passos[0].autor, { id: MASTER.discordId, nome: MASTER.nome }, 'o passo é do master');
    }
  });

  test('ids sem forma, rotas e métodos que não existem: 404, e o caminho que não é daqui fica para os outros', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    for (const [method, path] of [['GET', O + '/a%22b'], ['GET', O + '/' + 'x'.repeat(65)], ['PATCH', O + '/' + o.id + '/passos/%3Cb%3E'],
      ['GET', O + '/nao-existe']]) {
      const r = await ir(env, DEV, method, path, method === 'GET' ? undefined : { titulo: 'x' });
      assert.equal(r.status, 404, method + ' ' + path);
    }
    for (const [method, path] of [['PUT', O], ['PUT', O + '/' + o.id], ['GET', O + '/' + o.id + '/passos'], ['GET', O + '/' + o.id + '/outra'],
      ['POST', O + '/' + o.id + '/passos/x/y/z'], ['GET', O + '/' + o.id + '/repor']]) {
      const r = await ir(env, DEV, method, path);
      assert.equal(r.status, 404, method + ' ' + path);
      assert.equal(r.error, 'Rota desconhecida.');
    }
    const url = new URL('https://x.pt/api/equipa/objetivosx');
    assert.equal(await rotasObjetivos({ env, request: new Request(url), path: url.pathname, method: 'GET', url, eu: DEV }), null);
  });

  test('a lista: os do eu primeiro, depois pela data-alvo (sem data no fim) e pela criação; sem os removidos', async () => {
    const env = ambiente();
    const semData = await novoObjetivo(env, DEV, { titulo: 'Sem data' });
    const longe = await novoObjetivo(env, DEV, { titulo: 'Longe', data_alvo: daquiA(90) });
    const perto = await novoObjetivo(env, DEV, { titulo: 'Perto', data_alvo: daquiA(10) });
    const semData2 = await novoObjetivo(env, DEV, { titulo: 'Sem data 2' });
    const removido = await novoObjetivo(env, DEV, { titulo: 'Removido' });
    await ir(env, DEV, 'DELETE', O + '/' + removido.id);
    const doMaster = await novoObjetivo(env, MASTER, { titulo: 'Do master', data_alvo: daquiA(20) });
    const daAna = await novoObjetivo(env, ADMIN, { titulo: 'Da Ana', data_alvo: daquiA(5) });
    const deDina = await ir(env, DEV, 'GET', O);
    assert.deepEqual(deDina.objetivos.map((x) => x.titulo), ['Perto', 'Longe', 'Sem data', 'Sem data 2']);
    assert.deepEqual(deDina.eu, { id: DEV.discordId, master: false });
    const doMestre = await ir(env, MASTER, 'GET', O);
    assert.deepEqual(doMestre.objetivos.map((x) => x.id), [doMaster.id, daAna.id, perto.id, longe.id, semData.id, semData2.id]);
  });
});

/* ------------------------------- os objetivos ------------------------------- */

describe('os objetivos', () => {
  test('criar: 201 com a forma Objetivo, o dono da sessão e o rasto sem o título', async () => {
    const env = ambiente();
    const r = await ir(env, DEV, 'POST', O, { titulo: '  Lançar a app no iOS  ', descricao: 'Plano secreto', data_alvo: daquiA(60) });
    assert.equal(r.status, 201);
    const o = r.objetivo;
    assert.deepEqual(Object.keys(o).sort(), ['atrasados', 'created_at', 'data_alvo', 'descricao', 'dono', 'etiquetas', 'hoje', 'id', 'ligacoes', 'passos', 'pedido', 'progresso', 'titulo', 'updated_at'].sort());
    assert.equal(o.titulo, 'Lançar a app no iOS');
    assert.equal(o.descricao, 'Plano secreto');
    assert.equal(o.data_alvo, daquiA(60));
    assert.deepEqual(o.dono, { id: 'd1', nome: 'Dina' });
    assert.equal(o.pedido, null);
    assert.deepEqual(o.progresso, { feitos: 0, total: 0 });
    assert.equal(o.atrasados, 0);
    assert.deepEqual(o.passos, []);
    assert.deepEqual(o.ligacoes, []);
    assert.equal(o.hoje, hoje);
    assert.deepEqual(await rastoObj(env), [{ acao: 'objetivos.criar', alvo: o.id, detalhe: 'campos=titulo,descricao,data_alvo', quem: 'd1' }]);
  });

  test('criar: as recusas no campo certo, sem escrever', async () => {
    const env = ambiente();
    const antes = estadoDosObjetivos(env);
    const casos = [
      [{}, 'titulo', /obrigatório/], [{ titulo: '   ' }, 'titulo', /obrigatório/], [{ titulo: 'x'.repeat(201) }, 'titulo', /200/],
      [{ titulo: 5 }, 'titulo', /texto/], [{ titulo: 'x', descricao: 'y'.repeat(4001) }, 'descricao', /4000/],
      [{ titulo: 'x', descricao: [] }, 'descricao', /texto/], [{ titulo: 'x', data_alvo: '2027-02-30' }, 'data_alvo', /AAAA-MM-DD/],
      [{ titulo: 'x', data_alvo: '31/12/2027' }, 'data_alvo', /AAAA-MM-DD/], [{ titulo: 'x', data_alvo: ontem }, 'data_alvo', /passou/],
    ];
    for (const [corpo, campo, frase] of casos) {
      const r = await ir(env, DEV, 'POST', O, corpo);
      assert.equal(r.status, 400, JSON.stringify(corpo));
      assert.equal(r.campo, campo, JSON.stringify(corpo));
      assert.match(r.error, frase);
    }
    for (const corpo of [[1, 2], 'texto']) {
      const r = await ir(env, DEV, 'POST', O, corpo);
      assert.equal(r.status, 400);
      assert.match(r.error, /objeto JSON/);
    }
    assert.equal(estadoDosObjetivos(env), antes);
    assert.equal((await ir(env, DEV, 'POST', O, { titulo: 'Hoje serve', data_alvo: hoje })).status, 201, 'hoje não passou');
  });

  test('o teto de objetivos vivos por pessoa (os de outra pessoa e os removidos não contam)', async () => {
    const env = ambiente();
    const st = env.EQUIPA_DB._db.prepare("INSERT INTO objetivos (id, dono_id, dono_nome, titulo, created_at, updated_at) VALUES (?, 'd1', 'Dina', 't', 1, 1)");
    for (let i = 0; i < MAX_OBJETIVOS; i++) st.run('o' + i);
    const r = await ir(env, DEV, 'POST', O, { titulo: 'Mais um' });
    assert.equal(r.status, 409);
    assert.match(r.error, new RegExp(String(MAX_OBJETIVOS)));
    assert.equal((await ir(env, ADMIN, 'POST', O, { titulo: 'Da Ana' })).status, 201);
    await ir(env, DEV, 'DELETE', O + '/o0');
    assert.equal((await ir(env, DEV, 'POST', O, { titulo: 'Agora cabe' })).status, 201);
    const repor = await ir(env, DEV, 'POST', O + '/o0/repor');
    assert.equal(repor.status, 409, 'repor também respeita o teto');
  });

  test('editar: muda o que vem, null tira a data-alvo, uma data-alvo nova no passado recusa-se e a que fica igual não', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV, { titulo: 'Antes', data_alvo: daquiA(10) });
    let r = await ir(env, DEV, 'PATCH', O + '/' + o.id, { titulo: 'Depois', descricao: 'Nova' });
    assert.equal(r.status, 200);
    assert.equal(r.objetivo.titulo, 'Depois');
    assert.equal(r.objetivo.descricao, 'Nova');
    assert.equal(r.objetivo.data_alvo, daquiA(10));
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id, { data_alvo: ontem });
    assert.equal(r.status, 400);
    assert.equal(r.campo, 'data_alvo');
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id, { titulo: '' });
    assert.equal(r.campo, 'titulo');
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id, { data_alvo: null });
    assert.equal(r.objetivo.data_alvo, null);
    // uma data-alvo que já passou e fica igual não se confere
    env.EQUIPA_DB._db.prepare('UPDATE objetivos SET data_alvo = ? WHERE id = ?').run(daquiA(-30), o.id);
    const n = (await rastoObj(env)).length;
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id, { data_alvo: daquiA(-30), titulo: 'Depois' });
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.equal((await rastoObj(env)).length, n, 'sem mudanças, não escreve');
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id, { descricao: 'Outra', data_alvo: daquiA(-30) });
    assert.equal(r.status, 200);
    assert.deepEqual((await rastoObj(env)).slice(-1)[0], { acao: 'objetivos.editar', alvo: o.id, detalhe: 'campos=descricao', quem: 'd1' });
    assert.deepEqual((await rastoObj(env)).map((x) => x.detalhe), ['campos=titulo,data_alvo', 'campos=titulo,descricao', 'campos=data_alvo', 'campos=descricao']);
  });

  test('remover e repor: o removido sai da lista e dá 404; o repor devolve-o com os passos; o de um vivo não escreve', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    await novoPasso(env, DEV, o.id);
    const r = await ir(env, DEV, 'DELETE', O + '/' + o.id);
    assert.deepEqual(r, { status: 200, ok: true, removido: o.id });
    assert.deepEqual((await ir(env, DEV, 'GET', O)).objetivos, []);
    assert.equal((await ir(env, DEV, 'GET', O + '/' + o.id)).status, 404);
    assert.equal((await ir(env, DEV, 'DELETE', O + '/' + o.id)).status, 404, 'já removido');
    assert.equal((await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'x' })).status, 404);
    const reposto = await ir(env, DEV, 'POST', O + '/' + o.id + '/repor');
    assert.equal(reposto.status, 200);
    assert.equal(reposto.objetivo.passos.length, 1);
    const n = (await rastoObj(env)).length;
    assert.equal((await ir(env, DEV, 'POST', O + '/' + o.id + '/repor')).status, 200);
    assert.equal((await rastoObj(env)).length, n);
    assert.deepEqual((await rastoObj(env)).map((x) => x.acao), ['objetivos.criar', 'objetivos.passo.criar', 'objetivos.remover', 'objetivos.repor']);
  });

  test('o pedido do roadmap: grava, não se repete, não serve com passos nem com a data-alvo passada, e cancela-se', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV, { data_alvo: daquiA(30) });
    let r = await ir(env, DEV, 'POST', O + '/' + o.id + '/pedido', { nota: '  Foca no Android  ' });
    assert.equal(r.status, 200);
    assert.equal(r.objetivo.pedido.nota, 'Foca no Android');
    assert.equal(typeof r.objetivo.pedido.at, 'number');
    r = await ir(env, DEV, 'POST', O + '/' + o.id + '/pedido', {});
    assert.equal(r.status, 409);
    assert.match(r.error, /Já pediste/);
    r = await ir(env, DEV, 'DELETE', O + '/' + o.id + '/pedido');
    assert.equal(r.objetivo.pedido, null);
    const n = (await rastoObj(env)).length;
    assert.equal((await ir(env, DEV, 'DELETE', O + '/' + o.id + '/pedido')).status, 200);
    assert.equal((await rastoObj(env)).length, n, 'sem pedido aberto, não escreve');
    r = await ir(env, DEV, 'POST', O + '/' + o.id + '/pedido', { nota: 'x'.repeat(2001) });
    assert.equal(r.status, 400);
    assert.equal(r.campo, 'nota');
    // sem corpo também serve (a nota é opcional)
    const url = new URL('https://x.pt' + O + '/' + o.id + '/pedido');
    const cru = await corpoDe(await rotasObjetivos({ env, request: new Request(url, { method: 'POST' }), path: url.pathname, method: 'POST', url, eu: DEV }));
    assert.equal(cru.status, 200);
    assert.deepEqual({ ...cru.objetivo.pedido, at: 0 }, { at: 0, nota: '' });
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/pedido');
    await novoPasso(env, DEV, o.id, { inicio: hoje, fim: daquiA(3) });
    r = await ir(env, DEV, 'POST', O + '/' + o.id + '/pedido', {});
    assert.equal(r.status, 409);
    assert.equal(r.error, 'Este objetivo já tem passos: pede o detalhe de um passo.');
    const velho = await novoObjetivo(env, DEV);
    env.EQUIPA_DB._db.prepare('UPDATE objetivos SET data_alvo = ? WHERE id = ?').run(ontem, velho.id);
    r = await ir(env, DEV, 'POST', O + '/' + velho.id + '/pedido', {});
    assert.equal(r.status, 409);
    assert.equal(r.campo, 'data_alvo');
  });

  test('o primeiro passo à mão fecha o pedido do roadmap, e o primeiro subpasso o pedido do detalhe do pai', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    await ir(env, DEV, 'POST', O + '/' + o.id + '/pedido', { nota: 'n' });
    const a = await novoPasso(env, DEV, o.id);
    let lido = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
    assert.equal(lido.pedido, null);
    const b = await novoPasso(env, DEV, o.id, { titulo: 'B' });
    await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a + '/pedido', { nota: 'mais' });
    await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + b + '/pedido', { nota: 'outro' });
    const a1 = await novoPasso(env, DEV, o.id, { titulo: 'A1', pai_id: a });
    lido = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
    const de = (id) => lido.passos.find((x) => x.id === id);
    assert.equal(de(a).detalhe_pedido, null);
    assert.equal(de(b).detalhe_pedido.nota, 'outro', 'o pedido do irmão fica');
    const det = (await rastoObj(env)).filter((x) => x.acao === 'objetivos.passo.criar').map((x) => x.detalhe);
    assert.deepEqual(det, ['passo=' + a + ' campos=titulo pedido=fechado', 'passo=' + b + ' campos=titulo', 'passo=' + a1 + ' pai=' + a + ' campos=titulo detalhe=fechado']);
    // o segundo subpasso não mexe em nada: o pedido já estava fechado
    await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a + '/pedido', {}).then((r) => assert.equal(r.status, 409));
  });
});

/* -------------------------------- os passos -------------------------------- */

describe('os passos', () => {
  test('criar: 201 com o id, a forma Passo, o autor, a posição no fim dos irmãos e o rasto sem o título nem a nota', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'Pesquisa', nota: 'Nota privada' });
    assert.equal(r.status, 201);
    const p = r.objetivo.passos.find((x) => x.id === r.passo);
    assert.deepEqual(Object.keys(p).sort(), ['autor', 'created_at', 'detalhe_pedido', 'feito_at', 'fim', 'id', 'inicio', 'nota', 'pai_id', 'posicao', 'titulo', 'updated_at'].sort());
    assert.deepEqual({ ...p, created_at: 0, updated_at: 0 }, {
      id: r.passo, pai_id: null, titulo: 'Pesquisa', nota: 'Nota privada', inicio: null, fim: null, feito_at: null,
      posicao: PASSO_POSICAO, autor: { id: 'd1', nome: 'Dina' }, detalhe_pedido: null, created_at: 0, updated_at: 0,
    });
    const b = await novoPasso(env, DEV, o.id, { titulo: 'Segundo' });
    const filho = await novoPasso(env, DEV, o.id, { titulo: 'Filho', pai_id: b });
    const lido = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
    assert.deepEqual(lido.passos.map((x) => [x.titulo, x.posicao, x.pai_id]), [['Pesquisa', 1024, null], ['Segundo', 2048, null], ['Filho', 1024, b]]);
    assert.deepEqual((await rastoObj(env)).slice(1).map((x) => x.detalhe),
      ['passo=' + r.passo + ' campos=titulo,nota', 'passo=' + b + ' campos=titulo', 'passo=' + filho + ' pai=' + b + ' campos=titulo']);
    assert.ok((await rastoObj(env)).every((x) => x.alvo === o.id));
  });

  test('o pai: um passo vivo do mesmo objetivo; os níveis acabam em MAX_NIVEIS', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const outro = await novoObjetivo(env, DEV);
    const deOutro = await novoPasso(env, DEV, outro.id);
    let pai = null;
    const cadeia = [];
    for (let i = 1; i <= MAX_NIVEIS; i++) { pai = await novoPasso(env, DEV, o.id, { titulo: 'Nível ' + i, pai_id: pai }); cadeia.push(pai); }
    let r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'Nível 5', pai_id: pai });
    assert.equal(r.status, 400);
    assert.equal(r.campo, 'pai_id');
    assert.match(r.error, new RegExp(MAX_NIVEIS + ' níveis'));
    for (const paiId of [deOutro, 'nao-existe', 7]) {
      r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'x', pai_id: paiId });
      assert.equal(r.status, 400, String(paiId));
      assert.equal(r.campo, 'pai_id');
    }
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + cadeia[2]);
    r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'x', pai_id: cadeia[2] });
    assert.equal(r.campo, 'pai_id', 'um pai removido não serve');
    assert.equal((await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'x', pai_id: '' })).status, 201, 'vazio é do objetivo');
  });

  test('as datas: obrigatórias quando o objetivo tem data-alvo, o par certo, e opcionais sem ela', async () => {
    const env = ambiente();
    const com = await novoObjetivo(env, DEV, { data_alvo: daquiA(30) });
    const P = O + '/' + com.id + '/passos';
    const casos = [
      [{}, 'inicio', /data-alvo/], [{ inicio: hoje }, 'fim', /Falta o fim/], [{ fim: hoje }, 'inicio', /Falta o início/],
      [{ inicio: daquiA(5), fim: daquiA(2) }, 'fim', /antes do início/], [{ inicio: '2027-13-01', fim: daquiA(2) }, 'inicio', /AAAA-MM-DD/],
      [{ inicio: hoje, fim: 'amanhã' }, 'fim', /AAAA-MM-DD/],
    ];
    for (const [datas, campo, frase] of casos) {
      const r = await ir(env, DEV, 'POST', P, Object.assign({ titulo: 'x' }, datas));
      assert.equal(r.status, 400, JSON.stringify(datas));
      assert.equal(r.campo, campo, JSON.stringify(datas));
      assert.match(r.error, frase);
    }
    assert.equal((await ir(env, DEV, 'POST', P, { titulo: 'x', inicio: hoje, fim: hoje })).status, 201, 'um dia só serve');
    const sem = await novoObjetivo(env, DEV);
    assert.equal((await ir(env, DEV, 'POST', O + '/' + sem.id + '/passos', { titulo: 'x' })).status, 201);
    assert.equal((await ir(env, DEV, 'POST', O + '/' + sem.id + '/passos', { titulo: 'x', inicio: hoje, fim: amanha })).status, 201);
    assert.equal((await ir(env, DEV, 'POST', O + '/' + sem.id + '/passos', { titulo: 'x', inicio: hoje })).campo, 'fim');
  });

  test('as dependências ao criar: só irmãos vivos, numa lista, sem repetidos', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const a = await novoPasso(env, DEV, o.id, { titulo: 'A' });
    const b = await novoPasso(env, DEV, o.id, { titulo: 'B' });
    const filhoDeA = await novoPasso(env, DEV, o.id, { titulo: 'A1', pai_id: a });
    const c = await novoPasso(env, DEV, o.id, { titulo: 'C', depende: [a, b, a] });
    let lido = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
    assert.deepEqual(lido.ligacoes, [{ passo_id: c, depende_de: a }, { passo_id: c, depende_de: b }].sort((x, y) => (x.depende_de < y.depende_de ? -1 : 1)));
    for (const depende of [[filhoDeA], 'a', [1], ['nao-existe']]) {
      const r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'x', depende });
      assert.equal(r.status, 400, JSON.stringify(depende));
      assert.equal(r.campo, 'depende');
    }
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + b);
    const r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'x', depende: [b] });
    assert.equal(r.campo, 'depende', 'um irmão removido não serve');
    lido = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
    assert.deepEqual(lido.ligacoes, [{ passo_id: c, depende_de: a }], 'a ligação a um removido não sai');
  });

  test('o teto de passos vivos por objetivo', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    passosNaBase(env, o.id, MAX_PASSOS);
    const r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos', { titulo: 'Mais um' });
    assert.equal(r.status, 409);
    assert.match(r.error, new RegExp(String(MAX_PASSOS)));
  });

  test('editar: o título e a nota, sem escrever quando nada muda; 404 num passo de outro objetivo ou removido', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const outro = await novoObjetivo(env, DEV);
    const p = await novoPasso(env, DEV, o.id, { titulo: 'Antes' });
    const deOutro = await novoPasso(env, DEV, outro.id);
    let r = await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + p, { titulo: 'Depois', nota: 'Segredo' });
    const lido = r.objetivo.passos[0];
    assert.equal(lido.titulo, 'Depois');
    assert.equal(lido.nota, 'Segredo');
    const n = (await rastoObj(env)).length;
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + p, { titulo: 'Depois' });
    assert.equal(r.status, 200);
    assert.equal((await rastoObj(env)).length, n);
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + p, { titulo: ' ' });
    assert.equal(r.campo, 'titulo');
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + p, { nota: 'x'.repeat(8001) });
    assert.equal(r.campo, 'nota');
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + deOutro, { titulo: 'x' });
    assert.equal(r.status, 404);
    assert.equal(r.error, 'Esse passo não existe.');
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + p);
    for (const [method, resto] of [['PATCH', ''], ['DELETE', ''], ['POST', '/pedido'], ['DELETE', '/pedido']]) {
      r = await ir(env, DEV, method, O + '/' + o.id + '/passos/' + p + resto, method === 'DELETE' ? undefined : { titulo: 'x' });
      assert.equal(r.status, 404, method + resto);
      assert.equal(r.error, 'Esse passo não existe.');
    }
    assert.deepEqual((await rastoObj(env)).find((x) => x.acao === 'objetivos.passo.editar').detalhe, 'passo=' + p + ' campos=titulo,nota');
  });

  test('o feito: true grava o instante (e não o muda outra vez), false limpa-o, outro valor recusa-se', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const p = await novoPasso(env, DEV, o.id);
    const P = O + '/' + o.id + '/passos/' + p;
    let r = await ir(env, DEV, 'PATCH', P, { feito: true });
    const quando = r.objetivo.passos[0].feito_at;
    assert.equal(typeof quando, 'number');
    assert.deepEqual(r.objetivo.progresso, { feitos: 1, total: 1 });
    const n = (await rastoObj(env)).length;
    r = await ir(env, DEV, 'PATCH', P, { feito: true });
    assert.equal(r.objetivo.passos[0].feito_at, quando);
    assert.equal((await rastoObj(env)).length, n, 'já estava feito: não escreve');
    for (const v of ['sim', 1, null]) {
      r = await ir(env, DEV, 'PATCH', P, { feito: v });
      assert.equal(r.status, 400, String(v));
      assert.equal(r.campo, 'feito');
    }
    r = await ir(env, DEV, 'PATCH', P, { feito: false });
    assert.equal(r.objetivo.passos[0].feito_at, null);
    assert.deepEqual(r.objetivo.progresso, { feitos: 0, total: 1 });
  });

  test('editar as datas: o par que resulta passa pelo intervalo; sem as datas no corpo não se exigem', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const semDatas = await novoPasso(env, DEV, o.id);
    await ir(env, DEV, 'PATCH', O + '/' + o.id, { data_alvo: daquiA(40) });
    const p = await novoPasso(env, DEV, o.id, { inicio: daquiA(1), fim: daquiA(10) });
    const P = O + '/' + o.id + '/passos/' + p;
    let r = await ir(env, DEV, 'PATCH', P, { fim: daquiA(20) });
    assert.equal(r.status, 200);
    assert.deepEqual([r.objetivo.passos[1].inicio, r.objetivo.passos[1].fim], [daquiA(1), daquiA(20)]);
    r = await ir(env, DEV, 'PATCH', P, { inicio: daquiA(25) });
    assert.equal(r.status, 400);
    assert.equal(r.campo, 'fim');
    r = await ir(env, DEV, 'PATCH', P, { inicio: null, fim: null });
    assert.equal(r.campo, 'inicio', 'com data-alvo não se tiram');
    r = await ir(env, DEV, 'PATCH', P, { fim: '2027-02-29' });
    assert.equal(r.campo, 'fim');
    // um passo de antes da data-alvo, sem datas, muda o título sem ter de as trazer
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + semDatas, { titulo: 'Só o título' });
    assert.equal(r.status, 200, JSON.stringify(r));
    r = await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + semDatas, { inicio: hoje });
    assert.equal(r.campo, 'fim');
    // sem data-alvo, tiram-se
    await ir(env, DEV, 'PATCH', O + '/' + o.id, { data_alvo: null });
    r = await ir(env, DEV, 'PATCH', P, { inicio: null, fim: null });
    assert.deepEqual([r.objetivo.passos[1].inicio, r.objetivo.passos[1].fim], [null, null]);
    assert.equal((await rastoObj(env)).filter((x) => x.acao === 'objetivos.passo.editar').map((x) => x.detalhe.split(' campos=')[1]).join(';'), 'fim;titulo;inicio,fim');
  });

  test('editar as dependências: substituem as do passo; o próprio, um não irmão e um ciclo recusam-se', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const a = await novoPasso(env, DEV, o.id, { titulo: 'A' });
    const b = await novoPasso(env, DEV, o.id, { titulo: 'B', depende: [a] });
    const c = await novoPasso(env, DEV, o.id, { titulo: 'C', depende: [b] });
    const filho = await novoPasso(env, DEV, o.id, { titulo: 'A1', pai_id: a });
    const P = (id) => O + '/' + o.id + '/passos/' + id;
    let r = await ir(env, DEV, 'PATCH', P(a), { depende: [c] });
    assert.equal(r.status, 400);
    assert.equal(r.campo, 'depende');
    assert.match(r.error, /ciclo/);
    r = await ir(env, DEV, 'PATCH', P(a), { depende: [a] });
    assert.match(r.error, /si próprio/);
    r = await ir(env, DEV, 'PATCH', P(a), { depende: [filho] });
    assert.equal(r.campo, 'depende');
    r = await ir(env, DEV, 'PATCH', P(c), { depende: [a] });
    assert.equal(r.status, 200);
    assert.deepEqual(r.objetivo.ligacoes.filter((l) => l.passo_id === c), [{ passo_id: c, depende_de: a }]);
    assert.deepEqual(r.objetivo.ligacoes.filter((l) => l.passo_id === b), [{ passo_id: b, depende_de: a }], 'as dos outros ficam');
    const n = (await rastoObj(env)).length;
    await ir(env, DEV, 'PATCH', P(c), { depende: [a, a] });
    assert.equal((await rastoObj(env)).length, n, 'as mesmas: não escreve');
    r = await ir(env, DEV, 'PATCH', P(c), { depende: [] });
    assert.deepEqual(r.objetivo.ligacoes.filter((l) => l.passo_id === c), []);
  });

  test('remover um passo leva os descendentes vivos com o mesmo instante; o repor devolve-os com as ligações', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const a = await novoPasso(env, DEV, o.id, { titulo: 'A' });
    const b = await novoPasso(env, DEV, o.id, { titulo: 'B', depende: [a] });
    const a1 = await novoPasso(env, DEV, o.id, { titulo: 'A1', pai_id: a });
    const a2 = await novoPasso(env, DEV, o.id, { titulo: 'A2', pai_id: a, depende: [a1] });
    const a11 = await novoPasso(env, DEV, o.id, { titulo: 'A11', pai_id: a1 });
    const a3 = await novoPasso(env, DEV, o.id, { titulo: 'A3', pai_id: a });
    // A3 saiu antes: não volta com o A
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + a3);
    const r = await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + a);
    assert.equal(r.status, 200);
    assert.equal(r.removidos, 4);
    assert.equal(typeof r.removido_at, 'number');
    assert.deepEqual(r.objetivo.passos.map((x) => x.id), [b]);
    assert.deepEqual(r.objetivo.ligacoes, []);
    const instantes = todas(env, 'SELECT id, removed_at FROM objetivos_passos WHERE id IN (?, ?, ?, ?)', a, a1, a2, a11);
    assert.ok(instantes.every((x) => x.removed_at === r.removido_at), 'todos com o mesmo removed_at');
    assert.equal(uma(env, 'SELECT COUNT(*) AS n FROM objetivos_ligacoes WHERE objetivo_id = ?', o.id).n, 2, 'as ligações ficam na tabela');
    const reposto = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a + '/repor');
    assert.equal(reposto.status, 200);
    assert.deepEqual(reposto.objetivo.passos.map((x) => x.titulo).sort(), ['A', 'A1', 'A11', 'A2', 'B']);
    assert.equal(reposto.objetivo.ligacoes.length, 2);
    assert.deepEqual((await rastoObj(env)).slice(-3).map((x) => x.acao + ' ' + x.detalhe),
      ['objetivos.passo.remover passo=' + a3 + ' removidos=1', 'objetivos.passo.remover passo=' + a + ' removidos=4', 'objetivos.passo.repor passo=' + a + ' repostos=4']);
  });

  test('duas remoções no mesmo milissegundo continuam duas: o repor do segundo não traz o que saiu no primeiro', async (t) => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const a = await novoPasso(env, DEV, o.id, { titulo: 'A' });
    await novoPasso(env, DEV, o.id, { titulo: 'A1', pai_id: a });
    const a2 = await novoPasso(env, DEV, o.id, { titulo: 'A2', pai_id: a });
    // o relógio parado: as duas remoções caem no mesmo Date.now(), como num CI rápido
    t.mock.method(Date, 'now', () => 1_800_000_000_000);
    const primeira = await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + a2);
    const segunda = await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + a);
    assert.ok(segunda.removido_at > primeira.removido_at, 'cada remoção com o seu instante');
    const reposto = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a + '/repor');
    assert.equal(reposto.status, 200);
    assert.deepEqual(reposto.objetivo.passos.map((x) => x.titulo).sort(), ['A', 'A1'], 'o A2 saiu antes e não volta');
    assert.equal(uma(env, 'SELECT removed_at FROM objetivos_passos WHERE id = ?', a2).removed_at, primeira.removido_at);
  });

  test('repor um passo: 409 quando o de cima está removido, sem escrever num vivo, e o teto vale', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const a = await novoPasso(env, DEV, o.id, { titulo: 'A' });
    const a1 = await novoPasso(env, DEV, o.id, { titulo: 'A1', pai_id: a });
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + a1);
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + a);
    let r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a1 + '/repor');
    assert.equal(r.status, 409);
    assert.match(r.error, /de cima/);
    r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a + '/repor');
    assert.deepEqual(r.objetivo.passos.map((x) => x.titulo), ['A'], 'o A1 saiu noutro instante');
    const n = (await rastoObj(env)).length;
    assert.equal((await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a + '/repor')).status, 200);
    assert.equal((await rastoObj(env)).length, n, 'vivo: não escreve');
    assert.equal((await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/nao-ha/repor')).status, 404);
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + a);
    passosNaBase(env, o.id, MAX_PASSOS);
    r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + a + '/repor');
    assert.equal(r.status, 409);
    assert.match(r.error, new RegExp(String(MAX_PASSOS)));
  });

  test('o pedido do detalhe de um passo: grava, não se repete, não serve com subpassos nem no último nível, e cancela-se', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const a = await novoPasso(env, DEV, o.id);
    const P = O + '/' + o.id + '/passos/' + a + '/pedido';
    let r = await ir(env, DEV, 'POST', P, { nota: 'Mais detalhe' });
    assert.equal(r.status, 200);
    assert.equal(r.objetivo.passos[0].detalhe_pedido.nota, 'Mais detalhe');
    r = await ir(env, DEV, 'POST', P, {});
    assert.equal(r.status, 409);
    r = await ir(env, DEV, 'DELETE', P);
    assert.equal(r.objetivo.passos[0].detalhe_pedido, null);
    const n = (await rastoObj(env)).length;
    await ir(env, DEV, 'DELETE', P);
    assert.equal((await rastoObj(env)).length, n, 'sem pedido: não escreve');
    r = await ir(env, DEV, 'POST', P, { nota: 5 });
    assert.equal(r.campo, 'nota');
    await novoPasso(env, DEV, o.id, { pai_id: a });
    r = await ir(env, DEV, 'POST', P, {});
    assert.equal(r.status, 409);
    assert.match(r.error, /subpassos/);
    let pai = null;
    for (let i = 1; i <= MAX_NIVEIS; i++) pai = await novoPasso(env, DEV, o.id, { pai_id: pai });
    r = await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + pai + '/pedido', {});
    assert.equal(r.status, 409);
    assert.match(r.error, /último nível/);
    assert.deepEqual((await rastoObj(env)).filter((x) => x.acao.startsWith('objetivos.passo.pedido')).map((x) => x.acao + ' ' + x.detalhe),
      ['objetivos.passo.pedido passo=' + a + ' campos=nota', 'objetivos.passo.pedido.cancelar passo=' + a]);
  });
});

/* ------------------------------- o que se lê ------------------------------- */

describe('o que se lê', () => {
  test('o resumo: o progresso dos passos de nível 1, os atrasados de todos os níveis e os passos vivos, na lista e no detalhe', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const a = await novoPasso(env, DEV, o.id, { titulo: 'A', inicio: daquiA(-10), fim: daquiA(-2) });     // atrasado
    const b = await novoPasso(env, DEV, o.id, { titulo: 'B', inicio: daquiA(-10), fim: daquiA(-2) });     // feito: não conta
    await novoPasso(env, DEV, o.id, { titulo: 'C', inicio: daquiA(-1), fim: daquiA(5) });                 // a decorrer
    await novoPasso(env, DEV, o.id, { titulo: 'A1', pai_id: a, inicio: daquiA(-10), fim: ontem });       // atrasado, nível 2
    await novoPasso(env, DEV, o.id, { titulo: 'A2', pai_id: a, inicio: hoje, fim: hoje });               // não passou
    const removido = await novoPasso(env, DEV, o.id, { titulo: 'R', inicio: daquiA(-10), fim: daquiA(-5) });
    await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + b, { feito: true });
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + removido);
    const detalhe = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
    const resumo = (await ir(env, DEV, 'GET', O)).objetivos[0];
    for (const x of [detalhe, resumo]) {
      assert.deepEqual(x.progresso, { feitos: 1, total: 3 });
      assert.equal(x.atrasados, 2);
    }
    assert.equal(detalhe.passos.length, 5);
    assert.equal(resumo.passos, 5);
    assert.deepEqual(Object.keys(resumo).sort(), ['atrasados', 'created_at', 'data_alvo', 'descricao', 'dono', 'etiquetas', 'id', 'passos', 'pedido', 'progresso', 'titulo', 'updated_at'].sort());
  });

  test('os passos saem por pai e posição; os do Claude e os de outro master com o nome certo', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const [x1, x2] = passosNaBase(env, o.id, 2);
    passosNaBase(env, o.id, 1, { pai_id: x2 });
    const doMaster = await novoPasso(env, MASTER, o.id, { titulo: 'Do master' });
    const outroMaster = { discordId: 'm2', nome: 'Mário', papel: 'master', papeis: ['master'] };
    await novoPasso(env, outroMaster, o.id, { titulo: 'Do Mário', pai_id: x1 });
    const lido = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
    // os de nível 1 primeiro, pela posição; depois os subpassos, pelo pai e pela posição
    assert.deepEqual(lido.passos.slice(0, 3).map((p) => [p.pai_id, p.posicao]), [[null, 1024], [null, 2048], [null, 3072]]);
    assert.deepEqual(lido.passos.slice(3).map((p) => p.pai_id), [x1, x2].sort());
    const porTitulo = new Map(lido.passos.map((p) => [p.titulo, p]));
    assert.deepEqual(porTitulo.get('Passo 0').autor, { id: 'claude', nome: 'Claude' });
    assert.deepEqual(porTitulo.get('Do master').autor, { id: 'm1', nome: 'Mestre' });
    assert.deepEqual(porTitulo.get('Do Mário').autor, { id: 'm2', nome: 'Mário' }, 'o nome vem do passo (autor_nome), que a base da equipa não tem rasto');
    assert.equal(porTitulo.get('Do master').id, doMaster);
  });

  test('um objetivo lê-se no mesmo número de consultas com 1 e com 50 passos (e a lista com 1 e com 50 objetivos)', async () => {
    const medir = async (n) => {
      const env = ambiente();
      const o = await novoObjetivo(env, DEV, { data_alvo: daquiA(100) });
      const ids = passosNaBase(env, o.id, n, { inicio: hoje, fim: daquiA(10) });
      passosNaBase(env, o.id, n, { pai_id: ids[0], autor_id: 'm9' });
      env.EQUIPA_DB._db.prepare('INSERT INTO objetivos_ligacoes (passo_id, depende_de, objetivo_id, created_at) SELECT a.id, b.id, ?, 1 FROM objetivos_passos a, objetivos_passos b WHERE a.posicao > b.posicao AND a.pai_id IS NULL AND b.pai_id IS NULL').run(o.id);
      const c = contar(env);
      const r = await ir(env, DEV, 'GET', O + '/' + o.id);
      assert.equal(r.objetivo.passos.length, 2 * n);
      return c.n;
    };
    const um = await medir(1), cinquenta = await medir(50);
    assert.equal(um, cinquenta, 'com 1: ' + um + ', com 50: ' + cinquenta);
    assert.ok(um <= 4, 'gasta ' + um);
    const medirLista = async (n) => {
      const env = ambiente();
      for (let i = 0; i < n; i++) { const o = await novoObjetivo(env, DEV); passosNaBase(env, o.id, 3); }
      const c = contar(env);
      const r = await ir(env, MASTER, 'GET', O);
      assert.equal(r.objetivos.length, n);
      return c.n;
    };
    const l1 = await medirLista(1), l50 = await medirLista(50);
    assert.equal(l1, l50, 'a lista com 1: ' + l1 + ', com 50: ' + l50);
  });
});

/* -------------------------- a pesquisa da lista -------------------------- */

describe('a pesquisa da lista (KAN-556)', () => {
  /* A pesquisa pela rota da lista.
     Recebe: env; eu; q — o texto. Devolve: promessa de {status, ...o JSON}. */
  const procurar = async (env, eu, q) => corpoDe(await chamar(env, eu, 'GET', O, undefined, '?q=' + encodeURIComponent(q)));

  test('as regras: sem acentos nem maiúsculas, palavras soltas e frases entre aspas, cada termo em qualquer texto do objetivo', () => {
    assert.equal(semAcentos('Ecrã INICIAL ç'), 'ecra inicial c');
    assert.deepEqual(termosDaPesquisa('  Ecrã   "tema Escuro" app '), ['tema escuro', 'ecra', 'app']);
    assert.deepEqual(termosDaPesquisa('""  '), []);
    assert.deepEqual(termosDaPesquisa(null), []);
    assert.equal(termosDaPesquisa('x'.repeat(250)).join('').length, MAX_PESQUISA, 'só os primeiros caracteres contam');
    const textos = ['Lançar no iOS', '', null, 'Os ecrãs todos'];
    assert.equal(casaPesquisa(textos, termosDaPesquisa('ECRAS lancar')), true, 'cada termo num sítio diferente');
    assert.equal(casaPesquisa(textos, termosDaPesquisa('"no ios"')), true);
    assert.equal(casaPesquisa(textos, termosDaPesquisa('"ios os"')), false, 'uma frase não salta de um texto para outro');
    assert.equal(casaPesquisa(textos, termosDaPesquisa('ios android')), false, 'todos os termos têm de estar');
    assert.equal(casaPesquisa(textos, []), true);
  });

  test('acha pelo título, pela descrição, pelas etiquetas e pelos títulos e notas dos passos e subpassos; sem pesquisa, a resposta é a de sempre', async () => {
    const env = ambiente();
    const a = await novoObjetivo(env, DEV, { titulo: 'Lançar no iOS', descricao: 'A app na App Store.', etiquetas: ['redes sociais'] });
    const b = await novoObjetivo(env, DEV, { titulo: 'Rever os guias' });
    const c = await novoObjetivo(env, DEV, { titulo: 'Abrir a loja' });
    const passo = await novoPasso(env, DEV, b.id, { titulo: 'Desenhar os ecrãs' });
    await novoPasso(env, DEV, b.id, { titulo: 'Tema escuro', pai_id: passo, nota: 'Contraste no Samsung, com o escuro forçado.' });
    const removido = await novoPasso(env, DEV, c.id, { titulo: 'Fantasma' });
    await ir(env, DEV, 'DELETE', O + '/' + c.id + '/passos/' + removido);
    const ids = async (q) => {
      const r = await procurar(env, DEV, q);
      assert.equal(r.status, 200, JSON.stringify(r));
      assert.equal(r.objetivos.length, 3, 'a lista vem inteira');
      assert.equal(r.pesquisa.q, q.trim());
      return r.pesquisa.ids.sort();
    };
    assert.deepEqual(await ids('lancar'), [a.id], 'o título, sem acentos');
    assert.deepEqual(await ids('APP STORE'), [a.id], 'a descrição, sem maiúsculas');
    assert.deepEqual(await ids('redes sociais'), [a.id], 'as etiquetas');
    assert.deepEqual(await ids('ecras'), [b.id], 'o título de um passo');
    assert.deepEqual(await ids('tema escuro'), [b.id], 'o título de um subpasso');
    assert.deepEqual(await ids('samsung "escuro forçado"'), [b.id], 'a nota de um subpasso, com a frase');
    assert.deepEqual(await ids('guias ecrãs'), [b.id], 'um termo no objetivo e outro no passo');
    assert.deepEqual(await ids('fantasma'), [], 'nunca o de um passo removido');
    assert.deepEqual(await ids('  '.concat('o ')), [a.id, b.id, c.id].sort());
    const sem = await ir(env, DEV, 'GET', O);
    assert.equal('pesquisa' in sem, false);
    const branco = await procurar(env, DEV, '   ');
    assert.equal('pesquisa' in branco, false, 'só espaços não é pesquisa');
  });

  test('só procura no que a lista mostra: os seus; ao master, os de todos; nunca um removido', async () => {
    const env = ambiente();
    const daDina = await novoObjetivo(env, DEV, { titulo: 'Segredo da Dina' });
    const daAna = await novoObjetivo(env, ADMIN, { titulo: 'Segredo da Ana' });
    const apagado = await novoObjetivo(env, DEV, { titulo: 'Segredo apagado' });
    await ir(env, DEV, 'DELETE', O + '/' + apagado.id);
    assert.deepEqual((await procurar(env, DEV, 'segredo')).pesquisa.ids, [daDina.id]);
    assert.deepEqual((await procurar(env, ADMIN, 'segredo')).pesquisa.ids, [daAna.id]);
    assert.deepEqual((await procurar(env, MASTER, 'segredo')).pesquisa.ids.sort(), [daDina.id, daAna.id].sort());
  });

  test('a pesquisa lê-se nas mesmas duas consultas da lista, com 1 e com 50 objetivos', async () => {
    const medir = async (n, q) => {
      const env = ambiente();
      for (let i = 0; i < n; i++) { const o = await novoObjetivo(env, DEV); passosNaBase(env, o.id, 3); }
      const c = contar(env);
      const r = q ? await procurar(env, MASTER, q) : await ir(env, MASTER, 'GET', O);
      assert.equal(r.objetivos.length, n);
      if (q) assert.equal(r.pesquisa.ids.length, n, 'os passos chamam-se «Passo N»');
      return c.n;
    };
    const sem = await medir(1), um = await medir(1, 'passo'), cinquenta = await medir(50, 'passo');
    assert.equal(um, cinquenta);
    assert.equal(um, sem, 'nem mais uma consulta que a lista');
  });
});

/* --------------------------------- o rasto --------------------------------- */

describe('o rasto', () => {
  test('cada escrita deixa objetivos.<ação> com o id do objetivo, sem o título, a descrição nem as notas', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV, { titulo: 'TITULO-SECRETO', descricao: 'DESCRICAO-SECRETA', data_alvo: daquiA(30) });
    await ir(env, DEV, 'PATCH', O + '/' + o.id, { titulo: 'TITULO-SECRETO-2', descricao: 'DESCRICAO-SECRETA-2' });
    await ir(env, DEV, 'POST', O + '/' + o.id + '/pedido', { nota: 'NOTA-SECRETA' });
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/pedido');
    const p = await novoPasso(env, DEV, o.id, { titulo: 'PASSO-SECRETO', nota: 'NOTA-SECRETA-2', inicio: hoje, fim: daquiA(3) });
    await ir(env, DEV, 'PATCH', O + '/' + o.id + '/passos/' + p, { titulo: 'PASSO-SECRETO-2', nota: 'NOTA-SECRETA-3', feito: true });
    await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + p + '/pedido', { nota: 'NOTA-SECRETA-4' });
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + p + '/pedido');
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + p);
    await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + p + '/repor');
    await ir(env, DEV, 'DELETE', O + '/' + o.id);
    await ir(env, DEV, 'POST', O + '/' + o.id + '/repor');
    const rasto = await rastoObj(env);
    assert.deepEqual(rasto.map((x) => x.acao), ['objetivos.criar', 'objetivos.editar', 'objetivos.pedido', 'objetivos.pedido.cancelar',
      'objetivos.passo.criar', 'objetivos.passo.editar', 'objetivos.passo.pedido', 'objetivos.passo.pedido.cancelar',
      'objetivos.passo.remover', 'objetivos.passo.repor', 'objetivos.remover', 'objetivos.repor']);
    assert.ok(rasto.every((x) => x.alvo === o.id && x.quem === 'd1'));
    const tudo = JSON.stringify(await auditoria(env));
    assert.doesNotMatch(tudo, /SECRET/, 'nada do que se escreveu vai para o rasto');
    assert.equal(rasto[5].detalhe, 'passo=' + p + ' campos=titulo,nota,feito');
  });

  test('sem rasto não se escreve: com o audit_log a falhar, todas as escritas respondem 500 e nada muda', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV, { data_alvo: daquiA(30) });
    const p = await novoPasso(env, DEV, o.id, { inicio: hoje, fim: daquiA(3) });
    const removido = await novoPasso(env, DEV, o.id, { inicio: hoje, fim: daquiA(3) });
    await ir(env, DEV, 'DELETE', O + '/' + o.id + '/passos/' + removido);
    const gone = await novoObjetivo(env, DEV);
    await ir(env, DEV, 'DELETE', O + '/' + gone.id);
    await ir(env, DEV, 'POST', O + '/' + o.id + '/passos/' + p + '/pedido', {});
    env.DB._db.exec("CREATE TRIGGER sem_rasto BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT, 'o rasto falhou'); END");
    const antes = JSON.stringify(['objetivos', 'objetivos_passos', 'objetivos_ligacoes'].map((t) => todas(env, 'SELECT * FROM ' + t + ' ORDER BY rowid')));
    const escritas = [
      ['POST', O, { titulo: 'x' }], ['PATCH', O + '/' + o.id, { titulo: 'Outro' }], ['POST', O + '/' + gone.id + '/repor'],
      ['POST', O + '/' + o.id + '/passos', { titulo: 'x', inicio: hoje, fim: hoje }], ['PATCH', O + '/' + o.id + '/passos/' + p, { feito: true }],
      ['DELETE', O + '/' + o.id + '/passos/' + p + '/pedido'], ['POST', O + '/' + o.id + '/passos/' + removido + '/repor'],
      ['DELETE', O + '/' + o.id + '/passos/' + p], ['DELETE', O + '/' + o.id],
    ];
    for (const [method, path, corpo] of escritas) {
      const r = await ir(env, DEV, method, path, corpo);
      assert.equal(r.status, 500, method + ' ' + path + ' ' + JSON.stringify(r));
      assert.match(r.error, /sem rasto/);
    }
    assert.equal(JSON.stringify(['objetivos', 'objetivos_passos', 'objetivos_ligacoes'].map((t) => todas(env, 'SELECT * FROM ' + t + ' ORDER BY rowid'))), antes);
  });

  test('sem rasto também não se pede ao Claude: nem o roadmap nem o detalhe de um passo', async () => {
    const env = ambiente();
    const o = await novoObjetivo(env, DEV);
    const q = await novoObjetivo(env, DEV);
    const p = await novoPasso(env, DEV, q.id);
    env.DB._db.exec("CREATE TRIGGER sem_rasto BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT, 'o rasto falhou'); END");
    for (const [method, path, corpo] of [['POST', O + '/' + o.id + '/pedido', { nota: 'x' }], ['POST', O + '/' + q.id + '/passos/' + p + '/pedido', {}]]) {
      const r = await ir(env, DEV, method, path, corpo);
      assert.equal(r.status, 500, path);
    }
    assert.equal(uma(env, 'SELECT pedido_at FROM objetivos WHERE id = ?', o.id).pedido_at, null);
    assert.equal(uma(env, 'SELECT detalhe_pedido_at FROM objetivos_passos WHERE id = ?', p).detalhe_pedido_at, null);
  });
});

/* ----------------------- cada objetivo é independente ----------------------- */

describe('cada objetivo é independente', () => {
  test('a lista com 0, 1 e 3 objetivos da mesma pessoa, cada um com o seu progresso', async () => {
    const env = ambiente();
    let r = await ir(env, DEV, 'GET', O);
    assert.deepEqual(r.objetivos, [], 'nenhum');
    const um = await novoObjetivo(env, DEV, { titulo: 'Um', data_alvo: daquiA(10) });
    const p1 = await novoPasso(env, DEV, um.id, { inicio: hoje, fim: daquiA(2) });
    await novoPasso(env, DEV, um.id, { inicio: hoje, fim: daquiA(2) });
    await ir(env, DEV, 'PATCH', O + '/' + um.id + '/passos/' + p1, { feito: true });
    r = await ir(env, DEV, 'GET', O);
    assert.deepEqual(r.objetivos.map((x) => [x.titulo, x.progresso, x.passos]), [['Um', { feitos: 1, total: 2 }, 2]]);
    const dois = await novoObjetivo(env, DEV, { titulo: 'Dois', data_alvo: daquiA(20) });
    const tres = await novoObjetivo(env, DEV, { titulo: 'Três', data_alvo: daquiA(30) });
    for (let i = 0; i < 3; i++) {
      const p = await novoPasso(env, DEV, tres.id, { inicio: daquiA(-5), fim: daquiA(-1) });
      if (i < 2) await ir(env, DEV, 'PATCH', O + '/' + tres.id + '/passos/' + p, { feito: true });
    }
    await novoPasso(env, DEV, tres.id, { pai_id: (await ir(env, DEV, 'GET', O + '/' + tres.id)).objetivo.passos[0].id, inicio: hoje, fim: hoje });
    await ir(env, DEV, 'POST', O + '/' + dois.id + '/pedido', { nota: 'só o dois' });
    r = await ir(env, DEV, 'GET', O);
    assert.deepEqual(r.objetivos.map((x) => [x.titulo, x.progresso, x.passos, x.atrasados, x.pedido && x.pedido.nota]), [
      ['Um', { feitos: 1, total: 2 }, 2, 0, null],
      ['Dois', { feitos: 0, total: 0 }, 0, 0, 'só o dois'],
      ['Três', { feitos: 2, total: 3 }, 4, 1, null],
    ]);
    // o detalhe de cada um só traz os seus passos e as suas ligações
    for (const [o, n] of [[um, 2], [dois, 0], [tres, 4]]) {
      const lido = (await ir(env, DEV, 'GET', O + '/' + o.id)).objetivo;
      assert.equal(lido.passos.length, n, o.id);
    }
  });

  test('nada passa de um objetivo para outro: pai, dependência e passo de outro objetivo dão 400 ou 404, e a base fica igual', async () => {
    const env = ambiente();
    const a = await novoObjetivo(env, DEV, { titulo: 'A' });
    const b = await novoObjetivo(env, DEV, { titulo: 'B' });
    const pa = await novoPasso(env, DEV, a.id, { titulo: 'Passo de A' });
    const pb = await novoPasso(env, DEV, b.id, { titulo: 'Passo de B' });
    const pb2 = await novoPasso(env, DEV, b.id, { titulo: 'Outro de B' });
    await ir(env, DEV, 'DELETE', O + '/' + b.id + '/passos/' + pb2);
    const antes = estadoDosObjetivos(env);
    const casos = [
      ['POST', O + '/' + a.id + '/passos', { titulo: 'x', pai_id: pb }, 400, 'pai_id'],
      ['POST', O + '/' + a.id + '/passos', { titulo: 'x', depende: [pb] }, 400, 'depende'],
      ['PATCH', O + '/' + a.id + '/passos/' + pa, { depende: [pb] }, 400, 'depende'],
      ['PATCH', O + '/' + a.id + '/passos/' + pb, { titulo: 'x', feito: true }, 404],
      ['DELETE', O + '/' + a.id + '/passos/' + pb, undefined, 404],
      ['POST', O + '/' + a.id + '/passos/' + pb2 + '/repor', undefined, 404],
      ['POST', O + '/' + a.id + '/passos/' + pb + '/pedido', { nota: 'x' }, 404],
      ['DELETE', O + '/' + a.id + '/passos/' + pb + '/pedido', undefined, 404],
    ];
    for (const [method, path, corpo, status, campo] of casos) {
      const r = await ir(env, DEV, method, path, corpo);
      assert.equal(r.status, status, method + ' ' + path + ' ' + JSON.stringify(r));
      if (campo) assert.equal(r.campo, campo);
      else assert.equal(r.error, 'Esse passo não existe.');
    }
    // o mesmo ao master, que vê os dois
    for (const [method, path, corpo, status] of casos) assert.equal((await ir(env, MASTER, method, path, corpo)).status, status, 'master ' + method + ' ' + path);
    assert.equal(estadoDosObjetivos(env), antes, 'a base fica igual');
  });

  test('remover ou marcar como feito um passo de um objetivo não mexe no outro', async () => {
    const env = ambiente();
    const a = await novoObjetivo(env, DEV, { titulo: 'A' });
    const b = await novoObjetivo(env, DEV, { titulo: 'B' });
    const pa = await novoPasso(env, DEV, a.id);
    await novoPasso(env, DEV, a.id, { pai_id: pa });
    const pb = await novoPasso(env, DEV, b.id);
    await novoPasso(env, DEV, b.id, { pai_id: pb });
    const deB = () => todas(env, 'SELECT * FROM objetivos_passos WHERE objetivo_id = ? ORDER BY rowid', b.id);
    const objB = () => uma(env, 'SELECT * FROM objetivos WHERE id = ?', b.id);
    const antesB = JSON.stringify([deB(), objB()]);
    await ir(env, DEV, 'PATCH', O + '/' + a.id + '/passos/' + pa, { feito: true });
    assert.equal(JSON.stringify([deB(), objB()]), antesB, 'o feito de A não mexe em B');
    const r = await ir(env, DEV, 'DELETE', O + '/' + a.id + '/passos/' + pa);
    assert.equal(r.removidos, 2);
    assert.equal(JSON.stringify([deB(), objB()]), antesB, 'o remover de A não mexe em B');
    await ir(env, DEV, 'POST', O + '/' + a.id + '/passos/' + pa + '/repor');
    assert.equal(JSON.stringify([deB(), objB()]), antesB, 'o repor de A não mexe em B');
    const lidoB = (await ir(env, DEV, 'GET', O + '/' + b.id)).objetivo;
    assert.deepEqual(lidoB.progresso, { feitos: 0, total: 1 });
    assert.equal(lidoB.passos.length, 2);
  });
});
