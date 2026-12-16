// A matriz de autorização: cada rota da API da app, lida do código, tem uma
// entrada em testes/lib/matriz-rotas.js que diz quem passa e quem é recusado.
// Uma conta sem relação nenhuma (B) não lê nem mexe nos objetos de outra (A),
// e a base e os anexos ficam iguais depois da recusa; um colaborador de A só
// faz o que o cargo dele deixa; as rotas das contas de teste e do dev servem
// só o dev certo, e em produção não existem; e nenhuma sessão da app entra no
// back office (/api/equipa/*). Uma condição de rota nova no código sem entrada
// na matriz chumba, e uma entrada cuja condição saiu do código também. Contra
// o SQL a sério (testes/lib/bd.js), sem servidor.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { COOKIE } from '../worker/src/equipa.js';
import {
  condicoesDe, lerFonte, FONTES_FIXAS, ROTAS_SO_DO_BACK_OFFICE, GUARDAS, MATRIZ, SEGREDO, PASSE_B,
  montar, retrato, fatiaDe, semearA, caminhosDaEquipa, deTeste,
} from './lib/matriz-rotas.js';

/* --------------------------- a lista lida do código --------------------------- */

const PASTA_ROTAS = new URL('../worker/src/rotas/', import.meta.url);
const FICHEIROS_DE_ROTAS = readdirSync(PASTA_ROTAS).filter((f) => f.endsWith('.js')).sort();
const FONTES = FONTES_FIXAS.concat(FICHEIROS_DE_ROTAS
  .filter((f) => !ROTAS_SO_DO_BACK_OFFICE[f])
  .map((f) => ({ ficheiro: 'worker/src/rotas/' + f })));
const CONDICOES = FONTES.flatMap((f) => condicoesDe(f.ficheiro, f));
const PORCHAVE = new Map(CONDICOES.map((c) => [c.chave, c]));
const RECLAMADAS = new Set(MATRIZ.flatMap((e) => e.onde || []));
const TIPOS = ['objeto', 'conta', 'publica', 'ficha', 'partilhado', 'teste', 'equipa'];

/* O nome que uma condição dá a uma rota, quando ela o diz toda: uma conjunção
   de «path === '…'» ou de «seg[N] === '…'» e «seg.length === K», com o
   «method === '…'». Os pedaços que não diz são :?.
   Recebe: cond — o texto da condição.
   Devolve: 'MÉTODO /api/…', ou null quando a condição não chega. */
function nomeDaCondicao(cond) {
  const partes = cond.split(' && ').map((p) => p.trim());
  let metodo = null, caminho = null, tamanho = null;
  const segs = {};
  for (const p of partes) {
    let x;
    if ((x = /^(?:request\.)?method === '([A-Z]+)'$/.exec(p))) metodo = x[1];
    else if ((x = /^(?:url\.pathname|path) === '([^']+)'$/.exec(p))) caminho = x[1];
    else if ((x = /^seg\[(\d)\] === '([^']+)'$/.exec(p))) segs[x[1]] = x[2];
    else if ((x = /^seg\.length === (\d)$/.exec(p))) tamanho = Number(x[1]);
    else return null;
  }
  if (!metodo) return null;
  if (caminho) return metodo + ' ' + caminho;
  if (!tamanho || !segs[1]) return null;
  const pedacos = ['api'];
  for (let i = 1; i < tamanho; i++) pedacos.push(segs[i] || ':?');
  return metodo + ' /' + pedacos.join('/');
}

/* Se o nome de uma entrada é o que a condição diz (:qualquer casa com :?).
   Recebe: rota — o da entrada (sem o comentário entre parênteses); nome — o da condição.
   Devolve: true quando batem. */
function batem(rota, nome) {
  const a = rota.split(' '), b = nome.split(' ');
  if (a[0] !== b[0]) return false;
  const pa = a[1].split('/'), pb = b[1].split('/');
  return pa.length === pb.length && pa.every((p, i) => p === pb[i] || (pb[i] === ':?' && p.startsWith(':')));
}

describe('a lista das rotas lê-se do código', () => {
  test('o leitor acha as condições de rota de cada ficheiro', () => {
    assert.ok(CONDICOES.length >= 150, 'condições lidas: ' + CONDICOES.length);
    for (const f of FONTES) assert.ok(CONDICOES.some((c) => c.ficheiro === f.ficheiro), f.ficheiro + ' sem nenhuma condição lida');
  });

  test('cada condição de rota tem entrada na matriz, ou é uma guarda com o porquê', () => {
    const soltas = CONDICOES.filter((c) => !RECLAMADAS.has(c.chave) && !GUARDAS[c.chave]);
    assert.deepEqual(soltas.map((c) => c.ficheiro + ':' + c.linha + ' › ' + c.condicao + (nomeDaCondicao(c.condicao) ? ' (a rota ' + nomeDaCondicao(c.condicao) + ')' : '')), [],
      'rota sem entrada na matriz. Para cada uma, adiciona em testes/lib/matriz-rotas.js (MATRIZ) uma entrada ' +
      "{ rota: 'MÉTODO /api/…', onde: ['<a chave>'], tipo, objeto, criar, pedido, dono, estranho, cargos } — a chave é «" +
      soltas.map((c) => c.chave).join('», «') + '» — ou, se a condição não é uma rota, uma linha em GUARDAS com o porquê');
  });

  test('cada entrada aponta para condições que ainda estão no código', () => {
    const mortas = MATRIZ.flatMap((e) => (e.onde || []).filter((k) => !PORCHAVE.has(k)).map((k) => e.rota + ' → ' + k));
    assert.deepEqual(mortas, [], 'entrada sem rota: a condição saiu do código ou mudou de texto. Corrige o «onde» ou remove a entrada');
  });

  test('cada guarda ainda está no código', () => {
    assert.deepEqual(Object.keys(GUARDAS).filter((k) => !PORCHAVE.has(k)), [], 'guarda sem condição no código: remove-a de GUARDAS');
  });

  test('os ficheiros de rotas/ estão todos lidos, menos os do back office (com o porquê)', () => {
    for (const f of Object.keys(ROTAS_SO_DO_BACK_OFFICE)) assert.ok(FICHEIROS_DE_ROTAS.includes(f), f + ' já não existe');
    const api = lerFonte('worker/src/api.js');
    for (const f of Object.keys(ROTAS_SO_DO_BACK_OFFICE)) {
      assert.doesNotMatch(api, new RegExp("from './rotas/" + f.replace('.', '\\.') + "'"), f + ' é do back office mas o api.js chama-o');
    }
  });

  test('as funções de rotas que o api.js chama vivem nos ficheiros lidos', () => {
    const api = lerFonte('worker/src/api.js');
    const importadas = [...api.matchAll(/import \{([^}]+)\} from '\.\/(rotas\/[\w-]+\.js|teste\.js)'/g)]
      .flatMap((x) => x[1].split(',').map((n) => ({ nome: n.trim(), ficheiro: 'worker/src/' + x[2] })))
      .filter((x) => /^rotas/.test(x.nome));
    assert.ok(importadas.length >= 18, 'funções de rotas importadas: ' + importadas.length);
    for (const { nome, ficheiro } of importadas) {
      assert.ok(FONTES.some((f) => f.ficheiro === ficheiro && (!f.so || f.so.includes(nome))), nome + ' (' + ficheiro + ') não é lido');
      assert.match(api, new RegExp('\\b' + nome + '\\b[,\\n(]'), nome + ' importada mas o api.js não a usa');
    }
  });

  test('o nome de cada entrada bate com o que a condição diz, quando o diz', () => {
    const erradas = [];
    for (const e of MATRIZ) {
      const rota = e.rota.replace(/ \(.*\)$/, '');
      for (const k of e.onde || []) {
        const c = PORCHAVE.get(k);
        const nome = c && nomeDaCondicao(c.condicao);
        if (nome && !batem(rota, nome)) erradas.push(e.rota + ' ≠ ' + nome);
      }
    }
    assert.deepEqual(erradas, []);
  });

  test('cada entrada lê-se sozinha: o tipo, o objeto e o que cada um recebe', () => {
    const nomes = new Set();
    for (const e of MATRIZ) {
      assert.ok(!nomes.has(e.rota), 'entrada repetida: ' + e.rota);
      nomes.add(e.rota);
      assert.match(e.rota, /^(GET|POST|PUT|PATCH|DELETE|ANY) \/api\//, e.rota);
      assert.ok(TIPOS.includes(e.tipo), e.rota + ': tipo ' + e.tipo);
      assert.ok(e.objeto && e.onde && e.onde.length, e.rota + ': objeto e onde');
      if (e.tipo === 'objeto' || e.tipo === 'ficha' || e.tipo === 'partilhado') {
        assert.equal(typeof e.criar, 'function', e.rota + ': criar');
        assert.ok(Number.isInteger(e.dono) && Number.isInteger(e.estranho), e.rota + ': dono e estranho');
      }
      if (e.tipo === 'objeto' && e.estranho < 400) assert.ok(e.recusa || e.porque, e.rota + ': um 2xx para B tem de dizer porquê');
      if (e.tipo === 'ficha') assert.ok(Number.isInteger(e.comFicha), e.rota + ': comFicha');
      if (e.tipo === 'conta') assert.ok(Number.isInteger(e.estranho), e.rota + ': estranho');
      if (e.tipo === 'publica') assert.ok(Number.isInteger(e.publico), e.rota + ': publico');
      if (e.tipo === 'teste') assert.equal(typeof e.provar, 'function', e.rota + ': provar');
      for (const c of e.cargos || []) assert.ok(typeof c[0] === 'string' && Number.isInteger(c[1]), e.rota + ': cargo ' + c);
    }
  });
});

/* ----------------------------- a matriz, rota a rota ----------------------------- */

/* A recusa a B: o código esperado, sem o «Rota desconhecida» (a rota existe),
   sem o SEGREDO de A na resposta.
   Recebe: r — a resposta; esperado; quem — o texto para a mensagem.
   Devolve: nada; falha a asserção. */
function recusado(r, esperado, quem) {
  assert.equal(r.status, esperado, quem + ': ' + r.texto.slice(0, 300));
  assert.doesNotMatch(r.texto, /Rota desconhecida/, quem + ': a rota existe');
  assert.ok(!r.texto.includes(SEGREDO), quem + ': a resposta traz o SEGREDO de A');
}

/* Um pedido ao worker inteiro (index.js), com a sessão por Bearer, pelo cookie
   da app e pelo cookie da equipa (o token da app no lugar do da equipa).
   Recebe: env; quem — a conta, ou null; metodo; caminho; corpo (opcional).
   Devolve: a promessa do estado HTTP. */
async function peloWorker(env, quem, metodo, caminho, corpo) {
  const h = {};
  if (quem) {
    h.Authorization = 'Bearer ' + quem.token;
    h.Cookie = 'gi_session=' + quem.token + '; ' + COOKIE + '=' + quem.token;
  }
  if (corpo !== undefined) h['Content-Type'] = 'application/json';
  const r = await worker.fetch(new Request('https://app.x.pt' + caminho, {
    method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo),
  }), env, { waitUntil() {} });
  return r.status;
}

// um objeto de faz-de-conta para os pedidos em produção: cada campo é um id
const QUALQUER = new Proxy({}, { get: () => 'x1' });

const PROVAS = {
  /* um objeto de A: B recusado sem rasto, os cargos, e o ator passa */
  async objeto(e, m) {
    const o1 = await e.criar(m, m.A);
    const antes = await retrato(m.env);
    const rB = await m.bater(m.B, ...e.pedido(o1, m.B, m));
    recusado(rB, e.estranho, 'B');
    if (e.recusa) assert.ok(e.recusa(rB.j), 'B: o corpo prova a recusa: ' + rB.texto);
    assert.deepEqual(await retrato(m.env), antes, 'B não deixou rasto: o objeto de A ficou igual');
    for (const [perms, esperado, deQuem] of e.cargos || []) {
      const C = await m.conta('Colaborador');
      const proprio = deQuem === 'proprio';
      const o = esperado < 400 || proprio ? await e.criar(m, proprio ? C : m.A) : o1;
      await m.darCargo(C, perms.split(' '), o.casa);
      const recusaCargo = e.recusaCargo && e.recusaCargo[perms];
      const intacto = esperado >= 400 || recusaCargo;
      const foto = intacto ? await retrato(m.env) : null;
      const r = await m.bater(C, ...e.pedido(o, C, m));
      const quem = 'colaborador com ' + perms + (proprio ? ' (no que criou)' : '');
      if (intacto) recusado(r, esperado, quem);
      else assert.equal(r.status, esperado, quem + ': ' + r.texto.slice(0, 300));
      if (typeof recusaCargo === 'function') assert.ok(recusaCargo(r.j), quem + ': o corpo prova a recusa: ' + r.texto);
      else if (!intacto && e.passa) assert.ok(e.passa(r.j), quem + ': passou: ' + r.texto);
      if (intacto) assert.deepEqual(await retrato(m.env), foto, quem + ': a recusa não deixou rasto');
    }
    const oA = await e.criar(m, m.A);
    const ator = oA.ator || m.A;
    const rA = await m.bater(ator, ...e.pedido(oA, ator, m));
    assert.equal(rA.status, e.dono, 'quem pode (' + ator.name + '): ' + rA.texto.slice(0, 300));
    if (e.passa) assert.ok(e.passa(rA.j), 'quem pode: passou: ' + rA.texto);
  },

  /* uma rota da própria conta: B usa-a na dele e nada de A muda */
  async conta(e, m) {
    await semearA(m);
    const antes = fatiaDe(await retrato(m.env), m.A);
    const r = await m.bater(m.B, ...e.pedido({}, m.B, m));
    assert.equal(r.status, e.estranho, 'B na conta dele: ' + r.texto.slice(0, 300));
    assert.doesNotMatch(r.texto, /Rota desconhecida/);
    assert.ok(!r.texto.includes(SEGREDO) && !r.texto.includes(m.A.email), 'a resposta a B não traz nada de A');
    assert.deepEqual(fatiaDe(await retrato(m.env), m.A), antes, 'nada de A mudou');
  },

  /* uma rota pública: responde sem sessão; com a de B, nada de A muda */
  async publica(e, m) {
    await semearA(m);
    const ir = (quem, p) => (e.peloWorker ? peloWorker(m.env, quem, ...p).then((status) => ({ status, texto: '' })) : m.bater(quem, ...p));
    const r0 = await ir(null, e.pedido({}, null, m));
    assert.equal(r0.status, e.publico, 'sem sessão: ' + r0.texto.slice(0, 300));
    const antes = fatiaDe(await retrato(m.env), m.A);
    const r = await ir(m.B, e.pedido({}, m.B, m));
    assert.equal(r.status, e.publico, 'com a sessão de B: ' + r.texto.slice(0, 300));
    assert.ok(!r.texto.includes(SEGREDO), 'a resposta não traz nada de A');
    if (!e.tocaEmA) assert.deepEqual(fatiaDe(await retrato(m.env), m.A), antes, 'nada de A mudou');
  },

  /* o token é a autorização: sem ele 404 e nada muda; com ele, o que a rota faz */
  async ficha(e, m) {
    const o = await e.criar(m, m.A);
    const antes = await retrato(m.env);
    const falso = e.falso ? e.falso(o) : e.pedido(Object.assign({}, o, { token: 'f'.repeat(String(o.token).length) }), m.B, m);
    const sessao = e.semSessao ? null : m.B;
    recusado(await m.bater(sessao, ...falso), e.estranho, 'com um token inventado');
    assert.deepEqual(await retrato(m.env), antes, 'o token inventado não deixou rasto');
    const rT = await m.bater(sessao, ...e.pedido(o, m.B, m));
    assert.equal(rT.status, e.comFicha, 'com o token: ' + rT.texto.slice(0, 300));
    const oA = await e.criar(m, m.A);
    const rA = await m.bater(m.A, ...e.pedido(oA, m.A, m));
    assert.equal(rA.status, e.dono, 'A com o seu: ' + rA.texto.slice(0, 300));
  },

  /* do dev e partilhado por quem testa: B chega, por desenho */
  async partilhado(e, m) {
    const o = await e.criar(m, m.A);
    const r = await m.bater(m.B, ...e.pedido(o, m.B, m));
    assert.equal(r.status, e.estranho, 'B: ' + r.texto.slice(0, 300));
    const oA = await e.criar(m, m.A);
    const rA = await m.bater(m.A, ...e.pedido(oA, m.A, m));
    assert.equal(rA.status, e.dono, 'A: ' + rA.texto.slice(0, 300));
  },

  /* das contas de teste: cada uma com a sua prova */
  async teste(e, m) {
    await e.provar(m, assert);
  },

  /* o back office: nenhuma sessão da app vale lá, em nenhum caminho */
  async equipa(e, m) {
    const h = await m.casa();
    const C = await m.conta('Colaborador');
    await m.darCargo(C, ['tx.view'], h);
    const T = await deTeste(m.env, await m.conta('Teste'), m.dev());
    const sessoes = [m.A, m.B, C, T];
    const caminhos = caminhosDaEquipa();
    assert.ok(caminhos.length >= 40, 'caminhos do back office: ' + caminhos.length);
    const passaram = [];
    for (const caminho of caminhos) {
      for (const metodo of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
        const corpo = metodo === 'GET' ? undefined : {};
        const sem = await peloWorker(m.env, null, metodo, caminho, corpo);
        for (const quem of sessoes) {
          const s = await peloWorker(m.env, quem, metodo, caminho, corpo);
          if (s !== sem) passaram.push(metodo + ' ' + caminho + ' ' + quem.name + ': ' + s + ' (sem sessão: ' + sem + ')');
        }
      }
    }
    assert.deepEqual(passaram, [], 'uma sessão da app mudou a resposta do back office');
    // o controlo: a sessão de equipa a sério entra, logo os pedidos de cima chegaram ao back office
    const t = 'e'.repeat(64);
    await m.env.SESSIONS.put('equipa:' + t, JSON.stringify({ discordId: 'm1', nome: 'Mestre', papel: 'master', papeis: ['master'], desde: Date.now(), verificadoEm: Date.now() }));
    const eu = await worker.fetch(new Request('https://app.x.pt/api/equipa/eu', { headers: { Cookie: COOKIE + '=' + t } }), m.env, { waitUntil() {} });
    assert.equal(eu.status, 200, 'a sessão de equipa entra no /api/equipa/eu');
    assert.equal(await peloWorker(m.env, null, 'GET', '/api/equipa/eu'), 401, 'e sem ela é 401');
  },
};

/* Em produção (sem ENV_NAME) a rota do dev não existe: 404, com a sessão de
   uma conta de teste.
   Recebe: e — a entrada.
   Devolve: a promessa de nada. */
async function naProducao(e) {
  const m = await montar({ ENV_NAME: undefined });
  const T = await deTeste(m.env, m.A, m.dev());
  const r = await m.bater(T, ...e.pedido(QUALQUER, T, m));
  assert.equal(r.status, e.producao, 'em produção: ' + r.texto.slice(0, 200));
}

describe('a matriz: cada rota recusa a conta errada', () => {
  for (const e of MATRIZ) {
    const opcoes = e.achado ? { todo: 'achado: ' + e.achado } : {};
    test(e.rota + ' · ' + e.tipo, opcoes, async () => {
      const m = await montar(e.ambiente);
      if (e.passeB) m.B = await m.conta('Bruno', { pass: PASSE_B });
      if (e.antes) await e.antes(m);
      await PROVAS[e.tipo](e, m);
      if (e.producao) await naProducao(e);
    });
  }
});
