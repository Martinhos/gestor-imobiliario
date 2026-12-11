// O grafo dos roadmaps no back office (worker/src/equipa-objetivos-grafo.js): a
// rede no tempo de um nível de um roadmap. O pedaço do grafo é texto dentro de
// um String.raw que se junta ao guião dos ecrãs dos objetivos e corre na
// página do back office, debaixo da CSP_ESTRITA, a seguir ao guião principal e
// ao kanban: tem de fazer parse, de ser o texto do ficheiro tal e qual, de não
// escrever nada que a CSP recuse e de só declarar nomes seus (objg…). As
// contas do desenho (objgLayout, puras) provam-se a correr o pedaço numa
// caixa com o mínimo do browser: o x cresce com a data, as faixas não se
// sobrepõem, sem datas há camadas, uma seta por ligação e as do fim, a régua,
// a linha de hoje e o zoom a escalar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

import { GUIAO_OBJ_GRAFO, CSS_OBJ_GRAFO } from '../worker/src/equipa-objetivos-grafo.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import { GUIAO_KANBAN } from '../worker/src/equipa-kanban.js';
import { caixa } from './lib/kanban-caixa.js';
import { diaValido, diasEntre, somarDias } from '../worker/src/lib/objetivos.js';

const ler = (rel) => readFileSync(new URL('../' + rel, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// o código sem os comentários (que podem contar como era, ou citar o que não se faz)
const semComentarios = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
// um valor que vem da caixa (outro reino do vm) como um valor daqui, para o deepEqual
const js = (v) => JSON.parse(JSON.stringify(v));

/* Os atributos de evento do HTML, como no testes/kanban-cliente.test.js: com a
   lista, e não um on[a-z]+ qualquer, e o on…= apanha-se com ou sem aspas. */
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
function nomesDeTopo(src) {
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

/* A caixa do kanban (o mínimo do browser e os globais do guião principal) com
   o pedaço do grafo a correr por cima, como na página.
   Recebe: extra (opcional) — globais a juntar antes (um localStorage, por exemplo).
   Devolve: {ctx, acoesAntes, iconesAntes}. */
function comGrafo(extra) {
  const ctx = caixa();
  Object.assign(ctx, extra || {});
  const acoesAntes = Object.keys(ctx.ACOES), iconesAntes = Object.keys(ctx.ICONES);
  vm.runInContext(GUIAO_OBJ_GRAFO, ctx);
  return { ctx, acoesAntes, iconesAntes };
}

// um roadmap com data-alvo: 12 passos com dependências cruzadas, um feito, um atrasado, um a decorrer e um título comprido
const HOJE = '2026-12-11';
const PASSOS = [
  { id: 'p1', titulo: 'Pesquisa', inicio: '2026-12-01', fim: '2026-12-10', estado: 'feito' },
  { id: 'p2', titulo: 'Desenho', inicio: '2026-12-11', fim: '2027-01-05', estado: 'a-decorrer' },
  { id: 'p3', titulo: 'Contas e orçamento de toda a obra, com as três propostas dos empreiteiros lado a lado', inicio: '2026-12-01', fim: '2026-12-09', estado: 'atrasado' },
  { id: 'p4', titulo: 'Construir', inicio: '2027-01-06', fim: '2027-02-15', estado: 'por-fazer' },
  { id: 'p5', titulo: 'Licença', inicio: '2026-12-15', fim: '2027-01-20', estado: 'por-fazer' },
  { id: 'p6', titulo: 'Fornecedores', inicio: '2026-12-12', fim: '2026-12-30', estado: 'por-fazer' },
  { id: 'p7', titulo: 'Encomendas', inicio: '2027-01-02', fim: '2027-01-25', estado: 'por-fazer' },
  { id: 'p8', titulo: 'Testes', inicio: '2027-02-16', fim: '2027-03-01', estado: 'por-fazer' },
  { id: 'p9', titulo: 'Fotografias', inicio: '2027-02-20', fim: '2027-03-05', estado: 'por-fazer' },
  { id: 'p10', titulo: 'Anúncio', inicio: '2027-03-06', fim: '2027-03-20', estado: 'por-fazer' },
  { id: 'p11', titulo: 'Visitas', inicio: '2027-03-10', fim: '2027-03-28', estado: 'por-fazer' },
  { id: 'p12', titulo: 'Contrato', inicio: '2027-03-25', fim: '2027-03-31', estado: 'por-fazer' },
];
const LIGACOES = [
  ['p2', 'p1'], ['p4', 'p2'], ['p4', 'p3'], ['p5', 'p1'], ['p6', 'p3'], ['p7', 'p6'], ['p4', 'p7'], ['p4', 'p5'],
  ['p8', 'p4'], ['p9', 'p4'], ['p10', 'p9'], ['p11', 'p10'], ['p11', 'p8'], ['p12', 'p11'],
].map(([passo_id, depende_de]) => ({ passo_id, depende_de }));
const OPCOES = { dataAlvo: '2027-03-31', rotuloAlvo: 'Casa arrendada', hoje: HOJE };

// as caixas de um layout por id
const porId = (lay) => Object.fromEntries(lay.nos.map((n) => [n.id, n]));

describe('o pedaço do grafo no guião', () => {
  test('faz parse sozinho, por cima do guião principal e do kanban, e entra no GUIAO_OBJETIVOS', async () => {
    assert.ok(GUIAO_OBJ_GRAFO.length > 5000, 'controlo: o pedaço tem o grafo');
    assert.doesNotThrow(() => new Function(GUIAO_OBJ_GRAFO), 'o pedaço tem de fazer parse');
    assert.doesNotThrow(() => new Function(GUIAO + '\n' + GUIAO_KANBAN + '\n' + GUIAO_OBJ_GRAFO), 'os três juntos fazem parse');
    const { GUIAO_OBJETIVOS, CSS_OBJETIVOS } = await import('../worker/src/equipa-objetivos.js');
    assert.ok(GUIAO_OBJETIVOS.endsWith(GUIAO_OBJ_GRAFO), 'o grafo vem a seguir aos ecrãs, tal e qual');
    assert.ok(CSS_OBJETIVOS.endsWith(CSS_OBJ_GRAFO), 'e os estilos dele também');
  });

  test('é o texto do ficheiro tal e qual: um String.raw só, sem crases nem interpolações lá dentro, nada escrito a dobrar', () => {
    const fonte = ler('worker/src/equipa-objetivos-grafo.js');
    const inicio = fonte.indexOf('String.raw`');
    assert.ok(inicio > -1, 'o pedaço é um String.raw');
    assert.equal(fonte.indexOf('String.raw`', inicio + 1), -1, 'um pedaço só no ficheiro');
    const texto = fonte.slice(inicio + 'String.raw`'.length, fonte.indexOf('`;\n', inicio));
    assert.doesNotMatch(texto, /\$\{|`/, 'sem interpolações nem crases');
    assert.doesNotMatch(texto, /\\\\[n']/, 'e nada dobrado');
    assert.equal(GUIAO_OBJ_GRAFO, texto, 'o que está escrito é o que sai');
  });

  test('nada de alert(), prompt(), confirm() nem <select>', () => {
    const codigo = semComentarios(GUIAO_OBJ_GRAFO);
    assert.ok(codigo.length > GUIAO_OBJ_GRAFO.length / 2, 'controlo: tirar os comentários deixou o código');
    for (const re of [/\balert\(/, /\bprompt\(/, /\bconfirm\(/, /<select/i]) assert.doesNotMatch(codigo, re);
  });

  test('o HTML que escreve não leva on…= nem style= (a CSP_ESTRITA não os corria); mexe por CSSOM', () => {
    const maus = [...GUIAO_OBJ_GRAFO.matchAll(RE_ON), ...GUIAO_OBJ_GRAFO.matchAll(RE_STYLE)].map((m) => m[0]);
    assert.deepEqual(maus, []);
    assert.doesNotMatch(GUIAO_OBJ_GRAFO, /\son[a-z]+\s*=/i, 'nem uma variável começada por on à frente de um =');
    assert.doesNotMatch(GUIAO_OBJ_GRAFO, /\sstyle\s*=/i);
    assert.doesNotMatch(GUIAO_OBJ_GRAFO, /setAttribute\(\s*['"](?:on[a-z]+|style)['"]/);
    assert.doesNotMatch(GUIAO_OBJ_GRAFO, /<style/i, 'nem folhas em linha');
    assert.match(GUIAO_OBJ_GRAFO, /e\.style\.left = no\.x \+ 'px'/, 'controlo: as caixas vão para o sítio por CSSOM');
    assert.equal([...' onclick="x"'.matchAll(RE_ON)].length, 1, 'controlo: a expressão apanha um on…=');
  });

  test('os nomes de topo são do grafo (objg…, OBJG_…), só var e function, e nenhum é do guião principal nem do kanban', () => {
    const nomes = nomesDeTopo(GUIAO_OBJ_GRAFO);
    assert.ok(nomes.length > 30, 'controlo: achou os nomes');
    assert.deepEqual(nomes.filter((n) => !/^(?:objg[A-Z]|OBJG_)/.test(n.nome)), []);
    assert.deepEqual(nomes.filter((n) => n.tipo !== 'var' && n.tipo !== 'function'), [], 'num script clássico só var e function ficam em window');
    const deFora = new Set([...nomesDeTopo(GUIAO), ...nomesDeTopo(GUIAO_KANBAN)].map((n) => n.nome));
    assert.ok(deFora.has('ACOES') && deFora.has('verKanban'), 'controlo: leu os do guião e os do kanban');
    assert.deepEqual(nomes.filter((n) => deFora.has(n.nome)).map((n) => n.nome), []);
    for (const n of ['objgLayout', 'objgPintar']) assert.ok(nomes.some((x) => x.nome === n && x.tipo === 'function'), n + ' é uma function');
  });

  test('regista só as ações e os desenhos dele (objg…), e o HTML só chama essas e a objAbrirPasso dos ecrãs', () => {
    const { ctx, acoesAntes, iconesAntes } = comGrafo();
    const novas = Object.keys(ctx.ACOES).filter((n) => !acoesAntes.includes(n));
    assert.deepEqual(novas.sort(), ['objgAfastar', 'objgAproximar']);
    for (const n of novas) assert.equal(typeof ctx.ACOES[n], 'function');
    const icones = Object.keys(ctx.ICONES).filter((n) => !iconesAntes.includes(n));
    assert.ok(icones.length >= 5, 'controlo: desenhou os ícones');
    assert.deepEqual(icones.filter((n) => !/^objg[A-Z]/.test(n)), []);
    const chamadas = new Set([...GUIAO_OBJ_GRAFO.matchAll(/comAcao\('(\w+)'/g)].map((m) => m[1]));
    assert.deepEqual([...chamadas].sort(), ['objAbrirPasso', 'objgAfastar', 'objgAproximar']);
    for (const e of ['objgFeito', 'objgADecorrer', 'objgPorFazer', 'objgAtrasado']) assert.ok(ctx.ICONES[e], e);
  });

  test('cada função tem o comentário com Recebe e Devolve', () => {
    const linhas = GUIAO_OBJ_GRAFO.split('\n');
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
    assert.ok(n > 25, 'controlo: achou as funções');
    assert.deepEqual(sem, []);
  });
});

describe('o CSS do grafo', () => {
  const semComent = CSS_OBJ_GRAFO.replace(/\/\*[\s\S]*?\*\//g, '');

  test('nenhum :hover fora de @media(hover:hover) and (pointer:fine), e as cores só por tokens', () => {
    const portao = '@media(hover:hover) and (pointer:fine){';
    let fora = semComent, i;
    while ((i = fora.indexOf(portao)) > -1) {
      let n = 0, j = i + portao.length - 1;
      for (; j < fora.length; j++) { if (fora[j] === '{') n++; else if (fora[j] === '}' && --n === 0) break; }
      fora = fora.slice(0, i) + fora.slice(j + 1);
    }
    assert.ok(fora.length < semComent.length, 'controlo: o portão existe');
    assert.doesNotMatch(fora, /:hover/);
    assert.doesNotMatch(semComent, /#[0-9a-f]{3,8}\b/i);
    assert.doesNotMatch(semComent, /\b(?:rgba?|hsla?|hwb|lab|lch|oklch|oklab)\(/i);
    assert.doesNotMatch(semComent, /:\s*(?:white|black|red|green|blue|gray|grey|orange|yellow|purple)\b/i);
    assert.doesNotMatch(semComent, /:root/);
    for (const t of ['--in', '--accent', '--danger', '--faint']) assert.match(semComent, new RegExp('var\\(' + t + '\\)'), 'usa ' + t);
  });

  test('todas as regras são de classes objg, cada estado tem cor na frente, e o movimento respeita o menos movimento', () => {
    const maus = [];
    for (const m of semComent.matchAll(/([^{}]+)\{/g)) {
      const sel = m[1].trim();
      if (/^@|^(?:from|to|\d+%)$/.test(sel)) continue;
      for (const s of sel.split(',')) if (!/\.objg/.test(s)) maus.push(s.trim());
    }
    assert.deepEqual(maus, []);
    // a cor da frente: o traço (border-color, ou o tracejado do por fazer) e o ícone de cada estado
    for (const e of ['feito', 'a-decorrer', 'atrasado']) {
      assert.match(semComent, new RegExp('\\.objg-e-' + e + '\\{[^}]*border-color:var\\(--'), e + ': o traço');
      assert.match(semComent, new RegExp('\\.objg-e-' + e + ' \\.objg-no-ic\\.i[^{]*\\{color:var\\(--'), e + ': o ícone');
    }
    assert.match(semComent, /\.objg-e-por-fazer\{border-style:dashed/, 'por fazer: o traço tracejado');
    assert.doesNotMatch(semComent, /transition:\s*all\b/);
    assert.doesNotMatch(semComent, /(?:transition|animation)[^;{}]*\b\d*\.?\d+m?s\b/, 'durações só por --rapido/--medio');
    assert.match(semComent, /@media\(prefers-reduced-motion:reduce\)\{[^@]*transition:none/);
    assert.match(semComent, /\.objg-caixa\{[^}]*overflow-x:auto[^}]*touch-action:pan-x pan-y/, 'a caixa desliza; a página não');
  });
});

describe('as contas do grafo (objgLayout)', () => {
  const { ctx } = comGrafo();

  test('as contas de datas copiadas da lib dão o mesmo que as dela', () => {
    const dias = ['2026-12-11', '2027-02-28', '2027-02-29', '2028-02-29', '2026-13-01', '2026-1-01', '', null, 20261211, '2026-12-31', '2026-03-29'];
    for (const d of dias) assert.equal(ctx.objgDia(d) !== null, diaValido(d), 'objgDia ' + d);
    const pares = [['2026-12-11', '2027-04-30'], ['2027-04-30', '2026-12-11'], ['2026-03-28', '2026-03-30'], ['2026-10-24', '2026-10-26'], ['2028-02-28', '2028-03-01']];
    for (const [a, b] of pares) assert.equal(ctx.objgDiasEntre(a, b), diasEntre(a, b), 'objgDiasEntre ' + a + ' ' + b);
    for (const [d, n] of [['2026-12-31', 1], ['2027-03-01', -1], ['2026-03-29', 7], ['2028-02-28', 1], ['2026-12-11', -400]]) {
      assert.equal(ctx.objgSomarDias(d, n), somarDias(d, n), 'objgSomarDias ' + d + ' ' + n);
    }
  });
  const layout = (passos, ligacoes, opcoes) => js(ctx.objgLayout(passos, ligacoes, opcoes));

  test('com datas, o x cresce com a data de início e a largura com a duração, nunca menos do que deixa ler o título', () => {
    const lay = layout(PASSOS, LIGACOES, OPCOES), n = porId(lay);
    assert.equal(lay.nos.length, 12);
    const porData = PASSOS.slice().sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0));
    for (let i = 1; i < porData.length; i++) {
      const a = n[porData[i - 1].id], b = n[porData[i].id];
      if (porData[i - 1].inicio === porData[i].inicio) assert.equal(a.x, b.x, 'o mesmo dia, o mesmo x');
      else assert.ok(b.x > a.x, porData[i].id + ' começa depois, mais à direita');
    }
    assert.ok(n.p4.w > n.p1.w, 'o Construir (41 dias) é mais largo do que a Pesquisa (10 dias)');
    for (const no of lay.nos) assert.ok(no.w >= 136 && no.h === 68, no.id + ': o mínimo para ler o título');
  });

  test('nenhuma caixa se sobrepõe a outra na mesma faixa, e uma cadeia fica na faixa de onde vem', () => {
    const lay = layout(PASSOS, LIGACOES, OPCOES);
    const faixas = new Set(lay.nos.map((no) => no.y));
    assert.ok(faixas.size >= 2, 'controlo: há mais de uma faixa');
    for (const a of lay.nos) for (const b of lay.nos) {
      if (a === b || a.y !== b.y) continue;
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x, a.id + ' e ' + b.id + ' sobrepõem-se');
    }
    // duas cadeias que não cabem juntas: a sobreposição empurra uma para baixo, e a seguinte de cada uma segue-a
    const c = layout([
      { id: 'a', titulo: 'A', inicio: '2027-01-01', fim: '2027-01-31', estado: 'por-fazer' },
      { id: 'b', titulo: 'B', inicio: '2027-01-10', fim: '2027-02-10', estado: 'por-fazer' },
      { id: 'a2', titulo: 'A2', inicio: '2027-03-01', fim: '2027-03-31', estado: 'por-fazer' },
      { id: 'b2', titulo: 'B2', inicio: '2027-02-20', fim: '2027-03-20', estado: 'por-fazer' },
    ], [{ passo_id: 'a2', depende_de: 'a' }, { passo_id: 'b2', depende_de: 'b' }], { hoje: '2027-01-01' });
    const m = porId(c);
    assert.notEqual(m.a.y, m.b.y, 'a e b não cabem na mesma faixa');
    assert.equal(m.b2.y, m.b.y, 'b2 segue b');
    assert.equal(m.a2.y, m.a.y, 'a2 segue a');
  });

  test('sem datas, as camadas são o caminho mais longo das dependências; sem régua nem hoje', () => {
    const passos = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, titulo: id.toUpperCase(), inicio: null, fim: null, estado: 'por-fazer' }));
    const lig = [['b', 'a'], ['c', 'b'], ['d', 'a'], ['c', 'd'], ['e', 'a']].map(([passo_id, depende_de]) => ({ passo_id, depende_de }));
    const lay = layout(passos, lig, { rotuloAlvo: 'O objetivo', hoje: HOJE }), n = porId(lay);
    assert.equal(lay.regua, null);
    assert.equal(lay.hojeX, null);
    assert.equal(n.b.x, n.d.x, 'b e d na mesma camada');
    assert.equal(n.e.x, n.b.x, 'e também (depende só de a)');
    assert.ok(n.a.x < n.b.x && n.b.x < n.c.x, 'a, depois b, depois c');
    assert.notEqual(n.b.y, n.d.y, 'b e d um por baixo do outro');
    assert.ok(lay.alvo.x > n.c.x + n.c.w, 'o nó do fim depois da última camada');
    // um passo sem dependências fica na primeira coluna, mesmo que venha no fim da lista
    const solto = layout([...passos, { id: 'f', titulo: 'F', estado: 'por-fazer' }], lig, {});
    assert.equal(porId(solto).f.x, porId(solto).a.x);
  });

  test('uma seta por ligação, mais as dos passos sem sucessores até ao nó do fim; as ligações que não servem não contam', () => {
    const lay = layout(PASSOS, LIGACOES, OPCOES);
    const doMeio = lay.setas.filter((s) => s.para !== null), doFim = lay.setas.filter((s) => s.para === null);
    assert.equal(doMeio.length, LIGACOES.length, 'uma por ligação');
    assert.deepEqual(doFim.map((s) => s.de).sort(), ['p12'], 'só o Contrato não tem quem dependa dele');
    for (const s of lay.setas) assert.match(s.d, /^M[\d. -]+(?:C[\d. -]+|L[\d. -]+Q[\d. -]+L[\d. -]+)M[\d. -]+L[\d. -]+L[\d. -]+$/, 'a curva (ou o cotovelo) e a ponta');
    const n = porId(lay), s = doMeio.find((x) => x.de === 'p6' && x.para === 'p7');
    assert.ok(s.d.startsWith('M' + (n.p6.x + n.p6.w) + ' ' + (n.p6.y + n.p6.h / 2) + 'C'), 'sai da direita da caixa de onde vem, em curva');
    assert.ok(s.d.includes('L' + n.p7.x + ' ' + (n.p7.y + n.p7.h / 2)), 'e chega à esquerda da outra, com a ponta');
    // a Pesquisa, alargada até se ler o título, acaba depois de o Desenho começar: a seta sai por baixo dela, em cotovelo
    const c = doMeio.find((x) => x.de === 'p1' && x.para === 'p2');
    assert.ok(n.p2.x < n.p1.x + n.p1.w && n.p2.y > n.p1.y, 'controlo: o Desenho começa antes de a Pesquisa acabar, mais abaixo');
    assert.match(c.d, /Q/, 'em cotovelo');
    const [, cx, cy] = /^M([\d.]+) ([\d.]+)/.exec(c.d).map(Number);
    assert.equal(cy, n.p1.y + n.p1.h, 'sai do fundo da Pesquisa');
    assert.ok(cx > n.p1.x && cx < n.p2.x, 'antes de o Desenho começar');
    // repetidas, de um passo a si mesmo, ou com um id que não está aqui: fora
    const lixo = [...LIGACOES, LIGACOES[0], { passo_id: 'p1', depende_de: 'p1' }, { passo_id: 'p1', depende_de: 'zz' }, null];
    assert.equal(layout(PASSOS, lixo, OPCOES).setas.length, lay.setas.length);
    // sem nó do fim (nem data-alvo nem rótulo), só as das ligações
    const sem = layout(PASSOS, LIGACOES, { hoje: HOJE });
    assert.equal(sem.alvo, null);
    assert.equal(sem.setas.length, LIGACOES.length);
  });

  test('a régua: o dia 1 de cada mês, abreviado, com o ano no primeiro e quando muda', () => {
    const lay = layout(PASSOS, LIGACOES, OPCOES);
    assert.deepEqual(lay.regua.map((m) => m.rotulo), ['dez 2026', 'jan 2027', 'fev', 'mar']);
    assert.deepEqual(lay.regua.map((m) => m.forte), [true, true, false, false]);
    const n = porId(lay);
    assert.equal(lay.regua[0].x, n.p1.x, 'dezembro começa onde começa a Pesquisa (1 dez)');
    const ppd = (lay.regua[2].x - lay.regua[1].x) / 31;
    assert.ok(Math.abs((lay.regua[3].x - lay.regua[2].x) - 28 * ppd) < 0.2, 'fevereiro tem 28 dias de largura');
    // quando as datas começam a meio de um mês longe do dia 1 seguinte, esse mês leva um rótulo logo no início
    const meio = layout([{ id: 'a', titulo: 'A', inicio: '2027-05-10', fim: '2027-07-20', estado: 'por-fazer' }], [], { hoje: '2027-05-10' });
    assert.deepEqual(meio.regua.map((m) => m.rotulo), ['mai 2027', 'jun', 'jul']);
    assert.equal(meio.regua[0].x, porId(meio).a.x);
    // os meses todos têm o nome certo
    const ano = layout([{ id: 'a', titulo: 'A', inicio: '2027-01-01', fim: '2027-12-31', estado: 'por-fazer' }], [], {});
    assert.deepEqual(ano.regua.map((m) => m.rotulo), ['jan 2027', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']);
  });

  test('a linha de hoje fica no meio do dia de hoje; longe das datas, não há linha', () => {
    const lay = layout(PASSOS, LIGACOES, OPCOES), n = porId(lay);
    // o Desenho começa hoje (11 dez): a linha cai meio dia depois do início dele
    const ppd = (lay.regua[2].x - lay.regua[1].x) / 31;
    assert.ok(Math.abs(lay.hojeX - (n.p2.x + ppd / 2)) < 0.2, 'hojeX ' + lay.hojeX + ' e o Desenho em ' + n.p2.x);
    const longe = layout(PASSOS, LIGACOES, { ...OPCOES, hoje: '2028-06-01' });
    assert.equal(longe.hojeX, null, 'um ano e meio depois do fim: sem linha');
    assert.deepEqual(longe.regua.map((m) => m.rotulo), lay.regua.map((m) => m.rotulo), 'e a régua não estica até lá');
    const perto = layout(PASSOS, LIGACOES, { ...OPCOES, hoje: '2026-11-20' });
    assert.ok(perto.hojeX !== null && perto.hojeX < porId(perto).p1.x, 'três semanas antes do início: a régua estica até hoje');
  });

  test('o nó do fim fica na data-alvo, a meio das faixas, com o rótulo e a data', () => {
    const lay = layout(PASSOS, LIGACOES, OPCOES), n = porId(lay);
    assert.equal(lay.alvo.rotulo, 'Casa arrendada');
    assert.equal(lay.alvo.data, '2027-03-31');
    const ppd = (lay.regua[2].x - lay.regua[1].x) / 31;
    // o Contrato acaba na data-alvo: o nó do fim começa no fim desse dia
    assert.ok(Math.abs(lay.alvo.x - (n.p12.x + 7 * ppd)) < 0.2, 'na data-alvo');
    const ys = lay.nos.map((no) => no.y), cima = Math.min(...ys), baixo = Math.max(...ys) + 68;
    assert.ok(Math.abs(lay.alvo.y + lay.alvo.h / 2 - (cima + baixo) / 2) < 0.2, 'a meio das faixas');
    assert.ok(lay.largura >= lay.alvo.x + lay.alvo.w, 'cabe na largura');
    assert.ok(lay.altura >= baixo, 'as faixas cabem na altura');
    // sem data-alvo mas com rótulo (um subnível sem datas no pai): a seguir à última caixa
    const sem = layout(PASSOS, LIGACOES, { rotuloAlvo: 'Pai', hoje: HOJE });
    const direita = Math.max(...sem.nos.map((no) => no.x + no.w));
    assert.ok(sem.alvo.x > direita && sem.alvo.data === null);
  });

  test('numa caixa de computador o roadmap inteiro cabe na largura dela; num telemóvel desliza', () => {
    const fora = (l) => l.alvo.x + l.alvo.w;
    const largo = layout(PASSOS, LIGACOES, { ...OPCOES, largura: 1100 });
    assert.ok(fora(largo) <= 1100, 'o nó do fim acaba dentro dos 1100px: ' + fora(largo));
    assert.ok(fora(largo) >= 1000, 'e usa a largura toda: ' + fora(largo));
    const semLargura = layout(PASSOS, LIGACOES, OPCOES);
    assert.ok(fora(semLargura) > 1100, 'sem a largura, o desenho de sempre (cerca de 1600px)');
    assert.deepEqual(layout(PASSOS, LIGACOES, { ...OPCOES, largura: 390 }), semLargura, 'a 390 é o mesmo que sem largura');
    const z2 = layout(PASSOS, LIGACOES, { ...OPCOES, largura: 1100, zoom: 2 });
    assert.ok(Math.abs(fora(z2) - 2 * fora(largo)) < 2, 'o zoom continua a escalar a partir do que cabe');
  });

  test('o zoom escala tudo: a 2 é o dobro de a 1, e fora dos limites encosta-se a eles', () => {
    const um = layout(PASSOS, LIGACOES, OPCOES), dois = layout(PASSOS, LIGACOES, { ...OPCOES, zoom: 2 });
    const perto = (a, b, onde) => assert.ok(Math.abs(a - b) <= 0.3, onde + ': ' + a + ' e ' + b);
    perto(dois.largura, um.largura * 2, 'largura');
    perto(dois.altura, um.altura * 2, 'altura');
    um.nos.forEach((no, i) => { for (const k of ['x', 'y', 'w', 'h']) perto(dois.nos[i][k], no[k] * 2, no.id + '.' + k); });
    um.regua.forEach((m, i) => perto(dois.regua[i].x, m.x * 2, 'régua ' + m.rotulo));
    perto(dois.hojeX, um.hojeX * 2, 'hoje');
    perto(dois.alvo.x, um.alvo.x * 2, 'alvo');
    assert.deepEqual(dois.nos.map((no) => no.y / dois.nos[0].y), um.nos.map((no) => no.y / um.nos[0].y), 'as mesmas faixas');
    assert.deepEqual(layout(PASSOS, LIGACOES, { ...OPCOES, zoom: 9 }), dois, 'acima do máximo é o máximo');
    const min = layout(PASSOS, LIGACOES, { ...OPCOES, zoom: 0.1 });
    assert.ok(min.nos.every((no) => no.h >= 44), 'no zoom mínimo, uma caixa continua com 44px de alto');
    assert.deepEqual(layout(PASSOS, LIGACOES, { ...OPCOES, zoom: 'x' }), um, 'um zoom que não é número é 1');
  });

  test('um passo sem datas num roadmap com datas entra logo a seguir aos de que depende, marcado sem datas', () => {
    const passos = [
      { id: 'a', titulo: 'A', inicio: '2027-01-01', fim: '2027-01-20', estado: 'feito' },
      { id: 'b', titulo: 'B', inicio: null, fim: null, estado: 'por-fazer' },
      { id: 'c', titulo: 'C', inicio: '2027-01-05', fim: '2027-01-06', estado: 'por-fazer' },
      { id: 'd', titulo: 'D', inicio: '2027-02-10', fim: '2027-01-01', estado: 'por-fazer' },
    ];
    const lay = layout(passos, [{ passo_id: 'b', depende_de: 'a' }], { hoje: '2027-01-01' }), n = porId(lay);
    assert.equal(n.b.semDatas, true);
    assert.equal(n.a.semDatas, undefined);
    const ppd = (n.c.x - n.a.x) / 4;
    assert.ok(Math.abs(n.b.x - (n.a.x + 20 * ppd)) < 0.2, 'b começa no dia a seguir ao fim de a');
    assert.equal(n.d.semDatas, true, 'um fim antes do início conta como sem datas');
  });
});

describe('o HTML do grafo', () => {
  const { ctx } = comGrafo();
  const g = { passos: PASSOS, ligacoes: LIGACOES, opcoes: OPCOES, zoom: 1 };

  test('cada caixa é um botão que abre o passo, com o título, as datas e o estado no aria-label e o ícone do estado', () => {
    const lay = ctx.objgLayout(PASSOS, LIGACOES, OPCOES);
    const html = ctx.objgNosHtml(lay, g);
    const botoes = [...html.matchAll(/<button type="button" class="objg-no objg-e-([a-z-]+)" data-acao="objAbrirPasso" data-arg="([^"]+)" aria-label="([^"]+)">/g)];
    assert.equal(botoes.length, 12);
    const p1 = botoes.find((b) => b[2] === 'p1');
    assert.equal(p1[1], 'feito');
    assert.equal(p1[3], 'Pesquisa, de 1 de dezembro de 2026 a 10 de dezembro de 2026, feito');
    assert.equal(botoes.find((b) => b[2] === 'p3')[1], 'atrasado');
    assert.equal(botoes.find((b) => b[2] === 'p2')[1], 'a-decorrer');
    assert.match(html, /data-ic="objgAtrasado"/);
    assert.match(html, /<span class="objg-no-dt"><svg class="i" data-ic="objgADecorrer"><\/svg><span class="objg-no-dtx">11 dez – 5 jan<\/span>/);
    assert.match(html, /<div class="objg-alvo">[\s\S]*Casa arrendada[\s\S]*31 mar/);
    // pela ordem do tempo, para o Tab
    const ids = botoes.map((b) => b[2]);
    assert.ok(ids.indexOf('p1') < ids.indexOf('p2') && ids.indexOf('p2') < ids.indexOf('p4') && ids.indexOf('p4') < ids.indexOf('p12'));
  });

  test('o que vem do registo vai escapado, um estado desconhecido é por fazer, e as datas leem-se como em Portugal', () => {
    const passos = [{ id: 'x1', titulo: '<b>mau</b> & "aspas"', inicio: '2027-01-05', fim: '2027-01-05', estado: 'outro' }];
    const lay = ctx.objgLayout(passos, [], {});
    const html = ctx.objgNosHtml(lay, { passos, ligacoes: [], opcoes: {}, zoom: 1 });
    assert.doesNotMatch(html, /<b>mau/);
    assert.match(html, /&lt;b&gt;mau&lt;\/b&gt; &amp; &quot;aspas&quot;/);
    assert.match(html, /class="objg-no objg-e-por-fazer"/);
    // sem datas, por baixo do título vai o nome do estado
    const semDatas = [{ id: 's1', titulo: 'Sem dia', estado: 'feito' }];
    assert.match(ctx.objgNosHtml(ctx.objgLayout(semDatas, [], {}), { passos: semDatas }), /<span class="objg-no-dtx">Feito<\/span>/);
    assert.match(html, /aria-label="[^"]*, em 5 de janeiro de 2027, por fazer"/);
    assert.equal(ctx.objgDatas('2026-12-15', '2027-01-10'), '15 dez – 10 jan');
    assert.equal(ctx.objgDatas('2027-01-05', '2027-01-05'), '5 jan');
    assert.equal(ctx.objgDatas('2027-02-30', '2027-03-01'), '', 'um dia que não existe: sem datas');
    assert.equal(ctx.objgDatas(null, '2027-03-01'), '');
  });

  test('o SVG da régua, de hoje e das setas é desenho só (aria-hidden), e a moldura tem a legenda e os botões do zoom', () => {
    const lay = ctx.objgLayout(PASSOS, LIGACOES, OPCOES);
    const svg = ctx.objgSvgHtml(lay, 1);
    assert.match(svg, /^<svg class="objg-svg" [^>]*aria-hidden="true"/);
    assert.equal((svg.match(/<path class="objg-seta/g) || []).length, lay.setas.length);
    assert.match(svg, />Hoje<\/text>/);
    assert.match(svg, />dez 2026<\/text>/);
    assert.match(svg, /class="objg-alvo-linha"/);
    const moldura = ctx.objgMolduraHtml(g);
    for (const nome of ['Feito', 'A decorrer', 'Por fazer', 'Atrasado']) assert.match(moldura, new RegExp('</svg>' + nome + '</li>'), nome);
    assert.match(moldura, /data-acao="objgAfastar" aria-label="Afastar"/);
    assert.match(moldura, /data-acao="objgAproximar" aria-label="Aproximar"/);
    assert.match(moldura, /class="btn so-icone objg-zbtn"/, 'os botões do zoom são de 44px');
    assert.match(moldura, /<output class="objg-zval">100 %<\/output>/);
    for (const h of [svg, moldura, ctx.objgNosHtml(lay, g)]) assert.equal([...h.matchAll(RE_STYLE)].length + [...h.matchAll(RE_ON)].length, 0);
    assert.match(ctx.objgMolduraHtml({ passos: [], zoom: 1 }), /Ainda não há passos\./);
  });

  test('o zoom guarda-se no aparelho com a chave das opções; sem localStorage, ou com ele a recusar, não rebenta', () => {
    const guardados = {};
    const { ctx: c } = comGrafo({ localStorage: { getItem: (k) => (k in guardados ? guardados[k] : null), setItem: (k, v) => { guardados[k] = String(v); } } });
    assert.equal(c.objgZoomGuardado('objg-zoom-a'), null);
    c.objgGuardarZoom('objg-zoom-a', 1.5625);
    assert.equal(guardados['objg-zoom-a'], '1.563');
    assert.equal(c.objgZoomGuardado('objg-zoom-a'), 1.563);
    guardados['objg-zoom-b'] = '7';
    assert.equal(c.objgZoomGuardado('objg-zoom-b'), 2, 'encosta ao máximo');
    guardados['objg-zoom-c'] = 'lixo';
    assert.equal(c.objgZoomGuardado('objg-zoom-c'), null);
    assert.equal(c.objgZoomGuardado(''), null, 'sem chave não se lê');
    // a caixa sem localStorage (o do Safari privado pode rebentar ao tocar)
    assert.equal(ctx.objgZoomGuardado('objg-zoom-a'), null);
    assert.doesNotThrow(() => ctx.objgGuardarZoom('objg-zoom-a', 1));
    const { ctx: r } = comGrafo({ localStorage: { getItem() { throw new Error('recusado'); }, setItem() { throw new Error('recusado'); } } });
    assert.equal(r.objgZoomGuardado('k'), null);
    assert.doesNotThrow(() => r.objgGuardarZoom('k', 1));
  });
});
