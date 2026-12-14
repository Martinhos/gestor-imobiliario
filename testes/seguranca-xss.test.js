// O HTML guardado num registo não corre na app de quem o abre (KAN-462).
//
// Um colaborador com um cargo pequeno (marcar visitas, criar contratos) ou um
// comproprietário grava pela /api/sync o registo que quiser, com texto onde a
// app espera um número ou uma data. A app do dono pintava esses campos sem
// escape: o dia do pagamento e o aumento na ficha do contrato (ctKv), e os
// value="${…}" dos formulários de editar (a data de nascimento, a validade do
// CC, a do certificado energético, a renda, as taxas da hipoteca…). Um
// <div class="modal open" data-click="…"> do tamanho do ecrã chegava para um
// toque do dono correr qualquer função da app com a sessão dele; a CSP não o
// trava, porque a gramática data-click não precisa de script.
//
// Dois lados:
// - estático: nenhum value="${…}" nos ficheiros de web/app e web/cloud deixa
//   passar um valor sem o esc() (as exceções são três formatadores de euros
//   que só devolvem algarismos, e o teste prova-o), o ctKv escapa o valor, e
//   cada ctKvHtml (o valor que já é HTML) está numa lista curta e revista;
// - comportamento: a ficha do contrato e os formulários de editar o contrato,
//   o inquilino, o imóvel (com a hipoteca), o movimento e a visita, com um
//   registo envenenado em cada campo de número e de data, não criam nenhum
//   elemento nem atributo data-* com a ação da carga.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarApp, limpar, repor } from './arnes.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.join(AQUI, '..', 'web');

const app = carregarApp({ hoje: '2026-12-10' });
afterEach(() => repor(app));

/* ---------- o estático ---------- */

/* Os ficheiros de JavaScript da app e da nuvem.
   Recebe: nada.
   Devolve: [{nome, src}] — o caminho relativo a web/ e o texto (com LF). */
function ficheiros() {
  const out = [];
  for (const pasta of ['app', 'cloud']) {
    for (const f of fs.readdirSync(path.join(WEB, pasta)).filter((x) => x.endsWith('.js')).sort()) {
      out.push({ nome: pasta + '/' + f, src: fs.readFileSync(path.join(WEB, pasta, f), 'utf8').replace(/\r\n/g, '\n') });
    }
  }
  return out;
}

/* Salta uma string ou um template literal a começar em i.
   Recebe: s — o código; i — o índice da aspa de abertura.
   Devolve: o índice logo a seguir à aspa que fecha. */
function saltarTexto(s, i) {
  const q = s[i];
  for (let j = i + 1; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (q === '`' && s[j] === '$' && s[j + 1] === '{') { j = fimDaExpressao(s, j + 2); continue; }
    if (s[j] === q) return j + 1;
  }
  return s.length;
}

/* O fim de uma expressão que começa em i e acaba na chaveta que a fecha (a de
   um ${…}), saltando strings, templates e chavetas aninhadas.
   Recebe: s — o código; i — o primeiro carácter da expressão.
   Devolve: o índice da chaveta que fecha. */
function fimDaExpressao(s, i) {
  let fundo = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '\'' || c === '"' || c === '`') { j = saltarTexto(s, j) - 1; continue; }
    if (c === '{' || c === '(' || c === '[') fundo++;
    else if (c === ')' || c === ']') fundo--;
    else if (c === '}') { if (fundo === 0) return j; fundo--; }
  }
  return s.length;
}

/* Parte uma expressão pelo primeiro operador de topo dado (fora de
   parênteses, strings e templates).
   Recebe: e — a expressão; op — '?', ':' ou '||'.
   Devolve: o índice do operador, ou -1. */
function operadorDeTopo(e, op) {
  let fundo = 0, ternarios = 0;
  for (let j = 0; j < e.length; j++) {
    const c = e[j];
    if (c === '\'' || c === '"' || c === '`') { j = saltarTexto(e, j) - 1; continue; }
    if (c === '(' || c === '[' || c === '{') { fundo++; continue; }
    if (c === ')' || c === ']' || c === '}') { fundo--; continue; }
    if (fundo) continue;
    if (op === '?' && c === '?' && e[j + 1] !== '?' && e[j + 1] !== '.' && e[j - 1] !== '?') return j;
    if (op === ':') {
      if (c === '?' && e[j + 1] !== '?' && e[j + 1] !== '.' && e[j - 1] !== '?') ternarios++;
      else if (c === ':') { if (!ternarios) return j; ternarios--; }
    }
    if (op === '||' && c === '|' && e[j + 1] === '|') return j;
  }
  return -1;
}

/* Os formatadores que podem ir crus para um value="…": cada um passa o valor
   por Number e só devolve algarismos, a vírgula e o sinal (a prova está no
   teste «as exceções só devolvem algarismos»).
   - imvEurosNoCampo (imovel.js): os euros da ficha do imóvel (IMI, VPT, valores);
   - txMontanteNoCampo (movimento.js): o montante do movimento;
   - fiscoEurosNoCampo (fisco-quadros.js): os euros da demonstração do AIMI. */
const FORMATADORES_SEGUROS = ['imvEurosNoCampo', 'txMontanteNoCampo', 'fiscoEurosNoCampo'];

/* A chamada inteira a uma função: «nome(…)» sem mais nada à volta.
   Recebe: e — a expressão (aparada); nomes — os nomes aceites.
   Devolve: true ou false. */
function chamadaInteira(e, nomes) {
  const m = /^([A-Za-z_$][\w$]*)\(/.exec(e);
  if (!m || nomes.indexOf(m[1]) < 0) return false;
  let fundo = 0;
  for (let j = m[1].length; j < e.length; j++) {
    const c = e[j];
    if (c === '\'' || c === '"' || c === '`') { j = saltarTexto(e, j) - 1; continue; }
    if (c === '(') fundo++;
    else if (c === ')') { fundo--; if (fundo === 0) return j === e.length - 1; }
  }
  return false;
}

/* Uma expressão que pode ir para dentro de value="…": o esc(…) inteiro, um
   dos formatadores seguros, um literal sem marcas de HTML, ou um ?: cujos
   dois ramos o são. Um a||b só se os dois lados o forem.
   Recebe: e — a expressão.
   Devolve: true ou false. */
function seguroNoValue(e) {
  e = e.trim();
  while (e.startsWith('(') && chamadaInteira('x' + e, ['x'])) e = e.slice(1, -1).trim();
  const q = operadorDeTopo(e, '?');
  if (q > -1) {
    const resto = e.slice(q + 1), d = operadorDeTopo(resto, ':');
    return d > -1 && seguroNoValue(resto.slice(0, d)) && seguroNoValue(resto.slice(d + 1));
  }
  const ou = operadorDeTopo(e, '||');
  if (ou > -1) return seguroNoValue(e.slice(0, ou)) && seguroNoValue(e.slice(ou + 2));
  if (/^'[^'\\<>"&]*'$/.test(e) || /^"[^"\\<>'&]*"$/.test(e) || /^-?\d+(\.\d+)?$/.test(e)) return true;
  return chamadaInteira(e, ['esc'].concat(FORMATADORES_SEGUROS));
}

/* Cada ${…} dentro de um value="…" (logo à cabeça ou a meio do valor) nos
   ficheiros dados.
   Recebe: lista — [{nome, src}].
   Devolve: [{onde, expr}] — o ficheiro:linha e o texto da expressão. */
function interpolacoesEmValue(lista) {
  const out = [];
  for (const { nome, src } of lista) {
    let i = src.indexOf('value="');
    while (i > -1) {
      let j = i + 'value="'.length;
      while (j < src.length && src[j] !== '"' && src[j] !== '`' && src[j] !== '\n') {
        if (src.startsWith('${', j)) {
          const fim = fimDaExpressao(src, j + 2);
          out.push({ onde: nome + ':' + (src.slice(0, i).split('\n').length), expr: src.slice(j + 2, fim) });
          j = fim + 1;
        } else j++;
      }
      i = src.indexOf('value="', i + 1);
    }
  }
  return out;
}

/* Os argumentos de topo de cada chamada a uma função.
   Recebe: src — o código; nome — o nome da função.
   Devolve: [{linha, args}] — args é a lista dos textos dos argumentos. */
function chamadas(src, nome) {
  const out = [], re = new RegExp('(^|[^\\w$.])' + nome + '\\(', 'g');
  let m;
  while ((m = re.exec(src))) {
    const ini = m.index + m[0].length;
    const args = [];
    let fundo = 0, a = ini, j = ini;
    for (; j < src.length; j++) {
      const c = src[j];
      if (c === '\'' || c === '"' || c === '`') { j = saltarTexto(src, j) - 1; continue; }
      if (c === '(' || c === '[' || c === '{') fundo++;
      else if (c === ')' || c === ']' || c === '}') { if (fundo === 0) break; fundo--; }
      else if (c === ',' && fundo === 0) { args.push(src.slice(a, j).trim()); a = j + 1; }
    }
    args.push(src.slice(a, j).trim());
    out.push({ linha: src.slice(0, m.index).split('\n').length, args });
  }
  return out;
}

/* Os valores que entram no ctKvHtml já como HTML, cada um revisto: tudo o
   que vem de um registo lá dentro já vai escapado.
   - ctKv: o próprio ctKv, que lhe passa o texto já escapado;
   - ctDividasHtml: escapa o nome do mês e escreve os euros pelo euro2;
   - a renda em atraso: só datas pelo dPT, que devolve vazio a tudo o que não é uma data;
   - o n.º do contrato: escapado, ou o selo «Falta o n.º»;
   - o inquilino empresa: ctEmpresaDaFicha só devolve frases fixas ou um selo;
   - o IBAN: escapado dentro do <span>. */
const CTKVHTML_REVISTOS = [
  'esc(v)',
  'ctDividasHtml(dividas)',
  '`<span class="perigo">desde ${dPT(rec.until||rec.next)}</span>${rec.muted?\' · silenciada\':\'\'}`',
  'String(fisc.numero||\'\').trim()?esc(fisc.numero):\'<span class="badge red">Falta o n.º</span>\'',
  'empresa?empresa.kv:\'\'',
  '`<span class="ct-iban">${esc(fmtIBAN(c.iban))}</span>`',
];

describe('o estático: nenhum valor de registo entra cru no HTML', () => {
  test('o analisador apanha os casos crus que a auditoria encontrou, e deixa os escapados', () => {
    for (const cru of ["t.birth||''", 'c.payDay', "c.increase==null?'':dec(c.increase)", 'it.qty', "x?esc(a):b", 'dec(v)', "p.meses?p.meses:''"]) {
      assert.equal(seguroNoValue(cru), false, cru);
    }
    for (const ok of ["esc(t.birth||'')", "c.increase==null?'':esc(dec(c.increase))", "x?esc(a):''", "imvEurosNoCampo(p.vpt)", "esc(a)||''"]) {
      assert.equal(seguroNoValue(ok), true, ok);
    }
    assert.equal(seguroNoValue("esc(a)+b"), false, 'o esc tem de embrulhar a expressão inteira');
    const achados = interpolacoesEmValue([{ nome: 'x.js', src: 'const h=`<input value="${t.birth||\'\'}"><input value="${esc(t.cc)}"><input value="dia ${c.payDay}">`;' }]);
    assert.deepEqual(achados.map((x) => x.expr), ["t.birth||''", 'esc(t.cc)', 'c.payDay'], 'à cabeça e a meio do valor');
  });

  test('cada value="${…}" da app e da nuvem passa pelo esc() (ou por um formatador que só devolve algarismos)', () => {
    const todos = interpolacoesEmValue(ficheiros());
    assert.ok(todos.length > 100, 'o analisador encontrou os campos (' + todos.length + ')');
    const crus = todos.filter((x) => !seguroNoValue(x.expr));
    assert.deepEqual(crus.map((x) => x.onde + ' ' + x.expr), [], 'valores crus num value="…"');
  });

  test('as exceções só devolvem algarismos, a vírgula e o sinal, também com HTML no registo', () => {
    const carga = '"><div class="modal open" data-click="xssMarca()"></div>';
    for (const f of FORMATADORES_SEGUROS) {
      assert.equal(typeof app[f], 'function', f + ' existe');
      for (const v of [carga, '12.5' + carga, 1234.5, -3, null, '']) {
        assert.match(String(app[f](v)), /^[\d,.\u2212-]*$/, f + '(' + JSON.stringify(v) + ')');
      }
    }
  });

  test('o ctKv escapa o valor, e cada ctKvHtml (o valor já em HTML) está na lista revista', () => {
    const carga = '<div class="modal open" data-click="xssMarca()"></div>';
    const h = app.ctKv('Pagamento', 'no dia ' + carga);
    assert.doesNotMatch(h, /<div class="modal/, 'o ctKv deixou passar o HTML');
    assert.match(h, /no dia &lt;div class=&quot;modal open&quot;/);
    assert.equal(app.ctKv('Aumento anual', '2,5%'), '<div class="ct-kv"><span>Aumento anual</span><b>2,5%</b></div>', 'um valor legítimo fica igual');
    for (const { nome, src } of ficheiros()) {
      for (const c of chamadas(src, 'ctKvHtml')) {
        if (/^rot,html$/.test(c.args.join(','))) continue;   // a declaração
        assert.ok(CTKVHTML_REVISTOS.indexOf(c.args[1]) > -1, nome + ':' + c.linha + ' ctKvHtml com um valor por rever: ' + c.args[1]);
      }
      for (const c of chamadas(src, 'ctKv')) {
        assert.doesNotMatch(c.args[1] || '', /^esc\(/, nome + ':' + c.linha + ' o ctKv já escapa: o esc() à volta escapava duas vezes');
      }
    }
  });
});

/* ---------- o comportamento ---------- */

const MARCA = 'xssMarca';
/* A carga da auditoria, com uma marca nossa no lugar do delProp: fecha o
   atributo, abre uma camada do tamanho do ecrã com a ação, e reabre um campo
   para o resto do HTML não se partir. */
const CARGA = '"><div class="modal open" data-click="' + MARCA + '(\'P1\');_ok()"></div><input type="hidden" value="';
/* A mesma sem fechar o atributo: a que entra num texto (a ficha). */
const CARGA_TEXTO = '<div class="modal open" data-click="' + MARCA + '(\'P1\');_ok()"></div>';

/* As marcas de um HTML, como o browser as lê: o nome e os atributos de cada
   uma (os valores entre aspas podem ter > lá dentro).
   Recebe: html — o texto.
   Devolve: [{tag, attrs: {nome: valor}}]. */
function marcas(html) {
  const out = [], re = /<([a-zA-Z][\w-]*)((?:\s+[^\s=>/"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?)*)\s*\/?>/g;
  let m;
  while ((m = re.exec(html))) {
    const attrs = {}, ra = /([^\s=>/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;
    let a;
    while ((a = ra.exec(m[2]))) attrs[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
    out.push({ tag: m[1].toLowerCase(), attrs });
  }
  return out;
}

/* Confere que a carga não virou HTML: nenhuma marca com uma ação data-* que
   leve a marca da carga, nenhuma camada «modal open» dentro do corpo.
   Recebe: html — o corpo pintado; onde — o nome, para a mensagem.
   Devolve: nada — falha o teste se a carga correr. */
function semCarga(html, onde) {
  assert.ok(html.length > 200, onde + ': o corpo pintou-se');
  const ms = marcas(html);
  const acoes = ms.filter((x) => Object.keys(x.attrs).some((k) => (k.startsWith('data-') || k.startsWith('on')) && x.attrs[k].indexOf(MARCA) > -1));
  assert.deepEqual(acoes.map((x) => '<' + x.tag + ' ' + JSON.stringify(x.attrs) + '>'), [], onde + ': a carga criou uma ação');
  const camadas = ms.filter((x) => /(^|\s)modal(\s|$)/.test(x.attrs.class || '') && /(^|\s)open(\s|$)/.test(x.attrs.class || ''));
  assert.equal(camadas.length, 0, onde + ': a carga criou uma camada');
}

/* Um imóvel de um dono, com um quarto e uma hipoteca, um inquilino e um
   contrato, todos legítimos; o envenenado entra por cima.
   Recebe: nada.
   Devolve: nada — escreve em app.db. */
function base() {
  limpar(app);
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana', birth: '1990-04-02', ccValid: '2030-01-01' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Olivais', use: 'investimento', ownerIds: ['O1'], purchaseDate: '2019-05-06',
    loans: [{ id: 'L1', name: 'Aquisição', outstanding: 90000, years: 20, type: 'mista', rate: 2, euribor: 2, spread: 1, fixedYears: 5, start: '2020-01-10' }] })];
  app.db.contracts = [app.normContract({ id: 'C1', name: 'Ana · T2', propertyId: 'P1', tenantIds: ['T1'], rent: 800, payDay: 8, increase: 2.5,
    start: '2026-02-01', end: '2027-01-31', fisco: { estado: 'declarado', finalidade: 'hp', numero: '1234567' } })];
  app.db.transactions = [];
  app.db.recurring = [];
  app.foldState = {};
}

describe('o comportamento: um registo envenenado pinta-se como texto', () => {
  test('a ficha do contrato (ctFicha), com HTML no dia do pagamento, no aumento e nas rendas antecipadas', () => {
    base();
    Object.assign(app.db.contracts[0], { payDay: CARGA_TEXTO, payDayTo: CARGA_TEXTO, increase: CARGA_TEXTO, advance: '2' + CARGA_TEXTO, deposit: 900 });
    const h = app.ctFicha('C1');
    semCarga(h, 'ctFicha');
    assert.match(h, /no dia &lt;div class=&quot;modal open&quot;/, 'o dia aparece como texto');
  });

  test('a ficha do contrato com valores legítimos diz o mesmo de sempre: «no dia 8» e «2,5%»', () => {
    base();
    const h = app.ctFicha('C1');
    assert.match(h, /<div class="ct-kv"><span>Pagamento<\/span><b>no dia 8<\/b><\/div>/);
    assert.match(h, /<div class="ct-kv"><span>Aumento anual<\/span><b>2,5% · próximo a 01\/02\/2027<\/b><\/div>/);
    assert.match(h, /<span>N\.º do contrato<\/span><b>1234567<\/b>/);
  });

  test('o formulário do contrato (ctBody), com HTML em cada número e data, no inventário e nas chaves', () => {
    base();
    const c = app.db.contracts[0];
    Object.assign(c, { rent: CARGA, taxRate: CARGA, payDay: CARGA, payDayTo: CARGA, increase: CARGA, start: CARGA, end: CARGA, deposit: CARGA, advance: CARGA,
      inventory: [{ id: 'i1' + CARGA, name: 'Sofá', qty: CARGA, state: 'novo' }], keys: [{ id: 'k1' + CARGA, name: 'Porta', qty: CARGA }] });
    c.fisco = Object.assign({}, c.fisco, { extrasMensais: CARGA, rendaAnterior: CARGA, impostoEstrangeiro: { 2026: CARGA } });
    app.cForm = app.normContract(JSON.parse(JSON.stringify(c)));
    semCarga(app.ctBody(), 'ctBody');
  });

  test('o formulário do inquilino (personBody), com HTML na data de nascimento e na validade do CC', () => {
    base();
    app.perKind = 'tenant';
    app.perForm = app.normPerson({ id: 'T2', name: 'Candidato', birth: CARGA, ccValid: CARGA });
    const h = app.personBody();
    semCarga(h, 'personBody');
    assert.match(h, /<input id="pe_birth" type="date" value="&quot;&gt;&lt;div class=&quot;modal open/);
  });

  test('o formulário do imóvel (propBody), com HTML nas datas, nos quartos, nas quotas e na hipoteca', () => {
    base();
    const p = JSON.parse(JSON.stringify(app.db.properties[0]));
    Object.assign(p, { purchaseDate: CARGA, energyValid: CARGA, rentalMode: 'quartos', rooms: [{ id: 'r1' + CARGA, name: 'Quarto', parte: CARGA }],
      ownerShares: { O1: CARGA } });
    Object.assign(p.loans[0], { id: 'L1' + CARGA, rate: CARGA, euribor: CARGA, spread: CARGA, fixedYears: CARGA, amortFeeFix: CARGA, amortFeeVar: CARGA,
      produtos: [{ id: 'pr1' + CARGA, tipo: 'reducao_spread', spread: CARGA, meses: CARGA }] });
    app.pForm = app.normProp(p);
    semCarga(app.propBody(), 'propBody');
  });

  test('o formulário do movimento (txBody), com HTML na retenção e nas partes da divisão', () => {
    base();
    app.db.owners.push(app.normPerson({ id: 'O2', name: 'Eva' }));
    app.db.properties[0].ownerIds = ['O1', 'O2'];
    app.tForm = app.normTx({ kind: 'income', propertyId: 'P1', contractId: 'C1', amount: 800, date: '2026-11-01', category: 'Rendas', sub: 'Renda mensal',
      retencao: CARGA, split: { mode: 'value', parts: { O1: CARGA, O2: CARGA } } });
    semCarga(app.txBody(), 'txBody');
  });

  test('o formulário da visita (visBody), com HTML na data e nas horas', () => {
    base();
    app.visForm = app.normVisit({ id: 'V1', nomes: 'Ana', propertyId: 'P1', date: CARGA, start: CARGA, end: CARGA });
    semCarga(app.visBody(), 'visBody');
  });
});
