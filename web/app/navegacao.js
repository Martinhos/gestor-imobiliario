/* ================= NAVEGAÇÃO ================= */
const TABS=[
  {id:'dashboard',icon:'painel',label:'Visão geral',sub:'Indicadores do portefólio'},
  {id:'properties',icon:'building',label:'Imóveis',sub:'Dados, fotos, proprietários e hipotecas'},
  {id:'groups',icon:'layers',label:'Grupos',sub:'Imóveis em conjunto, só teus ou partilhados'},
  {id:'contracts',icon:'contract',label:'Contratos',sub:'Renda, impostos, inventário e anexos'},
  {id:'visits',icon:'door',label:'Visitas',sub:'Quem vem ver as casas'},
  {id:'tenants',icon:'users',label:'Inquilinos',sub:'Ficha e documentos de cada pessoa'},
  {id:'owners',icon:'crown',label:'Proprietários',sub:'Quem é dono de quê'},
  {id:'colaboradores',icon:'shield',label:'Colaboradores',sub:'Quem ajuda a gerir, e com que cargo'},
  {id:'transactions',icon:'lista',label:'Movimentos',sub:'Receitas, despesas, prestações, dívidas e acertos entre proprietários'},
  {id:'recurring',icon:'repetir',label:'Planeados',sub:'Movimentos recorrentes e modelos'},
  {id:'calendar',icon:'cal',label:'Calendário',sub:'Visitas, planeados e tarefas, dia a dia'},
  {id:'credits',icon:'bank',label:'Créditos',sub:'Hipotecas dos teus imóveis: o capital desce com cada pagamento registado'},
  {id:'projections',icon:'trend',label:'Projeções',sub:'Estimativa ano a ano, a partir dos contratos, planeados e hipotecas registados'},
  {id:'reports',icon:'bars',label:'Avaliação',sub:'Quanto rendem as casas, imóvel a imóvel'},
  {id:'fisco',icon:'recibo',label:'IRS',sub:'O resumo das rendas para a tua declaração de IRS. A app resume; quem declara és tu.'},
  {id:'settings',icon:'gear',label:'Definições',sub:'Tema, categorias e etiquetas'}
];
let tab='dashboard',txFilter='',txProp='',txPaid='',txCat='',txSub='',txNoPayer=true,txSearch='',txDe='',txAte='',txSort='date',txDir='desc',repProp='',setPage='';
/* O filtro dos Movimentos por um contrato (o id; '' sem filtro). Não tem
   seletor no painel: só o põe quem chega de um aviso (goMovimentos), e mostra-se
   num chip com o × (lista-movimentos.js:txChipsHtml). Sai ao deixar os
   Movimentos (go), para não ficar a filtrar às escondidas na visita seguinte. */
let txCt='';
const SUBPAGE={tema:{label:'Tema',sub:'Claro, escuro ou o do telemóvel'},
               cats:{label:'Tipos de movimento',sub:'Como classificas o que entra e sai'},
               filtros:{label:'Filtros comuns',sub:'Define uma vez, aplica em qualquer vista'},
               tags:{label:'Etiquetas',sub:'Para marcar movimentos'},
               groups:{label:'Grupos',sub:'Conjuntos de imóveis, proprietários e contratos'},
               irs:{label:'IRS e dedução',sub:'Que despesas entram em cada coluna do Anexo F'},
               dados:{label:'Dados',sub:'Splitwise e cópias de segurança'}};
// O contentor onde cada vista é desenhada (o elemento #view).
// Devolve: o elemento #view do DOM (ou null se ainda não existir).
const view=()=>document.getElementById('view');
/* As secções da barra lateral (e do menu do telemóvel, que é a mesma): os
   cinco grupos do canvas de 2026-10. Ao cimo, sem título, a Visão geral; ao
   fundo, sem título, as Definições, a que o gavetaHtml junta o cartão da
   conta (a Ajuda saiu daqui a 2026-10-29: vive nas Definições, em «Ajuda e
   sugestões», e o «?» do cabeçalho abre a apresentação do ecrã, abrirAjuda).
   Sem título não se recolhem.
   «pessoas» não é um separador: é a porta única dos Inquilinos, dos
   Proprietários e dos Colaboradores (PESSOAS), que continuam a ser três
   serviços e três ecrãs, escolhidos lá dentro por um segmentado (abasDaArea).
   Os Grupos são uma porta das Casas, logo a seguir aos Imóveis (o pedido de
   2026-10-22): juntam casas, e procuravam-se ao lado delas antes de se
   procurarem nas Definições, de onde saíram. */
const NAV_GROUPS=[{label:'',ids:['dashboard']},{label:'Casas',ids:['properties','groups','contracts','pessoas','visits']},
  {label:'Dinheiro',ids:['transactions','recurring','credits']},{label:'Análise',ids:['reports','projections','fisco']},
  {label:'Agenda',ids:['calendar']},{label:'',ids:['settings']}];
/* A porta «Pessoas»: os três separadores que junta, pela ordem em que abre.
   Os Colaboradores são o terceiro: quem ajuda a gerir também é gente, e
   procurava-se aqui antes de se procurar nas Definições (o pedido de
   2026-10-20). Sem sessão na nuvem escondem-se (acessos.js:separadoresEscondidos),
   e o segmentado fica com os dois de sempre. */
const PESSOAS=['tenants','owners','colaboradores'];
/* As áreas do telemóvel: cada uma junta vários separadores, que no topo do
   ecrã se trocam por abas (abasDaArea), se percorrem com o dedo
   (vizinhoNaArea) e se lembram de onde se ficou (_ultimoNaArea); no
   cabeçalho do telemóvel lê-se o nome da área (tituloDoEcraHtml). As Casas e
   o Dinheiro são também destinos da barra de baixo (TABBAR). A Análise não:
   a barra fica com quatro destinos e a Análise abre-se pela gaveta, mas lá
   dentro é uma área como as outras — a Avaliação, as Projeções e o IRS ·
   Anexo F eram três ecrãs soltos, e quem estava num não via os outros dois
   (o pedido do Martinho no KAN-120). As portas são as do grupo da gaveta
   com o mesmo nome (NAV_GROUPS), pela mesma ordem. A Visão geral e a Agenda
   são um separador só cada uma. */
const AREAS={casas:{label:'Casas',icon:'building',ids:['properties','groups','contracts','pessoas','visits']},
  dinheiro:{label:'Dinheiro',icon:'carteira',ids:['transactions','recurring','credits']},
  analise:{label:'Análise',icon:'bars',ids:['reports','projections','fisco']}};
/* o último separador visitado em cada área: voltar a «Casas» na barra de
   baixo volta aos Contratos se era lá que se estava, e não aos Imóveis */
const _ultimoNaArea={};
/* Os separadores que uma porta do menu abre: «pessoas» são três, as outras
   portas são o próprio separador.
   Recebe: id — um id de NAV_GROUPS ou de uma área.
   Devolve: array de ids de TABS. */
function idsDaPorta(id){return id==='pessoas'?PESSOAS:[id]}
/* Uma porta do menu está à vista quando pelo menos um dos separadores que
   abre não está escondido (pelo cargo ou por um serviço desligado).
   Recebe: id — a porta; fora — os ids escondidos (separadoresEscondidos).
   Devolve: true/false. */
function portaVisivel(id,fora){return idsDaPorta(id).some(x=>(fora||[]).indexOf(x)<0)}
/* A área onde vive um separador (AREAS).
   Recebe: id — um id de TABS.
   Devolve: 'casas', 'dinheiro', 'analise', ou '' quando não está em nenhuma. */
function areaDe(id){
  return Object.keys(AREAS).find(a=>AREAS[a].ids.some(p=>idsDaPorta(p).indexOf(id)>-1))||'';
}
/* Para onde leva uma porta (ou uma área): «pessoas» ao separador onde já se
   está, ou ao primeiro dos três que se vê; uma área ao último separador que
   lá se visitou, ou à primeira porta que se vê.
   Recebe: id — a porta ou a área; fora — os ids escondidos.
   Devolve: o id de TABS de destino, ou '' sem nada à vista. */
function destinoDe(id,fora){
  const f=fora||[];
  if(AREAS[id]){
    const u=_ultimoNaArea[id];if(u&&f.indexOf(u)<0)return u;
    const p=AREAS[id].ids.find(x=>portaVisivel(x,f));return p?destinoDe(p,f):'';
  }
  const ids=idsDaPorta(id).filter(x=>f.indexOf(x)<0);
  return ids.indexOf(tab)>-1?tab:(ids[0]||'');
}
/* A porta acesa no menu: a do separador atual; a das Definições não na
   Ajuda, que tem porta própria (o «?» do cabeçalho, pintarBotaoAjuda). Os Colaboradores acendem a das Pessoas
   (PESSOAS) e os Grupos a deles, nas Casas — nenhum acende já a das Definições.
   Recebe: id — a porta.
   Devolve: true/false. */
function portaAtiva(id){
  if(id==='settings')return tab==='settings'&&setPage!=='ajuda';
  return idsDaPorta(id).indexOf(tab)>-1;
}
/* O rótulo e o ícone de uma porta: os do separador, menos a «Pessoas».
   Recebe: id — a porta.
   Devolve: {label, icon}. */
function rotuloDaPorta(id){
  if(id==='pessoas')return {label:'Pessoas',icon:'users'};
  const t=TABS.find(x=>x.id===id)||{label:id,icon:''};return {label:t.label,icon:t.icon};
}
/* contagem que cada crachá mostrava da última vez */
let _cntAnt={};
/* Diz se um crachá deve dar o pulso de entrada (index.html:.cnt.novo). Só
   quando o número MUDA: o buildNav corre a cada render, e o render corre
   também na sincronização de fundo — sem esta memória a app pulsava de 3 em 3
   minutos sem nada ter acontecido. A primeira vez não pulsa: ao abrir a app
   está tudo a aparecer, e um salto por cima disso é ruído.
   Recebe: chave — qual o crachá (ex.: 'recurring'); n — a contagem a mostrar.
   Devolve: ' novo' (com o espaço, para colar à classe) quando mudou; '' senão. */
function cntNovo(chave,n){
  const antes=_cntAnt[chave];_cntAnt[chave]=n;
  return antes!==undefined&&antes!==n?' novo':'';
}
/* As secções da gaveta que a pessoa recolheu, pelo rótulo (o label de
   NAV_GROUPS). Ficam no aparelho e não na conta: é uma arrumação do ecrã, e
   um telemóvel e um computador pedem arrumações diferentes. Sem nada
   guardado — ou com o armazenamento fechado, numa janela privada — está
   tudo aberto. */
const LS_GAVETA='gi_nav_fechadas';
let _gavetaFechadas=(function(){try{const v=JSON.parse(localStorage.getItem(LS_GAVETA)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch(e){return []}})();
/* o separador da última pintura da gaveta: é a mudança dele que abre a
   secção onde se chegou (gavetaAbrirDoAtual) */
let _gavetaTabAnt;
/* Grava no aparelho as secções recolhidas. Um armazenamento que recusa
   (cheio, ou fechado) não pode partir um toque na gaveta: fica só em memória
   até a página recarregar.
   Devolve: nada. */
function gavetaGravar(){try{localStorage.setItem(LS_GAVETA,JSON.stringify(_gavetaFechadas))}catch(e){}}
/* O id do contentor dos itens de uma secção — o alvo do aria-controls do
   título, e por onde o gavetaAlternar encontra a secção no DOM.
   Recebe: rotulo — o label da secção (ex.: 'Finanças').
   Devolve: o id (string), ex.: 'gav-financas'. */
function gavetaIdDe(rotulo){return 'gav-'+deacc(rotulo).replace(/[^a-z0-9]+/g,'-')}
/* Quando se chega a um separador, a secção dele abre-se: nunca se fica num
   ecrã sem ver na gaveta onde se está. Vale para todos os caminhos — o go, a
   barra de baixo (goBarra), a página reposta ao recarregar
   (cloud/nucleo.js:restorePage) — porque não se pendura em nenhum: é o
   buildNav que repara que o separador mudou desde a última pintura. Por isso
   recolher À MÃO a secção onde se está continua a valer até se sair dela.
   Devolve: nada — tira a secção do separador atual das recolhidas (e grava), se lá estava. */
function gavetaAbrirDoAtual(){
  if(tab===_gavetaTabAnt)return;
  _gavetaTabAnt=tab;
  const g=NAV_GROUPS.find(x=>x.label&&x.ids.some(p=>idsDaPorta(p).indexOf(tab)>-1)),i=g?_gavetaFechadas.indexOf(g.label):-1;
  if(i>-1){_gavetaFechadas.splice(i,1);gavetaGravar()}
}
/* O crachá no título de uma secção, que só se vê com ela recolhida
   (estilos.css:.navsec-tit): a soma dos crachás que a gaveta mostraria nos
   itens, para um aviso não se perder atrás de uma secção fechada. A cor é a
   do mais urgente — vermelho se algum já passou do prazo, a de aviso só se
   todos forem de aviso — como o de um item sozinho. O pulso não se conta
   outra vez (seria um terceiro cntNovo a disputar a mesma memória): a soma
   pulsa quando um dos crachás dos itens pulsou nesta pintura.
   Recebe: ids — os separadores à vista na secção; itens — o HTML deles, já pintado pelo crachaHtml.
   Devolve: o HTML do crachá (string), ou '' quando a soma é zero. */
function gavetaCracha(ids,itens){
  let n=0,aviso=true;
  ids.forEach(id=>{const c=typeof crachaDe==='function'?crachaDe(id):null;
    if(!c||!c.n||(c.so&&c.so!=='gaveta'))return;
    n+=c.n;if(!c.aviso)aviso=false});
  if(!n)return '';
  return `<span class="cnt${/class="cnt novo/.test(itens)?' novo':''}${aviso?' u-bg-v-warn':''}">${n}</span>`;
}
/* O começo de uma secção com título: a caixa e a abertura do botão, até ao
   aria-controls. É tudo o que muda entre aberta e recolhida, e por isso é
   daqui que o gavetaAlternar troca uma pela outra no HTML guardado.
   Recebe: fechada — true se está recolhida; id — o do contentor (gavetaIdDe).
   Devolve: o HTML (string), por fechar — quem chama acrescenta o resto do botão. */
function gavetaCabeca(fechada,id){
  return `<div class="navsec${fechada?' fechada':''}"><button type="button" class="navsec-tit" aria-expanded="${!fechada}" aria-controls="${id}"`;
}
/* O HTML da gaveta, secção a secção (NAV_GROUPS), com o separador atual
   marcado e os crachás. As secções com título são um botão que recolhe
   (gavetaAlternar) e um contentor com os itens, que a CSS encolhe; as sem
   título (as portas de cima e as Definições) ficam como sempre. Uma
   secção sem separadores à vista desaparece com o título.
   O crachá do título vai no HTML mesmo com a secção aberta (a CSS
   esconde-o): assim recolher e abrir mudam só uma classe e um atributo, e o
   HTML gerado continua igual ao DOM (o buildNav compara-os).
   Recebe: fora — ids dos separadores escondidos (os de separadoresEscondidos).
   Devolve: o HTML (string) para o #nav. */
function gavetaHtml(fora){
  /* «Criar» ao cimo, a toda a largura (o canvas): a mesma folha do + da barra
     de baixo, e só quando há alguma coisa que esta pessoa possa adicionar */
  const criar=typeof acoesDeAdicionar==='function'&&acoesDeAdicionar().length
    ?`<button type="button" class="btn primary nav-criar" data-toca="camada" data-click="abrirAdicionar()">${ic('plus')}<span>Criar</span></button>`:'';
  /* cada destino é um <a> sem href (a navegação é pela gramática, data-click):
     o role="link" é o que faz o leitor de ecrã anunciá-lo como ligação — e
     dizer o aria-current —, e não como texto solto */
  const grupos=NAV_GROUPS.map(g=>{const ids=g.ids.filter(id=>portaVisivel(id,fora));if(!ids.length)return '';
    const itens=ids.map(id=>{const r=rotuloDaPorta(id),on=portaAtiva(id),dest=destinoDe(id,fora);
      return `<a class="${on?'on':''}" tabindex="0" ${on?'aria-current="page"':''} role="link" data-toca="ecra" data-click="go('${jsq(dest)}')">${ic(r.icon)}<span class="txt">${r.label}</span>${id==='pessoas'?'':crachaHtml(id,'gaveta')}</a>`}).join('');
    /* o fundo (as Definições e a conta) vai numa caixa própria, que a
       CSS encosta ao fundo da barra e deixa sempre à vista (estilos.css:.nav-fundo):
       num ecrã de 900px de altura os grupos não cabem todos, e era a conta
       que ficava por baixo, à espera de quem rolasse a barra */
    if(!g.label&&g.ids.indexOf('settings')>-1)return `<div class="nav-fundo"><div class="navh">${g.label}</div>`+itens+gavetaFundo()+'</div>';
    if(!g.label)return `<div class="navh">${g.label}</div>`+itens;
    const fechada=_gavetaFechadas.indexOf(g.label)>-1,id=gavetaIdDe(g.label);
    return `${gavetaCabeca(fechada,id)} data-toca="nada" data-click="gavetaAlternar('${jsq(g.label)}')">`+
      `<span class="txt">${g.label}</span>${gavetaCracha(ids,itens)}<span class="chev">${ic('chevD',14)}</span></button>`+
      `<div class="navsec-corpo" id="${id}"><div class="navsec-itens">${itens}</div></div></div>`}).join('');
  return criar+grupos;
}
/* O fundo da barra lateral, a seguir às Definições: o cartão da conta
   (avatar com as iniciais ou a foto, o nome, «O meu perfil»). Vive na nuvem — a conta
   é a sessão —, e sem sessão não aparece. Abre a janela do perfil
   (abrirOMeuPerfil), a mesma do cartão do perfil das Definições — o nome e o
   email que ele mostra são os que lá se mudam. A Ajuda esteve aqui até
   2026-10-29: vive nas Definições («Ajuda e sugestões»), e o «?» do
   cabeçalho (abrirAjuda) abre a apresentação do ecrã onde se está.
   Devolve: o HTML (string), ou '' sem sessão. */
function gavetaFundo(){
  const u=typeof window!=='undefined'&&window.CW&&CW.user;if(!u)return '';
  const nome=u.name||u.email||'A minha conta';
  return `<button type="button" class="nav-conta" data-toca="camada" data-click="abrirOMeuPerfil()"><span class="avatar">${avatarDentro(nome,u.id)}</span>`+
    `<span class="u-minw-0"><b>${esc(nome)}</b><small>O meu perfil</small></span></button>`;
}
/* O toque no cartão da conta, no fundo da gaveta: a janela «O meu perfil»
   (cloud/utilizadores.js:CW.editProfile). Fecha primeiro a gaveta do
   telemóvel, como o «Criar» (abrirAdicionar): senão, fechada a janela,
   voltava-se ao menu aberto por cima do ecrã. A janela é da nuvem, que
   carrega depois da base; se ainda não chegou, leva à raiz das Definições,
   onde está o cartão do perfil, em vez de um toque que não faz nada.
   Devolve: nada — abre a janela do perfil, ou as Definições. */
function abrirOMeuPerfil(){
  closeDrawer();
  if(typeof window!=='undefined'&&window.CW&&typeof CW.editProfile==='function')return void CW.editProfile();
  abrirDefinicoes('');
}
/* Recolhe ou abre uma secção da gaveta. É da família «nada»: muda o DOM que
   já lá está — uma classe na secção, o aria-expanded no título — e não chama
   o buildNav nem o render. Um nó acabado de escrever não tem de onde partir,
   e a transição da altura (estilos.css:.navsec-corpo) só corre num nó vivo;
   e o foco, que está no título, fica nele. Não navega nem fecha a gaveta.
   Troca também a mesma secção no HTML que o buildNav guardou, para a
   próxima pintura (a sincronização de fundo) ver que nada mudou e não
   recriar a gaveta debaixo do dedo. Troca-a por texto, e não pedindo o HTML
   outra vez: pintar de novo passava pelo cntNovo e gastava o pulso de um
   crachá que ainda ninguém viu.
   Recebe: rotulo — o label da secção (ex.: 'Finanças').
   Devolve: nada — grava as recolhidas e atualiza a secção no ecrã. */
function gavetaAlternar(rotulo){
  const i=_gavetaFechadas.indexOf(rotulo),fechar=i<0,id=gavetaIdDe(rotulo);
  if(fechar)_gavetaFechadas.push(rotulo);else _gavetaFechadas.splice(i,1);
  gavetaGravar();
  const b=document.querySelector('#nav [aria-controls="'+id+'"]'),nav=document.getElementById('nav');
  if(!b)return;
  b.setAttribute('aria-expanded',String(!fechar));
  if(b.parentNode)b.parentNode.classList.toggle('fechada',fechar);
  /* sem o começo antigo no guardado (não devia acontecer), o replace não
     muda nada e a próxima pintura reescreve: o lado seguro */
  if(nav&&typeof nav._gavetaHtml==='string')nav._gavetaHtml=nav._gavetaHtml.replace(gavetaCabeca(!fechar,id),gavetaCabeca(fechar,id));
}
/* Reconstrói a navegação da gaveta (gavetaHtml), marcando o separador atual
   e o crachá dos planeados pendentes — na cor de aviso quando nenhum passou
   do prazo. Refaz também a barra de baixo. Quem só colabora não vê os
   separadores que o cargo não abre (separadoresEscondidos): um grupo que
   fique vazio desaparece com o título.
   Corre a cada render, e o render corre também na sincronização de fundo:
   só reescreve o #nav quando o HTML mudou. Reescrever o mesmo recriava os
   nós por nada — tirava o foco a quem anda de teclado na gaveta e cortava a
   meio uma secção a recolher.
   Pinta também o «?» da Ajuda no cabeçalho (pintarBotaoAjuda): a sessão que
   chega e a Ajuda que abre ou fecha passam todas por aqui.
   Devolve: nada — reescreve o HTML de #nav (se mudou), chama buildTabbar e
   pinta o «?». */
function buildNav(){
  /* os separadores escondidos: os que o cargo não abre e os serviços
     desligados nesta conta (acessos.js:separadoresEscondidos) */
  const fora=typeof separadoresEscondidos==='function'?separadoresEscondidos():[];
  gavetaAbrirDoAtual();
  const el=document.getElementById('nav'),html=gavetaHtml(fora);
  if(el&&el._gavetaHtml!==html){el.innerHTML=html;el._gavetaHtml=html}
  buildTabbar(fora);
  pintarBotaoAjuda();
}
/* O crachá de um separador, se o serviço dele registou um (os «Planeados»
   contam os pendentes na gaveta; o «Calendário» mostra o mesmo número só na
   barra de baixo, onde toma o lugar deles). É o serviço que diz o número, se
   é de aviso e onde aparece (`so`: 'gaveta' ou 'barra'); a base só pinta — e
   só pulsa quando o número muda (cntNovo), contado uma vez por sítio.
   Recebe: id — o separador; onde — 'gaveta' ou 'barra', o sítio que pede.
   Devolve: o HTML do crachá (string), ou '' sem crachá, com zero, ou fora do sítio dele. */
function crachaHtml(id,onde){
  const c=typeof crachaDe==='function'?crachaDe(id):null;
  if(!c||!c.n||(c.so&&c.so!==onde))return '';
  return `<span class="cnt${cntNovo(id,c.n)}${c.aviso?' u-bg-v-warn':''}">${c.n}</span>`;
}
/* Os quatro destinos da barra de baixo do telemóvel (o canvas de 2026-10):
   Início, as duas áreas — Casas e Dinheiro, cada uma com os seus separadores
   no topo — e a Agenda; o + vai a meio. São as mesmas portas da barra lateral,
   agrupadas: tudo o que se faz todos os dias fica a um toque, e a área
   lembra-se do separador onde se estava (_ultimoNaArea). A Análise é uma
   área sem lugar aqui (AREAS): abre-se pela gaveta, e lá dentro nenhum
   destino da barra se acende. */
const TABBAR=['dashboard','casas','dinheiro','calendar'];
/* o rótulo e o ícone de cada destino da barra de baixo */
const BARRA_ROTULO={dashboard:['Início','painel'],calendar:['Agenda','cal']};
/* os destinos que a barra de baixo mostra agora, pela ordem à vista: é por
   eles que o goBarra sabe para que lado corre a fita */
let _barraAgora=TABBAR.slice();
/* Reconstrói a barra de baixo do telemóvel com os destinos de TABBAR; um
   destino escondido dá o lugar a outro que o cargo abre
   (acessos.js:barraDeBaixo). O crachá de cada um vem do serviço que o
   registou (crachaHtml). A meio vai o + (abrirAdicionar) — um botão, não um
   quinto destino: sólido e mais alto —, só quando há alguma coisa para
   adicionar (acessos.js:acoesDeAdicionar); a barra ganha então a classe
   `mais` e diz quantos destinos tem (d0…d4), que é o que a grelha do CSS lê
   para o manter a meio quando quem colabora tem menos. O + não entra em
   _barraAgora: a fita do goBarra conta só destinos.
   Recebe: fora (opcional) — ids de separadores a esconder (os de separadoresEscondidos).
   Devolve: nada — reescreve o HTML e as classes de #tabbar (se o elemento existir). */
function buildTabbar(fora){
  const el=document.getElementById('tabbar');if(!el)return;
  _barraAgora=typeof barraDeBaixo==='function'?barraDeBaixo(TABBAR,fora):TABBAR.filter(id=>(fora||[]).indexOf(id)<0);
  const aqui=areaDe(tab)||tab;
  const itens=_barraAgora.map(id=>{const [rot,icone]=AREAS[id]?[AREAS[id].label,AREAS[id].icon]:(BARRA_ROTULO[id]||[rotuloDaPorta(id).label,rotuloDaPorta(id).icon]);
    const on=id===aqui;
    return `<a class="${on?'on':''}" tabindex="0" ${on?'aria-current="page"':''} role="link" data-toca="ecra" data-click="goBarra('${jsq(id)}')">${ic(icone,22)}<span>${rot}</span>${AREAS[id]?'':crachaHtml(id,'barra')}</a>`});
  const mais=typeof acoesDeAdicionar==='function'&&acoesDeAdicionar().length>0;
  if(mais)itens.splice(Math.ceil(itens.length/2),0,`<button type="button" class="tabmais" data-toca="camada" data-click="abrirAdicionar()" aria-label="Criar" title="Criar">${ic('plus',24)}</button>`);
  el.className='tabbar'+(mais?' mais d'+_barraAgora.length:'');
  el.innerHTML=itens.join('');
}
/* as ações da folha «Criar» aberta, pela posição: o botão diz o índice
   (criarEscolha(i)) e a ação vem daqui, sem texto de ação dentro de outro */
let _criar=[];
/* O + da barra de baixo e o «Criar» da barra lateral. Com uma só ação
   corre-a logo — uma folha com uma opção é um toque a mais; com várias abre
   a folha «Criar» (o canvas, M-Criar), com a ação natural do ecrã onde se
   está em primeiro (acessos.js:acaoDoSeparador) — os tipos de movimento na
   Visão geral e nos Movimentos, a linha «neste ecrã» por cima de tudo nos
   outros. Escolher fecha a folha e corre a ação pela gramática (criarEscolha).
   Fecha primeiro a gaveta do telemóvel, se o «Criar» veio de lá: senão,
   fechada a folha (ou guardado o registo), voltava-se ao menu aberto, com o
   véu por cima do que acabou de se criar e sem a barra de baixo.
   Devolve: nada — corre a ação, ou abre a folha; sem nada para adicionar não faz nada. */
function abrirAdicionar(){
  closeDrawer();
  const todas=acoesDeAdicionar();
  if(!todas.length)return;
  if(todas.length===1)return correrAcao(todas[0].act);
  /* A folha «Criar» do canvas (M-Criar): o movimento pelos cinco tipos
     (tipos.js:TX_TYPES) — é o que se cria todos os dias, e escolher o tipo
     aqui poupa a pergunta seguinte —; depois os modelos guardados, em chips;
     depois o resto dos registos. «A ação do contexto vem primeiro» (o
     contrato): num ecrã cuja ação não é o movimento (os Contratos, as
     Visitas…), essa linha sai do resto e sobe para o topo da folha, por
     cima dos tipos, marcada «neste ecrã» — com os outros registos desse
     ecrã (nos Planeados, o Modelo: acessos.js:outrasDoSeparador). As posições dos tipos registam-se
     primeiro, para criarEscolha(0…4) serem sempre os cinco tipos. Nos
     Grupos a linha de cima é «Novo grupo de <o tipo à vista>», que abre
     direto esse tipo (acessos.js:acaoNaturalDoEcra), e o «Grupo» fica em
     baixo, com a escolha dos outros tipos e do partilhado — o cabeçalho do
     separador já não tem botões de criar. */
  const nat=acaoNaturalDoEcra(tab),mov=todas.find(a=>a.id==='movimento');
  const outras=todas.filter(a=>a.id!=='movimento'),destaque=nat&&nat.id!=='movimento'?nat:null;
  /* com a ação do ecrã sobem os outros registos dele (nos Planeados, o
     Modelo: acessos.js:outrasDoSeparador), que esta pessoa possa criar —
     marcados também, e fora do resto */
  const aqui=destaque?[destaque].concat(outrasDoSeparador(tab).map(id=>outras.find(a=>a.id===id)).filter(Boolean)):[];
  _criar=[];
  const regista=act=>{_criar.push(act);return _criar.length-1};
  /* a cor de cada tipo é a do dinheiro dele (o canvas): receita verde, despesa
     laranja, crédito roxo, dívida âmbar, transferência cobalto */
  const cor={income:'in',expense:'out',loan:'loan',owed:'amber'};
  const tipos=mov?TX_TYPES.map(([k,icone,rot])=>`<button type="button" class="criar-tipo" data-toca="camada" data-click="criarEscolha(${regista(`criarMovimento('${jsq(k)}')`)})"><span class="ic ${cor[k]||''}">${ic(icone,20)}</span><span>${rot}</span></button>`).join(''):'';
  /* os modelos são dos Planeados: sem esse serviço nesta conta, não se oferecem */
  const modelos=mov&&servicoLigado('recurring')?(db.templates||[]).slice(0,8):[];
  const chips=modelos.map(x=>`<button type="button" class="chip" data-toca="camada" data-click="criarEscolha(${regista(`newFromTemplate('${jsq(x.id)}')`)})">${esc(x.name)}${x.tx&&x.tx.propertyId?' <span class="n">· '+esc(propName(x.tx.propertyId))+'</span>':''}</button>`).join('');
  const linha=a=>`<button type="button" class="criar-outro" data-toca="camada" data-click="criarEscolha(${regista(a.act)})">${ic(a.icon,20)}<span>${esc(a.label)}${aqui.indexOf(a)>-1?'<small>neste ecrã</small>':''}</span></button>`;
  const topo=aqui.length?`<div class="criar-outros criar-aqui">${aqui.map(linha).join('')}</div>`:'';
  const resto=outras.filter(a=>!aqui.some(x=>x.id===a.id)||a.id==='grupo').map(linha).join('');
  const corpo=topo+(tipos?`<p class="lbl criar-tit">Novo movimento</p><div class="criar-tipos">${tipos}</div>`:'')+
    (chips?`<p class="lbl criar-tit">A partir de um modelo</p><div class="chips-fila">${chips}</div>`:'')+
    (resto?`<p class="lbl criar-tit">Outros registos</p><div class="criar-outros">${resto}</div>`:'');
  openModal('Criar',`<div class="criar">${corpo}</div>`,SEM_RODAPE);
}
/* Um tipo de movimento escolhido na folha «Criar». Nos Movimentos o
   formulário nasce com os filtros da lista (newTxFromFilters): é o que lá se
   está a ver. Fora deles esses filtros não se veem — o go() guarda-os entre
   ecrãs —, e uma despesa criada na Visão geral não pode nascer num imóvel
   que ninguém escolheu ali: abre limpa, só com o imóvel em foco na Visão
   geral (dashProp), que a faixa do âmbito mostra. Um grupo em foco não passa
   ao formulário (um movimento de grupo é um lote, e escolhe-se lá dentro).
   Pagar um crédito abate capital na ficha do imóvel: sem «Editar a ficha»
   diz-se antes de abrir (acessos.js:motivoCredito), como nos Movimentos.
   Os dois formulários são do serviço dos Movimentos: chamam-se pela guarda
   (servicos.js:chamarServico), como os atalhos de acessos.js.
   Recebe: k — o tipo ('income', 'expense', 'loan', 'owed' ou 'settle').
   Devolve: nada — abre o formulário, ou o aviso de porque não. */
function criarMovimento(k){
  if(tab==='transactions')return chamarServico('transactions','newTxFromFilters',k);
  const pid=tab==='dashboard'&&dashProp&&!String(dashProp).startsWith('g:')?dashProp:null;
  if(k==='loan'&&pid){const rc=motivoCredito(pid);if(rc)return avisoComAjuda(rc,'sem-permissao')}
  chamarServico('transactions','txModal',{kind:k||'income',propId:pid});
}
/* Um toque numa opção da folha «Criar»: fecha a folha e corre a ação pela
   gramática das ações (eventos.js:correrAcao), como o menu ⋯ dos imóveis — os
   nomes são de serviços, e é a gramática que os resolve na hora.
   Recebe: i — a posição da ação em _criar.
   Devolve: nada. */
function criarEscolha(i){const act=_criar[i];closeModal();if(act)correrAcao(act)}
// Muda de separador: limpa a subpágina das Definições e o donut, fecha a
// gaveta, refaz a navegação e repinta, com scroll para o topo.
// Recebe: id — o separador de destino (um id de TABS, ex.: 'transactions').
// Devolve: nada — redesenha a vista.
/* De onde veio a mudança de separador, e para que lado.

   A barra de baixo é uma fita com quatro destinos e uma ordem À VISTA: ir dos
   Movimentos para os Imóveis é andar um lugar para a direita, e a pessoa viu
   o lugar antes de lá tocar. A gaveta são quinze destinos agrupados por
   assunto — da «Visão geral» para as «Definições» não há lado nenhum, e uma
   fita a correr ali inventava uma vizinhança que não existe.

   É uma variável, e não um segundo argumento do go: dois dos embrulhos da
   nuvem chamam-no com um argumento só (cloud/anexos.js, cloud/selecao.js), e
   um go(id,lado) chegava cá sem o lado — o deslize nunca acontecia, sem erro
   nenhum, que é o pior sítio onde isto podia falhar. */
let _ladoSep=0;
/* Um toque na barra de baixo. Só este caminho desliza.
   Recebe: id — o separador de destino.
   Devolve: nada — navega, com a fita a correr para o lado certo. */
function goBarra(id){
  /* um destino da barra pode ser uma área (Casas, Dinheiro): o lado conta-se
     pela área onde se está, e o destino é o separador onde se ficou nela */
  const i=_barraAgora.indexOf(areaDe(tab)||tab),j=_barraAgora.indexOf(id);
  const fora=typeof separadoresEscondidos==='function'?separadoresEscondidos():[];
  const dest=AREAS[id]?destinoDe(id,fora):id;if(!dest)return;
  /* esconder separadores tira itens da fita mas não lhes troca a ordem */
  _ladoSep=(i>-1&&j>-1&&i!==j)?(j>i?1:-1):0;
  try{go(dest)}finally{_ladoSep=0}   // o go GLOBAL: a nuvem embrulha-o
}
/* Muda de separador: limpa a subpágina das Definições e o donut, fecha a
   gaveta, refaz a navegação e repinta, com scroll para o topo. Vindo da barra
   de baixo (goBarra), o painel vira como uma fita para o lado certo.
   Recebe: id — o separador de destino (um id de TABS, ex.: 'transactions').
   Devolve: nada — redesenha a vista. */
function go(id){
  const lado=_ladoSep,desde=_desdeSep;_ladoSep=0;_desdeSep=0;
  /* um separador de um serviço desligado nesta conta não abre: diz-se
     porquê e fica-se onde se está (um atalho antigo, um endereço guardado) */
  if(typeof separadorLigado==='function'&&!separadorLigado(id)){avisoComAjuda(hintServicoDesligado(servicoDoSeparador(id)),'servico-desligado');return}
  /* o filtro do contrato é de quem veio de um aviso: sair dos Movimentos tira-o */
  if(id!=='transactions')txCt='';
  const area=areaDe(id);if(area)_ultimoNaArea[area]=id;
  /* Quem chega pelo dedo já esteve à vista: o carrossel pintou-o a entrar
     (sepVizinho). Os gráficos não se desenham outra vez nem os números contam
     de zero — era ver o ecrã a recomeçar depois de já lá estar. */
  const pintar=()=>{tab=id;setPage='';aoMudarDeSeparador();closeDrawer();fecharFiltros();if(!desde)_entrar=1;buildNav();render();
    try{window.scrollTo(0,0)}catch(e){}};
  /* tocar no separador aceso não é uma travessia, é uma repintura — e essa já
     tem o acompanhamento das peças */
  if(!lado||id===tab||typeof deslizarPainel!=='function')return pintar();
  return deslizarPainel(pintar,lado,desde);
}
/* Os Movimentos já filtrados, para um aviso levar ao sítio onde se resolve
   (N134): o ano, o imóvel, a categoria, o tipo e o contrato. O go não leva
   o filtro como segundo argumento — os embrulhos da nuvem (nucleo.js,
   ajuda.js) chamam-no só com o id —: escreve-se o filtro e depois vai-se,
   como o salto dos indicadores da visão geral (cloud/painel.js:kpiToTx). Os
   outros filtros (a pesquisa, quem pagou, as etiquetas) saem, para a lista
   mostrar o que o aviso diz. A categoria pode vir pelo id do IRS (o nome
   que esta conta lhe dá, dados.js:catDoIdIrs — um id de subcategoria filtra
   as duas; um que a conta não tem não filtra) ou pelo nome desta conta. Um
   contrato que não existe ou que não posso ver não filtra.
   Só textos nos argumentos, para se chamar de uma ação.
   Recebe: ano — 'AAAA' ou ''; pid — o id do imóvel, ou ''; cat — o id do
   IRS ('impostos/imposto-do-selo', 'rendas'…), o nome de uma categoria desta
   conta, ou ''; kind — o tipo ('income', 'expense'…, ou ''); ct (opcional)
   — o id do contrato, ou ''.
   Devolve: nada — muda os filtros e vai para os Movimentos. */
function goMovimentos(ano,pid,cat,kind,ct){
  const y=String(ano==null?'':ano),c=String(cat==null?'':cat).trim(),k=String(kind==null?'':kind);
  txFilter=['income','expense','loan','debt','owed','repay','settle'].indexOf(k)>-1?k:'';
  txProp=pid&&prop(pid)?String(pid):'';
  txCat='';txSub='';txPaid='';txNoPayer=true;txSearch='';
  if(typeof txEtiq!=='undefined')txEtiq=[];
  if(/^\d{4}$/.test(y)){txDe=y+'-01-01';txAte=y+'-12-31'}else{txDe='';txAte=''}
  if(c&&CATS_DO_IRS.indexOf(c)>-1){
    const tk=Object.values(CATS_IRS_ORIGEM.catsIn).indexOf(c)>-1?'catsIn':'cats',n=catDoIdIrs(tk,c);
    if(n){txCat=n.category;txSub=n.sub||''}
  }else if(c&&['catsIn','cats'].some(tk=>{const a=db.settings[tk];return !!a&&typeof a==='object'&&Object.prototype.hasOwnProperty.call(a,c)}))txCat=c;
  const x=ct?contract(ct):null;
  txCt=x&&pode(x.propertyId,'contract.view')?x.id:'';
  if(txCt&&!txProp)txProp=x.propertyId;
  go('transactions');
}
/* ---- deslizar entre os separadores de uma área ----
   No telemóvel, os separadores de uma área (Imóveis, Grupos, Contratos,
   Pessoas, Visitas; Movimentos, Planeados, Créditos; Avaliação, Projeções,
   IRS) são um carrossel: arrastar de
   lado na vista leva a página com o dedo, e largar depois de um quarto da
   largura, ou com um sacudir, acaba a viagem até ao vizinho pela fita da
   barra de baixo (continuidade.js:deslizarPainel), a partir de onde o dedo a
   deixou. Largar antes disso devolve a página ao sítio. Nas pontas não há
   vizinho: a página resiste, e não dá a volta.

   Enquanto o dedo arrasta, o separador vizinho vê-se a entrar colado à
   página que sai, pintado de verdade (sepVizinho: a vista dele, uma vez por
   lado e por gesto, nunca a cada pointermove), e as abas da área ficam
   paradas por cima (abasAssentar), com o realce a correr entre a aba de onde
   se sai e a vizinha, à proporção do arrasto.

   As regras são as do calendário (calendario.js:calArrastar): o eixo decide-se
   aos 10px, e um gesto que começa na vertical é da página, que rola como
   sempre — o touch-action:pan-y do #view (estilos.css, «deslizar entre
   separadores») deixa o browser rolar, e nesse caso chega o pointercancel e a
   página volta ao sítio. E nunca rouba um gesto que já tem dono
   (sepGestoLivre, sepEstadoLivre). */
/* De onde o dedo largou a página: o go lê-o junto com o _ladoSep, e pela
   mesma razão (os embrulhos da nuvem chamam o go com um argumento só). */
let _desdeSep=0;
/* o arrasto em curso: {id,x0,y0,dx,desl,ativo,w,vx,xa,ta,v,r0,meio,viz,mexe,esp,espD,
   abas,i,palco,vizP,topo}, ou null */
let _sepArrasto=null;
/* true enquanto a página volta ao sítio (200ms): um dedo novo nesse instante
   apanhava-a com a animação de regresso ainda por cima do transform */
let _sepVolta=false;
/* As bordas do ecrã são do sistema: o voltar do Android e do Safari nasce lá. */
const SEP_BORDA=20;
/* Onde um arrasto de lado já tem dono, e por isso nunca vira o separador: a
   grelha do calendário, a leitura dos gráficos (e das barras da dívida dos
   Créditos, pela mesma classe), o puxador das fotos, um bloco do painel em
   edição, os campos de texto e as janelas. O que rola de lado vê-se pela
   medida, e não pelo nome (sepRolaDeLado). */
const SEP_NAO_ROUBA='#calDias,.chartbox[data-lido],.pgrab,#view.cw-edit .cw-blk,'+
  'input,textarea,select,[contenteditable]:not([contenteditable="false"]),.modal';
/* A porta vizinha da atual, na área onde se está, pela ordem dos separadores
   que se veem (abasDaArea).
   Recebe: d — +1 a seguinte (a da direita), -1 a anterior; fora (opcional) —
   os ids escondidos (separadoresEscondidos).
   Devolve: o id da porta (de AREAS), ou '' na ponta ou fora de uma área com
   separadores. */
function portaVizinha(d,fora){
  const f=fora||(typeof separadoresEscondidos==='function'?separadoresEscondidos():[]);
  const area=areaComSeparadores(f);if(!area||!d)return '';
  const portas=AREAS[area].ids.filter(id=>portaVisivel(id,f));
  const i=portas.findIndex(id=>idsDaPorta(id).indexOf(tab)>-1);
  return i>-1&&portas[i+(d>0?1:-1)]||'';
}
/* O separador para onde um arrasto leva: o destino da porta vizinha (as
   Pessoas abrem nos Inquilinos, ou nos Proprietários se só esses se veem).
   Recebe: d — +1 a seguinte, -1 a anterior; fora (opcional) — os ids escondidos.
   Devolve: o id de TABS, ou '' sem vizinho. */
function vizinhoNaArea(d,fora){
  const f=fora||(typeof separadoresEscondidos==='function'?separadoresEscondidos():[]);
  const p=portaVizinha(d,f);return p?destinoDe(p,f):'';
}
/* Diz se um elemento rola de lado: tem mais largura do que mostra e deixa-se
   rolar (as filas de chips, as tabelas, os totais dos Movimentos, os
   tutoriais da Ajuda, o plano dos Créditos). Um contentor com overflow:auto
   que cabe inteiro não conta — lá o arrasto é da página.
   Recebe: el — o elemento.
   Devolve: true/false. */
function sepRolaDeLado(el){
  if(!el||!(el.scrollWidth>el.clientWidth+1))return false;
  let ox='';try{ox=getComputedStyle(el).overflowX}catch(e){}
  return ox==='auto'||ox==='scroll';
}
/* Diz se um arrasto que começa neste elemento pode ser de virar o
   separador: tem de ser dentro do #view, e nem o elemento nem os pais até ao
   #view podem ter já dono para um arrasto de lado (SEP_NAO_ROUBA,
   sepRolaDeLado).
   Recebe: alvo — o elemento onde o dedo pousou (o target do pointerdown).
   Devolve: true/false. */
function sepGestoLivre(alvo){
  const v=document.getElementById('view');
  if(!alvo||!v||typeof alvo.closest!=='function'||!v.contains(alvo))return false;
  if(alvo.closest(SEP_NAO_ROUBA))return false;
  for(let el=alvo;el&&el!==v;el=el.parentElement)if(sepRolaDeLado(el))return false;
  return true;
}
/* Diz se a app está num estado em que um arrasto pode virar o separador: um
   ecrã até 900px (no computador a barra lateral mostra as portas todas), uma
   área com separadores, e nada por cima nem a meio — uma janela, a gaveta, a
   seleção (dos Movimentos ou de uma lista), o painel em edição.
   Devolve: true/false. */
function sepEstadoLivre(){
  let estreito=false;
  try{estreito=!!(window.matchMedia&&window.matchMedia('(max-width:900px)').matches)}catch(e){}
  if(!estreito)return false;
  if(typeof modalStack!=='undefined'&&modalStack.length)return false;
  const b=document.body,cl=b&&b.classList;
  if(cl&&(cl.contains('open')||cl.contains('sel-on')))return false;
  if(window.CW&&(window.CW.editMode||window.CW.selMode))return false;
  return !!areaComSeparadores();
}
/* A resistência de uma ponta: a página anda cada vez menos quanto mais se
   puxa, e nunca passa de uma fração da largura (a curva das listas do iOS).
   Recebe: dx — px que o dedo andou; w — a largura da página.
   Devolve: px a que a página fica (com o sinal de dx). */
function sepElastico(dx,w){
  const a=Math.abs(dx),l=w||1;
  return Math.sign(dx)*(1-1/(a*.55/l+1))*l*.5;
}
/* Começa (talvez) um arrasto entre separadores: guarda onde o dedo pousou e
   fica à escuta. Só passa a arrastar no sepArrastoMove, quando o dedo andou
   na horizontal. O rato não entra: num ecrã estreito de computador, arrastar
   é selecionar texto.
   Recebe: e — o PointerEvent do pointerdown (ouvido no documento).
   Devolve: nada — liga os ouvintes do documento. */
function sepArrastar(e){
  if(_sepArrasto||!e||e.button>0||e.isPrimary===false||e.pointerType==='mouse')return;
  // a meio de uma fita a página está em viagem: um dedo agora pegava nela a meio
  if(_sepVolta||(typeof _fimPainel!=='undefined'&&_fimPainel))return;
  const larg=window.innerWidth||0;
  if(e.clientX<SEP_BORDA||(larg&&e.clientX>larg-SEP_BORDA))return;
  if(!sepEstadoLivre()||!sepGestoLivre(e.target))return;
  _sepArrasto={id:e.pointerId,x0:e.clientX,y0:e.clientY,dx:0,desl:0,ativo:false,w:0,vx:0,xa:e.clientX,ta:Date.now()};
  document.addEventListener('pointermove',sepArrastoMove);
  document.addEventListener('pointerup',sepArrastoFim);
  document.addEventListener('pointercancel',sepArrastoFim);
}
/* O dedo andou: decide se o gesto é de virar o separador (horizontal) ou da
   página (vertical), e, sendo de virar, leva a página com ele, traz o
   vizinho colado a ela (sepVizinho) e corre o realce das abas
   (abasPolegarEm) à proporção do caminho. Sem movimento pedido nada segue o
   dedo: só o nome do vizinho aparece à beira do ecrã (sepEspreita).
   Recebe: e — o PointerEvent do pointermove.
   Devolve: nada — mexe no transform do #view, do vizinho e do realce. */
function sepArrastoMove(e){
  const a=_sepArrasto;if(!a||e.pointerId!==a.id)return;
  let dx=e.clientX-a.x0;const dy=e.clientY-a.y0;
  if(!a.ativo){
    // o dedo foi para cima ou para baixo: é a página a rolar, não é connosco
    if(Math.abs(dy)>10&&Math.abs(dy)>=Math.abs(dx))return sepArrastoLargar();
    if(Math.abs(dx)<10)return;
    /* entretanto pode ter aberto uma janela (o toque longo) ou começado uma
       seleção: o gesto deixou de ser nosso */
    const v=document.getElementById('view');
    if(!v||!sepEstadoLivre())return sepArrastoLargar();
    const r=v.getBoundingClientRect(),alt=window.innerHeight||0;
    a.ativo=true;a.v=v;a.r0=r;a.w=r.width||window.innerWidth||1;
    a.meio=(Math.max(r.top,0)+Math.min(r.bottom,alt||r.bottom))/2;
    a.viz={'1':vizinhoNaArea(1),'-1':vizinhoNaArea(-1)};
    a.mexe=!semMovimento()&&!!v.parentNode;
    // a folga de decidir não conta: a página arranca colada ao dedo, sem salto
    a.x0+=dx<0?-10:10;dx=e.clientX-a.x0;
    if(a.mexe){
      v.parentNode.classList.add('sep-arrasto');
      /* o realce larga a transição enquanto o dedo o leva: com ela ficava
         200ms atrás do dedo */
      a.abas=document.querySelector('#abasArea>.abas-area');a.i=abasIndice(a.abas);
      if(a.abas&&a.i>-1)a.abas.classList.add('arrasta');else a.abas=null;
      // a aba de destino entra à vista, quando as abas não cabem
      const d0=dx<0?1:-1;if(a.abas&&a.viz[d0])abasAVista(a.abas,a.i+d0,true);
    }
  }
  /* um toque longo que chegou a meio (o dedo parou antes dos 12px dele) abriu
     uma janela ou uma seleção: a página volta ao sítio e o gesto acaba */
  else if(!sepEstadoLivre())return sepArrastoFim({type:'pointercancel',pointerId:a.id});
  const agora=Date.now(),dt=agora-a.ta;
  // a velocidade dos últimos instantes, alisada: é ela que diz se o gesto foi um sacudir
  if(dt>0)a.vx=.6*((e.clientX-a.xa)/dt)+.4*a.vx;
  a.xa=e.clientX;a.ta=agora;a.dx=dx;
  // arrastar para a esquerda traz o separador da direita, que é o seguinte
  const d=dx<0?1:-1,tem=!!a.viz[d];
  a.desl=tem?dx:sepElastico(dx,a.w);
  if(!a.mexe)return sepEspreita(a,tem&&dx?d:0);
  // primeiro o vizinho (e a medida do palco), depois a escrita: ler depois de escrever obrigava a recalcular
  if(tem&&dx)sepVizinho(a,d);
  sepVizinhosEm(a,a.desl);
  a.v.style.transform='translateX('+a.desl+'px)';
  /* o realce: da aba de onde se sai para a vizinha, à proporção do arrasto;
     na ponta fica onde está (a página resiste, a fila não tem para onde ir) */
  if(a.abas)abasPolegarEm(a.abas,a.i+(tem?d*Math.min(1,Math.abs(a.desl)/a.w):0));
}
/* O palco do carrossel: uma caixa fixa por cima da faixa do #view que se vê
   (do topo dele, ou do da janela se ele já subiu, até ao fundo da janela),
   recortada à largura dele, onde os vizinhos entram (sepVizinho). Nunca
   cobre as abas, que estão por cima do #view; a barra de baixo, por cima da
   camada de saída, tapa o que lhe cabe.
   Recebe: a — o arrasto em curso.
   Devolve: o palco (um <div> na camada de saída), ou null sem onde o pôr. */
function sepPalco(a){
  if(a.palco)return a.palco;
  if(typeof camadaDeSaida!=='function')return null;
  const p=document.createElement('div');
  p.className='sep-palco';p.setAttribute('aria-hidden','true');
  p.style.left=Math.round(a.r0.left)+'px';p.style.width=Math.round(a.w)+'px';
  camadaDeSaida().appendChild(p);
  a.palco=p;a.alto=null;
  sepPalcoAlto(a);
  return p;
}
/* Acerta a altura do palco e o sítio do vizinho ao #view de agora: o
   cabeçalho pode crescer a meio do arrasto (a faixa da sincronização) e
   empurrar a página. O vizinho fica onde vai ficar — a viagem acaba com a
   página no topo (o go faz scrollTo(0,0)), e o #view no topo começa onde
   está agora mais o que já se rolou. O translateX do dedo não mexe no topo
   medido, e a medida não obriga a refazer nada (só o transform mudou).
   Recebe: a — o arrasto em curso, com o palco.
   Devolve: nada. */
function sepPalcoAlto(a){
  const p=a.palco;if(!p)return;
  const t=Math.round(a.v.getBoundingClientRect().top),alt=window.innerHeight||0;
  if(a.alto===t)return;
  a.alto=t;
  const topo=Math.max(t,0);
  p.style.top=topo+'px';p.style.height=Math.max(0,(alt||a.r0.height)-topo)+'px';
  a.topo=t+Math.round(window.pageYOffset||0)-topo;
  const viz=a.vizP||{};
  Object.keys(viz).forEach(k=>{if(viz[k])viz[k].style.top=a.topo+'px'});
}
/* Pinta o separador vizinho de um lado, uma vez por gesto, pelo render de
   sempre (vistas.js:pintarVistaAParte), numa caixa com as classes do #view,
   como a de quem sai na fita (continuidade.js:deslizarPainel). Se a pintura
   falhar, o lado fica vazio — o arrasto continua, e largar vira na mesma.
   Recebe: a — o arrasto em curso; d — o lado (+1 o seguinte, -1 o anterior).
   Devolve: nada — guarda o vizinho em a.vizP[d]. */
function sepVizinho(a,d){
  a.vizP=a.vizP||{};
  if(d in a.vizP)return;
  a.vizP[d]=null;
  const palco=sepPalco(a);if(!palco)return;
  const el=document.createElement('div');
  el.className=String(a.v.className||'').split(/\s+/).filter(c=>c&&c!=='entra').join(' ')+' sep-vizinho';
  el.setAttribute('inert','');
  el.style.top=a.topo+'px';el.style.width=Math.round(a.w)+'px';
  palco.appendChild(el);
  const t0=Date.now();
  if(typeof pintarVistaAParte!=='function'||!pintarVistaAParte(a.viz[d],el)){el.remove();return}
  _sepPintura=Date.now()-t0;
  a.vizP[d]=el;
}
/* quanto custou a última pintura de um vizinho (ms), para se poder medir */
let _sepPintura=0;
/* Põe os vizinhos já pintados colados à página: o da direita uma largura à
   direita dela, o da esquerda uma à esquerda. O palco recorta o que fica de
   fora.
   Recebe: a — o arrasto; x — px a que a página está.
   Devolve: nada. */
function sepVizinhosEm(a,x){
  sepPalcoAlto(a);
  const p=a.vizP||{};
  Object.keys(p).forEach(k=>{if(p[k])p[k].style.transform='translateX('+(Number(k)*a.w+x)+'px)'});
}
/* O nome do separador que vem, à beira do ecrã do lado de onde ele viria —
   só no caminho sem movimento (prefers-reduced-motion), onde nem a página
   nem o vizinho seguem o dedo e, sem ele, o arrasto não dizia para onde se
   ia. Com movimento quem o diz é o próprio vizinho, a entrar (sepVizinho).
   Acende-se quando largar já vira. Não é tocável nem lido pelo leitor de
   ecrã: quem lê tem as abas no topo do ecrã.
   Recebe: a — o arrasto em curso; d — o lado do vizinho (+1, -1), ou 0 para
   o esconder (na ponta, ou com o dedo de volta ao sítio).
   Devolve: nada — cria, posiciona ou esconde o .sep-espreita. */
function sepEspreita(a,d){
  if(!d){if(a.esp)a.esp.classList.remove('on');return}
  if(!a.esp){
    if(typeof camadaDeSaida!=='function')return;
    a.esp=document.createElement('div');a.esp.className='sep-espreita';a.esp.setAttribute('aria-hidden','true');
    camadaDeSaida().appendChild(a.esp);
  }
  const el=a.esp;
  if(a.espD!==d){
    a.espD=d;
    const nome=esc(rotuloDaPorta(portaVizinha(d)).label);
    el.innerHTML=d>0?'<span>'+nome+'</span>'+ic('chevR',16):ic('chev',16)+'<span>'+nome+'</span>';
    el.style.top=Math.round(a.meio)+'px';
    a.espW=el.offsetWidth||0;
  }
  // 12px para dentro da beira da página, do lado de onde o vizinho viria
  const x=d>0?a.r0.right-12-a.espW:a.r0.left+12;
  el.style.transform='translate('+Math.round(x)+'px,-50%)';
  el.classList.add('on');
  el.classList.toggle('pronto',Math.abs(a.dx)>a.w/4);
}
/* Tira os ouvintes do documento e esquece o arrasto.
   Devolve: nada. */
function sepArrastoLargar(){
  document.removeEventListener('pointermove',sepArrastoMove);
  document.removeEventListener('pointerup',sepArrastoFim);
  document.removeEventListener('pointercancel',sepArrastoFim);
  _sepArrasto=null;
}
/* Devolve a página ao estado de antes do arrasto: sem o transform do dedo,
   sem o corte do pai, sem o nome a espreitar e sem o palco dos vizinhos.
   Recebe: a — o arrasto que acabou.
   Devolve: nada. */
function sepArrastoArrumar(a){
  if(a.v)a.v.style.transform='';
  if(a.v&&a.v.parentNode)a.v.parentNode.classList.remove('sep-arrasto');
  if(a.esp)a.esp.remove();
  if(a.palco){a.palco.remove();a.palco=null;a.vizP={}}
}
/* O realce das abas no fim do arrasto: assenta na aba onde se fica, pela
   transição da folha — com a duração da fita quando vira (a classe viaja:
   chega com o painel), ou com a do regresso quando volta (volta). A classe
   sai quando a viagem acabou.
   Recebe: a — o arrasto que acabou; modo — 'viaja' ou 'volta'.
   Devolve: nada. */
function sepPolegarLargar(a,modo){
  const nav=a.abas;if(!nav)return;
  nav.classList.remove('arrasta','viaja','volta');
  nav.classList.add(modo);
  const dur=msDoToken(modo==='viaja'?'--lento':'--medio',modo==='viaja'?340:200);
  setTimeout(()=>nav.classList.remove(modo),dur+120);
}
/* O dedo saiu: vira para o separador vizinho, se o gesto chegou para isso,
   ou devolve a página ao sítio. Um pointercancel (o browser ficou com o
   gesto, para rolar) nunca vira. O toque que o browser dispara a seguir não é
   um toque num cartão — engole-se, senão largar a página em cima de um
   imóvel abria-o.
   Recebe: e — o PointerEvent do pointerup ou do pointercancel.
   Devolve: nada — vira pelo sepIrPara ou anima o regresso. */
function sepArrastoFim(e){
  const a=_sepArrasto;if(!a||(e&&e.pointerId!==a.id))return;
  sepArrastoLargar();
  if(!a.ativo)return;
  sepEngolirToque();
  const d=a.dx<0?1:-1,alvo=a.viz[d];
  const vira=!!alvo&&e.type!=='pointercancel'&&(Math.abs(a.dx)>a.w/4||
    (Math.abs(a.dx)>30&&Math.abs(a.vx)>.4&&(a.vx<0)===(a.dx<0)));
  if(a.esp){a.esp.remove();a.esp=null}
  if(vira){
    /* o #view sai do arrasto ANTES de a fita o medir; ela parte de onde ele
       estava. O vizinho pintado sai no mesmo instante em que a fita põe o
       verdadeiro no lugar dele — no mesmo fotograma, sem buraco. */
    const desde=a.mexe?a.desl:0;
    sepArrastoArrumar(a);
    sepPolegarLargar(a,'viaja');
    try{sepIrPara(alvo,d,desde)}
    // a repintura já pousou o realce na aba nova; se não houve repintura, volta à de antes
    finally{if(a.abas)abasPolegarEm(a.abas,abasIndice(a.abas),true)}
    return;
  }
  sepPolegarLargar(a,'volta');
  if(a.abas)abasPolegarEm(a.abas,a.i,true);
  if(!a.mexe||!a.desl||!a.v.animate)return sepArrastoArrumar(a);
  const v=a.v,de=a.desl,dur=msDoToken('--medio',200);
  const op={duration:dur,easing:tokenTexto('--curva-entra','cubic-bezier(0,0,.2,1)')};
  v.style.transform='';_sepVolta=true;
  const an=v.animate([{transform:'translateX('+de+'px)'},{transform:'none'}],op);
  /* o vizinho volta para fora com a página, colado a ela */
  const p=a.vizP||{};
  Object.keys(p).forEach(k=>{const el=p[k],x=Number(k)*a.w;if(el&&el.animate)
    el.animate([{transform:'translateX('+(x+de)+'px)'},{transform:'translateX('+x+'px)'}],Object.assign({fill:'forwards'},op))});
  let feito=false;
  const fim=()=>{if(feito)return;feito=true;_sepVolta=false;sepArrastoArrumar(a)};
  an.onfinish=fim;
  // a rede de sempre: num separador escondido o onfinish não chega
  setTimeout(fim,dur+120);
}
/* Vai para o separador vizinho, com a fita a correr para o lado certo e a
   partir de onde o dedo deixou a página — o mesmo caminho do goBarra.
   Recebe: id — o separador de destino; d — +1 se vem da direita, -1 da
   esquerda; desde — px a que a página estava deslocada (0 sem movimento).
   Devolve: nada — navega. */
function sepIrPara(id,d,desde){
  _ladoSep=d;_desdeSep=desde||0;
  try{go(id)}finally{_ladoSep=0;_desdeSep=0}   // o go GLOBAL: a nuvem embrulha-o
}
/* Engole o próximo clique, venha de onde vier — o que o browser dispara logo
   a seguir ao fim de um arrasto. Corre na captura do window, depois da
   ligação das ações (eventos.js), e trava-o antes de chegar ao cartão onde o
   dedo saiu.
   Devolve: nada. */
function sepEngolirToque(){
  const engole=ev=>{ev.stopPropagation();ev.preventDefault();tira()};
  const tira=()=>window.removeEventListener('click',engole,true);
  window.addEventListener('click',engole,true);
  // se não vier clique nenhum (o browser não o dá depois de um arrasto), o próximo toque é a sério
  setTimeout(tira,350);
}
document.addEventListener('pointerdown',sepArrastar);
// Navega dentro das Definições: p é a subpágina ('' volta ao menu). Entrar
// numa subpágina arma o histórico, para o voltar do sistema subir a Definições.
// Os Grupos viveram nas Definições até 2026-10-22 e são agora uma aba das
// Casas; os Colaboradores viveram lá até 2026-10-20 e são agora das Pessoas.
// Um goSet('groups') ou goSet('colaboradores') que sobre (um atalho, uma ação
// antiga) leva ao separador — aqui na base e não só no embrulho da nuvem
// (cloud/nucleo.js).
// Refaz também a barra lateral e o «?» do cabeçalho (pintarBotaoAjuda, que
// nas Definições se esconde). O buildNav só reescreve o #nav quando o HTML
// muda.
// Recebe: p — a subpágina das Definições (uma chave de SUBPAGE; '' volta ao menu).
// Devolve: nada — redesenha a vista e a barra lateral.
function goSet(p){if(p==='groups'||p==='colaboradores')return go(p);setPage=p;if(p)pushHist();_entrar=1;buildNav();render();try{window.scrollTo(0,0)}catch(e){}}
/* Leva a uma página das Definições a partir de qualquer sítio (o cartão da
   conta sem a nuvem, as ligações): muda de separador e abre a página. Fecha a gaveta
   do telemóvel: vindo de outro separador o go já a fechava, mas já nas
   Definições só corre o goSet, e a Ajuda abria por baixo da gaveta aberta.
   Recebe: p — a subpágina ('ajuda', 'cloud', …; '' a raiz).
   Devolve: nada — redesenha a vista. */
function abrirDefinicoes(p){closeDrawer();if(tab!=='settings')go('settings');if(tab==='settings')goSet(p)}
/* ---- o «?» do cabeçalho: a apresentação do ecrã ----
   O «?» do cabeçalho (index.html:#hdrAjuda), onde estava a nuvem da
   sincronização, antes do sino — no telemóvel e no computador —, abre a
   apresentação do separador onde se está (cloud/apresentacao.js:aprRever), a
   mesma que se revê na Ajuda, em «Apresentações» (decisão do Martinho,
   2026-10-29: «Quero que o ? abra o tutorial da página»). A Ajuda saiu da
   gaveta e da barra lateral (gavetaFundo) e vive nas Definições. Na
   primeira abertura da app neste aparelho, fechadas as boas-vindas e a
   apresentação do separador, o «?» brilha uma vez (a classe `brilha`,
   estilos.css), para quem chega saber que a pode rever; o brilho sai quando
   se lhe toca (abrirAjuda). */
/* a marca do aparelho: o «?» já brilhou (ou já foi tocado), e não brilha mais */
const LS_AJUDA_BRILHO='gi_ajuda_brilho';
/* de quanto em quanto a vigia olha para o ecrã à espera de ele ficar livre,
   e quantas olhadelas dá por cada pintura do «?» antes de esperar pela seguinte */
const AJUDA_BRILHO_PASSO=700,AJUDA_BRILHO_VOLTAS=400;
// o temporizador da vigia, as olhadelas seguidas com o ecrã livre, as olhadelas desde a última pintura, e se acabou
let _ajudaBrilhoTempo=null,_ajudaBrilhoLivre=0,_ajudaBrilhoVoltas=0,_ajudaBrilhoFim=false;
/* O separador onde se está tem uma apresentação que esta conta pode ver?
   As apresentações são da nuvem (cloud/apresentacao.js): sem ela carregada,
   ou sem imagens para esta conta (um serviço desligado tira-as), não há.
   Recebe: id — o id do separador.
   Devolve: true se o «?» tem o que abrir. */
function temApresentacao(id){
  if(!id||typeof aprRever!=='function'||typeof APRESENTACOES==='undefined'||!APRESENTACOES[id])return false;
  return typeof aprImagensVisiveis!=='function'||aprImagensVisiveis(id).length>0;
}
/* Pinta o «?» do cabeçalho. Só com sessão (as apresentações são da nuvem) e
   só num separador com apresentação (temApresentacao); sem isso o botão fica
   vazio — o :empty da folha esconde-o — e sem brilho. Nas Definições não
   aparece, em página nenhuma delas (decisão do Martinho: o «?» é dos
   separadores, não das Definições nem das subpáginas). O ícone só se
   escreve quando muda: o buildNav e cada pintura do ecrã chamam isto, e
   reescrever o mesmo recriava o nó por nada. Com sessão e à vista, se o «?»
   ainda não brilhou neste aparelho, arma a vigia do brilho
   (ajudaBrilhoVigiar).
   Devolve: nada — mexe no #hdrAjuda, se ele existir. */
function pintarBotaoAjuda(){
  const b=typeof document!=='undefined'&&document.getElementById('hdrAjuda');if(!b||!b.classList)return;
  const u=typeof window!=='undefined'&&window.CW&&CW.user;
  const ve=!!u&&tab!=='settings'&&temApresentacao(tab);
  const html=ve?ic('ajuda',16):'';
  if(b._ajudaHtml!==html){b.innerHTML=html;b._ajudaHtml=html}
  b.classList.remove('on');b.removeAttribute('aria-current');
  if(!ve){b.classList.remove('brilha');return}
  ajudaBrilhoVigiar();
}
/* O toque no «?» do cabeçalho: apaga o brilho (ajudaBrilhoApagar), fecha a
   gaveta do telemóvel e abre a apresentação do separador onde se está, como
   a Ajuda a revê (cloud/apresentacao.js:aprRever: sem marcar nada, a não ser
   que se chegue ao fim). Sem apresentação (a nuvem por carregar), não faz
   nada — e o botão nem está à vista (pintarBotaoAjuda).
   Devolve: nada — abre a janela da apresentação. */
function abrirAjuda(){
  ajudaBrilhoApagar();
  closeDrawer();
  if(tab!=='settings'&&temApresentacao(tab))aprRever(tab);
}
/* Porque é que o «?» não pode brilhar agora — ou '' quando pode. Param de
   vez: 'feito' (já brilhou neste aparelho) e 'armazenamento' (sem onde
   guardar a marca brilharia em todas as aberturas). Os outros esperam: sem
   sessão, sem o «?» pintado, com a app escondida, com uma janela aberta (as
   boas-vindas, a apresentação do separador, as novidades, qualquer outra),
   com a gaveta aberta, com o que a apresentação diz que tapa o ecrã
   (apresentacao.js:aprEcraOcupado — o estado do servidor por ler, os
   portões, o tutorial, os modos) e com uma apresentação por abrir aqui
   (apresentacao.js:aprQueAbrir, aprOcupaOEcra). A apresentação é da nuvem:
   sem ela carregada contam só as janelas e a gaveta.
   Devolve: '' ou o motivo ('feito', 'armazenamento', 'sessao', 'botao',
   'escondida', 'janela', 'gaveta', 'apresentacao', ou o do aprEcraOcupado). */
function ajudaBrilhoPorque(){
  try{
    if(typeof localStorage==='undefined'||!localStorage)return 'armazenamento';
    if(localStorage.getItem(LS_AJUDA_BRILHO))return 'feito';
  }catch(e){return 'armazenamento'}
  if(!(typeof window!=='undefined'&&window.CW&&CW.user))return 'sessao';
  const b=document.getElementById('hdrAjuda');if(!b||!b._ajudaHtml)return 'botao';
  if(document.hidden)return 'escondida';
  if(typeof modalStack!=='undefined'&&modalStack.length)return 'janela';
  const cl=document.body&&document.body.classList;
  if(cl&&cl.contains('open'))return 'gaveta';
  try{
    const p=typeof aprEcraOcupado==='function'?aprEcraOcupado():'';if(p)return p;
    if((typeof aprQueAbrir==='function'&&aprQueAbrir())||(typeof aprOcupaOEcra==='function'&&aprOcupaOEcra()))return 'apresentacao';
  }catch(e){return 'apresentacao'}
  return '';
}
/* Acende o brilho do «?», se ele puder brilhar agora (ajudaBrilhoPorque).
   Grava primeiro a marca do aparelho e só depois põe a classe: uma marca que
   não grava (o armazenamento cheio ou fechado) não brilha, senão brilharia
   em todas as aberturas.
   Devolve: true se acendeu; false se não. */
function ajudaBrilhoTentar(){
  if(ajudaBrilhoPorque())return false;
  _ajudaBrilhoFim=true;
  try{localStorage.setItem(LS_AJUDA_BRILHO,'1')}catch(e){return false}
  document.getElementById('hdrAjuda').classList.add('brilha');
  return true;
}
/* Apaga o brilho do «?» (o toque nele, abrirAjuda), larga a vigia e marca o
   aparelho: quem tocou no «?» antes de ele brilhar já o encontrou, e o
   brilho depois era ruído.
   Devolve: nada. */
function ajudaBrilhoApagar(){
  if(_ajudaBrilhoTempo){clearTimeout(_ajudaBrilhoTempo);_ajudaBrilhoTempo=null}
  _ajudaBrilhoFim=true;_ajudaBrilhoLivre=0;
  try{localStorage.setItem(LS_AJUDA_BRILHO,'1')}catch(e){}
  const b=typeof document!=='undefined'&&document.getElementById('hdrAjuda');
  if(b&&b.classList)b.classList.remove('brilha');
}
/* Arma a vigia do brilho, a cada pintura do «?» (pintarBotaoAjuda): dá-lhe
   as olhadelas todas outra vez e, se não estiver já armada, agenda a
   próxima (ajudaBrilhoArmar). Acabado o brilho — ou já feito neste
   aparelho, ou sem onde o guardar —, não faz nada.
   Devolve: nada. */
function ajudaBrilhoVigiar(){
  if(_ajudaBrilhoFim)return;
  const p=ajudaBrilhoPorque();
  if(p==='feito'||p==='armazenamento'){_ajudaBrilhoFim=true;return}
  _ajudaBrilhoVoltas=0;
  if(!_ajudaBrilhoTempo)ajudaBrilhoArmar();
}
/* Agenda a próxima olhadela da vigia (ajudaBrilhoPasso), daqui a
   AJUDA_BRILHO_PASSO. O temporizador não prende o processo do Node (os
   testes correm a app com os temporizadores verdadeiros).
   Devolve: nada. */
function ajudaBrilhoArmar(){
  _ajudaBrilhoTempo=setTimeout(ajudaBrilhoPasso,AJUDA_BRILHO_PASSO);
  try{if(_ajudaBrilhoTempo&&typeof _ajudaBrilhoTempo.unref==='function')_ajudaBrilhoTempo.unref()}catch(e){}
}
/* Uma olhadela da vigia. O brilho só entra com o ecrã livre em DUAS
   olhadelas seguidas: entre o fecho de uma janela e a abertura da seguinte
   (as novidades abrem 80ms depois de a apresentação fechar,
   apresentacao.js:aprDarAVezAsNovidades; a apresentação do separador
   250ms depois da pintura, apresentacao.js:aprAgendar) o ecrã parece livre
   por um instante, e um brilho por baixo de uma janela não se via. Para de
   vez com 'feito' ou 'armazenamento'; sem sessão, ou acabadas as
   olhadelas, espera pela próxima pintura (a sessão que chega passa pelo
   buildNav).
   Devolve: nada. */
function ajudaBrilhoPasso(){
  _ajudaBrilhoTempo=null;
  const p=ajudaBrilhoPorque();
  if(p==='feito'||p==='armazenamento'){_ajudaBrilhoFim=true;return}
  if(p==='sessao'){_ajudaBrilhoLivre=0;return}
  if(p)_ajudaBrilhoLivre=0;
  else if(++_ajudaBrilhoLivre>=2&&ajudaBrilhoTentar())return;
  if(++_ajudaBrilhoVoltas<AJUDA_BRILHO_VOLTAS)ajudaBrilhoArmar();
}
/* Os separadores de uma área, no topo do ecrã do telemóvel (o canvas, M-Casas
   e M-Movimentos): Imóveis/Grupos/Contratos/Pessoas/Visitas,
   Movimentos/Planeados/Créditos e Avaliação/Projeções/IRS, num
   segmentado — com o crachá do separador
   na aba, quando o serviço dele registou um (o dos Grupos: os pedidos para
   entrar nos meus grupos partilhados). No computador escondem-se
   (estilos.css:.abas-area) — lá a barra lateral mostra as portas todas. E nas
   Pessoas, em todos os ecrãs, o segundo segmentado: Inquilinos, Proprietários
   ou Colaboradores, com quantos há de cada (contagemDePessoas). Uma área com
   uma porta só à vista (um cargo, um serviço desligado) não escreve
   separadores, e as Pessoas com um só à vista não escrevem o segmentado.
   Devolve: o HTML (string), ou '' fora das áreas. */
function abasDaArea(){
  const fora=typeof separadoresEscondidos==='function'?separadoresEscondidos():[];
  const area=areaComSeparadores(fora);let html='';
  /* <a> sem href, como os da barra: o role="link" é o que os anuncia */
  if(area){
    const ids=AREAS[area].ids.filter(id=>portaVisivel(id,fora));
    html+=`<nav class="segm abas-area" aria-label="${AREAS[area].label}">${ids.map(id=>{
      const on=portaAtiva(id),c=id==='pessoas'||typeof crachaDe!=='function'?null:crachaDe(id);
      return `<a ${on?'class="on" aria-current="page" ':''}role="link" tabindex="0" data-toca="ecra" data-click="go('${jsq(destinoDe(id,fora))}')">${rotuloDaPorta(id).label}${c&&c.n?' <span class="n">'+c.n+'</span>':''}</a>`}).join('')}</nav>`;
  }
  if(PESSOAS.indexOf(tab)>-1){
    const ps=PESSOAS.filter(id=>fora.indexOf(id)<0);
    if(ps.length>1)html+=`<nav class="segm abas-pessoas" aria-label="Tipo de pessoa">${ps.map(id=>{
      const on=id===tab,n=contagemDePessoas(id);
      return `<a ${on?'class="on" aria-current="page" ':''}role="link" tabindex="0" data-toca="ecra" data-click="go('${jsq(id)}')">${rotuloDaPorta(id).label}${n==null?'':' <span class="n">'+n+'</span>'}</a>`}).join('')}</nav>`;
  }
  return html?`<div class="abas">${html}</div>`:'';
}
/* ---- as abas da área, paradas por cima do carrossel ----
   As abas da área (o .segm.abas-area do abasDaArea) não são do conteúdo de
   um separador: são a fila por onde ele corre. Por isso vivem FORA do #view,
   na casa delas (index.html:#abasArea), e quando o painel desliza — com o
   dedo (sepArrastoMove) ou na fita (continuidade.js:deslizarPainel) — ficam
   no mesmo píxel. Quem pinta continua a escrevê-las à cabeça da vista
   (vistas.js:render, vistas.js:refrescarListasVivas,
   lista-movimentos.js:refrescarMovimentos fazem html=abasDaArea()+…), e o
   abasAssentar tira-as de lá e acerta a casa: a mesma fila fica o MESMO nó,
   e só troca o aceso, os números e os destinos — o foco do teclado fica onde
   estava, e o realce (o .segm-polegar, como o do imovel.js:imvSegmentado)
   desliza da aba de onde se sai para a de destino. As Pessoas
   (Inquilinos/Proprietários/Colaboradores, .abas-pessoas) são do conteúdo
   das Pessoas e ficam no #view, a correr com ele. */
/* Tira as abas da área da cabeça de uma vista acabada de pintar. A moldura
   .abas fica, mesmo vazia: no computador, onde as abas nunca se viram, era
   ela que dava os 14px por cima do conteúdo, e lá fica tudo como estava; no
   telemóvel, vazia, a folha esconde-a (o espaço é o da casa das abas).
   Recebe: raiz — o contentor da vista (o #view, ou o vizinho do carrossel).
   Devolve: o <nav> tirado, ou null quando a vista não as tem. */
function abasTirarDaVista(raiz){
  if(!raiz||typeof raiz.querySelector!=='function')return null;
  const m=raiz.querySelector(':scope>.abas'),n=m&&m.querySelector(':scope>.abas-area');
  if(!n)return null;
  n.remove();
  return n;
}
/* As ligações de uma fila de abas, pela ordem (sem o polegar).
   Recebe: nav — o .segm.abas-area.
   Devolve: array de <a>. */
function abasLigacoes(nav){
  return nav&&typeof nav.querySelectorAll==='function'?[].slice.call(nav.querySelectorAll(':scope>a')):[];
}
/* A posição da aba acesa na fila.
   Recebe: nav — o .segm.abas-area.
   Devolve: o índice (0, 1, …), ou -1 sem aba acesa. */
function abasIndice(nav){
  return abasLigacoes(nav).findIndex(a=>a.classList.contains('on'));
}
/* Leva a fila nova para a casa das abas, ou acerta a que lá está. Corre a
   seguir a cada pintura do #view (vistas.js:render, refrescarListasVivas) e,
   para quem pinta por outra via (lista-movimentos.js:refrescarMovimentos),
   pelo observador do abasVigiar. Uma fila com a mesma área e o mesmo número
   de abas é a mesma fila: fica o nó vivo e copiam-se as diferenças
   (abasCopiar). Outra área, ou outras abas à vista, troca a fila inteira —
   aí não há realce a deslizar, porque não há de onde. Fora de uma área com
   separadores a casa esvazia-se (e o :empty esconde-a).
   Pinta também o «?» da Ajuda do cabeçalho (pintarBotaoAjuda), que acende
   com a Ajuda aberta: o voltar do sistema sai dela só com um render, sem
   passar pelo buildNav — menos na pintura à parte do vizinho do carrossel.
   Devolve: nada — mexe na casa das abas (#abasArea) e no «?». */
function abasAssentar(){
  if(!(typeof _pintarAParte!=='undefined'&&_pintarAParte))pintarBotaoAjuda();
  const v=view(),casa=document.getElementById('abasArea');
  if(!v||!casa||typeof casa.replaceChildren!=='function')return;
  const novo=abasTirarDaVista(v),vivo=casa.firstElementChild||null;
  // o vizinho que o carrossel pinta à parte (vistas.js:pintarVistaAParte) não é a área de agora
  if(typeof _pintarAParte!=='undefined'&&_pintarAParte)return;
  if(!novo){if(vivo&&!areaComSeparadores())casa.replaceChildren();return}
  let nav=novo;
  if(vivo&&vivo.getAttribute('aria-label')===novo.getAttribute('aria-label')&&
     abasLigacoes(vivo).length===abasLigacoes(novo).length){abasCopiar(novo,vivo);nav=vivo}
  else{
    novo.classList.add('desliza','n'+abasLigacoes(novo).length);
    novo.insertAdjacentHTML('afterbegin','<span class="segm-polegar" aria-hidden="true"></span>');
    casa.replaceChildren(novo);
    casa.scrollLeft=0;             // a fila de outra área começa no princípio, não onde a outra rolou
  }
  const i=abasIndice(nav);
  abasApertar(nav);
  abasPolegarEm(nav,i,true);
  abasVigiarMedidas(nav);
  abasAVista(nav,i,nav===vivo);
}
/* Copia para as abas vivas o que mudou nas acabadas de escrever: o aceso
   (class e aria-current), o destino (o data-click das Pessoas muda com o
   último tipo visto) e o rótulo com o número. O que já é igual não se toca.
   Recebe: de — o <nav> novo; para — o <nav> vivo, com o mesmo número de abas.
   Devolve: nada. */
function abasCopiar(de,para){
  const novas=abasLigacoes(de);
  abasLigacoes(para).forEach((a,i)=>{
    const b=novas[i];if(!b||a.outerHTML===b.outerHTML)return;
    [].slice.call(a.attributes).forEach(x=>{if(!b.hasAttribute(x.name))a.removeAttribute(x.name)});
    [].slice.call(b.attributes).forEach(x=>{if(a.getAttribute(x.name)!==x.value)a.setAttribute(x.name,x.value)});
    if(a.innerHTML!==b.innerHTML)a.innerHTML=b.innerHTML;
  });
}
/* Onde está uma aba dentro da fila, para o realce a cobrir: as abas têm a
   largura do seu texto, e cada uma mede-se.
   Recebe: a — o <a> da aba (o .segm.abas-area é o offsetParent dele).
   Devolve: {x, w} — a esquerda e a largura, em px (0 sem medida). */
function abasMedida(a){
  return {x:a&&Number(a.offsetLeft)||0,w:a&&Number(a.offsetWidth)||0};
}
/* Põe o realce numa aba, ou a meio caminho entre duas. A posição e a largura
   são as da aba medida (abasMedida), escritas no próprio realce (--pol-x e
   --pol-w, estilos.css, a secção «deslizar entre separadores»), e a transição
   leva-o lá. A meio de um arrasto o dedo interpola as duas entre a aba de
   baixo e a de cima. Assente, a classe i0…i4 diz em que aba está (e fora,
   sem nenhuma acesa).
   Recebe: nav — o .segm.abas-area; p — a posição (0 na primeira aba; 1.4 é
   40% do caminho entre a segunda e a terceira); assente — true para a
   pousar na aba p.
   Devolve: nada. */
function abasPolegarEm(nav,p,assente){
  const pol=nav&&typeof nav.querySelector==='function'&&nav.querySelector(':scope>.segm-polegar');
  if(!pol)return;
  const as=abasLigacoes(nav);
  if(assente)pol.className='segm-polegar'+(p>-1?' i'+p:' fora');
  if(!(p>-1)||!as.length)return;
  const q=Math.min(Math.max(p,0),as.length-1),i=Math.floor(q),f=q-i;
  const a=abasMedida(as[i]),b=abasMedida(as[Math.min(i+1,as.length-1)]);
  const x=a.x+(b.x-a.x)*f,w=a.w+(b.w-a.w)*f;
  pol.style.setProperty('--pol-x',Math.round(x*100)/100+'px');
  pol.style.setProperty('--pol-w',Math.round(w*100)/100+'px');
}
/* Aperta a fila só quando ela não cabe: com a letra e o enchimento de
   sempre, as cinco das Casas cabem aos 375px mas não com um número numa aba,
   nem num ecrã mais estreito. Apertada (estilos.css:.abas-area.aperta), a
   letra baixa um ponto e o enchimento fica mais curto; se nem assim couber,
   a casa rola de lado.
   Recebe: nav — o .segm.abas-area na casa das abas.
   Devolve: nada — põe ou tira a classe aperta. */
function abasApertar(nav){
  const casa=nav&&nav.parentNode;
  if(!casa||typeof casa.scrollWidth!=='number'||!nav.classList)return;
  nav.classList.remove('aperta');
  if(casa.scrollWidth>casa.clientWidth+1)nav.classList.add('aperta');
}
/* Volta a medir o realce quando a fila muda de tamanho sem uma pintura nova:
   a fonte que chega depois, o ecrã que roda, o número que aparece numa aba.
   A meio de um arrasto (.arrasta) quem manda é o dedo.
   Recebe: nav — o .segm.abas-area acabado de pôr na casa.
   Devolve: nada. */
function abasVigiarMedidas(nav){
  if(typeof ResizeObserver!=='function'||!nav||nav._medidas)return;
  const o=new ResizeObserver(()=>{if(!nav.classList.contains('arrasta')){abasApertar(nav);abasPolegarEm(nav,abasIndice(nav),true)}});
  o.observe(nav);abasLigacoes(nav).forEach(a=>o.observe(a));
  nav._medidas=o;
}
/* Quando as abas não cabem (estilos.css:#abasArea rola de lado), traz uma
   delas à vista, com 16px de folga, sem mexer nas que já se veem.
   Recebe: nav — o .segm.abas-area; i — a aba; suave — true para rolar com
   movimento (nunca sem movimento pedido).
   Devolve: nada. */
function abasAVista(nav,i,suave){
  const casa=nav&&nav.parentNode,a=abasLigacoes(nav)[i];
  if(!a||!casa||!(casa.scrollWidth>casa.clientWidth+1)||typeof casa.scrollBy!=='function')return;
  const c=casa.getBoundingClientRect(),r=a.getBoundingClientRect(),folga=16;
  const d=r.left<c.left+folga?r.left-c.left-folga:r.right>c.right-folga?r.right-c.right+folga:0;
  if(d)casa.scrollBy({left:d,behavior:suave&&!semMovimento()?'smooth':'auto'});
}
/* Vigia o #view: quem o repinta por outra via que não o render (a pesquisa
   dos Movimentos, lista-movimentos.js:refrescarMovimentos) escreve lá as
   abas de novo, e o observador leva-as para a casa delas antes de o browser
   pintar (corre numa microtarefa). Corre uma vez, ao carregar.
   Devolve: nada. */
function abasVigiar(){
  const v=view();
  if(!v||typeof MutationObserver!=='function'||typeof v.nodeType!=='number')return;
  new MutationObserver(abasAssentar).observe(v,{childList:true});
}
abasVigiar();
/* Quantos há de cada tipo de pessoa, para o segmentado das Pessoas: as
   fichas dos inquilinos e dos proprietários, que estão na base; e quem
   colabora nos meus imóveis, que só a nuvem sabe
   (cloud/colaboradores.js:contarColaboradores — cada pessoa uma vez, mesmo
   com dois cargos). Antes de o servidor responder não há número: um «0»
   ali era afirmar o que ainda não se sabe.
   Recebe: id — 'tenants', 'owners' ou 'colaboradores'.
   Devolve: o número, ou null quando não se sabe. */
function contagemDePessoas(id){
  if(id==='colaboradores')return typeof contarColaboradores==='function'?contarColaboradores():null;
  if(id==='tenants')return (db.tenants||[]).length;
  /* os da lista: as contas com quem partilho (pessoas.js, dos Proprietários) */
  return typeof donosComPartilha==='function'?donosComPartilha().length:(db.owners||[]).length;
}
/* o rótulo do botão da ação do ecrã no cabeçalho, pela ação */
const ROTULO_ACAO={movimento:'Novo movimento',imovel:'Novo imóvel',contrato:'Novo contrato',inquilino:'Novo inquilino',
  visita:'Marcar visita',planeado:'Novo movimento recorrente',hipoteca:'Nova hipoteca'};
/* As ações secundárias do cabeçalho do computador, por separador: só as que o
   canvas desenha no cabeçalho e que a app já tem. Hoje é uma — o «Exportar
   folha de cálculo» dos Movimentos (D-Movimentos), a mesma exportação das Definições →
   Dados (copias.js:movimentosXlsx, só com o que é meu: definicoes.js:exportarSoMeu).
   As da Avaliação e do IRS (partilhar, exportar) já estão na barra do topo
   dessas vistas, logo por baixo do cabeçalho, e não se repetem aqui. */
const ACAO_SECUNDARIA={transactions:{rotulo:'Exportar folha de cálculo',act:'exportarSoMeu(movimentosXlsx)',toca:'nada',quando:()=>(db.transactions||[]).length>0}};
/* A ação principal do ecrã, no cabeçalho do computador (o canvas: «Novo
   movimento» na Visão geral, «Novo contrato» nos Contratos), na ponta direita
   (index.html:#hdrAcao, a seguir ao sino e aos filtros). É a mesma da folha
   «Criar» que fica em primeiro (acessos.js:acaoNaturalDoEcra), só quando esta
   pessoa a pode fazer — nos Grupos, «Novo grupo de <o tipo à vista>», que o
   render repinta quando o tipo muda; no telemóvel esconde-se, porque o + da
   barra de baixo já a põe em primeiro. Pinta também a secundária
   (ACAO_SECUNDARIA), à esquerda da principal.
   Devolve: nada — pinta os botões #hdrAcao e #hdrSec (vazios escondem-se, pelo :empty). */
function pintarAcaoDoCabecalho(){
  const s=document.getElementById('hdrSec'),sec=ACAO_SECUNDARIA[tab];
  if(s){
    if(sec&&sec.quando()){s.textContent=sec.rotulo;s.setAttribute('data-click',sec.act);s.setAttribute('data-toca',sec.toca)}
    else{s.innerHTML='';s.removeAttribute('data-click')}
  }
  const b=document.getElementById('hdrAcao');if(!b)return;
  const a=acaoNaturalDoEcra(tab);
  if(!a||(tab==='settings')){b.innerHTML='';b.removeAttribute('data-click');return}
  b.innerHTML=ic('plus',18)+'<span>'+(ROTULO_ACAO[a.id]||a.label)+'</span>';
  b.setAttribute('data-click',a.act);
}
/* A área com separadores onde o separador atual vive: Casas, Dinheiro ou
   Análise, quando mostram mais do que uma porta (abasDaArea escreve-as no
   topo). Uma área com uma porta só à vista (um cargo, um serviço desligado
   — a Declaração desligada deixa a Análise com duas) não conta: lá o
   separador é o ecrã inteiro.
   Recebe: fora (opcional) — os ids escondidos (separadoresEscondidos); sem ele pergunta.
   Devolve: 'casas', 'dinheiro', 'analise', ou ''. */
function areaComSeparadores(fora){
  const f=fora||(typeof separadoresEscondidos==='function'?separadoresEscondidos():[]);
  const area=areaDe(tab);
  return area&&AREAS[area].ids.filter(id=>portaVisivel(id,f)).length>1?area:'';
}
/* O título do cabeçalho. Numa área com separadores (Casas, Dinheiro,
   Análise) leva os dois nomes, cada um no seu <span>: o do separador, que o
   computador mostra (a barra lateral não diz em que área se está), e o da
   área, que o telemóvel mostra (o canvas: M-Casas e M-Movimentos — os
   separadores logo por baixo já dizem onde se está). Quem escolhe é a CSS
   (estilos.css:#pageTitle .tit-area), e não uma medida no render: assim
   acompanha uma rotação ou um redimensionar sem repintar.
   Recebe: meta — o separador ou a subpágina das Definições ({label}).
   Devolve: o HTML do título (string). */
function tituloDoEcraHtml(meta){
  const area=tab==='settings'?'':areaComSeparadores();
  if(!area)return esc(meta.label);
  return '<span class="tit-sep">'+esc(meta.label)+'</span><span class="tit-area">'+esc(AREAS[area].label)+'</span>';
}
/* O subtítulo do cabeçalho — no computador por baixo do nome do separador,
   no telemóvel por baixo do nome da área, numa linha (estilos.css: header.top
   .sub; o KAN-22): o do separador (TABS.sub) ou
   o da subpágina das Definições; na Visão geral, com movimentos, o período
   dos indicadores (o canvas, Main: «Ano de 2026 · até hoje, 17/10/2026») —
   os indicadores somam o ano corrente inteiro (metricas.js:metrics), por
   isso, havendo movimentos deste ano com data depois de hoje, diz até onde
   eles vão em vez de «até hoje». Nos Colaboradores, quantas pessoas
   colaboram e quantos convites esperam (cloud/colaboradores.js:resumoDosColaboradores),
   o que dizia a linha das Definições antes de eles passarem para as Pessoas.
   Nos Contratos, o estado deles (lista-contratos.js:resumoDosContratos:
   «4 em vigor · 1 a acabar»), ou a descrição quando não há nenhum vivo.
   Recebe: meta — o separador ou a subpágina ({sub}).
   Devolve: o texto (string). */
function subtituloDoEcra(meta){
  if(tab==='colaboradores')return typeof resumoDosColaboradores==='function'?resumoDosColaboradores():meta.sub;
  if(tab==='contracts')return (typeof resumoDosContratos==='function'&&resumoDosContratos())||meta.sub;
  if(tab!=='dashboard'||!(db.transactions||[]).length)return meta.sub;
  const hoje=today(),ano=String(YEAR);
  const ultimo=db.transactions.reduce((m,t)=>{const d=String(t.date||'');return d.indexOf(ano)===0&&d>m?d:m},'');
  return 'Ano de '+ano+' · '+(ultimo>hoje?'com movimentos até '+dPT(ultimo):'até hoje, '+dPT(hoje));
}
/* Abre a gaveta de navegação: fecha primeiro os painéis de filtros, arma o
   histórico (o voltar do sistema fecha-a) e trava o scroll do fundo. Antes
   de o vistas.js correr não há o lockPage que trava o fundo (um toque no
   arranque, que o eventos.js:gestoAntesDoArranque já engole): não abre.
   Devolve: nada — abre a gaveta e passa o foco para dentro dela. */
function openDrawer(){if(document.body.classList.contains('open')||typeof lockPage!=='function')return;
  /* Sem gaveta não há nada para abrir. Acima de 900px o aside é uma coluna do
     ecrã, e o body.open não lhe mexe — mas o lockPage tranca a página na
     mesma. Dava um toque que não fazia nada e deixava o ecrã preso.
     Pergunta-se ao próprio elemento, e não à largura, para não haver dois
     sítios a saber onde é o corte. */
  const gav=document.querySelector('aside');
  if(gav&&typeof getComputedStyle==='function'){
    const pos=(getComputedStyle(gav)||{}).position;
    if(pos&&pos!=='fixed')return;
  }
  closeFilterPanels();document.body.classList.add('open');pushHist();lockPage();
  const b=document.querySelector('.burger');if(b)b.setAttribute('aria-expanded','true');
  /* o foco entra na gaveta: sem isto, o teclado continuava atrás do véu. No
     primeiro sítio que se alcança — um item solto, o título de uma secção ou
     um item de uma secção aberta —, e nunca num item recolhido, que o
     visibility tira do foco e onde o focus() caía em silêncio */
  const a=document.querySelector('#nav>a,#nav .navsec-tit,#nav .navsec:not(.fechada) a');try{if(a)a.focus()}catch(e){}}
/* Abrir a gaveta fecha os painéis de filtros. É o mesmo gesto da mudança de
   separador, e vai pelo mesmo caminho (vistas.js:fecharFiltros — as listas, o
   dos movimentos e os de análise, só no estado); eram duas funções com dois
   nomes a fazer metade cada uma. Aqui só se decide se há que repintar: quando
   o deste separador estava aberto, que é o que se vê.
   Antes de o vistas.js correr (um toque no arranque, que o
   eventos.js:gestoAntesDoArranque já engole) não há painel nenhum aberto, nem
   o LFK e o fecharFiltros que os fecham: sai sem fazer nada, em vez de
   rebentar com «LFK is not defined».
   Devolve: nada — fecha os painéis e repinta quando o do separador atual estava aberto. */
function closeFilterPanels(){
  if(typeof LFK==='undefined'||typeof fecharFiltros!=='function')return;
  const a=typeof analiseDe==='function'?analiseDe(tab):null;
  const was=!!((LFK[tab]&&lf(LFK[tab])._open)||anaOpen[tab]||(a&&a.aberto&&a.aberto()));
  fecharFiltros();
  if(was){closePops();render()}
}
// Fecha a gaveta se estiver aberta e destrava o scroll do fundo. fromPop marca
// as chamadas vindas do voltar do sistema (de momento não muda o comportamento).
// Recebe: fromPop (opcional) — verdadeiro nas chamadas vindas do voltar do sistema (sem efeito de momento).
// O foco que estava lá dentro volta ao botão que a abriu: a gaveta fechada sai
// do Tab (estilos.css:aside), e o foco perdia-se.
// Devolve: nada — fecha a gaveta e destrava o scroll.
function closeDrawer(fromPop){if(!document.body.classList.contains('open'))return;document.body.classList.remove('open');lockPage();
  const b=document.querySelector('.burger');if(!b)return;
  b.setAttribute('aria-expanded','false');
  const el=document.activeElement;try{if(el&&el.closest&&el.closest('aside'))b.focus({preventScroll:true})}catch(e){}}
