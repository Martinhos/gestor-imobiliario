/* A secção «Avisos» do back office (/equipa#avisos, KAN-513)
   ----------------------------------------------------------
   Cada pessoa da equipa liga aqui os avisos neste aparelho, remove os outros,
   escolhe o que recebe e por onde, confirma um email e manda um aviso de
   teste. As rotas são as de worker/src/rotas/avisos-equipa.js.

   Vive aqui como texto, como os objetivos, e o worker serve-o em
   /equipa/avisos.js, só com sessão de equipa (paginas-recursos.js). É um
   script clássico que corre depois do guião principal e antes do
   DOMContentLoaded: usa os globais do guião (el, esc, comAcao, ligarA, ic,
   badge, avisar, cabecalho, aCarregar, falha, formulario, marcarErro, valorDe,
   pedir, enviar, dia, idade, lerEndereco, ir, seccao, ACOES), e os seus nomes
   de topo começam por av, menos o verAvisos, que o guião chama. As regras do
   guião valem aqui: um String.raw, sem crases nem cifrão com chaveta; só
   function e var no topo; os cliques por data-acao; nada de estilo no HTML.

   O service worker é o /equipa/avisos-sw.js (equipa-instalavel.js), e só se
   regista quando a pessoa liga os avisos. O alcance dele é o /equipa/, e a
   página vive no /equipa: não a controla, e por isso não se espera pelo
   navigator.serviceWorker.ready, que nunca chegava. */

export const GUIAO_AVISOS = String.raw`/* ------------------------- os avisos da equipa ------------------------- */

var AV_API = '/api/equipa/avisos';
var AV_SW = '/equipa/avisos-sw.js', AV_ALCANCE = '/equipa/';
// a última resposta do servidor, e o id deste aparelho ('' com os avisos desligados aqui)
var avEstado = null, avEste = '';
// a ligação dos avisos neste aparelho já está a correr
var avOcupado = false;
// as escolhas dos interruptores seguem uma de cada vez, pela ordem dos toques
var avFila = Promise.resolve();

/* O que este browser deixa fazer.
   Devolve: 'da', 'iphone' (o iPhone e o iPad fora da app instalada), 'nao' (não
   recebe avisos) ou 'bloqueado' (a pessoa recusou a permissão). */
function avPode() {
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var instalada = navigator.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);
  if (ios && !instalada) return 'iphone';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'nao';
  return Notification.permission === 'denied' ? 'bloqueado' : 'da';
}

/* Onde se volta a dar a permissão, conforme o aparelho.
   Devolve: a frase (texto simples). */
function avComoDesbloquear() {
  var ua = navigator.userAgent || '';
  var instalada = navigator.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches);
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'Abre as Definições do aparelho → Notificações → Rendorium Equipa e liga «Permitir notificações».';
  if (/Android/.test(ua)) {
    return instalada ? 'Mantém o dedo no ícone do Rendorium Equipa → Informações da app → Notificações e liga-as.'
      : 'Toca no ícone à esquerda do endereço → Permissões → Notificações e escolhe «Permitir».';
  }
  return 'Carrega no ícone à esquerda do endereço, procura «Notificações» e escolhe «Permitir».';
}

/* A chave pública do servidor, como o browser a pede.
   Recebe: t — em base64url.
   Devolve: Uint8Array. */
function avBytes(t) {
  var s = atob(String(t).replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(s.length);
  for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
/* Se uma subscrição foi feita com esta chave do servidor (a chave pode ter mudado).
   Recebe: sub — a PushSubscription; chave — em base64url.
   Devolve: booleano; true quando o browser não diz com que chave foi. */
function avMesmaChave(sub, chave) {
  var k = sub.options && sub.options.applicationServerKey;
  if (!k) return true;
  var a = new Uint8Array(k), b = avBytes(chave);
  return a.length === b.length && Array.prototype.every.call(a, function (x, i) { return x === b[i]; });
}

/* O service worker dos avisos, registado e a correr.
   Devolve: promessa da ServiceWorkerRegistration. */
function avRegisto() {
  return navigator.serviceWorker.register(AV_SW, { scope: AV_ALCANCE, updateViaCache: 'none' }).then(function (r) {
    if (r.active) return r;
    var w = r.installing || r.waiting;
    return new Promise(function (bom, mau) {
      var ver = function () { if (w.state === 'activated') bom(r); else if (w.state === 'redundant') mau(new Error('Os avisos não arrancaram neste browser. Tenta outra vez.')); };
      w.addEventListener('statechange', ver);
      ver();
    });
  });
}
/* A subscrição que este browser já tem.
   Devolve: promessa da PushSubscription, ou de null. */
function avSubscricao() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return Promise.resolve(null);
  return navigator.serviceWorker.getRegistration(AV_ALCANCE).then(function (r) { return r && r.pushManager ? r.pushManager.getSubscription() : null; });
}
/* Subscreve neste browser e guarda o aparelho no servidor. Se o servidor o
   recusar, a subscrição não fica a meio.
   Recebe: chave — a pública do servidor.
   Devolve: promessa do estado, com o id do aparelho. */
function avSubscrever(chave) {
  return avRegisto().then(function (r) {
    return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: avBytes(chave) });
  }).then(function (sub) {
    return enviar(AV_API + '/aparelhos', { subscricao: sub.toJSON() }).catch(function (e) {
      return sub.unsubscribe().catch(function () {}).then(function () { throw e; });
    });
  });
}

/* Acerta este aparelho com o servidor: diz-lhe que o back office abriu aqui.
   Se os avisos já não estão ligados para quem entrou (outra pessoa, ou
   removido noutro lado), o browser deixa de os ter; se a chave do servidor
   mudou, liga-os outra vez.
   Recebe: chave — a pública do servidor ('' quando não se sabe).
   Devolve: promessa do id deste aparelho, ou de ''. */
function avAcertar(chave) {
  return avSubscricao().then(function (sub) {
    if (!sub) return '';
    return enviar(AV_API + '/aparelhos/visto', { endereco: sub.endpoint }).then(function (j) {
      if (!j.id) return sub.unsubscribe().then(function () { return ''; });
      if (!chave || avMesmaChave(sub, chave)) return j.id;
      return sub.unsubscribe().then(function () { return enviar(AV_API + '/aparelhos/' + j.id + '/remover'); })
        .then(function () { return avSubscrever(chave); }).then(function (n) { return n.id; });
    });
  }).catch(function () { return ''; });
}

/* Abre a secção: o que o servidor sabe e o que este aparelho tem.
   Devolve: nada — pinta a secção. */
function verAvisos() {
  aCarregar('A ler os teus avisos.');
  avLer();
}
/* Lê tudo outra vez e pinta.
   Devolve: promessa de nada. */
function avLer() {
  return pedir(AV_API).then(function (d) {
    return (d.membro ? avAcertar(d.chave) : Promise.resolve('')).then(function (id) {
      // um aparelho que se ligou outra vez por causa da chave nova só vem na leitura seguinte
      var falta = id && !d.aparelhos.some(function (a) { return a.id === id; });
      return falta ? pedir(AV_API).then(function (n) { avPintar(n, id); }) : avPintar(d, id);
    });
  }).catch(function (e) { if (seccao === 'avisos') falha(e); });
}

/* Um cartão da secção.
   Recebe: id — o do título; titulo; sub — a frase (HTML seguro); corpo — HTML.
   Devolve: o HTML. */
function avCartao(id, titulo, sub, corpo) {
  return '<section class="card" aria-labelledby="' + id + '"><div class="card-cab"><div class="card-cab-txt"><h2 id="' + id + '" class="card-tit">' + titulo + '</h2>' +
    (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div></div>' + corpo + '</section>';
}

/* O cartão deste aparelho: o que falta para receber, ou o botão.
   Recebe: d — o estado; este — o aparelho, ou null.
   Devolve: o HTML. */
function avEsteHtml(d, este) {
  var txt, botao = '', pode = avPode();
  if (!d.chave) txt = 'Os avisos no telemóvel ainda não estão ligados neste back office. Falta o segredo <b>' + esc(d.segredo) + '</b> no GitHub.';
  else if (este) {
    txt = este.falha ? 'Os últimos avisos não chegaram a este aparelho. Desliga-os e volta a ligá-los.' : 'Este aparelho recebe os avisos.';
    botao = '<button type="button" class="btn"' + comAcao('avRemover', [este.id, '1']) + '>Desligar neste aparelho</button>';
  } else if (pode === 'iphone') {
    txt = 'No iPhone e no iPad, os avisos só chegam à app instalada. No Safari, toca em Partilhar → Adicionar ao ecrã principal. Depois abre o Rendorium Equipa por esse ícone e volta a esta página.';
  } else if (pode === 'nao') txt = 'Este browser não recebe avisos. Abre o back office no Chrome, no Edge, no Firefox ou no Safari.';
  else if (pode === 'bloqueado') {
    txt = 'As notificações estão bloqueadas neste aparelho. ' + esc(avComoDesbloquear()) + ' Depois volta aqui.';
    botao = '<button type="button" class="btn"' + comAcao('ir', ['avisos']) + '>Já permiti</button>';
  } else {
    txt = 'Este aparelho ainda não recebe avisos. Ao ligares, o browser pede-te a permissão.';
    botao = '<button type="button" class="btn primary" id="avLigar"' + comAcao('avLigar') + '>Ligar os avisos neste aparelho</button>';
  }
  return avCartao('titAvEste', 'Neste aparelho', '', '<div class="card-pe av-este"><p>' + txt + '</p>' + botao + '</div>');
}

/* O cartão dos outros aparelhos, só quando há algum.
   Recebe: outros — a lista.
   Devolve: o HTML, ou ''. */
function avOutrosHtml(outros) {
  if (!outros.length) return '';
  return avCartao('titAvOutros', outros.length === 1 ? 'O teu outro aparelho' : 'Os teus outros aparelhos', 'Remove os que já não usas.', outros.map(function (a) {
    return '<div class="chave-linha"><span class="chave-txt"><span class="forte quebra">' + esc(a.nome || 'Aparelho') + '</span>' +
      '<span class="sub n">Ligado a ' + dia(a.desde) + ' · back office aberto ' + idade(a.visto) + '</span></span>' + (a.falha ? badge('wa', 'Não chegam') : '') +
      '<button type="button" class="btn sm texto-perigo"' + comAcao('avRemover', [a.id]) + '>Remover</button></div>';
  }).join(''));
}

/* O cartão do email: o campo, o código por escrever, ou o email confirmado.
   Recebe: d — o estado.
   Devolve: o HTML. */
function avEmailHtml(d) {
  var campo = function (id, rotulo, tipo, exemplo, acao, botao, mais) {
    return '<div class="card-pe"><div class="campo-bloco"><label class="rot" for="' + id + '">' + rotulo + ' <span class="req">*</span></label>' +
      '<div class="av-campo"><div class="av-caixa"><input class="campo" id="' + id + '" ' + tipo + ' placeholder="' + exemplo + '" aria-describedby="' + id + 'Erro"' + ligarA('enter', acao) + '>' +
      '<p class="erro-txt" id="' + id + 'Erro" role="alert"></p></div>' +
      '<button type="button" class="btn primary"' + comAcao(acao) + '>' + botao + '</button></div></div>' + (mais || '') + '</div>';
  };
  var corpo;
  if (d.emailPorConfirmar) {
    corpo = campo('avCodigo', 'Código enviado para ' + esc(d.emailPorConfirmar), 'type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7"', 'Ex: 123456', 'avConfirmar', 'Confirmar',
      '<p class="sub">Vale 10 minutos. <button type="button" class="ligacao"' + comAcao('avOutroEmail') + '>Usar outro email</button></p>');
  } else if (d.email) {
    corpo = '<div class="chave-linha"><span class="chave-txt"><span class="forte quebra">' + esc(d.email) + '</span><span class="sub">Confirmado</span></span>' +
      '<span class="av-botoes"><button type="button" class="btn sm"' + comAcao('avOutroEmail') + '>Mudar</button><button type="button" class="btn sm texto-perigo"' + comAcao('avTirarEmail') + '>Remover</button></span></div>';
  } else corpo = campo('avEmail', 'Email', 'type="email" autocomplete="email" maxlength="254"', 'Ex: nome@exemplo.pt', 'avPedirCodigo', 'Enviar o código');
  return avCartao('titAvEmail', 'Por email', 'Só quando o aviso não chega a nenhum aparelho teu. De cada tipo, um email por hora no máximo: os que vierem a seguir juntam-se.', corpo);
}

/* O cartão das escolhas: uma linha por tipo de aviso, com um interruptor por caminho.
   Recebe: d — o estado.
   Devolve: o HTML. */
function avTiposHtml(d) {
  var sw = function (t, por, onde) {
    return '<span class="av-col"><button type="button" class="sw" role="switch" aria-checked="' + (t[por] ? 'true' : 'false') + '" aria-label="' + esc(t.nome + ', ' + onde) + '"' +
      comAcao('avEscolher', [t.id, por]) + '></button></span>';
  };
  return avCartao('titAvTipos', 'O que recebes', 'Cada aviso leva só o tipo e o número: o resto lê-se aqui.',
    '<div class="av-tipo av-topo" aria-hidden="true"><span class="av-nome"></span><span class="av-col">Aparelho</span><span class="av-col">Email</span></div>' +
    d.tipos.map(function (t) { return '<div class="av-tipo"><span class="av-nome">' + esc(t.nome) + '</span>' + sw(t, 'push', 'no aparelho') + sw(t, 'email', 'por email') + '</div>'; }).join(''));
}

/* Pinta a secção.
   Recebe: d — o estado do servidor; id — o deste aparelho, ou ''.
   Devolve: nada. */
function avPintar(d, id) {
  avEstado = d; avEste = id || '';
  if (seccao !== 'avisos') return;
  var este = null, outros = [];
  (d.aparelhos || []).forEach(function (a) { if (a.id === avEste) este = a; else outros.push(a); });
  var haOnde = d.membro && ((d.chave && d.aparelhos.length) || d.email);
  var cab = cabecalho('Avisos', 'O que te avisa no telemóvel, no computador e por email quando há trabalho para ti.',
    haOnde ? '<button type="button" class="btn"' + comAcao('avTestar') + '>Mandar um aviso de teste</button>' : '');
  if (!d.membro) {
    el('conteudo').innerHTML = cab + '<p class="chave-aviso">' + (d.podeCriar
      ? 'Os avisos ligam-se ao teu lugar na equipa, que nasce com a tua chave de acesso.</p><p><button type="button" class="btn primary"' + comAcao('ir', ['chave']) + '>Criar a chave de acesso</button></p>'
      : 'Os avisos ligam-se ao teu lugar na equipa, e ainda não tens um. Pede um convite ao master.</p>');
    return;
  }
  el('conteudo').innerHTML = cab + avEsteHtml(d, este) + avOutrosHtml(outros) + avEmailHtml(d) + avTiposHtml(d);
}

/* Liga os avisos neste aparelho. A permissão pede-se logo no toque: o Safari
   não a deixa pedir depois.
   Devolve: nada — avisa e volta a pintar. */
function avLigar() {
  if (avOcupado || !avEstado || !avEstado.chave) return;
  avOcupado = true;
  var b = el('avLigar');
  if (b) { b.disabled = true; b.textContent = 'À espera…'; }
  Promise.resolve(Notification.requestPermission()).then(function (p) {
    if (p !== 'granted') {
      avPintar(avEstado, avEste);
      if (p !== 'denied') avisar('Falta a tua permissão. Toca outra vez para ligares os avisos.', 'erro');
      return null;
    }
    return avSubscrever(avEstado.chave).then(function (d) { avPintar(d, d.id); avisar('Avisos ligados neste aparelho.'); });
  }).catch(function (e) {
    avPintar(avEstado, avEste);
    avisar(e && e.status ? e.message : 'O browser não conseguiu ligar os avisos. Tenta outra vez.', 'erro');
  }).then(function () { avOcupado = false; });
}

/* Desliga os avisos num aparelho: neste, logo; noutro, depois de confirmar.
   Recebe: id; este — true para o aparelho onde se está.
   Devolve: nada. */
function avRemover(id, este) {
  var tira = function () {
    return enviar(AV_API + '/aparelhos/' + encodeURIComponent(id) + '/remover').then(function (d) {
      var larga = este ? avSubscricao().then(function (s) { return s ? s.unsubscribe() : null; }).catch(function () {}) : Promise.resolve();
      return larga.then(function () { avPintar(d, este ? '' : avEste); avisar(este ? 'Avisos desligados neste aparelho.' : 'Aparelho removido.'); });
    });
  };
  if (este) { tira().catch(function (e) { avisar(e.message, 'erro'); }); return; }
  var a = avEstado.aparelhos.filter(function (x) { return x.id === id; })[0] || {};
  formulario('Remover este aparelho?', [], tira, { texto: '<b>' + esc(a.nome || 'O aparelho') + '</b> deixa de receber os teus avisos. Para os voltares a ter, liga-os lá.', botao: 'Remover', perigo: true });
}

/* Pede o código para o email escrito.
   Devolve: nada. */
function avPedirCodigo() {
  var v = valorDe('avEmail');
  if (!v) { marcarErro('avEmail', 'Escreve o teu email.'); return; }
  avMandar('/email', { email: v }, 'avEmail', 'Código enviado.');
}
/* Confirma o email com o código escrito.
   Devolve: nada. */
function avConfirmar() {
  var v = valorDe('avCodigo');
  if (!v) { marcarErro('avCodigo', 'Escreve o código que te enviámos.'); return; }
  avMandar('/email/confirmar', { codigo: v }, 'avCodigo', 'Email confirmado.');
}
/* Um pedido do cartão do email: o erro fica junto do campo.
   Recebe: rota; corpo; campo — o id do campo; feito — o que dizer no fim.
   Devolve: nada. */
function avMandar(rota, corpo, campo, feito) {
  if (avOcupado) return;
  avOcupado = true;
  enviar(AV_API + rota, corpo).then(function (d) { avPintar(d, avEste); avisar(feito); }, function (e) { marcarErro(campo, e.message); })
    .then(function () { avOcupado = false; });
}
/* Volta ao campo do email, para escrever outro. O que está confirmado continua
   a valer até o novo se confirmar.
   Devolve: nada. */
function avOutroEmail() {
  avPintar(Object.assign({}, avEstado, { email: '', emailPorConfirmar: '' }), avEste);
  var i = el('avEmail');
  if (i) i.focus();
}
/* Remove o email dos avisos, depois de confirmar.
   Devolve: nada. */
function avTirarEmail() {
  formulario('Remover o email dos avisos?', [], function () {
    return enviar(AV_API + '/email/remover').then(function (d) { avPintar(d, avEste); avisar('Email removido.'); });
  }, { texto: 'Deixas de receber avisos em <b>' + esc(avEstado.email) + '</b>.', botao: 'Remover', perigo: true });
}

/* Liga ou desliga um tipo num dos caminhos. O interruptor muda logo, e volta
   atrás se o servidor recusar.
   Recebe: tipo; por — 'push' ou 'email'; b — o botão.
   Devolve: nada. */
function avEscolher(tipo, por, b) {
  var t = avEstado.tipos.filter(function (x) { return x.id === tipo; })[0], ligado = !t[por];
  var por1 = function (v) { t[por] = v; b.setAttribute('aria-checked', v ? 'true' : 'false'); };
  por1(ligado);
  avFila = avFila.then(function () { return enviar(AV_API + '/tipos', { tipo: tipo, por: por, ligado: ligado }); })
    .catch(function (e) { if (t[por] === ligado) por1(!ligado); avisar(e.message, 'erro'); });
}

/* Manda um aviso de teste e diz por onde seguiu.
   Devolve: nada. */
function avTestar() {
  enviar(AV_API + '/teste').then(function (r) {
    if (r.aparelhos) avisar('Aviso de teste enviado para ' + (r.aparelhos === 1 ? 'um aparelho.' : r.aparelhos + ' aparelhos.'));
    else if (r.email) avisar('Aviso de teste enviado por email.');
    else { avisar('O aviso de teste não saiu por nenhum caminho. Tenta outra vez daqui a pouco.', 'erro'); return avLer(); }
  }).catch(function (e) { avisar(e.message, 'erro'); });
}

ACOES.avLigar = function () { avLigar(); };
ACOES.avRemover = function (d) { avRemover(d.arg, d.arg2 === '1'); };
ACOES.avPedirCodigo = function () { avPedirCodigo(); };
ACOES.avConfirmar = function () { avConfirmar(); };
ACOES.avOutroEmail = function () { avOutroEmail(); };
ACOES.avTirarEmail = function () { avTirarEmail(); };
ACOES.avEscolher = function (d, alvo) { avEscolher(d.arg, d.arg2, alvo); };
ACOES.avTestar = function () { avTestar(); };

/* Ao abrir o back office: este aparelho acerta-se com quem entrou (fora da
   secção, que o faz ao abrir), e um aviso tocado com a app aberta leva ao
   sítio dele (a mensagem vem do /equipa/avisos-sw.js). */
document.addEventListener('DOMContentLoaded', function () {
  if (seccao !== 'avisos') avSubscricao().then(function (s) { if (s) return pedir(AV_API).then(function (d) { return avAcertar(d.chave); }); }).catch(function () {});
});
if ('serviceWorker' in navigator && navigator.serviceWorker.addEventListener) {
  navigator.serviceWorker.addEventListener('message', function (e) {
    var h = /^\/equipa(#.*)?$/.exec(String((e.data && e.data.abrir) || ''));
    if (!h || !h[1]) return;
    location.hash = h[1];
    var a = lerEndereco();
    ir(a.seccao, a.resto);
  });
}
`;
