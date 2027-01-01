// «Aceitar e pedir mais»: um cartão em Human Tests que está bem, mas deu uma
// ideia nova, aceita-se para Staging e abre-se logo o formulário de um cartão
// novo ligado a ele. No servidor, o novo nasce em A fazer com a ligação
// «relaciona» e as etiquetas do aceite menos a qa, ligado ao pai quando o
// aceite é um subticket, e o histórico do aceite mostra o aceite e não uma
// volta. Na pílula e no quadro, o aceite fica mesmo que se feche o formulário
// sem escrever, e um aceite que falha não abre formulário nenhum.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import { ambiente, conta, pedir, resp } from './lib/api.js';
import { chamar, corpoDe, MASTER } from './lib/equipa.js';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { caixa } from './lib/kanban-caixa.js';
import { numeroDoSubticket } from '../worker/src/lib/kanban.js';

const app = carregarTudo();
afterEach(() => repor(app));
afterEach(() => {
  vm.runInContext('qaLista={tickets:null,falhou:false,aPedir:null,colunas:null};qaAbertos=null;qaCamadaLista=null;qaCamadaTicket=null;qaOcupado={};qaMais=null;' +
    'qaDobrasAqui={};qaGesto=null;localStorage.clear();modalStack.length=0;CW.ambiente="producao";CW.user=null;', app.__ctx);
});

const COLUNAS = [
  { id: 'a-fazer', nome: 'A fazer', fim: false }, { id: 'human-tests', nome: 'Human Tests', fim: false },
  { id: 'staging', nome: 'Staging', fim: true }, { id: 'adiado', nome: 'Adiado', fim: true }, { id: 'para-depois', nome: 'Para depois', fim: false },
];

/* Um cartão na base, à mão, com etiquetas.
   Recebe: db — a base SQLite; numero; coluna; etiquetas; extra — colunas a mais.
   Devolve: nada. */
function poeCartao(db, numero, coluna, etiquetas = [], extra = {}) {
  const l = Object.assign({ id: 'k' + numero, numero, titulo: 'Cartão ' + numero, coluna_id: coluna, posicao: numero, relator_id: 'claude', created_at: 1, updated_at: 1 }, extra);
  const cols = Object.keys(l);
  db.prepare('INSERT INTO kanban_cartoes (' + cols.join(', ') + ') VALUES (' + cols.map(() => '?').join(', ') + ')').run(...cols.map((c) => l[c]));
  etiquetas.forEach((e) => db.prepare('INSERT INTO kanban_etiquetas (cartao_id, etiqueta) VALUES (?, ?)').run(l.id, e));
}
const numeroDe = (chave) => Number(chave.slice(4));
const cartaoDe = (db, chave) => db.prepare('SELECT * FROM kanban_cartoes WHERE numero = ?').get(numeroDe(chave));
const etiquetasDe = (db, id) => db.prepare('SELECT etiqueta FROM kanban_etiquetas WHERE cartao_id = ? ORDER BY etiqueta').all(id).map((r) => r.etiqueta);
const ligacoesDe = (db, id) => db.prepare('SELECT de_id, para_id, tipo FROM kanban_ligacoes WHERE de_id = ? OR para_id = ?').all(id, id).map((r) => ({ ...r }));
const historicoDe = (db, id) => db.prepare('SELECT campo, antes, depois, autor_id FROM kanban_historico WHERE cartao_id = ? ORDER BY id').all(id).map((r) => ({ ...r }));
const quantos = (db) => db.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').get().n;
/* Um POST da pílula do back office. Recebe: env; caminho; corpo. Devolve: promessa de {status, …}. */
const posta = (env, caminho, corpo) => chamar(env, MASTER, 'POST', '/api/equipa/qa' + caminho, corpo).then(corpoDe);

describe('KAN-493: o cartão novo no servidor', () => {
  test('aceita-se e pede-se mais: o novo em A fazer, ligado, com as etiquetas menos a qa; o aceite fica em Staging e o histórico mostra o aceite', async () => {
    const env = ambiente(), db = env.DB._db;
    poeCartao(db, 500, 'human-tests', ['qa', 'kanban', 'ui']);
    poeCartao(db, 501, 'a-fazer');
    assert.equal((await posta(env, '/KAN-500/mover', { coluna: 'staging' })).status, 200);
    const r = await posta(env, '/KAN-500/pedir-mais', { titulo: '  Guardar   também o filtro ', descricao: ' No telemóvel. ' });
    assert.equal(r.status, 201);
    assert.deepEqual([r.cartao, r.ligado], ['KAN-502', 'KAN-500']);
    const n = cartaoDe(db, 'KAN-502');
    assert.deepEqual([n.titulo, n.descricao, n.coluna_id, n.tipo, n.relator_id, n.pai_id, n.origem_tipo], ['Guardar também o filtro', 'No telemóvel.', 'a-fazer', 'tarefa', 'm1', null, null]);
    assert.ok(n.posicao < 501, 'no topo de A fazer');
    assert.deepEqual(etiquetasDe(db, n.id), ['kanban', 'ui'], 'as mesmas, menos a qa');
    assert.deepEqual(etiquetasDe(db, 'k500'), ['kanban', 'qa', 'ui'], 'as do aceite ficam como estavam');
    assert.deepEqual(ligacoesDe(db, 'k500'), [{ de_id: n.id, para_id: 'k500', tipo: 'relaciona' }]);
    assert.equal(db.prepare("SELECT coluna_id FROM kanban_cartoes WHERE id = 'k500'").get().coluna_id, 'staging', 'pedir mais não o devolve');
    assert.deepEqual(historicoDe(db, 'k500'), [
      { campo: 'coluna', antes: 'human-tests', depois: 'staging', autor_id: 'm1' },
      { campo: 'ligacao', antes: null, depois: 'relaciona KAN-502', autor_id: 'm1' },
    ], 'o aceite e a ligação, sem uma volta a A fazer');
    assert.deepEqual(historicoDe(db, n.id).map((h) => [h.campo, h.depois]), [['criado', 'a-fazer'], ['ligacao', 'relaciona KAN-500']]);
    const a = db.prepare("SELECT quem, papel, acao, alvo, detalhe FROM audit_log WHERE acao = 'kanban.criar'").get();
    assert.deepEqual({ ...a }, { quem: 'm1', papel: 'master', acao: 'kanban.criar', alvo: 'KAN-502', detalhe: 'a pedir mais, a partir do KAN-500' }, 'o rasto não leva o que se escreveu');
  });

  test('num subticket, o novo liga-se ao pai; o subticket não ganha ligação', async () => {
    const env = ambiente(), db = env.DB._db;
    poeCartao(db, 600, 'human-tests', ['qa', 'irs']);
    poeCartao(db, numeroDoSubticket(600, 1), 'staging', ['qa', 'irs'], { id: 's1', sub: 1, pai_id: 'k600', tipo: 'subtarefa' });
    poeCartao(db, numeroDoSubticket(600, 2), 'human-tests', [], { id: 's2', sub: 2, pai_id: 'k600', tipo: 'subtarefa' });
    const r = await posta(env, '/KAN-600-1/pedir-mais', { titulo: 'Mais uma' });
    assert.deepEqual([r.status, r.cartao, r.ligado], [201, 'KAN-601', 'KAN-600']);
    const n = cartaoDe(db, 'KAN-601');
    assert.deepEqual(ligacoesDe(db, n.id), [{ de_id: n.id, para_id: 'k600', tipo: 'relaciona' }]);
    assert.deepEqual(ligacoesDe(db, 's1'), []);
    assert.deepEqual([n.pai_id, n.sub, n.descricao], [null, null, ''], 'é um cartão à parte, não mais um subticket');
    assert.deepEqual(etiquetasDe(db, n.id), ['irs']);
    assert.equal(db.prepare("SELECT coluna_id FROM kanban_cartoes WHERE id = 'k600'").get().coluna_id, 'human-tests', 'o pai fica onde os subtickets o põem');
  });

  test('a partir de um ticket de QA, pelo id e pela chave, numa conta da app; sem sessão e em produção, não', async () => {
    const env = ambiente(), db = env.DB._db;
    const quem = await conta(env, 'Rita');
    const t = await resp(pedir(env, quem, '/api/qa', 'POST', { body: 'O aviso não aparece.', context: {} }));
    const r = await resp(pedir(env, quem, '/api/qa/' + t.id + '/pedir-mais', 'POST', { titulo: 'E no calendário' }));
    assert.equal(r.status, 201);
    assert.equal(cartaoDe(db, r.cartao).origem_id, null, 'o novo não é outro ticket de QA');
    assert.deepEqual(etiquetasDe(db, cartaoDe(db, r.cartao).id), []);
    const r2 = await resp(pedir(env, quem, '/api/qa/' + r.ligado + '/pedir-mais', 'POST', { titulo: 'E no resumo' }));
    assert.deepEqual([r2.status, r2.ligado], [201, r.ligado]);
    assert.equal((await resp(pedir(env, null, '/api/qa/' + t.id + '/pedir-mais', 'POST', { titulo: 'x' }))).status, 401);
    const antes = quantos(db);
    env.ENV_NAME = undefined;
    assert.equal((await resp(pedir(env, quem, '/api/qa/' + t.id + '/pedir-mais', 'POST', { titulo: 'x' }))).status, 404);
    assert.equal(quantos(db), antes);
  });

  test('o que se recusa não cria nada: sem título, comprido de mais, um cartão que não há, e o de um pedido pela pílula', async () => {
    const env = ambiente(), db = env.DB._db;
    poeCartao(db, 700, 'staging');
    poeCartao(db, 701, 'staging', ['suporte'], { origem_tipo: 'pedido', origem_id: 'p1' });
    poeCartao(db, 702, 'staging', [], { removed_at: 5 });
    const antes = quantos(db), contador = db.prepare('SELECT ultimo FROM kanban_contador').get().ultimo;
    for (const [caminho, corpo, estado, frase] of [
      ['/KAN-700', { titulo: '   ' }, 400, /Escreve o título/], ['/KAN-700', { titulo: 'x'.repeat(201) }, 400, /200 caracteres/], ['/KAN-700', [], 400, /objeto JSON/],
      ['/KAN-700', { titulo: 'x', descricao: 7 }, 400, /texto/], ['/KAN-701', { titulo: 'x' }, 404, /./], ['/KAN-702', { titulo: 'x' }, 404, /./], ['/KAN-999', { titulo: 'x' }, 404, /./],
    ]) {
      const r = await posta(env, caminho + '/pedir-mais', corpo);
      assert.equal(r.status, estado, caminho + ' ' + JSON.stringify(corpo).slice(0, 40));
      assert.match(r.error, frase);
    }
    assert.equal(quantos(db), antes);
    assert.equal(db.prepare('SELECT ultimo FROM kanban_contador').get().ultimo, contador, 'nem gasta um número');
    // no quadro, quem é da equipa pede mais a partir do cartão de um pedido
    const r = await chamar(env, MASTER, 'POST', '/api/equipa/kanban/cartoes/KAN-701/pedir-mais', { titulo: 'Explicar melhor' }).then(corpoDe);
    assert.deepEqual([r.status, r.ligado], [201, 'KAN-701']);
    assert.deepEqual(etiquetasDe(db, cartaoDe(db, r.cartao).id), ['suporte']);
  });

  test('se a ligação falhar, o cartão também não nasce', async () => {
    const env = ambiente(), db = env.DB._db;
    poeCartao(db, 800, 'staging');
    db.exec("CREATE TRIGGER parte BEFORE INSERT ON kanban_ligacoes BEGIN SELECT RAISE(ABORT, 'falhou'); END");
    const antes = quantos(db);
    await posta(env, '/KAN-800/pedir-mais', { titulo: 'x' }).catch(() => null);
    assert.equal(quantos(db), antes);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE acao = 'kanban.criar'").get().n, 0);
  });
});

/* A pílula com três cartões em Human Tests e uma API falsa.
   Recebe: respostas — {'POST /caminho': valor ou Error}.
   Devolve: promessa de {pedidos, avisos, abertas}. */
async function pilula(respostas = {}) {
  const pedidos = [], avisos = [];
  const K = (id, o = {}) => Object.assign({ id, cartao: id, ticket: false, tipo: 'erro', titulo: 'Título ' + id, body: '', prioridade: 3, status: 'human-tests',
    resolution: null, resolved_at: 10, created_at: 1, updated_at: 1, imagem: false, anexos: 0, autor: { id: 'm1', nome: 'Mestre', email: '', discord: null } }, o);
  const tickets = [K('KAN-11', { resolved_at: 40 }), K('KAN-12', { resolved_at: 30 }), K('KAN-13-1', { resolved_at: 20, sub: 1, pai: { cartao: 'KAN-13', titulo: 'O pai' } })];
  app.api = (m, p, d) => {
    pedidos.push([m, p, d]);
    if (m === 'GET') return Promise.resolve(/comentarios$/.test(p) ? { comentarios: [] } : { colunas: COLUNAS, tickets });
    const r = respostas[m + ' ' + p];
    return r instanceof Error ? Promise.reject(r) : Promise.resolve(r || { ok: true });
  };
  app.toast = (m) => avisos.push(m);
  app.CW.ambiente = 'percurso';
  app.CW.user = { id: 'u1', name: 'Maria Costa', email: 'maria@rendorium.test' };
  const abertas = janelasFalsas(app, 'render', 'save');
  await app.qaCarregar();
  return { pedidos, avisos, abertas, posts: () => pedidos.filter((p) => p[0] === 'POST').map((p) => JSON.parse(JSON.stringify(p))) };
}

describe('KAN-493: «Aceitar e pedir mais» na pílula', () => {
  test('o botão está em Human Tests, antes do «Enviar para produção», que continua o primário; nas outras colunas não', async () => {
    await pilula();
    const pe = app.qaRodapeTicket(app.qaLista.tickets[0]);
    assert.match(pe, /<button type="button" class="btn" data-toca="dados" data-click="qaPedirMais\('KAN-11'\)">Aceitar e pedir mais<\/button><button type="button" class="btn primary"[^>]*>Enviar para produção<\/button><\/div>$/);
    for (const status of ['a-fazer', 'staging', 'adiado', 'para-depois']) {
      assert.doesNotMatch(app.qaRodapeTicket(Object.assign({}, app.qaLista.tickets[0], { status })), /qaPedirMais/, status);
    }
  });

  test('aceita pelo mesmo caminho do «Enviar para produção» e só depois abre o formulário; fechá-lo sem escrever não pede mais nada', async () => {
    const { avisos, abertas, posts } = await pilula();
    app.qaAbrirTicket('KAN-11');
    const ida = app.qaPedirMais('KAN-11');
    assert.equal(abertas.length, 1, 'enquanto o servidor não aceita, não há formulário');
    assert.equal(await ida, true);
    assert.deepEqual(posts(), [['POST', '/api/qa/KAN-11/mover', { coluna: 'staging' }]]);
    assert.deepEqual(avisos, ['Cartão KAN-11 em Staging: vai no próximo promove.']);
    assert.equal(abertas.length, 2);
    const F = abertas[1];
    assert.equal(app.modalStack[app.modalStack.length - 1], F, 'o formulário fica à frente');
    assert.equal(abertas[0].qaId, 'KAN-12', 'por baixo, a janela já passou ao seguinte');
    app.closeModal();
    F.aoFechar('x');
    assert.equal(app.qaMais, null);
    assert.equal(await app.qaEnviarMais(), false);
    assert.equal(posts().length, 1, 'o aceite ficou, e mais nada se pediu');
    assert.equal(app.qaLista.tickets.find((t) => t.id === 'KAN-12').status, 'human-tests');
  });

  test('a frase diz que já está aceite, onde nasce o novo e a quem se liga: num subticket, ao pai', async () => {
    await pilula();
    const so = app.qaHtmlMais({ chave: 'KAN-11', liga: 'KAN-11' });
    assert.match(so, /O KAN-11 já está aceite\. O cartão novo nasce em A fazer, ligado a ele, com as mesmas etiquetas\./);
    assert.match(so, /Título <span class="req">\*<\/span><input type="text" id="qa_mais_titulo"/);
    let m = null;
    app.qaFormMais = (x) => { m = x; };
    await app.qaPedirMais('KAN-13-1');
    assert.deepEqual([m.id, m.chave, m.liga], ['KAN-13-1', 'KAN-13-1', 'KAN-13']);
    assert.match(app.qaHtmlMais(m), /O KAN-13-1 já está aceite\.[^<]*ligado ao KAN-13,/);
  });

  test('um aceite que falha não abre formulário, e o cartão volta a Human Tests', async () => {
    const { avisos, abertas } = await pilula({ 'POST /api/qa/KAN-11/mover': new Error('Sem ligação ao servidor.') });
    assert.equal(await app.qaPedirMais('KAN-11'), false);
    assert.equal(abertas.length, 0);
    assert.equal(app.qaLista.tickets[0].status, 'human-tests');
    assert.deepEqual(avisos, ['Sem ligação ao servidor.']);
  });

  test('«Adicionar cartão»: sem título diz ao lado do campo; com ele cria, fecha e diz as chaves; falhando, a janela fica com o que se escreveu', async () => {
    const caminho = 'POST /api/qa/KAN-11/pedir-mais', respostas = { [caminho]: new Error('Sem ligação ao servidor.') };
    const { avisos, posts } = await pilula(respostas);
    await app.qaPedirMais('KAN-11');
    avisos.length = 0;
    const faltas = [], titulo = app.document.getElementById('qa_mais_titulo');
    titulo.value = '  ';
    app.document.getElementById('qa_mais_desc').value = ' No telemóvel. ';
    app.falhaCampo = (id, frase) => faltas.push([id, frase]);
    assert.equal(await app.qaEnviarMais(), false);
    assert.deepEqual(faltas, [['qa_mais_titulo', 'Escreve o título.']]);
    assert.equal(posts().length, 1, 'não chega ao servidor');
    titulo.value = ' Guardar também o filtro ';
    const F = app.modalStack[app.modalStack.length - 1];
    assert.equal(await app.qaEnviarMais(), false);
    assert.ok(app.modalStack.includes(F), 'a janela fica');
    respostas[caminho] = { ok: true, cartao: 'KAN-90', ligado: 'KAN-11' };
    const ida = app.qaEnviarMais();
    assert.equal(await app.qaEnviarMais(), false, 'dois toques não criam dois');
    assert.equal(await ida, true);
    assert.deepEqual(posts().slice(1), Array(2).fill(['POST', '/api/qa/KAN-11/pedir-mais', { titulo: 'Guardar também o filtro', descricao: 'No telemóvel.' }]));
    assert.ok(!app.modalStack.includes(F), 'fechou');
    assert.equal(avisos[avisos.length - 1], 'Cartão KAN-90 adicionado, ligado ao KAN-11.');
  });
});

describe('KAN-493: «Aceitar e pedir mais» no quadro, num cartão de um pedido', () => {
  /* O guião do quadro com um cartão de um pedido em Human Tests e a janela à escuta.
     Recebe: aceita — false quando o servidor recusa o aceite.
     Devolve: {ctx, janelas, enviados, avisos, campos}. */
  const quadro = (aceita) => {
    const ctx = caixa(), janelas = [], enviados = [], avisos = [], erros = [], campos = { 'kbF-titulo': '', 'kbF-descricao': '' };
    ctx.kbEstado = { colunas: COLUNAS, cartoes: [{ chave: 'KAN-80', coluna_id: 'human-tests', tipo: 'tarefa', titulo: 'T', prioridade: 3, etiquetas: [] }], etiquetas: [], pessoas: [], eu: { id: 'eu1', nome: 'Eu' } };
    ctx.kbMover = (k, col, i, r0, depois) => { enviados.push(['mover', k, col]); if (aceita) depois(); };
    ctx.kbAvisarComAnular = (t) => avisos.push(t);
    ctx.avisar = (t) => avisos.push(t);
    ctx.kbReler = () => {}; ctx.kbRecarregar = () => {};
    ctx.kbJanela = (titulo, corpo, o) => janelas.push({ titulo, corpo, o });
    ctx.el = (id) => (id in campos ? { value: campos[id] } : null);
    ctx.valorDe = (id) => String(campos[id] || '').trim();
    ctx.marcarErro = (id, frase) => { if (frase) erros.push([id, frase]); };
    ctx.enviar = (rota, corpo) => { enviados.push([rota, JSON.parse(JSON.stringify(corpo))]); return Promise.resolve({ cartao: 'KAN-81', ligado: 'KAN-80' }); };
    return { ctx, janelas, enviados, avisos, erros, campos };
  };

  test('aceita para Staging, abre o formulário com o aceite confirmado, e o novo vai pela rota do quadro', async () => {
    const q = quadro(true);
    q.ctx.ACOES.kbPedirMais({ arg: 'KAN-80' });
    assert.deepEqual(q.enviados, [['mover', 'KAN-80', 'staging']]);
    assert.equal(q.janelas.length, 1);
    const o = q.janelas[0].o;
    assert.match(o.texto, /^O KAN-80 já está aceite\. O cartão novo nasce em A fazer, ligado a ele/);
    assert.equal(o.aoConfirmar(), false, 'sem título não se envia');
    assert.deepEqual(q.erros, [['kbF-titulo', 'Escreve um título.']]);
    q.campos['kbF-titulo'] = ' Explicar melhor ';
    await o.aoConfirmar();
    assert.deepEqual(q.enviados[1], ['/api/equipa/kanban/cartoes/KAN-80/pedir-mais', { titulo: 'Explicar melhor', descricao: '' }]);
    assert.equal(q.avisos[q.avisos.length - 1], 'Cartão KAN-81 adicionado, ligado ao KAN-80.');
  });

  test('um aceite recusado não abre o formulário', () => {
    const q = quadro(false);
    q.ctx.ACOES.kbPedirMais({ arg: 'KAN-80' });
    assert.equal(q.janelas.length, 0);
  });
});
