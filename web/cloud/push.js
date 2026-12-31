/* ===== AS NOTIFICAÇÕES NO TELEMÓVEL ===== */
/* As notificações no telemóvel (KAN-527-6; o nome e os estados novos no
   KAN-527-13), do lado da página: só na app para Android 35.0 ou mais nova,
   com o Firebase configurado.
   ------------------------------------------------------------
   A app só regista o telemóvel na Google (Firebase Cloud Messaging) depois
   de a pessoa dizer que quer as notificações, aqui, e com as notificações
   ligadas no Android (a Diretiva ePrivacy, artigo 5.º, n.º 3: o
   identificador do telemóvel só com o pedido dela). O FID nunca passa pela
   página: a página só sabe o estado, pela ponte da MainActivity.

   A PONTE (android/.../MainActivity.java, classe Bridge)
   Android.avisosEstado() → 'ligados' (só com o registo feito no servidor) |
   'a-ligar' | 'falhou' | 'desligados' | 'sem-permissao' | 'indisponivel';
   Android.avisosPerguntado() → true depois do «Ativar» ou do «Agora não»,
   até a sessão acabar nesse telemóvel; Android.avisosLigar() (o sim: pede a
   autorização do Android 13+ se faltar, e regista só com as notificações
   ligadas; é também o «Tentar outra vez»); Android.avisosDesligar() (o não:
   larga o registo, no servidor e na Google); Android.avisosDiagnostico() (a
   APK 36.0 e seguintes) → {codigo, mensagem}, o último passo do registo,
   que a página relata ao servidor quando falha (avtRelatar). Depois de
   mudar, a app chama window.__avisosTelemovel(estado), e a linha das
   Definições repinta-se.

   A JANELA «Notificações»
   Uma vez, depois de entrar, quando o ecrã está livre (as mesmas regras da
   pergunta do rasto, cloud/rasto.js:rstPorqueNaoAgora): o que chega e onde
   se desliga, e a ligação à Política de Privacidade, que diz quem as entrega
   e o que recebe; com «Agora não» e «Ativar». «Agora não» (ou fechá-la) não
   regista nada e não volta a perguntar sozinha.

   A LINHA E A PÁGINA DAS DEFINIÇÕES
   «Notificações», na secção «Comunicações» (KAN-583): a linha diz o estado, e
   a página tem «Ativar», «Desligar» ou, numa falha, «Tentar outra vez». A
   linha também aparece fora da app para Android, e diz que só chegam por ela. */
'use strict';

/* Os textos da janela, da página e dos avisos (toast). A ligação à Política
   junta-se à frase politica (avtPolitica). */
var avtTextos = {
  titulo: 'Notificações',
  pergunta: 'Queres que a app te avise neste telemóvel quando houver alguma coisa na tua conta, como um pedido da equipa para a ver num pedido de ajuda teu?',
  oQueChega: 'A app avisa-te neste telemóvel quando houver alguma coisa na tua conta, como um pedido da equipa para a ver num pedido de ajuda teu.',
  desligar: 'Desligas quando quiseres em Definições → Notificações, ou nas definições de notificações do Android.',
  politica: 'Quem as entrega e o que recebe está na',
  politicaLigacao: 'Política de Privacidade',
  agoraNao: 'Agora não',
  ativar: 'Ativar',
  desligarBotao: 'Desligar',
  tentarOutraVez: 'Tentar outra vez',
  ligados: 'Ligadas: a app avisa-te neste telemóvel',
  aLigar: 'A ligar…',
  falhou: 'Não deu para ligar',
  desligados: 'Desligadas: este telemóvel não recebe notificações',
  semPermissao: 'Ativaste, mas as notificações da app estão desligadas no Android. Toca em «Ativar» para as ligares',
  avisoLigados: 'Notificações ativadas neste telemóvel.',
  avisoNaoLigou: 'Não deu para ligar as notificações. Tenta outra vez em Definições → Notificações.',
  avisoNao: 'As notificações ficam desligadas. Ativas quando quiseres em Definições → Notificações.',
  avisoDesligados: 'Notificações desligadas neste telemóvel.',
  avisoFalhou: 'Não deu para mudar as notificações. Tenta outra vez.',
  soNaApp: 'Só na app para Android',
  comoTer: 'As notificações só chegam pela app para Android, e ativam-se lá, nesta mesma página. Aqui, o que se passa na tua conta aparece no sino.',
  appSemElas: 'A app deste telemóvel ainda não as tem',
  comoAtualizar: 'Vê se há uma versão nova em Definições → App para Android. Até lá, o que se passa na tua conta aparece no sino.',
};
/* As esperas da janela: a primeira tentativa, e quantas no máximo. */
var avtLimites = { esperaMs: 1500, tentativas: 20 };
/* Os estados que a ponte pode dizer. */
var AVT_ESTADOS = /^(ligados|a-ligar|falhou|desligados|sem-permissao|indisponivel)$/;
/* Onde o aparelho guarda os códigos de falha já relatados (um relato por código). */
var AVT_RELATADOS = 'gi_avt_relatados';

// a janela já se abriu neste carregamento (não volta a abrir sozinha)
var avtPerguntou = false;
// o sim foi pedido e ainda não se disse como acabou
var avtEsperaSim = false;
// o temporizador da próxima tentativa, e quantas já houve
var avtTempo = null, avtTentativas = 0;
// a falha que a APK já tinha guardada viu-se neste carregamento
var avtViuNoArranque = false;
// o id da conta de que o GET /api/me já disse, neste carregamento, se falta aceitar os Termos ou confirmar o email
var avtContaLida = '';
/* O código de uma recusa do servidor que pode ser só um portão
   (worker/src/api.js:portaoDosTermos, portaoDoEmail). */
var AVT_RECUSADO = 'servidor-403';

/* ------------------------------------------------------------ a ponte */

/* A ponte das notificações da APK, se a há (35.0 e seguintes).
   Recebe: nada.
   Devolve: o window.Android, ou null. */
function avtPonte() {
  var A = window.Android;
  return A && typeof A.avisosEstado === 'function' && typeof A.avisosLigar === 'function' &&
    typeof A.avisosDesligar === 'function' ? A : null;
}

/* O estado das notificações neste telemóvel.
   Recebe: nada.
   Devolve: um dos AVT_ESTADOS; 'indisponivel' sem a ponte, ou com uma
   resposta que não se conhece. */
function avtEstado() {
  var A = avtPonte(), e = '';
  if (!A) return 'indisponivel';
  try { e = String(A.avisosEstado() || ''); } catch (x) { e = ''; }
  return AVT_ESTADOS.test(e) ? e : 'indisponivel';
}

/* Já se perguntou neste telemóvel (desde a última sessão nele)?
   Recebe: nada.
   Devolve: true/false (true sem a ponte: não há nada a perguntar). */
function avtPerguntado() {
  var A = avtPonte();
  if (!A || typeof A.avisosPerguntado !== 'function') return true;
  try { return String(A.avisosPerguntado()) === 'true'; } catch (e) { return true; }
}

/* ------------------------------------------------------------ o diagnóstico */

/* Uma mensagem da APK pronta a sair: sem carateres de controlo, sem
   nenhuma sequência que possa ser um identificador, uma chave ou um cookie
   (um JWT inteiro, e 20 ou mais carateres de base64 ou hexadecimal, trocados
   por «(...)»; só um nome de classe em CamelCase fica), e com 160 carateres
   no máximo. A APK já a limpa (Push.java:limparMensagem): isto é a segunda vez.
   Recebe: s — o texto (qualquer valor).
   Devolve: o texto limpo. */
function avtLimpar(s) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_.-]*/g, '(...)')
    .replace(/[A-Za-z0-9_+/=-]{20,}/g, function (x) { return /^[A-Z][a-z]+(?:[A-Z][a-z]+)+$/.test(x) ? x : '(...)'; })
    .trim().slice(0, 160);
}

/* O último passo do registo, que a APK 36.0 guarda (Android.avisosDiagnostico).
   Recebe: nada.
   Devolve: {codigo, mensagem} (a mensagem limpa), ou null sem a ponte nova
   ou com uma resposta que não se conhece. */
function avtDiagnostico() {
  var A = avtPonte(), d = null;
  if (!A || typeof A.avisosDiagnostico !== 'function') return null;
  try { d = JSON.parse(String(A.avisosDiagnostico() || '')); } catch (e) { return null; }
  var codigo = d && typeof d.codigo === 'string' ? d.codigo : '';
  if (!/^[a-z0-9-]{1,40}$/.test(codigo)) return null;
  return { codigo: codigo, mensagem: avtLimpar(d.mensagem) };
}

/* O registo deste telemóvel foi recusado por um portão da conta, ou pode ter
   sido: com os Termos novos por aceitar, ou o email por confirmar passados os
   7 dias, o servidor recusa toda a escrita, e a app para Android regista-se
   logo ao abrir. Não é uma falha: o registo volta a pedir-se quando o portão
   sai (avtContaPronta). Enquanto o /api/me não responde não se sabe, e
   espera-se por ele.
   Recebe: codigo — o do diagnóstico.
   Devolve: true/false. */
function avtNoPortao(codigo) {
  if (codigo !== AVT_RECUSADO) return false;
  if (!(window.CW && CW.user) || avtContaLida !== CW.user.id) return true;
  return !!(document.getElementById('cwTerms') || document.getElementById('cwEmail'));
}

/* A conta pode escrever no servidor: o GET /api/me respondeu, os Termos
   foram aceites ou o email foi confirmado (cloud/entrada.js, cloud/ajuda.js:
   CW.acceptTerms). Com um portão ainda à frente, não faz nada. Um registo
   recusado por ele pede-se outra vez, calado, sem esperar que a app volte ao
   ecrã; se o servidor o recusar de novo, já é uma falha, e relata-se
   (avtRelatar). Só há recusa depois do «Ativar»: nunca liga sem o sim.
   Recebe: nada.
   Devolve: true se voltou a pedir o registo. */
function avtContaPronta() {
  if (!(window.CW && CW.user)) return false;
  avtContaLida = CW.user.id;
  if (avtEstado() !== 'falhou') return false;
  var d = avtDiagnostico();
  if (!d || d.codigo !== AVT_RECUSADO || avtNoPortao(d.codigo)) return false;
  try { avtPonte().avisosLigar(); return true; } catch (e) { return false; }
}

/* Com o registo falhado, relata o porquê ao servidor (ajuda.js:reportErr, o
   POST /api/reports, que se lê com o scripts/ticket.mjs listar): «push:
   <código> (<mensagem>)», com a versão da APK. Uma vez por código neste
   aparelho. Nunca leva identificadores: só o código fixo e a mensagem limpa.
   Uma recusa por um portão da conta não se relata (avtNoPortao).
   Recebe: nada.
   Devolve: true se relatou. */
function avtRelatar() {
  if (avtEstado() !== 'falhou' || typeof reportErr !== 'function') return false;
  var d = avtDiagnostico();
  if (!d || avtNoPortao(d.codigo)) return false;
  var vistos = [];
  try { vistos = JSON.parse(localStorage.getItem(AVT_RELATADOS) || '[]'); } catch (e) { vistos = []; }
  if (!Array.isArray(vistos)) vistos = [];
  if (vistos.indexOf(d.codigo) > -1) return false;
  vistos.push(d.codigo);
  try { localStorage.setItem(AVT_RELATADOS, JSON.stringify(vistos.slice(-20))); } catch (e) {}
  var A = avtPonte(), apk = '?';
  try { if (A && typeof A.versaoApk === 'function') apk = String(A.versaoApk() || '?').slice(0, 24); } catch (e) {}
  reportErr('push: ' + d.codigo + (d.mensagem ? ' (' + d.mensagem + ')' : ''),
    'APK ' + apk + '\nestado: falhou\ncódigo: ' + d.codigo + '\nmensagem: ' + (d.mensagem || '(sem mensagem)'));
  return true;
}

/* ------------------------------------------------------------ a janela */

/* Falta perguntar: há sessão, a app tem as notificações, e ainda não se
   perguntou (nem neste carregamento, nem neste telemóvel).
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

/* A frase da Política de Privacidade, com a ligação que a abre por cima
   (ajuda.js:CW.readDoc): é lá que está quem entrega as notificações e onde.
   Recebe: escapar — a função que escapa o texto.
   Devolve: o HTML da frase. */
function avtPolitica(escapar) {
  return escapar(avtTextos.politica) + ' <a href="#" data-toca="camada" data-click="CW.readDoc(event,\'privacidade\')">' +
    escapar(avtTextos.politicaLigacao) + '</a>.';
}

/* A janela «Notificações», numa janela da casa: o que chega e onde se
   desliga, a ligação à Política de Privacidade, e «Agora não» e «Ativar»
   com o mesmo peso. Fechá-la sem responder conta como «Agora não».
   Recebe: nada.
   Devolve: a camada, ou null. */
function avtPerguntar() {
  if (typeof openModal !== 'function' || !avtPonte()) return null;
  avtPerguntou = true;
  var escapar = typeof esc === 'function' ? esc : function (s) { return String(s); };
  var L = openModal(avtTextos.titulo,
    '<div class="hint u-fs-14px">' + escapar(avtTextos.pergunta) + '</div>' +
    '<div class="hint u-mt-9px">' + escapar(avtTextos.desligar) + '</div>' +
    '<div class="hint u-mt-9px">' + avtPolitica(escapar) + '</div>',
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

/* A camada da janela das notificações, se é a de cima.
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

/* O sim (e o «Tentar outra vez»): a app guarda-o, pede a autorização do
   Android se faltar e regista (o fim chega por window.__avisosTelemovel).
   Recebe: nada.
   Devolve: true se a ponte o recebeu. */
function avtLigar() {
  var A = avtPonte();
  if (!A) return false;
  try { A.avisosLigar(); avtEsperaSim = true; return true; } catch (e) {
    if (typeof toast === 'function') avisoComAjuda(avtTextos.avisoFalhou, 'notificacoes');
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
  avtEsperaSim = false;
  try { A.avisosDesligar(); } catch (e) {
    if (dizer && typeof toast === 'function') avisoComAjuda(avtTextos.avisoFalhou, 'notificacoes');
    return false;
  }
  if (dizer && typeof toast === 'function') toast(avtTextos.avisoNao);
  return true;
}

/* Os botões da página: com as notificações ligadas ou a ligar, «Desligar»;
   numa falha, «Tentar outra vez» (o ligar) ou «Desligar»; senão «Ativar».
   Recebe: acao (opcional) — 'desligar' para desligar seja qual for o estado.
   Devolve: true se mudou alguma coisa. */
function avtMudarNasDefinicoes(acao) {
  var e = avtEstado();
  if (e === 'indisponivel') return false;
  avtPerguntou = true;
  if (acao === 'desligar' || e === 'ligados' || e === 'a-ligar') {
    var ok = avtDesligar(false);
    if (ok && typeof toast === 'function') toast(avtTextos.avisoDesligados);
    return ok;
  }
  return avtLigar();
}

/* A app diz o estado depois de o mudar (ou de voltar das definições do
   Android, ou de um passo do registo): a linha ou a página das Definições repinta-se,
   o fim do sim diz-se num aviso, e uma falha relata-se (avtRelatar).
   Recebe: estado — o de Android.avisosEstado.
   Devolve: nada. */
function avtEstadoMudou(estado) {
  if (avtEsperaSim && (estado === 'ligados' || estado === 'falhou') && typeof toast === 'function') {
    if (estado === 'ligados') toast(avtTextos.avisoLigados);
    else avisoComAjuda(avtTextos.avisoNaoLigou, 'notificacoes');
  }
  if (estado !== 'a-ligar') avtEsperaSim = false;
  if (estado === 'falhou') { try { avtRelatar(); } catch (e) {} }
  // ligou: uma falha que volte depois relata-se outra vez
  if (estado === 'ligados') { try { localStorage.removeItem(AVT_RELATADOS); } catch (e) {} }
  var aVista = typeof tab !== 'undefined' && tab === 'settings' && (!setPage || setPage === 'notificacoes');
  if (aVista && typeof render === 'function') { try { render(); } catch (e) {} }
}
/* O que a MainActivity chama depois de mudar as notificações (avisosNaPagina).
   Recebe: estado — o de Android.avisosEstado.
   Devolve: nada. */
window.__avisosTelemovel = function (estado) { try { avtEstadoMudou(String(estado || '')); } catch (e) {} };

/* ------------------------------------------------------------ as Definições */

/* Um botão da página das Definições, com a ação escrita por inteiro (a
   gramática das ações lê-a no código, eventos.js).
   Recebe: texto — o rótulo; primario — true para o botão principal;
   desligar — true para o «Desligar» de uma falha (avtMudarNasDefinicoes('desligar'));
   escapar — a função que escapa o texto.
   Devolve: o HTML do botão. */
function avtBotao(texto, primario, desligar, escapar) {
  var classe = primario ? 'btn primary' : 'btn';
  return desligar
    ? '<button type="button" class="' + classe + '" data-toca="dados" data-click="avtMudarNasDefinicoes(\'desligar\')">' + escapar(texto) + '</button>'
    : '<button type="button" class="' + classe + '" data-toca="dados" data-click="avtMudarNasDefinicoes()">' + escapar(texto) + '</button>';
}

/* A frase do estado das notificações, para a linha das Definições e para a
   página delas. Sem elas nesta app, diz onde as há: no browser (e no iPhone),
   na app para Android; numa app Android sem a ponte, ou sem os valores do
   Firebase, que a instalada não as tem.
   Recebe: nada.
   Devolve: a frase (texto). */
function avtFrase() {
  var e = avtEstado();
  if (e === 'indisponivel') return window.Android ? avtTextos.appSemElas : avtTextos.soNaApp;
  return { ligados: avtTextos.ligados, 'a-ligar': avtTextos.aLigar, falhou: avtTextos.falhou,
    'sem-permissao': avtTextos.semPermissao }[e] || avtTextos.desligados;
}

/* A página «Notificações» das Definições (KAN-583): o estado em palavras, o
   que chega, a ligação à Política e os botões que o mudam, com a explicação à
   vista de quem ativa. Sem elas nesta app, diz como as ter.
   Recebe: nada.
   Devolve: o HTML do cartão (texto). */
function avtCartao() {
  var e = avtEstado();
  var escapar = typeof esc === 'function' ? esc : function (s) { return String(s); };
  if (e === 'indisponivel') {
    return card(avtFrase(), '', '<div class="hint">' + escapar(window.Android ? avtTextos.comoAtualizar : avtTextos.comoTer) + '</div>');
  }
  var botoes = e === 'ligados' || e === 'a-ligar' ? avtBotao(avtTextos.desligarBotao, false, false, escapar)
    : e === 'falhou' ? avtBotao(avtTextos.tentarOutraVez, true, false, escapar) + avtBotao(avtTextos.desligarBotao, false, true, escapar)
    : avtBotao(avtTextos.ativar, true, false, escapar);
  return card('Neste telemóvel', '',
    '<div class="hint" id="avtEstado">' + escapar(avtFrase()) + '</div>' +
    '<div class="hint u-mt-9px">' + escapar(avtTextos.oQueChega) + '</div>' +
    '<div class="hint u-mt-9px">' + avtPolitica(escapar) + '</div>' +
    '<div class="toolbar u-mt-11px">' + botoes + '</div>');
}

SUBPAGE.notificacoes = { label: 'Notificações', sub: 'No telemóvel, mesmo com a app fechada' };
var _vSettingsAvt = vSettings;
vSettings = function () {
  if (setPage === 'notificacoes') return backRow + avtCartao();
  return _vSettingsAvt();
};
linhaDefinicoes({ sec: 'comunicacoes', ordem: 30, page: 'notificacoes', label: avtTextos.titulo, icon: 'bell', sub: avtFrase,
  se: function () { return !!(window.CW && CW.user && CW.user.id); } });

/* ------------------------------------------------------------ os embrulhos */

/* Depois de cada render (com sessão), agenda a pergunta se falta fazê-la, e
   no primeiro relata a falha que a APK já tinha guardada; o render do
   vizinho que o carrossel pinta às escondidas não conta. */
var avtRenderDeAntes = render;
render = function () {
  var r = avtRenderDeAntes.apply(this, arguments);
  if (!(typeof _pintarAParte !== 'undefined' && _pintarAParte)) {
    try { avtAgendar(); } catch (e) {}
    if (!avtViuNoArranque && window.CW && CW.user && avtPonte()) {
      avtViuNoArranque = true;
      try { avtRelatar(); } catch (e) {}
    }
  }
  return r;
};
