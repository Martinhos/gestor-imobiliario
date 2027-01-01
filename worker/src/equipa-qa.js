/* A pílula do QA no back office do dev (/equipa).
   ----------------------------------------------
   A app tem a pílula do Lab (web/cloud/qa.js; chamou-se «QA» e «Tickets»,
   e desde o KAN-167 é o «Lab», com os modelos de dados do web/cloud/modelos.js
   no menu) e o Martinho quis a mesma no back
   office, com as mesmas funções, a reaproveitar o próprio qa.js (a decisão
   dele, 2026-10-28). O back office é outra página, com outra sessão, outro
   CSS e o seu guião (equipa-guiao.js), que tem um esc e um ic globais com
   outras assinaturas. Por isso o qa.js não entra solto: o worker serve um
   /equipa/qa.js que embrulha, numa função só, a camada daqui (CAMADA_QA:
   o que o qa.js usa da app — as janelas, o aviso, o menu, a API, o
   despacho das ações data-click), o web/app/icones.js, o web/app/formato.js,
   o web/cloud/qa.js, o web/app/modelos-cenarios.js (só os nomes e as
   descrições dos cenários) e o web/cloud/modelos.js, lidos dos assets tal e qual. Os nomes ficam todos
   dentro da função e não chocam com os do guião; para o window só vai o CW,
   que o qa.js lê de lá.

   As ações que o qa.js escreve no HTML (data-click="qaEnviar()", …) não
   correm pelo eventos.js da app: a camada lê-as com uma gramática pequena
   (nome(argumentos);…) e só chama as funções da tabela QA_ACOES, que a
   montagem escreve no fim com as funções do qa.js (qa…), as do modelos.js
   (mdl…) e as da camada.

   O /equipa/qa.css junta o que falta ao back office: os tokens que ele não
   tem, os componentes que a camada desenha (CSS_QA_EQUIPA) e os blocos do QA
   e dos modelos de dados do web/estilos.css, cortados pelos seus marcadores.

   Só existe no dev (env.ENV_NAME) e só para quem tem sessão de equipa; as
   rotas que a pílula chama são as /api/equipa/qa (rotas/qa.js:rotasQaDaEquipa).

   As páginas públicas (a montra e o guia, que o worker escreve) também a
   levam no dev, para quem lá chega com a sessão de uma conta (a decisão do
   Martinho, 2026-11-08). A mesma montagem, noutra variante: o
   /paginas/qa.js leva a CAMADA_DAS_PAGINAS (o mesmo núcleo, com o
   QA_PAGINAS no lugar do QA_EQUIPA e as rotas da app, /api/qa, com o
   cookie da sessão da conta) e o FIM_DAS_PAGINAS (o contexto diz a página);
   o /paginas/qa.css leva, além do do back office, os tokens e os
   componentes da app presos às classes do QA (CSS_QA_PAGINAS), para não
   mexer nos da página. O HTML que as páginas recebem é o pilulaDasPaginas.

   As camadas são String.raw, como o guião: nem crases nem cifrão com
   chaveta cá dentro (testes/qa-equipa.test.js guarda-o). */

const JS = 'text/javascript; charset=utf-8';
const CSS = 'text/css; charset=utf-8';

// os ficheiros da app que entram no /equipa/qa.js, pela ordem
// (o modelos-cenarios.js só declara: dá os nomes e as descrições dos cenários à janela dos modelos)
export const FICHEIROS_DO_QA = ['/app/icones.js', '/app/formato.js', '/cloud/qa.js', '/app/modelos-cenarios.js', '/cloud/modelos.js'];
// os marcadores do bloco do QA no web/estilos.css
export const MARCA_CSS_INICIO = '/* === tickets de QA:';
export const MARCA_CSS_FIM = '/* === fim: tickets de QA === */';
// os marcadores do bloco dos modelos de dados (a janela do Lab, cloud/modelos.js)
export const MARCA_CSS_MODELOS_INICIO = '/* === modelos de dados:';
export const MARCA_CSS_MODELOS_FIM = '/* === fim: modelos de dados === */';
// as funções da camada que as ações do qa.js chamam (as do qa.js juntam-se na montagem)
export const ACOES_DA_CAMADA = ['closePops', 'closeModal', 'menuOpen', 'abrirSeletorFicheiros', 'toggleFold'];

/* O começo da camada, igual nos dois sítios: os dados que a página traz. */
const DADOS_DA_CAMADA = String.raw`
/* os dados da página: o <script type="application/json" id="dados-qa"> que o
   equipa-vista.js:htmlDoQa (back office) ou o pilulaDasPaginas (montra e guia) escrevem */
var QA_DADOS = (function () {
  try { return JSON.parse(document.getElementById('dados-qa').textContent); } catch (e) { return null; }
})();
`;

/* O que só o back office tem: o QA_EQUIPA, por onde o qa.js sabe que está
   lá (qa.js:qaLugar), e as rotas da equipa. */
const CABECA_DA_EQUIPA = String.raw`
var QA_EQUIPA = QA_DADOS;

/* O caminho do QA no back office: o qa.js pede /api/qa…, aqui é /api/equipa/qa….
   Recebe: p — o caminho que o qa.js pediu.
   Devolve: o caminho a pedir. */
function qaCaminho(p) {
  return String(p).replace(/^\/api\/qa(?=\/|$)/, '/api/equipa/qa');
}

/* As opções do fetch no back office: as do qa.js, com o cabeçalho do
   cliente do back office, sem o qual o servidor recusa as escritas
   (equipa.js:escritaSemCliente). Os cabeçalhos do qa.js são sempre um
   objeto simples (o api daqui e os uploads do qa.js).
   Recebe: o — as opções que o qa.js passou (ou nada).
   Devolve: as opções a usar (um objeto novo). */
function qaOpcoes(o) {
  var r = Object.assign({}, o || {});
  r.headers = Object.assign({}, r.headers || {}, { 'X-Rendorium-Equipa': '1' });
  return r;
}
`;

/* O que só as páginas públicas têm: o QA_PAGINAS (qa.js:qaLugar) e as
   rotas da app, as mesmas /api/qa, com a sessão da conta no cookie. */
const CABECA_DAS_PAGINAS = String.raw`
var QA_PAGINAS = QA_DADOS;

/* O caminho do QA nas páginas públicas: o mesmo que o qa.js pediu (as
   rotas da app, rotas/qa.js:rotasQa, que leem a sessão do cookie).
   Recebe: p — o caminho que o qa.js pediu.
   Devolve: o caminho a pedir. */
function qaCaminho(p) {
  return String(p);
}

/* As opções do fetch nas páginas públicas: as do qa.js, tal e qual (a API
   da app tem as suas regras, e o cabeçalho do back office não é dela).
   Recebe: o — as opções que o qa.js passou (ou nada).
   Devolve: as mesmas opções. */
function qaOpcoes(o) {
  return o;
}
`;

/* O que o qa.js usa da app, igual no back office e nas páginas. Corre
   depois da cabeça de cada sítio e antes do icones.js, do formato.js e do
   qa.js, dentro da mesma função. */
const NUCLEO_DA_CAMADA = String.raw`
// o CW que o qa.js lê do window: o ambiente, quem está (o mesmo id que o autor dos tickets) e o rasto
window.CW = window.CW || {};
CW.ambiente = QA_DADOS && QA_DADOS.ambiente ? String(QA_DADOS.ambiente) : 'producao';
CW.user = QA_DADOS && QA_DADOS.id ? { id: String(QA_DADOS.id), name: String(QA_DADOS.nome || '') } : null;
CW._rasto = Array.isArray(CW._rasto) ? CW._rasto : [];
// quantos passos o rasto guarda (o qa.js leva os últimos dez)
var QA_RASTO_GUARDA = 30;
// quanto tempo o aviso fica, por omissão (ms)
var QA_AVISO_MS = 2800;

/* Um passo no rasto que vai com os tickets.
   Recebe: s — o passo, em texto.
   Devolve: nada. */
function rastoPoe(s) {
  CW._rasto.push(String(s));
  if (CW._rasto.length > QA_RASTO_GUARDA) CW._rasto.splice(0, CW._rasto.length - QA_RASTO_GUARDA);
}

/* O fetch que o qa.js vê, cá dentro: o do browser, com o caminho e as opções
   do sítio (qaCaminho e qaOpcoes, da cabeça). Os pedidos da página ficam no
   rasto pelo ouvinte de baixo.
   Recebe: url — o endereço; o — as opções do fetch.
   Devolve: a promessa da Response. */
var fetch = function (url, o) {
  return window.fetch(typeof url === 'string' ? qaCaminho(url) : url, qaOpcoes(o));
};

// os pedidos da página também entram no rasto (método, caminho e estado)
(function () {
  var doBrowser = window.fetch;
  if (typeof doBrowser !== 'function' || doBrowser.qaRasto) return;
  var comRasto = function (url, o) {
    var metodo = String((o && o.method) || 'GET').toUpperCase(), caminho = '';
    try { caminho = new URL(typeof url === 'string' ? url : url.url, location.href).pathname; } catch (e) { caminho = String(url); }
    return doBrowser.apply(this, arguments).then(function (r) {
      rastoPoe(metodo + ' ' + caminho + ' → ' + r.status);
      return r;
    }, function (e) {
      rastoPoe(metodo + ' ' + caminho + ' → sem rede');
      throw e;
    });
  };
  comRasto.qaRasto = true;
  window.fetch = comRasto;
})();

/* O api() da app para as rotas do QA: JSON de ida e volta, e o erro com a
   frase do servidor e o estado.
   Recebe: method — o método; path — o caminho (/api/qa…); data (opcional) — o corpo.
   Devolve: promessa do JSON; rejeita com um Error com .status. */
function api(method, path, data) {
  var o = { method: method, headers: {}, credentials: 'same-origin' };
  if (data !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(data); }
  return fetch(path, o).then(function (r) {
    return r.text().then(function (t) {
      var j = {};
      try { j = t ? JSON.parse(t) : {}; } catch (e) { j = {}; }
      if (!r.ok) { var e = new Error((j && j.error) || ('Erro ' + r.status + '.')); e.status = r.status; throw e; }
      return j;
    });
  });
}

/* A sessão vai no cookie (a da equipa no back office, a da conta nas
   páginas públicas), que um pedido à mesma origem leva sozinho: não há
   cabeçalhos a juntar (o Bearer e o X-Rendorium-Token são da app).
   Devolve: um objeto vazio. */
function cabecalhosDaSessao() { return {}; }

/* Quem pediu menos movimento (o continuidade.js:semMovimento da app, que
   o qa.js chama ao encaixar a pílula e ao tirar a etiqueta).
   Devolve: true ou false. */
function semMovimento() {
  try { return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
}

/* O render da app: aqui não pinta nada, mas o qa.js embrulha-o para pôr a
   pílula, e a montagem chama-o uma vez no fim.
   Devolve: nada. */
function render() {}

/* O que a app tira do HTML antes de o pôr no ecrã (a CSP já não corre
   nada escrito lá dentro; isto é a segunda tranca, como na app).
   Recebe: h — o HTML.
   Devolve: o HTML sem etiquetas de script, de estilo nem de iframe. */
function semEtiquetasQueCorrem(h) {
  return String(h == null ? '' : h).replace(/<\/?(script|style|iframe|object|embed)\b[^>]*>/gi, '');
}

/* Um token de tempo do CSS em ms (--medio: .2s → 200).
   Recebe: nome — o token; porOmissao — os ms se não houver.
   Devolve: os ms. */
function msDoToken(nome, porOmissao) {
  var v = '';
  try { v = getComputedStyle(document.documentElement).getPropertyValue(nome).trim(); } catch (e) {}
  if (/ms$/.test(v)) return parseFloat(v) || porOmissao;
  if (/s$/.test(v)) return (parseFloat(v) || 0) * 1000 || porOmissao;
  return porOmissao;
}

/* O valor de um campo pelo id.
   Recebe: id — o id do campo.
   Devolve: o valor (texto), ou '' sem campo. */
function val(id) {
  var e = document.getElementById(id);
  return e ? e.value : '';
}

/* Abre o seletor de ficheiros escondido.
   Recebe: id — o id do <input type="file">.
   Devolve: nada. */
function abrirSeletorFicheiros(id) {
  var e = document.getElementById(id);
  if (e) e.click();
}

/* ------------------------------------------------------------- o aviso */

/* O aviso de baixo, como o da app: a frase e, com op.rotulo e op.fn, um
   botão (o Anular), que some ao fim de op.ms.
   Recebe: m — a frase; op (opcional) — {rotulo, fn, ms}.
   Devolve: nada. */
function toast(m, op) {
  var t = document.getElementById('qaAviso');
  if (!t) {
    t = document.createElement('div');
    t.id = 'qaAviso';
    t.className = 'qa-aviso';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    document.body.appendChild(t);
  }
  t.textContent = '';
  var txt = document.createElement('span');
  txt.textContent = String(m == null ? '' : m);
  t.appendChild(txt);
  if (op && op.rotulo && typeof op.fn === 'function') {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'qa-aviso-btn';
    b.textContent = op.rotulo;
    b.addEventListener('click', function () { clearTimeout(t.qaFim); t.classList.remove('on'); op.fn(); });
    t.appendChild(b);
  }
  t.classList.add('on');
  clearTimeout(t.qaFim);
  t.qaFim = setTimeout(function () { t.classList.remove('on'); }, (op && op.ms) || QA_AVISO_MS);
}

/* O erro de um campo, junto dele (e no aviso), como o da app; larga-se à
   primeira tecla.
   Recebe: id — o id do campo; msg — a frase.
   Devolve: nada. */
function falhaCampo(id, msg) {
  toast(msg);
  var e = document.getElementById(id);
  if (!e) return;
  var idErro = id + '-erro', antes = document.getElementById(idErro);
  if (antes) antes.remove();
  var p = document.createElement('p');
  p.className = 'erro-campo';
  p.id = idErro;
  p.textContent = msg;
  e.insertAdjacentElement('afterend', p);
  e.classList.add('err');
  e.setAttribute('aria-invalid', 'true');
  e.setAttribute('aria-describedby', idErro);
  try { e.focus({ preventScroll: false }); } catch (x) {}
  e.addEventListener('input', function () {
    e.classList.remove('err'); e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); p.remove();
  }, { once: true });
}

/* -------------------------------------------------------------- o menu */

// os menus do QA: o da pílula e os das janelas (o «Mover para…» de um ticket)
var QA_MENUS_ABERTOS = '.qa-pilula .menupop.on, .qa-camada .menupop.on';

/* Fecha os menus abertos do QA (o da pílula e os das janelas).
   Devolve: nada. */
function closePops() {
  [].slice.call(document.querySelectorAll(QA_MENUS_ABERTOS)).forEach(function (p) {
    p.classList.remove('on');
    var b = p.parentNode && p.parentNode.querySelector('[aria-expanded]');
    if (b) b.setAttribute('aria-expanded', 'false');
  });
}

// a margem que um menu deixa nas pontas do espaço onde cabe (px), como na app
var QA_MENU_FOLGA = 10;

/* Para que lado abre um menu e a que altura encolhe, como o
   componentes.js:posicaoPop da app (a camada não carrega o componentes.js):
   para cima só quando lá cabe melhor; encolhe, nunca cresce, nunca abaixo
   de 60px.
   Recebe: botao — {top, bottom} do botão (px do ecrã); limite — {top,
   bottom} do espaço que se vê; quer — a altura do menu (px, sem transform).
   Devolve: {lado: 'cima' ou 'baixo', maxHeight: px ou null}. */
function qaPosicaoMenu(botao, limite, quer) {
  var abaixo = limite.bottom - botao.bottom - QA_MENU_FOLGA, acima = botao.top - limite.top - QA_MENU_FOLGA;
  var paraCima = quer > abaixo && acima > abaixo, espaco = paraCima ? acima : abaixo;
  return { lado: paraCima ? 'cima' : 'baixo', maxHeight: quer > espaco ? Math.max(60, Math.floor(espaco)) : null };
}

/* Onde fica, na horizontal, um menu que o CSS encostou à direita do botão,
   como o componentes.js:encostoPop da app (KAN-177: no back office, o menu
   do «Mover», à esquerda do rodapé, abria com a borda esquerda fora do
   ecrã): onde está, se cabe; senão encostado ao outro lado do botão; senão
   dentro do limite, o mais perto possível; mais largo do que o limite,
   começa na ponta da esquerda.
   Recebe: botao — {left, right} do botão (px do ecrã); limite — {left,
   right}; largura — a do menu (px, sem transform); esq — a esquerda que o
   CSS lhe deu (px do ecrã).
   Devolve: a esquerda nova (px do ecrã), ou null quando já cabe. */
function qaEncostoMenu(botao, limite, largura, esq) {
  var min = limite.left + QA_MENU_FOLGA, max = limite.right - QA_MENU_FOLGA - largura;
  var cabe = function (x) { return x >= min - 0.5 && x <= max + 0.5; };
  if (cabe(esq)) return null;
  var lados = [botao.right - largura, botao.left];
  for (var i = 0; i < lados.length; i++) if (cabe(lados[i])) return lados[i];
  return max < min ? min : Math.min(Math.max(esq, min), max);
}

/* Põe um menu aberto dentro do que se vê, como o componentes.js:ajustarPop
   da app: mede o espaço que os antepassados que cortam (a folha da janela,
   o corpo) e o ecrã deixam, vira-o para cima ou encolhe-o quando não cabe
   em altura (no rodapé de uma janela já abre para cima pelo CSS: aí só
   encolhe), e encosta-o ao lado do botão onde cabe (qaEncostoMenu). O que
   este ajuste escreveu desfaz-se na abertura seguinte (data-encosto).
   Recebe: p — o .menupop aberto; b — o botão que o abriu (ou null).
   Devolve: nada (escreve top, bottom, maxHeight, left, right e width no estilo do menu). */
function qaAjustarMenu(p, b) {
  p.style.top = ''; p.style.bottom = ''; p.style.maxHeight = '';
  if (p.hasAttribute('data-encosto')) {
    p.style.left = ''; p.style.right = ''; p.style.width = ''; p.style.transformOrigin = '';
    p.removeAttribute('data-encosto');
  }
  if (!b) return;
  var limite = { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
  for (var a = p.parentElement; a && a !== document.body; a = a.parentElement) {
    var cs = getComputedStyle(a);
    if (/hidden|auto|scroll|clip/.test(cs.overflow + cs.overflowX + cs.overflowY)) {
      var ra = a.getBoundingClientRect();
      limite = { top: Math.max(limite.top, ra.top), bottom: Math.min(limite.bottom, ra.bottom),
        left: Math.max(limite.left, ra.left), right: Math.min(limite.right, ra.right) };
    }
  }
  var r = b.getBoundingClientRect(), alto = p.offsetHeight || 0, lado = 'baixo';
  // offsetTop negativo: o CSS já o abriu para cima (o rodapé de uma janela)
  if (p.offsetTop < 0) {
    lado = 'cima';
    var acima = r.top - limite.top - QA_MENU_FOLGA;
    if (alto > acima) p.style.maxHeight = Math.max(60, Math.floor(acima)) + 'px';
  } else {
    var d = qaPosicaoMenu(r, limite, alto);
    lado = d.lado;
    if (d.lado === 'cima') { p.style.top = 'auto'; p.style.bottom = 'calc(100% + 6px)'; }
    if (d.maxHeight) p.style.maxHeight = d.maxHeight + 'px';
  }
  var op = p.offsetParent;
  if (!op) return;
  var ro = op.getBoundingClientRect(), base = ro.left + op.clientLeft - op.scrollLeft;
  var w = p.offsetWidth, x = qaEncostoMenu(r, limite, w, base + p.offsetLeft);
  if (x == null) return;
  p.setAttribute('data-encosto', '');
  // a largura fica presa (sem o right, o max-content podia encolher), e a entrada nasce do botão
  p.style.width = w + 'px'; p.style.right = 'auto'; p.style.left = Math.round(x - base) + 'px';
  p.style.transformOrigin = Math.round(Math.min(Math.max(r.left + r.width / 2 - x, 0), w)) + 'px ' + (lado === 'cima' ? 'bottom' : 'top');
}

/* Abre (ou fecha) o menu de um botão, como o menuOpen da app: para baixo,
   ou para cima quando não cabe (o bottom escrito, que o qa.js lê), e
   sempre dentro do ecrã (qaAjustarMenu).
   Recebe: e — o evento do clique; id — o fim do id do menu (menu_<id>).
   Devolve: nada. */
function menuOpen(e, id) {
  if (e && e.stopPropagation) e.stopPropagation();
  var p = document.getElementById('menu_' + id), era = !!(p && p.classList.contains('on'));
  closePops();
  if (!p || era) return;
  p.classList.add('on');
  var b = p.parentNode && p.parentNode.querySelector('[aria-expanded]');
  if (b) b.setAttribute('aria-expanded', 'true');
  qaAjustarMenu(p, b);
}

/* -------------------------------------------------------------- a dobra */

// as dobras abertas enquanto a janela está aberta
var qaDobrasAbertas = {};

/* Uma secção que abre e fecha, como o fold da app.
   Recebe: id — o id; title — o HTML do título; body — o HTML de dentro;
   o (opcional) — {open, icon}.
   Devolve: o HTML (texto). */
function fold(id, title, body, o) {
  o = o || {};
  var aberta = id in qaDobrasAbertas ? qaDobrasAbertas[id] : !!o.open;
  return '<div class="sect fold' + (aberta ? ' open' : '') + '" id="fold_' + esc(id) + '">' +
    '<button type="button" class="fold-head" aria-expanded="' + (aberta ? 'true' : 'false') + '" data-click="toggleFold(\'' + jsq(id) + '\')">' +
      '<span class="ic">' + ic(o.icon || 'info', 17) + '</span><b>' + title + '</b><span class="chev">' + ic('chevD', 16) + '</span></button>' +
    '<div class="fold-body">' + body + '</div></div>';
}

/* Abre ou fecha uma secção no nó vivo.
   Recebe: id — o id dado ao fold.
   Devolve: nada. */
function toggleFold(id) {
  var el = document.getElementById('fold_' + id);
  if (!el) return;
  var on = !el.classList.contains('open');
  el.classList.toggle('open', on);
  qaDobrasAbertas[id] = on;
  var b = el.querySelector('.fold-head');
  if (b) b.setAttribute('aria-expanded', on ? 'true' : 'false');
}

/* ----------------------------------------------------------- as janelas */

// as janelas abertas, de baixo para cima (a de cima é a última)
var modalStack = [];
// para os ids dos títulos
var qaJanelasN = 0;

// o scroll da página quando a camada a travou (null: não foi ela a travar)
var qaTravaY = null;

/* Trava o scroll da página enquanto houver uma janela aberta, como o lockPage
   da app: a classe qa-trava no <html>, o body fixo e deslocado pelo scroll que
   a página tinha. Se outra coisa já a travou (noscroll), não faz nada, para
   não ser a camada a destravar o que não travou.
   Devolve: nada. */
function qaTravar() {
  try {
    var h = document.documentElement;
    if (qaTravaY !== null || h.classList.contains('noscroll') || h.classList.contains('qa-trava')) return;
    qaTravaY = window.scrollY || 0;
    h.classList.add('qa-trava');
    document.body.style.top = (-qaTravaY) + 'px';
  } catch (e) {}
}

/* Destrava a página, se foi a camada a travá-la, e repõe o scroll exato.
   Devolve: nada. */
function qaDestravar() {
  try {
    if (qaTravaY === null) return;
    var y = qaTravaY;
    qaTravaY = null;
    document.documentElement.classList.remove('qa-trava');
    document.body.style.top = '';
    window.scrollTo(0, y);
  } catch (e) {}
}

/* A janela de cima.
   Devolve: a camada, ou null. */
function modalTop() {
  return modalStack.length ? modalStack[modalStack.length - 1] : null;
}

/* O corpo da janela de cima.
   Devolve: o elemento .body, ou null. */
function modalBodyEl() {
  var L = modalTop();
  return L && L.el ? L.el.querySelector('.body') : null;
}

/* Abre uma janela por cima do que houver, com o desenho das da app (folha
   de baixo no telemóvel): o título, o corpo, o rodapé e o X. O X diz de onde
   vem o fecho ('x': com outras por baixo, fecha todas, qaFecharTodas); o véu
   é um passo atrás. Por cima de outra, ganha a seta para trás (qaSetaDaPilha).
   Recebe: title — o título; body — o HTML do corpo; foot — o HTML do rodapé.
   Devolve: a camada {el, title, gatilho, tocado}. */
function openModal(title, body, foot) {
  closePops();
  var el = document.createElement('div'), n = ++qaJanelasN;
  el.className = 'modal qa-camada open';
  el.innerHTML = '<div class="bg" data-click="closeModal()"></div>' +
    '<div class="sheet" role="dialog" aria-modal="true" tabindex="-1" aria-labelledby="qaJanelaTit' + n + '">' +
      '<div class="head"><h2 id="qaJanelaTit' + n + '"></h2><span></span>' +
        '<button type="button" class="qa-x" aria-label="Fechar" data-click="closeModal(\'x\')">' + ic('x', 20) + '</button></div>' +
      '<div class="body"></div><div class="foot"></div></div>';
  modalStack.forEach(function (L) { if (L.el) L.el.classList.add('under'); });
  document.body.appendChild(el);
  var L = { el: el, title: title, gatilho: document.activeElement, tocado: false };
  modalStack.push(L);
  qaTravar();
  fillModal(el, title, body, foot);
  qaSetaDaPilha();
  focarModal(el);
  return L;
}

/* A seta para trás das janelas empilhadas, como na app
   (componentes.js:setaDaPilha, KAN-180; fora da app, KAN-216: «os modais
   sobrepostos não têm a navegação com a seta e o X a fechar tudo»). Com
   duas ou mais janelas, a de cima tem, à esquerda do título, a seta que
   fecha só essa (closeModal('voltar')), e o X passa a dizer que fecha todas
   (closeModal('x'), qaFecharTodas). Com uma só, não há seta e o X é o de
   sempre. A seta nasce e sai do DOM (não se esconde), e é um botão à parte
   das setas ‹ › de um ticket, que ficam à direita do título (qa.js:qaHtmlNav,
   no <span> da cabeça). Corre quando a janela de cima muda; as de baixo
   acertam-se quando voltam a ser a de cima.
   Devolve: nada — põe ou tira a seta da janela de cima, a marca .empilhada e o rótulo do X. */
function qaSetaDaPilha() {
  var L = modalTop(), el = L && L.el;
  if (!el || typeof el.querySelector !== 'function') return;
  var cab = el.querySelector('.head');
  if (!cab || typeof cab.querySelector !== 'function') return;
  var quer = modalStack.length > 1, tem = cab.querySelector('.qa-voltar');
  if (quer && !tem) {
    cab.insertAdjacentHTML('afterbegin', '<button type="button" class="qa-voltar" data-toca="camada" data-click="closeModal(\'voltar\')" aria-label="Voltar">' + ic('chev', 20) + '</button>');
  } else if (!quer && tem) {
    tem.parentNode.removeChild(tem);
  }
  var x = cab.querySelector('.qa-x');
  if (x) x.setAttribute('aria-label', quer ? 'Fechar todas as janelas' : 'Fechar');
  if (el.classList) { if (quer) el.classList.add('empilhada'); else el.classList.remove('empilhada'); }
}

/* Põe o título, o corpo e o rodapé numa janela.
   Recebe: el — a janela; title; body; foot (HTML).
   Devolve: nada. */
function fillModal(el, title, body, foot) {
  el.querySelector('.head h2').textContent = title;
  el.querySelector('.body').innerHTML = semEtiquetasQueCorrem(body);
  el.querySelector('.foot').innerHTML = semEtiquetasQueCorrem(foot || '');
}

/* Leva o foco para a janela.
   Recebe: el — a janela.
   Devolve: nada. */
function focarModal(el) {
  try { el.querySelector('.sheet').focus(); } catch (e) {}
}

/* Fecha a janela de cima: corre o aoFechar dela, devolve o foco a quem a
   abriu e a de baixo volta a ser a da frente (com a seta dela acertada). O
   X ('x') com duas ou mais janelas fecha todas (qaFecharTodas, KAN-216); a
   seta ('voltar'), o véu, o Escape e os botões do rodapé são um passo atrás.
   A camada não pergunta antes de fechar (não tem o «Sair sem guardar?» da app).
   Recebe: origem (opcional) — de onde veio o fecho ('x', 'voltar', 'escape').
   Devolve: nada. */
function closeModal(origem) {
  if (origem === 'x' && modalStack.length > 1) { qaFecharTodas(origem); return; }
  var L = modalStack.pop();
  if (!L) return;
  if (typeof L.aoFechar === 'function') { try { L.aoFechar(origem || ''); } catch (e) {} }
  qaSaida(L.el);
  var top = modalTop();
  if (top && top.el) { top.el.classList.remove('under'); qaSetaDaPilha(); }
  if (!modalStack.length) qaDestravar();
  try { if (L.gatilho && document.contains(L.gatilho)) L.gatilho.focus(); else if (top) focarModal(top.el); } catch (e) {}
}

/* A saída de uma janela que fecha (KAN-216: sem ela, a folha sumia num frame
   e o escuro do véu caía de uma vez, um piscar). Sai como na app
   (estilos.css: .modal.sai, veuSai e folhaSai/folhaDesce): o véu apaga-se e
   a folha desce (no telemóvel) ou desvanece, em --medio com a --curva-sai,
   e só no fim sai do DOM. Parte do que se vê agora (o estilo calculado a
   meio da entrada), por isso fechar uma janela que ainda está a entrar
   retoma dali, sem saltar para o fim da entrada. Com «menos movimento» (ou
   sem element.animate) sai logo. A janela que sai perde o .open e ganha o
   .sai: deixa de se tocar e as consultas a .modal.open já não a veem.
   Recebe: el — a janela (pode já não estar no DOM).
   Devolve: nada. */
function qaSaida(el) {
  if (!el || !el.parentNode) return;
  var tirar = function () { if (el.parentNode) el.parentNode.removeChild(el); };
  var bg = el.querySelector('.bg'), sh = el.querySelector('.sheet');
  if (semMovimento() || !bg || !sh || typeof sh.animate !== 'function') { tirar(); return; }
  var cs, cb, ce;
  try { cs = getComputedStyle(sh); cb = getComputedStyle(bg); ce = getComputedStyle(el); } catch (e) { tirar(); return; }
  var deFolha = { opacity: cs.opacity, transform: cs.transform === 'none' ? 'none' : cs.transform };
  var deVeu = { opacity: cb.opacity };
  var folhaDeBaixo = false;
  try { folhaDeBaixo = matchMedia('(max-width:520px)').matches; } catch (e) {}
  var paraFolha = folhaDeBaixo ? { opacity: deFolha.opacity, transform: 'translateY(100%)' }
    : { opacity: 0, transform: 'translate(-50%,-50%) translateY(10px) scale(.98)' };
  var ms = 200, v = String(ce.getPropertyValue('--medio') || '').trim(), curva = String(ce.getPropertyValue('--curva-sai') || '').trim() || 'ease-out';
  if (/ms$/.test(v)) ms = parseFloat(v) || ms; else if (/s$/.test(v)) ms = (parseFloat(v) * 1000) || ms;
  el.classList.remove('open');
  el.classList.add('sai');
  el.setAttribute('aria-hidden', 'true');
  var o = { duration: ms, easing: curva, fill: 'forwards' };
  try {
    bg.animate([deVeu, { opacity: 0 }], o);
    var a = sh.animate([deFolha, paraFolha], o);
    a.onfinish = tirar;
    a.oncancel = tirar;
  } catch (e) { tirar(); return; }
  // se o browser não acabar a animação (separador escondido), tira na mesma
  setTimeout(tirar, ms + 1000);
}

/* O X de uma pilha de janelas: fecha todas de uma vez, de cima para baixo,
   cada uma com o seu aoFechar (como a app, componentes.js:fecharTodas). Se
   um aoFechar abrir outra janela pelo caminho, fica essa à frente. O foco
   volta a quem abriu a primeira.
   Recebe: origem — de onde veio o fecho ('x'), passado a cada aoFechar.
   Devolve: nada. */
function qaFecharTodas(origem) {
  closePops();
  var todas = modalStack.slice(), base = todas[0];
  for (var i = todas.length - 1; i >= 0; i--) {
    var M = todas[i], k = modalStack.indexOf(M);
    if (k < 0) continue;
    modalStack.splice(k, 1);
    if (typeof M.aoFechar === 'function') { try { M.aoFechar(origem || ''); } catch (e) {} }
    qaSaida(M.el);
  }
  var top = modalTop();
  if (top && top.el) { top.el.classList.remove('under'); qaSetaDaPilha(); focarModal(top.el); return; }
  qaDestravar();
  try { if (base && base.gatilho && document.contains(base.gatilho)) base.gatilho.focus(); } catch (e) {}
}

/* Fecha todas as janelas.
   Devolve: nada. */
function closeAllModals() {
  while (modalStack.length) closeModal();
}

/* ------------------------------------------------------------ as ações */

/* Os argumentos de uma ação: textos entre plicas ou aspas (com os escapes
   \\ \' \" \n \t), números, this, event, true, false e null.
   Recebe: s — o que está entre os parênteses; este — o elemento; ev — o evento.
   Devolve: a lista dos valores; lança um Error com um argumento que não conhece. */
function qaArgumentos(s, este, ev) {
  var r = [], re = /\s*('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?|this|event|true|false|null)\s*(?:,|$)/y, m;
  s = String(s || '');
  if (!s.trim()) return r;
  re.lastIndex = 0;
  while (re.lastIndex < s.length && (m = re.exec(s))) {
    var a = m[1], c = a.charAt(0);
    if (c === '\'' || c === '"') {
      r.push(a.slice(1, -1).replace(/\\(.)/g, function (x, k) { return k === 'n' ? '\n' : k === 't' ? '\t' : k; }));
    } else if (a === 'this') r.push(este);
    else if (a === 'event') r.push(ev);
    else if (a === 'true' || a === 'false') r.push(a === 'true');
    else if (a === 'null') r.push(null);
    else r.push(Number(a));
  }
  if (re.lastIndex < s.length) throw new Error('QA: argumentos que não conheço: ' + s);
  return r;
}

/* Corre uma ação do qa.js (nome(args);nome(args)…), só com as funções da
   tabela QA_ACOES: nada de eval, e nada que não seja do QA.
   Recebe: texto — a ação; este — o elemento que a tem; ev — o evento.
   Devolve: nada; lança um Error com uma ação que não conhece. */
function qaCorrerAcao(texto, este, ev) {
  var re = /\s*([A-Za-z_$][\w$]*)\s*\(((?:[^()'"]|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")*)\)\s*(?:;|$)/y, m, s = String(texto || '');
  re.lastIndex = 0;
  while (re.lastIndex < s.length && (m = re.exec(s))) {
    if (!Object.prototype.hasOwnProperty.call(QA_ACOES, m[1])) throw new Error('QA: ação que não conheço: ' + m[1]);
    QA_ACOES[m[1]].apply(este, qaArgumentos(m[2], este, ev));
  }
  if (s.slice(re.lastIndex).trim()) throw new Error('QA: não sei correr «' + s + '»');
}

/* Um clique, uma tecla ou uma mudança num elemento do QA (a pílula, as
   janelas e o aviso dele): corre a ação data-<tipo> do elemento mais perto.
   As do guião (data-acao) não passam por aqui.
   Recebe: ev — o evento; tipo — 'click', 'input' ou 'change'.
   Devolve: nada. */
function qaDespachar(ev, tipo) {
  var t = ev.target;
  if (!t || typeof t.closest !== 'function') return;
  var el = t.closest('[data-' + tipo + ']');
  if (!el || !el.closest('.qa-pilula, .qa-camada')) return;
  if (tipo === 'click' && el.disabled) return;
  qaCorrerAcao(el.getAttribute('data-' + tipo), el, ev);
}

document.addEventListener('click', function (e) {
  // um clique fora dos menus fecha-os
  if (!(e.target && e.target.closest && e.target.closest('.qa-pilula .menuwrap, .qa-camada .menuwrap'))) closePops();
  qaDespachar(e, 'click');
});
document.addEventListener('input', function (e) { qaDespachar(e, 'input'); });
document.addEventListener('change', function (e) { qaDespachar(e, 'change'); });
// o Escape fecha primeiro o menu, depois a janela de cima; um dialog modal da
// página aberto por cima (a janela do kanban, dialog#dialogo, aberta do ⋯ de um
// cartão) é o de cima, e fecha-o o browser: a camada não lhe toca
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  if (qaDialogoPorCima()) return;
  if (document.querySelector(QA_MENUS_ABERTOS)) { closePops(); e.preventDefault(); return; }
  if (modalStack.length) { closeModal('escape'); e.preventDefault(); }
});

/* Há um dialog modal da página aberto (no top layer, por cima das janelas
   da camada)? No back office é a janela do kanban (dialog#dialogo), que o ⋯
   da janela de um cartão abre por cima dela.
   Devolve: true ou false. */
function qaDialogoPorCima() {
  var ds = document.querySelectorAll ? document.querySelectorAll('dialog[open]') : [];
  for (var i = 0; i < ds.length; i++) {
    try { if (ds[i].matches(':modal')) return true; } catch (x) { return true; }
  }
  return false;
}

/* ------------------------------------------------- o arrastar da folha */

/* A folha de baixo arrasta-se pela barra, como as da app
   (componentes.js:folhaPousar): abaixo dos 520px, com o dedo ou a caneta,
   pousado na barra ou no cabeçalho (fora dos botões), a folha de cima segue
   o dedo para baixo e o véu aclara; largada mais abaixo do que
   QA_FOLHA_LIMIAR (ou de um sacão), fecha-se pelo closeModal('arrasto') —
   a saída parte de onde o dedo a deixou (qaSaida) —, e senão volta ao
   sítio. Para cima não sai do lugar. O clique que o browser dá a seguir a
   um arrasto engole-se. */

// quanto se desce (px) para a folha fechar ao largar
var QA_FOLHA_LIMIAR = 120;
// a velocidade (px/ms) de um sacão para baixo que fecha
var QA_FOLHA_SACAO = 0.5;
// o arrasto em curso: {L, sheet, bg, id, y0, t0, dy, v, ativo}
var qaFolha = null;

/* O dedo pousou: se foi na barra ou no cabeçalho da janela de cima, fica-se
   à escuta do arrasto.
   Recebe: e — o pointerdown (ouvido no documento).
   Devolve: nada. */
function qaFolhaPousar(e) {
  if (qaFolha || !e || e.button > 0 || e.isPrimary === false || (e.pointerType !== 'touch' && e.pointerType !== 'pen')) return;
  try { if (!matchMedia('(max-width:520px)').matches) return; } catch (x) { return; }
  var L = modalTop(), t = e.target;
  if (!L || !L.el || !t || typeof t.closest !== 'function' || !L.el.contains(t)) return;
  var sheet = L.el.querySelector('.sheet'), cab = L.el.querySelector('.head');
  if (!sheet || qaDialogoPorCima()) return;
  if (t.closest('button, a, input, textarea, select, [data-click]')) return;
  var r = sheet.getBoundingClientRect(), naBarra = e.clientY - r.top < 22;
  if (!naBarra && !(cab && cab.contains(t))) return;
  qaFolha = { L: L, sheet: sheet, bg: L.el.querySelector('.bg'), id: e.pointerId, y0: e.clientY, t0: e.timeStamp || Date.now(), dy: 0, v: 0, ativo: false };
  document.addEventListener('pointermove', qaFolhaMove);
  document.addEventListener('pointerup', qaFolhaFim);
  document.addEventListener('pointercancel', qaFolhaFim);
}

/* O dedo andou: a folha segue-o para baixo (para cima fica), e o véu aclara
   na proporção.
   Recebe: e — o pointermove.
   Devolve: nada. */
function qaFolhaMove(e) {
  var f = qaFolha;
  if (!f || e.pointerId !== f.id) return;
  if (modalTop() !== f.L) { qaFolhaLargar(); qaFolhaVolta(f); return; }
  var dy = Math.max(0, e.clientY - f.y0), agora = e.timeStamp || Date.now();
  if (!f.ativo && dy < 6) return;
  f.v = (dy - f.dy) / Math.max(1, agora - (f.t || f.t0));
  f.t = agora; f.dy = dy; f.ativo = true;
  f.sheet.style.transition = 'none';
  f.sheet.style.transform = 'translateY(' + dy + 'px)';
  if (f.bg) f.bg.style.opacity = String(Math.max(0, 1 - dy / Math.max(1, f.sheet.offsetHeight)));
  if (e.cancelable) e.preventDefault();
}

/* O dedo saiu: fecha a folha se desceu o bastante (ou num sacão), senão
   volta ao sítio. Um pointercancel nunca fecha.
   Recebe: e — o pointerup ou o pointercancel.
   Devolve: nada. */
function qaFolhaFim(e) {
  var f = qaFolha;
  if (!f || (e && e.pointerId !== f.id)) return;
  qaFolhaLargar();
  if (!f.ativo) return;
  qaEngoleAte = Date.now() + 350;
  var fecha = e && e.type === 'pointerup' && modalTop() === f.L && (f.dy > QA_FOLHA_LIMIAR || (f.v > QA_FOLHA_SACAO && f.dy > 24));
  if (fecha) { f.sheet.style.transition = ''; closeModal('arrasto'); return; }
  qaFolhaVolta(f);
}

/* A folha volta ao sítio (e o véu ao escuro inteiro), em --medio.
   Recebe: f — o arrasto.
   Devolve: nada. */
function qaFolhaVolta(f) {
  var ms = semMovimento() ? 0 : msDoToken('--medio', 200);
  f.sheet.style.transition = ms ? 'transform ' + ms + 'ms var(--curva-entra)' : 'none';
  f.sheet.style.transform = '';
  if (f.bg) f.bg.style.opacity = '';
  setTimeout(function () { f.sheet.style.transition = ''; }, ms + 20);
}

/* Larga os ouvintes do arrasto.
   Devolve: nada. */
function qaFolhaLargar() {
  qaFolha = null;
  document.removeEventListener('pointermove', qaFolhaMove);
  document.removeEventListener('pointerup', qaFolhaFim);
  document.removeEventListener('pointercancel', qaFolhaFim);
}
document.addEventListener('pointerdown', qaFolhaPousar);

/* ----------------------------------------------------------- o teclado */

/* O teclado nas janelas da camada (KAN-220), como na app
   (componentes.js:campoAVista, janelaSegueTeclado). No Samsung Internet, no
   Chrome e na WebView da APK o teclado só encolhe a janela visível
   (visualViewport): a camada, presa ao layout, ficava com a folha e o campo
   do «Novo ticket» ou de um comentário debaixo do teclado. Quando o foco
   entra num campo de escrever da camada, espera-se o teclado assentar e, se
   ele o tapa, o corpo da janela rola de uma vez até o campo ficar ao meio
   do que se vê; com o teclado aberto, a camada fica só no que se vê
   (html.teclado-aberto, --vv-topo, --vv-alto: CSS_QA_EQUIPA). No back
   office quem faz isto é o guião (equipa-guiao.js:ligarTeclado, para a
   página inteira, a camada incluída): a camada só liga onde ele não está,
   nas páginas públicas. */

// quanto se espera pelo teclado sem nenhum resize da janela visível (ms)
var QA_TEC_ESPERA = 300;
// a folga (px) entre o campo e a borda do que se vê
var QA_TEC_FOLGA = 12;
// a diferença mínima (px) entre o layout e a janela visível para ser um teclado
var QA_TEC_MINIMO = 120;
// abaixo desta altura à vista (px), a camada fica como sempre
var QA_TEC_ALTO_MINIMO = 280;
// a espera em curso pelo teclado
var qaTecEspera = null;

/* Um campo de escrever dentro de uma janela da camada?
   Recebe: t — o elemento com o foco (aguenta null).
   Devolve: true num campo de texto ou numa caixa de texto da camada. */
function qaTecCampo(t) {
  if (!t || typeof t.closest !== 'function' || !t.closest('.qa-camada')) return false;
  if (t.isContentEditable) return true;
  if (!/^(INPUT|TEXTAREA)$/.test(t.tagName || '')) return false;
  return !/^(date|month|time|week|datetime-local|checkbox|radio|file|button|submit|reset|range|color|hidden|image)$/.test(t.type || '');
}

/* O que se vê do corpo de uma janela: o corpo cortado pela janela visível.
   Recebe: corpo — o .body da janela (ou null); vv — o visualViewport (ou null).
   Devolve: {top, bottom} em px do ecrã. */
function qaTecArea(corpo, vv) {
  var top = vv ? (vv.offsetTop || 0) : 0, bottom = vv ? top + vv.height : (window.innerHeight || 0);
  if (corpo && typeof corpo.getBoundingClientRect === 'function') {
    var r = corpo.getBoundingClientRect();
    top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom);
  }
  return { top: top, bottom: bottom };
}

/* Traz o campo com o foco para o meio do que se vê do corpo da janela, de
   uma vez, só se estiver tapado.
   Recebe: t — o campo (já com o foco).
   Devolve: true se mexeu no scroll; false se já estava à vista ou perdeu o foco. */
function qaTecAVista(t) {
  if (!t || typeof t.getBoundingClientRect !== 'function' || document.activeElement !== t) return false;
  var vv = window.visualViewport || null;
  var s = t.closest('.qa-camada'), corpo = s ? s.querySelector('.body') : null;
  if (corpo && !corpo.contains(t)) corpo = null;
  var area = qaTecArea(corpo, vv), r = t.getBoundingClientRect();
  if (r.top >= area.top + QA_TEC_FOLGA && r.bottom <= area.bottom - QA_TEC_FOLGA) return false;
  if (!corpo) { try { t.scrollIntoView({ block: 'center' }); } catch (e) {} return true; }
  corpo.scrollTop += Math.round((r.top + r.bottom) / 2 - (area.top + area.bottom) / 2);
  return true;
}

/* O que se vê com o teclado aberto, quando o browser só encolhe a janela
   visível; null sem teclado, com zoom, com pouco à vista ou sem visualViewport.
   Recebe: vv — o visualViewport (ou null); altoLayout — a altura do layout (px).
   Devolve: {topo, alto} em px do layout, ou null. */
function qaTecJanela(vv, altoLayout) {
  if (!vv || !(vv.height >= QA_TEC_ALTO_MINIMO)) return null;
  if (Math.abs((vv.scale || 1) - 1) > 0.01) return null;
  if (!(altoLayout - vv.height >= QA_TEC_MINIMO)) return null;
  return { topo: Math.max(0, Math.round(vv.offsetTop || 0)), alto: Math.round(vv.height) };
}

/* A camada segue o que se vê com o teclado aberto (o html.teclado-aberto e
   as --vv-topo/--vv-alto); corre a cada resize e scroll da janela visível.
   Devolve: o {topo, alto} aplicado, ou null se saiu. */
function qaTecSegue() {
  var h = document.documentElement;
  if (!h || !h.style || !h.classList) return null;
  var j = qaTecJanela(window.visualViewport || null, Math.max(window.innerHeight || 0, h.clientHeight || 0));
  if (j) {
    h.style.setProperty('--vv-topo', j.topo + 'px'); h.style.setProperty('--vv-alto', j.alto + 'px');
    h.classList.add('teclado-aberto');
  } else if (h.classList.contains('teclado-aberto')) {
    h.classList.remove('teclado-aberto');
    h.style.removeProperty('--vv-topo'); h.style.removeProperty('--vv-alto');
  }
  return j;
}

/* O foco entrou num campo da camada: espera o teclado assentar (o último
   resize da janela visível, ou QA_TEC_ESPERA sem nenhum) e traz o campo
   para a vista (qaTecAVista). Um foco novo esquece o anterior.
   Recebe: t — o campo.
   Devolve: nada. */
function qaTecQuandoAssentar(t) {
  if (qaTecEspera) qaTecEspera.parar();
  var vv = window.visualViewport || null, e = { tm: 0, fim: 0 };
  var ver = function () { if (qaTecEspera === e) qaTecAVista(t); };
  var mexeu = function () { clearTimeout(e.tm); e.tm = setTimeout(ver, 80); };
  e.parar = function () {
    clearTimeout(e.tm); clearTimeout(e.fim);
    if (vv && vv.removeEventListener) vv.removeEventListener('resize', mexeu);
    if (qaTecEspera === e) qaTecEspera = null;
  };
  if (vv && vv.addEventListener) vv.addEventListener('resize', mexeu);
  e.tm = setTimeout(ver, QA_TEC_ESPERA);
  e.fim = setTimeout(e.parar, QA_TEC_ESPERA + 900);
  qaTecEspera = e;
}

/* Liga o teclado às janelas da camada, só onde a página não o liga já (o
   guião do back office marca o window.__tecladoDaPagina).
   Recebe: janela — o window; doc — o document.
   Devolve: true se ligou; false onde a página já trata do teclado. */
function qaTecLigar(janela, doc) {
  if (!janela || !doc || janela.__tecladoDaPagina) return false;
  doc.addEventListener('focusin', function (e) { if (qaTecCampo(e.target)) qaTecQuandoAssentar(e.target); });
  var vv = janela.visualViewport;
  if (vv && typeof vv.addEventListener === 'function') {
    vv.addEventListener('resize', qaTecSegue);
    vv.addEventListener('scroll', qaTecSegue);
  }
  return true;
}
try { qaTecLigar(window, document); } catch (e) {}
`;

// a camada do back office: os dados, o QA_EQUIPA com as rotas da equipa, e o núcleo
export const CAMADA_QA = DADOS_DA_CAMADA + CABECA_DA_EQUIPA + NUCLEO_DA_CAMADA;
// a camada das páginas públicas: os dados, o QA_PAGINAS com as rotas da app, e o mesmo núcleo
export const CAMADA_DAS_PAGINAS = DADOS_DA_CAMADA + CABECA_DAS_PAGINAS + NUCLEO_DA_CAMADA;

/* O fim do /equipa/qa.js, depois do qa.js: o contexto passa a dizer a
   secção do back office, e a pílula aparece. */
export const FIM_DA_CAMADA = String.raw`
/* O contexto de um ticket do back office: o da app, com a secção onde se
   estava (o nome do separador ativo, sem o número de por tratar que vai ao
   lado: equipa-guiao.js, o primeiro <span> do botão) no lugar do
   separador, e o tema do sistema (o back office não tem interruptor).
   Devolve: o objeto do contexto. */
var qaContextoDaApp = qaContexto;
qaContexto = function () {
  var c = qaContextoDaApp();
  var ativo = document.querySelector('#nav [aria-current="page"] > span');
  c.ecra = c.ecra || {};
  c.ecra.pagina = 'Back office' + (ativo && ativo.textContent ? ' › ' + ativo.textContent.trim() : '');
  try { c.tema = { escolhido: 'auto', escuro: !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) }; } catch (e) {}
  return c;
};

/* ------------------------------- a janela de um cartão do kanban (KAN-541) */

/* Os detalhes de um cartão do kanban são a janela de um ticket da pílula
   (a decisão do Martinho, 2026-12-17: «deve ser igual aos tickets do
   pill»): tocar num cartão do quadro abre esta mesma janela (qaAbrirTicket),
   e não uma cópia dela. O que só o kanban faz entra nela no sítio que a
   pílula usaria, e vem do guião do kanban (equipa-kanban.js), que é quem o
   sabe fazer: o ⋯ do cartão no cabeçalho, ao lado das setas
   (kbMaisDoCartaoHtml: Editar, Mover para…, Detalhes, Ligações, Anexos,
   Histórico…), e o «Editar» dos comentários meus, ao lado do «Remover»
   (kbEditarComentarioHtml). Abra-se pelo quadro ou pela pílula, a janela é a
   mesma, com o mesmo ⋯. A ponte para o guião do kanban é o window.QA_JANELA;
   o kanban fica a saber o que a pílula muda (kbDaPilula), que cartão a
   janela que ele abriu mostra (kbCartaoNaJanela) e quando ela fecha
   (kbCartaoFechou). */

/* As setas do cabeçalho e, ao lado, o ⋯ do cartão que a janela mostra.
   Recebe: L — a camada do ticket.
   Devolve: nada. */
var qaPintarNavDaApp = qaPintarNav;
qaPintarNav = function (L) {
  qaPintarNavDaApp(L);
  var sitio = L && L.el && typeof L.el.querySelector === 'function' ? L.el.querySelector('.head > span') : null;
  if (!sitio || typeof window.kbMaisDoCartaoHtml !== 'function') return;
  var t = qaItemDaJanela(L), chave = t && typeof t.cartao === 'string' ? t.cartao : '';
  var mais = sitio.querySelector('.qa-kb-mais');
  if (mais && mais.getAttribute('data-cartao') === chave) return;
  if (mais) mais.parentNode.removeChild(mais);
  if (chave) sitio.insertAdjacentHTML('beforeend', window.kbMaisDoCartaoHtml(chave));
};

/* Os comentários com o «Editar» ao lado do «Remover» nos meus (o cartão
   lê-o o kanban ao tocar: o da janela de ticket da frente).
   Recebe: cs, g — os do qaHtmlListaComentarios.
   Devolve: o HTML (texto). */
var qaHtmlListaComentariosDaApp = qaHtmlListaComentarios;
qaHtmlListaComentarios = function (cs, g) {
  var h = qaHtmlListaComentariosDaApp(cs, g);
  if (typeof window.kbEditarComentarioHtml !== 'function') return h;
  return h.replace(/<button type="button" class="qa-com-remover"[^>]*qaRemoverComentario\('([^'\\]+)'\)[^>]*>Remover<\/button>/g, function (b, id) {
    return '<span class="kb-com-acoes">' + window.kbEditarComentarioHtml(id) + b + '</span>';
  });
};

/* Um cartão de um pedido de uma pessoa: na pílula é só o de cima, para ler
   (qaEPedido), e as rotas dela não o servem. No back office, a janela leva
   por baixo o que o kanban sabe dele (equipa-kanban.js:kbPedidoNaJanela): a
   origem, com o «Abrir o pedido», e os comentários, na lista da pílula, com
   o Editar e o Remover do kanban nos meus; e o pé com o Comentar e as
   decisões (kbRodapeDoPedidoHtml). Sem o detalhe ainda, a espera dos
   comentários; o kanban relê a janela quando ele chega.
   Recebe: t, g — os do qaHtmlTicket.
   Devolve: o HTML (texto). */
var qaHtmlTicketDaApp = qaHtmlTicket;
qaHtmlTicket = function (t, g) {
  var h = qaHtmlTicketDaApp(t, g);
  if (!qaEPedido(t) || typeof window.kbPedidoNaJanela !== 'function' || !/<\/div>$/.test(h)) return h;
  var p = window.kbPedidoNaJanela(t.cartao), coms;
  if (!p) coms = '<div class="espera qa-coms-espera"><span class="roda" aria-hidden="true"></span><span>A carregar os comentários…</span></div>';
  else if (!p.comentarios.length) coms = '<p class="hint qa-coms-vazio">Ainda não há comentários.</p>';
  else {
    coms = qaHtmlListaComentarios(p.comentarios, null)
      .replace(/ data-toca="camada" data-risco="destroi" data-click="qaRemoverComentario\('([^'\\]+)'\)"/g, ' data-acao="kbComentarioRemover" data-arg="$1"');
  }
  return h.slice(0, -6) + (p ? p.origem : '') +
    '<section class="qa-coms" aria-labelledby="qa_coms_tit"><h3 class="qa-coms-tit" id="qa_coms_tit">Comentários</h3><div class="qa-coms-do-pedido">' + coms + '</div></section></div>';
};
/* O pé da janela de um cartão de um pedido, do kanban (kbRodapeDoPedidoHtml);
   sem o detalhe, o da pílula (o Fechar).
   Recebe: t — o item.
   Devolve: o HTML (texto). */
var qaRodapeTicketDaApp = qaRodapeTicket;
qaRodapeTicket = function (t) {
  if (qaEPedido(t) && typeof window.kbRodapeDoPedidoHtml === 'function') {
    var r = window.kbRodapeDoPedidoHtml(t.cartao);
    if (r) return r;
  }
  return qaRodapeTicketDaApp(t);
};

/* O item que uma janela de ticket mostra: o da lista, ou o que veio do
   kanban (um cartão que a lista não traz).
   Recebe: L — a camada.
   Devolve: o item, ou null. */
function qaItemDaJanela(L) {
  if (!L || !L.qaId) return null;
  var t = (qaLista.tickets || []).filter(function (x) { return x.id === L.qaId; })[0];
  return t || (L.qaItemDeFora && L.qaItemDeFora.id === L.qaId ? L.qaItemDeFora : null);
}

/* Cada ticket que uma janela passa a mostrar (ao abrir e a cada troca): a
   janela guarda o cartão dele (para o reconhecer quando sair da lista), e
   a que o kanban abriu diz-lhe qual é, para ele acertar o endereço e o quadro.
   Recebe: L — a camada; t — o item.
   Devolve: nada. */
var qaPorTicketDaApp = qaPorTicket;
qaPorTicket = function (L, t) {
  qaPorTicketDaApp(L, t);
  if (L && t) L.qaCartao = t.cartao;
  if (L && L.qaDoKanban && t && typeof window.kbCartaoNaJanela === 'function') {
    try { window.kbCartaoNaJanela(t.cartao); } catch (e) {}
  }
};

/* O que a pílula escreve (comentar, decidir, mover, remover) muda o quadro do
   kanban: depois de cada escrita bem-sucedida, o kanban relê-o (kbDaPilula).
   As leituras não, para não andarem às voltas com as do kanban. */
var qaApiDaCamada = api;
api = function (method, path, data) {
  var p = qaApiDaCamada(method, path, data);
  if (String(method || 'GET').toUpperCase() !== 'GET') {
    p.then(function () { if (typeof window.kbDaPilula === 'function') { try { window.kbDaPilula(); } catch (e) {} } }, function () {});
  }
  return p;
};

/* A janela de ticket que o kanban abriu e ainda está aberta.
   Devolve: a camada, ou null. */
function qaJanelaDoKanban() {
  for (var i = modalStack.length - 1; i >= 0; i--) if (modalStack[i] && modalStack[i].qaDoKanban) return modalStack[i];
  return null;
}

/* Abre um cartão do kanban na janela de um ticket. Com a janela do kanban
   já aberta, troca o cartão nela, no sítio (qaTrocarTicket); senão abre-a,
   por cima do que houver. Um cartão que a lista não traz (Produção) abre-se
   com o item que o kanban fez do detalhe; sem ele, espera pela lista.
   Recebe: chave — 'KAN-N'; item (opcional) — o item do cartão, quando a lista não o traz.
   Devolve: true se a janela mostra o cartão; false se ainda não deu (falta a lista ou o item). */
function qaAbrirCartao(chave, item) {
  if (qaLista.tickets === null) { qaCarregar(); if (!item) return false; }
  var t = (qaLista.tickets || []).filter(function (x) { return x.cartao === chave; })[0] || (item && item.cartao === chave ? item : null);
  if (!t) return false;
  var J = qaJanelaDoKanban();
  if (J && modalTop() === J) {
    var de = qaItemDaJanela(J);
    if (de && de.cartao === chave) return true;
    J.qaItemDeFora = t === item ? item : null;
    J.qaNav = qaNavDaLista(t.id);
    qaTrocarTicket(J, t);
    return true;
  }
  closePops();
  var L = qaAbrirTicket(t.id, t === item ? item : null);
  if (!L) return false;
  L.qaDoKanban = true;
  L.qaItemDeFora = t === item ? item : null;
  qaPintarNav(L);
  var antes = L.aoFechar;
  L.aoFechar = function (origem) {
    if (typeof antes === 'function') antes(origem);
    var x = qaItemDaJanela(L) || t;
    if (typeof window.kbCartaoFechou === 'function') { try { window.kbCartaoFechou(x && x.cartao, origem); } catch (e) {} }
  };
  if (typeof window.kbCartaoNaJanela === 'function') { try { window.kbCartaoNaJanela(chave); } catch (e) {} }
  return true;
}

/* A ponte do guião do kanban para a janela (KAN-541). */
window.QA_JANELA = {
  /* Abre o cartão (qaAbrirCartao). */
  abrirCartao: qaAbrirCartao,
  /* O cartão que a janela que o kanban abriu mostra.
     Devolve: a chave, ou ''. */
  cartao: function () { var J = qaJanelaDoKanban(), t = J ? qaItemDaJanela(J) : null; return t && t.cartao ? t.cartao : ''; },
  /* O cartão da janela de ticket da frente (venha do quadro ou da pílula).
     Devolve: a chave, ou ''. */
  daFrente: function () {
    var L = qaCamadaTicket, t = L && modalStack.indexOf(L) > -1 ? qaItemDaJanela(L) : null;
    return t && t.cartao ? t.cartao : '';
  },
  /* Fecha a janela que o kanban abriu (e as que estão por cima dela).
     Devolve: nada. */
  fechar: function () {
    var J = qaJanelaDoKanban();
    while (J && modalStack.indexOf(J) > -1) closeModal('kanban');
  },
  /* Relê o que a janela mostra: a lista (o de cima, os comentários e o
     rodapé repintam-se se o item mudou) e os comentários da janela da
     frente. Um cartão que a lista não traz repinta-se com o item novo, e o
     de um pedido com o detalhe novo do kanban.
     Recebe: item (opcional) — o item do cartão, feito agora do detalhe.
     Devolve: a promessa da lista. */
  recarregar: function (item) {
    var p = qaCarregar(), L = qaCamadaTicket;
    if (L && modalStack.indexOf(L) > -1 && L.qaId) {
      if (item && L.qaItemDeFora && L.qaItemDeFora.cartao === item.cartao && L.qaId === item.id) { L.qaItemDeFora = item; qaRepintarTicket(L, item); }
      var t = qaItemDaJanela(L);
      // a de um cartão de um pedido pinta-se toda com o detalhe novo do kanban (qaHtmlTicket, aqui em cima)
      if (t && qaEPedido(t)) qaRepintarTicket(L, t);
      else if (t) qaCarregarComentarios(L, true);
    }
    // depois da lista: o cartão da janela que saiu dela (o kanban levou-o a Produção) fica com o item do kanban
    if (item && p && typeof p.then === 'function') {
      p.then(function () {
        var J = qaCamadaTicket;
        if (!J || modalStack.indexOf(J) < 0 || !J.qaId || J.qaCartao !== item.cartao) return;
        if ((qaLista.tickets || []).some(function (x) { return x.id === J.qaId; })) return;
        J.qaItemDeFora = Object.assign({}, item, { id: J.qaId });
        qaRepintarTicket(J, J.qaItemDeFora);
      });
    }
    return p;
  },
};
// o kanban pode ter pedido um cartão antes de a pílula chegar (o endereço #kanban/KAN-N ao abrir a página)
if (typeof window.kbQaPronta === 'function') { try { window.kbQaPronta(); } catch (e) {} }
render();
`;

/* O fim do /paginas/qa.js, depois do qa.js: o contexto passa a dizer a
   página pública onde se estava, a abertura dela entra no rasto, e a
   pílula aparece. */
export const FIM_DAS_PAGINAS = String.raw`
/* O contexto de um ticket de uma página pública: o da app, com a página (o
   caminho e o título) no lugar do separador, e o tema do sistema (a montra
   e o guia seguem o prefers-color-scheme; o Samsung Internet pode escurecer
   à força a que se mostra clara, e diz-se que pode, como na app).
   Devolve: o objeto do contexto. */
var qaContextoDaApp = qaContexto;
qaContexto = function () {
  var c = qaContextoDaApp(), caminho = '', titulo = '';
  try { caminho = String(location.pathname || ''); } catch (e) {}
  try { titulo = String(document.title || '').trim(); } catch (e) {}
  c.ecra = c.ecra || {};
  c.ecra.pagina = (caminho + (titulo ? ' · ' + titulo : '')).slice(0, 200);
  try {
    var escuro = !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    c.tema = { escolhido: 'auto', escuro: escuro };
    if (!escuro && /SamsungBrowser/i.test(String(navigator.userAgent || ''))) c.tema.forcado = 'possivel';
  } catch (e) {}
  return c;
};
try { rastoPoe('Abriu ' + location.pathname); } catch (e) {}
render();
`;

/* O CSS da camada no back office: os tokens que o CSS_EQUIPA não tem e os
   componentes da app que o qa.js usa, desenhados como na app (a janela, a
   folha de baixo no telemóvel, o menu, o aviso, o formulário, o
   segmentado, a dobra, os selos), tudo preso às classes do QA para não
   mexer no resto do back office. */
export const CSS_QA_EQUIPA = String.raw`/* Os tokens da app que o back office não tem. As --inset-* não: são do
   CSS_EQUIPA (o env() por omissão, e na APK as margens que o
   equipa-guiao.js:margensDaApk escreve no <html>), e ficam num sítio só:
   a área segura do back office lê-se toda da mesma fonte. Nas páginas
   públicas vêm do CSS_QA_PAGINAS, presas às caixas do QA. */
:root{--loan:#6845c2;--loan-soft:#efeafb;--lento:.34s;--curva-sai:cubic-bezier(.4,0,1,1);--veu-pilha:rgba(9,14,28,.3)}
@media(prefers-color-scheme:dark){:root{--loan:#b49bff;--loan-soft:#2a2247;--veu-pilha:rgba(2,5,12,.3)}}
@keyframes popEntra{from{opacity:0;transform:scale(.96)}}
@keyframes qaVeuEntra{from{opacity:0}}
@keyframes qaFolhaEntra{from{opacity:0;transform:translate(-50%,-50%) translateY(14px) scale(.98)}}
@keyframes qaFolhaSobe{from{transform:translateY(100%)}}
/* O menu da pílula e o das janelas («Mover para…» de um ticket): o .menupop da app */
.qa-pilula .menuwrap,.qa-camada .menuwrap{position:relative}
.qa-pilula .menupop,.qa-camada .menupop{display:none;position:absolute;right:0;top:calc(100% + 6px);z-index:30;background:var(--card);
  border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);padding:6px;min-width:200px;
  width:max-content;max-width:min(320px,calc(100vw - 32px));overflow-y:auto;overscroll-behavior:contain;box-sizing:border-box}
.qa-pilula .menupop.on,.qa-camada .menupop.on{display:block;animation:popEntra var(--medio) var(--curva);transform-origin:top right}
/* no rodapé de uma janela o menu abre para cima: para baixo, a folha (overflow:hidden) cortava-o */
.qa-camada .foot .menupop{top:auto;bottom:calc(100% + 6px)}
.qa-camada .foot .menupop.on{transform-origin:bottom right}
.qa-pilula .menupop button,.qa-camada .menupop button{width:100%;display:flex;align-items:center;gap:10px;min-height:44px;padding:8px 12px;border:0;background:transparent;
  border-radius:10px;cursor:pointer;text-align:left;font:inherit;font-size:15px;color:var(--ink)}
@media(hover:hover) and (pointer:fine){.qa-pilula .menupop button:hover,.qa-camada .menupop button:hover{background:var(--chip)}}
.qa-pilula .menupop button:focus-visible,.qa-camada .menupop button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.qa-pilula svg,.qa-camada svg{flex:0 0 auto}
/* As janelas (o .modal e a .sheet da app): ao centro no computador, folha de baixo no telemóvel */
html.qa-trava{overflow:hidden}
html.qa-trava body{position:fixed;left:0;right:0;width:100%}
.qa-camada{position:fixed;inset:0;height:100dvh;z-index:70}
.qa-camada .bg{position:absolute;inset:0;background:var(--veu);animation:qaVeuEntra var(--lento) var(--curva-entra)}
/* O véu de uma janela empilhada (KAN-216, «vê-se flickering»): a de baixo
   fica com o véu inteiro, quieto, e é o da janela de cima que acrescenta o
   resto (--veu-pilha, o que falta para dar o mesmo escuro de antes). Antes a
   de baixo passava logo a meio véu e o da de cima nascia do zero: o ecrã
   clareava de uma vez e voltava a escurecer, o piscar. Assim o escuro só sobe
   ao abrir e só desce ao fechar. */
.qa-camada.empilhada .bg{background:var(--veu-pilha)}
/* A janela que sai (qaSaida): já não conta nem se toca; a entrada dela
   pára e quem a leva é a saída (WAAPI), a partir de onde ela estava. */
.qa-camada.sai{pointer-events:none}
.qa-camada.sai .bg,.qa-camada.sai .sheet{animation:none}
.qa-camada.under .sheet{pointer-events:none}
.qa-camada .sheet{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(580px,calc(100vw - 28px));
  max-height:min(88vh,880px);max-height:min(88dvh,880px);background:var(--card);color:var(--ink);border-radius:20px;display:flex;flex-direction:column;
  overflow:hidden;box-shadow:var(--shadow);outline:0;animation:qaFolhaEntra var(--lento) var(--curva-entra)}
.qa-camada .head{padding:12px 12px 12px 20px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--line)}
.qa-camada .head h2{margin:0;flex:1;min-width:0;font-family:var(--letra-titulo);font-size:20px;line-height:1.2}
.qa-camada .head>span:empty{display:none}
.qa-x{display:inline-flex;align-items:center;justify-content:center;flex:none;width:44px;height:44px;border:0;border-radius:12px;background:transparent;color:var(--muted);cursor:pointer}
@media(hover:hover) and (pointer:fine){.qa-x:hover{background:var(--chip);color:var(--ink)}}
.qa-x:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
/* A seta para trás das janelas empilhadas (qaSetaDaPilha, KAN-216; na app,
   estilos.css:.jan-voltar): 44px como o X, na cor do X (a da frente, que o
   escuro forçado do Samsung não apaga), à esquerda do título; a cabeça
   encolhe a margem da esquerda para o ícone ficar alinhado com o corpo.
   Sem movimento próprio: chega com a janela. O premido escurece o fundo dos dois. */
.qa-voltar{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:12px;
  background:transparent;color:var(--muted);cursor:pointer}
@media(hover:hover) and (pointer:fine){.qa-voltar:hover{background:var(--chip);color:var(--ink)}}
.qa-voltar:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.qa-x:active,.qa-voltar:active{background:var(--press);color:var(--ink)}
.qa-camada.empilhada .head{padding-left:13px}
@media(pointer:coarse){.qa-camada.empilhada .head{padding-left:8px}}
.qa-camada .body{overscroll-behavior:contain;padding:18px 20px;overflow:auto}
.qa-camada .foot{padding:14px 20px calc(14px + var(--inset-bottom));border-top:1px solid var(--line);display:flex;gap:10px}
.qa-camada .foot .btn{flex:1;justify-content:center;min-height:48px}
@media(max-width:520px){
  .qa-camada .sheet{top:auto;bottom:0;left:0;transform:none;width:100%;max-height:93vh;max-height:93dvh;border-radius:20px 20px 0 0;animation:qaFolhaSobe var(--lento) var(--curva-entra)}
}
/* O teclado aberto (KAN-220; equipa-guiao.js:janelaSegueTeclado no back
   office, qaTecSegue nas páginas): quando o browser só encolhe a janela
   visível, a camada ficava com a altura do layout e a folha, encostada em
   baixo, com o campo debaixo do teclado. Com o teclado aberto a camada
   ocupa só o que se vê, e a folha assenta por cima do teclado, com a mesma
   proporção (como a app, estilos.css:html.kb-aberto .modal) */
html.teclado-aberto .qa-camada{top:var(--vv-topo,0px);bottom:auto;height:var(--vv-alto,100dvh)}
html.teclado-aberto .qa-camada .sheet{max-height:min(calc(var(--vv-alto,100dvh) * .88),880px)}
@media(max-width:520px){html.teclado-aberto .qa-camada .sheet{max-height:calc(var(--vv-alto,100dvh) * .93)}}
/* O formulário, os campos e os textos pequenos da app */
.qa-camada .form{display:grid;gap:13px}
.qa-camada .form>*{min-width:0}
.qa-camada label{font-size:14px;color:var(--ink);display:grid;gap:6px;font-weight:600}
.qa-camada .flabel{font-size:14px;color:var(--ink);font-weight:600;margin-bottom:7px}
/* o asterisco dos obrigatórios na linha do rótulo, como na app (estilos.css, folha 2.2) */
.qa-camada .req{font-weight:700;margin-left:3px}
.qa-camada label:has(>.req){grid-template-columns:minmax(0,max-content) 1fr;column-gap:4px}
.qa-camada label:has(>.req)>:not(.req){grid-column:1/-1}
.qa-camada textarea{width:100%;min-height:90px;max-height:60vh;max-height:60dvh;resize:vertical;field-sizing:content;padding:11px 14px;
  border:1px solid var(--line2);border-radius:12px;background:var(--field);color:var(--ink);font:inherit;font-size:15px;font-weight:400;line-height:1.35}
.qa-camada textarea:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.qa-camada textarea.err{border-color:var(--danger)}
/* o título do «Pedir mais» (cloud/qa.js:qaHtmlMais), com o desenho das caixas de texto */
.qa-camada .qa-form input[type=text]{width:100%;min-height:46px;padding:10px 14px;border:1px solid var(--line2);border-radius:12px;background:var(--field);color:var(--ink);font:inherit;font-size:15px;font-weight:400}
.qa-camada .qa-form input[type=text]:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
.qa-camada .qa-form input[type=text].err{border-color:var(--danger)}
.qa-camada .hint{margin:0;font-size:13px;color:var(--muted);line-height:1.5;font-weight:400}
.qa-camada .small{font-size:13px;color:var(--muted)}
.qa-camada .num{font-variant-numeric:tabular-nums}
.qa-camada .erro-campo{color:var(--danger);font-size:13px;font-weight:600;margin:0}
.qa-camada .stat{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--line);font-size:14.5px}
.qa-camada .stat:last-child{border-bottom:0}
.qa-camada .stat b{font-weight:600}
.qa-camada .empty{padding:18px;color:var(--muted);border:1px dashed var(--line2);border-radius:14px;display:flex;flex-direction:column;align-items:flex-start;gap:8px;font-size:14px}
.qa-camada .empty b{display:block;color:var(--ink);font-weight:600;font-size:15px}
.qa-camada .u-d-none{display:none}
.qa-camada .u-minh-130px{min-height:130px}
.qa-camada .u-c-v-danger{color:var(--danger)}
/* O segmentado da gravidade */
.qa-camada .segm{display:flex;gap:2px;padding:4px;border-radius:12px;background:var(--chip);border:1px solid var(--line);min-width:0}
.qa-camada .segm>button{flex:1 1 0;min-width:0;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 8px;border:0;border-radius:9px;
  background:transparent;color:var(--muted);font:inherit;font-size:14px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.qa-camada .segm>[aria-checked="true"]{background:var(--card);color:var(--ink);font-weight:600;box-shadow:0 1px 2px rgba(16,24,40,.14)}
.qa-camada .segm>button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
/* A dobra («O que vai junto», «Contexto») */
.qa-camada .fold{border:1px solid var(--line);border-radius:14px}
.qa-camada .fold-head{display:flex;align-items:center;gap:10px;width:100%;min-height:44px;padding:10px 14px;border:0;background:transparent;cursor:pointer;
  text-align:left;font:inherit;font-size:15px;color:var(--ink);border-radius:14px}
.qa-camada .fold-head .ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:var(--accent-soft);color:var(--accent-text);flex:0 0 34px}
.qa-camada .fold-head b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.qa-camada .fold-head .chev{margin-left:auto;display:flex;color:var(--muted);transition:transform var(--medio) var(--curva)}
.qa-camada .fold.open>.fold-head .chev{transform:rotate(180deg)}
.qa-camada .fold-head:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.qa-camada .fold-body{display:none;padding:2px 14px 14px;gap:13px}
.qa-camada .fold.open>.fold-body{display:grid}
/* Os selos da app (o back office tem outros nomes para as mesmas cores) */
.qa-camada .badge,.qa-pilula .badge{border-radius:6px}
.qa-camada .badge.red{background:var(--danger-soft);color:var(--danger)}
.qa-camada .badge.amber{background:var(--warn-soft);color:var(--warn)}
.qa-camada .badge.grey{background:var(--chip);color:var(--muted)}
.qa-camada .badge.in{background:var(--in-soft);color:var(--in)}
.qa-camada .badge.loan{background:var(--loan-soft);color:var(--loan)}
/* O aviso do QA (o .toast da app), com o Anular */
.qa-aviso{position:fixed;left:50%;bottom:calc(22px + var(--inset-bottom));transform:translateX(-50%) translateY(80px);z-index:90;display:flex;align-items:center;gap:12px;
  max-width:90vw;width:max-content;padding:10px 16px;border-radius:14px;background:var(--toast);color:var(--toast-ink);font-size:14.5px;font-weight:500;
  box-shadow:0 10px 30px rgba(16,24,40,.22);opacity:0;pointer-events:none;transition:opacity var(--medio) var(--curva-sai),transform var(--medio) var(--curva-sai)}
.qa-aviso.on{opacity:1;transform:translateX(-50%);pointer-events:auto;transition:opacity var(--medio) var(--curva),transform var(--medio) var(--curva)}
/* no telemóvel do back office o aviso fica acima da barra de baixo (a altura
   dela, --eq-barra do CSS_EQUIPA, já leva a área segura; 0px acima dos
   900px); nas páginas públicas não há barra nem a variável, e fica o de cima */
.qa-aviso{bottom:max(calc(22px + var(--inset-bottom)),calc(var(--eq-barra,0px) + 12px))}
.qa-aviso-btn{min-height:44px;padding:0 6px;border:0;background:transparent;color:inherit;font:inherit;font-weight:700;text-decoration:underline;cursor:pointer}
/* A barra da folha de baixo, como nas folhas da app (estilos.css: .sheet::before):
   diz que a folha sobe e desce, e arrasta-se por ela e pelo cabeçalho
   (qaFolhaPousar). O browser não rola nem faz zoom por baixo do dedo que a
   arrasta: a folha só deixa o zoom, e o cabeçalho nada. */
@media(max-width:520px){
  .qa-camada .sheet{touch-action:pinch-zoom}
  .qa-camada .sheet::before{content:"";display:block;flex:0 0 auto;width:36px;height:4px;border-radius:2px;background:var(--line2);margin:8px auto 0}
  .qa-camada .head{padding-top:10px;touch-action:none}
}
/* No back office, a janela de um cartão do kanban é a de um ticket (KAN-541):
   o ⋯ do cartão no cabeçalho, ao lado das setas, do tamanho e da cor delas
   (equipa-kanban.js:kbMaisDoCartaoHtml), e o «Editar» dos comentários meus,
   ao lado do «Remover» (o alvo de 44px vem do ::after de ambos, por isso
   ficam a 20px um do outro), na cor do realce */
.qa-camada .head>span:has(>.qa-kb-mais){display:inline-flex;align-items:center;flex:none}
.qa-kb-mais{flex:none}
.kb-com-acoes{display:inline-flex;align-items:baseline;gap:20px;flex:none}
.qa-com-remover.qa-com-editar{color:var(--accent)}
/* O aviso do back office (o .eq-toast, com o Anular do kanban) fica por cima
   das janelas da camada (70) e por baixo do aviso dela (90): o que se faz no
   ⋯ de um cartão aberto diz-se à vista */
.eq-toast{z-index:80}
@media(prefers-reduced-motion:reduce){.qa-camada .bg,.qa-camada .sheet,.qa-pilula .menupop.on,.qa-camada .menupop.on{animation:none}.qa-aviso{transition:none}}
`;

/* O que as páginas públicas (a montra e o guia) pedem a mais, depois do
   CSS do back office e do bloco do QA: os tokens da app presos às caixas
   do QA (e não ao :root, que é da página: a montra tem os seus, com os
   mesmos nomes e outro conjunto), os componentes da app que o back office
   tem e a página não (o botão, o selo, o asterisco, a roda) e o que a folha
   da página mudava nos títulos. A pílula (60), as janelas (70) e o aviso
   (90) ficam por cima do cabeçalho pegajoso da montra (20). No escurecimento
   forçado do Samsung Internet o fundo muda e a frente fica: a gravidade
   escolhida leva também um contorno da cor da frente. */
export const CSS_QA_PAGINAS = String.raw`/* Os tokens da app, só dentro do QA */
.qa-pilula,.qa-sonda,.qa-camada,.qa-aviso{
  --bg:#f2f3f6;--card:#ffffff;--field:#ffffff;--chip:#f6f7f9;--tint:#f6f7f9;--press:#e9ecf2;
  --ink:#121826;--muted:#4f586b;--line:#e2e5eb;--line2:#cdd2db;
  --accent:#2952d9;--accent-ink:#ffffff;--accent-soft:#e9eefc;--accent-text:#1d3fb0;--accent-press:#1d3fb0;
  --in:#16775a;--in-soft:#e2f3eb;--loan:#6845c2;--loan-soft:#efeafb;
  --danger:#b42318;--danger-soft:#fde8e6;--warn:#8f5600;--warn-soft:#fff1d1;
  --toast:#121826;--toast-ink:#ffffff;--shadow:0 16px 40px rgba(16,24,40,.16);--veu:rgba(9,14,28,.55);--veu-pilha:rgba(9,14,28,.3);
  --letra:'Geist',system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  --letra-titulo:'Bricolage Grotesque','Geist',system-ui,-apple-system,"Segoe UI",sans-serif;
  --rapido:.12s;--medio:.2s;--lento:.34s;--volta:.9s;
  --curva:cubic-bezier(.22,1,.36,1);--curva-entra:cubic-bezier(0,0,.2,1);--curva-sai:cubic-bezier(.4,0,1,1)}
/* As --inset-* não: vêm da raiz da página (landing.js e guia-vista.js, com o
   env() por omissão), por cima do qual a APK escreve as margens no <html>
   (MainActivity.java:INSETS_JS); defini-las aqui tapava as da APK (KAN-223) */
@media(prefers-color-scheme:dark){.qa-pilula,.qa-sonda,.qa-camada,.qa-aviso{
  --bg:#0b111e;--card:#141c2c;--field:#141c2c;--chip:#1a2335;--tint:#1a2335;--press:#253049;
  --ink:#e9edf5;--muted:#aeb7c9;--line:#253049;--line2:#33405c;
  --accent:#7c9bff;--accent-ink:#0b111e;--accent-soft:#1e2a4d;--accent-text:#b5c6ff;--accent-press:#9db3ff;
  --in:#4cc79a;--in-soft:#123327;--loan:#b49bff;--loan-soft:#2a2247;
  --danger:#ff8a80;--danger-soft:#3d1a1a;--warn:#f2c25a;--warn-soft:#352a12;
  --toast:#e9edf5;--toast-ink:#121826;--shadow:0 24px 60px rgba(0,0,0,.6);--veu:rgba(2,5,12,.66);--veu-pilha:rgba(2,5,12,.3)}}
@media(prefers-contrast:more){.qa-pilula,.qa-sonda,.qa-camada,.qa-aviso{--line:#8a93a5;--line2:#6b7385;--muted:#384152}}
@media(prefers-contrast:more) and (prefers-color-scheme:dark){.qa-pilula,.qa-sonda,.qa-camada,.qa-aviso{--line:#56627d;--line2:#6e7a96;--muted:#c9d0dd}}
.qa-pilula,.qa-camada,.qa-aviso{font-family:var(--letra);line-height:1.45}
/* Os títulos das janelas: a folha do guia põe os h2 em linha flexível */
.qa-camada .head h2{display:block;letter-spacing:normal}
/* O botão da app (o .btn), com o premido e o rato à parte */
.qa-camada .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:12px;
  border:1px solid var(--line2);background:var(--card);color:var(--ink);font:inherit;font-weight:600;font-size:15px;line-height:1.2;
  text-decoration:none;white-space:nowrap;cursor:pointer;transition:background-color var(--rapido) var(--curva),border-color var(--rapido) var(--curva)}
.qa-camada .btn:active{background:var(--press)}
.qa-camada .btn.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
.qa-camada .btn.primary:active{background:var(--accent-press);border-color:var(--accent-press)}
.qa-camada .btn.sm{min-height:36px;padding:0 12px;font-size:14px;border-radius:10px}
.qa-camada .btn.qa-remover{color:var(--danger)}
.qa-camada .btn:disabled{opacity:.5;cursor:not-allowed}
.qa-camada .btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(hover:hover) and (pointer:fine){
  .qa-camada .btn:not(:disabled):hover{background:var(--tint)}
  .qa-camada .btn.primary:not(:disabled):hover{background:var(--accent-press);border-color:var(--accent-press)}
}
@media(pointer:coarse){.qa-camada .btn.sm{min-height:44px}}
/* O selo, o asterisco dos obrigatórios, a roda e a espera */
.qa-camada .badge,.qa-pilula .badge{display:inline-flex;align-items:center;gap:5px;min-height:22px;padding:2px 8px;background:var(--accent-soft);
  color:var(--accent-text);font-size:12px;font-weight:600;line-height:1.3;white-space:nowrap}
.qa-camada .req{color:var(--danger)}
@keyframes qaRoda{to{transform:rotate(1turn)}}
.qa-camada .roda{display:inline-block;flex:0 0 18px;width:18px;height:18px;border-radius:50%;border:2.5px solid var(--line2);
  border-top-color:var(--accent);animation:qaRoda var(--volta) linear infinite}
.qa-camada .espera{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:14px;background:var(--chip);font-size:14px;color:var(--muted)}
.qa-camada .espera b{color:var(--ink);font-weight:600}
.qa-camada .qa-ver-img.a-carregar::after{content:"";position:absolute;inset:0;width:22px;height:22px;margin:auto;border-radius:50%;
  border:2.5px solid var(--line2);border-top-color:var(--accent);animation:qaRoda var(--volta) linear infinite}
/* A gravidade escolhida também na cor da frente (o escurecimento forçado muda os fundos) */
.qa-camada .segm>[aria-checked="true"]{box-shadow:inset 0 0 0 1.5px currentColor,0 1px 2px rgba(16,24,40,.14)}
@media(prefers-reduced-motion:reduce){.qa-camada .roda{animation-duration:2.4s}.qa-camada .qa-ver-img.a-carregar::after{animation:none}}
`;

/* O bloco do QA do web/estilos.css, cortado pelos marcadores (com eles).
   Recebe: estilos — o texto do web/estilos.css.
   Devolve: o bloco (texto); lança um Error se os marcadores não estiverem
   lá, para nunca se servir meia folha. */
export function cortarCssDoQa(estilos) {
  const s = String(estilos || '');
  const i = s.indexOf(MARCA_CSS_INICIO), f = s.indexOf(MARCA_CSS_FIM);
  if (i < 0 || f < i) throw new Error('O bloco do QA não está no web/estilos.css (os marcadores mudaram?).');
  return s.slice(i, f + MARCA_CSS_FIM.length);
}

/* O bloco dos modelos de dados (a janela do Lab) do web/estilos.css, entre
   os marcadores dele, para a mesma janela no back office e nas páginas.
   Recebe: estilos — o texto do web/estilos.css.
   Devolve: o bloco (texto); lança um Error sem os marcadores. */
export function cortarCssDosModelos(estilos) {
  const s = String(estilos || '');
  const i = s.indexOf(MARCA_CSS_MODELOS_INICIO), f = s.indexOf(MARCA_CSS_MODELOS_FIM);
  if (i < 0 || f < i) throw new Error('O bloco dos modelos de dados não está no web/estilos.css (os marcadores mudaram?).');
  return s.slice(i, f + MARCA_CSS_MODELOS_FIM.length);
}

/* Os nomes das funções declaradas no topo de um ficheiro (function nome(),
   ao princípio da linha) — os do qa.js entram na tabela das ações.
   Recebe: src — o código.
   Devolve: a lista dos nomes, sem repetidos. */
export function funcoesDeTopo(src) {
  const nomes = [];
  for (const m of String(src || '').matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) {
    if (!nomes.includes(m[1])) nomes.push(m[1]);
  }
  return nomes;
}

/* As duas variantes da montagem: o back office (/equipa/qa.js e
   /equipa/qa.css) e as páginas públicas (/paginas/qa.js e /paginas/qa.css). */
const VARIANTES = {
  equipa: {
    camada: CAMADA_QA, fim: FIM_DA_CAMADA, js: '/equipa/qa.js', css: '/equipa/qa.css',
    cabeca: '/* A pílula do QA no back office (worker/src/equipa-qa.js): a camada, o\n'
      + '   icones.js, o formato.js e o qa.js da app, numa função só. */\n',
  },
  paginas: {
    camada: CAMADA_DAS_PAGINAS, fim: FIM_DAS_PAGINAS, js: '/paginas/qa.js', css: '/paginas/qa.css',
    cabeca: '/* A pílula do QA nas páginas públicas do dev (worker/src/equipa-qa.js): a\n'
      + '   camada, o icones.js, o formato.js e o qa.js da app, numa função só. */\n',
  },
};

/* A variante pedida, com o back office por omissão.
   Recebe: variante — 'equipa', 'paginas' ou nada.
   Devolve: o objeto da variante; lança um Error com outro nome. */
function varianteDe(variante) {
  const v = variante == null ? 'equipa' : variante;
  if (!Object.prototype.hasOwnProperty.call(VARIANTES, v)) throw new Error('Não há a variante «' + v + '» da pílula do QA.');
  return VARIANTES[v];
}

/* O guião da pílula inteiro (o /equipa/qa.js ou o /paginas/qa.js): a camada
   do sítio, os ficheiros da app e o fim, dentro de uma função só, e a
   tabela QA_ACOES com as funções do qa.js, as do modelos.js e as da camada (cada entrada
   chama o nome no momento: o qa.js troca o openModal e o closeModal por
   embrulhos dele, e é o de agora que tem de correr).
   Recebe: textos — {'/app/icones.js': …, '/app/formato.js': …, '/cloud/qa.js': …, '/cloud/modelos.js': …};
   variante (opcional) — 'equipa' (por omissão) ou 'paginas'.
   Devolve: o JavaScript (texto). */
export function montarGuiaoDoQa(textos, variante) {
  const v = varianteDe(variante);
  const partes = FICHEIROS_DO_QA.map((f) => {
    const t = textos && textos[f];
    if (typeof t !== 'string' || !t) throw new Error('Falta o ' + f + ' para montar o ' + v.js + '.');
    return '/* ---- ' + f + ' ---- */\n' + t;
  });
  const nomes = funcoesDeTopo(textos['/cloud/qa.js']).filter((n) => /^qa/.test(n))
    .concat(funcoesDeTopo(textos['/cloud/modelos.js']).filter((n) => /^mdl/.test(n)), ACOES_DA_CAMADA);
  const tabela = 'var QA_ACOES = {\n' + nomes.map((n) => '  ' + n + ': function () { return ' + n + '.apply(this, arguments); }').join(',\n') + '\n};\n';
  return v.cabeca + '(function () {\n' + v.camada + '\n' + tabela + partes.join('\n') + '\n' + v.fim + '\n})();\n';
}

/* O CSS da pílula inteiro: o da camada e o bloco do QA da app (o
   /equipa/qa.css) e, nas páginas públicas, o CSS_QA_PAGINAS no fim (o
   /paginas/qa.css).
   Recebe: estilos — o texto do web/estilos.css; variante (opcional) —
   'equipa' (por omissão) ou 'paginas'.
   Devolve: o CSS (texto). */
export function montarCssDoQa(estilos, variante) {
  const base = CSS_QA_EQUIPA + '\n' + cortarCssDoQa(estilos) + '\n' + cortarCssDosModelos(estilos) + '\n';
  return varianteDe(variante) === VARIANTES.paginas ? base + CSS_QA_PAGINAS + '\n' : base;
}

/* Lê um ficheiro dos assets (a pasta web/), como o browser o receberia.
   Recebe: env — o ambiente do worker (env.ASSETS); base — o URL do pedido;
   caminho — o caminho do ficheiro.
   Devolve: promessa do texto; lança um Error se não vier. */
async function lerAsset(env, base, caminho) {
  const r = await env.ASSETS.fetch(new Request(new URL(caminho, base).toString()));
  if (!r.ok) throw new Error('O asset ' + caminho + ' respondeu ' + r.status + '.');
  return r.text();
}

/* Serve o guião e o CSS de uma variante da pílula: só no dev (sem
   env.ENV_NAME, 404 como se não existissem), só por GET ou HEAD (405), e só
   com sessão (401 sem ela); nunca em cache.
   Recebe: env — o ambiente do worker; url — o URL do pedido; metodo — o
   método HTTP; comSessao — true quando o pedido traz a sessão que a
   variante pede; variante — 'equipa' ou 'paginas'; semSessao — a frase do 401.
   Devolve: promessa da Response, ou de null quando o caminho não é desta variante. */
async function servirDoQa(env, url, metodo, comSessao, variante, semSessao) {
  const v = varianteDe(variante);
  const caminho = (typeof url === 'string' ? new URL(url) : url).pathname;
  const js = caminho === v.js, css = caminho === v.css;
  if (!js && !css) return null;
  const texto = (status, t, extra) => new Response(t, { status, headers: Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, extra) });
  if (!env || !env.ENV_NAME) return texto(404, 'Não encontrado');
  if (metodo !== 'GET' && metodo !== 'HEAD') return texto(405, 'Método não permitido.', { Allow: 'GET, HEAD' });
  if (!comSessao) return texto(401, semSessao);
  let corpo;
  if (js) {
    const textos = {};
    for (const f of FICHEIROS_DO_QA) textos[f] = await lerAsset(env, url, f);
    corpo = montarGuiaoDoQa(textos, variante);
  } else {
    corpo = montarCssDoQa(await lerAsset(env, url, '/estilos.css'), variante);
  }
  return new Response(metodo === 'HEAD' ? null : corpo, { headers: { 'Content-Type': js ? JS : CSS, 'Cache-Control': 'no-store' } });
}

/* Serve o /equipa/qa.js e o /equipa/qa.css: só no dev e só com sessão de equipa.
   Recebe: env — o ambiente do worker; url — o URL do pedido; metodo — o
   método HTTP; eu — a sessão de equipa (ou null).
   Devolve: promessa da Response, ou de null quando o caminho não é destes. */
export async function recursoDoQa(env, url, metodo, eu) {
  return servirDoQa(env, url, metodo, !!eu, 'equipa', 'Sem sessão de equipa.');
}

/* Serve o /paginas/qa.js e o /paginas/qa.css, a pílula da montra e do guia:
   só no dev (404 sem env.ENV_NAME), só por GET ou HEAD (405) e só com a
   sessão de uma conta (401 sem ela), sempre no-store.
   Recebe: env — o ambiente do worker; url — o URL do pedido; metodo — o
   método HTTP; conta — a conta da sessão, {id, name, email} (o
   auth.js:getSessionUser), ou null.
   Devolve: promessa da Response, ou de null quando o caminho não é destes. */
export async function recursoDoQaDasPaginas(env, url, metodo, conta) {
  return servirDoQa(env, url, metodo, !!(conta && conta.id), 'paginas', 'Sem sessão.');
}

/* Um valor posto dentro de um <script> (o bloco application/json dos dados
   da pílula): o JSON dele, com o < trocado pelo escape, e as quebras U+2028 e
   U+2029 também (o mesmo que o equipa-vista.js:paraScript). Um </script>
   num nome fechava o bloco; o escape lê-se < no JSON.parse da camada.
   Recebe: v — o valor (qualquer coisa que o JSON aceite).
   Devolve: o texto JSON, seguro dentro de um <script>. */
function jsonParaScript(v) {
  return JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));
}

/* O HTML da pílula nas páginas públicas (a montra e o guia), escrito tal e
   qual antes do </body> (o op.qa do landing.js e do guia-vista.js): o CSS,
   os dados da conta da própria sessão num bloco de dados (que não corre) e
   o guião, da mesma origem (a CSP_ESTRITA só deixa script-src 'self').
   Recebe: env — o ambiente do worker (env.ENV_NAME só existe fora de
   produção); conta — a conta da sessão, {id, name, email}, ou null.
   Devolve: promessa do HTML (texto); '' em produção ou sem conta. */
export async function pilulaDasPaginas(env, conta) {
  if (!env || !env.ENV_NAME || !conta || !conta.id) return '';
  const dados = { ambiente: String(env.ENV_NAME), id: String(conta.id), nome: String(conta.name || '') };
  return '<link rel="stylesheet" href="/paginas/qa.css">'
    + '<script type="application/json" id="dados-qa">' + jsonParaScript(dados) + '</script>'
    + '<script src="/paginas/qa.js"></script>';
}
