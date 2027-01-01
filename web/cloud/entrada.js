/* Ecras de entrada: sessao, aviso inicial e ligacao com a Google. */
'use strict';

/* ---------------- a faixa sem ligação ---------------- */

/* A faixa que diz que não há ligação ao servidor.

   No lugar da nuvem do cabeçalho está o «?» da Ajuda (2026-10-29), e dos
   estados fica só o que pede atenção: não haver ligação, ou o servidor não
   aceitar o envio. Com a ligação de pé a app guarda e envia calada.

   O núcleo continua a dizer os mesmos estados (cloud/nucleo.js:tentarLigar,
   ligou, caiuALigacao, pushNow), e é aqui que se decide o que se vê:
     'off'  — sem rede, ou sem resposta a tempo: a faixa vermelha «Sem
              ligação ao servidor.», com «N alterações por enviar — sobem
              quando houver rede.» por baixo quando as há. Fica até à tentativa seguinte.
     'liga' — vindo de 'off' (ou de uma tentativa que ainda não acabou), é a
              nova tentativa: a faixa fica, laranja, «A tentar ligar ao
              servidor…», com a mesma contagem (a classe .tenta). Sem ela a
              faixa entrava e saía de 30 em 30 segundos enquanto a rede não
              voltasse. O 'liga' da abertura (a faixa vazia) não mostra nada.
     'recusa' — o servidor não aceitou o envio por agora
              (cloud/nucleo.js:recusaPassageira): a faixa vermelha com «N
              alterações por enviar.», até ele as aceitar.
     'ok', 'pend' — o servidor respondeu: a faixa sai, a desvanecer (.sai).
     ''     — a sessão acabou: esvazia já.

   A faixa vive fora do cabeçalho (index.html:#hdrSync, logo a seguir ao
   header.top) e por cima do conteúdo, sem o empurrar
   (estilos.css:.faixa-sync).

   O leitor de ecrã (o #hdrSync é um role=status, aria-live=polite) ouve a
   faixa a chegar, mas não a roda das tentativas: de 30 em 30 segundos sem
   rede ela passa a «A tentar ligar» e volta a «Sem ligação», e anunciar isso
   era repetir a mesma frase para sempre. A tentativa e a falha repetida (com
   a mesma contagem) mudam a faixa com o aria-live desligado; uma contagem
   nova diz-se.
   Recebe: state — 'liga', 'ok', 'pend', 'recusa', 'off' ou '' (esvazia); n
   (opcional) — quantas alterações estão por enviar; no 'off' e no 'recusa'
   sem n contam-se aqui (alteracoesPorEnviar).
   Devolve: nada — mexe só no elemento #hdrSync. */
function setSyncBadge(state, n) {
  var el = document.getElementById('hdrSync');
  if (!el) return;
  var antes = ' ' + (el.className || '') + ' ';
  var aVista = /\s(fora|tenta)\s/.test(antes);
  var tenta = state === 'liga' && aVista;
  clearTimeout(setSyncBadge._t);
  var recusa = state === 'recusa';
  if (state !== 'off' && !recusa && !tenta) {
    /* a ligação voltou (ou nunca caiu): a faixa que estava à vista sai a
       desvanecer (estilos.css:.faixa-sync.sai) e só depois se esvazia; sem
       sessão, ou sem faixa, esvazia-se já */
    var f = el.firstElementChild;
    setSyncBadge._k = '';
    if (state && aVista && f && f.classList) {
      el.className = '';
      el.setAttribute('aria-live', 'off');
      f.classList.add('sai');
      setSyncBadge._t = setTimeout(function () { esvaziarFaixa(el); }, 200);
      return;
    }
    esvaziarFaixa(el);
    return;
  }
  // a tentativa fica com a contagem da falha que a trouxe
  var q = state === 'off' || recusa ? (Number(n) || alteracoesPorEnviar()) : (setSyncBadge._n || 0);
  setSyncBadge._n = q;
  var frase = tenta ? 'A tentar ligar ao servidor…' : 'Sem ligação ao servidor.';
  /* e diz quando sobem, para ninguém ficar à espera de as enviar à mão
     (o pedido do Martinho no KAN-22): a faixa só existe sem ligação */
  var conta = !q ? '' : q === 1 ? '1 alteração por enviar — sobe quando houver rede.' : q + ' alterações por enviar — sobem quando houver rede.';
  if (recusa) {
    frase = q === 1 ? '1 alteração por enviar.' : q + ' alterações por enviar.';
    conta = q === 1 ? 'Está guardada neste aparelho e envia-se sozinha quando o servidor responder.' : 'Estão guardadas neste aparelho e enviam-se sozinhas quando o servidor responder.';
  }
  var classe = tenta ? 'tenta' : 'fora';
  var k = classe + '|' + conta + '|' + frase, kAntes = setSyncBadge._k || '';
  // a mesma faixa outra vez: não se refaz nem se anuncia
  if (el.className === classe && kAntes === k) return;
  var repete = tenta || (/\stenta\s/.test(antes) && kAntes.split('|')[1] === conta);
  el.setAttribute('aria-live', repete ? 'off' : 'polite');
  el.className = classe;
  setSyncBadge._k = k;
  /* só a primeira entrada desliza (.entra): a roda das tentativas troca o
     texto e a cor no sítio, sem a faixa voltar a entrar */
  el.innerHTML = '<div class="faixa-sync' + (tenta ? ' tenta' : '') + (aVista ? '' : ' entra') + '">' +
    ic(tenta ? 'nuvemLiga' : 'nuvemFora', 18) +
    '<p><b>' + frase + '</b>' + (conta ? '<span>' + conta + '</span>' : '') + '</p></div>';
}

/* Esvazia a faixa: o :empty esconde-a (estilos.css:#hdrSync:empty), e o
   aria-live volta a ouvir a próxima.
   Recebe: el — o #hdrSync.
   Devolve: nada. */
function esvaziarFaixa(el) {
  el.innerHTML = ''; el.className = '';
  el.removeAttribute('title'); el.removeAttribute('aria-label');
  el.setAttribute('aria-live', 'polite');
  setSyncBadge._k = '';
}

/* Quantas alterações deste aparelho ainda não chegaram ao servidor, para a
   faixa sem ligação as contar. O núcleo diz o número no 'pend' (as operações
   do envio, cloud/nucleo.js:pushNow), mas a falha
   (cloud/nucleo.js:caiuALigacao) chega sem ele — e, sem rede, o envio
   seguinte passa logo a tentativa e nunca diz o 'pend'. Conta-se com o
   critério com que o núcleo guarda o que está por enviar quando chega um
   estado (cloud/nucleo.js:pendentesLocais): o que difere do retrato do
   servidor, e o que lá está e aqui já não.
   Recebe: nada.
   Devolve: o número (0 se não há nada, ou se não se consegue contar). */
function alteracoesPorEnviar() {
  try {
    if (typeof pendentesLocais === 'function') return pendentesLocais((CW && CW.state) || {}, null).n || 0;
  } catch (e) {}
  return 0;
}

/* ---------------- ecrã de entrada ---------------- */

var authEl = null;
var authCfg; // /api/auth/config (ids públicos do Google/Apple), em cache

// forte: 8+ caracteres com maiúsculas, minúsculas, números e um símbolo
// Recebe: p — a palavra-passe a avaliar (qualquer valor; é tratada como string).
// Devolve: a mensagem do primeiro requisito em falta, ou '' se estiver forte.
function passProblem(p) {
  p = String(p || '');
  if (p.length < 8) return 'A palavra-passe precisa de pelo menos 8 caracteres.';
  if (!/[A-Z]/.test(p)) return 'A palavra-passe precisa de uma letra maiúscula.';
  if (!/[a-z]/.test(p)) return 'A palavra-passe precisa de uma letra minúscula.';
  if (!/[0-9]/.test(p)) return 'A palavra-passe precisa de um número.';
  if (!/[^A-Za-z0-9]/.test(p)) return 'A palavra-passe precisa de um símbolo (ex.: ! ? € .).';
  return '';
}

/* Os campos do ecrã de entrada, cada um com o seu rótulo à vista. Eram só
   placeholders a fazer de rótulo («Email», «Palavra-passe»): mal se escrevia
   a primeira letra, o campo deixava de dizer o que era. O que o guardar
   recusa vazio (o email e as palavras-passe; o servidor recusa-os também)
   leva o asterisco vermelho; o nome do registo é opcional e mostra um
   exemplo. As palavras-passe não levam exemplo. Os ids, os type e os
   autocomplete ficam como estavam — é por eles que o gestor de
   palavras-passe e o submitAuth acham os campos.
   Recebe: login — verdadeiro no «Entrar», falso no «Criar conta».
   Devolve: o HTML dos campos (texto), com a caixa dos requisitos da
   palavra-passe no registo. */
function camposDaEntrada(login) {
  return (login ? '' : '<label>Nome (opcional)<input id="cwa_name" placeholder="Ex: Ana Rodrigues" autocomplete="name"></label>') +
    '<label>Email <span class="req">*</span><input id="cwa_email" type="email" placeholder="Ex: ana@exemplo.pt" autocomplete="email"></label>' +
    /* o «Mostrar» fica fora do rótulo (um rótulo com dois controlos lá
       dentro não é rótulo de nenhum), por cima do canto direito do campo */
    '<div class="ent-pw"><label>Palavra-passe <span class="req">*</span><input id="cwa_pass" type="password" autocomplete="' + (login ? 'current-password' : 'new-password') + '"' +
      (login ? '' : ' aria-describedby="cwa_passreq"') + '></label>' +
      '<button type="button" class="ent-ver" aria-controls="cwa_pass" aria-pressed="false" data-toca="nada" data-click="CW.verPalavraPasse(\'cwa_pass\')">Mostrar</button></div>' +
    (login
      ? '<a href="#" class="ent-esqueci" data-toca="dados" data-click="CW.esqueci(event)">Esqueci-me da palavra-passe</a>'
      : '<div id="cwa_passreq" class="ent-reqs"></div>' +
        '<label>Confirmar palavra-passe <span class="req">*</span><input id="cwa_pass2" type="password" autocomplete="new-password"></label>');
}

/* Os requisitos da palavra-passe no registo, cada um com o seu teste: o que
   a caixa dos requisitos mostra enquanto se escreve (e o passProblem diz
   quando se carrega em «Criar conta»). */
var REQUISITOS_DA_PALAVRA_PASSE = [
  ['len', '8+ caracteres', function (p) { return p.length >= 8; }],
  ['up', 'maiúscula', function (p) { return /[A-Z]/.test(p); }],
  ['low', 'minúscula', function (p) { return /[a-z]/.test(p); }],
  ['num', 'número', function (p) { return /[0-9]/.test(p); }],
  ['sym', 'símbolo (ex.: ! ? € .)', function (p) { return /[^A-Za-z0-9]/.test(p); }],
];

/* Pinta a caixa dos requisitos (o canvas M-CriarConta): o visto verde nos
   cumpridos e um círculo vazio nos que faltam, com o estado escrito para o
   leitor de ecrã («cumprido» / «por cumprir»), já que o desenho não se lê.
   Serve o registo e a mudança de palavra-passe (partilha.js:CW.passwordModal).
   Recebe: p — a palavra-passe escrita; caixa (opcional) — o id da caixa
   ('cwa_passreq' por omissão).
   Devolve: nada — escreve dentro da caixa. */
function pintarRequisitos(p, caixa) {
  caixa = document.getElementById(caixa || 'cwa_passreq');
  if (!caixa) return;
  caixa.innerHTML = REQUISITOS_DA_PALAVRA_PASSE.map(function (r) {
    var ok = r[2](String(p || ''));
    return '<span class="ent-req' + (ok ? ' ok' : '') + '" data-req="' + r[0] + '">' +
      (ok ? ic('check', 16) : '<span class="ent-req-circ" aria-hidden="true"></span>') +
      '<span class="ent-so-leitor">' + (ok ? 'cumprido: ' : 'por cumprir: ') + '</span>' + r[1] + '</span>';
  }).join('');
}

/* Marca um campo do ecrã de entrada com o erro por baixo, sem aviso e sem
   lhe levar o foco: é o que se faz ao sair de um campo (o email mal escrito),
   onde roubar o foco prendia a pessoa no campo. Ao enviar, os erros vão pelo
   componentes.js:falhaCampo, que faz o mesmo e leva lá o foco. Larga-se à
   primeira tecla.
   Recebe: id — o id do campo; msg — a frase do erro.
   Devolve: nada — escreve o erro junto do campo. */
function marcarCampo(id, msg) {
  var e = document.getElementById(id);
  if (!e || !e.classList) return;
  e.classList.add('err');
  if (typeof e.insertAdjacentElement !== 'function') return;
  var antes = document.getElementById(id + '-erro');
  if (antes) antes.remove();
  var p = document.createElement('p');
  p.className = 'erro-campo'; p.id = id + '-erro'; p.textContent = msg;
  e.insertAdjacentElement('afterend', p);
  e.setAttribute('aria-invalid', 'true');
  e.setAttribute('aria-describedby', p.id);
  e.addEventListener('input', function () {
    e.classList.remove('err'); e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); p.remove();
  }, { once: true });
}

/* A frase da nota de quem chega por uma ligação, em HTML: quem convida e o
   cargo a negro, como no canvas (M-Entrar). Os nomes passam pelo esc.
   Recebe: ch — {tipo, token}; prev — a pré-visualização (pode vir null).
   Devolve: o HTML da frase (texto). */
function fraseDaChegadaHtml(ch, prev) {
  if (!prev || ch.tipo === 'ligar' || ch.tipo === 'grupo' || !prev.ownerName) return esc(fraseDaChegada(ch, prev));
  var casas = nomesPorExtenso(prev.houses);
  return '<b>' + esc(prev.ownerName) + '</b> convida-te para colaborar' + (prev.roleName ? ' como <b>' + esc(prev.roleName) + '</b>' : '') +
    (casas ? ' em ' + esc(casas) : '') + '. Entra ou cria conta para aceitares o convite.';
}

/* Escreve a nota da chegada no ecrã de entrada aberto: o avatar com as
   iniciais de quem convida (ou o ícone das pessoas, sem nome) e a frase. É
   o que se repinta quando a pré-visualização chega, sem tocar nos campos.
   Recebe: nada (lê a ligação guardada e CW._chegadaPrev).
   Devolve: nada — mexe no #cwa_msg e no #cwa_msg_av, se lá estiverem. */
function pintarNotaDaChegada() {
  var ch = chegadaGuardada(), prev = CW._chegadaPrev || null;
  var el = document.getElementById('cwa_msg'), av = document.getElementById('cwa_msg_av');
  if (!el || !ch) return;
  el.innerHTML = fraseDaChegadaHtml(ch, prev);
  if (av) av.innerHTML = prev && prev.ownerName ? esc(initials(prev.ownerName)) : ic('users', 20);
}

/* Desenha o ecrã de entrada por cima de tudo — login ou registo, conforme
   CW.showAuthMode —, com o desenho do canvas (M-Entrar e M-CriarConta): a
   marca (numa faixa do mosaico, quando se chega por uma ligação), o título
   do registo, a nota de quem convida, o segmentado «Entrar / Criar conta»,
   os campos com rótulo, os requisitos da palavra-passe a acenderem-se, o
   botão, o «ou» com o Google, e os documentos. msg é um erro opcional no
   topo (ou a nota, quando quem chega vem por uma ligação de convite e ainda
   não errou nada). No registo liga a validação do email ao sair do campo e
   os requisitos da palavra-passe; no fim tenta montar a entrada social
   (Google), se estiver configurada. Trocar de separador não apaga o email
   já escrito, e quem acabou de sair da conta neste aparelho encontra o
   email dela (CW._emailDaEntrada, só em memória; vazio quando os dados saem
   do aparelho). Uma ligação que já não serve (CW._chegadaErro, posto pela
   pré-visualização que falhou) diz-se no topo como erro, sem a faixa e sem o
   «e ver o convite» — o convite já não existe —, e continua a dizer-se ao
   trocar de separador, até se entrar.
   Recebe: msg (opcional) — mensagem a mostrar no topo do ecrã; nota
   (opcional) — verdadeiro para a mostrar como nota e não como erro.
   Devolve: nada — redesenha o ecrã de entrada. */
function showAuth(msg, nota) {
  /* «Criar conta» na página de entrada traz ?criar=1: sem isto, esse botão e o
     «Já tenho conta» iam ao mesmo ecrã e a escolha era um adorno. Só vale à
     primeira — a partir daí manda o que a pessoa escolher nos separadores. */
  if (!CW.showAuthMode) {
    try { if (/[?&]criar=1\b/.test(location.search)) CW.showAuthMode = 'register'; } catch (e) {}
  }
  CW.showAuthMode = CW.showAuthMode || 'login';
  // quem chegou por uma ligação e ainda não entrou vê sempre o porquê
  if (!msg && CW._chegadaMsg) { msg = CW._chegadaMsg; nota = true; }
  else if (!msg && CW._chegadaErro) msg = CW._chegadaErro;
  if (!authEl) {
    authEl = document.createElement('div');
    authEl.id = 'cwAuth';
    authEl.style.cssText = 'position:fixed;inset:0;z-index:200;background:var(--bg);overflow:auto;overscroll-behavior:contain;' +
      'display:flex;justify-content:center';
    document.body.appendChild(authEl);
  }
  var login = CW.showAuthMode === 'login';
  // só com o ecrã à vista: escondido, guarda o email de quem entrou por último, que
  // não pode voltar quando os dados dessa pessoa saem do aparelho
  var emailAntes = authEl.style.display === 'none' ? '' : val('cwa_email');
  var ch = nota ? chegadaGuardada() : null;
  var depois = !ch ? '' : ch.tipo === 'ligar' ? ' e ver o pedido' : ' e ver o convite';
  var aba = function (modo, rotulo) {
    var on = CW.showAuthMode === modo;
    return '<button type="button" role="tab" id="cwaTab_' + modo + '" aria-selected="' + on + '" aria-controls="cwaPainel" tabindex="' + (on ? '0' : '-1') + '"' +
      (on ? ' class="on"' : '') + ' data-toca="ecra" data-click="CW.modoDaEntrada(\'' + modo + '\')" data-keydown="CW.teclaDaEntrada(event)">' + rotulo + '</button>';
  };
  var marca = '<span class="marca" aria-hidden="true">' + ic('home', 18) + '</span><span class="disp ent-nome">Rendorium</span>';
  authEl.style.display = 'flex';
  authEl.innerHTML =
    '<div class="ent' + (ch ? ' ent-com-faixa' : '') + '">' +
    (ch
      ? '<div class="ent-faixa mosaico mosaico-noite"><div class="ent-chip">' + marca + '</div></div>'
      : '<div class="ent-marca">' + marca + '</div>') +
    '<div class="ent-corpo"><div id="entIncidente" role="status"></div>' +
    (ch ? '' : '<h1 class="ent-tit">O teu portefólio de arrendamento, arrumado.</h1>') +
    (msg && nota
      ? '<div class="ent-convite"><span class="avatar ent-convite-av" id="cwa_msg_av" aria-hidden="true">' + ic('users', 20) + '</span>' +
        '<p id="cwa_msg">' + esc(msg) + '</p></div>'
      : msg ? '<p class="ent-msg-erro" id="cwa_msg" role="alert">' + esc(msg) + '</p>' : '') +
    '<div class="segm ent-segm" role="tablist" aria-label="Entrar ou criar conta">' + aba('login', 'Entrar') + aba('register', 'Criar conta') + '</div>' +
    '<div class="form ent-form" id="cwaPainel" role="tabpanel" aria-labelledby="cwaTab_' + CW.showAuthMode + '">' +
    camposDaEntrada(login) +
    (login ? '' :
      '<label class="check ent-termos">' +
      '<input type="checkbox" id="cwa_terms">' +
      '<span>Li e aceito os <a href="#" data-toca="camada" data-click="CW.readDoc(event,\'termos\')">Termos e Condições</a> ' +
      'e a <a href="#" data-toca="camada" data-click="CW.readDoc(event,\'privacidade\')">Política de Privacidade</a>. <span class="req">*</span></span></label>') +
    '<p id="cwa_err" class="erro-campo" role="alert"></p>' +
    '<p id="cwa_info" class="small ent-info" role="status"></p>' +
    '<button type="button" class="btn primary ent-botao" data-toca="dados" data-click="CW.submitAuth()">' + (login ? 'Entrar' : 'Criar conta') + depois + '</button>' +
    '</div>' +
    '<div id="cwa_social" class="u-d-none">' +
    '<div class="ent-ou" aria-hidden="true"><span></span>ou<span></span></div>' +
    '<div id="cwa_gbtn" class="ent-google"></div>' +
    '</div>' +
    (login
      ? '<p class="small ent-rodape"><a href="#" data-toca="camada" data-click="CW.readDoc(event,\'termos\')">Termos e Condições</a> · ' +
        '<a href="#" data-toca="camada" data-click="CW.readDoc(event,\'privacidade\')">Política de Privacidade</a></p>'
      : '<p class="small ent-rodape">Grátis, sem planos e sem limite de imóveis.</p>') +
    '</div></div>';
  lockScroll(true);
  if (typeof incAcertar === 'function') incAcertar(true);   // o incidente ligado, por cima do formulário (incidente.js)
  if (ch) pintarNotaDaChegada();
  var em = document.getElementById('cwa_email');
  if (em && (emailAntes || CW._emailDaEntrada)) em.value = emailAntes || CW._emailDaEntrada;
  var last = document.getElementById(login ? 'cwa_pass' : 'cwa_pass2');
  if (last) last.addEventListener('keydown', function (e) { if (e.key === 'Enter') CW.submitAuth(); });
  if (!login) {
    // email: valida o formato ao sair do campo, sem roubar o foco
    if (em) em.addEventListener('blur', function () {
      var v = em.value.trim();
      if (v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) marcarCampo('cwa_email', 'Email inválido — confirma o formato (ex.: nome@exemplo.pt).');
    });
    // palavra-passe: requisitos verificados enquanto escreve
    var pw = document.getElementById('cwa_pass');
    pintarRequisitos(pw ? pw.value : '');
    if (pw) pw.addEventListener('input', function () { pintarRequisitos(pw.value); });
  }
  loadSocial();
}
// a versão pública, sem mensagem de erro — é a que os botões da app chamam
// Devolve: nada — redesenha o ecrã de entrada.
CW.showAuth = function () { showAuth(); };

// alterna entre "Entrar" e "Criar conta" e redesenha o ecrã
// Devolve: nada — redesenha o ecrã de entrada no modo trocado.
CW.toggleAuth = function () {
  CW.showAuthMode = CW.showAuthMode === 'login' ? 'register' : 'login';
  showAuth();
};

/* Escolhe «Entrar» ou «Criar conta» no segmentado do ecrã de entrada: só
   redesenha se mudar, e o foco fica no separador escolhido.
   Recebe: modo — 'login' ou 'register'.
   Devolve: nada — redesenha o ecrã de entrada no modo pedido. */
CW.modoDaEntrada = function (modo) {
  if (modo !== 'login' && modo !== 'register') return;
  if (CW.showAuthMode === modo) return;
  CW.showAuthMode = modo;
  showAuth();
  var t = document.getElementById('cwaTab_' + modo);
  if (t) try { t.focus(); } catch (e) {}
};

/* As setas no segmentado do ecrã de entrada passam de um separador ao outro,
   como num conjunto de separadores (role=tablist).
   Recebe: e — o evento da tecla.
   Devolve: nada — troca de modo com as setas; as outras teclas seguem. */
CW.teclaDaEntrada = function (e) {
  if (!e || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
  e.preventDefault();
  CW.modoDaEntrada(CW.showAuthMode === 'login' ? 'register' : 'login');
};

/* O «Mostrar» da palavra-passe: troca o campo entre escondido e à vista, e o
   botão diz o que vai fazer a seguir (Mostrar / Esconder) e se está ligado.
   Recebe: id — o id do campo da palavra-passe.
   Devolve: nada — muda o type do campo e o botão. */
CW.verPalavraPasse = function (id) {
  var campo = document.getElementById(id);
  if (!campo) return;
  var ver = campo.type === 'password';
  campo.type = ver ? 'text' : 'password';
  var b = document.querySelector('[aria-controls="' + id + '"].ent-ver');
  if (b) { b.textContent = ver ? 'Esconder' : 'Mostrar'; b.setAttribute('aria-pressed', ver ? 'true' : 'false'); }
};

/* O fecho de qualquer entrada bem-sucedida (formulário, Google, ligação por
   email): guarda a sessão, descarta a cache local se pertencia a outra conta,
   volta à visão geral, mostra os portões legais que faltem e arranca o sync.
   A sessão vive no cookie HttpOnly que o servidor acabou de pôr; o token não
   se guarda no aparelho, venha ou não na resposta — guardado, qualquer script
   na página o lia e o levava para usar noutro sítio durante 30 dias.
   Recebe: u — a resposta da API com a sessão: {id, name, email}.
   Devolve: nada — guarda a sessão, repinta a app e arranca o sync. */
function finishLogin(u) {
  CW.user = { id: u.id, name: u.name, email: u.email };
  CW._emailDaEntrada = '';
  guardarSessao();
  var prevOwner = null;
  try { prevOwner = localStorage.getItem(LS_OWNER); } catch (e) {}
  if (prevOwner && prevOwner !== u.id) {
    // dados locais de outra conta: não misturar — nem os serviços desligados dela
    db = JSON.parse(JSON.stringify(blank));
    rawSet(KEY, JSON.stringify(db));
    try { definirServicosDesligados([]); } catch (e) {}
    /* e o retrato vai atrás. Ele é por utilizador e sobrevive a uma saída, por
       isso quem já usou este aparelho tem cá o retrato completo da conta — com
       o db em branco, o push lia a diferença como «apagou tudo». O travão do
       pushNow chega, mas sem retrato não há sequer o que comparar. */
    try { snap = {}; localStorage.removeItem(snapKey()); } catch (e) {}
    /* e as bases da sincronização (nucleo.js:bases), as da conta que sai e as
       que esta tinha cá de outra vez: eram versões de casas e registos que o
       db em branco já não tem — ocupavam o localStorage, e uma base sem o
       objeto local não serve a fusão nenhuma */
    bases = {}; basesPorEnviar = {};
    [prevOwner, u.id].forEach(function (id) { try { localStorage.removeItem(baseKey(id)); } catch (e) {} });
  }
  /* a base local passa a ser desta conta já agora, e não só quando o primeiro
     estado chegar: o que se registar antes dele (sem rede logo a seguir a
     entrar) é desta conta, e o applyState funde-o em vez de o tomar por dados
     de outra (nucleo.js:applyState) */
  try { localStorage.setItem(LS_OWNER, u.id); } catch (e) {}
  /* O CW.state não está guardado no aparelho, mas sobrevive a uma troca de
     conta na mesma página: sem isto, quem entrava a seguir via os cargos, os
     colaboradores e as ligações de quem saiu, até o primeiro estado chegar. */
  CW.state = estadoVazio();
  CW.cargos = {}; CW.pessoas = {}; CW._pulled = 0; CW._esperaFim = 0;
  seloAplicado = ''; resumoAplicado = '';   // o selo do estado era da sessão anterior
  armarEspera();   // os seis segundos da espera, desta conta (nucleo.js)
  hideAuth();
  tab = 'dashboard'; setPage = '';   // entrar leva sempre à visão geral
  buildNav(); render();
  showLegalGate();
  // quem entra com Google numa conta antiga também tem de aceitar
  api('GET', '/api/me').then(function (m) {
    tratarTermos(m);   // aceitar, o aviso de uma versão nova, ou nada (ajuda.js)
    pintarEmailPorConfirmar(m);   // a faixa dos 7 dias, ou o ecrã depois deles
    if (typeof avtContaPronta === 'function') avtContaPronta();   // push.js
  }).catch(function () {});
  startSync();
  // veio por uma ligação de convite ou de partilha: só DEPOIS de o ecrã de
  // entrada sair — um modal por baixo dele não se via (a lição do cwRepor)
  CW._chegadaMsg = ''; CW._chegadaErro = '';
  CW.resgatarChegada();
}

// Valida o formulário (no registo: palavra-passe forte, confirmação igual e
// termos aceites) e envia o login ou o registo à API. Os erros ficam escritos
// no próprio ecrã, e o botão desativa-se enquanto o pedido anda.
// Devolve: nada — o desfecho aparece no próprio ecrã (e o sucesso acaba em finishLogin).
CW.submitAuth = function () {
  var login = CW.showAuthMode !== 'register';
  var payload = { email: val('cwa_email'), password: val('cwa_pass') };
  var errEl = document.getElementById('cwa_err');
  errEl.textContent = '';
  var info = document.getElementById('cwa_info');
  if (info) info.textContent = '';
  /* o que se pode dizer antes de perguntar ao servidor diz-se junto do campo
     (componentes.js:falhaCampo); os termos dizem-se logo por baixo da caixa */
  if (!String(payload.email || '').trim()) return falhaCampo('cwa_email', 'Escreve o teu email.');
  if (!login && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(payload.email).trim())) {
    return falhaCampo('cwa_email', 'Email inválido — confirma o formato (ex.: nome@exemplo.pt).');
  }
  if (login && !payload.password) return falhaCampo('cwa_pass', 'Escreve a palavra-passe.');
  if (!login) {
    payload.name = val('cwa_name');
    var prob = passProblem(payload.password);
    if (prob) return falhaCampo('cwa_pass', prob);
    if (payload.password !== val('cwa_pass2')) return falhaCampo('cwa_pass2', 'As palavras-passe não coincidem.');
    var chk = document.getElementById('cwa_terms');
    if (!chk || !chk.checked) {
      errEl.textContent = 'Tens de aceitar os Termos e a Política de Privacidade para criar a conta.';
      return;
    }
    payload.terms = L.version;
  }
  /* numa rede lenta não acontecia nada visível: o segundo toque disparava
     um segundo pedido */
  var b = document.querySelector('button[data-click="CW.submitAuth()"]');
  if (b) { b.disabled = true; b._rotulo = b.textContent; b.textContent = login ? 'A entrar…' : 'A criar a conta…'; }
  var repor = function () { if (b) { b.disabled = false; b.textContent = b._rotulo; } };
  api('POST', login ? '/api/auth/login' : '/api/auth/register', payload)
    .then(function (u) {
      /* este é o único sítio que sabe que a conta acabou de nascer: as
         boas-vindas ficam por ver neste aparelho (apresentacao.js:aprContaNova),
         antes de o finishLogin pintar a app */
      if (!login && u && typeof aprContaNova === 'function') aprContaNova(u.id);
      finishLogin(u);
    })
    .catch(function (e) { repor(); errEl.textContent = e.message || 'Não foi possível entrar.'; });
};

/* Esqueci-me da palavra-passe: pede a ligação por email e, quando a pessoa
   volta com o token no endereço, troca-a aqui mesmo. A resposta do servidor
   é sempre a mesma, exista a conta ou não. Sem email escrito, o campo diz que
   é para lá que vai a ligação (era um prompt() do sistema). O que o servidor
   responde fica escrito no próprio ecrã (#cwa_info): um aviso em baixo
   ficava por trás do ecrã de entrada, que está por cima de tudo. O erro da
   tentativa de entrar antes desta sai logo: por cima da confirmação, parecia
   que o pedido tinha falhado.
   Recebe: e (opcional) — o evento do clique, para travar a navegação da ligação.
   Devolve: nada — pede a ligação de reposição e diz o resultado no ecrã. */
CW.esqueci = function (e) {
  if (e) e.preventDefault();
  ['cwa_err', 'cwa_info'].forEach(function (id) {
    var x = document.getElementById(id);
    if (x) x.textContent = '';
  });
  var em = String(val('cwa_email') || '').trim();
  if (!em) return falhaCampo('cwa_email', 'Escreve o email da tua conta: é para lá que vai a ligação.');
  var diz = function (t) {
    var info = document.getElementById('cwa_info');
    if (info) info.textContent = t; else toast(t);
  };
  api('POST', '/api/auth/repor', { email: em })
    .then(function (r) { diz(r.msg || 'Se esse email tiver conta, recebes lá uma ligação.'); })
    .catch(function () { diz('Não foi possível pedir a ligação. Tenta daqui a pouco.'); });
};

/* No ambiente de dev, numa conta de teste, a marca do topo dá lugar a um
   seletor: as contas de teste DESTE dev, trocáveis a um toque, mais a opção
   de criar uma extra. A cache local não se mistura — o sync deteta a troca
   de dono (LS_OWNER) e substitui tudo pelo estado da conta nova. É um fluxo
   de teste: pede o token da conta nova com o X-Rendorium-Token (o servidor
   só o devolve fora de produção) e guarda-o, porque troca a sessão sem que o
   cookie seja o dela; o arranque seguinte larga-o se o cookie servir
   (nucleo.js:largarTokenAntigo). */
(function () {
  var u = CW.user;
  if (!u || !/@teste\.rendorium\.com$/.test(u.email || '')) return;
  if (!/^dev\.rendorium\.com$|^gestor-imobiliario-dev\.|^localhost$|^127\./.test(location.hostname)) return;
  var sessao = u.token ? { Authorization: 'Bearer ' + u.token } : {};   // sem token, vale o cookie
  fetch('/api/teste/contas', { headers: sessao, credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.contas || !d.contas.length) return;
      var brand = document.querySelector('.brand');
      if (!brand) return;
      /* o menu de escolha da própria app (sel), não o <select> do sistema —
         que destoava aqui tanto como destoava nos formulários */
      if (typeof window.sel !== 'function') return;
      var atual = d.contas.find(function (c) { return c.atual; }) || d.contas[0];
      var rotulo = function (ct) { return 'Teste ' + ct.email.split('@')[0].replace('teste-', '#'); };
      var opcoes = d.contas.map(function (ct) { return { v: ct.id, label: rotulo(ct) }; });
      opcoes.push({ div: true }, { v: '+nova', label: 'Nova conta de teste' });
      /* vai como função para o sel(): um window.x posto aqui, depois do
         arranque, fica fora da lista dos nomes da app (eventos.js) */
      var cwTrocaConta = function () {
        var inp = document.getElementById('cwContas');
        var v = inp && inp.value;
        if (!v || v === atual.id || window._cwTroca) return;
        window._cwTroca = true;
        var alvo = v === '+nova' ? ['/api/teste/nova', {}] : ['/api/teste/trocar', { para: v }];
        fetch(alvo[0], {
          method: 'POST',
          headers: Object.assign({ 'Content-Type': 'application/json', 'X-Rendorium-Token': '1' }, sessao),
          body: JSON.stringify(alvo[1]),
          credentials: 'same-origin',
        })
          .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('troca recusada')); })
          .then(function (n) {
            var nova = { id: n.id, email: n.email, name: n.name };
            if (n.token) nova.token = n.token;
            try { localStorage.setItem(LS_USER, JSON.stringify(nova)); } catch (e) {}
            location.reload();
          })
          .catch(function () {
            window._cwTroca = false;
            if (inp) inp.value = atual.id;
            var lab = document.getElementById('lab_cwContas');
            if (lab) lab.textContent = rotulo(atual);
            toast('Não deu para trocar de conta.');
          });
      };
      brand.innerHTML = '<div class="u-fx-1 u-minw-0">' +
        window.sel('cwContas', atual.id, opcoes, cwTrocaConta, 'dados') + '</div>';
    })
    .catch(function () { /* sem seletor, fica a marca */ });
})();

/* Quem é a sessão que uma ligação de entrada traz: o /api/me com o token
   (só ele, sem o cookie, para um token que já não vale não cair na sessão
   do cookie) ou só com o cookie (a volta do /t/entrar).
   Recebe: token — os 64 hex do ?entrar=, ou null para perguntar pelo cookie.
   Devolve: Promise com {id, email, name}, ou null quando não há sessão;
   rejeita sem rede. */
function quemEntraPelaLigacao(token) {
  var op = token
    ? { headers: { Authorization: 'Bearer ' + token }, credentials: 'omit', cache: 'no-store' }
    : { credentials: 'same-origin', cache: 'no-store' };
  return fetch('/api/me', op).then(function (r) { return r.ok ? r.json() : null; });
}

/* O ambiente deste servidor, como o /api/auth/config o diz (e fica em
   authCfg para o ecrã de entrada não o pedir outra vez). Sem resposta ou
   sem o ambiente na resposta (a porta do dev a quem não tem sessão) vale
   'producao': é o lado seguro, como o CW.ambiente (guia.js).
   Recebe: nada.
   Devolve: Promise com o nome do ambiente ('producao', 'dev', 'percurso', …);
   nunca rejeita. */
function ambienteDaLigacao() {
  return fetch('/api/auth/config', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (c) {
      if (c && authCfg === undefined) authCfg = c;
      return c && typeof c.ambiente === 'string' && c.ambiente ? c.ambiente : 'producao';
    })
    .catch(function () { return 'producao'; });
}

/* Antes de trocar a sessão aberta pela de uma ligação: «Entrar como
   <email>?», na janela de confirmação da casa. Uma ligação destas pode vir
   de outra pessoa, e o que se adiciona depois vai para a conta dela; a troca
   não se via (o nome da conta só está nas Definições).
   Recebe: u — a conta da ligação ({email}); aberta — a sessão aberta ({email}).
   Devolve: Promise com true quando a pessoa confirma, false quando fecha a
   janela de outra maneira (Cancelar, o X, o fundo, o voltar). */
function perguntarAntesDeEntrar(u, aberta) {
  return new Promise(function (resolve) {
    var sim = false;
    confirmModal('Entrar como ' + u.email + '?',
      'Estás na conta <b>' + esc(aberta.email || '') + '</b>. Esta ligação abre a app na conta <b>' + esc(u.email) +
      '</b>, e o que adicionares a seguir fica nessa conta. Se não foste tu que pediste esta ligação, cancela.',
      function () { sim = true; resolve(true); });
    /* o confirmModal só chama de volta no sim; o fecho corre nos dois casos
       (no sim, antes da chamada), por isso o não decide-se depois dele */
    var camada = typeof modalTop === 'function' ? modalTop() : null;
    if (camada) camada.aoFechar = function () { setTimeout(function () { if (!sim) resolve(false); }, 0); };
  });
}

/* Guarda no aparelho a sessão que a ligação trouxe e recarrega: a app
   arranca limpa, já nela.
   Recebe: u — {id, email, name}; token — o do ?entrar= (ou null: a sessão
   vive do cookie); exemplo — true para semear os dados de exemplo.
   Devolve: 'trocou'. */
function guardarSessaoDaLigacao(u, token, exemplo) {
  var nova = { id: u.id, email: u.email, name: u.name };
  if (token) nova.token = token;
  try {
    localStorage.setItem(LS_USER, JSON.stringify(nova));
    if (exemplo) sessionStorage.setItem('gi_exemplo', '1');
  } catch (e) {}
  location.reload();
  return 'trocou';
}

/* Entrar por uma ligação no endereço. Há duas:
   · «?entrou=1», a volta da ligação do /test (o 302 do teste.js:rotaTeste),
     que deixou a sessão no cookie e nunca no endereço: a app entra na conta
     desse cookie, que foi o servidor a dar a este browser;
   · «?entrar=<token>», das provas locais: o token vale-se no /api/me e fica
     guardado no aparelho (vive do Bearer até o arranque confirmar que o
     cookie é da mesma conta, nucleo.js:largarTokenAntigo). Com a sessão de
     outra conta aberta, pergunta primeiro (perguntarAntesDeEntrar): uma
     ligação destas mandada por outra pessoa punha a app na conta dela, e o
     que se escrevia ia para lá.
   As duas só existem onde o servidor diz que não é produção
   (ambienteDaLigacao): em produção saem do endereço e não fazem mais nada.
   O endereço fica limpo logo. Com uma sessão aberta, o arranque dela
   espera (CW._arranqueEmEspera, no fim deste ficheiro) até isto decidir: os
   dois /api/me corriam um contra o outro, e o do arranque regravava a
   sessão de antes por cima da nova. Quando nada se troca e o arranque ficou
   à espera, recarrega-se (sem nada no endereço, é o arranque de sempre).
   Recebe: busca — o location.search.
   Devolve: Promise com o que aconteceu ('nada', 'producao', 'trocou',
   'mesma', 'recusou', 'invalida', 'erro'); nunca rejeita. */
function entrarPelaLigacao(busca) {
  busca = String(busca || '');
  var m = /[?&]entrar=([a-f0-9]{64})/.exec(busca);
  var peloCookie = /[?&]entrou=1(?:&|$)/.test(busca);
  if (!m && !peloCookie && !/[?&]entrar=/.test(busca)) return Promise.resolve('nada');
  var token = m ? m[1] : null;
  var exemplo = /[?&]exemplo=1(?:&|$)/.test(busca);
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  if (!token && !peloCookie) return Promise.resolve('nada');
  var aberta = CW.user || null;
  if (aberta) CW._arranqueEmEspera = true;
  return ambienteDaLigacao()
    .then(function (ambiente) {
      // em produção nenhum fluxo emite estas ligações: saem do endereço e mais nada
      if (ambiente === 'producao') return 'producao';
      return quemEntraPelaLigacao(token).then(function (u) {
        if (!u) {
          toast(token ? 'Essa ligação de entrada já não vale.' : 'Não deu para entrar por essa ligação.');
          return 'invalida';
        }
        // a mesma conta, a viver do cookie: não há nada a trocar
        if (aberta && aberta.id === u.id && (token || !aberta.token)) {
          try { if (exemplo) sessionStorage.setItem('gi_exemplo', '1'); } catch (e) {}
          return 'mesma';
        }
        /* o token de outra conta por cima da sessão aberta só com o sim da
           pessoa; o cookie da volta do /t/entrar foi o servidor a dá-lo a
           este browser, e passa sem pergunta */
        if (aberta && token) {
          return perguntarAntesDeEntrar(u, aberta).then(function (sim) {
            return sim ? guardarSessaoDaLigacao(u, token, exemplo) : 'recusou';
          });
        }
        return guardarSessaoDaLigacao(u, token, exemplo);
      });
    })
    .catch(function () {
      toast('Não deu para entrar por essa ligação.');
      return 'erro';
    })
    .then(function (desfecho) {
      if (desfecho !== 'trocou' && CW._arranqueEmEspera) {
        CW._arranqueEmEspera = false;
        location.reload();
      }
      return desfecho;
    });
}
entrarPelaLigacao(location.search);

/* O «Cancelar» da sobreposição da palavra-passe nova: tira o #cwRepor do
   documento. Era o document.getElementById('cwRepor').remove() escrito no
   on…=, e a gramática das ações não tem o document (não é um nome da app).
   Recebe: nada.
   Devolve: nada — tira o #cwRepor do documento. */
function fecharRepor() {
  document.getElementById('cwRepor').remove();
}

/* Os campos da palavra-passe nova, iguais aos do registo (camposDaEntrada):
   o «Mostrar» em cada um e a caixa dos requisitos, que se acendem enquanto se
   escreve (pintarRequisitos).
   Recebe: nada.
   Devolve: o HTML dos campos (texto). */
function camposDeRepor() {
  var campo = function (id, rotulo, extra) {
    return '<div class="ent-pw"><label>' + rotulo + ' <span class="req">*</span>' +
      '<input id="' + id + '" type="password" autocomplete="new-password"' + (extra || '') + '></label>' +
      '<button type="button" class="ent-ver" aria-controls="' + id + '" aria-pressed="false" data-toca="nada" data-click="CW.verPalavraPasse(\'' + id + '\')">Mostrar</button></div>';
  };
  return campo('rp_1', 'Nova palavra-passe', ' aria-describedby="rp_req"') +
    '<div id="rp_req" class="ent-reqs"></div>' +
    campo('rp_2', 'Confirmar palavra-passe') +
    '<p id="rp_err" class="erro-campo" role="alert"></p>';
}

/* Liga os campos da palavra-passe nova: os requisitos seguem o que se
   escreve no primeiro, e o Enter passa do primeiro ao segundo e, no segundo,
   guarda.
   Recebe: nada.
   Devolve: nada — põe os ouvintes nos campos do #cwRepor. */
function ligarCamposDeRepor() {
  var p1 = document.getElementById('rp_1'), p2 = document.getElementById('rp_2');
  if (!p1 || !p2) return;
  pintarRequisitos('', 'rp_req');
  p1.addEventListener('input', function () { pintarRequisitos(p1.value, 'rp_req'); });
  p1.addEventListener('keydown', function (e) { if (e.key === 'Enter') p2.focus(); });
  p2.addEventListener('keydown', function (e) { if (e.key === 'Enter') CW.reporConfirmar(); });
}

(function () {
  var m = /[?&]repor=([a-f0-9]{64})/.exec(location.search);
  if (!m) return;
  CW._reporToken = m[1];
  // o token sai já do endereço: não fica no histórico nem em partilhas
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  /* Uma sobreposição própria, ACIMA do portão de login (z 200): um modal
     normal (z 60) abria por baixo do ecrã de entrada e ninguém o via — a
     ligação do email parecia não fazer nada. O mesmo bug do ecrã de
     atualização, o mesmo remédio. */
  setTimeout(function () {
    var el = document.createElement('div');
    el.id = 'cwRepor';
    el.style.cssText = 'position:fixed;inset:0;z-index:230;background:var(--bg);overflow:auto;overscroll-behavior:contain;' +
      'display:flex;justify-content:center;padding:22px';
    el.innerHTML =
      '<div class="card u-maxw-420px u-w-100pc u-p-24px u-m-auto">' +
      '<div class="title u-fs-18px u-mb-12px">Palavra-passe nova</div>' +
      '<div class="form ent-form">' + camposDeRepor() + '</div>' +
      '<div class="toolbar u-mt-14px u-d-flex u-g-8px u-jc-flex-end">' +
      '<button class="btn" data-toca="camada" data-click="fecharRepor()">Cancelar</button>' +
      '<button class="btn primary" data-toca="dados" data-click="CW.reporConfirmar()">Guardar</button></div></div>';
    document.body.appendChild(el);
    ligarCamposDeRepor();
    try { document.getElementById('rp_1').focus(); } catch (e) {}
  }, 700);
})();

/* ---------------- a confirmação do email ----------------
   Uma conta nova com palavra-passe confirma o email pela ligação que o
   registo lhe manda (worker/src/rotas/auth.js:pedirConfirmacao). Durante 7
   dias a app funciona, com a faixa «Confirma o teu email até dd/mm» e o
   «Reenviar» por cima do conteúdo; passados os 7 dias, o ecrã «Confirma o
   teu email» tapa tudo até a pessoa abrir a ligação — e o servidor recusa o
   resto com 403 email_por_confirmar (worker/src/api.js:portaoDoEmail), que
   também o abre (cloud/nucleo.js:api). Quem diz o estado é o GET /api/me
   (emailConfirmado, confirmarAte), lido no arranque e no finishLogin. */

/* O envelope da faixa e do ecrã do email, no traço dos ícones da casa
   (app/icones.js:ic, que não tem um): 24 de grelha, contorno de 1,8.
   Recebe: s — o tamanho em píxeis.
   Devolve: o SVG (texto). */
function icCarta(s) {
  return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>';
}

/* O dia e o mês de um instante, como se escrevem em Portugal: «05/11».
   Recebe: ms — milissegundos de época.
   Devolve: o texto dd/mm, ou '' sem data. */
function diaDoPrazo(ms) {
  var d = new Date(Number(ms) || 0);
  if (!ms || isNaN(d.getTime())) return '';
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
}

/* Aplica o que o /api/me diz da confirmação do email: confirmado (ou um
   servidor que ainda não o diz), nada; por confirmar dentro dos 7 dias, a
   faixa; passados os 7 dias, o ecrã. Sair do ecrã para a app desbloqueada
   puxa o estado logo, em vez de esperar pelo ciclo dos 30 s.
   Recebe: m — a resposta do GET /api/me ({email, emailConfirmado, confirmarAte}).
   Devolve: nada — mexe na faixa (#faixaEmail) e no ecrã (#cwEmail). */
function pintarEmailPorConfirmar(m) {
  if (!m || !CW.user) return;
  if (m.emailConfirmado !== false) {
    var estavaPreso = !!document.getElementById('cwEmail');
    largarEmailPorConfirmar();
    if (estavaPreso && typeof syncCycle === 'function') { try { syncCycle(); } catch (e) {} }
    if (estavaPreso && typeof avtContaPronta === 'function') avtContaPronta();   // push.js
    return;
  }
  var antes = CW.emailPorConfirmar;
  CW.emailPorConfirmar = {
    ate: Number(m.confirmarAte) || 0, email: String(m.email || CW.user.email || ''),
    // se a conta tem palavra-passe (o «Mudar a palavra-passe» do ecrã); uma resposta sem o campo guarda o que se sabia
    palavra: 'temPalavraPasse' in m ? m.temPalavraPasse === true : (antes ? antes.palavra : null),
  };
  if (CW.emailPorConfirmar.ate && Date.now() > CW.emailPorConfirmar.ate) {
    tirarFaixaDoEmail();
    mostrarPortaoDoEmail();
  } else {
    fecharPortaoDoEmail();
    pintarFaixaDoEmail();
  }
}

/* O servidor recusou um pedido com 403 email_por_confirmar (os 7 dias
   acabaram entretanto, ou o relógio do aparelho não sabe): abre o ecrã.
   Chamada pelo cloud/nucleo.js:api.
   Recebe: nada.
   Devolve: nada — abre o #cwEmail, se ainda não está aberto. */
function emailPorConfirmar() {
  if (!CW.user) return;
  CW.emailPorConfirmar = CW.emailPorConfirmar || { ate: 0, email: String(CW.user.email || ''), palavra: null };
  tirarFaixaDoEmail();
  mostrarPortaoDoEmail();
  if (CW.emailPorConfirmar.palavra == null) saberSeTemPalavra();
}

/* O ecrã abriu por um 403 sem se saber se a conta tem palavra-passe: o GET
   /api/me (que passa o portão) diz temPalavraPasse, e o «Mudar a
   palavra-passe» aparece ou não. Sem resposta, fica só o «Terminar sessão
   nos outros aparelhos».
   Recebe: nada.
   Devolve: nada — acerta CW.emailPorConfirmar.palavra e repinta a secção. */
function saberSeTemPalavra() {
  api('GET', '/api/me').then(function (m) {
    if (!CW.emailPorConfirmar || !m || !('temPalavraPasse' in m)) return;
    CW.emailPorConfirmar.palavra = m.temPalavraPasse === true;
    pintarProtecao();
  }).catch(function () {});
}

/* Tira a faixa e o ecrã do email: o email foi confirmado, ou a sessão
   acabou (cloud/nucleo.js:encerrarSessao).
   Recebe: nada.
   Devolve: nada. */
function largarEmailPorConfirmar() {
  CW.emailPorConfirmar = null;
  tirarFaixaDoEmail();
  fecharPortaoDoEmail();
}

/* A faixa dos 7 dias: discreta, no fluxo da página logo abaixo do cabeçalho
   (a seguir ao #hdrSync), e rola com o conteúdo — não fica por cima da
   navegação, das abas nem da pílula do QA (estilos.css:.faixa-email).
   Recebe: nada (lê CW.emailPorConfirmar).
   Devolve: nada — cria ou atualiza o #faixaEmail. */
function pintarFaixaDoEmail() {
  var info = CW.emailPorConfirmar;
  if (!info) return;
  var el = document.getElementById('faixaEmail');
  if (!el) {
    // abaixo da faixa de incidente (cloud/incidente.js), que fica sempre primeiro
    var ancora = document.getElementById('hdrIncidente') || document.getElementById('hdrSync') || document.querySelector('header.top');
    if (!ancora || !ancora.parentNode) return;
    el = document.createElement('div');
    el.id = 'faixaEmail';
    el.className = 'faixa-email';
    el.setAttribute('role', 'status');
    ancora.parentNode.insertBefore(el, ancora.nextSibling);
  }
  var dia = diaDoPrazo(info.ate);
  el.innerHTML = '<span class="faixa-email-ic">' + icCarta(18) + '</span>' +
    '<p><b>Confirma o teu email' + (dia ? ' até ' + dia : '') + '.</b>' +
    '<span>A ligação foi para ' + esc(info.email) + '.</span></p>' +
    '<button type="button" class="btn faixa-email-btn" data-toca="dados" data-click="CW.reenviarConfirmacao()">Reenviar</button>';
}

/* Tira a faixa dos 7 dias.
   Recebe: nada.
   Devolve: nada. */
function tirarFaixaDoEmail() {
  var el = document.getElementById('faixaEmail');
  if (el) el.remove();
}

/* A secção «proteger a conta» do ecrã do email (KAN-537, decisão do
   Martinho, 2026-12-15: «Os dois botões»): quem desconfia que alguém lhe
   entrou na conta termina as sessões nos outros aparelhos e muda a
   palavra-passe, sem confirmar o email — o servidor deixa as duas passar
   (worker/src/api.js:PASSA_SEM_EMAIL). Uma conta sem palavra-passe (só
   Google, de teste) não tem o segundo botão.
   Recebe: palavra — verdadeiro se a conta tem palavra-passe.
   Devolve: o HTML de dentro da secção (#cweProteger). */
function corpoDeProteger(palavra) {
  return '<p class="email-proteger-txt">Achas que alguém entrou na tua conta? Podes protegê-la já, sem confirmar o email.</p>' +
    '<div class="tg-botoes">' +
    '<button type="button" class="btn" id="cweSessoes" data-toca="camada" data-click="CW.protegerNoPortao(\'sessoes\')">Terminar sessão nos outros aparelhos</button>' +
    (palavra ? '<button type="button" class="btn" id="cwePalavra" data-toca="camada" data-click="CW.protegerNoPortao(\'palavra\')">Mudar a palavra-passe</button>' : '') +
    '</div>';
}

/* Repinta a secção «proteger a conta» do ecrã aberto quando se fica a saber
   se a conta tem palavra-passe (saberSeTemPalavra, ou um /api/me novo).
   Recebe: nada (lê CW.emailPorConfirmar.palavra).
   Devolve: nada — troca o conteúdo do #cweProteger, se mudou. */
function pintarProtecao() {
  var caixa = document.getElementById('cweProteger');
  if (!caixa) return;
  var palavra = !!(CW.emailPorConfirmar && CW.emailPorConfirmar.palavra);
  if (caixa._palavra === palavra) return;
  caixa._palavra = palavra;
  caixa.innerHTML = corpoDeProteger(palavra);
}

/* O ecrã «Confirma o teu email», por cima de toda a app e dos termos
   (estilos.css:.email-portao, z 198), abaixo da entrada: o endereço, o
   «Reenviar o email», o «Já confirmei» (volta a ler o /api/me), o «Sair» e,
   à parte, o proteger a conta (corpoDeProteger). Como os outros portões, o
   que tem a dizer diz-se nele (#cwe_info, #cwe_err): um aviso ficava por
   trás. O foco entra no título.
   Recebe: nada (lê CW.emailPorConfirmar).
   Devolve: nada — cria o #cwEmail, ou só atualiza o endereço e a secção. */
function mostrarPortaoDoEmail() {
  var email = (CW.emailPorConfirmar && CW.emailPorConfirmar.email) || (CW.user && CW.user.email) || '';
  var palavra = !!(CW.emailPorConfirmar && CW.emailPorConfirmar.palavra);
  var el = document.getElementById('cwEmail');
  if (el) {
    var onde = document.getElementById('cweEndereco');
    if (onde) onde.textContent = email;
    pintarProtecao();
    return;
  }
  el = document.createElement('div');
  el.id = 'cwEmail';
  el.className = 'email-portao';
  el.setAttribute('role', 'alertdialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'cweTit');
  el.setAttribute('aria-describedby', 'cweTxt');
  el.innerHTML =
    '<div class="tg-caixa">' +
    '<span class="tg-ic" aria-hidden="true">' + icCarta(28) + '</span>' +
    '<div class="tg-cab"><h1 id="cweTit" tabindex="-1">Confirma o teu email</h1>' +
    '<p id="cweTxt">Passaram os 7 dias para confirmar o email desta conta. Abre a ligação que foi para ' +
    '<b id="cweEndereco" class="email-endereco">' + esc(email) + '</b> e volta aqui.</p></div>' +
    '<p class="email-dica">Não a encontras? Vê a pasta de spam, ou pede outra. Os teus dados continuam guardados.</p>' +
    '<a href="#" class="ent-esqueci email-ajuda" data-toca="camada" data-click="CW.pedirAjudaSemConfirmar(event)">Pedir ajuda</a>' +
    '<div class="tg-botoes">' +
    '<button type="button" class="btn primary" id="cweReenviar" data-toca="dados" data-click="CW.reenviarConfirmacao()">Reenviar o email</button>' +
    '<button type="button" class="btn" id="cweJa" data-toca="dados" data-click="CW.jaConfirmei()">Já confirmei</button>' +
    '<button type="button" class="btn ghost" data-toca="ecra" data-click="CW.sairSemConfirmar()">Sair</button>' +
    '</div>' +
    '<section id="cweProteger" class="email-proteger" aria-label="Proteger a conta">' + corpoDeProteger(palavra) + '</section>' +
    '<p id="cwe_info" class="small email-info" role="status"></p>' +
    '<p id="cwe_err" class="small email-erro" role="alert"></p></div>';
  document.body.appendChild(el);
  var caixa = document.getElementById('cweProteger');
  if (caixa) caixa._palavra = palavra;
  lockScroll(true);
  try { document.getElementById('cweTit').focus({ preventScroll: true }); } catch (e) {}
}

/* Fecha o ecrã do email, se estiver aberto, e destrava o scroll.
   Recebe: nada.
   Devolve: nada. */
function fecharPortaoDoEmail() {
  var el = document.getElementById('cwEmail');
  if (!el) return;
  el.remove();
  lockScroll(false);
}

/* Diz uma frase sobre o email, ou sobre a segurança da conta
   (partilha.js:dizDaConta), onde ela se vê: no ecrã do email, se está
   aberto (um aviso ficava por trás dele), ou num aviso.
   Recebe: frase — o texto; erro (opcional) — verdadeiro para o dizer como erro.
   Devolve: nada. */
function dizDoEmail(frase, erro) {
  var info = document.getElementById('cwe_info'), falhou = document.getElementById('cwe_err');
  if (info && falhou) {
    info.textContent = erro ? '' : frase;
    falhou.textContent = erro ? frase : '';
    return;
  }
  toast(frase);
}

/* O «Reenviar» da faixa e do ecrã: pede uma ligação nova (só com sessão,
   3 por hora; as anteriores deixam de valer). O botão diz que está a enviar
   e não aceita um segundo toque enquanto o pedido anda.
   Recebe: nada.
   Devolve: nada — o resultado diz-se pelo dizDoEmail. */
CW.reenviarConfirmacao = function () {
  var botoes = [].slice.call(document.querySelectorAll('#cweReenviar,.faixa-email-btn'));
  if (botoes.some(function (b) { return b.disabled; })) return;
  botoes.forEach(function (b) { b._rotulo = b.textContent; b.disabled = true; b.textContent = 'A enviar…'; });
  var repoe = function () {
    botoes.forEach(function (b) { b.disabled = false; if (b._rotulo) b.textContent = b._rotulo; });
  };
  api('POST', '/api/me/confirmar/reenviar')
    .then(function (r) {
      repoe();
      if (r && r.emailConfirmado) {
        pintarEmailPorConfirmar({ emailConfirmado: true });
        toast(r.msg || 'O teu email já está confirmado.');
        return;
      }
      dizDoEmail((r && r.msg) || 'Ligação nova enviada.');
    })
    .catch(function (e) {
      repoe();
      dizDoEmail(e.semResposta || !e.status ? 'Sem ligação ao servidor. Tenta daqui a pouco.' : (e.message || 'Não deu para enviar agora.'), true);
    });
};

/* O «Já confirmei» do ecrã: volta a perguntar ao servidor. Confirmado, o
   ecrã sai e a app continua; ainda por confirmar, diz-se no próprio ecrã.
   Recebe: nada.
   Devolve: nada. */
CW.jaConfirmei = function () {
  var b = document.getElementById('cweJa');
  if (b) { if (b.disabled) return; b.disabled = true; }
  api('GET', '/api/me')
    .then(function (m) {
      if (b) b.disabled = false;
      if (m && m.emailConfirmado !== false) {
        pintarEmailPorConfirmar(m);
        toast('Email confirmado.');
        return;
      }
      dizDoEmail('O email ainda não está confirmado. Abre a ligação do email mais recente, ou pede outra.', true);
    })
    .catch(function (e) {
      if (b) b.disabled = false;
      dizDoEmail(e.semResposta || !e.status ? 'Sem ligação ao servidor. Tenta daqui a pouco.' : (e.message || 'Não deu para confirmar agora.'), true);
    });
};

/* Os dois botões do proteger a conta (corpoDeProteger): abrem as janelas de
   sempre das Definições › Segurança — a confirmação do
   cloud/partilha.js:CW.revokeSessions e a janela do
   cloud/partilha.js:CW.passwordModal, que guarda pelo CW.savePassword —, sem
   código à parte. Uma janela vive abaixo do ecrã (70 contra 198): esta leva
   a marca .sobre-email (estilos.css:.modal.sobre-email, 199), e a que abrir
   por cima dela (o «Sair sem guardar?») também, pela ordem no documento. O
   ecrã fica onde está, a tapar a app; ao fechar a janela, o foco volta ao
   botão e o scroll volta a trancar (o closeModal destranca-o sem janelas). O
   desfecho diz-se no próprio ecrã (dizDoEmail).
   Recebe: acao — 'sessoes' ou 'palavra'.
   Devolve: nada. */
CW.protegerNoPortao = function (acao) {
  if (!document.getElementById('cwEmail')) return;
  var abrir = acao === 'palavra' ? CW.passwordModal : acao === 'sessoes' ? CW.revokeSessions : null;
  if (typeof abrir !== 'function') return;
  abrir();
  var camada = modalTop();
  if (!camada || !camada.el) return;
  if (camada.el.classList) camada.el.classList.add('sobre-email');
  // o foco volta ao botão que abriu a janela, mesmo quando o toque não o focou
  var botao = document.getElementById(acao === 'palavra' ? 'cwePalavra' : 'cweSessoes');
  if (botao) camada.gatilho = botao;
  var antesDeFechar = camada.aoFechar;
  camada.aoFechar = function (origem) {
    if (typeof antesDeFechar === 'function') { try { antesDeFechar(origem); } catch (x) {} }
    if (document.getElementById('cwEmail')) lockScroll(true);
  };
};

/* Quantos pedidos de ajuda a conta já tem (o GET /api/tickets passa o
   portão do email), para o «Pedir ajuda» saber se um pedido saiu.
   Recebe: nada.
   Devolve: Promise com o número, ou null quando não se soube. */
function pedidosDaConta() {
  return api('GET', '/api/tickets')
    .then(function (r) { return ((r && r.tickets) || []).length; })
    .catch(function () { return null; });
}

/* O «Pedir ajuda» do ecrã do email (decisão do Martinho, 2026-10-29): abre a
   janela dos pedidos da Ajuda (cloud/ajuda.js:CW.newTicket), que o servidor
   deixa passar mesmo com o email por confirmar (api.js:PASSA_SEM_EMAIL).
   Uma janela vive abaixo do ecrã (70 contra 198), por isso o ecrã sai da
   frente enquanto ela está aberta e volta quando fecha (o aoFechar da
   camada, componentes.js:closeModal) — também pelo «Sair sem guardar», que
   abre por cima dela e a fecha. Um pedido que saiu diz-se no próprio ecrã:
   o aviso do envio ficava por trás dele.
   Recebe: e (opcional) — o evento do clique, para travar a navegação da ligação.
   Devolve: nada. */
CW.pedirAjudaSemConfirmar = function (e) {
  if (e && e.preventDefault) e.preventDefault();
  var portao = document.getElementById('cwEmail');
  if (!portao || typeof CW.newTicket !== 'function') return;
  var antes = pedidosDaConta();
  portao.style.display = 'none';   // o [hidden] não ganha ao display:flex da classe
  lockScroll(false);
  CW.newTicket('problema');
  var camada = modalTop();
  var volta = function () {
    var p = document.getElementById('cwEmail');
    if (!p) return;   // o email confirmou-se entretanto, ou a sessão acabou
    p.style.display = '';
    lockScroll(true);
    var ligacao = p.querySelector('.email-ajuda');
    try { if (ligacao) ligacao.focus({ preventScroll: true }); } catch (x) {}
    Promise.all([antes, pedidosDaConta()]).then(function (n) {
      if (n[0] != null && n[1] != null && n[1] > n[0]) dizDoEmail('Pedido enviado. A resposta chega por email.');
    });
  };
  if (!camada) { volta(); return; }
  var antesDeFechar = camada.aoFechar;
  camada.aoFechar = function (origem) {
    if (typeof antesDeFechar === 'function') { try { antesDeFechar(origem); } catch (x) {} }
    // o sendTicket fecha a janela e só depois conta o pedido: volta-se no passo seguinte
    setTimeout(volta, 0);
  };
};

/* O «Sair» do ecrã do email: termina a sessão sem a janela de confirmação
   do CW.logout, que abria por baixo do ecrã. Os dados ficam na conta.
   Recebe: nada.
   Devolve: nada — volta à entrada (nucleo.js:encerrarSessao, que tira o ecrã). */
CW.sairSemConfirmar = function () {
  encerrarSessao({ avisarServidor: true });
};

/* Diz o desfecho da ligação ?confirmar=: com sessão, relê o /api/me (a
   faixa ou o ecrã saem) e diz-se no sítio que se vê; sem sessão, escreve-se
   no ecrã de entrada (#cwa_info, #cwa_err), que pode ainda estar a nascer.
   Um 410 numa conta que já está confirmada não é um erro para quem o lê.
   Recebe: frase — o texto; erro — verdadeiro quando a ligação não serviu;
   tentativas (opcional) — quantas vezes ainda espera pelo ecrã de entrada.
   Devolve: nada. */
function chegadaDoEmail(frase, erro, tentativas) {
  if (CW.user) {
    api('GET', '/api/me').then(function (m) {
      if (erro && m && m.emailConfirmado !== false) { frase = 'O teu email já está confirmado.'; erro = false; }
      pintarEmailPorConfirmar(m);
      dizDoEmail(frase, erro);
    }).catch(function () { dizDoEmail(frase, erro); });
    return;
  }
  var alvo = document.getElementById(erro ? 'cwa_err' : 'cwa_info');
  if (alvo) { alvo.textContent = erro ? frase : frase + ' Entra para continuares.'; return; }
  var n = tentativas == null ? 10 : tentativas;
  if (n > 0) setTimeout(function () { chegadaDoEmail(frase, erro, n - 1); }, 300);
}

/* A chegada pela ligação do email (?confirmar=<64 hex>): a ligação sai já
   da barra de endereço (não fica no histórico nem em partilhas) e o token
   vai ao servidor, com ou sem sessão aberta neste aparelho. */
(function () {
  var m = /[?&]confirmar=([a-f0-9]{64})/.exec(location.search);
  if (!m) return;
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  api('POST', '/api/auth/confirmar', { t: m[1] })
    .then(function () { chegadaDoEmail('Email confirmado.', false); })
    .catch(function (e) {
      chegadaDoEmail(e.semResposta || !e.status ? 'Sem ligação ao servidor. Abre a ligação do email outra vez daqui a pouco.'
        : (e.message || 'Essa ligação não serviu.'), true);
    });
})();

/* ---------------- «Não fui eu» (?nao-fui-eu=<64 hex>, KAN-394) ----------------
   O segundo botão do email de confirmar, para quem recebeu o email de uma
   conta que não criou. Abre um ecrã por cima de tudo, com ou sem sessão neste
   aparelho, que diz de que email é a conta e o que vai acontecer; a conta só
   se apaga com o toque em «Apagar a conta». Abrir a ligação só pergunta ao
   servidor (worker/src/rotas/auth.js:situacaoDoNaoFuiEu), que não mexe em
   nada: há leitores de email que abrem sozinhos todas as ligações. */

/* O título de cada desfecho em que a ligação já não apaga a conta, pelo código
   que o servidor manda no campo erro (worker/src/rotas/auth.js:NAO_FUI_EU). A
   frase por baixo é a do servidor. */
var NAO_FUI_EU = {
  nao_fui_eu_confirmado: 'O email desta conta já está confirmado',
  nao_fui_eu_apagada: 'Esta conta já foi apagada',
  nao_fui_eu_substituida: 'Há um email mais recente',
  nao_fui_eu_velha: 'Esta ligação já não serve',
};

/* O miolo do ecrã «Não fui eu»: o título, as frases e os botões de cada passo.
   Recebe: passo — 'espera' (a perguntar ao servidor), 'pergunta', 'apagada',
   ou 'fim' (a ligação não serve, ou o pedido falhou); o — { email (nos dois do
   meio), titulo e frase (no fim), outra (verdadeiro quando vale a pena
   tentar outra vez) }.
   Devolve: o HTML (texto). */
function corpoDoNaoFuiEu(passo, o) {
  o = o || {};
  var abrir = '<button type="button" class="btn" data-toca="ecra" data-click="CW.fecharNaoFuiEu()">Abrir o Rendorium</button>';
  var email = '<b class="email-endereco">' + esc(o.email || '') + '</b>';
  var c = passo === 'espera'
    ? { titulo: 'Não criaste esta conta?', texto: 'A verificar a ligação…' }
    : passo === 'pergunta'
      ? { titulo: 'Não criaste esta conta?',
        texto: 'Alguém criou uma conta no Rendorium com o teu email, ' + email + '. Se não foste tu, podes apagá-la já.',
        dica: 'A conta é apagada com tudo o que lá estiver, e quem a criou deixa de conseguir entrar. Não há volta atrás.',
        botoes: '<button type="button" class="btn danger" id="cwnApagar" data-toca="dados" data-risco="destroi" data-click="CW.apagarNaoFuiEu()">Apagar a conta</button>' +
          '<button type="button" class="btn" id="cwnManter" data-toca="ecra" data-click="CW.fecharNaoFuiEu()">Fui eu, manter a conta</button>' }
      : passo === 'apagada'
        ? { titulo: 'Conta apagada',
          texto: 'A conta com o email ' + email + ' foi apagada. Quem a criou já não consegue entrar.',
          dica: 'Não precisas de fazer mais nada. Podes fechar esta página.', botoes: abrir }
        : { titulo: o.titulo || 'Não foi possível abrir a ligação', texto: esc(o.frase || ''),
          botoes: (o.outra ? '<button type="button" class="btn primary" data-toca="dados" data-click="CW.verNaoFuiEu()">Tentar outra vez</button>' : '') + abrir };
  return '<div class="tg-caixa">' +
    '<span class="tg-ic" aria-hidden="true">' + (passo === 'apagada' ? ic('check', 28) : icCarta(28)) + '</span>' +
    '<div class="tg-cab"><h1 id="cwnTit" tabindex="-1">' + c.titulo + '</h1><p id="cwnTxt">' + c.texto + '</p></div>' +
    (c.dica ? '<p class="email-dica">' + c.dica + '</p>' : '') +
    (c.botoes ? '<div class="tg-botoes">' + c.botoes + '</div>' : '') +
    '<p id="cwn_err" class="small email-erro" role="alert"></p></div>';
}

/* Pinta um passo do ecrã «Não fui eu», e cria-o se ainda não existe: o portão
   do email (estilos.css:.email-portao) por cima da entrada, como a palavra-passe
   nova (z 230). O foco vai para o título, para o leitor de ecrã o dizer.
   Recebe: passo e o — os do corpoDoNaoFuiEu.
   Devolve: nada. */
function pintarNaoFuiEu(passo, o) {
  var el = document.getElementById('cwNaoFuiEu');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cwNaoFuiEu';
    el.className = 'email-portao';
    el.style.zIndex = '230';
    el.setAttribute('role', 'alertdialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'cwnTit');
    el.setAttribute('aria-describedby', 'cwnTxt');
    document.body.appendChild(el);
    lockScroll(true);
  }
  el.innerHTML = corpoDoNaoFuiEu(passo, o);
  var tit = document.getElementById('cwnTit');
  if (tit) { tit.style.outline = 'none'; try { tit.focus({ preventScroll: true }); } catch (e) {} }
}

/* O que se mostra quando o servidor recusa a ligação, ou o pedido não chega lá.
   Recebe: e — o erro do api (status, erro, message).
   Devolve: { titulo, frase, outra } para o passo 'fim'. */
function fimDoNaoFuiEu(e) {
  if (!e || e.semResposta || !e.status) return { titulo: 'Sem ligação ao servidor', frase: 'Vê se tens internet e tenta outra vez.', outra: true };
  return { titulo: NAO_FUI_EU[e.erro] || '', frase: e.message || '', outra: e.status === 429 || e.status >= 500 };
}

/* Pergunta ao servidor o que a ligação «Não fui eu» pode fazer e mostra-o. Não
   apaga nada. É também o «Tentar outra vez».
   Recebe: nada (lê CW._naoFuiEu.t, a chave da ligação).
   Devolve: nada. */
CW.verNaoFuiEu = function () {
  if (!CW._naoFuiEu) return;
  pintarNaoFuiEu('espera');
  api('POST', '/api/auth/nao-fui-eu', { t: CW._naoFuiEu.t })
    .then(function (r) { CW._naoFuiEu.email = String((r && r.email) || ''); pintarNaoFuiEu('pergunta', CW._naoFuiEu); })
    .catch(function (e) { pintarNaoFuiEu('fim', fimDoNaoFuiEu(e)); });
};

/* O «Apagar a conta» do ecrã «Não fui eu». Enquanto o pedido anda, os botões
   ficam desligados. Se a sessão deste aparelho era a dessa conta, acaba aqui
   também, com os dados dela (nucleo.js:encerrarSessao); a de outra conta fica
   como está. Uma falha passageira diz-se por baixo dos botões, para se poder
   tocar outra vez.
   Recebe: nada (lê CW._naoFuiEu).
   Devolve: nada. */
CW.apagarNaoFuiEu = function () {
  var n = CW._naoFuiEu;
  var b = document.getElementById('cwnApagar'), manter = document.getElementById('cwnManter'), falhou = document.getElementById('cwn_err');
  if (!n || !b || b.disabled) return;
  b.disabled = true;
  if (manter) manter.disabled = true;
  b.textContent = 'A apagar…';
  if (falhou) falhou.textContent = '';
  api('POST', '/api/auth/nao-fui-eu/apagar', { t: n.t })
    .then(function () {
      if (CW.user && String(CW.user.email || '').toLowerCase() === n.email.toLowerCase()) encerrarSessao({ apagarDados: true });
      pintarNaoFuiEu('apagada', n);
    })
    .catch(function (e) {
      var fim = fimDoNaoFuiEu(e);
      if (!fim.outra) { pintarNaoFuiEu('fim', fim); return; }
      b.disabled = false;
      if (manter) manter.disabled = false;
      b.textContent = 'Apagar a conta';
      if (falhou) falhou.textContent = (e && e.status ? '' : 'Sem ligação ao servidor. ') + fim.frase;
    });
};

/* Sai do ecrã «Não fui eu» para a app: abre-a de novo, já sem a ligação no
   endereço, e fica o que este aparelho tiver (a entrada, ou a conta aberta).
   Recebe: nada.
   Devolve: nada. */
CW.fecharNaoFuiEu = function () {
  CW._naoFuiEu = null;
  location.reload();
};

/* A chegada pela ligação: a chave sai já da barra de endereço, para não ficar
   no histórico nem em partilhas, e o ecrã abre. */
(function () {
  var m = /[?&]nao-fui-eu=([^&]*)/.exec(location.search);
  if (!m) return;
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  CW._naoFuiEu = { t: m[1], email: '' };
  CW.verNaoFuiEu();
})();

/* ---------------- aterragem: ?convite=<token>, ?ligar=<token> e ?grupo=<token> ----------------
   A ligação de convite (uso único, com cargo), a ligação de partilha
   (permanente) e a ligação de um grupo partilhado (multi-uso, 7 dias) chegam
   pelo endereço. O token sai já do URL e fica em sessionStorage ('gi_convite'
   / 'gi_ligar' / 'gi_grupo'); o GET de pré-visualização não altera nada — só
   o «Aceitar», o «Enviar pedido» ou o «Pedir para entrar» (POST, com sessão)
   agem. Sem sessão, o ecrã de entrada diz porquê e o resgate acontece depois
   de finishLogin; com sessão, no arranque, mal os avisos de entrada saiam. */

// Lê o endereço à procura de um token de convite, de partilha ou de grupo
// (64 hex), com o parseConvite de web/app/acessos.js.
// Recebe: search — o location.search.
// Devolve: {tipo:'convite'|'ligar'|'grupo', token} ou null.
function chegadaNoEndereco(search) {
  return parseConvite(search) || null;
}

// A chave do sessionStorage onde o token de cada tipo de chegada espera.
// Recebe: tipo — 'convite', 'ligar' ou 'grupo'.
// Devolve: a chave (texto).
function chaveDaChegada(tipo) {
  return tipo === 'ligar' ? 'gi_ligar' : tipo === 'grupo' ? 'gi_grupo' : 'gi_convite';
}

// O que ficou guardado nesta sessão do browser à espera de resgate.
// Devolve: {tipo, token} ou null.
function chegadaGuardada() {
  try {
    var c = sessionStorage.getItem('gi_convite');
    if (c) return { tipo: 'convite', token: c };
    var l = sessionStorage.getItem('gi_ligar');
    if (l) return { tipo: 'ligar', token: l };
    var g = sessionStorage.getItem('gi_grupo');
    if (g) return { tipo: 'grupo', token: g };
  } catch (e) {}
  return null;
}

// Esquece o token guardado de um tipo (depois de agir, ou de «Agora não»).
// Recebe: tipo — 'convite', 'ligar' ou 'grupo'.
// Devolve: nada — limpa o sessionStorage.
function esquecerChegada(tipo) {
  try { sessionStorage.removeItem(chaveDaChegada(tipo)); } catch (e) {}
}

// A pré-visualização de uma ligação (GET público): quem convida, o cargo, os
// imóveis — num grupo, o nome, o dono, os imóveis e quantos membros tem.
// Recebe: ch — {tipo, token}.
// Devolve: Promise com a resposta do servidor ({ownerName, roleName, perms, houses…}).
function preverChegada(ch) {
  var rota = ch.tipo === 'ligar' ? '/api/ligar/' : ch.tipo === 'grupo' ? '/api/grupo/' : '/api/convite/';
  return api('GET', rota + encodeURIComponent(ch.token));
}

// A pré-visualização guardada da chegada de um tipo, para a frase do ecrã
// de entrada quando se sai com «Não sou eu».
// Recebe: tipo — 'convite', 'ligar' ou 'grupo'.
// Devolve: a pré-visualização ({ownerName, …}), ou null.
function prevDaChegada(tipo) {
  return (tipo === 'ligar' ? CW._ligarPrev : tipo === 'grupo' ? CW._grupoPrev : CW._convitePrev) || null;
}

// A frase para o ecrã de entrada, a partir da pré-visualização.
// Recebe: ch — {tipo, token}; prev — a resposta da pré-visualização (pode vir null).
// Devolve: o texto da nota.
function fraseDaChegada(ch, prev) {
  if (ch.tipo === 'ligar') {
    return (prev && prev.ownerName ? prev.ownerName + ' pede que partilhes imóveis com ele. ' : '') +
      'Entra ou cria conta para responderes.';
  }
  if (ch.tipo === 'grupo') {
    // entrar num grupo é um pedido: o dono aceita (cloud/grupos.js:CW.entrarNoGrupo)
    if (!prev) return 'Entra ou cria conta para pedires para entrar.';
    var n = (prev.houses || []).length;
    return (prev.ownerName || 'Alguém') + ' convida-te para o grupo «' + (prev.name || 'sem nome') + '» (' +
      (n === 1 ? '1 imóvel' : n + ' imóveis') + '). Entra ou cria conta para pedires para entrar.';
  }
  if (!prev) return 'Entra ou cria conta para aceitares o convite.';
  var casas = nomesPorExtenso(prev.houses);
  return (prev.ownerName || 'Alguém') + ' convida-te para colaborar' + (prev.roleName ? ' como ' + prev.roleName : '') +
    (casas ? ' em ' + casas : '') + '. Entra ou cria conta para aceitares o convite.';
}

// Os nomes dos imóveis de uma ligação numa frase: «A», «A e B», «A, B e C».
// Recebe: casas — os imóveis da pré-visualização ([{name}]).
// Devolve: o texto (sem escapar), ou '' sem nomes.
function nomesPorExtenso(casas) {
  var n = (casas || []).map(function (h) { return h && h.name; }).filter(Boolean);
  return n.length < 2 ? (n[0] || '') : n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1];
}

(function () {
  var ch = chegadaNoEndereco(location.search);
  if (!ch) return;
  // o token sai já do endereço: não fica no histórico nem em partilhas
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  try { sessionStorage.setItem(chaveDaChegada(ch.tipo), ch.token); } catch (e) {}
  if (CW.user) return;   // com sessão, o arranque resgata
  CW._chegadaMsg = fraseDaChegada(ch, null);
  preverChegada(ch).then(function (prev) {
    CW._chegadaMsg = fraseDaChegada(ch, prev);
    CW._chegadaPrev = prev || null;
    pintarNotaDaChegada();   // a nota do ecrã aberto: o avatar de quem convida e a frase
  }).catch(function (e) {
    /* ligação que não serve: diz-se já, e não se volta a perguntar. Mudar só
       o texto da nota deixava o resto a prometer o convite (o «Entrar e ver o
       convite», a faixa, o avatar), e trocar de separador apagava o erro: o
       ecrã aberto redesenha-se com ele (showAuth lê o CW._chegadaErro), e um
       ecrã que ainda não abriu mostra-o quando abrir — chamar o showAuth
       daqui abria a entrada antes de o arranque a decidir. */
    esquecerChegada(ch.tipo);
    CW._chegadaMsg = ''; CW._chegadaPrev = null;
    CW._chegadaErro = e.message || 'Essa ligação não serve.';
    if (authEl && authEl.style.display !== 'none') showAuth();
  });
})();

// «Não sou eu»: sai da conta e volta ao ecrã de entrada, sem esquecer a
// ligação — quem entrar a seguir é que responde. Quem toca não é a pessoa da
// conta: os dados dela saem deste aparelho (nucleo.js:encerrarSessao com
// apagarDados), a não ser que haja alguma coisa por enviar
// (nucleo.js:porEnviarAoSair) — essa não se perde sem a dona a ver, e o
// finishLogin larga a base quando entrar outra conta.
// Recebe: e (opcional) — o evento do clique, para travar a navegação.
// Devolve: nada — termina a sessão e mostra o ecrã de entrada.
CW.naoSouEu = function (e) {
  if (e && e.preventDefault) e.preventDefault();
  // a frase da ligação guardada é a nota do ecrã de entrada (showAuth sem mensagem)
  var ch = chegadaGuardada();
  CW._chegadaMsg = ch ? fraseDaChegada(ch, prevDaChegada(ch.tipo)) : '';
  CW._chegadaPrev = ch ? prevDaChegada(ch.tipo) : null;
  encerrarSessao({ avisarServidor: true, outraPessoa: true, apagarDados: !porEnviarAoSair().total });
};

// «Agora não»: fecha o modal e esquece a ligação nesta sessão (a ligação em
// si continua a valer — basta abri-la outra vez).
// Recebe: tipo — 'convite', 'ligar' ou 'grupo'.
// Devolve: nada — fecha e limpa.
CW.chegadaDepois = function (tipo) {
  esquecerChegada(tipo);
  CW._convitePrev = null; CW._ligarPrev = null; CW._grupoPrev = null;
  closeAllModals();
};

// Lê as caixas do modal da ligação de partilha e envia o pedido.
// Recebe: token — o token da ligação.
// Devolve: nada — o CW.pedirPartilha trata do resto.
CW.enviarPedido = function (token) {
  var ids = (db.properties || []).filter(function (p) {
    var e = document.getElementById('cw_lig_h_' + p.id);
    return e && e.checked;
  }).map(function (p) { return p.id; });
  CW.pedirPartilha(token, ids);
};

// A linha «Entras como <email>» com o «Não sou eu», para os modais da chegada.
// Recebe: nada (lê CW.user).
// Devolve: o HTML (texto).
function entrasComo() {
  return '<p class="small cv-quem">Entras como <b>' + esc(CW.user.email || CW.user.name || '') + '</b> · ' +
    '<a href="#" data-toca="ecra" data-click="CW.naoSouEu(event)">Não sou eu</a></p>';
}

/* Os imóveis de uma ligação em mosaicos (o canvas M-ConviteAceitar): a capa
   de cada um (a cor estável do imóvel, lista-imoveis.js:imvMosaico, quando
   o serviço dos Imóveis está carregado) e o nome por baixo.
   Recebe: casas — os imóveis da pré-visualização ([{id, name}]).
   Devolve: o HTML dos mosaicos (texto), ou '' sem imóveis. */
function casasDaChegada(casas) {
  if (!casas || !casas.length) return '';
  return '<div class="cv-casas">' + casas.map(function (h) {
    var cor = typeof imvMosaico === 'function' ? imvMosaico(h) : 'mosaico-t0';
    return '<div class="cv-casa"><div class="cv-capa mosaico ' + cor + '" aria-hidden="true"></div><b>' + esc(h.name || 'Sem nome') + '</b></div>';
  }).join('') + '</div>';
}

// O modal do convite (o canvas M-ConviteAceitar): quem convida e para quantos
// imóveis, com que cargo e o que isso não dá, os imóveis em mosaicos, o que
// vai poder fazer (um visto por permissão do cargo, e o cadeado no que fica
// com os donos), quem está a entrar, e «Agora não» / «Aceitar convite». Só o
// Aceitar gasta a ligação.
// Recebe: token — o token; prev — a pré-visualização do servidor.
// Devolve: nada — abre o modal.
function modalConvite(token, prev) {
  CW._convitePrev = prev;
  var n = (prev.houses || []).length;
  // os rótulos são do serviço Colaboradores (colaboradores.js); desligado, o convite não se aceita e o «Vais poder» sai
  var pode = servicoLigado('colaboradores') ? permsFechadas(prev.perms || []).map(rotuloDe) : [];
  openModal('Convite para colaborar',
    '<div class="cv">' +
    '<p class="disp cv-tit">' + esc(prev.ownerName || 'Alguém') + ' convida-te para ajudar a gerir ' +
      (n === 1 ? '1 imóvel' : n ? n + ' imóveis' : 'os seus imóveis') + '.</p>' +
    '<p class="small">Com o cargo <b>' + esc(prev.roleName || 'colaborador') + '</b>. Não entras na compropriedade: nem nas quotas nem nas contas entre donos.</p>' +
    casasDaChegada(prev.houses) +
    (pode.length
      ? '<section class="cv-pode" aria-labelledby="cvPode"><p class="lbl" id="cvPode">O que vais poder fazer</p><ul>' +
        pode.map(function (t) { return '<li>' + ic('check', 18) + '<span>' + esc(t) + '</span></li>'; }).join('') +
        '<li class="cv-nao">' + ic('lock', 18) + '<span>As quotas e as contas entre donos ficam com os donos</span></li></ul></section>'
      : '') +
    '<p class="small">Podes sair quando quiseres, em Casas → Pessoas → Colaboradores.</p>' +
    entrasComo() + '</div>',
    '<button class="btn" data-toca="camada" data-click="CW.chegadaDepois(\'convite\')">Agora não</button>' +
    '<button class="btn primary" data-toca="dados" data-click="CW.aceitarConvite(\'' + jsq(token) + '\')">Aceitar convite</button>');
}

// O modal da ligação de partilha: quem pede, as caixas dos meus imóveis, e
// «Enviar pedido» / «Agora não». Cada imóvel marcado vira um pedido pendente.
// Recebe: token — o token; prev — a pré-visualização ({ownerName}).
// Devolve: nada — abre o modal.
function modalLigar(token, prev) {
  CW._ligarPrev = prev;
  var dono = esc(prev.ownerName || 'Alguém');
  var meus = (db.properties || []).filter(function (p) { return cwMinha(p); });
  var caixas = meus.length
    ? '<div><div class="flabel">Escolhe quais</div><div class="list u-g-7px">' + meus.map(function (p) {
        return '<label class="check"><input type="checkbox" id="cw_lig_h_' + p.id + '"><span class="u-minw-0"><b>' + esc(p.name || 'Sem nome') + '</b>' +
          (p.address ? ' <span class="small">' + esc(p.address) + '</span>' : '') + '</span></label>';
      }).join('') + '</div></div>'
    : '<div class="hint">Ainda não tens imóveis para partilhar — adiciona um primeiro e volta a abrir a ligação.</div>';
  openModal('Pedido de partilha',
    '<div class="cv"><p class="disp cv-tit">' + dono + ' pede que partilhes imóveis com ele.</p>' +
    '<p class="small">' + dono + ' passa a ver e a gerir os imóveis que escolheres: contratos, movimentos e pessoas. Cada pedido fica à espera que ele aceite.</p>' +
    '<div class="form">' + caixas + '</div>' +
    entrasComo() + '</div>',
    '<button class="btn" data-toca="camada" data-click="CW.chegadaDepois(\'ligar\')">Agora não</button>' +
    (meus.length ? '<button class="btn primary" data-toca="dados" data-click="CW.enviarPedido(\'' + jsq(token) + '\')">Enviar pedido</button>' : ''));
}

/* O modal da ligação de um grupo partilhado (a família do convite,
   M-ConviteAceitar): quem convida e para que grupo, os imóveis que já lá
   estão em mosaicos, o que entrar implica — é um pedido, que o dono tem de
   aceitar; depois, comproprietário deles todos, e os que a pessoa adicionar
   ficam partilhados — e «Pedir para entrar» / «Agora não». Só o Pedir
   (POST, cloud/grupos.js:CW.entrarNoGrupo) age.
   Recebe: token — o token; prev — a pré-visualização ({name, ownerName, houses, members}).
   Devolve: nada — abre o modal. */
function modalGrupo(token, prev) {
  CW._grupoPrev = prev;
  var dono = esc(prev.ownerName || 'Alguém');
  var casas = casasDaChegada(prev.houses);
  var membros = Number(prev.members) || 0;
  openModal('Grupo de ' + (prev.ownerName || ''),
    '<div class="cv">' +
    '<p class="cv-frase"><b>' + dono + '</b> convida-te para o grupo <b>«' + esc(prev.name || 'sem nome') + '»</b>' +
    (membros ? ' (' + membros + (membros === 1 ? ' pessoa' : ' pessoas') + ')' : '') + '.</p>' +
    (casas ? '<p class="lbl">Imóveis no grupo</p>' + casas
      : '<p class="small">O grupo ainda não tem imóveis — os que os membros adicionarem passam a ser partilhados contigo.</p>') +
    '<p class="small">Ao pedires para entrar, <b>' + dono + '</b> tem de aceitar. Depois passas a ver e a gerir ' +
    (casas ? 'estes imóveis' : 'os imóveis do grupo') + ': contratos, movimentos e pessoas. ' +
    'Os imóveis que adicionares ao grupo ficam partilhados com todos os membros. Podes sair quando quiseres, em Casas → Grupos. ' +
    'Quem criou cada imóvel passa a ver o teu perfil (NIF, Cartão de Cidadão e morada fiscal), que entra nos contratos.</p>' +
    entrasComo() + '</div>',
    '<button class="btn" data-toca="camada" data-click="CW.chegadaDepois(\'grupo\')">Agora não</button>' +
    '<button class="btn primary" data-toca="dados" data-click="CW.entrarNoGrupo(\'' + jsq(token) + '\')">Pedir para entrar</button>');
}

/* Resgata a ligação guardada, com sessão: espera que os avisos de entrada
   (aviso inicial, termos, atualização) e a janela de uma apresentação saiam
   do ecrã, pede a pré-visualização e abre o modal certo. Uma ligação que já
   não serve diz-o e esquece-se. Enquanto a janela da ligação não abre, a
   marca CW._chegadaPorAbrir diz às boas-vindas que esperem por ela
   (apresentacao.js:aprEcraOcupado): quem chega por um convite vê primeiro o
   convite, e as boas-vindas a seguir, já com o cargo que ele deu.
   Devolve: nada — abre o modal quando puder (ou não faz nada sem ligação). */
CW.resgatarChegada = function () {
  var ch = chegadaGuardada();
  if (!ch || !CW.user) { CW._chegadaPorAbrir = false; return; }
  CW._chegadaPorAbrir = true;
  // a janela da ligação abriu, ou deixou de haver por que esperar: a apresentação já pode tentar
  var largar = function () {
    CW._chegadaPorAbrir = false;
    if (typeof aprAgendar === 'function') aprAgendar();
  };
  var ocupado = function () {
    return document.getElementById('cwLegal') || document.getElementById('cwTerms') ||
      document.getElementById('cwUpd') || (authEl && authEl.style.display !== 'none') ||
      (typeof aprAberta === 'function' && aprAberta());
  };
  var tentativas = 0;
  var tentar = function () {
    // sem sessão, ou já respondida (ou esquecida) noutro sítio: não há janela a abrir
    if (!CW.user || chegadaGuardada() === null) return largar();
    if (ocupado()) { if (tentativas++ < 120) setTimeout(tentar, 800); else largar(); return; }
    if (CW._chegadaEmCurso) return;
    CW._chegadaEmCurso = true;
    preverChegada(ch).then(function (prev) {
      CW._chegadaEmCurso = false;
      if (chegadaGuardada() === null) return largar();   // entretanto respondida noutro sítio
      if (ch.tipo === 'ligar') modalLigar(ch.token, prev || {});
      else if (ch.tipo === 'grupo') modalGrupo(ch.token, prev || {});
      else modalConvite(ch.token, prev || {});
      largar();
    }).catch(function (e) {
      CW._chegadaEmCurso = false;
      esquecerChegada(ch.tipo);
      openModal(ch.tipo === 'convite' ? 'Este convite já não vale' : 'Esta ligação não serve',
        '<div class="hint u-fs-14px">' + esc(e.message || 'Essa ligação não serve.') + '</div>',
        '<button class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>');
      largar();
    });
  };
  setTimeout(tentar, 400);
};

/* Valida a palavra-passe nova e confirma a reposição com o token da ligação de
   email; se o servidor aceitar, fecha a sobreposição e devolve o ecrã de
   entrada, com a confirmação escrita nele (#cwa_info, role=status): o aviso
   em baixo (.toast, z 90) ficava por trás do ecrã de entrada (z 200), e quem
   acabava de mudar a palavra-passe não via confirmação nenhuma. O email da
   conta, que o servidor diz a quem usou a ligação, fica escrito: só falta a
   palavra-passe. Enquanto o pedido anda, um segundo Enter não faz nada: a
   ligação só vale uma vez.
   Devolve: nada — os erros ficam escritos na sobreposição; o sucesso fecha-a. */
CW.reporConfirmar = function () {
  var p1 = val('rp_1'), p2 = val('rp_2');
  var errEl = document.getElementById('rp_err');
  var prob = passProblem(p1);
  if (prob) { errEl.textContent = prob; return; }
  if (p1 !== p2) { errEl.textContent = 'As palavras-passe não coincidem.'; return; }
  if (CW._reporEmCurso) return;
  CW._reporEmCurso = true;
  errEl.textContent = '';
  api('POST', '/api/auth/repor/confirmar', { t: CW._reporToken, password: p1 })
    .then(function (r) {
      CW._reporToken = null;
      CW._reporEmCurso = false;
      var el = document.getElementById('cwRepor');
      if (el) el.remove();
      CW.showAuthMode = 'login';
      showAuth();
      var em = document.getElementById('cwa_email');
      if (em && r && r.email) em.value = r.email;
      var info = document.getElementById('cwa_info');
      if (info) info.textContent = 'Palavra-passe mudada. Entra com a nova.';
      try { document.getElementById('cwa_pass').focus(); } catch (e) {}
    })
    .catch(function (e) { CW._reporEmCurso = false; errEl.textContent = e.message || 'Essa ligação já não serve.'; });
};

/* ---- entrada com Google / Apple (aparece quando configurada) ---- */

// Monta a zona "ou continua com…" do ecrã de entrada: pede /api/auth/config
// (fica em cache) e, se houver id do Google, desenha o botão. No browser é um
// botão nosso, e o SDK da Google só se carrega quando a pessoa lhe toca
// (CW.entrarComGoogleNoBrowser, KAN-436): até lá a página não fala com a
// Google, como a Política diz (pontos 5 e 11).
// Sem configuração — ou sem rede — a zona simplesmente não aparece. Na APK
// (window.Android) não se carrega o SDK: a 25.0 e a 24.0 têm o botão próprio
// (apkGoogleBotaoHtml), que na 25.0 abre a escolha de conta do Android e na
// 24.0 entra pelo browser, e a mais antiga a frase para instalar a nova
// (apkGoogleAntigaHtml).
// Devolve: nada — mostra e preenche a zona #cwa_social quando há configuração.
function loadSocial() {
  // Carrega um script externo uma única vez; se já estiver na página, só espera pelo load.
  // Fica aqui dentro, e não no topo, de propósito: uma função de topo está na
  // lista da app do eventos.js, e uma ação injetada chamá-la-ia com o src que
  // quisesse (um <script src> corre). Aqui só carrega o URL fixo do Google.
  // Recebe: src — o URL do script; cb — função chamada (sem argumentos) quando ele estiver carregado.
  // Devolve: nada — o sinal de pronto chega pelo cb.
  function loadScript(src, cb) {
    var s = document.querySelector('script[src="' + src + '"]');
    if (s) { if (s._loaded) cb(); else s.addEventListener('load', cb); return; }
    s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = function () { s._loaded = 1; cb(); };
    s.onerror = function () { s.remove(); entrarGoogleWebDizer('Não foi possível abrir o Google. Confirma que tens internet e tenta de novo.'); };
    document.head.appendChild(s);
  }
  var mount = document.getElementById('cwa_social');
  if (!mount) return;
  (authCfg !== undefined
    ? Promise.resolve(authCfg)
    : api('GET', '/api/auth/config').then(function (c) { authCfg = c; return c; }).catch(function () { return null; })
  ).then(function (cfg) {
    if (!cfg || !cfg.google) return;
    /* a zona nasce escondida pela classe u-d-none (era um display:none em
       linha), e por isso mostra-se tirando a classe: um mount.style.display
       = '' já não chegava para lhe ganhar */
    mount.classList.remove('u-d-none');
    /* Na APK o botão da Google não serve: ela não deixa entrar dentro de uma
       WebView, e o popup acabava num browser sem caminho de volta (o ecrã
       branco do KAN-189). A 25.0 abre a escolha de conta do Android, a 24.0
       entra pelo browser, e a mais antiga fica com a frase para instalar a
       nova. Em nenhuma se carrega o GIS. */
    var modo = apkGoogleModo();
    var g0 = document.getElementById('cwa_gbtn');
    if (modo === 'nativa' || modo === 'app') { if (g0) g0.innerHTML = apkGoogleBotaoHtml(); return; }
    if (modo === 'app-antiga') { if (g0) g0.innerHTML = apkGoogleAntigaHtml(location.hostname); return; }
    if (g0) g0.innerHTML = entrarGoogleWebHtml();
    /* O que o toque no botão faz: carrega o SDK (o URL fixo, pelo loadScript
       daqui de dentro), troca o nosso botão pelo da Google e abre a escolha
       de conta dela (o prompt). O botão da Google fica para quem fechar a
       escolha ou num browser que não a mostre. */
    CW._abrirGoogle = function () {
      entrarGoogleWebDizer('A abrir o Google…');
      loadScript('https://accounts.google.com/gsi/client', function () {
        try {
          google.accounts.id.initialize({
            client_id: cfg.google,
            callback: function (resp) { socialLogin('google', { credential: resp.credential }); },
          });
          var g = document.getElementById('cwa_gbtn');
          if (g) {
            g.innerHTML = '<div class="ent-gapp-zona"><div id="cwa_gbtn_g" class="ent-google"></div>' +
              '<p id="cwa_gapp_msg" class="small ent-gapp-msg" role="status">Escolhe a tua conta Google no botão.</p></div>';
            google.accounts.id.renderButton(document.getElementById('cwa_gbtn_g'), { theme: 'outline', size: 'large', width: 320, text: 'continue_with' });
          }
          google.accounts.id.prompt();
        } catch (e) { entrarGoogleWebDizer('Não foi possível abrir o Google. Tenta de novo.'); }
      });
    };
  });
}

/* O botão «Continuar com o Google» do browser: nosso, como o da APK, para a
   página só falar com a Google quando a pessoa o escolhe (KAN-436).
   Devolve: o HTML. */
function entrarGoogleWebHtml() {
  return '<div class="ent-gapp-zona">' +
    '<button type="button" class="btn ent-gapp" id="cwa_gweb" data-toca="camada" data-click="CW.entrarComGoogleNoBrowser()">' +
    apkGoogleLogo() + '<span>Continuar com o Google</span></button>' +
    '<p id="cwa_gapp_msg" class="erro-campo ent-gapp-msg" role="status"></p></div>';
}

/* Diz, junto do botão do browser, como vai a entrada com o Google.
   Recebe: frase — o texto ('' limpa).
   Devolve: nada. */
function entrarGoogleWebDizer(frase) {
  var el = document.getElementById('cwa_gapp_msg');
  if (el) el.textContent = frase || '';
}

/* O toque em «Continuar com o Google» no browser: só aqui se carrega o SDK
   da Google (o que o loadSocial deixou pronto em CW._abrirGoogle).
   Devolve: nada. */
CW.entrarComGoogleNoBrowser = function () {
  if (typeof CW._abrirGoogle === 'function') CW._abrirGoogle();
};

/* O que se diz quando o servidor não deixa entrar com o Google, no browser e
   na APK. Um token recusado (401) diz o que fazer, e a razão técnica da
   verificação segue no relato de erro da equipa (ajuda.js:reportErr); as
   outras recusas já trazem a frase delas.
   Recebe: e — o erro do api ({status, message, erro}).
   Devolve: a frase, ou '' quando o servidor não chegou a responder. */
function fraseDaRecusaDoGoogle(e) {
  if (!e || !e.status) return '';
  if (e.status !== 401) return e.message || '';
  if (typeof reportErr === 'function') reportErr('Entrada com o Google: o servidor recusou o token', String(e.erro || e.message || ''));
  return 'O Google não confirmou a tua conta. Toca outra vez em «Continuar com o Google». Se continuar a falhar, entra com o email e a palavra-passe.';
}

// troca a credencial do fornecedor (ex.: Google) por uma sessão nossa e acaba como um login normal.
// O servidor responde igual a quem já tinha conta e a quem a criou neste
// pedido, menos o novo:true deste (worker/src/rotas/auth.js): é o sinal das
// boas-vindas (apresentacao.js:aprContaNova).
// Recebe: provider — o nome do fornecedor no caminho da API (ex.: 'google');
// body — o corpo a enviar a /api/auth/<provider> (ex.: {credential} do Google).
// Devolve: nada — o sucesso acaba em finishLogin; o erro fica escrito no ecrã.
function socialLogin(provider, body) {
  var errEl = document.getElementById('cwa_err');
  api('POST', '/api/auth/' + provider, body)
    .then(function (u) {
      if (u && u.novo === true && typeof aprContaNova === 'function') aprContaNova(u.id);
      finishLogin(u);
    })
    .catch(function (e) { if (errEl) errEl.textContent = fraseDaRecusaDoGoogle(e) || e.message || 'Não foi possível entrar.'; });
}

/* ---- entrada com o Google na app Android, pelo browser (KAN-189) ----

   A Google não deixa entrar dentro de uma WebView. Na APK nova, o botão
   «Continuar com o Google» é nosso: gera um verificador aleatório, guarda-o
   neste aparelho e passa à ponte só o desafio (o SHA-256 dele, RFC 7636). A
   APK abre a página /entrar/google num separador do browser por cima da app
   (web/entrar/google.html); lá entra-se com a Google, o servidor grava a
   entrada com o desafio e a página devolve a app à frente com um código no
   endereço (<esquema>://google?codigo=…). A APK entrega o código a
   window.__appVoltou, e a app troca o verificador e o código pela sessão
   (worker/src/rotas/auth.js, /api/auth/google/app/trocar). O verificador
   nunca sai daqui: quem vir o endereço do browser ou o de regresso não
   chega à sessão. */

// Onde fica o pedido pendente: {v: verificador, t: ms}. No localStorage, e não no sessionStorage:
// o processo da app pode morrer enquanto o browser está por cima, e a sessão da página ia com ele.
var GOOGLE_APP_PENDENTE = 'gi_google_app';
// Quanto vale um pedido pendente: 10 minutos, como a linha no servidor.
var GOOGLE_APP_VALIDADE = 10 * 60 * 1000;
// Uma troca a andar: o regresso à frente seguinte não pede outra por cima.
var apkGoogleATrocar = false;

/* Que entrada com o Google este aparelho tem.
   Devolve: 'web' (o browser: o botão da Google), 'nativa' (a APK 25.0, com a
   ponte Android.entrarComGoogleNativo: a escolha de conta do Android), 'app'
   (a APK 24.0, só com Android.entrarComGoogle: pelo browser) ou 'app-antiga'
   (a APK de antes, sem nenhuma). */
function apkGoogleModo() {
  var A = window.Android;
  if (!A) return 'web';
  if (typeof A.entrarComGoogleNativo === 'function') return 'nativa';
  return typeof A.entrarComGoogle === 'function' ? 'app' : 'app-antiga';
}

/* Bytes em base64url, sem «=» (RFC 4648, 5).
   Recebe: bytes — um Uint8Array.
   Devolve: o texto. */
function apkGoogleBase64url(bytes) {
  var s = '';
  for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* Um verificador novo: 32 bytes do gerador do browser, em base64url.
   Devolve: o verificador (43 caracteres). */
function apkGoogleVerificadorNovo() {
  return apkGoogleBase64url(crypto.getRandomValues(new Uint8Array(32)));
}

/* O desafio de um verificador: base64url do SHA-256 dos seus caracteres (o
   método S256 do RFC 7636, igual ao do servidor,
   worker/src/rotas/auth.js:desafioDoVerificador).
   Recebe: verificador — o texto.
   Devolve: promessa do desafio (43 caracteres). */
function apkGoogleDesafio(verificador) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(verificador)))
    .then(function (b) { return apkGoogleBase64url(new Uint8Array(b)); });
}

/* O pedido pendente deste aparelho, se ainda vale. Um expirado ou estragado
   sai do armazenamento aqui.
   Recebe: agora (opcional) — ms de época (Date.now() por omissão).
   Devolve: {v, t}, ou null. */
function apkGooglePendente(agora) {
  var p = null;
  try { p = JSON.parse(localStorage.getItem(GOOGLE_APP_PENDENTE) || 'null'); } catch (e) { p = null; }
  var t = agora == null ? Date.now() : agora;
  if (p && typeof p.v === 'string' && /^[A-Za-z0-9_-]{43}$/.test(p.v) && typeof p.t === 'number' && t - p.t >= 0 && t - p.t < GOOGLE_APP_VALIDADE) return p;
  if (p !== null) apkGoogleLargar();
  return null;
}

// Tira o pedido pendente do aparelho (usado, expirado ou recusado).
// Devolve: nada.
function apkGoogleLargar() {
  try { localStorage.removeItem(GOOGLE_APP_PENDENTE); } catch (e) {}
}

/* O «G» da Google, nas cores dela, como as regras de marca pedem para um
   botão próprio (o logótipo inteiro, sem mudar as cores).
   Devolve: o SVG (texto). */
function apkGoogleLogo() {
  return '<svg class="ent-gapp-g" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">' +
    '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
    '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
    '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>' +
    '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>' +
    '</svg>';
}

/* O botão da APK nova, no lugar do da Google, e a linha onde se diz como
   correu (o regresso à frente sem a entrada acabada, a troca recusada).
   Devolve: o HTML. */
function apkGoogleBotaoHtml() {
  return '<div class="ent-gapp-zona">' +
    '<button type="button" class="btn ent-gapp" id="cwa_gapp" data-toca="camada" data-click="CW.entrarComGoogleNaApp()">' +
    apkGoogleLogo() + '<span>Continuar com o Google</span></button>' +
    '<p id="cwa_gapp_msg" class="erro-campo ent-gapp-msg" role="status"></p></div>';
}

/* A frase da APK antiga, no lugar do botão que deixava a pessoa num ecrã
   branco. Na app de produção leva a ligação para a APK nova pelo domínio
   raiz: uma ligação para outro domínio abre no browser do sistema, que a
   descarrega (a WebView da APK antiga só descarrega blobs).
   Recebe: host — o location.hostname da página.
   Devolve: o HTML. */
function apkGoogleAntigaHtml(host) {
  return '<p class="small ent-gapp-antiga" id="cwa_gapp_antiga">Para entrar com o Google na app, instala a versão nova.' +
    (host === 'app.rendorium.com'
      ? ' <a href="https://rendorium.com/Rendorium.apk" rel="noopener">Descarregar a versão nova</a>'
      : '') + '</p>';
}

/* Diz, junto do botão, como correu a entrada com o Google na app.
   Recebe: frase — o texto ('' limpa).
   Devolve: nada. */
function apkGoogleDizer(frase) {
  var el = document.getElementById('cwa_gapp_msg');
  if (el) el.textContent = frase || '';
}

/* ---- a escolha de conta nativa do Android (APK 25.0, KAN-189) ----

   Na APK 25.0 o botão abre a lista das contas Google do aparelho por cima da
   app, como nas outras apps (o Credential Manager do Android, com o Sign in
   with Google), sem browser. A app passa à ponte o client id deste ambiente
   (o GOOGLE_CLIENT_ID do /api/auth/config: o mesmo código serve a produção e
   o dev), e a ponte devolve em window.__googleNativo o ID token, que vai ao
   /api/auth/google como o do botão da web. Cancelar a lista não diz nada.
   Qualquer outra falha (a consola da Google ainda sem o cliente Android do
   pacote, um aparelho sem conta Google, sem os serviços da Google) cai no
   caminho do browser da 24.0: o botão nunca fica morto. */

// Uma escolha nativa a andar: um segundo toque não abre outra por cima, e
// uma resposta que ninguém pediu não entra.
var apkGoogleNativoAAndar = false;

/* A versão desta APK, para o relato de uma queda: a que a ponte diz (a 27.0
   e as seguintes têm o versaoApk), ou a que as pontes deixam adivinhar.
   Devolve: o texto (ex.: '27.0-dev', '25.0 ou 26.0', '24.0'). */
function apkGoogleVersao() {
  var A = window.Android;
  try { if (A && typeof A.versaoApk === 'function') return String(A.versaoApk() || '?').slice(0, 24); } catch (e) {}
  var m = apkGoogleModo();
  return m === 'nativa' ? '25.0 ou 26.0' : m === 'app' ? '24.0' : m === 'app-antiga' ? 'anterior à 24.0' : 'sem APK';
}

/* Uma queda da escolha nativa para o browser deixa a razão escrita, para a
   tentativa seguinte dizer o que falhou (KAN-189): no rasto, que vai nos
   tickets de QA e nos relatos, e num relato de erro (ajuda.js:reportErr, o
   POST /api/reports, que se lê com o scripts/ticket.mjs), com a versão da
   APK e o detalhe que a ponte deu. Para a pessoa a queda continua calada. O
   token nunca entra: numa queda não o há, e o detalhe vem da ponte sem ele.
   Recebe: estado — o estado da queda; detalhe (opcional) — a classe e a
   mensagem da falha, da ponte (a APK 27.0 e as seguintes).
   Devolve: nada. */
function apkGoogleRelatarQueda(estado, detalhe) {
  var e = String(estado || '?').slice(0, 24);
  rastoPoe('google nativa → ' + e);
  if (typeof reportErr !== 'function') return;
  reportErr('Entrada com o Google na app: a escolha de conta do Android falhou (' + e + ')',
    'APK ' + apkGoogleVersao() + '\nestado: ' + e + '\ndetalhe: ' +
    (typeof detalhe === 'string' && detalhe ? detalhe.slice(0, 300) : 'a APK não diz o detalhe (anterior à 27.0)'));
}

/* O toque no botão da APK: na 25.0 a escolha de conta do Android, na 24.0
   (ou sem client id) o caminho do browser.
   Devolve: promessa que acaba quando a ponte foi chamada (ou não pôde ser). */
CW.entrarComGoogleNaApp = function () {
  apkGoogleDizer('');
  var A = window.Android;
  var cid = authCfg && typeof authCfg.google === 'string' ? authCfg.google : '';
  if (A && typeof A.entrarComGoogleNativo === 'function' && cid) {
    if (apkGoogleNativoAAndar) return Promise.resolve();
    apkGoogleNativoAAndar = true;
    // uma tentativa pelo browser que ficou a meio já não conta: o regresso à
    // frente quando a lista fecha não pode dizer que ela «não chegou a acabar»
    apkGoogleLargar();
    try {
      A.entrarComGoogleNativo(cid);
      return Promise.resolve();
    } catch (e) {
      apkGoogleNativoAAndar = false;
      apkGoogleRelatarQueda('ponte', 'a ponte rebentou: ' + ((e && e.message) || String(e)));
    }
  }
  return apkGooglePeloBrowser();
};

/* A resposta da escolha de conta nativa: a ponte chama isto com o estado e,
   quando o há, o ID token. Com o token, entra pelo /api/auth/google (como o
   socialLogin, com a frase junto do botão); cancelado, não diz nada; com
   outro estado (a configuração, sem contas, uma falha), relata a queda
   (apkGoogleRelatarQueda) e segue pelo caminho do browser.
   Recebe: estado — 'token', 'cancelado', 'configuracao', 'sem-contas' ou
   'falha'; token (opcional) — o ID token da Google (só com 'token');
   detalhe (opcional) — a classe e a mensagem da falha (a APK 27.0 e as seguintes).
   Devolve: promessa que acaba com a entrada (ou já, quando não há nada a fazer). */
window.__googleNativo = function (estado, token, detalhe) {
  if (!apkGoogleNativoAAndar) return Promise.resolve();
  apkGoogleNativoAAndar = false;
  if (CW.user) return Promise.resolve();   // entrou-se de outra forma entretanto
  if (estado === 'cancelado') return Promise.resolve();
  if (estado !== 'token' || typeof token !== 'string' || !token) {
    apkGoogleRelatarQueda(estado === 'token' ? 'token-vazio' : estado, detalhe);
    return apkGooglePeloBrowser();
  }
  return api('POST', '/api/auth/google', { credential: token })
    .then(function (u) {
      if (u && u.novo === true && typeof aprContaNova === 'function') aprContaNova(u.id);
      finishLogin(u);
    })
    .catch(function (e) {
      apkGoogleDizer(fraseDaRecusaDoGoogle(e) || 'Sem ligação ao servidor. Volta a tentar quando houver rede.');
    });
};

/* A entrada pelo browser (a APK 24.0, e a queda da 25.0): um verificador
   novo guardado no aparelho (substitui um anterior por usar), e a ponte abre
   o browser só com o desafio.
   Devolve: promessa que acaba quando a ponte foi chamada (ou não pôde ser). */
function apkGooglePeloBrowser() {
  var A = window.Android;
  if (!A || typeof A.entrarComGoogle !== 'function') return Promise.resolve();
  var v;
  try {
    v = apkGoogleVerificadorNovo();
    localStorage.setItem(GOOGLE_APP_PENDENTE, JSON.stringify({ v: v, t: Date.now() }));
  } catch (e) {
    apkGoogleDizer('Não foi possível começar a entrada com o Google neste aparelho.');
    return Promise.resolve();
  }
  return apkGoogleDesafio(v).then(function (d) { A.entrarComGoogle(d); })
    .catch(function () { apkGoogleLargar(); apkGoogleDizer('Não foi possível começar a entrada com o Google neste aparelho.'); });
}

/* O regresso da app à frente: a APK chama isto no onResume (sem código) e
   quando o browser a devolve com o código da página (<esquema>://google?codigo=…).
   Sem pedido pendente não faz nada: voltar à app não diz coisa nenhuma a
   quem não tocou no botão. Com ele e sem código, a entrada não chegou a
   acabar no browser, e diz-se. Com código, troca-se o verificador e o código
   pela sessão e acaba-se como o socialLogin.
   Uma troca sem rede guarda o código no pedido, e o regresso seguinte tenta
   de novo com ele.
   Recebe: codigo (opcional) — os 64 hex que a página do browser recebeu.
   Devolve: promessa que acaba com a troca (ou já, quando não há nada a fazer). */
window.__appVoltou = function (codigo) {
  // a lista de contas do Android fechou-se por cima da app: a resposta vem pelo __googleNativo
  if (apkGoogleNativoAAndar && !codigo) return Promise.resolve();
  var p = apkGooglePendente();
  if (!p) return Promise.resolve();
  if (CW.user) { apkGoogleLargar(); return Promise.resolve(); }   // entrou-se de outra forma entretanto
  // um código que ficou de uma troca sem rede tenta-se de novo
  if (!codigo && typeof p.c === 'string') codigo = p.c;
  if (typeof codigo !== 'string' || !/^[a-f0-9]{64}$/.test(codigo)) {
    apkGoogleDizer('A entrada com o Google não chegou a acabar. Toca outra vez em «Continuar com o Google» para tentar de novo.');
    return Promise.resolve();
  }
  if (apkGoogleATrocar) return Promise.resolve();
  apkGoogleATrocar = true;
  apkGoogleDizer('');
  return api('POST', '/api/auth/google/app/trocar', { verificador: p.v, codigo: codigo })
    .then(function (u) {
      apkGoogleATrocar = false;
      apkGoogleLargar();
      if (u && u.novo === true && typeof aprContaNova === 'function') aprContaNova(u.id);
      finishLogin(u);
    })
    .catch(function (e) {
      apkGoogleATrocar = false;
      // uma recusa do servidor gasta o pedido; sem rede, fica com o código para o próximo regresso
      if (e && e.status) apkGoogleLargar();
      else try { localStorage.setItem(GOOGLE_APP_PENDENTE, JSON.stringify({ v: p.v, t: p.t, c: codigo })); } catch (x) {}
      apkGoogleDizer((e && e.status && e.message) || 'Sem ligação ao servidor. Volta a tentar quando houver rede.');
    });
};


// esconde o ecrã de entrada e devolve o scroll à página
// Devolve: nada — só esconde o elemento e destrava o scroll.
function hideAuth() {
  if (authEl) authEl.style.display = 'none';
  lockScroll(false);
}

/* ---------------- PWA ---------------- */

/* O service worker serve a app toda da MESMA cache, de propósito: é isso que
   impede um carregamento de misturar versões (web/sw.js). O preço é que, num
   servidor local, uma alteração a um ficheiro só se veria depois de mudar a
   versão — e localhost não é uma publicação. No dev fica, que é onde as
   travessias entre versões a sério se exercitam antes de irem para produção. */
/* O updateViaCache: 'none' não é decorativo. Por omissão ele vale 'imports', e
   isso quer dizer que o browser vai buscar o sw.js à rede mas deixa os
   importScripts virem da cache HTTP. O sw.js não muda de bytes entre versões
   — de propósito, para não depender de alguém subir um número lá dentro — e o
   que muda é precisamente o /avisos.js que ele importa. Com o valor por
   omissão, a deteção da versão nova ficava a depender dos cabeçalhos de cache
   de um ficheiro. Uma palavra tira essa decisão do caminho. */
/* E não se regista no domínio raiz. A app existe lá — só o «/» passa pelo
   worker, portanto o rendorium.com/index.html e os /app/*.js vêm dos
   ficheiros e o redirecionamento nunca corre —, mas o «/» dali é a montra, e
   um service worker com âmbito «/» acabaria a servi-la da cache da app. */
/* Nem na vista só de leitura da equipa (app/leitura.js, KAN-527): essa
   janela não guarda nada no aparelho. */
if ('serviceWorker' in navigator && navigator.serviceWorker && !window.CW_LEITURA &&
    !/^(localhost|127\.0\.0\.1|\[::1\]|(www\.)?rendorium\.com)$/.test(location.hostname)) {
  /* O register() devolve uma promessa, e o try só apanha o erro síncrono: a
     recusa do browser (o renderizador do Google rejeita-o de propósito) leva o
     seu .catch, senão chegava ao unhandledrejection como erro (KAN-562). Sem
     service worker a app abre na mesma; só não abre sem rede. */
  try { navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(function () {}); } catch (e) {}
}

/* ---------------- arranque ---------------- */

if (window.CW_LEITURA) {
  /* a vista só de leitura da equipa (KAN-527): arranca pela conta da vista,
     sem termos, apresentações nem portões (app/leitura.js:arrancar) */
  window.CW_LEITURA.arrancar();
} else if (CW._arranqueEmEspera) {
  /* uma ligação de entrada no endereço com uma sessão aberta: quem decide é
     o entrarPelaLigacao, que recarrega a app quando acaba (e só então ela
     arranca, na conta que ficar) */
} else if (CW.user) {
  // sessão em cache: volta à página onde estava e sincroniza em fundo
  /* uma ligação de convite à espera passa à frente das apresentações desde
     já: o estado pode chegar antes do /api/me, que é quem a resgata */
  if (chegadaGuardada()) CW._chegadaPorAbrir = true;
  try { restorePage(); } catch (e) {}
  showLegalGate();
  /* desde a abertura, a nuvem diz que está a tentar: laranja, com o relógio,
     até o /api/state responder ('ok') ou falhar ('off') no startSync */
  setSyncBadge('liga');
  /* As duas leituras do arranque partem JUNTAS. O /api/state estava dentro do
     .then do /api/me e pagava-lhe a ida e volta inteira antes de sequer sair —
     e é ele que destranca os contadores (o sabemosOEstado), portanto essa
     espera era a que se via no crachá dos movimentos por confirmar.

     O que se adianta é o PEDIDO, não a aplicação: a resposta só é tratada
     dentro do startSync, lá em baixo, no mesmo sítio de sempre. A ordem que
     interessa fica intacta — o seed() dos dados de exemplo continua a correr
     antes de o estado do servidor ser aplicado, e sem isso um servidor vazio
     apagava o exemplo acabado de criar, dentro da janela em que ele ainda não
     tinha subido.

     O .catch vazio não trata nada: quem trata é o startSync. Serve só para o
     motor não dar a promessa por órfã enquanto o /api/me não volta — uma
     rejeição sem ouvinte no mesmo instante é um unhandledrejection, e este
     projeto relata-os. */
  var pEstado = pedirEstado(false);
  pEstado.catch(function () {});
  // uma sessão guardada com o token (de antes de ele sair das respostas):
  // passa a viver do cookie, se o cookie for desta conta
  largarTokenAntigo();
  api('GET', '/api/me').then(function (u) {
    CW.user = Object.assign({}, CW.user, { id: u.id, name: u.name, email: u.email });
    guardarSessao();
    // conta anterior a estes documentos: pedir a aceitação antes de continuar;
    // a quem já os aceitou, avisar de uma versão nova (ajuda.js)
    tratarTermos(u);
    // o email por confirmar: a faixa dos 7 dias, ou o ecrã depois deles
    pintarEmailPorConfirmar(u);
    if (typeof avtContaPronta === 'function') avtContaPronta();   // push.js
    try {
      if (sessionStorage.getItem('gi_exemplo') === '1') {
        sessionStorage.removeItem('gi_exemplo');
        // só numa conta vazia: o exemplo nunca se despeja em cima de dados
        if (!(db.properties || []).length && typeof seed === 'function') {
          seed();
          toast('Dados de exemplo carregados.');
        }
      }
    } catch (e) {}
    startSync(pEstado);
    CW.resgatarChegada();   // uma ligação de convite ou de partilha à espera
  }).catch(function (e) {
    // sem o /api/me não há resgate da ligação: as apresentações deixam de esperar por ele
    CW._chegadaPorAbrir = false;
    if (e && e.status === 401) sessionLost();
    // offline: continua local — e com a MESMA leitura já disparada, senão
    // este caminho abria um segundo /api/state, sem nada que trave dois
    // applyState a chegarem fora de ordem. O selo não se mexe aqui: quem diz
    // se há ligação é essa leitura, no startSync — pô-lo em «Sem ligação» já
    // o fazia piscar para «A ligar» e outra vez para «Sem ligação», e
    // mentia se o /api/state respondesse e só o /api/me tivesse falhado
    else startSync(pEstado);
  });
} else {
  showAuth();
}
