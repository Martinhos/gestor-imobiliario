import { GUIAO_OBJ_GRAFO, CSS_OBJ_GRAFO } from './equipa-objetivos-grafo.js';

/* Os objetivos e os roadmaps no back office (/equipa#objetivos): a lista, o
   objetivo com o roadmap e o passo aberto.
   ---------------------------------------------------------------------
   Cada pessoa da equipa define os seus objetivos e pede ao Claude o roadmap
   de cada um; só o dono e o master veem e mexem num objetivo (as rotas são
   as /api/equipa/objetivos, worker/src/rotas/objetivos.js). Vive aqui como
   texto, como o kanban, e o worker serve-o em /equipa/objetivos.js, só com
   sessão de equipa, e o CSS em /equipa/objetivos.css (paginas-recursos.js).
   Ao contrário do kanban, carrega nos dois back offices, e os dois mostram os
   mesmos objetivos: vivem na base da equipa, uma só (KAN-555).

   É um script clássico que corre depois do guião principal (e do kanban, no
   dev) e antes do DOMContentLoaded. Usa só os globais do guião (el, esc,
   comAcao, ligarA, ic, ICONES, avisar, vazioHtml, esperaHtml, falha,
   cabecalho, marcarErro, marcarEndereco, travarPagina, ACOES) e nunca os do
   kanban, que na produção não existe. Os nomes de topo começam por obj,
   menos o encaixe que o guião chama (equipa-guiao.js:abrirObjetivos):
   verObjetivos(resto), com '' para a lista, '<id>' para o objetivo e
   '<id>/<passo>' para o passo aberto. Cada nível marca o seu endereço, e o
   Voltar sobe um nível.

   As regras do guião valem aqui (o comentário do topo de equipa-kanban.js):
   um String.raw, sem crases nem cifrão com chaveta lá dentro; só function e
   var no topo; os cliques por data-acao para a tabela ACOES (as ações daqui
   começam por obj); nada de atributos de evento nem de estilo no HTML; as
   janelas no dialog#dialogo; nada de alert, prompt, confirm nem do seletor
   nativo. A barra do progresso é um <progress> (os valores são atributos).

   O grafo é de equipa-objetivos-grafo.js (objgPintar), que se junta a este
   pedaço no mesmo script: os nós chamam a ação objAbrirPasso, registada
   aqui. Sem ele, os passos mostram-se em Lista.

   As etiquetas (KAN-556): cada objetivo leva as suas, e adicionam-se e
   removem-se no objetivo aberto, cada mudança gravada logo (com as já usadas
   por sugestão, as dos objetivos que a pessoa vê); o formulário do objetivo
   não as tem. Na lista e no objetivo aberto são selos que, tocados, escolhem
   essa etiqueta no filtro da lista; no objetivo aberto, o × ao lado de cada
   selo é um botão à parte, que a remove.

   A lista filtra como as listas da app (docs/design.md «Padrões de
   página»): a pesquisa sempre à vista e o funil ao lado, com o número das
   etiquetas escolhidas, que abre o painel a flutuar por baixo (as etiquetas,
   várias, e a ordenação; mexes e a lista muda logo; «Limpar» e «Fechar» no
   pé). A pesquisa vai ao servidor (rotas/objetivos.js:listar), que procura
   também nas notas dos passos; as etiquetas e a ordem aplicam-se aqui, ao que
   já veio. A pesquisa, as etiquetas e a ordem ficam na sessão do browser
   (sessionStorage): sobrevivem a abrir um objetivo, a voltar e a recarregar.

   O guião não importa módulos: o estadoDoPasso, o diaValido e a
   etiquetaNormal da worker/src/lib/objetivos.js estão copiados aqui
   (objEstadoDoPasso, objDiaValido, objEtiquetaNormal, com as regras das
   etiquetas em objEtiquetaErro), e o testes/objetivos-cliente.test.js obriga
   as cópias a darem o mesmo que a lib. */

// o pedaço dos ecrãs no guião
export const GUIAO_OBJ_ECRAS = String.raw`/* ------------------------------ o estado ------------------------------ */

// a raiz da API dos objetivos (rotas/objetivos.js)
var OBJ_API = '/api/equipa/objetivos';
// os níveis de um roadmap (lib/objetivos.js:MAX_NIVEIS): um passo do último nível já não leva subpassos
var OBJ_MAX_NIVEIS = 4;
// os tetos do que se escreve (lib/objetivos.js:MAX_TITULO, MAX_DESCRICAO, MAX_NOTA, MAX_PEDIDO)
var OBJ_MAX_TITULO = 200, OBJ_MAX_DESCRICAO = 4000, OBJ_MAX_NOTA = 8000, OBJ_MAX_PEDIDO = 2000;
// onde se guarda no aparelho a escolha entre Grafo e Lista (a mesma no objetivo e no passo)
var OBJ_LS_VISTA = 'eq_obj_vista';
// a lista que veio do servidor ({objetivos, eu}); null antes de chegar
var objLista = null;
// o objetivo aberto, na forma Objetivo do contrato (com os passos e as ligações); null na lista
var objAtual = null;
// onde se está: id '' na lista; passo '' no objetivo
var objOnde = { id: '', passo: '' };
// a vez de cada leitura: uma resposta atrasada não pinta por cima de uma mais nova
var objVez = 0;
// como se veem os passos: 'grafo' ou 'lista' (guardado no aparelho)
var objVista = objLerVista();
// a janela aberta pelos objetivos: {aoConfirmar, botao, ocupado, dados}; null sem nenhuma
var objForm = null;
// os passos à espera do servidor depois de um toque no feito (id → o feito pedido, true ou false): um
// segundo toque no mesmo não sai, e a resposta de outro passo não apaga o que este já mostra
var objEmVoo = {};
// as etiquetas de um objetivo (lib/objetivos.js:MAX_ETIQUETA, MAX_ETIQUETAS, RE_CONTROLO)
var OBJ_MAX_ETIQUETA = 40, OBJ_MAX_ETIQUETAS = 20;
var OBJ_RE_CONTROLO = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;
// o texto da pesquisa da lista, em caracteres (lib/objetivos.js:MAX_PESQUISA)
var OBJ_MAX_PESQUISA = 200;
// onde ficam, na sessão do browser, a pesquisa, as etiquetas e a ordem da lista
var OBJ_SS_FILTROS = 'eq_obj_filtros';
/* As ordens da lista: chave → [o nome, o que quer dizer a ascendente, o que
   quer dizer a descendente]. Sem data-alvo e sem passos ficam sempre no fim.
   A data-alvo é a de omissão, a ordem do servidor. */
var OBJ_ORDENS = {
  alvo: ['Data-alvo', 'A mais próxima primeiro', 'A mais distante primeiro'],
  nome: ['Nome', 'De A a Z', 'De Z a A'],
  criacao: ['Criação', 'Os mais antigos primeiro', 'Os mais recentes primeiro'],
  progresso: ['Percentagem feita', 'A menor primeiro', 'A maior primeiro'],
};
var OBJ_ORDEM_PADRAO = 'alvo:asc';
// o filtro da lista: {q, etiquetas (várias: passa quem tiver qualquer uma), ordem}; vem da sessão do browser
var objFiltros = objLerFiltros();
// o que o servidor achou para a pesquisa: {q, ids: {id: true}}; null sem pesquisa (ou antes de chegar)
var objAchados = null;
// a pesquisa à espera do servidor (a linha diz «À procura…»), a vez de cada uma e a espera de quem escreve
var objProcurando = false, objVezQ = 0, objQTempo = 0;
// o painel dos filtros aberto, e a espera da saída dele
var objFpAberto = false, objFpTempo = 0;
// o objetivo com o campo das etiquetas aberto na vista ('' sem nenhum)
var objEtqAberto = '';
// as gravações das etiquetas do objetivo aberto, uma de cada vez, e quantas estão por responder
var objEtqFila = Promise.resolve(), objEtqPendentes = 0;

/* Os desenhos novos, em traço de 1.8 como os outros do guião. */
ICONES.objMais = '<path d="M5 12h.01M12 12h.01M19 12h.01"/>';
ICONES.objFeito = '<path d="M5 12l5 5 9-10"/>';
ICONES.objAtrasado = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v6M12 16.5h.01"/>';
ICONES.objDecorrer = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"/>';
ICONES.objPorFazer = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/>';
ICONES.objEditar = '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>';
ICONES.objRemover = '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>';
// o pedido ao Claude: a faísca de quatro pontas
ICONES.objClaude = '<path d="M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>';
// as duas vistas dos passos: as caixas ligadas (Grafo) e as linhas (Lista)
ICONES.objGrafo = '<path d="M3 5h6v5H3zM15 14h6v5h-6zM9 7.5h3v9h3"/>';
ICONES.objLista = '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>';
// uma etiqueta: o rótulo com o furo
ICONES.objEtiqueta = '<path d="M3 4v7.6l9.4 9.4 8.6-8.6L11.6 3H4zM7.5 7.5h.01"/>';
// o funil dos filtros: o desenho da app (web/app/icones.js, filter), que o back office não carrega
ICONES.objFunil = '<path d="M22 4H2l8 9.2V19l4 2.4v-8.2z"/>';

/* ---------------------- as regras copiadas da lib ---------------------- */

/* O estado de um passo, para o ícone, o traço e a cor: a cópia do
   lib/objetivos.js:estadoDoPasso (o guião não importa módulos; o
   testes/objetivos-cliente.test.js obriga as duas a darem o mesmo).
   Recebe: p — {feito_at, inicio, fim}; hoje — 'AAAA-MM-DD'.
   Devolve: 'feito' (marcado), 'atrasado' (o fim já passou e não está feito),
   'a-decorrer' (já começou e o fim não passou) ou 'por-fazer'. */
function objEstadoDoPasso(p, hoje) {
  if (p.feito_at) return 'feito';
  if (p.fim && p.fim < hoje) return 'atrasado';
  if (p.inicio && p.inicio <= hoje) return 'a-decorrer';
  return 'por-fazer';
}
/* Um dia que exista, escrito AAAA-MM-DD: a cópia do lib/objetivos.js:diaValido.
   Recebe: v — qualquer valor.
   Devolve: true só para uma string AAAA-MM-DD de um dia do calendário. */
function objDiaValido(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  var d = new Date(v + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
/* Um dia mais n dias, como o lib/objetivos.js:somarDias.
   Recebe: dia — 'AAAA-MM-DD' válido; n — dias (inteiro, pode ser negativo).
   Devolve: 'AAAA-MM-DD'. */
function objSomarDias(dia, n) {
  return new Date(Date.parse(dia + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
}
/* O dia de hoje em Lisboa, para quando ainda não há o hoje do servidor (a
   lista e o formulário de um objetivo novo). Sem o fuso no browser, o dia do
   relógio de quem vê.
   Devolve: 'AAAA-MM-DD'. */
function objHoje() {
  try {
    var partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date());
    var parte = function (t) { var x = partes.filter(function (p) { return p.type === t; })[0]; return x ? x.value : ''; };
    var s = parte('year') + '-' + parte('month') + '-' + parte('day');
    if (objDiaValido(s)) return s;
  } catch (e) { /* sem o fuso, vale o relógio daqui */ }
  var d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
}
/* As datas com que o formulário de um passo abre quando o objetivo tem
   data-alvo: o início no dia a seguir ao fim mais tardio das dependências
   escolhidas (sem nenhuma, hoje, ou o início do pai se for depois), o fim
   uma semana depois; nenhum dos dois passa o fim do pai nem a data-alvo.
   Recebe: fins — os fins das dependências escolhidas ('AAAA-MM-DD', os
   vazios não contam); o — {hoje, inicioPai, fimPai, dataAlvo}.
   Devolve: {inicio, fim}. */
function objDatasSugeridas(fins, o) {
  var inicio = '', teto = '';
  (fins || []).forEach(function (f) { if (objDiaValido(f) && (!inicio || f > inicio)) inicio = f; });
  if (inicio) inicio = objSomarDias(inicio, 1);
  else {
    inicio = objDiaValido(o.hoje) ? o.hoje : objHoje();
    if (objDiaValido(o.inicioPai) && o.inicioPai > inicio) inicio = o.inicioPai;
  }
  [o.fimPai, o.dataAlvo].forEach(function (t) { if (objDiaValido(t) && (!teto || t < teto)) teto = t; });
  var fim = objSomarDias(inicio, 7);
  if (teto && fim > teto) fim = teto;
  if (teto && inicio > teto) inicio = teto;
  return { inicio: inicio, fim: fim };
}

/* Uma etiqueta normalizada: a cópia do lib/objetivos.js:etiquetaNormal
   (minúsculas, sem espaços à volta, os espaços e as vírgulas de dentro a
   hífen), que o testes/objetivos-cliente.test.js obriga a dar o mesmo.
   Recebe: v — o texto.
   Devolve: a etiqueta ('' quando não sobra nada). */
function objEtiquetaNormal(v) {
  return String(v == null ? '' : v).normalize('NFC').trim().toLowerCase().replace(/[\s,]+/g, '-');
}
/* O que impede uma etiqueta de entrar no objetivo, pelas regras do
   lib/objetivos.js:etiquetasValidas (as mesmas frases), antes de ir ao servidor.
   Recebe: t — a etiqueta já normalizada; lista — as que o objetivo já leva.
   Devolve: a frase do erro, ou '' quando pode entrar. */
function objEtiquetaErro(t, lista) {
  if (!t) return 'Escreve a etiqueta.';
  if (OBJ_RE_CONTROLO.test(t)) return 'Uma etiqueta não leva caracteres de controlo.';
  if (t.length > OBJ_MAX_ETIQUETA) return 'Uma etiqueta tem até ' + OBJ_MAX_ETIQUETA + ' caracteres.';
  if ((lista || []).indexOf(t) < 0 && (lista || []).length >= OBJ_MAX_ETIQUETAS) return 'Um objetivo leva até ' + OBJ_MAX_ETIQUETAS + ' etiquetas.';
  return '';
}

/* ------------------------------ peças soltas ----------------------------- */

/* A escolha entre Grafo e Lista guardada no aparelho.
   Devolve: 'grafo' (a de omissão) ou 'lista'. */
function objLerVista() {
  try { return localStorage.getItem(OBJ_LS_VISTA) === 'lista' ? 'lista' : 'grafo'; } catch (e) { return 'grafo'; }
}
/* O filtro da lista guardado nesta sessão do browser; sem o armazenamento,
   ou com um valor estragado, o que não serve fica vazio.
   Devolve: {q, etiquetas (sem repetidas, por ordem), ordem}. */
function objLerFiltros() {
  var f = { q: '', etiquetas: [], ordem: OBJ_ORDEM_PADRAO };
  try {
    var g = JSON.parse(sessionStorage.getItem(OBJ_SS_FILTROS) || '{}');
    if (g && typeof g.q === 'string') f.q = g.q.trim().slice(0, OBJ_MAX_PESQUISA);
    if (g && Array.isArray(g.etiquetas)) {
      g.etiquetas.forEach(function (t) { if (typeof t === 'string' && t && f.etiquetas.indexOf(t) < 0 && f.etiquetas.length < 50) f.etiquetas.push(t); });
      f.etiquetas.sort();
    }
    if (g && objOrdemValida(g.ordem)) f.ordem = g.ordem;
  } catch (e) { /* sem armazenamento: a lista começa sem filtros */ }
  return f;
}
/* Guarda o filtro da lista na sessão do browser (calado quando não deixa:
   fica só até recarregar).
   Devolve: nada. */
function objGuardarFiltros() {
  try { sessionStorage.setItem(OBJ_SS_FILTROS, JSON.stringify(objFiltros)); } catch (e) { /* fica só em memória */ }
}

/* ------------------- o filtro e a ordem da lista (puras) ------------------- */

/* Uma ordem guardada é das que existem? ('nome:asc', 'progresso:desc'…)
   Recebe: v — o texto.
   Devolve: true quando é. */
function objOrdemValida(v) {
  var m = /^(\w+):(asc|desc)$/.exec(String(v || ''));
  return !!(m && Object.prototype.hasOwnProperty.call(OBJ_ORDENS, m[1]));
}
/* A ordem em partes (uma que não existe vale a de omissão).
   Recebe: v — 'chave:asc' ou 'chave:desc'.
   Devolve: {chave, dir}. */
function objOrdemDe(v) {
  var p = (objOrdemValida(v) ? v : OBJ_ORDEM_PADRAO).split(':');
  return { chave: p[0], dir: p[1] };
}
/* Um instante do servidor (milissegundos, ou um texto de data) em número, para comparar.
   Recebe: v — o valor.
   Devolve: o número (0 sem data). */
function objInstante(v) {
  if (typeof v === 'number') return v;
  if (v == null || v === '') return 0;
  var n = Number(v);
  if (!isNaN(n)) return n;
  var t = Date.parse(v);
  return isNaN(t) ? 0 : t;
}
/* A parte feita de um objetivo, dos passos de cima (o progresso do Resumo).
   Recebe: o — o Resumo.
   Devolve: de 0 a 1, ou null sem passos. */
function objPercentagem(o) {
  var p = (o && o.progresso) || {};
  return p.total ? (Number(p.feitos) || 0) / p.total : null;
}
/* Há filtro na lista (a pesquisa ou alguma etiqueta)? A ordem não conta.
   Recebe: f — o filtro.
   Devolve: true quando há. */
function objTemFiltros(f) {
  return !!(f && (f.q || (f.etiquetas && f.etiquetas.length)));
}
/* Um objetivo passa o filtro? Com etiquetas, tem de ter qualquer uma delas;
   com pesquisa, tem de estar no que o servidor achou (enquanto a resposta
   não chega, valem os achados da anterior; sem nenhuns, passa).
   Recebe: o — o Resumo; f — o filtro; achados — {q, ids} ou null.
   Devolve: true quando passa. */
function objPassa(o, f, achados) {
  var etq = (f && f.etiquetas) || [];
  if (etq.length && !(o.etiquetas || []).some(function (t) { return etq.indexOf(t) > -1; })) return false;
  if (f && f.q && achados && !achados.ids[o.id]) return false;
  return true;
}
/* Os objetivos pela ordem escolhida: a data-alvo, o nome, a criação ou a
   percentagem feita, num sentido ou no outro. Os sem data-alvo (na data) e
   os sem passos (na percentagem) ficam sempre no fim; um empate vai pela
   criação e pelo id, como o servidor.
   Recebe: lista — os Resumos; ordem — 'chave:asc' ou 'chave:desc'.
   Devolve: uma lista nova, ordenada. */
function objOrdenar(lista, ordem) {
  var o = objOrdemDe(ordem), s = o.dir === 'desc' ? -1 : 1;
  var valor = function (x) {
    if (o.chave === 'alvo') return x.data_alvo || null;
    if (o.chave === 'progresso') return objPercentagem(x);
    if (o.chave === 'criacao') return objInstante(x.created_at);
    return String(x.titulo || '');
  };
  return (lista || []).slice().sort(function (a, b) {
    var va = valor(a), vb = valor(b), r = 0;
    if (va === null || vb === null) { if (va !== vb) return va === null ? 1 : -1; }
    else if (o.chave === 'nome') r = va.localeCompare(vb, 'pt', { sensitivity: 'base', numeric: true });
    else r = va < vb ? -1 : va > vb ? 1 : 0;
    if (r) return r * s;
    var c = objInstante(a.created_at) - objInstante(b.created_at);
    if (c) return c;
    return String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0;
  });
}
/* O que a lista mostra: os que passam o filtro, pela ordem dele.
   Recebe: todos — os Resumos que vieram; f — o filtro; achados — os da pesquisa (ou null).
   Devolve: a lista. */
function objFiltrarLista(todos, f, achados) {
  return objOrdenar((todos || []).filter(function (o) { return objPassa(o, f, achados); }), f && f.ordem);
}
/* Os achados de uma resposta da lista com pesquisa.
   Recebe: p — o pesquisa da resposta ({q, ids}).
   Devolve: {q, ids: {id: true}}. */
function objAchadosDe(p) {
  var ids = {};
  ((p && p.ids) || []).forEach(function (id) { ids[id] = true; });
  return { q: String((p && p.q) || ''), ids: ids };
}
/* A vista que se pinta: o Grafo só quando foi o escolhido e o pedaço do
   grafo carregou (objgPintar); noutro caso, a Lista.
   Devolve: 'grafo' ou 'lista'. */
function objVistaEfetiva() {
  return objVista === 'grafo' && typeof objgPintar === 'function' ? 'grafo' : 'lista';
}
/* Um número com a palavra no singular ou no plural: 1 passo, 3 passos.
   Recebe: n — o número; um — a palavra para 1; varios — a palavra para os outros.
   Devolve: o texto. */
function objContado(n, um, varios) {
  n = Number(n) || 0;
  return n + ' ' + (n === 1 ? um : varios);
}
/* Um dia AAAA-MM-DD como se lê em Portugal (15/03/2027); o ISO fica nos dados.
   Recebe: s — 'AAAA-MM-DD' (ou vazio).
   Devolve: o texto ('' sem dia). */
function objDiaPt(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
}
/* A data-alvo dita numa frase curta.
   Recebe: d — 'AAAA-MM-DD' ou null.
   Devolve: o texto («Até 15/03/2027», ou «Sem data para o atingir»). */
function objAlvoTexto(d) {
  return d ? 'Até ' + objDiaPt(d) : 'Sem data para o atingir';
}
/* As datas de um passo numa frase curta.
   Recebe: p — o passo ({inicio, fim}).
   Devolve: «15/12/2026 a 10/01/2027», ou '' sem datas. */
function objIntervaloTexto(p) {
  return p && p.inicio && p.fim ? objDiaPt(p.inicio) + ' a ' + objDiaPt(p.fim) : '';
}
/* O caminho de uma rota de um objetivo, depois da raiz da API.
   Recebe: id — o id do objetivo; resto (opcional) — o que vem depois ('/pedido', '/passos/…').
   Devolve: o caminho ('/<id>…'). */
function objCaminho(id, resto) {
  return '/' + encodeURIComponent(id) + (resto || '');
}
/* O caminho de uma rota de um passo do objetivo aberto.
   Recebe: pid — o id do passo; resto (opcional) — '/pedido', '/repor'; oid
   (opcional) — o id do objetivo (o aberto por omissão).
   Devolve: o caminho. */
function objCaminhoPasso(pid, resto, oid) {
  return objCaminho(oid || (objAtual ? objAtual.id : ''), '/passos/' + encodeURIComponent(pid) + (resto || ''));
}
/* Um pedido à API dos objetivos, com as regras do pedir do guião (os cookies
   da sessão; o X-Rendorium-Equipa, sem o qual o servidor recusa as escritas,
   equipa.js:escritaSemCliente; um 401 recarrega a página), mas a recusa traz
   também o campo ({error, campo}), para o erro ir para o lado dele no
   formulário.
   Recebe: metodo — 'GET', 'POST', 'PATCH' ou 'DELETE'; caminho — o que vem
   depois de /api/equipa/objetivos ('' ou '/<id>…'); corpo (opcional) — o
   objeto a mandar em JSON.
   Devolve: Promise com o JSON; rejeita com um Error com .status e .campo. */
function objApi(metodo, caminho, corpo) {
  var o = { method: metodo, credentials: 'same-origin', headers: { 'X-Rendorium-Equipa': '1' } };
  if (corpo !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(corpo); }
  return fetch(OBJ_API + (caminho || ''), o).then(function (r) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (r.status === 401) { location.reload(); throw new Error('sessão terminada'); }
      if (!r.ok) {
        var e = new Error((j && j.error) || ('Erro ' + r.status));
        e.status = r.status;
        e.campo = (j && j.campo) || '';
        throw e;
      }
      return j;
    });
  });
}
/* Um passo do objetivo aberto pelo id.
   Recebe: id — o id do passo.
   Devolve: o passo, ou null. */
function objPasso(id) {
  if (!objAtual || !id) return null;
  return (objAtual.passos || []).filter(function (p) { return p.id === id; })[0] || null;
}
/* Os passos de um nível do objetivo aberto (os filhos de um passo, ou os do
   objetivo), pela posição.
   Recebe: paiId — o id do passo pai ('' ou null para os do objetivo).
   Devolve: a lista dos passos. */
function objIrmaos(paiId) {
  if (!objAtual) return [];
  return (objAtual.passos || []).filter(function (p) { return (p.pai_id || '') === (paiId || ''); })
    .sort(function (a, b) { return (a.posicao || 0) - (b.posicao || 0); });
}
/* O nível de um passo na árvore (o passo do objetivo é o 1), como o
   lib/objetivos.js:nivelDoFilho conta.
   Recebe: p — o passo.
   Devolve: o nível (1 a OBJ_MAX_NIVEIS). */
function objNivel(p) {
  var n = 1, vistos = {}, x = p;
  while (x && x.pai_id && !vistos[x.pai_id]) {
    vistos[x.pai_id] = true;
    n++;
    x = objPasso(x.pai_id);
  }
  return n;
}
/* Se um passo é outro ou está debaixo dele (um filho, um neto…).
   Recebe: id — o passo a perguntar; antepassado — o id do outro.
   Devolve: true quando id é antepassado ou um descendente dele. */
function objDescendeDe(id, antepassado) {
  var vistos = {};
  for (var x = objPasso(id); x && !vistos[x.id]; x = objPasso(x.pai_id)) {
    if (x.id === antepassado) return true;
    vistos[x.id] = true;
  }
  return false;
}
/* Os ids de que um passo depende, no objetivo aberto.
   Recebe: pid — o id do passo.
   Devolve: a lista dos ids. */
function objDependeDe(pid) {
  return ((objAtual && objAtual.ligacoes) || []).filter(function (l) { return l.passo_id === pid; })
    .map(function (l) { return l.depende_de; });
}
/* Os passos de um nível como o grafo os pede: os irmãos com o estado de
   cada um, e só as ligações entre eles.
   Recebe: paiId — o pai do nível ('' para os do objetivo).
   Devolve: {passos: [{id, titulo, inicio, fim, estado}], ligacoes: [{passo_id, depende_de}]}. */
function objNivelParaGrafo(paiId) {
  var hoje = (objAtual && objAtual.hoje) || objHoje(), ids = {};
  var passos = objIrmaos(paiId).map(function (p) {
    ids[p.id] = true;
    return { id: p.id, titulo: p.titulo, inicio: p.inicio || null, fim: p.fim || null, estado: objEstadoDoPasso(p, hoje) };
  });
  var ligacoes = ((objAtual && objAtual.ligacoes) || []).filter(function (l) { return ids[l.passo_id] && ids[l.depende_de]; })
    .map(function (l) { return { passo_id: l.passo_id, depende_de: l.depende_de }; });
  return { passos: passos, ligacoes: ligacoes };
}
/* Os objetivos da lista arrumados por pessoa: os do eu primeiro («Os
   meus»), depois os dos outros, pelo nome; dentro de cada um, pela ordem do
   servidor.
   Recebe: lista — os Resumos; euId — o id do Discord de quem vê.
   Devolve: [{id, nome, meus, objetivos}]. */
function objGrupos(lista, euId) {
  var porDono = {}, ordem = [];
  (lista || []).forEach(function (o) {
    var d = o.dono || {}, id = String(d.id || '');
    if (!porDono[id]) { porDono[id] = { id: id, nome: d.nome || 'Sem nome', meus: id === String(euId || ''), objetivos: [] }; ordem.push(porDono[id]); }
    porDono[id].objetivos.push(o);
  });
  return ordem.sort(function (a, b) {
    if (a.meus !== b.meus) return a.meus ? -1 : 1;
    return String(a.nome).localeCompare(String(b.nome), 'pt');
  });
}

/* ------------------------------ o encaixe ------------------------------ */

/* Abre os Objetivos no sítio que o endereço diz (o guião chama-a pelo
   abrirObjetivos): a lista, um objetivo, ou um passo dele. Lê sempre de
   fresco do servidor.
   Recebe: resto — '' (a lista), '<id>' (o objetivo) ou '<id>/<passo>'.
   Devolve: nada — pinta a vista. */
function verObjetivos(resto) {
  var partes = String(resto || '').split('/');
  if (!partes[0]) { objVerLista(); return; }
  objVerObjetivo(partes[0], partes[1] || '');
}
/* Vai para outro nível pelo endereço (lido de fresco), e volta ao cimo da página.
   Recebe: resto — como o do verObjetivos.
   Devolve: nada. */
function objIr(resto) {
  if (typeof scrollTo === 'function') scrollTo(0, 0);
  verObjetivos(resto || '');
}

/* ------------------------------ a lista ------------------------------ */

/* O cabeçalho da lista, com o «Novo objetivo» quando já há objetivos (na
   lista vazia, o botão é o do próprio vazio).
   Recebe: comBotao — true para levar o botão.
   Devolve: o HTML. */
function objCabListaHtml(comBotao) {
  return cabecalho('Objetivos', 'Os teus objetivos e os roadmaps para lá chegar.',
    comBotao ? '<button type="button" class="btn primary"' + comAcao('objNovo') + '>' + ic('mais') + 'Novo objetivo</button>' : '');
}
/* A lista dos objetivos: os de quem vê e, ao master, os dos outros, por
   pessoa, com a barra da pesquisa e do funil. Marca o endereço #objetivos.
   Com uma pesquisa guardada, a mesma leitura traz o que ela acha.
   Devolve: a promessa da leitura (para os testes esperarem por ela). */
function objVerLista() {
  var vez = ++objVez;
  objOnde = { id: '', passo: '' };
  objAtual = null;
  objFpAberto = false;
  objEtqAberto = '';
  marcarEndereco('objetivos', '');
  el('conteudo').innerHTML = objCabListaHtml(false) + esperaHtml('A ler os objetivos.');
  var q = objFiltros.q;
  objVezQ++;
  objProcurando = false;
  return objApi('GET', q ? '?q=' + encodeURIComponent(q) : '').then(function (j) {
    if (vez !== objVez) return;
    objReceberLista(j);
    objPintarLista();
  }).catch(function (e) { if (vez === objVez) falha(e, 'objTentar', ['']); });
}
/* Guarda a resposta da lista e o que a pesquisa achou nela.
   Recebe: j — a resposta do GET ({objetivos, etiquetas, eu, pesquisa}).
   Devolve: nada. */
function objReceberLista(j) {
  objLista = j || {};
  objAchados = objLista.pesquisa ? objAchadosDe(objLista.pesquisa) : null;
}
/* Pinta a lista inteira: o cabeçalho, a barra (só quando há objetivos: sem
   nenhum, fica o vazio com o seu botão) e o corpo.
   Devolve: nada. */
function objPintarLista() {
  var j = objLista || {}, n = (j.objetivos || []).length;
  el('conteudo').innerHTML = objCabListaHtml(n > 0) + (n ? objBarraHtml() + '<div class="obj-lista-corpo" id="objCorpo">' + objListaHtml(j) + '</div>' : objListaHtml(j));
  objPintarFunil();
}
/* Repinta o que o filtro muda, sem tocar no campo da pesquisa (que pode
   estar a ser escrito): o corpo, o funil e, aberto, o painel. Fora da lista
   não faz nada; sem a barra no ecrã, pinta a lista inteira.
   Devolve: nada. */
function objRepintarLista() {
  if (objOnde.id || !objLista) return;
  var c = el('objCorpo');
  if (!c || !el('objFunil')) { objPintarLista(); return; }
  c.innerHTML = objListaHtml(objLista);
  objPintarFunil();
  objPintarPainel();
}
/* O corpo da lista: o vazio, ou um cartão por pessoa («Os meus» primeiro),
   com a fila do filtro por cima quando há filtro, e o vazio que diz porquê
   quando o filtro não deixa nenhum.
   Recebe: j — a resposta do GET ({objetivos, eu}).
   Devolve: o HTML. */
function objListaHtml(j) {
  var todos = j.objetivos || [], euId = (j.eu && j.eu.id) || (eu && eu.discordId) || '';
  var novo = '<button type="button" class="btn primary"' + comAcao('objNovo') + '>' + ic('mais') + 'Novo objetivo</button>';
  if (!todos.length) {
    return vazioHtml('Ainda não tens objetivos.',
      'Um objetivo é onde queres chegar. O Claude escreve o roadmap, passo a passo, e tu marcas o que fica feito.', novo);
  }
  var filtrado = objTemFiltros(objFiltros), lista = objFiltrarLista(todos, objFiltros, objAchados);
  var barra = filtrado ? objFilaHtml(lista.length, todos.length) : '';
  if (!lista.length) return barra + objVazioFiltradoHtml();
  var grupos = objGrupos(lista, euId);
  if (grupos.length === 1 && grupos[0].meus) {
    return barra + '<section class="card obj-cartao" aria-label="Os teus objetivos">' + grupos[0].objetivos.map(objLinhaHtml).join('') + '</section>';
  }
  var html = barra;
  if (!grupos[0].meus && !filtrado) {
    html += '<section class="card obj-cartao" aria-labelledby="objGrupoEu"><h2 class="card-sub-tit obj-grupo-tit" id="objGrupoEu">Os meus</h2>' +
      '<p class="sub obj-grupo-vazio">Ainda não tens objetivos.</p></section>';
  }
  grupos.forEach(function (g, i) {
    var tid = 'objGrupo' + i;
    html += '<section class="card obj-cartao" aria-labelledby="' + tid + '"><h2 class="card-sub-tit obj-grupo-tit" id="' + tid + '">' +
      (g.meus ? 'Os meus' : esc(g.nome)) + ' <span class="sub n">' + g.objetivos.length + '</span></h2>' +
      g.objetivos.map(objLinhaHtml).join('') + '</section>';
  });
  return html;
}
/* ------------------------- o filtro da lista ------------------------- */

/* A barra da lista, como a das listas da app (web/app/vistas.js:lfBarraHtml):
   a pesquisa sempre à vista e, ao lado, o funil que abre o painel por baixo,
   com o número das etiquetas escolhidas (o objPintarFunil acerta-o).
   Devolve: o HTML. */
function objBarraHtml() {
  return '<div class="obj-filtros" id="objFiltros"><div class="obj-fbarra">' +
    '<label class="procura obj-procura">' + ic('procurar') + '<input id="objQ" type="search" placeholder="Pesquisar…" autocomplete="off" enterkeyhint="search"' +
    ' aria-label="Pesquisar nos objetivos: títulos, descrições, etiquetas e passos" value="' + esc(objFiltros.q) + '"' + ligarA('enter', 'objPesquisar') + '></label>' +
    '<button type="button" class="btn so-icone obj-funil" id="objFunil" aria-expanded="false" aria-controls="objFPainel" aria-label="Filtros"' +
    comAcao('objFiltrosAlternar') + '>' + ic('objFunil') + '<span class="obj-funil-n" id="objFunilN" aria-hidden="true"></span></button></div>' +
    '<div class="obj-fpainel" id="objFPainel" role="region" aria-labelledby="objFTit" hidden></div></div>';
}
/* Acerta o funil: o número das etiquetas escolhidas (o ponto da app; a
   pesquisa, à vista ao lado, não conta, nem a ordem), o aceso, o
   aria-expanded e o nome para o leitor de ecrã.
   Devolve: nada. */
function objPintarFunil() {
  var b = el('objFunil'), n = objFiltros.etiquetas.length;
  if (!b) return;
  b.className = 'btn so-icone obj-funil' + (n ? ' obj-funil-on' : '');
  b.setAttribute('aria-expanded', objFpAberto ? 'true' : 'false');
  b.setAttribute('aria-label', n ? 'Filtros: ' + objContado(n, 'etiqueta escolhida', 'etiquetas escolhidas') : 'Filtros');
  var c = el('objFunilN');
  if (c) c.textContent = n ? String(n) : '';
}
/* A fila do filtro, por baixo da barra: as etiquetas escolhidas (cada uma
   sai com um toque), o «Limpar», e quantos objetivos ficam à vista (ou que a
   pesquisa ainda espera pelo servidor).
   Recebe: n — quantos ficam; total — quantos vieram.
   Devolve: o HTML. */
function objFilaHtml(n, total) {
  var chips = objFiltros.etiquetas.map(function (t) {
    return '<button type="button" class="chip obj-fchip" aria-label="' + esc('Deixar de filtrar pela etiqueta ' + t) + '"' + comAcao('objEtqFiltroTirar', [t]) + '>' +
      ic('objEtiqueta', 'i-sm') + '<span class="obj-chip-txt">' + esc(t) + '</span>' + ic('fechar', 'i-sm') + '</button>';
  }).join('');
  var conta = objProcurando ? 'À procura…' : n + ' de ' + objContado(total, 'objetivo', 'objetivos');
  return '<div class="obj-fila"><div class="chips obj-fchips" role="group" aria-label="O filtro da lista">' + chips +
    '<button type="button" class="chip obj-fchip-limpar"' + comAcao('objFiltrosLimpar') + '>Limpar</button></div>' +
    '<p class="sub n obj-fconta" role="status">' + esc(conta) + '</p></div>';
}
/* As etiquetas ditas numa frase: «a etiqueta «ios»», ou «as etiquetas «ios» ou «guias»».
   Recebe: l — as etiquetas.
   Devolve: o texto (simples). */
function objEtiquetasDitas(l) {
  var t = l.map(function (x) { return '«' + x + '»'; });
  return t.length === 1 ? 'a etiqueta ' + t[0] : 'as etiquetas ' + t.slice(0, -1).join(', ') + ' ou ' + t[t.length - 1];
}
/* O vazio de um filtro que não deixa nenhum objetivo: diz porquê (a
   pesquisa, as etiquetas, ou as duas) e tem o «Remover os filtros».
   Devolve: o HTML. */
function objVazioFiltradoHtml() {
  var f = objFiltros, etq = f.etiquetas.length ? objEtiquetasDitas(f.etiquetas) : '', tit, frase;
  if (f.q && etq) {
    tit = 'Nenhum objetivo com estes filtros.';
    frase = 'Com a pesquisa «' + f.q + '» e ' + etq + ', não fica nenhum.';
  } else if (f.q) {
    tit = 'Nada encontrado para «' + f.q + '».';
    frase = 'A pesquisa procura nos títulos, nas descrições, nas etiquetas e nos passos, com as notas.';
  } else {
    tit = 'Nenhum objetivo tem ' + etq + '.';
    frase = 'Remove os filtros para veres os objetivos todos.';
  }
  return vazioHtml(esc(tit), esc(frase), '<button type="button" class="btn sm" id="objFiltrosRemover"' + comAcao('objFiltrosLimpar') + '>' +
    ic('fechar') + 'Remover os filtros</button>');
}
/* As etiquetas que o painel oferece: as já usadas nos objetivos que a
   pessoa vê, e as escolhidas que entretanto deixaram de existir (para as
   poder tirar).
   Devolve: a lista, por ordem. */
function objEtiquetasDoPainel() {
  var l = ((objLista && objLista.etiquetas) || []).slice();
  objFiltros.etiquetas.forEach(function (t) { if (l.indexOf(t) < 0) l.push(t); });
  return l.sort();
}
/* Quantos objetivos tem uma etiqueta, pelos olhos da pesquisa (a das
   etiquetas escolhidas não conta), como os chips da app.
   Recebe: t — a etiqueta.
   Devolve: o número. */
function objQuantosCom(t) {
  return objFiltrarLista((objLista && objLista.objetivos) || [], { q: objFiltros.q, etiquetas: [t], ordem: objFiltros.ordem }, objAchados).length;
}
/* Um botão de escolha do painel (uma etiqueta, uma ordem): o escolhido diz-se
   no visto, no contorno e na letra, não só no fundo.
   Recebe: on — escolhido; acao; args; txt — o HTML do rótulo; extra (opcional) — o HTML depois dele.
   Devolve: o HTML. */
function objEscolhaHtml(on, acao, args, txt, extra) {
  return '<button type="button" class="chip obj-fp-chip" aria-pressed="' + (on ? 'true' : 'false') + '"' + comAcao(acao, args) + '>' +
    ic('objFeito', 'i-sm obj-fp-visto') + '<span class="obj-chip-txt">' + txt + '</span>' + (extra || '') + '</button>';
}
/* O corpo do painel dos filtros: «Filtros», quantos passam, as etiquetas
   (várias: passa quem tiver qualquer uma), o «Ordenar por» com a «Ordem», e o
   pé com o «Limpar» à esquerda (só com alguma coisa para limpar, a pesquisa
   incluída) e o «Fechar» à direita. Cada toque aplica logo.
   Devolve: o HTML. */
function objFPainelHtml() {
  var f = objFiltros, todos = (objLista && objLista.objetivos) || [], algum = objTemFiltros(f);
  var n = objFiltrarLista(todos, f, objAchados).length, usadas = objEtiquetasDoPainel(), o = objOrdemDe(f.ordem);
  var etq = usadas.length
    ? '<p class="sub">Com várias, ficam os objetivos que têm qualquer uma.</p><div class="chips obj-fp-chips" role="group" aria-labelledby="objFEtqTit">' +
      usadas.map(function (t) {
        return objEscolhaHtml(f.etiquetas.indexOf(t) > -1, 'objEtqFiltro', [t], esc(t), '<span class="n obj-fp-k">' + objQuantosCom(t) + '</span>');
      }).join('') + '</div>'
    : '<p class="sub">Ainda não há etiquetas. Adiciona-as num objetivo aberto.</p>';
  var ordens = Object.keys(OBJ_ORDENS).map(function (k) {
    return objEscolhaHtml(k === o.chave, 'objOrdenar', [k + ':' + (k === o.chave ? o.dir : 'asc')], esc(OBJ_ORDENS[k][0]));
  }).join('');
  var sentidos = ['asc', 'desc'].map(function (d, i) {
    return objEscolhaHtml(d === o.dir, 'objOrdenar', [o.chave + ':' + d], esc(OBJ_ORDENS[o.chave][i + 1]));
  }).join('');
  return '<div class="obj-fp-caixa" id="objFCaixa"><h2 class="obj-fp-tit" id="objFTit">Filtros</h2>' +
    '<p class="sub n obj-fp-n">Aplicam-se ao mexer · ' + (algum ? n + ' de ' : '') + objContado(todos.length, 'objetivo', 'objetivos') + '</p>' +
    '<div class="obj-fp-sec"><p class="rot" id="objFEtqTit">Etiquetas</p>' + etq + '</div>' +
    '<div class="obj-fp-sec"><p class="rot" id="objFOrdTit">Ordenar por</p><div class="chips" role="group" aria-labelledby="objFOrdTit">' + ordens + '</div>' +
    '<p class="rot" id="objFDirTit">Ordem</p><div class="chips" role="group" aria-labelledby="objFDirTit">' + sentidos + '</div></div></div>' +
    '<div class="obj-fp-pe">' + (algum ? '<button type="button" class="btn ghost obj-fp-limpar" id="objFLimpar"' + comAcao('objFiltrosLimpar') + '>Limpar</button>' : '') +
    '<button type="button" class="btn obj-fp-fechar" id="objFFechar"' + comAcao('objFiltrosFechar') + '>Fechar</button></div>';
}
/* Repinta o corpo do painel aberto, com o foco no mesmo botão e a caixa na
   mesma rolagem (escolher a ordem, no fundo, não atira a caixa para o topo).
   Devolve: nada. */
function objPintarPainel() {
  var p = el('objFPainel');
  if (!p || !objFpAberto) return;
  var foco = objFocoAntes(), cx = el('objFCaixa'), rola = cx && cx.scrollTop ? cx.scrollTop : 0;
  p.innerHTML = objFPainelHtml();
  var novo = el('objFCaixa');
  if (novo && rola) novo.scrollTop = rola;
  objFocoDepois(foco);
}
/* O funil: abre o painel, ou fecha-o (com o foco a voltar a ele).
   Devolve: nada. */
function objFiltrosAlternar() {
  if (objFpAberto) objFiltrosFechar(true); else objFiltrosAbrir();
}
/* Abre o painel dos filtros por baixo da barra, a entrar como os menus; o foco fica no funil.
   Devolve: nada. */
function objFiltrosAbrir() {
  var p = el('objFPainel');
  if (!p) return;
  objFpAberto = true;
  clearTimeout(objFpTempo);
  if (el('objFiltros')) el('objFiltros').classList.add('obj-fp-on');
  p.hidden = false;
  p.classList.remove('obj-sai');
  p.innerHTML = objFPainelHtml();
  void p.offsetWidth;
  p.classList.add('obj-entra');
  objPintarFunil();
}
/* Fecha o painel dos filtros: sai mais depressa do que entrou e só então se esconde.
   Recebe: devolver — true para o foco voltar ao funil (o Fechar, o Esc, o funil).
   Devolve: nada. */
function objFiltrosFechar(devolver) {
  var p = el('objFPainel'), b = el('objFunil');
  objFpAberto = false;
  objPintarFunil();
  if (devolver && b && b.focus) b.focus();
  if (!p || p.hidden) return;
  p.classList.remove('obj-entra');
  p.classList.add('obj-sai');
  clearTimeout(objFpTempo);
  objFpTempo = setTimeout(function () {
    p.classList.remove('obj-sai');
    if (!objFpAberto) { p.hidden = true; p.innerHTML = ''; if (el('objFiltros')) el('objFiltros').classList.remove('obj-fp-on'); }
  }, 160);
}
/* Os selos das etiquetas de um objetivo na lista, cada um um botão que
   escolhe a etiqueta no filtro (ou a tira, se já estava escolhida).
   Recebe: etiquetas — a lista do objetivo.
   Devolve: o HTML ('' sem etiquetas). */
function objEtiquetasHtml(etiquetas) {
  if (!etiquetas || !etiquetas.length) return '';
  return '<span class="obj-etqs">' + etiquetas.map(function (t) {
    var on = objFiltros.etiquetas.indexOf(t) > -1;
    return '<button type="button" class="obj-etq" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' +
      esc((on ? 'Deixar de filtrar pela etiqueta ' : 'Filtrar pela etiqueta ') + t) + '"' + comAcao('objEtqFiltro', [t]) + '>' +
      '<span class="obj-etq-s">' + ic('objEtiqueta', 'i-sm') + esc(t) + '</span></button>';
  }).join('') + '</span>';
}
/* Escolhe ou tira uma etiqueta no filtro (o toque num selo, ou no painel).
   Na lista repinta logo, do que já veio do servidor, com o foco no mesmo
   botão; num objetivo aberto, escolhe-a (sem a tirar) e vai para a lista.
   Recebe: t — a etiqueta; tirar (opcional) — true para só a tirar (a fila
   do filtro), com o foco a ir para o funil.
   Devolve: nada. */
function objFiltrar(t, tirar) {
  t = String(t || '');
  if (!t) return;
  var l = objFiltros.etiquetas, i = l.indexOf(t);
  if (objOnde.id || !objLista) {
    if (i < 0) { l.push(t); l.sort(); }
    objGuardarFiltros();
    objIr('');
    return;
  }
  if (i > -1) l.splice(i, 1);
  else if (!tirar) { l.push(t); l.sort(); }
  objGuardarFiltros();
  var foco = objFocoAntes();
  objRepintarLista();
  if (tirar) { var b = el('objFunil'); if (b && b.focus) b.focus(); } else objFocoDepois(foco);
}
/* Muda a ordem da lista.
   Recebe: v — 'chave:asc' ou 'chave:desc'.
   Devolve: nada. */
function objMudarOrdem(v) {
  if (!objOrdemValida(v)) return;
  objFiltros.ordem = v;
  objGuardarFiltros();
  var foco = objFocoAntes();
  objRepintarLista();
  objFocoDepois(foco);
}
/* Procura no servidor (rotas/objetivos.js:listar) e deixa na lista só o que
   ele achou; '' tira a pesquisa. Enquanto espera, a fila diz «À procura…» e a
   lista fica como estava. Uma resposta atrasada não pinta por cima da mais nova.
   Recebe: texto — o que se escreveu.
   Devolve: a promessa da leitura (ou nada, quando não vai ao servidor). */
function objPesquisar(texto) {
  texto = String(texto || '').trim().slice(0, OBJ_MAX_PESQUISA);
  clearTimeout(objQTempo);
  if (texto === objFiltros.q && (!texto || (objAchados && objAchados.q === texto))) return;
  objFiltros.q = texto;
  objGuardarFiltros();
  var vez = ++objVezQ;
  if (!texto) { objAchados = null; objProcurando = false; objRepintarLista(); return; }
  objProcurando = true;
  objRepintarLista();
  return objApi('GET', '?q=' + encodeURIComponent(texto)).then(function (j) {
    if (vez !== objVezQ || objOnde.id) return;
    objProcurando = false;
    objReceberLista(j);
    objRepintarLista();
  }).catch(function (e) {
    if (vez !== objVezQ) return;
    objProcurando = false;
    avisar((e && e.message) || 'Não deu para pesquisar.', 'erro');
    objRepintarLista();
  });
}
/* Tira a pesquisa e as etiquetas do filtro (a ordem fica: não é um filtro,
   como na app). Com o painel aberto, o foco vai para o «Fechar»; sem ele, para o funil.
   Devolve: nada. */
function objFiltrosLimpar() {
  objFiltros.q = '';
  objFiltros.etiquetas = [];
  objAchados = null;
  objProcurando = false;
  objVezQ++;
  clearTimeout(objQTempo);
  objGuardarFiltros();
  var i = el('objQ');
  if (i) i.value = '';
  objRepintarLista();
  var b = el(objFpAberto ? 'objFFechar' : 'objFunil');
  if (b && b.focus) b.focus();
}
/* Se o aparelho tem rato e teclado (o Enter na pesquisa deixa o foco no
   campo; no telemóvel, tira-o, e o teclado fecha).
   Devolve: true com rato fino. */
function objRatoFino() {
  try { return typeof matchMedia === 'function' && matchMedia('(hover:hover) and (pointer:fine)').matches; } catch (e) { return false; }
}
/* O progresso: a barra e «3 de 6 passos» (dos passos de cima); sem passos, diz-se.
   Recebe: p — {feitos, total}.
   Devolve: o HTML. */
function objProgressoHtml(p) {
  var feitos = (p && p.feitos) || 0, total = (p && p.total) || 0;
  if (!total) return '<span class="obj-prog"><span class="sub">Ainda sem passos</span></span>';
  return '<span class="obj-prog"><progress class="obj-barra" max="' + total + '" value="' + feitos + '" aria-hidden="true"></progress>' +
    '<span class="sub n">' + feitos + ' de ' + objContado(total, 'passo', 'passos') + '</span></span>';
}
/* Os selos de um objetivo: à espera do Claude e os passos atrasados.
   Recebe: o — o Resumo (ou o Objetivo).
   Devolve: o HTML ('' sem selos). */
function objSelosHtml(o) {
  var s = '';
  if (o.pedido) s += '<span class="badge ac obj-selo">' + ic('objClaude', 'i-sm') + 'À espera do Claude</span>';
  if (o.atrasados > 0) s += '<span class="badge dg obj-selo">' + ic('objAtrasado', 'i-sm') + objContado(o.atrasados, 'atrasado', 'atrasados') + '</span>';
  return s ? '<span class="obj-selos">' + s + '</span>' : '';
}
/* Uma linha da lista: o título, a data-alvo, o progresso e os selos (tocar
   abre) e, por baixo, as etiquetas (tocar numa filtra a lista). São dois
   controlos lado a lado, nunca um botão dentro de outro.
   Recebe: o — o Resumo.
   Devolve: o HTML. */
function objLinhaHtml(o) {
  return '<div class="obj-linha-c"><button type="button" class="linha tocavel obj-linha"' + comAcao('objIr', [o.id]) + '>' +
    '<span class="linha-txt"><span class="forte quebra obj-linha-tit">' + esc(o.titulo) + '</span>' +
    '<span class="sub">' + esc(objAlvoTexto(o.data_alvo)) + '</span>' + objProgressoHtml(o.progresso) + objSelosHtml(o) +
    '</span>' + ic('seta', 'seta') + '</button>' + objEtiquetasHtml(o.etiquetas) + '</div>';
}

/* ------------------------------ o objetivo ------------------------------ */

/* Abre um objetivo (e, se vier, um passo dele), lido de fresco. Um objetivo
   que não existe (ou que não é de quem vê) diz isso, com o caminho de volta.
   Recebe: id — o id do objetivo; passo — o id do passo aberto, ou ''.
   Devolve: a promessa da leitura. */
function objVerObjetivo(id, passo) {
  var vez = ++objVez;
  objOnde = { id: id, passo: passo || '' };
  marcarEndereco('objetivos', passo ? id + '/' + passo : id);
  if (!objAtual || objAtual.id !== id) {
    objAtual = null;
    el('conteudo').innerHTML = objVoltarHtml('', 'Objetivos', true) + esperaHtml('A ler o objetivo.');
  }
  return objApi('GET', objCaminho(id)).then(function (j) {
    if (vez !== objVez) return;
    objAtual = j.objetivo;
    objPintar();
  }).catch(function (e) {
    if (vez !== objVez) return;
    if (e && e.status === 404) {
      el('conteudo').innerHTML = objVoltarHtml('', 'Objetivos', true) + vazioHtml(esc(e.message || 'Esse objetivo não existe.'),
        'Pode ter sido removido.', '<button type="button" class="btn sm"' + comAcao('objIr', ['']) + '>Ver os objetivos</button>');
      return;
    }
    falha(e, 'objTentar', [passo ? id + '/' + passo : id]);
  });
}
/* Abre um passo do objetivo aberto (ou volta ao objetivo, com ''), do que
   já está em memória, sem ir ao servidor. É a ação dos nós do grafo.
   Recebe: pid — o id do passo, ou '' para o objetivo.
   Devolve: nada. */
function objAbrirPasso(pid) {
  if (!objAtual) return;
  if (pid && !objPasso(pid)) return;
  objVez++;
  objOnde = { id: objAtual.id, passo: pid || '' };
  marcarEndereco('objetivos', pid ? objAtual.id + '/' + pid : objAtual.id);
  if (typeof scrollTo === 'function') scrollTo(0, 0);
  objPintar();
}
/* Repinta o nível onde se está (o objetivo, ou o passo aberto) a partir do
   objetivo em memória, liga o grafo e devolve o foco ao controlo que o tinha
   (o feito tocado com o teclado continua focado). Um passo que já não existe
   leva ao objetivo.
   Devolve: nada. */
function objPintar() {
  var o = objAtual;
  if (!o) return;
  var foco = objFocoAntes();
  var p = objOnde.passo ? objPasso(objOnde.passo) : null;
  if (objOnde.passo && !p) { objOnde.passo = ''; marcarEndereco('objetivos', o.id); }
  // a etiqueta a meio de ser escrita no objetivo aberto não se perde com a pintura
  var campo = el('objV-etiqueta'), escrito = campo && campo.value ? String(campo.value) : '';
  el('conteudo').innerHTML = p ? objPassoHtml(o, p) : objObjetivoHtml(o);
  if (escrito && !p && el('objV-etiqueta')) el('objV-etiqueta').value = escrito;
  try { document.title = (p ? p.titulo : o.titulo) + ' · Rendorium Equipa'; } catch (e) { /* o título da janela é um cuidado */ }
  objLigarGrafo(p);
  objFocoDepois(foco);
}
/* O controlo com o foco antes de repintar, dito pela ação e pelo valor.
   Devolve: {acao, arg} ou null. */
function objFocoAntes() {
  try {
    var a = document.activeElement;
    if (!a || !a.getAttribute || !a.getAttribute('data-acao')) return null;
    return { acao: a.getAttribute('data-acao'), arg: a.getAttribute('data-arg') || '' };
  } catch (e) { return null; }
}
/* Devolve o foco ao controlo com a mesma ação e o mesmo valor, se ainda existir.
   Recebe: f — o que objFocoAntes devolveu (ou null).
   Devolve: nada. */
function objFocoDepois(f) {
  if (!f) return;
  try {
    var c = el('conteudo'), lista = c && c.querySelectorAll ? c.querySelectorAll('[data-acao="' + f.acao + '"]') : [];
    for (var i = 0; i < lista.length; i++) {
      if ((lista[i].getAttribute('data-arg') || '') === f.arg) { lista[i].focus(); return; }
    }
  } catch (e) { /* o foco é um cuidado */ }
}
/* Liga o grafo no contentor do nível pintado, quando a vista é o Grafo.
   Num subnível, a data-alvo do grafo é o fim do passo pai e o nó do fim tem
   o título dele. Se o grafo rebentar, o nível mostra-se em Lista.
   Recebe: p — o passo aberto (null no objetivo).
   Devolve: nada. */
function objLigarGrafo(p) {
  var c = el('objGrafo'), o = objAtual;
  if (!c || !o || objVistaEfetiva() !== 'grafo') return;
  var nivel = objNivelParaGrafo(p ? p.id : '');
  var opcoes = p
    ? { dataAlvo: p.fim || null, rotuloAlvo: p.titulo, hoje: o.hoje || objHoje(), chave: 'obj:' + o.id + ':' + p.id }
    : { dataAlvo: o.data_alvo || null, rotuloAlvo: o.titulo, hoje: o.hoje || objHoje(), chave: 'obj:' + o.id };
  try { objgPintar(c, nivel.passos, nivel.ligacoes, opcoes); } catch (e) { c.innerHTML = objListaPassosHtml(objIrmaos(p ? p.id : '')); }
}
/* O Voltar do cimo de cada nível: sobe um nível (do passo ao pai ou ao
   objetivo, do objetivo à lista).
   Recebe: pid — o passo para onde volta ('' é o objetivo); rotulo — o nome
   do sítio (texto simples); paraLista — true quando volta à lista.
   Devolve: o HTML do botão. */
function objVoltarHtml(pid, rotulo, paraLista) {
  return '<button type="button" class="btn ghost sm obj-voltar"' + (paraLista ? comAcao('objIr', ['']) : comAcao('objAbrirPasso', [pid])) + '>' +
    ic('voltar') + '<span class="obj-voltar-txt">' + esc(rotulo) + '</span></button>';
}
/* O ⋯ de um objetivo ou de um passo, com Editar e Remover.
   Recebe: tipo — 'objetivo' ou 'passo'; id; nome — o título (para o leitor de ecrã).
   Devolve: o HTML do botão. */
function objMaisHtml(tipo, id, nome) {
  return '<button type="button" class="btn so-icone obj-mais" data-menu="acoes" aria-haspopup="dialog" aria-label="' +
    esc((tipo === 'objetivo' ? 'Ações do objetivo «' : 'Ações do passo «') + nome + '»') + '"' + comAcao('objMenu', [tipo, id]) + '>' +
    ic('objMais') + '</button>';
}
/* A escolha entre Grafo e Lista, a mesma em todos os níveis; sem o pedaço
   do grafo não há escolha (é sempre a Lista).
   Devolve: o HTML ('' sem o grafo). */
function objSegHtml() {
  if (typeof objgPintar !== 'function') return '';
  var v = objVistaEfetiva();
  var b = function (val, icone, txt) {
    return '<button type="button" class="obj-seg-b" aria-pressed="' + (v === val ? 'true' : 'false') + '"' + comAcao('objVista', [val]) + '>' +
      ic(icone, 'i-sm') + txt + '</button>';
  };
  return '<div class="obj-seg" role="group" aria-label="Ver os passos em">' + b('grafo', 'objGrafo', 'Grafo') + b('lista', 'objLista', 'Lista') + '</div>';
}
/* Os passos de um nível na vista escolhida: o contentor do grafo (que o
   objLigarGrafo enche depois de pintar) ou a lista.
   Recebe: lista — os passos do nível.
   Devolve: o HTML. */
function objPassosVistaHtml(lista) {
  return objVistaEfetiva() === 'grafo' ? '<div class="obj-grafo" id="objGrafo"></div>' : objListaPassosHtml(lista);
}
/* O estado de um passo num selo, com o ícone e a palavra na cor dele (a
   frente muda com o estado, por causa do escuro forçado).
   Recebe: est — o estado (objEstadoDoPasso).
   Devolve: o HTML. */
function objEstadoHtml(est) {
  var e = { feito: ['ok', 'objFeito', 'Feito'], atrasado: ['dg', 'objAtrasado', 'Atrasado'], 'a-decorrer': ['ac', 'objDecorrer', 'A decorrer'] }[est] ||
    ['', 'objPorFazer', 'Por fazer'];
  return '<span class="badge obj-estado' + (e[0] ? ' ' + e[0] : '') + '">' + ic(e[1], 'i-sm') + e[2] + '</span>';
}
/* Os passos de um nível em Lista: cada um com a caixa do feito (44px) à
   esquerda, e o resto da linha abre o passo.
   Recebe: lista — os passos do nível.
   Devolve: o HTML. */
function objListaPassosHtml(lista) {
  return '<ul class="obj-passos">' + lista.map(objPassoLinhaHtml).join('') + '</ul>';
}
/* Uma linha da Lista: a caixa do feito, o título, as datas, os subpassos,
   de que depende e o estado.
   Recebe: p — o passo.
   Devolve: o HTML (um <li> com dois botões). */
function objPassoLinhaHtml(p) {
  var hoje = (objAtual && objAtual.hoje) || objHoje(), est = objEstadoDoPasso(p, hoje), feito = !!p.feito_at;
  var filhos = objIrmaos(p.id), feitos = filhos.filter(function (f) { return !!f.feito_at; }).length;
  var deps = objDependeDe(p.id).map(objPasso).filter(Boolean).map(function (d) { return '«' + d.titulo + '»'; });
  var meta = [objIntervaloTexto(p), filhos.length ? feitos + ' de ' + objContado(filhos.length, 'subpasso', 'subpassos') : '',
    deps.length ? 'Depois de ' + (deps.length > 2 ? objContado(deps.length, 'passo', 'passos') : deps.join(' e ')) : ''].filter(Boolean);
  return '<li class="obj-passo obj-e-' + est + '">' +
    '<button type="button" class="obj-feito" role="checkbox" aria-checked="' + (feito ? 'true' : 'false') + '" aria-label="' +
    esc('Feito: ' + p.titulo) + '"' + comAcao('objFeito', [p.id, feito ? '0' : '1']) + '><span class="obj-caixa" aria-hidden="true">' +
    ic('objFeito') + '</span></button>' +
    '<button type="button" class="obj-passo-abrir"' + comAcao('objAbrirPasso', [p.id]) + '><span class="obj-passo-txt">' +
    '<span class="forte quebra obj-passo-tit">' + esc(p.titulo) + '</span>' +
    (meta.length ? '<span class="sub obj-passo-meta">' + esc(meta.join(' · ')) + '</span>' : '') + '</span>' +
    objEstadoHtml(est) + ic('seta', 'seta') + '</button></li>';
}
/* O cartão da espera: o pedido ao Claude feito, o que acontece a seguir, o
   que se lhe disse e o «Cancelar o pedido».
   Recebe: pedido — {at, nota}; pid — o passo do pedido de detalhe ('' no roadmap).
   Devolve: o HTML. */
function objEsperaHtml(pedido, pid) {
  return '<section class="card card-pad obj-espera" role="status">' +
    '<p class="obj-espera-tit">' + ic('objClaude') + 'À espera do Claude</p>' +
    '<p class="sub">' + (pid ? 'O Claude escreve os subpassos na próxima vez que tratar dos pedidos.'
      : 'O Claude escreve o roadmap na próxima vez que tratar dos pedidos.') + '</p>' +
    (pedido && pedido.nota ? '<div class="obj-pedido-nota"><p class="lbl">O que lhe disseste</p><p class="obj-texto quebra">' + esc(pedido.nota) + '</p></div>' : '') +
    '<div class="obj-acoes"><button type="button" class="btn"' + comAcao('objCancelarPedido', [pid || '']) + '>Cancelar o pedido</button></div></section>';
}
/* O objetivo aberto: o Voltar, o cabeçalho (o título, a data-alvo e o ⋯),
   o resumo (o que se quer atingir, o progresso e os atrasados) e o roadmap
   — o pedido ao Claude, o vazio com as duas saídas, ou os passos em Grafo ou
   Lista com o «Adicionar um passo».
   Recebe: o — o Objetivo.
   Devolve: o HTML. */
function objObjetivoHtml(o) {
  var euId = (eu && eu.discordId) || '', dono = o.dono || {};
  var sub = esc(objAlvoTexto(o.data_alvo)) + (dono.id && dono.id !== euId ? ' · de ' + esc(dono.nome || 'outra pessoa') : '');
  var topo = objIrmaos('');
  var resumo = '<section class="card card-pad obj-resumo">' +
    (o.descricao ? '<p class="obj-texto quebra">' + esc(o.descricao) + '</p>' : '') +
    objProgressoHtml(o.progresso) + (o.atrasados > 0 ? objSelosHtml({ atrasados: o.atrasados }) : '') + objEtqVistaHtml(o) + '</section>';
  var adicionar = '<button type="button" class="btn"' + comAcao('objNovoPasso', ['']) + '>' + ic('mais') + 'Adicionar um passo</button>';
  var roadmap = '';
  if (o.pedido) roadmap += objEsperaHtml(o.pedido, '');
  if (topo.length) {
    roadmap += '<section class="card obj-cartao obj-roadmap" aria-labelledby="objRoadmapTit"><div class="card-cab obj-nivel-cab"><div class="card-cab-txt">' +
      '<h2 class="card-tit" id="objRoadmapTit">Roadmap</h2><p class="sub">' + objContado(topo.length, 'passo', 'passos') + '. Toca num passo para o abrir.</p></div>' +
      objSegHtml() + '</div>' + objPassosVistaHtml(topo) + '<div class="card-pe obj-acoes obj-nivel-pe">' + adicionar + '</div></section>';
  } else if (!o.pedido) {
    roadmap += vazioHtml('Este objetivo ainda não tem passos.', 'Pede o roadmap ao Claude, ou adiciona tu o primeiro passo.',
      '<div class="obj-acoes"><button type="button" class="btn primary"' + comAcao('objPedirRoadmap') + '>' + ic('objClaude') +
      'Pedir o roadmap ao Claude</button>' + adicionar + '</div>');
  }
  return objVoltarHtml('', 'Objetivos', true) + cabecalho(esc(o.titulo), sub, objMaisHtml('objetivo', o.id, o.titulo)) + resumo + roadmap;
}

/* ------------------------------ o passo ------------------------------ */

/* O passo aberto: o Voltar (ao pai, ou ao objetivo), o cabeçalho (o título,
   as datas, o estado, o «Marcar como feito» e o ⋯), a nota, e os subpassos
   em Lista ou Grafo com o «Adicionar um subpasso» — ou, sem subpassos, o
   «Pedir o detalhe ao Claude» (abaixo do último nível), e a espera depois.
   Recebe: o — o Objetivo; p — o passo.
   Devolve: o HTML. */
function objPassoHtml(o, p) {
  var pai = p.pai_id ? objPasso(p.pai_id) : null, hoje = o.hoje || objHoje(), est = objEstadoDoPasso(p, hoje), feito = !!p.feito_at;
  var filhos = objIrmaos(p.id), nivel = objNivel(p), podeFilhos = nivel < OBJ_MAX_NIVEIS;
  var datas = objIntervaloTexto(p);
  var sub = (datas ? '<span class="n">' + esc(datas) + '</span> ' : '') + objEstadoHtml(est);
  var acoes = '<button type="button" class="btn' + (feito ? '' : ' primary') + '"' + comAcao('objFeito', [p.id, feito ? '0' : '1']) + '>' +
    ic('objFeito') + (feito ? 'Desmarcar' : 'Marcar como feito') + '</button>' + objMaisHtml('passo', p.id, p.titulo);
  var autor = p.autor && p.autor.id === 'claude' ? 'Escrito pelo Claude' : (p.autor && p.autor.nome ? 'Escrito por ' + p.autor.nome : '');
  var nota = '<section class="card card-pad obj-nota" aria-labelledby="objNotaTit"><h2 class="card-tit" id="objNotaTit">Nota</h2>' +
    (p.nota ? '<p class="obj-texto quebra">' + esc(p.nota) + '</p>' : '<p class="sub">Sem nota. Escreve-a em Editar, no ⋯.</p>') +
    (autor ? '<p class="sub">' + esc(autor) + '</p>' : '') + '</section>';
  var adicionar = podeFilhos ? '<button type="button" class="btn"' + comAcao('objNovoPasso', [p.id]) + '>' + ic('mais') + 'Adicionar um subpasso</button>' : '';
  var corpo = '';
  if (p.detalhe_pedido) corpo += objEsperaHtml(p.detalhe_pedido, p.id);
  if (filhos.length) {
    corpo += '<section class="card obj-cartao obj-subpassos" aria-labelledby="objSubTit"><div class="card-cab obj-nivel-cab"><div class="card-cab-txt">' +
      '<h2 class="card-tit" id="objSubTit">Subpassos</h2><p class="sub">Feitos: ' +
      filhos.filter(function (f) { return !!f.feito_at; }).length + ' de ' + filhos.length + '.</p></div>' +
      objSegHtml() + '</div>' + objPassosVistaHtml(filhos) + (adicionar ? '<div class="card-pe obj-acoes obj-nivel-pe">' + adicionar + '</div>' : '') + '</section>';
  } else if (podeFilhos && !p.detalhe_pedido) {
    corpo += vazioHtml('Este passo ainda não tem subpassos.', 'Pede o detalhe ao Claude, ou adiciona tu o primeiro subpasso.',
      '<div class="obj-acoes"><button type="button" class="btn primary"' + comAcao('objPedirDetalhe', [p.id]) + '>' + ic('objClaude') +
      'Pedir o detalhe ao Claude</button>' + adicionar + '</div>');
  } else if (!podeFilhos) {
    corpo += '<p class="sub obj-ultimo">Este passo está no último nível do roadmap: não leva subpassos.</p>';
  }
  return objVoltarHtml(pai ? pai.id : '', pai ? pai.titulo : o.titulo) + cabecalho(esc(p.titulo), sub, acoes) + nota + corpo;
}

/* ------------------------------ a janela ------------------------------ */

/* Abre a janela dos objetivos no dialog#dialogo (a mesma do guião): o
   título, o corpo, o sítio do erro geral e os botões. Ao fechar (Cancelar,
   Esc ou depois de feito) esvazia-se e solta a página.
   Recebe: titulo — texto simples; corpo — o HTML seguro dos campos (ou das
   opções); aoConfirmar (opcional) — função sem argumentos que confere os
   campos e devolve false (fica aberta, com os erros ao lado) ou a promessa
   do servidor; sem ela, a janela só tem o Fechar; opcoes (opcional) —
   {botao, texto (HTML seguro), dados}.
   Devolve: nada — abre a janela. */
function objJanela(titulo, corpo, aoConfirmar, opcoes) {
  var o = opcoes || {}, d = el('dialogo');
  if (!d) return;
  if (typeof formAberto !== 'undefined') formAberto = null;
  objForm = { aoConfirmar: aoConfirmar || null, botao: o.botao || 'Guardar', ocupado: false, dados: o.dados || null };
  d.innerHTML = '<div class="janela-corpo obj-janela"><h2 id="janelaTit">' + esc(titulo) + '</h2>' +
    (o.texto ? '<p class="janela-txt">' + o.texto + '</p>' : '') + corpo +
    '<p class="erro-txt" id="objFErro" role="alert"></p>' +
    '<div class="janela-botoes"><button type="button" class="btn"' + comAcao('fecharDialogo') + '>' + (aoConfirmar ? 'Cancelar' : 'Fechar') + '</button>' +
    (aoConfirmar ? '<button type="button" id="objFOk" class="btn primary"' + comAcao('objConfirmar') + '>' + esc(objForm.botao) + '</button>' : '') +
    '</div></div>';
  d.returnValue = '';
  d.onclose = function () {
    // uma janela nova aberta entretanto não se apaga com o fecho da anterior
    if (d.open) return;
    objForm = null;
    d.innerHTML = '';
    travarPagina(false);
  };
  if (!d.open) d.showModal();
  travarPagina(true);
  var primeiro = d.querySelector ? d.querySelector('input:not(.so-leitor),textarea') : null;
  if (primeiro && primeiro.focus) primeiro.focus();
}
/* Fecha a janela dos objetivos, se estiver aberta.
   Devolve: nada. */
function objFecharJanela() {
  var d = el('dialogo');
  if (d && d.open) d.close();
}
/* Um campo da janela: o rótulo (com o * vermelho quando é obrigatório), a
   ajuda, o campo e o sítio do erro ao lado dele — o padrão do kbCampoHtml
   (equipa-kanban-filtros.js), que na produção não existe.
   Recebe: id; rotulo (texto simples); obrigatorio; tipo — 'text', 'date' ou
   'area'; valor; ph — o placeholder («Opcional» ou «Ex: …»; '' nas datas);
   max — o teto (0 sem teto); ajuda (opcional, texto simples); mudar
   (opcional) — a ação do change (data-mudar).
   Devolve: o HTML. */
function objCampoHtml(id, rotulo, obrigatorio, tipo, valor, ph, max, ajuda, mudar) {
  var comum = ' id="' + id + '" class="campo" aria-describedby="' + id + 'Erro' + (ajuda ? ' ' + id + 'Ajuda' : '') + '"' +
    (max ? ' maxlength="' + max + '"' : '') + (ph ? ' placeholder="' + esc(ph) + '"' : '') + (obrigatorio ? ' aria-required="true"' : '') +
    (mudar ? ligarA('mudar', mudar) : '');
  var entrada = tipo === 'area'
    ? '<textarea' + comum + '>' + esc(valor) + '</textarea>'
    : '<input' + comum + ' type="' + tipo + '" autocomplete="off" value="' + esc(valor) + '"' + ligarA('enter', 'objConfirmar') + '>';
  return '<div class="campo-bloco"><label class="rot" for="' + id + '">' + esc(rotulo) + (obrigatorio ? ' <span class="req">*</span>' : '') + '</label>' +
    (ajuda ? '<p class="sub" id="' + id + 'Ajuda">' + esc(ajuda) + '</p>' : '') + entrada + '<p class="erro-txt" id="' + id + 'Erro"></p></div>';
}
/* O valor de um campo da janela, sem os espaços à volta.
   Recebe: id — o id do campo.
   Devolve: o texto ('' sem o campo). */
function objValor(id) {
  var i = el(id);
  return i ? String(i.value == null ? '' : i.value).trim() : '';
}
/* Confirma a janela aberta: o aoConfirmar confere os campos (e marca o que
   falta ao lado de cada um); com tudo certo, o botão espera pelo servidor e
   a janela fecha quando ele acaba. Uma recusa do servidor ({error, campo})
   fica ao lado do campo de que fala, ou no erro geral.
   Devolve: nada. */
function objConfirmar() {
  var f = objForm;
  if (!f || f.ocupado || !f.aoConfirmar) return;
  var errGeral = el('objFErro');
  if (errGeral) errGeral.textContent = '';
  var r = f.aoConfirmar();
  if (!r || typeof r.then !== 'function') return;
  f.ocupado = true;
  objOcupado(true);
  r.then(function () { if (objForm === f) objFecharJanela(); }, function (e) {
    if (objForm !== f) return;
    f.ocupado = false;
    objOcupado(false);
    objErroNoCampo(e);
  });
}
/* Põe a recusa do servidor ao lado do campo de que ela fala (o campo da
   resposta: titulo, nota, inicio, fim, depende, descricao, data_alvo), ou no
   erro geral da janela quando o campo não está nela.
   Recebe: e — o Error (com .campo).
   Devolve: nada. */
function objErroNoCampo(e) {
  var msg = (e && e.message) || 'Não deu para guardar.', id = e && e.campo ? 'objF-' + e.campo : '';
  if (id && el(id) && el(id + 'Erro')) {
    marcarErro(id, msg);
    var c = el(id);
    if (c && c.focus) c.focus();
    return;
  }
  var g = el('objFErro');
  if (g) g.textContent = msg;
}
/* O botão da janela enquanto o servidor responde: parado e a dizer que espera.
   Recebe: sim — true enquanto espera.
   Devolve: nada. */
function objOcupado(sim) {
  var b = el('objFOk');
  if (!b || !objForm) return;
  b.disabled = sim;
  b.textContent = sim ? 'À espera do servidor…' : objForm.botao;
}
/* Limpa as marcas de erro dos campos da janela.
   Recebe: ids — os ids dos campos.
   Devolve: nada. */
function objLimparErros(ids) {
  ids.forEach(function (id) { marcarErro(id, ''); });
}

/* ------------------------------ o menu ------------------------------ */

/* O ⋯ de um objetivo ou de um passo: uma janela de opções com Editar e
   Remover (remover é brando: o aviso traz o Anular).
   Recebe: tipo — 'objetivo' ou 'passo'; id.
   Devolve: nada. */
function objMenu(tipo, id) {
  var item = tipo === 'objetivo' ? (objAtual && objAtual.id === id ? objAtual : null) : objPasso(id);
  if (!item) return;
  objJanela(item.titulo, '<div class="obj-menu" data-menu="acoes">' +
    '<button type="button" class="btn lista"' + comAcao('objEditar', [tipo, id]) + '>' + ic('objEditar') + 'Editar</button>' +
    '<button type="button" class="btn lista texto-perigo"' + comAcao('objRemover', [tipo, id]) + '>' + ic('objRemover') + 'Remover</button></div>', null);
}
/* O Editar do ⋯: o formulário do objetivo ou do passo, com os valores dele.
   Recebe: tipo — 'objetivo' ou 'passo'; id.
   Devolve: nada. */
function objEditar(tipo, id) {
  if (tipo === 'objetivo') { if (objAtual && objAtual.id === id) objFormObjetivo(objAtual); return; }
  var p = objPasso(id);
  if (p) objFormPasso(p.pai_id || '', p);
}

/* ------------------------- o formulário do objetivo ------------------------- */

/* Adiciona ou edita um objetivo: o Título (obrigatório), «O que queres
   atingir» e a «Data para o atingir» (opcionais). As etiquetas não estão
   aqui: adicionam-se no objetivo aberto (objEtqVistaHtml), onde o objetivo
   novo abre logo. Ao adicionar, abre-se o objetivo novo; ao editar, só vão
   ao servidor os campos que mudaram.
   Recebe: o — o Objetivo a editar, ou null para um novo.
   Devolve: nada — abre a janela. */
function objFormObjetivo(o) {
  var corpo = objCampoHtml('objF-titulo', 'Título', true, 'text', o ? o.titulo : '', 'Ex: Lançar a app no iOS', OBJ_MAX_TITULO) +
    objCampoHtml('objF-descricao', 'O que queres atingir', false, 'area', o ? o.descricao : '', 'Opcional', OBJ_MAX_DESCRICAO) +
    objCampoHtml('objF-data_alvo', 'Data para o atingir', false, 'date', o ? o.data_alvo || '' : '', '', 0,
      'Com data, cada passo do roadmap leva o início e o fim.');
  objJanela(o ? 'Editar o objetivo' : 'Novo objetivo', corpo, function () {
    var titulo = objValor('objF-titulo'), descricao = objValor('objF-descricao'), alvo = objValor('objF-data_alvo'), bom = true;
    objLimparErros(['objF-titulo', 'objF-descricao', 'objF-data_alvo']);
    if (!titulo) { marcarErro('objF-titulo', 'Escreve o título.'); bom = false; }
    else if (titulo.length > OBJ_MAX_TITULO) { marcarErro('objF-titulo', 'O título tem até ' + OBJ_MAX_TITULO + ' caracteres.'); bom = false; }
    if (descricao.length > OBJ_MAX_DESCRICAO) { marcarErro('objF-descricao', 'Até ' + OBJ_MAX_DESCRICAO + ' caracteres.'); bom = false; }
    if (alvo && !objDiaValido(alvo)) { marcarErro('objF-data_alvo', 'Essa data não é um dia que exista.'); bom = false; }
    else if (alvo && alvo < objHoje() && (!o || alvo !== o.data_alvo)) {
      marcarErro('objF-data_alvo', 'Essa data já passou: escolhe hoje ou um dia depois.'); bom = false;
    }
    if (!bom) return false;
    if (!o) {
      return objApi('POST', '', { titulo: titulo, descricao: descricao, data_alvo: alvo || null }).then(function (j) {
        avisar('Objetivo adicionado.');
        objAtual = j.objetivo;
        objOnde = { id: '', passo: '' };
        objAbrirPasso('');
      });
    }
    var corpoP = {};
    if (titulo !== o.titulo) corpoP.titulo = titulo;
    if (descricao !== (o.descricao || '')) corpoP.descricao = descricao;
    if ((alvo || null) !== (o.data_alvo || null)) corpoP.data_alvo = alvo || null;
    if (!Object.keys(corpoP).length) return Promise.resolve();
    return objApi('PATCH', objCaminho(o.id), corpoP).then(function (j) { objAtualizar(j.objetivo); avisar('Objetivo guardado.'); });
  }, { botao: o ? 'Guardar' : 'Adicionar' });
}

/* ------------------------- as etiquetas no objetivo aberto ------------------------- */

/* As etiquetas no objetivo aberto: os selos (o selo filtra a lista; o × ao
   lado, um botão à parte com o seu alvo de 44px, remove-a) e o «Adicionar
   etiqueta», que abre ali o campo com as já usadas por sugestão.
   Recebe: o — o Objetivo.
   Devolve: o HTML do bloco. */
function objEtqVistaHtml(o) {
  return '<div class="obj-etq-vista" id="objEtqVista">' + objEtqVistaDentroHtml(o) + '</div>';
}
/* O de dentro do bloco das etiquetas: os selos e, aberto, o campo.
   Recebe: o — o Objetivo.
   Devolve: o HTML. */
function objEtqVistaDentroHtml(o) {
  return '<div class="obj-etqs obj-etqs-vista" id="objEtqSelos">' + objEtqSelosHtml(o) + '</div>' + (objEtqAberto === o.id ? objEtqEditorHtml() : '');
}
/* Os selos das etiquetas do objetivo aberto, cada um com o × de remover, e o
   «Adicionar etiqueta» no fim (só com o campo fechado).
   Recebe: o — o Objetivo.
   Devolve: o HTML. */
function objEtqSelosHtml(o) {
  return (o.etiquetas || []).map(function (t) {
    return '<span class="obj-etq-par"><button type="button" class="obj-etq" aria-label="' + esc('Ver os objetivos com a etiqueta ' + t) + '"' +
      comAcao('objEtqFiltro', [t]) + '><span class="obj-etq-s">' + ic('objEtiqueta', 'i-sm') + esc(t) + '</span></button>' +
      '<button type="button" class="obj-etq-x" aria-label="' + esc('Remover a etiqueta ' + t + ' deste objetivo') + '"' + comAcao('objEtqTirar', [t]) + '>' +
      '<span class="obj-etq-x-s">' + ic('fechar', 'i-sm') + '</span></button></span>';
  }).join('') + (objEtqAberto === o.id ? '' : '<button type="button" class="obj-etq-mais" id="objEtqMais"' + comAcao('objEtqAbrir') + '>' +
    '<span class="obj-etq-mais-s">' + ic('mais', 'i-sm') + 'Adicionar etiqueta</span></button>');
}
/* O campo de uma etiqueta nova no objetivo aberto: o texto com o Adicionar
   (ou o Enter), o erro ao lado, as já usadas por sugestão e o Fechar.
   Devolve: o HTML. */
function objEtqEditorHtml() {
  return '<div class="obj-etq-editor" id="objEtqEditor"><label class="rot" for="objV-etiqueta">Nova etiqueta</label>' +
    '<div class="obj-etq-nova"><input id="objV-etiqueta" class="campo" type="text" autocomplete="off" maxlength="' + OBJ_MAX_ETIQUETA + '"' +
    ' placeholder="Ex: divulgação" aria-describedby="objV-etiquetaErro objV-etiquetaAjuda"' + ligarA('enter', 'objEtqAdicionar') + '>' +
    '<button type="button" class="btn"' + comAcao('objEtqAdicionar') + '>' + ic('mais') + 'Adicionar</button></div>' +
    '<p class="erro-txt" id="objV-etiquetaErro"></p>' +
    '<p class="sub" id="objV-etiquetaAjuda">Cada etiqueta fica guardada logo. Na lista, filtras por ela.</p>' +
    '<div class="obj-etq-sugestoes" id="objV-sugestoes">' + objEtqSugestoesHtml() + '</div>' +
    '<div class="obj-etq-pe"><button type="button" class="btn" id="objEtqFechar"' + comAcao('objEtqFechar') + '>Fechar</button></div></div>';
}
/* As já usadas que o objetivo aberto ainda não tem, para adicionar com um toque.
   Devolve: o HTML ('' sem nenhuma). */
function objEtqSugestoesHtml() {
  var tem = (objAtual && objAtual.etiquetas) || [];
  var sug = objEtiquetasUsadas().filter(function (t) { return tem.indexOf(t) < 0; });
  if (!sug.length) return '';
  return '<p class="sub" id="objV-sugTit">Já usadas</p><div class="chips" role="group" aria-labelledby="objV-sugTit">' + sug.map(function (t) {
    return '<button type="button" class="chip obj-etq-sug" aria-label="' + esc('Adicionar a etiqueta ' + t) + '"' + comAcao('objEtqEscolher', [t]) + '>' +
      ic('mais', 'i-sm') + '<span class="obj-chip-txt">' + esc(t) + '</span></button>';
  }).join('') + '</div>';
}
/* As etiquetas já usadas, para sugerir: as dos objetivos que a pessoa vê
   (as suas; ao master, as de todos), da lista lida e do objetivo aberto.
   Devolve: a lista, por ordem e sem repetidas. */
function objEtiquetasUsadas() {
  var vistas = {}, fora = [];
  var juntar = function (l) {
    (l || []).forEach(function (t) { if (typeof t === 'string' && t && !vistas[t]) { vistas[t] = 1; fora.push(t); } });
  };
  if (objLista) { juntar(objLista.etiquetas); (objLista.objetivos || []).forEach(function (x) { juntar(x.etiquetas); }); }
  if (objAtual) juntar(objAtual.etiquetas);
  return fora.sort();
}
/* Repinta só as etiquetas do objetivo aberto (os selos e as sugestões), sem
   tocar no campo onde se escreve: o teclado do telemóvel não fecha entre uma
   etiqueta e a seguinte.
   Devolve: nada. */
function objEtqPintarVista() {
  var o = objAtual;
  if (!o || objOnde.id !== o.id || objOnde.passo) return;
  var s = el('objEtqSelos'), g = el('objV-sugestoes');
  if (s) s.innerHTML = objEtqSelosHtml(o);
  if (g) g.innerHTML = objEtqSugestoesHtml();
}
/* Abre o campo das etiquetas no objetivo aberto, com o foco nele. Aberto
   direto num objetivo, sem ter passado pela lista, as sugestões vêm da
   mesma leitura da lista.
   Devolve: nada. */
function objEtqAbrir() {
  var o = objAtual, b = el('objEtqVista');
  if (!o || !b) return;
  objEtqAberto = o.id;
  b.innerHTML = objEtqVistaDentroHtml(o);
  var i = el('objV-etiqueta');
  if (i && i.focus) i.focus();
  if (!objLista) {
    objApi('GET', '').then(function (j) {
      if (!objLista) objLista = j || {};
      objEtqPintarVista();
    }).catch(function () { /* sem sugestões, escreve-se à mão */ });
  }
}
/* Fecha o campo das etiquetas, com o foco no «Adicionar etiqueta».
   Devolve: nada. */
function objEtqFechar() {
  var o = objAtual, b = el('objEtqVista');
  objEtqAberto = '';
  if (!o || !b) return;
  b.innerHTML = objEtqVistaDentroHtml(o);
  var m = el('objEtqMais');
  if (m && m.focus) m.focus();
}
/* Grava as etiquetas do objetivo aberto pelo editar que já existe (PATCH com
   a lista inteira): mudam logo no ecrã e vão ao servidor uma gravação de cada
   vez, cada uma com a lista de quando sai. Uma resposta com outra gravação
   ainda por sair não desfaz o que o ecrã já mostra. Uma recusa diz-se (ao
   lado do campo, se estiver aberto) e o objetivo volta ao do servidor.
   Recebe: oid — o id do objetivo; lista — as etiquetas novas.
   Devolve: a promessa (true quando gravou, false quando não). */
function objEtqGravar(oid, lista) {
  var o = objAtual;
  if (!o || o.id !== oid) return Promise.resolve(false);
  o.etiquetas = lista.slice();
  objEtqPendentes++;
  objEtqPintarVista();
  var p = objEtqFila.then(function () {
    var agora = objAtual && objAtual.id === oid ? objAtual.etiquetas.slice() : lista.slice();
    return objApi('PATCH', objCaminho(oid), { etiquetas: agora });
  }).then(function (j) {
    objEtqPendentes--;
    if (j && j.objetivo) {
      if (objEtqPendentes > 0 && objAtual && objAtual.id === oid) j.objetivo.etiquetas = objAtual.etiquetas.slice();
      objAtualizar(j.objetivo, true);
    }
    return true;
  }, function (e) {
    objEtqPendentes--;
    var msg = (e && e.message) || 'Não deu para guardar as etiquetas.';
    if (el('objV-etiquetaErro') && objEtqAberto === oid) marcarErro('objV-etiqueta', msg); else avisar(msg, 'erro');
    objApi('GET', objCaminho(oid)).then(function (j) { if (!objEtqPendentes) objAtualizar(j.objetivo, true); }).catch(function () { /* fica o que o ecrã mostra */ });
    return false;
  });
  objEtqFila = p.then(function () {}, function () {});
  return p;
}
/* Junta uma etiqueta ao objetivo aberto, pelas regras da lib (o erro fica ao
   lado do campo); uma que já lá está não muda nada.
   Recebe: t — a etiqueta já normalizada.
   Devolve: a frase do erro, ou '' quando entrou (ou já lá estava). */
function objEtqJuntar(t) {
  var o = objAtual;
  if (!o) return '';
  var tem = o.etiquetas || [], erro = objEtiquetaErro(t, tem);
  marcarErro('objV-etiqueta', erro);
  if (erro) return erro;
  if (tem.indexOf(t) < 0) objEtqGravar(o.id, tem.concat([t]).sort());
  return '';
}
/* O Adicionar (e o Enter) do campo das etiquetas: a etiqueta escrita entra
   no objetivo e o campo fica vazio, com o foco, pronto para a seguinte.
   Devolve: true quando entrou, false com o erro ao lado do campo. */
function objEtqAdicionar() {
  var i = el('objV-etiqueta');
  if (!i) return false;
  var erro = objEtqJuntar(objEtiquetaNormal(i.value));
  if (!erro) i.value = '';
  if (i.focus) i.focus();
  return !erro;
}
/* Remove uma etiqueta do objetivo aberto (o × do selo); o aviso traz o Anular.
   O foco vai para o campo, se estiver aberto, ou para o «Adicionar etiqueta».
   Recebe: t — a etiqueta.
   Devolve: a promessa da gravação. */
function objEtqTirar(t) {
  var o = objAtual;
  if (!o || (o.etiquetas || []).indexOf(t) < 0) return Promise.resolve(false);
  var oid = o.id, p = objEtqGravar(oid, o.etiquetas.filter(function (x) { return x !== t; }));
  var f = el(objEtqAberto === oid ? 'objV-etiqueta' : 'objEtqMais');
  if (f && f.focus) f.focus();
  return p.then(function (ok) {
    if (ok) objAvisarComAnular('Etiqueta «' + t + '» removida.', 'objEtqRepor', [oid, t]);
    return ok;
  });
}
/* O Anular de uma etiqueta removida: volta ao objetivo, se ainda for o aberto.
   Recebe: oid — o id do objetivo; t — a etiqueta.
   Devolve: a promessa da gravação. */
function objEtqRepor(oid, t) {
  var a = el('aviso');
  if (a) a.className = 'eq-toast';
  var o = objAtual;
  if (!o || o.id !== oid || (o.etiquetas || []).indexOf(t) > -1) return Promise.resolve(false);
  return objEtqGravar(oid, o.etiquetas.concat([t]).sort());
}

/* -------------------------- o formulário do passo -------------------------- */

/* Adiciona ou edita um passo (ou um subpasso): o Título (obrigatório), a
   Nota, o Início e o Fim, e «Depende de» em chips com os irmãos. Com
   data-alvo no objetivo, as datas são obrigatórias e um passo novo abre com
   elas preenchidas (objDatasSugeridas), que acompanham as dependências
   escolhidas enquanto não se mexer nelas.
   Recebe: paiId — o pai do nível ('' para os do objetivo); passo — o passo a
   editar, ou null para um novo.
   Devolve: nada — abre a janela. */
function objFormPasso(paiId, passo) {
  var o = objAtual;
  if (!o) return;
  var pai = paiId ? objPasso(paiId) : null, exigir = !!o.data_alvo;
  var irmaos = objIrmaos(paiId).filter(function (x) { return !passo || x.id !== passo.id; });
  var deps = passo ? objDependeDe(passo.id) : [];
  var datas = { inicio: passo ? passo.inicio || '' : '', fim: passo ? passo.fim || '' : '' };
  if (exigir && (!datas.inicio || !datas.fim)) datas = objDatasDoForm(deps, pai);
  var dados = { paiId: paiId || '', passo: passo, irmaos: irmaos.map(function (x) { return x.id; }), exigir: exigir, mexidas: !!passo, pai: pai };
  var chips = irmaos.length ? '<fieldset class="campo-bloco obj-depende" id="objF-depende" aria-describedby="objF-dependeAjuda objF-dependeErro">' +
    '<legend class="rot">Depende de</legend><p class="sub" id="objF-dependeAjuda">Escolhe os passos que têm de acabar antes de este começar.</p><div class="chips">' +
    irmaos.map(function (x) {
      return '<label class="chip obj-chip"><input type="checkbox" class="so-leitor" id="objF-dep-' + esc(x.id) + '" value="' + esc(x.id) + '"' +
        (deps.indexOf(x.id) > -1 ? ' checked' : '') + ligarA('mudar', 'objDepende') + '>' + ic('objFeito', 'i-sm obj-chip-v') +
        '<span class="obj-chip-txt">' + esc(x.titulo) + '</span></label>';
    }).join('') + '</div><p class="erro-txt" id="objF-dependeErro"></p></fieldset>' : '';
  var limite = pai && pai.fim ? pai.fim : o.data_alvo;
  var ajudaDatas = exigir ? 'Este objetivo tem data para o atingir' + (limite ? ': o passo cabe até ' + objDiaPt(limite) + '.' : '.') : '';
  var corpo = objCampoHtml('objF-titulo', 'Título', true, 'text', passo ? passo.titulo : '', 'Ex: Desenhar os ecrãs', OBJ_MAX_TITULO) +
    objCampoHtml('objF-nota', 'Nota', false, 'area', passo ? passo.nota : '', 'Opcional', OBJ_MAX_NOTA) +
    (ajudaDatas ? '<p class="sub obj-datas-ajuda">' + esc(ajudaDatas) + '</p>' : '') +
    '<div class="obj-datas">' + objCampoHtml('objF-inicio', 'Início', exigir, 'date', datas.inicio, '', 0, '', 'objDataMexida') +
    objCampoHtml('objF-fim', 'Fim', exigir, 'date', datas.fim, '', 0, '', 'objDataMexida') + '</div>' + chips;
  var titulo = passo ? (paiId ? 'Editar o subpasso' : 'Editar o passo') : (paiId ? 'Adicionar um subpasso' : 'Adicionar um passo');
  objJanela(titulo, corpo, function () { return objGuardarPasso(dados); }, {
    botao: passo ? 'Guardar' : 'Adicionar', dados: dados,
    texto: pai && !passo ? 'Em «' + esc(pai.titulo) + '».' : '',
  });
}
/* As datas sugeridas para o formulário de um passo, com as dependências
   escolhidas e o pai dele.
   Recebe: deps — os ids das dependências; pai — o passo pai (ou null).
   Devolve: {inicio, fim}. */
function objDatasDoForm(deps, pai) {
  var o = objAtual || {};
  var fins = (deps || []).map(objPasso).filter(Boolean).map(function (d) { return d.fim || ''; });
  return objDatasSugeridas(fins, { hoje: o.hoje || objHoje(), inicioPai: pai ? pai.inicio : '', fimPai: pai ? pai.fim : '', dataAlvo: o.data_alvo || '' });
}
/* As dependências escolhidas nos chips do formulário aberto.
   Recebe: dados — os do formulário (com os ids dos irmãos).
   Devolve: a lista dos ids escolhidos. */
function objDepsEscolhidas(dados) {
  return (dados.irmaos || []).filter(function (id) { var c = el('objF-dep-' + id); return !!(c && c.checked); });
}
/* Mudou uma dependência: com datas obrigatórias e ainda sem mexer nelas, o
   início e o fim acompanham a escolha; e o erro do «Depende de» sai.
   Devolve: nada. */
function objDependeMudou() {
  var f = objForm, dd = f && f.dados;
  if (!dd) return;
  marcarErro('objF-depende', '');
  if (!dd.exigir || dd.mexidas) return;
  var s = objDatasDoForm(objDepsEscolhidas(dd), dd.pai), i = el('objF-inicio'), fi = el('objF-fim');
  if (i) i.value = s.inicio;
  if (fi) fi.value = s.fim;
  objLimparErros(['objF-inicio', 'objF-fim']);
}
/* Confere e grava o formulário de um passo: o título, o par de datas (as
   duas ou nenhuma, obrigatórias com data-alvo, o fim nunca antes do início)
   e as dependências. Ao editar, só vai o que mudou.
   Recebe: dados — os do formulário ({paiId, passo, irmaos, exigir}).
   Devolve: false (com os erros ao lado dos campos) ou a promessa do servidor. */
function objGuardarPasso(dados) {
  var titulo = objValor('objF-titulo'), nota = objValor('objF-nota'), inicio = objValor('objF-inicio'), fim = objValor('objF-fim'), bom = true;
  objLimparErros(['objF-titulo', 'objF-nota', 'objF-inicio', 'objF-fim', 'objF-depende']);
  if (!titulo) { marcarErro('objF-titulo', 'Escreve o título.'); bom = false; }
  else if (titulo.length > OBJ_MAX_TITULO) { marcarErro('objF-titulo', 'O título tem até ' + OBJ_MAX_TITULO + ' caracteres.'); bom = false; }
  if (nota.length > OBJ_MAX_NOTA) { marcarErro('objF-nota', 'A nota tem até ' + OBJ_MAX_NOTA + ' caracteres.'); bom = false; }
  if (inicio && !objDiaValido(inicio)) { marcarErro('objF-inicio', 'Essa data não é um dia que exista.'); bom = false; }
  if (fim && !objDiaValido(fim)) { marcarErro('objF-fim', 'Essa data não é um dia que exista.'); bom = false; }
  if (bom) {
    if (!inicio && !fim) {
      if (dados.exigir) { marcarErro('objF-inicio', 'Este objetivo tem data-alvo: o passo precisa do início e do fim.'); bom = false; }
    } else if (!inicio) { marcarErro('objF-inicio', 'Falta o início.'); bom = false; }
    else if (!fim) { marcarErro('objF-fim', 'Falta o fim.'); bom = false; }
    else if (fim < inicio) { marcarErro('objF-fim', 'O fim não pode vir antes do início.'); bom = false; }
  }
  if (!bom) return false;
  var depende = objDepsEscolhidas(dados), p = dados.passo;
  if (!p) {
    return objApi('POST', objCaminho(objAtual.id, '/passos'), {
      pai_id: dados.paiId || null, titulo: titulo, nota: nota, inicio: inicio || null, fim: fim || null, depende: depende,
    }).then(function (j) { objAtualizar(j.objetivo); avisar(dados.paiId ? 'Subpasso adicionado.' : 'Passo adicionado.'); });
  }
  var corpo = {}, antes = objDependeDe(p.id).slice().sort().join(',');
  if (titulo !== p.titulo) corpo.titulo = titulo;
  if (nota !== (p.nota || '')) corpo.nota = nota;
  if ((inicio || null) !== (p.inicio || null)) corpo.inicio = inicio || null;
  if ((fim || null) !== (p.fim || null)) corpo.fim = fim || null;
  if (depende.slice().sort().join(',') !== antes) corpo.depende = depende;
  if (!Object.keys(corpo).length) return Promise.resolve();
  return objApi('PATCH', objCaminhoPasso(p.id), corpo).then(function (j) { objAtualizar(j.objetivo); avisar('Passo guardado.'); });
}

/* ------------------------------ o que se faz ------------------------------ */

/* Troca o objetivo em memória pela versão que o servidor devolveu, e
   repinta se ainda se está nele. Os passos com um feito ainda à espera do
   servidor ficam como o toque os deixou. Depois de gravar as etiquetas, só
   as etiquetas se repintam (o campo onde se escreve fica).
   Recebe: novo — o Objetivo; soEtiquetas (opcional) — true depois de gravar as etiquetas.
   Devolve: nada. */
function objAtualizar(novo, soEtiquetas) {
  if (!novo) return;
  if (objAtual && objAtual.id !== novo.id) return;
  (novo.passos || []).forEach(function (p) {
    if (!Object.prototype.hasOwnProperty.call(objEmVoo, p.id)) return;
    if (objEmVoo[p.id] && !p.feito_at) p.feito_at = Date.now();
    if (!objEmVoo[p.id]) p.feito_at = null;
  });
  objAtual = novo;
  if (objOnde.id !== novo.id) return;
  if (soEtiquetas) objEtqPintarVista(); else objPintar();
}
/* Marca ou desmarca um passo como feito: muda logo no ecrã e volta atrás
   (com o aviso do porquê) se o servidor recusar.
   Recebe: pid — o id do passo; sim — true para marcar, false para desmarcar.
   Devolve: a promessa do pedido (ou nada, se não saiu). */
function objMarcarFeito(pid, sim) {
  var p = objPasso(pid), o = objAtual;
  if (!p || !o || Object.prototype.hasOwnProperty.call(objEmVoo, pid)) return;
  var antes = p.feito_at || null;
  p.feito_at = sim ? (antes || Date.now()) : null;
  objEmVoo[pid] = !!sim;
  objPintar();
  return objApi('PATCH', objCaminhoPasso(pid, '', o.id), { feito: !!sim }).then(function (j) {
    delete objEmVoo[pid];
    objAtualizar(j.objetivo);
  }, function (e) {
    delete objEmVoo[pid];
    var aqui = objPasso(pid);
    if (aqui && objAtual === o) { aqui.feito_at = antes; objPintar(); }
    avisar((e && e.message) || 'Não deu para marcar o passo.', 'erro');
  });
}
/* O aviso de baixo com o Anular, como o do kanban (kbAvisarComAnular), que
   na produção não existe: o avisar do guião só tem o fechar.
   Recebe: texto — o que se diz; acao — a ação do Anular; args — os valores dela.
   Devolve: nada. */
function objAvisarComAnular(texto, acao, args) {
  var a = el('aviso');
  if (!a) { avisar(texto); return; }
  var n = typeof avisoN === 'number' ? ++avisoN : 0;
  a.className = 'eq-toast on';
  a.innerHTML = '<span class="eq-toast-txt">' + esc(texto) + '</span><button type="button" class="obj-anular"' + comAcao(acao, args) + '>Anular</button>' +
    '<button type="button" class="eq-toast-x" aria-label="Fechar o aviso"' + comAcao('fecharAviso') + '>' + ic('fechar', 'i-sm') + '</button>';
  setTimeout(function () { if (typeof avisoN !== 'number' || n === avisoN) a.className = 'eq-toast'; }, 10000);
}
/* Remove um objetivo ou um passo (brando): sai logo do ecrã e o aviso traz o
   Anular. Um passo leva os subpassos; se o passo aberto era ele (ou estava
   debaixo dele), sobe-se ao pai.
   Recebe: tipo — 'objetivo' ou 'passo'; id.
   Devolve: a promessa do pedido. */
function objRemover(tipo, id) {
  objFecharJanela();
  if (tipo === 'objetivo') {
    return objApi('DELETE', objCaminho(id)).then(function () {
      if (objAtual && objAtual.id === id) objAtual = null;
      objIr('');
      objAvisarComAnular('Objetivo removido.', 'objRepor', ['objetivo', id]);
    }).catch(function (e) { avisar((e && e.message) || 'Não deu para remover o objetivo.', 'erro'); });
  }
  var p = objPasso(id), o = objAtual;
  if (!p || !o) return Promise.resolve();
  var subir = objOnde.passo && objDescendeDe(objOnde.passo, id), destino = p.pai_id || '';
  return objApi('DELETE', objCaminhoPasso(id, '', o.id)).then(function (j) {
    if (subir && objOnde.id === o.id) { objOnde.passo = destino; marcarEndereco('objetivos', destino ? o.id + '/' + destino : o.id); }
    objAtualizar(j.objetivo);
    var n = (j && j.removidos) || 1;
    objAvisarComAnular(n > 1 ? 'Passo removido, com ' + objContado(n - 1, 'subpasso', 'subpassos') + '.' : 'Passo removido.', 'objRepor', ['passo', id, o.id]);
  }).catch(function (e) { avisar((e && e.message) || 'Não deu para remover o passo.', 'erro'); });
}
/* O Anular de uma remoção: repõe o objetivo, ou o passo com os subpassos
   que saíram com ele.
   Recebe: tipo — 'objetivo' ou 'passo'; id; oid — o objetivo do passo.
   Devolve: a promessa do pedido. */
function objRepor(tipo, id, oid) {
  var a = el('aviso');
  if (a) a.className = 'eq-toast';
  if (tipo === 'objetivo') {
    return objApi('POST', objCaminho(id, '/repor'), {}).then(function () {
      avisar('Objetivo reposto.');
      if (!objOnde.id) objVerLista();
    }).catch(function (e) { avisar((e && e.message) || 'Não deu para repor o objetivo.', 'erro'); });
  }
  return objApi('POST', objCaminhoPasso(id, '/repor', oid), {}).then(function (j) {
    objAtualizar(j.objetivo);
    avisar('Passo reposto.');
  }).catch(function (e) { avisar((e && e.message) || 'Não deu para repor o passo.', 'erro'); });
}
/* Pede ao Claude o roadmap do objetivo aberto (só sem passos): a janela com
   «O que o Claude deve saber», opcional.
   Devolve: nada — abre a janela. */
function objPedirRoadmap() {
  var o = objAtual;
  if (!o) return;
  objJanela('Pedir o roadmap ao Claude',
    objCampoHtml('objF-nota', 'O que o Claude deve saber', false, 'area', '', 'Opcional', OBJ_MAX_PEDIDO), function () {
      var nota = objValor('objF-nota');
      if (nota.length > OBJ_MAX_PEDIDO) { marcarErro('objF-nota', 'Até ' + OBJ_MAX_PEDIDO + ' caracteres.'); return false; }
      return objApi('POST', objCaminho(o.id, '/pedido'), { nota: nota }).then(function (j) { objAtualizar(j.objetivo); avisar('Pedido enviado ao Claude.'); });
    }, {
      botao: 'Pedir',
      texto: 'O Claude escreve os passos, abrangentes' + (o.data_alvo ? ' e com datas até ' + objDiaPt(o.data_alvo) : '') +
        '. Depois podes editar, adicionar e remover passos.',
    });
}
/* Pede ao Claude os subpassos de um passo (sem subpassos e abaixo do último nível).
   Recebe: pid — o id do passo.
   Devolve: nada — abre a janela. */
function objPedirDetalhe(pid) {
  var o = objAtual, p = objPasso(pid);
  if (!o || !p) return;
  objJanela('Pedir o detalhe ao Claude',
    objCampoHtml('objF-nota', 'O que o Claude deve saber', false, 'area', '', 'Opcional', OBJ_MAX_PEDIDO), function () {
      var nota = objValor('objF-nota');
      if (nota.length > OBJ_MAX_PEDIDO) { marcarErro('objF-nota', 'Até ' + OBJ_MAX_PEDIDO + ' caracteres.'); return false; }
      return objApi('POST', objCaminhoPasso(pid, '/pedido', o.id), { nota: nota }).then(function (j) { objAtualizar(j.objetivo); avisar('Pedido enviado ao Claude.'); });
    }, { botao: 'Pedir', texto: 'O Claude divide «' + esc(p.titulo) + '» em subpassos' + (p.inicio ? ', dentro das datas dele' : '') + '.' });
}
/* Cancela o pedido ao Claude: o do roadmap (pid '') ou o do detalhe de um passo.
   Recebe: pid — o id do passo, ou ''.
   Devolve: a promessa do pedido. */
function objCancelarPedido(pid) {
  var o = objAtual;
  if (!o) return Promise.resolve();
  return objApi('DELETE', pid ? objCaminhoPasso(pid, '/pedido', o.id) : objCaminho(o.id, '/pedido')).then(function (j) {
    objAtualizar(j.objetivo);
    avisar('Pedido cancelado.');
  }).catch(function (e) { avisar((e && e.message) || 'Não deu para cancelar o pedido.', 'erro'); });
}
/* Troca entre Grafo e Lista (a escolha fica no aparelho e vale em todos os níveis).
   Recebe: v — 'grafo' ou 'lista'.
   Devolve: nada. */
function objMudarVista(v) {
  objVista = v === 'lista' ? 'lista' : 'grafo';
  try { localStorage.setItem(OBJ_LS_VISTA, objVista); } catch (e) { /* sem o aparelho, vale até recarregar */ }
  objPintar();
}

/* ------------------------------ as ações ------------------------------ */

ACOES.objTentar = function (d) { verObjetivos(d.arg || ''); };
ACOES.objIr = function (d) { objIr(d.arg || ''); };
ACOES.objAbrirPasso = function (d) { objAbrirPasso(d.arg || ''); };
ACOES.objNovo = function () { objFormObjetivo(null); };
ACOES.objMenu = function (d) { objMenu(d.arg, d.arg2); };
ACOES.objEditar = function (d) { objEditar(d.arg, d.arg2); };
ACOES.objRemover = function (d) { objRemover(d.arg, d.arg2); };
ACOES.objRepor = function (d) { objRepor(d.arg, d.arg2, d.arg3); };
ACOES.objFeito = function (d) { objMarcarFeito(d.arg, d.arg2 === '1'); };
ACOES.objVista = function (d) { objMudarVista(d.arg); };
ACOES.objNovoPasso = function (d) { objFormPasso(d.arg || '', null); };
ACOES.objPedirRoadmap = function () { objPedirRoadmap(); };
ACOES.objPedirDetalhe = function (d) { objPedirDetalhe(d.arg); };
ACOES.objCancelarPedido = function (d) { objCancelarPedido(d.arg || ''); };
ACOES.objConfirmar = function () { objConfirmar(); };
ACOES.objDepende = function () { objDependeMudou(); };
ACOES.objDataMexida = function () { if (objForm && objForm.dados) objForm.dados.mexidas = true; };
ACOES.objEtqFiltro = function (d) { objFiltrar(d.arg || ''); };
ACOES.objEtqFiltroTirar = function (d) { objFiltrar(d.arg || '', true); };
ACOES.objOrdenar = function (d) { objMudarOrdem(d.arg || ''); };
ACOES.objFiltrosAlternar = function () { objFiltrosAlternar(); };
ACOES.objFiltrosFechar = function () { objFiltrosFechar(true); };
ACOES.objFiltrosLimpar = function () { objFiltrosLimpar(); };
ACOES.objPesquisar = function (d, alvo) {
  objPesquisar(alvo ? alvo.value : '');
  if (alvo && alvo.blur && !objRatoFino()) alvo.blur();
};
ACOES.objEtqAbrir = function () { objEtqAbrir(); };
ACOES.objEtqFechar = function () { objEtqFechar(); };
ACOES.objEtqAdicionar = function () { objEtqAdicionar(); };
ACOES.objEtqEscolher = function (d) { objEtqJuntar(d.arg || ''); var i = el('objV-etiqueta'); if (i && i.focus) i.focus(); };
ACOES.objEtqTirar = function (d) { objEtqTirar(d.arg || ''); };
ACOES.objEtqRepor = function (d) { objEtqRepor(d.arg || '', d.arg2 || ''); };

// a pesquisa da lista enquanto se escreve (só o campo #objQ), com a espera da app (vistas.js:lfSearch, 280 ms)
document.addEventListener('input', function (e) {
  var t = e.target;
  if (!t || t.id !== 'objQ') return;
  clearTimeout(objQTempo);
  objQTempo = setTimeout(function () { objPesquisar(t.value); }, 280);
});
// o Esc fecha o painel dos filtros e devolve o foco ao funil
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape' || !objFpAberto) return;
  if (e.preventDefault) e.preventDefault();
  objFiltrosFechar(true);
});
// um toque fora do painel dos filtros (e do funil, e da janela) fecha-o; na captura, antes da ação do que se tocou
document.addEventListener('click', function (e) {
  if (!objFpAberto) return;
  var t = e.target;
  if (t && t.closest && t.closest('#objFPainel,#objFunil,#dialogo')) return;
  objFiltrosFechar(false);
}, true);
`;

// os estilos dos ecrãs
export const CSS_OBJ_ECRAS = `/* ---- os objetivos: a lista, o objetivo, o passo aberto e os formulários ---- */
.obj-cartao{overflow:hidden}
.obj-grupo-tit{border-top:0;display:flex;align-items:baseline;gap:8px}
.obj-grupo-vazio{padding:0 18px 16px}
.obj-cartao>.obj-linha-c:first-child{border-top:0}
.obj-linha-c{border-top:1px solid var(--line)}
.obj-linha-c>.obj-linha{border-top:0}
.obj-linha{align-items:flex-start;min-height:72px}
.obj-linha .seta{align-self:center}
.obj-linha-tit{font-size:15px}
/* o progresso: a barra (um <progress>, os valores são atributos) e a contagem */
.obj-prog{display:flex;align-items:center;gap:10px;margin-top:6px;min-width:0}
.obj-barra{-webkit-appearance:none;appearance:none;flex:1 1 auto;width:auto;min-width:60px;max-width:240px;height:6px;border:0;border-radius:999px;
  background:var(--line);color:var(--accent);overflow:hidden}
.obj-barra::-webkit-progress-bar{background:var(--line);border-radius:999px}
.obj-barra::-webkit-progress-value{background:var(--accent);border-radius:999px}
.obj-barra::-moz-progress-bar{background:var(--accent);border-radius:999px}
.obj-selos{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.obj-selo .i,.obj-estado .i{width:14px;height:14px}

/* ---- o cimo de um nível: o Voltar sobe um nível ---- */
.obj-voltar{align-self:flex-start;max-width:100%;margin:-6px 0 -6px -10px;color:var(--muted)}
.btn.sm.obj-voltar{min-height:44px}
.obj-voltar-txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.obj-texto{white-space:pre-wrap;font-size:15px;line-height:1.5}
.obj-resumo .obj-prog{margin-top:0}
.obj-acoes{display:flex;flex-wrap:wrap;gap:8px}
.obj-nivel-cab{align-items:center}
.obj-nivel-pe{padding-top:14px;border-top:1px solid var(--line)}

/* ---- Grafo ou Lista: o escolhido no contorno e na letra, não só no fundo ---- */
.obj-seg{display:flex;gap:6px;flex-wrap:wrap}
.obj-seg-b{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--line2);
  background:var(--card);color:var(--muted);font-weight:600;font-size:14px;cursor:pointer;
  transition:background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
.obj-seg-b:active{background:var(--press)}
.obj-seg-b[aria-pressed="true"]{border:2px solid var(--accent);padding:0 13px;background:var(--accent-soft);color:var(--accent-text)}
@media(hover:hover) and (pointer:fine){.obj-seg-b:hover{background:var(--tint);color:var(--ink)}
  .obj-seg-b[aria-pressed="true"]:hover{background:var(--accent-soft);color:var(--accent-text)}}
.obj-grafo{min-width:0;border-top:1px solid var(--line)}

/* ---- os passos em Lista: a caixa do feito e o resto da linha, que abre ---- */
.obj-passos{list-style:none;margin:0;padding:0}
.obj-passo{display:flex;align-items:stretch;min-width:0;border-top:1px solid var(--line)}
.obj-feito{flex:none;width:56px;min-height:60px;display:flex;align-items:center;justify-content:center;padding:0 0 0 6px;border:0;
  background:transparent;color:var(--faint);cursor:pointer;transition:background-color var(--rapido) var(--curva)}
.obj-caixa{width:24px;height:24px;border-radius:7px;border:2px solid var(--line2);display:flex;align-items:center;justify-content:center;
  color:transparent;background:var(--field)}
.obj-caixa .i{width:16px;height:16px;stroke-width:2.6}
.obj-feito[aria-checked="true"] .obj-caixa{border-color:var(--in);background:var(--in-soft);color:var(--in)}
.obj-feito:focus-visible,.obj-passo-abrir:focus-visible{outline-offset:-2px}
.obj-passo-abrir{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:60px;padding:10px 18px 10px 6px;border:0;
  background:transparent;color:inherit;font-size:14px;text-align:left;cursor:pointer;transition:background-color var(--rapido) var(--curva)}
.obj-feito:active,.obj-passo-abrir:active{background:var(--press)}
@media(hover:hover) and (pointer:fine){.obj-feito:hover,.obj-passo-abrir:hover{background:var(--tint)}}
.obj-passo-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.obj-passo-tit{font-size:15px}
.obj-e-feito .obj-passo-tit{color:var(--muted);text-decoration:line-through;text-decoration-color:var(--faint)}
.obj-passo .obj-estado{flex:none}
@media(max-width:520px){.obj-passo .obj-estado{display:none}
  .obj-e-atrasado .obj-passo-meta{color:var(--danger);font-weight:600}}
.obj-e-atrasado .obj-caixa{border-color:var(--danger)}
.obj-e-a-decorrer .obj-caixa{border-color:var(--accent)}

/* ---- a espera do Claude ---- */
.obj-espera{border:1px dashed var(--accent)}
.obj-espera-tit{display:flex;align-items:center;gap:8px;font-weight:650;color:var(--accent-text)}
.obj-pedido-nota{display:flex;flex-direction:column;gap:4px}
.obj-ultimo{padding:0 4px}

/* ---- as janelas: o menu do ⋯ e os formulários ---- */
.obj-menu{display:flex;flex-direction:column;gap:6px}
.obj-menu .btn.lista{min-height:48px}
.obj-datas{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
@media(max-width:360px){.obj-datas{grid-template-columns:minmax(0,1fr)}}
.obj-datas .campo{min-width:0}
.obj-depende{border:0;margin:0;padding:0;min-width:0}
.obj-depende legend{padding:0;margin-bottom:6px}
.obj-chip{min-height:44px;max-width:100%;white-space:normal;text-align:left;line-height:1.3;padding:6px 14px}
.obj-chip-txt{min-width:0;overflow-wrap:anywhere}
.obj-chip .obj-chip-v{display:none;stroke-width:2.4}
.obj-chip:has(input:checked) .obj-chip-v{display:inline-block}
.obj-chip:has(input:checked){border-width:2px;padding:5px 13px;font-weight:600}

/* ---- as etiquetas: os selos que filtram (o alvo de 44px, o selo à vista mais pequeno), o filtro e o campo ---- */
.obj-etqs{display:flex;flex-wrap:wrap;gap:0 6px;min-width:0}
.obj-linha-c>.obj-etqs{padding:0 18px 4px 18px;margin-top:-12px}
@media(max-width:899px){.obj-linha-c>.obj-etqs{padding:0 14px 4px 14px}}
.obj-etq{display:inline-flex;align-items:center;min-height:44px;min-width:44px;max-width:100%;padding:0;border:0;background:transparent;
  color:inherit;font:inherit;cursor:pointer}
.obj-etq-s{display:inline-flex;align-items:center;gap:5px;min-height:26px;max-width:100%;padding:2px 9px;border-radius:6px;
  border:1px solid var(--line2);background:var(--chip);color:var(--muted);font-size:12.5px;font-weight:600;line-height:1.25;overflow-wrap:anywhere;
  transition:background-color var(--rapido) var(--curva)}
.obj-etq-s .i{flex:none}
.obj-etq:active .obj-etq-s{background:var(--press)}
.obj-etq:focus-visible{outline:none}
.obj-etq:focus-visible .obj-etq-s{outline:2px solid var(--accent);outline-offset:2px}
.obj-etq[aria-pressed="true"] .obj-etq-s{border:2px solid var(--accent);padding:1px 8px;background:var(--accent-soft);color:var(--accent-text)}
@media(hover:hover) and (pointer:fine){.obj-etq:hover .obj-etq-s{background:var(--tint);color:var(--ink)}
  .obj-etq[aria-pressed="true"]:hover .obj-etq-s{background:var(--accent-soft);color:var(--accent-text)}}
/* no objetivo aberto: o selo e o × lado a lado, dois botões com o seu alvo de 44px, que à vista são um selo só */
.obj-etq-vista{display:flex;flex-direction:column;gap:10px;min-width:0}
.obj-etqs-vista{gap:0 8px;margin:2px 0 -4px}
.obj-etq-par{display:inline-flex;align-items:stretch;max-width:100%;min-width:0}
.obj-etq-par .obj-etq{min-width:0}
.obj-etq-par .obj-etq-s{border-right:0;border-radius:6px 0 0 6px}
.obj-etq-x{display:inline-flex;align-items:center;justify-content:flex-start;flex:none;min-width:44px;min-height:44px;padding:0;border:0;
  background:transparent;color:var(--muted);cursor:pointer}
.obj-etq-x-s{display:inline-flex;align-items:center;justify-content:center;width:30px;min-height:26px;box-sizing:border-box;border:1px solid var(--line2);
  border-radius:0 6px 6px 0;background:var(--chip);color:var(--muted);transition:background-color var(--rapido) var(--curva)}
.obj-etq-x:active .obj-etq-x-s{background:var(--press);color:var(--danger)}
.obj-etq-x:focus-visible{outline:none}
.obj-etq-x:focus-visible .obj-etq-x-s{outline:2px solid var(--accent);outline-offset:2px}
.obj-etq-mais{display:inline-flex;align-items:center;min-height:44px;padding:0;border:0;background:transparent;color:var(--accent-text);
  font:inherit;cursor:pointer}
.obj-etq-mais-s{display:inline-flex;align-items:center;gap:5px;min-height:26px;padding:2px 10px;border-radius:6px;border:1px dashed var(--accent);
  font-size:12.5px;font-weight:650;line-height:1.25;transition:background-color var(--rapido) var(--curva)}
.obj-etq-mais:active .obj-etq-mais-s{background:var(--press)}
.obj-etq-mais:focus-visible{outline:none}
.obj-etq-mais:focus-visible .obj-etq-mais-s{outline:2px solid var(--accent);outline-offset:2px}
@media(hover:hover) and (pointer:fine){.obj-etq-x:hover .obj-etq-x-s{background:var(--tint);color:var(--danger)}
  .obj-etq-mais:hover .obj-etq-mais-s{background:var(--accent-soft)}}
.obj-etq-editor{display:flex;flex-direction:column;gap:6px;min-width:0;padding-top:12px;border-top:1px solid var(--line)}
.obj-etq-nova{display:flex;gap:8px;align-items:stretch}
.obj-etq-nova .campo{flex:1 1 auto;min-width:0}
.obj-etq-nova .btn{flex:none;min-height:44px}
.obj-etq-sugestoes{display:flex;flex-direction:column;gap:6px}
.obj-etq-sugestoes:empty{display:none}
.obj-etq-editor .chip{min-height:44px;max-width:100%;white-space:normal;text-align:left;line-height:1.3}
.obj-etq-pe{display:flex;justify-content:flex-end}

/* ---- a barra da lista, como a das listas da app: a pesquisa e o funil, com o painel a flutuar por baixo ---- */
.obj-filtros{position:relative;z-index:20;max-width:640px}
/* aberto, o painel passa por cima da barra de baixo (40), como o .fpanel da app (45); fechado, a barra da
   pesquisa fica por baixo da de cima (30), que é pegajosa */
.obj-filtros.obj-fp-on{z-index:45}
.obj-fbarra{display:flex;align-items:center;gap:8px}
.obj-procura{flex:1 1 auto;min-width:0}
.obj-procura input::-webkit-search-cancel-button{cursor:pointer}
.btn.so-icone.obj-funil{position:relative;flex:none;width:46px;min-height:46px}
/* aceso: o contorno e o ícone na cor da frente, não só o fundo (o Samsung escurece os fundos à força) */
.obj-funil.obj-funil-on,.obj-funil[aria-expanded="true"]{border-color:var(--accent);color:var(--accent-text)}
.obj-funil.obj-funil-on{border-width:2px;background:var(--accent-soft)}
.obj-funil-n{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 5px;box-sizing:border-box;border-radius:999px;
  border:2px solid var(--card);background:var(--accent);color:var(--accent-ink);font-size:11px;font-weight:700;line-height:14px;text-align:center;
  font-variant-numeric:tabular-nums}
.obj-funil-n:empty{display:none}
.obj-fpainel{position:absolute;top:calc(100% + 6px);right:0;width:min(560px,100%);box-sizing:border-box;display:flex;flex-direction:column;
  max-height:min(70vh,560px);max-height:min(70dvh,560px);background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);
  overflow:hidden;transform-origin:top right}
.obj-fpainel[hidden]{display:none}
.obj-fpainel.obj-entra{animation:objFpEntra var(--medio) var(--curva-entra)}
.obj-fpainel.obj-sai{animation:objFpSai var(--rapido) var(--curva) forwards;pointer-events:none}
.obj-fp-caixa{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:14px 16px 12px;display:flex;flex-direction:column;gap:14px}
.obj-fp-tit{margin:0;font-size:20px}
.obj-fp-n{margin:-10px 0 0;font-size:13px}
.obj-fp-sec{display:flex;flex-direction:column;gap:8px;padding-top:12px;border-top:1px solid var(--line)}
.obj-fp-sec .rot{margin:0}
.obj-fp-sec .sub{margin:0}
.obj-fp-sec .rot+.chips+.rot{margin-top:6px}
.chip.obj-fp-chip{min-height:44px;max-width:100%;white-space:normal;text-align:left;line-height:1.3}
.obj-fp-visto{display:none;stroke-width:2.4}
.chip.obj-fp-chip[aria-pressed="true"]{border:2px solid var(--accent);padding:0 13px;background:var(--accent-soft);color:var(--accent-text);font-weight:650}
.obj-fp-chip[aria-pressed="true"] .obj-fp-visto{display:inline-block}
.obj-fp-k{font-variant-numeric:tabular-nums}
/* o pé preso ao fundo: «Limpar» à esquerda, «Fechar» à direita (no telemóvel, a meias) */
.obj-fp-pe{flex:none;display:flex;gap:8px;padding:10px 16px 12px;border-top:1px solid var(--line);background:var(--card)}
.obj-fp-pe .btn{min-height:44px}
.obj-fp-fechar{margin-left:auto}
.obj-fp-limpar{color:var(--accent-text)}
@media(max-width:899px){.obj-fp-pe .btn{flex:1 1 0;min-height:48px}}
/* a fila do filtro por baixo da barra: as etiquetas escolhidas, o «Limpar» e a conta */
.obj-fila{display:flex;flex-direction:column;gap:6px}
.chip.obj-fchip{min-height:44px;max-width:100%;white-space:normal;border:2px solid var(--accent);padding:0 13px;background:var(--accent-soft);
  color:var(--accent-text);font-weight:650}
.chip.obj-fchip-limpar{min-height:44px;color:var(--accent-text);font-weight:650}
.obj-fconta{margin:0;font-size:13px}
@keyframes objFpEntra{from{opacity:0;transform:translateY(-6px) scale(.98)}}
@keyframes objFpSai{to{opacity:0;transform:translateY(-6px) scale(.98)}}

/* ---- o Anular no aviso de baixo ---- */
.obj-anular{flex:none;min-height:44px;padding:0 12px;border:1px solid currentColor;border-radius:10px;background:transparent;color:inherit;
  font-weight:650;font-size:14px;cursor:pointer}
.obj-anular:focus-visible{outline:2px solid currentColor;outline-offset:2px}
@media(prefers-reduced-motion:reduce){.obj-seg-b,.obj-feito,.obj-passo-abrir,.obj-etq-s,.obj-etq-x-s,.obj-etq-mais-s{transition:none}
  .obj-fpainel.obj-entra,.obj-fpainel.obj-sai{animation:none}}`;

// o guião inteiro dos objetivos: os ecrãs e o grafo, num só script clássico
export const GUIAO_OBJETIVOS = GUIAO_OBJ_ECRAS + '\n' + GUIAO_OBJ_GRAFO;
// os estilos inteiros dos objetivos
export const CSS_OBJETIVOS = CSS_OBJ_ECRAS + '\n' + CSS_OBJ_GRAFO;
