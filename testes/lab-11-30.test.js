// Os modelos de dados do Lab como o Martinho os pediu no ticket de QA do KAN-179:
// procurar os modelos pelo nome (sem olhar a acentos nem a maiúsculas, com a
// ordem escolhida, sem arrasto com a pesquisa escrita e com o vazio próprio);
// o modelo atual (o último usado ou gravado nesta conta, lembrado no aparelho
// por conta), que se vê na lista pela borda e pelo visto e que o rodapé
// oferece atualizar com os dados de agora da conta (a pergunta, o pedido, o
// modelo no mesmo lugar); remover o atual esquece-o; e a lista sem os selos
// da origem. Do lado do servidor, a rota POST /api/modelos/:id/atualizar
// contra o SQL a sério: grava os dados da conta no mesmo modelo (o id, o
// nome, a ordem), um cenário de base passa a gravado e volta a nascer na
// lista, o R2 acima do teto, as portas (produção, back office, outra pessoa,
// o travão, o teto) e o momento da atualização que a lista mostra.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, pedir, resp, casa, registo, dadoGlobal } from './lib/api.js';
import { rotasModelosDaEquipa, modeloParaFora } from '../worker/src/rotas/modelos.js';

/* ================================ o cliente ================================ */

const app = carregarTudo();
// o modelos.js entra aqui enquanto o arnês não o carrega com a nuvem
if (typeof app.mdlAbrir !== 'function') {
  vm.runInContext(readFileSync(new URL('../web/cloud/modelos.js', import.meta.url), 'utf8'), app.__ctx);
}
afterEach(() => repor(app));
afterEach(() => zerar());

/* Devolve o modelos.js e a sessão ao estado de quando carregaram.
   Devolve: nada. */
function zerar() {
  vm.runInContext('mdlLista={modelos:null,falhou:false,aPedir:null};mdlCamada=null;mdlOrdemAqui="";mdlAtualAqui={};mdlBusca="";mdlArr=null;mdlOcupado=false;' +
    'localStorage.clear();modalStack.length=0;seloAplicado="";CW.ambiente="producao";CW.user=null;', app.__ctx);
}

/* Uma sessão no dev, numa conta de teste.
   Recebe: id (opcional) — o da conta.
   Devolve: nada. */
function noDev(id = 'U1') {
  app.CW.ambiente = 'dev';
  app.CW.user = { id, name: 'Maria Costa', email: id.toLowerCase() + '@teste.rendorium.com' };
}

/* Uma API simulada que guarda os pedidos e responde pelo mapa dado.
   Recebe: respostas — {'MÉTODO caminho': valor, Error ou função(dados)}.
   Devolve: a lista dos pedidos ([método, caminho, dados]). */
function apiFalsa(respostas = {}) {
  const pedidos = [];
  app.api = (m, p, d) => {
    pedidos.push([m, p, d === undefined ? undefined : JSON.parse(JSON.stringify(d))]);
    const chave = m + ' ' + p.replace(/\?.*$/, '');
    const r = chave in respostas ? respostas[chave] : (m === 'GET' ? { modelos: [] } : { ok: true });
    if (r instanceof Error) return Promise.reject(r);
    return Promise.resolve(typeof r === 'function' ? r(d) : r);
  };
  return pedidos;
}

// os modelos de uma pessoa, como o GET /api/modelos os dá
const MODELOS = [
  { id: 'm1', tipo: 'cenario', cenario: 'teste-lab', nome: null, ordem: 0, origem: 'base', ticket: null, criadoEm: 100, resumo: null },
  { id: 'm2', tipo: 'dados', cenario: null, nome: 'Árvore <b>', ordem: 1, origem: 'pessoa', ticket: null, criadoEm: 300, resumo: { imoveis: 2, contratos: 1, pessoas: 0, movimentos: 5, planeados: 0 } },
  { id: 'm3', tipo: 'cenario', cenario: 'teste-lab', nome: 'IRS com prejuízo', ordem: 2, origem: 'ticket', ticket: 'KAN-127', criadoEm: 200, resumo: null },
  { id: 'm4', tipo: 'dados', cenario: null, nome: 'irs anual', ordem: 3, origem: 'pessoa', ticket: null, criadoEm: 400, resumo: { imoveis: 1 } },
];

// o cenário de base que a lista conhece (o resto não interessa aqui)
const CENARIO = { id: 'teste-lab', nome: 'Teste do Lab', descricao: 'Um imóvel e um contrato.', construir: () => ({}) };

/* Põe os modelos na lista e a janela aberta, com a API simulada.
   Recebe: respostas (opcional) — as da apiFalsa.
   Devolve: {abertas, pedidos, L} — L é a camada da janela dos modelos. */
async function abrir(respostas) {
  const abertas = janelasFalsas(app, 'render', 'save', 'toast');
  const pedidos = apiFalsa(Object.assign({ 'GET /api/modelos': () => ({ modelos: JSON.parse(JSON.stringify(MODELOS)) }) }, respostas || {}));
  app.mdlCenarios = () => [CENARIO];
  app.pushNow = () => Promise.resolve();
  app.mdlPorEnviar = () => 0;
  app.mdlAbrir();
  await app.mdlCarregar();
  return { abertas, pedidos, L: abertas[0] };
}

/* Os ids das linhas, pela ordem, de um HTML da lista.
   Recebe: h — o HTML.
   Devolve: a lista dos ids. */
const idsDe = (h) => [...h.matchAll(/<li class="mdl-linha[^"]*" data-id="([^"]+)"/g)].map((m) => m[1]);

/* Os campos da janela de cima que o código procura pelo id (o erro, o botão).
   Recebe: ids — os ids a simular.
   Devolve: {id: elemento} — os elementos falsos. */
function campos(...ids) {
  const els = {};
  ids.forEach((id) => { els[id] = { textContent: '', disabled: false, value: '' }; });
  const getById = app.document.getElementById;
  app.document.getElementById = (id) => (id in els ? els[id] : getById(id));
  return els;
}

describe('procurar os modelos pelo nome', () => {
  test('o campo fica por cima da lista, com o placeholder da casa e o input a filtrar', async () => {
    noDev();
    await abrir();
    const h = app.mdlHtmlJanela();
    assert.match(h, /<label class="mdl-busca"><span class="mdl-lupa" aria-hidden="true"><\/span><input type="search" class="mdl-busca-campo" value="" placeholder="Pesquisar…" aria-label="Procurar modelos pelo nome"[^>]*data-input="mdlProcurar\(this\)">/);
    assert.ok(h.indexOf('mdl-busca') < h.indexOf('id="mdlLista"'), 'por cima da lista');
    assert.match(h, /class="mdl-limpar"[^>]*hidden>/, 'sem texto, sem o «Limpar»');
    assert.doesNotMatch(h, /\sstyle=|\son[a-z]+=/);
  });

  test('sem acentos nem maiúsculas, todas as palavras, e combina com a ordem', async () => {
    noDev();
    await abrir();
    app.mdlProcurar('ARVORE');
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m2']);
    app.mdlProcurar('teste  LAB');
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m1'], 'o nome do cenário de base também conta');
    app.mdlProcurar('irs');
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m3', 'm4'], 'pela ordem personalizada');
    app.mdlOrdenar('nome');
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m4', 'm3'], 'pelo nome: «irs anual» antes de «IRS com prejuízo»');
    app.mdlOrdenar('criacao');
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m4', 'm3'], 'pela criação, os mais recentes primeiro');
    app.mdlProcurar('prejuizo irs');
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m3'], 'as palavras em qualquer ordem, sem acentos');
    app.mdlProcurar({ value: 'ARVORE' });
    assert.equal(app.mdlBusca, 'ARVORE', 'o campo passado pela ação: lê-se o value dele');
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m2']);
  });

  test('sem nada que sirva, o vazio próprio; limpar volta à lista inteira', async () => {
    noDev();
    const { L } = await abrir();
    app.mdlProcurar('zzz');
    assert.match(app.mdlHtmlLista(), /<p class="hint">Nenhum modelo com esse nome\.<\/p>/);
    assert.match(L.el.querySelector('#mdlLista').innerHTML, /Nenhum modelo com esse nome/, 'a lista da janela repintou-se');
    app.mdlLimparBusca();
    assert.equal(app.mdlBusca, '');
    assert.equal(idsDe(app.mdlHtmlLista()).length, 4);
  });

  test('com a pesquisa escrita não se oferece o arrasto, mesmo na ordem personalizada', async () => {
    noDev();
    await abrir();
    assert.match(app.mdlHtmlLista(), /mdl-pega/);
    app.mdlProcurar('irs');
    const h = app.mdlHtmlLista();
    assert.doesNotMatch(h, /mdl-pega|Arrasta pela pega|mdl-lista arrasta/);
    app.mdlProcurar('   ');
    assert.match(app.mdlHtmlLista(), /mdl-pega/, 'só espaços é como vazio');
  });

  test('escrever na pesquisa não conta como alteração por guardar, e abrir a janela começa sem pesquisa', async () => {
    noDev();
    const { L } = await abrir();
    L.snap = 'antes';
    app.mdlProcurar('irs');
    assert.equal(L.snap, app.modalSnap(L.el), 'o retrato acompanha a pesquisa');
    app.mdlAbrir();
    assert.equal(app.mdlBusca, '');
  });
});

describe('o modelo atual e «Atualizar»', () => {
  test('usar um modelo lembra-o nesta conta: a linha leva a borda e o visto, e o rodapé o «Atualizar»', async () => {
    noDev();
    const { L } = await abrir({ 'POST /api/modelos/m2/usar': { ok: true, resumo: {} } });
    app.pullNow = () => { vm.runInContext('seloAplicado = "novo";', app.__ctx); return Promise.resolve(); };
    assert.doesNotMatch(app.mdlHtmlRodape(), /Atualizar/, 'sem atual, sem «Atualizar»');
    assert.match(app.mdlHtmlRodape(), /class="btn primary"[^>]*data-click="mdlGuardarNovo\(\)"/);
    await app.mdlConfirmarUsar('m2');
    assert.deepEqual(JSON.parse(app.localStorage.getItem('gi_mdl_atual')), { U1: 'm2' });
    assert.equal(app.mdlAtualId(), 'm2');
    const h = app.mdlHtmlLista();
    assert.match(h, /<li class="mdl-linha mdl-toca mdl-atual" data-id="m2">/);
    assert.match(h, /aria-label="Usar o modelo Árvore &lt;b&gt; \(o atual\)"/);
    assert.match(h, /<b class="mdl-nome">Árvore &lt;b&gt;<\/b><span class="mdl-visto" aria-hidden="true"><svg/);
    assert.equal((h.match(/mdl-atual/g) || []).length, 1, 'só uma linha é a atual');
    const pe = app.mdlHtmlRodape();
    assert.match(pe, /<button type="button" class="btn primary mdl-atualizar"[^>]*aria-label="Atualizar o modelo Árvore &lt;b&gt; com os dados desta conta" data-click="mdlAtualizar\('m2'\)">/);
    assert.match(pe, /<span class="mdl-atualizar-txt">Atualizar «Árvore &lt;b&gt;»<\/span>/);
    assert.match(pe, /<button type="button" class="btn" data-toca="camada" data-click="mdlGuardarNovo\(\)">/, 'o «Guardar como modelo novo» deixa de ser o primário');
    assert.doesNotMatch(pe, /\sid=|\sstyle=/);
    // a janela reaberta mostra-o, e o rodapé da janela aberta também acompanha
    app.mdlAbrir();
    await app.mdlCarregar();
    const L2 = app.modalStack[app.modalStack.length - 1];
    assert.match(L2.f, /Atualizar «Árvore/);
    assert.ok(L, 'a primeira janela existia');
  });

  test('gravar um modelo novo fá-lo o atual; outra conta no mesmo aparelho não o vê', async () => {
    noDev();
    const novo = { id: 'm9', tipo: 'dados', nome: 'Novo', ordem: 4, origem: 'pessoa', criadoEm: 500, resumo: {} };
    const { L } = await abrir({ 'POST /api/modelos': { modelo: novo } });
    const el = campos('mdl_nome', 'mdl_nome_e', 'mdl_nome_ok');
    el.mdl_nome.value = 'Novo';
    el.mdl_nome.focus = () => {};
    await app.mdlGravar();
    assert.equal(app.mdlAtualId(), 'm9');
    assert.match(L.foot.innerHTML, /Atualizar «Novo»/, 'o rodapé da janela aberta repintou-se');
    noDev('U2');
    assert.equal(app.mdlAtualId(), '');
    assert.doesNotMatch(app.mdlHtmlRodape(), /Atualizar/);
    noDev('U1');
    assert.equal(app.mdlAtualId(), 'm9');
  });

  test('um atual que já não vem na lista não dá «Atualizar» e esquece-se', async () => {
    noDev();
    app.localStorage.setItem('gi_mdl_atual', JSON.stringify({ U1: 'sumiu', U2: 'm1' }));
    await abrir();
    assert.equal(app.mdlAtualId(), '');
    assert.deepEqual(JSON.parse(app.localStorage.getItem('gi_mdl_atual')), { U2: 'm1' });
    assert.doesNotMatch(app.mdlHtmlRodape(), /Atualizar/);
  });

  test('no back office e nas páginas não há atual nem «Atualizar» (não há conta)', async () => {
    noDev();
    app.localStorage.setItem('gi_mdl_atual', JSON.stringify({ U1: 'm2' }));
    for (const g of ['QA_EQUIPA', 'QA_PAGINAS']) {
      vm.runInContext('globalThis.' + g + ' = {};', app.__ctx);
      try {
        await abrir();
        assert.equal(app.mdlAtualId(), '');
        assert.doesNotMatch(app.mdlHtmlRodape(), /Atualizar|Guardar/);
        assert.doesNotMatch(app.mdlHtmlLista(), /mdl-atual|mdl-visto/);
      } finally { vm.runInContext('delete globalThis.' + g + ';', app.__ctx); }
    }
  });

  test('«Atualizar» pergunta, envia o pendente, grava no mesmo modelo e diz que acabou', async () => {
    noDev();
    const depois = Object.assign({}, MODELOS[1], { atualizadoEm: Date.UTC(2026, 10, 30, 12), resumo: { imoveis: 1, contratos: 0, pessoas: 0, movimentos: 0, planeados: 0 } });
    const { abertas, pedidos } = await abrir({ 'POST /api/modelos/m2/atualizar': { modelo: depois } });
    app.mdlLembrarAtual('m2');
    const passos = [];
    app.pushNow = () => { passos.push('push'); return Promise.resolve(); };
    const toasts = [];
    app.toast = (t) => toasts.push(t);
    app.mdlAtualizar('m2');
    const j = abertas[abertas.length - 1];
    assert.equal(j.t, 'Atualizar o modelo?');
    assert.match(j.b, /<p>Atualizar o modelo «Árvore &lt;b&gt;» com os dados atuais desta conta\? O que o modelo tinha perde-se\.<\/p>/);
    assert.match(j.b, /As fotos e os anexos não vão\./);
    assert.match(j.f, /<button type="button" class="btn primary" id="mdl_atualizar_ok"[^>]*data-click="mdlConfirmarAtualizar\('m2'\)">Atualizar<\/button>/);
    assert.doesNotMatch(j.b + j.f, /Substituir/, '«Atualizar», não «Substituir»');
    campos('mdl_atualizar_e', 'mdl_atualizar_ok');
    await app.mdlConfirmarAtualizar('m2');
    assert.deepEqual(passos, ['push']);
    assert.deepEqual(pedidos.find((p) => /atualizar$/.test(p[1])), ['POST', '/api/modelos/m2/atualizar', { nome: 'Árvore <b>' }]);
    assert.deepEqual(idsDe(app.mdlHtmlLista()), ['m1', 'm2', 'm3', 'm4'], 'no mesmo lugar');
    assert.match(app.mdlHtmlLista(), /Atualizado a 30\/11\/2026: 1 imóvel\./);
    assert.equal(app.mdlAtualId(), 'm2');
    assert.deepEqual(toasts, ['Modelo «Árvore <b>» atualizado.']);
    assert.equal(pedidos.filter((p) => p[0] === 'GET').length, 1, 'um gravado não precisa de ler a lista de novo');
  });

  test('atualizar um cenário de base lê a lista de novo (o cenário volta a nascer)', async () => {
    noDev();
    const virou = { id: 'm1', tipo: 'dados', cenario: null, nome: 'Teste do Lab', ordem: 0, origem: 'pessoa', ticket: null, criadoEm: 100, atualizadoEm: 900, resumo: {} };
    const { abertas, pedidos } = await abrir({ 'POST /api/modelos/m1/atualizar': { modelo: virou } });
    app.mdlLembrarAtual('m1');
    app.mdlAtualizar('m1');
    assert.match(abertas[abertas.length - 1].b, /O cenário de base «Teste do Lab» volta a aparecer na lista/);
    campos('mdl_atualizar_e', 'mdl_atualizar_ok');
    await app.mdlConfirmarAtualizar('m1');
    assert.deepEqual(pedidos.find((p) => /atualizar$/.test(p[1]))[2], { nome: 'Teste do Lab' }, 'manda o nome que se via');
    assert.equal(pedidos.filter((p) => p[0] === 'GET').length, 2);
  });

  test('uma recusa fica escrita na pergunta, com o botão de volta', async () => {
    noDev();
    const { pedidos } = await abrir({ 'POST /api/modelos/m2/atualizar': new Error('Atualizaste muitos modelos seguidos. Espera um pouco.') });
    app.mdlLembrarAtual('m2');
    const el = campos('mdl_atualizar_e', 'mdl_atualizar_ok');
    await app.mdlConfirmarAtualizar('m2');
    assert.equal(el.mdl_atualizar_e.textContent, 'Atualizaste muitos modelos seguidos. Espera um pouco.');
    assert.equal(el.mdl_atualizar_ok.disabled, false);
    assert.equal(el.mdl_atualizar_ok.textContent, 'Atualizar');
    // com alterações por enviar que não sobem, nem pede
    app.mdlPorEnviar = () => 1;
    await app.mdlConfirmarAtualizar('m2');
    assert.equal(pedidos.filter((p) => /atualizar$/.test(p[1])).length, 1);
    assert.match(el.mdl_atualizar_e.textContent, /por enviar/);
  });

  test('remover o modelo atual esquece-o; o Anular devolve-o como atual', async () => {
    noDev();
    await abrir();
    app.mdlLembrarAtual('m4');
    let anular = null;
    app.toast = (t, op) => { if (op) anular = op.fn; };
    await app.mdlRemover('m4');
    assert.equal(app.mdlAtualId(), '');
    assert.doesNotMatch(app.mdlHtmlRodape(), /Atualizar/);
    anular();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(app.mdlAtualId(), 'm4');
    // remover outro deixa o atual
    await app.mdlRemover('m2');
    assert.equal(app.mdlAtualId(), 'm4');
  });
});

describe('a lista sem selos', () => {
  test('nenhuma linha tem o selo da origem, e a descrição fica', async () => {
    noDev();
    await abrir();
    const h = app.mdlHtmlLista();
    assert.doesNotMatch(h, /mdl-selo|data-origem|>Base<|>Gravado<|Do ticket/);
    assert.match(h, /<span class="small mdl-desc" id="mdlDesc-m2">Gravado a [0-9/]+: 2 imóveis, 1 contrato e 5 movimentos\.<\/span>/);
    assert.equal(typeof app.mdlOrigemLegivel, 'undefined', 'a função dos selos saiu');
  });

  test('o CSS: sem .mdl-selo; o atual, o visto e a pesquisa dentro do bloco dos modelos, nas cores da casa', () => {
    const css = readFileSync(new URL('../web/estilos.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    assert.doesNotMatch(css, /\.mdl-selo/);
    const i = css.indexOf('/* === modelos de dados:'), f = css.indexOf('/* === fim: modelos de dados === */');
    const bloco = css.slice(i, f);
    assert.match(bloco, /\.mdl-linha\.mdl-atual\{border:2px solid var\(--accent\)/, 'o atual pela borda (a cor da frente)');
    assert.match(bloco, /\.mdl-visto\{[^}]*color:var\(--accent\)/);
    assert.match(bloco, /\.mdl-busca-campo\{[^}]*min-height:44px/);
    assert.match(bloco, /\.mdl-limpar\{[^}]*width:44px;height:44px/, 'o «Limpar» com 44px');
    assert.match(bloco, /\.mdl-limpar\[hidden\]\{display:none\}/);
    assert.match(bloco, /\.sheet \.foot \.btn\.mdl-atualizar\{flex:1 1 100%/);
    assert.doesNotMatch(bloco.replace(/@media\(hover:hover\) and \(pointer:fine\)\{[^\n]*\}\}/g, ''), /:hover/, ':hover só atrás do portão');
    assert.doesNotMatch(bloco, /#[0-9a-fA-F]{3,8}\b(?![^"]*%3E)/, 'cores só por tokens');
  });
});

/* ================================ o servidor =============================== */

const BASE = ['exemplo', 'vazio'];

// Recebe: env; quem; base (opcional). Devolve: a promessa da lista dos modelos.
const listar = async (env, quem, base = BASE) => (await resp(pedir(env, quem, '/api/modelos?base=' + base.join(',')))).modelos;

/* Passa uma conta a conta de teste (o email do /test e o dono do Discord).
   Recebe: env; quem — a conta; dono — o id do Discord.
   Devolve: a mesma conta, com o email novo. */
async function deTeste(env, quem, dono) {
  const email = quem.id.toLowerCase() + '@teste.rendorium.com';
  await env.DB.prepare('UPDATE users SET email = ?, test_owner = ? WHERE id = ?').bind(email, dono, quem.id).run();
  return Object.assign({}, quem, { email });
}

/* Uma casa com um contrato na conta.
   Recebe: env; quem; h — o id da casa; nome — o da casa.
   Devolve: a promessa de nada. */
async function umaCasa(env, quem, h, nome) {
  await casa(env, quem, h, { id: h, name: nome, ownerIds: [quem.id] });
  await registo(env, h, 'contract', 'c-' + h, { id: 'c-' + h, propertyId: h, rent: 500 }, quem.id);
}

// Recebe: env; uid. Devolve: a promessa dos nomes das casas vivas da conta, por ordem.
const nomesDasCasas = async (env, uid) => (await env.DB.prepare('SELECT data FROM houses WHERE owner_id = ? AND deleted = 0').bind(uid).all()).results
  .map((h) => JSON.parse(h.data).name).sort();

// Recebe: env; id. Devolve: a promessa da linha do modelo.
const linhaDe = (env, id) => env.DB.prepare('SELECT * FROM qa_modelos WHERE id = ?').bind(id).first();

/* Atualiza um modelo pela rota.
   Recebe: env; quem; id; corpo (opcional).
   Devolve: a promessa da resposta lida ({status, …}). */
const atualizar = (env, quem, id, corpo = {}) => resp(pedir(env, quem, '/api/modelos/' + id + '/atualizar', 'POST', corpo));

describe('POST /api/modelos/:id/atualizar', () => {
  test('grava os dados de agora da conta no mesmo modelo: o id, o nome e a ordem ficam; o resumo e o momento são novos', async () => {
    const env = ambiente();
    const a = await deTeste(env, await conta(env, 'A'), '501');
    await umaCasa(env, a, 'h1', 'Primeira');
    const g = (await resp(pedir(env, a, '/api/modelos', 'POST', { nome: 'Meu modelo' }))).modelo;
    assert.equal(g.atualizadoEm, null, 'gravado, nunca atualizado');
    const antes = (await listar(env, a)).map((m) => m.id);
    // a conta muda: outra casa, e um movimento solto
    await umaCasa(env, a, 'h2', 'Segunda');
    await dadoGlobal(env, a, 'tx', 'solto', { id: 'solto', amount: 3 });
    const t0 = Date.now();
    const r = await atualizar(env, a, g.id, { nome: 'Ignorado' });
    assert.equal(r.status, 200);
    assert.equal(r.modelo.id, g.id);
    assert.equal(r.modelo.nome, 'Meu modelo', 'o nome dado fica (o do corpo só conta num modelo sem nome)');
    assert.equal(r.modelo.ordem, g.ordem);
    assert.equal(r.modelo.criadoEm, g.criadoEm);
    assert.equal(r.modelo.tipo, 'dados');
    assert.equal(r.modelo.origem, 'pessoa');
    assert.deepEqual(r.modelo.resumo, { imoveis: 2, contratos: 2, pessoas: 0, movimentos: 1, planeados: 0 });
    assert.ok(r.modelo.atualizadoEm >= t0, 'o momento da atualização');
    const l = await listar(env, a);
    assert.deepEqual(l.map((m) => m.id), antes, 'nenhum modelo novo, a mesma ordem');
    assert.equal(l.find((m) => m.id === g.id).atualizadoEm, r.modelo.atualizadoEm, 'a lista diz quando');
    const d = JSON.parse((await linhaDe(env, g.id)).dados);
    assert.equal(d.conta, a.id);
    assert.ok(d.entidades.some((e) => e.scope === 'house' && e.data.name === 'Segunda'));
    // e usar o modelo atualizado noutra conta de teste traz as duas casas
    const b = await deTeste(env, await conta(env, 'B'), '501');
    assert.equal((await resp(pedir(env, b, '/api/modelos/' + g.id + '/usar', 'POST', { confirmar: 'substituir' }))).status, 200);
    assert.deepEqual(await nomesDasCasas(env, b.id), ['Primeira', 'Segunda']);
  });

  test('um cenário de base passa a gravado no mesmo lugar, com o nome que se via, e o de base volta a nascer', async () => {
    const env = ambiente();
    const a = await deTeste(env, await conta(env, 'A'), '502');
    await umaCasa(env, a, 'h1', 'Minha');
    const [ex, vz] = await listar(env, a);
    assert.equal(ex.cenario, 'exemplo');
    const r = await atualizar(env, a, ex.id, { nome: '  Exemplo completo ' });
    assert.equal(r.status, 200);
    assert.equal(r.modelo.id, ex.id);
    assert.equal(r.modelo.nome, 'Exemplo completo');
    assert.equal(r.modelo.origem, 'pessoa');
    assert.equal(r.modelo.tipo, 'dados');
    assert.equal(r.modelo.cenario, null);
    assert.equal(r.modelo.ordem, ex.ordem);
    const l = await listar(env, a);
    assert.deepEqual(l.map((m) => m.id).slice(0, 2), [ex.id, vz.id], 'os dois no lugar deles');
    assert.equal(l.length, 3);
    assert.equal(l[2].cenario, 'exemplo');
    assert.equal(l[2].origem, 'base', 'o cenário de base nasceu outra vez, no fim');
    // um gravado a partir de um cenário de ticket também (sem o ticket)
    await env.DB.prepare("INSERT INTO qa_modelos (id, dono, ordem, tipo, cenario, origem, ticket, criado_em, atualizado_em) VALUES ('tk1', 'discord:502', 9, 'cenario', 'renda', 'ticket', 'KAN-9', 1, 1)").run();
    const t = await atualizar(env, a, 'tk1', { nome: 'Renda de dezembro' });
    assert.equal(t.status, 200);
    assert.deepEqual([t.modelo.origem, t.modelo.ticket, t.modelo.nome, t.modelo.ordem], ['pessoa', null, 'Renda de dezembro', 9]);
  });

  test('as portas: produção 404, back office 403, o modelo de outra pessoa ou removido 404, o travão 429', async () => {
    for (const ENV_NAME of [undefined, 'producao']) {
      const env = ambiente({ ENV_NAME });
      const eu = await conta(env, 'Ana');
      assert.equal((await atualizar(env, eu, 'abc')).status, 404);
    }
    const env = ambiente();
    const a = await deTeste(env, await conta(env, 'A'), '503');
    const b = await deTeste(env, await conta(env, 'B'), '504');
    const [m] = await listar(env, a);
    const eq = await rotasModelosDaEquipa({ env, path: '/api/equipa/lab/modelos/' + m.id + '/atualizar', method: 'POST',
      request: new Request('https://x', { method: 'POST', body: '{}' }), eu: { discordId: '503' } });
    assert.equal(eq.status, 403, 'no back office não há conta');
    assert.equal((await atualizar(env, b, m.id)).status, 404, 'o modelo de outra pessoa');
    assert.equal((await linhaDe(env, m.id)).origem, 'base', 'e ficou como estava');
    const g = (await resp(pedir(env, a, '/api/modelos', 'POST', { nome: 'Sai' }))).modelo;
    await resp(pedir(env, a, '/api/modelos/' + g.id, 'DELETE'));
    assert.equal((await atualizar(env, a, g.id)).status, 404, 'um removido');
    assert.equal((await resp(pedir(env, a, '/api/modelos/' + m.id + '/atualizar', 'GET'))).status, 404, 'só POST');
    let ultimo = 0;
    const [, outro] = await listar(env, a);
    // o travão conta antes de procurar o modelo (como o do usar): o pedido do removido já foi o 1.º
    for (let i = 0; i < 19; i++) ultimo = (await atualizar(env, a, outro.id, { nome: 'Vazio' })).status;
    assert.equal(ultimo, 200);
    assert.equal((await atualizar(env, a, outro.id)).status, 429, 'o 21.º em 15 minutos');
    // o travão é o dele: gravar continua a dar
    assert.equal((await resp(pedir(env, a, '/api/modelos', 'POST', { nome: 'Ainda dá' }))).status, 201);
  });

  test('com o teto dos modelos, um de base não se atualiza (voltava a nascer); um gravado sim', async () => {
    const env = ambiente();
    const a = await deTeste(env, await conta(env, 'A'), '505');
    const [base] = await listar(env, a);
    const g = (await resp(pedir(env, a, '/api/modelos', 'POST', { nome: 'G' }))).modelo;
    const stmts = [];
    for (let i = 0; i < 97; i++) {
      stmts.push(env.DB.prepare("INSERT INTO qa_modelos (id, dono, nome, ordem, tipo, dados, origem, criado_em, atualizado_em) VALUES (?, 'discord:505', ?, ?, 'dados', '{}', 'pessoa', 1, 1)").bind('x' + i, 'x' + i, 10 + i));
    }
    await env.DB.batch(stmts);
    assert.equal((await atualizar(env, a, base.id, { nome: 'Exemplo' })).status, 409);
    assert.equal((await atualizar(env, a, g.id)).status, 200);
  });

  test('uma conta grande vai para o R2; ao caber outra vez, volta à base e o R2 limpa-se', async () => {
    const env = ambiente();
    const a = await deTeste(env, await conta(env, 'A'), '506');
    await umaCasa(env, a, 'h1', 'Pequena');
    const g = (await resp(pedir(env, a, '/api/modelos', 'POST', { nome: 'Cresce' }))).modelo;
    assert.equal((await linhaDe(env, g.id)).dados_r2, null);
    await casa(env, a, 'hg', { id: 'hg', name: 'Grande', notas: 'x'.repeat(300 * 1024) });
    assert.equal((await atualizar(env, a, g.id)).status, 200);
    let l = await linhaDe(env, g.id);
    assert.equal(l.dados, null);
    assert.equal(l.dados_r2, 'modelos/' + g.id);
    assert.ok(env.FILES.m.has('modelos/' + g.id));
    await env.DB.prepare("UPDATE houses SET deleted = 1 WHERE id = 'hg'").run();
    assert.equal((await atualizar(env, a, g.id)).status, 200);
    l = await linhaDe(env, g.id);
    assert.equal(l.dados_r2, null);
    assert.ok(JSON.parse(l.dados).entidades.length > 0);
    assert.equal(env.FILES.m.has('modelos/' + g.id), false, 'a cópia velha do R2 saiu');
  });

  test('modeloParaFora tira o momento do resumo; sem ele, atualizadoEm é null', () => {
    const r = { id: 'a', tipo: 'dados', ordem: 1, origem: 'pessoa', criado_em: 5, resumo: JSON.stringify({ imoveis: 2, atualizadoEm: 77 }) };
    assert.deepEqual([modeloParaFora(r).atualizadoEm, modeloParaFora(r).resumo], [77, { imoveis: 2 }]);
    assert.equal(modeloParaFora(Object.assign({}, r, { resumo: '{"imoveis":1}' })).atualizadoEm, null);
    assert.equal(modeloParaFora(Object.assign({}, r, { resumo: null })).atualizadoEm, null);
  });
});
