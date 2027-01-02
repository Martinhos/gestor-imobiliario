/* A pagina Seguranca (palavra-passe, sessoes e apagar a conta), a partilha
   entre contas por baixo dos Proprietarios (o meu id, as ligacoes, os
   pedidos e a ligacao de partilha) e as acoes delas. A pagina dos
   Colaboradores (cargos, convites e quem colabora em cada imovel) e as acoes
   dela vivem em colaboradores.js. */
'use strict';

/* ---------------- página "Segurança" ---------------- */

var _vSettings = vSettings;
vSettings = function () {
  if (setPage === 'cloud') return backRow + vCloud();
  if (setPage === 'legal') return backRow + vLegal();
  if (setPage === 'ajuda') return backRow + vAjuda();
  if (setPage === 'faq') return backRow + vFaq();
  if (setPage === 'termos') return backRow + vDoc(L.termos);
  if (setPage === 'privacidade') return backRow + vDoc(L.privacidade);
  return _vSettings();
};

/* O cartão do perfil, no topo da raiz das Definições: a foto de perfil (ou o
   ícone), o nome, e se o NIF já
   está preenchido — é o que os contratos levam do senhorio.
   Devolve: o HTML do cartão (texto). */
function cartaoDoPerfil() {
  var meP = CW.user && (db.owners || []).find(function (o) { return o.id === CW.user.id; });
  var psub = meP && meP.nif ? esc(meP.name) + ' · NIF preenchido' : 'Nome, NIF e contactos para os contratos';
  return '<div class="card tap u-d-flex u-ai-center u-g-13px" data-toca="camada" data-click="CW.editProfile()">' +
    '<span class="avatar">' + ic('crown', 18) + avatarFoto(CW.user && CW.user.id) + '</span>' +
    '<span class="u-fx-1 u-minw-0"><b class="u-d-block">O meu perfil</b><span class="small">' + psub + '</span></span>' +
    '<span class="u-c-v-muted u-tf-rotate-180deg">' + ic('chev', 18) + '</span></div>';
}

/* O número de uma versão da APK, para comparar: «28.0» e «28.0-dev» dão
   28000 (o dev só acrescenta o sufixo).
   Recebe: v — o texto da versão.
   Devolve: o número, ou null quando não se lê. */
function apkNumero(v) {
  var m = /^(\d{1,4})\.(\d{1,3})(?!\d)/.exec(String(v == null ? '' : v));
  return m ? Number(m[1]) * 1000 + Number(m[2]) : null;
}

/* A versão da APK instalada: a que a ponte diz (Android.versaoApk, da 27.0
   em diante).
   Devolve: {texto, numero}, ou null numa APK anterior à 27.0 (ou fora dela). */
function apkInstalada() {
  var A = window.Android, t = '';
  try { if (A && typeof A.versaoApk === 'function') t = String(A.versaoApk() || ''); } catch (e) { t = ''; }
  var n = apkNumero(t);
  return n === null ? null : { texto: t.slice(0, 24), numero: n };
}

/* O cartão da app dentro da APK (KAN-193): a versão instalada, que a «Versão»
   do cartão Rendorium é a da página (a confusão do KAN-189-4), e, quando o
   /versao.json diz uma publicada mais nova (CW.apkPublicada, que
   novidades.js:verificarVersao guarda), o aviso com o botão. O botão chama a
   ponte de descarregar (a APK 28.0 e seguintes: o gestor de transferências
   do Android, com a sessão da app); sem ela, em produção, a ligação para o
   APK no domínio raiz, que abre no browser; no dev, sem ela, nada — o APK de
   dev está atrás da porta, e o browser não tem a sessão de teste.
   Devolve: o HTML do cartão (texto). */
function cartaoDaApkInstalada() {
  var A = window.Android;
  var inst = apkInstalada();
  var pub = window.CW && typeof CW.apkPublicada === 'string' ? CW.apkPublicada : null;
  var nPub = apkNumero(pub);
  var nova = nPub !== null && (inst === null || nPub > inst.numero);
  var emDev = !!(window.CW && CW.ambiente && CW.ambiente !== 'producao');
  var html = '<div class="stat u-b-0"><span>Versão da app</span><b>' + esc(inst ? inst.texto : 'anterior à 27.0') + '</b></div>' +
    '<div class="hint u-mt-9px">A «Versão» do cartão Rendorium é a da página, que se atualiza sozinha. A da app só muda quando instalas uma nova.</div>';
  if (nova) {
    html += '<div class="hint u-mt-9px" id="cwApkNova"><b>Há uma versão nova da app: ' + esc(pub) + '.</b></div>';
    if (A && typeof A.descarregarApk === 'function') {
      html += '<div class="toolbar u-mt-11px"><button type="button" class="btn primary" data-click="CW.descarregarApk()">' + ic('down', 16) + ' Descarregar a versão nova</button></div>';
    } else if (!emDev) {
      html += '<div class="toolbar u-mt-11px"><a class="btn primary u-td-none" href="https://rendorium.com/Rendorium.apk" rel="noopener" data-toca="nada">' + ic('down', 16) + ' Descarregar a versão nova</a></div>';
    } else {
      html += '<div class="hint u-mt-9px">Instala-a como instalaste esta: esta versão da app ainda não a sabe descarregar.</div>';
    }
  } else if (nPub !== null) {
    html += '<div class="hint u-mt-9px">Tens a versão mais recente.</div>';
  }
  return card('App para Android', 'Neste telemóvel', html);
}

/* O botão «Descarregar a versão nova» do cartão da app: a ponte entrega o APK
   ao gestor de transferências do Android, que avisa ao acabar.
   Devolve: nada. */
CW.descarregarApk = function () {
  var A = window.Android;
  if (!A || typeof A.descarregarApk !== 'function') return;
  try { A.descarregarApk(); } catch (e) { avisoComAjuda('Não foi possível descarregar a versão nova.', 'app-atualizar'); }
};

/* O cartão da app no telemóvel, no fim da raiz das Definições: no iPhone,
   como se instala pelo Safari (não aparece aviso nenhum sozinho); fora da
   app Android, o APK; dentro dela, a versão instalada e a nova, quando há
   (cartaoDaApkInstalada). Fora de produção (CW.ambiente, que vem do servidor
   em guia.js) o APK que se descarrega é o de desenvolvimento — «Rendorium
   DEV», com outro applicationId —, e instala-se ao lado do de produção sem o
   substituir; diz-se.
   Devolve: o HTML do cartão (texto). */
function cartaoDaAppNoTelemovel() {
  var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  var standalone = false;
  var emDev = !!(window.CW && CW.ambiente && CW.ambiente !== 'producao');
  var notaDev = emDev
    ? '<div class="hint u-mt-9px"><b>Ambiente de desenvolvimento:</b> esta app é o <b>Rendorium DEV</b>. Instala-se ao lado da app de produção, sem a substituir, e liga-se a este ambiente.</div>'
    : '';
  try { standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; } catch (e) {}
  if (isIOS) {
    return card('App no iPhone', 'Adicionar ao ecrã principal', standalone
        ? '<div class="hint">Já estás a usar a app instalada no ecrã principal.</div>'
        : '<div class="hint">No iPhone a instalação faz-se pelo Safari (não aparece nenhum aviso automático):</div>' +
          '<div class="list u-g-7px u-mt-9px">' +
          '<div class="small"><b>1.</b> Abre este site no <b>Safari</b> — se estiveres dentro de outra app (WhatsApp, Gmail, Instagram…), toca no ícone do browser para abrir no Safari a sério.</div>' +
          '<div class="small"><b>2.</b> Toca no botão <b>Partilhar</b> (quadrado com seta para cima, na barra de baixo).</div>' +
          '<div class="small"><b>3.</b> Desliza e escolhe <b>«Adicionar ao ecrã principal»</b> e confirma.</div></div>' +
          '<div class="hint u-mt-9px">No Chrome do iPhone: menu <b>⋯</b> → «Adicionar ao ecrã inicial». A opção não existe em janelas privadas.</div>');
  }
  if (!window.Android) {
    return card('App para Android', 'A mesma app no telemóvel',
        '<div class="hint">Instala a app no telemóvel: tem o mesmo que vês aqui, e ainda as notificações dos movimentos por confirmar e o seletor de ficheiros do Android (Google Drive incluído). Ao abrires o ficheiro que descarregaste, o Android pede para autorizares a instalação de apps de fora da Play Store: é normal.</div>' +
        notaDev +
        '<div class="hint u-mt-9px">Se já tinhas a app instalada de antes de setembro de 2026, <b>desinstala-a primeiro</b>: a chave de assinatura mudou e o Android recusa a instalação por cima. Antes de desinstalar, entra com a tua conta para os dados ficarem na nuvem, ou guarda uma cópia em <b>Definições → Importar e cópias</b>.</div>' +
        '<div class="toolbar u-mt-11px"><a class="btn primary u-td-none" href="/Rendorium.apk" download data-toca="nada">' + ic('down', 16) + ' Descarregar a app para Android</a></div>');
  }
  return cartaoDaApkInstalada();
}

/* As linhas da nuvem na raiz das Definições, que é uma só e da base
   (definicoes.js:linhaDefinicoes): o perfil e a segurança, a ajuda, as
   perguntas frequentes, o aviso legal e a app no telemóvel. A nuvem escrevia
   a raiz inteira por cima da da base, e a dela tinha esquecido «IRS e
   dedução» e «Filtros comuns». A linha da segurança já não diz o id: ele
   vive nas Pessoas › Proprietários, ao lado do campo de ligar
   (comproprietariosCorpo). */
linhaDefinicoes({ sec: 'conta', ordem: 10, html: cartaoDoPerfil });
linhaDefinicoes({ sec: 'conta', ordem: 20, page: 'cloud', label: 'Segurança', icon: 'lock',
  sub: function () { return CW.user ? 'Palavra-passe, sessões e apagar a conta' : 'Inicia sessão'; } });
linhaDefinicoes({ sec: 'ajuda', ordem: 10, page: 'ajuda', label: 'Ajuda e sugestões', icon: 'ajuda', sub: 'Como se faz, apresentações e pedidos' });
linhaDefinicoes({ sec: 'sobre', ordem: 10, page: 'faq', label: 'Perguntas frequentes', icon: 'info', sub: 'As dúvidas mais comuns, respondidas' });
linhaDefinicoes({ sec: 'sobre', ordem: 30, page: 'legal', label: 'Aviso legal', icon: 'contract', sub: 'Termos e privacidade' });
linhaDefinicoes({ sec: 'sobre', ordem: 60, html: cartaoDaAppNoTelemovel });

// o que aceitar um convite de ligação dá — no cartão da ligação e no aviso da vista geral
var CONVITE_SE_ACEITARES = NOTIF_LIGACAO_SUB;   // o mesmo texto do sino (notificacoes.js)

/* Os botões de um convite de ligação recebido: aceitar e recusar. Servem o
   cartão da ligação (connCard) e o aviso da vista geral (pedidosDashCard).
   Recusar não destrói nada (o outro pode voltar a pedir), por isso é o
   botão secundário, e não o vermelho cheio do que apaga.
   Recebe: c — a ligação, com id.
   Devolve: o HTML dos dois botões (texto). */
function botoesConvite(c) {
  return '<button class="btn primary sm" data-toca="dados" data-click="CW.acceptConn(\'' + jsq(c.id) + '\')">Aceitar</button>' +
    '<button class="btn sm" data-toca="dados" data-click="CW.delConn(\'' + jsq(c.id) + '\',1)">Recusar</button>';
}

/* Uma ligação a outro utilizador, como linha do cartão da partilha entre
   contas (comproprietariosCorpo; o canvas M-Partilha): o avatar com as iniciais
   (e a foto, só com a ligação aceite), o nome, o que se passa e
   os botões certos para o estado dela — convite recebido (aceitar/recusar),
   convite enviado (cancelar, que só retira o convite) ou ligação ativa, com a
   contagem de casas partilhadas em cada sentido, «Casas partilhadas» (o
   modal onde se adiciona e remove casas e se propõe quotas) e, no ⋯,
   «Remover das contas ligadas» (que pergunta antes, CW.delConn).
   Recebe: c — a ligação, com id, status ('pending' ou ativa), incoming,
   peer {id, name, email} e as listas myShares/peerShares.
   Devolve: string de HTML da linha, pronta a inserir com innerHTML. */
function connCard(c) {
  var nome = c.peer.name || c.peer.email || c.peer.id;
  var peer = esc(nome);
  var titulo = peer, sub = '', btns = '', menuHtml = '';
  if (c.status === 'pending' && c.incoming) {
    titulo = peer + ' quer ligar-se a ti';
    sub = CONVITE_SE_ACEITARES;
    btns = botoesConvite(c);
  } else if (c.status === 'pending') {
    sub = 'À espera que aceite o convite.';
    btns = '<button class="btn sm" data-toca="dados" data-click="CW.delConn(\'' + jsq(c.id) + '\',1)">Cancelar</button>';
  } else {
    var mine = (c.myShares || []).length, theirs = (c.peerShares || []).length;
    sub = 'Partilhas ' + mine + ' casa' + (mine === 1 ? '' : 's') + ' · recebes ' + theirs;
    btns = '<button class="btn sm" data-toca="camada" data-click="CW.sharesModal(\'' + jsq(c.id) + '\')">Casas partilhadas</button>';
    menuHtml = menu('cw_conn_' + c.id, [
      { label: 'Remover das contas ligadas', icon: 'trash', danger: true, toca: 'camada', risco: 'destroi', act: "CW.delConn('" + jsq(c.id) + "')" },
    ]);
  }
  return '<div class="pt-linha' + (c.status === 'pending' && c.incoming ? ' pt-convite' : '') + '">' +
    '<span class="avatar pt-av" aria-hidden="true">' + avatarDentro(nome, c.status === 'accepted' ? c.peer.id : '') + '</span>' +
    '<span class="pt-txt"><b class="u-d-block">' + titulo + '</b>' +
      '<span class="small num">' + sub + '</span>' +
      '<span class="small pt-id">código ' + esc(c.peer.id) + '</span></span>' +
    '<span class="pt-acoes">' + btns + menuHtml + '</span></div>';
}

/* ---------------- a ligação de partilha e os pedidos ---------------- */

/* O cartão «A minha ligação de partilha» (o canvas M-Partilha): o título
   com o selo «Ativa», o que a ligação faz, quantos pedidos chegaram por ali,
   e copiar, alterar e desativar; sem ligação, o botão de a criar. O URL só se
   vê na criação — o «Copiar» lê o que ficou no aparelho. Desativar não
   apaga nada que se perca (cria-se outra quando se quiser), por isso é um
   botão como os outros, e não o vermelho do que destrói.
   Recebe: nada (lê CW.state.shareLink).
   Devolve: o HTML do cartão (texto), ou '' com o serviço desligado. */
function ligacaoCard() {
  if (!servicoLigado('colaboradores')) return '';   // a ligação de partilha é do serviço Colaboradores
  var sl = CW.state.shareLink;
  var ativa = !!(sl && (sl.ativo || sl.url));
  var usos = Number(sl && sl.uses) || 0;
  return '<section class="card pt-ligacao" aria-labelledby="ptLigacao">' +
    '<div class="pt-ligacao-cab"><h3 id="ptLigacao">A minha ligação de partilha</h3>' +
      (ativa ? '<span class="badge in">Ativa</span>' : '<span class="badge grey">Por criar</span>') + '</div>' +
    '<p class="small">Quem a abre pede para partilhar contigo as casas que escolher, e passas a vê-las e a geri-las. Aceitas ou recusas cada pedido. ' +
      'Não tem prazo: podes alterá-la ou desativá-la quando quiseres.</p>' +
    '<p class="small">' + FRASE_QUEM_CONVIDAR + '</p>' +
    (ativa
      ? '<p class="small num">Pedidos chegados por aqui: <b>' + usos + '</b></p>' +
        '<div class="pt-botoes">' +
        '<button class="btn sm" data-toca="nada" data-click="CW.ligacaoCopiar()">Copiar</button>' +
        '<button class="btn sm" data-toca="dados" data-click="CW.ligacaoRodar()">Alterar</button>' +
        '<button class="btn sm" data-toca="dados" data-click="CW.ligacaoDesativar()">Desativar</button></div>'
      : '<div class="pt-botoes"><button class="btn primary sm" data-toca="dados" data-click="CW.ligacaoCriar()">' + ic('key', 15) + ' Criar ligação</button></div>') +
    '</section>';
}

/* Uma linha de pedido (o .it do canvas, na coluna «Pedidos e atividade» da
   Visão geral e na partilha entre contas): a frase de quem pede o quê, o que
   aceitar implica, e os botões. Linhas soltas com um traço por cima, e não
   cartões dentro de um cartão — assim juntam-se a outras linhas (a
   atividade) num cartão só.
   Recebe: frase — o HTML da frase (já escapado); nota — o texto do que
   aceitar implica (de confiança); botoes — o HTML dos botões.
   Devolve: o HTML da linha (texto). */
function linhaDePedido(frase, nota, botoes) {
  return '<div class="pd-linha"><b class="u-d-block">' + frase + '</b>' +
    '<span class="small">' + nota + '</span>' +
    '<div class="pd-botoes">' + botoes + '</div></div>';
}

/* A linha de um pedido de partilha recebido: quem quer partilhar o quê, o que
   aceitar implica, e os botões de aceitar e recusar. Serve o cartão dos
   pedidos (pedidosCard) e o aviso da vista geral (pedidosDashCard).
   Recebe: p — o pedido, com id, fromName e houseName.
   Devolve: o HTML da linha (texto). */
function pedidoRecebidoHtml(p) {
  return linhaDePedido(esc(p.fromName || '') + ' quer partilhar ' + esc(p.houseName || 'um imóvel') + ' contigo',
    'Se aceitares, passas a ver e a gerir esse imóvel: contratos, movimentos e pessoas. ' + FRASE_DO_PERFIL_AO_ACEITAR,
    '<button class="btn primary sm" data-toca="dados" data-click="CW.pedidoAceitar(\'' + jsq(p.id) + '\')">Aceitar</button>' +
    '<button class="btn sm" data-toca="dados" data-click="CW.pedidoRecusar(\'' + jsq(p.id) + '\')">Recusar</button>');
}

/* A linha de um pedido para entrar num grupo partilhado meu: quem quer
   entrar em que grupo, o que aceitar implica, e os botões de aceitar e
   recusar (cloud/grupos.js: CW.grupoAceitarPedido / CW.grupoRecusarPedido —
   ações declaradas, que só correm com o ficheiro do serviço carregado). Só
   chegam pedidos dos grupos de que sou dono: o servidor não os manda a mais
   ninguém.
   Recebe: p — o pedido, com groupId, groupName, userId e name.
   Devolve: o HTML da linha (texto). */
function pedidoDeGrupoHtml(p) {
  var gid = jsq(p.groupId), uid = jsq(p.userId);
  return linhaDePedido(esc(p.name || 'Alguém') + ' quer entrar no grupo «' + esc(p.groupName || 'sem nome') + '»',
    'Se aceitares, essa pessoa passa a ver e a gerir os imóveis do grupo.',
    '<button class="btn primary sm" data-toca="dados" data-click="CW.grupoAceitarPedido(\'' + gid + '\',\'' + uid + '\')">Aceitar</button>' +
    '<button class="btn sm" data-toca="dados" data-click="CW.grupoRecusarPedido(\'' + gid + '\',\'' + uid + '\')">Recusar</button>');
}

/* A linha de um pedido para transferir o controlo a que me falta responder (a
   todos os comproprietários, e não só a quem recebe): quem quer passar o
   controlo de que imóveis a quem («… a Bruno» ou «… a ti»), o que aceitar
   implica e, com um imóvel, quem já aceitou e quem falta
   (notificacoes.js:notifTransfTitulo e notifTransfSub), e os botões.
   Aceitar não está na linha: transferir o controlo lê-se antes, e o «Ver» abre
   a folha com o que muda, o progresso e o Aceitar
   (notificacoes.js:notifTransfVer). Recusar é o secundário, como nos outros
   pedidos: quem pediu pode voltar a pedir; não está quando já aceitei e só
   falta concluir (notificacoes.js:notifTransfSoConcluir).
   Recebe: t — o pedido do CW.state.transfers.incoming ({lote, from, to,
   houses, porResponder}).
   Devolve: o HTML da linha (texto). */
function pedidoDeTransferenciaHtml(t) {
  var l = jsq(t.lote);
  return linhaDePedido(esc(notifTransfTitulo(t)), esc(notifTransfSub(t)),
    '<button class="btn primary sm" data-toca="camada" data-click="notifTransfVer(\'' + l + '\')">Ver</button>' +
    (notifTransfSoConcluir(t) ? '' : '<button class="btn sm" data-toca="dados" data-click="notifTransfRecusar(\'' + l + '\')">Recusar</button>'));
}

/* O que está por responder, por tipo: os pedidos de partilha recebidos e os
   pedidos para entrar num grupo meu (os dois do serviço Colaboradores), os
   pedidos para transferir o controlo a que me falta responder (da base:
   CW.state.transfers, que um servidor de antes não manda —
   notificacoes.js:notifTransfPorResponder aguenta a falta; os que já aceitei
   esperam no sino, não aqui), as novas quotas que me falta confirmar
   (notificacoes.js:notifQuotas) e os convites de ligação recebidos (da partilha entre
   contas, sempre). Os que enviei ficam de fora — não são para responder.
   Recebe: nada (lê CW.state e os serviços ligados).
   Devolve: {inc, grupos, transf, quotas, convites, n} — as listas e quantos são ao todo. */
function pedidosParaResponder() {
  var st = CW.state || {};
  var colab = servicoLigado('colaboradores');
  var inc = colab ? ((st.shareRequests || {}).incoming || []) : [];
  /* o servidor só manda os pedidos dos grupos de que sou dono; um grupo que
     está na base e não é meu (um estado trocado, uma resposta estranha) não
     ganha botões de aceitar a quem não o pode fazer */
  var grupos = !colab ? [] : ((st.sharedGroupRequests || {}).incoming || []).filter(function (p) {
    var g = p && grp(p.groupId);
    return p && p.groupId && p.userId && !(g && g._partilhado && !g._meu);
  });
  var convites = (st.connections || []).filter(function (c) { return c.status === 'pending' && c.incoming; });
  var transf = notifTransfPorResponder(), quotas = notifQuotas();
  return { inc: inc, grupos: grupos, transf: transf, quotas: quotas, convites: convites, n: inc.length + grupos.length + transf.length + quotas.length + convites.length };
}

/* Só as LINHAS dos pedidos por responder, sem cartão nem contentor: as de
   partilha, as de transferir o controlo (com Ver e Recusar), as das quotas
   (com Ver), as de grupo e os convites de ligação, por esta ordem, cada uma uma .pd-linha com os botões
   dela. É o que o cartão «Pedidos por
   responder» leva por dentro (pedidosDashCard), e o que a Visão geral pode
   juntar a outras linhas — a atividade nas casas partilhadas — num cartão só
   («Pedidos e atividade», o canvas Main).
   Recebe: nada.
   Devolve: o HTML das linhas seguidas (texto), ou '' sem nada por responder. */
function linhasDosPedidos() {
  var r = pedidosParaResponder();
  if (!r.n) return '';
  return r.inc.map(pedidoRecebidoHtml).concat(r.transf.map(pedidoDeTransferenciaHtml), r.quotas.map(function (x) {
    return linhaDePedido(esc(notifQuotasTitulo(x)), NOTIF_QUOTAS_SUB,
      '<button class="btn primary sm" data-toca="camada" data-click="CW.quotasVer(\'' + jsq(x.houseId) + '\')">Ver</button>');
  }), r.grupos.map(pedidoDeGrupoHtml), r.convites.map(function (c) {
    return linhaDePedido(esc(notifLigacaoTitulo(c)), CONVITE_SE_ACEITARES, botoesConvite(c));
  })).join('');
}

/* O cartão «Pedidos por responder», para o topo da vista geral: as linhas
   de linhasDosPedidos num cartão, com quantos são. Quem recebe é muitas
   vezes uma conta nova, sem imóveis: sem isto só via o vazio.
   Recebe: nada.
   Devolve: o HTML do cartão com o espaço até ao cartão seguinte (texto), ou
   '' sem nada por responder. */
function pedidosDashCard() {
  var n = pedidosParaResponder().n;
  if (!n) return '';
  /* a marca no fim é para o guia: os «Primeiros passos» entram DEPOIS dos
     pedidos (cloud/guia.js), que são a coisa mais urgente da vista geral */
  return card('Pedidos por responder', n + ' por responder', '<div class="pd-lista">' + linhasDosPedidos() + '</div>') +
    '<div class="u-h-14px"></div><!--fim-pedidos-->';
}

// O cartão «Pedidos de partilha»: os recebidos, com aceitar e recusar, e os
// que enviei e ainda esperam (com «Cancelar pedido»), em linhas como as da
// Visão geral. Vazio quando não há nenhum.
// Recebe: nada (lê CW.state.shareRequests).
// Devolve: o HTML do cartão (texto), ou '' sem pedidos.
function pedidosCard() {
  if (!servicoLigado('colaboradores')) return '';   // os pedidos chegam pela ligação: do serviço Colaboradores
  var sr = CW.state.shareRequests || {};
  var inc = sr.incoming || [], out = sr.outgoing || [];
  if (!inc.length && !out.length) return '';
  var linhas = inc.map(pedidoRecebidoHtml).concat(out.map(function (p) {
    return linhaDePedido(esc(p.houseName || 'Imóvel') + ' · à espera de ' + esc(p.toName || ''),
      'Pediste para partilhar este imóvel. Fica pendente até haver resposta.',
      '<button class="btn sm" data-toca="dados" data-click="CW.pedidoCancelar(\'' + jsq(p.id) + '\')">Cancelar pedido</button>');
  })).join('');
  return card('Pedidos de partilha', inc.length ? inc.length + ' por responder' : 'À espera de resposta',
    '<div class="pd-lista">' + linhas + '</div>');
}

var FRASE_DA_PARTILHA = 'Partilhar uma casa dá acesso a tudo o que ela tem: contratos, movimentos e pessoas.';

/* A linha junto de cada convite para dono (KAN-422): a ligação de partilha
   dos Proprietários, o código do outro, a ligação e a partilha de um grupo
   (cloud/grupos.js). Partilhar na app não dá nem tira a propriedade, que vem
   da escritura ou da herança; quem só ajuda a gerir entra como colaborador. */
var FRASE_QUEM_CONVIDAR = 'Convida só quem é dono pela escritura ou pela herança; para ajudar a gerir, convida como colaborador.';

/* O corpo da partilha entre contas: o cartão com as ligações (connCard), o
   meu código de partilha (o id da conta) com «Copiar» (CW.copyId) e, logo por baixo, o campo para escrever o
   do outro — dar o meu e escrever o do outro lado a lado, no mesmo cartão —,
   e por baixo os pedidos de partilha e a minha ligação de partilha. Nos
   Proprietários as ligações ativas já estão na lista de cima
   (pessoas.js:donosComPartilha), com «Editar casas partilhadas» e o remover
   das contas ligadas na ficha de cada um: o cartão fica só com os convites por
   responder, nos dois sentidos, e uma ligação ativa não aparece duas vezes.
   Sem o separador dos Proprietários (partilha.js:vCloud, a página Segurança)
   não há lista de cima, e o cartão leva-as todas. O vazio só se diz quando
   é verdade: sem ligação nenhuma, «Ainda não tens contas ligadas.»; com
   ativas e sem convites, nada (o cartão começa no meu código); antes do primeiro sync, uma
   lista vazia não quer dizer que não haja ligações: diz-se que ainda não
   chegaram.
   Recebe: comAtivas — true para levar também as ligações ativas (onde não
   há a lista dos Proprietários por cima); lê CW.state.
   Devolve: o HTML (texto). */
function comproprietariosCorpo(comAtivas) {
  var todas = CW.state.connections || [];
  var conns = todas.filter(function (c) { return comAtivas || c.status === 'pending'; });
  var haAtivas = todas.some(function (c) { return c.status !== 'pending'; });
  var vazio = !CW._pulled ? 'As contas ligadas ainda não chegaram a este aparelho. Aparecem quando a app sincronizar.'
    : (haAtivas ? '' : 'Ainda não tens contas ligadas.');
  var linhas = conns.length ? conns.map(connCard).join('')
    : (vazio ? '<div class="pt-linha pt-vazio"><span class="small">' + vazio + '</span></div>' : '');
  var add = campoDeLigarHtml();
  var pedidos = pedidosCard();
  var ligacao = ligacaoCard();
  return '<div class="card pt-cartao">' + linhas + add + '</div>' +
    (pedidos ? '<div class="pt-mais">' + pedidos + '</div>' : '') +
    (ligacao ? '<div class="pt-mais">' + ligacao + '</div>' : '');
}

/* O meu código, para o dar ao outro, e por baixo o campo do código dele com o
   «Ligar» (CW.addConn). Está no cartão dos Proprietários e na ficha de um
   imóvel, que pode abrir por cima dele: cada um tem o seu id, para o «Ligar»
   ler o campo que está ao lado.
   Recebe: campo (opcional) — o id do campo; por omissão, 'cw_peer'.
   Devolve: o HTML das duas linhas (texto); sem sessão, só a do campo. */
function campoDeLigarHtml(campo) {
  var id = campo || 'cw_peer', ligar = campo ? 'CW.addConn(\'' + jsq(campo) + '\')' : 'CW.addConn()';
  /* o «Copiar» diz ao leitor de ecrã o que copia */
  var meu = CW.user && CW.user.id ? '<div class="pt-linha pt-meu"><span class="pt-txt"><span class="small">O teu código de partilha</span>' +
    '<b class="u-d-block pt-meuid">' + esc(CW.user.id) + '</b></span>' +
    '<span class="pt-acoes"><button type="button" class="btn sm" data-toca="nada" aria-label="Copiar o teu código de partilha" data-click="CW.copyId()">Copiar</button></span></div>' : '';
  return meu + '<div class="pt-linha pt-ligar"><div class="pt-ligar-campo">' +
    '<label class="u-fx-1 u-minw-0">O código do outro utilizador <span class="req">*</span>' +
    '<input id="' + esc(id) + '" class="u-tt-uppercase u-ff-monospace u-ls-2px" placeholder="Ex: A7KQ2MPX" maxlength="8" autocomplete="off"></label>' +
    '<button class="btn primary u-fx-0-0-auto" data-toca="dados" data-click="' + ligar + '">Ligar</button></div>' +
    '<p class="small">Escreve o código da pessoa com quem queres partilhar. Cada conta tem o seu em Casas → Pessoas → Proprietários. Depois de o convite ser aceite, cada um escolhe que casas partilha.</p>' +
    '<p class="small">' + FRASE_QUEM_CONVIDAR + '</p></div>';
}

/* A partilha entre contas no separador Proprietários (lista-pessoas.js:
   partilhaDosDonos), por baixo da lista: a secção «Partilhar com outras
   contas» com o corpo de comproprietariosCorpo — o meu id e o campo de
   ligar —, sem as ligações ativas (estão na lista, por cima). Só com sessão
   e com o serviço Colaboradores, que é o da partilha entre contas: com ele
   desligado nesta conta fica, no lugar da secção, a frase que diz porquê e
   quem o liga (vivia na página da conta, que passou a ser só a Segurança;
   é aqui que se vem procurar o id).
   Recebe: nada.
   Devolve: o HTML da secção (texto), a nota sem o serviço, ou '' sem sessão. */
function comproprietariosHtml() {
  if (!CW.user) return '';
  if (!servicoLigado('colaboradores')) {
    return '<div class="pt-pagina pes-partilha"><p class="hint pt-nota">' + esc(hintServicoDesligado('colaboradores')) +
      ' A partilha entre contas fica disponível quando o suporte o ligar.</p></div>';
  }
  return '<div class="pt-pagina pes-partilha"><section class="pt-seccao" aria-labelledby="ptPartilha"><div class="pt-seccao-cab">' +
    '<h2 id="ptPartilha">Partilhar com outras contas</h2><p class="small">' + FRASE_DA_PARTILHA +
    ' Na ficha de cada um, em «Editar casas partilhadas», adicionas e removes casas e propões as quotas.</p></div>' +
    comproprietariosCorpo(false) + '</section></div>';
}
partilhaDosDonos = comproprietariosHtml;

/* Como partilho com outro proprietário com conta (pessoas.js:partilhaComDono):
   com uma ligação ativa, a ação abre «Casas partilhadas» dela
   (CW.sharesModal); sem ligação mas num grupo partilhado com ele, abre os
   meus imóveis do grupo (cloud/grupos.js:CW.casasDoGrupoCom, que carrega
   depois deste ficheiro — daí o typeof). Uma ligação por aceitar ainda não
   partilha nada. Com a ligação ativa vai também o id dela, para a ficha ter
   o remover das contas ligadas no ⋯ (pessoas.js:removerLigacaoDaFicha, que chama o
   CW.delConn). Só com sessão e com o serviço Colaboradores.
   Recebe: id — o id da conta do outro.
   Devolve: {act} (texto para o data-click), mais {ligacao} — o id da ligação
   ativa — quando há uma; ou null. */
function partilhaComDonoDaNuvem(id) {
  if (!CW.user || !servicoLigado('colaboradores') || !id) return null;
  var c = (CW.state.connections || []).find(function (x) { return x.status !== 'pending' && x.peer && x.peer.id === id; });
  if (c) return { act: "CW.sharesModal('" + jsq(c.id) + "')", ligacao: c.id };
  if (typeof gruposComDono === 'function' && gruposComDono(id).length) return { act: "CW.casasDoGrupoCom('" + jsq(id) + "')" };
  return null;
}
partilhaComDono = partilhaComDonoDaNuvem;

/* O HTML da página «Segurança» (a subpágina 'cloud' das Definições; o nome e
   o subtítulo vêm de SUBPAGE.cloud): só a segurança — mudar a palavra-passe,
   terminar sessão nos outros aparelhos, terminar sessão (com o email da
   conta, para se saber de qual se sai) e apagar a conta —, sem título por
   dentro, que o da página já o diz. O resto que aqui vivia mudou-se: o perfil
   está no cartão do topo das Definições (cartaoDoPerfil), o id e a partilha
   entre contas nas Pessoas › Proprietários (comproprietariosHtml), e os
   grupos partilhados no separador Grupos. Sem o separador dos Proprietários
   nesta conta (servicoLigado('owners') falso), a partilha entre contas fica
   aqui, numa secção à parte por baixo da segurança, que é o único sítio onde
   se chega a ela — com o id, as ligações todas, o campo de ligar, os pedidos
   e a ligação de partilha (comproprietariosCorpo); e, com o serviço
   Colaboradores desligado, a frase que diz porquê. Sem sessão iniciada,
   mostra apenas o convite para entrar.
   Recebe: nada; lê CW.user e CW.state.
   Devolve: string de HTML da página, pronta a inserir com innerHTML. */
function vCloud() {
  if (!CW.user) {
    return card('Segurança', 'Sem sessão iniciada',
      '<div class="hint">A palavra-passe, as sessões e o apagar da conta precisam de sessão iniciada.</div>' +
      '<div class="toolbar u-mt-11px"><button class="btn primary" data-toca="camada" data-click="CW.showAuth()">Iniciar sessão</button></div>');
  }
  /* uma linha que abre alguma coisa: botão de verdade, com a seta */
  var linhaQueAbre = function (rotulo, sub, act, extra) {
    return '<button type="button" class="pt-linha pt-abre' + (extra || '') + '" data-toca="camada"' +
      (extra ? ' data-risco="destroi"' : '') + ' data-click="' + act + '">' +
      '<span class="pt-txt"><b class="u-d-block">' + rotulo + '</b>' + (sub ? '<span class="small">' + sub + '</span>' : '') + '</span>' +
      '<span class="seta">' + ic('chevR', 20) + '</span></button>';
  };
  var conta = CW.user.email ? 'Entraste como ' + esc(CW.user.email) + '. Os dados ficam na conta' : 'Os dados ficam na conta';
  var seg = '<section class="pt-seccao" aria-label="Segurança"><div class="pt-seccao-cab"><p class="small">' +
      'Em cada aparelho, a sessão só acaba depois de 30 dias sem abrires a app. Mudar a palavra-passe ou terminar as outras sessões obriga os outros aparelhos a entrar de novo.</p></div>' +
    '<div class="card pt-cartao">' +
      linhaQueAbre('Mudar a palavra-passe', '', 'CW.passwordModal()') +
      linhaQueAbre('Terminar sessão nos outros aparelhos', '', 'CW.revokeSessions()') +
      linhaQueAbre('Terminar sessão', conta, 'CW.logout()') +
      linhaQueAbre('Apagar a conta', 'Apaga a conta, os teus dados e os pedidos de ajuda que escreveste. Não há volta atrás.', 'CW.deleteAccount()', ' pt-perigo') +
    '</div></section>';
  /* sem os Proprietários nesta conta, a partilha entre contas não tem outra casa */
  var partilha = '';
  if (!servicoLigado('owners')) {
    partilha = servicoLigado('colaboradores')
      ? '<section class="pt-seccao" aria-labelledby="ptPartilhaConta"><div class="pt-seccao-cab"><h2 id="ptPartilhaConta">Partilhar com outras contas</h2>' +
          '<p class="small">' + FRASE_DA_PARTILHA + '</p></div>' + comproprietariosCorpo(true) + '</section>'
      : '<p class="hint pt-nota">' + esc(hintServicoDesligado('colaboradores')) + ' A partilha entre contas fica disponível quando o suporte o ligar.</p>';
  }
  return '<div class="pt-pagina">' + seg + partilha + '</div>';
}

/* ---------------- ações da Segurança e da partilha entre contas ---------------- */

// Copia o código de partilha (o id da conta) para a área de transferência, para o dar a quem se
// quer ligar (o «O teu código de partilha» por baixo dos Proprietários), e o toast diz o que
// fazer com ele. Sem clipboard, ou com a cópia recusada pelo browser, não diz
// que copiou: diz o código, para se dar à mão (dizia «copiado» na mesma).
// Recebe: nada; lê CW.user.id.
// Devolve: nada — copia o código e mostra o toast.
CW.copyId = function () {
  var id = CW.user.id;
  var done = function () { toast('Código copiado. Envia-o à pessoa com quem queres partilhar: é com ele que se liga à tua conta.', { ms: 5000 }); };
  var falhou = function () { toast('Não foi possível copiar. O teu código de partilha é ' + id + '.', { ms: 6000 }); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(id).then(done, falhou);
  else falhou();
};

/* Um imóvel chega a esta pessoa também por um grupo partilhado (o servidor
   junta os dois caminhos): deixar de o partilhar pela ligação não lho tira.
   Recebe: hid — o id do imóvel; uid — o id da conta.
   Devolve: true quando um grupo em comum com ela tem o imóvel. */
function chegaPorUmGrupo(hid, uid) {
  return (db.groups || []).some(function (g) {
    return g && g._partilhado && (g.ids || []).indexOf(hid) > -1 && (g._membros || []).some(function (m) { return m.id === uid; });
  });
}

/* Os imóveis meus que esta conta passa a ter, ou deixa de ter, em comum
   comigo, postos já na base (p.ownerIds), como o servidor os manda. As quotas
   escritas ficam como estão: quem as conta só olha para os donos de agora
   (saldos.js:quotasEntre).
   Recebe: uid — o id da outra conta; entram, saem — os ids dos imóveis.
   Devolve: nada — mexe em db.properties. */
function donosDasMinhasCasas(uid, entram, saem) {
  entram.forEach(function (hid) {
    var p = prop(hid);
    if (p && (p.ownerIds || []).indexOf(uid) < 0) p.ownerIds = (p.ownerIds || []).concat([uid]);
  });
  saem.forEach(function (hid) {
    var p = prop(hid);
    if (p && !chegaPorUmGrupo(hid, uid)) p.ownerIds = (p.ownerIds || []).filter(function (u) { return u !== uid; });
  });
}

/* Uma ligação que deixou de existir sai já do estado, com o que ela levava:
   as casas da outra conta que só me chegavam por aqui saem da base
   (nucleo.js:casasQueDeixei), e as minhas deixam de ser dela.
   Recebe: st — o CW.state; id — o id da ligação.
   Devolve: nada — mexe em st e em db. */
function ligacaoRemovidaAqui(st, id) {
  var lista = listaDoEstado(st, 'connections'), c = lista.find(function (x) { return x.id === id; });
  st.connections = lista.filter(function (x) { return x.id !== id; });
  if (!c || !c.peer) return;
  donosDasMinhasCasas(c.peer.id, [], c.myShares || []);
  casasQueDeixei((c.peerShares || []).filter(function (hid) { return !chegaPorUmGrupo(hid, meuId()); }));
}

/* Envia um convite de ligação para o código escrito no campo; fica pendente até
   o outro utilizador aceitar do lado dele. O campo vazio e o que o servidor
   recusa (o próprio código, um que não existe) dizem-se junto do campo
   (componentes.js:falhaCampo), como no Entrar e no Novo pedido — era só um
   aviso em baixo, longe do campo e sem o marcar.
   Recebe: campo (opcional) — o id do campo (campoDeLigarHtml); por omissão,
   'cw_peer'.
   Devolve: nada — envia o convite à API; aceite, o convite aparece logo na lista. */
CW.addConn = function (campo) {
  campo = campo || 'cw_peer';
  var id = (val(campo) || '').trim().toUpperCase();
  if (!id) return falhaCampo(campo, 'Escreve o código que a outra pessoa te deu.');
  api('POST', '/api/connections', { peerId: id })
    .then(function (r) {
      toast('Convite enviado — falta o outro utilizador aceitar.');
      return aposAcao(function (st) {
        if (!r || !r.id || !r.peer) return;
        listaDoEstado(st, 'connections').push({ id: r.id, status: 'pending', incoming: false,
          peer: { id: r.peer.id, name: r.peer.name || '', email: '' }, myShares: [], peerShares: [] });
      });
    })
    .catch(function (e) { falhaCampo(campo, e.message || 'Não deu para enviar o convite.'); });
};

// Aceita o convite de ligação id: a conta passa logo a ligada, com a pessoa
// nos proprietários, e o que ela já partilhou chega com a leitura.
// Recebe: id — o id da ligação (o convite), tal como vem da API.
// Devolve: nada — aceita na API, repinta e lê o estado por trás.
CW.acceptConn = function (id) {
  api('POST', '/api/connections/' + id + '/accept')
    .then(function () {
      toast('Contas ligadas. Escolhe agora que casas queres partilhar.');
      return aposAcao(function (st) {
        var c = listaDoEstado(st, 'connections').find(function (x) { return x.id === id; });
        if (!c) return;
        c.status = 'accepted';
        // a lista dos proprietários lê-se de db.owners: sem a ficha, a pessoa só aparecia com a leitura
        if (c.peer && c.peer.id && !db.owners.some(function (o) { return o.id === c.peer.id; })) {
          db.owners.push(Object.assign(normPerson({ name: c.peer.name || c.peer.email || c.peer.id }), { id: c.peer.id, _userId: c.peer.id }));
        }
      });
    })
    .catch(function (e) { avisoComAjuda(e.message, 'conta-ligar', { erro: e }); });
};

/* O que remover uma ligação leva, dito com números (contrato §4, a janela de
   confirmação): as casas que deixo de partilhar com o outro e as que recebo
   dele e deixam de aparecer, sem «casa(s)» e sem género (a app não sabe o
   de ninguém). Sem casas nenhuma, as contas só deixam de estar ligadas.
   Recebe: c — a ligação ({peer, myShares, peerShares}).
   Devolve: o HTML da frase (texto, com o nome escapado). */
function fraseRemoverLigacao(c) {
  var nome = esc(c.peer.name || c.peer.email || c.peer.id);
  var mine = (c.myShares || []).length, theirs = (c.peerShares || []).length;
  var partes = [];
  if (mine) partes.push('deixas de partilhar ' + (mine === 1 ? '1 casa' : mine + ' casas') + ' com ' + nome);
  if (theirs) {
    var de = mine ? '' : ' de ' + nome;
    partes.push(theirs === 1 ? 'a casa que recebes' + de + ' deixa de aparecer' : 'as ' + theirs + ' casas que recebes' + de + ' deixam de aparecer');
  }
  var frase = partes.length ? partes.join(', e ') : 'ainda não partilham casas um com o outro: as contas só deixam de estar ligadas';
  return frase.charAt(0).toUpperCase() + frase.slice(1) + '. Os dados de cada um não são apagados.';
}

/* Depois de remover uma ligação: se a janela de cima é a ficha do outro
   (pessoas.js:personView marca-a com o id dele) e ele já não está na lista
   dos Proprietários (pessoas.js:donosComPartilha — sem casa, ligação nem
   grupo em comum), a ficha fecha: ficava aberta sobre quem já não está na
   lista. Se ele fica (um grupo partilhado, uma casa em comum), o render já a
   repintou, sem o remover das contas ligadas no ⋯.
   Recebe: peerId — o id da conta do outro.
   Devolve: nada. */
function fecharFichaDeQuemSaiu(peerId) {
  var top = peerId && typeof modalTop === 'function' ? modalTop() : null;
  if (!top || !top.ficha || top.ficha.dono !== peerId) return;
  if (typeof donosComPartilha === 'function' && donosComPartilha().some(function (o) { return o.id === peerId; })) return;
  closeModal();
}

/* Remove uma ligação, ou retira um convite (isPending). Convites saem sem
   perguntar; ligações feitas pedem confirmação, com o nome do outro e as
   casas que vão junto (fraseRemoverLigacao) — os dados de cada um não se
   apagam. O nome é «contas ligadas», como no ⋯ e no resto da página: «ligação»
   é só o endereço que se envia. Removida a partir da ficha do outro (o ⋯ dela,
   pessoas.js:removerLigacaoDaFicha), a ficha fecha se ele saiu da lista
   (fecharFichaDeQuemSaiu).
   Recebe: id — o id da ligação ou do convite; isPending — verdadeiro quando
   ainda é só um convite (remove sem confirmar).
   Devolve: nada — remove na API; o que ela levava sai logo do ecrã
   (ligacaoRemovidaAqui) e o estado lê-se por trás. */
CW.delConn = function (id, isPending) {
  var c = ((CW.state && CW.state.connections) || []).find(function (x) { return x.id === id; });
  var peerId = c && c.peer ? c.peer.id : '';
  var doDel = function () {
    api('DELETE', '/api/connections/' + id)
      .then(function () {
        toast(isPending ? 'Convite removido.' : 'As contas deixaram de estar ligadas.');
        var lido = aposAcao(function (st) { ligacaoRemovidaAqui(st, id); });
        if (isPending) return lido;
        fecharFichaDeQuemSaiu(peerId);
        return lido.then(function () { fecharFichaDeQuemSaiu(peerId); });
      })
      .catch(function (e) { avisoComAjuda(e.message, 'conta-desligar', { erro: e }); });
  };
  if (isPending) return doDel();
  /* o confirmModal tira o rótulo do botão da primeira palavra do título:
     «Remover», vermelho cheio */
  if (!c || !c.peer) return confirmModal('Remover das contas ligadas', 'Deixam ambos de ver as casas partilhadas um do outro. Os dados de cada um não são apagados.', doDel);
  confirmModal('Remover ' + (c.peer.name || c.peer.email || c.peer.id) + ' das contas ligadas', fraseRemoverLigacao(c), doDel);
};

/* Sair de um imóvel que não criei (DELETE /api/houses/:id/participacao): o
   colaborador deixa de colaborar nele, o comproprietário deixa de o ser e a
   quota dele vai para os restantes (o servidor decide qual dos dois sou). É
   o «Apagar imóvel» de quem não o criou (imovel.js:imvSair e
   cloud/selecao-listas.js:selLApagarImoveis). Não pergunta nada nem
   sincroniza: a confirmação e o pullNow são de quem chama.
   Recebe: houseId — o id do imóvel.
   Devolve: a promessa da resposta ({ok, como, ownerShares?}); rejeita com o erro do servidor. */
CW.sairDaCasa = function (houseId) {
  return api('DELETE', '/api/houses/' + encodeURIComponent(houseId) + '/participacao');
};

/* Pedir para transferir o controlo de uma ou várias casas que criei a um
   comproprietário delas (POST /api/transfers): só muda quem as gere na app,
   e nada muda até todos os comproprietários aceitarem. Não pergunta nem sincroniza: a folha
   (imovel.js:imvTransferir) valida, e o pullNow é de quem chama.
   Recebe: o — {houseIds: [...], toUserId}.
   Devolve: a promessa da resposta ({ok, lote}); rejeita com o erro do servidor. */
CW.pedirTransferencia = function (o) {
  o = o || {};
  return api('POST', '/api/transfers', { houseIds: (o.houseIds || []).slice(), toUserId: o.toUserId });
};

/* Pergunta ao servidor, sem pedir nada, quem fica ligado a esta pessoa se
   lhe transferir o controlo destas casas (POST /api/transfers/check): os
   comproprietários que chegam às casas por uma partilha e ainda não estão
   ligados a ela ficam ligados quando aceitarem. A folha
   (imovel.js:imvTrfVerificar) pergunta ao escolher quem recebe, e di-lo
   numa linha informativa.
   Recebe: o — {houseIds: [...], toUserId}.
   Devolve: a promessa de {ok, semLigacao: [{id, name}]}; rejeita com o erro do servidor. */
CW.verificarTransferencia = function (o) {
  o = o || {};
  return api('POST', '/api/transfers/check', { houseIds: (o.houseIds || []).slice(), toUserId: o.toUserId });
};

/* Cancelar um pedido para transferir o controlo que fiz (DELETE /api/transfers/:lote):
   saem todos os pendentes do lote. Não pergunta nem sincroniza.
   Recebe: lote — o id do lote (o pedido).
   Devolve: a promessa da resposta ({ok}); rejeita com o erro do servidor. */
CW.cancelarTransferencia = function (lote) {
  return api('DELETE', '/api/transfers/' + encodeURIComponent(lote));
};

/* Recusar um pedido para transferir o controlo que me chegou
   (POST /api/transfers/:lote/reject; qualquer comproprietário): o pedido
   cai nas casas de que sou comproprietário, e o servidor avisa quem pediu e
   os outros. Não pergunta nem sincroniza.
   Recebe: lote — o id do lote.
   Devolve: a promessa da resposta ({ok}); rejeita com o erro do servidor. */
CW.recusarTransferencia = function (lote) {
  return api('POST', '/api/transfers/' + encodeURIComponent(lote) + '/reject');
};

/* Aceitar um pedido para transferir o controlo que me chegou
   (POST /api/transfers/:lote/accept; qualquer comproprietário): regista o
   meu sim nas casas do lote de que sou comproprietário; cada casa com o sim
   de todos passa (aceites), as outras esperam por quem falta (aguardam), e
   a que já não vale vem em falhadas. Não pergunta nem sincroniza.
   Recebe: lote — o id do lote.
   Devolve: a promessa da resposta ({ok, aceites: [houseId], aguardam:
   [{houseId, faltam: [{id, name}]}], falhadas: [{houseId, error}]});
   rejeita com o erro do servidor. */
CW.aceitarTransferencia = function (lote) {
  return api('POST', '/api/transfers/' + encodeURIComponent(lote) + '/accept');
};

/* A quem confirma a divisão de uma casa que outra pessoa criou: confirmar
   abre o perfil (NIF, Cartão de Cidadão, morada fiscal) a quem a criou, que
   precisa dele para os contratos (KAN-463). A quem a criou não se diz nada:
   o gesto dele não abre nada a ninguém.
   Recebe: hid — o id da casa.
   Devolve: a frase, com o espaço à frente, ou '' a quem criou a casa. */
function fraseDoPerfilAoCriador(hid) {
  if (souCriador(hid)) return '';
  return ' Ao confirmares, quem criou o imóvel passa a ver o teu perfil (NIF, Cartão de Cidadão e morada fiscal), que entra nos contratos.';
}

/* O mesmo, a quem aceita um pedido de partilha (pedidoRecebidoHtml): quem
   recebe nunca é quem criou o imóvel, por isso diz-se sempre. */
var FRASE_DO_PERFIL_AO_ACEITAR = 'Quem criou o imóvel passa a ver o teu perfil (NIF, Cartão de Cidadão e morada fiscal), que entra nos contratos.';

/* Quem entra na divisão de uma casa que se vai partilhar: os comproprietários
   atuais (como CW.proposeShares os lê, pelos ownerIds) e o par com quem se
   partilha, no fim. Uma casa acabada de adicionar ainda não traz os ownerIds
   (é o servidor que os manda): o dono sou eu. Sem isto a janela só mostrava o
   par, com 100%, e era essa a divisão que se lhe propunha (KAN-258).
   Recebe: p — o imóvel; peer — o outro utilizador da ligação {id, name, email}.
   Devolve: array de {id, nome}, com «(tu)» no meu. */
function quotasDe(p, peer) {
  var meu = CW.user ? CW.user.id : '';
  var ids = (p && p.ownerIds) || [];
  if (!ids.length && meu) ids = [meu];
  var quem = ids.map(function (u) {
    var o = owner(u) || { name: u === meu ? CW.user.name || CW.user.email || u : u };
    return { id: u, nome: (o.name || u) + (u === meu ? ' (tu)' : '') };
  });
  if (!quem.some(function (x) { return x.id === peer.id; })) quem.push({ id: peer.id, nome: peer.name || peer.email || peer.id });
  return quem;
}

/* O bloco das quotas em campos, debaixo de uma casa no modal das partilhas,
   com as linhas do canvas (M-Quotas): «Pessoa» e «Quota» por cima, e uma
   linha por comproprietário mais o par — o nome à esquerda, o campo estreito
   com o % à direita. Serve a casa que se vai partilhar (a começar na divisão
   real depois da partilha: as percentagens escritas com o par, partes iguais
   só sem elas — N017) e a nova divisão proposta para uma casa já partilhada
   (a começar na divisão atual), cada uma com a sua frase por baixo.
   Recebe: hid — o id da casa; peer — o outro utilizador {id, name, email};
   valores (opcional) — {userId: texto} escrito antes, ou a divisão de
   partida; nota (opcional) — a frase por baixo (por omissão, a da casa
   nova).
   Devolve: o HTML do bloco (texto). */
function quotasHtml(hid, peer, valores, nota, aoVivo) {
  var p = (db.properties || []).find(function (x) { return x.id === hid; });
  var quem = quotasDe(p, peer);
  // a divisão real depois da partilha (N017): as percentagens escritas, com o
  // par incluído (sem elas, partes iguais) — nunca partes iguais por omissão
  var real = quotasEntre(quem.map(function (u) { return u.id; }), (p && p.ownerShares) || {});
  return '<div class="pt-quotas"><div class="pt-quotas-cab small" aria-hidden="true"><span>Pessoa</span><span>Quota</span></div>' + quem.map(function (u) {
    var v = valores && valores[u.id] != null ? valores[u.id] : dec(Math.round((real[u.id] || 0) * 1000) / 10);
    return '<label class="pt-quota"><span class="pt-quota-nome">' + esc(u.nome) + '</span>' +
      '<input id="cw_q_' + hid + '_' + u.id + '" type="text" inputmode="decimal" value="' + esc(v) + '" aria-label="' + esc(u.nome) + ', quota em %" autocomplete="off"' +
        (aoVivo ? ' data-input="CW.shareQuotasMudaram(\'' + jsq(hid) + '\')"' : '') + '>' +
      '<span class="pt-pct" aria-hidden="true">%</span></label>';
  }).join('') +
    (aoVivo ? '' : '<p class="hint">' + (nota || 'A divisão só entra em vigor depois de o outro confirmar.') + '</p>') + '</div>';
}

/* As escolhas de «… já era dono deste imóvel?» no modal das partilhas, numa
   casa que se vai partilhar (N018): já era — as quotas valem também para
   trás —, ou é dono desde um dia. */
var PT_JA_ERA = [{ v: 'sempre', label: 'Sim, desde sempre' }, { v: 'dia', label: 'Não, desde um dia' }];

/* Uma casa que se vai partilhar precisa da janela das quotas, e não dos
   campos do modal: tem percentagens escritas ou donos fora da app, que os
   campos (entre as contas) não mostram (N017). A janela abre ao guardar,
   com a divisão real e a pergunta de quem entra (imovel.js:imvPropostaAbrir).
   Recebe: p — a casa.
   Devolve: true quando vai pela janela. */
function partilhaPelaJanela(p) {
  var fora = p && p.comproprietariosFora;
  return !!p && (hasShares(p) || (Array.isArray(fora) && fora.length > 0));
}

/* O que acontece ao guardar uma casa que se vai partilhar, conforme o que está
   escrito (KAN-382). Aqui só chegam casas sem quotas escritas
   (partilhaPelaJanela), e a divisão de hoje é em partes iguais: com ela o
   servidor não tem nada para o outro confirmar e aplica-a logo, com o desde
   quando (worker/src/rotas/casas.js:propostaSemMudanca, a regra que o
   imovel.js:imvPropostaSemMudanca repete no cliente); com outra, espera pelo
   sim dele.
   Recebe: p — a casa; em — o CW._partilha; textos — {userId: o texto da
   quota}, ou nada quando ainda não se escreveu (partes iguais).
   Devolve: o HTML da nota (texto, com o nome escapado). */
function notaDaCasaNova(p, em, textos) {
  var nome = esc(em.peer.name || em.peer.email || em.peer.id), dia = em.quando[p.id] === 'dia';
  var ids = quotasDe(p, em.peer).map(function (u) { return u.id; }), shares = {}, total = 0;
  ids.forEach(function (u) { shares[u] = textos ? numTaxa(textos[u]) : 100 / ids.length; total += shares[u]; });
  // uma quota por escrever, ou que não soma 100, ainda não é a divisão de hoje
  var certa = ids.every(function (u) { return isFinite(shares[u]) && shares[u] >= 0; }) && Math.abs(total - 100) <= 0.5;
  var oDia = ' O dia é o da compra, da doação ou da herança.';
  if (certa && servicoLigado('properties') && imvPropostaSemMudanca({ ownerIds: ids }, { shares: shares })) {
    return 'A casa fica partilhada já, ' + (ids.length === 2 ? 'a meias' : 'em partes iguais') +
      (dia ? ', desde esse dia. Até à véspera, conta como antes da partilha.' + oDia
        : ', desde sempre: as contas da casa mudam também nos meses que já passaram.');
  }
  return 'A divisão só entra em vigor depois de ' + nome + ' confirmar. Até lá, o que já passou conta como antes e, a partir de hoje, em partes iguais.' +
    (dia ? oDia : ' Depois de confirmada, vale também para trás.');
}

/* Escreve-se uma quota de uma casa que se vai partilhar: a nota por baixo
   acompanha (notaDaCasaNova).
   Recebe: hid — o id da casa.
   Devolve: nada. */
CW.shareQuotasMudaram = function (hid) {
  var em = CW._partilha, p = prop(hid), e = document.getElementById('cw_qn_' + hid);
  if (em && p && e) e.innerHTML = notaDaCasaNova(p, em, quotasEscritas(hid, quotasDe(p, em.peer)).texto);
};

/* O bloco de uma casa que se vai partilhar (marcada agora), no modal das
   partilhas. Com quotas escritas ou donos fora da app, a frase de que a
   janela das quotas abre ao guardar (partilhaPelaJanela). Sem elas, os
   campos das quotas a partir da divisão real (quotasHtml), «… já era dono
   deste imóvel?» — desde sempre (por omissão) ou desde um dia, com o dia
   (N018) — e, por baixo, o que acontece ao guardar (notaDaCasaNova).
   Recebe: hid — o id da casa.
   Devolve: o HTML do bloco (texto). */
function quotasDaCasaNovaHtml(hid) {
  var em = CW._partilha;
  var p = (db.properties || []).find(function (x) { return x.id === hid; });
  var nome = esc(em.peer.name || em.peer.email || em.peer.id);
  if (partilhaPelaJanela(p)) {
    return '<p class="hint">Esta casa já tem quotas escritas' + (Array.isArray(p.comproprietariosFora) && p.comproprietariosFora.length ? ' e donos fora da app' : '') +
      ': ao guardar, abre-se a janela das quotas com a divisão de agora, para propores a nova e dizeres desde quando ' + nome + ' é dono.</p>';
  }
  var quando = em.quando[hid] === 'dia' ? 'dia' : 'sempre', hoje = today();
  return quotasHtml(hid, em.peer, em.escrito[hid], '', true) +
    '<label>' + nome + ' já era dono deste imóvel?' +
    sel('cw_qd_' + hid, quando, PT_JA_ERA, function () { CW.shareQuandoMudou(hid); }, 'rascunho') + '</label>' +
    (quando === 'dia' ? '<label>Desde que dia <span class="req">*</span><input id="cw_qdia_' + hid + '" type="date" value="' + esc(em.dia[hid] || hoje) + '" max="' + hoje + '"></label>' : '') +
    '<p class="hint" id="cw_qn_' + hid + '">' + notaDaCasaNova(p, em, em.escrito[hid]) + '</p>';
}

/* A escolha de «… já era dono deste imóvel?» de uma casa no modal das
   partilhas mudou: guarda o que está escrito e repinta o bloco (com ou sem o dia).
   Recebe: hid — o id da casa.
   Devolve: nada. */
CW.shareQuandoMudou = function (hid) {
  var em = CW._partilha;
  if (!em) return;
  guardarEscrito(hid);
  em.quando[hid] = val('cw_qd_' + hid) === 'dia' ? 'dia' : 'sempre';
  pintarBlocoDaCasa(hid);
};

/* O que está escrito nos campos das quotas de uma casa no modal das partilhas.
   Recebe: hid — o id da casa; quem — os comproprietários ({id, nome}), como
   quotasDe os dá.
   Devolve: {texto: {userId: o texto tal qual}, shares: {userId: número},
   total, invalida} — invalida quando algum campo não é um número ≥ 0. */
function quotasEscritas(hid, quem) {
  var out = { texto: {}, shares: {}, total: 0, invalida: false };
  quem.forEach(function (u) {
    var t = val('cw_q_' + hid + '_' + u.id);
    var v = numTaxa(t);   // é uma percentagem: «33,3» são 33,3, não 333
    if (!isFinite(v) || v < 0) out.invalida = true;
    out.texto[u.id] = t;
    out.shares[u.id] = v;
    out.total += v;
  });
  return out;
}

/* A divisão de uma casa já partilhada, no modal das partilhas: cada
   comproprietário com a quota em vigor e, havendo proposta por responder, a
   nova à frente (→ 60 %), como na ficha do imóvel (utilizadores.js:
   cwOwnersBlock). Por baixo, o que se pode fazer: a proposta que é minha (ou
   que já confirmei) diz de quem se espera e cancela-se; a de outro confirma-se
   ou rejeita-se, ali mesmo; sem proposta, «Propor nova divisão» abre os
   campos (quotasHtml) com a divisão atual, e o Guardar do modal envia-a —
   numa casa com donos fora da app, abre a janela das quotas, que os mostra.
   Recebe: hid — o id da casa.
   Devolve: o HTML (texto), ou '' numa casa que já não está partilhada. */
function quotasDaCasaHtml(hid) {
  var em = CW._partilha || {};
  var p = (db.properties || []).find(function (x) { return x.id === hid; });
  var parts = (p && p.ownerIds) || [];
  if (parts.length < 2) return '';
  var cur = sharesOf(p);
  var j = jsq(hid);
  if (em.propor && em.propor[hid]) {
    var partida = em.escrito[hid] || {};
    if (!em.escrito[hid]) parts.forEach(function (u) { partida[u] = dec(Math.round((cur[u] || 0) * 1000) / 10); });
    return quotasHtml(hid, em.peer, partida, 'A nova divisão só entra em vigor depois de todos os comproprietários confirmarem.') +
      '<div class="pt-botoes"><button type="button" class="btn sm" data-toca="rascunho" data-click="CW.shareProporFechar(\'' + j + '\')">Não propor</button></div>';
  }
  var myId = CW.user ? CW.user.id : '';
  var prp = ((CW.state && CW.state.proposals) || []).filter(function (x) { return x.houseId === hid; })[0];
  // a que deixa a divisão como está (o 50/50 → 50/50 de antes do KAN-127-7) não é nova divisão nenhuma
  if (prp && typeof imvPropostaSemMudanca === 'function' && imvPropostaSemMudanca(p, prp)) prp = null;
  var nome = function (u) { return esc((owner(u) || { name: u }).name || u) + (u === myId ? ' (tu)' : ''); };
  // a divisão é a de hoje e só se confirma o que acontece aos movimentos antigos: sem «50% → 50%»
  var seta = !!prp && !(typeof imvPropostaSemMudanca === 'function' && imvPropostaSemMudanca(p, Object.assign({}, prp, { movimentos: '' })));
  var movs = prp && typeof imvFraseDosMovimentos === 'function' ? imvFraseDosMovimentos(p, prp) : '';
  var linhas = parts.map(function (u) {
    var novo = seta ? ' <span class="u-c-v-warn">→ ' + dec(Math.round((Number(prp.shares[u]) || 0) * 100) / 100) + '%</span>' : '';
    return '<div class="pt-quota"><span class="pt-quota-nome">' + nome(u) + '</span><b class="num">' + pct(cur[u] || 0, 0) + novo + '</b></div>';
  }).join('');
  var pe;
  if (prp && (prp.approvals || []).indexOf(myId) < 0) {
    pe = '<p class="hint"><b>' + esc(prp.proposedByName || 'Outro comproprietário') + '</b> propôs esta nova divisão. Só entra em vigor quando todos confirmarem.' +
      fraseDoPerfilAoCriador(hid) + '</p>' +
      '<div class="pt-botoes"><button type="button" class="btn primary sm" data-toca="dados" data-click="CW.shareResponder(\'' + j + '\',1)">Confirmar nova divisão</button>' +
      '<button type="button" class="btn sm" data-toca="dados" data-click="CW.shareResponder(\'' + j + '\',0)">Rejeitar</button></div>';
  } else if (prp) {
    var falta = parts.filter(function (u) { return (prp.approvals || []).indexOf(u) < 0; }).map(nome);
    pe = '<p class="hint">Nova divisão proposta — à espera de: <b>' + falta.join(', ') + '</b>.</p>' +
      '<div class="pt-botoes"><button type="button" class="btn sm" data-toca="dados" data-click="CW.shareResponder(\'' + j + '\',0)">Cancelar proposta</button></div>';
  } else if (Array.isArray(p.comproprietariosFora) && p.comproprietariosFora.length) {
    // com donos fora da app, a divisão faz-se na janela das quotas, que os mostra
    // (os campos daqui são só entre as contas, N017)
    pe = '<div class="pt-botoes"><button type="button" class="btn sm" data-toca="camada" data-click="CW.proposeShares(\'' + j + '\')">Propor nova divisão</button></div>';
  } else {
    pe = '<div class="pt-botoes"><button type="button" class="btn sm" data-toca="rascunho" data-click="CW.shareProporAbrir(\'' + j + '\')">Propor nova divisão</button></div>';
  }
  return '<div class="pt-quotas"><div class="pt-quotas-cab small" aria-hidden="true"><span>Pessoa</span><span>Quota</span></div>' + linhas + (movs ? '<p class="hint">' + esc(movs) + '</p>' : '') + pe + '</div>';
}
/* A pergunta dos movimentos antigos divididos por quotas (KAN-580,
   imovel.js:imvPerguntarMovimentos) para cada proposta do modal das
   partilhas, uma de cada vez, antes de se gravar o que quer que seja.
   Recebe: propostas — [{hid, nome, shares, extra, antes, aEntrar}] (o extra
   muda: leva a escolha, e o dia quando não o tinha); seguir — função sem argumentos.
   Devolve: nada — segue quando não falta nenhuma; um «Cancelar» volta ao modal. */
function perguntarDosMovimentos(propostas, seguir) {
  if (!servicoLigado('properties')) return seguir();
  var proxima = function (i) {
    var pr = propostas[i];
    if (!pr) return seguir();
    var dia = pr.extra.desde || today();
    chamarServico('properties', 'imvPerguntarMovimentos', { p: pr.antes, novo: { ownerIds: Object.keys(pr.shares), ownerShares: pr.shares }, desde: dia, aEntrar: pr.aEntrar, nome: pr.nome }, function (m) {
      if (m) { pr.extra.movimentos = m; pr.extra.desde = dia; }
      proxima(i + 1);
    });
  };
  proxima(0);
}

/* Repinta, no modal das partilhas, o bloco debaixo de uma casa: a casa nova
   marcada leva os campos das quotas e a pergunta de desde quando o outro é
   dono, com o que lá estava escrito, se já tinha sido marcada — ou, com
   quotas escritas, a frase da janela (quotasDaCasaNovaHtml); a já partilhada e marcada, a divisão
   (quotasDaCasaHtml); a já partilhada e desmarcada, a frase de que o outro
   deixa de a ver; a nova desmarcada, nada. As casas do outro não têm caixa
   e levam sempre a divisão.
   Recebe: hid — o id da casa.
   Devolve: nada — escreve o bloco #cw_qb_<hid>. */
function pintarBlocoDaCasa(hid) {
  var em = CW._partilha, bloco = document.getElementById('cw_qb_' + hid);
  if (!em || !bloco) return;
  var caixa = document.getElementById('cw_sh_' + hid);
  var ja = em.antes.indexOf(hid) > -1;
  if (!caixa || caixa.checked) { bloco.innerHTML = ja || !caixa ? quotasDaCasaHtml(hid) : quotasDaCasaNovaHtml(hid); return; }
  bloco.innerHTML = ja
    ? '<p class="hint pt-sai">Ao guardar, ' + esc(em.peer.name || em.peer.email || em.peer.id) + ' deixa de ver esta casa e de ter quota nela.</p>'
    : '';
}

/* Guarda o que está escrito nos campos das quotas de uma casa, antes de os
   tirar do modal, para voltarem iguais se a pessoa mudar de ideias.
   Recebe: hid — o id da casa.
   Devolve: nada — guarda em CW._partilha.escrito. */
function guardarEscrito(hid) {
  var em = CW._partilha;
  var p = (db.properties || []).find(function (x) { return x.id === hid; });
  // sem campos no ecrã (a casa vai pela janela) não há nada a guardar
  if (!document.getElementById('cw_q_' + hid + '_' + em.peer.id)) return;
  em.escrito[hid] = quotasEscritas(hid, quotasDe(p, em.peer)).texto;
  var dia = document.getElementById('cw_qdia_' + hid);
  if (dia) em.dia[hid] = String(dia.value || '');
}

/* Ao marcar ou desmarcar uma casa minha no modal das partilhas: a nova
   ganha (ou perde) os campos das quotas; a já partilhada perde a divisão e
   ganha a frase de que o outro deixa de a ver (ou volta ao que era). O que
   estava escrito guarda-se para o caso de voltar.
   Recebe: hid — o id da casa.
   Devolve: nada — repinta o bloco dessa casa. */
CW.shareCasaMudou = function (hid) {
  var em = CW._partilha, caixa = document.getElementById('cw_sh_' + hid);
  if (!em || !caixa) return;
  var ja = em.antes.indexOf(hid) > -1;
  if (!caixa.checked && (!ja || em.propor[hid])) guardarEscrito(hid);
  pintarBlocoDaCasa(hid);
};

/* «Propor nova divisão» numa casa já partilhada, no modal das partilhas:
   abre os campos com a divisão atual; o Guardar do modal envia a proposta.
   Recebe: hid — o id da casa.
   Devolve: nada — repinta o bloco dessa casa. */
CW.shareProporAbrir = function (hid) {
  if (!CW._partilha) return;
  CW._partilha.propor[hid] = true;
  pintarBlocoDaCasa(hid);
};

/* «Não propor»: fecha os campos da nova divisão sem enviar nada — o que lá
   estava escrito fica guardado, se se voltar a abrir.
   Recebe: hid — o id da casa.
   Devolve: nada — repinta o bloco dessa casa. */
CW.shareProporFechar = function (hid) {
  if (!CW._partilha) return;
  guardarEscrito(hid);
  CW._partilha.propor[hid] = false;
  pintarBlocoDaCasa(hid);
};

/* Confirmar, rejeitar ou cancelar a proposta de divisão de uma casa, sem
   sair do modal das partilhas (utilizadores.js:CW.answerProposal fala com a
   API); depois repinta o bloco da casa com o que o servidor diz.
   Recebe: hid — o id da casa; accept — 1 confirma, 0 rejeita ou cancela.
   Devolve: a promessa (resolve depois de repintar). */
CW.shareResponder = function (hid, accept) {
  return Promise.resolve(CW.answerProposal(hid, accept)).then(function () { pintarBlocoDaCasa(hid); });
};

/* A divisão escrita nos campos de uma casa, validada.
   Recebe: p — a casa; peer — o par da ligação.
   Devolve: {erro} com a frase do que está mal, ou {quem, q} com os
   comproprietários e o que está escrito (quotasEscritas). */
function divisaoEscrita(p, peer) {
  var nome = p.name || 'Sem nome', quem = quotasDe(p, peer), q = quotasEscritas(p.id, quem);
  if (q.invalida) return { erro: 'Escreve uma quota entre 0 e 100 para cada dono de ' + nome + '.' };
  if (Math.abs(q.total - 100) > 0.5) return { erro: 'As quotas de ' + nome + ' somam ' + dec(Math.round(q.total * 100) / 100) + '%, e têm de somar 100%.' };
  return { quem: quem, q: q };
}

/* Quantas das propostas enviadas ficaram à espera da confirmação dos outros.
   A de uma casa partilhada a meias com a divisão de hoje (50/50 → 50/50) já
   não fica: o servidor aplica-a logo (applied, worker/src/rotas/casas.js:
   propostaSemMudanca, KAN-127-7), e o aviso não pode dizer que falta o sim
   de ninguém.
   Recebe: respostas — as respostas da rota ({applied}); as que falharam não entram.
   Devolve: o número (inteiro). */
function propostasAEspera(respostas) {
  return (respostas || []).filter(function (r) { return r && !r.applied; }).length;
}

/* O modal da partilha com a ligação connId: o que partilho com o outro e o
   que ele partilha comigo. Nas minhas casas, a caixa adiciona ou remove a
   casa da partilha — a nova traz as quotas ao marcá-la, a que deixa de ser
   partilhada diz que o outro deixa de a ver —, e cada casa partilhada (as
   minhas e as dele) mostra a divisão em vigor, com a proposta por responder
   e o «Propor nova divisão» (quotasDaCasaHtml). Ao guardar valida as quotas
   escritas antes de gravar o que quer que seja, envia a lista à API e segue
   as propostas (enviarProposta): a de cada casa nova, com a divisão escrita
   (a partir da real) e desde quando o par é dono (N017, N018 — o servidor
   fecha o período na entrada, e «desde sempre» tira-o), e a das partilhadas
   onde se abriu uma nova divisão diferente da atual. As casas novas com
   quotas escritas ou donos fora da app vão pela janela das quotas, uma de
   cada vez, depois de guardar (a fila _shareQueue, nextShareProposal).
   Recebe: connId — o id da ligação.
   Devolve: nada — abre o modal; o guardar acontece no onSave. */
CW.sharesModal = function (connId) {
  var c = (CW.state.connections || []).find(function (x) { return x.id === connId; });
  if (!c) return;
  var nomePar = c.peer.name || c.peer.email || c.peer.id;
  // só os imóveis que criei eu: nunca os de colaboração nem os que outro partilhou comigo
  var myHouses = (db.properties || []).filter(function (p) { return cwMinha(p); });
  var dele = (c.peerShares || []).map(function (id) { return (db.properties || []).find(function (p) { return p.id === id; }); }).filter(Boolean);
  var before = (c.myShares || []).slice();
  // o que os blocos precisam: o par, as casas que já partilhava, o escrito de
  // cada casa, as divisões abertas e, nas casas novas, desde quando o par é dono
  CW._partilha = { peer: c.peer, antes: before, escrito: {}, propor: {}, quando: {}, dia: {} };
  var cartao = function (p, caixa) {
    return '<div class="card u-p-12px-13px">' + (caixa
      ? '<label class="u-d-flex u-g-11px u-ai-center u-cur-pointer">' +
        '<input type="checkbox" class="u-w-18px u-h-18px" id="cw_sh_' + p.id + '" ' + (before.indexOf(p.id) > -1 ? 'checked ' : '') +
        'data-toca="rascunho" data-change="CW.shareCasaMudou(\'' + jsq(p.id) + '\')">'
      : '<div class="u-minw-0">') +
      '<span class="u-minw-0"><b class="u-d-block">' + esc(p.name || 'Sem nome') + '</b>' +
      '<span class="small">' + esc(p.address || '') + '</span></span>' + (caixa ? '</label>' : '</div>') +
      '<div id="cw_qb_' + p.id + '">' + (caixa && before.indexOf(p.id) < 0 ? '' : quotasDaCasaHtml(p.id)) + '</div></div>';
  };
  var minhas = myHouses.length
    ? '<div class="hint">Casas que partilhas com ' + esc(nomePar) + ': passa a ver e editar tudo o que lhes pertence — contratos, movimentos e pessoas. ' +
      'Marca para adicionar, desmarca para remover.</div>' +
      '<div class="list u-g-8px">' + myHouses.map(function (p) { return cartao(p, true); }).join('') + '</div>'
    : '<div class="hint">Ainda não tens casas para partilhar.</div>';
  var recebidas = dele.length
    ? '<div class="section-title">O que ' + esc(nomePar) + ' partilha contigo</div>' +
      '<div class="list u-g-8px">' + dele.map(function (p) { return cartao(p, false); }).join('') + '</div>'
    : '';
  openModal('Partilha com ' + nomePar, '<div class="form">' + minhas + recebidas + '</div>');
  onSave = function () {
    var ids = myHouses.filter(function (p) {
      var e = document.getElementById('cw_sh_' + p.id);
      return e && e.checked;
    }).map(function (p) { return p.id; });
    var em = CW._partilha;
    // as quotas validam-se todas antes de gravar o que quer que seja
    var propostas = [], janelas = [];
    var casas = ids.map(function (id) { return myHouses.find(function (x) { return x.id === id; }); }).concat(dele);
    for (var i = 0; i < casas.length; i++) {
      var p = casas[i], nova = dele.indexOf(p) < 0 && before.indexOf(p.id) < 0;
      if (!nova && !em.propor[p.id]) continue;
      // a casa nova com quotas escritas ou donos de fora vai pela janela das quotas, depois de guardar (N017)
      if (nova && partilhaPelaJanela(p)) { janelas.push({ hid: p.id, entrou: [c.peer.id] }); continue; }
      var d = divisaoEscrita(p, c.peer);
      if (d.erro) return toast(d.erro);
      if (nova) {
        // a casa nova leva sempre a proposta, com desde quando o par é dono (N018):
        // «desde sempre» tira o período que o servidor fecha na entrada
        var desde = 'sempre';
        if (em.quando[p.id] === 'dia') {
          var dia = String(val('cw_qdia_' + p.id) || '').slice(0, 10);
          if (!dataExiste(dia)) return falhaCampo('cw_qdia_' + p.id, 'Escolhe o dia em que ' + (c.peer.name || 'o outro') + ' passou a ser dono.');
          if (dia > today()) return falhaCampo('cw_qdia_' + p.id, 'O dia não pode ser depois de hoje.');
          desde = dia;
        }
        // antes de guardar o par ainda não é dono: as quotas antigas são as de agora
        propostas.push({ hid: p.id, nome: p.name || 'Sem nome', shares: d.q.shares, extra: { desde: desde }, aEntrar: true,
          antes: (p.ownerIds || []).length ? p : Object.assign({}, p, { ownerIds: [CW.user.id] }) });
        continue;
      }
      var cur = sharesOf(p);
      // igual à divisão atual da partilhada: não há nada para confirmar
      var diferente = d.quem.some(function (u) { return Math.abs(d.q.shares[u.id] - (cur[u.id] || 0) * 100) >= 0.1; });
      if (diferente) propostas.push({ hid: p.id, nome: p.name || 'Sem nome', shares: d.q.shares, extra: {}, antes: p });
    }
    perguntarDosMovimentos(propostas, function () {
    var mudou = ids.length !== before.length || ids.some(function (id) { return before.indexOf(id) < 0; });
    var falhas = [], respostas = [];
    // uma casa acabada de adicionar pode ainda não ter subido: envia-se primeiro (KAN-258)
    var noServidor = (CW.state && CW.state.houses) || [];
    var porSubir = ids.some(function (id) { return !noServidor.some(function (h) { return h.id === id; }); });
    (porSubir ? pushNow() : Promise.resolve())
      .then(function () { return api('PUT', '/api/connections/' + connId + '/shares', { houseIds: ids }); })
      .then(function () {
        closeModal();
        // as casas mudam já de donos no ecrã; o estado lê-se uma vez, no fim das propostas
        var lig = listaDoEstado(CW.state, 'connections').find(function (x) { return x.id === connId; });
        if (lig) lig.myShares = ids.slice();
        donosDasMinhasCasas(c.peer.id, ids.filter(function (id) { return before.indexOf(id) < 0; }), before.filter(function (id) { return ids.indexOf(id) < 0; }));
        save(); buildNav(); render();
        // as propostas seguem uma a uma, já com a partilha no servidor; uma que falhe não trava as outras
        return propostas.reduce(function (seq, pr) {
          return seq.then(function () {
            return enviarProposta(pr.hid, pr.shares, pr.extra)
              .then(function (r) { respostas.push(r); propostaSeguiuAqui(pr.hid, pr.shares, pr.extra, r); })
              .catch(function (e) { falhas.push(pr.nome + ': ' + String(e.message || 'não seguiu').replace(/\.$/, '')); });
          });
        }, Promise.resolve());
      })
      .then(function () {
        var lido = aposAcao();
        // só as que ficaram à espera do outro: a divisão igual à de hoje aplica-se já (KAN-127-7)
        var n = propostasAEspera(respostas);
        if (falhas.length) {
          toast((mudou ? 'Partilha atualizada, mas a proposta de divisão não seguiu — ' : 'A proposta de divisão não seguiu — ') +
            falhas.join('; ') + '. Podes propô-la na ficha do imóvel.', { ms: 7000 });
        } else if (n) {
          toast((mudou ? 'Partilha atualizada. ' : '') + (n === 1 ? 'A proposta de divisão seguiu — falta a confirmação do outro comproprietário.'
            : n + ' propostas de divisão seguiram — falta a confirmação dos outros comproprietários.'), { ms: 5000 });
        } else toast('Partilha atualizada.');
        // as casas com quotas escritas abrem a janela das quotas, uma de cada vez (N017),
        // já com o período que o servidor fechou na entrada: vem na leitura
        if (janelas.length) return lido.then(function () { CW._shareQueue = (CW._shareQueue || []).concat(janelas); nextShareProposal(); });
      })
      .catch(function (e) { avisoComAjuda(e.message, 'partilha-guardar', { erro: e }); });
    });
  };
};

/* As casas em que alguém acabou de entrar por um grupo ou por um pedido de
   partilha aceite e em que o servidor fechou o período das quotas na
   véspera: o último período do quotasHist leva a marca entrada, com quem
   entrou (worker/src/lib/acesso.js:fecharQuotasNaEntrada, N018). É o que pede
   a janela das quotas com «… já era dono antes de entrar na app?». Uma
   entrada que não abriu período (quem entrou fica com 0 %, a Declaração de
   ninguém muda) não tem a marca e fica de fora. Lê o estado já relido
   (CW.state.houses[].data, o JSON da casa como o servidor o guarda: o
   normQuotasHist do cliente tira a marca).
   Recebe: hids — as casas a ver; quem — os ids de quem pode ter entrado.
   Devolve: [{hid, entrou: [ids]}], pela ordem de hids e sem repetir casas. */
function entradasPorResponder(hids, quem) {
  var casas = (CW.state && Array.isArray(CW.state.houses)) ? CW.state.houses : [];
  var out = [];
  (hids || []).forEach(function (hid) {
    if (out.some(function (x) { return x.hid === hid; })) return;
    var h = casas.find(function (x) { return x && x.id === hid; });
    var hist = h && h.data && Array.isArray(h.data.quotasHist) ? h.data.quotasHist : [];
    var ult = null;
    hist.forEach(function (e) { if (e && typeof e.ate === 'string' && (!ult || e.ate > ult.ate)) ult = e; });
    var marca = ult && Array.isArray(ult.entrada) ? ult.entrada : [];
    var entrou = (quem || []).filter(function (u) { return marca.indexOf(u) > -1; });
    if (entrou.length) out.push({ hid: hid, entrou: entrou });
  });
  return out;
}

/* Depois de alguém entrar em casas por um grupo (aceite pelo dono, ou casas
   que entram nele) ou por um pedido de partilha aceite: as que fecharam o
   período das quotas (entradasPorResponder) entram na fila das janelas das
   quotas e abre-se a primeira (nextShareProposal), como depois de uma
   partilha numa ligação. Quem entrou sou eu (o pedido aceite) vai como id
   solto: a janela tira quem entrou do último período guardado
   (imovel.js:imvPropostaAbrir), e eu não fico de fora.
   Recebe: hids — as casas; quem — os ids de quem pode ter entrado.
   Devolve: quantas janelas ficaram na fila. */
function abrirJanelasDaEntrada(hids, quem) {
  var eu = meuId();
  var novas = entradasPorResponder(hids, quem).map(function (x) {
    return x.entrou.length === 1 && x.entrou[0] === eu ? x.hid : x;
  });
  if (!novas.length) return 0;
  CW._shareQueue = (CW._shareQueue || []).concat(novas);
  nextShareProposal();
  return novas.length;
}

// Passa à casa seguinte na fila das janelas das quotas: as que o modal das
// partilhas deixou (as casas partilhadas com quotas escritas ou donos fora da
// app, N017) e as das entradas por um grupo ou por um pedido de partilha
// aceite (abrirJanelasDaEntrada, N018). Cada uma abre a janela «Divisão de
// quotas» com quem entrou (imovel.js:imvPropostaAbrir), e o Guardar ou o fim
// dela chama esta outra vez. Uma entrada da fila é {hid, entrou: [ids]}, ou
// só o id (quem entrou é quem não estava no último período guardado).
// Devolve: nada — abre a janela seguinte, se a houver.
function nextShareProposal() {
  var nxt = (CW._shareQueue || []).shift();
  if (!nxt) return;
  if (typeof nxt === 'object') CW.proposeShares(nxt.hid, { entrou: (nxt.entrou || []).slice() });
  else CW.proposeShares(nxt, true);
}

/* Modal de mudança de palavra-passe, com os requisitos a acenderem-se à
   medida que se escreve — a mesma caixa do registo (entrada.js:pintarRequisitos:
   o visto verde e o círculo vazio, desenhados pelo ic e não por caracteres).
   Quem entra com Google deixa o campo da atual vazio.
   Recebe: nada.
   Devolve: nada — abre o modal e liga os requisitos ao campo. */
CW.passwordModal = function () {
  var body = '<div class="form">' +
    '<div class="hint">Ao mudar a palavra-passe, todos os outros aparelhos têm de iniciar sessão de novo. ' +
    'Este continua ligado.</div>' +
    '<label>Palavra-passe atual<input id="cw_pw_cur" type="password" autocomplete="current-password" placeholder="Opcional"></label>' +
    '<div class="hint u-m-n4px-0-0">Só fica vazia se entras com o Google.</div>' +
    '<label>Nova palavra-passe <span class="req">*</span><input id="cw_pw_new" type="password" autocomplete="new-password" aria-describedby="cw_pw_req"></label>' +
    '<div id="cw_pw_req" class="ent-reqs"></div>' +
    '<label>Confirmar nova palavra-passe <span class="req">*</span><input id="cw_pw_new2" type="password" autocomplete="new-password"></label>' +
    '<div id="cw_pw_err" class="small u-c-v-danger" role="alert"></div></div>';
  openModal('Mudar palavra-passe', body,
    '<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>' +
    '<button class="btn primary" data-toca="dados" data-click="CW.savePassword()">Guardar</button>');
  var inp = document.getElementById('cw_pw_new');
  if (typeof pintarRequisitos !== 'function' || !inp) return;
  pintarRequisitos('', 'cw_pw_req');
  inp.addEventListener('input', function () { pintarRequisitos(inp.value, 'cw_pw_req'); });
};

/* O erro da palavra-passe nova junto do campo (componentes.js:falhaCampo),
   sem lhe tirar a ligação à caixa dos requisitos: o falhaCampo troca o
   aria-describedby pelo id do erro, e aqui fica com os dois enquanto o erro
   está à vista, e volta só aos requisitos à primeira tecla.
   Recebe: msg — a frase do erro.
   Devolve: nada — marca o campo #cw_pw_new com o erro por baixo. */
function falhaPalavraNova(msg) {
  falhaCampo('cw_pw_new', msg);
  var e = document.getElementById('cw_pw_new');
  if (!e || typeof e.insertAdjacentElement !== 'function') return;
  e.setAttribute('aria-describedby', 'cw_pw_new-erro cw_pw_req');
  e.addEventListener('input', function () { e.setAttribute('aria-describedby', 'cw_pw_req'); }, { once: true });
}

/* Valida a nova palavra-passe e envia a mudança à API; o servidor termina as
   sessões dos outros aparelhos e põe a nova deste no cookie
   (nucleo.js:sessaoRodada acerta o que o aparelho guarda). O que se pode
   dizer antes de perguntar ao servidor diz-se junto do campo (a palavra-passe
   fraca na nova, o desencontro na confirmação); o que o servidor responde
   fica no fundo do modal — incluindo a palavra-passe atual errada, que não
   encerra a sessão (nucleo.js:sessaoCaiu).
   Devolve: nada — envia a mudança à API e fecha o modal quando corre bem. */
CW.savePassword = function () {
  var e = document.getElementById('cw_pw_err');
  e.textContent = '';
  var next = val('cw_pw_new');
  var prob = passProblem(next);
  if (prob) return falhaPalavraNova(prob);
  if (next !== val('cw_pw_new2')) return falhaCampo('cw_pw_new2', 'As palavras-passe não coincidem.');
  api('POST', '/api/me/password', { current: val('cw_pw_cur'), next: next })
    .then(function (r) {
      sessaoRodada(r);
      closeModal();
      dizDaConta('Palavra-passe alterada. Os outros aparelhos têm de entrar de novo.');
    })
    .catch(function (err) { e.textContent = err.message || 'Não foi possível mudar a palavra-passe.'; });
};

// Depois de confirmado, termina a sessão em todos os outros aparelhos; este
// continua ligado — a sessão nova vem no cookie (nucleo.js:sessaoRodada).
// Devolve: nada — pede confirmação e chama a API.
CW.revokeSessions = function () {
  confirmModal('Terminar as outras sessões',
    'Todos os outros aparelhos onde tenhas a conta aberta passam a pedir início de sessão. Este continua ligado.',
    function () {
      api('DELETE', '/api/me/sessions')
        .then(function (r) {
          sessaoRodada(r);
          dizDaConta('Sessões terminadas nos outros aparelhos.');
        })
        .catch(function (err) { dizDaConta(err.message || 'Não foi possível terminar as outras sessões.', true); });
    });
};

/* O desfecho de mudar a palavra-passe ou de terminar as outras sessões, onde
   se vê: no ecrã «Confirma o teu email», quando é dele que a pessoa as abriu
   (entrada.js:CW.protegerNoPortao; um aviso ficava por trás do ecrã), ou num
   aviso, nas Definições — é o que o entrada.js:dizDoEmail decide.
   Recebe: frase — o texto; erro (opcional) — verdadeiro para o dizer como erro.
   Devolve: nada. */
function dizDaConta(frase, erro) {
  if (typeof dizDoEmail === 'function') dizDoEmail(frase, erro);
  else toast(frase);
}

/* O que apagar a conta faz aos outros donos, dito antes (N021, N067): os
   meus imóveis que têm outros donos na app desaparecem também para eles (e
   o caminho para os deixar: transferir o controlo); nos imóveis dos outros
   de que sou dono, a minha quota passa aos que ficam a partir de hoje, e são
   avisados (worker/src/lib/acesso.js:purgeAccount).
   Devolve: o HTML das frases (nomes escapados), ou '' sem casas partilhadas. */
function fraseApagarContaAosOutros() {
  var eu = CW.user ? CW.user.id : '';
  var casas = db.properties || [];
  var outrosDe = function (p) { return (p.ownerIds || []).filter(function (u) { return u && u !== eu; }); };
  var minhas = casas.filter(function (p) { return cwMinha(p) && outrosDe(p).length; });
  var delas = casas.filter(function (p) { return !cwMinha(p) && (p.ownerIds || []).indexOf(eu) > -1; });
  var out = '';
  if (minhas.length) {
    var gente = [];
    minhas.forEach(function (p) { outrosDe(p).forEach(function (u) { if (gente.indexOf(u) < 0) gente.push(u); }); });
    var nomes = listaE(gente.map(function (u) { return '<b>' + esc(nomeUtilizador(u)) + '</b>'; }));
    out += '<div class="hint">' + (minhas.length === 1 ? 'Um dos teus imóveis, <b>' + esc(minhas[0].name || 'Sem nome') + '</b>, tem'
      : minhas.length + ' dos teus imóveis têm') + ' outros donos na app (' + nomes + '): ' + (minhas.length === 1 ? 'desaparece' : 'desaparecem') +
      ' também para ' + (gente.length === 1 ? 'essa pessoa' : 'essas pessoas') + ', da lista e do IRS. Para ' + (minhas.length === 1 ? 'o deixares' : 'os deixares') +
      ' a quem fica, transfere primeiro o controlo, na ficha ' + (minhas.length === 1 ? 'desse imóvel' : 'de cada imóvel') + '.</div>';
  }
  if (delas.length) {
    out += '<div class="hint">Nos imóveis que outras pessoas partilham contigo (' + listaE(delas.map(function (p) { return '<b>' + esc(p.name || 'Sem nome') + '</b>'; })) +
      '), a tua quota passa, na app, para quem fica a partir de hoje, e cada pessoa recebe um aviso.</div>';
  }
  return out;
}

// Modal de confirmação para apagar a conta: diz quantos imóveis se perdem, o
// que isso faz aos outros donos (fraseApagarContaAosOutros) e exige escrever
// APAGAR e a palavra-passe. A janela abre logo e pergunta ao /api/me se a conta
// tem uma (palavraDoApagar); até lá, e sem rede, o campo diz quando fica vazio.
// Devolve: nada — abre o modal de confirmação.
CW.deleteAccount = function () {
  var mine = (db.properties || []).filter(function (p) { return cwMinha(p); }).length;
  var body = '<div class="form">' +
    '<div class="hint u-c-v-danger"><b>Isto não se pode desfazer.</b> ' +
    (mine ? 'Vais apagar ' + (mine === 1 ? '1 imóvel' : mine + ' imóveis') + ', com os contratos, os movimentos e as pessoas que ' +
        (mine === 1 ? 'lhe pertencem' : 'lhes pertencem') + ', e deixas'
      : 'Não tens imóveis teus. Vais apagar os teus dados, e deixas') +
    ' de ter contas ligadas à tua.</div>' + fraseApagarContaAosOutros() +
    '<div class="hint">Onde o teu nome ficou num registo das casas de outras pessoas (um movimento pago por ti, por exemplo), passa a ler-se ' +
    '<b>Conta apagada</b>. Deixas de ver as casas que outras pessoas partilharam contigo, e os dados dessas pessoas não são apagados.</div>' +
    '<div class="hint">Se quiseres guardar os teus registos, cancela e faz primeiro uma cópia de segurança ' +
    'em Definições → Importar e cópias → Guardar cópia.</div>' +
    '<label><span class="rotulo-txt">Escreve <b>APAGAR</b> para confirmar</span> <span class="req">*</span><input id="cw_del_c" class="u-tt-uppercase" placeholder="APAGAR" autocomplete="off"></label>' +
    '<label id="cw_del_pl"><span class="rotulo-txt">Palavra-passe</span> <span class="req" id="cw_del_pr" hidden>*</span><input id="cw_del_p" type="password" placeholder="Opcional" autocomplete="current-password"></label>' +
    '<div class="hint u-m-n4px-0-0" id="cw_del_ph">Só fica vazia se entras com o Google.</div>' +
    '<div id="cw_del_e" class="small u-c-v-danger"></div></div>';
  openModal('Apagar a minha conta', body,
    '<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>' +
    '<button class="btn danger" data-toca="dados" data-click="CW.doDeleteAccount()">Apagar definitivamente</button>');
  api('GET', '/api/me').then(function (m) { palavraDoApagar(!!(m && m.temPalavraPasse)); }).catch(function () {});
};

/* Acerta o campo da palavra-passe na janela de apagar a conta (KAN-259): numa
   conta com palavra-passe é obrigatório, com o asterisco; numa que só entra
   com o Google não há campo. Quem manda é o servidor
   (worker/src/rotas/conta.js:pedePalavraPasse). O que já se escreveu fica.
   Recebe: tem — se a conta tem palavra-passe (booleano).
   Devolve: nada; sem a janela aberta não faz nada. */
function palavraDoApagar(tem) {
  var rotulo = document.getElementById('cw_del_pl'), nota = document.getElementById('cw_del_ph');
  if (!rotulo) return;
  if (nota) nota.remove();
  if (!tem) { rotulo.remove(); return; }
  document.getElementById('cw_del_pr').hidden = false;
  document.getElementById('cw_del_p').removeAttribute('placeholder');
}

/* Apaga a conta na API (confirmação e palavra-passe validadas lá) e limpa
   este aparelho — dados locais, sessão e retrato, pelo ritual de saída
   (nucleo.js:encerrarSessao) — a acabar no ecrã de entrada. Numa conta de
   teste o servidor pode entregar logo a seguinte, e nesse caso a app
   recarrega já com ela em vez de cair no login.
   Devolve: nada — apaga a conta, limpa o aparelho e acaba no ecrã de
   entrada (ou recarrega com a conta seguinte). */
CW.doDeleteAccount = function () {
  var e = document.getElementById('cw_del_e');
  e.textContent = '';
  api('DELETE', '/api/me', { confirm: val('cw_del_c'), password: val('cw_del_p') })
    .then(function (r) {
      /* numa conta de teste, o servidor entrega logo a próxima (a irmã do
         mesmo dev, ou uma nova), já com o cookie dela: troca-se em vez de
         cair no login. O token, quando vem, é o de um fluxo de teste */
      if (r && r.proxima && r.proxima.id) {
        var nova = { id: r.proxima.id, email: r.proxima.email, name: r.proxima.name };
        if (r.proxima.token) nova.token = r.proxima.token;
        try { localStorage.setItem(LS_USER, JSON.stringify(nova)); } catch (x) {}
        location.reload();
        return;
      }
      encerrarSessao({ apagarDados: true, mensagem: 'Conta apagada. Obrigado por teres experimentado.' });
    })
    .catch(function (err) { e.textContent = err.message || 'Não foi possível apagar a conta.'; });
};

/* «Terminar sessão» pergunta se o aparelho é de quem sai, sempre (a resposta
   não se guarda): num computador partilhado, a base que ficava depois de sair
   (imóveis, inquilinos com email, telefone e NIF, movimentos) lia-a quem viesse
   a seguir. A janela (janelaDeSair) tem três saídas: Cancelar; «Sim, é meu»
   ('manter'), que sai como sempre saiu e deixa os dados para voltar a entrar
   depressa; e «Não, apagar os dados daqui» ('apagar'), que sai com
   nucleo.js:encerrarSessao({apagarDados}). Antes de apagar, o que a conta
   ainda não tem (nucleo.js:porEnviarAoSair) envia-se primeiro
   (nucleo.js:enviarAntesDeSair), com a janela a dizê-lo; o que mesmo assim
   ficar diz-se numa janela própria (janelaPorEnviar), e só se apaga com
   'apagar-mesmo', a escolha de quem viu a lista. Nada por enviar se perde
   calado.
   Recebe: escolha (opcional) — sem ela abre a pergunta; 'manter', 'apagar',
   'tentar' (enviar de novo o que ficou) ou 'apagar-mesmo'.
   Devolve: nada — abre ou muda a janela, ou termina a sessão e volta ao ecrã de entrada. */
CW.logout = function (escolha) {
  if (!CW.user) return;
  if (escolha === 'manter') { closeAllModals(); encerrarSessao({ avisarServidor: true }); return; }
  if (escolha === 'apagar-mesmo') { closeAllModals(); encerrarSessao({ avisarServidor: true, apagarDados: true }); return; }
  if (escolha === 'apagar' || escolha === 'tentar') {
    var falta = porEnviarAoSair();
    if (!falta.total) { closeAllModals(); encerrarSessao({ avisarServidor: true, apagarDados: true }); return; }
    // só as tarefas por guardar: enviar não as leva, diz-se já
    if (!falta.alteracoes && !falta.anexos) { janelaPorEnviar(falta); return; }
    var L = janelaDeSair('enviar');
    enviarAntesDeSair().then(function (r) {
      /* fechou-se a janela entretanto (Cancelar), ou a sessão já acabou: não se
         faz mais nada. Outra janela que tenha aberto por cima (uma apresentação)
         não conta como Cancelar: a resposta segue na mesma */
      if (!CW.user || typeof modalStack === 'undefined' || modalStack.indexOf(L) < 0) return;
      if (!r.total) { closeAllModals(); encerrarSessao({ avisarServidor: true, apagarDados: true }); return; }
      janelaPorEnviar(r);
    });
    return;
  }
  janelaDeSair('pergunta');
};

/* A janela do «Terminar sessão» (CW.logout): a pergunta «Este aparelho é
   teu?» com as duas respostas em linhas que se tocam, como as da página
   Segurança (pt-linha), e o Cancelar no rodapé; ou, depois do «Não», o
   «A enviar» enquanto o que falta sobe. Abre-se a primeira vez e muda-se
   depois (setModal), sem empilhar. O apagar é a linha vermelha e declara o
   risco (data-risco="destroi").
   Recebe: fase — 'pergunta' ou 'enviar'.
   Devolve: a camada da janela. */
function janelaDeSair(fase) {
  var cancelar = '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>';
  var corpo = fase === 'enviar'
    ? '<div class="espera" role="status"><span class="roda" aria-hidden="true"></span><p class="u-m-0"><b>A enviar para a tua conta.</b> ' +
        'Há alterações que ainda não chegaram ao servidor. Quando chegarem, os dados saem deste aparelho.</p></div>'
    : '<p class="u-m-0-0-8px"><b>Este aparelho é teu?</b></p>' +
      '<p class="hint u-fs-14px u-m-0-0-12px">Se não é (o computador do escritório, de um familiar, de uma biblioteca), apaga daqui os teus dados: ' +
        'quem usar o aparelho a seguir não os vê. Na tua conta continuam todos.</p>' +
      '<div class="card pt-cartao">' +
        linhaDeSair('Sim, é meu', 'Os dados ficam neste aparelho e aparecem logo quando voltares a entrar.', "CW.logout('manter')") +
        linhaDeSair('Não, apagar os dados daqui', 'Os imóveis, as pessoas, os movimentos e os documentos saem deste aparelho. Voltam da conta quando entrares de novo.',
          "CW.logout('apagar')", true) +
      '</div>';
  var aberta = typeof modalTop === 'function' && modalTop();
  var L = aberta && aberta.rstJanela === 'terminar-sessao' ? setModal('Terminar sessão', corpo, cancelar) : openModal('Terminar sessão', corpo, cancelar);
  if (L) L.rstJanela = 'terminar-sessao';
  return L;
}

/* Uma resposta da janela do «Terminar sessão»: um botão de verdade, com o
   título e a frase do que acontece, na forma das linhas da página Segurança.
   Recebe: rotulo, sub — os textos; acao — o data-click; perigo (opcional) —
   true para a linha vermelha que apaga.
   Devolve: o HTML do botão. */
function linhaDeSair(rotulo, sub, acao, perigo) {
  return '<button type="button" class="pt-linha' + (perigo ? ' pt-perigo' : '') + '" data-toca="dados"' + (perigo ? ' data-risco="destroi"' : '') +
    ' data-click="' + acao + '"><span class="pt-txt"><b class="u-d-block">' + rotulo + '</b><span class="small">' + sub + '</span></span></button>';
}

/* O que ainda não chegou à conta, antes de apagar os dados deste aparelho:
   a lista do que se perde (alterações, listas de tarefas por guardar,
   anexos a subir, cada um com o seu plural), o que fazer com cada um, e as
   saídas — tentar enviar de novo (só quando enviar resolve), sair e manter
   os dados, ou apagar mesmo assim. O Cancelar fica no rodapé.
   Recebe: r — o de nucleo.js:porEnviarAoSair ({alteracoes, tarefas, anexos}).
   Devolve: nada — muda a janela (ou abre-a). */
function janelaPorEnviar(r) {
  var pl = function (n, um, varios) { return n === 1 ? '1 ' + um : n + ' ' + varios; };
  var itens = [];
  if (r.alteracoes) itens.push(pl(r.alteracoes, 'alteração aos teus dados', 'alterações aos teus dados'));
  if (r.anexos) itens.push(pl(r.anexos, 'documento ainda a subir', 'documentos ainda a subir'));
  if (r.tarefas) itens.push(pl(r.tarefas, 'lista de tarefas por guardar', 'listas de tarefas por guardar'));
  var enviar = r.alteracoes || r.anexos;
  var como = (enviar ? 'O que está por enviar sobe quando houver ligação à internet. ' : '') +
    (r.tarefas ? 'As tarefas sobem quando as guardares na lista delas, na ficha do imóvel ou do contrato. ' : '');
  var corpo = '<p class="u-m-0-0-8px"><b>Isto ainda não chegou à tua conta:</b></p>' +
    '<p class="u-fs-14px u-m-0-0-8px">' + itens.map(function (x) { return '· ' + esc(x); }).join('<br>') + '</p>' +
    '<p class="hint u-fs-14px u-m-0-0-12px">' + como + 'Se apagares agora os dados deste aparelho, perdes isto.</p>' +
    '<div class="card pt-cartao">' +
      (enviar ? linhaDeSair('Tentar enviar de novo', 'Precisa de ligação à internet. Depois, os dados saem deste aparelho.', "CW.logout('tentar')") : '') +
      linhaDeSair('Terminar e manter os dados', 'Ficam neste aparelho e sobem quando voltares a entrar.', "CW.logout('manter')") +
      linhaDeSair('Apagar sem enviar', 'Perdes o que está acima. O resto continua na tua conta.', "CW.logout('apagar-mesmo')", true) +
    '</div>';
  var cancelar = '<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>';
  var aberta = typeof modalTop === 'function' && modalTop();
  var L = aberta && aberta.rstJanela === 'terminar-sessao' ? setModal('Ainda há dados por enviar', corpo, cancelar) : openModal('Ainda há dados por enviar', corpo, cancelar);
  if (L) L.rstJanela = 'terminar-sessao';
}

/* ---------------- aviso legal ---------------- */

SUBPAGE.cloud = { label: 'Segurança', sub: 'Palavra-passe, sessões e apagar a conta' };
SUBPAGE.legal = { label: 'Aviso legal', sub: 'Condições de utilização e privacidade' };
SUBPAGE.ajuda = { label: 'Ajuda e sugestões', sub: 'Como se faz, apresentações e pedidos' };
SUBPAGE.termos = { label: 'Termos e Condições', sub: 'O acordo entre ti e quem opera o serviço' };
SUBPAGE.privacidade = { label: 'Política de Privacidade', sub: 'Que dados tratamos, porquê e por quanto tempo' };

var L = window.LEGAL || { version: '', termos: '', privacidade: '' };

/* A folha dos documentos legais (texto corrido, legível, sem cartões) era
   criada aqui por JavaScript e pendurada na cabeça do documento. Isso é CSS
   em linha, que a CSP sem 'unsafe-inline' em style-src recusa: as regras .lg
   passaram tal e qual para a secção «g01-partilha» do web/estilos.css, no
   mesmo lugar da cascata e com a mesma especificidade. */


SUBPAGE.faq = { label: 'Perguntas frequentes', sub: 'As dúvidas mais comuns' };

/* As perguntas que vão chegar de certeza — respondidas antes de chegarem.
   Cada resposta aponta o caminho concreto na app, não teoria. Ficam numa
   lista só, e não escritas na página: a Ajuda mostra as que estão em
   destaque (cloud/ajuda.js:vAjuda) e a página das perguntas mostra-as
   todas (vFaq). A resposta é HTML de confiança, escrito aqui. */
var PERGUNTAS_FREQUENTES = [
  { id: 'apagar', destaque: true, pergunta: 'Apaguei uma coisa por engano. Consigo recuperar?', resposta: 'Logo a seguir a apagar aparece um <b>«Anular»</b> no fundo do ecrã, durante seis segundos — repõe tudo, também os contratos e os movimentos que iam com um imóvel. Passado esse tempo, só repondo uma cópia de segurança que tenhas guardado em <b>Definições → Importar e cópias</b>. Se a cópia levou as fotografias e os documentos, voltam com o imóvel, o contrato ou o movimento que apagaste. Uma fotografia que apagaste de um imóvel que ainda tens não volta sozinha: está dentro do .zip, e podes adicioná-la de novo.' },
  { id: 'renda', destaque: true, pergunta: 'Como faço para a renda aparecer sozinha todos os meses?', resposta: 'Adiciona o contrato com a renda mensal: a app gera um <b>movimento planeado</b> que aparece todos os meses na Visão geral, no cartão «Por confirmar». Um toque em <b>Confirmar</b> regista a renda — não escreves nada.' },
  { id: 'partilha', destaque: true, pergunta: 'Como partilho as casas com o comproprietário?', resposta: 'A outra pessoa cria conta. Em <b>Casas → Pessoas → Proprietários</b>, por baixo da lista, cada um tem o seu código de partilha, com «Copiar», e logo por baixo o campo para o código do outro: um de vocês escreve lá o código do outro, e o outro aceita. Depois, em «Casas partilhadas», cada um adiciona e remove as casas que partilha e propõe as quotas — a divisão só muda quando todos confirmarem. Há também a <b>ligação de partilha</b>: quem a abrir escolhe que imóveis partilha contigo, e tu aceitas ou recusas cada pedido.' },
  { id: 'colaborador', destaque: true, pergunta: 'Como dou acesso a quem me ajuda a gerir, sem entrar nas quotas?', resposta: 'Convida-o como <b>colaborador</b>: em <b>Casas → Pessoas → Colaboradores</b>, adicionas um cargo (o que pode ver e adicionar — movimentos, visitas, contratos, documentos…) e crias uma ligação de convite com esse cargo e os imóveis. Quem a abrir entra (ou cria conta) e fica logo com o acesso. Não tem quota-parte, não entra nas contas entre proprietários, e só edita o que ele próprio adicionar. Podes mudar-lhe o cargo ou removê-lo quando quiseres.' },
  { id: 'dados', pergunta: 'Os meus dados estão seguros?', resposta: 'Ficam numa base de dados na nuvem com cópias de segurança diárias, e também no teu aparelho. Mesmo assim, mantém as tuas próprias cópias: <b>Definições → Importar e cópias → Guardar cópia</b>. Podes levar só os dados, ou também as fotografias e os documentos. Nenhuma nuvem substitui uma cópia tua.' },
  { id: 'fotos', pergunta: 'As fotografias e documentos sincronizam entre aparelhos?', resposta: 'Sim. Com sessão iniciada, os anexos ficam na tua conta e aparecem nos teus outros aparelhos. Cada ficheiro pode ter até 25 MB, e cada conta 500 MB no total. Sem rede, o anexo fica guardado no aparelho e segue sozinho quando ela voltar. Se a conta não tiver espaço, ou se não tiveres permissão para adicionar documentos nesse imóvel, a app diz-te porquê, e o anexo fica só nesse aparelho. Para os teres contigo, leva-os na cópia: <b>Definições → Importar e cópias → Guardar cópia</b>.' },
  { id: 'password', pergunta: 'Esqueci-me da palavra-passe. E agora?', resposta: 'No ecrã de entrada, toca em <b>«Esqueci-me da palavra-passe»</b>: recebes por email uma ligação (vale 1 hora, uma só vez) para definires uma nova. Serve também a quem sempre entrou com o Google e quer passar a ter palavra-passe.' },
  { id: 'varios', pergunta: 'Como apago ou edito vários movimentos de uma vez?', resposta: 'Nos Movimentos, faz um <b>toque longo</b> num deles ou toca em <b>«Selecionar vários»</b>, no cabeçalho. Marca um a um, ou todos com a caixa do cabeçalho, e escolhe <b>Editar</b> ou <b>Apagar</b> na barra do fundo. Num ecrã largo, as caixas já estão à vista, à esquerda de cada linha. Nos imóveis e nos contratos também há «Selecionar vários».' },
  { id: 'pdf', pergunta: 'O contrato em PDF serve para assinar?', resposta: 'É uma <b>minuta genérica</b>, não validada por advogado. Usa-a como ponto de partida e pede revisão profissional antes de assinar — a lei do arrendamento muda e cada caso é um caso.' },
  { id: 'tema', pergunta: 'A app não muda para o modo escuro do telemóvel', resposta: 'Em <b>Definições → Tema</b>, escolhe «Automático». No Samsung Internet, o browser escurece as páginas à força e a app pode aparecer clara: em <b>Samsung Internet → Definições → Labs → Usar o tema escuro do site</b>, o Automático passa a seguir o telemóvel; ou escolhe «Escuro» aqui. A escolha é por aparelho.' },
  { id: 'instalar', pergunta: 'Como instalo a app no telemóvel?', resposta: 'Android: no fim das <b>Definições</b>, toca em <b>«Descarregar a app para Android»</b>, ou usa «Adicionar ao ecrã principal» no browser. iPhone: Safari → Partilhar → <b>Adicionar ao ecrã principal</b>.' },
  { id: 'conta', pergunta: 'Como apago a minha conta?', resposta: 'Em <b>Definições → Segurança → Apagar a conta</b>. É definitivo: apaga os teus imóveis, contratos e movimentos e os pedidos de ajuda que escreveste, e a tua conta deixa de estar ligada às outras. Nas casas partilhadas, quem as partilhava contigo passa a ler «Conta apagada» no lugar do teu nome. Nas cópias de segurança da base, os dados ficam até 12 meses, e saem com a última cópia que os tem.' },
];

var perguntasAbertas = {};   // que perguntas estão abertas (vale enquanto a app está aberta)

/* Uma pergunta que abre e fecha (o .fq do canvas M-Ajuda): a pergunta num
   botão da largura toda, com a seta, e a resposta por baixo, escondida
   enquanto está fechada. O botão diz se está aberto (aria-expanded) e qual
   é a resposta (aria-controls).
   Recebe: q — a pergunta ({id, pergunta, resposta}).
   Devolve: o HTML da pergunta (texto). */
function perguntaHtml(q) {
  var aberta = !!perguntasAbertas[q.id];
  return '<button type="button" class="aj-fq" id="aj_fq_' + q.id + '" aria-expanded="' + aberta + '" aria-controls="aj_fr_' + q.id + '" ' +
    'data-toca="nada" data-click="CW.perguntaAbrir(\'' + q.id + '\')"><span>' + esc(q.pergunta) + '</span>' + ic('chevD', 18) + '</button>' +
    '<div class="aj-fr" id="aj_fr_' + q.id + '"' + (aberta ? '' : ' hidden') + '>' + q.resposta + '</div>';
}

/* Abre ou fecha uma pergunta, onde quer que ela esteja à vista (a Ajuda ou
   a página das perguntas), sem repintar a página — o scroll fica onde está.
   Recebe: id — o id da pergunta em PERGUNTAS_FREQUENTES.
   Devolve: nada — muda o aria-expanded do botão e o hidden da resposta. */
CW.perguntaAbrir = function (id) {
  perguntasAbertas[id] = !perguntasAbertas[id];
  var b = document.getElementById('aj_fq_' + id), r = document.getElementById('aj_fr_' + id);
  if (b) b.setAttribute('aria-expanded', perguntasAbertas[id] ? 'true' : 'false');
  if (r) r.hidden = !perguntasAbertas[id];
};

/* A página das perguntas frequentes: todas, num cartão, cada uma a abrir e
   fechar; por baixo, a porta para a Ajuda, para quem não encontrar a sua.
   Recebe: nada.
   Devolve: string de HTML da página, pronta a inserir com innerHTML. */
function vFaq() {
  return '<div class="card aj-perguntas">' + PERGUNTAS_FREQUENTES.map(perguntaHtml).join('') + '</div>' +
    '<p class="small aj-rodape">Se a tua não estiver aqui, conta-nos em <a href="#" data-toca="ecra" data-click="event.preventDefault();goSet(\'ajuda\')">Ajuda e sugestões</a>.</p>';
}
