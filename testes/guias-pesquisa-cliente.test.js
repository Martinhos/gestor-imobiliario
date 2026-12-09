// A pesquisa dos guias enquanto se escreve (KAN-254): o /paginas/guias-pesquisa.js
// e o índice que ele lê (/paginas/guias.json).
//
// O que aqui se guarda: que o script leva o núcleo (guias/pesquisa.js) tal e
// qual, e por isso dá na /guias/todos exatamente o que o servidor dá (a ordem
// dos <li> e os escondidos), a cada letra depois de 280 ms ou logo com o
// Enter; que os chips dos temas e as ordens aplicam sem recarregar e levam
// atrás o aria-current, os href, as contagens dos temas, os campos escondidos
// do form e o URL (sem os parâmetros vazios nem a ordem por omissão); que o
// vazio aparece quando não há nenhum e o «Limpar a pesquisa» limpa o q e
// devolve o foco ao campo; que nas outras páginas as sugestões são até cinco
// ligações com o nome e o tema, mais «Ver todos os resultados», que o leitor
// de ecrã ouve quantas há sem repetir a cada letra, que as setas e o Escape
// fazem o que dizem e que clicar fora fecha; que a lupa a abrir leva o foco ao
// campo; que o índice se pede uma vez só; e que sem índice (o pedido a falhar,
// ou sem fetch) nada parte e tudo segue por GET, como sem JavaScript.
//
// O script corre num DOM falso feito aqui, com o relógio, o fetch, o history
// e o location injetados, como o testes/guia-minuta-tipo.test.js corre o
// /paginas/guia.js. E corre também como sai do worker empacotado: o wrangler
// usa o esbuild com keepNames, que mete __name(f, 'nome') dentro das funções
// que o script copia pelo .toString(); sem o __name do script, a primeira
// pesquisa no browser rebentava, e só se via depois de empacotar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

import { GUIAO_PESQUISA_GUIAS, indiceEmJson } from '../worker/src/guias/pesquisa-cliente.js';
import { FUNCOES_DO_CLIENTE, indiceDaPesquisa, procurar, temasDosGuias } from '../worker/src/guias/pesquisa.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { recursoDePagina } from '../worker/src/paginas-recursos.js';

const INDICE = indiceDaPesquisa(GUIAS);
const SLUGS = INDICE.map((e) => e.slug);

/* ------------------------------ o DOM falso ------------------------------ */

/* Um seletor simples (etiqueta, .classe, [atributo] e [atributo="valor"],
   juntos, sem descendentes nem vírgulas), que é tudo o que o script pede.
   Recebe: sel — o seletor. Devolve: a função que diz se um elemento passa. */
function seletor(sel) {
  const m = /^([a-z0-9]*)((?:\.[\w-]+|\[[\w-]+(?:="[^"]*")?\])*)$/i.exec(String(sel).trim());
  if (!m) throw new Error('o DOM falso não sabe este seletor: ' + sel);
  const nome = m[1].toUpperCase();
  const partes = [...m[2].matchAll(/\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g)];
  return (el) => (!nome || el.tagName === nome) && partes.every((p) => (p[1]
    ? (' ' + el.className + ' ').includes(' ' + p[1] + ' ')
    : p[2] in el.atributos && (p[3] === undefined || el.atributos[p[2]] === p[3])));
}

/* Um evento falso que borbulha (ou não).
   Recebe: tipo — o nome; extra — o resto (key, target, relatedTarget, bolha…).
   Devolve: o objeto do evento. */
function evento(tipo, extra = {}) {
  return { type: tipo, bolha: true, defaultPrevented: false, button: 0, preventDefault() { this.defaultPrevented = true; }, ...extra };
}

// Um elemento do DOM falso: os atributos, os filhos, os ouvintes, o foco e o texto, e nada mais.
class Elemento {
  constructor(doc, nome) {
    this.ownerDocument = doc;
    this.tagName = String(nome).toUpperCase();
    this.nodeName = this.tagName;
    this.atributos = {};
    this.filhos = [];
    this.parentNode = null;
    this.ouvintes = {};
    this.texto = '';
    this.escritas = 0;
    this.value = '';
  }

  get firstChild() { return this.filhos[0] || null; }
  get hidden() { return 'hidden' in this.atributos; }
  set hidden(v) { if (v) this.atributos.hidden = ''; else delete this.atributos.hidden; }
  get id() { return this.atributos.id || ''; }
  set id(v) { this.atributos.id = String(v); }
  get className() { return this.atributos.class || ''; }
  set className(v) { this.atributos.class = String(v); }
  get open() { return 'open' in this.atributos; }
  set open(v) {
    const antes = this.open;
    if (v) this.atributos.open = ''; else delete this.atributos.open;
    if (antes !== this.open) this.dispatchEvent(evento('toggle', { bolha: false }));
  }
  get textContent() { return this.filhos.length ? this.filhos.map((f) => f.textContent).join('') : this.texto; }
  set textContent(v) {
    this.escritas++;
    while (this.filhos.length) this.removeChild(this.filhos[0]);
    this.texto = String(v);
  }

  getAttribute(k) { return k in this.atributos ? this.atributos[k] : null; }
  setAttribute(k, v) { this.atributos[k] = String(v); }
  removeAttribute(k) { delete this.atributos[k]; }
  appendChild(f) {
    if (f.parentNode) f.parentNode.removeChild(f);
    f.parentNode = this;
    this.filhos.push(f);
    return f;
  }
  removeChild(f) {
    const i = this.filhos.indexOf(f);
    if (i < 0) throw new Error('não é filho');
    this.filhos.splice(i, 1);
    f.parentNode = null;
    const doc = this.ownerDocument || this;
    if (doc.activeElement && f.contains(doc.activeElement)) doc.activeElement = doc.body;
    return f;
  }
  replaceChildren(...novos) {
    while (this.filhos.length) this.removeChild(this.filhos[0]);
    novos.forEach((n) => this.appendChild(n));
  }
  contains(n) {
    for (let x = n; x; x = x.parentNode) if (x === this) return true;
    return false;
  }
  descendentes() { return this.filhos.flatMap((f) => [f, ...f.descendentes()]); }
  querySelectorAll(sel) { return this.descendentes().filter(seletor(sel)); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  addEventListener(tipo, fn) { (this.ouvintes[tipo] = this.ouvintes[tipo] || []).push(fn); }
  dispatchEvent(ev) {
    if (!ev.target) ev.target = this;
    for (let x = this; x; x = ev.bolha ? x.parentNode : null) {
      for (const fn of (x.ouvintes[ev.type] || []).slice()) fn.call(x, ev);
    }
    return !ev.defaultPrevented;
  }
  focus() { (this.ownerDocument || this).focar(this); }
  submit() { (this.ownerDocument || this).submetidos.push(this); }
}

// O documento falso: o body, o createElement, o foco (com o focusout e o relatedTarget) e os forms submetidos à mão.
class Documento extends Elemento {
  constructor() {
    super(null, '#document');
    this.body = this.appendChild(new Elemento(this, 'body'));
    this.activeElement = this.body;
    this.submetidos = [];
  }
  createElement(nome) { return new Elemento(this, nome); }
  focar(el) {
    const antes = this.activeElement;
    if (antes === el) return;
    if (antes && antes !== this.body) antes.dispatchEvent(evento('focusout', { relatedTarget: el }));
    this.activeElement = el;
    el.dispatchEvent(evento('focus', { bolha: false }));
    el.dispatchEvent(evento('focusin'));
  }
}

/* Monta um elemento com os atributos e os filhos (um texto vira um nó de texto).
   Recebe: doc — o documento; nome — a etiqueta; atributos — {nome: valor}
   (null ou false não entram); filhos — elementos ou textos.
   Devolve: o elemento. */
function h(doc, nome, atributos, ...filhos) {
  const el = doc.createElement(nome);
  for (const [k, v] of Object.entries(atributos || {})) if (v != null && v !== false) el.setAttribute(k, v === true ? '' : v);
  if ('value' in (atributos || {})) el.value = String(atributos.value);
  for (const f of filhos.flat()) {
    if (f == null) continue;
    if (typeof f === 'string') {
      const t = doc.createElement('#text');
      t.texto = f;
      el.appendChild(t);
    } else el.appendChild(f);
  }
  return el;
}

/* ---------------------------- as páginas falsas ---------------------------- */

// O endereço da /guias/todos como o servidor o escreve. Recebe: q, tema, ordem. Devolve: o caminho com os parâmetros.
function enderecoDoServidor(q, tema, ordem) {
  const p = new URLSearchParams();
  if (q) p.set('q', q);
  if (tema) p.set('tema', tema);
  if (ordem && ordem !== 'relevancia') p.set('ordem', ordem);
  const s = p.toString();
  return '/guias/todos' + (s ? '?' + s : '');
}

/* A /guias/todos com a marcação do contrato, já desenhada pelo servidor
   (procurar no índice).
   Recebe: {q, tema, ordem, mes}.
   Devolve: {doc, form, campo, cruz, lista, contagem, vazio, limpar, chips, ordens, fora}. */
function paginaTodos({ q = '', tema = '', ordem = 'relevancia', mes = 12 } = {}) {
  const doc = new Documento();
  const res = procurar(INDICE, { q, tema, ordem, mes });
  const passa = new Set(res.map((e) => e.slug));
  const campo = h(doc, 'input', { type: 'search', name: 'q', id: 'q-todos', 'data-campo-guias': true, placeholder: 'Ex: recibos', autocomplete: 'off', value: q });
  const form = h(doc, 'form', { class: 'pesquisa-guias', role: 'search', action: '/guias/todos', method: 'get', 'data-pesquisa-guias': true, 'data-mes': mes },
    h(doc, 'label', { for: 'q-todos', class: 'so-leitor' }, 'Pesquisar nos guias'), campo,
    h(doc, 'a', { class: 'pesquisa-limpar', href: enderecoDoServidor('', tema, ordem), 'aria-label': 'Limpar a pesquisa', 'data-limpar-guias': true, hidden: !q }),
    tema ? h(doc, 'input', { type: 'hidden', name: 'tema', value: tema }) : null,
    ordem !== 'relevancia' ? h(doc, 'input', { type: 'hidden', name: 'ordem', value: ordem }) : null);
  const contagem = h(doc, 'p', { 'data-contagem-guias': true, 'aria-live': 'polite', 'data-singular': '{n} guia', 'data-plural': '{n} guias' },
    (res.length === 1 ? '{n} guia' : '{n} guias').replace('{n}', res.length));
  const chips = [h(doc, 'a', { href: enderecoDoServidor(q, '', ordem), 'data-tema': '', 'aria-current': tema ? null : 'true' }, 'Todos')]
    .concat(temasDosGuias(INDICE).map((t) => h(doc, 'a', { href: enderecoDoServidor(q, t.tema, ordem), 'data-tema': t.tema, 'aria-current': t.tema === tema ? 'true' : null },
      t.tema, ' ', h(doc, 'span', { 'data-n': true }, String(procurar(INDICE, { q, tema: t.tema, mes }).length)))));
  const ordens = [['relevancia', 'Relevância'], ['recentes', 'Mais recentes'], ['az', 'A a Z']]
    .map(([o, nome]) => h(doc, 'a', { href: enderecoDoServidor(q, tema, o), 'data-ordem': o, 'aria-current': o === ordem ? 'true' : null }, nome));
  const ordemDoServidor = res.concat(procurar(INDICE, { ordem, mes }).filter((e) => !passa.has(e.slug)));
  const lista = h(doc, 'ul', { class: 'guias-lista', 'data-lista-guias': true, 'data-mes': mes },
    ordemDoServidor.map((e) => h(doc, 'li', { 'data-slug': e.slug, hidden: !passa.has(e.slug) }, h(doc, 'a', { href: '/guias/' + e.slug }, e.nomeCurto))));
  const limpar = h(doc, 'a', { class: 'btn', href: '/guias/todos' }, 'Limpar a pesquisa');
  const vazio = h(doc, 'div', { class: 'empty', 'data-guias-vazio': true, hidden: res.length > 0 }, h(doc, 'p', null, 'Nenhum guia com essa pesquisa.'), limpar);
  const fora = h(doc, 'a', { href: '/' }, 'Início');
  doc.body.appendChild(h(doc, 'main', null, form, contagem, h(doc, 'nav', null, chips), h(doc, 'nav', null, ordens), lista, vazio, fora));
  const cruz = form.querySelector('[data-limpar-guias]');
  return { doc, form, campo, cruz, lista, contagem, vazio, limpar, chips, ordens, fora };
}

/* Uma página de um guia: a lupa (um <details> com o form e as sugestões) e
   a gaveta (outro <details>, com outro form), e uma ligação fora deles.
   Recebe: mes — o data-mes dos forms.
   Devolve: {doc, lupa, gaveta, fora}, cada form como {details, summary, form, campo, caixa}. */
function paginaGuia(mes = 12) {
  const doc = new Documento();
  const pesquisa = (id, classe) => {
    const campo = h(doc, 'input', { type: 'search', name: 'q', id: 'q-' + id, 'data-campo-guias': true, placeholder: 'Ex: recibos', autocomplete: 'off' });
    const caixa = h(doc, 'div', { class: 'pesquisa-sugestoes', id: 'sug-' + id, 'data-sugestoes-guias': true, hidden: true });
    const form = h(doc, 'form', { class: 'pesquisa-guias', role: 'search', action: '/guias/todos', method: 'get', 'data-pesquisa-guias': true, 'data-mes': mes },
      h(doc, 'label', { for: 'q-' + id, class: 'so-leitor' }, 'Pesquisar nos guias'), campo, caixa);
    const summary = h(doc, 'summary', { 'aria-label': 'Pesquisar nos guias' });
    const details = h(doc, 'details', { class: classe }, summary, form);
    return { details, summary, form, campo, caixa };
  };
  const lupa = pesquisa('lupa', 'lupa');
  const gaveta = pesquisa('gaveta', 'gaveta');
  const fora = h(doc, 'a', { href: '/guias' }, 'Guias');
  doc.body.appendChild(h(doc, 'header', null, lupa.details, gaveta.details));
  doc.body.appendChild(h(doc, 'main', null, fora));
  return { doc, lupa, gaveta, fora };
}

/* ------------------------------ a armação ------------------------------ */

/* O relógio falso: o setTimeout e o clearTimeout que o script recebe, e o
   avançar que corre o que venceu, pela ordem.
   Devolve: {setTimeout, clearTimeout, avancar}. */
function relogioFalso() {
  let agora = 0;
  let seq = 0;
  const fila = [];
  return {
    setTimeout(fn, ms) { const id = ++seq; fila.push({ id, quando: agora + (Number(ms) || 0), fn }); return id; },
    clearTimeout(id) { const i = fila.findIndex((t) => t.id === id); if (i > -1) fila.splice(i, 1); },
    avancar(ms) {
      const fim = agora + ms;
      for (;;) {
        fila.sort((a, b) => a.quando - b.quando || a.id - b.id);
        if (!fila.length || fila[0].quando > fim) break;
        const t = fila.shift();
        agora = t.quando;
        t.fn();
      }
      agora = fim;
    },
  };
}

/* O fetch falso do índice, que conta os pedidos.
   Recebe: modo — 'bom' (o índice a sério), 'falha' (rede em baixo), '500'
   (resposta de erro) ou 'lixo' (um JSON que não é o índice).
   Devolve: a função, com .pedidos (os URL pedidos). */
function fetchFalso(modo = 'bom') {
  const f = (url) => {
    f.pedidos.push(url);
    if (modo === 'falha') return Promise.reject(new TypeError('Failed to fetch'));
    if (modo === '500') return Promise.resolve({ ok: false, json: () => Promise.resolve({}) });
    const corpo = modo === 'lixo' ? { erro: 'x' } : JSON.parse(indiceEmJson());
    return Promise.resolve({ ok: true, json: () => Promise.resolve(corpo) });
  };
  f.pedidos = [];
  return f;
}

// Deixa correr as promessas pendentes (o fetch e o json do índice).
const assentar = async () => { for (let k = 0; k < 6; k++) await new Promise((r) => setImmediate(r)); };

/* Corre o script numa página falsa.
   Recebe: doc — o documento; op — {fetch, history, location} (por omissão,
   os falsos a funcionar; null para os tirar) e guiao (o texto do script; por
   omissão, o GUIAO_PESQUISA_GUIAS).
   Devolve: {relogio, fetch, urls, location}. */
function correrScript(doc, op = {}) {
  const guiao = op.guiao || GUIAO_PESQUISA_GUIAS;
  const relogio = relogioFalso();
  const f = 'fetch' in op ? op.fetch : fetchFalso();
  const urls = [];
  const historia = 'history' in op ? op.history : { state: null, replaceState(s, t, u) { urls.push(u); } };
  const sitio = 'location' in op ? op.location : { pathname: '/guias/todos', search: '', hash: '', href: '' };
  new Function('document', 'fetch', 'history', 'location', 'setTimeout', 'clearTimeout', guiao)(
    doc, f, historia, sitio, relogio.setTimeout, relogio.clearTimeout);
  return { relogio, fetch: f, urls, location: sitio };
}

// Escreve no campo (com o foco nele), como uma letra a mais. Recebe: campo; texto — o valor todo. Devolve: nada.
function escrever(campo, texto) {
  campo.focus();
  campo.value = texto;
  campo.dispatchEvent(evento('input'));
}

// Carrega numa tecla. Recebe: el — onde está o foco; key — a tecla. Devolve: o evento (para ver o preventDefault).
function tecla(el, key) {
  const ev = evento('keydown', { key });
  el.dispatchEvent(ev);
  return ev;
}

// Um clique. Recebe: el; extra — teclas de modificação. Devolve: o evento.
function clicar(el, extra = {}) {
  const ev = evento('click', extra);
  el.dispatchEvent(ev);
  return ev;
}

// O Enter no form. Recebe: form. Devolve: o evento do submit.
function submeter(form) {
  const ev = evento('submit');
  form.dispatchEvent(ev);
  return ev;
}

// O que a lista mostra: os slugs à vista pela ordem, e os escondidos pela ordem. Recebe: lista. Devolve: {vistos, escondidos}.
function daLista(lista) {
  const lis = lista.querySelectorAll('li[data-slug]');
  const vistos = lis.filter((li) => !li.hidden).map((li) => li.getAttribute('data-slug'));
  assert.deepEqual(lis.slice(0, vistos.length).map((li) => li.getAttribute('data-slug')), vistos, 'os escondidos vão depois dos que passam');
  return { vistos, escondidos: lis.filter((li) => li.hidden).map((li) => li.getAttribute('data-slug')) };
}

/* O que o servidor mostra para a mesma pesquisa (guia-vista.js:
   paginaTodosOsGuias): os que passam, e depois os outros pela mesma ordem
   sem texto nem tema.
   Recebe: {q, tema, ordem, mes}. Devolve: {vistos, escondidos}. */
function doServidorPara(op) {
  const vistos = procurar(INDICE, op).map((e) => e.slug);
  return { vistos, escondidos: procurar(INDICE, { ordem: op.ordem, mes: op.mes }).map((e) => e.slug).filter((s) => !vistos.includes(s)) };
}

/* -------------------------------- os testes -------------------------------- */

describe('o script e o índice', () => {
  test('o script leva as funções do núcleo tal e qual, por ordem, e compila', () => {
    let antes = -1;
    for (const f of FUNCOES_DO_CLIENTE) {
      const i = GUIAO_PESQUISA_GUIAS.indexOf(f.toString());
      assert.ok(i > antes, f.name + ' vai tal e qual, depois da anterior');
      antes = i;
    }
    assert.doesNotThrow(() => new Function(GUIAO_PESQUISA_GUIAS));
    assert.doesNotMatch(GUIAO_PESQUISA_GUIAS, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\.style\b|\beval\s*\(|new Function|addEventListener\(\s*['"]scroll/);
  });

  test('empacotado como o wrangler o empacota (esbuild, keepNames), o script pesquisa na mesma', async () => {
    // o registo dos guias fica de fora (o script não o leva; o das regras do IRS
    // não troca a global que este processo já tem, e o pacote ficava sem elas)
    const semGuias = { name: 'sem-guias', setup(b) {
      b.onResolve({ filter: /[\\/]indice\.js$/ }, () => ({ path: 'indice', namespace: 'sem-guias' }));
      b.onLoad({ filter: /.*/, namespace: 'sem-guias' }, () => ({ contents: 'export const GUIAS = [];' }));
    } };
    // no worker há outras funções com os nomes do núcleo (um normalizar, pelo menos), e o
    // esbuild renomeia as do núcleo; aqui a colisão é posta de propósito, para não depender delas
    // (quem entra primeiro no pacote fica com o nome: o módulo das colisões vai à frente)
    const colisoes = { name: 'colisoes', setup(b) {
      b.onResolve({ filter: /^colisoes$/ }, () => ({ path: 'colisoes', namespace: 'colisoes' }));
      b.onLoad({ filter: /.*/, namespace: 'colisoes' }, () => ({ contents: "function normalizar(t) { return 'outro ' + t; }\n" +
        'function procurar() { return []; }\nglobalThis.__colisoesDoTeste = [normalizar(1), procurar()];\n' }));
    } };
    const entrada = "import 'colisoes';\nexport { GUIAO_PESQUISA_GUIAS } from './worker/src/guias/pesquisa-cliente.js';\n";
    const r = await build({ stdin: { contents: entrada, resolveDir: process.cwd(), loader: 'js' }, bundle: true, format: 'esm',
      platform: 'neutral', keepNames: true, write: false, logLevel: 'silent', plugins: [colisoes, semGuias] });
    const empacotado = await import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
    delete globalThis.__colisoesDoTeste;
    const guiao = empacotado.GUIAO_PESQUISA_GUIAS;
    assert.match(guiao, /__name\(/, 'controlo: o esbuild meteu o __name nas funções copiadas');
    assert.match(guiao, /function (?:normalizar|procurar)\d+\(/, 'controlo: o esbuild renomeou funções do núcleo');
    assert.doesNotMatch(GUIAO_PESQUISA_GUIAS, /o esbuild renomeou/, 'sem empacotar, os nomes são os do código');
    const p = paginaTodos();
    const { relogio, urls } = correrScript(p.doc, { guiao });
    p.campo.focus();
    await assentar();
    escrever(p.campo, 'renda');
    relogio.avancar(280);
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'renda', tema: '', ordem: 'relevancia', mes: 12 }));
    const chip = p.chips.find((a) => a.getAttribute('data-tema') === 'Arrendamento');
    clicar(chip);
    assert.equal(chip.getAttribute('aria-current'), 'true', 'o chip liga (o resto do script chama o normalizar)');
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'renda', tema: 'Arrendamento', ordem: 'relevancia', mes: 12 }));
    clicar(p.ordens.find((a) => a.getAttribute('data-ordem') === 'az'));
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'renda', tema: 'Arrendamento', ordem: 'az', mes: 12 }));
    assert.equal(urls.at(-1), '/guias/todos?q=renda&tema=Arrendamento&ordem=az', 'o URL acompanha');
  });

  test('o /paginas/guias.json é o índice da pesquisa, em JSON, e o script é o que se serve', async () => {
    assert.deepEqual(JSON.parse(indiceEmJson()), INDICE);
    const r = await recursoDePagina('/paginas/guias.json', 'GET', async () => false);
    assert.equal(r.headers.get('Content-Type'), 'application/json; charset=utf-8');
    assert.deepEqual(JSON.parse(await r.text()), INDICE);
    const s = await recursoDePagina('/paginas/guias-pesquisa.js', 'GET', async () => false);
    assert.equal(await s.text(), GUIAO_PESQUISA_GUIAS);
  });
});

describe('a /guias/todos enquanto se escreve', () => {
  test('o mesmo que o servidor, letra a letra, com os temas e as ordens', async () => {
    const pesquisas = ['renda', 'IRS', 'irs renda', '"renda em atraso"', 'dezembro', '2026-12-07', 'mais valias', 'senhorio',
      'contrato', 'Recibos', 'imóvel', 'xyzw', '', 'a'];
    const p = paginaTodos();
    const { relogio } = correrScript(p.doc);
    p.campo.focus();
    await assentar();
    let casos = 0;
    for (const ordem of ['relevancia', 'recentes', 'az']) {
      clicar(p.ordens.find((a) => a.getAttribute('data-ordem') === ordem));
      for (const tema of ['', ...temasDosGuias(INDICE).map((t) => t.tema)]) {
        clicar(p.chips.find((a) => a.getAttribute('data-tema') === tema));
        for (const q of pesquisas) {
          escrever(p.campo, q);
          relogio.avancar(280);
          assert.deepEqual(daLista(p.lista), doServidorPara({ q, tema, ordem, mes: 12 }), JSON.stringify({ q, tema, ordem }));
          casos++;
        }
      }
    }
    assert.ok(casos >= 100, 'casos: ' + casos);
  });

  test('a época vem do data-mes da lista: sem pesquisa, a relevância põe primeiro os da época', async () => {
    for (const mes of [1, 5, 8, 10]) {
      const p = paginaTodos({ q: 'renda', mes });
      const { relogio } = correrScript(p.doc);
      p.campo.focus();
      await assentar();
      escrever(p.campo, '');
      relogio.avancar(0);
      assert.deepEqual(daLista(p.lista), doServidorPara({ q: '', mes }), 'mês ' + mes);
    }
  });

  test('espera 280 ms depois da última letra; o Enter aplica logo e não recarrega', async () => {
    const p = paginaTodos();
    const { relogio, urls } = correrScript(p.doc);
    const antes = daLista(p.lista);
    p.campo.focus();
    await assentar();
    for (const q of ['r', 're', 'rec', 'reci']) { escrever(p.campo, q); relogio.avancar(150); }
    assert.deepEqual(daLista(p.lista), antes, 'a escrever, ainda nada');
    relogio.avancar(129);
    assert.deepEqual(daLista(p.lista), antes, 'aos 279 ms, ainda nada');
    relogio.avancar(1);
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'reci', mes: 12 }), 'aos 280 ms, aplica');
    escrever(p.campo, 'imi');
    const ev = submeter(p.form);
    assert.equal(ev.defaultPrevented, true, 'o Enter não recarrega a página');
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'imi', mes: 12 }), 'e aplica logo');
    assert.equal(urls.at(-1), '/guias/todos?q=imi');
    relogio.avancar(1000);
    assert.deepEqual(p.doc.submetidos, []);
  });

  test('os chips e as ordens: aria-current, href, contagens, campos escondidos e URL acompanham', async () => {
    const p = paginaTodos();
    const { relogio, urls } = correrScript(p.doc);
    p.campo.focus();
    await assentar();
    escrever(p.campo, 'renda');
    relogio.avancar(280);
    assert.equal(urls.at(-1), '/guias/todos?q=renda', 'sem tema nem a ordem por omissão');
    const irs = p.chips.find((a) => a.getAttribute('data-tema') === 'IRS do senhorio');
    const ev = clicar(irs);
    assert.equal(ev.defaultPrevented, true, 'o chip não recarrega');
    assert.equal(irs.getAttribute('aria-current'), 'true');
    assert.equal(p.chips.filter((a) => a.getAttribute('aria-current') === 'true').length, 1, 'só um chip ligado');
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'renda', tema: 'IRS do senhorio', mes: 12 }));
    assert.equal(urls.at(-1), '/guias/todos?q=renda&tema=IRS+do+senhorio');
    const az = p.ordens.find((a) => a.getAttribute('data-ordem') === 'az');
    assert.equal(clicar(az).defaultPrevented, true);
    assert.equal(az.getAttribute('aria-current'), 'true');
    assert.equal(p.ordens.filter((a) => a.getAttribute('aria-current') === 'true').length, 1, 'só uma ordem ligada');
    assert.equal(urls.at(-1), '/guias/todos?q=renda&tema=IRS+do+senhorio&ordem=az');
    // os href levam o resto da pesquisa, para abrir noutra aba dar o mesmo
    for (const a of p.chips) {
      const t = a.getAttribute('data-tema');
      assert.equal(a.getAttribute('href'), '/guias/todos?q=renda' + (t ? '&tema=' + encodeURIComponent(t).replace(/%20/g, '+') : '') + '&ordem=az', t);
      const n = a.querySelector('[data-n]');
      if (n) assert.equal(n.textContent, String(procurar(INDICE, { q: 'renda', tema: t }).length), 'a contagem de ' + t + ' é com o q de agora');
    }
    assert.equal(p.ordens.find((a) => a.getAttribute('data-ordem') === 'relevancia').getAttribute('href'), '/guias/todos?q=renda&tema=IRS+do+senhorio');
    // os campos escondidos do form, para o Enter sem JS guardar o tema e a ordem
    const escondidos = () => Object.fromEntries(p.form.querySelectorAll('input[type="hidden"]').map((i) => [i.getAttribute('name'), i.value]));
    assert.deepEqual(escondidos(), { tema: 'IRS do senhorio', ordem: 'az' });
    clicar(p.chips.find((a) => a.getAttribute('data-tema') === ''));
    clicar(p.ordens.find((a) => a.getAttribute('data-ordem') === 'relevancia'));
    assert.deepEqual(escondidos(), {}, 'sem tema e na ordem por omissão, os escondidos saem');
    assert.equal(urls.at(-1), '/guias/todos?q=renda');
    escrever(p.campo, 'Recibos');
    relogio.avancar(280);
    const arr = p.chips.find((a) => a.getAttribute('data-tema') === 'Arrendamento').querySelector('[data-n]');
    assert.equal(arr.textContent, String(procurar(INDICE, { q: 'Recibos', tema: 'Arrendamento' }).length), 'as contagens seguem as letras');
    // um clique para outra aba fica com o browser
    const outra = clicar(p.chips[1], { ctrlKey: true });
    assert.equal(outra.defaultPrevented, false);
    assert.equal(clicar(p.ordens[1], { button: 1 }).defaultPrevented, false);
  });

  test('o estado de partida é o que o servidor desenhou (o tema e a ordem ligados)', async () => {
    const p = paginaTodos({ q: 'renda', tema: 'Arrendamento', ordem: 'recentes' });
    const { relogio, urls } = correrScript(p.doc);
    p.campo.focus();
    await assentar();
    escrever(p.campo, 'renda atraso');
    relogio.avancar(280);
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'renda atraso', tema: 'Arrendamento', ordem: 'recentes', mes: 12 }));
    assert.equal(urls.at(-1), '/guias/todos?q=renda+atraso&tema=Arrendamento&ordem=recentes');
  });

  test('a contagem pelo molde do servidor, no singular e no plural, e o vazio com o «Limpar a pesquisa»', async () => {
    const p = paginaTodos();
    const { relogio, urls } = correrScript(p.doc);
    p.campo.focus();
    await assentar();
    escrever(p.campo, '"renda em atraso"');
    relogio.avancar(280);
    assert.equal(p.contagem.textContent, '1 guia');
    assert.equal(p.vazio.hidden, true);
    const escritas = p.contagem.escritas;
    escrever(p.campo, '"renda em atraso" ');
    relogio.avancar(280);
    assert.equal(p.contagem.escritas, escritas, 'o mesmo número não se escreve outra vez (o leitor de ecrã não o repete)');
    escrever(p.campo, 'xyzw');
    relogio.avancar(280);
    assert.equal(p.contagem.textContent, '0 guias');
    assert.equal(p.vazio.hidden, false, 'sem nenhum, o vazio aparece');
    assert.deepEqual(daLista(p.lista).vistos, []);
    const ev = clicar(p.limpar);
    assert.equal(ev.defaultPrevented, true, 'limpa sem recarregar');
    assert.equal(p.campo.value, '');
    assert.equal(p.doc.activeElement, p.campo, 'e o foco volta ao campo');
    assert.equal(p.vazio.hidden, true);
    assert.equal(p.contagem.textContent, SLUGS.length + ' guias');
    assert.deepEqual(daLista(p.lista).vistos.length, SLUGS.length);
    assert.equal(urls.at(-1), '/guias/todos');
    // com um tema, o «Limpar a pesquisa» fica com ele (e o href diz o mesmo)
    clicar(p.chips.find((a) => a.getAttribute('data-tema') === 'Arrendamento'));
    escrever(p.campo, 'xyzw');
    relogio.avancar(280);
    assert.equal(p.limpar.getAttribute('href'), '/guias/todos?tema=Arrendamento');
    clicar(p.limpar);
    assert.deepEqual(daLista(p.lista), doServidorPara({ tema: 'Arrendamento', mes: 12 }));
  });

  test('o × do campo: aparece com texto, limpa só o texto sem recarregar e devolve o foco; o campo esvaziado aplica logo', async () => {
    const p = paginaTodos({ q: 'imi' });
    const { relogio, urls } = correrScript(p.doc);
    p.campo.focus();
    await assentar();
    escrever(p.campo, '');
    assert.equal(daLista(p.lista).vistos.length, SLUGS.length, 'sem os 280 ms');
    assert.equal(p.doc.activeElement, p.campo);
    assert.equal(p.cruz.hidden, true, 'sem texto, o × esconde-se');
    escrever(p.campo, 'r');
    assert.equal(p.cruz.hidden, false, 'com a primeira letra, aparece logo');
    relogio.avancar(280);
    clicar(p.chips.find((a) => a.getAttribute('data-tema') === 'Arrendamento'));
    assert.equal(p.cruz.getAttribute('href'), '/guias/todos?tema=Arrendamento', 'sem JS dá o mesmo: fica com o tema');
    p.fora.focus();
    const ev = clicar(p.cruz);
    assert.equal(ev.defaultPrevented, true);
    assert.equal(p.campo.value, '');
    assert.equal(p.doc.activeElement, p.campo, 'o foco volta ao campo');
    assert.equal(p.cruz.hidden, true);
    assert.deepEqual(daLista(p.lista), doServidorPara({ tema: 'Arrendamento', mes: 12 }));
    assert.equal(urls.at(-1), '/guias/todos?tema=Arrendamento');
  });

  test('o índice pede-se uma vez só, no primeiro foco, e não antes', async () => {
    const p = paginaTodos();
    const { fetch, relogio } = correrScript(p.doc);
    assert.deepEqual(fetch.pedidos, [], 'ao abrir a página, nada');
    p.campo.focus();
    p.fora.focus();
    p.campo.focus();
    escrever(p.campo, 'renda');
    await assentar();
    relogio.avancar(280);
    escrever(p.campo, 'rendas');
    relogio.avancar(280);
    submeter(p.form);
    assert.deepEqual(fetch.pedidos, ['/paginas/guias.json']);
  });

  test('a primeira letra antes de o índice chegar espera por ele; um chip antes do foco também', async () => {
    const p = paginaTodos();
    const { relogio } = correrScript(p.doc);
    escrever(p.campo, 'imi');
    relogio.avancar(280);
    await assentar();
    assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'imi', mes: 12 }));
    const q = paginaTodos();
    correrScript(q.doc);
    const ev = clicar(q.chips.find((a) => a.getAttribute('data-tema') === 'Arrendamento'));
    assert.equal(ev.defaultPrevented, true);
    await assentar();
    assert.deepEqual(daLista(q.lista), doServidorPara({ tema: 'Arrendamento', mes: 12 }));
  });

  test('sem índice (rede em baixo, erro, JSON que não é o índice, sem fetch), nada parte e tudo segue por GET', async () => {
    for (const [nome, f] of [['rede em baixo', fetchFalso('falha')], ['erro 500', fetchFalso('500')], ['JSON que não é o índice', fetchFalso('lixo')],
      ['sem fetch', null]]) {
      const p = paginaTodos({ q: 'renda' });
      const antes = daLista(p.lista);
      const { relogio, urls } = correrScript(p.doc, { fetch: f });
      p.campo.focus();
      escrever(p.campo, 'imi');
      await assentar();
      relogio.avancar(1000);
      assert.deepEqual(daLista(p.lista), antes, nome + ': a lista fica como o servidor a deixou');
      assert.deepEqual(urls, [], nome);
      assert.equal(submeter(p.form).defaultPrevented, false, nome + ': o Enter segue por GET');
      assert.equal(clicar(p.chips[1]).defaultPrevented, false, nome + ': o chip segue a ligação');
      assert.equal(clicar(p.ordens[2]).defaultPrevented, false, nome + ': a ordem também');
      assert.equal(clicar(p.limpar).defaultPrevented, false, nome + ': e o limpar');
    }
  });

  test('o Enter e o chip antes de se saber que o índice falhou: seguem por GET quando falha', async () => {
    const p = paginaTodos();
    const sitio = { pathname: '/guias/todos', search: '', hash: '', href: '' };
    correrScript(p.doc, { fetch: fetchFalso('falha'), location: sitio });
    p.campo.value = 'imi';
    assert.equal(submeter(p.form).defaultPrevented, true, 'à espera do índice');
    await assentar();
    assert.deepEqual(p.doc.submetidos, [p.form], 'falhou: o form segue por GET');
    const q = paginaTodos();
    const outro = { pathname: '/guias/todos', search: '', hash: '', href: '' };
    correrScript(q.doc, { fetch: fetchFalso('falha'), location: outro });
    const chip = q.chips.find((a) => a.getAttribute('data-tema') === 'Arrendamento');
    clicar(chip);
    await assentar();
    assert.equal(outro.href, chip.getAttribute('href'), 'falhou: segue a ligação do chip');
  });

  test('sem history.replaceState a pesquisa faz-se na mesma', async () => {
    for (const historia of [null, {}]) {
      const p = paginaTodos();
      const { relogio } = correrScript(p.doc, { history: historia });
      p.campo.focus();
      await assentar();
      escrever(p.campo, 'imi');
      relogio.avancar(280);
      assert.deepEqual(daLista(p.lista), doServidorPara({ q: 'imi', mes: 12 }));
    }
  });
});

describe('as sugestões nas outras páginas', () => {
  // As sugestões à vista: [{nome, tema, href}], a ligação para todos, a linha do vazio e o status.
  function sugestoes(f) {
    return {
      aberta: !f.caixa.hidden,
      itens: f.caixa.querySelectorAll('a.sugestao').map((a) => ({
        nome: a.querySelector('span.sugestao-nome').textContent,
        tema: a.querySelector('span.sugestao-tema').textContent,
        href: a.getAttribute('href'),
      })),
      todos: f.caixa.querySelector('a.sugestoes-todos'),
      vazio: f.caixa.querySelector('p.sugestoes-vazio'),
      status: f.form.querySelector('[role="status"]'),
    };
  }

  test('até cinco, com o nome curto e o tema, pela relevância, e «Ver todos os resultados»', async () => {
    const p = paginaGuia(12);
    const { relogio } = correrScript(p.doc);
    const f = p.lupa;
    f.campo.focus();
    await assentar();
    escrever(f.campo, 'renda');
    relogio.avancar(279);
    assert.equal(sugestoes(f).aberta, false, 'espera 280 ms');
    relogio.avancar(1);
    const s = sugestoes(f);
    const res = procurar(INDICE, { q: 'renda', mes: 12 });
    assert.ok(res.length > 5, 'a pesquisa dá mais de cinco: ' + res.length);
    assert.equal(s.aberta, true);
    assert.deepEqual(s.itens, res.slice(0, 5).map((e) => ({ nome: e.nomeCurto, tema: e.tema, href: '/guias/' + e.slug })));
    assert.equal(f.caixa.querySelector('ul.sugestoes-lista').querySelectorAll('li').length, 5);
    assert.equal(s.todos.textContent, 'Ver todos os resultados');
    assert.equal(s.todos.getAttribute('href'), '/guias/todos?q=renda');
    assert.equal(s.vazio, null);
    assert.equal(s.status.className, 'so-leitor', 'o status é só para o leitor de ecrã');
    assert.equal(s.status.textContent, res.length + ' guias encontrados, 5 nas sugestões');
    assert.equal(f.caixa.contains(s.status), false, 'fora da caixa, que nasce escondida');
    assert.equal(f.campo.getAttribute('aria-controls'), f.caixa.id);
    // o nome e o tema não se leem colados
    assert.equal(f.caixa.querySelector('a.sugestao').textContent, res[0].nomeCurto + ', ' + res[0].tema);
  });

  test('o leitor de ecrã ouve quantas há, sem repetir a cada letra o mesmo número', async () => {
    const p = paginaGuia();
    const { relogio } = correrScript(p.doc);
    const f = p.lupa;
    f.campo.focus();
    await assentar();
    escrever(f.campo, 'imi');
    relogio.avancar(280);
    const status = sugestoes(f).status;
    const n = procurar(INDICE, { q: 'imi' }).length;
    assert.equal(status.textContent, n === 1 ? '1 guia encontrado' : n + ' guias encontrados');
    const escritas = status.escritas;
    escrever(f.campo, 'imi ');
    relogio.avancar(280);
    assert.equal(status.escritas, escritas, 'o mesmo número não se volta a dizer');
    escrever(f.campo, '"renda em atraso"');
    relogio.avancar(280);
    assert.equal(status.textContent, '1 guia encontrado');
  });

  test('sem resultados, uma linha que o diz e a mesma ligação; com o campo vazio, escondidas', async () => {
    const p = paginaGuia();
    const { relogio } = correrScript(p.doc);
    const f = p.gaveta;
    f.details.open = true;
    f.campo.focus();
    await assentar();
    escrever(f.campo, 'xyzw <b>');
    relogio.avancar(280);
    const s = sugestoes(f);
    assert.equal(s.aberta, true);
    assert.deepEqual(s.itens, []);
    assert.equal(s.vazio.textContent, 'Nenhum guia encontrado para «xyzw <b>».', 'o que se escreveu vai como texto');
    assert.equal(s.todos.getAttribute('href'), '/guias/todos?q=xyzw+%3Cb%3E');
    assert.equal(s.status.textContent, 'Nenhum guia encontrado');
    escrever(f.campo, '   ');
    assert.equal(sugestoes(f).aberta, false, 'só espaços: escondidas, logo');
    assert.equal(f.caixa.firstChild, null);
    assert.equal(sugestoes(f).status.textContent, '');
  });

  test('o teclado: a seta para baixo entra, as setas andam, o Escape fecha e devolve o foco', async () => {
    const p = paginaGuia();
    const { relogio } = correrScript(p.doc);
    const f = p.lupa;
    f.details.open = true;
    await assentar();
    escrever(f.campo, 'renda');
    relogio.avancar(280);
    const ls = f.caixa.querySelectorAll('a[href]');
    assert.equal(ls.length, 6, 'cinco sugestões e a ligação para todos');
    assert.equal(tecla(f.campo, 'ArrowDown').defaultPrevented, true);
    assert.equal(p.doc.activeElement, ls[0]);
    tecla(ls[0], 'ArrowDown');
    assert.equal(p.doc.activeElement, ls[1]);
    for (let k = 0; k < 10; k++) tecla(p.doc.activeElement, 'ArrowDown');
    assert.equal(p.doc.activeElement, ls[5], 'a última fica');
    tecla(ls[5], 'ArrowUp');
    assert.equal(p.doc.activeElement, ls[4]);
    tecla(ls[1], 'ArrowUp');
    tecla(ls[0], 'ArrowUp');
    assert.equal(p.doc.activeElement, f.campo, 'da primeira, a seta para cima volta ao campo');
    tecla(f.campo, 'ArrowDown');
    tecla(ls[0], 'ArrowDown');
    const esc = tecla(p.doc.activeElement, 'Escape');
    assert.equal(esc.defaultPrevented, true);
    assert.equal(sugestoes(f).aberta, false, 'o Escape fecha');
    assert.equal(p.doc.activeElement, f.campo, 'e o foco volta ao campo');
    assert.equal(f.campo.value, 'renda', 'sem apagar o que se escreveu');
    assert.equal(f.details.open, true, 'e a lupa fica aberta');
    // a seta para baixo volta a abrir
    tecla(f.campo, 'ArrowDown');
    assert.equal(sugestoes(f).aberta, true);
    assert.equal(p.doc.activeElement, f.caixa.querySelectorAll('a[href]')[0]);
    // o Escape no campo com as sugestões abertas fecha-as e não apaga o campo
    f.campo.focus();
    assert.equal(tecla(f.campo, 'Escape').defaultPrevented, true);
    assert.equal(sugestoes(f).aberta, false);
    assert.equal(f.details.open, true);
    // outra vez, já fechadas: fecha a lupa e o foco vai para o botão dela
    tecla(f.campo, 'Escape');
    assert.equal(f.details.open, false);
    assert.equal(p.doc.activeElement, f.summary);
  });

  test('o Tab para fora e o clique fora fecham; o clique dentro não; tocar outra vez no campo reabre', async () => {
    const p = paginaGuia();
    const { relogio } = correrScript(p.doc);
    const f = p.lupa;
    f.details.open = true;
    await assentar();
    escrever(f.campo, 'renda');
    relogio.avancar(280);
    const ls = f.caixa.querySelectorAll('a[href]');
    ls[0].focus();
    ls[5].focus();
    assert.equal(sugestoes(f).aberta, true, 'o Tab entre as sugestões não fecha');
    clicar(ls[1].querySelector('span.sugestao-nome'));
    assert.equal(sugestoes(f).aberta, true, 'o clique dentro não fecha');
    p.fora.focus();
    assert.equal(sugestoes(f).aberta, false, 'o Tab para fora fecha');
    f.campo.focus();
    assert.equal(sugestoes(f).aberta, false, 'o foco sozinho não reabre (o Escape devolve-o ao campo)');
    clicar(f.campo);
    assert.equal(sugestoes(f).aberta, true, 'tocar no campo reabre');
    clicar(p.fora);
    assert.equal(sugestoes(f).aberta, false, 'o clique fora fecha');
  });

  test('o Enter segue para a /guias/todos pelo form (não se apanha)', async () => {
    const p = paginaGuia();
    const { relogio } = correrScript(p.doc);
    escrever(p.lupa.campo, 'renda');
    await assentar();
    relogio.avancar(280);
    assert.equal(submeter(p.lupa.form).defaultPrevented, false);
  });

  test('a lupa a abrir leva o foco ao campo dela; a gaveta não rouba o foco; a fechar, as sugestões fecham', async () => {
    const p = paginaGuia();
    const { fetch, relogio } = correrScript(p.doc);
    p.lupa.details.open = true;
    assert.equal(p.doc.activeElement, p.lupa.campo);
    await assentar();
    assert.deepEqual(fetch.pedidos, ['/paginas/guias.json'], 'e o índice pede-se');
    p.gaveta.summary.focus();
    p.gaveta.details.open = true;
    assert.equal(p.doc.activeElement, p.gaveta.summary, 'no telemóvel o teclado não salta ao abrir o menu');
    escrever(p.gaveta.campo, 'imi');
    relogio.avancar(280);
    assert.equal(sugestoes(p.gaveta).aberta, true);
    p.gaveta.details.open = false;
    assert.equal(sugestoes(p.gaveta).aberta, false);
    assert.deepEqual(fetch.pedidos, ['/paginas/guias.json'], 'os dois forms partilham o índice: um pedido só');
  });

  test('uma pesquisa à espera do índice não reabre depois do Escape', async () => {
    const p = paginaGuia();
    const { relogio } = correrScript(p.doc);
    escrever(p.lupa.campo, 'renda');
    relogio.avancar(280);
    tecla(p.lupa.campo, 'Escape');
    await assentar();
    assert.equal(sugestoes(p.lupa).aberta, false);
  });

  test('sem índice, nada aparece e nada parte', async () => {
    for (const f of [fetchFalso('falha'), fetchFalso('lixo'), null]) {
      const p = paginaGuia();
      const { relogio } = correrScript(p.doc, { fetch: f });
      escrever(p.lupa.campo, 'renda');
      await assentar();
      relogio.avancar(1000);
      tecla(p.lupa.campo, 'ArrowDown');
      clicar(p.lupa.campo);
      assert.equal(sugestoes(p.lupa).aberta, false);
      assert.equal(submeter(p.lupa.form).defaultPrevented, false, 'o Enter segue por GET');
    }
  });
});

describe('os textos que o script escreve', () => {
  test('português de Portugal: sem pontos de exclamação nem hífen como pontuação, com as aspas da casa', () => {
    const textos = [...GUIAO_PESQUISA_GUIAS.matchAll(/'([^'\n]*[A-Za-zÀ-ú][^'\n]*)'/g)].map((m) => m[1])
      .filter((t) => /\s/.test(t) && !/[{}()=;]/.test(t));
    assert.ok(textos.includes('Ver todos os resultados'), textos.join(' | '));
    for (const t of textos) {
      assert.doesNotMatch(t, /!/, t);
      assert.doesNotMatch(t, / - /, t);
      assert.doesNotMatch(t, /"/, t);
    }
    assert.match(GUIAO_PESQUISA_GUIAS, /'Nenhum guia encontrado para «'/);
  });
});
