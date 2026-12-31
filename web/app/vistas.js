/* ================= VISTAS ================= */
/* botão de filtros no cabeçalho: análise, registos e movimentos */
let anaOpen={};
const LFK={properties:'lprops',contracts:'lcts',tenants:'lten',owners:'lown',recurring:'lrec',credits:'lcred',visits:'lvis'};
/* As listas onde o botão do cabeçalho fica: as que têm a seleção de vários
   (cloud/selecao-listas.js:TABS_SEL), onde a camada da seleção o veste de
   «Selecionar vários» — e onde, sem ela, continua a abrir o painel. Nas outras
   listas sai: os filtros abrem-se no funil ao lado da pesquisa
   (vistas.js:lfBarraHtml), e um segundo botão para o mesmo painel era ruído. */
const LF_COM_CABECALHO=['properties','contracts'];
/* As análises cujo botão do cabeçalho é a roda dentada das opções, e não o
   funil dos filtros — as Projeções e a Avaliação, que filtram só pelo chip
   «Imóvel» da página (vistas.js:anaChips) e têm números a afinar (o
   horizonte, o aumento, a inflação; a rentabilidade exigida). Separador → o nome que
   o leitor de ecrã ouve («Opções da projeção»). Quem a pede é o próprio
   serviço (registarRoda), que regista também o «alternar» da análise dele:
   é esse que a roda abre (hdrFiltToggle). A base não nomeia serviços. */
const ANA_RODA={};
/* Um serviço de análise troca o funil do cabeçalho pela roda dentada.
   Recebe: t — o id do separador ('projections'); nome — o que o leitor de
   ecrã ouve e o rato mostra («Opções da projeção»).
   Devolve: nada — regista no ANA_RODA. */
function registarRoda(t,nome){ANA_RODA[t]=String(nome||'Opções')}
/* toque no botão de filtros do cabeçalho: abre o painel certo consoante o
   separador — o da lista nas listas de registos, o dos movimentos, o de
   análise nos restantes, e as opções nas análises com a roda dentada
   (vistas.js:ANA_RODA). Nos Movimentos, nos Imóveis e nos Contratos a camada
   da seleção toma-o para o «Selecionar vários» (cloud/selecao.js,
   cloud/selecao-listas.js), e os filtros abrem-se no funil ao lado da
   pesquisa; sem ela, é este que os abre.
   Devolve: nada — abre/fecha o painel respetivo e redesenha a vista. */
function hdrFiltToggle(){
  if(LFK[tab])return lfToggle(LFK[tab]);
  /* um serviço com painel próprio (os movimentos) ou com janela de opções
     (as Projeções e a Avaliação) regista o seu «alternar»; os outros de
     análise usam o painel da base */
  const a=analiseDe(tab);
  if(a&&a.alternar)return a.alternar();
  anaOpen[tab]=!anaOpen[tab];render();fpanelEntra(anaOpen[tab]);
}
/* Marca o painel de filtros acabado de abrir para a entrada
   (index.html:.fpanel.on.entra). Corre DEPOIS do render que o pôs no
   documento; a marca morre com o nó no render seguinte, e é isso que
   impede o painel já aberto de voltar a entrar — o desenho do toggleFold.
   Recebe: aberto — o estado novo do painel; com false não faz nada.
   Devolve: nada — põe a classe .entra no painel aberto, no próprio DOM. */
function fpanelEntra(aberto){
  if(!aberto)return;
  const p=document.querySelector('.fpanel.on');
  if(p)p.classList.add('entra');
}
/* Fecha os painéis de filtros todos — os das listas, o dos movimentos e os de
   análise.

   Quem chama é o go(), ao mudar de separador. O painel é uma superfície
   passageira, ancorada ao botão do cabeçalho, e o go() já fazia isto à gaveta
   (closeDrawer) — aos filtros é que faltava. Sem isto, filtrar os imóveis,
   sair para os movimentos e voltar devolvia o painel aberto por cima da lista
   que se ia ler, sem ninguém o ter pedido.

   Os VALORES dos filtros não se tocam, e é a diferença que importa: esses são
   para durar de uma visita à outra, e o que se fecha aqui é só a porta.
   Devolve: nada — fecha os painéis no estado; o render seguinte pinta-os fechados. */
function fecharFiltros(){
  anaOpen={};
  fecharFiltrosDosServicos();      // o painel dos movimentos, e o que mais se registar
  Object.keys(listF).forEach(k=>{listF[k]._open=false});
}
// nº de filtros ativos no separador atual — decide o ponto no botão do cabeçalho
// Devolve: número de filtros ativos no separador atual.
function hdrFiltN(){
  if(LFK[tab])return lfCount(LFK[tab]);
  return ANA_N();
}
// fecha o painel de análise do separador atual (os filtros aplicam-se logo ao mexer)
// Devolve: nada — fecha o painel e redesenha a vista.
function anaApply(){anaOpen[tab]=false;render()}
// limpa o imóvel em foco do separador de análise onde estamos (e, no IRS, o ano)
// Devolve: nada — limpa os filtros e redesenha a vista.
function anaClear(){
  /* o imóvel em foco é de cada serviço de análise: cada um regista o seu
     «limpar» (servicos.js:registarServico, chave analise) */
  const a=analiseDe(tab);
  if(a&&a.limpar)a.limpar();
  closePops();render();
}
// nº de filtros ativos no separador atual, contados pelo serviço que o tem
// (a visão geral, as projeções e a avaliação contam o imóvel em foco; a
// Declaração o ano; os movimentos os seus filtros e a pesquisa)
// Devolve: número de filtros ativos (0 quando o separador não regista análise).
const ANA_N=()=>{const a=analiseDe(tab);return a&&a.n?a.n():0};
/* O vazio de uma lista quando os filtros não deixam nada: diz-o e oferece o
   caminho de volta (limparFiltroAtual). Um desenho só para todas as listas;
   estava copiado à letra em cinco.
   Devolve: o HTML do .empty (texto). */
function vazioFiltro(){return `<div class="empty"><b>Nada neste filtro</b><div class="u-mt-10px"><button type="button" class="btn sm" data-toca="vista" data-click="limparFiltroAtual()">${ic('x',13)} Limpar filtros</button></div></div>`}
/* As opções do seletor de imóvel de uma análise: todos, cada imóvel do âmbito
   e, depois de uma linha, os grupos de imóveis ('g:ID'). O painel da visão
   geral e o chip «Imóvel» das Projeções e da Avaliação escolhem do mesmo.
   Um imóvel vendido antes do início do período (dados.js:imovelVendido, D33)
   fica de fora, a menos que seja o escolhido.
   Recebe: escolhido (opcional) — o id em foco, que fica sempre; inicio
   (opcional) — 'AAAA-MM-DD', o primeiro dia do período (por omissão, 1 de
   janeiro do ano corrente).
   Devolve: array de {v, label} (e o {div:true} antes dos grupos). */
function anaOpcoesImovel(escolhido,inicio){
  /* um vendido antes do período não tem o que mostrar nele (D33); o escolhido fica sempre */
  const ini=/^\d{4}-\d{2}-\d{2}$/.test(String(inicio||''))?String(inicio):YEAR+'-01-01';
  const ps=scope().filter(p=>p.id===escolhido||!(p.vendido&&p.vendido<ini));
  return [{v:'',label:'Todos os imóveis'}].concat(ps.map(p=>({v:p.id,label:p.name}))).concat(gdiv(gOpts('prop')));
}
/* O painel de análise da visão geral (painel-geral.js:dashBar): o filtro
   comum, quando os há (definicoes.js:fcSelector — ali aplica o imóvel), e o
   seletor de imóvel (ou grupo). Não tem proprietário: o filtro global saiu
   (ambito.js). As Projeções e a Avaliação também o usavam; agora filtram
   pelo chip da página (vistas.js:anaChips) e abrem as opções na roda dentada
   do cabeçalho (vistas.js:ANA_RODA).
   Recebe: selId — o id do seletor de imóvel; valor — o imóvel (ou 'g:ID')
   escolhido; onchange — o nome da função a chamar ao mudar.
   Devolve: o HTML do painel, já embrulhado pelo anaPanel. */
function anaPanelPadrao(selId,valor,onchange){
  return anaPanel(`<div class="u-w-100pc">${sel(selId,valor,anaOpcoesImovel(valor),onchange,'vista')}</div>`,true);
}
/* A fila de chips de uma análise sem painel (as Projeções e a Avaliação), no
   sítio onde as listas têm a barra dos filtros (vistas.js:lfCabeca): só os
   chips — sem pesquisa, que numa análise não há o que procurar, sem funil e
   sem painel. O único chip é o «Imóvel» (um imóvel ou um grupo: o foco da
   análise), o seletor da casa vestido de chip como o das listas
   (vistas.js:lfChip), com as mesmas classes (estilos.css:.mov-chip):
   desligado diz «Imóvel» e leva a seta; ligado diz o nome, no cobalto, com o
   × que volta a todos os imóveis e deixa o foco no chip. Não passa pelo
   lfCabeca: esse guarda o estado no lf(k) de uma lista e põe sempre a barra
   da pesquisa e o funil, e o foco de uma análise é do serviço
   (projecoes.js:projProp, navegacao.js:repProp). As ações da página, quando
   as há (o botão de partilha da Avaliação, avaliacao.js:avaPartilha), vão na
   mesma linha, à direita, também no telemóvel (estilos.css:.ana-topo).
   Sem imóveis no âmbito e sem nada em foco, o chip não tinha o que escolher e
   não se escreve.
   Recebe: o — {id (o do seletor, ex.: 'projSel'), valor (o imóvel ou 'g:ID'
   em foco; '' para todos), aplicar (o nome da função de topo que lê o
   seletor e repinta), limpar (a ação do ×, em texto), dos (o fim do nome da
   fila para o leitor de ecrã, ex.: 'da projeção'), acoes (opcional) — o HTML
   das ações da página, inicio (opcional) — o primeiro dia do período, para o
   seletor deixar de fora os vendidos antes dele (anaOpcoesImovel)}.
   Devolve: o HTML da fila (texto), ou só o das ações, ou ''. */
function anaChips(o){
  const v=String(o.valor||''),id=String(o.id),ops=anaOpcoesImovel(v,o.inicio);
  const chips=!v&&!scope().length?'':(()=>{
    const op=v?ops.find(x=>!x.div&&String(x.v)===v):null;
    const rot=v?(op?String(op.label):propName(v)):'',diz=v?rot:'Imóvel';
    const s=sel(id,v,ops,o.aplicar,'vista')
      .replace('class="selbtn"',()=>'class="selbtn" aria-label="'+esc(v?'Imóvel: '+rot:'Imóvel')+'"')
      .replace(/(<span id="lab_[^"]*">)[^<]*(<\/span>)/,(m,a,b)=>a+esc(diz)+b);
    const x=v?`<button type="button" class="mov-chip-x" aria-label="Voltar a todos os imóveis" data-toca="vista" data-click="${o.limpar};anaChipFocar('${jsq(id)}')">${ic('x',14)}</button>`:'';
    return `<div class="chips-fila mov-chips ana-chips" role="group" aria-label="Filtros ${esc(o.dos||'')}"><span class="mov-chip${v?' on':''}">${s}${x}</span></div>`;
  })();
  if(!o.acoes)return chips;
  return `<div class="ana-topo">${chips}${o.acoes}</div>`;
}
/* Depois do × de um chip de análise, o foco vai para o chip, que o render
   refez sem o × — sem isto caía no <body> e o Tab recomeçava no topo.
   Recebe: id — o id do seletor do chip (o botão é o selb_<id>).
   Devolve: nada — foca o botão do chip, se estiver no ecrã. */
function anaChipFocar(id){
  const b=document.getElementById('selb_'+id);
  if(b&&b.focus)try{b.focus()}catch(e){}
}
/* Uma linha da janela das opções de uma análise: o que é e para que serve à
   esquerda, o campo e a unidade à direita — o desenho das Definições ›
   Valores por omissão (definicoes.js:linhaDeValor, estilos.css:.def-vr), que
   guardam os mesmos números. O rótulo embrulha a linha, para o campo ter nome
   e o toque em qualquer parte o focar. Ao contrário dessa, grava ao escrever
   (a página por trás acompanha) e acerta o campo ao sair dele.
   Recebe: l — {id, titulo, sub, valor, modo (o inputmode), unidade, input (a
   ação ao escrever), change (a ação ao sair)}.
   Devolve: o HTML (texto) da linha. */
function anaLinhaOpcao(l){
  return `<label class="def-vr"><span class="def-vr-txt"><b>${esc(l.titulo)}</b><span class="small">${esc(l.sub)}</span></span>
    <span class="def-valor"><input id="${esc(l.id)}" type="text" inputmode="${esc(l.modo)}" value="${esc(l.valor)}" placeholder="Opcional" autocomplete="off" data-input="${l.input}" data-change="${l.change}"><span class="def-unidade">${esc(l.unidade)}</span></span></label>`;
}
/* A janela das opções de uma análise, que a roda dentada do cabeçalho abre
   (vistas.js:ANA_RODA): as linhas dos números numa lista, a nota do que vale
   em branco, e só o «Fechar» em baixo — cada campo grava ao mexer, por isso
   não há Guardar nem Cancelar.
   Recebe: titulo — o título da janela («Opções da projeção»); linhas — as
   linhas (vistas.js:anaLinhaOpcao); nota — o texto da nota (já seguro).
   Devolve: a camada aberta (componentes.js:openModal). */
function anaOpcoes(titulo,linhas,nota){
  return openModal(titulo,`<section class="card def-lista ana-opcoes" aria-label="${esc(titulo)}">${linhas.map(anaLinhaOpcao).join('')}</section>
    ${nota?`<p class="hint ana-opcoes-nota">${nota}</p>`:''}`,
    `<button type="button" class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>`);
}
/* Um campo da janela das opções acabou de gravar: o retrato da janela passa a
   ser o de agora, para o X, o Escape ou o toque no fundo fecharem sem
   perguntar «Sair sem guardar?» — já não há nada por guardar.
   Recebe: nada.
   Devolve: nada — refaz o retrato da janela de cima (componentes.js:modalSnap). */
function anaOpcaoGravada(){
  const L=modalTop();
  if(L&&L.el)L.snap=modalSnap(L.el);
}
/* embrulha os controlos de análise (inner, já em HTML) no painel dropdown do
   cabeçalho, com os botões Limpar/Fechar no pé preso ao fundo
   (vistas.js:fpanelPe); o wrapper tem altura 0 para o painel flutuar por cima
   da página em vez de a empurrar. O seletor dos filtros comuns só vai onde
   um filtro comum tem o que aplicar (a visão geral, o imóvel): na Declaração
   não tem — um filtro comum não guarda o titular.
   Recebe: inner — os controlos do painel, já em HTML (string); comComuns
   (opcional) — true põe o seletor dos filtros comuns por cima.
   Devolve: string HTML do painel pronto a inserir na vista. */
function anaPanel(inner,comComuns){return `<div class="fwrap u-h-0"><div class="fpanel ${anaOpen[tab]?'on':''} u-t-0"><div class="card fp-caixa">
  ${comComuns&&typeof fcSelector==='function'?fcSelector():''}${inner}
  ${fpanelPe('anaClear()','anaApply()')}</div></div></div>`}
/* O pé do painel dos filtros: «Limpar» à esquerda, «Fechar» primário à
   direita, preso ao fundo da caixa (estilos.css:.fp-pe). A caixa (o .card)
   continua a ser quem rola — o cloud/filtros.js segue as listas abertas pelo
   scroll dela —, e o pé é o último filho, pegajoso em baixo: num painel
   comprido fica no fundo enquanto o resto passa por trás; num curto fica logo
   a seguir aos filtros, sem esticar a caixa. Era uma .toolbar no fim da caixa,
   que saía de vista ao rolar: no telemóvel, com o botão do cabeçalho apagado,
   ficava-se sem maneira de fechar o painel. Os Movimentos têm o seu
   (lista-movimentos.js:txFilterPainel), com o Limpar e o Fechar no topo, e
   as listas, no feitio deles, também (vistas.js:lfPainelCorpo): o pé é só
   das análises.
   Recebe: limpar — a ação do «Limpar» (texto para o data-click); fechar — a
   do «Fechar».
   Devolve: o HTML do pé. */
function fpanelPe(limpar,fechar){
  return `<div class="fp-pe">
    <button class="btn" data-toca="vista" data-click="${limpar}">${ic('x',15)} Limpar</button>
    <button class="btn primary" data-toca="camada" data-click="${fechar}">${ic('check',15)} Fechar</button>
  </div>`;
}
/* Cartões e afins são divs com data-click: sem isto, o teclado não chega a
   nenhuma lista — nem um leitor de ecrã os anuncia como acionáveis. Corre
   depois de cada render e de cada fillModal.
   Recebe: raiz — o elemento do DOM onde procurar os [data-click]; com null não faz nada.
   Devolve: nada — acrescenta tabindex e role aos elementos, no próprio DOM. */
function tornarFocavel(raiz){
  if(!raiz)return;
  [].slice.call(raiz.querySelectorAll('[data-click]')).forEach(e=>{
    if(/^(A|BUTTON|INPUT|SELECT|TEXTAREA|LABEL)$/.test(e.tagName))return;
    if(!e.hasAttribute('tabindex'))e.setAttribute('tabindex','0');
    if(!e.hasAttribute('role'))e.setAttribute('role','button');
  });
}
/* Ligado por quem NAVEGA (navegacao.js:go, navegacao.js:goSet) e gasto pelo
   render logo a seguir. Arranca ligado: a primeira pintura da app é uma
   chegada como as outras. */
let _entrar=1;
/* o ecrã que a última pintura mostrou, para não se acompanhar peças entre
   ecrãs diferentes: mudar de separador troca tudo o que lá está, e animar
   isso seria uma revoada de linhas a atravessar a página */
let _ecraPintado='';
/* O botão de filtros do cabeçalho: se aparece, se tem o ponto de «há filtros
   postos», e se está aceso. Sai do render porque o caminho curto — mudar um
   filtro sem repintar a página — também tem de o acertar, e o ponto conta a
   pesquisa (hdrFiltN). Nos Movimentos, nos Imóveis e nos Contratos a camada
   da seleção veste-o depois de «Selecionar vários» (cloud/selecao.js:patchHdrSel,
   cloud/selecao-listas.js:selLCabecalho): quem o pinta pelo caminho curto
   chama-a a seguir (CW.selCabecalho). Nas outras listas (os Inquilinos, os
   Proprietários, as Visitas, os Planeados e os Créditos) não há botão: os
   filtros estão no funil ao lado da pesquisa (vistas.js:LF_COM_CABECALHO).
   Nas Projeções e na Avaliação é a roda dentada das opções
   (vistas.js:pintarRoda).
   Devolve: nada — escreve no #hdrFilt, que vive fora do #view. */
function pintarBotaoFiltros(){
  const hb=document.getElementById('hdrFilt');if(!hb)return;
  /* quem tem o botão: os serviços que registam análise (servicos.js:analiseDe)
     — a visão geral, as projeções, a avaliação, a declaração e os movimentos —
     e as listas com a seleção de vários (os Imóveis e os Contratos) */
  const a=analiseDe(tab),hasFilt=!!a||(!!LFK[tab]&&LF_COM_CABECALHO.indexOf(tab)>-1);
  hb.style.display=hasFilt?'':'none';
  const roda=a&&ANA_RODA[tab]?ANA_RODA[tab]:'';
  pintarRoda(hb,roda);
  if(!hasFilt||roda)return;
  hb.innerHTML=ic('filter',16)+(hdrFiltN()?'<span class="dot"></span>':'');
  /* aceso com o painel aberto: o da base (anaOpen) ou o que o serviço diz
     (aberto); os movimentos não registam «aberto» e nunca acendem, como dantes.
     No telemóvel o cabeçalho tira o fundo aos botões, e aceso é o par suave
     (estilos.css:header.top #hdrFilt.primary) — com o .primary sozinho o ícone
     ficava da cor do cabeçalho e o botão sumia com o painel aberto. */
  const sabe=!(a&&a.alternar&&!a.aberto);
  const aberto=a?(a.aberto?!!a.aberto():!!anaOpen[tab]):(LFK[tab]?!!lf(LFK[tab])._open:false);
  hb.classList.toggle('primary',aberto);
  /* o leitor de ecrã ouve o que a cor mostra: aberto ou fechado. Onde o
     serviço tem painel próprio sem dizer se está aberto (os Movimentos, cujo
     botão do cabeçalho é o «Selecionar vários»), não se afirma nada */
  if(sabe)hb.setAttribute('aria-expanded',aberto?'true':'false');
  else hb.removeAttribute('aria-expanded');
}
/* Veste o botão do cabeçalho de roda dentada nas análises que a pedem
   (vistas.js:ANA_RODA), ou despe-o ao sair delas. A roda abre uma janela, e
   não um painel: diz que abre um diálogo (aria-haspopup) e não diz aberto nem
   fechado, nunca acende, e não leva o ponto dos filtros — o chip «Imóvel» já
   está à vista na página. O nome e o título são o do registo («Opções da
   projeção»).
   Ao sair, só se despe o que a roda vestiu (a marca .ana-hdr-roda): o
   «Selecionar vários» da camada da seleção, que vem a seguir, tem os seus.
   A camada do painel (cloud/painel.js:patchHdr) já só despe o «Concluir» que
   vestiu (cloud/painel.js:HDR_CONCLUIR). As da seleção ainda não: vindo dos
   Imóveis, dos Contratos, dos Planeados ou dos Movimentos, o
   cloud/selecao-listas.js:selLCabecalho e o cloud/selecao.js:patchHdrSel
   correm depois deste render e, por a marca deles ainda lá estar, repõem o
   título e tiram o aria-label — o nome que a roda acabou de escrever. Por
   isso a roda volta a escrevê-los numa microtarefa, depois da cadeia inteira
   dos embrulhos e antes de o browser pintar (a janela do
   aplicarContinuidade, vistas.js:render). Sai quando essas duas só despirem
   o nome que ainda for o delas.
   Recebe: hb — o #hdrFilt; nome — o nome da roda, ou '' fora dela.
   Devolve: nada — mexe no botão, no DOM. */
function pintarRoda(hb,nome){
  if(!nome){
    if(!hb.classList.contains('ana-hdr-roda'))return;
    hb.classList.remove('ana-hdr-roda');
    hb.removeAttribute('aria-haspopup');hb.removeAttribute('aria-label');
    hb.title='Filtros e parâmetros';
    return;
  }
  const veste=()=>{hb.setAttribute('aria-label',nome);hb.title=nome};
  hb.innerHTML=ic('roda',18);
  hb.classList.add('ana-hdr-roda');
  hb.classList.remove('primary');
  hb.removeAttribute('aria-expanded');
  hb.setAttribute('aria-haspopup','dialog');
  veste();
  Promise.resolve().then(()=>{if(ANA_RODA[tab]===nome&&hb.classList.contains('ana-hdr-roda'))veste()});
}
/* ================= LISTAS VIVAS =================
   Uma lista que se acerta em vez de se refazer.

   O motor com chave (lista.js) chegou com os movimentos e ficou só neles: as
   outras listas eram deitadas fora e refeitas por inteiro a cada repintura —
   a cada tecla da pesquisa, a cada filtro, a cada sincronização de fundo. É
   também por isso que não deslizam entre estados: não há nós para animar,
   porque são todos novos.

   Escreve-se como quem escreve HTML; o que sai é a moldura vazia, e os itens
   ficam registados para o pintarListasVivas os reconciliar depois de o ecrã
   estar posto — que é quando o contentor existe mesmo. */
let _listasVivas=[];
/* Uma lista com chave, para a vista escrever no meio do seu HTML.

   A chave de cada item tem de ser ÚNICA e ESTÁVEL: é o id do registo, e não a
   posição. E o html do item não pode trazer na assinatura nada que mude sem o
   registo ter mudado — um total, uma contagem, o estado de um filtro —, senão
   o motor refaz tudo à mesma e não serviu de nada. Foi a lição do saldo do
   mês nos movimentos, que saiu da assinatura do bloco para um span preenchido
   depois de reconciliar.
   Recebe: id — nome único desta lista no ecrã; itens — [{chave, html}]; cls
   (opcional) — classes a juntar ao contentor; classesDoEstilo (opcional) —
   mais classes, as que tomaram o lugar do antigo style= de quem chama (ficou
   um parâmetro à parte, e não juntado ao cls, para quem já o passava não ter
   de trocar de posição).
   Devolve: o HTML do contentor vazio, pronto a colar. */
function listaViva(id,itens,cls,classesDoEstilo){
  itens=(itens||[]).filter(x=>x&&x.chave);
  _listasVivas.push({id:id,itens:itens});
  /* nasce CHEIA: uma vista tem de devolver o ecrã inteiro, e quem a lê — um
     teste, o próximo render — tem de lá encontrar tudo */
  const dentro=itens.map(it=>comChave(it.html,it.chave)).join('');
  return `<div class="list${cls?' '+cls:''}${classesDoEstilo?' '+classesDoEstilo:''}" data-listaviva="${esc(id)}">${dentro}</div>`;
}
/* Põe a chave no elemento de topo de um pedaço de HTML, sem passar pelo DOM.

   O pecaDe (lista.js) faz o mesmo com um elemento já construído; aqui é ainda
   texto, e construir um nó por item só para lhe pôr um atributo custava uma
   árvore inteira a cada pintura.
   Recebe: html — o HTML do item; chave — a chave a marcar.
   Devolve: o mesmo HTML com data-chave no primeiro elemento. */
function comChave(html,chave){
  return String(html).replace(/^(\s*<[a-zA-Z][\w-]*)/,`$1 data-chave="${esc(chave)}"`);
}
/* Enche as listas vivas que o ecrã acabou de escrever.

   Corre depois do innerHTML, como o pintarListaTx: antes disso o contentor
   ainda não existe. Esvazia o registo no fim, para uma vista construída e não
   usada (um teste que chama vProperties() à mão) não deixar lixo para a
   pintura seguinte.
   Devolve: nada — reconcilia cada contentor com os seus itens. */
function pintarListasVivas(){
  const raiz=view();
  /* de fora para dentro: as listas registam-se de DENTRO para fora, porque o
     html do interior tem de estar pronto antes de o exterior o receber — e
     nessa ordem o contentor interior ainda não existe no DOM quando lhe
     chega a vez. Invertida, o exterior é pintado primeiro e o interior já lá
     está para ser encontrado. */
  if(raiz)_listasVivas.slice().reverse().forEach(function(l){
    const el=raiz.querySelector('[data-listaviva="'+String(l.id).replace(/"/g,'')+'"]');
    if(!el)return;
    /* contentor acabado de nascer: os itens já vieram no HTML, e só falta
       dizer ao motor o que lá está. Um que já tem cache veio da via parcial,
       e esse compara-se peça a peça. */
    if(el[CHAVE_CACHE])reconciliar(el,l.itens);else semear(el,l.itens);
  });
  _listasVivas=[];
}
/* Esta repintura só tira e reordena, ou também faz nascer?

   A via parcial só é segura quando nada nasce: as decorações da nuvem — o
   selo de partilhado, o bloco «N por confirmar», as caixas de marcar — são
   todas embrulhos do render e funcões locais dos módulos, e dali não há como
   as chamar. Um nó mantido fica com as suas; um nó criado nascia sem elas e
   assim ficava até à pintura inteira seguinte.
   Recebe: alvo — o contentor vivo; itens — [{chave, html}].
   Devolve: true se tudo o que se pede já está lá, igual. */
function soTiraOuReordena(alvo,itens){
  if(!alvo)return false;
  const cache=alvo[CHAVE_CACHE];
  if(!cache)return false;
  return (itens||[]).every(function(it){
    return it&&it.chave&&cache[it.chave]===(it.sig!=null?it.sig:it.html);
  });
}
/* Repinta as listas do ecrã sem refazer o ecrã.

   É aqui que o motor com chave paga. A pesquisa e os filtros chamavam o
   render, e o render deita fora tudo e volta a construir: com 500 movimentos
   media 48ms e 6110 nós recriados a cada tecla. A via parcial troca a moldura
   — que é barata — e deixa as listas serem comparadas peça a peça.

   Anda pelos filhos do ecrã e pelos do molde ao mesmo tempo: onde os dois são
   a mesma lista viva, reconcilia; onde não são, troca o nó. Se as duas
   árvores não baterem certo, não inventa — devolve false e quem chamou faz
   um render normal.
   Devolve: true se repintou por esta via; false se não deu. */
function refrescarListasVivas(){
  const v=view();if(!v)return false;
  const fn=vistaDoSeparador(tab);   // a vista que o serviço registou (servicos.js)
  if(!fn)return false;
  _listasVivas=[];
  let html;try{html=fn()}catch(e){_listasVivas=[];return false}
  if(!_listasVivas.length){_listasVivas=[];return false}
  /* o molde tem de ficar igual ao que o render produziria, senão as duas
     árvores não batem certo e cai-se fora por nada: por isso leva a moldura
     da casca que o render põe por cima da vista (os separadores da área).
     Sem ela, uma tecla na pesquisa de uma lista fazia desaparecer os
     separadores — a via parcial refaz o ecrã inteiro a partir deste molde */
  html=abasDaArea()+html;
  const registo={};_listasVivas.forEach(l=>{registo[l.id]=l.itens});
  _listasVivas=[];
  const molde=document.createElement('div');molde.innerHTML=html;
  const id=e=>(e.getAttribute&&e.getAttribute('data-listaviva'))||'';
  /* As listas VIVAS ficam; a moldura à volta é refeita. Não se compara filho
     a filho pela posição: a moldura muda de forma sozinha — a linha dos «N
     resultados» nasce quando um filtro fica ativo —, e uma comparação por
     posição desistia exatamente no caso mais comum. */
  const vivas={};
  [].slice.call(v.querySelectorAll('[data-listaviva]')).forEach(function(e){vivas[id(e)]=e});
  const querem=[].slice.call(molde.querySelectorAll('[data-listaviva]')).map(id);
  if(!querem.length||querem.some(k=>!vivas[k])){return false}
  /* se alguma lista precisa de fazer nascer um cartão, não é por aqui */
  if(querem.some(k=>!soTiraOuReordena(vivas[k],registo[k]||[])))return false;
  const contas={mantidas:0,refeitas:0,criadas:0,movidas:0,removidas:0};
  querem.forEach(function(k){
    const c=reconciliar(vivas[k],registo[k]||[]);
    Object.keys(contas).forEach(x=>{contas[x]+=c[x]||0});
    /* o contentor vivo toma o lugar do novo dentro do molde, e a árvore
       inteira do molde entra de uma vez — as listas viajam com os seus nós */
    const novo=molde.querySelector('[data-listaviva="'+k.replace(/"/g,'')+'"]');
    if(novo&&novo.parentNode)novo.parentNode.replaceChild(vivas[k],novo);
  });
  const rolou=rolagemDoPainel();
  /* a barra da pesquisa de uma lista (vistas.js:lfBarraHtml) não sai do
     documento: o resto troca-se à volta dela, e quem escreve não perde nada */
  const barra=lfBarraViva(v,molde);
  if(barra)trocarAVoltaDaBarra(v,molde,barra);
  else v.replaceChildren.apply(v,[].slice.call(molde.children));
  abasAssentar();                  // as abas da área vão para a casa delas (navegacao.js)
  reporRolagemDoPainel(rolou);
  tornarFocavel(v);
  marcarDatasVazias(v);
  pintarBotaoFiltros();
  /* o botão do cabeçalho é da seleção nos Imóveis e nos Contratos
     (cloud/selecao-listas.js), e o pintarBotaoFiltros acabou de o repor como funil */
  try{if(window.CW&&CW.selCabecalho)CW.selCabecalho()}catch(e){}
  /* o que o render repõe depois de pintar, esta via tem de repor também:
     senão um grupo mantido fica com o total de antes (as rendas dos grupos
     dos contratos, por exemplo — cada serviço regista o seu «depois») */
  const depois=depoisDoSeparador(tab);if(depois)depois();
  _ultimaRepintura=contas;         // para se poder medir o que foi reaproveitado
  return true;
}
let _ultimaRepintura=null;
/* Quanto está rolada a caixa do painel de filtros aberto (vistas.js:lfPainelHtml,
   vistas.js:anaPanel). Cada filtro mexido repinta o
   ecrã, e o painel nasce de novo: sem isto, escolher a ordenação, no fundo de
   um painel comprido, atirava a caixa para o topo — era o resto que fugia
   debaixo do dedo. Os Movimentos guardam o nó do painel inteiro
   (lista-movimentos.js:txGuardarNo) e não passam por aqui.
   Recebe: nada.
   Devolve: os píxeis rolados (0 sem painel aberto). */
function rolagemDoPainel(){
  const v=view(),c=v&&v.querySelector('.fpanel.on>.fp-caixa,.fpanel.on>.lfm-caixa');
  return c?c.scrollTop||0:0;
}
/* Repõe na caixa do painel aberto, acabada de pintar, a rolagem lida antes
   (vistas.js:rolagemDoPainel); se a caixa encolheu, o browser acerta-a ao
   máximo que houver.
   Recebe: y — os píxeis rolados; com 0 não faz nada.
   Devolve: nada — escreve o scrollTop da caixa. */
function reporRolagemDoPainel(y){
  if(!y)return;
  const v=view(),c=v&&v.querySelector('.fpanel.on>.fp-caixa,.fpanel.on>.lfm-caixa');
  if(c)c.scrollTop=y;
}
/* O cabeçalho do ecrã onde se está: o título leva o nome da área no
   telemóvel e o do separador no computador (navegacao.js:tituloDoEcraHtml);
   o subtítulo diz o estado do ecrã onde há um (navegacao.js:subtituloDoEcra);
   e o «?» da Ajuda (navegacao.js:pintarBotaoAjuda), o sino, o botão dos
   filtros e a ação do ecrã.
   Devolve: nada — escreve no cabeçalho. */
function pintarCabecalhoDoEcra(){
  const meta=(tab==='settings'&&setPage&&SUBPAGE[setPage])?SUBPAGE[setPage]:TABS.find(x=>x.id===tab);
  document.getElementById('pageTitle').innerHTML=tituloDoEcraHtml(meta);
  document.getElementById('pageSub').textContent=subtituloDoEcra(meta);
  if(typeof pintarBotaoAjuda==='function')pintarBotaoAjuda();
  if(typeof notifSino==='function')notifSino();
  pintarBotaoFiltros();
  pintarAcaoDoCabecalho();
}
/* Redesenha a página inteira: título e subtítulo, botão de filtros do
   cabeçalho, e o HTML da vista do separador atual (vDashboard, vProperties…).
   Substitui o innerHTML de #view, por isso o estado do DOM anterior perde-se;
   no fim torna os cartões focáveis e repinta as miniaturas dos imóveis.
   Devolve: nada — redesenha a vista no DOM. */
function render(){
  /* Acompanhar as peças é a REGRA, e não um pedido de cada sítio: era assim
     que os inquilinos, os movimentos e tudo o resto continuavam a trocar de
     golpe enquanto só três chamadas se lembravam de pedir. Só no mesmo ecrã —
     ver continuidade.js. */
  const ecra=tab+'|'+(setPage||'');
  const antes=(ecra===_ecraPintado&&!contSuspensa)?medirContinuidade(view()):null;
  /* no mesmo ecrã, o painel dos filtros aberto fica onde estava rolado */
  const rolou=ecra===_ecraPintado?rolagemDoPainel():0;
  _ecraPintado=ecra;
  pintarCabecalhoDoEcra();
  _listasVivas=[];                 // o que sobrou de uma vista construída e não usada não conta
  /* A vista é a que o serviço do separador registou (servicos.js): a base
     não nomeia serviços. Sem vista são duas coisas diferentes, e cada uma tem
     o seu ecrã em vez de rebentar: o serviço está desligado nesta conta (diz
     quem o liga), ou está ligado e a vista não resolve — um defeito, que se
     diz e se relata (servicos.js:vistaNaoCarregouHtml). */
  const vista=vistaDoSeparador(tab);
  let html=vista?vista():separadorLigado(tab)?vistaNaoCarregouHtml(tab):servicoDesligadoHtml(tab);
  /* por cima de cada vista, a casca: os separadores da área
     (navegacao.js:abasDaArea) — da base, e não de cada serviço, para serem os
     mesmos em todo o lado */
  html=abasDaArea()+html;
  /* A entrada dos gráficos é de quem chega ao ecrã, não de cada repintura: o
     render corre também quando a sincronização adota o estado do servidor de 3
     em 3 minutos (cloud/nucleo.js:applyState) e a cada gesto que só mexe num
     cartão. A marca fica até à próxima pintura, e as repinturas locais que
     acontecem lá dentro (o donutDrill) são de quem tocou no gráfico. */
  view().classList.toggle('entra',!!_entrar);_entrar=0;
  /* quem está a escrever na pesquisa não perde o campo: a barra fica e a
     vista troca-se à volta dela (vistas.js:pintarAVoltaDaPesquisa) */
  if(!pintarAVoltaDaPesquisa(view(),html))view().innerHTML=html;
  pintarListasVivas();             // as listas vivas, pela mesma via
  reporRolagemDoPainel(rolou);
  /* O que cada serviço pinta DEPOIS de o HTML estar posto — registado com
     depois:{separador:'nome'} (servicos.js:depoisDoSeparador): a lista dos
     movimentos com motor próprio (o innerHTML traz a moldura e o #txLista
     vazio, e quem o enche é o pintarListaTx, que é o mesmo que depois o
     acerta linha a linha sem passar por aqui), as rendas dos grupos dos
     contratos, a criação rápida da visão geral, as miniaturas dos imóveis. */
  const depois=depoisDoSeparador(tab);if(depois)depois();
  /* As abas da área saem da cabeça da vista para a casa delas, por cima do
     #view (navegacao.js:abasAssentar): a mesma fila fica o mesmo nó, e o
     realce desliza para a aba nova em vez de nascer já lá. Só com a vista
     inteira, depois do «depois»: as abas medem-se (abasApertar,
     abasPolegarEm), e medir obriga o browser a fazer o layout ali. Com o
     #txLista ainda vazio, a página dos Movimentos ficava mais curta do que o
     ecrã, o browser prendia o scroll a 0, e a lista voltava cheia com a
     página no topo — medido: scrollY 4021 → 0 a cada repintura a meio da
     lista (o toque longo que entra na seleção, o «Selecionar vários», o
     Cancelar, a sincronização). */
  abasAssentar();
  tornarFocavel(view());
  marcarDatasVazias(view());
  /* Numa microtarefa, e não já: o render é embrulhado quatro vezes pela camada
     da nuvem, e são esses embrulhos que acrescentam as caixas de seleção, os
     kebabs e as barras — tudo coisas que mexem no sítio das linhas. Medir aqui
     era medir posições que ainda iam mudar. A microtarefa corre depois da
     cadeia toda e ainda antes de o browser pintar, que é a janela de que esta
     técnica precisa. */
  if(antes)Promise.resolve().then(()=>aplicarContinuidade(antes,view()));
  /* fora do caminho da pintura: a caixa já tem a altura certa e vazia, por isso
     enchê-la mais tarde não faz nada saltar */
  /* No quadro seguinte, e não à espera de tempo morto: com um
     requestIdleCallback de 400ms de tecto, um arranque cheio deixava a caixa
     da variação vazia quase um segundo. Assim não bloqueia a primeira pintura
     e ninguém vê a espera. O setTimeout é para o separador escondido, onde o
     requestAnimationFrame não corre — e onde também ninguém está a ver. */
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(pintarSeriesKpi);
  else setTimeout(pintarSeriesKpi,0);
  /* Num separador escondido o quadro NUNCA corre — e sem esta rede a caixa
     ficava vazia até alguém voltar ao separador. Aí não custa nada fazê-lo
     já: ninguém está a ver, e não há pintura nenhuma para atrasar. */
  setTimeout(function(){if(document.hidden)pintarSeriesKpi()},0);
  contarValores();
  refrescarFichas();               // uma ficha aberta por baixo de um formulário não fica a mentir
}
/* true enquanto o render pinta um vizinho à parte (pintarVistaAParte): as
   abas da área dele não vão para a casa das abas (navegacao.js:abasAssentar) */
let _pintarAParte=false;
/* Pinta OUTRO separador num contentor à parte, sem mudar de separador: é o
   vizinho que o carrossel mostra a entrar enquanto o dedo arrasta
   (navegacao.js:sepVizinho). É o render de sempre — o global, com os
   embrulhos da nuvem —, para o vizinho ser o que vai ficar e não um esboço:
   a vista, as listas vivas, o que o serviço pinta depois (a lista dos
   movimentos, as rendas dos grupos, as miniaturas), o que a nuvem decora (os
   pendentes por confirmar, o selo de partilhado) e as Pessoas com o
   segmentado delas. Para todos encontrarem o contentor pelos sítios de
   sempre (o view(), o #txLista, o [data-lp] no documento), o id do #view
   passa ao contentor durante a pintura e volta no fim, aconteça o que
   acontecer; o separador e o ecrã pintado também. O que o render escreve fora
   do #view (o cabeçalho) volta a ser o do separador onde se está, pela mesma
   via da repintura parcial (refrescarListasVivas). No fim saem as abas da
   área (ficam as vivas, por cima) e os ids — dois
   #txLista no documento davam um getElementById errado.
   Recebe: id — o separador a pintar; el — o contentor (já no documento).
   Devolve: true se pintou; false sem vista ou se a pintura rebentou. */
function pintarVistaAParte(id,el){
  const real=view();
  if(!real||!el||!vistaDoSeparador(id)||typeof el.querySelectorAll!=='function')return false;
  const tabAntes=tab,ecraAntes=_ecraPintado,entrarAntes=_entrar;
  let ok=false;
  real.removeAttribute('id');el.id='view';_pintarAParte=true;
  try{
    tab=id;_entrar=0;              // quem espreita não entra em cena: nem gráficos a crescer nem números a contar
    render();
    ok=true;
  }catch(e){ok=false}
  finally{
    tab=tabAntes;_ecraPintado=ecraAntes;_entrar=entrarAntes;_pintarAParte=false;
    el.removeAttribute('id');real.id='view';
    try{pintarCabecalhoDoEcra();if(window.CW&&CW.selCabecalho)CW.selCabecalho()}catch(e){}
  }
  if(typeof semIds==='function')semIds(el);
  return ok;
}
let kpiN=0;const KPI_REG={};
/* Há movimentos do ano passado?

   Decide se os cartões abrem espaço para a série. Uma faixa vazia em todos os
   cartões de quem começou a usar a app este mês seria pior do que não ter
   nada — e a pergunta responde-se com uma passagem pelos dados, uma vez por
   pintura, em vez de uma por indicador.
   Devolve: verdadeiro se há pelo menos um movimento do ano anterior. */
function haAnoAnterior(){
  const ant=String(YEAR-1);
  return (db.transactions||[]).some(t=>String(t.date||'').startsWith(ant));
}
/* Desenha a linha dos meses da série, pequena, para se ler a forma e não os
   valores: é uma silhueta, não um gráfico. Os meses são os mesmos que a
   janela do indicador desenha (o evo devolve os dois), e a passagem de ano
   leva o mesmo traço fino da divisão dos gráficos (graficos.js:divisoesSvg).
   Recebe: vals — os valores de cada mês (números); divisoes (opcional) —
   [{i}], o índice do primeiro mês de cada ano novo.
   Devolve: o HTML do SVG, ou '' se não há nada que se veja. */
function silhuetaKpi(vals,divisoes){
  const v=(vals||[]).map(x=>+x||0);
  if(v.length<2)return '';
  const min=Math.min(...v),max=Math.max(...v);
  if(max===min)return '';
  const W=100,H=16,X=i=>i/(v.length-1)*W;
  const pts=v.map((x,i)=>`${X(i).toFixed(1)},${(H-((x-min)/(max-min))*H).toFixed(1)}`).join(' ');
  const div=(divisoes||[]).filter(d=>Number.isInteger(d.i)&&d.i>0&&d.i<v.length).map(d=>{const x=((X(d.i-1)+X(d.i))/2).toFixed(1);
    return `<line class="kdivisao" x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="currentColor" stroke-opacity=".35" stroke-width="1" stroke-dasharray="2 2" vector-effect="non-scaling-stroke"/>`}).join('');
  return `<svg class="ksilhueta" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${div}
    <polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
/* O número que o cartão mostra é o mesmo que a série diz deste ano?

   É a pergunta que faltava, e sem ela a app dizia uma coisa falsa. Na visão
   geral o número do cartão é o do ano corrente e a comparação entre anos bate
   certo; nos Movimentos, o Saldo soma o FILTRO INTEIRO — todos os anos — e
   mostrava −17 000 € com uma comparação a falar de −3 400 €. Uma variação
   pendurada num número que não é de um ano não quer dizer nada.

   Compara-se pelo texto já formatado, com o formatador com que o cartão foi
   escrito: o da série (fmt), ou o fmtValor quando o cartão escreve o valor de
   outra maneira — a Visão geral põe os cêntimos no cartão («29 910,00 €») e
   arredonda a faixa («2025: 27 690 €»). Se os dois não derem exatamente a
   mesma string, não estão a falar da mesma coisa e a faixa cala-se.
   Recebe: cx — a caixa da série, que vive dentro do cartão; s — a série
   ({fmt, fmtValor opcional, …}); ano — a entrada do ano corrente ({label,value}).
   Devolve: verdadeiro se o cartão mostra o valor deste ano. */
function falaDoMesmo(cx,s,ano){
  const cartao=cx.closest?cx.closest('.card.kpi'):null;
  const alvo=cartao&&cartao.querySelector('.value');
  /* o cartão escrito com outro formatador: compara-se com esse (numa cópia —
     a faixa continua a escrever o ano anterior com o da série) */
  if(s.fmtValor)s=Object.assign({},s,{fmt:s.fmtValor});
  if(!alvo||!s.fmt)return false;
  const limpa=t=>String(t==null?'':t).replace(/\s+/g,' ').trim();
  return limpa(alvo.textContent)===limpa(s.fmt(ano.value));
}
/* Um número que chega a contar.

   Só a CHEGAR a um ecrã: o render corre também na sincronização de fundo e a
   cada gesto que repinta, e um número a contar de dois em dois minutos não é
   vida, é ruído. A marca é a mesma que os gráficos usam (#view.entra).

   Não inventa o formato. O texto final é o que a app já formatou — com o
   espaço a separar milhares, o sinal de menos próprio e o símbolo da moeda —
   e a contagem lê a forma do original e troca só os dígitos. No fim escreve de
   volta o texto original, tal e qual: assim não há maneira de a animação
   deixar o número diferente do que devia ser.

   E nada salta: a largura é fixada antes de começar, porque um número que
   ganha dígitos ganha largura e empurra o que está ao lado.
   Devolve: nada — anima os valores dos cartões que estão no ecrã. */
function contarValores(){
  const raiz=view();
  if(!raiz||!raiz.classList.contains('entra')||semMovimento())return;
  const dur=msDoToken('--desenho',500);
  [].slice.call(raiz.querySelectorAll('.card.kpi .value')).forEach(function(el){
    if(el.dataset.contou)return;
    el.dataset.contou='1';
    const texto=el.textContent;
    const m=texto.match(/-?\u2212?[\d\s\u00a0.,]*\d/);       // o número dentro do texto
    if(!m)return;
    const cru=m[0];
    const alvo=Number(cru.replace(/[\s\u00a0]/g,'').replace(/\u2212/g,'-').replace(',','.'));
    if(!isFinite(alvo)||!alvo)return;
    /* a largura fica presa no valor final: sem isto, os dígitos a entrarem um
       a um empurravam o cartão e os vizinhos */
    try{el.style.minWidth=Math.ceil(el.getBoundingClientRect().width)+'px'}catch(e){}
    const casas=(cru.split(/[.,]/)[1]||'').length;
    /* Rede: num separador escondido o requestAnimationFrame nao corre, e a
       contagem nunca comeca. O numero fica certo — o texto de partida ja e o
       final —, mas a largura presa ficaria presa para sempre. */
    const acabar=function(){el.textContent=texto;el.style.minWidth=''};
    setTimeout(acabar,dur+400);
    const t0=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
    const passo=function(){
      const agora=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
      const p=Math.min(1,(agora-t0)/dur);
      if(p>=1){acabar();return}
      /* a mesma curva de quem entra em cena, para o número acompanhar o resto */
      const e=1-Math.pow(1-p,3);
      el.textContent=texto.replace(cru,comAFormaDe(cru,alvo*e,casas));
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  });
}
/* Escreve um número com a MESMA forma de outro: os mesmos separadores, as
   mesmas casas, o mesmo sinal de menos. Não é um formatador — é um decalque,
   para a contagem nunca inventar um formato que a app não usa.
   Recebe: modelo — o texto do número final; v — o valor a escrever; casas — as
   casas decimais do modelo.
   Devolve: o número escrito à maneira do modelo. */
function comAFormaDe(modelo,v,casas){
  const sep=/\u00a0/.test(modelo)?'\u00a0':' ';
  const menos=/\u2212/.test(modelo)?'\u2212':'-';
  const dec=modelo.indexOf(',')>-1?',':'.';
  const neg=v<0;v=Math.abs(v);
  let txt=casas?v.toFixed(casas):String(Math.round(v));
  let inteiro=casas?txt.slice(0,txt.length-casas-1):txt;
  const resto=casas?dec+txt.slice(-casas):'';
  if(/[\s\u00a0]/.test(modelo))inteiro=inteiro.replace(/\B(?=(\d{3})+(?!\d))/g,sep);
  return (neg?menos:'')+inteiro+resto;
}
/* Enche as caixas de série dos indicadores que estão no ecrã.

   Corre DEPOIS da pintura e fora do caminho dela: medido com 500 movimentos,
   correr as séries de todos os indicadores custa 24ms, que é metade de uma
   pintura inteira. E só os que estão à vista — os registos antigos do KPI_REG
   ficam lá para trás e não interessam a ninguém.
   Devolve: nada — escreve dentro das caixas que já lá estavam. */
function pintarSeriesKpi(){
  const caixas=[].slice.call((view()||document).querySelectorAll('.kserie[data-kpi]'));
  caixas.forEach(function(cx){
    if(cx.dataset.feito)return;
    cx.dataset.feito='1';
    const reg=KPI_REG[cx.getAttribute('data-kpi')];if(!reg||!reg.evo)return;
    let s;try{s=reg.evo()}catch(e){return}
    if(!s)return;
    const anos=(s.yearly||[]).slice().sort((a,b)=>Number(a.label)-Number(b.label));
    const hoje=anos[anos.length-1],antes=anos[anos.length-2];
    let txt='';
    if(hoje&&antes&&Number(hoje.label)===YEAR&&Number(antes.label)===YEAR-1&&falaDoMesmo(cx,s,hoje)){
      const a=Number(antes.value)||0,h=Number(hoje.value)||0,d=h-a;
      /* dois zeros nao se comparam: «igual» entre nada e nada e ruido */
      if(!a&&!h){cx.innerHTML='';return}
      /* sem ano anterior com valor não há percentagem que signifique alguma
         coisa: diz-se o que se sabe, que é que antes não havia nada */
      const pct=a?Math.round(Math.abs(d)/Math.abs(a)*100):null;
      const sinal=d>0?'pos':d<0?'neg':'';
      /* diz-se o termo de comparação, e não só a mudança: «face a 2025» nomeia
         o ano mas não o número, e sem o número não se percebe do que se fala */
      txt=`<span class="kvar ${sinal}">${d>0?'▲':d<0?'▼':'='} ${pct===null?(h?'novo':'igual'):pct+'%'}</span>
        <span class="kvsub">${antes.label}: ${s.fmt?s.fmt(a):a}</span>`;
    }
    cx.innerHTML=silhuetaKpi(s.monthly,s.divisoes)+txt;
  });
}
/* Abre e fecha a explicação de um cartão de indicador sem janela (o .expl do
   kpi com «why»). Era um document.getElementById(…).classList.toggle('open')
   escrito no atributo, e a gramática das ações não tem nem o document nem o
   classList. O cartão é o próprio elemento tocado, e existe sempre — é ele que
   traz a ação.
   Recebe: id — o id do cartão ('k1', 'k2'…).
   Devolve: nada — alterna a classe .open do cartão. */
function kpiPorque(id){document.getElementById(id).classList.toggle('open')}
/* evo: função que devolve a série do indicador ao longo do tempo; ao tocar abre-se uma janela com a evolução
   Recebe: l — o rótulo do cartão; v — o valor já formatado (string); c (opcional) — classe de cor ('pos', 'neg',
   'amber' ou vazio); f (opcional) — texto do rodapé; why (opcional) — explicação que abre ao toque;
   evo (opcional) — função sem argumentos que devolve a série ({monthly, yearly, fmt, …}) para a janela de evolução;
   com evo.anual verdadeiro, o cartão abre espaço para a faixa da série, o que
   só é honesto quando o valor mostrado É o do ano corrente — nos Movimentos o
   valor é a soma do filtro inteiro e a faixa não tem do que falar;
   acao (opcional) — {label, act} de um botão que a janela oferece no rodapé (ex.: filtrar por este tipo);
   o (opcional) — o que a Visão geral acrescenta ao cartão sem mudar os outros
   ecrãs: cls (classes a juntar ao cartão), cor (a cor da série, para a
   bolinha antes do rótulo — vem do tema.js:COR_SERIE, nunca um hex à mão),
   serie (a cor das linhas da janela, quando não é a da bolinha — o Fluxo de caixa
   tem a bolinha do tema escuro, por o cartão ser escuro) e extra (HTML de uma
   linha a mais, entre a série e o rodapé) e janela (verdadeiro: o porquê
   abre numa janela, como os da Visão geral, e o cartão não cresce — os
   números da Declaração, KAN-170; o porquê fica no cartão, escondido, e a
   janela lê-o de lá, kpiJanela).
   Devolve: string HTML do cartão KPI. */
const kpi=(l,v,c,f,why,evo,acao,o)=>{
  const id='k'+(++kpiN);
  o=o||{};
  /* a bolinha vive DENTRO do rótulo e não tem texto: o rótulo continua a ler-se
     «Receita» (o dashKey do painel e o título da janela leem o texto dele) */
  const bola=o.cor?`<i class="kdot" data-fundo="${esc(o.cor)}" aria-hidden="true"></i>`:'';
  const cls=o.cls?' '+o.cls:'';
  if(evo){KPI_REG[id]={title:l,why:why||'',evo,acao:acao||null,cor:o.serie||o.cor||''};
    /* A caixa da série nasce VAZIA e com a altura certa. Quem a enche é o
       pintarSeriesKpi, depois de a página estar pintada — encher uma caixa que
       ainda não tem altura faria saltar tudo o que está por baixo, que foi
       precisamente a queixa dos «quadrados que aparecem desalinhados». */
    return `<div class="card kpi evo${cls}" id="${id}" data-toca="camada" data-click="kpiModal('${jsq(id)}')"><span class="kic">${ic('trend',11)}</span>
      <div class="label">${bola}${l}</div><div class="value ${c||''}">${v}</div>${(evo.anual&&haAnoAnterior())?`<div class="kserie" data-kpi="${id}"></div>`:''}${o.extra||''}${f?`<div class="foot">${f}</div>`:''}</div>`}
  /* registado como os de série (o embrulho da nuvem, web/cloud/painel.js, só
     abre os registados), mas sem série: abre o porquê (kpiJanela) */
  if(why&&o.janela){KPI_REG[id]={title:l,why:why,evo:null,acao:null,janela:true};return `<div class="card kpi why janela${cls}" id="${id}" data-toca="camada" data-click="kpiModal('${jsq(id)}')" aria-haspopup="dialog">
    <div class="label">${bola}${l}</div><div class="value ${c||''}">${v}</div>${o.extra||''}${f?`<div class="foot">${f}</div>`:''}
    <div class="expl">${why}</div></div>`}
  return `<div class="card kpi ${why?'why':''}${cls}" id="${id}" ${why?`data-toca="nada" data-click="kpiPorque('${jsq(id)}')"`:''}>
    <div class="label">${bola}${l}</div><div class="value ${c||''}">${v}</div>${o.extra||''}${f?`<div class="foot">${f}</div>`:''}
    ${why?`<div class="expl">${why}</div>`:''}</div>`;
};
/* A tabela da janela de um indicador — só quando diz o que o gráfico não diz.

   Na visão geral, os quatro cartões abriam com dois gráficos e uma tabela, e
   a tabela era o segundo gráfico escrito por extenso: os mesmos anos, os
   mesmos valores, mais nada. Ler duas vezes a mesma coisa não é ler melhor.

   Fica quando há uma SEGUNDA coluna, que o gráfico não pode mostrar — e que
   quase sempre está noutra unidade: a rentabilidade bruta traz a renda anual em
   euros, a dívida face ao valor e o património líquido trazem a dívida, a avaliação traz o resultado anual. E fica
   quando não há gráfico nenhum para repetir: com um ano só não se desenha
   uma linha, e sem a tabela o bloco desaparecia.
   Recebe: k — o registo do cartão ({title,…}); d — o que o evo() devolveu;
   fmt — como formatar cada valor.
   Devolve: o HTML da tabela, ou vazio quando ela só repetiria o gráfico. */
function tabelaDoKpi(k,d,fmt){
  const anos=d.yearly||[];
  if(!anos.length)return '';
  const extra=anos[0].extra!==undefined;
  if(!extra&&anos.length>1)return '';
  return `<div class="tablewrap"><table class="table"><thead><tr><th>${d.yearlyTitle?'Período':'Ano'}</th><th>${esc(k.title)}</th>${extra?'<th>'+esc(d.extraTitle||'')+'</th>':''}</tr></thead><tbody>
    ${anos.map(y=>`<tr><td><b>${esc(String(y.label))}</b></td><td>${fmt(y.value)}</td>${y.extra!==undefined?`<td>${y.extra}</td>`:''}</tr>`).join('')}</tbody></table></div>`;
}
/* abre a janela de evolução de um KPI: corre o evo() registado no cartão e
   mostra a série mês a mês, a ano a ano e a tabela. Se o evo falhar ou não
   devolver nada, simplesmente não abre.
   As duas linhas levam a cor da série do cartão (o contrato: Receita --in,
   Despesas --out, Prestações --loan, Fluxo de caixa --accent), e sem ela o cobalto
   — o «Ano a ano» chegou a sair no laranja das despesas em todos os cartões,
   a Receita incluída. O «Mês a mês» acaba no mês corrente
   (vistas.js:mesesAMostrar): os meses que ainda não chegaram desenhavam-se a
   0 €, como se fossem um valor registado. Um evo que traz os meses da
   janela (meses, divisoes e mesTitulo, como o evoMoney: os últimos 12
   meses, ou os de um ano) desenha-os tal e qual, com o título e a divisão da
   passagem de ano — são os mesmos meses que a silhueta do cartão mostra.
   Um cartão sem série que explica numa janela (o kpi com o.janela) abre o
   porquê (kpiJanela).
   Recebe: id — o id do cartão KPI ('k1', 'k2', …) registado em KPI_REG.
   Devolve: nada — abre a janela de evolução (ou nada, se o evo falhar). */
function kpiModal(id){
  const k=KPI_REG[id];if(!k)return;
  if(k.janela){const el=document.getElementById(id);if(el)kpiJanela(el);return}
  let d;try{d=k.evo()}catch(e){d=null}
  if(!d)return;
  const fmt=d.fmt||euro,cor=k.cor||COR_SERIE.cashflow;
  const vals=(d.yearly||[]).map(y=>y.value);
  let mensal='';
  if(d.monthly&&d.meses)mensal=`<div><div class="flabel">${esc(d.mesTitulo||'Últimos 12 meses')}</div>${cLine([{name:k.title,values:d.monthly.slice(),color:cor}],d.meses.eixo,{h:170,fmt,rotulos:d.meses.ler,divisoes:d.divisoes})}</div>`;
  else if(d.monthly){const ate=mesesAMostrar([d.monthly]);
    mensal=`<div><div class="flabel">Mês a mês em ${YEAR}</div>${cLine([{name:k.title,values:d.monthly.slice(0,ate),color:cor}],MES.slice(0,ate),{h:170,fmt})}</div>`}
  const body=`<div class="form">
    ${k.why?`<div class="hint">${k.why}</div>`:''}
    ${mensal}
    ${(d.yearly||[]).length>1?`<div><div class="flabel">${d.yearlyTitle||'Ano a ano'}</div>${cLine([{name:k.title,values:vals,color:cor}],d.yearly.map(y=>String(y.label)),{h:170,fmt,marks:d.marks})}</div>`:''}
    ${tabelaDoKpi(k,d,fmt)}
    ${d.note?`<div class="hint">${d.note}</div>`:''}</div>`;
  openModal(k.title,body,`<button class="btn${k.acao?'':' primary'}" data-toca="camada" data-click="closeModal()">Fechar</button>`+
    (k.acao?`<button class="btn primary" data-toca="vista" data-click="closeModal();${k.acao.act}">${esc(k.acao.label)}</button>`:''));
}
/* A janela de um cartão de indicador sem série que explica numa janela (o kpi
   com o.janela — os números da Declaração, KAN-170, «como os KPIs da vista
   geral»): o rótulo no título, o valor em grande, as linhas do cartão (o
   rodapé e as linhas a mais: o já retido e a falta, o reporte, o AIMI, as
   rendas fora do Anexo F) e o porquê, lidos do próprio cartão. O cartão não
   muda: não cresce nem fecha, e tem sempre o mesmo tamanho.
   Recebe: el — o elemento do cartão (.kpi.janela).
   Devolve: nada — abre a janela. */
function kpiJanela(el){
  const q=s=>el.querySelector(s),lab=q('.label'),val=q('.value'),expl=q('.expl');
  const titulo=lab?String(lab.textContent||'').trim():'';
  const cls=val?String(val.className||'').replace(/\bvalue\b/,'').trim():'';
  const linhas=[...el.querySelectorAll('.foot')].map(x=>x.innerHTML).filter(x=>String(x).trim());
  const body=`<div class="form kpi-janela">
    <div class="value kpi-janela-valor${cls?' '+cls:''}">${val?val.innerHTML:''}</div>
    ${linhas.length?`<ul class="kpi-janela-linhas">${linhas.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}
    ${expl?`<p class="kpi-janela-porque">${expl.innerHTML}</p>`:''}</div>`;
  openModal(titulo,body,`<button type="button" class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>`);
}
/* anos com movimentos que contam nesta vista (o mesmo peso das métricas: imóvel,
   grupo ou âmbito todo), mais o corrente
   Recebe: pid (opcional) — id do imóvel ou 'g:ID' de um grupo; vazio/null usa o âmbito todo.
   Devolve: array de anos (números) por ordem ascendente. */
function yearsWithData(pid){
  const ys={};ys[YEAR]=1;
  db.transactions.forEach(t=>{const y=Number(String(t.date||'').slice(0,4));if(y&&txWeight(t,pid,false)>0)ys[y]=1});
  return Object.keys(ys).map(Number).sort();
}
/* Quantos meses do ano corrente um gráfico mensal mostra: até ao mês corrente,
   ou até ao último com algum valor quando há movimentos com data futura (a app
   aceita-os, e o fim da linha tem de bater com o total do cartão). O canvas
   acaba o eixo no mês corrente («jan · mai · out»): uma linha que seguisse
   por nov e dez ao nível de hoje lia-se como valor registado.
   Recebe: series — arrays de 12 valores (um por mês) que o gráfico desenha.
   Devolve: o número de meses a mostrar, de mês corrente + 1 até 12. */
function mesesAMostrar(series){
  const agora=new Date().getMonth();
  let ate=11;
  while(ate>agora&&!series.some(s=>Number((s||[])[ate])))ate--;
  return ate+1;
}
/* série histórica de um campo monetário das métricas (income, op, loan ou cf):
   mês a mês no ano corrente e ano a ano nos anos com movimentos. pid limita a
   um imóvel ou grupo; sem fmt, formata em euros.
   O ano a ano começa no primeiro ano em que o campo tem valor (o corrente fica
   sempre) e não salta anos: o yearsWithData só dá os anos com algum movimento,
   e um empréstimo de 2020 fazia o eixo dizer «2020 · 2025 · 2026», com 2020 a
   0 € e à mesma distância de 2025 do que 2026 — a reta lia-se como uma receita
   a crescer aos poucos durante os anos que faltam.
   O mês a mês são os últimos 12 meses de registos (metricas.js:janelaMeses,
   a decisão do Martinho de 2026-11-01), os mesmos na silhueta do cartão e no
   «Mês a mês» da janela.
   Recebe: field — o campo das métricas ('income', 'op', 'loan' ou 'cf'); pid (opcional) — id do imóvel ou de grupo
   ('g:…'), null/vazio para o âmbito todo; fmt (opcional) — função de formatação dos valores.
   Devolve: objeto {fmt, monthly (o total de cada mês da janela), meses ({eixo, ler}), divisoes ([{i, label}]),
   mesTitulo, yearly (array de {label: ano, value}, anos seguidos)} para a janela do KPI. */
function evoMoney(field,pid,fmt){
  const kind={income:'income',op:'expense',loan:'loan'}[field];
  const jan=janelaMeses(null,t=>txWeight(t,pid,true)>0),r=rotulosDaJanela(jan),m_=k=>mensalNaJanela(jan,pid,k,true);
  let monthly;
  if(kind)monthly=m_(kind);
  else{const inc=m_('income'),exp=m_('expense'),ln=m_('loan'),am=m_('amort');monthly=inc.map((v,i)=>v-exp[i]-ln[i]-am[i])}
  const valor=y=>metrics(y,pid,{share:true})[field];
  const anos=yearsWithData(pid);
  /* os anos do princípio em que o campo é zero saem; o corrente fica, e o
     anterior também quando tem movimentos — é com ele que a faixa do cartão
     compara («▲ novo · 2025: 0 €», pintarSeriesKpi). Entre o primeiro e o
     último que ficam, entram os que faltam. */
  let i=0;while(i<anos.length-1&&anos[i]<YEAR-1&&!valor(anos[i]))i++;
  const de=anos[i],a=anos[anos.length-1],yearly=[];
  for(let y=de;y<=a;y++)yearly.push({label:y,value:valor(y)});
  return {fmt:fmt||euro,monthly,meses:{eixo:r.eixo,ler:r.ler},divisoes:r.divisoes,mesTitulo:'Últimos 12 meses',yearly};
}
// atalho: totais mensais na quota-parte (saldos.js:sh — sem titular, por inteiro)
// Recebe: y — o ano (número); pid — id do imóvel ou de grupo ('g:…'), ou null para o âmbito todo; kind — 'income', 'expense', 'loan' ou 'amort'.
// Devolve: array de 12 números — o total de cada mês desse ano.
const monthly_=(y,pid,kind)=>monthly(y,pid,kind,true);
const WHY={
  receita:'O que entrou este ano. Não é a renda contratada — é o que foi mesmo lançado. Cauções e empréstimos recebidos ficam de fora: são dinheiro a devolver. No IRS, as Finanças contam a caução de um arrendamento como renda no ano em que a recebes (Ofício Circulado 20256/2023), e a página do IRS já a conta.',
  despesas:'Soma dos movimentos de despesa do ano: impostos, condomínio, seguros, obras, manutenção. Não inclui prestações da hipoteca.',
  prestacoes:'Capital, juros e selo das prestações. Separado das despesas porque parte é poupança, não custo. As amortizações antecipadas ficam à parte, no rodapé.',
  cashflow:'O que sobra do que entrou: a receita menos as despesas, as prestações e as amortizações antecipadas. Se for negativo, o que falta saiu do teu bolso. Uma amortização também conta como saída, embora baixe a dívida.',
  yieldBruto:'As rendas de um ano, pelos contratos em vigor, a dividir pelo valor de mercado das casas arrendadas. Não desconta despesas nem impostos; serve para comparar com os anúncios.',
  cap:'O que as casas rendem depois das despesas, a dividir pelo valor de mercado. As prestações da hipoteca ficam de fora: mede a casa, e não o empréstimo. No ano em curso, o resultado até hoje divide-se pelos meses que já passaram e multiplica-se por 12.',
  aquisicao:'O fluxo de caixa do ano até hoje a dividir pelo preço de compra, com o crédito incluído. Não é o que rendeu só o dinheiro que saiu do teu bolso: para isso, ao preço descontava-se o que o banco emprestou.',
  ltv:'Quanto deves face ao que as casas valem: a dívida a dividir pelo valor de mercado. Com 40%, deves 40 € por cada 100 € de valor. Quanto mais baixo, menos pesa a dívida.',
  valorIntro:'O valor de mercado que introduziste na ficha do imóvel. É a tua estimativa, não um cálculo.',
  valorRend:'Quanto podias pagar hoje por um imóvel para ele te dar a rentabilidade que queres ter: o resultado anual (rendas menos despesas, sem o crédito) a dividir por essa rentabilidade. No ano em curso, o resultado até hoje divide-se pelos meses que já passaram e multiplica-se por 12.',
  diferenca:'Positivo: as rendas justificam mais do que o valor de mercado que indicaste. Sem valor de mercado na ficha não há comparação.',
  equity:'O valor de mercado menos o que ainda deves ao banco. É o que sobraria se vendesses hoje e pagasses os créditos, antes dos impostos e das despesas da venda. Sobe e desce com o valor de mercado: não é o dinheiro que já investiste.',
  rendaHoje:'Soma das rendas anuais dos contratos em vigor, aos valores de hoje.',
  rendaFim:'A mesma soma no último ano do horizonte, já com os aumentos anuais aplicados.',
  totalPeriodo:'Soma de todas as rendas do período projetado.',
  cashflowFim:'Rendas projetadas menos o IRS sobre elas, as despesas previstas e as prestações desse ano. As despesas são os planeados de despesa — o IMI, o condomínio e o seguro da ficha de cada imóvel e os que marcaste nos Planeados — levados ao ano e a crescer com a inflação; obras e reparações pagas de uma vez não se projetam. IRS sobre as rendas brutas, à taxa de cada contrato: o IMI, o condomínio e as obras baixam-no na declaração, e aqui não se descontam. Conta no ano das rendas, embora se pague no ano seguinte.'
};
// cartão genérico das vistas: título, subtítulo opcional e corpo em HTML
// Recebe: t — o título; s — o subtítulo (vazio para não aparecer); b — o corpo, em HTML.
// Devolve: string HTML do cartão.
const card=(t,s,b)=>`<div class="card"><div><div class="title">${t}</div>${s?`<div class="small">${s}</div>`:''}</div><div class="u-mt-13px">${b}</div></div>`;
const stop='event.stopPropagation();';
/* botão "⋮" dos cartões: abre o mesmo menu do toque longo */
/* A porta das opções de um registo, e é a MESMA em toda a app.

   Eram três: um .iconbtn de 44px nos Movimentos, este, que era um .btn.sm de
   37x40 e sem rótulo nenhum, e um terceiro nas Visitas com o nome «Mais».
   Três formas, três tamanhos e três nomes para a mesma ideia — quem aprende a
   reconhecer a porta numa lista não a reconhece na seguinte, e é por isso que
   o toque longo continua a parecer a única maneira de lá chegar.
   Recebe: v — a chave do registo, a mesma do toque longo ('prop:ID', 'ct:ID'…).
   Devolve: o HTML do botão de opções. */
const kebab=v=>`<button type="button" class="iconbtn opcoes" aria-label="Opções" data-toca="camada" data-click="${stop}lpMenu('${jsq(v)}')">${ic('dots',18)}</button>`;
let _lockY=0;
/* trava o scroll do fundo enquanto houver um modal ou o menu lateral aberto,
   e repõe a posição ao destravar. Corre a cada abrir/fechar (componentes.js e
   navegacao.js chamam-na) e é idempotente: só mexe quando o estado muda.
   Devolve: nada — mexe nas classes do documento e na posição do scroll. */
function lockPage(){try{
  const on=modalStack.length>0||document.body.classList.contains('open'),h=document.documentElement,was=h.classList.contains('noscroll');
  if(on&&!was){_lockY=window.scrollY||0;h.classList.add('noscroll');document.body.style.top=(-_lockY)+'px'}
  else if(!on&&was){h.classList.remove('noscroll');document.body.style.top='';window.scrollTo(0,_lockY)}
}catch(e){}}

/* cartão reutilizável: saldos entre proprietários (de um imóvel ou de todos),
   embrulhado na sua fila (.cols) para os ecrãs que o põem solto — a Avaliação
   e os Movimentos. A Visão geral usa o cartão sem a fila (contasCard), porque
   o põe ao lado do Portefólio.
   Recebe: pid — id do imóvel a que limitar, ou null/vazio para todos os do âmbito.
   Devolve: string HTML do cartão, ou vazia se não há saldos a mostrar. */
function balancesCard(pid){
  const c=contasCard(pid);
  return c?`<div class="cols">${c}</div>`:'';
}
/* O nome curto de um proprietário numa frase de contas: o primeiro nome, como
   o canvas escreve («Pedro paga 412,30 € a Maria»), a menos que outro da mesma
   conta tenha o mesmo primeiro nome — aí o nome inteiro, para não se trocarem.
   Recebe: id — o id do proprietário; ids — os ids de todos os que aparecem.
   Devolve: o nome (texto, por escapar); '?' sem ficha. */
function nomeCurto(id,ids){
  const nome=String((owner(id)||{}).name||'?').trim()||'?',pri=nome.split(/\s+/)[0];
  const repete=(ids||[]).some(o=>o!==id&&String((owner(o)||{}).name||'').trim().split(/\s+/)[0]===pri);
  return repete?nome:pri;
}
/* De que imóveis são as contas entre proprietários, para a legenda dos cartões
   (contasCard e avaliacao.js:avaContasCard): com um grupo ou um proprietário no
   filtro, os saldos são a soma de vários imóveis.
   Recebe: pid — id do imóvel, 'g:ID' de um grupo, 'g:o:UID' de um proprietário, ou null/vazio para todos.
   Devolve: o texto (por escapar). */
function contasDeOnde(pid){
  if(!pid)return 'Todos os imóveis';
  const dono=pidDono(pid);
  if(dono)return dono===DONO_EU?'Os meus imóveis':'Imóveis de '+((owner(dono)||{}).name||'?');
  return String(pid).startsWith('g:')?'Neste grupo':'Neste imóvel';
}
/* O cartão «Contas entre proprietários» (o canvas da Visão geral): um mosaico
   por proprietário — «A receber» em verde suave, «A pagar» em laranja suave,
   «Em dia» em cinzento —, o plano de acerto num quadro tracejado com o botão
   primário «Acertar contas», e os últimos acertos registados. O «(eu)» marca a
   pessoa com sessão. O ⓘ abre como se chega aos saldos (saldos.js:balancesDetail).
   As contas são dos proprietários: num imóvel onde só colaboro não há cartão.
   Recebe: pid — id do imóvel, 'g:ID' de um grupo, ou null/vazio para o âmbito todo.
   Devolve: string HTML do cartão (sem a fila), ou vazia se não há saldos. */
function contasCard(pid){
  if(pid&&!String(pid).startsWith('g:')&&!souDono(pid))return '';
  const bal=ownerBalances(pid),ks=Object.keys(bal);
  if(!ks.length)return '';
  const tot=debtTotal(bal),plan=settlePlan(bal),eu=meuId();
  const rows=ks.map(k=>({id:k,name:(owner(k)||{}).name||'?',v:bal[k]})).sort((a,b)=>b.v-a.v);
  const alvo=pid?`'${jsq(pid)}'`:'null';
  /* os acertos que contam nesta vista: os do imóvel, os dos imóveis do grupo,
     ou — no âmbito todo — os que o âmbito vê (com ou sem imóvel) */
  const doAlvo=t=>!pid?(!t.propertyId||inScope(t.propertyId)):String(pid).startsWith('g:')?pidProps(pid).some(p=>p.id===t.propertyId):t.propertyId===pid;
  const hist=db.transactions.filter(t=>t.kind==='settle'&&doAlvo(t)).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,4);
  const ids=rows.map(r=>r.id).concat(...hist.map(h=>[h.paidBy,h.toId]),...plan.map(x=>[x.from,x.to]));
  const nm=id=>esc(nomeCurto(id,ids));
  const tile=r=>{const z=Math.abs(r.v)<0.01,tipo=z?'zero':r.v>0?'in':'out';
    return `<div class="vg-saldo ${tipo}"><p class="vg-saldo-nome">${esc(r.name)}${eu&&r.id===eu?' (eu)':''}</p>
      <p class="vg-saldo-valor num">${z?'Em dia':r.v>0?'A receber '+euro2(r.v):'A pagar '+euro2(-r.v)}</p></div>`};
  return `<div class="card vg-cartao vg-contas">
    <div class="vg-card-cab"><h3 class="title vg-tit">Contas entre proprietários</h3><span class="small">${esc(contasDeOnde(pid))}</span>
      <button type="button" class="btn sm ghost so-icone vg-cab-acao" aria-label="Como se chega aos saldos" title="Como se chega aos saldos" data-toca="camada" data-click="${stop}balancesDetail(${alvo})">${ic('info',18)}</button></div>
    <div class="vg-saldos">${rows.map(tile).join('')}</div>
    ${tot>0.005?`<div class="vg-plano"><p><span class="small">Plano de acerto</span>${plan.map(x=>`<b class="num">${nm(x.from)} paga ${euro2(x.amount)} a ${nm(x.to)}</b>`).join('')}</p>
      <button type="button" class="btn primary" data-toca="camada" data-click="settleModal(${alvo})">Acertar contas</button></div>`
      :`<p class="small">Está tudo acertado: ninguém deve nada a ninguém.</p>`}
    ${hist.length?`<div class="vg-acertos"><p class="lbl">Últimos acertos</p>
      ${hist.map(h=>`<div class="vg-acerto num"><span>${dPT(h.date)} · ${nm(h.paidBy)} → ${nm(h.toId)}</span><b>${euro2(h.amount)}</b></div>`).join('')}</div>`:''}
  </div>`;
}
/* os acertos que zeram os saldos: um plano por imóvel da vista e, no âmbito todo,
   mais um «Todos os imóveis» para o que os imóveis não explicam — as dívidas dos
   movimentos sem imóvel nem grupo, que ownerBalances(null) conta mas nenhum imóvel tem.
   Recebe: pid — id do imóvel, 'g:ID' de um grupo, ou null para o âmbito todo.
   Devolve: array de {pid, name, plan} — o imóvel (pid null e nome «Todos os imóveis» para
   o resto global) e as transferências de settlePlan; só os alvos com transferências. */
function settleTargets(pid){
  const props=pidProps(pid).filter(p=>souDono(p.id));
  const out=props.map(p=>({pid:p.id,name:p.name,plan:settlePlan(ownerBalances(p.id))})).filter(x=>x.plan.length);
  if(!pid){
    const tot=ownerBalances(null),per=props.map(p=>ownerBalances(p.id)),resto={};
    Object.keys(tot).forEach(k=>{resto[k]=tot[k]-sum(per.map(b=>b[k]||0))});
    const plan=settlePlan(resto);
    if(plan.length)out.push({pid:null,name:'Todos os imóveis',plan});
  }
  return out;
}
/* pré-visualização do acerto de contas: lista as transferências que vão ser
   registadas (settleTargets), imóvel a imóvel, os últimos acertos e o nome com
   que ficam nos Movimentos. pid
   limita a um imóvel ou grupo; null abrange o âmbito todo. Só escreve ao confirmar (doSettle).
   Recebe: pid — id do imóvel ou 'g:ID' de um grupo a que limitar, ou null para o âmbito todo.
   Devolve: nada — abre o modal (ou um toast, se não há contas por acertar). */
function settleModal(pid){
  if(pid&&!String(pid).startsWith('g:')&&!souDono(pid))return avisoComAjuda('As contas entre proprietários são dos proprietários — só o dono as acerta.','sem-permissao');
  const plans=settleTargets(pid);
  const total=sum(plans.map(x=>sum(x.plan.map(y=>y.amount))));
  if(!plans.length)return toast('Não há contas por acertar.');
  const n=plans.reduce((a,x)=>a+x.plan.length,0);
  const hist=db.transactions.filter(t=>t.kind==='settle').sort((a,b)=>String(a.date).localeCompare(String(b.date))).slice(-4).reverse();
  openModal('Acertar contas entre proprietários',`<div class="form">
    <div class="hint">${n===1?'Vai ser registado 1 acerto':'Vão ser registados '+n+' acertos'}, ${euro2(total)} no total. Os saldos ficam a zero.</div>
    ${plans.map(x=>`<div class="card u-p-12px-14px">
      <div class="title u-fs-14px">${esc(x.name)}</div>
      ${x.plan.map(y=>`<div class="stat"><span>${esc((owner(y.from)||{}).name)} → ${esc((owner(y.to)||{}).name)}</span><b>${euro2(y.amount)}</b></div>`).join('')}
    </div>`).join('')}
    ${hist.length?`<div class="divider"></div><div class="flabel">Acertos anteriores</div>
      ${hist.map(h=>`<div class="stat"><span class="small">${dPT(h.date)} · ${esc(h.propertyId?propName(h.propertyId):'Todos os imóveis')} · ${esc((owner(h.paidBy)||{}).name)} → ${esc((owner(h.toId)||{}).name)}</span><b>${euro2(h.amount)}</b></div>`).join('')}`:''}
    <div class="hint">Cada acerto fica nos Movimentos com o nome «Transferência entre proprietários», e podes editá-lo lá.</div>
    </div>`,
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="dados" data-click="doSettle(${pid?`'${jsq(pid)}'`:'null'})">Registar pagamentos</button>`);
}
/* regista o plano de liquidação (settleTargets) como movimentos "settle" e grava —
   os saldos entre proprietários ficam a zero. Os acertos do resto global ficam sem
   imóvel. É o passo destrutivo do settleModal.
   Recebe: pid — id do imóvel ou 'g:ID' de um grupo a que limitar, ou null para o âmbito todo.
   Devolve: nada — grava os movimentos, fecha o modal e redesenha. */
function doSettle(pid){
  let k=0;
  settleTargets(pid).forEach(x=>x.plan.forEach(y=>{
    db.transactions.push(normTx({kind:'settle',label:'Transferência entre proprietários',date:today(),propertyId:x.pid,paidBy:y.from,toId:y.to,amount:y.amount}));k++;
  }));
  save();closeModal();render();
  toast(k?k+(k===1?' acerto registado':' acertos registados')+'. Saldos a zero.':'Não há contas por acertar.');
}

/* ================= FILTROS DAS LISTAS =================
   Pesquisa por texto + seletores no topo de cada página de registos, ao estilo dos movimentos. */
let listF={};
/* O estado dos filtros de uma lista (a pesquisa e os seletores), criado vazio da
   primeira vez.
   Recebe: k — a chave da lista (LFK).
   Devolve: o objeto dos filtros dessa lista. */
const lf=k=>listF[k]||(listF[k]={});
let _lqT=null;
/* pesquisa das listas com atraso de 280 ms para não redesenhar a cada tecla.
   A via parcial guarda o próprio campo da barra (vistas.js:lfBarraViva), que
   não perde o foco nem o cursor; só quando o caminho caiu para o render, que
   recria o campo, se lhe devolve o foco com o cursor no fim — como a dos
   Movimentos (lista-movimentos.js:onTxSearch).
   Recebe: k — a chave da lista ('lprops', 'lcts', …); v — o texto escrito no campo de pesquisa.
   Devolve: nada — agenda o redesenho da vista. */
function lfSearch(k,v){
  clearTimeout(_lqT);
  _lqT=setTimeout(()=>{lf(k).q=v;
    /* a via parcial primeiro: escrever na pesquisa não tem de refazer o ecrã */
    if(!refrescarListasVivas())render();
    const i=document.getElementById('lq_'+k);
    if(i&&document.activeElement!==i){i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(e){}}},280);
}
/* Mostra ou esconde o ✕ da pesquisa enquanto se escreve, conforme o campo tem
   texto. Era um «this.nextElementSibling.style.display=this.value?'':'none'»
   no atributo, que a gramática das ações não tem (é uma atribuição).
   Troca uma CLASSE, e não o el.style, porque o estado inicial do botão também
   passou a ser uma classe (u-d-none): um display='' já não tirava nada.
   Recebe: campo — o <input> da pesquisa; o ✕ é o irmão a seguir.
   Devolve: nada — põe ou tira a classe u-d-none ao ✕. */
function lqMostrarLimpar(campo){campo.nextElementSibling.classList.toggle('u-d-none',!campo.value)}
/* O ✕ da pesquisa de uma lista: esvazia o campo, refaz a pesquisa, esconde-se
   e devolve o foco ao campo. Era tudo no atributo, a começar por um const, que
   a gramática das ações não tem. Faz o mesmo e pela mesma ordem.
   Recebe: botao — o próprio ✕; k — a chave da lista ('lprops', 'lcts'…).
   Devolve: nada — limpa a pesquisa e agenda o redesenho (lfSearch). */
function lqLimpar(botao,k){
  const i=botao.previousElementSibling;
  i.value='';
  lfSearch(k,'');
  botao.classList.add('u-d-none');
  i.focus();
}
/* O Enter na pesquisa de uma lista (o ticket 9d5c886e), como o dos Movimentos
   (lista-movimentos.js:txqTecla): aplica logo o que se escreveu, sem esperar
   os 280 ms do lfSearch (a espera morre), pela via parcial quando dá, e fecha
   o teclado do telemóvel (vistas.js:enterDaPesquisa).
   Recebe: ev — o evento da tecla; k — a chave da lista; v — o texto do campo.
   Devolve: nada — muda a pesquisa e repinta. */
function lqTecla(ev,k,v){
  enterDaPesquisa(ev,'lq_'+k,()=>{clearTimeout(_lqT);lf(k).q=String(v==null?'':v);if(!refrescarListasVivas())render()});
}
/* O Enter de uma pesquisa: trava o Enter, aplica (quem chama diz como) e
   trata do foco. No telemóvel e no tablet tira o foco ao campo, que é o que
   fecha o teclado do ecrã — o pedido do ticket; o foco não fica em nenhum
   botão, onde o Samsung Internet o pintava (eventos.js:largarFocoDoToque). Com
   rato e teclado (o portão dos :hover, (hover:hover) and (pointer:fine)) não
   há teclado a fechar, e largar o foco atirava-o para a página sem rasto:
   fica no campo, com o cursor no fim, para continuar a escrever ou seguir
   com o Tab; se a pintura recriou o campo, volta ao novo. Um Enter a meio de
   uma composição (um IME) no computador é do IME, e não se toca.
   Recebe: ev — o evento da tecla; id — o id do campo da pesquisa ('tx_q',
   'lq_<k>'); aplicar — a função que aplica o texto e repinta.
   Devolve: true se era o Enter e se aplicou; false para as outras teclas. */
function enterDaPesquisa(ev,id,aplicar){
  if(!ev||ev.key!=='Enter')return false;
  let rato=false;
  try{rato=typeof matchMedia==='function'&&!!matchMedia('(hover:hover) and (pointer:fine)').matches}catch(e){}
  if(ev.isComposing&&rato)return false;
  try{ev.preventDefault()}catch(e){}
  aplicar();
  const i=document.getElementById(id);if(!i)return true;
  if(!rato){try{i.blur()}catch(e){}return true}
  if(document.activeElement!==i)try{i.focus();i.setSelectionRange(i.value.length,i.value.length)}catch(e){}
  return true;
}
/* limpa o filtro do separador atual, seja ele qual for — para o botão dos
   estados vazios não ter de saber onde está
   Devolve: nada — limpa os filtros e redesenha a vista. */
function limparFiltroAtual(){
  if(typeof LFK!=='undefined'&&LFK[tab])return lfClear(LFK[tab]);
  /* o resto é análise, e cada serviço regista o seu «limpar» (os movimentos
     incluídos: os filtros deles limpam-se por aqui) */
  if(typeof anaClear==='function')anaClear();
}
/* Limpa os filtros e a pesquisa da lista k sem mexer no painel nem na
   ordenação, que não é um filtro (como o clearTxFilters dos Movimentos). Uma pesquisa ainda por aplicar
   morre com eles, e o campo da barra esvazia-se já: a via parcial guarda-o
   de pintura para pintura (vistas.js:lfBarraViva).
   Recebe: k — a chave da lista ('lprops', 'lcts', …).
   Devolve: nada — redesenha a vista. */
function lfClear(k){
  const s=lf(k);listF[k]=Object.assign({_open:s._open},s.sb?{sb:s.sb,sd:s.sd||''}:{});
  clearTimeout(_lqT);
  const q=document.getElementById('lq_'+k);if(q&&q.value){q.value='';lqMostrarLimpar(q)}
  /* o «Limpar» do painel some com os filtros: o foco do teclado fica no «Fechar» */
  const antes=document.activeElement,noPainel=!!(antes&&antes.closest&&antes.closest('#lfp_'+k));
  closePops();render();
  if(noPainel){const f=document.querySelector('#lfp_'+k+' .mov-filtros-cab .btn:not(.ghost)');if(f&&f.focus)try{f.focus()}catch(e){}}
}
/* nº de filtros ativos da lista k — a ordenação (sb/sd) e o estado do painel
   não contam; os campos que a lista declarou juntos (o junto de um campo do
   vistas.js:lfCabeca — o «de» e o «até» de um intervalo) contam como UM, como
   as datas dos Movimentos (lista-movimentos.js:txFilterCount).
   Recebe: k — a chave da lista.
   Devolve: número de filtros ativos. */
function lfCount(k){const s=lf(k),cs=_lfCampos[k]||{},juntos={};return Object.keys(s).reduce((n,f)=>{
  if(f==='_open'||f==='sb'||f==='sd')return n;
  if(f==='q')return n+(String(s.q||'').trim()?1:0);
  if(!s[f])return n;
  const j=cs[f]&&cs[f].junto;
  if(j){if(juntos[j])return n;juntos[j]=1}
  return n+1},0)}
// a pesquisa da lista k encontra-se em hay? palavras e frases entre aspas, sem acentos; sem pesquisa passa tudo
// Recebe: k — a chave da lista; hay — o texto onde procurar (os campos do registo juntos numa string).
// Devolve: true se todos os termos da pesquisa aparecem em hay (ou não há pesquisa), false caso contrário.
function lfHit(k,hay){const q=String(lf(k).q||'');if(!q.trim())return true;
  const h=deacc(hay),terms=[];
  q.replace(/"([^"]*)"/g,(m,ph)=>{if(ph.trim())terms.push(deacc(ph.trim()));return ' '}).split(/\s+/).forEach(w=>{if(w)terms.push(deacc(w))});
  for(const t of terms)if(h.indexOf(t)<0)return false;return true}
/* O seletor de um campo de uma lista na grelha do painel (vistas.js:lfCampoNaGrelha):
   mexes, a lista muda logo atrás, sem «Aplicar» — o mesmo modelo dos
   Movimentos e das análises. Aplica pelo vistas.js:lfMudar, que respeita o
   aplicar que o campo declarou.
   Recebe: k — a chave da lista; key — o nome do campo no estado do filtro (ex.: 'st', 'own', 'sb');
   opts — array de opções {v, label} para o seletor.
   Devolve: string HTML do seletor (o sel() guarda a função que aplica o filtro:
   um window['onlf_…'] posto aqui, depois do arranque, ficava fora da lista dos
   nomes da app, e o selPick recusava-o). */
function lfSel(k,key,opts){
  const id='lfsel_'+k+'_'+key;
  return sel(id,lf(k)[key]||'',opts,()=>lfMudar(k,key,val(id)),'vista');
}
// abre/fecha o painel de filtros da lista k; o foco que estava no funil volta a ele (vistas.js:lfFocarFunil)
// Recebe: k — a chave da lista.
// Devolve: nada — redesenha a vista.
function lfToggle(k){
  const s=lf(k),antes=document.activeElement;s._open=!s._open;render();fpanelEntra(s._open);lfFocarFunil(k,antes);
}
// fecha o painel da lista k (os filtros aplicam-se logo ao mexer); o foco que estava lá dentro volta ao funil
// Recebe: k — a chave da lista.
// Devolve: nada — redesenha a vista.
function lfApply(k){
  const antes=document.activeElement;lf(k)._open=false;closePops();render();lfFocarFunil(k,antes);
}
/* aplica a ordenação escolhida; sem escolha, mantém a ordem dada
   Recebe: k — a chave da lista; list — o array a ordenar; keys — objeto {opção: função que extrai o valor a comparar}.
   Devolve: novo array ordenado (ou a própria list, intacta, sem escolha de ordenação). */
function lfSort(k,list,keys){
  const s=lf(k),f=keys[s.sb];if(!f)return list;
  const dir=s.sd==='desc'?-1:1;
  return list.slice().sort((a,b)=>{const x=f(a),y=f(b);
    if(typeof x==='string'||typeof y==='string')return dir*String(x??'').localeCompare(String(y??''),'pt');
    return dir*((Number(x)||0)-(Number(y)||0))});
}
/* ================= AS LISTAS COMO OS MOVIMENTOS =================
   O feitio dos filtros de uma lista é o dos Movimentos
   (lista-movimentos.js:txBarraHtml, lista-movimentos.js:txChipsHtml,
   lista-movimentos.js:txFilterPainel): a pesquisa sempre à vista, com o funil
   ao lado, que diz quantos filtros estão ligados e abre o painel completo;
   por baixo, os chips rápidos — cada um um seletor com o × que o limpa — e o
   «Limpar» quando há algum, ou a pesquisa; o painel tem o «Limpar» e o
   «Fechar» no TOPO, ao lado do título, a linha «Aplicam-se ao mexer · N
   imóveis» e os campos em secções sem nome — os seletores, os intervalos, a
   ordenação (vistas.js:filtrosEmSeccoes). Veste as mesmas classes
   (estilos.css:.mov-barra, estilos.css:.mov-chip, estilos.css:.mov-fwrap,
   estilos.css:.mov-grelha), para ser o mesmo desenho e não uma cópia dele.

   O estado é o lf(k) da lista e nada mais: cada campo é uma chave dele
   (lf(k).st, lf(k).md…), a pesquisa é o lf(k).q, a ordenação o lf(k).sb e
   o lf(k).sd, e o painel aberto o lf(k)._open. A lista continua a filtrar,
   contar e ordenar pelos de sempre (lfHit, lfCount, lfSort).

   A interface — uma lista declara o que tem e chama o lfCabeca(k, o):
     nome    ['imóvel', 'imóveis'] — o singular e o plural («· 3 imóveis», a pesquisa)
     dos     'dos imóveis' — o nome da fila dos chips («Filtros dos imóveis»)
     n       quantos registos passam os filtros, para a linha do painel
     campos  os seletores, pela ordem dos chips e da grelha (um falsy não conta):
       chave   a chave no lf(k) ('st', 'md'…)
       nome    o rótulo na grelha e o que o chip desligado diz ('Estado')
       opcoes  [{v:'', label:'Todos os estados'}, {v:'vago', label:'Vagos', n:2}…] — a
               opção '' primeiro; o n (opcional) junta « · 2» ao rótulo da escolha
       curto   (opcional) o rótulo da opção '' na grelha, onde o nome já está por
               cima ('Todos'); sem ele, o rótulo inteiro
       rapido  true: chip sempre; 'largo': chip só a partir de 901px, ou ligado (o
               «Pago por» dos Movimentos); falsy: só no painel
       rotulo  (opcional) v => o que o chip ligado diz; sem ele, o rótulo da opção
       aplicar (opcional) v => muda o estado e repinta; sem ele, lf(k)[chave] = v e
               render()
       tipo    (opcional) 'date' ou 'time': em vez de um seletor, um campo de data
               ou de hora na grelha (o «De» e o «Até» das visitas); nunca é chip
       junto   (opcional) um nome comum a vários campos que contam como UM filtro
               no funil (o «de» e o «até» de um intervalo; vistas.js:lfCount)
     ordem   (opcional) {opcoes:[{v:'nome', label:'Nome'}…], rapido, omissao} — «Ordenar
             por» (sb) e, com ela escolhida, «Ordem» (sd) no fim da grelha; com
             rapido, também o chip «Ordenar»; omissao é o nome da ordem de
             sempre ('Ordem original' sem ele)
     chips   (opcional) [{html, x}] — chips que não são um campo, já em HTML, a
             seguir aos dos campos (o «Dias e horas» das visitas, que abre o
             painel: vistas.js:lfAbrirEm); x diz que o chip tem o seu ×
   Devolve a barra, o painel e os chips, por esta ordem, como os Movimentos:
   o painel abre logo por baixo da pesquisa, por cima dos chips. O botão do
   cabeçalho deixa de ser dos filtros: nos Imóveis e nos Contratos é o
   «Selecionar vários» (cloud/selecao-listas.js:selLCabecalho; sem a camada
   da seleção, continua a abrir o mesmo painel, vistas.js:hdrFiltToggle), e
   nas outras listas sai (vistas.js:LF_COM_CABECALHO). */
/* Os campos de cada lista na última pintura, para o × de um chip e para os
   seletores saberem quem aplica (o aplicar de cada campo). */
let _lfCampos={};
/* O cabeçalho dos filtros de uma lista: a barra, o painel e os chips.
   Recebe: k — a chave da lista ('lprops', 'lcts'…); o — a declaração (ver
   acima: nome, dos, n, campos, ordem, topo).
   Devolve: o HTML (texto). */
function lfCabeca(k,o){
  const cs=lfCampos(k,o);
  return lfBarraHtml(k,o)+lfPainelHtml(k,o,cs)+lfChipsHtml(k,o,cs);
}
/* Os campos de uma lista prontos a pintar: os declarados, sem os vazios, e a
   ordenação em dois campos no fim — «Ordenar por» e, com ela escolhida, o
   sentido. Ficam registados para o × e para o aplicar (vistas.js:lfMudar).
   Recebe: k — a chave da lista; o — a declaração (vistas.js:lfCabeca).
   Devolve: array de campos {chave, nome, opcoes, curto, rapido, rotulo, aplicar, tipo, junto}. */
function lfCampos(k,o){
  const cs=((o&&o.campos)||[]).filter(Boolean);
  const ord=o&&o.ordem&&(o.ordem.opcoes||[]).length?[{v:'',label:o.ordem.omissao||'Ordem original'}].concat(o.ordem.opcoes):null;
  if(ord){
    cs.push({chave:'sb',nome:'Ordenar por',chip:'Ordenar',opcoes:ord,rapido:o.ordem.rapido,
      limpa:o.ordem.omissao?'Voltar a ordenar por '+String(o.ordem.omissao).toLowerCase():'Voltar à ordem original',
      rotulo:v=>'Ordenar: '+String((ord.find(x=>String(x.v)===String(v))||{}).label||v).toLowerCase()});
    if(lf(k).sb)cs.push({chave:'sd',nome:'Ordem',opcoes:[{v:'',label:'Ascendente'},{v:'desc',label:'Descendente'}]});
  }
  const r={};cs.forEach(c=>{r[c.chave]=c});_lfCampos[k]=r;
  return cs;
}
/* As opções de um campo como o sel() as quer: a contagem (n), quando a há,
   junta-se ao rótulo («Vagos · 2»); os separadores dos grupos ficam.
   Recebe: c — o campo.
   Devolve: array de {v, label} (e os {div:true} tal e qual). */
function lfOpcoes(c){return (c.opcoes||[]).map(x=>x.div||x.n==null?x:{v:x.v,label:x.label+' · '+x.n})}
/* O que o chip de um campo ligado diz: o rótulo próprio do campo, ou o da
   opção escolhida, sem a contagem.
   Recebe: c — o campo; v — o valor escolhido.
   Devolve: o texto (por escapar). */
function lfRotulo(c,v){
  if(typeof c.rotulo==='function')return String(c.rotulo(v)||'');
  const o=(c.opcoes||[]).find(x=>!x.div&&String(x.v)===String(v));
  return o?String(o.label):String(v);
}
/* Aplica o valor de um campo, pelo chip ou pela grelha: pelo aplicar do
   campo, se o declarou, ou no lf(k); tirar a ordenação tira também o sentido.
   Recebe: k — a chave da lista; chave — a do campo; v — o valor ('' limpa).
   Devolve: nada — muda o estado e repinta. */
function lfMudar(k,chave,v){
  v=String(v==null?'':v);
  const c=(_lfCampos[k]||{})[chave],antes=document.activeElement;
  closePops();
  if(c&&typeof c.aplicar==='function')c.aplicar(v);
  else{
    lf(k)[chave]=v;
    if(chave==='sb'&&!v)lf(k).sd='';
    render();
  }
  lfReporFoco(antes);
}
/* Escolher pelo teclado deixa o foco no botão do seletor (componentes.js:selPick),
   e o render refá-lo: o foco volta ao novo, com o mesmo id. Um toque não deixa
   o foco em nada com id, e aí não se mexe.
   Recebe: antes — o elemento que tinha o foco antes de repintar.
   Devolve: nada — foca o elemento novo com o mesmo id, se o houver. */
function lfReporFoco(antes){
  const id=antes&&antes.id;if(!id)return;
  const e=document.getElementById(id);
  if(e&&e!==antes&&e.focus)try{e.focus()}catch(x){}
}
/* O × de um chip ligado: limpa só esse filtro.
   Recebe: k — a chave da lista; chave — a do campo.
   Devolve: nada — limpa e repinta (vistas.js:lfMudar). */
function lfLimparCampo(k,chave){lfMudar(k,chave,'')}
/* Quantos filtros estão ligados na lista, sem a pesquisa: o número do funil
   (a pesquisa está à vista, ao lado). O «Limpar» da fila e o do painel
   contam também a pesquisa, que eles limpam (vistas.js:lfCount).
   Recebe: k — a chave da lista.
   Devolve: o número. */
function lfNFiltros(k){return lfCount(k)-(String(lf(k).q||'').trim()?1:0)}
/* A barra: a pesquisa, sempre à vista, e o funil que abre o painel, com
   quantos filtros estão ligados (lista-movimentos.js:txBarraHtml). É um filho
   direto do #view, e a via parcial guarda-a de pintura para pintura
   (vistas.js:lfBarraViva): escrever não perde o foco nem o cursor. O Enter
   aplica logo e fecha o teclado (vistas.js:lqTecla).
   Recebe: k — a chave da lista; o — a declaração (vistas.js:lfCabeca).
   Devolve: o HTML da barra. */
function lfBarraHtml(k,o){
  const q=String(lf(k).q||''),n=lfNFiltros(k),aberto=!!lf(k)._open,nome=(o&&o.nome)||['registo','registos'];
  return `<div class="mov-barra lfm-barra">
    <label class="mov-busca"><span class="mov-lupa" aria-hidden="true"></span>
      <input id="lq_${esc(k)}" type="search" value="${esc(q)}" placeholder="Pesquisar…" aria-label="Pesquisar ${esc(nome[1])}: palavras soltas ou uma frase entre aspas" autocomplete="off" enterkeyhint="search"
        data-input="lfSearch('${jsq(k)}',this.value);lqMostrarLimpar(this)" data-keydown="lqTecla(event,'${jsq(k)}',this.value)"><button type="button" class="qclear${q?'':' u-d-none'}" aria-label="Limpar a pesquisa" data-toca="vista" data-click="lqLimpar(this,'${jsq(k)}')">${ic('x',14)}</button></label>
    <button type="button" class="btn so-icone mov-filt${aberto?' on':''}" id="lfb_${esc(k)}" aria-expanded="${aberto?'true':'false'}" aria-controls="lfp_${esc(k)}"
      aria-label="${n?'Filtros: '+n+(n===1?' ativo':' ativos'):'Filtros'}" data-toca="vista" data-click="lfToggle('${jsq(k)}')">${ic('filter',18)}${n?`<span class="mov-filt-n" aria-hidden="true">${n}</span>`:''}</button>
  </div>`;
}
/* O painel completo, logo por baixo da barra: o .fwrap dos outros painéis,
   com o cartão dos Movimentos (lista-movimentos.js:txFilterPainel), que rola
   por dentro com a sombra na borda.
   Recebe: k — a chave da lista; o — a declaração; cs — os campos (vistas.js:lfCampos).
   Devolve: o HTML do painel (fechado, só a moldura escondida). */
function lfPainelHtml(k,o,cs){
  return `<div class="fwrap u-h-0 mov-fwrap"><div class="fpanel ${lf(k)._open?'on':''} u-t-0" id="lfp_${esc(k)}" role="region" aria-labelledby="lft_${esc(k)}">
    <div class="card mov-filtros-card lfm-caixa">${lfPainelCorpo(k,o,cs)}</div></div></div>`;
}
/* O corpo do painel (o M-Filtros): o título com o «Limpar» (com alguma coisa
   para limpar, a pesquisa incluída, que ele também limpa) e o «Fechar»,
   quantos passam e os campos em secções sem nome (o ticket 79389e90;
   vistas.js:filtrosEmSeccoes): os seletores; os campos de data e de hora, cada
   intervalo (o junto) lado a lado e os soltos depois; e o «Ordenar por» com a
   «Ordem» ao lado, quando escolhida. Cada seletor aplica logo, sem «Aplicar».
   Recebe: k — a chave da lista; o — a declaração; cs — os campos.
   Devolve: o HTML do corpo. */
function lfPainelCorpo(k,o,cs){
  const n=Number(o&&o.n)||0,nome=(o&&o.nome)||['registo','registos'];
  const ordem=c=>c.chave==='sb'||c.chave==='sd',campos=xs=>xs.map(c=>lfCampoNaGrelha(k,c)).join('');
  /* os intervalos pela ordem do primeiro campo de cada um, os pares antes dos
     soltos: numa grelha de duas colunas, um solto no meio empurrava o «até»
     do par seguinte para a linha de baixo */
  const grupos=[],por={};
  cs.filter(c=>c.tipo&&!ordem(c)).forEach(c=>{const j=c.junto||c.chave;if(!por[j]){por[j]=[];grupos.push(por[j])}por[j].push(c)});
  const datas=[].concat.apply([],grupos.filter(g=>g.length===2).concat(grupos.filter(g=>g.length!==2)));
  return `<div class="mov-filtros">
    <div class="mov-filtros-cab"><h2 class="mov-filtros-tit" id="lft_${esc(k)}">Filtros</h2>
      ${lfCount(k)?`<button type="button" class="btn ghost" data-toca="vista" data-click="lfClear('${jsq(k)}')">Limpar</button>`:''}
      <button type="button" class="btn" data-toca="camada" data-click="lfApply('${jsq(k)}')">Fechar</button></div>
    <p class="small mov-filtros-n">Aplicam-se ao mexer · ${n} ${esc(n===1?nome[0]:nome[1])}</p>
    ${filtrosEmSeccoes([campos(cs.filter(c=>!c.tipo&&!ordem(c))),campos(datas),campos(cs.filter(ordem))])}
  </div>`;
}
/* As secções sem nome de um painel de filtros (o ticket 79389e90), as da
   grelha de duas colunas: cada uma é uma .mov-grelha que começa numa linha
   nova — o «De» fica ao lado do «Até» e o «Ordenar por» ao lado da «Ordem»,
   o que os campos condicionais por cima já não trocam —, separada da de cima
   por uma linha fina, sem título (estilos.css:.mov-seccao). Uma secção sem
   campos não aparece. Servem os Movimentos (lista-movimentos.js:txFilterBody)
   e as listas (vistas.js:lfPainelCorpo).
   Recebe: blocos — o HTML dos campos de cada secção, pela ordem (array de texto).
   Devolve: o HTML das secções (texto; '' sem campos nenhuns). */
function filtrosEmSeccoes(blocos){
  return (blocos||[]).filter(b=>String(b||'').trim()).map(b=>`<div class="mov-grelha mov-seccao">${b}</div>`).join('');
}
/* Um campo na grelha do painel: o nome por cima e o seletor da casa, que
   veste o cobalto com o filtro posto (estilos.css:.mov-ligado) — ou, num
   campo com tipo, o campo de data ou de hora, como o «De» e o «Até» dos
   Movimentos (lista-movimentos.js:txFilterBody), que aplica ao mudar.
   Recebe: k — a chave da lista; c — o campo.
   Devolve: o HTML do <label>. */
function lfCampoNaGrelha(k,c){
  const v=String(lf(k)[c.chave]||'');
  if(c.tipo==='date'||c.tipo==='time')
    return `<label>${esc(c.nome)}<input id="lfi_${esc(k)}_${esc(c.chave)}" type="${esc(c.tipo)}" value="${esc(v)}" data-change="lfMudar('${jsq(k)}','${jsq(c.chave)}',this.value)"></label>`;
  const ops=lfOpcoes(c).map(x=>!x.div&&x.v===''&&c.curto?{v:'',label:c.curto}:x);
  return `<label${v?' class="mov-ligado"':''}>${esc(c.nome)}${lfSel(k,c.chave,ops)}</label>`;
}
/* Um chip rápido: o seletor da casa vestido de chip, como o dos Movimentos
   (lista-movimentos.js:txChipSel) — o mesmo estado do campo da grelha, com
   outro id. Desligado diz o nome e leva a seta; ligado diz o valor, com o
   fundo cobalto e o × que o limpa. O leitor de ecrã ouve o nome e o valor
   uma vez só: quando o rótulo já começa pelo nome («Ordenar: renda»), ouve
   só o rótulo.
   Recebe: k — a chave da lista; c — o campo (vistas.js:lfCampos).
   Devolve: o HTML do chip. */
function lfChip(k,c){
  const v=String(lf(k)[c.chave]||''),ligado=!!v,nome=c.chip||c.nome,id='lfc_'+k+'_'+c.chave;
  const rot=ligado?lfRotulo(c,v):'',diz=ligado?rot:nome;
  const ouve=ligado?(rot.indexOf(nome)===0?rot:nome+': '+rot):nome;
  const s=sel(id,v,lfOpcoes(c),()=>lfMudar(k,c.chave,val(id)),'vista')
    .replace('class="selbtn"',()=>'class="selbtn" aria-label="'+esc(ouve)+'"')
    .replace(/(<span id="lab_[^"]*">)[^<]*(<\/span>)/,(m,a,b)=>a+esc(diz)+b);
  const largo=c.rapido==='largo'&&!ligado?' mov-so-largo':'';
  const x=ligado?`<button type="button" class="mov-chip-x" aria-label="${esc(c.limpa||'Limpar '+nome.toLowerCase())}" data-toca="vista" data-click="lfLimparCampo('${jsq(k)}','${jsq(c.chave)}')">${ic('x',14)}</button>`:'';
  return `<span class="mov-chip${ligado?' on':''}${largo}">${s}${x}</span>`;
}
/* A fila dos chips rápidos: os campos com rapido (nunca os de data ou hora),
   os chips que a lista junta (o.chips) e, com algum filtro ou a pesquisa, o
   «Limpar» — em todos os ecrãs, como o dos Movimentos
   (lista-movimentos.js:txChipsHtml; os tickets aca2564c e 9d5c886e): com uma
   coisa só ligada, o telemóvel escondia-o, e quem procurava como limpar não
   o achava. A fila parte em duas linhas, se for preciso. Uma lista sem chips
   rápidos fica com a fila só com o «Limpar», quando há o que limpar.
   Recebe: k — a chave da lista; o — a declaração; cs — os campos.
   Devolve: o HTML da fila, ou '' sem chips nem nada para limpar. */
function lfChipsHtml(k,o,cs){
  const rapidos=cs.filter(c=>c.rapido&&!c.tipo),extra=((o&&o.chips)||[]).filter(x=>x&&x.html);
  const L=rapidos.map(c=>lfChip(k,c)).concat(extra.map(x=>x.html));
  if(lfCount(k))L.push(`<button type="button" class="chip limpar" data-toca="vista" data-click="lfClear('${jsq(k)}')">Limpar</button>`);
  if(!L.length)return '';
  return `<div class="chips-fila mov-chips" role="group" aria-label="Filtros ${esc((o&&o.dos)||'')}">${L.join('')}</div>`;
}
/* Depois de repintar, o foco volta ao funil de uma lista — quando lá estava
   (o funil é refeito pelo render) ou quando estava no painel que fechou.
   Recebe: k — a chave da lista; antes — o elemento que tinha o foco antes.
   Devolve: nada — foca o funil, se for o caso. */
function lfFocarFunil(k,antes){
  if(!antes||!antes.closest||!antes.closest('#lfb_'+k+',#lfp_'+k))return;
  const b=document.getElementById('lfb_'+k);
  if(b&&b.focus)try{b.focus()}catch(e){}
}
/* Abre o painel de uma lista com o foco num campo — o chip que não é um
   seletor (o «Dias e horas» das visitas) leva aos campos dele, como o
   «Escolher datas…» dos Movimentos (lista-movimentos.js:txChipPeriodo). Já
   aberto, não fecha: só leva o foco.
   Recebe: k — a chave da lista; id — o id do campo a focar.
   Devolve: nada — abre o painel, repinta e foca o campo. */
function lfAbrirEm(k,id){
  const s=lf(k),abre=!s._open;
  s._open=true;closePops();render();
  if(abre)fpanelEntra(true);
  const e=document.getElementById(id);
  if(e&&e.focus)try{e.focus()}catch(x){}
}
/* A barra viva de uma lista (vistas.js:lfBarraHtml) na via parcial: o nó que
   está no ecrã fica o MESMO, sem nunca sair do documento — com o foco, o
   cursor e o que o teclado estava a compor —, e só o funil, que conta os
   filtros, se troca pelo novo. Os Movimentos fazem o mesmo à deles
   (lista-movimentos.js:txGuardarNo), mas tiram-na e voltam a pô-la.
   Recebe: v — o #view; molde — o elemento com a vista nova.
   Devolve: {vivo, novo} — a barra do ecrã e a do molde, com o mesmo campo —,
   ou null quando não há as duas. */
function lfBarraViva(v,molde){
  return barraDaPesquisaViva(v,molde,null,'lfm-barra');
}
/* A barra da pesquisa que fica de uma pintura para a seguinte: a filha direta
   do #view com a classe dada (a .lfm-barra das listas, ou a .mov-barra, que
   têm também os Movimentos), quando a vista nova tem a mesma barra, com o
   campo do mesmo id. O funil (.mov-filt) troca-se pelo novo se conta outra
   coisa; o campo, o ✕ e o que o teclado está a compor ficam. Com ativo, só
   fica se o campo com o foco for o da barra viva — é quem está a escrever.
   Recebe: v — o #view; molde — o elemento com a vista nova, por pôr; ativo
   (opcional) — o elemento com o foco, que tem de ser o campo da barra; cls —
   a classe da barra.
   Devolve: {vivo, novo} — a barra viva e a do molde —, ou null quando não há
   uma barra para guardar. */
function barraDaPesquisaViva(v,molde,ativo,cls){
  const filho=(raiz)=>[].slice.call(raiz.children||[]).find(n=>n.classList&&n.classList.contains(cls));
  const vivo=filho(v),novo=filho(molde);
  if(!vivo||!novo)return null;
  const a=vivo.querySelector('input'),b=novo.querySelector('input');
  if(!a||!b||a.id!==b.id)return null;
  if(ativo&&ativo!==a)return null;
  const fa=vivo.querySelector('.mov-filt'),fb=novo.querySelector('.mov-filt');
  if(fa&&fb&&fa.outerHTML!==fb.outerHTML)fa.replaceWith(fb);
  return {vivo:vivo,novo:novo};
}
/* Põe a vista nova à volta de uma barra que fica: tira do #view tudo menos a
   barra viva, e mete os irmãos que o molde tem antes e depois da barra nova
   nos mesmos sítios. A barra nunca sai do documento — é isso que guarda o
   foco, o cursor e o que o teclado compõe (um nó tirado do documento perde o
   foco, e o teclado do telemóvel partia a palavra a meio).
   Recebe: v — o #view; molde — o elemento com a vista nova; barra — {vivo,
   novo} (vistas.js:barraDaPesquisaViva).
   Devolve: nada — mexe no #view. */
function trocarAVoltaDaBarra(v,molde,barra){
  const filhos=[].slice.call(molde.children),i=filhos.indexOf(barra.novo);
  [].slice.call(v.children).forEach(n=>{if(n!==barra.vivo)n.remove()});
  filhos.slice(0,i).forEach(n=>v.insertBefore(n,barra.vivo));
  filhos.slice(i+1).forEach(n=>v.appendChild(n));
}
/* O render com alguém a escrever na pesquisa (ticket de QA ebd1bce7): o
   render punha a vista inteira por innerHTML, e o campo da pesquisa saía do
   documento a meio da palavra — quando a pesquisa ficava sem resultados nos
   Movimentos, quando nascia um cartão numa lista, quando a sincronização
   repintava. O teclado do telemóvel perdia a composição e voltava a meter a
   palavra no campo novo, que fazia outra pesquisa e outro render: o texto
   saltava e duplicava-se, e no Samsung a app congelava. Com o foco no campo
   de uma barra da pesquisa (a .mov-barra, filha direta do #view) e a mesma
   barra na vista nova, a barra fica e o resto troca-se à volta dela
   (vistas.js:trocarAVoltaDaBarra). Sem o foco lá, não faz nada, e o render
   faz o de sempre.
   Recebe: v — o #view; html — a vista nova.
   Devolve: true se pôs a vista à volta da barra; false se o render tem de a
   pôr pelo innerHTML. */
function pintarAVoltaDaPesquisa(v,html){
  const ativo=typeof document!=='undefined'?document.activeElement:null;
  if(!v||!ativo||ativo.tagName!=='INPUT'||!ativo.id||typeof v.contains!=='function'||!v.contains(ativo))return false;
  const molde=document.createElement('div');molde.innerHTML=html;
  const barra=barraDaPesquisaViva(v,molde,ativo,'mov-barra');
  if(!barra)return false;
  trocarAVoltaDaBarra(v,molde,barra);
  return true;
}
/* ================= AS LISTAS POR ORIGEM =================
   Os Imóveis, os Inquilinos, as Visitas e os Contratos dividem-se pela origem
   de cada registo (acessos.js:origemDaCasa): os meus, os partilhados comigo e
   aqueles em que colaboro, por esta ordem. Cada secção com registos tem
   sempre o título e quantos tem, mesmo sendo a única — quem só tem casas suas
   lê «Os meus imóveis» por cima da lista —; uma secção vazia não aparece
   (vistas.js:listaPorOrigem). O filtro «Origem» é um campo do lfCabeca, com
   a chave 'or', que só existe quando a lista tem registos de pelo menos duas
   origens (vistas.js:lfOrigem). */
const ORIGENS=['meu','partilhado','colaboro'];
/* As secções de uma lista por origem. Cada secção com registos leva sempre
   um título e quantos registos tem, no feitio do cabeçalho dos grupos das
   visitas, mesmo sendo a única: o título é um h2, e os grupos de dentro (as
   Próximas e as Passadas, os imóveis dos contratos) ficam um nível abaixo.
   Uma secção vazia não aparece. Cada secção pinta-se pelo pintor da lista,
   que recebe o sufixo do id das suas listas vivas: '' quando a secção é a
   única — os ids de sempre ('imoveis', 'visitas:Próximas'), que são os que
   o refrescarListasVivas encontra no ecrã enquanto a lista não ganha outra
   origem —, ':meu', ':partilhado' ou ':colaboro' com duas ou três, para
   cada uma ter a sua lista viva (o motor deita fora o que não é item com
   chave: o título fica FORA dela, como os das visitas, visitas.js:vVisits).
   Sem registos nenhuns não há secção nem título: o pintor recebe a lista
   vazia (quem chama já pôs antes o seu vazio, o vazioFiltro ou o da lista).
   Recebe: nome — o nome curto da lista, para os ids dos títulos ('imoveis');
   itens — os registos já filtrados e ordenados; origemDe — registo =>
   'meu'|'partilhado'|'colaboro'; titulos — {meu, partilhado, colaboro};
   pintar — (registos, sufixo, semTitulo) => o HTML da secção sem o título;
   semTitulo é true só sem registos (então não há h2 por cima, e um grupo de
   dentro seria o h2), e false em cada secção com o seu título.
   Devolve: o HTML (texto). */
function listaPorOrigem(nome,itens,origemDe,titulos,pintar){
  const por={meu:[],partilhado:[],colaboro:[]};
  (itens||[]).forEach(x=>{const o=origemDe(x);(por[o]||por.meu).push(x)});
  const cheias=ORIGENS.filter(o=>por[o].length);
  if(!cheias.length)return pintar([],'',true);
  const sufixo=o=>cheias.length<2?'':':'+o;
  return `<div class="org-seccoes">${cheias.map(o=>{const id='org_'+nome+'_'+o,n=por[o].length;
    return `<section class="org-seccao" aria-labelledby="${esc(id)}"><div class="org-cab"><h2 class="org-tit" id="${esc(id)}">${esc(titulos[o])}</h2><span class="small num org-n">${n}</span></div>`
      +pintar(por[o],sufixo(o),false)+'</section>'}).join('')}</div>`;
}
/* O filtro «Origem» de uma lista: que origens há na lista inteira (antes de
   qualquer filtro — o campo não aparece e some a cada tecla da pesquisa) e o
   valor que vale. Com menos de duas origens o campo não existe, e um filtro
   guardado de antes deixa de cortar e sai do estado (senão o funil contava um
   filtro que não se vê); o mesmo a um que escolheu uma origem que a lista
   deixou de ter.
   Recebe: k — a chave da lista ('lprops', 'lten', 'lvis', 'lcts'); base — os
   registos todos da lista (no âmbito); origemDe — registo => a origem.
   Devolve: {v, filtra, campo} — v é a origem escolhida ('' para todas);
   filtra(registos) devolve os dessa origem; campo(resto, rot) devolve o campo
   do lfCabeca (ou null sem duas origens), com quantos do resto — os que passam
   os outros filtros — cabem em cada escolha; rot é {todos, meu, partilhado,
   colaboro}, os rótulos das escolhas. */
function lfOrigem(k,base,origemDe){
  const ha=ORIGENS.filter(o=>(base||[]).some(x=>origemDe(x)===o)),s=lf(k);
  if(s.or!==undefined&&(ha.length<2||ha.indexOf(s.or)<0))delete s.or;
  const v=String(s.or||'');
  return {v:v,
    filtra:xs=>v?(xs||[]).filter(x=>origemDe(x)===v):(xs||[]),
    campo:(resto,rot)=>{
      if(ha.length<2)return null;
      const n={};(resto||[]).forEach(x=>{const o=origemDe(x);n[o]=(n[o]||0)+1});
      return {chave:'or',nome:'Origem',curto:rot.todos,rapido:true,rotulo:x=>rot[x]||x,
        opcoes:[{v:'',label:rot.todos}].concat(ha.map(o=>({v:o,label:rot[o],n:n[o]||0})))};
    }};
}
/* A saída de um ecrã vazio: um botão, no meio, dentro da própria caixa.

   Um ecrã que diz «não há nada» e não diz por onde se começa é um beco.
   Nasceu para os quatro sítios sem caminho nenhum (avaliação sem imóveis,
   contratos sem imóveis, hipotecas sem imóveis, projeções sem contratos) e
   hoje é o botão de TODAS as listas vazias — imóveis, movimentos, pessoas,
   planeados, modelos, hipotecas, contratos, visitas —, com a mesma condição
   do + de cada uma (acessos.js:acoesDeAdicionar). O botão flutuante de cada
   lista saiu: cria-se no + da barra de baixo (navegacao.js:abrirAdicionar) e
   na ação do cabeçalho, e um vazio sem botão obrigava a ir procurá-los. O molde é o que as visitas
   já usavam, para não nascer aqui um quinto desenho de botão.
   Recebe: label — o que o botão faz, escrito como verbo; act — o JavaScript do
   toque; toca — a família do ponto (ecra se muda de ecrã, camada se abre um
   modal).
   Devolve: o HTML do botão dentro da sua barra, para colar dentro do .empty. */
function saida(label,act,toca){
  return `<div class="toolbar u-jc-center u-mt-16px">
    <button type="button" class="btn primary" data-toca="${toca}" data-click="${act}">${esc(label)}</button></div>`;
}
// opções de imóvel para os seletores das listas: "Todos os imóveis" + um por imóvel
// Recebe: withAll (opcional) — sem efeito atual: as opções saem sempre com "Todos os imóveis" à cabeça.
// Devolve: array de opções {v, label} para um seletor.
const lfPropOpts=(withAll)=>[{v:'',label:'Todos os imóveis'}].concat(db.properties.map(p=>({v:p.id,label:p.name})));
// marcas para os gráficos de longo prazo: um traço em cada ano terminado em 0 dentro do horizonte
// Recebe: y0 — o primeiro ano (número); n — quantos anos tem o horizonte.
// Devolve: array de {i: índice no eixo, label: o ano em texto}, um por ano terminado em 0.
const decadeMarks=(y0,n)=>{const out=[];for(let i=0;i<n;i++)if((y0+i)%10===0)out.push({i,label:String(y0+i)});return out};
// escreve uma definição, grava na base e redesenha — usado pelos inputs das definições e das projeções
// Recebe: k — o nome da definição (ex.: 'years', 'growth', 'inflation'); v — o novo valor.
// Devolve: nada — grava na base e redesenha a vista.
function setSet(k,v){db.settings[k]=v;save();render()}
