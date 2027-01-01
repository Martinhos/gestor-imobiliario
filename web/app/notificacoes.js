/* ================= NOTIFICAÇÕES ================= */
/* O sino da vista geral: tudo o que pede atenção, num sítio só.

   Quatro fontes, por ordem de urgência: movimentos em atraso, movimentos
   por confirmar, os prazos do ciclo de vida, e — a novidade que precisou
   do servidor — a atividade dos outros nas casas partilhadas: cada registo
   escrito por outra pessoa chega com o autor e a hora (o worker grava o
   autor em cada escrita), e o que for mais novo do que a última leitura
   aparece aqui com nome e apelido. Na mesma atividade, quem saiu de uma
   casa que fica comigo — um colaborador que deixou de colaborar, um
   comproprietário que deixou de o ser — e o que aconteceu aos pedidos para
   transferir o controlo de um imóvel (CW.state.departures, notifSaidas).

   Os pedidos para transferir o controlo de um imóvel a um comproprietário
   (CW.state.transfers): chegam a todos os comproprietários, que têm todos de
   aceitar; enquanto me falta responder é um pedido por responder, com o
   «Ver» que diz o que muda, quem já aceitou e quem falta, e o Aceitar
   (notifTransfVer); depois de aceitar espera pelos outros; um que fiz
   espera, com o progresso e o Cancelar. As ações
   delas vivem aqui, na base, porque as chamam o sino, a ficha do imóvel e o
   cartão dos pedidos da nuvem.

   E o que não se lê nos registos (KAN-381, CW.state.notificacoes): o que os
   outros mudaram na ficha de um imóvel ou apagaram nele, as quotas, os grupos,
   os cargos, o que a equipa fez na conta e as notificações do telemóvel
   (notifNovidades). Só o que os outros, a equipa e a app fizeram: o que eu
   faço não aparece.

   «Marcar tudo como lido» guarda a marca temporal nas definições — que
   sincronizam, por isso ler num aparelho limpa o sino nos outros. Tocar numa
   atualização lê essa só: a chave dela vai para db.settings.notifLidos
   ({chave: 1}, notifLer), que sincroniza da mesma maneira — a marca temporal,
   posta até à atualização tocada, calava as mais novas que ainda ninguém viu.
   Abrir o sino não marca nada. O que já se leu não sai: fica em «Já lidas»,
   por baixo das novas, durante 90 dias, e não conta no número. */

/* Quantos dias uma atualização lida fica no sino (o servidor manda os mesmos,
   lib/notificacoes.js:DIAS_NO_SINO). */
const NOTIF_DIAS=90;
/* Três ou mais do mesmo tipo e da mesma pessoa, com menos de dez minutos entre
   si, são uma linha só (uma importação, uma arrumação). */
const NOTIF_JUNTA_MIN=3,NOTIF_JUNTA_MS=600000;
/* Quantas atualizações o sino mostra de cada vez («Ver mais»). */
const NOTIF_PARTE=20;
/* O que se diz de várias de um tipo, e o separador a que levam. */
const NOTIF_VARIAS={mov:['movimentos','transactions'],rec:['planeados','recurring'],ct:['contratos','contracts'],vis:['visitas','visits'],pes:['fichas de inquilinos','tenants']};

/* O nome de quem fez uma alteração, a partir do id de utilizador: delega em
   nomeUtilizador (proprietários, depois as pessoas do estado, depois o id
   encurtado) e junta o cargo quando é um colaborador — «Maria (Contabilista)».
   Recebe: uid — o id do utilizador autor.
   Devolve: um nome apresentável (texto). */
function notifNome(uid){
  const c=cargoDeUtilizador(uid);
  return nomeUtilizador(uid)+(c?' ('+c+')':'');
}

/* Os pedidos que esperam a minha resposta. Os de partilha que me chegaram
   pela minha ligação (CW.state.shareRequests.incoming): cada um é alguém a
   querer que eu passe a comproprietário de um imóvel dele. E, com o serviço
   Colaboradores ligado, os pedidos para entrar num grupo partilhado meu
   (CW.state.sharedGroupRequests.incoming — só chegam ao dono do grupo): cada
   um é alguém que abriu a ligação do grupo e espera que eu aceite. Sem
   sessão, nenhum. E os pedidos para transferir o controlo a que me falta
   responder (notifTransfPorResponder): quem criou um ou vários imóveis que
   partilhamos quer transferir o controlo deles na app a mim ou a outro
   comproprietário, e todos temos de aceitar. E os pedidos da equipa para ver
   a minha conta num pedido de ajuda meu, à espera da minha resposta
   (KAN-527-6; a nuvem lê-os sem abrir a Ajuda, CW.pedidosDaEquipa): saem
   quando respondo ou quando acabam. E as novas divisões das quotas que me
   falta confirmar (notifQuotas). E os convites para ligar as contas que me
   chegaram (CW.state.connections, KAN-381): quem o enviou não tem nada a
   responder, e não ganha linha. São da partilha entre contas, e por isso não
   dependem do serviço Colaboradores.
   Devolve: lista de {id, titulo, sub} por ordem de chegada — os de partilha,
   os de transferir o controlo, as quotas, os de grupo, os convites de ligação
   e os da equipa; uma das quotas leva tipo 'quotas' e hid (o imóvel); um
   convite tipo 'ligacao' e cid (o id da ligação); um pedido de
   grupo leva também tipo 'grupo', gid e uid — o que o modal passa ao
   notifGrupoAceitar/notifGrupoRecusar —, um de transferir o controlo tipo
   'transf', o lote e concluir (já aceitei e só falta concluir: sem
   Recusar), e um da equipa tipo 'conta' e o pedido (o id do pedido de
   ajuda, que o notifContaVer abre). */
function notifPedidos(){
  const st=window.CW&&CW.state;
  const partilha=((st&&st.shareRequests&&st.shareRequests.incoming)||[]).map(r=>({id:r.id,
    titulo:(r.fromName||'Alguém')+' quer partilhar '+(r.houseName||'um imóvel')+' contigo',
    sub:'Se aceitares, passas a ver e a gerir esse imóvel: contratos, movimentos e pessoas. Quem criou o imóvel passa a ver o teu perfil (NIF, Cartão de Cidadão e morada fiscal), que entra nos contratos.'}));
  const transf=notifTransfPorResponder().map(t=>({id:'transf:'+t.lote,tipo:'transf',lote:t.lote,concluir:notifTransfSoConcluir(t),
    titulo:notifTransfTitulo(t),sub:notifTransfSub(t)}));
  const quotas=notifQuotas().map(x=>({id:'quotas:'+x.houseId,tipo:'quotas',hid:x.houseId,titulo:notifQuotasTitulo(x),sub:NOTIF_QUOTAS_SUB}));
  const sgr=servicoLigado('colaboradores')&&st&&st.sharedGroupRequests;
  // só os grupos meus: um grupo partilhado da base que não é meu nunca pede a minha resposta
  const meuGrupo=r=>{const g=grp(r.groupId);return !(g&&g._partilhado&&!g._meu)};
  const grupos=((sgr&&sgr.incoming)||[]).filter(r=>r&&r.groupId&&r.userId&&meuGrupo(r)).map(r=>({
    id:'grupo:'+r.groupId+':'+r.userId,tipo:'grupo',gid:r.groupId,uid:r.userId,
    titulo:(r.name||'Alguém')+' quer entrar no grupo «'+(r.groupName||'sem nome')+'»',
    sub:'Se aceitares, essa pessoa passa a ver e a gerir os imóveis do grupo.'}));
  const equipa=(window.CW&&typeof CW.pedidosDaEquipa==='function'?CW.pedidosDaEquipa():[]).map(e=>({
    id:'conta:'+e.pedidoId,tipo:'conta',pedido:e.pedidoId,assunto:e.assunto||'',motivo:e.motivo||'',
    titulo:'A equipa pede para ver a tua conta',
    sub:'No pedido «'+(e.assunto||'sem assunto')+'».'+(e.motivo?' Para: '+e.motivo:'')}));
  const ligar=((st&&st.connections)||[]).filter(c=>c&&c.status==='pending'&&c.incoming&&c.peer).map(c=>({
    id:'ligacao:'+c.id,tipo:'ligacao',cid:c.id,titulo:notifLigacaoTitulo(c),sub:NOTIF_LIGACAO_SUB}));
  return partilha.concat(transf,quotas,grupos,ligar,equipa);
}

/* O que se lê de um convite para ligar as contas, no sino e nos «Pedidos por
   responder» (cloud/partilha.js:linhasDosPedidos).
   Recebe: c — a ligação ({peer}).
   Devolve: o texto (por escapar). */
function notifLigacaoTitulo(c){return (c.peer.name||c.peer.email||c.peer.id)+' quer ligar-se a ti'}
const NOTIF_LIGACAO_SUB='Se aceitares, cada um pode escolher que casas partilha com o outro.';

/* ---- as quotas por confirmar ---- */

/* As propostas de nova divisão que esperam por mim (CW.state.proposals): sou
   comproprietário do imóvel e ainda não confirmei. Quem propôs já confirmou,
   e por isso não a vê aqui. Uma que não muda nada não pede resposta
   (imovel.js:imvPropostaSemMudanca). Sem os Imóveis nesta conta não há onde
   a ler, e não há nenhuma.
   Devolve: array das propostas ({houseId, proposedByName, shares, …}). */
function notifQuotas(){
  const st=window.CW&&CW.state,eu=meuId();
  if(!eu||!servicoLigado('properties'))return [];
  return (st&&Array.isArray(st.proposals)?st.proposals:[]).filter(x=>{
    const p=x&&prop(x.houseId);
    return p&&(p.ownerIds||[]).indexOf(eu)>-1&&(x.approvals||[]).indexOf(eu)<0&&servicoLigado('properties')&&!imvPropostaSemMudanca(p,x)});
}
/* O que se lê de uma proposta de quotas no sino e na Visão geral.
   Recebe: x — a proposta (notifQuotas).
   Devolve: o texto (por escapar). */
function notifQuotasTitulo(x){return (x.proposedByName||'Alguém')+' propôs novas quotas em '+(propName(x.houseId)||'um imóvel')}
const NOTIF_QUOTAS_SUB='Vê a nova divisão antes de responder. Só entra em vigor quando todos os comproprietários confirmarem.';

/* Abre, a partir do sino, o pedido de ajuda em que a equipa pede para ver a
   conta: fecha a janela primeiro e leva à Ajuda, nesse pedido, onde estão o
   motivo, o Autorizar e o Recusar (web/cloud/ajuda.js:CW.pedidoDaEquipaAbrir).
   Vive numa função com nome porque uma ação declarada não lê propriedades
   do window, como o notifPedidoAceitar.
   Recebe: id — o id do pedido de ajuda.
   Devolve: nada — fecha o modal e abre o pedido. */
function notifContaVer(id){
  closeModal();window.CW&&CW.pedidoDaEquipaAbrir&&CW.pedidoDaEquipaAbrir(id);
}

/* ---- transferir o controlo de um imóvel a um comproprietário ---- */

/* Os pedidos para transferir o controlo pendentes de um lado, do estado do
   servidor (CW.state.transfers, worker/src/rotas/estado.js). Um servidor de
   antes não manda o campo, e o estado de antes do primeiro sync também não:
   aí não há nenhum, sem rebentar.
   Recebe: lado — 'incoming' (os que me chegaram: sou comproprietário de
   alguma casa do pedido e não fui eu que pedi) ou 'outgoing' (os que fiz).
   Devolve: array de {lote, from, to, houses, porResponder, at} — só os que
   têm lote. */
function notifTransf(lado){
  const st=window.CW&&CW.state,t=st&&st.transfers;
  const l=t&&typeof t==='object'&&Array.isArray(t[lado])?t[lado]:[];
  return l.filter(x=>x&&x.lote);
}
/* Os pedidos para transferir o controlo que me chegaram, os que me falta
   responder e os que já aceitei e esperam pelos outros.
   Devolve: array (notifTransf('incoming')). */
function notifTransfRecebidas(){return notifTransf('incoming')}
/* Os pedidos que me chegaram e me falta responder (porResponder: há uma casa
   minha no pedido sem o meu sim). Um servidor de antes não manda o campo, e
   aí todos os recebidos são por responder.
   Devolve: array. */
function notifTransfPorResponder(){return notifTransfRecebidas().filter(t=>t.porResponder!==false)}
/* Os pedidos que me chegaram, já aceitei e esperam pelos outros
   comproprietários.
   Devolve: array. */
function notifTransfAEspera(){return notifTransfRecebidas().filter(t=>t.porResponder===false)}
/* Os pedidos para transferir o controlo que fiz e ainda esperam pelos
   comproprietários.
   Devolve: array (notifTransf('outgoing')). */
function notifTransfEnviadas(){return notifTransf('outgoing')}
/* O controlo deste pedido passa para mim? Um servidor de antes não dizia
   para quem (só mo mandava a mim, que recebia).
   Recebe: t — o pedido recebido.
   Devolve: true se quem recebe sou eu. */
function notifTransfParaMim(t){const id=t&&t.to&&t.to.id;return !id||id===meuId()}
/* Uma lista de pessoas de um pedido ({id, name}), pelo nome, com eu como
   «tu», no fim.
   Recebe: l — a lista do servidor (aceitaram ou faltam).
   Devolve: array de nomes (texto, por escapar). */
function notifTransfGente(l){
  const eu=meuId(),out=[];let tu=false;
  (Array.isArray(l)?l:[]).forEach(p=>{if(!p)return;if(eu&&p.id===eu){tu=true;return}out.push(notifTransfNome(p))});
  if(tu)out.push('tu');
  return out;
}
/* Esta casa do pedido precisa do sim de mais do que uma pessoa? Com o
   servidor de agora, aceitaram e faltam dizem quem; um de antes não os
   manda, e só quem recebia aceitava.
   Recebe: h — uma casa do pedido.
   Devolve: true com dois ou mais comproprietários a aceitar. */
function notifTransfVarios(h){
  const n=l=>Array.isArray(l)?l.length:0;
  return !!h&&n(h.aceitaram)+n(h.faltam)>1;
}
/* Quem já aceitou e quem falta numa casa do pedido: «Já aceitou: Carlos.
   Falta responder: Bruno e tu.» (eu sou «tu»; «Já aceitaste.» e «Falta a
   tua resposta.» quando sou só eu). Com todos a terem aceitado e a casa
   por passar (quem faltava saiu), «Todos aceitaram; falta concluir.».
   Recebe: h — a casa do pedido ({aceitaram, faltam}).
   Devolve: o texto (por escapar), ou '' sem as listas (um servidor de antes). */
function notifTransfProgresso(h){
  if(!h||(!Array.isArray(h.aceitaram)&&!Array.isArray(h.faltam)))return '';
  const a=notifTransfGente(h.aceitaram),f=notifTransfGente(h.faltam),out=[];
  if(a.length&&!f.length)return 'Todos aceitaram; falta concluir.';
  if(a.length)out.push(a.length===1&&a[0]==='tu'?'Já aceitaste.':(a.length===1?'Já aceitou: ':'Já aceitaram: ')+listaE(a)+'.');
  if(f.length)out.push(f.length===1&&f[0]==='tu'?'Falta a tua resposta.':'Falta responder: '+listaE(f)+'.');
  return out.join(' ');
}
/* Um pedido que me chegou em que já aceitei todas as minhas casas, mas que
   ainda me pede o Aceitar: numa casa todos aceitaram e ficou por passar
   (quem faltava saiu, por exemplo), e o accept conclui-a. Aí não há Recusar
   — já aceitei —, só o Aceitar que conclui.
   Recebe: t — o pedido recebido.
   Devolve: true se só falta concluir. */
function notifTransfSoConcluir(t){
  const hs=((t&&t.houses)||[]).filter(Boolean);
  return !!t&&t.porResponder!==false&&hs.length>0&&hs.every(h=>h.euAceitei===true);
}
/* O ponto de um pedido inteiro, para as linhas que esperam (as que fiz e as
   que já aceitei): quem já aceitou e quem falta (notifTransfProgresso), casa
   a casa com vários imóveis («T2 Benfica — Falta responder: Bruno.»), e que
   até todos aceitarem nada muda. Num pedido que só quem recebe aceita (ou de
   um servidor de antes), «Até Bruno aceitar, nada muda.».
   Recebe: t — o pedido (recebido ou enviado).
   Devolve: o texto (por escapar). */
function notifTransfEspera(t){
  const hs=((t&&t.houses)||[]).filter(Boolean);
  if(!hs.some(notifTransfVarios))return 'Até '+notifTransfNome(t&&t.to)+' aceitar, nada muda.';
  const prog=hs.length===1?notifTransfProgresso(hs[0])
    :hs.map(h=>{const p=notifTransfProgresso(h);return p?(String(h.name||'').trim()||propName(h.id)||'Sem nome')+' — '+p:''}).filter(Boolean).join(' ');
  return (prog?prog+' ':'')+'Até todos aceitarem, nada muda.';
}
/* Fico ligado a quem recebe quando aceitar? Só quem chega à casa por uma
   partilha de quem pede (a ligação a ele, com a casa nas partilhas dele) e
   ainda não tem uma ligação aceite a quem recebe — quem chega por um grupo
   não ganha ligação (a regra do servidor ao aceitar).
   Recebe: t — o pedido recebido.
   Devolve: true se aceitar me liga a quem recebe. */
function notifTransfLigoAoAceitar(t){
  const st=window.CW&&CW.state,cs=st&&Array.isArray(st.connections)?st.connections:[];
  const para=t&&t.to&&t.to.id,de=t&&t.from&&t.from.id;
  if(!para||para===meuId()||!de)return false;
  const aceite=id=>cs.find(c=>c&&c.status==='accepted'&&c.peer&&c.peer.id===id);
  if(aceite(para))return false;
  const lig=aceite(de),dele=(lig&&lig.peerShares)||[];
  return ((t&&t.houses)||[]).some(h=>h&&dele.indexOf(h.id)>-1);
}
/* O servidor sabe destes pedidos? Só o que já os tem manda o campo no
   estado; num de antes (ou antes do primeiro estado) transferir o controlo não
   se oferece — levava a um 404.
   Devolve: true se o estado traz o campo transfers. */
function notifTransfSabe(){const st=window.CW&&CW.state;return !!(st&&st.transfers&&typeof st.transfers==='object')}
/* O pedido pendente de um imóvel, de um lado (só há um pendente por casa).
   Recebe: lado — 'incoming' ou 'outgoing'; hid — o id do imóvel.
   Devolve: o pedido, ou null. */
function notifTransfDaCasa(lado,hid){
  return notifTransf(lado).find(t=>(t.houses||[]).some(h=>h&&h.id===hid))||null;
}
/* Os nomes das casas de um pedido: o que o servidor escreveu, ou o da base.
   Recebe: t — o pedido.
   Devolve: array de nomes (texto, por escapar). */
function notifTransfCasas(t){
  return ((t&&t.houses)||[]).filter(Boolean).map(h=>String(h.name||'').trim()||propName(h.id)||'Sem nome');
}
/* O nome de quem pede (num recebido) ou de quem recebe (num enviado).
   Recebe: p — o {id, name} do pedido.
   Devolve: o nome (texto, por escapar). */
function notifTransfNome(p){return String((p&&p.name)||'').trim()||(p&&p.id?nomeUtilizador(p.id):'')||'Alguém'}
/* Quem colabora nestes imóveis, pelo nome: os de cada imóvel
   (p._colaboradores, que a nuvem escreve do estado — o servidor manda-os ao
   criador e aos comproprietários). São os colaboradores de quem criou o
   imóvel, e é com ele que passam a quem recebe o controlo, com o mesmo
   cargo. Com os Colaboradores desligados o servidor não os manda, e a lista
   fica vazia.
   Recebe: ids — os ids dos imóveis.
   Devolve: array de nomes (texto, por escapar), sem repetidos. */
function notifTransfColaboradores(ids){
  const out=[];
  (ids||[]).map(prop).filter(Boolean).forEach(p=>(p._colaboradores||[]).forEach(c=>{
    const n=String((c&&c.name)||'').trim()||(c&&c.userId?nomeUtilizador(c.userId):'')||'Sem nome';
    if(out.indexOf(n)<0)out.push(n);
  }));
  return out;
}
/* Para quem vai o controlo, dito a quem lê: «a ti» ou «a Bruno».
   Recebe: t — o pedido recebido.
   Devolve: o texto (por escapar). */
function notifTransfAQuem(t){return notifTransfParaMim(t)?'a ti':'a '+notifTransfNome(t&&t.to)}
/* A frase de um pedido que me chegou: «Rita quer transferir o controlo de T2
   Benfica a Bruno» (ou «… a ti»), ou «Rita quer transferir o controlo de 2
   imóveis a ti: T2 Benfica e Loja».
   Recebe: t — o pedido recebido.
   Devolve: o texto (por escapar). */
function notifTransfTitulo(t){
  const casas=notifTransfCasas(t),quem=notifTransfNome(t&&t.from),a=notifTransfAQuem(t);
  return quem+' quer transferir o controlo de '+(casas.length===1?casas[0]+' '+a:casas.length+' imóveis '+a+': '+listaE(casas));
}
/* O que aceitar um pedido para transferir o controlo implica, numa linha: quem
   passa a gerir os imóveis na app (eu ou quem recebe) se todos aceitarem,
   que as quotas e os comproprietários não mudam e, com um imóvel só, quem
   já aceitou e quem falta (notifTransfProgresso). Num pedido que só eu
   tenho de aceitar (ou de um servidor de antes), «Se aceitares».
   Recebe: t — o pedido recebido.
   Devolve: o texto (por escapar). */
function notifTransfSub(t){
  const hs=((t&&t.houses)||[]).filter(Boolean),um=hs.length===1,varios=hs.some(notifTransfVarios);
  const oQue=um?'o imóvel':'os imóveis',quem=notifTransfParaMim(t)?'passas':notifTransfNome(t&&t.to)+' passa';
  const prog=um&&varios?notifTransfProgresso(hs[0]):'';
  return (varios?'Se todos aceitarem, ':'Se aceitares, ')+quem+' a gerir '+oQue+' na app. As quotas e os comproprietários não mudam.'+(prog?' '+prog:'');
}
/* O que muda se aceitar um pedido para transferir o controlo: a folha que o
   «Ver» abre (do sino, do cartão dos pedidos e da ficha do imóvel), a todos
   os comproprietários. Diz as casas e a quem vai o controlo; que só muda
   quem as controla na app (quem recebe — eu ou outro — passa a gerir as
   partilhas, os colaboradores e o apagar); que quem pede fica com a quota
   que tem, eu com a minha, e que nada muda nas quotas, nos grupos nem nos
   outros comproprietários; os colaboradores dele nesses imóveis, pelo nome
   (notifTransfColaboradores), que ficam com o mesmo cargo e passam a ser
   geridos por quem recebe; que aceitar me liga a quem recebe, quando ainda
   não estou ligado (notifTransfLigoAoAceitar); que todos os
   comproprietários têm de aceitar e que uma recusa faz cair o pedido (casa a
   casa, com vários imóveis), com quem já aceitou e quem falta em cada casa
   (notifTransfProgresso); e que nada muda até lá. Em baixo, Recusar e
   Aceitar enquanto me falta responder (porResponder); depois de aceitar, só
   o Fechar — ou o Fechar e o Aceitar, quando todos aceitaram e falta
   concluir (notifTransfSoConcluir). Um pedido que já não está pendente (cancelado entretanto)
   diz-se num aviso, sem janela.
   Recebe: lote — o id do pedido.
   Devolve: nada — abre a janela por cima do que houver. */
function notifTransfVer(lote){
  const t=notifTransfRecebidas().find(x=>x.lote===lote);
  if(!t)return toast('Este pedido já não está pendente.');
  const quem=esc(notifTransfNome(t.from)),hs=(t.houses||[]).filter(Boolean),um=hs.length===1,mim=notifTransfParaMim(t);
  const para=esc(notifTransfNome(t.to)),porQuem=mim?'ti':para,responder=t.porResponder!==false,varios=hs.some(notifTransfVarios);
  const casa=h=>esc(String(h.name||'').trim()||propName(h.id)||'Sem nome');
  const nomes=listaE(hs.map(h=>'<b>'+casa(h)+'</b>'));
  const colabs=notifTransfColaboradores(hs.map(h=>h.id)),onde=um?'neste imóvel':'nestes imóveis',n=listaE(colabs.map(esc));
  const frases=[
    `Só muda quem ${um?'o controla':'os controla'} na app: ${mim?'passas':para+' passa'} a gerir as partilhas e os colaboradores, e ${mim?'és':'é'} quem pode apagar ${um?'o imóvel':'os imóveis'}.`,
    `${quem} fica com a quota que tem, tu ficas com a tua, e nada muda nas quotas, nos grupos nem nos outros comproprietários.`];
  if(colabs.length)frases.push(colabs.length===1?`O colaborador de ${quem} ${onde}, ${n}, continua com o mesmo cargo e passa a ser gerido por ${porQuem}.`
    :`Os colaboradores de ${quem} ${onde}, ${n}, continuam com o mesmo cargo e passam a ser geridos por ${porQuem}.`);
  if(responder&&notifTransfLigoAoAceitar(t))frases.push(`A tua conta e a de ${para} ainda não estão ligadas: ficam ligadas quando aceitares.`);
  let prog='';
  if(varios){
    frases.push(um?'Todos os comproprietários têm de aceitar; se alguém recusar, o pedido cai.'
      :'O controlo de cada imóvel muda quando todos os comproprietários dele aceitarem; se alguém recusar, o pedido cai nesse imóvel.');
    prog=um?`<p class="small trf-prog-um">${esc(notifTransfProgresso(hs[0]))}</p>`
      :`<ul class="trf-prog">${hs.map(h=>`<li><b>${casa(h)}</b> ${esc(notifTransfProgresso(h))}</li>`).join('')}</ul>`;
  }
  const concluir=notifTransfSoConcluir(t);
  const fim=concluir?'Todos aceitaram: aceita para concluir.':!varios?'Nada muda até aceitares.':responder?'Nada muda até todos aceitarem.':'Nada muda até os outros aceitarem.';
  const l=jsq(lote),fechar='<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Fechar</button>';
  const aceitar=`<button type="button" class="btn primary" data-toca="dados" data-click="notifTransfAceitar('${l}')">Aceitar</button>`;
  const pe=concluir?fechar+aceitar:responder?`<button type="button" class="btn" data-toca="dados" data-click="notifTransfRecusar('${l}')">Recusar</button>`+aceitar:fechar.replace('class="btn"','class="btn primary"');
  const L=openModal('Pedido de '+notifTransfNome(t.from),
    `<div class="form trf-ver"><p>${quem} quer transferir o controlo de ${nomes} a ${porQuem}.</p>${frases.map(f=>`<p class="small">${f}</p>`).join('')}${prog}<p class="small">${fim}</p></div>`,pe);
  if(L)L.trf=lote;
}
/* os lotes com um pedido ao servidor a meio: um segundo toque não repete o pedido */
const _trfEmCurso={};
/* Fecha a folha do «Ver» e, por baixo dela, o sino: o render() não fecha
   janelas, e o cartão ficava lá com os botões a repetir o pedido já
   respondido (a regra do notifPedidoAceitar).
   Devolve: nada. */
function notifTransfFechar(){
  if(modalTop()&&modalTop().trf)closeModal();
  if(modalTop()&&modalTop().title==='Pede atenção')closeModal();
}
/* Depois de responder ou cancelar: muda já o ecrã com o que a resposta diz e
   lê o estado por trás (acessos.js:depoisDaAcao). O sino, se ficou aberto,
   refaz-se das duas vezes — com o pedido já fora.
   Recebe: mudar (opcional) — função que recebe a lista dos pedidos do estado
   ({incoming, outgoing}) e a altera; sem ela (o servidor recusou), só lê.
   Devolve: a promessa (resolve depois da leitura). */
function notifTransfReler(mudar){
  const sino=()=>{if(modalTop()&&modalTop().title==='Pede atenção')notifModal(_atencaoFiltro)};
  const lido=depoisDaAcao(typeof mudar==='function'?st=>{if(st.transfers)mudar(st.transfers)}:undefined);
  sino();
  return lido.then(sino);
}
/* Um pedido respondido com «não», ou cancelado, sai das duas listas.
   Recebe: ts — os pedidos do estado ({incoming, outgoing}); lote — o id do pedido.
   Devolve: nada — mexe em ts. */
function notifTransfSaiu(ts,lote){
  ['incoming','outgoing'].forEach(k=>{if(Array.isArray(ts[k]))ts[k]=ts[k].filter(t=>t.lote!==lote)});
}
/* Um pedido que aceitei, já com o que o servidor fez de cada casa: as que
   mudaram de mãos e as que ficaram de fora saem do pedido, e as que esperam
   ficam com o meu sim e com quem falta; um pedido sem casas sai. Numa casa
   que mudou de mãos, quem a controla passa a ser quem recebe — eu
   (acessos.js:souCriador) ou outro comproprietário.
   Recebe: ts — os pedidos do estado; lote — o id do pedido; r — a resposta
   ({aceites, aguardam, falhadas}).
   Devolve: nada — mexe em ts, em CW.cargos e nos imóveis. */
function notifTransfAceitei(ts,lote,r){
  const t=(ts.incoming||[]).find(x=>x.lote===lote);if(!t)return;
  const eu=meuId(),mim=notifTransfParaMim(t),aceites=(r&&r.aceites)||[],esperam=(r&&r.aguardam)||[];
  aceites.forEach(hid=>{
    const p=prop(hid),c=CW.cargos&&CW.cargos[hid];
    if(c&&c.dono)c.criador=mim;
    if(!p)return;
    if(mim){delete p._sharedFrom;delete p._ownerUserId}
    else{p._sharedFrom=notifTransfNome(t.to);p._ownerUserId=t.to.id}
  });
  t.houses=(t.houses||[]).filter(h=>h&&esperam.some(a=>a.houseId===h.id));
  t.houses.forEach(h=>{
    if(!h.euAceitei)h.aceitaram=(h.aceitaram||[]).concat([{id:eu,name:nomeUtilizador(eu)}]);
    h.euAceitei=true;h.faltam=esperam.find(a=>a.houseId===h.id).faltam||[];
  });
  t.porResponder=false;
  if(!t.houses.length)notifTransfSaiu(ts,lote);
}
/* Uma resposta a um pedido para transferir o controlo, ao servidor, com a guarda do toque repetido:
   enquanto o do mesmo lote não responde, outro não sai. Sem a nuvem
   carregada, diz-o.
   Recebe: lote — o id do pedido; fn — o nome da função do CW
   ('aceitarTransferencia', 'recusarTransferencia', 'cancelarTransferencia').
   Devolve: a promessa da resposta, ou null quando não saiu. */
function notifTransfPedido(lote,fn){
  if(!lote||_trfEmCurso[lote])return null;
  const f=window.CW&&CW[fn];
  if(typeof f!=='function'){toast('Sem ligação ao servidor: tenta outra vez.');return null}
  _trfEmCurso[lote]=1;
  const fim=()=>{delete _trfEmCurso[lote]};
  return Promise.resolve(f(lote)).then(r=>{fim();return r},e=>{fim();throw e});
}
/* O aviso de aceitar, pelo que o servidor diz de cada casa: as que passaram
   agora («Aceitaste: passas a gerir T2 Benfica.», ou «Aceitaste: Bruno
   passou a gerir T2 Benfica.» quando o controlo vai para outro), as que
   esperam pelos outros comproprietários («T2 Benfica fica à espera de
   Carlos.») e as que ficaram de fora, e porquê (quem pediu já não a
   controla, já não sou comproprietário, foi apagada).
   Recebe: ok — os nomes das casas que passaram; falhas — [{nome, erro}];
   para (opcional) — o nome de quem recebe, quando não sou eu; aguardam
   (opcional) — [{nome, faltam: [nomes]}].
   Devolve: o texto do aviso. */
function notifTransfAvisoAceite(ok,falhas,para,aguardam){
  const partes=[],esp=aguardam||[];
  const casas=ok.length===1?ok[0]:ok.length+' imóveis';
  if(ok.length)partes.push(para?'Aceitaste: '+para+' passou a gerir '+casas+'.':'Aceitaste: passas a gerir '+casas+'.');
  else if(esp.length)partes.push('Aceitaste.');
  else partes.push(para?'O controlo de nenhum imóvel mudou.':'Não passaste a gerir nenhum imóvel.');
  if(esp.length)partes.push(esp.map((a,i)=>(i?a.nome+', de ':a.nome+' fica à espera de ')+(a.faltam.length?listaE(a.faltam):'quem falta')).join('; ')+'.');
  if(falhas.length){
    const nomes=falhas.map(f=>'«'+f.nome+'»').join(', ');
    partes.push(nomes+(falhas.length===1?' ficou de fora: ':' ficaram de fora: ')+String(falhas[0].erro||'o pedido já não valia').replace(/\.?\s*$/,'.'));
  }
  return partes.join(' ');
}
/* Aceitar um pedido para transferir o controlo (CW.aceitarTransferencia): fecha
   a folha e o sino, e só com a resposta diz o que passou, o que espera por
   quem e o que ficou de fora (notifTransfAvisoAceite); o pedido que espera
   pelos outros passa logo para «À espera dos outros» (notifTransfAceitei), e
   o estado lê-se por trás. Um erro diz a frase do servidor e relê na mesma (o pedido pode
   ter mudado).
   Recebe: lote — o id do pedido.
   Devolve: a promessa (ou nada, quando não saiu). */
function notifTransfAceitar(lote){
  const t=notifTransfRecebidas().find(x=>x.lote===lote),casas=(t&&t.houses)||[];
  const nomeDe=id=>{const h=casas.find(x=>x&&x.id===id);return String((h&&h.name)||'').trim()||propName(id)||'Sem nome'};
  const para=t&&!notifTransfParaMim(t)?notifTransfNome(t.to):'';
  const p=notifTransfPedido(lote,'aceitarTransferencia');if(!p)return;
  notifTransfFechar();
  return p.then(r=>{
    const falhas=((r&&r.falhadas)||[]).map(f=>({nome:nomeDe(f&&f.houseId),erro:f&&f.error}));
    const aguardam=((r&&r.aguardam)||[]).filter(Boolean).map(a=>({nome:nomeDe(a.houseId),faltam:notifTransfGente(a.faltam)}));
    toast(notifTransfAvisoAceite(((r&&r.aceites)||[]).map(nomeDe),falhas,para,aguardam),falhas.length||aguardam.length?{ms:7000}:undefined);
    return ts=>notifTransfAceitei(ts,lote,r);
  },e=>{avisoComAjuda((e&&e.message)||'Não deu para aceitar. Tenta outra vez.','controlo-responder',{erro:e})}).then(notifTransfReler);
}
/* Recusar um pedido para transferir o controlo (CW.recusarTransferencia), sem
   perguntar — quem pediu pode voltar a pedir, como nos outros pedidos. O
   pedido cai nas casas de que sou comproprietário, e o servidor avisa quem
   pediu e os outros comproprietários.
   Recebe: lote — o id do pedido.
   Devolve: a promessa (ou nada, quando não saiu). */
function notifTransfRecusar(lote){
  const p=notifTransfPedido(lote,'recusarTransferencia');if(!p)return;
  notifTransfFechar();
  return p.then(()=>{toast('Recusaste o pedido: nada muda. Quem pediu e os outros comproprietários são avisados.');return ts=>notifTransfSaiu(ts,lote)},
    e=>{avisoComAjuda((e&&e.message)||'Não deu para recusar. Tenta outra vez.','controlo-responder',{erro:e})}).then(notifTransfReler);
}
/* Cancelar um pedido para transferir o controlo que fiz (CW.cancelarTransferencia):
   do sino e da ficha do imóvel. Cancela o pedido todo (todas as casas que
   ele leva) e não pergunta: não muda nada, e pode-se voltar a pedir. A
   ficha fica aberta e repinta-se sem o pendente.
   Recebe: lote — o id do pedido.
   Devolve: a promessa (ou nada, quando não saiu). */
function notifTransfCancelar(lote){
  const p=notifTransfPedido(lote,'cancelarTransferencia');if(!p)return;
  return p.then(()=>{toast('Cancelaste o pedido.');return ts=>notifTransfSaiu(ts,lote)},e=>{avisoComAjuda((e&&e.message)||'Não deu para cancelar. Tenta outra vez.','controlo-responder',{erro:e})}).then(notifTransfReler);
}

/* A atividade dos outros: registos de casas partilhadas escritos por outra
   pessoa depois da última leitura. O autor vem do servidor (_author) e só
   existe em registos com casa; o que eu próprio escrevi nunca entra.
   Um movimento de vários imóveis (um lote, app/movimento.js) vive partido
   numa parte por imóvel, e cada parte é um registo com autor: conta-se uma
   vez só, pelo lote.id — com o título do lote e, em vez de um imóvel, o
   grupo ou «Todos os imóveis» e quantos são; a hora é a da parte mais nova.
   Recebe: desde (opcional) — marca temporal em ms; por omissão, a última
   leitura guardada nas definições (0 se nunca houve).
   Devolve: lista de {tipo, chave, titulo, sub, at, ir…} por ordem do mais
   recente, sem as já tocadas, no máximo 40. */
function notifPartilha(desde){
  const lida=notifLida(0);
  return notifPartilhaLinhas(notifMarca(desde)).filter(n=>!lida(n)).slice(0,40);
}
/* As linhas da atividade dos outros mais novas do que uma hora, lidas ou não:
   as do notifPartilha e as que o sino guarda em «Já lidas».
   Recebe: marca — a hora em ms.
   Devolve: a lista, por ordem do mais recente; cada linha leva a chave dela
   (notifLer) e o id do registo que abre (notifAbrir). */
function notifPartilhaLinhas(marca){
  const meu=(window.CW&&CW.user&&CW.user.id)||'';
  const out=[];
  const lotes={};   // lote.id → a linha dele em out
  const quando=notifQuando;
  const poe=(tipo,rotulo,nome,x,ir)=>{
    if(!x._author||x._author===meu)return;
    const at=Number(x._atServidor||0);
    if(at<=marca)return;
    const lote=x.lote&&x.lote.id?x.lote:null;
    if(lote&&lotes[lote.id]){
      // outra parte do mesmo lote: a linha fica uma, com a hora da parte mais nova
      const l=lotes[lote.id];
      if(at>l.at){l.at=at;l.chave=notifChave('lote',lote.id,at);l.sub=notifNome(x._author)+' · '+l.casa+' · '+quando(at)}
      return;
    }
    let casa=x.propertyId?propName(x.propertyId):(x.tx&&x.tx.propertyId?propName(x.tx.propertyId):'');
    if(lote){
      // o alvo do lote: 'todos', ou 'g:<id>' de um grupo (que pode já não estar na base)
      const n=Number(lote.n)||1,g=String(lote.alvo||'').indexOf('g:')===0?grp(String(lote.alvo).slice(2)):null;
      const alvo=lote.alvo==='todos'?'Todos os imóveis':(g&&g.name)||'';
      casa=(alvo?alvo+' · ':'')+n+(n===1?' imóvel':' imóveis');
    }
    const linha={tipo,at,ir,casa,rid:x.id,chave:lote?notifChave('lote',lote.id,at):notifChave(tipo,x.id,at),quemId:x._author,titulo:rotulo+(nome?' — '+nome:''),
      sub:notifNome(x._author)+(casa?' · '+casa:'')+' · '+quando(at)};
    if(lote)lotes[lote.id]=linha;
    out.push(linha);
  };
  /* cada linha é de um serviço: com ele desligado nesta conta não há registos
     dele (o servidor não os manda), e mesmo que sobrasse algum no aparelho não
     se oferece um toque para um separador que não abre */
  if(servicoLigado('transactions'))(db.transactions||[]).forEach(t=>poe('mov','Movimento',t.label||t.category||'',t,"go('transactions')"));
  if(servicoLigado('recurring'))(db.recurring||[]).forEach(r=>poe('rec','Planeado',r.name||'',r,"go('recurring')"));
  if(servicoLigado('contracts'))(db.contracts||[]).forEach(c=>poe('ct','Contrato',c.name||'',c,"go('contracts')"));
  if(servicoLigado('visits'))(db.visits||[]).forEach(v=>poe('vis','Visita',v.nomes||'',v,"go('visits')"));
  if(servicoLigado('tenants'))(db.tenants||[]).forEach(t=>poe('pes','Ficha de inquilino',t.name||'',t,"go('tenants')"));
  return out.sort((a,b)=>b.at-a.at);
}

/* A marca de leitura da atividade (a partilhada e as saídas): o que for
   mais novo do que ela está por ler. Na primeira vez, a contagem começa
   AGORA — sem isto, o primeiro sino despejava o histórico inteiro das casas
   partilhadas —, e a marca grava-se (sincroniza com os outros aparelhos).
   Na vista da equipa (leitura.js) não se grava nada.
   Recebe: desde (opcional) — marca temporal em ms, que manda sobre a guardada.
   Devolve: a marca em ms (número; 0 se nunca houve e não se pôde pôr). */
function notifMarca(desde){
  if(desde!=null)return Number(desde)||0;
  if(db.settings.notifLidoAte==null&&window.CW_LEITURA)return Date.now();
  if(db.settings.notifLidoAte==null){db.settings.notifLidoAte=Date.now();save()}
  return Number((db.settings||{}).notifLidoAte||0);
}

/* As atualizações lidas uma a uma (notifLer): {chave: 1} em
   db.settings.notifLidos. A chave de um aviso das casas é o id dele; a de
   outra atualização leva a hora (notifChave), e uma linha de várias é uma
   chave só, com o intervalo (notifJuntar). É um objeto e não uma lista pela razão das
   apresentações (cloud/apresentacao.js:APR_CHAVE): a fusão a três das
   definições junta-o chave a chave (nucleo.js:fundirTres), e dois aparelhos
   que leem avisos diferentes ficam com os dois — numa lista, o último a
   chegar levava a sua.
   Devolve: o objeto (vazio sem nenhum, ou com um valor que não é objeto). */
function notifLidos(){
  const v=db.settings&&db.settings.notifLidos;
  return v&&typeof v==='object'&&!Array.isArray(v)?v:{};
}

/* A chave de uma atualização: o tipo, o id e a hora. Com a hora, um registo
   mudado outra vez volta a ser novo.
   Recebe: tipo; id — o do registo, do lote ou da linha do servidor; at — ms.
   Devolve: o texto. */
function notifChave(tipo,id,at){return tipo+':'+id+'@'+at}
/* O teste de lida, com as chaves de agora já abertas: até à marca, tocada, ou
   dentro do intervalo de uma linha de várias que se tocou.
   Recebe: marca — a marca de leitura em ms (0 para só contar os toques).
   Devolve: uma função que recebe a linha e devolve true quando já se leu. */
function notifLida(marca){
  const lidos=notifLidos(),faixas=Object.keys(lidos).map(k=>/^g:(.+)@(\d+)-(\d+)$/.exec(k)).filter(Boolean);
  return n=>n.lida===true||n.at<=marca||!!lidos[n.chave]||faixas.some(f=>f[1]===notifJunta(n)&&n.at>=Number(f[2])&&n.at<=Number(f[3]));
}

/* Lê um aviso das casas só, ao tocá-lo no sino ou no cartão da Visão geral.
   Recebe: id — o id do aviso (o de CW.state.departures).
   Devolve: nada. */
function notifLerAviso(id){notifLer(id==null?'':String(id))}

/* Lê uma atualização só, ao tocá-la: a chave dela vai para
   db.settings.notifLidos e sincroniza com as definições. Não mexe na marca
   temporal (notifLidoAte): pô-la até esta calava as mais novas que ainda não
   se viram. Ficam só as chaves que ainda servem: as dos avisos que o servidor
   ainda manda (CW.state.departures, os dos últimos 90 dias; sem a lista dele,
   não poda), e as que levam a hora enquanto são mais novas do que a marca e do
   que os 90 dias. Sem a poda, crescia para sempre. Depois repinta. Na vista da
   equipa (leitura.js) não faz nada.
   Recebe: k — a chave (notifChave, o id de um aviso, ou a de várias).
   Devolve: nada. */
function notifLer(k){
  if(!k||window.CW_LEITURA)return;
  const st=window.CW&&CW.state,lista=st&&Array.isArray(st.departures)?st.departures:null;
  const v=Object.assign({},notifLidos());v[k]=1;
  const ha={};(lista||[]).forEach(d=>{if(d&&d.id!=null)ha[String(d.id)]=1});
  const desde=Math.max(Number(db.settings.notifLidoAte)||0,Date.now()-NOTIF_DIAS*86400000);
  Object.keys(v).forEach(x=>{
    if(x===k)return;
    const h=/@(?:\d+-)?(\d+)$/.exec(x);
    if(h?Number(h[1])<=desde:!!lista&&!ha[x])delete v[x];
  });
  db.settings.notifLidos=v;
  save();render();
}

/* A hora de uma linha do sino, como as da atividade: «22/10, 14:30».
   Recebe: at — marca temporal em ms.
   Devolve: o texto da data e da hora. */
function notifQuando(at){
  return new Date(at).toLocaleDateString('pt-PT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
}

/* Quem saiu das casas que ficam comigo: um colaborador que deixou de
   colaborar num imóvel meu (kind 'colab.sair', só me chega a mim, o dono)
   ou um comproprietário que deixou de o ser num imóvel que partilho
   (kind 'casa.sair', chega a todos os que ficam). Vêm do servidor em
   CW.state.departures (os dos últimos 90 dias, worker/src/rotas/estado.js),
   com o nome da casa e o de quem saiu escritos no momento. Só os mais novos
   do que a marca de leitura, como a atividade: o «Marcar tudo como lido»
   cala-os também. Com os Colaboradores desligados nesta conta, as saídas de
   colaboradores não entram (o servidor já não as manda; se sobrar alguma no
   aparelho, não se mostra um aviso de um serviço que não está). O toque abre
   a ficha do imóvel se ele ainda estiver na base e os Imóveis ligados (o
   propView é desse serviço; a app carrega-o sempre, e por isso a guarda é o
   servicoLigado e não um typeof); sem isso a linha não leva a lado nenhum
   (ir vazio). Um aviso que já se tocou (notifLerAviso, o id em
   db.settings.notifLidos) está lido e não entra, mesmo mais novo do que a
   marca.

   Os avisos dos pedidos para transferir o controlo chegam pelo mesmo caminho e
   leem-se da mesma maneira, uma frase que já diz quem (notifFraseDoAviso):
   a quem pediu, que o controlo passou; a quem pediu e aos outros
   comproprietários, que alguém recusou e o pedido caiu; aos comproprietários,
   que quem pediu cancelou; aos outros comproprietários, quem passou a gerir
   o imóvel; e aos colaboradores de quem o geria, quem os passa a gerir, com
   o mesmo cargo. O pedido em si ('transf.pedido') não é uma linha da atividade:
   enquanto está pendente já é um pedido por responder (notifPedidos), e
   contava duas vezes no crachá; depois disso, o aviso de como acabou diz o
   resto.
   Recebe: desde (opcional) — marca temporal em ms; por omissão, a última
   leitura guardada nas definições.
   Devolve: lista de {tipo:'saida', id, chave, kind, titulo, sub, quem, at, ir,
   toca} por ordem do mais recente. */
function notifSaidas(desde){
  const st=window.CW&&CW.state;
  if(!(st&&Array.isArray(st.departures)&&st.departures.length))return [];
  const lida=notifLida(0);
  return notifSaidasLinhas(notifMarca(desde)).filter(n=>!lida(n));
}
/* As linhas dos avisos das casas mais novas do que uma hora, lidas ou não
   (notifSaidas diz o que são).
   Recebe: marca — a hora em ms.
   Devolve: a lista, por ordem do mais recente. */
function notifSaidasLinhas(marca){
  const st=window.CW&&CW.state;
  const lista=st&&Array.isArray(st.departures)?st.departures:[];
  const meu=(window.CW&&CW.user&&CW.user.id)||'';
  const colab=servicoLigado('colaboradores');
  const out=[];
  lista.forEach(d=>{
    if(!d||(d.kind==='colab.sair'&&!colab))return;
    if(meu&&d.actorId===meu)return;   // a minha própria saída não é aviso para mim
    const at=typeof d.at==='number'?d.at:(Number(d.at)||Date.parse(d.at)||0);
    if(!(at>marca))return;
    const f=notifFraseDoAviso(d);if(!f)return;
    const abre=!!d.houseId&&servicoLigado('properties')&&!!prop(d.houseId);
    out.push({tipo:'saida',id:String(d.id||''),chave:String(d.id||''),hid:abre?d.houseId:'',kind:d.kind,titulo:f.titulo,sub:notifQuando(at),quem:f.quem,quemId:d.actorId||'',at,
      // o toque lê o aviso antes de abrir a ficha, no sino e no cartão da Visão geral (painel-geral.js:atividadeCard)
      ir:abre?(d.id!=null?`notifLerAviso('${jsq(String(d.id))}');`:'')+`propView('${jsq(d.houseId)}')`:'',toca:'camada'});
  });
  return out.sort((a,b)=>b.at-a.at);
}
/* A frase de um aviso das casas (CW.state.departures), já com quem:
   «Rui deixou de colaborar em T2 Benfica.», «Rui deixou de ser
   comproprietário de T2 Benfica.», «Todos aceitaram: Rui passou a gerir T2
   Benfica.» (a quem pediu, quando o último aceita; o ator é quem recebeu
   o controlo), «Rui recusou o pedido para transferir o controlo de …» (a quem
   pediu e aos outros comproprietários: o pedido caiu nessa casa), «Rita
   cancelou o pedido para transferir o controlo de …» (aos comproprietários,
   recebam ou não), «Rui passou a gerir … na app.» (aos outros
   comproprietários) e «Rui passou a gerir …: continuas com o mesmo cargo.»
   ('colab.novo_dono', aos colaboradores de quem o geria). Nos dois últimos
   o ator é quem recebeu o controlo. Quando um dono sai (D6, N021) — saiu do
   imóvel, a ligação ou a partilha deixou de lho dar ('casa.sair'), ou apagou
   a conta ('casa.sair_conta') —, a frase diz o dia e que a quota que tinha
   passou para quem fica desse dia em diante (notifQuotaPassou). Quando o
   criador apaga o imóvel ('casa.apagada') ou a conta com ele
   ('casa.apagada_conta', N067), diz que o imóvel saiu da lista e da
   Declaração. Um kind que a app não conhece — e o 'transf.pedido', que é um
   pedido por responder (notifPedidos) — não tem frase.
   Quem recebe um imóvel pela ligação ('casa.partilhada', KAN-382) lê quem o
   partilhou.
   Recebe: d — o aviso ({kind, houseId, houseName, actorId, actorName, at}).
   Devolve: {titulo, quem} (texto, por escapar; quem dá as iniciais do
   avatar), ou null. */
function notifFraseDoAviso(d){
  const nome=String((d&&d.actorName)||'').trim(),quem=nome||'Alguém';
  const casa=String((d&&d.houseName)||'').trim()||propName(d&&d.houseId)||'um imóvel';
  /* quem apagou a conta já não tem nome (o servidor tira-o com ela): diz-se o papel */
  const dono=nome||'Um comproprietário',criador=nome||'Quem criou '+casa;
  const saiu='saiu da tua lista e do teu IRS na app, também nos meses de antes.';
  switch(d&&d.kind){
    case 'colab.sair':return {titulo:quem+' deixou de colaborar em '+casa+'.',quem};
    case 'casa.partilhada':return {titulo:quem+' partilhou '+casa+' contigo: passas a ver e a gerir os contratos, os movimentos e as pessoas.',quem};
    case 'casa.sair':return {titulo:dono+' saiu de '+casa+notifNoDia(d)+': '+notifQuotaPassou(d),quem};
    case 'casa.sair_conta':return {titulo:dono+' apagou a conta e saiu de '+casa+notifNoDia(d)+': '+notifQuotaPassou(d),quem};
    case 'casa.apagada':return {titulo:nome?nome+' apagou '+casa+': o imóvel '+saiu:criador+' apagou o imóvel: '+saiu,quem};
    case 'casa.apagada_conta':return {titulo:nome?nome+' apagou a conta, e '+casa+' foi com ela: o imóvel '+saiu:'Quem criou '+casa+' apagou a conta, e o imóvel foi com ela: '+saiu,quem};
    case 'transf.aceite':return {titulo:'Todos aceitaram: '+quem+' passou a gerir '+casa+'.',quem};
    case 'transf.recusada':return {titulo:quem+' recusou o pedido para transferir o controlo de '+casa+'.',quem};
    case 'transf.cancelada':return {titulo:quem+' cancelou o pedido para transferir o controlo de '+casa+'.',quem};
    case 'casa.novo_dono':return {titulo:quem+' passou a gerir '+casa+' na app.',quem};
    case 'colab.novo_dono':return {titulo:quem+' passou a gerir '+casa+': continuas com o mesmo cargo.',quem};
  }
  return null;
}

/* « a 10/07/2026», o dia de um aviso das casas: o de Lisboa, que é o dia em
   que o servidor fechou o período das quotas (worker/src/lib/acesso.js:diaEmLisboa),
   seja qual for o fuso do aparelho.
   Recebe: d — o aviso ({at}: ms de época).
   Devolve: o texto, com o espaço à frente; '' sem hora. */
function notifNoDia(d){
  const at=Number(d&&d.at);if(!(at>0))return '';
  return ' a '+new Intl.DateTimeFormat('pt-PT',{timeZone:'Europe/Lisbon',day:'2-digit',month:'2-digit',year:'numeric'}).format(at);
}
/* Para quem passou a quota de quem saiu (D6, N021): para mim, e para os
   outros donos se o imóvel ainda os tem — desse dia em diante, nunca para
   trás. Sem o imóvel na base, para os donos que ficaram.
   Recebe: d — o aviso ({houseId}).
   Devolve: a frase (texto, com o ponto final). */
function notifQuotaPassou(d){
  const p=d&&d.houseId?prop(d.houseId):null,eu=meuId();
  if(!p)return 'a quota que tinha passou para os donos que ficaram, desse dia em diante.';
  const outros=(p.ownerIds||[]).filter(u=>u&&u!==eu&&u!==(d&&d.actorId));
  return 'a quota que tinha passou para ti'+(outros.length?' e para os outros donos':'')+', desse dia em diante.';
}
/* A atividade do sino: a dos outros nas casas partilhadas (notifPartilha) e
   quem saiu delas (notifSaidas), juntas e pela hora — é uma secção só no
   «Pede atenção» e um cartão só no painel geral, com a mesma marca de leitura.
   Recebe: desde (opcional) — como o notifPartilha.
   Devolve: lista das linhas das duas, do mais recente, no máximo 40. */
function notifAtividade(desde){
  return notifPartilha(desde).concat(notifSaidas(desde)).sort((a,b)=>b.at-a.at).slice(0,40);
}

/* ---- as atualizações que vêm do servidor (KAN-381) ---- */

/* O que se diz de cada parte da ficha de um imóvel que alguém mudou
   (worker/src/lib/notificacoes.js:PARTES_DA_CASA), e o de cada tipo de registo
   apagado: um, vários e o serviço dele. */
const NOTIF_PARTES={creditos:'os créditos',fotos:'as fotografias',valores:'os valores',fixas:'as despesas fixas',tarefas:'as tarefas',
  notas:'as notas',anuncio:'o anúncio',quartos:'os quartos',dados:'os dados'};
const NOTIF_APAGADOS={tx:['um movimento','movimentos','transactions'],rec:['um planeado','planeados','recurring'],
  contract:['um contrato','contratos','contracts'],visit:['uma visita','visitas','visits'],tenant:['uma ficha de inquilino','fichas de inquilinos','tenants']};
/* O que a equipa fez na conta, pelas ações do rasto. */
const NOTIF_DA_EQUIPA={'conta.ver':'A equipa viu a tua conta, com a tua autorização.','conta.email.feito':'A equipa mudou o email da tua conta.',
  'conta.password.feito':'A equipa mudou a palavra-passe da tua conta.','conta.sessoes.feito':'A equipa terminou as sessões da tua conta em todos os aparelhos.',
  'conta.desligar-google.feito':'A equipa desligou o Google da tua conta.','conta.reativar.feito':'A equipa reativou a tua conta.',
  'conta.servico.ligar.feito':'A equipa ligou um separador na tua conta.','conta.servico.desligar.feito':'A equipa desligou um separador na tua conta.'};

/* A frase de uma atualização do servidor. As dos imóveis precisam do imóvel
   na base e do serviço dele, e as dos grupos, dos cargos e das ligações dos
   Colaboradores.
   Recebe: n — a linha de CW.state.notificacoes ({tipo, quem, houseId, groupId,
   parte, n}); quem — o nome de quem fez.
   Devolve: a frase (texto, por escapar), ou '' quando não se mostra: um tipo
   que esta versão não conhece, ou de um serviço desligado. */
function notifFraseDaNovidade(n,quem){
  const p=n.houseId?prop(n.houseId):null,casa=p?p.name||'um imóvel':'um imóvel';
  const g=n.groupId?grp(n.groupId):null,grupo=g&&g.name?'o grupo «'+g.name+'»':'um grupo partilhado',doGrupo=grupo.replace(/^o /,'do ').replace(/^um /,'de um ');
  if(NOTIF_DA_EQUIPA[n.tipo])return NOTIF_DA_EQUIPA[n.tipo];
  if(n.tipo.indexOf('casa.')===0||n.tipo.indexOf('quotas.')===0){
    if(!p||!servicoLigado('properties'))return '';
    if(n.tipo==='quotas.aprovar')return quem+' confirmou as novas quotas de '+casa+'.';
    if(n.tipo==='quotas.recusar')return quem+' recusou as novas quotas de '+casa+'.';
    if(n.tipo==='casa.editar'&&NOTIF_PARTES[n.parte])return n.parte==='creditos'&&!servicoLigado('credits')?'':quem+' alterou '+NOTIF_PARTES[n.parte]+' de '+casa+'.';
    const a=n.tipo==='casa.apagar'&&NOTIF_APAGADOS[n.parte];
    return a&&servicoLigado(a[2])?quem+' apagou '+(n.n>1?n.n+' '+a[1]:a[0])+' em '+casa+'.':'';
  }
  if(!servicoLigado('colaboradores'))return '';
  switch(n.tipo){
    case 'grupo.entrar':return quem+' entrou n'+grupo+'.';
    case 'grupo.sair':return quem+' saiu '+doGrupo+'.';
    case 'grupo.renomear':return quem+' mudou o nome '+doGrupo+'.';
    case 'grupo.imoveis':return quem+' mudou os imóveis '+doGrupo+'.';
    case 'grupo.remover-imovel':return quem+' removeu '+casa+' '+doGrupo+'.';
    case 'grupo.remover':return quem+' removeu-te de um grupo partilhado.';
    case 'grupo.pedido.aceitar':return quem+' aceitou o teu pedido para entrar n'+grupo+'.';
    case 'grupo.pedido.recusar':return quem+' recusou o teu pedido para entrar num grupo partilhado.';
    case 'partilha.pedido.aceitar':return quem+' aceitou o teu pedido para partilhar '+casa+'.';
    case 'partilha.pedido.recusar':return quem+' recusou o teu pedido para partilhar '+casa+'.';
    case 'ligacao.aceitar':return quem+' aceitou o teu convite: as contas estão ligadas.';
    case 'colab.entrar':return quem+' aceitou o teu convite e passou a colaborar contigo.';
    case 'colab.cargo':return quem+' mudou o teu cargo ou os imóveis em que colaboras.';
    case 'colab.remover':return quem+' removeu-te dos colaboradores.';
  }
  return '';
}

/* Uma notificação do telemóvel, como linha do sino. O pedido da equipa para
   ver a conta é uma coisa só: enquanto espera pela resposta é um pedido
   (notifPedidos) e não aparece aqui, e depois de respondido já está lido. Sem
   a leitura da autorização (cloud/ajuda.js:CW.autorizacao) ainda não se sabe,
   e espera-se por ela.
   Recebe: n — a linha do servidor ({tipo, titulo, texto, ligacao, at}).
   Devolve: {titulo, sub, pedido, lida}, ou null quando não se mostra. */
function notifDoTelemovel(n){
  const m=/^\/\?pedido=([^&#]+)$/.exec(String(n.ligacao||''));
  const out={titulo:n.titulo,sub:n.texto?n.texto+' · '+notifQuando(n.at):notifQuando(n.at),pedido:'',lida:false};
  if(m)try{out.pedido=decodeURIComponent(m[1])}catch(e){}
  if(n.tipo!=='equipa.pedir')return out;
  const ps=window.CW&&CW.autorizacao&&CW.autorizacao.pedidos;
  if(!ps||typeof CW.pedidosDaEquipa!=='function'||CW.pedidosDaEquipa().some(p=>p.pedidoId===out.pedido))return null;
  const a=Object.prototype.hasOwnProperty.call(ps,out.pedido)?ps[out.pedido]:null;
  out.titulo='A equipa pediu para ver a tua conta.';
  out.lida=!!a&&(!!a.aceiteAt||a.estado==='em-vigor'||a.estado==='recusada');
  out.sub=notifQuando(n.at);
  return out;
}

/* As atualizações que o servidor manda (CW.state.notificacoes,
   worker/src/lib/notificacoes.js) e o perfil de quem partilha imóveis comigo
   (CW.state.profiles, só o de quem o vejo inteiro), mais novas do que uma
   hora. As minhas nunca entram.
   Recebe: marca — a hora em ms.
   Devolve: lista de {tipo, chave, titulo, sub, quem, quemId, at…}. */
function notifNovidades(marca){
  const st=window.CW&&CW.state,meu=meuId(),out=[];
  (st&&Array.isArray(st.notificacoes)?st.notificacoes:[]).forEach(n=>{
    const at=Number(n&&n.at)||0;
    if(!(at>marca)||!n.tipo||(n.quem&&n.quem===meu))return;
    const base={tipo:n.tipo,at,chave:notifChave('s',n.id,at),hid:n.houseId||'',gid:n.groupId||'',parte:n.parte||'',n:Number(n.n)||1,quemId:n.quem||''};
    if(n.titulo){const t=notifDoTelemovel(n);if(t)out.push(Object.assign(base,t,{quem:'Rendorium'}));return}
    const quem=n.quem?notifNome(n.quem)||'Alguém':'Rendorium',titulo=notifFraseDaNovidade(n,quem);
    if(titulo)out.push(Object.assign(base,{titulo,sub:notifQuando(at),quem}));
  });
  if(servicoLigado('owners'))(st&&Array.isArray(st.profiles)?st.profiles:[]).forEach(p=>{
    const at=Number(p&&p.updatedAt)||0;
    if(!(at>marca)||p.userId===meu)return;
    const quem=notifNome(p.userId)||'Alguém';
    out.push({tipo:'perfil',at,chave:notifChave('perfil',p.userId,at),titulo:quem+' atualizou o perfil.',sub:notifQuando(at),quem,quemId:p.userId});
  });
  return out;
}

/* Com que é que uma linha se junta: o tipo (e o que se apagou) e quem fez.
   Recebe: n — a linha.
   Devolve: o texto, ou '' quando é sempre uma linha só dela. */
function notifJunta(n){
  const t=n.tipo==='casa.apagar'?n.tipo+'.'+n.parte:n.tipo;
  return NOTIF_VARIAS[t]||n.tipo==='casa.apagar'||n.tipo==='casa.editar'?t+':'+(n.quemId||''):'';
}
/* Junta o repetido (NOTIF_JUNTA_MIN): 30 movimentos importados de uma vez são
   uma linha, que diz quantos, de quem e onde.
   Recebe: linhas — do mais recente para trás, todas novas ou todas lidas.
   Devolve: a lista com as juntas no lugar da mais recente; uma linha de várias
   leva varias (quantas) e a chave do intervalo delas. */
function notifJuntar(linhas){
  const abertos={},grupos=[];
  linhas.forEach(n=>{
    const k=notifJunta(n),g=k&&abertos[k];
    if(g&&g[g.length-1].at-n.at<=NOTIF_JUNTA_MS){g.push(n);return}
    const novo=[n];if(k)abertos[k]=novo;grupos.push(novo);
  });
  return grupos.reduce((out,g)=>out.concat(g.length<NOTIF_JUNTA_MIN?g:[notifVarias(g)]),[]).sort((a,b)=>b.at-a.at);
}
/* A linha de várias atualizações iguais.
   Recebe: g — as linhas, da mais recente para trás.
   Devolve: a linha. */
function notifVarias(g){
  const p=g[0],casas=[...new Set(g.map(n=>n.hid||n.casa).filter(Boolean))],um=casas.length===1;
  const chave='g:'+notifJunta(p)+'@'+g[g.length-1].at+'-'+p.at;
  const out=Object.assign({},p,{varias:g.length,chave,hid:um?p.hid||'':'',sub:notifQuando(p.at)});
  const onde=um?(p.hid?propName(p.hid):p.casa):casas.length?casas.length+' imóveis':'';
  if(NOTIF_VARIAS[p.tipo]){
    out.titulo=g.length+' '+NOTIF_VARIAS[p.tipo][0];
    out.sub=notifNome(p.quemId)+(onde?' · '+onde:'')+' · '+notifQuando(p.at);
  }else if(p.tipo==='casa.editar'){
    // num imóvel só, diz as partes; com mais de quatro, a frase não se lia
    const partes=[...new Set(g.map(n=>NOTIF_PARTES[n.parte]))];
    out.titulo=p.quem+' alterou '+(!um?'as fichas de ':partes.length>4?'a ficha de ':listaE(partes)+' de ')+onde+'.';
  }
  else out.titulo=p.quem+' apagou '+g.reduce((s,n)=>s+n.n,0)+' '+NOTIF_APAGADOS[p.parte][1]+' em '+onde+'.';
  return out;
}

/* Todas as atualizações mais novas do que uma hora, lidas ou não.
   Recebe: marca — a hora em ms.
   Devolve: a lista, da mais recente para trás. */
function notifTodas(marca){
  return notifPartilhaLinhas(marca).concat(notifSaidasLinhas(marca),notifNovidades(marca)).sort((a,b)=>b.at-a.at);
}
/* As atualizações por ler, juntas: as que contam no número do sino.
   Devolve: a lista, da mais recente para trás. */
function notifNovas(){
  const marca=notifMarca(),lida=notifLida(marca);
  return notifJuntar(notifTodas(marca).filter(n=>!lida(n)));
}
/* As atualizações já lidas dos últimos 90 dias, juntas.
   Devolve: a lista, da mais recente para trás. */
function notifJaLidas(){
  const lida=notifLida(notifMarca());
  return notifJuntar(notifTodas(Date.now()-NOTIF_DIAS*86400000).filter(lida));
}

/* A linha leva a algum lado? As que falam só da conta, e as de um acesso que
   já não tenho, dizem tudo na frase e não são um botão.
   Recebe: n — a linha.
   Devolve: true ou false. */
function notifTemDestino(n){
  if(n.tipo==='saida')return !!n.hid;
  if(NOTIF_DA_EQUIPA[n.tipo])return n.tipo==='conta.ver';
  if(n.titulo&&'pedido' in n)return !!n.pedido;
  return ['grupo.remover','grupo.pedido.recusar','colab.cargo','colab.remover'].indexOf(n.tipo)<0;
}
/* Abre o que uma linha diz: o registo, a ficha do imóvel, da pessoa ou do
   grupo; uma linha de várias abre o separador delas (ou o imóvel, se é um só).
   Recebe: n — a linha.
   Devolve: true se abriu; false quando já não existe. */
function notifAbrirLinha(n){
  const ha=(l,id)=>(l||[]).some(x=>x&&x.id===id),v=NOTIF_VARIAS[n.tipo];
  if(n.varias&&v){go(v[1]);return true}
  if(n.varias&&n.tipo==='casa.editar'&&!n.hid){go('properties');return true}
  if(n.pedido){notifContaVer(n.pedido);return true}
  switch(n.tipo){
    case 'mov':return servicoLigado('transactions')&&ha(db.transactions,n.rid)&&(txView(n.rid),true);
    case 'rec':return servicoLigado('recurring')&&ha(db.recurring,n.rid)&&(recView(n.rid),true);
    case 'ct':return servicoLigado('contracts')&&ha(db.contracts,n.rid)&&(ctView(n.rid),true);
    case 'vis':return servicoLigado('visits')&&ha(db.visits,n.rid)&&(visView(n.rid),true);
    case 'pes':return servicoLigado('tenants')&&ha(db.tenants,n.rid)&&(personView('tenant',n.rid),true);
    case 'perfil':return servicoLigado('owners')&&ha(db.owners,n.quemId)&&(personView('owner',n.quemId),true);
    case 'casa.apagar':return false;
    case 'conta.ver':abrirDefinicoes('ajuda');return true;
    case 'colab.entrar':go('colaboradores');return true;
    case 'ligacao.aceitar':go('owners');return true;
  }
  if(n.gid)return !!grp(n.gid)&&(groupModal('prop',n.gid),true);
  return servicoLigado('properties')&&!!prop(n.hid)&&(propView(n.hid),true);
}
/* Tocar numa atualização do sino: fica lida (só essa) e abre-se o registo
   dela. Se já não existe, diz-o e não abre nada.
   Recebe: chave — a chave da linha.
   Devolve: nada. */
function notifAbrir(chave){
  const n=notifNovas().concat(notifJaLidas()).find(x=>x.chave===chave);
  if(!n)return toast('Esta atualização já não existe.');
  if(!notifLida(notifMarca())(n))notifLer(chave);
  if(!notifAbrirLinha(n))toast(n.tipo==='casa.apagar'?'Já não há nada para abrir: foi apagado.':'Isto já não existe na tua conta.');
}

/* Quem fez o que uma linha da atividade diz, para as iniciais do avatar: o
   quem das saídas, ou o nome à cabeça do sub da atividade partilhada
   («Maria Costa · T2 Lisboa · …»).
   Recebe: n — uma linha do notifAtividade.
   Devolve: o nome (texto; '?' sem nenhum). */
function notifQuem(n){
  return (n&&n.quem)||String((n&&n.sub)||'').split(' · ')[0]||'?';
}

/* O que o sino conta: atrasados + atualizações por ler (notifNovas: um lote
   conta uma vez, e uma linha de várias também) + pedidos à espera de resposta (notifPedidos, com os convites de ligação). O
   que está só «por confirmar» ou é prazo
   informativo não incha o número — está no modal, mas o crachá é para o que
   muda decisões.
   Devolve: o número para o crachá do sino (inteiro). */
function notifConta(){
  return (servicoLigado('recurring')?recNEmAtraso(recLate()):0)+notifNovas().length+notifPedidos().length;
}

/* O sino do cabeçalho da vista geral, com o crachá quando há novidades. O
   nome é o da janela que abre, com a contagem (o canvas: «Pede atenção: 4
   por ver») — só com o crachá, o leitor de ecrã dizia «4, botão».
   Devolve: nada — pinta o botão #hdrBell conforme o separador e a contagem. */
function notifSino(){
  const b=document.getElementById('hdrBell');if(!b)return;
  if(tab!=='dashboard'){b.style.display='none';return}
  /* O crachá espera por saber (espera.js:sabemosOEstado): um número
     errado durante um segundo é pior do que nenhum. */
  const n=sabemosOEstado()?notifConta():0;
  const nome=n?'Pede atenção: '+n+' por ver':'Pede atenção';
  b.style.display='';
  b.title=nome;
  b.setAttribute('aria-label',nome);
  b.innerHTML=ic('bell',16)+(n?`<span class="cnt${cntNovo('sino',n)}" aria-hidden="true">${n>9?'9+':n}</span>`:'');
}

/* Aceitar um pedido de partilha, a partir do sino. Fecha o modal primeiro (o
   render() não fecha janelas, e o cartão ficava lá com os botões a repetir o
   pedido já respondido) e só depois pede à nuvem, se ela estiver carregada.
   Vive numa função com nome porque uma ação declarada não lê propriedades do
   window (`window.CW&&…` fica fora da gramática do eventos.js); faz
   exatamente o que o toque fazia, pela mesma ordem.
   Recebe: id — o id do pedido de partilha.
   Devolve: nada — fecha o modal e chama o CW.pedidoAceitar. */
function notifPedidoAceitar(id){
  closeModal();window.CW&&CW.pedidoAceitar&&CW.pedidoAceitar(id);
}

/* Recusar um pedido de partilha, a partir do sino. O par do notifPedidoAceitar,
   com a mesma ordem: fechar o modal e depois responder.
   Recebe: id — o id do pedido de partilha.
   Devolve: nada — fecha o modal e chama o CW.pedidoRecusar. */
function notifPedidoRecusar(id){
  closeModal();window.CW&&CW.pedidoRecusar&&CW.pedidoRecusar(id);
}

/* Aceitar um pedido para entrar num grupo meu, a partir do sino. O molde do
   notifPedidoAceitar: fecha o modal primeiro e só depois pede à nuvem, se
   ela estiver carregada (CW.grupoAceitarPedido vive em cloud/grupos.js, do
   serviço Colaboradores — sem ele, o toque só fecha o sino).
   Recebe: gid — o id do grupo; uid — o id de quem pediu.
   Devolve: nada — fecha o modal e chama o CW.grupoAceitarPedido. */
function notifGrupoAceitar(gid,uid){
  closeModal();window.CW&&CW.grupoAceitarPedido&&CW.grupoAceitarPedido(gid,uid);
}

/* Recusar um pedido para entrar num grupo meu, a partir do sino. O par do
   notifGrupoAceitar, com a mesma ordem: fechar o modal e depois responder.
   Recebe: gid — o id do grupo; uid — o id de quem pediu.
   Devolve: nada — fecha o modal e chama o CW.grupoRecusarPedido. */
function notifGrupoRecusar(gid,uid){
  closeModal();window.CW&&CW.grupoRecusarPedido&&CW.grupoRecusarPedido(gid,uid);
}

/* Aceitar um convite para ligar as contas, a partir do sino. O molde do
   notifPedidoAceitar: fecha o modal primeiro e só depois responde, pela
   mesma ação do cartão da Visão geral (CW.acceptConn).
   Recebe: cid — o id da ligação.
   Devolve: nada — fecha o modal e chama a nuvem. */
function notifLigacaoAceitar(cid){
  closeModal();window.CW&&CW.acceptConn&&CW.acceptConn(cid);
}
/* Recusar um convite para ligar as contas, a partir do sino: como o
   notifLigacaoAceitar, mas o convite sai sem ligar as contas (CW.delConn).
   Recebe: cid — o id da ligação.
   Devolve: nada — fecha o modal e chama a nuvem. */
function notifLigacaoRecusar(cid){
  closeModal();window.CW&&CW.delConn&&CW.delConn(cid,1);
}

/* o filtro do «Pede atenção» aberto: '' (tudo), 'confirmar', 'prazos', 'pedidos' ou 'atualizacoes' */
let _atencaoFiltro='';
/* quantas atualizações se veem na janela aberta (notifVerMais) */
let _notifVer=NOTIF_PARTE;
/* O «Pede atenção» (o canvas de 2026-10, M-Atencao): o sino abre um sítio
   só para o que muda decisões — os pedidos por responder, os movimentos por
   confirmar (os em atraso primeiro), os prazos legais e fiscais e as
   atualizações (o que os outros, a equipa e a app fizeram): as novas e, por
   baixo, as «Já lidas» dos últimos 90 dias. O que pede ação fica em cima e só
   sai quando está feito. Chips por cima filtram sem «Aplicar»; os
   por confirmar confirmam-se aqui mesmo (ou abrem para rever), os pedidos
   respondem-se aqui mesmo (os de transferir o controlo pelo «Ver», que diz o
   que muda antes do Aceitar), os de transferir o controlo que fiz esperam em «À
   espera de resposta», com quem falta e o Cancelar, os que já aceitei em «À
   espera dos outros», com quem falta e o «Ver», e cada prazo leva ao sítio dele. «Marcar tudo
   como lido» passa as atualizações novas para as lidas (a marca sincroniza);
   abrir a janela não marca nada.
   Recebe: filtro (opcional) — '', 'confirmar', 'prazos', 'pedidos' ou 'atualizacoes'.
   Devolve: nada — abre a janela (ou refaz a que está aberta, ao mudar de filtro). */
function notifModal(filtro){
  const f=typeof filtro==='string'?filtro:'',aberta=!!modalTop()&&modalTop().title==='Pede atenção';
  if(!aberta||f!==_atencaoFiltro)_notifVer=NOTIF_PARTE;
  _atencaoFiltro=f;
  const c=atencaoCorpo();
  if(aberta)return setModal('Pede atenção',c.corpo,c.pe);
  openModal('Pede atenção',c.corpo,c.pe);
}
/* «Ver mais»: mostra a parte seguinte das atualizações, sem sair do sítio, com
   o foco na primeira das que apareceram.
   Devolve: nada — refaz a janela aberta. */
function notifVerMais(){
  const top=modalTop();if(!top||top.title!=='Pede atenção')return;
  const alto=top.el.querySelector('.body').scrollTop,antes=_notifVer;
  _notifVer+=NOTIF_PARTE;
  notifModal(_atencaoFiltro);
  const corpo=top.el.querySelector('.body'),l=[...corpo.querySelectorAll('.atencao-linha>.avatar')].slice(antes).map(x=>x.parentNode).find(x=>x.tagName==='BUTTON');
  if(l)try{l.focus({preventScroll:true})}catch(e){}
  corpo.scrollTop=alto;
}
/* O corpo do «Pede atenção» e o rodapé (só com atualizações por ler).
   Devolve: {corpo, pe} — HTML. */
function atencaoCorpo(){
  /* os planeados são dos Planeados (servicoLigado); os prazos são da base e estão sempre */
  const rec=servicoLigado('recurring');
  const conf=(rec?recActive():[]).slice().sort((a,b)=>(servicoLigado('recurring')&&recIsLate(b)?1:0)-(servicoLigado('recurring')&&recIsLate(a)?1:0));
  const prazos=prazosAtivos();
  const novas=notifNovas(),lidas=notifJaLidas(),pedidos=notifPedidos();
  const f=_atencaoFiltro,ve=k=>!f||f===k;
  const chip=(k,rot,n)=>`<button type="button" class="chip${f===k?' on':''}" aria-pressed="${f===k}" data-toca="vista" data-click="notifModal('${k}')">${rot}${n!=null?' <span class="n">'+n+'</span>':''}</button>`;
  const chips=`<div class="chips-fila atencao-chips">${chip('','Tudo')}${chip('confirmar','Por confirmar',servicoLigado('recurring')?recNPorConfirmar(conf):conf.length)}${chip('prazos','Prazos',prazos.length)}${chip('pedidos','Pedidos',pedidos.length)}${chip('atualizacoes','Atualizações',novas.length)}</div>`;
  const cab=(titulo,extra)=>`<div class="atencao-cab"><h3>${titulo}</h3>${extra?'<span class="small">'+extra+'</span>':''}</div>`;
  /* um pedido responde-se aqui mesmo: a nuvem define CW.pedidoAceitar(id) e
     CW.pedidoRecusar(id) (partilha) e CW.grupoAceitarPedido(gid,uid) e
     CW.grupoRecusarPedido(gid,uid) (entrar num grupo meu), e os notif… de
     cima chamam-nas. A janela fecha-se primeiro — o render() não fecha
     janelas, e o cartão ficava lá com os botões a repetir o pedido já
     respondido */
  const pedido=n=>{
    /* o pedido da equipa para ver a conta responde-se no pedido de ajuda,
       com o motivo à frente e as regras (ajuda.js:blocoDaAutorizacao): o
       «Ver o pedido» leva lá (notifContaVer) */
    if(n.tipo==='conta')return `<div class="card atencao-pedido"><p><b>${esc(n.titulo)}</b></p><p class="small">No pedido «${esc(n.assunto||'sem assunto')}».</p>${n.motivo?`<p class="small az-motivo">Para: ${esc(n.motivo)}</p>`:''}
      <div class="chips-fila"><button class="btn sm primary" data-toca="camada" aria-label="Ver o pedido «${esc(n.assunto||'sem assunto')}»" data-click="notifContaVer('${jsq(n.pedido)}')">Ver o pedido</button></div></div>`;
    /* transferir o controlo não se aceita daqui: o «Ver» abre a folha com o que
       muda, e o Aceitar está lá (notifTransfVer) */
    if(n.tipo==='transf')return `<div class="card atencao-pedido"><p><b>${esc(n.titulo)}</b></p><p class="small">${esc(n.sub)}</p>
      <div class="chips-fila"><button class="btn sm primary" data-toca="camada" data-click="notifTransfVer('${jsq(n.lote)}')">Ver</button>
      ${n.concluir?'':`<button class="btn sm" data-toca="dados" data-click="notifTransfRecusar('${jsq(n.lote)}')">Recusar</button>`}</div></div>`;
    /* a nova divisão lê-se antes de confirmar: o «Ver» abre-a, com o
       Confirmar e o Rejeitar (cloud/utilizadores.js:CW.quotasVer) */
    if(n.tipo==='quotas')return `<div class="card atencao-pedido"><p><b>${esc(n.titulo)}</b></p><p class="small">${esc(n.sub)}</p>
      <div class="chips-fila"><button class="btn sm primary" data-toca="camada" data-click="CW.quotasVer('${jsq(n.hid)}')">Ver</button></div></div>`;
    const sim=n.tipo==='ligacao'?`notifLigacaoAceitar('${jsq(n.cid)}')`:n.tipo==='grupo'?`notifGrupoAceitar('${jsq(n.gid)}','${jsq(n.uid)}')`:`notifPedidoAceitar('${jsq(n.id)}')`;
    const nao=n.tipo==='ligacao'?`notifLigacaoRecusar('${jsq(n.cid)}')`:n.tipo==='grupo'?`notifGrupoRecusar('${jsq(n.gid)}','${jsq(n.uid)}')`:`notifPedidoRecusar('${jsq(n.id)}')`;
    return `<div class="card atencao-pedido"><p><b>${esc(n.titulo)}</b></p><p class="small">${esc(n.sub)}</p>
      <div class="chips-fila"><button class="btn sm primary" data-toca="dados" data-click="${sim}">Aceitar</button>
      <button class="btn sm" data-toca="dados" data-click="${nao}">Recusar</button></div></div>`;
  };
  /* um por confirmar: o nome, de onde é, quando, o valor e o estado; Confirmar
     regista já (quickConfirmRec), «Confirmar e emiti o recibo» regista já com o
     recibo marcado, numa renda que o pede (planeados.js:recPedeRecibo,
     recConfirmarComRecibo; D8), Rever abre o formulário (confirmRec) e
     Silenciar cala-o sem o tirar (skipRec) — cada um só se o cargo deixa.
     Confirmar e Silenciar refazem a janela com o mesmo filtro: o planeado
     confirmado passa ao mês seguinte, e uma linha que ficasse à vista com a
     data antiga confirmava, ao segundo toque, um mês que ninguém viu.
     O valor tem a cor do dinheiro dele, como nos Planeados
     (planeados.js:recValor): receita verde, prestação roxa, o que sai
     laranja com o «−»; uma transferência entre donos não tem cor nem sinal. */
  const porConfirmar=r=>{
    const late=servicoLigado('recurring')&&recIsLate(r),t=r.tx||{};
    const podeConf=servicoLigado('recurring')&&!recusaConfirmar(r)&&!recSemCredito(r)&&!recCreditoPago(r);
    const podeEd=servicoLigado('recurring')&&podeEditar(t.propertyId,'rec.add',r,'confirmar');
    const onde=servicoLigado('recurring')?imovelDoMolde(t):'';
    const sai=flowOf(t.kind)==='out',cor=t.kind==='loan'?'prest':isIn(t.kind)?'pos':sai?'neg':'';
    /* o que se pede agora: numa renda paga só em parte, o resto (planeados.js:recMontanteAPedir, KAN-129-4) */
    const valor=servicoLigado('recurring')?recMontanteAPedir(r):(Number(t.amount)||0);
    return `<div class="atencao-linha"><div class="atencao-txt"><p class="title">${esc(r.name)}</p>
      <p class="small">${onde?esc(onde)+' · ':''}${r.until&&r.until!==r.next?'entre '+dPT(r.next)+' e '+dPT(r.until):dPT(r.next)}</p>${servicoLigado('recurring')&&recPorPagarTexto(r)?'<p class="small num"><b class="amber">'+esc(recPorPagarTexto(r))+'</b></p>':''}</div>
      <div class="atencao-valor"><b class="num${cor?' '+cor:''}">${valor?(sai?'−':'')+euro2(valor):''}</b><span class="badge ${late?'red':''}">${late?'Em atraso':'Por confirmar'}</span></div>
      <div class="chips-fila atencao-acoes acoes-renda">${podeConf?`<button class="btn sm primary" data-toca="dados" data-click="quickConfirmRec('${jsq(r.id)}');notifModal('${jsq(f)}')">Confirmar</button>`:''}
      ${podeConf&&servicoLigado('recurring')&&recPedeRecibo(r)?`<button class="btn sm com-recibo" data-toca="dados" data-click="recConfirmarComRecibo('${jsq(r.id)}');notifModal('${jsq(f)}')">Confirmar e emiti o recibo</button>`:''}
      <button class="btn sm" data-toca="camada" data-click="closeModal();confirmRec('${jsq(r.id)}')">Rever</button>
      ${podeEd?`<button class="btn sm ghost" data-toca="dados" data-click="skipRec('${jsq(r.id)}');notifModal('${jsq(f)}')">Silenciar</button>`:''}</div></div>`;
  };
  /* um prazo: o selo diz quanto falta como o cartão da Visão geral o diz
     (prazos.js:pzQuando — «Falta 1 dia», «É hoje», «Passou há 3 dias») e
     com a mesma cor (prazos.js:pzSelo). Sem «abrir» (o serviço que o abria
     está desligado nesta conta) a linha não se apresenta como tocável — um
     toque que só fecha a janela é um beco —, como no prazos.js:prazosCard. Um
     aviso sem data diz «Sem prazo», a cinzento (pzQuando, pzSelo). Um prazo que
     se resolve no próprio aviso (a `acao` de prazos.js:prazosDe — «Marcar como
     enviado», «Marcar como comunicada») não é uma linha-botão (um botão não
     leva outro dentro): leva os botões por baixo, como os por confirmar — o da
     ação, que fecha esta janela antes de abrir a do dia, e o «Ver» */
  const prazo=p=>{
    const dentro=`<div class="atencao-txt"><p class="title">${esc(p.titulo)}</p>${p.sub?'<p class="small">'+esc(p.sub)+'</p>':''}</div><span class="badge ${pzSelo(p)}">${pzQuando(p)}</span>`;
    if(p.acao)return `<div class="atencao-linha">${dentro}<div class="chips-fila atencao-acoes"><button type="button" class="btn sm primary" data-toca="camada" aria-label="${esc(p.acaoTexto)}: ${esc(p.titulo)}" data-click="closeModal();${p.acao}">${esc(p.acaoTexto)}</button>${p.abrir?`<button type="button" class="btn sm" data-toca="camada" data-click="closeModal();${p.abrir}">Ver</button>`:''}</div></div>`;
    return p.abrir?`<button type="button" class="atencao-linha tap" data-toca="camada" data-click="closeModal();${p.abrir}">${dentro}</button>`:`<div class="atencao-linha">${dentro}</div>`;
  };
  /* uma atualização: as iniciais de quem, o que fez e quando. Uma nova leva o
     selo «Nova»; uma lida não, e o título fica com a letra apagada. Tocar
     lê-a e abre o registo dela (notifAbrir; um aviso das casas leva o
     notifLerAviso no ir dele, notifSaidas). Sem nada para abrir
     (notifTemDestino) é uma linha e não um botão, como o prazo sem destino */
  const atual=(n,nova)=>{
    const dentro=`<span class="avatar" aria-hidden="true">${avatarDentro(notifQuem(n),n.quemId)}</span><div class="atencao-txt"><p class="${nova?'title':'small'}">${esc(n.titulo)}</p><p class="small">${esc(n.sub)}</p></div>${nova?'<span class="badge">Nova</span>':''}`;
    const abre=nova&&n.tipo==='saida'?n.ir:notifTemDestino(n)?`notifAbrir('${jsq(n.chave)}')`:'';
    return abre?`<button type="button" class="atencao-linha tap" data-toca="camada" data-click="closeModal();${abre}">${dentro}</button>`:`<div class="atencao-linha">${dentro}</div>`;
  };
  /* um pedido para transferir o controlo que fiz e ainda espera: que imóveis,
     para quem, quem já aceitou e quem falta (notifTransfEspera), e o
     Cancelar (cancela o pedido todo) */
  const enviada=t=>{
    const casas=notifTransfCasas(t),quem=notifTransfNome(t.to);
    return `<div class="atencao-linha"><div class="atencao-txt"><p class="title">${esc(listaE(casas))} · para ${esc(quem)}</p>
      <p class="small">Pediste para transferir o controlo. ${esc(notifTransfEspera(t))}</p></div>
      <button class="btn sm" data-toca="dados" aria-label="Cancelar o pedido para transferir o controlo de ${esc(listaE(casas))}" data-click="notifTransfCancelar('${jsq(t.lote)}')">Cancelar</button></div>`;
  };
  /* um pedido que me chegou e já aceitei: o que é, quem falta, e o «Ver»
     (só de leitura: já respondi) */
  const aceite=t=>`<div class="atencao-linha"><div class="atencao-txt"><p class="title">${esc(notifTransfTitulo(t))}</p>
      <p class="small">${esc(notifTransfEspera(t))}</p></div>
      <button class="btn sm" data-toca="camada" aria-label="Ver o pedido de ${esc(notifTransfNome(t.from))}" data-click="notifTransfVer('${jsq(t.lote)}')">Ver</button></div>`;
  const enviadas=notifTransfEnviadas(),aEspera=notifTransfAEspera();
  const total=conf.reduce((s,r)=>s+(servicoLigado('recurring')?recValorPorConfirmar(r):(Number((r.tx||{}).amount)||0)),0),nPed=servicoLigado('recurring')?recNPorConfirmar(conf):conf.length,nl=servicoLigado('recurring')?recEmAtrasoTexto(conf):'';
  const partes=[];
  if(ve('pedidos')&&pedidos.length)partes.push(cab('Pedidos por responder',String(pedidos.length))+pedidos.map(pedido).join(''));
  if(ve('pedidos')&&enviadas.length)partes.push(cab('À espera de resposta',String(enviadas.length))+`<div class="card atencao-lista">${enviadas.map(enviada).join('')}</div>`);
  if(ve('pedidos')&&aEspera.length)partes.push(cab('À espera dos outros',String(aEspera.length))+`<div class="card atencao-lista">${aEspera.map(aceite).join('')}</div>`);
  if(ve('confirmar')&&conf.length)partes.push(cab('Por confirmar',nPed+(nl?' · '+nl:'')+' · '+euro2(total))+`<div class="card atencao-lista">${conf.map(porConfirmar).join('')}</div>`);
  if(ve('prazos')&&prazos.length)partes.push(cab('Prazos legais e fiscais',String(prazos.length))+`<div class="card atencao-lista">${prazos.map(prazo).join('')}</div>`);
  /* as novas primeiro e as lidas por baixo, por partes (notifVerMais) */
  const verNovas=ve('atualizacoes')?novas.slice(0,_notifVer):[],verLidas=ve('atualizacoes')?lidas.slice(0,Math.max(0,_notifVer-novas.length)):[];
  if(verNovas.length)partes.push(cab('Atualizações',novas.length+(novas.length===1?' nova':' novas'))+`<div class="card atencao-lista">${verNovas.map(n=>atual(n,true)).join('')}</div>`);
  const jaLidas=verLidas.length?cab('Já lidas','Ficam 90 dias')+`<div class="card atencao-lista">${verLidas.map(n=>atual(n,false)).join('')}</div>`:'';
  const faltam=ve('atualizacoes')?novas.length+lidas.length-verNovas.length-verLidas.length:0;
  const mais=faltam>0?`<div><button type="button" class="btn sm" data-toca="vista" data-click="notifVerMais()">Ver mais (${faltam})</button></div>`:'';
  const vazio=f?'<div class="empty"><b>Nada aqui</b>Neste filtro não há nada a pedir atenção.<div><button class="btn sm" data-toca="vista" data-click="notifModal(\'\')">Ver tudo</button></div></div>'
    :'<div class="empty"><b>Tudo em dia</b>Nada a pedir atenção: sem atrasos, prazos à porta nem pedidos por responder.</div>';
  return {corpo:`<div class="atencao">${chips}${partes.join('')||(f==='atualizacoes'&&jaLidas?'':vazio)}${jaLidas}${mais}</div>`,
    pe:novas.length&&!window.CW_LEITURA?`<button class="btn" data-toca="camada" data-click="closeModal()">Fechar</button><button class="btn primary" data-toca="dados" data-click="notifLido()">Marcar tudo como lido</button>`:SEM_RODAPE};
}

/* Marca as atualizações como lidas até agora: a marca vive nas definições e
   sincroniza — ler aqui limpa o sino nos outros aparelhos. Passam para «Já
   lidas». Na vista da equipa (leitura.js) não faz nada.
   Devolve: nada — grava a marca, fecha o modal e repinta o sino. */
function notifLido(){
  if(window.CW_LEITURA)return;
  db.settings.notifLidoAte=Date.now();
  save();closeModal();render();
  toast('Tudo lido. Fica em «Já lidas» durante 90 dias.');
}
