/* O guião do back office (/equipa): o JavaScript que corre no browser de
   quem faz suporte, opera ou programa.
   ---------------------------------------------------------------------
   Vive aqui como texto, e o worker serve-o em /equipa/guiao.js — só a quem
   tem sessão de equipa (paginas-recursos.js). A página (equipa-vista.js)
   carrega-o depois dos dados da sessão (eu, ESTADOS, CATS), que a vista põe
   num <script type="application/json" id="dados-equipa"> e o guião lê.

   É um String.raw, e é isso que interessa: o que se escreve aqui é o que o
   browser recebe. Um \n numa mensagem é um \n e uma plica escapada é \' —
   como em qualquer ficheiro de JavaScript. Dentro de um template literal
   normal o servidor cozia o texto antes de o servir, e cada quebra e cada
   plica tinham de ir dobradas; um \n a menos virava uma quebra verdadeira a
   meio de uma string, e a página inteira ficava morta em «A carregar…» —
   custou uma tarde. Ficam duas regras, que o testes/equipa-guiao.test.js
   guarda: nem crases nem cifrão com chaveta cá dentro, que são as duas
   coisas que um String.raw ainda interpreta.

   A página vai com a CSP_ESTRITA: um manipulador ou um estilo escritos em
   atributos do HTML não correm. Os botões dizem o que fazem num data-acao (e os campos
   num data-enter, para o Enter, e num data-mudar, para o change), com os
   valores em data-arg, data-arg2 e data-arg3; três ouvintes no document
   leem-nos e chamam a função da tabela ACOES — só essas, e mais nenhuma. Um
   quarto ouvinte, o do input, não chama ações: só acerta os contadores de
   caracteres (data-contar) e tira o erro de um campo quando se volta a
   escrever. Um valor num atributo data-* é texto e nunca código: o esc()
   chega, porque o browser desfaz as entidades e entrega a string tal e
   qual. Os estilos são classes do CSS_EQUIPA (equipa-vista.js).

   Nada de alert(), prompt() nem <select>: o que pede valores ou um motivo
   abre a janela de confirmação (o <dialog id="dialogo">, pelo formulario),
   e o resultado de uma ação diz-se no aviso de baixo (avisar). Nem o
   confirm(): desligar um serviço pergunta numa faixa do cartão
   (mostrarAvisoDesligar). */

import { CLIENTE_CHAVES } from './lib/equipa-webauthn-cliente.js';
import { CLIENTE_INCIDENTE } from './equipa-incidente.js';
import { CLIENTE_RESPOSTAS } from './lib/respostas-tipo.js';

/* O guião leva no fim o cliente das chaves de acesso (lib/equipa-webauthn-cliente.js),
   o mesmo texto que a página de entrada usa: as conversões não divergem. */
export const GUIAO = String.raw`var seccao = '', estado = 'abertos', modelos = null;
// a última lista de pedidos ou de erros que se pintou (o detalhe pinta-se ao lado dela)
var listaAtual = null;
// o pedido que está aberto: uma resposta atrasada (o rasto de quem escreveu) não cai noutro
var pedidoAberto = '';
// quantos estão por tratar, por tipo de lista, para os crachás da barra
var contagens = {};
// a última ficha pintada: as janelas das ações dizem o nome e o email dela
var fichaVista = null;
// a última procura de pessoas, para o Voltar da ficha e o separador a recuperarem
var ultimaProcura = '';
// a janela aberta: os campos e o que fazer ao confirmar
var formAberto = null;
// a vez do aviso de baixo: o temporizador de um aviso velho não apaga um novo
var avisoN = 0;

// os dados da sessão, que a página traz num <script type="application/json">
var DADOS = JSON.parse(document.getElementById('dados-equipa').textContent);
var eu = DADOS.eu, ESTADOS = DADOS.ESTADOS, CATS = DADOS.CATS;

var esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
  });
};
/* Os atributos que ligam um elemento a uma ação da tabela ACOES: o nome no
   data-<tipo> e os valores em data-arg, data-arg2 e data-arg3, cada um pelo
   esc() — num atributo data-* o valor é texto, e chega à ação tal e qual.
   Recebe: tipo — 'acao' (clique), 'enter' (Enter num campo) ou 'mudar'
   (change); nome — o nome da ação em ACOES; args (opcional) — os valores
   (qualquer coisa; null e undefined valem '').
   Devolve: o texto dos atributos, com um espaço à frente, pronto a entrar numa etiqueta. */
var ligarA = function (tipo, nome, args) {
  return ' data-' + tipo + '="' + esc(nome) + '"' + (args || []).map(function (v, i) {
    return ' data-arg' + (i ? i + 1 : '') + '="' + esc(v) + '"';
  }).join('');
};
// O clique num elemento chama a ação nome com os valores args (ligarA com 'acao').
// Recebe: nome — o nome da ação em ACOES; args (opcional) — os valores.
// Devolve: o texto dos atributos.
var comAcao = function (nome, args) { return ligarA('acao', nome, args); };
var el = function (id) { return document.getElementById(id); };

/* ----------------------- a área segura da APK (KAN-218) ----------------------- */

/* As margens da área segura que a APK manda, como na app
   (web/app/tema.js:__setInsets). Na APK a WebView desenha de bordo a bordo,
   e as barras do sistema e o recorte descem a zero até ela
   (MainActivity.java): lá dentro o env(safe-area-inset-*) vale 0, e o
   cabeçalho ficava debaixo da barra de estado. A APK chama
   window.__setInsets em cada mudança e outra vez em cada onPageFinished,
   que chega depois de este guião correr (vai síncrono no fim do <body>).
   As margens vão para as --inset-* do <html> (por CSSOM, que a CSP deixa),
   e o CSS_EQUIPA lê-as no cabeçalho, na gaveta, na barra de baixo e nos
   avisos. Fora da APK ninguém a chama, e vale o env() do :root. Um valor
   que não é um número de 0 para cima tira a variável (volta o env()).
   Recebe: t — a margem de cima (px CSS); b — a de baixo; l — a da
   esquerda; r — a da direita.
   Devolve: nada — escreve (ou tira) as quatro --inset-* no <html>. */
function margensDaApk(t, b, l, r) {
  var h = document.documentElement;
  if (!h || !h.style || typeof h.style.setProperty !== 'function') return;
  [['--inset-top', t], ['--inset-bottom', b], ['--inset-left', l], ['--inset-right', r]].forEach(function (par) {
    var v = Number(par[1]);
    if (par[1] !== null && par[1] !== '' && isFinite(v) && v >= 0) h.style.setProperty(par[0], v + 'px');
    else h.style.removeProperty(par[0]);
  });
}
if (typeof window !== 'undefined' && window) window.__setInsets = margensDaApk;

/* ------------------------------ formatos ------------------------------- */

// dois algarismos: 7 → 07
var dois = function (n) { return (n < 10 ? '0' : '') + n; };
// o dia de um instante, à portuguesa e no fuso horário de quem vê: 17/10/2026
var dia = function (t) {
  if (!t) return '—';
  var d = new Date(t);
  return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + '/' + d.getFullYear();
};
// a hora de um instante: 16:58
var hora = function (t) { var d = new Date(t); return dois(d.getHours()) + ':' + dois(d.getMinutes()); };
// dia e hora: 17/10/2026 16:58
var data = function (t) { return t ? dia(t) + ' ' + hora(t) : '—'; };
// um dia AAAA-MM-DD (o das cópias) à portuguesa
var diaIso = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s)); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(s); };
// quando foi, curto, como nas listas: "há 12 min", "há 2 h", "12/10"
var quando = function (t) {
  if (!t) return '—';
  var m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return 'há ' + m + ' min';
  if (m < 24 * 60) return 'há ' + Math.round(m / 60) + ' h';
  var d = new Date(t);
  return d.getFullYear() === new Date().getFullYear() ? dois(d.getDate()) + '/' + dois(d.getMonth() + 1) : dia(t);
};
var kb = function (n) {
  if (!(n > 0)) return '0 KB';
  if (n < 1048576) return Math.max(1, Math.round(n / 1024)) + ' KB';
  return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
};
// a idade de uma coisa, dita como se diz: "há 3 h", "há 2 dias"
var idade = function (t) {
  if (!t) return 'nunca';
  var m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return 'há ' + m + ' min';
  if (m < 48 * 60) return 'há ' + Math.round(m / 60) + ' h';
  return 'há ' + Math.round(m / 1440) + ' dias';
};
// quanto durou, em milissegundos: "840 ms", "41 s", "2 min"
var duracao = function (ms) {
  if (ms < 1000) return Math.round(ms) + ' ms';
  if (ms < 60000) return Math.round(ms / 1000) + ' s';
  return Math.round(ms / 60000) + ' min';
};
// o começo de um id, como se diz ao telefone: #1A2B3C4D
var curto = function (id) { return String(id || '').replace(/^prod-/, '').replace(/-/g, '').slice(0, 8).toUpperCase(); };
// as iniciais de um nome ou de um email, para o avatar: "Maria Costa" → MC
var iniciais = function (t) {
  return String(t || '').trim().split(/[\s@._-]+/).filter(Boolean).slice(0, 2)
    .map(function (p) { return p.charAt(0).toUpperCase(); }).join('') || '?';
};
var maiuscula = function (t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
// um número à portuguesa (418 960), ou o texto tal e qual se não for número
var numero = function (v) { var x = Number(v); return isFinite(x) && String(v).trim() !== '' ? x.toLocaleString('pt-PT') : String(v == null ? '' : v); };
/* O texto do resumo do servidor sem os sinais que o Discord pinta: os emojis
   de semáforo, as crases e os asteriscos do markdown. */
var limpo = function (v) {
  return String(v == null ? '' : v).replace(/[☀-➿️]|[\uD83C-\uD83E][\uDC00-\uDFFF]/g, '')
    .replace(/\x60|\*/g, '').replace(/\s{2,}/g, ' ').trim();
};

/* ------------------------- ícones e peças soltas ------------------------- */

// os ícones da ferramenta, em traço como os da app (o desenho de cada um)
var ICONES = {
  // o quadro: três colunas de alturas diferentes, como cartões empilhados em cada uma
  kanban: '<rect x="3.5" y="4" width="4.5" height="16" rx="1.2"/><rect x="9.75" y="4" width="4.5" height="10" rx="1.2"/><rect x="16" y="4" width="4.5" height="13" rx="1.2"/>',
  // os objetivos: três passos ligados por setas até à bandeira do fim, como o roadmap
  objetivos: '<circle cx="5" cy="17" r="2"/><circle cx="12" cy="9" r="2"/><path d="M6.4 15.6 10.6 10.4M13.8 9.8 17 12"/><path d="M18 20V6l3 2-3 2"/>',
  pedidos:'<path d="M4 5h16v11H8l-4 4z"/>',
  erros: '<path d="M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  procurar: '<path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4"/>',
  operacao: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  rasto: '<path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"/>',
  voltar: '<path d="M15 6l-6 6 6 6"/>',
  seta: '<path d="M9 6l6 6-6 6"/>',
  baixo: '<path d="M6 9l6 6 6-6"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
  atualizar: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  // uma linha que sobe por cima do eixo: o valor do consumo abre o gráfico dele
  grafico: '<path d="M4 19h16M5 15l4-4 3 3 6-7"/>',
  // a equipa: duas pessoas, uma à frente da outra
  equipa: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0M16 4.6a3.2 3.2 0 0 1 0 6.3M18 14.4a6 6 0 0 1 3 5.6"/>',
  // os avisos: o sino
  avisos: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.6 2H4.4zM10 21h4"/>',
  // a chave de acesso: a cabeça redonda e os dentes
  chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
};
// um ícone: o desenho de ICONES num <svg> que o leitor de ecrã salta
var ic = function (nome, classe) {
  return '<svg class="i' + (classe ? ' ' + classe : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONES[nome] || '') + '</svg>';
};
// um selo retangular: tom ('ac' cobalto, 'ok' verde, 'wa' âmbar, 'dg' vermelho, '' cinzento) e o texto já seguro
var badge = function (tom, html) { return '<span class="badge' + (tom ? ' ' + tom : '') + '">' + html + '</span>'; };
// um chip de filtro, ligado ou não, com a ação já escrita
var chip = function (html, ligado, acao) {
  return '<button type="button" class="chip' + (ligado ? ' on' : '') + '" aria-pressed="' + (ligado ? 'true' : 'false') + '"' + acao + '>' + html + '</button>';
};

/* fetch com as regras da casa: cookies de sessão, resposta lida como JSON,
   um 401 recarrega a página (a sessão morreu, volta-se ao ecrã de entrada)
   e qualquer outro falhanço vira Error com a mensagem do servidor e o
   estado HTTP em e.status (o rasto diz um 403 em palavras). Todos os pedidos
   levam o X-Rendorium-Equipa: o servidor recusa uma escrita sem ele
   (equipa.js:escritaSemCliente), e é o que a distingue de um formulário
   HTML, que não manda cabeçalhos
   Recebe: rota — o caminho da API (string, ex.: /api/equipa/pedidos);
   opcoes (opcional) — opções do fetch (método, cabeçalhos, corpo).
   Devolve: Promise com o JSON da resposta; rejeita com Error quando o pedido
   falha, com o nome do erro em e.codigo quando o servidor o dá (erro). */
function pedir(rota, opcoes) {
  var o = Object.assign({ credentials: 'same-origin' }, opcoes || {});
  o.headers = Object.assign({}, o.headers || {}, { 'X-Rendorium-Equipa': '1' });
  return fetch(rota, o)
    .then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401) { location.reload(); throw new Error('sessão terminada'); }
        if (!r.ok) { var e = new Error(j.error || ('Erro ' + r.status)); e.status = r.status; e.codigo = j.erro || ''; throw e; }
        return j;
      });
    });
}
// POST em JSON por cima de pedir; sem corpo vai um {} vazio
// Recebe: rota — o caminho da API (string); corpo (opcional) — o objeto a serializar em JSON.
// Devolve: Promise com o JSON da resposta, como pedir.
function enviar(rota, corpo) {
  return pedir(rota, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo || {}),
  });
}
/* Termina a sessão de equipa no servidor. No dev, a quem veio da app de
   teste (equipa.js:entrarPelaSessaoDeTeste) o servidor diz depois: a raiz
   da app, que vive noutro host (KAN-467) — e sair é voltar para lá. Só conta
   a raiz de uma origem (o «/», ou esquema, host e porta seguidos de «/»),
   nunca um caminho nem um endereço livre (SAIR_PARA). Sem ele (produção, ou
   quem entrou pelo /entrar) recarrega e cai no ecrã de entrada.
   Devolve: nada — muda de página. */
function sair() {
  pedir('/api/equipa/sair', { method: 'POST' }).then(function (j) {
    if (j && typeof j.depois === 'string' && SAIR_PARA.test(j.depois)) location.assign(j.depois);
    else location.reload();
  });
}
// a raiz de uma origem: «/» ou «https://host[:porta]/», e mais nada
var SAIR_PARA = /^(?:https?:\/\/[a-z0-9.-]+(?::\d{1,5})?)?\/$/i;

/* O aviso de baixo (o toast da app): diz o resultado de uma ação ou o erro
   que o servidor deu, e some sozinho — 6 s, ou 9 s quando é um erro, que
   pede mais tempo para se ler. Tem um botão para o fechar antes.
   Recebe: texto — o que dizer (texto simples, escapa-se aqui); tipo
   (opcional) — 'erro' para o marcar como erro.
   Devolve: nada — mostra o aviso. */
function avisar(texto, tipo) {
  var a = el('aviso'), n = ++avisoN;
  if (!a) return;
  a.className = 'eq-toast on' + (tipo === 'erro' ? ' erro' : '');
  a.innerHTML = '<span class="eq-toast-txt">' + esc(texto) + '</span>' +
    '<button type="button" class="eq-toast-x" aria-label="Fechar o aviso"' + comAcao('fecharAviso') + '>' + ic('fechar', 'i-sm') + '</button>';
  setTimeout(function () { if (n === avisoN) esconderAviso(); }, tipo === 'erro' ? 9000 : 6000);
}
// esconde o aviso de baixo
// Devolve: nada — tira a classe que o mostra.
function esconderAviso() { var a = el('aviso'); if (a) a.className = 'eq-toast'; }

/* O estado vazio da casa: contorno tracejado, o que falta dito numa frase e,
   se houver, o botão da ação certa.
   Recebe: titulo — a primeira linha (HTML seguro); frase (opcional) — a
   explicação (HTML seguro); botao (opcional) — o HTML do botão.
   Devolve: string HTML com o estado vazio. */
function vazioHtml(titulo, frase, botao) {
  return '<div class="vazio"><p class="vazio-tit">' + titulo + '</p>' + (frase ? '<p>' + frase + '</p>' : '') + (botao || '') + '</div>';
}
// À espera do servidor: a roda e a frase (nada de contagens antes de a resposta chegar)
// Recebe: frase (opcional) — o que se está a pedir (HTML seguro).
// Devolve: string HTML com a espera.
function esperaHtml(frase) {
  return '<div class="espera" role="status"><span class="roda" aria-hidden="true"></span><span><b>À espera do servidor.</b>' +
    (frase ? ' ' + frase : '') + '</span></div>';
}
// substitui o conteúdo pela espera enquanto a rede responde
// Recebe: frase (opcional) — o que se está a pedir (HTML seguro).
// Devolve: nada — redesenha o conteúdo.
function aCarregar(frase) { el('conteudo').innerHTML = esperaHtml(frase); }
// mostra a mensagem do erro no lugar do conteúdo (o .catch das vistas), com o Tentar outra vez
// Recebe: e — o Error apanhado, com a mensagem a mostrar; acao e args
// (opcionais) — o que o Tentar outra vez corre (sem eles, volta a abrir a secção).
// Devolve: nada — substitui o conteúdo pela mensagem.
function falha(e, acao, args) {
  el('conteudo').innerHTML = vazioHtml('Não deu para carregar.', esc(e && e.message ? e.message : 'Erro sem mensagem.'),
    '<button type="button" class="btn sm"' + (typeof acao === 'string' ? comAcao(acao, args) : comAcao('ir', [seccao || 'pedidos'])) + '>Tentar outra vez</button>');
}
/* O cabeçalho de uma secção: o título da página, a frase que diz o que ali
   está e, à direita, os botões da secção. Acerta também o título da janela.
   Recebe: titulo — o título (texto seguro); sub (opcional) — a frase (HTML
   seguro); extra (opcional) — o HTML dos botões.
   Devolve: string HTML com o cabeçalho. */
function cabecalho(titulo, sub, extra) {
  document.title = titulo + ' · Rendorium Equipa';
  return '<header class="cab"><div class="cab-txt"><h1>' + titulo + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div>' +
    (extra ? '<div class="cab-acoes">' + extra + '</div>' : '') + '</header>';
}

// o selo de estado de um pedido: cobalto recebido, âmbar em resolução, verde concluído
// Recebe: p — o pedido (objeto com status: criado, resolucao ou concluido).
// Devolve: string HTML com o selo, pronta a inserir.
function selo(p) {
  var s = estadoVisto(p);
  var c = s === 'concluido' ? 'ok' : s === 'resolucao' ? 'wa' : 'ac';
  return badge(c, esc(ESTADOS[s] || s));
}

/* O estado de um pedido como a pessoa o vê (lib/caixa-pedidos.js:estadoParaAPessoa):
   um pedido de uma pessoa aceite e por concluir já está em resolução, mesmo
   que a base diga 'criado' até alguém lhe responder.
   Recebe: p — o pedido ({ status, category, accepted_at, refused_at }).
   Devolve: 'criado', 'resolucao' ou 'concluido'. */
function estadoVisto(p) {
  if (p.status === 'criado' && (p.category || 'user') === 'user' && p.accepted_at && !p.refused_at) return 'resolucao';
  return p.status;
}

/* O passo em que está um pedido de uma pessoa (decisão do Martinho de
   2026-12-17: tomar, aceitar ou recusar, pedir ou não para ver a conta, e só
   então concluir): o que o servidor deixa fazer (equipa-api.js:foraDeOrdem).
   Recebe: p — o pedido.
   Devolve: 'concluido', 'tomar', 'decidir', 'aceite', ou 'responder' num
   pedido sobre os dados pessoais já tomado. */
function passoDoPedido(p) {
  if (p.status === 'concluido') return 'concluido';
  if (!p.assignee) return 'tomar';
  // um pedido sobre os dados pessoais não se aceita nem se recusa (KAN-525)
  if (p.kind === 'dados') return 'responder';
  if (!p.accepted_at) return 'decidir';
  return 'aceite';
}

/* ------------------------------- navegação ------------------------------ */

// quem abre o rasto das pessoas inteiro (a lista, o resumo, o rasto a partir da ficha): o master e o admin
var veRastoTodos = eu.master || (eu.papeis || []).indexOf('admin') > -1;
// quem pede o rasto de quem escreveu um pedido: os de cima e o suporte (o servidor confere o resto)
var veRastoDoPedido = veRastoTodos || (eu.papeis || []).indexOf('suporte') > -1;

/* As secções do back office, pela ordem em que aparecem. Cada uma abre se
   os papéis a deixam ver (se); conta diz a lista cujos por tratar dão o
   crachá. O Kanban só existe fora de produção (DADOS.kanban, a página só o
   traz com o ENV_NAME): é o quadro da equipa, que o /equipa/kanban.js pinta
   (verKanban, novoCartao). Os Objetivos existem nos dois ambientes, cada
   um com os seus (o /equipa/objetivos.js, verObjetivos): os objetivos de
   cada pessoa e os roadmaps que o Claude escreve. Ficam no fim desta lista
   para a secção que se abre ao entrar continuar a ser a de sempre; na
   barra lateral aparecem ao cimo, pelos GRUPOS_NAV. */
var SECCOES = [
  { id: 'kanban', nome: 'Kanban', icone: 'kanban', se: !!DADOS.kanban },
  { id: 'pedidos', nome: 'Pedidos', icone: 'pedidos', conta: 'pessoas', se: eu.cats.indexOf('user') > -1 || !!eu.dados },
  { id: 'erros', nome: 'Erros', icone: 'erros', conta: 'erros', se: eu.cats.some(function (c) { return c !== 'user'; }) },
  { id: 'pessoas', nome: 'Pessoas', icone: 'procurar', se: eu.cats.indexOf('user') > -1 },
  { id: 'operacao', nome: 'Operação', icone: 'operacao', se: eu.cats.indexOf('infra') > -1 },
  { id: 'rasto', nome: 'Rasto', icone: 'rasto', se: veRastoTodos },
  { id: 'objetivos', nome: 'Objetivos', icone: 'objetivos', se: true },
  // a gestão da equipa (KAN-514): só do master, no grupo Plataforma
  { id: 'equipa', nome: 'Equipa', icone: 'equipa', se: !!eu.master },
  // as tuas chaves de acesso: de todos; abre-se no fundo da barra (equipa-vista.js), fora dos grupos
  { id: 'chave', nome: 'A tua chave de acesso', icone: 'chave', se: true },
  // os avisos de cada um (KAN-513, o /equipa/avisos.js): de todos, no mesmo sítio da barra
  { id: 'avisos', nome: 'Avisos', icone: 'avisos', se: true },
];
/* Os grupos da barra lateral e da gaveta, como os da app
   (web/app/navegacao.js:NAV_GROUPS): ao cimo, sem título, o Kanban (só no
   dev) e os Objetivos; depois
   «Atendimento» (o que vem das pessoas) e «Plataforma» (o que vem da app e
   do servidor), que se recolhem. Um grupo sem nenhuma secção que os papéis
   abram desaparece com o título. */
var GRUPOS_NAV = [
  { id: '', nome: '', ids: ['kanban', 'objetivos'] },
  { id: 'atendimento', nome: 'Atendimento', ids: ['pedidos', 'pessoas'] },
  { id: 'plataforma', nome: 'Plataforma', ids: ['erros', 'operacao', 'rasto', 'equipa'] },
];
/* A barra de baixo do telemóvel: os quatro primeiros destinos desta ordem
   que os papéis abrem. No dev, Kanban · Pedidos · + · Erros · Pessoas; na
   produção, sem Kanban nem +, Pedidos · Erros · Pessoas · Operação. Um
   destino que o papel não abre dá o lugar ao seguinte. */
var ORDEM_BARRA = ['kanban', 'pedidos', 'erros', 'pessoas', 'operacao', 'rasto'];
/* Os grupos que a pessoa recolheu, pelo id. Ficam no aparelho e não na
   conta (um telemóvel e um computador pedem arrumações diferentes); sem
   nada guardado, ou com o armazenamento fechado, está tudo aberto. */
var LS_NAV = 'eq_nav_fechadas';
var navFechadas = (function () {
  try {
    var v = JSON.parse(localStorage.getItem(LS_NAV) || '[]');
    return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : [];
  } catch (e) { return []; }
})();
// o endereço que o guião escreveu por último: o hashchange dele não volta a abrir a secção
var enderecoMarcado = '';

/* A secção de SECCOES com este id, se os papéis a abrem.
   Recebe: id — o id da secção (string).
   Devolve: o objeto da secção, ou null quando não existe ou o papel não a abre. */
function seccaoDe(id) {
  for (var i = 0; i < SECCOES.length; i++) if (SECCOES[i].id === id && SECCOES[i].se) return SECCOES[i];
  return null;
}
/* O grupo da barra lateral onde vive uma secção (só os que têm título, que
   são os que se recolhem).
   Recebe: id — o id da secção.
   Devolve: o id do grupo (string), ou '' quando está num grupo sem título. */
function grupoDe(id) {
  for (var i = 0; i < GRUPOS_NAV.length; i++) if (GRUPOS_NAV[i].nome && GRUPOS_NAV[i].ids.indexOf(id) > -1) return GRUPOS_NAV[i].id;
  return '';
}
/* Grava no aparelho os grupos recolhidos. Um armazenamento que recusa
   (cheio, ou fechado numa janela privada) não parte o toque: fica só em
   memória até a página recarregar.
   Devolve: nada. */
function guardarNavFechadas() {
  try { localStorage.setItem(LS_NAV, JSON.stringify(navFechadas)); } catch (e) {}
}

/* Marca a secção ativa e repinta a barra lateral e a de baixo; guarda a
   secção atual em seccao. Chegar a uma secção abre o grupo dela, se estava
   recolhido: nunca se fica num ecrã sem ver na barra onde se está. Só a
   chegada abre — recolher à mão o grupo onde se está vale até se sair dele.
   Mudar de secção acerta também o endereço (#secção), que quem pinta a
   vista afina depois com o resto (um pedido, uma ficha).
   Recebe: ativa — o id da secção a marcar (string, um dos ids de SECCOES).
   Devolve: nada — redesenha a navegação. */
function nav(ativa) {
  if (ativa !== seccao) {
    var g = grupoDe(ativa), i = g ? navFechadas.indexOf(g) : -1;
    if (i > -1) { navFechadas.splice(i, 1); guardarNavFechadas(); }
    marcarEndereco(ativa, '');
  }
  seccao = ativa;
  pintarNav();
}
/* O crachá de quantos estão por tratar: quente nos pedidos, vermelho nos
   erros, com o «por tratar» só para o leitor de ecrã.
   Recebe: conta — 'pessoas' ou 'erros' (a cor); n — o número.
   Devolve: o HTML do crachá (string), ou '' com zero. */
function crachaNav(conta, n) {
  if (!n) return '';
  return '<span class="nb n' + (conta === 'erros' ? ' erro' : '') + '">' + (n >= 100 ? '99+' : n) +
    '<span class="so-leitor"> por tratar</span></span>';
}
/* Um destino da barra lateral: o ícone, o nome (o primeiro <span>, que a
   pílula do QA lê para dizer a secção no ticket) e o crachá.
   Recebe: s — a secção (de SECCOES).
   Devolve: o HTML do botão (string). */
function itemNav(s) {
  return '<button type="button" class="nv"' + (s.id === seccao ? ' aria-current="page"' : '') + comAcao('ir', [s.id]) + '>' +
    ic(s.icone) + '<span>' + s.nome + '</span>' + crachaNav(s.conta, s.conta ? contagens[s.conta] : 0) + '</button>';
}
/* O HTML da barra lateral, grupo a grupo (GRUPOS_NAV), só com as secções
   que os papéis abrem. Um grupo com título é um botão que o recolhe
   (alternarSeccao, com aria-expanded e aria-controls) e um contentor com os
   itens, que o CSS encolhe por grid-template-rows. O crachá do título — a
   soma dos crachás dos itens, vermelho se algum for de erros — vai no HTML
   mesmo aberto, e o CSS só o mostra recolhido: recolher muda uma classe e
   um atributo, e o HTML gerado continua igual ao DOM.
   Devolve: o HTML (string) para o #nav. */
function navHtml() {
  return GRUPOS_NAV.map(function (g) {
    var itens = g.ids.map(seccaoDe).filter(Boolean);
    if (!itens.length) return '';
    var html = itens.map(itemNav).join('');
    if (!g.nome) return html;
    var fechada = navFechadas.indexOf(g.id) > -1, soma = 0, erro = false;
    itens.forEach(function (s) {
      var n = s.conta ? contagens[s.conta] || 0 : 0;
      soma += n;
      if (n && s.conta === 'erros') erro = true;
    });
    return '<div class="eq-sec' + (fechada ? ' fechada' : '') + '">' +
      '<button type="button" class="eq-sec-tit" aria-expanded="' + (fechada ? 'false' : 'true') + '" aria-controls="eq-sec-' + g.id + '"' +
      comAcao('alternarSeccao', [g.id]) + '><span class="eq-sec-txt">' + g.nome + '</span>' + crachaNav(erro ? 'erros' : 'pessoas', soma) +
      ic('baixo', 'i-sm eq-sec-seta') + '</button>' +
      '<div class="eq-sec-corpo" id="eq-sec-' + g.id + '"><div class="eq-sec-itens">' + html + '</div></div></div>';
  }).join('');
}
/* Pinta a barra lateral (navHtml) e a barra de baixo (pintarBarra). Só
   reescreve o #nav quando o HTML mudou: os crachás chegam a meio, e
   reescrever o mesmo tirava o foco a quem anda de teclado na barra e
   cortava a meio um grupo a recolher.
   Devolve: nada — redesenha o #nav (se mudou) e a barra de baixo. */
function pintarNav() {
  var n = el('nav'), html = navHtml();
  if (n && n.htmlPintado !== html) { n.innerHTML = html; n.htmlPintado = html; }
  pintarBarra();
}
/* Recolhe ou abre um grupo da barra lateral. Muda o nó vivo — a classe do
   grupo e o aria-expanded do título — e não repinta nem navega: a altura só
   anima num nó que já lá estava, e o foco, que está no título, fica nele.
   Guarda a escolha no aparelho (eq_nav_fechadas) e acerta o HTML guardado,
   para a pintura seguinte não ver diferença.
   Recebe: id — o id do grupo ('atendimento' ou 'plataforma').
   Devolve: nada. */
function alternarSeccao(id) {
  if (!GRUPOS_NAV.some(function (g) { return g.nome && g.id === id; })) return;
  var i = navFechadas.indexOf(id), fechar = i < 0;
  if (fechar) navFechadas.push(id); else navFechadas.splice(i, 1);
  guardarNavFechadas();
  var n = el('nav');
  var b = typeof document.querySelector === 'function' ? document.querySelector('#nav [aria-controls="eq-sec-' + id + '"]') : null;
  if (!b || !b.parentNode || !b.parentNode.classList) { if (n) n.htmlPintado = ''; pintarNav(); return; }
  b.setAttribute('aria-expanded', fechar ? 'false' : 'true');
  b.parentNode.classList.toggle('fechada', fechar);
  if (n) n.htmlPintado = navHtml();
}
/* Os destinos da barra de baixo: os quatro primeiros de ORDEM_BARRA que os
   papéis abrem.
   Devolve: array de ids de secção (zero a quatro). */
function destinosDaBarra() {
  return ORDEM_BARRA.filter(function (id) { return !!seccaoDe(id); }).slice(0, 4);
}
/* Pinta a barra de baixo do telemóvel (o #tabbar, que o CSS só mostra
   abaixo dos 900px): os destinos (destinosDaBarra) com o ícone, o rótulo e
   o crachá, o atual aceso, e — só com o kanban — o + a meio, «Novo cartão».
   A barra diz quantos destinos tem (d1…d4) e se leva o + (mais), que é o
   que a grelha do CSS lê para o manter a meio.
   Devolve: nada — reescreve o #tabbar, se mudou. */
function pintarBarra() {
  var b = el('tabbar');
  if (!b) return;
  var ids = destinosDaBarra(), mais = !!DADOS.kanban;
  var itens = ids.map(function (id) {
    var s = seccaoDe(id);
    return '<button type="button" class="eq-dest"' + (id === seccao ? ' aria-current="page"' : '') + comAcao('ir', [id]) + '>' +
      ic(s.icone) + '<span class="eq-dest-txt">' + s.nome + '</span>' + crachaNav(s.conta, s.conta ? contagens[s.conta] : 0) + '</button>';
  });
  if (mais) itens.splice(Math.ceil(itens.length / 2), 0, '<button type="button" class="eq-mais" aria-label="Novo cartão"' + comAcao('maisDaBarra') + '>' + ic('mais') + '</button>');
  var classe = 'eq-barra d' + ids.length + (mais ? ' mais' : ''), html = itens.join('');
  if (b.htmlPintado === html && b.className === classe) return;
  b.className = classe;
  b.innerHTML = html;
  b.htmlPintado = html;
}

/* A gaveta do telemóvel está aberta?
   Devolve: true ou false. */
function gavetaAberta() {
  return !!(document.body && document.body.classList && document.body.classList.contains('eq-gaveta'));
}
/* Tira (ou devolve) ao Tab e ao leitor de ecrã o que fica atrás da gaveta
   aberta: o cabeçalho, o miolo e a barra de baixo.
   Recebe: sim — true para os tirar, false para os devolver.
   Devolve: nada. */
function atrasDaGaveta(sim) {
  ['topo', 'principal', 'tabbar'].forEach(function (id) { var x = el(id); if (x) x.inert = sim; });
}
/* Abre a gaveta do telemóvel (o ☰): o véu por baixo, a página de trás
   presa, a barra de baixo escondida (o CSS, pelo body.eq-gaveta) e o foco
   no primeiro sítio que se alcança lá dentro — um destino ou o título de um
   grupo, nunca um item recolhido. Acima dos 900px a barra é uma coluna do
   ecrã e não há gaveta para abrir: pergunta-se ao próprio elemento, para
   não haver dois sítios a saber onde é o corte.
   Devolve: nada. */
function abrirGaveta() {
  var g = el('gaveta');
  if (gavetaAberta() || !g || typeof getComputedStyle !== 'function' || getComputedStyle(g).position !== 'fixed') return;
  document.body.classList.add('eq-gaveta');
  document.documentElement.classList.add('eq-trava');
  atrasDaGaveta(true);
  var b = el('burger');
  if (b) b.setAttribute('aria-expanded', 'true');
  var a = document.querySelector('#nav .nv, #nav .eq-sec-tit');
  try { if (a) a.focus(); } catch (e) {}
}
/* Fecha a gaveta do telemóvel, se estiver aberta, e solta a página.
   Recebe: devolverFoco (opcional) — true para pôr o foco no ☰ (o fecho, o
   véu e o Escape); escolher um destino não o devolve, que a vista muda.
   Devolve: nada. */
function fecharGaveta(devolverFoco) {
  if (!gavetaAberta()) return;
  document.body.classList.remove('eq-gaveta');
  document.documentElement.classList.remove('eq-trava');
  atrasDaGaveta(false);
  var b = el('burger');
  if (b) {
    b.setAttribute('aria-expanded', 'false');
    if (devolverFoco) try { b.focus(); } catch (e) {}
  }
}

/* O endereço da página: #secção, ou #secção/resto (um pedido, uma ficha, o
   alvo do rasto, um cartão do kanban). Lido no arranque e no hashchange.
   Devolve: {seccao, resto} (texto; o resto já desfeito do encodeURIComponent). */
function lerEndereco() {
  var h = '';
  try { h = String((typeof location !== 'undefined' && location.hash) || ''); } catch (e) {}
  h = h.replace(/^#/, '');
  var i = h.indexOf('/'), s = i < 0 ? h : h.slice(0, i), resto = i < 0 ? '' : h.slice(i + 1);
  try { resto = decodeURIComponent(resto); } catch (e) {}
  try { s = decodeURIComponent(s); } catch (e) {}
  return { seccao: s, resto: resto };
}
/* Escreve no endereço onde se está (/equipa#kanban/KAN-77): recarregar volta
   lá e a ligação abre o sítio. Troca a entrada do histórico em vez de criar
   uma por secção (history.replaceState), e por isso não dispara o
   hashchange. O kanban.js chama-a ao abrir e ao fechar um cartão.
   Cada pedaço do resto codifica-se à parte, para as barras dele ficarem barras
   (#objetivos/<objetivo>/<passo>, e não %2F): o lerEndereco desfaz o resto inteiro.
   Recebe: seccao — o id da secção; resto (opcional) — o que vem depois da barra.
   Devolve: nada. */
function marcarEndereco(seccao, resto) {
  resto = resto == null ? '' : String(resto);
  var novo = '#' + encodeURIComponent(String(seccao || '')) + (resto ? '/' + resto.split('/').map(encodeURIComponent).join('/') : '');
  enderecoMarcado = novo;
  try {
    if (typeof history !== 'undefined' && history.replaceState && location.hash !== novo) history.replaceState(history.state, '', novo);
  } catch (e) {}
}
/* O endereço mudou por fora (uma ligação #kanban/KAN-3, o endereço escrito
   à mão): abre o que ele diz. O que o próprio guião escreveu não reabre nada.
   Devolve: nada. */
function seguirEndereco() {
  var h = '';
  try { h = String(location.hash || ''); } catch (e) {}
  if (h === enderecoMarcado) return;
  var a = lerEndereco();
  ir(a.seccao, a.resto);
}

/* Muda de secção: fecha a gaveta, marca o destino, acerta o endereço, volta
   ao cimo e abre a vista respetiva. Uma secção que o papel não abre (ou o
   kanban sem DADOS.kanban, na produção) cai na primeira que abre.
   Recebe: s — o id da secção de destino (string, um dos ids de SECCOES);
   resto (opcional) — no rasto, o alvo da auditoria por que filtrar (abre a
   vista Equipa); no kanban, a chave do cartão a abrir; nos objetivos, o id
   do objetivo e, depois de uma barra, o do passo aberto; nos pedidos e nos
   erros, o id do pedido; nas pessoas, o id da conta.
   Devolve: nada — abre a vista. */
function ir(s, resto) {
  var sec = seccaoDe(s);
  if (!sec) { sec = SECCOES.filter(function (x) { return x.se; })[0] || null; resto = ''; }
  if (!sec) return;
  s = sec.id;
  // a Operação, a Equipa, a tua chave e os avisos não têm nada depois da barra: um resto lá não fica no endereço
  resto = resto == null || s === 'operacao' || s === 'equipa' || s === 'chave' || s === 'avisos' ? '' : String(resto);
  fecharGaveta();
  nav(s);
  marcarEndereco(s, resto);
  if (typeof scrollTo === 'function') scrollTo(0, 0);
  if (s === 'kanban') abrirKanban(resto);
  else if (s === 'objetivos') abrirObjetivos(resto);
  else if (s === 'pedidos' || s === 'erros') {
    var lista = verLista(s === 'pedidos' ? 'pessoas' : 'erros', 'abertos');
    if (resto && lista && lista.then) lista.then(function () { if (seccao === s) verPedido(resto); });
  } else if (s === 'pessoas') { if (resto) verPessoa(resto); else verPessoas(); }
  else if (s === 'operacao') verOperacao();
  else if (s === 'rasto') verRastoEntrada(resto);
  else if (s === 'equipa') verEquipa();
  else if (s === 'chave') verChave();
  else if (s === 'avisos') abrirAvisos();
}
/* O Kanban: o quadro é do /equipa/kanban.js (verKanban), que carrega depois
   do guião. Sem ele — o ficheiro não chegou — diz-se isso, com o Recarregar,
   em vez de uma página em branco.
   Recebe: resto — '' ou a chave de um cartão ('KAN-77').
   Devolve: nada — abre o quadro, ou pinta o vazio. */
function abrirKanban(resto) {
  if (typeof verKanban === 'function') { verKanban(resto || ''); return; }
  el('conteudo').innerHTML = cabecalho('Kanban', 'As tarefas da equipa, coluna a coluna.') +
    vazioHtml('O quadro não carregou.', 'Falta o /equipa/kanban.js nesta página. Recarrega; se continuar, avisa quem programa.',
      '<button type="button" class="btn sm"' + comAcao('recarregar') + '>Recarregar</button>');
}
/* Os Objetivos: a lista, o objetivo e o passo são do /equipa/objetivos.js
   (verObjetivos), que carrega depois do guião. Sem ele, diz-se isso, com o
   Recarregar, como no Kanban.
   Recebe: resto — '' (a lista), o id de um objetivo, ou «objetivo/passo».
   Devolve: nada — abre a vista, ou pinta o vazio. */
function abrirObjetivos(resto) {
  if (typeof verObjetivos === 'function') { verObjetivos(resto || ''); return; }
  el('conteudo').innerHTML = cabecalho('Objetivos', 'Os teus objetivos e os roadmaps para lá chegar.') +
    vazioHtml('Os objetivos não carregaram.', 'Falta o /equipa/objetivos.js nesta página. Recarrega; se continuar, avisa quem programa.',
      '<button type="button" class="btn sm"' + comAcao('recarregar') + '>Recarregar</button>');
}
/* Os Avisos: a secção é do /equipa/avisos.js (verAvisos), que carrega depois
   do guião. Sem ele, diz-se isso, com o Recarregar, como nos Objetivos.
   Devolve: nada — abre a vista, ou pinta o vazio. */
function abrirAvisos() {
  if (typeof verAvisos === 'function') { verAvisos(); return; }
  el('conteudo').innerHTML = cabecalho('Avisos', '') +
    vazioHtml('Os avisos não carregaram.', 'Falta o /equipa/avisos.js nesta página. Recarrega; se continuar, avisa quem programa.',
      '<button type="button" class="btn sm"' + comAcao('recarregar') + '>Recarregar</button>');
}
// conta os que estão por tratar numa lista que não está à vista, para o crachá da barra
// Recebe: tipo — 'pessoas' ou 'erros' (string).
// Devolve: nada — acerta a contagem e repinta a barra (um erro aqui fica calado).
function contar(tipo) {
  pedir('/api/equipa/pedidos?tipo=' + tipo + '&estado=abertos').then(function (d) {
    contagens[tipo] = (d.pedidos || []).length;
    pintarNav();
  }).catch(function () {});
}

/* ------------------------- pedidos e erros (lista) ----------------------- */

var LISTAS = {
  pessoas: {
    titulo: 'Pedidos de ajuda',
    sub: 'O que as pessoas escrevem na app. A resposta chega à app e por email.',
    vazio: 'Quando alguém escrever na app, o pedido aparece aqui.',
  },
  erros: {
    titulo: 'Erros',
    sub: 'O que a app e o servidor apanham, e os limites atingidos, agrupado: o mesmo erro soma as vezes e as pessoas.',
    vazio: 'Quando a app ou o servidor apanharem um erro, aparece aqui.',
  },
};
// quem opera vê as sugestões e os pedidos sobre os dados, e não os de ajuda (lib/papeis.js:DAS_PESSOAS, KAN-505)
if (eu.cats.indexOf('user') < 0) {
  LISTAS.pessoas = {
    titulo: 'Sugestões e dados pessoais',
    sub: 'As ideias que as pessoas enviam pela app, e os pedidos sobre os dados delas. A resposta chega à app e por email.',
    vazio: 'Quando alguém enviar uma sugestão, ou um pedido sobre os dados, aparece aqui.',
  };
}
// os tipos de pedido que a app manda, por extenso
var KINDS = { problema: 'Problema', sugestao: 'Sugestão', dados: 'Dados pessoais' };
// o que a pessoa pede num pedido sobre os dados pessoais (lib/pedidos-de-dados.js:DIREITOS)
var DIREITOS = { copia: 'Quer uma cópia dos dados', corrigir: 'Quer corrigir dados', apagar: 'Quer apagar os dados', opor: 'Opõe-se a um tratamento' };
// as categorias técnicas, entre as quais um erro pode mudar (a de pessoas não se cruza)
var TECNICAS = ['client', 'server', 'infra', 'seguranca'];

/* A lista de pedidos (tipo 'pessoas') ou de erros (tipo 'erros'), filtrada
   no servidor: e é o estado ('abertos' ou '' para todos) e q o texto da
   procura, feita com Enter no campo. O filtro fica na variável estado para
   a procura não o perder; cada linha abre o pedido ao lado. Nos pedidos há
   também o filtro de quem os tomou (KAN-532).
   Recebe: tipo — 'pessoas' ou 'erros' (string); e — o estado do filtro
   ('abertos' ou '' para todos); q (opcional) — o texto da procura; dono
   (opcional) — 'meus', 'sem-dono' ou 'dados' (os que são sobre os dados
   pessoais).
   Devolve: a promessa da lista pintada (resolve também quando falha: o erro
   já ficou no ecrã) — o ir abre o pedido do endereço depois dela. */
function verLista(tipo, e, q, dono) {
  estado = e;
  dono = dono || '';
  q = String(q || '').trim();
  // a lista, sem pedido aberto: o endereço deixa de dizer um
  marcarEndereco(tipo === 'pessoas' ? 'pedidos' : 'erros', '');
  var url = '/api/equipa/pedidos?tipo=' + tipo + '&estado=' + encodeURIComponent(e) +
    (q ? '&q=' + encodeURIComponent(q) : '') + (dono ? '&dono=' + dono : '');
  // o título fica no sítio enquanto a lista vem: só o miolo espera
  el('conteudo').innerHTML = cabecalho(LISTAS[tipo].titulo, LISTAS[tipo].sub) + esperaHtml();
  return pedir(url).then(function (d) {
    var pedidos = d.pedidos || [];
    if (e === 'abertos' && !q && !dono) { contagens[tipo] = pedidos.length; pintarNav(); }
    listaAtual = { tipo: tipo, e: e, q: q, dono: dono, pedidos: pedidos, aAcabar: d.dadosAAcabar || 0, comProducao: !!d.comProducao, semProducao: !!d.semProducao };
    pintarPedidos('', '');
  }).catch(falha);
}

/* O filtro de quem tomou os pedidos que a lista tem ligado.
   Devolve: 'meus', 'sem-dono', 'dados' ou ''. */
function donoAtual() { return (listaAtual && listaAtual.tipo === 'pessoas' && listaAtual.dono) || ''; }

/* A pessoa escreveu num pedido por concluir depois da última resposta da
   equipa (KAN-534): é a novidade que a linha da lista mostra.
   Recebe: p — o pedido, como vem da lista (ultima_de: 'pessoa' ou 'resposta').
   Devolve: true ou false. */
function mensagemPorLer(p) { return p.ultima_de === 'pessoa' && p.status !== 'concluido'; }

/* Há quanto tempo um pedido espera, por extenso.
   Recebe: desde — o instante (ms).
   Devolve: «espera há 2 dias», «espera há 3 horas» ou «agora». */
function haQuantoEspera(desde) {
  var min = Math.floor((Date.now() - desde) / 60000), h = Math.floor(min / 60), d = Math.floor(h / 24);
  var n = d || h || min, nome = d ? 'dia' : h ? 'hora' : 'minuto';
  return n < 1 ? 'agora' : 'espera há ' + n + ' ' + nome + (n === 1 ? '' : 's');
}

/* A data-limite de um pedido sobre os dados pessoais, por extenso (KAN-525).
   Recebe: prazo — 'AAAA-MM-DD'; a — { aviso, dias }, como vem do servidor
   (lib/pedidos-de-dados.js:avisoDoPrazo).
   Devolve: o HTML: «responder até 01/02/2027», com o que falta, a vermelho, na
   última semana e depois dela. */
function prazoDosDados(prazo, a) {
  var n = Math.abs(a.dias), dias = n + (n === 1 ? ' dia' : ' dias');
  var falta = a.aviso === 'passou' ? 'o prazo passou há ' + dias : n === 0 ? 'o prazo acaba hoje' : (n === 1 ? 'falta ' : 'faltam ') + dias;
  return 'responder até ' + esc(prazo.split('-').reverse().join('/')) + (a.aviso ? ' · <b class="rq-atraso">' + falta + '</b>' : '');
}

/* No dev, de onde é um erro: da produção ou daqui (KAN-507).
   Recebe: p — o erro, como vem da lista (origem: 'producao', ou nada).
   Devolve: o HTML da marca. */
function deOnde(p) { return p.origem === 'producao' ? badge('dg', 'Produção') : badge('', 'Dev'); }

/* Uma linha da lista: o estado, o tipo, quando, o assunto e quem escreveu. Num
   pedido de ajuda por concluir, o quando é o tempo de espera, e uma primeira
   resposta fora do prazo diz-se por palavras e pela cor (KAN-532).
   Recebe: p — o pedido (como vem da lista do servidor); ativo — true quando é o que está aberto ao lado.
   Devolve: string HTML com a linha (um botão que abre o pedido). */
function linhaPedido(p, ativo) {
  var tecnico = p.category !== 'user';
  var quem = p.pessoas > 1 ? p.pessoas + ' pessoas' : esc(p.nome || p.email || p.user_id || '');
  return '<button type="button" class="rq"' + (ativo ? ' aria-current="true"' : '') + comAcao('verPedido', [p.id]) + '>' +
    '<span class="rq-topo">' + selo(p) + badge('', esc(tecnico ? (CATS[p.category] || p.category) : (KINDS[p.kind] || p.kind || 'Pedido'))) +
    (tecnico && listaAtual && listaAtual.comProducao ? deOnde(p) : '') +
    '<span class="sub n rq-quando' + (p.atrasado ? ' rq-atraso' : '') + '">' + (p.vez ? haQuantoEspera(p.desde) : quando(p.updated_at || p.created_at)) + '</span></span>' +
    '<span class="rq-tit">' + esc(p.subject) + '</span>' +
    '<span class="sub n">' + quem +
    (p.n > 1 ? ' · ' + esc(p.n) + ' vezes' : '') +
    (p.versao ? ' · versão ' + esc(p.versao) : '') +
    (p.pedido ? ' · à espera da produção' : '') +
    (p.category === 'seguranca' ? (p.refused_at ? ' · recusado' : p.status === 'concluido' ? '' : p.accepted_at ? ' · aceite' : ' · por decidir')
      : tecnico || p.status === 'concluido' && !p.refused_at ? ''
      : p.prazo ? ' · ' + prazoDosDados(p.prazo, p.prazoAviso)
      : p.refused_at ? ' · recusado' : p.proposta ? ' · resposta por enviar' : p.accepted_at ? ' · aceite' : ' · por decidir') +
    (p.atrasado ? ' · <b class="rq-atraso">sem resposta há mais de 1 dia útil</b>' : '') +
    (mensagemPorLer(p) ? ' · <b class="rq-nova">mensagem nova da pessoa</b>' : '') +
    (p.junto_a ? ' · junto a #' + esc(curto(p.junto_a)) : p.juntos ? ' · com mais ' + p.juntos + (p.juntos === 1 ? ' junto' : ' juntos') : '') +
    (p.cartao ? ' · KAN-' + esc(p.cartao) : '') +
    (p.assignee_nome ? ' · tomado por ' + esc(p.assignee_nome) : ' · #' + esc(curto(p.id))) + '</span></button>';
}

/* As linhas da lista. Nos pedidos de ajuda vão em grupos, pela ordem em que o
   servidor as manda: à espera da equipa, à espera da pessoa, e os concluídos.
   Recebe: l — a listaAtual; ativo — o id do pedido aberto ('' sem nenhum).
   Devolve: string HTML. */
function linhasDaLista(l, ativo) {
  var linhas = function (ps) { return ps.map(function (p) { return linhaPedido(p, p.id === ativo); }).join(''); };
  if (l.tipo !== 'pessoas') return linhas(l.pedidos);
  return [['nossa', 'À espera de nós'], ['pessoa', 'À espera da pessoa'], ['', 'Concluídos']].map(function (g) {
    var ps = l.pedidos.filter(function (p) { return (p.vez || '') === g[0]; });
    // o pedido a que se acabou de responder muda de grupo, e vai para o fim dele
    if (g[0]) ps.sort(function (a, b) { return l.dono === 'dados' ? a.prazo_at - b.prazo_at : a.desde - b.desde; });
    return ps.length ? '<h2 class="rq-grupo">' + g[1] + ' <span class="n">' + ps.length + '</span></h2>' + linhas(ps) : '';
  }).join('');
}

/* Pinta a vista dos pedidos a partir da listaAtual: o cabeçalho, a lista
   (com a procura e os filtros) e, ao lado, o pedido aberto — ou o convite a
   escolher um. Abaixo dos 1200px o CSS mostra um de cada vez.
   Recebe: detalhe — o HTML do pedido aberto ('' sem nenhum); ativo — o id do
   pedido aberto ('' sem nenhum), para marcar a linha.
   Devolve: nada — redesenha o conteúdo. */
function pintarPedidos(detalhe, ativo) {
  var l = listaAtual, cfg = LISTAS[l.tipo];
  var n = l.e === 'abertos' && !l.q && !l.dono ? l.pedidos.length : contagens[l.tipo];
  // «Meus» e «Sem dono» ligam-se e desligam-se, por cima de Por tratar ou de Todos
  var dono = function (rotulo, d) { return chip(rotulo, l.dono === d, comAcao('filtrarDono', [l.tipo, l.dono === d ? '' : d])); };
  var topo = '<div class="pd-lista-topo">' +
    '<label class="procura">' + ic('procurar') + '<input id="q" type="search" placeholder="Pesquisar…" ' +
    'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" ' +
    'aria-label="Procurar por assunto, texto, nome ou email" value="' + esc(l.q) + '"' + ligarA('enter', 'procurarLista', [l.tipo]) + '></label>' +
    '<div class="chips">' +
    chip('Por tratar' + (n != null ? ' <span class="n">' + esc(n) + '</span>' : ''), l.e === 'abertos', comAcao('verLista', [l.tipo, 'abertos'])) +
    chip('Todos', l.e === '', comAcao('verLista', [l.tipo, ''])) + '</div>' +
    (l.tipo === 'pessoas' ? '<div class="chips">' + dono('Meus', 'meus') + dono('Sem dono', 'sem-dono') +
      (eu.dados ? dono('Dados pessoais', 'dados') : '') + '</div>' : '') +
    // o aviso da última semana, em qualquer filtro (KAN-525)
    (l.aAcabar && l.dono !== 'dados' ? '<button type="button" class="pd-faixa"' + comAcao('filtrarDono', [l.tipo, 'dados']) + '>' +
      (l.aAcabar === 1 ? '1 pedido sobre dados pessoais tem' : l.aAcabar + ' pedidos sobre dados pessoais têm') + ' o prazo a acabar ou já passado</button>' : '') + '</div>';
  // a base da equipa não respondeu: diz-se, para ninguém ler a lista como completa (KAN-507)
  if (l.semProducao) topo += '<p class="sub rq-atraso" role="status">Não deu para ler os erros de produção. Aqui estão só os do dev.</p>';
  var linhas = l.pedidos.length
    ? linhasDaLista(l, ativo)
    : '<div class="pd-vazio">' + vazioHtml(
        l.q ? 'Nada para “' + esc(l.q) + '”.' : l.dono === 'meus' ? 'Não tomaste nenhum destes pedidos.' : l.dono === 'dados' ? 'Nenhum pedido sobre dados pessoais.' : l.dono ? 'Todos estes pedidos já têm dono.' : l.e === 'abertos' ? 'Nada por tratar.' : 'Ainda não há nada aqui.',
        l.q ? 'Experimenta outra palavra, ou procura em Todos.' : l.dono ? 'Toca outra vez no filtro para ver os outros.' : cfg.vazio) + '</div>';
  el('conteudo').innerHTML = cabecalho(cfg.titulo, cfg.sub) +
    '<div class="pd' + (detalhe ? ' com-det' : '') + '">' +
    '<section class="card pd-lista" aria-label="' + esc(cfg.titulo) + '">' + topo + '<div>' + linhas + '</div></section>' +
    (detalhe || '<section class="card pd-det pd-det-vazio">' +
      vazioHtml('Escolhe um pedido da lista.', 'Lês o que a pessoa escreveu, vês quem é e respondes daqui.') + '</section>') +
    '</div>';
}

/* --------------------------- um pedido (detalhe) ------------------------- */

/* O detalhe de um pedido: o texto e o contexto, a ficha de quem escreveu,
   o fio de respostas e notas internas, os outros pedidos da mesma pessoa
   e a caixa de responder com as respostas-tipo. Pinta-se ao lado da lista
   quando ela é do mesmo tipo; senão sozinho, com o Voltar. Os modelos
   carregam-se à primeira vez e ficam em cache na variável modelos.
   Recebe: id — o id do pedido (string, como vem das linhas da lista); texto
   (opcional) — o que se estava a escrever, para voltar à caixa.
   Devolve: nada — redesenha a vista com o detalhe. */
function verPedido(id, texto) {
  if (/^prod-/.test(id)) { verErroDeProducao(id); return; }
  // no telemóvel o pedido toma o lugar da lista: começa-se a lê-lo do cimo
  if (typeof matchMedia === 'function' && matchMedia('(max-width: 1199px)').matches && typeof scrollTo === 'function') scrollTo(0, 0);
  if (listaAtual) pintarPedidos('<section class="card pd-det">' + esperaHtml() + '</section>', id);
  else aCarregar();
  pedidoAberto = id;
  var m = modelos == null ? pedir('/api/equipa/modelos').then(function (d) { modelos = d.modelos || []; }) : Promise.resolve();
  Promise.all([pedir('/api/equipa/pedidos/' + encodeURIComponent(id)), m]).then(function (rs) {
    var d = rs[0], p = d.pedido;
    var tipo = p.category === 'user' ? 'pessoas' : 'erros';
    ultimaLida = ultimaDaPessoa(d.msgs);
    grupoAberto = d.grupo || null;
    camposAbertos = p.category === 'user' ? d.campos || {} : {};
    nav(tipo === 'pessoas' ? 'pedidos' : 'erros');
    // o endereço diz o pedido aberto: recarregar ou partilhar a ligação volta a ele
    marcarEndereco(seccao, p.id);
    if (listaAtual && listaAtual.tipo === tipo) {
      // a linha da lista acompanha o que o pedido é agora (depois de responder, tomar, concluir)
      listaAtual.pedidos.forEach(function (x) {
        if (x.id === p.id) {
          x.status = p.status; x.assignee_nome = p.assignee_nome; x.updated_at = p.updated_at;
          x.junto_a = p.junto_a; x.cartao = p.cartao;
          if (d.grupo) x.juntos = d.grupo.juntos.filter(function (j) { return j.direto; }).length;
          x.accepted_at = p.accepted_at; x.refused_at = p.refused_at; x.proposta = p.draft_reply != null;
          x.ultima_de = ((d.msgs || []).filter(function (m) { return m.tipo !== 'nota'; }).pop() || {}).tipo;
          if (d.dados) { x.prazo = d.dados.prazo; x.prazoAviso = d.dados; }
          if (d.vez) { x.vez = d.vez.vez; x.desde = d.vez.desde; x.atrasado = d.vez.atrasado; }
        }
      });
      pintarPedidos(detalhePedido(d, tipo, true), p.id);
    } else {
      document.title = (tipo === 'pessoas' ? 'Pedido' : 'Erro') + ' · Rendorium Equipa';
      el('conteudo').innerHTML = '<div class="pd com-det">' + detalhePedido(d, tipo, false) + '</div>';
    }
    if (texto && el('resposta')) { el('resposta').value = texto; contarCaracteres(el('resposta')); verCampos(); }
    // o «Ver o rasto» de quem escreveu chega à parte: o pedido já está no ecrã
    if (d.quem && !d.quem.desconhecido) rastoDoPedido(p.id);
  }).catch(falha);
}

/* A última mensagem da pessoa que o pedido aberto mostra: vai com o responder,
   o concluir e o recusar, e o servidor trava-os se ela tiver escrito depois
   (equipa-api.js:sqlSemMensagemNova). */
var ultimaLida = '';
/* O id da última mensagem da pessoa num fio.
   Recebe: msgs — o fio, pela ordem do tempo.
   Devolve: o id, ou '' sem nenhuma. */
function ultimaDaPessoa(msgs) {
  return ((msgs || []).filter(function (x) { return x.tipo === 'pessoa'; }).pop() || {}).id || '';
}

// os valores dos campos das respostas-tipo para o pedido aberto, como vieram do servidor (equipa-api.js:camposDoPedido)
var camposAbertos = {};
/* Os valores que se trocam já na caixa. Com pedidos juntos por concluir, o
   [nome] e o [pedido] ficam por trocar: quem os troca é o «Enviar a todos»,
   cada um com os da pessoa, ou o «Responder», com os deste pedido.
   Recebe: g — o grupo do pedido (pode faltar).
   Devolve: { nome, pedido, versao, eu }, só com os que se trocam já. */
function camposParaACaixa(g) {
  return porConcluirDoGrupo(g).length ? { versao: camposAbertos.versao, eu: camposAbertos.eu } : camposAbertos;
}
/* Diz, debaixo da caixa de responder, os campos que ainda estão por trocar.
   Recebe: texto — o que está na caixa.
   Devolve: o HTML da linha, '' sem nenhum. */
function avisoDosCampos(texto) {
  if (!camposAbertos.pedido) return '';
  var faltam = camposPorTrocar(texto), juntos = porConcluirDoGrupo(grupoAberto).length;
  var sozinhos = faltam.filter(function (c) { return juntos && trocarCampos(c, camposAbertos) !== c; });
  var mao = faltam.filter(function (c) { return sozinhos.indexOf(c) < 0; });
  return (mao.length ? '<b class="rq-atraso">' + 'Por trocar: ' + esc(mao.join(', ')) + '</b>. Escreve o valor no lugar antes de enviares.' : '') +
    (sozinhos.length ? (mao.length ? ' ' : '') + esc(sozinhos.join(' e ')) + (sozinhos.length === 1 ? ' troca-se' : ' trocam-se') + ' ao enviar, com os dados de cada pessoa.' : '');
}
// Atualiza a linha dos campos por trocar com o que está na caixa. Devolve: nada.
function verCampos() {
  var a = el('respostaCampos');
  if (a) a.innerHTML = avisoDosCampos(textoDaCaixa());
}
/* Põe o cursor no primeiro campo por trocar da caixa, já escolhido: escrever
   troca-o.
   Recebe: caixa — a textarea; campo — o campo, como está escrito.
   Devolve: nada. */
function irAoCampo(caixa, campo) {
  var i = caixa.value.indexOf(campo);
  caixa.focus();
  if (i > -1 && caixa.setSelectionRange) caixa.setSelectionRange(i, i + campo.length);
}

// os pedidos juntos ao que está aberto, como vieram do servidor (lib/pedidos-juntos.js:grupoDoPedido)
var grupoAberto = null;
/* Os outros pedidos do grupo aberto que ainda estão por concluir: são os que
   o «Enviar a todos» alcança.
   Recebe: g — o grupo (pode faltar).
   Devolve: a lista. */
function porConcluirDoGrupo(g) {
  return ((g && g.juntos) || []).filter(function (j) { return j.status !== 'concluido'; });
}

/* O bloco «O mesmo problema» ao lado do pedido (KAN-531): a que pedido ou
   cartão está junto, os que estão juntos a ele, e o «Juntar a…».
   Recebe: p — o pedido; g — o grupo dele (pode faltar).
   Devolve: o HTML, ou '' num pedido sem nada junto e já concluído. */
function blocoDosJuntos(p, g) {
  if (!g) return '';
  var h = '', aberto = p.status !== 'concluido';
  if (g.principal) {
    h += '<button type="button" class="lado-linha"' + comAcao('verPedido', [g.principal.id]) + '><span class="sub">Junto a #' + esc(curto(g.principal.id)) +
      ' · </span><span class="lado-tit">' + esc(g.principal.subject) + '</span></button>';
  }
  else if (g.deOutro) h += '<p class="sub">Está junto a um pedido que o teu cargo não vê.</p>';
  // o principal já não existe (a conta foi apagada): diz-se, e separa-se
  else if (p.junto_a) h += '<p class="sub">O pedido principal já não existe.</p>';
  if (p.junto_a) h += '<button type="button" class="btn sm"' + comAcao('separarPedido', [p.id, 'pedido', p.id]) + '>Separar do principal</button>';
  if (g.cartao) {
    h += '<p class="sub">Ligado ao cartão KAN-' + esc(g.cartao) + '.</p>' +
      '<button type="button" class="btn sm"' + comAcao('separarPedido', [p.id, 'cartao', p.id]) + '>Separar do cartão</button>';
  }
  h += g.juntos.map(function (j) {
    return '<div class="junto"><button type="button" class="lado-linha"' + comAcao('verPedido', [j.id]) + '><span class="sub">' + esc(ESTADOS[j.status] || j.status) +
      ' · #' + esc(curto(j.id)) + ' · ' + esc(j.nome || 'Conta que já não existe') + '</span><span class="lado-tit">' + esc(j.subject) + '</span>' +
      (j.nova ? '<b class="rq-nova">mensagem nova da pessoa</b>' : '') +
      '<span class="sub junto-txt">' + esc(j.trecho) + '</span></button>' +
      (j.direto ? '<button type="button" class="btn sm" aria-label="Separar ' + esc(j.subject) + '"' + comAcao('separarPedido', [j.id, 'pedido', p.id]) + '>Separar</button>' : '') + '</div>';
  }).join('');
  // um principal com pedidos juntos já não se junta a outro: só se liga a um cartão
  var principal = g.juntos.some(function (j) { return j.direto; });
  if (aberto && !p.junto_a && !g.cartao) {
    h += '<button type="button" class="btn sm"' + comAcao('juntarPedido', [p.id, principal ? 'cartao' : '']) + '>' + (principal ? 'Ligar a um cartão…' : 'Juntar a…') + '</button>';
  }
  return h ? '<p class="lbl pd-lbl-sep">O mesmo problema</p>' + h : '';
}

/* Os erros que a app apanhou à pessoa nos 7 dias antes do pedido (KAN-524). Quem
   não vê os erros lê a mensagem, sem a ligação.
   Recebe: e — { lista, mais }, do servidor (pode faltar).
   Devolve: o HTML, ou '' sem a informação. */
function blocoDosErros(e) {
  if (!e) return '';
  return '<p class="lbl pd-lbl-sep">Erros nos 7 dias antes</p>' + (e.lista.length ? e.lista.map(function (x) {
    var dentro = '<span class="sub">' + data(x.at) + (x.versao ? ' · versão ' + esc(x.versao) : '') + '</span><span class="lado-tit quebra">' + esc(x.subject) + '</span>';
    return x.abre ? '<button type="button" class="lado-linha lado-erro"' + comAcao('verPedido', [x.id]) + '>' + dentro + '</button>'
      : '<p class="lado-erro">' + dentro + '</p>';
  }).join('') + (e.mais ? '<p class="sub">Há mais: estes são os ' + e.lista.length + ' mais recentes.</p>' : '')
    : '<p class="sub">A app não apanhou nenhum erro novo a esta pessoa.</p>');
}

/* A janela «Juntar a…»: o número de outro pedido, ou o de um cartão. Os pedidos
   por concluir que a lista tem à vista escolhem-se com um toque.
   Recebe: id — o pedido que se junta; so — 'cartao' para pedir só um cartão.
   Devolve: nada — abre a janela; ao confirmar, junta e reabre o pedido. */
function juntarPedido(id, so) {
  var cartao = so === 'cartao', outros = cartao ? [] : ((listaAtual && listaAtual.tipo === 'pessoas' && listaAtual.pedidos) || []).filter(function (x) {
    return x.category === 'user' && x.id !== id && x.status !== 'concluido' && !x.junto_a;
  });
  formulario(cartao ? 'Ligar a um cartão' : 'Juntar o pedido', [{
    nome: 'a', rotulo: cartao ? 'Cartão' : 'Juntar a', max: 40, exemplo: cartao ? 'Ex: KAN-12' : 'Ex: #1A2B3C4D ou KAN-12',
    ajuda: cartao ? 'O número do cartão do kanban que resolve o problema.' : 'O número do pedido principal, ou o do cartão do kanban que resolve o problema.',
  }], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/juntar', { a: v.a })
      .then(function () { avisar('Pedido junto.'); verPedido(id, textoDaCaixa()); });
  }, {
    texto: 'Serve para responder a todos de uma vez. Cada pessoa continua a ver só o pedido dela.',
    extra: outros.length ? '<p class="lbl">Pedidos por concluir</p><div class="junto-escolha">' + outros.map(function (x) {
        return '<button type="button" class="menu-op"' + comAcao('escolherPrincipal', [curto(x.id)]) + '><span class="sub">#' + esc(curto(x.id)) + ' · ' +
          esc(x.nome || x.email || '') + '</span><span class="lado-tit">' + esc(x.subject) + '</span></button>';
      }).join('') + '</div>' : '',
    botao: cartao ? 'Ligar' : 'Juntar',
  });
}
// Escreve no campo da janela o pedido que se tocou. Recebe: numero — os 8 primeiros algarismos do id. Devolve: nada.
function escolherPrincipal(numero) {
  var c = el('campo-a');
  if (c) { c.value = '#' + numero; marcarErro('campo-a', ''); }
}
// O que está escrito na caixa de responder, para não se perder quando o pedido se volta a pintar. Devolve: o texto.
function textoDaCaixa() { return el('resposta') ? String(el('resposta').value || '') : ''; }

/* Separa um pedido do principal ou do cartão: fica como estava antes de se
   juntar. Não pede confirmação, porque volta a juntar-se do mesmo modo.
   Recebe: id — o pedido que se separa; de — 'pedido' ou 'cartao'; volta — o
   pedido que fica aberto.
   Devolve: nada — grava e reabre o pedido. */
function separarPedido(id, de, volta) {
  enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/separar', { de: de })
    .then(function () { avisar('Pedido separado.'); verPedido(volta, textoDaCaixa()); })
    .catch(function (e) { avisar(e.message, 'erro'); });
}

/* «Enviar a todos»: mostra quem recebe e, confirmado, responde a este pedido e
   aos juntos por concluir, e conclui-os. O servidor deixa por enviar os que a
   pessoa mudou entretanto, e o aviso diz quantos.
   Recebe: id — o pedido aberto.
   Devolve: nada — abre a janela de confirmação. */
function enviarATodos(id) {
  var t = textoDaCaixa().trim(), lida = ultimaLida, juntos = porConcluirDoGrupo(grupoAberto);
  if (!t) { marcarErro('resposta', 'Escreve a resposta primeiro.'); el('resposta').focus(); return; }
  var faltam = camposPorTrocar(trocarCampos(t, camposAbertos));
  if (faltam.length) { marcarErro('resposta', fraseDosCampos(faltam)); irAoCampo(el('resposta'), faltam[0]); return; }
  // o nome ou o número deste pedido escritos à mão chegavam às outras pessoas
  var deste = [camposAbertos.nome, camposAbertos.pedido].filter(function (v) { return v && t.indexOf(v) > -1; });
  formulario('Enviar a todos', [], function () {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/enviar-a-todos', {
      texto: t, ultima: lida, vistos: juntos.map(function (j) { return { id: j.id, ultima: j.ultima }; }),
    }).then(function (r) {
      var n = (r.porEnviar || []).length, feitos = r.enviados === 1 ? 'Respondido e concluído 1 pedido.' : 'Respondidos e concluídos ' + r.enviados + ' pedidos.';
      if (!n) avisar(feitos);
      else avisar(feitos + (n === 1 ? ' Ficou 1 por enviar: a pessoa escreveu entretanto, ou o pedido mudou.' : ' Ficaram ' + n + ' por enviar: as pessoas escreveram entretanto, ou os pedidos mudaram.'), 'erro');
      verPedido(id);
    }, function (e) {
      if (e.codigo === 'mensagem-nova') verPedido(id, t);
      throw e;
    });
  }, {
    texto: 'Cada pessoa recebe esta resposta no pedido dela e por email, e os ' + (juntos.length + 1) + ' pedidos ficam concluídos. O texto é o mesmo para todos' +
      (camposPorTrocar(t).length ? ', e cada pessoa recebe os dados dela em ' + esc(camposPorTrocar(t).join(' e ')) : '') + ': confirma que não fala de ninguém em particular.',
    extra: (deste.length ? '<p class="erro-txt">O texto tem «' + esc(deste.join('» e «')) + '», que é só deste pedido. As outras pessoas também o vão ler.</p>' : '') +
      '<ul class="junto-lista"><li>Este pedido</li>' + juntos.map(function (j) {
        return '<li>' + esc(j.nome || 'Conta que já não existe') + ' · ' + esc(j.subject) + (j.nova ? ' · <b class="rq-nova">mensagem nova da pessoa</b>' : '') + '</li>';
      }).join('') + '</ul><p class="ms-texto junto-resposta">' + esc(t) + '</p>',
    botao: 'Enviar a ' + (juntos.length + 1),
  });
}

/* As capturas de ecrã de um pedido ou de uma mensagem da pessoa (KAN-533):
   miniaturas que abrem a imagem inteira num separador novo.
   Recebe: id — o pedido; ids — as capturas (pode faltar).
   Devolve: o HTML, ou '' sem capturas. */
function capturasDoFio(id, ids) {
  if (!ids || !ids.length) return '';
  return '<div class="ms-caps">' + ids.map(function (c, i) {
    var url = '/api/equipa/pedidos/' + encodeURIComponent(id) + '/capturas/' + encodeURIComponent(c);
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener" aria-label="Abrir a captura ' + (i + 1) + ' de ' + ids.length + ' num separador novo">' +
      '<img src="' + esc(url) + '" alt="Captura ' + (i + 1) + '" loading="lazy" width="96" height="96"></a>';
  }).join('') + '</div>';
}

/* Em que ponto está o cartão do pedido, na produção (KAN-504), e se já se pode
   responder. Num pedido concluído só se diz o ponto.
   Recebe: p — o pedido; c — { chave, nome, frase }, do servidor (pode faltar).
   Devolve: o HTML, ou '' num pedido sem cartão. */
function pontoDoCartao(p, c) {
  if (!c) return '';
  return '<p class="sub"><b>' + esc(c.nome) + '</b> · cartão ' + esc(c.chave) + (p.status === 'concluido' ? '' : '. ' + esc(c.frase)) + '</p>';
}

/* O HTML do pedido aberto: o cabeçalho (estado, assunto, de onde veio e o
   Tomar para mim), o fio, a caixa de responder e, ao lado, quem escreveu.
   Recebe: d — a resposta do servidor ({pedido, msgs, quem, outros}); tipo —
   'pessoas' ou 'erros'; comLista — true quando a lista está ao lado (o
   Voltar só aparece no telemóvel).
   Devolve: string HTML com o cartão do pedido. */
function detalhePedido(d, tipo, comLista) {
  var p = d.pedido, q = d.quem, tecnico = p.category !== 'user';
  var meu = p.assignee === eu.discordId;
  var meta = ['#' + esc(curto(p.id)), esc(tecnico ? (CATS[p.category] || p.category) : (KINDS[p.kind] || p.kind || 'Pedido'))];
  if (p.versao) meta.push('versão ' + esc(p.versao));
  if (p.n > 1) meta.push(esc(p.n) + ' vezes');
  meta.push(data(p.created_at));
  if (p.assignee_nome) meta.push(meu ? 'tomado por ti' : 'tomado por ' + esc(p.assignee_nome));

  var cab = '<div class="pd-det-cab">' +
    '<button type="button" class="btn sm ghost pd-voltar' + (comLista ? '' : ' sempre') + '"' +
    (comLista ? comAcao('filtrarDono', [tipo, listaAtual.dono || '']) : comAcao('verLista', [tipo, 'abertos'])) + '>' + ic('voltar') +
    (tipo === 'pessoas' ? 'Voltar aos pedidos' : 'Voltar aos erros') + '</button>' +
    '<div class="pd-det-tit"><div class="rq-topo">' + selo(p) + '</div><h2>' + esc(p.subject) + '</h2>' +
    '<p class="sub n">' + meta.join(' · ') + '</p>' +
    /* no dev, um pedido aceite tem o seu cartão no kanban (o servidor diz a
       chave em d.cartao): leva lá, aberto */
    (d.cartao && DADOS.kanban ? '<p class="sub">No kanban: <button type="button" class="ligacao"' + comAcao('ir', ['kanban', d.cartao]) + '>' +
      'Cartão ' + esc(d.cartao) + '</button></p>' : '') + pontoDoCartao(p, d.ponto) + '</div>' +
    '<button type="button" class="btn"' + comAcao('agir', [p.id, 'atribuir']) + '>' + (meu ? 'Largar' : 'Tomar para mim') + '</button></div>';

  var autor = q && !q.desconhecido ? esc(q.nome || q.email) : 'Conta que já não existe';
  var fio = '<div class="ms"><p class="ms-quem">' + autor + ' · ' + data(p.created_at) + '</p>' +
    '<p class="ms-texto' + (tecnico ? ' mono' : '') + '">' + esc(p.body) + '</p>' + capturasDoFio(p.id, d.capturas) + '</div>' +
    (p.context ? '<p class="sub pd-contexto"><span class="lbl">Contexto</span><span>' + esc(p.context) + '</span></p>' : '');
  // resposta de antes do fio existir (ou escrita por um caminho antigo):
  // está na coluna reply e a pessoa vê-a — a equipa também tem de a ver
  if (!(d.msgs || []).some(function (x) { return x.tipo === 'resposta'; }) && p.reply) {
    fio += '<div class="ms equipa"><p class="ms-quem">Resposta enviada (registo antigo)</p><p class="ms-texto">' + esc(p.reply) + '</p></div>';
  }
  // o fio: o que a pessoa acrescentou, as respostas que ela vê e as notas que só a equipa vê
  fio += (d.msgs || []).map(function (x) {
    if (x.tipo === 'pessoa') {
      return '<div class="ms pessoa"><p class="ms-quem">Mensagem da pessoa · ' + autor + ' · ' + data(x.at) + '</p><p class="ms-texto">' + esc(x.texto) + '</p>' + capturasDoFio(p.id, x.capturas) + '</div>';
    }
    var nota = x.tipo === 'nota';
    return '<div class="ms ' + (nota ? 'nota' : 'equipa') + '"><p class="ms-quem">' + (nota ? 'Nota interna · ' : 'Resposta · ') +
      esc(x.nome || x.autor) + ' · ' + data(x.at) + '</p><p class="ms-texto">' + esc(x.texto) + '</p></div>';
  }).join('');

  // a categoria: só entre as técnicas (a de pessoas decide o que a pessoa vê, e não se cruza)
  var categoria = !tecnico ? '' : '<div class="pd-cat"><span class="lbl">Categoria</span><div class="chips">' +
    TECNICAS.map(function (c) {
      return c === p.category
        ? '<span class="chip on" aria-current="true">' + esc(CATS[c] || c) + '</span>'
        : chip(esc(CATS[c] || c), false, comAcao('mudarCategoria', [p.id, c]));
    }).join('') + '</div></div>';

  /* a decisão, só nos pedidos das pessoas, pelo caminho que o servidor
     garante (passoDoPedido): primeiro tomá-lo; depois quem o tomou aceita ou
     recusa (recusar conclui-o, com a justificação para a pessoa); aceite,
     responde-se, pede-se ou não para ver a conta, e conclui-se. O bloco diz o
     estado e o próximo passo. Decidido, fica quem decidiu e quando. */
  var decisao = '', passo = tecnico ? '' : passoDoPedido(p);
  // ver a conta é do suporte e do master: a quem só opera, o bloco só aparece se alguém já a pediu
  var pedeConta = eu.cats.indexOf('user') > -1;
  if (d.dados) decisao = blocoDosDados(p, d.dados, passo);
  else if (!tecnico) {
    var quemAceitou = esc(p.accepted_by_nome || p.accepted_by || 'alguém da equipa');
    if (p.refused_at) decisao = '<p class="sub n pd-decidido">Recusado por ' + esc(p.refused_by_nome || p.refused_by || 'alguém da equipa') + ' · ' + data(p.refused_at) + '</p>';
    else if (passo === 'concluido' && p.accepted_at) {
      decisao = '<p class="sub n pd-decidido">Aceite para implementar por ' + quemAceitou + ' · ' + data(p.accepted_at) +
        (p.accepted_changes ? ', com alterações (na nota interna acima)' : '') + '</p>';
    }
    else if (passo === 'tomar') {
      decisao = '<div class="pd-decisao"><p><span class="pd-decisao-tit">Por tomar</span>' +
        '<span class="sub">Próximo passo: tomar o pedido. Só quem o toma aceita ou recusa, e até lá não se responde.</span></p>' +
        '<div class="pd-decisao-botoes"><button type="button" class="btn primary"' + comAcao('agir', [p.id, 'atribuir']) + '>Tomar para mim</button></div></div>';
    }
    else if (passo === 'decidir') {
      decisao = '<div class="pd-decisao"><p><span class="pd-decisao-tit">Por decidir</span>' +
        (meu ? '<span class="sub">Próximo passo: aceitar ou recusar. Só os pedidos aceites seguem para implementar. Recusar conclui o pedido, com a justificação para a pessoa. Se precisares de saber mais para decidir, responde-lhe.</span></p>' +
          '<div class="pd-decisao-botoes"><button type="button" class="btn"' + comAcao('recusarPedido', [p.id]) + '>Recusar</button>' +
          '<button type="button" class="btn primary"' + comAcao('aceitarPedido', [p.id]) + '>Aceitar</button></div></div>'
          : '<span class="sub">Próximo passo: ' + esc(p.assignee_nome || 'quem o tomou') + ' aceita ou recusa. Só quem tomou o pedido decide.</span></p></div>');
    }
    else if (passo === 'aceite') {
      decisao = '<div class="pd-decisao"><p><span class="pd-decisao-tit">Aceite</span>' +
        '<span class="sub n">Por ' + quemAceitou + ' · ' + data(p.accepted_at) + (p.accepted_changes ? ', com alterações (na nota interna acima)' : '') + '.</span>' +
        '<span class="sub">Próximo passo: responder à pessoa' + (pedeConta ? ', pedir para ver a conta se for preciso,' : '') + ' e concluir o pedido.</span></p></div>';
    }
  } else if (p.category === 'seguranca') {
    /* um ticket de segurança (um limite atingido) também espera por uma
       decisão, com as mesmas duas ações dos pedidos: aceitar pede a resolução
       proposta de alguém da equipa, e é ela que se segue; recusar conclui-o,
       com a justificação numa nota */
    if (p.refused_at) decisao = '<p class="sub n pd-decidido">Recusado por ' + esc(p.refused_by_nome || p.refused_by || 'alguém da equipa') + ' · ' + data(p.refused_at) + ' (a justificação está na nota interna acima)</p>';
    else if (p.accepted_at) {
      decisao = '<div class="pd-decisao pd-resolucao"><p><span class="pd-decisao-tit">Resolução proposta</span>' +
        '<span class="sub n">Aceite por ' + esc(p.accepted_by_nome || p.accepted_by || 'alguém da equipa') + ' · ' + data(p.accepted_at) + '. É isto que se segue.</span></p>' +
        '<p class="ms-texto">' + esc(p.accepted_changes || '') + '</p></div>';
    }
    else if (p.status !== 'concluido') {
      decisao = '<div class="pd-decisao"><p><span class="pd-decisao-tit">Por decidir</span>' +
        '<span class="sub">Nada se faz sem uma resolução proposta: bloquear, contactar, subir o limite… Recusar conclui-o, com a justificação.</span></p>' +
        '<div class="pd-decisao-botoes"><button type="button" class="btn"' + comAcao('recusarSeguranca', [p.id]) + '>Recusar</button>' +
        '<button type="button" class="btn primary"' + comAcao('aceitarSeguranca', [p.id]) + '>Aceitar</button></div></div>';
    }
  }
  /* a resposta proposta pelo Claude depois de implementar: vem já na caixa,
     para quem lê a enviar como está ou a mudar antes; só a envia uma pessoa */
  var proposta = !tecnico && p.draft_reply != null && p.status !== 'concluido' ? trocarCampos(String(p.draft_reply), camposParaACaixa(d.grupo)) : '';

  var resposta = '<div class="pd-resp">' +
    '<div class="pd-resp-modos" role="radiogroup" aria-label="O que escrever">' +
    '<label class="chip"><input type="radio" name="modo" id="modoResposta" class="so-leitor" checked>Responder</label>' +
    '<label class="chip"><input type="radio" name="modo" id="modoNota" class="so-leitor">Nota interna</label>' +
    '<div id="modelosSitio" class="menu">' + menuModelos() + '</div></div>' +
    (proposta ? '<p class="sub pd-proposta">Resposta proposta pelo Claude a ' + data(p.draft_at) +
      ', depois de implementar. Lê-a, muda o que for preciso e envia: a pessoa só a recebe quando a enviares.' +
      ((d.msgs || []).some(function (x) { return x.tipo === 'pessoa' && x.at > p.draft_at; }) ? ' <b>A pessoa escreveu depois desta proposta: confirma que ainda responde ao que ela diz.</b>' : '') + '</p>' : '') +
    '<textarea id="resposta" class="campo" aria-label="Texto" maxlength="2000" data-contar="contaResposta" aria-describedby="respostaErro">' +
    esc(proposta) + '</textarea>' +
    '<p class="erro-txt" id="respostaErro"></p>' +
    '<p class="sub so-resposta pd-campos" id="respostaCampos" role="status">' + avisoDosCampos(proposta) + '</p>' +
    '<div class="pd-resp-pe"><span class="sub n"><span id="contaResposta">' + proposta.length + '</span> / 2000 · ' +
    '<span class="so-resposta">' + (tecnico ? 'fica no pedido: não vai para ninguém' : 'a pessoa vê na app e recebe por email') + '</span>' +
    '<span class="so-nota">só a equipa vê</span></span>' +
    '<button type="button" class="btn so-resposta"' + comAcao('guardarModelo') + '>Guardar como modelo</button>' +
    // num pedido de uma pessoa, responde-se depois de o tomar e conclui-se depois de o aceitar (passoDoPedido)
    (!tecnico && (passo === 'tomar' || passo === 'concluido') ? ''
      : '<button type="button" class="btn so-resposta"' + comAcao('agir', [p.id, 'responder']) + '>Responder</button>') +
    // um ticket de segurança por decidir só se conclui pelo Recusar (com a justificação)
    ((p.category === 'seguranca' && !p.accepted_at) || (!tecnico && passo !== 'aceite' && passo !== 'responder') ? ''
      : '<button type="button" class="btn primary so-resposta"' + comAcao('agir', [p.id, 'fechar']) + '>Responder e concluir</button>') +
    // os pedidos juntos a este recebem a mesma resposta de uma vez (KAN-531)
    (!tecnico && passo === 'aceite' && porConcluirDoGrupo(d.grupo).length
      ? '<button type="button" class="btn so-resposta"' + comAcao('enviarATodos', [p.id]) + '>Enviar a todos (' + (porConcluirDoGrupo(d.grupo).length + 1) + ')</button>' : '') +
    '<button type="button" class="btn primary so-nota"' + comAcao('agir', [p.id, 'nota']) + '>Guardar nota interna</button>' +
    '</div></div>' +
    (p.status === 'concluido' ? '<div><button type="button" class="btn sm"' + comAcao('agir', [p.id, 'reabrir']) + '>Reabrir o pedido</button></div>' : '');

  var lado = '';
  if (q && !q.desconhecido) {
    var marcas = (q.suspensa ? badge('dg', 'Conta suspensa') : '') + (q.apagada ? badge('dg', 'Conta apagada') : '') +
      (q.aceitouTermos ? '' : badge('wa', 'Não aceitou os termos'));
    lado = '<p class="lbl">Quem escreveu</p><p class="pd-nome"><span class="quebra">' + esc(q.nome || '—') + '</span>' +
      (q.apagada ? '' : q.emailConfirmado ? badge('ok', 'Email confirmado') : badge('wa', 'Email por confirmar')) + '</p>' +
      '<p class="sub quebra">' + esc(q.email) + ' · ' + esc(q.id) + '</p>' +
      '<p class="sub n">Entrou a ' + dia(q.desde) + ' · ' + esc(q.casas) + ' casas · ' + esc(q.registos) + ' registos</p>' +
      '<p class="sub n">' + esc(q.errosApanhados || 0) + ' erros apanhados · ' + (q.aceitouTermos ? 'termos aceites' : 'termos por aceitar') + '</p>' +
      (marcas ? '<p class="chips">' + marcas + '</p>' : '') +
      (eu.cats.indexOf('user') > -1 ? '<button type="button" class="btn sm"' + comAcao('verPessoa', [q.id]) + '>Ver a pessoa</button>' : '') +
      (veRastoDoPedido ? '<div id="pedidoRasto" class="rs-no-pedido"></div>' : '');
  } else if (q) {
    lado = '<p class="lbl">Quem escreveu</p><p class="sub">A conta já não existe (' + esc(q.id) + ').</p>';
  }
  if (!tecnico && !d.dados) lado += blocoDosErros(d.erros) + blocoDosJuntos(p, d.grupo);
  if ((d.outros || []).length) {
    lado += '<p class="lbl pd-lbl-sep">Outros pedidos</p>' + d.outros.map(function (o) {
      return '<button type="button" class="lado-linha"' + comAcao('verPedido', [o.id]) + '><span class="sub">' +
        esc(ESTADOS[o.status] || o.status) + ' · </span><span class="lado-tit">' + esc(o.subject) + '</span></button>';
    }).join('');
  }

  return '<section class="card pd-det" aria-label="Pedido aberto">' + cab +
    '<div class="pd-det-corpo"><div class="pd-fio">' + fio + categoria + decisao + (tecnico || !pedeConta && d.conta && d.conta.estado === 'nenhum' ? '' : blocoContaDoPedido(p, d.conta, q)) + resposta + '</div>' +
    (lado ? '<aside class="pd-lado">' + lado + '</aside>' : '') + '</div></section>';
}

/* O bloco de um pedido sobre os dados pessoais (KAN-525), no lugar da decisão:
   o que a pessoa pede, até quando se responde, e o que se pode fazer.
   Recebe: p — o pedido; s — o d.dados do servidor
   (equipa-api.js:dadosParaAEquipa); passo — o passoDoPedido.
   Devolve: string HTML. */
function blocoDosDados(p, s, passo) {
  var botao = function (acao, rotulo, classe) { return '<button type="button" class="btn ' + classe + '"' + comAcao(acao, [p.id]) + '>' + rotulo + '</button>'; };
  var botoes = '', proximo = '';
  if (passo === 'tomar') {
    proximo = 'Próximo passo: tomar o pedido. Não se aceita nem se recusa: a lei dá um mês para responder.';
    botoes = '<button type="button" class="btn primary"' + comAcao('agir', [p.id, 'atribuir']) + '>Tomar para mim</button>';
  } else if (passo === 'responder') {
    proximo = 'Próximo passo: tratar do que a pessoa pede, responder-lhe e concluir.';
    if (s.copiaAte) proximo = 'A cópia está no pedido da pessoa, que a pode descarregar até ' + esc(s.copiaAte.split('-').reverse().join('/')) + '. Próximo passo: concluir o pedido, com a resposta que faltar.';
    if (s.direito === 'copia') {
      if (!s.tratar) proximo += s.copiaAte ? '' : ' Enviar a cópia é só do master e do admin: deixa-lhes uma nota interna.';
      else botoes += botao('enviarCopia', s.copiaAte ? 'Enviar outra cópia' : 'Enviar a cópia', s.copiaAte ? '' : 'primary');
    }
    if (s.direito === 'apagar') {
      proximo += s.tratar ? ' Ao apagares a conta, este pedido sai com ela, e a pessoa recebe um email a dizê-lo.' : ' Apagar a conta é só do master e do admin: deixa-lhes uma nota interna.';
      if (s.tratar) botoes += botao('apagarContaDoPedido', 'Apagar a conta', 'texto-perigo');
    }
    if (s.podeProrrogar) botoes += botao('prorrogarPedido', 'Preciso de mais tempo', '');
  }
  return '<div class="pd-decisao"><p><span class="pd-decisao-tit">' + esc(DIREITOS[s.direito] || 'Dados pessoais') + '</span>' +
    (passo === 'concluido' ? '<span class="sub n">O prazo era ' + esc(s.prazo.split('-').reverse().join('/')) + '.</span>'
      : '<span class="sub n">' + maiuscula(prazoDosDados(s.prazo, s)) + (s.prorrogado ? ' · já prorrogado, a pessoa foi avisada' : '') + '</span>') +
    (s.reabertoEm ? '<span class="sub n">Pedido a ' + esc(s.pedidoEm.split('-').reverse().join('/')) + ', e reaberto pela pessoa a ' + esc(s.reabertoEm.split('-').reverse().join('/')) + '.' + (passo === 'concluido' ? '' : ' O prazo conta da reabertura.') + '</span>' : '') +
    (proximo ? '<span class="sub">' + proximo + '</span>' : '') + '</p>' +
    (botoes ? '<div class="pd-decisao-botoes">' + botoes + '</div>' : '') + '</div>';
}
/* «Preciso de mais tempo»: mais dois meses, uma vez, com o motivo que a pessoa
   recebe na app e por email.
   Recebe: id — o pedido.
   Devolve: nada — abre a janela. */
function prorrogarPedido(id) {
  formulario('Preciso de mais tempo', [
    { nome: 'motivo', rotulo: 'Porque precisas de mais tempo', tipo: 'area', min: 10, max: 1000, nota: 'mínimo 10 · a pessoa lê-o', exemplo: 'Ex: o pedido abrange anos de registos, que temos de juntar à mão.' },
  ], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/prorrogar', { motivo: v.motivo })
      .then(function () { avisar('Prazo prorrogado. A pessoa foi avisada.'); verPedido(id); });
  }, { texto: 'O prazo passa a três meses a contar do dia do pedido ou, se a pessoa o reabriu, do dia em que o reabriu. Só se faz uma vez, e só num pedido complexo. A pessoa recebe a data nova e o motivo na app e por email.', botao: 'Prorrogar' });
}
/* «Enviar a cópia»: o servidor faz a cópia dos dados e deixa-a no pedido da
   pessoa (KAN-523). Daqui nunca se abre.
   Recebe: id — o pedido.
   Devolve: nada — abre a janela. */
function enviarCopia(id) {
  formulario('Enviar a cópia dos dados', [CAMPO_MOTIVO], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/copia', { motivo: v.motivo })
      .then(function () { avisar('Cópia enviada. A pessoa foi avisada.'); verPedido(id); });
  }, { texto: 'A cópia fica neste pedido, na app da pessoa, durante 7 dias. Só ela a descarrega, com a sessão iniciada: a equipa não a vê. Um email avisa-a, sem a cópia.', botao: 'Enviar' });
}
/* «Apagar a conta», num pedido para apagar os dados: a mesma janela da ficha,
   com o email exato e o motivo. O pedido sai com a conta: volta-se à lista.
   Recebe: id — o pedido.
   Devolve: nada — abre a janela. */
function apagarContaDoPedido(id) {
  var a = ACOES_CONTA.apagar, lida = ultimaLida;
  formulario('Apagar a conta', [a.campo, CAMPO_MOTIVO], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/apagar-conta', { valor: v.valor, motivo: v.motivo, ultima: lida })
      .then(function () { avisar('Conta apagada.'); verLista('pessoas', 'abertos'); }, function (e) {
        // a pessoa escreveu entretanto: por trás da janela fica a conversa nova
        if (e.codigo === 'mensagem-nova') verPedido(id);
        throw e;
      });
  }, { texto: 'Apaga a conta de quem escreveu este pedido: casas, registos, partilhas, pedidos, tudo. Não se desfaz. Para confirmar, escreve o email exato da conta.', botao: a.botao, perigo: true });
}

// o menu dos modelos (as respostas-tipo), ao lado dos modos; vazio sem modelos
// Devolve: string HTML com o menu, ou '' sem modelos.
function menuModelos() {
  if (!(modelos || []).length) return '';
  return '<details id="modelosMenu"><summary class="chip">Modelos ' + ic('baixo', 'i-sm') + '</summary><div class="menu-lista">' +
    modelos.map(function (x, i) {
      return '<button type="button" class="menu-op"' + comAcao('usarModelo', [i]) + '>' + esc(x.titulo) + '</button>';
    }).join('') + '</div></details>';
}

// o que o aviso diz quando uma ação sobre o pedido corre bem
var FEITO = { responder: 'Resposta enviada.', fechar: 'Respondido e concluído.', nota: 'Nota interna guardada.', reabrir: 'Pedido reaberto.' };

// executa uma ação sobre o pedido (responder, fechar, nota, atribuir,
// reabrir) com o texto da caixa; responder e nota exigem texto escrito
// Recebe: id — o id do pedido (string); acao — a ação (string: responder,
// fechar, nota, atribuir ou reabrir).
// Devolve: nada — executa no servidor e reabre o detalhe.
function agir(id, acao) {
  var caixa = el('resposta');
  var t = caixa ? String(caixa.value || '').trim() : '';
  if ((acao === 'responder' || acao === 'nota') && !t) {
    marcarErro('resposta', acao === 'nota' ? 'Escreve a nota primeiro.' : 'Escreve a resposta primeiro.');
    if (caixa && caixa.focus) caixa.focus();
    return;
  }
  if (camposAbertos.pedido && (acao === 'responder' || acao === 'fechar')) {
    // o que ficou à espera do «Enviar a todos» troca-se aqui pelos dados deste pedido; o resto não sai
    t = trocarCampos(t, camposAbertos);
    var faltam = camposPorTrocar(t);
    if (faltam.length) { marcarErro('resposta', fraseDosCampos(faltam)); irAoCampo(caixa, faltam[0]); return; }
  }
  enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/' + acao, { texto: t, ultima: ultimaLida })
    .then(function () { if (FEITO[acao]) avisar(FEITO[acao]); verPedido(id); })
    // a pessoa escreveu entretanto: a conversa volta a ler-se, com o texto na caixa
    .catch(function (e) { avisar(e.message, 'erro'); if (e.codigo === 'mensagem-nova') verPedido(id, t); });
}
/* Aceita um pedido de uma pessoa para implementar: a janela deixa escrever
   alterações ao pedido (opcional; só a equipa as vê, e são o que se
   implementa). O servidor regista quem, quando e as alterações.
   Recebe: id — o id do pedido (string).
   Devolve: nada — abre a janela; ao confirmar, executa e reabre o detalhe. */
function aceitarPedido(id) {
  formulario('Aceitar o pedido', [{
    nome: 'alteracoes', rotulo: 'Alterações ao pedido', tipo: 'area', obrigatorio: false, max: 2000,
    ajuda: 'Se queres que se implemente de outra forma, escreve aqui como. Só a equipa vê.',
  }], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/aceitar', { texto: v.alteracoes || '' })
      .then(function () { avisar(v.alteracoes ? 'Pedido aceite, com as tuas alterações.' : 'Pedido aceite para implementar.'); verPedido(id); });
  }, { texto: 'O pedido segue para implementar.', botao: 'Aceitar' });
}
/* Recusa um pedido de uma pessoa: a janela pede a justificação (obrigatória),
   que a pessoa recebe como resposta, e o pedido fica concluído.
   Recebe: id — o id do pedido (string).
   Devolve: nada — abre a janela; ao confirmar, executa e reabre o detalhe. */
function recusarPedido(id) {
  var lida = ultimaLida;
  formulario('Recusar o pedido', [{
    nome: 'justificacao', rotulo: 'Porque é recusado', tipo: 'area', max: 2000,
    ajuda: 'A pessoa recebe esta justificação na app e por email.',
    exemplo: 'Ex: Por agora não vamos mudar isto, porque…',
  }], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/recusar', { texto: v.justificacao, ultima: lida })
      .then(function () { avisar('Pedido recusado e concluído.'); verPedido(id); }, function (e) {
        // a pessoa escreveu entretanto: por trás da janela fica a conversa nova, com a justificação na caixa
        if (e.codigo === 'mensagem-nova') verPedido(id, v.justificacao);
        throw e;
      });
  }, { texto: 'O pedido fica concluído, e não segue para implementar.', botao: 'Recusar', perigo: true });
}
/* Aceita um ticket de segurança (um limite atingido): a janela pede a
   resolução proposta (obrigatória), o que se vai fazer. O servidor regista
   quem, quando e a proposta, que fica também numa nota interna; é ela que se
   segue.
   Recebe: id — o id do ticket (string).
   Devolve: nada — abre a janela; ao confirmar, executa e reabre o detalhe. */
function aceitarSeguranca(id) {
  formulario('Aceitar o ticket de segurança', [{
    nome: 'proposta', rotulo: 'Resolução proposta', tipo: 'area', max: 2000,
    ajuda: 'O que se faz: bloquear, contactar a pessoa, subir o limite… É isto que se segue. Na produção, segue para o kanban do dev, com os emails e os IPs trocados por «ver o ticket».',
    exemplo: 'Ex: Subir o limite das gravações para 120 em 15 min.',
  }], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/aceitar', { texto: v.proposta })
      .then(function () { avisar('Aceite: segue-se a resolução proposta.'); verPedido(id); });
  }, { texto: 'O ticket segue para tratar, como escreveres aqui.', botao: 'Aceitar' });
}
/* Recusa um ticket de segurança (um falso alarme): a janela pede a
   justificação (obrigatória), que fica numa nota interna, e o ticket fica
   concluído. Não vai nada para ninguém. Se o limite voltar a ser atingido,
   reabre-se por decidir.
   Recebe: id — o id do ticket (string).
   Devolve: nada — abre a janela; ao confirmar, executa e reabre o detalhe. */
function recusarSeguranca(id) {
  formulario('Recusar o ticket de segurança', [{
    nome: 'justificacao', rotulo: 'Porque se recusa', tipo: 'area', max: 2000,
    ajuda: 'Fica numa nota interna: não vai para ninguém.',
    exemplo: 'Ex: Falso alarme: era um teste da equipa.',
  }], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/recusar', { texto: v.justificacao })
      .then(function () { avisar('Ticket recusado e concluído.'); verPedido(id); });
  }, { texto: 'O ticket fica concluído, sem nada a fazer. Se voltar a acontecer, reabre-se por decidir.', botao: 'Recusar', perigo: true });
}
/* Um erro de produção, aberto no dev (KAN-507): o que a produção deixou na
   base da equipa, sem dados de ninguém, e os botões do estado. O estado que se
   pede aqui é a produção que o aplica; até lá, diz-se que está à espera.
   Recebe: id — o id, com o «prod-» à frente.
   Devolve: nada — redesenha a vista com o detalhe. */
function verErroDeProducao(id) {
  if (typeof matchMedia === 'function' && matchMedia('(max-width: 1199px)').matches && typeof scrollTo === 'function') scrollTo(0, 0);
  var comLista = !!listaAtual && listaAtual.tipo === 'erros';
  if (comLista) pintarPedidos('<section class="card pd-det">' + esperaHtml() + '</section>', id);
  else aCarregar();
  pedidoAberto = id;
  pedir('/api/equipa/erros-de-producao/' + encodeURIComponent(id)).then(function (d) {
    nav('erros');
    marcarEndereco('erros', id);
    pintarErroDeProducao(d.erro);
  }).catch(falha);
}
/* Pinta um erro de produção, ao lado da lista ou sozinho, e acerta a linha dela.
   Recebe: p — o erro, como vem do servidor.
   Devolve: nada. */
function pintarErroDeProducao(p) {
  var comLista = !!listaAtual && listaAtual.tipo === 'erros';
  if (comLista) listaAtual.pedidos = listaAtual.pedidos.map(function (x) { return x.id === p.id ? p : x; });
  var html = detalheDaProducao(p, comLista);
  if (comLista) pintarPedidos(html, p.id);
  else el('conteudo').innerHTML = html;
}
/* O HTML de um erro de produção.
   Recebe: p — o erro; comLista — true quando a lista está ao lado.
   Devolve: string HTML com o cartão. */
function detalheDaProducao(p, comLista) {
  var acao = function (estado, rotulo, classe) {
    return '<button type="button" class="btn' + classe + '"' + comAcao('pedirEstadoDoErro', [p.id, estado]) + '>' + rotulo + '</button>';
  };
  var facto = function (rotulo, valor) { return valor ? '<p class="sub pd-contexto"><span class="lbl">' + rotulo + '</span><span>' + valor + '</span></p>' : ''; };
  var fechado = p.status === 'concluido';
  return '<section class="card pd-det" aria-label="Erro de produção aberto"><div class="pd-det-cab">' +
    '<button type="button" class="btn sm ghost pd-voltar' + (comLista ? '' : ' sempre') + '"' + comAcao('verLista', ['erros', comLista ? listaAtual.e : 'abertos']) + '>' +
    ic('voltar') + 'Voltar aos erros</button>' +
    '<div class="pd-det-tit"><div class="rq-topo">' + selo(p) + deOnde(p) + '</div><h2>' + esc(p.subject) + '</h2>' +
    '<p class="sub n">#' + esc(curto(p.id)) + ' · ' + esc(CATS[p.category] || p.category) + '</p></div></div>' +
    '<div class="pd-det-corpo"><div class="pd-fio">' +
    facto('Onde', p.ficheiro ? esc(p.ficheiro) + ', linha ' + esc(p.linha) : '') +
    facto('Versão', esc(p.versao)) +
    facto('Aconteceu', esc(p.n) + (p.n === 1 ? ' vez' : ' vezes') + (p.pessoas ? ', a ' + esc(p.pessoas) + (p.pessoas === 1 ? ' pessoa' : ' pessoas') : '')) +
    facto('Primeira vez', data(p.created_at)) + facto('Última mudança', data(p.updated_at)) +
    '<div class="pd-decisao"><p><span class="pd-decisao-tit">' + (p.pedido ? 'À espera da produção' : fechado ? 'Concluído' : 'O estado deste erro') + '</span>' +
    '<span class="sub">' + (p.pedido
      ? 'Passou de «' + esc(ESTADOS[p.pedido.antes] || p.pedido.antes) + '» a «' + esc(ESTADOS[p.pedido.estado] || p.pedido.estado) + '», por ' + esc(p.pedido.por || 'alguém da equipa') + ' · ' + data(p.pedido.em) +
        '. A produção aplica-o dentro de uma hora, ou logo que o erro volte a acontecer.'
      : fechado ? 'Se voltar a acontecer, reabre-se sozinho.'
      : 'O que mudares aqui muda também na produção, dentro de uma hora.') + '</span></p>' +
    '<div class="pd-decisao-botoes">' + (fechado ? acao('criado', 'Reabrir', '')
      : (p.status === 'resolucao' ? '' : acao('resolucao', 'Passar a em resolução', '')) + acao('concluido', 'Concluir', ' primary')) + '</div></div>' +
    '<p class="sub">A mensagem chega aqui sem nomes, moradas, emails nem números de pessoas. O texto completo está no back office de produção.</p>' +
    '</div></div></section>';
}
/* Pede à produção que mude o estado de um erro.
   Recebe: id — o id do erro; estado — 'resolucao', 'concluido' ou 'criado'.
   Devolve: nada — grava no servidor e pinta o erro de novo. */
function pedirEstadoDoErro(id, estado) {
  enviar('/api/equipa/erros-de-producao/' + encodeURIComponent(id), { estado: estado }).then(function (d) {
    avisar(d.erro.pedido ? 'Pedido à produção. Aplica-se dentro de uma hora.' : 'Ficou como estava na produção.');
    if (pedidoAberto === id) pintarErroDeProducao(d.erro);
  }).catch(function (e) { avisar(e.message, 'erro'); });
}
// muda a categoria de um erro para a do chip e reabre o detalhe
// Recebe: id — o id do pedido (string); categoria — a categoria nova (string, uma das TECNICAS).
// Devolve: nada — grava no servidor e reabre o detalhe.
function mudarCategoria(id, categoria) {
  enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/categoria', { categoria: categoria })
    .then(function () { avisar('Passou a «' + (CATS[categoria] || categoria) + '».'); verPedido(id); })
    .catch(function (e) { avisar(e.message, 'erro'); });
}
// copia a resposta-tipo escolhida para a caixa, por cima do que lá estiver, e volta ao modo Responder
// Recebe: i — a posição do modelo na lista modelos (número ou texto com o número).
// Devolve: nada — preenche a caixa de resposta.
function usarModelo(i) {
  var m = (modelos || [])[Number(i)];
  if (!m) return;
  var caixa = el('resposta'), modo = el('modoResposta'), menu = el('modelosMenu');
  if (modo) modo.checked = true;
  if (menu) menu.open = false;
  if (!caixa) return;
  // os campos trocam-se pelos valores deste pedido; o primeiro que ficar por trocar fica escolhido
  caixa.value = trocarCampos(m.texto || '', camposParaACaixa(grupoAberto));
  marcarErro('resposta', ''); contarCaracteres(caixa); verCampos();
  var falta = camposPorTrocar(trocarCampos(caixa.value, camposAbertos))[0];
  if (falta) irAoCampo(caixa, falta);
}
/* O texto de uma resposta vira modelo: o nome da pessoa e o número do pedido
   voltam a ser campos, para não ficarem numa resposta que serve a todos.
   Recebe: t — o texto da caixa.
   Devolve: o texto com os campos. */
function textoParaModelo(t) {
  [['pedido', camposAbertos.pedido], ['nome', camposAbertos.nome]].forEach(function (c) {
    if (!c[1]) return;
    var letra = /[A-Za-zÀ-ÿ0-9]/;
    t = t.split(c[1]).reduce(function (feito, resto) {
      // só a palavra inteira: a «Ana» de «Anabela» fica
      var solta = !letra.test(feito.slice(-1)) && !letra.test(resto.charAt(0));
      return feito + (solta ? '[' + c[0] + ']' : c[1]) + resto;
    });
  });
  return t;
}
/* Escreve um campo no texto do modelo, onde está o cursor.
   Recebe: campo — o nome do campo, sem os parênteses.
   Devolve: nada. */
function inserirCampo(campo) {
  var c = el('campo-texto');
  if (!c) return;
  var i = c.selectionStart == null ? c.value.length : c.selectionStart, f = c.selectionEnd == null ? i : c.selectionEnd, v = '[' + campo + ']';
  c.value = (c.value.slice(0, i) + v + c.value.slice(f)).slice(0, 2000);
  c.focus(); if (c.setSelectionRange) c.setSelectionRange(i + v.length, i + v.length);
  contarCaracteres(c); marcarErro('campo-texto', '');
}
/* Guarda o texto da caixa como resposta-tipo nova: o nome pede-se na janela,
   onde o texto se acerta com os campos ao lado (KAN-520), e a lista dos modelos vem fresca do servidor para o menu.
   Devolve: nada — abre a janela; ao confirmar, grava no servidor. */
function guardarModelo() {
  var t = el('resposta') ? String(el('resposta').value || '').trim() : '';
  if (!t) { marcarErro('resposta', 'Escreve primeiro o texto do modelo.'); return; }
  formulario('Guardar como modelo', [
    { nome: 'titulo', rotulo: 'Nome do modelo', exemplo: 'Ex: Renda duplicada', max: 80 },
    { nome: 'texto', rotulo: 'Texto', tipo: 'area', max: 2000, valor: textoParaModelo(t),
      depois: '<div class="campos-tipo"><p class="sub">Estes campos trocam-se sozinhos quando se escolhe o modelo. Toca num para o escrever no texto.</p>' + CAMPOS_TIPO.map(function (c) {
        return '<button type="button" class="chip"' + comAcao('inserirCampo', [c[0]]) + '>[' + c[0] + '] <span class="sub">' + c[1] + '</span></button>';
      }).join('') + '</div>' },
  ], function (v) {
    return enviar('/api/equipa/modelos', { titulo: v.titulo, texto: v.texto }).then(function () {
      avisar('Modelo guardado: ' + v.titulo + '.');
      return pedir('/api/equipa/modelos').then(function (d) {
        modelos = d.modelos || [];
        var sitio = el('modelosSitio');
        if (sitio) sitio.innerHTML = menuModelos();
      }, function () { modelos = null; });
    });
  }, { texto: 'Fica no menu dos modelos, para toda a equipa.', botao: 'Guardar modelo' });
}

/* ------------------------------- pessoas -------------------------------- */

/* A procura de contas por email, nome ou id. Só vai à rede com 3 ou mais
   caracteres — menos que isso era pedir meia base de dados. Cada resultado
   abre a ficha; o master tem ainda o botão de criar conta.
   Recebe: q (opcional) — o texto da procura (string; só procura com 3+ caracteres).
   Devolve: nada — redesenha a vista com os resultados. */
function verPessoas(q) {
  q = String(q || '').trim();
  ultimaProcura = q;
  // a procura, sem ficha aberta: o endereço deixa de dizer uma
  marcarEndereco('pessoas', '');
  var topo = cabecalho('Pessoas', 'Procurar por email, nome ou id. Só dados de conta: nunca o que está nas casas, valores ou inquilinos.',
    eu.master ? '<button type="button" class="btn"' + comAcao('criarConta') + '>' + ic('mais') + 'Criar conta</button>' : '') +
    '<div class="card pp-busca"><label class="procura">' + ic('procurar') + '<input id="q" type="search" placeholder="Pesquisar…" ' +
    'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" ' +
    'aria-label="Procurar por email, nome ou id" value="' + esc(q) + '"' + ligarA('enter', 'procurarPessoas') + '></label>' +
    '<button type="button" class="btn primary"' + comAcao('procurarPessoas') + '>Procurar</button></div>';
  if (q.length < 3) {
    el('conteudo').innerHTML = topo + vazioHtml('Procura uma conta.', 'Escreve pelo menos três caracteres do email ou do nome, ou o id inteiro.');
    return;
  }
  el('conteudo').innerHTML = topo + esperaHtml('A procurar «' + esc(q) + '».');
  pedir('/api/equipa/pessoas?q=' + encodeURIComponent(q)).then(function (d) {
    var pessoas = d.pessoas || [];
    el('conteudo').innerHTML = topo + (!pessoas.length
      ? vazioHtml('Ninguém com “' + esc(q) + '”.', 'Experimenta o email inteiro, ou o id.')
      : '<section class="card" aria-label="Resultados"><p class="sub n pp-conta">' + pessoas.length +
        (pessoas.length === 1 ? ' conta' : ' contas') + (pessoas.length >= 20 ? ' (as 20 mais recentes)' : '') + '</p>' +
        pessoas.map(linhaPessoa).join('') + '</section>');
  }).catch(falha);
}

// uma linha dos resultados: as iniciais, o nome, o email e o id, e o estado se não estiver ativa
// Recebe: u — a conta (como vem da procura: id, name, email, created_at, deleted_at, suspended_at).
// Devolve: string HTML com a linha (um botão que abre a ficha).
function linhaPessoa(u) {
  return '<button type="button" class="linha tocavel"' + comAcao('verPessoa', [u.id]) + '>' +
    '<span class="avatar sm" aria-hidden="true">' + esc(iniciais(u.name || u.email)) + '</span>' +
    '<span class="linha-txt"><span class="forte quebra">' + esc(u.name || u.email) + '</span>' +
    '<span class="sub n quebra">' + esc(u.email) + ' · ' + esc(u.id) + (u.created_at ? ' · desde ' + dia(u.created_at) : '') + '</span></span>' +
    (u.deleted_at ? badge('dg', 'Apagada') : u.suspended_at ? badge('dg', 'Suspensa') : '') + ic('seta', 'seta') + '</button>';
}

/* ------------------------- a janela de confirmação ------------------------- */

/* Um formulário na janela de confirmação (o <dialog id="dialogo">), para o
   que pede valores ou um motivo: vários campos de uma vez, os segredos num
   campo de palavra-passe (não os mostra a quem estiver ao lado do ecrã), o
   que vai acontecer dito antes, e Cancelar ao lado da ação — vermelha
   cheia quando destrói. Ao fechar (Cancelar, Esc, ou depois de feito) a
   janela esvazia-se: a palavra-passe não fica no DOM depois de usada.
   Recebe: titulo — o título da janela (texto); campos — lista de { nome,
   rotulo, tipo ('text', 'email', 'password' ou 'area'), obrigatorio (falso
   para opcional), exemplo (o placeholder «Ex: …»), ajuda, min, max, nota,
   valor (o texto que uma 'area' já traz), depois (HTML seguro por baixo) };
   aoConfirmar — função que recebe { nome: valor } e pode devolver uma
   promessa: enquanto corre, o botão espera; se rejeitar, o erro fica na
   janela, aberta; opcoes (opcional) — { texto (HTML seguro), extra (os blocos de HTML seguro
   a seguir ao texto), botao, perigo,
   cancelar (o nome do botão de fechar, «Cancelar» por omissão) }. Um campo
   com tipo 'cargos' são caixas a marcar (opcoes, marcados), e o valor é a
   lista dos marcados.
   Devolve: nada — abre a janela. */
function formulario(titulo, campos, aoConfirmar, opcoes) {
  var o = opcoes || {};
  var d = el('dialogo');
  formAberto = { campos: campos, aoConfirmar: aoConfirmar, botao: o.botao || 'Confirmar', ocupado: false };
  d.innerHTML = '<div class="janela-corpo">' +
    '<h2 id="janelaTit">' + esc(titulo) + '</h2>' +
    (o.texto ? '<p class="janela-txt">' + o.texto + '</p>' : '') + (o.extra || '') +
    campos.map(campoHtml).join('') +
    '<p class="erro-txt" id="janelaErro" role="alert"></p>' +
    '<div class="janela-botoes"><button type="button" class="btn"' + comAcao('fecharDialogo') + '>' + esc(o.cancelar || 'Cancelar') + '</button>' +
    '<button type="button" id="janelaOk" class="btn ' + (o.perigo ? 'danger' : 'primary') + '"' + comAcao('confirmarFormulario') + '>' +
    esc(formAberto.botao) + '</button></div></div>';
  d.returnValue = '';
  d.onclose = function () {
    // uma janela nova aberta entretanto não se apaga com o fecho da anterior
    if (d.open) return;
    formAberto = null;
    d.innerHTML = '';
    travarPagina(false);
  };
  if (!d.open) d.showModal();
  travarPagina(true);
  var primeiro = d.querySelector('input,textarea');
  if (primeiro && primeiro.focus) primeiro.focus();
}

// o scrollY da página quando a janela a trancou (travarPagina), para ela voltar ao sítio
var travadaY = 0;
/* Tranca a página por baixo da janela (o dialog#dialogo, a do guião ou a do
   kanban), como a app tranca a dela (vistas.js:lockPage): o html.eq-trava
   não rola, e o body fica preso com o top a -scrollY, para o que se vê não
   mexer. Sem isto o showModal deixava-a rolar: um dedo no véu (o ::backdrop,
   fora da caixa que rola da janela) passava o gesto à página (KAN-96). Ao soltar, a
   página volta ao scrollY onde estava. Só mexe quando o estado muda: trancar
   duas vezes não guarda o 0 da página já trancada.
   Recebe: sim — true tranca; false solta.
   Devolve: nada — mexe na classe do html, no top do body e no scroll. */
function travarPagina(sim) {
  try {
    var h = document.documentElement, b = document.body, ja = h.classList.contains('eq-trava');
    if (sim && !ja) {
      travadaY = window.scrollY || 0;
      h.classList.add('eq-trava');
      b.style.top = -travadaY + 'px';
    } else if (!sim && ja) {
      h.classList.remove('eq-trava');
      b.style.top = '';
      window.scrollTo(0, travadaY);
    }
  } catch (e) { /* sem o travão, a janela abre na mesma */ }
}

/* Um campo da janela: o rótulo (com o * vermelho quando é obrigatório), a
   ajuda, o campo, o contador quando tem máximo à vista, e o sítio do erro.
   Recebe: c — o campo, como os do formulario.
   Devolve: string HTML com o bloco do campo. */
function campoHtml(c) {
  var id = 'campo-' + c.nome, obrigatorio = c.obrigatorio !== false;
  if (c.tipo === 'cargos') return campoCargosHtml(c, id, obrigatorio);
  if (c.tipo === 'escolha') return campoEscolhaHtml(c, id, obrigatorio);
  var ph = c.exemplo ? ' placeholder="' + esc(c.exemplo) + '"' : (!obrigatorio ? ' placeholder="Opcional"' : '');
  var comum = ' id="' + id + '" name="' + esc(c.nome) + '" class="campo" aria-describedby="' + id + 'Erro"' +
    (c.max ? ' maxlength="' + c.max + '"' : '');
  var entrada = c.tipo === 'area'
    ? '<textarea' + comum + ph + ' data-contar="' + id + 'Conta">' + esc(c.valor || '') + '</textarea>'
    : '<input' + comum + ' type="' + esc(c.tipo || 'text') + '"' + ph +
      (c.tipo === 'password' ? ' autocomplete="new-password"' : ' autocomplete="off"') + ligarA('enter', 'confirmarFormulario') + '>';
  return '<div class="campo-bloco"><label class="rot" for="' + id + '">' + esc(c.rotulo) + (obrigatorio ? ' <span class="req">*</span>' : '') + '</label>' +
    (c.ajuda ? '<p class="sub">' + esc(c.ajuda) + '</p>' : '') + entrada +
    (c.tipo === 'area' && c.max ? '<p class="sub n dir"><span id="' + id + 'Conta">' + String(c.valor || '').length + '</span> / ' + c.max + (c.nota ? ' · ' + esc(c.nota) : '') + '</p>' : '') +
    '<p class="erro-txt" id="' + id + 'Erro"></p>' + (c.depois || '') + '</div>';
}

/* Confirma a janela aberta: confere os campos (o obrigatório preenchido, o
   mínimo de caracteres) e diz o que falta debaixo de cada um; com tudo
   certo, corre o aoConfirmar e fecha quando ele acaba — se o servidor
   recusar, a janela fica aberta com o porquê.
   Devolve: nada — fecha a janela, ou marca os erros. */
function confirmarFormulario() {
  var f = formAberto;
  if (!f || f.ocupado) return;
  var valores = {}, bom = true;
  f.campos.forEach(function (c) {
    var i = el('campo-' + c.nome);
    var v = !i ? '' : c.tipo === 'cargos' ? cargosMarcados(i) : c.tipo === 'escolha' ? opcaoEscolhida(i) : c.tipo === 'password' ? String(i.value || '') : String(i.value || '').trim();
    var erro = '';
    if (c.tipo === 'cargos' && c.obrigatorio !== false && !v.length) erro = 'Escolhe pelo menos um cargo.';
    else if (c.obrigatorio !== false && !v) erro = 'Preenche o campo «' + c.rotulo + '».';
    else if (v && c.min && v.length < c.min) erro = 'Escreve pelo menos ' + c.min + ' caracteres.';
    marcarErro('campo-' + c.nome, erro);
    if (erro) bom = false;
    valores[c.nome] = v;
  });
  if (!bom) return;
  f.ocupado = true;
  pintarOcupado(true);
  Promise.resolve().then(function () { return f.aoConfirmar(valores); }).then(function () {
    if (formAberto === f) el('dialogo').close();
  }, function (e) {
    f.ocupado = false;
    pintarOcupado(false);
    var sitio = el('janelaErro');
    if (sitio) sitio.textContent = e && e.message ? e.message : 'Não deu.';
  });
}
/* Um campo de escolha de uma opção só: botões de rádio, com o aspeto das
   caixas dos cargos (o back office não usa <select>), o rótulo e o erro como
   os outros campos, e a primeira opção escolhida.
   Recebe: c — o campo ({nome, rotulo, opcoes: [{valor, rotulo}], ajuda});
   id — o id do campo; obrigatorio — se tem o * vermelho.
   Devolve: o HTML do bloco. */
function campoEscolhaHtml(c, id, obrigatorio) {
  return '<fieldset class="campo-bloco cargos-campo" id="' + id + '" aria-describedby="' + id + 'Erro"><legend class="rot">' + esc(c.rotulo) +
    (obrigatorio ? ' <span class="req">*</span>' : '') + '</legend>' + (c.ajuda ? '<p class="sub">' + esc(c.ajuda) + '</p>' : '') +
    '<div class="cargos-ops">' + (c.opcoes || []).map(function (o, i) {
      return '<label class="cargo-op"><input type="radio" name="' + id + '" value="' + esc(o.valor) + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(o.rotulo) + '</span></label>';
    }).join('') + '</div><p class="erro-txt" id="' + id + 'Erro"></p></fieldset>';
}
/* A opção escolhida num campo de escolha.
   Recebe: caixa — o fieldset do campo.
   Devolve: o valor escolhido ('' sem nenhum). */
function opcaoEscolhida(caixa) {
  var r = caixa.querySelector ? caixa.querySelector('input[type=radio]:checked') : null;
  return r ? String(r.value || '') : '';
}
/* O campo dos cargos: uma caixa a marcar por cargo, com o rótulo e o erro
   como os outros campos.
   Recebe: c — o campo ({nome, rotulo, opcoes, marcados}); id — o id do campo;
   obrigatorio — se pede pelo menos um.
   Devolve: o HTML do bloco. */
function campoCargosHtml(c, id, obrigatorio) {
  var marcados = c.marcados || [];
  return '<fieldset class="campo-bloco cargos-campo" id="' + id + '" aria-describedby="' + id + 'Erro"><legend class="rot">' + esc(c.rotulo) +
    (obrigatorio ? ' <span class="req">*</span>' : '') + '</legend><div class="cargos-ops">' + (c.opcoes || []).map(function (p) {
      return '<label class="cargo-op"><input type="checkbox" value="' + esc(p) + '"' + (marcados.indexOf(p) > -1 ? ' checked' : '') + '><span>' + esc(p) + '</span></label>';
    }).join('') + '</div><p class="erro-txt" id="' + id + 'Erro"></p></fieldset>';
}
/* Os cargos marcados num campo de cargos.
   Recebe: caixa — o fieldset do campo.
   Devolve: a lista dos valores marcados. */
function cargosMarcados(caixa) {
  var l = caixa.querySelectorAll ? caixa.querySelectorAll('input[type=checkbox]') : [];
  return Array.prototype.filter.call(l, function (x) { return x.checked; }).map(function (x) { return x.value; });
}
// o botão da janela enquanto o servidor responde: parado e a dizer que espera
// Recebe: sim — true enquanto espera, false para voltar ao normal.
// Devolve: nada — muda o botão.
function pintarOcupado(sim) {
  var b = el('janelaOk');
  if (!b || !formAberto) return;
  b.disabled = sim;
  b.textContent = sim ? 'À espera do servidor…' : formAberto.botao;
}
/* Marca um campo com erro (o contorno vermelho e a frase por baixo, que diz
   o que fazer), ou tira a marca com o erro vazio. O sítio da frase é o
   elemento com o id do campo seguido de Erro.
   Recebe: id — o id do campo (string); erro — a frase ('' tira a marca).
   Devolve: nada — muda o campo e a frase. */
function marcarErro(id, erro) {
  var i = el(id), e = el(id + 'Erro');
  if (i && i.setAttribute) { if (erro) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
  if (e) e.textContent = erro;
}
// acerta o contador de caracteres de um campo (o id do contador vem no data-contar)
// Recebe: campo — o elemento do campo.
// Devolve: nada — escreve o número no contador.
function contarCaracteres(campo) {
  var alvo = campo.getAttribute ? el(campo.getAttribute('data-contar')) : null;
  if (alvo) alvo.textContent = String((campo.value || '').length);
}
// o valor de um campo da página, sem espaços à volta ('' sem o campo)
// Recebe: id — o id do campo (string).
// Devolve: o texto do campo.
function valorDe(id) { var i = el(id); return i ? String(i.value || '').trim() : ''; }

// o motivo: pede-o cada ação de conta e cada endereço, e fica no rasto
var CAMPO_MOTIVO = { nome: 'motivo', rotulo: 'Motivo', tipo: 'area', min: 5, max: 300, nota: 'mínimo 5 · fica no rasto' };

/* Criar uma conta à mão: para a equipa, para um teste com email verdadeiro,
   para quem pede ajuda a entrar. O servidor recusa emails repetidos. Os
   dados pedem-se na janela, e a palavra-passe num campo de palavra-passe —
   num prompt() ficava em claro no ecrã.
   Devolve: nada — abre a janela; ao confirmar, cria no servidor e abre a ficha. */
function criarConta() {
  formulario('Criar conta', [
    { nome: 'email', rotulo: 'Email da conta nova', tipo: 'email', exemplo: 'Ex: nome@exemplo.pt' },
    { nome: 'nome', rotulo: 'Nome', obrigatorio: false, ajuda: 'Vazio, fica a parte do email antes do @.', max: 120 },
    { nome: 'password', rotulo: 'Palavra-passe', tipo: 'password', ajuda: '8 ou mais caracteres, com maiúscula, minúscula, número e símbolo.' },
    CAMPO_MOTIVO,
  ], function (v) {
    return enviar('/api/equipa/pessoas', { email: v.email, nome: v.nome, password: v.password, motivo: v.motivo })
      .then(function (d) { avisar('Conta criada: ' + d.email + ' (' + d.id + ').'); verPessoa(d.id); });
  }, {
    texto: 'Para a equipa, para um teste com email verdadeiro, ou para quem pede ajuda a entrar. Os termos ficam por aceitar: a pessoa aceita-os ao entrar pela primeira vez.',
    botao: 'Criar conta',
  });
}

/* ------------------------------- a ficha -------------------------------- */

// como a pessoa entra, por extenso
var ENTRADAS = { 'password + google': 'Palavra-passe e Google', password: 'Palavra-passe', google: 'Google', nenhuma: 'Nenhuma' };

/* A ficha completa de uma conta: a conta, as ligações, os serviços (com os
   interruptores), os pedidos que fez e — só ao master — as ações e as
   últimas ações da equipa sobre ela. Os serviços e o rasto chegam à parte:
   a ficha já está no ecrã, e um erro neles fica no cartão deles.
   Recebe: id — o id da conta (string).
   Devolve: nada — redesenha a vista com a ficha. */
function verPessoa(id) {
  nav('pessoas');
  marcarEndereco('pessoas', id);
  aCarregar('A abrir a ficha.');
  pedir('/api/equipa/pessoas/' + encodeURIComponent(id)).then(function (d) {
    var q = d.quem;
    fichaVista = q;
    document.title = (q.nome || q.email) + ' · Rendorium Equipa';
    var nomeVisto = q.nome || q.email;
    var estadoConta = q.apagada ? badge('dg', 'Apagada') : q.suspensa ? badge('dg', 'Suspensa') : badge('ok', 'Ativa');

    var topo = '<div class="fi-busca">' +
      '<button type="button" class="btn so-icone" aria-label="Voltar à procura"' + comAcao('verPessoas') + '>' + ic('voltar') + '</button>' +
      '<label class="procura">' + ic('procurar') + '<input id="q" type="search" placeholder="Pesquisar…" ' +
      'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" ' +
      'aria-label="Procurar outra conta por email, nome ou id" value="' + esc(ultimaProcura) + '"' + ligarA('enter', 'procurarPessoas') + '></label>' +
      '<span class="sub">Só dados de conta: nunca o que está nas casas, valores ou inquilinos.</span></div>';

    var cab = '<header class="card fi-cab"><span class="avatar" aria-hidden="true">' + esc(iniciais(nomeVisto)) + '</span>' +
      '<div class="fi-cab-txt"><div class="fi-nome"><h1>' + esc(nomeVisto) + '</h1>' + estadoConta + '</div>' +
      '<p class="sub n">' + esc(q.email) + ' · id ' + esc(q.id) + ' · entrou a ' + dia(q.desde) + '</p></div>' +
      '<div class="fi-cab-acoes">' +
      ((d.pedidos || []).length ? '<a class="btn" href="#pessoaPedidos">Pedidos <span class="n sub">' + esc(d.pedidos.length) + '</span></a>' : '') +
      (d.master ? '<button type="button" class="btn"' + comAcao('ir', ['rasto', q.id]) + '>Ver no rasto</button>' : '') +
      (veRastoTodos ? '<span id="fichaRasto" class="rs-na-ficha"></span>' : '') +
      '</div></header>';

    var limites = q.limites || [], propostas = q.propostas || [];
    var kv = function (rotulo, valor) { return '<div class="kv"><span>' + rotulo + '</span><span>' + valor + '</span></div>'; };
    var conta = '<section class="card" aria-labelledby="titConta"><div class="card-cab"><h2 id="titConta" class="card-tit">Conta</h2></div><div class="kvs">' +
      kv('Forma de entrar', esc(ENTRADAS[q.entrada] || q.entrada)) +
      kv('Última atividade', '<span class="n">' + idade(q.ultimaAtividade) + (q.versaoApp ? ' · versão ' + esc(q.versaoApp) : '') + '</span>') +
      kv('Casas e registos', '<span class="n">' + esc(q.casas) + ' casas · ' + esc(q.registos) + ' registos</span>') +
      kv('Pedidos e erros', '<span class="n">' + esc(q.pedidos) + ' pedidos · ' + esc(q.errosApanhados) + ' erros apanhados</span>') +
      kv('Termos', q.termos ? 'Versão ' + esc(q.termos) + ' aceite' : badge('wa', 'Por aceitar')) +
      kv('Propostas de quotas', !propostas.length ? 'Nenhuma por resolver'
        : '<span class="n">' + propostas.length + ' por resolver</span>' + propostas.map(function (p) {
            return '<span class="sub n">casa ' + esc(p.house_id) + ' · ' + dia(p.created_at) + '</span>';
          }).join('')) +
      kv('Travões ativos', !limites.length ? 'Nenhum'
        : '<span class="n">' + limites.length + '</span>' + limites.map(function (l) {
            return '<span class="sub n quebra">' + esc(l.k) + ' · ' + esc(l.n) + (Number(l.n) === 1 ? ' tentativa' : ' tentativas') + ' · até ' + hora(l.expires_at) + '</span>';
          }).join('')) +
      '</div></section>';

    var ligacoes = '<section class="card" aria-labelledby="titLigacoes"><div class="card-cab"><div class="card-cab-txt">' +
      '<h2 id="titLigacoes" class="card-tit">Ligações</h2><p class="sub">Quem partilha dados com esta conta. Só nomes e o estado.</p></div></div>' +
      ((q.ligacoes || []).length ? q.ligacoes.map(function (l) {
        return '<button type="button" class="linha tocavel"' + comAcao('verPessoa', [l.outro_id]) + '>' +
          '<span class="linha-txt"><span class="forte quebra">' + esc(l.outro_nome || l.outro_email) + '</span>' +
          '<span class="sub n">' + (l.sentido === 'enviada' ? 'esta conta convidou' : 'convidou esta conta') + ' · ' + esc(l.outro_id) + '</span></span>' +
          (l.status === 'accepted' ? badge('ok', esc(l.casas_partilhadas) + ' casas partilhadas') : badge('wa', 'Por responder')) +
          ic('seta', 'seta') + '</button>';
      }).join('') : '<div class="card-pe"><p class="sub">Esta conta não partilha nada com ninguém.</p></div>') + '</section>';

    var pedidos = (d.pedidos || []).length
      ? '<section class="card" id="pessoaPedidos" aria-labelledby="titPedidos"><div class="card-cab"><h2 id="titPedidos" class="card-tit">Pedidos</h2></div>' +
        d.pedidos.map(function (o) {
          return '<button type="button" class="linha tocavel"' + comAcao('verPedido', [o.id]) + '>' + selo(o) +
            '<span class="linha-txt"><span class="quebra">' + esc(o.subject) + '</span><span class="sub n">' + dia(o.created_at) + '</span></span>' +
            ic('seta', 'seta') + '</button>';
        }).join('') + '</section>'
      : '';

    var lado = '';
    if (d.master) {
      lado = (q.apagada
        ? '<section class="card card-pad"><h2 class="card-tit">Ações</h2><p class="sub">A conta foi apagada: já não há onde mexer.</p></section>'
        : cartaoAcoes(q)) + '<div id="pessoaRasto"></div>';
    } else if (!q.apagada && !q.suspensa && !q.emailConfirmado) {
      // o suporte só tem esta: as outras são do master (KAN-523)
      lado = '<section class="card card-pad acoes-cartao"><h2 class="card-tit">Ações</h2><p class="sub">Pede um motivo e fica no rasto com o teu nome.</p>' +
        '<button type="button" class="btn lista"' + comAcao('acaoConta', [q.id, 'reenviar-confirmacao']) + '>Reenviar a confirmação do email</button></section>';
    }

    el('conteudo').innerHTML = topo + cab +
      '<div class="fi-grelha"><div class="fi-main">' + conta + cartaoLeitura(q, d.leitura, d.pedidos) + ligacoes + '<div id="servicosCard"></div>' + pedidos + '</div>' +
      (lado ? '<aside class="fi-lado" aria-label="Ações sobre a conta">' + lado + '</aside>' : '') + '</div>';
    // os serviços chegam à parte: a ficha já está no ecrã, e um erro aqui fica no cartão
    verServicos(q.id);
    if (d.master) verRastoDaPessoa(q.id);
    if (veRastoTodos) rastoDaConta(q.id);
  }).catch(falha);
}

/* O cartão «Ver a conta» da ficha (KAN-527, KAN-528): as autorizações em
   vigor, uma por pedido (o pedido e até quando), o botão que abre a conta
   (ativo só com o papel certo e uma autorização em vigor; senão, a frase diz
   porquê) e as vistas, com o motivo e o pedido, que são só da equipa.
   Recebe: q — a ficha; l — o d.leitura do servidor ({ autorizacoes, vistas,
   pode, porque }); pedidos — os pedidos da pessoa (para o nome de cada um).
   Devolve: string HTML com o cartão ('' sem l). */
function cartaoLeitura(q, l, pedidos) {
  if (!l) return '';
  var as = l.autorizacoes || [];
  fichaLeitura = { id: q.id, autorizacoes: as };
  var nomes = {};
  (pedidos || []).forEach(function (p) { nomes[p.id] = p.subject; });
  var estado = as.length ? badge('ok', as.length === 1 ? 'Autorizada até ' + data(as[0].expiraAt) : as.length + ' pedidos autorizados') : badge('wa', 'Sem autorização');
  var lista = as.map(function (a) {
    return '<p class="linha sub n">Pedido «' + esc(cortarTexto(a.assunto || nomes[a.pedidoId] || a.pedidoId, 60)) + '» · até ' + data(a.expiraAt) + '</p>';
  }).join('');
  var vistas = (l.vistas || []).slice(0, 10).map(function (v) {
    var fim = v.fimAt ? hora(v.fimAt) : 'aberta';
    var ped = v.pedidoId ? ' · pedido «' + esc(nomes[v.pedidoId] || v.pedidoId) + '»' : '';
    return '<p class="linha sub n">' + data(v.inicioAt) + ' a ' + fim + ' · ' + esc(v.nome) + ' (' + esc(v.papel) + ')' + ped +
      (v.motivo ? ' · ' + esc(v.motivo) : '') + '</p>';
  }).join('');
  return '<section class="card card-pad leitura-cartao" aria-labelledby="titLeitura">' +
    '<div class="card-tit-linha"><h2 id="titLeitura" class="card-tit">Ver a conta</h2>' + estado + '</div>' +
    '<p class="sub">Abre a app desta pessoa como ela a vê, durante 30 minutos, com a autorização que ela te deu num pedido. Podes experimentar mudanças: ficam só na tua janela e ela não as vê. Pede o motivo, e ela vê o teu nome na lista dela.</p>' +
    lista +
    '<button type="button" class="btn lista"' + (l.pode ? comAcao('verContaComoPessoa', [q.id]) : ' disabled aria-describedby="leituraPorque"') + '>Ver a conta como a pessoa</button>' +
    (l.pode ? '' : '<p class="sub" id="leituraPorque">' + esc(l.porque) + '</p>') +
    '<h3 class="lbl">Vistas da equipa</h3>' + (vistas || '<p class="sub">Ninguém da equipa viu esta conta.</p>') +
    '</section>';
}

// a pessoa da ficha aberta e as autorizações dela, para a janela de «Ver a conta como a pessoa»
var fichaLeitura = null;

/* Abre a janela de «Ver a conta como a pessoa»: o pedido a que responde,
   entre os que ela autorizou (o primeiro escolhido; a autorização é desse
   pedido, KAN-528), e o motivo (obrigatório, como nas ações de conta). Ao
   confirmar, a janela nova abre-se logo (no gesto, antes de esperar pelo
   servidor: depois de um await os browsers bloqueiam-na) e só depois vai
   para o bilhete; se o servidor recusar, fecha-se e o erro fica na janela.
   Recebe: id — o id da conta; pedidoId (opcional) — só este pedido (o
   «Ver a conta» do pedido aberto).
   Devolve: nada — abre a janela. */
function verContaComoPessoa(id, pedidoId) {
  var as = fichaLeitura && fichaLeitura.id === id ? fichaLeitura.autorizacoes : [];
  if (pedidoId) as = as.filter(function (a) { return a.pedidoId === pedidoId; });
  var opcoes = as.map(function (a) {
    return { valor: String(a.pedidoId), rotulo: cortarTexto(a.assunto || 'Sem assunto', 60) + ' · até ' + data(a.expiraAt) };
  });
  var q = fichaVista && fichaVista.id === id ? fichaVista : { id: id };
  /* o motivo é o do pedido para ver a conta, que a pessoa leu (KAN-527-7):
     só se pede aqui quando alguma autorização é de antes dele */
  var semMotivo = !as.length || as.some(function (a) { return !a.motivo; });
  formulario('Ver a conta como a pessoa', [
    { nome: 'pedido', rotulo: 'Pedido a que respondes', tipo: 'escolha', opcoes: opcoes, ajuda: 'Só os pedidos em que a pessoa autorizou.' },
  ].concat(semMotivo ? [CAMPO_MOTIVO] : []), function (v) {
    var janela = null;
    try { janela = window.open('', '_blank'); } catch (e) { janela = null; }
    if (!janela) return Promise.reject(new Error('O browser bloqueou a janela nova: deixa este endereço abrir janelas e tenta outra vez.'));
    return enviar('/api/equipa/pessoas/' + encodeURIComponent(id) + '/ver', { motivo: v.motivo, pedidoId: v.pedido || null })
      .then(function (d) {
        if (!janela.closed) {
          try { janela.opener = null; } catch (e) { /* sem acesso: segue */ }
          janela.location.href = d.url;
        } else {
          avisar('Fechaste a janela nova antes de a conta abrir. A vista fica no rasto e fecha sozinha.', 'erro');
        }
        if (pedidoId) verPedido(pedidoId); else verPessoa(id);
      }, function (e) {
        if (!janela.closed) janela.close();
        throw e;
      });
  }, {
    texto: 'Abre a app de ' + nomeDe(q) + ' numa janela nova, durante 30 minutos. O que mudares lá fica só nessa janela. Fica no rasto com o motivo e o pedido, e a pessoa vê o teu nome na lista dela.' +
      (semMotivo ? '' : ' O motivo é o que escreveste ao pedir para ver a conta' + (as.length === 1 ? ': ' + esc(as[0].motivo) + '.' : '.')),
    botao: 'Abrir a conta',
  });
}

/* O bloco «A conta da pessoa» de um pedido aberto (KAN-528): o estado do
   pedido de autorização num selo (à espera da pessoa, aceite até…,
   recusado, acabou), «Pedir para ver a conta» quando se pode, ou a frase do
   porquê, e «Ver a conta» com ela em vigor.
   Recebe: p — o pedido; c — o d.conta do servidor ({ estado, pedidaAt,
   pedidaNome, aceiteAt, expiraAt, fimAt, fimMotivo, pode, porque, podeVer });
   q — a ficha de quem escreveu.
   Devolve: string HTML com o bloco ('' sem c). */
function blocoContaDoPedido(p, c, q) {
  if (!c) return '';
  var selo = {
    nenhum: '',
    pedida: badge('wa', 'À espera da pessoa'),
    'em-vigor': badge('ok', 'Aceite até ' + data(c.expiraAt)),
    recusada: badge('dg', 'Recusado'),
    acabou: badge('', 'Acabou'),
  }[c.estado] || '';
  var linha = '';
  if (c.estado === 'pedida') linha = 'Pedido por ' + esc(c.pedidaNome || 'alguém da equipa') + ' a ' + data(c.pedidaAt) + '. A pessoa recebeu-o na app e por email.';
  else if (c.estado === 'em-vigor') linha = 'A pessoa autorizou a ' + data(c.aceiteAt) + '. Vale até ' + data(c.expiraAt) + ', ou até o pedido ficar concluído.';
  else if (c.estado === 'recusada') linha = 'A pessoa recusou a ' + data(c.fimAt) + '. Podes pedir outra vez, se for mesmo preciso.';
  else if (c.estado === 'acabou') linha = 'Acabou a ' + data(c.fimAt) + ({ removida: ', quando a pessoa removeu a autorização', pedido: ', quando o pedido ficou concluído' }[c.fimMotivo] || '') + '.';
  else linha = 'Para ver a conta, pede autorização à pessoa: ela recebe o pedido na app e por email, e autoriza ou recusa aqui. Vale enquanto o pedido estiver aberto, até 7 dias.';
  var botao = '';
  if (c.podeVer && q && !q.desconhecido) botao = '<button type="button" class="btn"' + comAcao('verContaDoPedido', [q.id, p.id]) + '>Ver a conta</button>';
  else if (c.pode) botao = '<button type="button" class="btn"' + comAcao('pedirConta', [p.id]) + '>Pedir para ver a conta</button>';
  // o motivo com que se pediu, que a pessoa leu antes de autorizar (KAN-527-7)
  var motivo = c.motivo && (c.estado === 'pedida' || c.estado === 'em-vigor') ? '<p class="sub">Motivo: ' + esc(c.motivo) + '</p>' : '';
  return '<div class="pd-conta"><p><span class="pd-decisao-tit">A conta da pessoa</span> ' + selo + '</p>' +
    '<p class="sub">' + linha + '</p>' + motivo +
    (botao ? '<div class="pd-decisao-botoes">' + botao + '</div>'
      : (c.porque && c.estado !== 'pedida' && c.estado !== 'em-vigor' ? '<p class="sub">' + esc(c.porque) + '</p>' : '')) +
    '</div>';
}

/* «Pedir para ver a conta» num pedido aberto: pede o motivo (obrigatório,
   de 5 a 300 caracteres, KAN-527-7), que a pessoa lê antes de autorizar, na
   app e no email, e pede no servidor; depois reabre o pedido, com o estado
   novo. Com ele, o «Ver a conta» deste pedido já não pede motivo.
   Recebe: id — o id do pedido.
   Devolve: nada — abre a janela. */
function pedirConta(id) {
  formulario('Pedir para ver a conta', [CAMPO_MOTIVO_PEDIDO], function (v) {
    return enviar('/api/equipa/pedidos/' + encodeURIComponent(id) + '/pedir-conta', { motivo: v.motivo })
      .then(function () { avisar('Pedido enviado. A pessoa responde no pedido, na app.'); verPedido(id); });
  }, {
    texto: 'A pessoa recebe o pedido na app e por email, com o motivo, e autoriza ou recusa neste pedido. Se autorizar, podes ver a conta durante até 7 dias, ou até o pedido ficar concluído. Fica no rasto com o teu nome e o motivo.',
    botao: 'Pedir',
  });
}

// o motivo de pedir para ver a conta: a pessoa lê-o antes de autorizar, e fica no rasto
var CAMPO_MOTIVO_PEDIDO = {
  nome: 'motivo', rotulo: 'Para que precisas de ver a conta', tipo: 'area', min: 5, max: 300,
  exemplo: 'Ex: ver porque a renda de março não aparece nos gráficos', nota: 'mínimo 5 · a pessoa lê-o',
};

/* «Ver a conta» no pedido aberto, com a autorização dele em vigor: vai buscar
   a ficha (as autorizações em vigor) e abre a mesma janela da ficha, só com
   este pedido.
   Recebe: uid — o id da conta; pedidoId — o id do pedido.
   Devolve: nada — abre a janela, ou avisa do erro. */
function verContaDoPedido(uid, pedidoId) {
  pedir('/api/equipa/pessoas/' + encodeURIComponent(uid)).then(function (d) {
    fichaLeitura = { id: uid, autorizacoes: (d.leitura && d.leitura.autorizacoes) || [] };
    fichaVista = d.quem || { id: uid };
    if (!fichaLeitura.autorizacoes.some(function (a) { return a.pedidoId === pedidoId; })) {
      avisar('A autorização deste pedido acabou entretanto.', 'erro');
      verPedido(pedidoId);
      return;
    }
    verContaComoPessoa(uid, pedidoId);
  }).catch(function (e) { avisar(e.message, 'erro'); });
}

// corta um texto a n caracteres, com reticências
// Recebe: s — o texto; n — o máximo.
// Devolve: o texto cortado.
function cortarTexto(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }

/* As ações sobre a conta, cada uma um botão que abre a janela com o motivo
   — é o que daqui a seis meses distingue "porque foi preciso" de "ninguém
   sabe". Suspender em âmbar e apagar em vermelho, para nunca se carregar
   por engano no que pesa.
   Recebe: q — a ficha da conta (objeto com id, entrada, suspensa e limites, entre o resto).
   Devolve: string HTML com o cartão de ações, pronta a inserir. */
function cartaoAcoes(q) {
  var b = function (acao, nome, classe, extra) {
    return '<button type="button" class="btn lista ' + (classe || '') + '"' + comAcao('acaoConta', [q.id, acao]) + '>' + nome + (extra || '') + '</button>';
  };
  var travoes = (q.limites || []).length;
  return '<section class="card card-pad acoes-cartao" aria-labelledby="titAcoes">' +
    '<div class="card-tit-linha"><h2 id="titAcoes" class="card-tit">Ações</h2>' + badge('ac', 'master') + '</div>' +
    '<p class="sub">Cada ação pede um motivo e fica no rasto com o teu nome.</p>' +
    b('sessoes', 'Terminar sessões em todos os aparelhos') +
    b('limpar-limites', 'Limpar travões de tentativas', '', travoes ? ' <span class="n sub">' + travoes + '</span>' : '') +
    (q.emailConfirmado || q.suspensa ? '' : b('reenviar-confirmacao', 'Reenviar a confirmação do email')) +
    b('email', 'Mudar email') +
    b('password', 'Definir palavra-passe nova') +
    (String(q.entrada || '').indexOf('google') > -1 ? b('desligar-google', 'Desligar o Google') : '') +
    (q.suspensa ? b('reativar', 'Reativar a conta') : b('suspender', 'Suspender', 'texto-aviso')) +
    b('apagar', 'Apagar de vez', 'texto-perigo') +
    '</section>';
}

// o nome da pessoa da ficha, a negrito, para as frases das janelas
var nomeDe = function (q) { return '<b>' + esc(q.nome || q.email || 'A pessoa') + '</b>'; };

/* O que cada ação de conta diz e pede na janela: o título, a frase do que
   vai acontecer (com o nome da pessoa), o botão (vermelho cheio quando
   pesa) e, quando a ação o pede, o campo do valor. */
var ACOES_CONTA = {
  'reenviar-confirmacao': { titulo: 'Reenviar a confirmação do email', botao: 'Reenviar',
    texto: function (q) { return nomeDe(q) + ' recebe outra ligação para confirmar ' + (q.email ? '<b>' + esc(q.email) + '</b>' : 'o email') + '. São até 3 por hora, contando os que a pessoa pede na app.'; } },
  sessoes: { titulo: 'Terminar sessões em todos os aparelhos', botao: 'Terminar sessões',
    texto: function (q) { return nomeDe(q) + ' tem de voltar a entrar em todos os aparelhos. Os dados ficam como estão.'; } },
  'limpar-limites': { titulo: 'Limpar travões de tentativas', botao: 'Limpar travões',
    texto: function (q) {
      var n = (q.limites || []).length;
      return 'Apaga os travões ativos desta conta' + (n ? ' (' + n + ')' : '') + ': ' + nomeDe(q) + ' pode voltar a tentar já, sem esperar que acabem.';
    } },
  email: { titulo: 'Mudar email', botao: 'Mudar email',
    campo: { nome: 'valor', rotulo: 'Email novo', tipo: 'email', exemplo: 'Ex: nome@exemplo.pt' },
    texto: function (q) {
      return 'Hoje é ' + (q.email ? '<b>' + esc(q.email) + '</b>' : 'outro') + '. A pessoa passa a entrar com o novo, que fica por confirmar: ' +
        'vai uma ligação de confirmação para o novo e um aviso para o antigo, e a app pede a confirmação antes de continuar.';
    } },
  password: { titulo: 'Definir palavra-passe nova', botao: 'Definir palavra-passe',
    campo: { nome: 'valor', rotulo: 'Palavra-passe nova', tipo: 'password', ajuda: '8 ou mais caracteres, com maiúscula, minúscula, número e símbolo.' },
    texto: function (q) { return 'Para quem ficou trancado fora sem acesso ao email. As sessões abertas de ' + nomeDe(q) + ' terminam todas.'; } },
  'desligar-google': { titulo: 'Desligar o Google', botao: 'Desligar o Google',
    texto: function (q) { return nomeDe(q) + ' deixa de entrar pelo Google e fica com a palavra-passe. Numa conta só com o Google, o servidor recusa: trancava a pessoa fora.'; } },
  suspender: { titulo: 'Suspender a conta', botao: 'Suspender', perigo: true,
    texto: function (q) { return nomeDe(q) + ' deixa de conseguir entrar e as sessões abertas terminam. Os dados ficam como estão; podes reativar quando quiseres.'; } },
  reativar: { titulo: 'Reativar a conta', botao: 'Reativar',
    texto: function (q) { return nomeDe(q) + ' volta a poder entrar. As sessões de antes da suspensão não voltam.'; } },
  apagar: { titulo: 'Apagar de vez', botao: 'Apagar de vez', perigo: true,
    campo: { nome: 'valor', rotulo: 'Email exato da conta', tipo: 'email' },
    texto: function (q) {
      return 'Apaga mesmo: casas, registos, partilhas, tudo. Não se desfaz. Para confirmar, escreve o email exato da conta' +
        (q.email ? ': <b>' + esc(q.email) + '</b>' : '') + '.';
    } },
};

/* Abre a janela de uma ação sobre a conta (do master, menos reenviar a
   confirmação, que é também do suporte): o que vai acontecer,
   o valor quando a ação o pede (o email novo; a palavra-passe num campo de
   palavra-passe; apagar pede o email exato como confirmação) e o motivo —
   sem motivo não acontece nada.
   Recebe: id — o id da conta (string); acao — a ação (string: sessoes,
   limpar-limites, email, password, desligar-google, suspender,
   reativar ou apagar).
   Devolve: nada — abre a janela; ao confirmar, executa e recarrega a ficha. */
function acaoConta(id, acao) {
  var a = Object.prototype.hasOwnProperty.call(ACOES_CONTA, acao) ? ACOES_CONTA[acao] : null;
  if (!a) return;
  var q = fichaVista && fichaVista.id === id ? fichaVista : { id: id };
  formulario(a.titulo, (a.campo ? [a.campo] : []).concat([CAMPO_MOTIVO]), function (v) {
    return fazerAcaoConta(id, acao, a.campo ? v.valor : undefined, v.motivo);
  }, { texto: a.texto(q), botao: a.botao, perigo: a.perigo });
}

// Manda a ação de conta ao servidor; com a resposta, diz o resultado no aviso e recarrega a ficha.
// Recebe: id — o id da conta (string); acao — a ação (string); valor — o que a
// ação pede (email, palavra-passe, a confirmação de apagar; ou nada); motivo — o motivo, que fica no rasto.
// Devolve: a promessa do pedido (rejeita com o erro do servidor, que a janela mostra).
function fazerAcaoConta(id, acao, valor, motivo) {
  return enviar('/api/equipa/pessoas/' + encodeURIComponent(id) + '/acao', { acao: acao, valor: valor, motivo: motivo })
    .then(function (d) { avisar(maiuscula(d.resultado || 'feito') + '.'); verPessoa(id); });
}

/* As últimas ações da equipa sobre esta conta (só o master lê o rasto):
   as cinco mais recentes, sem as aberturas da ficha, que são leituras.
   Recebe: id — o id da conta (string).
   Devolve: nada — preenche o cartão pessoaRasto (um erro aqui fica calado). */
function verRastoDaPessoa(id) {
  pedir('/api/equipa/auditoria?alvo=' + encodeURIComponent(id)).then(function (d) {
    var regs = (d.registos || []).filter(function (r) { return r.acao !== 'pessoa.ver'; }).slice(0, 5);
    el('pessoaRasto').innerHTML = '<section class="card card-pad rs-pessoa" aria-labelledby="titRastoPessoa">' +
      '<h2 id="titRastoPessoa" class="lbl">Últimas ações da equipa</h2>' +
      (regs.length ? regs.map(function (r) {
        return '<p class="linha sub n">' + dia(r.at) + ' · ' + esc(r.nome || r.quem) + ' · ' + esc(r.acao) + (r.detalhe ? ' — ' + esc(r.detalhe) : '') + '</p>';
      }).join('') : '<p class="sub">Ninguém da equipa mexeu nesta conta.</p>') + '</section>';
  }).catch(function () {});
}

/* ------------------------- os serviços da conta ------------------------- */

// a última lista pintada, para a confirmação ao desligar saber quem cai junto
var servicosVistos = [];

/* O cartão «Serviços» da ficha: cada separador da app é um serviço que se
   pode desligar a esta conta. Vai buscar a lista ao servidor e pinta-a por
   pintarServicos; o resto da ficha já está no ecrã, por isso um erro aqui
   fica dentro do cartão em vez de deitar a ficha abaixo.
   Recebe: id — o id da conta (string).
   Devolve: nada — preenche o cartão servicosCard. */
function verServicos(id) {
  el('servicosCard').innerHTML = cartaoServicos('', esperaHtml('A pedir os serviços desta conta.'));
  pedir('/api/equipa/pessoas/' + encodeURIComponent(id) + '/servicos')
    .then(function (d) { pintarServicos(id, d.servicos); })
    .catch(function (e) {
      el('servicosCard').innerHTML = cartaoServicos('', '<div class="card-pe"><p class="erro-txt">' + esc(e.message) + '</p></div>');
    });
}

/* A moldura do cartão dos serviços: o título, a frase que diz o que desligar
   faz, a contagem dos ligados e o corpo.
   Recebe: contagem — o texto da contagem ('' sem ela); corpo — o HTML do corpo.
   Devolve: string HTML com o cartão. */
function cartaoServicos(contagem, corpo) {
  return '<section class="card" aria-labelledby="titServicos"><div class="card-cab"><div class="card-cab-txt">' +
    '<h2 id="titServicos" class="card-tit"><b>Serviços</b></h2>' +
    '<p class="sub">Desligar um serviço tira esse separador da app desta pessoa, e os que dependem dele vão junto. ' +
    'Nada é apagado: ao ligar outra vez fica tudo como estava.</p></div>' +
    (contagem ? '<span class="sub n">' + contagem + '</span>' : '') + '</div>' + corpo + '</section>';
}

/* Os serviços que dependem de um: os que o requerem, e os que requerem
   esses, pela ordem do catálogo — a mesma regra do fecho que o servidor
   aplica ao desligar, calculada aqui só para se mostrar antes de confirmar.
   Recebe: lista — os serviços (array de {id, nome, ligado, requer}); id — o serviço de que se parte.
   Devolve: array com os serviços dependentes (objetos da lista), sem o próprio. */
function dependentesDoServico(lista, id) {
  var fora = {};
  fora[id] = true;
  var mudou = true;
  while (mudou) {
    mudou = false;
    lista.forEach(function (s) {
      if (!fora[s.id] && s.requer.some(function (r) { return fora[r]; })) { fora[s.id] = true; mudou = true; }
    });
  }
  return lista.filter(function (s) { return fora[s.id] && s.id !== id; });
}

/* Pinta o cartão: um interruptor por serviço, com o nome, o que ele requer
   e os que dependem dele. Um serviço desligado cujo requerido também está
   desligado tem o interruptor parado — o servidor recusava, e é mais claro
   dizer logo o que ligar primeiro. A linha inteira é o rótulo do
   interruptor: tocar no nome também liga e desliga.
   Recebe: id — o id da conta (string); lista — os serviços (array de {id, nome, ligado, requer}).
   Devolve: nada — redesenha o cartão servicosCard. */
function pintarServicos(id, lista) {
  servicosVistos = lista;
  var porId = {};
  lista.forEach(function (s) { porId[s.id] = s; });
  var b = function (servico, ligar, idNome, parado) {
    return '<button type="button" class="sw" role="switch" id="sw-' + esc(servico) + '" aria-checked="' + (ligar ? 'false' : 'true') + '"' +
      ' aria-labelledby="' + esc(idNome) + '"' + (parado ? ' disabled' : comAcao('mudarServico', [id, servico, ligar ? 'ligar' : 'desligar'])) + '></button>';
  };
  var ligados = lista.filter(function (s) { return s.ligado; }).length;
  var linhas = lista.map(function (s) {
    var dep = dependentesDoServico(lista, s.id).map(function (x) { return x.nome; });
    var faltam = s.requer.filter(function (r) { return porId[r] && !porId[r].ligado; })
      .map(function (r) { return porId[r].nome; });
    var requer = s.requer.map(function (r) { return porId[r] ? porId[r].nome : r; });
    var idNome = 'svn-' + s.id;
    return '<label class="sv' + (s.ligado ? '' : ' off') + '" for="sw-' + esc(s.id) + '">' + b(s.id, !s.ligado, idNome, !s.ligado && faltam.length > 0) +
      '<span class="sv-txt"><span class="sv-nome" id="' + esc(idNome) + '">' + esc(s.nome) + '</span>' +
      (requer.length ? '<span class="sub">requer ' + esc(requer.join(', ')) + '</span>' : '') +
      (dep.length ? '<span class="sub">Dependem dele: ' + esc(dep.join(', ')) + '</span>' : '') +
      (!s.ligado && faltam.length ? '<span class="sub aviso-txt">liga primeiro ' + esc(faltam.join(', ')) + '</span>' : '') +
      '</span></label>';
  }).join('');
  el('servicosCard').innerHTML = cartaoServicos(ligados + ' de ' + lista.length + ' ligados', '<div class="sv-grelha">' + linhas + '</div>');
}

/* Liga ou desliga um serviço desta conta. Desligar pede confirmação NO
   CARTÃO (a faixa âmbar do canvas, B-Conta) e diz quais caem junto (os
   dependentes que ainda estão ligados); ligar não pede — não tira nada a
   ninguém. O servidor devolve a lista nova e o cartão repinta-se com ela; a
   recusa (ligar sem os requeridos) aparece no aviso tal como o servidor a diz.
   Recebe: id — o id da conta (string); servico — o id do serviço (string);
   ligado — true para ligar, false para desligar; confirmado — true quando
   vem do botão da faixa (já se viu o que cai).
   Devolve: nada — grava no servidor e repinta o cartão (ou mostra a faixa). */
function mudarServico(id, servico, ligado, confirmado) {
  var nome = servico, caem = [];
  servicosVistos.forEach(function (s) { if (s.id === servico) nome = s.nome; });
  if (!ligado) {
    caem = dependentesDoServico(servicosVistos, servico)
      .filter(function (s) { return s.ligado; }).map(function (s) { return s.nome; });
    if (!confirmado) { mostrarAvisoDesligar(id, servico, nome, caem); return; }
  }
  pedir('/api/equipa/pessoas/' + encodeURIComponent(id) + '/servicos/' + encodeURIComponent(servico), {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ligado: ligado }),
  }).then(function (d) {
    pintarServicos(id, d.servicos);
    avisar((ligado ? 'Ligado: ' : 'Desligado: ') + nome + (caem.length ? ', e com ele ' + caem.join(', ') : '') + '.');
  }).catch(function (e) { avisar(e.message, 'erro'); });
}

/* A faixa âmbar que pergunta antes de desligar, dentro do cartão dos
   serviços (o canvas, B-Conta): o que se desliga, o que cai junto, que nada
   é apagado, e os dois botões. Uma só de cada vez; repintar o cartão
   tira-a. Substitui o confirm() do browser, que a casa não usa.
   Recebe: id — a conta; servico — o id do serviço; nome — o nome legível;
   caem — os nomes dos dependentes que ainda estão ligados.
   Devolve: nada — escreve a faixa no fim do cartão e põe o foco no Cancelar. */
function mostrarAvisoDesligar(id, servico, nome, caem) {
  var cartao = el('servicosCard') && el('servicosCard').querySelector('section');
  if (!cartao) return;
  var velho = el('svAviso');
  if (velho) velho.remove();
  var txt = caem.length
    ? 'Desligar <b>' + esc(nome) + '</b>? Desligam-se também, porque dependem dele: ' + esc(caem.join(', ')) + ' — e voltam a ligar-se um a um. '
    : 'Desligar <b>' + esc(nome) + '</b> a esta conta. ';
  cartao.insertAdjacentHTML('beforeend', '<div class="sv-aviso" id="svAviso" role="alert">' + ic('erros') +
    '<p>' + txt + 'O separador some da app da pessoa e os dados deste serviço deixam de sair do servidor. ' +
    'Nada é apagado — ao ligar outra vez, volta tudo como estava.</p>' +
    '<span class="sv-aviso-acoes"><button type="button" class="btn sm" id="svAvisoNao"' + comAcao('cancelarServico') + '>Cancelar</button>' +
    '<button type="button" class="btn sm sv-aviso-sim"' + comAcao('confirmarServico', [id, servico]) + '>' +
    (caem.length ? 'Desligar os ' + (caem.length + 1) : 'Desligar') + '</button></span></div>');
  var nao = el('svAvisoNao');
  if (nao) nao.focus();
}

/* ------------------------------- operação ------------------------------- */

// o que se espera de cada operação agendada; passado o dobro, é alarme
var CADENCIA = { copia: 26, vigia: 2, resumo: 26 };   // horas
var OPS = { copia: 'Cópia diária', vigia: 'Vigia dos limites', resumo: 'Resumo diário' };
// os números do consumo que vão em quadrados grandes, com o nome que se lê
// (o «Casas · registos» do resumo parte-se em dois quadrados: cada um tem o seu gráfico)
var QUADROS = { 'Contas': 'Contas', 'Ativos (24h)': 'Ativos nas últimas 24 h', 'Casas': 'Casas', 'Registos': 'Registos', 'Pedidos abertos': 'Pedidos abertos', 'Erros (24h)': 'Erros nas 24 h' };
// o campo do consumo → a medida do gráfico que ele abre, como o painel a manda (consumo-serie.js:medidasDosCampos)
var medidasDoConsumo = {};

/* O painel de operação inteiro: o consumo à cabeça (KAN-144: é o que se vem
   ver), com os tectos do plano gratuito e cada valor a abrir o seu gráfico;
   depois a sessão de teste (fora de produção), as tarefas agendadas, as
   cópias no R2 com o histórico e os endereços de email. Os endereços chegam
   à parte, por verEnderecos — o resto do painel não fica à espera do Cloudflare.
   Devolve: nada — redesenha a vista com o painel. */
function verOperacao() {
  aCarregar('A ler as tarefas, o consumo e as cópias.');
  pedir('/api/equipa/operacao').then(function (d) {
    var agora = Date.now();
    medidasDoConsumo = d.medidas || {};
    var cab = cabecalho('Operação', '<span class="n">' + (d.teste ? 'Ambiente ' + esc(d.teste) : 'Produção') + ' · atualizado às ' + hora(agora) + ' de ' + dia(agora) + '</span>',
      '<button type="button" class="btn"' + comAcao('abrirIncidente') + '>' + ic('erros') + 'Incidente</button>' +
      '<button type="button" class="btn"' + comAcao('ir', ['operacao']) + '>' + ic('atualizar') + 'Atualizar</button>') + '<div id="opIncidente"></div>';

    /* fora de produção: uma sessão de teste a um clique — a mesma ligação
       que o /test do Discord dá, com a mesma lavagem de contas */
    var teste = !d.teste ? '' :
      '<section class="card card-pad" aria-labelledby="titTeste"><div class="card-cab-txt"><h2 id="titTeste" class="card-tit">Sessão de teste</h2>' +
      '<p class="sub">As contas de teste ficam de um dia para o outro. Retomar volta à mais recente, com os dados intactos; Extra cria mais uma; Limpar apaga as tuas e começa do zero.</p></div>' +
      '<div class="chips op-teste-botoes"><button type="button" class="btn sm"' + comAcao('sessaoTeste', ['retomar']) + '>Retomar</button>' +
      '<button type="button" class="btn sm"' + comAcao('sessaoTeste', ['extra-dados']) + '>Extra com dados</button>' +
      '<button type="button" class="btn sm"' + comAcao('sessaoTeste', ['extra']) + '>Extra</button>' +
      '<button type="button" class="btn sm texto-perigo"' + comAcao('sessaoTeste', ['limpar']) + '>Limpar</button></div>' +
      '<div id="ligTeste"></div></section>' +
      /* e as sessões de teste abertas, de quem e onde, para as terminar ou
         apagar as contas (chegam à parte, por verSessoesTeste) */
      '<section class="card" aria-labelledby="titSessoesTeste"><div class="card-cab"><div class="card-cab-txt">' +
      '<h2 id="titSessoesTeste" class="card-tit">Sessões de teste abertas</h2>' +
      '<p class="sub">Cada browser onde uma ligação de teste foi aberta e ainda tem sessão, por quem a pediu no Discord e por conta. Terminar faz sair (a conta e os dados ficam); apagar leva a conta e os dados.</p></div></div>' +
      '<div id="sessoesTeste">' + esperaHtml('A ler as sessões.') + '</div></section>';

    var vistos = {};
    (d.crons || []).forEach(function (c) { vistos[c.op] = c; });
    var tarefas = '<section class="hb-fila" aria-label="Tarefas agendadas">' + Object.keys(OPS).map(function (op) {
      var c = vistos[op];
      var horas = c ? (agora - c.at) / 3600000 : Infinity;
      var tom = !c || !c.ok || horas > 2 * CADENCIA[op] ? 'dg' : horas > CADENCIA[op] ? 'wa' : 'ok';
      var texto = !c ? 'Nunca correu' : !c.ok ? 'Falhou' : horas > 2 * CADENCIA[op] ? 'Parada' : horas > CADENCIA[op] ? 'Atrasada' : 'Correu bem';
      return '<div class="hb ' + tom + '"><div class="hb-topo"><span class="hb-nome">' + OPS[op] + '</span>' + badge(tom, texto) + '</div>' +
        '<p class="sub n">' + (c ? 'Última ' + idade(c.at) : 'Ainda sem rasto') + ' · espera-se a cada ' + CADENCIA[op] + ' h</p></div>';
    }).join('') + '</section>';

    var quadros = [], tectos = [], pesadas = null;
    (d.consumo || []).forEach(function (f) {
      var nome = String(f.name || '');
      var duas = nome === 'Casas · registos' ? /^\s*(\d+)\s*·\s*(\d+)\s*$/.exec(limpo(f.value)) : null;
      if (duas) quadros.push({ name: 'Casas', value: duas[1] }, { name: 'Registos', value: duas[2] });
      else if (Object.prototype.hasOwnProperty.call(QUADROS, nome)) quadros.push(f);
      else if (/consultas mais pesadas/i.test(nome)) pesadas = f;
      else if (nome !== 'Cópias de segurança') tectos.push(f);   // essa já vai no cartão das cópias
    });
    var consumo = '<section class="op-consumo" aria-labelledby="titConsumo"><div class="op-consumo-cab"><h2 id="titConsumo" class="seccao-tit">Consumo</h2>' +
      '<p class="sub">Toca num valor para veres a evolução.</p></div>' +
      (quadros.length ? '<div class="st-fila">' + quadros.map(quadroDeConsumo).join('') + '</div>' : '') +
      (tectos.length || pesadas ? '<div class="op-duas">' +
        (tectos.length ? '<section class="card op-tectos" aria-labelledby="titTectos"><div class="card-cab"><div class="card-cab-txt">' +
          '<h2 id="titTectos" class="card-tit">Tectos do plano gratuito</h2><p class="sub">O resumo diário marca aos 70% e aos 90%; a vigia avisa aos 80%.</p></div></div>' +
          tectos.map(linhaDeTecto).join('') + '</section>' : '') +
        (pesadas ? '<section class="card card-pad op-pesadas" aria-labelledby="titPesadas"><h2 id="titPesadas" class="card-tit">Consultas mais pesadas · 24 h</h2>' +
          '<div>' + String(pesadas.value || '').split('\n').map(linhaDeConsulta).join('') + '</div></section>' : '') +
        '</div>' : '') + '</section>';

    el('conteudo').innerHTML = cab + consumo + teste + tarefas + cartaoCopias(d) + cartaoEnderecos();
    verIncidente();   // o incidente ligado (equipa-incidente.js, KAN-526)
    verEnderecos();
    if (d.teste) verSessoesTeste();
  }).catch(falha);
}

/* O id da medida que um campo do consumo abre, se tiver gráfico.
   Recebe: nome — o nome do campo (o name do resumo).
   Devolve: o id (texto) ou '' quando o campo não tem série. */
function medidaDoCampo(nome) {
  return Object.prototype.hasOwnProperty.call(medidasDoConsumo, nome) ? String(medidasDoConsumo[nome]) : '';
}

/* Um quadrado do consumo: o nome e o número grande. As contas trazem o
   máximo e a percentagem (âmbar a partir dos 70%, vermelho dos 90%). Com
   série, o quadrado é um botão que abre o gráfico dele (verSerie), com o
   ícone do gráfico ao lado do nome.
   Recebe: f — o campo do consumo ({name, value}, como o resumo do servidor o dá).
   Devolve: string HTML com o quadrado. */
function quadroDeConsumo(f) {
  var v = limpo(f.value), nome = String(f.name || ''), medida = medidaDoCampo(nome);
  var grande = esc(numero(v)), baixo = '';
  var contas = /^(\d+)\s*\/\s*(\d+)\s*\((\d+)%\)/.exec(v);
  if (contas) {
    var pct = Number(contas[3]), tom = pct >= 90 ? 'dg' : pct >= 70 ? 'wa' : '';
    grande = esc(numero(contas[1])) + ' <small>/ ' + esc(numero(contas[2])) + '</small>';
    baixo = '<span class="sub n ' + tom + '">' + pct + '%' + (pct >= 90 ? ' · passou dos 90%' : pct >= 70 ? ' · passou dos 70%' : '') + '</span>';
  }
  var lido = esc(QUADROS[nome] || nome);
  var miolo = '<span class="st-topo"><span class="sub">' + lido + '</span>' + (medida ? ic('grafico', 'i-sm st-ic') : '') + '</span>' +
    '<b class="st-valor n">' + grande + '</b>' + baixo;
  if (!medida) return '<div class="st">' + miolo + '</div>';
  return '<button type="button" class="st st-toque" aria-haspopup="dialog"' + comAcao('verSerie', [medida, QUADROS[nome] || nome]) + '>' + miolo + '</button>';
}

/* Uma linha dos tectos: o nome, o gasto e o tecto, a percentagem e a barra
   (âmbar a partir dos 70%, vermelha dos 90%). Um tecto sem medida diz porquê.
   Com série, a linha inteira é um botão que abre o gráfico dela (verSerie),
   com o tecto marcado — também quando hoje não há número: o histórico pode ter.
   Recebe: f — o campo do consumo ({name, value}).
   Devolve: string HTML com a linha. */
function linhaDeTecto(f) {
  var v = limpo(f.value), m = /\((\d+)%\)/.exec(v), pct = m ? Number(m[1]) : null;
  var tom = pct == null ? '' : pct >= 90 ? 'dg' : pct >= 70 ? 'wa' : '';
  var medida = m ? v.slice(0, m.index).trim() : v, serie = medidaDoCampo(String(f.name || ''));
  var miolo = '<span class="lm-topo"><span class="lm-nome">' + esc(f.name) + '</span>' +
    '<span class="n' + (pct == null ? ' sub' : '') + '">' + esc(medida) + '</span>' +
    (pct != null ? '<span class="n lm-pct ' + tom + '">' + pct + '%</span>' : '') +
    (serie ? ic('grafico', 'i-sm lm-ic') : '') + '</span>' +
    (pct != null ? '<progress class="barra ' + tom + '" max="100" value="' + Math.min(pct, 100) + '" aria-label="' + esc(f.name) + '">' + pct + '%</progress>' : '');
  if (!serie) return '<div class="lm">' + miolo + '</div>';
  return '<button type="button" class="lm lm-toque" aria-haspopup="dialog"' + comAcao('verSerie', [serie, f.name]) + '>' + miolo + '</button>';
}

/* ------------------------- o gráfico de um valor ------------------------- */

// os horizontes do cartão, pela ordem dos chips, e o que cada um diz por extenso ao leitor de ecrã
var HORIZONTES_SERIE = ['1d', '7d', '14d', '1m', '3m', '1a'];
var EXTENSO_HORIZONTE = { '1d': '1 dia', '7d': '7 dias', '14d': '14 dias', '1m': '1 mês', '3m': '3 meses', '1a': '1 ano' };
// o cartão aberto: {medida, nome, horizonte, vez (a resposta que vale), dados, i (o ponto lido), aLer}
var serieAberta = null;
// o desenho do gráfico, em unidades do viewBox (a largura estica com a caixa; a altura é a do CSS)
var SR_L = 600, SR_A = 200, SR_MARGEM = 10;

/* O horizonte com que uma medida abre: o último escolhido para ela nesta
   sessão do browser (sessionStorage), ou 7d. O armazenamento pode faltar ou
   recusar (janela privada): abre no 7d e mais nada.
   Recebe: medida — o id.
   Devolve: a chave do horizonte. */
function horizonteDaMedida(medida) {
  try {
    var h = sessionStorage.getItem('eq_serie_h:' + medida);
    if (HORIZONTES_SERIE.indexOf(h) > -1) return h;
  } catch (e) { /* sem armazenamento, o de partida */ }
  return '7d';
}

/* Abre o cartão de um valor do consumo na janela do back office (o
   dialog#dialogo, como a janela de confirmação): o nome da medida, os chips
   dos seis horizontes e o gráfico, que se pede ao servidor. Ao fechar
   (o Fechar, o Esc ou o véu) a janela esvazia-se e a página solta-se.
   Recebe: medida — o id da medida; nome — o nome que se lê (texto).
   Devolve: nada — abre a janela. */
function verSerie(medida, nome) {
  var d = el('dialogo');
  if (!d) return;
  if (typeof formAberto !== 'undefined') formAberto = null;
  serieAberta = { medida: String(medida), nome: String(nome || medida), horizonte: horizonteDaMedida(medida), vez: 0, dados: null, i: -1, aLer: false };
  d.innerHTML = '<div class="janela-corpo sr-janela">' +
    '<div class="sr-cab"><h2 id="janelaTit">' + esc(serieAberta.nome) + '</h2>' +
    '<button type="button" class="btn so-icone sr-fecha" aria-label="Fechar"' + comAcao('fecharDialogo') + '>' + ic('fechar') + '</button></div>' +
    '<div class="chips sr-horizontes" id="serieHorizontes" role="group" aria-label="Horizonte do gráfico"></div>' +
    '<div class="sr-corpo" id="serieCorpo"></div></div>';
  d.returnValue = '';
  d.onclose = function () {
    if (d.open) return;
    serieAberta = null;
    d.innerHTML = '';
    travarPagina(false);
  };
  if (!d.open && d.showModal) d.showModal();
  travarPagina(true);
  carregarSerie();
}

/* Pinta os chips dos horizontes do cartão aberto: o escolhido com
   aria-pressed e o .on (a letra, a borda e o peso mudam — a cor da frente
   é o que o escurecimento forçado do Samsung Internet deixa ver).
   Devolve: nada. */
function pintarHorizontes() {
  var s = serieAberta, sitio = el('serieHorizontes');
  if (!s || !sitio) return;
  sitio.innerHTML = HORIZONTES_SERIE.map(function (h) {
    return chip(h + '<span class="so-leitor"> (' + EXTENSO_HORIZONTE[h] + ')</span>', h === s.horizonte, comAcao('mudarHorizonte', [h]));
  }).join('');
}

/* Pede a série do cartão aberto no horizonte dele e pinta-a; enquanto
   espera, a roda no lugar do gráfico (do mesmo tamanho). Uma resposta que
   chega depois de outra escolha, ou com o cartão fechado, não pinta nada.
   Devolve: nada. */
function carregarSerie() {
  var s = serieAberta;
  if (!s) return;
  var vez = ++s.vez;
  pintarHorizontes();
  var corpo = el('serieCorpo');
  if (corpo) corpo.innerHTML = '<div class="sr-estado">' + esperaHtml('A ler a série.') + '</div>';
  pedir('/api/equipa/operacao/serie?medida=' + encodeURIComponent(s.medida) + '&horizonte=' + encodeURIComponent(s.horizonte))
    .then(function (r) {
      if (serieAberta !== s || s.vez !== vez) return;
      s.dados = r;
      pintarSerie();
    }).catch(function (e) {
      if (serieAberta !== s || s.vez !== vez) return;
      var sitio = el('serieCorpo');
      if (sitio) {
        sitio.innerHTML = '<div class="sr-estado">' + vazioHtml('Não deu para ler a série.', esc(e && e.message ? e.message : 'Erro sem mensagem.'),
          '<button type="button" class="btn sm"' + comAcao('recarregarSerie') + '>Tentar outra vez</button>') + '</div>';
      }
    });
}

/* Muda o horizonte do cartão aberto, lembra-o para esta medida e pede a série nova.
   Recebe: h — a chave do horizonte (uma de HORIZONTES_SERIE; outra não faz nada).
   Devolve: nada. */
function mudarHorizonte(h) {
  var s = serieAberta;
  if (!s || HORIZONTES_SERIE.indexOf(h) < 0) return;
  s.horizonte = h;
  try { sessionStorage.setItem('eq_serie_h:' + s.medida, h); } catch (e) { /* lembra-se só enquanto o cartão está aberto */ }
  carregarSerie();
}

/* Um valor da série como se lê: os bytes em GB com a vírgula, o resto em
   número inteiro à portuguesa.
   Recebe: v — o número; unidade — 'bytes' ou null.
   Devolve: o texto. */
function valorDaSerie(v, unidade) {
  if (unidade === 'bytes') return (v / 1e9).toFixed(2).replace('.', ',') + ' GB';
  return numero(Math.round(v));
}

/* O valor de um eixo, curto: 1,2 M, 840 mil, 12. Os bytes em GB. Num eixo que
   não começa no 0, o passo diz com que casas se escreve, para dois traços não
   ficarem com o mesmo número (20 000 e 20 001 eram os dois «20 mil»): com
   mais de duas casas, os milhares e os milhões vão por extenso.
   Recebe: v — o número; unidade — 'bytes' ou null; passo (opcional) — a
   distância entre dois traços do eixo.
   Devolve: o texto. */
function eixoDaSerie(v, unidade, passo) {
  if (passo) {
    var div = unidade === 'bytes' ? 1e9 : v >= 1e6 ? 1e6 : v >= 1e4 ? 1e3 : 1, casas = 0;
    var certo = function (n) { return Math.abs(n * Math.pow(10, casas) - Math.round(n * Math.pow(10, casas))) < 1e-6; };
    while (casas < 6 && !(certo(v / div) && certo(passo / div))) casas++;
    if (unidade !== 'bytes' && div > 1 && casas > 2) return numero(Math.round(v));
    return (v / div).toFixed(casas).replace('.', ',') + (unidade === 'bytes' ? ' GB' : div === 1e6 ? ' M' : div === 1e3 ? ' mil' : '');
  }
  if (unidade === 'bytes') return (v / 1e9).toFixed(v >= 1e10 ? 0 : 1).replace('.', ',') + ' GB';
  if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1).replace('.', ',').replace(/,0$/, '') + ' M';
  if (v >= 1e4) return Math.round(v / 1e3) + ' mil';
  // o meio de um topo pequeno não é inteiro (2,5 · 1,25 · 0,5): uma casa decimal, senão o eixo dizia 1, 1, 0
  if (v !== Math.round(v)) return v.toFixed(v < 10 ? 2 : 1).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
  return numero(Math.round(v));
}

/* O topo redondo do eixo: o primeiro 1, 2, 2,5 ou 5 × 10ⁿ que chega ao valor.
   Recebe: v — o maior valor a mostrar.
   Devolve: o número. */
function topoDoEixo(v) {
  if (!(v > 0)) return 1;
  var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), passos = [1, 2, 2.5, 5, 10];
  for (var i = 0; i < passos.length; i++) if (passos[i] * p >= v) return passos[i] * p;
  return 10 * p;
}

/* A escala do gráfico, pelos valores da série (KAN-563: com o tecto das 20 000
   contas sempre no desenho, passar de 12 a 15 contas era uma linha direita no
   fundo). O tecto só entra quando o maior valor está perto dele, a partir dos
   70 % com que o quadrado e a barra passam a âmbar (quadroDeConsumo,
   linhaDeTecto). O eixo começa no 0, a não ser que a série varie menos de um
   quarto do maior valor: aí aproxima-se dela, com o começo e o passo redondos
   (e inteiros, no que se conta à unidade). Uma série que não mexe fica do 0.
   Recebe: menor, maior — os extremos da série; tecto — o limite, ou null;
   unidade — 'bytes' ou null.
   Devolve: {base, topo, perto} — os extremos do eixo, e true quando o tecto
   se desenha. */
function escalaDaSerie(menor, maior, tecto, unidade) {
  var perto = !!tecto && maior >= tecto * 0.7;
  if (perto || !(maior > menor) || maior - menor >= maior / 4) return { base: 0, topo: topoDoEixo(perto ? Math.max(maior, tecto) : maior), perto: perto };
  var minimo = unidade === 'bytes' ? 1e7 : 1, passos = [1, 2, 2.5, 5, 10];
  for (var p = Math.pow(10, Math.floor(Math.log((maior - menor) / 2) / Math.LN10)); ; p *= 10) {
    for (var i = 0; i < passos.length; i++) {
      var passo = passos[i] * p, base = Math.floor(menor / passo + 1e-9) * passo;
      if (passo < minimo || (minimo === 1 && passo !== Math.round(passo))) continue;
      if (base + 2 * passo >= maior) return { base: base, topo: base + 2 * passo, perto: false };
    }
  }
}

/* O que um ponto diz na leitura: quando (pela largura do intervalo) e o valor.
   Recebe: p — o ponto ({t, v, vivo}); r — a série.
   Devolve: o texto. */
function leituraDoPonto(p, r) {
  var quando, d = new Date(p.t);
  if (p.vivo) quando = 'Agora';
  else if (r.passo >= 7 * 86400000) quando = 'Semana de ' + dois(d.getDate()) + '/' + dois(d.getMonth() + 1);
  else if (r.passo >= 86400000) quando = dia(p.t);
  else if (r.passo > 3600000) quando = dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + ' ' + hora(p.t) + '–' + hora(p.t + r.passo);
  else quando = dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + ' ' + hora(p.t);
  return quando + ' · ' + valorDaSerie(p.v, r.unidade);
}

/* O começo do eixo do tempo, curto. Nos horizontes de hora a hora (o 1d e o
   7d), a hora com o dia, para não se ler como hoje: «ontem 12:00» quando o
   começo é a véspera do fim (o 1d), «18/11 12:00» mais para trás (o 7d), só a
   hora no mesmo dia. Até 3 meses, o dia e o mês; no 1a, o dia com o ano.
   Recebe: r — a série ({inicio, fim, passo}).
   Devolve: o texto. */
function comecoDoEixo(r) {
  var a = new Date(r.inicio), f = new Date(r.fim), span = r.fim - r.inicio;
  var diaMes = dois(a.getDate()) + '/' + dois(a.getMonth() + 1);
  if (r.passo < 86400000 && span <= 8 * 86400000) {
    var vespera = new Date(f.getFullYear(), f.getMonth(), f.getDate() - 1);
    var igual = function (b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
    if (igual(f)) return hora(r.inicio);
    return (igual(vespera) ? 'ontem' : diaMes) + ' ' + hora(r.inicio);
  }
  return span > 180 * 86400000 ? dia(r.inicio) : diaMes;
}

/* As meias-noites de um horizonte de hora a hora (o 1d e o 7d), na hora de
   quem vê (a do browser), para as linhas tracejadas da passagem do dia, como
   a passagem do ano nos gráficos da app (graficos.js:divisoesSvg). Nos outros
   horizontes cada ponto já é um dia ou mais, e não há nenhuma.
   Recebe: r — a série ({inicio, fim, passo}).
   Devolve: [{t, rotulo}] — cada meia-noite depois do início e antes do fim, e
   o dia novo que se escreve ao lado: o dia e o mês no 1d (25/11), só o dia no
   7d (25), que são sete e a 384 px não cabem com o mês. */
function meiasNoites(r) {
  var span = r.fim - r.inicio, out = [];
  if (!(r.passo <= 3600000) || !(span > 0) || span > 8 * 86400000) return out;
  var soDia = span > 2 * 86400000, d = new Date(r.inicio);
  d.setHours(24, 0, 0, 0);
  for (var n = 0; d.getTime() < r.fim && n < 10; n++) {
    out.push({ t: d.getTime(), rotulo: soDia ? String(d.getDate()) : dois(d.getDate()) + '/' + dois(d.getMonth() + 1) });
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/* Põe cada rótulo das meias-noites no sítio da linha dele (a posição vem no
   data-x, em % da largura do desenho, e entra pelo CSSOM: a CSP não deixa
   o atributo de estilo no HTML), ao lado direito da linha; o que passava da borda direita
   vai para o lado esquerdo, e o que ainda assim tocava no anterior esconde-se
   (a linha fica). Sem DOM de verdade (os testes), nada.
   Devolve: nada. */
function arrumarDias() {
  var caixa = el('serieCaixa');
  if (!caixa || typeof caixa.querySelectorAll !== 'function') return;
  var rotulos = Array.prototype.slice.call(caixa.querySelectorAll('.sr-dia'));
  rotulos.forEach(function (s) { s.style.left = s.getAttribute('data-x') + '%'; });
  var borda = caixa.getBoundingClientRect().right, fimAnterior = -Infinity;
  rotulos.forEach(function (s) {
    var b = s.getBoundingClientRect();
    if (b.right > borda) { s.classList.add('esq'); b = s.getBoundingClientRect(); }
    if (b.left < fimAnterior + 4) { s.classList.add('off'); return; }
    fimAnterior = b.right;
  });
}

/* Pinta o gráfico da série do cartão aberto: a cabeça com o que cada ponto
   é (o pico ou o fim de cada intervalo; o tecto, quando há) e o lugar da
   leitura, que existe sempre (o molde com todas as leituras empilhadas dá-lhe
   a largura e a altura; design.md «Um gráfico lê-se com o dedo»); o desenho
   em SVG, na escala da série (equipa-guiao.js:escalaDaSerie), com o tecto
   tracejado quando ela está perto dele, a guia e o ponto lido (com o eixo a
   começar acima do 0, só a linha: a mancha por baixo dela media a partir do
   0); no 1d e no 7d, cada meia-noite tracejada por baixo da série, com o
   dia novo numa faixa por cima do desenho (equipa-guiao.js:meiasNoites); o
   eixo do tempo, do começo (equipa-guiao.js:comecoDoEixo) a «Agora»; e o
   «Sem dados antes de» quando a série começa
   depois do horizonte. Sem pontos nenhuns, o estado vazio. A leitura nasce
   no último ponto (o valor de agora).
   Devolve: nada. */
function pintarSerie() {
  var s = serieAberta, corpo = el('serieCorpo');
  if (!s || !corpo || !s.dados) return;
  var r = s.dados, pts = (r.pontos || []).filter(function (p) { return isFinite(p.v) && isFinite(p.t); });
  if (!pts.length) {
    corpo.innerHTML = '<div class="sr-estado">' + vazioHtml('Ainda sem dados.', 'A vigia de hora a hora guarda uma amostra por hora; o gráfico enche-se a partir daí.') + '</div>';
    return;
  }
  var maior = 0, menor = Infinity;
  pts.forEach(function (p) { if (p.v > maior) maior = p.v; if (p.v < menor) menor = p.v; });
  var escala = escalaDaSerie(menor, maior, r.tecto > 0 ? Number(r.tecto) : null, r.unidade);
  var tecto = escala.perto ? Number(r.tecto) : null, base = escala.base, topo = escala.topo, passo = base > 0 || r.unidade === 'bytes' ? (topo - base) / 2 : 0;
  var span = Math.max(1, r.fim - r.inicio);
  var x = function (t) { return Math.max(0, Math.min(SR_L, (t - r.inicio) / span * SR_L)); };
  var y = function (v) { return SR_A - SR_MARGEM - ((v - base) / (topo - base)) * (SR_A - 2 * SR_MARGEM); };
  s.xy = pts.map(function (p) { return { x: x(p.t), y: y(p.v), p: p }; });
  var traco = s.xy.map(function (q, i) { return (i ? 'L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }).join(' ');
  var area = traco + ' L' + s.xy[s.xy.length - 1].x.toFixed(1) + ' ' + (SR_A - SR_MARGEM) + ' L' + s.xy[0].x.toFixed(1) + ' ' + (SR_A - SR_MARGEM) + ' Z';
  var grade = [0, 0.5, 1].map(function (f) {
    var gy = y(base + (topo - base) * f).toFixed(1);
    return '<line class="sr-grade" x1="0" x2="' + SR_L + '" y1="' + gy + '" y2="' + gy + '"/>';
  }).join('');
  var linhaTecto = tecto ? '<line class="sr-tecto" x1="0" x2="' + SR_L + '" y1="' + y(tecto).toFixed(1) + '" y2="' + y(tecto).toFixed(1) + '"/>' : '';
  var so = s.xy.length === 1 ? '<line class="sr-so" x1="' + s.xy[0].x.toFixed(1) + '" x2="' + s.xy[0].x.toFixed(1) + '" y1="' + s.xy[0].y.toFixed(1) + '" y2="' + s.xy[0].y.toFixed(1) + '"/>' : '';
  // a passagem de cada dia (1d e 7d): a linha tracejada por baixo da série, e o dia novo na faixa de cima
  var dias = meiasNoites(r);
  var divisoes = dias.map(function (m) {
    var dx = x(m.t).toFixed(1);
    return '<line class="sr-divisao" x1="' + dx + '" x2="' + dx + '" y1="0" y2="' + SR_A + '"/>';
  }).join('');
  var rotulosDias = dias.length ? '<div class="sr-dias" aria-hidden="true">' + dias.map(function (m) {
    return '<span class="sr-dia" data-x="' + (x(m.t) / SR_L * 100).toFixed(2) + '">' + esc(m.rotulo) + '</span>';
  }).join('') + '</div>' : '';
  var svg = '<svg class="sr-svg" viewBox="0 0 ' + SR_L + ' ' + SR_A + '" preserveAspectRatio="none" aria-hidden="true">' + grade + divisoes + linhaTecto +
    (base > 0 ? '' : '<path class="sr-area" d="' + area + '"/>') + '<path class="sr-linha" data-pontos="' + s.xy.length + '" d="' + traco + '"/>' + so +
    '<line id="serieGuia" class="sr-guia off" x1="0" x2="0" y1="0" y2="' + SR_A + '"/>' +
    '<line id="seriePonto" class="sr-ponto off" x1="0" x2="0" y1="0" y2="0"/></svg>';
  var juntar = { 3600000: 'hora', 21600000: '6 horas', 86400000: 'dia', 604800000: 'semana' }[r.passo] || 'intervalo';
  var legenda = '<p class="sub sr-legenda">' + (r.agrega === 'pico' ? 'O pico de cada ' : 'O valor no fim de cada ') + juntar +
    (tecto ? '<span class="sr-leg-tecto"><span class="sr-amostra" aria-hidden="true"></span>Tecto ' + esc(valorDaSerie(tecto, r.unidade)) + '</span>' : '') + '</p>';
  var molde = '<span class="sr-molde" aria-hidden="true">' + pts.map(function (p) { return '<span>' + esc(leituraDoPonto(p, r)) + '</span>'; }).join('') + '</span>';
  var desde = r.desde == null ? r.fim : r.desde;
  var semAntes = desde > r.inicio + Math.max(r.passo, 3600000)
    ? '<p class="sub sr-nota">Sem dados antes de ' + esc(dia(desde)) + '.</p>' : '';
  var nomeH = EXTENSO_HORIZONTE[r.horizonte] || r.horizonte;
  corpo.innerHTML = '<div class="sr-grafico">' +
    '<div class="sr-cabeca">' + legenda + '<div class="sr-ler">' + molde + '<span class="sr-leitura n" id="serieLeitura" aria-live="polite"></span></div></div>' +
    '<div class="sr-desenho' + (dias.length ? ' sr-com-dias' : '') + '"><div class="sr-y n" aria-hidden="true"><span>' + esc(eixoDaSerie(topo, r.unidade, passo)) + '</span><span>' +
      esc(eixoDaSerie(base + (topo - base) / 2, r.unidade, passo)) + '</span><span>' + (base > 0 ? esc(eixoDaSerie(base, r.unidade, passo)) : '0') + '</span></div>' +
    '<div class="sr-caixa" id="serieCaixa" tabindex="0" role="img" aria-label="' + esc(s.nome + ' · ' + nomeH + '. Percorre com o dedo ou com as setas para ler cada ponto.') + '">' + rotulosDias + svg + '</div>' +
    '<span></span><div class="sr-x sub n" aria-hidden="true"><span>' + esc(comecoDoEixo(r)) + '</span><span>Agora</span></div></div>' +
    semAntes + '</div>';
  arrumarDias();
  ligarLeitura();
  lerSerie(s.xy.length - 1);
}

/* Acende a leitura num ponto: a guia vertical e o ponto no desenho, e o
   texto no canto. Sem os elementos (o cartão fechou entretanto), nada.
   Recebe: i — o índice do ponto (fora dos limites, encosta-se).
   Devolve: nada. */
function lerSerie(i) {
  var s = serieAberta;
  if (!s || !s.xy || !s.xy.length) return;
  i = Math.max(0, Math.min(s.xy.length - 1, i));
  s.i = i;
  var q = s.xy[i], guia = el('serieGuia'), ponto = el('seriePonto'), leitura = el('serieLeitura');
  var pos = function (e, a) { if (e && e.setAttribute) for (var k in a) e.setAttribute(k, a[k]); };
  pos(guia, { x1: q.x.toFixed(1), x2: q.x.toFixed(1), 'class': 'sr-guia' });
  pos(ponto, { x1: q.x.toFixed(1), x2: q.x.toFixed(1), y1: q.y.toFixed(1), y2: q.y.toFixed(1), 'class': 'sr-ponto' });
  if (leitura) leitura.textContent = leituraDoPonto(q.p, s.dados);
}

/* O índice do ponto mais perto de uma fração da largura do desenho.
   Recebe: f — de 0 (início) a 1 (agora).
   Devolve: o índice. */
function pontoMaisPerto(f) {
  var s = serieAberta, alvo = f * SR_L, melhor = 0, dist = Infinity;
  if (!s || !s.xy) return 0;
  s.xy.forEach(function (q, i) { var dd = Math.abs(q.x - alvo); if (dd < dist) { dist = dd; melhor = i; } });
  return melhor;
}

/* Liga a leitura ao gesto na caixa do desenho: o dedo (ou o rato, a
   carregar) percorre-a na horizontal e a leitura segue o ponto mais perto;
   a caixa tem touch-action:pan-y, por isso um gesto vertical continua a
   rolar e cancela a leitura. Ao largar, a leitura volta ao último ponto (o
   valor de agora). No teclado, as setas andam de ponto em ponto. Os
   ouvintes vivem na caixa e morrem com ela.
   Devolve: nada. */
function ligarLeitura() {
  var caixa = el('serieCaixa');
  if (!caixa || typeof caixa.addEventListener !== 'function') return;
  var aqui = function (ev) {
    var b = caixa.getBoundingClientRect();
    if (b.width > 0) lerSerie(pontoMaisPerto((ev.clientX - b.left) / b.width));
  };
  var largar = function () {
    var s = serieAberta;
    if (!s) return;
    s.aLer = false;
    lerSerie(s.xy ? s.xy.length - 1 : 0);
  };
  caixa.addEventListener('pointerdown', function (ev) {
    if (!serieAberta) return;
    serieAberta.aLer = true;
    try { caixa.setPointerCapture(ev.pointerId); } catch (e) { /* sem captura, segue enquanto estiver por cima */ }
    aqui(ev);
  });
  caixa.addEventListener('pointermove', function (ev) {
    if (serieAberta && (serieAberta.aLer || ev.pointerType === 'mouse')) aqui(ev);
  });
  caixa.addEventListener('pointerup', largar);
  caixa.addEventListener('pointercancel', largar);
  caixa.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') largar(); });
  caixa.addEventListener('keydown', function (ev) {
    var s = serieAberta;
    if (!s || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) return;
    if (ev.preventDefault) ev.preventDefault();
    lerSerie(s.i + (ev.key === 'ArrowLeft' ? -1 : 1));
  });
}

/* Uma consulta pesada, como o resumo a escreve ("linhas · vezes× · SQL"):
   o SQL à esquerda, as linhas e as vezes à direita.
   Recebe: linha — uma linha do texto das consultas.
   Devolve: string HTML com a linha ('' para uma linha vazia). */
function linhaDeConsulta(linha) {
  var partes = limpo(linha).split(' · ');
  if (!partes[0] || partes[0] === '—') return '';
  if (partes.length < 3) return '<div class="ps"><code>' + esc(partes.join(' · ')) + '</code></div>';
  return '<div class="ps"><code>' + esc(partes.slice(2).join(' · ')) + '</code><span class="n">' + esc(partes[0]) + ' linhas · ' + esc(partes[1]) + '</span></div>';
}

/* O cartão das cópias de segurança: o estado do R2, a regra do que se
   guarda, o Fazer cópia agora, a tabela das cópias (Verificar só até 2 MB,
   que é o que cabe no worker; Descarregar só ao master, e o servidor
   recusa-o aos outros), o sítio da verificação e as últimas execuções.
   Recebe: d — a resposta do painel ({copias, estadoCopias, historico, master}).
   Devolve: string HTML com o cartão. */
function cartaoCopias(d) {
  var ec = d.estadoCopias || {};
  var copias = d.copias || [];
  var tabela = copias.length
    ? '<div class="tb-rola"><table class="tb empilha"><thead><tr><th>Dia</th><th>Guardada</th><th class="r">Tamanho</th>' +
      '<th><span class="so-leitor">Ações</span></th></tr></thead><tbody>' +
      copias.map(function (c) {
        var diaC = (String(c.key).match(/(\d{4}-\d{2}-\d{2})/) || [])[1] || c.key;
        var grande = c.size > 2097152;
        return '<tr><td class="n nw" data-rot="Dia">' + esc(diaIso(diaC)) + '</td>' +
          '<td class="n nw sub" data-rot="Guardada">' + (c.uploaded ? data(Date.parse(c.uploaded)) : '—') + '</td>' +
          '<td class="r n nw" data-rot="Tamanho">' + kb(c.size) + '</td>' +
          '<td class="r nw acoes"><div class="acoes-td"><button type="button" class="btn sm"' +
          (grande ? ' disabled title="Só se verificam aqui cópias até 2 MB"' : comAcao('resumoCopia', [diaC])) + '>Verificar</button>' +
          // descarregar é sair com a base inteira: só o master (o servidor recusa-o aos outros)
          (d.master ? '<a class="btn sm" href="/api/equipa/operacao/copias/' + esc(encodeURIComponent(diaC)) + '/descarregar">Descarregar</a>' : '') +
          '</div></td></tr>';
      }).join('') + '</tbody></table></div>'
    : '<div class="card-pe">' + vazioHtml('Nenhuma cópia no R2.', 'A cópia diária aparece aqui depois de correr; podes fazer uma agora.') + '</div>';

  var historico = (d.historico || []).length
    ? '<h3 class="card-sub-tit">Últimas execuções</h3><div class="tb-rola"><table class="tb empilha"><thead><tr><th>Data</th><th>Tipo</th>' +
      '<th class="r">Linhas</th><th class="r">Tamanho</th><th class="r">Duração</th><th>Estado</th></tr></thead><tbody>' +
      d.historico.slice(0, 10).map(function (h) {
        var det = {}, cru = '';
        try { det = JSON.parse(h.detalhe || '{}') || {}; } catch (e) { cru = String(h.detalhe || ''); }
        var erro = det.erro || cru;
        return '<tr><td class="n nw" data-rot="Data">' + data(h.at) + '</td>' +
          '<td data-rot="Tipo">' + (det.manual ? 'Manual' : 'Automática') + (det.modo === 'memoria' ? ' ' + badge('wa', 'em memória') : '') + '</td>' +
          '<td class="r n" data-rot="Linhas">' + (h.ok && det.linhas != null ? esc(numero(det.linhas)) : '—') + '</td>' +
          '<td class="r n" data-rot="Tamanho">' + (h.ok && det.bytes ? kb(det.bytes) : '—') + '</td>' +
          '<td class="r n" data-rot="Duração">' + (det.ms != null ? duracao(det.ms) : '—') + '</td>' +
          '<td data-rot="Estado">' + (h.ok ? badge('ok', 'Feita') : badge('dg', 'Falhou')) + '</td></tr>' +
          (!h.ok && erro ? '<tr class="tb-erro"><td colspan="6" class="det">' + esc(erro) + '</td></tr>' : '');
      }).join('') + '</tbody></table></div>'
    : '';

  return '<section class="card" aria-labelledby="titCopias"><div class="card-cab"><div class="card-cab-txt">' +
    '<h2 id="titCopias" class="card-tit">Cópias de segurança</h2>' +
    (ec.texto ? '<p class="sub n' + (ec.erro || ec.vazio ? ' erro-txt' : '') + '">' + esc(limpo(ec.texto)) + '</p>' : '') +
    '<p class="sub">Ficam 14 diárias e a do dia 1 de cada mês durante 12 meses. Só se verificam aqui cópias até 2 MB; as maiores, em casa, com o <code>scripts/restaurar.js --resumo</code>.</p></div>' +
    '<button type="button" class="btn primary"' + comAcao('copiarAgora') + '>Fazer cópia agora</button></div>' +
    tabela + '<div id="resumoCopia"></div>' + historico +
    (d.master && copias.length ? '<p class="sub card-nota">Descarregar fica no rasto, com o tamanho.</p>' : '') + '</section>';
}

/* O cartão dos endereços @rendorium.com: a lista e o formulário chegam por
   verEnderecos, que fala com o Cloudflare.
   Devolve: string HTML com o cartão, à espera. */
function cartaoEnderecos() {
  return '<section class="card" aria-labelledby="titEnderecos"><div class="card-cab"><div class="card-cab-txt">' +
    '<h2 id="titEnderecos" class="card-tit">Endereços @rendorium.com</h2>' +
    '<p class="sub">São reencaminhamentos, não caixas: não têm palavra-passe. Enviar a partir de qualquer @rendorium.com já funciona pelo Resend.</p></div></div>' +
    '<div id="emailCard">' + esperaHtml('A pedir os endereços ao Cloudflare.') + '</div><div id="endForm"></div></section>';
}

/* Preenche o cartão dos endereços de email: cada um com o destino para onde
   reencaminha, mais os destinos ainda por verificar, e o formulário de
   criar (só o master). Sem CF_EMAIL_TOKEN no servidor, escreve a receita
   para o criar em vez de fingir que funciona.
   Recebe: soLista (opcional) — true para repintar só a lista, deixando o
   formulário com o que lá estiver escrito.
   Devolve: nada — preenche o cartão emailCard. */
function verEnderecos(soLista) {
  pedir('/api/equipa/email').then(function (d) {
    if (d.semChave) {
      el('emailCard').innerHTML = '<div class="card-pe"><p class="sub">Falta o token: cria no Cloudflare um API token com ' +
        '<b>Zone → Email Routing Rules → Edit</b>, <b>Zone → Zone → Read</b> (zona rendorium.com) e ' +
        '<b>Account → Email Routing Addresses → Edit</b>, guarda-o como segredo <code>CF_EMAIL_TOKEN</code> ' +
        'no GitHub e faz um deploy.</p></div>';
      el('endForm').innerHTML = '';
      return;
    }
    var linhas = (d.enderecos || []).map(function (e) {
      return '<tr><td class="forte quebra" data-rot="Endereço">' + esc(e.email) + '</td><td class="quebra" data-rot="Vai para">' + esc(e.destino || '—') + '</td>' +
        '<td data-rot="Estado">' + (e.ativo ? badge('ok', 'Ligado') : badge('dg', 'Desligado')) + '</td></tr>';
    }).join('');
    var pendentes = (d.destinos || []).filter(function (x) { return !x.verificado; });
    el('emailCard').innerHTML = (linhas
      ? '<div class="tb-rola"><table class="tb empilha"><thead><tr><th>Endereço</th><th>Vai para</th><th>Estado</th></tr></thead><tbody>' + linhas + '</tbody></table></div>'
      : '<div class="card-pe">' + vazioHtml('Nenhum endereço.', d.master ? 'Cria o primeiro aqui em baixo.' : '') + '</div>') +
      (pendentes.length ? '<p class="sub card-nota">Destinos à espera de verificação: ' +
        pendentes.map(function (x) { return esc(x.email); }).join(', ') + '</p>' : '');
    if (!soLista) el('endForm').innerHTML = d.master ? formEndereco() : '';
  }).catch(function (e) { el('emailCard').innerHTML = '<div class="card-pe"><p class="erro-txt">' + esc(e.message) + '</p></div>'; });
}

// o formulário de um endereço novo: o nome antes do @, o destino (vazio usa o verificado) e o motivo
// Devolve: string HTML com o formulário.
function formEndereco() {
  return '<div class="end-form"><p class="lbl">Endereço novo</p><div class="end-campos">' +
    '<div class="campo-bloco"><label class="rot" for="endNome">Nome <span class="req">*</span></label>' +
    '<span class="campo campo-sufixo"><input id="endNome" placeholder="Ex: faturas" autocomplete="off" maxlength="64" aria-describedby="endNomeErro"' +
    ligarA('enter', 'criarEndereco') + '><span class="sub">@rendorium.com</span></span><p class="erro-txt" id="endNomeErro"></p></div>' +
    '<div class="campo-bloco"><label class="rot" for="endDestino">Vai para</label>' +
    '<input id="endDestino" class="campo" type="email" placeholder="Opcional" autocomplete="off"' + ligarA('enter', 'criarEndereco') + '>' +
    '<p class="sub">Vazio, usa o destino já verificado.</p></div>' +
    '<div class="campo-bloco end-motivo"><label class="rot" for="endMotivo">Motivo <span class="req">*</span></label>' +
    '<input id="endMotivo" class="campo" placeholder="Ex: faturas dos fornecedores" maxlength="300" autocomplete="off" aria-describedby="endMotivoErro"' +
    ligarA('enter', 'criarEndereco') + '><p class="erro-txt" id="endMotivoErro"></p></div>' +
    '<button type="button" class="btn"' + comAcao('criarEndereco') + '>Criar endereço</button></div></div>';
}

// cria o endereço com o que está no formulário (o nome e o motivo, com 5+
// caracteres, são obrigatórios); mesmo em erro recarrega a lista — o servidor
// pode ter posto um destino novo à espera de verificação
// Devolve: nada — cria no servidor e recarrega a lista dos endereços.
function criarEndereco() {
  var nome = valorDe('endNome'), destino = valorDe('endDestino'), motivo = valorDe('endMotivo');
  marcarErro('endNome', nome ? '' : 'Escreve o nome do endereço, a parte antes do @.');
  marcarErro('endMotivo', motivo.length >= 5 ? '' : 'Escreve o motivo, com 5 caracteres ou mais: fica no rasto.');
  if (!nome || motivo.length < 5) return;
  enviar('/api/equipa/email', { endereco: nome, destino: destino, motivo: motivo })
    .then(function (d) { avisar('Criado: ' + d.email + ' → ' + d.destino + '.'); verEnderecos(); })
    .catch(function (e) { avisar(e.message, 'erro'); verEnderecos(true); });
}

/* Pede uma ligação de sessão de teste — a mesma que o /test do Discord dá.
   comDados semeia dados de exemplo, manter cria uma conta extra em vez de
   retomar a mais recente, limpar apaga as contas de teste de quem pede
   (depois de o confirmar na janela). A ligação vale 10 minutos e aparece no cartão.
   Recebe: comDados — booleano, semeia dados de exemplo; manter — booleano,
   cria uma conta extra; limpar — booleano, apaga as contas de teste.
   Devolve: nada — escreve a ligação no cartão ligTeste. */
function sessaoTeste(comDados, manter, limpar) {
  if (!limpar) { pedirSessaoTeste(comDados, manter, false); return; }
  formulario('Limpar as tuas contas de teste?', [], function () { return pedirSessaoTeste(false, false, true); },
    { texto: 'Apaga as <b>tuas</b> contas de teste e o que têm dentro. As dos outros ficam.', botao: 'Limpar', perigo: true });
}
// emite a ligação de teste no servidor e escreve-a no cartão; um erro vai para o aviso
// Recebe: comDados, manter, limpar — os três booleanos do sessaoTeste.
// Devolve: a promessa do pedido (resolve sempre: o erro já foi dito).
function pedirSessaoTeste(comDados, manter, limpar) {
  el('ligTeste').innerHTML = esperaHtml('A emitir a ligação.');
  return enviar('/api/equipa/operacao/teste', { dados: comDados, manter: manter, limpar: limpar }).then(function (d) {
    el('ligTeste').innerHTML = '<p class="sub">Vale 10 minutos: <a href="' + esc(d.ligacao) + '" target="_blank" rel="noopener">abrir a sessão de teste</a></p>';
  }).catch(function (e) { el('ligTeste').innerHTML = ''; avisar(e.message, 'erro'); });
}

// a última lista das sessões de teste (para as perguntas dizerem de quem)
var sessoesTesteUltimas = null;

/* Quem pediu as contas de teste, como se diz: o nome no Discord, o id quando
   a ligação não trouxe o nome, ou «Sem dono» nas contas de ligações antigas.
   Recebe: dono — {id, nome} da lista das sessões.
   Devolve: o texto (simples, por escapar). */
function nomeDoDono(dono) {
  if (!dono || !dono.id) return 'Sem dono';
  return dono.nome ? dono.nome + ' (Discord)' : 'Discord ' + dono.id;
}

/* Uma conta de teste na lista das sessões: uma secção que abre e fecha
   (fechada à partida), com a conta, quantas sessões tem e quando abriu a
   mais recente; aberta, «Terminar as sessões» e «Apagar a conta», e uma
   linha por sessão (quando abriu, quando expira, o browser, Terminar). Os
   botões vivem dentro, e não no summary: um botão dentro dele também abria
   e fechava a secção.
   Recebe: c — a conta ({id, email, sessoes}); aberta — se estava aberta
   antes de a lista se voltar a pintar.
   Devolve: o HTML (texto). */
function contaDeTesteHtml(c, aberta) {
  var n = c.sessoes.length;
  var conta = esc(String(c.email || '').replace('@teste.rendorium.com', ''));
  var resumo = n ? (n === 1 ? '1 sessão' : n + ' sessões') + (c.sessoes[0].criada ? ' · a mais recente ' + idade(c.sessoes[0].criada) : '') : 'Sem sessão aberta';
  var botoes = '<div class="chips st-acoes">' +
    (n ? '<button type="button" class="btn sm"' + comAcao('sessoesTeste', ['terminar', 'conta', c.id]) + '>' + (n === 1 ? 'Terminar a sessão' : 'Terminar as sessões') + '</button>' : '') +
    '<button type="button" class="btn sm texto-perigo"' + comAcao('sessoesTeste', ['apagar', 'conta', c.id]) + '>Apagar a conta</button></div>';
  var linhas = c.sessoes.map(function (s) {
    return '<tr><td class="n" data-rot="Abriu">' + (s.criada ? idade(s.criada) : '—') + '</td>' +
      '<td class="n" data-rot="Expira">' + (s.expira ? dia(s.expira) : '—') + '</td>' +
      '<td class="quebra" data-rot="Browser">' + esc(s.agente || '—') + '</td>' +
      '<td class="acoes" data-rot="Ações"><button type="button" class="btn sm"' + comAcao('sessoesTeste', ['terminar', 'sessao', s.id]) + '>Terminar</button></td></tr>';
  }).join('');
  return '<details class="st-conta" data-conta="' + esc(c.id) + '"' + (aberta ? ' open' : '') + '>' +
    '<summary><span class="st-seta" aria-hidden="true">' + ic('baixo', 'i-sm') + '</span>' +
      '<span class="forte quebra">' + conta + '</span><span class="sub n">' + resumo + '</span></summary>' +
    '<div class="st-corpo">' + botoes +
      (n ? '<div class="tb-rola"><table class="tb empilha"><thead><tr><th>Abriu</th><th>Expira</th><th>Browser</th><th><span class="so-leitor">Ações</span></th></tr></thead><tbody>' +
        linhas + '</tbody></table></div>' : '') +
    '</div></details>';
}

/* Lê as sessões de teste abertas e pinta-as no cartão da Operação: o total,
   os botões para todas, e um bloco por quem as pediu no Discord, com uma
   secção por conta (contaDeTesteHtml) — as que estavam abertas continuam
   abertas quando a lista se volta a pintar (depois de terminar ou apagar).
   Devolve: nada — escreve o cartão sessoesTeste (ou o erro nele). */
function verSessoesTeste() {
  pedir('/api/equipa/operacao/sessoes-teste').then(function (d) {
    sessoesTesteUltimas = d;
    var caixa = el('sessoesTeste');
    if (!caixa) return;
    var abertas = {};
    [].slice.call(caixa.querySelectorAll('details.st-conta[open]')).forEach(function (x) { abertas[x.getAttribute('data-conta')] = 1; });
    if (!d.contas) { caixa.innerHTML = '<div class="card-pe">' + vazioHtml('Não há contas de teste.', 'Uma ligação do /test cria a primeira.') + '</div>'; return; }
    var resumo = (d.sessoes === 1 ? '1 sessão aberta' : d.sessoes + ' sessões abertas') + ' em ' +
      (d.contas === 1 ? '1 conta de teste' : d.contas + ' contas de teste');
    var topo = '<div class="card-pe"><p class="sub n">' + resumo + '</p><div class="chips op-teste-botoes">' +
      '<button type="button" class="btn sm"' + comAcao('sessoesTeste', ['terminar', 'todas', '']) + '>Terminar todas</button>' +
      '<button type="button" class="btn sm texto-perigo"' + comAcao('sessoesTeste', ['apagar', 'todas', '']) + '>Apagar todas as contas</button></div></div>';
    var blocos = (d.donos || []).map(function (dono) {
      var n = dono.contas.reduce(function (s, c) { return s + c.sessoes.length; }, 0);
      var cabeca = '<div class="card-pe"><p class="forte">' + esc(nomeDoDono(dono)) + ' <span class="sub n">· ' +
        (n === 1 ? '1 sessão' : n + ' sessões') + ' em ' + (dono.contas.length === 1 ? '1 conta' : dono.contas.length + ' contas') + '</span></p>' +
        (dono.id ? '<div class="chips op-teste-botoes"><button type="button" class="btn sm"' + comAcao('sessoesTeste', ['terminar', 'dono', dono.id]) + '>Terminar as sessões</button>' +
          '<button type="button" class="btn sm texto-perigo"' + comAcao('sessoesTeste', ['apagar', 'dono', dono.id]) + '>Apagar as contas</button></div>' : '') + '</div>';
      return cabeca + '<div class="st-contas">' + dono.contas.map(function (c) { return contaDeTesteHtml(c, abertas[c.id]); }).join('') + '</div>';
    }).join('');
    caixa.innerHTML = topo + blocos;
  }).catch(function (e) {
    var caixa = el('sessoesTeste');
    if (caixa) caixa.innerHTML = '<div class="card-pe"><p class="sub">Não deu para ler as sessões: ' + esc(e.message) + '</p></div>';
  });
}

/* Termina sessões de teste ou apaga contas de teste. Terminar uma sessão faz
   logo; o resto (as de uma pessoa, todas, e qualquer apagar) pergunta antes,
   na janela, a dizer o que fica e o que se perde.
   Recebe: acao — 'terminar' ou 'apagar'; alvo — 'sessao', 'conta', 'dono'
   ou 'todas'; id — o da sessão, da conta ou do dono (vazio em 'todas').
   Devolve: nada — faz o pedido, avisa e volta a ler a lista. */
function sessoesTeste(acao, alvo, id) {
  var fazer = function () {
    return enviar('/api/equipa/operacao/sessoes-teste', { acao: acao, alvo: alvo, id: id }).then(function (r) {
      var n = r.n || 0;
      avisar(acao === 'apagar' ? (n === 1 ? 'Conta de teste apagada.' : n + ' contas de teste apagadas.')
        : alvo === 'sessao' ? 'Sessão terminada.' : 'Sessões terminadas em ' + (n === 1 ? '1 conta.' : n + ' contas.'), 'feito');
      verSessoesTeste();
    }).catch(function (e) { avisar(e.message, 'erro'); verSessoesTeste(); });
  };
  if (acao === 'terminar' && alvo === 'sessao') { fazer(); return; }
  var dono = null;
  ((sessoesTesteUltimas && sessoesTesteUltimas.donos) || []).forEach(function (x) { if (alvo === 'dono' && x.id === id) dono = x; });
  var quem = alvo === 'dono' ? '<b>' + esc(nomeDoDono(dono || { id: id })) + '</b>' : '';
  var titulo, texto, botao;
  if (acao === 'terminar') {
    titulo = alvo === 'todas' ? 'Terminar todas as sessões de teste?' : alvo === 'conta' ? 'Terminar as sessões desta conta?' : 'Terminar as sessões desta pessoa?';
    texto = (alvo === 'todas' ? 'Toda a gente sai das contas de teste.' : alvo === 'conta' ? 'Todos os browsers com esta conta de teste saem dela.'
      : 'Todas as sessões das contas de teste de ' + quem + ' terminam.') +
      ' As contas e os dados ficam, e o próximo /test retoma-as.';
    botao = 'Terminar';
  } else {
    titulo = alvo === 'todas' ? 'Apagar todas as contas de teste?' : alvo === 'dono' ? 'Apagar as contas de teste desta pessoa?' : 'Apagar esta conta de teste?';
    texto = (alvo === 'todas' ? 'Apaga <b>todas</b> as contas de teste do dev' : alvo === 'dono' ? 'Apaga as contas de teste de ' + quem : 'Apaga a conta de teste') +
      ' e o que têm dentro, e as sessões delas terminam. Não se desfaz.';
    botao = 'Apagar';
  }
  formulario(titulo, [], fazer, { texto: texto, botao: botao, perigo: acao === 'apagar' });
}

// abre a janela de fazer uma cópia manual da base para o R2; feita, diz as
// linhas e o tamanho no aviso e recarrega o painel
// Devolve: nada — abre a janela; ao confirmar, faz a cópia no servidor.
function copiarAgora() {
  formulario('Fazer uma cópia agora?', [], function () {
    return enviar('/api/equipa/operacao/copiar').then(function (d) {
      avisar('Cópia feita: ' + numero(d.copia.linhas) + ' linhas, ' + kb(d.copia.bytes) + '.');
      verOperacao();
    });
  }, { texto: 'Copia a base inteira para o R2 e fica no rasto. Uma cópia do mesmo dia substitui a anterior.', botao: 'Fazer cópia' });
}

/* A verificação de uma cópia: descomprime no servidor, conta por tabela, e
   compara com a base viva. Uma cópia truncada rebenta na descompressão; uma
   coxa aparece aqui com as contagens a divergir.
   Recebe: dia — o dia da cópia (string no formato AAAA-MM-DD).
   Devolve: nada — redesenha o cartão resumoCopia com as contagens. */
function resumoCopia(dia) {
  el('resumoCopia').innerHTML = '<div class="op-resumo">' + esperaHtml('A verificar a cópia de ' + esc(diaIso(dia)) + '.') + '</div>';
  pedir('/api/equipa/operacao/copias/' + encodeURIComponent(dia) + '/resumo').then(function (d) {
    var linhas = Object.keys(d.tabelas).sort().map(function (t) {
      var copia = d.tabelas[t], viva = d.vivas[t];
      var nota = viva == null ? badge('wa', 'já não existe')
        : viva === copia ? '' : (viva > copia ? '+' : '') + (viva - copia) + ' desde então';
      return '<tr><td data-rot="Tabela"><code>' + esc(t) + '</code></td><td class="r n" data-rot="Na cópia">' + esc(numero(copia)) + '</td>' +
        '<td class="r n" data-rot="Na base">' + (viva == null ? '—' : esc(numero(viva))) + '</td><td class="sub" data-rot="Diferença">' + nota + '</td></tr>';
    }).join('');
    el('resumoCopia').innerHTML = '<div class="op-resumo"><div class="op-resumo-cab"><h3 class="card-tit">Cópia de ' + esc(diaIso(dia)) + '</h3>' +
      '<p class="sub n">' + esc(numero(d.linhas)) + ' linhas · ' + kb(d.bytes) + ' comprimida · ' +
      (d.irreconheciveis ? badge('dg', esc(d.irreconheciveis) + ' linhas ilegíveis') : 'íntegra') + '</p></div>' +
      '<div class="tb-rola"><table class="tb empilha"><thead><tr><th>Tabela</th><th class="r">Na cópia</th><th class="r">Na base</th><th>Diferença</th></tr></thead><tbody>' +
      linhas + '</tbody></table></div></div>';
  }).catch(function (e) {
    el('resumoCopia').innerHTML = '<div class="op-resumo"><p class="espera erro-txt">' + esc(e.message) + '</p></div>';
  });
}

/* -------------------------------- rasto --------------------------------- */

/* A vista Equipa do Rasto, a auditoria (só o master): as últimas 200 ações
   da equipa, opcionalmente filtradas por alvo (o id exato: escreve-se no
   filtro, ou toca-se num alvo da tabela). Só leitura — o rasto escreve-se
   sempre e não se apaga nunca.
   Recebe: alvo (opcional) — o alvo por que filtrar (string, como aparece na coluna Sobre).
   Devolve: nada — redesenha a vista com a tabela. */
function verRasto(alvo) {
  alvo = String(alvo || '').trim();
  rastoVista = 'equipa';
  var vez = ++rastoVez;
  aCarregar('A ler o rasto.');
  pedir('/api/equipa/auditoria' + (alvo ? '?alvo=' + encodeURIComponent(alvo) : '')).then(function (d) {
    if (vez !== rastoVez || seccao !== 'rasto') return;
    var regs = d.registos || [];
    var filtro = '<div class="card rs-filtro"><label class="procura">' + ic('procurar') +
      '<input id="qRasto" type="search" placeholder="Ex: K4P9ZT2M" ' +
      'autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Filtrar pelo alvo: o id exato de uma conta, de um pedido ou um endereço" value="' +
      esc(alvo) + '"' + ligarA('enter', 'procurarRasto') + '></label>' +
      (alvo ? chip('Sobre ' + esc(alvo) + ' ' + ic('fechar', 'i-sm'), true, comAcao('ir', ['rasto']))
        : '<span class="sub">Escreve o id exato e carrega em Enter.</span>') + '</div>';
    var tabela = regs.length
      ? '<section class="card" aria-label="Ações da equipa"><div class="tb-rola"><table class="tb empilha"><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Sobre</th><th>Detalhe</th></tr></thead><tbody>' +
        regs.map(function (r) {
          return '<tr><td class="n nw" data-rot="Quando">' + data(r.at) + '</td>' +
            '<td data-rot="Quem"><span class="forte">' + esc(r.nome || r.quem) + '</span> <span class="sub">' + esc(r.papel) + '</span></td>' +
            '<td data-rot="Ação"><code class="acao">' + esc(r.acao) + '</code></td>' +
            '<td data-rot="Sobre">' + (r.alvo ? '<button type="button" class="ligacao"' + comAcao('ir', ['rasto', r.alvo]) + '>' + esc(r.alvo) + '</button>' : '—') + '</td>' +
            '<td class="det" data-rot="Detalhe">' + esc(r.detalhe || '') + '</td></tr>';
        }).join('') + '</tbody></table></div></section>'
      : vazioHtml(alvo ? 'Nada no rasto sobre “' + esc(alvo) + '”.' : 'Ainda não há rasto nenhum.',
          alvo ? 'O alvo tem de ser o id exato.' : 'Cada ação da equipa escreve aqui uma linha.');
    el('conteudo').innerHTML = cabecalho('Rasto', 'Quem da equipa fez o quê: as últimas 200 ações. Escreve-se sempre e não se apaga nunca.') +
      rastoAbasHtml('equipa') + filtro + tabela;
  }).catch(function (e) { if (vez === rastoVez) falhaRasto(e, 'ir', ['rasto', alvo]); });
}

/* --------------------------- o rasto das pessoas -------------------------- */

// a vista do Rasto que está aberta ('pessoas' ou 'equipa'), o período em dias,
// a forma das Pessoas ('lista' ou 'ecras') e a ordem da lista ('recentes' ou 'sinais')
var rastoVista = 'pessoas', rastoDias = 30, rastoModo = 'lista', rastoOrdem = 'recentes';
// a última lista de pessoas que chegou, para mudar a ordem sem voltar à rede
var rastoPessoasVistas = null;
// a vez do último pedido do rasto: a resposta de um pedido velho não pinta por cima de um novo
var rastoVez = 0;

/* Os cinco sinais do contrato, pela ordem em que se mostram: o id que vem do
   servidor, o nome no plural (as contagens), no singular (um evento) e o tom
   do selo (âmbar quando a pessoa se perde; vermelho quando o guardar deu erro). */
var SINAIS_RASTO = [
  { id: 'em-vao', nomes: 'Toques em vão', nome: 'Toque em vão', tom: 'wa', curto: 'Em vão',
    diz: 'o toque caiu num sítio onde não há nada para carregar.' },
  { id: 'repetido', nomes: 'Toques repetidos', nome: 'Toque repetido', tom: 'wa', curto: 'Repetidos',
    diz: 'três ou mais toques seguidos no mesmo sítio, em menos de um segundo cada.' },
  { id: 'vai-e-volta', nomes: 'Vai-e-volta', nome: 'Vai-e-volta', tom: 'wa', curto: 'Vai-e-volta',
    diz: 'abriu uma janela ou um ecrã e saiu em menos de 4 s, sem tocar em nada útil lá dentro.' },
  { id: 'desistencia', nomes: 'Desistências', nome: 'Desistência', tom: 'wa', curto: 'Desistências',
    diz: 'escreveu num formulário e fechou-o sem guardar.' },
  { id: 'erro-campo', nomes: 'Erros ao guardar', nome: 'Erro ao guardar', tom: 'dg', curto: 'Erros',
    diz: 'carregou em guardar e um campo deu erro.' },
];
// os tipos de evento por extenso
var TIPOS_RASTO = {
  toque: 'Toque', ecra: 'Ecrã', 'janela-abre': 'Abriu a janela', 'janela-fecha': 'Fechou a janela', guardar: 'Guardou',
  'erro-campo': 'Erro num campo', erro: 'Erro', pagina: 'Página', secao: 'Secção', dados: 'Dados',
};
// as origens por extenso
var ORIGENS_RASTO = { app: 'App', montra: 'Montra' };

/* ------------------------------ o rasto em palavras ------------------------------
   O cliente manda descritores (click:<ação>, a:<destino>, <etiqueta>#<id>,
   <etiqueta>.<classe>) e ids de ecrãs e de janelas, nunca o texto da página
   (web/cloud/rasto.js:rstDescritor, landing.js:GUIAO_RASTO_MONTRA). Aqui
   traduzem-se para os textos da app com os dicionários de baixo: um botão
   pelo nome que a app lhe escreve, sem posição; um toque fora de botões pelo
   nome do sítio, com a posição. O que nenhum dicionário conhece aparece cru
   e discreto (rs-cru), e o testes/rasto-dicionario.test.js falha quando uma
   ação dos data-click da app fica sem rótulo. */

// os separadores da app (web/app/navegacao.js:TABS)
var ECRAS_RASTO = {
  dashboard: 'Visão geral', properties: 'Imóveis', groups: 'Grupos', contracts: 'Contratos', visits: 'Visitas',
  tenants: 'Inquilinos', owners: 'Proprietários', colaboradores: 'Colaboradores', transactions: 'Movimentos',
  recurring: 'Planeados', calendar: 'Calendário', credits: 'Créditos', projections: 'Projeções', reports: 'Avaliação',
  fisco: 'IRS', settings: 'Definições',
};
// as subpáginas das Definições (navegacao.js:SUBPAGE e as linhas de definicoes.js e da nuvem)
var SUBPAGINAS_RASTO = {
  tema: 'Tema', defaults: 'Valores por omissão', cats: 'Categorias, etiquetas e IRS', tags: 'Etiquetas', irs: 'IRS e dedução',
  groups: 'Grupos', filtros: 'Filtros comuns', dados: 'Importar e cópias', novidades: 'Novidades', cloud: 'Segurança',
  legal: 'Aviso legal', ajuda: 'Ajuda e sugestões', faq: 'Perguntas frequentes', termos: 'Termos e Condições',
  privacidade: 'Política de Privacidade', calendario: 'Calendário do telemóvel',
  comunicacoes: 'Comunicações',
};
// as páginas da montra, dos documentos e dos guias, pelo caminho; cada guia pelo nome curto do caminho dele
// (worker/src/guias/indice.js, e um guia novo entra aqui também: o testes/rasto-dicionario.test.js confere)
var PAGINAS_RASTO = { '/': 'Início da montra', '/privacidade': 'Política de Privacidade', '/termos': 'Termos e Condições',
  '/guias': 'Guias', '/guias/todos': 'Todos os guias', '/guias/declarar-rendas': 'IRS das rendas', '/guias/atualizar-a-renda': 'Atualizar a renda',
  '/guias/renda-moderada-e-rsaa': 'Renda moderada e RSAA', '/guias/renda-em-atraso': 'Renda em atraso',
  '/guias/recibos-de-renda': 'Recibos de renda',
  '/guias/comunicar-o-contrato': 'Comunicar o contrato', '/assistentes': 'Assistentes',
  '/guias/acabar-o-contrato': 'Acabar o contrato',
  '/guias/arrendar-quartos': 'Arrendar quartos',
  '/guias/imi-e-aimi': 'IMI e AIMI',
  '/guias/simulador-irs-rendas': 'Simulador do IRS das rendas',
  '/guias/mais-valias-casa-arrendada': 'Mais-valias de uma casa arrendada' };
// as secções da montra, pelo id (worker/src/landing.js)
var SECCOES_RASTO = {
  inicio: 'Início', ligado: 'Do imóvel à renda, tudo ligado', imoveis: 'Imóveis', contratos: 'Contratos',
  planeados: 'Planeados', irs: 'IRS', computador: 'No computador', resto: 'O resto da gestão', contas: 'Contas entre donos',
  dados: 'Os dados são teus', guia: 'IRS das rendas: como declarar e o que podes deduzir', comecar: 'Começa pelo primeiro imóvel',
  perguntas: 'Perguntas frequentes',
  'rasto-de-utilizacao': 'Rasto de utilização',
};
// as janelas e os portões com nome próprio (web/cloud/rasto.js:rstIdDaCamada e rstPortao), já com as aspas
var JANELAS_RASTO = {
  'sair-sem-guardar': '«Sair sem guardar?»', 'rst-pergunta': '«Ajudas-nos a melhorar o Rendorium?»',
  'apr-pergunta': 'da pergunta da apresentação', janela: 'sem nome', cwAuth: 'da entrada', cwLegal: 'do aviso inicial',
  cwTerms: 'dos termos novos', cwUpd: 'da versão nova', cwUpd2: 'da versão nova', cwRepor: 'da palavra-passe nova',
  cwDoc: 'de um documento legal', cwGuia: 'do tutorial',
};
// os botões da app pelo nome da ação do data-click, com o texto que a app lhes escreve
var ACOES_RASTO = {
  closeModal: 'Fechar', closeAllModals: 'Fechar as janelas', closePops: 'Fechar o menu', menuOpen: 'Abrir o menu',
  onSave: 'Guardar', _ok: 'Confirmar', _pick: 'Escolher uma opção', _pm: 'Guardar', _sairSemGuardar: 'Sair sem guardar',
  cwSairParaColaboradores: 'Sair sem guardar', go: 'Ir para um separador', goBarra: 'Ir para um separador',
  goSet: 'Abrir uma página das Definições', gavetaAlternar: 'Abrir ou fechar a gaveta', abrirOMeuPerfil: 'Abrir o meu perfil',
  abrirAdicionar: 'Adicionar', criarEscolha: 'Escolher o que adicionar', fabAlternarMenu: 'Adicionar',
  fabFecharMenu: 'Escolher o que adicionar', novoGrupoEscolher: 'Grupo', recarregarApp: 'Recarregar',
  selOpen: 'Abrir uma lista de escolha', selPick: 'Escolher uma opção', toggleFold: 'Abrir ou fechar uma secção',
  abrirSeletorFicheiros: 'Escolher ficheiros', selecionarCampo: 'Selecionar a ligação',
  // imóveis
  propModal: 'Adicionar ou editar imóvel', propView: 'Abrir o imóvel', delProp: 'Apagar o imóvel', seed: 'Carregar exemplo',
  fiscoAvReporSplitwise: 'Repor o total das despesas do Splitwise', imvFreguesiaCorrigir: 'Corrigir o código', imvFreguesiaGuardar: 'Guardar o imóvel com o código antigo da freguesia', imvMatrizCorrigir: 'Corrigir o código da freguesia',
  imvGaleria: 'Ver as fotografias', marcarVisitaNoImovel: 'Marcar visita', contratoNoQuarto: 'Novo contrato',
  delPropOwner: 'Remover proprietário', addPropOwner: 'Adicionar proprietário', delRoom: 'Remover quarto', addRoom: 'Adicionar quarto',
  addLoan: 'Adicionar crédito', delLoan: 'Remover crédito', setLType: 'Escolher o tipo de crédito',
  loanProdAdicionar: 'Adicionar produto', loanProdRemover: 'Remover produto', loanProdLigar: 'Ligar ou desligar um produto facultativo',
  imvTrfLigar: 'Ir para os proprietários', imvTrfPedir: 'Enviar pedido', imvTransferir: 'Transferir o controlo',
  verMovimentosDoImovel: 'Ver os movimentos do imóvel', pagamentoNoImovel: 'Pagamento', despesaNoImovel: 'Despesa',
  openMeta: 'Abrir um anexo', fotoPassar: 'Passar de fotografia', fotoDescarregar: 'Descarregar', downloadMeta: 'Descarregar',
  delFileConfirm: 'Remover o anexo', pesEscolherDocs: 'Adicionar documentos',
  // contratos
  ctModal: 'Adicionar ou editar contrato', ctView: 'Abrir o contrato', ctAbrirDaLista: 'Abrir o contrato',
  ctFiltroRapido: 'Ver terminados', delContract: 'Apagar o contrato', reactivateContract: 'Retomar o contrato',
  ctPdfJanela: 'Gerar contrato em PDF', ctPdfDescarregar: 'Abrir o contrato em PDF', acordoJanela: 'Acordo para acabar em PDF', acordoDoTerminar: 'Fazer o acordo em PDF', acordoDescarregar: 'Abrir o acordo em PDF', ctRenovar: 'Renovar', ctRenovarOk: 'Renovar',
  endContract: 'Terminar', ctTerminarOk: 'Terminar o contrato com o dia e o motivo', ctNaoTermina: 'Desistir do fim marcado',
  ctDevolucaoCaucao: 'Registar a devolução da caução', ctDevolucaoCaucaoOk: 'Registar a devolução da caução',
  ctResolverComunicacao: 'Responder se comunicou a duração do contrato', ctComunicadaPergunta: 'Marcar a comunicação da duração como feita',
  imvPropostaForaEConta: 'Confirmar que o dono de fora é esta conta', imvAbrirQuotas: 'Indicar as quotas',
  ctRegistarRecebimento: 'Registar recebimento', ctTaxaOutra: 'Escrever outra taxa', ctEncargosOutros: 'Outro encargo', ctExplicar: 'Explicar uma pergunta do IRS',
  fiscoSitMudar: 'Mudar a situação fiscal', fisExplicar: 'Explicar', defCatExplicar: 'Explicar', imvExplicarParte: 'Explicar a parte da casa de cada quarto', fiscoSitAbrir: 'Abrir a situação fiscal',
  fiscoAvMarcarRecibos: 'Marcar os recibos como emitidos', pzMarcarRecibos: 'Marcar como emitido',
  fiscoAvEIndemnizacao: 'É uma indemnização', fiscoAvConfirmarNaoAceites: 'Confirmar as despesas que não contam',
  fiscoAvJaVi: 'Fechar um aviso', fiscoAvMostrarVistos: 'Mostrar os avisos fechados', fiscoAvNaoE: 'Não é uma indemnização',
  fichaPassar: 'Movimento anterior ou seguinte',
  recConfirmarComRecibo: 'Confirmar e emiti o recibo', imvAbrirNoCampo: 'Preencher o campo do imóvel',
  imvTerminarDoFormulario: 'Terminar o contrato', imvSoMeu: 'É só meu', imvMovimentosEscolher: 'Escolher o que acontece aos movimentos antigos',
  txConfirmarDia: 'Confirmar o dia em que entrou', txAbrirRetencao: 'O inquilino reteve IRS?',
  txParte: 'Dizer se é o total da casa ou só a minha parte', goMovimentos: 'Ver os movimentos', txNovaDespesaCom: 'Adicionar a despesa',
  pessoaRetemAbrir: 'Este inquilino retém IRS?', pessoaRetem: 'Responder se o inquilino retém IRS',
  ctFimCurtoResposta: 'Responder se o fim mais cedo é uma correção', ctResponderEmpresa: 'Responder sobre o inquilino empresa',
  ctAntecipadasOk: 'Registar o que se pagou na assinatura', ctIrParaPergunta: 'Responder a uma pergunta do contrato', recConfirmarNoDia: 'Confirmar a renda no dia em que entrou',
  pzMarcarComunicada: 'Marcar a comunicação da duração', pzMarcarIhru: 'Marcar o envio ao IHRU',
  pesNaoRetem: 'Confirmei: não retém', catIrsEscolher: 'Escolher a categoria do IRS',
  imvForaAdicionar: 'Adicionar dono fora da app', imvForaRemover: 'Remover um dono fora da app',
  imvExportarAno: 'Descarregar o PDF ou a folha de cálculo do ano', fiscoSetSituacao: 'Mudar a situação fiscal do ano',
  ctRegistarRenda: 'Registar renda', ctVerMovimentos: 'Ver movimentos', ctVerAnexos: 'Ver os anexos',
  ctFimResposta: 'É uma correção ou uma renovação', ctMarcarComunicada: 'Marcar como comunicada',
  ctEscolheQuarto: 'Escolher o quarto', ctComecaNoFim: 'Escolher o quarto', setFiscoEstado: 'Escolher o estado na AT',
  ctRenovaEscolhe: 'Escolher se o contrato se renova',
  delInv: 'Remover artigo', delInvSelected: 'Remover selecionados', addInv: 'Adicionar artigo', addInvBulk: 'Adicionar vários',
  doInvBulk: 'Adicionar', togCtPhoto: 'Selecionar uma fotografia', allCtPhotos: 'Selecionar todas',
  delKey: 'Remover tipo de chave', delKeySelected: 'Remover selecionadas', addKey: 'Adicionar tipo de chave',
  addKeyBulk: 'Adicionar várias', doKeyBulk: 'Adicionar', delRenov: 'Remover renovação', addRenov: 'Adicionar renovação',
  newTenantFromCt: 'Adicionar inquilino', pzSilencia: 'Silenciar o prazo', ctIrParaAt: 'Ver na ficha (Finanças)',
  // pessoas
  personModal: 'Adicionar ou editar pessoa', personView: 'Abrir a pessoa', delPerson: 'Apagar a pessoa',
  abrirFicha: 'Abrir a ficha', settleModal: 'Acertar contas', doSettle: 'Registar pagamentos',
  balancesDetail: 'Como se chega aos saldos', visConverte: 'Converter em inquilino',
  // movimentos
  txModal: 'Adicionar ou editar movimento', txView: 'Abrir o movimento', 'CW.openTx': 'Abrir o movimento',
  newTxPick: 'Adicionar movimento', anaApply: 'Adicionar movimento', editarMovimento: 'Editar o movimento', delTx: 'Apagar o movimento',
  clearTxFilters: 'Limpar', txLimparFiltro: 'Limpar o filtro', txPorEtiqueta: 'Filtrar por etiqueta', txFilterFechar: 'Fechar',
  txPorTipo: 'Filtrar por tipo', txVerTipo: 'Ver o tipo', onTxNoPayer: 'Só os sem pagador', txqLimpar: 'Limpar a pesquisa',
  txFiltrosAlternar: 'Filtros', txEtiqAbrir: 'Etiquetas', aplicarFiltroComum: 'Aplicar um filtro comum',
  newTplForTx: 'Adicionar modelo', newTagFromTx: 'Adicionar etiqueta', setKind: 'Escolher o tipo de movimento',
  txMudaTipo: 'Mudar o tipo', txPagoPor: 'Escolher quem pagou', setPayType: 'Escolher a forma de pagamento',
  onAmtReset: 'Repor', onLoanReset: 'Repor', pagarCredor: 'Pagar', 'CW.kpiToTx': 'Ver nos movimentos',
  dashVerSemImovel: 'Ver movimentos sem imóvel', podesFechar: 'Fechar «O que podes fazer»',
  // planeados
  newRec: 'Novo planeado', editRec: 'Editar o planeado', recView: 'Abrir o planeado', delRec: 'Apagar o planeado',
  confirmRec: 'Rever', quickConfirmRec: 'Confirmar', skipRec: 'Silenciar', 'CW.rejectRec': 'Rejeitar o planeado',
  newTpl: 'Novo modelo', editTpl: 'Editar o modelo', tplView: 'Abrir o modelo', delTpl: 'Apagar o modelo',
  newFromTemplate: 'Usar o modelo', pendToggle: 'Mostrar ou esconder os pendentes', recRetroAgoraNao: 'Agora não',
  'CW.fillMissed': 'Registar os em falta', 'CW.fillContrato': 'Registar as rendas em falta', 'CW.doFillContrato': 'Registar estimativa', 'CW.doFillMissed': 'Registar estimativa', 'CW.fillNext': 'Cancelar',
  'CW.startFromToday': 'Começar a partir de hoje',
  // a confirmação do email (a faixa dos 7 dias e o ecrã depois deles)
  'CW.reenviarConfirmacao': 'Reenviar', 'CW.jaConfirmei': 'Já confirmei', 'CW.sairSemConfirmar': 'Sair', 'CW.pedirAjudaSemConfirmar': 'Pedir ajuda',
  'CW.protegerNoPortao': 'Terminar as outras sessões ou mudar a palavra-passe',
  // o «Não fui eu» do email de confirmar
  'CW.verNaoFuiEu': 'Tentar outra vez', 'CW.apagarNaoFuiEu': 'Apagar a conta («Não fui eu»)', 'CW.fecharNaoFuiEu': 'Fui eu, manter a conta, ou Abrir o Rendorium',
  // visitas e calendário
  visitModal: 'Adicionar ou editar visita', visView: 'Abrir a visita', visLimparChip: 'Limpar o filtro',
  calNav: 'Mudar de mês', calSel: 'Escolher um dia', calMarcarVisita: 'Marcar visita', calNovoPlaneado: 'Recorrente',
  calPendAlternar: 'Mostrar ou esconder os pendentes', calAbrirTarefa: 'Abrir a tarefa',
  calLigCriar: 'Criar a ligação', calLigCopiar: 'Copiar', calLigTrocar: 'Trocar a ligação',
  calLigRemover: 'Remover a ligação', calLigLer: 'Tentar outra vez',
  // créditos
  amortModal: 'Plano de amortização', mortView: 'Abrir a hipoteca', mortModal: 'Editar', newMort: 'Nova hipoteca',
  delMort: 'Apagar a hipoteca', delMortFrom: 'Apagar a hipoteca', associarOrfaos: 'Associar',
  credPagasAlternar: 'Liquidadas', pagarCreditoDaHipoteca: 'Pagamento',
  // visão geral, avaliação, projeções e IRS
  kpiModal: 'Ver a evolução', kpiPorque: 'Como se calcula', repFoco: 'Abrir a avaliação do imóvel', donutDrill: 'Abrir ou voltar no gráfico',
  anaChipFocar: 'Escolher o imóvel', repAnaLimpar: 'Voltar a todos os imóveis', projAnaLimpar: 'Voltar a todos os imóveis',
  dashPersonalizarPainel: 'Personalizar a Visão geral', 'CW.backToDash': 'Visão geral', 'CW.resetDashOrder': 'Repor ordem',
  'CW.exitEdit': 'Concluir', limparAmbito: 'Limpar o titular',
  hdrFiltToggle: 'Filtros', fiscoPartilha: 'Partilhar', fiscoCsv: 'Exportar folha de cálculo',
  fiscoPdf: 'Exportar PDF',
  // listas, filtros e seleção
  lpMenu: 'Opções', lfClear: 'Limpar', lfToggle: 'Filtros', lfApply: 'Fechar', lfLimparCampo: 'Limpar o campo',
  lqLimpar: 'Limpar a pesquisa', limparFiltroAtual: 'Limpar filtros',
  'CW.selTodos': 'Selecionar todos os movimentos', 'CW.selEntrar': 'Selecionar', 'CW.selEntrarTodos': 'Selecionar todos',
  'CW.selSair': 'Cancelar', 'CW.selTagToggle': 'Marcar uma etiqueta', 'CW.selGravar': 'Aplicar',
  'CW.selEditar': 'Editar os selecionados', 'CW.selApagar': 'Apagar os selecionados', 'CW.selLTodos': 'Selecionar todos',
  'CW.selLVisEstado': 'Realizada ou falta', 'CW.selLSair': 'Cancelar', 'CW.selLApagar': 'Apagar',
  'CW.selLMudo': 'Mudar os selecionados', 'CW.selLTransferir': 'Transferir o controlo',
  // tarefas
  tfAbrir: 'Abrir as tarefas', tfFechar: 'Fechar', tfGuardar: 'Guardar', tfNovaTarefa: 'Adicionar tarefa',
  tfLimparPesquisa: 'Limpar a pesquisa', tfDobrar: 'Abrir ou fechar uma secção', tfPegaClique: 'Arrastar a tarefa', tfPegaSecClique: 'Arrastar a secção',
  tfDescartar: 'Descartar as tarefas por enviar',
  tfEditarTarefa: 'Editar a tarefa', tfRemoverTarefa: 'Remover a tarefa', tfNovaSeccao: 'Nova secção',
  tfRemoverSeccao: 'Remover a secção', tfMudarNomeSeccao: 'Mudar o nome da secção',
  // notificações
  notifModal: 'Abrir as notificações', notifLido: 'Marcar tudo como lido', notifAbrir: 'Abrir uma atualização do sino', notifVerMais: 'Ver mais atualizações do sino', notifTransfVer: 'Ver', notifContaVer: 'Ver o pedido da equipa para ver a conta',
  notifTransfAceitar: 'Aceitar', notifTransfRecusar: 'Recusar', notifTransfCancelar: 'Cancelar',
  // definições
  addCat: 'Nova categoria', delCat: 'Apagar a categoria', addSub: 'Nova subcategoria', delSub: 'Apagar a subcategoria',
  renameSub: 'Mudar o nome', mudarNomeCategoria: 'Mudar o nome da categoria', defCatAbrir: 'Abrir uma categoria',
  defArvoreEscolher: 'Escolher na árvore de categorias', resetCats: 'Repor as de origem',
  resetIrsMapa: 'Repor as colunas do Anexo F', addTag: 'Nova etiqueta', delTag: 'Apagar a etiqueta',
  groupModal: 'Novo grupo', delGroup: 'Apagar o grupo', grupoTipoEscolher: 'Escolher o tipo de grupo',
  fcModal: 'Novo filtro comum', fcGuardar: 'Guardar', delFiltroComum: 'Apagar o filtro comum',
  temaEscolher: 'Escolher o tema', setTheme: 'Escolher o tema', exportarSoMeu: 'Guardar cópia', driveOpen: 'Repor uma cópia',
  copiaEscolher: 'Escolher o que a cópia leva', copiaGuardar: 'Guardar (cópia)', copiaDeNovo: 'Tentar de novo (cópia)',
  copiaSemEles: 'Guardar a cópia sem os ficheiros em falta', copiaGuardarOutraVez: 'Guardar (cópia, outra vez)',
  bkPasteBox: 'Colar cópia', bkReporColado: 'Repor', undoImport: 'Desfazer a importação', swEscolherFicheiro: 'Escolher ficheiro',
  swPasteBox: 'Colar o texto do CSV', swParseColado: 'Continuar', swDo: 'Importar', swEscreverQuotas: 'Escrever as quotas', wipe: 'Apagar todos os dados',
  aveMudarNasDefinicoes: 'Mudar os avisos por email', nveMudarNasDefinicoes: 'Mudar as novidades por email', rstMudarNasDefinicoes: 'Mudar nas Definições',
  // ajuda, apresentações, tutorial, novidades e QA
  aprResponder: 'Não mostrar mais ou voltar à apresentação', aprPassar: 'Anterior', aprSeguinte: 'Seguinte',
  aprRever: 'Rever uma apresentação', aprMarcarTodasVistas: 'Marcar todas como vistas',
  'CW.guiaAbrir': 'Abrir o «Como se faz»', 'CW.guiaFechar': 'Fechar o «Como se faz»', 'CW.guiaAnterior': 'Anterior',
  'CW.guiaSeguinte': 'Seguinte', 'CW.passosFora': 'Dispensar os primeiros passos', 'CW.novToggle': 'Abrir ou fechar uma novidade',
  'CW.novFechar': 'Continuar', 'CW.atualizarAgora': 'Atualizar agora', fecharFaixaAtualizar: 'Depois', 'CW.incidenteFechar': 'Fechar a faixa de incidente',
  'CW.newTicket': 'Novo pedido', 'CW.ticketTipo': 'Escolher o tipo de pedido', 'CW.dadosEscolher': 'Escolher o que pedir sobre os dados', 'CW.dadosEnviar': 'Enviar (os meus dados)', 'CW.copiaDescarregar': 'Descarregar a cópia dos meus dados', 'CW.dadosIr': 'Ir fazer já, num pedido sobre os dados', 'CW.sendTicket': 'Enviar',
  'CW.ticketsDeNovo': 'Tentar de novo', 'CW.perguntaAbrir': 'Abrir uma pergunta frequente', 'CW.pedidoAbrir': 'Abrir um pedido',
  'CW.pedidoResponder': 'Responder, ou Não ficou resolvido', 'CW.pedidoEnviarMensagem': 'Enviar (mensagem num pedido)',
  'CW.capturaEscolher': 'Adicionar captura', 'CW.capturasEscolhidas': 'Escolher as capturas de um pedido', 'CW.capturaRemover': 'Remover uma captura', 'CW.capturaVer': 'Ver uma captura de um pedido',
  'CW.autorizacaoAceitar': 'Autorizar a equipa a ver a conta', 'CW.autorizacaoRecusar': 'Recusar que a equipa veja a conta',
  'CW.autorizacaoRemover': 'Remover a autorização',
  'CW.autorizacaoDeNovo': 'Tentar de novo',
  rstResponder: 'Aceitar ou Recusar o rasto', qaEnviar: 'Enviar ticket', qaGravidade: 'Escolher a gravidade',
  qaRemoverImagem: 'Remover a imagem', qaNovoTicket: 'Novo ticket', qaCarregarDeNovo: 'Tentar de novo',
  qaDobrar: 'Abrir ou fechar um ticket', qaAbrirTicket: 'Abrir o ticket', qaRemover: 'Remover', qaReabrir: 'Reabrir',
  qaImagemDeNovo: 'Tentar de novo', qaAceitar: 'Aceitar', qaRecusar: 'Recusar', qaAdiar: 'Adiar',
  qaEnviarProducao: 'Enviar para produção', qaPedirMais: 'Aceitar e pedir mais', qaEnviarMais: 'Adicionar o cartão pedido a mais', qaAdiarProducao: 'Adiar a produção', qaParaDepois: 'Para depois', qaVoltarATestes: 'Voltar a Human Tests', qaPassarTicket: 'Ticket anterior ou seguinte',
  qaComentar: 'Comentar', qaComentariosDeNovo: 'Tentar de novo',
  qaRemoverComentario: 'Remover o meu comentário', qaConfirmarRemoverComentario: 'Remover o comentário', qaIrParaPagina: 'Ir para a página',
  qaRemoverEscolhido: 'Remover um ficheiro a anexar', qaVerAnexo: 'Ver uma imagem anexa', qaAbrirAnexo: 'Descarregar um anexo',
  qaDiagAlternar: 'Ver os detalhes da ida ao back office',
  avtResponder: 'Responder à pergunta das notificações',
  avtMudarNasDefinicoes: 'Ativar, desligar ou tentar outra vez as notificações',
  // os modelos de dados do Lab (cloud/modelos.js)
  mdlAbrir: 'Modelos de dados', mdlOrdenar: 'Ordenar os modelos', mdlCarregar: 'Tentar de novo', mdlUsar: 'Usar um modelo',
  mdlConfirmarUsar: 'Substituir os dados', mdlGuardarNovo: 'Guardar como modelo novo', mdlGravar: 'Guardar modelo',
  mdlRenomear: 'Renomear um modelo', mdlGuardarNome: 'Guardar o nome', mdlRemover: 'Remover um modelo',
  mdlAtualizar: 'Atualizar o modelo atual', mdlConfirmarAtualizar: 'Atualizar o modelo com os dados de agora', mdlLimparBusca: 'Limpar a pesquisa dos modelos',
  // conta, entrada, termos e documentos
  'CW.showAuth': 'Iniciar sessão', 'CW.submitAuth': 'Entrar ou criar conta', 'CW.entrarComGoogleNaApp': 'Continuar com o Google (na app)', 'CW.entrarComGoogleNoBrowser': 'Continuar com o Google (no browser)', 'CW.descarregarApk': 'Descarregar a versão nova da app Android', 'CW.modoDaEntrada': 'Entrar ou criar conta',
  'CW.verPalavraPasse': 'Mostrar a palavra-passe', 'CW.esqueci': 'Esqueci-me da palavra-passe', fecharRepor: 'Cancelar',
  'CW.reporConfirmar': 'Guardar a palavra-passe nova', 'CW.naoSouEu': 'Não sou eu', 'CW.chegadaDepois': 'Agora não',
  'CW.logout': 'Terminar sessão', 'CW.deleteAccount': 'Apagar a conta', 'CW.doDeleteAccount': 'Apagar definitivamente',
  'CW.savePassword': 'Guardar a palavra-passe', 'CW.editProfile': 'Editar o perfil', 'CW.removerFoto': 'Remover a foto de perfil', 'CW.copyId': 'Copiar o código de partilha',
  'CW.readDoc': 'Ler os Termos ou a Privacidade', 'CW.closeDoc': 'Voltar', 'CW.acceptLegal': 'Começar',
  'CW.acceptTerms': 'Aceitar e continuar', 'CW.termosVistos': 'Fechar (aviso dos termos)', 'CW.copiaNosTermos': 'Guardar uma cópia (ecrã dos termos)', 'CW.anexosNosTermos': 'Descarregar as fotos e os documentos (recusa dos termos)', 'CW.refuseTerms': 'Recusar e apagar a conta', 'CW.doRefuseTerms': 'Apagar definitivamente',
  // partilha, proprietários, colaboradores e grupos
  'CW.addConn': 'Ligar', notifLigacaoAceitar: 'Aceitar o convite para ligar as contas', notifLigacaoRecusar: 'Recusar o convite para ligar as contas', 'CW.acceptConn': 'Aceitar o convite para ligar as contas', 'CW.delConn': 'Recusar, cancelar ou remover das contas ligadas',
  'CW.sharesModal': 'Casas partilhadas', 'CW.shareResponder': 'Responder à proposta de divisão',
  'CW.answerProposal': 'Responder à proposta de divisão', 'CW.proposeShares': 'Propor nova divisão',
  'CW.shareProporAbrir': 'Propor nova divisão', 'CW.shareProporFechar': 'Não propor',
  'CW.ligacaoCopiar': 'Copiar', 'CW.ligacaoRodar': 'Alterar', 'CW.ligacaoDesativar': 'Desativar', 'CW.ligacaoCriar': 'Criar ligação',
  'CW.pedidoAceitar': 'Aceitar', 'CW.pedidoRecusar': 'Recusar', 'CW.pedidoCancelar': 'Cancelar pedido',
  'CW.cargoModal': 'Editar o cargo', 'CW.cargoExemplo': 'Escolher um cargo de exemplo', 'CW.cargoPermissoes': 'Permissões',
  'CW.apagarCargo': 'Apagar o cargo', 'CW.conviteModal': 'Convidar', 'CW.conviteCargo': 'Escolher o cargo do convite',
  'CW.conviteGrupo': 'Escolher o grupo do convite', 'CW.criarConvite': 'Criar ligação de convite',
  'CW.partilharLigacao': 'Partilhar…', 'CW.copiar': 'Copiar ligação', 'CW.mudarColaborador': 'Mudar cargo ou imóveis',
  'CW.quotasVer': 'Ver as novas quotas', 'CW.quotasResponder': 'Responder às novas quotas', cwGerirColaboradores: 'Gerir', 'CW.removerColaborador': 'Remover', imvPartilhar: 'Partilhar o imóvel', imvPartilharCom: 'Escolher com quem partilhar', 'CW.revogarConvite': 'Apagar o convite', 'CW.verOndeColaboro': 'Ver os imóveis', 'CW.sairDeImovel': 'Deixar de colaborar', imvFixasAbrir: 'Abrir as despesas fixas',
  'CW.aceitarConvite': 'Aceitar convite', 'CW.enviarPedido': 'Enviar pedido', 'CW.entrarNoGrupo': 'Pedir para entrar',
  'CW.grupoModal': 'Abrir o grupo', 'CW.grupoPartilhar': 'Partilhar este grupo', 'CW.grupoImoveis': 'Adicionar imóveis ao grupo',
  'CW.grupoRemoverImovel': 'Remover o imóvel do grupo', 'CW.grupoRemoverMembro': 'Remover do grupo', 'CW.grupoSair': 'Sair do grupo',
  'CW.grupoRenomear': 'Mudar o nome do grupo', 'CW.grupoApagar': 'Apagar o grupo', 'CW.grupoTornarPrivado': 'Tornar o grupo privado', 'CW.casasDoGrupoCom': 'Casas partilhadas',
  'CW.grupoAceitarPedido': 'Aceitar', 'CW.grupoRecusarPedido': 'Recusar', 'CW.grupoCancelarPedido': 'Cancelar pedido',
  'CW.grupoLigacaoCopiar': 'Copiar', 'CW.grupoLigacaoRodar': 'Alterar', 'CW.grupoLigacaoDesativar': 'Desativar',
  'CW.grupoLigacaoCriar': 'Criar ligação',
};
// os elementos que respondem ao toque sem data-click, pela classe ou pelo id
var BOTOES_RASTO = { 'escolha-botao': 'Aceitar ou Recusar o rasto', 'gaveta-botao': 'Abrir ou fechar o menu', bg: 'Fora da janela' };
// os campos e os outros elementos que respondem ao toque, pela etiqueta (com o artigo, para a frase)
var CAMPOS_RASTO = {
  input: 'num campo', textarea: 'numa caixa de texto', select: 'numa lista de escolha', label: 'no rótulo de um campo',
  summary: 'numa secção que abre e fecha', button: 'num botão', a: 'numa ligação',
};
// os sítios sem nada para carregar, pelo id ou pela classe (com a preposição: «Tocou num cartão»)
var SITIOS_RASTO = {
  view: 'no fundo do ecrã', raiz: 'no fundo do ecrã', nav: 'na gaveta', tabbar: 'na barra de baixo', abasArea: 'nas abas',
  pageTitle: 'no título do ecrã', pageSub: 'no subtítulo do ecrã', top: 'no cabeçalho', toast: 'num aviso',
  modalBody: 'no corpo de uma janela', modalTitle: 'no título de uma janela', modalFoot: 'no rodapé de uma janela',
  sheet: 'numa janela', body: 'no corpo de uma janela', head: 'no cabeçalho de uma janela', foot: 'no rodapé de uma janela',
  card: 'num cartão', cartao: 'num cartão', small: 'num texto pequeno', hint: 'num texto de ajuda', badge: 'num selo', form: 'num formulário',
  req: 'na marca de obrigatório', stat: 'numa linha de valores', flabel: 'no rótulo de um campo', lbl: 'num rótulo',
  toolbar: 'numa barra de botões', empty: 'numa mensagem de lista vazia', num: 'num número', n: 'num número',
  title: 'num título', 'section-title': 'num título de secção', 'card-tit': 'no título de um cartão', list: 'numa lista',
  row: 'numa linha', 'row-between': 'numa linha', row3: 'numa linha', linha: 'numa linha', sect: 'numa secção',
  ic: 'num ícone', 'chips-fila': 'numa fila de filtros', chip: 'num filtro', avatar: 'nas iniciais de uma pessoa',
  disp: 'num valor', check: 'numa caixa de escolha', segm: 'num seletor', seg: 'num seletor', table: 'numa tabela',
  tablewrap: 'numa tabela', cols: 'numa grelha', grid: 'numa grelha', txt: 'num texto', chartbox: 'num gráfico',
  legend: 'na legenda de um gráfico', kpi: 'num indicador', neg: 'num valor negativo', amber: 'num aviso',
  'imv-linha': 'no cartão de um imóvel', 'mov-linha': 'num movimento', txrow: 'num movimento', calday: 'num dia do calendário',
  espera: 'numa espera', 'atencao-linha': 'num aviso', 'atencao-txt': 'num aviso',
  // a montra
  hero: 'no topo da montra', wrap: 'no fundo da página', tile: 'num cartão', 'm-cartao': 'num cartão da maquete',
  telemovel: 'na maquete do telemóvel', ecra: 'na maquete do telemóvel', 'm-sub': 'num texto da maquete',
  sub: 'num texto', tit: 'num título', chapeu: 'num título', valor: 'num valor', mark: 'num destaque',
  'banda-noite': 'na secção das contas entre donos', faz: 'na secção do resto da gestão', ligado: 'na secção «tudo ligado»',
  'faixa-topo': 'no cabeçalho', 'rodape-marca': 'no rodapé', computador: 'na maquete do computador',
};
// as famílias de classes da app, pelo prefixo (quando a classe exata não está em SITIOS_RASTO)
var FAMILIAS_RASTO = [
  ['apr-', 'na apresentação'], ['imv-', 'na ficha de um imóvel'], ['ct-', 'num contrato'], ['mov-', 'num movimento'],
  ['tx', 'num movimento'], ['cred-', 'num crédito'], ['pes-', 'na ficha de uma pessoa'], ['vg-', 'na visão geral'],
  ['def-', 'nas Definições'], ['fis-', 'no IRS'], ['cal', 'no calendário'], ['tf-', 'nas tarefas'], ['qa-', 'nos tickets de QA'],
  ['grp-', 'num grupo'], ['colab-', 'nos colaboradores'], ['ava-', 'na avaliação'], ['ana-', 'numa análise'],
  ['vis-', 'numa visita'], ['pt-', 'na apresentação'], ['upd-', 'na versão nova'], ['nov-', 'nas novidades'],
  ['pc-', 'na maquete do computador'], ['m-', 'na maquete do telemóvel'], ['escolha-', 'na faixa do rasto'],
];
// as etiquetas, quando nem o id nem a classe dizem nada
var ETIQUETAS_RASTO = {
  html: 'no fundo do ecrã', body: 'no fundo do ecrã', main: 'no fundo do ecrã', header: 'no cabeçalho', footer: 'no rodapé',
  nav: 'na navegação', aside: 'na barra lateral', section: 'numa secção', svg: 'num gráfico', img: 'numa imagem',
  h1: 'num título', h2: 'num título', h3: 'num título', h4: 'num título', p: 'num texto', span: 'num texto', b: 'num texto',
  strong: 'num texto', small: 'num texto pequeno', li: 'numa linha de uma lista', ul: 'numa lista', ol: 'numa lista',
  table: 'numa tabela', td: 'numa tabela', th: 'numa tabela', tr: 'numa tabela', dl: 'numa lista', dt: 'numa lista', dd: 'numa lista',
};
// os tipos de registo do evento «dados» (worker/src/lib/rasto.js:KINDS_DOS_DADOS), pela ordem em que se dizem
var DADOS_RASTO = [
  ['house', 'imóvel', 'imóveis'], ['contract', 'contrato', 'contratos'], ['tx', 'movimento', 'movimentos'],
  ['rec', 'planeado', 'planeados'], ['tpl', 'modelo', 'modelos'], ['visit', 'visita', 'visitas'],
  ['tenant', 'inquilino', 'inquilinos'], ['group', 'grupo', 'grupos'], ['profile', 'o perfil'], ['settings', 'as definições'],
];
// as três operações do evento «dados», pelo sinal no alvo e pela ordem em que se dizem
var OPERACOES_RASTO = [['+', 'Adicionou'], ['~', 'Editou'], ['-', 'Removeu']];

/* Um nome do rasto em HTML: em palavras quando um dicionário o conhece; o
   descritor cru e discreto quando não.
   Recebe: p — { txt, cru } (txt vazio quando não se sabe).
   Devolve: string HTML ('—' quando não há nada). */
function palavraRastoHtml(p) {
  if (p && p.txt) return esc(p.txt);
  return p && p.cru ? '<code class="rs-cru">' + esc(p.cru) + '</code>' : '—';
}
/* O ecrã de um evento em palavras: um separador da app, uma subpágina das
   Definições («Definições › Tema»), uma página da montra ou uma secção dela.
   Recebe: ecra — o ecrã guardado (string ou null).
   Devolve: { txt, cru, seccao } (seccao true numa secção da montra). */
function ecraRasto(ecra) {
  var e = String(ecra || '');
  if (!e) return { txt: '', cru: '' };
  if (e.charAt(0) === '#') return { txt: SECCOES_RASTO[e.slice(1)] ? '«' + SECCOES_RASTO[e.slice(1)] + '»' : '', cru: e, seccao: true };
  if (e.charAt(0) === '/') return { txt: PAGINAS_RASTO[e] || '', cru: e };
  var partes = e.split('/');
  if (partes[0] === 'settings' && partes.length > 1) {
    return { txt: SUBPAGINAS_RASTO[partes[1]] ? 'Definições › ' + SUBPAGINAS_RASTO[partes[1]] : '', cru: e };
  }
  return { txt: ECRAS_RASTO[e] || '', cru: e };
}
/* Uma janela em palavras, para ir depois de «janela»: as de nome próprio,
   a apresentação de um separador, ou a da ação que a abriu («de «Adicionar
   ou editar imóvel»»).
   Recebe: janela — o id guardado (string ou null).
   Devolve: { txt, cru }. */
function janelaRasto(janela) {
  var j = String(janela || '');
  if (!j) return { txt: '', cru: '' };
  if (JANELAS_RASTO[j]) return { txt: JANELAS_RASTO[j], cru: j };
  if (j.indexOf('apresentacao/') === 0) {
    var de = ECRAS_RASTO[j.slice(13)];
    return { txt: de ? 'da apresentação de ' + de : 'de uma apresentação', cru: j };
  }
  return { txt: ACOES_RASTO[j] ? 'de «' + ACOES_RASTO[j] + '»' : '', cru: j };
}
/* O destino de uma ligação em palavras: a app (entrar ou criar conta), os
   documentos, os guias, uma secção da montra, um email ou um telefone.
   Recebe: d — o que vem depois de «a:» (o host de fora, o caminho e as chaves).
   Devolve: o nome (texto), ou '' quando não se conhece. */
function ligacaoRasto(d) {
  d = String(d || '');
  if (d === 'mailto' || d === 'mailto:') return 'Enviar um email';
  if (d === 'tel' || d === 'tel:') return 'Telefonar';
  if (d.charAt(0) === '#') return SECCOES_RASTO[d.slice(1)] ? 'Ir à secção «' + SECCOES_RASTO[d.slice(1)] + '»' : '';
  var m = /^([a-z0-9.-]*)(\/[^?]*)?(?:\?(.*))?$/.exec(d);
  if (!m) return '';
  var host = m[1], caminho = m[2] || '/', chaves = (m[3] || '').split('&');
  if (/^(?:app|dev)\.rendorium\.com$/.test(host) && caminho === '/') return chaves.indexOf('criar') > -1 ? 'Criar conta' : 'Entrar na app';
  if (host && !/(?:^|\.)rendorium\.com$/.test(host)) return '';
  if (caminho.indexOf('/privacidade') === 0) return 'Política de Privacidade';
  if (caminho.indexOf('/termos') === 0) return 'Termos e Condições';
  // os guias: a lista e cada guia pelo nome do rasto (um guia que o dicionário ainda não conhece é «Um guia»)
  if (caminho === '/guias' || caminho === '/guias/') return PAGINAS_RASTO['/guias'];
  if (caminho.indexOf('/guias/') === 0) return PAGINAS_RASTO[caminho.replace(/\/$/, '')] || 'Um guia';
  if (caminho === '/' && !host) return chaves.indexOf('criar') > -1 ? 'Criar conta' : 'Início';
  return '';
}
/* Um descritor em palavras: se responde ao toque (um botão, uma ligação, um
   campo) e o nome dele como a app o escreve; ou o sítio onde se tocou, com a
   preposição («num cartão»). Nunca há texto da página para mostrar: o
   descritor não o leva.
   Recebe: alvo — o descritor guardado (string ou null).
   Devolve: { interativo: true|false|null, rotulo, sitio, exato, cru } —
   rotulo é o nome de um botão («Guardar»), sitio o de um sítio ou de um
   elemento genérico («num campo»), exato se o sítio se conhece pelo nome (e
   não pela família ou pela etiqueta), cru o descritor tal e qual. */
function alvoRasto(alvo) {
  var a = String(alvo || '');
  var r = { interativo: null, rotulo: '', sitio: '', exato: false, cru: a };
  if (!a) return r;
  if (a.indexOf('click:') === 0) { r.interativo = true; r.rotulo = ACOES_RASTO[a.slice(6)] || ''; r.cru = a.slice(6); return r; }
  if (a.indexOf('a:') === 0) { r.interativo = true; r.rotulo = ligacaoRasto(a.slice(2)); r.sitio = r.rotulo ? '' : 'numa ligação'; return r; }
  var m = /^([a-z][a-z0-9-]*)(?:([#.])(.+))?$/.exec(a);
  if (!m) return r;
  var tag = m[1], nome = m[3] || '';
  if (CAMPOS_RASTO[tag]) {
    r.interativo = true;
    if (BOTOES_RASTO[nome]) r.rotulo = BOTOES_RASTO[nome];
    else r.sitio = CAMPOS_RASTO[tag];
    return r;
  }
  r.interativo = false;
  if (BOTOES_RASTO[nome]) { r.interativo = true; r.rotulo = BOTOES_RASTO[nome]; return r; }
  if (nome && SITIOS_RASTO[nome]) { r.sitio = SITIOS_RASTO[nome]; r.exato = true; return r; }
  for (var i = 0; !r.sitio && nome && i < FAMILIAS_RASTO.length; i++) {
    if (nome.indexOf(FAMILIAS_RASTO[i][0]) === 0) r.sitio = FAMILIAS_RASTO[i][1];
  }
  if (!r.sitio) r.sitio = ETIQUETAS_RASTO[tag] || '';
  // a etiqueta sozinha diz tudo; uma família ou uma classe que não se conhece leva o descritor ao lado
  r.exato = !nome && !!r.sitio;
  return r;
}
/* Se um toque caiu num botão (ou noutra coisa que responde). O cliente
   decide: marca em-vao o que não respondia, e um toque sem sinal respondeu;
   só num toque repetido, que tapa o em-vao, decide o descritor.
   Recebe: e — o evento (tipo toque); a — o alvoRasto(e.alvo).
   Devolve: true/false. */
function toqueEmBotaoRasto(e, a) {
  if (e.sinal === 'em-vao') return false;
  if (e.sinal === 'repetido') return a.interativo === true;
  return true;
}
/* Onde, na janela, caiu um toque: só para os toques fora de botões.
   Recebe: e — o evento (x, y em permilagem; vw, vh em px).
   Devolve: string HTML ('' sem posição). */
function posicaoRastoHtml(e) {
  if (e.x == null || e.y == null) return '';
  return '<span class="sub n">a ' + Math.round(e.x / 10) + '% da esquerda e ' + Math.round(e.y / 10) + '% do cimo' +
    (e.vw && e.vh ? ' · janela ' + esc(e.vw) + '×' + esc(e.vh) : '') + '</span>';
}
/* Um toque em palavras. Num botão, o nome dele como a app o escreve, sem
   posição: «Tocou em «Guardar»». Fora de botões, o nome do sítio e a
   posição: «Tocou num cartão», a 51% da esquerda. O que o dicionário não
   conhece vai cru, discreto, ao lado.
   Recebe: e — o evento (tipo toque).
   Devolve: string HTML. */
function rastoToqueHtml(e) {
  var a = alvoRasto(e.alvo);
  var cru = '<code class="rs-cru">' + esc(a.cru) + '</code>';
  if (toqueEmBotaoRasto(e, a)) {
    if (a.rotulo) return '<span>Tocou em <span class="rs-rotulo">«' + esc(a.rotulo) + '»</span></span>';
    if (a.sitio) return '<span>Tocou ' + esc(a.sitio) + '</span>' + cru;
    return '<span>Tocou ' + (a.cru ? 'num botão' : 'sem alvo') + '</span>' + (a.cru ? cru : '');
  }
  if (a.sitio) return '<span>Tocou ' + esc(a.sitio) + '</span>' + (a.exato ? '' : cru) + posicaoRastoHtml(e);
  return '<span>Tocou ' + (a.cru ? 'em ' + cru : 'num sítio sem nome') + '</span>' + posicaoRastoHtml(e);
}
/* As contagens de um evento «dados», lidas do alvo («dados:house+1,tx-3»):
   só os tipos e as operações conhecidos.
   Recebe: alvo — o alvo guardado; soma (opcional) — um objeto a que somar.
   Devolve: { 'house+': 1, 'tx-': 3, … } (o objeto da soma, quando veio). */
function contagensRasto(alvo, soma) {
  var c = soma || {};
  var s = String(alvo || '');
  if (s.indexOf('dados:') !== 0) return c;
  s.slice(6).split(',').forEach(function (p) {
    var m = /^([a-z]+)([+~-])(\d{1,6})$/.exec(p);
    if (m) c[m[1] + m[2]] = (c[m[1] + m[2]] || 0) + Number(m[3]);
  });
  return c;
}
/* Uma lista em português: «a», «a e b», «a, b e c».
   Recebe: l — a lista de textos.
   Devolve: o texto. */
function juntarRasto(l) {
  return l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1];
}
/* As contagens como uma frase: «Adicionou 1 imóvel e 36 movimentos; editou
   2 contratos; removeu 3 movimentos», com os plurais certos.
   Recebe: c — as contagens (contagensRasto).
   Devolve: o texto ('' sem nada contado). */
function fraseDadosRasto(c) {
  var frases = [];
  OPERACOES_RASTO.forEach(function (op) {
    var partes = [];
    DADOS_RASTO.forEach(function (k) {
      var n = c[k[0] + op[0]];
      if (!n) return;
      partes.push(k.length === 2 ? k[1] : contadoRasto(n, k[1], k[2]));
    });
    if (partes.length) frases.push((frases.length ? op[1].toLowerCase() : op[1]) + ' ' + juntarRasto(partes));
  });
  return frases.join('; ');
}
/* O que se fez num evento, em palavras: o toque (rastoToqueHtml), o ecrã, a
   página e a secção que se abriram, as janelas, o guardar, os erros, e os
   registos que mudaram.
   Recebe: e — o evento.
   Devolve: string HTML. */
function rastoFezHtml(e) {
  var t = e.tipo;
  if (t === 'toque') return rastoToqueHtml(e);
  if (t === 'dados') {
    var f = fraseDadosRasto(contagensRasto(e.alvo));
    return f ? '<span class="rs-rotulo">' + esc(f) + '</span>' : '<code class="rs-cru">' + esc(e.alvo || '') + '</code>';
  }
  if (t === 'ecra') return '<span>Abriu o ecrã ' + palavraRastoHtml(ecraRasto(e.ecra)) + '</span>';
  if (t === 'pagina') return '<span>Abriu a página ' + palavraRastoHtml(ecraRasto(e.ecra)) + '</span>';
  if (t === 'secao') return '<span>Viu a secção ' + palavraRastoHtml(ecraRasto(e.ecra)) + '</span>';
  if (t === 'janela-abre' || t === 'janela-fecha') {
    return '<span>' + (t === 'janela-abre' ? 'Abriu' : 'Fechou') + ' a janela ' + palavraRastoHtml(janelaRasto(e.janela)) + '</span>';
  }
  if (t === 'guardar') return '<span>Guardou</span>';
  if (t === 'erro-campo') return '<span>Um campo deu erro ao guardar</span>' + (e.alvo ? '<code class="rs-cru">' + esc(e.alvo) + '</code>' : '');
  if (t === 'erro') return '<span>A app deu um erro</span>';
  return esc(TIPOS_RASTO[t] || t || '—');
}
/* Onde aconteceu um evento: o ecrã e, por cima dele, a janela.
   Recebe: e — o evento.
   Devolve: string HTML ('—' sem ecrã nem janela). */
function rastoOndeHtml(e) {
  var ec = e.tipo === 'secao' ? { txt: '', cru: '' } : ecraRasto(e.ecra);
  var j = janelaRasto(e.janela);
  var partes = [];
  if (ec.txt || ec.cru) partes.push(palavraRastoHtml(ec));
  if (j.txt || j.cru) partes.push('janela ' + palavraRastoHtml(j));
  return partes.length ? partes.join(' › ') : '—';
}
/* O alvo de uma linha do resumo por ecrã em palavras: o nome do botão, ou o
   sítio; o desconhecido cru.
   Recebe: alvo — o descritor.
   Devolve: string HTML. */
function rastoAlvoHtml(alvo) {
  var a = alvoRasto(alvo);
  if (a.rotulo) return '«' + esc(a.rotulo) + '»';
  if (a.sitio) return maiuscula(esc(a.sitio)) + (a.exato ? '' : ' <code class="rs-cru">' + esc(a.cru) + '</code>');
  return a.cru ? '<code class="rs-cru">' + esc(a.cru) + '</code>' : '—';
}
/* O topo de uma sessão: as páginas visitadas, pela ordem e sem repetir a
   mesma seguida («Visão geral › Imóveis › Contratos»), e os registos que
   mudaram nela, numa frase.
   Recebe: evs — os eventos da sessão, pela ordem em que aconteceram.
   Devolve: string HTML ('' quando não há nem uma coisa nem outra). */
function rastoSessaoResumoHtml(evs) {
  var paginas = [], ultima = null, soma = {};
  evs.forEach(function (e) {
    if (e.tipo === 'dados') { contagensRasto(e.alvo, soma); return; }
    if (e.tipo === 'secao' || !e.ecra) return;
    var p = ecraRasto(e.ecra);
    var chave = p.txt || p.cru;
    if (chave === ultima) return;
    ultima = chave;
    paginas.push(palavraRastoHtml(p));
  });
  var dados = fraseDadosRasto(soma);
  if (!paginas.length && !dados) return '';
  return '<div class="rs-sessao-resumo">' +
    (paginas.length ? '<p><span class="forte">Páginas visitadas:</span> ' + paginas.join(' › ') + '</p>' : '') +
    (dados ? '<p><span class="forte">Dados:</span> ' + esc(dados) + '</p>' : '') + '</div>';
}

/* O sinal de um id, ou null quando o id não é um dos cinco.
   Recebe: id — o id do sinal (string, como vem do servidor).
   Devolve: a entrada de SINAIS_RASTO, ou null. */
function sinalRasto(id) {
  for (var i = 0; i < SINAIS_RASTO.length; i++) if (SINAIS_RASTO[i].id === id) return SINAIS_RASTO[i];
  return null;
}
/* Quantos sinais há numa contagem por sinal.
   Recebe: sinais — {id: n} (pode faltar).
   Devolve: o total (número). */
function somaSinaisRasto(sinais) {
  return SINAIS_RASTO.reduce(function (s, x) { return s + (Number((sinais || {})[x.id]) || 0); }, 0);
}
/* Os selos dos sinais com a contagem, só os que aconteceram; o contorno e a
   letra levam a cor, para se lerem também quando o browser escurece o fundo.
   Recebe: sinais — {id: n}; vazio (opcional) — o HTML quando não há nenhum.
   Devolve: string HTML com os selos. */
function rastoSinaisHtml(sinais, vazio) {
  var selos = SINAIS_RASTO.filter(function (x) { return Number((sinais || {})[x.id]) > 0; }).map(function (x) {
    return '<span class="badge rs-s ' + x.tom + '">' + x.nomes + ' <b class="n">' + esc(numero(sinais[x.id])) + '</b></span>';
  });
  return selos.length ? '<span class="rs-sinais">' + selos.join('') + '</span>' : (vazio == null ? '<span class="sub">Nenhum</span>' : vazio);
}
/* As origens como selos: a app em cobalto, a montra em cinzento.
   Recebe: origens — lista de 'app' e 'montra'.
   Devolve: string HTML com os selos. */
function rastoOrigensHtml(origens) {
  return (origens || []).filter(Boolean).map(function (o) { return badge(o === 'app' ? 'ac' : '', esc(ORIGENS_RASTO[o] || o)); }).join(' ');
}
// um número com a palavra no singular ou no plural: 1 sessão, 3 sessões
// Recebe: n — o número; um — a palavra para 1; varios — a palavra para os outros.
// Devolve: o texto («1 sessão», «3 sessões»).
function contadoRasto(n, um, varios) { n = Number(n) || 0; return (n === 1 ? '1 ' + um : numero(n) + ' ' + varios); }
// a hora de um instante com os segundos: 16:58:07
// Recebe: t — o instante (ms).
// Devolve: o texto da hora.
function horaRasto(t) { var d = new Date(t); return hora(t) + ':' + dois(d.getSeconds()); }
// quanto durou uma sessão, como se diz: «menos de 1 s», «41 s», «12 min», «1 h 05 min»
// Recebe: ms — a duração em milissegundos.
// Devolve: o texto.
function duracaoRasto(ms) {
  ms = Math.max(0, Number(ms) || 0);
  if (ms < 1000) return 'menos de 1 s';
  if (ms < 3600000) return duracao(ms);
  var m = Math.round(ms / 60000);
  return Math.floor(m / 60) + ' h ' + dois(m % 60) + ' min';
}
// o período em dias, só os três que o servidor aceita (30 à falta de outro)
// Recebe: dias — o que veio (número ou texto).
// Devolve: 7, 30 ou 90.
function diasRasto(dias) { var n = Number(dias); return n === 7 || n === 90 ? n : 30; }

/* A porta do separador Rasto: com um alvo (o «Ver no rasto» da ficha, um
   alvo da tabela da auditoria) vai à vista Equipa filtrada, que é só do
   master; sem alvo, volta à vista que estava aberta — as Pessoas, à primeira.
   Recebe: alvo (opcional) — o alvo da auditoria.
   Devolve: nada — abre a vista. */
function verRastoEntrada(alvo) {
  if (eu.master && (alvo || rastoVista === 'equipa')) { verRasto(alvo); return; }
  if (rastoModo === 'ecras') verRastoResumo(rastoDias);
  else verRastoPessoas(rastoDias);
}
/* Troca de vista no Rasto (as abas do master).
   Recebe: v — 'pessoas' ou 'equipa'.
   Devolve: nada — abre a vista. */
function mudarVistaRasto(v) {
  rastoVista = v === 'equipa' && eu.master ? 'equipa' : 'pessoas';
  if (typeof scrollTo === 'function') scrollTo(0, 0);
  verRastoEntrada();
}
/* As abas do Rasto: Pessoas e Equipa. Só o master tem as duas; ao admin a
   vista Equipa não abre, e com uma só não há abas.
   Recebe: ativa — 'pessoas' ou 'equipa'.
   Devolve: string HTML com as abas ('' a quem só tem uma vista). */
function rastoAbasHtml(ativa) {
  if (!eu.master) return '';
  return '<div class="chips rs-abas" role="group" aria-label="Que rasto ver">' +
    chip('Pessoas', ativa === 'pessoas', comAcao('mudarVistaRasto', ['pessoas'])) +
    chip('Equipa', ativa === 'equipa', comAcao('mudarVistaRasto', ['equipa'])) + '</div>';
}
/* O cabeçalho da vista Pessoas, as abas e a barra dos filtros: por pessoa ou
   por ecrã, e o período (7, 30 ou 90 dias).
   Recebe: modo — 'lista' ou 'ecras'; dias — 7, 30 ou 90.
   Devolve: string HTML do topo. */
function rastoTopoHtml(modo, dias) {
  var periodo = [7, 30, 90].map(function (n) {
    return chip(n + ' dias', dias === n, comAcao(modo === 'ecras' ? 'verRastoResumo' : 'verRastoPessoas', [n]));
  }).join('');
  return cabecalho('Rasto', 'Cada toque na app e na montra, debaixo de um pseudónimo, para ver onde as pessoas se perdem. ' +
      'Só de quem aceitou; fica 90 dias.') + rastoAbasHtml('pessoas') +
    '<div class="card rs-barra">' +
    '<div class="chips" role="group" aria-label="Como ver">' +
    chip('Por pessoa', modo === 'lista', comAcao('verRastoPessoas', [dias])) +
    chip('Por ecrã', modo === 'ecras', comAcao('verRastoResumo', [dias])) + '</div>' +
    '<div class="chips" role="group" aria-label="Período">' + periodo + '</div></div>';
}
/* O que quer dizer cada sinal, numa secção que abre e fecha, por baixo das tabelas.
   Devolve: string HTML da legenda. */
function rastoLegendaHtml() {
  return '<details class="card rs-legenda"><summary><span class="st-seta" aria-hidden="true">' + ic('baixo', 'i-sm') + '</span>' +
    '<span class="forte">O que quer dizer cada sinal</span></summary><dl>' +
    SINAIS_RASTO.map(function (x) { return '<dt>' + badge('rs-s ' + x.tom, x.nomes) + '</dt><dd class="sub">' + maiuscula(x.diz) + '</dd>'; }).join('') +
    '</dl></details>';
}
/* O que mostrar quando o rasto falha: um 403 diz-se em palavras (o papel não
   abre este rasto), um 404 diz que a pessoa já não tem rasto, e o resto vai ao
   falha da casa com o Tentar outra vez certo.
   Recebe: e — o Error (com e.status); acao, args — o que o Tentar outra vez corre;
   volta (opcional) — o HTML do botão de voltar, para o 404.
   Devolve: nada — escreve no conteúdo. */
function falhaRasto(e, acao, args, volta) {
  if (e && e.status === 403) {
    el('conteudo').innerHTML = cabecalho('Rasto') + vazioHtml('Este rasto não abre ao teu papel.',
      'O rasto das pessoas é do master e do admin; o suporte vê o de quem escreveu um pedido, a partir desse pedido. ' +
      'A auditoria da equipa é só do master.', volta || '');
    return;
  }
  if (e && e.status === 404) {
    el('conteudo').innerHTML = cabecalho('Rasto') + vazioHtml('Esta pessoa já não tem rasto.',
      'O pseudónimo não existe: a conta foi apagada, ou os eventos passaram dos 90 dias.', volta || '');
    return;
  }
  falha(e, acao, args);
}

/* A vista Pessoas do Rasto, por pessoa: a lista dos pseudónimos do período,
   cada um com a última atividade, as sessões, os eventos, as origens e os
   sinais. Vazia, diz porquê — ninguém aceitou ainda, ou nada neste período —,
   e para o saber pergunta pelos 90 dias.
   Recebe: dias (opcional) — 7, 30 ou 90 (30 à falta de outro).
   Devolve: nada — redesenha o conteúdo. */
function verRastoPessoas(dias) {
  dias = diasRasto(dias);
  rastoDias = dias; rastoModo = 'lista'; rastoVista = 'pessoas';
  nav('rasto');
  var vez = ++rastoVez;
  var topo = rastoTopoHtml('lista', dias);
  el('conteudo').innerHTML = topo + esperaHtml('A ler o rasto das pessoas.');
  pedir('/api/equipa/rasto/pessoas?dias=' + dias).then(function (d) {
    var pessoas = d.pessoas || [];
    if (pessoas.length || dias === 90) return { pessoas: pessoas, noventa: pessoas.length };
    // vazio num período curto: os 90 dias dizem se ninguém aceitou ainda ou se foi só este período
    return pedir('/api/equipa/rasto/pessoas?dias=90').then(function (d90) { return { pessoas: pessoas, noventa: (d90.pessoas || []).length }; },
      function () { return { pessoas: pessoas, noventa: null }; });
  }).then(function (r) {
    if (vez !== rastoVez || seccao !== 'rasto') return;
    rastoPessoasVistas = r.pessoas;
    if (!r.pessoas.length) {
      var noventa = '<button type="button" class="btn sm"' + comAcao('verRastoPessoas', [90]) + '>Ver os 90 dias</button>';
      el('conteudo').innerHTML = topo + (r.noventa
        ? vazioHtml('Ninguém nos últimos ' + dias + ' dias.', 'Há rasto mais antigo: ' + contadoRasto(r.noventa, 'pessoa', 'pessoas') + ' nos últimos 90 dias.', noventa)
        : r.noventa === null
          ? vazioHtml('Ninguém nos últimos ' + dias + ' dias.', 'Ou ninguém aceitou o rasto ainda, ou não houve atividade neste período.', noventa)
          : vazioHtml('Ainda não há rasto de ninguém.', 'Ninguém aceitou o rasto ainda, na montra ou na app: quando alguém aceitar e tocar em alguma coisa, aparece aqui.' +
              ' Os eventos ficam 90 dias, e em produção as contas de teste ficam de fora.'));
      return;
    }
    el('conteudo').innerHTML = topo + rastoPessoasHtml(r.pessoas, rastoOrdem) + rastoLegendaHtml();
  }).catch(function (e) { if (vez === rastoVez) falhaRasto(e, 'verRastoPessoas', [dias]); });
}
/* Muda a ordem da lista das pessoas sem voltar à rede.
   Recebe: ordem — 'recentes' ou 'sinais'.
   Devolve: nada — repinta a lista. */
function ordenarRasto(ordem) {
  rastoOrdem = ordem === 'sinais' ? 'sinais' : 'recentes';
  if (!rastoPessoasVistas || !rastoPessoasVistas.length || seccao !== 'rasto' || rastoModo !== 'lista') return;
  el('conteudo').innerHTML = rastoTopoHtml('lista', rastoDias) + rastoPessoasHtml(rastoPessoasVistas, rastoOrdem) + rastoLegendaHtml();
}
/* O cartão da lista das pessoas: quantas são e quantas tiveram sinais, a
   ordem (as mais recentes, como vêm do servidor, ou as com mais sinais
   primeiro) e a tabela, uma linha por pseudónimo — o pid abre a linha do tempo.
   Recebe: pessoas — a lista do servidor; ordem — 'recentes' ou 'sinais'.
   Devolve: string HTML do cartão. */
function rastoPessoasHtml(pessoas, ordem) {
  var lista = pessoas.slice();
  if (ordem === 'sinais') {
    lista.sort(function (a, b) { return somaSinaisRasto(b.sinais) - somaSinaisRasto(a.sinais) || (b.ultimo || 0) - (a.ultimo || 0); });
  }
  var comSinais = pessoas.filter(function (p) { return somaSinaisRasto(p.sinais) > 0; }).length;
  var linhas = lista.map(function (p) {
    return '<tr><td data-rot="Pessoa"><span class="rs-pessoa-id">' +
      '<button type="button" class="ligacao rs-pid"' + comAcao('verRastoPessoa', [p.pid]) + '>' + esc(p.pid) + '</button>' +
      (p.teste ? badge('wa', 'Conta de teste') : '') + (p.conta ? '' : badge('', 'Sem conta')) + '</span></td>' +
      '<td class="n nw" data-rot="Última atividade">' + quando(p.ultimo) + '</td>' +
      '<td class="r n" data-rot="Sessões">' + esc(numero(p.sessoes || 0)) + '</td>' +
      '<td class="r n" data-rot="Eventos">' + esc(numero(p.eventos || 0)) + '</td>' +
      '<td class="nw" data-rot="Origens">' + (rastoOrigensHtml(p.origens) || '—') + '</td>' +
      '<td data-rot="Sinais">' + rastoSinaisHtml(p.sinais) + '</td></tr>';
  }).join('');
  return '<section class="card" id="rastoLista" aria-label="Pessoas com rasto"><div class="card-cab"><div class="card-cab-txt">' +
    '<h2 class="card-tit">' + contadoRasto(pessoas.length, 'pessoa', 'pessoas') + '</h2>' +
    '<p class="sub n">' + (comSinais ? contadoRasto(comSinais, 'pessoa com sinais de se ter perdido', 'pessoas com sinais de se terem perdido')
      : 'Ninguém com sinais de se ter perdido') + (pessoas.length >= 200 ? ' · as 200 mais recentes' : '') + '</p></div>' +
    '<div class="chips" role="group" aria-label="Ordem">' +
    chip('Mais recentes', ordem !== 'sinais', comAcao('ordenarRasto', ['recentes'])) +
    chip('Mais sinais', ordem === 'sinais', comAcao('ordenarRasto', ['sinais'])) + '</div></div>' +
    '<div class="tb-rola"><table class="tb empilha rs-tb"><thead><tr><th>Pessoa</th><th>Última atividade</th><th class="r">Sessões</th>' +
    '<th class="r">Eventos</th><th>Origens</th><th>Sinais</th></tr></thead><tbody>' + linhas + '</tbody></table></div></section>';
}

/* A vista Pessoas do Rasto, por ecrã: o resumo de onde a interface confunde
   mais gente — cada ecrã e alvo com sinais, um número por sinal, o total e
   quantas pessoas, do total maior para o menor.
   Recebe: dias (opcional) — 7, 30 ou 90 (30 à falta de outro).
   Devolve: nada — redesenha o conteúdo. */
function verRastoResumo(dias) {
  dias = diasRasto(dias);
  rastoDias = dias; rastoModo = 'ecras'; rastoVista = 'pessoas';
  nav('rasto');
  var vez = ++rastoVez;
  var topo = rastoTopoHtml('ecras', dias);
  el('conteudo').innerHTML = topo + esperaHtml('A juntar os sinais por ecrã.');
  pedir('/api/equipa/rasto/resumo?dias=' + dias).then(function (d) {
    if (vez !== rastoVez || seccao !== 'rasto') return;
    var linhas = (d.linhas || []).slice().sort(function (a, b) { return (b.total || 0) - (a.total || 0); });
    el('conteudo').innerHTML = topo + (linhas.length ? rastoResumoHtml(linhas) + rastoLegendaHtml()
      : vazioHtml('Nenhum sinal nos últimos ' + dias + ' dias.', 'Quando alguém se perder — um toque em vão, um vai-e-volta, uma desistência —, o ecrã e o alvo aparecem aqui.' +
          (dias < 90 ? ' Experimenta um período maior.' : ' Só entra quem aceitou o rasto.'),
          dias < 90 ? '<button type="button" class="btn sm"' + comAcao('verRastoResumo', [90]) + '>Ver os 90 dias</button>' : ''));
  }).catch(function (e) { if (vez === rastoVez) falhaRasto(e, 'verRastoResumo', [dias]); });
}
/* A tabela do resumo por ecrã: ecrã, alvo, um número por sinal, o total e as pessoas.
   Recebe: linhas — as do servidor, já ordenadas pelo total.
   Devolve: string HTML do cartão. */
function rastoResumoHtml(linhas) {
  var corpo = linhas.map(function (l) {
    var s = l.sinais || {};
    return '<tr><td data-rot="Ecrã">' + palavraRastoHtml(ecraRasto(l.ecra)) + '</td>' +
      '<td data-rot="Alvo">' + rastoAlvoHtml(l.alvo) + '</td>' +
      SINAIS_RASTO.map(function (x) {
        var n = Number(s[x.id]) || 0;
        return '<td class="r n' + (n ? ' rs-n ' + x.tom : ' sub') + '" data-rot="' + x.nomes + '">' + (n ? esc(numero(n)) : '—') + '</td>';
      }).join('') +
      '<td class="r n forte" data-rot="Total">' + esc(numero(l.total || 0)) + '</td>' +
      '<td class="r n" data-rot="Pessoas">' + esc(numero(l.pessoas || 0)) + '</td></tr>';
  }).join('');
  return '<section class="card" aria-label="Sinais por ecrã"><div class="card-cab"><div class="card-cab-txt">' +
    '<h2 class="card-tit">Onde as pessoas se perdem</h2>' +
    '<p class="sub">Cada ecrã e o sítio onde se tocou, do que juntou mais sinais para o que juntou menos' +
    (linhas.length >= 100 ? ' (os 100 primeiros)' : '') + '.</p></div></div>' +
    '<div class="tb-rola"><table class="tb empilha rs-tb"><thead><tr><th>Ecrã</th><th>Alvo</th>' +
    SINAIS_RASTO.map(function (x) { return '<th class="r"><abbr title="' + x.nomes + '">' + x.curto + '</abbr></th>'; }).join('') +
    '<th class="r">Total</th><th class="r">Pessoas</th></tr></thead><tbody>' + corpo + '</tbody></table></div></section>';
}

/* A linha do tempo de uma pessoa: o pseudónimo, as contagens, e uma secção
   por sessão (a mais recente primeiro, e aberta; as outras fechadas), com
   os eventos também do mais recente para o mais antigo. Quem chega de um pedido (o
   suporte também) volta ao pedido e não tem a lista nem a ida à ficha; quem
   chega da ficha volta à ficha.
   Recebe: pid — o pseudónimo (string); voltaTipo (opcional) — 'pedido' ou
   'conta'; voltaId (opcional) — o id do pedido ou da conta de onde se veio.
   Devolve: nada — redesenha o conteúdo. */
function verRastoPessoa(pid, voltaTipo, voltaId) {
  voltaTipo = voltaTipo === 'pedido' || voltaTipo === 'conta' ? voltaTipo : '';
  if (voltaTipo !== 'pedido') nav('rasto');
  if (typeof scrollTo === 'function') scrollTo(0, 0);
  var volta = voltaTipo === 'pedido'
    ? '<button type="button" class="btn sm ghost rs-volta"' + comAcao('verPedido', [voltaId]) + '>' + ic('voltar') + 'Voltar ao pedido</button>'
    : voltaTipo === 'conta'
      ? '<button type="button" class="btn sm ghost rs-volta"' + comAcao('verPessoa', [voltaId]) + '>' + ic('voltar') + 'Voltar à ficha</button>'
      : '<button type="button" class="btn sm ghost rs-volta"' + comAcao('ir', ['rasto']) + '>' + ic('voltar') + 'Voltar às pessoas</button>';
  var vez = ++rastoVez, secAberta = seccao;
  el('conteudo').innerHTML = volta + esperaHtml('A ler o rasto de ' + esc(pid) + '.');
  pedir('/api/equipa/rasto/pessoa/' + encodeURIComponent(pid)).then(function (d) {
    if (vez !== rastoVez || seccao !== secAberta) return;
    el('conteudo').innerHTML = volta + rastoPessoaHtml(d, voltaTipo);
  }).catch(function (e) { if (vez === rastoVez) falhaRasto(e, 'verRastoPessoa', [pid, voltaTipo, voltaId], volta); });
}
/* O HTML da linha do tempo de uma pessoa: o cabeçalho (o pid, se tem conta,
   se é de teste, a ida à ficha a quem abre as Pessoas), as contagens dos
   sinais e as sessões, com a passagem da montra para a app entre elas dita
   numa linha.
   Recebe: d — a resposta do servidor ({pid, userId, teste, sessoes}); voltaTipo —
   de onde se veio ('pedido' tira a ida à ficha).
   Devolve: string HTML. */
function rastoPessoaHtml(d, voltaTipo) {
  var sessoes = (d.sessoes || []).filter(function (s) { return s && (s.eventos || []).length; })
    .sort(function (a, b) { return inicioRasto(b) - inicioRasto(a); });
  var todos = [], contas = {};
  sessoes.forEach(function (s) { todos = todos.concat(s.eventos); });
  todos.forEach(function (ev) { if (sinalRasto(ev.sinal)) contas[ev.sinal] = (contas[ev.sinal] || 0) + 1; });
  var ficha = d.userId && veRastoTodos && voltaTipo !== 'pedido' && eu.cats.indexOf('user') > -1
    ? '<button type="button" class="btn"' + comAcao('verPessoa', [d.userId]) + '>Abrir a ficha</button>' : '';
  var marcas = (d.userId ? badge('ok', 'Com conta') : badge('', 'Só montra, sem conta')) + (d.teste ? badge('wa', 'Conta de teste') : '');
  var cab = cabecalho('<span class="rs-pid">' + esc(d.pid) + '</span>',
    '<span class="n">' + contadoRasto(sessoes.length, 'sessão', 'sessões') + ' · ' + contadoRasto(todos.length, 'evento', 'eventos') +
    (sessoes.length ? ' · de ' + data(inicioRasto(sessoes[sessoes.length - 1])) + ' a ' + data(fimRasto(sessoes[0])) : '') + '</span>', ficha);
  document.title = d.pid + ' · Rendorium Equipa';
  var resumo = '<div class="card rs-barra"><span class="chips">' + marcas + '</span>' +
    rastoSinaisHtml(contas, '<span class="sub">Nenhum sinal de se ter perdido.</span>') + '</div>';
  if (!sessoes.length) {
    return cab + resumo + vazioHtml('Ainda sem eventos.', 'O pseudónimo existe, mas não há toques guardados: ou não tocou em nada desde que aceitou, ou passaram os 90 dias.');
  }
  var html = sessoes.map(function (s, i) {
    var entre = '';
    var antes = sessoes[i + 1];
    if (antes) {
      var de = ultimaOrigemRasto(antes), para = (s.eventos[0] || {}).origem;
      if (de && para && de !== para) {
        entre = '<p class="rs-passa-entre">' + ic('seta', 'i-sm') + '<span>Passou ' + passagemRasto(de, para) + ', ' +
          duracaoRasto(inicioRasto(s) - fimRasto(antes)) + ' depois.</span></p>';
      }
    }
    return rastoSessaoHtml(s, i === 0) + entre;
  }).join('');
  return cab + resumo + '<div class="rs-sessoes">' + html + '</div>' + rastoLegendaHtml();
}
// quando a sessão começou: o do servidor, ou o primeiro evento
// Recebe: s — a sessão. Devolve: o instante (ms).
function inicioRasto(s) { return s.inicio || Math.min.apply(null, s.eventos.map(function (e) { return e.at || 0; })); }
// quando a sessão acabou: o do servidor, ou o último evento
// Recebe: s — a sessão. Devolve: o instante (ms).
function fimRasto(s) { return s.fim || Math.max.apply(null, s.eventos.map(function (e) { return e.at || 0; })); }
// a origem do último evento de uma sessão
// Recebe: s — a sessão. Devolve: 'app', 'montra' ou ''.
function ultimaOrigemRasto(s) {
  var evs = eventosRasto(s);
  return evs.length ? evs[evs.length - 1].origem || '' : '';
}
// os eventos de uma sessão pela ordem em que aconteceram
// Recebe: s — a sessão. Devolve: uma cópia ordenada dos eventos.
function eventosRasto(s) { return (s.eventos || []).slice().sort(function (a, b) { return (a.at || 0) - (b.at || 0); }); }
// a passagem de uma origem para outra, dita: «da montra para a app»
// Recebe: de, para — 'app' ou 'montra'. Devolve: o texto.
function passagemRasto(de, para) {
  var nome = function (o) { return o === 'app' ? 'a app' : o === 'montra' ? 'a montra' : 'o sítio «' + esc(o) + '»'; };
  return (de === 'app' || de === 'montra' ? 'd' + nome(de) : 'de ' + nome(de)) + ' para ' + nome(para);
}
/* Uma sessão da linha do tempo: uma secção que abre e fecha, com o início,
   a duração, as origens, quantos eventos e quantos sinais; aberta, as
   páginas visitadas e os registos que mudou (rastoSessaoResumoHtml) e a
   tabela dos eventos em palavras (o que fez e onde), do mais recente para o
   mais antigo, como as sessões, com a linha de cada
   sinal marcada no contorno e na letra, e a passagem de uma origem para a
   outra dita numa linha.
   Recebe: s — a sessão ({sessao, inicio, fim, origens, eventos}); aberta — se abre já aberta.
   Devolve: string HTML. */
function rastoSessaoHtml(s, aberta) {
  var evs = eventosRasto(s);
  var origens = s.origens && s.origens.length ? s.origens : evs.reduce(function (l, e) { if (e.origem && l.indexOf(e.origem) < 0) l.push(e.origem); return l; }, []);
  var nSinais = evs.filter(function (e) { return sinalRasto(e.sinal); }).length;
  // monta-se pela ordem do tempo (a passagem fica entre os dois eventos onde a
  // origem mudou) e lê-se ao contrário: o mais recente em cima, como as sessões
  var linhas = [], anterior = '';
  evs.forEach(function (e) {
    if (anterior && e.origem && e.origem !== anterior) {
      linhas.push('<tr class="rs-passa"><td colspan="5">' + ic('seta', 'i-sm') + 'Passou ' + passagemRasto(anterior, e.origem) + '</td></tr>');
    }
    if (e.origem) anterior = e.origem;
    var sn = sinalRasto(e.sinal);
    linhas.push('<tr' + (sn ? ' class="rs-sinal ' + sn.tom + '"' : '') + '>' +
      '<td class="n nw" data-rot="Hora">' + horaRasto(e.at) + '</td>' +
      '<td data-rot="Origem">' + rastoOrigensHtml([e.origem]) + '</td>' +
      '<td data-rot="O que fez"><span class="rs-alvo-bloco">' + rastoFezHtml(e) + '</span></td>' +
      '<td data-rot="Onde">' + rastoOndeHtml(e) + '</td>' +
      '<td data-rot="Sinal">' + (sn ? '<span class="badge rs-s ' + sn.tom + '">' + sn.nome + '</span>' : '<span class="sub">—</span>') + '</td></tr>');
  });
  return '<details class="card rs-sessao"' + (aberta ? ' open' : '') + '>' +
    '<summary><span class="st-seta" aria-hidden="true">' + ic('baixo', 'i-sm') + '</span>' +
    '<span class="forte n">' + data(inicioRasto(s)) + '</span>' +
    '<span class="sub n">' + duracaoRasto(fimRasto(s) - inicioRasto(s)) + ' · ' + contadoRasto(evs.length, 'evento', 'eventos') + '</span>' +
    '<span class="rs-sessao-selos">' + rastoOrigensHtml(origens) +
    (nSinais ? '<span class="badge rs-s wa">' + contadoRasto(nSinais, 'sinal', 'sinais') + '</span>' : '') + '</span></summary>' +
    rastoSessaoResumoHtml(evs) +
    '<div class="tb-rola"><table class="tb empilha rs-tb rs-ev"><thead><tr><th>Hora</th><th>Origem</th><th>O que fez</th><th>Onde</th>' +
    '<th>Sinal</th></tr></thead><tbody>' + linhas.reverse().join('') + '</tbody></table></div></details>';
}

/* O «Ver o rasto» no detalhe de um pedido: pergunta ao servidor o pseudónimo
   de quem o escreveu (só o dá a quem pode ver o pedido) e, se houver, põe o
   botão que abre a linha do tempo dessa pessoa, a voltar ao pedido. Sem pid
   (não aceitou o rasto) não aparece nada; um erro fica calado.
   Recebe: id — o id do pedido (string).
   Devolve: nada — preenche o pedidoRasto. */
function rastoDoPedido(id) {
  if (!veRastoDoPedido) return;
  pedir('/api/equipa/rasto/ticket/' + encodeURIComponent(id)).then(function (d) {
    var sitio = el('pedidoRasto');
    if (!sitio || pedidoAberto !== id || !d || !d.pid) return;
    sitio.innerHTML = '<button type="button" class="btn sm"' + comAcao('verRastoPessoa', [d.pid, 'pedido', id]) + '>Ver o rasto</button>' +
      '<span class="sub n rs-pid">' + esc(d.pid) + '</span>';
  }).catch(function () {});
}
/* O rasto da pessoa na ficha (master e admin): o pseudónimo da conta e o
   botão que abre a linha do tempo dela, ao lado do «Ver no rasto» da
   auditoria. Sem pid (não aceitou o rasto) não aparece nada; um erro fica calado.
   Recebe: id — o id da conta (string).
   Devolve: nada — preenche o fichaRasto. */
function rastoDaConta(id) {
  pedir('/api/equipa/rasto/conta/' + encodeURIComponent(id)).then(function (d) {
    var sitio = el('fichaRasto');
    if (!sitio || !fichaVista || fichaVista.id !== id || !d || !d.pid) return;
    sitio.innerHTML = '<button type="button" class="btn"' + comAcao('verRastoPessoa', [d.pid, 'conta', id]) + '>' +
      'Ver o rasto da pessoa <span class="sub n rs-pid">' + esc(d.pid) + '</span></button>';
  }).catch(function () {});
}

/* ------------------- a equipa e as chaves de acesso (KAN-514) ------------------- */

// a última resposta da Equipa (os membros, os cargos deste back office), para as janelas
var equipaVista = null;

/* O nome de quem está numa janela: o nome do membro a negrito, escapado.
   Recebe: m — o membro (com nome).
   Devolve: o HTML. */
function nomeDoMembro(m) { return '<b>' + esc(m && m.nome ? m.nome : 'Este membro') + '</b>'; }

/* Uma chave de acesso numa lista: o aparelho, quando foi criada e a última
   entrada, como nasceu (o convite de quem, a recuperação), e o botão de a
   remover (a ação e os valores vêm de quem chama).
   Recebe: k — a chave ({id, aparelho, criada, usada, como}); acao — o nome da ação
   de remover; args — os valores dela; marca (opcional) — o HTML de um selo.
   Devolve: o HTML da linha. */
function linhaDaChave(k, acao, args, marca) {
  return '<div class="chave-linha"><span class="chave-txt"><span class="forte quebra">' + ic('chave', 'i-sm') + ' ' + esc(k.aparelho || 'Chave de acesso') + '</span>' +
    '<span class="sub n">Criada a ' + dia(k.criada) + (k.como ? ' ' + esc(k.como) : '') + ' · ' + (k.usada ? 'última entrada ' + idade(k.usada) : 'ainda sem entradas') + '</span></span>' +
    (marca || '') + '<button type="button" class="btn sm texto-perigo"' + comAcao(acao, args) + '>Remover</button></div>';
}

/* «A tua chave de acesso»: as chaves de quem está, o botão de adicionar uma
   e o de remover cada uma (nunca a única forma de entrar). Quem entra pelo
   Discord e é master cria aqui a primeira, e com ela o seu membro da equipa
   (o arranque); os outros pedem um convite ao master. Num aparelho sem chaves
   de acesso (o WebView da APK) diz onde se cria.
   Devolve: nada — pinta a secção. */
function verChave() {
  aCarregar('A ler as tuas chaves de acesso.');
  pedir('/api/equipa/chaves').then(function (d) {
    var chaves = d.chaves || [];
    var podeAdicionar = d.podeCriar && chavesNoAparelho();
    var cab = cabecalho('A tua chave de acesso', 'Entras no back office com o desbloqueio do teu aparelho: a impressão digital, o rosto ou o PIN.',
      podeAdicionar ? '<button type="button" class="btn primary"' + comAcao('adicionarChave') + '>' + ic('mais') + 'Adicionar uma chave de acesso</button>' : '');
    var aviso = '';
    if (!chavesNoAparelho()) aviso = '<p class="chave-aviso">Este ecrã não tem chaves de acesso. Abre o back office no browser ou na app instalada para criares uma.</p>';
    else if (!d.membro && d.podeCriar) aviso = '<p class="chave-aviso">Ainda entras pelo Discord. Com a tua chave de acesso passas a entrar sem ele, e os cargos da equipa passam a viver aqui, na secção Equipa.</p>';
    else if (!d.podeCriar) aviso = '<p class="chave-aviso">Ainda não és membro da equipa no back office. Pede um convite ao master.</p>';
    var lista = chaves.length
      ? chaves.map(function (k) {
        return linhaDaChave(k, 'removerMinhaChave', [k.id, k.aparelho || ''], k.id === d.chaveDaSessao ? badge('ac', 'Esta sessão') : '');
      }).join('')
      : '<div class="card-pe">' + vazioHtml('Ainda não tens chaves de acesso.', d.podeCriar ? 'Adiciona uma neste aparelho.' : '') + '</div>';
    el('conteudo').innerHTML = cab + aviso + '<section class="card" aria-labelledby="titChaves"><div class="card-cab"><div class="card-cab-txt">' +
      '<h2 id="titChaves" class="card-tit">As tuas chaves</h2><p class="sub">Uma por aparelho. Remove a de um aparelho que já não usas.</p></div></div>' +
      lista + '</section>';
  }).catch(falha);
}

/* Adiciona uma chave de acesso neste aparelho: pede as opções ao servidor,
   cria a chave com o navigator.credentials e manda a resposta, que o
   servidor confere.
   Devolve: nada — avisa e volta a pintar a secção. */
function adicionarChave() {
  enviar('/api/equipa/chaves/opcoes').then(function (j) { return criarChaveNoAparelho(j.opcoes); })
    .then(function (r) { return enviar('/api/equipa/chaves', { resposta: r }); })
    .then(function () { avisar('Chave de acesso adicionada.'); if (seccao === 'chave') verChave(); })
    .catch(function (e) { avisar(erroDaChave(e), 'erro'); });
}

/* Remove uma chave tua, depois de o confirmar na janela. O servidor recusa a
   única forma de entrar.
   Recebe: id — o id da chave; aparelho — o nome dela, para a janela.
   Devolve: nada — abre a janela. */
function removerMinhaChave(id, aparelho) {
  formulario('Remover esta chave de acesso?', [], function () {
    return enviar('/api/equipa/chaves/' + encodeURIComponent(id) + '/remover').then(function () {
      avisar('Chave de acesso removida.');
      verChave();
    });
  }, { texto: 'Deixas de entrar com <b>' + esc(aparelho || 'esta chave') + '</b>. Se entraste com ela, a sessão termina.', botao: 'Remover', perigo: true });
}

/* A secção Equipa, só do master: quem entra no back office, com que cargos e
   com que chaves; o Convidar, e em cada membro mudar os cargos, convidar
   outra vez (a recuperação de quem não é master) e remover. Diz quando a
   recuperação por email do master não está configurada.
   Devolve: nada — pinta a secção. */
function verEquipa() {
  aCarregar('A ler a equipa.');
  pedir('/api/equipa/membros').then(function (d) {
    equipaVista = d;
    var cab = cabecalho('Equipa', 'Quem entra no back office, com que cargos e com que chaves de acesso. Só tu, o master, mexes aqui.',
      '<button type="button" class="btn primary"' + comAcao('convidarMembro') + '>' + ic('mais') + 'Convidar</button>');
    var rec = d.recuperacao ? '' : '<p class="chave-aviso">A recuperação por email não está configurada. Sem ela, quem perder todas as chaves de acesso só volta a entrar pelo Discord. Falta o segredo EQUIPA_RECUPERACAO_EMAIL no GitHub.</p>';
    var membros = d.membros || [];
    el('conteudo').innerHTML = cab + rec + (!membros.length
      ? vazioHtml('Ainda não há ninguém na equipa do back office.', 'Cria a tua chave de acesso em «A tua chave de acesso», e convida os outros aqui.')
      : membros.map(function (m) { return cartaoDoMembro(m, d.eu); }).join(''));
  }).catch(falha);
}

/* O cartão de um membro: o nome, os cargos, os selos (tu, Discord, convite
   por usar), as chaves e as ações.
   Recebe: m — o membro (de /api/equipa/membros); euId — o id do membro de quem está.
   Devolve: o HTML do cartão. */
function cartaoDoMembro(m, euId) {
  var selos = (m.papeis || []).map(function (p) { return badge('ac', esc(p)); }).join('') +
    (m.id === euId ? badge('', 'Tu') : '') + (m.discord ? badge('', 'Discord') : '') +
    (m.convite ? badge('wa', 'Convite por usar até ' + data(m.convite.expira)) : '');
  var chaves = (m.chaves || []).length
    ? m.chaves.map(function (k) { return linhaDaChave(k, 'removerChaveDoMembro', [m.id, k.id, k.aparelho || '']); }).join('')
    : '<p class="sub card-pe">Ainda sem chaves de acesso.</p>';
  return '<section class="card membro-cartao" aria-label="' + esc(m.nome) + '"><div class="card-cab"><div class="card-cab-txt">' +
    '<h2 class="card-tit">' + esc(m.nome) + '</h2><div class="chips">' + selos + '</div></div></div>' + chaves +
    '<div class="card-nota chips"><button type="button" class="btn sm"' + comAcao('mudarCargos', [m.id]) + '>Mudar os cargos</button>' +
    '<button type="button" class="btn sm"' + comAcao('convidarOutraVez', [m.id]) + '>Convidar outra vez</button>' +
    '<button type="button" class="btn sm texto-perigo"' + comAcao('removerMembro', [m.id]) + '>Remover</button></div></section>';
}

/* O membro da última Equipa pintada, pelo id.
   Recebe: id.
   Devolve: o membro, ou null. */
function membroVisto(id) {
  var l = (equipaVista && equipaVista.membros) || [];
  for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i];
  return null;
}

/* Mostra a ligação de um convite, uma vez, para o master a copiar e mandar.
   Recebe: nome — a quem é; ligacao — o URL; expira — até quando vale (ms).
   Devolve: nada — abre a janela. */
function mostrarLigacao(nome, ligacao, expira) {
  formulario('Ligação do convite', [], function () { return copiarTexto(ligacao); }, {
    texto: 'Manda esta ligação a <b>' + esc(nome) + '</b>. Vale até ' + data(expira) + ' e serve uma vez: cria a chave de acesso e entra. Só a vês agora.' +
      '<span class="ligacao-convite">' + esc(ligacao) + '</span>',
    botao: 'Copiar a ligação', cancelar: 'Fechar',
  });
}

/* Copia um texto para a área de transferência e diz que copiou.
   Recebe: t — o texto.
   Devolve: promessa que rejeita quando o browser não deixa (o erro fica na janela). */
function copiarTexto(t) {
  if (!navigator.clipboard || !navigator.clipboard.writeText) return Promise.reject(new Error('Este browser não deixa copiar: seleciona a ligação e copia-a à mão.'));
  return navigator.clipboard.writeText(t).then(function () { avisar('Ligação copiada.'); });
}

/* Convidar alguém para a equipa: o nome e os cargos (os deste back office),
   e a ligação para copiar.
   Devolve: nada — abre a janela. */
function convidarMembro() {
  var cargos = (equipaVista && equipaVista.cargos) || [];
  formulario('Convidar para a equipa', [
    { nome: 'nome', rotulo: 'Nome', exemplo: 'Ex: Ana Costa', max: 80 },
    { nome: 'cargos', rotulo: 'Cargos', tipo: 'cargos', opcoes: cargos, marcados: [] },
  ], function (v) {
    return enviar('/api/equipa/membros', { nome: v.nome, cargos: v.cargos }).then(function (r) {
      verEquipa();
      setTimeout(function () { mostrarLigacao(r.membro.nome, r.ligacao, r.expira); }, 0);
    });
  }, { texto: 'A ligação vale 24 horas e serve uma vez. Quem a abre cria a chave de acesso dele e entra com estes cargos.', botao: 'Criar o convite' });
}

/* Um convite novo para quem já é membro (perdeu as chaves, ou o primeiro
   expirou): os convites por usar deixam de servir.
   Recebe: id — o membro.
   Devolve: nada — abre a janela. */
function convidarOutraVez(id) {
  var m = membroVisto(id);
  formulario('Convidar outra vez?', [], function () {
    return enviar('/api/equipa/membros/' + id + '/convite').then(function (r) {
      verEquipa();
      setTimeout(function () { mostrarLigacao(m ? m.nome : '', r.ligacao, r.expira); }, 0);
    });
  }, { texto: 'Cria uma ligação nova para ' + nomeDoMembro(m) + ' criar uma chave de acesso. As chaves que já tem continuam a funcionar.', botao: 'Criar o convite' });
}

/* Muda os cargos de um membro, com o motivo. O último master não perde o cargo.
   Recebe: id — o membro.
   Devolve: nada — abre a janela. */
function mudarCargos(id) {
  var m = membroVisto(id);
  formulario('Mudar os cargos', [
    { nome: 'cargos', rotulo: 'Cargos', tipo: 'cargos', opcoes: (equipaVista && equipaVista.cargos) || [], marcados: m ? m.papeis : [] },
    CAMPO_MOTIVO,
  ], function (v) {
    return enviar('/api/equipa/membros/' + id + '/cargos', { cargos: v.cargos, motivo: v.motivo }).then(function () {
      avisar('Cargos mudados. As sessões abertas seguem-nos no pedido seguinte.');
      verEquipa();
    });
  }, { texto: 'Os cargos de ' + nomeDoMembro(m) + ' neste back office.', botao: 'Mudar' });
}

/* Remove um membro da equipa, com o motivo: as sessões terminam e as chaves
   saem. O último master não se remove.
   Recebe: id — o membro.
   Devolve: nada — abre a janela. */
function removerMembro(id) {
  var m = membroVisto(id);
  formulario('Remover da equipa?', [CAMPO_MOTIVO], function (v) {
    return enviar('/api/equipa/membros/' + id + '/remover', { motivo: v.motivo }).then(function () {
      avisar('Removido da equipa.');
      verEquipa();
    });
  }, { texto: nomeDoMembro(m) + ' deixa de entrar no back office: as sessões terminam já e as chaves de acesso são removidas.', botao: 'Remover', perigo: true });
}

/* Remove uma chave de acesso de um membro, com o motivo.
   Recebe: id — o membro; chave — o id da chave; aparelho — o nome dela.
   Devolve: nada — abre a janela. */
function removerChaveDoMembro(id, chave, aparelho) {
  var m = membroVisto(id);
  formulario('Remover esta chave de acesso?', [CAMPO_MOTIVO], function (v) {
    return enviar('/api/equipa/membros/' + id + '/chaves/' + encodeURIComponent(chave) + '/remover', { motivo: v.motivo }).then(function () {
      avisar('Chave de acesso removida.');
      verEquipa();
    });
  }, { texto: nomeDoMembro(m) + ' deixa de entrar com <b>' + esc(aparelho || 'esta chave') + '</b>.', botao: 'Remover', perigo: true });
}

/* -------------------------------- as ações ------------------------------- */

// os quatro botões da sessão de teste: [comDados, manter, limpar] do sessaoTeste
var MODOS_TESTE = {
  retomar: [false, false, false], 'extra-dados': [true, true, false],
  extra: [false, true, false], limpar: [false, false, true],
};

/* O que cada data-acao (clique), data-enter (Enter num campo) e data-mudar
   (change) faz. Cada entrada recebe o dataset do elemento (arg, arg2, arg3,
   em texto, tal e qual como a vista os escreveu com o ligarA) e o próprio
   elemento, e chama a função da página. Um nome que não esteja aqui não se
   procura em mais lado nenhum. */
var ACOES = {
  sair: function () { sair(); },
  ir: function (d) { ir(d.arg, d.arg2); },
  // o estado e a procura mantêm o filtro de quem tomou, e ele mantém o estado
  verLista: function (d) { verLista(d.arg, d.arg2, '', donoAtual()); },
  filtrarDono: function (d) { verLista(d.arg, estado, '', d.arg2); },
  prorrogarPedido: function (d) { prorrogarPedido(d.arg); },
  enviarCopia: function (d) { enviarCopia(d.arg); },
  apagarContaDoPedido: function (d) { apagarContaDoPedido(d.arg); },
  procurarLista: function (d, alvo) { verLista(d.arg, estado, alvo.value, donoAtual()); },
  verPedido: function (d) { verPedido(d.arg); },
  agir: function (d) { agir(d.arg, d.arg2); },
  mudarCategoria: function (d) { mudarCategoria(d.arg, d.arg2); },
  pedirEstadoDoErro: function (d) { pedirEstadoDoErro(d.arg, d.arg2); },
  aceitarPedido: function (d) { aceitarPedido(d.arg); },
  recusarPedido: function (d) { recusarPedido(d.arg); },
  aceitarSeguranca: function (d) { aceitarSeguranca(d.arg); },
  recusarSeguranca: function (d) { recusarSeguranca(d.arg); },
  usarModelo: function (d) { usarModelo(d.arg); },
  inserirCampo: function (d) { inserirCampo(d.arg); },
  juntarPedido: function (d) { juntarPedido(d.arg, d.arg2); },
  escolherPrincipal: function (d) { escolherPrincipal(d.arg); },
  separarPedido: function (d) { separarPedido(d.arg, d.arg2, d.arg3); },
  enviarATodos: function (d) { enviarATodos(d.arg); },
  guardarModelo: function () { guardarModelo(); },
  verPessoas: function () { verPessoas(ultimaProcura); },
  procurarPessoas: function () { verPessoas(el('q').value); },
  criarConta: function () { criarConta(); },
  verPessoa: function (d) { verPessoa(d.arg); },
  acaoConta: function (d) { acaoConta(d.arg, d.arg2); },
  verContaComoPessoa: function (d) { verContaComoPessoa(d.arg); },
  verContaDoPedido: function (d) { verContaDoPedido(d.arg, d.arg2); },
  pedirConta: function (d) { pedirConta(d.arg); },
  mudarServico: function (d) { mudarServico(d.arg, d.arg2, d.arg3 === 'ligar'); },
  confirmarServico: function (d) { mudarServico(d.arg, d.arg2, false, true); },
  cancelarServico: function () { var a = el('svAviso'); if (a) a.remove(); },
  copiarAgora: function () { copiarAgora(); },
  verSerie: function (d) { verSerie(d.arg, d.arg2); },
  mudarHorizonte: function (d) { mudarHorizonte(d.arg); },
  recarregarSerie: function () { carregarSerie(); },
  resumoCopia: function (d) { resumoCopia(d.arg); },
  sessaoTeste: function (d) {
    var m = Object.prototype.hasOwnProperty.call(MODOS_TESTE, d.arg) ? MODOS_TESTE[d.arg] : null;
    if (m) sessaoTeste(m[0], m[1], m[2]);
  },
  sessoesTeste: function (d) { sessoesTeste(d.arg, d.arg2, d.arg3); },
  criarEndereco: function () { criarEndereco(); },
  procurarRasto: function (d, alvo) { ir('rasto', String(alvo.value || '').trim()); },
  mudarVistaRasto: function (d) { mudarVistaRasto(d.arg); },
  verRastoPessoas: function (d) { verRastoPessoas(d.arg); },
  verRastoResumo: function (d) { verRastoResumo(d.arg); },
  ordenarRasto: function (d) { ordenarRasto(d.arg); },
  verRastoPessoa: function (d) { verRastoPessoa(d.arg, d.arg2, d.arg3); },
  confirmarFormulario: function () { confirmarFormulario(); },
  fecharDialogo: function () { el('dialogo').close(); },
  fecharAviso: function () { esconderAviso(); },
  abrirGaveta: function () { abrirGaveta(); },
  fecharGaveta: function () { fecharGaveta(true); },
  alternarSeccao: function (d) { alternarSeccao(d.arg); },
  // o + da barra de baixo (só com o kanban): o novoCartao é do /equipa/kanban.js
  maisDaBarra: function () {
    if (!DADOS.kanban) return;
    if (typeof novoCartao === 'function') novoCartao();
    else ir('kanban');
  },
  recarregar: function () { location.reload(); },
  // a equipa e as chaves de acesso (KAN-514)
  adicionarChave: function () { adicionarChave(); },
  removerMinhaChave: function (d) { removerMinhaChave(d.arg, d.arg2); },
  convidarMembro: function () { convidarMembro(); },
  convidarOutraVez: function (d) { convidarOutraVez(d.arg); },
  mudarCargos: function (d) { mudarCargos(d.arg); },
  removerMembro: function (d) { removerMembro(d.arg); },
  removerChaveDoMembro: function (d) { removerChaveDoMembro(d.arg, d.arg2, d.arg3); },
};

/* Corre a ação do elemento mais próximo do alvo do evento que tenha o
   atributo data-<tipo> — o clique num filho de um botão é o clique no
   botão, como era com o onclick. Um nome fora da tabela ACOES rebenta com
   um erro claro, que chega ao window.onerror como chegava o de um onclick.
   Recebe: evento — o evento do browser; tipo — 'acao', 'enter' ou 'mudar'.
   Devolve: nada — corre a ação, se houver. */
function despachar(evento, tipo) {
  var alvo = evento.target && evento.target.closest ? evento.target.closest('[data-' + tipo + ']') : null;
  if (!alvo) return;
  var nome = alvo.getAttribute('data-' + tipo);
  if (!Object.prototype.hasOwnProperty.call(ACOES, nome)) throw new Error('ação desconhecida: ' + nome);
  if (tipo === 'enter' && evento.preventDefault) evento.preventDefault();
  try { ACOES[nome](alvo.dataset, alvo, evento); } finally { if (tipo === 'acao') largarFocoDoToque(evento, alvo); }
}
/* Larga o foco que um toque deixou no botão da ação, como a app
   (web/app/eventos.js:largarFocoDoToque): o Chrome e o Samsung Internet focam
   o botão tocado, e o foco ficava lá aceso. Só num clique do dedo ou da caneta
   (o do teclado e o do rato ficam), só se o foco ainda está no elemento tocado
   ou dentro dele (uma ação que levou o foco a outro sítio manda ela), e nunca
   num campo. O anel do teclado (:focus-visible) continua para o Tab.
   Recebe: evento — o click; alvo — o elemento com a ação.
   Devolve: nada. */
function largarFocoDoToque(evento, alvo) {
  try {
    var ponteiro = evento && evento.pointerType;
    if (ponteiro !== 'touch' && ponteiro !== 'pen') return;
    var a = document.activeElement;
    if (!a || !alvo || a === document.body || a === document.documentElement) return;
    if (a !== alvo && !(typeof alvo.contains === 'function' && alvo.contains(a))) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName || '') || a.isContentEditable) return;
    if (typeof a.blur === 'function') a.blur();
  } catch (e) { /* largar o foco é um cuidado: nunca trava a ação */ }
}

document.addEventListener('click', function (e) { despachar(e, 'acao'); });
document.addEventListener('keydown', function (e) { if (e.key === 'Enter') despachar(e, 'enter'); });
document.addEventListener('change', function (e) { despachar(e, 'mudar'); });
// o Escape fecha a gaveta do telemóvel e devolve o foco ao ☰
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && gavetaAberta()) fecharGaveta(true); });
// o quarto ouvinte não chama ações: acerta os contadores e tira o erro de um campo a que se volta a escrever
document.addEventListener('input', function (e) {
  var t = e.target;
  if (!t || !t.getAttribute) return;
  if (t.getAttribute('data-contar')) contarCaracteres(t);
  if (t.id === 'resposta') verCampos();
  if (t.getAttribute('aria-invalid') === 'true') marcarErro(t.id, '');
});

/* ---------------------------- o teclado (KAN-220) ---------------------------- */

/* O teclado do telemóvel, como na app (web/app/componentes.js:campoAVista e
   janelaSegueTeclado, e o focusin do web/app/arranque.js). Na APK (a WebView
   139 ou mais recente), no Chrome e no Samsung Internet, o teclado só
   encolhe a janela visível (visualViewport): o layout fica com a altura
   toda, e ninguém sobe o campo onde se escreve — a resposta de um pedido, o
   comentário de um cartão, um campo da janela, um ticket da pílula ficavam
   por baixo do teclado (KAN-220). Aqui: quando o foco entra num campo de
   escrever, espera-se o teclado assentar e, se ele (ou a borda da moldura
   onde o campo está) o tapa, o campo sobe de uma vez, sem scroll suave; um
   campo à vista fica onde está. Com o teclado aberto, as molduras fixas (o
   painel do cartão, a janela, a camada da pílula) ficam só no que se vê:
   html.teclado-aberto com as --vv-topo e --vv-alto (CSS_EQUIPA, CSS_KANBAN,
   CSS_QA_EQUIPA). A classe não é a kb-aberto da app: no back office o kb- é
   do kanban, e .kb-aberto já é o cartão aberto. */

// quanto se espera pelo teclado sem nenhum resize da janela visível (ms), como a app (componentes.js:KB_ESPERA)
var TEC_ESPERA = 300;
// a folga (px) entre o campo e a borda do que se vê, para não ficar colado ao teclado
var TEC_FOLGA = 12;
// a diferença mínima (px) entre o layout e a janela visível para ser um teclado, e não as barras do browser
var TEC_MINIMO = 120;
// abaixo desta altura à vista (px) — o telemóvel deitado, com o teclado — as molduras ficam como sempre
var TEC_ALTO_MINIMO = 280;
// as molduras que rolam por dentro (o campo sobe nelas, não na página): a janela
// da pílula, o corpo da folha do kanban, o painel do cartão aberto e a janela de confirmação
var TEC_CORPOS = '.qa-camada .body, .kb-j-corpo, .kb-painel, dialog.janela';
// o que fica pegado ao que se vê e tapa um campo: na página, o cabeçalho e a
// barra de baixo; no painel do cartão, a cabeça e a barra de decidir
var TEC_PEGADOS = {
  pagina: [{ sel: '#topo', lado: 'cima' }, { sel: '#tabbar', lado: 'baixo' }],
  corpo: [{ sel: '.kb-p-cab', lado: 'cima' }, { sel: '.kb-p-decidir', lado: 'baixo' }],
};
// a espera em curso pelo teclado (um foco novo esquece a anterior)
var tecEspera = null;

/* Um campo onde se escreve (e onde o teclado abre)?
   Recebe: t — o elemento com o foco (aguenta null).
   Devolve: true num campo de texto ou numa caixa de texto; false numa data,
   numa caixa de marcar, num rádio, num ficheiro, num botão ou noutra coisa. */
function campoDeEscrever(t) {
  if (!t) return false;
  if (t.isContentEditable) return true;
  if (!/^(INPUT|TEXTAREA)$/.test(t.tagName || '')) return false;
  return !/^(date|month|time|week|datetime-local|checkbox|radio|file|button|submit|reset|range|color|hidden|image)$/.test(t.type || '');
}

/* O que se vê de um campo: a janela visível (sem o teclado) e, dentro de
   uma moldura que rola, o retângulo dela; tira-se o que lá fica pegado
   por cima e por baixo (TEC_PEGADOS), quando está à vista.
   Recebe: corpo — a moldura que rola (ou null fora de uma); vv — o
   window.visualViewport (ou null).
   Devolve: {top, bottom} em px do ecrã. */
function tecAreaVisivel(corpo, vv) {
  var top = vv ? (vv.offsetTop || 0) : 0;
  var bottom = vv ? top + vv.height : ((typeof window !== 'undefined' && window.innerHeight) || 0);
  var dentro = !!(corpo && typeof corpo.getBoundingClientRect === 'function');
  if (dentro) {
    var r = corpo.getBoundingClientRect();
    top = Math.max(top, r.top); bottom = Math.min(bottom, r.bottom);
  }
  var raiz = dentro ? corpo : document;
  (dentro ? TEC_PEGADOS.corpo : TEC_PEGADOS.pagina).forEach(function (p) {
    var n = raiz && typeof raiz.querySelector === 'function' ? raiz.querySelector(p.sel) : null;
    if (!n || typeof n.getBoundingClientRect !== 'function') return;
    var q = n.getBoundingClientRect();
    // escondido, ou fora do que se vê (a barra de baixo fica por trás do teclado)
    if (!(q.height > 0) || q.bottom <= top || q.top >= bottom) return;
    if (p.lado === 'cima') top = Math.max(top, q.bottom); else bottom = Math.min(bottom, q.top);
  });
  return { top: top, bottom: bottom };
}

/* O campo está todo à vista, com a folga?
   Recebe: r — o getBoundingClientRect do campo; area — de tecAreaVisivel.
   Devolve: true se está à vista. */
function tecCampoAVista(r, area) {
  return r.top >= area.top + TEC_FOLGA && r.bottom <= area.bottom - TEC_FOLGA;
}

/* Traz o campo com o foco para a vista, só se estiver tapado: numa moldura
   que rola (TEC_CORPOS), centra-o no que se vê dela, de uma vez; na
   página, o scrollIntoView ao centro, sem suave (como a app).
   Recebe: t — o campo (já com o foco).
   Devolve: true se mexeu no scroll; false se o campo já estava à vista (ou
   perdeu o foco entretanto). */
function campoAVista(t) {
  if (!t || typeof t.getBoundingClientRect !== 'function' || document.activeElement !== t) return false;
  var vv = (typeof window !== 'undefined' && window.visualViewport) || null;
  var corpo = typeof t.closest === 'function' ? t.closest(TEC_CORPOS) : null;
  var area = tecAreaVisivel(corpo, vv), r = t.getBoundingClientRect();
  if (tecCampoAVista(r, area)) return false;
  if (!corpo) { try { t.scrollIntoView({ block: 'center' }); } catch (e) {} return true; }
  corpo.scrollTop += Math.round((r.top + r.bottom) / 2 - (area.top + area.bottom) / 2);
  return true;
}

/* O que se vê com o teclado aberto, quando o browser só encolhe a janela
   visível (como a app, componentes.js:kbJanelaVisivel). Sem teclado (ou com
   o layout a encolher com ele), com zoom, com menos de TEC_ALTO_MINIMO à
   vista, ou sem visualViewport: null, e as molduras ficam como sempre.
   Recebe: vv — o window.visualViewport (ou null); altoLayout — a altura do
   layout em px.
   Devolve: {topo, alto} em px do layout, ou null. */
function tecJanelaVisivel(vv, altoLayout) {
  if (!vv || !(vv.height >= TEC_ALTO_MINIMO)) return null;
  if (Math.abs((vv.scale || 1) - 1) > 0.01) return null;
  if (!(altoLayout - vv.height >= TEC_MINIMO)) return null;
  return { topo: Math.max(0, Math.round(vv.offsetTop || 0)), alto: Math.round(vv.height) };
}

/* As molduras fixas seguem o que se vê com o teclado aberto: o
   html.teclado-aberto e as --vv-topo/--vv-alto põem o painel do cartão, a
   janela e a camada da pílula por cima do teclado. Corre a cada resize e
   scroll da janela visível (ligarTeclado).
   Devolve: o {topo, alto} aplicado (tecJanelaVisivel), ou null se saiu. */
function janelaSegueTeclado() {
  var h = document.documentElement;
  if (!h || !h.style || !h.classList) return null;
  var alto = Math.max((typeof window !== 'undefined' && window.innerHeight) || 0, h.clientHeight || 0);
  var j = tecJanelaVisivel((typeof window !== 'undefined' && window.visualViewport) || null, alto);
  if (j) {
    h.style.setProperty('--vv-topo', j.topo + 'px'); h.style.setProperty('--vv-alto', j.alto + 'px');
    h.classList.add('teclado-aberto');
  } else if (h.classList.contains('teclado-aberto')) {
    h.classList.remove('teclado-aberto');
    h.style.removeProperty('--vv-topo'); h.style.removeProperty('--vv-alto');
  }
  return j;
}

/* O foco entrou num campo de escrever: espera o teclado assentar (o último
   resize da janela visível, ou TEC_ESPERA sem nenhum) e traz o campo para a
   vista se ele o tapar (campoAVista). Um foco novo esquece o anterior; o
   ouvinte do resize sai ao fim de um segundo e pouco.
   Recebe: t — o campo que ganhou o foco.
   Devolve: nada. */
function campoAVistaQuandoAssentar(t) {
  if (tecEspera) tecEspera.parar();
  var vv = (typeof window !== 'undefined' && window.visualViewport) || null;
  var e = { tm: 0, fim: 0 };
  var ver = function () { if (tecEspera === e) campoAVista(t); };
  // o teclado anima: o resize chega várias vezes, e só o último conta
  var mexeu = function () { clearTimeout(e.tm); e.tm = setTimeout(ver, 80); };
  e.parar = function () {
    clearTimeout(e.tm); clearTimeout(e.fim);
    if (vv && vv.removeEventListener) vv.removeEventListener('resize', mexeu);
    if (tecEspera === e) tecEspera = null;
  };
  if (vv && vv.addEventListener) vv.addEventListener('resize', mexeu);
  e.tm = setTimeout(ver, TEC_ESPERA);
  e.fim = setTimeout(e.parar, TEC_ESPERA + 900);
  tecEspera = e;
}

/* Liga o teclado à página: o focusin nos campos de escrever e a janela
   visível (resize e scroll) a mover as molduras. Marca a página
   (__tecladoDaPagina), para a camada da pílula do QA, que carrega depois,
   não ligar outra vez o mesmo (equipa-qa.js:qaTecLigar).
   Recebe: janela — o window (ou um objeto parecido, nos testes); doc — o document.
   Devolve: true se ligou; false sem window ou sem document. */
function ligarTeclado(janela, doc) {
  if (!janela || !doc || typeof doc.addEventListener !== 'function') return false;
  doc.addEventListener('focusin', function (e) { if (campoDeEscrever(e.target)) campoAVistaQuandoAssentar(e.target); });
  var vv = janela.visualViewport;
  if (vv && typeof vv.addEventListener === 'function') {
    vv.addEventListener('resize', janelaSegueTeclado);
    vv.addEventListener('scroll', janelaSegueTeclado);
  }
  janela.__tecladoDaPagina = true;
  return true;
}
try { ligarTeclado(typeof window !== 'undefined' ? window : null, document); } catch (e) { /* o teclado é um cuidado: nunca impede o arranque */ }

/* Sem zoom no back office, no telemóvel, como a app (KAN-137, 2026-11-16:
   «O backoffice deve ser igual»; a app em web/app/arranque.js:travarZoom).
   O viewport (equipa-vista.js:pagina) tem maximum-scale=1 e
   user-scalable=no, e o html{touch-action:pan-x pan-y} do CSS_EQUIPA tira a
   pinça e o duplo toque ao compositor. Há browsers que passam por cima dos
   dois: o Safari do iOS ignora o user-scalable=no, e o Samsung Internet
   («Zoom manual») e o Chrome («Forçar zoom») deixam ampliar qualquer página
   — foi assim que o back office ainda ampliava (KAN-137, 2026-11-17).
   Travam-se aqui, a cancelar o próprio gesto: no iOS, os eventos de gesto do
   WebKit, que só ele tem; nos outros, o touchmove com dois ou mais dedos.
   Esse ouvinte não é passivo (o primeiro touchmove de cada toque espera pela
   linha principal antes de rolar), por isso não se pendura no iOS.
   Recebe: alvo — o window (ou um objeto com addEventListener, nos testes).
   Devolve: nada — pendura os ouvintes. */
function travarZoom(alvo) {
  if (!alvo || typeof alvo.addEventListener !== 'function') return;
  var nao = function (ev) { if (ev && typeof ev.preventDefault === 'function') ev.preventDefault(); };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { alvo.addEventListener(t, nao, { passive: false }); });
  if ('ongesturestart' in alvo) return;
  alvo.addEventListener('touchmove', function (ev) {
    if (ev && ev.touches && ev.touches.length > 1 && ev.cancelable !== false) nao(ev);
  }, { passive: false });
}
try { travarZoom(window); } catch (e) { /* travar o zoom é um cuidado: nunca impede o arranque */ }

/* ------------------------------- arranque ------------------------------- */

/* Abre a primeira vista: a do endereço (/equipa#erros, /equipa#kanban/KAN-77),
   ou a primeira secção que os papéis abrem; pede os crachás das listas que
   não estão à vista; e passa a seguir o endereço (hashchange) e a fechar a
   gaveta quando o ecrã passa os 900px (rodar o tablet com ela aberta deixava
   a página presa).
   Devolve: nada. */
function arrancar() {
  if (!SECCOES.some(function (s) { return s.se; })) {
    pintarNav();
    el('conteudo').innerHTML = vazioHtml('O teu papel não abre nenhuma secção daqui.', 'Pede a quem gere os acessos no Discord.');
    return;
  }
  var a = lerEndereco();
  ir(a.seccao, a.resto);
  // os crachás das listas que não estão à vista
  SECCOES.forEach(function (s) { if (s.se && s.conta && s.id !== seccao) contar(s.conta); });
  if (typeof addEventListener === 'function') addEventListener('hashchange', seguirEndereco);
  if (typeof matchMedia === 'function') {
    var largo = matchMedia('(min-width: 900px)');
    var aoMudar = function (e) { if (e.matches) fecharGaveta(); };
    if (largo.addEventListener) largo.addEventListener('change', aoMudar);
    else if (largo.addListener) largo.addListener(aoMudar);
  }
}
/* O arranque espera pelo DOMContentLoaded: o /equipa/kanban.js carrega
   DEPOIS do guião e tem de ter definido o verKanban antes de a primeira
   secção abrir. Os scripts estão no fim do body, por isso quando o guião
   corre o documento ainda está a ler-se (readyState 'loading') e o evento
   ainda não disparou; noutro caso (o guião injetado depois) arranca logo. */
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
else arrancar();` + CLIENTE_CHAVES + CLIENTE_RESPOSTAS + CLIENTE_INCIDENTE;
