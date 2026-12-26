// Os objetivos da equipa no browser (worker/src/equipa-objetivos.js): o pedaço
// dos ecrãs que o /equipa/objetivos.js serve, junto com o do grafo, nos dois
// back offices. O guião é texto dentro de um String.raw e corre na página do
// back office, debaixo da CSP_ESTRITA, a seguir ao guião principal (e ao do
// kanban, no dev): tem de fazer parse, de não escrever nada que a CSP recuse,
// de só declarar nomes seus (obj…, e o encaixe verObjetivos), de só registar
// ações suas e de nunca chamar o kanban, que na produção não existe. As cópias
// das regras da lib (o estado de um passo, o dia válido) dão o mesmo que a
// lib. Os ecrãs provam-se a correr o pedaço numa caixa com o mínimo do
// browser e uma API de exemplo no lugar do fetch: a lista com a pesquisa, o
// funil e o painel das etiquetas e da ordem, e as etiquetas no objetivo aberto.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { recursoDePagina } from '../worker/src/paginas-recursos.js';
import { GUIAO_OBJETIVOS, CSS_OBJETIVOS } from '../worker/src/equipa-objetivos.js';
import { GUIAO_OBJ_GRAFO, CSS_OBJ_GRAFO } from '../worker/src/equipa-objetivos-grafo.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { GUIAO_KANBAN } from '../worker/src/equipa-kanban.js';
import { estadoDoPasso, diaValido, somarDias, etiquetaNormal, etiquetasValidas } from '../worker/src/lib/objetivos.js';

const ler = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// o código sem os comentários (que podem contar como era, ou citar o que não se faz)
const semComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
// o pedaço dos ecrãs: o guião inteiro sem o do grafo, que vem no fim (GUIAO_OBJETIVOS = ecrãs + '\n' + grafo)
const ECRAS = GUIAO_OBJETIVOS.slice(0, GUIAO_OBJETIVOS.length - GUIAO_OBJ_GRAFO.length - 1);
const CSS_ECRAS = CSS_OBJETIVOS.slice(0, CSS_OBJETIVOS.length - CSS_OBJ_GRAFO.length - 1);
// um objeto da caixa como valor deste lado (os protótipos da vm são outros)
const js = (x) => JSON.parse(JSON.stringify(x));

const EVENTOS_DO_HTML = ('abort animationend animationstart auxclick beforeinput blur cancel change click close contextmenu copy cut ' +
  'dblclick drag dragend dragenter dragleave dragover dragstart drop error focus focusin focusout input invalid keydown keypress ' +
  'keyup load mousedown mouseenter mouseleave mousemove mouseout mouseover mouseup paste pointercancel pointerdown pointerenter ' +
  'pointerleave pointermove pointerout pointerover pointerup reset resize scroll scrollend select submit toggle touchcancel ' +
  'touchend touchmove touchstart transitionend wheel').split(' ');
const VALOR = String.raw`(?:\s*=\s*\\?["'` + '`' + String.raw`$]|=[^\s"'<>=` + '`' + String.raw`])`;
const RE_ON = new RegExp(String.raw`(?<=[\s"'/])on(?:` + EVENTOS_DO_HTML.join('|') + ')(?![a-z])' + VALOR, 'gi');
const RE_STYLE = new RegExp(String.raw`(?<=[\s"'/])style` + VALOR, 'gi');

/* Os nomes declarados na coluna zero de um guião (var, let, const, function, class).
   Recebe: src — o texto do guião.
   Devolve: [{tipo, nome}]. */
function deTopo(src) {
  const limpo = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/^[ \t]*\/\/.*$/gm, '');
  const fora = [];
  for (const l of limpo.split('\n')) {
    const m = /^(var|let|const|function|class|async function)\s+([A-Za-z_$][\w$]*)/.exec(l);
    if (m) {
      fora.push({ tipo: m[1], nome: m[2] });
      if (m[1] === 'var') for (const x of l.matchAll(/,\s*([A-Za-z_$][\w$]*)\s*=/g)) fora.push({ tipo: 'var', nome: x[1] });
    }
  }
  return fora;
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const desfaz = (s) => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/* Um elemento falso: o que o pedaço lê e escreve (innerHTML, value, checked,
   textContent, os atributos do erro e as classes).
   Recebe: id.
   Devolve: o elemento. */
function elemento(id) {
  const attrs = {};
  return {
    id, innerHTML: '', value: '', checked: false, textContent: '', className: '', open: false, focado: 0,
    setAttribute(n, v) { attrs[n] = String(v); }, removeAttribute(n) { delete attrs[n]; }, getAttribute(n) { return n in attrs ? attrs[n] : null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    focus() { this.focado++; },
    classList: { add() {}, remove() {}, contains() { return false; } },
  };
}

/* Corre o pedaço dos ecrãs numa caixa com o mínimo do browser, os globais do
   guião principal na forma em que ele os escreve e uma API de exemplo no
   lugar do fetch.
   Recebe: o (opcional) — {eu, api (função (metodo, url, corpo) → {status, json}), grafo (true liga um objgPintar falso), vista,
   sessao (um Map: liga o sessionStorage do browser; sem ele, a caixa não o tem, como um browser que o recusa)}.
   Devolve: {ctx, els, pedidos, avisos, enderecos, grafos, el, esperar, ouvintes (os do document: {tipo, fn, captura}),
   tempos (os setTimeout pedidos, por correr: {fn, ms})}. */
function caixa(o = {}) {
  const els = new Map(), pedidos = [], avisos = [], enderecos = [], grafos = [], falhas = [], ouvintes = [], tempos = [];
  const el = (id) => { if (!els.has(id)) els.set(id, elemento(id)); return els.get(id); };
  const dlg = el('dialogo');
  dlg.showModal = () => { dlg.open = true; };
  dlg.close = () => { dlg.open = false; if (dlg.onclose) dlg.onclose(); };
  const guardado = new Map(o.vista ? [['eq_obj_vista', o.vista]] : []);
  const api = o.api || (() => ({ status: 200, json: {} }));
  const ctx = {
    ICONES: {}, ACOES: {}, avisoN: 0,
    eu: o.eu || { discordId: 'd1', nome: 'Dina', master: false },
    document: { title: '', activeElement: null, addEventListener(tipo, fn, captura) { ouvintes.push({ tipo, fn, captura: !!captura }); }, getElementById: el },
    location: { reload() { ctx.recarregou = true; } },
    localStorage: { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)) },
    setTimeout: (fn, ms) => tempos.push({ fn, ms }), clearTimeout() {}, scrollTo() {},
    el, esc,
    ligarA: (tipo, nome, args) => ' data-' + tipo + '="' + esc(nome) + '"' + (args || []).map((v, i) => ' data-arg' + (i ? i + 1 : '') + '="' + esc(v) + '"').join(''),
    comAcao: (nome, args) => ctx.ligarA('acao', nome, args),
    ic: (nome) => '<svg class="i" data-ic="' + nome + '"></svg>',
    avisar: (t, tipo) => avisos.push({ t, tipo: tipo || '' }),
    vazioHtml: (t, f, b) => '<div class="vazio"><p class="vazio-tit">' + t + '</p>' + (f ? '<p>' + f + '</p>' : '') + (b || '') + '</div>',
    esperaHtml: (f) => '<div class="espera">À espera do servidor. ' + (f || '') + '</div>',
    falha: (e, acao, args) => falhas.push({ msg: e.message, acao, args }),
    cabecalho: (t, s, x) => '<header class="cab"><h1>' + t + '</h1>' + (s ? '<p class="sub">' + s + '</p>' : '') + (x ? '<div class="cab-acoes">' + x + '</div>' : '') + '</header>',
    marcarErro: (id, erro) => { const i = el(id); if (erro) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); el(id + 'Erro').textContent = erro; },
    marcarEndereco: (s, r) => enderecos.push(s + (r ? '/' + r : '')),
    travarPagina() {},
    fetch: (url, op) => {
      const corpo = op && op.body ? JSON.parse(op.body) : undefined;
      const metodo = (op && op.method) || 'GET';
      pedidos.push({ metodo, url, corpo });
      // como o servidor (equipa.js:escritaSemCliente): uma escrita sem o cabeçalho do back office é recusada
      const semCabecalho = metodo !== 'GET' && !(op && op.headers && op.headers['X-Rendorium-Equipa'] === '1');
      const r = semCabecalho ? { status: 403, json: { error: 'Este pedido não veio do back office.' } } : (api(metodo, url, corpo) || { status: 200, json: {} });
      return Promise.resolve({ status: r.status, ok: r.status >= 200 && r.status < 300, json: () => Promise.resolve(r.json === undefined ? r.json : JSON.parse(JSON.stringify(r.json))) });
    },
  };
  if (o.sessao) {
    ctx.sessionStorage = { getItem: (k) => (o.sessao.has(k) ? o.sessao.get(k) : null), setItem: (k, v) => o.sessao.set(k, String(v)), removeItem: (k) => o.sessao.delete(k) };
  }
  if (o.grafo) ctx.objgPintar = (c, passos, ligacoes, opcoes) => { grafos.push(js({ passos, ligacoes, opcoes })); c.innerHTML = '<div class="grafo-falso"></div>'; };
  vm.createContext(ctx);
  vm.runInContext(ECRAS, ctx);
  const esperar = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
  return { ctx, els, el, pedidos, avisos, enderecos, grafos, falhas, esperar, guardado, ouvintes, tempos };
}
/* Os campos do formulário escrito na janela passam a elementos com o valor
   com que abriram (o que o browser faria ao ler o HTML).
   Recebe: cx — a caixa.
   Devolve: {id: valor} dos campos com valor. */
function semear(cx) {
  const html = cx.el('dialogo').innerHTML, valores = {};
  for (const m of html.matchAll(/<input([^>]*)>/g)) {
    const id = (/ id="([^"]+)"/.exec(m[1]) || [])[1];
    if (!id) continue;
    const e = cx.el(desfaz(id));
    e.value = desfaz((/ value="([^"]*)"/.exec(m[1]) || [])[1] || '');
    e.checked = / checked\b/.test(m[1]);
    valores[desfaz(id)] = e.value;
  }
  for (const m of html.matchAll(/<textarea([^>]*)>([^<]*)<\/textarea>/g)) {
    const id = (/ id="([^"]+)"/.exec(m[1]) || [])[1];
    if (id) cx.el(id).value = desfaz(m[2]);
  }
  return valores;
}
// corre a ação como o despachar do guião: o nome e os data-arg
const agir = (cx, nome, ...args) => cx.ctx.ACOES[nome]({ arg: args[0], arg2: args[1], arg3: args[2] }, {});
// o texto visível de um HTML (sem as etiquetas)
const texto = (html) => desfaz(String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));

const HOJE = '2026-12-11';
/* Um objetivo de exemplo, na forma Objetivo do contrato: três passos de cima
   (um feito, um atrasado, um por fazer que depende dos outros dois) e dois
   subpassos debaixo do segundo, um deles com um neto.
   Recebe: mais (opcional) — campos que mudam.
   Devolve: o Objetivo. */
function objetivo(mais = {}) {
  const p = (id, pai, titulo, inicio, fim, feito, posicao, extra = {}) => ({
    id, pai_id: pai, titulo, nota: '', inicio, fim, feito_at: feito ? 1 : null, posicao, autor: { id: 'claude', nome: 'Claude' },
    detalhe_pedido: null, created_at: 1, updated_at: 1, ...extra,
  });
  return {
    id: 'o1', titulo: 'Lançar no iOS', descricao: 'A app na App Store.', data_alvo: '2027-03-01', dono: { id: 'd1', nome: 'Dina' },
    pedido: null, progresso: { feitos: 1, total: 3 }, atrasados: 1, created_at: 1, updated_at: 1, hoje: HOJE,
    passos: [
      p('a', null, 'Pesquisa', '2026-11-01', '2026-11-20', true, 1024),
      p('b', null, 'Desenho', '2026-11-21', '2026-12-05', false, 2048, { nota: 'Os ecrãs <todos>.' }),
      p('c', null, 'Programar', '2026-12-06', '2027-02-01', false, 3072),
      p('b1', 'b', 'Ecrã inicial', '2026-11-21', '2026-11-28', true, 1024),
      p('b2', 'b', 'Definições', '2026-11-29', '2026-12-05', false, 2048),
      p('b2x', 'b2', 'Tema escuro', '2026-11-29', '2026-12-01', false, 1024),
    ],
    ligacoes: [{ passo_id: 'c', depende_de: 'a' }, { passo_id: 'c', depende_de: 'b' }, { passo_id: 'b2', depende_de: 'b1' }],
    ...mais,
  };
}
/* A API de exemplo: o GET do objetivo devolve o dado; o resto, o que o teste pedir.
   Recebe: obj — o Objetivo; outras (opcional) — função (metodo, url, corpo) → resposta ou undefined.
   Devolve: a função da API. */
const apiDe = (obj, outras) => (metodo, url, corpo) => (outras && outras(metodo, url, corpo)) ||
  (metodo === 'GET' && url === '/api/equipa/objetivos/' + obj.id ? { status: 200, json: { objetivo: obj } } : { status: 200, json: { objetivo: obj } });

describe('o guião dos objetivos servido', () => {
  test('faz parse sozinho e por cima do guião e do kanban, e o /equipa/objetivos.js serve-o sem mexer numa letra', async () => {
    const r = await recursoDePagina('/equipa/objetivos.js', 'GET', async () => true);
    const texto = await r.text();
    assert.equal(texto, GUIAO_OBJETIVOS);
    assert.ok(/function verObjetivos\(resto\)/.test(ECRAS), 'o encaixe está no pedaço dos ecrãs');
    assert.doesNotThrow(() => new Function(texto));
    assert.doesNotThrow(() => new Function(GUIAO + '\n' + GUIAO_KANBAN + '\n' + texto), 'como no dev');
    assert.doesNotThrow(() => new Function(GUIAO + '\n' + texto), 'como na produção, sem o kanban');
  });

  test('o pedaço dos ecrãs é um String.raw só, sem crases nem interpolações, e é o que o guião junta primeiro', () => {
    const fonte = ler('worker/src/equipa-objetivos.js');
    const inicio = fonte.indexOf('String.raw`');
    assert.ok(inicio > -1);
    assert.equal(fonte.indexOf('String.raw`', inicio + 1), -1, 'um pedaço só no ficheiro');
    const fim = fonte.indexOf('`;\n', inicio);
    const dentro = fonte.slice(inicio + 'String.raw`'.length, fim);
    assert.doesNotMatch(dentro, /\$\{|`/);
    assert.doesNotMatch(dentro, /\\\\[n']/, 'nada dobrado');
    assert.equal(ECRAS, dentro);
    assert.ok(ECRAS.length > 20000, 'controlo: o pedaço tem os ecrãs');
  });

  test('nada de alert(), prompt(), confirm() nem <select>; as escolhas são chips', () => {
    const codigo = semComentarios(ECRAS);
    assert.ok(codigo.length > ECRAS.length / 3, 'controlo: sobrou código');
    assert.doesNotMatch(codigo, /\balert\(|\bprompt\(|\bconfirm\(/);
    assert.doesNotMatch(codigo, /<select/i);
    assert.match(codigo, /type="checkbox"/, 'controlo: o «Depende de» são caixas em chips');
  });

  test('o HTML que escreve não leva on…= nem style= (a CSP_ESTRITA não os corria)', () => {
    const maus = [...ECRAS.matchAll(RE_ON), ...ECRAS.matchAll(RE_STYLE)].map((m) => m[0]);
    assert.deepEqual(maus, []);
    assert.doesNotMatch(ECRAS, /\sstyle\s*=|setAttribute\(\s*['"](?:on[a-z]+|style)['"]|<style/i);
    assert.match(ECRAS, /<progress class="obj-barra" max="/, 'controlo: a barra do progresso vai por atributos');
  });

  test('os nomes de topo são obj… (mais verObjetivos), só var e function, e não repetem os do guião, do kanban nem do grafo', () => {
    const nomes = deTopo(ECRAS);
    assert.ok(nomes.length > 50, 'controlo: achou os nomes');
    assert.deepEqual(nomes.filter((n) => !/^(?:obj(?!g)|OBJ_)/.test(n.nome) && n.nome !== 'verObjetivos').map((n) => n.nome), []);
    assert.deepEqual(nomes.filter((n) => n.tipo !== 'var' && n.tipo !== 'function'), []);
    const outros = new Set([...deTopo(GUIAO), ...deTopo(GUIAO_KANBAN), ...deTopo(GUIAO_OBJ_GRAFO)].map((n) => n.nome));
    assert.ok(outros.has('formulario') && outros.has('kbEstado'), 'controlo: leu os outros');
    assert.deepEqual(nomes.filter((n) => outros.has(n.nome)).map((n) => n.nome), []);
    assert.ok(nomes.some((n) => n.nome === 'verObjetivos' && n.tipo === 'function'));
  });

  test('nunca chama o kanban (na produção não carrega) e só usa do guião o que ele declara', () => {
    const codigo = semComentarios(ECRAS);
    assert.deepEqual([...codigo.matchAll(/\b(kb[A-Z]\w*|KB_\w+)\b/g)].map((m) => m[1]), []);
    const doGuiao = new Set(deTopo(GUIAO).map((n) => n.nome));
    for (const n of ['el', 'esc', 'comAcao', 'ligarA', 'ic', 'ICONES', 'avisar', 'vazioHtml', 'esperaHtml', 'falha', 'cabecalho', 'marcarErro',
      'marcarEndereco', 'travarPagina', 'ACOES', 'avisoN', 'formAberto']) {
      assert.ok(doGuiao.has(n), 'o guião declara ' + n);
    }
    assert.match(codigo, /typeof objgPintar === 'function'/, 'o grafo só se chama se existir');
  });

  test('as ações registadas começam por obj (não objg), e todas as que o HTML chama existem; objAbrirPasso é daqui', () => {
    const cx = caixa();
    const registadas = Object.keys(cx.ctx.ACOES);
    assert.ok(registadas.length >= 15, 'controlo: registou as ações');
    assert.deepEqual(registadas.filter((n) => !/^obj(?!g)[A-Z]/.test(n)), []);
    assert.ok(registadas.includes('objAbrirPasso'), 'a ação dos nós do grafo');
    const doGuiao = new Set([...GUIAO.matchAll(/^ {2}(\w+): function/gm)].map((m) => m[1]));
    assert.ok(doGuiao.has('fecharDialogo') && doGuiao.has('fecharAviso'), 'controlo: leu as do guião');
    const chamadas = new Set([...ECRAS.matchAll(/comAcao\('(\w+)'/g), ...ECRAS.matchAll(/ligarA\('(?:enter|mudar)', '(\w+)'/g),
      ...ECRAS.matchAll(/objCampoHtml\([^\n]*'(obj[A-Z]\w+)'\)/g)].map((m) => m[1]));
    assert.ok(chamadas.size > 12, 'controlo: achou as chamadas');
    assert.deepEqual([...chamadas].filter((n) => !registadas.includes(n) && !doGuiao.has(n)), []);
    assert.deepEqual(Object.keys(cx.ctx.ICONES).filter((n) => !/^obj[A-Z]/.test(n)), [], 'os desenhos novos também são obj');
  });

  test('cada função tem o comentário com Recebe (quando recebe) e Devolve', () => {
    const linhas = ECRAS.split('\n');
    const sem = [];
    let n = 0;
    linhas.forEach((l, i) => {
      if (!/^function \w+\(/.test(l)) return;
      n++;
      let doc = '', j = i - 1;
      if (/\*\/\s*$/.test(linhas[j] || '')) { while (j >= 0 && !/^\s*\/\*/.test(linhas[j])) doc = linhas[j--] + '\n' + doc; doc = (linhas[j] || '') + '\n' + doc; }
      else while (j >= 0 && /^\s*\/\//.test(linhas[j])) doc = linhas[j--] + '\n' + doc;
      if (!/Devolve:/.test(doc) || (!/\(\s*\)/.test(l) && !/Recebe:/.test(doc))) sem.push(l);
    });
    assert.ok(n > 50, 'controlo: achou as funções');
    assert.deepEqual(sem, []);
  });
});

describe('o CSS dos ecrãs', () => {
  test('o /equipa/objetivos.css serve os estilos inteiros; nenhum :hover fora de @media(hover:hover) and (pointer:fine)', async () => {
    const css = await recursoDePagina('/equipa/objetivos.css', 'GET', async () => false);
    assert.equal(await css.text(), CSS_OBJETIVOS);
    let fora = CSS_ECRAS;
    const portao = '@media(hover:hover) and (pointer:fine){';
    let i;
    while ((i = fora.indexOf(portao)) > -1) {
      let n = 0, j = i + portao.length - 1;
      for (; j < fora.length; j++) { if (fora[j] === '{') n++; else if (fora[j] === '}' && --n === 0) break; }
      fora = fora.slice(0, i) + fora.slice(j + 1);
    }
    assert.ok(fora.length < CSS_ECRAS.length, 'controlo: o portão existe');
    assert.doesNotMatch(fora, /:hover/);
  });

  test('as cores só por tokens, as regras só de classes obj-, as durações por token e o menos movimento respeitado', () => {
    const s = CSS_ECRAS.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(s, /#[0-9a-f]{3,8}\b/i);
    assert.doesNotMatch(s, /\b(?:rgba?|hsla?|hwb|lab|lch|oklch|oklab)\(/i);
    assert.doesNotMatch(s, /:\s*(?:white|black|red|green|blue|gray|grey|orange|yellow|purple)\b/i);
    assert.doesNotMatch(s, /:root/);
    assert.match(s, /var\(--accent\)/, 'controlo: usa os tokens');
    const maus = [];
    for (const m of s.matchAll(/([^{}]+)\{/g)) {
      const sel = m[1].trim();
      if (/^@|^(?:from|to|\d+%)$/.test(sel)) continue;
      for (const x of sel.split(',')) if (!/\.obj-/.test(x)) maus.push(x.trim());
    }
    assert.deepEqual(maus, []);
    assert.doesNotMatch(s, /transition:\s*all\b/);
    assert.doesNotMatch(s, /(?:transition|animation)[^;{}]*\b\d*\.?\d+m?s\b/);
    assert.match(s, /@media\(prefers-reduced-motion:reduce\)/);
  });

  test('a caixa do feito e as linhas medem 44px ou mais, e o feito e o escolhido mudam a cor da frente', () => {
    const s = CSS_ECRAS.replace(/\/\*[\s\S]*?\*\//g, '');
    const px = (sel, prop) => Number((new RegExp(sel.replace(/[.[\]"=]/g, '\\$&') + '\\{[^}]*' + prop + ':(\\d+)px').exec(s) || [])[1]);
    assert.ok(px('.obj-feito', 'width') >= 44 && px('.obj-feito', 'min-height') >= 44, 'a caixa do feito');
    assert.ok(px('.obj-passo-abrir', 'min-height') >= 44 && px('.obj-seg-b', 'min-height') >= 44 && px('.obj-chip', 'min-height') >= 44);
    assert.ok(px('.btn.sm.obj-voltar', 'min-height') >= 44, 'o Voltar ganha ao .btn.sm (36px)');
    assert.ok(px('.obj-anular', 'min-height') >= 44, 'o Anular do aviso');
    assert.match(s, /\.obj-feito\[aria-checked="true"\] \.obj-caixa\{[^}]*color:var\(--in\)/, 'o visto na cor da frente');
    assert.match(s, /\.obj-seg-b\[aria-pressed="true"\]\{[^}]*color:var\(--accent-text\)/, 'o escolhido na letra');
  });
});

describe('as regras copiadas da lib dão o mesmo que a lib', () => {
  const cx = caixa();
  test('objEstadoDoPasso é o estadoDoPasso em todos os casos', () => {
    const dias = [null, '2026-12-01', '2026-12-10', '2026-12-11', '2026-12-12', '2027-01-01'];
    let n = 0;
    for (const feito of [null, 0, 1700000000000]) for (const inicio of dias) for (const fim of dias) for (const hoje of ['2026-12-11', '2027-02-01']) {
      const p = { feito_at: feito, inicio, fim };
      assert.equal(cx.ctx.objEstadoDoPasso(p, hoje), estadoDoPasso(p, hoje), JSON.stringify([p, hoje]));
      n++;
    }
    assert.ok(n > 200);
  });

  test('objDiaValido é o diaValido, e objSomarDias o somarDias', () => {
    const casos = ['2026-12-11', '2024-02-29', '2025-02-29', '2026-13-01', '2026-00-10', '2026-1-01', ' 2026-12-11', '2026-12-11T00:00',
      '', null, undefined, 20261211, {}, '2026-04-31', '9999-12-31', '0000-01-01'];
    for (const v of casos) assert.equal(cx.ctx.objDiaValido(v), diaValido(v), String(v));
    for (const [d, k] of [['2026-12-11', 7], ['2026-12-28', 7], ['2024-02-28', 1], ['2026-03-29', 1], ['2026-10-25', -1], ['2026-01-01', -1]]) {
      assert.equal(cx.ctx.objSomarDias(d, k), somarDias(d, k), d + ' ' + k);
    }
  });
});

describe('as datas com que um passo novo abre', () => {
  const { ctx } = caixa();
  const sug = (fins, o) => js(ctx.objDatasSugeridas(fins, o));
  test('sem dependências: hoje e uma semana depois; o início do pai se for depois de hoje', () => {
    assert.deepEqual(sug([], { hoje: HOJE, dataAlvo: '2027-03-01' }), { inicio: '2026-12-11', fim: '2026-12-18' });
    assert.deepEqual(sug([], { hoje: HOJE, inicioPai: '2027-01-04', fimPai: '2027-02-01', dataAlvo: '2027-03-01' }), { inicio: '2027-01-04', fim: '2027-01-11' });
  });
  test('com dependências: o dia a seguir ao fim mais tardio delas', () => {
    assert.deepEqual(sug(['2026-12-20', '2027-01-10', ''], { hoje: HOJE, dataAlvo: '2027-03-01' }), { inicio: '2027-01-11', fim: '2027-01-18' });
  });
  test('nunca passa o fim do pai nem a data-alvo', () => {
    assert.deepEqual(sug([], { hoje: HOJE, fimPai: '2026-12-14', dataAlvo: '2027-03-01' }), { inicio: '2026-12-11', fim: '2026-12-14' });
    assert.deepEqual(sug(['2027-02-27'], { hoje: HOJE, dataAlvo: '2027-03-01' }), { inicio: '2027-02-28', fim: '2027-03-01' });
    assert.deepEqual(sug(['2027-03-05'], { hoje: HOJE, dataAlvo: '2027-03-01' }), { inicio: '2027-03-01', fim: '2027-03-01' });
  });
});

describe('a lista', () => {
  const resumo = (id, titulo, mais = {}) => ({ id, titulo, descricao: '', data_alvo: null, dono: { id: 'd1', nome: 'Dina' }, pedido: null,
    progresso: { feitos: 0, total: 0 }, atrasados: 0, passos: 0, created_at: 1, updated_at: 1, ...mais });

  test('vazia: «Ainda não tens objetivos.» com «Novo objetivo», e o endereço #objetivos', async () => {
    const cx = caixa({ api: () => ({ status: 200, json: { objetivos: [], eu: { id: 'd1', master: false } } }) });
    cx.ctx.verObjetivos('');
    assert.match(cx.el('conteudo').innerHTML, /À espera do servidor/, 'primeiro a espera');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML;
    assert.match(h, /Ainda não tens objetivos\./);
    assert.equal((h.match(/data-acao="objNovo"/g) || []).length, 1, 'um «Novo objetivo» só, o do vazio');
    assert.deepEqual(cx.enderecos, ['objetivos']);
    assert.equal(cx.pedidos[0].url, '/api/equipa/objetivos');
  });

  test('com objetivos: título, data-alvo à portuguesa, «3 de 6 passos» com a barra, «À espera do Claude» e os atrasados; um só não abre sozinho', async () => {
    const lista = [
      resumo('o1', 'Lançar <no> iOS', { data_alvo: '2027-03-01', progresso: { feitos: 3, total: 6 }, atrasados: 2 }),
      resumo('o2', 'Rever os guias', { pedido: { at: 1, nota: '' } }),
    ];
    const cx = caixa({ api: () => ({ status: 200, json: { objetivos: lista, eu: { id: 'd1', master: false } } }) });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML, t = texto(h);
    assert.match(t, /Lançar <no> iOS/);
    assert.doesNotMatch(h, /<no>/, 'o título vai escapado');
    assert.match(t, /Até 01\/03\/2027/);
    assert.doesNotMatch(t, /\d{4}-\d{2}-\d{2}/, 'nenhuma data ISO à vista');
    assert.match(t, /3 de 6 passos/);
    assert.match(h, /<progress class="obj-barra" max="6" value="3"/);
    assert.match(t, /2 atrasados/);
    assert.match(t, /À espera do Claude/);
    assert.match(t, /Ainda sem passos/);
    assert.match(t, /Sem data para o atingir/);
    assert.match(h, /data-acao="objIr" data-arg="o1"/);
    assert.match(h, /data-acao="objNovo"/, 'o «Novo objetivo» no cabeçalho');
    // um objetivo só continua a ser uma lista: nunca abre sozinho
    const um = caixa({ api: () => ({ status: 200, json: { objetivos: [lista[0]], eu: { id: 'd1', master: false } } }) });
    um.ctx.verObjetivos('');
    await um.esperar();
    assert.equal(um.pedidos.length, 1, 'não foi ler o objetivo');
    assert.deepEqual(um.enderecos, ['objetivos']);
    assert.match(um.el('conteudo').innerHTML, /data-acao="objIr" data-arg="o1"/);
  });

  test('o master vê os dos outros, por pessoa, com «Os meus» primeiro', async () => {
    const lista = [
      resumo('o9', 'Do Rui', { dono: { id: 'r1', nome: 'Rui' } }),
      resumo('o1', 'Meu', { dono: { id: 'm1', nome: 'Mestre' } }),
      resumo('o8', 'Da Ana', { dono: { id: 'a1', nome: 'Ana' } }),
    ];
    const cx = caixa({ eu: { discordId: 'm1', nome: 'Mestre', master: true }, api: () => ({ status: 200, json: { objetivos: lista, eu: { id: 'm1', master: true } } }) });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    const t = texto(cx.el('conteudo').innerHTML);
    const i = (s) => t.indexOf(s);
    assert.ok(i('Os meus') > -1 && i('Os meus') < i('Meu') && i('Meu') < i('Ana') && i('Ana') < i('Da Ana') && i('Da Ana') < i('Rui'), t);
  });

  test('a leitura que falha cai no falha do guião, com o Tentar outra vez da lista', async () => {
    const cx = caixa({ api: () => ({ status: 500, json: { error: 'A base não respondeu.' } }) });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    assert.deepEqual(js(cx.falhas), [{ msg: 'A base não respondeu.', acao: 'objTentar', args: [''] }]);
  });
});

describe('o objetivo', () => {
  test('sem passos e sem pedido: «Pedir o roadmap ao Claude» e «Adicionar um passo»; o ⋯ e o Voltar para a lista', async () => {
    const obj = objetivo({ passos: [], ligacoes: [], progresso: { feitos: 0, total: 0 }, atrasados: 0 });
    const cx = caixa({ api: apiDe(obj) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML, t = texto(h);
    assert.match(t, /Pedir o roadmap ao Claude/);
    assert.match(t, /Adicionar um passo/);
    assert.match(h, /data-acao="objMenu" data-arg="objetivo" data-arg2="o1"/);
    assert.match(h, /data-acao="objIr" data-arg=""/, 'o Voltar sobe à lista');
    assert.match(t, /Até 01\/03\/2027/);
    assert.match(t, /A app na App Store\./);
    assert.deepEqual(cx.enderecos, ['objetivos/o1']);
  });

  test('com o pedido aberto: «À espera do Claude», a explicação e «Cancelar o pedido», sem o «Pedir»', async () => {
    const obj = objetivo({ passos: [], ligacoes: [], pedido: { at: 1, nota: 'Foca no <marketing>.' } });
    const cx = caixa({ api: apiDe(obj, (m, u) => (m === 'DELETE' && u === '/api/equipa/objetivos/o1/pedido' ? { status: 200, json: { objetivo: { ...obj, pedido: null } } } : undefined)) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML, t = texto(h);
    assert.match(t, /À espera do Claude/);
    assert.match(t, /O Claude escreve o roadmap na próxima vez que tratar dos pedidos\./);
    assert.match(t, /Foca no <marketing>\./);
    assert.doesNotMatch(h, /objPedirRoadmap/);
    agir(cx, 'objCancelarPedido', '');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'DELETE', url: '/api/equipa/objetivos/o1/pedido', corpo: undefined });
    assert.match(texto(cx.el('conteudo').innerHTML), /Pedir o roadmap ao Claude/, 'cancelado, volta o «Pedir»');
  });

  test('sem o pedaço do grafo, os passos de cima mostram-se em Lista, sem a escolha', async () => {
    const cx = caixa({ api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML, t = texto(h);
    assert.doesNotMatch(h, /objVista/);
    assert.match(h, /class="obj-passos"/);
    assert.ok(t.indexOf('Pesquisa') < t.indexOf('Desenho') && t.indexOf('Desenho') < t.indexOf('Programar'), 'pela posição');
    assert.doesNotMatch(t, /Ecrã inicial/, 'só os de cima');
    assert.match(h, /data-acao="objFeito" data-arg="a" data-arg2="0"/, 'o feito desmarca');
    assert.match(h, /role="checkbox" aria-checked="true"/);
    assert.match(t, /Depois de «Pesquisa» e «Desenho»/);
    assert.match(t, /1 de 2 subpassos/);
    assert.match(t, /Atrasado/);
    assert.match(t, /Adicionar um passo/);
  });

  test('com o grafo: chama o objgPintar com os passos de cima e o estado, as ligações entre eles e a data-alvo do objetivo', async () => {
    const cx = caixa({ grafo: true, api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    assert.match(cx.el('conteudo').innerHTML, /id="objGrafo"/);
    const g = cx.grafos.at(-1);
    assert.deepEqual(g.passos.map((p) => [p.id, p.estado]), [['a', 'feito'], ['b', 'atrasado'], ['c', 'a-decorrer']]);
    assert.deepEqual(g.ligacoes, [{ passo_id: 'c', depende_de: 'a' }, { passo_id: 'c', depende_de: 'b' }]);
    assert.deepEqual(g.opcoes, { dataAlvo: '2027-03-01', rotuloAlvo: 'Lançar no iOS', hoje: HOJE, chave: 'obj:o1' });
  });

  test('cada objetivo tem o seu grafo: abrir outro pinta os passos e a chave dele', async () => {
    const outro = objetivo({ id: 'o2', titulo: 'Rever os guias', data_alvo: null, passos: [objetivo().passos[0]], ligacoes: [] });
    const cx = caixa({ grafo: true, api: (m, u) => ({ status: 200, json: { objetivo: u.endsWith('/o2') ? outro : objetivo() } }) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    cx.ctx.verObjetivos('o2');
    await cx.esperar();
    assert.deepEqual(cx.grafos.map((g) => [g.opcoes.chave, g.passos.length, g.opcoes.dataAlvo]), [['obj:o1', 3, '2027-03-01'], ['obj:o2', 1, null]]);
  });

  test('a escolha Grafo ou Lista fica no aparelho e é a mesma no passo', async () => {
    const cx = caixa({ grafo: true, api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    assert.match(cx.el('conteudo').innerHTML, /data-acao="objVista" data-arg="grafo"[^>]*>|aria-pressed="true" data-acao="objVista" data-arg="grafo"/);
    agir(cx, 'objVista', 'lista');
    assert.equal(cx.guardado.get('eq_obj_vista'), 'lista');
    assert.match(cx.el('conteudo').innerHTML, /class="obj-passos"/);
    agir(cx, 'objAbrirPasso', 'b');
    assert.match(cx.el('conteudo').innerHTML, /class="obj-passos"/, 'o passo abre em Lista também');
    assert.doesNotMatch(cx.el('conteudo').innerHTML, /id="objGrafo"/);
    const outra = caixa({ grafo: true, vista: 'lista', api: apiDe(objetivo()) });
    outra.ctx.verObjetivos('o1/b');
    await outra.esperar();
    assert.equal(outra.grafos.length, 0, 'lida do aparelho, a Lista à partida');
  });

  test('um objetivo que não existe (404) diz isso com o caminho de volta, sem o Tentar outra vez', async () => {
    const cx = caixa({ api: () => ({ status: 404, json: { error: 'Esse objetivo não existe.' } }) });
    cx.ctx.verObjetivos('zz');
    await cx.esperar();
    assert.match(texto(cx.el('conteudo').innerHTML), /Esse objetivo não existe\./);
    assert.match(cx.el('conteudo').innerHTML, /data-acao="objIr" data-arg=""/);
    assert.equal(cx.falhas.length, 0);
  });
});

describe('o passo aberto', () => {
  test('abre pelo endereço, marca-o, mostra a nota, as datas, o estado e os subpassos; o Voltar sobe ao objetivo', async () => {
    const cx = caixa({ api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1/b');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML, t = texto(h);
    assert.deepEqual(cx.enderecos, ['objetivos/o1/b']);
    assert.match(t, /Os ecrãs <todos>\./);
    assert.doesNotMatch(h, /<todos>/);
    assert.match(t, /21\/11\/2026 a 05\/12\/2026/);
    assert.match(t, /Atrasado/);
    assert.match(t, /Marcar como feito/);
    assert.match(t, /Ecrã inicial/);
    assert.match(t, /Adicionar um subpasso/);
    assert.doesNotMatch(h, /objPedirDetalhe/, 'com subpassos não se pede o detalhe');
    assert.match(h, /data-acao="objAbrirPasso" data-arg=""[^>]*>.*Lançar no iOS/, 'o Voltar leva o nome do objetivo');
    assert.match(h, /data-acao="objMenu" data-arg="passo" data-arg2="b"/);
  });

  test('o Voltar sobe um nível: do neto ao filho, do filho ao passo, do passo ao objetivo, do objetivo à lista', async () => {
    const cx = caixa({ api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1/b2x');
    await cx.esperar();
    const voltar = () => (/data-acao="(objAbrirPasso|objIr)" data-arg="([^"]*)"[^>]*><svg[^>]*><\/svg><span class="obj-voltar-txt">/.exec(cx.el('conteudo').innerHTML) || []).slice(1);
    assert.deepEqual(voltar(), ['objAbrirPasso', 'b2']);
    agir(cx, 'objAbrirPasso', 'b2');
    assert.deepEqual(voltar(), ['objAbrirPasso', 'b']);
    agir(cx, 'objAbrirPasso', 'b');
    assert.deepEqual(voltar(), ['objAbrirPasso', '']);
    agir(cx, 'objAbrirPasso', '');
    assert.deepEqual(voltar(), ['objIr', '']);
    assert.deepEqual(cx.enderecos, ['objetivos/o1/b2x', 'objetivos/o1/b2', 'objetivos/o1/b', 'objetivos/o1']);
    assert.equal(cx.pedidos.length, 1, 'subir e descer usa o objetivo em memória');
  });

  test('num subnível, o grafo recebe como data-alvo o fim do passo pai e o título dele no nó do fim', async () => {
    const cx = caixa({ grafo: true, api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1/b');
    await cx.esperar();
    const g = cx.grafos.at(-1);
    assert.deepEqual(g.passos.map((p) => p.id), ['b1', 'b2']);
    assert.deepEqual(g.ligacoes, [{ passo_id: 'b2', depende_de: 'b1' }]);
    assert.deepEqual(g.opcoes, { dataAlvo: '2026-12-05', rotuloAlvo: 'Desenho', hoje: HOJE, chave: 'obj:o1:b' });
  });

  test('«Pedir o detalhe ao Claude» só sem subpassos e abaixo do nível 4; com o pedido, a espera e o Cancelar', async () => {
    const base = objetivo();
    const p = (id, pai, extra = {}) => ({ ...base.passos[0], id, pai_id: pai, titulo: 'N' + id, feito_at: null, ...extra });
    const obj = { ...base, passos: [...base.passos, p('n4', 'b2x'), p('c1', 'c', { detalhe_pedido: { at: 1, nota: '' } })] };
    const cx = caixa({ api: apiDe(obj) });
    cx.ctx.verObjetivos('o1/a');
    await cx.esperar();
    assert.match(cx.el('conteudo').innerHTML, /data-acao="objPedirDetalhe" data-arg="a"/, 'sem subpassos, no nível 1');
    agir(cx, 'objAbrirPasso', 'b2x');
    assert.match(cx.el('conteudo').innerHTML, /data-acao="objNovoPasso" data-arg="b2x"/, 'o nível 3 tem filhos');
    agir(cx, 'objAbrirPasso', 'n4');
    const h4 = cx.el('conteudo').innerHTML;
    assert.doesNotMatch(h4, /objPedirDetalhe|objNovoPasso/, 'o nível 4 não leva subpassos');
    assert.match(texto(h4), /último nível/);
    agir(cx, 'objAbrirPasso', 'c1');
    const hc = texto(cx.el('conteudo').innerHTML);
    assert.match(hc, /À espera do Claude/);
    assert.match(hc, /O Claude escreve os subpassos na próxima vez que tratar dos pedidos\./);
    assert.match(cx.el('conteudo').innerHTML, /data-acao="objCancelarPedido" data-arg="c1"/);
    assert.doesNotMatch(cx.el('conteudo').innerHTML, /objPedirDetalhe/);
  });

  test('«Marcar como feito» e «Desmarcar» mandam o feito e mudam logo no ecrã; uma recusa volta atrás com o aviso', async () => {
    let recusar = false;
    const obj = objetivo();
    const cx = caixa({ api: apiDe(obj, (m, u, c) => {
      if (m !== 'PATCH') return undefined;
      if (recusar) return { status: 404, json: { error: 'Esse objetivo não existe.' } };
      const novo = objetivo();
      novo.passos.find((x) => x.id === 'b').feito_at = c.feito ? 5 : null;
      return { status: 200, json: { objetivo: novo } };
    }) });
    cx.ctx.verObjetivos('o1/b');
    await cx.esperar();
    agir(cx, 'objFeito', 'b', '1');
    assert.match(texto(cx.el('conteudo').innerHTML), /Desmarcar/, 'logo, antes da resposta');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'PATCH', url: '/api/equipa/objetivos/o1/passos/b', corpo: { feito: true } });
    agir(cx, 'objFeito', 'b', '0');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1).corpo, { feito: false });
    recusar = true;
    agir(cx, 'objFeito', 'b', '1');
    await cx.esperar();
    assert.match(texto(cx.el('conteudo').innerHTML), /Marcar como feito/, 'voltou atrás');
    assert.deepEqual(cx.avisos.at(-1), { t: 'Esse objetivo não existe.', tipo: 'erro' });
  });
  test('dois feitos seguidos: a resposta do primeiro não apaga o segundo, que ainda espera pelo servidor', async () => {
    const pendentes = [], servidor = objetivo();
    const cx = caixa({ api: apiDe(servidor, (m, u, c) => {
      if (m !== 'PATCH') return undefined;
      servidor.passos.find((x) => u.endsWith('/' + x.id)).feito_at = c.feito ? 5 : null;
      return { status: 200, json: { objetivo: JSON.parse(JSON.stringify(servidor)) } };
    }) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    const fetchReal = cx.ctx.fetch;
    cx.ctx.fetch = (url, op) => (op && op.method === 'PATCH' ? new Promise((r) => pendentes.push(() => r(fetchReal(url, op)))) : fetchReal(url, op));
    agir(cx, 'objFeito', 'c', '1');
    agir(cx, 'objFeito', 'b', '1');
    agir(cx, 'objFeito', 'c', '0');
    assert.equal(pendentes.length, 2, 'o segundo toque no mesmo passo não sai');
    pendentes[0]();
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML;
    assert.match(h, /data-acao="objFeito" data-arg="b" data-arg2="0"/, 'o b continua marcado');
    assert.match(h, /data-acao="objFeito" data-arg="c" data-arg2="0"/, 'e o c, que o servidor marcou');
  });
});

describe('os formulários', () => {
  test('o passo novo com data-alvo: Início e Fim obrigatórios e preenchidos; o título em falta fica ao lado do campo, sem ir ao servidor', async () => {
    const cx = caixa({ api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objNovoPasso', '');
    const html = cx.el('dialogo').innerHTML;
    assert.equal(cx.el('dialogo').open, true);
    assert.match(html, /Início <span class="req">\*<\/span>/);
    assert.match(html, /Fim <span class="req">\*<\/span>/);
    assert.match(html, /Título <span class="req">\*<\/span>/);
    assert.match(html, /placeholder="Opcional"/);
    const v = semear(cx);
    assert.equal(v['objF-inicio'], HOJE);
    assert.equal(v['objF-fim'], '2026-12-18');
    assert.deepEqual(Object.keys(v).filter((k) => k.startsWith('objF-dep-')), ['objF-dep-a', 'objF-dep-b', 'objF-dep-c'], 'os chips são os irmãos');
    const antes = cx.pedidos.length;
    agir(cx, 'objConfirmar');
    assert.equal(cx.el('objF-tituloErro').textContent, 'Escreve o título.');
    assert.equal(cx.el('objF-titulo').getAttribute('aria-invalid'), 'true');
    assert.equal(cx.pedidos.length, antes, 'não foi ao servidor');
  });

  test('escolher uma dependência leva o início ao dia a seguir ao fim dela, enquanto não se mexe nas datas', async () => {
    const cx = caixa({ api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objNovoPasso', '');
    semear(cx);
    cx.el('objF-dep-c').checked = true;
    agir(cx, 'objDepende');
    assert.equal(cx.el('objF-inicio').value, '2027-02-02');
    assert.equal(cx.el('objF-fim').value, '2027-02-09');
    agir(cx, 'objDataMexida');
    cx.el('objF-dep-c').checked = false;
    agir(cx, 'objDepende');
    assert.equal(cx.el('objF-inicio').value, '2027-02-02', 'depois de mexer nas datas, ficam');
  });

  test('o subpasso abre dentro das datas do pai, e o «Depende de» só tem os irmãos dele', async () => {
    const cx = caixa({ api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1/b');
    await cx.esperar();
    agir(cx, 'objNovoPasso', 'b');
    const v = semear(cx);
    assert.deepEqual(Object.keys(v).filter((k) => k.startsWith('objF-dep-')), ['objF-dep-b1', 'objF-dep-b2']);
    assert.equal(v['objF-fim'], '2026-12-05', 'não passa o fim do pai');
    assert.match(texto(cx.el('dialogo').innerHTML), /Em «Desenho»\./);
  });

  test('o fim antes do início fica ao lado do Fim; a recusa do servidor ({error, campo}) também, e a janela fica aberta', async () => {
    let corpoMandado = null;
    const cx = caixa({ api: apiDe(objetivo(), (m, u, c) => {
      if (m === 'POST' && u === '/api/equipa/objetivos/o1/passos') { corpoMandado = c; return { status: 400, json: { error: 'Assim fica um ciclo.', campo: 'depende' } }; }
      return undefined;
    }) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objNovoPasso', '');
    semear(cx);
    cx.el('objF-titulo').value = 'Testar';
    cx.el('objF-inicio').value = '2027-01-10';
    cx.el('objF-fim').value = '2027-01-01';
    agir(cx, 'objConfirmar');
    assert.equal(cx.el('objF-fimErro').textContent, 'O fim não pode vir antes do início.');
    cx.el('objF-fim').value = '2027-01-20';
    cx.el('objF-dep-a').checked = true;
    agir(cx, 'objConfirmar');
    await cx.esperar();
    assert.deepEqual(corpoMandado, { pai_id: null, titulo: 'Testar', nota: '', inicio: '2027-01-10', fim: '2027-01-20', depende: ['a'] });
    assert.equal(cx.el('objF-dependeErro').textContent, 'Assim fica um ciclo.');
    assert.equal(cx.el('dialogo').open, true);
    assert.equal(cx.el('objFOk').disabled, false, 'o botão volta');
  });

  test('editar um passo manda só o que mudou e fecha a janela', async () => {
    const cx = caixa({ api: apiDe(objetivo()) });
    cx.ctx.verObjetivos('o1/c');
    await cx.esperar();
    agir(cx, 'objMenu', 'passo', 'c');
    assert.match(texto(cx.el('dialogo').innerHTML), /Editar Remover/);
    agir(cx, 'objEditar', 'passo', 'c');
    const v = semear(cx);
    assert.equal(v['objF-dep-a'], 'a');
    assert.equal(cx.el('objF-dep-a').checked, true);
    cx.el('objF-titulo').value = 'Programar tudo';
    agir(cx, 'objConfirmar');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'PATCH', url: '/api/equipa/objetivos/o1/passos/c', corpo: { titulo: 'Programar tudo' } });
    assert.equal(cx.el('dialogo').open, false);
    assert.equal(cx.el('dialogo').innerHTML, '', 'fechada, esvazia-se');
  });

  test('o objetivo novo: Título obrigatório, «O que queres atingir» e a data opcionais; vai ao servidor e abre-se o novo', async () => {
    const novo = objetivo({ id: 'o7', titulo: 'Novo', passos: [], ligacoes: [] });
    const cx = caixa({ api: (m, u) => (m === 'POST' ? { status: 201, json: { objetivo: novo } } : { status: 200, json: { objetivos: [], eu: { id: 'd1', master: false } } }) });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    agir(cx, 'objNovo');
    const html = cx.el('dialogo').innerHTML;
    assert.match(html, /Título <span class="req">\*<\/span>/);
    assert.match(html, /O que queres atingir<\/label>/);
    assert.match(html, /Data para o atingir<\/label>/);
    assert.match(html, /type="date"/);
    semear(cx);
    cx.el('objF-data_alvo').value = '2020-01-01';
    cx.el('objF-titulo').value = 'Novo';
    agir(cx, 'objConfirmar');
    assert.match(cx.el('objF-data_alvoErro').textContent, /já passou/);
    cx.el('objF-data_alvo').value = '';
    agir(cx, 'objConfirmar');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'POST', url: '/api/equipa/objetivos', corpo: { titulo: 'Novo', descricao: '', data_alvo: null } });
    assert.doesNotMatch(html, /etiqueta/i, 'as etiquetas não estão no formulário: adicionam-se no objetivo aberto');
    assert.equal(cx.enderecos.at(-1), 'objetivos/o7');
    assert.match(texto(cx.el('conteudo').innerHTML), /Pedir o roadmap ao Claude/);
  });

  test('pedir o roadmap leva «O que o Claude deve saber» (opcional) e passa à espera', async () => {
    const obj = objetivo({ passos: [], ligacoes: [] });
    const cx = caixa({ api: apiDe(obj, (m, u, c) => (m === 'POST' && u.endsWith('/pedido') ? { status: 200, json: { objetivo: { ...obj, pedido: { at: 1, nota: c.nota } } } } : undefined)) });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objPedirRoadmap');
    assert.match(cx.el('dialogo').innerHTML, /O que o Claude deve saber<\/label>/);
    semear(cx);
    cx.el('objF-nota').value = 'Começa pelo Android.';
    agir(cx, 'objConfirmar');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'POST', url: '/api/equipa/objetivos/o1/pedido', corpo: { nota: 'Começa pelo Android.' } });
    assert.match(texto(cx.el('conteudo').innerHTML), /À espera do Claude/);
  });
  test('adicionar o primeiro subpasso mostra o que a resposta traz: o pedido do detalhe fechado pelo servidor', async () => {
    const base = objetivo();
    const c1 = { ...base.passos[2], id: 'c1', pai_id: 'c', titulo: 'Base', detalhe_pedido: { at: 1, nota: '' } };
    const antes = { ...base, passos: [...base.passos, c1] };
    const depois = JSON.parse(JSON.stringify(antes));
    depois.passos.find((x) => x.id === 'c1').detalhe_pedido = null;
    depois.passos.push({ ...c1, id: 'c1a', pai_id: 'c1', titulo: 'Primeiro subpasso', detalhe_pedido: null });
    const cx = caixa({ api: apiDe(antes, (m) => (m === 'POST' ? { status: 201, json: { objetivo: depois, passo: 'c1a' } } : undefined)) });
    cx.ctx.verObjetivos('o1/c1');
    await cx.esperar();
    assert.match(texto(cx.el('conteudo').innerHTML), /À espera do Claude/);
    agir(cx, 'objNovoPasso', 'c1');
    semear(cx);
    cx.el('objF-titulo').value = 'Primeiro subpasso';
    agir(cx, 'objConfirmar');
    await cx.esperar();
    const t = texto(cx.el('conteudo').innerHTML);
    assert.doesNotMatch(t, /À espera do Claude/, 'o pedido fechou, como a resposta diz');
    assert.match(t, /Primeiro subpasso/);
  });

});

describe('remover, com o Anular', () => {
  test('remover um passo aberto sobe ao pai, e o aviso traz o Anular, que o repõe', async () => {
    const obj = objetivo();
    const sem = { ...obj, passos: obj.passos.filter((p) => !['b', 'b1', 'b2', 'b2x'].includes(p.id)), ligacoes: [{ passo_id: 'c', depende_de: 'a' }] };
    const cx = caixa({ api: apiDe(obj, (m, u) => {
      if (m === 'DELETE') return { status: 200, json: { objetivo: sem, removidos: 4, removido_at: 9 } };
      if (m === 'POST' && u.endsWith('/repor')) return { status: 200, json: { objetivo: obj } };
      return undefined;
    }) });
    cx.ctx.verObjetivos('o1/b2');
    await cx.esperar();
    agir(cx, 'objRemover', 'passo', 'b');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'DELETE', url: '/api/equipa/objetivos/o1/passos/b', corpo: undefined });
    assert.equal(cx.enderecos.at(-1), 'objetivos/o1', 'o b2 saiu com o b: sobe ao objetivo');
    assert.doesNotMatch(texto(cx.el('conteudo').innerHTML), /Desenho/);
    const aviso = cx.el('aviso').innerHTML;
    assert.match(texto(aviso), /Passo removido, com 3 subpassos\./);
    assert.match(aviso, /class="obj-anular" data-acao="objRepor" data-arg="passo" data-arg2="b" data-arg3="o1"/);
    agir(cx, 'objRepor', 'passo', 'b', 'o1');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'POST', url: '/api/equipa/objetivos/o1/passos/b/repor', corpo: {} });
    assert.match(texto(cx.el('conteudo').innerHTML), /Desenho/);
    assert.equal(cx.avisos.at(-1).t, 'Passo reposto.');
  });

  test('remover o objetivo volta à lista com o Anular, que o repõe e relê a lista', async () => {
    const obj = objetivo();
    const cx = caixa({ api: (m, u) => {
      if (m === 'DELETE') return { status: 200, json: { ok: true, removido: 'o1' } };
      if (m === 'POST') return { status: 200, json: { objetivo: obj } };
      if (u === '/api/equipa/objetivos') return { status: 200, json: { objetivos: [], eu: { id: 'd1', master: false } } };
      return { status: 200, json: { objetivo: obj } };
    } });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objRemover', 'objetivo', 'o1');
    await cx.esperar();
    assert.equal(cx.enderecos.at(-1), 'objetivos');
    assert.match(cx.el('aviso').innerHTML, /data-acao="objRepor" data-arg="objetivo" data-arg2="o1"/);
    agir(cx, 'objRepor', 'objetivo', 'o1');
    await cx.esperar();
    assert.ok(cx.pedidos.some((p) => p.metodo === 'POST' && p.url === '/api/equipa/objetivos/o1/repor'));
    assert.equal(cx.pedidos.at(-1).url, '/api/equipa/objetivos', 'relê a lista');
    assert.equal(cx.avisos.at(-1).t, 'Objetivo reposto.');
  });
});

describe('as etiquetas (KAN-556)', () => {
  const resumo = (id, titulo, etiquetas, mais = {}) => ({ id, titulo, descricao: '', data_alvo: null, etiquetas, dono: { id: 'd1', nome: 'Dina' }, pedido: null,
    progresso: { feitos: 0, total: 0 }, atrasados: 0, passos: 0, created_at: 1, updated_at: 1, ...mais });
  const LISTA = [resumo('o1', 'Lançar no iOS', ['divulgação', 'ios']), resumo('o2', 'Rever os guias', ['guias']), resumo('o3', 'Sem etiquetas', [])];
  // Recebe: mais (opcional) — o que a API devolve além da lista. Devolve: a API de exemplo com a lista e o objetivo o1.
  const api = (mais) => (m, u, c) => {
    if (m === 'GET' && u === '/api/equipa/objetivos') return { status: 200, json: { objetivos: LISTA, etiquetas: ['divulgação', 'guias', 'ios'], eu: { id: 'd1', master: false } } };
    if (mais) { const r = mais(m, u, c); if (r) return r; }
    return { status: 200, json: { objetivo: objetivo({ etiquetas: ['divulgação', 'ios'] }) } };
  };
  // Recebe: html. Devolve: os títulos dos objetivos na lista, pela ordem.
  const titulos = (html) => [...html.matchAll(/obj-linha-tit">([^<]+)</g)].map((m) => desfaz(m[1]));

  test('a cópia da normalização dá o mesmo que a lib, e o erro de uma etiqueta diz o que a lib diz', () => {
    const cx = caixa();
    for (const s of ['  Redes Sociais ', 'IOS,android', 'Divulgação', 'a\tb\nc', '', '   ', 'x'.repeat(45), 'a\u0001b', 'Ç ã']) {
      assert.equal(cx.ctx.objEtiquetaNormal(s), etiquetaNormal(s), JSON.stringify(s));
    }
    const fraseDaLib = (t, l) => { try { etiquetasValidas(l.concat([t])); return ''; } catch (e) { return e.recusa.frase; } };
    const vinte = Array.from({ length: 20 }, (_, i) => 'e' + i);
    for (const [t, l] of [['ios', []], ['x'.repeat(40), []], ['x'.repeat(41), []], ['a\u0001b', []], ['a\u202eb', []], ['a\u200bb', []], ['mais', vinte], ['e3', vinte]]) {
      assert.equal(cx.ctx.objEtiquetaErro(t, l), fraseDaLib(t, l), JSON.stringify([t, l.length]));
    }
    assert.equal(cx.ctx.objEtiquetaErro('', []), 'Escreve a etiqueta.');
  });

  // Recebe: html. Devolve: as ações e os argumentos dos botões de escolha do painel, com o aria-pressed.
  const escolhas = (html) => [...html.matchAll(/class="chip obj-fp-chip" aria-pressed="(true|false)" data-acao="(\w+)" data-arg="([^"]*)"/g)]
    .map((m) => [m[2], desfaz(m[3]), m[1] === 'true']);
  // Recebe: a caixa. Devolve: o filtro guardado na sessão do browser (ou null).
  const guardadoNaSessao = (sessao) => (sessao.has('eq_obj_filtros') ? JSON.parse(sessao.get('eq_obj_filtros')) : null);

  test('as funções puras: qualquer uma das etiquetas passa, a pesquisa só deixa o que o servidor achou, e cada ordem nos dois sentidos', () => {
    const { ctx } = caixa();
    const a = resumo('a', 'Zebra', ['ios'], { data_alvo: '2027-05-01', progresso: { feitos: 1, total: 4 }, created_at: 30 });
    const b = resumo('b', 'abelha', ['guias', 'ios'], { data_alvo: null, progresso: { feitos: 3, total: 3 }, created_at: 10 });
    const c = resumo('c', 'Ábaco 10', [], { data_alvo: '2027-01-15', progresso: { feitos: 0, total: 0 }, created_at: 20 });
    const d = resumo('d', 'Ábaco 9', ['contas'], { data_alvo: '2027-01-15', progresso: { feitos: 1, total: 2 }, created_at: 40 });
    const todos = [a, b, c, d];
    const ids = (l) => js(l).map((x) => x.id);
    const f = (etiquetas, q, ordem) => ({ q: q || '', etiquetas, ordem: ordem || 'alvo:asc' });
    assert.deepEqual(ids(ctx.objFiltrarLista(todos, f([]))), ['c', 'd', 'a', 'b'], 'a de omissão: a data-alvo, sem data no fim, o empate pela criação');
    assert.deepEqual(ids(ctx.objFiltrarLista(todos, f(['ios']))), ['a', 'b']);
    assert.deepEqual(ids(ctx.objFiltrarLista(todos, f(['contas', 'guias']))), ['d', 'b'], 'qualquer uma das escolhidas');
    assert.deepEqual(ids(ctx.objFiltrarLista(todos, f([], 'x'), { q: 'x', ids: { b: true, c: true } })), ['c', 'b'], 'a pesquisa: só os achados');
    assert.deepEqual(ids(ctx.objFiltrarLista(todos, f(['ios'], 'x'), { q: 'x', ids: { b: true, c: true } })), ['b'], 'a pesquisa e as etiquetas juntas');
    assert.deepEqual(ids(ctx.objFiltrarLista(todos, f([], 'x'), null)), ['c', 'd', 'a', 'b'], 'enquanto o servidor não responde, passa tudo');
    const ordem = (o) => ids(ctx.objOrdenar(todos, o));
    assert.deepEqual(ordem('alvo:desc'), ['a', 'c', 'd', 'b'], 'a mais distante primeiro; sem data, sempre no fim');
    assert.deepEqual(ordem('nome:asc'), ['d', 'c', 'b', 'a'], 'sem acentos nem maiúsculas a contar (Ábaco antes de abelha), e o 9 antes do 10');
    assert.deepEqual(ordem('nome:desc'), ['a', 'b', 'c', 'd']);
    assert.deepEqual(ordem('criacao:asc'), ['b', 'c', 'a', 'd']);
    assert.deepEqual(ordem('criacao:desc'), ['d', 'a', 'c', 'b']);
    assert.deepEqual(ordem('progresso:asc'), ['a', 'd', 'b', 'c'], 'a menor primeiro; sem passos, sempre no fim');
    assert.deepEqual(ordem('progresso:desc'), ['b', 'd', 'a', 'c']);
    assert.deepEqual(ordem('outra:asc'), ordem('alvo:asc'), 'uma ordem que não existe vale a de omissão');
    assert.deepEqual(ids(todos), ['a', 'b', 'c', 'd'], 'não mexe na lista que recebe');
    assert.equal(ctx.objTemFiltros(f([])), false);
    assert.equal(ctx.objTemFiltros(f([], 'x')), true);
    assert.equal(ctx.objTemFiltros(f(['ios'])), true);
  });

  test('o filtro guardado lê-se sem confiar nele: o que não serve fica vazio', () => {
    const ler = (v) => js(caixa({ sessao: new Map([['eq_obj_filtros', v]]) }).ctx.objFiltros);
    assert.deepEqual(ler(JSON.stringify({ q: '  ecrã ', etiquetas: ['ios', 'guias', 'ios', 3, ''], ordem: 'nome:desc' })),
      { q: 'ecrã', etiquetas: ['guias', 'ios'], ordem: 'nome:desc' });
    assert.deepEqual(ler(JSON.stringify({ q: 7, etiquetas: 'ios', ordem: 'apagar:asc' })), { q: '', etiquetas: [], ordem: 'alvo:asc' });
    assert.deepEqual(ler('{estragado'), { q: '', etiquetas: [], ordem: 'alvo:asc' });
    assert.equal(ler(JSON.stringify({ q: 'x'.repeat(300) })).q.length, 200);
    assert.deepEqual(js(caixa().ctx.objFiltros), { q: '', etiquetas: [], ordem: 'alvo:asc' }, 'sem o armazenamento da sessão');
  });

  test('a barra da app: a pesquisa sempre à vista e o funil ao lado, com o desenho da app; sem objetivos, só o vazio', async () => {
    const cx = caixa({ api: api(), sessao: new Map() });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML;
    assert.match(h, /<label class="procura obj-procura">[\s\S]*?<input id="objQ" type="search" placeholder="Pesquisar…"[^>]*data-enter="objPesquisar">/);
    assert.match(h, /<button type="button" class="btn so-icone obj-funil" id="objFunil" aria-expanded="false" aria-controls="objFPainel" aria-label="Filtros" data-acao="objFiltrosAlternar"><svg class="i" data-ic="objFunil">/);
    assert.match(h, /id="objFPainel" role="region" aria-labelledby="objFTit" hidden><\/div>/, 'o painel fechado, a flutuar por baixo da barra');
    assert.equal(cx.ctx.ICONES.objFunil, '<path d="M22 4H2l8 9.2V19l4 2.4v-8.2z"/>', 'o funil da app (web/app/icones.js, filter)');
    assert.ok(h.indexOf('id="objFiltros"') < h.indexOf('obj-linha-tit'), 'a barra por cima do que filtra');
    assert.doesNotMatch(h, /obj-fila/, 'sem filtro, sem a fila do filtro');
    const vazia = caixa({ api: () => ({ status: 200, json: { objetivos: [], etiquetas: [], eu: { id: 'd1', master: false } } }) });
    vazia.ctx.verObjetivos('');
    await vazia.esperar();
    assert.doesNotMatch(vazia.el('conteudo').innerHTML, /objQ|objFunil/, 'sem objetivos nenhuns não há barra');
  });

  test('tocar num selo da lista escolhe a etiqueta no filtro (várias, qualquer uma), sem ir ao servidor; o funil diz quantas', async () => {
    const sessao = new Map();
    const cx = caixa({ api: api(), sessao });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    let h = cx.el('conteudo').innerHTML;
    assert.doesNotMatch(h, /<button[^>]*obj-linha"[^>]*>(?:(?!<\/button>)[\s\S])*<button/, 'nenhum botão dentro do da linha');
    assert.match(h, /<button type="button" class="obj-etq" aria-pressed="false" aria-label="Filtrar pela etiqueta ios" data-acao="objEtqFiltro" data-arg="ios">/);
    const pedidos = cx.pedidos.length;
    agir(cx, 'objEtqFiltro', 'ios');
    h = cx.el('objCorpo').innerHTML;
    assert.equal(cx.pedidos.length, pedidos, 'filtra o que já veio');
    assert.deepEqual(titulos(h), ['Lançar no iOS']);
    assert.equal(cx.el('objFunilN').textContent, '1');
    assert.equal(cx.el('objFunil').className, 'btn so-icone obj-funil obj-funil-on');
    assert.equal(cx.el('objFunil').getAttribute('aria-label'), 'Filtros: 1 etiqueta escolhida');
    assert.match(h, /aria-pressed="true" aria-label="Deixar de filtrar pela etiqueta ios" data-acao="objEtqFiltro" data-arg="ios"/, 'tocar outra vez tira-a');
    assert.match(texto(h), /ios Limpar 1 de 3 objetivos/, 'a fila do filtro: a etiqueta, o Limpar e a conta');
    agir(cx, 'objEtqFiltro', 'guias');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Lançar no iOS', 'Rever os guias'], 'a segunda junta-se: qualquer uma das duas');
    assert.equal(cx.el('objFunilN').textContent, '2');
    assert.equal(cx.el('objFunil').getAttribute('aria-label'), 'Filtros: 2 etiquetas escolhidas');
    assert.deepEqual(guardadoNaSessao(sessao), { q: '', etiquetas: ['guias', 'ios'], ordem: 'alvo:asc' }, 'fica na sessão do browser');
    agir(cx, 'objEtqFiltroTirar', 'ios');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Rever os guias'], 'o × da fila tira só essa');
    assert.equal(cx.el('objFunil').focado > 0, true, 'e o foco vai para o funil');
    agir(cx, 'objEtqFiltro', 'guias');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Lançar no iOS', 'Rever os guias', 'Sem etiquetas']);
    assert.equal(cx.el('objFunilN').textContent, '');
    assert.equal(cx.el('objFunil').getAttribute('aria-label'), 'Filtros');
    assert.doesNotMatch(cx.el('objCorpo').innerHTML, /obj-fila/);
  });

  test('o painel do funil: as etiquetas com quantos as têm, «Ordenar por» e «Ordem», o pé com Limpar e Fechar; mexes e a lista muda logo', async () => {
    const sessao = new Map();
    const lista = [resumo('o1', 'Lançar no iOS', ['divulgação', 'ios'], { created_at: 5, progresso: { feitos: 1, total: 4 } }),
      resumo('o2', 'Rever os guias', ['guias'], { created_at: 9, progresso: { feitos: 2, total: 2 } }), resumo('o3', 'Abrir a loja', [], { created_at: 7 })];
    const cx = caixa({ sessao, api: (m, u) => (m === 'GET' && u === '/api/equipa/objetivos'
      ? { status: 200, json: { objetivos: lista, etiquetas: ['divulgação', 'guias', 'ios'], eu: { id: 'd1', master: false } } } : undefined) });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    agir(cx, 'objFiltrosAlternar');
    const p = cx.el('objFPainel');
    assert.equal(p.hidden, false);
    assert.equal(cx.el('objFunil').getAttribute('aria-expanded'), 'true');
    let t = texto(p.innerHTML);
    assert.match(t, /^ Filtros Aplicam-se ao mexer · 3 objetivos Etiquetas Com várias, ficam os objetivos que têm qualquer uma\. divulgação 1 guias 1 ios 1 Ordenar por Data-alvo Nome Criação Percentagem feita Ordem A mais próxima primeiro A mais distante primeiro Fechar $/);
    assert.deepEqual(escolhas(p.innerHTML), [
      ['objEtqFiltro', 'divulgação', false], ['objEtqFiltro', 'guias', false], ['objEtqFiltro', 'ios', false],
      ['objOrdenar', 'alvo:asc', true], ['objOrdenar', 'nome:asc', false], ['objOrdenar', 'criacao:asc', false], ['objOrdenar', 'progresso:asc', false],
      ['objOrdenar', 'alvo:asc', true], ['objOrdenar', 'alvo:desc', false]]);
    assert.doesNotMatch(p.innerHTML, /objFLimpar/, 'sem nada para limpar, sem o Limpar');
    agir(cx, 'objEtqFiltro', 'guias');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Rever os guias'], 'a lista muda logo, sem «Aplicar»');
    t = texto(p.innerHTML);
    assert.match(t, /Aplicam-se ao mexer · 1 de 3 objetivos/);
    assert.match(p.innerHTML, /<div class="obj-fp-pe"><button type="button" class="btn ghost obj-fp-limpar" id="objFLimpar" data-acao="objFiltrosLimpar">Limpar<\/button><button type="button" class="btn obj-fp-fechar" id="objFFechar" data-acao="objFiltrosFechar">Fechar<\/button><\/div>/,
      'o pé: o Limpar à esquerda e o Fechar à direita');
    agir(cx, 'objEtqFiltro', 'guias');
    agir(cx, 'objOrdenar', 'nome:asc');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Abrir a loja', 'Lançar no iOS', 'Rever os guias']);
    assert.match(texto(p.innerHTML), /Ordem De A a Z De Z a A/, 'a «Ordem» diz o que quer dizer em cada ordem');
    agir(cx, 'objOrdenar', 'nome:desc');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Rever os guias', 'Lançar no iOS', 'Abrir a loja']);
    agir(cx, 'objOrdenar', 'criacao:desc');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Rever os guias', 'Abrir a loja', 'Lançar no iOS']);
    agir(cx, 'objOrdenar', 'progresso:desc');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Rever os guias', 'Lançar no iOS', 'Abrir a loja'], 'sem passos, no fim');
    assert.equal(cx.el('objFunilN').textContent, '', 'a ordem não acende o funil: não é um filtro');
    assert.equal(guardadoNaSessao(sessao).ordem, 'progresso:desc');
    agir(cx, 'objEtqFiltro', 'ios');
    agir(cx, 'objFiltrosLimpar');
    assert.deepEqual(js(cx.ctx.objFiltros), { q: '', etiquetas: [], ordem: 'progresso:desc' }, 'o Limpar deixa a ordem, como na app');
    assert.ok(cx.el('objFFechar').focado > 0, 'o Limpar some: o foco passa ao Fechar');
    agir(cx, 'objFiltrosFechar');
    assert.equal(cx.el('objFunil').getAttribute('aria-expanded'), 'false');
    assert.ok(cx.el('objFunil').focado > 0, 'o Fechar devolve o foco ao funil');
    assert.equal(cx.tempos.at(-1).ms, 160, 'sai e só então se esconde');
    cx.tempos.at(-1).fn();
    assert.equal(p.hidden, true);
  });

  test('um toque fora do painel fecha-o (na captura), e o Esc também; um toque dentro, no funil ou na janela, não', async () => {
    const cx = caixa({ api: api() });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    const clique = cx.ouvintes.find((x) => x.tipo === 'click' && x.captura), tecla = cx.ouvintes.find((x) => x.tipo === 'keydown');
    assert.ok(clique && tecla, 'os ouvintes do document');
    const alvo = (dentro) => ({ closest: (sel) => (dentro && sel === '#objFPainel,#objFunil,#dialogo' ? {} : null) });
    agir(cx, 'objFiltrosAlternar');
    clique.fn({ target: alvo(true) });
    assert.equal(cx.ctx.objFpAberto, true);
    clique.fn({ target: alvo(false) });
    assert.equal(cx.ctx.objFpAberto, false);
    agir(cx, 'objFiltrosAlternar');
    tecla.fn({ key: 'Escape', preventDefault() {} });
    assert.equal(cx.ctx.objFpAberto, false);
    assert.ok(cx.el('objFunil').focado > 0);
  });

  test('a pesquisa vai ao servidor depois de 280 ms (o Enter logo, e fecha o teclado), e a lista fica com o que ele achou', async () => {
    const sessao = new Map();
    const cx = caixa({ sessao, api: api((m, u) => (m === 'GET' && u.startsWith('/api/equipa/objetivos?q=')
      ? { status: 200, json: { objetivos: LISTA, etiquetas: ['divulgação', 'guias', 'ios'], eu: { id: 'd1', master: false }, pesquisa: { q: decodeURIComponent(u.split('=')[1]), ids: ['o3'] } } }
      : undefined)) });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    const escrever = cx.ouvintes.find((x) => x.tipo === 'input');
    escrever.fn({ target: { id: 'outro', value: 'x' } });
    const antes = cx.tempos.length;
    escrever.fn({ target: { id: 'objQ', value: '  Ecrã inicial ' } });
    assert.equal(cx.tempos.length, antes + 1, 'só o campo da pesquisa');
    assert.equal(cx.tempos.at(-1).ms, 280);
    cx.tempos.at(-1).fn();
    assert.equal(cx.pedidos.at(-1).url, '/api/equipa/objetivos?q=Ecr%C3%A3%20inicial');
    assert.match(texto(cx.el('objCorpo').innerHTML), /Limpar À procura…/, 'enquanto espera, a fila diz que procura');
    await cx.esperar();
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Sem etiquetas']);
    assert.match(texto(cx.el('objCorpo').innerHTML), /Limpar 1 de 3 objetivos/);
    assert.equal(cx.el('objFunilN').textContent, '', 'a pesquisa está à vista: não acende o funil');
    assert.deepEqual(guardadoNaSessao(sessao), { q: 'Ecrã inicial', etiquetas: [], ordem: 'alvo:asc' });
    let largou = 0;
    agir(cx, 'objEtqFiltro', 'guias');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), [], 'a pesquisa e a etiqueta juntas');
    cx.ctx.ACOES.objPesquisar({}, { value: '', blur() { largou++; } });
    assert.equal(largou, 1, 'o Enter no telemóvel tira o foco ao campo');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Rever os guias'], 'sem pesquisa, fica só a etiqueta');
    assert.equal(cx.pedidos.at(-1).url, '/api/equipa/objetivos?q=Ecr%C3%A3%20inicial', 'tirar a pesquisa não vai ao servidor');
  });

  test('uma resposta atrasada da pesquisa não pinta por cima da mais nova, e uma que falha diz porquê', async () => {
    const respostas = [];
    const cx = caixa({ api: api() });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    cx.ctx.fetch = (url) => new Promise((r) => respostas.push({ url, r }));
    cx.ctx.objPesquisar('primeira');
    cx.ctx.objPesquisar('segunda');
    const resp = (ids, status = 200) => ({ status, ok: status < 300, json: () => Promise.resolve(status < 300 ? { objetivos: LISTA, etiquetas: [], eu: { id: 'd1' }, pesquisa: { q: 'x', ids } } : { error: 'A base não respondeu.' }) });
    respostas[1].r(resp(['o2']));
    await cx.esperar();
    respostas[0].r(resp(['o1']));
    await cx.esperar();
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Rever os guias']);
    cx.ctx.objPesquisar('terceira');
    respostas[2].r(resp([], 500));
    await cx.esperar();
    assert.deepEqual(js(cx.avisos.at(-1)), { t: 'A base não respondeu.', tipo: 'erro' });
    assert.doesNotMatch(texto(cx.el('objCorpo').innerHTML), /À procura/);
  });

  test('a pesquisa, as etiquetas e a ordem sobrevivem a abrir um objetivo, a voltar e a recarregar; a pesquisa vem na mesma leitura', async () => {
    const sessao = new Map();
    const lerCom = (m, u) => (m === 'GET' && u.startsWith('/api/equipa/objetivos?q=')
      ? { status: 200, json: { objetivos: LISTA, etiquetas: ['divulgação', 'guias', 'ios'], eu: { id: 'd1', master: false }, pesquisa: { q: 'lançar', ids: ['o1', 'o2'] } } } : undefined);
    const cx = caixa({ api: api(lerCom), sessao });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    cx.ctx.objPesquisar('lançar');
    await cx.esperar();
    agir(cx, 'objEtqFiltro', 'ios');
    agir(cx, 'objEtqFiltro', 'guias');
    agir(cx, 'objOrdenar', 'nome:desc');
    agir(cx, 'objIr', 'o1');
    await cx.esperar();
    assert.equal(cx.enderecos.at(-1), 'objetivos/o1');
    agir(cx, 'objIr', '');
    await cx.esperar();
    assert.deepEqual(titulos(cx.el('conteudo').innerHTML), ['Rever os guias', 'Lançar no iOS'], 'de volta à lista, continua filtrada e ordenada');
    assert.match(cx.el('conteudo').innerHTML, /id="objQ"[^>]*value="lançar"/, 'a pesquisa continua escrita');
    const outra = caixa({ api: api(lerCom), sessao });
    outra.ctx.verObjetivos('');
    await outra.esperar();
    assert.equal(outra.pedidos.length, 1, 'uma leitura só');
    assert.equal(outra.pedidos[0].url, '/api/equipa/objetivos?q=lan%C3%A7ar', 'a página recarregada lê o filtro da sessão');
    assert.deepEqual(titulos(outra.el('conteudo').innerHTML), ['Rever os guias', 'Lançar no iOS']);
    assert.equal(outra.el('objFunilN').textContent, '2', 'e o funil diz as etiquetas escolhidas');
  });

  test('um filtro sem objetivos diz porquê, com o «Remover os filtros», que tira a pesquisa e as etiquetas e deixa a ordem', async () => {
    const sessao = new Map([['eq_obj_filtros', JSON.stringify({ q: '', etiquetas: ['antiga'], ordem: 'nome:asc' })]]);
    const cx = caixa({ api: api(), sessao });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    let h = cx.el('conteudo').innerHTML;
    assert.match(texto(h), /Nenhum objetivo tem a etiqueta «antiga»\. Remove os filtros para veres os objetivos todos\. Remover os filtros/);
    assert.deepEqual(titulos(h), []);
    agir(cx, 'objFiltrosAlternar');
    assert.deepEqual(escolhas(cx.el('objFPainel').innerHTML).slice(0, 4).map((x) => x[1]), ['antiga', 'divulgação', 'guias', 'ios'], 'a escolhida que já não existe está no painel, para a tirar');
    agir(cx, 'objFiltrosFechar');
    cx.ctx.objFiltros.etiquetas = ['antiga', 'velha'];
    cx.ctx.objRepintarLista();
    assert.match(texto(cx.el('objCorpo').innerHTML), /Nenhum objetivo tem as etiquetas «antiga» ou «velha»\./);
    cx.ctx.objFiltros.q = 'nada';
    cx.ctx.objAchados = { q: 'nada', ids: {} };
    cx.ctx.objRepintarLista();
    assert.match(texto(cx.el('objCorpo').innerHTML), /Nenhum objetivo com estes filtros\. Com a pesquisa «nada» e as etiquetas «antiga» ou «velha», não fica nenhum\./);
    cx.ctx.objFiltros.etiquetas = [];
    cx.ctx.objRepintarLista();
    h = cx.el('objCorpo').innerHTML;
    assert.match(texto(h), /Nada encontrado para «nada»\. A pesquisa procura nos títulos, nas descrições, nas etiquetas e nos passos, com as notas\./);
    cx.el('objQ').value = 'nada';
    agir(cx, 'objFiltrosLimpar');
    assert.equal(cx.el('objQ').value, '', 'o campo fica vazio');
    assert.deepEqual(titulos(cx.el('objCorpo').innerHTML), ['Lançar no iOS', 'Rever os guias', 'Sem etiquetas'], 'pela ordem do nome, que ficou');
    assert.deepEqual(guardadoNaSessao(sessao), { q: '', etiquetas: [], ordem: 'nome:asc' });
  });

  test('o master filtrado não vê o «Os meus» vazio, só os grupos que têm a etiqueta; a pesquisa não chega ao que a lista não mostra', async () => {
    const lista = [resumo('o9', 'Do Rui', ['ios'], { dono: { id: 'r1', nome: 'Rui' } }), resumo('o8', 'Da Ana', ['contas'], { dono: { id: 'a1', nome: 'Ana' } })];
    const cx = caixa({ eu: { discordId: 'm1', nome: 'Mestre', master: true }, sessao: new Map([['eq_obj_filtros', JSON.stringify({ etiquetas: ['ios'] })]]),
      api: () => ({ status: 200, json: { objetivos: lista, etiquetas: ['contas', 'ios'], eu: { id: 'm1', master: true } } }) });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    const t = texto(cx.el('conteudo').innerHTML);
    assert.doesNotMatch(t, /Ainda não tens objetivos/);
    assert.match(t, /Rui/);
    assert.doesNotMatch(t, /Ana/);
    cx.ctx.objAchados = { q: 'x', ids: { o9: true, fora: true } };
    cx.ctx.objFiltros.q = 'x';
    assert.deepEqual(js(cx.ctx.objFiltrarLista(lista, cx.ctx.objFiltros, cx.ctx.objAchados)).map((o) => o.id), ['o9'], 'um id achado que não veio na lista não aparece');
  });

  // a API das etiquetas do objetivo aberto: guarda o que o PATCH manda, como o servidor
  const apiDaVista = (etiquetas, recusar) => {
    const estado = { etiquetas: etiquetas.slice() };
    return {
      estado,
      api: (m, u, c) => {
        if (m === 'GET' && u === '/api/equipa/objetivos') return { status: 200, json: { objetivos: LISTA, etiquetas: ['divulgação', 'guias', 'ios'], eu: { id: 'd1', master: false } } };
        if (m === 'PATCH' && u === '/api/equipa/objetivos/o1') {
          if (recusar) return { status: 400, json: { error: 'Um objetivo leva até 20 etiquetas.', campo: 'etiquetas' } };
          if (c.etiquetas) estado.etiquetas = c.etiquetas.slice();
        }
        return { status: 200, json: { objetivo: objetivo({ etiquetas: estado.etiquetas.slice() }) } };
      },
    };
  };

  test('no objetivo aberto, cada selo filtra a lista e o × ao lado (outro botão) remove-a; o «Adicionar etiqueta» abre o campo ali', async () => {
    const sessao = new Map();
    const v = apiDaVista(['divulgação', 'ios']);
    const cx = caixa({ api: v.api, sessao });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    const h = cx.el('conteudo').innerHTML;
    assert.match(h, /<section class="card card-pad obj-resumo">[\s\S]*id="objEtqVista"[\s\S]*<\/section>/, 'no resumo do objetivo');
    assert.match(h, /<span class="obj-etq-par"><button type="button" class="obj-etq" aria-label="Ver os objetivos com a etiqueta ios" data-acao="objEtqFiltro" data-arg="ios"><span class="obj-etq-s">[^]*?<\/span><\/button><button type="button" class="obj-etq-x" aria-label="Remover a etiqueta ios deste objetivo" data-acao="objEtqTirar" data-arg="ios">/,
      'dois botões lado a lado, nunca um dentro do outro');
    assert.match(h, /<button type="button" class="obj-etq-mais" id="objEtqMais" data-acao="objEtqAbrir">[\s\S]*Adicionar etiqueta/);
    assert.doesNotMatch(h, /objV-etiqueta/, 'o campo começa fechado');
    agir(cx, 'objEtqFiltro', 'divulgação');
    await cx.esperar();
    assert.equal(cx.enderecos.at(-1), 'objetivos');
    assert.equal(cx.pedidos.at(-1).url, '/api/equipa/objetivos', 'lê a lista de fresco');
    assert.deepEqual(titulos(cx.el('conteudo').innerHTML), ['Lançar no iOS']);
    assert.deepEqual(guardadoNaSessao(sessao).etiquetas, ['divulgação']);
    agir(cx, 'objIr', 'o1');
    await cx.esperar();
    agir(cx, 'objEtqFiltro', 'ios');
    await cx.esperar();
    assert.deepEqual(guardadoNaSessao(sessao).etiquetas, ['divulgação', 'ios'], 'do objetivo, junta-se às escolhidas (nunca as tira)');
  });

  test('adicionar na vista: Adicionar ou Enter grava logo pelo editar, sem repintar o campo; as já usadas sugerem-se; o erro fica ao lado', async () => {
    const v = apiDaVista(['ios']);
    const cx = caixa({ api: v.api });
    cx.ctx.verObjetivos('');
    await cx.esperar();
    agir(cx, 'objIr', 'o1');
    await cx.esperar();
    agir(cx, 'objEtqAbrir');
    const bloco = cx.el('objEtqVista').innerHTML;
    assert.match(bloco, /<label class="rot" for="objV-etiqueta">Nova etiqueta<\/label>/, 'opcional: sem o * vermelho');
    assert.match(bloco, /<input id="objV-etiqueta"[^>]*placeholder="Ex: divulgação"[^>]*data-enter="objEtqAdicionar">/, 'o Enter adiciona');
    assert.match(bloco, /id="objEtqFechar" data-acao="objEtqFechar">Fechar/);
    assert.doesNotMatch(bloco, /id="objEtqMais"/, 'aberto, sem o «Adicionar etiqueta»');
    assert.ok(cx.el('objV-etiqueta').focado > 0, 'o foco no campo');
    assert.deepEqual([...bloco.matchAll(/data-acao="objEtqEscolher" data-arg="([^"]+)"/g)].map((m) => desfaz(m[1])), ['divulgação', 'guias'], 'já usadas, menos as que tem');
    const pintado = cx.el('conteudo').innerHTML;
    cx.el('objV-etiqueta').value = '  Redes Sociais ';
    agir(cx, 'objEtqAdicionar');
    assert.equal(cx.el('objV-etiqueta').value, '', 'o campo fica pronto para a seguinte');
    assert.match(cx.el('objEtqSelos').innerHTML, /data-arg="redes-sociais"/, 'o selo aparece logo');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'PATCH', url: '/api/equipa/objetivos/o1', corpo: { etiquetas: ['ios', 'redes-sociais'] } });
    assert.equal(cx.el('conteudo').innerHTML, pintado, 'a página não se repinta: o campo e o teclado ficam');
    agir(cx, 'objEtqEscolher', 'guias');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1).corpo, { etiquetas: ['guias', 'ios', 'redes-sociais'] });
    assert.doesNotMatch(cx.el('objV-sugestoes').innerHTML, /data-arg="guias"/, 'a escolhida sai das sugestões');
    const n = cx.pedidos.length;
    cx.el('objV-etiqueta').value = 'x'.repeat(41);
    agir(cx, 'objEtqAdicionar');
    assert.equal(cx.el('objV-etiquetaErro').textContent, 'Uma etiqueta tem até 40 caracteres.');
    assert.equal(cx.el('objV-etiqueta').getAttribute('aria-invalid'), 'true');
    cx.el('objV-etiqueta').value = 'a\u0001b';
    agir(cx, 'objEtqAdicionar');
    assert.equal(cx.el('objV-etiquetaErro').textContent, 'Uma etiqueta não leva caracteres de controlo.');
    cx.el('objV-etiqueta').value = 'IOS';
    agir(cx, 'objEtqAdicionar');
    await cx.esperar();
    assert.equal(cx.pedidos.length, n, 'nem as recusadas nem a que já tem vão ao servidor');
    assert.equal(cx.el('objV-etiquetaErro').textContent, '');
    agir(cx, 'objEtqFechar');
    assert.match(cx.el('objEtqVista').innerHTML, /id="objEtqMais"/);
    assert.ok(cx.el('objEtqMais').focado > 0, 'fechado, o foco volta ao «Adicionar etiqueta»');
  });

  test('duas etiquetas seguidas vão uma gravação de cada vez, cada uma com a lista de quando sai; a resposta da primeira não apaga a segunda', async () => {
    const v = apiDaVista([]);
    const cx = caixa({ api: v.api });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objEtqAbrir');
    let soltar;
    const fetchDeVerdade = cx.ctx.fetch;
    // a primeira gravação fica presa no servidor até se soltar
    cx.ctx.fetch = (url, op) => { cx.ctx.fetch = fetchDeVerdade; return new Promise((r) => { soltar = () => r(fetchDeVerdade(url, op)); }); };
    cx.el('objV-etiqueta').value = 'uma';
    agir(cx, 'objEtqAdicionar');
    await cx.esperar();
    cx.el('objV-etiqueta').value = 'duas';
    agir(cx, 'objEtqAdicionar');
    await cx.esperar();
    assert.equal(cx.pedidos.filter((p) => p.metodo === 'PATCH').length, 0, 'a segunda espera pela primeira');
    soltar();
    await cx.esperar();
    await cx.esperar();
    assert.deepEqual(cx.pedidos.filter((p) => p.metodo === 'PATCH').map((p) => p.corpo.etiquetas), [['uma'], ['duas', 'uma']]);
    assert.deepEqual(v.estado.etiquetas, ['duas', 'uma']);
    assert.match(cx.el('objEtqSelos').innerHTML, /data-arg="duas"[\s\S]*data-arg="uma"/, 'o ecrã mostra as duas');
    cx.ctx.objPintar();
    assert.match(cx.el('conteudo').innerHTML, /id="objV-etiqueta"/, 'uma pintura do objetivo deixa o campo aberto');
  });

  test('remover na vista: o × grava sem ela, e o aviso traz o Anular, que a devolve; uma recusa do servidor fica ao lado do campo', async () => {
    const v = apiDaVista(['divulgação', 'ios']);
    const cx = caixa({ api: v.api });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objEtqTirar', 'ios');
    assert.doesNotMatch(cx.el('objEtqSelos').innerHTML, /data-arg="ios"/, 'sai logo do ecrã');
    assert.ok(cx.el('objEtqMais').focado > 0, 'o foco não se perde');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1), { metodo: 'PATCH', url: '/api/equipa/objetivos/o1', corpo: { etiquetas: ['divulgação'] } });
    assert.match(cx.el('aviso').innerHTML, /Etiqueta «ios» removida\.[\s\S]*data-acao="objEtqRepor" data-arg="o1" data-arg2="ios">Anular/);
    agir(cx, 'objEtqRepor', 'o1', 'ios');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1).corpo, { etiquetas: ['divulgação', 'ios'] });
    assert.match(cx.el('objEtqSelos').innerHTML, /data-arg="ios"/);
    const recusa = apiDaVista(['ios'], true);
    const cy = caixa({ api: recusa.api });
    cy.ctx.verObjetivos('o1');
    await cy.esperar();
    agir(cy, 'objEtqAbrir');
    cy.el('objV-etiqueta').value = 'outra';
    agir(cy, 'objEtqAdicionar');
    await cy.esperar();
    await cy.esperar();
    assert.equal(cy.el('objV-etiquetaErro').textContent, 'Um objetivo leva até 20 etiquetas.');
    assert.equal(cy.pedidos.at(-1).metodo, 'GET', 'volta a ler o objetivo');
    assert.doesNotMatch(cy.el('objEtqSelos').innerHTML, /data-arg="outra"/, 'e o ecrã fica como o servidor');
  });

  test('aberto direto num objetivo, as sugestões vêm da leitura da lista; o formulário de editar já não tem etiquetas', async () => {
    const v = apiDaVista(['divulgação', 'ios']);
    const cx = caixa({ api: v.api });
    cx.ctx.verObjetivos('o1');
    await cx.esperar();
    agir(cx, 'objEtqAbrir');
    await cx.esperar();
    assert.ok(cx.pedidos.some((p) => p.metodo === 'GET' && p.url === '/api/equipa/objetivos'), 'foi ler a lista para as sugestões');
    assert.deepEqual([...cx.el('objV-sugestoes').innerHTML.matchAll(/data-arg="([^"]+)"/g)].map((m) => m[1]), ['guias']);
    agir(cx, 'objEditar', 'objetivo', 'o1');
    assert.doesNotMatch(cx.el('dialogo').innerHTML, /etiqueta/i);
    semear(cx);
    cx.el('objF-titulo').value = 'Outro título';
    agir(cx, 'objConfirmar');
    await cx.esperar();
    assert.deepEqual(cx.pedidos.at(-1).corpo, { titulo: 'Outro título' }, 'as etiquetas não vão no editar do formulário');
  });

  test('o CSS: os alvos medem 44px, e o escolhido, o filtrado e o funil aceso mudam a cor da frente e o contorno, não só o fundo', () => {
    const s = CSS_ECRAS.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.match(s, /\.obj-etq\{[^}]*min-height:44px;min-width:44px/);
    assert.match(s, /\.obj-etq-x\{[^}]*min-width:44px;min-height:44px/, 'o × do selo tem o seu alvo');
    assert.match(s, /\.obj-etq-mais\{[^}]*min-height:44px/);
    assert.match(s, /\.obj-etq-editor \.chip\{min-height:44px/);
    assert.match(s, /\.obj-etq-nova \.btn\{[^}]*min-height:44px/);
    assert.match(s, /\.btn\.so-icone\.obj-funil\{[^}]*width:46px;min-height:46px/);
    assert.match(s, /\.chip\.obj-fp-chip\{min-height:44px/);
    assert.match(s, /\.chip\.obj-fchip\{min-height:44px/);
    assert.match(s, /\.chip\.obj-fchip-limpar\{min-height:44px/);
    assert.match(s, /\.obj-fp-pe \.btn\{min-height:44px\}/);
    assert.match(s, /\.obj-etq\[aria-pressed="true"\] \.obj-etq-s\{border:2px solid var\(--accent\);[^}]*color:var\(--accent-text\)/);
    assert.match(s, /\.chip\.obj-fp-chip\[aria-pressed="true"\]\{border:2px solid var\(--accent\);[^}]*color:var\(--accent-text\)/);
    assert.match(s, /\.obj-fp-chip\[aria-pressed="true"\] \.obj-fp-visto\{display:inline-block\}/, 'e o visto');
    assert.match(s, /\.obj-funil\.obj-funil-on,\.obj-funil\[aria-expanded="true"\]\{border-color:var\(--accent\);color:var\(--accent-text\)\}/);
    assert.match(s, /\.obj-fpainel\{position:absolute;[^}]*max-height:min\(70vh,560px\)/, 'flutua sem empurrar, e cabe no ecrã');
    assert.match(s, /\.obj-fp-caixa\{[^}]*overflow:auto/, 'rola por dentro, com o pé preso ao fundo');
    assert.match(s, /\.obj-filtros\.obj-fp-on\{z-index:45\}/, 'aberto, passa por cima da barra de baixo do telemóvel (40)');
    assert.match(GUIAO_OBJETIVOS, /classList\.add\('obj-fp-on'\)[\s\S]*classList\.remove\('obj-fp-on'\)/, 'só enquanto está aberto');
  });
});
