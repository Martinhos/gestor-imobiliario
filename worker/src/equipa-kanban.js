import { GUIAO_KB_FILTROS, CSS_KB_FILTROS } from './equipa-kanban-filtros.js';
import { GUIAO_KB_ARRASTO, CSS_KB_ARRASTO } from './equipa-kanban-arrasto.js';
import { GUIAO_KB_JANELA, CSS_KB_JANELA } from './equipa-kanban-janela.js';

/* O kanban da equipa no back office (/equipa#kanban): o quadro, o arrastar,
   o cartão aberto, os filtros e as colunas.
   ---------------------------------------------------------------------
   Vive aqui como texto, como o guião principal (equipa-guiao.js), e o worker
   serve-o em /equipa/kanban.js — só a quem tem sessão de equipa — e o CSS
   em /equipa/kanban.css (paginas-recursos.js). A página só os pede fora de
   produção: o kanban existe só no dev.

   É um script clássico que corre DEPOIS do guião e ANTES do
   DOMContentLoaded: usa os globais dele (DADOS, eu, el, esc, ligarA,
   comAcao, ic, ICONES, pedir, enviar, avisar, vazioHtml, esperaHtml, falha,
   cabecalho, marcarErro, ir, travarPagina, ACOES…) e acrescenta-lhes o que é seu — os
   nomes de topo começam por kb ou kanban, menos os dois pontos de encaixe
   que o guião chama: verKanban(resto) e novoCartao(). Só function e var,
   que são os que ficam em window num script clássico.

   As mesmas regras do guião: é um String.raw (nem crases nem cifrão com
   chaveta cá dentro; as quebras escrevem-se \n); a página vai com a
   CSP_ESTRITA, por isso nada de atributos de evento nem de estilo no HTML
   que se monta — os cliques vão por data-acao para a tabela ACOES (as
   ações daqui começam por kb), e o que mexe durante o arrasto mexe por
   CSSOM (el.style.transform), que a CSP deixa. Nada de alert, prompt,
   confirm nem do seletor nativo: o que pede valores abre a janela
   (dialog#dialogo), e as escolhas são chips ou listas de botões.

   As rotas que isto chama são as /api/equipa/kanban (rotas/kanban.js).

   O guião vive em quatro ficheiros, cada um com o seu pedaço e os estilos
   dele: este (o estado, o quadro, o segmentado do telemóvel, o cartão aberto
   e o que se faz no cartão), equipa-kanban-filtros.js (os filtros, a
   ordenação, o cabeçalho e o formulário do cartão), equipa-kanban-arrasto.js
   (o arrasto e o mover) e equipa-kanban-janela.js (a janela e as colunas).
   O GUIAO_KANBAN e o CSS_KANBAN juntam-nos por esta ordem; como é um só
   script clássico, as funções de um pedaço veem as dos outros. */

// o pedaço daqui do guião
const GUIAO_KB_QUADRO = String.raw`/* ------------------------------ o estado ------------------------------ */

// o quadro que veio do servidor: {colunas, cartoes, etiquetas, pessoas, eu}; null antes da primeira leitura
var kbEstado = null;
// a pesquisa: null sem ela; senão {texto, chaves: {'KAN-7': true, …}} com o que o servidor achou
var kbQ = null;
// os filtros, guardados na sessão do browser (q, tipo, etiqueta, responsavel, prioridade, pai)
var kbFiltros = kbLerFiltros();
// a chave do cartão aberto ('' sem nenhum) e o detalhe dele
var kbAberto = '', kbDetalhe = null;
// a vez de cada leitura: uma resposta atrasada não pinta por cima de uma mais nova
var kbVez = 0, kbVezCartao = 0, kbVezQ = 0;
// quantos movimentos esperam pelo servidor: enquanto houver, uma leitura de fundo não repinta
var kbEmVoo = 0;
// o arrasto em curso (kbPousar) e quando acabou o último, para engolir o clique que se segue
var kbArr = null, kbArrAcabou = 0;
// um repintar pedido a meio de um arrasto, feito quando ele acaba
var kbPintarDepois = false;
// a janela do kanban aberta: {aoConfirmar, botao, ocupado}
var kbJanelaAberta = null;
// a folha do cartão aberto (dialog#kbCartao): {chave, saindo}, um por cartão mostrado; null sem ela
var kbCartaoAberto = null;
// o temporizador da saída da folha do cartão (kbCartaoSai)
var kbCartaoSaida = 0;
// no telemóvel: a coluna à vista (índice) e se os chips dos filtros estão abertos
var kbColunaVista = 0, kbFiltrosAbertos = false;
// os temporizadores da pesquisa enquanto se escreve e da rolagem de lado
var kbQTempo = 0, kbRolaTempo = 0;
// o deslize que o segmentado do telemóvel pediu ({i, x}), até chegar ou um dedo pousar no quadro; null sem nenhum
var kbAlvoSeg = null;
// o que fazer quando o quadro acabar de carregar (o novoCartao de fora do Kanban)
var kbAoCarregar = null;
// os rascunhos do aparelho enquanto o quadro se pinta (kbRascunhosParaQuadro); null fora disso
var kbRascQuadro = null;

var KB_TIPOS = ['epico', 'historia', 'tarefa', 'subtarefa', 'erro'];
var KB_NOMES_TIPOS = { epico: 'Épico', historia: 'História', tarefa: 'Tarefa', subtarefa: 'Subtarefa', erro: 'Erro' };
var KB_PRIORIDADES = { 1: 'Mais alta', 2: 'Alta', 3: 'Média', 4: 'Baixa', 5: 'Mais baixa' };
// Human Tests decide-se (KAN-157): «Enviar para produção» leva a Staging (vai no próximo promove), «Adiar a produção» a
// Adiado (resolvido, fica no dev; de lá vai a Staging); comentar (recusar) devolve a A fazer (KAN-140). Todas fixas (0032).
var KB_A_DECIDIR = 'human-tests', KB_STAGING = 'staging', KB_ADIADO = 'adiado', KB_RECUSADO = 'a-fazer';
var KB_LIGACOES ={ bloqueia: 'Bloqueia', bloqueado: 'É bloqueado por', relaciona: 'Relaciona-se com' };
var KB_FILTROS = { tipo: 'tipo', etiqueta: 'etiqueta', responsavel: 'responsável', prioridade: 'prioridade', pai: 'épico' };
// os estados de um pedido e as marcas de um ticket de QA, como a origem os diz (lib/kanban.js); o estado de
// um ticket de QA é a coluna do próprio cartão (kbNomeColuna). Os três antigos do QA ficam para o histórico de antes.
var KB_ESTADOS_ORIGEM = { aberto: 'Aberto', em_resolucao: 'Em resolução', resolvido: 'Resolvido', removido: 'Removido', reposto: 'Reposto',
  aceite: 'Aceite', resolucao: 'Em resolução', proposta: 'Resposta proposta', concluido: 'Concluído' };
var KB_SUB ='As tarefas da equipa: o que há para fazer, o que se testa e o que ficou feito.';
// os anexos: o que o campo deixa escolher (o servidor confere cada um pelos bytes: lib/imagens.js:TIPOS_DOS_ANEXOS) e o teto
var KB_ANEXO_ACEITA = 'image/png,image/jpeg,image/webp,application/pdf,.pdf,' +
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx,' +
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.xlsx,' +
  'application/vnd.openxmlformats-officedocument.presentationml.presentation,.pptx,text/plain,.txt,text/csv,.csv';
var KB_ANEXO_MAX = 10 * 1024 * 1024;
// o nome curto de cada tipo de ficheiro que não é imagem, no bloco do anexo
var KB_NOMES_DOS_ANEXOS = { 'application/pdf': 'PDF', 'text/plain': 'Texto', 'text/csv': 'CSV',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint' };

/* Os desenhos novos, em traço de 1.8 como os outros: o tipo de cada cartão,
   a prioridade, e as peças do cartão (pega, ações, comentários, anexos,
   ligações, bloqueado). */
ICONES.kbEpico = '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>';
ICONES.kbHistoria = '<path d="M7 4h10v16l-5-4-5 4z"/>';
ICONES.kbTarefa = '<path d="M5 5h14v14H5zM9 12l2 2 4-4"/>';
ICONES.kbSubtarefa = '<path d="M4 4h8v8H4zM8 12v4a2 2 0 0 0 2 2h4M14 14h6v6h-6z"/>';
ICONES.kbErro = '<path d="M8 10h8v6a4 4 0 0 1-8 0zM9 10V8a3 3 0 0 1 6 0v2M4 13h4M16 13h4M5 19l3-2M19 19l-3-2M5 7l3 2M19 7l-3 2"/>';
ICONES.kbP1 = '<path d="M6 13l6-6 6 6M6 19l6-6 6 6"/>';
ICONES.kbP2 = '<path d="M6 15l6-6 6 6"/>';
ICONES.kbP3 = '<path d="M5 9h14M5 15h14"/>';
ICONES.kbP4 = '<path d="M6 9l6 6 6-6"/>';
ICONES.kbP5 = '<path d="M6 5l6 6 6-6M6 11l6 6 6-6"/>';
ICONES.kbPega = '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>';
ICONES.kbMais = '<path d="M5 12h.01M12 12h.01M19 12h.01"/>';
ICONES.kbComentario = '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 20 12z"/>';
ICONES.kbAnexo = '<path d="M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>';
// um anexo que não é imagem: a folha com o canto dobrado e duas linhas de texto
ICONES.kbFicheiro = '<path d="M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6"/>';
ICONES.kbLigacao = '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
ICONES.kbBloqueado = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8"/>';
ICONES.kbCopiar = '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>';
ICONES.kbEditar = '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>';
ICONES.kbFiltro = '<path d="M4 6h16M7 12h10M10 18h4"/>';
ICONES.kbColunas = '<path d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z"/>';
ICONES.kbVisto = '<path d="M5 12l5 5 9-10"/>';
// as duas saídas do Aceitar: Enviar para produção (a seta a sair da caixa) e Adiar a produção (o relógio)
ICONES.kbProducao = '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>';
ICONES.kbAdiar = '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"/>';
ICONES.kbPrazo = '<path d="M5 5h14v15H5zM5 10h14M9 3v4M15 3v4"/>';
// as opções do cartão: mover (uma seta a entrar noutra coluna), abrir (o painel ao lado) e remover (o caixote)
ICONES.kbMover = '<path d="M4 4h6v16H4zM13 12h8M18 9l3 3-3 3"/>';
ICONES.kbAbrirCartao = '<path d="M4 4h16v16H4zM14 4v16M7 9h4M7 13h4"/>';
ICONES.kbRemover = '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>';
// o que ainda está por enviar: uma seta a subir que ainda não saiu do sítio
ICONES.kbPorEnviar = '<path d="M12 15V4M7 9l5-5 5 5M5 14v6h14v-6"/>';

/* ------------------------------ peças soltas ----------------------------- */

// Quem pediu ao sistema menos movimento.
// Devolve: true quando o prefers-reduced-motion pede menos.
function kbReduzido() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
// O quadro do telemóvel: uma coluna de cada vez (abaixo dos 900px).
// Devolve: true abaixo dos 900px.
function kbTelemovel() {
  return typeof matchMedia === 'function' && matchMedia('(max-width: 899px)').matches;
}
// Uma contagem dita como se diz: 1 cartão, 3 cartões (nunca «cartão(s)»).
// Recebe: n — o número; um — a palavra no singular; varios — no plural.
// Devolve: o texto.
function kbConta(n, um, varios) {
  n = Number(n) || 0;
  return n === 1 ? '1 ' + um : n + ' ' + varios;
}
// O tamanho de um ficheiro como se lê: 12 KB, 1,2 MB.
// Recebe: n — os bytes.
// Devolve: o texto.
function kbTamanho(n) {
  n = Number(n) || 0;
  if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB';
  return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
}
// Um dia AAAA-MM-DD à portuguesa: 2026-11-09 → 09/11/2026 (o texto tal e qual se não for um dia).
// Recebe: s — o dia.
// Devolve: o texto.
function kbDia(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  return m ? m[3] + '/' + m[2] + '/' + m[1] : String(s || '');
}
// O dia de hoje no fuso de quem vê, em AAAA-MM-DD (nunca pelo toISOString, que é UTC).
// Devolve: o texto.
function kbHoje() {
  var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
// Uma chave de cartão escrita de qualquer maneira (KAN-7, kan-7, 7) na forma certa; também a de um
// subticket (KAN-7-2, KAN-162).
// Recebe: t — o texto.
// Devolve: 'KAN-7' ou 'KAN-7-2', ou '' quando não é uma chave.
function kbChave(t) {
  var m = /^\s*(?:kan-)?(\d{1,7})(?:-([1-9]\d{0,2}))?\s*$/i.exec(String(t == null ? '' : t));
  return m ? 'KAN-' + Number(m[1]) + (m[2] ? '-' + Number(m[2]) : '') : '';
}
/* Os passos de um «O que testar» (KAN-159): a cópia, letra a letra, de
   lib/kanban.js:passosDoTexto (o guião não importa módulos; o
   testes/kanban-subtickets.test.js obriga as duas a serem iguais). Parte o
   texto em blocos pelas linhas em branco e, em cada um, os passos «1. … 2. …»
   numerados de seguida a partir do 1; um bloco com menos de dois fica como está.
   Recebe: texto — o texto (qualquer valor).
   Devolve: null sem passos em nenhum bloco; ou os blocos, cada um {texto} ou
   {antes, passos: [texto, …]}. */
function kbPassosDoTexto(texto) {
  var t = String(texto == null ? '' : texto).replace(/\r\n?/g, '\n');
  var algum = false;
  var blocos = t.split(/\n[ \t]*\n/).map(function (b) {
    var re = /(^|\s)(\d{1,2})[.)](?=\s)/g, marcas = [], m, n = 1;
    while ((m = re.exec(b))) {
      if (Number(m[2]) !== n) continue;
      marcas.push({ i: m.index + m[1].length, fim: re.lastIndex });
      n++;
    }
    if (marcas.length < 2) return { texto: b.trim() };
    var passos = marcas.map(function (x, j) { return b.slice(x.fim, j + 1 < marcas.length ? marcas[j + 1].i : b.length).replace(/\s+/g, ' ').trim(); });
    if (passos.some(function (p) { return !p; })) return { texto: b.trim() };
    algum = true;
    return { antes: b.slice(0, marcas[0].i).trim(), passos: passos };
  }).filter(function (x) { return x.passos || x.texto; });
  return algum ? blocos : null;
}
/* As ligações de um texto do cartão (KAN-243): a cópia, letra a letra, de
   lib/kanban.js:ligacoesDoTexto (o testes/kanban-subtickets.test.js obriga as
   duas a serem iguais). «{texto|/caminho}» e «{texto|https://…}» são
   ligações com esse texto, e um https:// solto também, sem a pontuação do
   fim; nada mais.
   Recebe: texto — o texto (qualquer valor).
   Devolve: os pedaços, cada um {texto} ou {texto, href, fora}. */
function kbLigacoesDoTexto(texto) {
  var t = String(texto == null ? '' : texto), out = [], i = 0, m;
  var re = /\{([^{}|\n]+)\|(\/(?!\/)[^\s{}|]*|https:\/\/[^\s{}|]+)\}|https:\/\/[^\s<>"'{}|]+/g;
  while ((m = re.exec(t))) {
    var nome = m[1] ? m[1].trim() : '';
    var href = m[1] ? m[2] : m[0].replace(/[.,;:!?»)]+$/, '');
    if (href.length < (href.charAt(0) === '/' ? 1 : 9) || (m[1] && !nome)) continue;
    if (m.index > i) out.push({ texto: t.slice(i, m.index) });
    out.push({ texto: m[1] ? nome : href, href: href, fora: href.charAt(0) !== '/' });
    i = m[1] ? re.lastIndex : m.index + href.length;
    re.lastIndex = i;
  }
  if (i < t.length) out.push({ texto: t.slice(i) });
  return out;
}
/* Um pedaço de texto em HTML, escapado, com as ligações (kbLigacoesDoTexto)
   em <a class="kb-ligacao">: um caminho da app no mesmo separador, um
   endereço de fora num separador novo, sem o Referer.
   Recebe: t — o texto.
   Devolve: o HTML. */
function kbComLigacoes(t) {
  return kbLigacoesDoTexto(t).map(function (x) {
    if (!x.href) return esc(x.texto);
    return '<a class="kb-ligacao" href="' + esc(x.href) + '"' + (x.fora ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(x.texto) + '</a>';
  }).join('');
}
/* Um texto do cartão aberto (a descrição, um comentário) em HTML: como
   sempre, num parágrafo com as mudanças de linha, quando não tem passos; com
   passos (KAN-159: kbPassosDoTexto, a regra de lib/kanban.js:passosDoTexto),
   um parágrafo por bloco e os passos numa lista numerada (.kb-passos), com o
   começo do bloco («O que testar:») por cima. As ligações (KAN-243,
   kbComLigacoes) tocam-se nos parágrafos e nos passos.
   Recebe: texto — o texto; cls — a classe dos parágrafos ('kb-texto', 'ms-texto').
   Devolve: o HTML. */
function kbTextoHtml(texto, cls) {
  var p = function (t) { return '<p class="' + cls + '">' + kbComLigacoes(t) + '</p>'; };
  var blocos = kbPassosDoTexto(texto);
  if (!blocos) return p(String(texto == null ? '' : texto));
  return '<div class="kb-texto-passos">' + blocos.map(function (b) {
    if (!b.passos) return p(b.texto);
    return (b.antes ? p(b.antes) : '') + '<ol class="kb-passos">' + b.passos.map(function (x) { return '<li>' + kbComLigacoes(x) + '</li>'; }).join('') + '</ol>';
  }).join('') + '</div>';
}
// O caminho da API de um cartão.
// Recebe: chave — a chave (KAN-7); resto (opcional) — o que vem a seguir (/mover…).
// Devolve: o caminho.
function kbRota(chave, resto) {
  return '/api/equipa/kanban/cartoes/' + encodeURIComponent(chave) + (resto || '');
}
// Quem está, como o quadro o diz (o eu do GET), ou pela sessão antes da primeira leitura.
// Devolve: {id, nome, master}.
function kbEu() {
  if (kbEstado && kbEstado.eu) return kbEstado.eu;
  return { id: eu.discordId, nome: eu.nome, master: !!eu.master };
}
// Uma coluna do quadro pelo id.
// Recebe: id — o id da coluna.
// Devolve: a coluna, ou null.
function kbColuna(id) {
  var cs = (kbEstado && kbEstado.colunas) || [];
  for (var i = 0; i < cs.length; i++) if (cs[i].id === id) return cs[i];
  return null;
}
// O nome de uma coluna (o id, se já não existir).
// Recebe: id — o id da coluna.
// Devolve: o texto (por escapar).
function kbNomeColuna(id) { var c = kbColuna(id); return c ? c.nome : String(id || ''); }
// O nome de um estado de origem no histórico: um estado de pedido (ou marca do QA), uma coluna, ou — sem nada.
// Recebe: e — o estado guardado (ou null). Devolve: o texto (por escapar).
function kbNomeOrigem(e) { return !e ? '—' : KB_ESTADOS_ORIGEM[e] || kbNomeColuna(e); }
// O nome de uma pessoa pelo id (o próprio texto, se não a conhecer).
// Recebe: id — o id do Discord, 'claude' ou 'automatico'.
// Devolve: o texto (por escapar).
function kbNomePessoa(id) {
  var ps = (kbEstado && kbEstado.pessoas) || [];
  for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i].nome;
  if (id === 'automatico') return 'Sincronização';
  return String(id || '');
}
// Um cartão do quadro pela chave.
// Recebe: chave — KAN-N.
// Devolve: o cartão (CartaoCurto), ou null.
function kbCartao(chave) {
  var cs = (kbEstado && kbEstado.cartoes) || [];
  for (var i = 0; i < cs.length; i++) if (cs[i].chave === chave) return cs[i];
  return null;
}
// Os cartões de uma coluna, todos, pela ordem do quadro.
// Recebe: id — o id da coluna.
// Devolve: a lista.
function kbDaColuna(id) {
  return ((kbEstado && kbEstado.cartoes) || []).filter(function (c) { return c.coluna_id === id; });
}
/* Um cartão é um pai virtual (a decisão do Martinho, 2026-11-28: «O pai é
   virtual. É o resultado de todos os filhos»)? Tem subtickets vivos (o
   servidor conta-os: rotas/kanban.js:cartaoCurto). Não é um cartão do
   quadro: é o contentor deles (kbContentorHtml), e decide-se em cada um.
   Recebe: c — o cartão (CartaoCurto).
   Devolve: true ou false. */
function kbEPaiVirtual(c) {
  return !!c && Number(c.subtickets) > 0;
}
/* A chave do pai de um subticket (KAN-N-X), para o juntar no contentor dele.
   Recebe: c — o cartão.
   Devolve: a chave do pai, ou '' num cartão que não é um subticket. */
function kbGrupoDe(c) {
  return c && c.sub != null && c.pai && c.pai.chave ? String(c.pai.chave) : '';
}

/* ---------------------------- o quadro (pintar) -------------------------- */

/* Abre o Kanban — o ponto de encaixe que o guião chama ao chegar à secção
   (ir('kanban', resto)). Lê o quadro; com uma chave no resto abre o cartão
   por cima dele (#kanban/KAN-77). Com o quadro já no ecrã, relê-o sem o
   apagar.
   Recebe: resto — '' ou a chave de um cartão.
   Devolve: nada — pinta o quadro quando o servidor responde. */
function verKanban(resto) {
  var chave = kbChave(resto), vez = ++kbVez, ja = !!(el('kbQuadro') && kbEstado);
  if (!ja) {
    kbAberto = ''; kbDetalhe = null;
    // uma folha de antes (o kanban saiu do ecrã com ela aberta) larga a página
    kbCartaoLimpar();
    el('conteudo').innerHTML = '<div class="kb-cab">' + cabecalho('Kanban', KB_SUB) + '</div><div id="kbEspera">' + esperaHtml('A ler o quadro.') + '</div>';
  }
  kbLer().then(function (r) {
    if (vez !== kbVez || !(el('kbQuadro') || el('kbEspera'))) return;
    kbEstado = r.estado; kbQ = r.q;
    if (el('kbQuadro')) { kbPintarQuadro(); kbPintarChips(); } else kbPintar();
    if (chave) { if (chave !== kbAberto || !kbDetalhe) kbAbrir(chave, true); }
    else if (kbAberto) kbFechar();
    var depois = kbAoCarregar; kbAoCarregar = null;
    if (depois) depois();
  }).catch(function (e) {
    if (vez !== kbVez) return;
    if (el('kbQuadro')) avisar(e.message || 'Não deu para ler o quadro.', 'erro');
    else if (el('kbEspera')) falha(e, 'kbTentar', [chave]);
  });
}
/* Lê o quadro inteiro e, com pesquisa, o que ela acha (dois pedidos ao mesmo
   tempo; o quadro vem sempre sem filtros).
   Devolve: Promise de {estado, q}. */
function kbLer() {
  var texto = kbFiltros.q;
  return Promise.all([
    pedir('/api/equipa/kanban'),
    texto ? pedir('/api/equipa/kanban?q=' + encodeURIComponent(texto)) : null,
  ]).then(function (rs) {
    return { estado: kbNormalizar(rs[0]), q: texto && rs[1] ? kbChavesDe(rs[1], texto) : null };
  });
}
/* O quadro como vem do servidor, com as listas garantidas. Os pais virtuais
   (kbEPaiVirtual) não são cartões do quadro: saem dos cartoes para os pais
   (pela chave), e no quadro veem-se como o contentor dos subtickets
   (kbContentorHtml). Assim as contagens, os filtros e o arrasto contam só
   cartões, como o servidor conta o lugar de um cartão que se move
   (rotas/kanban.js:moverCartao, sem os pais virtuais da coluna).
   Recebe: j — a resposta do GET.
   Devolve: {colunas, cartoes, pais, etiquetas, pessoas, eu}. */
function kbNormalizar(j) {
  var todos = j.cartoes || [], pais = {};
  todos.forEach(function (c) { if (kbEPaiVirtual(c)) pais[c.chave] = c; });
  return {
    colunas: (j.colunas || []).slice().sort(function (a, b) { return (a.ordem || 0) - (b.ordem || 0); }),
    cartoes: todos.filter(function (c) { return !kbEPaiVirtual(c); }), pais: pais, etiquetas: j.etiquetas || [], pessoas: j.pessoas || [],
    eu: j.eu || { id: eu.discordId, nome: eu.nome, master: !!eu.master },
  };
}
// As chaves que a pesquisa achou, num conjunto.
// Recebe: j — a resposta do GET com q; texto — o que se procurou.
// Devolve: {texto, chaves}.
function kbChavesDe(j, texto) {
  var chaves = {};
  (j.cartoes || []).forEach(function (c) { chaves[c.chave] = true; });
  return { texto: texto, chaves: chaves };
}
/* Relê o quadro calado (depois de uma mudança), sem apagar o que está no
   ecrã; não pinta enquanto houver movimentos à espera do servidor.
   Devolve: Promise (resolve quando pintou, ou quando já não havia nada a pintar). */
function kbRecarregar() {
  var vez = ++kbVez;
  return kbLer().then(function (r) {
    if (vez !== kbVez || kbEmVoo > 0 || !el('kbQuadro')) return;
    kbEstado = r.estado; kbQ = r.q;
    kbPintarQuadro(); kbPintarChips();
  }).catch(function (e) {
    if (vez === kbVez && el('kbQuadro')) avisar(e.message || 'Não deu para ler o quadro.', 'erro');
  });
}

/* Pinta as colunas e o segmentado, guardando o que se perdia ao trocar o
   HTML: a rolagem de lado do quadro, a de cada coluna e o foco. A meio de um
   arrasto não mexe (pinta quando ele acaba).
   Devolve: nada. */
function kbPintarQuadro() {
  var q = el('kbQuadro');
  if (!q || !kbEstado) return;
  if (kbArr) { kbPintarDepois = true; return; }
  var x = q.scrollLeft, tops = {};
  [].slice.call(q.querySelectorAll('.kb-col-lista')).forEach(function (l) { tops[l.getAttribute('data-coluna')] = l.scrollTop; });
  var foco = document.activeElement, chaveFoco = null;
  if (foco && foco.getAttribute && q.contains(foco) && foco.getAttribute('data-acao')) {
    chaveFoco = '[data-acao="' + foco.getAttribute('data-acao') + '"][data-arg="' + String(foco.getAttribute('data-arg') || '').replace(/["\\]/g, '') + '"]';
  }
  // os rascunhos lidos do aparelho uma vez por pintura, para todas as colunas
  kbRascQuadro = kbRascunhosParaQuadro();
  try {
    q.innerHTML = kbEstado.colunas.map(kbColunaHtml).join('') ||
      vazioHtml('O quadro não tem colunas.', kbEu().master ? 'Adiciona a primeira em «Colunas».' : 'Pede ao master para adicionar as colunas.');
  } finally { kbRascQuadro = null; }
  q.scrollLeft = x;
  [].slice.call(q.querySelectorAll('.kb-col-lista')).forEach(function (l) {
    var t = tops[l.getAttribute('data-coluna')];
    if (t) l.scrollTop = t;
  });
  if (chaveFoco) { var f = q.querySelector(chaveFoco); if (f && f.focus) f.focus({ preventScroll: true }); }
  kbPintarSeg();
  kbMedirTopo();
}
/* Uma coluna: o nome e a contagem (com filtros, «3 de 10»), os cartões por
   enviar desta pessoa (os rascunhos de cartões novos, no topo: é lá que o
   servidor põe um cartão novo), os cartões que os filtros deixam ver — ou o
   vazio honesto — e o «Adicionar cartão». Os por enviar não contam no número
   (ainda não são cartões do quadro) e os filtros não os escondem (são teus e
   estão à espera de ti). Os subtickets de um pai ficam juntos no contentor
   dele (kbListaHtml), e o número conta os cartões, não os contentores.
   Recebe: c — a coluna ({id, nome, fim, total}).
   Devolve: o HTML. */
function kbColunaHtml(c) {
  var todos = kbDaColuna(c.id), vis = kbVisiveis(c.id), filtrado = kbQuantosFiltros(kbFiltros) > 0;
  var rasc = ((kbRascQuadro || kbRascunhosParaQuadro()).novos[c.id]) || [];
  var n = filtrado ? vis.length + ' de ' + todos.length : String(todos.length);
  /* sem cartão nenhum, o vazio é o próprio «Adicionar cartão» (e o pé não o
     repete); com cartões que os filtros escondem, diz só que não há nada */
  var semNenhum = !todos.length && !rasc.length;
  var mais = function (classe) {
    return '<button type="button" class="' + classe + '"' + comAcao('kbNovo', [c.id]) + '>' +
      ic('mais', 'i-sm') + 'Adicionar cartão<span class="so-leitor"> em ' + esc(c.nome) + '</span></button>';
  };
  var vazio = vis.length || rasc.length ? '' : semNenhum ? mais('kb-col-vazio kb-col-vazio-mais') : '<p class="kb-col-vazio">Nada com estes filtros.</p>';
  return '<section class="kb-col' + (c.fim ? ' kb-col-fim' : '') + '" data-coluna="' + esc(c.id) + '" aria-labelledby="kbCol-' + esc(c.id) + '">' +
    '<header class="kb-col-cab"><h2 class="kb-col-nome" id="kbCol-' + esc(c.id) + '">' + esc(c.nome) + '</h2>' +
    '<span class="kb-col-n n"><span class="so-leitor">, </span>' + n + '<span class="so-leitor"> ' + (todos.length === 1 && !filtrado ? 'cartão' : 'cartões') + '</span></span>' +
    (c.fim ? '<span class="kb-col-marca" title="Coluna de fim: o que chega aqui conta como feito">' + ic('kbVisto', 'i-sm') + '<span class="so-leitor">coluna de fim</span></span>' : '') + kbColunaCabAcoes(c) + '</header>' +
    '<div class="kb-col-lista" data-coluna="' + esc(c.id) + '">' + rasc.map(kbRascunhoCartaoHtml).join('') + kbListaHtml(vis) + vazio + '</div>' +
    (semNenhum ? '' : '<div class="kb-col-pe">' + mais('btn sm ghost kb-col-mais') + '</div>') + '</section>';
}
// O ícone do tipo de um cartão, com o nome para o leitor de ecrã.
// Recebe: tipo — epico, historia, tarefa, subtarefa ou erro.
// Devolve: o HTML.
function kbTipoHtml(tipo) {
  var t = KB_NOMES_TIPOS[tipo] ? tipo : 'tarefa';
  return '<span class="kb-tipo kb-t-' + t + '" title="' + KB_NOMES_TIPOS[t] + '">' + ic('kb' + maiuscula(t), 'i-sm') +
    '<span class="so-leitor">' + KB_NOMES_TIPOS[t] + '</span></span>';
}
/* O selo da prioridade no cartão do quadro: o ícone e a palavra («Mais alta»,
   «Alta», «Baixa», «Mais baixa»), na cor dela — letra e contorno, que o
   escuro forçado do Samsung não apaga como apaga um fundo. A Média é a de
   omissão e não leva selo: um cartão sem selo é de prioridade média (o
   ícone sozinho, as «duas linhas» da Média, ninguém percebia o que era).
   Recebe: p — de 1 (mais alta) a 5 (mais baixa).
   Devolve: o HTML ('' na Média). */
function kbPrioridadeHtml(p) {
  p = KB_PRIORIDADES[p] ? Number(p) : 3;
  if (p === 3) return '';
  return '<span class="kb-prio kb-prio-selo kb-p' + p + '">' + ic('kbP' + p, 'i-sm') +
    '<span class="so-leitor">Prioridade: </span>' + KB_PRIORIDADES[p] + '</span>';
}
/* Um cartão no quadro. O botão do título abre-o e, pelo ::after, cobre o
   cartão inteiro; a pega (arrastar no dedo, ou «Mover para…» com um toque)
   e o ⋯ (as ações) ficam por cima dele, como irmãos — nunca um botão dentro
   de outro. O resto (etiquetas, épico, progresso, contadores, responsável)
   é para ler. Com alterações tuas por enviar (o rascunho do Editar neste
   aparelho), o pé começa pelo selo «Alterações por enviar». Dentro do
   contentor do pai (kbContentorHtml) não repete o «Pertence a»: o
   cabeçalho do contentor já o diz.
   Recebe: c — o cartão (CartaoCurto); o (opcional) — {noGrupo: true dentro
   do contentor, fim: true no último dele}.
   Devolve: o HTML. */
function kbCartaoHtml(c, o) {
  var marcas = '', rasc = kbRascQuadro || kbRascunhosParaQuadro(), g = o && typeof o === 'object' && o.noGrupo ? o : null;
  if (c.pai && !g) {
    marcas += '<span class="kb-pai' + (c.pai.tipo === 'epico' ? ' kb-pai-epico' : '') + '" title="' + esc(c.pai.chave + ' · ' + c.pai.titulo) + '">' +
      (c.pai.tipo === 'epico' ? ic('kbEpico', 'i-sm') : '') + '<span class="so-leitor">' + (c.pai.tipo === 'epico' ? 'Épico: ' : 'Pertence a ') + '</span>' +
      esc(c.pai.tipo === 'epico' ? c.pai.titulo : c.pai.chave) + '</span>';
  }
  marcas += (c.etiquetas || []).map(function (t) { return '<span class="kb-etq">' + esc(t) + '</span>'; }).join('');
  var pe = rasc.edicoes[c.chave] ? kbRascunhoSeloHtml('Alterações por enviar') : '';
  if (c.bloqueado) pe += '<span class="kb-bloq-selo">' + ic('kbBloqueado', 'i-sm') + 'Bloqueado</span>';
  var st = c.subtarefas || { total: 0, feitas: 0 };
  if (st.total) {
    pe += '<span class="kb-cont kb-prog" title="' + esc(st.feitas + ' de ' + kbConta(st.total, 'subtarefa feita', 'subtarefas feitas')) + '">' +
      '<progress class="kb-barra" max="' + st.total + '" value="' + st.feitas + '"></progress><span class="n">' + st.feitas + '/' + st.total + '</span>' +
      '<span class="so-leitor"> subtarefas feitas</span></span>';
  }
  if (c.prazo) {
    var fim = kbColuna(c.coluna_id), passou = !(fim && fim.fim) && c.prazo < kbHoje();
    pe += '<span class="kb-cont kb-prazo' + (passou ? ' kb-atrasado' : '') + '">' + ic('kbPrazo', 'i-sm') +
      '<span class="so-leitor">' + (passou ? 'Prazo passado: ' : 'Prazo: ') + '</span><span class="n">' + esc(kbDia(c.prazo).slice(0, 5)) + '</span></span>';
  }
  if (c.comentarios) pe += '<span class="kb-cont" title="' + kbConta(c.comentarios, 'comentário', 'comentários') + '">' + ic('kbComentario', 'i-sm') +
    '<span class="n">' + esc(c.comentarios) + '</span><span class="so-leitor"> ' + (c.comentarios === 1 ? 'comentário' : 'comentários') + '</span></span>';
  if (c.anexos) pe += '<span class="kb-cont" title="' + kbConta(c.anexos, 'anexo', 'anexos') + '">' + ic('kbAnexo', 'i-sm') +
    '<span class="n">' + esc(c.anexos) + '</span><span class="so-leitor"> ' + (c.anexos === 1 ? 'anexo' : 'anexos') + '</span></span>';
  if (c.responsavel) pe += '<span class="kb-avatar" title="' + esc(c.responsavel.nome) + '">' + esc(iniciais(c.responsavel.nome)) +
    '<span class="so-leitor">, responsável: ' + esc(c.responsavel.nome) + '</span></span>';
  return '<article class="kb-cartao' + (c.bloqueado ? ' kb-bloq' : '') + (c.chave === kbAberto ? ' kb-aberto' : '') +
    (g ? ' kb-no-grupo' + (g.fim ? ' kb-grupo-fim' : '') : '') + '" data-chave="' + esc(c.chave) + '"' + (g ? ' data-grupo="' + esc(kbGrupoDe(c)) + '"' : '') + '>' +
    '<div class="kb-c-topo">' + kbTipoHtml(c.tipo) + '<span class="kb-chave n">' + esc(c.chave) + '</span>' + kbPrioridadeHtml(c.prioridade) +
    '<button type="button" class="kb-pega" aria-label="Mover ' + esc(c.chave) + '"' + comAcao('kbMoverPara', [c.chave]) + '>' + ic('kbPega') + '</button>' +
    '<button type="button" class="kb-mais" aria-label="Ações de ' + esc(c.chave) + '" aria-haspopup="dialog"' + comAcao('kbMenuCartao', [c.chave]) + '>' + ic('kbMais') + '</button></div>' +
    '<p class="kb-c-tit"><button type="button" class="kb-abrir"' + (c.chave === kbAberto ? ' aria-current="true"' : '') + comAcao('kbAbrir', [c.chave]) + '>' +
    '<span class="so-leitor">' + esc(c.chave) + ': </span>' + esc(c.titulo) + '</button></p>' +
    (marcas ? '<div class="kb-c-marcas">' + marcas + '</div>' : '') +
    (pe ? '<div class="kb-c-pe">' + pe + '</div>' : '') + '</article>';
}
/* Os cartões de uma coluna, pela ordem dela, com os subtickets de cada pai
   juntos no contentor dele (o pai virtual, KAN-174): o contentor fica no
   lugar do primeiro subticket que se vê e leva os outros desse pai que se
   veem na coluna, pela ordem deles. Os cartões ficam irmãos na lista (o
   contentor é o cabeçalho e o contorno à volta deles: kbContentorHtml),
   para o arrasto os levar um a um como sempre (equipa-kanban-arrasto.js).
   Recebe: vis — os cartões que se veem na coluna, pela ordem.
   Devolve: o HTML. */
function kbListaHtml(vis) {
  var grupos = {}, itens = [];
  (vis || []).forEach(function (c) {
    var g = kbGrupoDe(c);
    if (!g) { itens.push({ c: c }); return; }
    if (!grupos[g]) { grupos[g] = { pai: c.pai, filhos: [] }; itens.push({ g: grupos[g] }); }
    grupos[g].filhos.push(c);
  });
  return itens.map(function (x) { return x.c ? kbCartaoHtml(x.c) : kbContentorHtml(x.g); }).join('');
}
/* O contentor de um pai virtual numa coluna (a decisão do Martinho,
   2026-11-28: «onde houver subtarefas, deve haver um "container" que é o
   pai»): o cabeçalho — a chave e o título do pai, num botão de 44px que abre
   o painel do pai (onde se veem os subtickets todos e se lê que se decide
   em cada um) — e, por baixo, os cartões dos subtickets desta coluna, que se
   arrastam e se movem um a um. Sem pega nem «Mover»: o pai não se move à
   mão (rotas/kanban.js:moverCartao recusa-o). O contorno do contentor está
   na cor da frente (o escuro forçado do Samsung apaga os fundos).
   Recebe: g — {pai: {chave, titulo, tipo}, filhos: [CartaoCurto]}.
   Devolve: o HTML. */
function kbContentorHtml(g) {
  var pai = g.pai || {}, chave = String(pai.chave || ''), n = g.filhos.length, aberto = chave === kbAberto;
  return '<button type="button" class="kb-grupo-cab' + (aberto ? ' kb-aberto' : '') + '" data-grupo="' + esc(chave) + '"' + (aberto ? ' aria-current="true"' : '') +
    comAcao('kbAbrir', [chave]) + '><span class="kb-grupo-chave n">' + esc(chave) + '</span><span class="kb-grupo-tit">' + esc(pai.titulo || '') + '</span>' +
    '<span class="kb-grupo-n n" aria-hidden="true">' + n + '</span>' +
    '<span class="so-leitor">: o pai de ' + kbConta(n, 'subticket', 'subtickets') + ' nesta coluna. Abre o ' + esc(chave) + '.</span></button>' +
    g.filhos.map(function (f, i) { return kbCartaoHtml(f, { noGrupo: true, fim: i === n - 1 }); }).join('');
}
/* O selo do que está por enviar (o cartão novo e as alterações de um
   cartão): o ícone e a palavra na cor da frente, letra e contorno, que o
   escuro forçado do Samsung não apaga como apaga um fundo.
   Recebe: texto — «Por enviar» ou «Alterações por enviar».
   Devolve: o HTML. */
function kbRascunhoSeloHtml(texto) {
  return '<span class="kb-rasc-selo">' + ic('kbPorEnviar', 'i-sm') + esc(texto) + '</span>';
}
/* Um cartão por enviar no quadro: o rascunho de um cartão novo que ainda
   não foi para o servidor, com o tipo, o selo «Por enviar», a prioridade, o
   título (ou «Sem título»), as etiquetas e a frase que o diz. O botão do
   título cobre o cartão e reabre o formulário com o rascunho; o ⋯ só
   descarta. Sem pega nem arrasto (não existe no servidor: muda-se de coluna
   no formulário). Tudo o que vem do rascunho é texto da pessoa: escapa-se.
   Recebe: x — {qual, campos, t} (kbRascunhosParaQuadro).
   Devolve: o HTML. */
function kbRascunhoCartaoHtml(x) {
  var f = x.campos || {}, titulo = typeof f.titulo === 'string' ? f.titulo.trim().slice(0, 200) : '';
  var tipo = KB_NOMES_TIPOS[f.tipo] ? f.tipo : 'tarefa', nome = titulo || 'Sem título';
  var etq = Array.isArray(f.etiquetas) ? f.etiquetas.slice(0, 20).map(function (t) { return '<span class="kb-etq">' + esc(String(t).slice(0, 40)) + '</span>'; }).join('') : '';
  return '<article class="kb-rasc" data-rascunho="' + esc(x.qual) + '">' +
    '<div class="kb-c-topo">' + kbTipoHtml(tipo) + kbRascunhoSeloHtml('Por enviar') + kbPrioridadeHtml(f.prioridade) +
    '<button type="button" class="kb-mais" aria-label="Ações do rascunho «' + esc(nome) + '»" aria-haspopup="dialog"' + comAcao('kbRascunhoMenu', [x.qual]) + '>' + ic('kbMais') + '</button></div>' +
    '<p class="kb-c-tit"><button type="button" class="kb-abrir"' + comAcao('kbRascunhoAbrir', [x.qual]) + '>' +
    '<span class="so-leitor">Rascunho por enviar: </span>' + (titulo ? esc(titulo) : '<span class="kb-rasc-sem">Sem título</span>') + '</button></p>' +
    (etq ? '<div class="kb-c-marcas">' + etq + '</div>' : '') +
    '<p class="kb-rasc-txt">Ainda não foi para o servidor.</p></article>';
}

/* -------------------------- o telemóvel: as colunas ------------------------ */

/* O segmentado do telemóvel: uma pílula por coluna, com a contagem; a
   escolhida na cor da frente (contorno e letra), não só no fundo.
   Devolve: nada — redesenha o #kbSeg. */
function kbPintarSeg() {
  var s = el('kbSeg');
  if (!s || !kbEstado) return;
  var n = kbEstado.colunas.length;
  if (kbColunaVista >= n) kbColunaVista = Math.max(0, n - 1);
  s.innerHTML = kbEstado.colunas.map(function (c, i) {
    return '<button type="button" class="kb-seg-op"' + (i === kbColunaVista ? ' aria-current="true"' : '') + comAcao('kbVerColuna', [i]) + '>' +
      esc(c.nome) + ' <span class="n kb-seg-n">' + kbVisiveis(c.id).length + '</span></button>';
  }).join('');
}
/* Leva o quadro do telemóvel à coluna i (desliza; de uma vez com menos movimento).
   Recebe: i — o índice da coluna.
   Devolve: nada. */
function kbVerColuna(i) {
  var q = el('kbQuadro'), cols = q ? q.querySelectorAll('.kb-col') : [];
  i = Math.max(0, Math.min(cols.length - 1, Number(i) || 0));
  if (!cols[i]) return;
  kbColunaVista = i;
  kbMarcarSeg();
  var x = cols[i].offsetLeft - cols[0].offsetLeft;
  if (q.scrollTo) q.scrollTo({ left: x, behavior: kbReduzido() ? 'auto' : 'smooth' });
  else q.scrollLeft = x;
  /* um deslizar que ainda assentava (o snap de um gesto anterior) pode
     cortar o scrollTo a meio: passado o tempo do deslize, se não chegou,
     vai de uma vez; até lá, a rolagem não muda a pílula escolhida. Um dedo
     que pouse no quadro entretanto manda ele (kbLargarAlvo). */
  var alvo = { i: i, x: x };
  kbAlvoSeg = alvo;
  setTimeout(function () {
    if (kbAlvoSeg !== alvo) return;
    kbAlvoSeg = null;
    if (el('kbQuadro') === q && Math.abs(q.scrollLeft - x) > 2) q.scrollLeft = x;
  }, 700);
}
// O dedo pousou no quadro: o deslize pedido pelo segmentado deixa de mandar.
// Devolve: nada.
function kbLargarAlvo() { kbAlvoSeg = null; }
/* Acerta a pílula escolhida do segmentado e trá-la à vista, rolando só o segmentado.
   Devolve: nada. */
function kbMarcarSeg() {
  var s = el('kbSeg');
  if (!s) return;
  var ops = s.querySelectorAll('.kb-seg-op');
  for (var i = 0; i < ops.length; i++) {
    if (i === kbColunaVista) ops[i].setAttribute('aria-current', 'true'); else ops[i].removeAttribute('aria-current');
  }
  var o = ops[kbColunaVista];
  if (o && s.scrollWidth > s.clientWidth) {
    var x = o.offsetLeft - ops[0].offsetLeft;
    if (x < s.scrollLeft || x + o.offsetWidth > s.scrollLeft + s.clientWidth) s.scrollLeft = Math.max(0, x - 16);
  }
}
/* O quadro rolou de lado (o dedo a deslizar, no telemóvel): quando pára,
   a coluna que ficou à vista passa a ser a escolhida no segmentado.
   Devolve: nada. */
function kbAoRolar() {
  clearTimeout(kbRolaTempo);
  kbRolaTempo = setTimeout(function () {
    var q = el('kbQuadro');
    if (!q || !kbTelemovel() || kbAlvoSeg) return;
    var cols = q.querySelectorAll('.kb-col');
    if (cols.length < 2) return;
    var passo = cols[1].offsetLeft - cols[0].offsetLeft;
    var i = passo > 0 ? Math.round(q.scrollLeft / passo) : 0;
    if (i !== kbColunaVista) { kbColunaVista = Math.max(0, Math.min(cols.length - 1, i)); kbMarcarSeg(); }
  }, 90);
}
/* Mede onde começa o quadro, para as colunas ocuparem o resto do ecrã (cada
   uma rola por dentro, e o quadro rola de lado sem a página).
   Devolve: nada — acerta a variável --kb-topo do #kbVista. */
function kbMedirTopo() {
  var v = el('kbVista');
  if (!v || !v.getBoundingClientRect || !v.style) return;
  var topo = v.getBoundingClientRect().top + (window.scrollY || 0);
  v.style.setProperty('--kb-topo', Math.max(0, Math.round(topo)) + 'px');
}

/* «Mover para…»: mudar de coluna sem arrastar — o caminho do teclado, do
   leitor de ecrã e do toque na pega. Lista só as outras colunas, com quantos
   cartões tem cada uma, e o cartão vai para o topo da que se escolhe; a
   ordem dentro da coluna muda-se a arrastar.
   Recebe: chave.
   Devolve: nada — abre a janela. */
function kbMoverPara(chave) {
  var c = kbCartao(chave);
  if (!c) return;
  var outras = kbEstado.colunas.filter(function (x) { return x.id !== c.coluna_id; }).map(function (x) {
    var n = kbDaColuna(x.id).length;
    return '<button type="button" class="btn lista kb-opcao"' + comAcao('kbMover', [chave, x.id, 0]) + '>' + ic('kbMover', 'i-sm') +
      '<span class="kb-opcao-txt">' + esc(x.nome) + '</span><span class="sub n kb-opcao-n">' + n + '<span class="so-leitor"> ' + (n === 1 ? 'cartão' : 'cartões') + '</span></span></button>';
  }).join('');
  kbJanela('Mover ' + chave, '<p class="sub">Está em <b>' + esc(kbNomeColuna(c.coluna_id)) + '</b>. Vai para o topo da coluna que escolheres.</p>' +
    (outras ? '<div class="kb-opcoes">' + outras + '</div>' : '<p class="sub">Não há outras colunas.</p>'), { foco: '.kb-opcao' });
}

/* ------------------------------ o cartão aberto ---------------------------- */

/* Abre um cartão (tocar num cartão é lê-lo) na folha das janelas do kanban
   (kbCartaoFolha): a folha de baixo com a barra no telemóvel, a janela
   centrada acima dos 520px; o endereço passa a #kanban/KAN-N. Enquanto o
   servidor responde, a folha já tem o título que o quadro sabe e a espera.
   Com o cartão já aberto, relê-o no sítio, sem mexer no foco, na rolagem
   nem no tamanho da folha.
   Recebe: chave; foco — true para levar o foco ao título (abrir), false ao reler.
   Devolve: nada. */
function kbAbrir(chave, foco) {
  chave = kbChave(chave);
  if (!chave || !el('kbPainel')) return;
  var novo = chave !== kbAberto || !kbDetalhe, vez = ++kbVezCartao;
  if (novo) {
    var doQuadro = kbCartao(chave) || (kbEstado && kbEstado.pais && kbEstado.pais[chave]) || null;
    kbAberto = chave; kbDetalhe = null;
    kbMarcarAberto();
    kbCartaoFolha(kbFolhaCartaoHtml(kbPainelCabHtml(null, chave, doQuadro && doQuadro.titulo), esperaHtml('A abrir ' + esc(chave) + '.'), ''), false);
    if (typeof marcarEndereco === 'function') marcarEndereco('kanban', chave);
    document.title = chave + ' · Kanban · Rendorium Equipa';
    var t0 = el('kbPainelTit');
    if (foco !== false && t0 && t0.focus) t0.focus({ preventScroll: true });
  }
  pedir(kbRota(chave)).then(function (d) {
    if (vez !== kbVezCartao || kbAberto !== chave || !el('kbCartao')) return;
    kbDetalhe = d;
    // a entrada animou-se com a espera: o conteúdo troca no sítio, sem entrar outra vez
    var t = document.activeElement, noTitulo = !!(t && t.id === 'kbPainelTit');
    kbCartaoFolha(kbPainelHtml(d), true);
    var t2 = el('kbPainelTit');
    if ((noTitulo || (novo && foco !== false)) && t2 && t2.focus) t2.focus({ preventScroll: true });
  }).catch(function (e) {
    if (vez !== kbVezCartao || kbAberto !== chave || !el('kbCartao')) return;
    kbCartaoFolha(kbFolhaCartaoHtml(kbPainelCabHtml(null, chave),
      vazioHtml(e && e.status === 404 ? 'O cartão ' + esc(chave) + ' não existe.' : 'Não deu para abrir o cartão.',
        esc(e && e.status === 404 ? 'Pode ter sido removido.' : (e && e.message) || ''),
        e && e.status === 404 ? '' : '<button type="button" class="btn sm"' + comAcao('kbAbrir', [chave]) + '>Tentar outra vez</button>'), ''), true);
  });
}
/* Põe a moldura de um cartão na folha dele (dialog#kbCartao, no #kbPainel):
   a mesma do kbJanela (kb-dlg, com a barra, o arrastar e os dois tamanhos
   no telemóvel), mas não modal, para as janelas do kanban (o ⋯, o Editar, o
   Mover para) abrirem por cima dela e o aviso de baixo (com o Anular)
   continuar à vista; o véu é o ::before do #kbPainel. Fechada, abre-se e
   tranca a página. Aberta, troca o conteúdo no sítio: outro cartão (um
   subticket, uma ligação) começa do cimo e no tamanho natural (kbFolhaNatural),
   e um arrasto a meio larga-se; o mesmo cartão relido (mesmo) guarda a
   rolagem do corpo e o tamanho da folha. A meio da saída, a saída pára e a
   folha fica, com o conteúdo novo (como o kbJanela).
   Recebe: html — a moldura (kbFolhaCartaoHtml ou kbPainelHtml); mesmo — true
   quando é o mesmo cartão desenhado de novo (a espera que chega, uma releitura).
   Devolve: nada. */
function kbCartaoFolha(html, mesmo) {
  var s = el('kbPainel');
  if (!s) return;
  var d = el('kbCartao'), j = kbCartaoAberto, chave = kbAberto;
  if (!d || !j) {
    kbCartaoLimpar();
    s.innerHTML = '<dialog class="janela kb-dlg kb-cartao-dlg" id="kbCartao" aria-labelledby="kbPainelTit"></dialog>';
    d = el('kbCartao');
    d.innerHTML = html;
    kbCartaoAberto = { chave: chave, saindo: false };
    if (typeof d.show === 'function') d.show(); else d.open = true;
    if (typeof d.addEventListener === 'function') d.addEventListener('touchmove', kbFolhaToque, { passive: false });
    travarPagina(true);
    return;
  }
  var corpo = d.querySelector('.kb-j-corpo'), topo = corpo ? corpo.scrollTop : 0;
  var outro = !mesmo || j.chave !== chave || j.saindo;
  if (j.saindo) {
    clearTimeout(kbCartaoSaida);
    d.classList.remove('kb-sai');
    d.classList.remove('kb-arrastada');
  }
  if (outro) {
    // outro cartão na mesma folha: o gesto a meio larga-se, e ela volta ao tamanho natural, sem entrar outra vez
    if (kbFolha && kbFolha.d === d) kbFolhaLargar();
    kbFolhaNatural(d);
    d.classList.add('kb-trocou');
    kbCartaoAberto = { chave: chave, saindo: false };
  }
  d.innerHTML = html;
  var c2 = d.querySelector('.kb-j-corpo');
  if (c2 && !outro) c2.scrollTop = topo;
}
/* A folha do cartão está aberta e não está a sair?
   Devolve: true/false. */
function kbCartaoVivo() {
  var d = el('kbCartao');
  return !!(d && d.open && kbCartaoAberto && !kbCartaoAberto.saindo);
}
/* A folha do cartão sai: desce (folha) ou desvanece (centrada) em --medio,
   como a do kbJanela (kbJanelaSai), e só então sai do #kbPainel
   (kbCartaoLimpar); até lá não recebe toques. Largada pelo dedo, a saída
   parte de onde ele a deixou. Sem movimento pedido, só desvanece (o CSS).
   Recebe: arrastada (opcional) — true quando quem a fecha é o arrastar.
   Devolve: nada. */
function kbCartaoSai(arrastada) {
  var d = el('kbCartao'), j = kbCartaoAberto;
  if (!d || !j || !d.open) { kbCartaoLimpar(); return; }
  if (j.saindo) return;
  if (kbFolha && kbFolha.d === d) kbFolhaLargar();
  j.saindo = true;
  ['kb-trocou', 'kb-volta', 'kb-pronto', 'kb-arrastar'].forEach(function (c) { d.classList.remove(c); });
  if (arrastada) d.classList.add('kb-arrastada');
  d.classList.add('kb-sai');
  clearTimeout(kbCartaoSaida);
  kbCartaoSaida = setTimeout(function () { if (kbCartaoAberto === j) kbCartaoLimpar(); }, kbTokenMs('--medio', 200) + 20);
}
/* Tira a folha do cartão (já, sem animar): o dialog sai do #kbPainel, o
   ouvinte do toque e o arrasto a meio largam-se, e a página solta-se — a
   não ser que a janela do kanban (dialog#dialogo) ainda esteja aberta, que a
   tranca ela. Sem folha, só solta a página que ela tinha trancado.
   Devolve: nada. */
function kbCartaoLimpar() {
  clearTimeout(kbCartaoSaida);
  var d = el('kbCartao'), tinha = !!kbCartaoAberto || !!d;
  if (kbFolha && d && kbFolha.d === d) kbFolhaLargar();
  kbCartaoAberto = null;
  if (d) {
    if (typeof d.removeEventListener === 'function') d.removeEventListener('touchmove', kbFolhaToque, { passive: false });
    var s = d.parentElement;
    if (s) { s.innerHTML = ''; if (s.style) s.style.removeProperty('--kb-veu'); }
  }
  var dlg = el('dialogo');
  if (tinha) travarPagina(!!(dlg && dlg.open));
}
// Marca no quadro o cartão aberto (contorno na cor da frente e aria-current), ou os contentores do pai aberto.
// Devolve: nada.
function kbMarcarAberto() {
  var q = el('kbQuadro');
  if (!q) return;
  [].slice.call(q.querySelectorAll('.kb-cartao')).forEach(function (n) {
    var on = n.getAttribute('data-chave') === kbAberto, b = n.querySelector('.kb-abrir');
    n.classList.toggle('kb-aberto', on);
    if (b) { if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
  });
  // o pai aberto marca-se no cabeçalho dos contentores dele
  [].slice.call(q.querySelectorAll('.kb-grupo-cab')).forEach(function (n) {
    var on = n.getAttribute('data-grupo') === kbAberto;
    n.classList.toggle('kb-aberto', on);
    if (on) n.setAttribute('aria-current', 'true'); else n.removeAttribute('aria-current');
  });
}
/* Fecha o cartão: a folha sai (kbCartaoSai: desce no telemóvel, desvanece
   centrada), o endereço volta a #kanban e o foco volta ao cartão no quadro.
   Recebe: arrastada (opcional) — true quando quem fecha é o arrastar da folha.
   Devolve: nada. */
function kbFechar(arrastada) {
  var chave = kbAberto;
  kbAberto = ''; kbDetalhe = null; kbVezCartao++;
  kbMarcarAberto();
  if (typeof marcarEndereco === 'function') marcarEndereco('kanban', '');
  document.title = 'Kanban · Rendorium Equipa';
  kbCartaoSai(arrastada === true);
  var q = el('kbQuadro'), b = q && (q.querySelector('.kb-cartao[data-chave="' + chave + '"] .kb-abrir') || q.querySelector('.kb-grupo-cab[data-grupo="' + chave + '"]'));
  if (b && b.focus) b.focus({ preventScroll: true });
}
/* O cabeçalho da folha do cartão, o das janelas do kanban (kb-j-cab, com a
   barra no telemóvel): por cima, o tipo e a chave; o título (o h2 da folha,
   que recebe o foco ao abrir); e à direita o ⋯ com as opções (Editar e, ao
   master, Remover — como o ⋯ das fichas da app). Enquanto o cartão não
   chega, o título é o que o quadro sabe (ou a chave), e não há ⋯.
   Recebe: c — o cartão (null enquanto espera); chave; titulo (opcional) — o
   título a mostrar enquanto espera.
   Devolve: o HTML. */
function kbPainelCabHtml(c, chave, titulo) {
  var t = c ? c.titulo : titulo;
  return '<div class="kb-j-cab"><div class="kb-p-cab"><div class="kb-p-cab-txt"><p class="kb-p-chave">' +
    (c ? kbTipoHtml(c.tipo) + '<span>' + esc(KB_NOMES_TIPOS[c.tipo] || c.tipo) + '</span> · ' : '') + '<span class="n">' + esc(chave) + '</span></p>' +
    '<h2 class="kb-p-tit" id="kbPainelTit" tabindex="-1">' + esc(t || chave) + '</h2></div>' +
    (c ? '<button type="button" class="btn sm ghost so-icone kb-p-mais" aria-label="Opções de ' + esc(chave) + '" aria-haspopup="dialog"' + comAcao('kbMenuPainel', [chave]) + '>' +
      ic('kbMais') + '</button>' : '') + '</div></div>';
}
/* A moldura da folha do cartão, a do kbJanela (kbJanelaHtml): o cabeçalho,
   o corpo que rola (só ele) e o pé fixo — com a barra de decidir, quando a
   há, por cima do «Fechar».
   Recebe: cab — o HTML do cabeçalho (kbPainelCabHtml); corpo — o do corpo;
   pe — o que vai no pé antes do «Fechar» ('' sem nada).
   Devolve: o HTML (o .kb-janela). */
function kbFolhaCartaoHtml(cab, corpo, pe) {
  return '<div class="janela-corpo kb-janela kb-cartao-j">' + cab + '<div class="kb-j-corpo kb-p-corpo">' + corpo + '</div>' +
    '<div class="kb-j-pe">' + (pe || '') + '<div class="kb-j-botoes"><button type="button" class="btn"' + comAcao('kbFechar') + '>Fechar</button></div></div></div>';
}
/* O cartão aberto inteiro, na moldura da folha (kbFolhaCartaoHtml): no
   cabeçalho, o tipo, a chave, o título e o ⋯ (Editar e Remover); no corpo,
   as duas ações à mão (Mover para… e Copiar a ligação, lado a lado), a linha
   das alterações por enviar (kbPainelRascHtml), os campos, a descrição, a
   origem, as subtarefas, as ligações, os anexos, os comentários e o
   histórico; no pé, em Human Tests e em Adiado, a barra de decidir
   (kbDecidirHtml), sempre à vista, por cima do «Fechar».
   Num pai virtual (kbEPaiVirtual) não há «Mover para…», e a barra diz que se
   decide em cada subticket, em qualquer coluna.
   Recebe: d — a resposta do GET do cartão.
   Devolve: o HTML. */
function kbPainelHtml(d) {
  var c = d.cartao || {}, chave = c.chave, decidir = kbDecidirHtml(c, d.subtarefas || []), virtual = kbEPaiVirtual(c);
  // um pai virtual não se move à mão (decide-se em cada subticket): só Copiar a ligação
  var acoes = '<div class="kb-p-acoes">' + (virtual ? '' : '<button type="button" class="btn sm"' + comAcao('kbMoverPara', [chave]) + '>' + ic('kbMover', 'i-sm') + 'Mover para…</button>') +
    '<button type="button" class="btn sm"' + comAcao('kbCopiar', [chave]) + '>' + ic('kbCopiar', 'i-sm') + 'Copiar a ligação</button></div>';
  return kbFolhaCartaoHtml(kbPainelCabHtml(c, chave), acoes +
    '<div class="kb-p-rasc" id="kbPRasc">' + kbPainelRascHtml(c) + '</div>' +
    kbCamposHtml(c) +
    (c.descricaoOculta ? '<div class="kb-p-sec"><h3 class="lbl">Descrição</h3><p class="sub kb-oculta">O texto deste pedido só se mostra a quem vê os pedidos.</p></div>'
      : c.descricao ? '<div class="kb-p-sec"><h3 class="lbl">Descrição</h3>' + kbTextoHtml(c.descricao, 'kb-texto') + '</div>' : '') +
    kbOrigemHtml(d.origem) + kbSubtarefasHtml(c, d.subtarefas || []) + kbLigacoesHtml(chave, d.ligacoes || []) +
    kbAnexosHtml(chave, d.anexos || []) + kbComentariosHtml(chave, d.comentarios || [], c.coluna_id === KB_A_DECIDIR && !virtual) + kbHistoricoHtml(d.historico || []),
    decidir);
}
/* A barra de decidir de um cartão em Human Tests (KAN-117) e em Adiado. Em
   Human Tests, o aceitar tem duas saídas (KAN-157): «Enviar para produção»,
   o primário, que o leva a Staging (vai no próximo promove), e «Adiar a
   produção», que o leva a Adiado (resolvido, fica no dev); por cima, a frase
   de como se recusa — comentando o que está mal, o que o devolve a A fazer (o
   servidor move-o: rotas/kanban.js:comentar) — com o Comentar, que leva à
   caixa. Em Adiado, a frase do que isso quer dizer e «Enviar para produção»,
   que o leva a Staging. Vive no pé da folha, por cima do «Fechar», fora do
   corpo que rola: está sempre à vista e nunca tapa o que rola. Todos os cartões nessas colunas a têm,
   também os de pedidos desde 2026-11-16 (KAN-138): o cartão de um pedido da
   produção chega a Human Tests à mão com a correção no dev e testa-se no
   quadro como os outros. Decidir só mexe no cartão; o pedido fecha-se nos
   Pedidos, depois do promove.
   Um pai virtual (com subtickets vivos: o resultado deles, a decisão do
   Martinho de 2026-11-28) não se decide aqui, em coluna nenhuma: a barra diz
   que se decide em cada subticket, quantos estão por decidir, e que o
   cartão os segue.
   Recebe: c — o cartão do detalhe; subs (opcional) — os filhos (CartaoCurto).
   Devolve: o HTML ('' fora de Human Tests e de Adiado, a não ser num pai virtual). */
function kbDecidirHtml(c, subs) {
  if (!c || !c.chave) return '';
  var subtickets = (subs || []).filter(function (s) { return s.sub != null; });
  if (subtickets.length || kbEPaiVirtual(c)) {
    var porDecidir = subtickets.filter(function (s) { return s.coluna_id === KB_A_DECIDIR; }).length;
    return '<div class="kb-p-decidir" role="group" aria-label="Decidir ' + esc(c.chave) + '">' +
      '<p class="sub kb-p-decidir-txt">Decide-se em cada subticket' + (porDecidir ? ' (' + kbConta(porDecidir, 'por decidir', 'por decidir') + ')' : '') + ': este cartão segue-os.</p></div>';
  }
  if (c.coluna_id !== KB_A_DECIDIR && c.coluna_id !== KB_ADIADO) return '';
  var enviar = '<button type="button" class="btn primary kb-p-enviar"' + comAcao('kbEnviarProducao', [c.chave]) + '>' + ic('kbProducao', 'i-sm') + 'Enviar para produção</button>';
  if (c.coluna_id === KB_ADIADO) {
    return '<div class="kb-p-decidir" role="group" aria-label="Decidir ' + esc(c.chave) + '">' +
      '<p class="sub kb-p-decidir-txt">Resolvido e testado, mas fica no dev: não vai no próximo promove.</p>' +
      '<div class="kb-p-decidir-bt">' + enviar + '</div></div>';
  }
  return '<div class="kb-p-decidir" role="group" aria-label="Decidir ' + esc(c.chave) + '">' +
    '<div class="kb-p-decidir-linha"><p class="sub kb-p-decidir-txt">Para recusar, comenta o que está mal: o cartão volta a ' + esc(kbNomeColuna(KB_RECUSADO)) + '.</p>' +
    '<button type="button" class="btn kb-p-comentar"' + comAcao('kbIrComentar') + '>' + ic('kbComentario', 'i-sm') + 'Comentar</button></div>' +
    '<div class="kb-p-decidir-bt"><button type="button" class="btn kb-p-adiar"' + comAcao('kbAdiarProducao', [c.chave]) + '>' + ic('kbAdiar', 'i-sm') + 'Adiar a produção</button>' +
    enviar + '</div></div>';
}
/* A linha das alterações por enviar no cartão aberto: há um rascunho do
   Editar deste cartão neste aparelho que ainda difere do que o servidor tem.
   Diz de quando é, com «Continuar a editar» (o Editar, com ele) e
   «Descartar» (com o Anular no aviso).
   Recebe: c — o cartão do detalhe (com a descrição); agora (opcional) — ms.
   Devolve: o HTML ('' sem nada por enviar). */
function kbPainelRascHtml(c, agora) {
  if (!c || !c.chave) return '';
  var r = kbRascunhoLer(c.chave, agora);
  if (!r) return '';
  var base = kbBaseCartao(c);
  if (!Object.keys(kbRascunhoDiff(base, kbRascunhoAplicar(base, r.campos))).length) return '';
  return '<div class="kb-rascunho"><p class="kb-rascunho-txt"><b>Alterações por enviar</b>, guardadas neste aparelho ' + esc(kbRascunhoQuando(r.t, agora)) +
    ': ainda não foram para o servidor.</p><div class="kb-rascunho-bt">' +
    '<button type="button" class="btn sm"' + comAcao('kbRascunhoContinuar', [c.chave]) + '>' + ic('kbEditar', 'i-sm') + 'Continuar a editar</button>' +
    '<button type="button" class="btn sm ghost"' + comAcao('kbRascunhoDescartarDe', [c.chave]) + '>Descartar</button></div></div>';
}
// Volta a pintar a linha das alterações por enviar do cartão aberto (os rascunhos mudaram).
// Devolve: nada.
function kbPainelRascPintar() {
  var s = el('kbPRasc');
  if (!s || !kbDetalhe || !kbDetalhe.cartao || kbDetalhe.cartao.chave !== kbAberto) return;
  s.innerHTML = kbPainelRascHtml(kbDetalhe.cartao);
}
/* Os campos do cartão aberto, em linhas rótulo/valor; uma linha sem valor não aparece.
   Recebe: c — o cartão.
   Devolve: o HTML. */
function kbCamposHtml(c) {
  var linhas = [];
  var linha = function (rot, html) { if (html) linhas.push('<div class="kb-kv"><dt>' + rot + '</dt><dd>' + html + '</dd></div>'); };
  var col = kbColuna(c.coluna_id);
  linha('Coluna', esc(kbNomeColuna(c.coluna_id)) + (col && col.fim ? ' ' + badge('ok', 'Feito') : ''));
  var pr = KB_PRIORIDADES[c.prioridade] ? Number(c.prioridade) : 3;
  linha('Prioridade', '<span class="kb-prio kb-p' + pr + '">' + ic('kbP' + pr, 'i-sm') + '</span><span class="kb-prio-txt">' + KB_PRIORIDADES[pr] + '</span>');
  linha('Responsável', c.responsavel ? esc(c.responsavel.nome) : '<span class="sub">Ninguém</span>');
  linha('Relator', c.relator ? esc(c.relator.nome || c.relator.id) : '');
  linha('Etiquetas', (c.etiquetas || []).map(function (t) { return '<span class="kb-etq">' + esc(t) + '</span>'; }).join(' '));
  linha(c.pai && c.pai.tipo === 'epico' ? 'Épico' : 'Pai', c.pai ? '<button type="button" class="ligacao"' + comAcao('kbAbrir', [c.pai.chave]) + '>' +
    esc(c.pai.chave) + ' · ' + esc(c.pai.titulo) + '</button>' : '');
  if (c.prazo) {
    var passou = !(col && col.fim) && c.prazo < kbHoje();
    linha('Prazo', esc(kbDia(c.prazo)) + (passou ? ' ' + badge('dg', 'Passou') : ''));
  }
  if (c.bloqueado) linha('Estado', badge('dg', ic('kbBloqueado', 'i-sm') + 'Bloqueado'));
  linha('Criado', c.created_at ? data(c.created_at) : '');
  linha('Atualizado', c.updated_at && c.updated_at !== c.created_at ? data(c.updated_at) : '');
  linha('Feito', c.concluido_at ? data(c.concluido_at) : '');
  return '<dl class="kb-campos">' + linhas.join('') + '</dl>';
}
/* De onde veio o cartão: um ticket de QA (com o texto dele) ou um pedido de
   ajuda (que abre na secção Pedidos, para quem a vê). Um pedido da produção
   (trazido pela sincronização, sem ticket na base do dev: existe false) diz-se
   assim, com o #curto, e abre no back office da produção, noutro separador.
   Recebe: o — a origem ({tipo, id, estado, resumo, existe}) ou null.
   Devolve: o HTML ('' sem origem). */
function kbOrigemHtml(o) {
  if (!o) return '';
  var qa = o.tipo === 'qa', vePedidos = (eu.cats || []).indexOf('user') > -1, daProducao = !qa && o.existe === false;
  var abrir = '';
  if (!qa && o.id && vePedidos) {
    abrir = daProducao
      ? '<a class="btn sm" href="https://equipa.rendorium.com/equipa#pedidos/' + esc(encodeURIComponent(o.id)) + '" target="_blank" rel="noopener">Abrir no back office da produção</a>'
      : '<button type="button" class="btn sm"' + comAcao('kbAbrirPedido', [o.id]) + '>Abrir o pedido</button>';
  }
  return '<div class="kb-p-sec kb-origem"><h3 class="lbl">Origem</h3><p class="kb-origem-tit">' +
    badge('ac', qa ? 'Ticket de QA' : daProducao ? 'Pedido da produção #' + esc(curto(o.id)) : 'Pedido de ajuda') +
    // num ticket de QA o estado é a coluna onde o cartão já está: não se repete
    (o.estado && !qa ? ' ' + badge('', esc(KB_ESTADOS_ORIGEM[o.estado] || o.estado)) : '') + '</p>' +
    (o.resumo ? '<p class="kb-texto' + (qa ? ' kb-texto-qa' : '') + '">' + esc(o.resumo) + '</p>' : '') + abrir + '</div>';
}
/* Os filhos do cartão aberto: os subtickets (kbSubticketsHtml) e as outras
   subtarefas (kbSoSubtarefasHtml).
   Recebe: c — o cartão; subs — os filhos (CartaoCurto).
   Devolve: o HTML. */
function kbSubtarefasHtml(c, subs) {
  var subtickets = subs.filter(function (s) { return s.sub != null; }).sort(function (a, b) { return a.sub - b.sub; });
  subs = subs.filter(function (s) { return s.sub == null; });
  return kbSubticketsHtml(subtickets) + kbSoSubtarefasHtml(c, subs);
}
/* Os subtickets de um cartão (KAN-162): cada um com a chave KAN-N-X, o
   título e a coluna onde está (a tocar abre-o), quantos já foram aceites
   (Staging, Adiado ou Produção) e o que isso quer dizer: cada um aceita-se ou
   comenta-se à parte, e o cartão segue-os.
   Recebe: subs — os subtickets (CartaoCurto com sub).
   Devolve: o HTML ('' sem subtickets). */
function kbSubticketsHtml(subs) {
  if (!subs.length) return '';
  var aceites = subs.filter(function (s) { var k = kbColuna(s.coluna_id); return k && k.fim; }).length;
  return '<div class="kb-p-sec kb-subtickets"><h3 class="lbl">Subtickets <span class="n">' + aceites + '/' + subs.length + '</span></h3>' +
    '<p class="sub">Cada um aceita-se ou comenta-se à parte; este cartão segue-os.</p>' +
    '<ul class="kb-lista">' + subs.map(function (s) {
      var k = kbColuna(s.coluna_id);
      return '<li><button type="button" class="kb-linha"' + comAcao('kbAbrir', [s.chave]) + '>' + kbTipoHtml(s.tipo) +
        '<span class="kb-chave n">' + esc(s.chave) + '</span><span class="kb-linha-tit">' + esc(s.titulo) + '</span>' +
        badge(k && k.fim ? 'ok' : s.coluna_id === KB_A_DECIDIR ? 'ac' : '', esc(kbNomeColuna(s.coluna_id))) + '</button></li>';
    }).join('') + '</ul></div>';
}
/* As subtarefas que não são subtickets (ou, num épico, os cartões dele), com o progresso e o «Adicionar».
   Recebe: c — o cartão; subs — os filhos (CartaoCurto), sem os subtickets.
   Devolve: o HTML ('' numa subtarefa, que não tem filhos). */
function kbSoSubtarefasHtml(c, subs) {
  if (c.tipo === 'subtarefa') return '';
  var epico = c.tipo === 'epico';
  var feitas = subs.filter(function (s) { var k = kbColuna(s.coluna_id); return k && k.fim; }).length;
  return '<div class="kb-p-sec"><h3 class="lbl">' + (epico ? 'Neste épico' : 'Subtarefas') +
    (subs.length ? ' <span class="n">' + feitas + '/' + subs.length + '</span>' : '') + '</h3>' +
    (subs.length ? '<progress class="kb-barra kb-barra-larga" max="' + subs.length + '" value="' + feitas + '" aria-label="' + feitas + ' de ' + subs.length + ' feitas"></progress>' +
      '<ul class="kb-lista">' + subs.map(function (s) {
        var k = kbColuna(s.coluna_id);
        return '<li><button type="button" class="kb-linha"' + comAcao('kbAbrir', [s.chave]) + '>' + kbTipoHtml(s.tipo) +
          '<span class="kb-chave n">' + esc(s.chave) + '</span><span class="kb-linha-tit">' + esc(s.titulo) + '</span>' +
          badge(k && k.fim ? 'ok' : '', esc(kbNomeColuna(s.coluna_id))) + '</button></li>';
      }).join('') + '</ul>' : '<p class="sub">' + (epico ? 'Ainda não há cartões neste épico.' : 'Sem subtarefas.') + '</p>') +
    '<button type="button" class="btn sm"' + comAcao('kbNovoSub', [c.chave]) + '>' + ic('mais', 'i-sm') + (epico ? 'Adicionar ao épico' : 'Adicionar subtarefa') + '</button></div>';
}
/* As ligações a outros cartões: o que bloqueia, o que o bloqueia e o que se
   relaciona, com Remover em cada uma e o «Adicionar ligação».
   Recebe: chave; ls — as ligações ({id, tipo, cartao}).
   Devolve: o HTML. */
function kbLigacoesHtml(chave, ls) {
  return '<div class="kb-p-sec"><h3 class="lbl">Ligações</h3>' +
    (ls.length ? '<ul class="kb-lista">' + ls.map(function (l) {
      var o = l.cartao || {};
      return '<li class="kb-ligacao"><span class="kb-lig-tipo sub">' + esc(KB_LIGACOES[l.tipo] || l.tipo) + '</span>' +
        '<button type="button" class="kb-linha"' + comAcao('kbAbrir', [o.chave]) + '>' + kbTipoHtml(o.tipo) + '<span class="kb-chave n">' + esc(o.chave) +
        '</span><span class="kb-linha-tit">' + esc(o.titulo) + '</span></button>' +
        '<button type="button" class="btn sm ghost so-icone" aria-label="Remover a ligação com ' + esc(o.chave) + '"' + comAcao('kbLigacaoRemover', [l.id]) + '>' +
        ic('fechar', 'i-sm') + '</button></li>';
    }).join('') + '</ul>' : '<p class="sub">Sem ligações.</p>') +
    '<button type="button" class="btn sm"' + comAcao('kbLigar', [chave]) + '>' + ic('kbLigacao', 'i-sm') + 'Adicionar ligação</button></div>';
}
// O endereço de um anexo é o das rotas (/api/equipa/kanban/anexos/<id>)? Só esse vira ligação.
// Recebe: u — o url que veio do servidor.
// Devolve: true quando é.
function kbAnexoBom(u) {
  return /^\/api\/equipa\/kanban\/anexos\/[\w-]+$/.test(String(u || ''));
}
// Um anexo é uma imagem (PNG, JPEG ou WebP), que se mostra em miniatura?
// Recebe: a — o anexo ({tipo}).
// Devolve: true quando é.
function kbEImagem(a) {
  return /^image\/(png|jpeg|webp)$/.test(String((a && a.tipo) || ''));
}
/* Os anexos: as imagens em miniatura (tocar abre a imagem) e, por baixo, os
   outros ficheiros, um bloco cada (kbFicheiroHtml); Remover em cada um, e o
   «Adicionar ficheiro» (um campo de ficheiro escondido dentro do botão), com
   o erro por baixo dele.
   Recebe: chave; as — os anexos ({id, nome, tipo, tamanho, url, autor, created_at}).
   Devolve: o HTML. */
function kbAnexosHtml(chave, as) {
  var imagens = as.filter(kbEImagem), outros = as.filter(function (a) { return !kbEImagem(a); });
  return '<div class="kb-p-sec"><h3 class="lbl">Anexos</h3>' +
    (imagens.length ? '<ul class="kb-anexos">' + imagens.map(function (a) {
      return '<li class="kb-anexo">' + (kbAnexoBom(a.url) ? '<a href="' + esc(a.url) + '" target="_blank" rel="noopener" class="kb-anexo-img" title="' + esc(a.nome) + '">' +
        '<img src="' + esc(a.url) + '" alt="' + esc(a.nome || 'Imagem') + '" loading="lazy" width="96" height="96"></a>' : '') +
        '<button type="button" class="btn sm ghost so-icone kb-anexo-x" aria-label="Remover ' + esc(a.nome || 'a imagem') + '"' + comAcao('kbAnexoRemover', [a.id]) + '>' +
        ic('fechar', 'i-sm') + '</button></li>';
    }).join('') + '</ul>' : '') +
    (outros.length ? '<ul class="kb-ficheiros">' + outros.map(kbFicheiroHtml).join('') + '</ul>' : '') +
    (as.length ? '' : '<p class="sub">Sem anexos.</p>') +
    '<label class="btn sm kb-anexar">' + ic('kbAnexo', 'i-sm') + 'Adicionar ficheiro' +
    '<input type="file" accept="' + KB_ANEXO_ACEITA + '" class="so-leitor" id="kbAnexoCampo" aria-describedby="kbAnexoCampoErro"' +
    ligarA('mudar', 'kbAnexar', [chave]) + '></label>' +
    '<p class="erro-txt" id="kbAnexoCampoErro"></p>' +
    '<p class="sub n" id="kbAnexoEstado" role="status"></p></div>';
}
/* Um anexo que não é imagem, num bloco: o ícone, o nome e, por baixo, o
   tipo, o tamanho («1,2 MB»), quem o adicionou e quando. Tocar descarrega-o
   (o servidor manda-o como ficheiro, PDF incluído); o Remover vai ao lado.
   Recebe: a — o anexo ({id, nome, tipo, tamanho, url, autor, created_at}).
   Devolve: o HTML (um li). */
function kbFicheiroHtml(a) {
  var nome = esc(a.nome || 'Ficheiro');
  var meta = [KB_NOMES_DOS_ANEXOS[a.tipo] || 'Ficheiro', kbTamanho(a.tamanho), (a.autor && a.autor.nome) || '', a.created_at ? data(a.created_at) : '']
    .filter(Boolean).map(esc).join(' · ');
  var dentro = '<span class="kb-ficheiro-ic">' + ic('kbFicheiro') + '</span><span class="kb-ficheiro-txt"><span class="kb-ficheiro-nome">' + nome + '</span>' +
    '<span class="sub n kb-ficheiro-meta">' + meta + '</span></span>';
  return '<li class="kb-ficheiro">' + (kbAnexoBom(a.url) ? '<a class="kb-ficheiro-a" href="' + esc(a.url) + '" download title="Descarregar ' + nome + '">' + dentro + '</a>'
    : '<span class="kb-ficheiro-a">' + dentro + '</span>') +
    '<button type="button" class="btn sm ghost so-icone kb-ficheiro-x" aria-label="Remover ' + nome + '"' + comAcao('kbAnexoRemover', [a.id]) + '>' +
    ic('fechar', 'i-sm') + '</button></li>';
}
/* Os comentários (os teus com Editar e Remover) e a caixa de comentar; num
   cartão por decidir em Human Tests, o exemplo é o de uma recusa.
   Recebe: chave; cs — os comentários ({id, autor, texto, created_at, updated_at, meu});
   aDecidir (opcional) — true com a barra do Aceitar.
   Devolve: o HTML. */
function kbComentariosHtml(chave, cs, aDecidir) {
  return '<div class="kb-p-sec"><h3 class="lbl">Comentários' + (cs.length ? ' <span class="n">' + cs.length + '</span>' : '') + '</h3>' +
    cs.map(function (x) {
      return '<div class="ms kb-coment"><p class="ms-quem">' + esc((x.autor && x.autor.nome) || 'Alguém') + ' · ' + data(x.created_at) +
        (x.updated_at && x.updated_at !== x.created_at ? ' · editado' : '') + '</p>' + kbTextoHtml(x.texto, 'ms-texto') +
        (x.meu ? '<div class="kb-coment-acoes"><button type="button" class="btn sm ghost"' + comAcao('kbComentarioEditar', [x.id]) + '>Editar</button>' +
          '<button type="button" class="btn sm ghost texto-perigo"' + comAcao('kbComentarioRemover', [x.id]) + '>Remover</button></div>' : '') + '</div>';
    }).join('') +
    '<div class="campo-bloco"><label class="so-leitor" for="kbComentario">Comentário novo</label>' +
    '<textarea id="kbComentario" class="campo kb-comentar" maxlength="8000" placeholder="' +
    (aDecidir ? 'Ex: No Samsung o aviso ainda não aparece.' : 'Ex: Testado no Samsung, o aviso já aparece.') + '" aria-describedby="kbComentarioErro"></textarea>' +
    '<p class="erro-txt" id="kbComentarioErro"></p></div>' +
    '<div><button type="button" class="btn sm primary"' + comAcao('kbComentar', [chave]) + '>Comentar</button></div></div>';
}
/* O histórico: quem, quando e o que mudou, em frases, do mais recente para o
   mais antigo, numa dobra fechada à partida.
   Recebe: hs — as linhas ({at, autor, campo, antes, depois}).
   Devolve: o HTML ('' sem histórico). */
function kbHistoricoHtml(hs) {
  if (!hs.length) return '';
  var l = hs.slice().sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
  return '<details class="kb-p-sec kb-hist"><summary><span class="lbl">Histórico</span> <span class="sub n">' + kbConta(l.length, 'mudança', 'mudanças') +
    '</span><span class="st-seta">' + ic('baixo', 'i-sm') + '</span></summary><ol class="kb-hist-lista">' + l.map(function (h) {
      return '<li><span class="kb-hist-frase">' + kbFrase(h) + '</span><span class="sub n">' + esc((h.autor && h.autor.nome) || 'Alguém') + ' · ' + data(h.at) + '</span></li>';
    }).join('') + '</ol></details>';
}
/* Uma linha do histórico dita numa frase: «Moveu de A fazer para Auto Tests»,
   «Mudou a prioridade de Média para Alta»; a coluna que o pai mudou por
   seguir os subtickets (assinada por eles: lib/kanban.js:passosDoPaiSegue),
   «Seguiu os subtickets: de Human Tests para Staging».
   Recebe: h — a linha ({campo, antes, depois}).
   Devolve: o HTML (seguro). */
function kbFrase(h) {
  var a = h.antes == null ? '' : String(h.antes), d = h.depois == null ? '' : String(h.depois);
  var q = function (t) { return '«' + esc(t) + '»'; };
  var lista = function (t) { return t ? t.split(',').map(function (x) { return x.trim(); }).filter(Boolean).join(', ') : ''; };
  switch (h.campo) {
    case 'criado': return 'Criou o cartão' + (d ? ' em ' + esc(kbNomeColuna(d)) : '');
    case 'coluna': return (h.autor && h.autor.id === 'subtickets' ? 'Seguiu os subtickets: de ' : 'Moveu de ') + esc(kbNomeColuna(a)) + ' para ' + esc(kbNomeColuna(d));
    case 'titulo': return 'Mudou o título de ' + q(a) + ' para ' + q(d);
    case 'descricao': return d ? (a ? 'Editou a descrição' : 'Adicionou a descrição') : 'Removeu a descrição';
    case 'tipo': return 'Mudou o tipo de ' + esc(KB_NOMES_TIPOS[a] || a) + ' para ' + esc(KB_NOMES_TIPOS[d] || d);
    case 'prioridade': return 'Mudou a prioridade de ' + esc(KB_PRIORIDADES[a] || a) + ' para ' + esc(KB_PRIORIDADES[d] || d);
    case 'etiquetas': return !d ? 'Removeu as etiquetas' : !a ? 'Adicionou as etiquetas ' + esc(lista(d)) : 'Mudou as etiquetas de ' + esc(lista(a)) + ' para ' + esc(lista(d));
    case 'responsavel': return d ? 'Atribuiu a ' + esc(kbNomePessoa(d)) : 'Removeu o responsável' + (a ? ' (' + esc(kbNomePessoa(a)) + ')' : '');
    case 'pai': return d ? 'Ligou ao pai ' + esc(d) : 'Removeu o pai' + (a ? ' ' + esc(a) : '');
    case 'prazo': return d ? 'Mudou o prazo para ' + esc(kbDia(d)) : 'Removeu o prazo';
    case 'ligacao': return (d ? 'Adicionou a ligação: ' : 'Removeu a ligação: ') + esc(kbLigacaoEmTexto(d || a));
    case 'anexo': return d ? 'Adicionou o anexo ' + q(d) : 'Removeu o anexo ' + q(a);
    case 'origem': return 'A origem passou de ' + esc(kbNomeOrigem(a)) + ' a ' + esc(kbNomeOrigem(d));
    case 'removido': return 'Removeu o cartão';
    case 'reposto': return 'Repôs o cartão';
    default: return 'Mudou ' + esc(h.campo || 'o cartão') + (d ? ' para ' + q(d) : '');
  }
}

// Uma ligação do histórico ('bloqueia KAN-5') dita por extenso: «bloqueia KAN-5», «é bloqueado por KAN-5».
// Recebe: t — o texto gravado (o tipo e a chave).
// Devolve: o texto (por escapar).
function kbLigacaoEmTexto(t) {
  var m = /^(bloqueia|bloqueado|relaciona)\s+(.+)$/.exec(String(t || ''));
  return m ? KB_LIGACOES[m[1]].toLowerCase() + ' ' + m[2] : String(t || '');
}

/* ------------------------- o que se faz no cartão ------------------------ */

/* Uma opção de um ⋯ do kanban, como as dos menus da app: o ícone e o
   rótulo, e o que remove a vermelho.
   Recebe: acao — a ação (kb…); chave; icone — o nome do desenho; rotulo; perigo (opcional) — true para o vermelho.
   Devolve: o HTML. */
function kbOpcaoHtml(acao, chave, icone, rotulo, perigo) {
  return '<button type="button" class="btn lista kb-opcao' + (perigo ? ' texto-perigo' : '') + '"' + comAcao(acao, [chave]) + '>' +
    ic(icone, 'i-sm') + '<span class="kb-opcao-txt">' + rotulo + '</span></button>';
}
/* O título da janela de um ⋯: a chave e o título do cartão. O espaço antes
   do ponto não parte, para a chave nunca ficar sozinha no fim da linha.
   Recebe: chave; titulo.
   Devolve: o texto (por escapar: o kbJanela escapa-o). */
function kbTituloOpcoes(chave, titulo) {
  return chave + (titulo ? ' · ' + titulo : '');
}
/* O ⋯ de um cartão no quadro: as ações dele numa lista, cada uma com o
   ícone e o rótulo; Remover, a vermelho, só ao master.
   Recebe: chave.
   Devolve: nada — abre a janela. */
function kbMenuCartao(chave) {
  var c = kbCartao(chave);
  if (!c) return;
  kbJanela(kbTituloOpcoes(chave, c.titulo), '<div class="kb-opcoes">' + kbOpcaoHtml('kbAbrir', chave, 'kbAbrirCartao', 'Abrir o cartão') +
    kbOpcaoHtml('kbMoverPara', chave, 'kbMover', 'Mover para…') + kbOpcaoHtml('kbEditar', chave, 'kbEditar', 'Editar') +
    kbOpcaoHtml('kbCopiar', chave, 'kbCopiar', 'Copiar a ligação') +
    (kbEu().master ? kbOpcaoHtml('kbRemover', chave, 'kbRemover', 'Remover', true) : '') + '</div>', { foco: '.kb-opcao' });
}
/* O ⋯ do cartão aberto: Editar e, ao master, Remover (Mover para… e Copiar
   a ligação estão à vista no painel).
   Recebe: chave.
   Devolve: nada — abre a janela. */
function kbMenuPainel(chave) {
  var c = (kbDetalhe && kbDetalhe.cartao && kbDetalhe.cartao.chave === chave) ? kbDetalhe.cartao : kbCartao(chave);
  kbJanela(kbTituloOpcoes(chave, c && c.titulo), '<div class="kb-opcoes">' + kbOpcaoHtml('kbEditar', chave, 'kbEditar', 'Editar') +
    (kbEu().master ? kbOpcaoHtml('kbRemover', chave, 'kbRemover', 'Remover', true) : '') + '</div>', { foco: '.kb-opcao' });
}
/* Abre o formulário de editar o cartão (com a descrição, que só o detalhe traz).
   Recebe: chave.
   Devolve: nada. */
function kbEditar(chave) {
  if (kbDetalhe && kbDetalhe.cartao && kbDetalhe.cartao.chave === chave) { kbFormCartao('editar', kbDetalhe.cartao); return; }
  pedir(kbRota(chave)).then(function (d) { kbFormCartao('editar', d.cartao); })
    .catch(function (e) { avisar(e.message || 'Não deu para abrir o cartão.', 'erro'); });
}
/* «Adicionar subtarefa» (ou, num épico, um cartão para ele).
   Recebe: chave — o pai.
   Devolve: nada — abre o formulário com o pai escrito. */
function kbNovoSub(chave) {
  var pai = (kbDetalhe && kbDetalhe.cartao && kbDetalhe.cartao.chave === chave) ? kbDetalhe.cartao : kbCartao(chave);
  kbFormCartao('criar', null, { pai: chave, tipo: pai && pai.tipo === 'epico' ? 'tarefa' : 'subtarefa', coluna_id: 'a-fazer' });
}
/* Copia a ligação do cartão (/equipa#kanban/KAN-N) e diz se deu.
   Recebe: chave.
   Devolve: nada. */
function kbCopiar(chave) {
  var url = location.origin + '/equipa#kanban/' + chave;
  if (!navigator.clipboard || !navigator.clipboard.writeText) { avisar('Este browser não deixa copiar: ' + url, 'erro'); return; }
  navigator.clipboard.writeText(url).then(function () { avisar('Ligação de ' + chave + ' copiada.'); },
    function () { avisar('Não deu para copiar: ' + url, 'erro'); });
}
/* Remove um cartão (só o master): sai logo do quadro, e o aviso traz o Anular.
   Recebe: chave.
   Devolve: nada. */
function kbRemover(chave) {
  if (!kbEu().master) return;
  pedir(kbRota(chave), { method: 'DELETE' }).then(function () {
    if (kbAberto === chave) kbFechar();
    if (kbEstado) kbEstado.cartoes = kbEstado.cartoes.filter(function (c) { return c.chave !== chave; });
    kbPintarQuadro(); kbPintarChips();
    kbAvisarComAnular('Cartão ' + chave + ' removido.', chave);
    kbRecarregar();
  }).catch(function (e) { avisar(e.message || 'Não deu para remover.', 'erro'); });
}
/* O aviso de baixo com o Anular (o avisar do guião só tem o fechar).
   Recebe: texto; chave — o cartão a repor (ou o rascunho); acao (opcional)
   — a ação do Anular ('kbRepor', a de omissão, 'kbRascunhoRepor' ou
   'kbDecisaoAnular'); arg2 (opcional) — o segundo valor da ação (a coluna
   para onde o Anular de uma decisão devolve o cartão).
   Devolve: nada. */
function kbAvisarComAnular(texto, chave, acao, arg2) {
  var a = el('aviso');
  if (!a) { avisar(texto); return; }
  var n = typeof avisoN === 'number' ? ++avisoN : 0;
  a.className = 'eq-toast on';
  a.innerHTML = '<span class="eq-toast-txt">' + esc(texto) + '</span><button type="button" class="kb-anular"' + comAcao(acao || 'kbRepor', arg2 ? [chave, arg2] : [chave]) + '>Anular</button>' +
    '<button type="button" class="eq-toast-x" aria-label="Fechar o aviso"' + comAcao('fecharAviso') + '>' + ic('fechar', 'i-sm') + '</button>';
  setTimeout(function () { if (typeof avisoN !== 'number' || n === avisoN) a.className = 'eq-toast'; }, 10000);
}
/* O Anular de um cartão removido.
   Recebe: chave.
   Devolve: nada. */
function kbRepor(chave) {
  var a = el('aviso');
  if (a) a.className = 'eq-toast';
  enviar(kbRota(chave, '/repor')).then(function () { avisar('Cartão ' + chave + ' reposto.'); kbRecarregar(); })
    .catch(function (e) { avisar(e.message || 'Não deu para repor.', 'erro'); });
}
/* Abre o pedido de onde veio o cartão, na secção Pedidos (a lista e, ao
   lado, o pedido: o ir do guião pinta a lista e só depois o verPedido, para
   uma resposta não tapar a outra). A folha do cartão sai já, sem animar, e
   solta a página antes de o ir a levar ao cimo.
   Recebe: id — o id do pedido.
   Devolve: nada. */
function kbAbrirPedido(id) {
  if (!id) return;
  kbAberto = ''; kbDetalhe = null; kbVezCartao++;
  kbCartaoLimpar();
  ir('pedidos', String(id));
}
/* Comenta no cartão aberto.
   Recebe: chave.
   Devolve: nada. */
function kbComentar(chave) {
  var t = el('kbComentario'), texto = t ? String(t.value || '').trim() : '';
  if (!texto) { marcarErro('kbComentario', 'Escreve o comentário.'); if (t && t.focus) t.focus(); return; }
  marcarErro('kbComentario', '');
  var aqui = kbDetalhe && kbDetalhe.cartao && kbDetalhe.cartao.chave === chave ? kbDetalhe.cartao : kbCartao(chave);
  var antes = aqui ? aqui.coluna_id : '';
  enviar(kbRota(chave, '/comentarios'), { texto: texto }).then(function (j) {
    // o servidor diz onde o cartão ficou: um comentário em Human Tests devolve-o (rotas/kanban.js:comentar)
    var depois = j && j.coluna_id;
    avisar('Comentário adicionado.' + (depois && antes && depois !== antes
      ? ' O cartão ' + (antes === KB_A_DECIDIR ? 'voltou a ' : 'passou para ') + kbNomeColuna(depois) + '.' : ''));
    if (kbAberto === chave) kbAbrir(chave, false);
    kbRecarregar();
  }).catch(function (e) { marcarErro('kbComentario', e.message || 'Não deu para comentar.'); });
}
/* Decide um cartão: leva-o ao topo de uma coluna pelo mesmo caminho do
   «Mover para…» (kbMover: logo no ecrã, e de volta se o servidor recusar),
   e o aviso traz o Anular, que o devolve à coluna de onde saiu. Sem o cartão
   no quadro (ainda a carregar), vai direto ao servidor.
   Recebe: chave; para — o id da coluna (KB_STAGING ou KB_ADIADO); frase — o
   aviso de quando correu bem; falha — o de quando falhou sem frase do servidor.
   Devolve: nada. */
function kbDecidir(chave, para, frase, falha) {
  var aqui = kbCartao(chave) || (kbDetalhe && kbDetalhe.cartao && kbDetalhe.cartao.chave === chave ? kbDetalhe.cartao : null);
  var de = aqui && aqui.coluna_id ? aqui.coluna_id : KB_A_DECIDIR;
  var feito = function () { kbAvisarComAnular(frase, chave, 'kbDecisaoAnular', de); };
  if (kbCartao(chave)) { kbMover(chave, para, 0, null, feito); return; }
  enviar(kbRota(chave, '/mover'), { coluna_id: para, indice: 0 }).then(function () {
    feito();
    kbRecarregar();
    if (kbAberto === chave) kbAbrir(chave, false);
  }, function (e) { avisar((e && e.message) || falha, 'erro'); });
}
/* «Enviar para produção» (de Human Tests ou de Adiado): o cartão vai a
   Staging, e vai no próximo promove.
   Recebe: chave.
   Devolve: nada. */
function kbEnviarProducao(chave) {
  kbDecidir(chave, KB_STAGING, chave + ' vai no próximo promove: está em ' + kbNomeColuna(KB_STAGING) + '.', 'Não deu para enviar o cartão para produção.');
}
/* «Adiar a produção» (de Human Tests): o cartão vai a Adiado — resolvido,
   fica no dev até alguém o enviar para produção.
   Recebe: chave.
   Devolve: nada. */
function kbAdiarProducao(chave) {
  kbDecidir(chave, KB_ADIADO, chave + ' fica no dev: está em ' + kbNomeColuna(KB_ADIADO) + '.', 'Não deu para adiar a produção do cartão.');
}
/* O Anular de uma decisão: o cartão volta ao topo da coluna de onde saiu
   (Human Tests, ou Adiado no Enviar de um adiado).
   Recebe: chave; de — o id dessa coluna (Human Tests, se não vier).
   Devolve: nada. */
function kbDecisaoAnular(chave, de) {
  var a = el('aviso');
  if (a) a.className = 'eq-toast';
  kbMover(chave, de || KB_A_DECIDIR, 0);
}
/* O Comentar da barra de decidir: leva à caixa do comentário (no meio do
   painel) e põe lá o foco, para escrever o que está mal.
   Devolve: nada. */
function kbIrComentar() {
  var t = el('kbComentario');
  if (!t) return;
  if (t.scrollIntoView) t.scrollIntoView({ block: 'center', behavior: kbReduzido() ? 'auto' : 'smooth' });
  if (t.focus) t.focus({ preventScroll: true });
}
// Um comentário do cartão aberto pelo id.
// Recebe: id.
// Devolve: o comentário, ou null.
function kbComentario(id) {
  var cs = (kbDetalhe && kbDetalhe.comentarios) || [];
  for (var i = 0; i < cs.length; i++) if (String(cs[i].id) === String(id)) return cs[i];
  return null;
}
/* Edita um comentário teu.
   Recebe: id — o id do comentário.
   Devolve: nada — abre a janela. */
function kbComentarioEditar(id) {
  var x = kbComentario(id), chave = kbAberto;
  if (!x) return;
  kbJanela('Editar o comentário', kbCampoHtml('kbF-comentario', 'Comentário', true, 'area', x.texto, '', 8000), {
    foco: '#kbF-comentario',
    aoConfirmar: function () {
      var t = el('kbF-comentario'), texto = t ? String(t.value || '').trim() : '';
      if (!texto) { marcarErro('kbF-comentario', 'Escreve o comentário.'); return false; }
      return pedir('/api/equipa/kanban/comentarios/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: texto }) })
        .then(function () { avisar('Comentário guardado.'); if (kbAberto === chave) kbAbrir(chave, false); });
    },
  });
}
/* Remove um comentário teu (não volta: pergunta antes, na janela).
   Recebe: id — o id do comentário.
   Devolve: nada. */
function kbComentarioRemover(id) {
  var chave = kbAberto;
  kbJanela('Remover o comentário?', '', {
    texto: 'O comentário sai do cartão e não volta.', botao: 'Remover', perigo: true,
    aoConfirmar: function () {
      return pedir('/api/equipa/kanban/comentarios/' + encodeURIComponent(id), { method: 'DELETE' })
        .then(function () { avisar('Comentário removido.'); if (kbAberto === chave) kbAbrir(chave, false); kbRecarregar(); });
    },
  });
}
/* Adiciona uma ligação a outro cartão: o tipo e a chave dele.
   Recebe: chave — o cartão aberto.
   Devolve: nada — abre a janela. */
function kbLigar(chave) {
  var tipos = Object.keys(KB_LIGACOES).map(function (t) { return [t, KB_LIGACOES[t]]; });
  kbJanela('Adicionar ligação a ' + chave, kbGrupoHtml('kbF-ligtipo', 'Este cartão', true, tipos, 'relaciona') +
    kbCampoHtml('kbF-ligchave', 'Outro cartão', true, 'text', '', 'Ex: KAN-12', 20), {
    botao: 'Adicionar', foco: '#kbF-ligchave',
    aoConfirmar: function () {
      var tipo = kbEscolhido('kbF-ligtipo'), txt = valorDe('kbF-ligchave'), outra = kbChave(txt);
      var erro = !txt ? 'Escreve a chave do outro cartão.' : !outra ? 'Escreve a chave como KAN-12.' : outra === chave ? 'Um cartão não se liga a si mesmo.' : '';
      marcarErro('kbF-ligchave', erro);
      if (erro) return false;
      return enviar(kbRota(chave, '/ligacoes'), { tipo: tipo || 'relaciona', chave: outra }).then(function () {
        avisar('Ligação adicionada.');
        if (kbAberto === chave) kbAbrir(chave, false);
        kbRecarregar();
      }, function (e) { var x = new Error(e.message || 'Não deu.'); x.campo = 'kbF-ligchave'; throw x; });
    },
  });
}
/* Remove uma ligação (pequena e refaz-se num instante: sem pergunta).
   Recebe: id — o id da ligação.
   Devolve: nada. */
function kbLigacaoRemover(id) {
  var chave = kbAberto;
  pedir('/api/equipa/kanban/ligacoes/' + encodeURIComponent(id), { method: 'DELETE' }).then(function () {
    avisar('Ligação removida.');
    if (kbAberto === chave) kbAbrir(chave, false);
    kbRecarregar();
  }).catch(function (e) { avisar(e.message || 'Não deu para remover a ligação.', 'erro'); });
}
// O ficheiro escolhido é de um tipo que pode ir (pela extensão ou pelo tipo que o browser diz)? Quem decide é o servidor, pelos bytes.
// Recebe: f — o File.
// Devolve: true quando vale a pena enviá-lo.
function kbAnexoPodeIr(f) {
  return /\.(png|jpe?g|webp|pdf|docx|xlsx|pptx|txt|log|csv)$/i.test(String(f.name || '')) || /^(image\/(png|jpeg|webp)|application\/pdf)$/.test(f.type || '');
}
/* Envia o ficheiro escolhido como anexo do cartão (imagem, PDF, Word, Excel,
   PowerPoint, texto ou CSV, até 10 MB). Confere aqui o que dá para conferir;
   o servidor reconhece-o pelos bytes e recusa o resto (415, 413), e o erro,
   venha de onde vier, diz-se por baixo do botão (kbAnexoCampoErro).
   Recebe: chave; campo — o input type=file.
   Devolve: nada. */
function kbAnexar(chave, campo) {
  var f = campo && campo.files && campo.files[0], estado = el('kbAnexoEstado');
  if (!f) return;
  var diz = function (t) { if (estado) estado.textContent = t; };
  var recusa = function (t) { diz(''); marcarErro('kbAnexoCampo', t); if (campo) campo.value = ''; };
  marcarErro('kbAnexoCampo', '');
  if (!kbAnexoPodeIr(f)) return recusa('Esse ficheiro não entra: só imagens (PNG, JPEG, WebP), PDF, Word, Excel, PowerPoint, texto ou CSV.');
  if (f.size > KB_ANEXO_MAX) return recusa('O ficheiro tem mais de 10 MB.');
  diz('A enviar ' + f.name + '…');
  pedir(kbRota(chave, '/anexos'), { method: 'PUT', headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Nome': encodeURIComponent(f.name) }, body: f }).then(function () {
    avisar('Anexo adicionado.');
    if (kbAberto === chave) kbAbrir(chave, false);
    kbRecarregar();
  }).catch(function (e) { recusa(e.message || 'Não deu para enviar o ficheiro.'); });
}
/* Remove um anexo (não volta: pergunta antes, na janela).
   Recebe: id — o id do anexo.
   Devolve: nada. */
function kbAnexoRemover(id) {
  var chave = kbAberto;
  kbJanela('Remover o anexo?', '', {
    texto: 'O ficheiro sai do cartão e não volta.', botao: 'Remover', perigo: true,
    aoConfirmar: function () {
      return pedir('/api/equipa/kanban/anexos/' + encodeURIComponent(id), { method: 'DELETE' })
        .then(function () { avisar('Anexo removido.'); if (kbAberto === chave) kbAbrir(chave, false); kbRecarregar(); });
    },
  });
}

/* -------------------- as ações do quadro e do cartão -------------------- */

ACOES.kbAbrir = function (d, alvo) { if (kbDepoisDeArrastar()) return; kbSairDaJanela(alvo); kbAbrir(d.arg, true); };
ACOES.kbFechar = function () { kbFechar(); };
ACOES.kbTentar = function (d) { verKanban(d.arg || ''); };
ACOES.kbMenuCartao = function (d) { if (!kbDepoisDeArrastar()) kbMenuCartao(d.arg); };
ACOES.kbMenuPainel = function (d) { kbMenuPainel(d.arg); };
ACOES.kbMoverPara = function (d) { if (!kbDepoisDeArrastar()) kbMoverPara(d.arg); };
ACOES.kbEditar = function (d, alvo) { kbSairDaJanela(alvo); kbEditar(d.arg); };
ACOES.kbCopiar = function (d, alvo) { kbSairDaJanela(alvo); kbCopiar(d.arg); };
ACOES.kbRemover = function (d, alvo) { kbSairDaJanela(alvo); kbRemover(d.arg); };
ACOES.kbRepor = function (d) { kbRepor(d.arg); };
ACOES.kbNovoSub = function (d) { kbNovoSub(d.arg); };
ACOES.kbVerColuna = function (d) { kbVerColuna(d.arg); };
ACOES.kbComentar = function (d) { kbComentar(d.arg); };
ACOES.kbEnviarProducao = function (d) { kbEnviarProducao(d.arg); };
ACOES.kbAdiarProducao = function (d) { kbAdiarProducao(d.arg); };
ACOES.kbDecisaoAnular = function (d) { kbDecisaoAnular(d.arg, d.arg2); };
ACOES.kbIrComentar = function () { kbIrComentar(); };
ACOES.kbComentarioEditar = function (d) { kbComentarioEditar(d.arg); };
ACOES.kbComentarioRemover = function (d) { kbComentarioRemover(d.arg); };
ACOES.kbLigar = function (d) { kbLigar(d.arg); };
ACOES.kbLigacaoRemover = function (d) { kbLigacaoRemover(d.arg); };
ACOES.kbAnexar = function (d, alvo) { kbAnexar(d.arg, alvo); };
ACOES.kbAnexoRemover = function (d) { kbAnexoRemover(d.arg); };
ACOES.kbAbrirPedido = function (d) { kbAbrirPedido(d.arg); };

/* Os ouvintes do quadro, ao lado dos três do guião: o Esc que fecha o cartão,
   o redimensionar que volta a medir o quadro e o endereço que sai do kanban
   (o voltar atrás) com a folha do cartão aberta, que a larga e solta a
   página (o ir do guião já pintou a outra secção por cima). Cada um sai logo
   quando o kanban não está no ecrã. Os do arrasto e da pesquisa vivem nos
   módulos deles. */
window.addEventListener('hashchange', function () {
  if (!kbCartaoAberto) return;
  var h = '';
  try { h = String(location.hash || ''); } catch (e) { /* fica vazio */ }
  if (el('kbCartao') && /^#kanban(\/|$)/.test(h)) return;
  kbAberto = ''; kbDetalhe = null; kbVezCartao++;
  kbCartaoLimpar();
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape' || !kbAberto || kbArr || !el('kbPainel')) return;
  var d = el('dialogo'), a = document.activeElement;
  if (d && d.open) return;
  // um comentário a meio não se perde com o Esc: o primeiro só sai do campo
  if (a && a.id === 'kbComentario' && String(a.value || '').trim()) { a.blur(); return; }
  kbFechar();
});
window.addEventListener('resize', function () { if (el('kbVista')) kbMedirTopo(); });
`;

// o guião inteiro, como o /equipa/kanban.js o serve: os quatro pedaços por ordem
export const GUIAO_KANBAN = GUIAO_KB_QUADRO + GUIAO_KB_FILTROS + GUIAO_KB_ARRASTO + GUIAO_KB_JANELA;

/* Os estilos do kanban, servidos em /equipa/kanban.css (público, como o
   estilos.css: são só regras). Vivem por cima do CSS_EQUIPA e usam os
   tokens dele (--card, --line, --accent, --rapido, --curva…) sem redeclarar
   o :root; todas as classes começam por kb-. A barra de baixo do back office
   ocupa --eq-barra em baixo, abaixo dos 900px: nada daqui fica por baixo
   dela. Os estados (o cartão aberto, a coluna de destino, a coluna escolhida
   no segmentado, o cartão no ar) dizem-se também na cor da frente — contorno
   e letra —, porque o Samsung escurece os fundos à força. Os :hover vivem
   atrás de (hover:hover) and (pointer:fine). */
const CSS_KB_QUADRO = `/* ---- o segmentado das colunas (só no telemóvel) ---- */
.kb-seg{display:none}

/* ---- o quadro: as colunas lado a lado, a rolagem de lado é dele ---- */
.kb-vista{display:flex;gap:16px;align-items:flex-start;min-width:0}
.kb-quadro{position:relative;flex:1 1 auto;min-width:0;display:flex;gap:12px;align-items:flex-start;overflow-x:auto;overflow-y:hidden;
  overscroll-behavior-x:contain;padding:2px 2px 10px;scrollbar-width:thin}
.kb-col{flex:0 0 288px;display:flex;flex-direction:column;min-width:0;background:var(--chip);border:1px solid var(--line);border-radius:16px;
  max-height:calc(100vh - var(--kb-topo, 260px) - 28px);max-height:calc(100dvh - var(--kb-topo, 260px) - 28px);min-height:220px;
  transition:border-color var(--rapido) var(--curva),background-color var(--rapido) var(--curva)}
.kb-col.kb-alvo{border-color:var(--accent);background:var(--accent-soft);box-shadow:0 0 0 1px var(--accent)}
.kb-col-cab{display:flex;align-items:center;gap:8px;padding:12px 14px 8px}
.kb-col-nome{font-family:var(--letra);font-size:13px;font-weight:650;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);min-width:0;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kb-col-n{flex:none;min-width:22px;height:22px;padding:0 7px;border-radius:999px;background:var(--card);border:1px solid var(--line);color:var(--muted);
  font-size:12px;font-weight:650;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}
.kb-col-marca{flex:none;display:inline-flex;color:var(--in);margin-left:auto}
.kb-col-lista{flex:1 1 auto;min-height:48px;overflow-y:auto;overscroll-behavior-y:contain;padding:2px 8px 6px;display:flex;flex-direction:column;gap:8px}
.kb-col-vazio{color:var(--faint);font-size:13px;padding:14px 8px;text-align:center;border:1px dashed var(--line2);border-radius:12px}
/* a coluna sem cartão nenhum: o vazio é o botão de adicionar, no sítio onde o cartão ficaria */
.kb-col-vazio-mais{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:88px;margin:0;background:transparent;
  color:var(--accent-text);font:inherit;font-size:14px;font-weight:600;cursor:pointer;
  transition:background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
.kb-col-vazio-mais .i{color:var(--accent)}
.kb-col-vazio-mais:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.kb-col-vazio-mais:active{background:var(--press);border-color:var(--accent)}
.kb-col-lista:has(.kb-lugar) .kb-col-vazio{display:none}
.kb-col-pe{padding:4px 8px 8px}
.kb-col-mais{width:100%;justify-content:flex-start;color:var(--muted)}

/* ---- o cartão ---- */
.kb-cartao{position:relative;display:flex;flex-direction:column;gap:8px;padding:10px 12px 12px;background:var(--card);border:1px solid var(--line);
  border-radius:12px;box-shadow:0 1px 2px color-mix(in srgb,var(--ink) 8%,transparent);user-select:none;-webkit-user-select:none;cursor:grab;
  transition:border-color var(--rapido) var(--curva),box-shadow var(--rapido) var(--curva),background-color var(--rapido) var(--curva)}
/* o dedo (ou o rato) a premir o cartão: o fundo do premido e o contorno mais forte */
.kb-cartao:has(.kb-abrir:active){background:var(--press);border-color:var(--line2)}
.kb-cartao.kb-aberto{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.kb-cartao.kb-bloq{box-shadow:inset 3px 0 0 var(--danger)}
.kb-cartao.kb-bloq.kb-aberto{box-shadow:inset 3px 0 0 var(--danger),0 0 0 1px var(--accent)}
.kb-c-topo{display:flex;align-items:center;gap:6px;min-height:28px}
.kb-tipo{display:inline-flex;flex:none}
.kb-t-epico{color:var(--warn)}
.kb-t-historia{color:var(--in)}
.kb-t-tarefa{color:var(--accent)}
.kb-t-subtarefa{color:var(--accent-text)}
.kb-t-erro{color:var(--danger)}
.kb-chave{font-size:12.5px;font-weight:600;color:var(--muted);letter-spacing:.01em}
.kb-prio{display:inline-flex}
/* o selo: o ícone e a palavra, na cor da prioridade na letra e no contorno (sem fundo, que o escuro forçado apagava) */
.kb-prio-selo{flex:none;align-items:center;gap:3px;height:22px;padding:0 7px 0 4px;border:1px solid currentColor;border-radius:6px;
  font-size:11.5px;font-weight:650;line-height:1;white-space:nowrap}
.kb-prio-selo .i{width:14px;height:14px}
.kb-p1{color:var(--danger)}
.kb-p2{color:var(--warn)}
.kb-p3{color:var(--faint)}
.kb-p4{color:var(--accent)}
.kb-p5{color:var(--muted)}
.kb-pega,.kb-mais{position:relative;z-index:2;flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;height:28px;
  margin:-4px -6px -4px 0;padding:0;border:0;border-radius:8px;background:transparent;color:var(--faint);cursor:pointer}
/* a pega e o ⋯ encostados à direita (com rato não há pega: o ⋯ encosta-se sozinho, no portão de baixo) */
.kb-c-topo .kb-pega{margin-left:auto}
.kb-pega{touch-action:none;cursor:grab}
.kb-pega .i,.kb-mais .i{stroke-width:2.8}
.kb-pega:focus-visible,.kb-mais:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.kb-pega:active,.kb-mais:active{background:var(--press);color:var(--ink)}
.kb-c-tit{margin:0;font-size:14.5px;font-weight:550;line-height:1.35;overflow-wrap:anywhere}
.kb-abrir{all:unset;display:inline;cursor:pointer;color:var(--ink)}
.kb-abrir::after{content:'';position:absolute;inset:0;z-index:1;border-radius:12px}
.kb-abrir:focus-visible::after{outline:2px solid var(--accent);outline-offset:2px}
.kb-c-marcas{display:flex;flex-wrap:wrap;gap:4px}
.kb-etq{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:6px;font-size:11.5px;font-weight:600;background:var(--chip);
  color:var(--muted);border:1px solid var(--line);white-space:nowrap}
.kb-pai{display:inline-flex;align-items:center;gap:4px;height:20px;max-width:100%;padding:0 7px;border-radius:6px;font-size:11.5px;font-weight:650;
  background:var(--tint);color:var(--muted);border:1px solid var(--line2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kb-pai-epico{background:var(--warn-soft);color:var(--warn);border-color:color-mix(in srgb,var(--warn) 40%,transparent)}
.kb-pai .i{width:13px;height:13px}
.kb-c-pe{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;color:var(--muted);font-size:12.5px}
.kb-cont{display:inline-flex;align-items:center;gap:4px}
.kb-cont .i{width:15px;height:15px}
.kb-prazo.kb-atrasado{color:var(--danger);font-weight:650}
.kb-bloq-selo{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 6px;border-radius:6px;background:var(--danger-soft);color:var(--danger);
  border:1px solid currentColor;font-size:11.5px;font-weight:650}
.kb-bloq-selo .i{width:13px;height:13px}
.kb-barra{width:44px;height:6px;border:0;border-radius:3px;background:var(--line);overflow:hidden;-webkit-appearance:none;appearance:none;color:var(--in)}
.kb-barra::-webkit-progress-bar{background:var(--line);border-radius:3px}
.kb-barra::-webkit-progress-value{background:var(--in);border-radius:3px}
.kb-barra::-moz-progress-bar{background:var(--in);border-radius:3px}
.kb-barra-larga{width:100%;height:8px}
.kb-avatar{margin-left:auto;width:26px;height:26px;border-radius:50%;background:var(--accent-soft);color:var(--accent-text);border:1px solid var(--accent);
  display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex:none}

/* ---- o contentor de um pai virtual (kbContentorHtml): o cabeçalho do pai e o contorno à volta dos
   subtickets dele nesta coluna. Os cartões continuam irmãos na lista (o arrasto leva-os um a um): o
   contorno é o ::before de cada um, que se estica pelo vão de 8px de cima até ao de baixo, e o do
   último fecha-o. Tudo na cor da frente (contorno e letra do realce): o escuro forçado do Samsung
   apaga os fundos, e é a frente que distingue o contentor das linhas ---- */
.kb-grupo-cab{position:relative;display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin:2px 0 0;padding:6px 12px;box-sizing:border-box;
  border:1px solid var(--accent);border-bottom:0;border-radius:14px 14px 0 0;background:var(--accent-soft);color:var(--accent-text);
  font:inherit;font-size:13.5px;font-weight:650;text-align:left;cursor:pointer;transition:background-color var(--rapido) var(--curva)}
.kb-grupo-cab:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.kb-grupo-cab:active{background:var(--press)}
.kb-grupo-cab.kb-aberto{box-shadow:inset 0 3px 0 var(--accent)}
.kb-grupo-chave{flex:none;font-size:12.5px;letter-spacing:.01em}
.kb-grupo-tit{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ink);font-weight:600}
.kb-grupo-n{flex:none;min-width:22px;height:22px;padding:0 7px;border-radius:999px;border:1px solid currentColor;font-size:12px;
  display:inline-flex;align-items:center;justify-content:center}
.kb-no-grupo{margin:0 8px}
.kb-no-grupo::before{content:'';position:absolute;left:-9px;right:-9px;top:-9px;bottom:-1px;border:solid var(--accent);border-width:0 1px;pointer-events:none}
.kb-grupo-fim{margin-bottom:8px}
.kb-grupo-fim::before{bottom:-9px;border-bottom-width:1px;border-radius:0 0 14px 14px}
.kb-no-grupo.kb-no-ar::before{display:none}

/* ---- o cartão aberto: a folha das janelas do kanban (dialog#kbCartao) ----
   A moldura é a do kbJanela (a classe kb-dlg, no CSS da janela): o fundo, o
   contorno, o raio, a sombra, o cabeçalho com a barra, o corpo que rola e o
   pé fixo; abaixo dos 520px, a folha de baixo que se arrasta e cresce. O
   dialog não é modal (show, não showModal): as janelas do kanban abrem por
   cima dele e o aviso de baixo, com o Anular, fica à vista. Por isso não tem
   ::backdrop: o #kbPainel cobre o ecrã acima da barra de baixo e do cabeçalho
   (z-index 50; o aviso, 60, fica por cima), e o véu é o ::before dele, que
   segue o --kb-veu do arrastar e entra e sai com a folha. Centrada, é mais
   larga do que as outras janelas (tem os campos, os comentários e o
   histórico) e tem uma altura mínima, para a espera não abrir uma tira. */
.kb-painel-sitio:empty{display:none}
.kb-painel-sitio{position:fixed;inset:0;z-index:50}
.kb-painel-sitio::before{content:"";position:absolute;inset:0;background:var(--veu);opacity:var(--kb-veu,1);
  animation:kbVeuEntra var(--medio) var(--curva-entra)}
.kb-painel-sitio:has(>.kb-volta)::before{transition:opacity var(--medio) var(--curva-entra)}
.kb-painel-sitio:has(>.kb-sai)::before{animation:kbVeuSai var(--medio) var(--curva) both}
dialog.janela.kb-cartao-dlg{position:fixed;top:0;bottom:0;left:0;right:0;margin:auto;width:600px;height:fit-content;
  min-height:min(420px,calc(100dvh - 32px))}
.kb-p-cab{display:flex;align-items:flex-start;gap:8px}
.kb-p-cab-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.kb-p-chave{margin:0;display:flex;align-items:center;gap:6px;color:var(--muted);font-size:13px;font-weight:600}
.kb-p-tit{overflow-wrap:anywhere}
.kb-p-tit:focus{outline:0}
.kb-p-tit:focus-visible{outline:2px solid var(--accent);outline-offset:4px;border-radius:4px}
/* Mover para… e Copiar a ligação: uma linha, as duas com o mesmo peso */
.kb-p-acoes{display:flex;gap:8px}
.kb-p-acoes .btn{flex:1 1 0;min-width:0;padding:0 10px;white-space:nowrap}
.kb-p-mais{flex:none;margin:-6px -8px -6px 0;color:var(--ink)}
.kb-p-mais .i{stroke-width:2.8}
/* as opções dos ⋯ e do Mover para: o rótulo a encher, a contagem à direita, o Remover todo a vermelho */
.kb-opcao-txt{flex:1;min-width:0}
.kb-opcao-n{flex:none}
.kb-opcao.texto-perigo .i{color:currentColor}
.kb-campos{margin:0;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:12px;padding:2px 14px}
.kb-kv{display:flex;gap:12px;padding:9px 0;border-top:1px solid var(--line);font-size:14px;align-items:baseline}
.kb-kv:first-child{border-top:0}
.kb-kv dt{flex:0 0 108px;color:var(--muted)}
.kb-kv dd{flex:1;min-width:0;margin:0;overflow-wrap:anywhere;display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center}
.kb-kv .kb-prio{margin:0;gap:6px;align-items:center}
.kb-prio-txt{color:var(--ink)}
.kb-p-sec{display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.kb-p-sec>h3{display:flex;gap:8px;align-items:baseline}
.kb-p-sec>div,.kb-p-sec>ul,.kb-p-sec>progress{align-self:stretch}
.kb-p-sec>div:last-child{align-self:flex-start}
.kb-texto{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14.5px}
.kb-texto-qa{padding:12px 14px;border-radius:12px;background:var(--chip);font-size:14px}
/* Os passos de um «O que testar» (kbTextoHtml, KAN-159): o começo do bloco e a lista numerada por baixo */
.kb-texto-passos{display:grid;gap:6px;min-width:0}
.kb-texto-passos>p{margin:0}
.kb-passos{margin:0;padding:0 0 0 1.7em;display:grid;gap:4px;min-width:0;overflow-wrap:anywhere;font-size:14.5px;line-height:1.45}
.kb-passos>li{padding-left:2px}
.kb-passos>li::marker{font-weight:650;font-variant-numeric:tabular-nums}
.kb-ligacao{color:var(--accent);text-decoration:underline;text-underline-offset:2px;overflow-wrap:anywhere}
.kb-origem-tit{display:flex;flex-wrap:wrap;gap:6px}
.kb-lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.kb-lista>li+li{border-top:1px solid var(--line)}
.kb-linha{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:8px 12px;border:0;background:transparent;color:var(--ink);
  text-align:left;font-size:14px;cursor:pointer;transition:background-color var(--rapido) var(--curva)}
.kb-linha:focus-visible{outline-offset:-2px}
.kb-linha:active{background:var(--press)}
.kb-linha-tit{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kb-ligacao{display:flex;align-items:center;gap:4px;padding-left:12px}
.kb-ligacao .kb-linha{padding-left:4px}
/* o Remover da ligação não encolhe: a linha a 100% apertava-o para 18px de largura no telemóvel */
.kb-ligacao .so-icone{flex:none}
.kb-lig-tipo{flex:none;max-width:110px}
.kb-anexos{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:10px}
.kb-anexo{position:relative}
.kb-anexo-img{display:block;width:96px;height:96px;border-radius:12px;overflow:hidden;border:1px solid var(--line2);background:var(--chip)}
.kb-anexo-img img{display:block;width:100%;height:100%;object-fit:cover}
.kb-anexo-img:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.kb-anexo-x{position:absolute;top:-10px;right:-10px;background:var(--card);border:1px solid var(--line2);border-radius:999px}
.kb-anexar{position:relative}
.kb-anexar:has(input:focus-visible){outline:2px solid var(--accent);outline-offset:2px}
/* um anexo que não é imagem: um bloco a toda a largura, que descarrega */
.kb-ficheiros{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.kb-ficheiro{display:flex;align-items:center;gap:4px;padding-right:4px;border:1px solid var(--line2);border-radius:12px;background:var(--card)}
.kb-ficheiro-a{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:52px;padding:8px 6px 8px 10px;border-radius:11px;
  color:var(--ink);text-decoration:none;transition:background-color var(--rapido) var(--curva)}
a.kb-ficheiro-a:active{background:var(--press)}
.kb-ficheiro-a:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.kb-ficheiro-ic{flex:none;width:36px;height:36px;border-radius:10px;background:var(--chip);color:var(--muted);display:inline-flex;align-items:center;justify-content:center}
.kb-ficheiro-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.kb-ficheiro-nome{font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kb-ficheiro-meta{font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.kb-ficheiro-x{flex:none}
.kb-coment{align-self:stretch}
.kb-coment-acoes{display:flex;gap:4px;margin:-4px 0 -6px -10px}
.kb-comentar{min-height:84px}
.kb-hist{align-self:stretch}
.kb-hist>summary{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer;list-style:none;border-top:1px solid var(--line);padding-top:6px}
.kb-hist>summary::-webkit-details-marker{display:none}
.kb-hist>summary .st-seta{margin-left:auto;transform:rotate(-90deg);color:var(--muted)}
.kb-hist[open]>summary .st-seta{transform:none}
.kb-hist-lista{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px}
.kb-hist-lista li{display:flex;flex-direction:column;gap:2px;padding-left:12px;border-left:2px solid var(--line2);font-size:14px}
/* a barra de decidir de Human Tests e de Adiado: no pé da folha, por cima do
   «Fechar», sempre à vista (o pé já guarda a zona segura). Em cima, a frase
   do recusar com o Comentar ao lado; em baixo, as duas saídas do aceitar, o
   «Enviar para produção» (o primário) mais largo; quando não cabem lado a
   lado, cada uma na sua linha. Um traço separa-a do «Fechar» */
.kb-p-decidir{display:flex;flex-direction:column;gap:8px;padding-bottom:10px;border-bottom:1px solid var(--line)}
.kb-p-decidir-linha{display:flex;align-items:center;gap:10px}
.kb-p-decidir-linha .kb-p-decidir-txt{flex:1 1 auto;min-width:0}
.kb-p-decidir-linha .kb-p-comentar{flex:none;padding:0 12px}
.kb-p-decidir-txt{margin:0;font-size:13.5px}
.kb-p-decidir-bt{display:flex;flex-wrap:wrap;gap:8px}
.kb-p-decidir-bt .btn{flex:1 1 auto;min-width:0;padding:0 12px;white-space:nowrap}
.kb-p-decidir-bt .kb-p-enviar{flex-grow:2}

/* ---- o Anular no aviso de baixo ---- */
.kb-anular{flex:none;min-height:36px;padding:0 12px;border:1px solid currentColor;border-radius:10px;background:transparent;color:inherit;
  font-weight:650;font-size:14px;cursor:pointer}
.kb-anular:focus-visible{outline:2px solid currentColor;outline-offset:2px}

/* ---- só com rato: o que reage a passar por cima ---- */
@media(hover:hover) and (pointer:fine){
  .kb-cartao:hover{border-color:var(--line2)}
  .kb-cartao.kb-aberto:hover{border-color:var(--accent)}
  .kb-grupo-cab:hover{background:var(--tint)}
  .kb-grupo-cab:active{background:var(--press)}
  .kb-pega:hover,.kb-mais:hover{background:var(--tint);color:var(--ink)}
  .kb-linha:hover{background:var(--tint)}
  .kb-linha:active{background:var(--press)}
  .kb-col-vazio-mais:hover{background:var(--tint);border-color:var(--accent)}
  .kb-col-vazio-mais:active{background:var(--press)}
  .kb-c-topo .kb-mais{margin-left:auto}
  .kb-anular:hover{background:color-mix(in srgb,currentColor 12%,transparent)}
  a.kb-ficheiro-a:hover{background:var(--tint)}
  a.kb-ficheiro-a:active{background:var(--press)}
  .kb-hist>summary:hover .lbl{color:var(--ink)}
  .kb-pega{display:none}
}

/* ---- o telemóvel: uma coluna de cada vez e o segmentado ---- */
@media(max-width:899px){
  .kb-seg{display:flex;gap:6px;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;margin:0 -16px;padding:2px 16px}
  .kb-seg::-webkit-scrollbar{display:none}
  .kb-seg-op{flex:none;display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--line2);
    background:var(--card);color:var(--muted);font-size:14px;font-weight:550;white-space:nowrap;cursor:pointer;
    transition:background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva),color var(--rapido) var(--curva)}
  .kb-seg-op[aria-current="true"]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-text);font-weight:650;
    box-shadow:0 0 0 1px var(--accent)}
  .kb-seg-op:active{background:var(--press);border-color:var(--accent)}
  .kb-seg-n{min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--chip);border:1px solid currentColor;font-size:12px;
    display:inline-flex;align-items:center;justify-content:center}
  .kb-quadro{gap:16px;scroll-snap-type:x mandatory;margin:0 -16px;padding:2px 16px 10px;scroll-padding:0 16px;scrollbar-width:none}
  .kb-quadro::-webkit-scrollbar{display:none}
  .kb-col{flex:0 0 100%;scroll-snap-align:start;scroll-snap-stop:always;
    height:calc(100vh - var(--kb-topo, 300px) - var(--eq-barra, 0px) - 18px);height:calc(100dvh - var(--kb-topo, 300px) - var(--eq-barra, 0px) - 18px);
    max-height:none;min-height:340px}
  .kb-kv dt{flex-basis:96px}
}
/* a folha do cartão no telemóvel abre com metade do ecrã, pelo menos (a espera não é uma tira) */
@media(max-width:520px){
  dialog.janela.kb-cartao-dlg{min-height:50vh;min-height:50dvh}
}

/* o dedo precisa de 44px */
@media(pointer:coarse){
  .kb-pega,.kb-mais{width:44px;height:44px;margin:-10px -8px -10px 0}
  .kb-col-mais{min-height:44px}
  .kb-anexo-x,.kb-ficheiro-x{width:44px;height:44px}
  .kb-anular{min-height:44px;padding:0 14px}
}
`;

// o CSS inteiro, como o /equipa/kanban.css o serve: o do quadro primeiro, e os pedaços por cima
export const CSS_KANBAN = CSS_KB_QUADRO + CSS_KB_FILTROS + CSS_KB_ARRASTO + CSS_KB_JANELA;
