/* ================= VISÃO GERAL (serviço dashboard) ================= */
/* O painel: o «Pede atenção», os cartões dos indicadores, os gráficos, o
   donut das despesas por categoria, o Portefólio e as despesas sem imóvel.
   Veio de vistas.js quando a app passou a serviços; regista-se no fim
   (servicos.js:registarServico). As regras de aspeto vivem na secção
   «redesign: 1.3.1» do web/estilos.css (classes .vg-…). */
/* visão geral: o imóvel (ou grupo, ou proprietário) em foco, e o filtro comum
   quando os há — o painel do vistas.js:anaPanelPadrao, com as opções da Visão
   geral (dashOpcoesImovel), que são as únicas com proprietários.
   Devolve: string HTML do painel de análise (vistas.js:anaPanel). */
function dashBar(){return anaPanel(`<div class="u-w-100pc">${sel('dashPropSel',dashProp,dashOpcoesImovel(),'onDashProp','vista')}</div>`,true)}
/* O painel do filtro enquanto não há movimentos (o ticket de QA f6b36a57):
   o botão do cabeçalho acendia-se e não abria nada, porque a vista vazia (a
   jornada, o «Ainda não há dados», o «Ainda não há nada registado») não
   desenhava o seletor. Abre-se na mesma, sem o seletor, que não teria o que
   filtrar, com a frase que diz porquê e o caminho para o primeiro movimento:
   o «Adicionar movimento» com a condição do + (acessos.js:ACOES_DE_ADICIONAR),
   e só com os Movimentos ligados nesta conta.
   Devolve: string HTML do painel (vistas.js:anaPanel). */
function dashBarVazia(){
  const pode=servicoLigado('transactions')&&(podeSemImovel()||casasComo('tx.add').length>0);
  return anaPanel(`<div class="fp-vazio"><b>Ainda não há movimentos</b>O filtro escolhe o imóvel, o grupo ou o proprietário que a Visão geral mostra, e os números saem dos movimentos. Adiciona o primeiro para começares.${pode?'<div><button type="button" class="btn primary" data-toca="camada" data-click="anaApply();newTxPick()">Adicionar movimento</button></div>':''}</div>`)}
/* As opções do seletor da Visão geral: as das análises (vistas.js:anaOpcoesImovel
   — todos, cada imóvel do âmbito e, depois de uma linha, os grupos) e, depois de
   outra linha, os proprietários: «Os meus» (os imóveis de que sou dono ou
   comproprietário) e cada proprietário com quem partilho
   (pessoas.js:donosComPartilha), que filtram os imóveis de que essa pessoa é
   comproprietária (registos.js:pidProps, 'g:o:UID'). Entra só quem tem algum
   imóvel no âmbito: um proprietário com quem só tenho uma ligação dava uma
   vista vazia, que o vDashboard larga — uma porta para lado nenhum. Sem
   ninguém assim, não há secção, e «Os meus» também não. As Projeções e a
   Avaliação escolhem do anaOpcoesImovel, sem proprietários. Os imóveis
   vendidos antes do primeiro mês dos gráficos (os últimos 12) ficam de fora,
   menos o que está em foco (D33).
   Recebe: nada.
   Devolve: array de {v, label} (com os {div:true} antes dos grupos e dos proprietários). */
function dashOpcoesImovel(){
  const h=today();let y=Number(h.slice(0,4)),m=Number(h.slice(5,7))-11;
  if(m<1){m+=12;y--}
  const ops=anaOpcoesImovel(dashProp,y+'-'+String(m).padStart(2,'0')+'-01');
  const outros=(servicoLigado('owners')?donosComPartilha():[]).filter(o=>pidProps('g:o:'+o.id).length);
  if(!outros.length)return ops;
  const meus=pidProps('g:o:'+DONO_EU).length?[{v:'g:o:'+DONO_EU,label:'Os meus'}]:[];
  return ops.concat([{div:true}],meus,outros.map(o=>({v:'g:o:'+o.id,label:'Proprietário · '+o.name})));
}
/* O nome do que está em foco na Visão geral, para o título do cartão do
   Portefólio: o imóvel, «Grupo · Família», «Proprietário · Ana Costa» ou «Os
   meus imóveis».
   Recebe: pid — o valor do seletor (um imóvel, 'g:ID' ou 'g:o:UID'; vazio para todos).
   Devolve: o nome (texto, por escapar); '' sem nada em foco. */
function dashNomeDoFoco(pid){
  if(!pid)return '';
  const dono=pidDono(pid);
  if(dono)return dono===DONO_EU?'Os meus imóveis':'Proprietário · '+((owner(dono)||{}).name||'');
  if(String(pid).startsWith('g:'))return 'Grupo · '+((grp(String(pid).slice(2))||{}).name||'');
  return propName(pid);
}
/* As séries dos dois gráficos mês a mês da Visão geral numa janela de meses
   (metricas.js:janelaMeses): o registado de cada tipo em cada mês
   (mensalNaJanela, na quota do proprietário filtrado) e o cashflow acumulado,
   que recomeça em janeiro (a decisão do Martinho de 2026-11-01). Os meses da
   janela de um ano anterior são o acumulado DESSE ano, a contar de janeiro —
   dezembro de 2025 é o cashflow de 2025 inteiro, com os meses de antes da
   janela —, e de janeiro em diante o do ano corrente, cujo último mês bate
   com o cartão «Fluxo de caixa» (metrics(YEAR).cf). Por isso as séries contam-se
   desde janeiro do primeiro ano da janela e cortam-se no fim.
   Recebe: janela — array de {y, m}, do mais antigo para o mais recente
   (janelaMeses); pid — o imóvel, 'g:ID' ou 'g:o:UID' em foco; vazio/null para
   o âmbito todo.
   Devolve: {inc, exp, ln, am, cum} — cada um um número por mês da janela, em
   euros: as receitas, as despesas, as prestações e as amortizações
   antecipadas (positivas) e o cashflow acumulado do ano de cada mês. */
function vgSeriesDaJanela(janela,pid){
  if(!janela.length)return {inc:[],exp:[],ln:[],am:[],cum:[]};
  const ult=janela[janela.length-1],todos=mesesAte(ult.y,ult.m,janela.length+janela[0].m-1);
  const v=k=>mensalNaJanela(todos,pid,k,true),inc=v('income'),exp=v('expense'),ln=v('loan'),am=v('amort');
  let acc=0;const cum=todos.map((x,i)=>acc=(x.m===1?0:acc)+inc[i]-exp[i]-ln[i]-am[i]);
  const corta=a=>a.slice(-janela.length);
  return {inc:corta(inc),exp:corta(exp),ln:corta(ln),am:corta(am),cum:corta(cum)};
}
// muda o imóvel (ou grupo) em foco na visão geral
// Devolve: nada — redesenha a vista.
function onDashProp(){dashProp=val('dashPropSel')||'';render()}
/* Visão geral, pela ordem do canvas de 2026-10 (Main, M-Inicio): o «Pede
   atenção» (pedeAtencao), os quatro indicadores do ano (com evolução ao
   toque), o aviso das despesas sem imóvel, as entradas e saídas e o cashflow
   acumulado dos últimos 12 meses (vgSeriesDaJanela), as despesas por
   categoria, o cashflow por imóvel e a renda por contrato, e o Portefólio
   ao lado das contas entre proprietários.
   Cada fila é um .cols: a nuvem parte-as em blocos arrumáveis e dá a cada
   cartão a largura da fila — metade com dois, um terço com três
   (cloud/painel.js). Os rácios de rentabilidade vivem na Avaliação. Respeita o
   imóvel, o grupo ou o proprietário em foco (dashOpcoesImovel: um proprietário
   é o conjunto dos imóveis de que é comproprietário, e não o filtro global de
   antes, que saiu — ambito.js), e os valores são por inteiro.
   Devolve: string com o HTML completo da vista. */
function vDashboard(){
  if(dashProp&&!pidProps(dashProp).length)dashProp='';
  const pid=dashProp||null,m=metrics(YEAR,pid,{share:true});
  const dpName=dashNomeDoFoco(pid);
  /* Sem movimentos, a vista é a jornada (cloud/guia.js:jornadaInicial): os
     passos com o atual em destaque, mais o portefólio quando há imóveis — em
     vez de quatro indicadores a 0 € e dois gráficos vazios, que não dizem
     nada a quem ainda não registou nada, e em vez do vazio de baixo, que só
     pedia o imóvel. A marca <!--jornada--> diz ao guia que não insira o
     cartão outra vez. A base não conhece a nuvem por garantia: sem a função
     (ou com a jornada dispensada, que a faz devolver '') fica o de sempre.
     A espera do servidor ganha: antes do primeiro estado não se afirma nada. */
  if(!db.transactions.length&&!souSoColaborador()&&typeof jornadaInicial==='function'){
    const jornada=jornadaInicial();
    if(jornada)return esperaDoServidor()||'<!--jornada-->'+dashBarVazia()+pedeAtencao()+jornada+portefolioInicial(m);
  }
  /* o primeiro passo é um imóvel, e o botão é do serviço dos Imóveis: com ele
     desligado nesta conta o botão não se escreve, e a frase diz quem o liga */
  if(!db.properties.length&&!db.transactions.length)
    return esperaDoServidor()||dashBarVazia()+`<div class="empty"><b>Ainda não há nada registado</b>${servicoLigado('properties')?'Começa por adicionar um imóvel'+(podeExemplo()?', ou carrega dados de exemplo':'')+'.':fraseServicoDesligado('properties')}
      <div class="toolbar u-jc-center u-mt-16px">
      ${servicoLigado('properties')?`<button class="btn primary" data-toca="camada" data-click="propModal()">Adicionar imóvel</button>`:''}
      ${podeExemplo()?`<button class="btn" data-toca="dados" data-click="seed()">Carregar exemplo</button>`:''}</div></div>`;
  /* quem só colabora vê primeiro o que o cargo lhe deixa fazer; sem finanças,
     é isso (e as próximas visitas) em vez das contas. Com o cartão fechado
     (podesFechar), fica no lugar dele um vazio curto que diz porque não há
     contas, para o Início não ficar em branco. */
  const podes=cartaoPodes();
  if(souSoColaborador()&&!scope().length)return (podes||vazioSemContasColab())+proximasVisitasColab();
  const nColab=scope().filter(p=>!souDono(p.id)).length;
  const colabHint=nColab?`<div class="hint u-m-n4px-0-12px">Inclui ${nColab} ${nColab===1?'imóvel':'imóveis'} onde colaboras (valores por inteiro).</div>`:'';
  /* com imóveis e sem movimentos, quando a jornada não é a vista (dispensada,
     ou sem passos por fazer): um vazio que diz porque não há números e leva
     aos Movimentos, mais o portefólio — e não quatro indicadores a 0 € e dois
     gráficos vazios. O «Pede atenção» (os por confirmar e os prazos) fica por
     cima: é o caminho mais curto para o primeiro movimento. A marca
     <!--sem-movimentos--> diz ao dashDepois que não há blocos para personalizar. */
  if(!db.transactions.length&&!souSoColaborador())
    return esperaDoServidor()||'<!--sem-movimentos-->'+dashBarVazia()+colabHint+pedeAtencao()+`<div class="empty u-mb-14px"><b>Ainda não há dados para mostrar</b>Os indicadores e os gráficos da Visão geral saem dos movimentos. Regista a primeira renda recebida ou despesa paga.
      ${servicoLigado('transactions')?saida('Ir para os movimentos',"go('transactions')",'ecra'):vazioServicoDesligado('transactions')}</div>`+portefolioInicial(m);
  /* As entradas e saídas e o cashflow acumulado mostram os últimos 12 meses
     de registos (metricas.js:janelaMeses, a decisão do Martinho de
     2026-11-01): a acabar no mês corrente, ou no último mês do ano com um
     movimento de data futura (a app aceita-os, e contam como sempre — o fim
     do acumulado tem de bater com o cartão «Fluxo de caixa»). É a janela do
     vistas.js:evoMoney, com o mesmo filtro de quem estende o fim: a silhueta
     dos indicadores mostra os mesmos meses. O eixo leva só o mês e a leitura
     o mês com o ano (rotulosDaJanela), e a passagem de dezembro para janeiro
     é a divisão (graficos.js:divisoesSvg) — no acumulado, o recomeço do ano
     (vgSeriesDaJanela). Só o registado: os previstos dos planeados saíram
     (desfaz a decisão de 2026-10-28), e nenhum mês fica aceso (sem destaque).
     Os quatro indicadores continuam a ser do ano corrente.
     Prestações junto ao eixo e despesas por baixo (o canvas): é a ordem dos
     segmentos que faz a legenda e a leitura, e por isso a descida inverte-se
     no cBars (desceAoContrario), não aqui. */
  const naVista=t=>txWeight(t,pid,true)>0,janela=janelaMeses(null,naVista),rj=rotulosDaJanela(janela);
  const {inc,exp,ln}=vgSeriesDaJanela(janela,pid);
  /* o acumulado é o do ano corrente, de janeiro ao mesmo fim (o ticket de QA
     87084237, 2026-11-03): numa janela de 12 meses recomeçava a meio do
     gráfico, e o título diz o ano. A ordem guardada dos cartões continua a
     conhecê-lo pela chave de sempre (data-bloco, cloud/painel.js:dashKey). */
  const janAno=janelaMeses(YEAR,naVista),rjAno=rotulosDaJanela(janAno),{am,cum}=vgSeriesDaJanela(janAno,pid),tituloAcum='Fluxo de caixa acumulado '+YEAR;
  const groups=inc.map((v,i)=>[{label:'Receita',value:v,color:COR_SERIE.receita},{label:'Despesas',value:-exp[i],color:COR_SERIE.despesa},{label:'Prestações',value:-ln[i],color:COR_SERIE.prestacao}]);
  /* o mês que a leitura dos dois gráficos mostra antes de alguém tocar (o
     canvas: «nov 2026 · Receita … · Despesas … · Prestações …»): o corrente,
     mesmo vazio no dia 1 — saltar para o último com movimento acendia
     outubro no dia 1 de novembro (o ticket de QA 64aeede6) */
  const hoje=today(),noMesCorrente=x=>x.y===Number(hoje.slice(0,4))&&x.m===Number(hoje.slice(5,7));
  const mesLer=janela.findIndex(noMesCorrente),mesLerAno=janAno.findIndex(noMesCorrente);
  const amortizacoes=am.map((v,i)=>v>0.005?'Em '+rjAno.ler[i]+': amortização de '+euro2(v):'').filter(Boolean);
  /* por imóvel: o cashflow (verde o que dá, laranja o que custa) e o que o
     explica quando ele é baixo — uma amortização deste ano, o uso próprio */
  /* um vendido antes deste ano só entra se ainda mexeu nas contas do ano (D33) */
  const porImovel=m.props.map(p=>{const mp=metrics(YEAR,p.id,{share:true});
    return {label:p.name,value:mp.cf,color:mp.cf<0?COR_SERIE.despesa:COR_SERIE.receita,am:mp.amort,nome:p.name,proprio:p.use==='proprio',
      antes:imovelVendido(p,(YEAR-1)+'-12-31')}}).filter(x=>!x.antes||Math.abs(x.value)>0.005||x.am>0.005).sort((a,b)=>b.value-a.value);
  /* o Portefólio é o de hoje: sem os vendidos */
  const pm=dashSemVendidos(m);
  const notasImovel=porImovel.filter(x=>x.am>0.005).slice(0,2).map(x=>x.nome+' amortizou '+euro(x.am)+' este ano.')
    .concat(porImovel.filter(x=>x.proprio).slice(0,2).map(x=>x.nome+' é de uso próprio.'));
  const act=db.contracts.filter(c=>isActive(c)&&inScope(c.propertyId)&&(!pid||pidProps(pid).some(p=>p.id===c.propertyId)));
  /* a renda de cada contrato em vigor: quem (o nome do contrato, ou os
     inquilinos) e onde (o quarto, ou o imóvel), da maior para a menor */
  const rendas=act.map(c=>{const p=prop(c.propertyId);
    return {label:String(c.name||'').trim()||ctNames(c),sub:c.roomId?roomName(p,c.roomId):(p?p.name:''),value:c.rent,color:COR_SERIE.receita}}).sort((a,b)=>b.value-a.value);
  /* a marca diz que o numero destes cartoes E o do ano corrente — e por isso
     que a variacao face ao ano anterior pode falar deles (vistas.js:kpi).
     O cartão escreve o valor com os cêntimos (euro2, como o canvas: «29 910,00
     €») e a faixa e a janela arredondam («2025: 27 690 €»): o fmtValor diz à
     comparação com que formatador o cartão foi escrito (vistas.js:falaDoMesmo). */
  const E=field=>{const f=()=>Object.assign(evoMoney(field,pid),{fmtValor:euro2});f.anual=true;return f};
  /* Os quatro indicadores do canvas: o rótulo com a bolinha da cor da série,
     o valor a tinta na letra dos títulos, a variação face ao ano anterior (a
     faixa que o pintarSeriesKpi enche) e uma frase curta. O Fluxo de caixa é o
     cartão azul-noite (.vg-kpi.cf); a bolinha dele leva a cor da série no tema
     ESCURO, porque o fundo dele é escuro nos dois temas. As Despesas e as
     Prestações são custos (.custo): a variação delas fica neutra, que um
     «▲» verde por cima de despesas que subiram dizia o contrário. */
  /* serie: a cor das linhas da janela (vistas.js:kpiModal), que é a da série
     no tema — no Fluxo de caixa difere da bolinha, que é a do tema escuro */
  const kp=(cls,cor,extra,serie)=>({cls:'vg-kpi'+(cls?' '+cls:''),cor,extra:extra||'',serie:serie||cor});
  /* os fluxos com os cêntimos (o canvas: «+5 000,00 € amortizados», «1 455,00
     €/mês»), como o «Total contratado» ao lado; os stocks (valor de mercado,
     dívida, património) ficam ao euro, como no canvas */
  const amortizado=m.amort?`<div class="vg-kpi-extra num">+${euro2(m.amort)} amortizados</div>`:'';
  /* a renda líquida só dos contratos com estimativa do imposto: o Anexo J e a
     categoria B sem taxa escrita não têm (irs.js:irsLiquidaParaMostrar), e a
     nota diz quantos ficaram de fora em vez de os somar à taxa errada */
  const liquidas=act.map(c=>irsLiquidaParaMostrar(c)),semEstimativa=liquidas.filter(v=>v==null).length;
  const portItens=[
    {rot:'Imóveis · contratos em vigor',val:pm.props.length+' · '+act.length,so:'estreito'},
    {rot:'Imóveis',val:pm.props.length,so:'largo'},
    {rot:'Contratos em vigor',val:act.length,so:'largo'},
    {rot:'Renda contratada',val:euro2(sum(act.map(c=>c.rent)))+'<span class="small">/mês</span>'},
    {rot:'Renda líquida de impostos (estimativa)',val:euro2(sum(liquidas.filter(v=>v!=null)))+'<span class="small">/mês</span>',so:'largo',
      nota:semEstimativa?(semEstimativa===1?'fica de fora um contrato sem estimativa do imposto':'ficam de fora '+semEstimativa+' contratos sem estimativa do imposto'):''},
    {rot:'Valor de mercado',val:euro(pm.value)},
    {rot:'Valor de aquisição',val:euro(pm.purchase),so:'largo'},
    {rot:'Em dívida',val:euro(pm.debt)},
    {rot:'Património líquido',val:euro(pm.value-pm.debt)},
    {rot:'Possíveis mais-valias',val:euro(pm.gain),cls:pm.gain<0?'neg':'',so:'largo',
      nota:pm.gainOut?pm.gainOut+(pm.gainOut===1?' imóvel sem valor de aquisição':' imóveis sem valor de aquisição'):''}];
  const avaliacao=servicoLigado('reports')?`<button type="button" class="vg-ligacao vg-cab-acao" data-toca="ecra" data-click="go('reports')">Avaliação</button>`:'';
  return podes+proximasVisitasColab()+dashBar()+colabHint+pedeAtencao()+`<div class="grid" role="group" aria-label="Indicadores de ${YEAR}">
    ${kpi('Receita',euro2(m.income),'','O que entrou este ano. Cauções e empréstimos não contam.',WHY.receita,E('income'),null,kp('',COR_SERIE.receita))}
    ${kpi('Despesas',euro2(m.op),'','Impostos, condomínio, seguros e obras. Sem prestações.',WHY.despesas,E('op'),null,kp('custo',COR_SERIE.despesa))}
    ${kpi('Prestações',euro2(m.loan),'','Capital, juros e imposto do selo das prestações.',WHY.prestacoes,E('loan'),null,kp('custo',COR_SERIE.prestacao,amortizado))}
    ${kpi('Fluxo de caixa',euro2(m.cf),'','Receita − despesas − prestações − amortizações.',WHY.cashflow,E('cf'),null,kp('cf',COR_SERIE_ESCURO.cashflow,'',COR_SERIE.cashflow))}</div>
  ${pid?'':orphanCard()}
  <div class="cols">
    ${vgCard('Entradas e saídas','últimos 12 meses',cBars(groups,rj.eixo,{h:GRAF_ALTURA,rotulos:rj.ler,divisoes:rj.divisoes,ler:mesLer,fmt:euro2,desceAoContrario:true})+DICA_DEDO)}
    ${vgCard(tituloAcum,esc(amortizacoes.join(' · ')),cLine([{name:'Acumulado',values:cum,color:COR_SERIE.cashflow}],rjAno.eixo,{h:GRAF_ALTURA,rotulos:rjAno.ler,divisoes:rjAno.divisoes,ler:mesLerAno,titulo:tituloAcum,lerFmt:euro2}),{bloco:'card:Cashflow acumulado'})}</div>
  <div class="cols">
    ${donutCard()}
    ${(!pid||String(pid).startsWith('g:'))&&porImovel.length>1?vgCard('Fluxo de caixa por imóvel','',cHBars(porImovel,{fmt:euro2})+(notasImovel.length?`<p class="small vg-nota">${esc(notasImovel.join(' '))}</p>`:''),{bloco:'card:Cashflow por imóvel'}):''}
    ${vgCard('Renda por contrato','€/mês, em vigor',rendas.length?cHBars(rendas,{fmt:euro2})+`<p class="small vg-nota num">Total contratado: ${euro2(sum(rendas.map(r=>r.value)))}/mês</p>`:'<p class="small">Nenhum contrato em vigor.</p>')}</div>
  <div class="cols">
    ${vgCard(pid?esc(dpName):'Portefólio','',portefolioHtml(portItens)+
      `<p class="small vg-nota vg-so-largo">Mais-valias em bruto: mercado menos aquisição. Ao vender, o que é tributado desconta ainda o IMT e o selo da compra, as obras dos últimos 12 anos e as despesas da venda, e aplica o coeficiente de desvalorização da moeda.</p>`,{acao:avaliacao})}
    ${contasCard(pid)}</div>`;
}
/* As métricas do Portefólio sem os imóveis vendidos até hoje
   (dados.js:imovelVendido, D33): o número de imóveis, o valor de mercado, o
   de aquisição, a dívida e as mais-valias, pesados como o metrics() os pesa
   (saldos.js:sh, a quota do proprietário filtrado). As receitas, as despesas
   e o cashflow do ano ficam: são do que aconteceu. Sem vendidos, as mesmas.
   Recebe: m — as métricas do ano (metricas.js:metrics, com {share:true}).
   Devolve: as métricas, com props, value, purchase, debt, gain e gainOut sem os vendidos. */
function dashSemVendidos(m){
  const ps=(m.props||[]).filter(p=>!imovelVendido(p));
  if(ps.length===(m.props||[]).length)return m;
  const gp=ps.filter(p=>p.value>0&&p.purchase>0);
  return Object.assign({},m,{props:ps,value:sum(ps.map(p=>p.value*sh(p))),purchase:sum(ps.map(p=>p.purchase*sh(p))),
    debt:sum(ps.map(p=>debtOf(p)*sh(p))),gain:sum(gp.map(p=>(p.value-p.purchase)*sh(p))),gainOut:ps.length-gp.length});
}
/* «Percorre com o dedo para ler cada mês.» — a dica do canvas do telemóvel por
   baixo das entradas e saídas; só se vê num ecrã de dedo (estilos.css:.vg-dedo) */
const DICA_DEDO='<p class="small vg-nota vg-dedo">Percorre com o dedo para ler cada mês.</p>';
/* A altura dos dois gráficos mensais, em unidades do desenho (que tem 360 de
   largura e escala com o cartão): 150 dá ~150px num telemóvel e ~235px em
   meio ecrã de computador — as alturas do canvas. Com 200 o gráfico do
   computador passava dos 300px e empurrava tudo para baixo. */
const GRAF_ALTURA=150;
/* O cartão da Visão geral: o título num h3 na letra dos títulos (como o
   canvas), a nota curta ao lado e, à direita, uma ação opcional (uma ligação);
   por baixo, o corpo. O .title fica no h3: é por ele que o painel arrumável
   reconhece cada cartão (cloud/painel.js:dashKey), a menos que o cartão diga
   a sua chave (bloco), para um título que muda não perder a ordem guardada.
   Recebe: t — o título (HTML já escapado); s — a nota ('' sem nota, HTML já
   escapado); b — o corpo em HTML; o (opcional) — {id, cls, acao, bloco} (acao:
   o HTML do botão da direita; bloco: a chave fixa, ex. 'card:Cashflow acumulado').
   Devolve: o HTML do cartão. */
function vgCard(t,s,b,o){
  o=o||{};
  return `<div class="card vg-cartao${o.cls?' '+o.cls:''}"${o.id?` id="${esc(o.id)}"`:''}${o.bloco?` data-bloco="${esc(o.bloco)}"`:''}><div class="vg-card-cab"><h3 class="title vg-tit">${t}</h3>${s?`<span class="small">${s}</span>`:''}${o.acao||''}</div>${b}</div>`;
}
/* O corpo do Portefólio: uma grelha de números no computador e linhas no
   telemóvel (o CSS troca, estilos.css:.vg-port), cada número num .stat com o
   rótulo num <span> e o valor num <b> — é pelo .stat que o painel arrumável o
   reconhece (cloud/painel.js:dashKey). Os que o canvas do telemóvel deixa de
   fora levam .vg-so-largo; o que só ele junta (imóveis · contratos), .vg-so-estreito.
   Recebe: itens — [{rot, val (HTML), cls (classe do valor), nota (texto por baixo), so ('largo'|'estreito')}].
   Devolve: o HTML da grelha. */
function portefolioHtml(itens){
  return `<div class="vg-port">${itens.map(x=>`<div class="stat${x.so?' vg-so-'+x.so:''}"><span>${x.rot}</span><b${x.cls?` class="${x.cls}"`:''}>${x.val}</b>${x.nota?`<span class="small vg-port-nota">${esc(x.nota)}</span>`:''}</div>`).join('')}</div>`;
}
/* O «Pede atenção» da Visão geral (o canvas): só o que precisa de quem lê. No
   computador, cartões lado a lado — os por confirmar (planeados.js:pendingCard,
   dos Planeados), os prazos legais e fiscais (prazos.js:prazosCard) e, numa
   coluna, os pedidos por responder (o lugar <!--vg-pedidos-->, que a nuvem
   enche com o cartão dela, cloud/painel.js) e a atividade dos outros nas casas
   partilhadas. No telemóvel, um cartão com uma linha por assunto — «3 por
   confirmar · 1 em atraso · 1 660,00 €», «4 prazos · 1 já passou», «1 pedido
   por responder» — que abre o sino filtrado (notificacoes.js:notifModal). O
   CSS escolhe qual se vê (estilos.css:.vg-atencao). A marca <!--fim-atencao-->
   diz à nuvem onde o bloco acaba. Nada antes de saber o estado
   (espera.js:sabemosOEstado): um prazo ou uma renda já tratados noutro
   aparelho apareciam e sumiam.
   Devolve: o HTML da secção, ou '' quando não há nada a pedir atenção. */
function pedeAtencao(){
  if(!sabemosOEstado())return '';
  const rec=servicoLigado('recurring');
  const conf=rec?recActive():[],pz=prazosAtivos(),ped=notifPedidos();
  /* a atividade só depois de o sino ter marcado a primeira leitura: antes
     disso é o notifPartilha que a marca (e grava), e não a vista */
  const ativ=db.settings.notifLidoAte==null?[]:notifAtividade();
  if(!conf.length&&!pz.length&&!ped.length&&!ativ.length)return '';
  const nl=servicoLigado('recurring')?recEmAtrasoTexto(conf):'',nConf=servicoLigado('recurring')?recNPorConfirmar(conf):conf.length,total=sum(conf.map(r=>servicoLigado('recurring')?recValorPorConfirmar(r):(Number((r.tx||{}).amount)||0)));
  /* a frase da linha da atividade: «Maria Costa · Movimento — Obra»; uma
     saída já começa por quem saiu («Rui deixou de colaborar em …»), e vai sozinha */
  const passou=pz.filter(p=>p.dias<0),resumo=n=>n.tipo==='saida'?n.titulo:notifQuem(n)+' · '+n.titulo;
  const linhas=[
    conf.length?atencaoLinha('confirmar',nl?'red':'','repetir',nConf+' por confirmar',(nl?nl+' · ':'')+euro2(total)):'',
    pz.length?atencaoLinha('prazos','amber','clock',pz.length+(pz.length===1?' prazo':' prazos'),
      passou.length?(passou.length===1?'1 já passou':passou.length+' já passaram')+' · '+pzPartes(passou[0]).titulo:pzQuando(pz[0])+' · '+pzPartes(pz[0]).titulo):'',
    ped.length?atencaoLinha('pedidos','','pessoaMais',ped.length+(ped.length===1?' pedido por responder':' pedidos por responder'),ped[0].titulo):'',
    ativ.length?atencaoLinha('','','users',ativ.length+(ativ.length===1?' novidade nas casas partilhadas':' novidades nas casas partilhadas'),resumo(ativ[0])):''
  ].join('');
  return `<section class="vg-atencao" aria-labelledby="vgAtencaoT">
    <div class="vg-atencao-cab"><h2 id="vgAtencaoT">Pede atenção</h2><span class="small">Só o que precisa de ti: atrasos, prazos, pedidos e novidades.</span></div>
    <div class="vg-atencao-linhas">${linhas}</div>
    <div class="vg-atencao-grade">${rec?pendingCard():''}${prazosCard()}<div class="vg-atencao-pilha"><!--vg-pedidos-->${atividadeCard(ativ)}</div></div>
  </section><!--fim-atencao-->`;
}
/* Uma linha do «Pede atenção» no telemóvel: o ícone na cor do assunto, o que
   é e quanto, e a seta; tocar abre o sino só com esse assunto.
   Recebe: filtro — o filtro do notifModal ('confirmar', 'prazos', 'pedidos'
   ou '' para tudo); cor — a cor do ícone ('red', 'amber' ou '' para o
   cobalto); icone — o nome do ícone (icones.js:ic); titulo e sub — as duas
   linhas de texto (por escapar).
   Devolve: o HTML do botão (.linha). */
function atencaoLinha(filtro,cor,icone,titulo,sub){
  return `<button type="button" class="linha" data-toca="camada" data-click="notifModal('${filtro}')"><span class="ic${cor?' '+cor:''}">${ic(icone,20)}</span>`+
    `<span class="txt"><b>${esc(titulo)}</b><span class="small">${esc(sub)}</span></span><span class="seta">${ic('chevR',18)}</span></button>`;
}
/* O cartão da atividade dos outros nas casas partilhadas, no «Pede atenção»
   do computador (o canvas: «Pedro Costa registou "Canalização — cozinha"»): as
   três mais recentes, cada uma com as iniciais de quem a fez e a porta para o
   separador dela (ou, numa saída, para a ficha do imóvel de onde a pessoa
   saiu); «Ver tudo» abre o sino, onde se marcam como lidas. Uma saída de um
   imóvel que já não está na base não tem porta: fica uma linha, não um botão.
   Recebe: ativ — a lista do notifAtividade ({titulo, sub, ir, toca, quem, quemId}).
   Devolve: o HTML do cartão, ou '' sem atividade. */
function atividadeCard(ativ){
  if(!ativ.length)return '';
  const linha=n=>{
    const dentro=`<span class="avatar" aria-hidden="true">${avatarDentro(notifQuem(n),n.quemId)}</span>`+
      `<span class="vg-item-txt"><b>${esc(n.titulo)}</b><span class="small">${esc(n.sub)}</span></span>`;
    return `<div class="vg-item">${n.ir?`<button type="button" class="vg-item-abrir" data-toca="${n.toca||'ecra'}" data-click="${n.ir}">${dentro}</button>`:`<div class="vg-item-abrir">${dentro}</div>`}</div>`;
  };
  return vgCard('Atividade nas casas partilhadas','',`<div class="vg-itens">${ativ.slice(0,3).map(linha).join('')}</div>`,
    {cls:'vg-atividade',acao:`<button type="button" class="vg-ligacao vg-cab-acao" data-toca="camada" data-click="notifModal('')">Ver tudo</button>`});
}
/* O cartão do portefólio da jornada: o de baixo reduzido ao que tem números
   antes do primeiro movimento — os imóveis, o valor de mercado, o de
   aquisição, a dívida e o património líquido. Os contratos ativos, a renda
   contratada, as mais-valias e a nota fiscal ficam de fora: sem movimentos
   são zeros e frases sobre zeros. Sem imóveis em foco (os vendidos não
   contam: dashSemVendidos) não há cartão nenhum.
   Recebe: m — as métricas do ano (metrics).
   Devolve: string HTML do cartão, ou vazia sem imóveis. */
function portefolioInicial(m){
  m=dashSemVendidos(m);
  if(!m.props.length)return '';
  /* o cartão genérico (vistas.js:card), e não o vgCard: a jornada é da folha
     dos primeiros passos e o teste dela lê o título como sempre foi; o corpo é
     a mesma grelha de números do Portefólio da vista cheia */
  return card('Portefólio','',portefolioHtml([
    {rot:'Imóveis',val:m.props.length},
    {rot:'Valor de mercado',val:euro(m.value)},
    {rot:'Valor de aquisição',val:euro(m.purchase)},
    {rot:'Em dívida',val:euro(m.debt)},
    {rot:'Património líquido',val:euro(m.value-m.debt)}]));
}
/* O cartão «O que podes fazer», no topo da vista geral de quem só colabora:
   quem acabou de aceitar um convite tem de ver logo o que o cargo lhe deixa
   fazer, sem abrir a gaveta. Um botão por ação (acessos.js:acoesDoColaborador),
   o primeiro primário. Sem finanças, diz porque não há contas e leva aos
   imóveis. O comentário no fim marca onde o cartão acaba: é lá que o guia
   (cloud/guia.js) pendura os primeiros passos, depois deste. O X do canto
   fecha-o (podesFechar) até o cargo mudar (podesFechado).
   Recebe: nada.
   Devolve: o HTML do cartão, ou '' a quem tem imóveis seus e com o cartão
   fechado. */
function cartaoPodes(){
  if(!souSoColaborador()||podesFechado())return '';
  const acoes=acoesDoColaborador(),semFin=!scope().length,imoveis=servicoLigado('properties');
  const botoes=acoes.map((a,i)=>`<button type="button" class="btn${i?'':' primary'}" data-toca="${a.toca}" data-click="${a.act}">${ic(a.icon,16)} ${esc(a.rotulo)}</button>`).join('');
  return `<div class="card u-mb-14px colab-podes" id="colabPodes"><div class="title colab-podes-tit">O que podes fazer</div>
    <button type="button" class="btn sm ghost so-icone colab-podes-fechar" aria-label="Fechar" title="Fechar" data-toca="vista" data-click="podesFechar()">${ic('x',18)}</button>
    <div class="small">${fraseColaborador()}</div>
    ${acoes.length?`<div class="colab-acoes u-mt-12px">${botoes}</div>`:'<div class="hint u-mt-10px">O teu cargo deixa-te consultar estes imóveis, sem adicionar nada.</div>'}
    ${semFin?'<div class="hint u-mt-12px">As finanças destes imóveis ficam com o dono: o teu cargo não as abre, e por isso aqui não há contas.</div>':''}
    ${semFin&&imoveis?`<div class="toolbar u-mt-10px"><button type="button" class="btn${acoes.length?'':' primary'}" data-toca="ecra" data-click="go('properties')">${ic('building',16)} Ver os imóveis</button></div>`:''}<!--fim-podes--></div>`;
}
/* A chave do fecho do «O que podes fazer» no localStorage: por conta (o id
   de acessos.js:meuId), para quem partilha o aparelho não fechar o cartão a
   outra pessoa.
   Recebe: nada.
   Devolve: o nome da chave (texto), ex.: 'gi_podes_fora:u123'. */
function podesChave(){return 'gi_podes_fora:'+meuId()}
/* A assinatura do que o cartão diz: as ações do cargo
   (acessos.js:acoesDoColaborador, pelo act, ordenadas) e se há finanças à
   vista. O fecho guarda-a, e o cartão volta quando ela muda — o Martinho
   decidiu (2026-11-08) que um cargo novo merece ser lido outra vez.
   Recebe: nada.
   Devolve: texto, ex.: 'go(…)|visitModal()#semfin'. */
function podesAssinatura(){
  return acoesDoColaborador().map(a=>a.act).sort().join('|')+'#'+(scope().length?'fin':'semfin');
}
/* O cartão está fechado para o cargo de agora? Só quando a assinatura
   guardada é igual à de agora; com o armazenamento a falhar, não (o cartão
   aparece, que é o lado seguro).
   Recebe: nada.
   Devolve: true se está fechado, false caso contrário (booleano). */
function podesFechado(){
  try{const v=localStorage.getItem(podesChave());return v!=null&&v===podesAssinatura()}catch(e){return false}
}
/* O X do «O que podes fazer»: guarda o fecho com a assinatura do cargo de
   agora e redesenha a vista, já sem o cartão. Se o armazenamento falhar, o
   cartão continua lá — não se finge que fechou.
   Recebe: nada.
   Devolve: nada — grava no localStorage e chama o render(). */
function podesFechar(){
  try{localStorage.setItem(podesChave(),podesAssinatura())}catch(e){}
  render();
}
/* O lugar do «O que podes fazer» fechado na vista de quem só colabora e não
   tem finanças: um vazio curto que diz porque não há contas, com a porta dos
   imóveis quando o serviço está ligado. Sem ele, o Início ficava em branco.
   Recebe: nada.
   Devolve: o HTML do vazio (texto). */
function vazioSemContasColab(){
  return `<div class="empty u-mb-14px"><b>As finanças ficam com o dono</b>O teu cargo não abre as finanças destes imóveis, e por isso aqui não há contas.
    ${servicoLigado('properties')?`<div class="toolbar"><button type="button" class="btn" data-toca="ecra" data-click="go('properties')">${ic('building',16)} Ver os imóveis</button></div>`:''}</div>`;
}
/* As próximas visitas (até 3) de quem só colabora e vê visitas, com a porta
   para a lista toda. Sem visitas por vir, nada.
   Devolve: o HTML do cartão, ou ''. */
function proximasVisitasColab(){
  if(!souSoColaborador()||!servicoLigado('visits')||!casasComo('visit.view').length)return '';
  const fut=visOrdenadas().filter(v=>!visPassada(v)&&v.estado!=='cancelada');
  if(!fut.length)return '';
  return `<div class="card u-mb-14px"><div class="row-between u-ai-center"><div class="title">Próximas visitas</div>
      <button type="button" class="btn sm" data-toca="ecra" data-click="go('visits')">Ver todas</button></div>
    <div class="list u-g-8px u-mt-12px">${fut.slice(0,3).map(visCard).join('')}</div></div>`;
}
/* donut das despesas: tocar numa categoria mostra as suas subcategorias */
let donutCat='';
/* O cartão do donut: as categorias ao nível de topo, com o total do ano ao
   centro e a legenda ao lado (o canvas: «6 312 € · 2026»), ou as
   subcategorias de donutCat, com o «Voltar» no canto.
   Recebe: nada (lê donutCat e o imóvel em foco, dashProp).
   Devolve: string HTML do cartão. */
function donutCard(){
  const items=byCategory(YEAR,dashProp||null,true,donutCat||null);
  const voltar=donutCat?`<button type="button" class="btn sm vg-cab-acao" data-toca="vista" data-click="donutDrill('')">${ic('chev',14)} Voltar</button>`:'';
  return vgCard(donutCat?esc(donutCat):'Despesas por categoria',donutCat?'subcategorias em '+YEAR:'',
    cDonut(items,{sub:donutCat?'total da categoria':String(YEAR),onPick:donutCat?'':'donutDrill'})+
    (donutCat||!items.length?'':'<p class="small vg-nota">Toca numa categoria para veres as subcategorias.</p>'),{id:'donutCard',acao:voltar});
}
// entra numa categoria do donut (ou sai, com cat vazio) repintando só o cartão
// Recebe: cat — o nome da categoria a abrir; vazio ('') volta às categorias de topo.
// Devolve: nada — repinta o cartão do donut (ou a vista toda, se o cartão não estiver no DOM).
function donutDrill(cat){
  donutCat=cat||'';
  const e=document.getElementById('donutCard');if(!e)return render();
  e.outerHTML=donutCard();
  /* A roda redesenha-se, e o cartão fica quieto. Chegou a levar a fita de
     virar a página, e era a metáfora errada: entrar numa categoria não é ir
     para outra página — é a MESMA roda a repartir-se de outra maneira, e o que
     se quer ver é os arcos a serem traçados. A marca liga a animação que os
     arcos já sabem fazer, sem depender de a vista ter acabado de chegar
     (index.html:.redesenha). */
  const novo=document.getElementById('donutCard');
  if(novo)novo.classList.add('redesenha');
}
/* despesas sem imóvel atribuído: contam no total mas não aparecem em nenhuma avaliação.
   Uma de «Todos os imóveis» ainda por partir (o arranque parte-a) é de todos, não de nenhum.
   Recebe: y — o ano a filtrar (número ou texto de 4 dígitos).
   Devolve: array dos movimentos de despesa desse ano sem imóvel, sem grupo e sem «Todos». */
function orphanExpenses(y){
  return db.transactions.filter(t=>t.kind==='expense'&&!t.propertyId&&!t.groupId&&!t.todos&&String(t.date||'').startsWith(String(y)));
}
/* O atalho do aviso das despesas sem imóvel: vai aos Movimentos e, já lá,
   filtra pelos que não têm imóvel. A espera de zero é a de sempre — o filtro
   põe-se depois de o go() ter trocado de vista, senão o render dele apagava-o.
   Era um onclick com uma seta e uma atribuição, que a gramática das ações não
   tem (.unlazy/csp/CONTRATO.md).
   Recebe: nada.
   Devolve: nada — muda para os Movimentos e filtra-os. */
function dashVerSemImovel(){go('transactions');setTimeout(()=>{txProp='__none__';render()},0)}
/* aviso das despesas sem imóvel na visão geral (o canvas: a faixa âmbar logo
   a seguir aos indicadores): quantas, quanto, porque é que os totais divergem
   da Avaliação, e o atalho para as ver nos movimentos. Ocupa a largura toda
   (.vg-cheia) e diz ao painel arrumável a chave de sempre (data-bloco), a do
   antigo cartão «Despesas sem imóvel» — uma ordem guardada não o perde.
   Escondido quando não há órfãs — e com o serviço
   dos Movimentos desligado nesta conta, que é para lá que o atalho leva.
   Devolve: string HTML do aviso, ou vazia quando não se aplica. */
function orphanCard(){
  if(!servicoLigado('transactions'))return '';
  const o=orphanExpenses(YEAR);if(!o.length)return '';
  const uma=o.length===1;
  return `<div class="card vg-aviso vg-cheia" role="note" data-bloco="card:Despesas sem imóvel"><span class="vg-aviso-ic">${ic('aviso',20)}</span>
    <p><strong class="num">${o.length} despesa${uma?'':'s'} de ${YEAR} sem imóvel · ${euro2(sum(o.map(x=>x.amount)))}.</strong> ${uma?'Conta aqui, mas não na Avaliação: não está atribuída':'Contam aqui, mas não na Avaliação: não estão atribuídas'} a nenhum imóvel, e é por isso que os totais divergem.</p>
    <button type="button" class="vg-ligacao" data-toca="ecra" data-click="dashVerSemImovel()">Ver movimentos sem imóvel</button></div>`;
}
/* Entra no modo de edição dos cartões, se a camada da nuvem estiver montada.
   O CW só existe com ela (cloud/painel.js:CW.enterEdit), e por isso as duas
   guardas: era um «window.CW&&CW.enterEdit&&CW.enterEdit()» no atributo, e
   numa ação o nome «window» não é da app.
   Recebe: nada.
   Devolve: nada — entra em edição, ou não faz nada sem a camada da nuvem. */
function dashPersonalizarPainel(){if(window.CW&&CW.enterEdit)CW.enterEdit()}
/* O que o painel pinta depois de o render pôr o HTML: o «Personalizar
   a Visão geral», no fim. Entra depois de o painel rearranjar os cartões, para não
   virar um cartão arrastável, e uma vez só (o #dashPersonalizar é a marca).
   É só de quem pode registar movimentos, como era a criação rápida que aqui
   vivia: quem só vê fica com o painel como está. Na jornada e no vazio sem
   movimentos (as marcas <!--jornada--> e <!--sem-movimentos--> de
   vDashboard) não há blocos para arrumar, e um botão que entra num modo de
   edição sem nada para arrastar é um beco: a caixa fica, vazia. Criar um
   movimento é no + da barra de baixo e na ação do cabeçalho
   (acessos.js:acoesDeAdicionar), como em todos os ecrãs.
   Devolve: nada — acrescenta a caixa do botão ao #view quando faz sentido. */
function dashDepois(){
  if(view().querySelector('#dashPersonalizar')||!(podeSemImovel()||casasComo('tx.add').length))return;
  const h=view().innerHTML;
  const arrumar=h.indexOf('<!--jornada-->')>-1||h.indexOf('<!--sem-movimentos-->')>-1?'':'<button type="button" class="btn sm" data-toca="modo" data-click="dashPersonalizarPainel()">'+ic('grip',13)+' Personalizar a Visão geral</button>';
  view().insertAdjacentHTML('beforeend','<div id="dashPersonalizar" class="u-ta-center u-m-2px-0-0">'+arrumar+'</div>');
}
// nº de filtros ativos no painel de análise da visão geral: o imóvel em foco
// Devolve: número de filtros ativos (0 ou 1).
function dashAnaN(){return dashProp?1:0}
// limpa o imóvel em foco da visão geral (vistas.js:anaClear chama-o)
// Devolve: nada — limpa o filtro; quem chama repinta.
function dashAnaLimpar(){dashProp=''}
// ao mudar de separador, o donut aberto fecha-se: era o go() que o fazia, e o go() não nomeia serviços
// Devolve: nada — só o estado.
function dashAoMudar(){donutCat=''}
registarServico({id:'dashboard',vistas:{dashboard:'vDashboard'},depois:{dashboard:'dashDepois'},analise:{dashboard:{n:'dashAnaN',limpar:'dashAnaLimpar'}},aoMudar:'dashAoMudar'});
