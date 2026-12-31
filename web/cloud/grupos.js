/* Grupos partilhados de imóveis, na camada da nuvem.
   ---------------------------------------------------
   Os cartões e as ações dos grupos partilhados: criar ou partilhar um grupo,
   a ligação de convite por onde os outros pedem para entrar, os pedidos
   (aceitar, recusar, cancelar), adicionar e remover imóveis, sair, apagar,
   tornar privado, e a aterragem de ?grupo=<token>. O servidor decide, o
   cliente esconde
   (worker/src/rotas/grupos.js).

   Um grupo partilhado chega no estado (st.sharedGroups) e o rebuildDb
   (nucleo.js:gruposPartilhadosEm) põe-no em db.groups como um grupo de
   imóveis marcado _partilhado, com _dono, _donoNome, _meu, _membros e
   _ligacao. Quem está no grupo é comproprietário de todos os imóveis dele;
   cada membro põe no grupo imóveis seus; o dono cria a ligação multi-uso
   (7 dias) por onde os outros PEDEM para entrar — só entram quando o dono
   aceita (st.sharedGroupRequests: incoming, os que me chegam como dono;
   outgoing, os que fiz) — e pode remover, alterar ou desativar. Quando
   o servidor confirma uma ação, a base muda aqui e o ecrã repinta-se logo —
   e a janela do grupo, se está aberta (repintarGrupo) —; o estado lê-se a
   seguir, por trás (aposAcaoNoGrupo): ler tudo demora segundos numa conta
   cheia, e o aviso dizia «feito» com o ecrã ainda por mudar (KAN-574).
   Os cartões e as janelas escondem o que o servidor recusaria: «Apagar
   grupo», «Tornar privado…», «Remover», a ligação, «Aceitar» e «Recusar» só
   ao dono; «Sair do grupo» só a quem não é; «Tirar» ao dono do
   grupo e ao dono do imóvel.

   Os movimentos não vivem no grupo: um movimento de grupo parte-se por
   imóvel ao guardar (app/movimento.js), e cada parte fica no seu imóvel.
   Apagar o grupo ou sair dele não mexe nos movimentos já registados. */
'use strict';

/* ---------------- o que é um grupo partilhado, para este ficheiro ---------------- */

// Um grupo partilhado da base, pelo id (os _partilhado que o rebuildDb pôs em db.groups).
// Recebe: id — o id do grupo.
// Devolve: o grupo (objeto de db.groups), ou null quando não existe ou é privado.
function grupoPartilhado(id) {
  var g = (db.groups || []).find(function (x) { return x.id === id; });
  return g && g._partilhado ? g : null;
}

// Os grupos partilhados em que estou, pela ordem da base.
// Devolve: array de grupos de db.groups (os _partilhado).
function gruposPartilhados() {
  return (db.groups || []).filter(function (g) { return g._partilhado; });
}

// Os grupos partilhados em que estou com outra conta (membro ou dono).
// Recebe: uid — o id da conta do outro.
// Devolve: array de grupos de db.groups (os _partilhado).
function gruposComDono(uid) {
  return gruposPartilhados().filter(function (g) {
    return g._dono === uid || (g._membros || []).some(function (m) { return m.id === uid; });
  });
}

/* «Editar casas partilhadas» na ficha de um proprietário com quem só partilho
   por grupo: abre os meus imóveis do grupo (CW.grupoImoveis); com mais de um
   grupo em comum, escolhe-se primeiro qual.
   Recebe: uid — o id da conta do outro.
   Devolve: nada — abre a janela (ou a escolha do grupo). */
CW.casasDoGrupoCom = function (uid) {
  var gs = gruposComDono(uid);
  if (!gs.length) return;
  if (gs.length === 1) return CW.grupoImoveis(gs[0].id);
  pickModal('Que grupo?', gs.map(function (g) { return { v: g.id, label: g.name || 'Grupo partilhado' }; }),
    function (o) { closeModal(); CW.grupoImoveis(o.v); });
};

/* A chave, no aparelho, do URL da ligação de um grupo — por grupo e por
   conta, como a da ligação de partilha (colaboradores.js:guardarLigacao):
   num aparelho partilhado, a ligação de uma conta não pode ser a que a
   conta seguinte copia.
   Recebe: gid — o id do grupo.
   Devolve: a chave (texto). */
function chaveDaLigacaoDoGrupo(gid) {
  return LS_LIGACAO + '_grupo_' + gid + '_' + (CW.user ? CW.user.id : '');
}

// Guarda no aparelho o URL da ligação de um grupo (o servidor só o devolve
// na criação e na rotação); com url vazio, esquece-o.
// Recebe: gid — o id do grupo; url — a ligação (vazio apaga a guardada).
// Devolve: nada — escreve no localStorage.
function guardarLigacaoDoGrupo(gid, url) {
  try {
    if (url) localStorage.setItem(chaveDaLigacaoDoGrupo(gid), url);
    else localStorage.removeItem(chaveDaLigacaoDoGrupo(gid));
  } catch (e) {}
}

// O URL da ligação de um grupo guardado neste aparelho.
// Recebe: gid — o id do grupo.
// Devolve: o URL (texto), ou '' quando não há.
function ligacaoDoGrupoGuardada(gid) {
  try { return localStorage.getItem(chaveDaLigacaoDoGrupo(gid)) || ''; } catch (e) { return ''; }
}

/* Quem é o dono de um imóvel do grupo, para a linha dele: eu («teu») quando
   o criei, senão quem o partilhou (a marca _sharedFrom do rebuildDb, ou o
   nome pelo id). Um imóvel que já não está na base fica sem dono à vista.
   Recebe: pid — o id do imóvel.
   Devolve: {meu, nome} — nome vazio quando não se sabe. */
function donoDoImovelDoGrupo(pid) {
  var p = prop(pid);
  if (!p) return { meu: false, nome: '' };
  if (cwMinha(p)) return { meu: true, nome: 'teu' };
  return { meu: false, nome: p._sharedFrom || (p._ownerUserId ? nomeUtilizador(p._ownerUserId) : '') };
}

/* Um grupo partilhado meu, acabado de criar ou de partilhar, posto já na base
   com as marcas do rebuildDb, sem esperar pelo estado: a janela abre logo e o
   cartão diz «teu» mesmo que a leitura falhe a seguir. Num grupo privado com
   o mesmo id marca-o em vez de o substituir — o id fica, e os movimentos com
   groupId continuam a apontar para ele; o u:group antigo sai por diferença
   no envio seguinte (nucleo.js:exportEntities). O estado seguinte traz a
   versão do servidor por cima.
   Recebe: id — o id do grupo; nome — o nome; ids — os ids dos imóveis (só
   meus); expiresAt (opcional) — o fim da ligação, quando se criou uma.
   Devolve: o grupo (objeto de db.groups), já gravado. */
function grupoLocalPartilhado(id, nome, ids, expiresAt) {
  db.groups = db.groups || [];
  var g = db.groups.find(function (x) { return x.id === id; });
  if (!g) { g = normGroup({ id: id, kind: 'prop', name: nome, ids: ids }); db.groups.push(g); }
  g.name = nome; g.kind = 'prop'; g.ids = (ids || []).slice();
  g._partilhado = true; g._meu = true;
  g._dono = CW.user ? CW.user.id : ''; g._donoNome = (CW.user && (CW.user.name || CW.user.email)) || '';
  g._membros = [{ id: g._dono, name: g._donoNome }];
  g._ligacao = expiresAt ? { ativo: true, expiresAt: expiresAt, uses: 0 } : null;
  save();
  return g;
}

/* Um grupo partilhado que deixou de ser meu de ver (saí, ou apaguei-o) sai
   da base já, sem esperar pelo estado, como o delGroup das Definições faz a
   um grupo privado, e os filtros que apontavam para ele limpam-se. Os
   movimentos já partidos por imóvel não apontam para o grupo e ficam como
   estão; só um movimento antigo de grupo, ainda por partir, perde o grupo —
   fica «Sem imóvel», a contar só nos totais.
   Recebe: id — o id do grupo.
   Devolve: nada — mexe em db e grava. */
function desligarGrupoLocal(id) {
  (db.transactions || []).forEach(function (t) { if (t.groupId === id) { t.groupId = null; t.psplit = null; } });
  if (String(txProp).slice(2) === id) txProp = '';
  if (String(ownerFilter).slice(2) === id) ownerFilter = '';
  db.groups = (db.groups || []).filter(function (x) { return x.id !== id; });
  // os pedidos do grupo também (o servidor apaga-os com ele): sem isto, o cartão
  // «Pedidos por responder» oferecia os botões até à leitura seguinte
  var sr = CW.state && CW.state.sharedGroupRequests;
  if (sr) ['incoming', 'outgoing'].forEach(function (k) {
    if (Array.isArray(sr[k])) sr[k] = sr[k].filter(function (p) { return !(p && p.groupId === id); });
  });
  save();
}

/* Um grupo partilhado meu que passou a privado, posto já na base sem esperar
   pelo estado: o contrário do grupoLocalPartilhado. Fica o id (os movimentos,
   os planeados e os modelos do grupo continuam a apontar para ele), o nome e
   os imóveis; saem as marcas da partilha, e do estado em memória o grupo
   partilhado e os pedidos dele, que o servidor apagou.
   Recebe: id — o id do grupo.
   Devolve: nada — mexe em db e em CW.state; quem chama grava (aposAcaoNoGrupo). */
function grupoLocalPrivado(id) {
  var g = grupoPartilhado(id);
  if (!g) return;
  Object.keys(g).forEach(function (k) { if (k.charAt(0) === '_') delete g[k]; });
  var st = CW.state || {}, sr = st.sharedGroupRequests;
  if (Array.isArray(st.sharedGroups)) st.sharedGroups = st.sharedGroups.filter(function (x) { return !(x && x.id === id); });
  if (sr && Array.isArray(sr.incoming)) sr.incoming = sr.incoming.filter(function (p) { return !(p && p.groupId === id); });
}

/* ---------------- os pedidos para entrar ---------------- */

/* Os pedidos por responder para entrar num grupo meu. O estado trá-los em
   dois sítios, do mesmo servidor: sharedGroupRequests.incoming (os que me
   chegam como dono, de todos os meus grupos) e sharedGroups[…].pedidos (os
   de cada grupo); juntam-se sem repetir a pessoa. A quem não é dono do
   grupo, nenhum: só o dono aceita ou recusa.
   Recebe: gid — o id do grupo.
   Devolve: array de {userId, name, createdAt}, pela ordem de chegada. */
function pedidosParaEntrar(gid) {
  var g = grupoPartilhado(gid);
  if (!g || !g._meu) return [];
  var st = CW.state || {};
  var sg = (st.sharedGroups || []).find(function (x) { return x && x.id === gid; });
  var vistos = {}, out = [];
  var poe = function (p) {
    if (!p || !p.userId || vistos[p.userId]) return;
    vistos[p.userId] = 1;
    out.push({ userId: p.userId, name: p.name || '', createdAt: Number(p.createdAt) || 0 });
  };
  ((st.sharedGroupRequests || {}).incoming || []).forEach(function (p) { if (p && p.groupId === gid) poe(p); });
  ((sg && sg.pedidos) || []).forEach(poe);
  return out.sort(function (a, b) { return a.createdAt - b.createdAt; });
}

/* Um pedido para entrar que já teve resposta sai já do estado em memória,
   sem esperar pela leitura: o cartão «Pedidos por responder», o sino, a
   janela do grupo e o cartão dele no separador Grupos deixam de oferecer os
   botões mesmo que a leitura a seguir falhe. A leitura seguinte traz a
   verdade do servidor por cima.
   Recebe: gid — o id do grupo; uid — o id de quem pediu (um pedido que me
   chegou, aceite ou recusado), ou null para o pedido que eu fiz (cancelado).
   Devolve: nada — mexe em CW.state. */
function pedidoDeGrupoResolvido(gid, uid) {
  var st = CW.state;
  if (!st) return;
  var sr = st.sharedGroupRequests;
  if (!uid) {
    if (sr && Array.isArray(sr.outgoing)) sr.outgoing = sr.outgoing.filter(function (p) { return !(p && p.groupId === gid); });
    return;
  }
  if (sr && Array.isArray(sr.incoming)) sr.incoming = sr.incoming.filter(function (p) { return !(p && p.groupId === gid && p.userId === uid); });
  var sg = (st.sharedGroups || []).find(function (x) { return x && x.id === gid; });
  if (sg && Array.isArray(sg.pedidos)) sg.pedidos = sg.pedidos.filter(function (p) { return !(p && p.userId === uid); });
}

/* Responder a um pedido para entrar num grupo meu (só o dono; o servidor
   recusa aos outros): POST /api/shared-groups/:id/requests/:uid/accept — a
   pessoa passa a membro, comproprietária dos imóveis do grupo — ou …/reject.
   É o que o «Aceitar» e o «Recusar» da janela do grupo, do cartão «Pedidos
   por responder» e do sino têm em comum. Um pedido que já não existe (404:
   a pessoa cancelou entretanto) diz-se e sai da lista na mesma. Aceite, cada
   imóvel do grupo em que o servidor fechou o período das quotas com a
   entrada dela abre a janela das quotas, uma de cada vez, a perguntar desde
   quando é dona (partilha.js:abrirJanelasDaEntrada, N018).
   Recebe: gid — o id do grupo; uid — o id de quem pediu; aceitar — true
   para aceitar, false para recusar.
   Devolve: nada — chama a API, avisa, tira o pedido e sincroniza (a janela
   do grupo, se está aberta, repinta-se). */
function responderPedidoDeGrupo(gid, uid, aceitar) {
  if (!CW.user) return;
  if (!servicoLigado('colaboradores')) return avisoComAjuda(hintServicoDesligado('colaboradores'), 'servico-desligado', { ms: 6000 });
  var g = grupoPartilhado(gid);
  var sr = (CW.state && CW.state.sharedGroupRequests) || {};
  var p = (sr.incoming || []).find(function (x) { return x && x.groupId === gid && x.userId === uid; }) ||
    pedidosParaEntrar(gid).find(function (x) { return x.userId === uid; }) || {};
  var nome = p.name || nomeUtilizador(uid), grupo = (g && g.name) || p.groupName || '';
  api('POST', '/api/shared-groups/' + encodeURIComponent(gid) + '/requests/' + encodeURIComponent(uid) + (aceitar ? '/accept' : '/reject'))
    .then(function () {
      pedidoDeGrupoResolvido(gid, uid);
      var agora = grupoPartilhado(gid);
      if (aceitar && agora && !(agora._membros || []).some(function (m) { return m.id === uid; })) {
        agora._membros = (agora._membros || []).concat([{ id: uid, name: nome }]);
      }
      if (aceitar) toast(nome + ' entrou no grupo' + (grupo ? ' «' + grupo + '»' : '') + '.', { ms: 5000 });
      else toast('Pedido recusado.');
      return aposAcaoNoGrupo(gid).then(function () {
        if (aceitar) abrirJanelasDaEntrada((grupoPartilhado(gid) || {}).ids || [], [uid]);
      });
    })
    .catch(function (e) {
      avisoComAjuda(e.message, 'grupo-responder', { ms: 6000, erro: e });
      if (e && e.status === 404) { pedidoDeGrupoResolvido(gid, uid); return aposAcaoNoGrupo(gid); }
    });
}

// «Aceitar» um pedido para entrar num grupo meu (só o dono).
// Recebe: gid — o id do grupo; uid — o id de quem pediu.
// Devolve: nada — responderPedidoDeGrupo trata do resto.
CW.grupoAceitarPedido = function (gid, uid) { responderPedidoDeGrupo(gid, uid, true); };

// «Recusar» um pedido para entrar num grupo meu (só o dono). A pessoa pode
// voltar a pedir pela ligação, enquanto ela valer.
// Recebe: gid — o id do grupo; uid — o id de quem pediu.
// Devolve: nada — responderPedidoDeGrupo trata do resto.
CW.grupoRecusarPedido = function (gid, uid) { responderPedidoDeGrupo(gid, uid, false); };

// «Cancelar pedido»: o pedido que fiz para entrar num grupo e ainda espera
// resposta (DELETE /api/shared-groups/:id/requests/<eu>).
// Recebe: gid — o id do grupo.
// Devolve: nada — chama a API, avisa, tira o pedido e sincroniza.
CW.grupoCancelarPedido = function (gid) {
  if (!CW.user) return;
  if (!servicoLigado('colaboradores')) return avisoComAjuda(hintServicoDesligado('colaboradores'), 'servico-desligado', { ms: 6000 });
  api('DELETE', '/api/shared-groups/' + encodeURIComponent(gid) + '/requests/' + encodeURIComponent(meuId()))
    .then(function () { pedidoDeGrupoResolvido(gid, null); toast('Pedido cancelado.'); return aposAcaoNoGrupo(gid); })
    .catch(function (e) { avisoComAjuda(e.message, 'grupo-entrar', { ms: 6000, erro: e }); });
};

/* ---------------- a janela do grupo ---------------- */

/* O corpo da janela de um grupo partilhado: de quem é e o que quer dizer
   estar nele; só para o dono, os pedidos para entrar (quem pediu, quando,
   «Aceitar» e «Recusar»); os membros (o dono marcado, eu com «(eu)»,
   «Remover» nos outros só para o dono, «Sair do grupo» para quem não é
   dono); os imóveis com o dono de cada um e «Tirar» a quem pode (o dono do
   grupo, o dono do imóvel); sozinho no grupo, o dono tem «Tornar privado…»
   debaixo dos membros; «Adicionar os meus imóveis…» (ou a saída para criar o
   primeiro); e, só para o dono, a ligação de convite — criar, ou copiar,
   alterar e desativar, com «expira a <data> · usada N vezes». O que o servidor
   recusaria não se escreve.
   Recebe: g — o grupo (de grupoPartilhado).
   Devolve: o HTML do corpo (texto). */
function corpoDoGrupo(g) {
  var eu = meuId(), dono = !!g._meu, gid = jsq(g.id);
  var intro = '<div class="hint u-fs-14px">' + (dono ? 'Grupo <b>teu</b>' : 'Grupo de <b>' + esc(g._donoNome || '') + '</b>') +
    '. Quem está nele vê e gere todos os imóveis do grupo: contratos, movimentos e pessoas. Cada membro adiciona ao grupo imóveis seus.</div>';
  // pedidosParaEntrar já não devolve nada a quem não é dono; o «dono &&» diz a regra aqui também
  var pedidos = dono ? pedidosParaEntrar(g.id) : [];
  var pedidosHtml = !pedidos.length ? '' :
    '<div><div class="flabel">Pedidos para entrar</div><div class="list u-g-7px">' + pedidos.map(function (p) {
      var nome = p.name || nomeUtilizador(p.userId);
      var quando = p.createdAt ? new Date(p.createdAt).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }) : '';
      return '<div class="card u-p-11px-13px">' +
        '<div class="u-d-flex u-ai-center u-g-10px"><span class="avatar u-w-32px u-h-32px u-fx-0-0-32px u-fs-12px">' + esc(initials(nome)) + '</span>' +
        '<span class="u-fx-1 u-minw-0"><b class="u-d-block">' + esc(nome) + '</b>' +
        '<span class="small">quer entrar' + (quando ? ' · pediu a ' + esc(quando) : '') + '</span></span></div>' +
        '<div class="toolbar u-mt-9px">' +
        '<button class="btn primary sm" data-toca="dados" data-click="CW.grupoAceitarPedido(\'' + gid + '\',\'' + jsq(p.userId) + '\')">Aceitar</button>' +
        '<button class="btn sm" data-toca="dados" data-click="CW.grupoRecusarPedido(\'' + gid + '\',\'' + jsq(p.userId) + '\')">Recusar</button></div></div>';
    }).join('') + '</div>' +
    '<div class="hint u-mt-6px">Se aceitares, essa pessoa passa a ver e a gerir os imóveis do grupo: contratos, movimentos e pessoas.</div></div>';
  var membros = (g._membros || []).map(function (m) {
    var nome = m.name || nomeUtilizador(m.id);
    return '<div class="card u-p-11px-13px u-d-flex u-ai-center u-g-10px">' +
      '<span class="avatar u-w-32px u-h-32px u-fx-0-0-32px u-fs-12px">' + avatarDentro(nome, m.id) + '</span>' +
      '<span class="u-fx-1 u-minw-0"><b class="u-d-block">' + esc(nome) + (m.id === eu ? ' (eu)' : '') + '</b>' +
      (m.id === g._dono ? '<span class="badge grey">dono</span>' : '<span class="small">membro</span>') + '</span>' +
      (dono && m.id !== eu
        ? '<button class="btn sm danger u-fx-0-0-auto" data-toca="dados" data-risco="destroi" data-click="CW.grupoRemoverMembro(\'' + gid + '\',\'' + jsq(m.id) + '\')">Remover</button>'
        : '') + '</div>';
  }).join('');
  var sair = dono
    ? (outrosNoGrupo(g).length ? '' :
      '<div class="toolbar u-mt-9px"><button class="btn sm" data-toca="camada" data-click="CW.grupoTornarPrivado(\'' + gid + '\')">' + ic('lock', 14) + ' Tornar privado…</button></div>' +
      '<div class="hint u-mt-6px">Só tu estás no grupo. Privado, fica só na tua conta, com os mesmos imóveis e movimentos.</div>')
    :
    '<div class="toolbar u-mt-9px"><button class="btn sm danger" data-toca="dados" data-risco="destroi" data-click="CW.grupoSair(\'' + gid + '\')">Sair do grupo</button></div>' +
    '<div class="hint u-mt-6px">Ao saíres, os imóveis que adicionaste são removidos do grupo. Os movimentos já registados ficam em cada imóvel.</div>';
  var casas = (g.ids || []).map(function (pid) {
    var p = prop(pid), d = donoDoImovelDoGrupo(pid);
    return '<div class="card u-p-11px-13px u-d-flex u-ai-center u-g-10px">' +
      '<span class="u-fx-1 u-minw-0"><b class="u-d-block">' + esc(p ? (p.name || 'Sem nome') : 'Imóvel') + '</b>' +
      '<span class="small">' + (d.meu ? 'teu' : d.nome ? 'de ' + esc(d.nome) : '') + '</span></span>' +
      (dono || d.meu
        ? '<button class="btn sm danger u-fx-0-0-auto" data-toca="dados" data-risco="destroi" data-click="CW.grupoRemoverImovel(\'' + gid + '\',\'' + jsq(pid) + '\')">Remover</button>'
        : '') + '</div>';
  }).join('');
  var meus = imoveisMeus().length;
  var por = meus
    ? '<div class="toolbar u-mt-9px"><button class="btn sm" data-toca="camada" data-click="CW.grupoImoveis(\'' + gid + '\')">' + ic('building', 14) + ' Adicionar os meus imóveis…</button></div>'
    : '<div class="hint u-mt-9px">Ainda não tens imóveis teus para adicionar ao grupo.</div>' +
      (servicoLigado('properties') ? saida('Adicionar imóvel', 'propModal()', 'camada') : vazioServicoDesligado('properties'));
  var ligacao = '';
  if (dono) {
    var l = g._ligacao, ativa = !!(l && l.ativo);
    var expira = ativa && l.expiresAt ? new Date(Number(l.expiresAt)).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }) : '';
    // cada pedido feito pela ligação conta um uso (rotas/grupos.js); quem já estava não conta
    var usos = Number(l && l.uses) || 0;
    ligacao = '<div><div class="flabel">Ligação de convite</div>' +
      (ativa
        ? '<div class="small">Ativa' + (expira ? ' · expira a ' + esc(expira) : '') + ' · ' + (usos ? 'usada ' + usos + (usos === 1 ? ' vez' : ' vezes') : 'ainda por usar') + '</div>' +
          '<div class="toolbar u-mt-9px">' +
          '<button class="btn primary sm" data-toca="nada" data-click="CW.grupoLigacaoCopiar(\'' + gid + '\')">Copiar ligação</button>' +
          '<button class="btn sm" data-toca="dados" data-click="CW.grupoLigacaoRodar(\'' + gid + '\')">Alterar</button>' +
          '<button class="btn sm danger" data-toca="dados" data-click="CW.grupoLigacaoDesativar(\'' + gid + '\')">Desativar</button></div>'
        : '<div class="toolbar"><button class="btn primary sm" data-toca="dados" data-click="CW.grupoLigacaoCriar(\'' + gid + '\')">' + ic('plus', 14) + ' Criar ligação</button></div>') +
      '<div class="hint u-mt-8px">Quem a abrir pede para entrar, e só entra quando aceitares — os pedidos aparecem em cima. Vale 7 dias e serve para várias pessoas; podes alterá-la ou desativá-la quando quiseres.</div>' +
      '<div class="hint u-mt-6px">' + FRASE_QUEM_CONVIDAR + '</div></div>';
  }
  return '<div class="form">' + intro + pedidosHtml +
    '<div><div class="flabel">Membros</div><div class="list u-g-7px">' + membros + '</div>' + sair + '</div>' +
    '<div><div class="flabel">Imóveis</div>' +
    (casas ? '<div class="list u-g-7px">' + casas + '</div>' : '<div class="hint">Ainda não há imóveis no grupo. Os que os membros adicionarem ficam partilhados com todos.</div>') +
    por + '</div>' + ligacao + '</div>';
}

/* Abre a janela de um grupo partilhado (corpoDoGrupo), com «Fechar» no
   rodapé — cada ação lá dentro grava na hora, não há Guardar — e, só para o
   dono, o menu com «Mudar o nome…», «Tornar privado…» (com outras pessoas no
   grupo também: diz quem é preciso remover primeiro) e «Apagar grupo».
   Guarda a camada em
   CW._grupoJanela para a repintar depois de cada ação.
   Recebe: id — o id do grupo.
   Devolve: nada — abre a janela (ou avisa, se o grupo já não está na base). */
CW.grupoModal = function (id) {
  var g = grupoPartilhado(id);
  if (!g) return toast('Esse grupo já não está na lista.');
  var m = g._meu ? menu('grupo_' + g.id, [
    { label: 'Mudar o nome…', icon: 'pen', toca: 'camada', act: "CW.grupoRenomear('" + jsq(id) + "')" },
    { label: 'Tornar privado…', icon: 'lock', toca: 'camada', act: "CW.grupoTornarPrivado('" + jsq(id) + "')" },
    { label: 'Apagar grupo', icon: 'trash', danger: true, toca: 'dados', risco: 'destroi', act: "CW.grupoApagar('" + jsq(id) + "')" },
  ]) : '';
  openModal(g.name || 'Grupo partilhado', corpoDoGrupo(g),
    '<button class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>', m);
  CW._grupoJanela = { id: id, camada: modalTop() };
};

/* Repinta a janela do grupo, se está aberta, com o que a base tem agora —
   depois de uma ação e do estado que ela trouxe. Uma janela por baixo de
   outra (a da ligação acabada de criar) repinta-se na mesma; um grupo que
   deixou de existir fecha tudo.
   Recebe: id — o id do grupo.
   Devolve: nada — mexe no DOM da janela. */
function repintarGrupo(id) {
  var j = CW._grupoJanela;
  if (!j || j.id !== id || modalStack.indexOf(j.camada) < 0) return;
  var g = grupoPartilhado(id);
  if (!g) { closeAllModals(); return; }
  var b = j.camada.el.querySelector('.body');
  if (b) b.innerHTML = corpoDoGrupo(g);
  var t = j.camada.el.querySelector('.head h2');
  if (t) t.textContent = g.name || 'Grupo partilhado';
}

/* O que se faz depois de cada ação que o servidor confirmou, com a base já
   mudada por quem chama: grava-a e repinta logo a navegação (os crachás dos
   pedidos), o ecrã de baixo e a janela do grupo, e só depois lê o estado,
   por trás (nucleo.js:aposAcao), que traz o resto e repinta outra vez.
   Se essa leitura falhar, o ecrã já está certo e o ciclo seguinte lê.
   Recebe: id — o id do grupo.
   Devolve: Promise que resolve quando a leitura acabar e a janela estiver
   repintada com ela (nunca rejeita). */
function aposAcaoNoGrupo(id) {
  var lido = aposAcao();
  repintarGrupo(id);
  return lido.then(function () { repintarGrupo(id); });
}

// Os outros membros de um grupo partilhado: quem lá está sem ser eu.
// Recebe: g — o grupo (de grupoPartilhado).
// Devolve: array de {id, name}.
function outrosNoGrupo(g) {
  var eu = meuId();
  return ((g && g._membros) || []).filter(function (m) { return m && m.id !== eu; });
}

/* ---------------- as ações do grupo ---------------- */

// «Mudar o nome…» (só o dono): pede o nome novo (obrigatório, com um exemplo) e envia PUT /api/shared-groups/:id {name}.
// Recebe: id — o id do grupo.
// Devolve: nada — abre o prompt; só ao guardar chama a API.
CW.grupoRenomear = function (id) {
  var g = grupoPartilhado(id);
  if (!g || !g._meu) return;
  promptModal('Mudar o nome', 'Nome do grupo', g.name, function (nome) {
    nome = nome.slice(0, 60);
    if (nome === g.name) return;
    api('PUT', '/api/shared-groups/' + encodeURIComponent(id), { name: nome })
      .then(function () { (grupoPartilhado(id) || g).name = nome; toast('Grupo guardado.'); return aposAcaoNoGrupo(id); })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-mudar', { ms: 6000, erro: e }); });
  }, 'Casas de Lisboa');
};

/* «Adicionar os meus imóveis…»: a janela com as minhas casas (cwMinha) em caixas,
   as que já estão no grupo marcadas; guardar envia o conjunto inteiro
   (PUT …/houses {houseIds} substitui o que EU pus — os imóveis dos outros
   não se tocam por aqui). Cada imóvel que entra e em que o servidor fechou
   o período das quotas com a entrada de outros membros abre a janela das
   quotas, uma de cada vez, a perguntar desde quando são donos
   (partilha.js:abrirJanelasDaEntrada, N018).
   Recebe: id — o id do grupo.
   Devolve: nada — abre a janela e deixa a gravação em onSave. */
CW.grupoImoveis = function (id) {
  var g = grupoPartilhado(id);
  if (!g) return;
  var meus = imoveisMeus();
  if (!meus.length) return toast('Ainda não tens imóveis teus para adicionar ao grupo.');
  var body = '<div class="form">' +
    '<div class="hint">Os imóveis marcados ficam partilhados com todos os membros de <b>«' + esc(g.name) + '»</b>: todos passam a ver e a gerir os contratos, os movimentos e as pessoas deles. Desmarcar remove-os do grupo.</div>' +
    '<div class="list u-g-7px">' + meus.map(function (p) {
      return '<label class="check"><input type="checkbox" id="cwg_h_' + p.id + '"' + ((g.ids || []).indexOf(p.id) > -1 ? ' checked' : '') + '>' +
        '<span class="u-minw-0"><b>' + esc(p.name || 'Sem nome') + '</b>' + (p.address ? ' <span class="small">' + esc(p.address) + '</span>' : '') + '</span></label>';
    }).join('') + '</div></div>';
  openModal('Adicionar os meus imóveis', body);
  onSave = function () {
    var ids = casasMarcadas('cwg_h_');
    var antes = (g.ids || []).slice(), eu = meuId();
    var entram = ids.filter(function (h) { return antes.indexOf(h) < 0; });
    api('PUT', '/api/shared-groups/' + encodeURIComponent(id) + '/houses', { houseIds: ids })
      .then(function () {
        closeModal();
        // os meus que desmarquei saem, os que marquei entram no fim; os dos outros ficam
        var agora = grupoPartilhado(id), minhas = meus.map(function (p) { return p.id; });
        if (agora) {
          agora.ids = (agora.ids || []).filter(function (h) { return minhas.indexOf(h) < 0 || ids.indexOf(h) > -1; });
          agora.ids = agora.ids.concat(ids.filter(function (h) { return agora.ids.indexOf(h) < 0; }));
        }
        toast(ids.length ? 'Imóveis no grupo atualizados.' : 'Os teus imóveis saíram do grupo.');
        return aposAcaoNoGrupo(id);
      })
      .then(function () {
        var agora = grupoPartilhado(id) || g;
        var outros = (agora._membros || []).map(function (m) { return m.id; }).filter(function (u) { return u && u !== eu; });
        abrirJanelasDaEntrada(entram, outros);
      })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-mudar', { ms: 6000, erro: e }); });
  };
};

// «Tirar» um imóvel do grupo (o dono do grupo ou o dono do imóvel):
// DELETE …/houses/:hid depois de confirmar.
// Recebe: id — o id do grupo; pid — o id do imóvel.
// Devolve: nada — pede confirmação, chama a API e repinta.
CW.grupoRemoverImovel = function (id, pid) {
  var p = prop(pid), nome = (p && p.name) || 'Este imóvel';
  confirmModal('Remover imóvel do grupo', '<b>' + esc(nome) + '</b> deixa de estar partilhado pelo grupo: os outros membros deixam de o ver por ele. Os registos ficam.', function () {
    api('DELETE', '/api/shared-groups/' + encodeURIComponent(id) + '/houses/' + encodeURIComponent(pid))
      .then(function () {
        var g = grupoPartilhado(id);
        if (g) g.ids = (g.ids || []).filter(function (h) { return h !== pid; });
        toast('Imóvel removido do grupo.');
        return aposAcaoNoGrupo(id);
      })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-mudar', { ms: 6000, erro: e }); });
  });
};

// «Remover» um membro (só o dono): DELETE …/members/:uid depois de confirmar.
// Os imóveis que essa pessoa pôs saem com ela.
// Recebe: id — o id do grupo; uid — o id do utilizador.
// Devolve: nada — pede confirmação, chama a API e repinta.
CW.grupoRemoverMembro = function (id, uid) {
  var g = grupoPartilhado(id);
  var m = g && (g._membros || []).find(function (x) { return x.id === uid; });
  var nome = (m && m.name) || nomeUtilizador(uid);
  confirmModal('Remover do grupo', '<b>' + esc(nome) + '</b> deixa de ver os imóveis do grupo, e os imóveis que adicionou são removidos dele. O que registou fica.', function () {
    api('DELETE', '/api/shared-groups/' + encodeURIComponent(id) + '/members/' + encodeURIComponent(uid))
      .then(function () {
        var agora = grupoPartilhado(id);
        if (agora) {
          agora._membros = (agora._membros || []).filter(function (x) { return x.id !== uid; });
          agora.ids = (agora.ids || []).filter(function (h) { return (prop(h) || {})._ownerUserId !== uid; });
        }
        toast('Membro removido.');
        return aposAcaoNoGrupo(id);
      })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-mudar', { ms: 6000, erro: e }); });
  });
};

// «Sair do grupo» (quem não é dono): DELETE …/members/<eu> depois de confirmar.
// Os imóveis que pus saem comigo; o grupo sai já da base (desligarGrupoLocal);
// os movimentos já registados vivem em cada imóvel e não mexem.
// Recebe: id — o id do grupo.
// Devolve: nada — pede confirmação, chama a API, fecha as janelas e sincroniza.
CW.grupoSair = function (id) {
  var g = grupoPartilhado(id), nome = (g && g.name) || 'o grupo';
  confirmModal('Sair do grupo', 'Deixas de ver os imóveis de <b>«' + esc(nome) + '»</b>, e os imóveis que adicionaste são removidos do grupo. Os movimentos já registados ficam em cada imóvel.', function () {
    grupoSairNoServidor(id)
      .then(function () {
        closeAllModals();
        toast('Saíste do grupo «' + nome + '».');
        return aposAcaoNoGrupo(id);
      })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-sair', { ms: 6000, erro: e }); });
  });
};

/* «Apagar grupo» (só o dono): DELETE /api/shared-groups/:id depois de
   confirmar com o impacto. Os imóveis e os registos ficam com quem os criou,
   e os movimentos já registados ficam em cada imóvel (partiram-se ao
   guardar). Só um movimento antigo de grupo, que ainda não se partiu
   (app/movimento.js:migrarMovimentosDeGrupo não o pôde partir), aponta para
   o grupo — esse fica sem imóvel, e diz-se quantos.
   Recebe: id — o id do grupo.
   Devolve: nada — pede confirmação, chama a API, fecha as janelas e sincroniza. */
CW.grupoApagar = function (id) {
  var g = grupoPartilhado(id), nome = (g && g.name) || '';
  var antigos = (db.transactions || []).filter(function (t) { return t.groupId === id; }).length;
  confirmModal('Apagar grupo', 'O grupo <b>«' + esc(nome) + '»</b> desaparece para todos os membros: deixam de ver os imóveis uns dos outros por ele. Os imóveis e os registos ficam com quem os criou. Os movimentos já registados ficam em cada imóvel.' +
    (antigos ? ' ' + (antigos === 1 ? 'Um movimento antigo, ainda por dividir, fica' : antigos + ' movimentos antigos, ainda por dividir, ficam') + ' sem imóvel.' : ''), function () {
    grupoApagarNoServidor(id)
      .then(function () {
        closeAllModals();
        toast('Grupo apagado.');
        return aposAcaoNoGrupo(id);
      })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-apagar', { ms: 6000, erro: e }); });
  });
};

/* «Tornar privado…» (só o dono): o contrário de partilhar. Só se pode com o
   dono sozinho no grupo — com outras pessoas, a janela diz quem é preciso
   remover primeiro, porque é aí que elas deixam de ver os imóveis, e isso
   pergunta-se pessoa a pessoa. Confirmado, POST …/privado: o servidor apaga o
   grupo partilhado, a ligação e os pedidos por responder, e deixa o grupo na
   conta com o mesmo id; a base muda já (grupoLocalPrivado). Se entretanto
   alguém entrou por outro aparelho, o servidor recusa e lê-se o estado, para
   se ver quem.
   Recebe: id — o id do grupo.
   Devolve: nada — abre a confirmação, ou a janela que explica. */
CW.grupoTornarPrivado = function (id) {
  var g = grupoPartilhado(id);
  if (!g || !g._meu) return;
  if (!servicoLigado('colaboradores')) return avisoComAjuda(hintServicoDesligado('colaboradores'), 'servico-desligado', { ms: 6000 });
  var nome = g.name || 'Sem nome', negrito = function (m) { return '<b>' + esc(m.name || nomeUtilizador(m.id || m.userId)) + '</b>'; };
  var outros = outrosNoGrupo(g);
  if (outros.length) {
    openModal('Ainda há outras pessoas no grupo',
      '<div class="form"><div class="hint u-fs-14px">Para tornares privado o grupo <b>«' + esc(nome) + '»</b>, remove primeiro ' + listaE(outros.map(negrito)) + ', em «Membros».</div>' +
      '<div class="hint">Quem sai deixa de ver os imóveis do grupo, e os imóveis que adicionou saem com essa pessoa.</div></div>',
      '<button class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>');
    return;
  }
  var pedidos = pedidosParaEntrar(id), ativa = !!(g._ligacao && g._ligacao.ativo);
  var semEfeito = !pedidos.length ? '' : (pedidos.length === 1 ? 'o pedido de ' : 'os pedidos de ') + listaE(pedidos.map(negrito)) + (pedidos.length === 1 ? ' fica' : ' ficam') + ' sem efeito.';
  var fim = ativa ? ' A ligação de convite deixa de funcionar' + (semEfeito ? ' e ' + semEfeito : '.')
    : semEfeito ? ' ' + semEfeito.charAt(0).toUpperCase() + semEfeito.slice(1) : '';
  confirmModal('Tornar o grupo privado', 'O grupo <b>«' + esc(nome) + '»</b> passa a ser só teu, com os mesmos imóveis e movimentos.' + fim + ' Podes partilhá-lo outra vez quando quiseres.', function () {
    api('POST', '/api/shared-groups/' + encodeURIComponent(id) + '/privado')
      .then(function () {
        grupoLocalPrivado(id);
        guardarLigacaoDoGrupo(id, '');
        closeAllModals();
        toast('O grupo «' + nome + '» é privado.');
        return aposAcaoNoGrupo(id);
      })
      .catch(function (e) {
        avisoComAjuda(e.message, 'grupo-partilhar', { ms: 6000, erro: e });
        if (e && (e.status === 409 || e.status === 404)) return aposAcaoNoGrupo(id);
      });
  });
};

/* Apagar um grupo partilhado meu no servidor, sem perguntar (o CW.grupoApagar
   pergunta antes; a seleção de vários pergunta uma vez por todos:
   cloud/selecao-listas.js:selLApagarGrupos). Feito, o grupo sai já da base
   (desligarGrupoLocal). Não lê o estado nem repinta: quem chama faz isso.
   Recebe: id — o id do grupo.
   Devolve: Promise que resolve com o grupo fora da base, ou rejeita com o erro do servidor. */
function grupoApagarNoServidor(id) {
  return api('DELETE', '/api/shared-groups/' + encodeURIComponent(id))
    .then(function () { desligarGrupoLocal(id); });
}

/* Sair de um grupo partilhado de outra pessoa, sem perguntar (como o
   grupoApagarNoServidor, para o CW.grupoSair e a seleção de vários): os
   imóveis que lá pus saem comigo, e o grupo sai já da base.
   Recebe: id — o id do grupo.
   Devolve: Promise que resolve com o grupo fora da base, ou rejeita com o erro do servidor. */
function grupoSairNoServidor(id) {
  return api('DELETE', '/api/shared-groups/' + encodeURIComponent(id) + '/members/' + encodeURIComponent(meuId()))
    .then(function () { desligarGrupoLocal(id); });
}

/* ---------------- a ligação do grupo ---------------- */

// O que a criação e a rotação da ligação têm em comum: POST …/link, guardar o
// URL no aparelho, mostrá-lo e repintar.
// Recebe: id — o id do grupo; msg — o toast a mostrar quando o servidor responder.
// Devolve: nada — abre a janela da ligação e sincroniza.
function ligacaoDoGrupoNova(id, msg) {
  var g = grupoPartilhado(id), nome = (g && g.name) || '';
  api('POST', '/api/shared-groups/' + encodeURIComponent(id) + '/link')
    .then(function (r) {
      guardarLigacaoDoGrupo(id, r.url || '');
      var agora = grupoPartilhado(id);
      if (agora) agora._ligacao = { ativo: true, expiresAt: r.expiresAt || 0, uses: 0 };
      toast(msg);
      ligacaoModal('Ligação do grupo', r.url || '',
        'Vale 7 dias e serve para várias pessoas. Quem a abrir entra (ou cria conta) e pede para entrar no grupo <b>«' + esc(nome) +
        '»</b>; quando aceitares, passa a ver e a gerir os imóveis dele. Podes alterá-la ou desativá-la quando quiseres. ' + FRASE_QUEM_CONVIDAR);
      return aposAcaoNoGrupo(id);
    })
    .catch(function (e) { avisoComAjuda(e.message, 'grupo-partilhar', { ms: 6000, erro: e }); });
}

// «Criar ligação» (só o dono).
// Recebe: id — o id do grupo.
// Devolve: nada — mostra a ligação e sincroniza.
CW.grupoLigacaoCriar = function (id) { ligacaoDoGrupoNova(id, 'Ligação do grupo criada — copia-a e envia.'); };

// «Alterar»: a antiga deixa de funcionar e nasce outra; quem já entrou fica.
// Recebe: id — o id do grupo.
// Devolve: nada — pede confirmação; depois mostra a ligação nova e sincroniza.
CW.grupoLigacaoRodar = function (id) {
  confirmModal('Alterar a ligação', 'A ligação de agora deixa de funcionar e é trocada por uma nova, que vale 7 dias. Quem já entrou fica no grupo.', function () {
    ligacaoDoGrupoNova(id, 'Ligação trocada por uma nova. A antiga já não funciona.');
  });
};

// «Desativar» (DELETE …/link) depois de confirmar; quem já entrou fica.
// Recebe: id — o id do grupo.
// Devolve: nada — chama a API, esquece o URL guardado e repinta.
CW.grupoLigacaoDesativar = function (id) {
  confirmModal('Desativar a ligação', 'Quem a tiver deixa de conseguir pedir para entrar por ela. Quem já entrou fica no grupo, e podes criar outra quando quiseres.', function () {
    api('DELETE', '/api/shared-groups/' + encodeURIComponent(id) + '/link')
      .then(function () {
        guardarLigacaoDoGrupo(id, '');
        var g = grupoPartilhado(id);
        if (g && g._ligacao) g._ligacao.ativo = false;
        toast('Ligação do grupo desativada.');
        return aposAcaoNoGrupo(id);
      })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-partilhar', { ms: 6000, erro: e }); });
  });
};

// «Copiar ligação»: a guardada neste aparelho. Criada noutro aparelho (ou
// antes de sair), o servidor não a volta a mostrar — diz-se como obter outra.
// Recebe: id — o id do grupo.
// Devolve: nada — copia e avisa.
CW.grupoLigacaoCopiar = function (id) {
  var url = ligacaoDoGrupoGuardada(id);
  if (!url) return toast('A ligação só se mostra quando é criada. Altera-a para teres uma nova neste aparelho.', { ms: 6000 });
  CW.copiar(url);
};

/* ---------------- criar e partilhar ---------------- */

/* «Novo grupo partilhado»: pede o nome (obrigatório, com um exemplo), cria-o
   vazio (PUT /api/shared-groups/:id {name}, com um id daqui, como as casas)
   e abre a janela dele, para pôr imóveis e criar a ligação. O grupo entra já
   na base (grupoLocalPartilhado), e o estado a seguir confirma-o.
   Devolve: nada — abre o prompt; só ao guardar chama a API. */
CW.grupoNovo = function () {
  if (!CW.user) return CW.showAuth();
  if (!servicoLigado('colaboradores')) return avisoComAjuda(hintServicoDesligado('colaboradores'), 'servico-desligado', { ms: 6000 });
  promptModal('Novo grupo partilhado', 'Nome do grupo', null, function (nome) {
    nome = nome.slice(0, 60);
    var id = uid();
    api('PUT', '/api/shared-groups/' + encodeURIComponent(id), { name: nome })
      .then(function () {
        grupoLocalPartilhado(id, nome, []);
        toast('Grupo adicionado — junta-lhe imóveis e cria a ligação.');
        CW.grupoModal(id);
        return aposAcaoNoGrupo(id);
      })
      .catch(function (e) { avisoComAjuda(e.message, 'grupo-partilhar', { ms: 6000, erro: e }); });
  }, 'Casas de Lisboa');
};

/* As casas de um grupo privado, vistas por quem o quer partilhar: as minhas
   (cwMinha — as que criei, as únicas que o servidor aceita num grupo
   partilhado: 403 «Só podes pôr no grupo imóveis teus.») e as de outras
   pessoas (partilhadas comigo, de colaboração, em compropriedade de outro
   criador). Um id que já não está na base (um imóvel apagado) não conta para
   nenhum lado: fica de fora sem se dizer.
   Recebe: g — o grupo (objeto de db.groups).
   Devolve: {minhas, outras} — dois arrays de ids, pela ordem do grupo. */
function casasDoGrupoPorDono(g) {
  var minhas = [], outras = [];
  ((g && g.ids) || []).forEach(function (pid) {
    var p = prop(pid);
    if (!p) return;
    (cwMinha(p) ? minhas : outras).push(pid);
  });
  return { minhas: minhas, outras: outras };
}

/* Os botões do fundo das janelas que explicam porque um grupo não se
   partilha: «Fechar» e «Editar o grupo», que fecha tudo (a janela de edição
   do grupo, se se veio de lá) e abre a de edição dele — é lá que se lhe
   juntam imóveis.
   Recebe: id — o id do grupo.
   Devolve: o HTML do rodapé (texto). */
function rodapeDeGrupoPorPartilhar(id) {
  return '<button class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>' +
    '<button class="btn primary" data-toca="camada" data-click="closeAllModals();groupModal(\'prop\',\'' + jsq(id) + '\')">Editar o grupo</button>';
}

/* A janela de um grupo que ainda não tem imóveis (ou só ids de imóveis que
   já não existem): partilhado assim ficava um grupo vazio, e o privado
   perdia-se. Diz o que fazer, e leva à edição do grupo.
   Recebe: g — o grupo.
   Devolve: nada — abre a janela. */
function explicarGrupoVazio(g) {
  openModal('Este grupo ainda não tem imóveis',
    '<div class="form"><div class="hint u-fs-14px">O grupo <b>«' + esc(g.name || 'Sem nome') + '»</b> está vazio. Um grupo partilhado leva os imóveis teus que lá estão: junta-lhe pelo menos um em «Editar o grupo» e volta a tocar em «Partilhar».</div>' +
    '<div class="hint">Para começar um grupo partilhado do zero, toca no +, em «Grupo» e em «Partilhado».</div></div>',
    rodapeDeGrupoPorPartilhar(g.id));
}

/* A janela de um grupo só com imóveis de outras pessoas: diz de quem é cada
   um («T2 Campo de Ourique é de Ana»), porque não entram — num grupo
   partilhado cada pessoa só põe imóveis seus, e o servidor recusa os outros
   — e o que se pode fazer: juntar-lhe um imóvel meu, ou pedir ao dono que
   crie o grupo. Nunca um botão que não faz nada.
   Recebe: g — o grupo; outras — os ids dos imóveis (de casasDoGrupoPorDono).
   Devolve: nada — abre a janela. */
function explicarGrupoDosOutros(g, outras) {
  var porDono = {}, donos = [];
  outras.forEach(function (pid) {
    var d = donoDoImovelDoGrupo(pid).nome || '';
    if (!porDono[d]) { porDono[d] = []; donos.push(d); }
    porDono[d].push(pid);
  });
  var frases = donos.map(function (d) {
    var cs = porDono[d];
    var nomes = listaE(cs.map(function (pid) { return '<b>' + esc((prop(pid) || {}).name || 'Sem nome') + '</b>'; }));
    return nomes + (cs.length === 1 ? ' é ' : ' são ') + (d ? 'de ' + esc(d) : 'de outra pessoa') + '.';
  });
  var quem = donos.length === 1 && donos[0] ? esc(donos[0]) : 'quem é dono deles';
  openModal(outras.length === 1 ? 'Este imóvel não é teu' : 'Estes imóveis não são teus',
    '<div class="form"><div class="hint u-fs-14px">' + frases.join(' ') + '</div>' +
    '<div class="hint">Num grupo partilhado cada pessoa só adiciona imóveis seus: quem entra passa a vê-los e a geri-los, por isso só o dono de um imóvel o pode adicionar ao grupo. Partilhado agora, o grupo <b>«' + esc(g.name || 'Sem nome') + '»</b> ficava vazio.</div>' +
    '<div class="hint">Junta-lhe um imóvel teu em «Editar o grupo» e volta a tocar em «Partilhar» — ' + (outras.length === 1 ? 'esse fica' : 'esses ficam') + ' de fora. Ou pede a ' + quem + ' que crie o grupo partilhado e te convide.</div></div>',
    rodapeDeGrupoPorPartilhar(g.id));
}

/* Partilhar um grupo de imóveis privado que já existe. Chega-se aqui pelo
   «Partilhar» que cada grupo de imóveis privado tem SEMPRE no cartão dele, no
   separador Grupos (app/definicoes.js:cartaoDoGrupo), e pela janela de
   edição do grupo (o botão à vista e o ⋯). Por isso explica em vez de falhar: sem sessão, o ecrã de
   entrada com o porquê; com os Colaboradores desligados, a frase do
   serviço; um grupo vazio ou só com imóveis de outras pessoas, a janela que
   o diz (explicarGrupoVazio, explicarGrupoDosOutros). Com imóveis meus, diz
   o que muda (só os que criei entram, cwMinha: os dos outros saem do grupo,
   e a confirmação diz quais) e, confirmado, partilha-o de uma vez
   (partilharGrupoDeUmaVez). Com uma partilha deste grupo ainda a caminho, um
   segundo toque não começa outra.
   Recebe: id — o id do grupo privado.
   Devolve: nada — abre uma janela (a confirmação, ou a que explica); só depois da confirmação fala com a API. */
CW.grupoPartilhar = function (id) {
  var g = grp(id);
  if (!g) return toast('Esse grupo já não está na lista.');
  if (g.kind !== 'prop') return toast('Só os grupos de imóveis se partilham.');
  if (g._partilhado) return CW.grupoModal(id);
  var nome = String(g.name || '').slice(0, 60);
  if (!CW.user) {
    var porque = 'Para partilhar o grupo «' + nome + '», entra na tua conta: um grupo partilhado vive no servidor, e é por lá que os outros pedem para entrar.';
    if (typeof showAuth === 'function') return showAuth(porque, true);
    return toast(porque, { ms: 6000 });
  }
  if (!servicoLigado('colaboradores')) return avisoComAjuda(fraseServicoDesligado('colaboradores'), 'servico-desligado', { ms: 6000 });
  var casas = casasDoGrupoPorDono(g), minhas = casas.minhas, fora = casas.outras;
  if (!minhas.length) return fora.length ? explicarGrupoDosOutros(g, fora) : explicarGrupoVazio(g);
  if (_aPartilhar[id]) return toast('Já estou a partilhar este grupo — a ligação aparece num instante.');
  var nomesFora = nomesDeCasas(fora);
  confirmModal('Partilhar este grupo',
    'O grupo <b>«' + esc(nome) + '»</b> passa a partilhado: quem pedir para entrar pela ligação, e tu aceitares, passa a ver e a gerir os imóveis dele (contratos, movimentos e pessoas) e pode adicionar ao grupo imóveis seus. ' +
    (fora.length ? 'Só os imóveis teus entram: <b>' + esc(nomesFora) + '</b> ' + (fora.length === 1 ? 'sai' : 'saem') + ' do grupo. ' : '') +
    'Podes torná-lo privado outra vez quando só tu estiveres no grupo. ' + FRASE_QUEM_CONVIDAR,
    function () { partilharGrupoDeUmaVez(id, nome, minhas, fora, nomesFora); });
};

/* Os grupos com uma partilha a caminho do servidor, por id: um segundo
   toque (no botão do cartão, na janela de edição, ou noutro sítio) enquanto
   a primeira não respondeu não começa outra. */
var _aPartilhar = {};

/* A partilha confirmada. A janela da ligação abre JÁ, a dizer que está a
   criar a ligação, e preenche-se no sítio quando o servidor responder
   (fillModal) — eram três pedidos em fila e nada no ecrã até ao fim, e o
   Martinho tocava outra vez. Agora é um pedido só (POST …/partilhar: o
   grupo, as casas minhas e a ligação num lote do servidor, tudo ou nada),
   com o MESMO id do grupo privado; marca o grupo local
   (grupoLocalPartilhado — o id fica, os movimentos com groupId continuam a
   apontar para ele, e o u:group antigo sai por diferença), guarda a ligação
   neste aparelho e sincroniza. Fechar a janela de espera não cancela nada:
   a ligação fica guardada e «Copiar ligação» está na janela do grupo. Um
   409 (outro toque ou outro aparelho chegou primeiro) abre a janela do
   grupo já partilhado; outro erro diz porquê, e o grupo fica privado.
   Recebe: id — o id do grupo; nome — o nome (até 60 caracteres); minhas — os
   ids dos imóveis meus que entram; fora — os dos outros, que saem; nomesFora
   — os nomes desses, para o toast.
   Devolve: nada — abre a janela e fala com a API. */
function partilharGrupoDeUmaVez(id, nome, minhas, fora, nomesFora) {
  _aPartilhar[id] = true;
  closeAllModals();   // a janela do grupo privado, se estava aberta: o Guardar dela escrevia por cima das marcas
  var hint = 'Vale 7 dias e serve para várias pessoas. Quem a abrir entra (ou cria conta) e pede para entrar no grupo <b>«' + esc(nome) +
    '»</b>; quando aceitares, passa a ver e a gerir os imóveis dele. Podes alterá-la ou desativá-la quando quiseres, na janela do grupo. ' + FRASE_QUEM_CONVIDAR;
  var L = openModal('Ligação do grupo',
    '<div class="form" aria-busy="true"><input id="cw_lig_url" class="u-ff-monospace u-fs-12p5px u-c-v-muted" readonly value="A criar a ligação…" aria-label="Ligação do grupo">' +
    '<div class="hint">A partilhar o grupo <b>«' + esc(nome) + '»</b> e a criar a ligação para enviares. Demora só um instante.</div></div>',
    '<button class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>' +
    '<button class="btn primary" disabled>Copiar ligação</button>');
  // a janela de espera ainda é a de cima? fechada, sai da pilha; tapada por
  // outra, não se lhe mexe por baixo
  var aindaAberta = function () { return !!L && modalTop() === L; };
  var acabou = function () { delete _aPartilhar[id]; };
  api('POST', '/api/shared-groups/' + encodeURIComponent(id) + '/partilhar', { name: nome, houseIds: minhas })
    .then(function (r) {
      r = r || {};
      var url = r.url || '';
      grupoLocalPartilhado(id, nome, minhas, r.expiresAt);
      guardarLigacaoDoGrupo(id, url);
      acabou();
      var aberta = aindaAberta();
      if (aberta) fillModal(L.el, 'Ligação do grupo', ligacaoCorpo(url, hint), ligacaoRodape(url));
      // fechada a espera, a ligação não reabre por cima: diz-se onde está
      var onde = aberta ? '' : ' A ligação está na janela do grupo.';
      toast(fora.length
        ? 'Grupo partilhado. ' + nomesFora + (fora.length === 1 ? ' ficou de fora — não é teu.' : ' ficaram de fora — não são teus.') + onde
        : aberta ? 'Grupo partilhado — copia a ligação e envia-a.' : 'Grupo partilhado.' + onde, { ms: 6000 });
      return aposAcaoNoGrupo(id);
    }, function (e) {
      acabou();
      if (aindaAberta()) closeModal();
      if (e && e.status === 409) {
        toast('Este grupo já estava partilhado.');
        return pullNow(true).then(function () { render(); CW.grupoModal(id); });
      }
      avisoComAjuda(((e && e.message) || 'Não deu para partilhar o grupo.') + ' O grupo continua privado.', 'grupo-partilhar', { ms: 6000, erro: e });
    })
    .catch(function () {});
}

/* ---------------- aterragem: entrar num grupo ---------------- */

/* O modal do desfecho de «Pedir para entrar». Com pedido (o caso de quem
   ainda não está no grupo), «Pedido enviado»: <dono> tem de aceitar, os
   imóveis aparecem quando aceitar, e onde se vê e cancela o pedido — com
   «Fechar»; nada de «Agora estás no grupo», que ainda não está. Sem pedido
   (jaEstava: eu já era membro), «Já estás no grupo …» com os imóveis e «Ver
   os imóveis».
   Recebe: r — a resposta do servidor ({name, ownerName, houses, jaEstava,
   pedido, jaPedido}); prev — a pré-visualização guardada ({name, ownerName,
   houses}), para o que a resposta não trouxer.
   Devolve: nada — abre o modal. */
function desfechoDoGrupo(r, prev) {
  var nome = r.name || prev.name || '', dono = r.ownerName || prev.ownerName || '';
  if (r.pedido) {
    openModal('Pedido enviado',
      '<div class="form"><div class="hint u-fs-14px">' + (r.jaPedido ? 'Já tinhas pedido' : 'Pediste') + ' para entrar no grupo <b>«' + esc(nome) + '»</b>. ' +
      '<b>' + esc(dono || 'O dono do grupo') + '</b> tem de aceitar: quando aceitar, os imóveis do grupo aparecem-te e passas a vê-los e a geri-los.</div>' +
      '<div class="hint">Vês o pedido, e podes cancelá-lo, em Casas → Grupos.</div></div>',
      '<button class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>');
    return;
  }
  var casas = nomesDeCasas(r.houses || prev.houses || []);
  openModal((r.jaEstava ? 'Já estás' : 'Agora estás') + ' no grupo «' + nome + '»',
    '<div class="form"><div class="hint u-fs-14px">Grupo de <b>' + esc(dono) + '</b>. ' +
    (casas ? 'Vês e geres <b>' + esc(casas) + '</b>: contratos, movimentos e pessoas.'
      : 'O grupo ainda não tem imóveis — os que os membros adicionarem passam a ser partilhados contigo.') + '</div>' +
    '<div class="hint">Podes adicionar ao grupo imóveis teus e sair quando quiseres, em Casas → Grupos.</div></div>',
    '<button class="btn primary" data-toca="ecra" data-click="closeAllModals();go(\'properties\')">Ver os imóveis</button>');
}

/* «Pedir para entrar» (POST /api/grupo/:token/entrar) — só aqui se usa a
   ligação. Entrar num grupo é um pedido que o dono aceita: a resposta diz
   se ficou pedido (pedido; jaPedido quando já havia um) ou se eu já era
   membro (jaEstava). Nos dois casos esquece o token guardado (entrada.js),
   fecha as janelas, mostra o desfecho (desfechoDoGrupo) com o pedido já nos
   imóveis dos Grupos (pedidosQueFizHtml), e sincroniza por trás. Um 404 (a
   ligação não serve) ou um 400 (o grupo é meu) esquecem o token e fecham,
   para não voltar a perguntar; um erro passageiro — ou o 429 de um grupo
   com pedidos de mais por responder — deixa tudo como está, para se tentar
   outra vez.
   Recebe: token — o token da ligação (64 hex).
   Devolve: nada — o desfecho aparece num modal ou num toast. */
CW.entrarNoGrupo = function (token) {
  if (!CW.user) return CW.showAuth();
  // chega-se aqui por uma ligação, não por um botão que se esconde: com o
  // serviço desligado nesta conta, diz-se e não se entra
  if (!servicoLigado('colaboradores')) return avisoComAjuda(hintServicoDesligado('colaboradores'), 'servico-desligado', { ms: 6000 });
  var prev = CW._grupoPrev || {};
  var esquecer = function () {
    try { sessionStorage.removeItem('gi_grupo'); } catch (e) {}
    CW._grupoPrev = null;
  };
  api('POST', '/api/grupo/' + encodeURIComponent(token) + '/entrar')
    .then(function (r) {
      r = r || {};
      esquecer();
      closeAllModals();
      var sr = CW.state && CW.state.sharedGroupRequests;
      if (r.pedido && r.id && sr && Array.isArray(sr.outgoing) && !sr.outgoing.some(function (p) { return p && p.groupId === r.id; })) {
        sr.outgoing.push({ groupId: r.id, groupName: r.name || prev.name || '', ownerName: r.ownerName || prev.ownerName || '', createdAt: Date.now() });
      }
      desfechoDoGrupo(r, prev);
      return aposAcaoNoGrupo(r.id);
    })
    .catch(function (e) {
      if (e && (e.status === 404 || e.status === 400)) { esquecer(); closeAllModals(); }
      avisoComAjuda(e.message || 'Não deu para pedir para entrar no grupo.', 'grupo-entrar', { ms: 6000, erro: e });
    });
};

/* ---------------- os cartões no separador Grupos ---------------- */

/* Um instante como dia e mês («22/10»), para o fim de uma ligação de grupo.
   Recebe: ms — o instante.
   Devolve: «dd/mm» (texto), ou '' sem instante. */
function diaEMes(ms) {
  var n = Number(ms);
  if (!(n > 0)) return '';
  var d = new Date(n), dois = function (x) { return String(x).padStart(2, '0'); };
  return dois(d.getDate()) + '/' + dois(d.getMonth() + 1);
}

/* O cartão de um grupo partilhado no separador Grupos (o canvas, M-Grupos):
   o nome e o selo «Partilhado · teu» (ou «de <dono>»), os imóveis e quantas
   pessoas; só para o dono, os pedidos para entrar (quem quer entrar, o que
   aceitar quer dizer, «Aceitar» e «Recusar») e a ligação de convite —
   «expira a <dd/mm> · usada N vezes» com «Copiar», «Alterar» e «Desativar» (com
   o texto vermelho, grp-perigo: desliga a ligação de quem a tem), ou «Criar
   ligação»; e os membros, com o dono marcado e eu com «(eu)». Com um pedido
   por responder, o cartão leva o contorno cobalto
   (estilos.css:.grp-partilhado:has(.grp-pedido)). O que o servidor recusaria
   não se escreve.
   Como o cartão de um privado (definicoes.js:cartaoDoGrupo): o cartão
   inteiro abre a janela do grupo — os imóveis, o remover, o sair, o mudar o
   nome e o apagar (CW.grupoModal); o «Abrir o grupo» saiu — e o toque longo
   seleciona vários (data-lp «grp:<id>», cloud/selecao-listas.js). Os botões
   dos pedidos e da ligação não sobem ao cartão (stopPropagation) e, em
   seleção, ficam inertes (data-sel-inerte): o toque marca o cartão.
   Recebe: g — o grupo (de db.groups, _partilhado).
   Devolve: o HTML (texto) do cartão. */
function cartaoDoGrupoPartilhado(g) {
  var dono = !!g._meu, gid = jsq(g.id), eu = meuId(), sem = 'event.stopPropagation();';
  var casas = (g.ids || []).map(function (pid) { return (prop(pid) || {}).name; }).filter(Boolean);
  var membros = g._membros || [];
  var selo = '<span class="badge">' + (dono ? 'Partilhado · teu' : 'Partilhado · de ' + esc(g._donoNome || '')) + '</span>';
  var resumo = (casas.length ? casas.map(esc).join(' · ') : 'Ainda sem imóveis') + ' · ' + membros.length + (membros.length === 1 ? ' pessoa' : ' pessoas');
  var pedidos = dono ? pedidosParaEntrar(g.id).map(function (p) {
    var nome = p.name || nomeUtilizador(p.userId);
    return '<div class="grp-parte grp-pedido"><p><b>' + esc(nome) + '</b> quer entrar</p>' +
      '<p class="small">Se aceitares, essa pessoa passa a ver e a gerir os imóveis do grupo.</p>' +
      '<div class="grp-acoes" data-sel-inerte><button type="button" class="btn sm primary" data-toca="dados" data-click="' + sem + 'CW.grupoAceitarPedido(\'' + gid + '\',\'' + jsq(p.userId) + '\')">Aceitar</button>' +
      '<button type="button" class="btn sm" data-toca="dados" data-click="' + sem + 'CW.grupoRecusarPedido(\'' + gid + '\',\'' + jsq(p.userId) + '\')">Recusar</button></div></div>';
  }).join('') : '';
  var ligacao = '';
  if (dono) {
    var l = g._ligacao, ativa = !!(l && l.ativo), usos = Number(l && l.uses) || 0, expira = ativa ? diaEMes(l.expiresAt) : '';
    ligacao = '<div class="grp-parte grp-ligacao"><div><p class="lbl">Ligação de convite</p>' +
      '<p class="small">' + (ativa ? (expira ? 'expira a ' + expira + ' · ' : '') + (usos ? 'usada ' + usos + (usos === 1 ? ' vez' : ' vezes') : 'ainda por usar') : 'Por criar. Cria uma para convidares.') + '</p></div>' +
      '<div class="grp-acoes" data-sel-inerte>' + (ativa
        ? '<button type="button" class="btn sm" data-toca="nada" data-click="' + sem + 'CW.grupoLigacaoCopiar(\'' + gid + '\')">Copiar</button>' +
          '<button type="button" class="btn sm" data-toca="dados" data-click="' + sem + 'CW.grupoLigacaoRodar(\'' + gid + '\')">Alterar</button>' +
          '<button type="button" class="btn sm grp-perigo" data-toca="dados" data-click="' + sem + 'CW.grupoLigacaoDesativar(\'' + gid + '\')">Desativar</button>'
        : '<button type="button" class="btn sm primary" data-toca="dados" data-click="' + sem + 'CW.grupoLigacaoCriar(\'' + gid + '\')">' + ic('plus', 16) + ' Criar ligação</button>') + '</div></div>';
  }
  var lista = membros.map(function (m) {
    var nome = m.name || nomeUtilizador(m.id);
    return '<li>' + esc(nome) + (m.id === eu ? ' (eu)' : '') + (m.id === g._dono ? ' <span class="small">· dono</span>' : '') + '</li>';
  }).join('');
  return '<section class="card grp-cartao grp-partilhado" data-lp="grp:' + esc(g.id) + '" data-toca="camada" data-click="CW.grupoModal(\'' + gid + '\')">' +
    '<div class="grp-cab"><h3>' + esc(g.name || 'Sem nome') + '</h3>' + selo + '</div>' +
    '<p class="small">' + resumo + '</p>' + pedidos + ligacao +
    '<div class="grp-parte"><p class="lbl">Membros</p><ul class="grp-membros">' + lista + '</ul></div></section>';
}

/* Os pedidos que fiz para entrar no grupo de outra pessoa e ainda esperam
   resposta: um cartão por pedido, no separador dos Imóveis dos Grupos, com o
   nome do grupo, «À espera de <dono>», o que acontece quando aceitar, e
   «Cancelar pedido». Só com sessão e com o serviço Colaboradores ligado.
   Recebe: nada.
   Devolve: o HTML (texto), ou '' sem pedidos. */
function pedidosQueFizHtml() {
  if (!CW.user || !servicoLigado('colaboradores')) return '';
  var fiz = (((CW.state && CW.state.sharedGroupRequests) || {}).outgoing || []).filter(function (p) { return p && p.groupId; });
  return fiz.map(function (p) {
    var dono = p.ownerName ? esc(p.ownerName) : '';
    return '<section class="card grp-cartao">' +
      '<div class="grp-cab"><h3>' + esc(p.groupName || 'Grupo') + '</h3><span class="badge">À espera de ' + (dono || 'resposta') + '</span></div>' +
      '<p class="small">Pediste para entrar. Os imóveis do grupo aparecem quando ' + (dono || 'o dono') + ' aceitar.</p>' +
      '<div class="grp-acoes"><button type="button" class="btn sm" data-toca="dados" data-click="CW.grupoCancelarPedido(\'' + jsq(p.groupId) + '\')">Cancelar pedido</button></div></section>';
  }).join('');
}

/* ---------------- o crachá do separador ---------------- */

/* O crachá do separador Grupos — na aba deles, nas Casas, e na linha da
   gaveta (navegacao.js:abasDaArea, crachaHtml) —, registado
   pelo serviço Colaboradores (app/lista-colaboradores.js): os pedidos para
   entrar nos MEUS grupos que esperam resposta, os mesmos que os cartões
   mostram com «Aceitar» e «Recusar» (pedidosParaEntrar). Com o serviço
   desligado o registo não se despacha (servicos.js:crachaDe); sem sessão, zero.
   Recebe: nada.
   Devolve: {n} — a contagem. */
function crachaDosGrupos() {
  if (!CW.user) return { n: 0 };
  var n = 0;
  gruposPartilhados().forEach(function (g) { if (g._meu) n += pedidosParaEntrar(g.id).length; });
  return { n: n };
}
