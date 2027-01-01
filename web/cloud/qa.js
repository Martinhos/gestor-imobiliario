/* ===== TICKETS DE QA ===== */
/* A pílula «Lab» do ambiente de desenvolvimento (chamou-se «QA» e depois
   «Tickets»; desde 2026-11-26, KAN-167, é o Lab, com o frasco: já não serve
   só para os tickets). Arrasta-se para a borda que estorvar menos e abre o
   menu: a secção «Tickets» («Novo ticket» e «Ver tickets»), os «Modelos de
   dados» (cloud/modelos.js:mdlAbrir) e as idas à montra, à app e ao back
   office. Os tickets de QA
   vão para a D1 do ambiente (worker/src/rotas/qa.js) com o contexto do ecrã,
   cada um com o seu cartão no kanban da equipa, e o Claude trata-os pelo
   kanban (scripts/kanban.mjs). Em produção nada disto existe: nem a pílula
   (CW.ambiente === 'producao') nem as rotas (404 sem ENV_NAME). */
'use strict';

/* Um ticket está sempre numa coluna do kanban da equipa (as mesmas colunas,
   a decisão do Martinho, 2026-11-10): o status guarda o id da coluna onde
   está o cartão dele (migrations/0029_qa_no_kanban.sql), e mover o cartão no
   kanban move o ticket, e vice-versa. As fixas: A fazer ('a-fazer', onde
   nasce e para onde volta ao reabrir), Auto Tests ('auto-tests', quando o
   Claude pega nele), Human Tests ('human-tests', resolvido e à espera de
   quem testa), Staging ('staging', vai no próximo promove), Adiado
   ('adiado', resolvido, fica no dev) e Produção ('concluido', para onde o
   promove leva os de Staging) — as três de fim (migrations/0032_staging_adiado.sql);
   e as que o master criar (Para depois, ou outras, com id uuid). O GET
   /api/qa traz as colunas pela ordem do quadro, e a lista mostra uma secção
   por coluna. Resolvido é estar em Human Tests ou numa coluna de fim: aí o
   resolved_at está posto, e o ticket reabre-se. Em Human Tests quem testa
   decide (Recusar, Para depois, Adiar a produção, Enviar para produção) em
   vez de mover, em Para depois volta-o a Human Tests, e em Adiado envia-o
   para produção. A janela de um ticket anda pela lista (as setas e o
   deslize, KAN-168) e, depois de uma decisão, passa ao que ficou no lugar. Qualquer ticket leva comentários, que
   são os do cartão dele no kanban; comentar devolve-o a A fazer, para quem
   programa responder (a nota do resolver é a resposta), e quem escreveu um
   comentário remove-o, depois de uma pergunta (KAN-221: qaRemoverComentario).

   A lista é uma vista do kanban (pedido do Martinho, 2026-11-12, KAN-115) e,
   desde 2026-11-24, de todos os tickets (KAN-155: «Não é só para QA, é para
   todos os tickets. Devo poder ver todos os tickets que não estão
   concluídos»): todos os cartões que não estão em Produção, de todos os
   tipos, venham de onde vierem; o número da pílula conta-os a todos. Os que
   vieram de um ticket de QA trazem a captura e o contexto (ticket: true, com
   o id do ticket); os outros têm a chave do cartão (KAN-N) como id, as
   mesmas ações escritas no cartão, e sem «Remover» (remover um cartão é do
   master, no kanban). Os dos pedidos das pessoas (pedido: true) vêm só com
   a chave e o título — o servidor nem manda o texto — e abrem só para ler.

   O desenho (a opção C que o Martinho escolheu, 2026-10-28): a pega de pontos,
   o ícone (o frasco do Lab), «Lab» e o número por concluir, num roxo (--loan) que não se confunde
   com o cobalto das ações da app. A pega fica do lado da borda onde a pílula
   encostou (o data-lado que o qaPor escreve; a troca é da folha), e só muda
   ao largar, nunca a meio do arrasto. Na primeira vez, ao lado, a
   etiqueta «Arrasta para mudar de sítio», até ao primeiro arrasto.

   Arrasta-se com o rato, o dedo e a caneta (pointer events; o touch-action da
   pílula entrega o gesto à app). Até o ponteiro andar QA_LIMIAR é um toque, e
   o clique abre o menu; daí em diante é um arrasto, segue o ponteiro, e o
   clique que o browser dá a seguir engole-se (qaEngoleClique). Ao largar,
   cola à borda esquerda ou direita mais perto, à altura do largar, presa às
   margens (qaEncaixe), e lembra-se neste aparelho como lado + fração da
   altura útil — sobrevive a rodar o telemóvel e a encolher a janela, que
   reencaixam. As setas fazem o mesmo sem rato.

   A altura útil acaba acima da barra de baixo do telemóvel (e da barra da
   seleção): a pílula nunca a tapa. À esquerda, no computador, começa a seguir
   à barra lateral. Fica por cima do conteúdo e por baixo do véu da gaveta, da
   barra lateral, das janelas e dos portões (estilos.css, o bloco «tickets de
   QA»). */

/* ---------------------------------------------------------------- estado */

// onde a pílula fica neste aparelho: {lado: 'esq'|'dir', y: fração da altura útil, 0 a 1}
var QA_LS_POSICAO = 'gi_qa_posicao';
// a pílula já foi arrastada (ou mudada pelas setas) neste aparelho: a etiqueta não volta
var QA_LS_ARRASTOU = 'gi_qa_arrastou';
// px que o ponteiro anda antes de o gesto passar a arrasto (os 10px de decidir do aviso e da folha)
var QA_LIMIAR = 10;
// px entre a pílula e a borda do sítio onde ela pode estar
var QA_MARGEM = 12;
// onde nasce: à direita, a 80% da altura útil — acima da barra de baixo e longe do aviso
var QA_POSICAO_INICIAL = { lado: 'dir', y: 0.8 };
// quanto anda uma seta na vertical (fração da altura útil)
var QA_PASSO_TECLA = 0.05;
// a distância (px) a partir da qual o encaixe atravessa o ecrã: --lento em vez de --medio
var QA_LONGE = 320;
// quanto tempo (ms) o clique a seguir a um arrasto se engole (o do aviso e da folha)
var QA_ENGOLE_MS = 350;
// o maior lado da captura de ecrã depois de encolhida (px)
var QA_IMAGEM_LADO = 1600;
// o teto do servidor para a captura (bytes): o PUT recusa acima disto
var QA_IMAGEM_MAX = 3 * 1024 * 1024;
// Os anexos (KAN-165): o teto de cada ficheiro (o do kanban, rotas/kanban.js:MAX_ANEXO),
// quantos vão de uma vez (rotas/qa.js:TETO_ANEXOS_ENVIO) e o que o seletor
// oferece — os tipos que o servidor aceita (lib/imagens.js:TIPOS_DOS_ANEXOS,
// lidos lá dos bytes), mais o GIF e o HEIC, que se encolhem para WebP aqui
var QA_ANEXO_MAX = 10 * 1024 * 1024;
var QA_ANEXOS_ENVIO = 10;
var QA_ANEXOS_ACEITA = 'image/png,image/jpeg,image/webp,image/gif,image/heic,image/heif,.png,.jpg,.jpeg,.webp,.gif,.heic,.heif,.pdf,.docx,.xlsx,.pptx,.txt,.log,.csv';
// as extensões de um documento que o servidor aceita, e o nome curto de cada tipo para a linha do anexo
var QA_EXT_DOCUMENTO = /\.(pdf|docx|xlsx|pptx|txt|log|csv)$/i;
var QA_NOMES_DOS_FICHEIROS = { pdf: 'PDF', docx: 'Word', xlsx: 'Excel', pptx: 'PowerPoint', txt: 'Texto', log: 'Texto', csv: 'CSV', png: 'PNG', jpg: 'JPEG', jpeg: 'JPEG', webp: 'WebP' };
var QA_SEQ_ANEXO = 0;         // o contador das chaves locais dos ficheiros escolhidos (qaJuntarAnexos)
// quantas entradas do rasto vão com o ticket, e com quantos caracteres cada uma
var QA_RASTO_MAX = 10;
var QA_RASTO_LETRAS = 120;
// as gravidades do «Novo ticket», pela ordem do segmentado (o servidor faz delas a prioridade do cartão: lib/kanban.js:prioridadeDaGravidade)
var QA_GRAVIDADES = [
  { v: 'bloqueia', rotulo: 'Bloqueia', cor: 'red' },
  { v: 'incomoda', rotulo: 'Incomoda', cor: 'amber' },
  { v: 'detalhe', rotulo: 'Detalhe', cor: 'grey' },
];
// as prioridades dos cartões do kanban (lib/kanban.js:NOMES_DAS_PRIORIDADES), de 1 (Mais alta) a 5 (Mais baixa); a Média é a de omissão
var QA_PRIORIDADES = [
  { p: 1, rotulo: 'Mais alta' }, { p: 2, rotulo: 'Alta' }, { p: 3, rotulo: 'Média' }, { p: 4, rotulo: 'Baixa' }, { p: 5, rotulo: 'Mais baixa' },
];
var QA_PRIORIDADE_OMISSAO = 3;
// as colunas do kanban que a pílula conhece pelo nome (worker/src/lib/kanban.js: QA_NOVO, QA_EM_CURSO, QA_RESOLVIDO)
var QA_COL_NOVO = 'a-fazer';
var QA_COL_EM_CURSO = 'auto-tests';
var QA_COL_RESOLVIDO = 'human-tests';
// as duas saídas de quem aceita um ticket em Human Tests (qaRodapeTicket, KAN-157): «Enviar para produção»
// (Staging: vai no próximo promove) e «Adiar a produção» (Adiado: resolvido, fica no dev; lib/kanban.js: KAN_STAGING, KAN_ADIADO)
var QA_COL_STAGING = 'staging';
var QA_COL_ADIADO = 'adiado';
// Produção (lib/kanban.js:KAN_PRODUCAO, o id de sempre): a pílula não mostra o que lá está, e quem leva para lá é o promove
var QA_COL_PRODUCAO = 'concluido';
// Para depois (lib/kanban.js:KAN_PARA_DEPOIS): o «agora não consigo testar isto» de quem testa, a partir de Human Tests (KAN-171)
var QA_COL_PARA_DEPOIS = 'para-depois';
// as colunas quando o servidor não as manda (um servidor de antes da 0029), pela ordem do quadro
var QA_COLUNAS_OMISSAO = [
  { id: 'a-fazer', nome: 'A fazer', fim: false },
  { id: 'auto-tests', nome: 'Auto Tests', fim: false },
  { id: 'human-tests', nome: 'Human Tests', fim: false },
  { id: 'staging', nome: 'Staging', fim: true },
  { id: 'adiado', nome: 'Adiado', fim: true },
  { id: 'concluido', nome: 'Produção', fim: true },
  { id: 'para-depois', nome: 'Para depois', fim: false },
];
// o nome de cada tipo de cartão do kanban (lib/kanban.js:NOMES_DOS_TIPOS), para o título da janela e a linha
var QA_NOMES_DOS_TIPOS = { epico: 'Épico', historia: 'História', tarefa: 'Tarefa', subtarefa: 'Subtarefa', erro: 'Erro' };
// o desenho do ícone de cada tipo, o mesmo do quadro do kanban (equipa-kanban.js, os ICONES.kbEpico… do
// back office), aqui porque a pílula também corre na app e nas páginas, que não têm os ícones do quadro (KAN-182)
var QA_ICONES_DOS_TIPOS = {
  epico: '<path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z"/>',
  historia: '<path d="M7 4h10v16l-5-4-5 4z"/>',
  tarefa: '<path d="M5 5h14v14H5zM9 12l2 2 4-4"/>',
  subtarefa: '<path d="M4 4h8v8H4zM8 12v4a2 2 0 0 0 2 2h4M14 14h6v6h-6z"/>',
  erro: '<path d="M8 10h8v6a4 4 0 0 1-8 0zM9 10V8a3 3 0 0 1 6 0v2M4 13h4M16 13h4M5 19l3-2M19 19l-3-2M5 7l3 2M19 7l-3 2"/>',
};
// a forma de um id de coluna (lib/kanban.js:ID_DE_COLUNA): os slugs das fixas e os uuid das que o master cria
var QA_ID_COLUNA = /^[A-Za-z0-9][A-Za-z0-9-]{0,63}$/;
// as secções da lista que se tocaram neste aparelho: {chave: true (aberta) ou false (recolhida)}
var QA_LS_DOBRAS = 'gi_qa_dobras';
// as secções dos grupos de prioridade de A fazer ('p-1' a 'p-5'); as das colunas têm o id da coluna como chave
var QA_DOBRAS_GRUPOS = QA_PRIORIDADES.map(function (x) { return 'p-' + x.p; });
// as colunas que nascem recolhidas enquanto ninguém lhes tocou: o que fica para depois
var QA_DOBRAS_FECHADAS = ['para-depois'];

var qaPil = null;            // o elemento da pílula (#qaPilula); null fora do dev ou sem sessão
var qaSonda = null;          // a sonda das margens seguras (#qaSonda)
var qaXY = null;             // onde a pílula está agora, {x, y} em px (o canto de cima à esquerda)
var qaArr = null;            // o arrasto em curso
var qaAnim = null;           // a animação do encaixe em curso
var qaEngoleAte = 0;         // até quando (Date.now) se engole o clique a seguir a um arrasto
var qaArrastouAqui = false;  // o mesmo que QA_LS_ARRASTOU, para quando o armazenamento está vedado
var qaPonteiro = '';         // o ponteiro do último toque na pílula: 'touch', 'mouse', 'pen' ou 'teclado'
var qaContextoGuardado = null;   // o ecrã no momento em que se abriu o menu
var qaLista = { tickets: null, falhou: false, aPedir: null, colunas: null };   // tickets: null quer dizer «ainda não se sabe»; colunas: as do kanban (null: as de omissão)
var qaAbertos = null;        // quantos tickets por concluir (todos os da lista: os que não estão em Produção); null enquanto não se sabe
var qaRascunho = null;       // o ticket a ser escrito: {gravidade, imagem, url, id, aEnviar, contexto, camada, anexos, imagemSubiu}
var qaCamadaLista = null;    // a camada da janela «Tickets», enquanto aberta
var qaCamadaTicket = null;   // a camada da janela de um ticket, enquanto aberta
var qaOcupado = {};          // id → 1: um pedido de remover, reabrir ou mover esse ticket a caminho
var qaTamanhoPedido = 0;     // o requestAnimationFrame do reencaixe ao mudar de tamanho
var qaDobrasAqui = {};       // o mesmo que QA_LS_DOBRAS, para quando o armazenamento está vedado
var qaGesto = null;          // o deslize de lado na janela de um ticket, em curso (qaDeslizePousar)
// quantos itens a guarda das janelas dos tickets lembra (comentários, captura, miniaturas); os mais velhos saem
var QA_GUARDA_MAX = 12;
// o que nunca começa o deslize entre tickets: os campos, o toque longo, os menus e o vizinho pintado
var QA_DESLIZE_NAO_ROUBA = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-lp],.menupop,.qa-vizinho';

/* ------------------------------------------------------ existir ou não */

/* A pílula existe aqui? Só fora de produção — o CW.ambiente chega do
   servidor depois do arranque (cloud/guia.js) e até lá vale 'producao' — e
   com sessão, porque as rotas a pedem. Nunca na vista só de leitura da
   equipa (app/leitura.js): não é o que a pessoa vê, e o Lab escreve.
   Devolve: true ou false. */
function qaDeveExistir() {
  if (window.CW_LEITURA) return false;
  return !!(window.CW && CW.ambiente && CW.ambiente !== 'producao' && CW.user);
}

/* Põe a pílula no ecrã ou tira-a, conforme o qaDeveExistir. Corre a cada
   render (o embrulho no fim do ficheiro): é o render que chega quando o
   ambiente é conhecido, quando se entra e quando se sai. Com a pílula já no
   ecrã, volta a encaixá-la (a barra da seleção pode ter aparecido) — menos a
   meio de um arrasto ou de um encaixe.
   Devolve: true se a pílula ficou no ecrã. */
function qaSincronizar() {
  if (!qaDeveExistir()) { qaRemoverPilula(); return false; }
  if (!qaPil) { qaCriarPilula(); qaCarregar(); }
  else if (!qaArr && !qaAnim) qaReencaixar();
  return true;
}

/* Cria a pílula e a sonda das margens seguras, pendura-as no body, liga o
   arrasto e as setas, e põe a pílula no sítio guardado.
   Devolve: nada. */
function qaCriarPilula() {
  var s = document.createElement('div');
  s.id = 'qaSonda'; s.className = 'qa-sonda';
  s.setAttribute('aria-hidden', 'true');
  document.body.appendChild(s);
  qaSonda = s;
  var p = document.createElement('div');
  p.id = 'qaPilula'; p.className = 'qa-pilula entra';
  p.innerHTML = qaHtmlPilula(qaAbertos, qaEtiquetaVisivel());
  document.body.appendChild(p);
  qaPil = p;
  p.addEventListener('pointerdown', qaPousar);
  var b = qaBotao();
  if (b && typeof b.addEventListener === 'function') b.addEventListener('keydown', qaTecla);
  qaReencaixar();
}

/* Tira a pílula e a sonda do ecrã (saiu-se da sessão, ou o ambiente é o de
   produção) e larga um arrasto ou um encaixe a meio.
   Devolve: nada. */
function qaRemoverPilula() {
  if (qaArr) qaArrastoLargar();
  qaPararAnim();
  try { if (qaPil) qaPil.remove(); } catch (e) {}
  try { if (qaSonda) qaSonda.remove(); } catch (e) {}
  qaPil = null; qaSonda = null; qaXY = null;
}

/* O botão da pílula (o que se toca e se arrasta).
   Devolve: o elemento, ou null sem pílula. */
function qaBotao() {
  return qaPil && typeof qaPil.querySelector === 'function' ? qaPil.querySelector('.qa-botao') : null;
}

/* ------------------------------------------------------------ o desenho */

/* O HTML de dentro da pílula: o botão (pega, o frasco, «Lab», número), o menu
   da casa (.menupop, aberto pelo menuOpen — o closePops, o Escape e o
   aria-expanded são os de todos os menus ⋯), a frase para o leitor de ecrã,
   e a etiqueta da primeira vez. O data-menu="acoes" diz ao percurso que é um
   menu de ações com nome próprio, e não a porta das opções de um registo
   (testes/ui/invariantes.js, «a porta das opções é sempre a mesma»).
   Recebe: n — quantos tickets por concluir (null se ainda não se sabe);
   comEtiqueta — true para mostrar «Arrasta para mudar de sítio».
   Devolve: o HTML (texto). */
function qaHtmlPilula(n, comEtiqueta) {
  return '<span class="menuwrap qa-envolve" data-menu="acoes">' +
      '<button type="button" class="qa-botao" data-toca="camada" data-click="menuOpen(event,\'qa\');qaMenuAbriu(event)" ' +
        'aria-expanded="false" aria-label="' + esc(qaRotuloDoBotao(n)) + '" aria-describedby="qaDica">' +
        '<span class="qa-pega" aria-hidden="true">' + ic('grip', 16) + '</span>' +
        '<span class="qa-ic" aria-hidden="true">' + ic('frasco', 16) + '</span>' +
        '<span class="qa-nome" aria-hidden="true">Lab</span>' +
        '<span class="qa-n" aria-hidden="true"' + (n > 0 ? '' : ' hidden') + '>' + qaNumeroCurto(n) + '</span>' +
      '</button>' +
      '<div class="menupop qa-menu" id="menu_qa">' + qaHtmlMenu(n) + '</div>' +
    '</span>' +
    '<span class="qa-so-leitor" id="qaDica">Arrasta, ou usa as setas, para mudar o botão de sítio.</span>' +
    (comEtiqueta ? '<span class="qa-etiqueta" aria-hidden="true">Arrasta para mudar de sítio</span>' : '');
}

/* global QA_EQUIPA -- definido pela camada do back office (worker/src/equipa-qa.js:CABECA_DA_EQUIPA); só se lê depois de o qaLugar dizer 'equipa' */

/* As opções do menu da pílula, conforme o sítio (qaLugar). Começa sempre
   pela secção «Tickets» (o título e «Novo ticket», «Ver tickets») e pelos
   «Modelos de dados» (cloud/modelos.js:mdlAbrir; KAN-167), separados das
   idas por um traço. O «Email por confirmar» (KAN-537) não é um botão daqui:
   é um modelo de dados (decisão do Martinho, 2026-12-16):
   - na app: «Novo ticket», «Ver tickets», «Ver a montra» e «Back office»;
   - nas páginas públicas (a montra e o guia): «Novo ticket», «Ver tickets»,
     «Voltar à app» e «Back office»;
   - no back office: «Novo ticket» e «Ver tickets» e, quando a sessão de
     teste de quem lá está abre a app (QA_EQUIPA.app, que o worker calcula
     com a porta do dev), também «Ver a montra» e «Voltar à app» — sem
     «Back office», que é onde já se está.
   A montra fora da raiz é o /montra (worker/src/index.js), e no dev só abre
   com a sessão de uma conta de teste: a APK de dev não tem barra de
   endereços, e as ligações do /test abrem nela, não no browser — sem estas
   opções não havia como andar entre a app, a montra e o back office no
   telemóvel. No back office, quem veio da app de teste
   (equipa.js:entrarPelaSessaoDeTeste) tem lá o cookie dela e passa a porta
   do dev; quem entrou pelo /entrar do Discord, sem ela, levaria o 404 da
   porta, e então o menu fica só com os tickets e os modelos. O back office
   vive noutro host (KAN-467): as idas de lá levam a origem da app à frente
   (qaOrigemDaApp). Na app dentro da APK 34.0 ou mais nova, o menu acaba no
   lugar do diagnóstico da última ida ao back office (KAN-512-2), escondido
   enquanto a ida abriu a app da equipa: só aparece quando não abriu, numa
   frase curta, com «Ver os detalhes» para a linha inteira
   (qaPintarDiagnostico, KAN-537-3).
   Recebe: n — quantos tickets por concluir (null se ainda não se sabe).
   Devolve: o HTML (texto). */
function qaHtmlMenu(n) {
  var lugar = qaLugar();
  var daEquipaComApp = lugar === 'equipa' && !!QA_EQUIPA && QA_EQUIPA.app === true;
  var idas = (lugar === 'app' || daEquipaComApp ? '<button type="button" class="qa-menu-montra" data-toca="camada" data-click="closePops();qaVerMontra()">' + ic('door', 17) + ' Ver a montra</button>' : '') +
    (lugar === 'paginas' || daEquipaComApp ? '<button type="button" class="qa-menu-app" data-toca="camada" data-click="closePops();qaVoltarApp()">' + ic('home', 17) + ' Voltar à app</button>' : '') +
    (lugar === 'equipa' ? '' : '<button type="button" class="qa-menu-equipa" data-toca="camada" data-click="closePops();qaBackOffice()">' + ic('users', 17) + ' Back office</button>');
  return '<p class="qa-menu-titulo" aria-hidden="true">Tickets</p>' +
    '<button type="button" data-toca="camada" data-click="closePops();qaNovoTicket()">' + ic('plus', 17) + ' Novo ticket</button>' +
    '<button type="button" class="qa-menu-ver" data-toca="camada" data-click="closePops();qaVerTickets()">' + ic('lista', 17) + ' ' + esc(qaRotuloVer(n)) + '</button>' +
    '<div class="sdiv" aria-hidden="true"></div>' +
    '<button type="button" class="qa-menu-modelos" data-toca="camada" data-click="closePops();mdlAbrir()">' + ic('frasco', 17) + ' Modelos de dados</button>' +
    (idas ? '<div class="sdiv" aria-hidden="true"></div>' + idas : '') +
    (lugar === 'app' && qaDiagnosticoDaApk() !== null ? '<div class="qa-menu-diag-caixa" hidden>' +
      '<p class="qa-menu-diag qa-menu-diag-frase"></p>' +
      '<button type="button" class="qa-menu-diag-ver" aria-expanded="false" data-toca="camada" data-click="qaDiagAlternar()">' + ic('info', 17) + ' Ver os detalhes</button>' +
      '<p class="qa-menu-diag qa-menu-diag-linha" hidden></p></div>' : '');
}

/* A linha do diagnóstico da última ida ao back office, que a APK de dev
   guarda (MainActivity.linhaDoDiagnostico, APK 34.0, KAN-512-2): que apps
   declaram o host da equipa, quem as instalou e o que a APK fez. Lê-se
   pela ponte e fica no telemóvel: nada vai para o servidor. A APK de
   produção devolve-a sempre vazia.
   Devolve: o texto ('' sem ida ou na de produção), ou null fora da APK
   34.0 ou mais nova. */
function qaDiagnosticoDaApk() {
  var A = typeof window !== 'undefined' ? window.Android : null;
  if (!A || typeof A.diagnosticoBackOffice !== 'function') return null;
  try { return String(A.diagnosticoBackOffice() || '').slice(0, 600); } catch (e) { return ''; }
}

/* A frase curta do diagnóstico (KAN-537-3): a linha da APK acaba no que
   ela fez (MainActivity.java:abrirNaAppDaEquipa). Quando abriu a app da
   equipa («abri a app…»), correu bem e não se diz nada; quando a entregou ao
   browser ou ficou na WebView, diz-se numa frase, e a linha inteira fica nos
   detalhes.
   Recebe: t — a linha da APK (texto).
   Devolve: a frase (texto), ou '' quando a ida abriu a app (ou sem linha). */
function qaResumoDoDiagnostico(t) {
  var s = String(t || '');
  if (!s || /abri a app/i.test(s)) return '';
  if (/entreguei ao/i.test(s)) return 'Back office: abriu no browser.';
  if (/fiquei na APK/i.test(s)) return 'Back office: ficou na APK.';
  return 'Back office: não abriu a app da equipa.';
}

/* Escreve o diagnóstico no menu da pílula, ao abrir (a ida ao back office
   foi depois de a pílula nascer): a frase curta e, fechada, a linha inteira
   (só texto, para se poder copiar). Sem frase, a caixa fica escondida.
   Devolve: nada. */
function qaPintarDiagnostico() {
  var el = qaPil && typeof qaPil.querySelector === 'function' ? qaPil.querySelector('.qa-menu-diag-caixa') : null;
  if (!el) return;
  var t = qaDiagnosticoDaApk();
  var frase = qaResumoDoDiagnostico(t);
  var f = el.querySelector('.qa-menu-diag-frase');
  var l = el.querySelector('.qa-menu-diag-linha');
  var b = el.querySelector('.qa-menu-diag-ver');
  if (f) f.textContent = frase;
  if (l) { l.textContent = frase ? 'Última ida ao back office: ' + t : ''; l.setAttribute('hidden', ''); }
  if (b) b.setAttribute('aria-expanded', 'false');
  if (frase) el.removeAttribute('hidden'); else el.setAttribute('hidden', '');
}

/* O «Ver os detalhes» do diagnóstico: mostra ou esconde a linha inteira,
   sem fechar o menu.
   Devolve: nada. */
function qaDiagAlternar() {
  var el = qaPil && typeof qaPil.querySelector === 'function' ? qaPil.querySelector('.qa-menu-diag-caixa') : null;
  if (!el) return;
  var l = el.querySelector('.qa-menu-diag-linha');
  var b = el.querySelector('.qa-menu-diag-ver');
  if (!l) return;
  var abrir = l.hasAttribute('hidden');
  if (abrir) l.removeAttribute('hidden'); else l.setAttribute('hidden', '');
  if (b) b.setAttribute('aria-expanded', abrir ? 'true' : 'false');
}

/* Onde está a pílula. A camada do worker (worker/src/equipa-qa.js) define,
   no mesmo âmbito que este ficheiro, o QA_PAGINAS nas páginas públicas e o
   QA_EQUIPA no back office; na app não existe nenhum dos dois.
   Devolve: 'paginas', 'equipa' ou 'app'. */
function qaLugar() {
  if (typeof QA_PAGINAS !== 'undefined') return 'paginas';
  if (typeof QA_EQUIPA !== 'undefined') return 'equipa';
  return 'app';
}

/* A pílula está no back office?
   Devolve: true ou false. */
function qaNaEquipa() {
  return qaLugar() === 'equipa';
}

/* A origem da app para as idas que saem do back office: lá a pílula vive
   noutro host (o da equipa, KAN-467), e os caminhos da app e das páginas
   (o «/», o «/montra», os guias) não existem nele. O worker manda-a nos
   dados da pílula (QA_EQUIPA.appUrl, equipa-vista.js:htmlDoQa); na app e
   nas páginas os caminhos ficam como estão.
   Devolve: a origem ('https://dev.rendorium.com'), ou '' fora do back office ou sem ela. */
function qaOrigemDaApp() {
  if (qaLugar() !== 'equipa' || !QA_EQUIPA || typeof QA_EQUIPA.appUrl !== 'string') return '';
  return /^https?:\/\/[^\/\s]+$/.test(QA_EQUIPA.appUrl) ? QA_EQUIPA.appUrl : '';
}

/* Vai para a montra (e daí para os guias) neste separador — na APK de dev,
   no mesmo WebView, que leva o cookie da sessão de teste. O «voltar» do
   telemóvel ou do browser regressa à app.
   Devolve: nada. */
function qaVerMontra() {
  location.href = qaOrigemDaApp() + '/montra';
}

/* O endereço que abre a app para Android à frente, a partir do back office
   (KAN-564): lá, o «/» da app abria dentro da janela do back office. Um
   intent:// com o esquema e o pacote da app de cada ambiente, os mesmos do
   regresso da entrada com o Google (web/entrar/google.js:enderecoDeVolta),
   mas sem código: a MainActivity só vem à frente (codigoDoRegresso dá null),
   e serve as APK já instaladas. Sem ela instalada, o browser segue para o
   S.browser_fallback_url, a app na web. Só num browser de Android: a WebView
   da APK (window.Android) não abre intents, e nos outros não há app.
   Recebe: origem — a da app (qaOrigemDaApp).
   Devolve: o endereço (texto), ou '' quando se vai pelo caminho de sempre. */
function qaIntentDaApp(origem) {
  var app = { 'https://dev.rendorium.com': ['rendorium-dev', 'pt.gestorimobiliario.app.dev'],
    'https://app.rendorium.com': ['rendorium', 'pt.gestorimobiliario.app'] }[origem];
  if (!app || window.Android || !/Android/i.test(navigator.userAgent || '')) return '';
  return 'intent://google#Intent;scheme=' + app[0] + ';package=' + app[1] +
    ';S.browser_fallback_url=' + encodeURIComponent(origem + '/') + ';end';
}

/* Das páginas públicas (ou do back office), volta à app: no back office, num
   Android, abre a app instalada (qaIntentDaApp); senão vai ao / dela, neste
   separador.
   Devolve: nada. */
function qaVoltarApp() {
  var origem = qaOrigemDaApp();
  location.href = qaIntentDaApp(origem) || origem + '/';
}

/* Vai para o back office (/equipa), neste separador. O /equipa da app leva
   ao host da equipa (no dev, com a sessão de teste, já com a sessão de
   equipa: equipa.js:entrarPelaSessaoDeTeste); sem sessão, o back office diz
   como se entra. Com a app do back office instalada (a PWA, KAN-512), é o
   303 para o host da equipa que a abre: na APK 33.0 a MainActivity entrega-o
   a ela antes de o carregar (MainActivity.abrirNaAppDaEquipa), e no browser
   é ele que decide, numa navegação deste separador com o toque (um
   window.open abria um separador novo, com mais uma janela a fechar). As
   APK anteriores abrem o back office lá dentro.
   Devolve: nada. */
function qaBackOffice() {
  location.href = '/equipa';
}

/* O número da pílula, curto: 99+ a partir de cem.
   Recebe: n — quantos tickets por concluir.
   Devolve: o texto ('' sem número). */
function qaNumeroCurto(n) {
  if (!(n > 0)) return '';
  return n > 99 ? '99+' : String(n);
}

/* O nome do botão para o leitor de ecrã, com o número dito por extenso.
   Recebe: n — quantos tickets por concluir (null se ainda não se sabe).
   Devolve: o texto. */
function qaRotuloDoBotao(n) {
  if (n == null) return 'Lab';
  if (n === 0) return 'Lab, nenhum ticket por concluir';
  return 'Lab, ' + n + (n === 1 ? ' ticket' : ' tickets') + ' por concluir';
}

/* O rótulo da segunda opção do menu: «Ver tickets (N)», com N os por concluir.
   Recebe: n — quantos tickets por concluir (null se ainda não se sabe).
   Devolve: o texto. */
function qaRotuloVer(n) {
  return n == null ? 'Ver tickets' : 'Ver tickets (' + n + ')';
}

/* Escreve o número por concluir na pílula e no menu, sem a refazer (o menu
   pode estar aberto). A largura muda com o número, e à direita isso muda o
   x: reencaixa.
   Devolve: nada. */
function qaPintarNumero() {
  if (!qaPil || typeof qaPil.querySelector !== 'function') return;
  var n = qaAbertos, num = qaPil.querySelector('.qa-n'), b = qaBotao(), ver = qaPil.querySelector('.qa-menu-ver');
  if (num) {
    num.textContent = qaNumeroCurto(n);
    if (n > 0) num.removeAttribute('hidden'); else num.setAttribute('hidden', '');
  }
  if (b) b.setAttribute('aria-label', qaRotuloDoBotao(n));
  if (ver) ver.innerHTML = ic('lista', 17) + ' ' + esc(qaRotuloVer(n));
  if (!qaArr && !qaAnim) qaReencaixar();
}

/* ------------------------------------------------- a etiqueta da 1.ª vez */

/* A etiqueta «Arrasta para mudar de sítio» ainda aparece? Até ao primeiro
   arrasto neste aparelho (localStorage); com o armazenamento vedado, até ao
   primeiro arrasto desta sessão.
   Devolve: true ou false. */
function qaEtiquetaVisivel() {
  if (qaArrastouAqui) return false;
  try { return localStorage.getItem(QA_LS_ARRASTOU) !== '1'; } catch (e) { return true; }
}

/* A pílula foi mudada de sítio pela primeira vez: a etiqueta desvanece
   (estilos.css, .qa-etiqueta.sai) e sai do documento, e não volta.
   Devolve: nada. */
function qaMarcarArrastado() {
  if (!qaEtiquetaVisivel()) return;
  qaArrastouAqui = true;
  try { localStorage.setItem(QA_LS_ARRASTOU, '1'); } catch (e) {}
  var et = qaPil && typeof qaPil.querySelector === 'function' ? qaPil.querySelector('.qa-etiqueta') : null;
  if (!et) return;
  if (semMovimento()) { try { et.remove(); } catch (e) {} return; }
  et.classList.add('sai');
  setTimeout(function () { try { et.remove(); } catch (e) {} }, msDoToken('--medio', 200) + 120);
}

/* --------------------------------------------------- a posição e o encaixe */

/* Onde a pílula pode estar, medido agora: a área segura (a sonda, que usa as
   --inset-* do :root) menos QA_MARGEM; à esquerda, a seguir à barra lateral
   quando ela é uma coluna (no computador); em baixo, acima da barra de baixo
   do telemóvel e da barra das ações da seleção, quando estão à vista.
   Devolve: {esq, dir, topo, fundo, pw, ph} em px — os limites e a largura e
   altura da pílula. */
function qaLimites() {
  var W = (document.documentElement && document.documentElement.clientWidth) || window.innerWidth || 0;
  var H = window.innerHeight || 0;
  var seg = { left: 0, top: 0, right: W, bottom: H };
  if (qaSonda && typeof qaSonda.getBoundingClientRect === 'function') {
    var rs = qaSonda.getBoundingClientRect();
    if (rs && rs.width > 0 && rs.height > 0) seg = rs;
  }
  var cx = { esq: seg.left + QA_MARGEM, dir: seg.right - QA_MARGEM, topo: seg.top + QA_MARGEM, fundo: seg.bottom - QA_MARGEM };
  // nas páginas públicas um <aside> é um cartão do texto, não a barra lateral
  var aside = qaLugar() === 'paginas' ? null : document.querySelector('aside');
  if (aside && typeof aside.getBoundingClientRect === 'function') {
    var ra = aside.getBoundingClientRect(), fixo = false;
    try { fixo = getComputedStyle(aside).position === 'fixed'; } catch (e) {}
    if (!fixo && ra && ra.width > 0 && ra.right > 0 && ra.right < W / 2) cx.esq = Math.max(cx.esq, ra.right + QA_MARGEM);
  }
  [document.getElementById('tabbar'), document.querySelector('.sel-fundo')].forEach(function (barra) {
    if (!barra || typeof barra.getBoundingClientRect !== 'function') return;
    var r = barra.getBoundingClientRect();
    if (r && r.height > 0 && r.width > 0 && r.top < H && r.top > H / 2) cx.fundo = Math.min(cx.fundo, r.top - QA_MARGEM);
  });
  // com uma janela à frente (que não seja do QA), a pílula sobe acima dela e
  // fica acima do rodapé, para nunca tapar os botões que se pedem
  var janelas = document.querySelectorAll('.modal.open');
  var frente = janelas.length ? janelas[janelas.length - 1] : null;
  var pe = frente && !frente.classList.contains('qa-janela') ? frente.querySelector('.foot') : null;
  if (pe && typeof pe.getBoundingClientRect === 'function') {
    var rp = pe.getBoundingClientRect();
    if (rp && rp.height > 0 && rp.width > 0 && rp.top > H / 3) cx.fundo = Math.min(cx.fundo, rp.top - QA_MARGEM);
  }
  cx.pw = (qaPil && qaPil.offsetWidth) || 96;
  cx.ph = (qaPil && qaPil.offsetHeight) || 44;
  return cx;
}

/* O encaixe de um largar: a borda mais perto do centro da pílula, à altura
   onde ela ficou, presa entre o topo e o fundo. Geometria pura.
   Recebe: ponto — {x, y}, o canto de cima à esquerda da pílula ao largar;
   cx — os limites (qaLimites: {esq, dir, topo, fundo, pw, ph}).
   Devolve: {lado: 'esq'|'dir', fracao (0 a 1, da altura útil), x, y} — o
   sítio onde a pílula fica. */
function qaEncaixe(ponto, cx) {
  var centro = ponto.x + cx.pw / 2;
  var lado = centro < (cx.esq + cx.dir) / 2 ? 'esq' : 'dir';
  var yMax = Math.max(cx.topo, cx.fundo - cx.ph), faixa = yMax - cx.topo;
  var y = Math.min(Math.max(ponto.y, cx.topo), yMax);
  var fracao = faixa > 0 ? Math.round(((y - cx.topo) / faixa) * 10000) / 10000 : 0;
  return { lado: lado, fracao: fracao, x: lado === 'esq' ? cx.esq : cx.dir - cx.pw, y: y };
}

/* O sítio, em px, de uma posição guardada, nos limites de agora: é o que faz
   a posição sobreviver a rodar o ecrã e a encolher a janela.
   Recebe: pos — {lado, y (fração)}; cx — os limites (qaLimites).
   Devolve: {x, y} em px. */
function qaPosicaoDe(pos, cx) {
  var yMax = Math.max(cx.topo, cx.fundo - cx.ph);
  var f = Math.min(Math.max(Number(pos.y) || 0, 0), 1);
  return { x: pos.lado === 'esq' ? cx.esq : Math.max(cx.esq, cx.dir - cx.pw), y: cx.topo + (yMax - cx.topo) * f };
}

/* A posição guardada neste aparelho, validada; sem nenhuma (ou estragada), a
   inicial.
   Devolve: {lado, y}. */
function qaLerPosicao() {
  var p = null;
  try { p = JSON.parse(localStorage.getItem(QA_LS_POSICAO) || 'null'); } catch (e) { p = null; }
  if (!p || (p.lado !== 'esq' && p.lado !== 'dir') || typeof p.y !== 'number' || !isFinite(p.y)) {
    return { lado: QA_POSICAO_INICIAL.lado, y: QA_POSICAO_INICIAL.y };
  }
  return { lado: p.lado, y: Math.min(Math.max(p.y, 0), 1) };
}

/* Guarda a posição neste aparelho (sem armazenamento, fica só nesta sessão:
   a pílula está onde está).
   Recebe: pos — {lado, y}.
   Devolve: nada. */
function qaGuardarPosicao(pos) {
  try { localStorage.setItem(QA_LS_POSICAO, JSON.stringify({ lado: pos.lado, y: pos.y })); } catch (e) {}
}

/* Põe a pílula num sítio, sem animar: o transform do elemento (a CSP não
   deixa style= no HTML; o JavaScript escreve o transform direto).
   Recebe: xy — {x, y} em px; lado (opcional) — 'esq' ou 'dir', para a
   etiqueta e o menu abrirem para dentro do ecrã e a pega ficar virada para
   a borda (estilos.css, bloco «tickets de QA»). O arrasto não o passa: o
   lado só muda ao largar (qaArrastoFim), as setas e o reencaixe.
   Devolve: nada. */
function qaPor(xy, lado) {
  if (!qaPil) return;
  qaXY = { x: Math.round(xy.x), y: Math.round(xy.y) };
  qaPil.style.transform = qaTransform(qaXY);
  if (lado) qaPil.setAttribute('data-lado', lado);
}

/* O texto do transform de um sítio.
   Recebe: xy — {x, y} em px.
   Devolve: o texto 'translate3d(…)'. */
function qaTransform(xy) {
  return 'translate3d(' + Math.round(xy.x) + 'px,' + Math.round(xy.y) + 'px,0)';
}

/* Põe a pílula na posição guardada, nos limites de agora, sem animar (a
   criação, o render, mudar de tamanho, o número que muda a largura, as
   setas).
   Devolve: nada. */
function qaReencaixar() {
  if (!qaPil) return;
  var pos = qaLerPosicao();
  qaPor(qaPosicaoDe(pos, qaLimites()), pos.lado);
}

/* Onde a pílula está a ser desenhada agora, contando com a animação do
   encaixe que a estiver a levar (o transform calculado).
   Devolve: {x, y} em px. */
function qaOndeEsta() {
  var xy = qaXY || { x: 0, y: 0 };
  try {
    var t = getComputedStyle(qaPil).transform || '';
    var m3 = /matrix3d\(([^)]*)\)/.exec(t), m2 = /matrix\(([^)]*)\)/.exec(t);
    if (m3) { var a = m3[1].split(','); return { x: parseFloat(a[12]) || 0, y: parseFloat(a[13]) || 0 }; }
    if (m2) { var b = m2[1].split(','); return { x: parseFloat(b[4]) || 0, y: parseFloat(b[5]) || 0 }; }
  } catch (e) {}
  return xy;
}

/* Para a animação do encaixe onde ela estiver.
   Devolve: nada. */
function qaPararAnim() {
  var an = qaAnim;
  qaAnim = null;
  try { if (an) an.cancel(); } catch (e) {}
}

/* O encaixe ao largar: a pílula fica já no sítio final (o transform do
   elemento), e uma animação leva-a de onde o ponteiro a deixou até lá —
   pela API de animações, porque o ponto de partida só se sabe no fim do
   gesto, e pode ser apanhada a meio (qaPousar). Só o transform; o --medio na
   --curva-entra, que é a curva de quem atravessa distância, e o --lento
   quando atravessa o ecrã (mais de QA_LONGE). Sem movimento, fica logo lá.
   A pega troca de lado no primeiro fotograma deste deslizar, sem movimento
   próprio: o olho segue a pílula a andar, e uma segunda animação dentro
   dela só competiria com a do encaixe.
   Recebe: de — {x, y} onde a pílula está; para — {x, y} onde fica; lado — 'esq' ou 'dir'.
   Devolve: nada. */
function qaDeslizar(de, para, lado) {
  qaPararAnim();
  qaPor(para, lado);
  if (!qaPil || typeof qaPil.animate !== 'function' || semMovimento()) return;
  var dist = Math.sqrt(Math.pow(para.x - de.x, 2) + Math.pow(para.y - de.y, 2));
  if (dist < 1) return;
  var longe = dist > QA_LONGE, dur = longe ? msDoToken('--lento', 340) : msDoToken('--medio', 200);
  var an = qaPil.animate([{ transform: qaTransform(de) }, { transform: qaTransform(para) }],
    { duration: dur, easing: tokenTexto('--curva-entra', 'cubic-bezier(0,0,.2,1)') });
  qaAnim = an;
  var fim = function () { if (qaAnim === an) qaAnim = null; };
  an.onfinish = fim;
  // a rede de sempre: num separador escondido o onfinish não chega
  setTimeout(fim, dur + 120);
}

/* ------------------------------------------------------------- o arrasto */

/* O ponteiro pousou na pílula: fica-se à escuta do arrasto. Pegar nela a
   meio do encaixe apanha-a onde está, sem salto. Os botões do menu (dentro
   da pílula) não arrastam.
   Recebe: e — o PointerEvent do pointerdown (ouvido na pílula).
   Devolve: nada — liga os ouvintes do documento. */
function qaPousar(e) {
  if (!qaPil || qaArr || !e || e.button > 0 || e.isPrimary === false) return;
  var alvo = e.target;
  if (alvo && typeof alvo.closest === 'function' && !alvo.closest('.qa-botao')) return;
  qaPonteiro = e.pointerType || '';
  var xy = qaXY || { x: 0, y: 0 };
  if (qaAnim) { xy = qaOndeEsta(); qaPararAnim(); qaPor(xy); }
  qaArr = { id: e.pointerId, tipo: e.pointerType || '', x0: e.clientX, y0: e.clientY, ox: xy.x, oy: xy.y, ativo: false, cx: null };
  document.addEventListener('pointermove', qaArrastoMove);
  document.addEventListener('pointerup', qaArrastoFim);
  document.addEventListener('pointercancel', qaArrastoFim);
}

/* O ponteiro andou: passado o QA_LIMIAR, o gesto é um arrasto — a pílula
   segue o ponteiro (só o transform, sem transição), presa ao ecrã, o menu
   fecha-se e a etiqueta da primeira vez sai.
   Recebe: e — o PointerEvent do pointermove.
   Devolve: nada. */
function qaArrastoMove(e) {
  var a = qaArr;
  if (!a || !e || e.pointerId !== a.id) return;
  var dx = e.clientX - a.x0, dy = e.clientY - a.y0;
  if (!a.ativo) {
    if (Math.sqrt(dx * dx + dy * dy) < QA_LIMIAR) return;
    a.ativo = true;
    a.cx = qaLimites();
    a.W = (document.documentElement && document.documentElement.clientWidth) || window.innerWidth || 0;
    a.H = window.innerHeight || 0;
    try { qaPil.setPointerCapture(a.id); } catch (x) {}
    qaPil.classList.add('arrastar');
    if (typeof closePops === 'function') closePops();
    qaMarcarArrastado();
  }
  var x = Math.min(Math.max(a.ox + dx, 0), Math.max(0, a.W - a.cx.pw));
  var y = Math.min(Math.max(a.oy + dy, 0), Math.max(0, a.H - a.cx.ph));
  qaPor({ x: x, y: y });
}

/* Tira os ouvintes do documento e esquece o arrasto.
   Devolve: nada. */
function qaArrastoLargar() {
  document.removeEventListener('pointermove', qaArrastoMove);
  document.removeEventListener('pointerup', qaArrastoFim);
  document.removeEventListener('pointercancel', qaArrastoFim);
  qaArr = null;
}

/* O ponteiro saiu. Um toque (abaixo do limiar) não faz nada aqui: o clique
   que vem a seguir abre o menu. Um arrasto encaixa na borda mais perto e
   guarda a posição — também num pointercancel, para a pílula nunca ficar a
   flutuar no meio —, e o clique que o browser dá a seguir engole-se. Com o
   dedo ou a caneta, o foco que o toque deu à pílula larga-se, como no resto
   da app (eventos.js:largarFocoDoToque, que corre no clique engolido).
   Recebe: e — o PointerEvent do pointerup ou do pointercancel.
   Devolve: nada. */
function qaArrastoFim(e) {
  var a = qaArr;
  if (!a || (e && e.pointerId !== a.id)) return;
  qaArrastoLargar();
  if (!a.ativo || !qaPil) return;
  qaEngoleAte = Date.now() + QA_ENGOLE_MS;
  qaPil.classList.remove('arrastar');
  // o dedo não deixa foco (eventos.js:largarFocoDoToque): o clique que o largava foi engolido
  if (a.tipo !== 'mouse') { try { var f = document.activeElement; if (f && qaPil.contains(f)) f.blur(); } catch (x) {} }
  var cx = qaLimites(), de = qaXY || { x: a.ox, y: a.oy };
  var fim = qaEncaixe(de, cx);
  qaGuardarPosicao({ lado: fim.lado, y: fim.fracao });
  qaDeslizar(de, fim, fim.lado);
}

/* O clique que o browser dá a seguir a um arrasto da pílula não é um toque:
   não abre o menu nem carrega no que estiver por baixo. Ouvido no documento,
   na captura (corre antes da ação do botão).
   Recebe: e — o evento click.
   Devolve: true se o clique foi engolido. */
function qaEngoleClique(e) {
  if (!qaEngoleAte) return false;
  var engole = Date.now() < qaEngoleAte;
  qaEngoleAte = 0;
  if (engole && e) {
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
    if (typeof e.preventDefault === 'function') e.preventDefault();
  }
  return engole;
}

/* As setas mudam a pílula de sítio sem rato: esquerda e direita trocam de
   borda, cima e baixo andam QA_PASSO_TECLA da altura útil. Sem animação —
   é uma ação de teclado. O Enter e o Espaço são do próprio botão (abrem o
   menu).
   Recebe: e — o evento keydown no botão da pílula.
   Devolve: true se a tecla era uma seta e mexeu na pílula. */
function qaTecla(e) {
  var k = e && e.key, pos = qaLerPosicao(), novo = null;
  if (k === 'ArrowLeft') novo = { lado: 'esq', y: pos.y };
  else if (k === 'ArrowRight') novo = { lado: 'dir', y: pos.y };
  else if (k === 'ArrowUp') novo = { lado: pos.lado, y: Math.max(0, pos.y - QA_PASSO_TECLA) };
  else if (k === 'ArrowDown') novo = { lado: pos.lado, y: Math.min(1, pos.y + QA_PASSO_TECLA) };
  if (!novo) return false;
  if (typeof e.preventDefault === 'function') e.preventDefault();
  novo.y = Math.round(novo.y * 10000) / 10000;
  qaPonteiro = 'teclado';
  if (typeof closePops === 'function') closePops();
  qaGuardarPosicao(novo);
  qaMarcarArrastado();
  qaPararAnim();
  qaReencaixar();
  return true;
}

/* A janela mudou de tamanho (rodar o telemóvel, encolher o browser, o
   teclado do sistema): a pílula volta à posição guardada nos limites novos,
   uma vez por fotograma.
   Devolve: nada. */
function qaAoMudarTamanho() {
  if (!qaPil || qaTamanhoPedido) return;
  var faz = function () { qaTamanhoPedido = 0; if (qaPil && !qaArr) { qaPararAnim(); qaReencaixar(); } };
  qaTamanhoPedido = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(faz) : setTimeout(faz, 16);
}

/* --------------------------------------------------------------- o menu */

/* Depois do menuOpen: se o menu ficou aberto, guarda o ecrã de agora (o que
   vai com um ticket novo), marca para o CSS quando o menu se virou para cima
   (a origem da entrada), escreve a linha do diagnóstico da APK de dev
   (qaPintarDiagnostico) e pede o número por concluir.
   Recebe: e — o evento do clique (detail 0 quando veio do teclado).
   Devolve: nada. */
function qaMenuAbriu(e) {
  var m = document.getElementById('menu_qa');
  if (!m || !m.classList || !m.classList.contains('on')) return;
  if (e && e.detail === 0) qaPonteiro = 'teclado';
  qaContextoGuardado = qaContexto();
  try { if (m.style && m.style.bottom) m.setAttribute('data-cima', ''); else m.removeAttribute('data-cima'); } catch (x) {}
  qaPintarDiagnostico();
  qaCarregar();
}

/* ------------------------------------------------------------- o contexto */

/* O que vai junto com um ticket: o ecrã (separador, página das Definições,
   a ficha ou a janela de cima, o endereço e o caminho), a versão, o ambiente, o tamanho
   do ecrã, o tema, o browser, o ponteiro, o rasto do que se fez antes e a
   hora. O que não se sabe fica de fora — nada se inventa. A ficha só se
   sabe quando a ficha aberta diz como se edita (o «Editar» dela chama uma
   função com o id: {tipo: o nome dessa função, id}).
   Devolve: o objeto do contexto (o do contrato C1). */
function qaContexto() {
  var c = {}, ecra = {};
  try { if (typeof tab !== 'undefined' && tab) ecra.tab = String(tab); } catch (e) {}
  try { if (typeof setPage !== 'undefined' && setPage) ecra.pagina = String(setPage); } catch (e) {}
  var L = typeof modalTop === 'function' ? modalTop() : null;
  ecra.ficha = L ? qaFichaDe(L) : null;
  ecra.modal = L && L.title ? String(L.title).slice(0, 140) : null;
  try { if (location.hash && location.hash !== '#') ecra.hash = String(location.hash).slice(0, 200); } catch (e) {}
  // o caminho da página (KAN-215): é por ele que o «Ir para a página» do ticket sabe o sítio (qaDestinoDoContexto)
  try { if (location.pathname) ecra.caminho = String(location.pathname).slice(0, 200); } catch (e) {}
  c.ecra = ecra;
  if (typeof VERSAO !== 'undefined' && VERSAO) c.versao = VERSAO;
  if (window.CW && CW.ambiente) c.ambiente = String(CW.ambiente);
  var w = window.innerWidth, h = window.innerHeight;
  if (w > 0 && h > 0) c.janela = { w: w, h: h, dpr: window.devicePixelRatio || 1 };
  try {
    if (typeof db !== 'undefined' && db && db.settings) {
      c.tema = { escolhido: db.settings.theme || 'auto', escuro: typeof isDark === 'function' ? !!isDark() : document.documentElement.classList.contains('dark') };
      /* o Samsung Internet escurece à força a página que se mostra clara
         (definicoes.js:notaDoSamsung): não se vê daqui, diz-se que pode */
      if (typeof eSamsungInternet === 'function' && eSamsungInternet() && !c.tema.escuro) c.tema.forcado = 'possivel';
    }
  } catch (e) {}
  try { if (navigator.userAgent) c.agente = String(navigator.userAgent).slice(0, 300); } catch (e) {}
  if (qaPonteiro) c.ponteiro = qaPonteiro;
  var rasto = window.CW && Array.isArray(CW._rasto) ? CW._rasto : [];
  if (rasto.length) c.rasto = rasto.slice(-QA_RASTO_MAX).map(function (s) { return String(s).slice(0, QA_RASTO_LETRAS); });
  c.quando = new Date().toISOString();
  return c;
}

/* A ficha que uma janela é, quando se sabe: o «Editar» de uma ficha
   (componentes.js:abrirFicha) chama uma função com o id do registo, e é daí
   que vem o par; a de uma hipoteca chama-a com dois (o imóvel e o
   crédito: creditos.js:mortView), e o segundo vai em id2. Sem isso, null.
   Recebe: L — a camada da janela.
   Devolve: {tipo, id, id2?} ou null. */
function qaFichaDe(L) {
  var act = L && L.ficha && L.ficha.editar && L.ficha.editar.act;
  var m = typeof act === 'string' ? /^(\w+)\('([^']*)'(?:,\s*'([^']*)')?\)$/.exec(act.trim()) : null;
  if (!m) return null;
  return m[3] !== undefined ? { tipo: m[1], id: m[2], id2: m[3] } : { tipo: m[1], id: m[2] };
}

/* O contexto escrito para pessoas (a janela «Novo ticket», em «O que vai
   junto», e a de um ticket, em «Contexto»). Lê o que vier com cuidado: o
   contexto de um ticket foi escrito por outro aparelho, e pode trazer
   qualquer coisa.
   Recebe: c — o objeto do contexto (ou o que vier no lugar dele).
   Devolve: o HTML (texto). */
function qaHtmlContexto(c) {
  if (!c || typeof c !== 'object') return '<p class="hint">Este ticket não traz contexto.</p>';
  var e = c.ecra && typeof c.ecra === 'object' ? c.ecra : {}, linhas = [];
  var junta = function (rotulo, v) {
    if (v === undefined || v === null || v === '' || typeof v === 'object') return;
    linhas.push('<div class="stat"><span>' + esc(rotulo) + '</span><b>' + esc(String(v)) + '</b></div>');
  };
  junta('Separador', qaNomeDoSeparador(e.tab));
  junta('Página', e.pagina);
  if (e.ficha && typeof e.ficha === 'object') junta('Ficha', [e.ficha.tipo, e.ficha.id, e.ficha.id2].filter(function (x) { return typeof x === 'string' && x; }).join(' · '));
  junta('Janela aberta', e.modal);
  junta('Endereço', e.hash);
  junta('Versão', c.versao);
  junta('Ambiente', c.ambiente);
  var j = c.janela;
  if (j && typeof j === 'object' && Number(j.w) > 0 && Number(j.h) > 0) junta('Ecrã', Number(j.w) + ' × ' + Number(j.h) + (Number(j.dpr) > 0 ? ' a ' + Number(j.dpr) + 'x' : ''));
  if (c.tema && typeof c.tema === 'object') junta('Tema', qaTemaLegivel(c.tema));
  junta('Ponteiro', qaPonteiroLegivel(c.ponteiro));
  junta('Browser', c.agente);
  var q = typeof c.quando === 'string' ? Date.parse(c.quando) : NaN;
  if (isFinite(q)) junta('Quando', qaQuando(q));
  var rasto = Array.isArray(c.rasto) ? c.rasto.filter(function (r) { return typeof r === 'string' && r; }) : [];
  return '<div class="form qa-ctx">' + linhas.join('') +
    (rasto.length ? '<div><div class="flabel">Últimos passos</div><ol class="qa-rasto">' +
      rasto.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ol></div>' : '') +
    (linhas.length || rasto.length ? '' : '<p class="hint">Este ticket não traz contexto.</p>') + '</div>';
}

/* O nome de um separador, como a barra o escreve (navegacao.js:TABS).
   Recebe: id — o id do separador (pode não ser texto).
   Devolve: o nome, o id se não for um separador conhecido, ou '' sem id. */
function qaNomeDoSeparador(id) {
  if (typeof id !== 'string' || !id) return '';
  var t = typeof TABS !== 'undefined' ? TABS.filter(function (x) { return x.id === id; })[0] : null;
  return t ? t.label : id;
}

/* O tema de um contexto, numa frase.
   Recebe: t — {escolhido, escuro, forcado}.
   Devolve: o texto. */
function qaTemaLegivel(t) {
  var esc0 = { light: 'Claro', dark: 'Escuro', auto: 'Automático' }[t.escolhido] || '';
  var ve = t.escuro === true ? 'a mostrar escuro' : t.escuro === false ? 'a mostrar claro' : '';
  var txt = [esc0, ve].filter(Boolean).join(', ');
  if (t.forcado) txt += (txt ? '; ' : '') + 'o Samsung Internet pode estar a escurecer a página';
  return txt;
}

/* O ponteiro de um contexto, em português.
   Recebe: p — 'touch', 'mouse', 'pen', 'teclado' ou outra coisa.
   Devolve: o texto ('' sem ponteiro). */
function qaPonteiroLegivel(p) {
  if (typeof p !== 'string' || !p) return '';
  return { touch: 'Dedo', mouse: 'Rato', pen: 'Caneta', teclado: 'Teclado' }[p] || p;
}

/* Uma hora da base (ms), como se lê em Portugal: «28/10/2026 às 14:03», na
   hora local.
   Recebe: ms — o instante em milissegundos.
   Devolve: o texto ('' se não for um instante). */
function qaQuando(ms) {
  var n = Number(ms);
  if (!isFinite(n) || n <= 0) return '';
  var d = new Date(n), p2 = function (x) { return String(x).padStart(2, '0'); };
  return dPT(d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate())) + ' às ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
}

/* ------------------------------------------- ir para a página (KAN-215) */

// os caminhos da app no dev (a raiz: web/manifest.webmanifest, o start_url)
var QA_CAMINHOS_DA_APP = ['/', '/index.html'];
// um caminho que se pode seguir: uma barra só no começo (nem esquema nem outro anfitrião), só com os caracteres de um caminho
var QA_CAMINHO_SEGURO = /^\/(?!\/)[A-Za-z0-9\-._~\/%]{0,199}$/;
// um endereço (#…) que se pode juntar: o do back office (#pedidos/<id>, #kanban/KAN-N: equipa-guiao.js:marcarEndereco) e as âncoras das páginas
var QA_HASH_SEGURO = /^#[A-Za-z0-9\-._~\/%:=&]{0,199}$/;
// o id de um separador ou de uma página das Definições (navegacao.js:TABS, setPage)
var QA_ID_DE_ECRA = /^[A-Za-z][\w-]{0,40}$/;
// as fichas que o «Ir para a página» reabre, pelo «Editar» delas (qaFichaDe), com o registo para os avisos
var QA_FICHAS = {
  propModal: 'do imóvel', ctModal: 'do contrato', ctPdfDescarregar: 'do contrato', editarMovimento: 'do movimento', txModal: 'do movimento',
  visitModal: 'da visita', confirmRec: 'do planeado', editRec: 'do planeado', newFromTemplate: 'do modelo', editTpl: 'do modelo', mortModal: 'da hipoteca',
};

/* O sítio de que um ticket fala, lido do contexto. Um ticket novo traz o
   caminho (ecra.caminho, qaContexto): /equipa é o back office (com o
   endereço da secção, o hash), a raiz é a app, o resto é uma página
   pública (/guias/…, /montra, com a âncora). Um de antes deduz-se da
   página que a camada escreveu (equipa-qa.js: «Back office › Pedidos» no
   back office; «/guias/… · título» nas páginas) e, na app, do separador. Na
   app vão também a página das Definições e a ficha que estava aberta. Lê o
   que vier com cuidado: o contexto foi escrito por outro aparelho.
   Recebe: c — o contexto do ticket.
   Devolve: {lugar: 'app', url: '/', tab, pagina, ficha: {tipo, id, id2?} | null}, {lugar: 'paginas' | 'equipa', url}, ou null sem sítio. */
function qaDestinoDoContexto(c) {
  var e = c && typeof c === 'object' && c.ecra && typeof c.ecra === 'object' ? c.ecra : null;
  if (!e) return null;
  var hash = typeof e.hash === 'string' && QA_HASH_SEGURO.test(e.hash) ? e.hash : '';
  var pagina = typeof e.pagina === 'string' ? e.pagina.trim() : '';
  var caminho = typeof e.caminho === 'string' && QA_CAMINHO_SEGURO.test(e.caminho) ? e.caminho : '';
  if (!caminho && /^Back office(\s|$)/.test(pagina)) caminho = '/equipa';
  if (!caminho && pagina.charAt(0) === '/') {
    var antes = pagina.split(' · ')[0].trim();
    if (QA_CAMINHO_SEGURO.test(antes)) caminho = antes;
  }
  if (caminho === '/equipa' || caminho.indexOf('/equipa/') === 0) return { lugar: 'equipa', url: '/equipa' + hash, pagina: /^Back office/.test(pagina) ? pagina.slice(0, 120) : 'Back office' };
  if (caminho && QA_CAMINHOS_DA_APP.indexOf(caminho) < 0) return { lugar: 'paginas', url: caminho + hash };
  var tab = typeof e.tab === 'string' && QA_ID_DE_ECRA.test(e.tab) ? e.tab : '';
  if (!caminho && !tab) return null;
  var f = e.ficha && typeof e.ficha === 'object' ? e.ficha : null;
  var ficha = f && typeof f.tipo === 'string' && Object.prototype.hasOwnProperty.call(QA_FICHAS, f.tipo) && typeof f.id === 'string' && f.id
    ? (typeof f.id2 === 'string' && f.id2 ? { tipo: f.tipo, id: f.id, id2: f.id2 } : { tipo: f.tipo, id: f.id }) : null;
  return { lugar: 'app', url: '/', tab: tab, pagina: tab === 'settings' && QA_ID_DE_ECRA.test(pagina) ? pagina : '', ficha: ficha };
}

/* O sítio de um ticket, se se chega lá daqui: do back office, a app e as
   páginas públicas só quando a app abre daí (QA_EQUIPA.app, como as idas
   do menu: qaHtmlMenu); de resto, sempre.
   Recebe: c — o contexto do ticket.
   Devolve: o destino (qaDestinoDoContexto), ou null. */
function qaDestinoDaqui(c) {
  var d = qaDestinoDoContexto(c);
  if (!d) return null;
  if (qaLugar() === 'equipa' && d.lugar !== 'equipa' && !(QA_EQUIPA && QA_EQUIPA.app === true)) return null;
  return d;
}

/* Onde o «Ir para a página» leva, em palavras, ao lado do botão: na app,
   o separador (a página das Definições) e a ficha; fora dela, a app abre e
   o ecrã procura-se lá (nada se promete); uma página pelo caminho; o back
   office pela secção.
   Recebe: d — o destino.
   Devolve: o texto. */
function qaOndeLeva(d) {
  if (d.lugar === 'paginas') return d.url;
  if (d.lugar === 'equipa') return d.pagina || 'Back office';
  // fora da app não há os nomes dos separadores (navegacao.js:TABS não vem na camada): nada se promete
  if (qaLugar() !== 'app') return 'Abre a app: o ecrã procura-se lá.';
  var ecra = [qaNomeDoSeparador(d.tab), d.pagina].filter(Boolean).join(' › ');
  return (ecra || 'A app') + (d.ficha ? ', com a ficha ' + QA_FICHAS[d.ficha.tipo] : '');
}

/* O «Ir para a página» de um ticket de QA (KAN-215: «Os tickets devem ter
   um botão para navegar para a página de que estão a falar»), com onde
   leva ao lado (qaOndeLeva). Sem sítio que se saiba, ou a que se chegue
   daqui, nada.
   Recebe: t — o item.
   Devolve: o HTML (texto; '' sem botão). */
function qaHtmlIr(t) {
  if (!qaTemTicket(t) || qaEPedido(t)) return '';
  var d = qaDestinoDaqui(t.context);
  if (!d) return '';
  return '<div class="qa-ir"><button type="button" class="btn" data-toca="ecra" data-click="qaIrParaPagina(\'' + jsq(t.id) + '\')">Ir para a página ' + ic('chevR', 16) + '</button>' +
    '<span class="small qa-ir-onde">' + esc(qaOndeLeva(d)) + '</span></div>';
}

/* «Ir para a página»: fecha as janelas e vai ao sítio do ticket. Na app,
   para um ecrã da app, sem sair dela (qaIrNaApp); de resto, pelo endereço
   (qaNavegar): a app (/), a página pública, o back office com a secção —
   do back office, a app e as páginas levam a origem da app (qaOrigemDaApp).
   Um formulário por guardar por baixo pergunta antes, como o X da app
   (componentes.js:fecharTodas), e então fica-se.
   Recebe: id — o id do ticket.
   Devolve: true se foi. */
function qaIrParaPagina(id) {
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === id; })[0];
  var d = t ? qaDestinoDaqui(t.context) : null;
  if (!d) { toast('Este ticket não diz de que página fala.'); return false; }
  if (!qaFecharParaIr()) return false;
  if (d.lugar === 'app' && qaLugar() === 'app') return qaIrNaApp(d);
  qaNavegar(d.lugar === 'equipa' ? d.url : qaOrigemDaApp() + d.url);
  return true;
}

/* Fecha as janelas todas antes de ir: na app pelo fecharTodas (que
   pergunta, se houver o que guardar), fora dela pelo closeAllModals.
   Devolve: true se ficaram todas fechadas. */
function qaFecharParaIr() {
  if (typeof modalStack === 'undefined' || !modalStack.length) return true;
  if (typeof fecharTodas === 'function') { fecharTodas(); qaJanelaMudou(); } else closeAllModals();
  return !modalStack.length;
}

/* Um ecrã da app, na app: o separador (navegacao.js:go; um separador
   desligado nesta conta recusa-se lá, e fica-se), a página das Definições
   (navegacao.js:goSet) e a ficha (qaAbrirFichaDoTicket). Uma ficha que já
   não existe nesta conta não parte nada: fica-se no separador, e o aviso diz.
   Recebe: d — o destino da app.
   Devolve: true se chegou ao ecrã (e à ficha, quando a há). */
function qaIrNaApp(d) {
  if (d.tab && typeof go === 'function') {
    if (tab !== d.tab || setPage) go(d.tab);
    if (tab !== d.tab) return false;
    if (d.pagina && typeof goSet === 'function') goSet(d.pagina);
  }
  if (!d.ficha) return true;
  if (qaAbrirFichaDoTicket(d.ficha)) return true;
  toast('A ficha ' + QA_FICHAS[d.ficha.tipo] + ' já não existe nesta conta' + (d.tab ? ': ficaste em ' + qaNomeDoSeparador(d.tab) : '') + '.');
  return false;
}

/* Abre a ficha de leitura de um registo pelo «Editar» que o ticket guardou
   (propModal → imovel.js:propView, ctModal → contrato.js:ctView, e as
   outras de QA_FICHAS), só se o registo existe nesta conta.
   Recebe: f — {tipo, id, id2?}.
   Devolve: true se a abriu. */
function qaAbrirFichaDoTicket(f) {
  var id = f.id;
  var tem = function (k) { return typeof db !== 'undefined' && db && Array.isArray(db[k]) && db[k].some(function (x) { return x && x.id === id; }); };
  var casa = typeof prop === 'function' ? prop(id) : null;
  var abrir = null;
  if (f.tipo === 'propModal' && casa && typeof propView === 'function') abrir = function () { propView(id); };
  if ((f.tipo === 'ctModal' || f.tipo === 'ctPdfDescarregar') && typeof contract === 'function' && contract(id) && typeof ctView === 'function') abrir = function () { ctView(id); };
  if ((f.tipo === 'editarMovimento' || f.tipo === 'txModal') && tem('transactions') && typeof txView === 'function') abrir = function () { txView(id); };
  if (f.tipo === 'visitModal' && tem('visits') && typeof visView === 'function') abrir = function () { visView(id); };
  if ((f.tipo === 'confirmRec' || f.tipo === 'editRec') && tem('recurring') && typeof recView === 'function') abrir = function () { recView(id); };
  if ((f.tipo === 'newFromTemplate' || f.tipo === 'editTpl') && tem('templates') && typeof tplView === 'function') abrir = function () { tplView(id); };
  if (f.tipo === 'mortModal' && casa && f.id2 && typeof findLoan === 'function' && findLoan(casa, f.id2) && typeof mortView === 'function') abrir = function () { mortView(id, f.id2); };
  if (!abrir) return false;
  abrir();
  return true;
}

/* Vai para um endereço neste separador (no WebView da APK de dev, o mesmo,
   com o cookie da sessão). Já lá estando (o mesmo caminho e o mesmo
   endereço), fica: as janelas já fecharam.
   Recebe: url — o caminho, com o hash.
   Devolve: nada. */
function qaNavegar(url) {
  var aqui = '';
  try { aqui = String(location.pathname || '') + String(location.hash || ''); } catch (e) {}
  if (url === aqui) return;
  location.href = url;
}

/* ----------------------------------------------------------- novo ticket */

/* Abre a janela «Novo ticket de QA» (folha de baixo no telemóvel): a
   descrição obrigatória, a gravidade opcional, a captura de ecrã (escolher,
   ou colar com Ctrl+V em qualquer sítio da janela), os anexos (KAN-165:
   imagens e documentos, até dez) e o que vai junto, já à vista. O contexto é o do ecrã de quando se abriu o menu — com a janela já
   aberta, seria o da própria janela.
   Devolve: nada — abre a janela. */
function qaNovoTicket() {
  var ctx = qaContextoGuardado || qaContexto();
  var r = { gravidade: '', imagem: null, url: '', id: '', aEnviar: false, contexto: ctx, camada: null, anexos: [], imagemSubiu: false };
  qaRascunho = r;
  var L = openModal('Novo ticket de QA', qaHtmlNovo(ctx),
    '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>' +
    '<button type="button" class="btn primary" id="qa_enviar" data-toca="dados" data-click="qaEnviar()">Enviar ticket</button>');
  r.camada = L || null;
  if (!L) return;
  qaMarcarJanela(L);
  L.aoFechar = function () {
    if (r.url) { try { URL.revokeObjectURL(r.url); } catch (e) {} r.url = ''; }
    qaLargarEscolhidos(r.anexos);
    if (qaRascunho === r) qaRascunho = null;
  };
  if (L.el && typeof L.el.addEventListener === 'function') L.el.addEventListener('paste', qaColar);
}

/* O corpo da janela «Novo ticket de QA».
   Recebe: ctx — o contexto que vai junto.
   Devolve: o HTML (texto). */
function qaHtmlNovo(ctx) {
  var opcao = function (v, rotulo) {
    return '<button type="button" role="radio" aria-checked="' + (v === '' ? 'true' : 'false') + '" data-g="' + v + '" data-toca="rascunho" data-click="qaGravidade(\'' + v + '\')">' + rotulo + '</button>';
  };
  return '<div class="form qa-form">' +
    '<div class="qa-campo"><label>Descrição <span class="req">*</span>' +
      '<textarea id="qa_desc" class="u-minh-130px" maxlength="4000" data-input="qaDescEscrita(this)" ' +
      'placeholder="Ex: Na lista dos contratos, tocar no filtro do imóvel fecha a janela em vez de a abrir."></textarea></label>' +
      '<span class="small qa-conta" id="qa_desc_n" aria-hidden="true">0 / 4000</span>' +
      '<div class="hint">O que fizeste, o que esperavas e o que aconteceu.</div></div>' +
    '<div><div class="flabel" id="qa_grav_rot">Gravidade</div>' +
      '<div class="segm qa-gravidade" role="radiogroup" aria-labelledby="qa_grav_rot">' + opcao('', 'Nenhuma') +
        QA_GRAVIDADES.map(function (g) { return opcao(g.v, g.rotulo); }).join('') + '</div></div>' +
    '<div class="qa-captura"><div class="flabel">Captura de ecrã</div>' +
      '<div id="qa_img">' + qaHtmlImagem('') + '</div>' +
      '<p class="erro-campo" id="qa_img_erro" role="alert"></p>' +
      '<input type="file" id="qa_img_in" accept="image/png,image/jpeg,image/webp,image/gif" class="u-d-none" data-change="qaEscolheuImagem(this)">' +
      '<input type="hidden" id="qa_img_tem" value=""></div>' +
    qaHtmlCaixaAnexos('novo') +
    fold('qaJunto', 'O que vai junto', '<p class="hint">Vai com o ticket, para quem o for resolver saber onde estavas. Quem o escreveu fica guardado com ele.</p>' + qaHtmlContexto(ctx), { icon: 'info' }) +
    '<div id="qa_e" class="small u-c-v-danger" role="alert"></div>' +
    '</div>';
}

/* A caixa da captura: sem imagem, o botão de escolher e a dica de colar;
   com ela, a pré-visualização e «Remover»; a preparar, a roda.
   Recebe: url — o object URL da imagem ('' sem imagem; 'a-preparar' enquanto encolhe).
   Devolve: o HTML (texto). */
function qaHtmlImagem(url) {
  if (url === 'a-preparar') return '<div class="qa-preparar"><span class="roda" aria-hidden="true"></span><span>A preparar a imagem…</span></div>';
  if (url) {
    return '<div class="qa-previa"><img src="' + esc(url) + '" alt="A captura de ecrã que vai com o ticket">' +
      '<button type="button" class="btn sm" data-toca="rascunho" data-click="qaRemoverImagem()">' + ic('trash', 14) + ' Remover</button></div>';
  }
  return '<button type="button" class="btn sm" data-toca="rascunho" data-click="abrirSeletorFicheiros(\'qa_img_in\')">' + ic('photo', 14) + ' Escolher imagem</button>' +
    '<p class="hint qa-colar">Ou cola-a aqui com Ctrl+V. Antes de subir, fica mais leve.</p>';
}

/* O contador de caracteres da descrição.
   Recebe: el — a caixa de texto (o this da ação).
   Devolve: nada. */
function qaDescEscrita(el) {
  var n = document.getElementById('qa_desc_n');
  if (n && el) n.textContent = String(el.value || '').length + ' / 4000';
}

/* Escolhe a gravidade no segmentado (vazio quer dizer nenhuma).
   Recebe: v — '', 'bloqueia', 'incomoda' ou 'detalhe'.
   Devolve: nada — marca a escolha (aria-checked) na janela. */
function qaGravidade(v) {
  if (!qaRascunho) return;
  var ok = v === '' || QA_GRAVIDADES.some(function (g) { return g.v === v; });
  if (!ok) return;
  qaRascunho.gravidade = v;
  var corpo = typeof modalBodyEl === 'function' ? modalBodyEl() : null;
  if (!corpo || typeof corpo.querySelectorAll !== 'function') return;
  [].slice.call(corpo.querySelectorAll('.qa-gravidade [role="radio"]')).forEach(function (b) {
    b.setAttribute('aria-checked', b.getAttribute('data-g') === v ? 'true' : 'false');
  });
}

/* A imagem escolhida no seletor de ficheiros.
   Recebe: input — o <input type="file"> (o this da ação).
   Devolve: nada. */
function qaEscolheuImagem(input) {
  var f = input && input.files && input.files[0];
  try { input.value = ''; } catch (e) {}
  if (f) qaReceberImagem(f);
}

/* Colar (Ctrl+V) na janela «Novo ticket»: se o que se cola traz uma imagem,
   é a captura — ou, com a captura já posta, mais um anexo (qaJuntarAnexos);
   texto cola-se na caixa como sempre.
   Recebe: e — o ClipboardEvent do paste (ouvido na janela).
   Devolve: true se tinha uma imagem. */
function qaColar(e) {
  var dados = e && e.clipboardData;
  if (!dados || !qaRascunho) return false;
  var f = qaImagemColada(dados);
  if (!f) return false;
  if (typeof e.preventDefault === 'function') e.preventDefault();
  if (qaRascunho.imagem) qaJuntarAnexos('novo', [f]);
  else qaReceberImagem(f);
  return true;
}

/* A imagem que vem num colar (Ctrl+V), nos ficheiros ou nos itens.
   Recebe: dados — o clipboardData.
   Devolve: o File, ou null sem imagem. */
function qaImagemColada(dados) {
  var f = null;
  [].slice.call(dados.files || []).some(function (x) { if (x && /^image\//.test(x.type)) { f = x; return true; } return false; });
  if (!f) {
    [].slice.call(dados.items || []).some(function (it) {
      if (it && it.kind === 'file' && /^image\//.test(it.type)) { f = it.getAsFile(); return !!f; }
      return false;
    });
  }
  return f || null;
}

/* Uma imagem chegou (escolhida ou colada): encolhe-a (qaEncolherImagem) e
   mostra-a; se não der, diz porquê junto da caixa.
   Recebe: f — o File ou Blob.
   Devolve: Promise que acaba quando a imagem está pronta (ou recusada). */
function qaReceberImagem(f) {
  var r = qaRascunho;
  if (!r || !f) return Promise.resolve(false);
  qaErroImagem('');
  if (!/^image\//.test(f.type || '')) { qaErroImagem('Isso não é uma imagem. Escolhe um PNG, um JPEG ou um WebP.'); return Promise.resolve(false); }
  qaPintarImagem('a-preparar');
  return qaEncolherImagem(f).then(function (blob) {
    if (qaRascunho !== r) return false;
    qaPorImagem(blob);
    return true;
  }, function (err) {
    if (qaRascunho !== r) return false;
    qaPintarImagem(r.url);
    qaErroImagem((err && err.message) || 'Não deu para ler esta imagem.');
    return false;
  });
}

/* Encolhe uma imagem para subir: o lado maior até QA_IMAGEM_LADO, em WebP
   (JPEG onde o browser não escreve WebP), e abaixo do teto do servidor.
   Nunca amplia. Sem o createImageBitmap, ou com uma imagem que ele não lê,
   sobe a original se for de um tipo aceite e couber.
   Recebe: f — o File ou Blob da imagem; teto (opcional) — os bytes que
   cabem (QA_IMAGEM_MAX na captura, QA_ANEXO_MAX num anexo).
   Devolve: Promise com o Blob pronto; rejeita com um Error de mensagem
   para a pessoa. */
function qaEncolherImagem(f, teto) {
  var max = teto || QA_IMAGEM_MAX;
  var original = function () {
    if (/^image\/(png|jpeg|webp)$/.test(f.type || '') && f.size <= max) return f;
    throw new Error(f.size > max ? 'A imagem é grande de mais. Escolhe uma até ' + Math.round(max / 1048576) + ' MB.' : 'Esta imagem não se deixa ler. Experimenta um PNG, um JPEG ou um WebP.');
  };
  if (typeof createImageBitmap !== 'function') return Promise.resolve().then(original);
  return createImageBitmap(f).then(function (bm) {
    var k = Math.min(1, QA_IMAGEM_LADO / Math.max(bm.width || 1, bm.height || 1));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
    var g = typeof c.getContext === 'function' ? c.getContext('2d') : null;
    if (!g || typeof c.toBlob !== 'function') { try { bm.close(); } catch (e) {} return original(); }
    g.drawImage(bm, 0, 0, c.width, c.height);
    try { bm.close(); } catch (e) {}
    var cabe = function (b, tipo) { return !!b && b.size > 0 && b.size <= max && (!tipo || b.type === tipo); };
    return qaCanvasBlob(c, 'image/webp', 0.85).then(function (b) {
      if (cabe(b, 'image/webp')) return b;
      return qaCanvasBlob(c, 'image/jpeg', 0.82).then(function (j) {
        if (cabe(j)) return j;
        return qaCanvasBlob(c, 'image/jpeg', 0.6).then(function (j2) { return cabe(j2) ? j2 : original(); });
      });
    });
  }, function () { return original(); });
}

/* O toBlob de um canvas, numa promessa.
   Recebe: c — o canvas; tipo — o tipo pedido; q — a qualidade.
   Devolve: Promise com o Blob (ou null se o browser não deu nenhum). */
function qaCanvasBlob(c, tipo, q) {
  return new Promise(function (ok) { try { c.toBlob(function (b) { ok(b || null); }, tipo, q); } catch (e) { ok(null); } });
}

/* A captura passa a ser esta: pré-visualiza, marca a janela como mexida (o
   fecho por abandono pergunta) e liberta a anterior.
   Recebe: blob — a imagem já encolhida.
   Devolve: nada. */
function qaPorImagem(blob) {
  var r = qaRascunho;
  if (!r) return;
  if (r.url) { try { URL.revokeObjectURL(r.url); } catch (e) {} }
  r.imagem = blob;
  r.url = '';
  try { r.url = URL.createObjectURL(blob); } catch (e) {}
  qaPintarImagem(r.url || '');
  var tem = document.getElementById('qa_img_tem');
  if (tem) tem.value = '1';
  if (r.camada) r.camada.tocado = true;
}

/* Remove a captura do ticket que se está a escrever.
   Devolve: nada. */
function qaRemoverImagem() {
  var r = qaRascunho;
  if (!r) return;
  if (r.url) { try { URL.revokeObjectURL(r.url); } catch (e) {} }
  r.imagem = null; r.url = '';
  qaPintarImagem('');
  qaErroImagem('');
  var tem = document.getElementById('qa_img_tem');
  if (tem) tem.value = '';
}

/* Repinta a caixa da captura (#qa_img).
   Recebe: url — o que o qaHtmlImagem recebe.
   Devolve: nada. */
function qaPintarImagem(url) {
  var caixa = document.getElementById('qa_img');
  if (caixa) caixa.innerHTML = qaHtmlImagem(url);
}

/* Escreve (ou apaga) o erro da captura, por baixo da caixa.
   Recebe: msg — a frase ('' apaga).
   Devolve: nada. */
function qaErroImagem(msg) {
  var p = document.getElementById('qa_img_erro');
  if (p) p.textContent = msg || '';
}

/* O botão de enviar diz o que está a acontecer: «A enviar…» (desligado)
   durante o pedido; depois de o ticket já estar guardado e só a imagem ter
   falhado, «Enviar a imagem»; e só os anexos, «Enviar os anexos».
   Recebe: ocupado — true durante o envio.
   Devolve: nada. */
function qaBotaoEnviar(ocupado) {
  var b = document.getElementById('qa_enviar'), r = qaRascunho;
  if (!b) return;
  b.disabled = !!ocupado;
  if (ocupado) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
  b.textContent = ocupado ? 'A enviar…' : (r && r.id ? (r.imagem && !r.imagemSubiu ? 'Enviar a imagem' : 'Enviar os anexos') : 'Enviar ticket');
}

/* Envia o ticket: a descrição (obrigatória: componentes.js:falhaCampo), a
   gravidade e o contexto num POST, depois a captura num PUT e, a seguir, os
   anexos, um a um (qaSubirEscolhidos). Se o ticket ficou guardado e só a
   imagem ou algum anexo falhou, a janela fica aberta, a dizê-lo, e «Enviar
   a imagem» (ou «Enviar os anexos») tenta outra vez só o que falta (nunca
   um ticket repetido, nem um anexo que já subiu). Com uma imagem ainda a
   preparar, espera-se por ela. Com tudo certo fecha e avisa, e o número
   por concluir atualiza-se.
   Devolve: Promise com true se o ticket ficou enviado por inteiro. */
function qaEnviar() {
  var r = qaRascunho;
  if (!r || r.aEnviar) return Promise.resolve(false);
  var erro = document.getElementById('qa_e');
  if (erro) erro.textContent = '';
  var texto = String(val('qa_desc') || '').trim();
  if (!r.id && !texto) { falhaCampo('qa_desc', 'Escreve o que viste.'); return Promise.resolve(false); }
  if (qaAPreparar(r.anexos)) { qaErroAnexos('novo', 'Espera que as imagens fiquem prontas.'); return Promise.resolve(false); }
  r.aEnviar = true;
  qaBotaoEnviar(true);
  var criar = r.id ? Promise.resolve({ id: r.id }) :
    api('POST', '/api/qa', { body: texto, severity: r.gravidade || null, context: r.contexto });
  return criar.then(function (res) {
    if (!res || !res.id) throw new Error('O servidor não devolveu o ticket.');
    r.id = res.id;
    var desc = document.getElementById('qa_desc');
    if (desc) desc.readOnly = true;
    if (!r.imagem || r.imagemSubiu) return true;
    return qaSubirImagem(r.id, r.imagem).then(function () { r.imagemSubiu = true; return true; }, function (e) { e.daImagem = true; throw e; });
  }).then(function () {
    return qaSubirEscolhidos(r.id, r.anexos, null, 'novo');
  }).then(function (falha) {
    if (falha) { var e = new Error(falha); e.dosAnexos = true; throw e; }
    r.aEnviar = false;
    var aberta = r.camada && typeof modalStack !== 'undefined' && modalStack.indexOf(r.camada) > -1;
    if (aberta && modalTop() === r.camada) closeModal();
    if (qaRascunho === r) qaRascunho = null;
    var n = r.anexos.length;
    toast('Ticket enviado' + (r.imagem ? ', com a captura' : '') + (n ? (r.imagem ? ' e ' : ', com ') + (n === 1 ? 'um anexo' : n + ' anexos') : '') + '.');
    qaCarregar();
    return true;
  }).catch(function (e) {
    r.aEnviar = false;
    qaBotaoEnviar(false);
    var msg = (e && e.message) || 'Não deu para enviar.';
    if (e && e.daImagem) {
      msg = 'O ticket ficou guardado, mas a captura não subiu: ' + msg + ' Toca em «Enviar a imagem» para tentar outra vez.';
      qaCarregar();
    } else if (e && e.dosAnexos) {
      msg = 'O ticket ficou guardado, mas ' + msg + ' Toca em «Enviar os anexos» para tentar outra vez.';
      qaCarregar();
    }
    var el = document.getElementById('qa_e');
    if (el) el.textContent = msg;
    else toast(msg);
    return false;
  });
}

/* Sobe a captura de um ticket (PUT /api/qa/:id/imagem), com os bytes no
   corpo e o tipo no Content-Type, como os anexos (cloud/anexos.js:subirAnexo).
   Recebe: id — o id do ticket; blob — a imagem.
   Devolve: Promise que resolve em true; rejeita com um Error com a frase do
   servidor (ou «Sem ligação ao servidor.»). */
function qaSubirImagem(id, blob) {
  var h = typeof cabecalhosDaSessao === 'function' ? cabecalhosDaSessao() : {};
  h['Content-Type'] = blob.type || 'application/octet-stream';
  var caminho = '/api/qa/' + encodeURIComponent(id) + '/imagem';
  return fetch(caminho, { method: 'PUT', headers: h, body: blob, credentials: 'same-origin' })
    .then(function (resp) {
      if (typeof rastoPoe === 'function') rastoPoe('PUT /api/qa/…/imagem → ' + resp.status);
      if (resp.ok) return true;
      return Promise.resolve(typeof resp.json === 'function' ? resp.json() : {}).catch(function () { return {}; }).then(function (j) {
        var e = new Error((j && j.error) || ('Erro ' + resp.status + '.'));
        e.status = resp.status;
        throw e;
      });
    }, function () {
      if (typeof rastoPoe === 'function') rastoPoe('PUT /api/qa/…/imagem → sem rede');
      throw new Error('Sem ligação ao servidor.');
    });
}

/* ----------------------------------------------------------- os anexos */

/* Os anexos (KAN-165: «Devo poder anexar imagens ou documentos aos tickets
   no pill. Responder a tickets com imagens ou ficheiros.»): no «Novo
   ticket» (onde: 'novo', em qaRascunho.anexos) e na resposta de um ticket
   aberto (onde: 'com', em qaCamadaTicket.qaEscolhidos) escolhem-se até dez
   ficheiros — imagens, encolhidas aqui como a captura (qaEncolherImagem), e
   PDF, Word, Excel, PowerPoint, texto e CSV até 10 MB —, que sobem um a um
   para o cartão do ticket no kanban (PUT /api/qa/:id/anexos; o servidor lê
   o tipo dos bytes, rotas/kanban.js:ficheiroDoPedido). Cada escolhido é
   {chave, ficheiro (o Blob a subir), nome, tamanho, imagem (bool), url (a
   miniatura, object URL), estado ('a-preparar', 'pronto', 'subiu' ou
   'falhou'), erro}. */

/* A lista dos escolhidos de um sítio.
   Recebe: onde — 'novo' ou 'com'.
   Devolve: a lista (vazia quando o sítio não está aberto). */
function qaEscolhidosDe(onde) {
  if (onde === 'novo') return qaRascunho ? qaRascunho.anexos : [];
  var L = qaCamadaTicket;
  if (!L) return [];
  if (!Array.isArray(L.qaEscolhidos)) L.qaEscolhidos = [];
  return L.qaEscolhidos;
}

/* A caixa dos anexos de um sítio, nasce com a janela: o rótulo (no «Novo
   ticket»), os escolhidos (qaHtmlEscolhidos), o erro e o seletor escondido.
   Recebe: onde — 'novo' ou 'com'.
   Devolve: o HTML (texto). */
function qaHtmlCaixaAnexos(onde) {
  var p = onde === 'novo' ? 'qa_anx' : 'qa_com_anx';
  return '<div class="qa-anexar' + (onde === 'novo' ? '' : ' qa-anexar-com') + '">' +
    (onde === 'novo' ? '<div class="flabel" id="qa_anx_rot">Anexos</div>' : '') +
    '<div id="' + p + '">' + qaHtmlEscolhidos(onde) + '</div>' +
    '<p class="erro-campo" id="' + p + '_erro" role="alert"></p>' +
    '<input type="file" id="' + p + '_in" multiple accept="' + QA_ANEXOS_ACEITA + '" class="u-d-none" data-change="qaEscolheuAnexos(this,\'' + onde + '\')">' +
    '</div>';
}

/* Os escolhidos de um sítio, cada um com a miniatura (uma imagem) ou o
   ícone do ficheiro, o nome, o tipo e o tamanho (ou «A preparar…», ou o
   erro), e «Remover»; no «Novo ticket», por baixo, «Anexar ficheiros» e o
   que se aceita (na resposta, o «Anexar» vive ao lado do «Comentar»).
   Recebe: onde — 'novo' ou 'com'.
   Devolve: o HTML (texto). */
function qaHtmlEscolhidos(onde) {
  var lista = qaEscolhidosDe(onde), seletor = onde === 'novo' ? 'qa_anx_in' : 'qa_com_anx_in';
  var itens = lista.length ? '<ul class="qa-escolhidos" aria-label="Ficheiros a anexar">' + lista.map(function (a) {
    var meta = a.estado === 'a-preparar' ? 'A preparar…' : a.estado === 'falhou' ? (a.erro || 'Não subiu.') : a.estado === 'subiu' ? 'Anexado' : qaMetaDoAnexo(a.nome, a.tamanho);
    return '<li class="qa-escolhido' + (a.estado === 'falhou' ? ' falhou' : '') + '">' +
      (a.imagem && a.url ? '<img class="qa-escolhido-mini" src="' + esc(a.url) + '" alt="">' : '<span class="qa-escolhido-ic" aria-hidden="true">' + (a.estado === 'a-preparar' ? '<span class="roda"></span>' : ic(a.imagem ? 'photo' : 'contract', 18)) + '</span>') +
      '<span class="qa-escolhido-txt"><span class="qa-escolhido-nome">' + esc(a.nome) + '</span><span class="small">' + esc(meta) + '</span></span>' +
      (a.estado === 'subiu' ? '' : '<button type="button" class="qa-escolhido-x" data-toca="rascunho" data-click="qaRemoverEscolhido(\'' + onde + '\',\'' + jsq(a.chave) + '\')" aria-label="Remover ' + esc(a.nome) + '">' + ic('x', 16) + '</button>') +
      '</li>';
  }).join('') + '</ul>' : '';
  if (onde !== 'novo') return itens;
  return itens + '<button type="button" class="btn sm" data-toca="rascunho" data-click="abrirSeletorFicheiros(\'' + seletor + '\')"' +
    (lista.length >= QA_ANEXOS_ENVIO ? ' disabled' : '') + '>' + ic('clip', 14) + ' Anexar ficheiros</button>' +
    '<p class="hint">Imagens, PDF, Word, Excel, PowerPoint, texto ou CSV, até 10 MB cada e ' + QA_ANEXOS_ENVIO + ' de uma vez.</p>';
}

/* O tipo e o tamanho de um anexo, numa linha curta: «PDF · 120 KB».
   Recebe: nome — o nome do ficheiro; tamanho — em bytes.
   Devolve: o texto. */
function qaMetaDoAnexo(nome, tamanho) {
  var m = /\.([A-Za-z0-9]{1,5})$/.exec(String(nome || ''));
  var tipo = m && QA_NOMES_DOS_FICHEIROS[m[1].toLowerCase()] ? QA_NOMES_DOS_FICHEIROS[m[1].toLowerCase()] : 'Ficheiro';
  return tipo + ' · ' + qaTamanhoLegivel(tamanho);
}

/* Um tamanho em bytes para ler: KB abaixo de 1 MB (pelo menos 1), MB com uma casa.
   Recebe: n — os bytes.
   Devolve: o texto («120 KB», «2,4 MB»). */
function qaTamanhoLegivel(n) {
  n = Number(n) || 0;
  if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
  return (Math.round(n / 104857.6) / 10).toString().replace('.', ',') + ' MB';
}

/* O nome de uma imagem depois de encolhida: a extensão passa a ser a do
   tipo novo (foto.heic que saiu em WebP fica foto.webp).
   Recebe: nome — o nome original; tipo — o tipo do Blob.
   Devolve: o nome. */
function qaNomeComTipo(nome, tipo) {
  var ext = tipo === 'image/webp' ? 'webp' : tipo === 'image/jpeg' ? 'jpg' : tipo === 'image/png' ? 'png' : '';
  var base = String(nome || 'imagem').replace(/\.[A-Za-z0-9]{1,5}$/, '') || 'imagem';
  return ext ? base + '.' + ext : String(nome || 'imagem');
}

/* Ficheiros escolhidos no seletor.
   Recebe: input — o <input type="file" multiple> (o this da ação); onde — 'novo' ou 'com'.
   Devolve: nada. */
function qaEscolheuAnexos(input, onde) {
  var fs = input && input.files ? [].slice.call(input.files) : [];
  try { input.value = ''; } catch (e) {}
  if (fs.length) qaJuntarAnexos(onde, fs);
}

/* Junta ficheiros aos escolhidos de um sítio: as imagens encolhem-se (até
   o lado maior ter QA_IMAGEM_LADO, abaixo de QA_ANEXO_MAX), os documentos
   vão como estão. Recusa logo, junto da caixa, o que passa das dez de uma
   vez, o que não é de um tipo aceite (pela extensão; o servidor confirma
   pelos bytes) e um documento acima de 10 MB.
   Recebe: onde — 'novo' ou 'com'; fs — os File (ou Blob com nome).
   Devolve: Promise que acaba quando as imagens estão prontas. */
function qaJuntarAnexos(onde, fs) {
  var lista = qaEscolhidosDe(onde), dono = onde === 'novo' ? qaRascunho : qaCamadaTicket;
  if (!dono) return Promise.resolve(false);
  var recusas = [], esperas = [];
  qaErroAnexos(onde, '');
  (fs || []).forEach(function (f) {
    if (!f) return;
    var nome = String(f.name || 'imagem');
    var imagem = /^image\//.test(f.type || '') || /\.(png|jpe?g|webp|gif|heic|heif)$/i.test(nome);
    if (lista.filter(function (a) { return a.estado !== 'subiu'; }).length >= QA_ANEXOS_ENVIO) { recusas.push('Vão até ' + QA_ANEXOS_ENVIO + ' ficheiros de cada vez.'); return; }
    if (!imagem && !QA_EXT_DOCUMENTO.test(nome)) { recusas.push('«' + nome + '» não entra: aceitam-se imagens, PDF, Word, Excel, PowerPoint, texto e CSV.'); return; }
    if (!imagem && f.size > QA_ANEXO_MAX) { recusas.push('«' + nome + '» é grande de mais (máx. 10 MB).'); return; }
    var a = { chave: 'a' + (++QA_SEQ_ANEXO), ficheiro: imagem ? null : f, nome: nome, tamanho: f.size || 0, imagem: imagem, url: '', estado: imagem ? 'a-preparar' : 'pronto', erro: '' };
    lista.push(a);
    if (!imagem) return;
    esperas.push(qaEncolherImagem(f, QA_ANEXO_MAX).then(function (blob) {
      if (lista.indexOf(a) < 0) return;
      a.ficheiro = blob; a.tamanho = blob.size; a.nome = qaNomeComTipo(nome, blob.type); a.estado = 'pronto';
      try { a.url = URL.createObjectURL(blob); } catch (e) { a.url = ''; }
      qaPintarEscolhidos(onde);
    }, function (err) {
      var i = lista.indexOf(a);
      if (i > -1) lista.splice(i, 1);
      qaPintarEscolhidos(onde);
      qaErroAnexos(onde, '«' + nome + '»: ' + ((err && err.message) || 'não deu para ler esta imagem.'));
    }));
  });
  if (onde === 'novo' && dono.camada && lista.length) dono.camada.tocado = true;
  qaPintarEscolhidos(onde);
  if (recusas.length) qaErroAnexos(onde, recusas.filter(function (x, i) { return recusas.indexOf(x) === i; }).join(' '));
  return Promise.all(esperas).then(function () { return true; });
}

/* Tira um escolhido (ainda por subir) de um sítio, e larga a miniatura dele.
   Recebe: onde — 'novo' ou 'com'; chave — a do escolhido.
   Devolve: nada. */
function qaRemoverEscolhido(onde, chave) {
  var lista = qaEscolhidosDe(onde);
  for (var i = 0; i < lista.length; i++) {
    if (lista[i].chave !== chave) continue;
    qaLargarEscolhidos(lista.splice(i, 1));
    break;
  }
  qaErroAnexos(onde, '');
  qaPintarEscolhidos(onde);
  if (onde === 'com') qaBotaoComentar(false);
}

/* Liberta as miniaturas de uns escolhidos (os object URL).
   Recebe: lista — os escolhidos.
   Devolve: nada. */
function qaLargarEscolhidos(lista) {
  (lista || []).forEach(function (a) { if (a && a.url) { try { URL.revokeObjectURL(a.url); } catch (e) {} a.url = ''; } });
}

/* Há uma imagem ainda a encolher?
   Recebe: lista — os escolhidos.
   Devolve: true ou false. */
function qaAPreparar(lista) {
  return (lista || []).some(function (a) { return a.estado === 'a-preparar'; });
}

/* Repinta os escolhidos de um sítio, se a caixa estiver no ecrã.
   Recebe: onde — 'novo' ou 'com'.
   Devolve: nada. */
function qaPintarEscolhidos(onde) {
  var caixa = document.getElementById(onde === 'novo' ? 'qa_anx' : 'qa_com_anx');
  if (caixa) caixa.innerHTML = qaSemEtiquetas(qaHtmlEscolhidos(onde));
}

/* Escreve (ou apaga) o erro dos anexos de um sítio, por baixo da caixa.
   Recebe: onde — 'novo' ou 'com'; msg — a frase ('' apaga).
   Devolve: nada. */
function qaErroAnexos(onde, msg) {
  var p = document.getElementById(onde === 'novo' ? 'qa_anx_erro' : 'qa_com_anx_erro');
  if (p) p.textContent = msg || '';
}

/* Sobe os escolhidos que ainda não subiram, um de cada vez, para o cartão
   do item (qaSubirAnexo), com o id do comentário numa resposta. Cada um
   fica 'subiu' ou 'falhou' (com a frase do servidor), e a caixa repinta-se.
   Recebe: id — o id do item; lista — os escolhidos; comentarioId — o do
   comentário (ou null); onde — 'novo' ou 'com' (para repintar).
   Devolve: Promise com '' quando subiram todos, ou a frase do que falhou. */
function qaSubirEscolhidos(id, lista, comentarioId, onde) {
  var porSubir = (lista || []).filter(function (a) { return a.estado !== 'subiu' && a.ficheiro; });
  var falhas = [];
  return porSubir.reduce(function (p, a) {
    return p.then(function () {
      return qaSubirAnexo(id, a, comentarioId).then(function () { a.estado = 'subiu'; a.erro = ''; }, function (e) {
        a.estado = 'falhou'; a.erro = (e && e.message) || 'Não subiu.';
        falhas.push(a);
      }).then(function () { qaPintarEscolhidos(onde); });
    });
  }, Promise.resolve()).then(function () {
    if (!falhas.length) return '';
    return (falhas.length === 1 ? 'o anexo «' + falhas[0].nome + '» não subiu: ' : falhas.length + ' anexos não subiram: ') + falhas[0].erro;
  });
}

/* Sobe um anexo para o cartão do item (PUT /api/qa/:id/anexos), com os
   bytes no corpo, o nome no X-Nome e, numa resposta, o comentário no
   X-Comentario, como a captura (qaSubirImagem).
   Recebe: id — o id do item; a — o escolhido; comentarioId — o do comentário (ou null).
   Devolve: Promise com o anexo que o servidor devolveu; rejeita com um Error
   com a frase do servidor (ou «Sem ligação ao servidor.»). */
function qaSubirAnexo(id, a, comentarioId) {
  var h = typeof cabecalhosDaSessao === 'function' ? cabecalhosDaSessao() : {};
  h['Content-Type'] = (a.ficheiro && a.ficheiro.type) || 'application/octet-stream';
  h['X-Nome'] = encodeURIComponent(a.nome);
  if (comentarioId) h['X-Comentario'] = String(comentarioId);
  return fetch('/api/qa/' + encodeURIComponent(id) + '/anexos', { method: 'PUT', headers: h, body: a.ficheiro, credentials: 'same-origin' })
    .then(function (resp) {
      if (typeof rastoPoe === 'function') rastoPoe('PUT /api/qa/…/anexos → ' + resp.status);
      return Promise.resolve(typeof resp.json === 'function' ? resp.json() : {}).catch(function () { return {}; }).then(function (j) {
        if (resp.ok) return (j && j.anexo) || {};
        var e = new Error((j && j.error) || ('Erro ' + resp.status + '.'));
        e.status = resp.status;
        throw e;
      });
    }, function () {
      if (typeof rastoPoe === 'function') rastoPoe('PUT /api/qa/…/anexos → sem rede');
      throw new Error('Sem ligação ao servidor.');
    });
}

/* Os anexos que já estão num item ou num comentário, na janela do ticket:
   as imagens numa grelha de miniaturas (que se pedem à parte, com a sessão:
   qaCarregarMiniaturas) que abrem em grande (qaVerAnexo); os documentos
   numa linha com o ícone, o nome, o tipo e o tamanho, que descarrega
   (qaAbrirAnexo). Uma miniatura que a guarda já tem (g) vem logo com a
   imagem, sem a roda: repintar a lista não a faz piscar (KAN-245).
   Recebe: lista — os anexos (rotas/qa.js:anexoDaPilula); rotulo — o nome da lista para o leitor de ecrã;
   g (opcional) — a guarda da janela (qaGuardaNova).
   Devolve: o HTML (texto, '' sem anexos). */
function qaHtmlAnexos(lista, rotulo, g) {
  var as = (Array.isArray(lista) ? lista : []).filter(function (a) { return a && typeof a.id === 'string'; });
  if (!as.length) return '';
  var imgs = as.filter(function (a) { return a.imagem; }), docs = as.filter(function (a) { return !a.imagem; });
  return '<div class="qa-anexos" role="group" aria-label="' + esc(rotulo || 'Anexos') + '">' +
    (imgs.length ? '<ul class="qa-anexos-imgs">' + imgs.map(function (a) {
      var url = g && g.urlsAnx ? g.urlsAnx[a.id] : '';
      return '<li><button type="button" class="qa-anexo-img" data-toca="camada" data-click="qaVerAnexo(\'' + jsq(a.id) + '\')" aria-label="Ver a imagem ' + esc(a.nome) + '">' +
        (url ? '<span class="qa-anexo-mini" data-anx="' + esc(a.id) + '"><img src="' + esc(url) + '" alt="' + esc(a.nome || 'Imagem anexa') + '"></span></button></li>'
          : '<span class="qa-anexo-mini a-carregar" data-anx="' + esc(a.id) + '"></span></button></li>');
    }).join('') + '</ul>' : '') +
    (docs.length ? '<ul class="qa-anexos-docs">' + docs.map(function (a) {
      return '<li><button type="button" class="qa-anexo-doc" data-toca="vista" data-click="qaAbrirAnexo(\'' + jsq(a.id) + '\')">' +
        '<span class="qa-anexo-ic" aria-hidden="true">' + ic('contract', 18) + '</span>' +
        '<span class="qa-anexo-txt"><span class="qa-anexo-nome">' + esc(a.nome) + '</span><span class="small">' + esc(qaMetaDoAnexo(a.nome, a.tamanho)) + '</span></span>' +
        '<span class="qa-so-leitor">Descarregar</span></button></li>';
    }).join('') + '</ul>' : '') +
    '</div>';
}

/* Um anexo da janela de um ticket, pelo id: nos do cartão ou nos dos comentários.
   Recebe: L — a camada do ticket; id — o id do anexo.
   Devolve: o anexo, ou null. */
function qaAnexoDaJanela(L, id) {
  var todos = (Array.isArray(L && L.qaAnexos) ? L.qaAnexos : []).slice();
  (Array.isArray(L && L.qaComs) ? L.qaComs : []).forEach(function (c) { if (c && Array.isArray(c.anexos)) todos = todos.concat(c.anexos); });
  return todos.filter(function (a) { return a && a.id === id; })[0] || null;
}

/* Pede os bytes de um anexo do ticket aberto (GET /api/qa/:id/anexos/:anexo),
   com a sessão, uma vez por anexo enquanto a guarda da janela durar
   (qaBytesNaGuarda).
   Recebe: L — a camada do ticket; id — o id do anexo.
   Devolve: Promise com o Blob; rejeita quando não veio. */
function qaBytesDoAnexo(L, id) {
  return qaBytesNaGuarda(qaGuardaDe(L), id, L.qaId);
}

/* Os bytes de um anexo de um item, pedidos uma vez por guarda (o pedido
   fica em g.pedidosAnx; um que falha sai, para se poder tentar outra vez).
   Recebe: g — a guarda (qaGuardaNova); id — o id do anexo; dono — o id do item a que pertence.
   Devolve: Promise com o Blob; rejeita quando não veio. */
function qaBytesNaGuarda(g, id, dono) {
  if (g.pedidosAnx[id]) return g.pedidosAnx[id];
  var h = typeof cabecalhosDaSessao === 'function' ? cabecalhosDaSessao() : {};
  var p = Promise.resolve().then(function () {
    return fetch('/api/qa/' + encodeURIComponent(dono) + '/anexos/' + encodeURIComponent(id), { headers: h, credentials: 'same-origin' });
  }).then(function (resp) {
    if (!resp.ok) throw new Error('Erro ' + resp.status);
    return resp.blob();
  });
  g.pedidosAnx[id] = p;
  g.anxDe[id] = dono;
  p.catch(function () { if (g.pedidosAnx[id] === p) delete g.pedidosAnx[id]; });
  return p;
}

/* O object URL de uma imagem anexa do ticket aberto (feito uma vez e
   guardado na guarda da janela, que o liberta: qaEsquecer, qaLargarGuarda).
   Recebe: L — a camada; id — o id do anexo.
   Devolve: Promise com o URL. */
function qaUrlDoAnexo(L, id) {
  return qaUrlNaGuarda(qaGuardaDe(L), id, L.qaId);
}

/* O object URL de uma imagem anexa de um item, feito uma vez por guarda.
   Uma guarda já largada (as janelas fecharam) não faz nenhum: ficava por
   libertar.
   Recebe: g — a guarda; id — o id do anexo; dono — o id do item.
   Devolve: Promise com o URL; rejeita quando não veio. */
function qaUrlNaGuarda(g, id, dono) {
  if (g.urlsAnx[id]) return Promise.resolve(g.urlsAnx[id]);
  return qaBytesNaGuarda(g, id, dono).then(function (blob) {
    if (g.solta) throw new Error('A janela fechou.');
    if (!g.urlsAnx[id]) g.urlsAnx[id] = URL.createObjectURL(blob);
    return g.urlsAnx[id];
  });
}

/* Põe as miniaturas nas imagens anexas da janela que ainda não as têm,
   pedindo as que faltam; a que falha diz-o, discreta, na própria caixa.
   Recebe: L — a camada do ticket.
   Devolve: Promise que acaba quando todas chegaram (ou falharam). */
function qaCarregarMiniaturas(L) {
  if (!L || !L.el || typeof L.el.querySelectorAll !== 'function') return Promise.resolve();
  var caixas = [].slice.call(L.el.querySelectorAll('[data-anx]'));
  return Promise.all(caixas.map(function (cx) {
    if (cx.querySelector && cx.querySelector('img')) return null;
    // as do vizinho que o deslize pinta são de outro ticket: vêm da guarda dele, já feitas
    if (typeof cx.closest === 'function' && cx.closest('.qa-vizinho')) return null;
    var id = cx.getAttribute('data-anx'), a = qaAnexoDaJanela(L, id);
    return qaUrlDoAnexo(L, id).then(function (url) {
      cx.classList.remove('a-carregar');
      cx.innerHTML = '<img src="' + esc(url) + '" alt="' + esc(a ? a.nome : 'Imagem anexa') + '">';
    }, function () {
      cx.classList.remove('a-carregar'); cx.classList.add('falhou');
      cx.innerHTML = '<span class="small">Não carregou</span>';
    });
  }));
}

/* Abre uma imagem anexa em grande, numa janela por cima do ticket, com
   «Descarregar» e «Fechar».
   Recebe: id — o id do anexo.
   Devolve: Promise que acaba quando a janela abre (ou o aviso diz que não deu). */
function qaVerAnexo(id) {
  var L = qaCamadaTicket, a = L ? qaAnexoDaJanela(L, id) : null;
  if (!L || !a) return Promise.resolve(false);
  return qaUrlDoAnexo(L, id).then(function (url) {
    var J = openModal(a.nome || 'Imagem anexa', '<div class="qa-anexo-grande"><img src="' + esc(url) + '" alt="' + esc(a.nome || 'Imagem anexa') + '"></div>',
      '<button type="button" class="btn" data-toca="vista" data-click="qaAbrirAnexo(\'' + jsq(id) + '\')">' + ic('down', 16) + ' Descarregar</button>' +
      '<button type="button" class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>');
    qaMarcarJanela(J);
    return true;
  }, function () {
    toast('Não deu para abrir a imagem.');
    return false;
  });
}

/* Descarrega um anexo do ticket aberto, com o nome dele: pelo
   descarregarBlob da app quando existe (app/anexos.js), ou por um <a
   download> temporário (no back office e nas páginas públicas).
   Recebe: id — o id do anexo.
   Devolve: Promise com true quando a descarga partiu. */
function qaAbrirAnexo(id) {
  var L = qaCamadaTicket, a = L ? qaAnexoDaJanela(L, id) : null;
  if (!L || !a) return Promise.resolve(false);
  return qaBytesDoAnexo(L, id).then(function (blob) {
    if (typeof descarregarBlob === 'function') descarregarBlob(blob, a.nome || 'anexo');
    else {
      var url = URL.createObjectURL(blob), el = document.createElement('a');
      el.href = url; el.download = a.nome || 'anexo';
      document.body.appendChild(el); el.click(); el.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 60000);
    }
    toast('A descarregar «' + (a.nome || 'anexo') + '».');
    return true;
  }, function () {
    toast('Não deu para descarregar o anexo.');
    return false;
  });
}

/* ------------------------------------------------------------- a lista */

/* Vai buscar os tickets e as colunas do kanban (GET /api/qa), um pedido de
   cada vez, e com eles o número por concluir; repinta a pílula, a lista e o
   ticket aberto. Corre ao aparecer a pílula, ao abrir o menu, ao abrir a
   lista, depois de criar, remover, repor, reabrir e mover, e ao voltar à
   app — nunca em ciclo. A falha não é uma lista vazia: diz-se, com «Tentar
   de novo».
   Devolve: Promise que acaba quando a resposta chega (ou falha). */
function qaCarregar() {
  if (qaLista.aPedir) return qaLista.aPedir;
  qaVerVersao();
  var p = Promise.resolve().then(function () { return api('GET', '/api/qa'); }).then(function (r) {
    qaLista.aPedir = null;
    qaLista.falhou = false;
    qaLista.tickets = (r && Array.isArray(r.tickets) ? r.tickets : []).filter(function (t) { return t && typeof t === 'object' && t.id; });
    qaLista.colunas = qaColunasDe(r && r.colunas);
    qaAbertos = qaContarAbertos(qaLista.tickets);
    qaPintarNumero();
    qaPintarLista();
    return true;
  }, function () {
    qaLista.aPedir = null;
    qaLista.falhou = true;
    qaPintarLista();
    return false;
  });
  qaLista.aPedir = p;
  return p;
}

/* A versão da app publicada neste ambiente, quando é mais nova do que a que
   está aberta (0 sem nenhuma). Uma app que ficou aberta no telemóvel só
   procura versão nova ao arrancar: quem testava lia o «O que testar» da
   versão nova com a antiga à frente, e nada batia (KAN-416, 2026-12-26). */
var qaVersaoNova = 0;

/* Pergunta ao /versao.json (nunca vem da cache: web/sw.js) que versão está
   publicada, e repinta a lista e o ticket aberto se passou a haver uma mais
   nova. Só na app: a montra e o back office não têm versão. Sem rede fica
   como estava.
   Devolve: Promise que acaba quando a resposta chega (nunca rejeita). */
function qaVerVersao() {
  if (typeof VERSAO === 'undefined' || !VERSAO || typeof fetch !== 'function' || !(window.CW && typeof CW.atualizarAgora === 'function')) return Promise.resolve();
  return Promise.resolve().then(function () { return fetch('/versao.json', { cache: 'no-store' }); })
    .then(function (r) { return r && r.ok ? r.json() : null; })
    .then(function (d) {
      var nova = d && Number(d.versao) > VERSAO ? Number(d.versao) : 0;
      if (nova === qaVersaoNova) return;
      qaVersaoNova = nova;
      qaPintarLista();
    }).catch(function () {});
}

/* A faixa de quem está a testar numa versão antiga, com o «Atualizar» (o
   caminho de todos: novidades.js:CW.atualizarAgora), em cima da lista e de
   cada ticket.
   Devolve: o HTML (texto; vazio com a versão em dia). */
function qaHtmlVersao() {
  if (!qaVersaoNova) return '';
  return '<div class="qa-desatual qa-versao"><span>Tens a versão ' + esc(String(VERSAO)) + ' aberta, e já há a ' + esc(String(qaVersaoNova)) + '. Atualiza antes de testar: os passos são da nova.</span>' +
    '<button type="button" class="btn sm" data-toca="dados" data-click="CW.atualizarAgora()">Atualizar</button></div>';
}

/* «Tentar de novo» depois de uma falha a carregar os tickets.
   Devolve: nada. */
function qaCarregarDeNovo() {
  qaLista.falhou = false;
  qaPintarLista();
  qaCarregar();
}

/* A prioridade do cartão de um item, de 1 (Mais alta) a 5 (Mais baixa); uma
   que não venha, ou que não seja uma delas, é a Média, como no kanban.
   Recebe: t — o item da lista.
   Devolve: o número (1 a 5). */
function qaPrioridade(t) {
  var p = Number(t && t.prioridade);
  return p >= 1 && p <= 5 && Math.floor(p) === p ? p : QA_PRIORIDADE_OMISSAO;
}

/* O nome de uma prioridade, como o kanban o escreve.
   Recebe: p — o número (1 a 5).
   Devolve: o texto. */
function qaNomeDaPrioridade(p) {
  return QA_PRIORIDADES[p - 1] ? QA_PRIORIDADES[p - 1].rotulo : QA_PRIORIDADES[QA_PRIORIDADE_OMISSAO - 1].rotulo;
}

/* As colunas do kanban que vieram do servidor, validadas: só as que têm um
   id com a forma de um id de coluna (QA_ID_COLUNA), sem repetidas, com o nome
   (o id, se vier sem nome), o fim como true ou false e o deFora (quantos
   cartões da coluna o teto do servidor deixou fora da lista, KAN-539: um
   inteiro de 0 para cima; 0 quando não vem). Sem nenhuma que se
   aproveite (um servidor de antes da 0029, ou uma resposta estragada), as de
   omissão.
   Recebe: cs — o que veio em r.colunas (pode não ser uma lista).
   Devolve: a lista [{id, nome, fim, deFora}] (nova). */
function qaColunasDe(cs) {
  var vistas = {}, r = [];
  (Array.isArray(cs) ? cs : []).forEach(function (c) {
    if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !QA_ID_COLUNA.test(c.id) || vistas[c.id]) return;
    vistas[c.id] = true;
    var nome = typeof c.nome === 'string' && c.nome.trim() ? c.nome.trim() : c.id;
    var fora = Math.floor(Number(c.deFora));
    r.push({ id: c.id, nome: nome, fim: c.fim === true || c.fim === 1, deFora: fora > 0 ? fora : 0 });
  });
  return r.length ? r : QA_COLUNAS_OMISSAO.map(function (c) { return { id: c.id, nome: c.nome, fim: c.fim, deFora: 0 }; });
}

/* As colunas do kanban de agora: as da última resposta do servidor, ou as de
   omissão enquanto não houve nenhuma.
   Devolve: a lista [{id, nome, fim}]. */
function qaColunas() {
  return Array.isArray(qaLista.colunas) && qaLista.colunas.length ? qaLista.colunas : QA_COLUNAS_OMISSAO;
}

/* Uma coluna do kanban pelo id.
   Recebe: id — o id da coluna (o status de um ticket).
   Devolve: {id, nome, fim}, ou null se não é uma coluna que se conheça. */
function qaColuna(id) {
  return qaColunas().filter(function (c) { return c.id === id; })[0] || null;
}

/* O nome de uma coluna, como o kanban o escreve; de uma coluna que não se
   conhece, o próprio id (nada se perde nem se inventa).
   Recebe: id — o id da coluna.
   Devolve: o texto. */
function qaNomeDaColuna(id) {
  var c = qaColuna(id);
  return c ? c.nome : String(id == null ? '' : id);
}

/* Um ticket nesta coluna está resolvido? Em Human Tests (resolvido, à
   espera de quem testa) e nas colunas de fim, onde o servidor põe o
   resolved_at e de onde o ticket se reabre.
   Recebe: id — o id da coluna.
   Devolve: true ou false. */
function qaColunaResolvida(id) {
  if (id === QA_COL_RESOLVIDO) return true;
  var c = qaColuna(id);
  return !!(c && c.fim);
}

/* Um ticket nesta coluna está por concluir (conta no número da pílula)? Em
   todas menos Produção (KAN-155: «todos os tickets que não estão
   concluídos»), que o servidor nem manda: o número é o tamanho da lista.
   Recebe: id — o id da coluna.
   Devolve: true ou false. */
function qaColunaPorConcluir(id) {
  return id !== QA_COL_PRODUCAO;
}

/* Quantos tickets estão por concluir (o número da pílula): os da lista
   fora de Produção (qaSeccoes) e os que o teto do servidor deixou fora da
   lista nessas colunas (o deFora, KAN-539).
   Recebe: ts — os itens da API.
   Devolve: o número. */
function qaContarAbertos(ts) {
  var sc = qaSeccoes(ts);
  return sc.seccoes.reduce(function (n, s) { return n + (qaColunaPorConcluir(s.id) ? s.deFora : 0); }, sc.abertos.length);
}

/* Os tickets arrumados pelas colunas do kanban, uma secção por coluna pela
   ordem do quadro (qaColunas), e no fim uma por cada status que não é uma
   coluna conhecida (com o próprio id como nome: o ticket nunca se perde).
   Dentro de cada uma, a ordem do servidor: nas por resolver pela
   prioridade do cartão (Mais alta a Mais baixa) e em cada prioridade do
   mais recente para o mais antigo; nas resolvidas (qaColunaResolvida) do
   resolvido há menos tempo para o resolvido há mais.
   Um pai virtual (qaEPaiVirtual) não é um item da lista: é o contentor dos
   subtickets dele (qaHtmlGrupoDoPai), e não conta nas secções nem no número
   da pílula — contam os subtickets.
   Recebe: ts — os itens da API (os cartões do kanban fora de Produção).
   Devolve: {seccoes: [{id, nome, fim, conhecida, ts, deFora}], abertos} (arrays
   novos; abertos são os por concluir — os de todas as colunas menos
   Produção, pela ordem das secções). */
function qaSeccoes(ts) {
  var lista = Array.isArray(ts) ? ts : [];
  var porPrioridade = function (a, b) {
    return qaPrioridade(a) - qaPrioridade(b) ||
      (Number(b.created_at) || 0) - (Number(a.created_at) || 0);
  };
  var porResolucao = function (a, b) {
    return (Number(b.resolved_at || b.updated_at) || 0) - (Number(a.resolved_at || a.updated_at) || 0);
  };
  var seccoes = qaColunas().map(function (c) { return { id: c.id, nome: c.nome, fim: !!c.fim, conhecida: true, ts: [], deFora: c.deFora > 0 ? c.deFora : 0 }; });
  var porId = {};
  seccoes.forEach(function (s) { porId[s.id] = s; });
  lista.forEach(function (t) {
    if (qaEPaiVirtual(t)) return;
    var id = String(t.status == null ? '' : t.status);
    if (!Object.prototype.hasOwnProperty.call(porId, id)) {
      porId[id] = { id: id, nome: id || 'Sem coluna', fim: false, conhecida: false, ts: [], deFora: 0 };
      seccoes.push(porId[id]);
    }
    porId[id].ts.push(t);
  });
  seccoes.forEach(function (s) { s.ts = qaFilhosAoPai(s.ts.sort(qaColunaResolvida(s.id) ? porResolucao : porPrioridade)); });
  var abertos = [];
  seccoes.forEach(function (s) { if (qaColunaPorConcluir(s.id)) abertos = abertos.concat(s.ts); });
  return { seccoes: seccoes, abertos: abertos };
}

/* Os subtickets de uma secção juntos, pelo X, um grupo por pai (KAN-162,
   KAN-174): logo a seguir ao pai quando ele está na mesma secção; quando
   não está (voltou a A fazer, ou seguiu para outra coluna), no lugar do
   primeiro deles pela ordem da secção. Os de pais diferentes nunca se
   misturam (qaBlocos dá a cada grupo o nome do pai).
   Recebe: ts — os itens da secção, já arrumados.
   Devolve: a lista nova. */
function qaFilhosAoPai(ts) {
  var naSeccao = {}, foi = {}, out = [];
  ts.forEach(function (t) { if (t.cartao) naSeccao[t.cartao] = true; });
  var junta = function (chave) {
    if (foi[chave]) return;
    foi[chave] = true;
    ts.filter(function (f) { return qaESubticket(f) && f.pai.cartao === chave; })
      .sort(function (a, b) { return Number(a.sub) - Number(b.sub); })
      .forEach(function (f) { out.push(f); });
  };
  ts.forEach(function (t) {
    if (qaESubticket(t)) { if (!naSeccao[t.pai.cartao]) junta(t.pai.cartao); return; }
    out.push(t);
    if (t.cartao) junta(t.cartao);
  });
  return out;
}

/* Os blocos de uma secção (KAN-174), pela ordem de qaFilhosAoPai: cada
   item que não é um subticket é um bloco seu; os subtickets seguidos do
   mesmo pai, um bloco só, com o pai (a chave e o título): o contentor dele
   (qaHtmlGrupoDoPai). A prioridade de um contentor é a do pai, quando ele
   está na lista (os subtickets nascem com ela), ou a do primeiro
   subticket; a de um grupo logo a seguir ao pai (um pai que não é virtual,
   de um servidor de antes) é a do pai: um grupo de prioridade de A fazer
   nunca parte um pai dos seus.
   Recebe: ts — os itens da secção, pela ordem de qaFilhosAoPai.
   Devolve: [{pai: null | {cartao, titulo}, p, ts}]. */
function qaBlocos(ts) {
  var bs = [];
  (ts || []).forEach(function (t) {
    var ult = bs[bs.length - 1];
    if (qaESubticket(t)) {
      if (ult && ult.pai && ult.pai.cartao === t.pai.cartao) { ult.ts.push(t); return; }
      var logoAposOPai = !!(ult && !ult.pai && ult.ts[0].cartao === t.pai.cartao);
      var oPai = qaItemDoCartao(t.pai.cartao);
      bs.push({ pai: { cartao: t.pai.cartao, titulo: String(t.pai.titulo || '') }, p: logoAposOPai ? ult.p : oPai ? qaPrioridade(oPai) : qaPrioridade(t), ts: [t] });
      return;
    }
    bs.push({ pai: null, p: qaPrioridade(t), ts: [t] });
  });
  return bs;
}

/* Os de A fazer em grupos pela prioridade, bloco a bloco (qaBlocos): os
   blocos seguidos com a mesma prioridade, um grupo.
   Recebe: ts — os itens de A fazer, pela ordem de qaSeccoes.
   Devolve: [{p, blocos}]. */
function qaGruposDePrioridade(ts) {
  var grupos = [];
  qaBlocos(ts).forEach(function (b) {
    if (!grupos.length || grupos[grupos.length - 1].p !== b.p) grupos.push({ p: b.p, blocos: [] });
    grupos[grupos.length - 1].blocos.push(b);
  });
  return grupos;
}

/* As linhas de uns blocos (qaBlocos): cada item a sua linha (qaHtmlLinha,
   a mesma num subticket que num ticket, KAN-174), e cada grupo de
   subtickets dentro do contentor do pai (qaHtmlGrupoDoPai).
   Recebe: blocos — de qaBlocos.
   Devolve: o HTML (texto). */
function qaHtmlBlocos(blocos) {
  return '<div class="qa-linhas">' + blocos.map(function (b) {
    return b.pai ? qaHtmlGrupoDoPai(b) : b.ts.map(qaHtmlLinha).join('');
  }).join('') + '</div>';
}

/* O contentor de um pai na lista (a decisão do Martinho, 2026-11-28: «O
   pai é virtual. É o resultado de todos os filhos. Portanto, onde houver
   subtarefas, deve haver um "container" que é o pai»; KAN-174: «devem ficar
   todos juntos»): por cima, o cabeçalho do pai — o selo da chave, o título
   e quantos subtickets tem nesta secção —, que se toca para abrir a janela
   do pai (com a lista dos subtickets e sem decisões: qaRodapeTicket); por
   baixo, as linhas dos subtickets, iguais às de um ticket. Um pai que não
   está na lista tem o cabeçalho só para ler. O cabeçalho e as linhas são
   irmãos (nunca um botão dentro de outro), e o contentor distingue-se das
   linhas pela cor da frente — o contorno e a letra do realce —, que o
   escurecimento forçado do Samsung não apaga.
   Recebe: b — o bloco ({pai: {cartao, titulo}, ts}).
   Devolve: o HTML (texto). */
function qaHtmlGrupoDoPai(b) {
  var chave = b.pai.cartao, tit = String(b.pai.titulo || '').trim(), n = b.ts.length;
  var oPai = qaItemDoCartao(chave);
  var de = n === 1 ? 'Subticket do' : 'Subtickets do';
  var dentro = '<span class="num qa-cartao">' + esc(chave) + '</span>' +
    '<span class="qa-pai-tit">' + esc(tit || chave) + '</span>' +
    '<span class="qa-pai-n" aria-hidden="true">' + n + '</span>';
  var cab = oPai
    ? '<button type="button" class="qa-pai-cab" data-toca="camada" data-click="qaAbrirTicket(\'' + jsq(oPai.id) + '\')"' +
      ' aria-label="' + esc('Abrir o ' + chave + (tit ? ': ' + tit : '') + ', o pai de ' + (n === 1 ? 'um subticket' : n + ' subtickets') + ' nesta secção') + '">' + dentro +
      '<span class="qa-pai-seta" aria-hidden="true">' + ic('chevR', 16) + '</span></button>'
    : '<div class="qa-pai-cab qa-pai-cab-so">' + dentro + '</div>';
  return '<div class="qa-pai" role="group" aria-label="' + esc(de + ' ' + chave + (tit ? ': ' + tit : '')) + '">' + cab +
    '<div class="qa-linhas qa-pai-linhas">' + b.ts.map(qaHtmlLinha).join('') + '</div></div>';
}

/* O item da lista de um cartão, pela chave (KAN-N).
   Recebe: chave — 'KAN-N' ou 'KAN-N-X'.
   Devolve: o item, ou null quando não está na lista. */
function qaItemDoCartao(chave) {
  return (qaLista.tickets || []).filter(function (x) { return x && x.cartao === chave; })[0] || null;
}

/* Abre a janela «Tickets»: logo com o que já se sabe (ou a espera), e
   pede outra vez ao servidor.
   Devolve: nada. */
function qaVerTickets() {
  var L = openModal('Tickets', qaHtmlLista(),
    '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>' +
    '<button type="button" class="btn primary" data-toca="camada" data-click="qaNovoTicket()">' + ic('plus', 16) + ' Novo ticket</button>');
  qaCamadaLista = L || null;
  qaMarcarJanela(L);
  if (L) L.aoFechar = function () { if (qaCamadaLista === L) qaCamadaLista = null; qaSoltarGuarda(L.qaGuarda); };
  qaCarregar();
}

/* O corpo da lista: a espera, a falha com «Tentar de novo», o vazio, ou uma
   secção por coluna do kanban, pela ordem do quadro (qaSeccoes), com o nome
   da coluna e quantos tem, cada uma uma secção que abre e fecha
   (qaHtmlDobra; por nascença a Para depois recolhida). A fazer
   está sempre à vista, mesmo vazia, e em grupos por prioridade; as outras
   só quando têm tickets. Uma coluna com mais cartões do que o teto do
   servidor conta-os todos no número e diz no fim quantos só se veem no
   kanban (qaHtmlDeFora, KAN-539). Com tickets já mostrados e uma atualização
   falhada, diz que é o que havia.
   Devolve: o HTML (texto). */
function qaHtmlLista() {
  var ts = qaLista.tickets;
  var deNovo = '<button type="button" class="btn sm" data-toca="dados" data-click="qaCarregarDeNovo()">Tentar de novo</button>';
  if (ts === null) {
    return qaLista.falhou
      ? '<div class="empty"><b>Não deu para carregar os tickets.</b>Pode ser a ligação. Tenta de novo daqui a pouco.<div>' + deNovo + '</div></div>'
      : '<div class="espera"><span class="roda" aria-hidden="true"></span><span><b>À espera do servidor.</b> Os tickets aparecem assim que chegarem.</span></div>';
  }
  var aviso = qaHtmlVersao() + (qaLista.falhou ? '<div class="qa-desatual"><span>Não deu para atualizar: isto é o que havia.</span>' + deNovo + '</div>' : '');
  if (!ts.length) {
    return aviso + '<div class="empty"><b>Não há tickets por concluir.</b>Quando vires alguma coisa que não está bem, toca em Lab e depois em Novo ticket.</div>';
  }
  return '<div class="qa-lista">' + aviso + qaSeccoes(ts).seccoes.map(function (s) {
    var novos = s.id === QA_COL_NOVO;
    if (!novos && !s.ts.length) return '';
    var corpo = novos
      ? (s.ts.length ? qaHtmlGrupos(s.ts) : '<p class="hint">Nenhum ticket novo.</p>')
      : qaHtmlBlocos(qaBlocos(s.ts));
    return qaHtmlDobra(s.id, 'h3', '<span class="qa-dobra-nome">' + esc(s.nome) + '</span><span class="qa-sec-n">' + (s.ts.length + s.deFora) + '</span>', corpo + qaHtmlDeFora(s.deFora));
  }).join('') + '</div>';
}

/* A linha do fim de uma secção cortada pelo teto do servidor (KAN-539):
   quantos cartões da coluna não vieram na lista. Os que ficam de fora são
   os últimos pela ordem da coluna (a prioridade mais baixa, os mais
   antigos).
   Recebe: n — o deFora da secção.
   Devolve: o HTML (texto; vazio sem nenhum de fora). */
function qaHtmlDeFora(n) {
  if (!(n > 0)) return '';
  return '<p class="hint qa-de-fora">' + (n === 1
    ? 'Há mais um ticket nesta coluna, que só se vê no kanban.'
    : 'Há mais ' + n + ' tickets nesta coluna, que só se veem no kanban.') + '</p>';
}

/* Os de A fazer em grupos pela prioridade do cartão (Mais alta a Mais
   baixa, os nomes do kanban), cada um com o título e quantos tem, e cada um
   uma secção que abre e fecha (qaHtmlDobra, com a chave 'p-N'; os itens já
   vêm arrumados por qaSeccoes, e os subtickets de um pai ficam no grupo
   dele: qaGruposDePrioridade).
   Recebe: novos — os itens de A fazer, pela ordem de qaSeccoes.
   Devolve: o HTML (texto). */
function qaHtmlGrupos(novos) {
  return qaGruposDePrioridade(novos).map(function (g) {
    var n = g.blocos.reduce(function (k, b) { return k + b.ts.length; }, 0);
    return qaHtmlDobra('p-' + g.p, 'h4',
      '<span class="qa-dobra-nome">' + qaNomeDaPrioridade(g.p) + '</span><span class="qa-grupo-n">' + n + '</span>',
      qaHtmlBlocos(g.blocos));
  }).join('');
}

/* A ordem da lista «Tickets» tal como se vê (KAN-168): as secções pela
   ordem do quadro e, em A fazer, os grupos de prioridade — as mesmas de
   qaHtmlLista —, cada item com a marca de estar à vista (a secção e o grupo
   dele abertos).
   Devolve: [{id, visivel}]. */
function qaOrdemDaLista() {
  var r = [];
  qaSeccoes(qaLista.tickets || []).seccoes.forEach(function (s) {
    if (!s.ts.length) return;
    var aberta = qaDobraAberta(s.id);
    if (s.id !== QA_COL_NOVO) { s.ts.forEach(function (t) { r.push({ id: t.id, visivel: aberta }); }); return; }
    qaGruposDePrioridade(s.ts).forEach(function (g) {
      var ve = aberta && qaDobraAberta('p-' + g.p);
      g.blocos.forEach(function (b) { b.ts.forEach(function (t) { r.push({ id: t.id, visivel: ve }); }); });
    });
  });
  return r;
}

/* Por onde as setas e o deslize andam na janela de um ticket que abre
   agora (KAN-168): os tickets que se veem na lista, pela ordem dela; se o
   que abre não está à vista (veio de uma secção recolhida, ou de um
   subticket dentro de outro ticket), a lista toda. Fica assim enquanto a
   janela está aberta — a ordem não muda por baixo de quem testa —, e o que
   sai do sítio por uma decisão sai dela (qaSeguirDepois).
   Recebe: id — o do ticket que abre.
   Devolve: a lista dos ids. */
function qaNavDaLista(id) {
  var ordem = qaOrdemDaLista();
  var vis = ordem.filter(function (x) { return x.visivel; }).map(function (x) { return x.id; });
  if (vis.indexOf(id) > -1) return vis;
  var todos = ordem.map(function (x) { return x.id; });
  return todos.indexOf(id) > -1 ? todos : [id];
}

/* Uma secção da lista que abre e fecha, como as da gaveta
   (navegacao.js:gavetaHtml): o título com um botão da largura toda — o nome,
   quantos tem e a seta —, com aria-expanded e aria-controls para o corpo; o
   corpo fica sempre no HTML e é a folha que o recolhe (estilos.css, bloco
   «tickets de QA»: .qa-dobra.fechada). Nasce como está guardado neste
   aparelho (qaDobraAberta).
   Recebe: chave — o id de uma coluna (as secções) ou uma de
   QA_DOBRAS_GRUPOS (os grupos de prioridade); nivel — 'h3' (as colunas) ou
   'h4' (os grupos de prioridade); cabeca — o HTML do nome e do número;
   corpo — o HTML de dentro.
   Devolve: o HTML (texto). */
function qaHtmlDobra(chave, nivel, cabeca, corpo) {
  var aberta = qaDobraAberta(chave), corpoId = esc('qaDobra-' + chave);
  return '<div class="qa-dobra' + (aberta ? '' : ' fechada') + '" id="' + esc('qaSec-' + chave) + '">' +
    '<' + nivel + ' class="' + (nivel === 'h3' ? 'qa-sec' : 'qa-grupo') + '">' +
      '<button type="button" class="qa-dobra-cab" id="' + esc('qaCab-' + chave) + '" data-toca="nada" data-click="qaDobrar(\'' + jsq(chave) + '\')" ' +
        'aria-expanded="' + (aberta ? 'true' : 'false') + '" aria-controls="' + corpoId + '">' +
        cabeca + '<span class="qa-dobra-seta" aria-hidden="true">' + ic('chevD', 16) + '</span></button>' +
    '</' + nivel + '>' +
    '<div class="qa-dobra-corpo" id="' + corpoId + '"><div class="qa-dobra-itens"><div class="qa-dobra-dentro">' + corpo + '</div></div></div>' +
  '</div>';
}

/* As secções que se tocaram neste aparelho, só com as chaves que têm a
   forma de uma (o id de uma coluna, ou um grupo de prioridade, que tem a
   mesma forma) e os valores que são true ou false; com o armazenamento
   vedado, as desta sessão (qaDobrasAqui); estragado, nenhuma. As chaves de
   antes ficam, sem efeito: as de antes das colunas ('novos',
   'em-resolucao', 'resolvidos') e as dos grupos de gravidade ('g-bloqueia'…),
   que já não há.
   Devolve: {chave: true (aberta) ou false (recolhida)} (um objeto novo). */
function qaLerDobras() {
  var bruto = null, d = null, limpo = {};
  try { bruto = localStorage.getItem(QA_LS_DOBRAS); } catch (e) { d = qaDobrasAqui; }
  if (!d) { try { d = JSON.parse(bruto || '{}'); } catch (e) { d = null; } }
  if (d && typeof d === 'object' && !Array.isArray(d)) {
    Object.keys(d).forEach(function (k) { if (QA_ID_COLUNA.test(k) && typeof d[k] === 'boolean') limpo[k] = d[k]; });
  }
  return limpo;
}

/* As chaves das secções que a lista mostra agora (as mesmas de
   qaHtmlLista): A fazer, as colunas com tickets, os status dos tickets que
   não são colunas conhecidas, e os grupos de prioridade de A fazer.
   Devolve: a lista das chaves. */
function qaChavesDasDobras() {
  return qaSeccoes(qaLista.tickets || []).seccoes
    .filter(function (s) { return s.id === QA_COL_NOVO || s.ts.length; })
    .map(function (s) { return s.id; }).concat(QA_DOBRAS_GRUPOS);
}

/* A secção está aberta? A escolha guardada neste aparelho; sem nenhuma, a
   de nascença: as de QA_DOBRAS_FECHADAS recolhidas (o que fica para
   depois), o resto aberto — também Staging e Adiado, que são de fim mas
   ainda não estão concluídos (Produção não vem na lista).
   Recebe: chave — o id de uma coluna ou uma de QA_DOBRAS_GRUPOS.
   Devolve: true (aberta) ou false (recolhida). */
function qaDobraAberta(chave) {
  var d = qaLerDobras();
  if (Object.prototype.hasOwnProperty.call(d, chave)) return d[chave];
  return QA_DOBRAS_FECHADAS.indexOf(chave) < 0;
}

/* Abre ou recolhe uma secção da lista. É da família «nada», como a gaveta
   (navegacao.js:gavetaAlternar): troca a classe da secção e o aria-expanded
   do botão no nó vivo, sem repintar — a transição da altura só corre num nó
   vivo, e o foco fica no botão. Guarda neste aparelho (com o armazenamento
   vedado, só nesta sessão), e a lista que o servidor repintar nasce igual.
   Recebe: chave — o id de uma coluna ou uma de QA_DOBRAS_GRUPOS.
   Devolve: true se ficou aberta, false se ficou recolhida, null para uma chave que não existe. */
function qaDobrar(chave) {
  if (typeof chave !== 'string' || !QA_ID_COLUNA.test(chave) || qaChavesDasDobras().indexOf(chave) < 0) return null;
  var aberta = !qaDobraAberta(chave), d = qaLerDobras();
  d[chave] = aberta;
  qaDobrasAqui = d;
  try { localStorage.setItem(QA_LS_DOBRAS, JSON.stringify(d)); } catch (e) {}
  var sec = document.getElementById('qaSec-' + chave), cab = document.getElementById('qaCab-' + chave);
  if (sec && sec.classList) sec.classList.toggle('fechada', !aberta);
  if (cab) cab.setAttribute('aria-expanded', aberta ? 'true' : 'false');
  return aberta;
}

/* Uma linha da lista: o selo da prioridade (nenhum na Média), o tipo do
   cartão quando não é um Erro, com o ícone do quadro (qaHtmlTipo), a chave
   do cartão no seu selo, o progresso das subtarefas como no cartão do
   quadro (qaHtmlProgresso, KAN-182: «4/6» com a barra), os sinais de que
   traz captura e anexos, quem e quando, e o título do cartão (o começo da
   descrição, sem título). A de um pedido de uma pessoa tem só o tipo, a
   chave e o título (KAN-155): nem prioridade, nem quem, nem quando. A de um
   subticket é igual à de um ticket (KAN-174), e o grupo diz de quem é
   (qaHtmlGrupoDoPai). Tocar abre o item.
   Recebe: t — o item (um cartão do kanban).
   Devolve: o HTML (texto). */
function qaHtmlLinha(t) {
  var pedido = qaEPedido(t);
  return '<button type="button" class="qa-linha" data-toca="camada" data-click="qaAbrirTicket(\'' + jsq(t.id) + '\')">' +
    '<span class="qa-linha-cab">' + (pedido ? '' : qaSelo(qaPrioridade(t))) +
      qaHtmlTipo(t) +
      (typeof t.cartao === 'string' && t.cartao ? '<span class="num qa-cartao">' + esc(t.cartao) + '</span>' : '') +
      qaHtmlProgresso(t) +
      (t.imagem ? '<span class="qa-tem-img">' + ic('photo', 15) + '<span class="qa-so-leitor">Com captura</span></span>' : '') +
      (Number(t.anexos) > 0 ? '<span class="qa-tem-img">' + ic('clip', 15) + '<span class="qa-so-leitor">' + (Number(t.anexos) === 1 ? 'Com um anexo' : 'Com ' + Number(t.anexos) + ' anexos') + '</span></span>' : '') +
      (pedido ? '' : '<span class="small qa-quem">' + esc(qaAutor(t, false)) + ' · ' + esc(qaQuando(t.created_at)) + '</span>') +
    '</span>' +
    '<span class="qa-linha-txt">' + esc(qaResumo(t.titulo || t.body)) + '</span>' +
  '</button>';
}

/* O nome do tipo de um cartão, para a linha e para a janela: «Pedido» num
   pedido de uma pessoa, «Subticket» num subticket (KAN-N-X), o do kanban
   (QA_NOMES_DOS_TIPOS) nos outros tipos,
   e nada num Erro (o que a pílula sempre mostrou) nem num item sem tipo (um
   servidor de antes dos tipos).
   Recebe: t — o item.
   Devolve: o texto ('' sem nada a dizer). */
function qaNomeDoTipo(t) {
  if (qaEPedido(t)) return 'Pedido';
  if (qaESubticket(t)) return 'Subticket';
  var tipo = t && typeof t.tipo === 'string' ? t.tipo : '';
  return tipo && tipo !== 'erro' && QA_NOMES_DOS_TIPOS[tipo] ? QA_NOMES_DOS_TIPOS[tipo] : '';
}

/* O ícone de um tipo de cartão, o do quadro (QA_ICONES_DOS_TIPOS), no traço
   dos ícones da app (o icones.js:ic): herda a cor do texto onde fica.
   Recebe: tipo — epico, historia, tarefa, subtarefa ou erro; lado (opcional) — px (15 por omissão).
   Devolve: o SVG (texto; '' num tipo que não existe). */
function qaIconeDoTipo(tipo, lado) {
  if (!Object.prototype.hasOwnProperty.call(QA_ICONES_DOS_TIPOS, tipo)) return '';
  var s = lado || 15;
  return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    QA_ICONES_DOS_TIPOS[tipo] + '</svg>';
}

/* O tipo de um item como o quadro o mostra (KAN-182, «Isto é um "épico"
   mas no pill não vejo o mesmo que no kanban»): o ícone do tipo na cor
   dele (a mesma do quadro, na letra, que o escuro forçado do Samsung não
   apaga) e o nome (qaNomeDoTipo); um subticket com o ícone da subtarefa, um
   pedido só com o nome, e nada num Erro.
   Recebe: t — o item.
   Devolve: o HTML (texto; '' sem nada a dizer). */
function qaHtmlTipo(t) {
  var nome = qaNomeDoTipo(t);
  if (!nome) return '';
  var tipo = qaEPedido(t) ? '' : qaESubticket(t) ? 'subtarefa' : t.tipo;
  var icone = tipo ? qaIconeDoTipo(tipo) : '';
  return '<span class="small qa-tipo">' + (icone ? '<span class="qa-tipo-ic qa-t-' + esc(tipo) + '">' + icone + '</span>' : '') + esc(nome) + '</span>';
}

/* O progresso das subtarefas de um cartão, como no cartão do quadro
   (equipa-kanban.js:kbCartaoHtml): a barra e «feitas/total» (feita é a que
   está numa coluna de fim), com a frase para o leitor de ecrã. O servidor
   conta os filhos vivos todos, também os que já estão em Produção
   (rotas/qa.js:comSubtickets).
   Recebe: t — o item ({progresso: {total, feitas}}).
   Devolve: o HTML (texto; '' sem subtarefas). */
function qaHtmlProgresso(t) {
  var p = t && t.progresso, total = p ? Number(p.total) || 0 : 0;
  if (total < 1) return '';
  var feitas = Math.min(total, Math.max(0, Number(p.feitas) || 0));
  return '<span class="qa-prog"><progress class="qa-barra" max="' + total + '" value="' + feitas + '" aria-hidden="true"></progress>' +
    '<span class="num qa-prog-n" aria-hidden="true">' + feitas + '/' + total + '</span>' +
    '<span class="qa-so-leitor">' + feitas + ' de ' + total + ' ' + (total === 1 ? 'subtarefa feita' : 'subtarefas feitas') + '</span></span>';
}

/* O item é o cartão de um pedido de uma pessoa? O servidor diz (pedido:
   true) e manda-o só com a chave e o título: abre-se só para ler.
   Recebe: t — o item.
   Devolve: true ou false. */
function qaEPedido(t) {
  return !!t && t.pedido === true;
}

/* O selo da prioridade de um cartão, como o do quadro do kanban
   (equipa-kanban.js:kbPrioridadeHtml): o ícone e a palavra na cor dela, na
   letra e no contorno (sem fundo, que o escurecimento forçado do Samsung
   apaga); a Média, a de omissão, não tem selo.
   Recebe: p — a prioridade (1 a 5; outra coisa conta como Média).
   Devolve: o HTML (texto, '' na Média). */
function qaSelo(p) {
  p = Number(p);
  if (!(p >= 1 && p <= 5) || p === QA_PRIORIDADE_OMISSAO) return '';
  return '<span class="qa-prio qa-p' + p + '">' + ic('prio' + p, 14) +
    '<span class="qa-so-leitor">Prioridade: </span>' + qaNomeDaPrioridade(p) + '</span>';
}

/* Marca uma janela como do QA. A pílula sobe acima das janelas abertas, para
   se poder escrever um ticket sobre a que está à frente, mas volta para baixo
   enquanto uma janela do próprio QA está aberta, para não tapar o formulário
   (estilos.css, bloco «tickets de QA»: .qa-janela).
   Recebe: L — a camada que o openModal devolveu (pode faltar).
   Devolve: nada. */
function qaMarcarJanela(L) {
  if (L && L.el && L.el.classList) L.el.classList.add('qa-janela');
}

/* Quem escreveu o ticket: o nome (ou o email), e «(eu)» quando fui eu; com
   o email, para a janela do ticket. Um ticket de uma conta de teste é da
   conta do Discord que pediu a ligação do /test (autor.discord): o nome dela
   no Discord, ou o id quando a ligação não trouxe o nome — mesmo depois de o
   /test limpar apagar a conta de teste. Uma conta normal que já se apagou (a
   linha de users anonimizada, ou que já nem existe depois de uma limpeza do
   dev) fica «Conta apagada»: o ticket sobrevive à conta.
   Recebe: t — o ticket; comEmail — true para juntar o email (ou o id do Discord).
   Devolve: o texto. */
function qaAutor(t, comEmail) {
  var a = t && t.autor && typeof t.autor === 'object' ? t.autor : {};
  var eu = !!(window.CW && CW.user && a.id && a.id === CW.user.id);
  var d = a.discord && typeof a.discord === 'object' && a.discord.id ? a.discord : null;
  if (d) {
    var dn = d.nome ? String(d.nome) + ' (Discord)' : 'Discord ' + String(d.id);
    if (eu) dn += ' (eu)';
    if (comEmail && d.nome) dn += ' · ' + String(d.id);
    return dn;
  }
  var apagada = !a.nome && !a.email || a.nome === '[deleted]' || /^apagado-/.test(String(a.email || ''));
  if (apagada) return 'Conta apagada';
  var nome = String(a.nome || a.email);
  if (eu) nome += ' (eu)';
  if (comEmail && a.nome && a.email) nome += ' · ' + String(a.email);
  return nome;
}

/* Os passos de um «O que testar» (KAN-159): a cópia, letra a letra, de
   worker/src/lib/kanban.js:passosDoTexto (a pílula não importa módulos; o
   testes/kanban-subtickets.test.js obriga as duas a serem iguais). Parte o
   texto em blocos pelas linhas em branco e, em cada um, os passos «1. … 2. …»
   numerados de seguida a partir do 1; um bloco com menos de dois fica como está.
   Recebe: texto — o texto (qualquer valor).
   Devolve: null sem passos em nenhum bloco; ou os blocos, cada um {texto} ou
   {antes, passos: [texto, …]}. */
function qaPassosDoTexto(texto) {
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
   worker/src/lib/kanban.js:ligacoesDoTexto (o testes/kanban-subtickets.test.js
   obriga as duas a serem iguais). «{texto|/caminho}» e «{texto|https://…}»
   são ligações com esse texto, e um https:// solto também, sem a pontuação
   do fim; nada mais.
   Recebe: texto — o texto (qualquer valor).
   Devolve: os pedaços, cada um {texto} ou {texto, href, fora}. */
function qaLigacoesDoTexto(texto) {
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

/* Um pedaço de texto em HTML, escapado, com as ligações (qaLigacoesDoTexto)
   em <a class="qa-ligacao">: um caminho da app no mesmo separador (como o
   «Ver a montra»), um endereço de fora num separador novo, sem o Referer.
   No back office, um caminho que não é do back office leva a origem da app
   à frente (qaOrigemDaApp): é lá que ele existe.
   Recebe: t — o texto.
   Devolve: o HTML (texto). */
function qaComLigacoes(t) {
  return qaLigacoesDoTexto(t).map(function (x) {
    if (!x.href) return esc(x.texto);
    var href = !x.fora && !/^\/equipa(?:[\/#?]|$)/.test(x.href) ? qaOrigemDaApp() + x.href : x.href;
    return '<a class="qa-ligacao" href="' + esc(href) + '"' + (x.fora ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + esc(x.texto) + '</a>';
  }).join('');
}

/* Um texto da janela de um item (a descrição, a resolução, um comentário)
   em HTML: como sempre, num parágrafo com as mudanças de linha, quando não
   tem passos; com passos (qaPassosDoTexto), um parágrafo por bloco e os
   passos numa lista numerada (.qa-passos), o começo do bloco («O que
   testar:») por cima dela. As ligações (KAN-243, qaComLigacoes) tocam-se
   nos parágrafos e nos passos.
   Recebe: texto — o texto; cls — a classe dos parágrafos ('qa-ver-txt',
   'qa-com-txt', ou '' na resolução).
   Devolve: o HTML (texto). */
function qaHtmlTexto(texto, cls) {
  var p = function (t) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + qaComLigacoes(t) + '</p>'; };
  var blocos = qaPassosDoTexto(texto);
  if (!blocos) return p(String(texto == null ? '' : texto));
  return '<div class="qa-texto">' + blocos.map(function (b) {
    if (!b.passos) return p(b.texto);
    return (b.antes ? p(b.antes) : '') + '<ol class="qa-passos">' + b.passos.map(function (x) { return '<li>' + qaComLigacoes(x) + '</li>'; }).join('') + '</ol>';
  }).join('') + '</div>';
}

/* O começo do texto de um ticket, numa linha.
   Recebe: s — o texto.
   Devolve: até 180 caracteres, com reticências se cortou. */
function qaResumo(s) {
  var t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > 180 ? t.slice(0, 179) + '…' : t;
}

/* Repinta a lista, se estiver aberta (também por baixo de um ticket aberto),
   e o ticket aberto, com o que chegou do servidor (quando mudou o status, o
   updated_at, ou o que qaAssinatura resume: os nomes das colunas e as
   colunas dos filhos). O foco que ficou num nó
   que saiu volta à janela de cima.
   Devolve: nada. */
function qaPintarLista() {
  var pilha = typeof modalStack !== 'undefined' ? modalStack : [];
  var L = qaCamadaLista;
  if (L && pilha.indexOf(L) > -1 && L.el && typeof L.el.querySelector === 'function') {
    var corpo = L.el.querySelector('.body');
    if (corpo) {
      var html = qaHtmlLista();
      corpo.innerHTML = typeof semEtiquetasQueCorrem === 'function' ? semEtiquetasQueCorrem(html) : html;
    }
  }
  var T = qaCamadaTicket;
  if (T && pilha.indexOf(T) > -1 && qaLista.tickets) {
    var t = qaLista.tickets.filter(function (x) { return x.id === T.qaId; })[0];
    if (t && (t.status !== T.qaStatus || t.updated_at !== T.qaAtualizado || qaAssinatura(t) !== T.qaAssinatura)) qaRepintarTicket(T, t);
  }
  try {
    var ativo = document.activeElement, top = typeof modalTop === 'function' ? modalTop() : null;
    if (top && (!ativo || ativo === document.body) && typeof focarModal === 'function') focarModal(top.el);
  } catch (e) {}
}

/* ------------------------------------------------------------- um ticket */

/* Abre um item para ler, por cima da lista: o título e a descrição do
   cartão, a captura (carregada com a sessão), a resolução, os comentários
   (pedidos à parte: qaCarregarComentarios, com os anexos do cartão e os de
   cada comentário) com o campo para comentar e anexar, e o contexto (os dois últimos e a captura só num ticket de QA); em baixo
   «Remover» (só num ticket de QA) e, em Human Tests e em Adiado, as
   decisões; nas outras colunas «Mover» e «Reabrir» (nas de fim) ou
   «Fechar». O cartão de um pedido de uma pessoa abre só para ler: a chave,
   a coluna e o título, sem comentários (qaHtmlTicket, qaRodapeTicket).
   No cabeçalho, as setas para o anterior e o seguinte, pela ordem da lista
   de onde se abriu (qaNavDaLista, qaHtmlNav; KAN-168), e o deslize de lado
   no corpo faz o mesmo (qaDeslizePousar). Passar de ticket troca o que a
   janela mostra, na mesma janela (qaTrocarTicket). O que a janela já sabe
   de um item (os comentários, a captura, as miniaturas) fica na guarda dela,
   partilhada com a lista e com os tickets abertos por cima (qaGuardaPartilhada):
   voltar a um ticket, ou abri-lo outra vez da lista, mostra-o logo inteiro.
   Um cartão que a lista não traz (um em Produção, aberto pelo quadro do
   kanban no back office: equipa-qa.js:FIM_DA_CAMADA) vem já feito, em item,
   com a forma dos da lista, e abre na mesma janela.
   Recebe: id — o id do item (o do ticket, ou a chave KAN-N de um cartão sem
   ticket); item (opcional) — o item, quando não está na lista.
   Devolve: a camada da janela (null quando não abriu). */
function qaAbrirTicket(id, item) {
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === id; })[0] || (item && item.id === id ? item : null);
  if (!t) { toast('Este ticket já não existe.'); qaCarregar(); return null; }
  var g = qaGuardaPartilhada();
  var L = openModal(qaTituloDaJanela(t), qaHtmlTicket(t, g), qaRodapeTicket(t));
  if (!L) return null;
  L.qaGuarda = g;
  qaMarcarJanela(L);
  if (L.el && L.el.classList) L.el.classList.add('qa-janela-ticket');
  qaCamadaTicket = L;
  L.qaNav = qaNavDaLista(id);
  L.aoFechar = function () {
    qaDeslizeLargar();
    if (L.qaCorrida) { try { L.qaCorrida.cancelar(); } catch (e) {} L.qaCorrida = null; }
    qaLargarTicket(L);
    qaSoltarGuarda(L.qaGuarda);
    if (qaCamadaTicket === L) qaCamadaTicket = qaTicketPorBaixo(L);
  };
  if (L.el && typeof L.el.addEventListener === 'function') {
    L.el.addEventListener('paste', qaColarNaResposta);
    var corpo = typeof L.el.querySelector === 'function' ? L.el.querySelector('.body') : null;
    if (corpo && typeof corpo.addEventListener === 'function') corpo.addEventListener('pointerdown', qaDeslizePousar);
  }
  qaPorTicket(L, t);
  return L;
}

/* A janela de um ticket que fica à frente quando esta fecha: a de um ticket
   aberto de dentro de outro (o pai, um subticket) fecha e a de baixo volta a
   ser a do ticket aberto, com as setas e as decisões dela.
   Recebe: L — a camada que fecha.
   Devolve: a camada do ticket de baixo, ou null. */
function qaTicketPorBaixo(L) {
  var pilha = typeof modalStack !== 'undefined' ? modalStack : [];
  for (var i = pilha.length - 1; i >= 0; i--) if (pilha[i] !== L && pilha[i] && pilha[i].qaNav) return pilha[i];
  return null;
}

/* O que a janela de um ticket guarda do item que mostra, posto de novo
   (ao abrir e a cada troca de ticket): o id, a coluna, a captura, os
   comentários, os anexos e os ficheiros escolhidos para a resposta; depois
   as setas (qaPintarNav). A captura e os comentários que a guarda já tem
   ficam logo (o corpo já os trouxe: qaHtmlTicket), e os comentários pedem-se
   outra vez por trás, para chegar o que mudou; os que ela não tem pedem-se.
   E adiantam-se os dos tickets ao lado (qaAdiantarVizinhos), para o
   vizinho do deslize entrar já inteiro.
   Recebe: L — a camada; t — o item.
   Devolve: nada. */
function qaPorTicket(L, t) {
  var e = qaGuardaDe(L).itens[t.id] || null;
  L.qaId = t.id; L.qaStatus = t.status; L.qaAtualizado = t.updated_at; L.qaAssinatura = qaAssinatura(t);
  L.qaUrl = e && e.captura ? e.captura : '';
  L.qaComs = e && Array.isArray(e.coms) ? e.coms : null;
  L.qaAnexos = e && Array.isArray(e.anexos) ? e.anexos : null;
  L.qaProvisorio = null; L.qaEscolhidos = []; L.qaPendente = null;
  qaPintarNav(L);
  if (L.qaUrl) qaMostrarImagem(L, L.qaUrl);
  else if (t.imagem) qaCarregarImagem(L, t.id);
  if (!qaEPedido(t)) {
    if (L.qaComs) qaPintarComentarios(L);
    qaCarregarComentarios(L, true);
  }
  qaAdiantarVizinhos(L);
}

/* Solta o que a janela segurava só para o item que mostrava: os ficheiros
   escolhidos para a resposta. A captura e as miniaturas são da guarda, que
   as liberta quando as janelas do QA fecham (qaSoltarGuarda).
   Recebe: L — a camada.
   Devolve: nada. */
function qaLargarTicket(L) {
  L.qaUrl = '';
  qaLargarEscolhidos(L.qaEscolhidos || []);
  L.qaEscolhidos = [];
}

/* ------------------------------ a guarda das janelas dos tickets (KAN-245) */

/* «Os modais dos tickets fazem muito flicker. Quando estou a ver um ticket
   específico, quando o mexo, pisca muito» (KAN-245, 2026-12-09). Cada passagem
   de ticket deitava fora o que a janela sabia dele: o vizinho do deslize
   entrava com «A carregar», e depois de assentar o corpo crescia aos saltos
   (medido a 384×832: 949 px com a captura vazia e a roda dos comentários,
   1413 com a captura, 2368 com os comentários), também ao voltar a um ticket
   já visto. A guarda lembra, por item, os comentários, os anexos, a captura
   e as miniaturas (object URLs), e o HTML da janela e do vizinho sai dela.
   Uma guarda nova.
   Devolve: {itens: {id: entrada}, ordem: [ids, do mais velho], urlsAnx, pedidosAnx, anxDe, solta}. */
function qaGuardaNova() {
  return { itens: {}, ordem: [], urlsAnx: {}, pedidosAnx: {}, anxDe: {}, solta: false };
}

/* A guarda de uma janela (a lista ou um ticket), feita na primeira vez.
   Recebe: L — a camada.
   Devolve: a guarda. */
function qaGuardaDe(L) {
  if (!L.qaGuarda || L.qaGuarda.solta) L.qaGuarda = qaGuardaNova();
  return L.qaGuarda;
}

/* A guarda para um ticket que abre: a de uma janela do QA já aberta (um
   ticket por baixo, ou a lista), para abrir de novo da lista não começar do
   zero; sem nenhuma, uma nova.
   Devolve: a guarda. */
function qaGuardaPartilhada() {
  var pilha = typeof modalStack !== 'undefined' ? modalStack : [];
  for (var i = pilha.length - 1; i >= 0; i--) {
    var x = pilha[i];
    if (x && x.qaGuarda && !x.qaGuarda.solta && (x.qaNav || x === qaCamadaLista)) return x.qaGuarda;
  }
  if (qaCamadaLista && pilha.indexOf(qaCamadaLista) > -1) return qaGuardaDe(qaCamadaLista);
  return qaGuardaNova();
}

/* A entrada de um item na guarda, posta no fim da ordem (a mais recente).
   Recebe: g — a guarda; id — o id do item; criar — true para a fazer se não existir.
   Devolve: a entrada ({coms, anexos, captura, capturaW, capturaH, pedidoComs, pedidoCaptura, vez}), ou null. */
function qaGuardado(g, id, criar) {
  var e = g.itens[id];
  if (!e && !criar) return null;
  if (!e) e = g.itens[id] = { coms: null, anexos: null, captura: '', capturaW: 0, capturaH: 0, pedidoComs: null, pedidoCaptura: null, vez: 0 };
  var i = g.ordem.indexOf(id);
  if (i > -1) g.ordem.splice(i, 1);
  g.ordem.push(id);
  return e;
}

/* Esquece um item da guarda: liberta a captura e as miniaturas dele.
   Recebe: g — a guarda; id — o id do item.
   Devolve: nada. */
function qaEsquecer(g, id) {
  var e = g.itens[id];
  if (e && e.captura) { try { URL.revokeObjectURL(e.captura); } catch (x) {} }
  delete g.itens[id];
  var i = g.ordem.indexOf(id);
  if (i > -1) g.ordem.splice(i, 1);
  Object.keys(g.anxDe).forEach(function (a) {
    if (g.anxDe[a] !== id) return;
    if (g.urlsAnx[a]) { try { URL.revokeObjectURL(g.urlsAnx[a]); } catch (x) {} }
    delete g.urlsAnx[a]; delete g.pedidosAnx[a]; delete g.anxDe[a];
  });
}

/* A guarda não passa de QA_GUARDA_MAX itens: saem os mais velhos, nunca
   os que se pedem para ficar (o que a janela mostra e os do lado).
   Recebe: g — a guarda; ficam — os ids que não saem.
   Devolve: nada. */
function qaAparar(g, ficam) {
  while (g.ordem.length > QA_GUARDA_MAX) {
    var velho = g.ordem.filter(function (id) { return ficam.indexOf(id) < 0; })[0];
    if (velho === undefined) return;
    qaEsquecer(g, velho);
  }
}

/* Larga a guarda inteira: liberta todas as capturas e miniaturas, e um
   pedido que chegue depois já não faz object URL nenhum (g.solta).
   Recebe: g — a guarda.
   Devolve: nada. */
function qaLargarGuarda(g) {
  if (!g || g.solta) return;
  g.solta = true;
  g.ordem.slice().forEach(function (id) { qaEsquecer(g, id); });
  Object.keys(g.urlsAnx).forEach(function (a) { try { URL.revokeObjectURL(g.urlsAnx[a]); } catch (x) {} });
  g.urlsAnx = {}; g.pedidosAnx = {}; g.anxDe = {};
}

/* Uma janela do QA fechou: a guarda dela larga-se se mais nenhuma janela
   aberta a usa (a lista e os tickets partilham-na).
   Recebe: g — a guarda da janela que fechou (ou nada).
   Devolve: true se a largou. */
function qaSoltarGuarda(g) {
  if (!g) return false;
  var pilha = typeof modalStack !== 'undefined' ? modalStack : [];
  if (pilha.some(function (x) { return x && x.qaGuarda === g; })) return false;
  qaLargarGuarda(g);
  return true;
}

/* Pede os comentários de um item (GET /api/qa/:id/comentarios) e guarda-os.
   Com aproveita, um pedido já a caminho serve (o adiantado do vizinho);
   sem ele, pede outra vez (depois de comentar, ou de subir anexos). Só o
   mais recente fica na guarda.
   Recebe: g — a guarda; id — o id do item; aproveita — true para usar um pedido a caminho.
   Devolve: Promise com {coms, anexos, atual} (atual: é a resposta mais recente), ou null quando falhou. */
function qaBuscarComentarios(g, id, aproveita) {
  var e = qaGuardado(g, id, true);
  if (aproveita && e.pedidoComs) return e.pedidoComs;
  var n = ++e.vez;
  var p = Promise.resolve().then(function () { return api('GET', '/api/qa/' + encodeURIComponent(id) + '/comentarios'); }).then(function (r) {
    var coms = (r && Array.isArray(r.comentarios) ? r.comentarios : []).filter(function (c) { return c && typeof c === 'object' && c.id; });
    var anexos = r && Array.isArray(r.anexos) ? r.anexos : [];
    var atual = e.vez === n;
    if (atual) { e.coms = coms; e.anexos = anexos; }
    return { coms: coms, anexos: anexos, atual: atual };
  }, function () { return e.vez === n ? null : { atual: false }; });
  e.pedidoComs = p;
  p.then(function () { if (e.pedidoComs === p) e.pedidoComs = null; });
  return p;
}

/* Pede a captura de um item (GET /api/qa/:id/imagem, com a sessão) e
   guarda o object URL dela, uma vez por guarda.
   Recebe: g — a guarda; id — o id do item.
   Devolve: Promise com o URL ('' se a guarda o esqueceu entretanto); rejeita quando não veio. */
function qaBuscarCaptura(g, id) {
  var e = qaGuardado(g, id, true);
  if (e.captura) return Promise.resolve(e.captura);
  if (e.pedidoCaptura) return e.pedidoCaptura;
  var h = typeof cabecalhosDaSessao === 'function' ? cabecalhosDaSessao() : {};
  var p = Promise.resolve().then(function () {
    return fetch('/api/qa/' + encodeURIComponent(id) + '/imagem', { headers: h, credentials: 'same-origin' });
  }).then(function (resp) {
    if (!resp.ok) throw new Error('Erro ' + resp.status);
    return resp.blob();
  }).then(function (blob) {
    if (g.solta || g.itens[id] !== e) return '';
    if (!e.captura) e.captura = URL.createObjectURL(blob);
    return e.captura;
  });
  e.pedidoCaptura = p;
  p.then(function () { e.pedidoCaptura = null; }, function () { e.pedidoCaptura = null; });
  return p;
}

/* Adianta o que os tickets ao lado precisam (os comentários, as miniaturas
   deles e a captura) para o vizinho do deslize, e das setas, entrar igual
   ao que fica depois de assentar; e apara a guarda, sem tirar estes.
   Recebe: L — a camada do ticket.
   Devolve: nada. */
function qaAdiantarVizinhos(L) {
  var g = qaGuardaDe(L), ficam = [L.qaId];
  [1, -1].forEach(function (d) {
    var v = qaVizinho(L, d);
    if (!v) return;
    ficam.push(v.id);
    var e = g.itens[v.id];
    if (e && Array.isArray(e.coms)) qaAdiantarMiniaturas(g, v.id, e);
    else if (!qaEPedido(v) && !(e && e.pedidoComs)) {
      qaBuscarComentarios(g, v.id, true).then(function (r) { if (r && r.coms) qaAdiantarMiniaturas(g, v.id, r); });
    }
    if (v.imagem && !(e && (e.captura || e.pedidoCaptura))) qaBuscarCaptura(g, v.id).catch(function () {});
  });
  qaAparar(g, ficam);
}

/* Pede as miniaturas das imagens anexas de um item (as do cartão e as dos
   comentários), para a guarda.
   Recebe: g — a guarda; id — o id do item; r — {coms, anexos}.
   Devolve: nada. */
function qaAdiantarMiniaturas(g, id, r) {
  var todos = (r.anexos || []).slice();
  (r.coms || []).forEach(function (c) { if (c && Array.isArray(c.anexos)) todos = todos.concat(c.anexos); });
  todos.forEach(function (a) {
    if (a && a.imagem && typeof a.id === 'string') qaUrlNaGuarda(g, a.id, id).catch(function () {});
  });
}

/* Uma assinatura curta de um HTML (djb2), para saber se uma caixa já
   mostra o que se lhe ia pôr.
   Recebe: h — o HTML.
   Devolve: o texto da assinatura. */
function qaAssinaHtml(h) {
  var s = String(h), k = 5381;
  for (var i = 0; i < s.length; i++) k = ((k << 5) + k + s.charCodeAt(i)) | 0;
  return (k >>> 0).toString(36) + '.' + s.length;
}

/* Põe um HTML numa caixa da janela de um ticket sem a fazer piscar: se
   ela já o mostra (a assinatura no data-v), não se toca; senão troca-se, e
   as imagens que já lá estavam carregadas (a captura, as miniaturas, pelo
   mesmo object URL) passam para o sítio delas no HTML novo, em vez de
   nascerem outra vez vazias e serem descodificadas de novo. O HTML novo
   monta-se fora da página (num template) e só entra já com elas, de uma vez:
   a caixa muda tanto como com um innerHTML.
   Recebe: caixa — o elemento; h — o HTML (ainda com as etiquetas: passa pelo qaSemEtiquetas).
   Devolve: true se trocou. */
function qaPorHtml(caixa, h) {
  if (!caixa) return false;
  var v = qaAssinaHtml(h);
  if (typeof caixa.getAttribute === 'function' && caixa.getAttribute('data-v') === v) return false;
  var imgs = function (raiz) { return raiz && typeof raiz.querySelectorAll === 'function' ? [].slice.call(raiz.querySelectorAll('img')) : []; };
  var velhas = {};
  imgs(caixa).forEach(function (i) { var s = i.getAttribute('src'); if (s && i.complete) velhas[s] = i; });
  var tpl = typeof document !== 'undefined' && typeof document.createElement === 'function' ? document.createElement('template') : null;
  if (tpl && tpl.content && typeof caixa.replaceChildren === 'function') {
    tpl.innerHTML = qaSemEtiquetas(h);
    caixa.replaceChildren();
    imgs(tpl.content).forEach(function (n) {
      var s = n.getAttribute('src'), o = velhas[s];
      if (!o || !n.parentNode) return;
      o.alt = n.alt;
      n.parentNode.replaceChild(o, n);
      delete velhas[s];
    });
    caixa.appendChild(tpl.content);
  } else caixa.innerHTML = qaSemEtiquetas(h);
  if (typeof caixa.setAttribute === 'function') caixa.setAttribute('data-v', v);
  return true;
}

/* ------------------------------------------- de um ticket ao seguinte (KAN-168) */

/* As setas do cabeçalho da janela de um ticket: «Ticket anterior», a
   posição («3 de 12», que o leitor de ecrã lê quando muda) e «Ticket
   seguinte». Botões de 44px, desligados (e não escondidos) nas pontas.
   Recebe: i — o lugar do ticket (de 0); n — quantos há.
   Devolve: o HTML (texto). */
function qaHtmlNav(i, n) {
  return '<span class="qa-nav" role="group" aria-label="Percorrer os tickets">' +
    '<button type="button" class="qa-nav-seta" data-nav="-1" data-toca="vista" data-click="qaPassarTicket(-1)" aria-label="Ticket anterior"' + (i > 0 ? '' : ' disabled') + '>' + ic('chev', 20) + '</button>' +
    '<span class="qa-nav-pos" aria-live="polite">' + (i + 1) + ' de ' + n + '</span>' +
    '<button type="button" class="qa-nav-seta" data-nav="1" data-toca="vista" data-click="qaPassarTicket(1)" aria-label="Ticket seguinte"' + (i < n - 1 ? '' : ' disabled') + '>' + ic('chevR', 20) + '</button>' +
    '</span>';
}

/* Põe (ou acerta) as setas no cabeçalho da janela, no lugar do menu do
   cabeçalho (o <span> antes do X). Já lá estando, só mudam o desligado e a
   posição — o foco fica na seta que se tocou. Com um ticket só, nada.
   Recebe: L — a camada do ticket.
   Devolve: nada. */
function qaPintarNav(L) {
  var sitio = L && L.el && typeof L.el.querySelector === 'function' ? L.el.querySelector('.head > span') : null;
  if (!sitio) return;
  var nav = qaNavViva(L), i = nav.indexOf(L.qaId), n = nav.length;
  if (n < 2 || i < 0) { sitio.innerHTML = ''; return; }
  var el = typeof sitio.querySelector === 'function' ? sitio.querySelector('.qa-nav') : null;
  if (!el) { sitio.innerHTML = qaHtmlNav(i, n); return; }
  [].slice.call(el.querySelectorAll('[data-nav]')).forEach(function (b) {
    var d = Number(b.getAttribute('data-nav'));
    b.disabled = d < 0 ? i <= 0 : i >= n - 1;
  });
  var pos = el.querySelector('.qa-nav-pos');
  if (pos) pos.textContent = (i + 1) + ' de ' + n;
}

/* Os tickets por onde a janela anda, sem os que já não estão na lista
   (foram para Produção, ou removidos noutro sítio); o que ela mostra fica.
   Recebe: L — a camada do ticket.
   Devolve: a lista dos ids (também guardada em L.qaNav). */
function qaNavViva(L) {
  var ids = {};
  (qaLista.tickets || []).forEach(function (x) { ids[x.id] = true; });
  L.qaNav = (L.qaNav || []).filter(function (id) { return ids[id] || id === L.qaId; });
  return L.qaNav;
}

/* O ticket ao lado do que a janela mostra, pela ordem dela.
   Recebe: L — a camada; d — 1 (o seguinte) ou -1 (o anterior).
   Devolve: o item, ou null na ponta. */
function qaVizinho(L, d) {
  var nav = qaNavViva(L), i = nav.indexOf(L.qaId), j = i + (d > 0 ? 1 : -1);
  if (i < 0 || j < 0 || j >= nav.length) return null;
  return (qaLista.tickets || []).filter(function (x) { return x.id === nav[j]; })[0] || null;
}

/* Há uma resposta por enviar na janela (texto no campo, ficheiros
   escolhidos) ou um pedido a meio? Passar de ticket perdia-a.
   Recebe: L — a camada do ticket.
   Devolve: true se há. */
function qaRespostaPorEnviar(L) {
  var campo = L && L.el && typeof L.el.querySelector === 'function' ? L.el.querySelector('#qa_com') : null;
  return !!(campo && String(campo.value || '').trim()) || !!(L && L.qaEscolhidos && L.qaEscolhidos.length) || !!(L && qaOcupado[L.qaId]);
}

/* Pode passar-se a outro ticket? Não com uma resposta por enviar: diz-se
   porquê, e a janela fica.
   Recebe: L — a camada do ticket.
   Devolve: true ou false. */
function qaPodePassar(L) {
  if (!qaRespostaPorEnviar(L)) return true;
  toast(L && qaOcupado[L.qaId] ? 'Espera que o pedido acabe.' : 'Tens uma resposta por enviar: envia-a ou apaga-a antes de passar a outro ticket.');
  return false;
}

/* As setas do cabeçalho: o ticket anterior ou o seguinte, com a fita
   (qaCorrer). Uma seta tocada a meio de uma viagem acaba essa primeiro.
   Recebe: d — 1 (o seguinte) ou -1 (o anterior).
   Devolve: true se passou. */
function qaPassarTicket(d) {
  var L = qaCamadaTicket;
  if (!L || (typeof modalTop === 'function' && modalTop() !== L)) return false;
  qaPararCorrida(L);
  var t = qaVizinho(L, d);
  if (!t || !qaPodePassar(L)) return false;
  qaCorrer(L, t, d > 0 ? 1 : -1, 0, false);
  return true;
}

/* ← e → passam de ticket na janela de cima, sem fita (um atalho de teclado
   não anima). Não num campo, nem com uma tecla de modo, nem com um menu aberto.
   Recebe: e — o keydown (ouvido no documento).
   Devolve: true se passou. */
function qaTeclaNaJanela(e) {
  if (!e || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
  var L = qaCamadaTicket;
  if (!L || qaGesto || (typeof modalTop === 'function' && modalTop() !== L)) return false;
  var alvo = e.target;
  if (alvo && (/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName || '') || alvo.isContentEditable)) return false;
  if (typeof document.querySelector === 'function' && document.querySelector('.menupop.on')) return false;
  var d = e.key === 'ArrowRight' ? 1 : -1, t = qaVizinho(L, d);
  if (!t) return false;
  if (typeof e.preventDefault === 'function') e.preventDefault();
  qaPararCorrida(L);
  if (!qaPodePassar(L)) return false;
  qaTrocarTicket(L, t);
  return true;
}

/* Troca o ticket que a janela mostra, sem fechar nem abrir janela: o
   título, o corpo (do topo) e o rodapé passam a ser os dele (qaPorTicket
   põe o que a guarda já sabe e pede o resto). No fim de uma viagem, o corpo
   passa a ser o próprio nó do vizinho que entrou, com as imagens já
   descodificadas: o que se via no último fotograma da viagem é o que fica
   (KAN-245). O foco que estava num nó que saiu volta à janela.
   Recebe: L — a camada; t — o item que passa a mostrar.
   Devolve: nada. */
function qaTrocarTicket(L, t) {
  if (!L || !L.el || !t) return;
  var v = L.qaViz;
  var entrou = v && typeof v.getAttribute === 'function' && v.getAttribute('data-id') === String(t.id) && typeof v.querySelector === 'function' ? v.querySelector('.qa-ver') : null;
  qaTirarVizinho(L);
  qaLargarTicket(L);
  var q = function (sel) { return typeof L.el.querySelector === 'function' ? L.el.querySelector(sel) : null; };
  L.title = qaTituloDaJanela(t);
  var h = q('.head h2'), corpo = q('.body'), pe = q('.foot');
  if (h) h.textContent = L.title;
  if (corpo) {
    if (entrou && typeof corpo.replaceChildren === 'function') corpo.replaceChildren(entrou);
    else corpo.innerHTML = qaSemEtiquetas(qaHtmlTicket(t, qaGuardaDe(L)));
    corpo.scrollTop = 0;
    if (typeof tornarFocavel === 'function') tornarFocavel(corpo);
  }
  if (pe) pe.innerHTML = qaSemEtiquetas(qaRodapeTicket(t));
  if (typeof modalSnap === 'function') L.snap = modalSnap(L.el);
  L.tocado = false;
  qaPorTicket(L, t);
  try {
    var ativo = document.activeElement;
    if ((!ativo || ativo === document.body || !document.contains(ativo) || ativo.disabled) && typeof focarModal === 'function') focarModal(L.el);
  } catch (e) {}
}

/* Depois de uma decisão que tira o ticket do sítio (Enviar para produção,
   Adiar, Recusar, Para depois, Voltar, Mover, Reabrir, ou um comentário que
   o devolve a A fazer), a janela passa para o ticket que ficou nesse lugar
   (KAN-168: «a navegação segue para onde ele estava para poder continuar a
   testar»): o seguinte; se era o último, o anterior; sem nenhum, volta à
   lista. O que saiu sai da ordem da janela, e o aviso diz o que lhe
   aconteceu (com a chave: a janela já mostra outro). Com uma resposta por
   enviar a janela fica, só com o aviso. Noutra janela (ou com a dele
   fechada), só o aviso.
   Recebe: id — o do item que saiu; frase — o aviso ('' para nenhum).
   Devolve: true se a janela passou a outro ticket (ou fechou). */
function qaSeguirDepois(id, frase) {
  var L = qaCamadaTicket;
  var aqui = !!(L && L.qaId === id && (typeof modalTop !== 'function' || modalTop() === L) && (typeof modalStack === 'undefined' || modalStack.indexOf(L) > -1));
  if (frase) toast(frase);
  if (!aqui || qaRespostaPorEnviar(L)) return false;
  qaPararCorrida(L);
  var antes = qaNavViva(L), i = antes.indexOf(id);
  L.qaNav = antes.filter(function (x) { return x !== id; });
  var nav = L.qaNav;
  if (!nav.length) { closeModal(); return true; }
  var j = i < 0 ? 0 : Math.min(i, nav.length - 1);
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === nav[j]; })[0];
  if (!t) { closeModal(); return true; }
  qaCorrer(L, t, j >= i ? 1 : -1, 0, false);
  return true;
}

/* As peças do deslize na janela de um ticket: o corpo (o que rola), o que
   ele mostra (o .qa-ver) e o passo da fita (a largura do corpo).
   Recebe: L — a camada.
   Devolve: {corpo, atual, w}, ou null. */
function qaPecasDoDeslize(L) {
  var corpo = L && L.el && typeof L.el.querySelector === 'function' ? L.el.querySelector('.body') : null;
  var atual = corpo && typeof corpo.querySelector === 'function' ? corpo.querySelector('.qa-ver') : null;
  if (!corpo || !atual || typeof atual.animate !== 'function') return null;
  return { corpo: corpo, atual: atual, w: corpo.clientWidth || 0 };
}

/* Pinta o ticket vizinho ao lado do que se vê, para entrar colado a ele
   (como o vizinho dos separadores, navegacao.js:sepVizinho): o mesmo HTML
   da janela, com o que a guarda já sabe dele (os comentários, a captura, as
   miniaturas: qaHtmlTicket), inerte e escondido do leitor de ecrã, à altura
   do que se vê do corpo e com a largura do .qa-ver, a um passo para o lado
   d. Pinta-se uma vez por lado e por gesto: o dedo que volta para trás do
   zero deixa o deste lado estacionado fora da vista (qaEstacionarVizinho) e
   o do outro, se já foi pintado, volta a servir, em vez de os refazer a
   cada passagem (KAN-245).
   Recebe: L — a camada; t — o item vizinho; d — 1 (à direita) ou -1 (à esquerda); pc — de qaPecasDoDeslize.
   Devolve: o elemento do vizinho. */
function qaPintarVizinho(L, t, d, pc) {
  var vs = L.qaVizes || (L.qaVizes = {}), v = vs[d];
  if (L.qaViz && L.qaViz !== v) qaEstacionarVizinho(L, pc.w);
  if (v && v.getAttribute('data-id') === String(t.id)) { L.qaViz = v; return v; }
  if (v && v.parentNode) v.parentNode.removeChild(v);
  v = document.createElement('div');
  v.className = 'qa-vizinho';
  v.setAttribute('aria-hidden', 'true');
  v.setAttribute('inert', '');
  v.setAttribute('data-id', String(t.id));
  v.setAttribute('data-d', String(d));
  v.innerHTML = qaSemEtiquetas(qaHtmlTicket(t, qaGuardaDe(L)));
  var topo = 0;
  try { topo = parseFloat(getComputedStyle(pc.corpo).paddingTop) || 0; } catch (e) {}
  v.style.top = (pc.corpo.scrollTop + topo) + 'px';
  v.style.left = pc.atual.offsetLeft + 'px';
  v.style.width = pc.atual.offsetWidth + 'px';
  v.style.height = Math.max(0, pc.corpo.clientHeight - topo) + 'px';
  v.style.transform = 'translateX(' + (d * pc.w) + 'px)';
  pc.corpo.appendChild(v);
  vs[d] = v;
  L.qaViz = v;
  return v;
}

/* O vizinho à vista volta para fora, do lado dele (um passo da fita), e
   fica pintado para o resto do gesto; deixa de ser o que segue o dedo.
   Recebe: L — a camada; w — o passo da fita (a largura do corpo).
   Devolve: nada. */
function qaEstacionarVizinho(L, w) {
  var v = L && L.qaViz;
  if (!v) return;
  L.qaViz = null;
  v.style.transform = 'translateX(' + (Number(v.getAttribute('data-d')) * (w || 0)) + 'px)';
}

/* Tira os vizinhos pintados, dos dois lados (largou-se, virou-se, ou a janela fechou).
   Recebe: L — a camada.
   Devolve: nada. */
function qaTirarVizinho(L) {
  if (!L) return;
  var vs = L.qaVizes || {}, todos = Object.keys(vs).map(function (k) { return vs[k]; });
  if (L.qaViz && todos.indexOf(L.qaViz) < 0) todos.push(L.qaViz);
  L.qaViz = null; L.qaVizes = {};
  todos.forEach(function (v) { if (v && v.parentNode) v.parentNode.removeChild(v); });
}

/* Um token de curva da casa (continuidade.js:tokenTexto), ou o de omissão
   onde ele não existe (o back office e as páginas públicas).
   Recebe: nome — o token ('--curva-entra'…); omissao — o valor sem ele.
   Devolve: o texto da curva. */
function qaCurva(nome, omissao) {
  return typeof tokenTexto === 'function' ? tokenTexto(nome, omissao) : omissao;
}

/* A viagem até outro ticket, com o vizinho colado (a fita das fotos,
   anexos.js:fotoCorrer): o que se vê sai para um lado e o vizinho entra do
   outro. Pelas setas e depois de uma decisão parte parada, no --lento e na
   --curva-fita; largada por um dedo já vem a andar, e acaba no --medio e na
   --curva-entra, à velocidade a que o dedo a deixou. No fim a janela passa
   a mostrar o ticket de verdade (qaTrocarTicket) no mesmo instante em que o
   vizinho sai — sem fotograma pelo meio. Sem movimento, troca logo.
   Recebe: L — a camada; t — o item para onde vai; d — 1 (vem da direita) ou
   -1 (da esquerda); desde — px de onde o que se vê parte; largado — true
   se foi um dedo a largar.
   Devolve: nada. */
function qaCorrer(L, t, d, desde, largado) {
  var pc = qaPecasDoDeslize(L);
  if (!pc || !pc.w || semMovimento()) return qaTrocarTicket(L, t);
  var v = qaPintarVizinho(L, t, d, pc);
  pc.atual.style.transform = ''; v.style.transform = '';
  var dur = largado ? msDoToken('--medio', 200) : msDoToken('--lento', 340);
  var curva = largado ? qaCurva('--curva-entra', 'cubic-bezier(0,0,.2,1)') : qaCurva('--curva-fita', 'cubic-bezier(.4,0,.2,1)');
  var de = desde || 0, o = { duration: dur, easing: curva, fill: 'forwards' };
  var a1 = pc.atual.animate([{ transform: 'translateX(' + de + 'px)' }, { transform: 'translateX(' + (-d * pc.w) + 'px)' }], o);
  var a2 = v.animate([{ transform: 'translateX(' + (de + d * pc.w) + 'px)' }, { transform: 'translateX(0px)' }], o);
  var c = {};
  var solta = function () { try { a1.cancel(); } catch (e) {} try { a2.cancel(); } catch (e) {} };
  c.acabar = function () { if (L.qaCorrida !== c) return; L.qaCorrida = null; solta(); qaTrocarTicket(L, t); };
  c.cancelar = function () { if (L.qaCorrida === c) L.qaCorrida = null; solta(); qaTirarVizinho(L); };
  L.qaCorrida = c;
  a1.onfinish = c.acabar;
  // a rede de sempre: num separador escondido o onfinish não chega
  setTimeout(c.acabar, dur + 120);
}

/* O que se vê volta ao sítio, de onde o dedo o deixou (--medio,
   --curva-entra, como o regresso dos separadores e das fotos), e o vizinho
   volta para fora com ele.
   Recebe: L — a camada; desl — px a que estava; d — o lado do vizinho (0 sem nenhum).
   Devolve: nada. */
function qaAssentar(L, desl, d) {
  var pc = qaPecasDoDeslize(L), v = L.qaViz;
  if (pc) pc.atual.style.transform = '';
  if (v) v.style.transform = 'translateX(' + (d * (pc ? pc.w : 0)) + 'px)';
  if (!pc || !desl || semMovimento()) { qaTirarVizinho(L); return; }
  var dur = msDoToken('--medio', 200), o = { duration: dur, easing: qaCurva('--curva-entra', 'cubic-bezier(0,0,.2,1)') };
  var a1 = pc.atual.animate([{ transform: 'translateX(' + desl + 'px)' }, { transform: 'none' }], o);
  var a2 = v && d ? v.animate([{ transform: 'translateX(' + (desl + d * pc.w) + 'px)' }, { transform: 'translateX(' + (d * pc.w) + 'px)' }], o) : null;
  var c = {};
  var solta = function () { try { a1.cancel(); } catch (e) {} try { if (a2) a2.cancel(); } catch (e) {} };
  c.acabar = function () { if (L.qaCorrida !== c) return; L.qaCorrida = null; solta(); qaTirarVizinho(L); };
  c.cancelar = c.acabar;
  L.qaCorrida = c;
  a1.onfinish = c.acabar;
  setTimeout(c.acabar, dur + 120);
}

/* Acaba já a viagem (ou o regresso) em curso: uma seta tocada, ou um dedo
   que pousa, a meio dela — a viagem chega ao fim de uma vez.
   Recebe: L — a camada.
   Devolve: nada. */
function qaPararCorrida(L) {
  var c = L && L.qaCorrida;
  if (c) c.acabar();
}

/* Vira para o vizinho? Passado um quarto da largura, ou um sacudir para o
   mesmo lado (a regra das fotos, anexos.js:fotoDecide).
   Recebe: desl — px que o dedo levou (negativo para a esquerda); w — a
   largura; vx — a velocidade (px/ms).
   Devolve: 1 (o seguinte), -1 (o anterior) ou 0 (volta ao sítio). */
function qaDecideDeslize(desl, w, vx) {
  var vira = Math.abs(desl) > w / 4 || (Math.abs(desl) > 30 && Math.abs(vx) > 0.4 && (vx < 0) === (desl < 0));
  return vira ? (desl < 0 ? 1 : -1) : 0;
}

/* Nas pontas, a página resiste: anda cada vez menos, nunca mais de meia
   largura (como navegacao.js:sepElastico).
   Recebe: dx — px que o dedo andou; w — a largura.
   Devolve: px a que fica. */
function qaElastico(dx, w) {
  var m = Math.max(1, w / 2), a = Math.abs(dx);
  return (dx < 0 ? -1 : 1) * m * (1 - 1 / (a / m * 0.55 + 1));
}

/* Alguma caixa entre o dedo e o corpo rola de lado (uma tabela, uma fila)?
   Esse gesto é dela (navegacao.js:sepRolaDeLado, pela medida).
   Recebe: el — onde o dedo pousou; corpo — o .body.
   Devolve: true ou false. */
function qaRolaDeLado(el, corpo) {
  for (var x = el; x && x !== corpo; x = x.parentElement) {
    if (typeof sepRolaDeLado === 'function') { if (sepRolaDeLado(x)) return true; continue; }
    try {
      var o = getComputedStyle(x).overflowX;
      if ((o === 'auto' || o === 'scroll') && x.scrollWidth > x.clientWidth + 1) return true;
    } catch (e) {}
  }
  return false;
}

/* O dedo (ou a caneta) pousou no corpo da janela de um ticket: talvez seja
   um deslize de lado entre tickets. O gesto decide-se aos 10px
   (qaDeslizeMove); um que começa num campo, num menu, no que tem toque
   longo ou no que rola de lado nunca é dele. O rato não arrasta (seleciona
   texto). Um dedo que pousa a meio de uma viagem acaba-a.
   Recebe: e — o pointerdown no .body.
   Devolve: nada — liga os ouvintes do documento. */
function qaDeslizePousar(e) {
  var L = qaCamadaTicket;
  if (qaGesto || !L || !e || e.button > 0 || e.isPrimary === false || (e.pointerType !== 'touch' && e.pointerType !== 'pen')) return;
  if (typeof modalTop === 'function' && modalTop() !== L) return;
  var corpo = e.currentTarget, alvo = e.target;
  if (!corpo || !alvo || typeof alvo.closest !== 'function' || alvo.closest(QA_DESLIZE_NAO_ROUBA) || qaRolaDeLado(alvo, corpo)) return;
  qaPararCorrida(L);
  if (qaNavViva(L).length < 2) return;
  var t0 = Date.now();
  qaGesto = { L: L, corpo: corpo, id: e.pointerId, x0: e.clientX, y0: e.clientY, ativo: false, desl: 0, d: 0, alvo: null, w: 0, vx: 0, xa: e.clientX, ta: t0, mexe: false };
  document.addEventListener('pointermove', qaDeslizeMove);
  document.addEventListener('pointerup', qaDeslizeFim);
  document.addEventListener('pointercancel', qaDeslizeFim);
}

/* O dedo andou: aos 10px decide-se o eixo — na vertical é a rolagem do
   corpo (ou a folha a fechar), e o gesto larga-se; na horizontal é dele, e
   a folga de decidir não conta (arranca colado ao dedo). O que se vê segue o
   dedo e o vizinho desse lado entra colado (qaPintarVizinho); na ponta não
   há vizinho e resiste (qaElastico). Com uma resposta por enviar, não
   arranca (qaPodePassar). Sem movimento não segue o dedo.
   Recebe: e — o pointermove.
   Devolve: nada. */
function qaDeslizeMove(e) {
  var g = qaGesto;
  if (!g || e.pointerId !== g.id) return;
  if (typeof modalTop === 'function' && modalTop() !== g.L) return qaDeslizeFim({ type: 'pointercancel', pointerId: g.id });
  var dx = e.clientX - g.x0, dy = e.clientY - g.y0;
  if (!g.ativo) {
    if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;
    if (Math.abs(dy) >= Math.abs(dx)) return qaDeslizeLargar();
    if (!qaPodePassar(g.L)) return qaDeslizeLargar();
    var pc0 = qaPecasDoDeslize(g.L);
    if (!pc0 || !pc0.w) return qaDeslizeLargar();
    g.ativo = true;
    g.x0 += dx < 0 ? -10 : 10;
    dx = e.clientX - g.x0;
    g.w = pc0.w;
    g.mexe = !semMovimento();
    try { g.corpo.setPointerCapture(g.id); } catch (x) {}
    if (typeof closePops === 'function') closePops();
    if (g.corpo.classList) g.corpo.classList.add('qa-a-deslizar');
  }
  var agora = Date.now(), dt = agora - g.ta;
  // a velocidade dos últimos instantes, alisada: é ela que diz se foi um sacudir
  if (dt > 0) g.vx = 0.6 * ((e.clientX - g.xa) / dt) + 0.4 * g.vx;
  g.xa = e.clientX; g.ta = agora;
  var d = dx < 0 ? 1 : -1, alvo = dx ? qaVizinho(g.L, d) : null;
  g.alvo = alvo; g.d = alvo ? d : 0;
  g.desl = alvo ? dx : qaElastico(dx, g.w);
  if (!g.mexe) return;
  var pc = qaPecasDoDeslize(g.L);
  if (!pc) return;
  if (alvo) {
    var v = qaPintarVizinho(g.L, alvo, d, pc);
    v.style.transform = 'translateX(' + (g.desl + d * pc.w) + 'px)';
  } else qaEstacionarVizinho(g.L, pc.w);
  pc.atual.style.transform = 'translateX(' + g.desl + 'px)';
}

/* Tira os ouvintes do deslize e esquece-o.
   Devolve: o gesto que estava em curso (ou null). */
function qaDeslizeLargar() {
  var g = qaGesto;
  document.removeEventListener('pointermove', qaDeslizeMove);
  document.removeEventListener('pointerup', qaDeslizeFim);
  document.removeEventListener('pointercancel', qaDeslizeFim);
  qaGesto = null;
  if (g && g.corpo && g.corpo.classList) g.corpo.classList.remove('qa-a-deslizar');
  return g;
}

/* O dedo saiu: passado um quarto da largura, ou com um sacudir, vira para
   o vizinho (qaCorrer, a partir de onde o dedo o deixou); antes disso, ou
   com um pointercancel, volta ao sítio (qaAssentar). O clique que o browser
   dá a seguir a um deslize engole-se (qaEngoleClique).
   Recebe: e — o pointerup ou o pointercancel.
   Devolve: nada. */
function qaDeslizeFim(e) {
  var g = qaGesto;
  if (!g || (e && e.pointerId !== g.id)) return;
  qaDeslizeLargar();
  if (!g.ativo) return;
  qaEngoleAte = Date.now() + QA_ENGOLE_MS;
  var vira = !!(e && e.type !== 'pointercancel' && g.alvo && qaDecideDeslize(g.desl, g.w, g.vx) === g.d);
  if (!vira) return qaAssentar(g.L, g.mexe ? g.desl : 0, g.d);
  if (!g.mexe) return qaTrocarTicket(g.L, g.alvo);
  qaCorrer(g.L, g.alvo, g.d, g.desl, true);
}

/* O título da janela de um item: «Ticket de QA» quando veio de um ticket, e
   o tipo e a chave num cartão sem ticket («Erro KAN-N», «Tarefa KAN-N»,
   «Pedido KAN-N»: qaNomeDoTipo).
   Recebe: t — o item.
   Devolve: o texto. */
function qaTituloDaJanela(t) {
  return qaTemTicket(t) ? 'Ticket de QA' : (qaNomeDoTipo(t) || 'Erro') + ' ' + String(t.cartao || t.id || '');
}

/* O item veio de um ticket de QA (tem captura, contexto e remove-se na
   pílula)? Um servidor de antes da vista do kanban não manda o ticket:
   todos eram tickets.
   Recebe: t — o item.
   Devolve: true ou false. */
function qaTemTicket(t) {
  return !!t && t.ticket !== false;
}

/* A palavra para o item nos avisos: «Ticket» num ticket de QA, «Cartão» num
   Erro sem ticket.
   Recebe: id — o id do item.
   Devolve: o texto. */
function qaPalavra(id) {
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === id; })[0];
  return t && !qaTemTicket(t) ? 'Cartão' : 'Ticket';
}

/* O item nos avisos de uma decisão, com a chave do cartão: «Ticket KAN-12»,
   «Cartão KAN-40» (KAN-168: depois de decidir a janela passa ao seguinte, e
   o aviso tem de dizer de qual se fala); sem chave, só a palavra.
   Recebe: id — o id do item.
   Devolve: o texto. */
function qaItemDoAviso(id) {
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === id; })[0];
  return qaPalavra(id) + (t && typeof t.cartao === 'string' && t.cartao ? ' ' + t.cartao : '');
}

/* O item está em Para depois e veio de Human Tests (a última mudança de
   coluna, que o servidor diz em veioDe: rotas/qa.js:itemParaFora)? Então
   volta-se lá com «Voltar a Human Tests» (KAN-171), e a resolução continua
   a ser a de agora.
   Recebe: t — o item.
   Devolve: true ou false. */
function qaParaDepoisDeTestes(t) {
  return !!t && t.status === QA_COL_PARA_DEPOIS && t.veioDe === QA_COL_RESOLVIDO;
}

/* O corpo da janela de um item: o de cima (qaHtmlTopo), os anexos do item
   (.qa-anx-item, pintados quando a conversa chega: qaPintarComentarios), os
   comentários (qaHtmlComentarios, à espera até chegarem), o campo para
   comentar e anexar (qaHtmlComentar) e, num ticket de QA, o contexto dobrado. O de cima e os
   comentários repintam-se sozinhos quando o item muda (qaRepintarTicket); o
   campo fica, com o que lá estiver escrito.
   O de um pedido de uma pessoa é só o de cima, para ler.
   Com a guarda da janela (g), o que ela já sabe do item vem logo: a
   captura, os anexos, os comentários e as miniaturas (KAN-245). As caixas
   que se repintam levam a assinatura do que mostram (data-v, qaPorHtml).
   Recebe: t — o item; g (opcional) — a guarda da janela (qaGuardaNova).
   Devolve: o HTML (texto). */
function qaHtmlTicket(t, g) {
  if (qaEPedido(t)) return '<div class="form qa-ver"><div class="qa-ver-topo">' + qaHtmlTopo(t, g) + '</div></div>';
  var e = g && t ? g.itens[t.id] : null, sabe = e && Array.isArray(e.coms);
  var anx = sabe ? qaHtmlAnexos(e.anexos, 'Anexos do ticket', g) : '';
  var coms = qaHtmlComentarios(sabe ? { qaComs: e.coms, qaProvisorio: null, qaGuarda: g } : null, t);
  return '<div class="form qa-ver">' +
    '<div class="qa-ver-topo">' + qaHtmlTopo(t, g) + '</div>' +
    '<div class="qa-anx-item" data-v="' + qaAssinaHtml(anx) + '">' + anx + '</div>' +
    '<section class="qa-coms" aria-labelledby="qa_coms_tit"><h3 class="qa-coms-tit" id="qa_coms_tit">Comentários</h3>' +
      '<div class="qa-coms-lista" data-v="' + qaAssinaHtml(coms) + '">' + coms + '</div></section>' +
    qaHtmlComentar() +
    (qaTemTicket(t) ? fold('qaCtx', 'Contexto', qaHtmlContexto(t.context), { icon: 'info' }) : '') +
    '</div>';
}

/* O de cima da janela de um item: no cabeçalho, a coluna onde está, a
   prioridade do cartão (qaSelo; nenhuma na Média) e a chave do cartão no
   kanban (KAN-N) no seu selo realçado (KAN-163: «O número do ticket está
   num pill realçado. Gosto assim.»); num subticket, por baixo, a linha de
   quem é (qaHtmlDoPai); quem e quando (o autor do ticket, ou quem criou o
   cartão), o título e a descrição do cartão, a caixa da captura, o «Ir
   para a página» de um ticket de QA (qaHtmlIr, KAN-215) e a
   resolução (ou a «Resolução anterior» de um reaberto). O de um pedido de
   uma pessoa: a coluna, a chave e o título, e a frase de onde se lê o resto.
   Com a captura na guarda (g), ela vem já na caixa (qaHtmlCaptura).
   Recebe: t — o item; g (opcional) — a guarda da janela.
   Devolve: o HTML (texto). */
function qaHtmlTopo(t, g) {
  var resolvido = qaColunaResolvida(t.status) || qaParaDepoisDeTestes(t);
  var cartao = typeof t.cartao === 'string' && t.cartao ? '<span class="num qa-cartao" title="O cartão no kanban da equipa">' + esc(t.cartao) + '</span>' : '';
  var titulo = typeof t.titulo === 'string' && t.titulo.trim() ? '<p class="qa-ver-tit">' + esc(t.titulo) + '</p>' : '';
  if (qaEPedido(t)) {
    return '<div class="qa-ver-cab">' + qaSeloEstado(t.status) + cartao + '</div>' + titulo +
      '<p class="hint">O texto deste pedido é de quem o escreveu na Ajuda: lê-se no back office, nos Pedidos.</p>';
  }
  var texto = String(t.body || '').trim();
  return qaHtmlVersao() + '<div class="qa-ver-cab">' + qaSeloEstado(t.status) + qaSelo(qaPrioridade(t)) + qaHtmlTipo(t) + cartao + '</div>' +
    qaHtmlDoPai(t) +
    '<p class="small qa-quem">' + esc(qaAutor(t, true)) + ' · ' + esc(qaQuando(t.created_at)) + '</p>' +
    titulo + (texto ? qaHtmlTexto(texto, 'qa-ver-txt') : (titulo ? '' : '<p class="hint">Sem descrição.</p>')) +
    (t.imagem ? qaHtmlCaptura(g ? g.itens[t.id] : null) : '') +
    qaHtmlIr(t) +
    (t.resolution ? '<div class="qa-resolucao' + (resolvido ? '' : ' anterior') + '"><b>' + (resolvido ? 'Resolução' : 'Resolução anterior') + '</b>' +
      qaHtmlTexto(t.resolution, '') + (resolvido && t.resolved_at ? '<span class="small">' + esc(qaQuando(t.resolved_at)) + '</span>' : '') + '</div>' : '') +
    qaHtmlSubtickets(t) + qaHtmlSubtarefas(t);
}

/* A caixa da captura de um ticket: à espera (a carregar), ou já com a
   imagem que a guarda tem, com a largura e a altura dela quando já se
   sabem (o browser reserva o lugar antes de a descodificar: nada salta).
   Recebe: e — a entrada da guarda do item (ou null).
   Devolve: o HTML (texto). */
function qaHtmlCaptura(e) {
  if (!e || !e.captura) return '<div class="qa-ver-img a-carregar" aria-busy="true"><span class="qa-so-leitor">A carregar a captura</span></div>';
  return '<div class="qa-ver-img">' + qaHtmlImgCaptura(e.captura, e) + '</div>';
}

/* A imagem da captura, com as medidas que a guarda souber.
   Recebe: url — o object URL; e — a entrada da guarda (ou null).
   Devolve: o HTML (texto). */
function qaHtmlImgCaptura(url, e) {
  var medidas = e && e.capturaW > 0 && e.capturaH > 0 ? ' width="' + Math.round(e.capturaW) + '" height="' + Math.round(e.capturaH) + '"' : '';
  return '<img src="' + esc(url) + '"' + medidas + ' alt="A captura de ecrã do ticket">';
}

/* As subtarefas de um cartão que não são subtickets, ou, num épico, os
   cartões dele, como no painel do quadro (equipa-kanban.js:kbSoSubtarefasHtml,
   KAN-182): «Neste épico» (num épico) ou «Subtarefas», quantas estão feitas
   (numa coluna de fim) de quantas, a barra larga e a lista — o ícone do
   tipo, a chave, o título e a coluna de cada um no selo dela. Os que estão
   na lista da pílula abrem-se com um toque; os outros (os que já estão em
   Produção, que a pílula não traz) ficam só para ler.
   Recebe: t — o item ({subtarefas: [{cartao, titulo, tipo, status}]}).
   Devolve: o HTML (texto; '' sem subtarefas). */
function qaHtmlSubtarefas(t) {
  var subs = t && Array.isArray(t.subtarefas) ? t.subtarefas.filter(function (s) { return s && typeof s.cartao === 'string'; }) : [];
  if (!subs.length || qaEPedido(t)) return '';
  var feitas = subs.filter(function (s) { return qaColunaDeFim(s.status); }).length;
  var tit = t.tipo === 'epico' ? 'Neste épico' : 'Subtarefas';
  return '<section class="qa-subs qa-subtarefas" aria-labelledby="qa_subt_tit"><h3 class="qa-coms-tit" id="qa_subt_tit">' + tit +
    ' <span class="num qa-subt-n">' + feitas + '/' + subs.length + '</span></h3>' +
    '<progress class="qa-barra qa-barra-larga" max="' + subs.length + '" value="' + feitas + '" aria-label="' + feitas + ' de ' + subs.length + (subs.length === 1 ? ' feita' : ' feitas') + '"></progress>' +
    '<ul class="qa-subs-lista">' + subs.map(function (s) {
      var tp = Object.prototype.hasOwnProperty.call(QA_ICONES_DOS_TIPOS, s.tipo) ? s.tipo : 'tarefa';
      var dentro = '<span class="qa-tipo-ic qa-t-' + tp + '">' + qaIconeDoTipo(tp) + '<span class="qa-so-leitor">' + esc(QA_NOMES_DOS_TIPOS[tp]) + ' </span></span>' +
        '<span class="num qa-cartao">' + esc(s.cartao) + '</span><span class="qa-sub-tit">' + esc(s.titulo || '') + '</span>' + qaSeloEstado(s.status);
      var naLista = (qaLista.tickets || []).some(function (x) { return x.cartao === s.cartao; });
      return '<li>' + (naLista
        ? '<button type="button" class="qa-sub" data-toca="camada" data-click="qaAbrirTicket(\'' + jsq(qaIdDoCartao(s.cartao)) + '\')">' + dentro + '</button>'
        : '<div class="qa-sub qa-sub-fora">' + dentro + '</div>') + '</li>';
    }).join('') + '</ul></section>';
}

/* Uma coluna é de fim (o que lá chega conta como feito, como no quadro)?
   Recebe: id — o id da coluna.
   Devolve: true ou false. */
function qaColunaDeFim(id) {
  var c = qaColuna(id);
  return !!(c && c.fim);
}

/* Num subticket (KAN-N-X, KAN-162), de quem é, numa linha discreta debaixo
   do cabeçalho (KAN-163: «Os subtickets têm um retângulo grande a dizer que
   são subtickets de algum outro. Não gosto.»): «Subticket do», o selo do
   pai (o mesmo da chave, que se toca para abrir o pai; o alvo do dedo
   cresce para fora dele) e o título do pai, numa linha só, cortado.
   Recebe: t — o item.
   Devolve: o HTML (texto, '' num cartão que não é subticket). */
function qaHtmlDoPai(t) {
  if (!qaESubticket(t)) return '';
  var tit = String(t.pai.titulo || '').trim();
  return '<p class="small qa-do-pai"><span class="qa-do-pai-de">Subticket do</span>' +
    '<button type="button" class="num qa-cartao qa-cartao-toca" data-toca="camada" data-click="qaAbrirTicket(\'' + jsq(qaIdDoCartao(t.pai.cartao)) + '\')"' +
    ' aria-label="Abrir o ' + esc(t.pai.cartao) + (tit ? ': ' + esc(tit) : '') + '">' + esc(t.pai.cartao) + '</button>' +
    (tit ? '<span class="qa-do-pai-tit" aria-hidden="true">' + esc(tit) + '</span>' : '') + '</p>';
}

/* Os subtickets de um pai (KAN-162): cada um com a chave, o título e a
   coluna onde está, a tocar para o abrir; por cima, o que isso quer dizer
   — decide-se em cada um, e o cartão segue-os (é o resultado de todos: o
   pai virtual, 2026-11-28), com quantos estão por decidir.
   Recebe: t — o item.
   Devolve: o HTML (texto, '' sem subtickets). */
function qaHtmlSubtickets(t) {
  var subs = qaSubticketsDe(t);
  if (!subs.length) return '';
  var porDecidir = subs.filter(function (s) { return s.status === QA_COL_RESOLVIDO; }).length;
  return '<section class="qa-subs" aria-labelledby="qa_subs_tit"><h3 class="qa-coms-tit" id="qa_subs_tit">Subtickets</h3>' +
    '<p class="hint">Decide-se em cada subticket' + (porDecidir ? ' (' + porDecidir + ' por decidir)' : '') + ': este cartão segue-os.</p>' +
    '<ul class="qa-subs-lista">' + subs.map(function (s) {
      return '<li><button type="button" class="qa-sub" data-toca="camada" data-click="qaAbrirTicket(\'' + jsq(qaIdDoCartao(s.cartao)) + '\')">' +
        '<span class="num qa-cartao">' + esc(s.cartao) + '</span><span class="qa-sub-tit">' + esc(s.titulo || '') + '</span>' + qaSeloEstado(s.status) + '</button></li>';
    }).join('') + '</ul></section>';
}

/* O item é um subticket (KAN-N-X, KAN-162)? O servidor diz-lhe o X e o pai.
   Recebe: t — o item.
   Devolve: true ou false. */
function qaESubticket(t) {
  return !!t && t.sub != null && !!t.pai && typeof t.pai.cartao === 'string';
}

/* O item é um pai virtual (a decisão do Martinho, 2026-11-28: «O pai é
   virtual. É o resultado de todos os filhos»)? O servidor diz (virtual:
   true, quando tem subtickets vivos) e manda-lhe os subtickets que estão na
   lista. Não é uma linha: é o contentor deles (qaHtmlGrupoDoPai), e não se
   decide nem se move (qaRodapeTicket).
   Recebe: t — o item.
   Devolve: true ou false. */
function qaEPaiVirtual(t) {
  return !!t && (t.virtual === true || qaSubticketsDe(t).length > 0);
}

/* Um comentário neste pai virtual devolve filhos a A fazer? Sim quando algum
   subticket dele espera em Human Tests (os de Para depois, Staging, Adiado e
   Produção ficam: lib/kanban.js:passosDoComentarioNoPai).
   Recebe: t — o item (um pai virtual).
   Devolve: true ou false. */
function qaPaiDevolveOsFilhos(t) {
  return qaSubticketsDe(t).some(function (x) { return x.status === QA_COL_RESOLVIDO; });
}

/* Os subtickets de um pai, como o servidor os manda ([{cartao, titulo, status}]).
   Recebe: t — o item.
   Devolve: a lista (vazia sem subtickets). */
function qaSubticketsDe(t) {
  return t && Array.isArray(t.subtickets) ? t.subtickets.filter(function (s) { return s && typeof s.cartao === 'string'; }) : [];
}

/* O id de um item na lista pela chave do cartão: o do ticket quando o cartão
   tem um (os de QA), a própria chave nos outros.
   Recebe: chave — 'KAN-N' ou 'KAN-N-X'.
   Devolve: o id. */
function qaIdDoCartao(chave) {
  var t = (qaLista.tickets || []).filter(function (x) { return x.cartao === chave; })[0];
  return t ? t.id : chave;
}

/* --------------------------------------------------------- os comentários */

/* Os comentários de um ticket: os do cartão dele no kanban (a mesma
   conversa que se vê lá), do mais antigo para o mais recente — à espera
   enquanto não chegaram, a falha com «Tentar de novo», o vazio, ou a lista
   (quem, quando e o texto com as mudanças de linha; o que está a ir para o
   servidor diz «a enviar…»). Por baixo, o que comentar faz
   (qaColunaDepoisDoComentario): num ticket fora da fila (A fazer e Auto
   Tests), passa-o a A fazer; num cartão sem ticket, só em Human Tests (como
   no kanban).
   Recebe: L — a camada do item (null antes de abrir: à espera); t — o item.
   Devolve: o HTML (texto). */
function qaHtmlComentarios(L, t) {
  var coms = L ? L.qaComs : null, prov = L && L.qaProvisorio ? [L.qaProvisorio] : [];
  var depois = t ? qaColunaDepoisDoComentario(t) : QA_COL_NOVO;
  var dica = t && qaEPaiVirtual(t) && qaPaiDevolveOsFilhos(t)
    ? '<p class="hint qa-coms-dica">Comentar devolve a ' + esc(qaNomeDaColuna(QA_COL_NOVO)) + ' os subtickets que esperam em ' + esc(qaNomeDaColuna(QA_COL_RESOLVIDO)) + ', e este cartão segue-os.</p>'
    : !t || t.status === QA_COL_EM_CURSO || (qaTemTicket(t) && t.status === QA_COL_NOVO)
    ? '<p class="hint qa-coms-dica">Quem programa responde aqui, ao resolver.</p>'
    : depois !== t.status
      ? '<p class="hint qa-coms-dica">Comentar passa o ' + (qaTemTicket(t) ? 'ticket' : 'cartão') + ' a ' + esc(qaNomeDaColuna(depois)) + ', para quem programa responder.</p>'
      : '<p class="hint qa-coms-dica">O comentário fica no cartão do kanban.</p>';
  if (coms === 'falhou') {
    return '<div class="qa-coms-falhou"><span class="small">Não deu para carregar os comentários.</span>' +
      '<button type="button" class="btn sm" data-toca="vista" data-click="qaComentariosDeNovo()">Tentar de novo</button></div>' + qaHtmlListaComentarios(prov, L && L.qaGuarda) + dica;
  }
  if (coms === null || coms === undefined) {
    return '<div class="espera qa-coms-espera"><span class="roda" aria-hidden="true"></span><span>A carregar os comentários…</span></div>' + qaHtmlListaComentarios(prov, L && L.qaGuarda) + dica;
  }
  var todos = coms.concat(prov);
  if (!todos.length) return '<p class="hint qa-coms-vazio">Ainda não há comentários.</p>' + dica;
  return qaHtmlListaComentarios(todos, L && L.qaGuarda) + dica;
}

/* A lista dos comentários, um por item, cada um com os anexos que vieram
   com ele (qaHtmlAnexos); o que vai a caminho diz os nomes dos ficheiros
   que leva. Um comentário meu, já guardado, tem «Remover» na linha de quem
   e quando (KAN-221: qaRemoverComentario); os dos outros, e o que ainda vai
   a caminho, não. As miniaturas que a guarda já tem vêm com a imagem.
   Recebe: cs — os comentários ({id, autor: {nome}, texto, created_at, meu, aEnviar, anexos?, aAnexar?});
   g (opcional) — a guarda da janela.
   Devolve: o HTML (texto, '' sem nenhum). */
function qaHtmlListaComentarios(cs, g) {
  if (!cs.length) return '';
  return '<ol class="qa-coms-itens">' + cs.map(function (c) {
    var a = c.autor && typeof c.autor === 'object' ? c.autor : {};
    var quem = String(a.nome || a.id || 'Alguém') + (c.meu ? ' (eu)' : '');
    var aAnexar = Array.isArray(c.aAnexar) && c.aAnexar.length ? '<p class="small qa-com-a-anexar">' + ic('clip', 14) + ' ' + esc(c.aAnexar.join(', ')) + '</p>' : '';
    var quando = c.aEnviar ? 'a enviar…' : qaQuando(c.created_at);
    var cab = '<p class="small qa-quem">' + esc(quem) + ' · ' + esc(quando) + '</p>';
    if (c.meu === true && !c.aEnviar && typeof c.id === 'string' && c.id) {
      cab = '<div class="qa-com-cab">' + cab +
        '<button type="button" class="qa-com-remover" data-toca="camada" data-risco="destroi" data-click="qaRemoverComentario(\'' + jsq(c.id) + '\')"' +
        ' aria-label="' + esc('Remover o meu comentário' + (quando ? ' de ' + quando : '')) + '">Remover</button></div>';
    }
    return '<li class="qa-com' + (c.aEnviar ? ' a-enviar' : '') + '">' + cab +
      qaHtmlTexto(c.texto, 'qa-com-txt') + qaHtmlAnexos(c.anexos, 'Anexos do comentário', g) + aAnexar + '</li>';
  }).join('') + '</ol>';
}

/* «Remover» num comentário meu (KAN-221: «Devo poder apagar um comentário
   meu num ticket»): pergunta antes, numa janela por cima do ticket, porque
   não há Anular — o comentário sai do ticket (ou do cartão) e não volta
   (o texto do kanban, equipa-kanban.js:kbComentarioRemover). «Remover»
   chama o qaConfirmarRemoverComentario; «Cancelar» fecha e o ticket fica.
   Recebe: cid — o id do comentário.
   Devolve: nada — abre a pergunta. */
function qaRemoverComentario(cid) {
  var L = qaCamadaTicket;
  if (!L || !L.qaId || typeof cid !== 'string' || !cid) return;
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === L.qaId; })[0];
  var onde = t && !qaTemTicket(t) ? 'cartão' : 'ticket';
  var P = openModal('Remover o comentário?', '<p class="hint qa-pergunta">O comentário sai do ' + onde + ' e não volta.</p>',
    '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>' +
    '<button type="button" class="btn qa-remover" data-toca="dados" data-risco="destroi" data-click="qaConfirmarRemoverComentario(\'' + jsq(L.qaId) + '\',\'' + jsq(cid) + '\')">Remover</button>');
  qaMarcarJanela(P);
}

/* O «Remover» da pergunta: fecha-a e remove o comentário
   (DELETE /api/qa/:id/comentarios/:comentario), à maneira otimista — sai
   logo da conversa, e a conversa pede-se outra vez quando o servidor
   responde. Falhando, volta ao sítio e o aviso diz porquê (num 404 já não
   existia: a conversa pede-se outra vez). A coluna do ticket não muda. Um
   pedido de cada vez por comentário (qaOcupado).
   Recebe: id — o id do ticket (ou a chave KAN-N de um cartão sem ticket);
   cid — o id do comentário.
   Devolve: Promise com true se ficou removido. */
function qaConfirmarRemoverComentario(id, cid) {
  var P = typeof modalTop === 'function' ? modalTop() : null;
  if (P && P !== qaCamadaTicket) closeModal();
  var chave = 'comentario:' + cid;
  if (typeof id !== 'string' || !id || typeof cid !== 'string' || !cid || qaOcupado[chave]) return Promise.resolve(false);
  qaOcupado[chave] = 1;
  var L = qaCamadaTicket && qaCamadaTicket.qaId === id ? qaCamadaTicket : null;
  var antes = L && Array.isArray(L.qaComs) ? L.qaComs : null;
  if (antes) { L.qaComs = antes.filter(function (c) { return c.id !== cid; }); qaPintarComentarios(L); }
  return api('DELETE', '/api/qa/' + encodeURIComponent(id) + '/comentarios/' + encodeURIComponent(cid)).then(function () {
    delete qaOcupado[chave];
    toast('Comentário removido.');
    if (L && L.qaId === id) qaCarregarComentarios(L);
    return true;
  }, function (e) {
    delete qaOcupado[chave];
    if (L && L.qaId === id && antes && Array.isArray(L.qaComs)) { L.qaComs = antes; qaPintarComentarios(L); }
    toast((e && e.message) || 'Não deu para remover o comentário.');
    if (e && e.status === 404 && L && L.qaId === id) qaCarregarComentarios(L);
    return false;
  });
}

/* O campo para comentar: o comentário (obrigatório, a não ser que vá só
   com anexos; o erro aparece junto dele: qaComentar), os ficheiros a anexar
   (qaHtmlCaixaAnexos('com'), KAN-165) e, por baixo, «Anexar» e «Comentar».
   Nasce com a janela e não se repinta (os escolhidos repintam-se sozinhos).
   Devolve: o HTML (texto). */
function qaHtmlComentar() {
  return '<div class="qa-campo qa-comentar">' +
    '<label>Comentário <span class="req">*</span>' +
      '<textarea id="qa_com" maxlength="4000" rows="2" placeholder="Ex: Continua a acontecer no tema escuro."></textarea></label>' +
    qaHtmlCaixaAnexos('com') +
    '<div class="qa-comentar-acoes">' +
      '<button type="button" class="btn" id="qa_com_anexar" data-toca="rascunho" data-click="abrirSeletorFicheiros(\'qa_com_anx_in\')">' + ic('clip', 16) + ' Anexar</button>' +
      '<button type="button" class="btn" id="qa_com_btn" data-toca="dados" data-click="qaComentar()">Comentar</button>' +
    '</div>' +
    '</div>';
}

/* Colar (Ctrl+V) uma imagem na janela de um ticket: vai para os anexos da
   resposta (qaJuntarAnexos('com')); o texto cola-se como sempre.
   Recebe: e — o ClipboardEvent do paste (ouvido na janela).
   Devolve: true se tinha uma imagem. */
function qaColarNaResposta(e) {
  var dados = e && e.clipboardData;
  if (!dados || !qaCamadaTicket || !document.getElementById('qa_com')) return false;
  var f = qaImagemColada(dados);
  if (!f) return false;
  if (typeof e.preventDefault === 'function') e.preventDefault();
  qaJuntarAnexos('com', [f]);
  return true;
}

/* Pede os comentários do ticket aberto (GET /api/qa/:id/comentarios, com
   os anexos de cada um e os do cartão, pela guarda: qaBuscarComentarios) e
   pinta-os; falhando, diz que não deu, com «Tentar de novo». Só a janela de
   um ticket os pede: a lista não os traz. Uma resposta que já não é a mais
   recente não pinta nada.
   Recebe: L — a camada do ticket; aproveita — true para usar um pedido já a
   caminho (o adiantado quando ele era o vizinho: qaPorTicket).
   Devolve: Promise com true se chegaram. */
function qaCarregarComentarios(L, aproveita) {
  if (!L || !L.qaId) return Promise.resolve(false);
  var id = L.qaId;
  return qaBuscarComentarios(qaGuardaDe(L), id, !!aproveita).then(function (r) {
    // a janela passou a outro ticket entretanto: esta conversa já não é a dela
    if (L.qaId !== id || (r && !r.atual)) return false;
    if (!r) {
      L.qaComs = 'falhou';
      qaPintarComentarios(L);
      return false;
    }
    L.qaComs = r.coms;
    L.qaAnexos = r.anexos;
    qaPintarComentarios(L);
    return true;
  });
}

/* «Tentar de novo» nos comentários do ticket aberto.
   Devolve: nada. */
function qaComentariosDeNovo() {
  var L = qaCamadaTicket;
  if (!L) return;
  L.qaComs = null;
  qaPintarComentarios(L);
  qaCarregarComentarios(L);
}

/* Repinta só os comentários da janela de um ticket, e os anexos do item,
   se ela ainda estiver aberta (o campo de comentar fica como está), e põe
   as miniaturas das imagens (qaCarregarMiniaturas). O que não mudou não se
   toca, e as imagens já carregadas passam para o HTML novo (qaPorHtml): a
   conversa que volta igual do servidor não pisca (KAN-245). A guarda fica
   com a conversa que a janela mostra (o otimista de comentar e de remover).
   Recebe: L — a camada do ticket.
   Devolve: nada. */
function qaPintarComentarios(L) {
  if (!L || !L.el || typeof L.el.querySelector !== 'function') return;
  if (typeof modalStack !== 'undefined' && modalStack.indexOf(L) < 0) return;
  var caixa = L.el.querySelector('.qa-coms-lista');
  if (!caixa) return;
  if (Array.isArray(L.qaComs) && L.qaId) {
    var e = qaGuardado(qaGuardaDe(L), L.qaId, true);
    e.coms = L.qaComs; e.anexos = Array.isArray(L.qaAnexos) ? L.qaAnexos : [];
  }
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === L.qaId; })[0] || { status: L.qaStatus };
  qaPorHtml(caixa, qaHtmlComentarios(L, t));
  var anx = L.el.querySelector('.qa-anx-item');
  if (anx) qaPorHtml(anx, qaHtmlAnexos(L.qaAnexos, 'Anexos do ticket', qaGuardaDe(L)));
  qaCarregarMiniaturas(L);
}

/* O HTML sem etiquetas que correm (a segunda tranca da casa, quando existe).
   Recebe: h — o HTML.
   Devolve: o HTML. */
function qaSemEtiquetas(h) {
  return typeof semEtiquetasQueCorrem === 'function' ? semEtiquetasQueCorrem(h) : h;
}

/* O botão «Comentar» ocupado (a enviar) ou livre; com uma resposta já
   guardada a que faltam anexos (L.qaPendente), «Enviar os anexos».
   Recebe: ocupado — true durante o envio.
   Devolve: nada. */
function qaBotaoComentar(ocupado) {
  var b = document.getElementById('qa_com_btn'), L = qaCamadaTicket;
  if (!b) return;
  b.disabled = !!ocupado;
  if (ocupado) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
  var pendente = !!(L && L.qaPendente && qaEscolhidosDe('com').some(function (a) { return a.estado !== 'subiu'; }));
  b.textContent = ocupado ? 'A enviar…' : pendente ? 'Enviar os anexos' : 'Comentar';
}

/* «Comentar» no ticket aberto (POST /api/qa/:id/comentarios {texto,
   anexos?}). O comentário é obrigatório, a não ser que leve anexos (o
   servidor escreve então «Anexei 2 ficheiros.»: rotas/qa.js:textoDoComentario;
   o erro junto ao campo, componentes.js:falhaCampo), e até 4000 caracteres;
   com uma imagem ainda a preparar, espera-se por ela. Otimista, como o
   mover (qaColunaNoEcra): o comentário aparece logo na lista, «a enviar…»,
   com os nomes dos ficheiros, o campo esvazia-se e o ticket passa a A
   fazer (fora da fila) na lista, no número da pílula e no selo; com a
   resposta, sobem os anexos, um a um, com o id do comentário
   (qaSubirEscolhidos), e a conversa pede-se outra vez. Falhando o
   comentário, tudo volta a como estava — o ticket à coluna de antes, o
   texto ao campo — e o erro diz porquê, junto ao campo. Falhando só algum
   anexo, o comentário fica, os que falharam ficam escolhidos com o erro, e
   o botão passa a «Enviar os anexos», que os tenta outra vez no mesmo
   comentário (qaEnviarPendentes). Um pedido de cada vez por ticket (qaOcupado).
   Devolve: Promise com true se o servidor guardou o comentário (e os anexos). */
function qaComentar() {
  var L = qaCamadaTicket;
  if (!L || !L.qaId) return Promise.resolve(false);
  var id = L.qaId, campo = document.getElementById('qa_com');
  if (qaOcupado[id]) return Promise.resolve(false);
  var escolhidos = qaEscolhidosDe('com');
  if (L.qaPendente && escolhidos.some(function (a) { return a.estado !== 'subiu'; })) return qaEnviarPendentes(L);
  var texto = String(campo ? campo.value : '').replace(/\r\n?/g, '\n').trim();
  if (qaAPreparar(escolhidos)) { qaErroAnexos('com', 'Espera que as imagens fiquem prontas.'); return Promise.resolve(false); }
  var vao = escolhidos.filter(function (a) { return a.estado !== 'subiu'; });
  if (!texto && !vao.length) { falhaCampo('qa_com', 'Escreve o comentário ou anexa um ficheiro.'); return Promise.resolve(false); }
  if (texto.length > 4000) { falhaCampo('qa_com', 'O comentário passa dos 4000 caracteres. Encurta-o.'); return Promise.resolve(false); }
  qaOcupado[id] = 1;
  var eu = window.CW && CW.user ? CW.user : {};
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === id; })[0];
  var para = qaColunaDepoisDoComentario(t || { status: L.qaStatus });
  /* um pai virtual não sai do sítio (é o contentor dos filhos, e as setas não passam por ele): a
     janela fica, e o aviso diz que os filhos voltaram; a lista vem do servidor (qaCarregar) */
  var paiDevolve = !!(t && qaEPaiVirtual(t) && para !== t.status);
  var fica = paiDevolve || (t ? t.status : L.qaStatus) === para;
  var palavra = (t && !qaTemTicket(t) ? 'O cartão' : 'O ticket') + (t && t.cartao ? ' ' + t.cartao : '');
  var n = vao.length;
  L.qaProvisorio = {
    id: 'a-enviar', autor: { id: eu.id || '', nome: eu.name || eu.email || 'Eu' }, created_at: Date.now(), meu: true, aEnviar: true,
    texto: texto || (n === 1 ? 'Anexei um ficheiro.' : 'Anexei ' + n + ' ficheiros.'), aAnexar: vao.map(function (a) { return a.nome; }),
  };
  if (campo) campo.value = '';
  qaErroAnexos('com', '');
  qaBotaoComentar(true);
  qaPintarComentarios(L);
  var repor = fica ? function () {} : qaColunaNoEcra(id, para);
  var corpo = n ? { texto: texto, anexos: n } : { texto: texto };
  return api('POST', '/api/qa/' + encodeURIComponent(id) + '/comentarios', corpo).then(function (r) {
    L.qaProvisorio = null;
    if (r && r.comentario && Array.isArray(L.qaComs)) L.qaComs = L.qaComs.concat([r.comentario]);
    if (Array.isArray(L.qaComs)) qaPintarComentarios(L);
    var frase = paiDevolve ? 'Comentário enviado. Os subtickets por testar voltaram a ' + qaNomeDaColuna(QA_COL_NOVO) + ', e ' + (t.cartao || 'o pai') + ' com eles.'
      : fica ? 'Comentário enviado.' : 'Comentário enviado. ' + palavra + ' passou a ' + qaNomeDaColuna(para) + '.';
    qaCarregar();
    if (!n || !r || !r.comentario || !r.comentario.id) {
      delete qaOcupado[id];
      qaBotaoComentar(false);
      if (!Array.isArray(L.qaComs)) qaCarregarComentarios(L);
      // devolvido a A fazer, sai do sítio: a janela passa ao seguinte (KAN-168)
      if (fica) toast(frase); else qaSeguirDepois(id, frase);
      return true;
    }
    toast(frase);
    L.qaPendente = r.comentario.id;
    return qaAnexarAoComentario(L, vao).then(function (subiram) {
      // com os anexos todos em cima, sai do sítio como sem eles; falhando algum, fica para os tentar outra vez
      if (subiram && !fica) qaSeguirDepois(id, '');
      return subiram;
    });
  }, function (e) {
    delete qaOcupado[id];
    L.qaProvisorio = null;
    repor();
    qaBotaoComentar(false);
    qaPintarComentarios(L);
    var c = document.getElementById('qa_com');
    if (c && texto && !String(c.value || '').trim()) c.value = texto;
    falhaCampo('qa_com', (e && e.message) || 'Não deu para enviar o comentário.');
    if (e && e.status === 404) qaCarregar();
    return false;
  });
}

/* Sobe os anexos de uma resposta já guardada (L.qaPendente: o id do
   comentário), um a um, e pede a conversa outra vez para os mostrar no
   comentário. Sobem só os que foram com ela (lista): um ficheiro escolhido
   entretanto fica na caixa, para a resposta seguinte. Os que subiram saem
   da caixa; falhando algum, ficam os que falharam, com o erro, e o botão
   diz «Enviar os anexos». Com a janela já fechada (ou outra aberta), não
   mexe no ecrã.
   Recebe: L — a camada do ticket (com qaOcupado[L.qaId] já posto); lista — os escolhidos que vão.
   Devolve: Promise com true se subiram todos. */
function qaAnexarAoComentario(L, lista) {
  var id = L.qaId;
  return qaSubirEscolhidos(id, lista, L.qaPendente, 'com').then(function (falha) {
    delete qaOcupado[id];
    var subiram = lista.filter(function (a) { return a.estado === 'subiu'; });
    qaLargarEscolhidos(subiram);
    L.qaEscolhidos = (L.qaEscolhidos || []).filter(function (a) { return subiram.indexOf(a) < 0; });
    if (!falha) L.qaPendente = null;
    if (qaCamadaTicket !== L) return !falha;
    qaPintarEscolhidos('com');
    if (falha) qaErroAnexos('com', 'O comentário ficou, mas ' + falha + ' Toca em «Enviar os anexos» para tentar outra vez.');
    qaBotaoComentar(false);
    qaCarregarComentarios(L);
    qaCarregar();
    return !falha;
  });
}

/* «Enviar os anexos»: os que faltaram de uma resposta já guardada, outra
   vez, no mesmo comentário (qaAnexarAoComentario).
   Recebe: L — a camada do ticket.
   Devolve: Promise com true se subiram todos. */
function qaEnviarPendentes(L) {
  var id = L.qaId;
  if (qaOcupado[id]) return Promise.resolve(false);
  if (qaAPreparar(L.qaEscolhidos)) { qaErroAnexos('com', 'Espera que as imagens fiquem prontas.'); return Promise.resolve(false); }
  qaOcupado[id] = 1;
  qaErroAnexos('com', '');
  qaBotaoComentar(true);
  return qaAnexarAoComentario(L, (L.qaEscolhidos || []).filter(function (a) { return a.estado !== 'subiu'; }));
}

/* Para onde vai um item quando se comenta nele, como o servidor faz (pedido
   do Martinho, 2026-11-15, KAN-140: para A fazer, não para Auto Tests): um
   ticket de QA vai a A fazer de qualquer coluna, menos se já está na fila
   (A fazer ou Auto Tests), onde fica (lib/kanban.js:colunaDoComentarioQa);
   um cartão sem ticket só sai de Human Tests, para A fazer — recusar é
   comentar o que está mal — e noutra coluna fica
   (lib/kanban.js:colunaDepoisDoComentario). Um pai virtual devolve os
   filhos (a decisão do Martinho, 2026-11-28: lib/kanban.js:passosDoComentarioNoPai):
   com algum subticket à espera em Human Tests, eles voltam a A fazer e o
   pai segue-os; sem nenhum, fica onde está (qaPaiDevolveOsFilhos).
   Recebe: t — o item ({status, ticket}).
   Devolve: o id da coluna depois do comentário. */
function qaColunaDepoisDoComentario(t) {
  if (qaEPaiVirtual(t)) return qaPaiDevolveOsFilhos(t) ? QA_COL_NOVO : t.status;
  if (qaTemTicket(t)) return t.status === QA_COL_NOVO || t.status === QA_COL_EM_CURSO ? t.status : QA_COL_NOVO;
  return t.status === QA_COL_RESOLVIDO ? QA_COL_NOVO : t.status;
}

/* A cor do selo de uma coluna: Auto Tests no roxo do QA ('loan'), Human
   Tests e as de fim no verde ('in'), as outras no selo neutro ('grey'). A
   cor é a da frente e a do fundo: no escurecimento forçado do Samsung
   Internet, a da frente fica.
   Recebe: id — o id da coluna.
   Devolve: a classe do selo. */
function qaCorDaColuna(id) {
  if (id === QA_COL_EM_CURSO) return 'loan';
  if (qaColunaResolvida(id)) return 'in';
  return 'grey';
}

/* O selo do estado de um ticket: o nome da coluna do kanban onde está, na
   cor dela (qaCorDaColuna). Uma coluna que não se conhece diz o próprio id.
   Recebe: status — o do ticket (o id da coluna).
   Devolve: o HTML (texto). */
function qaSeloEstado(status) {
  return '<span class="badge ' + qaCorDaColuna(status) + '">' + esc(qaNomeDaColuna(status)) + '</span>';
}

/* O rodapé da janela de um item: «Remover» num ticket de QA (com Anular,
   por isso sem pergunta; leva o cartão com ele) — num cartão sem ticket não
   há, porque remover um cartão é do master, no kanban — e, a seguir:
   - em Human Tests, só as três decisões de quem testa (qaHtmlDecisoes), em
     vez do «Mover» (pedido do Martinho, 2026-11-11: «em vez do mover, não
     adicionalmente») — o ticket está à espera de um sim ou de um não; num
     pai com subtickets ainda em Human Tests (KAN-162), nenhuma: decide-se em
     cada subticket e o pai segue-os («Mover» e «Fechar», como nas outras);
   - em Para depois, vindo de Human Tests, «Mover» e «Voltar a Human Tests»
     (qaVoltarATestes, KAN-171);
   - nas outras colunas, «Mover» (as outras colunas do kanban, num menu de
     ações: qaHtmlMover) e, a acabar, «Enviar para produção» em Adiado (vai
     a Staging: qaEnviarProducao), «Reabrir» numa outra coluna de fim (volta
     a A fazer) ou «Fechar».
   O cartão de um pedido de uma pessoa só se lê: só «Fechar». Um pai
   virtual (qaEPaiVirtual: o contentor dos subtickets) também: decide-se em
   cada subticket, e o servidor recusa movê-lo (rotas/qa.js:recusaDoPaiVirtual).
   Recebe: t — o ticket.
   Devolve: o HTML (texto). */
function qaRodapeTicket(t) {
  var id = jsq(t.id);
  var fechar = '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>';
  if (qaEPedido(t) || qaEPaiVirtual(t)) return fechar;
  var remover = !qaTemTicket(t) ? '' : '<button type="button" class="btn qa-remover" data-toca="dados" data-risco="destroi" data-click="qaRemover(\'' + id + '\')">' + ic('trash', 16) + '<span class="qa-remover-txt"> Remover</span></button>';
  // um pai com subtickets por decidir decide-se em cada um (KAN-162): o cartão segue-os
  var decideNosFilhos = qaSubticketsDe(t).some(function (s) { return s.status === QA_COL_RESOLVIDO; });
  if (t.status === QA_COL_RESOLVIDO && !decideNosFilhos) return remover + qaHtmlDecisoes(t);
  if (t.status === QA_COL_RESOLVIDO) return remover + qaHtmlMover(t) + fechar;
  if (qaParaDepoisDeTestes(t) && qaColuna(QA_COL_RESOLVIDO)) {
    return remover + qaHtmlMover(t) + '<button type="button" class="btn primary" data-toca="dados" data-click="qaVoltarATestes(\'' + id + '\')">Voltar a ' + esc(qaNomeDaColuna(QA_COL_RESOLVIDO)) + '</button>';
  }
  var fim = t.status === QA_COL_ADIADO
    ? '<button type="button" class="btn primary" data-toca="dados" data-click="qaEnviarProducao(\'' + id + '\')">Enviar para produção</button>'
    : qaColunaResolvida(t.status)
      ? '<button type="button" class="btn primary" data-toca="dados" data-click="qaReabrir(\'' + id + '\')">Reabrir</button>'
      : fechar;
  return remover + qaHtmlMover(t) + fim;
}

/* As decisões sobre um ticket em Human Tests, juntas no rodapé a seguir ao
   «Remover» (.qa-decisoes: na mesma linha quando cabem, numa linha só delas
   quando não, e partidas em duas quando nem assim): «Recusar» (volta a A
   fazer, pelo reabrir, que guarda a resolução como anterior: qaRecusar),
   «Para depois» (o «agora não consigo testar isto», KAN-171: qaParaDepois;
   só com a coluna no quadro), «Adiar a produção» (para Adiado, resolvido
   mas a ficar no dev: qaAdiarProducao), «Aceitar e pedir mais» (o mesmo
   aceite, e a seguir o formulário de um cartão novo ligado a este:
   qaPedirMais, KAN-493) e «Enviar para produção» (para Staging, vai no
   próximo promove: qaEnviarProducao), o primário, no fim (KAN-157).
   Recebe: t — o ticket.
   Devolve: o HTML (texto). */
function qaHtmlDecisoes(t) {
  var id = jsq(t.id);
  return '<div class="qa-decisoes">' +
    '<button type="button" class="btn" data-toca="dados" data-click="qaRecusar(\'' + id + '\')">Recusar</button>' +
    (qaColuna(QA_COL_PARA_DEPOIS) ? '<button type="button" class="btn" data-toca="dados" data-click="qaParaDepois(\'' + id + '\')">' + esc(qaNomeDaColuna(QA_COL_PARA_DEPOIS)) + '</button>' : '') +
    '<button type="button" class="btn" data-toca="dados" data-click="qaAdiarProducao(\'' + id + '\')">Adiar a produção</button>' +
    '<button type="button" class="btn" data-toca="dados" data-click="qaPedirMais(\'' + id + '\')">Aceitar e pedir mais</button>' +
    '<button type="button" class="btn primary" data-toca="dados" data-click="qaEnviarProducao(\'' + id + '\')">Enviar para produção</button>' +
    '</div>';
}

/* «Mover»: o botão e o menu de ações da casa (.menupop, aberto pelo
   menuOpen; o data-menu="acoes" diz ao percurso que é um menu com nome
   próprio, como o da pílula) com as outras colunas do kanban, pela ordem do
   quadro, menos Produção (quem leva para lá é o promove, e a pílula não a
   mostra). Cada uma passa o ticket para lá (qaMover). Sem outra coluna para
   onde ir, nada.
   Recebe: t — o ticket.
   Devolve: o HTML (texto, '' sem outras colunas). */
function qaHtmlMover(t) {
  var outras = qaColunas().filter(function (c) { return c.id !== t.status && c.id !== QA_COL_PRODUCAO; });
  if (!outras.length) return '';
  var id = jsq(t.id);
  return '<span class="menuwrap qa-mover" data-menu="acoes">' +
      '<button type="button" class="btn" data-toca="camada" data-click="menuOpen(event,\'qaMover\')" aria-expanded="false">' + ic('swap', 16) + ' Mover</button>' +
      '<div class="menupop" id="menu_qaMover">' + outras.map(function (c) {
        return '<button type="button" data-toca="dados" data-click="closePops();qaMover(\'' + id + '\',\'' + jsq(c.id) + '\')">' + ic('swap', 17) + ' ' + esc(c.nome) + '</button>';
      }).join('') + '</div>' +
    '</span>';
}

/* O que a janela de um item mostra e o próprio item não diz no status nem
   no updated_at: os nomes das colunas do kanban (o master renomeia-as no
   quadro, KAN-178: a janela aberta mostra o nome novo na leitura seguinte da
   lista) e a coluna de cada subticket e de cada subtarefa (o filho de um
   épico muda de coluna sem mexer no épico, KAN-182), e a faixa da versão
   nova (qaHtmlVersao). Muda isto, repinta-se.
   Recebe: t — o item.
   Devolve: o texto que o resume. */
function qaAssinatura(t) {
  var filhos = function (l) { return (Array.isArray(l) ? l : []).map(function (s) { return s && s.cartao + ':' + s.status; }).join(','); };
  return qaColunas().map(function (c) { return c.id + '=' + c.nome; }).join('|') + '#' + filhos(t && t.subtickets) + '#' + filhos(t && t.subtarefas) +
    '#' + (t && t.progresso ? t.progresso.feitas + '/' + t.progresso.total : '') + '#' + qaVersaoNova;
}

/* Repinta a janela de um ticket com o que mudou (reaberto, comentado, ou
   resolvido noutro sítio), sem voltar a pedir a captura que já cá está: o
   de cima, os comentários e o rodapé trocam-se, e o campo de comentar fica
   onde está — quem estava a escrever não perde o texto nem a composição do
   teclado (docs/armadilhas.md, «Um campo que sai do documento perde a
   composição do teclado»). Uma janela sem essas peças repinta-se inteira.
   Recebe: L — a camada; t — o ticket de agora.
   Devolve: nada. */
function qaRepintarTicket(L, t) {
  if (!L || !L.el) return;
  L.qaStatus = t.status; L.qaAtualizado = t.updated_at; L.qaAssinatura = qaAssinatura(t);
  var q = typeof L.el.querySelector === 'function' ? function (s) { return L.el.querySelector(s); } : function () { return null; };
  var topo = q('.qa-ver-topo'), lista = q('.qa-coms-lista'), pe = q('.foot');
  if (topo && lista && pe) {
    // a captura já carregada passa para a caixa nova sem se descodificar outra vez (qaPorHtml, KAN-245)
    qaPorHtml(topo, qaHtmlTopo(t, qaGuardaDe(L)));
    qaPorHtml(lista, qaHtmlComentarios(L, t));
    pe.innerHTML = qaSemEtiquetas(qaRodapeTicket(t));
    qaCarregarMiniaturas(L);
  } else {
    fillModal(L.el, qaTituloDaJanela(t), qaHtmlTicket(t, qaGuardaDe(L)), qaRodapeTicket(t));
    qaPintarComentarios(L);
    // o fillModal esvazia o sítio do menu do cabeçalho, que é o das setas
    qaPintarNav(L);
  }
  if (L.qaUrl) qaMostrarImagem(L, L.qaUrl);
  else if (t.imagem) qaCarregarImagem(L, t.id);
}

/* Vai buscar a captura de um ticket com a sessão (GET /api/qa/:id/imagem,
   pela guarda: qaBuscarCaptura) e mostra-a; falhando, diz que não deu, com
   «Tentar de novo».
   Recebe: L — a camada do ticket; id — o id do ticket.
   Devolve: Promise que acaba quando a imagem chega (ou falha). */
function qaCarregarImagem(L, id) {
  return qaBuscarCaptura(qaGuardaDe(L), id)
    .then(function (url) {
      if (!url || typeof modalStack === 'undefined' || modalStack.indexOf(L) < 0 || L.qaId !== id) return false;
      L.qaUrl = url;
      qaMostrarImagem(L, L.qaUrl);
      return true;
    })
    .catch(function () {
      if (L.qaId !== id) return false;
      var caixa = L.el && typeof L.el.querySelector === 'function' ? L.el.querySelector('.qa-ver-img') : null;
      if (!caixa) return false;
      caixa.classList.remove('a-carregar'); caixa.classList.add('falhou'); caixa.removeAttribute('aria-busy');
      caixa.innerHTML = '<span class="small">Não deu para carregar a captura.</span>' +
        '<button type="button" class="btn sm" data-toca="vista" data-click="qaImagemDeNovo()">Tentar de novo</button>';
      return false;
    });
}

/* Põe a captura já carregada na caixa da janela do ticket (se ela ainda
   não a tem), e a guarda fica a saber as medidas dela quando carregar, para
   a próxima caixa reservar o lugar (qaHtmlImgCaptura).
   Recebe: L — a camada; url — o object URL.
   Devolve: nada. */
function qaMostrarImagem(L, url) {
  var caixa = L.el && typeof L.el.querySelector === 'function' ? L.el.querySelector('.qa-ver-img') : null;
  if (!caixa) return;
  var ja = typeof caixa.querySelector === 'function' ? caixa.querySelector('img') : null;
  if (ja && ja.getAttribute('src') === url) return;
  var e = L.qaGuarda && L.qaId ? L.qaGuarda.itens[L.qaId] : null;
  caixa.classList.remove('a-carregar'); caixa.classList.remove('falhou'); caixa.removeAttribute('aria-busy');
  caixa.innerHTML = qaHtmlImgCaptura(url, e && e.captura === url ? e : null);
  var img = typeof caixa.querySelector === 'function' ? caixa.querySelector('img') : null;
  if (img && e && !e.capturaW && typeof img.addEventListener === 'function') {
    img.addEventListener('load', function () { e.capturaW = img.naturalWidth || 0; e.capturaH = img.naturalHeight || 0; }, { once: true });
  }
}

/* «Tentar de novo» na captura do ticket aberto.
   Devolve: nada. */
function qaImagemDeNovo() {
  var L = qaCamadaTicket;
  if (!L) return;
  var caixa = L.el.querySelector('.qa-ver-img');
  if (caixa) { caixa.classList.remove('falhou'); caixa.classList.add('a-carregar'); caixa.innerHTML = ''; }
  qaCarregarImagem(L, L.qaId);
}

/* Remove um ticket (DELETE: remoção branda) e oferece o Anular no aviso,
   seis segundos — o Anular repõe-no (qaRepor). Por isso não pergunta antes.
   Fecha a janela do ticket, se for ele que está aberto, e a lista atualiza-se.
   Recebe: id — o id do ticket.
   Devolve: Promise com true se ficou removido. */
function qaRemover(id) {
  if (qaOcupado[id]) return Promise.resolve(false);
  qaOcupado[id] = 1;
  return api('DELETE', '/api/qa/' + encodeURIComponent(id)).then(function () {
    delete qaOcupado[id];
    var T = qaCamadaTicket;
    if (T && T.qaId === id && typeof modalTop === 'function' && modalTop() === T) closeModal();
    if (qaLista.tickets) {
      qaLista.tickets = qaLista.tickets.filter(function (x) { return x.id !== id; });
      qaAbertos = qaContarAbertos(qaLista.tickets);
      qaPintarNumero();
      qaPintarLista();
    }
    toast('Ticket removido.', { rotulo: 'Anular', ms: 6000, fn: function () { qaRepor(id); } });
    qaCarregar();
    return true;
  }, function (e) {
    delete qaOcupado[id];
    toast((e && e.message) || 'Não deu para remover o ticket.');
    if (e && e.status === 404) qaCarregar();
    return false;
  });
}

/* O Anular de um remover: o ticket volta (POST /api/qa/:id/repor).
   Recebe: id — o id do ticket.
   Devolve: Promise com true se voltou. */
function qaRepor(id) {
  return api('POST', '/api/qa/' + encodeURIComponent(id) + '/repor').then(function () {
    toast('Ticket reposto.');
    qaCarregar();
    return true;
  }, function (e) {
    toast((e && e.message) || 'Não deu para repor o ticket.');
    return false;
  });
}

/* Reabre um ticket resolvido (POST /api/qa/:id/reabrir): volta a A fazer,
   e a resolução fica, a dizer «Resolução anterior». Otimista, como o mover
   (qaPassarDeColuna).
   Recebe: id — o id do ticket.
   Devolve: Promise com true se ficou reaberto. */
function qaReabrir(id) {
  var p = qaPalavra(id);
  return qaPassarDeColuna(id, QA_COL_NOVO, '/reabrir', undefined, qaItemDoAviso(id) + ' reaberto.', 'Não deu para reabrir o ' + p.toLowerCase() + '.');
}

/* «Enviar para produção» um ticket em Human Tests ou em Adiado: passa a
   Staging, e vai no próximo promove (POST /api/qa/:id/mover). Otimista
   (qaPassarDeColuna).
   Recebe: id — o id do ticket.
   Devolve: Promise com true se ficou em Staging. */
function qaEnviarProducao(id) {
  var p = qaPalavra(id);
  return qaPassarDeColuna(id, QA_COL_STAGING, '/mover', { coluna: QA_COL_STAGING },
    qaItemDoAviso(id) + ' em ' + qaNomeDaColuna(QA_COL_STAGING) + ': vai no próximo promove.', 'Não deu para enviar o ' + p.toLowerCase() + ' para produção.');
}

// O «Aceitar e pedir mais» a meio: {id, chave, liga, camada, aEnviar} (qaFormMais), ou null.
var qaMais = null;

/* «Aceitar e pedir mais» um ticket em Human Tests (KAN-493): está bem, mas
   deu uma ideia. Aceita-o como o «Enviar para produção» e, com o aceite
   confirmado, abre o formulário de um cartão novo ligado a ele (qaFormMais).
   São dois pedidos de propósito: o aceite fica mesmo que se feche o
   formulário sem escrever. Um aceite que falha não abre nada.
   Recebe: id — o id do ticket.
   Devolve: Promise com true se ficou em Staging. */
function qaPedirMais(id) {
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === id; })[0];
  var chave = t && typeof t.cartao === 'string' ? t.cartao : '';
  var liga = t && qaESubticket(t) ? t.pai.cartao : chave;
  return qaEnviarProducao(id).then(function (ok) {
    if (ok) qaFormMais({ id: id, chave: chave, liga: liga, camada: null, aEnviar: false });
    return ok;
  });
}

/* Abre o formulário do cartão novo de um «Aceitar e pedir mais».
   Recebe: m — {id (o do item aceite), chave (a do cartão dele, '' sem a
   saber), liga (a do cartão a que o novo se liga: o pai, num subticket)}.
   Devolve: nada — abre a janela. */
function qaFormMais(m) {
  var L = openModal('Pedir mais', qaHtmlMais(m),
    '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>' +
    '<button type="button" class="btn primary" id="qa_mais_ok" data-toca="dados" data-click="qaEnviarMais()">Adicionar cartão</button>');
  if (!L) return;
  m.camada = L;
  qaMais = m;
  qaMarcarJanela(L);
  L.aoFechar = function () { if (qaMais === m) qaMais = null; };
}

/* O corpo do formulário do cartão novo: a frase que diz que o aceite já
   está feito e onde o novo nasce, o título e a descrição.
   Recebe: m — o do qaFormMais.
   Devolve: o HTML (texto). */
function qaHtmlMais(m) {
  var nota = (m.chave ? 'O ' + esc(m.chave) + ' já está aceite.' : 'Já está aceite.') + ' O cartão novo nasce em ' + esc(qaNomeDaColuna(QA_COL_NOVO)) + ', ligado ' +
    (m.liga && m.liga !== m.chave ? 'ao ' + esc(m.liga) : 'a ele') + ', com as mesmas etiquetas.';
  return '<div class="form qa-form">' +
    '<p class="hint">' + nota + '</p>' +
    '<div class="qa-campo"><label>Título <span class="req">*</span>' +
      '<input type="text" id="qa_mais_titulo" maxlength="200" autocomplete="off" placeholder="Ex: Guardar também o filtro do imóvel"></label></div>' +
    '<div class="qa-campo"><label>Descrição' +
      '<textarea id="qa_mais_desc" class="u-minh-130px" maxlength="4000" placeholder="Opcional"></textarea></label></div>' +
    '<div id="qa_mais_e" class="small u-c-v-danger" role="alert"></div>' +
    '</div>';
}

/* Cria o cartão novo (POST /api/qa/:id/pedir-mais): o título é obrigatório
   (componentes.js:falhaCampo). Com tudo certo fecha o formulário e o aviso
   diz a chave; falhando, a janela fica com o que se escreveu e a frase.
   Devolve: Promise com true se o cartão nasceu. */
function qaEnviarMais() {
  var m = qaMais;
  if (!m || m.aEnviar) return Promise.resolve(false);
  var erro = document.getElementById('qa_mais_e'), botao = document.getElementById('qa_mais_ok');
  if (erro) erro.textContent = '';
  var titulo = String(val('qa_mais_titulo') || '').trim();
  if (!titulo) { falhaCampo('qa_mais_titulo', 'Escreve o título.'); return Promise.resolve(false); }
  var ocupado = function (sim) {
    m.aEnviar = sim;
    if (!botao) return;
    botao.disabled = sim;
    botao.textContent = sim ? 'A adicionar…' : 'Adicionar cartão';
  };
  ocupado(true);
  return api('POST', '/api/qa/' + encodeURIComponent(m.id) + '/pedir-mais', { titulo: titulo, descricao: String(val('qa_mais_desc') || '').trim() }).then(function (r) {
    ocupado(false);
    if (modalStack.indexOf(m.camada) > -1 && modalTop() === m.camada) closeModal();
    toast('Cartão ' + r.cartao + ' adicionado, ligado ao ' + r.ligado + '.');
    qaCarregar();
    return true;
  }, function (e) {
    ocupado(false);
    var msg = (e && e.message) || 'Não foi possível adicionar o cartão.';
    if (erro) erro.textContent = msg; else toast(msg);
    return false;
  });
}

/* «Adiar a produção» de um ticket em Human Tests: passa a Adiado —
   resolvido, fica no dev até alguém o enviar para produção (POST
   /api/qa/:id/mover). Otimista (qaPassarDeColuna).
   Recebe: id — o id do ticket.
   Devolve: Promise com true se ficou em Adiado. */
function qaAdiarProducao(id) {
  var p = qaPalavra(id);
  return qaPassarDeColuna(id, QA_COL_ADIADO, '/mover', { coluna: QA_COL_ADIADO },
    qaItemDoAviso(id) + ' em ' + qaNomeDaColuna(QA_COL_ADIADO) + ': fica no dev.', 'Não deu para adiar a produção do ' + p.toLowerCase() + '.');
}

/* «Para depois» um ticket em Human Tests (KAN-171: «Devo poder mover um
   ticket de Human tests para Depois»): o «agora não consigo testar isto».
   Passa a Para depois (POST /api/qa/:id/para-depois, que só aceita a partir
   de Human Tests e só leva para lá), sai da frente, e a janela passa ao
   seguinte (qaSeguirDepois). Num subticket, o pai fica em Human Tests. O
   Claude não pega no que está em Para depois. Otimista (qaPassarDeColuna).
   Recebe: id — o id do item.
   Devolve: Promise com true se ficou em Para depois. */
function qaParaDepois(id) {
  var p = qaPalavra(id);
  return qaPassarDeColuna(id, QA_COL_PARA_DEPOIS, '/para-depois', undefined,
    qaItemDoAviso(id) + ' em ' + qaNomeDaColuna(QA_COL_PARA_DEPOIS) + ': volta a ' + qaNomeDaColuna(QA_COL_RESOLVIDO) + ' quando o puderes testar.',
    'Não deu para passar o ' + p.toLowerCase() + ' a ' + qaNomeDaColuna(QA_COL_PARA_DEPOIS) + '.');
}

/* «Voltar a Human Tests» um ticket que foi para Para depois a partir de lá
   (KAN-171; POST /api/qa/:id/voltar, que confere de onde veio). Otimista
   (qaPassarDeColuna).
   Recebe: id — o id do item.
   Devolve: Promise com true se voltou. */
function qaVoltarATestes(id) {
  var p = qaPalavra(id);
  return qaPassarDeColuna(id, QA_COL_RESOLVIDO, '/voltar', undefined,
    qaItemDoAviso(id) + ' de volta a ' + qaNomeDaColuna(QA_COL_RESOLVIDO) + '.', 'Não deu para voltar o ' + p.toLowerCase() + ' a ' + qaNomeDaColuna(QA_COL_RESOLVIDO) + '.');
}

/* «Recusar» um ticket em Human Tests: volta a A fazer pelo reabrir (POST
   /api/qa/:id/reabrir), e a resolução fica como «Resolução anterior», para
   quem pegar nele de novo ver o que se tentou. Otimista (qaPassarDeColuna).
   Recebe: id — o id do ticket.
   Devolve: Promise com true se ficou recusado. */
function qaRecusar(id) {
  var p = qaPalavra(id);
  return qaPassarDeColuna(id, QA_COL_NOVO, '/reabrir', undefined, qaItemDoAviso(id) + ' recusado.', 'Não deu para recusar o ' + p.toLowerCase() + '.');
}

/* «Mover» uma coluna do kanban (POST /api/qa/:id/mover {coluna}): o
   ticket e o cartão dele passam para lá. Otimista (qaPassarDeColuna).
   Recebe: id — o id do ticket; coluna — o id da coluna para onde vai.
   Devolve: Promise com true se ficou movido. */
function qaMover(id, coluna) {
  if (typeof coluna !== 'string' || !QA_ID_COLUNA.test(coluna)) return Promise.resolve(false);
  var p = qaPalavra(id);
  return qaPassarDeColuna(id, coluna, '/mover', { coluna: coluna },
    qaItemDoAviso(id) + ' movido para ' + qaNomeDaColuna(coluna) + '.', 'Não deu para mover o ' + p.toLowerCase() + '.');
}

/* Passa um ticket para outra coluna, à maneira otimista: a lista, o número
   da pílula e o ticket aberto mudam logo (o resolved_at como o servidor o
   põe: posto ao chegar a uma coluna resolvida, null nas outras), o pedido
   segue, e no fim pede-se a lista outra vez. Aceite, a janela do ticket
   passa ao que ficou no lugar dele (qaSeguirDepois, KAN-168). Falhando, o
   ticket volta a como estava e o aviso diz porquê (num 404, o ticket já não
   existe: pede-se a lista). Um pedido de cada vez por ticket (qaOcupado).
   Recebe: id — o id do ticket; coluna — o id da coluna; fim — o fim do
   caminho ('/reabrir', '/mover', '/para-depois' ou '/voltar'); corpo — o corpo do POST (ou
   undefined); frase — o aviso de quando correu bem; falha — o aviso de
   quando falhou sem frase do servidor.
   Devolve: Promise com true se o servidor aceitou. */
function qaPassarDeColuna(id, coluna, fim, corpo, frase, falha) {
  if (qaOcupado[id]) return Promise.resolve(false);
  qaOcupado[id] = 1;
  var repor = qaColunaNoEcra(id, coluna);
  var caminho = '/api/qa/' + encodeURIComponent(id) + fim;
  var pedido = corpo === undefined ? api('POST', caminho) : api('POST', caminho, corpo);
  return pedido.then(function () {
    delete qaOcupado[id];
    qaSeguirDepois(id, frase);
    qaCarregar();
    return true;
  }, function (e) {
    delete qaOcupado[id];
    repor();
    toast((e && e.message) || falha);
    if (e && e.status === 404) qaCarregar();
    return false;
  });
}

/* Passa já, no ecrã, um ticket para outra coluna — a lista, o número da
   pílula e o ticket aberto —, com o resolved_at como o servidor o põe
   (posto ao chegar a uma coluna resolvida, null nas outras) e, em Para
   depois, de onde veio (veioDe), antes de o servidor responder
   (qaPassarDeColuna, qaComentar).
   Recebe: id — o id do ticket; coluna — o id da coluna.
   Devolve: a função que o põe como estava (nada faz sem o ticket na lista). */
function qaColunaNoEcra(id, coluna) {
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === id; })[0];
  var repintar = function () {
    if (!qaLista.tickets) return;
    qaAbertos = qaContarAbertos(qaLista.tickets);
    qaPintarNumero();
    qaPintarLista();
  };
  if (!t) return function () {};
  var antes = { status: t.status, resolved_at: t.resolved_at, updated_at: t.updated_at, veioDe: t.veioDe };
  // em Para depois, o servidor diz de onde veio (veioDe): aqui já se sabe
  if (coluna === QA_COL_PARA_DEPOIS) t.veioDe = antes.status; else delete t.veioDe;
  t.status = coluna;
  t.resolved_at = qaColunaResolvida(coluna) ? (t.resolved_at || Date.now()) : null;
  t.updated_at = Date.now();
  repintar();
  return function () {
    t.status = antes.status; t.resolved_at = antes.resolved_at; t.updated_at = antes.updated_at;
    if (antes.veioDe === undefined) delete t.veioDe; else t.veioDe = antes.veioDe;
    repintar();
  };
}

/* ---------------------------------------------------------- os embrulhos */

/* A pílula segue o render, pela reatribuição da casa (cloud/nucleo.js,
   cloud/apresentacao.js): é ele que chega quando o ambiente se sabe
   (cloud/guia.js), quando se entra e quando se sai. O render do vizinho que o
   carrossel dos separadores pinta às escondidas (vistas.js:pintarVistaAParte)
   não conta. */
var qaRenderDeAntes = render;
render = function () {
  var r = qaRenderDeAntes.apply(this, arguments);
  if (!(typeof _pintarAParte !== 'undefined' && _pintarAParte)) {
    try { qaSincronizar(); } catch (e) {}
  }
  return r;
};

/* Uma janela que abre ou fecha muda os limites da pílula (qaLimites: acima do
   rodapé da janela da frente). Reencaixa-se depois de quem a abriu a marcar
   como do QA (qaMarcarJanela) e outra vez quando a saída acaba.
   Devolve: nada. */
function qaJanelaMudou() {
  if (!qaPil) return;
  setTimeout(function () { try { qaReencaixar(); } catch (e) {} }, 0);
  setTimeout(function () { try { qaReencaixar(); } catch (e) {} }, msDoToken('--medio', 200) + 120);
}
var qaOpenModalDeAntes = openModal;
openModal = function () {
  var L = qaOpenModalDeAntes.apply(this, arguments);
  qaJanelaMudou();
  return L;
};
var qaCloseModalDeAntes = closeModal;
closeModal = function () {
  var r = qaCloseModalDeAntes.apply(this, arguments);
  qaJanelaMudou();
  return r;
};
var qaCloseAllModalsDeAntes = closeAllModals;
closeAllModals = function () {
  var r = qaCloseAllModalsDeAntes.apply(this, arguments);
  qaJanelaMudou();
  return r;
};

// o clique que vem a seguir a um arrasto da pílula (ou a um deslize entre tickets) engole-se na captura, antes da ação do botão
document.addEventListener('click', qaEngoleClique, true);
// ← e → passam de ticket na janela de um ticket (KAN-168)
document.addEventListener('keydown', qaTeclaNaJanela);
// rodar o telemóvel ou mudar a janela de tamanho reencaixa a pílula
window.addEventListener('resize', qaAoMudarTamanho);
window.addEventListener('orientationchange', qaAoMudarTamanho);
// voltar à app atualiza o número por concluir (sem sondar em ciclo)
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible' && qaPil) qaCarregar();
});
