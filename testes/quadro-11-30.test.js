// O kanban da equipa e a pílula do Lab como o Martinho os testou a 28 e 29
// de novembro. O pai em A fazer segue os subtickets (KAN-171): comentado no
// pai, com os filhos aceites a partir de A fazer, ficava preso lá; o resolver
// de um pai com os filhos todos aceites deixa-o onde eles mandam. As regras
// da pílula vivem todas dentro do bloco do QA do web/estilos.css, o único que
// o back office e as páginas recebem (KAN-174). Os menus da camada do back
// office e das páginas ficam dentro do ecrã (KAN-177). Tudo o que nomeia uma
// coluna na pílula sai do nome que ela tem no kanban, e a janela aberta
// repinta-se quando o nome muda (KAN-178). Um cartão com subtarefas mostra-se
// na pílula como no quadro: o tipo com o ícone, o progresso na linha e a
// secção «Neste épico» na janela (KAN-182).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { baseDeTeste } from './lib/bd.js';
import { ambiente } from './lib/api.js';
import { chamar, corpoDe, MASTER } from './lib/equipa.js';
import { carregarTudo, repor } from './arnes.js';
import {
  numeroDoSubticket, passosDoPaiSegue, passosDoComentarioNoPai, passosDoCartaoNaColuna, COLUNAS_QUE_SEGUEM,
} from '../worker/src/lib/kanban.js';
import { principal, confereLeitura, confereAlvo, textoDoFicheiro, erroDoWrangler, mensagemPorMigrar, ErroKanban } from '../scripts/kanban.mjs';
import { CAMADA_QA, CAMADA_DAS_PAGINAS, MARCA_CSS_INICIO, MARCA_CSS_FIM, montarCssDoQa } from '../worker/src/equipa-qa.js';

const app = carregarTudo();
afterEach(() => repor(app));
afterEach(() => {
  vm.runInContext('qaLista={tickets:null,falhou:false,aPedir:null,colunas:null};qaAbertos=null;qaCamadaLista=null;qaCamadaTicket=null;qaOcupado={};' +
    'qaDobrasAqui={};qaGesto=null;localStorage.clear();modalStack.length=0;CW.ambiente="producao";CW.user=null;', app.__ctx);
});

const ESTILOS = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const QA_JS = readFileSync(new URL('../web/cloud/qa.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const KANBAN_JS = readFileSync(new URL('../worker/src/equipa-kanban.js', import.meta.url), 'utf8');

/* ------------------------------- armações ------------------------------- */

let relogio = 9000000, seq = 0;

// Recebe: nada. Devolve: a base em memória (SQLite com as migrações), com o contador a zero.
function novaBase() {
  const db = baseDeTeste()._db;
  db.exec('UPDATE kanban_contador SET ultimo = 0');
  return db;
}

// Recebe: db — a base do --local. Devolve: as dependências do principal do scripts/kanban.mjs nessa base.
function deps(db) {
  return {
    ler(a, instrucoes) {
      confereLeitura(a, instrucoes);
      try { return instrucoes.map((s) => db.prepare(s).all()); } catch (e) {
        const w = erroDoWrangler(e.message);
        throw new ErroKanban(w.tipo === 'por-migrar' ? mensagemPorMigrar(a, w.tabela) : w.mensagem);
      }
    },
    escrever(a, instrucoes) {
      confereAlvo(a);
      db.exec('BEGIN');
      try { db.exec(textoDoFicheiro(instrucoes, 'teste')); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    agora: () => (relogio += 1000),
    uuid: () => 'q30-' + String(++seq).padStart(5, '0'),
  };
}

// Recebe: argv; db. Devolve: {codigo, out, err} do scripts/kanban.mjs na base (sempre --local).
function corre(argv, db) {
  let out = '', err = '';
  const codigo = principal(argv.concat(['--local']), deps(db), { out: (x) => { out += x; }, err: (x) => { err += x; } });
  return { codigo, out, err };
}

// Recebe: db; numero; coluna; extra. Devolve: nada; insere o cartão à mão.
function poeCartao(db, numero, coluna, extra = {}) {
  const l = Object.assign({ id: 'k' + numero, numero, titulo: 'Cartão ' + numero, coluna_id: coluna, posicao: numero, relator_id: 'claude', created_at: 1, updated_at: 1 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO kanban_cartoes (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
  if (numero > 0) db.exec('UPDATE kanban_contador SET ultimo = MAX(ultimo, ' + Number(numero) + ')');
}

/* Um pai com subtickets, cada um na sua coluna.
   Recebe: db; n — o N do pai; colPai — a coluna do pai; colunas — a de cada filho (o 1, o 2…).
   Devolve: nada. */
function comFilhos(db, n, colPai, colunas) {
  poeCartao(db, n, colPai, { titulo: 'O pai ' + n });
  colunas.forEach((c, i) => poeCartao(db, numeroDoSubticket(n, i + 1), c,
    { id: 'k' + n + '-' + (i + 1), sub: i + 1, tipo: 'subtarefa', pai_id: 'k' + n, titulo: 'Teste ' + (i + 1), descricao: 'O que testar: 1. a 2. b', posicao: 1000 + i }));
}

// A coluna de um cartão pela chave. Recebe: db; chave. Devolve: o id da coluna.
const colunaDe = (db, chave) => {
  const m = /^KAN-(\d+)(?:-(\d+))?$/.exec(chave);
  const n = m[2] ? numeroDoSubticket(m[1], m[2]) : Number(m[1]);
  return db.prepare('SELECT coluna_id FROM kanban_cartoes WHERE numero = ?').get(n).coluna_id;
};
// Um POST da pílula do back office. Recebe: env; caminho; corpo. Devolve: {status, …}.
const posta = (env, caminho, corpo) => chamar(env, MASTER, 'POST', '/api/equipa/qa' + caminho, corpo).then(corpoDe);
// Corre uns passos numa base. Recebe: db; passos. Devolve: nada.
const correPassos = (db, passos) => passos.forEach((p) => db.prepare(p.sql).run(...p.params));

/* ------------------------------- KAN-171 ------------------------------- */

describe('KAN-171: o pai em A fazer segue os subtickets', () => {
  test('A fazer está nas colunas que seguem; Auto Tests não (é o Claude a trabalhar no pai)', () => {
    assert.ok(COLUNAS_QUE_SEGUEM.includes('a-fazer'));
    assert.ok(!COLUNAS_QUE_SEGUEM.includes('auto-tests'));
  });

  test('o caso do Martinho: comentado no pai, os dois filhos aceites a partir de A fazer levam o pai a Staging (antes ficava em A fazer)', () => {
    const db = novaBase();
    comFilhos(db, 171, 'human-tests', ['human-tests', 'human-tests']);
    correPassos(db, passosDoComentarioNoPai({ cartao: { id: 'k171', chave: 'KAN-171' }, autor: { id: 'm1', nome: 'Martinho' }, texto: 'Teste', uuid: 'c1', agora: 10 }));
    assert.deepEqual(['KAN-171', 'KAN-171-1', 'KAN-171-2'].map((k) => colunaDe(db, k)), ['a-fazer', 'a-fazer', 'a-fazer'], 'o comentário devolve os filhos e o pai segue-os');
    const aceita = (x, t) => correPassos(db, passosDoCartaoNaColuna('k171-' + x, 'staging', { id: 'm1', nome: 'Martinho' }, t)
      .concat(passosDoPaiSegue('k171-' + x, { chave: 'KAN-171-' + x, nome: 'Martinho' }, t)));
    aceita(1, 20);
    assert.equal(colunaDe(db, 'KAN-171'), 'a-fazer', 'com o KAN-171-2 ainda em A fazer, o pai fica');
    aceita(2, 21);
    assert.equal(colunaDe(db, 'KAN-171'), 'staging', 'os dois aceites: o pai vai a Staging');
    const h = db.prepare("SELECT autor_id, antes, depois FROM kanban_historico WHERE cartao_id = 'k171' AND campo = 'coluna' ORDER BY id DESC").get();
    assert.deepEqual({ ...h }, { autor_id: 'subtickets', antes: 'a-fazer', depois: 'staging' }, 'assinado pelos Subtickets');
    assert.ok(db.prepare("SELECT concluido_at FROM kanban_cartoes WHERE id = 'k171'").get().concluido_at, 'numa coluna de fim, com o concluido_at');
  });

  test('pela pílula do back office: o comentário no pai e o Mover dos dois filhos para Staging levam o pai a Staging', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 700, 'human-tests', ['human-tests', 'human-tests']);
    const c = await posta(env, '/KAN-700/comentarios', { texto: 'Teste' });
    assert.equal(c.status, 201);
    assert.equal(colunaDe(db, 'KAN-700'), 'a-fazer');
    assert.equal((await posta(env, '/KAN-700-1/mover', { coluna: 'staging' })).status, 200);
    assert.equal(colunaDe(db, 'KAN-700'), 'a-fazer');
    assert.equal((await posta(env, '/KAN-700-2/mover', { coluna: 'staging' })).status, 200);
    assert.equal(colunaDe(db, 'KAN-700'), 'staging');
  });

  test('pelo quadro: arrastar o último filho de A fazer para Staging leva o pai a Staging; um pai em Auto Tests fica', async () => {
    const env = ambiente();
    const db = env.DB._db;
    comFilhos(db, 701, 'a-fazer', ['staging', 'a-fazer']);
    comFilhos(db, 702, 'auto-tests', ['staging', 'a-fazer']);
    for (const chave of ['KAN-701-2', 'KAN-702-2']) {
      const r = await chamar(env, MASTER, 'POST', '/api/equipa/kanban/cartoes/' + chave + '/mover', { coluna_id: 'staging', indice: 0 }).then(corpoDe);
      assert.equal(r.status, 200, chave);
    }
    assert.equal(colunaDe(db, 'KAN-701'), 'staging');
    assert.equal(colunaDe(db, 'KAN-702'), 'auto-tests', 'em Auto Tests o pai é do Claude: só o resolver o tira de lá');
  });

  test('o resolver de um pai com os filhos todos aceites deixa-o onde eles mandam, e diz onde ficou', () => {
    const db = novaBase();
    comFilhos(db, 720, 'a-fazer', ['staging', 'staging']);
    comFilhos(db, 721, 'auto-tests', ['para-depois', 'staging']);
    const r = corre(['resolver', 'KAN-720', '--nota', 'Nada por fazer: os subtickets já estão aceites.', '--sem-commit'], db);
    assert.equal(r.codigo, 0, r.err);
    assert.equal(colunaDe(db, 'KAN-720'), 'staging');
    assert.match(r.out, /KAN-720: «A fazer» → «Staging» \(no topo\)/);
    assert.match(r.out, /Não foi a «Human Tests»: os subtickets já estão todos decididos \(KAN-720-1 em «Staging», KAN-720-2 em «Staging»\), e o pai fica onde eles mandam\./);
    const r2 = corre(['resolver', 'KAN-721', '--nota', 'Igual.', '--sem-commit'], db);
    assert.equal(r2.codigo, 0, r2.err);
    assert.equal(colunaDe(db, 'KAN-721'), 'para-depois', 'com um em Para depois e o outro aceite, Para depois');
    // com um filho por testar de novo, o resolver leva o pai a Human Tests, como sempre
    comFilhos(db, 722, 'a-fazer', ['staging', 'a-fazer']);
    const r3 = corre(['resolver', 'KAN-722', '--nota', 'Corrigido.', '--sem-commit'], db);
    assert.equal(r3.codigo, 0, r3.err);
    assert.deepEqual(['KAN-722', 'KAN-722-1', 'KAN-722-2'].map((k) => colunaDe(db, k)), ['human-tests', 'staging', 'human-tests']);
    assert.doesNotMatch(r3.out, /Não foi a/);
  });
});

/* ------------------------------- KAN-174 ------------------------------- */

/* As regras de um texto de CSS fora dos blocos dados, sem comentários.
   Recebe: css; blocos — [[início, fim]] dos marcadores a deixar de fora.
   Devolve: os seletores (texto antes de cada {). */
function seletoresFora(css, blocos) {
  let s = css;
  for (const [ini, fim] of blocos) {
    const i = s.indexOf(ini), f = s.indexOf(fim);
    if (i > -1 && f > i) s = s.slice(0, i) + s.slice(f + fim.length);
  }
  s = s.replace(/\/\*[\s\S]*?\*\//g, '');
  return [...s.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim());
}

describe('KAN-174: as regras da pílula vivem no bloco do QA', () => {
  test('nenhuma regra com uma classe .qa- fora do bloco do QA do web/estilos.css (o back office e as páginas só recebem o bloco)', () => {
    // uma regra de outra área que só exclui uma janela da pílula (:not(.qa-…)) não é da pílula
    const fora = seletoresFora(ESTILOS, [[MARCA_CSS_INICIO, MARCA_CSS_FIM]]).filter((sel) => /\.qa-/.test(sel.replace(/:not\([^)]*\)/g, '')));
    assert.deepEqual(fora, []);
  });

  test('o /equipa/qa.css e o /paginas/qa.css levam o contentor do pai', () => {
    for (const v of ['equipa', 'paginas']) {
      const css = montarCssDoQa(ESTILOS, v);
      for (const r of ['.qa-pai{', '.qa-pai-cab{', '.qa-pai-tit{', '.qa-pai-n{', '.qa-pai-linhas{', '.qa-t-epico{', '.qa-barra{']) assert.ok(css.includes(r), v + ': ' + r);
    }
  });
});

/* ------------------------------- KAN-177 ------------------------------- */

/* Um elemento falso com o que o qaAjustarMenu lê e escreve.
   Recebe: o — as propriedades. Devolve: o elemento. */
function el(o) {
  const atr = {};
  return Object.assign({
    style: {}, clientLeft: 0, scrollLeft: 0,
    hasAttribute: (k) => k in atr, setAttribute: (k, v) => { atr[k] = v; }, removeAttribute: (k) => { delete atr[k]; },
  }, o);
}

/* A camada num browser de brincar a 384×785, com as funções do menu à mão.
   Recebe: texto — CAMADA_QA ou CAMADA_DAS_PAGINAS; menus — {id: elemento}.
   Devolve: as funções {qaPosicaoMenu, qaEncostoMenu, qaAjustarMenu, menuOpen}. */
function camada(texto, menus = {}) {
  const document = {
    getElementById: (id) => (id === 'dados-qa' ? { textContent: '{"ambiente":"dev","id":"equipa:m1","nome":"Mestre"}' } : menus[id] || null),
    addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
    body: { appendChild() {}, classList: { contains: () => false } },
    documentElement: { clientWidth: 384, classList: { contains: () => false } }, contains: () => false,
  };
  const ctx = {
    document, console, URL, JSON, Promise, setTimeout, clearTimeout, Error, Object, Array, String, Number, Math, Date, RegExp,
    location: { href: 'https://dev.x.pt/equipa', hash: '', pathname: '/equipa' }, navigator: { userAgent: 'teste' },
    innerWidth: 384, innerHeight: 785, addEventListener() {}, fetch: async () => new Response('{}'),
    getComputedStyle: (x) => (x && x.__cs) || { overflow: 'visible', overflowX: 'visible', overflowY: 'visible', getPropertyValue: () => '' },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext('(function () {\nvar ic = function () { return ""; };\n' + texto +
    '\nvar QA_ACOES = {};\nwindow.t = { qaPosicaoMenu: qaPosicaoMenu, qaEncostoMenu: qaEncostoMenu, qaAjustarMenu: qaAjustarMenu, menuOpen: menuOpen };\n})();', ctx);
  return ctx.t;
}

/* O rodapé de um cartão em A fazer a 384×785 (o caso do KAN-177): o
   .menuwrap do «Mover» (20–170) sozinho à esquerda, e o menu de 200px
   encostado à direita dele (começava em -30), aberto para cima pelo CSS.
   Recebe: alto — a altura do menu. Devolve: {p, btn}. */
function rodape(alto = 182) {
  const btn = el({ getBoundingClientRect: () => ({ top: 723, bottom: 771, left: 20, right: 170, width: 150, height: 48 }), setAttribute() {} });
  const folha = el({ getBoundingClientRect: () => ({ top: 173, bottom: 785, left: 0, right: 384 }), __cs: { overflow: 'hidden', overflowX: 'hidden', overflowY: 'hidden' } });
  const wrap = el({ getBoundingClientRect: () => ({ top: 723, bottom: 771, left: 20, right: 170 }), parentElement: folha, querySelector: () => btn });
  folha.parentElement = null;
  const p = el({ parentNode: wrap, parentElement: wrap, offsetParent: wrap, offsetHeight: alto, offsetWidth: 200, offsetLeft: -50, offsetTop: -(alto + 6),
    classList: { _on: false, add() { this._on = true; }, remove() { this._on = false; }, contains() { return this._on; } } });
  return { p, btn };
}

describe('KAN-177: os menus da camada ficam dentro do ecrã', () => {
  for (const [nome, texto] of [['do back office', CAMADA_QA], ['das páginas', CAMADA_DAS_PAGINAS]]) {
    test('o «Mover» sozinho à esquerda do rodapé, na camada ' + nome + ': o menu alinha-se à esquerda do botão', () => {
      const t = camada(texto);
      assert.equal(t.qaEncostoMenu({ left: 20, right: 170 }, { left: 0, right: 384 }, 200, -30), 20);
      assert.equal(t.qaEncostoMenu({ left: 151.8, right: 255 }, { left: 0, right: 384 }, 200, 55), null, 'já cabia: não mexe');
      assert.equal(t.qaEncostoMenu({ left: 20, right: 170 }, { left: 0, right: 360 }, 400, -230), 10, 'mais largo do que o ecrã: começa na ponta');
      const { p, btn } = rodape();
      t.qaAjustarMenu(p, btn);
      assert.equal(p.style.left, '0px', 'a esquerda do menu na do botão (20 no ecrã)');
      assert.equal(p.style.right, 'auto');
      assert.equal(p.style.width, '200px');
      assert.ok(p.hasAttribute('data-encosto'));
      assert.equal(p.style.maxHeight, '', 'cabe por cima: não encolhe');
      // aberto outra vez, o encosto de antes desfaz-se antes de medir
      t.qaAjustarMenu(p, btn);
      assert.equal(p.style.left, '0px');
    });
  }

  test('um menu mais alto do que o espaço por cima encolhe (nunca abaixo de 60px)', () => {
    const t = camada(CAMADA_QA);
    const { p, btn } = rodape(700);
    t.qaAjustarMenu(p, btn);
    assert.equal(p.style.maxHeight, (723 - 173 - 10) + 'px');
    assert.deepEqual({ ...t.qaPosicaoMenu({ top: 40, bottom: 84 }, { top: 0, bottom: 785 }, 300) }, { lado: 'baixo', maxHeight: null });
    assert.deepEqual({ ...t.qaPosicaoMenu({ top: 700, bottom: 744 }, { top: 0, bottom: 785 }, 300) }, { lado: 'cima', maxHeight: null });
  });

  test('o menuOpen da camada abre o menu e põe-no dentro do ecrã', () => {
    const { p } = rodape();
    const t = camada(CAMADA_QA, { menu_qaMover: p });
    t.menuOpen({ stopPropagation() {} }, 'qaMover');
    assert.ok(p.classList.contains());
    assert.equal(p.style.left, '0px');
  });

  test('o menu da camada deixa encolher (rola por dentro) e mede-se com a borda', () => {
    const css = montarCssDoQa(ESTILOS, 'equipa');
    assert.match(css, /\.qa-pilula \.menupop,\.qa-camada \.menupop\{[^}]*overflow-y:auto[^}]*box-sizing:border-box/);
  });
});

/* ------------------------------- KAN-178 ------------------------------- */

// as colunas com os nomes que o Martinho lhes deu no dev, e o Para depois renomeado
const RENOMEADAS = [
  { id: 'a-fazer', nome: 'TODO', fim: false }, { id: 'auto-tests', nome: 'WORKING', fim: false },
  { id: 'human-tests', nome: 'TESTING', fim: false }, { id: 'staging', nome: 'STAGING', fim: true },
  { id: 'adiado', nome: 'Adiado', fim: true }, { id: 'concluido', nome: 'Produção', fim: true },
  { id: 'para-depois', nome: 'Mais tarde', fim: false },
];
// um cartão da pílula sem ticket de QA
const K = (id, o = {}) => Object.assign({ id, cartao: id, ticket: false, tipo: 'tarefa', titulo: 'Título ' + id, body: '', prioridade: 3, status: 'human-tests',
  resolution: null, resolved_at: 10, created_at: 1, updated_at: 1, imagem: false, anexos: 0, autor: { id: 'm1', nome: 'Mestre', email: '', discord: null } }, o);

/* A lista da pílula com as colunas dadas.
   Recebe: colunas; ts — os itens. Devolve: nada. */
async function lista(colunas, ts) {
  app.api = (m, p) => Promise.resolve(m === 'GET' && p === '/api/qa' ? { colunas, tickets: ts } : m === 'GET' ? { comentarios: [], anexos: [] } : { ok: true });
  app.CW.ambiente = 'percurso';
  app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
  await app.qaCarregar();
}

describe('KAN-178: o que nomeia uma coluna na pílula sai do kanban', () => {
  test('com as colunas renomeadas: o «Voltar a …», o botão do Para depois, as dicas dos comentários e os avisos dizem os nomes do kanban', async () => {
    const pd = K('KAN-5', { status: 'para-depois', veioDe: 'human-tests' }), ht = K('KAN-6'), pai = K('KAN-7', { virtual: true,
      subtickets: [{ cartao: 'KAN-7-1', titulo: 'a', status: 'human-tests' }] });
    await lista(RENOMEADAS, [pd, ht, pai, K('KAN-7-1', { tipo: 'subtarefa', sub: 1, pai: { cartao: 'KAN-7', titulo: 'O pai' } })]);
    assert.match(app.qaRodapeTicket(pd), />Voltar a TESTING<\/button>/);
    assert.match(app.qaRodapeTicket(ht), />Mais tarde<\/button>/, 'o botão da coluna Para depois tem o nome dela');
    assert.match(app.qaRodapeTicket(ht), />Adiar a produção<\/button>[\s\S]*>Enviar para produção<\/button>/, 'as ações que não são colunas ficam');
    assert.match(app.qaHtmlComentarios(null, ht), /Comentar passa o cartão a TODO, para quem programa responder\./);
    assert.match(app.qaHtmlComentarios(null, app.qaLista.tickets.find((t) => t.id === 'KAN-7')), /Comentar devolve a TODO os subtickets que esperam em TESTING, e este cartão segue-os\./);
    assert.match(app.qaHtmlTopo(pd), /<span class="badge [^"]*">Mais tarde<\/span>/);
    const avisos = [];
    app.toast = (m) => avisos.push(String(m));
    await app.qaParaDepois('KAN-6');
    assert.ok(avisos.some((a) => /em Mais tarde: volta a TESTING quando o puderes testar\./.test(a)), avisos.join(' | '));
  });

  test('o qa.js não escreve à mão o nome de nenhuma coluna num texto que mostra (só as de recurso, QA_COLUNAS_OMISSAO)', () => {
    const semComentarios = QA_JS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const semRecurso = semComentarios.replace(/var QA_COLUNAS_OMISSAO = \[[\s\S]*?\];/, '');
    const literais = [...semRecurso.matchAll(/'(?:\\.|[^'\\\n])*'/g)].map((m) => m[0]);
    const nomes = /\b(Human Tests|A fazer|Auto Tests|Para depois|Staging|Adiado|Produção)\b/;
    assert.deepEqual(literais.filter((s) => nomes.test(s)), []);
  });

  test('a janela aberta repinta-se quando o nome de uma coluna muda, sem o item mudar', async () => {
    const pd = K('KAN-5', { status: 'para-depois', veioDe: 'human-tests' });
    await lista(RENOMEADAS.map((c) => Object.assign({}, c, { nome: c.id === 'human-tests' ? 'Human Tests' : c.nome })), [pd]);
    const antes = app.qaAssinatura(pd);
    await lista(RENOMEADAS, [pd]);
    assert.notEqual(app.qaAssinatura(pd), antes);
    // a janela guarda a assinatura ao abrir e compara-a a cada leitura da lista
    assert.match(QA_JS, /L\.qaAssinatura = qaAssinatura\(t\);/);
    assert.match(QA_JS, /qaAssinatura\(t\) !== T\.qaAssinatura\)\) qaRepintarTicket\(T, t\);/);
  });

  test('as recusas do servidor dizem as colunas pelo nome do kanban', async () => {
    const env = ambiente();
    const db = env.DB._db;
    for (const c of RENOMEADAS) db.prepare('UPDATE kanban_colunas SET nome = ? WHERE id = ?').run(c.nome, c.id);
    poeCartao(db, 730, 'a-fazer');
    poeCartao(db, 731, 'staging');
    const r1 = await posta(env, '/KAN-730/para-depois');
    assert.equal(r1.status, 409);
    assert.equal(r1.error, 'Só um ticket em TESTING passa a Mais tarde.');
    const r2 = await posta(env, '/KAN-731/voltar');
    assert.equal(r2.error, 'Este ticket já não está em Mais tarde.');
    const l = await chamar(env, MASTER, 'GET', '/api/equipa/qa').then(corpoDe);
    assert.equal(l.colunas.find((c) => c.id === 'human-tests').nome, 'TESTING', 'a pílula recebe o nome novo na leitura seguinte');
  });
});

/* ------------------------------- KAN-182 ------------------------------- */

describe('KAN-182: um cartão com subtarefas na pílula, como no quadro', () => {
  test('o servidor manda o progresso (os filhos todos, como o cartão do quadro) e as subtarefas, também as de Produção', async () => {
    const env = ambiente();
    const db = env.DB._db;
    poeCartao(db, 740, 'a-fazer', { tipo: 'epico', titulo: 'O épico' });
    poeCartao(db, 741, 'staging', { pai_id: 'k740', tipo: 'tarefa' });
    poeCartao(db, 742, 'concluido', { pai_id: 'k740', tipo: 'historia' });
    poeCartao(db, 743, 'human-tests', { pai_id: 'k740', tipo: 'erro' });
    poeCartao(db, 744, 'a-fazer', { pai_id: 'k740', tipo: 'tarefa', removed_at: 5 });
    poeCartao(db, 745, 'human-tests', { tipo: 'tarefa' });
    const l = await chamar(env, MASTER, 'GET', '/api/equipa/qa').then(corpoDe);
    const e = l.tickets.find((t) => t.cartao === 'KAN-740');
    assert.deepEqual(e.progresso, { total: 3, feitas: 2 }, 'o removido não conta; Staging e Produção são de fim');
    assert.deepEqual(e.subtarefas.map((s) => [s.cartao, s.tipo, s.status]), [['KAN-741', 'tarefa', 'staging'], ['KAN-742', 'historia', 'concluido'], ['KAN-743', 'erro', 'human-tests']]);
    const solto = l.tickets.find((t) => t.cartao === 'KAN-745');
    assert.equal(solto.progresso, undefined);
    assert.equal(solto.subtarefas, undefined);
  });

  test('na linha: o ícone do tipo do quadro e o «2/3» com a barra; na janela: «Neste épico 2/3» com a barra larga e os cartões', async () => {
    const epico = K('KAN-740', { tipo: 'epico', status: 'a-fazer', progresso: { total: 3, feitas: 2 }, subtarefas: [
      { cartao: 'KAN-741', titulo: 'Em staging', tipo: 'tarefa', status: 'staging' }, { cartao: 'KAN-742', titulo: 'Em produção', tipo: 'historia', status: 'concluido' },
      { cartao: 'KAN-743', titulo: 'Por testar', tipo: 'erro', status: 'human-tests' }] });
    await lista(RENOMEADAS, [epico, K('KAN-741', { status: 'staging' }), K('KAN-743', { tipo: 'erro' })]);
    const linha = app.qaHtmlLinha(epico);
    assert.match(linha, /<span class="small qa-tipo"><span class="qa-tipo-ic qa-t-epico"><svg [^>]*>[\s\S]*?<\/svg><\/span>Épico<\/span>/);
    assert.match(linha, /<span class="qa-prog"><progress class="qa-barra" max="3" value="2" aria-hidden="true"><\/progress><span class="num qa-prog-n" aria-hidden="true">2\/3<\/span><span class="qa-so-leitor">2 de 3 subtarefas feitas<\/span><\/span>/);
    const topo = app.qaHtmlTopo(epico);
    assert.match(topo, /<h3 class="qa-coms-tit" id="qa_subt_tit">Neste épico <span class="num qa-subt-n">2\/3<\/span><\/h3><progress class="qa-barra qa-barra-larga" max="3" value="2"/);
    assert.match(topo, /<button type="button" class="qa-sub" data-toca="camada" data-click="qaAbrirTicket\('KAN-741'\)">[\s\S]*?KAN-741[\s\S]*?STAGING<\/span><\/button>/, 'o que está na pílula abre-se');
    assert.match(topo, /<div class="qa-sub qa-sub-fora">[\s\S]*?KAN-742[\s\S]*?Produção<\/span><\/div>/, 'o de Produção fica para ler');
    assert.match(topo, /qa-t-erro[\s\S]*?KAN-743/);
    // numa tarefa com subtarefas, «Subtarefas»
    const tarefa = K('KAN-750', { tipo: 'tarefa', subtarefas: [{ cartao: 'KAN-751', titulo: 'x', tipo: 'subtarefa', status: 'a-fazer' }], progresso: { total: 1, feitas: 0 } });
    assert.match(app.qaHtmlSubtarefas(tarefa), /Subtarefas <span class="num qa-subt-n">0\/1<\/span>/);
    assert.equal(app.qaHtmlSubtarefas(K('KAN-760')), '', 'sem subtarefas, nada');
    assert.equal(app.qaHtmlProgresso(K('KAN-760')), '');
  });

  test('os ícones dos tipos são os do quadro', () => {
    const tipos = vm.runInContext('QA_ICONES_DOS_TIPOS', app.__ctx);
    for (const [tipo, nome] of [['epico', 'kbEpico'], ['historia', 'kbHistoria'], ['tarefa', 'kbTarefa'], ['subtarefa', 'kbSubtarefa'], ['erro', 'kbErro']]) {
      const m = new RegExp('ICONES\\.' + nome + " = '([^']*)';").exec(KANBAN_JS);
      assert.ok(m, nome);
      assert.equal(tipos[tipo], m[1], tipo);
    }
  });
});
