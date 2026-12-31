/* Os proprietarios sao os utilizadores: perfil proprio e quotas por proposta. */
'use strict';

/* ---------------- proprietários = utilizadores ---------------- */

// a página "Proprietários" desaparece: cada utilizador gere o seu perfil
NAV_GROUPS.forEach(function (g) { g.ids = g.ids.filter(function (id) { return id !== 'owners'; }); });
if (tab === 'owners') tab = 'dashboard';
buildNav();

var _delPerson = delPerson;
delPerson = function (kind, id) {
  if (kind === 'owner') {
    if (CW.user && id === CW.user.id) return toast('Este perfil és tu — podes editá-lo, não apagá-lo.');
    var per = (db.owners || []).find(function (x) { return x.id === id; });
    if (per && per._userId) return toast('Este proprietário é um utilizador ligado — para o remover, desfaz a partilha em Casas → Pessoas → Proprietários.');
  }
  _delPerson(kind, id);
};

// indicativos telefónicos para o seletor de país do perfil
var DIAL_CODES = [
  ['+351', 'Portugal'], ['+34', 'Espanha'], ['+33', 'França'], ['+49', 'Alemanha'],
  ['+44', 'Reino Unido'], ['+41', 'Suíça'], ['+352', 'Luxemburgo'], ['+32', 'Bélgica'],
  ['+31', 'Países Baixos'], ['+353', 'Irlanda'], ['+39', 'Itália'], ['+1', 'EUA / Canadá'],
  ['+55', 'Brasil'], ['+244', 'Angola'], ['+258', 'Moçambique'], ['+238', 'Cabo Verde'],
  ['+245', 'Guiné-Bissau'], ['+239', 'São Tomé e Príncipe'], ['+670', 'Timor-Leste'], ['+853', 'Macau'],
];

/* mete um seletor de indicativo de país à frente do campo do telefone no modal de
   perfil, separando o indicativo que já lá estiver escrito do resto do número
   (mexe no DOM: embrulha campo e seletor numa linha, a .cw-tel). O seletor é o
   menu da app (componentes.js:sel), e não um <select> nativo — a regra da casa,
   e o nativo ficava fora da linguagem (cantos retos, contorno preto) ao lado
   do campo. O indicativo escolhido fica no campo escondido cw_cc, de onde o
   onSave do perfil o lê. Os tamanhos vêm da folha de estilos (estilos.css:.cw-tel),
   e não do style do JavaScript. O rótulo passa a ser do campo do número (o for),
   e o menu diz o que é pelo aria-label. Não faz nada se o campo não existir ou
   se o seletor já tiver sido injetado.
   Devolve: nada — injeta o seletor no DOM do modal do perfil. */
function injectPhoneCountry() {
  var inp = document.getElementById('pe_phone');
  if (!inp || document.getElementById('cw_cc')) return;
  var cur = String(inp.value || '').trim(), code = '+351', rest = cur;
  var byLen = DIAL_CODES.map(function (d) { return d[0]; }).sort(function (a, b) { return b.length - a.length; });
  for (var i = 0; i < byLen.length; i++) {
    if (cur.indexOf(byLen[i]) === 0) { code = byLen[i]; rest = cur.slice(byLen[i].length).trim(); break; }
  }
  var row = document.createElement('div');
  row.className = 'cw-tel';
  row.innerHTML = sel('cw_cc', code, DIAL_CODES.map(function (d) { return { v: d[0], label: d[0] + ' ' + d[1] }; }), '', 'rascunho');
  var bot = row.querySelector ? row.querySelector('.selbtn') : null;
  if (bot) { bot.setAttribute('aria-label', 'Indicativo do país'); bot.setAttribute('aria-describedby', 'lab_cw_cc'); }
  /* o placeholder passa a ser um exemplo do número («Ex: …», como todos os
     exemplos da app): o «opcional» que ele dizia
     sobe para o rótulo, como nos outros campos com exemplo (o rótulo é o texto
     do <label> que embrulha o campo, e fica onde está) */
  var lab = inp.parentNode, txt = lab && lab.firstChild;
  if (txt && txt.nodeType === 3 && txt.nodeValue.indexOf('opcional') < 0) txt.nodeValue = txt.nodeValue.trim() + ' (opcional)';
  /* dentro do <label> o primeiro controlo passa a ser o botão do menu: o for
     devolve o rótulo ao campo do número */
  if (lab && lab.tagName === 'LABEL') lab.htmlFor = 'pe_phone';
  inp.parentNode.insertBefore(row, inp);
  row.appendChild(inp);
  inp.value = rest;
  inp.placeholder = 'Ex: 912 345 678';
}

/* ---- a foto de perfil (KAN-565) ---- */

/* As fotos que já chegaram, por conta: {chave: 'conta/versão', url: object
   URL ('' enquanto não chega), em: quando se pediu}. Só em memória: a foto de
   outra pessoa não fica guardada neste aparelho, e sai com o estado que a
   deixa de trazer (CW.arrumarFotos). */
var FOTOS = {};
// passado este tempo, uma foto que não chegou (sem rede) volta a pedir-se (ms)
var FOTO_REPETE = 30000;
// o lado do quadrado que sobe para o servidor (px)
var FOTO_LADO = 256;

/* A foto de uma conta para o avatarFoto (componentes.js). Se o estado diz que
   a posso ver e ainda não está cá, pede-a em fundo.
   Recebe: conta — o id da conta.
   Devolve: {chave, url} (url '' enquanto não chega), ou null sem foto. */
CW.fotoDaConta = function (conta) {
  var fotos = (CW.user && CW.state && CW.state.fotos) || {};
  var v = Object.prototype.hasOwnProperty.call(fotos, conta) ? fotos[conta] : '';
  if (!/^[a-f0-9]{32}$/.test(String(v || ''))) return null;
  var chave = conta + '/' + v, f = FOTOS[conta];
  if (!f || f.chave !== chave) { largarFoto(conta); f = FOTOS[conta] = { chave: chave, url: '', em: 0 }; }
  if (!f.url && !(Date.now() - f.em < FOTO_REPETE)) pedirFoto(f, conta, v);
  return { chave: f.chave, url: f.url };
};

/* Vai buscar uma foto (GET /api/foto/<conta>/<versão>) e põe-na nos avatares
   que já estão no ecrã à espera dela. Uma que não chega, ou que o browser não
   lê, deixa ficar as iniciais.
   Recebe: f — a entrada de FOTOS; conta; v — a versão.
   Devolve: Promise que acaba quando chegou ou falhou. */
function pedirFoto(f, conta, v) {
  f.em = Date.now();
  return fetch('/api/foto/' + encodeURIComponent(conta) + '/' + v, { headers: cabecalhosDaSessao(), credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.blob() : null; })
    .then(function (b) { return b && b.size ? fotoQueSeLe(b) : ''; })
    .then(function (url) {
      if (!url) return;
      if (FOTOS[conta] !== f || f.url) return URL.revokeObjectURL(url);   // entretanto mudou, ou deixei de a poder ver
      f.url = url;
      fotosNoEcra(function (img) {
        if (img.getAttribute('data-foto') === f.chave) { img.src = url; img.hidden = false; }
      });
    })
    .catch(function () { /* sem rede: ficam as iniciais, e a próxima pintura tenta outra vez */ });
}

/* O endereço de uma imagem descarregada, só depois de o browser a abrir: uma
   estragada não tapa as iniciais.
   Recebe: b — o Blob.
   Devolve: Promise do object URL, ou de '' quando não se lê. */
function fotoQueSeLe(b) {
  var url = URL.createObjectURL(b);
  if (typeof Image !== 'function') return Promise.resolve(url);
  var im = new Image();
  im.src = url;
  if (typeof im.decode !== 'function') return Promise.resolve(url);
  return im.decode().then(function () { return url; }, function () { URL.revokeObjectURL(url); return ''; });
}

/* Corre uma função em cada foto de perfil que está no ecrã.
   Recebe: fazer — recebe o <img>.
   Devolve: nada. */
function fotosNoEcra(fazer) {
  [].slice.call(document.querySelectorAll('img.av-foto') || []).forEach(fazer);
}

/* Larga da memória a foto de uma conta.
   Recebe: conta — o id. Devolve: nada. */
function largarFoto(conta) {
  var f = FOTOS[conta];
  if (f && f.url) try { URL.revokeObjectURL(f.url); } catch (e) {}
  delete FOTOS[conta];
}

/* O estado mudou: o que já não vem nele (a partilha acabou, a foto mudou ou
   foi removida, saí da conta) sai da memória e do ecrã, sem esperar pela
   próxima pintura.
   Devolve: nada. */
CW.arrumarFotos = function () {
  var fotos = (CW.state && CW.state.fotos) || {};
  Object.keys(FOTOS).forEach(function (conta) {
    if (FOTOS[conta].chave !== conta + '/' + fotos[conta]) largarFoto(conta);
  });
  fotosNoEcra(function (img) {
    var p = String(img.getAttribute('data-foto') || '').split('/');
    if (fotos[p[0]] !== p[1]) img.remove();
  });
};

/* A linha da foto, no topo de «O meu perfil»: como ela está agora, e os
   botões. A foto muda logo que se escolhe, sem esperar pelo «Guardar» da
   ficha: é da conta, e não um campo do formulário.
   Recebe: ocupado (opcional) — true enquanto sobe ou se remove.
   Devolve: o HTML de dentro do #pf_foto. */
function perfilFotoHtml(ocupado) {
  var eu = CW.user, tem = !!avatarFoto(eu.id);
  // aria-disabled e não disabled: um botão desativado perde o foco. A trava é ele ficar sem ação
  var trava = ocupado ? ' aria-busy="true" aria-disabled="true"' : '';
  return '<span class="avatar pes-av pes-av-g" aria-hidden="true">' + avatarDentro(eu.name || eu.email, eu.id) + '</span>' +
    '<div class="pf-foto-txt"><div class="pf-foto-bots">' +
      '<button type="button" class="btn sm" id="pf_foto_por"' + trava + (ocupado ? '>' : ' data-toca="nada" data-click="abrirSeletorFicheiros(\'pf_foto_in\')">') +
        ic('photo', 14) + (ocupado ? ' A guardar…' : tem ? ' Trocar foto' : ' Adicionar foto') + '</button>' +
      (tem ? '<button type="button" class="btn sm ghost"' + trava + (ocupado ? '' : ' data-toca="dados" data-click="CW.removerFoto()"') + ' aria-label="Remover foto">Remover</button>' : '') + '</div>' +
    '<p class="hint">Só a vê quem tem uma partilha aceite contigo. Fica guardada logo que a escolhes.</p>' +
    '<p class="erro-campo" id="pf_foto_erro" role="alert"></p></div>';
}

/* Pinta (ou repinta) a linha da foto, se «O meu perfil» estiver aberto.
   Recebe: ocupado (opcional) — como no perfilFotoHtml; erro (opcional) — a
   frase a mostrar por baixo.
   Devolve: nada. */
function pintarPerfilFoto(ocupado, erro) {
  var el = document.getElementById('pf_foto');
  if (!el) return;
  var foco = typeof el.contains === 'function' && el.contains(document.activeElement);
  el.innerHTML = perfilFotoHtml(ocupado);
  var b = foco && document.getElementById('pf_foto_por');
  if (b) b.focus();   // quem está no teclado não volta ao princípio da janela
  var e = document.getElementById('pf_foto_erro');
  if (e && erro) e.textContent = erro;
}

/* Põe a linha da foto no topo do formulário do perfil, com o seletor de
   ficheiros escondido ao lado (fora do que se repinta: o seletor aberto não
   perde o input). O retrato da janela tira-se outra vez: a foto não é um
   campo por gravar, e fechar não pergunta por ela.
   Devolve: nada — mexe no DOM da janela. */
function injectPerfilFoto() {
  var nome = document.getElementById('pe_name');
  var form = nome && nome.closest ? nome.closest('.form') : null;
  if (!form || document.getElementById('pf_foto')) return;
  form.insertAdjacentHTML('afterbegin', '<div class="pf-foto" id="pf_foto"></div>' +
    '<input type="file" id="pf_foto_in" accept="image/*" class="u-d-none" aria-label="Escolher a foto de perfil" data-change="CW.escolherFoto(this)">');
  pintarPerfilFoto(CW._fotoAMudar);
  var L = modalTop();
  if (L && L.el) L.snap = modalSnap(L.el);
}

/* Corta uma imagem ao centro, num quadrado, e escreve-a outra vez a
   FOTO_LADO px. O que sobe é o desenho novo e não o ficheiro da pessoa: a
   localização e o resto que a câmara lá deixou não saem do aparelho.
   Recebe: f — o File escolhido.
   Devolve: Promise do Blob JPEG; rejeita quando o browser não lê a imagem. */
function quadradoDaFoto(f) {
  return createImageBitmap(f).then(function (bm) {
    var lado = Math.min(bm.width, bm.height);
    if (!lado) throw new Error('imagem vazia');
    var c = document.createElement('canvas');
    c.width = c.height = FOTO_LADO;
    var x = c.getContext('2d');
    x.fillStyle = '#fff';   // um PNG transparente não fica com o fundo preto no JPEG
    x.fillRect(0, 0, FOTO_LADO, FOTO_LADO);
    x.imageSmoothingQuality = 'high';
    x.drawImage(bm, (bm.width - lado) / 2, (bm.height - lado) / 2, lado, lado, 0, 0, FOTO_LADO, FOTO_LADO);
    try { bm.close(); } catch (e) {}
    return new Promise(function (ok, falha) {
      c.toBlob(function (b) { if (b) ok(b); else falha(new Error('sem imagem')); }, 'image/jpeg', 0.86);
    });
  });
}

/* A foto da conta mudou neste aparelho: o estado fica a sabê-lo já (o
   servidor confirma-o na leitura seguinte) e repintam-se a gaveta, o ecrã e
   a linha do perfil.
   Recebe: versao — a nova, ou '' sem foto; blob (opcional) — a imagem que
   subiu, para não a pedir outra vez.
   Devolve: nada. */
function fotoMudou(versao, blob) {
  var eu = CW.user.id;
  if (versao) CW.state.fotos[eu] = versao; else delete CW.state.fotos[eu];
  CW.arrumarFotos();
  if (versao && blob) largarFoto(eu);   // uma leitura do estado pode ter chegado antes e já a ter pedido
  if (versao && blob) FOTOS[eu] = { chave: eu + '/' + versao, url: URL.createObjectURL(blob), em: Date.now() };
  buildNav(); render();
  pintarPerfilFoto();
}

/* O que se diz quando a foto não mudou.
   Recebe: e — o erro da api (sem .status, não houve resposta: sem rede).
   Devolve: a frase. */
function fraseDaFoto(e) {
  return e && e.status ? e.message : 'Não há ligação, e a foto ficou como estava. Tenta outra vez quando tiveres rede.';
}

/* Uma mudança da foto de cada vez: trava os botões, corre-a e mostra o
   resultado — só se a sessão ainda for a mesma.
   Recebe: fazer — devolve a Promise da mudança, que resolve para a função
   que a aplica aqui; aviso — a frase de quando correu bem.
   Devolve: Promise de true quando mudou. */
function mudarFoto(fazer, aviso) {
  if (!CW.user || CW._fotoAMudar) return Promise.resolve(false);
  var eu = CW.user.id;
  CW._fotoAMudar = true;
  pintarPerfilFoto(true);
  return fazer().then(function (aplicar) {
    CW._fotoAMudar = false;
    if (!CW.user || CW.user.id !== eu) return false;
    aplicar();
    toast(aviso);
    return true;
  }, function (e) {
    CW._fotoAMudar = false;
    pintarPerfilFoto(false, e && e.daImagem ? e.message : fraseDaFoto(e));
    return false;
  });
}

/* A foto escolhida no seletor de ficheiros: corta-se, sobe e fica. Sem rede
   não fica nada por enviar: diz-se, e a pessoa tenta outra vez.
   Recebe: input — o <input type="file"> (o this da ação).
   Devolve: Promise de true quando ficou. */
CW.escolherFoto = function (input) {
  var f = input && input.files && input.files[0];
  try { input.value = ''; } catch (e) {}
  if (!f) return Promise.resolve(false);
  return mudarFoto(function () {
    return Promise.resolve().then(function () { return quadradoDaFoto(f); }).catch(function () {
      var e = new Error('Esta imagem não se deixa ler. Experimenta um JPEG, um PNG ou um WebP.');
      e.daImagem = true;
      throw e;
    }).then(function (blob) {
      return api('PUT', '/api/me/foto', blob).then(function (r) { return function () { fotoMudou(r.versao, blob); }; });
    });
  }, 'Foto de perfil guardada.');
};

/* Remove a foto de perfil. A da conta Google também não volta sozinha.
   Devolve: Promise de true quando saiu. */
CW.removerFoto = function () {
  return mudarFoto(function () {
    return api('DELETE', '/api/me/foto').then(function () { return function () { fotoMudou(''); }; });
  }, 'Foto de perfil removida.');
};

/* abre "O meu perfil": a ficha de proprietário do próprio utilizador (criada na hora
   se faltar, com nome e email da conta a entrarem nos campos vazios), com o seletor
   de indicativo no telefone e a foto de perfil no topo (injectPerfilFoto). Embrulha o onSave do modal para juntar indicativo e
   número antes de gravar. Sem sessão iniciada, abre antes o ecrã de entrada.
   Devolve: nada — abre o modal do perfil (ou o ecrã de entrada). */
CW.editProfile = function () {
  if (!CW.user) return showAuth();
  /* a ficha de pessoa é dos Inquilinos e dos Proprietários (o mesmo
     ficheiro): basta um deles ligado nesta conta; com os dois desligados não
     há formulário para abrir, e diz-se pelo nome de quem guarda o perfil */
  var fichaDe = servicoLigado('owners') ? 'owners' : 'tenants';
  if (!servicoLigado(fichaDe)) return avisoComAjuda(hintServicoDesligado('owners'), 'servico-desligado');
  var meP = (db.owners || []).find(function (o) { return o.id === CW.user.id; });
  if (!meP) {
    meP = normPerson({ name: CW.user.name || '' });
    meP.id = CW.user.id;
    db.owners.push(meP);
  }
  /* o que a conta já sabe não se pergunta outra vez: o email do registo ou
     do Google e o nome entram sozinhos nos campos vazios */
  if (!meP.email && CW.user.email) meP.email = CW.user.email;
  if (!meP.name && CW.user.name) meP.name = CW.user.name;
  chamarServico(fichaDe, 'personModal', 'owner', CW.user.id);
  try { modalTop().el.querySelector('.head h2').textContent = 'O meu perfil'; } catch (e) {}
  injectPhoneCountry();
  injectPerfilFoto();
  // junta indicativo + número antes de o formulário recolher o campo
  var orig = onSave;
  onSave = function () {
    var inp = document.getElementById('pe_phone'), cc = document.getElementById('cw_cc');
    var n = inp ? String(inp.value || '').trim() : '';
    if (inp && cc) inp.value = n ? cc.value + ' ' + n : '';
    orig();
    // se a validação travou o fecho, repõe só o número (sem duplicar o indicativo)
    var still = document.getElementById('pe_phone');
    if (still) still.value = n;
  };
};

/* ---- divisão de quotas nos imóveis partilhados (com confirmação) ---- */

/* A secção dos proprietários do formulário do imóvel, com contas, entra pelo
   ponto de extensão que o formulário pede (imovel.js:donosDoFormulario). Era
   uma expressão regular por cima do HTML do formulário, que deixou de casar
   sem erro nenhum quando o título da secção mudou. Sem sessão, os
   proprietários são fichas locais, e fica a secção do formulário.
   Devolve: o HTML da secção, ou '' sem sessão. */
donosDoFormulario = function () { return CW.user ? cwOwnersBlock() : ''; };

/* HTML da secção "Proprietários e quotas" do formulário do imóvel, na versão
   com contas: quotas atuais (da casa toda, com os donos fora da app a abater)
   e, se houver proposta pendente, as novas — com os de fora e o dia em que
   começam, se ela os traz (imovel.js:imvQuotasDaProposta) — e os botões de
   confirmar/rejeitar (ou cancelar, para quem já confirmou); sem proposta, o
   botão de propor. Com um só dono (um imóvel novo incluído), a própria
   pergunta «Há outros donos fora da app?», que se responde e grava com o
   imóvel (imovel.js:imvQuotasSoTeu, D08, N059 — a janela das quotas fica
   para mais de uma conta), e explica como partilhar.
   Lê o imóvel "vivo" da base, não o rascunho do formulário. É um grupo do
   formulário (.sect, como os outros), com o título no cabeçalho.
   Devolve: o HTML (texto) da secção, pronto a entrar no corpo do formulário. */
function cwOwnersBlock() {
  var p = pForm;
  var live = (db.properties || []).find(function (x) { return x.id === p.id; }) || p;
  var parts = live.ownerIds || [];
  var myId = CW.user ? CW.user.id : '';
  // quem não é comproprietário (um colaborador com house.edit) não vê quotas
  // nem propostas: são dos donos
  // o cargo e os colaboradores são do serviço Colaboradores: desligado nesta
  // conta, a secção fala só das quotas e não aponta para um separador que não há
  var colab = servicoLigado('colaboradores');
  var grupo = function (titulo, dentro) {
    return '<div class="sect imv-grupo cw-donos"><div class="imv-sec-cab"><h3>' + titulo + '</h3></div>' + dentro + '</div>';
  };
  if (myId && parts.length && parts.indexOf(myId) < 0) {
    return grupo('Proprietários', '<div class="hint">Imóvel de <b>' + esc(live._sharedFrom || '') +
      '</b> — as quotas são dos comproprietários.' + (colab && live._cargo ? ' Colaboras aqui como <b>' + esc(live._cargo) + '</b>.' : '') + '</div>');
  }
  // ao dono, quem colabora neste imóvel (a gestão fica no separador Colaboradores)
  var colabs = colab ? (live._colaboradores || []) : [];
  var colabHtml = colabs.length
    ? '<div class="hint">Colaboradores: ' + esc(colabs.map(function (c) { return c.name + (c.roleName ? ' (' + c.roleName + ')' : ''); }).join(', ')) +
      '. <a href="#" class="u-c-v-accent" data-toca="ecra" data-click="event.preventDefault();cwGerirColaboradores()">Gerir</a></div>'
    : '';
  if (parts.length < 2) {
    // a pergunta dos donos fora da app é dos Imóveis (imovel.js:imvQuotasSoTeu)
    return grupo('Proprietários', '<div class="hint">Este imóvel é só teu na app.</div>' +
      (servicoLigado('properties') ? imvQuotasSoTeu(live, myId) : '') +
      // como o partilhar com outra conta (imovel.js:imvFrasePartilhar)
      (servicoLigado('properties') && typeof imvFrasePartilhar === 'function' ? imvFrasePartilhar(live) : '') + colabHtml);
  }
  var prp = (CW.state.proposals || []).filter(function (x) { return x.houseId === p.id; })[0];
  // uma proposta igual à divisão de hoje não pede nada (KAN-127-7, imovel.js:imvPropostaSemMudanca)
  if (prp && typeof imvPropostaSemMudanca === 'function' && imvPropostaSemMudanca(live, prp)) prp = null;
  // as quotas de agora e as da proposta, com os de fora e o dia (imovel.js:imvQuotasDaProposta)
  var rows = servicoLigado('properties') ? imvQuotasDaProposta(live, parts, prp, myId) : '';
  var foot;
  if (prp) {
    var meOk = prp.approvals.indexOf(myId) > -1;
    var waiting = parts.filter(function (u) { return prp.approvals.indexOf(u) < 0; })
      .map(function (u) { return esc((owner(u) || { name: u }).name); });
    if (!meOk) {
      foot = fraseDaPropostaPorConfirmar(prp) +
        '<div class="imv-botoes">' +
        '<button type="button" class="btn primary sm" data-toca="dados" data-click="CW.answerProposal(\'' + p.id + '\',1)">Confirmar nova divisão</button>' +
        '<button type="button" class="btn sm" data-toca="dados" data-click="CW.answerProposal(\'' + p.id + '\',0)">Rejeitar</button></div>';
    } else {
      foot = '<div class="hint">Nova divisão proposta — à espera de: <b>' + waiting.join(', ') + '</b>.</div>' +
        '<div class="imv-botoes"><button type="button" class="btn sm" data-toca="dados" data-click="CW.answerProposal(\'' + p.id + '\',0)">Cancelar proposta</button></div>';
    }
  } else {
    foot = '<div class="imv-botoes"><button type="button" class="btn sm" data-toca="camada" data-click="CW.proposeShares(\'' + p.id + '\')">Propor nova divisão</button></div>' +
      '<div class="hint">As quotas novas só entram em vigor depois de todos os comproprietários confirmarem.</div>';
  }
  return grupo('Proprietários e quotas', '<div class="cw-donos-quotas">' + rows + '</div>' + foot + colabHtml);
}

/* O que se lê de uma proposta que me falta confirmar: quem a fez, quando
   vale, e o que confirmar abre a quem criou o imóvel. Está no formulário do
   imóvel (cwOwnersBlock) e na janela de responder (CW.quotasVer).
   Recebe: prp — a proposta. Devolve: o HTML da nota. */
function fraseDaPropostaPorConfirmar(prp) {
  return '<div class="hint"><b>' + esc(prp.proposedByName) + '</b> propôs esta nova divisão. Só entra em vigor quando todos os comproprietários confirmarem.' +
    (typeof fraseDoPerfilAoCriador === 'function' ? fraseDoPerfilAoCriador(prp.houseId) : '') + '</div>';
}

/* A janela de responder a uma proposta de quotas, do sino e dos «Pedidos por
   responder» da Visão geral: a quota de cada um, a de agora e a nova, desde
   quando vale (imovel.js:imvQuotasDaProposta), e o Confirmar e o Rejeitar no
   rodapé. Uma proposta que já não espera por mim (respondida noutro aparelho,
   cancelada) diz-se num aviso.
   Recebe: hid — o id do imóvel.
   Devolve: nada — abre a janela por cima do que houver. */
CW.quotasVer = function (hid) {
  var prp = notifQuotas().filter(function (x) { return x.houseId === hid; })[0], p = prop(hid);
  if (!prp || !p) return toast('Esta proposta já não está à espera da tua resposta.');
  var linhas = servicoLigado('properties') ? imvQuotasDaProposta(p, p.ownerIds || [], prp, meuId()) : '';
  var j = jsq(hid), L = openModal('Novas quotas · ' + (p.name || 'Sem nome'),
    '<div class="form"><div class="cw-donos-quotas">' + linhas + '</div>' + fraseDaPropostaPorConfirmar(prp) + '</div>',
    '<button type="button" class="btn" data-toca="dados" data-click="CW.quotasResponder(\'' + j + '\',0)">Rejeitar</button>' +
    '<button type="button" class="btn primary" data-toca="dados" data-click="CW.quotasResponder(\'' + j + '\',1)">Confirmar</button>');
  if (L) L.quotas = hid;
};

/* A resposta dada na janela das quotas (CW.quotasVer): fecha-a, e ao sino que
   estiver por baixo, e só depois responde, para os botões não ficarem à vista
   de um pedido já respondido.
   Recebe: hid — o id do imóvel; accept — 1 confirma, 0 rejeita.
   Devolve: a promessa do CW.answerProposal. */
CW.quotasResponder = function (hid, accept) {
  if (modalTop() && modalTop().quotas) closeModal();
  if (modalTop() && modalTop().title === 'Pede atenção') closeModal();
  return CW.answerProposal(hid, accept);
};

/* «Gerir» os colaboradores, a partir do grupo dos proprietários do formulário
   do imóvel: muda para o separador Colaboradores, que fecha as janelas todas.
   Fechá-las de uma vez (closeAllModals, sem origem) saltava o «Sair sem
   guardar?» e deitava fora, sem uma palavra, o que se tinha escrito no
   formulário. Por isso, com alterações na janela de cima (a mesma conta do
   componentes.js:closeModal), pergunta primeiro; sem alterações, segue já.
   Devolve: nada — muda de separador, ou abre a pergunta. */
function cwGerirColaboradores() {
  var L = modalTop();
  var mexido = !!L && L.tocado && L.snap != null && modalSnap(L.el) !== L.snap &&
    !(typeof navigator !== 'undefined' && navigator.webdriver);
  if (!mexido) return cwSairParaColaboradores();
  openModal('Sair sem guardar?',
    '<div class="hint u-fs-14px">Tens alterações por guardar nesta janela. Se fores agora para os colaboradores, perdes estas alterações.</div>',
    '<button type="button" class="btn" data-toca="ecra" data-click="cwSairParaColaboradores()">Sair sem guardar</button>' +
    '<button type="button" class="btn primary" data-toca="camada" data-click="closeModal()">Continuar a editar</button>');
}

/* A saída para os Colaboradores: fecha as janelas todas, sem perguntar (quem
   chega aqui já respondeu, ou não tinha nada por guardar), e muda de separador.
   Devolve: nada — muda de separador. */
function cwSairParaColaboradores() {
  closeAllModals();
  go('colaboradores');
}

// se o modal do imóvel hid estiver aberto, recolhe o que está escrito e repinta-o —
// é assim que uma proposta acabada de chegar aparece sem fechar o formulário.
// Recebe: hid — o id do imóvel (a casa) cujo modal interessa.
// Devolve: nada — recolhe e repinta o modal, se for o desse imóvel.
function refreshPropModal(hid) {
  try {
    // o formulário do imóvel é dos Imóveis: só com esse serviço ligado nesta conta
    if (servicoLigado('properties') && modalStack.length && pForm && pForm.id === hid) { collectProp(); repaintProp(); }
  } catch (e) {}
}

/* Envia a proposta de divisão de quotas da casa hid: só entra em vigor quando
   todos os comproprietários confirmarem. É o único sítio que fala com a rota
   da proposta — a ficha do imóvel (CW.proposeShares) e o modal das partilhas
   (partilha.js:CW.sharesModal) passam por aqui.
   Recebe: hid — o id da casa; shares — {userId: percentagem}, a somar 100;
   extra (opcional) — {fora, desde}: os comproprietários fora da app (null,
   [] ou [{id?, nome, quota}], só quando mudam) e o primeiro dia das quotas
   novas ('AAAA-MM-DD', só quando a mudança tem data; 'sempre' quando valem
   também para trás — a primeira resposta e quem acabou de entrar, N018/N019),
   e movimentos: o que acontece aos movimentos antigos divididos por quotas
   ('antigas', 'entrada' ou 'novas', imovel.js:imvPerguntarMovimentos)
   — worker/src/rotas/casas.js:propostaDoCorpo.
   Devolve: a promessa da API (POST /api/houses/:hid/proposal). */
function enviarProposta(hid, shares, extra) {
  var corpo = { shares: shares };
  if (extra && extra.fora !== undefined) corpo.fora = extra.fora;
  if (extra && extra.desde) corpo.desde = extra.desde;
  if (extra && extra.movimentos) corpo.movimentos = extra.movimentos;
  return api('POST', '/api/houses/' + hid + '/proposal', corpo);
}

/* Uma divisão que o servidor acabou de aplicar, posta já no imóvel com a
   regra dele (worker/src/lib/acesso.js:aplicarQuotas): o período que acaba
   fecha-se na véspera do dia em que a nova começa (hoje, sem dia), os de fora
   que estavam por confirmar passam a ser os confirmados também para trás
   quando não há dia, e com 'sempre' o estado de antes não fica guardado e os
   períodos abertos só porque alguém entrou na app saem. São as contas que o
   formulário sem nuvem já faz (imovel.js:imvFecharQuotas). A leitura traz a
   seguir o que o servidor guardou, e é esse que fica.
   Recebe: hid — o id da casa; d — {shares, fora (se mudam), desde, movimentos}.
   Devolve: true quando a pôs; false quando a casa já não está na base. */
function divisaoEmVigorAqui(hid, d) {
  var p = prop(hid);
  if (!p || !d) return false;
  var antes = { ownerIds: (p.ownerIds || []).slice(), ownerShares: Object.assign({}, p.ownerShares), comproprietariosFora: p.comproprietariosFora };
  var muda = d.fora !== undefined, sempre = d.desde === 'sempre';
  if (Array.isArray(d.fora) && (sempre || !d.desde)) {
    if (!Array.isArray(antes.comproprietariosFora)) antes.comproprietariosFora = d.fora;
    p.quotasHist = (p.quotasHist || []).map(function (e) { return e && !Array.isArray(e.fora) ? Object.assign({}, e, { fora: d.fora }) : e; });
  }
  p.ownerShares = Object.assign({}, d.shares);
  if (muda) p.comproprietariosFora = d.fora;
  if (sempre) {
    // a marca de quem entrou só vem no estado (o normQuotasHist do cliente tira-a)
    var h = listaDoEstado(CW.state, 'houses').find(function (x) { return x.id === hid; }), deEntrada = {};
    ((h && h.data && h.data.quotasHist) || []).forEach(function (e) {
      if (e && Array.isArray(e.entrada) && e.entrada.some(function (u) { return (p.ownerIds || []).indexOf(u) > -1; })) deEntrada[e.ate] = 1;
    });
    p.quotasHist = (p.quotasHist || []).filter(function (e) { return !(e && deEntrada[e.ate]); });
  } else if (servicoLigado('properties')) imvFecharQuotas(p, antes, d.desde || today(), d.movimentos);
  camposDoServidorAqui(hid);
  return true;
}

/* Uma proposta de divisão que acabou de seguir, posta já no ecrã: a que
   espera pelos outros fica por confirmar (uma por casa: a nova toma o lugar
   da que lá estava), com o meu sim dado; a que o servidor aplicou logo — um
   dono só, ou a divisão igual à de hoje (igual), que fica com as quotas de
   hoje e não com as escritas — entra em vigor. Quem chama repinta e lê
   (nucleo.js:aposAcao).
   Recebe: hid, shares, extra — os que foram para enviarProposta; r — a
   resposta ({applied, igual}).
   Devolve: nada — mexe em CW.state.proposals e na casa. */
function propostaSeguiuAqui(hid, shares, extra, r) {
  var o = extra || {}, d = { houseId: hid, proposedBy: CW.user.id, proposedByName: CW.user.name || '', shares: shares,
    approvals: [CW.user.id], createdAt: Date.now(), desde: o.desde || null };
  if (o.movimentos) d.movimentos = o.movimentos;
  if (o.fora !== undefined) d.fora = o.fora;
  CW.state.proposals = listaDoEstado(CW.state, 'proposals').filter(function (x) { return x.houseId !== hid; });
  if (!r || !r.applied) { CW.state.proposals.push(d); return; }
  if (r.igual) {
    if (!o.desde && o.fora === undefined) return;
    d.shares = (prop(hid) || {}).ownerShares || {};
  }
  divisaoEmVigorAqui(hid, d);
}

/* A janela das quotas da casa hid (D08, D29, D93): é dos Imóveis
   (imovel.js:imvPropostaAbrir — as percentagens da casa toda, os donos fora
   da app e desde quando valem); daqui só sai pela rota (enviarProposta).
   Sem os Imóveis nesta conta, segue para a próxima proposta em fila.
   Recebe: hid — o id da casa; fromShare (opcional) — depois de uma partilha
   ({entrou: [ids]} com quem entrou, ou verdadeiro): a janela pergunta desde
   quando quem entrou é dono (imovel.js:imvPropostaAbrir).
   Devolve: nada — abre o modal; o envio à API acontece no Guardar. */
CW.proposeShares = function (hid, fromShare) {
  return servicoLigado('properties') ? imvPropostaAbrir(hid, fromShare) : nextShareProposal();
};

/* responde à proposta de divisão pendente da casa hid: com accept confirma (e avisa
   se, sendo o último, a divisão entrou logo em vigor, com a minha quota nova), sem
   accept rejeita — que serve também para quem propôs a cancelar. Com a resposta
   da API, a proposta e a divisão mudam logo no ecrã (divisaoEmVigorAqui), com o
   aviso, e o estado lê-se por trás (KAN-576).
   Recebe: hid — o id da casa; accept — 1/verdadeiro confirma, 0/falso rejeita.
   Devolve: a promessa — resolve depois de repintar o modal (o modal das
   partilhas repinta a seguir o seu bloco: partilha.js:CW.shareResponder). */
CW.answerProposal = function (hid, accept) {
  return api('POST', '/api/houses/' + hid + '/proposal/' + (accept ? 'accept' : 'reject'))
    .then(function (r) {
      r = r || {};
      var p = prop(hid), casa = (p && p.name) || 'este imóvel', emVigor = false;
      var lido = aposAcao(function (st) {
        var pr = listaDoEstado(st, 'proposals').find(function (x) { return x.houseId === hid; });
        if (accept && !r.applied) {
          if (pr && pr.approvals.indexOf(meuId()) < 0) pr.approvals.push(meuId());
          return;
        }
        st.proposals = st.proposals.filter(function (x) { return x !== pr; });
        if (accept && pr) emVigor = divisaoEmVigorAqui(hid, pr);
      });
      // a proposta que este aparelho ainda não tinha lido: a divisão nova só vem na leitura
      if (accept && r.applied && !emVigor) lido.then(function () { refreshPropModal(hid); });
      // a minha quota só se diz com a divisão nova já no imóvel
      toast(!accept ? 'Proposta rejeitada. As quotas de ' + casa + ' ficam como estavam.'
        : !r.applied ? 'Confirmaste. A nova divisão de ' + casa + ' espera pela resposta dos outros comproprietários.'
        : 'A nova divisão de ' + casa + ' está em vigor.' + (emVigor && servicoLigado('properties') ? ' A tua quota é de ' + imvQuotaTexto(imvQuotasDaCasa(p)[meuId()] || 0) + '.' : ''), { ms: 6000 });
      refreshPropModal(hid);
    })
    .catch(function (e) { avisoComAjuda(e.message, 'quotas-responder', { erro: e }); });
};
