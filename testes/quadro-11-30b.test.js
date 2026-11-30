// O ⋯ de uma coluna no próprio quadro do kanban da equipa (KAN-178, o pedido
// «Devo poder alterar o nome também diretamente no kanban. Um kebab ao lado
// das setas para reordenar»): o cabeçalho da coluna leva, só ao master, um ⋯
// logo a seguir ao botão de ordenar; ele abre as ações da coluna numa janela
// de opções (mover para a esquerda e para a direita, Renomear, a marca de fim,
// Remover fora das fixas) com Fechar no pé; feita uma ação, a janela fecha, o
// quadro relê-se e a lista «Colunas» não se abre sozinha. Um erro do servidor
// fica na janela. O caminho pela lista «Colunas» fica como era. Corre o guião
// numa caixa com o mínimo do browser (testes/lib/kanban-caixa.js) e um dialog
// de mentira.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { CSS_KANBAN } from '../worker/src/equipa-kanban.js';
import { caixa } from './lib/kanban-caixa.js';

const COLUNAS = () => [
  { id: 'a-fazer', nome: 'TODO', fim: false, fixa: true },
  { id: 'revisao', nome: 'Em <revisão>', fim: false, fixa: false },
  { id: 'concluido', nome: 'Produção', fim: true, fixa: true },
];

/* O dialog#dialogo de mentira (abre, fecha e chama o onclose) e o sítio do erro geral.
   Devolve: {d, erro}. */
function dialogo() {
  const cls = new Set();
  const d = {
    open: false, innerHTML: '', returnValue: '', onclose: null, oncancel: null,
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, s) => (s ? cls.add(c) : cls.delete(c)) },
    style: { transform: '', height: '', removeProperty() {} },
    showModal() { d.open = true; },
    close() { d.open = false; if (d.onclose) d.onclose(); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
  };
  return { d, erro: { textContent: '' } };
}

/* A caixa do guião como master, com o dialog de mentira, os pedidos à
   escuta e o que reabre a lista «Colunas» contado.
   Recebe: o — {falha: a mensagem com que o servidor recusa (opcional)}.
   Devolve: {ctx, d, erro, pedidos, colunas: () => quantas vezes a lista abriu, lidas: () => quantas releituras}. */
function montar(o = {}) {
  const ctx = caixa(), { d, erro } = dialogo();
  ctx.kbEstado = { colunas: COLUNAS(), cartoes: [], etiquetas: [], pessoas: [], eu: { id: 'eu1', nome: 'Eu', master: true } };
  ctx.el = (id) => (id === 'dialogo' ? d : id === 'kbJanelaErro' ? erro : null);
  ctx.setTimeout = setTimeout;
  ctx.clearTimeout = clearTimeout;
  ctx.avisos = [];
  ctx.avisar = (m, t) => ctx.avisos.push([m, t || '']);
  ctx.marcarErro = () => {};
  ctx.valorDe = () => 'EM REVISÃO';
  const pedidos = [];
  const responde = () => (o.falha ? Promise.reject(new Error(o.falha)) : Promise.resolve({ ok: true }));
  ctx.pedir = (url, op) => { pedidos.push([url, (op && op.method) || 'GET', op && op.body ? JSON.parse(op.body) : null]); return responde(); };
  ctx.enviar = (url, corpo) => { pedidos.push([url, 'POST', JSON.parse(JSON.stringify(corpo))]); return responde(); };
  let lista = 0, lidas = 0;
  // a lista «Colunas» a sério desenha a janela; aqui só se conta
  ctx.kbColunas = () => { lista++; };
  ctx.kbRecarregar = () => { lidas++; return Promise.resolve(); };
  return { ctx, d, erro, pedidos, colunas: () => lista, lidas: () => lidas };
}

// Recebe: nada. Devolve: uma promessa que se cumpre depois das promessas pendentes.
const passa = () => new Promise((r) => setTimeout(r, 0));

describe('o ⋯ no cabeçalho da coluna', () => {
  test('ao master: logo a seguir ao botão de ordenar, com o nome da coluna para o leitor e o modo do quadro', () => {
    const ctx = caixa();
    ctx.kbEstado = { colunas: COLUNAS(), cartoes: [], eu: { id: 'eu1', nome: 'Eu', master: true } };
    const h = ctx.kbColunaCabAcoes({ id: 'revisao', nome: 'Em <revisão>' });
    assert.match(h, /<button type="button" class="kb-col-menu" aria-haspopup="dialog" title="Ações da coluna" aria-label="Ações da coluna Em &lt;revisão&gt;" data-acao="kbColunaMenu" data-arg="revisao" data-arg2="quadro">/);
    assert.match(h, /data-ic="kbMais"/, 'o ícone dos ⋯ da casa');
    assert.ok(h.indexOf('class="kb-ord') > -1 && h.indexOf('class="kb-ord') < h.indexOf('class="kb-col-menu"'), 'o de ordenar primeiro, o ⋯ a seguir');
  });

  test('a quem não é master: só o de ordenar', () => {
    const ctx = caixa();
    ctx.kbEstado = { colunas: COLUNAS(), cartoes: [], eu: { id: 'x', nome: 'Xavier', master: false } };
    const h = ctx.kbColunaCabAcoes({ id: 'revisao', nome: 'Em revisão' });
    assert.match(h, /class="kb-ord"/);
    assert.doesNotMatch(h, /kb-col-menu|kbColunaMenu/);
  });

  test('o CSS: do tamanho do de ordenar, :hover só com rato, e no dedo um alvo de 44px que não tapa o do lado', () => {
    const css = CSS_KANBAN.replace(/\r\n/g, '\n');
    const bloco = css.slice(css.indexOf('/* === kanban-11-30b quadro: o ⋯ da coluna'), css.indexOf('/* === fim: kanban-11-30b quadro === */', css.indexOf('o ⋯ da coluna')));
    // a caixa do de ordenar: pelo menos 28px, 28px de alto, 6px de cada lado
    assert.match(bloco, /\.kb-col-menu\{[^}]*min-width:28px;height:28px;padding:0 6px;/);
    assert.match(css, /\.kb-ord\{[^}]*min-width:28px;height:28px;padding:0 6px;/);
    assert.match(bloco, /@media\(hover:hover\) and \(pointer:fine\)\{\s*\.kb-col-menu:hover/);
    // 28px + 10px em cima e em baixo (a lista por baixo come um píxel) e 28px ou mais + 8px de cada lado: >= 44px;
    // o de ordenar cresce 8px para a direita, e os dois ficam a 16px (8px de gap + 8px de margem)
    assert.match(bloco, /@media\(pointer:coarse\)\{\s*\.kb-col-menu\{margin-left:8px\}\s*\.kb-col-menu::after\{content:'';position:absolute;inset:-10px -8px\}/);
    assert.match(css, /\.kb-col-cab\{display:flex;align-items:center;gap:8px/);
    assert.match(css, /\.kb-ord::after\{content:'';position:absolute;inset:-10px -8px\}/);
    assert.doesNotMatch(bloco.replace(/@media\(hover:hover\) and \(pointer:fine\)\{[^}]*\}/, ''), /:hover/);
  });
});

describe('a janela do ⋯ vinda do quadro', () => {
  test('a coluna do meio: mover para a esquerda e para a direita, Renomear, Marcar de fim e Remover; o pé diz Fechar', () => {
    const { ctx, d } = montar();
    ctx.kbColunaMenu('revisao', 'quadro');
    const h = d.innerHTML;
    assert.match(h, /<h2 id="janelaTit">Em &lt;revisão&gt;<\/h2>/);
    assert.match(h, /data-acao="kbColunaOrdem" data-arg="revisao" data-arg2="-1" data-arg3="quadro"><svg class="i" data-ic="voltar"><\/svg>Mover para a esquerda</);
    assert.match(h, /data-acao="kbColunaOrdem" data-arg="revisao" data-arg2="1" data-arg3="quadro"><svg class="i" data-ic="voltar"><\/svg>Mover para a direita</);
    assert.match(h, /data-acao="kbColunaRenomear" data-arg="revisao" data-arg2="quadro">[^<]*<svg[^>]*><\/svg>Renomear</);
    assert.match(h, /data-acao="kbColunaFim" data-arg="revisao" data-arg2="quadro">[^<]*<svg[^>]*><\/svg>Marcar de fim</);
    assert.match(h, /class="btn lista kb-opcao texto-perigo" data-acao="kbColunaRemover" data-arg="revisao" data-arg2="quadro">/);
    assert.doesNotMatch(h, /Subir um lugar|Descer um lugar/);
    assert.match(h, /data-acao="kbFecharJanela">Fechar<\/button>/);
    assert.doesNotMatch(h, />Voltar</, 'não se veio da lista');
    assert.equal(ctx.kbJanelaAberta.vista, 'quadro-menu');
  });

  test('a primeira e a última: só a seta que tem para onde ir; as fixas sem Remover nem a marca de fim, que o servidor lhes recusa', () => {
    const { ctx, d } = montar();
    ctx.kbColunaMenu('a-fazer', 'quadro');
    assert.doesNotMatch(d.innerHTML, /Mover para a esquerda|Remover|Marcar de fim|Tirar de fim/);
    assert.match(d.innerHTML, /Mover para a direita/);
    assert.match(d.innerHTML, /Renomear/, 'as fixas renomeiam-se');
    ctx.kbColunaMenu('concluido', 'quadro');
    assert.match(d.innerHTML, /Mover para a esquerda/);
    assert.doesNotMatch(d.innerHTML, /Mover para a direita|Remover|Marcar de fim|Tirar de fim/);
    // e pela lista «Colunas» também
    ctx.kbColunaMenu('concluido');
    assert.doesNotMatch(d.innerHTML, /Marcar de fim|Tirar de fim/);
    assert.match(d.innerHTML, /Renomear/);
  });

  test('a seta para a direita é a de voltar virada (no CSS da janela)', () => {
    assert.match(CSS_KANBAN, /\.kb-i-dir\{transform:rotate\(180deg\)\}/);
  });

  test('quem não é master não abre a janela', () => {
    const { ctx, d } = montar();
    ctx.kbEstado.eu.master = false;
    ctx.kbColunaMenu('revisao', 'quadro');
    assert.equal(d.open, false);
    assert.equal(d.innerHTML, '');
  });

  test('vinda da lista «Colunas», fica como era: Subir e Descer, sem o modo, e o pé diz Voltar', () => {
    const { ctx, d } = montar();
    ctx.kbColunaMenu('revisao');
    const h = d.innerHTML;
    assert.match(h, /data-acao="kbColunaOrdem" data-arg="revisao" data-arg2="-1">[^]*Subir um lugar/);
    assert.match(h, /data-acao="kbColunaRenomear" data-arg="revisao">/);
    assert.doesNotMatch(h, /quadro|Mover para a/);
    assert.match(h, /data-acao="kbColunas" data-arg="revisao">Voltar<\/button>/);
    assert.equal(ctx.kbJanelaAberta.vista, 'colunas-menu');
  });
});

describe('as ações vindas do quadro', () => {
  test('Renomear: a janela «Renomear «X»», guardar grava o nome, relê o quadro, fecha e não abre a lista', async () => {
    const { ctx, d, pedidos, colunas, lidas } = montar();
    ctx.kbColunaMenu('revisao', 'quadro');
    ctx.kbColunaRenomear('revisao', 'quadro');
    assert.match(d.innerHTML, /<h2 id="janelaTit">Renomear «Em &lt;revisão&gt;»<\/h2>/);
    const j = ctx.kbJanelaAberta;
    ctx.kbConfirmar();
    await passa(); await passa();
    assert.deepEqual(pedidos, [['/api/equipa/kanban/colunas/revisao', 'PATCH', { nome: 'EM REVISÃO' }]]);
    assert.equal(lidas(), 1, 'o quadro relê-se');
    assert.equal(colunas(), 0, 'a lista «Colunas» não se abre');
    assert.equal(j.saindo, true, 'a janela fecha');
    assert.deepEqual(ctx.avisos, [['«Em <revisão>» passou a chamar-se «EM REVISÃO».', '']]);
  });

  test('Renomear pela lista «Colunas»: volta à lista, como antes', async () => {
    const { ctx, colunas } = montar();
    ctx.kbColunaMenu('revisao');
    ctx.kbColunaRenomear('revisao');
    ctx.kbConfirmar();
    await passa(); await passa();
    assert.equal(colunas(), 1, 'a lista volta');
    assert.deepEqual(ctx.avisos, [['Coluna renomeada.', '']]);
  });

  test('Renomear recusado pelo servidor: a janela fica aberta com o porquê', async () => {
    const { ctx, erro, colunas } = montar({ falha: 'Já há uma coluna com esse nome.' });
    ctx.kbColunaMenu('revisao', 'quadro');
    ctx.kbColunaRenomear('revisao', 'quadro');
    const j = ctx.kbJanelaAberta;
    ctx.kbConfirmar();
    await passa(); await passa();
    assert.equal(j.saindo, false);
    assert.equal(ctx.kbJanelaAberta, j);
    assert.equal(erro.textContent, 'Já há uma coluna com esse nome.');
    assert.equal(colunas(), 0);
  });

  test('Mover para a direita: grava a ordem nova, relê, fecha e diz para onde foi', async () => {
    const { ctx, pedidos, colunas, lidas } = montar();
    ctx.kbColunaMenu('revisao', 'quadro');
    const j = ctx.kbJanelaAberta;
    ctx.kbColunaOrdem('revisao', '1', 'quadro');
    await passa(); await passa();
    assert.deepEqual(pedidos, [['/api/equipa/kanban/colunas/ordem', 'POST', { ids: ['a-fazer', 'concluido', 'revisao'] }]]);
    assert.equal(lidas(), 1);
    assert.equal(colunas(), 0);
    assert.equal(j.saindo, true);
    assert.deepEqual(ctx.avisos, [['«Em <revisão>» passou um lugar para a direita.', '']]);
  });

  test('Marcar de fim: grava, fecha e não abre a lista', async () => {
    const { ctx, pedidos, colunas } = montar();
    ctx.kbColunaMenu('revisao', 'quadro');
    const j = ctx.kbJanelaAberta;
    ctx.kbColunaFim('revisao', 'quadro');
    await passa(); await passa();
    assert.deepEqual(pedidos, [['/api/equipa/kanban/colunas/revisao', 'PATCH', { fim: true }]]);
    assert.equal(colunas(), 0);
    assert.equal(j.saindo, true);
    assert.deepEqual(ctx.avisos, [['«Em <revisão>» passou a ser de fim.', '']]);
  });

  test('Remover recusado (a coluna tem cartões): a janela fica com o porquê e as opções voltam a responder', async () => {
    const { ctx, erro, colunas } = montar({ falha: 'A coluna tem cartões: muda-os primeiro.' });
    ctx.kbColunaMenu('revisao', 'quadro');
    const j = ctx.kbJanelaAberta;
    ctx.kbColunaRemover('revisao', 'quadro');
    assert.equal(j.ocupado, true, 'à espera do servidor');
    await passa(); await passa();
    assert.equal(j.saindo, false);
    assert.equal(j.ocupado, false);
    assert.equal(erro.textContent, 'A coluna tem cartões: muda-os primeiro.');
    assert.equal(colunas(), 0);
  });

  test('Marcar de fim pela lista «Colunas»: volta à lista, como antes', async () => {
    const { ctx, colunas, d } = montar();
    ctx.kbColunaMenu('revisao');
    d.open = true;
    ctx.kbColunaFim('revisao');
    await passa(); await passa();
    assert.equal(colunas(), 1);
  });
});
