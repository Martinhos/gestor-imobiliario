/* ===== OS AVISOS NO TELEMÓVEL ===== */
/* Os avisos no telemóvel (KAN-527-6), do lado da página: só na app para
   Android 35.0 ou mais nova, com o Firebase configurado.
   ------------------------------------------------------------
   A app só regista o telemóvel na Google (Firebase Cloud Messaging) depois
   de a pessoa dizer que quer os avisos, aqui, e com as notificações ligadas
   no Android (a Diretiva ePrivacy, artigo 5.º, n.º 3: o identificador do
   telemóvel só com o pedido dela). O FID nunca passa pela página: a página
   só sabe o estado, pela ponte da MainActivity.

   A PONTE (android/.../MainActivity.java, classe Bridge)
   Android.avisosEstado() → 'ligados' | 'desligados' | 'sem-permissao' |
   'indisponivel'; Android.avisosPerguntado() → true depois do «Ativar» ou do
   «Agora não», até a sessão acabar nesse telemóvel; Android.avisosLigar()
   (o sim: pede a autorização do Android 13+ se faltar, e regista só com as
   notificações ligadas); Android.avisosDesligar() (o não: larga o registo,
   no servidor e na Google). Depois de mudar, a app chama
   window.__avisosTelemovel(estado), e o cartão das Definições repinta-se.

   A JANELA «Avisos no telemóvel»
   Uma vez, depois de entrar, quando o ecrã está livre (as mesmas regras da
   pergunta do rasto, cloud/rasto.js:rstPorqueNaoAgora): o que chega, quem
   entrega e onde se desliga, com «Agora não» e «Ativar». «Agora não» (ou
   fechá-la) não regista nada e não volta a perguntar sozinha.

   O CARTÃO DAS DEFINIÇÕES
   «Avisos no telemóvel», a seguir ao «App para Android»: o estado em
   palavras, e «Ativar» ou «Desligar». */
'use strict';

/* Os textos da janela, do cartão e dos avisos. */
var avtTextos = {
  titulo: 'Avisos no telemóvel',
  pergunta: 'Queres que a app te avise no telemóvel das coisas da tua conta, como um pedido da equipa para a ver num pedido de ajuda teu?',
  google: 'Os avisos são entregues pela Google (Firebase Cloud Messaging), nos Estados Unidos: recebe um identificador deste telemóvel e cada aviso, nunca os dados dos teus imóveis, contratos ou inquilinos.',
  desligar: 'Desligas quando quiseres em Definições › Avisos no telemóvel, ou nas definições de notificações do Android. Mais na Política de Privacidade (ponto 4).',
  agoraNao: 'Agora não',
  ativar: 'Ativar',
  desligarBotao: 'Desligar',
  ligados: 'Ligados: a app avisa-te neste telemóvel',
  desligados: 'Desligados: este telemóvel não recebe avisos',
  semPermissao: 'Ativaste, mas as notificações da app estão desligadas no Android. Toca em «Ativar» para as ligares',
  avisoLigados: 'Avisos ativados neste telemóvel.',
  avisoNao: 'Não ativámos os avisos. Ativas quando quiseres em Definições › Avisos no telemóvel.',
  avisoDesligados: 'Avisos desligados neste telemóvel.',
  avisoFalhou: 'Não deu para mudar os avisos. Tenta outra vez.',
};
/* As esperas da janela: a primeira tentativa, e quantas no máximo. */
var avtLimites = { esperaMs: 1500, tentativas: 20 };

// a janela já se abriu neste carregamento (não volta a abrir sozinha)
var avtPerguntou = false;
// o sim foi pedido e ainda não se disse que ficou ligado
var avtEsperaSim = false;
// o temporizador da próxima tentativa, e quantas já houve
var avtTempo = null, avtTentativas = 0;

/* ------------------------------------------------------------ a ponte */

/* A ponte dos avisos da APK, se a há (35.0 e seguintes).
   Recebe: nada.
   Devolve: o window.Android, ou null. */
function avtPonte() {
  var A = window.Android;
  return A && typeof A.avisosEstado === 'function' && typeof A.avisosLigar === 'function' &&
    typeof A.avisosDesligar === 'function' ? A : null;
}

/* O estado dos avisos neste telemóvel.
   Recebe: nada.
   Devolve: 'ligados', 'desligados', 'sem-permissao' ou 'indisponivel' (sem
   a ponte, ou com uma resposta que não se conhece). */
function avtEstado() {
  var A = avtPonte(), e = '';
  if (!A) return 'indisponivel';
  try { e = String(A.avisosEstado() || ''); } catch (x) { e = ''; }
  return /^(ligados|desligados|sem-permissao|indisponivel)$/.test(e) ? e : 'indisponivel';
}

/* Já se perguntou neste telemóvel (desde a última sessão nele)?
   Recebe: nada.
   Devolve: true/false (true sem a ponte: não há nada a perguntar). */
function avtPerguntado() {
  var A = avtPonte();
  if (!A || typeof A.avisosPerguntado !== 'function') return true;
  try { return String(A.avisosPerguntado()) === 'true'; } catch (e) { return true; }
}

/* ------------------------------------------------------------ a janela */

/* Falta perguntar: há sessão, a app tem os avisos, e ainda não se perguntou
   (nem neste carregamento, nem neste telemóvel).
   Recebe: nada.
   Devolve: true/false. */
function avtFaltaPerguntar() {
  if (avtPerguntou || !(window.CW && CW.user)) return false;
  return avtEstado() !== 'indisponivel' && !avtPerguntado();
}

/* O ecrã está ocupado (a entrada, outra janela, a apresentação, as
   novidades)? Usa as regras do rasto quando ele carregou.
   Recebe: nada.
   Devolve: '' livre, ou o motivo. */
function avtOcupado() {
  try { if (typeof rstPorqueNaoAgora === 'function') return rstPorqueNaoAgora(); } catch (e) { return 'rasto'; }
  if (typeof modalStack !== 'undefined' && modalStack.length) return 'janela';
  return '';
}

/* Um setTimeout que não prende o processo do Node nos testes.
   Recebe: f — a função; ms — a espera.
   Devolve: o temporizador. */
function avtTimer(f, ms) {
  var t = setTimeout(function () { try { f(); } catch (e) {} }, ms);
  try { if (t && typeof t.unref === 'function') t.unref(); } catch (e) {}
  return t;
}

/* Agenda a tentativa de perguntar (uma de cada vez).
   Recebe: nada.
   Devolve: nada. */
function avtAgendar() {
  if (avtTempo || !avtFaltaPerguntar()) return;
  avtTentativas = 0;
  avtTempo = avtTimer(avtTentar, avtLimites.esperaMs);
}

/* Tenta perguntar: abre com o ecrã livre; senão volta a tentar, até
   avtLimites.tentativas vezes.
   Recebe: nada.
   Devolve: a camada aberta, ou null. */
function avtTentar() {
  avtTempo = null;
  if (!avtFaltaPerguntar()) return null;
  if (!avtOcupado()) return avtPerguntar();
  if (avtTentativas++ < avtLimites.tentativas) avtTempo = avtTimer(avtTentar, avtLimites.esperaMs);
  return null;
}

/* A janela «Avisos no telemóvel», numa janela da casa: o que chega, quem
   entrega e onde se desliga, e «Agora não» e «Ativar» com o mesmo peso.
   Fechá-la sem responder conta como «Agora não».
   Recebe: nada.
   Devolve: a camada, ou null. */
function avtPerguntar() {
  if (typeof openModal !== 'function' || !avtPonte()) return null;
  avtPerguntou = true;
  var escapar = typeof esc === 'function' ? esc : function (s) { return String(s); };
  var L = openModal(avtTextos.titulo,
    '<div class="hint u-fs-14px">' + escapar(avtTextos.pergunta) + '</div>' +
    '<div class="hint u-mt-9px">' + escapar(avtTextos.google) + '</div>' +
    '<div class="hint u-mt-9px">' + escapar(avtTextos.desligar) + '</div>',
    '<button type="button" class="btn" data-toca="dados" data-click="avtResponder(\'nao\')">' + escapar(avtTextos.agoraNao) + '</button>' +
    '<button type="button" class="btn primary" data-toca="dados" data-click="avtResponder(\'sim\')">' + escapar(avtTextos.ativar) + '</button>');
  if (!L) return null;
  L.avtJanela = 'avisos-telemovel';
  L.avtPergunta = { feito: false };
  L.aoFechar = function () {
    if (L.avtPergunta.feito) return;
    L.avtPergunta.feito = true;
    avtDesligar(false);
  };
  return L;
}

/* A camada da janela dos avisos, se é a de cima.
   Recebe: nada.
   Devolve: a camada, ou null. */
function avtCamada() {
  var L = typeof modalStack !== 'undefined' && modalStack.length ? modalStack[modalStack.length - 1] : null;
  return L && L.avtPergunta ? L : null;
}

/* A resposta: fecha a janela e diz à app o sim ou o não.
   Recebe: r — 'sim' ou 'nao'.
   Devolve: true se respondeu (null sem a janela aberta). */
function avtResponder(r) {
  var L = avtCamada(), p = L && L.avtPergunta;
  if (!p || p.feito || (r !== 'sim' && r !== 'nao')) return null;
  p.feito = true;
  if (typeof closeModal === 'function') closeModal();
  if (r === 'sim') avtLigar(); else avtDesligar(true);
  return true;
}

/* ------------------------------------------------------------ ligar e desligar */

/* O sim: a app guarda-o, pede a autorização do Android se faltar e regista
   (a resposta chega por window.__avisosTelemovel).
   Recebe: nada.
   Devolve: true se a ponte o recebeu. */
function avtLigar() {
  var A = avtPonte();
  if (!A) return false;
  try { A.avisosLigar(); avtEsperaSim = true; return true; } catch (e) {
    if (typeof toast === 'function') toast(avtTextos.avisoFalhou);
    return false;
  }
}

/* O não (o «Agora não», fechar a janela, ou o «Desligar»): a app guarda-o e
   larga o registo, no servidor e na Google.
   Recebe: dizer — true para dizer num aviso o que ficou.
   Devolve: true se a ponte o recebeu. */
function avtDesligar(dizer) {
  var A = avtPonte();
  if (!A) return false;
  try { A.avisosDesligar(); } catch (e) {
    if (dizer && typeof toast === 'function') toast(avtTextos.avisoFalhou);
    return false;
  }
  if (dizer && typeof toast === 'function') toast(avtTextos.avisoNao);
  return true;
}

/* O botão do cartão: «Ativar» ou «Desligar», pelo estado de agora.
   Recebe: nada.
   Devolve: true se mudou alguma coisa. */
function avtMudarNasDefinicoes() {
  var e = avtEstado();
  if (e === 'indisponivel') return false;
  avtPerguntou = true;
  if (e === 'ligados') {
    var ok = avtDesligar(false);
    if (ok && typeof toast === 'function') toast(avtTextos.avisoDesligados);
    return ok;
  }
  return avtLigar();
}

/* A app diz o estado depois de o mudar (ou de voltar das definições do
   Android): o cartão das Definições repinta-se, e o sim diz-se num aviso.
   Recebe: estado — o de Android.avisosEstado.
   Devolve: nada. */
function avtEstadoMudou(estado) {
  if (estado === 'ligados' && avtEsperaSim) { avtEsperaSim = false; if (typeof toast === 'function') toast(avtTextos.avisoLigados); }
  if (estado !== 'ligados') avtEsperaSim = false;
  var naRaiz = typeof tab !== 'undefined' && tab === 'settings' && !(typeof setPage !== 'undefined' && setPage);
  if (naRaiz && typeof render === 'function') { try { render(); } catch (e) {} }
}
/* O que a MainActivity chama depois de mudar os avisos (avisosNaPagina).
   Recebe: estado — o de Android.avisosEstado.
   Devolve: nada. */
window.__avisosTelemovel = function (estado) { try { avtEstadoMudou(String(estado || '')); } catch (e) {} };

/* ------------------------------------------------------------ o cartão */

/* O cartão «Avisos no telemóvel» das Definições: o estado em palavras e o
   botão que o muda.
   Recebe: nada.
   Devolve: o HTML do cartão (texto), ou '' sem os avisos nesta app. */
function avtCartao() {
  var e = avtEstado();
  if (e === 'indisponivel' || typeof card !== 'function') return '';
  var escapar = typeof esc === 'function' ? esc : function (s) { return String(s); };
  var frase = e === 'ligados' ? avtTextos.ligados : e === 'sem-permissao' ? avtTextos.semPermissao : avtTextos.desligados;
  var botao = e === 'ligados'
    ? '<button type="button" class="btn" data-toca="dados" data-click="avtMudarNasDefinicoes()">' + escapar(avtTextos.desligarBotao) + '</button>'
    : '<button type="button" class="btn primary" data-toca="dados" data-click="avtMudarNasDefinicoes()">' + escapar(avtTextos.ativar) + '</button>';
  return card(avtTextos.titulo, 'Neste telemóvel',
    '<div class="hint" id="avtEstado">' + escapar(frase) + '</div>' +
    '<div class="hint u-mt-9px">' + escapar(avtTextos.google) + '</div>' +
    '<div class="toolbar u-mt-11px">' + botao + '</div>');
}

if (typeof linhaDefinicoes === 'function') {
  linhaDefinicoes({ sec: 'sobre', ordem: 61, html: avtCartao, se: function () { return avtEstado() !== 'indisponivel'; } });
}

/* ------------------------------------------------------------ os embrulhos */

/* Depois de cada render (com sessão), agenda a pergunta se falta fazê-la; o
   render do vizinho que o carrossel pinta às escondidas não conta. */
var avtRenderDeAntes = render;
render = function () {
  var r = avtRenderDeAntes.apply(this, arguments);
  if (!(typeof _pintarAParte !== 'undefined' && _pintarAParte)) {
    try { avtAgendar(); } catch (e) {}
  }
  return r;
};
