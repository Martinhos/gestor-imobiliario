/* Documentos legais, aceitacao dos termos e pedidos de ajuda. */
'use strict';

/* ---------------- pedidos de ajuda e sugestões ---------------- */

/* O selo de cada estado de um pedido, nas cores do canvas (M-Ajuda): o que
   chegou e ninguém viu é cobalto (como o «por confirmar»), o que está a ser
   tratado é âmbar, e o concluído é verde. */
var TK_STATUS = {
  criado: { label: 'Recebido', cor: '' },
  resolucao: { label: 'Em resolução', cor: 'amber' },
  concluido: { label: 'Concluído', cor: 'in' },
};
CW.tickets = null;          // null: ainda não sabemos; [] : não há pedidos
CW._ticketsFalhou = false;  // a última leitura falhou — diz-se, e só se tenta de novo a pedido

// Vai buscar os pedidos do utilizador à API, um pedido de cada vez; quando a
// resposta chega (ou falha), repinta a página de Ajuda se ela estiver à
// vista (e a ficha de um pedido aberta por cima, que o render refresca). A
// falha NÃO é uma lista vazia: «ainda não enviaste nenhum pedido» dito a
// quem tem pedidos em curso parece perda de dados (docs/design.md, «A app
// não afirma nem decide antes de saber»). Uma releitura não esvazia a lista
// que já se tem: fica a de antes até chegar a nova, e uma releitura que
// falha também a deixa (KAN-545). Guarda a marca dos pedidos
// (rotas/tickets.js:marcaDosPedidos), que diz se eles mudaram desde então.
// Devolve: nada — enche CW.tickets (ou marca a falha) e repinta a Ajuda.
function loadTickets() {
  if (CW._ticketsAPedir) return;
  CW._ticketsAPedir = true;
  var repinta = function () { if (tab === 'settings' && setPage === 'ajuda') render(); };
  api('GET', '/api/tickets')
    .then(function (r) {
      CW._ticketsAPedir = false; CW._ticketsFalhou = false; CW.tickets = r.tickets || []; CW._ticketsMarca = r.marca || '';
      repinta(); ajAbrirPedidoGuardado(); ajDizPedidoAberto();
    })
    .catch(function () { CW._ticketsAPedir = false; if (CW.tickets === null) CW._ticketsFalhou = true; repinta(); });
}

/* Os pedidos mudaram no servidor desde a última vez que se leram? A marca
   vem com a autorização (rotas/autorizacao.js:estadoDe): quem lê a
   autorização ao voltar à app fica a saber, sem ler os pedidos todos, que um
   foi concluído ou respondido (KAN-545). Sem pedidos lidos, não há o que
   reler: a Ajuda lê-os ao abrir.
   Recebe: marca — a marca que o servidor mandou agora.
   Devolve: true quando há pedidos lidos e a marca é outra. */
function pedidosMudaram(marca) {
  return CW.tickets !== null && !!marca && marca !== CW._ticketsMarca;
}

// «Tentar de novo» depois de uma falha a carregar os pedidos.
// Devolve: nada — volta a pedir e repinta.
CW.ticketsDeNovo = function () {
  CW._ticketsFalhou = false;
  loadTickets();
  render();
};

/* O dia de um instante, em dd/mm/aaaa, no dia LOCAL e não no de UTC: um
   pedido das 23h30 de Lisboa aparecia com o dia seguinte.
   Recebe: ms — o instante em milissegundos.
   Devolve: a data (texto). */
function diaDoPedidoAjuda(ms) {
  var d = new Date(ms);
  return dPT(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
}

/* O último dia para reabrir um pedido, em Lisboa: o prazo acaba com esse dia
   (rotas/tickets.js:reabrirAte), e fora de Portugal a hora local já é a do
   dia seguinte.
   Recebe: ms — o fim do prazo.
   Devolve: a data, em dd/mm/aaaa. */
function ultimoDiaDoPedido(ms) {
  return new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(ms));
}

/* O selo do estado e «Problema · 12/10/2026», a cabeça de um pedido na
   linha e na janela de leitura. O estado vê-se pela cor do texto do selo
   (estilos.css:.badge), que o escuro forçado não apaga.
   Recebe: x — o pedido, como vem da API; resto (opcional) — HTML a seguir à data.
   Devolve: o HTML da cabeça (texto). */
function cabecaDoPedidoAjuda(x, resto) {
  var st = TK_STATUS[x.status] || TK_STATUS.criado;
  return '<span class="aj-pedido-cab"><span class="badge' + (st.cor ? ' ' + st.cor : '') + '">' + st.label + '</span>' +
    '<span class="small num">' + (x.kind === 'dados' ? 'Os meus dados' : x.kind === 'sugestao' ? 'Sugestão' : 'Problema') + ' · ' + diaDoPedidoAjuda(x.created_at) + '</span>' +
    (resto || '') + '</span>';
}

/* Um pedido ao suporte como linha do cartão «Os teus pedidos» (o canvas
   M-Ajuda): o selo do estado e «Problema · 12/10/2026» numa linha, o
   assunto por baixo, e a última resposta da equipa, quando há, numa caixa à
   parte. A linha é um botão: tocar abre o pedido inteiro, só de leitura
   (ajuda.js:CW.pedidoAbrir — ler primeiro, KAN-229). É um <button>, por isso
   só leva spans (estilos.css, o bloco da Ajuda, dá-lhes o bloco).
   Recebe: x — o pedido, como vem da API ({id, subject, kind, status, created_at, reply}).
   Devolve: o HTML da linha (texto). */
function linhaDoPedidoAjuda(x) {
  return '<button type="button" class="aj-pedido" data-toca="camada" data-click="CW.pedidoAbrir(\'' + jsq(x.id) + '\')">' +
    cabecaDoPedidoAjuda(x, ic('chevR', 18)) +
    '<span class="aj-pedido-tit">' + esc(x.subject) + '</span>' +
    marcaDaAutorizacao(x) +
    (x.reply ? '<span class="aj-resposta"><b>Equipa Rendorium:</b> ' + esc(x.reply) + '</span>' : '') +
    '</button>';
}

/* O corpo da janela de leitura de um pedido: a cabeça (estado, tipo e data),
   o assunto, o que a pessoa escreveu, e as respostas da equipa pela ordem em
   que foram dadas, cada uma com o dia e a hora (o fio do GET /api/tickets,
   rotas/tickets.js:comAsRespostas; sem ele, a reply). Se a pessoa acrescentou
   alguma coisa (KAN-534), é uma conversa, e cada mensagem diz de quem é. Sem
   resposta, diz que ainda não há e onde ela vai chegar. Um concluído diz até
   quando se pode reabrir, ou que já se abre um pedido novo. Com um pedido da equipa para ver a
   conta, o bloco dele (blocoDaAutorizacao).
   Recebe: x — o pedido, como vem da API.
   Devolve: o HTML do corpo (texto). */
function corpoDoPedidoAjuda(x) {
  var rs = (x.respostas && x.respostas.length) ? x.respostas
    : (x.reply ? [{ texto: x.reply, at: x.updated_at }] : []);
  var hora = function (ms) {
    var d = new Date(ms);
    return diaDoPedidoAjuda(ms) + ', ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  var ms = x.mensagens || [], conversa = ms.some(function (m) { return m.de === 'pessoa'; });
  /* o pedido da equipa para ver a conta neste pedido (KAN-528): à espera de
     resposta vai logo a seguir ao assunto, que é o que a pessoa veio ver; o
     estado (autorizada, recusada, acabou) vai no fim; sem nenhum, nada */
  var az = blocoDaAutorizacao(x), azEspera = az.indexOf('az-pedido') > -1;
  return '<div class="aj-ler">' +
    cabecaDoPedidoAjuda(x) +
    '<p class="aj-ler-tit">' + esc(x.subject) + '</p>' +
    (azEspera ? az : '') + blocoDaCopia(x) +
    '<div class="aj-ler-bloco"><div class="flabel">' + textosDoPedido(x.kind).rotulo + '</div>' +
      '<p class="aj-ler-texto">' + esc(x.body || '') + '</p>' + capturasNaFicha(x.capturas) + '</div>' +
    '<div class="aj-ler-bloco"><div class="flabel">' + (conversa ? 'Conversa' : rs.length === 1 ? 'Resposta da equipa' : 'Respostas da equipa') + '</div>' +
      (conversa
        ? ms.map(function (m) {
          var minha = m.de === 'pessoa';
          return '<div class="' + (minha ? 'aj-minha' : 'aj-resposta') + ' aj-ler-resp"><span class="small"><b>' + (minha ? 'Tu' : 'Equipa') + '</b> · <span class="num">' + hora(m.at) + '</span></span>' +
            '<p class="aj-ler-texto">' + esc(m.texto) + '</p>' + capturasNaFicha(m.capturas) + '</div>';
        }).join('')
        : rs.length
        ? rs.map(function (r) {
          return '<div class="aj-resposta aj-ler-resp"><span class="small num">' + (r.at ? hora(r.at) : '') + '</span>' +
            '<p class="aj-ler-texto">' + esc(r.texto) + '</p></div>';
        }).join('')
        : '<p class="hint aj-ler-sem">Ainda sem resposta. Quando a equipa responder, a resposta aparece aqui e chega-te por email.</p>') +
    '</div>' +
    (x.dados && x.status !== 'concluido' ? '<p class="hint aj-ler-sem">A resposta chega até ' + dPT(x.dados.prazo) + '.</p>' : '') +
    (x.status !== 'concluido' || !x.reabrirAte ? ''
      : pedidoReabre(x) ? '<p class="hint aj-ler-sem">Se não ficou resolvido, podes dizê-lo aqui até ' + ultimoDiaDoPedido(x.reabrirAte) + '.</p>'
      : '<p class="hint aj-ler-sem">Este pedido foi concluído há mais de 30 dias. Se voltou a acontecer, abre um pedido novo.</p>') +
    (azEspera ? '' : az) +
    '</div>';
}

/* A cópia dos dados que a equipa enviou neste pedido (KAN-523), enquanto se
   pode descarregar.
   Recebe: x — o pedido, como vem da API.
   Devolve: o HTML, ou '' sem nenhuma. */
function blocoDaCopia(x) {
  var c = x.dados && x.dados.copia;
  return c ? '<div class="aj-copia"><div class="flabel">A cópia dos teus dados</div>' +
    '<p class="aj-ler-texto">Tem os imóveis, os contratos, as pessoas, os movimentos e as definições, os teus pedidos de ajuda e o registo do que fizeste na app. ' +
      'Ao descarregares, podes levar também as fotografias e os documentos. Podes descarregá-la até ' + dPT(c.ate) + '; depois apaga-se.</p>' +
    '<button type="button" class="btn primary" data-toca="dados" data-click="CW.copiaDescarregar(\'' + jsq(c.id) + '\')">' + ic('down', 16) + 'Descarregar</button></div>' : '';
}

/* Descarrega a cópia dos dados de um pedido, com a sessão de quem a pediu.
   O ficheiro do servidor só tem os dados: os anexos junta-os a app, no
   aparelho, como na cópia das Definições (copias-anexos.js:abrirCopia).
   Recebe: id — a cópia.
   Devolve: nada — abre a janela da cópia, ou avisa. */
CW.copiaDescarregar = function (id) {
  if (soLeituraSemFicheiro()) return;
  api('GET', '/api/tickets/copias/' + encodeURIComponent(id))
    .then(abrirCopia)
    .catch(function (e) { toast((e && e.message) || 'Não foi possível descarregar a cópia.'); loadTickets(); });
};

/* Um pedido concluído que a pessoa ainda pode reabrir: até à hora que o
   servidor mandou (rotas/tickets.js:reabrirAte), que volta a conferir.
   Recebe: x — o pedido, como vem da API.
   Devolve: true ou false. */
function pedidoReabre(x) { return x.status === 'concluido' && Date.now() <= Number(x.reabrirAte || 0); }

/* ---------------- a equipa vê a conta, com autorização num pedido (KAN-528) ---------------- */

/* O estado de cada pedido e quem viu, como vem do GET
   /api/conta/autorizacao-equipa (rotas/autorizacao.js): { pedidos: { <id>:
   { estado, pedidaAt, aceiteAt, expiraAt, fimAt, motivo, assunto } },
   vistas, marca }; null enquanto não se sabe; a falha marca-se à parte e não
   passa por «não há nada». */
CW.autorizacao = null;
CW._autzFalhou = false;
CW._autzEm = 0;             // quando chegou a última leitura (ms)

// os dias da semana, pelo getDay() (0 é domingo)
var DIAS_DA_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

/* O dia e a hora de um instante, no fuso do aparelho: «19/12, 10:40», com o
   ano só quando não é o deste ano («12/12/2025, 10:40»).
   Recebe: ms — o instante em milissegundos.
   Devolve: o texto. */
function diaEHoraDaAutorizacao(ms) {
  var d = new Date(ms), p = function (n) { return String(n).padStart(2, '0'); };
  return p(d.getDate()) + '/' + p(d.getMonth() + 1) + (d.getFullYear() !== new Date().getFullYear() ? '/' + d.getFullYear() : '') +
    ', ' + p(d.getHours()) + ':' + p(d.getMinutes());
}

/* Até quando vale a autorização, com o dia da semana: «sábado, 19/12, 10:40».
   Recebe: ms — o instante em milissegundos.
   Devolve: o texto. */
function ateQuandoAutorizada(ms) {
  return DIAS_DA_SEMANA[new Date(ms).getDay()] + ', ' + diaEHoraDaAutorizacao(ms);
}

/* O pedido de autorização de um pedido, como a última leitura o trouxe, com
   o relógio do aparelho a mandar no prazo (a página pode ficar aberta para lá
   dele): um à espera ou em vigor cujo prazo passou já acabou.
   Recebe: id — o id do pedido.
   Devolve: { estado, pedidaAt, aceiteAt, expiraAt, fimAt, motivo, assunto }
   ou null, sem nenhum. */
function autorizacaoDoPedido(id) {
  var ps = CW.autorizacao && CW.autorizacao.pedidos;
  var a = ps && Object.prototype.hasOwnProperty.call(ps, id) ? ps[id] : null;
  if (!a) return null;
  if ((a.estado === 'pedida' || a.estado === 'em-vigor') && !(a.expiraAt > Date.now())) {
    return Object.assign({}, a, { estado: 'acabou', fimAt: a.expiraAt });
  }
  return a;
}

/* Vai buscar o estado e as vistas ao servidor, uma leitura de cada vez, e
   repinta a Ajuda (e a ficha de um pedido aberta por cima, que o render
   refresca) quando chegam ou falham. Com a resposta, o sino fica a saber
   dos pedidos da equipa para ver a conta (KAN-527-6, sinoDosPedidosDaEquipa),
   e, se a marca dos pedidos mudou, relê-os (KAN-545).
   Recebe: nada.
   Devolve: nada — enche CW.autorizacao (ou marca a falha). */
function carregarAutorizacao() {
  if (CW._autzAPedir) return;
  CW._autzAPedir = true;
  var repinta = function () { if (tab === 'settings' && setPage === 'ajuda') render(); };
  api('GET', '/api/conta/autorizacao-equipa')
    .then(function (r) {
      var antes = chaveDosPedidosDaEquipa();
      CW._autzAPedir = false; CW._autzFalhou = false; CW.autorizacao = r || { pedidos: {}, vistas: [] }; CW._autzEm = Date.now();
      if (pedidosMudaram(r && r.marca)) loadTickets();
      repinta();
      sinoDosPedidosDaEquipa(antes);
    })
    .catch(function () { CW._autzAPedir = false; CW._autzFalhou = true; repinta(); });
}

/* Os pedidos da equipa para ver a conta à espera da minha resposta, para o
   sino (notificacoes.js:notifPedidos, KAN-527-6): os 'pedida' da última
   leitura, com o relógio do aparelho a mandar no prazo (autorizacaoDoPedido:
   um que passou do prazo já acabou e sai). Sem leitura, nenhum.
   Recebe: nada.
   Devolve: array de { pedidoId, assunto, motivo, expiraAt }, do mais antigo
   para o mais recente. */
CW.pedidosDaEquipa = function () {
  var ps = (CW.autorizacao && CW.autorizacao.pedidos) || {};
  return Object.keys(ps).map(function (id) {
    var a = autorizacaoDoPedido(id);
    return a && a.estado === 'pedida' ? { pedidoId: id, assunto: a.assunto || '', motivo: a.motivo || '', expiraAt: a.expiraAt, pedidaAt: a.pedidaAt || 0 } : null;
  }).filter(Boolean).sort(function (x, y) { return x.pedidaAt - y.pedidaAt; });
};

/* A chave do que o sino mostra dos pedidos da equipa: os ids, por ordem.
   Recebe: nada.
   Devolve: o texto (vazio sem nenhum). */
function chaveDosPedidosDaEquipa() {
  return CW.pedidosDaEquipa().map(function (e) { return e.pedidoId; }).join(',');
}

/* Depois de ler a autorização: o sino volta a contar, e, se os pedidos da
   equipa à espera mudaram, a vista geral (o «Pede atenção») e a janela do
   sino aberta refazem-se. Noutro ecrã, só o sino.
   Recebe: antes — a chave de antes da leitura (chaveDosPedidosDaEquipa).
   Devolve: nada. */
function sinoDosPedidosDaEquipa(antes) {
  try { if (typeof notifSino === 'function') notifSino(); } catch (e) {}
  if (chaveDosPedidosDaEquipa() === antes) return;
  try {
    var topo = typeof modalTop === 'function' ? modalTop() : null;
    if (topo && topo.title === 'Pede atenção' && typeof notifModal === 'function') notifModal(typeof _atencaoFiltro === 'string' ? _atencaoFiltro : '');
    else if (!topo && tab === 'dashboard') render();
  } catch (e) {}
}

/* Abre, a partir do sino, o pedido de ajuda em que a equipa pede para ver
   a conta: a Ajuda, com esse pedido aberto à frente (o mesmo destino do
   email e da notificação do telemóvel, ajPedidoDoEndereco); se os pedidos
   ainda não chegaram, abre quando chegarem (ajAbrirPedidoGuardado).
   Recebe: id — o id do pedido.
   Devolve: nada. */
CW.pedidoDaEquipaAbrir = function (id) {
  if (!AJ_ID_PEDIDO.test(String(id || ''))) return;
  CW._pedidoAAbrir = String(id).toLowerCase();
  go('settings');
  goSet('ajuda');
  ajAbrirPedidoGuardado();
};

/* Relê, ao entrar, ao voltar à app, de 3 em 3 minutos com ela à vista e
   depois de uma leitura do estado com mudanças, o que o servidor sabe dos
   pedidos de ajuda: a autorização (o sino, KAN-527-6, e a
   marca dos pedidos, que relê a lista quando ela mudou, KAN-545); com a
   Ajuda à vista, também a lista. No máximo uma vez em AJ_RELER_MS, e sem
   sessão nada. Numa vista da equipa (app/leitura.js) é igual: só lê, e quem
   vê a conta vê o sino como a pessoa o vê.
   Recebe: nada.
   Devolve: nada. */
function ajReler() {
  if (!(CW.user && CW.user.id)) return;
  var agora = Date.now();
  if (agora - (CW._ajRelidoEm || 0) < AJ_RELER_MS) return;
  CW._ajRelidoEm = agora;
  if (tab === 'settings' && setPage === 'ajuda') loadTickets();
  carregarAutorizacao();
}
// de quanto em quanto tempo, no máximo, o ajReler volta ao servidor (ms)
var AJ_RELER_MS = 20000;
// quanto depois de entrar se lê a autorização (ms): o arranque tem prioridade
var AJ_ARRANQUE_MS = 3000;
// de quanto em quanto tempo se relê com a app à vista, para o sino (ms; o PULL_MS do estado)
var AJ_CICLO_MS = 180000;

/* Depois de entrar: a primeira leitura para o sino (KAN-527-6), passado o
   arranque, e, enquanto a app estiver à vista, uma de AJ_CICLO_MS em
   AJ_CICLO_MS (um pedido da equipa chega com a app aberta). Os relógios não
   prendem quem os corre (unref, nos testes); o ciclo arma-se uma vez só.
   Recebe: nada.
   Devolve: nada. */
function ajRelerComOTempo() {
  var solto = function (h) { try { if (h && h.unref) h.unref(); } catch (e) {} };
  solto(setTimeout(function () { try { CW._ajRelidoEm = 0; ajReler(); } catch (e) {} }, AJ_ARRANQUE_MS));
  if (CW._ajCiclo) return;
  CW._ajCiclo = setInterval(function () {
    try { if (document.visibilityState !== 'hidden') ajReler(); } catch (e) {}
  }, AJ_CICLO_MS);
  solto(CW._ajCiclo);
}

// «Tentar de novo» depois de uma falha a ler a autorização.
// Devolve: nada — volta a pedir e repinta.
CW.autorizacaoDeNovo = function () {
  CW._autzFalhou = false;
  carregarAutorizacao();
  render();
};

/* O bloco da ficha de um pedido: o que a equipa pede e os botões, ou o
   estado da autorização desse pedido. À espera: «A equipa pede para ver a
   tua conta para resolver este pedido», o que vê, o que não pode, quanto
   tempo vale, e «Recusar» e «Autorizar». Em vigor: até quando, e «Remover a
   autorização». Recusada ou acabada, uma frase, só enquanto o pedido está
   aberto. Antes de saber não afirma nada; se não deu para ler, diz isso. À
   espera, o motivo que a equipa escreveu vai por cima das regras.
   Recebe: x — o pedido, como vem do GET /api/tickets.
   Devolve: o HTML do bloco (texto), ou '' sem nada a dizer. */
function blocoDaAutorizacao(x) {
  if (CW.autorizacao === null) {
    if (x.status === 'concluido') return '';
    return CW._autzFalhou
      ? '<div class="aj-ler-bloco"><p class="small az-frase">Não deu para saber se a equipa pediu para ver a tua conta.</p>' +
        '<div class="az-botoes"><button type="button" class="btn sm" data-toca="dados" data-click="CW.autorizacaoDeNovo()">Tentar de novo</button></div></div>'
      : '';
  }
  var a = autorizacaoDoPedido(x.id);
  if (!a) return '';
  var id = jsq(x.id);
  if (a.estado === 'pedida') {
    /* o motivo da equipa, por cima das regras e dos botões (KAN-527-7): é a
       primeira coisa que se lê antes de decidir */
    return '<div class="aj-ler-bloco az-pedido"><div class="flabel">A equipa pede para ver a tua conta para resolver este pedido</div>' +
      (a.motivo ? '<p class="az-motivo">A equipa quer ver a tua conta para: <b>' + esc(a.motivo) + '</b></p>' : '') +
      '<ul class="az-regras">' +
        '<li><b>A equipa vê</b> tudo o que tens na app, só para ler: os imóveis, os contratos, os movimentos, os documentos e o teu perfil.</li>' +
        '<li><b>A equipa não pode</b> mudar nem apagar nada, nem ver a tua palavra-passe.</li>' +
        '<li><b>Quanto tempo:</b> enquanto este pedido estiver aberto, até 7 dias. Podes remover a autorização quando quiseres.</li>' +
        '<li><b>Se recusares</b>, o pedido tem resposta na mesma, com o que contares.</li>' +
        '<li><b>Cada vez que alguém entra</b>, fica na lista da Ajuda, com o nome e a hora. A ' +
          '<a href="#" data-toca="camada" data-click="CW.readDoc(event,\'privacidade\')">Política de Privacidade</a> explica o resto (pontos 4, 5 e 7).</li>' +
      '</ul>' +
      '<div class="az-botoes"><button type="button" class="btn sm" data-toca="dados" data-click="CW.autorizacaoRecusar(\'' + id + '\')">Recusar</button>' +
      '<button type="button" class="btn sm primary" data-toca="dados" data-click="CW.autorizacaoAceitar(\'' + id + '\')">Autorizar</button></div></div>';
  }
  if (a.estado === 'em-vigor') {
    return '<div class="aj-ler-bloco"><div class="flabel">A equipa e a tua conta</div>' +
      '<p class="az-estado"><b class="az-on">Autorizada</b> até ' + ateQuandoAutorizada(a.expiraAt) + ', ou até este pedido ficar concluído</p>' +
      '<p class="small az-frase">A equipa pode ver tudo o que tens na app, só para ler.</p>' +
      '<div class="az-botoes"><button type="button" class="btn sm" data-toca="dados" data-click="CW.autorizacaoRemover(\'' + id + '\')">Remover a autorização</button></div></div>';
  }
  if (x.status === 'concluido') return '';
  return '<div class="aj-ler-bloco"><div class="flabel">A equipa e a tua conta</div><p class="small az-frase">' +
    (a.estado === 'recusada' ? 'Recusaste. A equipa não vê a tua conta neste pedido.'
      : 'A autorização para a equipa ver a tua conta neste pedido acabou.') + '</p></div>';
}

/* A marca de um pedido na linha de «Os teus pedidos», quando a equipa pede
   para ver a conta nele ou quando a pode ver: é assim que a pessoa recebe o
   pedido na app.
   Recebe: x — o pedido.
   Devolve: o HTML da marca (um span: a linha é um botão), ou ''. */
function marcaDaAutorizacao(x) {
  var a = autorizacaoDoPedido(x.id);
  if (!a || x.status === 'concluido') return '';
  if (a.estado === 'pedida') return '<span class="az-marca az-marca-pede">A equipa pede para ver a tua conta</span>';
  if (a.estado === 'em-vigor') return '<span class="az-marca">A equipa pode ver a tua conta até ' + ateQuandoAutorizada(a.expiraAt) + '</span>';
  return '';
}

/* A secção da Ajuda: como a equipa vê a conta (só num pedido, com a tua
   autorização) e, por baixo, quem da equipa a viu, «Vista por Ana (equipa)
   a 12/12, 10:40», da mais recente para trás. Sem vistas, diz isso numa
   frase. Antes de saber não afirma nada; se não deu para ler, diz isso.
   Recebe: nada.
   Devolve: o HTML da secção (texto). */
function autorizacaoNaAjuda() {
  var regra = '<p class="small az-frase">A equipa só vê a tua conta com a tua autorização, dada num pedido teu: a equipa pede no pedido, e tu autorizas ou recusas lá. Vale enquanto o pedido estiver aberto, até 7 dias.</p>';
  var lista;
  if (CW.autorizacao === null) {
    lista = CW._autzFalhou
      ? '<p class="small az-frase">Não deu para saber quem da equipa viu a tua conta.</p>' +
        '<div class="az-botoes"><button type="button" class="btn sm" data-toca="dados" data-click="CW.autorizacaoDeNovo()">Tentar de novo</button></div>'
      : '<div class="espera aj-espera"><span class="roda" aria-hidden="true"></span><span><b>À espera do servidor.</b> A seguir vês quem da equipa viu a tua conta.</span></div>';
  } else {
    var vs = CW.autorizacao.vistas || [];
    lista = '<div class="az-vistas"><div class="flabel">Quem da equipa viu a tua conta</div>' +
      (vs.length
        ? '<ul class="az-lista">' + vs.map(function (v) {
          return '<li>Vista por ' + esc(v.nome) + ' (equipa) a <span class="num">' + diaEHoraDaAutorizacao(v.inicioAt) + '</span></li>';
        }).join('') + '</ul>'
        : '<p class="hint az-sem">Ninguém da equipa viu a tua conta.</p>') +
      '</div>';
  }
  return cabecaDaAjuda('A equipa e a tua conta') +
    '<div class="card az-cartao">' + regra + lista + '</div>';
}

/* Uma resposta ao pedido da equipa, ou remover a autorização: o pedido ao
   servidor, o estado novo, o aviso e o repintar (a ficha aberta refresca-se
   com o render); o erro do servidor vai para o aviso, e o estado lê-se de
   novo.
   Recebe: metodo — 'POST' ou 'DELETE'; id — o id do pedido; corpo
   (opcional); feito — função que dá o aviso com o estado novo; falhou — o
   aviso quando não há mensagem do servidor.
   Devolve: nada. */
function responderAutorizacao(metodo, id, corpo, feito, falhou) {
  api(metodo, '/api/conta/autorizacao-equipa/' + encodeURIComponent(id), corpo)
    .then(function (r) {
      CW.autorizacao = r || { pedidos: {}, vistas: [] }; CW._autzFalhou = false; CW._autzEm = Date.now();
      toast(feito(autorizacaoDoPedido(id)));
      render();
    })
    .catch(function (err) {
      avisoComAjuda((err && err.message) || falhou, 'equipa-autorizar', { erro: err });
      // o estado pode ter mudado por baixo (o prazo acabou, o pedido ficou concluído): lê-se de novo
      carregarAutorizacao();
    });
}

/* «Autorizar», no pedido: a equipa passa a poder ver a conta, só para ler,
   enquanto o pedido estiver aberto, até 7 dias. O botão é o gesto: o bloco
   diz antes o que a equipa vê e não pode, e por quanto tempo.
   Recebe: id — o id do pedido.
   Devolve: nada. */
CW.autorizacaoAceitar = function (id) {
  responderAutorizacao('POST', id, { resposta: 'autorizar' }, function (a) {
    return a && a.estado === 'em-vigor' ? 'Autorizada até ' + ateQuandoAutorizada(a.expiraAt) + ', ou até este pedido ficar concluído.' : 'Autorizada.';
  }, 'Não foi possível autorizar. Tenta de novo.');
};

/* «Recusar», no pedido: a equipa não vê a conta, e responde ao pedido com
   o que lhe contares. Não pergunta antes: não se perde nada.
   Recebe: id — o id do pedido.
   Devolve: nada. */
CW.autorizacaoRecusar = function (id) {
  responderAutorizacao('POST', id, { resposta: 'recusar' }, function () {
    return 'Recusaste. A equipa não vê a tua conta neste pedido.';
  }, 'Não foi possível recusar. Tenta de novo.');
};

/* «Remover a autorização», no pedido: a equipa deixa de ver a conta logo, e
   quem estiver a vê-la sai. Não pergunta antes: não se perde nada.
   Recebe: id — o id do pedido.
   Devolve: nada. */
CW.autorizacaoRemover = function (id) {
  responderAutorizacao('DELETE', id, undefined, function () {
    return 'Autorização removida. A equipa deixa de ver a tua conta.';
  }, 'Não foi possível remover a autorização. Tenta de novo.');
};

/* Abre um pedido de «Os teus pedidos» numa janela de leitura (a ficha da
   casa, componentes.js:abrirFicha). Um pedido enviado não se muda: no lugar
   do «Editar» está o passo seguinte (KAN-534), «Responder» num por concluir,
   «Não ficou resolvido» num concluído que ainda se pode reabrir, e «Novo
   pedido» depois disso. O corpo é uma função, para a janela se refrescar quando os pedidos
   ou a autorização voltarem do servidor (componentes.js:refrescarFichas).
   Recebe: id — o id do pedido.
   Devolve: nada — abre a janela (ou não faz nada, se o pedido já não está na lista). */
CW.pedidoAbrir = function (id) {
  var achar = function () { return (CW.tickets || []).filter(function (x) { return x.id === id; })[0] || null; };
  if (!achar()) return;
  if (CW.autorizacao === null && !CW._autzFalhou) carregarAutorizacao();
  abrirFicha({
    titulo: 'Pedido ' + '#' + String(id).replace(/-/g, '').slice(0, 8).toUpperCase(),
    corpo: function () { var x = achar(); return x ? corpoDoPedidoAjuda(x) : ''; },
    // um getter: o botão acompanha o estado quando a ficha se refresca
    get editar() {
      var x = achar();
      if (!x) return null;
      if (x.status === 'concluido' && !pedidoReabre(x)) return { rotulo: 'Novo pedido', act: 'CW.newTicket(\'' + (x.kind === 'sugestao' || x.kind === 'dados' ? x.kind : 'problema') + '\')' };
      return { rotulo: x.status === 'concluido' ? 'Não ficou resolvido' : 'Responder', act: 'CW.pedidoResponder(\'' + jsq(x.id) + '\')' };
    },
  });
};

/* ---------------- as capturas de ecrã de um pedido (KAN-533) ----------------
   O pedido novo e cada mensagem da pessoa levam até 3 imagens. Ficam na
   janela até se enviar (L.capturas), sobem uma a uma antes do texto, e as que
   já subiram guardam o id: se o envio falhar, a vez seguinte não as repete. */

// quantas capturas leva cada mensagem, e o tamanho máximo de uma (lib/anexos-pedidos.js volta a conferir)
var AJ_MAX_CAPTURAS = 3, AJ_MAX_CAPTURA = 10 * 1024 * 1024;
// o lado e os píxeis que um canvas aguenta em todos os telemóveis (o iPhone para nos 16,7 milhões)
var AJ_CAPTURA_LADO = 16384, AJ_CAPTURA_PIXEIS = 16000000;
var AJ_TIPOS_CAPTURA = ['image/png', 'image/jpeg', 'image/webp'];
CW._capUrls = {};      // id da captura → o endereço dela neste aparelho (blob:)
CW._capPedidas = {};   // id → a promessa de a ir buscar
CW._capFalhou = {};    // id → a última tentativa falhou

/* O bloco das capturas do formulário de um pedido ou de uma mensagem.
   Devolve: o HTML (texto). */
function blocoDasCapturas() {
  return '<div class="tk-caps"><div class="flabel">Capturas de ecrã</div><div class="tk-caps-lista"></div>' +
    '<input type="file" class="u-d-none tk-caps-in" multiple accept="' + AJ_TIPOS_CAPTURA.join(',') + '" aria-label="Escolher capturas de ecrã" data-change="CW.capturasEscolhidas(this)">' +
    '<button type="button" class="btn sm tk-caps-mais" data-toca="rascunho" data-click="CW.capturaEscolher()">' + ic('photo', 14) + ' Adicionar captura</button>' +
    '<div class="small u-c-v-danger tk-caps-erro" role="alert"></div>' +
    '<div class="hint">Opcional, até ' + AJ_MAX_CAPTURAS + ' imagens. Uma captura pode mostrar nomes e montantes: se quiseres, recorta-a antes.</div></div>';
}

/* Prepara a janela acabada de abrir para levar capturas, e larga o que tiver
   subido e não foi enviado quando ela fecha.
   Recebe: L — a camada (componentes.js:openModal); qual — o rascunho desta
   janela (rascunhoDoPedido).
   Devolve: o estado, { itens: [{ blob, url, id }], aEnviar, qual, envio }. */
function capturasDaJanela(L, qual) {
  var r = rascunhoDoPedido(qual);
  var c = { itens: [], aEnviar: false, qual: qual, envio: r ? { id: r.id, oQue: r.oQue } : null };
  if (!L) return c;
  L.capturas = c;
  L.aoFechar = function (origem) {
    if (c.aEnviar) return;
    // quem fecha por decisão larga o texto; uma sessão que acaba, ou uma janela em que não se mexeu, não
    if (CW.user && !c.ficaOTexto && (!origem || porGuardar(L))) { rascunhoGuardar(qual, null); if (origem) rascunhoGuardar('dados', null); }
    capturasLargar(c);
  };
  return c;
}

/* ---- o texto que ficou por enviar (KAN-534) ----
   Ao tocar em «Enviar», o que está escrito fica neste aparelho até o servidor
   o confirmar: se a sessão acabar a meio, a janela volta a abrir com ele. É
   por conta, como as listas de tarefas por guardar (app/tarefas.js:tfRascChave):
   'gi_aj_rascunhos:<conta>' → { 'novo' | 'erro:<id do erro>' | 'pedido:<id>':
   { id, oQue, kind, assunto, texto, capturas, t }, 'dados': { direito, texto, t } }. As capturas não ficam, só
   quantas eram. Sai com o «não, apagar os dados daqui» (nucleo.js:apagarDadosDoAparelho). */
var AJ_RASCUNHOS = 'gi_aj_rascunhos:', AJ_RASCUNHO_DIAS = 30;

/* Os textos por enviar desta conta, sem os que têm mais de AJ_RASCUNHO_DIAS.
   Devolve: o objeto (vazio sem sessão, sem nenhum ou sem armazenamento). */
function rascunhosDosPedidos() {
  var fora = Date.now() - AJ_RASCUNHO_DIAS * 86400000, out = {}, o = null;
  if (!CW.user || !CW.user.id) return out;
  try { o = JSON.parse(localStorage.getItem(AJ_RASCUNHOS + CW.user.id) || '{}'); } catch (e) {}
  Object.keys(o || {}).forEach(function (k) { if (o[k] && o[k].t >= fora && typeof o[k].texto === 'string') out[k] = o[k]; });
  return out;
}

/* O texto por enviar de uma janela.
   Recebe: qual — a janela ('novo', 'erro:<id>' ou 'pedido:<id>').
   Devolve: o rascunho, ou null. */
function rascunhoDoPedido(qual) { return rascunhosDosPedidos()[qual] || null; }

/* Guarda, ou larga, o texto por enviar de uma janela; calado quando o
   aparelho não deixa.
   Recebe: qual — a janela; r — o rascunho, ou null para o largar.
   Devolve: nada. */
function rascunhoGuardar(qual, r) {
  var todos = rascunhosDosPedidos();
  if (!CW.user || !CW.user.id || (!r && !todos[qual])) return;
  if (r) todos[qual] = r; else delete todos[qual];
  try {
    if (Object.keys(todos).length) localStorage.setItem(AJ_RASCUNHOS + CW.user.id, JSON.stringify(todos));
    else localStorage.removeItem(AJ_RASCUNHOS + CW.user.id);
  } catch (e) {}
}

/* A linha que diz, no cimo da janela, que o texto é o que ficou por enviar.
   Recebe: r — o rascunho, ou null.
   Devolve: o HTML, ou ''. */
function avisoDoRascunho(r) {
  return r ? '<div class="hint" role="status">Este é o texto que ficou por enviar.' +
    (r.capturas ? ' Falta adicionar outra vez ' + (r.capturas === 1 ? 'a captura.' : 'as capturas.') : '') + '</div>' : '';
}

/* Fecha a janela de um texto que acabou de ser enviado, também com o «Sair
   sem guardar?» por cima: já não há nada por guardar. Com outra janela por
   cima dela, sai só ela.
   Recebe: L — a camada.
   Devolve: nada. */
function fecharEnviada(L) {
  if (!L) return closeModal();
  if (modalStack.indexOf(L) < 0) return;
  if (modalTop().pergunta) closeModal();
  if (modalTop() === L) return closeModal();
  modalStack.splice(modalStack.indexOf(L), 1);
  L.el.remove();
}

/* Liberta as miniaturas e pede ao servidor que apague as capturas que subiram
   e ficaram por enviar. Uma que não se consiga apagar sai sozinha no dia
   seguinte (lib/anexos-pedidos.js:podarCapturas).
   Recebe: c — o estado (capturasDaJanela).
   Devolve: nada. */
function capturasLargar(c) {
  c.itens.splice(0).forEach(capturaLargar);
}

/* Larga uma captura por enviar: a miniatura e, se já subiu, o ficheiro.
   Recebe: x — { url, id }.
   Devolve: nada. */
function capturaLargar(x) {
  try { URL.revokeObjectURL(x.url); } catch (e) {}
  if (x.id) api('DELETE', '/api/tickets/capturas/' + encodeURIComponent(x.id)).catch(function () {});
}

/* Pinta as miniaturas da janela de cima, com «Remover» em cada uma; com as
   três já lá, o botão de adicionar sai.
   Recebe: L — a camada; erro (opcional) — a frase a mostrar por baixo.
   Devolve: nada. */
function capturasPintar(L, erro) {
  var lista = L && L.capturas && L.el && L.el.querySelector('.tk-caps-lista');
  if (!lista) return;
  var c = L.capturas;
  lista.innerHTML = c.itens.map(function (x, i) {
    return '<div class="tk-cap"><img src="' + esc(x.url) + '" alt="Captura ' + (i + 1) + '">' +
      '<button type="button" class="btn sm" data-toca="rascunho" aria-label="Remover a captura ' + (i + 1) + '" data-click="CW.capturaRemover(' + i + ')"' + (c.aEnviar ? ' disabled' : '') + '>Remover</button></div>';
  }).join('');
  var mais = L.el.querySelector('.tk-caps-mais');
  mais.hidden = c.itens.length >= AJ_MAX_CAPTURAS;
  mais.disabled = c.aEnviar;
  L.el.querySelector('.tk-caps-erro').textContent = erro || '';
}

/* Abre o seletor de imagens da janela de cima. Procura-o dentro dela, porque
   pode haver outro formulário de pedido por baixo.
   Devolve: nada. */
CW.capturaEscolher = function () {
  var L = modalTop(), campo = L && L.el && L.el.querySelector('.tk-caps-in');
  if (campo) campo.click();
};

/* Junta à janela as imagens escolhidas. As que não entram (outro tipo,
   grandes de mais, ou além das três) dizem-se por baixo, e as outras ficam.
   Recebe: campo — o <input type="file">.
   Devolve: nada. */
CW.capturasEscolhidas = function (campo) {
  var L = modalTop(), c = L && L.capturas, erro = '';
  var lista = [].slice.call((campo && campo.files) || []);
  if (campo) campo.value = '';   // escolher a mesma imagem outra vez volta a contar
  if (!c || c.aEnviar) return;
  lista.forEach(function (f) {
    if (AJ_TIPOS_CAPTURA.indexOf(f.type) < 0) erro = 'Só entram imagens PNG, JPEG ou WebP.';
    else if (f.size > AJ_MAX_CAPTURA) erro = 'Cada captura pode ter até 10 MB.';
    else if (c.itens.length >= AJ_MAX_CAPTURAS) erro = 'Cada mensagem leva até ' + AJ_MAX_CAPTURAS + ' capturas.';
    else { c.itens.push({ blob: f, url: URL.createObjectURL(f), id: '' }); c.envio = null; L.tocado = true; }
  });
  capturasPintar(L, erro);
};

/* Remove uma captura da janela, antes de enviar.
   Recebe: i — a posição dela.
   Devolve: nada. */
CW.capturaRemover = function (i) {
  var L = modalTop(), c = L && L.capturas;
  if (!c || c.aEnviar) return;
  c.itens.splice(i, 1).forEach(capturaLargar);
  c.envio = null;
  capturasPintar(L);
};

/* As capturas que este aparelho já abriu eram da conta que saiu.
   Devolve: nada. */
CW.arrumarCapturas = function () {
  Object.keys(CW._capUrls).forEach(function (id) { try { URL.revokeObjectURL(CW._capUrls[id]); } catch (e) {} });
  CW._capUrls = {}; CW._capPedidas = {}; CW._capFalhou = {};
};

/* Desenha uma captura outra vez, direita: sobe o desenho e não o ficheiro, e
   o lugar, a hora e o aparelho que a câmara lá escreveu não saem daqui. Fica
   com as medidas que tinha, para o texto de um ecrã se ler, e só encolhe se
   não couber num canvas. Um PNG continua sem perdas, a não ser que assim
   passe do tamanho máximo. Onde o browser não a desenha, sobe como está, e o
   servidor tira os metadados (lib/imagens.js:imagemSemMetadados).
   Recebe: f — a imagem escolhida.
   Devolve: promessa do Blob a enviar; nunca rejeita. */
function capturaRedesenhada(f) {
  if (typeof createImageBitmap !== 'function') return Promise.resolve(f);
  return createImageBitmap(f).then(function (bm) {
    var k = Math.min(1, AJ_CAPTURA_LADO / Math.max(bm.width, bm.height), Math.sqrt(AJ_CAPTURA_PIXEIS / (bm.width * bm.height)));
    var c = document.createElement('canvas'), x;
    c.width = Math.max(1, Math.floor(bm.width * k)); c.height = Math.max(1, Math.floor(bm.height * k));
    x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(bm, 0, 0, c.width, c.height);
    try { bm.close(); } catch (e) {}
    var emJpeg = function () {
      x.globalCompositeOperation = 'destination-over';
      x.fillStyle = '#fff';   // o que era transparente não fica preto no JPEG
      x.fillRect(0, 0, c.width, c.height);
      return new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', 0.92); });
    };
    return f.type !== 'image/png' ? emJpeg() : new Promise(function (ok) { c.toBlob(ok, 'image/png'); })
      .then(function (b) { return b && b.size <= AJ_MAX_CAPTURA ? b : emJpeg(); });
  }).then(function (b) { return b || f; }, function () { return f; });
}

/* Envia as capturas que ainda não subiram, uma de cada vez.
   Recebe: c — o estado (capturasDaJanela).
   Devolve: promessa da lista dos ids, pela ordem da janela. */
function capturasSubir(c) {
  return c.itens.reduce(function (antes, x) {
    return antes.then(function () {
      return x.id ? null : capturaRedesenhada(x.blob).then(function (b) { return api('PUT', '/api/tickets/capturas', b); }).then(function (r) { x.id = r.id; });
    });
  }, Promise.resolve()).then(function () { return c.itens.map(function (x) { return x.id; }); });
}

/* Envia um texto com as capturas da janela: primeiro elas, depois o texto.
   Enquanto corre, a janela diz «A enviar…» e um segundo toque não faz nada.
   Recebe: L — a camada do formulário; c — o estado (capturasDaJanela); rota;
   corpo — o que a rota leva, sem as capturas nem o id do envio.
   Devolve: promessa da resposta da rota; rejeita com o erro do nucleo.js:api. */
function enviarComCapturas(L, c, rota, corpo) {
  /* o id do envio: o mesmo enquanto se repete o mesmo envio, para o servidor
     não o gravar duas vezes quando a resposta se perde (rotas/tickets.js:idDoEnvio);
     outro assim que o texto ou as capturas mudam */
  var oQue = [corpo.kind, corpo.subject, corpo.body || corpo.texto].join('\n');
  if (!c.envio || c.envio.oQue !== oQue) c.envio = { id: uid(), oQue: oQue };
  corpo.id = c.envio.id;
  rascunhoGuardar(c.qual, { id: c.envio.id, oQue: oQue, kind: corpo.kind, assunto: corpo.subject, texto: corpo.body || corpo.texto, capturas: c.itens.length, t: Date.now() });
  var ocupado = function (sim) {
    c.aEnviar = sim;
    var b = L && L.el && L.el.querySelector && L.el.querySelector('.foot .btn.primary');
    if (b) { b.disabled = sim; b.textContent = sim ? 'A enviar…' : 'Enviar'; }
  };
  ocupado(true);
  capturasPintar(L);
  // sem capturas, o texto segue logo
  return (c.itens.length ? capturasSubir(c).then(function (ids) {
    corpo.capturas = ids;
    return api('POST', rota, corpo);
  }) : api('POST', rota, corpo)).then(function (r) {
    // já são do pedido: fechar a janela não as apaga
    c.itens.splice(0).forEach(function (x) { try { URL.revokeObjectURL(x.url); } catch (e) {} });
    c.aEnviar = false;
    rascunhoGuardar(c.qual, null);
    return r;
  }, function (err) {
    ocupado(false);
    if (err.erro === 'capturas') c.itens.forEach(function (x) { x.id = ''; });
    // a janela fechou a meio: o que subiu não fica lá
    if (L && modalStack.indexOf(L) < 0) { capturasLargar(c); toast(err.message || 'Não foi possível enviar.'); } else capturasPintar(L);
    throw err;
  });
}

/* As capturas de uma mensagem na ficha de um pedido: uma miniatura por
   imagem, que abre a captura inteira. As que este aparelho ainda não tem
   pedem-se aqui, e cada uma aparece quando chega.
   Recebe: ids — os ids (pode faltar).
   Devolve: o HTML, ou '' sem capturas. */
function capturasNaFicha(ids) {
  if (!ids || !ids.length) return '';
  ids.forEach(function (id) { if (!CW._capFalhou[id]) pedirCaptura(id).catch(function () {}); });
  return '<div class="aj-caps">' + ids.map(function (id, i) {
    return '<button type="button" class="aj-cap" data-cap="' + esc(id) + '" data-toca="camada" data-click="CW.capturaVer(\'' + jsq(id) + '\')" aria-label="Ver a captura ' + (i + 1) + ' de ' + ids.length + '">' + capturaPorDentro(id) + '</button>';
  }).join('') + '</div>';
}

/* O que a caixa de uma captura mostra: a imagem, o convite a tentar outra vez
   se não chegou, ou nada enquanto vem.
   Recebe: id — a captura.
   Devolve: o HTML. */
function capturaPorDentro(id) {
  return CW._capUrls[id] ? '<img src="' + esc(CW._capUrls[id]) + '" alt="">'
    : CW._capFalhou[id] ? '<span class="small">Não abriu. Toca para tentar de novo.</span>' : '';
}

/* Vai buscar uma captura ao servidor, uma vez só, e pinta-a nas caixas dela.
   Recebe: id — a captura.
   Devolve: promessa do endereço (blob:); rejeita se não chegar. */
function pedirCaptura(id) {
  if (CW._capUrls[id]) return Promise.resolve(CW._capUrls[id]);
  if (CW._capPedidas[id]) return CW._capPedidas[id];
  var urls = CW._capUrls, falhas = CW._capFalhou, pedidas = CW._capPedidas;   // os desta sessão: outra conta tem os dela
  var pintar = function () {
    [].slice.call(document.querySelectorAll('[data-cap="' + id + '"]')).forEach(function (b) { b.innerHTML = capturaPorDentro(id); });
  };
  return (CW._capPedidas[id] = fetch('/api/tickets/capturas/' + encodeURIComponent(id), { headers: cabecalhosDaSessao(), credentials: 'same-origin' })
    .then(function (r) { if (!r.ok) throw new Error('captura ' + r.status); return r.blob(); })
    .then(function (b) {
      if (urls !== CW._capUrls) throw new Error('a sessão mudou');
      delete CW._capPedidas[id]; delete CW._capFalhou[id];
      CW._capUrls[id] = URL.createObjectURL(b);
      pintar();
      return CW._capUrls[id];
    })
    .catch(function (e) { delete pedidas[id]; falhas[id] = true; pintar(); throw e; }));
}

/* Abre uma captura inteira, por cima da ficha do pedido.
   Recebe: id — a captura.
   Devolve: nada. */
CW.capturaVer = function (id) {
  pedirCaptura(id).then(function (url) {
    openModal('Captura de ecrã', '<div class="form"><img src="' + esc(url) + '" alt="Captura de ecrã enviada no pedido" class="u-w-100pc u-br-12px"></div>',
      '<button class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>');
  }).catch(function () { toast('Não foi possível abrir a captura.'); });
};

/* A janela para a pessoa continuar um pedido dela (KAN-534): responder num
   por concluir, ou dizer que não ficou resolvido num concluído, que volta a
   abrir. Abre por cima da ficha, que se refresca sozinha e não pode levar a
   caixa dentro: o refrescar apagava o que se estava a escrever. A caixa é a
   do pedido novo (.tk-desc), com a medida dela para o teclado (KAN-228).
   Recebe: id — o id do pedido.
   Devolve: nada — abre a janela. */
CW.pedidoResponder = function (id) {
  var x = (CW.tickets || []).filter(function (t) { return t.id === id; })[0];
  if (!x) return;
  var reabre = x.status === 'concluido', qual = 'pedido:' + id, r = rascunhoDoPedido(qual), ja = r ? r.texto : '';
  var L = openModal(reabre ? 'Não ficou resolvido' : 'Responder', '<div class="form tk-form">' + avisoDoRascunho(r) +
    '<div class="tk-campo"><label><span class="rotulo-txt">' + (reabre ? 'O que falta resolver' : 'Mensagem') + '</span> <span class="req">*</span>' +
      '<textarea id="pm_b" class="tk-desc" maxlength="4000" placeholder="Ex: ' + (reabre ? 'Experimentei hoje e o gráfico continua em branco.' : 'É a renda de março, e no computador acontece o mesmo.') + '">' + esc(ja) + '</textarea></label>' +
      '<div class="hint u-m-n4px-0-0">' + (reabre ? 'O pedido volta a abrir com a tua mensagem. ' : '') + 'A resposta chega aqui e por email.</div>' +
      '<span class="small num tk-conta" id="pm_b_n" aria-hidden="true">' + ja.length + ' / 4000</span></div>' +
    blocoDasCapturas() +
    '<div id="pm_e" class="small u-c-v-danger" role="alert"></div></div>',
    '<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>' +
    '<button class="btn primary" data-toca="dados" data-click="CW.pedidoEnviarMensagem()">Enviar</button>');
  CW._pmPedido = { id: id, reabrir: reabre, L: L, capturas: capturasDaJanela(L, qual) };
  var campo = document.getElementById('pm_b'), conta = document.getElementById('pm_b_n');
  if (campo && conta && campo.addEventListener) campo.addEventListener('input', function () { conta.textContent = String(campo.value || '').length + ' / 4000'; });
};

/* Envia a mensagem escrita na janela do CW.pedidoResponder. Com sucesso a
   janela fecha, e a lista e a ficha por baixo ficam com a conversa nova. Se a
   equipa concluiu o pedido entretanto, o texto fica na caixa, a frase di-lo, e
   enviar outra vez reabre o pedido.
   Devolve: nada. */
CW.pedidoEnviarMensagem = function () {
  var p = CW._pmPedido, e = document.getElementById('pm_e'), texto = val('pm_b').trim();
  if (!p || p.capturas.aEnviar) return;
  e.textContent = '';
  if (!texto) return falhaCampo('pm_b', p.reabrir ? 'Conta o que falta resolver.' : 'Escreve a mensagem.');
  enviarComCapturas(p.L, p.capturas, '/api/tickets/' + encodeURIComponent(p.id) + '/mensagens', { texto: texto, reabrir: p.reabrir })
    .then(function (r) {
      CW.tickets = r.tickets || []; CW._ticketsMarca = r.marca || '';
      if (CW._pmPedido === p) { CW._pmPedido = null; fecharEnviada(p.L); }
      toast(p.reabrir ? 'Mensagem enviada. O pedido voltou a abrir.' : 'Mensagem enviada.');
      render();
    })
    .catch(function (err) {
      if (err.erro === 'concluido') p.reabrir = true;
      if (err.status === 409) loadTickets();
      e.textContent = err.message || 'Não foi possível enviar.';
    });
};

/* ---------------- o pedido que vem pelo endereço (o email, KAN-528) ----------------
   O email «A equipa pede para ver a tua conta» abre a app com ?pedido=<id>
   (lib/correio.js:cartaPedidoVerConta). A chave sai logo do endereço (os
   outros parâmetros ficam), fica guardada nesta sessão do browser (sobrevive
   a entrar), e a Ajuda abre com esse pedido à frente quando há sessão e os
   pedidos chegaram. */

// a chave do pedido à espera de abrir, no sessionStorage
var AJ_CHAVE_PEDIDO = 'aj_pedido';
// a forma de um id de pedido (crypto.randomUUID)
var AJ_ID_PEDIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* Lê o ?pedido= do endereço, guarda-o e tira-o do endereço.
   Recebe: nada (lê o location).
   Devolve: o id lido, ou ''. */
function ajPedidoDoEndereco() {
  var search = '';
  try { search = location.search || ''; } catch (e) { return ''; }
  var partes = search.replace(/^\?/, '').split('&').filter(Boolean), id = '', resto = [];
  partes.forEach(function (p) {
    var kv = p.split('='), v = '';
    try { v = decodeURIComponent(kv[1] || ''); } catch (e) { v = ''; }
    if (kv[0] === 'pedido' && AJ_ID_PEDIDO.test(v)) { if (!id) id = v.toLowerCase(); } else resto.push(p);
  });
  if (!id) return '';
  try { sessionStorage.setItem(AJ_CHAVE_PEDIDO, id); } catch (e) {}
  try { history.replaceState(null, '', (location.pathname || '/') + (resto.length ? '?' + resto.join('&') : '') + (location.hash || '')); } catch (e) {}
  return id;
}

/* Abre a Ajuda com o pedido guardado, se há sessão e o ecrã de entrada não
   está à vista; sem sessão espera (corre outra vez depois de entrar). O
   pedido abre quando os pedidos chegam (loadTickets).
   Recebe: nada.
   Devolve: true quando foi para a Ajuda. */
function ajTentarPedido() {
  var id = '';
  try { id = sessionStorage.getItem(AJ_CHAVE_PEDIDO) || ''; } catch (e) {}
  if (!AJ_ID_PEDIDO.test(id) || !(CW.user && CW.user.id) || typeof go !== 'function' || typeof goSet !== 'function') return false;
  try { if (typeof authEl !== 'undefined' && authEl && authEl.style && authEl.style.display !== 'none') return false; } catch (e) {}
  try { sessionStorage.removeItem(AJ_CHAVE_PEDIDO); } catch (e) {}
  CW._pedidoAAbrir = id;
  go('settings');
  goSet('ajuda');
  ajAbrirPedidoGuardado();
  return true;
}

/* Abre o pedido que o endereço pediu, se os pedidos já chegaram e ele está
   lá; senão fica à espera do loadTickets.
   Recebe: nada.
   Devolve: nada. */
function ajAbrirPedidoGuardado() {
  var id = CW._pedidoAAbrir;
  if (!id || CW.tickets === null) return;
  CW._pedidoAAbrir = '';
  CW.pedidoAbrir(id);
}

try { ajPedidoDoEndereco(); } catch (e) {}
/* Ao entrar e ao abrir a app com a sessão guardada (os dois acabam no
   nucleo.js:startSync), o sino fica a saber dos pedidos da equipa sem abrir a
   Ajuda (KAN-527-6). Embrulha-se já, e não no DOMContentLoaded: com a sessão
   guardada, o arranque (entrada.js) corre assim que o /api/state responde, o
   que numa rede lenta acontece antes de os últimos ficheiros chegarem, e o
   sino ficava sem saber do pedido (KAN-381). O nucleo.js carrega antes deste
   ficheiro. */
try {
  if (typeof startSync === 'function') {
    var ajStartSyncDeAntes = startSync;
    startSync = function () {
      var r = ajStartSyncDeAntes.apply(this, arguments);
      try { ajRelerComOTempo(); } catch (e) {}
      return r;
    };
  }
} catch (e) {}
try {
  var ajQuandoPronto = function () {
    // o finishLogin (entrada.js) carrega depois deste ficheiro: embrulha-se quando tudo está carregado
    if (typeof finishLogin === 'function') {
      var ajFinishLoginDeAntes = finishLogin;
      finishLogin = function () {
        var r = ajFinishLoginDeAntes.apply(this, arguments);
        try { ajTentarPedido(); } catch (e) {}
        return r;
      };
    }
    /* uma leitura do estado que trouxe mudanças (nucleo.js:applyState), com
       a Ajuda à vista, relê também a lista dos pedidos (KAN-545) */
    if (typeof applyState === 'function') {
      var ajApplyStateDeAntes = applyState;
      applyState = function () {
        var r = ajApplyStateDeAntes.apply(this, arguments);
        try { if (tab === 'settings' && setPage === 'ajuda') ajReler(); } catch (e) {}
        return r;
      };
    }
    // voltar à app (de outra app, de outro separador, do ecrã bloqueado) relê os pedidos (KAN-545, KAN-527-6)
    if (document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') { try { ajReler(); } catch (e) {} }
      });
    }
    try { ajTentarPedido(); } catch (e) {}
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ajQuandoPronto);
  else setTimeout(ajQuandoPronto, 0);
} catch (e) {}

/* O cabeçalho de uma secção da Ajuda: o título e, à direita, uma nota ou
   uma ação.
   Recebe: titulo — o texto do título; direita (opcional) — o HTML do lado direito.
   Devolve: o HTML do cabeçalho (texto). */
function cabecaDaAjuda(titulo, direita) {
  return '<div class="aj-cab"><h2>' + titulo + '</h2>' + (direita || '') + '</div>';
}

/* A página «Ajuda e sugestões», pela ordem do canvas (M-Ajuda): «Como se
   faz» (os tutoriais, num carrossel), as perguntas frequentes em destaque
   com a porta para todas, «Os teus pedidos» com «Novo pedido» e a resposta
   da equipa (e a marca de um pedido da equipa para ver a conta), «A equipa
   e a tua conta» (como a equipa vê a conta, só num pedido, e quem a viu,
   ajuda.js:autorizacaoNaAjuda), e, no fim, as
   novidades, os termos, a privacidade e a versão.
   A cada entrada (vistas.js:_entrar) dispara o loadTickets e repinta
   quando os pedidos chegarem; enquanto não chegam da primeira vez não
   afirma nada, e se não deu para os carregar diz isso, com um botão para
   tentar de novo.
   Recebe: nada.
   Devolve: o HTML da página, como string. */
function vAjuda() {
  // os pedidos leem-se a cada entrada na Ajuda: um pedido concluído no back office aparece concluído (KAN-545)
  if (CW.tickets === null ? !CW._ticketsFalhou : (typeof _entrar !== 'undefined' && _entrar)) { loadTickets(); }
  // a autorização e as vistas leem-se de novo a cada entrada passado um
  // minuto: uma vista nova da equipa aparece sem recarregar a app
  if (!CW._autzFalhou && (CW.autorizacao === null || Date.now() - CW._autzEm > 60000)) { carregarAutorizacao(); }
  var t = CW.tickets || [];
  var pedidos = CW.tickets === null
    ? (CW._ticketsFalhou
      ? '<div class="card aj-cartao"><div class="aj-pedido"><p class="small">Não deu para carregar os teus pedidos — tenta de novo.</p>' +
        '<div><button class="btn sm" data-toca="dados" data-click="CW.ticketsDeNovo()">Tentar de novo</button></div></div></div>'
      : '<div class="espera aj-espera"><span class="roda" aria-hidden="true"></span><span><b>À espera do servidor.</b> Os teus pedidos aparecem assim que chegarem.</span></div>')
    : t.length
      /* os em curso primeiro, depois os concluídos (os dez mais recentes) */
      ? '<div class="card aj-cartao">' + t.filter(function (x) { return x.status !== 'concluido'; })
          .concat(t.filter(function (x) { return x.status === 'concluido'; }).slice(0, 10))
          .map(linhaDoPedidoAjuda).join('') + '</div>'
      : '<div class="empty aj-vazio"><b>Ainda não enviaste nenhum pedido.</b>Se algo correu mal, ou te falta alguma coisa, envia um pedido: a resposta chega aqui e por email.</div>';
  var destaque = typeof PERGUNTAS_FREQUENTES !== 'undefined' ? PERGUNTAS_FREQUENTES.filter(function (q) { return q.destaque; }) : [];
  var perguntas = destaque.length
    ? cabecaDaAjuda('Perguntas frequentes') +
      '<div class="card aj-perguntas">' + destaque.map(perguntaHtml).join('') +
        '<button type="button" class="aj-fq aj-todas" data-toca="ecra" data-click="goSet(\'faq\')"><span>Ver as ' + PERGUNTAS_FREQUENTES.length + ' perguntas</span>' + ic('chevR', 18) + '</button>' +
      '</div>'
    : '';
  return '<div class="aj-pagina">' +
    tutoriaisNaAjuda() +
    apresentacoesNaAjuda() +
    perguntas +
    cabecaDaAjuda('Os teus pedidos', '<button type="button" class="btn sm primary" data-toca="camada" data-click="CW.newTicket(\'problema\')">' + ic('plus', 16) + 'Novo pedido</button>') +
    pedidos +
    autorizacaoNaAjuda() +
    '<p class="small aj-rodape">' +
      '<a href="#" data-toca="ecra" data-click="event.preventDefault();goSet(\'novidades\')">Novidades</a> · ' +
      '<a href="#" data-toca="camada" data-click="CW.readDoc(event,\'termos\')">Termos</a> · ' +
      '<a href="#" data-toca="camada" data-click="CW.readDoc(event,\'privacidade\')">Privacidade</a>' +
      (typeof VERSAO !== 'undefined' ? ' · <span class="num">versão ' + VERSAO + '</span>' : '') + '</p>' +
    '</div>';
}

/* «Como se faz»: os tutoriais, um mosaico cada, num carrossel que se
   desliza de lado (o canvas M-Ajuda) — quantos passos tem, o título, e o
   selo «Visto» ou o resumo. Quem precisa de um não devia ter de esperar que
   a app lho ofereça na vista geral, nem de dispensar o cartão dos primeiros
   passos para nunca mais lá chegar. No cabeçalho, quantos já viu.
   Recebe: nada.
   Devolve: o HTML da secção "Como se faz", como string — vazia se não houver
   tutoriais. */
function tutoriaisNaAjuda() {
  if (typeof CW.listaDeTutoriais !== 'function') return '';
  var ts = CW.listaDeTutoriais();
  if (!ts.length) return '';
  var vistos = ts.filter(function (t) { return t.visto; }).length;
  return cabecaDaAjuda('Como se faz', '<span class="small num">' + vistos + ' de ' + ts.length + ' vistos</span>') +
    '<div class="aj-tutoriais">' + ts.map(function (t) {
      return '<button type="button" class="aj-tu" data-toca="ecra" data-click="CW.guiaAbrir(\'' + t.id + '\')">' +
        '<span class="small num">' + t.passos + ' passos</span>' +
        '<b>' + esc(t.titulo) + '</b>' +
        (t.visto ? '<span class="badge in">Visto</span>' : '<span class="small">' + esc(t.resumo) + '</span>') +
        '</button>';
    }).join('') + '</div>';
}

/* «Apresentações», ao lado de «Como se faz»: as boas-vindas e a apresentação
   de cada separador que esta conta vê (apresentacao.js:aprDaConta), pela
   ordem da navegação, no mesmo carrossel de mosaicos — quantas imagens tem,
   o nome e o selo «Vista» ou o resumo. Abrir uma daqui é rever: a janela é a
   mesma, e o estado só muda se se chegar à última imagem (apresentacao.js:aprRever).
   No cabeçalho, quantas já viu; por baixo dos mosaicos, enquanto houver
   alguma por ver, «Marcar todas como vistas» (apresentacao.js:aprMarcarTodasVistas).
   Recebe: nada.
   Devolve: o HTML da secção, como string — vazia sem apresentações. */
function apresentacoesNaAjuda() {
  if (typeof aprDaConta !== 'function' || typeof APRESENTACOES === 'undefined') return '';
  var ids = aprDaConta();
  if (!ids.length) return '';
  var tabs = typeof TABS !== 'undefined' ? TABS : [];
  var vistas = ids.filter(function (id) { return aprVista(id); }).length;
  return cabecaDaAjuda('Apresentações', '<span class="small num">' + vistas + ' de ' + ids.length + (ids.length === 1 ? ' vista' : ' vistas') + '</span>') +
    '<div class="aj-tutoriais aj-apresentacoes">' + ids.map(function (id) {
      var def = APRESENTACOES[id], n = aprImagensVisiveis(id).length;
      var t = tabs.filter(function (x) { return x.id === id; })[0];
      var resumo = def.resumo || (t && t.sub) || '';
      return '<button type="button" class="aj-tu" data-toca="camada" data-click="aprRever(\'' + jsq(id) + '\')">' +
        '<span class="small num">' + n + (n === 1 ? ' imagem' : ' imagens') + '</span>' +
        '<b>' + esc(aprTexto(def.nome)) + '</b>' +
        (aprVista(id) ? '<span class="badge in">Vista</span>' : '<span class="small">' + esc(resumo) + '</span>') +
        '</button>';
    }).join('') + '</div>' +
    (vistas < ids.length && typeof aprMarcarTodasVistas === 'function'
      ? '<div class="aj-apr-pe"><button type="button" class="btn sm" data-toca="dados" data-click="aprMarcarTodasVistas()">Marcar todas como vistas</button></div>' : '');
}

/* Os textos do pedido que mudam com o tipo: o exemplo do assunto, o rótulo e
   o exemplo da caixa, e a nota por baixo dela. Os exemplos vêm sem o «Ex: »,
   que se escreve à frente de cada placeholder (a regra dos formulários).
   Recebe: kind — 'problema', 'sugestao' ou 'dados' (só tem o rótulo: o
   formulário dele é o blocoDosDados).
   Devolve: {assunto, rotulo, exemplo, nota} (texto). */
function textosDoPedido(kind) {
  if (kind === 'dados') return { rotulo: 'O que pediste' };
  return kind === 'sugestao'
    ? { assunto: 'Poder marcar rendas em atraso', rotulo: 'A tua ideia',
        exemplo: 'Marcar uma renda como em atraso, para a ver na Visão geral até a receber.',
        nota: 'O que gostavas de conseguir fazer, e porquê.' }
    : { assunto: 'O gráfico das rendas não aparece', rotulo: 'O que aconteceu',
        exemplo: 'Abri as Projeções no telemóvel e o gráfico ficou em branco. Esperava ver as rendas dos próximos anos.',
        nota: 'O que estavas a fazer, o que esperavas e o que aconteceu.' };
}

/* O que se pode pedir sobre os dados pessoais (KAN-525): o nome e a explicação
   de cada escolha, o que a app já faz sozinha (ja, o caminho em onde, e fim; a página das
   Definições onde está; '' não tem uma só), e a caixa do texto. */
var AJ_DADOS = {
  copia: { nome: 'Uma cópia', sub: 'do que a app tem sobre ti',
    ja: 'Podes guardar já uma cópia dos imóveis, dos contratos, das pessoas, dos movimentos, das fotografias e dos documentos, sem esperar por nós, em ', onde: 'Definições → Importar e cópias',
    fim: '. A que te enviarmos traz também os teus pedidos de ajuda e o registo do que fizeste na app.',
    pagina: 'dados', ir: 'Ir para Importar e cópias', rotulo: 'Queres acrescentar alguma coisa?' },
  corrigir: { nome: 'Corrigir', sub: 'dados errados',
    ja: 'O nome, o NIF e os contactos mudam-se já em ', onde: 'Definições → O meu perfil', fim: ', e cada registo na ficha dele. O email da conta só o muda a equipa: pede-o aqui.',
    pagina: '', rotulo: 'O que está errado e como deve ficar', exemplo: 'O meu email mudou para nome@exemplo.pt.', falta: 'Escreve o que está errado e como deve ficar.' },
  apagar: { nome: 'Apagar', sub: 'os meus dados',
    ja: 'Podes apagar já a conta, com todos os dados, em ', onde: 'Definições → Segurança → Apagar a conta', fim: '. Não há volta atrás.',
    pagina: 'cloud', ir: 'Ir para Segurança', rotulo: 'Queres acrescentar alguma coisa?' },
  opor: { nome: 'Opor-me', sub: 'a um tratamento',
    ja: 'Os emails e as notificações desligam-se já em ', onde: 'Definições → Comunicações', fim: '.',
    pagina: 'comunicacoes', ir: 'Ir para Comunicações', rotulo: 'A que te opões, e porquê', exemplo: 'Não quero que guardem o registo de quem viu a minha conta.', falta: 'Escreve a que te opões.' },
};

/* O formulário dos «Os meus dados», dentro da janela «Novo pedido»: as quatro
   escolhas e, depois de escolher, o que já se faz sem esperar e a caixa.
   Devolve: o HTML (texto). */
function blocoDosDados() {
  return '<div><div class="flabel" id="tk_d_rot">O que queres pedir <span class="req">*</span></div>' +
    '<div class="seg c2" role="radiogroup" aria-labelledby="tk_d_rot" id="tk_d">' + Object.keys(AJ_DADOS).map(function (k) {
      return '<button type="button" class="opt" role="radio" aria-checked="false" data-d="' + k + '" data-toca="rascunho" data-click="CW.dadosEscolher(\'' + k + '\')"><b>' + AJ_DADOS[k].nome + '</b><small>' + AJ_DADOS[k].sub + '</small></button>';
    }).join('') + '</div></div>' +
    '<div id="tk_d_ja" role="status"></div>' +
    '<div class="tk-campo" id="tk_d_campo" hidden><label><span class="rotulo-txt" id="tk_d_txt"></span><textarea id="tk_dt" class="tk-desc" maxlength="4000"></textarea></label></div>' +
    '<p class="hint aj-ler-sem">A resposta chega no prazo de um mês, aqui e por email. Se for preciso mais tempo, a equipa diz-te porquê.</p>';
}

/* Escolhe o que se pede sobre os dados: mostra o que a app já faz sozinha e
   a caixa do texto, obrigatória só quando sem ela não há o que responder.
   Recebe: k — uma chave de AJ_DADOS.
   Devolve: nada — mexe na janela aberta. */
CW.dadosEscolher = function (k) {
  var d = AJ_DADOS[k], corpo = modalBodyEl();
  if (!d || !corpo) return;
  CW._tkDireito = k;
  [].slice.call(corpo.querySelectorAll('#tk_d [role="radio"]')).forEach(function (o) {
    var on = o.getAttribute('data-d') === k;
    o.setAttribute('aria-checked', on ? 'true' : 'false'); o.classList.toggle('on', on);
  });
  document.getElementById('tk_d_ja').innerHTML = '<div class="tk-junto">' + ic('info', 18) + '<div><p>' + esc(d.ja) + '<b>' + esc(d.onde) + '</b>' + esc(d.fim) + '</p>' +
    (d.pagina ? '<button type="button" class="btn sm" data-toca="ecra" data-click="CW.dadosIr(\'' + jsq(d.pagina) + '\')">' + esc(d.ir) + '</button>' : '') + '</div></div>';
  document.getElementById('tk_d_txt').innerHTML = esc(d.rotulo) + (d.falta ? ' <span class="req">*</span>' : '');
  document.getElementById('tk_dt').placeholder = d.exemplo ? 'Ex: ' + d.exemplo : 'Opcional';
  document.getElementById('tk_d_campo').hidden = false;
  document.getElementById('tk_e').textContent = '';
};

/* Fecha a janela e abre a página das Definições onde se faz já o que se ia pedir.
   Recebe: p — a página ('dados', 'cloud' ou 'comunicacoes').
   Devolve: nada. */
CW.dadosIr = function (p) { ficaPorEnviar(CW._tkDireito, val('tk_dt').trim()); closeModal(); abrirDefinicoes(p); };

/* A janela vai fechar por «Os meus dados»: o que estiver escrito no outro
   formulário fica por enviar, e volta quando ela se abrir (rascunhoDoPedido).
   As capturas não ficam, só quantas eram, como no envio (enviarComCapturas).
   Recebe: direito, texto — os de «Os meus dados», também por enviar ('' depois
   de enviado).
   Devolve: nada. */
function ficaPorEnviar(direito, texto) {
  var c = CW._tkCapturas && CW._tkCapturas.estado, s = val('tk_s').trim(), b = val('tk_b').trim();
  rascunhoGuardar('dados', texto ? { direito: direito, texto: texto, t: Date.now() } : null);
  if (!c) return;
  c.ficaOTexto = true;
  // com o id do envio que já havia: se ele chegou e a resposta se perdeu, repeti-lo não o grava outra vez
  rascunhoGuardar(c.qual, s || b ? { id: c.envio ? c.envio.id : uid(), oQue: c.envio ? c.envio.oQue : '', kind: CW._tkTipo, assunto: s, texto: b, capturas: c.itens.length, t: Date.now() } : null);
}

/* Envia o pedido sobre os dados pessoais (rotas/tickets.js:pedirDados). O que
   falta diz-se junto do campo; o erro do servidor fica escrito na janela.
   Devolve: nada — com o pedido feito, fecha a janela e relê a lista. */
CW.dadosEnviar = function () {
  var k = CW._tkDireito, d = AJ_DADOS[k], e = document.getElementById('tk_e'), b = document.getElementById('tk_enviar'), L = modalTop();
  e.textContent = '';
  if (!d) { e.textContent = 'Escolhe o que queres pedir.'; return; }
  var texto = val('tk_dt').trim();
  if (d.falta && !texto) return falhaCampo('tk_dt', d.falta);
  b.disabled = true;
  ficaPorEnviar(k, texto);
  api('POST', '/api/tickets/dados', { direito: k, texto: texto, context: 'v' + (typeof VERSAO !== 'undefined' ? VERSAO : '?') + ' · ' + (navigator.userAgent || '').slice(0, 120) })
    .then(function () {
      rascunhoGuardar('dados', null);
      fecharEnviada(L);
      CW.tickets = null;
      loadTickets();
      toast('Enviado. Podes acompanhar aqui em Ajuda e sugestões.');
    })
    .catch(function (err) {
      if (L && L.capturas) L.capturas.ficaOTexto = false;
      b.disabled = false; e.textContent = err.message || 'Não foi possível enviar.';
      // a janela fechou a meio: o erro escrito nela já ninguém o vê
      if (L && modalStack.indexOf(L) < 0) toast(err.message || 'Não foi possível enviar.');
    });
};

/* Abre a janela «Novo pedido» (o canvas M-NovoPedido): o tipo num
   segmentado (Problema / Sugestão, que troca os textos sem apagar o que já
   se escreveu), o assunto e a descrição com o contador de caracteres, e a
   nota do que vai junto com o pedido. Os dois campos são obrigatórios (o
   sendTicket recusa-os vazios); os placeholders são exemplos, e o que era
   instrução passou para a nota debaixo da caixa. A caixa da descrição
   (.tk-desc) tem a medida dela no bloco da Ajuda do estilos.css: com o
   teclado aberto encolhe para caber no que se vê da janela (KAN-228).
   Um texto que ficou por enviar volta a aparecer (rascunhoDoPedido).
   Aberta a partir de um erro (KAN-303), traz o assunto e a descrição já
   escritos, a nota diz que o erro também vai, e, se já houver um pedido em
   aberto sobre ele, diz isso primeiro (ajDizPedidoAberto).
   Recebe: kind — 'problema' ou 'sugestao', o tipo com que abre; de
   (opcional) — 'erro' para o pedido do erro do último «Pedir ajuda»
   (CW._ajErro).
   Devolve: nada — abre o modal. */
CW.newTicket = function (kind, de) {
  var soDados = kind === 'dados';
  CW._tkDireito = '';
  var erro = CW._tkErro = de === 'erro' ? CW._ajErro : null;
  var qual = erro ? 'erro:' + erro.id : 'novo', r = rascunhoDoPedido(qual);
  kind = (r ? r.kind : kind) === 'sugestao' ? 'sugestao' : 'problema';
  CW._tkTipo = kind;
  var ja = r ? { assunto: String(r.assunto || ''), texto: r.texto } : erro ? ajTextoDoErro(erro) : { assunto: '', texto: '' };
  var tx = textosDoPedido(kind);
  var opcao = function (k, rotulo) {
    return '<button type="button" role="radio" aria-checked="' + (k === kind) + '" data-tk="' + k + '" data-toca="rascunho" data-click="CW.ticketTipo(\'' + k + '\')">' + rotulo + '</button>';
  };
  // o aviso do texto por enviar vai com o formulário dele: «Os meus dados» tem o seu (ticketTipo)
  var body = '<div class="form tk-form"><div id="tkIncidente">' + (typeof incidenteNoPedido === 'function' ? incidenteNoPedido() : '') + '</div>' + (erro ? '<div id="tk_ja" class="tk-ja-caixa" role="status"></div>' : '') +
    '<div class="segm tk-tipo" role="radiogroup" aria-label="Tipo de pedido">' + opcao('problema', 'Problema') + opcao('sugestao', 'Sugestão') + (erro ? '' : opcao('dados', 'Os meus dados')) + '</div>' +
    '<div id="tk_dados" class="tk-dados" hidden></div><div id="tk_geral" class="tk-dados">' + avisoDoRascunho(r) +
    '<div class="tk-campo"><label>Assunto <span class="req">*</span><input id="tk_s" maxlength="140" placeholder="Ex: ' + tx.assunto + '" autocomplete="off"' + (ja.assunto ? ' value="' + esc(ja.assunto) + '"' : '') + '></label>' +
      '<span class="small num tk-conta" id="tk_s_n" aria-hidden="true">' + ja.assunto.length + ' / 140</span></div>' +
    '<div class="tk-campo"><label><span class="rotulo-txt" id="tk_b_rot">' + tx.rotulo + '</span> <span class="req">*</span><textarea id="tk_b" class="tk-desc" maxlength="4000" ' +
      'placeholder="Ex: ' + tx.exemplo + '">' + esc(ja.texto) + '</textarea></label>' +
      '<div class="hint u-m-n4px-0-0" id="tk_nota">' + tx.nota + '</div>' +
      '<span class="small num tk-conta" id="tk_b_n" aria-hidden="true">' + ja.texto.length + ' / 4000</span></div>' +
    blocoDasCapturas() +
    '<div class="tk-junto">' + ic('info', 18) + '<p>' + (erro
      ? 'Com o pedido vão a versão da app, o browser que usas e o erro: o aviso, o ecrã onde estavas e o código, sem nomes nem valores. Não vão os teus imóveis nem os outros registos da app. '
      : 'Com o pedido vai a versão da app e o browser que usas, e não vão os teus imóveis nem os outros registos da app. ') + 'O que escreves e as capturas ficam no suporte do Rendorium: a equipa recebe só um aviso com o número do pedido. A resposta chega ' + (erro ? 'por email e a Definições → Ajuda e sugestões' : 'aqui e por email') + '.</p></div>' +
    '</div><div id="tk_e" class="small u-c-v-danger" role="alert"></div></div>';
  var L = openModal('Novo pedido', body,
    '<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>' +
    '<button class="btn primary" id="tk_enviar" data-toca="dados" data-click="CW.sendTicket()">Enviar</button>');
  CW._tkCapturas = { L: L, estado: capturasDaJanela(L, qual) };
  ['tk_s', 'tk_b'].forEach(function (id) {
    var campo = document.getElementById(id), conta = document.getElementById(id + '_n');
    if (!campo || !conta || !campo.addEventListener) return;
    campo.addEventListener('input', function () { conta.textContent = String(campo.value || '').length + ' / ' + (id === 'tk_s' ? 140 : 4000); });
  });
  if (erro) { ajDizPedidoAberto(); if (CW.tickets === null) loadTickets(); }
  else if (soDados) CW.ticketTipo('dados');
};

/* Troca o tipo do pedido aberto (o segmentado da janela): muda o rótulo,
   os exemplos e a nota no sítio, sem tocar no que já está escrito. «Os meus
   dados» tem o formulário dele (blocoDosDados), e o «Enviar» passa a ser o dele.
   Recebe: kind — 'problema', 'sugestao' ou 'dados'.
   Devolve: nada — mexe nos textos da janela aberta. */
CW.ticketTipo = function (kind) {
  var dados = kind === 'dados', escolhido = dados ? 'dados' : kind === 'sugestao' ? 'sugestao' : 'problema';
  var geral = document.getElementById('tk_geral'), outro = document.getElementById('tk_dados'), enviar = document.getElementById('tk_enviar');
  if (geral) geral.hidden = dados;
  if (outro) { outro.hidden = !dados; if (dados && !outro.innerHTML) {
    var rd = rascunhoDoPedido('dados');
    outro.innerHTML = avisoDoRascunho(rd) + blocoDosDados();
    if (rd && AJ_DADOS[rd.direito]) { CW.dadosEscolher(rd.direito); document.getElementById('tk_dt').value = rd.texto; }
  } }
  if (enviar) enviar.setAttribute('data-click', dados ? 'CW.dadosEnviar()' : 'CW.sendTicket()');
  // o tipo que o sendTicket envia continua a ser um dos dois dele
  if (!dados) CW._tkTipo = escolhido;
  var tx = textosDoPedido(CW._tkTipo);
  var s = document.getElementById('tk_s'), b = document.getElementById('tk_b');
  var rot = document.getElementById('tk_b_rot'), nota = document.getElementById('tk_nota');
  if (s) s.placeholder = 'Ex: ' + tx.assunto;
  if (b) b.placeholder = 'Ex: ' + tx.exemplo;
  if (rot) rot.textContent = tx.rotulo;
  if (nota) nota.textContent = tx.nota;
  var corpo = modalBodyEl();
  if (corpo) [].slice.call(corpo.querySelectorAll('.tk-tipo [role="radio"]')).forEach(function (o) {
    o.setAttribute('aria-checked', o.getAttribute('data-tk') === escolhido ? 'true' : 'false');
  });
};

/* Valida e envia o pedido escrito no modal, juntando a versão da app e o
   browser (os dados do utilizador não vão), e, num pedido aberto a partir de
   um erro, o contexto dele (ajContextoDoErro) antes do browser, que é o que
   se pode cortar. As capturas vão antes do pedido (enviarComCapturas). Um campo vazio diz-se junto
   dele (componentes.js:falhaCampo); com sucesso fecha o modal e recarrega a
   lista; o erro do servidor fica escrito dentro do próprio modal.
   Recebe: kind (opcional) — 'problema' ou 'sugestao', o tipo que segue para
   a API; sem ele, o que está escolhido na janela.
   Devolve: nada — envia o pedido e fecha o modal quando corre bem. */
CW.sendTicket = function (kind) {
  kind = kind || CW._tkTipo || 'problema';
  var e = document.getElementById('tk_e'), caps = CW._tkCapturas;
  if (caps.estado.aEnviar) return;
  e.textContent = '';
  var subject = val('tk_s').trim(), text = val('tk_b').trim();
  if (!subject) return falhaCampo('tk_s', 'Escreve o assunto.');
  if (!text) return falhaCampo('tk_b', kind === 'sugestao' ? 'Conta a tua ideia.' : 'Conta o que aconteceu.');
  var erro = CW._tkErro;
  var ctx = 'v' + (typeof VERSAO !== 'undefined' ? VERSAO : '?') + ' · ' + (erro ? erro.contexto + ' · ' : '') + (navigator.userAgent || '').slice(0, 120);
  enviarComCapturas(caps.L, caps.estado, '/api/tickets', { kind: kind, subject: subject, body: text, context: ctx })
    .then(function (r) {
      fecharEnviada(caps.L);
      if (erro) {
        CW._tkErro = null;
        if (r && r.id) CW._ajEnviados[erro.id] = r.id;
        // o pedido saiu da resposta de uma pergunta: ela fecha também, e fica o que estava por baixo
        var L = modalTop();
        if (L && L.respostaDeErro) closeModal();
      }
      CW.tickets = null;
      loadTickets();
      toast(erro ? 'Enviado. A resposta chega por email e a Definições → Ajuda e sugestões.' : 'Enviado. Podes acompanhar aqui em Ajuda e sugestões.');
    })
    .catch(function (err) { e.textContent = err.message || 'Não foi possível enviar.'; });
};

/* ---------------- «Pedir ajuda» num aviso de falha (KAN-303) ----------------
   O aviso de uma coisa que a pessoa quis fazer e não conseguiu leva um botão
   (app/componentes.js:avisoComAjuda). Se há uma pergunta frequente que
   responde a esse erro, o botão abre-a; senão abre o pedido já escrito. Os
   dois abrem por cima do que estiver aberto, e ao fechar fica tudo como
   estava. */

/* As perguntas que respondem a erros. Entram na lista das perguntas
   frequentes (partilha.js:PERGUNTAS_FREQUENTES), e por isso também se leem na
   página delas. Vivem aqui, ao lado da tabela que as liga aos erros. */
PERGUNTAS_FREQUENTES.push(
  { id: 'permissao', pergunta: 'A app diz que não tenho permissão, ou que não posso alterar um registo. Porquê?', resposta: 'Num imóvel que outra pessoa partilhou contigo, nem tudo depende de ti. <b>Se és colaborador</b>, o teu cargo diz o que podes adicionar, e só alteras o que tu adicionaste: pede a quem te convidou que te mude o cargo, em <b>Casas → Pessoas → Colaboradores</b>. <b>Partilhar, apagar ou transferir um imóvel</b> só o pode fazer quem o criou. <b>Um movimento dividido por vários imóveis</b> só o altera quem vê esses imóveis todos e, se for de «Todos os imóveis», só quem o registou.' },
  { id: 'varios-imoveis', pergunta: 'Porque não consigo registar um movimento de vários imóveis?', resposta: 'Um movimento de <b>«Todos os imóveis»</b> divide-se pelos imóveis que já eram teus na data dele. Se nenhum era, confirma a data do movimento e a data de compra na ficha de cada imóvel. Um movimento de <b>um grupo</b> precisa de um grupo com imóveis: abre o grupo, em <b>Casas → Grupos</b>, e escolhe-os. Se mesmo assim não der, regista um movimento em cada imóvel.' }
);

/* Os erros que levam «Pedir ajuda», pelo id. O id é estável: é por ele que se
   abre sempre a pergunta certa e que a equipa junta pedidos iguais, mesmo que
   a frase do aviso mude.
   tentei — o que a pessoa queria fazer, a seguir a «Tentei» e a «Não foi
   possível»; pergunta (opcional) — o id da pergunta frequente que responde a
   este erro, escolhida à mão. */
var ERROS_COM_AJUDA = {
  'sem-permissao': { tentei: 'mudar um registo de um imóvel partilhado', pergunta: 'permissao' },
  'mov-dividir': { tentei: 'registar um movimento dividido por vários imóveis' },
  'mov-sem-imoveis': { tentei: 'registar um movimento de todos os imóveis', pergunta: 'varios-imoveis' },
  'mov-grupo-vazio': { tentei: 'registar um movimento de um grupo', pergunta: 'varios-imoveis' },
  'mov-grupo-fora': { tentei: 'registar um movimento de um grupo', pergunta: 'varios-imoveis' },
  'mov-amortizar': { tentei: 'registar uma amortização' },
  'mov-hipoteca-paga': { tentei: 'registar um pagamento de uma hipoteca' },
  'envio-recusado': { tentei: 'guardar uma alteração' },
  'servico-desligado': { tentei: 'usar uma parte da app que está desligada' },
  'anexo-grande': { tentei: 'adicionar um anexo grande', pergunta: 'fotos' },
  'anexo-recusado': { tentei: 'adicionar um anexo', pergunta: 'fotos' },
  'anexo-outro-aparelho': { tentei: 'abrir um anexo neste aparelho', pergunta: 'fotos' },
  'anexo-abrir': { tentei: 'abrir um anexo' },
  'anexo-guardar': { tentei: 'guardar um anexo no aparelho' },
  'contrato-pdf': { tentei: 'fazer o PDF de um contrato' },
  'acordo-pdf': { tentei: 'fazer o acordo para acabar um contrato' },
  'irs-pdf': { tentei: 'fazer o PDF das rendas para o IRS' },
  'copia-ler': { tentei: 'abrir uma cópia ou um ficheiro' },
  'copia-repor': { tentei: 'repor uma cópia' },
  'relatorio-copiar': { tentei: 'copiar o relatório' },
  'relatorio-partilhar': { tentei: 'partilhar o relatório' },
  'splitwise-ler': { tentei: 'ler um ficheiro do Splitwise' },
  'aparelho-cheio': { tentei: 'guardar uma alteração neste aparelho' },
  'acao-indisponivel': { tentei: 'usar uma ação da app' },
  'app-atualizar': { tentei: 'atualizar a app' },
  'calendario-ligacao': { tentei: 'ligar o meu calendário' },
  'notificacoes': { tentei: 'mudar as notificações' },
  'avisos-email': { tentei: 'mudar os avisos por email' },
  'novidades-email': { tentei: 'mudar as novidades por email' },
  'escolha-guardar': { tentei: 'guardar uma escolha de privacidade' },
  'quotas-guardar': { tentei: 'guardar as quotas de um imóvel' },
  'quotas-responder': { tentei: 'responder a uma proposta de quotas' },
  'imovel-sair': { tentei: 'sair de um imóvel' },
  'imoveis-varios': { tentei: 'apagar vários imóveis' },
  'grupos-varios': { tentei: 'apagar vários grupos' },
  'controlo-responder': { tentei: 'responder a um pedido para passar o controlo de um imóvel' },
  'conta-ligar': { tentei: 'ligar a minha conta a outra' },
  'conta-desligar': { tentei: 'desligar a minha conta de outra' },
  'partilha-guardar': { tentei: 'partilhar imóveis com outra pessoa' },
  'partilha-pedir': { tentei: 'pedir que partilhem um imóvel comigo' },
  'partilha-responder': { tentei: 'responder a um pedido de partilha' },
  'partilha-ligacao': { tentei: 'mudar uma ligação de partilha' },
  'convite-criar': { tentei: 'criar um convite para um colaborador' },
  'convite-apagar': { tentei: 'cancelar um convite' },
  'convite-aceitar': { tentei: 'aceitar um convite' },
  'cargo-guardar': { tentei: 'guardar um cargo' },
  'cargo-apagar': { tentei: 'apagar um cargo' },
  'colaborador-mudar': { tentei: 'mudar o que um colaborador pode fazer' },
  'colaborador-remover': { tentei: 'remover um colaborador' },
  'grupo-mudar': { tentei: 'mudar um grupo' },
  'grupo-partilhar': { tentei: 'mudar a partilha de um grupo' },
  'grupo-entrar': { tentei: 'entrar num grupo' },
  'grupo-responder': { tentei: 'responder a um pedido para entrar num grupo' },
  'grupo-sair': { tentei: 'sair de um grupo' },
  'grupo-apagar': { tentei: 'apagar um grupo' },
  'equipa-autorizar': { tentei: 'responder ao pedido da equipa para ver a minha conta' }
};

/* Os ecrãs que tapam a app toda (docs/design.md, «Um portão por cima de tudo
   não mostra avisos»): uma janela da Ajuda abria por trás deles. */
var AJ_PORTOES = ['cwTerms', 'cwLegal', 'cwEmail', 'cwDoc', 'cwRepor', 'cwUpd', 'cwUpd2'];

/* A Ajuda pode abrir agora? Precisa de sessão, e de nada por cima da app: nem
   o ecrã de entrada, nem um portão, nem a versão trancada. Na vista só de
   leitura da equipa (app/leitura.js) não, porque o pedido saía em nome da
   pessoa.
   Recebe: nada.
   Devolve: true/false. */
function ajPodeAbrir() {
  if (!(CW.user && CW.user.id) || CW.trancado || (typeof window !== 'undefined' && window.CW_LEITURA)) return false;
  if (authEl && authEl.style.display !== 'none') return false;
  return !AJ_PORTOES.some(function (id) {
    var e = document.getElementById(id);
    return !!e && e.isConnected !== false && !(e.style && e.style.display === 'none');
  });
}

/* Esta falha passa sozinha, ou já tem um ecrã que a diz? Sem rede e sem
   resposta a tempo (o pedido de ajuda também não seguia), o servidor a mandar
   esperar (429), e os que abrem um portão: aí o aviso sai sem botão.
   Recebe: erro — o Error do nucleo.js:api, ou nada.
   Devolve: true/false. */
function ajFalhaPassa(erro) {
  if (!erro) return false;
  return !!erro.semResposta || !!erro.trancado || erro.message === FRASES_API.semRede || erro.status === 429 || erro.status === 426 ||
    erro.erro === 'email_por_confirmar' || erro.erro === 'termos_por_aceitar';
}

/* Um texto da app sem dados de ninguém, para o contexto do pedido: saem os
   nomes que esta conta tem escritos (imóveis, pessoas — também só o primeiro
   nome —, hipotecas, grupos, planeados, modelos, o meu), o que vem entre
   aspas, os emails e os números (valores, datas, NIF).
   Recebe: s — o texto.
   Devolve: o texto, com «…» no lugar de cada nome e # no de cada número. */
function ajSemDados(s) {
  var t = String(s == null ? '' : s), nomes = [];
  var junta = function (n) { n = String(n || '').trim(); if (n.length > 2 && nomes.indexOf(n) < 0) nomes.push(n); };
  var coisa = function (x) { if (x) { junta(x.name); junta(x.address); } };
  var pessoa = function (x) { if (x) { coisa(x); junta(String(x.name || '').trim().split(/\s+/)[0]); } };
  var d = typeof db !== 'undefined' && db ? db : {}, st = CW.state || {};
  var cada = function (l, f) { (Array.isArray(l) ? l : []).forEach(f); };
  [d.properties, d.groups, d.recurring, d.templates].forEach(function (l) { cada(l, coisa); });
  [d.owners, d.tenants, d.visits, st.collaborators, st.connections, [CW.user]].forEach(function (l) { cada(l, pessoa); });
  cada(d.properties, function (p) { cada(p.loans, coisa); cada(p.rooms, coisa); });
  // o nome inteiro e só palavras inteiras: «Ana» não sai de «Anabela»
  nomes.sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
    t = t.replace(new RegExp('(^|[^\\p{L}\\p{N}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[^\\p{L}\\p{N}]|$)', 'gu'), '$1…');
  });
  t = t.replace(/[^\s«»“”<>()]+@[^\s«»“”<>()]+/g, '…');
  for (var antes = ''; antes !== t;) { antes = t; t = t.replace(/«[^«»]*»|“[^“”]*”/g, '…'); }
  return t.replace(/\d+(?:[.,:\/\s\u00a0-]*\d+)*/g, '#').replace(/\s+/g, ' ').trim();
}

/* O contexto técnico de um erro, como estava quando o aviso apareceu: o id, o
   separador, a janela de cima, o código e a mensagem do servidor quando os
   há, e a frase do aviso. Sem dados de ninguém (ajSemDados); de uma ficha diz
   só «ficha», porque o título dela é o nome do registo.
   Recebe: m — a frase do aviso; id — o id do erro; erro — o Error, ou nada.
   Devolve: o texto. */
function ajContextoDoErro(m, id, erro) {
  var L = typeof modalTop === 'function' ? modalTop() : null, sub = typeof setPage !== 'undefined' && setPage ? '/' + setPage : '';
  var partes = ['erro ' + id, 'ecrã ' + ondeEstava() + sub, 'janela ' + (!L ? 'nenhuma' : L.ficha ? 'ficha' : ajSemDados(L.title).slice(0, 40))];
  if (erro && erro.status) partes.push('HTTP ' + erro.status + (erro.erro ? ' ' + String(erro.erro).slice(0, 40) : ''));
  partes.push('aviso: ' + ajSemDados(m).slice(0, 120));
  if (erro && erro.message && erro.message !== m) partes.push('servidor: ' + ajSemDados(erro.message).slice(0, 120));
  return partes.join(' · ');
}

/* O que o «Pedir ajuda» de um aviso faz (componentes.js:avisoComAjuda), ou
   nada quando o aviso não o deve ter: a Ajuda não se pode abrir
   (ajPodeAbrir), a falha passa sozinha (ajFalhaPassa), ou não há rede e o
   erro não tem pergunta que responda. O contexto apanha-se já, com o ecrã e a
   janela onde a pessoa estava.
   Recebe: m — a frase do aviso; id — o id do erro (ERROS_COM_AJUDA); erro
   (opcional) — o Error do servidor.
   Devolve: função sem argumentos que abre a resposta ou o pedido, ou null. */
CW.ajudaDoErro = function (m, id, erro) {
  if (!ajPodeAbrir() || ajFalhaPassa(erro)) return null;
  var def = ERROS_COM_AJUDA[id] || {};
  var q = def.pergunta ? PERGUNTAS_FREQUENTES.filter(function (x) { return x.id === def.pergunta; })[0] : null;
  if (!q && navigator.onLine === false) return null;
  var e = { id: id, frase: String(m || ''), tentei: def.tentei || 'fazer uma coisa', contexto: ajContextoDoErro(m, id, erro) };
  return function () {
    if (!ajPodeAbrir()) return;
    CW._ajErro = e;
    if (q) ajAbrirResposta(q); else CW.newTicket('problema', 'erro');
  };
};

/* A resposta a um erro, numa janela por cima do que estiver aberto: a
   pergunta frequente já aberta e, para quando ela não chega, o pedido com o
   que aconteceu lá dentro. Os ids da página das perguntas não se repetem
   aqui: ela pode estar por baixo.
   Recebe: q — a pergunta (PERGUNTAS_FREQUENTES).
   Devolve: nada — abre a janela, marcada (respostaDeErro) para o envio de um
   pedido aberto a partir dela a fechar também. */
function ajAbrirResposta(q) {
  var L = openModal('Perguntas frequentes',
    '<div class="aj-ler"><p class="aj-ler-tit">' + esc(q.pergunta) + '</p>' +
      '<div class="aj-fr aj-fr-janela">' + q.resposta + '</div>' +
      '<p class="hint u-m-0">Se isto não resolver, envia um pedido: o que aconteceu já vai escrito.</p></div>',
    '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>' +
    '<button type="button" class="btn primary" data-toca="camada" data-click="CW.newTicket(\'problema\',\'erro\')">Enviar um pedido</button>');
  if (L) L.respostaDeErro = true;
}

/* O pedido já escrito de um erro: o assunto e a descrição na voz da pessoa,
   que os muda como quiser. A frase vai entre « », menos quando já traz umas
   dela: aí segue a seguir a dois pontos, para não haver aspas dentro de aspas.
   Recebe: e — o erro ({tentei, frase}).
   Devolve: {assunto, texto}. */
function ajTextoDoErro(e) {
  var frase = e.frase.trim().replace(/\.$/, '');
  return { assunto: ('Não foi possível ' + e.tentei).slice(0, 140),
    texto: 'Tentei ' + e.tentei + ' e a app disse' + (/[«»]/.test(frase) ? ': ' + frase + '.' : ' «' + frase + '».') };
}

/* O pedido que esta pessoa já tem em aberto sobre o mesmo erro: o que saiu
   desta página com esse id, ou um com o assunto que a app escreve para ele.
   Recebe: e — o erro ({id, tentei, frase}).
   Devolve: o pedido (como vem da API), ou null (também enquanto os pedidos
   não chegam). */
function ajPedidoDoErro(e) {
  var id = CW._ajEnviados[e.id], assunto = ajTextoDoErro(e).assunto;
  return (CW.tickets || []).filter(function (x) { return x.status !== 'concluido' && (x.id === id || x.subject === assunto); })[0] || null;
}
CW._ajErro = null;        // o erro do último «Pedir ajuda» ({id, frase, tentei, contexto})
CW._ajEnviados = {};      // id do erro → id do pedido que saiu nesta página

/* Diz, na janela do pedido de um erro, que já há um em aberto sobre ele, com
   a porta para o ver: um segundo igual não ajuda ninguém. Não impede o envio,
   que pode ter acontecido outra coisa. Corre ao abrir a janela e quando os
   pedidos chegam (loadTickets).
   Recebe: nada (lê o CW._tkErro).
   Devolve: nada — enche ou esvazia o #tk_ja. */
function ajDizPedidoAberto() {
  var c = document.getElementById('tk_ja');
  if (!c || !CW._tkErro) return;
  var x = ajPedidoDoErro(CW._tkErro);
  c.innerHTML = x ? '<div class="tk-junto tk-ja">' + ic('info', 18) + '<p>Já enviaste um pedido sobre isto a ' + diaDoPedidoAjuda(x.created_at) +
    ', e ainda está em aberto. Envia outro só se aconteceu uma coisa diferente. ' +
    '<a href="#" data-toca="camada" data-click="event.preventDefault();CW.pedidoAbrir(\'' + jsq(x.id) + '\')">Ver o pedido</a></p></div>' : '';
}

// Erros na app chegam a quem programa sem o utilizador ter de os contar.
// Sem sessão também: um erro no ecrã de entrada é o que mais custa deixar
// passar, porque quem fica preso lá não tem como o contar de outra maneira.
var errCount = 0;
var errVistos = {};
// Envia um relato de erro para a API: mensagem, detalhe (stack), versão, ecrã
// e user agent. No máximo 8 por sessão e cada mensagem conta uma vez; falhas
// no envio são silenciosas — não há para onde reportar o próprio relato.
// Recebe: msg — a mensagem do erro (qualquer valor; é convertido em texto);
// detail — o detalhe (stack e afins, também vira texto; pode vir vazio).
// Devolve: nada — envia o relato à API, ou desiste em silêncio.
function reportErr(msg, detail) {
  if (errCount >= 8) return;
  // o mesmo erro em ciclo conta uma vez: um requestAnimationFrame partido
  // dispara centenas de vezes por segundo
  var chave = String(msg).slice(0, 120);
  if (errVistos[chave]) return;
  errVistos[chave] = 1;
  errCount++;
  /* A versão vai sempre. Desde que a app se atualiza sozinha, um relato de
     quem ainda está numa versão antiga parece um defeito da versão em vigor
     — e faz perder tempo a procurar o que já foi corrigido. */
  api('POST', '/api/reports', {
    message: String(msg).slice(0, 500),
    detail: String(detail || '').slice(0, 1500),
    versao: typeof VERSAO !== 'undefined' ? VERSAO : null,
    ecra: ondeEstava(),
    agente: String(navigator.userAgent || '').slice(0, 180),
  }).catch(function () {});
}
// em que ecrã estava a pessoa: ajuda a reproduzir, e `tab` pode ainda não
// existir se o erro for cedo
// Devolve: o nome do ecrã atual, como string — 'arranque' se `tab` ainda não existir.
function ondeEstava() {
  try { return String(tab); } catch (e) { return 'arranque'; }
}
/* O detalhe de um erro, com tudo o que o browser der: tipo e mensagem,
   as primeiras linhas da stack, ficheiro:linha:coluna, e — quando ele
   esconde tudo (script de outra origem, valor lançado que não é Error,
   Safari sem stack) — diz isso, em vez de deixar «: · ecrã» sem nada.
   Fecha com o ecrã, o URL, a rede, e o rasto do que a pessoa fazia.
   Recebe: erro — o Error (ou a razão de uma promessa: pode ser qualquer
   valor); ev (opcional) — o ErrorEvent, para o ficheiro/linha/coluna.
   Devolve: texto de várias linhas, pronto para o relato. */
function detalheDoErro(erro, ev) {
  var linhas = [];
  if (erro && typeof erro === 'object' && (erro.name || erro.message || erro.stack)) {
    linhas.push((erro.name || 'Error') + ': ' + (erro.message || '(sem mensagem)') +
      (erro.status ? ' · HTTP ' + erro.status : ''));
    var msg = String(erro.message || '');
    var st = String(erro.stack || '').split('\n')
      .filter(function (l) { return l.trim() && !(msg && l.indexOf(msg) > -1); })
      .slice(0, 6).join('\n');
    if (st) linhas.push(st);
  } else if (erro !== undefined && erro !== null) {
    var s;
    try { s = typeof erro === 'string' ? erro : JSON.stringify(erro); } catch (x) { s = String(erro); }
    linhas.push('valor lançado (não é Error): ' + String(s).slice(0, 300));
  }
  if (ev && (ev.filename || ev.lineno)) {
    linhas.push((ev.filename || '?') + ':' + (ev.lineno || 0) + ':' + (ev.colno || 0));
  }
  if (!linhas.length) {
    linhas.push('o browser não deu ficheiro, linha nem stack — costuma ser um script de ' +
      'outra origem (extensão, SDK de terceiros) ou um erro do próprio browser');
  }
  var onde = 'ecrã ' + ondeEstava();
  try {
    onde += ' · ' + String(location.pathname + location.hash).slice(0, 80) +
      (navigator.onLine === false ? ' · sem rede' : '') +
      (document.visibilityState === 'hidden' ? ' · página escondida' : '');
  } catch (x2) {}
  linhas.push(onde);
  if (CW._rasto && CW._rasto.length) linhas.push('rasto: ' + CW._rasto.join(' | '));
  return linhas.join('\n');
}
window.addEventListener('error', function (e) {
  reportErr(e.message || (e.error && e.error.message) || 'Erro sem mensagem', detalheDoErro(e.error, e));
});
window.addEventListener('unhandledrejection', function (e) {
  var r = e.reason;
  reportErr('Promessa rejeitada: ' + ((r && r.message) || (typeof r === 'string' ? r : 'sem mensagem')),
    detalheDoErro(r));
});
// cada mudança de ecrã entra no rasto que vai nos relatos
var _goRasto = go;
go = function (id) { rastoPoe('→ ' + id); return _goRasto.apply(this, arguments); };

// leva o que a armadilha do index.html apanhou antes de este ficheiro existir
(function () {
  var fila = window.__erros, jaLevados = window.__errosLevados;
  // a partir daqui os relatos são deste ficheiro: o temporizador da armadilha
  // não pode voltar a enviar o que já foi relatado (dava ×2 no Discord)
  window.__errosLevados = 1;
  if (!fila || !fila.length || jaLevados) return;
  fila.splice(0).forEach(function (r) { reportErr(r.message, r.detail); });
})();

// Embrulha um documento legal (Termos ou Privacidade) num cartão de leitura
// com botão para voltar à página legal das Definições.
// Recebe: html — o corpo do documento, já em HTML.
// Devolve: o HTML do cartão com o documento e o botão de voltar, como string.
function vDoc(html) {
  return '<div class="card"><div class="lg">' + html + '</div></div>' +
    '<div class="toolbar u-mt-14px">' +
    '<button class="btn" data-click="goSet(\'legal\')">' + ic('chev', 15) + ' Voltar</button></div>';
}

/* A data sai dos próprios documentos (legal.js:VERSION), e não escrita à mão
   ao lado deles: estavam desencontradas — aqui dizia 2 de setembro e os
   documentos diziam 4. E lê-se como as outras datas da app, em dd/mm/aaaa. */
var LEGAL_UPDATED = dPT(L.version) || L.version;

// O aviso prático não repete os documentos: os Termos e a Política dizem-no
// com valor legal, aqui fica só o essencial.
// Devolve: o HTML da página legal das Definições, como string.
function vLegal() {
  return navRow('Termos e Condições', 'Em vigor desde ' + LEGAL_UPDATED, 'contract', 'termos') +
    '<div class="u-h-10px"></div>' +
    navRow('Política de Privacidade', 'Dados, direitos e subcontratação', 'lock', 'privacidade') +
    '<div class="u-h-16px"></div>' +
    card('Antes de confiares dados reais', 'O que convém saberes',
      '<div class="hint u-fs-14px u-lh-1p6">' +
      '<p class="u-m-0-0-8px">A app evolui continuamente e é fornecida tal como está.</p>' +
      '<ul class="u-m-0 u-pl-18px">' +
      '<li class="u-mb-5px"><b>Guarda as tuas próprias cópias</b> em Definições → Importar e cópias — nenhuma nuvem substitui uma cópia tua.</li>' +
      '<li class="u-mb-5px">Anexos e fotos sincronizam com a sessão iniciada, mas não entram nas cópias de segurança.</li>' +
      '<li class="u-mb-5px">Os valores e projeções são estimativas, não aconselhamento fiscal ou jurídico.</li>' +
      '<li class="u-mb-5px">O contrato em PDF é um modelo genérico: revê-o antes de assinar.</li>' +
      '<li>Ao guardares dados de inquilinos, a responsabilidade por eles é tua.</li>' +
      '</ul></div>') +
    '<div class="hint u-ta-center u-mt-16px">Versão ' + L.version + '</div>';
}

/* Ecrã de entrada: sempre que a app abre (depois da sessão iniciada),
   mostra-se o aviso e nada mais, até o utilizador continuar. */

// trava a página por baixo enquanto um ecrã de entrada estiver aberto
// Recebe: on — true trava o scroll; false destrava, mas só se já não houver
// nenhum ecrã ou modal aberto por cima.
// Devolve: nada — mexe nas classes e no estilo do documento.
function lockScroll(on) {
  try {
    var h = document.documentElement;
    if (on) {
      if (h.classList.contains('noscroll')) return;
      CW._lockY = window.scrollY || 0;
      h.classList.add('noscroll');
      document.body.style.top = -CW._lockY + 'px';
    } else {
      if (!h.classList.contains('noscroll')) return;
      if (modalStack.length || document.body.classList.contains('open')) return;
      if (document.getElementById('cwLegal')) return;
      if (document.getElementById('cwTerms')) return;
      if (document.getElementById('cwDoc')) return;
      if (authEl && authEl.style.display !== 'none') return;
      h.classList.remove('noscroll');
      document.body.style.top = '';
      window.scrollTo(0, CW._lockY || 0);
    }
  } catch (e) {}
}

/* Contas anteriores aos termos: pedir aceitação antes de deixar usar a app.
   Quem recusar tem a conta apagada, depois de avisado e de confirmar. */

// Os ecrãs de entrada (sessão, aviso, termos) vivem acima dos modais, por
// isso o documento tem de abrir numa camada própria, por cima de tudo.
// Recebe: e — o evento do clique, para o preventDefault (tolera null);
// page — 'termos' ou 'privacidade', o documento a abrir.
// Devolve: nada — monta a camada #cwDoc por cima de tudo e trava o scroll.
CW.readDoc = function (e, page) {
  if (e && e.preventDefault) e.preventDefault();
  var doc = page === 'termos' ? L.termos : L.privacidade;
  var t = page === 'termos' ? 'Termos e Condições' : 'Política de Privacidade';
  var old = document.getElementById('cwDoc');
  if (old) old.remove();
  var el = document.createElement('div');
  el.id = 'cwDoc';
  // sem enchimento em cima: o cabeçalho preso (estilos.css:.cw-doc-topo) é que
  // desce abaixo da barra de estado, e o texto que rola não passa por cima dele
  el.style.cssText = 'position:fixed;inset:0;z-index:210;background:var(--bg);overflow:auto;overscroll-behavior:contain;' +
    'padding:0 16px calc(var(--inset-bottom,0px) + 24px)';
  el.innerHTML =
    '<div class="u-maxw-720px u-m-0-auto">' +
    '<div class="cw-doc-topo u-pos-sticky u-t-0 u-bg-v-bg u-z-1 ' +
    'u-d-flex u-ai-center u-g-12px u-bb-1px-solid-v-line">' +
    '<button class="btn" data-click="CW.closeDoc()">' + ic('chev', 15) + ' Voltar</button>' +
    '<b class="u-fx-1 u-minw-0 u-fs-15px">' + t + '</b></div>' +
    '<div class="lg u-mt-16px">' + doc + '</div>' +
    '<div class="toolbar u-m-20px-0-0">' +
    '<button class="btn primary" data-click="CW.closeDoc()">Voltar</button></div></div>';
  document.body.appendChild(el);
  lockScroll(true);
};

// Fecha a camada do documento aberta pelo CW.readDoc e devolve o scroll à página.
// Devolve: nada — remove a camada #cwDoc e destrava o scroll.
CW.closeDoc = function () {
  var el = document.getElementById('cwDoc');
  if (el) el.remove();
  lockScroll(false);
};

/* O ecrã inteiro dos Termos (o canvas M-Termos), que serve à aceitação
   (showTermsGate) e ao aviso de uma versão nova (avisoDosTermos): o ícone do
   documento, o título, a frase, o que muda depois da versão que vale para a
   pessoa (legal.js:mudaDesde; quem saltou uma vê também as dela), os dois
   documentos para ler (cada um abre por cima, CW.readDoc), o que cada um dos
   dois junta, e os botões. Se já estiver aberto, não duplica.
   Recebe: o — { titulo, frase, aceite (opcional: a versão que vale para a
   pessoa; sem ela vão as linhas todas) }, em texto, que se escapa aqui; meio
   — o HTML entre os documentos e os botões; botoes — o HTML dos botões.
   Devolve: true se o abriu (#cwTerms, com o scroll travado). */
function ecraDosTermos(o, meio, botoes) {
  if (document.getElementById('cwTerms')) return false;
  var el = document.createElement('div');
  el.id = 'cwTerms';
  el.style.cssText = 'position:fixed;inset:0;z-index:196;background:var(--bg);overflow:auto;overscroll-behavior:contain;' +
    'display:flex;justify-content:center;padding:calc(28px + var(--inset-top,0px)) 20px calc(24px + var(--inset-bottom,0px))';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'tgTit');
  var doc = function (page, titulo, sub) {
    return '<button type="button" class="tg-doc" data-toca="camada" data-click="CW.readDoc(event,\'' + page + '\')">' +
      '<span class="tg-doc-txt"><b>' + titulo + '</b><span class="small">' + sub + '</span></span>' +
      '<span class="seta">' + ic('chevR', 20) + '</span></button>';
  };
  var muda = L.mudaDesde(o.aceite);
  el.innerHTML =
    '<div class="tg-caixa">' +
    '<span class="tg-ic" aria-hidden="true">' + ic('contract', 28) + '</span>' +
    '<div class="tg-cab"><h1 id="tgTit" tabindex="-1">' + esc(o.titulo) + '</h1><p class="num">' + esc(o.frase) + '</p></div>' +
    (muda.length ? '<div class="tg-aviso"><p class="tg-aviso-tit">O que muda</p><ul>' +
      muda.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>' : '') +
    '<div class="card tg-docs">' +
      doc('termos', 'Termos e Condições', 'O acordo entre ti e quem opera o serviço') +
      doc('privacidade', 'Política de Privacidade', 'Que dados tratamos, porquê e por quanto tempo') +
    '</div>' + meio +
    '<div class="tg-botoes">' + botoes + '</div><p id="cwt_err" class="small u-c-v-danger" role="alert"></p></div>';
  document.body.appendChild(el);
  lockScroll(true);
  // o foco entra no ecrã, para o teclado e o leitor de ecrã não ficarem na app por trás
  try { document.getElementById('tgTit').focus({ preventScroll: true }); } catch (e) {}
  return true;
}

// Tira o ecrã dos Termos da frente e deixa seguir o que esperava por ele (as
// notificações do telemóvel que o servidor recusou enquanto faltava aceitar, push.js).
// Devolve: nada.
function fecharEcraDosTermos() {
  var el = document.getElementById('cwTerms');
  if (el) el.remove();
  lockScroll(false);
  if (typeof avtContaPronta === 'function') avtContaPronta();
}

// o «Guardar uma cópia» dos dois ecrãs dos Termos
var BOTAO_COPIA_TERMOS = '<button type="button" class="btn" data-toca="nada" data-click="CW.copiaNosTermos()">' + ic('down', 18) + ' Guardar uma cópia</button>';

/* Ecrã bloqueante para quem ainda não aceitou a versão que se aceita com um
   toque (worker/src/lib/termos.js:TERMOS_PASSAGEM): além do que muda, o
   essencial do aviso prático, e só sai dali aceitando — ou recusando, o que
   apaga a conta depois de mais uma confirmação, essa sim com o botão vermelho (CW.refuseTerms).
   Recebe: aceite (opcional) — a versão que a pessoa aceitou (o terms do
   /api/me); sem ela (nucleo.js:api, no 403), vão as linhas todas.
   Devolve: nada — monta o ecrã #cwTerms e trava o scroll. */
function showTermsGate(aceite) {
  var abriu = ecraDosTermos({
    titulo: 'Os termos foram atualizados',
    frase: 'A versão de ' + LEGAL_UPDATED + ' dos Termos e da Política de Privacidade substitui a que aceitaste. ' +
      'Para continuar a usar a app, aceita a versão nova.',
    aceite: aceite,
  }, '<div class="tg-aviso"><p class="tg-aviso-tit">Antes de confiares dados reais</p><ul>' +
      '<li>Guarda cópias tuas: aqui, em «Guardar uma cópia», ou depois em Definições → Importar e cópias.</li>' +
      '<li>Os valores e as projeções são estimativas, não aconselhamento.</li>' +
      '<li>O contrato em PDF é uma minuta genérica.</li>' +
      '<li>Quem guarda dados de inquilinos é responsável por eles.</li></ul></div>',
  '<button type="button" class="btn primary" data-toca="dados" data-click="CW.acceptTerms()">Aceitar e continuar</button>' +
    BOTAO_COPIA_TERMOS +
    '<button type="button" class="btn ghost tg-recusa" data-toca="camada" data-click="CW.refuseTerms()">Recusar e apagar a conta</button>');
  // a recusa pede a palavra-passe? Pergunta-se já, para a janela abrir sem esperar
  if (abriu) recusaPedePalavra().catch(function () {});
}

/* O aviso de uma versão nova dos Termos, a quem já aceitou a regra do uso
   (KAN-582): o dia em que passa a valer, o que muda e como sair. Não pede
   nada: «Fechar» fecha-o, e o servidor guarda que foi visto. Sem o toque,
   volta a aparecer da próxima vez.
   Quem só abre a app depois do dia vê-o na mesma, antes de o uso contar.
   Recebe: aviso — o do /api/me ({ versao, desde, vale, passou }, worker/src/lib/termos.js).
   Devolve: nada — monta o ecrã. */
function avisoDosTermos(aviso) {
  var dia = String(aviso.vale).split('-').reverse().join('/');
  CW._termosPorVer = aviso.versao;
  ecraDosTermos({
    titulo: (aviso.passou ? 'Os termos mudaram a ' : 'Os termos mudam a ') + dia,
    frase: aviso.passou
      ? 'Se continuares a usar a app, passa a valer para ti a versão nova dos Termos e da Política de Privacidade.'
      : 'Se continuares a usar a app a partir desse dia, passa a valer para ti a versão nova dos Termos e da Política de Privacidade. ' +
        'Até lá, vale a anterior.',
    aceite: aviso.desde,
  }, '<p class="small">Se não concordares, guarda uma cópia dos teus dados e apaga a conta em Definições → Segurança. Não tem custos.</p>',
  '<button type="button" class="btn primary" data-toca="dados" data-click="CW.termosVistos()">Fechar</button>' + BOTAO_COPIA_TERMOS);
}

/* O «Fechar» do aviso: fecha-o e diz ao servidor que foi visto. Se o dia já
   passou, o toque seguinte na app é que conta como uso, e não este. Se o pedido
   falhar, o aviso volta a aparecer da próxima vez que a app abrir.
   Recebe: nada.
   Devolve: nada. */
CW.termosVistos = function () {
  var versao = CW._termosPorVer;
  fecharEcraDosTermos();
  api('POST', '/api/me/terms', { visto: versao }).then(function (r) {
    if (r && r.termos && r.termos.uso) esperarUso(versao);
  }).catch(function () {});
};

/* Depois do dia, o primeiro toque ou tecla a sério na app é o uso que faz
   valer a versão nova: guarda-se uma vez. Abrir a app ou sincronizar não
   chega, e um clique feito por código também não (isTrusted).
   Recebe: versao — a versão que passou a valer.
   Devolve: nada — fica à escuta até esse toque. */
function esperarUso(versao) {
  if (CW._esperaUso === versao) return;
  CW._esperaUso = versao;
  var usou = function (e) {
    if (!e || !e.isTrusted) return;
    document.removeEventListener('click', usou, true);
    document.removeEventListener('keydown', usou, true);
    api('POST', '/api/me/terms', { uso: versao }).catch(function () { CW._esperaUso = ''; });
  };
  document.addEventListener('click', usou, true);
  document.addEventListener('keydown', usou, true);
}

/* O que o /api/me diz dos Termos, posto em prática: pedir a aceitação, avisar
   de uma versão nova, ou esperar pelo primeiro uso depois do dia. Na vista só
   de leitura da equipa não faz nada: quem lá está não é a pessoa.
   Recebe: m — a resposta do /api/me ({ terms, termsCurrent, termos }).
   Devolve: nada. */
function tratarTermos(m) {
  if (window.CW_LEITURA || !m) return;
  var t = m.termos || {};
  if (t.aceitar) showTermsGate(m.terms);
  else if (t.aviso && t.aviso.porVer) avisoDosTermos(t.aviso);
  else if (t.uso) esperarUso(m.termsCurrent);
}

/* Se a recusa dos termos pede a palavra-passe: as contas com palavra-passe
   sim; as só Google e as de teste não (o /api/me diz, temPalavraPasse;
   worker/src/rotas/conta.js:pedePalavraPasse). Pergunta-se uma vez, quando o
   ecrã dos termos abre, e guarda-se a promessa: quando a pessoa toca em
   «Recusar e apagar a conta», a resposta já cá está. Uma falha (sem rede)
   larga a promessa, para o toque seguinte perguntar de novo.
   Recebe: nada.
   Devolve: Promise de booleano. */
function recusaPedePalavra() {
  if (!CW._recusaPede) {
    var p = api('GET', '/api/me').then(function (m) { return !!(m && m.temPalavraPasse); });
    CW._recusaPede = p;
    p.catch(function () { if (CW._recusaPede === p) CW._recusaPede = null; });
  }
  return CW._recusaPede;
}

/* O «Guardar uma cópia» do ecrã dos termos e da janela da recusa (KAN-434):
   a mesma cópia das Definições → Importar e cópias (copias-anexos.js:guardarCopia, só
   com o que é meu, definicoes.js:exportarSoMeu), que o ecrã tapa. Quem não
   aceita os termos novos pode levar os dados antes de apagar a conta, como
   os Termos prometem (ponto 11). Num aparelho que ainda não leu a conta, lê-a
   primeiro (nucleo.js:pullNow): o servidor deixa ler o estado a quem ainda
   não aceitou (worker/src/api.js:PASSA_SEM_TERMOS), e só depois guarda; sem
   rede, diz-se no ecrã em vez de guardar uma cópia vazia.
   Recebe: nada.
   Devolve: nada — abre a janela da cópia (ou diz porque não deu). */
CW.copiaNosTermos = function () {
  var guardar = function () {
    if (typeof exportarSoMeu === 'function') exportarSoMeu(guardarCopia); else guardarCopia();
  };
  if (CW._pulled || typeof pullNow !== 'function') return guardar();
  pullNow(true).then(function () {
    if (CW._pulled) return guardar();
    var x = document.getElementById('cw_ref_e') || document.getElementById('cwt_err');
    if (x) x.textContent = 'Ainda não deu para ler a tua conta. Liga-te à internet e tenta de novo.';
  });
};

/* O «Descarregar as fotos e os documentos» da janela da recusa dos termos
   (KAN-363), para quem os quer soltos, e não dentro da cópia: o ecrã dos termos
   tapa o «Descarregar» de cada um. Descarrega-os aqui, um a um, só os que são
   meus (definicoes.js:exportarSoMeu, o mesmo filtro da cópia), com o nome
   original. Os que não estão neste aparelho vêm do servidor
   (cloud/anexos.js:idbGet), que deixa ler a quem ainda não aceitou
   (worker/src/api.js:portaoDosTermos). Entre um e o seguinte há uma pausa:
   o URL de cada descarga só vive até à seguinte (anexos.js:descarregarBlob).
   Num aparelho que ainda não leu a conta, lê-a primeiro, como a cópia.
   Recebe: nada.
   Devolve: nada — dispara as descargas e diz no fim quantas foram. */
CW.anexosNosTermos = function () {
  var dizer = function (t) {
    var x = document.getElementById('cw_ref_e') || document.getElementById('cwt_err');
    if (x) x.textContent = t;
  };
  var descarregar = function () {
    var metas = [];
    var juntar = function () { metas = typeof allFileMetas === 'function' ? allFileMetas() : []; };
    if (typeof exportarSoMeu === 'function') exportarSoMeu(juntar); else juntar();
    var vistos = {};
    metas = metas.filter(function (m) { if (!m || !m.id || vistos[m.id]) return false; vistos[m.id] = 1; return true; });
    if (!metas.length) return dizer('Não tens fotos nem documentos na conta.');
    var i = 0, foram = 0;
    var seguinte = function () {
      if (i >= metas.length) {
        var falta = metas.length - foram;
        if (falta) dizer(falta === 1 ? 'Um ficheiro não veio. Liga-te à internet e tenta de novo.' : falta + ' ficheiros não vieram. Liga-te à internet e tenta de novo.');
        else dizer('');
        if (foram) toast(foram === 1 ? 'Descarregaste 1 ficheiro.' : 'Descarregaste ' + foram + ' ficheiros.');
        return;
      }
      var m = metas[i++];
      Promise.resolve(idbGet(m.id))
        .then(function (b) { if (b) { descarregarBlob(b, m.name || 'anexo'); foram++; } }, function () {})
        .then(function () { setTimeout(seguinte, 600); });
    };
    seguinte();
  };
  if (CW._pulled || typeof pullNow !== 'function') return descarregar();
  pullNow(true).then(function () {
    if (CW._pulled) return descarregar();
    dizer('Ainda não deu para ler a tua conta. Liga-te à internet e tenta de novo.');
  });
};

// Regista a aceitação dos termos na API e fecha o ecrã bloqueante; se o
// registo falhar, o erro aparece no próprio ecrã e ele fica aberto.
// Devolve: nada — regista na API e fecha o ecrã quando corre bem.
CW.acceptTerms = function () {
  api('POST', '/api/me/terms', { accept: true })
    .then(function () {
      CW.termsOk = true;
      fecharEcraDosTermos();
      toast('Termos aceites.');
    })
    .catch(function (e) {
      var x = document.getElementById('cwt_err');
      if (x) x.textContent = e.message || 'Não foi possível registar a aceitação.';
    });
};

// Modal de confirmação da recusa dos termos: avisa que apaga a conta e tudo o
// que lá está, sugere exportar primeiro e exige escrever APAGAR e, numa conta
// com palavra-passe, a palavra-passe (obrigatória, como no apagar das
// Definições; as contas só Google e as de teste não têm o campo —
// recusaPedePalavra). Aberto por cima do ecrã dos termos (z 196), que tapava
// um modal normal (z 70): a janela ganha a classe que a põe acima dele
// (.modal.sobre-portao). Sem resposta do servidor, diz-se no ecrã dos termos.
// Recebe: nada.
// Devolve: nada — abre o modal de confirmação.
CW.refuseTerms = function () {
  recusaPedePalavra().then(function (comPalavra) {
    var body = '<div class="form">' +
      '<div class="hint u-c-v-danger"><b>A conta e os teus dados serão apagados.</b> ' +
      'Imóveis, contratos, movimentos, pessoas, contas ligadas à tua e os pedidos de ajuda que enviaste. ' +
      'Não há volta atrás.</div>' +
      '<div class="hint">Se quiseres ficar com os teus registos, guarda primeiro uma cópia: pode levar também as fotografias e os ' +
      'documentos. Se os preferires soltos, toca em «Descarregar as fotos e os documentos», antes de apagares a conta.</div>' +
      '<div class="def-botoes"><button type="button" class="btn" data-toca="nada" data-click="CW.copiaNosTermos()">' + ic('down', 18) + ' Guardar uma cópia</button>' +
      '<button type="button" class="btn" data-toca="nada" data-click="CW.anexosNosTermos()">' + ic('down', 18) + ' Descarregar as fotos e os documentos</button></div>' +
      '<label><span class="rotulo-txt">Escreve <b>APAGAR</b> para confirmar</span> <span class="req">*</span><input id="cw_ref_c" placeholder="APAGAR" autocomplete="off" class="u-tt-uppercase"></label>' +
      (comPalavra ? '<label><span class="rotulo-txt">Palavra-passe</span> <span class="req">*</span><input id="cw_ref_p" type="password" autocomplete="current-password"></label>' : '') +
      '<div id="cw_ref_e" class="small u-c-v-danger"></div></div>';
    var L = openModal('Recusar e apagar a conta', body,
      '<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>' +
      '<button class="btn danger" data-toca="dados" data-risco="destroi" data-click="CW.doRefuseTerms()">Apagar definitivamente</button>');
    if (L && L.el && L.el.classList && document.getElementById('cwTerms')) L.el.classList.add('sobre-portao');
  }, function (e) {
    var x = document.getElementById('cwt_err');
    if (x) x.textContent = (e && e.message) || 'Não deu para falar com o servidor. Tenta de novo.';
  });
};

/* Consuma a recusa: a API apaga a conta no servidor (a palavra de confirmação
   e a palavra-passe são validadas lá) e este aparelho fica limpo — dados
   locais, sessão e retrato, pelo ritual de saída (nucleo.js:encerrarSessao)
   — a terminar no ecrã de entrada. A palavra-passe vazia diz-se logo, junto
   ao campo; o que o servidor recusar na palavra-passe (403 errada, 400 vazia)
   e no APAGAR também vai para junto do campo (componentes.js:falhaCampo); o
   resto fica por baixo do formulário.
   Devolve: nada — apaga a conta e deixa a app no ecrã de entrada. */
CW.doRefuseTerms = function () {
  var e = document.getElementById('cw_ref_e');
  e.textContent = '';
  var campo = document.getElementById('cw_ref_p');
  var corpo = { accept: false, confirm: val('cw_ref_c') };
  if (campo) {
    corpo.password = campo.value;
    if (!String(campo.value).trim()) return falhaCampo('cw_ref_p', 'Escreve a tua palavra-passe.');
  }
  api('POST', '/api/me/terms', corpo)
    .then(function () {
      var g = document.getElementById('cwTerms');
      if (g) g.remove();
      encerrarSessao({ apagarDados: true, mensagem: 'Conta apagada. Os termos não foram aceites.' });
    })
    .catch(function (err) {
      var msg = err.message || 'Não foi possível apagar a conta.';
      if (campo && (err.status === 403 || /palavra-passe/.test(msg)) && err.status !== 429) return falhaCampo('cw_ref_p', msg);
      if (/APAGAR/.test(msg)) return falhaCampo('cw_ref_c', msg);
      e.textContent = msg;
    });
};

/* O aviso prático aparece uma vez por aparelho, curto, com o detalhe a um
   toque de distância. (A chave no localStorage mantém o nome antigo para
   não reaparecer a quem já o dispensou.) */
var LS_GATE = 'gi_demo_visto';

// Abre o aviso prático por cima da app, logo depois de haver sessão — uma vez
// por aparelho, seja qual for a versão dos documentos: uns Termos novos têm o
// ecrã deles (showTermsGate) e não o trazem de volta (KAN-269). Fica até se
// carregar num botão.
// Devolve: nada — monta o ecrã #cwLegal e trava o scroll (ou não faz nada,
// se já foi visto neste aparelho ou não houver sessão).
function showLegalGate() {
  if (!CW.user || CW._legalShown) return;
  var visto = null;
  try { visto = localStorage.getItem(LS_GATE); } catch (e) {}
  if (visto) return;
  CW._legalShown = true;
  var el = document.createElement('div');
  el.id = 'cwLegal';
  el.style.cssText = 'position:fixed;inset:0;z-index:195;background:var(--bg);overflow:auto;overscroll-behavior:contain;' +
    'display:flex;justify-content:center;padding:22px';
  el.innerHTML =
    '<div class="card u-maxw-400px u-w-100pc u-p-24px u-m-auto">' +
    '<div class="u-d-flex u-g-12px u-ai-center">' +
    '<span class="avatar u-bg-v-warn-soft u-c-v-warn">' + ic('info', 20) + '</span>' +
    '<div><div class="title u-fs-18px">Antes de começares</div>' +
    '<div class="small">Aparece uma vez em cada aparelho</div></div></div>' +
    '<div class="hint u-fs-14p5px u-lh-1p6 u-mt-14px">' +
    '<b>Guarda cópias de vez em quando</b> — nenhuma nuvem substitui uma cópia tua. ' +
    'Os números que a app mostra são estimativas, não aconselhamento.' +
    '</div>' +
    '<div class="toolbar u-mt-16px u-fxd-column u-g-8px">' +
    '<button class="btn primary u-w-100pc u-jc-center" data-click="CW.acceptLegal()">Começar</button>' +
    '<button class="btn u-w-100pc u-jc-center" data-click="CW.acceptLegal(1)">Ver o aviso completo</button>' +
    '</div></div>';
  document.body.appendChild(el);
  lockScroll(true);
}

// Fecha o aviso prático e marca-o como visto neste aparelho; com `full`, segue
// para a página legal das Definições, onde está o detalhe todo.
// Recebe: full (opcional) — qualquer valor verdadeiro abre a página legal das Definições.
// Devolve: nada — fecha o aviso e grava no localStorage a versão em que se viu.
CW.acceptLegal = function (full) {
  var el = document.getElementById('cwLegal');
  if (el) el.remove();
  try { localStorage.setItem(LS_GATE, L.version); } catch (e) {}
  lockScroll(false);
  if (full) { go('settings'); goSet('legal'); }
};

// As ações da conta (sair, palavra-passe, sessões, apagar) e das ligações
// entre utilizadores vivem em cloud/partilha.js, com a página «Segurança» e a
// partilha entre contas por baixo dos Proprietários.
