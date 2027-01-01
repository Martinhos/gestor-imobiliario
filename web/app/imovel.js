/* ================= IMÓVEL ================= */
let pForm={};
/* Abre o modal de criar/editar imóvel. Com id, trabalha sobre uma cópia
   profunda do imóvel (nada muda na base até Guardar); sem id, começa um novo.
   Ao guardar valida o nome (e, nas hipotecas, o capital, o início e os meses
   de uma redução de spread), escreve em db.properties e repinta a app; o
   novo diz «Imóvel adicionado.» com o «Ver» para a ficha (componentes.js:avisoComVer).
   Sem nuvem, as quotas e os comproprietários fora da app escrevem-se aqui
   (imvQuotasDoFormulario: somam 100 com os de fora, D93); mudá-las num
   imóvel que já existe pergunta desde quando valem (imvPerguntarDesde) e
   guarda as de antes no quotasHist (imvFecharQuotas, D29). O
   subarrendamento pede o NIF do senhorio e a renda paga (D52). O código da
   freguesia aceita as letras da AT (D136), e o de uma união desagregada em
   2025 por confirmar pergunta antes de gravar (imvPerguntarFreguesia, D135);
   o imóvel reabilitado (6A) pede as datas e a data de aquisição (D117), e o
   país fora de Portugal (o interruptor «O imóvel fica fora de Portugal»)
   pede o nome e aceita o código da tabela X com 1 a 3 algarismos (D133,
   N105). O subarrendamento pede se é a casa toda ou uma parte e, sendo
   parte, a renda dessa parte (N023); a parte da casa de cada quarto, num
   imóvel por quartos, se escrita, é uma percentagem até 100, e as dos
   quartos somam até 100 (imvPartesErro, KAN-152).
   Recebe: id (opcional) — o id do imóvel a editar; sem id, cria um imóvel novo.
   Devolve: nada — abre o modal e deixa a gravação pendurada em onSave. */
function propModal(id){
  /* num imóvel onde só colaboro sem «Editar a ficha», a ficha é só de leitura */
  if(id&&!pode(id,'house.edit'))return propView(id);
  foldState={};_propPaint=null;_imvForaPT=null;
  pForm=normProp(id?JSON.parse(JSON.stringify(prop(id))):null);
  imvForaIniciar('p',pForm.comproprietariosFora);
  _imvFormVez++;_imvLugarPendente=false;_imvLugarPedidoVez=-1;
  _imvLugarAuto=imvLugarValores(pForm.freguesiaCodigo);   /* o que o código guardado preencheu continua a ser dele (KAN-173) */
  imvLugarPedirDados();   /* os nomes de todas as freguesias, do INE: chegam enquanto se escreve */
  const m=id&&imvPossoApagar(id)?menu('prop',[{label:'Apagar imóvel',icon:'trash',danger:true,toca:'dados',risco:'destroi',act:`delProp('${jsq(id)}')`}]):'';
  openModal(id?'Editar imóvel':'Novo imóvel',propBody(),null,m);
  paintThumbs(pForm.photos);
  onSave=()=>{
    collectProp();
    if(pForm.id&&prop(pForm.id)&&!pode(pForm.id,'house.edit'))return avisoComAjuda(fraseSemPerm('house.edit'),'sem-permissao');
    if(!pForm.name.trim())return falhaCampo('p_name','Dá um nome ao imóvel.');
    /* o código da AT: quatro algarismos (distrito e concelho) e dois caracteres
       que podem ser letras (0302FE, 0308FA — D136); vive no grupo do Anexo F,
       sempre aberto */
    if(pForm.freguesiaCodigo&&!IMV_FREGUESIA_FORMATO.test(pForm.freguesiaCodigo))
      return falhaCampo('p_freguesiaCodigo','O código da freguesia tem 6 caracteres (distrito, concelho e freguesia), como na caderneta.');
    const errSub=imvPaisErro(pForm)||imvPartesErro(pForm)||imvSubErro(pForm)||imvReabErro(pForm);
    if(errSub){
      /* o 6A vive numa dobra que pode estar fechada (display:none): o falhaCampo
         não chega a um campo escondido, por isso abre-se a dobra primeiro; o
         resto (o país, a parte de cada quarto, o subarrendamento, a data de
         aquisição) está em grupos sempre abertos */
      const f=/^p_reab/.test(errSub.campo)?document.getElementById('fold_reg'):null;if(f&&f.classList&&!f.classList.contains('open'))toggleFold('reg');
      falhaCampo(errSub.campo,errSub.msg);imvParteErroNoSitio(errSub.campo);return;
    }
    /* as quotas à mão só existem sem nuvem (com ela são da proposta, cloud/utilizadores.js);
       com nuvem, num imóvel só da minha conta, a pergunta dos donos de fora responde-se
       aqui (N059) e segue com o imóvel (novo) ou numa proposta de um dono só (guardado) */
    const locais=imvDonosLocais(),soMinha=!locais&&imvSoMinhaNaNuvem(pForm);
    if(locais){const q=imvQuotasDoFormulario();if(q.erro)return falhaCampo(q.erro.campo,q.erro.msg)}
    else if(soMinha){const v=imvForaValidar('p');if(v.erro)return falhaCampo(v.erro.campo,v.erro.msg);pForm.comproprietariosFora=v.fora===null?null:normForaDaApp(v.fora)}
    /* o dia da primeira resposta com donos de fora, quando não é «desde sempre» (N019) */
    const q1=locais||soMinha?imvForaQuando('p'):{desde:''};
    if(q1.erro)return falhaCampo(q1.erro.campo,q1.erro.msg);
    /* o capital de cada hipoteca é obrigatório (o asterisco de loanSect); o
       grupo das hipotecas está sempre aberto, e o falhaCampo chega ao campo */
    const semCapital=servicoLigado('credits')?(pForm.loans||[]).find(l=>!(capitalDoInicio(l,db.transactions)>0)):null;
    if(semCapital)return falhaCampo('l_out_'+semCapital.id,'Indica o capital em dívida.');
    /* nenhuma hipoteca começa antes da compra (a data do próprio formulário) */
    const cedo=servicoLigado('credits')?creditoAntesDaCompra(pForm,prop(pForm.id)):null;
    if(cedo)return falhaCampo('l_start_'+cedo.id,cedo.msg);
    /* a redução de spread tem «Durante (meses)» obrigatório (loanProdLinha) */
    const semMeses=servicoLigado('credits')?loanProdSemMeses(pForm.loans):'';
    if(semMeses)return falhaCampo(semMeses,LOAN_PROD_FRASES.semMeses);
    const seguir=()=>{
      const guardado=locais||soMinha?prop(pForm.id):null;
      if(soMinha)return imvGravarComForaNaNuvem(id,guardado,q1.desde);
      /* as quotas de um imóvel que já existe mudaram: desde quando valem as novas? (D29);
         a primeira resposta com donos de fora já disse desde quando no formulário (N019) */
      const muda=guardado?imvComoMudamAsQuotas(guardado,pForm):'';
      const primeira=!!guardado&&!Array.isArray(guardado.comproprietariosFora)&&Array.isArray(pForm.comproprietariosFora)&&pForm.comproprietariosFora.length>0;
      /* fecha o período com a escolha dos movimentos antigos (se os há) e grava (KAN-580) */
      const comMovimentos=desde=>imvPerguntarMovimentos({p:guardado,novo:pForm,desde},m=>{imvFecharQuotas(pForm,guardado,desde,m);imvGravarFormulario(id)});
      if(muda&&primeira)return comMovimentos(q1.desde);
      else if(muda==='paraTras')imvFecharQuotas(pForm,guardado,'');
      else if(muda==='comData')return imvPerguntarDesde(comMovimentos);
      /* um imóvel novo cujos donos de fora começaram num dia: até à véspera, só os da app */
      if(!guardado&&q1.desde)imvFecharQuotas(pForm,{ownerIds:pForm.ownerIds||[],ownerShares:pForm.ownerShares||{},comproprietariosFora:null},q1.desde);
      imvGravarFormulario(id);
    };
    /* o código de uma união de freguesias desagregada em 2025: pergunta antes
       de gravar (D135), também com a marca da caderneta — um código de união
       já não está em nenhuma caderneta atual (N087) */
    const uniao=imvFreguesiaUniao(pForm);
    if(uniao)return imvPerguntarFreguesia(uniao,seguir);
    seguir();
  };
}
/* O formato do código da freguesia da AT (D136): distrito e concelho em quatro
   algarismos e a freguesia em dois caracteres, que podem ser letras — 110623,
   0302FE, 0308FA. É o que o formulário aceita; o dados.js:normProp guarda as
   maiúsculas cortadas a seis sem impor o formato inteiro. */
const IMV_FREGUESIA_FORMATO=/^\d{4}[0-9A-Z]{2}$/;
/* O código de freguesia como o formulário o guarda: sem espaços e em maiúsculas
   (a caderneta escreve 0302FE; quem digita escreve 0302fe).
   Recebe: v — o que está no campo.
   Devolve: o código (texto; '' sem nada). */
function imvCodigoFreguesia(v){return String(v==null?'':v).replace(/\s+/g,'').toUpperCase()}
/* A união de freguesias extinta em outubro de 2025 (Lei 25-A/2025) a que
   pertence o código de um imóvel em Portugal (irs-freguesias-2025.js:freguesiaReposta).
   Um imóvel fora de Portugal não tem freguesia da AT.
   Recebe: p — o imóvel (o do formulário ou o da base).
   Devolve: {uniao:{codigo, nome}, repostas:[{codigo, nome}]}, ou null. */
function imvFreguesiaUniao(p){
  if(!p||String(p.pais||'').trim())return null;
  const c=imvCodigoFreguesia(p.freguesiaCodigo);
  return c?freguesiaReposta(c):null;
}
/* A frase do aviso de uma união extinta, com as freguesias repostas pelo
   código e pelo nome (os da tabela da AT; o nome da união não se mostra: na
   tabela vem em maiúsculas e às vezes abreviado).
   Recebe: rep — o que imvFreguesiaUniao devolve.
   Devolve: o texto (sem HTML; quem o põe na página escapa-o). */
function imvFreguesiaFrase(rep){
  const rs=((rep&&rep.repostas)||[]).map(r=>r.codigo+' '+r.nome);
  const lista=rs.length<2?(rs[0]||''):rs.slice(0,-1).join(', ')+' ou '+rs[rs.length-1];
  return 'O código '+rep.uniao.codigo+' é o de uma união de freguesias desagregada em outubro de 2025 (Lei 25-A/2025). '
    +'O prédio passou para '+(rs.length>1?'uma destas: ':'')+lista+', e o artigo pode ter mudado. Confirma na caderneta predial atual.';
}
/* O que a pergunta da união extinta corre quando a pessoa responde (a gravação
   do formulário); null sem pergunta aberta. */
let imvFreguesiaSeguir=null;
/* A pergunta ao guardar um imóvel com o código de uma união extinta (D135):
   corrigir o código ou guardar assim. Um código de união já não está em
   nenhuma caderneta atual, por isso não há «Confirmei na caderneta» (N087).
   A app não troca o código: só a caderneta diz qual das freguesias repostas
   é a do prédio.
   Recebe: rep — a união (imvFreguesiaUniao); seguir — a função que grava.
   Devolve: nada — abre a pergunta. */
function imvPerguntarFreguesia(rep,seguir){
  imvFreguesiaSeguir=seguir;
  openModal('Este código de freguesia mudou',`<div class="form"><div class="hint u-fs-14px">${esc(imvFreguesiaFrase(rep))}</div>
    <div class="hint">Nas declarações de substituição de 2024 e antes, o código da união é o certo. Sem a caderneta à mão, guarda assim: a ficha e a página do IRS lembram-te.</div></div>`,
    `<button type="button" class="btn" data-toca="dados" data-click="imvFreguesiaGuardar(0)">Guardar assim</button><button type="button" class="btn primary" data-toca="camada" data-click="imvFreguesiaCorrigir()">Corrigir o código</button>`);
}
/* A resposta «Guardar assim» à pergunta da união extinta: fecha-a e grava o
   imóvel com o código como está (N087: nunca o dá por confirmado).
   Recebe: confirmei — ignorado (o 1 de uma janela antiga grava como o 0).
   Devolve: nada. */
function imvFreguesiaGuardar(confirmei){
  const f=imvFreguesiaSeguir;imvFreguesiaSeguir=null;
  closeModal();
  if(f)f();
}
/* «Corrigir o código»: fecha a pergunta e volta ao campo do código, no grupo
   do Anexo F (sempre aberto).
   Devolve: nada. */
function imvFreguesiaCorrigir(){
  imvFreguesiaSeguir=null;
  closeModal();
  imvFocarCampo('p_freguesiaCodigo');
}
/* Se o código e o artigo se confirmaram na caderneta atual (D135): o pedaço do
   formulário por baixo do código e do artigo, que se repinta sozinho enquanto
   se escreve (imvMatrizEscrito). Com o código de uma união extinta, só o aviso
   de que mudou, sem a caixa: esse código já não está em nenhuma caderneta
   atual (N087). Só num imóvel em Portugal com o código ou o artigo escritos.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML (texto; '' sem nada a dizer). */
function imvMatrizHtml(p){
  if(!p||String(p.pais||'').trim()||!(p.freguesiaCodigo||String(p.matrix||'').trim()))return '';
  const rep=imvFreguesiaUniao(p),conf=p.matrizConfirmada;
  if(rep)return `<div class="imv-nota imv-nota-aviso small">${esc(imvFreguesiaFrase(rep))}</div>`;
  return `<label class="check"><input type="checkbox" role="switch" id="p_matrizConfirmada"${conf?' checked':''}> Confirmei o código e o artigo na caderneta predial atual</label>
      <div class="hint u-mt-n4px">${conf?'Confirmado a '+dPT(conf)+'. Mudar o código ou o artigo pede outra confirmação.':'Opcional. A página do IRS lembra-te dos códigos que mudaram desde então.'}</div>`;
}
/* O código da freguesia ou o artigo mudou no formulário: guarda-os em pForm, e
   a confirmação na caderneta, que era a dos de antes, cai (D135). Repinta só o
   pedaço de baixo (imvMatrizHtml): o foco fica no campo.
   Devolve: nada. */
function imvMatrizEscrito(){
  const c=imvCodigoFreguesia(val('p_freguesiaCodigo')),m=val('p_matrix');
  const outroCodigo=c!==imvCodigoFreguesia(pForm.freguesiaCodigo);
  if(outroCodigo||String(m)!==String(pForm.matrix||'')){pForm.freguesiaCodigo=c;pForm.matrix=m;pForm.matrizConfirmada=''}
  const b=document.getElementById('imv_matriz');if(b)b.innerHTML=imvMatrizHtml(pForm);
  if(outroCodigo)imvLugarPreencher();
}
/* O que o código da freguesia escreveu por último no distrito, no concelho e
   na freguesia dos «Dados oficiais» (KAN-173): um campo vazio, ou com esse
   texto, é do código, e o código seguinte pode trocá-lo; o que a pessoa
   escreveu fica. Nasce, em cada formulário, com o lugar do código já guardado
   (propModal): o que ele preencheu antes continua a ser dele. */
let _imvLugarAuto=null;
/* Os campos dos «Dados oficiais» que o código da freguesia preenche. */
const IMV_LUGAR_CAMPOS=['distrito','concelho','freguesia'];
/* O lugar de um código de freguesia (freguesias.js:freguesiaLugar), com os três
   campos sempre presentes.
   Recebe: c — o código (texto).
   Devolve: {distrito, concelho, freguesia}, com '' no que o código não diz. */
function imvLugarValores(c){
  const l=freguesiaLugar(c);
  return {distrito:l?l.distrito:'',concelho:l?l.concelho:'',freguesia:l?l.freguesia:''};
}
/* Se dois textos de um campo são o mesmo (sem os espaços das pontas e sem
   olhar às maiúsculas).
   Recebe: a, b — os textos.
   Devolve: true ou false. */
function imvMesmoTexto(a,b){return String(a==null?'':a).trim().toLocaleLowerCase('pt')===String(b==null?'':b).trim().toLocaleLowerCase('pt')}
/* O valor de um dos campos do lugar no formulário: o do ecrã ou, sem o campo,
   o de pForm (a freguesia antiga vivia em parish).
   Recebe: k — 'distrito', 'concelho' ou 'freguesia'.
   Devolve: o texto. */
function imvLugarCampo(k){
  const e=document.getElementById('p_'+k);
  return e?String(e.value||''):String((k==='freguesia'?(pForm.freguesia||pForm.parish):pForm[k])||'');
}
/* A vez do formulário do imóvel: sobe a cada propModal, para os nomes do INE
   que chegam tarde saberem se o formulário que os pediu ainda é o aberto. */
let _imvFormVez=0;
/* A vez do formulário que já pediu os nomes do INE (-1: nenhum, ou o pedido
   falhou e o próximo código tenta de novo). */
let _imvLugarPedidoVez=-1;
/* Se o código mudou antes de os nomes do INE chegarem: quando chegam, o
   preenchimento corre de novo e a freguesia entra. */
let _imvLugarPendente=false;
/* Pede os nomes de todas as freguesias (freguesias.js:fregIneCarregar), uma
   vez por formulário, e quando chegam, com o mesmo formulário aberto, passa-os
   ao formulário (imvLugarDadosChegaram). Sem rede não diz nada: o distrito e o
   concelho já estão, das tabelas de sempre.
   Devolve: nada. */
function imvLugarPedirDados(){
  if(fregIneTem()||_imvLugarPedidoVez===_imvFormVez)return;
  const vez=_imvLugarPedidoVez=_imvFormVez;
  fregIneCarregar().then(ok=>{if(ok)imvLugarDadosChegaram(vez);else if(_imvLugarPedidoVez===vez)_imvLugarPedidoVez=-1});
}
/* Os nomes do INE chegaram: o que o código guardado já tinha escrito com esse
   nome passa a ser do código (o seguinte pode trocá-lo), e um código escrito
   à espera deles preenche de novo, agora com a freguesia; senão só se repintam
   as linhas do lugar. Nada, se o formulário que os pediu já fechou.
   Recebe: vez — a _imvFormVez do formulário que os pediu.
   Devolve: nada. */
function imvLugarDadosChegaram(vez){
  if(vez!==_imvFormVez||!pForm||!document.getElementById('p_freguesiaCodigo'))return;
  const novo=imvLugarValores(imvCodigoFreguesia(pForm.freguesiaCodigo)),auto=_imvLugarAuto;
  if(auto)IMV_LUGAR_CAMPOS.forEach(k=>{if(novo[k]&&imvMesmoTexto(imvLugarCampo(k),novo[k]))auto[k]=novo[k]});
  if(_imvLugarPendente){_imvLugarPendente=false;imvLugarPreencher()}
  else imvLugarPintar();
}
/* O código da freguesia mudou (KAN-173): escreve o distrito e o concelho (o
   código tem-nos sempre) e a freguesia (o nome do INE; antes de os dados
   chegarem, só o das repostas em 2025, e o resto entra quando chegam,
   imvLugarDadosChegaram) nos campos vazios ou que foram dele, nunca por cima
   do que a pessoa escreveu; o que deixou de estar no código sai dos campos
   que eram dele. Só com o código inteiro, num imóvel em Portugal. Repinta as
   linhas que dizem de onde veio (imvLugarPintar).
   Devolve: nada. */
function imvLugarPreencher(){
  if(!pForm||!imvEmPortugal(pForm))return imvLugarPintar();
  const c=imvCodigoFreguesia(pForm.freguesiaCodigo);
  if(!IMV_FREGUESIA_FORMATO.test(c))return imvLugarPintar();
  if(!fregIneTem()){_imvLugarPendente=true;imvLugarPedirDados()}
  const novo=imvLugarValores(c),auto=_imvLugarAuto||(_imvLugarAuto={distrito:'',concelho:'',freguesia:''});
  IMV_LUGAR_CAMPOS.forEach(k=>{
    const atual=imvLugarCampo(k);
    if(atual.trim()&&!imvMesmoTexto(atual,auto[k]))return;   /* escrito pela pessoa: fica */
    const e=document.getElementById('p_'+k);if(e)e.value=novo[k];
    pForm[k]=novo[k];if(k==='freguesia')pForm.parish='';
    auto[k]=novo[k];
  });
  imvLugarPintar();
}
/* Se algum campo do lugar tem o que o código da freguesia lá escreve (a nota
   «Preenchido pelo código da freguesia»).
   Recebe: p — o imóvel do formulário.
   Devolve: true ou false. */
function imvLugarDoCodigo(p){
  const c=imvCodigoFreguesia(p.freguesiaCodigo);
  if(!IMV_FREGUESIA_FORMATO.test(c))return false;
  const l=imvLugarValores(c),v={distrito:p.distrito,concelho:p.concelho,freguesia:p.freguesia||p.parish};
  return IMV_LUGAR_CAMPOS.some(k=>!!l[k]&&imvMesmoTexto(v[k],l[k]));
}
/* A linha por baixo do código da freguesia, no grupo do Anexo F (KAN-173): o
   lugar que o código diz — a freguesia, quando a app lhe sabe o nome («União
   das freguesias de …» sem o «Freguesia» à frente), o concelho e o distrito
   (ou a região autónoma) — e, quando estão nos Dados
   registais, que foram para lá; um código de um concelho que não existe diz
   para o confirmar na caderneta. Só com o código inteiro, em Portugal.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML ('' sem nada a dizer). */
function imvLugarHtml(p){
  const c=imvCodigoFreguesia(p.freguesiaCodigo);
  if(!IMV_FREGUESIA_FORMATO.test(c)||!imvEmPortugal(p))return '';
  const l=freguesiaLugar(c);
  if(!l)return `<div class="hint imv-lugar-desconhecido">Os primeiros quatro algarismos do código não são de nenhum concelho: confirma o código na caderneta.</div>`;
  const regiao=/^Região/.test(l.distrito),uniao=/^Uni[ãa]o das freguesias\b/i.test(l.freguesia);
  const partes=[l.freguesia?(uniao?l.freguesia:'Freguesia '+l.freguesia):'',(l.freguesia?'concelho ':'Concelho ')+l.concelho,regiao?l.distrito:'distrito '+l.distrito].filter(Boolean);
  return `<div class="hint imv-colado">${esc(partes.join(' · '))}.${imvLugarDoCodigo(p)?' Preenchido em «Dados oficiais».':''}</div>`;
}
/* A nota por baixo da freguesia, do concelho e do distrito, nos Dados
   registais (KAN-173), quando algum deles tem o que o código lá escreve.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML ('' sem nota). */
function imvLugarNotaHtml(p){return imvEmPortugal(p)&&imvLugarDoCodigo(p)?'<div class="hint imv-colado">Preenchido pelo código da freguesia.</div>':''}
/* Repinta as duas linhas do lugar (imvLugarHtml, imvLugarNotaHtml) com o que
   está nos campos agora; o foco fica onde está.
   Devolve: nada. */
function imvLugarPintar(){
  if(!pForm)return;
  IMV_LUGAR_CAMPOS.forEach(k=>{const e=document.getElementById('p_'+k);if(e){pForm[k]=e.value;if(k==='freguesia')pForm.parish=''}});
  const a=document.getElementById('imv_lugar');if(a)a.innerHTML=imvLugarHtml(pForm);
  const b=document.getElementById('imv_lugarNota');if(b)b.innerHTML=imvLugarNotaHtml(pForm);
}
/* «Corrigir», no aviso da ficha: o formulário do imóvel com o foco no código
   da freguesia (imvAbrirNoCampo).
   Recebe: id — o id do imóvel.
   Devolve: nada — abre o formulário. */
function imvMatrizCorrigir(id){imvAbrirNoCampo(id,'p_freguesiaCodigo')}
/* Abre o formulário do imóvel numa pergunta: o toque dos avisos da
   Declaração (fisco-avisos.js) e do «Preencher» da ficha. O campo de uma
   dobra abre-a primeiro (o falhaCampo e o foco não chegam a um campo
   escondido); o de um seletor (sel) leva o foco ao botão dele.
   Recebe: pid — o id do imóvel; campo — o id do campo ('p_freguesiaCodigo',
   'p_room_parte_<id do quarto>', 'p_sub_parte'…).
   Devolve: nada — abre o formulário (a ficha só de leitura, a quem não pode editar). */
function imvAbrirNoCampo(pid,campo){
  if(!prop(pid))return;
  propModal(pid);
  imvFocarCampo(campo);
}
/* Leva o foco a um campo do formulário do imóvel aberto, com a dobra dele
   aberta e ao centro do ecrã.
   Recebe: campo — o id do campo (de um sel(), o do valor: o foco vai ao botão).
   Devolve: nada. */
function imvFocarCampo(campo){
  const id=String(campo||''),e=id?document.getElementById('selb_'+id)||document.getElementById(id):null;
  if(!e)return;
  const dobra=typeof e.closest==='function'?e.closest('.fold'):null;
  if(dobra&&dobra.id&&!dobra.classList.contains('open'))toggleFold(dobra.id.replace(/^fold_/,''));
  try{e.scrollIntoView({block:'center'})}catch(x){}
  try{e.focus({preventScroll:true})}catch(x){}
}
/* O interruptor «O imóvel fica fora de Portugal» de cada formulário aberto
   (D133, N058): ligado, pede o país e o código da tabela X, e esconde o que
   é só de Portugal (o grupo do Anexo F, a freguesia, o concelho, o
   distrito, o VPT, a afetação, o 6A e o 6B). Nasce ligado num imóvel com
   país; a escolha vive aqui até haver país escrito. null entre formulários
   (o propModal deita-a fora). */
let _imvForaPT=null;
/* O imóvel do formulário fica fora de Portugal: o interruptor ligado, ou um
   país escrito.
   Devolve: true ou false. */
function imvForaDePortugal(){
  const pid=(pForm&&pForm.id)||'',tem=!!paisDoImovel((pForm||{}).pais);
  if(!_imvForaPT||_imvForaPT.pid!==pid)_imvForaPT={pid,on:tem};
  return _imvForaPT.on||tem;
}
/* O imóvel do formulário é em Portugal (o contrário do imvForaDePortugal).
   Recebe: p — o imóvel do formulário.
   Devolve: true ou false. */
function imvEmPortugal(p){return p===pForm?!imvForaDePortugal():!paisDoImovel((p||{}).pais)}
/* O interruptor «O imóvel fica fora de Portugal» mudou: ligado, aparecem o
   país e o código; desligado, o imóvel é em Portugal e o país e o código
   saem (é a resposta da pessoa, não um campo escondido).
   Devolve: nada — repinta o formulário. */
function imvForaPTMudou(){
  collectProp();
  const on=chk('p_foraPT');
  imvForaDePortugal();_imvForaPT.on=on;
  if(!on){pForm.pais='';pForm.paisCodigo=''}
  repaintProp();
  /* ligado, o foco vai ao país, o campo que passou a faltar */
  if(on)try{const e=document.getElementById('p_pais');if(e&&e.focus)e.focus({preventScroll:true})}catch(x){}
}
/* O interruptor do país e, ligado, o país (obrigatório) e o código da
   tabela X (imvPaisHtml) — no primeiro grupo, por baixo da morada.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML do campo. */
function imvForaPTHtml(p){
  const on=imvForaDePortugal();
  return `<div class="imv-campo" data-parte="fora-pt"><label class="check"><input type="checkbox" role="switch" id="p_foraPT"${on?' checked':''} data-change="imvForaPTMudou()"> O imóvel fica fora de Portugal</label>
      ${on?`<label>País <span class="req">*</span><input id="p_pais" value="${esc(p.pais||'')}" placeholder="Ex: Espanha" autocomplete="off" data-input="imvPaisEscrito()"></label>
      <div id="imv_pais" class="imv-campo">${imvPaisHtml(p)}</div>`:''}</div>`;
}
/* O código do país e a frase do Anexo J de um imóvel fora de Portugal
   (D133, N105): a tabela X das instruções escreve muitos códigos com 1 ou 2
   algarismos (Brasil 76), e o campo aceita-os assim.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML (texto). */
function imvPaisHtml(p){
  return `<label>Código do país na tabela X (opcional)<input id="p_paisCodigo" value="${esc(p.paisCodigo||'')}" inputmode="numeric" maxlength="3" placeholder="Ex: 724" autocomplete="off"></label>
      <div class="hint u-mt-n4px">Um imóvel fora de Portugal não vai ao Anexo F: as rendas, os gastos e o imposto pago lá declaram-se no Anexo J (quadro 7A), com o código do país da tabela X das instruções (Espanha 724, França 250, Brasil 76). Sem freguesia, artigo, Modelo 2 nem recibos do Portal das Finanças.</div>`;
}
/* O país mudou no formulário: guarda-o em pForm (o código também), sem
   repintar — o foco fica no campo.
   Devolve: nada. */
function imvPaisEscrito(){
  const e=document.getElementById('p_paisCodigo');if(e)pForm.paisCodigo=String(e.value||'').trim();
  pForm.pais=val('p_pais');
}
/* O código do país como se grava: a tabela X escreve muitos sem os zeros da
   frente (Brasil 76, Bélgica 56), e o Anexo J leva três algarismos — 1 a 3
   algarismos ganham os zeros (N105); o resto fica como está, para o erro.
   Recebe: v — o que está no campo.
   Devolve: o texto. */
function imvCodigoPais(v){const s=String(v==null?'':v).trim();return /^\d{1,3}$/.test(s)?s.padStart(3,'0'):s}
/* O que está mal no país do formulário: com o interruptor ligado, o país é
   obrigatório e não pode ser Portugal (o «PT» levava o imóvel ao Anexo J);
   o código da tabela X, se escrito, são 1 a 3 algarismos (imvCodigoPais,
   dados.js:codigoDoPais).
   Recebe: p — o imóvel do formulário.
   Devolve: {campo, msg} ou null. */
function imvPaisErro(p){
  if(!p)return null;
  if(p===pForm&&imvForaDePortugal()){
    const e=document.getElementById('p_pais'),cru=String((e&&e.value)||p.pais||'').trim();
    if(/^(pt|prt|portugal)\.?$/i.test(cru))return {campo:'p_pais',msg:'Um imóvel em Portugal não leva país: desliga «O imóvel fica fora de Portugal».'};
    if(!paisDoImovel(p.pais))return {campo:'p_pais',msg:'Escreve o país onde fica o imóvel.'};
  }
  if(!paisDoImovel(p.pais)||!String(p.paisCodigo||'').trim())return null;
  return codigoDoPais(imvCodigoPais(p.paisCodigo))?null:{campo:'p_paisCodigo',msg:'O código do país são 1 a 3 algarismos, como na tabela X das instruções do Anexo J (o Brasil é 76).'};
}
/* Um benefício do quadro 6 tal como a versão das regras do ano o escreve
   (irs-AAAA.js:beneficios): as condições e os textos vêm de lá.
   Recebe: id — 'reab71' (6A) ou 'lojaHistoria' (6B).
   Devolve: o objeto da versão do ano corrente, ou null. */
function imvBeneficio(id){return (irsAno(YEAR).beneficios||[]).find(b=>b&&b.id===id)||null}
/* Uma data das regras escrita por extenso: «6 de outubro de 2023».
   Recebe: d — 'AAAA-MM-DD'.
   Devolve: o texto ('' sem data). */
function imvDiaPorExtenso(d){const s=String(d||''),dm=irsDiaMes(s);return dm?dm+' de '+s.slice(0,4):''}
/* As afetações da caderneta que não são habitação: só nelas se pergunta pela
   Loja com História (o 6B é de imóveis não habitacionais). */
const IMV_NAO_HABITACAO=['comercio','servicos','industria','outros'];
/* Os benefícios do quadro 6 que são do imóvel (D117, D121): o imóvel
   reabilitado (6A), com o tipo, o início e a conclusão, o certificado da
   câmara e a data de aquisição (diz se já eras dono no dia que a versão
   escreve), e a Loja com História (6B), só num imóvel não habitacional (ou já
   marcado, para se poder desmarcar). As condições lê-as o motor
   (irs.js:irsBeneficiosAvaliados); aqui escreve-se o que ele usa.
   Cada um só quando conta (N058): o 6A num imóvel em Portugal, que não é
   rústico (o tipo nasce «—»: em branco pergunta-se), de arrendamento
   (imvArrenda — o destino ou rendas num ano que a Declaração resume) e de
   quem é dono; a dica da lei só depois de uma resposta que não seja «Não».
   O 6B em Portugal e de quem é dono. Marcados, ficam sempre à vista (e
   nunca saem sozinhos: a marca de rendas já recebidas tem efeito).
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML (texto). */
function imvBeneficiosHtml(p){
  const R=p.reabilitacao||{},b=imvBeneficio('reab71'),l=imvBeneficio('lojaHistoria');
  const pt=imvEmPortugal(p),dono=!imvSubAtivo(p);
  const tipos=[{v:'',label:'Não'},{v:'aru',label:'Sim, numa área de reabilitação urbana (ARU)'},{v:'nrau',label:'Sim, arrendado no Novo Regime do Arrendamento Urbano (NRAU) e reabilitado'}];
  const reab=R.tipo||(pt&&dono&&p.tipoPredio!=='R'&&imvArrenda(p))?`<label>Imóvel reabilitado (quadro 6A)${sel('p_reabTipo',R.tipo||'',tipos,'imvReabMudou','rascunho')}</label>
      ${R.tipo?`<div class="row">
        <label>Início da reabilitação <span class="req">*</span><input id="p_reabInicio" type="date" value="${esc(R.inicio||'')}"></label>
        <label>Conclusão <span class="req">*</span><input id="p_reabConclusao" type="date" value="${esc(R.conclusao||'')}"></label></div>
      <label class="check"><input type="checkbox" role="switch" id="p_reabCertificado"${R.certificado?' checked':''}> Tenho o certificado da câmara do início e da conclusão</label>
      <div class="hint u-mt-n4px">${b?esc(b.texto)+' A data de aquisição, em Valores, diz se o imóvel já era teu'+(b.donoEm?' a '+imvDiaPorExtenso(b.donoEm):'')+'.'+(b.aviso?' '+esc(b.aviso):''):''}</div>`:''}`:'';
  const loja=l&&(p.lojaComHistoria||(pt&&dono&&IMV_NAO_HABITACAO.indexOf(p.afetacao)>-1))?`<label class="check"><input type="checkbox" role="switch" id="p_lojaHistoria"${p.lojaComHistoria?' checked':''}> Reconhecido como Loja com História (Lei 42/2017)</label>
      <div class="hint u-mt-n4px">${esc(l.texto)} Quadro 6B.</div>`:'';
  return reab+loja;
}
/* O tipo da reabilitação mudou: com «Não» os dados dela escondem-se (e saem ao
   guardar); com um tipo, aparecem o início, a conclusão e o certificado.
   Devolve: nada — repinta o formulário. */
function imvReabMudou(){collectProp();repaintProp()}
/* A afetação mudou: mostra (ou esconde) a Loja com História.
   Devolve: nada — repinta o formulário. */
function imvAfetacaoMudou(){collectProp();repaintProp()}
/* O que falta no imóvel reabilitado (6A) marcado: o início e a conclusão (a
   conclusão não antes do início) e a data de aquisição, que diz se já eras
   dono no dia da versão (PIV 28153).
   Recebe: p — o imóvel do formulário.
   Devolve: {campo, msg} ou null. */
function imvReabErro(p){
  const R=(p&&p.reabilitacao)||{};
  if(!R.tipo)return null;
  if(!dataExiste(String(R.inicio||'')))return {campo:'p_reabInicio',msg:'Indica quando começou a reabilitação.'};
  if(!dataExiste(String(R.conclusao||'')))return {campo:'p_reabConclusao',msg:'Indica quando ficou concluída a reabilitação.'};
  if(R.conclusao<R.inicio)return {campo:'p_reabConclusao',msg:'A conclusão é antes do início.'};
  const b=imvBeneficio('reab71'),dono=b&&b.donoEm?imvDiaPorExtenso(b.donoEm):'';
  // quem não vê os valores (KAN-449) não tem a data: o servidor guarda a do dono
  if(pode(p.id,'report.view')&&!dataExiste(String(p.purchaseDate||'')))return {campo:'p_purchaseDate',msg:'Indica a data de aquisição: o 6A só vale se o imóvel já era teu'+(dono?' a '+dono:'')+'.'};
  return null;
}
/* O fim do Guardar do formulário do imóvel, já validado: as hipotecas com
   nome, a reabilitação e o país na forma guardada, o imóvel na base, os
   planeados da ficha, a pergunta das prestações
   em falta e o aviso, que diz quantos planeados nasceram e, a editar, leva
   «Ver» para os Planeados. Fecha a janela de cima, que é a do formulário (a
   pergunta «Desde quando?» fecha a dela antes de chamar).
   Recebe: id — o id com que o formulário abriu ('' ou nada num imóvel novo).
   Devolve: nada. */
function imvGravarFormulario(id){
  (pForm.loans||[]).forEach(l=>{l.name=l.name||l.bank||'Hipoteca'});   /* a recorrência identifica-se pelo nome */
  /* os campos da ronda 2 na forma do dados.js:normProp: a reabilitação desmarcada
     sai inteira, e o código do país só fica com país */
  if(!(pForm.reabilitacao||{}).tipo)pForm.reabilitacao={tipo:'',inicio:'',conclusao:'',certificado:false};
  pForm.pais=paisDoImovel(pForm.pais);pForm.paisCodigo=pForm.pais?codigoDoPais(imvCodigoPais(pForm.paisCodigo)):'';
  /* a renda da parte subarrendada só conta com «Só uma parte» (N023); a parte
     de cada quarto, um número até 100 ou nada (KAN-152) */
  const sub=pForm.subarrendamento||{};if(sub.parte!=='parte')sub.rendaParte=0;
  (pForm.rooms||[]).forEach(r=>{const v=imvParteDoQuarto(r.parte);r.parte=typeof v==='number'?v:null});
  delete pForm.parteArrendada;
  /* ligado e desligado antes de guardar: a casa que não tinha o campo continua sem ele */
  if(pForm.anterior1951===false&&(prop(pForm.id)||{}).anterior1951===undefined)delete pForm.anterior1951;
  /* a pergunta pelas prestações desde o início (creditos.js) cria movimentos numa hipoteca:
     corre com os Créditos e os Movimentos ligados nesta conta; o planeado da prestação só
     com os Planeados */
  const historia=servicoLigado('credits')&&servicoLigado('transactions');
  const antes=historia?loanStartsAntes(prop(pForm.id)):null;   /* antes de trocar o objeto na db */
  const i=db.properties.findIndex(x=>x.id===pForm.id);
  if(i<0)db.properties.push(pForm);else db.properties[i]=pForm;
  /* os planeados da ficha (IMI, condomínio, seguro) e os das hipotecas são dos
     Planeados; o IMI dos outros imóveis dos mesmos donos segue a nota deles (KAN-231) */
  const havia=new Set((db.recurring||[]).map(r=>r.id));
  if(servicoLigado('recurring')){syncPropRecs(pForm);syncImiDosOutros(pForm.id);syncAllLoanRecs()}
  const novos=(db.recurring||[]).filter(r=>!havia.has(r.id)).length;
  save();closeModal();render();
  const casa=pForm;
  if(historia)perguntarPrestacoesEmFalta(casa,antes);
  /* o aviso vem depois da pergunta das prestações: aberta, ele não leva
     «Ver» por cima dela (componentes.js:avisoComVer) */
  const nasceram=!novos?'':novos===1?' Nasceu 1 planeado.':' Nasceram '+novos+' planeados.';
  if(!id)avisoComVer('Imóvel adicionado.'+nasceram,'properties',()=>propView(casa.id));
  else if(novos)avisoComVer('Imóvel guardado.'+nasceram,'recurring',()=>closeAllModals());
  else toast('Imóvel guardado.');
}
/* ---- a data de compra: o dia antes do qual a casa não tem história ----
   Um contrato, um movimento ou uma hipoteca de uma casa não começam antes de
   ela ser comprada (decisão do Martinho, ticket de QA a3a6d2d4: um contrato
   «desde 1870» numa casa comprada em 2020 pedia 600 rendas em atraso). Sem
   data de compra na ficha não há limite. A regra vive aqui, com a casa; quem
   a usa fora dos serviços que requerem os Imóveis (os Movimentos, os
   Planeados) perguntam primeiro se os Imóveis estão ligados. */
/* A data de compra de um imóvel, já validada.
   Recebe: casa — o imóvel (objeto, o do formulário) ou o id dele.
   Devolve: 'AAAA-MM-DD' (texto), ou '' sem imóvel ou sem data de compra. */
function dataDeCompra(casa){
  const p=casa&&typeof casa==='object'?casa:(casa?prop(casa):null);
  const d=String((p||{}).purchaseDate||'');
  return /^\d{4}-\d{2}-\d{2}$/.test(d)?d:'';
}
/* A pergunta que os formulários fazem: esta data é antes da compra da casa?
   Recebe: casa — o imóvel (objeto) ou o id dele; dataISO — a data a conferir
   ('AAAA-MM-DD'; vazia não se confere).
   Devolve: a data de compra como se escreve em Portugal (DD/MM/AAAA) quando
   dataISO é anterior a ela; '' quando vale (igual ou depois, sem data, sem
   data de compra). */
function antesDaCompra(casa,dataISO){
  const c=dataDeCompra(casa),d=String(dataISO||'').slice(0,10);
  return c&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<c?dPT(c):'';
}
/* A primeira hipoteca do formulário que começa antes da compra da casa. Só
   conta o início novo ou mudado: uma hipoteca antiga que já estava antes
   (gravada antes da regra, ou cuja data de compra mudou depois) continua a
   gravar-se quando se mexe noutro campo.
   Recebe: p — o imóvel do formulário (pForm, com as hipotecas e a data de
   compra que estão no ecrã); antes — o mesmo imóvel como está na base (null
   num imóvel novo).
   Devolve: {id, msg} — o id da hipoteca e a frase do erro —, ou null. */
function creditoAntesDaCompra(p,antes){
  const velhos={};((antes||{}).loans||[]).forEach(l=>{velhos[l.id]=l.start||''});
  const l=((p||{}).loans||[]).find(x=>x.start&&x.start!==velhos[x.id]&&antesDaCompra(p,x.start));
  return l?{id:l.id,msg:'O imóvel foi comprado a '+antesDaCompra(p,l.start)+': a hipoteca não pode começar antes.'}:null;
}
/* O atributo min de um campo de data, a data de compra: o calendário do
   browser deixa de oferecer os dias de antes. Não se põe quando o valor
   gravado já está antes (um registo antigo): o campo não nasce inválido.
   Recebe: casa — o imóvel (objeto) ou o id dele; valor — o que o campo
   mostra ('AAAA-MM-DD' ou '').
   Devolve: ' min="AAAA-MM-DD"' (texto, com o espaço à frente), ou ''. */
function minDaCompra(casa,valor){
  const c=dataDeCompra(casa);
  return c&&!(valor&&String(valor)<c)?` min="${esc(c)}"`:'';
}
/* O corpo da ficha de um imóvel: o que se sabe sobre ele, para ler, como a
   prancheta M-Imovel — a capa (a primeira foto, ou o mosaico) com quantas
   fotos há, a morada e os selos, os donos com as quotas e quem deve a quem,
   o pedido pendente para transferir o controlo (imvTrfNaFicha), as ações rápidas, o cartão dos números, os por confirmar, os quartos ou o
   contrato, as hipotecas, as despesas fixas, as tarefas, os dados oficiais
   e fiscais e o anúncio. O título é o da janela; o «Editar» é o do rodapé, e
   só existe para quem pode (propView).

   O que é sempre visível (morada, destino, quartos, donos) e o resto conforme
   o cargo — fotos com file.view, valores e a linha fiscal com report.view,
   hipotecas com loan.view. Nunca as quotas nem os comentários dos donos a quem
   colabora: o servidor já não os manda. E conforme os serviços ligados nesta
   conta: o estado e os contratos são dos Contratos, as hipotecas dos Créditos,
   as despesas fixas e os por confirmar dos Planeados, as ações de cada um
   do seu — desligados, a ficha não os mostra.
   Recebe: id — o id do imóvel.
   Devolve: o HTML do corpo, ou vazio se o imóvel já não existir. */
function propFicha(id){
  const p=prop(id);if(!p)return '';
  const v={ct:pode(id,'contract.view')&&servicoLigado('contracts'),loan:pode(id,'loan.view')&&servicoLigado('credits'),
    rep:pode(id,'report.view'),file:pode(id,'file.view')};
  const c=cargoDe(id);
  const cartoes=[imvPorConfirmar(p,c),imvQuartos(p,v.ct),imvContratos(p,v.ct),v.loan?imvHipotecas(p):'',imvFixas(p,c),imvQuotasCartao(p,c),
    tfCartaoDaFicha('imovel',id),imvRegistais(p,v.rep),
    p.listing?`<div class="card imv-sec"><div class="imv-sec-cab"><h3>Anúncio</h3></div><p class="imv-texto">${esc(p.listing)}</p></div>`:''].filter(Boolean).join('');
  return `<div class="imv-ficha">
    ${imvCapaDaFicha(p,v.file)}
    ${imvTopoDaFicha(p,v.ct,c)}
    ${imvTrfNaFicha(p)}
    ${c.dono?'':imvNotaDeColaborador(p,c)}
    ${imvAcoesRapidas(p,c)}
    ${imvNumerosDaFicha(p,v)}
    ${cartoes?`<div class="imv-grelha">${cartoes}</div>`:''}
  </div>`;
}
/* A capa da ficha: a primeira foto (o depois do propView pinta-a, pelo id
   th_) por cima do mosaico do imóvel, e o botão que abre a galeria com
   quantas fotos há.

   Com fotos, a capa toda abre a galeria: quem vê uma fotografia toca nela, e
   só o «N fotos» no canto abria. É um botão à parte, irmão do «N fotos» e por
   baixo dele (nunca um botão dentro de outro), a cobrir a capa. Para o
   teclado e para o leitor de ecrã a porta continua a ser o «N fotos», que diz
   quantas há: o da capa fica fora da ordem do Tab (tabindex -1), para não
   haver duas paragens seguidas que fazem o mesmo, mas tem nome.
   Recebe: p — o imóvel; vFile — se o cargo deixa ver as fotos.
   Devolve: o HTML da capa. */
function imvCapaDaFicha(p,vFile){
  const fs=vFile?(p.photos||[]):[],f=fs[0],abre=`data-toca="camada" data-click="imvGaleria('${jsq(p.id)}')"`;
  return `<div class="imv-fcapa mosaico ${imvMosaico(p)}${f?' pcover':''}"${f?` id="th_${esc(f.id)}"`:''}>
    ${fs.length?`<button type="button" class="imv-capa-abre" tabindex="-1" aria-label="Ver as fotos" ${abre}></button>
    <button type="button" class="imv-fotos-btn" ${abre}>${ic('photo',16)} ${fs.length} foto${fs.length===1?'':'s'}</button>`:''}</div>`;
}
/* A morada, os selos (o estado, o destino, os contratos por começar, os
   colaboradores) e a linha dos donos: as quotas e, entre donos, quem deve a
   quem (saldos.js:settlePlan). As quotas e as contas são dos donos: a quem
   colabora só os nomes que o servidor mandou.
   Recebe: p — o imóvel; vCt — se o estado se pode mostrar; c — o cargo (acessos.js:cargoDe).
   Devolve: o HTML do topo. */
function imvTopoDaFicha(p,vCt,c){
  const st=vCt?propStatus(p):null;
  const destino=p.use==='proprio'?(st?'':'Uso próprio'):'Arrendamento · '+(p.rentalMode==='quartos'?'por quartos':'imóvel inteiro');
  const futuros=vCt?contractsOf(p.id).filter(x=>ctEstado(x)==='futuro').length:0;
  const selos=[imvSeloVenda(p),st&&!imovelVendido(p)?`<span class="badge ${imvCorDoEstado(st.key)}">${esc(st.label)}</span>`:'',destino?`<span class="badge grey">${destino}</span>`:'',
    futuros?`<span class="badge">${futuros===1?'1 contrato por começar':futuros+' contratos por começar'}</span>`:'',seloColaboradores(p)].join('');
  const donos=(p.ownerIds||[]).map(owner).filter(Boolean);
  let linha='';
  if(c.dono&&donos.length){
    /* com os donos fora da app, a quota de cada um é a da casa toda (saldos.js:quotasFiscais) */
    const fora=quotasForaLimpos(p.comproprietariosFora)||[];
    const sh2=donos.length>1||fora.length?quotasFiscais(p,''):null;
    linha=donos.map(o=>esc(o.name)+(sh2?' '+pct(sh2[o.id]||0,0):''))
      .concat(fora.map(f=>esc(f.nome)+' '+pct(f.quota/100,0)+' (fora da app)')).join(' · ');
    const primeiro=oid=>{const o=owner(oid);return o?o.name.split(' ')[0]:''};
    const contas=donos.length>1?settlePlan(ownerBalances(p.id)).filter(t=>primeiro(t.from)&&primeiro(t.to))
      .map(t=>`${esc(primeiro(t.from))} deve ${euro2(t.amount)} a ${esc(primeiro(t.to))}`):[];
    if(contas.length)linha+=` <span class="small">· ${contas.join(' · ')}</span>`;
  }else if(ownerNames(p))linha=esc(ownerNames(p));
  return `<div class="imv-ftopo">
    <p class="imv-fmorada">${esc(p.address||'Sem morada')}</p>
    ${selos?`<div class="imv-selos">${selos}</div>`:''}
    ${linha?`<p class="imv-donos num">${linha}</p>`:''}</div>`;
}
/* A nota de quem colabora: de quem é o imóvel, o cargo e o que ele deixa
   fazer aqui. O «Editar a ficha» é o «Editar» do rodapé.
   Recebe: p — o imóvel; c — o cargo (acessos.js:cargoDe).
   Devolve: o HTML da nota. */
function imvNotaDeColaborador(p,c){
  const id=p.id,dono=p._sharedFrom||(p._ownerUserId?nomeUtilizador(p._ownerUserId):'');
  const podes=frasePodesNoImovel(id),acoes=acoesNoImovel(id).filter(a=>a.perm!=='house.edit');
  return `<div class="hint imv-nota">${dono?'Imóvel de <b>'+esc(dono)+'</b>. ':''}Colaboras${c.nome?' como <b>'+esc(c.nome)+'</b>':' neste imóvel'}${pode(id,'house.edit')?'.':acoes.length?' — os dados do imóvel são só de leitura.':' — a ficha é só de leitura.'}`
    +(podes?`<span class="imv-nota-podes">${esc(podes)}</span>`:'')+'</div>';
}
/* As ações rápidas da ficha, em chips, só as que o cargo e os serviços
   ligados deixam: à frente e aceso, «Movimentos · N» (os do imóvel); ao
   dono, «Novo contrato» (num imóvel de arrendamento que não foi vendido), «Registar despesa» e
   «Pagamento da hipoteca» (com hipoteca viva e podendo abater capital —
   acessos.js:motivoCredito); a quem colabora, as do cargo
   (acessos.js:acoesNoImovel). Um
   chip que muda de ecrã fecha antes a ficha, senão ela ficava por cima.
   Recebe: p — o imóvel; c — o cargo (acessos.js:cargoDe).
   Devolve: o HTML da fila de chips, ou ''. */
function imvAcoesRapidas(p,c){
  const id=p.id,q=jsq(id),a=[];
  if(c.dono){
    if(servicoLigado('contracts')&&p.use==='investimento'&&!imovelVendido(p)&&pode(id,'contract.add'))a.push({rotulo:'Novo contrato',icon:'plus',toca:'camada',act:`ctModal(null,'${q}')`});
    if(servicoLigado('transactions')&&pode(id,'tx.add'))a.push({rotulo:'Registar despesa',icon:'dn',toca:'camada',act:`despesaNoImovel('${q}')`});
    if(servicoLigado('credits')&&servicoLigado('transactions')&&liveLoans(p).length&&!motivoCredito(id))
      a.push({rotulo:'Pagamento da hipoteca',icon:'bank',toca:'camada',act:`pagamentoNoImovel('${q}')`});
  }else acoesNoImovel(id).filter(x=>x.perm!=='house.edit').forEach(x=>a.push({rotulo:x.rotulo,icon:x.icon,toca:x.toca,act:x.act}));
  /* o «Movimentos · N» vai à frente e aceso: é o que mais se procura na
     ficha, e no fim da fila, que rola de lado, ficava fora de vista */
  if(servicoLigado('transactions')&&pode(id,'tx.view')){const n=db.transactions.filter(t=>t.propertyId===id).length;
    a.unshift({rotulo:'Movimentos'+(n?' · '+n:''),aria:'Ver os movimentos deste imóvel'+(n?' ('+n+')':''),icon:'lista',toca:'ecra',destaque:true,act:`verMovimentosDoImovel('${q}')`})}
  if(!a.length)return '';
  return `<div class="chips-fila imv-acoes" role="group" aria-label="Ações rápidas">${a.map(x=>
    `<button type="button" class="chip${x.destaque?' on destaque':''}"${x.aria?` aria-label="${esc(x.aria)}"`:''} data-toca="${x.toca}" data-click="${x.toca==='ecra'?'closeAllModals();':''}${x.act}">${ic(x.icon,16)} ${esc(x.rotulo)}</button>`).join('')}</div>`;
}
/* O cartão dos números da ficha, cada um só se o cargo e os serviços o
   deixam ver: a renda em vigor e a yield (dos Contratos), o valor de mercado
   e — sem renda — o de aquisição (os valores), e o que está em dívida nas
   hipotecas (dos Créditos).
   Recebe: p — o imóvel; v — {ct, rep, loan}.
   Devolve: o HTML do cartão, ou '' sem nenhum número para mostrar. */
function imvNumerosDaFicha(p,v){
  const rent=v.ct?rentOf(p):0,ls=v.loan?liveLoans(p):[],cel=[];
  if(rent>0)cel.push(['Renda em vigor',euro2(rent)+'<span class="small">/mês</span>']);
  if(rent>0&&v.rep&&p.value)cel.push(['Rentabilidade bruta',pct(rent*12/p.value)]);
  if(v.rep)cel.push(['Valor de mercado',p.value?euro(p.value):'—']);
  if(v.rep&&!(rent>0))cel.push(['Valor de aquisição',p.purchase?euro(p.purchase):'—']);
  if(ls.length)cel.push(['Em dívida · '+(ls.length===1?'1 hipoteca':ls.length+' hipotecas'),euro(debtOf(p))]);
  if(!cel.length)return '';
  return `<div class="card imv-numeros num">${cel.map(([k,x])=>`<div class="imv-cel"><span class="small">${k}</span><b class="disp">${x}</b></div>`).join('')}</div>`;
}
/* O cabeçalho de um cartão da ficha: o título e, à direita, uma nota curta
   ou um selo.
   Recebe: titulo — o texto (por escapar); dir (opcional) — HTML do que vai à direita.
   Devolve: o HTML do cabeçalho. */
function imvCab(titulo,dir){return `<div class="imv-sec-cab"><h3>${esc(titulo)}</h3>${dir||''}</div>`}
/* Os por confirmar deste imóvel (dos Planeados), cada um com o selo do
   atraso e o «Confirmar» de um toque para quem pode; tocar no texto da linha
   revê-o antes (planeados.js:confirmRec). Usa as perguntas dos Planeados
   (recActive, recIsLate, recusaConfirmar, recSemCredito, recCreditoPago) e
   nada antes de se saber o estado do servidor.
   O alvo de «rever» é o bloco do texto, e o «Confirmar» é irmão dele, fora:
   com a linha inteira tocável (o tornarFocavel dá-lhe role="button"), o botão
   ficava dentro de outro botão, e para um leitor de ecrã os filhos de um
   botão são só texto — o «Confirmar» podia nem ser anunciado. A renda que
   pede o recibo eletrónico (planeados.js:recPedeRecibo) tem também
   «Confirmar e emiti o recibo» (planeados.js:recConfirmarComRecibo, N062):
   os dois botões numa fila por baixo do texto, que no telemóvel não cabem
   ao lado dele.
   Recebe: p — o imóvel; c — o cargo (acessos.js:cargoDe).
   Devolve: o HTML do cartão, ou '' sem nada por confirmar. */
function imvPorConfirmar(p,c){
  if(!servicoLigado('recurring')||!sabemosOEstado())return '';
  if(!c.dono&&!pode(p.id,'rec.view'))return '';
  const rs=recActive().filter(r=>r.tx&&r.tx.propertyId===p.id);
  if(!rs.length)return '';
  const linhas=rs.map(r=>{
    const late=recIsLate(r),conf=!recusaConfirmar(r)&&!recSemCredito(r)&&!recCreditoPago(r),q=jsq(r.id);
    const recibo=conf&&recPedeRecibo(r);
    const ok=conf?`<button type="button" class="btn sm primary" data-toca="dados" data-click="quickConfirmRec('${q}')">Confirmar</button>`:'';
    return `<div class="imv-linha imv-pend${recibo?' imv-pend-recibo':''}">
      <div class="imv-linha-txt tap" data-toca="camada" data-click="confirmRec('${q}')"><b>${esc(r.name)}</b><span class="small num">${dPT(r.next)}${r.until&&r.until!==r.next?' – '+dPT(r.until):''}${r.tx.amount?' · '+euro2(r.tx.amount):''}</span>${recPorPagarTexto(r)?'<span class="small num"><b class="amber">'+esc(recPorPagarTexto(r))+'</b></span>':''}
        <span class="badge${late?' red':''}">${late?'Em atraso':'Por confirmar'}</span></div>
      ${recibo?`<div class="imv-botoes">${ok}<button type="button" class="btn sm" data-toca="dados" data-click="recConfirmarComRecibo('${q}')">Confirmar e emiti o recibo</button></div>`:ok}</div>`;
  }).join('');
  return `<div class="card imv-sec">${imvCab('Por confirmar',`<span class="small num">${recNPorConfirmar(rs)}</span>`)}${linhas}</div>`;
}
/* Uma linha de contrato num cartão da ficha: o quarto (ou o rótulo), quem lá
   mora e até quando (ou desde quando), a renda; tocar abre a ficha do
   contrato (contrato.js:ctView). Um contrato que ainda não começou diz-o, e um
   com o fim marcado (registos.js:ctFimMarcado) diz o dia em que termina.
   Recebe: ct — o contrato; rotulo — o nome do quarto ('' num imóvel inteiro:
   a linha leva então o nome de quem lá mora); parte (opcional) — a parte da
   casa do quarto, já em texto («18 % da casa», KAN-152).
   Devolve: o HTML da linha. */
function imvLinhaContrato(ct,rotulo,parte){
  const futuro=ctEstado(ct)==='futuro';
  const quando=futuro?(ct.start?'a partir de '+dPT(ct.start):''):ctFimMarcado(ct)?'termina a '+dPT(ctFimMarcado(ct)):ct.end?'até '+dPT(ct.end):ct.start?'desde '+dPT(ct.start):'';
  const sub=(rotulo?[esc(ctNames(ct)),quando,esc(parte||'')]:[quando]).filter(Boolean).join(' · ');
  return `<div class="imv-linha tap" data-toca="camada" data-click="ctView('${jsq(ct.id)}')">
    <div class="imv-linha-txt"><b>${esc(rotulo||ctNames(ct))}</b>${sub?`<span class="small num">${sub}</span>`:''}${futuro?'<span class="badge">Por começar</span>':''}</div>
    <b class="num">${euro2(ct.rent)}</b><span class="seta">${ic('chevR',18)}</span></div>`;
}
/* O cartão dos quartos de um imóvel por quartos: quantos estão arrendados e,
   quarto a quarto, o contrato (ou «Livre», com o «Novo contrato» e o
   «Marcar visita» para quem pode — a visita já com ESSE quarto, que foi onde
   se tocou: com a casa inteira por omissão, num imóvel com dois quartos
   livres era preciso escolher de novo). Sem poder ver os contratos, só os nomes
   dos quartos — o que o servidor não manda não se adivinha. Cada quarto diz
   a parte da casa que lhe foi escrita (KAN-152).
   Recebe: p — o imóvel; vCt — se o cargo e os serviços deixam ver os contratos.
   Devolve: o HTML do cartão, ou ''. */
function imvQuartos(p,vCt){
  const rooms=p.rooms||[];
  if(p.use!=='investimento'||p.rentalMode!=='quartos'||!rooms.length)return '';
  const parte=r=>{const v=imvParteDoQuarto(r.parte);return typeof v==='number'?dec(v)+'% da casa':''};
  if(!vCt)return `<div class="card imv-sec">${imvCab('Quartos',`<span class="small num">${rooms.length}</span>`)}${rooms.map(r=>`<div class="imv-linha"><div class="imv-linha-txt"><b>${esc(r.name||'Quarto')}</b>${parte(r)?`<span class="small num">${esc(parte(r))}</span>`:''}</div></div>`).join('')}</div>`;
  const vivos=contractsOf(p.id).filter(ctVivo),q=jsq(p.id);
  const podeCt=servicoLigado('contracts')&&pode(p.id,'contract.add'),podeVis=servicoLigado('visits')&&pode(p.id,'visit.add');
  let ocupados=0;
  const linhas=rooms.map(r=>{
    const ct=vivos.find(x=>x.roomId===r.id&&isActive(x))||vivos.find(x=>x.roomId===r.id);
    if(ct){if(isActive(ct))ocupados++;return imvLinhaContrato(ct,r.name||'Quarto',parte(r))}
    const botoes=[podeVis?`<button type="button" class="btn sm" data-toca="camada" data-click="marcarVisitaNoImovel('${q}','${jsq(r.id)}')">Marcar visita</button>`:'',
      podeCt?`<button type="button" class="btn sm" data-toca="camada" data-click="contratoNoQuarto('${q}','${jsq(r.id)}')">Novo contrato</button>`:''].join('');
    return `<div class="imv-linha imv-livre"><div class="imv-linha-txt"><b>${esc(r.name||'Quarto')}</b><span class="small">${['Sem contrato',parte(r)].filter(Boolean).map(esc).join(' · ')}</span></div>
      <span class="badge amber">Livre</span>${botoes?`<div class="imv-botoes">${botoes}</div>`:''}</div>`;
  });
  vivos.filter(x=>!x.roomId||!rooms.some(r=>r.id===x.roomId)).forEach(x=>linhas.push(imvLinhaContrato(x,'Sem quarto')));
  return `<div class="card imv-sec">${imvCab('Quartos',`<span class="small num">${ocupados} de ${rooms.length} arrendados</span>`)}${linhas.join('')}</div>`;
}
/* O cartão do contrato de um imóvel arrendado inteiro: os contratos em vigor
   e os que ainda não começaram, um por linha. Por quartos, é o cartão dos
   quartos que os mostra. Num imóvel de «Uso próprio» com contratos que não
   acabaram, o cartão continua, com a nota de que as rendas deles contam na
   Declaração e de que se terminam na ficha de cada um (N129): mudar o
   destino não termina um contrato, e a ficha não pode esconder o que conta.
   Recebe: p — o imóvel; vCt — se o cargo e os serviços deixam ver os contratos.
   Devolve: o HTML do cartão, ou '' sem contratos. */
function imvContratos(p,vCt){
  const proprio=p.use!=='investimento';
  if(!vCt||(!proprio&&p.rentalMode==='quartos'))return '';
  const vivos=contractsOf(p.id).filter(ctVivo);if(!vivos.length)return '';
  const nA=vivos.filter(isActive).length,nF=vivos.length-nA;
  const sub=[nA?nA+' em vigor':'',nF?nF+' por começar':''].filter(Boolean).join(' · ');
  const nota=proprio?`<p class="small imv-texto">O imóvel está em «Uso próprio», mas ${vivos.length===1?'este contrato não acabou: as rendas dele contam':'estes contratos não acabaram: as rendas deles contam'} no IRS. ${vivos.length===1?'Se acabou, termina-o na ficha do contrato':'Os que acabaram terminam-se na ficha de cada um'}, com o dia e o motivo.</p>`:'';
  return `<div class="card imv-sec">${imvCab(vivos.length===1?'Contrato':'Contratos',`<span class="small">${sub}</span>`)}${nota}${vivos.map(x=>imvLinhaContrato(x,p.rentalMode==='quartos'?imvNomeDoQuarto(p,x):'')).join('')}</div>`;
}
/* O nome do quarto de um contrato, para a linha do cartão dos contratos de
   um imóvel por quartos que passou a «Uso próprio».
   Recebe: p — o imóvel; c — o contrato.
   Devolve: o nome ('' sem quarto: a linha leva quem lá mora). */
function imvNomeDoQuarto(p,c){const r=(p.rooms||[]).find(x=>x.id===c.roomId);return r?(r.name||'Quarto'):''}
/* Um cartão por hipoteca (dos Créditos): o tipo de taxa, a taxa e as
   prestações por pagar, a prestação e o que está em dívida hoje, e os botões
   do plano de amortização (creditos.js:amortModal) e da ficha da hipoteca
   com os documentos (creditos.js:mortView).
   Recebe: p — o imóvel.
   Devolve: o HTML dos cartões, ou '' sem hipotecas. */
function imvHipotecas(p){
  const q=jsq(p.id);
  return loansOf(p).map(l=>{
    const viva=Number(l.outstanding)>0,calc=viva?loanCalc(l):null,nd=(l.files||[]).length,lq=jsq(l.id);
    return `<div class="card imv-sec">${imvCab('Hipoteca · '+loanName(l),`<span class="badge loan">${esc(RATE[l.type]||'Taxa')}</span>`)}
      <div class="imv-sec-corpo">
        <p class="small num">${esc(rateLabel(l))}${calc?' · '+calc.n+' prestações por pagar':' · liquidada'}</p>
        ${calc?`<div class="imv-par num"><div><span class="small">Prestação</span><b>${euro2(calc.total)}<span class="small">/mês</span></b></div>
          <div><span class="small">Em dívida hoje</span><b>${euro(l.outstanding)}</b></div></div>`:''}
        <div class="imv-botoes">${viva?`<button type="button" class="btn sm" data-toca="camada" data-click="amortModal('${q}','${lq}')">Plano de amortização</button>`:''}
          <button type="button" class="btn sm" data-toca="camada" data-click="mortView('${q}','${lq}')">${nd?nd+(nd===1?' documento':' documentos'):'Ver hipoteca'}</button></div>
      </div></div>`;
  }).join('');
}
/* O cartão das despesas fixas (o IMI, o condomínio e o seguro da ficha), que
   viram planeados: uma linha por despesa com quando se paga e quanto. Os
   meses do IMI são os dos planeados que o imóvel tem (os que se pedem, também
   num imóvel de outra conta); sem eles, os das prestações pela nota de cada
   dono (planeados.js:imiPlanoDaCasa, KAN-231). É dos Planeados, e vê-o quem
   é dono ou vê planeados. Quem edita a ficha tem o cartão mesmo sem nenhuma
   despesa escrita, com o botão que abre só estes campos (imvFixasAbrir): no
   fundo do formulário do imóvel ninguém os procurava. Num imóvel vendido, só
   com despesas.
   Recebe: p — o imóvel; c — o cargo (acessos.js:cargoDe).
   Devolve: o HTML do cartão; '' sem despesas a quem não edita. */
function imvFixas(p,c){
  if(!servicoLigado('recurring')||!(c.dono||pode(p.id,'rec.view')))return '';
  const curto=m=>nomeDoMes(m).slice(0,3),ja=propRecsOf(p,'imi');
  const meses=ja.length?[...new Set(ja.map(r=>Number(String(r.next).slice(5,7))).filter(m=>m>=1&&m<=12))].sort((a,b)=>a-b):imiPlanoDaCasa(p).prestacoes.map(x=>x.mes);
  const imi=p.imi>0?meses.map(curto).join(' · '):'';
  const linhas=[p.imi>0?['IMI',imi,euro2(p.imi)+'/ano']:null,p.condominio>0?['Condomínio','dia 1',euro2(p.condominio)+'/mês']:null,
    p.seguro>0?['Seguro',p.seguroMes?'fim de '+curto(p.seguroMes):'uma vez por ano',euro2(p.seguro)+'/ano']:null].filter(Boolean);
  const edita=imvFixasEdito(p.id);
  if(!linhas.length&&(!edita||p.vendido))return '';
  const vazio=`<p class="small">${imvSubAtivo(p)?'O condomínio e o seguro escrevem-se':'O IMI, o condomínio e o seguro escrevem-se'} aqui: cada um passa a ser um planeado, que a app pede na data.</p>`;
  const botao=edita?`<div class="imv-botoes"><button type="button" class="btn sm" data-toca="camada" data-click="imvFixasAbrir('${jsq(p.id)}')">${linhas.length?'Mudar as despesas fixas':'Adicionar despesas fixas'}</button></div>`:'';
  return `<div class="card imv-sec">${imvCab('Despesas fixas','<span class="small">viram planeados</span>')}
    ${linhas.map(([n,q,x])=>`<div class="imv-linha imv-fixa num"><span class="imv-fixa-n">${n}</span><span class="small">${q}</span><b>${x}</b></div>`).join('')}
    ${linhas.length&&!edita?'':`<div class="imv-sec-corpo">${linhas.length?'':vazio}${botao}</div>`}</div>`;
}
/* Posso escrever as despesas fixas deste imóvel? É a condição do grupo delas
   no formulário (fixasSect): os Planeados ligados, editar a ficha e ver os
   planeados, porque sem isso o servidor não manda os valores.
   Recebe: id — o id do imóvel.
   Devolve: true/false. */
function imvFixasEdito(id){return !!prop(id)&&servicoLigado('recurring')&&pode(id,'house.edit')&&pode(id,'rec.view')}
/* A janela só das despesas fixas (KAN-265): os campos do grupo do formulário
   do imóvel (fixasSect), lidos pelo mesmo collectProp e gravados pelo mesmo
   imvGravarFormulario, e por isso com os mesmos planeados, sem repetir os que
   já existem.
   Recebe: id — o id do imóvel.
   Devolve: nada — abre a janela e deixa o onSave armado. */
function imvFixasAbrir(id){
  if(!imvFixasEdito(id))return avisoComAjuda(fraseSemPerm('house.edit'),'sem-permissao');
  foldState={};
  pForm=normProp(JSON.parse(JSON.stringify(prop(id))));
  imvForaIniciar('p',pForm.comproprietariosFora);
  const corpo=()=>`<div class="form"><div class="hint u-m-n2px-0-0">Imóvel: <b>${esc(pForm.name)}</b></div>${fixasSect(true)}</div>`;
  _propPaint=corpo;
  openModal('Despesas fixas',corpo(),null,'');
  onSave=()=>{
    if(!imvFixasEdito(id))return avisoComAjuda(fraseSemPerm('house.edit'),'sem-permissao');
    collectProp();imvGravarFormulario(id)};
}
/* A parte arrendada do ano corrente que a Declaração usa num imóvel por
   quartos (KAN-152): a média do ano das partes dos quartos com contrato
   (fisco-resumo.js:fiscoParteArrendadaDoAno, do serviço da Declaração), com
   «por omissão» quando nenhum quarto tem parte escrita (cada um conta o mesmo).
   Recebe: p — o imóvel.
   Devolve: o texto ('' fora de um imóvel por quartos, sem a Declaração ou sem
   quartos arrendados no ano). */
function imvParteDoAnoTexto(p){
  if(!p||p.use!=='investimento'||p.rentalMode!=='quartos'||!p.id)return '';
  if(!servicoLigado('fisco'))return '';
  const o=fiscoParteArrendadaDoAno(p,YEAR)||{},v=Number(o.parte);
  if(!(isFinite(v)&&v>0))return '';
  return 'parte arrendada em '+YEAR+': '+dec(Math.round(v*1000)/10)+'% da casa'+(o.porOmissao?' (por omissão: os quartos contam o mesmo)':'');
}
/* O cartão «Dados oficiais»: o registo (freguesia, concelho,
   distrito, tipo, tipologia, fração, andar, descrição, artigo, classe e
   validade do certificado energético) e, para quem vê os valores, o fiscal —
   o VPT (reparte os gastos quando só se arrenda parte do imóvel) e o dia em
   que o imóvel foi comprado (o Anexo G). O país de um imóvel fora de
   Portugal (D133), os benefícios do quadro 6 marcados (6A, 6B — D117, D121),
   o dia em que o código e o artigo se confirmaram na caderneta e, num código
   de uma união desagregada em 2025 por confirmar, o aviso com as freguesias
   repostas e, a quem edita, «Corrigir» e «Confirmei na caderneta» (D135).
   Num imóvel que vai ao Anexo F (imvFaltaAnexoF) o cartão aparece sempre e,
   faltando o código da freguesia, o tipo de prédio ou o artigo, diz «Falta
   para o Anexo F: …» com o «Preencher», que abre o formulário no primeiro
   que falta (N057) — meses antes da época da entrega, e não só na Declaração.
   A parte arrendada do ano, num imóvel por quartos (imvParteDoAnoTexto,
   KAN-152), e a parte subarrendada (N023) vão na linha fiscal.
   Recebe: p — o imóvel; vRep — se o cargo deixa ver os valores.
   Devolve: o HTML do cartão, ou '' sem nada escrito nem nada em falta. */
function imvRegistais(p,vRep){
  const R=p.reabilitacao||{},pais=String(p.pais||'').trim();
  const reg=[pais?'país: '+pais+(p.paisCodigo?' (código '+p.paisCodigo+')':''):'',
    p.freguesia||p.parish,p.freguesiaCodigo?'freguesia n.º '+p.freguesiaCodigo:'',p.concelho,p.distrito,
    p.tipoPredio==='U'?'urbano':p.tipoPredio==='R'?'rústico':'',p.tipologia,
    p.fraction?'fração '+p.fraction:'',p.floor,p.registry?'descrição predial n.º '+p.registry:'',p.matrix?'artigo '+p.matrix:'',
    p.matrizConfirmada?'confirmados na caderneta a '+dPT(p.matrizConfirmada):'',imvAnterior1951(p)?'prédio anterior a 1951':'',
    p.afetacao?'afetação: '+imvAfetacaoNome(p.afetacao):'',p.energyClass?'classe '+p.energyClass:'',
    p.energyValid?'certificado válido até '+dPT(p.energyValid):''].filter(Boolean).map(esc).join(' · ');
  const sub=p.subarrendamento||{};
  const benef=[R.tipo?'imóvel reabilitado ('+(R.tipo==='aru'?'numa área de reabilitação urbana':'arrendado no Novo Regime do Arrendamento Urbano')+(R.certificado?', com certificado':', sem certificado')+') · quadro 6A':'',
    p.lojaComHistoria?'Loja com História · quadro 6B':''].filter(Boolean).map(esc).join(' · ');
  const parteSub=sub.parte==='parte'&&Number(sub.rendaParte)>0?', dos quais '+euro2(sub.rendaParte)+' pela parte subarrendada':sub.parte==='toda'?', pela casa toda':'';
  const pa=imvParteDoAnoTexto(p);
  const fisco=[vRep?[p.vpt?'valor patrimonial tributário (VPT) '+euro(p.vpt):'',p.purchaseDate?'adquirido a '+dPT(p.purchaseDate):'',
    p.vendido?'vendido a '+dPT(p.vendido):'',pa,
    sub.ativo?'subarrendado: pagas '+euro2(sub.rendaMensal)+'/mês ao senhorio'+parteSub+(sub.nifSenhorio?' (NIF '+esc(sub.nifSenhorio)+')':''):''].filter(Boolean).join(' · '):'',benef].filter(Boolean).join(' · ');
  /* o código de uma união extinta avisa sempre, também com a marca da
     caderneta, e só se corrige (N087) */
  const rep=imvFreguesiaUniao(p),q=jsq(p.id),ed=rep&&!!p.id&&pode(p.id,'house.edit');
  const aviso=rep?`<div class="imv-nota imv-nota-aviso small">${esc(imvFreguesiaFrase(rep))}${ed?`
      <div class="imv-botoes u-mt-12px"><button type="button" class="btn sm" data-toca="camada" data-click="imvMatrizCorrigir('${q}')">Corrigir</button></div>`:''}</div>`:'';
  /* o que o Anexo F pede e falta (N057): a quem pode editar, o «Preencher» no primeiro */
  const falta=imvFaltaAnexoF(p),podeEd=!!p.id&&pode(p.id,'house.edit');
  const faltaHtml=falta.length?`<div class="imv-nota imv-nota-falta small">Falta para o Anexo F: ${esc(listaE(falta.map(f=>f.nome)))}. Vêm da caderneta predial atual ou da nota de cobrança do IMI.${podeEd?`
      <div class="imv-botoes u-mt-12px"><button type="button" class="btn sm" data-toca="camada" data-click="imvAbrirNoCampo('${q}','${falta[0].campo}')">Preencher</button></div>`:''}</div>`:'';
  if(!reg&&!fisco&&!faltaHtml)return '';
  return `<div class="card imv-sec">${imvCab('Dados oficiais')}<div class="imv-sec-corpo">
    ${faltaHtml}${reg?`<p class="small num"><b class="imv-rot">Registo</b> ${reg}</p>`:''}${aviso}${fisco?`<p class="small num"><b class="imv-rot">Fiscal</b> ${fisco}</p>`:''}</div></div>`;
}
/* O imóvel é de arrendamento para o IRS: o destino de hoje é «Arrendamento»,
   ou teve rendas num ano que a Declaração resume (imvTeveRendasDeclaradas) —
   um imóvel arrendado até junho e passado a «Uso próprio» tem linha no
   Anexo F desse ano (nota do verificador da lei, N057/N058). Um vendido só
   pelas rendas: o destino de quando era da pessoa já não diz nada.
   Recebe: p — o imóvel (o do formulário ou o da base).
   Devolve: true ou false. */
function imvArrenda(p){return !!p&&((p.use==='investimento'&&!p.vendido)||imvTeveRendasDeclaradas(p))}
/* O imóvel teve rendas num dos anos que a Declaração resume (as versões das
   regras: irs.js:irsAnosConhecidos, hoje 2025 e 2026): um contrato dele que
   viveu nesse ano — do início ao dia em que acabou mesmo (fisco.cessacao) ou
   ao termo com as renovações —, ou uma renda registada nele nesse ano.
   Recebe: p — o imóvel.
   Devolve: true ou false. */
function imvTeveRendasDeclaradas(p){
  if(!p||!p.id)return false;
  const anos=irsAnosConhecidos();if(!anos.length)return false;
  const ini=anos[0]+'-01-01',fim=anos[anos.length-1]+'-12-31';
  const viveu=c=>{const s=String(c.start||''),e=irsCessacao(c).data||irsFimEfetivo(c);return (!s||s<=fim)&&(!e||e>=ini)};
  return contractsOf(p.id).some(viveu)||(db.transactions||[]).some(t=>t&&t.propertyId===p.id&&ehRenda(t)&&String(t.date||'')>=ini&&String(t.date||'')<=fim);
}
/* O que o Anexo F pede da caderneta e o imóvel não tem (N057): o código da
   freguesia, o tipo de prédio e o artigo matricial, que vão em cada linha do
   quadro das rendas — num imóvel em Portugal, de arrendamento (imvArrenda) e
   que não seja subarrendado (o quadro 5 não os pede). A fração não falta:
   uma moradia não a tem.
   Recebe: p — o imóvel.
   Devolve: [{nome, campo}] pela ordem do formulário; [] sem nada em falta. */
function imvFaltaAnexoF(p){
  if(!p||paisDoImovel(p.pais)||(p.subarrendamento||{}).ativo||!imvArrenda(p))return [];
  return [!p.freguesiaCodigo?{nome:'código da freguesia',campo:'p_freguesiaCodigo'}:null,!p.tipoPredio?{nome:'tipo de prédio',campo:'p_tipoPredio'}:null,
    !String(p.matrix||'').trim()?{nome:'artigo matricial',campo:'p_matrix'}:null].filter(Boolean);
}
/* A galeria das fotos de um imóvel, numa janela: as miniaturas em grelha, e
   tocar numa abre-a (componentes.js:openMeta). É o botão da capa da ficha.
   Recebe: id — o id do imóvel.
   Devolve: nada — abre a janela. */
function imvGaleria(id){
  const p=prop(id);if(!p||!pode(id,'file.view'))return;
  const fs=p.photos||[];if(!fs.length)return;
  openModal('Fotos · '+p.name,`<div class="imv-galeria">${fs.map((f,i)=>
    `<button type="button" class="imv-gfoto pcover" id="th_${esc(f.id)}" data-toca="camada" data-click="openMeta('${jsq(f.id)}')" aria-label="${esc(f.name||('Foto '+(i+1)))}">${i===0?'<span class="imv-nfotos">capa</span>':''}</button>`).join('')}</div>`,
    `<button type="button" class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>`);
  paintThumbs(fs);
}
/* «Registar despesa» da ficha: o formulário da despesa já com o imóvel (é
   dos Movimentos — com o serviço desligado nesta conta avisa e não abre).
   Recebe: pid — o id do imóvel.
   Devolve: nada — abre o formulário. */
function despesaNoImovel(pid){
  if(!pode(pid,'tx.add'))return avisoComAjuda(fraseSemPerm('tx.add'),'sem-permissao');
  chamarServico('transactions','txModal',{kind:'expense',propId:pid});
}
/* «Pagamento da hipoteca» da ficha: o formulário do pagamento já com o imóvel
   e, havendo uma só hipoteca viva, com ela. Abate capital, e por isso pede
   também «Editar a ficha» (acessos.js:motivoCredito).
   Recebe: pid — o id do imóvel.
   Devolve: nada — abre o formulário (ou diz porque não). */
function pagamentoNoImovel(pid){
  const rc=motivoCredito(pid);if(rc)return avisoComAjuda(rc,'sem-permissao');
  const ls=liveLoans(prop(pid));
  chamarServico('transactions','txModal',ls.length===1?{kind:'loan',propId:pid,preset:{loanId:ls[0].id}}:{kind:'loan',propId:pid});
}
/* «Novo contrato» na linha de um quarto livre: o formulário do contrato já
   com o imóvel E o quarto escolhido. Sem isto o botão prometia o quarto e
   abria no «Imóvel inteiro», e quem gravava sem reparar criava um contrato do
   imóvel todo num imóvel por quartos. O quarto acende-se pelo chip do
   formulário (contrato.js:ctEscolheQuarto), sem repintar; e só se o
   formulário abriu mesmo — o ctModal pode sair cedo com um aviso, e aí a
   janela de cima continua a ser a ficha. O quarto pré-escolhido não conta como
   alteração de quem escreve: o retrato da janela tira-se outra vez.
   Recebe: pid — o id do imóvel; rid — o id do quarto.
   Devolve: nada — abre o formulário do contrato. */
function contratoNoQuarto(pid,rid){
  const antes=modalTop();
  ctModal(null,pid);
  const L=modalTop();
  if(!L||L===antes||!cForm||contract(cForm.id)||cForm.propertyId!==pid)return;   /* um contrato novo: o id ainda não está na base */
  const p=prop(pid);if(!p||!(p.rooms||[]).some(r=>r.id===rid))return;
  cForm.roomId=rid;ctEscolheQuarto(rid);
  if(L.el)L.snap=modalSnap(L.el);
}
/* «Ver movimentos» da ficha: os Movimentos filtrados por este imóvel.
   Recebe: pid — o id do imóvel.
   Devolve: nada — muda de ecrã. */
function verMovimentosDoImovel(pid){
  go('transactions');
  setTimeout(()=>{if(tab==='transactions'){txProp=pid;render()}},0);
}
/* A ficha de um imóvel: o que tocar num imóvel passa a abrir.

   Era só para quem colabora sem poder editar; toda a gente apanhava, ao
   tocar, um formulário de vinte e um campos com o «Apagar imóvel» encostado
   ao título. Agora tocar lê, e editar é um passo deliberado — o botão do
   rodapé, que só existe para quem pode.

   A capa pinta-se na camada DESTA ficha, e não na de cima: o render repinta
   as fichas abertas (componentes.js:refrescarFichas) também quando há outra
   janela por cima — a lista das tarefas, a galeria, o plano de amortização —,
   e o paintThumbs sem raiz procurava a capa nessa janela, e a ficha ficava
   com o mosaico e «3 fotos». Na primeira pintura, dentro do abrirFicha, a
   camada ainda não está guardada, mas aí a de cima é a própria ficha. O ⋯
   da janela é o imvMenuDaFicha (o «Transferir o controlo» e o «Apagar
   imóvel»), lido de novo a cada repintura: um pedido para transferir o controlo
   pendente tira o «Transferir o controlo» até ser cancelado ou respondido.
   Recebe: id — o id do imóvel.
   Devolve: nada — abre a janela. */
function propView(id){
  const p=prop(id);if(!p)return;
  let camada=null;
  camada=abrirFicha({
    titulo:()=>{const x=prop(id);return x?x.name:'Imóvel'},
    corpo:()=>propFicha(id),
    menu:()=>{const it=imvMenuDaFicha(id);return it.length?menu('fichaProp',it):''},
    editar:pode(id,'house.edit')?{rotulo:'Editar',act:`propModal('${jsq(id)}')`}:null,
    depois:()=>{if(pode(id,'file.view')){const x=prop(id);if(x)paintThumbs(x.photos,camada&&camada.el?camada.el:undefined)}},
  });
}
/* O nome de um mês por extenso, para o menu do mês do seguro e a ficha.
   Recebe: m — o mês (1–12).
   Devolve: o nome em minúsculas (texto); '' fora de 1–12. */
function nomeDoMes(m){return ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'][m-1]||''}
/* A frase das prestações do IMI, que o grupo das despesas fixas escreve
   enquanto se escreve o valor: «IMI 400,00 €/ano em 2 prestações de
   200,00 €, no fim de maio e de novembro, para confirmares na data.» As
   prestações são as da lei: com o imóvel, as que os planeados dele levam
   (planeados.js:imiPrestacoesDaCasa, KAN-231) — pela nota de cada dono, com
   os imóveis que estão na app, e a frase diz de que nota vêm
   (imvFraseDasNotas); num imóvel que outra conta criou, os meses que essa
   conta escolheu, e a frase di-lo —; sem ele, só pelo valor
   (planeados.js:imiPrestacoes). Só se pede com os Planeados ligados, que é
   quando o grupo existe (fixasSect).
   Recebe: v — o IMI do ano (número ou o texto do campo); p (opcional) — o
   imóvel do formulário (o pForm), com os donos e as quotas dele.
   Devolve: a frase (texto, por escapar); '' sem IMI. */
function imvFraseImi(v,p){
  const imi=Math.round((typeof v==='number'?v:num(v))*100)/100;
  if(!(imi>0)||!servicoLigado('recurring'))return '';
  const plano=p?imiPrestacoesDaCasa(Object.assign({},p,{imi})):null;
  const ps=plano?plano.prestacoes:imiPrestacoes(imi),meses=listaE(ps.map((x,i)=>(i?'de ':'')+nomeDoMes(x.mes)));
  const notas=!plano?'':' '+(plano.daOutraConta?`As prestações são as que a conta de ${imvNomeDoDono(p)||'quem o criou'} escolheu, pela nota de cobrança do IMI de cada dono com os imóveis que ela conhece.`
    :imvFraseDasNotas(plano.donos,imi));
  if(ps.length===1)return `IMI ${euro2(imi)}/ano numa só prestação, no fim de ${meses}, para confirmares na data.`+notas;
  const iguais=ps.every(x=>Math.abs(x.amount-ps[0].amount)<0.005);
  return `IMI ${euro2(imi)}/ano em ${ps.length} prestações ${iguais?'de '+euro2(ps[0].amount):'('+listaE(ps.map(x=>euro2(x.amount)))+')'}, no fim de ${meses}, para confirmares na data.`+notas;
}
/* De que nota do IMI vêm as prestações (KAN-231): a AT junta numa nota todos
   os prédios de cada pessoa, e as prestações são as do total dela (CIMI art.
   119.º n.º 1 e art. 120.º n.º 1). A app só conhece os imóveis que estão
   nela, e a frase di-lo: com um dono só este imóvel, que a nota na app só
   tem este; com mais imóveis, quanto soma; com vários donos, a nota de cada
   um e em quantas prestações. Começa sempre por dizer o que é a nota de
   cobrança (IMV_NOTA_DE_COBRANCA): a palavra sozinha não se percebia.
   Recebe: donos — os de planeados.js:imiPlanoDaCasa ({nome, eu, parte, total,
   n}); imi — o IMI do imóvel (euros).
   Devolve: a frase (texto, por escapar); '' sem donos. */
function imvFraseDasNotas(donos,imi){
  if(!donos.length)return '';
  const quem=d=>d.nome||'outro dono',dele=d=>d.eu?'A tua':'A de '+quem(d);
  if(donos.length===1){
    const d=donos[0];
    return IMV_NOTA_DE_COBRANCA+' '+(Math.abs(d.total-imi)<0.005?`${dele(d)}, na app, só tem este imóvel.`
      :`${dele(d)} soma ${euro2(d.total)} com os imóveis que estão na app.`);
  }
  /* o número e a palavra não se separam no fim de uma linha (o espaço que não quebra) */
  const cada=donos.map(d=>(d.eu?'a tua':'a de '+quem(d))+', '+euro2(d.total)+' ('+(d.n===1?'uma\u00a0prestação':d.n+'\u00a0prestações')+')');
  return `${IMV_NOTA_DE_COBRANCA} Cada dono paga a sua parte na sua, com os imóveis que estão na app: ${listaE(cada)}.`;
}
/* O que é a nota de cobrança do IMI, dito da primeira vez que a frase das
   prestações fala dela (KAN-231: «O que é a nota do IMI?»): o documento que a
   AT manda a cada dono, com todos os prédios dele (CIMI art. 119.º n.º 1), e
   cujo total diz as prestações (art. 120.º n.º 1). */
const IMV_NOTA_DE_COBRANCA='As Finanças mandam a cada dono uma só nota de cobrança do IMI, com todos os prédios dele, e as prestações dependem do total.';
/* O campo do IMI mudou: reescreve a frase das prestações por baixo, com os
   donos do imóvel do formulário (pForm).
   Recebe: v — o texto do campo.
   Devolve: nada — mexe só na frase. */
function imvImiMudou(v){
  const e=document.getElementById('imv_imi_frase');if(!e)return;
  const t=imvFraseImi(v,pForm);e.textContent=t;e.classList.toggle('u-d-none',!t);
}
/* Um valor em euros como entra num campo do formulário: com a vírgula
   decimal da app («154277,2») e não com o ponto do JavaScript («154277.2»),
   arredondado ao cêntimo — com três casas, o num() lia «154277,255» como
   milhares. Os inteiros ficam iguais («100000»), e o num() lê os dois.
   Recebe: v — o valor (número; aguenta vazio e nulo).
   Devolve: o texto do campo; '' sem valor. */
function imvEurosNoCampo(v){const n=Number(v)||0;return n?dec(r2(n)):''}
/* O grupo «Despesas fixas do imóvel» do formulário: o IMI, o condomínio, o
   seguro e o mês dele, e por baixo a frase das prestações do IMI. Cada valor
   cria um planeado (planeados.js:syncPropRecs), e a explicação diz em que
   datas — é dos Planeados, e sem esse serviço na conta não se pede o que não
   criaria nada. Por baixo do condomínio, quando tem valor, a regra do fundo
   comum de reserva (imvFraseCondominio, N044). Num imóvel subarrendado (quem
   não é dono) o IMI não se pede, a não ser que já tenha valor (N058).
   Recebe: sozinho (opcional) — verdadeiro na janela só das despesas fixas
   (imvFixasAbrir), que já tem o título.
   Devolve: o HTML do grupo (texto); '' sem os Planeados. */
function fixasSect(sozinho){
  if(!servicoLigado('recurring'))return '';
  /* sem «Ver planeados» o servidor não manda o IMI, o condomínio e o seguro
     nem grava o que vier neles (permissoes.js:fundirCasa, KAN-449): campos
     vazios enganavam, por isso a secção não se mostra */
  if(!pode(pForm.id,'rec.view'))return '';
  const p=pForm,meses=[{v:0,label:'O mês em que o guardares'}].concat([...Array(12)].map((_,i)=>({v:i+1,label:nomeDoMes(i+1)})));
  const frase=imvFraseImi(p.imi,p),cond=imvFraseCondominio(p.condominio),imi=!imvSubAtivo(p)||p.imi>0;
  /* o seguro e o mês dele numa fila à parte: no telemóvel ela passa a uma
     coluna (estilos.css:.imv-2col-largo), porque «O mês em que o guardares»
     não cabe em meia coluna e cortado não se lê */
  return `<div class="sect imv-grupo">
      ${sozinho?'':imvCab('Despesas fixas do imóvel','<span class="small">viram planeados</span>')}
      <div class="imv-2col">
        ${imi?`<label>IMI do prédio (€/ano)<input id="p_imi" type="text" inputmode="decimal" value="${imvEurosNoCampo(p.imi)}" placeholder="Opcional" data-input="imvImiMudou(this.value)" autocomplete="off"></label>`:''}
        <label>Condomínio (€/mês)<input id="p_condominio" type="text" inputmode="decimal" value="${imvEurosNoCampo(p.condominio)}" placeholder="Opcional" data-input="imvCondominioMudou(this.value)" autocomplete="off"></label></div>
      <p class="hint imv-colado${cond?'':' u-d-none'}" id="imv_cond_frase" aria-live="polite">${esc(cond)}</p>
      <div class="imv-2col imv-2col-largo">
        <label>Seguro (€/ano)<input id="p_seguro" type="text" inputmode="decimal" value="${imvEurosNoCampo(p.seguro)}" placeholder="Opcional" autocomplete="off"></label>
        <label>Mês do seguro${sel('p_seguroMes',p.seguroMes||0,meses,'','rascunho')}</label></div>
      <p class="imv-frase num${frase?'':' u-d-none'}" id="imv_imi_frase" aria-live="polite">${esc(frase)}</p>
      <div class="hint">Cada valor cria um planeado que pede confirmação na data: o condomínio no dia 1 de cada mês${imi?', ':' e '}o seguro no fim do mês escolhido${imi?' e o IMI no fim do mês de cada prestação':''}.${imi?`
        O IMI é o do prédio todo (havendo mais donos, a soma do que cada um paga), e as prestações são as do total da nota de cobrança que as Finanças mandam a cada dono, com todos os prédios dele: até 100 €, uma em maio; até 500 €, em maio e novembro; acima disso, em maio, agosto e novembro.`:''}</div></div>`;
}
/* A regra do fundo comum de reserva por baixo do condomínio (N044): a quota
   cobrada traz o fundo lá dentro (pelo menos 10 % da parte do dono nas outras
   despesas do condomínio, DL 268/94, art. 4.º n.º 2), e a AT só aceita o fundo
   no ano em que o condomínio o gasta numa obra. O texto da regra é o do mapa
   das categorias (dados.js:IRS_MAPA_NOTAS, o do planeado «Condomínio › Quota
   mensal» que o campo cria), e a frase daqui diz o que escrever no campo: a
   ficha, as Definições e a despesa dizem o mesmo.
   Recebe: v — o condomínio (número ou o texto do campo).
   Devolve: a frase (texto, por escapar); '' sem condomínio. */
function imvFraseCondominio(v){
  const n=typeof v==='number'?v:num(v);
  if(!(n>0))return '';
  return IRS_MAPA_NOTAS['Condomínio / Quota mensal']+' Aqui, escreve a quota sem essa parte.';
}
/* O campo do condomínio mudou: mostra (ou esconde) a regra do fundo de reserva.
   Recebe: v — o texto do campo.
   Devolve: nada — mexe só na frase. */
function imvCondominioMudou(v){
  const e=document.getElementById('imv_cond_frase');if(!e)return;
  const t=imvFraseCondominio(v);e.textContent=t;e.classList.toggle('u-d-none',!t);
}
/* As afetações da caderneta predial, para o seletor do formulário (D71):
   o AIMI só incide nos prédios urbanos de habitação (e nos terrenos para
   construção), e a Declaração lê daqui quais deixa de fora do quadro 9. */
const IMV_AFETACOES=[{v:'',label:'—'},{v:'habitacao',label:'Habitação'},{v:'comercio',label:'Comércio'},{v:'servicos',label:'Serviços'},
  {v:'industria',label:'Indústria'},{v:'outros',label:'Outros fins'}];
/* A afetação como a ficha a escreve, em minúsculas.
   Recebe: v — a afetação guardada ('' sem ela).
   Devolve: o texto ('' sem afetação). */
function imvAfetacaoNome(v){const o=IMV_AFETACOES.find(x=>x.v&&x.v===v);return o?o.label.toLowerCase():''}
/* Os campos que só os donos escrevem (o subarrendamento, a venda — o
   servidor não aceita os de quem colabora: worker/src/lib/permissoes.js:SO_DOS_DONOS):
   num imóvel novo ou meu, sim; num onde colaboro, não se mostram.
   Recebe: p — o imóvel (o do formulário).
   Devolve: true se os campos de dono se mostram. */
function imvVejoCamposDeDono(p){return !p||!p.id||!prop(p.id)||souDono(p.id)}
/* As respostas a «Subarrendas a casa toda ou só uma parte?» (N023). */
const IMV_SUB_PARTES=[{v:'',label:'—'},{v:'toda',label:'A casa toda'},{v:'parte',label:'Só uma parte (um quarto, por exemplo)'}];
/* O imóvel do formulário está subarrendado (quem não é dono), com os campos
   de dono à vista: o que esconde as quotas, a aquisição, as hipotecas, o IMI
   e o 6A que não sejam já escritos (N058).
   Recebe: p — o imóvel do formulário.
   Devolve: true ou false. */
function imvSubAtivo(p){return !!((p||{}).subarrendamento||{}).ativo&&imvVejoCamposDeDono(p)}
/* O subarrendamento no formulário (D52, N023, N058): «Não sou dono: arrendo-o
   e subarrendo-o», no primeiro grupo, depois do destino — a resposta que
   decide o que se pergunta a seguir — e, ligado, o NIF do senhorio, a renda
   que se lhe paga pela casa e se se subarrenda a casa toda ou só uma parte;
   sendo parte, a renda dessa parte, que é a que o quadro 5 do Anexo F
   abate (a 12.ª coluna: «a renda paga ao senhorio, correspondente à parte
   sublocada»). A app pede o valor e não inventa uma proporção: a lei não diz
   o critério. Só para quem é dono (imvVejoCamposDeDono), num imóvel de
   arrendamento (imvArrenda) ou já subarrendado.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML (texto); '' a quem colabora e num de uso próprio sem rendas. */
function imvSubSect(p){
  if(!imvVejoCamposDeDono(p))return '';
  const sub=p.subarrendamento||{},on=!!sub.ativo;
  if(!on&&!imvArrenda(p))return '';
  const parte=sub.parte==='parte';
  return `<div class="imv-campo" data-parte="sub"><label class="check"><input type="checkbox" role="switch" id="p_sub_ativo"${on?' checked':''} data-change="imvSubMudou()"> O imóvel não é meu: arrendo-o ao senhorio e subarrendo-o</label>
      <div class="hint">Quem não é dono e subarrenda declara no quadro 5 do Anexo F a renda que recebe e a que paga ao senhorio, sem gastos.</div>
      ${on?`<div class="row">
        <label>NIF do senhorio <span class="req">*</span><input id="p_sub_nif" value="${esc(sub.nifSenhorio||'')}" inputmode="numeric" maxlength="9" placeholder="Ex: 123456789" autocomplete="off"></label>
        <label>Renda que pagas (€/mês) <span class="req">*</span><input id="p_sub_renda" type="text" inputmode="decimal" value="${imvEurosNoCampo(sub.rendaMensal)}" placeholder="Ex: 600" autocomplete="off"></label></div>
      <label>Subarrendas a casa toda ou só uma parte? <span class="req">*</span>${sel('p_sub_parte',sub.parte||'',IMV_SUB_PARTES,'imvSubMudou','rascunho')}</label>
      ${parte?`<label>Renda que pagas pela parte subarrendada (€/mês) <span class="req">*</span><input id="p_sub_rendaParte" type="text" inputmode="decimal" value="${imvEurosNoCampo(sub.rendaParte)}" placeholder="Ex: 300" autocomplete="off"></label>
      <div class="hint">A parte da renda que corresponde ao que subarrendas (o quarto e a sua parte das zonas comuns): a que combinaste com o senhorio ou, sem isso, pela área. O quadro 5 só abate esta à renda que recebes.</div>`:''}`:''}</div>`;
}
/* A parte da casa de cada quarto, num imóvel por quartos (KAN-152, decisão
   do Martinho de 2026-11-27: uma parte por quarto). Os gastos da casa inteira
   (o IMI, o condomínio, as obras) só contam na parte arrendada: abatem-se
   «relativamente a cada prédio ou parte de prédio» (CIRS art. 41.º n.º 1).
   A lei não diz como se reparte uma casa por quartos (o n.º 4 é o da parte
   com utilização independente, e só para o condomínio; um quarto não é
   isso), por isso a área, o critério prudente que o guia dos quartos também
   diz (worker/src/guias/arrendar-quartos.js, KAN-234): a de cada quarto é a
   área dele com a sua parte das zonas comuns, sobre a área da casa. A
   Declaração soma, dia a dia, as
   dos quartos com contrato (fisco-resumo.js:fiscoParteArrendadaDoAno); os
   quartos sem parte dividem em partes iguais o que sobra até 100 %, e sem
   nenhuma escrita cada quarto conta 1/n. */
const IMV_PARTE_QUARTO_AJUDA={titulo:'Parte da casa de cada quarto',
  texto:'A parte da casa de um quarto é a área dele com a sua parte das zonas comuns (a cozinha, a sala, as casas de banho), sobre a área da casa toda. Os gastos da casa inteira, como o IMI, o condomínio ou as obras, só contam na parte dos quartos com contrato, dia a dia: abatem-se «relativamente a cada prédio ou parte de prédio» (CIRS art. 41.º n.º 1). A lei não diz como se reparte uma casa por quartos; a área é um critério prudente, e guarda a conta que fizeste. Os quartos somam até 100%: o que fica de fora é a parte que não arrendas. Em branco, os quartos sem parte dividem em partes iguais o que sobra até 100%; sem nenhuma escrita, cada quarto conta o mesmo.'};
/* A parte de um quarto como o formulário a lê: um número em ]0, 100] ao
   centésimo, null em branco, ou NaN quando o que está escrito não serve
   (imvPartesErro diz porquê).
   Recebe: v — o que está no campo (texto) ou o valor guardado.
   Devolve: o número, null ou NaN. */
function imvParteDoQuarto(v){
  if(v===null||v===undefined||String(v).trim()==='')return null;
  const n=imvLerQuota(v);
  return isFinite(n)&&n>0&&n<=100?n:NaN;
}
/* A soma das partes escritas dos quartos do formulário, em %.
   Recebe: p — o imóvel do formulário.
   Devolve: {soma, escritas} — a soma ao centésimo e quantos quartos têm parte. */
function imvPartesSoma(p){
  const xs=(p.rooms||[]).map(r=>imvParteDoQuarto(r.parte)).filter(v=>typeof v==='number'&&isFinite(v));
  return {soma:Math.round(xs.reduce((a,b)=>a+b,0)*100)/100,escritas:xs.length};
}
/* A linha por baixo da lista dos quartos: quanto somam as partes escritas
   («Os quartos somam 40 % da casa»), e acima de 100, que não pode, na cor do
   perigo. Sem nenhuma escrita, nada.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML (texto; '' sem partes escritas). */
function imvPartesSomaHtml(p){
  const s=imvPartesSoma(p);if(!s.escritas)return '';
  const passa=s.soma>100;
  return `<div class="hint${passa?' imv-soma-erro':''}">Os quartos somam ${esc(dec(s.soma))}% da casa${passa?': a soma não pode passar de 100%.':'.'}</div>`;
}
/* Uma parte de um quarto mudou: guarda as partes em pForm e repinta só a
   soma — o foco fica no campo.
   Devolve: nada. */
function imvPartesEscritas(){
  (pForm.rooms||[]).forEach(r=>{const e=document.getElementById('p_room_parte_'+r.id);if(e){const v=imvParteDoQuarto(e.value);r.parte=typeof v==='number'?v:(String(e.value).trim()?e.value:null)}});
  const b=document.getElementById('imv_partesSoma');if(b)b.innerHTML=imvPartesSomaHtml(pForm);
}
/* O que está mal nas partes dos quartos (KAN-152): cada uma é uma
   percentagem acima de 0 e até 100, e todas juntas não passam de 100. O erro
   vai para o campo do quarto que falha ou, na soma, para o último escrito.
   Só num imóvel de arrendamento por quartos, onde se pergunta.
   Recebe: p — o imóvel do formulário.
   Devolve: {campo, msg} ou null. */
function imvPartesErro(p){
  if(!p||p.use!=='investimento'||p.rentalMode!=='quartos')return null;
  const rs=p.rooms||[];
  const mal=rs.find(r=>Number.isNaN(imvParteDoQuarto(r.parte)));
  if(mal)return {campo:'p_room_parte_'+mal.id,msg:'A parte de um quarto é uma percentagem acima de 0 e até 100.'};
  const s=imvPartesSoma(p);if(s.soma<=100)return null;
  const ult=rs.filter(r=>typeof imvParteDoQuarto(r.parte)==='number').pop();
  return {campo:'p_room_parte_'+ult.id,msg:'Os quartos somam '+dec(s.soma)+'% da casa: a soma das partes não pode passar de 100%.'};
}
/* O erro de uma parte de um quarto no sítio certo: o falhaCampo escreve-o
   logo a seguir ao campo, dentro da caixa com o «%», e partia a linha do
   quarto. Uma parte que não serve leva o erro para baixo da linha do quarto;
   a soma acima de 100 já se diz na linha da soma (imvPartesSomaHtml), que
   passa a ser a descrição do campo, sem o repetir. Os outros campos ficam.
   Recebe: campo — o id do campo do erro.
   Devolve: nada. */
function imvParteErroNoSitio(campo){
  if(!/^p_room_parte_/.test(String(campo||'')))return;
  const e=document.getElementById(campo),p=document.getElementById(campo+'-erro');
  if(!e||!p||typeof e.closest!=='function'||typeof p.remove!=='function')return;
  if(imvPartesSoma(pForm).soma>100&&document.getElementById('imv_partesSoma')){p.remove();e.setAttribute('aria-describedby','imv_partesSoma');return}
  const linha=e.closest('.roomrow');if(linha)linha.insertAdjacentElement('afterend',p);
}
/* O «?» da parte da casa de cada quarto: abre a explicação numa janela por
   cima do formulário (o empilhar do componentes.js:openModal: o formulário
   fica por baixo, com o que está escrito), só de leitura, com o «Fechar»; o
   foco volta ao «?» quando lá estava.
   Devolve: nada — abre a janela. */
function imvExplicarParte(){
  const a=IMV_PARTE_QUARTO_AJUDA;
  const L=openModal(a.titulo,`<p class="ct-explica">${esc(a.texto)}</p>`,
    `<button type="button" class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>`);
  const g=L&&L.gatilho;
  if(L&&g&&g.classList&&g.classList.contains('imv-ajuda'))
    L.aoFechar=()=>setTimeout(()=>{try{g.focus({preventScroll:true})}catch(e){}},0);
}
/* A caixa do subarrendamento, ou a resposta da casa toda ou parte, mudou:
   mostra (ou esconde) o que depende dela.
   Devolve: nada — repinta o formulário. */
function imvSubMudou(){collectProp();repaintProp()}
/* O que falta no subarrendamento ligado: o NIF do senhorio (9 algarismos
   que passam o dígito de controlo, irs-papeis.js:nifValido), a renda paga,
   se é a casa toda ou uma parte e, sendo parte, a renda dessa parte — nunca
   acima da da casa (N023).
   Recebe: p — o imóvel do formulário.
   Devolve: {campo, msg} ou null. */
function imvSubErro(p){
  const sub=(p&&p.subarrendamento)||{};
  if(!sub.ativo||!imvVejoCamposDeDono(p))return null;
  const nif=String(sub.nifSenhorio||'');
  if(!/^\d{9}$/.test(nif)||!nifValido(nif))return {campo:'p_sub_nif',msg:'Escreve o NIF do senhorio (9 algarismos).'};
  if(!(Number(sub.rendaMensal)>0))return {campo:'p_sub_renda',msg:'Escreve a renda que pagas ao senhorio.'};
  if(sub.parte!=='toda'&&sub.parte!=='parte')return {campo:'selb_p_sub_parte',msg:'Diz se subarrendas a casa toda ou só uma parte.'};
  if(sub.parte==='parte'){
    if(!(Number(sub.rendaParte)>0))return {campo:'p_sub_rendaParte',msg:'Escreve a renda que pagas pela parte que subarrendas.'};
    if(Number(sub.rendaParte)>Number(sub.rendaMensal)+0.005)return {campo:'p_sub_rendaParte',msg:'A renda da parte subarrendada não pode passar a que pagas pela casa ('+euro2(sub.rendaMensal)+').'};
  }
  return null;
}
/* Ponto de extensão da secção dos proprietários do formulário do imóvel.
   Com contas, os proprietários são os utilizadores e as quotas mudam por
   proposta (cloud/utilizadores.js:cwOwnersBlock): a nuvem põe aqui a função
   que escreve a secção dela, e o formulário pede-lha. Devolvendo '', fica a
   secção daqui (donosSect). Era uma expressão regular por cima do HTML do
   formulário, que deixou de casar sem erro nenhum quando o título mudou. */
let donosDoFormulario=null;
/* A secção dos proprietários do formulário: a da nuvem, quando há conta
   (donosDoFormulario), ou a daqui, com as quotas escritas à mão.
   Devolve: o HTML do grupo. */
function seccaoDosDonos(){
  if(donosDoFormulario){try{const h=donosDoFormulario();if(h)return h}catch(e){}}
  return donosSect();
}
/* O grupo «Proprietários e quotas» sem contas: um proprietário por
   linha com a percentagem da casa toda (em branco, partes iguais do que não é
   dos de fora — o exemplo diz quanto) e o remover, a frase que explica a
   divisão, o botão de adicionar um que já existe, e a pergunta pelos donos
   fora da app (imvForaHtml, D08): com eles, as percentagens somam 100 com as
   deles.
   Devolve: o HTML do grupo. */
function donosSect(){
  const p=pForm,owners=(p.ownerIds||[]).map(owner).filter(Boolean);
  const shares=quotasFiscais(Object.assign({},p,{comproprietariosFora:imvForaRascunho('p')}),''),custom=hasShares(p);
  const sumSh=sum(owners.map(o=>Number((p.ownerShares||{})[o.id])||0));
  return `<div class="sect imv-grupo">
    ${imvCab('Proprietários e quotas')}
    ${owners.length?`<div class="imv-donos-lista">${owners.map(o=>`<div class="imv-dono">
        <span class="imv-dono-nome">${esc(o.name)}</span>
        <span class="imv-pct"><input id="p_share_${esc(o.id)}" type="text" inputmode="decimal" value="${(p.ownerShares||{})[o.id]!=null?esc(dec(p.ownerShares[o.id])):''}" placeholder="Ex: ${dec(Math.round(shares[o.id]*1000)/10)}" aria-label="Quota de ${esc(o.name)} (%, opcional)" data-input="liveShares()" autocomplete="off"><span aria-hidden="true">%</span></span>
        <button type="button" class="btn ghost so-icone" aria-label="Remover ${esc(o.name)}" data-toca="rascunho" data-click="delPropOwner('${jsq(o.id)}')">${ic('x',18)}</button></div>`).join('')}</div>`:''}
    <div class="hint" id="shareHint">${shareHint(owners,custom,sumSh)}</div>
    <div class="imv-botoes">
      <button type="button" class="btn sm" data-toca="camada" data-click="addPropOwner()">${ic('plus',16)} Adicionar proprietário</button></div>
    ${imvForaNoFormulario()?imvForaHtml('p'):''}
  </div>`;
}
/* A pergunta «Há outros donos fora da app?» no formulário: não é de quem
   subarrenda (não é dono: o quadro 5 não tem quotas, e a Declaração não
   pergunta pelos donos de um imóvel do quadro 5), a não ser que já tenha
   donos escritos (N058).
   Devolve: true quando a pergunta se mostra. */
function imvForaNoFormulario(){return !imvSubAtivo(pForm)||imvForaEd('p').estado==='sim'}
/* ---------- As quotas: os de fora da app, o acerto e a data (D08, D29, D93) ----------
   Os comproprietários sem conta na app escrevem-se no formulário do imóvel
   (sem nuvem) e na proposta das quotas (com nuvem, cloud/utilizadores.js:
   CW.proposeShares), com o mesmo bloco: «Há outros donos fora da app?» —
   por confirmar (null), «Não, mais ninguém» ([]) ou «Sim» com o nome e a
   quota de cada um em % da casa toda. A edição de cada janela vive em
   _imvFora[pref] ('p' no formulário, 'cwq' na proposta): o estado escolhido e
   as linhas como estão escritas, para repintar sem perder nada. */
let _imvFora={};
/* As escolhas da pergunta dos de fora. */
const IMV_FORA_ESTADOS=[{v:'',label:'Por confirmar'},{v:'nao',label:'Não, mais ninguém'},{v:'sim',label:'Sim, fora da app'}];
/* Começa a edição dos de fora numa janela, a partir do que está guardado.
   Recebe: pref — 'p' (o formulário) ou 'cwq' (a proposta); fora — o
   comproprietariosFora guardado (null, [] ou a lista); pid (opcional) — o
   imóvel (por omissão, o do formulário aberto).
   Devolve: nada. */
function imvForaIniciar(pref,fora,pid){
  _imvFora[pref]={pid:pid!=null?pid:(pForm&&pForm.id)||'',estado:Array.isArray(fora)?(fora.length?'sim':'nao'):'',
    linhas:(Array.isArray(fora)?fora:[]).map(f=>({id:f&&f.id?String(f.id):'',nome:String((f&&f.nome)||''),quota:f&&f.quota!=null?dec(f.quota):''})),
    /* a primeira resposta (os de fora ainda por confirmar) pergunta desde quando é assim (N019) */
    primeira:!Array.isArray(fora),quando:'sempre',dia:'',semQuando:false};
}
/* As escolhas de «Desde quando é assim?», a pergunta da primeira resposta
   com donos fora da app (N019): «Desde sempre» vale também para trás (quem
   herdou ou comprou a casa com eles); «Desde um dia» pede o dia, e até à
   véspera a casa conta só para os donos da app. */
const IMV_FORA_QUANDO=[{v:'sempre',label:'Desde sempre (já era assim)'},{v:'dia',label:'Desde um dia'}];
/* O bloco «Há outros donos fora da app?»: o seletor e, com «Sim», uma linha
   por dono (o nome, a quota em % da casa toda e o remover) e o «Adicionar».
   Os campos de cada linha têm o índice no id (pref_fn_0, pref_fq_0). Na
   primeira resposta com «Sim» (os de fora estavam por confirmar), «Desde
   quando é assim?» (imvForaQuandoHtml, N019) — nunca um campo de data que não
   se usa. A dica diz quem conta: quem tem direito às rendas — havendo
   usufruto, os usufrutuários (PIV 25058, N137) — e que se regista a casa
   toda (a Declaração conta a cada um a sua parte).
   Recebe: pref — a janela ('p' ou 'cwq').
   Devolve: o HTML do bloco. */
function imvForaHtml(pref){
  const ed=imvForaEd(pref),sim=ed.estado==='sim';
  const muda=pref==='p'?'imvForaMudouNoForm':'imvForaMudouNaProposta';
  return `<div class="imv-campo" id="${pref}_fora"><label>Há outros donos fora da app?${sel(pref+'_foraEstado',ed.estado,IMV_FORA_ESTADOS,muda,'rascunho')}</label>
    ${sim?`<div class="imv-donos-lista">${ed.linhas.map((f,i)=>`<div class="imv-dono">
      <span class="imv-dono-nome"><input id="${pref}_fn_${i}" value="${esc(f.nome)}" placeholder="Ex: Rui Costa" aria-label="Nome de quem é dono fora da app" autocomplete="off"></span>
      <span class="imv-pct"><input id="${pref}_fq_${i}" type="text" inputmode="decimal" value="${esc(f.quota)}" placeholder="Ex: 50" aria-label="Quota de ${esc(f.nome||'quem é dono fora da app')} (% da casa toda)" data-input="${pref==='p'?'liveShares()':'imvPropostaAoVivo()'}" autocomplete="off"><span aria-hidden="true">%</span></span>
      <button type="button" class="btn ghost so-icone" aria-label="Remover ${esc(f.nome||'esta linha')}" data-toca="rascunho" data-click="imvForaRemover('${pref}',${i})">${ic('x',18)}</button></div>`).join('')}</div>
    <div class="imv-botoes"><button type="button" class="btn" data-toca="rascunho" data-click="imvForaAdicionar('${pref}')">${ic('plus',16)} Adicionar dono fora da app</button></div>${imvForaQuandoHtml(pref)}`:''}
    <div class="hint">Conta quem tem direito às rendas: os donos ou, havendo usufruto, os usufrutuários (quem tem só a nua-propriedade não conta). ${sim?'A quota de cada um é a parte das rendas que lhe cabe, em % do total. ':''}Regista as rendas e os gastos da casa toda: a página do IRS conta a cada um só a sua parte (CIRS art. 19.º). ${ed.estado?'':'Até responderes, a casa conta no IRS como só dos donos da app.'}</div></div>`;
}
/* «Desde quando é assim?» na primeira resposta com donos fora da app (N019):
   o seletor e, com «Desde um dia», o dia (hoje ou antes). Não aparece quando
   os de fora já estavam confirmados (a mudança pede o dia à parte), nem na
   janela das quotas aberta depois de uma partilha, que faz a pergunta dela
   (ed.semQuando).
   Recebe: pref — a janela ('p' ou 'cwq').
   Devolve: o HTML ('' quando não se pergunta). */
function imvForaQuandoHtml(pref){
  const ed=imvForaEd(pref);
  if(!ed.primeira||ed.semQuando||ed.estado!=='sim')return '';
  const hoje=today(),dia=ed.quando==='dia';
  const muda=pref==='p'?'imvForaQuandoNoForm':'imvForaQuandoNaProposta';
  return `<label>Desde quando é assim?${sel(pref+'_foraQuando',ed.quando,IMV_FORA_QUANDO,muda,'rascunho')}</label>
    ${dia?`<label>Desde que dia <span class="req">*</span><input id="${pref}_foraDia" type="date" value="${esc(ed.dia||hoje)}" max="${hoje}"></label>`:''}
    <div class="hint">${dia?'O primeiro dia com estes donos (a compra ou a venda de uma parte, a herança, as partilhas). Até à véspera, a casa conta só para os donos da app.':'Vale também para trás: estes donos já o eram quando a casa passou a ser tua.'}</div>`;
}
/* A escolha de «Desde quando é assim?» do formulário mudou: mostra (ou
   esconde) o dia.
   Devolve: nada — repinta o formulário. */
function imvForaQuandoNoForm(){imvForaQuandoEscolha('p',val('p_foraQuando'))}
/* A escolha de «Desde quando é assim?» da janela das quotas mudou.
   Devolve: nada — repinta a janela. */
function imvForaQuandoNaProposta(){imvForaQuandoEscolha('cwq',val('cwq_foraQuando'))}
/* Aplica a escolha de «Desde quando é assim?» numa janela.
   Recebe: pref — a janela; v — 'sempre' ou 'dia'.
   Devolve: nada — repinta a janela. */
function imvForaQuandoEscolha(pref,v){
  const ed=imvForaEd(pref);
  imvForaColher(pref);
  ed.quando=v==='dia'?'dia':'sempre';
  if(ed.quando==='dia'&&!ed.dia)ed.dia=today();
  imvForaRepintar(pref);
}
/* Desde quando valem os de fora da primeira resposta, validado (N019).
   Recebe: pref — a janela.
   Devolve: {desde:''} para «desde sempre» (ou quando não se pergunta),
   {desde:'AAAA-MM-DD'} com o dia, ou {erro:{campo, msg}}. */
function imvForaQuando(pref){
  imvForaColher(pref);
  const ed=imvForaEd(pref);
  if(!ed.primeira||ed.semQuando||ed.estado!=='sim'||ed.quando!=='dia')return {desde:''};
  const e=imvDesdeErro(ed.dia);
  return e?{erro:{campo:pref+'_foraDia',msg:e}}:{desde:String(ed.dia).slice(0,10)};
}
/* A edição dos de fora de uma janela: a do formulário recomeça do que o
   pForm tem quando é de outro imóvel (o formulário pintado sem passar pelo
   propModal).
   Recebe: pref — a janela.
   Devolve: {pid, estado, linhas}. */
function imvForaEd(pref){
  const ed=_imvFora[pref];
  if(pref==='p'&&(!ed||ed.pid!==((pForm&&pForm.id)||'')))imvForaIniciar('p',pForm?pForm.comproprietariosFora:null);
  return _imvFora[pref]||(_imvFora[pref]={pid:'',estado:'',linhas:[]});
}
/* Lê do ecrã o nome e a quota de cada linha dos de fora, e o dia de «Desde
   quando é assim?» (o que não está no ecrã fica como estava).
   Recebe: pref — a janela.
   Devolve: nada — atualiza _imvFora[pref].linhas. */
function imvForaColher(pref){
  const ed=imvForaEd(pref);if(ed.estado!=='sim')return;
  const d=document.getElementById(pref+'_foraDia');if(d)ed.dia=String(d.value==null?'':d.value);
  ed.linhas.forEach((f,i)=>{
    const n=document.getElementById(pref+'_fn_'+i),q=document.getElementById(pref+'_fq_'+i);
    if(n)f.nome=String(n.value==null?'':n.value);
    if(q)f.quota=String(q.value==null?'':q.value);
  });
}
/* Os de fora como estão escritos, para as contas ao vivo (o exemplo das
   quotas, a frase): só as linhas com nome e quota válidos.
   Recebe: pref — a janela.
   Devolve: null (por confirmar), [] ou a lista [{nome, quota}]. */
function imvForaRascunho(pref){
  const ed=imvForaEd(pref);
  if(!ed.estado)return null;
  if(ed.estado==='nao')return [];
  return ed.linhas.map(f=>({nome:String(f.nome||'').trim(),quota:imvLerQuota(f.quota)})).filter(f=>f.nome&&f.quota>0&&f.quota<100);
}
/* Uma percentagem escrita, lida como as taxas (a vírgula e o ponto são
   decimais) e arredondada ao centésimo.
   Recebe: v — o texto do campo (ou um número).
   Devolve: o número; NaN quando está em branco. */
function imvLerQuota(v){
  if(typeof v==='number')return isFinite(v)?Math.round(v*100)/100:NaN;
  const s=String(v==null?'':v).trim();if(!s||!/\d/.test(s))return NaN;
  return Math.round(numTaxa(s)*100)/100;
}
/* Os de fora validados, para gravar ou enviar: as linhas em branco caem; cada
   uma com nome e quota entre 0 e 100 (as regras do servidor,
   worker/src/lib/acesso.js:validarFora); a soma abaixo de 100; com «Sim»,
   pelo menos um.
   Recebe: pref — a janela.
   Devolve: {fora} (null, [] ou [{id?, nome, quota}]) ou {erro:{campo, msg}}. */
function imvForaValidar(pref){
  imvForaColher(pref);
  const ed=imvForaEd(pref);
  if(!ed.estado)return {fora:null};
  if(ed.estado==='nao')return {fora:[]};
  const out=[];let soma=0,ultimo='';
  for(let i=0;i<ed.linhas.length;i++){
    const f=ed.linhas[i],nome=String(f.nome||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,80),q=imvLerQuota(f.quota);
    if(!nome&&!String(f.quota||'').trim())continue;
    if(!nome)return {erro:{campo:pref+'_fn_'+i,msg:'Escreve o nome de quem é dono.'}};
    if(!(q>0&&q<100))return {erro:{campo:pref+'_fq_'+i,msg:'Escreve a quota de '+nome+': um número entre 0 e 100.'}};
    soma+=Math.round(q*100);ultimo=pref+'_fq_'+i;
    out.push(Object.assign(f.id?{id:f.id}:{},{nome,quota:q}));
  }
  if(!out.length)return {erro:{campo:'selb_'+pref+'_foraEstado',msg:'Adiciona quem é dono fora da app, ou escolhe «Não, mais ninguém».'}};
  if(soma>=10000)return {erro:{campo:ultimo,msg:'As quotas de quem está fora da app têm de somar menos de 100%.'}};
  return {fora:out};
}
/* Repinta a janela onde os de fora estão a ser escritos: o formulário do
   imóvel ou a proposta.
   Recebe: pref — a janela.
   Devolve: nada. */
function imvForaRepintar(pref){
  if(pref==='p'){collectProp();repaintProp();return}
  imvPropostaRepintar();
}
/* O seletor «Há outros donos fora da app?» do formulário mudou: com «Sim» e
   sem linhas, nasce uma em branco.
   Devolve: nada — repinta o formulário. */
function imvForaMudouNoForm(){imvForaEscolha('p',val('p_foraEstado'))}
/* Aplica a escolha da pergunta dos de fora numa janela.
   Recebe: pref — a janela; v — '', 'nao' ou 'sim'.
   Devolve: nada — repinta a janela. */
function imvForaEscolha(pref,v){
  const ed=imvForaEd(pref);
  imvForaColher(pref);
  ed.estado=['nao','sim'].indexOf(v)>-1?v:'';
  if(ed.estado==='sim'&&!ed.linhas.length)ed.linhas.push({id:'',nome:'',quota:''});
  imvForaRepintar(pref);
}
/* «Adicionar dono fora da app»: uma linha em branco no fim.
   Recebe: pref — a janela.
   Devolve: nada — repinta a janela. */
function imvForaAdicionar(pref){
  const ed=imvForaEd(pref);
  imvForaColher(pref);
  ed.estado='sim';ed.linhas.push({id:'',nome:'',quota:''});
  imvForaRepintar(pref);
}
/* O remover de uma linha dos de fora; sem linhas, a resposta volta a «Não».
   Recebe: pref — a janela; i — o índice da linha.
   Devolve: nada — repinta a janela. */
function imvForaRemover(pref,i){
  const ed=imvForaEd(pref);
  imvForaColher(pref);
  ed.linhas.splice(Number(i),1);
  if(!ed.linhas.length)ed.estado='nao';
  imvForaRepintar(pref);
}
/* As percentagens entre as contas acertadas como o servidor as acerta
   (worker/src/lib/acesso.js:acertarQuotas, D93): cada uma ao centésimo e a
   soma exatamente 100, com o que falta (ou sobra) do arredondamento na
   última — só o arredondamento, até 0,05 pontos por percentagem; 50/49,6
   não passa. Se a última ficasse negativa, o acerto vai para a maior.
   Recebe: shares — {id: percentagem}, pela ordem do ecrã.
   Devolve: {quotas} ou {erro, soma} (a soma escrita, para a frase). */
function imvAcertarQuotas(shares){
  const ids=Object.keys(shares||{});
  const cent=ids.map(k=>Math.round(Number(shares[k])*100));
  const soma=cent.reduce((n,v)=>n+v,0)/100;
  if(!ids.length||cent.some(v=>!isFinite(v)||v<0))return {erro:'Escreve uma quota entre 0 e 100 para cada dono.',soma};
  const falta=10000-cent.reduce((n,v)=>n+v,0);
  if(Math.abs(falta)>5*ids.length)return {erro:imvFraseSoma(soma),soma};
  let k=ids.length-1;
  if(cent[k]+falta<0)cent.forEach((v,j)=>{if(v>cent[k])k=j});
  cent[k]+=falta;
  const quotas={};ids.forEach((u,j)=>{quotas[u]=cent[j]/100});
  return {quotas};
}
/* As percentagens da casa toda de cada conta, com os de fora a abater,
   passadas a percentagens entre as contas (o ownerShares, que soma 100 entre
   elas — o que os Saldos e o servidor guardam) e acertadas.
   Recebe: casa — {id: % da casa toda}; foraSoma — a soma dos de fora (%).
   Devolve: {quotas} ou {erro, soma} — a soma da casa toda, com os de fora. */
function imvQuotasEntreContas(casa,foraSoma){
  const ids=Object.keys(casa||{}),f=Number(foraSoma)||0;
  const total=Math.round((sum(ids.map(u=>Number(casa[u])||0))+f)*100)/100;
  if(ids.some(u=>!(Number(casa[u])>=0)))return {erro:'Escreve uma quota entre 0 e 100 para cada dono.',soma:total};
  if(Math.abs(total*100-10000)>5*(ids.length+1))return {erro:imvFraseSoma(total),soma:total};
  const resto=100-f,rel={};
  ids.forEach(u=>{rel[u]=resto>0?Math.round(Number(casa[u])/resto*10000)/100:0});
  const a=imvAcertarQuotas(rel);
  return a.erro?Object.assign(a,{soma:total}):a;
}
/* As percentagens das contas como ficam gravadas, a partir das escritas
   (em % da casa toda) e dos de fora: em branco, partes iguais do que sobra;
   escritas todas, têm de somar 100 com os de fora, a menos do arredondamento
   (0,05 pontos por percentagem, a tolerância do servidor) — a diferença não
   se espalha em silêncio pelas escritas: é de alguém, e diz-se quem nos de
   fora (D93). As escritas ficam como estão (o sharesOf divide-as entre as
   contas, e três de 33,33 dão um terço a cada). Com os de fora e
   algum em branco, os em branco ficam escritos com a sua parte do que sobra,
   para o sharesOf (que divide entre as contas) dar a quota certa.
   Recebe: os — os ids das contas com ficha; raw — o ownerShares escrito;
   fora — os de fora (null, [] ou a lista, já válidos).
   Devolve: {sh, soma, falha} — o ownerShares a gravar, a soma da casa toda
   com os de fora (só com alguma escrita), e falha true quando não somam 100. */
function imvQuotasCalcular(os,raw,fora){
  raw=raw||{};
  const fs=sum((fora||[]).map(f=>Number(f.quota)||0));
  const tem=o=>raw[o]!=null&&raw[o]!==''&&isFinite(Number(raw[o]))&&Number(raw[o])>=0;
  const escritas=os.filter(tem),branco=os.filter(o=>!tem(o)),sh=Object.assign({},raw);
  if(!escritas.length)return {sh,soma:null,falha:false};
  const soma=Math.round((sum(escritas.map(o=>Number(raw[o])))+fs)*100)/100;
  if(!branco.length&&Math.abs(soma*100-10000)>5*(escritas.length+(fora||[]).length))return {sh,soma,falha:true};
  if(branco.length&&soma>100.005)return {sh,soma,falha:true};
  if(branco.length&&fs>0){
    const resto=Math.max(0,100-soma),cada=Math.floor(resto/branco.length*100)/100;
    branco.forEach((o,i)=>{sh[o]=i===branco.length-1?Math.round((resto-cada*(branco.length-1))*100)/100:cada});
  }
  return {sh,soma,falha:false};
}
/* Quanto somam as quotas e quanto têm de somar, a mesma frase no formulário e
   na janela das quotas.
   Recebe: soma — a soma da casa toda, com os de fora (%).
   Devolve: a frase (texto). */
function imvFraseSoma(soma){return 'As quotas somam '+imvQuotaTexto(soma/100)+', e têm de somar 100%.'}
/* A frase do formulário quando as quotas escritas não somam 100: quanto
   somam, e onde se diz de quem é o resto.
   Recebe: soma — a soma da casa toda, com os de fora (%).
   Devolve: a frase (texto). */
function imvFraseQuotasSoma(soma){
  return imvFraseSoma(soma)+' Se o resto é de alguém sem conta na app, diz quem em «Há outros donos fora da app?».';
}
/* As quotas do formulário sem nuvem, validadas e prontas a gravar (D08,
   D93): os de fora (imvForaValidar) e as percentagens das contas, escritas
   como % da casa toda (imvQuotasCalcular).
   Devolve: {ok:true} — e o pForm com o comproprietariosFora e o ownerShares
   novos — ou {erro:{campo, msg}} sem mexer em nada. */
function imvQuotasDoFormulario(){
  const p=pForm,v=imvForaValidar('p');
  if(v.erro)return v;
  const fora=v.fora===null?null:normForaDaApp(v.fora);
  const os=(p.ownerIds||[]).filter(o=>owner(o)),c=imvQuotasCalcular(os,p.ownerShares,fora);
  if(c.falha){const o=os.find(x=>(p.ownerShares||{})[x]!=null&&p.ownerShares[x]!=='')||os[0];return {erro:{campo:'p_share_'+o,msg:imvFraseQuotasSoma(c.soma)}}}
  p.comproprietariosFora=fora;
  p.ownerShares=c.sh;
  return {ok:true};
}
/* Um segmentado de duas escolhas do formulário (o destino, o tipo de
   arrendamento), com a frase da escolha feita por baixo. O realce é uma peça
   à parte (.segm-polegar), posta na escolha pela classe i0/i1, que desliza de
   uma escolha para a outra (imovel.js:imvSegDeslizar) — o fundo trocado de um
   botão para o outro era um salto. A peça leva o contorno no cobalto e o
   texto aceso o --accent-text (estilos.css, a secção ajustes-v40d 1.1): vê-se
   no claro, no escuro e quando o browser escurece a página à força.
   O campo é uma peça do grupo que cresce (data-parte, continuidade.js:partesDe):
   quando o de cima muda e este fica, fica no sítio.
   Recebe: rotulo — o nome do grupo; ops — [[valor, rótulo, frase]]; atual — o
   valor escolhido; fn — o nome da função que muda a escolha.
   Devolve: o HTML do campo. */
function imvSegmentado(rotulo,ops,atual,fn){
  const on=ops.find(o=>o[0]===atual)||ops[0],i=ops.indexOf(on);
  return `<div class="imv-campo" data-parte="seg-${fn}"><div class="flabel" id="imv_seg_${fn}">${rotulo}</div>
    <div class="segm desliza" id="imv_segm_${fn}" role="radiogroup" aria-labelledby="imv_seg_${fn}"><span class="segm-polegar i${i}" aria-hidden="true"></span>${ops.map(([k,lb])=>
      `<button type="button" role="radio" aria-checked="${k===on[0]?'true':'false'}" class="${k===on[0]?'on':''}" data-toca="rascunho" data-click="${fn}('${k}')">${lb}</button>`).join('')}</div>
    <div class="hint imv-seg-frase">${on[2]}</div></div>`;
}
/* Constrói o HTML do formulário do imóvel a partir de pForm, em grupos como
   a prancheta M-NovoImovel, pela ordem das respostas (N057, N058): o nome, a
   morada e «O imóvel fica fora de Portugal» (com o país e o código da
   tabela X), o destino (com a nota dos contratos por acabar num «Uso
   próprio», N129), o tipo de arrendamento com os quartos e a parte
   arrendada de cada quarto (KAN-152: cada quarto num cartão, com o nome, a
   parte e o remover numa linha, e o cabeçalho com as mesmas colunas, o
   «Parte da casa» por cima dos campos da parte — estilos.css:.imv-quarto), e «Não sou dono: arrendo-o e subarrendo-o» (N023); o
   grupo «Para o Anexo F», sempre aberto, com o código da freguesia, o tipo
   de prédio, o artigo e a fração ou secção; os proprietários e as
   quotas-partes; os valores; as hipotecas; as despesas fixas; e, recolhidos,
   as fotos, os dados oficiais (os do contrato em PDF, o VPT, a afetação, o
   6A e o 6B) e o anúncio com os comentários.
   Cada campo aparece quando as respostas de cima o fazem contar — e sempre
   que já tem valor, para nunca se gravar um campo escondido: o que é só de
   Portugal (imvEmPortugal), o que é de um imóvel com rendas num ano que a
   Declaração resume (imvArrenda, e não só o destino de hoje), o que é de um
   urbano (o tipo nasce «—» e só «Rústico» esconde) e o que é de quem é dono
   (imvSubAtivo). Só lê — quem escreve de volta é collectProp().
   Devolve: string de HTML do formulário, pronta a inserir com innerHTML. */
function propBody(){
  const p=pForm,ls=p.loans||[],R=p.reabilitacao||{},sub=imvSubAtivo(p);
  /* a aquisição e as hipotecas não são de quem subarrenda (N058) */
  const aquisicao=!sub||p.purchase>0||!!p.purchaseDate||!!R.tipo,hipotecas=servicoLigado('credits')&&(!sub||ls.length>0);
  /* sem «Ver valores e avaliação» o servidor não manda os valores nem a data
     de aquisição, nem grava o que vier neles (KAN-449): o grupo não se mostra */
  const verValores=pode(p.id,'report.view');
  return `<div class="form imv-form">
    <div class="sect imv-grupo">
      <label data-parte="nome">Nome <span class="req">*</span><input id="p_name" value="${esc(p.name)}" placeholder="Ex: T2 Lisboa" autocomplete="off"></label>
      <label data-parte="morada">Morada<input id="p_addr" value="${esc(p.address)}" placeholder="Opcional" autocomplete="off"></label>
      ${imvForaPTHtml(p)}
      ${imvSegmentado('Destino do imóvel',[['investimento','Arrendamento','Para render: tem contratos e rendas.'],['proprio','Uso próprio','Para ti ou para a família, sem rendas.']],p.use,'setUse')}
      ${imvUsoProprioAviso(p)}
      ${p.use==='investimento'?imvSegmentado('Tipo de arrendamento',[['inteiro','Imóvel inteiro','Um contrato só, para o imóvel todo.'],['quartos','Por quartos','Um contrato por quarto.']],p.rentalMode,'setMode'):''}
      ${p.use==='investimento'&&p.rentalMode==='quartos'?`<div class="imv-campo" data-parte="quartos"><div class="imv-quartos-cab"><div class="flabel">Quartos <span class="imv-quartos-nome">(nome&nbsp;opcional)</span></div>
          <span class="imv-quartos-parte">Parte da casa</span><button type="button" class="imv-ajuda" data-toca="camada" data-click="imvExplicarParte()" aria-label="Explicar: ${esc(IMV_PARTE_QUARTO_AJUDA.titulo)}" aria-haspopup="dialog">${ic('ajuda',18)}</button></div>
        <div class="imv-quartos">${(p.rooms||[]).map(r=>{const v=imvParteDoQuarto(r.parte);return `<div class="roomrow imv-quarto" data-parte="q-${esc(r.id)}">
          <input id="p_room_${esc(r.id)}" value="${esc(r.name)}" placeholder="Ex: Quarto da varanda" aria-label="Nome do quarto (opcional)" autocomplete="off">
          <span class="imv-pct"><input id="p_room_parte_${esc(r.id)}" type="text" inputmode="decimal" value="${typeof v==='number'?esc(dec(v)):esc(r.parte==null?'':String(r.parte))}" placeholder="Opcional" aria-label="Parte da casa de ${esc(r.name||'o quarto')} (%, opcional)" data-input="imvPartesEscritas()" autocomplete="off"><span aria-hidden="true">%</span></span>
          <button type="button" class="btn ghost so-icone" aria-label="Remover ${esc(r.name||'o quarto')}" data-toca="rascunho" data-click="delRoom('${jsq(r.id)}')">${ic('x',18)}</button></div>`}).join('')}
          <button type="button" class="btn sm imv-mais" data-parte="q-mais" data-toca="rascunho" data-click="addRoom()">${ic('plus',16)} Adicionar quarto</button></div>
        <div id="imv_partesSoma" class="imv-lugar" aria-live="polite">${imvPartesSomaHtml(p)}</div></div>`:''}
      ${imvSubSect(p)}
    </div>
    ${imvAnexoFSect(p)}
    ${seccaoDosDonos()}
    ${!verValores?'':`<div class="sect imv-grupo">
      ${imvCab('Valores')}
      <div class="imv-2col">
        <label>Valor de mercado (€)<input id="p_value" type="text" inputmode="decimal" value="${imvEurosNoCampo(p.value)}" placeholder="Opcional" autocomplete="off"></label>
        ${aquisicao?`<label>Valor de aquisição (€)<input id="p_purchase" type="text" inputmode="decimal" value="${imvEurosNoCampo(p.purchase)}" placeholder="Opcional" autocomplete="off"></label>`:''}</div>
      ${aquisicao?`<label>Data de aquisição${R.tipo?' <span class="req">*</span>':''}<input id="p_purchaseDate" type="date" value="${esc(p.purchaseDate||'')}"></label>
      <div class="hint imv-colado">Serve para o Anexo G, se um dia venderes${R.tipo?', e para o quadro 6A do imóvel reabilitado':''}.</div>`:''}
    </div>`}
    ${!hipotecas?'':`<div class="sect imv-grupo">
      ${imvCab('Hipotecas',`<span class="small num">${ls.length?(ls.length+(ls.length===1?' hipoteca · ':' hipotecas · ')+euro2(payOf(p))+'/mês'):'nenhuma'}</span>`)}
      ${ls.map((l,i)=>loanSect(l,i)).join('')}
      ${ls.length>1?`<div class="card u-bg-v-tint u-p-12px">
        <div class="stat u-pt-0 u-b-0"><span>Total das prestações</span><b class="u-fs-16px">${euro2(payOf(p))}/mês</b></div>
        <div class="hint">${euro(debtOf(p))} em dívida no total.</div></div>`:''}
      <button type="button" class="btn imv-mais" data-toca="rascunho" data-click="addLoan()">${ic('plus',18)} ${ls.length?'Adicionar outra hipoteca':'Adicionar hipoteca'}</button>
      <div class="hint">${ls.length?'Um imóvel pode ter várias hipotecas em simultâneo. Todas contam para a dívida do imóvel e para a dívida face ao valor, na Avaliação.':'Crédito à aquisição ou outro. A app simula a prestação enquanto escreves e, se a hipoteca vem de trás, propõe registar as prestações em falta.'}</div>
    </div>`}
    ${fixasSect()}
    ${fold('photos','Fotos',fileBlock('',p.photos||[],'p_photoin','propAddPhotos','delPropPhoto',{photos:true,move:1,semAdicionar:!pode(p.id,'file.add'),hint:'A primeira foto é a capa do imóvel. Arrasta pelo puxador para reordenar.'}),{icon:'photo',open:!!(p.photos||[]).length,summary:(p.photos||[]).length?p.photos.length+' foto'+(p.photos.length===1?'':'s'):'a primeira é a capa'})}
    ${fold('reg','Dados oficiais',imvRegistaisCampos(p),
      {icon:'recibo',summary:[p.freguesia||p.parish||'',p.freguesiaCodigo?'freguesia n.º '+p.freguesiaCodigo:'',p.registry?'descrição predial n.º '+p.registry:''].filter(Boolean).join(' · ')||'para o contrato em PDF'})}
    ${fold('text','Anúncio e comentários',`<label>Descrição para anúncios<textarea id="p_listing" placeholder="Opcional">${esc(p.listing||'')}</textarea></label>
      ${richEditor('Comentários dos proprietários','p_notes',p.notes,'Opcional')}
      <div class="hint">Os comentários dos proprietários nunca chegam a quem colabora.</div>`,
      {icon:'lista',open:!!(p.listing||p.notes),summary:p.listing||p.notes?'com texto':'os comentários ficam entre os donos'})}
    <div class="hint">A renda, as datas e os inquilinos ficam no contrato, não aqui.</div></div>`;
}
/* O grupo «Para o Anexo F» do formulário, sempre aberto (N057): o código da
   freguesia, o tipo de prédio, o artigo matricial e a fração — a
   identificação matricial que o Anexo F pede em cada linha das rendas. Num
   rústico, o campo da fração leva a secção (como no artigo R 155 G); o tipo
   nunca se adivinha pela fração (a de um rústico é a secção). Aparece num
   imóvel em Portugal de arrendamento (imvArrenda: o destino, ou rendas num
   ano que a Declaração resume), e sempre que algum dos quatro já está
   escrito. Os campos continuam opcionais para guardar (a regra dos
   formulários: o exemplo com «(opcional)» no rótulo); a dica diz que o
   Anexo F os pede, e a ficha e a Declaração dizem o que falta.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML do grupo ('' quando não se aplica). */
function imvAnexoFSect(p){
  const escrito=!!(p.freguesiaCodigo||p.tipoPredio||String(p.matrix||'').trim()||String(p.fraction||'').trim());
  if(!escrito&&!(imvEmPortugal(p)&&imvArrenda(p)))return '';
  const rus=p.tipoPredio==='R';
  return `<div class="sect imv-grupo" id="imv_anexoF">
      ${imvCab('Para o Anexo F','<span class="small">da caderneta predial</span>')}
      <div class="imv-2col">
        <label>Código da freguesia (opcional)<input id="p_freguesiaCodigo" value="${esc(p.freguesiaCodigo||'')}" inputmode="text" autocapitalize="characters" spellcheck="false" maxlength="6" placeholder="Ex: 110623" autocomplete="off" data-input="imvMatrizEscrito()"></label>
        <label>Tipo de prédio${sel('p_tipoPredio',p.tipoPredio||'',[{v:'',label:'—'},{v:'U',label:'Urbano'},{v:'R',label:'Rústico'}],'imvTipoPredioMudou','rascunho')}</label></div>
      <div id="imv_lugar" class="imv-lugar">${imvLugarHtml(p)}</div>
      <div class="imv-2col">
        <label>Artigo matricial (opcional)<input id="p_matrix" value="${esc(p.matrix)}" placeholder="Ex: 4651" autocomplete="off" data-input="imvMatrizEscrito()"></label>
        <label>${rus?'Secção (opcional)':'Fração autónoma (opcional)'}<input id="p_fraction" value="${esc(p.fraction||'')}" placeholder="Ex: ${rus?'G':'A'}" autocomplete="off"></label></div>
      <div id="imv_matriz">${imvMatrizHtml(p)}</div>
      <div class="hint">O código da freguesia (6 caracteres), o tipo de prédio e o artigo vêm da caderneta predial atual (no Portal das Finanças) ou da nota de cobrança do IMI mais recente; o Anexo F pede-os em cada linha do quadro das rendas. Podes guardar sem eles: a ficha e a página do IRS dizem o que falta.
        ${rus?'Num prédio rústico, a secção vai no campo da fração (no artigo R 155 G, a secção é a G).':'A fração é a letra do prédio em propriedade horizontal; uma moradia não a tem.'}
        Em outubro de 2025 foram repostas cerca de 300 freguesias que estavam em uniões (Lei 25-A/2025): se o prédio era de uma união, o código e o artigo podem ter mudado — usa a caderneta de agora, não a da compra.</div></div>`;
}
/* O tipo de prédio mudou: num rústico, o campo da fração passa a «Secção» e
   a tipologia, o andar, o certificado energético e o 6A deixam de se pedir
   (o que já tem valor fica à vista).
   Devolve: nada — repinta o formulário. */
function imvTipoPredioMudou(){collectProp();repaintProp()}
/* A licença escrita diz que não é exigível («Não exigível», «Não é
   exigível»)? Era assim que se dizia, antes da seleção, que o prédio é
   anterior a 1951 (KAN-348), e continua a valer.
   Recebe: licenca — o texto da licença de utilização.
   Devolve: true ou false. */
function imvLicencaNaoExigivel(licenca){
  return /^\s*n[ãa]o\s+(?:é\s+)?exig[íi]vel\b/i.test(String(licenca||''));
}
/* O prédio é anterior a 1951 (ao RGEU, de 7 de agosto de 1951)? Pela seleção
   da ficha, ou pelo texto antigo na licença (imvLicencaNaoExigivel). O que o
   contrato em PDF faz com isso decide-o o contrato-pdf.js:ctPdfLicencaNaoExigivel:
   uma licença a sério ganha.
   Recebe: p — o imóvel (o do formulário ou o da base).
   Devolve: true ou false. */
function imvAnterior1951(p){return !!p&&(p.anterior1951===true||imvLicencaNaoExigivel(p.licence))}
/* A seleção do prédio anterior a 1951 mudou. Desligada, um «Não exigível»
   escrito na licença sai do campo, à vista: diz o mesmo que ela, e deixado lá
   voltava a ligá-la. Uma licença a sério nunca se toca.
   Devolve: nada — mexe no campo da licença e lê o formulário. */
function imvAnterior1951Mudou(){
  const l=document.getElementById('p_licence');
  if(l&&!chk('p_anterior1951')&&imvLicencaNaoExigivel(l.value))l.value='';
  collectProp();
}
/* Os campos da dobra «Dados oficiais»: os do contrato em PDF (a freguesia,
   o concelho e o distrito por extenso, a tipologia, o andar, a descrição
   predial, a rua, a porta, o código postal, a localidade, a licença, a
   seleção do prédio anterior a 1951 e o certificado energético), o VPT, a afetação e os benefícios do quadro 6
   (imvBeneficiosHtml). O que é só de Portugal (a freguesia, o concelho, o
   distrito, o VPT, a afetação, o prédio anterior a 1951) sai num imóvel lá fora, o que é de um
   urbano (a tipologia, o andar, o certificado energético) num rústico, e a
   afetação num subarrendado — menos o que já tem valor (N058).
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML (texto). */
function imvRegistaisCampos(p){
  const pt=imvEmPortugal(p),rus=p.tipoPredio==='R',sub=imvSubAtivo(p);
  const tem=v=>!!String(v==null?'':v).trim();
  // o VPT só com «Ver valores e avaliação» (o servidor não o manda sem ela, KAN-449)
  const vpt=(pt||p.vpt>0)&&pode(p.id,'report.view'),af=(pt&&!sub)||tem(p.afetacao);
  const fila=xs=>{const v=xs.filter(Boolean);return !v.length?'':v.length===1?v[0]:`<div class="${v.length>2?'row3':'row'}">${v.join('')}</div>`};
  return `${fila([pt||tem(p.freguesia||p.parish)?`<label>Freguesia<input id="p_freguesia" value="${esc(p.freguesia||p.parish||'')}" placeholder="Opcional" data-input="imvLugarPintar()"></label>`:'',
      pt||tem(p.concelho)?`<label>Concelho<input id="p_concelho" value="${esc(p.concelho||'')}" placeholder="Opcional" data-input="imvLugarPintar()"></label>`:'',
      pt||tem(p.distrito)?`<label>Distrito<input id="p_distrito" value="${esc(p.distrito||'')}" placeholder="Opcional" data-input="imvLugarPintar()"></label>`:''])}
      <div id="imv_lugarNota" class="imv-lugar">${imvLugarNotaHtml(p)}</div>
      ${fila([!rus||tem(p.tipologia)?`<label>Tipologia${sel('p_tipologia',p.tipologia||'',[{v:'',label:'—'}].concat(['T0','T1','T2','T3','T4','T5','T6'].map(x=>({v:x,label:x}))),'','rascunho')}</label>`:'',
      vpt?`<label>Valor patrimonial tributário (VPT, €)<input id="p_vpt" type="text" inputmode="decimal" value="${imvEurosNoCampo(p.vpt)}" placeholder="Opcional" autocomplete="off"></label>`:''])}
      ${af?`<label>Afetação (da caderneta)${sel('p_afetacao',p.afetacao||'',IMV_AFETACOES,'imvAfetacaoMudou','rascunho')}</label>`:''}
      ${fila([!rus||tem(p.floor)?`<label>Andar (opcional)<input id="p_floor" value="${esc(p.floor||'')}" placeholder="Ex: 2.º"></label>`:'',
      `<label>Descrição predial n.º (opcional)<input id="p_registry" value="${esc(p.registry)}" placeholder="Ex: 15937"></label>`])}
      <div class="row3">
        <label>Rua<input id="p_street" value="${esc(p.street||'')}" placeholder="Opcional"></label>
        <label>Número da porta<input id="p_doorNumber" value="${esc(p.doorNumber||'')}" placeholder="Opcional"></label>
        <label>Código postal (opcional)<input id="p_postalCode" value="${esc(p.postalCode||'')}" placeholder="Ex: 1200-195"></label></div>
      <div class="row">
        <label>Localidade<input id="p_locality" value="${esc(p.locality||'')}" placeholder="Opcional"></label>
        <label>Licença de utilização (opcional)<input id="p_licence" value="${esc(p.licence)}" placeholder="Ex: Alvará n.º 26/2013"></label></div>
      ${pt||imvAnterior1951(p)?`<label class="check"><input type="checkbox" role="switch" id="p_anterior1951"${imvAnterior1951(p)?' checked':''} data-change="imvAnterior1951Mudou()" aria-describedby="p_anterior1951_dica"> O prédio é anterior a 1951</label>
      <div class="hint u-mt-n4px" id="p_anterior1951_dica">Liga se foi construído antes de 7 de agosto de 1951: para habitação, a lei não exige a licença, e o contrato em PDF diz isso por ti. Junta-lhe um documento autêntico, como uma certidão, com a data da construção. Se escreveres a licença, é ela que vai no contrato.</div>`:''}
      ${!rus||tem(p.energyCert)||tem(p.energyClass)||tem(p.energyValid)?`<div class="row3">
        <label>Certificado energético (opcional)<input id="p_energyCert" value="${esc(p.energyCert)}" placeholder="Ex: SCE395442330"></label>
        <label>Classe (opcional)<input id="p_energyClass" value="${esc(p.energyClass)}" placeholder="Ex: D"></label>
        <label>Válido até<input id="p_energyValid" type="date" value="${esc(p.energyValid||'')}"></label></div>`:''}
      <div class="hint">Usados nas cláusulas do contrato em PDF. Deixa em branco o que não se aplicar — as frases correspondentes são omitidas.${vpt?' O VPT serve para repartir os gastos quando só se arrenda parte do imóvel.':''}${af?' A afetação decide o adicional ao IMI (AIMI): só contam os prédios urbanos de habitação e os terrenos para construção. Num imóvel que não é de habitação, pergunta-se também pela Loja com História (quadro 6B).':''}</div>
      ${imvBeneficiosHtml(p)}`;
}
/* A hipoteca do formulário já está guardada no imóvel?
   Recebe: lid — o id da hipoteca.
   Devolve: true/false; false num imóvel novo. */
function loanGuardada(lid){const p=prop((pForm||{}).id);return !!(p&&findLoan(p,lid))}
// Secção de uma hipoteca no formulário: no topo, o «Ler a partir da FINE ou
// do contrato» (fine.js:fineSect, só fora de produção); depois os campos
// consoante o tipo de taxa — com a marca dos que vieram do documento
// (fine.js:fineMarca, no rótulo) —, os produtos facultativos
// (loanProdSect: com eles, a TAN e o spread dizem-se «sem produtos»), caixa
// de simulação e documentos. O i serve só para o título por omissão.
// O caixote vermelho é só de uma hipoteca já guardada: numa por guardar, o
// formulário do imóvel tem o «Remover» neutro dos quartos e dos donos (o
// Cancelar deitava fora o resto do imóvel), e a janela «Nova hipoteca» não tem
// nada, porque o Cancelar dela faz o mesmo.
// Recebe: l — a hipoteca (objeto de normLoan); i — a posição dela na lista (a
// contar do zero), para o título "Hipoteca N" quando não tem nome; sozinha
// (opcional) — verdadeiro na janela só desta hipoteca (creditos.js:mortBody).
// Devolve: string de HTML da secção, pronta a inserir com innerHTML.
function loanSect(l,i,sozinha){
  const apagar=loanGuardada(l.id)?`<button type="button" class="btn sm danger so-icone" aria-label="Apagar a hipoteca" data-toca="dados" data-risco="destroi" data-click="delLoan('${jsq(l.id)}')">${ic('trash',16)}</button>`
    :sozinha?'':`<button type="button" class="btn ghost so-icone" aria-label="Remover ${esc(l.name||'a hipoteca')}" data-toca="rascunho" data-click="delLoan('${jsq(l.id)}')">${ic('x',18)}</button>`;
  const sem=(l.produtos||[]).length?' sem produtos':'',lid=esc(l.id),lq=jsq(l.id);
  return `<div class="sect">
    <div class="sect-head"><span class="ic">${ic('bank',18)}</span><b>${esc(l.name||'Hipoteca '+(i+1))}</b><span class="spacer"></span>
      ${apagar}</div>
    ${fineSect(l)}
    <div class="row">
      <label>Finalidade<input id="l_name_${lid}" value="${esc(l.name)}" placeholder="Opcional" autocomplete="off" data-input="liveLoan('${lq}')"></label>
      <label${fineMarca(l,'bank')}>Banco<input id="l_bank_${lid}" value="${esc(l.bank)}" placeholder="Opcional" autocomplete="off" data-input="liveLoan('${lq}')"></label></div>
    <div class="row3">
      <label${fineMarca(l,'outstanding')}>Capital em dívida (€) <span class="req">*</span><input id="l_out_${lid}" type="text" inputmode="decimal" value="${imvEurosNoCampo(capitalDoInicio(l,db.transactions))}" placeholder="Ex: 150000" data-input="liveLoan('${lq}')" autocomplete="off"></label>
      <label${fineMarca(l,'prazoMeses')}>Prazo (anos)<input id="l_years_${lid}" type="text" inputmode="numeric" value="${esc(l.years||'')}" placeholder="Opcional" data-input="liveLoan('${lq}')" autocomplete="off"></label>
      <label>Início<input id="l_start_${lid}" type="date" value="${esc(l.start||'')}"${minDaCompra(pForm,l.start)}></label></div>
    <div class="hint u-mt-n4px">À data de início: as prestações registadas abatem-no, e a caixa abaixo diz o que falta hoje. Se a hipoteca já vem de trás, ao guardar a app propõe registar as prestações desde então — e o capital desce com elas. Prazo em branco: 30 anos.</div>
    <div${fineMarca(l,'type')}><div class="flabel">Tipo de taxa</div>
      <div class="seg c3">${[['fixa','lock','Fixa','não muda'],['mista','split','Mista','fixa e depois variável'],['variavel','wave','Variável','Euribor + spread']]
        .map(([k,ico,lb,sb])=>`<button type="button" class="opt ${l.type===k?'on':''}" data-toca="rascunho" data-click="setLType('${lq}','${k}')"><span class="ic">${ic(ico,18)}</span><b>${lb}</b><small>${sb}</small></button>`).join('')}</div></div>
    ${l.type==='fixa'?`<div class="row">
      <label${fineMarca(l,'rate')}>${sem?'TAN sem produtos (%)':'Taxa anual TAN (%)'}<input id="l_rate_${lid}" type="text" inputmode="decimal" value="${l.rate?esc(dec(l.rate)):''}" placeholder="Opcional" data-input="liveLoan('${lq}')" autocomplete="off"></label>
      <label${fineMarca(l,'amortFeeFix')}>Comissão de amortização (%)<input id="l_ffix_${lid}" type="text" inputmode="decimal" value="${l.amortFeeFix!=null?esc(dec(l.amortFeeFix)):''}" placeholder="Opcional" autocomplete="off" data-input="liveLoan('${lq}')"></label></div>`:''}
    ${l.type==='mista'?`<div class="row">
        <label${fineMarca(l,'fixedYears')}>Anos com taxa fixa<input id="l_fy_${lid}" type="text" inputmode="numeric" value="${esc(l.fixedYears||'')}" placeholder="Opcional" data-input="liveLoan('${lq}')" autocomplete="off"></label>
        <label${fineMarca(l,'rate')}>Taxa fixa${sem} (%)<input id="l_rate_${lid}" type="text" inputmode="decimal" value="${l.rate?esc(dec(l.rate)):''}" placeholder="Opcional" data-input="liveLoan('${lq}')" autocomplete="off"></label></div>
      <div class="hint u-mt-n4px">Anos com taxa fixa em branco: 5.</div>`:''}
    ${l.type!=='fixa'?`<div class="row3">
      <label${fineMarca(l,'index')}>Indexante${sel('l_index_'+l.id,l.index,['3m','6m','12m'].map(x=>({v:x,label:'Euribor '+x})),'liveLoanAll','rascunho')}</label>
      <label${fineMarca(l,'euribor')}>Indexante (%)<input id="l_eur_${lid}" type="text" inputmode="decimal" value="${l.euribor?esc(dec(l.euribor)):''}" placeholder="Opcional" data-input="liveLoan('${lq}')" autocomplete="off"></label>
      <label${fineMarca(l,'spread')}>Spread${sem} (%)<input id="l_spr_${lid}" type="text" inputmode="decimal" value="${l.spread?esc(dec(l.spread)):''}" placeholder="Opcional" data-input="liveLoan('${lq}')" autocomplete="off"></label></div>
    <div class="row">
      ${l.type==='mista'?`<label${fineMarca(l,'amortFeeFix')}>Comissão amort. — fase fixa (%)<input id="l_ffix_${lid}" type="text" inputmode="decimal" value="${l.amortFeeFix!=null?esc(dec(l.amortFeeFix)):''}" placeholder="Opcional" autocomplete="off" data-input="liveLoan('${lq}')"></label>`:''}
      <label${fineMarca(l,'amortFeeVar')}>Comissão amort. — taxa variável (%)<input id="l_fvar_${lid}" type="text" inputmode="decimal" value="${l.amortFeeVar!=null?esc(dec(l.amortFeeVar)):''}" placeholder="Opcional" autocomplete="off" data-input="liveLoan('${lq}')"></label></div>`:''}
    ${loanProdSect(l)}
    <label class="check"><input type="checkbox" role="switch" id="l_stamp_${lid}" ${l.stampTax?'checked':''} data-change="toggleStamp('${lq}')">
      Pagar imposto do selo sobre os juros (${esc(dec(db.settings.stampPct??4))}%)</label>
    <div class="hint u-mt-n4px">As hipotecas mais antigas podem não o ter. Desliga se a tua prestação não o inclui.</div>
    <div class="card u-bg-v-tint" id="loanBox_${lid}">${loanBox(l)}</div>
    ${fileBlock('FINE e outros documentos',l.files||[],'l_filein_'+l.id,'loanAddFiles','delLoanFile',
      {arg:l.id,addLabel:'Anexar documento',semAdicionar:!pode(pForm.id,'file.add'),hint:'Ficha de Informação Normalizada Europeia, escritura, plano de amortização, cartas do banco.'})}
    <label class="check"><input type="checkbox" role="switch" id="l_autorec_${lid}" ${l.autoRec!==false?'checked':''}> Criar movimento recorrente da prestação</label>
    <div class="hint u-mt-n4px">Todos os meses a app pede para confirmar a prestação em Planeados, já com a hipoteca associada.</div>
    </div>`;
}
/* Lê os campos do DOM de volta para pForm. Tolerante a campos ausentes: as
   secções dobradas podem não estar no DOM e nesses casos ficam os valores
   que lá estavam. Chamar sempre antes de mexer em pForm ou de repintar.
   Devolve: nada — atualiza pForm com o que está no ecrã. */
function collectProp(){
  const p=pForm,has=id=>!!document.getElementById(id);
  if(has('p_name'))p.name=val('p_name');
  if(has('p_addr'))p.address=val('p_addr');
  if(has('p_value'))p.value=num(val('p_value'));
  if(has('p_purchase'))p.purchase=num(val('p_purchase'));
  if(has('p_vpt'))p.vpt=Math.max(0,num(val('p_vpt')));
  ['imi','condominio','seguro'].forEach(k=>{if(has('p_'+k))p[k]=Math.max(0,Math.round(num(val('p_'+k))*100)/100)});
  if(has('p_seguroMes'))p.seguroMes=Math.min(12,Math.max(0,Math.round(num(val('p_seguroMes')))));
  ['parish','freguesia','concelho','distrito','freguesiaCodigo','tipoPredio','tipologia','afetacao','purchaseDate','fraction','floor','street','doorNumber','postalCode','locality','registry','matrix','licence','energyCert','energyClass','energyValid'].forEach(k=>{
    const e=document.getElementById('p_'+k);if(e)p[k]=e.value});
  p.freguesiaCodigo=imvCodigoFreguesia(p.freguesiaCodigo);   /* sem espaços e em maiúsculas: 0302fe é 0302FE (D136) */
  /* o país (D133): em branco, ou «Portugal», é Portugal; o código da tabela X só fora dele */
  if(has('p_pais'))p.pais=paisDoImovel(val('p_pais'));
  if(has('p_paisCodigo'))p.paisCodigo=String(val('p_paisCodigo')||'').trim();
  if(!paisDoImovel(p.pais))p.paisCodigo='';
  /* o imóvel reabilitado (6A, D117): com «Não», os dados dele saem ao guardar (imvGravarFormulario) */
  const R=Object.assign({tipo:'',inicio:'',conclusao:'',certificado:false},p.reabilitacao||{});
  if(has('p_reabTipo'))R.tipo=['aru','nrau'].indexOf(val('p_reabTipo'))>-1?val('p_reabTipo'):'';
  if(has('p_reabInicio'))R.inicio=val('p_reabInicio');
  if(has('p_reabConclusao'))R.conclusao=val('p_reabConclusao');
  if(has('p_reabCertificado'))R.certificado=chk('p_reabCertificado');
  p.reabilitacao=R;
  if(has('p_lojaHistoria'))p.lojaComHistoria=chk('p_lojaHistoria');
  /* o prédio anterior a 1951 (KAN-348): desligado, só se escreve em quem já o tinha */
  if(has('p_anterior1951')){if(chk('p_anterior1951'))p.anterior1951=true;else if(p.anterior1951!==undefined)p.anterior1951=false}
  /* «Confirmei na caderneta» (D135): marcado, o dia em que se confirmou (o de antes, ou hoje) */
  if(has('p_matrizConfirmada'))p.matrizConfirmada=chk('p_matrizConfirmada')?(p.matrizConfirmada||today()):'';
  if(document.getElementById('p_notes'))p.notes=richVal('p_notes');
  if(has('p_listing'))p.listing=val('p_listing');
  (p.rooms||[]).forEach(r=>{const e=document.getElementById('p_room_'+r.id);if(e)r.name=e.value});
  photoLerNomes();
  const shr={};(p.ownerIds||[]).forEach(oid=>{const e=document.getElementById('p_share_'+oid);
    if(e&&String(e.value).trim()!==''){const v=numTaxa(e.value);if(v>=0)shr[oid]=v}else if(!e&&p.ownerShares&&p.ownerShares[oid]!=null&&p.ownerShares[oid]>=0)shr[oid]=p.ownerShares[oid]});
  p.ownerShares=shr;
  imvForaColher('p');
  /* o subarrendamento (D52) só o dono o vê e escreve: sem os campos no ecrã, fica o guardado */
  const sub=Object.assign({ativo:false,nifSenhorio:'',rendaMensal:0,parte:'',rendaParte:0},p.subarrendamento||{});
  if(has('p_sub_ativo')&&imvVejoCamposDeDono(p))sub.ativo=chk('p_sub_ativo');
  if(sub.ativo&&has('p_sub_nif'))sub.nifSenhorio=String(val('p_sub_nif')).replace(/\D/g,'').slice(0,9);
  if(sub.ativo&&has('p_sub_renda'))sub.rendaMensal=Math.max(0,Math.round(num(val('p_sub_renda'))*100)/100);
  /* a casa toda ou uma parte e, sendo parte, a renda dela (N023) */
  if(sub.ativo&&has('p_sub_parte')){const v=val('p_sub_parte');sub.parte=v==='toda'||v==='parte'?v:''}
  if(sub.ativo&&sub.parte==='parte'&&has('p_sub_rendaParte'))sub.rendaParte=Math.max(0,Math.round(num(val('p_sub_rendaParte'))*100)/100);
  p.subarrendamento=sub;
  /* a parte da casa de cada quarto (KAN-152): em branco, null; escrita, a
     percentagem, ou o texto como está para o imvPartesErro o recusar ao guardar */
  (p.rooms||[]).forEach(r=>{const e=document.getElementById('p_room_parte_'+r.id);if(!e)return;
    const v=imvParteDoQuarto(e.value);r.parte=typeof v==='number'?v:(String(e.value).trim()?String(e.value):null)});
  (p.loans||[]).forEach(l=>{
    const g=k=>document.getElementById('l_'+k+'_'+l.id);
    if(g('stamp'))l.stampTax=chk('l_stamp_'+l.id);
    if(g('autorec'))l.autoRec=chk('l_autorec_'+l.id);
    (l.files||[]).forEach(f=>{const e=document.getElementById('fn_'+f.id);if(e)f.name=e.value});
    if(g('name'))l.name=val('l_name_'+l.id);
    if(g('bank'))l.bank=val('l_bank_'+l.id);
    /* o campo é o capital da data de início; o capital em dívida deriva dele (fim deste ciclo) */
    if(g('out'))l.capitalInicio=Math.max(0,num(val('l_out_'+l.id))||0);
    if(g('years'))l.years=num(val('l_years_'+l.id))||30;
    if(g('start'))l.start=val('l_start_'+l.id);
    /* as percentagens leem-se pelo numTaxa: numa taxa «0,875» são 0,875,
       nunca 875 (o num() é para euros, onde três casas são milhares) */
    if(g('rate'))l.rate=numTaxa(val('l_rate_'+l.id));
    if(g('eur'))l.euribor=numTaxa(val('l_eur_'+l.id));
    if(g('spr'))l.spread=numTaxa(val('l_spr_'+l.id));
    if(g('fy'))l.fixedYears=num(val('l_fy_'+l.id))||5;
    if(g('index'))l.index=val('l_index_'+l.id);
    if(g('ffix'))l.amortFeeFix=Math.max(0,numTaxa(val('l_ffix_'+l.id)));
    if(g('fvar'))l.amortFeeVar=Math.max(0,numTaxa(val('l_fvar_'+l.id)));
    loanProdColher(l);
    /* o capital em dívida não se escreve: é o do início menos o que os pagamentos registados abateram */
    l.outstanding=saldoEmDivida(l,db.transactions);
  });
}
/* A frase que explica a divisão das quotas-partes, com os de fora da app
   (imvForaRascunho): partes iguais do que sobra, soma 100, o restante para
   quem não tem percentagem, ou — escritas e a não somar 100 — o que falta e
   onde se diz de quem é (não se normaliza em silêncio, D93).
   Recebe: owners — os proprietários do imóvel (objetos de pessoa, já filtrados);
   custom — se há percentagens escritas à mão (booleano); sumSh — a soma dessas
   percentagens (número, em %).
   Devolve: string de HTML com a frase, para pôr no hint das quotas. */
function shareHint(owners,custom,sumSh){
  if(!owners.length)return 'Sem proprietários. Podes filtrar a visão geral por proprietário e as contas entre donos dividem-se pela quota de cada um.';
  const fora=imvForaRascunho('p')||[],fs=sum(fora.map(f=>f.quota)),resto=Math.max(0,100-fs);
  const deFora=fora.length?` O resto (${dec(Math.round(fs*100)/100)}%) é de quem está fora da app.`:'';
  if(!custom)return owners.length>1?`Partes iguais (${dec(Math.round(resto*10/owners.length)/10)}% cada). Escreve a quota de cada um para uma divisão diferente.${deFora}`
    :(fora.length?`${esc(owners[0].name.split(' ')[0])} fica com ${dec(Math.round(resto*100)/100)}%.${deFora}`:'Proprietário único.');
  const c=imvQuotasCalcular(owners.map(o=>o.id),pForm.ownerShares,fora);
  if(c.falha)return esc(imvFraseQuotasSoma(c.soma));
  const fis=quotasFiscais(Object.assign({},pForm,{ownerShares:c.sh,comproprietariosFora:fora}),'');
  const parts=owners.map(o=>`${esc(o.name.split(' ')[0])} ${pct(fis[o.id]||0,0)}`).join(' · ');
  const branco=owners.some(o=>(pForm.ownerShares||{})[o.id]==null);
  return (branco?'Quem não tem quota escrita fica com o restante. ':`As quotas somam 100%${fora.length?' com quem está fora da app':''}. `)+parts;
}
// oninput das percentagens: relê o formulário e actualiza a frase das quotas.
// Devolve: nada — reescreve o hint das quotas no DOM.
function liveShares(){
  collectProp();
  const owners=(pForm.ownerIds||[]).map(owner).filter(Boolean);
  const e=document.getElementById('shareHint');
  if(e)e.innerHTML=shareHint(owners,hasShares(pForm),sum(owners.map(o=>Number((pForm.ownerShares||{})[o.id])||0)));
  /* com nuvem, num imóvel só meu, a minha quota ao lado dos de fora (imvQuotasSoTeu) */
  const m=document.getElementById('p_minhaQuota');
  if(m){imvForaColher('p');m.textContent=imvPropostaMinha('p')}
}
let _propPaint=null;
// Repinta o corpo do modal a partir de pForm (ou do pintor alternativo em
// _propPaint) e volta a carregar as miniaturas das fotos.
// Devolve: nada — redesenha a vista.
function repaintProp(){const b=modalBodyEl();if(!b)return;b.innerHTML=(_propPaint||propBody)();marcarDatasVazias(b);paintThumbs(pForm.photos)}
/* Repinta o formulário do imóvel com o primeiro grupo (o nome, o destino, o
   tipo de arrendamento e os quartos) a crescer ou a encolher até à altura
   nova, em vez de mudar de tamanho de um fotograma para o outro
   (continuidade.js:crescerEmAltura). É aí que os campos aparecem e somem.
   As peças do grupo têm chave (data-parte: o nome, a morada, cada
   segmentado, os quartos e cada quarto, o «Adicionar quarto»): o que fica
   não se mexe, o que sai desvanece onde estava, o que chega desvanece a
   entrar, e os quartos de baixo de um que se remove sobem a deslizar.
   Devolve: nada — redesenha a vista. */
function repaintPropCrescendo(){
  crescerEmAltura(()=>{const b=modalBodyEl();return b&&b.querySelector('.imv-grupo')},repaintProp);
}
/* O realce de um segmentado do formulário desliza da escolha de antes para a
   de agora. A repintura troca o segmentado por um novo, já com o realce no
   sítio novo; a peça parte do sítio velho por transform (o mesmo passo da
   classe i1: a largura dela mais o espaço entre botões) e chega ao novo, no
   --medio e na --curva-fita, a curva do que atravessa em bloco. Sem
   movimento, fica onde a classe a pôs.
   Recebe: fn — o nome da função do segmentado ('setUse' ou 'setMode'); de —
   o índice da escolha de antes.
   Devolve: nada — anima a peça (ou nada). */
function imvSegDeslizar(fn,de){
  const g=document.getElementById('imv_segm_'+fn),p=g&&g.querySelector('.segm-polegar');
  if(!p||!p.animate||semMovimento())return;
  const para=p.classList.contains('i1')?1:0;
  if(para===de)return;
  const passo=i=>i?'translateX(calc(100% + 2px))':'translateX(0)';
  p.animate([{transform:passo(de)},{transform:passo(para)}],
    {duration:msDoToken('--medio',200),easing:tokenTexto('--curva-fita','cubic-bezier(.4,0,.2,1)')});
}
/* O segmentado tem o foco (do teclado, ou do toque que o deu ao botão)? A
   repintura troca-o por um novo, e o foco caía no corpo da página: quem anda
   de Tab tinha de recomeçar do topo do formulário.
   Recebe: fn — o nome da função do segmentado ('setUse' ou 'setMode').
   Devolve: verdadeiro se o foco está num dos botões dele. */
function imvSegTemFoco(fn){
  try{const g=document.getElementById('imv_segm_'+fn),a=document.activeElement;return !!(g&&a&&g!==a&&g.contains(a))}
  catch(e){return false}
}
/* Devolve o foco à escolha acesa do segmentado novo, sem rolar o corpo.
   Recebe: fn — o nome da função do segmentado.
   Devolve: nada — mexe só no foco. */
function imvSegFocar(fn){
  try{const b=document.querySelector('#imv_segm_'+fn+' [aria-checked="true"]');if(b)b.focus({preventScroll:true})}catch(e){}
}
/* «Uso próprio» num imóvel com contratos que não acabaram (N129): mudar o
   destino não termina um contrato — as rendas dele continuam na Declaração e
   a renda planeada continua a pedir confirmação. Por baixo do destino, o
   formulário diz quantos há e oferece «Terminar o contrato» (a folha de
   sempre, contrato.js:endContract, com o dia em que acabou e o motivo: o
   quadro 10 e a comunicação da cessação dependem deles); um que ainda não
   começou abre-se na ficha (apaga-se lá). A mudança não termina nada
   sozinha: o dia e o motivo são da pessoa.
   Recebe: p — o imóvel do formulário.
   Devolve: o HTML da nota ('' sem nada a dizer). */
function imvUsoProprioAviso(p){
  if(p.use!=='proprio'||!p.id||!prop(p.id)||!servicoLigado('contracts')||!pode(p.id,'contract.view'))return '';
  const vivos=contractsOf(p.id).filter(ctVivo);if(!vivos.length)return '';
  const quem=c=>ctNames(c)+(isActive(c)?(ctFimMarcado(c)||c.end?', até '+dPT(ctFimMarcado(c)||c.end):''):c.start?', a partir de '+dPT(c.start):'');
  const um=vivos.length===1,c0=vivos[0];
  const frase=(um?'Este imóvel tem um contrato '+(isActive(c0)?'em vigor':'por começar')+' ('+quem(c0)+')':'Este imóvel tem '+vivos.length+' contratos que não acabaram ('+vivos.map(quem).join('; ')+')')
    +'. Passar a «Uso próprio» não '+(um?'o':'os')+' termina: as rendas continuam a contar no IRS e a renda planeada continua a pedir confirmação. Se o inquilino saiu, termina primeiro o contrato, com o dia em que acabou e o motivo.';
  const podeT=pode(p.id,'contract.add');
  const botoes=vivos.map(c=>{const nome=um?'':' «'+ctName(c)+'»',q=jsq(c.id);
    return isActive(c)?(podeT?`<button type="button" class="btn sm" data-toca="camada" data-click="imvTerminarDoFormulario('${q}')">Terminar o contrato${esc(nome)}</button>`:'')
      :`<button type="button" class="btn sm" data-toca="camada" data-click="ctView('${q}')">Ver o contrato${esc(nome)}</button>`}).join('');
  return `<div class="imv-nota imv-nota-aviso small" data-parte="uso-proprio" id="imv_uso_proprio">${esc(frase)}${botoes?`<div class="imv-botoes u-mt-12px">${botoes}</div>`:''}</div>`;
}
/* «Terminar o contrato», na nota do «Uso próprio» (N129): a folha de sempre
   (contrato.js:endContract) por cima do formulário, que fica como está; ao
   fechar a folha, o formulário repinta-se com o que tem escrito (a nota sai
   se já não houver contratos por acabar).
   Recebe: cid — o id do contrato.
   Devolve: nada. */
function imvTerminarDoFormulario(cid){
  collectProp();
  const form=modalTop();
  chamarServico('contracts','endContract',cid);
  const L=modalTop();if(!L||L===form)return;
  const antes=L.aoFechar;
  L.aoFechar=o=>{if(typeof antes==='function')antes(o);setTimeout(()=>{if(modalTop()===form){collectProp();repaintProp()}},0)};
}
// Muda o destino do imóvel (arrendamento/uso próprio) e repinta — os campos
// visíveis dependem dele: o realce desliza, o grupo cresce até eles, e o foco
// fica na escolha nova se estava no segmentado.
// Recebe: u — o destino: 'investimento' ou 'proprio'.
// Devolve: nada — redesenha a vista.
function setUse(u){
  const foco=imvSegTemFoco('setUse');
  collectProp();const de=pForm.use==='proprio'?1:0;pForm.use=u;
  repaintPropCrescendo();imvSegDeslizar('setUse',de);
  if(foco)imvSegFocar('setUse');
}
// Muda o tipo de arrendamento; ao passar a quartos sem nenhum criado, semeia
// dois para a lista não aparecer vazia. O foco, como no setUse.
// Recebe: m — o tipo de arrendamento: 'inteiro' ou 'quartos'.
// Devolve: nada — redesenha a vista.
function setMode(m){
  const foco=imvSegTemFoco('setMode');
  collectProp();const de=pForm.rentalMode==='quartos'?1:0;pForm.rentalMode=m;
  if(m==='quartos'&&!(pForm.rooms||[]).length)pForm.rooms=[{id:uid(),name:'Quarto 1'},{id:uid(),name:'Quarto 2'}];
  repaintPropCrescendo();imvSegDeslizar('setMode',de);
  if(foco)imvSegFocar('setMode');
}
// Acrescenta um quarto com nome sequencial e repinta.
// Devolve: nada — redesenha a vista.
function addRoom(){collectProp();pForm.rooms.push({id:uid(),name:'Quarto '+(pForm.rooms.length+1)});repaintPropCrescendo()}
/* Tira um quarto do formulário. Se algum contrato apontava para ele, perde já
   a ligação em db.contracts (não espera pelo Guardar do imóvel) e avisa.
   Recebe: rid — o id do quarto a tirar.
   Devolve: nada — redesenha a vista. */
function delRoom(rid){
  collectProp();
  const used=db.contracts.some(c=>c.roomId===rid);
  pForm.rooms=pForm.rooms.filter(r=>r.id!==rid);
  if(used){db.contracts.forEach(c=>{if(c.roomId===rid)c.roomId=null});toast('O contrato desse quarto ficou sem quarto associado.')}
  repaintPropCrescendo();
}
// Acrescenta uma hipoteca normalizada; a primeira chama-se "Aquisição" por
// omissão, as seguintes ficam sem nome até o utilizador dizer a finalidade.
// Devolve: nada — redesenha a vista.
function addLoan(){
  collectProp();
  pForm.loans.push(normLoan({name:pForm.loans.length?'':'Aquisição'}));
  repaintProp();
}
/* Apaga uma hipoteca depois de confirmar. Se há prestações registadas, os
   movimentos ficam mas perdem a ligação (loanId a null); os documentos
   anexados são apagados do IndexedDB de imediato, sem Anular. Uma hipoteca
   que ainda não foi guardada (loanGuardada) sai logo do formulário, como um
   quarto: não há nada para apagar.
   Recebe: lid — o id da hipoteca a apagar.
   Devolve: nada — abre a confirmação; só se apaga depois do sim. */
function delLoan(lid){
  collectProp();
  const l=findLoan(pForm,lid),used=db.transactions.filter(t=>t.loanId===lid).length;
  const drop=()=>{
    ((findLoan(pForm,lid)||{}).files||[]).forEach(f=>idbDel(f.id).catch(()=>{}));
    pForm.loans=pForm.loans.filter(x=>x.id!==lid);
  };
  if(!loanGuardada(lid)){drop();return repaintProp()}
  if(!used)return confirmModal('Apagar hipoteca',`Apagar «${esc(loanName(l))}»? Não tem prestações registadas.`,()=>{drop();repaintProp();toast('Hipoteca apagada.')});
  confirmModal('Apagar hipoteca',`Há ${used===1?'1 prestação registada':used+' prestações registadas'} em «${esc(loanName(l))}». ${used===1?'O movimento fica, mas deixa de estar ligado':'Os movimentos ficam, mas deixam de estar ligados'} a esta hipoteca.`,()=>{
    db.transactions.forEach(t=>{if(t.loanId===lid)t.loanId=null});
    drop();repaintProp();
    toast('Hipoteca apagada.');
  });
}
// Anexa os ficheiros escolhidos no input à hipoteca lid (assíncrono — lê e
// guarda os ficheiros primeiro) e repinta quando estiverem prontos.
// Recebe: input — o <input type="file"> com os ficheiros escolhidos; lid — o id
// da hipoteca a que se anexam.
// Devolve: nada — redesenha a vista quando os ficheiros estiverem guardados.
function loanAddFiles(input,lid){
  collectProp();
  takeFiles(input).then(ms=>{
    const l=findLoan(pForm,lid);if(!l)return;
    l.files=(l.files||[]).concat(ms);repaintProp();
    if(ms.length)toast(ms.length===1?'Documento anexado.':ms.length+' documentos anexados.');
  });
}
// Remove um documento de qualquer hipoteca que o tenha e apaga o blob do
// IndexedDB.
// Recebe: fid — o id do ficheiro a remover.
// Devolve: nada — redesenha a vista.
function delLoanFile(fid){
  collectProp();
  (pForm.loans||[]).forEach(l=>{l.files=(l.files||[]).filter(f=>f.id!==fid)});
  idbDel(fid).catch(()=>{});repaintProp();
}
// Liga/desliga o imposto do selo de uma hipoteca e refaz a simulação dela.
// Recebe: lid — o id da hipoteca.
// Devolve: nada — refaz a caixa de simulação no DOM.
function toggleStamp(lid){collectProp();const l=findLoan(pForm,lid);if(l)l.stampTax=chk('l_stamp_'+lid);liveLoan(lid)}
// Muda o tipo de taxa (fixa/mista/variável) e repinta — cada tipo tem os
// seus campos.
// Recebe: lid — o id da hipoteca; t — o tipo: 'fixa', 'mista' ou 'variavel'.
// Devolve: nada — redesenha a vista.
function setLType(lid,t){collectProp();const l=findLoan(pForm,lid);if(l)l.type=t;repaintProp()}
// Refaz a caixa de simulação da hipoteca lid sem repintar o resto do
// formulário; sem lid, refaz todas. As marcas da FINE dos campos que a
// pessoa mudou saem, o aviso da prestação refaz-se (fine.js:fineRefrescar) e
// a linha da taxa com os produtos ligados também (loanProdRefrescar).
// Recebe: lid (opcional) — o id da hipoteca cuja caixa se refaz; sem lid, todas.
// Devolve: nada — reescreve a(s) caixa(s) de simulação no DOM.
function liveLoan(lid){
  collectProp();
  if(lid){const l=findLoan(pForm,lid),b=document.getElementById('loanBox_'+lid);if(b)b.innerHTML=loanBox(l);loanProdRefrescar(l);fineRefrescar(l)}
  else liveLoanAll();
}
// Refaz as caixas de simulação de todas as hipotecas (o select do indexante
// e o do tipo de cada produto repintam-se a si próprios, por isso não dá
// para saber qual mudou).
// Devolve: nada — reescreve as caixas de simulação no DOM.
function liveLoanAll(){collectProp();(pForm.loans||[]).forEach(l=>{
  const b=document.getElementById('loanBox_'+l.id);if(b)b.innerHTML=loanBox(l);loanProdRefrescar(l);fineRefrescar(l)})}
/* ---- os produtos facultativos da hipoteca ----
   Cada produto (dados.js:normProduto) é uma linha com o tipo (a lista
   fechada, dados.js:PRODUTOS_HIPOTECA), a redução que dá — no spread na
   variável, na TAN na fixa, nas duas na mista —, o interruptor de quem o tem
   e o Remover. O spread e a TAN de cima passam a dizer-se «sem produtos», e
   uma linha diz a taxa em vigor com os ligados (credito.js:spreadEmVigor,
   taxaFixaEmVigor). Ligar, adicionar e remover mexem só no formulário
   (pForm): grava o Guardar. O estado do interruptor diz-se em palavras
   («Ligado»/«Desligado») e na cor da frente — o contorno da linha e a
   palavra no --accent —, porque o Samsung Internet escurece à força e só a
   frente sobrevive (docs/design.md, «Tema escuro e a regra do
   color-scheme»). */
var LOAN_PROD_FRASES={
  dica:'Os produtos que o banco pede para baixar a taxa (seguros, cartões, ordenado domiciliado). Adiciona cada um com a redução que dá, e liga os que tens.',
  custo:'O custo dos produtos (seguros, cartão) não entra na hipoteca: regista-o à parte, como despesa.',
  mista:'Na mista, um produto sem redução na taxa fixa baixa-a tanto como o spread.',
  mistaReducao:'A redução de spread não segue esta regra: baixa só o spread, e só nos meses dela, contados desde o início.',
  fixaReducao:'Na taxa fixa não há spread: esta redução não conta. Remove-a, ou escolhe outro tipo de taxa.',
  semMeses:'Diz durante quantos meses baixa o spread.',
};
/* O bloco «Produtos facultativos» do formulário da hipoteca: o título, a
   dica, uma linha por produto (loanProdLinha), o «Adicionar produto» e, com
   produtos, a taxa em vigor e a nota do custo. Lido da FINE e por mexer, o
   título fica na cor da marca (fine.js:fineMarca).
   Recebe: l — a hipoteca (de pForm).
   Devolve: o HTML do bloco (texto). */
function loanProdSect(l){
  const id=esc(l.id),ps=l.produtos||[],red=produtosReducoes(l.type),lido=fineMarca(l,'produtos')?' fine-lido':'';
  return `<div class="hip-prod${lido}" id="l_prods_${id}" role="group" aria-labelledby="l_prods_t_${id}">
    <div class="flabel" id="l_prods_t_${id}">Produtos facultativos</div>
    <div class="hint">${esc(LOAN_PROD_FRASES.dica)}</div>
    ${l.type==='mista'?`<div class="hint">${esc(LOAN_PROD_FRASES.mista)}${ps.some(p=>p.tipo==='reducao_spread')?' '+esc(LOAN_PROD_FRASES.mistaReducao):''}</div>`:''}
    ${ps.length?`<ul class="hip-prod-lista">${ps.map(p=>loanProdLinha(l,p,red)).join('')}</ul>`:''}
    <button type="button" class="btn sm hip-prod-add" id="l_padd_${id}" data-toca="rascunho" data-click="loanProdAdicionar('${jsq(l.id)}')">${ic('plus',16)} Adicionar produto</button>
    ${ps.length?`<p class="hip-prod-vigor" id="l_pvig_${id}" role="status">${esc(loanProdFraseVigor(l))}</p>
    <div class="hint">${esc(LOAN_PROD_FRASES.custo)}</div>`:''}</div>`;
}
/* Uma linha de produto: o tipo (o sel() da casa, com o nome do produto
   para o leitor de ecrã) e o Remover em cima; em baixo as reduções que o
   tipo de taxa tem e o interruptor, que leva o nome do produto escolhido
   (aria-labelledby no rótulo do sel) e diz o estado em palavras. A «Redução
   de spread» pede só a redução do spread e, obrigatório, «Durante (meses)»;
   na fixa não se oferece no tipo e, se já lá estava, a linha explica que não
   conta (LOAN_PROD_FRASES.fixaReducao).
   Recebe: l — a hipoteca; p — o produto; red — as reduções do tipo de taxa
   (credito.js:produtosReducoes).
   Devolve: o HTML do <li> (texto). */
function loanProdLinha(l,p,red){
  const id=esc(p.id),lid=jsq(l.id),pid=jsq(p.id),on=p.ativo===true,temp=p.tipo==='reducao_spread';
  const campo=(k,rot,v)=>`<label>${rot}<input id="l_p${k}_${id}" type="text" inputmode="decimal" value="${v!=null?esc(dec(v)):''}" placeholder="Ex: 0,10" autocomplete="off" data-input="liveLoan('${lid}')"></label>`;
  const meses=`<label>Durante (meses) <span class="req">*</span><input id="l_pmes_${id}" type="text" inputmode="numeric" value="${p.meses?esc(p.meses):''}" placeholder="Ex: 12" autocomplete="off" data-input="liveLoan('${lid}')"></label>`;
  const campos=temp?(red.spread?campo('spr','Baixa o spread em (%)',p.spread)+meses:`<div class="hint">${esc(LOAN_PROD_FRASES.fixaReducao)}</div>`)
    :(red.spread?campo('spr','Baixa o spread em (%)',p.spread):'')+(red.tan?campo('tan',l.type==='mista'?'Baixa a taxa fixa em (%)':'Baixa a TAN em (%)',p.tan):'');
  /* na fixa a redução de spread não se oferece; a que já lá estava continua escolhida */
  const tipos=PRODUTOS_HIPOTECA.filter(x=>x.id!=='reducao_spread'||red.spread||temp);
  return `<li class="hip-prod-linha${on?' on':''}" id="l_prow_${id}">
      <div class="hip-prod-cab"><label class="hip-prod-tipo"><span class="imv-so-leitor">Produto</span>${sel('l_ptipo_'+p.id,p.tipo,tipos.map(x=>({v:x.id,label:x.nome})),'loanProdTipoMudou','rascunho')}</label>
        <button type="button" class="btn ghost so-icone hip-prod-x" id="l_pdel_${id}" aria-label="Remover produto: ${esc(produtoNome(p.tipo))}" data-toca="rascunho" data-click="loanProdRemover('${lid}','${pid}')">${ic('trash',16)}</button></div>
      <div class="hip-prod-pe"><div class="hip-prod-red">${campos}</div>
        <button type="button" class="hip-prod-liga" id="l_pon_${id}" role="switch" aria-checked="${on}" aria-labelledby="lab_l_ptipo_${id}" data-toca="rascunho" data-click="loanProdLigar('${lid}','${pid}')"><span class="interruptor" aria-hidden="true"></span><span class="hip-prod-estado" id="l_pest_${id}">${on?'Ligado':'Desligado'}</span></button></div></li>`;
}
/* A linha da taxa em vigor com os produtos ligados: «Com os produtos
   ligados, o spread fica em 0,85 %.» (na fixa a TAN, na mista a taxa fixa e
   o spread); sem nenhum ligado, a de sem produtos. O spread é o deste mês (na
   mista, o do primeiro da fase variável: credito.js:mesDoSpread). Com uma
   redução de spread ligada, diz até quando dura (loanProdFraseReducao).
   Recebe: l — a hipoteca.
   Devolve: a frase. */
function loanProdFraseVigor(l){
  const red=produtosReducoes(l.type),partes=[];
  if(red.tan)partes.push((l.type==='mista'?'a taxa fixa':'a TAN')+' fica em '+dec(taxa3(taxaFixaEmVigor(l)))+'%');
  if(red.spread)partes.push('o spread '+(partes.length?'':'fica ')+'em '+dec(taxa3(spreadEmVigor(l)))+'%');
  const extra=loanProdFraseReducao(l);
  return (produtosLigados(l).length?'Com os produtos ligados, ':'Sem produtos ligados, ')+partes.join(' e ')+'.'+(extra?' '+extra:'');
}
/* O que a linha da taxa em vigor diz da redução de spread ligada: quando
   acaba e para quanto sobe o spread (credito.js:fimDaReducao, o relógio do
   fim da fase fixa); que já acabou; que na mista acaba antes do fim da taxa
   fixa e não muda nada; ou que sem os meses não conta. Na fixa, nada (a linha
   do produto já o diz).
   Recebe: l — a hipoteca.
   Devolve: a frase, ou '' sem redução de spread ligada. */
function loanProdFraseReducao(l){
  const rs=produtosLigados(l).filter(p=>p.tipo==='reducao_spread'&&Number(p.spread)>0);
  if(!rs.length||!produtosReducoes(l.type).spread)return '';
  if(!rs.some(p=>Number(p.meses)>=1))return 'A redução de spread só conta com os meses que dura.';
  const m=fimDaReducaoMes(l),N=Math.round((Number(l.years)||0)*12);
  if(m&&N&&m>=N)return 'A redução de spread dura até ao fim da hipoteca.';
  if(m){
    const r0=servicoLigado('recurring')?loanRecOf(l):null;
    const fim=fimDaReducao(l,db.transactions||[],today(),r0&&r0.next);
    const depois=dec(taxa3(spreadEmVigor(l,m)));
    return fim?'A redução de spread acaba em '+pzMes(fim)+': a partir daí o spread passa a '+depois+'%, e a prestação sobe.'
      :'Quando a redução de spread acabar, o spread passa a '+depois+'%, e a prestação sobe.';
  }
  const ja=loanMes(l),mais=Math.max.apply(null,rs.map(p=>Number(p.meses)||0));
  if(mais<=ja)return 'A redução de spread já acabou.';
  return 'A redução de spread acaba antes do fim da taxa fixa: não muda a prestação.';
}
/* Refaz só a linha da taxa em vigor (ao escrever uma redução, ao ligar), e
   só quando o texto muda: é uma região viva, e o leitor de ecrã anuncia-a.
   E o nome de cada Remover, que diz o produto (o tipo pode ter mudado no sel).
   Recebe: l — a hipoteca (de pForm; aguenta null).
   Devolve: nada — mexe no DOM. */
function loanProdRefrescar(l){
  if(!l||!(l.produtos||[]).length)return;
  const el=document.getElementById('l_pvig_'+l.id),t=loanProdFraseVigor(l);
  if(el&&el.textContent!==t)el.textContent=t;
  l.produtos.forEach(p=>{const x=document.getElementById('l_pdel_'+p.id);if(x)x.setAttribute('aria-label','Remover produto: '+produtoNome(p.tipo))});
}
/* Lê as linhas dos produtos de volta para a hipoteca (do collectProp): o
   tipo do sel (só um da lista), e as reduções escritas, pelo numTaxa e pela
   gama (dados.js:produtoReducao — fora de (0, 3] fica vazia). O ligado não
   se lê: vive em pForm (loanProdLigar). Um campo que não está no ecrã deixa
   o valor que lá estava.
   Recebe: l — a hipoteca de pForm.
   Devolve: nada — muda l.produtos. */
function loanProdColher(l){
  const red=v=>String(v==null?'':v).trim()?produtoReducao(numTaxa(v)):null;
  /* os meses: só um inteiro escrito com algarismos (dados.js:produtoMeses dá a gama) */
  const meses=v=>{const t=String(v==null?'':v).trim();return /^\d{1,4}$/.test(t)?produtoMeses(Number(t)):null};
  (l.produtos||[]).forEach(p=>{
    const t=document.getElementById('l_ptipo_'+p.id),s=document.getElementById('l_pspr_'+p.id),n=document.getElementById('l_ptan_'+p.id),me=document.getElementById('l_pmes_'+p.id);
    if(t&&PRODUTOS_HIPOTECA.some(x=>x.id===t.value))p.tipo=t.value;
    if(s)p.spread=red(s.value);
    if(n)p.tan=red(n.value);
    if(me)p.meses=meses(me.value);
    if(p.tipo!=='reducao_spread')p.meses=null;
  });
}
/* O campo «Durante (meses)» que falta: o da primeira redução de spread sem
   meses numa hipoteca que tem spread (na fixa a linha não tem o campo, e a
   redução não conta). É o que o Guardar recusa, junto ao campo
   (componentes.js:falhaCampo), no imóvel e na hipoteca (creditos.js:mortOpen).
   Recebe: loans — as hipotecas do formulário (array; aguenta nada).
   Devolve: o id do campo ('l_pmes_<id do produto>'), ou '' sem nenhum em falta. */
function loanProdSemMeses(loans){
  for(const l of loans||[]){
    if(!l||!produtosReducoes(l.type).spread)continue;
    const p=(l.produtos||[]).find(x=>x&&x.tipo==='reducao_spread'&&!produtoMeses(x.meses));
    if(p)return 'l_pmes_'+p.id;
  }
  return '';
}
/* Liga ou desliga um produto: muda só o formulário e o desenho do
   interruptor (sem repintar, o foco fica nele), e refaz a simulação e a taxa
   em vigor (liveLoan).
   Recebe: lid — o id da hipoteca; pid — o id do produto.
   Devolve: nada — mexe em pForm e no DOM. */
function loanProdLigar(lid,pid){
  collectProp();
  const l=findLoan(pForm,lid),p=l&&(l.produtos||[]).find(x=>x.id===pid);if(!p)return;
  p.ativo=!p.ativo;
  const b=document.getElementById('l_pon_'+pid),e=document.getElementById('l_pest_'+pid),row=document.getElementById('l_prow_'+pid);
  if(b)b.setAttribute('aria-checked',p.ativo?'true':'false');
  if(e)e.textContent=p.ativo?'Ligado':'Desligado';
  if(row)row.classList.toggle('on',p.ativo);
  liveLoan(lid);
}
/* O tipo de um produto mudou no sel(). Quando passa de ou para a «Redução de
   spread», a linha muda de campos (os meses, a TAN): repinta o formulário e
   devolve o foco ao tipo. Senão, como os outros campos, refaz só as caixas
   da simulação e a taxa em vigor (liveLoanAll), sem tirar o foco a ninguém.
   O sel() não diz qual mudou: compara-se o tipo de cada produto antes e
   depois de ler o ecrã.
   Devolve: nada — mexe em pForm e no DOM. */
function loanProdTipoMudou(){
  const antes={};
  (pForm.loans||[]).forEach(l=>(l.produtos||[]).forEach(p=>{antes[p.id]=p.tipo}));
  collectProp();
  let mudou=null;
  (pForm.loans||[]).forEach(l=>(l.produtos||[]).forEach(p=>{
    if(!mudou&&antes[p.id]!==undefined&&(antes[p.id]==='reducao_spread')!==(p.tipo==='reducao_spread'))mudou=p;
  }));
  if(!mudou)return liveLoanAll();
  repaintProp();
  const b=document.getElementById('selb_l_ptipo_'+mudou.id);if(b)try{b.focus()}catch(e){}
}
/* Adiciona uma linha de produto, desligada e sem redução: o primeiro tipo da
   lista que a hipoteca ainda não tem (ou «Outro produto»). A «Redução de
   spread» não se escolhe sozinha: não é um produto que o banco peça, e tem
   os meses obrigatórios. Repinta — os rótulos de cima passam a «sem
   produtos» — e leva o foco ao tipo novo.
   Recebe: lid — o id da hipoteca.
   Devolve: nada — mexe em pForm e repinta o formulário. */
function loanProdAdicionar(lid){
  collectProp();
  const l=findLoan(pForm,lid);if(!l)return;
  const usados=(l.produtos||[]).map(p=>p.tipo),livre=PRODUTOS_HIPOTECA.find(x=>x.id!=='conjunto'&&x.id!=='reducao_spread'&&x.id!=='outro'&&usados.indexOf(x.id)<0);
  const p=normProduto({tipo:livre?livre.id:'outro',ativo:false});
  l.produtos=(l.produtos||[]).concat([p]);
  repaintProp();
  const b=document.getElementById('selb_l_ptipo_'+p.id);if(b)try{b.focus()}catch(e){}
}
/* Remove a linha de um produto (só do formulário: grava o Guardar), repinta
   e devolve o foco ao «Adicionar produto».
   Recebe: lid — o id da hipoteca; pid — o id do produto.
   Devolve: nada — mexe em pForm e repinta o formulário. */
function loanProdRemover(lid,pid){
  collectProp();
  const l=findLoan(pForm,lid);if(!l)return;
  l.produtos=(l.produtos||[]).filter(p=>p.id!==pid);
  repaintProp();
  const b=document.getElementById('l_padd_'+lid);if(b)try{b.focus()}catch(e){}
}
/* HTML da caixa de simulação de uma hipoteca: prestação mensal decomposta em
   capital, juros e selo, o capital em dívida de hoje quando as prestações
   registadas já abateram o do início, a prestação de cada mudança de taxa
   por vir — o fim da fase fixa de uma mista e o fim de uma redução de spread
   temporária, dentro do plano e descontando as prestações já registadas — e
   custo total do crédito. Sem capital ou prazo devolve só a dica do que
   falta; liquidado, diz que está; com o prazo já esgotado pelas prestações
   registadas, avisa em vez de fingir uma prestação.
   Recebe: l — a hipoteca (objeto; aguenta null/undefined).
   Devolve: string de HTML da caixa, pronta a inserir com innerHTML; '' sem hipoteca. */
function loanBox(l){
  if(!l)return '';
  const capital=capitalDoInicio(l,db.transactions);
  if(!(capital>0)||!l.years)return `<div class="hint">Falta o capital em dívida e o prazo.</div>`;
  if(!(Number(l.outstanding)>0))return `<div class="hint">Hipoteca paga: as prestações registadas já pagaram o capital todo.</div>`;
  const c=loanCalc(l),a=amort(l);
  let extra='';
  /* as linhas do plano começam na próxima por pagar: a taxa muda em rows[mês − registadas], e o
     mês diz-se pelo mesmo relógio do aviso dos prazos (credito.js:mudancasComData, fimDaFaseFixa) */
  const ms=mudancasDaPrestacao(l);
  if(ms.length){
    const r0=servicoLigado('recurring')?loanRecOf(l):null;
    mudancasComData(l,a,r0&&r0.next).forEach(x=>{
      extra+=`<div class="stat"><span>Prestação a partir de ${MES[Number(x.fim.slice(5,7))-1]} ${esc(x.fim.slice(0,4))}</span><b>${euro2(x.row.pay+x.row.st)}</b></div>`;
    });
  }
  if(a.esgotado)extra+=`<div class="hint u-bl-3px-solid-v-warn u-pl-10px"><b>Prazo esgotado</b> — as prestações já registadas cobrem o prazo inteiro e ainda há dívida. Confirma o prazo e as prestações registadas.</div>`;
  /* o campo acima é o capital da data de início: o de hoje diz-se aqui, quando já é outro */
  const hoje=Math.abs(capital-Number(l.outstanding))>0.005?`<div class="stat"><span>Capital em dívida hoje</span><b>${euro2(l.outstanding)}</b></div>`:'';
  return `<div class="stat u-pt-0"><span>Prestação mensal</span><b class="u-fs-16px">${euro2(c.total)}</b></div>${hoje}
    <div class="stat"><span>Capital</span><b>${euro2(c.principal)}</b></div>
    <div class="stat"><span>Juros</span><b>${euro2(c.interest)}</b></div>
    ${l.stampTax?`<div class="stat"><span>Imposto do selo (${esc(dec(db.settings.stampPct??4))}% dos juros)</span><b>${euro2(c.stamp)}</b></div>`:''}${extra}
    <div class="stat u-b-0"><span>Custo total da hipoteca</span><b class="neg">${euro(a.totInt+a.totStamp)}</b></div>
    <div class="hint">${esc(rateLabel(l))} · ${c.n} prestações por pagar</div>`;
}
// Junta as fotos escolhidas no input às do imóvel (assíncrono) e repinta.
// Recebe: input — o <input type="file"> com as fotos escolhidas.
// Devolve: nada — redesenha a vista quando as fotos estiverem guardadas.
function propAddPhotos(input){
  collectProp();
  takeFiles(input).then(ms=>{pForm.photos=(pForm.photos||[]).concat(ms);repaintProp();
    if(ms.length)toast(ms.length===1?'Foto adicionada.':ms.length+' fotos adicionadas.')});
}
/* arrastar as fotos para a posição pretendida (rato e dedo) */
let _pd=null;
/* Início do arrasto (pointerdown no puxador): mede o passo entre linhas,
   captura o ponteiro e liga os handlers de mover e largar.
   Recebe: e — o PointerEvent do pointerdown; h — o puxador (o botão .pgrab);
   idx — a posição da foto na lista (recalculada aqui a partir do DOM).
   Devolve: nada — guarda o estado do arrasto em _pd. */
function photoDrag(e,h,idx){
  e.preventDefault();e.stopPropagation();
  // um arrasto que ficou a meio (outro dedo, um pointerup que se perdeu) acaba aqui
  if(_pd&&_pd.largar)_pd.largar();
  const row=h.closest('.prow');if(!row)return;
  const list=row.parentNode,rows=[...list.querySelectorAll('.prow')];
  idx=rows.indexOf(row);
  // uma linha que ainda assentava do arrasto de antes fica já no sítio
  rows.forEach(photoAssentaPara);
  const step=(rows.length>1&&rows[1].offsetTop-rows[0].offsetTop)||row.offsetHeight+8||60;
  const rol=photoRolante(row);
  _pd={idx,to:idx,row,rows,step,y0:e.clientY,y:e.clientY,id:e.pointerId,rol,top0:photoRolou(rol),vel:0,raf:0};
  row.classList.add('drag');
  try{h.setPointerCapture(e.pointerId)}catch(x){}
  /* Um ouvinte só, no documento: com o ponteiro capturado o evento chega ao
     puxador e sobe até aqui, e sem captura chega na mesma. Havia também um
     h.onpointermove, e cada movimento corria duas vezes. */
  const done=ev=>{if(ev&&_pd&&ev.pointerId!==_pd.id)return;
    document.removeEventListener('pointermove',photoDragMove);document.removeEventListener('pointerup',done);document.removeEventListener('pointercancel',done);
    photoDragEnd()};
  _pd.largar=done;
  document.addEventListener('pointermove',photoDragMove);
  document.addEventListener('pointerup',done);
  document.addEventListener('pointercancel',done);
}
// Durante o arrasto: a linha agarrada segue o ponteiro e as outras deslocam-se
// para mostrar onde ela vai cair.
// Recebe: e — o PointerEvent do movimento.
// Devolve: nada — mexe nos transforms das linhas.
function photoDragMove(e){
  if(!_pd||(e.pointerId!=null&&_pd.id!=null&&e.pointerId!==_pd.id))return;
  e.preventDefault();
  _pd.y=e.clientY;
  photoDragPintar();
  photoDragRolagem();
}
/* Põe a linha agarrada debaixo do dedo e as outras a abrir o lugar. Conta
   com o que a janela rolou desde que se pegou nela: a lista subiu com o
   scroll, e a linha tem de descer outro tanto para ficar no dedo.
   Devolve: nada — mexe nos transforms das linhas. */
function photoDragPintar(){
  if(!_pd)return;
  const dy=_pd.y-_pd.y0+photoRolou(_pd.rol)-_pd.top0;
  _pd.row.style.transform=`translateY(${dy}px)`;
  const to=Math.max(0,Math.min(_pd.rows.length-1,_pd.idx+Math.round(dy/_pd.step)));
  if(to!==_pd.to){_pd.to=to;
    _pd.rows.forEach((r,i)=>{if(r===_pd.row)return;
      let sh=0;
      if(_pd.idx<to&&i>_pd.idx&&i<=to)sh=-_pd.step;
      else if(_pd.idx>to&&i>=to&&i<_pd.idx)sh=_pd.step;
      r.style.transform=sh?`translateY(${sh}px)`:'';});
  }
}
/* Quanto rolou a área que rola (0 sem ela).
   Recebe: rol — o elemento que rola, ou null.
   Devolve: o scrollTop, em px. */
function photoRolou(rol){return rol&&typeof rol.scrollTop==='number'?rol.scrollTop:0}
/* Quem rola por baixo da lista das fotos: a primeira caixa acima dela que
   tem scroll (o corpo da janela), ou a página.
   Recebe: el — a linha agarrada.
   Devolve: o elemento que rola (ou null). */
function photoRolante(el){
  for(let p=el&&el.parentElement;p&&p!==document.body;p=p.parentElement){
    const o=getComputedStyle(p).overflowY;
    if((o==='auto'||o==='scroll')&&p.scrollHeight>p.clientHeight)return p;
  }
  return (el&&el.closest('.body'))||document.scrollingElement||null;
}
/* Perto da borda de cima ou de baixo da área que rola, ela rola sozinha,
   mais depressa quanto mais perto, para a foto poder ir para um lugar que
   não se vê (como o arrasto das tarefas, tarefas.js:tfArrastoRolagem). O
   dedo decide: é uma rolagem e não uma animação, e por isso vale também com
   o movimento reduzido.
   Devolve: nada — arranca ou pára o passo da auto-rolagem. */
function photoDragRolagem(){
  const a=_pd;if(!a||!a.rol||typeof a.rol.getBoundingClientRect!=='function')return;
  const r=a.rol===document.scrollingElement?{top:0,bottom:window.innerHeight}:a.rol.getBoundingClientRect();
  const cima=Math.max(r.top,0),baixo=Math.min(r.bottom,window.innerHeight),zona=56;
  let v=0;
  if(a.y<cima+zona)v=-Math.ceil(14*(cima+zona-a.y)/zona);
  else if(a.y>baixo-zona)v=Math.ceil(14*(a.y-(baixo-zona))/zona);
  a.vel=Math.max(-18,Math.min(18,v));
  if(a.vel&&!a.raf&&typeof requestAnimationFrame==='function')a.raf=requestAnimationFrame(photoDragPasso);
}
/* Um passo da auto-rolagem: rola, volta a pôr a foto debaixo do dedo, e
   continua enquanto o dedo estiver na zona e houver para onde rolar.
   Devolve: nada. */
function photoDragPasso(){
  const a=_pd;if(!a)return;a.raf=0;
  if(!a.vel||!a.rol)return;
  const antes=a.rol.scrollTop;a.rol.scrollTop+=a.vel;
  if(a.rol.scrollTop===antes)return;
  photoDragPintar();
  a.raf=requestAnimationFrame(photoDragPasso);
}
/* Largar a foto, sem saltos. As outras linhas já estão, pelo transform, no
   sítio onde a troca as deixa: troca-se a linha no DOM e limpam-se os
   transforms todos de uma vez, com a transição desligada (.pousar), e elas
   não se mexem. A largada estava onde o dedo a deixou: parte de lá e assenta
   no lugar novo (photoAssenta). Antes, os transforms limpavam-se com a
   transição ligada e a troca vinha no mesmo instante: as vizinhas saltavam
   um lugar e voltavam a deslizar.
   Só os nomes das fotos se leem do formulário (photoLerNomes): nada mais
   mudou, e o collectProp inteiro refazia as contas das hipotecas a cada
   largada.
   Devolve: nada — atualiza pForm.photos e a lista no DOM. */
function photoDragEnd(){
  if(!_pd)return;
  const {idx,to,row,rows}=_pd;
  if(_pd.raf&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(_pd.raf);   // a auto-rolagem pára ao largar
  _pd=null;
  const list=row.parentNode;
  const de=row.getBoundingClientRect().top;   // onde o dedo a deixou
  if(list)list.classList.add('pousar');
  rows.forEach(r=>{r.style.transform='';if(r!==row)r.classList.remove('drag')});
  if(to!==idx&&list){
    photoLerNomes();
    const a=pForm.photos,x=a.splice(idx,1)[0];a.splice(to,0,x);
    /* move só a linha no DOM: repintar tudo recarregava as miniaturas e demorava */
    const ref=rows[to];
    if(to>idx)list.insertBefore(row,ref.nextSibling);else list.insertBefore(row,ref);
    list.querySelectorAll('.capa').forEach(x2=>x2.remove());
    const first=list.querySelector('.prow .pth');
    if(first)first.insertAdjacentHTML('afterbegin','<span class="capa">capa</span>');
  }
  // o estilo novo (sem transform) fica assente antes de a transição voltar
  if(list){void list.offsetHeight;list.classList.remove('pousar')}
  photoAssenta(row,de-row.getBoundingClientRect().top);
}
/* A linha largada desliza do sítio onde o dedo a deixou para o lugar dela
   (--rapido, --curva-entra: chega e pousa), e só no fim perde a sombra do
   arrasto. Sem movimento pedido, ou já no sítio, pousa logo.
   Recebe: row — a linha largada (.prow); desl — px entre onde estava e o
   lugar novo (positivo: estava abaixo).
   Devolve: nada. */
function photoAssenta(row,desl){
  // só a desta largada: um dedo novo que pegou na linha (photoAssentaPara) já a tirou
  const pousa=()=>{if(row._assenta!==an)return;row._assenta=null;row.classList.remove('drag')};
  let an=null;
  if(!desl||Math.abs(desl)<0.5||semMovimento()||typeof row.animate!=='function'){row.classList.remove('drag');return}
  an=row.animate([{transform:'translateY('+desl+'px)'},{transform:'none'}],
    {duration:msDoToken('--rapido',120),easing:tokenTexto('--curva-entra','cubic-bezier(0,0,.2,1)')});
  row._assenta=an;
  an.onfinish=pousa;an.oncancel=pousa;
  // a rede de sempre: num separador escondido o onfinish não chega
  setTimeout(pousa,msDoToken('--rapido',120)+120);
}
/* Uma linha que ainda assenta de um arrasto acabado fica já no sítio (um
   dedo novo pega nela a meio).
   Recebe: r — uma linha (.prow).
   Devolve: nada. */
function photoAssentaPara(r){
  const an=r&&r._assenta;if(!an)return;
  r._assenta=null;
  try{an.cancel()}catch(e){}
  r.classList.remove('drag');
}
/* Lê do formulário só os nomes das fotos para o pForm (o que o collectProp
   faz a elas), sem o resto.
   Devolve: nada. */
function photoLerNomes(){
  (pForm&&pForm.photos||[]).forEach(f=>{const e=document.getElementById('fn_'+f.id);if(e)f.name=e.value});
}
// Tira uma foto do imóvel e apaga o blob e a miniatura do IndexedDB.
// Recebe: fid — o id da foto a tirar.
// Devolve: nada — redesenha a vista.
function delPropPhoto(fid){collectProp();pForm.photos=(pForm.photos||[]).filter(f=>f.id!==fid);idbDel(fid).catch(()=>{});idbDel('tn_'+fid).catch(()=>{});repaintProp()}
// Abre a lista dos proprietários ainda não associados para escolher um. Não
// há «criar novo»: um proprietário é uma conta Rendorium, e chega pela
// partilha (Pessoas › Proprietários), não por uma ficha feita à mão.
// Devolve: nada — abre a janela de escolha.
function addPropOwner(){
  collectProp();
  const free=db.owners.filter(o=>(pForm.ownerIds||[]).indexOf(o.id)<0);
  pickModal('Escolher proprietário',free.map(o=>({v:o.id,label:o.name,sub:[o.phone,o.email].filter(Boolean).join(' · '),avatar:true})),
    o=>{pForm.ownerIds.push(o.v);closeModal();repaintProp()});
}
// Desassocia um proprietário do imóvel e esquece a quota-parte dele.
// Recebe: oid — o id do proprietário a desassociar.
// Devolve: nada — redesenha a vista.
function delPropOwner(oid){collectProp();pForm.ownerIds=(pForm.ownerIds||[]).filter(x=>x!==oid);if(pForm.ownerShares)delete pForm.ownerShares[oid];repaintProp()}
/* Um imóvel apagado leva a parte dele de cada movimento de vários imóveis (um
   lote, movimento.js); as partes que ficam nos outros imóveis passam a ser o
   lote inteiro — menos uma parte, e o total a soma delas —, e uma só que
   sobre passa a movimento normal. Sem isto ficavam a dizer «dividido por 3»
   com duas partes, um lote incompleto para sempre, que ninguém edita nem
   apaga. Só quando todas as partes que ficam estão ao meu alcance: acertar
   uma que o servidor me recusa tirava-a da base local. Só dados: não chama os
   Movimentos (o imóvel é outro serviço).
   Recebe: id — o id do imóvel que sai; txs — os movimentos dele (as cópias).
   Devolve: as cópias das partes que mudaram, como estavam, para o Anular. */
function acertarLotesSemImovel(id,txs){
  const antes=[];
  new Set(txs.filter(x=>x.lote&&x.lote.id).map(x=>x.lote.id)).forEach(lid=>{
    const ficam=db.transactions.filter(x=>x.lote&&x.lote.id===lid&&x.propertyId!==id);
    if(!ficam.length||ficam.some(x=>!pode(x.propertyId,'tx.add')))return;
    ficam.forEach(x=>antes.push(JSON.parse(JSON.stringify(x))));
    if(ficam.length===1){ficam[0].lote=null;return}
    const total=Math.round(sum(ficam.map(x=>Number(x.amount)||0))*100)/100;
    ficam.forEach(x=>{
      const partes=Object.assign({},x.lote.partes||{});delete partes[id];
      x.lote=Object.assign({},x.lote,{n:ficam.length,total,partes});
    });
  });
  return antes;
}
/* Apaga o imóvel e, em cascata, os contratos e os movimentos associados, com
   Anular. A cópia guarda-se antes de apagar; as fotos e os documentos das
   hipotecas só saem do IndexedDB quando o Anular expira. As partes que o
   imóvel tinha em movimentos de vários imóveis saem com ele, e o resto desses
   movimentos acerta-se (acertarLotesSemImovel). Só quem o criou o apaga: num
   imóvel que não criei, «Apagar» é sair dele (imvSair). Com rendas de um ano
   por entregar, a confirmação diz quanto sai da Declaração e propõe marcá-lo
   vendido (imvAvisoDeApagar, D33); com outros donos na app, diz quem mais o
   perde e propõe transferir o controlo (imvAvisoDeApagarPartilhado, N067).
   Recebe: id — o id do imóvel a apagar.
   Devolve: nada — abre a confirmação; só se apaga depois do sim. */
function delProp(id){
  const p=prop(id),n=contractsOf(id).length;
  if(!p)return;
  /* um comproprietário ou um colaborador não apaga o imóvel de outro: sai dele */
  if(!souCriador(id))return imvSair(id);
  const aviso=imvAvisoDeApagar(p),outros=imvAvisoDeApagarPartilhado(p);
  confirmModal('Apagar imóvel',`Apagar «${esc(p.name)}»${n===1?', o seu contrato':n?`, os seus ${n} contratos`:''} e todos os movimentos associados?${outros?' '+outros:''}${aviso?' '+aviso:''}`,()=>{
    /* a cópia primeiro, os blobs só quando o Anular expirar: uma cascata
       destas confirmada por hábito era irrecuperável */
    const copia={p:JSON.parse(JSON.stringify(p)),
      cts:JSON.parse(JSON.stringify(db.contracts.filter(x=>x.propertyId===id))),
      txs:JSON.parse(JSON.stringify(db.transactions.filter(x=>x.propertyId===id)))};
    db.properties=db.properties.filter(x=>x.id!==id);if(dashProp===id)dashProp='';if(txProp===id)txProp='';
    db.contracts=db.contracts.filter(x=>x.propertyId!==id);
    db.transactions=db.transactions.filter(x=>x.propertyId!==id);
    const lotesAntes=acertarLotesSemImovel(id,copia.txs);
    /* sem ele, a nota do IMI dos donos é outra: as prestações dos outros imóveis seguem-na (KAN-231) */
    if(servicoLigado('recurring'))syncImiDosOutros(id);
    save();closeAllModals();render();
    comDesfazer('Imóvel apagado.',()=>{
      db.properties.push(copia.p);
      db.contracts=db.contracts.concat(copia.cts);
      /* as partes que ficaram voltam a ser como eram, e as do imóvel voltam */
      const volta=new Map(lotesAntes.map(x=>[x.id,x]));
      db.transactions=db.transactions.map(x=>volta.get(x.id)||x).concat(copia.txs);
      if(servicoLigado('recurring'))syncImiDosOutros(id);
    },()=>{
      (copia.p.photos||[]).forEach(f=>{idbDel(f.id).catch(()=>{});idbDel('tn_'+f.id).catch(()=>{})});
      (copia.p.loans||[]).forEach(l=>(l.files||[]).forEach(f=>idbDel(f.id).catch(()=>{})));
    });
  });
}
/* ---------- O imóvel vendido (D33) ----------
   «Marcar como vendido» no ⋯ da ficha guarda o dia da venda (p.vendido): a
   partir dele o imóvel sai das listas do dia a dia (lista-imoveis.js, com o
   filtro «Vendidos») e da visão geral (painel-geral.js:dashSemVendidos), e as
   rendas e os gastos ficam na Declaração dos anos em que foi da pessoa
   (dados.js:imovelVendido). «Desfazer venda» limpa a data. É dos donos: o
   servidor não aceita a venda de quem colabora. */
/* Os anos cuja Declaração ainda está por entregar: o corrente e, até ao fim
   da entrega (30 de junho; irsAno(ano).entrega.ate), o anterior.
   Recebe: hoje (opcional) — 'AAAA-MM-DD' (por omissão, o dia de hoje).
   Devolve: array de anos (números), do mais antigo para o mais recente. */
function imvAnosPorEntregar(hoje){
  const h=String(hoje||today()).slice(0,10),y=Number(h.slice(0,4));
  let ate=y+'-06-30';
  try{const v=irsAno(y-1);if(v&&v.entrega&&v.entrega.ate)ate=v.entrega.ate}catch(e){}
  return h<=ate?[y-1,y]:[y];
}
/* As rendas de um imóvel em cada ano por entregar (irs-papeis.js:ehRenda), por inteiro.
   Recebe: pid — o id do imóvel; hoje (opcional) — 'AAAA-MM-DD'.
   Devolve: array de {ano, total}, só dos anos com rendas. */
function imvRendasPorEntregar(pid,hoje){
  return imvAnosPorEntregar(hoje).map(ano=>({ano,total:Math.round(sum((db.transactions||[])
    .filter(t=>t.propertyId===pid&&String(t.date||'').startsWith(String(ano))&&ehRenda(t)).map(t=>Number(t.amount)||0))*100)/100}))
    .filter(x=>x.total>0);
}
/* O que a confirmação de apagar acrescenta quando o imóvel tem rendas de um
   ano por entregar: quanto sai da Declaração e, se ainda não está vendido, o
   «Marcar como vendido», que fecha a pergunta e abre o da venda.
   Recebe: p — o imóvel; antes (opcional) — o código a correr antes de abrir
   a venda, depois de fechar a pergunta (a seleção sai: 'CW.selLSair();').
   Devolve: o HTML (frase e botão), ou '' sem rendas por declarar. */
function imvAvisoDeApagar(p,antes){
  const rs=imvRendasPorEntregar(p.id);if(!rs.length)return '';
  const um=rs.length===1;
  const quais=um?`de ${rs[0].ano} deste imóvel (${euro2(rs[0].total)})`:`${listaE(rs.map(r=>'de '+r.ano+' ('+euro2(r.total)+')'))} deste imóvel`;
  const frase=`As rendas ${quais} deixam de entrar na página do IRS, e ${um?'esse ano ainda está':'esses anos ainda estão'} por entregar.`;
  if(p.vendido)return frase+' Já está marcado como vendido: não precisas de o apagar para o remover das listas.';
  return frase+` Se o vendeste, marca-o como vendido: sai das listas do dia a dia, e as rendas e os gastos ficam no IRS dos anos em que foi teu.`
    +`<div class="imv-botoes u-mt-12px"><button type="button" class="btn" data-toca="camada" data-click="closeModal();${antes||''}imvVendidoModal('${jsq(p.id)}')">Marcar como vendido</button></div>`;
}
/* O que a confirmação de apagar acrescenta num imóvel com outros donos na
   app (N067): quem mais o perde — sai da lista e da Declaração do IRS de cada
   um, também nos meses em que foi dono, e recebe um aviso (o servidor deixa-o:
   worker/src/lib/acesso.js:apagarCasa) — e, a quem o pode fazer, «Transferir
   o controlo» em vez de apagar (imvTransferir), que deixa o imóvel aos outros.
   Recebe: p — o imóvel.
   Devolve: o HTML (frase e botão; nomes escapados), ou '' sem outros donos. */
function imvAvisoDeApagarPartilhado(p){
  const eu=meuId(),outros=((p&&p.ownerIds)||[]).filter(u=>u&&u!==eu);
  if(!outros.length)return '';
  const nomes=listaE(outros.map(u=>'<b>'+esc(nomeUtilizador(u))+'</b>')),um=outros.length===1;
  const frase=um?`O imóvel desaparece também para ${nomes}, que deixa de o ter na lista e no IRS, também nos meses em que foi dono, e recebe um aviso.`
    :`O imóvel desaparece também para ${nomes}, que deixam de o ter na lista e no IRS, também nos meses em que foram donos, e recebem um aviso.`;
  if(!imvPossoTransferir(p.id))return frase;
  return frase+` Se só queres deixar de o gerir, transfere o controlo: o imóvel continua para ${um?'quem fica':'os outros'}.`
    +`<div class="imv-botoes u-mt-12px"><button type="button" class="btn" data-toca="camada" data-click="closeModal();imvTransferir('${jsq(p.id)}')">Transferir o controlo</button></div>`;
}
/* O mesmo aviso para vários imóveis apagados de uma vez (a seleção das Casas,
   cloud/selecao-listas.js:selLApagarImoveis): com um só, o de um
   (imvAvisoDeApagar); com vários, quanto sai de cada um — pelo ano, quando é
   o mesmo para todos — e um «Marcar «Nome» como vendido» por cada um que
   ainda não está vendido.
   Recebe: ps — os imóveis que se apagam; antes (opcional) — o código a correr
   antes de abrir a venda (como no imvAvisoDeApagar).
   Devolve: o HTML (frase e botões), ou '' sem rendas por declarar. */
function imvAvisoDeApagarVarios(ps,antes){
  const com=(ps||[]).map(p=>({p,rs:imvRendasPorEntregar(p.id)})).filter(x=>x.rs.length);
  if(!com.length)return '';
  if(com.length===1)return imvAvisoDeApagar(com[0].p,antes);
  const anos=[...new Set(com.flatMap(x=>x.rs.map(r=>r.ano)))].sort();
  const umAno=anos.length===1,nome=p=>'«'+esc(p.name||'Sem nome')+'»';
  const cada=com.map(x=>'de '+nome(x.p)+' ('+(umAno?euro2(x.rs[0].total):x.rs.map(r=>r.ano+': '+euro2(r.total)).join('; '))+')');
  const frase=`As rendas ${umAno?'de '+anos[0]+' ':''}${listaE(cada)} deixam de entrar na página do IRS, e ${umAno?'esse ano ainda está':'esses anos ainda estão'} por entregar.`;
  const porVender=com.filter(x=>!x.p.vendido);
  if(!porVender.length)return frase+' Já estão marcados como vendidos: não precisas de os apagar para os remover das listas.';
  return frase+` Se os vendeste, marca-os como vendidos: saem das listas do dia a dia, e as rendas e os gastos ficam no IRS dos anos em que foram teus.`
    +`<div class="imv-botoes u-mt-12px">${porVender.map(x=>`<button type="button" class="btn" data-toca="camada" data-click="closeModal();${antes||''}imvVendidoModal('${jsq(x.p.id)}')">Marcar ${nome(x.p)} como vendido</button>`).join('')}</div>`;
}
/* O selo da venda na ficha e no cartão da lista: «Vendido a …» depois do
   dia, «Venda a …» antes dele.
   Recebe: p — o imóvel.
   Devolve: o HTML do selo, ou '' sem venda. */
function imvSeloVenda(p){
  if(!p||!p.vendido)return '';
  return imovelVendido(p)?`<span class="badge grey">Vendido a ${dPT(p.vendido)}</span>`:`<span class="badge">Venda a ${dPT(p.vendido)}</span>`;
}
/* «Marcar como vendido»: a data da venda (hoje por omissão, nunca antes da
   compra) e o botão que a grava no imóvel.
   Recebe: id — o id do imóvel.
   Devolve: nada — abre a janela. */
function imvVendidoModal(id){
  const p=prop(id);if(!p)return;
  if(!souDono(id))return avisoComAjuda('Só os donos marcam um imóvel como vendido.','sem-permissao');
  const hoje=today(),compra=dataDeCompra(p);
  openModal('Marcar como vendido',`<div class="form">
    <label>Data da venda <span class="req">*</span><input id="imv_vendido" type="date" value="${esc(hoje)}"${compra?` min="${esc(compra)}"`:''}></label>
    <div class="hint">O dia da escritura. A partir dele, «${esc(p.name||'Sem nome')}» sai das listas do dia a dia e da visão geral; as rendas e os gastos ficam no IRS dos anos em que foi teu. Desfaz-se no ⋯ da ficha.</div></div>`,
    `<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button type="button" class="btn primary" data-toca="dados" data-click="onSave&&onSave()">Marcar como vendido</button>`);
  onSave=()=>{
    const d=String(val('imv_vendido')||'').slice(0,10);
    if(!dataExiste(d))return falhaCampo('imv_vendido','Escolhe o dia da venda.');
    if(compra&&d<compra)return falhaCampo('imv_vendido','O imóvel foi comprado a '+dPT(compra)+': a venda não pode ser antes.');
    const x=prop(id);if(!x)return closeModal();
    x.vendido=d;save();closeModal();render();toast('Imóvel marcado como vendido.');
  };
}
/* «Desfazer venda»: o imóvel volta às listas.
   Recebe: id — o id do imóvel.
   Devolve: nada. */
function imvDesfazerVenda(id){
  const x=prop(id);if(!x||!souDono(id))return;
  x.vendido='';save();render();toast('Venda desfeita: o imóvel volta às listas.');
}
/* O PDF ou a folha de cálculo (.xlsx) da Declaração de um ano, a partir da saída de um imóvel
   (imvFraseSaida): o mesmo da página (fisco-pdf.js:fiscoPdf,
   fisco-exportar.js:fiscoCsv) com o ano pedido, sem mudar o ano escolhido na
   página. Só com a Declaração ligada nesta conta.
   Recebe: tipo — 'pdf' ou 'csv' (o nome antigo da folha de cálculo); ano — o ano dos rendimentos.
   Devolve: nada — descarrega o ficheiro (ou diz porque não). */
function imvExportarAno(tipo,ano){
  if(!servicoLigado('fisco'))return avisoComAjuda(hintServicoDesligado('fisco'),'servico-desligado');
  /* o ano da página é o fiscoAno (fisco.js): o pedido usa o deste imóvel, e a página fica como estava */
  const antes=fiscoAno;fiscoAno=String(ano);
  try{const r=tipo==='csv'?fiscoCsv():fiscoPdf();if(r&&typeof r.catch==='function')r.catch(()=>{})}finally{fiscoAno=antes}
}
/* ---------- As quotas que mudam (D29) ---------- */
/* As quotas à mão são as do formulário (donosSect): sem nuvem. Com sessão, a
   secção é a da nuvem (cloud/utilizadores.js:cwOwnersBlock) e as quotas
   mudam pela proposta.
   Devolve: true quando o formulário tem as quotas à mão. */
function imvDonosLocais(){
  if(!donosDoFormulario)return true;
  try{return !donosDoFormulario()}catch(e){return true}
}
/* Com sessão, um imóvel só da minha conta — novo, ou guardado com a minha
   conta como única dona: a pergunta dos donos de fora responde-se no próprio
   formulário (N059), como sem nuvem; a janela das quotas fica para os
   imóveis com mais de uma conta. Um em que só colaboro não é.
   Recebe: p — o imóvel (o do formulário, ou o da base).
   Devolve: true quando é só meu na nuvem. */
function imvSoMinhaNaNuvem(p){
  const eu=meuId();if(!eu||!(window.CW&&CW.user))return false;
  const live=(p&&p.id&&prop(p.id))||p||{},parts=(live.ownerIds||[]).filter(Boolean);
  return parts.length===0||(parts.length===1&&parts[0]===eu);
}
/* O Guardar do formulário de um imóvel só meu, com sessão (N059): grava o
   imóvel como sempre (imvGravarFormulario) e leva a resposta dos donos de
   fora ao servidor. Num imóvel novo vai com ele (o servidor aceita-a ao
   criar a casa, worker/src/lib/acesso.js:preserveOwnership, N139), com o
   período até à véspera quando começou num dia; num guardado, numa proposta
   de um dono só, que se aplica logo (cloud/utilizadores.js:enviarProposta):
   a primeira resposta com o dia escolhido no formulário, ou «desde sempre»;
   uma mudança de quem já estava confirmado, com o dia de «Desde quando?»
   (imvPerguntarDesde). Sem mudança, só grava.
   Recebe: id — o id com que o formulário abriu; guardado — o imóvel da base
   (null num novo); desde — o dia da primeira resposta ('' para «desde sempre»).
   Devolve: nada. */
function imvGravarComForaNaNuvem(id,guardado,desde){
  const fora=pForm.comproprietariosFora,eu=meuId();
  if(!guardado){
    if(desde)imvFecharQuotas(pForm,{ownerIds:[eu],ownerShares:{},comproprietariosFora:null},desde);
    return imvGravarFormulario(id);
  }
  const antes=quotasForaLimpos(guardado.comproprietariosFora);
  if(imvForaChave(antes)===imvForaChave(fora))return imvGravarFormulario(id);
  const hid=pForm.id;
  const enviar=d=>{
    imvGravarFormulario(id);
    if(typeof enviarProposta!=='function')return toast('As quotas precisam do servidor. Tenta outra vez daqui a pouco.');
    /* o formulário já mostra a resposta: o que falta (o período fechado) vem na leitura */
    Promise.resolve(enviarProposta(hid,{[eu]:100},{fora,desde:d}))
      .then(()=>{depoisDaAcao()},e=>avisoComAjuda('As quotas não seguiram: '+String((e&&e.message)||'tenta outra vez').replace(/\.$/,'')+'.','quotas-guardar',{erro:e}));
  };
  if(antes===null)return enviar(desde||'sempre');
  imvPerguntarDesde(enviar);
}
/* Abre a resposta às quotas de um imóvel, o toque dos avisos da Declaração
   (fisco-avisos.js) e do cartão das quotas: com mais de uma conta na casa, a
   janela das quotas (CW.proposeShares); só minha (com ou sem nuvem), o
   formulário do imóvel com a pergunta «Há outros donos fora da app?» à vista
   (N059, N135). Com estado 'sim' — o «Há outros donos» do aviso dos donos
   (N065, maqueta 5) —, o formulário abre já com «Sim, fora da app» e uma
   linha em branco para o nome e a quota (só num imóvel em que a pergunta se
   responde no formulário; a janela das quotas pergunta o mesmo).
   Recebe: hid — o id do imóvel; estado (opcional) — 'sim' para abrir na resposta «Sim».
   Devolve: nada. */
function imvAbrirQuotas(hid,estado){
  const p=prop(hid);if(!p)return;
  const nuvem=!!(window.CW&&CW.user&&typeof CW.proposeShares==='function');
  if(nuvem&&!imvSoMinhaNaNuvem(p))return CW.proposeShares(hid);
  propModal(hid);
  if(estado==='sim'&&pode(hid,'house.edit')&&pForm&&pForm.id===hid&&imvForaEd('p').estado!=='sim'&&!imvSubAtivo(pForm)&&modalBodyEl())imvForaEscolha('p','sim');
  const e=document.getElementById(estado==='sim'?'p_fn_0':'p_fora');
  if(e&&typeof e.scrollIntoView==='function')try{e.scrollIntoView({block:'center'})}catch(x){}
  if(estado==='sim'&&e)try{e.focus({preventScroll:true})}catch(x){}
}
/* As ações a caminho do servidor, pelo texto da ação (o data-click do botão,
   «imvSoMeu('id')»): enquanto lá estão, os botões dessa ação ficam ocupados
   (imvBotoesOcupados, imvBotaoDaAcao) e quem a corre não a manda outra vez. */
const IMV_ACOES_A_CAMINHO={};
/* O que um botão ocupado diz: a roda pequena e «A guardar…». */
const IMV_A_GUARDAR='<span class="imv-roda" aria-hidden="true"></span>A guardar…';
/* Uma ação está a caminho do servidor?
   Recebe: acao — o texto da ação.
   Devolve: true enquanto não voltou. */
function imvAcaoACaminho(acao){return Object.prototype.hasOwnProperty.call(IMV_ACOES_A_CAMINHO,String(acao))}
/* Uma ação partiu para o servidor: fica a caminho e os botões dela, no ecrã,
   ficam ocupados.
   Recebe: acao — o texto da ação.
   Devolve: a função que a dá por acabada (os botões voltam ao que eram). */
function imvAcaoComecou(acao){
  const k=String(acao);IMV_ACOES_A_CAMINHO[k]=1;imvBotoesOcupados(k,true);
  return ()=>{delete IMV_ACOES_A_CAMINHO[k];imvBotoesOcupados(k,false)};
}
/* Os botões do ecrã com esta ação, ocupados ou livres: ocupados dizem
   «A guardar…» com a roda, com aria-busy e aria-disabled (e não disabled: o
   foco fica no botão, como em cloud/avisos-email.js), e guardam o rótulo em
   data-rotulo; livres voltam a ele. Só mexe nos botões, sem repintar: o
   toque que chegou fica onde estava.
   Recebe: acao — o texto da ação; sim — true ocupa, false liberta.
   Devolve: nada. */
function imvBotoesOcupados(acao,sim){
  if(typeof document==='undefined'||typeof document.querySelectorAll!=='function')return;
  Array.from(document.querySelectorAll('button[data-click]')||[]).filter(b=>b.getAttribute('data-click')===acao).forEach(b=>{
    if(sim){
      if(b.getAttribute('data-rotulo')==null)b.setAttribute('data-rotulo',b.textContent);
      b.setAttribute('aria-busy','true');b.setAttribute('aria-disabled','true');b.innerHTML=IMV_A_GUARDAR;
    }else if(b.getAttribute('aria-busy')==='true'){
      const r=b.getAttribute('data-rotulo');
      b.removeAttribute('aria-busy');b.removeAttribute('aria-disabled');b.removeAttribute('data-rotulo');
      if(r!=null)b.textContent=r;
    }
  });
}
/* O botão de uma ação que vai ao servidor, já ocupado se ela estiver a
   caminho (um render a meio não o devolve ao rótulo): o do cartão das quotas
   e o dos avisos da Declaração (fisco.js:fiscoObrigacoesCard).
   Recebe: classe — as classes do botão; toca — o data-toca; acao — o
   data-click (já escapado para o atributo); texto — o rótulo.
   Devolve: o HTML do botão. */
function imvBotaoDaAcao(classe,toca,acao,texto){
  const oc=imvAcaoACaminho(acao);
  return `<button type="button" class="${classe}" data-toca="${toca}" data-click="${acao}"${oc?` aria-busy="true" aria-disabled="true" data-rotulo="${esc(texto)}"`:''}>${oc?IMV_A_GUARDAR:esc(texto)}</button>`;
}
/* «É só meu», no aviso dos donos da Declaração (N065, maqueta 5 do D8,
   fisco-avisos.js) e no cartão das quotas da ficha: responde «Não, mais
   ninguém» à pergunta dos donos fora da app sem abrir o formulário — uma
   resposta por imóvel, com o nome dele à vista (nunca vários de uma vez:
   um herdado ou comprado a meias confirmava-se por engano). Vale também
   para trás, como o «desde sempre» do formulário: os períodos das quotas
   por confirmar passam a confirmados sem ninguém. Sem nuvem grava aqui, com
   «Anular» (comDesfazer) a devolver o que estava; com nuvem, numa casa só
   da minha conta, vai numa proposta de um dono só com «desde sempre»
   (cloud/utilizadores.js:enviarProposta, o que a pergunta do formulário
   faz: os donos de fora só o servidor os escreve). Não grava, e abre onde
   se responde: com mais de uma conta na casa (a resposta é de todos: a
   janela das quotas) ou com donos de fora já escritos (não os apaga:
   imvAbrirQuotas). A quem não é dono, ou não pode editar a ficha, a recusa
   num toast. Com nuvem, enquanto a resposta do servidor não chega,
   os botões «É só meu» desta casa dizem «A guardar…» e um toque a
   mais não faz nada (imvAcaoComecou, KAN-154-6); numa falha voltam ao que
   eram e o aviso diz porquê.
   Recebe: hid — o id do imóvel.
   Devolve: nada; com nuvem, a promessa que acaba quando a resposta chegou
   (ou falhou) e o ecrã já a mostra. */
function imvSoMeu(hid){
  const p=prop(hid);if(!p)return toast('Este imóvel já não existe.');
  if(!souDono(hid)||!pode(hid,'house.edit'))return avisoComAjuda(fraseSemPerm('house.edit'),'sem-permissao');
  const nuvem=!!(window.CW&&CW.user&&typeof CW.proposeShares==='function');
  if(nuvem&&!imvSoMinhaNaNuvem(p))return CW.proposeShares(hid);
  const fora=p.comproprietariosFora;
  if(Array.isArray(fora)&&fora.length)return imvAbrirQuotas(hid);
  const nome=String(p.name||'O imóvel'),frase=nome+': guardado que não há outros donos fora da app.';
  if(nuvem){
    /* com nuvem a resposta só se sabe quando o servidor responde (KAN-154-6):
       os botões desta casa ficam ocupados até lá, e um segundo toque não
       manda outra proposta. O aviso sai com o estado novo, e não antes */
    const eu=meuId(),acao=`imvSoMeu('${jsq(hid)}')`;
    if(imvAcaoACaminho(acao))return;
    if(typeof enviarProposta!=='function')return toast('As quotas precisam do servidor. Tenta outra vez daqui a pouco.');
    const fim=imvAcaoComecou(acao),quotas={[eu]:100},extra={fora:[],desde:'sempre'};
    return new Promise(ok=>ok(enviarProposta(hid,quotas,extra)))
      .then(r=>{
        fim();
        /* a leitura do estado vem por trás: se falhar, a resposta já seguiu e já se vê */
        depoisDaAcao(()=>{if(typeof propostaSeguiuAqui==='function')propostaSeguiuAqui(hid,quotas,extra,r)});
        toast(frase);
      },e=>{fim();avisoComAjuda('A resposta não seguiu: '+String((e&&e.message)||'tenta outra vez').replace(/\.$/,'')+'.','quotas-guardar',{erro:e})});
  }
  const antes={fora:fora===undefined?null:fora,hist:JSON.parse(JSON.stringify(p.quotasHist||[]))};
  p.comproprietariosFora=[];
  p.quotasHist=(p.quotasHist||[]).map(e=>e&&typeof e==='object'&&!Array.isArray(e.fora)?Object.assign({},e,{fora:[]}):e);
  save();render();
  comDesfazer(frase,()=>{const x=prop(hid);if(x){x.comproprietariosFora=antes.fora;x.quotasHist=antes.hist}});
}
/* Um estado das quotas reduzido ao que conta para o imposto: a fração da
   casa toda de cada conta (quotasEntre, com os de fora a abater) e os de
   fora pelo nome e pela quota. Dois estados com a mesma chave valem o mesmo
   na Declaração (null e [] também: «por confirmar» e «não há outros»).
   Recebe: e — {ownerIds, ownerShares, fora}.
   Devolve: a chave (texto). */
function imvChaveQuotas(e){
  const ids=[...new Set(((e&&e.ownerIds)||[]).filter(x=>typeof x==='string'&&x))];
  const q=quotasEntre(ids,(e&&e.ownerShares)||{}),f=quotasForaLimpos(e&&e.fora)||[],k=Math.max(0,100-sum(f.map(x=>x.quota)))/100;
  return JSON.stringify(Object.keys(q).sort().map(o=>[o,Math.round(q[o]*k*1e6)]).filter(x=>x[1]))
    +'|'+f.map(x=>x.nome.trim()+'|'+Math.round(x.quota*100)).sort().join(';');
}
/* A quota da casa toda de cada dono com conta, hoje: a do saldos.js:quotasFiscais
   sem olhar para as fichas (um dono cuja ficha ainda não chegou também
   aparece), para a ficha e para a secção dos proprietários.
   Recebe: p — o imóvel.
   Devolve: {id: fração 0–1 da casa toda}, pela ordem dos donos. */
function imvQuotasDaCasa(p){
  const ids=[...new Set(((p&&p.ownerIds)||[]).filter(x=>typeof x==='string'&&x))];
  const q=quotasEntre(ids,(p&&p.ownerShares)||{}),f=quotasForaLimpos(p&&p.comproprietariosFora)||[];
  const k=Math.max(0,100-sum(f.map(x=>x.quota)))/100,out={};
  ids.forEach(u=>{out[u]=(q[u]||0)*k});
  return out;
}
/* O estado das quotas de um imóvel (o de hoje), para o histórico.
   Recebe: p — o imóvel.
   Devolve: {ownerIds, ownerShares, fora}. */
function imvEstadoQuotas(p){return {ownerIds:(p&&p.ownerIds)||[],ownerShares:(p&&p.ownerShares)||{},fora:p?p.comproprietariosFora:null}}
/* Como mudam as quotas de um imóvel entre o guardado e o formulário: não
   mudam (''); só se confirmam os de fora, que estavam por confirmar —
   confirmar quem mais é dono vale para trás, sem data ('paraTras', como o
   servidor faz sem desde: worker/src/lib/acesso.js:aplicarQuotas); ou mudam
   e valem a partir de um dia ('comData').
   Recebe: antes — o imóvel guardado; novo — o do formulário.
   Devolve: '', 'paraTras' ou 'comData'. */
function imvComoMudamAsQuotas(antes,novo){
  const A=imvEstadoQuotas(antes),N=imvEstadoQuotas(novo);
  if(imvChaveQuotas(A)===imvChaveQuotas(N))return '';
  const semFora=e=>imvChaveQuotas(Object.assign({},e,{fora:null}));
  if(A.fora===null&&Array.isArray(N.fora)&&N.fora.length&&semFora(A)===semFora(N))return 'paraTras';
  return 'comData';
}
/* Fecha o período das quotas que acaba, sem nuvem (saldos.js:quotasFecharPeriodo,
   a regra do servidor): o estado guardado vai para o quotasHist até à
   véspera de desde, e o último período igual ao novo sai. Sem desde, os de
   fora acabados de confirmar valem também nos períodos por confirmar.
   Recebe: p — o imóvel do formulário (alterado: p.quotasHist); antes — o
   guardado; desde — 'AAAA-MM-DD', ou '' para «vale para trás»; movimentos
   (opcional) — a escolha dos movimentos antigos (imvPerguntarMovimentos).
   Devolve: o p.quotasHist novo. */
function imvFecharQuotas(p,antes,desde,movimentos){
  if(!desde){
    p.quotasHist=(p.quotasHist||[]).map(e=>e&&e.fora===null?Object.assign({},e,{fora:p.comproprietariosFora}):e);
    return p.quotasHist;
  }
  quotasFecharPeriodo(p,imvEstadoQuotas(antes),desde,movimentos);
  const l=p.quotasHist,u=l[l.length-1];
  if(u&&imvChaveQuotas(u)===imvChaveQuotas(imvEstadoQuotas(p))&&(!u.saldos||quotasChaveDosSaldos(u.saldos)===quotasChaveDosSaldos(p)))l.pop();
  return p.quotasHist;
}
/* O que está mal no dia em que as quotas novas começam: tem de ser um dia,
   hoje ou antes (o servidor recusa depois de hoje: worker/src/rotas/casas.js:propostaDoCorpo).
   Recebe: d — 'AAAA-MM-DD' (ou vazio).
   Devolve: a frase do erro, ou ''. */
function imvDesdeErro(d){
  if(!dataExiste(String(d||'')))return 'Escolhe o dia em que as quotas novas começam.';
  if(String(d)>today())return 'As quotas novas não podem começar depois de hoje.';
  return '';
}
/* «Desde quando?», a pergunta de quando as quotas de um imóvel que já existe
   mudam no formulário sem nuvem: o dia em que as novas começam (hoje por
   omissão, nunca depois). Guardar fecha a pergunta e segue.
   Recebe: seguir — função chamada com o dia ('AAAA-MM-DD').
   Devolve: nada — abre a pergunta. */
function imvPerguntarDesde(seguir){
  const hoje=today();
  openModal('Desde quando?',`<div class="form"><div class="hint">As quotas deste imóvel mudaram. O IRS de cada ano conta com as quotas desse ano: diz desde que dia valem as novas.</div>
    <label>Valem desde <span class="req">*</span><input id="imv_desde" type="date" value="${esc(hoje)}" max="${esc(hoje)}"></label>
    <div class="hint">Hoje ou antes. As de antes ficam guardadas até à véspera. Se só corriges um engano, escolhe o dia em que as de antes começaram.</div></div>`);
  onSave=()=>{
    const d=String(val('imv_desde')||'').slice(0,10),e=imvDesdeErro(d);
    if(e)return falhaCampo('imv_desde',e);
    closeModal();seguir(d);
  };
}
/* As duas escolhas para os movimentos antigos divididos por quotas, escritas
   pelo que fazem ao dinheiro (KAN-580): a 1.ª é a que não mexe em nada.
   Recebe: n — quantos são; entrada — true quando alguém acabou de entrar no imóvel.
   Devolve: [[valor, título, frase]]. */
function imvEscolhasDosMovimentos(n,entrada){
  const um=n===1;
  return [['ficam',um?'Fica com as quotas antigas':'Ficam com as quotas antigas',
      entrada?(um?'Conta':'Contam')+' como antes da partilha: quem entrou agora não tem nada a pagar nem a receber por '+(um?'ele.':'eles.')
        :'O que cada um tem a pagar ou a receber por '+(um?'ele':'eles')+' não muda.'],
    ['passam',um?'Passa às quotas novas':'Passam às quotas novas',
      (um?'Volta a dividir-se':'Voltam a dividir-se')+', e o que cada um tem a pagar ou a receber por '+(um?'ele':'eles')+' muda.']];
}
/* A escolha da pergunta dos movimentos antigos que está aberta. */
let _imvMovs='ficam';
/* O que acontece aos movimentos antigos divididos por quotas quando as
   quotas mudam (KAN-580): diz quantos são e pergunta se ficam com as antigas
   (por omissão) ou passam às novas. Sem nenhum que mude, ou sem um dia (as
   quotas valem «desde sempre»), segue sem perguntar.
   Recebe: o — {p: o imóvel com as quotas que acabam, novo: {ownerIds,
   ownerShares}, desde: 'AAAA-MM-DD', entrada: true quando respondem a quem
   acabou de entrar (as antigas são as de antes), aEntrar: true quando a
   pessoa entra ao guardar, nome: o do imóvel, para o título}; seguir —
   função chamada com 'antigas', 'entrada', 'novas', ou '' sem pergunta.
   Devolve: nada — abre a pergunta, ou segue. */
function imvPerguntarMovimentos(o,seguir){
  const n=o.desde&&o.desde!=='sempre'?quotasMovimentosAntigos(o.p,o.novo,o.desde,o.entrada).length:0;
  const nova=!!(o.entrada||o.aEntrar),nuvem=!!(window.CW&&CW.user);
  /* com os Movimentos desligados nesta conta não se sabe se os há: ficam como estavam, e os outros veem-no antes de confirmarem */
  if(!n)return seguir(o.desde&&o.desde!=='sempre'&&nuvem&&!nova&&!servicoLigado('transactions')?'antigas':'');
  _imvMovs='ficam';
  openModal('Movimentos antigos'+(o.nome?' · '+o.nome:''),`<div class="form">
    <div class="hint" id="imv_movsL">${n===1?'Há <b>1 movimento</b>':'Há <b>'+n+' movimentos</b>'} de antes de ${dPT(o.desde)} ${n===1?'dividido por quotas. O que lhe acontece?':'divididos por quotas. O que lhes acontece?'}</div>
    <div class="seg" id="imv_movs" role="radiogroup" aria-labelledby="imv_movsL">${imvEscolhasDosMovimentos(n,nova).map(([v,b,s])=>
      `<button type="button" class="opt${v===_imvMovs?' on':''}" role="radio" aria-checked="${v===_imvMovs}" data-v="${v}" data-toca="rascunho" data-click="imvMovimentosEscolher('${v}')"><b>${b}</b><small>${s}</small></button>`).join('')}</div>
    <div class="hint">Os desse dia em diante contam pelas quotas novas. O IRS não muda com esta escolha.${nuvem?' Os outros donos veem-na antes de confirmarem.':''}</div></div>`);
  onSave=()=>{const v=_imvMovs;closeModal();seguir(v==='passam'?'novas':nova?'entrada':'antigas')};
}
/* Marca uma das escolhas da pergunta dos movimentos antigos, sem repintar.
   Recebe: v — 'ficam' ou 'passam'.
   Devolve: nada. */
function imvMovimentosEscolher(v){
  _imvMovs=v==='passam'?'passam':'ficam';
  const g=document.getElementById('imv_movs');if(!g)return;
  Array.from(g.querySelectorAll('[role="radio"]')).forEach(b=>{const on=b.getAttribute('data-v')===_imvMovs;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on))});
}
/* O que uma proposta faz aos movimentos antigos divididos por quotas, para
   quem a vai confirmar (e para quem a fez). O número é o dos movimentos que
   esta conta vê; sem nenhum, a frase não o diz. Com a divisão igual à de hoje,
   diz porque é que se pede a confirmação.
   Recebe: p — o imóvel, com as quotas de hoje; prp — a proposta ({shares, desde, movimentos}).
   Devolve: o texto (por escapar), ou '' quando a proposta não traz a escolha. */
function imvFraseDosMovimentos(p,prp){
  const m=prp&&prp.movimentos;if(!p||['antigas','entrada','novas'].indexOf(m)<0)return '';
  const dia=dataExiste(prp.desde)?prp.desde:today();
  const n=quotasMovimentosAntigos(p,{ownerIds:p.ownerIds,ownerShares:prp.shares},dia,m==='entrada').length,um=n===1;
  const igual=m==='entrada'&&imvPropostaSemMudanca(p,Object.assign({},prp,{movimentos:''}));
  return (um?'O movimento':n?'Os '+n+' movimentos':'Os movimentos')+' de antes de '+dPT(dia)+(um?' dividido':' divididos')+' por quotas '
    +(m==='novas'?(um?'passa':'passam')+' às quotas novas: o que cada um tem a pagar ou a receber por '+(um?'ele':'eles')+' muda.'
      :m==='entrada'?(um?'fica':'ficam')+' como antes da partilha.':(um?'fica':'ficam')+' com as quotas antigas.')
    +(igual?' A divisão é a mesma: pede-se a confirmação porque muda o que cada um tem a pagar ou a receber por '+(um?'ele.':'eles.'):'');
}
/* O último período das quotas acabou por alguém ter entrado no imóvel (a
   marca entrada, que só vem no estado do servidor)?
   Recebe: hid — o id do imóvel; quem — os ids de quem pode ter entrado.
   Devolve: true se sim. */
function imvHaEntrada(hid,quem){return typeof entradasPorResponder==='function'&&entradasPorResponder([hid],quem||[]).length>0}
/* O cartão das quotas na ficha do dono (D08, D29): cada conta e cada dono
   fora da app com a sua quota da casa toda (saldos.js:quotasFiscais), desde
   quando valem, se os de fora estão por confirmar, a proposta pendente, e o
   caminho para as mudar (imvAbrirQuotas) — a janela das quotas com mais de
   uma conta, o formulário num imóvel só meu, com ou sem nuvem.
   Recebe: p — o imóvel; c — o cargo (acessos.js:cargoDe).
   Devolve: o HTML do cartão; '' a quem colabora. */
function imvQuotasCartao(p,c){
  if(!c||!c.dono)return '';
  const nuvem=!!(window.CW&&CW.user&&typeof CW.proposeShares==='function'),q=jsq(p.id);
  const fis=imvQuotasDaCasa(p),fora=quotasForaLimpos(p.comproprietariosFora);
  const donos=Object.keys(fis);
  const nomeDe=u=>((owner(u)||{}).name)||nomeUtilizador(u)||'Sem nome';
  const linha=(n,sub,v)=>`<div class="imv-linha imv-fixa num"><span class="imv-fixa-n">${n}</span><span class="small">${sub}</span><b>${v}</b></div>`;
  const linhas=donos.map(u=>linha(esc(nomeDe(u))+(nuvem&&u===meuId()?' (tu)':''),'',imvQuotaTexto(fis[u])))
    .concat((fora||[]).map(f=>linha(esc(f.nome),'fora da app',imvQuotaTexto(f.quota/100)))).join('');
  const hist=quotasPeriodos(p),desde=hist.length?addDays(hist[hist.length-1].ate,1):'';
  const prp0=nuvem&&window.CW.state?(CW.state.proposals||[]).find(x=>x.houseId===p.id):null;
  /* uma proposta igual à divisão de hoje não é uma nova divisão (KAN-127-7) */
  const prp=prp0&&!imvPropostaSemMudanca(p,prp0)?prp0:null;
  const notas=[fora===null?`Há outros donos fora da app? Está por confirmar: até responderes, a casa conta no IRS como só ${donos.length>1?'dos donos da app':'tua'}.`:'',
    prp?'Há uma nova divisão proposta, à espera de confirmação.':''].filter(Boolean);
  /* a resposta: a janela das quotas com mais de uma conta, o formulário num só meu (imvAbrirQuotas, N059);
     por confirmar, responde-se aqui mesmo, como no aviso da Declaração (imvSoMeu, N065) — menos com
     várias contas, em que a resposta é de todos */
  const aqui=!prp&&fora===null&&pode(p.id,'house.edit')&&(!nuvem||donos.length<2);
  /* a que espera por mim abre a janela de responder, com o Confirmar e o Rejeitar (cloud/utilizadores.js:CW.quotasVer);
     a que já confirmei lê-se no formulário, com quem falta */
  const minha=!!prp&&typeof CW.quotasVer==='function'&&notifQuotas().some(x=>x.houseId===p.id);
  const act=minha?`CW.quotasVer('${q}')`:prp?`propModal('${q}')`:`imvAbrirQuotas('${q}')`;
  const rot=prp?'Ver a proposta':fora===null?'Responder':'Mudar as quotas';
  const partilhar=imvPossoPartilhar(p.id)?`<button type="button" class="btn sm" data-toca="camada" data-click="imvPartilhar('${q}')">${ic('partilhar',16)} Partilhar</button>`:'';
  const botoes=aqui?`${imvBotaoDaAcao('btn sm','dados',`imvSoMeu('${q}')`,donos.length>1?'Não há mais donos':'É só meu')}<button type="button" class="btn sm" data-toca="camada" data-click="imvAbrirQuotas('${q}','sim')">Há outros donos</button>`
    :`<button type="button" class="btn sm" data-toca="camada" data-click="${act}">${rot}</button>`;
  return `<div class="card imv-sec">${imvCab('Quotas',desde?`<span class="small num">desde ${dPT(desde)}</span>`:'')}${linhas}
    ${notas.map(t=>`<p class="small imv-texto">${esc(t)}</p>`).join('')}
    <div class="imv-sec-corpo"><div class="imv-botoes">${botoes}${partilhar}</div></div></div>`;
}
/* ---------- Partilhar a partir do imóvel (KAN-383) ----------
   O «Partilhar» do ⋯ da ficha, do cartão das quotas, do toque longo na lista
   e do formulário: escolhe-se a conta, e abrem-se as casas partilhadas com
   ela (cloud/partilha.js:CW.sharesModal) já com este imóvel marcado. */
/* Posso partilhar este imóvel com outra conta? Só quem o criou (o servidor
   recusa os outros), com sessão e com o serviço Colaboradores, que é o da
   partilha entre contas. Um colaborador nunca, seja qual for o cargo.
   Recebe: id — o id do imóvel.
   Devolve: true se sim. */
function imvPossoPartilhar(id){
  const p=prop(id);
  return !!p&&!!meuId()&&souCriador(id)&&!p._sharedFrom&&!p._cargo&&pode(id,'house.edit')
    &&servicoLigado('colaboradores')&&typeof (window.CW&&CW.sharesModal)==='function';
}
/* As contas ligadas à minha, como o estado as trouxe.
   Devolve: array de ligações ({id, status, peer, myShares…}); vazio sem estado. */
function imvLigacoes(){return ((window.CW&&CW.state&&CW.state.connections)||[]).filter(c=>c&&c.peer)}
/* A janela «Partilhar» de um imóvel: com quem. É uma ficha, para se
   atualizar sozinha quando um convite segue ou é aceite; repinta-se só
   quando as ligações mudam (o corpo vazio deixa-a como está,
   componentes.js:refrescarFichas), para não apagar o código que se está a
   escrever.
   Recebe: id — o id do imóvel.
   Devolve: nada — abre a janela (ou a recusa num aviso). */
function imvPartilhar(id){
  if(!imvPossoPartilhar(id))return avisoComAjuda('Só quem criou o imóvel o pode partilhar.','sem-permissao');
  let visto='';
  abrirFicha({
    titulo:()=>'Partilhar «'+(propName(id)||'Sem nome')+'»',
    corpo:()=>{
      const agora=JSON.stringify([!!CW._pulled,imvLigacoes().map(c=>[c.id,c.status,!!c.incoming,(c.myShares||[]).indexOf(id)>-1])]);
      if(agora===visto)return '';
      visto=agora;return imvPartilharCorpo(id);
    },
  });
}
/* O corpo da janela «Partilhar»: as contas ligadas, uma por linha (tocar
   abre as casas partilhadas com ela, imvPartilharCom), e por baixo como se
   liga outra: os convites por responder e o código de partilha
   (cloud/partilha.js:connCard, cloud/partilha.js:campoDeLigarHtml).
   Recebe: id — o id do imóvel.
   Devolve: o HTML (texto). */
function imvPartilharCorpo(id){
  const ls=imvLigacoes(),ativas=ls.filter(c=>c.status!=='pending'),pend=ls.filter(c=>c.status==='pending');
  const linhas=ativas.map(c=>{
    const nome=c.peer.name||c.peer.email||c.peer.id,ja=(c.myShares||[]).indexOf(id)>-1;
    return `<button type="button" class="pt-linha pt-abre" data-toca="camada" data-click="imvPartilharCom('${jsq(c.id)}','${jsq(id)}')">
      <span class="avatar pt-av" aria-hidden="true">${avatarDentro(nome,c.peer.id)}</span>
      <span class="pt-txt"><b class="u-d-block">${esc(nome)}</b><span class="small">${ja?'Já partilhas este imóvel':'Ainda não partilhas este imóvel'}</span></span>
      <span class="seta">${ic('chevR',20)}</span></button>`;
  }).join('');
  const intro=ativas.length?'Escolhe com quem. Essa pessoa passa a ver e a gerir este imóvel contigo: contratos, movimentos e pessoas.'
    :CW._pulled?'Primeiro liga a tua conta à da outra pessoa, com o código de partilha. Quando o convite for aceite, volta aqui e escolhe-a para partilhares este imóvel.'
      :'As contas ligadas ainda não chegaram a este aparelho. Aparecem aqui quando a app sincronizar.';
  return `<div class="form"><div class="hint">${intro}</div>
    ${linhas?`<div class="card pt-cartao">${linhas}</div><div class="section-title">Partilhar com outra pessoa</div>`:''}
    <div class="card pt-cartao">${pend.map(connCard).join('')}${campoDeLigarHtml('cw_peer_casa')}</div></div>`;
}
/* Escolheu-se a conta: a janela «Partilhar» dá lugar às casas partilhadas
   com ela, com este imóvel marcado e à vista. Um que já se partilhava fica
   como está. Nada segue antes do Guardar dessa janela.
   Recebe: ligacao — o id da ligação; id — o id do imóvel.
   Devolve: nada. */
function imvPartilharCom(ligacao,id){
  if(!imvPossoPartilhar(id))return avisoComAjuda('Só quem criou o imóvel o pode partilhar.','sem-permissao');
  closeModal();
  CW.sharesModal(ligacao);
  const cx=document.getElementById('cw_sh_'+id);if(!cx)return;
  if(!cx.checked){cx.checked=true;CW.shareCasaMudou(id)}
  const cartao=typeof cx.closest==='function'?cx.closest('.card'):null;
  if(cartao)try{cartao.scrollIntoView({block:'start'})}catch(e){}
}
/* A frase do formulário de um imóvel só meu que leva à partilha
   (cloud/utilizadores.js:cwOwnersBlock): num guardado, a ligação abre a
   janela «Partilhar» por cima, e o que está escrito fica; num novo, diz onde
   se partilha depois de guardar.
   Recebe: p — o imóvel (o da base, ou o do formulário num novo).
   Devolve: o HTML da frase, ou '' quando não o posso partilhar. */
function imvFrasePartilhar(p){
  if(p&&p.id&&prop(p.id))return imvPossoPartilhar(p.id)?`<div class="hint">Para outra conta o ver e gerir contigo, <a href="#" class="u-c-v-accent" data-toca="camada" data-click="event.preventDefault();imvPartilhar('${jsq(p.id)}')">partilha este imóvel</a>.</div>`:'';
  return meuId()&&servicoLigado('colaboradores')?'<div class="hint">Para outra conta o ver e gerir contigo, guarda-o e toca em «Partilhar», na ficha do imóvel.</div>':'';
}
/* ---------- As quotas com nuvem: a secção do formulário e a janela da proposta ----------
   Com sessão, a secção dos proprietários do formulário é a da nuvem
   (cloud/utilizadores.js:cwOwnersBlock), que pede aqui o que é das quotas, e
   as quotas mudam pela proposta (CW.proposeShares abre a janela daqui; a rota
   é a do cloud/utilizadores.js:enviarProposta). */
/* As linhas dos comproprietários fora da app na secção da nuvem: o nome,
   «fora da app» e a quota da casa toda; com seta, a da proposta.
   Recebe: lista — [{nome, quota}] (quota em % da casa toda); seta — true
   para as escrever como as da proposta pendente.
   Devolve: o HTML das linhas ('' sem nenhuma). */
function imvForaLinhasNuvem(lista,seta){
  return (lista||[]).map(f=>{const v=imvQuotaTexto(f.quota/100);
    return `<div class="stat"><span>${esc(f.nome)} <span class="small">fora da app</span></span><b class="num">${seta?`<span class="u-c-v-warn">→ ${v}</span>`:v}</b></div>`}).join('');
}
/* O que a secção da nuvem diz de um imóvel que só tem a minha conta (D08,
   N059): a própria pergunta «Há outros donos fora da app?» (imvForaHtml, com
   «Desde quando é assim?» na primeira resposta) e, com «Sim», a minha quota,
   que acompanha o que se escreve. Responde-se no formulário, novo ou
   guardado — o Guardar leva a resposta (imvGravarComForaNaNuvem); a janela
   das quotas fica para os imóveis com mais de uma conta.
   Recebe: live — o imóvel da base (ou o do formulário, num novo); myId — o meu id.
   Devolve: o HTML. */
function imvQuotasSoTeu(live,myId){
  const sim=imvForaEd('p').estado==='sim';
  /* num imóvel subarrendado a pergunta não se faz (imvForaNoFormulario, N058) */
  if(!imvForaNoFormulario())return '';
  return imvForaHtml('p')+(sim?`<div class="hint" id="p_minhaQuota">${esc(imvPropostaMinha('p'))}</div>`:'');
}
/* As linhas das quotas na secção da nuvem com várias contas: a de cada uma,
   da casa toda, e — com proposta pendente — a nova (as percentagens dela
   entre as contas, vezes o que os de fora deixam: os dela, ou os de agora se
   não os traz), os de fora de agora e os da proposta, e o dia em que ela
   começa (ou que vale também para trás, com o desde 'sempre').
   Recebe: live — o imóvel da base; parts — os participantes; prp — a
   proposta pendente (ou nada); myId — o meu id.
   Devolve: o HTML das linhas. */
function imvQuotasDaProposta(live,parts,prp,myId){
  /* «50 % → 50 %» não é uma divisão nova: escreve-se só a de hoje (KAN-127-7) */
  if(prp&&imvPropostaSemMudanca(live,prp))prp=null;
  const fora=quotasForaLimpos(live.comproprietariosFora),q=imvQuotasDaCasa(live);
  const traz=!!prp&&Object.prototype.hasOwnProperty.call(prp,'fora');
  const prpFora=traz?quotasForaLimpos(prp.fora):fora,prpRel=prp?quotasEntre(parts,prp.shares||{}):{};
  const fator=Math.max(0,100-sum((prpFora||[]).map(f=>f.quota)))/100;
  /* a divisão é a de hoje, e só se confirma o que acontece aos movimentos antigos: sem «50% → 50%» */
  const seta=!!prp&&!imvPropostaSemMudanca(live,Object.assign({},prp,{movimentos:''})),movs=imvFraseDosMovimentos(live,prp);
  return parts.map(u=>{const o=owner(u)||{name:u};
    return `<div class="stat"><span>${esc(o.name)}${u===myId?' (tu)':''}</span><b class="num">${pct(q[u]||0,0)}${seta?` <span class="u-c-v-warn">→ ${imvQuotaTexto((prpRel[u]||0)*fator)}</span>`:''}</b></div>`}).join('')
    +imvForaLinhasNuvem(fora)+(traz?imvForaLinhasNuvem(prpFora,true):'')
    +(prp&&prp.desde?`<div class="hint">${prp.desde==='sempre'?'Valem também para trás: já era assim.':'Valem desde '+dPT(prp.desde)+'.'}</div>`:'')
    +(movs?`<div class="hint">${esc(movs)}</div>`:'');
}
/* A proposta pendente deixa as quotas de hoje como estão? As mesmas frações
   da casa de cada conta, com a folga de arredondamento do servidor (0,05
   pontos: 49,99/50,01 é 50/50), e os de fora iguais ou não trazidos — a
   regra do worker/src/rotas/casas.js:propostaSemMudanca, que desde o
   KAN-127-7 já não guarda uma assim. As que lá ficaram de antes (o «50/50 →
   50/50» de uma partilha a meias) não se mostram: não há nova divisão nenhuma.
   A que põe os movimentos antigos como antes de alguém entrar muda o que cada
   um deve, e confirma-se mesmo com a divisão igual (KAN-580).
   Recebe: p — o imóvel; prp — a proposta ({shares, fora?, movimentos?}), ou nada.
   Devolve: true quando não muda nada; false sem proposta ou quando muda. */
function imvPropostaSemMudanca(p,prp){
  if(!p||!prp||!prp.shares||prp.movimentos==='entrada')return false;
  const ids=[...new Set(((p.ownerIds)||[]).filter(x=>typeof x==='string'&&x))];
  const a=quotasEntre(ids,p.ownerShares||{}),b=quotasEntre(ids,prp.shares||{});
  if(ids.some(u=>Math.abs((a[u]||0)-(b[u]||0))>0.0005))return false;
  if(!Object.prototype.hasOwnProperty.call(prp,'fora'))return true;
  const chave=f=>(quotasForaLimpos(f)||[]).map(x=>x.nome.trim()+'|'+Math.round(x.quota*100)).sort().join(';');
  return chave(p.comproprietariosFora)===chave(prp.fora);
}
/* A janela das quotas aberta (imvPropostaAbrir): a casa, os participantes,
   se veio de uma partilha, as percentagens escritas e o dia escrito — para a
   repintar (os de fora mudam o que ela mostra) sem perder nada. null sem
   janela. */
let _imvProposta=null;
/* O nome de quem é dono na janela das quotas, com «(tu)» para mim.
   Recebe: u — o id da conta.
   Devolve: o texto (por escapar). */
function imvPropostaNome(u){return (owner(u)||{name:u}).name+(u===meuId()?' (tu)':'')}
/* A frase da minha quota com um dono só: o que os de fora deixam.
   Recebe: pref (opcional) — a janela ('cwq', a das quotas, por omissão; 'p', o formulário).
   Devolve: o texto. */
function imvPropostaMinha(pref){
  const fora=imvForaRascunho(pref||'cwq')||[];
  return 'A tua quota: '+imvQuotaTexto(Math.max(0,100-sum(fora.map(f=>f.quota)))/100)+'.';
}
/* As escolhas da pergunta de quem acabou de entrar na casa (N018): já era
   dono antes de entrar na app — as quotas valem também para trás —, ou é
   dono desde um dia. */
const IMV_ENTROU_QUANDO=[{v:'sempre',label:'Sim, desde sempre'},{v:'dia',label:'Não, desde um dia'}];
/* O corpo da janela das quotas: as percentagens das contas (da casa toda,
   a começar na divisão de agora; com um dono só, a frase da minha quota), a
   pergunta dos donos fora da app (imvForaHtml, com «Desde quando é assim?»
   na primeira resposta) e desde quando valem. Depois de uma partilha
   (N017, N018): o que a casa conta até lá dito como é, a pergunta «… já era
   dono antes de entrar na app?» (desde sempre, por omissão, ou desde um dia)
   e, havendo donos fora da app, se algum deles é quem entrou
   (imvPropostaForaConta). Quando quem entrou fui eu (um pedido de partilha
   aceite, ou um grupo — worker/src/rotas/colaboradores.js, grupos.js), a
   janela fala comigo: «Aceitaste a partilha de…», «Já eras dono antes de
   entrar na app?». Fora disso, o «Desde quando valem?» só aparece
   quando a divisão muda (imvPropostaMuda, N059).
   Devolve: o HTML do corpo. */
function imvPropostaCorpo(){
  const s=_imvProposta,um=s.parts.length<2,hoje=today(),entrada=s.entrou.length>0;
  /* quem entrou fui eu (um pedido de partilha aceite, ou um grupo): a janela fala comigo */
  const soEu=s.entrou.length===1&&s.entrou[0]===meuId();
  const quem=listaE(s.entrou.map(u=>'<b>'+esc(imvPropostaNome(u))+'</b>'));
  const intro=entrada?(soEu?`Aceitaste a partilha de <b>${esc(s.nome||'esta casa')}</b>. Indica a quota de cada um, da casa toda, e desde quando o imóvel é teu. Só entra em vigor quando os outros comproprietários confirmarem; até lá, a casa conta como está na ficha.`
      :`Acabaste de partilhar <b>${esc(s.nome||'esta casa')}</b> com ${quem}. Indica a quota de cada um, da casa toda, e desde quando ${s.entrou.length>1?'são donos':'é dono'}. Só entra em vigor quando os outros comproprietários confirmarem; até lá, a casa conta como está na ficha.`)
    :um?'Diz se o imóvel tem outros donos fora da app, e a quota de cada um. Com uma conta só, as quotas valem logo.'
    :'Escreve a quota de cada comproprietário, da casa toda. A nova divisão só entra em vigor depois de todos confirmarem.';
  const contas=um?`<div class="hint" id="cwq_minha">${esc(imvPropostaMinha())}</div>`
    :s.parts.map(u=>`<label>${esc(imvPropostaNome(u))} (%)<input id="cw_pp_${esc(u)}" type="text" inputmode="decimal" value="${esc(s.vals[u])}" data-input="imvPropostaAoVivo()" autocomplete="off"></label>`).join('');
  let quando;
  if(entrada){
    const dia=s.quando==='dia';
    quando=`<label>${soEu?'O imóvel já era teu antes de entrares':quem+' já '+(s.entrou.length>1?'eram donos':'era dono')+' antes de entrar'} na app?${sel('cwq_quando',s.quando,IMV_ENTROU_QUANDO,'imvPropostaQuandoMudou','rascunho')}</label>
    ${dia?`<label>Desde que dia <span class="req">*</span><input id="cwq_desde" type="date" value="${esc(s.desde||hoje)}" max="${hoje}"></label>`:''}
    <div class="hint">${dia?'O dia da compra, da doação ou da herança. Até à véspera, a casa conta como antes da partilha.':soEu?'As quotas valem também para trás, como se tivesses entrado na app no dia em que o imóvel passou a ser teu.':'As quotas valem também para trás, como se tivesse entrado na app no dia em que passou a ser dono.'}</div>`;
  }else if(um&&!Array.isArray((prop(s.hid)||{}).comproprietariosFora)){
    /* uma conta só, com os de fora por confirmar: a única mudança é a primeira
       resposta, que pergunta desde quando no bloco dos de fora (N019) */
    quando='';
  }else{
    quando=`<div id="cwq_quando" class="${imvPropostaMuda()?'':'u-d-none'}"><label>Desde quando valem?<input id="cwq_desde" type="date" value="${esc(s.desde||hoje)}" max="${hoje}"></label>
    <div class="hint">O primeiro dia das quotas novas, hoje ou antes: o IRS de cada ano conta com as quotas desse ano. Se só corriges um engano, escolhe o dia em que as de antes começaram.</div></div>`;
  }
  return `<div class="form"><div class="hint">${intro}</div>${contas}${imvForaHtml('cwq')}${imvPropostaForaConta()}${quando}</div>`;
}
/* Depois de uma partilha com uma pessoa só, havendo donos fora da app: «Rui
   era um dos donos fora da app?», com um botão por cada um — o «É este»
   tira-o dos de fora e dá a quota dele à conta que entrou (o irmão que
   criou conta passa a ser ele, N017).
   Devolve: o HTML ('' sem nada a perguntar). */
function imvPropostaForaConta(){
  const s=_imvProposta;if(!s||s.entrou.length!==1)return '';
  const ed=imvForaEd('cwq');if(ed.estado!=='sim')return '';
  const nomes=ed.linhas.map((f,i)=>({i,nome:String(f.nome||'').trim()})).filter(x=>x.nome);
  if(!nomes.length)return '';
  const quem=esc(imvPropostaNome(s.entrou[0])),soEu=s.entrou[0]===meuId();
  return `<div class="hint">${soEu?'Estavas entre os donos fora da app? Assim, a quota passa para a tua conta e sai dos de fora.':quem+' era um dos donos fora da app? Assim, a quota passa para a conta e sai dos de fora.'}</div>
    <div class="imv-botoes">${nomes.map(x=>`<button type="button" class="btn sm" data-toca="rascunho" data-click="imvPropostaForaEConta(${x.i})">Sim, era ${esc(x.nome)}</button>`).join('')}</div>`;
}
/* «Sim, era …»: o dono fora da app da linha i é a conta que entrou — sai dos
   de fora, e a quota dele junta-se à dela (sem o «Sim» da pergunta dos de
   fora, sem linhas, fica «Não, mais ninguém»).
   Recebe: i — o índice da linha dos de fora.
   Devolve: nada — repinta a janela. */
function imvPropostaForaEConta(i){
  const s=_imvProposta;if(!s||s.entrou.length!==1)return;
  imvPropostaColher();
  const ed=imvForaEd('cwq'),f=ed.linhas[Number(i)];if(!f)return;
  const u=s.entrou[0],q=imvLerQuota(f.quota),antes=imvLerQuota(s.vals[u]);
  s.vals[u]=dec(Math.round(((antes>=0?antes:0)+(q>0?q:0))*100)/100);
  ed.linhas.splice(Number(i),1);
  if(!ed.linhas.length)ed.estado='nao';
  const b=modalBodyEl();if(b)b.innerHTML=imvPropostaCorpo();
}
/* A escolha de «… já era dono antes de entrar na app?» mudou: mostra (ou
   esconde) o dia.
   Devolve: nada — repinta a janela. */
function imvPropostaQuandoMudou(){
  const s=_imvProposta;if(!s)return;
  imvPropostaColher();
  s.quando=val('cwq_quando')==='dia'?'dia':'sempre';
  const b=modalBodyEl();if(b)b.innerHTML=imvPropostaCorpo();
}
/* A divisão escrita na janela das quotas é diferente da de agora: alguma
   percentagem da casa toda (a mais de 0,05 pontos, o arredondamento) ou os
   de fora, quando já estavam confirmados. Na primeira resposta com donos de
   fora, não: ela pergunta à parte (imvForaQuandoHtml), e um segundo dia
   ficava à vista sem se usar. É o que mostra o «Desde quando valem?».
   Devolve: true quando muda. */
function imvPropostaMuda(){
  const s=_imvProposta,live=s?prop(s.hid):null;if(!live)return false;
  const cur=imvQuotasDaCasa(live),antesFora=quotasForaLimpos(live.comproprietariosFora);
  /* a primeira resposta com donos de fora já pergunta desde quando, no bloco deles */
  if(antesFora===null&&imvForaEd('cwq').estado==='sim')return false;
  const contas=s.parts.length>1&&s.parts.some(u=>{const x=imvLerQuota(s.vals[u]);return Math.abs((x>=0?x:0)-Math.round((cur[u]||0)*10000)/100)>0.05});
  return contas||(antesFora!==null&&imvForaChave(antesFora)!==imvForaChave(imvForaRascunho('cwq')));
}
/* Lê da janela das quotas as percentagens e o dia escritos (e as linhas dos
   de fora, imvForaColher).
   Devolve: nada — atualiza o _imvProposta. */
function imvPropostaColher(){
  const s=_imvProposta;if(!s)return;
  s.parts.forEach(u=>{const e=document.getElementById('cw_pp_'+u);if(e)s.vals[u]=String(e.value==null?'':e.value)});
  const d=document.getElementById('cwq_desde');if(d)s.desde=String(d.value||'');
  imvForaColher('cwq');
}
/* Repinta a janela das quotas (os de fora mudaram), com o que lá estava escrito.
   Devolve: nada. */
function imvPropostaRepintar(){
  if(!_imvProposta)return;
  imvPropostaColher();
  const b=modalBodyEl();if(b)b.innerHTML=imvPropostaCorpo();
}
/* Escreve-se uma percentagem ou uma quota dos de fora na janela das quotas:
   com um dono só, a frase da minha quota acompanha; e o «Desde quando
   valem?» aparece quando a divisão escrita deixa de ser a de agora
   (imvPropostaMuda), e desaparece quando volta a ser.
   Devolve: nada. */
function imvPropostaAoVivo(){
  imvPropostaColher();
  const e=document.getElementById('cwq_minha');if(e)e.textContent=imvPropostaMinha();
  const w=document.getElementById('cwq_quando');if(w&&w.classList)w.classList.toggle('u-d-none',!imvPropostaMuda());
}
/* O seletor «Há outros donos fora da app?» da janela das quotas mudou.
   Devolve: nada — repinta a janela. */
function imvForaMudouNaProposta(){imvForaEscolha('cwq',val('cwq_foraEstado'))}
/* A chave dos de fora, para saber se mudaram: null (por confirmar), [] e
   cada lista pelos nomes e pelas quotas.
   Recebe: f — null, [] ou a lista.
   Devolve: o texto. */
function imvForaChave(f){
  if(!Array.isArray(f))return 'null';
  return f.map(x=>String(x.nome||'').trim()+'|'+Math.round(Number(x.quota)*100)).sort().join(';');
}
/* A próxima proposta em fila depois de uma partilha (cloud/partilha.js:nextShareProposal).
   Devolve: nada. */
function imvProximaProposta(){if(typeof nextShareProposal==='function')nextShareProposal()}
/* A janela das quotas da casa hid, com sessão (CW.proposeShares). Com
   várias contas, propor nova divisão: as percentagens da casa toda de cada
   uma, os donos fora da app e desde quando valem — só entra em vigor quando
   todos os comproprietários confirmarem; com um dono só (D08), os de fora e a
   minha quota, que valem logo. As percentagens das contas passam a quotas
   entre elas e acertam-se a somar 100 antes de ir (imvQuotasEntreContas,
   D93): 50/49,6 não vai, e diz quanto somam. O dia (D29) só vai quando as
   quotas mudam (o campo só aparece aí, N059); a primeira resposta com donos
   de fora diz desde quando é assim — «desde sempre» vai como 'sempre'
   (worker/src/lib/acesso.js:DESDE_SEMPRE) ou o dia (N019). Uma divisão igual
   à atual não gera proposta — menos depois de uma partilha (N017, N018): a
   divisão parte da de agora, com quem entrou (a real, não partes iguais), e
   segue sempre, com a resposta a «… já era dono antes de entrar na app?»
   («desde sempre», por omissão, tira o período que o servidor fechou na
   entrada; «desde um dia», o dia). No fim segue para a próxima proposta em
   fila (cloud/partilha.js:nextShareProposal).
   Recebe: hid — o id da casa; fromShare (opcional) — depois de uma partilha:
   {entrou: [ids]} com quem entrou (true, sem quem, é quem não estava no
   último período guardado).
   Devolve: nada — abre o modal; o envio à API (cloud/utilizadores.js:enviarProposta) acontece no Guardar. */
function imvPropostaAbrir(hid,fromShare){
  const live=prop(hid);if(!live)return imvProximaProposta();
  const parts=live.ownerIds||[];
  if(!parts.length||(parts.length<2&&fromShare))return imvProximaProposta();
  /* a quota da casa toda de cada conta, ao centésimo (como o servidor as guarda: 33,33 e não 33,3) */
  const cur=imvQuotasDaCasa(live),rel=quotasEntre(parts,live.ownerShares||{}),vals={};
  parts.forEach(u=>{vals[u]=dec(Math.round((cur[u]||0)*10000)/100)});
  const ult=quotasPeriodos(live).slice(-1)[0];
  const entrou=!fromShare?[]:Array.isArray(fromShare.entrou)?fromShare.entrou.filter(u=>parts.indexOf(u)>-1&&u!==meuId())
    :ult?parts.filter(u=>(ult.ownerIds||[]).indexOf(u)<0):[];
  _imvProposta={hid,parts,fromShare:!!fromShare,entrou,nome:live.name||'',vals,desde:'',quando:'sempre'};
  imvForaIniciar('cwq',live.comproprietariosFora,hid);
  /* depois de uma partilha, a pergunta de quem entrou responde também pelos de fora */
  if(entrou.length)imvForaEd('cwq').semQuando=true;
  openModal(parts.length<2?'Quotas · '+(live.name||''):fromShare?'Divisão de quotas · '+(live.name||''):'Propor nova divisão',imvPropostaCorpo());
  onSave=()=>{
    imvPropostaColher();
    const v=imvForaValidar('cwq');
    if(v.erro)return falhaCampo(v.erro.campo,v.erro.msg);
    const fora=v.fora,fs=sum((fora||[]).map(f=>f.quota));
    let shares;
    if(parts.length<2)shares={[parts[0]]:100};
    else{
      const casa={};
      for(const u of parts){
        const x=imvLerQuota(_imvProposta.vals[u]);   /* é uma percentagem: «33,333» são 33,333, não 33 333 */
        if(!(x>=0))return falhaCampo('cw_pp_'+u,'Escreve a quota de '+((owner(u)||{}).name||'cada dono')+': um número entre 0 e 100.');
        casa[u]=x;
      }
      const a=imvQuotasEntreContas(casa,fs);
      if(a.erro)return toast(a.erro);
      shares=a.quotas;
    }
    const antesFora=quotasForaLimpos(live.comproprietariosFora),foraMudou=imvForaChave(antesFora)!==imvForaChave(fora);
    /* o que se escreve ao centésimo da casa toda volta às quotas entre as contas
       com um erro de arredondamento: até 0,05 pontos é a mesma divisão, e vai a de agora */
    const sharesMudaram=parts.some(u=>Math.abs((shares[u]||0)-(rel[u]||0)*100)>0.05);
    if(!sharesMudaram&&parts.length>1){
      const agora={};parts.forEach(u=>{agora[u]=(rel[u]||0)*100});
      shares=imvAcertarQuotas(agora).quotas||shares;
    }
    const s=_imvProposta,entrada=s.entrou.length>0;
    /* igual à divisão atual: não há nada para os outros confirmarem — menos
       depois de uma partilha, em que segue sempre com desde quando é dono */
    if(!entrada&&!foraMudou&&!sharesMudaram){closeModal();toast('A divisão fica como está.');return imvProximaProposta()}
    const extra={};
    if(foraMudou)extra.fora=fora;
    const primeira=antesFora===null&&Array.isArray(fora)&&fora.length>0;
    if(entrada){
      /* quem entrou já era dono: vale também para trás; ou é dono desde um dia */
      if(s.quando==='dia'){
        const d=String(val('cwq_desde')||'').slice(0,10),e=imvDesdeErro(d);
        if(e)return falhaCampo('cwq_desde',e);
        extra.desde=d;
      }else extra.desde='sempre';
    }else if(primeira){
      /* a primeira resposta com donos de fora: desde sempre, ou desde o dia escolhido (N019) */
      const q=imvForaQuando('cwq');
      if(q.erro)return falhaCampo(q.erro.campo,q.erro.msg);
      extra.desde=q.desde||'sempre';
    }else if(sharesMudaram||(foraMudou&&antesFora!==null)){
      const d=String(val('cwq_desde')||'').slice(0,10)||today(),e=imvDesdeErro(d);
      if(e)return falhaCampo('cwq_desde',e);
      extra.desde=d;
    }
    if(typeof enviarProposta!=='function')return avisoComAjuda('Essa ação não está disponível.','quotas-guardar');
    const um=parts.length<2;
    /* o que acontece aos movimentos antigos divididos por quotas, se os há (KAN-580) */
    imvPerguntarMovimentos({p:live,novo:{ownerIds:parts,ownerShares:shares},desde:extra.desde,entrada:entrada&&imvHaEntrada(hid,parts)},m=>{
    if(m)extra.movimentos=m;
    enviarProposta(hid,shares,extra)
      .then(r=>{
        closeModal();
        toast(um||(r&&r.applied)?'Quotas guardadas.':'Proposta enviada — falta a confirmação dos outros comproprietários.');
        depoisDaAcao(()=>{if(typeof propostaSeguiuAqui==='function')propostaSeguiuAqui(hid,shares,extra,r)});
        if(typeof refreshPropModal==='function')refreshPropModal(hid);
        imvProximaProposta();
      })
      .catch(e=>avisoComAjuda(e.message,'quotas-guardar',{erro:e}));
    });
  };
}
/* Num imóvel que não criei, «Apagar» é sair dele: com sessão (a nuvem traz o
   CW.sairDaCasa, cloud/partilha.js) e só num que ainda está na base.
   Recebe: id — o id do imóvel.
   Devolve: true se posso sair dele. */
function imvPossoSair(id){return !!prop(id)&&!souCriador(id)&&typeof (window.CW&&CW.sairDaCasa)==='function'}
/* O ⋯ da ficha, o do formulário e o toque longo têm «Apagar imóvel»: quem o
   criou apaga-o (delProp), quem não o criou sai dele (imvSair).
   Recebe: id — o id do imóvel.
   Devolve: true se o «Apagar imóvel» entra no menu. */
function imvPossoApagar(id){return souCriador(id)||imvPossoSair(id)}
/* Como saio de um imóvel que não criei: tenho cargo (colaborador) ou sou dono
   sem o ter criado (comproprietário, por uma ligação ou por um grupo).
   Recebe: id — o id do imóvel.
   Devolve: 'colaborador', 'comproprietario', ou '' num imóvel que criei. */
function imvComoSaio(id){return souCriador(id)?'':souDono(id)?'comproprietario':'colaborador'}
/* Quem criou o imóvel, para as frases da saída: o nome que o servidor mandou
   (p._sharedFrom, o que o seloCargo usa) ou o da conta pelo id.
   Recebe: p — o imóvel.
   Devolve: o nome (texto, por escapar), ou '' sem nome. */
function imvNomeDoDono(p){return (p&&(p._sharedFrom||(p._ownerUserId?nomeUtilizador(p._ownerUserId):'')))||''}
/* Uma quota como a app a escreve: «30%», «33,33%» (no máximo duas casas,
   como o servidor as arredonda).
   Recebe: f — a fração (0–1).
   Devolve: o texto. */
function imvQuotaTexto(f){return String(Math.round((Number(f)||0)*10000)/100).replace('.',',')+'%'}
/* Para onde vai a minha quota quando saio de um imóvel em compropriedade
   (o contrato da rota: dividida pelos restantes na proporção das quotas
   deles; sem quotas escritas, ficam em partes iguais). Com um só que fica,
   passa para ele.
   Recebe: p — o imóvel.
   Devolve: a frase (HTML, nomes escapados), ou '' sem mais ninguém. */
function imvFraseDaQuota(p){
  const eu=meuId(),minha=sharesOf(p)[eu],ficam=(p.ownerIds||[]).filter(u=>u&&u!==eu);
  if(!ficam.length)return '';
  const q=minha!=null?' ('+imvQuotaTexto(minha)+')':'',nomes=ficam.map(u=>esc(nomeUtilizador(u)));
  if(ficam.length===1)return `A tua quota${q} passa para ${nomes[0]}.`;
  return `A tua quota${q} é dividida por ${listaE(nomes)} ${hasShares(p)?'na proporção das quotas deles':'em partes iguais'}.`;
}
/* O que sair de um imóvel que não criei faz, dito antes de confirmar: as
   permissões são retiradas, o imóvel sai da lista, o registado fica, não se
   desfaz e como se volta (o colaborador pede um convite novo ao dono; ao
   comproprietário, quem o criou tem de voltar a partilhá-lo). Ao
   comproprietário diz também para onde vai a quota (imvFraseDaQuota), que as
   de antes ficam guardadas até ontem (o servidor fecha o período:
   worker/src/lib/acesso.js:fecharQuotasHoje) e os saldos passam a contar com
   as novas, e que o imóvel sai da Declaração dele — com o PDF e o CSV dos
   anos por entregar à mão (imvExportarAno, D29).
   Recebe: p — o imóvel.
   Devolve: a frase (HTML, com os nomes escapados, e os botões da exportação). */
function imvFraseSaida(p){
  const nome='<b>'+esc(p.name||'Sem nome')+'</b>',dono=esc(imvNomeDoDono(p));
  if(imvComoSaio(p.id)==='colaborador')
    return `Deixas de colaborar em ${nome}: as tuas permissões neste imóvel são retiradas e ele sai da tua lista. O que registaste fica com ${dono||'o dono'}. Não se desfaz: para voltares a ter acesso, pede ${dono?'a '+dono:'ao dono'} um convite novo.`;
  const quota=imvFraseDaQuota(p);
  const anos=servicoLigado('fisco')?imvAnosPorEntregar().filter(a=>(db.transactions||[]).some(t=>t.propertyId===p.id&&String(t.date||'').startsWith(String(a)))):[];
  const exportar=anos.length?`<div class="imv-botoes u-mt-12px">${anos.map(a=>
    `<button type="button" class="btn" data-toca="nada" data-click="imvExportarAno('pdf',${a})">PDF de ${a}</button><button type="button" class="btn" data-toca="nada" data-click="imvExportarAno('csv',${a})">Folha de cálculo de ${a}</button>`).join('')}</div>`:'';
  return `Sais de ${nome} na app: as tuas permissões são retiradas e ele sai da tua lista.${quota?' '+quota:''} As quotas de antes ficam guardadas até ontem: o IRS de quem fica, na app, conta com elas até esse dia, e os saldos passam a contar com as novas, também nos movimentos já registados. `
    +`O imóvel deixa de entrar no teu IRS na app, também nos anos de antes${anos.length?': antes de saíres, guarda o PDF ou a folha de cálculo '+listaE(anos.map(a=>'de '+a)):''}. O que registaste fica. Não se desfaz: para voltares, ${dono||'quem o criou'} tem de voltar a partilhá-lo contigo.${exportar}`;
}
/* Sair de um imóvel que não criei — o «Apagar imóvel» do ⋯ da ficha, do
   formulário e do toque longo de quem não o criou (delProp encaminha para
   aqui). Uma confirmação com o que se perde (imvFraseSaida), vermelha como a
   do criador, sem Anular: a saída acontece no servidor
   (cloud/partilha.js:CW.sairDaCasa) e não se desfaz. Só com a resposta: o
   aviso, as janelas fecham (a ficha ficava sobre um imóvel que já não está
   na lista), o imóvel sai da lista com o que é dele e com os filtros que
   apontavam para ele (cloud/nucleo.js:casasQueDeixei), e o estado lê-se por
   trás. Um erro diz a frase do servidor e não muda nada.
   Recebe: id — o id do imóvel.
   Devolve: nada — abre a confirmação; só se sai depois do sim. */
function imvSair(id){
  const p=prop(id);if(!p)return;
  if(!imvPossoSair(id))return avisoComAjuda('Só quem criou o imóvel o pode apagar.','sem-permissao');
  const nome=p.name||'Sem nome';
  confirmModal('Apagar «'+nome+'»',imvFraseSaida(p),()=>{
    window.CW.sairDaCasa(id).then(()=>{
      closeAllModals();toast('Saíste de '+nome+'.');
      return depoisDaAcao(()=>casasQueDeixei([id]));
    },e=>avisoComAjuda((e&&e.message)||'Não deu para sair deste imóvel. Tenta outra vez.','imovel-sair',{erro:e}));
  });
}

/* ================= PASSAR O CONTROLO =================
   Um imóvel em compropriedade é de todos os donos, e um só o controla na
   app: quem o criou, que gere as partilhas, os colaboradores e o apagar.
   Quem o criou pode passar esse controlo a um dos comproprietários, e só
   isso muda: quem pediu continua comproprietário com a quota que tem, as
   quotas, os grupos e os outros comproprietários ficam como estão, e os
   colaboradores dele nesse imóvel ficam com o mesmo cargo e passam a ser
   geridos por quem recebe. O pedido vai ao servidor
   (cloud/partilha.js:CW.pedirTransferencia) e chega a todos os
   comproprietários, que têm todos de aceitar (quem recebe incluído); cada
   casa passa quando todos os dela aceitarem, e nada muda até lá; até lá
   cancelo-o na ficha (imvTrfNaFicha) ou no sino. Os avisos e as respostas
   vivem em notificacoes.js (notifTransf…). */

/* A folha de transferir o controlo aberta: os imóveis que vão (ids), quem
   recebe (para), o que corre depois de pedir (aoPedir) e se há um pedido a
   meio (enviando). null sem folha. */
let _trf=null;

/* O ⋯ da ficha do imóvel: «Partilhar» a quem o pode partilhar
   (imvPossoPartilhar), «Transferir o controlo» a quem o pode passar
   (imvPossoTransferir), e «Apagar imóvel» (imvPossoApagar), por esta
   ordem — o que destrói fica no fim, vermelho.
   Recebe: id — o id do imóvel.
   Devolve: os itens do menu() (array; vazio sem nenhum). */
function imvMenuDaFicha(id){
  const q=jsq(id),it=[],p=prop(id);
  if(imvPossoPartilhar(id))it.push({label:'Partilhar',icon:'partilhar',toca:'camada',act:`imvPartilhar('${q}')`});
  if(imvPossoTransferir(id))it.push({label:'Transferir o controlo',icon:'swap',toca:'camada',act:`imvTransferir('${q}')`});
  /* a venda é dos donos (o servidor não a aceita de quem colabora) */
  if(p&&souDono(id))it.push(p.vendido?{label:'Desfazer venda',icon:'repetir',toca:'dados',act:`imvDesfazerVenda('${q}')`}
    :{label:'Marcar como vendido',icon:'tag',toca:'camada',act:`imvVendidoModal('${q}')`});
  if(imvPossoApagar(id))it.push({label:'Apagar imóvel',icon:'trash',danger:true,toca:'dados',risco:'destroi',act:`delProp('${q}')`});
  return it;
}
/* Transferir o controlo existe aqui? Com sessão, com a nuvem carregada (o
   CW.pedirTransferencia de cloud/partilha.js) e com um servidor que já sabe
   destes pedidos (notificacoes.js:notifTransfSabe — um de antes não manda
   o campo, e a ação levava a um 404).
   Devolve: true se a ação se pode oferecer. */
function imvTrfDisponivel(){return !!meuId()&&typeof (window.CW&&CW.pedirTransferencia)==='function'&&notifTransfSabe()}
/* Posso transferir o controlo deste imóvel? Só quem o criou (souCriador), com a
   ação disponível (imvTrfDisponivel), sem um pedido pendente dele (um só por
   casa: o pendente cancela-se primeiro) e com pelo menos um comproprietário
   a quem o passar (imvTrfDestinos).
   Recebe: id — o id do imóvel.
   Devolve: true se sim. */
function imvPossoTransferir(id){return !!prop(id)&&souCriador(id)&&imvTrfDisponivel()&&!notifTransfDaCasa('outgoing',id)&&imvTrfDestinos([id]).length>0}
/* A quem posso transferir o controlo destes imóveis: aos comproprietários deles
   — os participantes que o servidor manda (p.ownerIds: por uma partilha
   numa ligação ou por um grupo; nunca um colaborador) menos eu —, e com
   vários imóveis só aos que são comproprietários de todos (o servidor
   recusa os outros). Pelo nome da ficha (nomeUtilizador), por ordem
   alfabética.
   Recebe: ids — os ids dos imóveis (array).
   Devolve: array de {id, nome}. */
function imvTrfDestinos(ids){
  const eu=meuId(),ps=(ids||[]).map(prop).filter(Boolean);
  if(!ps.length)return [];
  const deCada=ps.map(p=>(p.ownerIds||[]).filter(u=>u&&u!==eu));
  return deCada[0].filter((u,i,l)=>l.indexOf(u)===i&&deCada.every(d=>d.indexOf(u)>-1))
    .map(u=>({id:u,nome:nomeUtilizador(u)})).sort((a,b)=>a.nome.localeCompare(b.nome,'pt'));
}
/* O que transferir o controlo faz, dito antes de pedir: que só muda quem
   controla o imóvel na app (quem recebe passa a gerir as partilhas e os
   colaboradores, e é quem o pode apagar); que continuo comproprietário com a minha quota
   (dita, com um imóvel só) e que nada muda nas quotas, nos grupos nem nos
   outros comproprietários; os meus colaboradores nesses imóveis, pelo nome
   (notificacoes.js:notifTransfColaboradores), que ficam com o mesmo cargo,
   passam a ser geridos por quem recebe e são avisados; e que todos os
   comproprietários têm de aceitar, pelo nome (imvTrfQuemAceita; com vários
   imóveis, casa a casa), que até lá nada muda e que posso cancelar. Com um
   só comproprietário, «Bruno tem de aceitar». Escreve-se de novo quando
   muda quem recebe.
   Devolve: a frase (HTML, nomes escapados), ou '' sem folha. */
function imvTrfFrase(){
  if(!_trf)return '';
  const ps=_trf.ids.map(prop).filter(Boolean),um=ps.length===1,eu=meuId();
  const nome=_trf.para?esc(nomeUtilizador(_trf.para)):'',quem=nome?'<b>'+nome+'</b>':'quem escolheres';
  const minha=um?sharesOf(ps[0])[eu]:null;
  const f=[`Só muda quem controla ${listaE(ps.map(p=>'<b>'+esc(p.name||'Sem nome')+'</b>'))} na app: ${quem} passa a gerir as partilhas e os colaboradores, e é quem pode apagar ${um?'o imóvel':'os imóveis'}.`,
    `Manténs ${um?'a tua quota'+(minha!=null?' ('+imvQuotaTexto(minha)+')':''):'as tuas quotas'}, e nada muda nas quotas, nos grupos nem nos outros comproprietários.`];
  const colabs=notifTransfColaboradores(_trf.ids);
  if(colabs.length){
    const n=listaE(colabs.map(esc)),onde=um?'neste imóvel':'nestes imóveis',por=nome||'quem receber';
    f.push(colabs.length===1?`O teu colaborador ${n} continua ${onde} com o mesmo cargo e passa a ser gerido por ${por}; é avisado.`
      :`Os teus colaboradores ${n} continuam ${onde} com o mesmo cargo e passam a ser geridos por ${por}; são avisados.`);
  }
  const todos=imvTrfQuemAceita(_trf.ids,_trf.para).map(esc),cancela=`podes cancelar o pedido na ficha ${um?'do imóvel':'de cada imóvel'}.`;
  if(todos.length<2)f.push(`${todos[0]||nome||'Quem receber'} tem de aceitar: até lá nada muda, e ${cancela}`);
  else if(um)f.push(`Todos os comproprietários têm de aceitar (${listaE(todos)}): até lá nada muda, e ${cancela}`);
  else f.push(`O controlo de cada imóvel muda quando todos os comproprietários dele aceitarem (${listaE(todos)}): até lá nada muda nele, e ${cancela}`);
  return f.join(' ');
}
/* Quem tem de aceitar o pedido: os comproprietários destes imóveis — os
   participantes que o servidor manda (p.ownerIds) menos eu, de todos os
   imóveis juntos —, quem recebe primeiro e os outros por ordem alfabética.
   Recebe: ids — os ids dos imóveis (array); para — o id de quem recebe
   ('' antes de escolher).
   Devolve: array de nomes (texto, por escapar). */
function imvTrfQuemAceita(ids,para){
  const eu=meuId(),us=[];
  (ids||[]).map(prop).filter(Boolean).forEach(p=>(p.ownerIds||[]).forEach(u=>{if(u&&u!==eu&&us.indexOf(u)<0)us.push(u)}));
  const outros=us.filter(u=>u!==para).map(nomeUtilizador).sort((a,b)=>a.localeCompare(b,'pt'));
  return (para&&us.indexOf(para)>-1?[nomeUtilizador(para)]:[]).concat(outros);
}
/* Os imóveis que ficam de fora de transferir o controlo, e porquê, uma frase
   por razão: os que não criei, os que já têm um pedido pendente e os que
   não têm comproprietários.
   Recebe: fora — {naoMeus, pend, semComp} (arrays de ids); nome — função
   que escreve o nome de um imóvel (a negrito na folha, simples num aviso).
   Devolve: array de frases. */
function imvTrfFora(fora,nome){
  const lista=ids=>listaE(ids.map(id=>nome(propName(id)||'Sem nome')));
  const frase=(ids,um,varios)=>ids.length?[lista(ids)+(ids.length===1?um:varios)]:[];
  return frase(fora.naoMeus,' fica de fora: só quem criou um imóvel lhe transfere o controlo.',' ficam de fora: só quem criou um imóvel lhe transfere o controlo.')
    .concat(frase(fora.pend,' fica de fora: já tem um pedido pendente.',' ficam de fora: já têm pedidos pendentes.'),
      frase(fora.semComp,' fica de fora: não tem comproprietários.',' ficam de fora: não têm comproprietários.'));
}
/* O corpo da folha de transferir o controlo: os que ficaram de fora e porquê
   (imvTrfFora); «Para quem», obrigatório, com os comproprietários
   (imvTrfDestinos); por baixo, escondida até o servidor responder, a linha
   de quem fica ligado a quem recebe ao aceitar (imvTrfVerificar); e a frase
   do que acontece (imvTrfFrase), que o leitor de ecrã ouve mudar.
   Recebe: destinos — a lista de imvTrfDestinos; fora — as frases de
   imvTrfFora (HTML).
   Devolve: o HTML (texto). */
function imvTrfCorpo(destinos,fora){
  const um=_trf.ids.length===1;
  const ops=[{v:'',label:'Escolhe um comproprietário'}].concat(destinos.map(d=>({v:d.id,label:d.nome})));
  return `<div class="form trf-form">
    ${fora.length?`<div class="hint">${fora.join(' ')}</div>`:''}
    <label>Para quem <span class="req">*</span>${sel('trf_para',_trf.para,ops,'imvTrfMudou','rascunho')}</label>
    <p class="hint">Só podes transferir o controlo a um comproprietário ${um?'deste imóvel':'de todos estes imóveis'}.</p>
    <p class="trf-liga u-d-none" id="trfLiga" role="status"><span class="trf-liga-ic" aria-hidden="true">${ic('users',16)}</span><span id="trfLigaTxt"></span></p>
    <p class="trf-frase" id="trfFrase" aria-live="polite">${imvTrfFrase()}</p>
  </div>`;
}
/* Escolheu-se quem recebe: a frase diz o nome (o «Para quem» fica, não
   perde o foco).
   Devolve: nada. */
function imvTrfMudou(){
  if(!_trf)return;
  _trf.para=val('trf_para')||'';
  const f=document.getElementById('trfFrase');if(f)f.innerHTML=imvTrfFrase();
  imvTrfVerificar();
}
/* A frase de quem fica ligado a quem recebe ao aceitar: «A conta de Carlos e
   a de Bruno ainda não estão ligadas: ficam ligadas quando Carlos aceitar.»
   (ou «As contas de Carlos e Duarte e a de Bruno …, quando aceitarem.»).
   Recebe: para — o nome de quem recebe; nomes — os de quem ainda não está
   ligado.
   Devolve: a frase (texto), ou '' sem ninguém. */
function imvTrfFraseLiga(para,nomes){
  if(!nomes.length)return '';
  const um=nomes.length===1;
  return (um?'A conta de ':'As contas de ')+listaE(nomes)+' e a de '+para+' ainda não estão ligadas: ficam ligadas quando '+(um?nomes[0]+' aceitar.':'aceitarem.');
}
/* Pergunta ao servidor quem, dos comproprietários que chegam às casas por
   uma partilha, ainda não está ligado a quem foi escolhido
   (cloud/partilha.js:CW.verificarTransferencia): ao aceitar, fica ligado.
   Di-lo por baixo do «Para quem» numa linha informativa, que não trava o
   pedido (imvTrfFraseLiga). Uma resposta de uma escolha que já mudou não
   conta; sem rede, não se diz nada.
   Devolve: nada. */
function imvTrfVerificar(){
  const t=_trf;
  const mostra=txt=>{
    const e=document.getElementById('trfLiga'),s=document.getElementById('trfLigaTxt');if(!e||!s)return;
    s.textContent=txt;e.classList.toggle('u-d-none',!txt);
  };
  if(!t)return;
  t.semLigacao=[];mostra('');
  const f=window.CW&&CW.verificarTransferencia;
  if(!t.para||typeof f!=='function')return;
  const para=t.para;
  Promise.resolve(f({houseIds:t.ids.slice(),toUserId:para})).then(r=>{
    if(_trf!==t||t.para!==para)return;
    t.semLigacao=(r&&Array.isArray(r.semLigacao))?r.semLigacao:[];
    mostra(imvTrfFraseLiga(nomeUtilizador(para),t.semLigacao.map(x=>String(x&&x.name||'').trim()||'Sem nome')));
  },()=>{});
}
/* Sem ninguém que seja comproprietário de todos os imóveis escolhidos, a
   folha leva às Pessoas › Proprietários, onde se partilham as casas.
   Devolve: nada — fecha as janelas e muda de separador. */
function imvTrfLigar(){closeAllModals();go('owners')}
/* A folha «Transferir o controlo» (um imóvel) ou «Transferir o controlo de N
   imóveis» (da seleção das Casas): o ⋯ da ficha e a barra da seleção
   abrem-na. Vão só os que criei, sem um pedido pendente e com
   comproprietários; os outros dizem-se no cimo (imvTrfFora), e se não
   sobrar nenhum diz-se porquê num aviso, sem folha. Com vários e ninguém
   que seja comproprietário de todos, a folha diz que só se passa a um
   comproprietário e como partilhar. O rodapé é Cancelar e «Enviar pedido»
   (imvTrfPedir).
   Recebe: ids — o id de um imóvel, ou um array deles; aoPedir (opcional) —
   função chamada depois de o pedido seguir (a seleção sai da seleção).
   Devolve: nada — abre a folha (ou avisa). */
function imvTransferir(ids,aoPedir){
  const ps=(Array.isArray(ids)?ids:[ids]).map(prop).filter(Boolean);
  if(!ps.length)return;
  if(!imvTrfDisponivel())return toast('Transferir o controlo precisa de sessão e do servidor. Tenta outra vez daqui a pouco.');
  const meus=ps.filter(p=>souCriador(p.id)),pend=meus.filter(p=>notifTransfDaCasa('outgoing',p.id));
  const semComp=meus.filter(p=>pend.indexOf(p)<0&&!imvTrfDestinos([p.id]).length);
  const vao=meus.filter(p=>pend.indexOf(p)<0&&semComp.indexOf(p)<0);
  const id=l=>l.map(p=>p.id),fora={naoMeus:id(ps.filter(p=>meus.indexOf(p)<0)),pend:id(pend),semComp:id(semComp)};
  const partilhar=servicoLigado('owners')?' em Casas → Pessoas → Proprietários':'';
  if(!vao.length){
    if(ps.length>1)return toast(imvTrfFora(fora,n=>n).join(' '),{ms:6000});
    return fora.naoMeus.length?avisoComAjuda('Só quem criou o imóvel lhe transfere o controlo.','sem-permissao',{ms:6000})
      :toast(fora.pend.length?'Este imóvel já tem um pedido pendente.'
      :'Só transferes o controlo a um comproprietário, e este imóvel ainda não tem nenhum. Partilha-o primeiro'+partilhar+'.',{ms:6000});
  }
  const destinos=imvTrfDestinos(id(vao));
  _trf={ids:id(vao),para:destinos.length===1?destinos[0].id:'',aoPedir:typeof aoPedir==='function'?aoPedir:null,enviando:false};
  const titulo=vao.length===1?'Transferir o controlo':'Transferir o controlo de '+vao.length+' imóveis';
  const cancelar='<button type="button" class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>';
  let L;
  if(!destinos.length){
    L=openModal(titulo,`<div class="form trf-form"><p>Só transferes o controlo a um comproprietário, e ninguém é comproprietário de todos estes imóveis.</p>
      <p class="hint">Escolhe só imóveis que partilhas com a mesma pessoa, ou partilha-os com ela primeiro${partilhar}.</p></div>`,
      cancelar+(partilhar?'<button type="button" class="btn primary" data-toca="ecra" data-click="imvTrfLigar()">Ir para os proprietários</button>':''));
  }else{
    L=openModal(titulo,imvTrfCorpo(destinos,imvTrfFora(fora,n=>'<b>'+esc(n)+'</b>')),cancelar+'<button type="button" class="btn primary" data-toca="dados" data-click="imvTrfPedir()">Enviar pedido</button>');
  }
  if(L){L.trfFolha=true;L.aoFechar=()=>{_trf=null}}
  if(_trf&&_trf.para)imvTrfVerificar();   // com um só comproprietário, vem escolhido: pergunta já
}
/* «Enviar pedido»: valida quem recebe (o erro no «Para quem») e pede ao
   servidor (CW.pedirTransferencia) — sem esperar por ligações: quem não
   estiver ligado a quem recebe fica ligado ao aceitar. Com a resposta, a
   folha fecha, o aviso diz a quem foi o pedido (todos os comproprietários)
   e que até todos aceitarem se cancela na ficha, e a ficha passa logo a
   mostrar o pendente (o estado lê-se por trás). Um erro do servidor diz-se junto do
   «Para quem» quando é sobre ele (já não é comproprietário), ou num aviso,
   e a folha fica. Um segundo toque com o pedido a meio não repete.
   Devolve: nada. */
function imvTrfPedir(){
  if(!_trf||_trf.enviando)return;
  if(!_trf.para)return falhaCampo('selb_trf_para','Escolhe a quem transferes o controlo.');
  const f=window.CW&&CW.pedirTransferencia;
  if(typeof f!=='function')return toast('Transferir o controlo precisa de sessão e do servidor. Tenta outra vez daqui a pouco.');
  const t=_trf,todos=imvTrfQuemAceita(t.ids,t.para),um=t.ids.length===1;
  const ate=todos.length<2?'Até aceitar':todos.length===2?'Até os dois aceitarem':'Até todos aceitarem';
  t.enviando=true;
  Promise.resolve(f({houseIds:t.ids.slice(),toUserId:t.para})).then(r=>{
    t.enviando=false;
    const gente=u=>({id:u,name:nomeUtilizador(u)}),eu=meuId();
    if(modalTop()&&modalTop().trfFolha)closeModal();
    toast('Pedido enviado a '+listaE(todos.length?todos:[nomeUtilizador(t.para)])+'. '+ate+', nada muda: podes cancelá-lo na ficha '+(um?'do imóvel.':'de cada imóvel.'),{ms:5000});
    if(t.aoPedir)try{t.aoPedir()}catch(e){}
    return depoisDaAcao(st=>{
      const lista=st.transfers&&st.transfers.outgoing;
      if(!r||!r.lote||!Array.isArray(lista))return;
      lista.unshift({lote:r.lote,to:gente(t.para),at:Date.now(),houses:t.ids.map(prop).filter(Boolean).map(p=>(
        {id:p.id,name:p.name||'',aceitaram:[],faltam:(p.ownerIds||[]).filter(u=>u&&u!==eu).map(gente)}))});
    });
  },e=>{
    t.enviando=false;
    const msg=(e&&e.message)||'Não deu para enviar o pedido. Tenta outra vez.';
    if(/comproprietário/.test(msg))return falhaCampo('selb_trf_para',msg);
    toast(msg);
  });
}
/* O pedido pendente na ficha do imóvel: a quem pedi para passar o
   controlo, quem já aceitou e quem falta neste imóvel
   (notificacoes.js:notifTransfProgresso), que até todos aceitarem nada
   muda, as outras casas do mesmo pedido (cancelar cancela o pedido todo) e
   o Cancelar (notificacoes.js:notifTransfCancelar). Num imóvel de que sou
   comproprietário com um pedido que me chegou (o controlo vai para mim ou
   para outro), o pedido, o progresso e o «Ver»
   (notificacoes.js:notifTransfVer) — primário enquanto me falta responder.
   Recebe: p — o imóvel.
   Devolve: o HTML do cartão, ou ''. */
function imvTrfNaFicha(p){
  if(!p||!meuId())return '';
  const nomes=(t,fora)=>(t.houses||[]).filter(h=>h&&h.id!==fora).map(h=>esc(String(h.name||'').trim()||propName(h.id)||'Sem nome'));
  const daCasa=t=>(t.houses||[]).find(h=>h&&h.id===p.id)||null;
  const cartao=(titulo,sub,botao)=>`<div class="card imv-trf"><span class="imv-trf-ic" aria-hidden="true">${ic('swap',18)}</span><div class="imv-trf-txt"><b>${titulo}</b><span class="small">${sub}</span></div>${botao}</div>`;
  const env=notifTransfDaCasa('outgoing',p.id);
  if(env){
    const quem=esc(notifTransfNome(env.to)),outras=nomes(env,p.id),h=daCasa(env),varios=notifTransfVarios(h);
    const prog=varios?esc(notifTransfProgresso(h))+' ':'';
    return cartao('Pediste para transferir o controlo a '+quem,
      prog+(varios?'Até todos aceitarem, nada muda.':'Até '+quem+' aceitar, nada muda.')+(outras.length?' O pedido leva também '+listaE(outras)+': cancelar cancela o pedido todo.':''),
      `<button type="button" class="btn sm" data-toca="dados" aria-label="Cancelar o pedido para transferir o controlo" data-click="notifTransfCancelar('${jsq(env.lote)}')">Cancelar</button>`);
  }
  const rec=notifTransfDaCasa('incoming',p.id);
  if(!rec)return '';
  const h=daCasa(rec),responder=rec.porResponder!==false;
  const sub=notifTransfVarios(h)?notifTransfProgresso(h)+(responder?'':' Até os outros aceitarem, nada muda.'):notifTransfSub(rec);
  return cartao(esc(notifTransfNome(rec.from))+' quer transferir o controlo deste imóvel '+esc(notifTransfAQuem(rec)),esc(sub),
    `<button type="button" class="btn sm${responder?' primary':''}" data-toca="camada" aria-label="Ver o pedido para transferir o controlo" data-click="notifTransfVer('${jsq(rec.lote)}')">Ver</button>`);
}
