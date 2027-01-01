/* ================= O ACORDO PARA ACABAR O CONTRATO =================
   O documento que senhorios e inquilinos assinam quando combinam acabar o
   contrato antes do fim: o acordo de revogação (Código Civil, art. 1082.º),
   em PDF, com os dados que já estão nas fichas, mais o auto de restituição da
   casa. A folha pergunta só o que a app não sabe, e um dia ou um valor em
   branco sai com uma linha para escrever à mão. Nada disto fica gravado: é um
   papel que se imprime. O que a lei pede, e porque é que ele não se entrega às
   Finanças, está em docs/decisoes.md. */

// o contrato da folha aberta: o id de um da base, ou '' para o do formulário (cForm)
let _acordoId=null;
// as linhas para escrever à mão, no documento; os espaços não separam, para nenhuma se partir ao meio
const ACORDO_LINHA_DIA='____ de ________________ de ________'.replace(/ /g,'\u00a0'),ACORDO_LINHA_VALOR='______________\u00a0€';

/* O dia em que o contrato acaba, se já estiver escrito: o do «Terminar»
   (também um que ainda não chegou), ou o fim de um contrato desligado à moda
   antiga. O fim do prazo não serve: o acordo é para acabar antes dele.
   Recebe: c — o contrato.
   Devolve: 'AAAA-MM-DD', ou ''. */
function acordoDia(c){
  const d=String((fiscoDe(c).cessacao||{}).data||'');
  return dataExiste(d)?d:(c&&c.active===false&&dataExiste(c.end)?c.end:'');
}
/* O motivo escrito no «Terminar» diz que o contrato acabou no fim do prazo?
   Então não houve acordo para o acabar antes.
   Recebe: c — o contrato; motivo — o código ('' sem ele); dia — o dia em que acabou.
   Devolve: true ou false. */
function acordoFimDoPrazo(c,motivo,dia){
  if(!motivo)return false;
  return ctMotivosCessacao(c,Number(String(dia||today()).slice(0,4))).some(m=>m.v===motivo&&m.quem==='fim');
}
/* O documento serve a este contrato? A um arrendamento em Portugal (o
   documento assenta no Código Civil) que já começou: em vigor, com o fim
   marcado ou terminado. Não a um direito real de habitação duradoura, que não
   é um arrendamento, nem a um que acabou no fim do prazo.
   Recebe: c — o contrato (aguenta null).
   Devolve: true ou false. */
function acordoPossivel(c){
  if(!c||!prop(c.propertyId)||pzForaDePortugal(c.propertyId)||ctPdfModelo(c)==='dhd')return false;
  if(ctEstado(c)==='futuro'||ctEstadoVisivel(c)==='inativo')return false;
  return !acordoFimDoPrazo(c,String((fiscoDe(c).cessacao||{}).motivo||''),acordoDia(c));
}
/* O acordo cabe na folha do «Terminar» com este dia e este motivo? Quando o
   contrato acaba antes do prazo, ou não tem prazo, e o motivo não é o fim
   dele. O Anexo F não tem o motivo «por acordo»: pergunta-se na folha.
   Recebe: c — o contrato, com as renovações da folha; dia — o dia escrito;
   motivo — o código ('' sem ele).
   Devolve: true ou false. */
function acordoNoTerminar(c,dia,motivo){
  if(!c||!dataExiste(dia)||!prop(c.propertyId)||pzForaDePortugal(c.propertyId)||ctPdfModelo(c)==='dhd')return false;
  const termo=irsFimEfetivo(c);
  return !(termo&&dia>=termo)&&!acordoFimDoPrazo(c,motivo,dia);
}
/* A oferta do documento na folha do «Terminar» (contrato.js:ctTerminarFolha).
   Recebe: c — o contrato; dia, motivo — os da folha ao abrir.
   Devolve: o HTML, escondido quando não cabe. */
function acordoNaFolha(c,dia,motivo){
  return `<div id="c_cesAcordo"${acordoNoTerminar(c,dia,motivo)?'':' hidden'}><div class="form">
      <div class="hint">É por acordo entre senhorio e inquilino? Faz aqui o papel que assinam.</div>
      <button type="button" class="btn" data-toca="camada" data-click="acordoDoTerminar()">${ic('down',18)} Fazer o acordo em PDF</button></div></div>`;
}
/* O dia, o motivo ou a renovação da folha do «Terminar» mudaram: mostra ou
   esconde a oferta (contrato.js:ctCessacaoNota).
   Recebe: c — o contrato, com as renovações da folha; dia; motivo.
   Devolve: nada. */
function acordoNaFolhaMudou(c,dia,motivo){
  const e=document.getElementById('c_cesAcordo');if(e)e.hidden=!acordoNoTerminar(c,dia,motivo);
}
/* «Fazer o acordo em PDF» da folha do «Terminar»: abre a folha do acordo por
   cima, já com o dia que lá está escrito.
   Devolve: nada. */
function acordoDoTerminar(){
  if(_ctCessar)acordoJanela(_ctCessar.id,val('c_cesData'));
}

/* Os inquilinos como o documento os lê: a quem não pode ver as fichas deles
   neste imóvel (tenant.view), só o nome.
   Recebe: c — o contrato.
   Devolve: as fichas (array). */
function acordoInquilinos(c){
  const ts=ctTenants(c);
  return pode(c.propertyId,'tenant.view')?ts:ts.map(t=>({id:t.id,name:t.name}));
}
/* Os senhorios do contrato: os donos do imóvel que têm ficha.
   Recebe: c — o contrato.
   Devolve: as fichas (array). */
const acordoSenhorios=c=>ownersOfProp(prop(c.propertyId)||{}).map(owner).filter(Boolean);
/* O que impede o documento de sair: o mesmo que impede o contrato em PDF, sem
   as datas (contrato-pdf.js:ctPdfVerificar).
   Recebe: c — o contrato.
   Devolve: a frase, ou ''. */
function acordoFalta(c){
  const p=prop(c.propertyId);
  if(!p)return 'O contrato não tem imóvel.';
  if(!ctTenants(c).length)return 'Falta pelo menos um inquilino no contrato.';
  if(!acordoSenhorios(c).length)return 'O imóvel não tem proprietários.';
  return fullAddress(p)?'':'Falta a morada do imóvel.';
}
/* Os inquilinos que podem precisar da assinatura do cônjuge (Código Civil,
   art. 1682.º-B): numa casa de habitação permanente, os casados e os que não
   têm o estado civil na ficha.
   Recebe: c — o contrato.
   Devolve: {pergunta, ligado} — se a folha pergunta, e se já vem ligado (um
   inquilino só, casado). */
function acordoConjuge(c){
  const ts=acordoInquilinos(c);
  if(ctPdfModelo(c)!=='hp')return {pergunta:false,ligado:false};
  return {pergunta:ts.some(t=>!t.marital||/^casad/i.test(t.marital)),ligado:ts.length===1&&/^casad/i.test(ts[0].marital||'')};
}
/* O que falta nas fichas e fica de fora do documento, como no contrato em PDF.
   Recebe: c — o contrato.
   Devolve: a frase; '' sem nada em falta. */
function acordoDeFora(c){
  const ver=pode(c.propertyId,'tenant.view');
  const faltas=acordoSenhorios(c).concat(ver?ctTenants(c):[]).map(x=>{
    const sem=[x.cc?'':'n.º do CC',x.nif?'':'NIF',x.taxAddress?'':'morada fiscal'].filter(Boolean);
    return sem.length?x.name+' sem '+listaE(sem):'';
  }).filter(Boolean);
  return [ver?'':'Dos inquilinos vai só o nome: não tens permissão para ver as fichas deles.',
    faltas.length?'Fica de fora o que não está nas fichas: '+faltas.join('; ')+'.':''].filter(Boolean).join(' ');
}

/* Um par dia e valor da folha, um ao lado do outro.
   Recebe: id — o começo dos ids; rotDia, rotValor — os rótulos.
   Devolve: o HTML. */
function acordoPar(id,rotDia,rotValor){
  return `<div class="ct-par"><label>${esc(rotDia)}<input id="${id}Dia" type="date"></label>
      <label>${esc(rotValor)}<input id="${id}Valor" type="text" inputmode="decimal" class="num" placeholder="Opcional" autocomplete="off"></label></div>`;
}
/* Onde se assina, se a app o souber: a localidade do imóvel, ou o concelho.
   Recebe: c — o contrato.
   Devolve: o texto, ou ''. */
function acordoLocal(c){
  const p=prop(c.propertyId)||{};
  return String(p.locality||p.concelho||'').trim();
}
/* O corpo da folha: para que serve o papel e o que falta fazer nas Finanças,
   e as perguntas. O que a app já sabe vem escrito no campo (o valor da caução,
   o local, o dia de hoje). O que é uma declaração de quem assina não vem
   respondido: se está tudo pago tem de se escolher, e o que a vistoria deu
   escreve-se no dia, sem outra resposta. Com a casa por entregar, a vistoria
   nem se pergunta: ainda não se fez.
   Recebe: c — o contrato; dia — o dia em que acaba ('' sem ele).
   Devolve: o HTML. */
function acordoCorpo(c,dia){
  const dep=Number(c.deposit)||0,cj=acordoConjuge(c),falta=acordoFalta(c),fora=acordoDeFora(c);
  const juntos=acordoDias({dia:dia,entrega:'fim',assinaDia:today()}).juntos;
  return `<div class="form">
    <div class="hint">Senhorios e inquilinos assinam-no, e cada um guarda o seu. Se a casa só se entrega depois, ou se há caução ou contas a acertar, a lei pede-o por escrito. Não se entrega nas Finanças: o senhorio comunica o fim do contrato no Portal das Finanças, até ao fim do mês seguinte àquele em que acabou.</div>
    ${falta?`<div class="hint" id="ac_falta"><b>Antes de gerar: ${esc(falta)}</b></div>`:''}
    <label>O contrato acaba a<input id="ac_dia" type="date" data-change="acordoMudou()" value="${esc(dia)}"${c.start?` min="${esc(c.start)}"`:''}></label>
    <div class="hint ct-colado">Um dia ou um valor em branco fica com uma linha para escrever à mão.</div>
    <label>Entrega da casa e das chaves${sel('ac_entrega','fim',[{v:'fim',label:'No dia em que o contrato acaba'},{v:'outro',label:'Noutro dia'},{v:'entregue',label:'Já foi entregue'}],'acordoMudou','rascunho')}</label>
    <div id="ac_entregaBox" hidden><label><span id="ac_entregaRot">Entrega-se a</span><input id="ac_entregaDia" type="date" data-change="acordoMudou()"></label></div>
    <div id="ac_vistoriaDepois" class="hint"${juntos?' hidden':''}>O que a vistoria der escreve-se à mão, no dia da entrega: o auto de restituição sai numa página à parte, para assinar nesse dia.</div>
    <div id="ac_vistoriaSel"${juntos?'':' hidden'}><label>Vistoria da casa${sel('ac_vistoria','mao',[{v:'mao',label:'Escreve-se à mão no dia'},{v:'sem',label:'Sem danos nem anomalias'},{v:'com',label:'Com danos ou anomalias'}],'acordoMudou','rascunho')}</label></div>
    <div id="ac_vistoriaBox" hidden><label>O que se encontrou<textarea id="ac_anomalias" rows="3" placeholder="Ex: risco no chão da sala"></textarea></label></div>
    <label>Rendas e despesas <span class="req">*</span>${sel('ac_contas','',[{v:'',label:'Escolhe como ficam'},{v:'saldadas',label:'Está tudo pago'},{v:'divida',label:'Há contas por pagar'}],'acordoMudou','rascunho')}</label>
    <div id="ac_contasBox" hidden><div class="form">${acordoPar('ac_contas','A pagar até','Valor em dívida (€)')}
      <label>Fiadores deste pagamento<input id="ac_fiadores" type="text" placeholder="Opcional" autocomplete="off"></label>
      <div class="hint ct-colado">Só quem aceitar pagar esta dívida se o inquilino não a pagar: assina também. Se forem vários, separa os nomes com vírgulas.</div></div></div>
    ${dep>0?`<label>Devolução da caução${sel('ac_caucao','entrega',[{v:'entrega',label:'No dia da entrega das chaves'},{v:'devolver',label:'Noutro dia'},{v:'devolvida',label:'Já foi devolvida'}],'acordoMudou','rascunho')}</label>
    <div id="ac_caucaoBox" hidden><label><span id="ac_caucaoRot">A devolver até</span><input id="ac_caucaoDia" type="date"></label></div>
    <label>Valor a devolver (€)<input id="ac_caucaoValor" type="text" inputmode="decimal" class="num" value="${esc(String(dep).replace('.',','))}" placeholder="Opcional" autocomplete="off"></label>
    <div class="hint ct-colado">O que não se devolver fica com o senhorio, como acerto por o contrato acabar antes do prazo. Se houver contas por pagar, escreve nelas só o que falta depois deste acerto.</div>`:''}
    <div class="ct-par"><label>Assina-se em<input id="ac_local" type="text" value="${esc(acordoLocal(c))}" placeholder="Ex: Lisboa" autocomplete="off"></label>
      <label>Assina-se a<input id="ac_assinaDia" type="date" data-change="acordoMudou()" value="${esc(today())}"></label></div>
    <div class="hint">Cumprido o que fica escrito, nenhuma das partes tem mais nada a exigir à outra por causa do contrato. Assina só se for verdade.</div>
    ${cj.pergunta?ctInterruptor('ac_conjuge',cj.ligado,'O cônjuge do inquilino também assina','Se a casa é a morada de família de um inquilino casado, a lei pede o acordo do cônjuge, mesmo que não esteja no contrato e em qualquer regime de bens (Código Civil, art. 1682.º-B).'):''}
    ${fora?`<div class="hint">${esc(fora)}</div>`:''}
    <div class="hint">É uma minuta genérica: lê-a com atenção antes de assinar.</div></div>`;
}
/* Abre a folha do acordo.
   Recebe: id — o id do contrato; '' para o do formulário aberto; dia
   (opcional) — o dia em que acaba, já escrito noutra folha.
   Devolve: nada. */
function acordoJanela(id,dia){
  const c=id?contract(id):cForm;if(!c)return avisoComAjuda('Contrato não encontrado.','acordo-pdf');
  _acordoId=id||'';
  openModal('Acordo para acabar o contrato',acordoCorpo(c,dataExiste(dia)?dia:acordoDia(c)),
    `<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button type="button" class="btn primary" data-toca="camada" data-click="acordoDescarregar()">Descarregar PDF</button>`);
}
/* Uma resposta da folha mudou: mostra os campos dela, com o rótulo do dia a
   acompanhar («Devolvida a», «A devolver até»), e a pergunta da vistoria só
   quando a casa se entrega até ao dia da assinatura.
   Devolve: nada. */
function acordoMudou(){
  const mostra=(id,sim)=>{const e=document.getElementById(id);if(e)e.hidden=!sim};
  const escreve=(id,t)=>{const e=document.getElementById(id);if(e)e.textContent=t};
  const cau=val('ac_caucao'),ent=val('ac_entrega'),contas=val('ac_contas'),juntos=acordoDias(acordoRespostas()).juntos;
  escreve('ac_caucaoRot',cau==='devolvida'?'Devolvida a':'A devolver até');
  escreve('ac_entregaRot',ent==='entregue'?'Entregue a':'Entrega-se a');
  mostra('ac_caucaoBox',cau==='devolver'||cau==='devolvida');mostra('ac_contasBox',contas==='divida');
  mostra('ac_entregaBox',ent==='outro'||ent==='entregue');mostra('ac_vistoriaBox',juntos&&val('ac_vistoria')==='com');
  mostra('ac_vistoriaSel',juntos);mostra('ac_vistoriaDepois',!juntos);
  const erro=contas&&document.getElementById('ac_contas-erro');if(erro)erro.remove();
}
/* As respostas da folha, lidas dos campos.
   Devolve: {dia, entrega, entregaDia, vistoria, anomalias, contas, contasDia,
   contasValor, fiadores, caucao, caucaoDia, caucaoValor, local, assinaDia,
   conjuge} — os valores em número (null em branco, NaN sem um algarismo), os
   fiadores numa lista de nomes. */
function acordoRespostas(){
  const n=id=>{const t=String(val(id)||'').trim();return !t?null:/\d/.test(t)?Math.round(num(t)*100)/100:NaN};
  const texto=id=>String(val(id)||'').trim();
  return {dia:val('ac_dia'),entrega:val('ac_entrega')||'fim',entregaDia:val('ac_entregaDia'),
    vistoria:val('ac_vistoria')||'mao',anomalias:texto('ac_anomalias'),
    contas:val('ac_contas'),contasDia:val('ac_contasDia'),contasValor:n('ac_contasValor'),
    fiadores:texto('ac_fiadores').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean),
    caucao:val('ac_caucao')||'entrega',caucaoDia:val('ac_caucaoDia'),caucaoValor:n('ac_caucaoValor'),
    local:texto('ac_local'),assinaDia:val('ac_assinaDia'),conjuge:chk('ac_conjuge')};
}
/* O que está mal nas respostas: o dia antes do início, uma coisa dada por
   feita depois do dia em que se assina ou prometida para antes dele, as contas
   por dizer, e um valor que não é um valor ou que passa da caução. Em branco não é erro, e
   zero na caução quer dizer que não se devolve nada.
   Recebe: c — o contrato; r — as respostas (acordoRespostas).
   Devolve: null, ou {id, msg} — o campo e a frase. */
function acordoErro(c,r){
  const dep=Number(c.deposit)||0,assina=dataExiste(r.assinaDia)?r.assinaDia:'';
  const jaFeito=x=>assina&&dataExiste(x)&&x>assina,porFazer=x=>assina&&dataExiste(x)&&x<assina;
  if(r.dia&&c.start&&r.dia<c.start)return {id:'ac_dia',msg:'O contrato começou a '+dPT(c.start)+': não pode acabar antes.'};
  if(r.entrega!=='fim'&&r.entregaDia&&c.start&&r.entregaDia<c.start)return {id:'ac_entregaDia',msg:'O contrato começou a '+dPT(c.start)+': a casa não se entrega antes.'};
  if(r.entrega==='entregue'&&jaFeito(r.entregaDia))return {id:'ac_entregaDia',msg:'Este dia é depois de '+dPT(assina)+', quando se assina. Se a casa ainda não foi entregue, escolhe «Noutro dia».'};
  if(!r.contas)return {id:'ac_contas',msg:'Escolhe como ficam as rendas e despesas.'};
  if(r.contas==='divida'&&r.contasValor!==null&&!(r.contasValor>0))return {id:'ac_contasValor',msg:'Escreve quanto falta pagar, ou deixa em branco.'};
  if(r.contas==='divida'&&porFazer(r.contasDia))return {id:'ac_contasDia',msg:'Este dia é antes de '+dPT(assina)+', quando se assina.'};
  if(dep>0&&r.caucaoValor!==null){
    if(!(r.caucaoValor>=0))return {id:'ac_caucaoValor',msg:'Escreve quanto da caução se devolve, ou deixa em branco.'};
    if(r.caucaoValor>dep+0.004)return {id:'ac_caucaoValor',msg:'A caução do contrato é de '+euro2(dep)+': a devolução não passa disso.'};
  }
  if(dep>0&&r.caucao==='devolvida'&&jaFeito(r.caucaoDia))return {id:'ac_caucaoDia',msg:'Este dia é depois de '+dPT(assina)+', quando se assina. Se a caução ainda não foi devolvida, escolhe «Noutro dia».'};
  if(dep>0&&r.caucao==='devolver'&&porFazer(r.caucaoDia))return {id:'ac_caucaoDia',msg:'Este dia é antes de '+dPT(assina)+', quando se assina.'};
  return null;
}
/* «Descarregar PDF»: com alguma coisa em falta ou mal escrita, diz o quê e
   fica; senão fecha a folha e gera o documento.
   Devolve: nada de útil (é assíncrona). */
async function acordoDescarregar(){
  if(soLeituraSemFicheiro())return;
  const c=_acordoId?contract(_acordoId):cForm;if(!c)return avisoComAjuda('Contrato não encontrado.','acordo-pdf');
  const falta=acordoFalta(c);if(falta)return toast(falta);
  const r=acordoRespostas(),e=acordoErro(c,r);if(e)return falhaCampo(e.id,e.msg);
  const doc=acordoDocumento(c,r),nome=ctPdfNome(prop(c.propertyId),'acordo');
  closeModal();
  await pdfLetras();
  const bytes=acordoPdf(doc);
  if(window.Android&&window.Android.saveAs)window.Android.saveAs(nome,'application/pdf',b64Latin1(bytes));
  else downloadBytes(nome,'application/pdf',bytes);
  toast('Acordo gerado.');
}

/* Uma das partes escrita numa frase, no género e no número de quem é: «o
   Senhorio», «as Inquilinas». Sem o género na ficha, o masculino, como no
   contrato em PDF.
   Recebe: gente — as fichas; raiz — 'Senhori' ou 'Inquilin'.
   Devolve: {o, ao, de, nome, varios, designa} — com o artigo, com «a» e com
   «de» e o artigo, só o nome, se são vários, e «doravante designados
   conjuntamente por Senhorios». */
function acordoParte(gente,raiz){
  const s=gente.length>1?'s':'',f=gente.length>0&&gente.every(g=>g.gender==='f'),g=f?'a':'o',nome=raiz+g+s;
  return {o:g+s+' '+nome,ao:(f?'à':'ao')+s+' '+nome,de:'d'+g+s+' '+nome,nome:nome,varios:gente.length>1,
    designa:'doravante designad'+g+s+(s?' conjuntamente':'')+' por '+nome};
}
// a primeira letra em maiúscula, para começar uma frase. Recebe: t — o texto. Devolve: o texto.
const acordoMaiuscula=t=>t.charAt(0).toUpperCase()+t.slice(1);
/* As chaves do contrato numa frase, com a quantidade: «chave de casa (2) e
   chave do correio (1)».
   Recebe: c — o contrato.
   Devolve: o texto; '' sem chaves registadas. */
function acordoChaves(c){
  return listaE((c.keys||[]).map(k=>{
    const n=String(k.name||'').trim()||'chave';
    return (/^[^\s][a-zà-ú]/.test(n)?n.charAt(0).toLowerCase()+n.slice(1):n)+' ('+(Number(k.qty)||1)+')';
  }));
}
/* Os dias do acordo e o que eles decidem: o da entrega da casa, se ela já se
   entregou (também quando esse dia é antes do da assinatura), se o auto de
   restituição se assina com o acordo (a casa já se entregou, ou entrega-se
   até ao dia da assinatura) e se ainda há rendas por vencer depois dela. Um
   dia por escrever conta como por chegar: ninguém declara o que ainda não fez.
   Recebe: r — as respostas (acordoRespostas).
   Devolve: {entrega, entregue, juntos, rendasPorVencer} — o dia ('' por
   escrever) e os três sim ou não. */
function acordoDias(r){
  const d=x=>dataExiste(x)?x:'',fim=d(r.dia),assina=d(r.assinaDia),entrega=r.entrega==='fim'?fim:d(r.entregaDia);
  const entregue=r.entrega==='entregue'||!!(assina&&entrega&&entrega<assina);
  return {entrega:entrega,entregue:entregue,juntos:entregue||!!(assina&&entrega===assina),rendasPorVencer:!(assina&&fim&&fim<=assina)};
}
/* O auto de restituição: o que a vistoria deu, a casa, as chaves, a caução
   recebida e o que fica por cumprir. Só diz que está tudo cumprido quando não
   há nada por pagar: assina-se com a entrega, e uma dívida ou uma renda por
   vencer pagam-se noutro dia.
   Recebe: k — {c, r, S, I, D, dep, v, dia, valor, casa, vist, caucao, rendas}:
   o contrato, as respostas, as partes (acordoParte), os dias (acordoDias), a
   caução, o que dela se devolve (null em branco), as funções que escrevem um
   dia e um valor, o nome do que se arrendou («imóvel» ou «quarto arrendado»),
   o que a vistoria deu, o que se devolve da caução e as rendas por vencer, por
   palavras.
   Devolve: [{texto} ou {linhas}] — parágrafos, e linhas para escrever à mão. */
function acordoAuto(k){
  const {c,r,S,I,D,dep,v,dia,valor,casa,vist}=k,verbo=(P,um,varios)=>P.varios?varios:um,chaves=acordoChaves(c);
  const caixa='[\u00a0\u00a0\u00a0\u00a0]\u00a0',anom=r.anomalias.replace(/\s*\n\s*/g,'; ').replace(/[.;\s]+$/,'');
  const abre=`As partes declaram que, em ${dia(D.entrega)}, foi realizada vistoria conjunta ao ${casa} e aos bens e equipamentos que o integram, `;
  const ps=vist==='sem'?[{texto:abre+'não tendo sido detetadas anomalias, danos ou outras situações a assinalar.'}]
    :vist==='com'?[{texto:abre+'tendo sido assinaladas as seguintes situações:'+(anom?' '+anom+'.':'')}].concat(anom?[]:[{linhas:3}])
    :[{texto:abre+'com o resultado aqui assinalado:'},{texto:caixa+'sem anomalias, danos ou outras situações a assinalar;'},{texto:caixa+'com as seguintes situações:'},{linhas:3}];
  ps.push({texto:`O ${casa} foi restituído ${S.ao} livre de pessoas e bens próprios ${I.de}, em estado de conservação e limpeza aceite por ambas as partes, ${vist==='sem'?'sem reservas':vist==='com'?'com a ressalva das situações assinaladas':'com a ressalva das situações assinaladas, se as houver'}.`});
  ps.push({texto:`${acordoMaiuscula(S.o)} ${verbo(S,'declara','declaram')} ter recebido ${I.de} a totalidade das chaves entregues no início do arrendamento${chaves?': '+chaves:''}.`});
  /* o que só se cumpre depois da entrega não se dá por recebido nem por cumprido */
  const depois=x=>!(dataExiste(x)&&D.entrega&&x<=D.entrega),falta=dep>0&&v!==0&&r.caucao==='devolver'&&depois(r.caucaoDia);
  if(dep>0&&v!==0){
    if(falta)ps.push({texto:`Fica por cumprir, nos termos do presente acordo, ${k.caucao}.`});
    else ps.push({texto:`${acordoMaiuscula(I.o)} ${verbo(I,'declara','declaram')} ter recebido ${S.de} a quantia de ${valor(v)}, correspondente à ${v===dep?'':'parte da '}caução cuja restituição foi acordada, dando a respetiva quitação.`});
  }
  const semQuitacao=(r.contas==='divida'?['do valor em dívida']:[]).concat(D.rendasPorVencer?['d'+k.rendas+' que se vencerem depois da assinatura do acordo']:[]);
  if(semQuitacao.length)ps.push({texto:`Este auto não dá quitação ${semQuitacao.join(' nem ')}: o pagamento prova-se pelo respetivo recibo.`});
  else if(!falta)ps.push({texto:`As partes confirmam que o ${dep>0&&v!==dep?'acerto final previsto no ':''}presente acordo fica integralmente cumprido.`});
  return ps;
}
/* A cláusula da caução: quanto foi e a quantas rendas equivale, o que se
   devolve e quando, e o que fica com o senhorio como acerto final.
   Recebe: k — o mesmo do acordoAuto.
   Devolve: {titulo, texto}. */
function acordoCaucao(k){
  const {c,r,S,I,dep,v,dia,valor,antes}=k,verbo=(P,um,varios)=>P.varios?varios:um;
  const n=Number(c.rent)>0?dep/Number(c.rent):0,rendas=n>=1&&Math.abs(n-Math.round(n))<0.0005?Math.round(n):0;
  const femin=x=>extenso(x).replace(/um$/,'uma').replace(/dois$/,'duas');
  const feito=k.devolvida,gesto=feito?verbo(S,'restituiu','restituíram'):verbo(S,'restitui','restituem');
  const quando=r.caucao==='entrega'?'na data da entrega das chaves':(r.caucao==='devolver'?'até ao dia ':'no dia ')+dia(r.caucaoDia);
  const acerto=`na posse ${S.de}, a título de acerto final expressamente convencionado para a cessação${antes?' antecipada':''}, e não como reconhecimento de danos ou dívidas.`;
  const t=[`${acordoMaiuscula(I.o)} ${verbo(I,'entregou','entregaram')} inicialmente uma caução de ${valor(dep)}${rendas?', equivalente a '+femin(rendas)+(rendas>1?' rendas':' renda'):''}.`];
  if(v===dep)t.push(`${acordoMaiuscula(S.o)} ${gesto} ${I.ao} a totalidade da caução, ${quando}.`);
  else if(v===0)t.push(`Por acordo expresso de todas as partes, a caução não se restitui: fica definitivamente, na totalidade, ${acerto}`);
  else t.push(`Por acordo expresso de todas as partes, ${S.o} ${gesto} ${I.ao} ${valor(v)}${v===null?'':', correspondentes a '+(Math.abs(v*2-dep)<0.005?'metade':'parte')+' da caução'}, ${quando}; ${v===null?'o que restar da caução fica':'os restantes '+euro2(dep-v)+' ficam'} definitivamente ${acerto}`);
  t.push(`Com ${v===0?'a assinatura deste acordo':feito?'essa restituição':'a efetiva restituição '+(v===dep?'da caução':'do valor a devolver')}, ambas as partes consideram integralmente regularizada a caução.`);
  if(v!==dep&&r.contas==='divida')t.push('O valor em dívida que consta deste acordo já tem em conta este acerto e é devido por inteiro.');
  return {titulo:v===dep?'CAUÇÃO':'CAUÇÃO E ACERTO FINAL',texto:t.join(' ')};
}
/* O texto do documento, em partes: o que está nas fichas e o que se respondeu
   na folha. Um dia ou um valor em branco sai com a linha para escrever à mão.
   Recebe: c — o contrato; r — as respostas (acordoRespostas).
   Devolve: {titulo, imovel:{nome, morada}, partes:[{cabeca, texto}], preambulo,
   contrato:[{campo, valor}], clausulas:[{titulo, texto}],
   assinaturas:[{nome, papel}], auto:{titulo, juntos, paragrafos, fecho,
   assinaturas}} — com juntos, o auto assina-se com o acordo; senão tem o fecho
   (o local e o dia) e as assinaturas dele. */
function acordoDocumento(c,r){
  const p=prop(c.propertyId)||{},ss=acordoSenhorios(c),ts=acordoInquilinos(c),S=acordoParte(ss,'Senhori'),I=acordoParte(ts,'Inquilin'),D=acordoDias(r);
  const dia=d=>dataExiste(d)?dataLonga(d).replace(/ /g,'\u00a0'):ACORDO_LINHA_DIA;
  const valor=v=>v>0?euro2(v)+' ('+euroExtenso(v)+')':ACORDO_LINHA_VALOR;
  const verbo=(P,um,varios)=>P.varios?varios:um,dados=contractData(c),modelo=ctPdfModelo(c),celebrado=fiscoDe(c).celebracao;
  const quarto=c.roomId?roomName(p,c.roomId):'',fim=irsFimEfetivo(c),numero=String(fiscoDe(c).numero||'').trim(),matriz=String(p.matrix||'').trim();
  const dep=Math.round((Number(c.deposit)||0)*100)/100,v=r.caucaoValor===null?null:Math.abs(r.caucaoValor-dep)<0.005?dep:r.caucaoValor;
  const casa=quarto?'quarto arrendado':'imóvel',vist=D.juntos?r.vistoria:'mao',antes=!(fim&&dataExiste(r.dia)&&r.dia>=fim),devolvida=r.caucao==='devolvida'||(r.caucao==='entrega'&&D.entregue);
  const caucao='a restituição '+(v===dep?'da caução':v===null?'do valor acordado da caução':'de '+euro2(v)+' da caução'),rendas='as rendas e dos outros encargos relativos ao período até à cessação do contrato';
  const k={c,r,S,I,D,dep,v,dia,valor,casa,vist,antes,devolvida,caucao,rendas},chaves=acordoChaves(c),divida=r.contas==='divida',fs=divida?r.fiadores||[]:[],local=r.local||'________________________';
  const bens='do '+casa+' e dos bens e equipamentos '+((c.inventory||[]).length?'constantes do inventário do contrato':'que o integram');
  const asChaves='a totalidade das chaves'+(chaves?', conforme o auto de entrega inicial: '+chaves:' entregues no início do arrendamento');
  const noFim=r.entrega==='fim'?', data da cessação':'',porVencer=D.rendasPorVencer?' As rendas e os outros encargos relativos ao período até à cessação do contrato que se vencerem depois da assinatura deste acordo pagam-se nos termos do contrato.':'';
  /* «nada mais devem» não apaga a caução por devolver nem os danos que a vistoria assinala */
  const ressalva=(dep>0&&v!==0&&!devolvida?['do que este acordo prevê quanto à caução']:[]).concat(vist==='sem'?[]:['das situações assinaladas no auto de restituição']);
  const nada='não existem outras dívidas ou encargos pendentes entre si'+(divida?'':' relativos ao arrendamento, à data da assinatura deste acordo')+(ressalva.length?', sem prejuízo '+listaE(ressalva):'');
  const cl=[{titulo:'CESSAÇÃO DO CONTRATO',texto:`O contrato de arrendamento cessa definitivamente, por mútuo acordo, com efeitos em ${dia(r.dia)}, sem necessidade de pré-aviso e sem serem devidas rendas relativas a períodos posteriores a essa data.`},
    /* os dois dias, sempre: o fim conta para o prazo das Finanças, a entrega para um despejo (NRAU, art. 15.º) */
    {titulo:'VISTORIA, RESTITUIÇÃO DO '+(quarto?'QUARTO':'IMÓVEL')+' E ENTREGA DE CHAVES',texto:(D.entregue
      ?`${acordoMaiuscula(I.o)} ${verbo(I,'restituiu','restituíram')} o ${casa} no dia ${dia(D.entrega)}${noFim}, livre de pessoas e bens próprios e depois da vistoria conjunta ${bens}, e ${verbo(I,'entregou','entregaram')} ${S.ao} ${asChaves}.`
      :`No dia ${dia(D.entrega)}${noFim}, as partes procedem à vistoria conjunta ${bens}. Após a vistoria, e nesse mesmo dia, ${I.o} ${verbo(I,'restitui','restituem')} o ${casa} livre de pessoas e bens próprios e ${verbo(I,'entrega','entregam')} ${S.ao} ${asChaves}.`)
      +' A entrega efetiva e o estado do '+casa+' são confirmados no auto de restituição, que faz parte do presente acordo.'},
    {titulo:'RENDAS E OUTROS ENCARGOS',texto:divida
      ?`As partes reconhecem que, à data da assinatura deste acordo, ${I.o} ${verbo(I,'deve','devem')} ${S.ao} ${valor(r.contasValor)} de rendas e outros encargos relativos ao arrendamento, e que ${nada}. ${acordoMaiuscula(I.o)} ${verbo(I,'paga','pagam')} esse valor até ao dia ${dia(r.contasDia)}.${porVencer}${fs.length?` ${listaE(fs)}, que também ${fs.length>1?'assinam, prestam':'assina, presta'} fiança ao pagamento do valor em dívida, e ${fs.length>1?'respondem':'responde'} por ele se ${I.o} não o ${verbo(I,'pagar','pagarem')}.`:''}`
      :`As partes reconhecem que todas as rendas ${D.rendasPorVencer?'vencidas até à data da assinatura deste acordo':'devidas até '+dia(r.dia)} se encontram integralmente pagas e que ${nada}.${porVencer}`}];
  if(dep>0)cl.push(acordoCaucao(k));
  /* a quitação só vale depois de tudo cumprido, e ressalva o que a vistoria encontrar */
  const so=['a entrega do '+casa+' e das chaves'].concat(dep>0&&v!==0?[caucao]:[]);
  const pagar=(divida?['o pagamento do valor em dívida']:[]).concat(D.rendasPorVencer?['o pagamento d'+rendas]:[]);   // à cabeça: o «Confirmados» concorda com ele
  cl.push({titulo:'QUITAÇÃO RECÍPROCA',texto:`${pagar.length?'Confirmados':so.length>1?'Confirmadas':'Confirmada'} ${listaE(pagar.concat(so))}, as partes dão-se reciprocamente quitação quanto às obrigações pecuniárias decorrentes do contrato e da sua cessação, nada mais tendo a exigir uma da outra a esse título, sem prejuízo ${vist==='sem'?'':'das situações assinaladas no auto de restituição e '}de direitos que legalmente não possam ser renunciados.`});
  /* de quem é o cônjuge: com vários inquilinos, só se sabe quando um só pode ser casado */
  const podem=ts.filter(t=>!t.marital||/^casad/i.test(t.marital)),deQuem=!I.varios?I.de:podem.length===1?'de '+podem[0].name:'de ____________________________';
  if(r.conjuge)cl.push({titulo:'CONSENTIMENTO DO CÔNJUGE',texto:`O ${casa} é a casa de morada de família. O cônjuge ${deQuem}, que também assina, consente nesta revogação (Código Civil, artigo 1682.º-B, alínea b)).`});
  const papel=(g,raiz)=>raiz+(g.gender==='f'?'a':'o');
  const partes=ss.map(g=>({nome:g.name||'',papel:papel(g,'Senhori')})).concat(ts.map(g=>({nome:g.name||'',papel:papel(g,'Inquilin')})));
  const ass=partes.concat(r.conjuge?[{nome:'Nome: ____________________________',papel:'Cônjuge '+deQuem+': consente nesta revogação'}]:[],
    fs.map(n=>({nome:n,papel:'Presta fiança ao pagamento da dívida'})));
  cl.push({titulo:'FORMALIZAÇÃO',texto:`O presente acordo é celebrado em ${local}, em ${dia(r.assinaDia)}, em dois exemplares originais de igual teor e valor, destinando-se um ${S.ao} e outro ${I.ao}, ambos assinados pelos ${extenso(ass.length)} intervenientes.`});
  const parte=(P,gente)=>({cabeca:P.nome.toUpperCase()+' —',texto:P.nome.toUpperCase()+' — '+listaPessoas(gente)+', '+P.designa+'.'});
  return {titulo:'Acordo de revogação do contrato de arrendamento',
    imovel:{nome:[p.name||'',quarto].filter(Boolean).join(' · '),morada:dados['imovel.morada']},
    partes:[parte(S,ss),parte(I,ts)],
    preambulo:`As partes, de livre vontade e por mútuo acordo, nos termos do artigo 1082.º do Código Civil, celebram o presente acordo de revogação do contrato de arrendamento urbano ${modelo==='nh'?'para fim não habitacional':modelo==='hnp'?'para habitação não permanente':'para habitação'}${dataExiste(celebrado)?' celebrado em '+dia(celebrado)+',':''} com início em ${dia(c.start)}, relativo ${quarto?'ao quarto «'+quarto+'» do imóvel sito':'ao imóvel sito'} em ${dados['imovel.morada']}${dados['imovel.freguesia']?', '+dados['imovel.freguesia']:''}, nos termos das cláusulas seguintes.`,
    contrato:(fim&&antes?[{campo:'Fim do prazo',valor:dia(fim)}]:[]).concat(numero?[{campo:'N.º nas Finanças',valor:numero}]:[],matriz?[{campo:'Artigo da matriz',valor:matriz}]:[]),
    clausulas:cl,assinaturas:ass,
    auto:{titulo:'Auto de restituição e confirmação de execução',juntos:D.juntos,paragrafos:acordoAuto(k),
      fecho:D.juntos?'':`Feito em ${local}, em ${dia(D.entrega)}, em dois exemplares, um para cada parte.`,assinaturas:D.juntos?[]:partes}};
}
/* Escreve o documento em PDF, com o desenho do contrato (contrato-pdf.js:PDF).
   Uma cláusula não se parte entre duas páginas. As assinaturas vão numa
   grelha, duas por linha, e nunca sozinhas numa página: o texto que as
   antecede vai com elas. O auto de restituição que se assina noutro dia
   começa numa página sua.
   Recebe: doc — o do acordoDocumento.
   Devolve: os bytes (string latin-1). */
function acordoPdf(doc){
  const pdf=PDF(),larg=pdf.W-pdf.ML-pdf.MR,auto=doc.auto;
  const seccao=t=>{pdf.gap(6);pdf.need(13*1.3+60);pdf.text(t,{size:13,titulo:true,lead:13*1.3,after:8})};
  /* a altura de uma grelha de assinaturas (contrato-pdf.js:assinaturasBloco) */
  const alturaAss=gente=>{
    const n=gente.map(g=>pdf.linhas(g.nome,9.5,true,(larg-24)/2).length);let h=10+14+4;
    for(let i=0;i<n.length;i+=2)h+=58+12*Math.max(n[i],n[i+1]||1);
    return h;
  };
  const altura=(t,recuo)=>pdf.linhas(t,10,false,larg-recuo).length*14.2;
  const cabe=h=>{if(h>pdf.space()&&h<=pdf.H-pdf.MT-pdf.MB)pdf.newPage()};
  pdf.titulo(doc.titulo);
  pdf.cartao({rotulo:'Imóvel',itens:[doc.imovel.nome?{texto:doc.imovel.nome,forte:true}:null,{texto:doc.imovel.morada,cor:PDF_COR.secundario}].filter(Boolean),after:12});
  seccao('As partes');
  doc.partes.forEach(x=>pdf.cartao({itens:[{texto:x.texto,cabeca:x.cabeca}],after:8}));
  seccao('O contrato de arrendamento');
  pdf.text(doc.preambulo,{after:10});
  if(doc.contrato.length)pdf.cartao({itens:doc.contrato,after:8});
  seccao('O que fica acordado');
  doc.clausulas.forEach((x,i)=>{
    const ultima=i===doc.clausulas.length-1&&!auto.juntos;
    cabe(22+altura(x.texto,pdf.RECUO)+12+(ultima?alturaAss(doc.assinaturas):0));
    pdf.clausula(i+1,`CLÁUSULA ${ROMANOS[i+1]} — ${x.titulo}`);
    pdf.text(x.texto,{indent:pdf.RECUO,after:12});
  });
  if(!auto.juntos){assinaturasBloco(pdf,'ASSINATURAS',doc.assinaturas);pdf.newPage()}
  const assinam=auto.juntos?doc.assinaturas:auto.assinaturas,ps=auto.paragrafos.concat(auto.fecho?[{texto:auto.fecho}]:[]);
  seccao(auto.titulo);
  if(!auto.juntos)pdf.text('Assina-se no dia da entrega.',{cor:PDF_COR.secundario,after:10});
  ps.forEach((x,i)=>{
    if(x.linhas){for(let j=0;j<x.linhas;j++){pdf.need(22);pdf.gap(20);pdf.traco(pdf.ML,pdf.y,pdf.ML+larg)}pdf.gap(14);return}
    cabe(altura(x.texto,0)+8+(i===ps.length-1?alturaAss(assinam):0));
    pdf.text(x.texto,{after:8});
  });
  assinaturasBloco(pdf,auto.juntos?'ASSINATURAS':'ASSINATURAS DO AUTO',assinam);
  return pdf.build();
}
