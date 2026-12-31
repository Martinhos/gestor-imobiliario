/* ================= O ACORDO PARA ACABAR O CONTRATO =================
   O documento que senhorios e inquilinos assinam quando combinam acabar o
   contrato antes do fim: o acordo de revogação (Código Civil, art. 1082.º),
   em PDF, com os dados que já estão nas fichas. A folha pergunta só o que a
   app não sabe; o que ficar por responder não entra no documento (só o dia em
   que acaba e a entrega da casa entram sempre), e um dia ou um valor em branco
   sai com uma linha para escrever à mão. Nada disto fica gravado: é um papel
   que se imprime. O que a lei pede, e porque é que ele não se entrega às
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
   Recebe: id — o começo dos ids; rotDia, rotValor — os rótulos; valor — o valor proposto.
   Devolve: o HTML. */
function acordoPar(id,rotDia,rotValor,valor){
  return `<div class="ct-par"><label><span id="${id}Rot">${esc(rotDia)}</span><input id="${id}Dia" type="date"></label>
      <label>${esc(rotValor)}<input id="${id}Valor" type="text" inputmode="decimal" class="num" value="${esc(valor)}" placeholder="Opcional" autocomplete="off"></label></div>`;
}
/* O corpo da folha: para que serve o papel e o que falta fazer nas Finanças,
   e as perguntas. Nada vem respondido além do que a app já sabe: o valor da
   caução vem escrito no campo dele, e não no título da pergunta.
   Recebe: c — o contrato; dia — o dia em que acaba ('' sem ele).
   Devolve: o HTML. */
function acordoCorpo(c,dia){
  const dep=Number(c.deposit)||0,cj=acordoConjuge(c),falta=acordoFalta(c),fora=acordoDeFora(c);
  return `<div class="form">
    <div class="hint">Senhorios e inquilinos assinam-no, e cada um guarda o seu. Se a casa só se entrega depois, ou se há caução ou contas a acertar, a lei pede-o por escrito. Não se entrega nas Finanças: o senhorio comunica o fim do contrato no Portal das Finanças, até ao fim do mês seguinte àquele em que acabou.</div>
    ${falta?`<div class="hint" id="ac_falta"><b>Antes de gerar: ${esc(falta)}</b></div>`:''}
    <label>O contrato acaba a<input id="ac_dia" type="date" value="${esc(dia)}"${c.start?` min="${esc(c.start)}"`:''}></label>
    <div class="hint ct-colado">Um dia ou um valor em branco fica com uma linha para escrever à mão.</div>
    <label>Entrega da casa e das chaves${sel('ac_entrega','fim',[{v:'fim',label:'No dia em que o contrato acaba'},{v:'outro',label:'Noutro dia'},{v:'entregue',label:'Já foi entregue'}],'acordoMudou','rascunho')}</label>
    <div id="ac_entregaBox" hidden><label><span id="ac_entregaRot">Entrega-se a</span><input id="ac_entregaDia" type="date"></label></div>
    ${dep>0?`<label>Devolução da caução${sel('ac_caucao','',[{v:'',label:'Não dizer nada'},{v:'devolvida',label:'Já foi devolvida'},{v:'devolver',label:'Vai ser devolvida'}],'acordoMudou','rascunho')}</label>
    <div id="ac_caucaoBox" hidden>${acordoPar('ac_caucao','Devolvida a','Valor (€)',String(dep).replace('.',','))}</div>`:''}
    <label>Rendas e despesas${sel('ac_contas','',[{v:'',label:'Não dizer nada'},{v:'saldadas',label:'Está tudo pago, nada mais a exigir'},{v:'divida',label:'Há contas por pagar'}],'acordoMudou','rascunho')}</label>
    <div class="hint ct-colado" id="ac_contasQuite" hidden>O acordo passa a dizer que nenhuma das partes tem mais nada a exigir à outra, além do que lá fica escrito. Escolhe isto só se for verdade.</div>
    <div id="ac_contasBox" hidden><div class="form">${acordoPar('ac_contas','A pagar até','Valor em dívida (€)','')}
      <label>Fiadores deste pagamento<input id="ac_fiadores" type="text" placeholder="Opcional" autocomplete="off"></label>
      <div class="hint ct-colado">Só quem aceitar pagar esta dívida se o inquilino não a pagar: assina também. Se forem vários, separa os nomes com vírgulas.</div></div></div>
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
/* Uma resposta da folha mudou: mostra os campos dela, com o rótulo do dia da
   caução a acompanhar («Devolvida a», «A devolver até»).
   Devolve: nada. */
function acordoMudou(){
  const mostra=(id,sim)=>{const e=document.getElementById(id);if(e)e.hidden=!sim};
  const cau=val('ac_caucao'),ent=val('ac_entrega'),rot=document.getElementById('ac_caucaoRot'),rotEnt=document.getElementById('ac_entregaRot');
  if(rot)rot.textContent=cau==='devolver'?'A devolver até':'Devolvida a';
  if(rotEnt)rotEnt.textContent=ent==='entregue'?'Entregue a':'Entrega-se a';
  mostra('ac_caucaoBox',!!cau);mostra('ac_contasBox',val('ac_contas')==='divida');mostra('ac_contasQuite',val('ac_contas')==='saldadas');mostra('ac_entregaBox',ent==='outro'||ent==='entregue');
}
/* As respostas da folha, lidas dos campos.
   Devolve: {dia, caucao, caucaoDia, caucaoValor, contas, contasDia,
   contasValor, entrega, entregaDia, conjuge, fiadores} — os valores em número
   (null em branco), os fiadores numa lista de nomes. */
function acordoRespostas(){
  const n=id=>String(val(id)||'').trim()?Math.round(num(val(id))*100)/100:null;
  return {dia:val('ac_dia'),caucao:val('ac_caucao'),caucaoDia:val('ac_caucaoDia'),caucaoValor:n('ac_caucaoValor'),
    contas:val('ac_contas'),contasDia:val('ac_contasDia'),contasValor:n('ac_contasValor'),
    entrega:val('ac_entrega')||'fim',entregaDia:val('ac_entregaDia'),conjuge:chk('ac_conjuge'),
    fiadores:String(val('ac_fiadores')||'').split(/[,;\n]/).map(x=>x.trim()).filter(Boolean)};
}
/* O que está mal nas respostas: o dia antes do início, e um valor que não é
   um valor ou que passa da caução. Em branco não é erro.
   Recebe: c — o contrato; r — as respostas (acordoRespostas).
   Devolve: null, ou {id, msg} — o campo e a frase. */
function acordoErro(c,r){
  if(r.dia&&c.start&&r.dia<c.start)return {id:'ac_dia',msg:'O contrato começou a '+dPT(c.start)+': não pode acabar antes.'};
  if(r.entrega!=='fim'&&r.entregaDia&&c.start&&r.entregaDia<c.start)return {id:'ac_entregaDia',msg:'O contrato começou a '+dPT(c.start)+': a casa não se entrega antes.'};
  if(r.caucao&&r.caucaoValor!==null){
    if(!(r.caucaoValor>0))return {id:'ac_caucaoValor',msg:'Escreve quanto da caução se devolve, ou deixa em branco.'};
    if(r.caucaoValor>Number(c.deposit)+0.004)return {id:'ac_caucaoValor',msg:'A caução do contrato é de '+euro2(c.deposit)+': a devolução não passa disso.'};
  }
  if(r.contas==='divida'&&r.contasValor!==null&&!(r.contasValor>0))return {id:'ac_contasValor',msg:'Escreve quanto falta pagar, ou deixa em branco.'};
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
   senhorio», «as inquilinas». Sem o género na ficha, o masculino, como no
   contrato em PDF.
   Recebe: gente — as fichas; raiz — 'senhori' ou 'inquilin'.
   Devolve: {o, ao, nome, varios} — com o artigo, com «a» e o artigo, só o nome, e se são vários. */
function acordoParte(gente,raiz){
  const s=gente.length>1?'s':'',f=gente.length>0&&gente.every(g=>g.gender==='f'),nome=raiz+(f?'a':'o')+s;
  return {o:(f?'a':'o')+s+' '+nome,ao:(f?'à':'ao')+s+' '+nome,nome:nome,varios:gente.length>1};
}
// a primeira letra em maiúscula, para começar uma frase. Recebe: t — o texto. Devolve: o texto.
const acordoMaiuscula=t=>t.charAt(0).toUpperCase()+t.slice(1);
/* O texto do documento, em partes: só o que está nas fichas e o que se
   respondeu na folha. Um dia ou um valor em branco sai com a linha para
   escrever à mão.
   Recebe: c — o contrato; r — as respostas (acordoRespostas).
   Devolve: {titulo, imovel:{nome, morada}, partes:[{cabeca, texto}],
   contrato:[{campo, valor}], clausulas:[{titulo, texto}],
   assinaturas:[{nome, papel}]}. */
function acordoDocumento(c,r){
  const p=prop(c.propertyId)||{},ss=acordoSenhorios(c),ts=acordoInquilinos(c),S=acordoParte(ss,'senhori'),I=acordoParte(ts,'inquilin');
  const dia=d=>dataExiste(d)?dataLonga(d).replace(/ /g,'\u00a0'):ACORDO_LINHA_DIA;
  const valor=v=>v>0?euro2(v)+' ('+euroExtenso(v)+')':ACORDO_LINHA_VALOR;
  const verbo=(P,um,varios)=>P.varios?varios:um;
  const quarto=c.roomId?roomName(p,c.roomId):'',fim=irsFimEfetivo(c),numero=String(fiscoDe(c).numero||'').trim(),matriz=String(p.matrix||'').trim();
  const cl=[{titulo:'REVOGAÇÃO DO CONTRATO',texto:`${acordoMaiuscula(S.o)} e ${I.o} acordam em revogar o contrato de arrendamento identificado acima, nos termos do artigo 1082.º do Código Civil.`},
    /* os dois dias, sempre: o fim conta para o prazo das Finanças, a entrega para um despejo (NRAU, art. 15.º) */
    {titulo:'FIM DO CONTRATO E ENTREGA DA CASA',texto:`O contrato acaba no dia ${dia(r.dia)}. ${acordoMaiuscula(I.o)} ${r.entrega==='entregue'?verbo(I,'entregou','entregaram'):verbo(I,'entrega','entregam')} o imóvel e todas as chaves ${S.ao} ${r.entrega==='fim'?'nesse mesmo dia, '+dia(r.dia):'no dia '+dia(r.entregaDia)}.`}];
  const dep=Number(c.deposit)||0,fs=r.contas==='divida'?r.fiadores||[]:[];
  if(r.caucao&&dep>0){
    const gesto=r.caucao==='devolver'?verbo(S,'devolve','devolvem'):verbo(S,'devolveu','devolveram'),quando=(r.caucao==='devolver'?'até ao dia ':'no dia ')+dia(r.caucaoDia);
    const toda=r.caucaoValor!==null&&Math.abs(r.caucaoValor-dep)<0.005;
    cl.push({titulo:'CAUÇÃO',texto:toda?`${acordoMaiuscula(S.o)} ${gesto} ${I.ao} a caução de ${valor(dep)}, ${quando}.`
      :`Da caução de ${valor(dep)}, ${S.o} ${gesto} ${I.ao} ${valor(r.caucaoValor)}, ${quando}.`});
  }
  /* a quitação ressalva o que ela não apaga: a caução de que o acordo não fala, e as rendas até ao fim */
  if(r.contas==='saldadas'){
    const fora=['do que fica escrito neste acordo'].concat(dep>0&&!r.caucao?['da caução de '+valor(dep)]:[],r.dia&&r.dia<=today()?[]:['das rendas e despesas até ao dia em que o contrato acaba']);
    cl.push({titulo:'RENDAS E DESPESAS',texto:`Na data em que assinam este acordo, não há rendas nem despesas do contrato por pagar. Além ${listaE(fora)}, as partes nada mais têm a exigir uma à outra por causa do contrato.`});
  }
  if(r.contas==='divida')cl.push({titulo:'RENDAS E DESPESAS',texto:`Na data em que assinam este acordo, ${I.o} ${verbo(I,'deve','devem')} ${S.ao} ${valor(r.contasValor)} de rendas e despesas do contrato, e ${verbo(I,'paga','pagam')} esse valor até ao dia ${dia(r.contasDia)}.${fs.length?` ${listaE(fs)}, que também ${fs.length>1?'assinam, prestam':'assina, presta'} fiança a este pagamento, e ${fs.length>1?'respondem':'responde'} por ele se ${I.o} não o ${verbo(I,'fizer','fizerem')}.`:''}`});
  if(r.conjuge)cl.push({titulo:'CONSENTIMENTO DO CÔNJUGE',texto:`O imóvel é a casa de morada de família. O cônjuge ${I.varios?'de quem é inquilino':'d'+I.o}, que também assina, consente nesta revogação (Código Civil, artigo 1682.º-B, alínea b)).`});
  const papel=(g,raiz)=>acordoMaiuscula(raiz+(g.gender==='f'?'a':'o'));
  const ass=ss.map(g=>({nome:g.name||'',papel:papel(g,'senhori')})).concat(ts.map(g=>({nome:g.name||'',papel:papel(g,'inquilin')})),
    r.conjuge?[{nome:'Nome: ____________________________',papel:'Cônjuge '+(I.varios?'de quem é inquilino':'d'+I.o)+': consente nesta revogação'}]:[],
    fs.map(n=>({nome:n,papel:'Presta fiança ao pagamento da dívida'})));
  return {titulo:'Acordo de revogação do contrato de arrendamento',
    imovel:{nome:[p.name||'',quarto].filter(Boolean).join(' · '),morada:fullAddress(p)},
    partes:[{cabeca:S.nome.toUpperCase()+' —',texto:S.nome.toUpperCase()+' — '+listaPessoas(ss)+'.'},{cabeca:I.nome.toUpperCase()+' —',texto:I.nome.toUpperCase()+' — '+listaPessoas(ts)+'.'}],
    contrato:[{campo:'Início',valor:dia(c.start)}].concat(fim?[{campo:'Fim do prazo',valor:dia(fim)}]:[],
      numero?[{campo:'N.º nas Finanças',valor:numero}]:[],matriz?[{campo:'Artigo da matriz',valor:matriz}]:[]),
    clausulas:cl,assinaturas:ass};
}
/* Escreve o documento em PDF, com o desenho do contrato (contrato-pdf.js:PDF).
   Uma cláusula não se parte entre duas páginas. As assinaturas vão todas numa
   grelha, duas por linha, e nunca sozinhas numa página: quando não cabem por
   baixo da última cláusula, ela vai com elas.
   Recebe: doc — o do acordoDocumento.
   Devolve: os bytes (string latin-1). */
function acordoPdf(doc){
  const pdf=PDF();
  const seccao=t=>{pdf.gap(6);pdf.need(13*1.3+60);pdf.text(t,{size:13,titulo:true,lead:13*1.3,after:8})};
  pdf.titulo(doc.titulo);
  pdf.cartao({rotulo:'Imóvel',itens:[doc.imovel.nome?{texto:doc.imovel.nome,forte:true}:null,{texto:doc.imovel.morada,cor:PDF_COR.secundario}].filter(Boolean),after:12});
  seccao('As partes');
  doc.partes.forEach(x=>pdf.cartao({itens:[{texto:x.texto,cabeca:x.cabeca}],after:8}));
  seccao('O contrato de arrendamento');
  pdf.cartao({itens:doc.contrato,after:8});
  seccao('O que fica acordado');
  const larg=pdf.W-pdf.ML-pdf.MR,ult=doc.clausulas.length-1,nomes=doc.assinaturas.map(g=>pdf.linhas(g.nome,9.5,true,(larg-24)/2).length);
  let assinar=8+3*22.2+26;
  for(let i=0;i<nomes.length;i+=2)assinar+=58+12*Math.max(nomes[i],nomes[i+1]||1);
  doc.clausulas.forEach((x,i)=>{
    const alto=22+pdf.linhas(x.texto,10,false,larg-pdf.RECUO).length*14.2+12+(i===ult?assinar:0);
    if(alto>pdf.space()&&alto<=pdf.H-pdf.MT-pdf.MB)pdf.newPage();
    pdf.clausula(i+1,`CLÁUSULA ${ROMANOS[i+1]} — ${x.titulo}`);
    pdf.text(x.texto,{indent:pdf.RECUO,after:12});
  });
  /* o local e a data ficam na página das primeiras assinaturas */
  pdf.gap(8);pdf.need(3*22+10+14+34+40);
  pdf.text('Este acordo faz-se com um exemplar para cada parte.',{after:8});
  pdf.text('Local: ________________________________________',{after:8});
  pdf.text('Data: '+ACORDO_LINHA_DIA,{after:8});
  assinaturasBloco(pdf,'ASSINATURAS',doc.assinaturas);
  return pdf.build();
}
