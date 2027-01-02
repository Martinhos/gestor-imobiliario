/* ================= DADOS ================= */
/* O que o «Guardar» (e o Enter) da janela aberta pelo promptModal faz: lê o
   campo, fecha a janela e entrega o texto ao cb dela. Cada promptModal
   troca-o, e o botão chama _pm(). É um var de topo para estar na lista dos
   nomes da app (eventos.js), que fecha no arranque: um window._pm posto
   dentro da função era recusado pelas ações. */
var _pm=null;
/* O «Escolher ficheiro» abre o seletor de ficheiros escondido (#swFile). Era
   um onclick com document.getElementById('swFile').click(), e o document não
   é um nome da app: fica fora da gramática das ações (eventos.js). Faz o
   mesmo, com o mesmo id fixo — sem o elemento, rebenta como rebentava.
   Recebe: nada.
   Devolve: nada — abre o seletor de ficheiros do sistema. */
function swEscolherFicheiro(){document.getElementById('swFile').click()}
/* Um instante (milissegundos) como se escreve uma data em Portugal, no fuso
   deste aparelho: o fim de um convite, o dia de uma importação.
   Recebe: ms — o instante (número; texto com dígitos também serve).
   Devolve: «dd/mm/aaaa» (texto), ou '' sem instante válido. */
function dataDoInstante(ms){
  const n=Number(ms);if(!(n>0))return '';
  const d=new Date(n),dois=x=>String(x).padStart(2,'0');
  return dois(d.getDate())+'/'+dois(d.getMonth()+1)+'/'+d.getFullYear();
}
/* A minha última importação do Splitwise, para o botão de a anular dizer o
   que anula: quantos movimentos e de que dia. Cada importação é um lote com o
   id 'b' + o instante em que se fez (splitwise.js:swDo), e o undoImport anula
   o meu mais recente (splitwise.js:swLotesMeus, D128) — numa casa partilhada,
   a importação de outra pessoa não conta aqui.
   Recebe: nada.
   Devolve: {n, data} — data em «dd/mm/aaaa», ou '' num id antigo —, ou null sem importações minhas. */
function ultimaImportacao(){
  const ult=swLotesMeus().pop();
  if(!ult)return null;
  return {n:ult.txs.length,data:dataDoInstante(String(ult.batch).slice(1))};
}
/* A subpágina «Importar e cópias» (o canvas de 2026-10, D-DefDados): a cópia de
   segurança e a exportação lado a lado; a importação do Splitwise — escolher o
   ficheiro ou colar o texto, com o imóvel, o «Só desde» e a pré-visualização
   na janela seguinte (splitwise.js:swMapModal), e o «Anular a última
   importação» (a minha) a dizer quantos movimentos e de que dia —; e apagar todos os
   dados. Com sessão iniciada, apagar aqui apagava também na conta e nos
   outros aparelhos: o cartão diz porquê e dá as duas saídas certas (terminar
   a sessão, apagar a conta) em vez do botão. As cópias e as exportações levam
   só o que é teu (exportarSoMeu) — salvo a folha de cálculo do Anexo F, que é a da
   Declaração: o resumoFiscal já escolhe os imóveis dos titulares, e o
   exportarSoMeu tirava-lhe o imóvel do cônjuge partilhado como colaboração
   (D75). Por baixo dele, o que fica por tratar na Declaração (notaDoCsvDoAnexo, D34).
   O cartão da cópia diz o que repor faz: sem sessão substitui os dados do aparelho;
   com sessão é registo a registo, e o que outros registaram e o que é mais recente
   do que a cópia fica (copias.js:planoDaReposicao, N004). O do Splitwise diz que se
   lança o custo dos donos (D11, N038).
   Recebe: nada.
   Devolve: o HTML (texto) da subpágina, sem o Voltar. */
function vImport(){
  const fora=casasDeColaboracao().length>0,ult=ultimaImportacao();
  const anexo=servicoLigado('fisco');
  const ano=servicoLigado('fisco')?' '+fiscoAnoAtual():'';
  const sessao=!!(typeof window!=='undefined'&&window.CW&&CW.user);
  const copia=`<section class="card def-bloco"><h3>Cópia de segurança</h3>
    <p class="small">Um ficheiro com imóveis, contratos, pessoas, movimentos e definições. Podes levar também as fotografias e os documentos: a app diz o tamanho antes.</p>
    <div class="def-botoes"><button class="btn primary" data-toca="nada" data-click="exportarSoMeu(guardarCopia)">${ic('down',18)} Guardar cópia</button>
      <button class="btn" data-toca="camada" data-click="driveOpen()">Repor uma cópia</button>
      ${typeof window!=='undefined'&&window.Android?`<button class="btn ghost" data-toca="camada" data-click="bkPasteBox()">Colar cópia</button>`:''}</div>
    <p class="small">${sessao
      ?'Repor traz de volta o que a cópia tem e mostra antes o que muda; o que outros registaram e o que é mais recente do que a cópia fica. Com um .zip, o que voltar traz também os ficheiros que tinha.'
      :'Repor substitui os dados deste aparelho pelos da cópia e mostra antes o que sai. Com um .zip, voltam também os ficheiros que faltarem.'}</p></section>`;
  const exportar=`<section class="card def-bloco"><h3>Exportar</h3>
    <p class="small">${anexo?'Os movimentos e o Anexo F, cada um numa folha de cálculo (.xlsx)':'Os movimentos numa folha de cálculo (.xlsx)'}, que abre certa no Excel, no Numbers e no Google Sheets do telemóvel.</p>
    <div class="def-botoes"><button class="btn" data-toca="nada" data-click="exportarSoMeu(movimentosXlsx)">Movimentos (folha de cálculo)</button>
      ${anexo?`<button class="btn" data-toca="nada" data-click="fiscoCsv()">Anexo F${esc(ano)} (folha de cálculo)</button>`:''}</div>
    ${anexo?notaDoCsvDoAnexo():''}
    ${fora?`<p class="small">Imóveis onde só colaboras ficam de fora da cópia e da folha de cálculo dos movimentos${anexo?'; a do Anexo F é a mesma da página do IRS, com os imóveis de quem declara contigo':''}.</p>`:''}</section>`;
  const splitwise=`<section class="card def-bloco"><div class="def-bloco-cab"><h3>Importar do Splitwise</h3>
      ${ult?`<button class="btn sm ghost" data-toca="dados" data-risco="destroi" data-click="undoImport()">Anular a última importação (${ult.n} ${ult.n===1?'movimento':'movimentos'}${ult.data?', '+esc(ult.data):''})</button>`:''}</div>
    <p class="small">No Splitwise: abre o grupo → <b>Export as spreadsheet</b> → guarda o CSV. A seguir escolhes as colunas, o imóvel e desde quando, e vês as despesas antes de as importar. A app lança o custo de cada uma — sem a parte de quem não é dono, se o grupo tiver o inquilino — e no IRS conta a tua quota do imóvel.</p>
    <div class="def-ficheiro">
      <input type="file" id="swFile" class="u-d-none" data-change="swPick(this)">
      <button class="btn primary" data-toca="camada" data-click="swEscolherFicheiro()">Escolher ficheiro</button>
      <button class="btn" data-toca="camada" data-click="swPasteBox()">Colar o texto do CSV</button></div>
    <p class="small">Se o «Escolher ficheiro» não abrir nada, usa o «Colar o texto do CSV».</p></section>`;
  const sair=sessao&&typeof CW.logout==='function'?`<button class="btn" data-toca="camada" data-click="CW.logout()">Terminar sessão</button>`:'';
  const apagarConta=sessao&&typeof CW.deleteAccount==='function'?`<button class="btn danger" data-toca="camada" data-risco="destroi" data-click="CW.deleteAccount()">Apagar a conta</button>`:'';
  const apagar=`<section class="card def-bloco def-perigo"><div class="def-perigo-txt"><h3>Apagar todos os dados</h3>
      <p class="small">${sessao
        ?'Tens sessão iniciada: apagar aqui apagava também na conta e nos teus outros aparelhos. Para limpar só este aparelho, termina a sessão e responde que o aparelho não é teu. Para apagar tudo, apaga a conta.'
        :'Apaga imóveis, contratos, pessoas, movimentos e definições deste aparelho. Guarda antes uma cópia, se quiseres voltar a eles.'}</p></div>
    <div class="def-botoes">${sessao?sair+apagarConta:`<button class="btn danger" data-toca="dados" data-risco="destroi" data-click="wipe()">Apagar todos os dados</button>`}</div></section>`;
  return `<div class="def-par">${copia}${exportar}</div>${splitwise}${apagar}`;
}

/* A nota da folha de cálculo do Anexo F no cartão Exportar: ela leva, na folha
   «A tratar», os pontos de «A tratar antes de entregar», mas quem trabalha pela
   folha de cálculo não os vê como na
   Declaração — a nota diz quantos há no ano e leva lá (D34). Conta como o
   cartão da Declaração (fisco.js:fiscoObrigacoesCard): sem os «só se diz».
   Um resumo que rebente não tira a página: fica a nota sem o número.
   Recebe: nada (o ano é o da Declaração, fiscoAnoAtual, o mesmo da folha de cálculo).
   Devolve: o HTML (texto) da nota com o botão. */
function notaDoCsvDoAnexo(){
  let n=-1,ano='';
  try{if(servicoLigado('fisco')&&typeof resumoFiscal==='function'&&typeof fiscoAnoAtual==='function'){ano=String(fiscoAnoAtual());const r=resumoFiscal(Number(ano));n=(r.avisos||[]).filter(a=>a&&a.nivel!=='info').length}}catch(e){n=-1}
  const txt=n>0
    ?`A folha de cálculo leva, na folha «A tratar», ${n===1?'o ponto':'os '+n+' pontos'} de «A tratar antes de entregar» de ${esc(ano)}. Trata-${n===1?'o':'os'} na página do IRS antes de entregares.`
    :`A folha de cálculo leva, na folha «A tratar», o que a página do IRS tem em «A tratar antes de entregar». Vê-a antes de entregares.`;
  return `<p class="small">${txt}</p>
    <div class="def-botoes"><button type="button" class="btn sm" data-toca="ecra" data-click="go('fisco')">${n>0?'Ver o que falta tratar':'Abrir o IRS'}</button></div>`;
}
/* Corre uma exportação (cópia de segurança, folha de cálculo dos movimentos) sobre a base só com o que é
   meu: os imóveis onde colaboro e os registos deles ficam de fora. As funções
   de copias.js leem a db global no momento da chamada, por isso troca-se a
   base durante a chamada e repõe-se logo a seguir — sem imóveis de
   colaboração, corre tal e qual.
   Recebe: fn — a função de exportar (sem argumentos), ex.: guardarCopia ou movimentosXlsx.
   Devolve: nada — o que fn devolver é ignorado. */
function exportarSoMeu(fn){
  if(!casasDeColaboracao().length)return void fn();
  const real=db;db=dbSoMeu();
  try{fn()}finally{db=real}
}

/* ================= DEFINIÇÕES ================= */
/* A cabeça de cada subpágina das Definições. No telemóvel é o Voltar, colado
   ao topo (nos documentos longos, os termos e a política, a meio de 300
   linhas não havia porta de saída à vista), que sobe à raiz. Os Colaboradores
   e os Grupos já não a têm: são separadores das Casas, com as abas da área
   por cima (navegacao.js:abasDaArea). No computador o Voltar some e fica a
   navegação lateral das Definições (navDasDefinicoes, o canvas de 2026-10:
   D-DefCategorias, D-DefDados), posta ao lado do conteúdo pela folha
   (estilos.css:.wrap:has(>.def-nav)). A Ajuda tem porta própria na barra
   lateral, e por isso fica sem a navegação das Definições.
   Recebe: nada (lê setPage).
   Devolve: o HTML (texto) do Voltar e da navegação lateral. */
function cabecaDaSubpagina(){
  const voltar=`<div class="toolbar def-voltar u-pos-sticky u-t-calc-57px-v-inset-top u-z-20 u-bg-v-bg u-p-8px-0 u-m-n6px-0-6px">
  <button class="btn" data-toca="ecra" data-click="goSet('')">${ic('chev',15)} Voltar</button></div>`;
  if(setPage==='ajuda')return voltar;
  try{return voltar+navDasDefinicoes()}catch(e){return voltar}
}
/* backRow: o que cada subpágina põe à cabeça — a da base e as da nuvem
   (cloud/partilha.js e cloud/novidades.js escrevem backRow+vCloud() e
   afins). Era um texto fixo, só com o Voltar; a navegação lateral muda com a
   página aberta e com o que cada conta vê, por isso o nome passou a ser lido
   na hora, pelo getter do window, sem nenhuma das subpáginas mudar. Num
   script clássico, um nome livre que não está declarado lê a propriedade do
   window — e um getter corre a cada leitura. */
Object.defineProperty(window,'backRow',{configurable:true,get:cabecaDaSubpagina});

/* Uma linha da subpágina «Valores por omissão»: o que é e para que serve à
   esquerda, o campo e a unidade à direita (o canvas, M-ValoresOmissao). O
   rótulo embrulha a linha inteira, para o campo ter nome e o toque em
   qualquer parte da linha o focar. Grava ao sair do campo, sem repintar
   (gravarValorPorOmissao), e não recusa o vazio: diz «Opcional».
   Recebe: o — {id, chave (a de db.settings), titulo, sub, valor, modo (o
   inputmode), unidade}.
   Devolve: o HTML (texto) da linha. */
function linhaDeValor(o){
  return `<label class="def-vr"><span class="def-vr-txt"><b>${esc(o.titulo)}</b><span class="small">${esc(o.sub)}</span></span>
    <span class="def-valor"><input id="${o.id}" type="text" inputmode="${o.modo}" value="${esc(o.valor)}" placeholder="Opcional" data-change="gravarValorPorOmissao(this,'${jsq(o.chave)}')"><span class="def-unidade">${esc(o.unidade)}</span></span></label>`;
}
/* O que cada valor por omissão vale a partir do que se escreveu: o aumento e
   a inflação são taxas (numTaxa: «2,5» é 2,5 e o vazio é 0); o horizonte
   fica entre 1 e 30 anos; a rentabilidade exigida é o do capTargetSet (avaliacao.js:
   maior que zero, e o vazio volta aos 5 %); o selo não desce de 0. */
const NORMA_DOS_VALORES={
  growth:t=>numTaxa(t),
  inflation:t=>numTaxa(t),
  years:t=>Math.min(30,Math.max(1,num(t))),
  capTarget:t=>Math.max(0.1,num(t)||5),
  stampPct:t=>Math.max(0,numTaxa(t))};
/* Grava um valor por omissão ao sair do campo, SEM repintar a página: o
   setSet repintava tudo, e o campo para onde a pessoa ia era destruído — o
   foco caía no body (no telemóvel o teclado fechava, e o Tab perdia o
   lugar). O campo passa a mostrar o valor que ficou gravado (o horizonte em
   branco passa a 1, o yield em branco volta a 5), para não mostrar uma
   coisa e a app guardar outra. Nada mais na página depende destes números.
   Recebe: campo — o campo (o this da ação); k — a chave em db.settings
   ('growth', 'inflation', 'years', 'capTarget' ou 'stampPct').
   Devolve: nada — grava e reescreve o campo. */
function gravarValorPorOmissao(campo,k){
  const f=NORMA_DOS_VALORES[k];if(!f||!campo)return;
  const v=f(campo.value);
  db.settings[k]=v;save();
  campo.value=k==='years'?String(v):dec(v);
}
/* Subpágina «Valores por omissão»: o aumento das rendas, a inflação, o
   horizonte das projeções, a rentabilidade exigida na avaliação (só com a Avaliação
   ligada) e o imposto do selo, em duas listas — as projeções e o resto.
   Cada campo grava logo ao sair, sem repintar (gravarValorPorOmissao), e
   nenhum recusa o vazio — por isso dizem «Opcional» (a regra dos
   formulários), e a nota do fim diz o que vale em branco: o aumento, a
   inflação e o selo contam 0 %, o horizonte 1 ano, o yield volta aos 5 %.
   Recebe: nada.
   Devolve: o HTML (texto) da subpágina, sem o Voltar. */
function vDefaults(){
  const s=db.settings;
  const proj=[
    {id:'def_growth',chave:'growth',titulo:'Aumento anual das rendas',sub:'Para contratos sem aumento próprio, nas projeções',valor:dec(s.growth),modo:'decimal',unidade:'%'},
    {id:'def_inflation',chave:'inflation',titulo:'Inflação das despesas',sub:'Faz crescer as despesas previstas',valor:dec(s.inflation),modo:'decimal',unidade:'%'},
    {id:'def_years',chave:'years',titulo:'Horizonte das projeções',sub:'Entre 1 e 30 anos',valor:s.years,modo:'numeric',unidade:'anos'}];
  const resto=(servicoLigado('reports')?[{id:'def_capTarget',chave:'capTarget',titulo:'Rentabilidade que queres ter',sub:'Na Avaliação, o resultado anual de cada imóvel, sem o crédito, a dividir por esta percentagem dá o valor por rendimento',valor:dec(s.capTarget),modo:'decimal',unidade:'%'}]:[])
    .concat([{id:'def_stamp',chave:'stampPct',titulo:'Imposto do selo sobre juros',sub:'Em cada prestação, salvo nas hipotecas com o selo desligado. Em Portugal é 4%',valor:dec(s.stampPct??4),modo:'decimal',unidade:'%'}]);
  return `<p class="def-intro">Usados quando um contrato ou uma hipoteca não diz outra coisa. Gravam ao sair do campo.</p>
  <section class="card def-lista" aria-label="Projeções">${proj.map(linhaDeValor).join('')}</section>
  <section class="card def-lista" aria-label="Avaliação e crédito">${resto.map(linhaDeValor).join('')}</section>
  <p class="hint def-nota">Em branco, o aumento, a inflação e o selo contam 0%, e o horizonte 1 ano (no máximo 30). A rentabilidade que queres ter tem de ser maior que zero; em branco, volta aos 5%.</p>`;
}
/* A raiz das Definições, como dados. É uma só: a base declara as secções e as
   linhas dela, e a nuvem acrescenta as suas (linhaDefinicoes) — o perfil e a
   conta, a ajuda, as perguntas frequentes, as novidades, o aviso legal e a app
   no telemóvel. Chegou a haver duas: a da base e uma que a nuvem escrevia por
   cima dela; a da nuvem esqueceu «IRS e dedução» e «Filtros comuns», e a
   página dos filtros comuns ficou sem porta nenhuma na app a sério.
   As secções são as do canvas de 2026-10 (M-Definicoes): Conta, Dinheiro e
   IRS, App. Secções seguidas com o mesmo título juntam-se numa só lista
   (seccoesVisiveis): a «App» é a 'aplicacao', a 'ajuda' e o 'sobre', e os
   ids ficam porque a nuvem pendura lá as linhas dela. As 'comunicacoes' não
   são uma secção da raiz: são as linhas da página «Comunicações»
   (vComunicacoes, KAN-583).
   Uma linha é {sec, ordem, page, label, icon, sub, cracha, se} — abre a
   subpágina page (ou, com ir em vez de page, o separador onde a coisa vive);
   sub pode ser uma função, lida a cada pintura; cracha (opcional) é uma
   função que devolve o número do crachá; se (opcional) é uma função que diz
   se a linha aparece agora —, {sec, ordem, page, label, linha}, uma linha
   desenhada à parte (o Tema, com o segmentado na própria raiz), ou {sec,
   ordem, html}, um cartão inteiro (html é uma função que pode devolver '').
   As que têm page ou ir são também a navegação lateral do computador
   (navDasDefinicoes). A versão do cartão Sobre é a VERSAO do avisos.js (a
   primeira entrada, que nunca se escreve à mão); ele só carrega depois da
   primeira pintura do arranque (index.html), e até lá fica um traço. As
   categorias, as etiquetas e o IRS eram três linhas e três páginas; são uma
   só (vCats), como no canvas. */
const DEF_SECCOES=[['conta','Conta'],['dinheiro','Dinheiro e IRS'],['aplicacao','App'],['ajuda','App'],['sobre','App']];
/* O resumo da linha «Categorias, etiquetas e IRS»: as categorias de
   pagamento (as que vão ao Anexo F) e as etiquetas.
   Recebe: nada.
   Devolve: o texto. */
function resumoDasCategorias(){
  const c=Object.keys(cats()).length,t=(db.settings.tags||[]).length;
  return c+(c===1?' categoria':' categorias')+' de pagamento · '+t+(t===1?' etiqueta':' etiquetas');
}
/* O resumo da linha «Valores por omissão»: os quatro números que mais se
   usam, como estão agora.
   Recebe: nada.
   Devolve: o texto. */
function resumoDosValores(){
  const s=db.settings,anos=Number(s.years)||1;
  return 'Aumento '+dec(s.growth||0)+'% · inflação '+dec(s.inflation||0)+'% · '+anos+(anos===1?' ano':' anos')+' · selo '+dec(s.stampPct??4)+'%';
}
/* O resumo da linha «Filtros comuns»: o primeiro pelo nome e quantos mais.
   Recebe: nada.
   Devolve: o texto. */
function resumoDosFiltros(){
  const fs=db.settings.filters||[];
  return fs.length?'«'+fs[0].name+'»'+(fs.length>1?' e mais '+(fs.length-1):''):'Um conjunto de escolhas, aplicado num toque';
}
/* Da secção Conta, a base só tem a porta das Comunicações, que aparece quando
   a nuvem pendura lá alguma coisa; o resto é da nuvem (o cartão do perfil e a
   Segurança, cloud/partilha.js). Os Grupos viveram aqui, e desde 2026-10-22 são uma aba
   das Casas (navegacao.js:AREAS), com o crachá deles na aba e na gaveta. */
const DEF_LINHAS=[
  {sec:'conta',ordem:30,page:'comunicacoes',label:'Comunicações',icon:'carta',sub:'Emails e notificações',se:()=>linhasDaSeccao('comunicacoes').length>0},
  {sec:'dinheiro',ordem:10,page:'cats',label:'Categorias, etiquetas e IRS',icon:'tag',sub:resumoDasCategorias},
  {sec:'dinheiro',ordem:30,page:'defaults',label:'Valores por omissão',icon:'trend',sub:resumoDosValores},
  {sec:'dinheiro',ordem:40,page:'filtros',label:'Filtros comuns',icon:'filter',sub:resumoDosFiltros},
  {sec:'aplicacao',ordem:10,page:'tema',label:'Tema',linha:linhaDoTema},
  {sec:'aplicacao',ordem:20,page:'dados',label:'Importar e cópias',icon:'down',sub:'Cópia de segurança, folha de cálculo, Splitwise'},
  {sec:'sobre',ordem:50,html:()=>card('Rendorium','',`<div class="stat"><span>Versão</span><b>${typeof VERSAO!=='undefined'?esc(VERSAO):'—'}</b></div>
    <div class="stat"><span>Imóveis · contratos</span><b>${db.properties.length} · ${db.contracts.length}</b></div>
    <div class="stat"><span>Inquilinos · proprietários</span><b>${db.tenants.length} · ${db.owners.length}</b></div>
    <div class="stat u-b-0"><span>Movimentos</span><b>${db.transactions.length}</b></div>`)},
];
/* Acrescenta uma linha à raiz das Definições. É a porta da nuvem (e de quem
   vier depois): a linha entra na secção dela, pela ordem, sem reescrever a
   página de ninguém.
   Recebe: l — uma linha (ver DEF_LINHAS): {sec, ordem, page|ir, label, icon,
   sub, cracha?, se?}, {sec, ordem, page, label, linha} ou {sec, ordem, html}.
   Devolve: nada. */
function linhaDefinicoes(l){DEF_LINHAS.push(l)}
/* As linhas de uma secção, pela ordem delas, sem as que dizem que não se
   mostram agora (o se).
   Recebe: id — o id da secção (de DEF_SECCOES).
   Devolve: array de linhas de DEF_LINHAS. */
function linhasDaSeccao(id){
  return DEF_LINHAS.filter(l=>l.sec===id&&(typeof l.se!=='function'||l.se())).sort((a,b)=>a.ordem-b.ordem);
}
/* As secções como se veem: as de DEF_SECCOES com o mesmo título seguidas
   juntam-se numa (a «App» do canvas é a aplicação, a ajuda e o sobre — os ids
   ficam, porque a nuvem pendura linhas na 'ajuda' e no 'sobre'), e uma sem
   linhas não aparece (sem a nuvem, a Conta fica vazia e some).
   Recebe: nada.
   Devolve: array de {titulo, linhas}. */
function seccoesVisiveis(){
  const out=[];
  DEF_SECCOES.forEach(([id,titulo])=>{
    const ls=linhasDaSeccao(id);if(!ls.length)return;
    const ult=out[out.length-1];
    if(ult&&ult.titulo===titulo)ult.linhas=ult.linhas.concat(ls);else out.push({titulo,linhas:ls});
  });
  return out;
}
/* A ação de uma linha que leva a algum lado: a subpágina (goSet), ou o
   separador onde a coisa vive (go).
   Recebe: l — a linha.
   Devolve: o texto da ação (para um data-click). */
function acaoDaLinha(l){return l.ir?`go('${jsq(l.ir)}')`:`goSet('${jsq(l.page)}')`}
/* Uma linha da raiz que abre uma página: o ícone num quadrado, o título e o
   resumo por baixo, o crachá quando há o que ver, e a seta (o canvas,
   M-Definicoes). É um botão de verdade, numa lista com divisórias.
   Recebe: l — {page|ir, label, icon, sub (texto ou função), cracha (função, opcional)}.
   Devolve: o HTML (texto) da linha. */
function linhaDaRaiz(l){
  const sub=typeof l.sub==='function'?l.sub():l.sub,n=typeof l.cracha==='function'?Number(l.cracha())||0:0;
  return `<button type="button" class="linha def-linha" data-toca="ecra" data-click="${acaoDaLinha(l)}">
    <span class="ic">${ic(l.icon||'dots',20)}</span>
    <span class="txt"><b class="u-d-block">${esc(l.label)}</b>${sub?`<span class="small">${esc(sub)}</span>`:''}</span>
    ${n?`<span class="badge def-cracha">${n}</span>`:''}<span class="seta">${ic('chevR',20)}</span></button>`;
}
/* Uma linha solta, num cartão só dela, que abre uma subpágina das Definições
   — para as páginas que listam outras (o aviso legal: os termos e a
   política, cloud/ajuda.js:vLegal). O mesmo desenho das linhas da raiz.
   Recebe: title — o título da linha; sub — a linha pequena por baixo; icon — o
   nome do ícone (para ic); page — a chave da subpágina a abrir com goSet.
   Devolve: o HTML (texto) do cartão com a linha. */
function navRow(title,sub,icon,page){return `<div class="card def-lista">${linhaDaRaiz({page,label:title,sub,icon})}</div>`}
/* A linha do Tema, na própria raiz (o canvas): o automático, o claro e o
   escuro num segmentado, que grava ao tocar e vale só neste aparelho; por
   cima, o que o automático está a resolver agora, e o toque leva à página do
   Tema, que explica o que fazer quando o browser não passa a preferência do
   sistema (vTema). No Samsung Internet em automático, por baixo, a nota de
   onde se muda (notaDoSamsung), ligada ao segmentado por aria-describedby.
   Recebe: nada.
   Devolve: o HTML (texto) da linha. */
function linhaDoTema(){
  const t=db.settings.theme||'auto';
  const sub=t==='auto'?'O sistema está em '+(mq().matches?'escuro':'claro'):'Vale só neste aparelho';
  const op=[['auto','Automático'],['light','Claro'],['dark','Escuro']];
  const nota=notaDoSamsung(t);
  return `<div class="def-tema">
    <button type="button" class="def-tema-cab" data-toca="ecra" data-click="goSet('tema')"><b class="u-d-block">Tema</b><span class="small">${esc(sub)}</span><span class="seta">${ic('chevR',18)}</span></button>
    <div class="segm" role="radiogroup" aria-label="Tema"${nota?' aria-describedby="defTemaSamsung"':''}>${op.map(([v,r])=>`<button type="button" id="defTema_${v}" role="radio" aria-checked="${t===v}" class="${t===v?'on':''}" data-toca="dados" data-click="temaEscolher('${jsq(v)}')">${r}</button>`).join('')}</div>${nota}</div>`;
}
/* A app está a correr no Samsung Internet? O UA dele diz «SamsungBrowser»
   (no telemóvel e no DeX); o WebView da app Android não, e lá o
   escurecimento à força já vem desligado.
   Recebe: nada (lê o navigator.userAgent).
   Devolve: verdadeiro no Samsung Internet. */
function eSamsungInternet(){
  try{return /\bSamsungBrowser\//.test(String(navigator.userAgent||''))}catch(e){return false}
}
/* A nota do Samsung Internet na linha do Tema. Com o telemóvel em escuro, o
   browser da Samsung responde à página que está em claro e escurece-a à força
   (o «modo escuro» dele, que não olha ao color-scheme): com o tema em
   Automático a app aparece clara, ou num escuro que não é o dela. Só lá e só
   em Automático — no Claro e no Escuro a escolha já não depende do browser.
   Recebe: t — o tema escolhido ('auto', 'light' ou 'dark').
   Devolve: o HTML (texto) da nota, ou '' fora desse caso. */
function notaDoSamsung(t){
  if(t!=='auto'||!eSamsungInternet())return '';
  return `<p class="def-tema-samsung" id="defTemaSamsung">O Samsung Internet escurece as páginas à força e a app pode aparecer clara. Em <b>Samsung Internet → Definições → Labs → Usar o tema escuro do site</b>, a app passa a seguir o telemóvel; ou escolhe <b>Escuro</b> aqui.</p>`;
}
/* Escolhe o tema no segmentado da raiz. O setTheme repinta a vista, e o
   botão onde estava o foco era destruído: quem usa o teclado ou o leitor de
   ecrã ficava no body. O foco volta ao botão escolhido, como nos segmentados
   das categorias e dos grupos.
   Recebe: v — 'auto', 'light' ou 'dark'.
   Devolve: nada — grava o tema, repinta e devolve o foco. */
function temaEscolher(v){
  if(v!=='auto'&&v!=='light'&&v!=='dark')return;
  setTheme(v);
  const b=document.getElementById('defTema_'+v);
  if(b)try{b.focus({preventScroll:true})}catch(e){}
}
/* As linhas de uma secção desenhadas: as que são linhas numa lista com
   divisórias, e um cartão inteiro de uma linha {html} (o perfil, o Sobre, a
   app no telemóvel) à parte, entre as listas.
   Recebe: linhas — de DEF_LINHAS, pela ordem (linhasDaSeccao).
   Devolve: array de HTML (texto), vazio sem nada à vista. */
function partesDasLinhas(linhas){
  const partes=[];let lista=[];
  const fecha=()=>{if(lista.length)partes.push(`<div class="card def-lista">${lista.join('')}</div>`);lista=[]};
  linhas.forEach(l=>{
    if(l.html){const h=l.html();if(h){fecha();partes.push(h)}return}
    lista.push(l.linha?l.linha():linhaDaRaiz(l));
  });
  fecha();
  return partes;
}
/* A página «Comunicações» (KAN-583): tudo o que a app manda à pessoa, os
   emails que se desligam, os que chegam sempre e as notificações. As linhas
   são da nuvem (avisos-email.js, novidades.js e push.js, na 'comunicacoes').
   Recebe: nada.
   Devolve: o HTML (texto) da subpágina, sem o Voltar. */
function vComunicacoes(){return partesDasLinhas(linhasDaSeccao('comunicacoes')).join('')}
/* A raiz das Definições (o canvas de 2026-10, M-Definicoes): Conta, Dinheiro
   e IRS, App, cada secção com o rótulo e as linhas (partesDasLinhas). No fim, com sessão, «Terminar
   sessão». No computador as secções correm em duas colunas.
   Recebe: nada.
   Devolve: o HTML (texto). */
function raizDasDefinicoes(){
  const secs=seccoesVisiveis().map(s=>{
    const partes=partesDasLinhas(s.linhas);
    return partes.length?`<section class="def-sec"><h2 class="def-sec-tit">${esc(s.titulo)}</h2>${partes.join('')}</section>`:'';
  }).join('');
  const sair=typeof window!=='undefined'&&window.CW&&CW.user&&typeof CW.logout==='function'
    ?`<button type="button" class="btn def-sair" data-toca="camada" data-click="CW.logout()">Terminar sessão</button>`:'';
  return `<div class="def-raiz">${secs}${sair}</div>`;
}
/* A página das Definições aberta, para a navegação lateral a acender: o IRS
   e as etiquetas são a página das categorias; os termos e a política vivem
   no aviso legal.
   Recebe: nada (lê setPage).
   Devolve: a chave da página (texto). */
function paginaDasDefinicoes(){
  if(setPage==='irs'||setPage==='tags')return 'cats';
  if(setPage==='termos'||setPage==='privacidade')return 'legal';
  return setPage||'';
}
/* A navegação lateral das Definições, no computador (o canvas, D-DefCategorias):
   as mesmas secções e linhas da raiz, só as que abrem uma página, com a aberta
   acesa. A Ajuda fica de fora: tem porta própria na barra lateral.
   Recebe: nada.
   Devolve: o HTML (texto) do <nav>. */
function navDasDefinicoes(){
  const atual=paginaDasDefinicoes();
  const grupos=seccoesVisiveis().map(s=>{
    const itens=s.linhas.filter(l=>(l.page||l.ir)&&l.page!=='ajuda').map(l=>{
      const on=!!l.page&&l.page===atual,n=typeof l.cracha==='function'?Number(l.cracha())||0:0;
      return `<button type="button" class="def-nav-item${on?' on':''}"${on?' aria-current="page"':''} data-toca="ecra" data-click="${acaoDaLinha(l)}"><span>${esc(l.label)}</span>${n?`<span class="badge def-cracha">${n}</span>`:''}</button>`;
    }).join('');
    return itens?`<p class="lbl">${esc(s.titulo)}</p>${itens}`:'';
  }).join('');
  return `<nav class="def-nav" aria-label="Definições">${grupos}</nav>`;
}
/* A subpágina do Tema: claro, escuro ou o do telemóvel. O subtítulo do
   automático diz o que ele está a resolver agora — sem isso, um browser que
   não passa a preferência do sistema parece um erro da app —, e quando o
   browser diz «claro» explica onde se muda no da Samsung. Vale só neste
   aparelho. Viveu na nuvem, e é da base: o tema não precisa de conta.
   Recebe: nada.
   Devolve: o HTML (texto) da subpágina, sem o Voltar. */
function vTema() {
  var t = db.settings.theme;
  return card('Tema', 'Como a app se apresenta',
    '<div class="seg c3">' +
    // o subtítulo do automático diz o que ele está a resolver agora: sem
    // isso, um browser que não passa a preferência do sistema parece um
    // erro da app
    [['auto', 'auto', 'Automático', 'agora: ' + (mq().matches ? 'escuro' : 'claro')],
      ['light', 'sun', 'Claro', ''], ['dark', 'moon', 'Escuro', '']]
      .map(function (o) {
        return '<button type="button" class="opt ' + (t === o[0] ? 'on' : '') + '" data-toca="dados" data-click="setTheme(\'' + o[0] + '\')">' +
          '<span class="ic">' + ic(o[1], 18) + '</span><b>' + o[2] + '</b>' +
          (o[3] ? '<small>' + o[3] + '</small>' : '') + '</button>';
      }).join('') + '</div>' +
    '<div class="hint u-mt-11px">Vale só neste aparelho.</div>' +
    (t === 'auto' && !mq().matches
      ? '<div class="hint u-mt-9px">O automático segue o que o browser diz preferir, e este está a dizer <b>claro</b>. ' +
        'Se tens o aparelho em escuro, é o browser que não está a passar a preferência. No browser da Samsung há duas opções, ' +
        'e o modo escuro sozinho pode não chegar: <b>Definições → Visualização e deslocamento de página → Modo escuro</b>, e ' +
        '<b>Definições → Labs → Usar o tema escuro do site</b>. Se mesmo assim ficar em claro, escolhe <b>Escuro</b> aqui — ' +
        'essa opção não depende do browser e funciona sempre.</div>'
      : ''));
}
/* Os títulos e os subtítulos das subpáginas da base, como o canvas de 2026-10
   as chama — o cabeçalho lê-os de SUBPAGE (vistas.js:render). As categorias,
   as etiquetas e o IRS são uma página só; o 'irs' guarda o nome dele, porque é
   por ele que a página do IRS manda cá (fisco.js). */
Object.assign(SUBPAGE,{
  cats:{label:'Categorias, etiquetas e IRS',sub:'Como arrumas os movimentos e em que coluna do Anexo F cai cada despesa'},
  tags:{label:'Categorias, etiquetas e IRS',sub:'Como arrumas os movimentos e em que coluna do Anexo F cai cada despesa'},
  defaults:{label:'Valores por omissão',sub:'Quando um contrato ou uma hipoteca não diz outra coisa'},
  dados:{label:'Importar e cópias',sub:'Os teus dados à mão: uma cópia, a folha de cálculo dos movimentos e as despesas do Splitwise'},
  comunicacoes:{label:'Comunicações',sub:'O que a app te manda: emails e notificações'},
  calendario:{label:'Calendário do telemóvel',sub:'As tarefas, as visitas e os planeados no calendário do telemóvel, sempre atualizados'}});

/* ---- o calendário do telemóvel (KAN-227) ----
   Uma ligação secreta da conta que o calendário do telemóvel (o Google
   Calendar, o da Samsung, o do iPhone) segue sozinho, com as tarefas por
   cumprir com dia (a escolha do Martinho de 2026-12-07: a subscrição, e não
   uma cópia de cada tarefa). O servidor gera o iCalendar
   (worker/src/lib/calendario-ics.js) e guarda só o hash do segredo
   (worker/src/rotas/calendario.js): o endereço inteiro só existe na resposta
   de quem a cria ou troca. Este aparelho guarda-o (CAL_LIG_LS, por conta),
   para se poder copiar outra vez aqui; noutro aparelho, ou depois de a trocar
   noutro sítio, a página diz que está ativa e oferece trocá-la.

   A linha vive na secção Conta das Definições, com sessão e com os Imóveis
   ligados (é lá que vivem as tarefas); a subpágina («calendario») tem o
   cartão da ligação (criar, copiar, abrir no calendário com o webcal:// só
   no iPhone, no iPad e no Mac — calLigSubscreveAqui —, trocar e remover,
   com a frase de que quem a tiver vê o que ela leva), o do que ela leva
   (KAN-240: as tarefas, as visitas marcadas e os planeados, cada um com o
   seu interruptor; mudar não troca a ligação, e uma ligação que já existia
   continua só com as tarefas até se escolher mais) e o de como a juntar ao
   calendário. */

/* onde este aparelho guarda o endereço da ligação, por conta:
   'gi_cal_ligacao:<conta>' → {endereco, criadaEm} */
const CAL_LIG_LS='gi_cal_ligacao:';
/* o estado da ligação, pedido ao servidor (calLigLer): de que conta é; o que
   ele disse ({ativa, criadaEm, lidaEm, leva}, ou null por saber); se está a
   pedir; se o último pedido falhou; e se há uma criação, troca, remoção ou
   mudança do que leva a meio */
let calLig={de:'',estado:null,aPedir:false,falhou:false,ocupado:false};

/* A conta com sessão.
   Devolve: o id (texto), ou '' sem sessão (ou sem a nuvem). */
function calLigConta(){return typeof window!=='undefined'&&window.CW&&CW.user&&CW.user.id?String(CW.user.id):''}
/* A linha e a subpágina aparecem? Com sessão e com os Imóveis ligados.
   Devolve: true ou false. */
function calLigVisivel(){return !!calLigConta()&&servicoLigado('properties')}
/* O endereço que este aparelho guardou para a ligação de agora: só vale se
   for da mesma criação que o servidor diz (a criadaEm igual) — uma ligação
   trocada noutro aparelho deixa o de cá sem valor.
   Recebe: nada.
   Devolve: o endereço (texto: https, ou http num servidor local), ou ''. */
function calLigGuardado(){
  const uid=calLigConta(),e=calLig.estado;if(!uid||!e||!e.ativa)return '';
  try{const g=JSON.parse(localStorage.getItem(CAL_LIG_LS+uid)||'null');
    return g&&g.criadaEm===e.criadaEm&&/^https?:\/\/[^\s]+\/api\/calendario\/[a-f0-9]{64}\/tarefas\.ics$/.test(String(g.endereco))?String(g.endereco):''}catch(x){return ''}
}
/* Guarda (ou esquece) o endereço da ligação neste aparelho.
   Recebe: endereco — o endereço ('' para esquecer); criadaEm — o instante da criação.
   Devolve: nada. */
function calLigGuardar(endereco,criadaEm){
  const uid=calLigConta();if(!uid)return;
  try{if(endereco)localStorage.setItem(CAL_LIG_LS+uid,JSON.stringify({endereco:endereco,criadaEm:criadaEm}));
    else localStorage.removeItem(CAL_LIG_LS+uid)}catch(x){}
}
/* O endereço para o calendário do telemóvel abrir a subscrição: o mesmo, com
   webcal:// no lugar do https:// (ou do http:// de um servidor local; o
   iPhone e alguns calendários abrem-no e perguntam se se quer subscrever).
   Recebe: endereco — o https.
   Devolve: o webcal (texto). */
function calLigWebcal(endereco){return String(endereco||'').replace(/^https?:\/\//,'webcal://')}
/* O webcal:// subscreve neste aparelho? Só no iPhone, no iPad e no Mac, onde
   o Calendário da Apple o abre e pergunta se se quer subscrever (o iPad
   recente diz-se Macintosh). No Android ninguém o abre por omissão: a app
   do Google Calendar não junta calendários por ligação, o Samsung Internet
   não tem a quem o passar (ou dá-o a uma app que o importa de uma vez, sem
   seguir) e, na APK, o endereço é do próprio domínio da app e a WebView
   tenta abri-lo ela mesma, que dá a página de erro (MainActivity:
   shouldOverrideUrlLoading só manda para fora os de outros anfitriões). No
   Windows e no Linux também não se sabe quem o apanha. Lá fica o «Copiar» e
   o caminho do calendar.google.com (KAN-227).
   Recebe: ua (opcional) — o user agent; por omissão o deste browser.
   Devolve: true ou false. */
function calLigSubscreveAqui(ua){
  const u=String(ua!=null?ua:(typeof navigator!=='undefined'&&navigator.userAgent)||'');
  return /iPhone|iPad|iPod|Macintosh/.test(u)&&!/Android/i.test(u);
}
/* Está-se na subpágina da ligação?
   Devolve: true ou false. */
function calLigNaPagina(){return typeof tab!=='undefined'&&tab==='settings'&&typeof setPage!=='undefined'&&setPage==='calendario'}
/* Repinta a subpágina, se é lá que se está.
   Devolve: nada. */
function calLigRepintar(){if(calLigNaPagina()&&typeof render==='function')try{render()}catch(e){}}
/* Segue a sessão: outra conta esquece o estado da de antes; na subpágina, um
   estado por saber pede-se uma vez (depois de uma falha, só o botão pede). A
   raiz das Definições não pede nada: a linha diz «Ligado» quando a subpágina
   já o soube nesta sessão.
   Devolve: nada. */
function calLigSincronizar(){
  const uid=calLigConta();
  if(calLig.de!==uid)calLig={de:uid,estado:null,aPedir:false,falhou:false,ocupado:false};
  if(uid&&calLigNaPagina()&&!calLig.estado&&!calLig.aPedir&&!calLig.falhou)calLigLer();
}
/* Pede o estado da ligação ao servidor (GET /api/conta/calendario) e repinta.
   Devolve: a promessa do pedido, ou null quando não pede. */
function calLigLer(){
  const uid=calLigConta();
  if(!uid||calLig.aPedir||typeof api!=='function')return null;
  calLig.aPedir=true;calLig.falhou=false;
  let p;try{p=Promise.resolve(api('GET','/api/conta/calendario'))}catch(e){p=Promise.reject(e)}
  return p.then(r=>{
    calLig.aPedir=false;
    if(calLigConta()!==uid)return;
    if(r&&typeof r.ativa==='boolean')calLig.estado={ativa:r.ativa,criadaEm:r.criadaEm||null,lidaEm:r.lidaEm||null,leva:calLigLeva(r.leva)};else calLig.falhou=true;
    calLigRepintar();
  },()=>{calLig.aPedir=false;if(calLigConta()===uid)calLig.falhou=true;calLigRepintar()});
}
/* Cria a ligação, ou troca-a por outra (POST /api/conta/calendario): guarda o
   endereço novo neste aparelho e repinta, com ele à vista.
   Recebe: trocar — true quando já havia uma (muda só o aviso).
   Devolve: a promessa do pedido, ou null quando não pede. */
function calLigPedirNova(trocar){
  const uid=calLigConta();
  if(!uid||calLig.ocupado||typeof api!=='function')return null;
  calLig.ocupado=true;calLigRepintar();
  let p;try{p=Promise.resolve(api('POST','/api/conta/calendario'))}catch(e){p=Promise.reject(e)}
  return p.then(r=>{
    calLig.ocupado=false;
    if(calLigConta()!==uid)return;
    if(r&&r.endereco){
      calLig.estado={ativa:true,criadaEm:r.criadaEm||null,lidaEm:null,leva:calLigLeva(r.leva)};
      calLigGuardar(r.endereco,r.criadaEm||null);
      toast(trocar?'Ligação trocada. A de antes deixou de funcionar.':'Ligação criada. Junta-a ao calendário do telemóvel.');
    }else avisoComAjuda('Não deu para criar a ligação. Tenta outra vez.','calendario-ligacao');
    calLigRepintar();
  },e=>{calLig.ocupado=false;avisoComAjuda((e&&e.message)||'Não deu para criar a ligação. Tenta outra vez.','calendario-ligacao',{erro:e});calLigRepintar()});
}
/* «Criar a ligação».
   Devolve: nada. */
function calLigCriar(){calLigPedirNova(false)}
/* «Trocar a ligação»: pergunta antes, porque os calendários que seguem a de
   agora deixam de receber as tarefas.
   Devolve: nada. */
function calLigTrocar(){
  confirmModal('Trocar a ligação','A ligação de agora deixa de funcionar: os calendários que a seguem deixam de receber o que ela leva até lhes juntares a nova. A nova leva o mesmo.',()=>calLigPedirNova(true));
}
/* «Remover a ligação»: pergunta antes, e depois nenhum calendário a lê mais
   (DELETE /api/conta/calendario).
   Devolve: nada. */
function calLigRemover(){
  confirmModal('Remover a ligação','A ligação deixa de funcionar e o que ela leva deixa de chegar aos calendários que a seguem. Podes criar outra quando quiseres.',()=>{
    const uid=calLigConta();
    if(!uid||calLig.ocupado||typeof api!=='function')return;
    calLig.ocupado=true;calLigRepintar();
    let p;try{p=Promise.resolve(api('DELETE','/api/conta/calendario'))}catch(e){p=Promise.reject(e)}
    p.then(()=>{calLig.ocupado=false;if(calLigConta()!==uid)return;
      calLig.estado={ativa:false,criadaEm:null,lidaEm:null,leva:null};calLigGuardar('');toast('Ligação removida.');calLigRepintar()},
    e=>{calLig.ocupado=false;avisoComAjuda((e&&e.message)||'Não deu para remover a ligação. Tenta outra vez.','calendario-ligacao',{erro:e});calLigRepintar()});
  });
}
/* O que a ligação pode levar, pela ordem do servidor
   (worker/src/lib/calendario-ics.js:ESCOLHAS), com o serviço de que cada um
   precisa ligado nesta conta, o nome no interruptor, o nome com o artigo
   (o resumo da linha), a frase de baixo e o pedaço da frase de quem a vê. */
const CAL_LEVA=[
  {id:'tarefas',servico:'properties',nome:'Tarefas',curto:'as tarefas',sub:'As por cumprir com dia: o nome, o imóvel ou o contrato, o dia e a hora',quem:'as tuas tarefas por cumprir com dia (o nome da tarefa, o imóvel ou o contrato, o dia e a hora)'},
  {id:'visitas',servico:'visits',nome:'Visitas',curto:'as visitas',sub:'As marcadas: «Visita», o imóvel, o dia e a hora',quem:'as visitas marcadas (o imóvel, o dia e a hora)'},
  {id:'planeados',servico:'recurring',nome:'Planeados',curto:'os planeados',sub:'O que é (renda, IMI, condomínio…) e o imóvel, no dia em que vence',quem:'os planeados (o que é, como renda ou IMI, e o imóvel, no dia em que vence)'}];
/* A escolha que o servidor mandou, lida com cuidado: só os nomes que
   existem, pela ordem de CAL_LEVA. Sem a escolha (um servidor de antes
   dela), só as tarefas, que era o que a ligação levava.
   Recebe: v — a lista do servidor (qualquer valor).
   Devolve: array de ids. */
function calLigLeva(v){return Array.isArray(v)?CAL_LEVA.map(x=>x.id).filter(id=>v.indexOf(id)>-1):['tarefas']}
/* O que a ligação leva e esta conta vê na app: a escolha, sem o que é de um
   serviço desligado (o servidor também o deixa de fora). Sem a ligação, o
   que uma nova levaria: tudo (rotas/calendario.js, o POST; KAN-227).
   Devolve: os itens de CAL_LEVA (array). */
function calLigLevaVisivel(){
  const e=calLig.de===calLigConta()?calLig.estado:null,l=e&&e.ativa?calLigLeva(e.leva):CAL_LEVA.map(x=>x.id);
  return CAL_LEVA.filter(x=>l.indexOf(x.id)>-1&&servicoLigado(x.servico));
}
/* Uma lista em português: «a», «a e b», «a, b e c».
   Recebe: l — os textos.
   Devolve: o texto. */
function calLigLista(l){return l.length<2?(l[0]||''):l.slice(0,-1).join(', ')+' e '+l[l.length-1]}
/* Liga ou desliga um dos que a ligação leva (PUT /api/conta/calendario): o
   interruptor muda logo; se o servidor recusar, volta ao que era e diz porquê.
   A ligação não muda: os calendários que a seguem recebem o novo na
   leitura seguinte.
   Recebe: id — 'tarefas', 'visitas' ou 'planeados'.
   Devolve: a promessa do pedido, ou null quando não pede. */
function calLigEscolher(id){
  const uid=calLigConta(),e=calLig.estado;
  if(!uid||!e||!e.ativa||calLig.ocupado||typeof api!=='function'||!CAL_LEVA.some(x=>x.id===id))return null;
  const el=typeof document!=='undefined'?document.getElementById('calLeva_'+id):null;
  const antes=calLigLeva(e.leva),on=el&&typeof el.checked==='boolean'?el.checked:antes.indexOf(id)<0;
  const nova=CAL_LEVA.map(x=>x.id).filter(x=>x===id?on:antes.indexOf(x)>-1);
  e.leva=nova;calLig.ocupado=true;calLigRepintar();
  let p;try{p=Promise.resolve(api('PUT','/api/conta/calendario',{leva:nova}))}catch(x){p=Promise.reject(x)}
  return p.then(r=>{
    calLig.ocupado=false;
    if(calLigConta()!==uid)return;
    if(r&&Array.isArray(r.leva))e.leva=calLigLeva(r.leva);
    calLigRepintar();
  },x=>{calLig.ocupado=false;if(calLigConta()!==uid)return;
    e.leva=antes;avisoComAjuda((x&&x.message)||'Não deu para mudar o que a ligação leva. Tenta outra vez.','calendario-ligacao',{erro:x});calLigRepintar()});
}
/* «Copiar»: o endereço https para a área de transferência (é o que o Google
   Calendar pede em «A partir do URL»).
   Devolve: nada. */
function calLigCopiar(){
  const e=calLigGuardado();if(!e)return;
  const feito=()=>toast('Ligação copiada.'),falhou=()=>{
    const i=document.getElementById('calLigEnd');if(i)try{i.focus();i.select()}catch(x){}
    toast('Não deu para copiar: a ligação ficou selecionada, copia-a tu.')};
  try{if(navigator.clipboard&&navigator.clipboard.writeText)return void navigator.clipboard.writeText(e).then(feito,falhou)}catch(x){}
  falhou();
}
/* Um instante como se diz na página: «hoje às 10:05», «ontem às 10:05» ou
   «a 3/12 às 10:05».
   Recebe: ms — o instante.
   Devolve: o texto, ou '' sem instante. */
function calLigQuando(ms){
  const n=Number(ms);if(!(n>0))return '';
  const d=new Date(n),h=new Date(),ontem=new Date(h.getFullYear(),h.getMonth(),h.getDate()-1);
  const dois=x=>String(x).padStart(2,'0'),hora=dois(d.getHours())+':'+dois(d.getMinutes());
  const mesmo=(a,b)=>a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
  if(mesmo(d,h))return 'hoje às '+hora;
  if(mesmo(d,ontem))return 'ontem às '+hora;
  return 'a '+d.getDate()+'/'+(d.getMonth()+1)+(d.getFullYear()!==h.getFullYear()?'/'+d.getFullYear():'')+' às '+hora;
}
/* O resumo da linha nas Definições.
   Devolve: o texto. */
function calLigResumo(){
  const e=calLig.de===calLigConta()?calLig.estado:null;
  if(!(e&&e.ativa))return 'As tarefas, as visitas e os planeados no calendário do telemóvel';
  const l=calLigLevaVisivel().map(x=>x.curto);
  return l.length?'Ligado: '+calLigLista(l)+' seguem para o calendário':'Ligado, sem nada escolhido para o calendário';
}
/* A subpágina da ligação: o cartão da ligação, no estado em que está (a
   ler, falhou, sem ligação, com ela e o endereço deste aparelho, ou com ela
   criada noutro sítio), o do que ela leva (com a ligação ativa: um
   interruptor por cada um de CAL_LEVA cujo serviço está ligado,
   calLigEscolher) e o de como a juntar ao calendário. A frase de
   privacidade vai sempre e diz o que a ligação leva (calLigLevaVisivel), e
   que nunca vão as notas, os valores nem os nomes das pessoas.
   Recebe: nada.
   Devolve: o HTML (texto) da subpágina, sem o Voltar. */
function vCalLigacao(){
  calLigSincronizar();
  const e=calLig.estado,ocupado=calLig.ocupado,end=calLigGuardado(),apple=calLigSubscreveAqui();
  const vai=calLigLevaVisivel();
  const priv=`<p class="small">${vai.length?'Quem tiver a ligação vê '+esc(calLigLista(vai.map(x=>x.quem)))+'.':'Por agora a ligação não leva nada.'} As notas nunca vão. Os valores e os nomes dos inquilinos ou de quem visita também não. Não a partilhes; se a partilhaste por engano, troca-a.</p>`;
  const ocup=ocupado?' aria-busy="true" aria-disabled="true"':'';
  let corpo;
  if(!e&&calLig.falhou&&!calLig.aPedir)corpo=`<p class="small cal-lig-falhou">Não deu para ver se tens a ligação.</p>
    <div class="def-botoes"><button type="button" class="btn" data-toca="dados" data-click="calLigLer()">Tentar outra vez</button></div>`;
  else if(!e)corpo=`<p class="small">A ver se já tens a ligação…</p>`;
  else if(!e.ativa){
    // uma ligação nova leva tudo o que a conta vê (calLigLevaVisivel); o particípio concorda com «os planeados»
    const fem=vai.every(x=>x.curto.indexOf('as ')===0);
    corpo=`<p class="small">Ainda não tens a ligação. Cria-a e junta-a ao calendário do telemóvel: ${esc(calLigLista(vai.map(x=>x.curto))||'as tarefas')} aparecem lá e mantêm-se ${fem?'atualizadas':'atualizados'}. Depois escolhes o que vai.</p>
    <div class="def-botoes"><button type="button" class="btn primary" id="calLigCriar"${ocup} data-toca="dados" data-click="calLigCriar()">${ic('cal',18)} Criar a ligação</button></div>`;
  }
  else{
    // o que mudou depois da última leitura só chega ao calendário na seguinte (o Google lê quando quer: KAN-227)
    const lida=e.lidaEm?'Um calendário leu-a pela última vez '+calLigQuando(e.lidaEm)+'; o que mudou depois disso chega lá na leitura seguinte.':'Ainda nenhum calendário a leu.';
    const quando=e.criadaEm?'Criada '+calLigQuando(e.criadaEm)+'. ':'';
    corpo=(end?`<div class="form"><label>A ligação<input id="calLigEnd" class="cal-lig-end" readonly value="${esc(end)}" aria-describedby="calLigEstado"></label></div>
      <div class="def-botoes"><button type="button" class="btn primary"${ocup} data-toca="nada" data-click="calLigCopiar()">Copiar</button>
        ${apple?`<a class="btn" href="${esc(calLigWebcal(end))}">${ic('cal',18)} Abrir no calendário</a>`:''}</div>`
      :`<p class="small">A ligação está ativa. Por segurança, só aparece no aparelho onde a criaste; para a juntar a outro calendário a partir daqui, troca-a (a de antes deixa de funcionar).</p>`)
      +`<p class="small cal-lig-estado" id="calLigEstado"><b class="cal-lig-ativa">Ativa.</b> ${esc(quando+lida)}</p>
      <div class="def-botoes"><button type="button" class="btn"${ocup} data-toca="dados" data-click="calLigTrocar()">Trocar a ligação</button>
        <button type="button" class="btn ghost"${ocup} data-toca="dados" data-risco="destroi" data-click="calLigRemover()">Remover a ligação</button></div>`;
  }
  const ligacao=`<section class="card def-bloco cal-lig"><h3>A ligação do calendário</h3>${corpo}${priv}</section>`;
  /* o que leva, só com a ligação ativa (a escolha guarda-se com ela): um
     interruptor por cada um cujo serviço está ligado nesta conta */
  const leva=e&&e.ativa?calLigLeva(e.leva):[];
  const opcoes=e&&e.ativa?CAL_LEVA.filter(x=>servicoLigado(x.servico)):[];
  const escolha=opcoes.length?`<section class="card def-bloco cal-leva"><h3>O que vai para o calendário</h3>
    ${opcoes.map(x=>`<label class="check"><span class="ct-sw-txt"><b>${esc(x.nome)}</b><span class="small">${esc(x.sub)}</span></span><input type="checkbox" role="switch" id="calLeva_${x.id}"${leva.indexOf(x.id)>-1?' checked':''}${ocupado?' disabled':''} data-change="calLigEscolher('${jsq(x.id)}')"></label>`).join('')}
    <p class="small">Mudar isto não troca a ligação: o calendário recebe o que escolheres na leitura seguinte.</p></section>`:'';
  const como=`<section class="card def-bloco"><h3>Como a juntar ao calendário</h3>
    ${apple?`<p class="small"><b>No iPhone, no iPad ou no Mac:</b> toca em «Abrir no calendário» e confirma a subscrição.</p>`:''}
    <p class="small"><b>No Android ou no computador, com o Google Calendar:</b> a app não junta calendários por ligação. Toca em «Copiar», abre calendar.google.com no browser (na versão para computador), e em «Outros calendários», no +, escolhe «A partir do URL» e cola a ligação. Fica no telemóvel, também no calendário da Samsung com a conta Google ligada.</p>
    <p class="small">O calendário lê a ligação de tempos a tempos, e o Google às vezes só ao fim de horas, até um dia: o que for novo ou mudar pode demorar a aparecer lá. Na app, o Calendário mostra-o logo.</p></section>`;
  return ligacao+escolha+como;
}
linhaDefinicoes({sec:'conta',ordem:40,page:'calendario',label:'Calendário do telemóvel',icon:'cal',sub:calLigResumo,se:calLigVisivel});
/* Vista principal das Definições: com setPage preenchido devolve a subpágina
   respetiva (com a cabeça das subpáginas: o Voltar no telemóvel, a navegação
   lateral no computador — backRow); sem ele, a raiz (raizDasDefinicoes). A
   nuvem embrulha esta função só para as subpáginas dela (cloud/partilha.js,
   cloud/novidades.js). O IRS e as etiquetas são a página das categorias
   (vCats) — o 'irs' abre-a nos pagamentos, que é onde está a coluna do
   Anexo F; os caminhos que a app ensina (fisco.js) continuam a abrir. A
   subpágina antiga dos Grupos já não tem porta (são uma aba das Casas, e o
   goSet('groups') leva lá — navegacao.js:goSet, cloud/nucleo.js:goSet e
   restorePage): quem lá chegar por outro caminho velho vê na mesma os
   grupos, com o Voltar das subpáginas, em vez da raiz sem explicação.
   Recebe: nada (lê setPage).
   Devolve: o HTML (texto) da raiz ou da subpágina ativa. */
function vSettings(){
  if(setPage==='tema')return backRow+vTema();
  if(setPage==='defaults')return backRow+vDefaults();
  if(setPage==='cats'||setPage==='tags')return backRow+vCats();
  if(setPage==='irs')return backRow+vCats('cats');
  if(setPage==='groups')return backRow+vGrupos();
  if(setPage==='filtros')return backRow+vFiltrosComuns();
  if(setPage==='dados')return backRow+vImport();
  if(setPage==='calendario')return backRow+vCalLigacao();
  if(setPage==='comunicacoes')return backRow+vComunicacoes();
  return raizDasDefinicoes();
}
/* cada árvore serve um grupo de tipos: receitas (rendas, dívidas recebidas) ou pagamentos (despesas, prestações, dívidas pagas)
   Recebe: tk — a árvore ('cats' ou 'catsIn').
   Devolve: os movimentos cujo tipo usa essa árvore (array). */
const treeTx=tk=>db.transactions.filter(t=>treeKey(t.kind)===tk);
/* O que leva o nome de uma categoria desta árvore e muda com ele: os movimentos
   (treeTx) e o tx de cada planeado e de cada modelo — um planeado com o nome antigo
   fazia nascer as rendas confirmadas numa categoria que a árvore já não tem (N005).
   Recebe: tk — a árvore ('cats' ou 'catsIn').
   Devolve: array de movimentos e de tx de moldes (os próprios objetos, para mudar). */
const txEMoldesDaArvore=tk=>treeTx(tk).concat((db.recurring||[]).concat(db.templates||[])
  .map(x=>x&&x.tx).filter(x=>x&&typeof x==='object'&&treeKey(x.kind)===tk));
/* A árvore de categorias à vista na página das categorias: os pagamentos
   ('cats', a que vai ao Anexo F, e a primeira — o canvas) ou as receitas
   ('catsIn'). Vive enquanto a app está aberta. */
let defArvore='cats';
/* As categorias com as subcategorias abertas, por 'árvore|categoria': abrir
   uma não repinta a página (defCatAbrir), e um render a seguir lembra-se. */
const defCatAbertas={};
/* Troca a árvore à vista (o segmentado Pagamentos/Receitas). Muda só o que se
   vê: repinta, e o foco volta ao segmentado. Vindo do 'irs' ou das
   'etiquetas', a página passa a ser a das categorias, para o título dizer a
   mesma coisa que o resto.
   Recebe: tk — 'cats' ou 'catsIn'.
   Devolve: nada — repinta a vista. */
function defArvoreEscolher(tk){
  if(tk!=='cats'&&tk!=='catsIn')return;
  defArvore=tk;
  if(setPage==='irs'||setPage==='tags')setPage='cats';
  render();
  const b=document.getElementById('defArv_'+tk);if(b)try{b.focus({preventScroll:true})}catch(e){}
}
/* Abre ou fecha as subcategorias de uma categoria, no sítio (nada a gravar,
   nada a repintar) — e lembra-se, para a próxima pintura.
   Recebe: botao — o botão da seta (o this da ação); tk — a árvore; k — a categoria.
   Devolve: nada — mexe no DOM da linha e das subcategorias. */
function defCatAbrir(botao,tk,k){
  const chave=tk+'|'+k,on=!defCatAbertas[chave];
  if(on)defCatAbertas[chave]=true;else delete defCatAbertas[chave];
  botao.setAttribute('aria-expanded',String(on));
  const linha=botao.closest('.def-cat');if(linha)linha.classList.toggle('aberta',on);
  const subs=document.getElementById(botao.getAttribute('aria-controls'));if(subs)subs.hidden=!on;
}
/* «Mudar o nome…» de uma categoria (o ⋯ da linha): o nome atual no campo, e
   o renameCat trata do resto — recusa o vazio e um nome que já existe, e leva
   os movimentos e as escolhas guardadas para o nome novo.
   Recebe: tk — a árvore; k — o nome atual.
   Devolve: nada — abre o prompt. */
function mudarNomeCategoria(tk,k){
  promptModal('Mudar o nome da categoria','Nome da categoria',k,v=>renameCat(tk,k,v),tk==='catsIn'?'Garagem':'Jardim e piscina');
}
/* A coluna do Anexo F de uma categoria ou subcategoria, na tabela: o menu de
   escolha (sel) com o nome dito ao leitor de ecrã, e a cor que diz o que é —
   laranja no «Não dedutível», âmbar no «A confirmar» (escolhido, ou a omissão
   de uma categoria sem regra, D61), apagada na subcategoria que segue a
   categoria. Os menus chamam o setIrsMapa sem argumentos, que os lê pela
   posição (irsMapaChaves). Uma subcategoria com o «Como a categoria» gravado
   (dados.js:IRS_MAPA_HERDA) lê-se como o vazio: o menu nele, a classe herda.
   Recebe: m — o mapa (irsMapa()); chaves — irsMapaChaves(); chave — 'Categoria'
   ou 'Categoria / Sub'; nome — o que se lê; opts — as opções do menu; sub —
   true numa subcategoria.
   Devolve: o HTML (texto). */
function colunaDoAnexo(m,chaves,chave,nome,opts,sub){
  const v=m[chave]===IRS_MAPA_HERDA?'':(m[chave]||''),cl=v==='nao'?' nao':v==='confirmar'||(!v&&!sub)?' confirmar':(!v&&sub?' herda':'');
  return `<label class="def-cat-col${cl}"><span class="def-oculto">Coluna no Anexo F de ${esc(nome)}</span>${sel('irsm_'+chaves.indexOf(chave),v,opts,'setIrsMapa','dados')}</label>`;
}
/* Uma categoria (ou subcategoria) que o IRS lê, pelo id em settings.catIds
   (dados.js:catIrsId): essas não se removem — decisão do Martinho, 2026-11-17
   (contrato rev. 6 §6.6.1) —, só se lhes muda o nome. Uma subcategoria da pessoa
   dentro de uma do IRS (sem id) remove-se.
   Recebe: tk — a árvore; cat — a categoria; sub — a subcategoria ('' para a categoria).
   Devolve: true quando tem id. */
function catDoIrs(tk,cat,sub){return !!(sub?catIrsId(tk,cat,sub):catIrsId(tk,cat))}
/* A frase de uma categoria do IRS que não se remove, no aviso do
   delCat/delSub chamados com uma delas.
   Recebe: sub — true numa subcategoria.
   Devolve: o texto. */
const notaNaoRemove=sub=>'O IRS usa esta '+(sub?'subcategoria':'categoria')+': podes mudar-lhe o nome.';
/* O ⋯ de uma linha da tabela das categorias: as ações e, no fim, o «Apagar»;
   numa categoria do IRS, só as ações, sem o «Apagar» e sem nota nenhuma
   (KAN-127-9, decisão do Martinho, 2026-11-26: o texto de ajuda no ⋯ não fazia
   falta — o «Mudar o nome…» está lá, e o delCat e o delSub dizem-no se forem
   chamados com uma delas).
   Recebe: id — o id do menu; itens — as ações; apagar — o item do «Apagar»;
   doIrs — a linha é de uma categoria do IRS (catDoIrs).
   Devolve: o HTML (texto) do menu. */
function menuDaCategoria(id,itens,apagar,doIrs){
  return menu(id,doIrs?itens:itens.concat([apagar]));
}
/* A coluna do AIMI (Impostos › AIMI, pelo id), fixa: o AIMI não é gasto, abate
   ao imposto no quadro 9, e o irs-papeis.js:irsColunaDe ignora a escolha do
   movimento e do mapa (D66). Um menu aqui mentia — escolher «Outros gastos»
   não mudava nada.
   Recebe: nada.
   Devolve: o HTML (texto) da célula. */
function colunaDoAimi(){
  return `<span class="def-cat-col def-cat-fixa"><span class="neg">Não dedutível</span> <span class="small">· vai ao quadro 9</span></span>`;
}
/* O que o «Fora dos totais» faz a uma categoria no Anexo F. Tira-a dos totais e
   dos gráficos e, quase sempre, também da Declaração; diz só o que o resumo faz
   (fisco-resumo.js). Nas receitas, as Rendas (pelo id, e todas as subcategorias
   delas) e o reembolso do inquilino continuam a declarar-se, e os reembolsos que
   devolvem um gasto (do seguro, do condomínio, do Estado num imóvel) continuam a
   abater-lhe — o do condomínio ligado a um contrato é renda: o resumo escolhe-os
   pelo irs-papeis.js:irsReceitaDe, que ignora o «Fora dos totais» neles (D19,
   N078/D12); as outras receitas saem. Nos gastos (irs-papeis.js:irsColunaDe), o IMI e o
   imposto do selo (IRS_DESPESAS_SEMPRE) e a devolução da caução continuam a
   contar, e a devolução de renda continua a abater às rendas
   (irs-papeis.js:irsDevolucaoDeRenda não olha ao «Fora dos totais», D53).
   Recebe: tk — a árvore; cat — a categoria; sub (opcional) — a subcategoria.
   Devolve: 'tudo' (continua a declarar-se), 'abate' (um reembolso que continua a
   abater na Declaração ao gasto que devolve: o do seguro, o do condomínio — ligado a
   um contrato, renda —, o do Estado num imóvel), 'parte' (a categoria dos Impostos,
   das Devoluções ou dos Reembolsos: só algumas subcategorias continuam) ou '' (sai
   do Anexo F). */
function defForaDeclara(tk,cat,sub){
  if(tk==='catsIn'){
    const cid=catIrsId(tk,cat);
    if(cid==='rendas')return 'tudo';
    if(cid!=='reembolsos')return '';
    if(!sub)return 'parte';
    const sid=catIrsId(tk,cat,sub);
    return sid==='reembolsos/inquilino'?'tudo':['reembolsos/condominio','reembolsos/seguro','reembolsos/estado'].indexOf(sid)>-1?'abate':'';
  }
  if(tk!=='cats')return '';
  const cid=catIrsId(tk,cat);
  const sempre=IRS_DESPESAS_SEMPRE.concat(['devolucoes/caucao','devolucoes/renda']);
  if(sub)return sempre.indexOf(catIrsId(tk,cat,sub))>-1?'tudo':'';
  return cid==='impostos'||cid==='devolucoes'?'parte':'';
}
/* O que o «Fora dos totais» ligado deixa na Declaração (defForaDeclara), por
   inteiro. Numa categoria de pagamentos, que as despesas saem também do Anexo F
   (N042: a decisão D19 fica, mas não em silêncio); nos Impostos, que só o IMI e
   o selo ficam. Nos Reembolsos, o que fica: o do inquilino como renda, os que
   devolvem um gasto a abater-lhe (N078, D12).
   Recebe: tk — a árvore; cat — a categoria; sub — a subcategoria ('' na da
   categoria); fora — o «Fora dos totais» está ligado nela (ou na categoria).
   Devolve: o texto, ou '' sem nada a dizer. */
function defForaTexto(tk,cat,sub,fora){
  const q=sb=>'«'+sb+'»';
  const dec=fora?defForaDeclara(tk,cat,sub):'';
  /* um reembolso que devolve um gasto: o que fica na Declaração, pelo id */
  const abate=s=>{const sid=catIrsId(tk,cat,s);
    return sid==='reembolsos/condominio'?'Sai dos totais e dos gráficos, mas continua a contar no IRS: ligado a um contrato é renda; sem contrato abate ao condomínio.'
      :sid==='reembolsos/estado'?'Sai dos totais e dos gráficos, mas num imóvel continua a abater no IRS ao imposto que devolve; o reembolso do IRS fica fora.'
      :'Sai dos totais e dos gráficos, mas continua a abater no IRS ao gasto que devolve.'};
  if(dec==='tudo')return 'Sai dos totais e dos gráficos, mas continua a declarar-se no Anexo F.';
  if(dec==='abate')return abate(sub);
  if(dec==='parte'){
    const arv=(db.settings[tk]||{})[cat]||[],cid=catIrsId(tk,cat);
    const ds=arv.filter(sb=>defForaDeclara(tk,cat,sb)==='tudo'),da=arv.filter(sb=>defForaDeclara(tk,cat,sb)==='abate');
    let t='Sai dos totais e dos gráficos';
    if(tk==='catsIn'){
      /* os Reembolsos: o do inquilino é renda; os que devolvem um gasto abatem-lhe */
      const ids=da.map(sb=>catIrsId(tk,cat,sb)),ressalvas=[];
      if(ids.indexOf('reembolsos/condominio')>-1)ressalvas.push('o do condomínio ligado a um contrato é renda');
      if(ids.indexOf('reembolsos/estado')>-1)ressalvas.push('o do Estado, só num imóvel: o do IRS fica fora');
      const partes=[];
      if(ds.length)partes.push(listaE(ds.map(q))+(ds.length===1?' continua':' continuam')+' a declarar-se como renda');
      if(da.length)partes.push(listaE(da.map(q))+(da.length===1?' continua':' continuam')+' a abater ao gasto que '+(da.length===1?'devolve':'devolvem')+(ressalvas.length?' ('+ressalvas.join('; ')+')':''));
      if(partes.length)t+='; no IRS, '+partes.join(', e ');
      t+='.';
      if(cid==='reembolsos')t+=' Um reembolso sem subcategoria deixa de contar no IRS.';
    }else{
      if(ds.length)t+='; no Anexo F, '+listaE(ds.map(q))+(ds.length===1?' continua':' continuam')+' a declarar-se';
      t+='.';
      /* as Devoluções ficam todas (irsColunaDe olha à categoria delas) */
      if(cid!=='devolucoes')t+=' As outras despesas saem do Anexo F e não contam no IRS.';
    }
    return t;
  }
  return fora&&tk==='cats'?'Sai dos totais, dos gráficos e do Anexo F: estas despesas não contam no IRS.':'';
}
/* A mesma frase, curta, para ficar à vista por baixo da linha: até 90 letras
   vai inteira (defForaTexto); as compridas dizem só se fica tudo ou parte na
   Declaração, e o resto abre no «?» da linha (defCatExplica).
   Recebe: tk, cat, sub, fora — os de defForaTexto.
   Devolve: o texto, ou '' sem nada a dizer. */
function defForaCurto(tk,cat,sub,fora){
  const t=defForaTexto(tk,cat,sub,fora);
  if(t.length<=90)return t;
  if(sub)return catIrsId(tk,cat,sub)==='reembolsos/estado'?'Sai dos totais e dos gráficos, mas num imóvel continua a contar no IRS.':'Sai dos totais e dos gráficos, mas continua a contar no IRS.';
  return catIrsId(tk,cat)==='devolucoes'?'Sai dos totais e dos gráficos, mas as devoluções continuam a contar no IRS.':'Sai dos totais e dos gráficos. No IRS fica só uma parte.';
}
/* A nota à vista por baixo de uma linha da tabela das categorias: só o que
   muda por escolha da pessoa, o «Fora dos totais» ligado (defForaCurto). A
   explicação da categoria está no «?» da linha (defCatAjudaBtn, KAN-345).
   Recebe: tk, cat, sub, fora — os de defForaTexto.
   Devolve: o HTML (texto) da nota, ou '' sem nada a dizer. */
function notaDaCategoria(tk,cat,sub,fora){
  const t=defForaCurto(tk,cat,sub,fora);
  return t?`<p class="small def-cat-nota">${esc(t)}</p>`:'';
}
/* O «Fora dos totais» de uma linha, para a nota e para o «?»: numa subcategoria
   de uma categoria fora dos totais, a da categoria já diz o que fica.
   Recebe: tk — a árvore; cat — a categoria; sub — a subcategoria ou ''.
   Devolve: true ou false. */
function defCatFora(tk,cat,sub){
  const ex=db.settings.exclude||{},offCat=!!ex[excKey(tk,cat)];
  return sub?!offCat&&!!ex[excKey(tk,cat,sub)]:offCat;
}
/* A explicação do «?» de uma categoria: a nota da regra de origem da coluna
   (dados.js:IRS_MAPA_NOTAS — a quota mensal e o fundo de reserva, a quota
   extraordinária, o multirriscos, a caldeira, as obras; D24, D25, D07, N011,
   N044, N045) e, com o «Fora dos totais» ligado, o que a frase à vista não diz
   por inteiro. A nota de uma subcategoria igual à da categoria não se repete.
   Recebe: tk — a árvore; cat — a categoria; sub — a subcategoria ou ''.
   Devolve: [parágrafos, sem HTML] — vazio sem nada a explicar. */
function defCatExplica(tk,cat,sub){
  const ps=[],chave=sub?cat+' / '+sub:cat,tem=k=>Object.prototype.hasOwnProperty.call(IRS_MAPA_NOTAS,k);
  if(tk==='cats'&&tem(chave)&&!(sub&&tem(cat)&&IRS_MAPA_NOTAS[cat]===IRS_MAPA_NOTAS[chave]))ps.push(IRS_MAPA_NOTAS[chave]);
  const fora=defCatFora(tk,cat,sub),t=defForaTexto(tk,cat,sub,fora);
  if(t!==defForaCurto(tk,cat,sub,fora))ps.push(t);
  return ps;
}
/* O «?» de uma categoria, ao lado do nome: um botão redondo que abre a
   explicação numa janela (defCatExplicar), com o nome «Explicar: <categoria>».
   Recebe: tk — a árvore; cat — a categoria; sub — a subcategoria ou ''.
   Devolve: o HTML do botão ('' sem nada a explicar). */
function defCatAjudaBtn(tk,cat,sub){
  if(!defCatExplica(tk,cat,sub).length)return '';
  return `<button type="button" class="ct-ajuda def-cat-ajuda" data-toca="camada" data-click="defCatExplicar('${jsq(tk)}','${jsq(cat)}','${jsq(sub)}')" aria-label="${esc('Explicar: '+cat+(sub?' › '+sub:''))}" aria-haspopup="dialog">${ic('ajuda',18)}</button>`;
}
/* Abre a explicação do «?» de uma categoria numa janela só de leitura, com um
   «Fechar»; o foco volta ao «?» ao fechar.
   Recebe: tk — a árvore; cat — a categoria; sub — a subcategoria ou ''.
   Devolve: nada — abre a janela. */
function defCatExplicar(tk,cat,sub){
  const ps=defCatExplica(tk,cat,sub);if(!ps.length)return;
  const L=openModal(cat+(sub?' › '+sub:''),`<div class="form">${ps.map(t=>`<p class="ct-explica">${esc(t)}</p>`).join('')}</div>`,
    `<button type="button" class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>`);
  const g=L&&L.gatilho;
  if(L&&g&&g.classList&&g.classList.contains('def-cat-ajuda'))
    L.aoFechar=()=>setTimeout(()=>{try{g.focus({preventScroll:true})}catch(e){}},0);
}
/* De cada categoria do IRS ao nome dela com o artigo, para as perguntas «Esta
   categoria é a das Rendas?» (catIrsPerguntar). Pelo id das categorias (dados.js:
   CATS_DO_IRS); as subcategorias dizem-se pelo nome de origem. */
const CAT_IRS_ARTIGO={rendas:'das',reembolsos:'dos',impostos:'dos',devolucoes:'das'};
/* O nome de origem de um id do IRS e o da categoria de origem dele, pela árvore
   (dados.js:CATS_IRS_ORIGEM). Uma chave pode ter « / » dentro do nome da
   subcategoria (Caldeira / AVAC): parte-se pela categoria de origem, não pelo texto.
   Recebe: tk — a árvore; id — o id (de CATS_DO_IRS).
   Devolve: {cat, sub} — os nomes de origem (sub '' num id de categoria) —, ou null. */
function origemDoIdIrs(tk,id){
  const ori=CATS_IRS_ORIGEM[tk]||{},k=Object.keys(ori).find(x=>ori[x]===id);
  if(!k)return null;
  const pai=id.split('/')[0],kp=Object.keys(ori).find(x=>ori[x]===pai)||k;
  return id.indexOf('/')<0?{cat:k,sub:''}:{cat:kp,sub:k.slice(kp.length+3)};
}
/* As categorias que o IRS lê e que a app não encontra nesta conta: a migração
   (dados.js:fillCats, catsV=2) só deu o id a quem ainda tinha o nome de origem,
   e uma categoria renomeada antes ficou sem ele (rev. 5 §5.1, D19). De cada id
   em falta, as candidatas a serem ela: as categorias sem id com um nome que não
   é de origem (ou com o próprio nome de origem dele) — numa subcategoria, as da
   categoria que já tem o id do pai. Fortes (forte:true) as que têm
   subcategorias com os nomes de origem dele (uma «Arrendamento» com «Renda
   mensal» e «Caução»), ou o nome de origem dele.
   Recebe: nada (lê db.settings).
   Devolve: array de {tk, id, nome (o de origem), cat (a categoria atual onde a
   subcategoria vive; '' num id de categoria), candidatos:[{cat, sub, comuns:[nomes], forte}]}. */
function catIdsEmFalta(){
  const st=db.settings||{},out=[];
  ['catsIn','cats'].forEach(tk=>{
    const arv=st[tk]||{},m=(st.catIds&&st.catIds[tk])||{},tem=new Set(Object.values(m));
    const arv0=tk==='cats'?CATS0:CATS_IN0;
    CATS_DO_IRS.forEach(id=>{
      const o=origemDoIdIrs(tk,id);if(!o||tem.has(id))return;
      if(!o.sub){
        const subs0=Object.keys(CATS_IRS_ORIGEM[tk]).filter(k=>k.indexOf(o.cat+' / ')===0).map(k=>k.slice(o.cat.length+3));
        const cands=Object.keys(arv).filter(c=>!catIrsId(tk,c)&&(c===o.cat||!Object.prototype.hasOwnProperty.call(arv0,c))).map(c=>{
          const comuns=(arv[c]||[]).filter(sb=>subs0.indexOf(sb)>-1);
          return {cat:c,sub:'',comuns,forte:c===o.cat||comuns.length>0};
        });
        out.push({tk,id,nome:o.cat,cat:'',candidatos:cands});
        return;
      }
      const pai=Object.keys(m).find(k=>m[k]===id.split('/')[0]);
      if(!pai||!Object.prototype.hasOwnProperty.call(arv,pai))return;
      const subs0=arv0[o.cat]||[];
      const cands=(arv[pai]||[]).filter(sb=>!catIrsId(tk,pai,sb)&&(sb===o.sub||subs0.indexOf(sb)<0))
        .map(sb=>({cat:pai,sub:sb,comuns:[],forte:sb===o.sub}));
      out.push({tk,id,nome:o.sub,cat:pai,candidatos:cands});
    });
  });
  return out.filter(e=>e.candidatos.length);
}
/* O cartão das categorias que a página do IRS não reconhece (catIdsEmFalta), à
   cabeça da página das categorias, com as duas árvores: uma linha por categoria
   em falta, com «Escolher» (catIrsEscolher). Um id de categoria só aparece com
   uma candidata forte — sem nenhuma, quem removeu de propósito as Devoluções
   ao inquilino via o cartão para sempre; as fracas ficam no ⋯ de cada linha
   (catIrsPerguntar).
   Recebe: nada.
   Devolve: o HTML (texto) do cartão, ou '' sem nada em falta. */
function cartaoDasCategoriasDoIrs(){
  const fs=catIdsEmFalta().filter(e=>e.cat||e.candidatos.some(c=>c.forte));
  if(!fs.length)return '';
  const linha=e=>`<div class="def-irs-id"><span class="def-irs-id-txt"><b>${esc(e.nome)}</b> <span class="small">${e.cat?'em '+esc(e.cat):e.tk==='catsIn'?'nas receitas':'nos pagamentos'}</span></span>
    <button type="button" class="btn sm" data-toca="camada" data-click="catIrsEscolher('${jsq(e.tk)}','${jsq(e.id)}')">Escolher</button></div>`;
  return `<section class="card def-bloco def-irs-ids"><h3>${fs.length===1?'Uma categoria que a página do IRS não reconhece':fs.length+' categorias que a página do IRS não reconhece'}</h3>
    <p class="small">A página do IRS reconhece, mesmo com outro nome, as categorias que conta, mas ${fs.length===1?'esta não a encontrou':'estas não as encontrou'} com o nome de origem. Se ${fs.length===1?'lhe mudaste':'lhes mudaste'} o nome, diz qual é; se ${fs.length===1?'a removeste':'as removeste'}, não precisas de fazer nada.</p>
    ${fs.map(linha).join('')}</section>`;
}
/* «Escolher» de uma categoria do IRS em falta: as candidatas (catIdsEmFalta),
   as fortes primeiro, cada uma com as subcategorias de origem que tem; escolher
   uma dá-lhe o id (catIrsDar).
   Recebe: tk — a árvore; id — o id em falta.
   Devolve: nada — abre a lista. */
function catIrsEscolher(tk,id){
  const e=catIdsEmFalta().find(x=>x.tk===tk&&x.id===id);
  if(!e)return toast('A página do IRS já reconhece esta categoria.');
  /* no pickModal o «sub» é a linha pequena; a subcategoria vai em «subcat» */
  const ops=e.candidatos.slice().sort((a,b)=>(b.forte?1:0)-(a.forte?1:0)).map(c=>({label:c.sub||c.cat,icon:'tag',cat:c.cat,subcat:c.sub,
    sub:c.comuns.length?'Tem '+listaE(c.comuns.map(x=>'«'+x+'»')):''}));
  const titulo=e.cat?'Qual é a subcategoria «'+e.nome+'»?':'Qual é a categoria '+(CAT_IRS_ARTIGO[id]||'de')+' '+e.nome+'?';
  pickModal(titulo,ops,o=>{closeModal();catIrsDar(tk,id,o.cat,o.subcat)},
    `<p class="hint">${e.cat?'A página do IRS passa a reconhecê-la mesmo com outro nome.':'A página do IRS passa a reconhecê-la mesmo com outro nome, e as subcategorias dela com o nome de origem também.'}</p>`);
}
/* A pergunta do ⋯ de uma categoria sem id, quando falta uma do IRS: «Esta
   categoria é a das Rendas?». Confirmar dá-lhe o id (catIrsDar).
   Recebe: tk — a árvore; id — o id em falta; cat — a categoria; sub — a
   subcategoria ('' numa categoria).
   Devolve: nada — abre a confirmação. */
function catIrsPerguntar(tk,id,cat,sub){
  const o=origemDoIdIrs(tk,id);if(!o)return;
  const titulo=sub?'Esta é a subcategoria «'+o.sub+'»?':'Esta categoria é a '+(CAT_IRS_ARTIGO[id]||'de')+' '+o.cat+'?';
  confirmModal(titulo,`A página do IRS passa a ler «${esc(sub||cat)}» como ${sub?'a subcategoria «'+esc(o.sub)+'», mesmo com outro nome.':'a categoria '+(CAT_IRS_ARTIGO[id]||'de')+' '+esc(o.cat)+', mesmo com outro nome, e as subcategorias dela com o nome de origem também.'}`,
    ()=>catIrsDar(tk,id,cat,sub));
}
/* Dá a uma categoria (ou subcategoria) o identificador fixo de uma categoria do
   IRS que a conta perdeu (settings.catIds, rev. 5 §5.1, D19). Recusa o que não
   bate: um id que não é desta árvore, um id de subcategoria numa categoria (e o
   contrário), uma subcategoria fora da categoria com o id do pai, uma chave que
   já tem outro id. O id sai de qualquer outra chave que o tivesse. Numa
   categoria, as subcategorias dela com o nome de origem (Caução, IMI…) levam o
   id delas, se nenhuma outra chave o tem.
   Recebe: tk — a árvore; id — o id (de CATS_DO_IRS); cat — a categoria; sub — a
   subcategoria ('' para a categoria).
   Devolve: true se gravou, false se recusou. */
function catIrsDar(tk,id,cat,sub){
  const st=db.settings,o=origemDoIdIrs(tk,id),arv=st&&st[tk];
  if(!o||!arv||!Object.prototype.hasOwnProperty.call(arv,cat)||!!sub!==!!o.sub)return false;
  if(sub&&((arv[cat]||[]).indexOf(sub)<0||catIrsId(tk,cat)!==id.split('/')[0]))return false;
  const ids=st.catIds=st.catIds&&typeof st.catIds==='object'?st.catIds:{cats:{},catsIn:{}};
  const m=ids[tk]=ids[tk]&&typeof ids[tk]==='object'?ids[tk]:{};
  const k=sub?cat+' / '+sub:cat;
  if(m[k]&&m[k]!==id)return false;
  const poe=(chave,v)=>{Object.keys(m).forEach(x=>{if(m[x]===v&&x!==chave)delete m[x]});m[chave]=v};
  poe(k,id);
  if(!sub)Object.keys(CATS_IRS_ORIGEM[tk]).forEach(ko=>{
    const v=CATS_IRS_ORIGEM[tk][ko];if(v.indexOf(id+'/')!==0)return;
    const sb=ko.slice(o.cat.length+3),ks=cat+' / '+sb;
    if((arv[cat]||[]).indexOf(sb)>-1&&!m[ks]&&Object.values(m).indexOf(v)<0)m[ks]=v;
  });
  st.catIds=normCatIds(ids,st);
  save();render();
  toast('A página do IRS já reconhece «'+(sub||cat)+'» como '+(sub?'a subcategoria «'+o.sub+'»':'a categoria '+(CAT_IRS_ARTIGO[id]||'de')+' '+o.cat)+'.');
  return true;
}
/* As perguntas «Esta categoria é a das Rendas?» do ⋯ de uma linha: uma por
   categoria do IRS em falta de que ela é candidata (catIdsEmFalta).
   Recebe: falta — o catIdsEmFalta() da pintura; tk — a árvore; cat — a
   categoria; sub — a subcategoria ('' numa categoria).
   Devolve: array de itens do menu ({label, icon, toca, act}). */
function itensDoIdIrs(falta,tk,cat,sub){
  return falta.filter(e=>e.tk===tk&&e.candidatos.some(c=>c.cat===cat&&c.sub===sub)).map(e=>({
    label:sub?'É a subcategoria «'+e.nome+'»':'É a categoria '+(CAT_IRS_ARTIGO[e.id]||'de')+' '+e.nome,icon:'recibo',toca:'camada',
    act:`catIrsPerguntar('${jsq(tk)}','${jsq(e.id)}','${jsq(cat)}','${jsq(sub)}')`}));
}
/* A tabela de uma árvore de categorias (o canvas, D-DefCategorias): por
   categoria, a seta das subcategorias, o nome, quantos movimentos a usam, a
   coluna do Anexo F (só nos pagamentos), o interruptor «Fora dos totais» e o
   ⋯ com mudar o nome, nova subcategoria e apagar; as subcategorias por baixo,
   recolhidas, com o mesmo. Uma subcategoria de uma categoria fora dos totais
   fica fora com ela: o interruptor dela aparece ligado e parado. No telemóvel
   cada linha parte-se em duas, com os rótulos à vista.
   A coluna oferece «A confirmar em cada despesa», e a omissão de uma
   categoria sem regra é «A confirmar (por omissão)» — na dúvida a app não
   deduz (D61). O AIMI tem a coluna fixa (colunaDoAimi, D66). Ao lado do
   nome, o «?» com a explicação das que a pedem (defCatAjudaBtn); por baixo de
   uma linha, só o que o «Fora dos totais» deixa no Anexo F nas categorias que
   o IRS lê (notaDaCategoria, D19). O ⋯ de uma categoria sem id pergunta se é uma das do IRS
   que a conta perdeu (itensDoIdIrs); o de uma com id não tem «Apagar», só o
   «Mudar o nome…» e as outras ações (menuDaCategoria).
   Recebe: tk — 'cats' ou 'catsIn'.
   Devolve: o HTML (texto) do cartão. */
function tabelaDeCategorias(tk){
  const cs=db.settings[tk]||{},txs=treeTx(tk),irs=tk==='cats',ex=db.settings.exclude||{};
  const m=irs?irsMapa():{},chaves=irs?irsMapaChaves():[],falta=catIdsEmFalta();
  const cols=IRS_MAPA_VALORES.map(([v,label])=>({v,label}));
  const optCat=[{v:'',label:'A confirmar (por omissão)'}].concat(cols),optSub=[{v:'',label:'Como a categoria'}].concat(cols);
  /* o interruptor vai num <label> com o rótulo: o toque no rótulo chega ao
     botão (é ele o controlo do label), e a área de toque cresce para lá dos
     28px do interruptor */
  const fora=(nome,on,acao,parado)=>`<label class="def-cat-fora"><span class="def-so-tel small" aria-hidden="true">Fora dos totais</span><button type="button" class="interruptor" role="switch" aria-checked="${on}" aria-label="Fora dos totais: ${esc(nome)}"${parado?' disabled title="Fora dos totais com a categoria"':` data-toca="dados" data-click="${acao}"`}></button></label>`;
  const nomes=Object.keys(cs);
  if(!nomes.length)return `<div class="empty"><b>Ainda não há categorias de ${irs?'pagamentos':'receitas'}</b>Adiciona a primeira, ou repõe as de origem.<div><button class="btn primary" data-toca="camada" data-click="addCat('${jsq(tk)}')">${ic('plus',18)} Nova categoria</button></div></div>`;
  const linhas=nomes.map((k,i)=>{
    const subs=cs[k]||[],aberta=!!defCatAbertas[tk+'|'+k],offCat=!!ex[excKey(tk,k)],n=txs.filter(t=>t.category===k).length;
    const qs=`'${jsq(tk)}','${jsq(k)}'`;
    const cab=`<div class="def-cat${aberta?' aberta':''}">
      <span class="def-cat-nome">${subs.length?`<button type="button" class="def-cat-abre" aria-expanded="${aberta}" aria-controls="defsub_${tk}_${i}" aria-label="Subcategorias de ${esc(k)}" data-toca="nada" data-click="defCatAbrir(this,${qs})">${ic('chevR',18)}</button>`:'<span class="def-cat-abre" aria-hidden="true"></span>'}<b>${esc(k)}</b>${defCatAjudaBtn(tk,k,'')}</span>
      <span class="def-cat-n">${n}<span class="def-so-tel"> ${n===1?'movimento':'movimentos'}</span></span>
      ${irs?colunaDoAnexo(m,chaves,k,k,optCat,false):''}
      ${fora(k,offCat,`toggleExc(${qs})`,false)}
      <span class="def-cat-menu">${menuDaCategoria('dc_'+tk+'_'+i,[
        {label:'Mudar o nome…',icon:'pen',toca:'camada',act:`mudarNomeCategoria(${qs})`},
        {label:'Nova subcategoria',icon:'plus',toca:'camada',act:`addSub(${qs})`}].concat(itensDoIdIrs(falta,tk,k,'')),
        {label:'Apagar categoria',icon:'trash',danger:true,toca:'dados',risco:'destroi',act:`delCat(${qs})`},catDoIrs(tk,k,''))}</span></div>`+notaDaCategoria(tk,k,'',defCatFora(tk,k,''));
    const filhos=subs.map((sb,j)=>{
      const qsb=`${qs},'${jsq(sb)}'`,nsb=txs.filter(t=>t.category===k&&t.sub===sb).length,offSub=offCat||!!ex[excKey(tk,k,sb)];
      const col=!irs?'':catIrsId(tk,k,sb)==='impostos/aimi'?colunaDoAimi():colunaDoAnexo(m,chaves,k+' / '+sb,k+' › '+sb,optSub,true);
      return `<div class="def-cat def-sub">
        <span class="def-cat-nome"><span>${esc(sb)}</span>${defCatAjudaBtn(tk,k,sb)}</span>
        <span class="def-cat-n">${nsb}<span class="def-so-tel"> ${nsb===1?'movimento':'movimentos'}</span></span>
        ${col}
        ${fora(k+' › '+sb,offSub,`toggleExc(${qsb})`,offCat)}
        <span class="def-cat-menu">${menuDaCategoria('ds_'+tk+'_'+i+'_'+j,[
          {label:'Mudar o nome…',icon:'pen',toca:'camada',act:`renameSub(${qsb})`}].concat(itensDoIdIrs(falta,tk,k,sb)),
          {label:'Apagar subcategoria',icon:'trash',danger:true,toca:'dados',risco:'destroi',act:`delSub(${qsb})`},catDoIrs(tk,k,sb))}</span></div>`+
        /* fora com a categoria, a nota da categoria já diz o que fica no Anexo F */
        notaDaCategoria(tk,k,sb,defCatFora(tk,k,sb));
    }).join('');
    return cab+(subs.length?`<div class="def-subs" id="defsub_${tk}_${i}"${aberta?'':' hidden'}>${filhos}</div>`:'');
  }).join('');
  return `<section class="card def-tabela${irs?'':' sem-irs'}" aria-label="Categorias de ${irs?'pagamentos':'receitas'}">
    <div class="def-cat def-cat-tit" aria-hidden="true"><span>Categoria</span><span>Movimentos</span>${irs?'<span>Coluna no Anexo F</span>':''}<span>Fora dos totais</span><span></span></div>
    ${linhas}</section>`;
}
/* O cartão das etiquetas, na página das categorias: cada uma com quantos
   movimentos a usam e o × para a apagar (o delTag confirma com o impacto), e
   «Nova etiqueta». A «Recorrente» tem um sentido na app — a despesa já está
   prevista pelos planeados, e não conta como de uma vez nas projeções
   (tipos.js:despesaRepete) —, e a nota di-lo quando ela existe.
   Recebe: nada.
   Devolve: o HTML (texto) do cartão. */
function cartaoDasEtiquetas(){
  const tg=db.settings.tags||[],uso=g=>db.transactions.filter(t=>(t.tags||[]).indexOf(g)>-1).length;
  return `<section class="card def-bloco" id="defEtiquetas"><div class="def-bloco-cab"><h3>Etiquetas</h3>
      <button class="btn sm" data-toca="camada" data-click="addTag()">${ic('plus',16)} Nova etiqueta</button></div>
    ${tg.length?`<div class="def-etiquetas">${tg.map(g=>`<span class="def-etiqueta">${esc(g)} <span class="n">${uso(g)}</span><button type="button" aria-label="Apagar a etiqueta ${esc(g)}" data-toca="dados" data-risco="destroi" data-click="delTag('${jsq(g)}')">${ic('x',14)}</button></span>`).join('')}</div>`
      :'<p class="small">Ainda não há etiquetas.</p>'}
    <p class="small">Marcas livres, para cruzares com qualquer categoria.${tg.indexOf('Recorrente')>-1?' «Recorrente» marca uma despesa como já prevista pelos planeados: não conta como despesa de uma vez nas projeções.':''}</p></section>`;
}
/* O que o artigo 41.º do CIRS deixa deduzir, em três linhas (o canvas):
   dedutível, não dedutível e o que se confirma em cada despesa, com o que a
   lei pede de cada gasto — o mesmo que o guia de declarar as rendas e as
   regras de origem (dados.js:IRS_MAPA0) dizem (D07, D24–D27, D60): o
   multirriscos facultativo, os eletrodomésticos (reparar também), o fundo de
   reserva (também o que vem dentro da quota mensal, N044), o IMT e o selo da
   compra, os registos e a avaliação não se deduzem; os consumos, os honorários,
   a caldeira, a quota extraordinária e as obras que não são conservação por
   natureza (sem subcategoria, cozinha, casa de banho, remodelação — N011, N045)
   dependem do caso. É a regra por omissão: a coluna escolhida na ficha de uma despesa
   manda sobre a da categoria (irs-papeis.js:irsColunaDe), e o que fica «a
   confirmar» não conta até a pessoa a escolher. As exceções ao «enquanto o
   imóvel esteve arrendado»: o IMI e o selo do ano das rendas (n.º 5, N094) e
   as obras de conservação dos 24 meses antes, sem outro uso entretanto (n.º
   7, a coluna obras24 — KAN-423).
   Recebe: nada.
   Devolve: o HTML (texto) do cartão. */
function cartaoDoArt41(){
  return `<section class="card def-bloco def-art41"><h3>O que o art. 41.º do CIRS deixa deduzir</h3>
    <p><b class="pos">Dedutível:</b> conservação e manutenção — reparar ou substituir o que já existe: pintura, canalização, eletricidade, janelas —, as quotas do condomínio (sem o fundo comum de reserva: se a quota o inclui, regista essa parte em Fundo de reserva), IMI, imposto do selo do contrato, taxas autárquicas, seguro de renda, comissão da imobiliária, certificado energético.</p>
    <p><b class="neg">Não dedutível:</b> juros e outros gastos do crédito, depreciações, mobiliário, eletrodomésticos — comprar, trocar ou reparar, o esquentador incluído —, decoração, o seguro multirriscos facultativo, o fundo comum de reserva enquanto o condomínio não o gastar numa obra, o IMT e o imposto do selo da compra, os registos e a avaliação, o Adicional ao IMI (abate ao imposto, no quadro 9) e as beneficiações, que acrescentam valor — uma ampliação, uma cozinha ou uma casa de banho novas, ar condicionado, painéis solares, uma reabilitação profunda.</p>
    <p><b class="amber">A confirmar em cada despesa:</b> as obras sem subcategoria, as da cozinha e da casa de banho e as remodelações (reparar ou substituir o que já existia — armários fixos, bancada, loiças — é conservação; o que acrescenta valor não), a água, a luz, o gás e a Internet (só se o contrato os incluir na renda e o Modelo 2 o disser), os honorários de advogado e de contabilista, a caldeira (a inspeção e a manutenção da instalação deduzem-se; reparar ou trocar o aparelho não), a quota extraordinária para obras (em Conservação e manutenção, no ano em que o condomínio paga a obra) e o que não tem regra.</p>
    <p class="small">Conta o que pagaste enquanto o imóvel esteve arrendado, com fatura com o teu NIF e a identificação do imóvel: a comissão e o certificado pagos antes do início do contrato ficam de fora. Há duas exceções. O IMI e o imposto do selo contam os do ano em que o imóvel deu rendas, mesmo pagos com ele vazio (art. 41.º n.º 5). As obras de conservação e manutenção pagas nos 24 meses antes do início do arrendamento também contam, se o imóvel não teve outro uso entretanto: vão na coluna «Obras antes do arrendamento (24 meses)» (art. 41.º n.º 7). A coluna escolhida na ficha de uma despesa manda sobre a da categoria. O que está a confirmar não conta em coluna nenhuma até a escolheres na ficha da despesa: a página do IRS lista essas despesas em «A tratar antes de entregar».</p></section>`;
}
/* A página «Categorias, etiquetas e IRS» (o canvas de 2026-10,
   D-DefCategorias): as duas árvores num segmentado — Pagamentos e Receitas,
   com quantas categorias cada —, «Repor as de origem» e «Nova categoria»
   (na árvore à vista); a tabela (tabelaDeCategorias), com a coluna do Anexo F
   nos pagamentos; e, lado a lado, as etiquetas e o que o artigo 41.º deixa
   deduzir. Eram três páginas: os tipos de movimento, o IRS e as etiquetas.
   À cabeça, só quando há, as categorias do IRS que a Declaração não
   reconhece (cartaoDasCategoriasDoIrs, D19); a nota de baixo diz o que o
   «Fora dos totais» faz no Anexo F.
   Recebe: forcar (opcional) — 'cats' ou 'catsIn', a árvore a mostrar (o
   'irs' abre nos pagamentos); sem ele, a que estava à vista.
   Devolve: o HTML (texto) da página, sem o Voltar. */
function vCats(forcar){
  const tk=forcar==='cats'||forcar==='catsIn'?forcar:(defArvore==='catsIn'?'catsIn':'cats');
  const aba=(k,r)=>`<button type="button" id="defArv_${k}" class="${tk===k?'on':''}" aria-pressed="${tk===k}" data-toca="vista" data-click="defArvoreEscolher('${jsq(k)}')">${r} <span class="n">${Object.keys(db.settings[k]||{}).length}</span></button>`;
  return `<div class="def-cab">
    <div class="segm def-abas" role="group" aria-label="Árvore de categorias">${aba('cats','Pagamentos')}${aba('catsIn','Receitas')}</div>
    <span class="def-cab-acoes"><button class="btn ghost" data-toca="dados" data-risco="destroi" data-click="resetCats()">Repor as de origem</button>
    <button class="btn primary" data-toca="camada" data-click="addCat('${jsq(tk)}')">${ic('plus',18)} Nova categoria</button></span></div>
  ${cartaoDasCategoriasDoIrs()}
  ${tabelaDeCategorias(tk)}
  <p class="hint def-nota">O número é quantos movimentos usam a categoria. Apagar uma categoria não apaga movimentos — ficam sem categoria. Mudar o nome a uma categoria não muda o que conta no IRS. «Fora dos totais» deixa-os fora do Anexo F${tk==='cats'?' — salvo o IMI, o imposto do selo do contrato e as devoluções da caução e de renda, que continuam a declarar-se —':' — salvo as rendas e os reembolsos, que continuam a contar no IRS: o do inquilino como renda, os do seguro, do condomínio e do Estado a abater ao gasto que devolvem —'} e deixa-os na lista, mas não somam.</p>
  ${tk==='cats'?`<div class="def-repor"><button type="button" class="def-ligacao" data-toca="dados" data-risco="destroi" data-click="resetIrsMapa()">Repor as colunas do Anexo F</button></div>`:''}
  <div class="def-par">${cartaoDasEtiquetas()}${cartaoDoArt41()}</div>`;
}
/* ===== grupos ===== */
const GKIND={prop:{label:'Imóveis',icon:'building',one:'imóvel'},owner:{label:'Proprietários',icon:'crown',one:'proprietário'},contract:{label:'Contratos',icon:'contract',one:'contrato'}};
// Nome legível de um membro de grupo a partir do tipo e do id; '' se já não existir.
// Num proprietário, o meu leva « (eu)» (acessos.js:rotuloDoDono): nos chips e no cartão.
// Recebe: kind — o tipo do grupo: 'prop', 'owner' ou 'contract'; id — o id do membro.
// Devolve: o nome (texto); '' se o membro já não existir.
function gMemberName(kind,id){
  if(kind==='prop')return propName(id);
  if(kind==='owner')return rotuloDoDono(owner(id),db.owners.length);
  const c=contract(id);return c?ctName(c):'';
}
/* A nuvem dos grupos partilhados está carregada? A base não conhece a nuvem
   por garantia (cloud/grupos.js carrega depois, e os testes da base correm
   sem ela): um grupo _partilhado só existe com ela, e as portas para as
   janelas dela (CW.grupoModal, CW.grupoPartilhar, CW.grupoNovo) só se
   escrevem quando ela está.
   Devolve: true com cloud/grupos.js carregado. */
function nuvemDosGrupos(){return typeof window!=='undefined'&&!!window.CW&&typeof CW.grupoModal==='function'}
/* Posso partilhar grupos de imóveis agora: com a nuvem dos grupos, com
   sessão e com o serviço Colaboradores ligado nesta conta — as três
   condições do servidor (worker/src/rotas/grupos.js). Decide o que vem do
   servidor no separador dos Imóveis (vGroups): «Novo grupo partilhado» e os
   pedidos que fiz para entrar. O «Partilhar» de cada grupo não depende
   disto: está sempre que a nuvem dos grupos está, e o toque diz o que falta
   (cloud/grupos.js:CW.grupoPartilhar).
   Recebe: nada.
   Devolve: true se posso. */
function podePartilharGrupos(){return nuvemDosGrupos()&&!!CW.user&&servicoLigado('colaboradores')}
/* O tipo de grupo à vista no separador Grupos (o segmentado Imóveis,
   Proprietários, Contratos — o canvas, M-Grupos). Vive enquanto a app está
   aberta. */
let grpTipo='prop';
/* Troca o tipo de grupo à vista. Muda só o que se vê: repinta, e o foco volta
   ao segmentado. Em seleção de vários grupos (cloud/selecao-listas.js), sai
   dela antes: os marcados eram do tipo que deixou de se ver, e a seleção
   nunca mistura tipos. O CW.selLSair já repinta.
   Recebe: k — 'prop', 'owner' ou 'contract'.
   Devolve: nada — repinta a vista. */
function grupoTipoEscolher(k){
  if(!GKIND[k])return;
  grpTipo=k;
  if(typeof window!=='undefined'&&window.CW&&CW.selL&&CW.selL.tipo&&typeof CW.selLSair==='function')CW.selLSair();else render();
  const b=document.getElementById('grpTipo_'+k);if(b)try{b.focus({preventScroll:true})}catch(e){}
}
/* O cartão de um grupo privado: o nome, «Privado» nos de imóveis (os únicos
   que se partilham), os membros por extenso e, num grupo de imóveis,
   «Partilhar», que está SEMPRE com a nuvem dos grupos carregada: com sessão
   ou sem ela, com imóveis meus ou sem eles, o toque
   (cloud/grupos.js:CW.grupoPartilhar) diz o que falta em cada caso. Chegou a
   esconder-se, e quem só tinha grupos assim não sabia porquê. Sem a nuvem (a
   base sozinha) não há «Partilhar»: não haveria quem o atendesse.
   O cartão inteiro abre a janela de edição (groupModal) — o «Editar» saiu —
   e o toque longo seleciona vários (data-lp «grp:<id>»,
   cloud/selecao-listas.js). O «Partilhar» não sobe ao cartão
   (stopPropagation) e, em seleção, fica inerte (data-sel-inerte).
   Recebe: g — o grupo.
   Devolve: o HTML (texto) do cartão. */
function cartaoDoGrupo(g){
  const k=g.kind,nomes=(g.ids||[]).map(id=>gMemberName(k,id)).filter(Boolean),n=(g.ids||[]).length;
  const partilhar=k==='prop'&&!g._partilhado&&nuvemDosGrupos();
  return `<section class="card grp-cartao" data-lp="grp:${esc(g.id)}" data-toca="camada" data-click="groupModal('${jsq(k)}','${jsq(g.id)}')">
    <div class="grp-cab"><h3>${esc(g.name)}</h3>${k==='prop'?'<span class="badge grey">Privado</span>':''}</div>
    <p class="small">${nomes.length?esc(nomes.join(' · ')):'Sem membros'}${n>nomes.length?' · '+(n-nomes.length)+(n-nomes.length===1?' apagado':' apagados'):''}</p>
    ${partilhar?`<div class="grp-acoes" data-sel-inerte><button type="button" class="btn sm" data-toca="camada" data-click="event.stopPropagation();CW.grupoPartilhar('${jsq(g.id)}')">${ic('users',16)} Partilhar</button></div>`:''}</section>`;
}
/* Os cartões dos grupos de um tipo, no separador Grupos: os privados
   (cartaoDoGrupo) e, nos de imóveis, os partilhados com o que o servidor
   diz deles — a ligação de convite, os pedidos para entrar, os membros
   (cloud/grupos.js:cartaoDoGrupoPartilhado) — e os pedidos que fiz para
   entrar no grupo de outra pessoa (cloud/grupos.js:pedidosQueFizHtml). Sem
   nada, o vazio com o botão de criar o primeiro.
   Recebe: kind (opcional) — 'prop', 'owner' ou 'contract'; sem ele, os de imóveis.
   Devolve: o HTML (texto). */
function vGroups(kind){
  if(!GKIND[kind])kind='prop';
  const nuvem=nuvemDosGrupos(),gs=grpsOf(kind),nome=GKIND[kind].label.toLowerCase();
  const cartoes=gs.map(g=>g._partilhado&&nuvem&&typeof cartaoDoGrupoPartilhado==='function'?cartaoDoGrupoPartilhado(g):cartaoDoGrupo(g)).join('');
  const pedidos=kind==='prop'&&podePartilharGrupos()&&typeof pedidosQueFizHtml==='function'?pedidosQueFizHtml():'';
  if(!cartoes&&!pedidos)return `<div class="empty"><b>Ainda não há grupos de ${nome}</b>${kind==='prop'?'Junta imóveis num grupo para filtrares e repartires as despesas por eles de uma vez.':kind==='owner'?'Junta proprietários num grupo para os filtrares de uma vez — uma família, um casal.':'Junta contratos num grupo para os filtrares de uma vez.'}
    <div><button type="button" class="btn primary" data-toca="camada" data-click="groupModal('${jsq(kind)}')">${ic('plus',18)} Novo grupo de ${nome}</button></div></div>`;
  return `<div class="grp-lista">${cartoes}${pedidos}</div>`;
}
/* O separador «Grupos» (navegacao.js:TABS), da base como as Definições: uma
   aba das Casas, logo a seguir aos Imóveis (navegacao.js:AREAS — as abas da
   área por cima põe-nas o render, vistas.js:render). É o canvas M-Grupos: o
   que os grupos são, o segmentado dos tipos com quantos há de cada, os
   cartões (vGroups) e, nos imóveis com a nuvem, o que partilhar quer dizer.
   O cabeçalho é só o segmentado: criar um grupo é no + de baixo
   (acessos.js, «Grupo»), e o vazio de cada tipo tem o seu botão (vGroups).
   Os cartões abrem com um toque e selecionam-se ao segurar
   (cloud/selecao-listas.js, o tipo 'grp'). Os grupos são filtros de toda a
   app, e só a parte partilhada é do serviço Colaboradores.
   Recebe: nada (lê grpTipo).
   Devolve: o HTML (texto) da vista. */
function vGrupos(){
  const kind=GKIND[grpTipo]?grpTipo:'prop';
  const aba=k=>`<button type="button" id="grpTipo_${k}" class="${kind===k?'on':''}" aria-pressed="${kind===k}" data-toca="vista" data-click="grupoTipoEscolher('${jsq(k)}')">${GKIND[k].label} <span class="n">${grpsOf(k).length}</span></button>`;
  const lista=vGroups(kind);
  return `<p class="def-intro">Servem de filtro em toda a app. Um movimento lançado num grupo de imóveis divide-se por eles.</p>
  <div class="def-cab grp-cab-tipos"><div class="segm def-abas" role="group" aria-label="Tipo de grupo">${aba('prop')}${aba('owner')}${aba('contract')}</div></div>
  ${lista}
  ${kind==='prop'&&nuvemDosGrupos()?'<p class="hint def-nota">Um grupo de imóveis pode partilhar-se. Podes torná-lo privado outra vez quando só tu estiveres no grupo. Quem entra pela ligação, e tu aceitas, passa a ver e a gerir todos os imóveis do grupo. Só entram os imóveis teus. Convida só quem é dono pela escritura ou pela herança; para ajudar a gerir, convida como colaborador.</p>':''}`;
}
let gForm=null;
/* Abre o modal de criar (só kind) ou editar (com id) um grupo. Trabalha numa
   cópia (gForm) — nada é gravado até Guardar, que exige nome e pelo menos um
   membro antes de escrever em db.groups. Um grupo partilhado não se edita
   aqui: a janela é a da nuvem (CW.grupoModal). Num grupo de imóveis privado
   já guardado, com a nuvem dos grupos, o menu tem sempre «Partilhar este
   grupo…» — e o corpo o mesmo como botão à vista (groupBody): no ⋯ ninguém
   o achava. Sem sessão, com o serviço desligado, num grupo vazio ou só com
   imóveis dos outros, o toque explica (cloud/grupos.js:CW.grupoPartilhar).
   O guardar recusa o nome vazio e o grupo sem membros: os dois levam o
   asterisco (groupBody), e o erro diz-se no próprio campo — o contorno
   vermelho e a frase por baixo (componentes.js:falhaCampo), o dos membros na
   caixa deles (#g_membros).
   Recebe: kind — o tipo do grupo: 'prop', 'owner' ou 'contract'; id (opcional)
   — o id do grupo a editar; sem ele cria um novo.
   Devolve: nada — abre o modal. */
function groupModal(kind,id){
  const g0=id?grp(id):null;
  if(g0&&g0._partilhado&&nuvemDosGrupos())return CW.grupoModal(id);
  gForm=normGroup(id?JSON.parse(JSON.stringify(grp(id))):{kind});
  const itens=[];
  if(g0&&g0.kind==='prop'&&!g0._partilhado&&nuvemDosGrupos())itens.push({label:'Partilhar este grupo…',icon:'users',toca:'camada',act:`CW.grupoPartilhar('${jsq(id)}')`});
  if(id)itens.push({label:'Apagar grupo',icon:'trash',danger:true,toca:'dados',risco:'destroi',act:`delGroup('${jsq(id)}')`});
  const m=id?menu('grp',itens):'';
  openModal(id?'Editar grupo':'Novo grupo de '+GKIND[kind].label.toLowerCase(),groupBody(),null,m);
  onSave=()=>{
    gForm.name=val('g_name').trim();
    if(!gForm.name)return falhaCampo('g_name','Dá um nome ao grupo.');
    if(gForm.ids.length<1)return falhaCampo('g_membros','Escolhe pelo menos um membro.');
    db.groups=db.groups||[];
    const i=db.groups.findIndex(x=>x.id===gForm.id);
    if(i<0)db.groups.push(gForm);else db.groups[i]=gForm;
    save();closeModal();render();toast(i<0?'Grupo adicionado.':'Grupo guardado.');
  };
}
/* Corpo do modal do grupo, gerado a partir de gForm: nome e membros em chips,
   os dois com o asterisco vermelho — o guardar recusa um nome vazio e um
   grupo sem membros (groupModal) — e o nome com um exemplo do tipo dele. Num
   grupo de imóveis privado já guardado, com a nuvem dos grupos, «Partilhar
   este grupo» à vista no fim, sempre, com o que isso quer dizer; quando não
   dá (sem sessão, sem o serviço, sem imóveis meus), o toque explica
   (CW.grupoPartilhar). Partilha-se o grupo como está guardado: a
   confirmação fecha esta janela, e o que se mudou aqui sem guardar fica
   para trás — a nota di-lo. Um grupo novo ainda não está em db.groups e não
   tem o botão. Os chips dos membros vivem em #g_membros, onde o guardar diz
   o erro de um grupo sem membros.
   Recebe: nada (lê gForm).
   Devolve: o HTML (texto) do corpo do modal. */
function groupBody(){
  const g=gForm,tags=g.ids.map(id=>({id,label:gMemberName(g.kind,id)||'?'}));
  const partilhar=g.kind==='prop'&&!g._partilhado&&!!grp(g.id)&&nuvemDosGrupos();
  return `<div class="form">
    <label>Nome do grupo <span class="req">*</span><input id="g_name" value="${esc(g.name)}" placeholder="Ex: ${g.kind==='prop'?'Casas de Lisboa':g.kind==='owner'?'Família':'Contratos T2'}" autocomplete="off"></label>
    <div><div class="flabel">${GKIND[g.kind].label} no grupo <span class="req">*</span></div><div id="g_membros">${tagField(tags,'Adicionar','addGroupMember()','delGroupMember')}</div></div>
    ${g.kind==='prop'?`<div class="hint">Um movimento atribuído a este grupo divide-se pelos imóveis (em partes iguais, pelo valor, por percentagens…).</div>`:''}
    ${partilhar?`<div><div class="flabel">Partilhar</div>
      <button type="button" class="btn sm" data-toca="camada" data-click="CW.grupoPartilhar('${jsq(g.id)}')">${ic('users',14)} Partilhar este grupo</button>
      <div class="hint u-mt-6px">Quem entrar pela ligação, e tu aceitares, passa a ver e a gerir os imóveis do grupo; só entram os imóveis teus, os de outras pessoas ficam de fora. Partilha-se o grupo como está guardado. Convida só quem é dono pela escritura ou pela herança; para ajudar a gerir, convida como colaborador.</div></div>`:''}</div>`;
}
// Redesenha o corpo do modal do grupo depois de mexer nos membros, sem o fechar.
// Devolve: nada — redesenha o corpo do modal.
function repaintGroup(){const b=modalBodyEl();if(b)b.innerHTML=groupBody()}
/* Seletor com os candidatos que ainda não estão no grupo (imóveis,
   proprietários ou contratos, conforme o tipo). Entre os proprietários, o meu
   leva « (eu)» (acessos.js:rotuloDoDono) e o avatar fica com as iniciais do
   nome. Recolhe primeiro o nome já escrito para gForm, para o repinte não o
   perder.
   Devolve: nada — ao escolher, junta o membro a gForm e repinta o modal. */
function addGroupMember(){
  gForm.name=val('g_name');
  const g=gForm;
  let cands=[];
  if(g.kind==='prop')cands=db.properties.filter(p=>g.ids.indexOf(p.id)<0).map(p=>({v:p.id,label:p.name,icon:'building'}));
  else if(g.kind==='owner')cands=db.owners.filter(o=>g.ids.indexOf(o.id)<0).map(o=>({v:o.id,label:rotuloDoDono(o,db.owners.length),nome:o.name,avatar:true}));
  else cands=db.contracts.filter(c=>g.ids.indexOf(c.id)<0).map(c=>({v:c.id,label:ctName(c),sub:propName(c.propertyId),icon:'contract'}));
  pickModal('Adicionar ao grupo',cands,o=>{g.ids.push(o.v);closeModal();repaintGroup()});
}
// Tira um membro do grupo em edição (só em gForm) e repinta; recolhe antes o nome escrito.
// Recebe: id — o id do membro a tirar.
// Devolve: nada — atualiza gForm e repinta o corpo do modal.
function delGroupMember(id){gForm.name=val('g_name');gForm.ids=gForm.ids.filter(x=>x!==id);repaintGroup()}
/* Apaga o grupo depois de confirmar com o impacto. Os movimentos registados no
   grupo já estão partidos por imóvel (movimento.js:partirMovimento) e ficam
   como estão, cada parte no seu imóvel; só os do formato antigo, ainda por
   partir (um registo só, com o grupo), ficam sem grupo — «Sem imóvel», a
   contar só nos totais — e a frase di-lo antes. Os filtros ativos que
   apontavam para ele são limpos. Grava e repinta. Um grupo partilhado é do
   servidor: o dono apaga-o lá (CW.grupoApagar), quem não é dono sai dele
   (CW.grupoSair).
   Recebe: id — o id do grupo a apagar.
   Devolve: nada — abre a confirmação; só ao confirmar apaga e grava. */
function delGroup(id){
  const g=grp(id);
  if(g&&g._partilhado&&nuvemDosGrupos())return g._meu?CW.grupoApagar(id):CW.grupoSair(id);
  confirmModal('Apagar grupo',`Apagar o grupo «${esc((g||{}).name||'')}»?`+gruposMovimentosFrase([id]),()=>{
    gruposApagarLocal([id]);
    save();closeAllModals();render();toast('Grupo apagado.');
  });
}
/* O que apagar uns grupos faz aos movimentos, numa frase para a confirmação
   (delGroup, e a de vários na seleção: cloud/selecao-listas.js:selLApagarGrupos).
   Os movimentos já partidos por imóvel (o lote com o alvo «g:<id>») ficam
   como estão; os do formato antigo, ainda por partir, ficam sem grupo —
   «Sem imóvel», a contar só nos totais —, e diz-se quantos.
   Recebe: ids — os ids dos grupos (array).
   Devolve: a frase (texto, a começar por espaço), ou '' sem movimentos ligados. */
function gruposMovimentosFrase(ids){
  const alvos=new Set(ids.map(id=>'g:'+id)),um=ids.length===1;
  const used=db.transactions.filter(t=>t.groupId&&ids.indexOf(t.groupId)>-1).length;
  const partidos=new Set(db.transactions.filter(t=>t.lote&&alvos.has(t.lote.alvo)).map(t=>t.lote.id)).size;
  return (partidos?` ${partidos===1?'O movimento já registado':'Os '+partidos+' movimentos já registados'} ${um?'neste grupo':'nestes grupos'} ${partidos===1?'fica em cada imóvel, como está':'ficam em cada imóvel, como estão'}.`:'')+
    (used?` ${used===1?'Um movimento antigo, ainda por dividir pelos imóveis, fica':used+' movimentos antigos, ainda por dividir pelos imóveis, ficam'} sem grupo: passa${used===1?'':'m'} a «Sem imóvel» e conta${used===1?'':'m'} só nos totais.`:'');
}
/* Apaga da base uns grupos privados: os movimentos antigos que apontavam
   para eles ficam sem grupo (gruposMovimentosFrase), e os filtros que os
   tinham escolhidos (o imóvel dos Movimentos, da Visão geral, dos
   Contratos, dos Planeados e dos Créditos, o proprietário) voltam a todos. Não grava nem repinta: quem chama faz isso.
   Recebe: ids — os ids dos grupos (array).
   Devolve: a cópia para os repor (gruposReporLocal): {gs, txs}. */
function gruposApagarLocal(ids){
  const copia={gs:JSON.parse(JSON.stringify((db.groups||[]).filter(x=>ids.indexOf(x.id)>-1))),txs:[]};
  db.transactions.forEach(t=>{if(t.groupId&&ids.indexOf(t.groupId)>-1){copia.txs.push({id:t.id,groupId:t.groupId,psplit:t.psplit});t.groupId=null;t.psplit=null}});
  const era=v=>String(v||'').startsWith('g:')&&ids.indexOf(String(v).slice(2))>-1;
  if(era(txProp))txProp='';
  if(era(dashProp))dashProp='';
  if(era(ownerFilter))ownerFilter='';
  // e o «Imóvel» das listas que também escolhem grupos (componentes.js:imoveisEGruposOpts)
  ['lcts','lrec','lcred'].forEach(k=>{if(era(lf(k).p))lf(k).p=''});
  db.groups=(db.groups||[]).filter(x=>ids.indexOf(x.id)<0);
  return copia;
}
/* Repõe os grupos que o gruposApagarLocal tirou, e o grupo dos movimentos
   antigos que perderam o seu — o Anular da seleção de vários. Um grupo que
   entretanto voltou (com o mesmo id) não se duplica; os filtros ficam limpos.
   Recebe: copia — o que o gruposApagarLocal devolveu.
   Devolve: nada — mexe em db (quem chama grava e repinta). */
function gruposReporLocal(copia){
  db.groups=db.groups||[];
  const ha=new Set(db.groups.map(x=>x.id));
  copia.gs.forEach(g=>{if(!ha.has(g.id))db.groups.push(g)});
  copia.txs.forEach(x=>{const t=db.transactions.find(y=>y.id===x.id);if(t&&!t.groupId&&!t.propertyId){t.groupId=x.groupId;t.psplit=x.psplit}});
}
/* O Enter no campo do promptModal vale por Guardar. Era um onkeydown com um
   if, que fica fora da gramática das ações (eventos.js); a ação passa-lhe o
   event e ela faz o mesmo, pela mesma ordem.
   Recebe: ev — o evento de teclado.
   Devolve: nada — no Enter, trava o comportamento do browser e guarda. */
function pmTecla(ev){if(ev.key==='Enter'){ev.preventDefault();_pm()}}
/* Modal genérico de um só campo de texto. Enter equivale a Guardar; o cb só é
   chamado se sobrar texto depois do trim — o campo é sempre obrigatório, e
   por isso leva sempre o asterisco vermelho, como os outros formulários. Sem
   texto, a janela fica aberta e o erro diz-se no campo (falhaCampo): fechava
   calada, sem criar nada nem dizer porquê. Todos os rótulos são «Nome…». O
   exemplo, quando o há, começa por «Ex: » (a regra dos placeholders).
   Foca o campo ao abrir.
   Recebe: title — o título do modal; label — o rótulo do campo; value — o
   texto inicial (pode vir null); cb — a função chamada com o texto (já com
   trim) quando se guarda com algo escrito; exemplo (opcional) — o texto do
   exemplo, sem o «Ex: » (ex.: 'Obras'), para o placeholder; botao (opcional)
   — o texto do botão de confirmar, «Guardar» por omissão (onde ainda não se
   grava nada, diz o que faz: «Adicionar», «Aplicar»).
   Devolve: nada — abre o modal. */
function promptModal(title,label,value,cb,exemplo,botao){
  const ph=exemplo?` placeholder="Ex: ${esc(exemplo)}"`:'';
  openModal(title,`<div class="form"><label>${esc(label)} <span class="req">*</span><input id="pm_v" value="${esc(value||'')}"${ph} autocomplete="off" data-keydown="pmTecla(event)"></label></div>`,
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="dados" data-click="_pm()">${esc(botao||'Guardar')}</button>`);
  _pm=()=>{const v=val('pm_v').trim();if(!v)return falhaCampo('pm_v','Escreve um nome.');closeModal();cb(v)};
  setTimeout(()=>{const e=document.getElementById('pm_v');if(e)e.focus()},50);
}
// Pede o nome (com um exemplo da árvore) e cria uma categoria vazia na árvore tk; grava e repinta.
// Recebe: tk — a árvore: 'cats' (pagamentos) ou 'catsIn' (receitas).
// Devolve: nada — abre o prompt; só ao guardar cria e grava.
function addCat(tk){promptModal('Nova categoria','Nome da categoria',null,v=>{const cs=db.settings[tk]||(db.settings[tk]={});if(!cs[v])cs[v]=[];save();render();toast('Categoria adicionada.')},tk==='catsIn'?'Garagem':'Jardim e piscina')}
/* Leva as escolhas guardadas por categoria (as exclusões dos totais, as colunas do
   Anexo F) das chaves antigas para as novas, ou tira-as. Vai chave a chave, e não
   por prefixo: «Obras/» apanhava também uma categoria chamada «Obras/Casa», que é
   outra.
   Recebe: o — o objeto das escolhas (pode faltar); pares — array de [antiga, nova],
   com nova null para tirar.
   Devolve: nada — muda o objeto. */
function moverChaves(o,pares){
  if(!o)return;
  pares.forEach(([a,n])=>{if(!Object.prototype.hasOwnProperty.call(o,a))return;if(n!=null)o[n]=o[a];delete o[a]});
}
/* Leva as escolhas de categorias e subcategorias para os nomes novos, ou tira-as, em
   cada objeto de escolhas pela chave dele: as exclusões dos totais, o identificador
   fixo das categorias que o IRS lê (settings.catIds, nas duas árvores — o id segue o
   nome novo, e a Declaração continua a reconhecê-las; rev. 5 §5.1, D19) e a coluna do
   Anexo F, que só existe na árvore dos pagamentos. O id só se move (não se tira).
   Recebe: tk — a árvore ('cats' ou 'catsIn'); pares — array de [de, para], cada um
   [categoria] ou [categoria, sub], com para null para tirar.
   Devolve: nada — muda db.settings.exclude, .catIds[tk] e .irsMapa. */
function moverEscolhas(tk,pares){
  const st=db.settings,com=f=>pares.map(([a,n])=>[f(a[0],a[1]),n?f(n[0],n[1]):null]);
  const chave=(c,sb)=>c+(sb?' / '+sb:'');
  moverChaves(st.exclude,com((c,sb)=>excKey(tk,c,sb)));
  /* o id só se move no mudar o nome: as categorias com id não se removem
     (catDoIrs; decisão do Martinho, contrato rev. 6 §6.6.1), e uma chave órfã
     sai no fillCats seguinte (dados.js:normCatIds) */
  if(st.catIds&&typeof st.catIds==='object')moverChaves(st.catIds[tk],com(chave).filter(([,n])=>n!=null));
  if(tk!=='cats')return;
  moverChaves(st.irsMapa,com(chave));
}
/* Os pares de moverEscolhas para uma categoria inteira: ela e cada subcategoria dela.
   Recebe: tk — a árvore; cat — a categoria; nova — o nome novo, ou null para tirar.
   Devolve: array de [de, para]. */
const paresDaCategoria=(tk,cat,nova)=>[[[cat],nova==null?null:[nova]]]
  .concat(((db.settings[tk]||{})[cat]||[]).map(sb=>[[cat,sb],nova==null?null:[nova,sb]]));
/* Renomeia uma categoria mantendo a ordem (reconstrói o objeto) e atualiza os
   movimentos, os planeados e os modelos dessa árvore que a usavam
   (txEMoldesDaArvore, N005) e as escolhas guardadas por nome (fora dos totais,
   coluna do Anexo F, e o id das categorias que o IRS lê, que segue o nome novo —
   D19). Ao gravar, os movimentos com o nome novo de uma categoria do IRS levam o id
   (dados.js:carimbarCatIrs, N006): outra conta da mesma casa continua a lê-los.
   Nome vazio ou igual só repinta; o nome de
   outra categoria que já existe não se aceita — fundia as duas e perdia as subcategorias.
   Recebe: tk — a árvore: 'cats' ou 'catsIn'; oldName — o nome atual;
   newName — o nome novo, tal como vem do campo (é-lhe feito trim).
   Devolve: nada — grava e repinta. */
function renameCat(tk,oldName,newName){
  newName=String(newName||'').trim();
  if(!newName||newName===oldName)return render();
  const cs=db.settings[tk]||{},out={};
  if(Object.prototype.hasOwnProperty.call(cs,newName)){render();return toast('Já há uma categoria com esse nome.')}
  moverEscolhas(tk,paresDaCategoria(tk,oldName,newName));
  Object.keys(cs).forEach(k=>{out[k===oldName?newName:k]=cs[k]});
  db.settings[tk]=out;
  txEMoldesDaArvore(tk).forEach(t=>{if(t.category===oldName)t.category=newName});
  save();render();toast('Categoria renomeada.');
}
// Apaga a categoria depois de confirmar com o impacto: os movimentos que a
// usavam ficam sem categoria nem subcategoria (não se apagam), e as escolhas
// dela (fora dos totais, coluna do Anexo F) saem com ela. Os planeados e os
// modelos dela também ficam sem categoria (txEMoldesDaArvore): os movimentos que
// nascerem deles não levam um nome que a árvore já não tem. A frase diz quantos
// movimentos, no singular ou no plural. Uma categoria que o IRS lê (com id,
// catDoIrs) não se remove: diz porquê e não faz nada (o ⋯ dela já não tem o «Apagar»).
// Recebe: tk — a árvore: 'cats' ou 'catsIn'; k — o nome da categoria.
// Devolve: nada — abre a confirmação; só ao confirmar apaga e grava.
function delCat(tk,k){
  if(catDoIrs(tk,k,''))return toast(notaNaoRemove(false));
  const used=treeTx(tk).filter(t=>t.category===k).length;
  confirmModal('Apagar categoria',`Apagar «${esc(k)}»?${used?` ${used===1?'1 movimento fica':used+' movimentos ficam'} sem categoria.`:''}`,()=>{
    moverEscolhas(tk,paresDaCategoria(tk,k,null));
    delete db.settings[tk][k];
    txEMoldesDaArvore(tk).forEach(t=>{if(t.category===k){t.category='';t.sub=''}});
    save();render();toast('Categoria apagada.');
  });
}
// Pede o nome e junta uma subcategoria à categoria k (ignora repetidas); grava e repinta.
// Recebe: tk — a árvore: 'cats' ou 'catsIn'; k — o nome da categoria.
// Devolve: nada — abre o prompt; só ao guardar cria e grava.
function addSub(tk,k){promptModal('Nova subcategoria','Nome da subcategoria',null,v=>{
  const cs=db.settings[tk]||(db.settings[tk]={}),l=cs[k]||(cs[k]=[]);
  if(l.indexOf(v)<0)l.push(v);save();render();toast('Subcategoria adicionada.')},'Canalização')}
/* Muda o nome de uma subcategoria via prompt: atualiza a lista, os movimentos,
   os planeados e os modelos que a usavam (txEMoldesDaArvore, N005) e leva as
   escolhas dela (fora dos totais, coluna do Anexo F, o id do IRS — D19) para o
   nome novo. O nome de outra subcategoria da mesma categoria
   não se aceita: ficavam duas iguais.
   Recebe: tk — a árvore: 'cats' ou 'catsIn'; k — o nome da categoria;
   old — o nome atual da subcategoria.
   Devolve: nada — abre o prompt; só ao guardar renomeia e grava. */
function renameSub(tk,k,old){
  promptModal('Mudar o nome da subcategoria','Nome da subcategoria',old,nn=>{
    nn=String(nn||'').trim();if(!nn||nn===old)return;
    const cs2=db.settings[tk]||{},l=cs2[k]||[];
    if(l.indexOf(nn)>-1)return toast('Já há uma subcategoria com esse nome.');
    const i=l.indexOf(old);if(i>-1)l[i]=nn;
    txEMoldesDaArvore(tk).forEach(t=>{if(t.category===k&&t.sub===old)t.sub=nn});
    moverEscolhas(tk,[[[k,old],[k,nn]]]);
    save();render();toast('Subcategoria renomeada.');
  },'Canalização');
}
/* As despesas (e os moldes dos planeados e dos modelos) de uma subcategoria cuja
   coluna do Anexo F muda quando ela sai: a coluna que tinham pela subcategoria (ou
   por estar fora dos totais) e a que passariam a ter pela categoria (N043). As
   subcategorias de origem que dizem «isto não se deduz» dentro de uma categoria que
   deduz (Condomínio › Fundo de reserva, Manutenção e reparações › Eletrodomésticos,
   Obras e benfeitorias › Remodelação) e as que deixam a confirmar são as que contam.
   Uma despesa com a coluna escolhida à mão não muda.
   Recebe: tk — a árvore ('cats'; nas receitas não há colunas); k — a categoria;
   sb — a subcategoria.
   Devolve: array de {t, col, depois, molde} — o objeto (movimento, ou tx de um
   molde), a coluna de agora, a da categoria, e se é de um molde. */
function subColunasQueMudam(tk,k,sb){
  if(tk!=='cats')return [];
  const moldes=new Set((db.recurring||[]).concat(db.templates||[]).map(x=>x&&x.tx).filter(Boolean));
  const out=[];
  txEMoldesDaArvore(tk).forEach(t=>{
    if(t.kind!=='expense'||t.category!==k||t.sub!==sb)return;
    const antes=irsColunaDe(t).col,depois=irsColunaDe(Object.assign({},t,{sub:''})).col;
    if(antes!==depois)out.push({t:t,col:antes,depois:depois,molde:moldes.has(t)});
  });
  return out;
}
/* A frase da confirmação de apagar uma subcategoria sobre o Anexo F (N043): as
   despesas que mudariam de coluna ficam com a que tinham, escrita em cada uma.
   Recebe: muda — o que o subColunasQueMudam devolve.
   Devolve: o texto (já escapado, com o espaço à frente), ou '' sem despesas. */
function fraseColunasQueFicam(muda){
  const mv=muda.filter(x=>!x.molde),n=mv.length;
  if(!n)return '';
  const cols=[...new Set(mv.map(x=>x.col))],depois=[...new Set(mv.map(x=>x.depois))];
  const para=depois.length===1?` e não ${n===1?'passa':'passam'} a «${esc(irsColunaNome(depois[0]))}»`:'';
  if(cols.length===1)return ` No Anexo F, ${n===1?'a despesa continua':'as '+n+' despesas continuam'} em «${esc(irsColunaNome(cols[0]))}»${para}: a coluna fica escrita ${n===1?'nela':'em cada uma'}.`;
  return ` No Anexo F, as ${n} despesas ficam com a coluna que tinham${para}: a coluna fica escrita em cada uma.`;
}
// Apaga a subcategoria depois de confirmar com o impacto: sai da lista, dos
// movimentos, dos planeados e dos modelos que a usavam (ficam só sem
// subcategoria) e das escolhas guardadas. Uma despesa cuja coluna do Anexo F
// mudava sem a subcategoria fica com a que tinha, escrita no próprio movimento
// (t.irsCol, 'nao' e 'confirmar' incluídos — N043), e a confirmação di-lo.
// A frase diz quantos, no singular ou no plural. Uma subcategoria que o IRS lê
// (com id, catDoIrs) não se remove: diz porquê e não faz nada.
// Recebe: tk — a árvore: 'cats' ou 'catsIn'; k — o nome da categoria;
// sb — o nome da subcategoria.
// Devolve: nada — abre a confirmação; só ao confirmar apaga e grava.
function delSub(tk,k,sb){
  if(catDoIrs(tk,k,sb))return toast(notaNaoRemove(true));
  /* apagar categoria e etiqueta confirmam com o impacto; a subcategoria
     executava logo — a mesma ação, na mesma página, ora protegia ora não */
  const usados=treeTx(tk).filter(t=>t.category===k&&t.sub===sb).length;
  const frase=fraseColunasQueFicam(subColunasQueMudam(tk,k,sb));
  confirmModal('Apagar subcategoria',`«${esc(sb)}» sai de ${esc(k)}${usados?` e de ${usados===1?'1 movimento que a usa':usados+' movimentos que a usam'}`:''}.${frase}`,()=>{
    /* a coluna fica escrita antes de a subcategoria sair (a regra dela vai-se com ela) */
    subColunasQueMudam(tk,k,sb).forEach(x=>{x.t.irsCol=x.col});
    moverEscolhas(tk,[[[k,sb],null]]);
    const cs=db.settings[tk]||{};cs[k]=(cs[k]||[]).filter(x=>x!==sb);
    txEMoldesDaArvore(tk).forEach(t=>{if(t.category===k&&t.sub===sb)t.sub=''});
    save();render();toast('Subcategoria apagada.');
  });
}
/* As categorias e subcategorias que o IRS lê e que têm hoje um nome que não é o de
   origem, por árvore: as subcategorias (o nome de agora e o de origem, dentro do
   nome de agora da categoria) e as categorias (o nome de agora, o de origem e as
   subcategorias delas já com o nome de origem). É o que o «Repor categorias» leva
   de volta ao nome de origem (N073).
   Devolve: array de {tk, cat, sub, para, subs} — numa subcategoria, cat e sub são
   os nomes de agora e para o de origem da sub; numa categoria, sub é '', para o
   nome de origem e subs as subcategorias (com os nomes que ficam). As subcategorias
   vêm primeiro. */
function catsDoIrsRenomeadas(){
  const subs=[],cats=[];
  ['cats','catsIn'].forEach(tk=>{
    const ids=(db.settings.catIds&&db.settings.catIds[tk])||{},ori=CATS_IRS_ORIGEM[tk];
    const aqui=chavesDaArvore(db.settings[tk]),origem=chavesDaArvore(tk==='catsIn'?CATS_IN0:CATS0);
    const novoSub={};
    Object.keys(ids).forEach(k=>{
      const id=ids[k],o=Object.keys(ori).find(x=>ori[x]===id),s=aqui.get(k),so=o?origem.get(o):null;
      if(!s||!so)return;
      if(s.sub){if(s.sub!==so.sub){subs.push({tk:tk,cat:s.cat,sub:s.sub,para:so.sub});novoSub[k]=so.sub}}
      else if(s.cat!==so.cat)cats.push({tk:tk,cat:s.cat,sub:'',para:so.cat});
    });
    cats.filter(x=>x.tk===tk).forEach(x=>{
      x.subs=((db.settings[tk]||{})[x.cat]||[]).map(sb=>novoSub[x.cat+' / '+sb]||sb);
    });
  });
  return subs.concat(cats);
}
// Repõe as duas árvores nas listas de origem, após confirmação. As categorias
// que o IRS lê voltam com o identificador de origem (dados.js:catIdsDeOrigem):
// sem ele, as Rendas repostas ficavam sem id, e a Declaração deixava de as
// reconhecer (D19). As que tinham outro nome voltam ao de origem com os
// movimentos, os planeados e os modelos delas e com as escolhas (fora dos
// totais, coluna do Anexo F) — senão os movimentos ficavam com um nome que a
// árvore reposta não tem, e as rendas saíam todas da Declaração (N073); a
// confirmação diz quais. Os movimentos das categorias que a pessoa criou mantêm
// o texto.
// Devolve: nada — abre a confirmação; só ao confirmar repõe e grava.
function resetCats(){
  const ren=catsDoIrsRenomeadas();
  const lista=ren.map(x=>x.sub?`«${esc(x.cat+' › '+x.sub)}» volta a «${esc(x.para)}»`:`«${esc(x.cat)}» volta a «${esc(x.para)}»`);
  const frase=ren.length?` ${lista.length===1?'O nome que mudaste numa categoria que o IRS lê volta ao de origem':'Os nomes que mudaste nas categorias que o IRS lê voltam aos de origem'}, com os movimentos, os planeados e os modelos (${lista.join('; ')}): continuam a contar no IRS.`:'';
  confirmModal('Repor categorias','Volta às listas de origem (receitas e pagamentos). As categorias que criaste desaparecem, e os movimentos delas mantêm o texto.'+frase,()=>{
    catsDoIrsRenomeadas().forEach(x=>{
      if(x.sub){
        moverEscolhas(x.tk,[[[x.cat,x.sub],[x.cat,x.para]]]);
        txEMoldesDaArvore(x.tk).forEach(t=>{if(t.category===x.cat&&t.sub===x.sub)t.sub=x.para});
      }else{
        moverEscolhas(x.tk,[[[x.cat],[x.para]]].concat(x.subs.map(sb=>[[x.cat,sb],[x.para,sb]])));
        txEMoldesDaArvore(x.tk).forEach(t=>{if(t.category===x.cat)t.category=x.para});
      }
    });
    db.settings.cats=JSON.parse(JSON.stringify(CATS0));db.settings.catsIn=JSON.parse(JSON.stringify(CATS_IN0));
    db.settings.catIds=catIdsDeOrigem(db.settings.cats,db.settings.catsIn);
    save();render();toast('Categorias repostas.');
  });
}
/* ===== IRS e dedução ===== */
/* As chaves do mapa categoria → coluna, pela ordem em que a subpágina as
   desenha: a categoria, e logo a seguir cada «Categoria / Sub». É a mesma
   lista dos dois lados (a tabela das categorias desenha um menu por chave —
   colunaDoAnexo —, setIrsMapa lê-os pela posição), porque o sel chama o
   onchange pelo nome e sem dizer qual foi.
   Devolve: a lista de chaves (array de strings), pela ordem das categorias de pagamentos. */
const irsMapaChaves=()=>{const cs=cats(),l=[];Object.keys(cs).forEach(k=>{l.push(k);(cs[k]||[]).forEach(sb=>l.push(k+' / '+sb))});return l};
/* Grava a coluna do Anexo F de uma categoria ou subcategoria no mapa das
   definições. Vazio apaga a regra: a categoria fica a confirmar em cada despesa
   (irs-papeis.js:irsColunaDe, origem 'omissao'), a subcategoria volta a seguir a
   categoria. Numa chave com regra de origem (IRS_MAPA0) apagar não chegava — o
   fillCats repunha a regra na leitura seguinte —, e o vazio grava-se: 'confirmar'
   numa categoria, dados.js:IRS_MAPA_HERDA («Como a categoria») numa
   subcategoria. Aceita as colunas do Anexo F, 'confirmar' (IRS_MAPA_VALORES, D61)
   e o IRS_MAPA_HERDA (o mesmo que o vazio):
   «A confirmar em cada despesa» é uma escolha, e não só a omissão. Sem argumentos — é assim que os
   menus da subpágina chamam, porque o sel chama o onchange pelo nome e sem
   dizer qual foi (componentes.js:selPick) — lê todos os menus pela posição
   (irsMapaChaves) e grava o que mudou, como imovel.js:liveLoanAll faz com as
   hipotecas. Só toca nos menus que existem no ecrã: fora da subpágina não
   apaga nada.
   Recebe: chave (opcional) — 'Categoria' ou 'Categoria / Sub'; col (opcional)
   — o id da coluna (de IRS_MAPA_VALORES), ou '' para apagar a regra.
   Devolve: nada — grava em db.settings.irsMapa e redesenha. */
function setIrsMapa(chave,col){
  db.settings.irsMapa=db.settings.irsMapa||JSON.parse(JSON.stringify(IRS_MAPA0));
  const m=db.settings.irsMapa,valida=v=>!v||v===IRS_MAPA_HERDA||IRS_MAPA_VALORES.some(c=>c[0]===v);
  /* o vazio de uma chave com regra de origem grava-se: 'confirmar' numa categoria (o
     mesmo que a omissão), IRS_MAPA_HERDA numa subcategoria (segue a categoria);
     apagada, a regra de origem voltava no fillCats seguinte */
  const deOrigem=k=>Object.prototype.hasOwnProperty.call(IRS_MAPA0,k),ehCat=k=>Object.prototype.hasOwnProperty.call(cats(),k);
  const poe=(k,v)=>{
    if(v&&v!==IRS_MAPA_HERDA)m[k]=v;
    else if(deOrigem(k)&&ehCat(k))m[k]='confirmar';
    else if(deOrigem(k)&&k.indexOf(' / ')>0)m[k]=IRS_MAPA_HERDA;
    else delete m[k];
  };
  /* o que o menu mostra: o «Como a categoria» gravado é o vazio */
  const atual=k=>m[k]===IRS_MAPA_HERDA?'':(m[k]||'');
  if(chave!==undefined){if(!valida(col))return;poe(chave,col||'')}
  else irsMapaChaves().forEach((k,i)=>{
    const e=document.getElementById('irsm_'+i);if(!e)return;
    const v=e.value||'';if(valida(v)&&atual(k)!==v)poe(k,v);
  });
  save();render();
}
/* Repõe o mapa de origem (IRS_MAPA0) depois de confirmar: as regras que
   mudaste aqui desaparecem; as colunas escolhidas na ficha de cada despesa
   ficam, porque são do movimento e não do mapa.
   Devolve: nada — abre a confirmação; só ao confirmar repõe e grava. */
function resetIrsMapa(){
  confirmModal('Repor colunas','Volta às regras de origem do Anexo F. As colunas que mudaste aqui desaparecem; as escolhidas na ficha de cada despesa ficam.',()=>{
    db.settings.irsMapa=JSON.parse(JSON.stringify(IRS_MAPA0));save();render();toast('Colunas repostas.');
  });
}
// Pede o nome e cria uma etiqueta (ignora repetidas); grava e repinta.
// Devolve: nada — abre o prompt; só ao guardar cria e grava.
function addTag(){promptModal('Nova etiqueta','Nome da etiqueta',null,v=>{
  const l=db.settings.tags||(db.settings.tags=[]);
  if(l.indexOf(v)<0)l.push(v);save();render();toast('Etiqueta adicionada.')},'Obras de 2026')}
// Apaga a etiqueta depois de confirmar com o impacto: sai das definições e de
// todos os movimentos que a tinham. A frase diz de quantos, no singular ou no
// plural.
// Recebe: g — o nome da etiqueta.
// Devolve: nada — abre a confirmação; só ao confirmar apaga e grava.
function delTag(g){
  const used=db.transactions.filter(t=>(t.tags||[]).indexOf(g)>-1).length;
  confirmModal('Apagar etiqueta',`Apagar «${esc(g)}»?${used?` Sai de ${used===1?'1 movimento':used+' movimentos'}.`:''}`,()=>{
    db.settings.tags=(db.settings.tags||[]).filter(x=>x!==g);
    db.transactions.forEach(t=>{t.tags=(t.tags||[]).filter(x=>x!==g)});
    // e sai do filtro dos Movimentos, se estava escolhida (lista-movimentos.js:txEtiq)
    if(typeof txEtiq!=='undefined')txEtiq=txEtiq.filter(x=>x!==g);
    save();render();toast('Etiqueta apagada.');
  });
}


/* ======================= FILTROS COMUNS =======================
   Um conjunto de escolhas com nome — "T2 Lisboa · rendas", "Só despesas do
   Manel" — definido uma vez e aplicado onde há o que aplicar: os Movimentos
   usam tudo (os chips do painel e da fila), a visão geral só o imóvel (o
   seletor do painel dela). Não guarda proprietário: o filtro global de
   proprietário saiu (ambito.js); um filtro de antes com «owner» guarda-o
   ainda, mas ninguém o lê, e ao editá-lo a chave sai (fcGuardar). */

// A lista de filtros comuns guardada nas definições ([] enquanto não houver).
// Devolve: o array de filtros de db.settings.filters ([] novo se ainda não houver).
function filtrosComuns(){return db.settings.filters||[]}

/* Subpágina «Filtros comuns»: o que são, «Novo filtro comum», e cada filtro
   numa lista — o nome e o resumo das escolhas (tocar abre a edição) e o
   botão de apagar, que apaga logo com «Anular» (delFiltroComum). Sem nenhum,
   o vazio com o botão de criar o primeiro.
   Recebe: nada.
   Devolve: o HTML (texto) da subpágina, sem o Voltar. */
function vFiltrosComuns(){
  const list=filtrosComuns();
  const novo=`<button type="button" class="btn primary" data-toca="camada" data-click="fcModal()">${ic('plus',18)} Novo filtro comum</button>`;
  if(!list.length)return `<p class="def-intro">Um filtro comum guarda um conjunto de escolhas — imóvel, tipo, categoria, datas — para aplicares num toque, nos filtros dos Movimentos e da visão geral.</p>
    <div class="empty"><b>Ainda não tens nenhum</b>Define-o uma vez e aplica-o em qualquer vista que filtre.<div>${novo}</div></div>`;
  return `<div class="def-cab"><p class="def-intro">Aplicam-se nos filtros dos Movimentos e da visão geral; cada vista usa só o que lhe diz respeito.</p><span class="def-cab-acoes">${novo}</span></div>
    <section class="card def-lista">${list.map(f=>`<div class="def-filtro">
      <button type="button" class="linha def-linha" data-toca="camada" data-click="fcModal('${jsq(f.id)}')">
        <span class="ic">${ic('filter',20)}</span>
        <span class="txt"><b class="u-d-block">${esc(f.name)}</b><span class="small">${esc(fcResumo(f)||'Sem escolhas — aplicá-lo limpa os filtros')}</span></span></button>
      <button type="button" class="btn so-icone ghost" aria-label="Apagar o filtro ${esc(f.name)}" data-toca="dados" data-risco="destroi" data-click="delFiltroComum('${jsq(f.id)}')">${ic('trash',18)}</button></div>`).join('')}</section>`;
}

// Resumo das escolhas de um filtro numa linha, separadas por «·»;
// devolve '' quando o filtro não fixa nada.
// Um «owner» de um filtro de antes não entra: já não se aplica.
// Recebe: f — o filtro comum (objeto {kind,prop,cat,sub,de,ate,…}).
// Devolve: o resumo em texto; '' se o filtro não fixar nada.
function fcResumo(f){
  const p=[];
  if(f.kind)p.push(nomeDoTipo(f.kind));
  if(f.prop){const pr=prop(f.prop);p.push(pr?pr.name:f.prop)}
  if(f.cat)p.push(f.cat);
  if(f.sub)p.push(f.sub);
  if(f.de||f.ate)p.push(f.de&&f.ate?dPT(f.de)+' → '+dPT(f.ate):f.de?'desde '+dPT(f.de):'até '+dPT(f.ate));
  return p.join(' · ');
}

let fcForm=null;
// Abre o modal de criar (sem id) ou editar um filtro comum; trabalha numa
// cópia (fcForm) — nada é gravado até fcGuardar.
// Recebe: id (opcional) — o id do filtro a editar; sem ele cria um novo.
// Devolve: nada — abre o modal.
function fcModal(id){
  const f=filtrosComuns().find(x=>x.id===id);
  fcForm=f?JSON.parse(JSON.stringify(f)):{id:uid(),name:'',kind:'',prop:'',cat:'',sub:'',de:'',ate:''};
  openModal(f?'Editar filtro comum':'Novo filtro comum',fcCorpo(),
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="dados" data-click="fcGuardar()">Guardar</button>`);
}
/* Corpo do modal do filtro: nome, tipo, imóvel, categoria, subcategoria e
   datas (sem proprietário: ver FILTROS COMUNS). As categorias dependem do
   tipo escolhido (as dívidas usam a árvore das despesas), daí mudar o tipo
   repintar o formulário.
   Devolve: o HTML (texto) do corpo do modal, gerado a partir de fcForm. */
function fcCorpo(){
  const kinds=[{v:'',label:'Todos os tipos'},{v:'income',label:'Receitas'},{v:'expense',label:'Despesas'},{v:'loan',label:'Pagamentos da hipoteca'},{v:'debt',label:'Empréstimos'}];
  const props=[{v:'',label:'Todos os imóveis'}].concat(db.properties.map(p=>({v:p.id,label:p.name})));
  const tree=allCats(fcForm.kind==='debt'?'expense':fcForm.kind);
  const catOpts=[{v:'',label:'Todas as categorias'}].concat(Object.keys(tree).map(c=>({v:c,label:c})));
  const subs=fcForm.cat?(tree[fcForm.cat]||[]):[];
  /* a categoria vai sozinha, a toda a largura; com subcategorias, as duas lado a lado */
  const cat=`<label>Categoria${sel('fc_cat',fcForm.cat,catOpts,'fcColher','rascunho')}</label>`;
  return `<div class="form">
    <label>Nome <span class="req">*</span><input id="fc_name" value="${esc(fcForm.name)}" placeholder="Ex: T2 Lisboa · rendas" autocomplete="off" data-input="fcColher(1)"></label>
    <div class="row"><label>Tipo${sel('fc_kind',fcForm.kind,kinds,'fcColher','rascunho')}</label>
      <label>Imóvel${sel('fc_prop',fcForm.prop,props,'fcColher','rascunho')}</label></div>
    ${subs.length?'<div class="row">'+cat+`<label>Subcategoria${sel('fc_sub',fcForm.sub,[{v:'',label:'Todas'}].concat(subs.map(x=>({v:x,label:x}))),'fcColher','rascunho')}</label></div>`:cat}
    <div class="row lado-a-lado"><label>De<input id="fc_de" type="date" value="${esc(fcForm.de||'')}" data-change="fcColher()"></label>
      <label>Até<input id="fc_ate" type="date" value="${esc(fcForm.ate||'')}" data-change="fcColher()"></label></div>
    <div class="hint">Deixa em branco o que não quiseres fixar. Cada vista aplica só o que lhe diz respeito.</div>
  </div>`;
}
/* soFormulario: escrever no nome não repinta (perdia o foco a cada tecla);
   mudar tipo ou categoria repinta, porque as opções seguintes dependem
   Recebe: soFormulario (opcional) — verdadeiro quando a chamada vem de
   escrever no nome: colhe sem repintar.
   Devolve: nada — copia os campos do modal para fcForm (e repinta o corpo
   se o tipo ou a categoria mudarem). */
function fcColher(soFormulario){
  fcForm.name=val('fc_name');
  const kindNovo=val('fc_kind')||'',catNova=val('fc_cat')||'';
  const repinta=!soFormulario&&(kindNovo!==fcForm.kind||catNova!==fcForm.cat);
  if(catNova!==fcForm.cat)fcForm.sub='';
  fcForm.kind=kindNovo;fcForm.cat=catNova;
  fcForm.prop=val('fc_prop')||'';
  fcForm.sub=val('fc_sub')||fcForm.sub||'';fcForm.de=val('fc_de')||'';fcForm.ate=val('fc_ate')||'';
  if(repinta){const t=modalTop();if(t){const b=modalBodyEl();if(b){b.innerHTML=fcCorpo();marcarDatasVazias(b)}}}
}
// Guarda o filtro do modal: colhe o formulário, exige nome, tira o «owner»
// de um filtro de antes, substitui (ou acrescenta) em db.settings.filters e
// fecha com um toast.
// Devolve: nada — grava nas definições e fecha o modal (ou avisa se faltar o nome).
function fcGuardar(){
  fcColher();
  if(!String(fcForm.name||'').trim())return falhaCampo('fc_name','Dá um nome ao filtro.');
  delete fcForm.owner;
  const outros=filtrosComuns().filter(x=>x.id!==fcForm.id),novo=outros.length===filtrosComuns().length;
  db.settings.filters=outros.concat([fcForm]);
  save();closeModal();render();toast(novo?'Filtro comum adicionado.':'Filtro comum guardado.');
}
// Apaga um filtro comum sem pedir confirmação — o toast traz Desfazer,
// que repõe a cópia guardada.
// Recebe: id — o id do filtro a apagar.
// Devolve: nada — apaga, grava e mostra o toast com Desfazer.
function delFiltroComum(id){
  const f=filtrosComuns().find(x=>x.id===id);if(!f)return;
  const copia=JSON.parse(JSON.stringify(f));
  db.settings.filters=filtrosComuns().filter(x=>x.id!==id);
  save();render();
  comDesfazer('Filtro comum apagado.',()=>{db.settings.filters=(db.settings.filters||[]).concat([copia])});
}

/* O aplicador: cada vista pega no que lhe diz respeito — os Movimentos tudo,
   a visão geral o imóvel. O «owner» de um filtro de antes ignora-se: não há
   filtro de proprietário (ambito.js).
   Recebe: id — o id do filtro comum a aplicar.
   Devolve: nada — muda os filtros da vista ativa e repinta. */
function aplicarFiltroComum(id){
  const f=filtrosComuns().find(x=>x.id===id);if(!f)return;
  if(tab==='transactions'){
    txFilter=f.kind||'';txProp=f.prop||'';
    // um filtro comum não guarda etiquetas: as escolhidas saem, senão somavam-se a ele
    if(typeof txEtiq!=='undefined')txEtiq=[];
    txCat=f.cat||'';txSub=f.sub||'';txDe=f.de||'';txAte=f.ate||'';
    if(typeof txRerender==='function')txRerender();else render();   // a repintura curta é dos Movimentos
    toast('Filtro «'+f.name+'» aplicado.');return;
  }
  // a visão geral (o seletor do painel dela): aplica-se o imóvel
  if(tab==='dashboard')dashProp=f.prop||'';
  render();toast('Filtro «'+f.name+'» aplicado — '+(f.cat||f.kind||f.de||f.ate?'esta vista usa só o imóvel.':'feito.'));
}
// Selector "aplicar um filtro comum" para meter num funil de filtros; devolve
// '' enquanto não houver filtros. fn é o onchange (por omissão onFcAplicar).
// Recebe: fn (opcional) — o nome (texto) da função global a chamar no onchange;
// por omissão 'onFcAplicar'.
// Devolve: o HTML (texto) do seletor; '' enquanto não houver filtros.
function fcSelector(fn){
  const list=filtrosComuns();
  if(!list.length)return '';
  return `<label>Filtro comum${sel('fcAplicar','',[{v:'',label:'— aplicar um filtro comum —'}].concat(list.map(f=>({v:f.id,label:f.name}))),fn||'onFcAplicar','vista')}</label>`;
}
// onchange do selector: aplica o filtro escolhido (a opção vazia não faz nada).
// Devolve: nada — aplica o filtro escolhido na vista ativa.
function onFcAplicar(){const v=val('fcAplicar');if(v)aplicarFiltroComum(v)}
