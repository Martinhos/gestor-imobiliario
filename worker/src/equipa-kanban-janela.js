/* O kanban da equipa: a janela (dialog#dialogo) onde se confirma, escolhe e
   edita, o gesto da folha de baixo — o dela e o da folha do cartão aberto
   (dialog#kbCartao, equipa-kanban.js:kbCartaoFolha), que tem a mesma
   moldura —, e a janela das colunas do quadro (equipa-kanban.js junta-o ao resto).
   ---------------------------------------------------------------------
   Um pedaço do mesmo guião: as mesmas regras do topo do equipa-kanban.js
   (String.raw sem crases nem cifrão com chaveta; nada de on…= nem style= no
   HTML; nada de alert, prompt, confirm nem do seletor nativo; nomes de topo
   kb…, só function e var). Corre como parte de um único script clássico. */

export const GUIAO_KB_JANELA = String.raw`/* -------------------------------- a janela ------------------------------- */

/* Uma janela do kanban no dialog#dialogo (o mesmo do guião, com as mesmas
   regras), com a moldura da folha da app: o cabeçalho com o título, o corpo
   que rola (só ele, e só quando o que tem não cabe) e o pé fixo com os
   botões. Com aoConfirmar, Cancelar e o botão da ação — que espera enquanto
   o servidor responde e, se ele recusar, deixa a janela aberta com o
   porquê; sem aoConfirmar é uma lista de escolhas, com Fechar (ou Voltar).
   Abaixo dos 520px, o corte da app, é a folha de baixo com a barra, que
   cresce a puxar para cima e se fecha a arrastar para baixo (kbFolhaPousar);
   acima, fica centrada. O dialog leva a classe kb-dlg enquanto é do kanban
   (o CSS daqui; o dialog.janela do back office não muda), e ao fechar
   esvazia-se, larga-a e devolve o foco a quem a abriu. Aberta a meio da
   saída de outra, a saída pára e o conteúdo troca no sítio (é o caminho do ⋯
   para o Editar ou o Mover para). O conteúdo que troca volta ao tamanho
   natural da folha (kbFolhaNatural); só a mesma janela desenhada de novo
   (opcoes.mesma) fica do tamanho que tinha.
   Recebe: titulo — o título (texto); corpo — o HTML (seguro); opcoes
   (opcional) — {aoConfirmar: função que lê os campos e devolve false (fica,
   com os erros marcados) ou uma promessa; botao; perigo; texto (HTML
   seguro); foco: o seletor do que recebe o foco; voltar: [ação, args…] do
   botão do pé, que passa a dizer «Voltar» em vez de «Fechar»; extra:
   {texto, acao, icone} — um segundo botão no pé de uma lista, a ação dela;
   mesma: true quando é a janela aberta desenhada de novo, com o mesmo conteúdo}.
   Devolve: nada — abre a janela. */
function kbJanela(titulo, corpo, opcoes) {
  var o = opcoes || {}, d = el('dialogo');
  if (!d) return;
  if (typeof formAberto !== 'undefined') formAberto = null;
  var antes = kbJanelaAberta, gesto = kbFolha;
  var origem = antes && d.open ? antes.origem : (typeof document !== 'undefined' && document.activeElement) || null;
  var mesma = !!(o.mesma && antes && !antes.saindo && d.open);
  if (kbColmArr) kbColmDesfazer();
  kbFolhaLargar();
  // fechada há instantes, o close (que chega depois, numa tarefa) ainda não limpou: limpa-se aqui
  if (!d.open) kbJanelaLimpar(d);
  else if (!mesma) kbFolhaNatural(d);
  kbJanelaAberta = { aoConfirmar: o.aoConfirmar || null, botao: o.botao || 'Guardar', ocupado: false, saindo: false, vista: '', origem: origem };
  if (antes && antes.saindo && d.open) {
    // a saída da anterior pára onde está: a janela fica, com o conteúdo novo
    clearTimeout(kbJanelaSaida);
    d.classList.remove('kb-sai');
    d.classList.remove('kb-arrastada');
    d.classList.add('kb-trocou');
  }
  d.innerHTML = kbJanelaHtml(titulo, corpo, o);
  d.returnValue = '';
  d.onclose = function () {
    if (d.open) return;
    kbJanelaFechou(d);
  };
  // o Esc fecha pela saída animada; se o browser não deixar esperar, fecha já (e o onclose limpa)
  d.oncancel = function (e) {
    var j = kbJanelaAberta;
    if (!j || j.saindo || !e || e.cancelable === false) return;
    e.preventDefault();
    kbJanelaSai();
  };
  d.classList.add('kb-dlg');
  // a mesma janela desenhada de novo a meio de um arrasto da folha (ou de um regresso que o dedo
  // apanhou): o conteúdo debaixo do dedo trocou, e ela assenta no tamanho de onde partiu
  if (mesma && gesto && (gesto.ativo || gesto.retoma) && gesto.d === d) { gesto.medida = false; kbFolhaVolta(gesto, gesto.alta0); }
  if (!d.open) d.showModal();
  // a página por baixo não rola enquanto a janela está aberta (solta-a o kbJanelaFechou)
  travarPagina(true);
  if (typeof d.addEventListener === 'function') d.addEventListener('touchmove', kbFolhaToque, { passive: false });
  var f = (o.foco && d.querySelector(o.foco)) || d.querySelector('input:not([type=radio]),textarea,input:checked') || d.querySelector('.kb-opcao');
  if (f && f.focus) f.focus();
}
/* O HTML da janela: o cabeçalho (com a barra da folha, no CSS), o corpo que
   rola e o pé fixo com o erro geral e os botões.
   Recebe: titulo; corpo; o — as opcoes do kbJanela.
   Devolve: string HTML (o .kb-janela). */
function kbJanelaHtml(titulo, corpo, o) {
  var botoes;
  if (o.aoConfirmar) {
    botoes = '<button type="button" class="btn"' + comAcao('kbFecharJanela') + '>Cancelar</button>' +
      '<button type="button" id="kbJanelaOk" class="btn ' + (o.perigo ? 'danger' : 'primary') + '"' + comAcao('kbConfirmar') + '>' + esc(o.botao || 'Guardar') + '</button>';
  } else {
    botoes = (o.voltar && o.voltar.length
      ? '<button type="button" class="btn"' + comAcao(o.voltar[0], o.voltar.slice(1)) + '>Voltar</button>'
      : '<button type="button" class="btn"' + comAcao('kbFecharJanela') + '>Fechar</button>') +
      (o.extra ? '<button type="button" class="btn primary"' + comAcao(o.extra.acao) + '>' + (o.extra.icone ? ic(o.extra.icone, 'i-sm') : '') + esc(o.extra.texto) + '</button>' : '');
  }
  return '<div class="janela-corpo kb-janela"><div class="kb-j-cab"><h2 id="janelaTit">' + esc(titulo) + '</h2></div>' +
    '<div class="kb-j-corpo">' + (o.texto ? '<p class="janela-txt">' + o.texto + '</p>' : '') + corpo + '</div>' +
    '<div class="kb-j-pe"><p class="erro-txt" id="kbJanelaErro" role="alert"></p><div class="kb-j-botoes">' + botoes + '</div></div></div>';
}
/* A janela fechou (por qualquer caminho: o botão, o Esc, o arrastar, ou o
   close de fora): esvazia-a, larga as classes e os gestos do kanban, solta
   a página (que volta onde estava) e devolve o foco a quem a abriu, se ele
   ainda existe e o foco ficou perdido. Com a folha do cartão aberta por
   baixo (equipa-kanban.js:kbCartaoFolha), a página fica trancada, e o foco
   que ficou fora dela (o browser devolve-o a quem o tinha antes do modal, que
   pode ser o ⋯ do quadro, por baixo do véu) vai para dentro: a quem abriu a
   janela, se é dela, ou ao título dela.
   Recebe: d — o dialog#dialogo.
   Devolve: nada. */
function kbJanelaFechou(d) {
  var j = kbJanelaAberta;
  kbJanelaAberta = null;
  d.innerHTML = '';
  d.onclose = null;
  d.oncancel = null;
  kbJanelaLimpar(d);
  // com a folha do cartão aberta por baixo, a página fica trancada (é dela), e o foco volta para dentro dela
  var folha = el('kbCartao'), naFolha = !!(kbCartaoAberto && folha && folha.open);
  travarPagina(naFolha);
  var o = j && j.origem, a = typeof document !== 'undefined' ? document.activeElement : null;
  if (naFolha && !(o && o.isConnected && folha.contains(o))) o = el('kbPainelTit');
  // o browser, ao fechar o modal, devolve o foco a quem o tinha antes (o ⋯ do quadro, por baixo da folha): esse não conta
  var perdido = !a || a === document.body || (naFolha && !folha.contains(a));
  if (o && o.isConnected && typeof o.focus === 'function' && perdido) {
    try { o.focus({ preventScroll: true }); } catch (x) { /* fica onde está */ }
  }
}
/* Larga do dialog o que é do kanban: as classes (a do kanban, a da folha
   alta e as do movimento), o transform, a altura e o véu do arrasto, o
   ouvinte do toque, os temporizadores e os arrastos a meio.
   Recebe: d — o dialog#dialogo.
   Devolve: nada. */
function kbJanelaLimpar(d) {
  clearTimeout(kbJanelaSaida);
  clearTimeout(kbFolhaVoltaT);
  if (kbColmArr) kbColmDesfazer();
  kbFolhaLargar();
  ['kb-dlg', 'kb-sai', 'kb-trocou', 'kb-arrastou', 'kb-arrastar', 'kb-arrastada', 'kb-volta', 'kb-pronto', 'kb-alta'].forEach(function (c) { d.classList.remove(c); });
  if (d.style) { d.style.transform = ''; d.style.height = ''; d.style.removeProperty('--kb-veu'); }
  if (typeof d.removeEventListener === 'function') d.removeEventListener('touchmove', kbFolhaToque, { passive: false });
}
/* A duração de um token de movimento do back office (--rapido, --medio), em ms.
   Recebe: nome — o token; padrao — os ms se não der para o ler.
   Devolve: número (ms). */
function kbTokenMs(nome, padrao) {
  try {
    var v = String(getComputedStyle(document.documentElement).getPropertyValue(nome) || '').trim(), n = parseFloat(v);
    if (!isNaN(n)) return /ms$/.test(v) ? n : n * 1000;
  } catch (e) { /* fica o padrão */ }
  return padrao;
}
/* A janela do kanban está aberta e não está a sair?
   Devolve: true/false. */
function kbJanelaViva() {
  var d = el('dialogo');
  return !!(d && d.open && kbJanelaAberta && !kbJanelaAberta.saindo);
}
/* Fecha a janela do kanban pela saída: desce (folha) ou desvanece
   (centrada) em --medio, e só então fecha o dialog — que até lá não recebe
   toques. Largada pelo dedo, a saída parte de onde ele a deixou e continua
   na --curva (kb-arrastada). Sem a janela do kanban, fecha já.
   Recebe: arrastada (opcional) — true quando quem a fecha é o arrastar.
   Devolve: nada. */
function kbJanelaSai(arrastada) {
  var d = el('dialogo'), j = kbJanelaAberta;
  if (!d || !d.open) return;
  if (!j || !d.classList.contains('kb-dlg')) { d.close(); return; }
  if (j.saindo) return;
  if (kbColmArr) kbColmDesfazer();
  kbFolhaLargar();
  j.saindo = true;
  ['kb-trocou', 'kb-volta', 'kb-pronto', 'kb-arrastar'].forEach(function (c) { d.classList.remove(c); });
  if (arrastada) d.classList.add('kb-arrastada');
  d.classList.add('kb-sai');
  clearTimeout(kbJanelaSaida);
  kbJanelaSaida = setTimeout(function () { if (kbJanelaAberta === j && d.open) d.close(); }, kbTokenMs('--medio', 200) + 20);
}
/* Confirma a janela aberta: o aoConfirmar lê e confere os campos (false
   deixa-a aberta com os erros); com uma promessa, o botão espera e fecha no
   fim (a não ser que o aoConfirmar tenha aberto outra janela no lugar
   dela), ou mostra o erro do servidor ao lado do campo de que fala.
   Devolve: nada. */
function kbConfirmar() {
  var j = kbJanelaAberta;
  if (!j || j.ocupado || j.saindo || !j.aoConfirmar) return;
  var e0 = el('kbJanelaErro');
  if (e0) e0.textContent = '';
  var r = j.aoConfirmar();
  if (r === false) return;
  j.ocupado = true;
  kbJanelaOcupada(true);
  Promise.resolve(r).then(function () {
    if (kbJanelaAberta === j) kbJanelaSai();
  }, function (e) {
    if (kbJanelaAberta !== j) return;
    j.ocupado = false;
    kbJanelaOcupada(false);
    var msg = (e && e.message) || 'Não deu.', campo = e && e.campo;
    if (campo && el(campo + 'Erro')) marcarErro(campo, msg);
    else if (el('kbJanelaErro')) el('kbJanelaErro').textContent = msg;
  });
}
// O botão da janela enquanto o servidor responde: parado e a dizer que espera.
// Recebe: sim — true enquanto espera.
// Devolve: nada.
function kbJanelaOcupada(sim) {
  var b = el('kbJanelaOk');
  if (!b || !kbJanelaAberta) return;
  b.disabled = sim;
  b.textContent = sim ? 'À espera do servidor…' : kbJanelaAberta.botao;
}
/* Fecha a janela pela saída (kbJanelaSai): o Fechar e o Cancelar dela, e
   uma ação dentro dela que leve a outro sítio. Quem abre outra janela logo a
   seguir não a vê sair: a nova toma o lugar dela (kbJanela).
   Devolve: nada. */
function kbFecharJanela() {
  kbJanelaSai();
}

/* ------------------------ a folha de baixo (telemóvel) ------------------------ */

// o que nunca agarra a folha: os campos e quem tem um gesto seu (data-gesto, o contrato das folhas)
var KB_FOLHA_NAO_ARRANCA = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-gesto]';
// a resistência para cima (px: a folha nunca sobe mais de metade), o sacudir (px/ms) e o teto do limiar de fechar (px)
var KB_FOLHA_RESISTE = 48, KB_FOLHA_SACODIR = 0.4, KB_FOLHA_LIMIAR = 160;
// o que a folha natural tem de poder crescer até ao teto para ter dois tamanhos (px: com menos, já o enche e só resiste)
var KB_FOLHA_GANHO = 24;
// o arrasto da folha em curso (kbFolhaPousar), até quando se engole o clique que vem a seguir, e o fim do regresso ao sítio
var kbFolha = null, kbFolhaEngole = 0, kbFolhaVoltaT = 0;
// o temporizador da saída da janela (kbJanelaSai)
var kbJanelaSaida = 0;

/* A janela mostra a barra? A condição do CSS (o @media(max-width:520px) da folha).
   Devolve: true/false. */
function kbFolhaComBarra() {
  try { return typeof matchMedia === 'function' && matchMedia('(max-width:520px)').matches; } catch (e) { return false; }
}
/* Por onde o dedo pegou na folha: pelo cabeçalho (com a barra), ou pelo
   corpo com ele (e o que estiver entre o dedo e ele) no topo do scroll. Um
   campo, quem tem data-gesto, o pé, o que rola de lado e o corpo já rolado
   não pegam.
   Recebe: alvo — o elemento onde o dedo pousou; d — o dialog da folha.
   Devolve: 'cab', 'corpo' ou '' (não pega). */
function kbFolhaZona(alvo, d) {
  if (!alvo || !d || typeof alvo.closest !== 'function' || typeof d.querySelector !== 'function') return '';
  if (alvo.closest(KB_FOLHA_NAO_ARRANCA)) return '';
  var cab = d.querySelector('.kb-j-cab'), corpo = d.querySelector('.kb-j-corpo');
  if (cab && (alvo === cab || cab.contains(alvo))) return 'cab';
  if (!corpo || !(alvo === corpo || corpo.contains(alvo))) return '';
  for (var x = alvo; x && x !== d; x = x.parentElement) {
    if (x.scrollTop > 0) return '';
    if (x.scrollWidth > x.clientWidth + 1 && kbRolaDeLado(x)) return '';
    if (x === corpo) break;
  }
  return 'corpo';
}
/* Este elemento rola de lado (overflow-x auto ou scroll)?
   Recebe: x — o elemento.
   Devolve: true/false. */
function kbRolaDeLado(x) {
  try { return /auto|scroll/.test(getComputedStyle(x).overflowX); } catch (e) { return false; }
}
/* Para cima, a folha resiste: anda cada vez menos quanto mais se puxa, e
   nunca sobe mais de metade de KB_FOLHA_RESISTE (a curva da app,
   componentes.js:avisoElastico). Encostada em baixo, não descola do fundo.
   Recebe: dy — px que o dedo andou (negativo, para cima).
   Devolve: px a que a folha fica (com o sinal de dy). */
function kbFolhaElastico(dy) {
  var a = Math.abs(dy), l = KB_FOLHA_RESISTE;
  return (dy < 0 ? -1 : dy > 0 ? 1 : 0) * (1 - 1 / (a * 0.55 / l + 1)) * l * 0.5;
}
/* Onde fica a folha com o dedo num sítio: a posição conta-se do topo da
   folha alta (0 é alta, ganho é a natural). Entre as duas, a folha cresce ou
   encolhe colada ao dedo pela altura, sem sair do fundo; acima da alta,
   resiste (kbFolhaElastico); abaixo da natural, desce, que é o fechar. Sem
   ganho (a natural já enche o teto) é o gesto de sempre: resiste ou desce.
   Recebe: q — px do dedo a contar do topo da alta (negativo acima dela);
   ganho — px que a natural cresce até ao teto (0 sem dois tamanhos).
   Devolve: {cresce: px acima da natural (0 a ganho), desl: px do transform
   (negativo resiste para cima, positivo desce)}. */
function kbFolhaPosicao(q, ganho) {
  var g = ganho > 0 ? ganho : 0;
  if (q < 0) return { cresce: g, desl: kbFolhaElastico(q) };
  if (q <= g) return { cresce: g - q, desl: 0 };
  return { cresce: 0, desl: q - g };
}
/* Largar deixa a folha alta ou natural? Um sacudir recente (o de fechar,
   KB_FOLHA_SACODIR) decide pelo sentido: para cima alta, para baixo
   natural — um só passo por gesto, que fechar uma alta pede outro. Sem ele,
   decide a distância a partir do tamanho de onde se partiu: um terço do
   ganho (no máximo KB_FOLHA_LIMIAR) troca-o. Quem passou da natural para
   baixo e não fechou fica natural; sem ganho, é sempre a natural.
   Recebe: f — o arrasto ({alta0, ganho, cresce, dy: px abaixo da natural, vy, ta});
   agora — a hora do evento (kbHora).
   Devolve: true (alta) ou false (natural). */
function kbFolhaAltaAoLargar(f, agora) {
  if (!(f.ganho > 0) || f.dy > 0) return false;
  var vy = agora - f.ta > 100 ? 0 : f.vy, lim = Math.min(f.ganho / 3, KB_FOLHA_LIMIAR);
  if (vy < -KB_FOLHA_SACODIR) return true;
  if (vy > KB_FOLHA_SACODIR) return false;
  return f.alta0 ? f.ganho - f.cresce < lim : f.cresce >= lim;
}
/* Mede os dois tamanhos da folha uma vez por gesto: a natural (a altura do
   conteúdo, até ao teto) e a alta (o teto, 93dvh), tirando e pondo a classe
   e a altura do arrasto, que ficam como estavam. Lê o estilo no fim, para
   ele ser o de partida da transição que vier a seguir (kbFolhaVolta).
   Recebe: f — o arrasto (f.d, o dialog).
   Devolve: nada — põe em f a nat, o teto e o ganho (0 quando a natural já
   enche o teto, ou quase: menos de KB_FOLHA_GANHO). */
function kbFolhaMede(f) {
  if (f.medida) return;
  var d = f.d, h = d.style.height, alta = d.classList.contains('kb-alta');
  d.style.height = '';
  d.classList.remove('kb-alta');
  f.nat = d.getBoundingClientRect().height || 1;
  d.classList.add('kb-alta');
  f.teto = Math.max(f.nat, d.getBoundingClientRect().height || 0);
  d.classList.toggle('kb-alta', alta);
  d.style.height = h;
  d.getBoundingClientRect();
  f.ganho = f.teto - f.nat >= KB_FOLHA_GANHO ? f.teto - f.nat : 0;
  f.medida = true;
}
/* A folha mudou de tamanho: a lista de um seletor aberta lá dentro volta a
   medir-se, para usar o espaço novo (equipa-kanban-filtros.js:kbSelAjustar).
   Devolve: nada. */
function kbFolhaAssentou() {
  if (typeof kbSelAberto === 'string' && kbSelAberto && typeof kbSelAjustar === 'function') kbSelAjustar(kbSelAberto);
}
/* A folha volta já ao tamanho natural, sem animar, e larga o que um arrasto
   ou um regresso a meio lhe deixaram (a janela trocou de conteúdo).
   Recebe: d — o dialog#dialogo.
   Devolve: nada. */
function kbFolhaNatural(d) {
  clearTimeout(kbFolhaVoltaT);
  ['kb-alta', 'kb-volta', 'kb-arrastar', 'kb-pronto'].forEach(function (c) { d.classList.remove(c); });
  if (d.style) { d.style.transform = ''; d.style.height = ''; }
  kbFolhaVeuPor(d, null);
}
/* Põe (ou tira) a opacidade do véu de uma folha, o --kb-veu: no dialog da
   janela, de onde o ::backdrop a lê; na folha do cartão, que não é modal e
   não tem ::backdrop, também no #kbPainel, cujo ::before é o véu.
   Recebe: d — o dialog da folha; v — a opacidade (texto), ou null para a tirar.
   Devolve: nada. */
function kbFolhaVeuPor(d, v) {
  var alvos = [d], s = d && d.parentElement;
  if (s && s.id === 'kbPainel') alvos.push(s);
  alvos.forEach(function (x) {
    if (!x || !x.style) return;
    if (v == null) x.style.removeProperty('--kb-veu'); else x.style.setProperty('--kb-veu', v);
  });
}
/* A folha do kanban onde um dedo pousou: a janela (dialog#dialogo), enquanto
   é do kanban e não está a sair — e, aberta, é só ela (o resto está inerte
   por baixo dela) —, ou a folha do cartão aberto (dialog#kbCartao,
   equipa-kanban.js:kbCartaoFolha), que não é modal.
   Recebe: alvo — o elemento onde o dedo pousou.
   Devolve: {d: o dialog, j: o dono (kbJanelaAberta ou kbCartaoAberto)}, ou null. */
function kbFolhaDona(alvo) {
  if (!alvo) return null;
  var d = el('dialogo');
  if (d && d.open) {
    var j = kbJanelaAberta;
    return j && !j.saindo && d.classList.contains('kb-dlg') && d.contains(alvo) ? { d: d, j: j } : null;
  }
  var c = el('kbCartao'), k = kbCartaoAberto;
  return c && c.open && k && !k.saindo && c.contains(alvo) ? { d: c, j: k } : null;
}
/* O arrasto ainda é da folha onde começou? Ela está aberta e é a mesma (o
   dono não mudou: nem fechou, nem trocou de conteúdo).
   Recebe: f — o arrasto.
   Devolve: true/false. */
function kbFolhaViva(f) {
  return !!(f && f.j && f.d && f.d.open && (f.j === kbJanelaAberta || f.j === kbCartaoAberto));
}
/* Fecha a folha de um arrasto largado para baixo: a janela pela saída dela
   (kbJanelaSai), o cartão aberto pelo kbFechar (equipa-kanban.js), que
   devolve o endereço e o foco ao quadro.
   Recebe: f — o arrasto.
   Devolve: nada. */
function kbFolhaFecha(f) {
  if (f.j === kbCartaoAberto) kbFechar(!!f.mexe);
  else kbJanelaSai(f.mexe);
}
/* O véu por trás da folha aclara à medida que ela desce: inteiro no sítio,
   nada com a folha uma altura dela abaixo.
   Recebe: desl — px que a folha desceu; h — a altura dela.
   Devolve: a opacidade do véu, de 0 a 1. */
function kbFolhaVeu(desl, h) {
  return Math.max(0, Math.min(1, 1 - (desl > 0 ? desl : 0) / (h || 1)));
}
/* Largar agora fecha a folha? Passado o limiar — metade da altura dela, mas
   nunca mais de KB_FOLHA_LIMIAR, que uma folha alta não pede meio ecrã de
   dedo —, ou com um sacudir para baixo (uma velocidade de há mais de 100ms
   já não conta: o dedo parou antes de sair).
   Recebe: f — o arrasto ({dy, h, vy, ta}); agora — a hora do evento (kbHora).
   Devolve: true/false. */
function kbFolhaFechaAoLargar(f, agora) {
  var vy = agora - f.ta > 100 ? 0 : f.vy;
  return f.dy > Math.min((f.h || 1) / 2, KB_FOLHA_LIMIAR) || (f.dy > 0 && vy > KB_FOLHA_SACODIR);
}
/* A hora de um evento do dedo, no relógio dele (o timeStamp), para a velocidade.
   Recebe: e — o PointerEvent.
   Devolve: ms. */
function kbHora(e) {
  if (e && e.timeStamp) return e.timeStamp;
  return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
}
/* Onde a folha está agora, na vertical, contando com a animação ou a
   transição que a estiver a levar (a entrada, o regresso ao sítio).
   Recebe: d — o dialog.
   Devolve: px (0 no sítio). */
function kbFolhaDeslocada(d) {
  try {
    var m = /matrix\(([^)]*)\)/.exec(getComputedStyle(d).transform || '');
    return m ? (parseFloat(m[1].split(',')[5]) || 0) : 0;
  } catch (e) { return 0; }
}
/* O dedo pousou: se foi numa folha do kanban (kbFolhaDona: a janela, ou a
   folha do cartão aberto), com a barra, por onde ela se agarra
   (kbFolhaZona), fica-se à escuta do arrasto. Pegar na folha a meio
   do regresso apanha-a onde ela está — na altura e na deslocação —, sem
   salto. Só o dedo e a caneta: o rato numa janela estreita não arrasta folhas.
   Recebe: e — o PointerEvent do pointerdown (ouvido no documento).
   Devolve: nada — liga os ouvintes do documento. */
function kbFolhaPousar(e) {
  if (kbFolha || !e || e.button > 0 || e.isPrimary === false || (e.pointerType !== 'touch' && e.pointerType !== 'pen')) return;
  var dona = kbFolhaComBarra() ? kbFolhaDona(e.target) : null;
  if (!dona) return;
  var d = dona.d, j = dona.j;
  var zona = kbFolhaZona(e.target, d);
  if (!zona) return;
  // o tamanho de onde parte (alta0) e os dois tamanhos, que o kbFolhaMede lê ao arrancar (ganho -1: por medir)
  var f = { id: e.pointerId, d: d, j: j, zona: zona, x0: e.clientX, y0: e.clientY, base: 0, dy: 0, desl: 0, vy: 0,
    ya: e.clientY, ta: kbHora(e), ativo: false, mexe: !kbReduzido(), h: 1,
    alta0: d.classList.contains('kb-alta'), hBase: 0, retoma: false, medida: false, nat: 0, teto: 0, ganho: -1, cresce: 0, q0: 0 };
  if (d.classList.contains('kb-volta')) {
    // a meio do regresso: fica onde a transição a tinha (a altura, se era ela que mudava, e o transform)
    clearTimeout(kbFolhaVoltaT);
    f.retoma = true;
    f.base = kbFolhaDeslocada(d);
    f.h = d.getBoundingClientRect().height || 1;
    if (d.style.height) { f.hBase = f.h; d.style.height = f.h + 'px'; }
    d.classList.remove('kb-volta');
    f.desl = f.dy = f.base;
    if (f.base) { d.style.transform = 'translateY(' + f.base + 'px)'; kbFolhaVeuPor(d, String(kbFolhaVeu(f.desl, f.h))); }
  }
  kbFolha = f;
  document.addEventListener('pointermove', kbFolhaMove);
  document.addEventListener('pointerup', kbFolhaFim);
  document.addEventListener('pointercancel', kbFolhaFim);
}
/* O dedo andou: passados os 10px de decidir, na vertical, a folha segue-o (a
   folga não conta: arranca colada ao dedo); para o lado, ou a subir pelo
   corpo, o gesto não é dela (é o scroll). Com dois tamanhos (kbFolhaMede),
   entre a natural e a alta a folha cresce ou encolhe pela altura, e só
   abaixo da natural desce (kbFolhaPosicao). Sem movimento pedido, não segue:
   só diz, desvanecendo (kb-pronto), quando largar já fecha.
   Recebe: e — o PointerEvent do pointermove.
   Devolve: nada — mexe na altura e no transform do dialog e no --kb-veu do véu. */
function kbFolhaMove(e) {
  var f = kbFolha;
  if (!f || e.pointerId !== f.id) return;
  if (!kbFolhaViva(f)) return kbFolhaDesiste(f);
  var dy = e.clientY - f.y0, dx = e.clientX - f.x0;
  if (!f.ativo) {
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) return kbFolhaDesiste(f);
    if (Math.abs(dy) < 10) return;
    if (f.zona === 'corpo' && dy < 0) return kbFolhaDesiste(f);
    f.ativo = true;
    f.y0 += dy < 0 ? -10 : 10;
    dy = e.clientY - f.y0;
    // apanhada a meio da entrada: parte de onde a animação a tinha
    if (!f.base && f.mexe) f.base = kbFolhaDeslocada(f.d);
    kbFolhaMede(f);
    f.h = f.nat;
    // de onde parte, contado do topo da alta: a altura de agora (a meio de um regresso, a que ele tinha) e a deslocação
    var h0 = f.hBase || (f.alta0 ? f.teto : f.nat);
    f.q0 = Math.max(0, Math.min(f.ganho, f.teto - h0)) + f.base;
    f.d.classList.add('kb-arrastou');
    f.d.classList.add('kb-arrastar');
    try { f.d.setPointerCapture(f.id); } catch (x) { /* segue pelo documento */ }
  }
  var agora = kbHora(e), dt = agora - f.ta;
  // a velocidade dos últimos instantes, alisada: é ela que diz se o gesto foi um sacudir
  if (dt > 0) f.vy = 0.6 * ((e.clientY - f.ya) / dt) + 0.4 * f.vy;
  f.ya = e.clientY; f.ta = agora;
  var q = f.q0 + dy, p = kbFolhaPosicao(q, f.ganho);
  f.dy = q - f.ganho;
  f.cresce = p.cresce;
  f.desl = p.desl;
  if (f.mexe) {
    if (f.ganho) f.d.style.height = (f.nat + p.cresce) + 'px';
    f.d.style.transform = 'translateY(' + f.desl + 'px)';
    kbFolhaVeuPor(f.d, String(kbFolhaVeu(f.desl, f.h)));
  }
  f.d.classList.toggle('kb-pronto', kbFolhaFechaAoLargar(f, agora));
}
/* O browser não pode rolar o que a folha está a levar: um toque que agarrou
   pelo cabeçalho, ou pelo corpo a descer, trava o scroll — sem isto ele
   tomava o gesto e mandava um pointercancel a meio. A subir pelo corpo é o
   scroll, e não se trava, nem o de dois dedos.
   Recebe: e — o TouchEvent do touchmove (ouvido no dialog, com passive:false).
   Devolve: nada. */
function kbFolhaToque(e) {
  var f = kbFolha;
  if (!f || !e || e.cancelable === false) return;
  var t = e.touches && e.touches.length === 1 ? e.touches[0] : null;
  if (!t) return;
  if (!f.ativo && f.zona !== 'cab') {
    var dy = t.clientY - f.y0, dx = t.clientX - f.x0;
    if (dy < 0 || dy < Math.abs(dx)) return;
  }
  e.preventDefault();
}
/* Tira os ouvintes do documento e esquece o arrasto da folha (onde ela está fica).
   Devolve: nada. */
function kbFolhaLargar() {
  if (!kbFolha) return;
  kbFolha = null;
  document.removeEventListener('pointermove', kbFolhaMove);
  document.removeEventListener('pointerup', kbFolhaFim);
  document.removeEventListener('pointercancel', kbFolhaFim);
}
/* O gesto deixou de ser da folha (foi para o lado, subiu pelo corpo, ou a
   janela mudou): larga-o e, se ela tinha saído do sítio, devolve-a ao
   tamanho de onde partiu.
   Recebe: f — o arrasto.
   Devolve: nada. */
function kbFolhaDesiste(f) {
  kbFolhaLargar();
  if (kbFolhaViva(f) && (f.ativo || f.retoma)) kbFolhaVolta(f, f.alta0);
}
/* O dedo saiu: fecha a folha (kbFolhaFecha) se o gesto chegou para isso
   (kbFolhaFechaAoLargar), ou assenta-a alta ou natural
   (kbFolhaAltaAoLargar). Um pointercancel nunca fecha nem muda o tamanho:
   volta ao de onde partiu. Depois de um arrasto, o clique que o browser
   dispara engole-se (não carrega no que estiver por baixo do dedo).
   Recebe: e — o PointerEvent do pointerup ou do pointercancel.
   Devolve: nada. */
function kbFolhaFim(e) {
  var f = kbFolha;
  if (!f || (e && e.pointerId !== f.id)) return;
  kbFolhaLargar();
  if (!kbFolhaViva(f)) return;
  if (!f.ativo) { if (f.retoma) kbFolhaVolta(f, f.alta0); return; }
  kbFolhaEngole = Date.now() + 350;
  var largou = !!e && e.type !== 'pointercancel', agora = kbHora(e);
  if (largou && kbFolhaFechaAoLargar(f, agora)) {
    f.d.classList.remove('kb-pronto');
    kbFolhaFecha(f);
    return;
  }
  kbFolhaVolta(f, largou ? kbFolhaAltaAoLargar(f, agora) : f.alta0);
}
/* A folha assenta: volta ao fundo de onde o dedo a deixou e cresce ou
   encolhe até ao tamanho pedido, numa transição da altura e do transform
   (--medio, --curva-entra, como a entrada), com o véu a escurecer. Alta, a
   classe kb-alta (93dvh) fica com ela; natural, a altura volta a ser a do
   conteúdo. No fim, a lista aberta de um seletor mede-se de novo
   (kbFolhaAssentou). Sem movimento, ou sem nada a andar, salta já para lá.
   Recebe: f — o arrasto; alta — true para ficar alta, false para a natural.
   Devolve: nada. */
function kbFolhaVolta(f, alta) {
  var d = f.d, comAltura = !!d.style.height, mudou = comAltura || !!alta !== !!f.alta0;
  d.classList.remove('kb-arrastar');
  d.classList.remove('kb-pronto');
  clearTimeout(kbFolhaVoltaT);
  // a altura do arrasto só fica (para a transição) com movimento; mede-se antes da kb-volta, que a anima
  var mexe = f.mexe && (!!f.desl || comAltura);
  if (mexe && comAltura) kbFolhaMede(f);
  // alta só com ganho (por medir, -1, fica a pedida)
  var fica = !!alta && f.ganho !== 0;
  if (mexe) d.classList.add('kb-volta');
  d.classList.toggle('kb-alta', fica);
  d.style.height = mexe && comAltura ? (fica ? f.teto : f.nat) + 'px' : '';
  d.style.transform = '';
  kbFolhaVeuPor(d, null);
  if (!mexe) { if (mudou) kbFolhaAssentou(); return; }
  kbFolhaVoltaT = setTimeout(function () {
    d.classList.remove('kb-volta');
    d.style.height = '';
    if (mudou) kbFolhaAssentou();
  }, kbTokenMs('--medio', 200) + 40);
}

/* -------------------------------- colunas -------------------------------- */

/* «Colunas» (só o master): uma linha por coluna — a pega de arrastar, o
   nome com os selos e a contagem, e o ⋯ com as ações dela (kbColunaMenu) —
   e, no pé, Fechar e «Adicionar coluna». A ordem muda-se a arrastar pela
   pega (kbColmPousar) e, no ⋯, com Subir e Descer, o caminho do teclado e
   do leitor de ecrã. Desenhada de novo (depois de uma ação), guarda a
   rolagem do corpo e o tamanho da folha, e devolve o foco ao ⋯ da coluna de
   que se falava.
   Recebe: foco (opcional) — o id da coluna cujo ⋯ recebe o foco.
   Devolve: nada — abre a janela. */
function kbColunas(foco) {
  if (!kbEstado || !kbEu().master) return;
  var j0 = kbJanelaAberta, d = el('dialogo'), rol = 0;
  var mesma = !!(j0 && j0.vista === 'colunas' && !j0.saindo && d && d.open);
  if (mesma) { var c0 = d.querySelector('.kb-j-corpo'); rol = c0 ? c0.scrollTop : 0; }
  var linhas = kbEstado.colunas.map(function (c) {
    return '<li class="kb-colm" data-coluna="' + esc(c.id) + '">' +
      '<span class="kb-colm-pega" data-gesto aria-hidden="true">' + ic('kbPega') + '</span>' +
      '<span class="kb-colm-txt"><span class="kb-colm-nome">' + esc(c.nome) + '</span>' + kbColunaSelos(c) +
      '<span class="kb-colm-n">' + kbConta(kbDaColuna(c.id).length, 'cartão', 'cartões') + '</span></span>' +
      '<button type="button" class="btn ghost so-icone kb-colm-mais" aria-haspopup="dialog" aria-label="Ações da coluna ' + esc(c.nome) + '"' +
      comAcao('kbColunaMenu', [c.id]) + '>' + ic('kbMais') + '</button></li>';
  }).join('');
  kbJanela('Colunas', '<p class="sub">Arrasta pela pega para mudar a ordem. As fixas são as que a sincronização usa: renomeiam-se, mas não se removem. O que chega a uma coluna de fim conta como feito.</p>' +
    '<div class="kb-colms-caixa"><ul class="kb-colms" aria-label="As colunas, pela ordem do quadro">' + linhas + '</ul></div>',
    { extra: { texto: 'Adicionar coluna', acao: 'kbColunaNova', icone: 'mais' }, mesma: mesma });
  kbJanelaAberta.vista = 'colunas';
  var corpo = d && d.querySelector('.kb-j-corpo');
  if (rol && corpo) corpo.scrollTop = rol;
  if (foco) kbColmFocar(foco);
}
/* Os selos de uma coluna: De fim e Fixa.
   Recebe: c — a coluna.
   Devolve: string HTML. */
function kbColunaSelos(c) {
  return (c.fim ? badge('ok', 'De fim') : '') + (c.fixa ? badge('', 'Fixa') : '');
}
/* Dá o foco ao ⋯ de uma coluna na lista das Colunas.
   Recebe: id — o id da coluna.
   Devolve: nada. */
function kbColmFocar(id) {
  var d = el('dialogo');
  if (!d) return;
  [].slice.call(d.querySelectorAll('.kb-colm')).forEach(function (l) {
    var b = l.getAttribute('data-coluna') === String(id) && l.querySelector('.kb-colm-mais');
    if (b && b.focus) b.focus();
  });
}
/* O ⋯ de uma coluna: as ações dela numa lista. Vindo da lista das colunas,
   fica no lugar dela (o pé diz Voltar): Subir e Descer, Renomear, Marcar de
   fim (ou Tirar de fim) e Remover; feita a ação, a lista volta. As fixas só
   têm a ordem e Renomear: não se removem, e a marca de fim delas o servidor
   recusa (são as da sincronização: muda-se o nome, não o fim). Vindo do quadro (o ⋯ no cabeçalho da coluna,
   equipa-kanban-filtros.js:kbColunaCabAcoes), é uma janela de opções sozinha
   (o pé diz Fechar), com «Mover para a esquerda» e «Mover para a direita» no
   lugar de Subir e Descer — no quadro as colunas estão lado a lado —; feita a
   ação, a janela fecha e o quadro mostra o resultado (kbColunaFeitaNoQuadro).
   Recebe: id — o id da coluna; modo (opcional) — 'quadro' quando vem do quadro.
   Devolve: nada — troca o conteúdo da janela (ou abre-a, do quadro). */
function kbColunaMenu(id, modo) {
  var c = kbColuna(id);
  if (!c || !kbEstado || !kbEu().master) return;
  var doQuadro = modo === 'quadro';
  var ids = kbEstado.colunas.map(function (x) { return x.id; }), i = ids.indexOf(id), n = ids.length;
  // do quadro, cada ação leva o modo no fim dos argumentos
  var op = function (acao, args, icone, rotulo, classe) {
    return '<button type="button" class="btn lista kb-opcao' + (classe ? ' ' + classe : '') + '"' + comAcao(acao, doQuadro ? args.concat(['quadro']) : args) + '>' + icone + rotulo + '</button>';
  };
  var antes = doQuadro ? [ic('voltar', 'i-sm'), 'Mover para a esquerda'] : [ic('voltar', 'i-sm kb-i-cima'), 'Subir um lugar'];
  var depois = doQuadro ? [ic('voltar', 'i-sm kb-i-dir'), 'Mover para a direita'] : [ic('voltar', 'i-sm kb-i-baixo'), 'Descer um lugar'];
  var opcoes = (i > 0 ? op('kbColunaOrdem', [id, -1], antes[0], antes[1]) : '') +
    (i < n - 1 ? op('kbColunaOrdem', [id, 1], depois[0], depois[1]) : '') +
    op('kbColunaRenomear', [id], ic('kbEditar', 'i-sm'), 'Renomear') +
    (c.fixa ? '' : op('kbColunaFim', [id], ic('kbVisto', 'i-sm'), c.fim ? 'Tirar de fim' : 'Marcar de fim')) +
    (c.fixa ? '' : op('kbColunaRemover', [id], ic('kbRemover', 'i-sm'), 'Remover', 'texto-perigo'));
  var o = { texto: kbColunaSelos(c) + ' ' + esc(kbConta(kbDaColuna(id).length, 'cartão', 'cartões')), foco: '.kb-opcao' };
  if (!doQuadro) o.voltar = ['kbColunas', id];
  kbJanela(c.nome, '<div class="kb-opcoes">' + opcoes + '</div>', o);
  kbJanelaAberta.vista = doQuadro ? 'quadro-menu' : 'colunas-menu';
}
/* O ⋯ de uma coluna no cabeçalho dela, no quadro.
   Recebe: id — o id da coluna.
   Devolve: o botão, ou null (sem quadro, ou a coluna já não existe). */
function kbColunaMenuBotao(id) {
  var q = el('kbQuadro');
  if (!q) return null;
  var bs = [].slice.call(q.querySelectorAll('.kb-col-menu'));
  for (var i = 0; i < bs.length; i++) if (bs[i].getAttribute('data-arg') === String(id)) return bs[i];
  return null;
}
/* Leva a coluna à vista no quadro (no telemóvel, uma coluna de cada vez: a
   que andou para o lado sai do ecrã), sem rolar a página mais do que é preciso.
   Recebe: id — o id da coluna.
   Devolve: nada. */
function kbColunaAVista(id) {
  var b = kbColunaMenuBotao(id), s = b && b.closest ? b.closest('.kb-col') : null;
  if (s && typeof s.scrollIntoView === 'function') {
    try { s.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: kbReduzido() ? 'auto' : 'smooth' }); } catch (e) { /* fica onde está */ }
  }
}
/* As opções de uma janela de ⋯ enquanto o servidor responde: paradas, e a lista diz que espera.
   Recebe: sim — true enquanto espera.
   Devolve: nada. */
function kbOpcoesOcupadas(sim) {
  var d = el('dialogo');
  if (!d || !d.querySelectorAll) return;
  [].slice.call(d.querySelectorAll('.kb-opcao')).forEach(function (b) { b.disabled = !!sim; });
  var l = d.querySelector('.kb-opcoes');
  if (l) { if (sim) l.setAttribute('aria-busy', 'true'); else l.removeAttribute('aria-busy'); }
}
/* Uma ação do ⋯ de uma coluna no quadro: as opções esperam pelo servidor;
   feita, kbColunaFeitaNoQuadro; recusada, a janela fica aberta com o porquê
   (kbErroNasColunas) e as opções voltam a responder.
   Recebe: j — a janela do ⋯; pedido — função que faz o pedido e devolve a
   promessa; msg — a frase do aviso; foco (opcional) — o id da coluna que
   recebe o foco e fica à vista.
   Devolve: Promise. */
function kbColunaNoQuadro(j, pedido, msg, foco) {
  if (!j || j.ocupado) return Promise.resolve();
  j.ocupado = true;
  kbOpcoesOcupadas(true);
  return pedido().then(function () { return kbColunaFeitaNoQuadro(j, msg, foco); }, function (e) {
    if (kbJanelaAberta === j) { j.ocupado = false; kbOpcoesOcupadas(false); }
    kbErroNasColunas(e);
  });
}
/* Feita uma ação vinda do quadro: relê-o (o nome novo, a coluna no sítio
   novo, a marca de fim), leva a coluna à vista, fecha a janela que a fez —
   sem abrir a lista das colunas — e diz o que se fez. O foco, ao fechar,
   vai para o ⋯ da coluna (o de antes foi desenhado de novo).
   Recebe: j — a janela que fez a mudança; msg — a frase do aviso; foco (opcional) — o id da coluna.
   Devolve: Promise. */
function kbColunaFeitaNoQuadro(j, msg, foco) {
  return kbRecarregar().then(function () {
    var b = foco ? kbColunaMenuBotao(foco) : null;
    if (j && b) j.origem = b;
    if (foco) kbColunaAVista(foco);
    if (j && kbJanelaAberta === j && !j.saindo) kbJanelaSai();
    avisar(msg);
  });
}
/* Depois de mudar as colunas: relê o quadro, volta à lista das colunas (se
   a janela ainda é a delas, ou a janela j que fez a mudança — o renomear e
   o adicionar, que trocam para a lista em vez de fecharem) e diz o que se
   fez. Quem fechou a janela entretanto não a vê abrir-se sozinha; a meio de
   um arrasto da lista, ela não se desenha por baixo do dedo.
   Recebe: msg — a frase do aviso; j (opcional) — a janela que fez a mudança; foco (opcional) — o id da coluna.
   Devolve: Promise. */
function kbDepoisDasColunas(msg, j, foco) {
  return kbRecarregar().then(function () {
    var v = kbJanelaViva() ? kbJanelaAberta : null;
    if (v && !kbColmArr && ((j && v === j) || v.vista === 'colunas' || v.vista === 'colunas-menu')) kbColunas(foco);
    avisar(msg);
  });
}
/* Um erro do servidor dito na janela das colunas (fica aberta).
   Recebe: e — o Error.
   Devolve: nada. */
function kbErroNasColunas(e) {
  var s = kbJanelaViva() && el('kbJanelaErro');
  if (s) s.textContent = (e && e.message) || 'Não deu.';
  else avisar((e && e.message) || 'Não deu.', 'erro');
}
/* Grava uma ordem nova das colunas, à frente do servidor: o quadro fica já
   com ela (e a lista, se se veio do ⋯; a do arrasto já está pela ordem
   nova, e não se desenha outra vez por baixo da linha a assentar) e, se o
   servidor recusar, tudo volta ao que era e a janela diz porquê.
   Recebe: ids — os ids pela ordem nova; foco (opcional) — o id da coluna que mudou.
   Devolve: Promise. */
function kbColunasGravar(ids, foco) {
  var antes = kbEstado.colunas.slice(), por = {};
  antes.forEach(function (c) { por[c.id] = c; });
  var nova = ids.map(function (id) { return por[id]; }).filter(Boolean);
  if (nova.length !== antes.length) return Promise.resolve();
  kbEstado.colunas = nova;
  if (kbJanelaViva() && kbJanelaAberta.vista === 'colunas-menu') kbColunas(foco);
  return enviar('/api/equipa/kanban/colunas/ordem', { ids: ids }).then(function () {
    return kbRecarregar().then(function () { avisar('Ordem das colunas guardada.'); });
  }, function (e) {
    if (kbEstado && kbEstado.colunas === nova) kbEstado.colunas = antes;
    if (kbJanelaViva() && kbJanelaAberta.vista === 'colunas' && !kbColmArr) kbColunas(foco);
    kbErroNasColunas(e);
  });
}
/* Sobe ou desce uma coluna um lugar (o ⋯ dela). Do quadro, é para a
   esquerda ou para a direita, e espera pelo servidor (kbColunaNoQuadro).
   Recebe: id; dir — -1 sobe (esquerda), 1 desce (direita); modo (opcional) — 'quadro' quando vem do quadro.
   Devolve: nada. */
function kbColunaOrdem(id, dir, modo) {
  var ids = kbEstado.colunas.map(function (c) { return c.id; }), i = ids.indexOf(id), j = i + Number(dir);
  if (i < 0 || j < 0 || j >= ids.length) return;
  var nova = kbColmOrdem(ids, i, j);
  if (modo === 'quadro') {
    var c = kbColuna(id);
    kbColunaNoQuadro(kbJanelaAberta, function () { return enviar('/api/equipa/kanban/colunas/ordem', { ids: nova }); },
      '«' + c.nome + '» passou um lugar para a ' + (Number(dir) < 0 ? 'esquerda' : 'direita') + '.', id);
    return;
  }
  kbColunasGravar(nova, id);
}
/* Marca ou tira uma coluna de fim. Do quadro, a janela fecha no fim (kbColunaNoQuadro).
   Recebe: id; modo (opcional) — 'quadro' quando vem do quadro.
   Devolve: nada. */
function kbColunaFim(id, modo) {
  var c = kbColuna(id);
  if (!c) return;
  var msg = c.fim ? '«' + c.nome + '» deixou de ser de fim.' : '«' + c.nome + '» passou a ser de fim.';
  var pedido = function () {
    return pedir('/api/equipa/kanban/colunas/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fim: !c.fim }) });
  };
  if (modo === 'quadro') { kbColunaNoQuadro(kbJanelaAberta, pedido, msg, id); return; }
  pedido().then(function () { return kbDepoisDasColunas(msg, null, id); }).catch(kbErroNasColunas);
}
/* Remove uma coluna (o servidor recusa as fixas e as que têm cartões, e diz
   porquê). Do quadro, a janela fecha no fim e o foco vai para o ⋯ da coluna
   que ficou no lugar dela (a seguinte, ou a de antes na última).
   Recebe: id; modo (opcional) — 'quadro' quando vem do quadro.
   Devolve: nada. */
function kbColunaRemover(id, modo) {
  var c = kbColuna(id), msg = 'Coluna «' + (c ? c.nome : id) + '» removida.';
  var pedido = function () { return pedir('/api/equipa/kanban/colunas/' + encodeURIComponent(id), { method: 'DELETE' }); };
  if (modo === 'quadro') {
    var ids = kbEstado.colunas.map(function (x) { return x.id; }), i = ids.indexOf(id);
    kbColunaNoQuadro(kbJanelaAberta, pedido, msg, ids[i + 1] || ids[i - 1] || null);
    return;
  }
  pedido().then(function () { return kbDepoisDasColunas(msg); }).catch(kbErroNasColunas);
}
/* Renomeia uma coluna; feito, a janela volta à lista das colunas — ou,
   vinda do quadro, fecha e o quadro mostra o nome novo (kbColunaFeitaNoQuadro).
   Recebe: id; modo (opcional) — 'quadro' quando vem do quadro.
   Devolve: nada — abre a janela. */
function kbColunaRenomear(id, modo) {
  var c = kbColuna(id);
  if (!c) return;
  var doQuadro = modo === 'quadro';
  kbJanela('Renomear «' + c.nome + '»', kbCampoHtml('kbF-coluna-nome', 'Nome', true, 'text', c.nome, 'Ex: Em revisão', 60), {
    foco: '#kbF-coluna-nome',
    aoConfirmar: function () {
      var nome = valorDe('kbF-coluna-nome'), j = kbJanelaAberta;
      marcarErro('kbF-coluna-nome', nome ? '' : 'Escreve um nome.');
      if (!nome) return false;
      return pedir('/api/equipa/kanban/colunas/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: nome }) })
        .then(function () {
          return doQuadro ? kbColunaFeitaNoQuadro(j, '«' + c.nome + '» passou a chamar-se «' + nome + '».', id) : kbDepoisDasColunas('Coluna renomeada.', j, id);
        });
    },
  });
  if (doQuadro) kbJanelaAberta.vista = 'quadro-renomear';
}
/* Adiciona uma coluna (vai para o fim do quadro); feito, a janela volta à lista das colunas.
   Devolve: nada — abre a janela. */
function kbColunaNova() {
  kbJanela('Adicionar coluna', kbCampoHtml('kbF-coluna-nome', 'Nome', true, 'text', '', 'Ex: Em revisão', 60) +
    '<label class="kb-marcar"><input type="checkbox" id="kbF-coluna-fim"> Conta como feito (coluna de fim)</label>', {
    botao: 'Adicionar', foco: '#kbF-coluna-nome',
    aoConfirmar: function () {
      var nome = valorDe('kbF-coluna-nome'), fim = !!(el('kbF-coluna-fim') && el('kbF-coluna-fim').checked), j = kbJanelaAberta;
      marcarErro('kbF-coluna-nome', nome ? '' : 'Escreve um nome.');
      if (!nome) return false;
      return enviar('/api/equipa/kanban/colunas', { nome: nome, fim: fim })
        .then(function () { return kbDepoisDasColunas('Coluna «' + nome + '» adicionada.', j); });
    },
  });
}

/* ------------------------ reordenar as colunas a arrastar ------------------------ */

// o arrasto de uma linha das Colunas (kbColmPousar); null sem nenhum
var kbColmArr = null;

/* A nova ordem: o id da posição de vai para a posição para.
   Recebe: ids — a lista; de, para — índices.
   Devolve: uma lista nova (a antiga fica como estava). */
function kbColmOrdem(ids, de, para) {
  var r = ids.slice(), x = r.splice(de, 1)[0];
  r.splice(Math.max(0, Math.min(para, r.length)), 0, x);
  return r;
}
/* Onde cai a linha agarrada: uma de cima passa para baixo dela quando a
   borda de cima da agarrada sobe além do meio dessa; uma de baixo passa
   para cima quando a borda de baixo desce além do meio dela. Pelas bordas,
   e não pelo meio da agarrada, a primeira e a última trocam-se mesmo com a
   linha presa dentro da lista.
   Recebe: meios — o meio (y) de cada linha antes do arrasto; i0 — o índice
   da agarrada; cima, baixo — as bordas dela agora (no mesmo referencial).
   Devolve: o índice onde cai (0 a n-1). */
function kbColmAlvo(meios, i0, cima, baixo) {
  var n = 0;
  for (var i = 0; i < meios.length; i++) {
    if (i < i0 && cima >= meios[i]) n++;
    else if (i > i0 && baixo > meios[i]) n++;
  }
  return n;
}
/* Quanto se afasta a linha i para abrir o lugar da agarrada: as do caminho
   entre de onde ela saiu e onde vai cair andam a altura dela para o lado
   de onde ela veio.
   Recebe: i; i0 — a agarrada; para — onde vai cair; h — a altura dela.
   Devolve: px (0 fica). */
function kbColmDesvio(i, i0, para, h) {
  if (i === i0) return 0;
  if (para > i0 && i > i0 && i <= para) return -h;
  if (para < i0 && i >= para && i < i0) return h;
  return 0;
}
/* O dedo (ou o rato) pousou na pega de uma linha das Colunas: fica-se à
   escuta; passados 5px, a linha levanta-se e segue-o.
   Recebe: e — o PointerEvent do pointerdown; pega — a .kb-colm-pega.
   Devolve: nada — liga os ouvintes do documento. */
function kbColmPousar(e, pega) {
  if (kbColmArr || (e.button != null && e.button > 0) || e.isPrimary === false) return;
  var linha = pega.closest('.kb-colm'), caixa = pega.closest('.kb-colms-caixa');
  if (!linha || !caixa || !kbJanelaViva() || kbJanelaAberta.vista !== 'colunas') return;
  e.preventDefault();
  kbColmArr = { id: e.pointerId, pega: pega, linha: linha, caixa: caixa, lista: linha.parentElement, rol: caixa.closest('.kb-j-corpo'),
    y0: e.clientY, y: e.clientY, ativo: false, cancelado: false, i0: -1, para: -1, linhas: [], tops: [], alts: [], meios: [], h: 0, yRel0: 0,
    vel: 0, raf: 0, sitio: null, mexe: !kbReduzido() };
  try { pega.setPointerCapture(e.pointerId); } catch (x) { /* segue pelo documento */ }
  document.addEventListener('pointermove', kbColmMove);
  document.addEventListener('pointerup', kbColmFim);
  document.addEventListener('pointercancel', kbColmCancelar);
  window.addEventListener('keydown', kbColmTecla, true);
}
/* O dedo andou: passado o limiar, levanta a linha; depois leva-a e procura onde vai cair.
   Recebe: e — o PointerEvent do pointermove.
   Devolve: nada. */
function kbColmMove(e) {
  var a = kbColmArr;
  if (!a || e.pointerId !== a.id) return;
  if (!a.linha.isConnected) return kbColmCancelar();
  a.y = e.clientY;
  if (!a.ativo) { if (Math.abs(a.y - a.y0) < 5) return; kbColmComecar(a); }
  kbColmRolagem(a);
  kbColmPintar(a);
}
/* Levanta a linha: mede as linhas (em relação à caixa da lista, que rola
   com elas), acende a agarrada e põe o sítio onde ela vai cair.
   Recebe: a — o arrasto.
   Devolve: nada. */
function kbColmComecar(a) {
  a.ativo = true;
  a.linhas = [].slice.call(a.lista.querySelectorAll('.kb-colm'));
  a.i0 = a.para = a.linhas.indexOf(a.linha);
  var r0 = a.caixa.getBoundingClientRect();
  a.linhas.forEach(function (l) {
    var r = l.getBoundingClientRect();
    a.tops.push(r.top - r0.top); a.alts.push(r.height); a.meios.push(r.top - r0.top + r.height / 2);
  });
  a.h = a.alts[a.i0];
  a.yRel0 = a.y0 - r0.top;
  a.sitio = document.createElement('div');
  a.sitio.className = 'kb-colm-sitio';
  a.sitio.setAttribute('aria-hidden', 'true');
  a.sitio.style.height = a.h + 'px';
  a.sitio.style.transform = 'translateY(' + a.tops[a.i0] + 'px)';
  a.caixa.appendChild(a.sitio);
  a.lista.classList.add('kb-colms-a-arrastar');
  a.linha.classList.add('kb-colm-agarrada');
}
/* Leva a linha agarrada com o dedo (sem sair da lista), afasta as do
   caminho e põe o sítio onde ela vai cair. Só mexe nas outras quando o
   sítio muda.
   Recebe: a — o arrasto.
   Devolve: nada. */
function kbColmPintar(a) {
  if (!a || !a.ativo) return;
  var n = a.linhas.length, r0 = a.caixa.getBoundingClientRect();
  var min = a.tops[0] - a.tops[a.i0], max = a.tops[n - 1] + a.alts[n - 1] - a.tops[a.i0] - a.h;
  var desl = Math.max(min, Math.min(max, a.y - r0.top - a.yRel0));
  a.linha.style.transform = 'translateY(' + desl + 'px)';
  var para = kbColmAlvo(a.meios, a.i0, a.tops[a.i0] + desl, a.tops[a.i0] + desl + a.h);
  if (para === a.para) return;
  a.para = para;
  a.linhas.forEach(function (l, i) {
    if (i === a.i0) return;
    var v = kbColmDesvio(i, a.i0, para, a.h);
    l.style.transform = v ? 'translateY(' + v + 'px)' : '';
  });
  var topo = para <= a.i0 ? a.tops[para] : a.tops[para] + a.alts[para] - a.h;
  a.sitio.style.transform = 'translateY(' + topo + 'px)';
}
/* Perto da borda de cima ou de baixo do corpo da janela, ele rola sozinho,
   mais depressa quanto mais perto.
   Recebe: a — o arrasto.
   Devolve: nada — arranca ou pára o passo da auto-rolagem. */
function kbColmRolagem(a) {
  if (!a.rol) return;
  var r = a.rol.getBoundingClientRect(), zona = 48, v = 0;
  if (a.y < r.top + zona) v = -Math.ceil(12 * (r.top + zona - a.y) / zona);
  else if (a.y > r.bottom - zona) v = Math.ceil(12 * (a.y - (r.bottom - zona)) / zona);
  a.vel = Math.max(-16, Math.min(16, v));
  if (a.vel && !a.raf) a.raf = requestAnimationFrame(kbColmPasso);
}
/* Um passo da auto-rolagem: rola, volta a pôr a linha debaixo do dedo, e
   continua enquanto houver para onde rolar.
   Devolve: nada. */
function kbColmPasso() {
  var a = kbColmArr;
  if (!a) return;
  a.raf = 0;
  if (!a.vel || !a.ativo || !a.rol) return;
  var antes = a.rol.scrollTop;
  a.rol.scrollTop += a.vel;
  if (a.rol.scrollTop === antes) return;
  kbColmPintar(a);
  a.raf = requestAnimationFrame(kbColmPasso);
}
/* Tira os ouvintes e esquece o arrasto (o desenho fica: quem chama desfá-lo).
   Devolve: o arrasto que havia, ou null. */
function kbColmSoltar() {
  var a = kbColmArr;
  kbColmArr = null;
  if (!a) return null;
  if (a.raf) { cancelAnimationFrame(a.raf); a.raf = 0; }
  document.removeEventListener('pointermove', kbColmMove);
  document.removeEventListener('pointerup', kbColmFim);
  document.removeEventListener('pointercancel', kbColmCancelar);
  window.removeEventListener('keydown', kbColmTecla, true);
  return a;
}
/* Apaga o desenho do arrasto: as linhas sem transform, sem realce, sem o sítio.
   Recebe: a — o arrasto.
   Devolve: nada. */
function kbColmLimpar(a) {
  a.linhas.forEach(function (l) { l.style.transform = ''; l.classList.remove('kb-colm-agarrada'); l.classList.remove('kb-colm-assenta'); });
  if (!kbColmArr || kbColmArr.lista !== a.lista) a.lista.classList.remove('kb-colms-a-arrastar');
  if (a.sitio && a.sitio.parentNode) a.sitio.parentNode.removeChild(a.sitio);
}
/* Desfaz já o arrasto em curso, sem animar (a janela trocou ou fechou por baixo dele).
   Devolve: nada. */
function kbColmDesfazer() {
  var a = kbColmSoltar();
  if (a && a.ativo) kbColmLimpar(a);
}
/* A linha volta ao sítio de onde saiu, e as outras com ela (o Esc, o
   pointercancel, ou largar no mesmo sítio).
   Recebe: a — o arrasto.
   Devolve: nada. */
function kbColmVolta(a) {
  if (a.mexe) a.linha.classList.add('kb-colm-assenta');
  a.linhas.forEach(function (l) { l.style.transform = ''; });
  if (a.sitio) a.sitio.style.transform = 'translateY(' + a.tops[a.i0] + 'px)';
  setTimeout(function () { kbColmLimpar(a); }, a.mexe ? kbTokenMs('--rapido', 120) + 40 : 0);
}
/* Largou: no mesmo sítio, a linha volta; noutro, a lista fica já pela ordem
   nova — a linha assenta no lugar dela a partir de onde o dedo a deixou — e
   a ordem vai para o servidor (kbColunasGravar).
   Devolve: nada. */
function kbColmFim() {
  var a = kbColmSoltar();
  if (!a || !a.ativo) return;
  if (a.cancelado || a.para === a.i0 || !a.linha.isConnected) { kbColmVolta(a); return; }
  var ids = a.linhas.map(function (l) { return l.getAttribute('data-coluna'); });
  var visual = a.linha.getBoundingClientRect().top;
  // as outras já estão onde vão ficar: sem a transição, o transform sai e a ordem entra sem nada saltar
  a.lista.classList.remove('kb-colms-a-arrastar');
  a.linhas.forEach(function (l) { l.style.transform = ''; });
  if (a.sitio && a.sitio.parentNode) a.sitio.parentNode.removeChild(a.sitio);
  var resto = a.linhas.filter(function (l) { return l !== a.linha; });
  a.lista.insertBefore(a.linha, resto[a.para] || null);
  var agora = a.linha.getBoundingClientRect().top;
  if (a.mexe && visual !== agora) {
    a.linha.style.transform = 'translateY(' + (visual - agora) + 'px)';
    a.linha.getBoundingClientRect();
    a.linha.classList.add('kb-colm-assenta');
    a.linha.style.transform = '';
  }
  setTimeout(function () { kbColmLimpar(a); }, a.mexe ? kbTokenMs('--rapido', 120) + 40 : 0);
  kbColunasGravar(kbColmOrdem(ids, a.i0, a.para), ids[a.i0]);
}
/* O pointercancel (o browser tomou o gesto) desfaz o arrasto, sem mudar a ordem.
   Devolve: nada. */
function kbColmCancelar() {
  var a = kbColmSoltar();
  if (a && a.ativo) kbColmVolta(a);
}
/* O Esc a meio de um arrasto desfá-lo e não fecha a janela (apanhado antes
   do dialog, na captura, e sem o comportamento de origem).
   Recebe: e — o KeyboardEvent.
   Devolve: nada. */
function kbColmTecla(e) {
  if (!kbColmArr || e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  kbColmCancelar();
}

/* ------------------- as ações da janela e das colunas ------------------- */

/* Uma ação que pode vir de dentro da janela (o ⋯ de um cartão): fecha-a
   antes de seguir, a menos que a própria ação reabra a janela.
   Recebe: alvo — o elemento clicado.
   Devolve: nada. */
function kbSairDaJanela(alvo) {
  if (alvo && alvo.closest && alvo.closest('#dialogo')) kbFecharJanela();
}

ACOES.kbConfirmar = function () { kbConfirmar(); };
ACOES.kbFecharJanela = function () { kbFecharJanela(); };
ACOES.kbColunas = function (d) { kbColunas(d.arg); };
// o ⋯ do cabeçalho de uma coluna no quadro leva 'quadro' (o clique que acaba um arrasto do quadro não o abre)
ACOES.kbColunaMenu = function (d) { if (d.arg2 === 'quadro' && kbDepoisDeArrastar()) return; kbColunaMenu(d.arg, d.arg2); };
ACOES.kbColunaNova = function () { kbColunaNova(); };
ACOES.kbColunaRenomear = function (d) { kbColunaRenomear(d.arg, d.arg2); };
ACOES.kbColunaOrdem = function (d) { kbColunaOrdem(d.arg, d.arg2, d.arg3); };
ACOES.kbColunaFim = function (d) { kbColunaFim(d.arg, d.arg2); };
ACOES.kbColunaRemover = function (d) { kbColunaRemover(d.arg, d.arg2); };

/* Os ouvintes da janela: o dedo que pousa (na pega de uma coluna, ou na
   folha), e o clique que o browser dá a seguir a um arrasto da folha, que
   não é um toque (engolido na captura, antes das ações). Um dedo que pousa
   de novo é outro gesto: o clique dele já não se engole. */
document.addEventListener('pointerdown', function (e) {
  kbFolhaEngole = 0;
  var p = e.target && e.target.closest ? e.target.closest('#dialogo .kb-colm-pega') : null;
  if (p) kbColmPousar(e, p);
  else kbFolhaPousar(e);
});
window.addEventListener('click', function (e) {
  if (!kbFolhaEngole) return;
  if (Date.now() < kbFolhaEngole) { e.stopPropagation(); e.preventDefault(); }
  kbFolhaEngole = 0;
}, true);
`;

// os estilos deste pedaço (o CSS_KANBAN do equipa-kanban.js junta-os pela ordem certa)
export const CSS_KB_JANELA = `/* ---- a janela (formulários, escolhas, colunas): a moldura da folha da app ---- */
/* O dialog#dialogo, enquanto é do kanban (a classe kb-dlg, que o kbJanela
   põe e tira), é ele a folha: o fundo, o contorno, o raio e a sombra. Não
   rola — era o «mini scroll» do Mover para, o dialog (overflow:auto de
   origem) e a janela lá dentro a rolarem os dois —, e reparte-se em
   cabeçalho, corpo que rola (só ele, e só quando não cabe) e pé fixo com os
   botões a toda a largura, 48px, como os da app (estilos.css:.sheet .foot).
   O véu (::backdrop) segue o --kb-veu, que o arrastar da folha aclara. */
dialog.janela.kb-dlg{padding:0;overflow:hidden;overscroll-behavior:contain;background:var(--card);border:1px solid var(--line);
  border-radius:20px;box-shadow:var(--shadow)}
dialog.janela.kb-dlg[open]{display:flex;flex-direction:column}
dialog.janela.kb-dlg:focus-visible{outline:none}
dialog.janela.kb-dlg::backdrop{opacity:var(--kb-veu,1)}
.kb-janela.janela-corpo{flex:0 1 auto;min-height:0;display:flex;flex-direction:column;gap:0;padding:0;background:none;border:0;border-radius:0;box-shadow:none}
.kb-j-cab{flex:none;padding:16px 20px 14px;border-bottom:1px solid var(--line)}
.kb-j-cab h2{margin:0;font-size:18px;line-height:1.25;overflow-wrap:anywhere}
/* o corpo é o bloco de quem se posiciona lá dentro (os rádios escondidos dos
   chips, por exemplo): sem isso ficavam do dialog, fora do corte do corpo, e
   davam-lhe por onde rolar quando o foco lhes chegava */
.kb-j-corpo{position:relative;flex:0 1 auto;min-height:0;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;padding:16px 20px 20px;
  display:flex;flex-direction:column;gap:14px}
.kb-j-pe{flex:none;display:flex;flex-direction:column;gap:10px;padding:14px 20px;border-top:1px solid var(--line)}
.kb-j-botoes{display:flex;gap:10px}
.kb-j-botoes .btn{flex:1 1 0;min-width:0;min-height:48px;justify-content:center}
.kb-janela .lbl{margin-top:4px}
/* No telemóvel, a folha de baixo (estilos.css:.sheet, abaixo dos 520px):
   encostada em baixo a toda a largura, até 93dvh (o dvh conta com as
   barras do browser à vista), a barra no cabeçalho — que é a pega: o gesto
   vertical ali é da folha (touch-action:none), como no pé, onde nada rola
   — e o pé acima da área segura. Tem dois tamanhos: a natural, a altura do
   conteúdo, e a alta (kb-alta, a que se chega a puxar a barra para cima),
   os 93dvh inteiros; mais alta do que o conteúdo, quem cresce é o corpo, e
   o pé fica em baixo. */
@media(max-width:520px){
  dialog.janela.kb-dlg{top:auto;bottom:0;left:0;right:0;margin:0;width:100%;max-width:none;max-height:93vh;max-height:93dvh;
    border-width:1px 0 0;border-radius:20px 20px 0 0}
  dialog.janela.kb-dlg.kb-alta{height:93vh;height:93dvh}
  .kb-janela.janela-corpo,.kb-j-corpo{flex-grow:1}
  .kb-j-cab{padding:8px 16px 12px;touch-action:none}
  .kb-j-cab::before{content:"";display:block;width:36px;height:4px;margin:0 auto 10px;border-radius:2px;background:var(--line2)}
  .kb-j-corpo{padding:14px 16px 18px}
  .kb-j-pe{padding:12px 16px calc(12px + var(--inset-bottom));touch-action:none}
  dialog.janela.kb-dlg.kb-arrastar{-webkit-user-select:none;user-select:none}
  /* com o teclado aberto (equipa-guiao.js:janelaSegueTeclado, KAN-220), a
     folha assenta no fundo do que se vê, por cima do teclado, com a mesma
     proporção */
  html.teclado-aberto dialog.janela.kb-dlg{top:auto;bottom:calc(100% - var(--vv-topo,0px) - var(--vv-alto,100dvh));
    max-height:calc(var(--vv-alto,100dvh) * .93)}
  html.teclado-aberto dialog.janela.kb-dlg.kb-alta{height:calc(var(--vv-alto,100dvh) * .93)}
}
/* O movimento (o /animate): abrir uma janela é ocasional, e o movimento diz
   de onde ela vem e para onde vai. Centrada, entra e sai com um desvanecer
   curto e 8px de subida (nunca do nada: 98%); folha, sobe de baixo e desce
   para baixo — a saída continua de onde o dedo a deixou, porque só declara
   o fim. Tudo em --medio, na --curva (ease-out: nada arranca devagar), e a
   entrada na --curva-entra, a de quem atravessa distância. O regresso ao
   sítio é uma transição (pode ser apanhada a meio pelo dedo), do transform
   e da altura — crescer ou encolher a folha muda o espaço do corpo, que um
   transform só esticava —, e assenta na alta ou na natural; a folha que já
   se pegou, ou cujo conteúdo trocou, não volta a entrar. */
@keyframes kbJanelaEntra{from{opacity:0;transform:translateY(8px) scale(.98)}}
@keyframes kbJanelaSai{to{opacity:0;transform:translateY(8px) scale(.98)}}
@keyframes kbFolhaSobe{from{transform:translateY(100%)}}
@keyframes kbFolhaDesce{to{transform:translateY(100%)}}
@keyframes kbVeuEntra{from{opacity:0}}
@keyframes kbVeuSai{to{opacity:0}}
dialog.janela.kb-dlg[open]:not(.kb-trocou):not(.kb-arrastou):not(.kb-sai){animation:kbJanelaEntra var(--medio) var(--curva-entra)}
dialog.janela.kb-dlg[open]:not(.kb-trocou):not(.kb-arrastou):not(.kb-sai)::backdrop{animation:kbVeuEntra var(--medio) var(--curva-entra)}
dialog.janela.kb-dlg.kb-volta{transition:transform var(--medio) var(--curva-entra),height var(--medio) var(--curva-entra)}
dialog.janela.kb-dlg.kb-volta::backdrop{transition:opacity var(--medio) var(--curva-entra)}
dialog.janela.kb-dlg.kb-sai{pointer-events:none;animation:kbJanelaSai var(--medio) var(--curva) both}
dialog.janela.kb-dlg.kb-sai::backdrop{animation:kbVeuSai var(--medio) var(--curva) both}
@media(max-width:520px){
  dialog.janela.kb-dlg[open]:not(.kb-trocou):not(.kb-arrastou):not(.kb-sai){animation-name:kbFolhaSobe}
  dialog.janela.kb-dlg.kb-sai{animation-name:kbFolhaDesce}
}
/* Com menos movimento: só desvanece (entra e sai), a folha não segue o dedo
   — desvanece um pouco quando largar já a fecha, e ao largar salta para a
   alta ou para a natural (o kbFolhaVolta não lhe põe a kb-volta) —, e as
   colunas não deslizam. */
@media(prefers-reduced-motion:reduce){
  dialog.janela.kb-dlg[open]:not(.kb-trocou):not(.kb-arrastou):not(.kb-sai){animation-name:kbVeuEntra}
  dialog.janela.kb-dlg.kb-sai{animation-name:kbVeuSai}
  dialog.janela.kb-dlg.kb-pronto{opacity:.72}
}
.kb-opcoes{display:flex;flex-direction:column;gap:6px}
.kb-opcao[aria-pressed="true"]{border-color:var(--accent);color:var(--accent-text);background:var(--accent-soft)}
.kb-opcao .i{color:var(--accent)}
/* ---- as Colunas: uma linha cada (a pega, o nome com os selos e a contagem, o ⋯) ---- */
.kb-colms-caixa{position:relative}
.kb-colms{list-style:none;margin:0;padding:0;border:1px solid var(--line);border-radius:12px}
.kb-colm{position:relative;z-index:1;display:flex;align-items:center;gap:4px;min-height:52px;padding:4px 4px 4px 0;background:var(--card)}
.kb-colm+.kb-colm{border-top:1px solid var(--line)}
.kb-colm:first-child{border-top-left-radius:11px;border-top-right-radius:11px}
.kb-colm:last-child{border-bottom-left-radius:11px;border-bottom-right-radius:11px}
.kb-colm-pega{flex:none;display:grid;place-items:center;width:40px;height:44px;color:var(--faint);cursor:grab;touch-action:none;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.kb-colm-pega .i{stroke-width:2.8}
.kb-colm-txt{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px;white-space:nowrap;overflow:hidden}
.kb-colm-nome{min-width:0;overflow:hidden;text-overflow:ellipsis;font-weight:650}
.kb-colm-txt .badge{flex:none}
.kb-colm-n{flex:none;color:var(--muted);font-size:13px}
.btn.so-icone.kb-colm-mais{flex:none;width:44px;height:44px;min-height:44px;color:var(--muted)}
@media(hover:hover) and (pointer:fine){.kb-colm-pega:hover{color:var(--ink)}}
/* A arrastar (kbColmPousar): a agarrada levanta-se e segue o dedo, acesa no
   contorno e na letra (o escuro forçado do Samsung escurece os fundos); as
   do caminho abrem-lhe lugar, a deslizar em --rapido; e o sítio onde ela vai
   cair tem o contorno tracejado. Largada, assenta no lugar dela. */
.kb-colms-a-arrastar{-webkit-user-select:none;user-select:none}
.kb-colms-a-arrastar .kb-colm:not(.kb-colm-agarrada){transition:transform var(--rapido) var(--curva)}
.kb-colm.kb-colm-agarrada{z-index:3;border-radius:10px;outline:2px solid var(--accent);outline-offset:-2px;box-shadow:var(--shadow)}
.kb-colm-agarrada .kb-colm-nome,.kb-colm-agarrada .kb-colm-pega{color:var(--accent-text)}
.kb-colm-agarrada .kb-colm-pega{cursor:grabbing}
.kb-colm.kb-colm-assenta{transition:transform var(--rapido) var(--curva)}
.kb-colm-sitio{position:absolute;left:0;right:0;top:0;z-index:0;border:2px dashed var(--accent);border-radius:12px;pointer-events:none;
  transition:transform var(--rapido) var(--curva)}
.kb-i-cima{transform:rotate(90deg)}
.kb-i-baixo{transform:rotate(-90deg)}
/* === kanban-11-30b quadro: a seta para a direita do ⋯ da coluna no quadro === */
.kb-i-dir{transform:rotate(180deg)}
/* === fim: kanban-11-30b quadro === */
.kb-marcar{display:flex;align-items:center;gap:10px;min-height:44px;font-size:14px;cursor:pointer}
.kb-marcar input{width:20px;height:20px;accent-color:var(--accent)}
/* com menos movimento, a linha agarrada segue o dedo, mas as outras não deslizam: saltam para o lugar */
@media(prefers-reduced-motion:reduce){
  .kb-colms-a-arrastar .kb-colm:not(.kb-colm-agarrada),.kb-colm.kb-colm-assenta,.kb-colm-sitio{transition:none}
}
`;
