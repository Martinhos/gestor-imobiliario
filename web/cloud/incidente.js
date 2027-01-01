/* ===== A FAIXA DE INCIDENTE (KAN-526) ===== */
/* Quando a equipa já sabe de um problema, liga um incidente no back office
   (worker/src/equipa-incidente.js), e quem abre a app lê-o numa faixa no topo:
   o que se passa, e que já está a ser tratado.

   QUANDO SE LÊ
   Não há um relógio próprio. O GET /api/incidente vai com momentos que já
   existem: o arranque, o voltar à app, o voltar da rede, a leitura do estado
   no ciclo da sincronização (nucleo.js:syncCycle) e a entrada na Ajuda. Entre
   leituras passam pelo menos INC.espaco (INC.naAjuda ao entrar na Ajuda),
   menos no arranque e ao voltar a rede, que perguntam sempre; e a resposta
   guarda-se um minuto no browser. É público: funciona sem sessão, porque o
   problema pode ser a própria entrada.

   SEM REDE, OU COM O SERVIDOR EM BAIXO
   O último incidente lido fica no aparelho, com a hora do fim: a faixa
   aparece na mesma e desliga-se sozinha a essa hora. Um aparelho que ainda
   não o tinha lido não o mostra.

   ONDE
   No sítio fixo do index.html (#hdrIncidente), no fluxo da página, por cima
   da faixa do email; no ecrã de entrada (#entIncidente), quando é da app
   toda; e por cima do formulário de um pedido de ajuda (ajuda.js:CW.newTicket),
   seja de que separador for e mesmo depois de fechada a faixa.

   SEM EMPURRAR O QUE SE ESTÁ A TOCAR
   A faixa ocupa espaço, e por isso só entra com a página parada no topo
   (incParada). Trocar de separador não espera: o ecrã muda todo. */

/* Os números da faixa, em ms: entre leituras, entre leituras ao entrar na
   Ajuda, o tempo sem mexer para a página contar como parada, e a diferença a
   partir da qual se acerta o fim pela hora do servidor. */
var INC = { espaco: 300000, naAjuda: 60000, parada: 500, relogio: 120000 };
// o incidente como o servidor o deu ({id, texto, onde, ate}), e o que a pessoa fechou
var LS_INC = 'gi_incidente', LS_INC_FECHADO = 'gi_incidente_fechado';
var incLidoEm = 0;        // quando se perguntou pela última vez
var incFim = 0;           // o temporizador da hora do fim
var incMexeuEm = 0;       // o último toque, tecla ou rolagem
var incDedo = false;      // há um dedo (ou o botão do rato) em baixo
var incEspera = 0;        // o temporizador de quem espera que a página pare
var incPorPintar = false; // há uma mudança à espera disso
var incSitioAntes = '';   // o separador e a página da última pintura

/* O incidente que está a valer, lido do aparelho.
   Devolve: {id, texto, onde, ate}, ou null sem nenhum ou com a hora passada. */
function incAtual() {
  try {
    var i = JSON.parse(localStorage.getItem(LS_INC) || 'null');
    return i && i.id && typeof i.texto === 'string' && i.texto && Number(i.ate) > Date.now() ? i : null;
  } catch (e) { return null; }
}

/* O que identifica um incidente fechado: um texto novo, ou outro incidente com
   o mesmo texto, volta a aparecer; mudar só a hora ou o separador, não.
   Recebe: i — o incidente.
   Devolve: a chave (texto). */
function incChave(i) { return i.id + ' ' + i.texto; }

/* Pergunta ao servidor que incidente há, guarda a resposta e acerta a faixa.
   Uma falha (sem rede, servidor ou base em baixo) deixa o que o aparelho já
   sabia, que acaba à sua hora. Não corre na vista da equipa (app/leitura.js).
   Recebe: espaco (opcional) — não perguntar se a última vez foi há menos
   destes ms.
   Devolve: Promise que resolve quando acabar (nunca rejeita). */
function incLer(espaco) {
  if (window.CW_LEITURA || (espaco && Date.now() - incLidoEm < espaco)) return Promise.resolve();
  incLidoEm = Date.now();
  return new Promise(function (ok) { ok(fetch('/api/incidente', { credentials: 'same-origin' })); })
    .then(function (r) { return r && r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !('incidente' in d)) return;
      var i = d.incidente;
      if (i) {
        // um aparelho com a hora errada acaba à hora do servidor
        var desvio = Date.now() - Number(d.agora);
        if (Math.abs(desvio) > INC.relogio) i.ate = Number(i.ate) + desvio;
        localStorage.setItem(LS_INC, JSON.stringify(i));
      } else localStorage.removeItem(LS_INC);
      incAcertar();
    })
    .catch(function () { /* fica com o que já sabia */ });
}

/* Se a faixa se vê no ecrã onde se está: num incidente da app toda, em todos;
   num de um separador, nesse e na Ajuda. Fechada, em nenhum.
   Recebe: i — o incidente, ou null.
   Devolve: true ou false. */
function incAqui(i) {
  if (!i) return false;
  try { if (localStorage.getItem(LS_INC_FECHADO) === incChave(i)) return false; } catch (e) {}
  return i.onde === 'toda' || i.onde === tab || incNaAjuda();
}
// Devolve: true na página «Ajuda e sugestões».
function incNaAjuda() { return tab === 'settings' && setPage === 'ajuda'; }

/* O miolo da faixa: o que se passa e a frase de sempre. Fora do separador
   dele, diz qual é.
   Recebe: i — o incidente; comSitio — true para dizer o separador; fim
   (opcional) — uma frase a mais.
   Devolve: o HTML, com o texto da equipa escapado. */
function incMiolo(i, comSitio, fim) {
  var t = comSitio && i.onde !== 'toda' ? TABS.find(function (x) { return x.id === i.onde; }) : null;
  return '<span class="faixa-inc-ic">' + ic('aviso', 18) + '</span><p><b>' + esc(i.texto) + '</b> ' +
    '<span>' + (t ? 'No separador ' + esc(t.label) + '. ' : '') + 'Já se sabe e está a ser tratado.' + (fim ? ' ' + fim : '') + '</span></p>';
}

/* A página está parada: nenhum dedo em baixo e nada mexido há pouco. Para
   entrar, também no topo, sem janela aberta e sem um campo a ser escrito.
   Recebe: aEntrar — true para a faixa entrar, false para sair.
   Devolve: true ou false. */
function incParada(aEntrar) {
  if (incDedo || Date.now() - incMexeuEm < INC.parada) return false;
  return !aEntrar || (!(window.scrollY > 4) && !modalStack.length && !aEscreverNumCampo());
}

/* Acerta a faixa com o que está a valer: no topo da app, no ecrã de entrada e
   no pedido de ajuda aberto. Sem mudança não mexe no DOM, para o leitor de
   ecrã não a repetir. Se a página não está parada, fica para quando parar
   (incMexeu) ou para o próximo ecrã. Arma também o fim à hora marcada.
   Recebe: jaMuda (opcional) — true quando o ecrã está a mudar todo.
   Devolve: nada. */
function incAcertar(jaMuda) {
  if (window.CW_LEITURA) return;
  var i = incAtual();
  clearTimeout(incFim);
  clearTimeout(incEspera);
  incPorPintar = false;
  if (i) incFim = setTimeout(function () { incAcertar(); }, Math.max(0, Number(i.ate) - Date.now()) + 50);
  incPor('entIncidente', i && i.onde === 'toda' ? '<div class="faixa-inc">' + incMiolo(i) + '</div>' : '', jaMuda);
  incPor('tkIncidente', incidenteNoPedido(), jaMuda);
  incPor('hdrIncidente', incAqui(i) ? '<div class="faixa-inc">' + incMiolo(i, tab !== i.onde) +
    '<button type="button" class="faixa-inc-x" aria-label="Fechar" title="Fechar" data-toca="vista" data-click="CW.incidenteFechar()">' + ic('x', 18) + '</button></div>' : '', jaMuda);
}

/* Escreve a faixa num dos sítios dela, se mudou e se pode ser agora.
   Recebe: id — o do elemento; html — a faixa, ou '' para a tirar; ja — true
   para não esperar que a página pare.
   Devolve: nada. */
function incPor(id, html, ja) {
  var el = document.getElementById(id);
  if (!el) return;
  // a do pedido de ajuda nasce escrita com a janela (ajuda.js:CW.newTicket)
  if (el._inc == null) el._inc = el.firstChild ? incidenteNoPedido() || 'já passou' : '';
  if (el._inc === html) return;
  if (!ja && !incParada(!!html)) {
    incPorPintar = true;
    if (!incParada(false)) incEsperar();
    return;
  }
  el._inc = html;
  el.innerHTML = html;
}

/* Volta a tentar quando a página tiver parado. Com ela rolada, com uma janela
   aberta ou com um dedo em baixo não fica a perguntar: o próximo gesto volta a
   marcar (incMexeu).
   Devolve: nada. */
function incEsperar() {
  clearTimeout(incEspera);
  incEspera = setTimeout(function () { if (incParada(false)) incAcertar(); }, INC.parada + 50);
}

/* Regista que a pessoa mexeu na página, e volta a marcar o que ficou à espera.
   Recebe: ev — o evento (dedo, tecla ou rolagem).
   Devolve: nada. */
function incMexeu(ev) {
  incMexeuEm = Date.now();
  // a rolagem com o dedo acaba em pointercancel, e o dedo continua em baixo até ao touchend
  if (ev.type === 'pointerdown') incDedo = true;
  else if (ev.type === 'pointerup' || ev.type === 'touchend' || ev.type === 'touchcancel') incDedo = false;
  if (incPorPintar) incEsperar();
}

/* A faixa dentro do formulário de um pedido de ajuda: qualquer incidente, de
   qualquer separador, mesmo que a pessoa a tenha fechado no topo.
   Devolve: o HTML, ou '' sem nenhum. */
function incidenteNoPedido() {
  var i = incAtual();
  return i ? '<div class="faixa-inc">' + incMiolo(i, true, 'Se é isto, não precisas de enviar um pedido.') + '</div>' : '';
}

/* O «Fechar» da faixa: fica fechada neste aparelho até o texto mudar.
   Devolve: nada. */
CW.incidenteFechar = function () {
  var i = incAtual();
  if (i) { try { localStorage.setItem(LS_INC_FECHADO, incChave(i)); } catch (e) {} }
  incAcertar(true);
};

/* Depois de cada pintura: se se mudou de separador ou de página, a faixa
   acerta-se logo, e a entrada na Ajuda volta a perguntar. O vizinho que o
   carrossel pinta à parte não conta. */
var incRenderDeAntes = render;
render = function () {
  var r = incRenderDeAntes.apply(this, arguments);
  if (!(typeof _pintarAParte !== 'undefined' && _pintarAParte)) {
    try {
      var sitio = tab + ' ' + (setPage || '');
      var mudou = sitio !== incSitioAntes;
      incSitioAntes = sitio;
      incAcertar(mudou);
      if (mudou && incNaAjuda()) incLer(INC.naAjuda);
    } catch (e) {}
  }
  return r;
};

if (!window.CW_LEITURA) {
  ['pointerdown', 'pointerup', 'touchend', 'touchcancel', 'keydown', 'scroll'].forEach(function (t) {
    document.addEventListener(t, incMexeu, { capture: true, passive: true });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    incAcertar();   // os temporizadores param em segundo plano: a hora pode ter passado
    incLer(INC.espaco);
  });
  window.addEventListener('online', function () { incLer(); });
  incAcertar(true);   // o que o aparelho já sabia, antes de a rede responder
  incLer();
}
/* ===== fim: a faixa de incidente ===== */
