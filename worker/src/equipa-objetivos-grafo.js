/* O grafo dos roadmaps no back office: a rede no tempo.
   ---------------------------------------------------------------------
   Um nível de um roadmap (os passos de um objetivo, ou os subpassos de um
   passo) desenhado como um grafo de gestão de projetos: uma caixa por passo,
   ligada por setas aos passos de que depende, da esquerda para a direita, e
   no fim o nó do objetivo. Com datas, uma régua de meses por cima põe cada
   caixa no seu tempo e uma linha marca hoje; sem datas, as caixas ficam em
   colunas pelo caminho mais longo das dependências.

   Vive como texto, como o kanban, e junta-se ao guião dos ecrãs em
   equipa-objetivos.js (GUIAO_OBJETIVOS = ecrãs + grafo): um só script
   clássico, servido em /equipa/objetivos.js. As regras são as do guião
   (o comentário do topo de equipa-kanban.js): um String.raw, sem crases nem
   cifrão com chaveta cá dentro; só function e var no topo, com o prefixo
   objg; nada de atributos de evento nem de estilo no HTML (as posições vão
   por CSSOM); os cliques por data-acao para a tabela ACOES. Os ecrãs chamam
   duas coisas: objgLayout (as contas, puras, sem DOM, que os testes correm)
   e objgPintar (o desenho no contentor). Cada nó é um botão com a ação
   objAbrirPasso, que é dos ecrãs.

   O zoom tem os botões Afastar e Aproximar e a pinça dentro da caixa do
   grafo, por pointer events: a página tem html{touch-action:pan-x pan-y} e
   o travarZoom do guião cancela o touchmove de dois dedos, por isso o
   browser não amplia nem rola com eles e os pointer events chegam aqui
   inteiros; a página nunca amplia. O zoom guarda-se no aparelho. */

// o pedaço do grafo no guião (um String.raw, como o resto do guião)
export const GUIAO_OBJ_GRAFO = String.raw`/* ------------------------- o grafo dos roadmaps ------------------------- */

// os meses abreviados da régua e das caixas, e por extenso para o leitor de ecrã
var OBJG_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
var OBJG_MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'novembro', 'dezembro'];
// os quatro estados de um passo (lib/objetivos.js:estadoDoPasso): o nome na legenda, o que o leitor de ecrã diz e o ícone
var OBJG_ESTADOS = {
  feito: { nome: 'Feito', leitor: 'feito', icone: 'objgFeito' },
  'a-decorrer': { nome: 'A decorrer', leitor: 'a decorrer', icone: 'objgADecorrer' },
  'por-fazer': { nome: 'Por fazer', leitor: 'por fazer', icone: 'objgPorFazer' },
  atrasado: { nome: 'Atrasado', leitor: 'atrasado', icone: 'objgAtrasado' },
};
// a ordem da legenda
var OBJG_ORDEM = ['feito', 'a-decorrer', 'por-fazer', 'atrasado'];
// o zoom: no mínimo uma caixa ainda tem 44px de alto (68 × 0,65); cada toque em Afastar ou Aproximar muda 1,25 vezes
var OBJG_ZOOM_MIN = 0.65, OBJG_ZOOM_MAX = 2, OBJG_ZOOM_PASSO = 1.25;
// as medidas do desenho com o zoom a 1, em px: tudo escala com o zoom, as letras também (--objg-z)
var OBJG_G = { margem: 16, regua: 44, folgaTopo: 14, alto: 68, largoMin: 136, folgaX: 24, folgaFaixa: 14,
  coluna: 176, folgaColuna: 56, alvoLargo: 156, folgaAlvo: 32, recuoMes: 56 };
// os px por dia com o zoom a 1: o roadmap inteiro em cerca de 1600px, nunca menos de 3 nem mais de 12 por dia; numa
// caixa de OBJG_LARGO_CABE px ou mais (o computador), o roadmap inteiro cabe na largura dela, para se ver de relance
var OBJG_PX_TOTAL = 1600, OBJG_PX_DIA_MIN = 3, OBJG_PX_DIA_MAX = 12, OBJG_LARGO_CABE = 900;
// um passo sem datas num roadmap com datas: 7 dias, logo a seguir aos de que depende
var OBJG_DIAS_SEM_DATAS = 7;
// hoje entra na régua quando fica a menos de 45 dias das datas do roadmap
var OBJG_FOLGA_HOJE = 45;

/* Os desenhos, em traço de 1.8 como os outros: os estados (o visto, o
   relógio, o círculo vazio e o ponto de exclamação, cada um dentro do
   círculo), a bandeira do objetivo e as duas lupas do zoom. */
ICONES.objgFeito = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.4l2.8 2.8L16.2 9.6"/>';
ICONES.objgADecorrer = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.2 2"/>';
ICONES.objgPorFazer = '<path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z"/>';
ICONES.objgAtrasado = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5v5.5M12 16.6h.01"/>';
ICONES.objgAlvo = '<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>';
ICONES.objgAfastar = '<path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4M8 11h6"/>';
ICONES.objgAproximar = '<path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4M8 11h6M11 8v6"/>';

/* ------------------------------ as datas ------------------------------ */

// Um dia que exista, escrito AAAA-MM-DD (a regra do lib/objetivos.js:diaValido).
// Recebe: v — qualquer valor.
// Devolve: o dia, ou null quando não é um dia do calendário.
function objgDia(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  var d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v ? v : null;
}
// Os dias de a até b.
// Recebe: a, b — dias AAAA-MM-DD válidos.
// Devolve: b menos a, em dias (negativo quando b vem antes).
function objgDiasEntre(a, b) {
  return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
}
// Um dia mais n dias.
// Recebe: d — dia AAAA-MM-DD válido; n — dias (inteiro, pode ser negativo).
// Devolve: o dia AAAA-MM-DD.
function objgSomarDias(d, n) {
  return new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}
// O dia 1 do mês a seguir ao de um dia.
// Recebe: d — dia AAAA-MM-DD válido.
// Devolve: o dia AAAA-MM-01 do mês seguinte.
function objgMesSeguinte(d) {
  var a = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)) + 1;
  if (m > 12) { m = 1; a++; }
  return a + '-' + (m < 10 ? '0' : '') + m + '-01';
}
// Um dia como se lê numa caixa: «15 dez».
// Recebe: d — dia AAAA-MM-DD válido.
// Devolve: o texto.
function objgDataCurta(d) {
  return Number(d.slice(8, 10)) + ' ' + OBJG_MESES[Number(d.slice(5, 7)) - 1];
}
// Um dia por extenso, para o leitor de ecrã: «15 de dezembro de 2026».
// Recebe: d — dia AAAA-MM-DD válido.
// Devolve: o texto.
function objgDataLonga(d) {
  return Number(d.slice(8, 10)) + ' de ' + OBJG_MESES_LONGOS[Number(d.slice(5, 7)) - 1] + ' de ' + d.slice(0, 4);
}
// As datas de um passo numa caixa: «15 dez – 10 jan», ou só «15 dez» num passo de um dia.
// Recebe: inicio, fim — dias AAAA-MM-DD, ou null.
// Devolve: o texto; '' sem as duas datas.
function objgDatas(inicio, fim) {
  inicio = objgDia(inicio); fim = objgDia(fim);
  if (!inicio || !fim) return '';
  return inicio === fim ? objgDataCurta(inicio) : objgDataCurta(inicio) + ' – ' + objgDataCurta(fim);
}

/* ------------------------------ as contas ------------------------------ */

// Um número com uma casa decimal, para o desenho.
// Recebe: v — o número.
// Devolve: o número arredondado à décima.
function objgN(v) {
  return Math.round(v * 10) / 10;
}
// Um zoom que se pode usar: um número entre OBJG_ZOOM_MIN e OBJG_ZOOM_MAX.
// Recebe: z — qualquer valor (um número fora dos limites encosta-se a eles).
// Devolve: o zoom; 1 quando z não é um número positivo.
function objgZoomValido(z) {
  z = Number(z);
  if (!isFinite(z) || z <= 0) return 1;
  return Math.min(OBJG_ZOOM_MAX, Math.max(OBJG_ZOOM_MIN, z));
}
// O estado de um passo, um dos quatro; outro valor qualquer conta como por fazer.
// Recebe: e — o estado que veio de quem chama.
// Devolve: 'feito', 'a-decorrer', 'por-fazer' ou 'atrasado'.
function objgEstado(e) {
  return Object.prototype.hasOwnProperty.call(OBJG_ESTADOS, e) ? e : 'por-fazer';
}

/* A camada de cada passo: 0 sem dependências, senão uma a mais do que a
   maior das camadas de que depende (o caminho mais longo). Um ciclo, que
   as regras não deixam gravar, não prende a conta: o passo que fecha o
   ciclo conta como camada 0.
   Recebe: lista — [{id}]; deps — {id: [ids de que depende]}.
   Devolve: {id: camada}. */
function objgCamadas(lista, deps) {
  var camada = {}, aVisitar = {};
  var fundo = function (id) {
    if (camada[id] != null) return camada[id];
    if (aVisitar[id]) return 0;
    aVisitar[id] = true;
    var c = 0;
    (deps[id] || []).forEach(function (d) { c = Math.max(c, fundo(d) + 1); });
    aVisitar[id] = false;
    camada[id] = c;
    return c;
  };
  lista.forEach(function (p) { fundo(p.id); });
  return camada;
}

// A ponta aberta de uma seta que chega na horizontal, da esquerda para a direita.
// Recebe: x, y — a ponta; z — o zoom.
// Devolve: o pedaço do d do <path>.
function objgPonta(x, y, z) {
  var n = objgN;
  return 'M' + n(x - 6 * z) + ' ' + n(y - 4 * z) + 'L' + n(x) + ' ' + n(y) + 'L' + n(x - 6 * z) + ' ' + n(y + 4 * z);
}
/* O caminho de uma curva da direita de uma caixa à esquerda de outra: sai e
   chega na horizontal, com a ponta aberta no fim. Quando a chegada fica
   antes da partida, a curva dá a volta em S.
   Recebe: x1, y1 — de onde sai; x2, y2 — onde chega; z — o zoom.
   Devolve: o d do <path>. */
function objgCurva(x1, y1, x2, y2, z) {
  var dx = Math.max(24 * z, Math.abs(x2 - x1) / 2);
  if (x2 < x1 + 12 * z) dx = Math.max(48 * z, (x1 - x2) / 2 + 48 * z);
  var n = objgN;
  return 'M' + n(x1) + ' ' + n(y1) + 'C' + n(x1 + dx) + ' ' + n(y1) + ' ' + n(x2 - dx) + ' ' + n(y2) + ' ' + n(x2) + ' ' + n(y2) +
    objgPonta(x2, y2, z);
}
/* A seta de uma caixa a outra. Em regra, a curva da direita de uma à
   esquerda da outra. Quando a de chegada começa antes de a outra acabar
   (uma caixa alargada até se ler o título, ou passos que se sobrepõem), e
   está noutra faixa, a seta sai por baixo (ou por cima) da caixa de
   partida, um pouco antes do início da outra, e entra nela pela esquerda,
   num cotovelo; só quando nem isso cabe dá a volta em S.
   Recebe: a, b — as caixas {x, y, w, h} (de onde sai, onde chega); z — o zoom.
   Devolve: o d do <path>. */
function objgSeta(a, b, z) {
  var x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, r = 8 * z, n = objgN;
  if (x2 >= x1 + 12 * z || Math.abs(y2 - y1) < 1) return objgCurva(x1, y1, x2, y2, z);
  var sx = Math.min(x1 - 12 * z, Math.max(a.x + 12 * z, x2 - 20 * z));
  if (sx > x2 - r) return objgCurva(x1, y1, x2, y2, z);
  var desce = y2 > y1, sy = desce ? a.y + a.h : a.y, canto = desce ? y2 - r : y2 + r;
  return 'M' + n(sx) + ' ' + n(sy) + 'L' + n(sx) + ' ' + n(canto) + 'Q' + n(sx) + ' ' + n(y2) + ' ' + n(sx + r) + ' ' + n(y2) +
    'L' + n(x2) + ' ' + n(y2) + objgPonta(x2, y2, z);
}

/* A régua: o dia 1 de cada mês dentro das datas, com o mês abreviado; o
   ano vai no primeiro rótulo e sempre que muda (esses são fortes). Quando o
   primeiro dia 1 fica longe da esquerda, o mês onde as datas começam leva
   um rótulo logo no início.
   Recebe: lo, hi — o primeiro e o último dia; X — a função dia → x; z — o zoom.
   Devolve: [{x, rotulo, forte}]. */
function objgRegua(lo, hi, X, z) {
  var fim = objgSomarDias(hi, 1), dias = [];
  for (var d = lo.slice(8) === '01' ? lo : objgMesSeguinte(lo); d < fim; d = objgMesSeguinte(d)) dias.push(d);
  if (!dias.length || (dias[0] !== lo && X(dias[0]) - X(lo) > OBJG_G.recuoMes * z)) dias.unshift(lo);
  var anoAntes = '';
  return dias.map(function (dia) {
    var ano = dia.slice(0, 4), forte = ano !== anoAntes;
    anoAntes = ano;
    return { x: X(dia), rotulo: OBJG_MESES[Number(dia.slice(5, 7)) - 1] + (forte ? ' ' + ano : ''), forte: forte };
  });
}

/* A rede no tempo, com datas: x pela data de início, a largura pela
   duração (nunca menos do que deixa ler o título) e cada caixa na primeira
   faixa livre — de preferência a de um passo de que depende, para uma
   cadeia ficar na mesma linha. Os passos sem datas entram logo a seguir aos
   de que dependem, com OBJG_DIAS_SEM_DATAS dias. Hoje entra nas datas
   quando está perto delas.
   Recebe: lista — [{id, inicio, fim, i}] (datas válidas ou null); deps;
   camada; alvoDia — a data-alvo ou null; hoje — o dia ou null; z — o zoom;
   largo — a largura da caixa onde o grafo vive (0 quando não se sabe).
   Devolve: {nos: [{id, x, y, w, h, semDatas}], faixas, y0, largura, regua, hojeX, alvoX}. */
function objgPorDatas(lista, deps, camada, alvoDia, hoje, z, largo) {
  var G = OBJG_G, datas = [], ini = {}, fim = {}, nos = {}, faixa = {}, fimFaixa = [];
  lista.forEach(function (p) { if (p.inicio) datas.push(p.inicio, p.fim); });
  var semDatas = !datas.length;
  if (alvoDia) datas.push(alvoDia);
  datas.sort();
  var lo = datas[0], hi = datas[datas.length - 1];
  if (hoje && (semDatas || (hoje >= objgSomarDias(lo, -OBJG_FOLGA_HOJE) && hoje <= objgSomarDias(hi, OBJG_FOLGA_HOJE)))) {
    if (hoje < lo) lo = hoje;
    if (hoje > hi) hi = hoje;
  }
  lista.slice().sort(function (a, b) { return camada[a.id] - camada[b.id] || a.i - b.i; }).forEach(function (p) {
    if (p.inicio) { ini[p.id] = p.inicio; fim[p.id] = p.fim; return; }
    var c = lo;
    deps[p.id].forEach(function (d) { if (fim[d] && objgSomarDias(fim[d], 1) > c) c = objgSomarDias(fim[d], 1); });
    ini[p.id] = c; fim[p.id] = objgSomarDias(c, OBJG_DIAS_SEM_DATAS - 1);
    if (fim[p.id] > hi) hi = fim[p.id];
  });
  // numa caixa larga, os dias ocupam o que sobra das margens e do nó do fim
  var total = largo >= OBJG_LARGO_CABE ? largo - G.margem * 2 - G.folgaAlvo - G.alvoLargo : OBJG_PX_TOTAL;
  var ppd = Math.min(OBJG_PX_DIA_MAX, Math.max(OBJG_PX_DIA_MIN, total / (objgDiasEntre(lo, hi) + 1))) * z;
  var X = function (d) { return G.margem * z + objgDiasEntre(lo, d) * ppd; };
  var alto = G.alto * z, folga = G.folgaX * z, y0 = (G.regua + G.folgaTopo) * z, largura = X(hi) + ppd;
  lista.forEach(function (p) {
    var w = Math.max(G.largoMin * z, (objgDiasEntre(ini[p.id], fim[p.id]) + 1) * ppd - folga);
    nos[p.id] = { id: p.id, x: X(ini[p.id]), y: y0, w: w, h: alto, semDatas: !p.inicio };
  });
  var cabe = function (f, n) { return fimFaixa[f] == null || fimFaixa[f] + folga <= n.x + 0.01; };
  lista.slice().sort(function (a, b) { return nos[a.id].x - nos[b.id].x || camada[a.id] - camada[b.id] || a.i - b.i; }).forEach(function (p) {
    var n = nos[p.id], f = -1;
    deps[p.id].slice().sort(function (a, b) { return (nos[b].x + nos[b].w) - (nos[a].x + nos[a].w); })
      .forEach(function (d) { if (f < 0 && faixa[d] != null && cabe(faixa[d], n)) f = faixa[d]; });
    if (f < 0) { f = 0; while (!cabe(f, n)) f++; }
    faixa[p.id] = f; fimFaixa[f] = n.x + n.w;
    n.y = y0 + f * (alto + G.folgaFaixa * z);
    largura = Math.max(largura, n.x + n.w);
  });
  return { nos: lista.map(function (p) { return nos[p.id]; }), faixas: fimFaixa.length, y0: y0, largura: largura,
    regua: objgRegua(lo, hi, X, z), hojeX: hoje && hoje >= lo && hoje <= hi ? X(hoje) + ppd / 2 : null,
    alvoX: alvoDia ? X(alvoDia) + ppd : null };
}

/* A rede sem datas: uma coluna por camada (o caminho mais longo das
   dependências) e, em cada coluna, os passos pela média das linhas dos
   passos de que dependem (menos setas cruzadas), e pela ordem que vieram.
   Recebe: lista — [{id, i}]; deps; camada; z — o zoom.
   Devolve: {nos: [{id, x, y, w, h}], faixas, y0, largura, regua: null, hojeX: null, alvoX}. */
function objgPorCamadas(lista, deps, camada, z) {
  var G = OBJG_G, colunas = [], linha = {}, nos = {}, faixas = 0;
  var passoX = (G.coluna + G.folgaColuna) * z, alto = G.alto * z, y0 = G.margem * z;
  lista.forEach(function (p) { (colunas[camada[p.id]] = colunas[camada[p.id]] || []).push(p); });
  colunas.forEach(function (col, c) {
    var chave = function (p) {
      var ds = deps[p.id].filter(function (d) { return linha[d] != null; });
      return ds.length ? ds.reduce(function (s, d) { return s + linha[d]; }, 0) / ds.length : p.i;
    };
    col.map(function (p) { return { p: p, k: chave(p) }; }).sort(function (a, b) { return a.k - b.k || a.p.i - b.p.i; })
      .forEach(function (o, r) {
        linha[o.p.id] = r;
        nos[o.p.id] = { id: o.p.id, x: G.margem * z + c * passoX, y: y0 + r * (alto + G.folgaFaixa * z), w: G.coluna * z, h: alto };
      });
    faixas = Math.max(faixas, col.length);
  });
  var alvoX = G.margem * z + colunas.length * passoX;
  return { nos: lista.map(function (p) { return nos[p.id]; }), faixas: faixas, y0: y0,
    largura: colunas.length ? alvoX - G.folgaColuna * z : G.margem * z, regua: null, hojeX: null, alvoX: alvoX };
}

/* As contas do grafo de um nível, sem DOM. Com datas (um passo com as duas,
   ou a data-alvo) é a rede no tempo (objgPorDatas); sem elas, as colunas
   das dependências (objgPorCamadas). O nó do fim (o objetivo, ou o passo pai
   num subnível) fica na data-alvo, ou a seguir ao último passo, e recebe as
   setas dos passos de que nenhum depende; existe com data-alvo ou com
   rotuloAlvo. Tudo escala com o zoom: o layout a 2 é o dobro do layout a 1.
   Ligações com ids que não estão nos passos, repetidas ou de um passo a si
   mesmo não contam.
   Recebe: passos — [{id, titulo, inicio, fim, estado}] (os irmãos de um
   nível); ligacoes — [{passo_id, depende_de}]; opcoes — {dataAlvo,
   rotuloAlvo, hoje, zoom, largura (a da caixa, em px, com o zoom a 1: a partir
   de OBJG_LARGO_CABE o roadmap inteiro cabe nela)}.
   Devolve: {largura, altura, nos: [{id, x, y, w, h}] (pela ordem dos passos),
   setas: [{de, para, d}] (para null na seta para o nó do fim), regua: null |
   [{x, rotulo, forte}], hojeX: null | n, alvo: null | {x, y, w, h, rotulo, data}}. */
function objgLayout(passos, ligacoes, opcoes) {
  opcoes = opcoes || {};
  var z = objgZoomValido(opcoes.zoom == null ? 1 : opcoes.zoom), G = OBJG_G;
  var lista = [], porId = {}, deps = {}, temSucessor = {}, pares = [], visto = {};
  (passos || []).forEach(function (p) {
    if (!p || p.id == null || porId[String(p.id)]) return;
    var ini = objgDia(p.inicio), fim = objgDia(p.fim);
    if (!ini || !fim || fim < ini) { ini = null; fim = null; }
    var q = { id: String(p.id), inicio: ini, fim: fim, i: lista.length };
    porId[q.id] = q; deps[q.id] = []; lista.push(q);
  });
  (ligacoes || []).forEach(function (l) {
    if (!l) return;
    var para = String(l.passo_id), de = String(l.depende_de);
    if (!porId[para] || !porId[de] || para === de || visto[de + '>' + para]) return;
    visto[de + '>' + para] = true;
    deps[para].push(de); temSucessor[de] = true; pares.push([de, para]);
  });
  var camada = objgCamadas(lista, deps), alvoDia = objgDia(opcoes.dataAlvo);
  var comDatas = !!alvoDia || lista.some(function (p) { return p.inicio; });
  var r = comDatas ? objgPorDatas(lista, deps, camada, alvoDia, objgDia(opcoes.hoje), z, Number(opcoes.largura) || 0) : objgPorCamadas(lista, deps, camada, z);
  var alto = G.alto * z, banda = r.faixas ? r.faixas * (alto + G.folgaFaixa * z) - G.folgaFaixa * z : alto;
  var rotulo = opcoes.rotuloAlvo == null ? '' : String(opcoes.rotuloAlvo), alvo = null, n = objgN, porNo = {};
  r.nos.forEach(function (o) { porNo[o.id] = o; });
  if (alvoDia || rotulo) {
    var ax = r.alvoX != null ? r.alvoX : r.largura + G.folgaAlvo * z;
    alvo = { x: ax, y: r.y0 + (banda - alto) / 2, w: G.alvoLargo * z, h: alto, rotulo: rotulo, data: alvoDia };
  }
  var setas = pares.map(function (par) {
    var a = porNo[par[0]], b = porNo[par[1]];
    return { de: par[0], para: par[1], d: objgSeta(a, b, z) };
  });
  if (alvo) r.nos.forEach(function (a) {
    if (!temSucessor[a.id]) setas.push({ de: a.id, para: null, d: objgSeta(a, alvo, z) });
  });
  return {
    largura: n(Math.max(r.largura, alvo ? alvo.x + alvo.w : 0) + G.margem * z), altura: n(r.y0 + banda + G.margem * z),
    nos: r.nos.map(function (o) {
      var s = { id: o.id, x: n(o.x), y: n(o.y), w: n(o.w), h: n(o.h) };
      if (o.semDatas) s.semDatas = true;
      return s;
    }),
    setas: setas,
    regua: r.regua ? r.regua.map(function (m) { return { x: n(m.x), rotulo: m.rotulo, forte: m.forte }; }) : null,
    hojeX: r.hojeX == null ? null : n(r.hojeX),
    alvo: alvo ? { x: n(alvo.x), y: n(alvo.y), w: n(alvo.w), h: n(alvo.h), rotulo: alvo.rotulo, data: alvo.data } : null,
  };
}

/* ------------------------------ o HTML ------------------------------ */

// A legenda dos quatro estados, cada um com o ícone e a cor dele.
// Devolve: o HTML da lista.
function objgLegendaHtml() {
  return '<ul class="objg-legenda" aria-label="Legenda">' + OBJG_ORDEM.map(function (e) {
    return '<li class="objg-l-' + e + '">' + ic(OBJG_ESTADOS[e].icone) + esc(OBJG_ESTADOS[e].nome) + '</li>';
  }).join('') + '</ul>';
}
/* A moldura do grafo: a barra (a legenda e o zoom) e a caixa que desliza,
   com a tela vazia, que o objgDesenhar enche. Sem passos, só a frase.
   Recebe: g — o estado do grafo ({passos, zoom}).
   Devolve: o HTML. */
function objgMolduraHtml(g) {
  if (!g.passos.length) return '<div class="objg"><p class="objg-vazio">Ainda não há passos.</p></div>';
  return '<div class="objg"><div class="objg-barra">' + objgLegendaHtml() +
    '<div class="objg-zoom" role="group" aria-label="Zoom do grafo">' +
    '<button type="button" class="btn so-icone objg-zbtn"' + comAcao('objgAfastar', []) + ' aria-label="Afastar">' + ic('objgAfastar') + '</button>' +
    '<output class="objg-zval">' + objgZoomTexto(g.zoom) + '</output>' +
    '<button type="button" class="btn so-icone objg-zbtn"' + comAcao('objgAproximar', []) + ' aria-label="Aproximar">' + ic('objgAproximar') + '</button>' +
    '</div></div><div class="objg-caixa" role="group" aria-label="Os passos no tempo"><div class="objg-tela"></div></div></div>';
}
// O zoom como se lê entre os botões: «100 %».
// Recebe: z — o zoom.
// Devolve: o texto.
function objgZoomTexto(z) {
  return Math.round(z * 100) + ' %';
}
// As caixas pela ordem em que se leem e se percorrem com o Tab: pelo tempo (x), e de cima para baixo.
// Recebe: lay — o layout.
// Devolve: os nós, ordenados (uma cópia).
function objgOrdem(lay) {
  return lay.nos.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
}
/* O que o leitor de ecrã diz de uma caixa: o título, as datas por extenso e o estado.
   Recebe: p — o passo ({titulo, inicio, fim}); estado — um dos quatro.
   Devolve: o texto (por escapar). */
function objgRotuloDoPasso(p, estado) {
  var i = objgDia(p.inicio), f = objgDia(p.fim), datas = '';
  if (i && f) datas = i === f ? 'em ' + objgDataLonga(i) : 'de ' + objgDataLonga(i) + ' a ' + objgDataLonga(f);
  return String(p.titulo == null ? '' : p.titulo) + (datas ? ', ' + datas : '') + ', ' + OBJG_ESTADOS[estado].leitor;
}
/* O SVG da régua, da linha de hoje, da linha da data-alvo e das setas:
   desenho só, que o leitor de ecrã salta (aria-hidden) e o dedo atravessa.
   Recebe: lay — o layout; z — o zoom.
   Devolve: o HTML do <svg>. */
function objgSvgHtml(lay, z) {
  var W = lay.largura, H = lay.altura, base = OBJG_G.regua * z, fundo = H - OBJG_G.margem * z, n = objgN;
  var s = '<svg class="objg-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false">';
  if (lay.regua) {
    s += '<line class="objg-regua-base" x1="0" y1="' + n(base) + '" x2="' + W + '" y2="' + n(base) + '"/>';
    lay.regua.forEach(function (m) {
      s += '<line class="objg-grade' + (m.forte ? ' forte' : '') + '" x1="' + m.x + '" y1="' + n(4 * z) + '" x2="' + m.x + '" y2="' + n(fundo) + '"/>' +
        '<text class="objg-mes' + (m.forte ? ' forte' : '') + '" x="' + n(m.x + 6 * z) + '" y="' + n(17 * z) + '">' + esc(m.rotulo) + '</text>';
    });
  }
  if (lay.alvo && lay.alvo.data) s += '<line class="objg-alvo-linha" x1="' + lay.alvo.x + '" y1="' + n(base) + '" x2="' + lay.alvo.x + '" y2="' + n(fundo) + '"/>';
  lay.setas.forEach(function (a) { s += '<path class="objg-seta' + (a.para == null ? ' objg-seta-alvo' : '') + '" d="' + a.d + '"/>'; });
  if (lay.hojeX != null) {
    s += '<line class="objg-hoje" x1="' + lay.hojeX + '" y1="' + n(base - 6 * z) + '" x2="' + lay.hojeX + '" y2="' + n(fundo) + '"/>' +
      '<text class="objg-hoje-txt" x="' + lay.hojeX + '" y="' + n(base - 10 * z) + '" text-anchor="middle">Hoje</text>';
  }
  return s + '</svg>';
}
/* As caixas e o nó do fim, como HTML: cada caixa um botão que abre o passo
   (objAbrirPasso, dos ecrãs), com o título (até duas linhas) e, por baixo,
   o ícone do estado e as datas (sem datas, o nome do estado); as posições
   vêm depois, por CSSOM (objgPosicionar).
   Recebe: lay — o layout; g — o estado do grafo ({passos}).
   Devolve: o HTML. */
function objgNosHtml(lay, g) {
  var porId = {};
  g.passos.forEach(function (p) { if (p && p.id != null && !porId[String(p.id)]) porId[String(p.id)] = p; });
  var h = objgOrdem(lay).map(function (no) {
    var p = porId[no.id], estado = objgEstado(p.estado), datas = objgDatas(p.inicio, p.fim);
    var linha = datas || (no.semDatas ? 'Sem datas' : OBJG_ESTADOS[estado].nome);
    return '<button type="button" class="objg-no objg-e-' + estado + '"' + comAcao('objAbrirPasso', [no.id]) +
      ' aria-label="' + esc(objgRotuloDoPasso(p, estado)) + '"><span class="objg-no-tit">' + esc(p.titulo) + '</span>' +
      '<span class="objg-no-dt">' + ic(OBJG_ESTADOS[estado].icone, 'objg-no-ic') + '<span class="objg-no-dtx">' + esc(linha) + '</span></span></button>';
  }).join('');
  if (lay.alvo) {
    h += '<div class="objg-alvo">' + ic('objgAlvo', 'objg-alvo-ic') + '<span class="objg-alvo-tx"><span class="objg-alvo-tit">' +
      esc(lay.alvo.rotulo || 'Objetivo') + '</span>' +
      (lay.alvo.data ? '<span class="objg-alvo-dt">' + esc(objgDataCurta(lay.alvo.data)) + '</span>' : '') + '</span></div>';
  }
  return h;
}

/* ------------------------------ o desenho ------------------------------ */

// Põe um elemento no sítio e no tamanho de um nó do layout, por CSSOM (a CSP não deixa atributos de estilo no HTML).
// Recebe: e — o elemento; no — {x, y, w, h}.
// Devolve: nada.
function objgPosicionar(e, no) {
  e.style.left = no.x + 'px'; e.style.top = no.y + 'px';
  e.style.width = no.w + 'px'; e.style.height = no.h + 'px';
}
/* Desenha a tela do grafo com o zoom do estado: as contas, o SVG, as caixas
   e o tamanho da tela. Quando as caixas já lá estão pela mesma ordem (um
   zoom), troca só o SVG e mexe-lhes nas posições: os botões ficam, e a
   pinça não perde o dedo que está em cima de um.
   Recebe: contentor — o elemento onde o grafo vive (com o __objg).
   Devolve: o layout desenhado, ou null sem tela. */
function objgDesenhar(contentor) {
  var g = contentor && contentor.__objg, tela = contentor && contentor.querySelector('.objg-tela');
  if (!g || !tela) return null;
  var o = g.opcoes;
  var lay = objgLayout(g.passos, g.ligacoes, { dataAlvo: o.dataAlvo, rotuloAlvo: o.rotuloAlvo, hoje: o.hoje, zoom: g.zoom, largura: g.largura });
  var ordem = objgOrdem(lay), botoes = tela.querySelectorAll('.objg-no'), svg = tela.querySelector('.objg-svg');
  var iguais = svg && botoes.length === ordem.length && ordem.every(function (no, k) { return botoes[k].getAttribute('data-arg') === no.id; });
  if (iguais) svg.outerHTML = objgSvgHtml(lay, g.zoom);
  else { tela.innerHTML = objgSvgHtml(lay, g.zoom) + objgNosHtml(lay, g); botoes = tela.querySelectorAll('.objg-no'); }
  ordem.forEach(function (no, k) { if (botoes[k]) objgPosicionar(botoes[k], no); });
  var alvo = tela.querySelector('.objg-alvo');
  if (alvo && lay.alvo) objgPosicionar(alvo, lay.alvo);
  tela.style.width = lay.largura + 'px'; tela.style.height = lay.altura + 'px';
  tela.style.setProperty('--objg-z', String(g.zoom));
  var raiz = tela.closest('.objg'), val = raiz && raiz.querySelector('.objg-zval'), zb = raiz ? raiz.querySelectorAll('.objg-zbtn') : [];
  if (val) val.textContent = objgZoomTexto(g.zoom);
  if (zb[0]) zb[0].disabled = g.zoom <= OBJG_ZOOM_MIN + 0.001;
  if (zb[1]) zb[1].disabled = g.zoom >= OBJG_ZOOM_MAX - 0.001;
  return lay;
}
// O zoom guardado no aparelho para uma chave (o localStorage pode faltar ou recusar: então não há).
// Recebe: chave — a chave das opções, ou nada.
// Devolve: o zoom guardado, ou null.
function objgZoomGuardado(chave) {
  if (!chave) return null;
  try {
    var v = localStorage.getItem(chave);
    var z = v == null ? NaN : Number(v);
    return isFinite(z) && z > 0 ? objgZoomValido(z) : null;
  } catch (e) { return null; }
}
// Guarda o zoom no aparelho (um cuidado: se o localStorage recusar, fica só nesta vista).
// Recebe: chave — a chave das opções, ou nada; z — o zoom.
// Devolve: nada.
function objgGuardarZoom(chave, z) {
  if (!chave) return;
  try { localStorage.setItem(chave, String(Math.round(z * 1000) / 1000)); } catch (e) { /* fica só nesta vista */ }
}
/* Muda o zoom de um grafo e redesenha-o, com o ponto da âncora no mesmo
   sítio: na horizontal pela rolagem da caixa, na vertical pela da página
   (a caixa cresce para baixo). A página não amplia: só o grafo muda.
   Recebe: contentor; z — o zoom pedido (encosta-se aos limites); ax, ay —
   o ponto da âncora, em px a contar do canto da caixa.
   Devolve: true quando o zoom mudou. */
function objgAplicarZoom(contentor, z, ax, ay) {
  var g = contentor && contentor.__objg, caixa = contentor && contentor.querySelector('.objg-caixa');
  if (!g || !caixa) return false;
  z = objgZoomValido(z);
  if (Math.abs(z - g.zoom) < 0.001) return false;
  var fator = z / g.zoom, cx = caixa.scrollLeft + ax;
  g.zoom = z;
  objgDesenhar(contentor);
  caixa.scrollLeft = Math.max(0, cx * fator - ax);
  if (ay > 0 && typeof window.scrollBy === 'function') window.scrollBy(0, ay * (fator - 1));
  return true;
}
/* Afastar ou Aproximar: o zoom vezes o fator, com o meio da caixa no
   mesmo sítio, e guardado no aparelho. Perto de 100 % encosta a 100 %.
   Recebe: botao — o botão tocado (dentro do .objg); fator — OBJG_ZOOM_PASSO ou o inverso.
   Devolve: nada. */
function objgZoomBotao(botao, fator) {
  var raiz = botao && botao.closest ? botao.closest('.objg') : null, contentor = raiz && raiz.parentNode;
  var g = contentor && contentor.__objg, caixa = contentor && contentor.querySelector('.objg-caixa');
  if (!g || !caixa) return;
  var z = g.zoom * fator;
  if (Math.abs(z - 1) < 0.05) z = 1;
  objgAplicarZoom(contentor, z, caixa.clientWidth / 2, 0);
  objgGuardarZoom(g.opcoes.chave, g.zoom);
}
ACOES.objgAfastar = function (d, alvo) { objgZoomBotao(alvo, 1 / OBJG_ZOOM_PASSO); };
ACOES.objgAproximar = function (d, alvo) { objgZoomBotao(alvo, OBJG_ZOOM_PASSO); };

/* A pinça dentro da caixa do grafo, por pointer events: com dois dedos na
   caixa, o zoom segue a distância entre eles (um desenho por quadro), com o
   meio dos dedos parado, e guarda-se quando um dedo sai. Um dedo só rola,
   como sempre. O touchstart de dois dedos cancela-se aqui, e o touchmove
   já o cancela o travarZoom do guião: o browser não rola nem amplia com
   eles, e a página não amplia. O clique que fecha uma pinça não abre o
   passo debaixo do dedo. A pinça do trackpad (o Ctrl com a roda) também
   muda o zoom do grafo, e não o da página.
   Recebe: contentor; caixa — o .objg-caixa dele.
   Devolve: nada — pendura os ouvintes na caixa. */
function objgLigarGestos(contentor, caixa) {
  var dedos = {}, pinca = null, quadro = 0, pedido = null, acabou = 0;
  var dois = function () { var k = Object.keys(dedos); return k.length === 2 ? [dedos[k[0]], dedos[k[1]]] : null; };
  var dist = function (d) { return Math.sqrt(Math.pow(d[0].x - d[1].x, 2) + Math.pow(d[0].y - d[1].y, 2)); };
  caixa.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') return;
    dedos[e.pointerId] = { x: e.clientX, y: e.clientY };
    var d = dois();
    pinca = d ? { d0: dist(d), z0: contentor.__objg.zoom, mexeu: false } : null;
  });
  caixa.addEventListener('pointermove', function (e) {
    if (!dedos[e.pointerId]) return;
    dedos[e.pointerId] = { x: e.clientX, y: e.clientY };
    var d = dois();
    if (!pinca || !d || !(pinca.d0 > 0)) return;
    var r = caixa.getBoundingClientRect();
    pedido = { z: pinca.z0 * dist(d) / pinca.d0, x: (d[0].x + d[1].x) / 2 - r.left, y: (d[0].y + d[1].y) / 2 - r.top };
    pinca.mexeu = true;
    if (!quadro) quadro = requestAnimationFrame(function () {
      quadro = 0;
      if (pedido) objgAplicarZoom(contentor, pedido.z, pedido.x, pedido.y);
      pedido = null;
    });
  });
  var largar = function (e) {
    if (!dedos[e.pointerId]) return;
    delete dedos[e.pointerId];
    if (pinca && !dois()) {
      if (pinca.mexeu) { acabou = Date.now(); objgGuardarZoom(contentor.__objg.opcoes.chave, contentor.__objg.zoom); }
      pinca = null;
    }
  };
  caixa.addEventListener('pointerup', largar);
  caixa.addEventListener('pointercancel', largar);
  caixa.addEventListener('touchstart', function (e) {
    if (e.touches && e.touches.length > 1 && e.cancelable !== false) e.preventDefault();
  }, { passive: false });
  caixa.addEventListener('click', function (e) {
    if (Date.now() - acabou < 400) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  caixa.addEventListener('wheel', function (e) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    var r = caixa.getBoundingClientRect(), g = contentor.__objg;
    if (objgAplicarZoom(contentor, g.zoom * Math.exp(-e.deltaY / 300), e.clientX - r.left, e.clientY - r.top)) objgGuardarZoom(g.opcoes.chave, g.zoom);
  }, { passive: false });
}

/* O grafo de um nível, no contentor: a barra (a legenda e o zoom), a caixa
   que desliza com o SVG e as caixas dos passos, e os gestos. O zoom é o
   guardado no aparelho com opcoes.chave; sem ele, opcoes.zoom (1 por
   omissão). Pintado outra vez no mesmo contentor com a mesma chave (um
   passo marcado como feito, por exemplo), a caixa fica rolada onde estava;
   da primeira vez, se hoje fica para lá de 60 % da largura à vista, rola
   até hoje ficar a 30 % (o início do roadmap à vista fica como está).
   Recebe: contentor — o elemento; passos, ligacoes — os do objgLayout;
   opcoes — as do objgLayout mais {chave} (onde guardar o zoom).
   Devolve: o layout desenhado, ou null sem contentor. */
function objgPintar(contentor, passos, ligacoes, opcoes) {
  if (!contentor) return null;
  opcoes = opcoes || {};
  var antes = contentor.__objg, caixaAntes = contentor.querySelector('.objg-caixa');
  var mesma = !!(antes && caixaAntes && antes.opcoes.chave === opcoes.chave);
  var guardado = objgZoomGuardado(opcoes.chave);
  var g = { passos: (passos || []).filter(function (p) { return p && p.id != null; }), ligacoes: ligacoes || [], opcoes: opcoes,
    zoom: guardado != null ? guardado : (mesma ? antes.zoom : objgZoomValido(opcoes.zoom == null ? 1 : opcoes.zoom)) };
  var rolar = mesma ? caixaAntes.scrollLeft : null;
  contentor.__objg = g;
  contentor.innerHTML = objgMolduraHtml(g);
  var caixa = contentor.querySelector('.objg-caixa');
  // a largura da caixa, medida antes de desenhar: num computador o roadmap cabe nela
  g.largura = caixa ? caixa.clientWidth || 0 : 0;
  var lay = objgDesenhar(contentor);
  if (!caixa || !lay) return lay;
  objgLigarGestos(contentor, caixa);
  if (rolar != null) caixa.scrollLeft = rolar;
  else if (lay.hojeX != null && typeof requestAnimationFrame === 'function') requestAnimationFrame(function () {
    if (caixa.isConnected && lay.hojeX > caixa.clientWidth * 0.6) caixa.scrollLeft = lay.hojeX - caixa.clientWidth * 0.3;
  });
  return lay;
}
`;

/* Os estilos do grafo: tudo debaixo de .objg, as cores só pelos tokens do
   CSS_EQUIPA. As medidas das caixas escalam com o zoom pelo --objg-z, que o
   objgDesenhar escreve na tela. Cada estado diz-se na cor da frente (o
   traço, o ícone e as datas), não só no fundo: o Samsung Internet escurece
   à força e deixa a frente (design.md «Tema escuro e a regra do
   color-scheme»); o por fazer tem o traço tracejado. A caixa desliza para o
   lado sem rolar a página (a página a 390px fica sem scroll horizontal). */
export const CSS_OBJ_GRAFO = `/* o grafo dos objetivos: a rede no tempo (equipa-objetivos-grafo.js) */
.objg{display:flex;flex-direction:column;gap:10px;min-width:0;max-width:100%}
.objg-barra{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px}
.objg-legenda{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:0;padding:0;list-style:none;font-size:13px;color:var(--muted)}
.objg-legenda li{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.objg-legenda .i{width:16px;height:16px}
.objg-zoom{display:inline-flex;align-items:center;gap:4px;margin-left:auto}
.objg-zval{min-width:56px;text-align:center;font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
.objg-caixa{position:relative;width:100%;max-width:100%;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;
  touch-action:pan-x pan-y;scroll-behavior:auto;border:1px solid var(--line);border-radius:14px;background:var(--card)}
.objg-tela{position:relative;--objg-z:1}
.objg-svg{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}
.objg-regua-base{stroke:var(--line2);stroke-width:1}
.objg-grade{stroke:var(--line);stroke-width:1}
.objg-grade.forte{stroke:var(--line2)}
.objg-mes{fill:var(--muted);font-family:var(--letra);font-size:calc(12px * var(--objg-z))}
.objg-mes.forte{fill:var(--ink);font-weight:600}
.objg-hoje{stroke:var(--accent);stroke-width:2}
.objg-hoje-txt{fill:var(--accent-text);font-family:var(--letra);font-weight:700;font-size:calc(11.5px * var(--objg-z))}
.objg-alvo-linha{stroke:var(--ink);stroke-width:1.5;stroke-dasharray:4 4;opacity:.55}
.objg-seta{fill:none;stroke:var(--faint);stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.objg-seta-alvo{stroke-dasharray:5 4}
.objg-no{position:absolute;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;
  gap:calc(3px * var(--objg-z));margin:0;padding:calc(6px * var(--objg-z)) calc(10px * var(--objg-z));
  border:1.5px solid var(--line2);border-radius:calc(12px * var(--objg-z));background:var(--card);color:var(--ink);
  font-size:calc(12.5px * var(--objg-z));line-height:1.25;text-align:left;cursor:pointer;overflow:hidden;
  transition:transform var(--rapido) var(--curva),box-shadow var(--rapido) var(--curva)}
.objg-no-tit{max-width:100%;font-weight:600;overflow:hidden;overflow-wrap:break-word;
  display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2}
.objg-no-dt{display:flex;align-items:center;gap:calc(5px * var(--objg-z));max-width:100%;min-width:0;
  font-size:calc(11.5px * var(--objg-z));color:var(--muted);font-variant-numeric:tabular-nums}
.objg-no-ic.i{width:calc(15px * var(--objg-z));height:calc(15px * var(--objg-z));color:var(--faint)}
.objg-no-dtx{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.objg-no:active{transform:scale(.98)}
.objg-no:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(hover:hover) and (pointer:fine){.objg-no:hover{box-shadow:var(--shadow)}}
.objg-e-feito{border-color:var(--in);background:var(--in-soft)}
.objg-e-feito .objg-no-ic.i,.objg-l-feito .i{color:var(--in)}
.objg-e-feito .objg-no-dt{color:var(--in)}
.objg-e-a-decorrer{border-width:2px;border-color:var(--accent);background:var(--accent-soft)}
.objg-e-a-decorrer .objg-no-ic.i,.objg-l-a-decorrer .i{color:var(--accent)}
.objg-e-a-decorrer .objg-no-dt{color:var(--accent-text)}
.objg-e-por-fazer{border-style:dashed;border-color:var(--line2)}
.objg-e-por-fazer .objg-no-ic.i,.objg-l-por-fazer .i{color:var(--faint)}
.objg-e-atrasado{border-width:2px;border-color:var(--danger);background:var(--danger-soft)}
.objg-e-atrasado .objg-no-ic.i,.objg-l-atrasado .i{color:var(--danger)}
.objg-e-atrasado .objg-no-dt{color:var(--danger);font-weight:600}
.objg-alvo{position:absolute;display:flex;align-items:center;gap:calc(8px * var(--objg-z));padding:0 calc(14px * var(--objg-z));
  border:2px solid var(--ink);border-radius:calc(34px * var(--objg-z));background:var(--card);color:var(--ink);overflow:hidden}
.objg-alvo-ic.i{width:calc(20px * var(--objg-z));height:calc(20px * var(--objg-z))}
.objg-alvo-tx{display:flex;flex-direction:column;min-width:0}
.objg-alvo-tit{font-family:var(--letra-titulo);font-weight:650;font-size:calc(13px * var(--objg-z));line-height:1.2;overflow:hidden;
  overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2}
.objg-alvo-dt{font-size:calc(11.5px * var(--objg-z));color:var(--muted);font-variant-numeric:tabular-nums}
.objg-vazio{margin:0;padding:16px;color:var(--muted);font-size:14px}
@media(prefers-reduced-motion:reduce){.objg-no{transition:none}.objg-no:active{transform:none}}`;
