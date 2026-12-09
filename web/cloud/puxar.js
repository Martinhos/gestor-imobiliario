/* ===== PUXAR PARA ATUALIZAR ===== */
/* Arrastar para baixo no topo de uma página atualiza-a ali mesmo, como nas
   outras apps do telemóvel (KAN-236).
   ------------------------------------------------------------
   PORQUÊ NA APP, E NÃO NO BROWSER
   A APK é uma WebView sem SwipeRefreshLayout: não tem gesto nenhum. Numa aba
   do Chrome ou do Samsung Internet o browser tem o seu, que recarrega a app
   inteira. O gesto é daqui, igual nos três sítios (a APK, a app instalada e
   a aba), e o do browser desliga-se onde este vive (a classe pux-ligado no
   html: estilos.css, overscroll-behavior-y:contain) — nunca há dois ao mesmo
   tempo, nem quando este se recusa (um campo, uma lista que rola de lado).

   O QUE É ATUALIZAR
   Com sessão, ler já o estado ao servidor (nucleo.js:pullNow, forçado) e
   repintar a página onde se está, sem sair dela; se houver uma versão nova
   da app, passar a ela (novidades.js:CW.verificarVersao, o mesmo caminho do
   arranque). Sem sessão (só local) não há servidor dos dados: o gesto vai só
   à versão e repinta — o que há para ir buscar é a app nova. Uma falha (sem
   rede) diz-se como a sincronização já diz as dela: a faixa vermelha
   (entrada.js:setSyncBadge, que o caiuALigacao acende), sem janela nem
   bloqueio.

   QUANDO VALE
   Só com o dedo (eventos de toque), com a página no topo, sem janela aberta,
   sem a gaveta, sem a seleção nem o painel em edição, e sem começar num
   campo, num contentor que rola para o lado, noutro que rola na vertical e
   não está no topo, ou em quem já tem o gesto (puxNaoComeca). O eixo decide-
   -se aos 10px, ao contrário do carrossel dos separadores
   (navegacao.js:sepArrastoMove): o que é dele nunca é deste.

   A LÓGICA E O DOM
   O estado (parado, a-puxar, armado, a-atualizar, a-voltar) anda numa função
   pura (puxPasso, com puxElastico e puxEixo), provada em testes/puxar.test.js;
   o DOM por cima é fino: ouvir o dedo, pintar o indicador (puxPintar) e
   atualizar (puxAtualizar). O touchmove que cancela a rolagem não é passivo,
   e um ouvinte assim faz o browser esperar pela linha principal antes de
   rolar: só se pendura com a página no topo (puxOuvir). */

/* Os números do gesto, em px e ms: a folga em que o eixo se decide, o
   máximo que o indicador desce, o limiar a partir do qual largar atualiza,
   onde ele fica enquanto atualiza, o mínimo que a roda se vê (um pedido de
   50ms não pisca), e o que a volta demora (a --medio da casa, com folga). */
var PUX = { folga: 10, max: 140, limiar: 72, pouso: 60, minimo: 500, volta: 240 };

/* Onde um gesto nunca começa: os campos, quem já é dono do dedo (a janela, o
   aviso que se arrasta, a pílula do Lab, a barra de baixo, a gaveta, as
   pegas de arrastar, a leitura dos gráficos, o painel em edição) e o que
   flutua por cima (os menus, os filtros, a atualização da app). */
var puxNaoComeca = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),.modal,.toast,.qa-pilula,' +
  'aside,.tabbar,.totop,.pgrab,.chartbox[data-lido],#view.cw-edit .cw-blk,.menupop,.fpanel,#cwUpd,#cwUpdBar';

/* A resistência: o indicador anda cada vez menos quanto mais se puxa, e
   nunca passa do máximo (a curva de uma mola que estica).
   Recebe: d — px que o dedo andou para baixo desde que o gesto começou;
   max (opcional) — o máximo (PUX.max).
   Devolve: px que o indicador desce (0 para d ≤ 0). */
function puxElastico(d, max) {
  var m = max || PUX.max;
  if (!(d > 0)) return 0;
  return m * (1 - Math.exp(-d / m));
}

/* Decide o eixo de um arrasto, aos mesmos 10px do carrossel dos separadores
   e ao contrário dele: para baixo e mais vertical do que de lado é deste;
   tudo o resto (para cima, de lado) é da rolagem ou do carrossel.
   Recebe: dx, dy — px desde onde o dedo pousou; folga (opcional) — PUX.folga.
   Devolve: '' (ainda cedo), 'baixo' ou 'outro'. */
function puxEixo(dx, dy, folga) {
  var f = folga == null ? PUX.folga : folga;
  var ax = Math.abs(dx || 0), ay = Math.abs(dy || 0);
  if (ax < f && ay <= f) return '';
  return dy > f && ay >= ax ? 'baixo' : 'outro';
}

/* O estado com o indicador a seguir o dedo: a-puxar até ao limiar, armado
   a partir dele.
   Recebe: d — px desde que o gesto começou; base — o dy em que começou.
   Devolve: o estado {fase, dist, base}. */
function puxPuxado(d, base) {
  var dist = puxElastico(d);
  return { fase: dist >= PUX.limiar ? 'armado' : 'a-puxar', dist: dist, base: base };
}

/* O passo do gesto: do estado e de um acontecimento, o estado seguinte.
   Pura: não lê o DOM nem o relógio. As fases: parado (com toque: true
   enquanto um dedo pousado num sítio livre ainda pode vir a puxar), a-puxar,
   armado, a-atualizar (o pedido corre; o indicador no pouso) e a-voltar.
   Recebe: s — o estado ({fase, dist, toque?, base?}); ev — {tipo} com
   'pousar' {livre}, 'mover' {dx, dy, cancelavel}, 'largar', 'cancelar',
   'acabou' (o pedido acabou) ou 'voltou' (a volta acabou).
   Devolve: o estado seguinte (o mesmo objeto quando nada muda). */
function puxPasso(s, ev) {
  var e = ev || {}, fase = (s && s.fase) || 'parado';
  var parado = { fase: 'parado', dist: 0, toque: false };
  var arrasto = fase === 'a-puxar' || fase === 'armado';
  switch (e.tipo) {
    case 'pousar':
      // a atualizar ou a voltar, um dedo novo não começa outro
      if (fase !== 'parado') return s;
      return { fase: 'parado', dist: 0, toque: !!e.livre };
    case 'mover':
      if (arrasto) return puxPuxado((e.dy || 0) - (s.base || 0), s.base || 0);
      if (fase !== 'parado' || !s.toque) return s;
      var eixo = puxEixo(e.dx, e.dy);
      if (!eixo) return s;
      /* para baixo, mas o browser já não deixa cancelar a rolagem (ou o
         carrossel pegou nele): fica para quem o tem */
      if (eixo !== 'baixo' || e.cancelavel === false) return parado;
      // a folga não conta: o indicador arranca de zero, sem salto
      return puxPuxado(0, e.dy);
    case 'largar':
      if (fase === 'armado') return { fase: 'a-atualizar', dist: PUX.pouso };
      if (fase === 'a-puxar') return { fase: 'a-voltar', dist: 0 };
      return fase === 'parado' ? parado : s;
    case 'cancelar':
      if (arrasto) return { fase: 'a-voltar', dist: 0 };
      return fase === 'parado' ? parado : s;
    case 'acabou':
      return fase === 'a-atualizar' ? { fase: 'a-voltar', dist: 0 } : s;
    case 'voltou':
      return fase === 'a-voltar' ? parado : s;
  }
  return s;
}

/* ------------------------------------------------------------- o DOM */

var puxS = { fase: 'parado', dist: 0, toque: false };
var puxDedo = { id: null, x0: 0, y0: 0 };
var puxOuvindo = false;

/* A página está no topo (a rolagem do documento: é ele que rola na app).
   Devolve: true/false. */
function puxNoTopo() {
  var y = window.scrollY || window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || 0;
  return y < 1;
}

/* Nada por cima nem a meio: nenhuma janela, nem a gaveta, nem a página
   trancada (lockPage), nem a seleção, nem o painel em edição, nem a app
   trancada pela versão mínima, nem alguém a escrever num campo (o teclado
   aberto: repintar refazia o campo a meio da frase, a regra da leitura de
   fundo, nucleo.js:aEscreverNumCampo).
   Devolve: true/false. */
function puxEstadoLivre() {
  if (typeof modalStack !== 'undefined' && modalStack.length) return false;
  if (typeof aEscreverNumCampo === 'function' && aEscreverNumCampo()) return false;
  if (document.querySelector('.modal.open') || document.getElementById('cwUpd')) return false;
  var b = document.body && document.body.classList, h = document.documentElement.classList;
  if (b && (b.contains('open') || b.contains('sel-on'))) return false;
  if (h && h.contains('noscroll')) return false;
  if (window.CW && (CW.trancado || CW.editMode || CW.selMode)) return false;
  return true;
}

/* Este elemento já tem o dedo: rola para o lado, rola na vertical e não está
   no topo (puxar para baixo é a rolagem dele), ou tirou o gesto ao browser
   (touch-action:none, um arrasto da app).
   Recebe: el — um elemento entre onde o dedo pousou e o body.
   Devolve: true/false. */
function puxRolaDentro(el) {
  var cs;
  try { cs = getComputedStyle(el); } catch (e) { return false; }
  if (!cs) return false;
  if (cs.touchAction === 'none') return true;
  if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(cs.overflowX)) return true;
  return el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(cs.overflowY) && el.scrollTop > 0;
}

/* Um dedo que pousou aqui pode vir a puxar: o estado é livre, a página está
   no topo, e nem o sítio nem os pais até ao body são de outro gesto.
   Recebe: alvo — o elemento do touchstart.
   Devolve: true/false. */
function puxPodeComecar(alvo) {
  if (!alvo || typeof alvo.closest !== 'function') return false;
  if (!puxEstadoLivre() || !puxNoTopo()) return false;
  if (alvo.closest(puxNaoComeca)) return false;
  for (var el = alvo; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (puxRolaDentro(el)) return false;
  }
  return true;
}

/* O indicador, criado da primeira vez: o círculo com a seta (que roda com o
   puxão) e a roda (a atualizar), o texto que se vê sem movimento, e, à
   parte, a frase para o leitor de ecrã (#puxarEstado, role=status).
   Devolve: o elemento #puxar. */
function puxIndicador() {
  var el = document.getElementById('puxar');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'puxar';
  el.className = 'pux pux-parado';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg class="pux-seta" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/></svg>' +
    '<span class="pux-roda"></span><span class="pux-texto">A atualizar</span>';
  document.body.appendChild(el);
  var est = document.createElement('div');
  est.id = 'puxarEstado';
  est.className = 'pux-so-leitor';
  est.setAttribute('role', 'status');
  est.setAttribute('aria-live', 'polite');
  document.body.appendChild(est);
  return el;
}

/* Onde o indicador nasce: debaixo do cabeçalho (é de lá que sai), ao meio
   da página — no computador, ao meio do main, à direita da barra lateral.
   Recebe: el — o #puxar.
   Devolve: nada — escreve --pux-topo e --pux-x no elemento. */
function puxMedir(el) {
  var h = document.querySelector('header.top'), m = document.querySelector('main');
  var rh = h ? h.getBoundingClientRect() : null, rm = m ? m.getBoundingClientRect() : null;
  el.style.setProperty('--pux-topo', Math.round(rh ? rh.bottom : 0) + 'px');
  el.style.setProperty('--pux-x', Math.round(rm ? rm.left + rm.width / 2 : (window.innerWidth || 0) / 2) + 'px');
}

/* Pinta o estado: a classe da fase (o CSS diz as cores, a roda e as
   transições), quanto desce, quanto se vê e quanto a seta rodou.
   Recebe: s — o estado novo; antes — o de antes.
   Devolve: nada. */
function puxPintar(s, antes) {
  var el = puxIndicador();
  if (antes.fase === 'parado' && s.fase !== 'parado') puxMedir(el);
  el.className = 'pux pux-' + s.fase;
  var arrasto = s.fase === 'a-puxar' || s.fase === 'armado';
  el.style.transform = 'translate3d(-50%,' + s.dist.toFixed(1) + 'px,0)';
  el.style.opacity = arrasto ? String(Math.min(1, s.dist / 24)) : s.fase === 'a-atualizar' ? '1' : '0';
  var seta = el.querySelector('.pux-seta');
  if (seta && arrasto) seta.style.transform = 'rotate(' + Math.round(Math.min(1, s.dist / PUX.limiar) * 270) + 'deg)';
}

/* Diz ao leitor de ecrã o que se passa.
   Recebe: texto — a frase, ou '' para calar.
   Devolve: nada. */
function puxDizer(texto) {
  var est = document.getElementById('puxarEstado');
  if (est) est.textContent = texto;
}

/* Atualiza: lê o estado ao servidor (sem sessão não há, e o pullNow não faz
   nada), vê se há versão nova e repinta a página onde se está. A roda fica
   pelo menos PUX.minimo à vista; no fim, o indicador volta.
   Devolve: a Promise da atualização (nunca rejeita). */
function puxAtualizar() {
  var t0 = Date.now();
  puxDizer('A atualizar…');
  var ler = typeof pullNow === 'function' ? pullNow(true) : Promise.resolve();
  var versao = window.CW && typeof CW.verificarVersao === 'function' ? CW.verificarVersao() : null;
  return Promise.all([Promise.resolve(ler), Promise.resolve(versao)]).catch(function () {}).then(function () {
    var caiu = !!(window.CW && CW.user && typeof semLigacao !== 'undefined' && semLigacao);
    if (!caiu && puxEstadoLivre() && typeof render === 'function') {
      try { render(); } catch (e) {}
    }
    puxDizer(caiu ? 'Sem ligação ao servidor.' : '');
    return new Promise(function (ok) { setTimeout(ok, Math.max(0, PUX.minimo - (Date.now() - t0))); });
  }).then(function () { puxAplicar({ tipo: 'acabou' }); });
}

/* Passa um acontecimento pelo puxPasso e faz o que a mudança pede: pinta, e
   ao entrar em a-atualizar atualiza, ao entrar em a-voltar marca o fim da
   volta.
   Recebe: ev — o acontecimento (ver puxPasso).
   Devolve: nada. */
function puxAplicar(ev) {
  var antes = puxS;
  puxS = puxPasso(antes, ev);
  if (puxS === antes) return;
  var mexe = puxS.fase !== 'parado' || antes.fase !== 'parado';
  if (mexe) puxPintar(puxS, antes);
  if (puxS.fase === 'a-atualizar' && antes.fase !== 'a-atualizar') puxAtualizar();
  if (puxS.fase === 'a-voltar' && antes.fase !== 'a-voltar') setTimeout(function () { puxAplicar({ tipo: 'voltou' }); }, PUX.volta);
  if (puxS.fase === 'parado' && antes.fase !== 'parado') puxOuvir();
}

/* O dedo pousou: um só dedo, num sítio livre (puxPodeComecar), pode vir a
   puxar. Dois dedos cancelam.
   Recebe: e — o TouchEvent do touchstart.
   Devolve: nada. */
function puxPousar(e) {
  if (!e.touches || e.touches.length !== 1) { puxAplicar({ tipo: 'cancelar' }); return; }
  var t = e.touches[0];
  puxDedo = { id: t.identifier, x0: t.clientX, y0: t.clientY };
  puxAplicar({ tipo: 'pousar', livre: puxPodeComecar(e.target) });
}

/* O dedo andou: decide o eixo e, sendo deste, leva o indicador e cancela a
   rolagem (e o gesto do browser). Uma janela que abriu a meio (o toque
   longo) acaba o gesto.
   Recebe: e — o TouchEvent do touchmove.
   Devolve: nada. */
function puxMover(e) {
  var arrasto = puxS.fase === 'a-puxar' || puxS.fase === 'armado';
  if (!arrasto && !(puxS.fase === 'parado' && puxS.toque)) return;
  if (!e.touches || e.touches.length !== 1) { puxAplicar({ tipo: 'cancelar' }); return; }
  var t = e.touches[0];
  if (t.identifier !== puxDedo.id) return;
  if (arrasto && !puxEstadoLivre()) { puxAplicar({ tipo: 'cancelar' }); return; }
  // o carrossel dos separadores pegou no dedo (navegacao.js:sepArrastoMove)
  var doCarrossel = typeof _sepArrasto !== 'undefined' && _sepArrasto && _sepArrasto.ativo;
  puxAplicar({ tipo: 'mover', dx: t.clientX - puxDedo.x0, dy: t.clientY - puxDedo.y0, cancelavel: e.cancelable !== false && !doCarrossel });
  if ((puxS.fase === 'a-puxar' || puxS.fase === 'armado') && e.cancelable) e.preventDefault();
}

/* O dedo levantou (ou o browser tirou-o): largar decide se atualiza.
   Recebe: e — o TouchEvent do touchend ou do touchcancel.
   Devolve: nada. */
function puxLargar(e) {
  var t = e.changedTouches || [], meu = false;
  for (var i = 0; i < t.length; i++) if (t[i].identifier === puxDedo.id) meu = true;
  if (!meu && t.length) return;
  puxAplicar({ tipo: e.type === 'touchcancel' ? 'cancelar' : 'largar' });
  puxOuvir();
}

/* Pendura o touchmove que cancela só com a página no topo, e tira-o quando
   ela rola (um ouvinte que não é passivo faz o browser esperar antes de
   rolar); nunca a meio de um gesto.
   Devolve: nada. */
function puxOuvir() {
  var quer = puxNoTopo() || puxS.fase !== 'parado' || !!puxS.toque;
  if (quer === puxOuvindo) return;
  puxOuvindo = quer;
  if (quer) document.addEventListener('touchmove', puxMover, { passive: false });
  else document.removeEventListener('touchmove', puxMover, { passive: false });
}

/* Liga o gesto num aparelho com toque: o gesto do browser sai (a classe
   pux-ligado), e os ouvintes ficam no documento.
   Devolve: nada. */
function puxLigar() {
  var toque = 'ontouchstart' in window || (navigator && navigator.maxTouchPoints > 0);
  if (!toque) return;
  document.documentElement.classList.add('pux-ligado');
  document.addEventListener('touchstart', puxPousar, { passive: true, capture: true });
  document.addEventListener('touchend', puxLargar, { passive: true, capture: true });
  document.addEventListener('touchcancel', puxLargar, { passive: true, capture: true });
  window.addEventListener('scroll', puxOuvir, { passive: true });
  puxOuvir();
}

try { puxLigar(); } catch (e) {}
