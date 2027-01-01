/* ================= COMPONENTES ================= */
/* menu de escolha próprio — substitui o <select> do sistema, que destoava */
window.__sel={};
/* O que o botão «Confirmar» (ou o verbo) da janela aberta pelo confirmModal
   faz: fecha a janela e corre o cb dela. Cada confirmModal troca-o, e o botão
   chama _ok(). É um var de topo para estar na lista dos nomes da app
   (eventos.js), que fecha no arranque: um window._ok posto dentro da função
   era recusado pelas ações. */
var _ok=null;
/* O que uma opção da janela aberta pelo pickModal faz: _pick(i) entrega a
   opção i ao onPick dessa janela. Cada pickModal troca-o; var de topo pela
   mesma razão do _ok. */
var _pick=null;
/* Gera o HTML de um menu de escolha. `id` fica num input escondido, de onde
   val(id) lê o valor; `options` é [{v,label}] (ou {div:true} para uma linha
   separadora); `onchange` é o NOME de uma função global, chamada quando se
   escolhe. Regista as opções em window.__sel para o selPick as encontrar.

   O `toca` é a família das OPÇÕES (docs/design.md), e tem de vir de quem cria
   o menu: daqui não há como sabê-la. A mesma opção, com o mesmo aspeto, ora
   muda o que se vê — um filtro —, ora mexe no formulário que se está a
   preencher, ora grava. Era a última fábrica da app a montar pontos de
   interação sem saber para que servem, e a razão de 16 pontos ficarem fora das
   verificações sempre que um destes menus estava aberto.
   Recebe: id — identificador único do campo (o valor escolhido fica no input
   escondido com este id, de onde val(id) o lê); value — o valor pré-selecionado
   (comparado como string; pode vir null ou vazio); options — lista [{v,label}]
   das opções, com {div:true} no lugar de uma linha separadora; onchange
   (opcional) — a função a chamar quando se escolhe, ou o nome de uma função
   de topo da app (o selPick resolve-o pelo funcaoDaApp; um handler feito na
   hora, como o dos filtros do lfSel, vai como função); toca
   (opcional) — a família das opções: 'vista' num filtro, 'rascunho' num
   formulário, 'dados' se a escolha grava logo.
   Devolve: string de HTML do menu, pronta a inserir com innerHTML. */
function sel(id,value,options,onchange,toca){
  window.__sel[id]={options:options,onchange:onchange||''};
  const cur=options.find(o=>!o.div&&String(o.v)===String(value))||options.find(o=>!o.div)||{v:'',label:'—'};
  /* O leitor de ecrã tem de saber o que isto é: o botão abre uma lista de
     escolha (aria-haspopup, aria-expanded, que o selOpen e o closePops
     acertam), a lista é uma listbox e cada opção diz se é a escolhida. As
     setas, o Home, o End e o Escape são do selTecla. O rótulo: um <label> à
     volta do sel() rotula o botão, que é o primeiro elemento rotulável lá
     dentro (o input escondido não conta). */
  const e=esc(id);
  return `<div class="sel" id="sel_${e}">
    <input type="hidden" id="${e}" value="${esc(value==null?'':value)}">
    <button type="button" class="selbtn" id="selb_${e}" aria-haspopup="listbox" aria-expanded="false" aria-controls="pop_${e}" data-toca="camada" data-click="selOpen(event,'${jsq(id)}')"><span id="lab_${e}">${esc(cur.label)}</span>${ic('chevD',16)}</button>
    <div class="selpop" id="pop_${e}" role="listbox">
      ${options.map((o,i)=>{if(o.div)return '<div class="sdiv" aria-hidden="true"></div>';const d=selOpcaoDesenho(o,String(o.v)===String(value));
        return `<button type="button" class="${d.cls}" role="option" aria-selected="${d.sel}" data-i="${i}"${toca?` data-toca="${toca}"`:''} data-click="selPick(event,'${jsq(id)}',${i})">
        ${d.miolo}</button>`}).join('')}
    </div></div>`;
}
/* O que no desenho de uma opção de um sel() depende de ela ser a escolhida:
   a classe (com o on), o aria-selected e o miolo (o rótulo, e o visto só na
   escolhida). É o mesmo para o sel(), que monta a lista, e para o selPick,
   que o volta a aplicar a cada opção quando se escolhe. Antes, o selPick só
   mudava o aria-selected, e o on e o visto ficavam na opção que o sel()
   tinha desenhado (ticket de QA d7da7025: no tipo de produto da hipoteca, o
   visto ficava sempre no «Seguro de vida»). O selPick aplica-o ao próprio
   botão, sem o trocar por outro: o foco e os ouvintes ficam onde estavam.
   Recebe: o — a opção ({v, label}); sim — true se é a escolhida.
   Devolve: {cls, sel, miolo} — a classe do botão, o valor do aria-selected
   ('true' ou 'false') e o HTML de dentro. */
function selOpcaoDesenho(o,sim){
  return {cls:sim?'selopt on':'selopt',sel:sim?'true':'false',miolo:`<span>${esc(o.label)}</span>${sim?ic('check',16):''}`};
}
/* grupos no fim do dropdown, separados por uma linha
   Recebe: arr — as opções dos grupos (array).
   Devolve: as opções com o separador à frente; vazio sem grupos. */
const gdiv=arr=>arr.length?[{div:true}].concat(arr):[];
/* As opções de um sel() para os grupos de um tipo, com o valor 'g:ID'.
   Recebe: kind — o tipo dos grupos ('prop', 'owner'…).
   Devolve: array de {v, label}. */
const gOpts=kind=>grpsOf(kind).map(g=>({v:'g:'+g.id,label:'Grupo · '+g.name}));
/* As opções do filtro «Imóvel» de uma lista (Contratos, Planeados, Créditos):
   «Todos os imóveis», os imóveis um a um, a linha e os grupos de imóveis
   (gOpts('prop'), valor 'g:ID') que tenham coisas nessa lista — um grupo sem
   contratos não aparece nos Contratos. O grupo escolhido fica, mesmo que já
   não tenha, como o imóvel escolhido nas listas.
   Recebe: ps — os imóveis a mostrar (array); atual (opcional) — o valor
   escolhido no filtro; temCoisas (opcional) — função (grupo) → true quando o
   grupo tem coisas na lista; sem ela, entra o grupo com um dos imóveis de ps.
   Devolve: array de {v, label} para o sel(). */
function imoveisEGruposOpts(ps,atual,temCoisas){
  const ids=new Set((ps||[]).map(p=>p.id));
  const tem=temCoisas||(g=>(g.ids||[]).some(id=>ids.has(id)));
  const gs=gOpts('prop').filter(o=>{const g=grp(o.v.slice(2));return o.v===atual||(!!g&&tem(g))});
  return [{v:'',label:'Todos os imóveis'}].concat((ps||[]).map(p=>({v:p.id,label:p.name}))).concat(gdiv(gs));
}
/* fecha os menus abertos, excepto os que contêm "keep" (um menu de escolha dentro do menu de filtros
   não pode fechar o menu que o contém)
   Recebe: keep (opcional) — um elemento do DOM; os menus que o contenham ficam abertos.
   Devolve: nada — tira a classe .on aos menus abertos (e acerta o aria-expanded dos sel() e dos ⋯). */
function closePops(keep){
  const list=document.querySelectorAll('.selpop.on,.menupop.on');
  [].slice.call(list).forEach(x=>{
    if(keep&&x.contains(keep))return;
    x.classList.remove('on');
    if(x.id&&x.id.indexOf('pop_')===0)selAberto(x.id.slice(4),false);   // o botão do sel() diz que fechou
    else if(x.classList.contains('menupop'))menuExpandido(x,false);      // e o do ⋯ também
  });
}
/* Onde cabe um menu que abre a partir de um botão.

   Decisão separada da medição de propósito: é geometria pura, e é a parte
   que se pode testar sem um browser. Devolve o lado e, quando não couber
   inteiro, a altura a que tem de encolher.

   `quer` é a altura que o menu já tem com o tecto do CSS aplicado. Só se
   encolhe, nunca se cresce: deixar um menu de 16 categorias crescer até ao
   espaço disponível dava-lhe 488px e tomava conta do ecrã.

   Recebe: botao — o retângulo do botão ({top,bottom} em px do ecrã, tipicamente
   um getBoundingClientRect()); limite — {top,bottom} do espaço utilizável;
   quer — a altura (px) que o menu tem com o tecto do CSS aplicado; folga
   (opcional) — margem em px a deixar nas pontas (10 por omissão).
   Devolve: objeto {lado,maxHeight} — lado é 'cima' ou 'baixo'; maxHeight é a
   altura (px, nunca abaixo de 60) a que o menu tem de encolher, ou null quando
   cabe inteiro. */
function posicaoPop(botao, limite, quer, folga){
  folga = folga == null ? 10 : folga;
  const abaixo = limite.bottom - botao.bottom - folga;
  const acima = botao.top - limite.top - folga;
  /* só se vira para cima se lá couber melhor: um menu virado para cima que
     também não cabe é mais confuso do que um virado para baixo */
  const paraCima = quer > abaixo && acima > abaixo;
  const espaco = paraCima ? acima : abaixo;
  return {
    lado: paraCima ? 'cima' : 'baixo',
    /* nunca abaixo de 60px: um menu de dois pixeis não é um menu, e a essa
       altura é melhor deixar transbordar do que fingir que cabe */
    maxHeight: quer > espaco ? Math.max(60, Math.floor(espaco)) : null,
  };
}

/* Onde fica, na horizontal, um menu que o CSS encostou a um lado do botão.

   O .menupop encosta-se à direita do botão (right:0) e cresce para a
   esquerda: num botão do lado esquerdo do ecrã saía por lá fora — medido no
   «Mover» da janela de um Erro sem ticket (KAN-121), que fica sozinho à
   esquerda do rodapé: o menu de 200px começava em -30px a 384 e em -42px a
   360. Quando não cabe onde o CSS o pôs, encosta-se ao outro lado do botão
   (alinhado à esquerda dele); se nem assim couber, fica dentro do limite,
   o mais perto possível de onde estava. Um menu mais largo do que o limite
   começa na ponta da esquerda (ler o princípio das opções vale mais).

   Recebe: botao — {left,right} do botão em px do ecrã; limite — {left,right}
   do espaço utilizável; largura — a do menu (px, sem transform); esq — onde o
   CSS pôs a esquerda do menu (px do ecrã); folga (opcional) — margem a deixar
   nas pontas (10 por omissão).
   Devolve: a esquerda nova (px do ecrã), ou null quando já cabe onde está. */
function encostoPop(botao, limite, largura, esq, folga){
  folga = folga == null ? 10 : folga;
  const min = limite.left + folga, max = limite.right - folga - largura;
  const cabe = (x) => x >= min - 0.5 && x <= max + 0.5;
  if(cabe(esq))return null;
  /* os dois encostos ao botão: à direita dele (o do CSS) e à esquerda */
  for(const x of [botao.right - largura, botao.left])if(cabe(x))return x;
  return max < min ? min : Math.min(Math.max(esq, min), max);
}

/* Mede o que rodeia o menu e aplica o que o posicaoPop decidir.

   Sem isto, um menu perto do fundo abria para baixo e ficava cortado pelo
   corpo do modal — medido: 70% de um dropdown de 16 categorias fora de
   vista, sem qualquer sinal de que faltava ali alguma coisa. O limite é o
   primeiro antepassado que corta (o corpo do modal, normalmente), ou o ecrã
   quando não há nenhum.

   Os menus dentro dos painéis de filtro têm tratamento próprio em
   cloud/filtros.js, que os solta para position:fixed — esses não passam por
   aqui com o mesmo efeito, e não há conflito porque esse corre depois.

   Recebe: p — o elemento do menu (.selpop ou .menupop) a posicionar; com null
   não faz nada.
   Devolve: nada — escreve top/bottom/maxHeight nos estilos inline do menu. */
function ajustarPop(p){
  if(!p)return;
  const btn=p.parentNode.querySelector('.selbtn,.iconbtn')||p.previousElementSibling;
  if(!btn)return;
  /* repor antes de medir: uma medição feita sobre o ajuste anterior herda-o
     (o encosto de lado só se desfaz quando foi este a pô-lo: o data-encosto) */
  p.style.top='';p.style.bottom='';p.style.maxHeight='';
  if(typeof p.hasAttribute==='function'&&p.hasAttribute('data-encosto')){p.style.left='';p.style.right='';p.style.width='';p.style.transformOrigin='';p.removeAttribute('data-encosto');}
  /* O espaço é o que TODOS os antepassados que cortam deixam ver, e não só o
     primeiro: um grupo de formulário que corta (o .sect de cantos redondos)
     pode estar meio rolado para fora do corpo do modal, e medir só por ele
     abria o menu para cima por cima do corpo (6px cortados no telemóvel
     deitado). */
  let limite={top:0,bottom:window.innerHeight,left:0,right:window.innerWidth};
  for(let a=p.parentElement;a&&a!==document.body;a=a.parentElement){
    const cs=getComputedStyle(a);
    if(/hidden|auto|scroll/.test(cs.overflow+cs.overflowX+cs.overflowY)){
      const r=a.getBoundingClientRect();
      limite={top:Math.max(limite.top,r.top),bottom:Math.min(limite.bottom,r.bottom),
        left:Math.max(limite.left,r.left),right:Math.min(limite.right,r.right)};
    }
  }
  /* offsetHeight e não getBoundingClientRect().height: o menu entra com um
     scale(.96) (index.html:.selpop.on) e o rect vem afetado pelo transform —
     media-se 4% a menos e a decisão de virar para cima saía errada à tangente.
     O offsetHeight é a caixa de maquetização, que o transform não toca. */
  const rb=btn.getBoundingClientRect();
  const d=posicaoPop(rb,limite,p.offsetHeight);
  if(d.lado==='cima'){p.style.top='auto';p.style.bottom='calc(100% + 5px)';}
  if(d.maxHeight)p.style.maxHeight=d.maxHeight+'px';
  /* Na horizontal, pelo mesmo princípio (encostoPop). A esquerda vem do
     offsetLeft (sem o scale da entrada) somado à caixa do pai posicionado;
     um menu solto em position:fixed (o popAnchor dos filtros) não tem
     offsetParent e fica com o que esse lhe der. */
  const op=p.offsetParent;
  if(!op)return;
  const ro=op.getBoundingClientRect(),base=ro.left+op.clientLeft-op.scrollLeft;
  const w=p.offsetWidth,esq=base+p.offsetLeft;
  const x=encostoPop(rb,limite,w,esq);
  if(x==null)return;
  p.setAttribute('data-encosto','');
  /* a largura fica presa: um .selpop com left e right a 0 tirava-a dos dois */
  p.style.width=w+'px';p.style.right='auto';p.style.left=Math.round(x-base)+'px';
  /* a entrada cresce a partir do botão, e não do canto onde o CSS a pôs */
  p.style.transformOrigin=Math.round(Math.min(Math.max(rb.left+rb.width/2-x,0),w))+'px '+(d.lado==='cima'?'bottom':'top');
}

// Abre o dropdown de um sel() — ou fecha-o, se já estava aberto. Fecha os
// outros menus primeiro e deixa o ajustarPop virá-lo ou encolhê-lo para caber.
// Aberto pelo teclado (o Enter e o espaço num botão chegam como um clique com
// detail 0), o foco entra logo na opção escolhida.
// Recebe: e — o evento do clique (trava-lhe a propagação; pode vir null); id — o id dado ao sel().
// Devolve: nada — alterna a classe .on do dropdown e o aria-expanded do botão.
function selOpen(e,id){
  if(e)e.stopPropagation();
  const p=document.getElementById('pop_'+id),was=p&&p.classList.contains('on');
  closePops(p?p.parentNode:null);
  if(p&&!was){p.classList.add('on');ajustarPop(p);selAberto(id,true);if(e&&e.detail===0)selFocarEscolhida(p);}
}
/* O botão de um sel() diz se a lista dele está aberta (aria-expanded).
   Recebe: id — o id dado ao sel(); aberto — true se a lista ficou aberta.
   Devolve: nada — escreve o aria-expanded no botão selb_<id>, se existir. */
function selAberto(id,aberto){const b=document.getElementById('selb_'+id);if(b)b.setAttribute('aria-expanded',aberto?'true':'false')}
/* Leva o foco à opção escolhida de uma lista aberta (à primeira, se nenhuma o está).
   Recebe: pop — o elemento .selpop.
   Devolve: nada — foca uma das opções. */
function selFocarEscolhida(pop){
  const opts=[].slice.call(pop.querySelectorAll('.selopt'));
  const o=opts.find(x=>x.getAttribute('aria-selected')==='true')||opts[0];
  /* sem deixar o foco rolar a página: o menu já foi medido e posto (ajustarPop),
     e o focus() simples rolava o corpo do modal (o scroll-padding-bottom dele)
     por baixo do menu, que ficava 6px fora do corpo. A opção vem à vista só
     dentro da caixa do próprio menu. */
  try{
    if(o){
      o.focus({preventScroll:true});
      const t=o.offsetTop,b=t+o.offsetHeight;
      if(t<pop.scrollTop)pop.scrollTop=t;
      else if(b>pop.scrollTop+pop.clientHeight)pop.scrollTop=b-pop.clientHeight;
    }
  }catch(x){}
}
/* A opção seguinte numa lista de n, para uma tecla: as setas andam uma e param
   nas pontas (uma lista de escolha não dá a volta), Home e End vão às pontas.
   Sem opção atual (-1), a seta para baixo começa na primeira e a para cima na
   última.
   Recebe: i — o índice atual (-1 sem nenhum); n — quantas opções há; tecla — o e.key.
   Devolve: o índice novo (o mesmo i para outra tecla; -1 sem opções). */
function selIndiceSeguinte(i,n,tecla){
  if(n<1)return -1;
  if(tecla==='Home')return 0;
  if(tecla==='End')return n-1;
  if(tecla==='ArrowDown')return i<0?0:Math.min(i+1,n-1);
  if(tecla==='ArrowUp')return i<0?n-1:Math.max(i-1,0);
  return i;
}
/* O teclado de um sel(), chamado pelo ouvinte de teclas do arranque antes de
   tudo o resto. No botão, as setas (e o Home e o End) abrem a lista e levam o
   foco à opção escolhida; numa opção, andam pelas outras; o Escape com a lista
   aberta fecha-a e devolve o foco ao botão — e é engolido, para não fechar
   também a janela por baixo. O Enter e o espaço são dos próprios botões.
   Um Escape que não é de uma lista aberta passa ao menuEscape: com um menu ⋯
   aberto, fecha-o, e a janela por baixo fica.
   Recebe: e — o evento keydown.
   Devolve: true se a tecla era do sel() ou de um menu ⋯ e foi tratada; false para seguir. */
function selTecla(e){
  const t=e&&e.target;if(!t||typeof t.closest!=='function')return menuEscape(e);
  const caixa=t.closest('.sel');if(!caixa)return menuEscape(e);
  const pop=caixa.querySelector('.selpop'),btn=caixa.querySelector('.selbtn');
  if(!pop||!btn||!pop.id)return menuEscape(e);
  const k=e.key,aberto=pop.classList.contains('on');
  if(k==='Escape'){
    // a lista do sel() fechada: o Escape pode ser de um menu ⋯ aberto à volta dela
    if(!aberto)return menuEscape(e);
    if(e.preventDefault)e.preventDefault();
    closePops();try{btn.focus()}catch(x){}
    return true;
  }
  if(['ArrowDown','ArrowUp','Home','End'].indexOf(k)<0)return false;
  if(e.preventDefault)e.preventDefault();   // as setas num botão rolavam a página
  if(t===btn||!aberto){
    if(!aberto)selOpen(null,pop.id.slice(4));
    selFocarEscolhida(pop);
    return true;
  }
  const opts=[].slice.call(pop.querySelectorAll('.selopt'));
  const o=opts[selIndiceSeguinte(opts.indexOf(t),opts.length,k)];
  try{if(o)o.focus()}catch(x){}
  return true;
}
/* Escolha de uma opção: escreve o valor no input escondido, troca o rótulo do
   botão, redesenha as opções como o sel() as desenharia com o valor novo (o
   on, o aria-selected e o visto só na escolhida: selOpcaoDesenho), fecha o
   menu e chama o onchange registado (pelo nome, em window) — é por aí que os
   formulários reagem à mudança. Escolhida pelo teclado, o foco volta ao botão.

   O clique na opção acaba aqui: além de não subir (stopPropagation), não tem
   ação por omissão (preventDefault). Quase todos os sel() vivem dentro de um
   <label> (o rótulo do campo), e o label passa o clique ao botão do sel(),
   que é o controlo dele, sempre que o clique não vem de um botão de dentro.
   O Chromium de antes da correção de janeiro de 2026 (o Samsung Internet 30
   é um Chrome 143) decide isso pelo DOM DEPOIS de os ouvintes correrem; e
   aqui o <span> tocado acabou de ser trocado pelo innerHTML do redesenho das
   opções, já não está dentro de botão nenhum. O label clicava então no botão, o selOpen
   reabria o menu e ele piscava e ficava aberto (ticket de QA b0c85090). O
   preventDefault desliga essa ação em qualquer browser, faça o onchange ao
   DOM o que fizer.
   Recebe: e — o evento do clique (pode vir null); id — o id dado ao sel();
   i — o índice da opção escolhida em window.__sel[id].options.
   Devolve: nada — atualiza o input, o rótulo e as opções no DOM e chama o onchange. */
function selPick(e,id,i){
  if(e){e.stopPropagation();if(typeof e.preventDefault==='function')e.preventDefault()}
  const cfg=window.__sel[id]||{options:[]},o=cfg.options[i];if(!o)return;
  const inp=document.getElementById(id);if(inp)inp.value=o.v;
  const lab=document.getElementById('lab_'+id);if(lab)lab.textContent=o.label;
  const pop=document.getElementById('pop_'+id);
  if(pop){
    pop.classList.remove('on');
    [].slice.call(pop.querySelectorAll('.selopt')).forEach(b=>{
      const j=Number(b.getAttribute('data-i')),oj=cfg.options[j];if(!oj)return;
      const d=selOpcaoDesenho(oj,j===i);
      b.className=d.cls;b.setAttribute('aria-selected',d.sel);b.innerHTML=d.miolo;
    });
  }
  selAberto(id,false);
  if(e&&e.detail===0){const b=document.getElementById('selb_'+id);try{if(b)b.focus()}catch(x){}}
  /* o onchange é uma função, ou o nome de uma função da app, resolvido pelo
     funcaoDaApp (eventos.js): um nome do browser ou uma nativa rebenta */
  const f=typeof cfg.onchange==='function'?cfg.onchange:(cfg.onchange&&typeof funcaoDaApp==='function'?funcaoDaApp(cfg.onchange,true):null);
  if(f)f();
}
/* menu de ações (⋯)

   A família de cada opção vem de QUEM CHAMA, e não daqui: uma fábrica que
   inventasse a família mentiria, porque o mesmo menu serve opções que abrem
   uma janela, opções que gravam e opções que destroem. Era este o buraco que
   deixava os pontos mais perigosos da app — apagar um imóvel, um contrato,
   uma hipoteca, um cargo — sem maneira de se declararem.

   E não se deriva do `danger`, que só quer dizer «pinta de vermelho»: o
   «Recusar desta vez» é vermelho e não destrói nada.
   Recebe: id — sufixo único do menu (o pop fica em menu_<id>); items — lista de
   {label,act,icon,danger,toca,risco}: act é o código inline do onclick, icon
   (opcional) o nome do ícone, danger (opcional) pinta a opção de vermelho,
   toca é a família do ponto (docs/design.md) e risco='destroi' marca o que
   apaga alguma coisa.
   Devolve: string de HTML do botão ⋯ com o menu, pronta a inserir com innerHTML. */
function menu(id,items){
  return `<span class="menuwrap"><button type="button" class="iconbtn opcoes" data-toca="camada" data-click="menuOpen(event,'${jsq(id)}')" aria-label="Opções" aria-expanded="false">${ic('dots',18)}</button>
    <div class="menupop" id="menu_${esc(id)}">${items.map(it=>
      `<button type="button" class="${it.danger?'danger':''}"${it.toca?` data-toca="${it.toca}"`:''}${it.risco==='destroi'?' data-risco="destroi"':''} data-click="closePops();${it.act}">${ic(it.icon||'dots',17)} ${esc(it.label)}</button>`).join('')}</div></span>`;
}
// Abre/fecha o menu de ações (⋯) criado por menu(), com o mesmo ajuste de posição dos sel().
// O botão diz se o menu está aberto (aria-expanded); fechar passa pelo closePops, que o repõe.
// Recebe: e — o evento do clique (pode vir null); id — o id dado ao menu() (abre menu_<id>).
// Devolve: nada — alterna a classe .on do menu no DOM.
function menuOpen(e,id){
  if(e)e.stopPropagation();
  const p=document.getElementById('menu_'+id),was=p&&p.classList.contains('on');
  closePops(p?p.parentNode:null);if(p&&!was){p.classList.add('on');menuExpandido(p,true);ajustarPop(p);};
}
/* O botão que abre um menu ⋯: o do menuOpen ao lado dele, no mesmo
   .menuwrap — o do menu() e os feitos à mão (o «Partilhar» da Avaliação).
   Recebe: p — o .menupop.
   Devolve: o botão, ou null. */
function menuBotao(p){
  const w=p&&p.parentNode;
  return w&&typeof w.querySelector==='function'?w.querySelector('[data-click^="menuOpen("]'):null;
}
/* Diz ao leitor de ecrã se o menu está aberto, no botão que o abre.
   Recebe: p — o .menupop; aberto — true/false.
   Devolve: nada. */
function menuExpandido(p,aberto){
  const b=menuBotao(p);if(b)b.setAttribute('aria-expanded',aberto?'true':'false');
}
/* O Escape com um menu ⋯ aberto fecha o menu, e não a janela por baixo dele:
   o foco volta ao botão que o abriu e a tecla é engolida (o selTecla, a quem
   o arranque pergunta primeiro, chama-o quando a tecla não é de um sel()).
   Recebe: e — o evento keydown.
   Devolve: true se havia um menu aberto e fechou; false para seguir. */
function menuEscape(e){
  if(!e||e.key!=='Escape')return false;
  const abertos=[].slice.call(document.querySelectorAll('.menupop.on'));
  if(!abertos.length)return false;
  const b=menuBotao(abertos[abertos.length-1]);
  if(e.preventDefault)e.preventDefault();
  closePops();
  try{if(b)b.focus()}catch(x){}
  return true;
}
/* etiquetas removíveis
   Recebe: items — lista de {id,label} das etiquetas a mostrar; addLabel — o texto
   do botão de adicionar; addAct — o código inline do onclick desse botão;
   removeAct — o nome de uma função global, chamada com o id da etiqueta a remover;
   cls (opcional) — classe CSS extra para cada etiqueta; tocaAdd (opcional) — a
   família do botão de acrescentar, porque nem sempre é a mesma: aqui mexe no
   rascunho, no contrato abre um pickModal para escolher o inquilino.
   Devolve: string de HTML da caixa de etiquetas, pronta a inserir com innerHTML. */
function tagField(items,addLabel,addAct,removeAct,cls,tocaAdd){
  return `<div class="tagbox">
    ${items.map(it=>`<span class="tag ${cls||''}">${esc(it.label)}
      <button type="button" data-toca="rascunho" data-click="${removeAct}('${jsq(it.id)}')" aria-label="Remover">${ic('x',13)}</button></span>`).join('')}
    <button type="button" class="tagadd" data-toca="${tocaAdd||'rascunho'}" data-click="${addAct}">+ ${esc(addLabel)}</button></div>`;
}
/* secção que abre e fecha; o estado dura enquanto a janela estiver aberta */
let foldState={};
/* Devolve o HTML de uma secção dobrável. `o.open` é só o estado inicial:
   depois manda o foldState, para a dobra sobreviver aos re-renders.
   `o.summary` aparece no cabeçalho, visível mesmo com a secção fechada.
   O título e o resumo são texto e escapam-se aqui, como no contrato.js:ctKv:
   quem chama passa-os crus (um NIF, uma freguesia), nunca já escapados.
   Recebe: id — identificador da secção (o elemento fica em fold_<id> e é a chave
   no foldState); title — o texto do título do cabeçalho; body — HTML do conteúdo;
   o (opcional) — {open,icon,summary}: estado inicial, nome do ícone e o texto do resumo.
   Devolve: string de HTML da secção dobrável, pronta a inserir com innerHTML. */
function fold(id,title,body,o){
  o=o||{};const open=foldState[id]===undefined?!!o.open:foldState[id];
  return `<div class="sect fold ${open?'open':''}" id="fold_${esc(id)}">
    <button type="button" class="fold-head" data-toca="nada" data-click="toggleFold('${jsq(id)}')"><span class="ic">${ic(o.icon||'dots',17)}</span><b>${esc(title)}</b>
      ${o.summary?`<span class="fsum">${esc(o.summary)}</span>`:''}<span class="chev">${ic('chevD',16)}</span></button>
    <div class="fold-body">${body}</div></div>`;
}
// abre ou fecha a secção no DOM e guarda o estado, para o próximo render o respeitar
// Recebe: id — o id dado ao fold() (procura o elemento fold_<id>).
// Devolve: nada — alterna a classe .open no DOM e guarda o estado em foldState.
function toggleFold(id){
  const el=document.getElementById('fold_'+id);if(!el)return;
  const on=!el.classList.contains('open');
  el.classList.toggle('open',on);foldState[id]=on;
  /* marca de quem abriu agora, para o conteúdo entrar (index.html:.fold.entra).
     Fica lá: um re-render deita o nó fora e o próximo nasce sem ela — que é o
     que faz a dobra já aberta não voltar a piscar. */
  if(on)el.classList.add('entra');
  if(on)ajustarCaixas(el);   // as caixas de texto lá dentro mediam 0 enquanto estava fechada
}
// o browser cresce as caixas de texto sozinho (field-sizing do CSS)? Então o ajustarCaixas não faz nada.
const caixaSozinha=typeof CSS!=='undefined'&&!!CSS.supports&&CSS.supports('field-sizing','content');
/* As caixas de texto crescem com o que lá está escrito, em vez de ficarem nos
   90px com uma barra de deslizar. O CSS faz isto sozinho onde houver
   field-sizing (estilos.css:textarea); onde não houver (Firefox, Safari
   antigo), mede-se aqui: altura a zero, e fica a do conteúdo mais as bordas.
   Uma caixa escondida (dobra fechada) mede 0 e fica como está; a dobra pede
   outra medida ao abrir (toggleFold).
   Recebe: raiz (opcional) — onde procurar as caixas (o documento por omissão),
   ou a própria caixa.
   Devolve: nada — muda o style.height das caixas visíveis. */
function ajustarCaixas(raiz){
  if(caixaSozinha)return;
  raiz=raiz||document;
  const caixas=raiz.tagName==='TEXTAREA'?[raiz]:[].slice.call(raiz.querySelectorAll('textarea'));
  caixas.forEach(t=>{
    if(!t.offsetParent)return;
    const cs=getComputedStyle(t),bordas=parseFloat(cs.borderTopWidth)+parseFloat(cs.borderBottomWidth);
    t.style.height='auto';
    t.style.height=(t.scrollHeight+bordas)+'px';
  });
}
/* Os ficheiros escolhidos no <input type="file"> do fileBlock, entregues a
   quem os pediu. Era o onchange em linha «${onPick}(this)» (com o argumento
   extra, «${onPick}(this,'arg')»), que a gramática das ações não escreve: o
   nome da função vinha de um ${…} no lugar do nome.
   O nome vem de uma ação, que pode ser injetada: resolve-se pelo funcaoDaApp
   (eventos.js), que só devolve funções da app — como no delFileConfirm.
   Recebe: input — o <input type="file"> onde se escolheram os ficheiros (o
   this da ação); fn — o nome da função da app que os recebe; arg — o
   argumento extra do fileBlock (opts.arg), ou vazio quando não há nenhum: a
   ação escreve-o sempre, porque um ${…} entre argumentos não passa na
   gramática, e é aqui que o vazio volta a querer dizer «sem argumento».
   Devolve: nada — chama a função da app com (input), ou com (input, arg)
   quando o argumento extra existe; rebenta se o nome não é de uma função da
   app (o alert, o fetch…), e não faz nada se o nome não existir. */
function escolherFicheirosDoBloco(input,fn,arg){
  const f=typeof funcaoDaApp==='function'?funcaoDaApp(fn,true):null;
  if(!f)return;
  if(arg)f(input,arg);else f(input);
}
/* Abre o seletor de ficheiros do fileBlock: o botão «Adicionar…» passa o
   clique ao <input type="file"> escondido. Era o onclick em linha
   «document.getElementById('…').click()», que a gramática das ações não
   escreve: o document não é um nome da app.
   Recebe: id — o id do input escondido do bloco.
   Devolve: nada — clica no input. */
function abrirSeletorFicheiros(id){
  document.getElementById(id).click();
}
/* bloco de ficheiros reutilizável
   Recebe: label — título por cima da lista (vazio para não mostrar); list — lista
   de metadados {id,name,size,added} dos ficheiros já anexados; inputId — id do
   <input type=file> escondido; onPick — nome de uma função global chamada quando
   se escolhem ficheiros (recebe o input e, se opts.arg existir, esse argumento);
   delFn — nome de uma função global que apaga pelo id (só corre depois da
   confirmação); opts (opcional) — {photos,move,arg,addLabel,hint,accept,semAdicionar}:
   modo fotografias com miniaturas, puxador de reordenação, argumento extra do onPick,
   rótulo do botão de adicionar, nota por baixo (HTML, já escapado), os tipos
   que o seletor oferece (o accept do input: 'image/*,application/pdf' nos
   movimentos; as fotografias são sempre 'image/*') e semAdicionar — sem o
   botão de adicionar nem o <input type="file"> (quem não tem file.add nesta
   casa: o servidor recusava a gravação inteira, escritas.js:recusaDosAnexosDaFicha);
   o que já lá está continua a ver-se e a abrir.
   Devolve: string de HTML do bloco, pronta a inserir com innerHTML. */
function fileBlock(label,list,inputId,onPick,delFn,opts){
  opts=opts||{};
  const photos=opts.photos,accept=photos?'image/*':(opts.accept||'');
  return `<div>${label?`<div class="flabel">${esc(label)}</div>`:''}
    ${list.length?(photos?
      `<div class="list u-g-8px">${list.map((f,i)=>`<div class="prow">
         <div class="pth pcover" id="th_${esc(f.id)}" data-click="openMeta('${jsq(f.id)}',true)">${i===0?'<span class="capa">capa</span>':''}</div>
         <textarea class="pnm" id="fn_${esc(f.id)}" rows="1" placeholder="Ex: Sala de estar" aria-label="Nome da fotografia (opcional)" autocomplete="off" enterkeyhint="done" data-keydown="fotoNomeTecla(event)" data-input="fotoNomeEscrito('${jsq(f.id)}',this)">${esc(f.name)}</textarea>
         ${opts.move?`<button type="button" class="pgrab" aria-label="Arrastar para reordenar" data-pointerdown="photoDrag(event,this,${i})">${ic('grip',16)}</button>`:''}
         <button type="button" class="btn sm danger u-fx-0-0-auto u-minw-40px u-minh-40px u-ml-8px" aria-label="Apagar a fotografia" data-click="delFileConfirm('${jsq(delFn)}','${jsq(f.id)}','fotografia')">${ic('trash',14)}</button></div>`).join('')}</div>`
      :`<div class="list u-g-8px u-mb-9px">${list.map(f=>`
        <div class="card u-p-10px-12px"><div class="row-between u-ai-center">
          <div class="u-minw-0 u-cur-pointer" data-click="openMeta('${jsq(f.id)}')">
            <div class="u-fw-600 u-fs-13p5px u-ov-hidden u-to-ellipsis u-ws-nowrap">${esc(f.name)}</div>
            <div class="small">${kb(f.size)}${f.added?' · '+dPT(f.added):''}</div></div>
          <button type="button" class="btn sm danger u-minw-40px u-minh-40px" aria-label="Apagar o ficheiro" data-click="delFileConfirm('${jsq(delFn)}','${jsq(f.id)}','ficheiro')">${ic('trash',14)}</button>
        </div></div>`).join('')}</div>`):''}
    ${opts.semAdicionar?'':`<input type="file" id="${esc(inputId)}" multiple ${accept?`accept="${esc(accept)}"`:''} class="u-d-none" data-change="escolherFicheirosDoBloco(this,'${jsq(onPick)}','${jsq(opts.arg||'')}')">
    <button type="button" class="btn sm u-mt-9px" data-click="abrirSeletorFicheiros('${jsq(inputId)}')">${ic(photos?'photo':'clip',14)} ${opts.addLabel||(photos?'Adicionar fotos':'Adicionar ficheiro')}</button>`}
    ${opts.hint?`<div class="hint u-mt-8px">${opts.hint}</div>`:''}</div>`;
}
/* A confirmação que faltava: o apagar ficava a 8px do puxador de arrastar,
   ambos pequenos, e o toque falhado destruía o ficheiro no ato — do
   IndexedDB, sem undo. Agora pergunta, e diz o que se perde.
   O nome vem de uma ação, que pode ser injetada: resolve-se pelo funcaoDaApp
   (eventos.js), que só devolve funções da app.
   Recebe: fn — o nome da função da app que apaga; fid — o id do ficheiro,
   passado a essa função; tipo — 'fotografia' ou 'ficheiro', para o texto da pergunta.
   Devolve: nada — abre a janela de confirmação; só se apaga depois do sim;
   rebenta logo, sem perguntar, se o nome não é de uma função da app (o alert,
   o fetch…). */
function delFileConfirm(fn,fid,tipo){
  const daApp=nome=>typeof funcaoDaApp==='function'?funcaoDaApp(nome,true):null;
  daApp(fn);
  const foto=tipo==='fotografia';
  confirmModal(foto?'Apagar a fotografia':'Apagar o ficheiro',
    (foto?'A fotografia':'O ficheiro')+' desaparece já daqui e do armazenamento. Não há como desfazer.',
    ()=>{const f=daApp(fn);if(f)f(fid)});
}
// Abre a ficha do ficheiro `fid` (nome, tamanho, pré-visualização), procurando-o
// entre os metadados já guardados e os pendentes do formulário aberto. Uma
// foto de um imóvel abre no carrossel das fotos dele (anexos.js:fotoCarrossel).
// Recebe: fid — o id do ficheiro cuja ficha se abre; doFormulario (opcional) —
// verdadeiro quando vem das fotos do formulário do imóvel (o fileBlock): o
// carrossel segue a ordem de lá, com as fotos ainda por gravar.
// Devolve: nada — abre a janela com a ficha do ficheiro.
function openMeta(fid,doFormulario){openFileMeta(allFileMetas().concat(pendingMetas()).find(f=>f.id===fid),!!doFormulario)}
/* mostra as miniaturas depois do HTML entrar no DOM. "root" limita a procura (a lista de imóveis
   e a janela aberta por cima usam os mesmos ids). */
/* As miniaturas em memória são sempre as de 220px (makeThumb), nunca o
   original: uma foto de câmara de 12 MP descodificada são uns 48 MB, e dez
   delas em caixas de 64×52 punham o telemóvel a arrastar-se a cada repinte
   e a cada letra escrita no nome. Até a miniatura existir, a caixa fica com
   o marcador de sempre (o fundo --chip da .pth, como as que ainda vêm do
   IndexedDB); se a espera passar de ANEL_ESPERA_MS, o marcador ganha o anel
   que roda (anelEnquanto). Fazem-se no máximo MINIATURAS_A_PAR de cada vez — dez fotos
   escolhidas juntas eram dez descodificações inteiras ao mesmo tempo —, e um
   pedido que já está a caminho serve quem pedir a mesma foto entretanto (o
   takeFiles começa-a, o repaintProp pede-a logo a seguir). */
const MINIATURAS_A_PAR=2;
/* Um original que o browser não consegue encolher (um SVG, um formato que o
   createImageBitmap não lê) só vai para a caixa se for leve; senão fica o
   marcador. */
const MINIATURA_ORIGINAL_MAX=1048576;
const _miniaturaPedida={},_filaMiniaturas=[];
let _miniaturasAFazer=0;
/* Corre um trabalho na fila das miniaturas, com no máximo MINIATURAS_A_PAR
   ao mesmo tempo.
   Recebe: fazer — função que devolve uma promessa (o makeThumb de um blob).
   Devolve: promessa do que o trabalho devolver. */
function naFilaDasMiniaturas(fazer){
  return new Promise((res,rej)=>{
    const vez=()=>{
      _miniaturasAFazer++;
      let p;try{p=Promise.resolve(fazer())}catch(e){p=Promise.reject(e)}
      const fim=()=>{_miniaturasAFazer--;const seg=_filaMiniaturas.shift();if(seg)seg()};
      p.then(v=>{fim();res(v)},e=>{fim();rej(e)});
    };
    if(_miniaturasAFazer<MINIATURAS_A_PAR)vez();else _filaMiniaturas.push(vez);
  });
}
/* Uma miniatura pedida uma vez só: quem a pedir enquanto ela se faz recebe a
   mesma promessa.
   Recebe: id — o id da foto; fazer — função que devolve a promessa do URL.
   Devolve: promessa do object URL da miniatura (ou null). */
function pedirMiniatura(id,fazer){
  if(_miniaturaPedida[id])return _miniaturaPedida[id];
  const p=fazer().then(u=>{delete _miniaturaPedida[id];return u},e=>{delete _miniaturaPedida[id];throw e});
  _miniaturaPedida[id]=p;
  return p;
}
/* Faz a miniatura de 220px de um blob (na fila), guarda-a no IndexedDB como
   tn_<id> e em memória — com sessão, guardar é também subi-la, para os
   outros aparelhos não descarregarem o original (cloud/anexos.js:
   subirMiniatura). Se o browser não a conseguir fazer, só um original
   leve (MINIATURA_ORIGINAL_MAX) vai para a caixa.
   Recebe: id — o id da foto; blob — o original.
   Devolve: promessa do object URL guardado, ou null (fica o marcador). */
function miniaturaDoBlob(id,blob){
  return naFilaDasMiniaturas(()=>makeThumb(blob)).then(tb=>{
    if(!tb)throw new Error('sem miniatura');
    idbPut('tn_'+id,tb).catch(()=>{});
    return guardarMiniatura(id,URL.createObjectURL(tb));
  }).catch(()=>blob&&blob.size<=MINIATURA_ORIGINAL_MAX?guardarMiniatura(id,URL.createObjectURL(blob)):null);
}
/* Começa a miniatura de uma foto acabada de escolher (anexos.js:takeFiles),
   a partir do ficheiro que já está na mão.
   Recebe: id — o id da foto; blob — o ficheiro escolhido.
   Devolve: promessa do object URL da miniatura, ou null. */
function fazerMiniatura(id,blob){return pedirMiniatura(id,()=>miniaturaDoBlob(id,blob))}
/* miniatura pequena de uma foto: usa a que está em memória, a guardada (tn_),
   ou cria-a uma vez a partir do original (miniaturaDoBlob). Com sessão, o
   tn_ que falta no aparelho pede-se primeiro ao servidor (cloud/anexos.js:
   baixarMiniatura), e só sem ele lá se descarrega o original.
   Recebe: id — o id da foto (chave do blob no IndexedDB; a miniatura vive em tn_<id>).
   Devolve: Promise que resolve para um object URL da miniatura, ou null quando
   o blob não existe (ou não dá miniatura e é pesado). */
function thumbSrc(id){
  /* o thumbCache tem teto (anexos.js:guardarMiniatura): usar uma marca-a como recente */
  if(thumbCache[id]){usarMiniatura(id);return Promise.resolve(thumbCache[id])}
  return pedirMiniatura(id,()=>idbGet('tn_'+id).then(tb=>{
    if(tb)return guardarMiniatura(id,URL.createObjectURL(tb));
    return idbGet(id).then(b=>b?miniaturaDoBlob(id,b):null);
  }));
}
/* O que vai dentro do círculo de uma pessoa com conta (.avatar): as iniciais
   e, por cima delas, a foto de perfil (KAN-565). As iniciais ficam sempre por
   baixo: sem foto, sem rede ou enquanto ela chega, vê-se o de sempre. É o
   único sítio que põe a foto num avatar: inquilinos, pessoas sem conta,
   convites e ligações por aceitar escrevem só as iniciais.
   Recebe: nome — o da pessoa (formato.js:initials); conta (opcional) — o id
   da conta dela; sem ele, ou sem foto que eu possa ver, ficam as iniciais.
   Devolve: o HTML de dentro do avatar. */
function avatarDentro(nome,conta){return esc(initials(nome))+avatarFoto(conta)}
/* A foto de perfil de uma conta, para pôr dentro de um .avatar. O servidor só
   diz (CW.state.fotos) as que posso ver (worker/src/lib/foto.js:fotosQueVejo),
   e a imagem pede-se uma vez (cloud/utilizadores.js:CW.fotoDaConta), que a
   põe em todos os sítios quando chega. É decorativa: o nome lê-se ao lado.
   Recebe: conta — o id da conta (pode vir vazio, ou ser de quem não tem foto).
   Devolve: o <img>, escondido enquanto a foto não chegou, ou ''. */
function avatarFoto(conta){
  const f=conta&&typeof window!=='undefined'&&window.CW&&typeof CW.fotoDaConta==='function'?CW.fotoDaConta(conta):null;
  return f?`<img class="av-foto" data-foto="${esc(f.chave)}" alt="" draggable="false" decoding="sync"${f.url?` src="${esc(f.url)}"`:' hidden'}>`:'';
}
/* Encolhe uma imagem para miniatura (lado maior ≤ 220px) e devolve uma Promise
   com o blob JPEG. Nunca amplia; rejeita se o blob não for imagem legível.
   Recebe: blob — a imagem original (Blob), tal como vive no IndexedDB.
   Devolve: Promise que resolve para um Blob JPEG da miniatura (lado maior ≤ 220px);
   rejeita se o blob não for uma imagem legível. */
function makeThumb(blob){
  return createImageBitmap(blob).then(bm=>{
    const k=Math.min(1,220/Math.max(bm.width,bm.height));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));
    c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
    try{bm.close()}catch(e){}
    return new Promise(r=>c.toBlob(r,'image/jpeg',.78));
  });
}
/* Pinta as miniaturas depois do HTML entrar no DOM: para cada ficheiro da
   lista resolve a miniatura (thumbSrc) e mete o <img> na caixa th_<id>.
   `root` limita a procura — por omissão à janela de cima, porque a lista
   por baixo usa os mesmos ids.
   Recebe: list — lista de metadados {id,…} das fotos a pintar (pode vir vazia ou
   null); root (opcional) — o elemento onde procurar as caixas th_<id> (por
   omissão, a janela de cima; sem janela, o documento).
   Devolve: nada — insere os <img> nas caixas à medida que as miniaturas
   chegam; a caixa de uma que demora mostra o anel até lá (anelEnquanto). */
function paintThumbs(list,root){
  root=root||(modalTop()?modalTop().el:document);
  (list||[]).forEach(f=>{
    const box=root.querySelector('[id="th_'+f.id+'"]');if(!box)return;
    // a que já está em memória entra já: nem temporizador, nem anel
    const ja=!!thumbCache[f.id],p=thumbSrc(f.id);
    if(!ja){
      /* um repinte a meio da espera (a sincronização, o nome escrito) troca a
         caixa por uma nova: a espera conta desde o primeiro pedido, e a caixa
         nova já com o limiar passado ganha o anel logo, sem o apagar 150 ms */
      if(!_anelDesde[f.id]){const id=f.id,limpa=()=>{delete _anelDesde[id]};_anelDesde[id]=Date.now();p.then(limpa,limpa)}
      anelEnquanto(box,p,_anelDesde[f.id]);
    }
    p.then(src=>{if(src&&box){const o=box.querySelector('img');if(o)o.remove();box.insertAdjacentHTML('afterbegin',`<img src="${src}" alt="">`)}}).catch(()=>{});
  });
}
/* A espera que se vê. Uma miniatura que já está no aparelho (o thumbCache,
   o tn_ do IndexedDB) chega em poucos milissegundos; uma que desce do
   servidor (cloud/anexos.js:baixarMiniatura) — ou uma foto inteira, no
   carrossel (anexos.js:fotoPintar) — pode levar segundos, e a caixa ficava
   vazia sem dizer nada. Só passados ANEL_ESPERA_MS sem ela é que a caixa
   ganha a classe a-carregar, que desenha o anel que roda
   (estilos.css:.a-carregar::after): o que vem do aparelho não pisca. O anel
   vive exatamente o que a promessa viver — sai quando ela se cumpre e
   quando falha (fica o fundo de sempre). Não é um tempo de animação, é o
   limiar a partir do qual uma espera se nota. */
const ANEL_ESPERA_MS=150;
/* id da foto -> quando o paintThumbs a viu pela primeira vez à espera (sai
   quando a espera acaba) */
const _anelDesde={};
/* Mostra o anel numa caixa enquanto uma promessa não se cumpre, se ela
   demorar mais de ANEL_ESPERA_MS. Cada caixa só ouve a espera mais recente:
   um lugar do carrossel que passou a outra foto não perde o anel quando a
   foto de antes chega. Enquanto roda, a caixa diz aria-busy (o leitor de
   ecrã sabe que o conteúdo está a chegar).
   Recebe: el — a caixa (th_<id>, ou um .fc-slide do carrossel); sem
   classList, não faz nada; p — a promessa da espera; desde (opcional) — o
   Date.now() de quando a espera começou (por omissão, agora): com o limiar
   já passado, o anel entra logo.
   Devolve: a mesma promessa p. */
function anelEnquanto(el,p,desde){
  if(!el||!el.classList||!p||typeof p.then!=='function')return p;
  const vez={};el._anel=vez;
  const liga=()=>{
    if(el._anel!==vez)return;
    el.classList.add('a-carregar');
    if(el.setAttribute)el.setAttribute('aria-busy','true');
  };
  const falta=ANEL_ESPERA_MS-(desde?Date.now()-desde:0);
  const t=falta>0?setTimeout(liga,falta):(liga(),0);
  const fim=()=>{
    clearTimeout(t);
    if(el._anel!==vez)return;
    el._anel=null;el.classList.remove('a-carregar');
    if(el.removeAttribute)el.removeAttribute('aria-busy');
  };
  p.then(fim,fim);
  return p;
}
// guarda o nome da foto no pForm à medida que se escreve, para não se perder num repinte
// Recebe: id — o id da foto em pForm.photos; v — o nome tal como está escrito no campo.
// Devolve: nada — atualiza o name da foto em memória.
function livePhotoName(id,v){
  // o pForm é um let do imovel.js: não vive no window (o window.pForm de antes era sempre undefined)
  const pf=typeof pForm!=='undefined'?pForm:null;
  const f=(pf&&pf.photos||[]).find(x=>x.id===id);if(f)f.name=v;
}
/* O nome de uma foto é uma caixa de texto para se ver inteiro (quebra de
   linha, até três), mas continua a ser uma linha só: o que se cola com
   quebras fica com espaços, e o cursor fica onde estava.
   Recebe: id — o id da foto; el — a caixa do nome (.pnm).
   Devolve: nada — acerta o texto da caixa e guarda o nome (livePhotoName). */
function fotoNomeEscrito(id,el){
  if(!el)return;
  const v=String(el.value||'');
  if(/[\r\n]/.test(v)){
    const fim=el.selectionEnd,antes=v.slice(0,fim).replace(/\s*[\r\n]+\s*/g,' ');
    el.value=v.replace(/\s*[\r\n]+\s*/g,' ');
    try{el.setSelectionRange(antes.length,antes.length)}catch(e){}
  }
  livePhotoName(id,el.value);
}
/* O Enter no nome de uma foto não abre uma linha nova: acaba a escrita (o
   teclado do telemóvel fecha-se, como no «Concluído» dele).
   Recebe: ev — o evento do teclado.
   Devolve: nada. */
function fotoNomeTecla(ev){
  if(!ev||ev.key!=='Enter'||ev.isComposing)return;
  ev.preventDefault();
  try{ev.target.blur()}catch(e){}
}

/* ================= O TECLADO DO TELEMÓVEL E O CAMPO COM O FOCO =================
   O teclado sobe por cima da página e pode tapar o campo onde se vai
   escrever. Antes, cada foco num campo punha o .kb na folha (300px de folga
   no fundo do corpo, o que refazia o layout dela) e, 260ms depois, centrava
   o campo com scroll suave — mesmo um campo à vista: o nome de uma foto
   fugia de baixo do dedo a meio do toque longo para selecionar texto.
   Agora o campo só se mexe se o teclado (ou a borda do corpo da janela) o
   tapa, medido pela janela visível (visualViewport), e de uma vez, sem
   scroll suave por baixo do dedo; a folga .kb só entra quando, rolado até
   ao fim, o corpo ainda deixa o campo tapado. Com o teclado aberto, a
   janela fica no que se vê (janelaSegueTeclado). Espera-se o teclado assentar: o resize da
   janela visível (alisado), ou KB_ESPERA sem resize nenhum (o teclado já
   estava aberto, ou não há teclado). Vale para todos os campos (o focusin
   do arranque.js). */
const KB_ESPERA=300;
// a folga (px) entre o campo e a borda do que se vê, para não ficar colado ao teclado
const KB_FOLGA=12;
let _kbEspera=null;
/* O retângulo do que se vê de um campo: a janela visível (sem o teclado)
   e, dentro de uma janela, o corpo dela.
   Recebe: corpo — o .body da janela (ou null fora de uma janela); vv — o
   window.visualViewport (ou null).
   Devolve: {top, bottom} em px do ecrã. */
function kbAreaVisivel(corpo,vv){
  let top=vv?(vv.offsetTop||0):0,bottom=vv?top+vv.height:(window.innerHeight||0);
  if(corpo&&typeof corpo.getBoundingClientRect==='function'){
    const r=corpo.getBoundingClientRect();
    top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom);
  }
  return {top,bottom};
}
/* O campo está à vista (com a folga), ou o teclado/a borda tapa-o?
   Recebe: r — o getBoundingClientRect do campo; area — de kbAreaVisivel.
   Devolve: true se está todo à vista. */
function kbCampoAVista(r,area){
  return r.top>=area.top+KB_FOLGA&&r.bottom<=area.bottom-KB_FOLGA;
}
/* Traz o campo com o foco para a vista, só se estiver tapado: centra-o no
   que se vê do corpo da janela, de uma vez; a folga .kb só entra se o
   corpo não chega lá sem ela. Fora de uma janela, o scrollIntoView de
   sempre, sem suave.
   Recebe: t — o campo (já com o foco).
   Devolve: true se mexeu no scroll, false se o campo já estava à vista (ou
   perdeu o foco entretanto). */
function campoAVista(t){
  if(!t||typeof t.getBoundingClientRect!=='function'||document.activeElement!==t)return false;
  const vv=window.visualViewport||null;
  const s=typeof t.closest==='function'?t.closest('.sheet'):null;
  const corpo=s&&typeof s.querySelector==='function'?s.querySelector('.body'):null;
  const dentro=!!(corpo&&typeof corpo.contains==='function'&&corpo.contains(t));
  const area=kbAreaVisivel(dentro?corpo:null,vv),r=t.getBoundingClientRect();
  if(kbCampoAVista(r,area))return false;
  if(!dentro){try{t.scrollIntoView({block:'center'})}catch(e){}return true}
  const quer=Math.round((r.top+r.bottom)/2-(area.top+area.bottom)/2);
  /* sem a folga, o corpo rola até onde pode; a folga só entra se, rolado até
     ao fim, o campo continua tapado — ela alonga o corpo, e numa folha curta
     a folha crescia para cima, com o cabeçalho a sair do ecrã (KAN-110) */
  const resta=corpo.scrollHeight-corpo.clientHeight-corpo.scrollTop;
  if(quer>0&&resta<quer&&r.bottom-Math.max(resta,0)>area.bottom-KB_FOLGA)s.classList.add('kb');
  corpo.scrollTop+=quer;
  return true;
}
// a diferença mínima (px) entre o layout e a janela visível para ser um teclado, e não as barras do browser
const KB_MINIMO=120;
// abaixo desta altura (px) à vista — o telemóvel deitado, com o teclado — a folha ficava sem corpo: fica como sempre
const KB_ALTO_MINIMO=280;
/* O que se vê com o teclado aberto, quando o browser só encolhe a janela
   visível (o Chrome do Android por omissão, o Safari do iPhone): o layout
   fica com a altura toda, e uma janela presa a ele (.modal, position:fixed)
   tinha o fundo debaixo do teclado. Sem teclado (ou com o layout a encolher
   com ele, como em alguns Samsung), com zoom de pinça, com menos de
   KB_ALTO_MINIMO à vista, ou sem visualViewport: null, e a janela fica como
   sempre.
   Recebe: vv — o window.visualViewport (ou null); altoLayout — a altura do
   layout em px (o maior de innerHeight e documentElement.clientHeight).
   Devolve: {topo, alto} em px do layout — onde começa e quanto mede o que
   se vê —, ou null. */
function kbJanelaVisivel(vv,altoLayout){
  if(!vv||!(vv.height>=KB_ALTO_MINIMO))return null;
  if(Math.abs((vv.scale||1)-1)>.01)return null;
  if(!(altoLayout-vv.height>=KB_MINIMO))return null;
  return {topo:Math.max(0,Math.round(vv.offsetTop||0)),alto:Math.round(vv.height)};
}
/* A janela segue o que se vê com o teclado aberto: o html.kb-aberto e as
   --vv-topo/--vv-alto põem o .modal por cima do teclado, e a folha assenta
   no fundo do que se vê (estilos.css, html.kb-aberto). Corre a cada resize e
   scroll da janela visível (arranque.js).
   Devolve: o {topo, alto} aplicado (kbJanelaVisivel), ou null se saiu. */
function janelaSegueTeclado(){
  const h=document.documentElement;if(!h)return null;
  const alto=Math.max(window.innerHeight||0,h.clientHeight||0);
  const j=kbJanelaVisivel(window.visualViewport||null,alto);
  if(j){
    h.style.setProperty('--vv-topo',j.topo+'px');h.style.setProperty('--vv-alto',j.alto+'px');
    h.classList.add('kb-aberto');
  }else if(h.classList.contains('kb-aberto')){
    h.classList.remove('kb-aberto');
    h.style.removeProperty('--vv-topo');h.style.removeProperty('--vv-alto');
  }
  return j;
}
/* O foco entrou num campo de escrever: espera o teclado assentar e traz o
   campo para a vista se ele o tapar (campoAVista). Um foco novo esquece o
   anterior; o ouvinte do resize sai ao fim de um segundo e pouco.
   Recebe: t — o campo que ganhou o foco.
   Devolve: nada. */
function campoAVistaQuandoAssentar(t){
  if(_kbEspera)_kbEspera.parar();
  const vv=window.visualViewport||null;
  const e={tm:0,fim:0,parar(){clearTimeout(e.tm);clearTimeout(e.fim);if(vv&&vv.removeEventListener)vv.removeEventListener('resize',mexeu);if(_kbEspera===e)_kbEspera=null}};
  const ver=()=>{if(_kbEspera===e)campoAVista(t)};
  // o teclado anima: o resize chega várias vezes, e só o último conta
  const mexeu=()=>{clearTimeout(e.tm);e.tm=setTimeout(ver,80)};
  if(vv&&vv.addEventListener)vv.addEventListener('resize',mexeu);
  e.tm=setTimeout(ver,KB_ESPERA);
  e.fim=setTimeout(()=>e.parar(),KB_ESPERA+900);
  _kbEspera=e;
}

/* ================= MODAL =================
   Janelas empilhadas: abrir uma segunda janela não fecha a primeira — fica por baixo,
   escurecida e inerte, e volta quando a de cima fecha. Só a janela de cima mantém os
   ids (os da de baixo passam para data-mid), por isso getElementById continua a apontar
   para o formulário que está a ser editado. */
let modalStack=[];
// a janela de cima da pilha, ou null se não há nenhuma aberta
// Devolve: a camada de cima ({el,title,onSave,snap,tocado,gatilho}), ou null sem janelas.
const modalTop=()=>modalStack[modalStack.length-1]||null;
// o elemento .body da janela de cima — onde as vistas repintam o conteúdo (null sem janela)
// Devolve: o elemento .body da janela de cima, ou null se não houver janela aberta.
const modalBodyEl=()=>{const t=modalTop();return t?t.el.querySelector('.body'):null};
Object.defineProperty(window,'onSave',{configurable:true,
  get(){const t=modalTop();return t?t.onSave:null},
  set(v){const t=modalTop();if(t)t.onSave=v}});
// Constrói e devolve o esqueleto DOM de uma janela vazia (véu, cabeçalho com X,
// corpo e rodapé) — quem chama pendura-o no body e preenche-o com o fillModal.
// A seta para trás não nasce aqui: o setaDaPilha põe-na quando a janela fica
// por cima de outra.
// Devolve: o elemento DOM da janela (div.modal.open), ainda por pendurar no documento.
function modalLayer(){
  const m=document.createElement('div');m.className='modal open';
  m.innerHTML=`<div class="bg" data-toca="camada" data-click="closeModal('fundo')"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1">
    <div class="head"><h2 id="modalTitle"></h2><div class="spacer"></div><span id="modalMenu"></span>
      <button class="iconbtn" data-toca="camada" data-click="closeModal('x')" aria-label="Fechar">${ic('x')}</button></div>
    <div class="body" id="modalBody"></div><div class="foot" id="modalFoot"></div></div>`;
  /* o arrasto da folha para baixo (folhaPousar) trava o scroll do browser
     aqui, e não no documento — e só enquanto a folha se pode agarrar pelo
     corpo (folhaOuvirToque): no resto do tempo os toques não esperam por ele */
  const corpo=m.querySelector('.body');
  if(corpo)corpo.addEventListener('scroll',()=>folhaOuvirToque(m),{passive:true});
  folhaOuvirToque(m);
  return m;
}
/* O que está escrito na janela, numa string comparável. É o suficiente para
   saber se fechar deita fora trabalho de alguém.
   Recebe: el — o elemento da janela cujos campos se leem.
   Devolve: string com os valores de todos os campos (checkboxes como 1/0),
   separados por um carácter de controlo — duas iguais quer dizer nada mudou. */
function modalSnap(el){
  return [].slice.call(el.querySelectorAll('input,select,textarea'))
    .map(x=>x.type==='checkbox'||x.type==='radio'?(x.checked?'1':'0'):String(x.value||''))
    .join('\x1f');
}
/* Manda uma janela para baixo da pilha: os ids passam a data-mid (para o
   getElementById só ver a de cima), e a janela fica escurecida e inerte.
   Recebe: el — o elemento da janela a mandar para baixo.
   Devolve: nada — troca os ids por data-mid e deixa a janela escurecida e inerte. */
function demote(el){
  [].slice.call(el.querySelectorAll('[id]')).forEach(x=>{x.setAttribute('data-mid',x.id);x.removeAttribute('id')});
  el.classList.add('under');el.setAttribute('aria-hidden','true');try{el.inert=true}catch(e){}
}
// o inverso do demote: devolve os ids à janela e torna-a de novo utilizável quando a de cima fecha
// Recebe: el — o elemento da janela a repor.
// Devolve: nada — repõe os ids nos elementos e torna a janela utilizável.
function promote(el){
  [].slice.call(el.querySelectorAll('[data-mid]')).forEach(x=>{x.id=x.getAttribute('data-mid');x.removeAttribute('data-mid')});
  el.classList.remove('under');el.removeAttribute('aria-hidden');try{el.inert=false}catch(e){}
}
/* A seta para trás das janelas empilhadas (KAN-180: «Quando há vários
   modais sobrepostos, no header deve aparecer uma seta para trás que fecha o
   modal atual. O X fecha todos os modais de uma só vez»). Com duas ou mais
   janelas, a de cima tem, à esquerda do título, a seta que dá um passo atrás
   — o mesmo caminho do «voltar» do Android (closeModal('voltar'): com
   alterações por guardar, pergunta) — e o X passa a dizer que fecha todas
   (closeModal('x') despeja a pilha, fecharTodas). Com uma janela só, não há
   seta e o X é o de sempre. A seta nasce e sai do DOM, e não se esconde: o
   primeiro botão do cabeçalho de uma janela sozinha continua a ser o X.
   Corre sempre que a janela de cima muda (openModal, closeModal, fecharTodas):
   as de baixo ficam como estavam, inertes, e acertam-se quando voltarem a
   ser a de cima.
   Devolve: nada — põe ou tira a seta da janela de cima, a marca .empilhada
   (estilos.css: .modal.empilhada, .jan-voltar) e o rótulo do X. */
function setaDaPilha(){
  const L=modalTop(),el=L&&L.el;
  if(!el||typeof el.querySelector!=='function')return;
  const cab=el.querySelector('.head');
  if(!cab||typeof cab.querySelector!=='function')return;
  const quer=modalStack.length>1,tem=cab.querySelector('.jan-voltar');
  if(quer&&!tem)cab.insertAdjacentHTML('afterbegin',`<button type="button" class="iconbtn jan-voltar" data-toca="camada" data-click="closeModal('voltar')" aria-label="Voltar">${ic('chev')}</button>`);
  else if(!quer&&tem)tem.remove();
  const x=cab.querySelector(`[data-click="closeModal('x')"]`);
  if(x)x.setAttribute('aria-label',quer?'Fechar todas as janelas':'Fechar');
  if(el.classList&&typeof el.classList.add==='function'){if(quer)el.classList.add('empilhada');else el.classList.remove('empilhada')}
}
/* ================= AS JANELAS TAPADAS (KAN-245) =================
   Uma janela que a de cima tapa por inteiro não se vê, mas o telemóvel
   continua a pintá-la e a guardá-la na memória da placa: a folha de cima tem
   os cantos redondos, não é opaca de ponta a ponta, e o browser não descarta
   o que fica por baixo dela. Por cima da ficha de um imóvel (três folhas de
   93dvh, a ficha com as fotos) era trabalho a mais, e no Android a folha que
   se mexia (a subir, a rolar, a deslizar de lado) chegava ao ecrã com
   bocados por pintar, transparentes: via-se a janela de trás («Continua. Se
   abrir os tickets por cima de outro modal, por exemplo a ficha de um
   imóvel, pisca muito»). Não se reproduziu no PC, nem com a GPU e pouca
   memória; no painel, sem a ficha por baixo, não pisca.
   Por isso, enquanto a de cima está parada, as que ela tapa por inteiro
   ficam .tapada (estilos.css: o conteúdo da folha delas não se pinta; o
   fundo, a sombra e o véu ficam, e o ecrã fica igual). Voltam no instante em
   que a de cima se mexe: ao fechar, ao ser puxada, enquanto entra ou volta ao
   sítio. Só tapa quem está parada e tem a folha opaca. Corre ao abrir, ao
   fechar, no fim da entrada, no arrasto da folha e quando uma folha muda de
   tamanho (o _tapadasRO: o teclado, a rotação, o conteúdo que cresce). */
/* A janela está parada? Já entrou (esperarEntrada), não está a ser puxada
   pelo dedo (_folhaArr) e não volta ao sítio (_folhaAnim, o transform do
   arrasto).
   Recebe: L — a camada.
   Devolve: true se a folha dela está no sítio e quieta. */
function janelaParada(L){
  if(!L||!L.entrou||!L.el||typeof L.el.querySelector!=='function')return false;
  const a=typeof _folhaArr!=='undefined'?_folhaArr:null;
  if(a&&a.L===L&&(a.ativo||a.base))return false;
  const s=L.el.querySelector('.sheet');
  if(!s)return false;
  return !s._folhaAnim&&!(s.style&&s.style.transform);
}
/* A cor tapa o que está por trás? Lê as formas que o getComputedStyle dá
   (rgb(), rgba(), e as funções de cor com «/ alfa»).
   Recebe: c — a cor calculada.
   Devolve: true se o alfa é 1. */
function corOpaca(c){
  c=String(c||'').trim();
  if(!c||c==='transparent')return false;
  let m=/\/\s*([\d.]+)(%?)\s*\)$/.exec(c);
  if(m)return parseFloat(m[1])/(m[2]?100:1)>=1;
  m=/^rgba?\(([^)]*)\)$/.exec(c);
  if(m){const p=m[1].split(',');return p.length<4||parseFloat(p[3])>=1}
  return /^[a-z-]+\(/.test(c);
}
/* A folha tapa o que está por trás dela? Fundo opaco e sem transparência.
   Recebe: s — a .sheet.
   Devolve: true/false (false se o browser não disser). */
function folhaOpaca(s){
  let cs=null;
  try{cs=getComputedStyle(s)}catch(e){cs=null}
  if(!cs)return false;
  const op=parseFloat(cs.opacity);
  if(!isNaN(op)&&op<1)return false;
  return corOpaca(cs.backgroundColor);
}
/* A caixa a está dentro da caixa b (com meio pixel de folga, dos
   arredondamentos)? Uma folha com os mesmos cantos redondos dentro da caixa
   de outra fica dentro dela também.
   Recebe: a, b — retângulos ({left, top, right, bottom, width, height}).
   Devolve: true/false. */
function caixaDentro(a,b){
  return !!a&&!!b&&a.width>0&&a.height>0&&a.left>=b.left-.5&&a.top>=b.top-.5&&a.right<=b.right+.5&&a.bottom<=b.bottom+.5;
}
/* Marca as janelas da pilha que uma janela parada e opaca, por cima delas,
   tapa por inteiro (.tapada); tira a marca às outras. A de cima nunca fica
   tapada.
   Devolve: nada. */
function janelasTapadas(){
  const n=modalStack.length;
  const folhas=modalStack.map(L=>L&&L.el&&typeof L.el.querySelector==='function'?L.el.querySelector('.sheet'):null);
  const paradas=modalStack.map(janelaParada);
  const caixas=folhas.map((s,i)=>{
    if(!s||!paradas[i]||typeof s.getBoundingClientRect!=='function')return null;
    try{return s.getBoundingClientRect()}catch(e){return null}
  });
  const tapam=folhas.map((s,i)=>!!caixas[i]&&folhaOpaca(s));
  for(let k=0;k<n;k++){
    const el=modalStack[k]&&modalStack[k].el;
    if(!el||!el.classList||typeof el.classList.toggle!=='function')continue;
    let tapada=false;
    for(let j=k+1;j<n&&!tapada&&caixas[k];j++)tapada=tapam[j]&&caixaDentro(caixas[k],caixas[j]);
    el.classList.toggle('tapada',tapada);
  }
}
/* Uma folha que muda de tamanho pode passar a tapar outra, ou deixar de a
   tapar (o teclado, a rotação, o conteúdo que chega). O ResizeObserver
   responde depois do layout e antes de pintar: a marca acerta-se no mesmo
   fotograma. Sem ResizeObserver, fica o resize da janela. */
const _tapadasRO=typeof ResizeObserver==='function'?new ResizeObserver(()=>janelasTapadas()):null;
if(typeof window!=='undefined'&&typeof window.addEventListener==='function')window.addEventListener('resize',()=>janelasTapadas());
/* Espera que a folha acabe de entrar (folhaSobe, folhaEntra) para a dar
   como parada; sem movimento, já entrou. A rede do setTimeout é a de sempre:
   num separador escondido, ou com a entrada cortada pelo arrasto
   (.arrastou), o animationend não chega.
   Recebe: L — a camada acabada de abrir.
   Devolve: nada — põe L.entrou e volta a marcar as tapadas. */
function esperarEntrada(L){
  const s=L&&L.el&&typeof L.el.querySelector==='function'?L.el.querySelector('.sheet'):null;
  if(_tapadasRO&&s)try{_tapadasRO.observe(s)}catch(e){}
  if(!s||(typeof semMovimento==='function'&&semMovimento())){L.entrou=true;return}
  const entrou=()=>{if(L.entrou)return;L.entrou=true;janelasTapadas()};
  if(typeof s.addEventListener==='function')s.addEventListener('animationend',e=>{if(e&&e.target===s)entrou()});
  setTimeout(entrou,(typeof msDoToken==='function'?msDoToken('--lento',340):340)+120);
}
/* A janela que sai deixa de estar tapada (as de um X que fecha todas descem
   juntas, à vista) e de ser observada.
   Recebe: el — o elemento .modal que sai.
   Devolve: nada. */
function janelaDestapada(el){
  if(!el)return;
  if(el.classList&&typeof el.classList.remove==='function')el.classList.remove('tapada');
  const s=typeof el.querySelector==='function'?el.querySelector('.sheet'):null;
  if(_tapadasRO&&s)try{_tapadasRO.unobserve(s)}catch(e){}
}
/* A janela tem alterações por guardar? Só conta o que veio de um dedo ou de
   um teclado (tocado) e que ainda difere do que ela tinha ao abrir (snap), ou
   as capturas de ecrã escolhidas e por enviar (cloud/ajuda.js:capturasDaJanela).
   Recebe: L — a camada.
   Devolve: true se fechá-la deita trabalho fora. */
function porGuardar(L){
  return !!(L&&L.tocado&&((L.capturas&&L.capturas.itens.length)||(L.snap!=null&&L.el&&modalSnap(L.el)!==L.snap)));
}
/* As etiquetas que se tiram de todo o HTML que entra numa janela, por mais
   nenhuma razão senão defesa em profundidade: uma ação declarada chega às
   funções que recebem HTML (openModal, fillModal, confirmModal, pickModal), e
   quem conseguisse injetar HTML tinha nelas uma porta. Um <iframe srcdoc>
   corre qualquer script desta origem com acesso ao parent e ao armazenamento,
   e a CSP não o trava — o srcdoc herda-a e o script-src 'self' aceita os
   ficheiros da app; um http-equiv=refresh e um <base> navegam ou mudam o
   destino de todas as ligações; um object e um embed correm conteúdo. Nenhuma
   janela da app põe qualquer uma delas de propósito (procurado em web/), por
   isso tirá-las não muda nada do que se vê — e fecha a porta. A primeira
   defesa continua a ser o escape (formato.js:esc, formato.js:jsq). */
const ETIQUETAS_QUE_CORREM=/<\/?(?:iframe|meta|base|object|embed)\b[^>]*>/gi;
/* Tira de um HTML as etiquetas de cima.
   Recebe: h — o HTML (nulo vale vazio).
   Devolve: o mesmo HTML sem essas etiquetas. */
function semEtiquetasQueCorrem(h){return String(h==null?'':h).replace(ETIQUETAS_QUE_CORREM,'')}
/* Marca os campos de data vazios com data-vazio, para o Safari do iPhone lhes
   escrever «dd/mm/aaaa» (estilos.css, dentro de @supports
   (-webkit-touch-callout:none)). Um <input type="date"> ignora o placeholder:
   o Chrome e o Android escrevem o formato sozinhos, o iPhone deixa o campo em
   branco. Corre depois de cada corpo posto no DOM (fillModal, render, os
   repintes dos formulários) e a cada input/change num campo de data
   (eventos.js:datasVaziasDoEvento), que é o que tira a marca quando se escolhe
   uma data e a repõe quando se apaga.
   Recebe: raiz — o elemento onde procurar os campos, ou o próprio campo de
   data; com null não faz nada.
   Devolve: nada — põe ou tira o atributo data-vazio em cada campo de data
   (e só neles: o que não é um campo de data com atributos fica como está). */
function marcarDatasVazias(raiz){
  if(!raiz)return;
  const marca=e=>{if(!e||e.type!=='date'||typeof e.setAttribute!=='function')return;
    if(e.value)e.removeAttribute('data-vazio');else e.setAttribute('data-vazio','')};
  if(raiz.tagName==='INPUT'){marca(raiz);return}
  if(typeof raiz.querySelectorAll!=='function')return;
  [].slice.call(raiz.querySelectorAll('input[type=date]')).forEach(marca);
}
// Preenche uma janela já criada: título, corpo, menu do cabeçalho e rodapé —
// por omissão, Cancelar + Guardar (que chama o onSave da janela de cima).
// Recebe: el — o elemento da janela (vindo do modalLayer); title — o texto do título;
// body — HTML do corpo; foot (opcional) — HTML do rodapé (por omissão Cancelar+Guardar;
// SEM_RODAPE para uma janela que só se fecha no X, como a folha «Criar»);
// menuHtml (opcional) — HTML para o menu do cabeçalho.
// Devolve: nada — preenche a janela no DOM.
function fillModal(el,title,body,foot,menuHtml){
  el.querySelector('.head h2').textContent=title;
  el.querySelector('.body').innerHTML=semEtiquetasQueCorrem(body);
  if(typeof tornarFocavel==='function')tornarFocavel(el.querySelector('.body'));
  marcarDatasVazias(el.querySelector('.body'));
  el.querySelector('.head span').innerHTML=semEtiquetasQueCorrem(menuHtml||'');
  const pe=el.querySelector('.foot');
  pe.innerHTML=foot===SEM_RODAPE?'':semEtiquetasQueCorrem(foot||`<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="dados" data-click="onSave&&onSave()">Guardar</button>`);
  if(pe.classList)pe.classList.toggle('u-d-none',foot===SEM_RODAPE);
}
/* O rodapé de uma janela que não tem botões em baixo: escolhe-se no corpo e
   fecha-se no X (a folha «Criar», navegacao.js:abrirAdicionar). Uma marca, e
   não '': uma string vazia continua a querer dizer «o rodapé de omissão». */
const SEM_RODAPE='\u0000sem-rodape';

/* ================= A FICHA DE LEITURA =================
   Tocar num registo LÊ; editar é um passo deliberado.

   Antes, tocar abria o formulário: quarenta campos num contrato, vinte e um
   num imóvel, e o «Apagar» encostado ao título de uma janela que ninguém
   tinha pedido para abrir. Quem só queria saber quando acaba o contrato tinha
   de o procurar dentro de um formulário.

   Havia uma ficha só no código — propView, para quem colabora num imóvel sem
   poder editar. Isto é a generalização dela: um molde só, para não nascerem
   sete desenhos de ficha como tinham nascido três desenhos de porta. */

/* O corpo de uma ficha, a partir das linhas que lhe der quem a escreve.

   Uma linha sem valor não aparece — uma ficha mostra o que se sabe, e um
   rótulo com um traço à frente é ruído a fingir que é informação.
   Recebe: linhas — [{rotulo, valor, tipo}], com o valor já escrito e escapado
   por quem chama (é ele que sabe se é dinheiro, data ou nome). O tipo é
   'stat' (uma linha rótulo/valor, o normal), 'bloco' (o rótulo por cima e o
   valor por baixo, para texto comprido ou várias linhas), 'lista' (o rótulo
   por cima e, por baixo, linhas que se tocam — o valor é o contentor delas, com
   as suas classes, sem o texto pequeno do bloco: os anexos de um movimento) ou
   'nota' (só texto, sem rótulo). Aceita nulos e falsos no meio, para quem
   monta a lista poder escrever condições sem filtrar antes.
   Devolve: o HTML do corpo da ficha. */
function ficha(linhas){
  const html=(linhas||[]).filter(Boolean).map(function(l){
    const v=(l.valor==null?'':String(l.valor)).trim();
    if(!v)return '';
    if(l.tipo==='nota')return `<div class="hint">${v}</div>`;
    if(l.tipo==='bloco')return `<div><div class="flabel">${esc(l.rotulo||'')}</div><div class="small">${v}</div></div>`;
    if(l.tipo==='lista')return `<div><div class="flabel">${esc(l.rotulo||'')}</div>${v}</div>`;
    return `<div class="stat"><span>${esc(l.rotulo||'')}</span><b>${v}</b></div>`;
  }).join('');
  return `<div class="form">${html}</div>`;
}

/* O rodapé de uma ficha: fechar, e editar quando se pode.

   O «Editar» é primário porque é o que se quer a seguir a ler; e quando não
   se pode editar não há botão nenhum a prometê-lo, e o «Fechar», sozinho,
   passa a primário — o botão único de uma janela é azul em todas (decisão
   do Martinho no KAN-22). O que o segundo botão toca é uma camada, a não ser
   que o descritor diga outra coisa (editar.toca): o «Confirmar» de um
   planeado grava logo.
   Recebe: o descritor da ficha (o mesmo de abrirFicha).
   Devolve: o HTML do rodapé. */
function fichaRodape(o){
  return `<button type="button" class="btn${o.editar?'':' primary'}" data-toca="camada" data-click="closeModal()">Fechar</button>`+
    (o.editar?`<button type="button" class="btn primary" data-toca="${o.editar.toca||'camada'}" data-click="${o.editar.act}">${esc(o.editar.rotulo||'Editar')}</button>`:'');
}

/* Abre a ficha de leitura de um registo.

   O corpo e o título são FUNÇÕES, e não texto: quem guarda por cima da ficha
   (o formulário abre-se em cima dela) deixa-a a dizer o que já não é verdade.
   Assim a ficha volta a ler a base sozinha — ver, editar, e voltar ao que se
   estava a ver, já mudado.
   Recebe: o — {titulo, corpo, menu (opcional), editar (opcional) com
   {rotulo, act, toca (opcional)}, depois (opcional), nav (opcional)}, onde titulo, corpo e
   menu podem ser texto ou função, e depois é chamada com o corpo já no ecrã
   — é onde se pintam as coisas que o HTML sozinho não traz, como as
   miniaturas das fotos. Com nav, a ficha anda por uma lista (fichaComNav):
   nav é {ids, existe, vivo, rotulos}, e o.id é o registo à vista — as
   funções do descritor leem-no, e o editar pode ser um getter que também o lê.
   Devolve: a camada aberta. */
function abrirFicha(o){
  const t=x=>(typeof x==='function'?x():x)||'';
  const L=openModal(t(o.titulo),t(o.corpo),fichaRodape(o),t(o.menu));
  if(L)L.ficha=o;                  // é o que marca a camada como ficha, para o refrescarFichas a repintar
  if(L&&o.nav)fichaComNav(L);
  if(o.depois)try{o.depois()}catch(e){}
  return L;
}

/* Repinta as fichas abertas, para não ficarem a dizer o que já não é verdade.

   Corre no fim de cada render, que é o sinal que a app já dá quando alguma
   coisa mudou: guardar um formulário aberto por cima de uma ficha deixava-a
   com os valores de antes por baixo. Uma ficha que anda por uma lista
   acerta-a primeiro (fichaNavRefrescar): o que saiu da base ou da lista sai
   dela, e as setas dizem a conta nova.
   Devolve: nada. */
function refrescarFichas(){
  if(typeof modalStack==='undefined')return;
  const t=x=>(typeof x==='function'?x():x)||'';
  modalStack.forEach(function(L){
    if(!L||!L.ficha)return;
    if(L.ficha.nav)try{if(!fichaNavRefrescar(L))return}catch(e){}
    let corpo='';
    /* o registo pode ter sido apagado por baixo da ficha; quem apaga já fecha
       a janela, e aqui basta não repintar por cima do que está a sair */
    try{corpo=t(L.ficha.corpo)}catch(e){return}
    if(!corpo)return;
    fillModal(L.el,t(L.ficha.titulo),corpo,fichaRodape(L.ficha),t(L.ficha.menu));
    if(L.ficha.nav)fichaPintarNav(L);
    if(L.ficha.depois)try{L.ficha.depois()}catch(e){}
  });
}

/* ================= A FICHA ANDA PELA LISTA (KAN-187) =================
   Quem confere uma lista abre um registo, lê, e quer o seguinte sem fechar e
   voltar a tocar. Uma ficha aberta de uma lista (o descritor traz nav) leva
   no cabeçalho ‹ «k de N» ›, pela ordem da lista quando a janela abriu, que
   fica igual até fechar; deslizar o corpo para o lado faz o mesmo; ← e →
   também, sem fita. É o desenho da janela de um ticket de QA (KAN-168), com
   código da base: a pílula é do dev.
   Passar troca o registo na mesma janela (fichaMostrar): o título, o corpo, o
   menu ⋯ e o rodapé — o Editar — passam a ser os do registo à vista, e o
   refrescarFichas repinta esse. O que é apagado, ou deixa de passar na lista,
   sai da ordem (fichaNavViva); o que está à vista fica até se sair dele, e,
   apagado por baixo, dá o lugar ao que estava a seguir (fichaNavRefrescar). */
// o que nunca começa um deslize entre registos: os campos, o toque longo, quem tem gesto próprio e os menus
const FICHA_NAO_DESLIZA='input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-lp],[data-pointerdown],'+
  '[role="slider"],.selpop,.menupop,.ficha-vizinho';
let _fichaGesto=null;
/* Corre uma função do descritor com outro registo à vista (o vizinho que
   entra colado pinta-se com o corpo dele), e devolve o o.id ao que era.
   Recebe: o — o descritor; id — o registo; f — a função.
   Devolve: o que a função devolver. */
function fichaCom(o,id,f){
  const antes=o.id;o.id=id;
  try{return f()}finally{o.id=antes}
}
/* Prepara uma camada de ficha para andar pela lista: a marca da janela
   (estilos.css, o bloco da ficha que anda pela lista), o deslize no corpo,
   as setas, e o que se solta ao fechar.
   Recebe: L — a camada (com L.ficha.nav).
   Devolve: nada. */
function fichaComNav(L){
  const el=L.el;
  if(el&&el.classList)el.classList.add('ficha-nav-janela');
  const corpo=el&&typeof el.querySelector==='function'?el.querySelector('.body'):null;
  if(corpo&&typeof corpo.addEventListener==='function')corpo.addEventListener('pointerdown',fichaDeslizePousar);
  const antes=L.aoFechar;
  L.aoFechar=function(origem){
    if(_fichaGesto&&_fichaGesto.L===L)fichaDeslizeLargar();
    if(L.fichaCorrida){const c=L.fichaCorrida;L.fichaCorrida=null;try{c.cancelar()}catch(e){}}
    fichaTirarVizinho(L);
    if(typeof antes==='function')antes(origem);
  };
  fichaPintarNav(L);
}
/* Os registos por onde a ficha anda, sem os que já não existem ou já não
   passam na lista; o que está à vista fica enquanto existir.
   Recebe: L — a camada.
   Devolve: a lista dos ids (também guardada em nav.ids). */
function fichaNavViva(L){
  const o=L&&L.ficha,n=o&&o.nav;if(!n)return [];
  const ok=(f,id)=>{try{return !!f(id)}catch(e){return false}};
  n.ids=(n.ids||[]).filter(id=>id===o.id?ok(n.existe,id):ok(n.vivo,id));
  return n.ids;
}
/* Antes de repintar a ficha: o registo à vista foi apagado por baixo dela
   (outro aparelho, a sincronização)? Passa para o que ficou no lugar dele —
   o seguinte; no último, o anterior. Sem nenhum, fica como estava (quem apaga
   já fecha a janela). Com um dedo a meio de um deslize, ou uma viagem a
   correr, não se repinta agora: o render da sincronização não arranca o
   gesto a ninguém, e a viagem acaba a pintar o registo com a base de então
   (fichaMostrar).
   Recebe: L — a camada.
   Devolve: true se a ficha se pode repintar agora, false se não. */
function fichaNavRefrescar(L){
  const o=L.ficha,n=o.nav;
  if((_fichaGesto&&_fichaGesto.L===L&&_fichaGesto.ativo)||L.fichaCorrida)return false;
  let existe=false;try{existe=!!n.existe(o.id)}catch(e){}
  if(!existe){
    const i=(n.ids||[]).indexOf(o.id);
    const resto=(n.ids||[]).filter(id=>{if(id===o.id)return false;try{return !!n.vivo(id)}catch(e){return false}});
    if(resto.length){n.ids=resto;o.id=resto[Math.min(Math.max(i,0),resto.length-1)];}
  }
  fichaNavViva(L);
  return true;
}
/* As setas do cabeçalho de uma ficha que anda pela lista: a anterior, a
   posição («3 de 12», que o leitor de ecrã lê quando muda) e a seguinte.
   Botões de 44px, desligados (e não escondidos) nas pontas. Sem <span>: o
   fillModal escreve o menu no primeiro span do cabeçalho.
   Recebe: i — o lugar do registo (de 0); n — quantos há; r — os rótulos
   {grupo, anterior, seguinte}.
   Devolve: o HTML (texto). */
function fichaNavHtml(i,n,r){
  r=r||{};
  return `<div class="ficha-nav" role="group" aria-label="${esc(r.grupo||'Percorrer a lista')}">`+
    `<button type="button" class="ficha-nav-seta" data-nav="-1" data-toca="vista" data-click="fichaPassar(-1)" aria-label="${esc(r.anterior||'Anterior')}"${i>0?'':' disabled'}>${ic('chev',20)}</button>`+
    `<div class="ficha-nav-pos" aria-live="polite">${i+1} de ${n}</div>`+
    `<button type="button" class="ficha-nav-seta" data-nav="1" data-toca="vista" data-click="fichaPassar(1)" aria-label="${esc(r.seguinte||'Seguinte')}"${i<n-1?'':' disabled'}>${ic('chevR',20)}</button>`+
    `</div>`;
}
/* Põe (ou acerta) as setas no cabeçalho, logo antes do menu ⋯. Já lá
   estando, só mudam o desligado e a posição — o foco fica na seta que se
   tocou. Com um registo só (ou o à vista fora da lista), saem.
   Recebe: L — a camada.
   Devolve: nada. */
function fichaPintarNav(L){
  const o=L&&L.ficha,cab=L&&L.el&&typeof L.el.querySelector==='function'?L.el.querySelector('.head'):null;
  if(!o||!o.nav||!cab||typeof cab.querySelector!=='function')return;
  const ids=fichaNavViva(L),i=ids.indexOf(o.id),n=ids.length,el=cab.querySelector('.ficha-nav');
  if(n<2||i<0){if(el&&typeof el.remove==='function')el.remove();return}
  if(!el){
    const menu=cab.querySelector('.head > span')||cab.querySelector('span');
    if(menu&&typeof menu.insertAdjacentHTML==='function')menu.insertAdjacentHTML('beforebegin',fichaNavHtml(i,n,o.nav.rotulos));
    return;
  }
  [].slice.call(el.querySelectorAll('[data-nav]')).forEach(b=>{
    const d=Number(b.getAttribute('data-nav'));
    b.disabled=d<0?i<=0:i>=n-1;
  });
  const pos=el.querySelector('.ficha-nav-pos');
  if(pos)pos.textContent=(i+1)+' de '+n;
}
/* O registo ao lado do que a ficha mostra, pela ordem dela.
   Recebe: L — a camada; d — 1 (o seguinte) ou -1 (o anterior).
   Devolve: o id, ou null na ponta. */
function fichaVizinho(L,d){
  const o=L&&L.ficha;if(!o||!o.nav)return null;
  const ids=fichaNavViva(L),i=ids.indexOf(o.id),j=i+(d>0?1:-1);
  return i<0||j<0||j>=ids.length?null:ids[j];
}
/* Troca o registo que a ficha mostra, sem fechar nem abrir janela: o título,
   o corpo (do topo), o menu ⋯ e o rodapé passam a ser os dele, e as setas
   acertam-se. O foco que estava num nó que saiu (ou numa seta que ficou
   desligada na ponta) volta à janela.
   Recebe: L — a camada; id — o registo que passa a mostrar.
   Devolve: nada. */
function fichaMostrar(L,id){
  const o=L&&L.ficha;if(!o||!L.el)return;
  fichaTirarVizinho(L);
  const t=x=>(typeof x==='function'?x():x)||'';
  const corpo=fichaCom(o,id,()=>t(o.corpo));if(!corpo)return;
  o.id=id;
  L.title=t(o.titulo);
  fillModal(L.el,L.title,corpo,fichaRodape(o),t(o.menu));
  const b=typeof L.el.querySelector==='function'?L.el.querySelector('.body'):null;
  if(b)b.scrollTop=0;
  L.snap=modalSnap(L.el);L.tocado=false;
  fichaPintarNav(L);
  if(o.depois)try{o.depois()}catch(e){}
  if(typeof folhaOuvirToque==='function')folhaOuvirToque(L.el);
  try{
    const ativo=document.activeElement;
    if(!ativo||ativo===document.body||!document.contains(ativo)||ativo.disabled)focarModal(L.el);
  }catch(e){}
}
/* As setas do cabeçalho: o registo anterior ou o seguinte, com a fita
   (fichaCorrer). Uma seta tocada a meio de uma viagem acaba essa primeiro.
   Recebe: d — 1 (o seguinte) ou -1 (o anterior).
   Devolve: true se passou. */
function fichaPassar(d){
  const L=modalTop();
  if(!L||!L.ficha||!L.ficha.nav)return false;
  fichaPararCorrida(L);
  const id=fichaVizinho(L,d);if(!id)return false;
  fichaCorrer(L,id,d>0?1:-1,0,false);
  return true;
}
/* ← e → passam de registo na ficha de cima, sem fita (um atalho de teclado
   não anima). Não num campo, nem com uma tecla de modo, nem com um menu aberto.
   Recebe: e — o keydown (ouvido no documento).
   Devolve: true se passou. */
function fichaTecla(e){
  if(!e||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return false;
  const L=modalTop();
  if(!L||!L.ficha||!L.ficha.nav||_fichaGesto)return false;
  const alvo=e.target;
  if(alvo&&(/^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName||'')||alvo.isContentEditable))return false;
  if(typeof document.querySelector==='function'&&document.querySelector('.menupop.on,.selpop.on'))return false;
  const id=fichaVizinho(L,e.key==='ArrowRight'?1:-1);if(!id)return false;
  if(typeof e.preventDefault==='function')e.preventDefault();
  fichaPararCorrida(L);
  fichaMostrar(L,id);
  return true;
}
/* As peças da fita: o corpo (o que rola), o que ele mostra (o primeiro
   filho, que não seja um vizinho) e o passo (a largura do corpo).
   Recebe: L — a camada.
   Devolve: {corpo, atual, w}, ou null. */
function fichaPecas(L){
  const corpo=L&&L.el&&typeof L.el.querySelector==='function'?L.el.querySelector('.body'):null;
  let atual=corpo?corpo.firstElementChild:null;
  while(atual&&atual.classList&&atual.classList.contains('ficha-vizinho'))atual=atual.nextElementSibling;
  if(!corpo||!atual||typeof atual.animate!=='function')return null;
  return {corpo,atual,w:corpo.clientWidth||0};
}
/* Pinta o registo vizinho ao lado do que se vê, para entrar colado a ele
   (como o vizinho dos tickets e dos separadores): o corpo dele, inerte e
   escondido do leitor de ecrã, à altura do que se vê do corpo e com a
   largura do que se vê, a um passo para o lado d. Já pintado para esse
   registo e esse lado, fica.
   Recebe: L — a camada; id — o vizinho; d — 1 (à direita) ou -1 (à esquerda); pc — de fichaPecas.
   Devolve: o elemento do vizinho. */
function fichaPintarVizinho(L,id,d,pc){
  let v=L.fichaViz;
  if(v&&v.getAttribute('data-id')===String(id)&&Number(v.getAttribute('data-d'))===d)return v;
  fichaTirarVizinho(L);
  const t=x=>(typeof x==='function'?x():x)||'';
  v=document.createElement('div');
  v.className='ficha-vizinho';
  v.setAttribute('aria-hidden','true');
  v.setAttribute('inert','');
  v.setAttribute('data-id',String(id));
  v.setAttribute('data-d',String(d));
  v.innerHTML=semEtiquetasQueCorrem(fichaCom(L.ficha,id,()=>t(L.ficha.corpo)));
  let topo=0,esq=0;
  try{const cs=getComputedStyle(pc.corpo);topo=parseFloat(cs.paddingTop)||0;esq=parseFloat(cs.paddingLeft)||0}catch(e){}
  v.style.top=(pc.corpo.scrollTop+topo)+'px';
  v.style.left=(pc.atual.offsetLeft||esq)+'px';
  v.style.width=(pc.atual.offsetWidth||Math.max(0,pc.w-2*esq))+'px';
  v.style.height=Math.max(0,pc.corpo.clientHeight-topo)+'px';
  v.style.transform='translateX('+(d*pc.w)+'px)';
  pc.corpo.appendChild(v);
  L.fichaViz=v;
  return v;
}
/* Tira o vizinho pintado (largou-se, virou-se, ou a janela fechou).
   Recebe: L — a camada.
   Devolve: nada. */
function fichaTirarVizinho(L){
  const v=L&&L.fichaViz;
  if(L)L.fichaViz=null;
  if(v&&v.parentNode)v.parentNode.removeChild(v);
}
/* A viagem até outro registo, com o vizinho colado (a fita das fotos,
   anexos.js:fotoCorrer, e a dos tickets): o que se vê sai para um lado e o
   vizinho entra do outro. Pelas setas parte parada, no --lento e na
   --curva-fita; largada por um dedo já vem a andar, e acaba no --medio e na
   --curva-entra. No fim a ficha passa a mostrar o registo de verdade
   (fichaMostrar) no mesmo instante em que o vizinho sai. Sem movimento,
   troca logo.
   Recebe: L — a camada; id — para onde vai; d — 1 (vem da direita) ou -1
   (da esquerda); desde — px de onde o que se vê parte; largado — true se
   foi um dedo a largar.
   Devolve: nada. */
function fichaCorrer(L,id,d,desde,largado){
  const pc=fichaPecas(L);
  if(!pc||!pc.w||semMovimento())return fichaMostrar(L,id);
  const v=fichaPintarVizinho(L,id,d,pc);
  pc.atual.style.transform='';v.style.transform='';
  const dur=largado?msDoToken('--medio',200):msDoToken('--lento',340);
  const curva=largado?tokenTexto('--curva-entra','cubic-bezier(0,0,.2,1)'):tokenTexto('--curva-fita','cubic-bezier(.4,0,.2,1)');
  const de=desde||0,op={duration:dur,easing:curva,fill:'forwards'};
  const a1=pc.atual.animate([{transform:'translateX('+de+'px)'},{transform:'translateX('+(-d*pc.w)+'px)'}],op);
  const a2=v.animate([{transform:'translateX('+(de+d*pc.w)+'px)'},{transform:'translateX(0px)'}],op);
  const c={};
  const solta=()=>{try{a1.cancel()}catch(e){}try{a2.cancel()}catch(e){}};
  c.acabar=()=>{if(L.fichaCorrida!==c)return;L.fichaCorrida=null;solta();fichaMostrar(L,id)};
  c.cancelar=()=>{if(L.fichaCorrida===c)L.fichaCorrida=null;solta();fichaTirarVizinho(L)};
  L.fichaCorrida=c;
  a1.onfinish=c.acabar;
  // a rede de sempre: num separador escondido o onfinish não chega
  setTimeout(c.acabar,dur+120);
}
/* O que se vê volta ao sítio, de onde o dedo o deixou (--medio,
   --curva-entra, como o regresso dos separadores e das fotos), e o vizinho
   volta para fora com ele.
   Recebe: L — a camada; desl — px a que estava; d — o lado do vizinho (0 sem nenhum).
   Devolve: nada. */
function fichaAssentar(L,desl,d){
  const pc=fichaPecas(L),v=L.fichaViz;
  if(pc)pc.atual.style.transform='';
  if(v)v.style.transform='translateX('+(d*(pc?pc.w:0))+'px)';
  if(!pc||!desl||semMovimento()){fichaTirarVizinho(L);return}
  const dur=msDoToken('--medio',200),op={duration:dur,easing:tokenTexto('--curva-entra','cubic-bezier(0,0,.2,1)')};
  const a1=pc.atual.animate([{transform:'translateX('+desl+'px)'},{transform:'none'}],op);
  const a2=v&&d?v.animate([{transform:'translateX('+(desl+d*pc.w)+'px)'},{transform:'translateX('+(d*pc.w)+'px)'}],op):null;
  const c={};
  const solta=()=>{try{a1.cancel()}catch(e){}try{if(a2)a2.cancel()}catch(e){}};
  c.acabar=()=>{if(L.fichaCorrida!==c)return;L.fichaCorrida=null;solta();fichaTirarVizinho(L)};
  c.cancelar=c.acabar;
  L.fichaCorrida=c;
  a1.onfinish=c.acabar;
  setTimeout(c.acabar,dur+120);
}
/* Acaba já a viagem (ou o regresso) em curso: uma seta, uma tecla ou um
   dedo a meio dela — chega ao fim de uma vez.
   Recebe: L — a camada.
   Devolve: nada. */
function fichaPararCorrida(L){
  const c=L&&L.fichaCorrida;
  if(c)c.acabar();
}
/* O dedo (ou a caneta) pousou no corpo de uma ficha que anda pela lista:
   talvez seja um deslize de lado. O gesto decide-se aos 10px
   (fichaDeslizeMove) — na vertical é a rolagem do corpo ou a folha a fechar
   (folhaPousar), na horizontal é dele; um que começa num campo, num menu, no
   que tem toque longo ou gesto próprio, ou no que rola de lado, nunca é
   dele. O rato não arrasta (seleciona texto). Um dedo que pousa a meio de
   uma viagem acaba-a.
   Recebe: e — o pointerdown no .body.
   Devolve: nada — liga os ouvintes do documento. */
function fichaDeslizePousar(e){
  if(_fichaGesto||!e||e.button>0||e.isPrimary===false||AVISO_PONTEIROS.indexOf(e.pointerType)<0)return;
  const L=modalTop();
  if(!L||!L.ficha||!L.ficha.nav||!L.el)return;
  const corpo=e.currentTarget,alvo=e.target;
  if(!corpo||!alvo||typeof alvo.closest!=='function'||alvo.closest(FICHA_NAO_DESLIZA))return;
  if(typeof L.el.contains==='function'&&!L.el.contains(corpo))return;
  for(let x=alvo;x&&x!==corpo;x=x.parentElement)if(typeof sepRolaDeLado==='function'&&sepRolaDeLado(x))return;
  fichaPararCorrida(L);
  if(fichaNavViva(L).length<2)return;
  _fichaGesto={L,corpo,id:e.pointerId,x0:e.clientX,y0:e.clientY,ativo:false,desl:0,d:0,alvo:null,w:0,vx:0,xa:e.clientX,ta:Date.now(),mexe:false};
  document.addEventListener('pointermove',fichaDeslizeMove);
  document.addEventListener('pointerup',fichaDeslizeFim);
  document.addEventListener('pointercancel',fichaDeslizeFim);
}
/* O dedo andou: aos 10px decide-se o eixo — na vertical o gesto larga-se
   (é a rolagem, ou a folha); na horizontal é dele, e a folga de decidir não
   conta (arranca colado ao dedo). O que se vê segue o dedo e o vizinho desse
   lado entra colado (fichaPintarVizinho); na ponta não há vizinho e resiste
   (avisoElastico, a curva do sepElastico). Sem movimento não segue o dedo.
   Recebe: e — o pointermove.
   Devolve: nada. */
function fichaDeslizeMove(e){
  const g=_fichaGesto;
  if(!g||e.pointerId!==g.id)return;
  if(modalTop()!==g.L)return fichaDeslizeFim({type:'pointercancel',pointerId:g.id});
  let dx=e.clientX-g.x0;const dy=e.clientY-g.y0;
  if(!g.ativo){
    if(Math.abs(dx)<=10&&Math.abs(dy)<=10)return;
    if(Math.abs(dy)>=Math.abs(dx)){fichaDeslizeLargar();return}
    const pc0=fichaPecas(g.L);
    if(!pc0||!pc0.w){fichaDeslizeLargar();return}
    g.ativo=true;
    g.x0+=dx<0?-10:10;dx=e.clientX-g.x0;
    g.w=pc0.w;g.mexe=!semMovimento();
    try{g.corpo.setPointerCapture(g.id)}catch(x){}
    closePops();
    if(g.corpo.classList)g.corpo.classList.add('ficha-a-deslizar');
  }
  const agora=Date.now(),dt=agora-g.ta;
  // a velocidade dos últimos instantes, alisada: é ela que diz se foi um sacudir
  if(dt>0)g.vx=.6*((e.clientX-g.xa)/dt)+.4*g.vx;
  g.xa=e.clientX;g.ta=agora;
  const d=dx<0?1:-1,alvo=dx?fichaVizinho(g.L,d):null;
  g.alvo=alvo;g.d=alvo?d:0;
  g.desl=alvo?dx:avisoElastico(dx,g.w);
  if(!g.mexe)return;
  const pc=fichaPecas(g.L);if(!pc)return;
  if(alvo){
    const v=fichaPintarVizinho(g.L,alvo,d,pc);
    v.style.transform='translateX('+(g.desl+d*pc.w)+'px)';
  }else fichaTirarVizinho(g.L);
  pc.atual.style.transform='translateX('+g.desl+'px)';
}
/* Tira os ouvintes do deslize e esquece-o.
   Devolve: o gesto que estava em curso (ou null). */
function fichaDeslizeLargar(){
  const g=_fichaGesto;
  document.removeEventListener('pointermove',fichaDeslizeMove);
  document.removeEventListener('pointerup',fichaDeslizeFim);
  document.removeEventListener('pointercancel',fichaDeslizeFim);
  _fichaGesto=null;
  if(g&&g.corpo&&g.corpo.classList)g.corpo.classList.remove('ficha-a-deslizar');
  return g;
}
/* O dedo saiu: passado um quarto da largura, ou com um sacudir, vira para o
   vizinho (fichaCorrer, a partir de onde o dedo o deixou; a regra das fotos,
   anexos.js:fotoDecide); antes disso, ou com um pointercancel, volta ao
   sítio (fichaAssentar). O clique que o browser dá a seguir a um deslize
   engole-se (o mesmo do arrasto da folha).
   Recebe: e — o pointerup ou o pointercancel.
   Devolve: nada. */
function fichaDeslizeFim(e){
  const g=_fichaGesto;
  if(!g||(e&&e.pointerId!==g.id))return;
  fichaDeslizeLargar();
  if(!g.ativo)return;
  _folhaEngole=Date.now()+350;
  const vira=!!(e&&e.type!=='pointercancel'&&g.alvo&&fotoDecide(g.desl,g.w,g.vx)===g.d);
  if(!vira)return fichaAssentar(g.L,g.mexe?g.desl:0,g.d);
  if(!g.mexe)return fichaMostrar(g.L,g.alvo);
  fichaCorrer(g.L,g.alvo,g.d,g.desl,true);
}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('keydown',fichaTecla);

/* o botão “voltar” do Android fecha primeiro o que estiver aberto (janela ou menu).
   Uma única sentinela no histórico enquanto houver camadas: voltar fecha a de cima
   e volta a armar a sentinela se ainda restarem; sem nada aberto, sai da app. */
let _histOn=false;
// Arma a sentinela no histórico (uma só de cada vez, via _histOn) para o
// "voltar" do Android cair no popstate abaixo em vez de sair da app.
// Devolve: nada — empurra a entrada sentinela para o history.
function pushHist(){if(_histOn)return;try{history.pushState({gi:1},'');_histOn=true}catch(e){}}
window.addEventListener('popstate',()=>{
  _histOn=false;
  closePops();
  const drawer=document.body.classList.contains('open');
  if(drawer||modalStack.length){
    if(drawer)closeDrawer(true);else closeModal('voltar');
    if(document.body.classList.contains('open')||modalStack.length)pushHist();
  }else if(typeof setPage!=='undefined'&&setPage){
    /* dentro de uma subpágina de Definições, voltar sobe a Definições — o
       sistema e o botão no ecrã deixam de se contradizer */
    setPage='';render();try{window.scrollTo(0,0)}catch(e){}
  }else{
    try{history.back()}catch(e){}
  }
});
/* Abre uma janela nova por cima do que houver: a anterior desce na pilha
   (demote), o scroll da página tranca e a sentinela do "voltar" arma-se.
   Tira também um retrato do formulário (snap), para o closeModal saber se
   há alterações por deitar fora. Devolve a camada, com onSave a null —
   quem chama define-o depois.
   Recebe: title — o texto do título; body — HTML do corpo; foot (opcional) —
   HTML do rodapé (por omissão Cancelar+Guardar); menuHtml (opcional) — HTML do
   menu do cabeçalho.
   Devolve: a camada criada ({el,title,onSave,snap,tocado,gatilho}), com onSave
   a null — quem chama define-o, e pode pôr-lhe um aoFechar, que o closeModal
   corre quando ela sai, com a origem do fecho ('' sem ela). */
function openModal(title,body,foot,menuHtml){
  closePops();
  _saidaAte=0;                     // a janela nova é a que se vê: os toques são para ela
  const top=modalTop();if(top)demote(top.el);
  const el=modalLayer();document.body.appendChild(el);
  const L={el,title,onSave:null,gatilho:document.activeElement,tocado:false};modalStack.push(L);lockPage();pushHist();
  fillModal(el,title,body,foot,menuHtml);
  el.querySelector('.body').scrollTop=0;
  L.snap=modalSnap(el);           // o que a janela tinha ao abrir
  /* só conta como "mexido" o que vier de um dedo ou de um teclado a sério
     (isTrusted): os valores automáticos que a app preenche depois de abrir
     — a renda sugerida, o email da conta — não são trabalho de ninguém, e
     perguntavam "queres sair?" a quem nunca tocou em nada */
  el.addEventListener('input',e=>{if(e.isTrusted)L.tocado=true},true);
  el.addEventListener('change',e=>{if(e.isTrusted)L.tocado=true},true);
  setaDaPilha();                   // por cima de outra: a seta para trás, e o X que fecha todas
  esperarEntrada(L);               // parada só depois de entrar: até lá, a de baixo vê-se
  janelasTapadas();
  focarModal(el);                  // o foco entra na janela, não fica atrás do véu
  avisoAcimaDoRodape();            // um aviso ainda no ecrã sobe, para não tapar o rodapé
  avisoQuandoAssentar();           // e outra vez quando a folha parar de deslizar
  return L;
}
// leva o foco para dentro da janela, para o teclado e os leitores de ecrã não ficarem atrás do véu
// Recebe: el — o elemento da janela cujo .sheet recebe o foco.
// Devolve: nada — move o foco para dentro da janela.
function focarModal(el){try{el.querySelector('.sheet').focus()}catch(e){}}
/* substitui o conteúdo da janela de cima (sem empilhar)
   Recebe: title — o texto do título; body — HTML do corpo; foot (opcional) —
   HTML do rodapé (por omissão Cancelar+Guardar); menuHtml (opcional) — HTML do
   menu do cabeçalho.
   Devolve: a camada de cima já com o conteúdo novo — ou a que o openModal
   criar, se não houver nenhuma aberta. */
function setModal(title,body,foot,menuHtml){
  const t=modalTop();if(!t)return openModal(title,body,foot,menuHtml);
  closePops();t.title=title;t.onSave=null;fillModal(t.el,title,body,foot,menuHtml);
  t.snap=modalSnap(t.el);   // conteúdo novo, base de comparação nova
  t.tocado=false;
  return t;
}
/* Fechar por um caminho de abandono (toque no fundo, X, Escape, voltar,
   arrastar a folha para baixo) com alterações por guardar pergunta primeiro. Foi um dos achados mais
   sérios da auditoria de UX: um dedo mal posto no véu escurecido deitava
   fora um contrato meio-preenchido, sem uma palavra. Guardar e Cancelar
   continuam a fechar sem perguntar — são decisões, não acidentes.
   (Sob automação, navigator.webdriver salta a pergunta: o percurso de
   testes não tem dedos mal postos.) */
let _forcaFecho=false;
/* Enquanto uma janela ainda sai do ecrã (fecharComSaida), a de baixo já é a
   de cima e o X dela está no mesmo sítio: um segundo toque impaciente no X
   fechava-a também, e um terceiro abria o «Sair sem guardar?» da que estava
   por baixo de todas, com a primeira ainda à vista (KAN-140). Até ao fim da
   saída, os cliques de um dedo ou de um rato engolem-se (o ouvinte no fim do
   ficheiro); o teclado e o «voltar» continuam, que são gestos deliberados. */
let _saidaAte=0;
/* Até quando se engolem os toques depois de uma janela fechar: o tempo da
   saída desenhada (o --medio e a folga do fecharComSaida); sem movimento,
   a janela sai logo e nada se engole.
   Recebe: agora — ms.
   Devolve: ms (agora, sem movimento). */
function saidaAte(agora){
  if(typeof semMovimento==='function'&&semMovimento())return agora;
  return agora+(typeof msDoToken==='function'?msDoToken('--medio',200):200)+120;
}
/* O clique chega a meio da saída de uma janela? Então não é para o que ficou
   por baixo: engole-se. Sob automação (navigator.webdriver) não — o percurso
   de testes fecha e toca logo a seguir, de propósito.
   Recebe: e — o evento do clique; agora — ms.
   Devolve: true se o clique se engole. */
function cliqueASair(e,agora){
  return !!e&&e.isTrusted===true&&agora<_saidaAte&&!navigator.webdriver;
}
/* Tira uma janela do ecrã com a saída desenhada (index.html:.modal.sai).
   Troca .open por .sai — as consultas a .modal.open deixam de a ver no
   mesmo instante — e remove o nó quando a animação acabar. Os ids saem já:
   o promote devolve os da janela de baixo, e duas janelas com #modalBody
   durante 200ms davam um getElementById errado. A rede do setTimeout é a
   de sempre: num separador escondido a animação não corre e o
   animationend nunca chega.
   Recebe: el — o elemento .modal a tirar do ecrã.
   Devolve: nada — anima a saída e remove o nó do documento no fim. */
function fecharComSaida(el){
  janelaDestapada(el);
  if(typeof semIds==='function')semIds(el);
  if(typeof semMovimento==='function'&&semMovimento()){el.remove();return}
  el.classList.remove('open');el.classList.add('sai');
  el.setAttribute('aria-hidden','true');try{el.inert=true}catch(e){}
  let feito=false;
  const fora=()=>{if(feito)return;feito=true;try{el.remove()}catch(x){}};
  const s=el.querySelector('.sheet');
  if(s)s.addEventListener('animationend',fora,{once:true});
  setTimeout(fora,(typeof msDoToken==='function'?msDoToken('--medio',200):200)+120);
}
/* Fecha a janela de cima. `origem` diz por onde se saiu ('fundo', 'x',
   'esc', 'voltar' — o do Android e a seta das janelas empilhadas —,
   'arrasto' — a folha largada em baixo, folhaFecha): esses
   caminhos de abandono, com alterações por guardar, abrem primeiro a
   pergunta "Sair sem guardar?". Sem origem (Guardar, Cancelar), fecha sem
   perguntar — são decisões, não acidentes.
   O X ('x') com duas ou mais janelas fecha todas de uma vez (fecharTodas,
   KAN-180); os outros caminhos continuam a ser um passo atrás. Na própria
   pergunta, o X é o caminho seguro: fecha só a pergunta, nunca tudo.
   Recebe: origem (opcional) — string com o caminho de saída ('fundo', 'x',
   'esc', 'voltar', 'arrasto'); presente, e havendo alterações, abre
   primeiro a pergunta.
   Devolve: nada — tira a janela da pilha e repõe a de baixo (ou o foco no gatilho). */
function closeModal(origem){
  closePops();
  const L=modalTop();
  if(L&&origem==='x'&&modalStack.length>1&&!_forcaFecho){
    if(L.pergunta)return closeModal();   // continuar a editar
    return fecharTodas(origem);
  }
  if(L&&!_forcaFecho&&typeof origem==='string'&&porGuardar(L)&&!navigator.webdriver){
    perguntarSair(false);
    return;
  }
  const M=modalStack.pop();lockPage();if(!M)return;
  /* o que a camada prendeu enquanto esteve aberta (o object URL de uma imagem,
     anexos.js:openFileMeta) solta-se com ela */
  if(typeof M.aoFechar==='function')try{M.aoFechar(typeof origem==='string'?origem:'')}catch(e){}
  /* sem janela nenhuma não há formulário: os anexos pendentes deixam de ser
     poupados (anexos.js:esquecerPendentes) */
  if(!modalStack.length)esquecerPendentes();
  fecharComSaida(M.el);
  _saidaAte=saidaAte(Date.now());   // os toques a meio da saída não chegam ao que fica por baixo
  avisoAcimaDoRodape();            // sem rodapé por baixo, o aviso volta ao sítio
  avisoQuandoAssentar();
  const top=modalTop();
  if(top){promote(top.el);setaDaPilha();janelasTapadas();focarModal(top.el)}
  else{try{M.gatilho&&M.gatilho.focus&&M.gatilho.focus()}catch(e){}}
}
/* A pergunta «Sair sem guardar?», por cima da janela de cima. A pergunta
   veste o tema da app, não o do browser. Abrir a pergunta por cima também
   rearma o histórico (openModal→pushHist), por isso o "voltar" que trouxe
   até aqui fica tratado sozinho. O caminho seguro é o primário (o canvas,
   M-Visita): quem carregou no X por engano continua com um toque; sair é a
   escolha deliberada. O X, a seta, o véu, o Escape e o «voltar» da pergunta
   são também o caminho seguro (fecham só a pergunta: closeModal).
   Recebe: todas — true quando a pergunta vem do X que fecha a pilha toda
   (fecharTodas), e é pelas alterações de qualquer uma das janelas abertas.
   Devolve: nada — abre a pergunta, marcada na camada (pergunta: 'uma' ou
   'todas') para o _sairSemGuardar e o X dela. */
function perguntarSair(todas){
  const L=openModal('Sair sem guardar?',
    `<div class="hint u-fs-14px">${todas?'Tens alterações por guardar nas janelas abertas.':'Tens alterações por guardar nesta janela.'} Se saíres agora, perdes estas alterações.</div>`,
    `<button class="btn" data-toca="camada" data-click="_sairSemGuardar()">Sair sem guardar</button>
       <button class="btn primary" data-toca="camada" data-click="closeModal()">Continuar a editar</button>`);
  if(L)L.pergunta=todas?'todas':'uma';
}
// resposta ao "Sair sem guardar": fecha a pergunta e a janela por baixo (ou,
// vinda do X de uma pilha, todas as janelas), sem voltar a perguntar
// Devolve: nada — fecha as janelas.
function _sairSemGuardar(){
  const L=modalTop(),todas=!!(L&&L.pergunta==='todas');
  _forcaFecho=true;
  try{
    if(todas)fecharTodas('x');      // a pergunta e todas as que estavam por baixo
    else{closeModal();closeModal()}   // a pergunta e a janela por baixo
  }finally{_forcaFecho=false}
}
/* O X de uma pilha de janelas: fecha todas de uma vez (KAN-180). Se alguma
   tiver alterações por guardar, pergunta uma vez (perguntarSair(true)) e
   «Continuar a editar» deixa tudo como estava. Saem todas ao mesmo tempo,
   pela saída de cada uma (fecharComSaida), sem a de baixo voltar a acender
   pelo meio (sem promote): é a pilha inteira que desce. Cada camada corre o
   seu aoFechar com a origem, como no closeModal. Os toques a meio da saída
   engolem-se (o _saidaAte, KAN-140): o que fica por baixo é a página, e o
   X estava em cima dela. Se um aoFechar abrir uma janela nova pelo caminho
   (a pergunta das apresentações), fica essa à frente.
   Recebe: origem — o caminho do fecho ('x'), passado a cada aoFechar.
   Devolve: nada — esvazia a pilha (ou abre a pergunta) e devolve o foco a
   quem abriu a primeira janela. */
function fecharTodas(origem){
  closePops();
  if(!_forcaFecho&&!navigator.webdriver&&modalStack.some(porGuardar)){perguntarSair(true);return}
  const todas=modalStack.slice(),base=todas[0];
  for(let i=todas.length-1;i>=0;i--){
    const M=todas[i],k=modalStack.indexOf(M);
    if(k<0)continue;               // um aoFechar de cima já a fechou
    modalStack.splice(k,1);
    if(typeof M.aoFechar==='function')try{M.aoFechar(typeof origem==='string'?origem:'')}catch(e){}
    fecharComSaida(M.el);
  }
  lockPage();
  avisoAcimaDoRodape();
  avisoQuandoAssentar();
  const top=modalTop();
  if(top){promote(top.el);setaDaPilha();janelasTapadas();focarModal(top.el);return}
  esquecerPendentes();
  _saidaAte=saidaAte(Date.now());
  try{base&&base.gatilho&&base.gatilho.focus&&base.gatilho.focus()}catch(e){}
}
// despeja a pilha inteira de janelas (closeModal sem origem: fecha sem perguntar)
// Devolve: nada — fecha todas as janelas da pilha.
function closeAllModals(){while(modalStack.length)closeModal()}
/* O valor de um campo do formulário, pelo id.
   Recebe: id — o id do campo.
   Devolve: o valor (texto); '' se o campo não existir. */
const val=id=>{const e=document.getElementById(id);return e?e.value:''};
/* A caixa de marcar está marcada?
   Recebe: id — o id da caixa.
   Devolve: true/false; false se não existir. */
const chk=id=>{const e=document.getElementById(id);return e?!!e.checked:false};
/* O botão diz o verbo da ação e veste-se de perigo quando destrói: um
   "Confirmar" primário igual ao Guardar convidava ao reflexo justamente
   onde não há undo.
   Recebe: title — o título da pergunta (a começar por Apagar/Remover/Eliminar/
   Terminar, o botão fica vermelho e usa esse verbo); text — HTML com a
   explicação do que se perde; cb — função corrida só se a pessoa confirmar.
   Devolve: nada — abre a janela de confirmação. */
function confirmModal(title,text,cb){
  const verbo=(/^(Apagar|Remover|Eliminar|Terminar)\b/.exec(title)||[])[1];
  openModal(title,`<div class="hint u-fs-14px">${text}</div>`,
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn ${verbo?'danger':'primary'}" data-toca="dados" data-click="_ok()">${verbo||'Confirmar'}</button>`);
  _ok=()=>{closeModal();cb()};
}
/* Desfazer em vez de (ou além de) confirmar. A confirmação trava o engano
   de quem lê; o Anular salva o engano de quem confirmou por hábito. O
   apagado sai já do ecrã e dos cálculos — só a ressurreição fica à mão,
   seis segundos. `aoExpirar` liquida o que não se pode desfazer (blobs no
   IndexedDB) só quando a janela fecha sem cliques. */
let _desfazer=null;
/* Toast com "Anular" durante seis segundos. `restaurar` repõe os dados (a
   gravação e o repinte vêm por acréscimo) se o anular for clicado;
   `aoExpirar` corre quando o prazo passa sem clique — ou quando outro
   desfazer atropela este — e é aí que se liquida o que não volta.
   Recebe: msg — o texto do toast; restaurar — função que repõe os dados quando
   o Anular é clicado; aoExpirar (opcional) — função corrida quando o prazo
   passa sem clique, ou quando outro desfazer atropela este.
   Devolve: nada — mostra o toast e arma o prazo de seis segundos.
   O prazo é o dos 6400ms desde o apagar (o toast sai aos 6000, e os 400 de
   folga apanham o toque do último instante). Com o dedo pousado no toast
   (avisoPousar) o prazo espera: o «Anular» não pode ficar à vista depois de
   o que não volta já ter sido liquidado. Se o dedo o devolve ao sítio, o
   toast ganha o tempo que esteve seguro e o prazo anda com ele (o `segura`
   recebe esse acréscimo); se o afasta, o prazo é o de sempre — fechar o
   cartão não anula nem antecipa nada. */
function comDesfazer(msg,restaurar,aoExpirar){
  if(_desfazer&&_desfazer.expira)_desfazer.expira();   // o anterior liquida-se
  const eu={expira:aoExpirar||null,fim:Date.now()+6400,preso:false,h:0};_desfazer=eu;
  // o prazo chegou: liquida, a não ser que o dedo esteja no toast ou que o fim tenha andado
  const vence=()=>{
    if(_desfazer!==eu||eu.preso)return;
    const falta=eu.fim-Date.now();
    if(falta>0){clearTimeout(eu.h);eu.h=setTimeout(vence,falta);return}
    _desfazer=null;if(eu.expira)eu.expira();
  };
  toast(msg,{rotulo:'Anular',ms:6000,fn(){
    if(_desfazer===eu)_desfazer=null;
    restaurar();save();try{buildNav()}catch(e){}render();toast('Anulado.');
  },segura(sim,mais){
    if(sim){eu.preso=true;return}
    eu.preso=false;eu.fim+=mais||0;clearTimeout(eu.h);vence();
  }});
  eu.h=setTimeout(vence,6400);
}

/* O aviso de um registo acabado de adicionar leva «Ver» (o ticket de QA
   cda8e547): seis segundos, como o «Anular», e tocar nele vai ao separador
   do registo e abre a ficha dele. A base não chama funções de serviço: quem
   adiciona passa a ficha em `abrir` (o txView, o ctView…), e esse é o
   próprio serviço. O «Ver» só aparece quando cabe: o separador está ligado
   nesta conta, e o que está aberto são só fichas (de leitura) — por cima de
   um formulário, ou de uma pergunta que a app acabou de abrir (as prestações
   em falta de uma hipoteca), o aviso é o de sempre, sem botão. O mesmo ao
   tocar: se entretanto se abriu um formulário, o «Ver» não navega por baixo
   dele. Mudar de separador fecha primeiro as fichas abertas (são do ecrã de
   onde se sai, e não têm nada por guardar); no mesmo separador, a ficha nova
   abre por cima. Um go recusado (navegacao.js:go, o separador de um serviço
   desligado) fica onde está, e a ficha não abre.
   Recebe: m — a frase do aviso («Imóvel adicionado.»); separador — o id do
   separador do registo (navegacao.js:TABS); abrir — função sem argumentos
   que abre a ficha do registo.
   Devolve: nada — mostra o aviso, com ou sem «Ver». */
function avisoComVer(m,separador,abrir){
  const cabe=()=>(typeof separadorLigado!=='function'||separadorLigado(separador))&&modalStack.every(L=>!!(L&&L.ficha));
  if(typeof abrir!=='function'||!cabe())return toast(m);
  toast(m,{rotulo:'Ver',ms:6000,fn(){
    if(!cabe())return;
    if(tab!==separador){closeAllModals();go(separador);if(tab!==separador)return}
    abrir();
  }});
}

/* quanto tempo fica um aviso com «Pedir ajuda» (ms): a frase de uma falha é
   comprida, e só depois de a ler é que se decide tocar no botão */
const AVISO_AJUDA_MS=10000;
/* O aviso de uma coisa que a pessoa quis fazer e não conseguiu (não gravou,
   não abriu, foi recusada) leva «Pedir ajuda» (KAN-303). O que falta ou está
   mal num campo não passa por aqui: esse aviso já diz o que fazer
   (falhaCampo, ou o toast sozinho). Quem decide se há botão é a nuvem
   (cloud/ajuda.js:CW.ajudaDoErro): sem ela, sem sessão, à porta, com um
   portão por cima de tudo ou sem rede, o aviso sai como sempre.
   Recebe: m — a frase do erro; id — o id estável do erro, da tabela do
   cloud/ajuda.js:ERROS_COM_AJUDA; op (opcional) — {ms: quanto tempo o aviso
   fica sem o botão; erro: o Error do servidor, para o detalhe técnico}.
   Devolve: nada — mostra o aviso, com ou sem o botão. */
function avisoComAjuda(m,id,op){
  const o=op||{},abrir=typeof CW!=='undefined'&&CW&&typeof CW.ajudaDoErro==='function'?CW.ajudaDoErro(m,id,o.erro):null;
  if(!abrir)return o.ms?toast(m,{ms:o.ms}):toast(m);
  toast(m,{rotulo:'Pedir ajuda',ms:Math.max(o.ms||0,AVISO_AJUDA_MS),ajuda:true,fn:abrir});
}

/* O erro diz-se no próprio campo: o contorno vermelho e, por baixo dele, a
   frase que diz o que fazer (o canvas de 2026-10 — só o aviso em baixo
   obrigava a procurar qual era o campo). O toast continua: é ele que o leitor
   de ecrã anuncia (role=status) e o que se vê quando o teclado tapa o campo;
   o campo leva aria-invalid e aria-describedby a apontar a frase, para quem
   lá chega pelo Tab a ouvir. Tudo se larga à primeira tecla.
   Recebe: id — o id do campo com o problema; msg — a frase do erro.
   Devolve: nada — escreve o erro junto do campo, mostra o toast e leva o campo ao ecrã. */
function falhaCampo(id,msg){
  toast(msg);
  const e=document.getElementById(id);if(!e)return;
  e.classList.add('err');
  /* um nó sem a API de inserção (o DOM mínimo dos testes) fica com o realce */
  if(typeof e.insertAdjacentElement!=='function'){e.addEventListener('input',()=>e.classList.remove('err'),{once:true});return}
  const ancora=(typeof e.closest==='function'&&e.closest('.sel'))||e,idErro=id+'-erro';
  const antes=document.getElementById(idErro);if(antes)antes.remove();
  const p=document.createElement('p');p.className='erro-campo';p.id=idErro;p.textContent=msg;
  ancora.insertAdjacentElement('afterend',p);
  e.setAttribute('aria-invalid','true');e.setAttribute('aria-describedby',idErro);
  try{e.scrollIntoView({block:'center'})}catch(x){}
  try{e.focus({preventScroll:true})}catch(x){}
  const larga=()=>{e.classList.remove('err');e.removeAttribute('aria-invalid');e.removeAttribute('aria-describedby');p.remove()};
  e.addEventListener('input',larga,{once:true});
}
/* escolher de uma lista, no estilo da app
   Recebe: title — o texto do título; options — lista de opções {v,label,sub,icon,
   avatar,nome,…} (sub, icon e avatar são opcionais; com avatar, se o v é o de
   uma conta, leva a foto dela; nome, quando o label leva
   mais do que o nome — « (eu)» —, dá as iniciais do avatar; a opção inteira
   volta no onPick);
   onPick — função chamada com a opção escolhida; extra (opcional) — HTML
   acrescentado por baixo da lista.
   Devolve: nada — abre a janela de escolha. */
function pickModal(title,options,onPick,extra){
  openModal(title,`<div class="form">
    ${options.length?`<div class="list u-g-7px">${options.map((o,i)=>
      `<button type="button" class="card tap u-p-12px-14px u-d-flex u-ai-center u-g-11px" data-click="_pick(${i})">
        ${o.icon?`<span class="ic u-w-34px u-h-34px u-br-10px u-d-grid u-pi-center u-fx-0-0-34px ${o.icon==='trash'?'comp-pick-ic-destroi':'comp-pick-ic-normal'}">${ic(o.icon,18)}</span>`:o.avatar?`<span class="avatar">${avatarDentro(o.nome||o.label,o.v)}</span>`:''}
        <span class="u-fx-1 u-minw-0 u-ta-left"><b class="u-d-block u-fs-14px">${esc(o.label)}</b>
        ${o.sub?`<span class="small">${esc(o.sub)}</span>`:''}</span></button>`).join('')}</div>`
      :`<div class="hint">Não há nada para escolher.</div>`}
    ${extra||''}</div>`,`<button class="btn" data-toca="camada" data-click="closeModal()">Voltar</button>`);
  _pick=i=>onPick(options[i]);
}

/* ================= PRESSIONAR E SEGURAR: opções do cartão ================= */
let _lpT=null,_lpX=0,_lpY=0,_lpFired=false,_lpAt=0;
document.addEventListener('pointerdown',e=>{
  _lpFired=false;   /* gesto novo: nada de engolir o toque que vem aí */
  const c=e.target&&e.target.closest?e.target.closest('[data-lp]'):null;
  clearTimeout(_lpT);if(!c)return;
  _lpX=e.clientX;_lpY=e.clientY;
  const v=c.getAttribute('data-lp');
  /* A espera vê-se encher. O estado premido foi feito para um toque, que dura
     um instante; num toque longo ficava meio segundo uma laje cinzenta parada
     e depois saltava para a cor da seleção — lia-se como um erro, e não como
     «estou a registar que estás a segurar». Agora a cor vai subindo ao longo
     dos mesmos 480ms, e a seleção é a conclusão daquilo e não um salto. */
  c.classList.add('lp-espera');
  _lpT=setTimeout(()=>{_lpFired=true;_lpAt=Date.now();try{navigator.vibrate&&navigator.vibrate(12)}catch(x){}(window.lpLongo||lpMenu)(v)},480);
},true);
document.addEventListener('pointermove',e=>{if(_lpT&&(Math.abs(e.clientX-_lpX)>12||Math.abs(e.clientY-_lpY)>12)){clearTimeout(_lpT);_lpT=null;lpLimpaEspera()}},true);
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>{clearTimeout(_lpT);_lpT=null;lpLimpaEspera()},true));
/* Tira a marca da espera a quem a tiver. Passa por todos de propósito: o nó
   pode ter sido substituído por uma repintura a meio do gesto, e nesse caso o
   que ficou no ecrã é outro.
   Devolve: nada — tira a classe .lp-espera do documento. */
function lpLimpaEspera(){
  try{[].slice.call(document.querySelectorAll('.lp-espera')).forEach(e=>e.classList.remove('lp-espera'))}catch(e){}
}
document.addEventListener('click',e=>{if(_lpFired){_lpFired=false;if(Date.now()-_lpAt<700){e.stopPropagation();e.preventDefault()}}},true);
document.addEventListener('contextmenu',e=>{if(e.target&&e.target.closest&&e.target.closest('[data-lp]'))e.preventDefault()});
/* O mesmo ouvinte serve o botão do topo e a risca do cabeçalho: body.rolada
   é o que acende o border-bottom (index.html:body.rolada) — no topo da
   página não há conteúdo por baixo dele para separar. */
window.addEventListener('scroll',()=>{const b=document.getElementById('toTop');if(b)b.classList.toggle('on',window.scrollY>420);
  document.body.classList.toggle('rolada',window.scrollY>8)},{passive:true});
/* A folha de opções do toque longo: fecha o que estiver aberto e mostra a
   lista num pickModal. Cada opção é {label, icon, act} — o act corre depois
   de fechar tudo. Os rótulos destrutivos (Apagar/Remover/…) pintam-se de
   vermelho aqui mesmo, já com o HTML no DOM.
   Recebe: title — o título da folha ('Opções' quando vazio); opts — lista de
   {label, icon, act, sub}: act é a função corrida depois de fechar tudo, sub
   (opcional) a linha pequena por baixo do rótulo.
   Devolve: nada — abre o pickModal com as opções. */
function lpShow(title,opts){
  closeAllModals();
  /* um cargo que só vê não tem ações: diz-se, em vez de abrir uma folha vazia */
  if(!opts.length)return avisoComAjuda('Só podes ver este registo — o teu cargo não permite alterá-lo.','sem-permissao');
  pickModal(title||'Opções',opts.map((o,i)=>({v:i,label:o.label,sub:o.sub||'',icon:o.icon})),o=>{closeAllModals();opts[o.v].act()});
  // o rótulo do que destrói fica vermelho também aqui, não só no menu do modal
  [].slice.call(document.querySelectorAll('.modal.open .card.tap b')).forEach(b=>{
    if(/^(Apagar|Remover|Eliminar|Terminar)/.test(b.textContent))b.style.color='var(--danger)';
  });
}
/* O menu por omissão do toque longo: descodifica o data-lp ("tipo:id", ex.
   "prop:abc") e entrega-o ao serviço que registou esse prefixo
   (servicos.js:lpDe) — imóveis, movimentos, contratos, pessoas, visitas,
   planeados, modelos ou hipotecas. Um prefixo de um serviço desligado nesta
   conta não abre nada. A seleção em massa (cloud/selecao.js) embrulha-o para
   tratar dos movimentos à maneira dela. Cada handler passa as ações por
   pode()/podeEditar(): num imóvel onde só colaboro, só aparece o que o cargo
   permite (e editar/apagar só o que eu próprio adicionei); um cargo que só
   vê fica com o toast do lpShow.
   Recebe: v — o valor do data-lp do cartão, no formato "tipo:id" (pessoas e
   hipotecas levam dois ids: "per:owner:<id>" ou "per:tenant:<id>", e
   "mort:<idImovel>:<idHipoteca>").
   Devolve: nada — abre a folha de opções (ou não faz nada, se o alvo já não
   existir ou o serviço estiver desligado). */
function lpMenu(v){
  const a=String(v||'').split(':'),f=lpDe(a[0]);
  if(!f)return;
  return f(a);
}

/* ================= AVISO =================
   O aviso do fundo do ecrã (toast), com o botão opcional que faz o Anular, e a
   medição que o põe acima do rodapé da janela que estiver aberta. */
/* op: {rotulo, fn, ms} poe um botao no toast — e a peca que faz o Anular
   possivel. Sem op, comporta-se exatamente como sempre.
   Recebe: m — a mensagem a mostrar (texto); op (opcional) — {rotulo, fn, ms}: o texto do botão,
   o que ele faz ao ser tocado e quanto tempo o aviso fica no ecrã (ms; 2800 por omissão).
   Devolve: nada — mostra o aviso no fundo do ecrã.
   Um aviso com botão arrasta-se para baixo com o dedo (avisoPousar): leva a
   classe .arrasta, guarda o op em t._op e a hora a que sai em t._fim, para o
   arrasto pausar e retomar o prazo. O op pode trazer segura(sim, mais) — o
   comDesfazer usa-o para o prazo dele esperar pelo dedo. Um aviso novo a
   meio de um arrasto ganha: o arrasto acaba ali (avisoInterromper). Com
   op.ajuda (avisoComAjuda), o Tab chega ao botão (avisoTab). */
function toast(m,op){const t=document.getElementById('toast');
  avisoInterromper(t);
  t.textContent=m;
  const comBotao=!!(op&&op.rotulo&&op.fn);
  if(comBotao){const b=document.createElement('button');b.type='button';b.className='toastbtn';
    /* o clique que o browser dá a seguir a um arrasto não é um toque no Anular */
    b.textContent=op.rotulo;b.onclick=()=>{if(Date.now()<_avisoEngole){_avisoEngole=0;return}
      clearTimeout(t._h);t.classList.remove('on');avisoLargaFoco(t);op.fn()};t.appendChild(b)}
  t._op=comBotao?op:null;t._volta=null;t._tab=false;
  t.classList.toggle('arrasta',comBotao);
  avisoAcimaDoRodape();
  t.classList.add('on');clearTimeout(t._h);
  const ms=(op&&op.ms)||2800;t._fim=Date.now()+ms;
  t._h=setTimeout(()=>t.classList.remove('on'),ms)}

/* O Tab chega ao «Pedir ajuda» de onde se estiver: com uma janela aberta ele
   não sai dela (arranque.js), e o aviso, que está fora, ficava sem teclado. O
   primeiro Tab depois do aviso vai ao botão, uma vez por aviso, e o prazo
   dele espera enquanto o foco lá está; o seguinte devolve o foco ao sítio de
   onde veio. Largado o botão, o aviso fica mais AVISO_RETOMA_MS. Este ouvinte
   está antes do da janela, e por isso corre primeiro.
   Recebe: e — o KeyboardEvent do keydown.
   Devolve: nada — muda o foco, ou deixa o Tab seguir. */
function avisoTab(e){
  if(!e||e.key!=='Tab'||e.altKey||e.ctrlKey||e.metaKey)return;
  const t=document.getElementById('toast');
  if(!t||!t._op||!t._op.ajuda||!t.classList.contains('on'))return;
  const b=t.querySelector('.toastbtn');if(!b)return;
  const la=document.activeElement===b;
  if(!la&&t._tab)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(la){avisoLargaFoco(t);b.blur();return}
  const op=t._op;
  t._tab=true;t._volta=document.activeElement;clearTimeout(t._h);
  b.onblur=()=>{
    b.onblur=null;
    if(t._op!==op||!t.classList.contains('on'))return;
    t._fim=Date.now()+AVISO_RETOMA_MS;clearTimeout(t._h);
    t._h=setTimeout(()=>t.classList.remove('on'),AVISO_RETOMA_MS);
  };
  b.focus();
}
/* Devolve o foco que o avisoTab levou ao botão do aviso. A janela que o botão
   abre guarda quem tinha o foco para lho devolver ao fechar, e o botão de um
   aviso que já saiu não serve. Sem o avisoTab (um toque), não mexe no foco.
   Recebe: t — o #toast.
   Devolve: nada. */
function avisoLargaFoco(t){
  const v=t._volta;t._volta=null;
  if(v&&typeof v.focus==='function')try{v.focus({preventScroll:true})}catch(x){}
}
document.addEventListener('keydown',avisoTab);

/* ---- O aviso afasta-se com o dedo ----
   O cartão do «Anular» tapa o fundo do ecrã seis segundos, e às vezes é
   precisamente o que está por trás que se quer ver. Puxa-se para baixo:
   só o eixo vertical, para cima resiste (avisoElastico). Largar passada
   metade da altura dele, ou com um sacudir para baixo, fecha-o a deslizar
   para fora — o apagado continua apagado, e o comDesfazer liquida no prazo
   de sempre. Largar antes disso devolve-o ao sítio. Enquanto o dedo está
   nele o prazo do aviso para; ao voltar, retoma (com um mínimo para se ler).
   Só o dedo e a caneta (AVISO_PONTEIROS): com o rato, arrastar é selecionar
   texto, e no computador o aviso não tapa o que tapa num telemóvel. Sem
   movimento (prefers-reduced-motion) não segue o dedo: desvanece um pouco
   quando largar já fecha, e fecha sem animar. */
// quem arrasta o aviso: o dedo e a caneta; o rato fica de fora
const AVISO_PONTEIROS=['touch','pen'];
// a velocidade (px/ms, para baixo) que conta como sacudir — a do arrasto entre separadores
const AVISO_SACODIR=.4;
// devolvido ao sítio, o aviso fica pelo menos isto (ms): o que estava a acabar não some ao voltar
const AVISO_RETOMA_MS=1500;
let _avisoArr=null,_avisoEngole=0;
/* O dedo pousou: se foi num aviso com botão, à vista, o prazo dele para e
   fica-se à escuta do arrasto. Pegar no aviso a meio do regresso apanha-o
   onde ele está, sem salto.
   Recebe: e — o PointerEvent do pointerdown (ouvido no documento).
   Devolve: nada — liga os ouvintes do documento. */
function avisoPousar(e){
  if(_avisoArr||!e||e.button>0||e.isPrimary===false||AVISO_PONTEIROS.indexOf(e.pointerType)<0)return;
  const t=e.target&&typeof e.target.closest==='function'?e.target.closest('#toast'):null;
  if(!t||!t._op||!t.classList.contains('on')||!t.classList.contains('arrasta'))return;
  const agora=Date.now();
  const a={id:e.pointerId,t,op:t._op,x0:e.clientX,y0:e.clientY,base:0,dy:0,desl:0,vy:0,ya:e.clientY,ta:avisoHora(e),
    ativo:false,mexe:!semMovimento(),h:1,topo:0,resto:Math.max(0,(t._fim||agora)-agora),fimAntes:t._fim||agora};
  if(t._anim){
    // a meio do regresso: fica onde a animação o tinha
    try{const m=/matrix\(([^)]*)\)/.exec(getComputedStyle(t).transform||'');
      if(m)a.base=parseFloat(m[1].split(',')[5])||0}catch(x){}
    const an=t._anim;t._anim=null;try{an.cancel()}catch(x){}
    t.classList.add('arrastar');
    a.desl=a.dy=a.base;
    if(a.base)t.style.transform='translateX(-50%) translateY('+a.base+'px)';
  }
  _avisoArr=a;
  clearTimeout(t._h);
  if(a.op.segura)a.op.segura(true);
  document.addEventListener('pointermove',avisoArrastoMove);
  document.addEventListener('pointerup',avisoArrastoFim);
  document.addEventListener('pointercancel',avisoArrastoFim);
}
/* O dedo andou: na vertical, passados os 10px de decidir, o aviso segue-o;
   para o lado, o gesto não é dele (fica parado até o dedo sair).
   Recebe: e — o PointerEvent do pointermove.
   Devolve: nada — mexe no transform do #toast. */
function avisoArrastoMove(e){
  const a=_avisoArr;if(!a||e.pointerId!==a.id||a.deLado)return;
  const t=a.t;
  let dy=e.clientY-a.y0;const dx=e.clientX-a.x0;
  if(!a.ativo){
    if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)){a.deLado=true;return}
    if(Math.abs(dy)<10)return;
    a.ativo=true;
    const r=t.getBoundingClientRect?t.getBoundingClientRect():null;
    a.h=(r&&r.height)||t.offsetHeight||1;a.topo=((r&&r.top)||0)-a.base;
    // a folga de decidir não conta: o aviso arranca colado ao dedo, sem salto
    a.y0+=dy<0?-10:10;dy=e.clientY-a.y0;
    try{t.setPointerCapture(a.id)}catch(x){}
    t.classList.add('arrastar');
  }
  const agora=avisoHora(e),dt=agora-a.ta;
  // a velocidade dos últimos instantes, alisada: é ela que diz se o gesto foi um sacudir
  if(dt>0)a.vy=.6*((e.clientY-a.ya)/dt)+.4*a.vy;
  a.ya=e.clientY;a.ta=agora;
  a.dy=a.base+dy;
  a.desl=a.dy>=0?a.dy:avisoElastico(a.dy,a.h);
  if(a.mexe)t.style.transform='translateX(-50%) translateY('+a.desl+'px)';
  t.classList.toggle('pronto',avisoFechaAoLargar(a,agora));
}
/* Para cima, o aviso resiste: anda cada vez menos quanto mais se puxa, e
   nunca passa de metade da altura dele (a curva do sepElastico).
   Recebe: dy — px que o dedo andou (negativo, para cima); h — a altura do aviso.
   Devolve: px a que o aviso fica (com o sinal de dy). */
function avisoElastico(dy,h){
  const a=Math.abs(dy),l=h||1;
  return Math.sign(dy)*(1-1/(a*.55/l+1))*l*.5;
}
/* Largar agora fecha o aviso? Passada metade da altura dele, ou a descer
   depressa. Uma velocidade de há mais de 100ms já não é um sacudir: o dedo
   parou antes de sair.
   Recebe: a — o arrasto em curso; agora — a hora do evento (avisoHora).
   Devolve: true/false. */
function avisoFechaAoLargar(a,agora){
  const vy=agora-a.ta>100?0:a.vy;
  return a.dy>a.h/2||(a.dy>0&&vy>AVISO_SACODIR);
}
/* A hora de um evento do dedo, para a velocidade: a do próprio evento (em
   alta resolução, a de quando o dedo lá esteve), e não a de quando o código
   corre — os movimentos chegam às vezes aos pares no mesmo milissegundo, e
   pelo relógio da página um par desses parecia um sacudir.
   Recebe: e — o PointerEvent (pode não trazer timeStamp, como nos testes).
   Devolve: ms (número), sempre no mesmo relógio para o mesmo gesto. */
function avisoHora(e){
  return e&&typeof e.timeStamp==='number'&&e.timeStamp>0?e.timeStamp:Date.now();
}
/* Tira os ouvintes do documento e esquece o arrasto.
   Devolve: nada. */
function avisoArrastoLargar(){
  document.removeEventListener('pointermove',avisoArrastoMove);
  document.removeEventListener('pointerup',avisoArrastoFim);
  document.removeEventListener('pointercancel',avisoArrastoFim);
  _avisoArr=null;
}
/* O dedo saiu: fecha o aviso, se o gesto chegou para isso, ou devolve-o ao
   sítio e retoma o prazo. Um pointercancel nunca fecha. Depois de um
   arrasto, o clique que o browser dispara engole-se (o Anular não carrega).
   Recebe: e — o PointerEvent do pointerup ou do pointercancel.
   Devolve: nada. */
function avisoArrastoFim(e){
  const a=_avisoArr;if(!a||(e&&e.pointerId!==a.id))return;
  avisoArrastoLargar();
  // um toque (ou um dedo que foi para o lado): o aviso fica, ou acaba de voltar se o dedo o apanhou a meio
  if(!a.ativo){avisoVoltaAoSitio(a);return avisoRetoma(a)}
  // se não vier clique nenhum, o próximo toque é a sério
  _avisoEngole=Date.now()+350;
  if(e&&e.type!=='pointercancel'&&avisoFechaAoLargar(a,avisoHora(e)))return avisoSaiPorBaixo(a);
  avisoVoltaAoSitio(a);avisoRetoma(a);
}
/* O aviso sai pelo fundo, a partir de onde o dedo o deixou: a mesma
   direção por onde entrou. Por baixo da animação ele já está fechado (sem
   .on, sem toque), para nada piscar no fim. O prazo do desfazer é o de
   sempre: segura(false) sem acréscimo.
   Recebe: a — o arrasto que acabou.
   Devolve: nada. */
function avisoSaiPorBaixo(a){
  const t=a.t,de='translateX(-50%) translateY('+a.desl+'px)';
  clearTimeout(t._h);t._fim=0;
  t.classList.remove('pronto');t.style.transform='';t.classList.remove('on');
  if(a.op.segura)a.op.segura(false,0);
  if(!a.mexe||typeof t.animate!=='function')return avisoAssentar(t);
  // até sair do ecrã, e nunca para trás de onde o dedo o largou
  const fora=Math.max(a.desl,(window.innerHeight||0)-a.topo),dur=msDoToken('--medio',200);
  const an=t.animate([{transform:de,opacity:1},{transform:'translateX(-50%) translateY('+Math.round(fora)+'px)',opacity:0}],
    {duration:dur,easing:tokenTexto('--curva','cubic-bezier(.22,1,.36,1)')});
  avisoQuandoAcabar(t,an,dur);
}
/* O aviso volta ao sítio, a partir de onde o dedo o deixou (--medio,
   --curva-entra). Sem movimento, ou sem deslocação, só assenta.
   Recebe: a — o arrasto que acabou.
   Devolve: nada. */
function avisoVoltaAoSitio(a){
  const t=a.t,de='translateX(-50%) translateY('+a.desl+'px)';
  t.classList.remove('pronto');t.style.transform='';
  if(!a.mexe||!a.desl||typeof t.animate!=='function')return avisoAssentar(t);
  const dur=msDoToken('--medio',200);
  const an=t.animate([{transform:de},{transform:'translateX(-50%)'}],
    {duration:dur,easing:tokenTexto('--curva-entra','cubic-bezier(0,0,.2,1)')});
  avisoQuandoAcabar(t,an,dur);
}
/* Guarda a animação do aviso (para um dedo ou um aviso novo a poderem
   interromper) e, no fim dela, devolve-lhe as transições de sempre.
   Recebe: t — o #toast; an — a Animation; dur — a duração dela (ms).
   Devolve: nada. */
function avisoQuandoAcabar(t,an,dur){
  t._anim=an;
  const fim=()=>{if(t._anim!==an)return;t._anim=null;avisoAssentar(t)};
  an.onfinish=fim;
  // a rede de sempre: num separador escondido o onfinish não chega
  setTimeout(fim,dur+120);
}
/* Tira a classe do arrasto sem disparar as transições: o estilo de agora
   calcula-se primeiro, com elas desligadas, e só depois elas voltam.
   Recebe: t — o #toast.
   Devolve: nada. */
function avisoAssentar(t){
  try{void getComputedStyle(t).opacity}catch(x){}
  t.classList.remove('arrastar');t.classList.remove('pronto');
}
/* O prazo do aviso volta a contar, com o que faltava (pelo menos
   AVISO_RETOMA_MS), e o op fica a saber quanto tempo ele ganhou.
   Recebe: a — o arrasto que acabou com o aviso à vista.
   Devolve: nada. */
function avisoRetoma(a){
  const t=a.t;
  if(!t.classList.contains('on')||t._op!==a.op)return;
  const resto=Math.max(a.resto,AVISO_RETOMA_MS);
  t._fim=Date.now()+resto;clearTimeout(t._h);
  t._h=setTimeout(()=>t.classList.remove('on'),resto);
  if(a.op.segura)a.op.segura(false,Math.max(0,t._fim-a.fimAntes));
}
/* Um aviso novo chegou: o arrasto ou a animação do anterior acabam aqui, e
   o op dele deixa de esperar pelo dedo (o prazo dele é o de sempre). As
   transições voltam já, sem assentar primeiro: o aviso novo regressa ao
   sítio pela transição do .on, a partir de onde o dedo o tinha.
   Recebe: t — o #toast (pode faltar).
   Devolve: nada. */
function avisoInterromper(t){
  if(!t)return;
  const a=_avisoArr;
  if(a&&a.t===t){avisoArrastoLargar();if(a.op.segura)a.op.segura(false,0)}
  if(t._anim){const an=t._anim;t._anim=null;try{an.cancel()}catch(x){}}
  if(a||(t.classList&&t.classList.contains('arrastar'))){
    t.style.transform='';t.classList.remove('arrastar');t.classList.remove('pronto');
  }
}
document.addEventListener('pointerdown',avisoPousar);

/* Põe o aviso acima do rodapé da janela que estiver aberta.

   O aviso mora a 22px do fundo, que é exatamente onde o rodapé de um modal
   está: caía em cima de «Guardar» e «Cancelar» — os botões que se está
   precisamente a pedir à pessoa para carregar.

   Corre nas duas ordens, e a segunda foi a que faltou à primeira tentativa:
   o aviso a aparecer com uma janela já aberta, e a janela a abrir com um
   aviso ainda no ecrã — o aviso fica quase três segundos, e nesses segundos
   abre-se uma janela por cima. Por isso é chamada também do openModal e do
   closeModal, e não só daqui.

   A altura é medida e não adivinhada (há rodapés de duas linhas), e é a do
   rodapé mais alto de todas as janelas abertas: com janelas empilhadas, a de
   cima é a última.
   Devolve: nada — escreve a variável --acima no aviso. */
function avisoAcimaDoRodape(){
  const t=document.getElementById('toast');
  if(!t||!t.style||!t.style.setProperty)return;
  /* Mede-se até ao TOPO do rodapé, e não a altura dele. No telemóvel a folha
     encosta ao fundo e dá no mesmo; no computador a janela está ao meio do
     ecrã, e subir só a altura do rodapé deixava o aviso a tapá-lo à mesma —
     foi o que a cena nova apanhou, com 21px de sobreposição. */
  const H=window.innerHeight||0;
  let acima=0;
  [].slice.call(document.querySelectorAll('.modal.open .foot')).forEach(function(pes){
    const r=pes.getBoundingClientRect();
    if(r.height)acima=Math.max(acima,H-r.top);
  });
  /* Sem rodapé por cima, a barra de baixo do telemóvel: o aviso a 22px do
     fundo tapava o Casas, o + e o Dinheiro durante segundos. Só quando ela
     está à vista (no computador, com a gaveta aberta ou em seleção é
     display:none e o rect vem vazio). Aqui sem os 12px de folga de baixo: o
     aviso fica à distância de sempre (os 22px do fundo), contada do topo da
     barra em vez do fundo do ecrã. Em seleção a barra de baixo some e fica a
     das ações (.sel-fundo, a das listas e a dos Movimentos, que no telemóvel
     tem duas linhas): o aviso sobe acima dela da mesma maneira. */
  if(!acima){
    const sf=document.querySelector('.sel-fundo'),rs=sf&&sf.getBoundingClientRect?sf.getBoundingClientRect():null;
    if(rs&&rs.height&&rs.top<H)acima=H-rs.top-12;
  }
  if(!acima){
    const barra=document.getElementById('tabbar'),r=barra&&barra.getBoundingClientRect?barra.getBoundingClientRect():null;
    if(r&&r.height&&r.top<H)acima=H-r.top-12;
  }
  t.style.setProperty('--acima',acima>0?Math.ceil(acima+12)+'px':'0px');
}
/* Mede outra vez quando a folha tiver assentado.

   Uma janela não está no sítio no instante em que abre: no telemóvel entra a
   deslizar de baixo, e medida aí o rodapé ainda está fora do ecrã — o aviso
   concluía que não havia rodapé nenhum por cima de quem subir.

   Cheguei a medir sem transform (offsetTop) para não esperar por nada, e
   estava errado do outro lado: no computador a janela está centrada POR um
   transform, e ignorá-lo punha o rodapé onde ele nunca esteve. O rect é a
   única medida verdadeira nos dois sítios — só tem de ser lida depois de a
   folha parar.
   Devolve: nada — remede daqui a um pouco mais do que dura a entrada. */
function avisoQuandoAssentar(){
  setTimeout(avisoAcimaDoRodape,msDoToken('--medio',200)+120);
}

/* ================= A FOLHA ARRASTA-SE PARA BAIXO =================
   Abaixo dos 520px uma janela é uma folha encostada em baixo, com a barra
   por cima do cabeçalho (estilos.css:.sheet::before) — e a barra promete o
   gesto que o sistema ensina: puxar para baixo fecha. Arrasta-se a janela de
   cima da pilha, com o dedo ou a caneta (AVISO_PONTEIROS: com o rato,
   arrastar é selecionar texto, e no computador a janela está ao meio do
   ecrã, sem barra).
   Agarra-se pelo cabeçalho (o .head, e a barra, que é da própria .sheet)
   sempre; pelo corpo só com ele no topo do scroll e o gesto a começar para
   baixo — a subir, ou com o corpo a meio, é o scroll de sempre (folhaZona).
   Nunca arranca de um campo, de um toque longo, nem de quem já tem o seu
   gesto (FOLHA_NAO_ARRANCA, o que rola de lado, e o que é arrastável por si:
   folhaTemArrastoProprio).
   A folha segue o dedo e o véu aclara à proporção (folhaVeu); para cima
   resiste (folhaElastico). Largar passada metade da altura dela, ou com um
   sacudir para baixo — a regra do aviso, avisoFechaAoLargar —, fecha pelo
   closeModal('arrasto'): num formulário com alterações pergunta «Sair sem
   guardar?» como o X, e ficando, a folha volta ao sítio. A saída continua
   de onde o dedo a deixou (folhaFecha). Sem movimento pedido não segue o
   dedo: desvanece quando largar já fecha, e fecha sem animar. */
// a altura (px) que mede a resistência para cima: a folha nunca sobe mais de metade dela
const FOLHA_RESISTE=48;
// o que nunca agarra a folha: os campos, o toque longo, quem tem gesto próprio e as listas abertas
const FOLHA_NAO_ARRANCA='input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-lp],[data-pointerdown],'+
  '.chartbox[data-lido],.pago-por,[role="slider"],.selpop,.menupop';
let _folhaArr=null,_folhaEngole=0;
/* A janela mostra a barra? A mesma condição do CSS (estilos.css:.sheet::before,
   dentro de @media(max-width:520px)), lida pelo matchMedia.
   Devolve: true/false. */
function folhaComBarra(){
  try{return !!(window.matchMedia&&window.matchMedia('(max-width:520px)').matches)}catch(e){return false}
}
/* Por onde o dedo pegou na folha: pelo cabeçalho (o .head, ou a barra — que
   é a própria .sheet), ou pelo corpo no topo do scroll. Fora disso — o
   rodapé, um campo, um toque longo, quem tem gesto próprio, o que rola de
   lado, ou o corpo (ou uma caixa dentro dele) já rolado — não pega.
   Recebe: alvo — o elemento onde o dedo pousou; s — a .sheet da janela de cima.
   Devolve: 'cab', 'corpo' ou '' (não pega). */
function folhaZona(alvo,s){
  if(!alvo||!s||typeof alvo.closest!=='function'||typeof s.querySelector!=='function')return '';
  if(alvo.closest(FOLHA_NAO_ARRANCA))return '';
  const cab=s.querySelector('.head'),corpo=s.querySelector('.body');
  const zona=alvo===s||(cab&&cab.contains(alvo))?'cab':(corpo&&corpo.contains(alvo)?'corpo':'');
  if(!zona)return '';
  if(folhaTemArrastoProprio(alvo,s,cab))return '';
  for(let el=alvo;el&&el!==s;el=el.parentElement){
    if(zona==='corpo'&&el.scrollTop>0)return '';
    if(typeof sepRolaDeLado==='function'&&sepRolaDeLado(el))return '';
  }
  return zona;
}
/* O dedo pousou num elemento que é ele próprio arrastável? Quem declara
   touch-action:none na folha diz que o gesto é dele — a pega de uma lista
   que se reordena (modelos.js:mdlPousar, tarefas.js:tfArrastar), o puxador
   das fotos — e o draggable também. A folha não pega nesse gesto, venha a
   pega de onde vier (KAN-167-3: arrastar um modelo para baixo levava a
   janela atrás). O cabeçalho da folha tem touch-action:none por ser dela
   (estilos.css, a região da folha arrastável): a procura acaba nele.
   Recebe: alvo — o elemento onde o dedo pousou; s — a .sheet; cab — o .head.
   Devolve: true se o gesto é do elemento, e não da folha. */
function folhaTemArrastoProprio(alvo,s,cab){
  for(let el=alvo;el&&el!==s&&el!==cab;el=el.parentElement){
    if(typeof el.getAttribute==='function'&&el.getAttribute('draggable')==='true')return true;
    let ta='';
    try{ta=String((getComputedStyle(el)||{}).touchAction||'')}catch(e){ta=''}
    if(ta==='none')return true;
  }
  return false;
}
/* Para cima, a folha resiste: anda cada vez menos quanto mais se puxa, e
   nunca sobe mais de metade de FOLHA_RESISTE (a curva do avisoElastico). Uma
   folha encostada em baixo que subisse o que o dedo sobe descolava do fundo
   do ecrã.
   Recebe: dy — px que o dedo andou (negativo, para cima).
   Devolve: px a que a folha fica (com o sinal de dy). */
function folhaElastico(dy){return avisoElastico(dy,FOLHA_RESISTE)}
/* O véu por trás da folha aclara à medida que ela desce: inteiro no sítio,
   nada com a folha uma altura dela abaixo. Sem movimento, fica inteiro.
   Recebe: a — o arrasto ({desl, h, mexe}).
   Devolve: a opacidade do véu, de 0 a 1. */
function folhaVeu(a){
  if(!a||!a.mexe)return 1;
  return Math.max(0,Math.min(1,1-a.desl/(a.h||1)));
}
/* Onde a folha está agora, na vertical, contando com a animação que a
   estiver a levar (a entrada, ou o regresso ao sítio).
   Recebe: s — a .sheet.
   Devolve: px (0 no sítio). */
function folhaDeslocada(s){
  try{const m=/matrix\(([^)]*)\)/.exec(getComputedStyle(s).transform||'');
    return m?(parseFloat(m[1].split(',')[5])||0):0}catch(e){return 0}
}
/* Para o regresso da folha (e do véu) onde ele estiver.
   Recebe: s — a .sheet.
   Devolve: nada. */
function folhaPara(s){
  const an=s._folhaAnim,veu=s._folhaVeuAnim;s._folhaAnim=null;s._folhaVeuAnim=null;
  try{if(an)an.cancel()}catch(e){}
  try{if(veu)veu.cancel()}catch(e){}
}
/* O dedo pousou: se foi na janela de cima, por onde ela se agarra (folhaZona),
   e a janela mostra a barra, fica-se à escuta do arrasto. Pegar na folha a
   meio do regresso apanha-a onde ela está, sem salto.
   Recebe: e — o PointerEvent do pointerdown (ouvido no documento).
   Devolve: nada — liga os ouvintes do documento. */
function folhaPousar(e){
  if(_folhaArr||!e||e.button>0||e.isPrimary===false||AVISO_PONTEIROS.indexOf(e.pointerType)<0)return;
  if(!folhaComBarra())return;
  const L=modalTop(),el=L&&L.el;
  if(!el||typeof el.querySelector!=='function'||!el.classList.contains('open')||el.classList.contains('under'))return;
  const s=el.querySelector('.sheet'),alvo=e.target;
  if(!s||!alvo||typeof s.contains!=='function'||!s.contains(alvo))return;
  const zona=folhaZona(alvo,s);if(!zona)return;
  const a={id:e.pointerId,L,el,s,bg:el.querySelector('.bg'),zona,x0:e.clientX,y0:e.clientY,base:0,dy:0,desl:0,vy:0,
    ya:e.clientY,ta:avisoHora(e),ativo:false,mexe:!semMovimento(),h:1};
  if(s._folhaAnim){
    // a meio do regresso: fica onde a animação a tinha
    a.base=folhaDeslocada(s);folhaPara(s);
    const r=s.getBoundingClientRect();a.h=(r&&r.height)||s.offsetHeight||1;
    a.desl=a.dy=a.base;
    if(a.base){s.style.transform='translateY('+a.base+'px)';if(a.bg)a.bg.style.opacity=String(folhaVeu(a))}
  }
  _folhaArr=a;
  document.addEventListener('pointermove',folhaArrastoMove);
  document.addEventListener('pointerup',folhaArrastoFim);
  document.addEventListener('pointercancel',folhaArrastoFim);
}
/* O dedo andou: passados os 10px de decidir, na vertical, a folha segue-o;
   para o lado, ou a subir pelo corpo, o gesto não é dela (é o scroll). A
   folga de decidir não conta: a folha arranca colada ao dedo, sem salto.
   Recebe: e — o PointerEvent do pointermove.
   Devolve: nada — mexe no transform da .sheet e na opacidade do véu. */
function folhaArrastoMove(e){
  const a=_folhaArr;if(!a||e.pointerId!==a.id)return;
  // abriu-se outra janela por cima, ou esta fechou por outro caminho: o gesto acaba aqui
  if(modalTop()!==a.L)return folhaDesiste(a);
  let dy=e.clientY-a.y0;const dx=e.clientX-a.x0;
  if(!a.ativo){
    if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy))return folhaDesiste(a);
    if(Math.abs(dy)<10)return;
    if(a.zona==='corpo'&&dy<0)return folhaDesiste(a);
    a.ativo=true;
    a.y0+=dy<0?-10:10;dy=e.clientY-a.y0;
    const r=a.s.getBoundingClientRect();a.h=(r&&r.height)||a.s.offsetHeight||1;
    // apanhada a meio da entrada: parte de onde a animação a tinha
    if(!a.base&&a.mexe)a.base=folhaDeslocada(a.s);
    a.el.classList.add('arrastou');a.s.classList.add('arrastar');
    try{a.s.setPointerCapture(a.id)}catch(x){}
    closePops();
    janelasTapadas();              // a folha mexe-se: a de baixo volta a ver-se já
  }
  const agora=avisoHora(e),dt=agora-a.ta;
  // a velocidade dos últimos instantes, alisada: é ela que diz se o gesto foi um sacudir
  if(dt>0)a.vy=.6*((e.clientY-a.ya)/dt)+.4*a.vy;
  a.ya=e.clientY;a.ta=agora;
  a.dy=a.base+dy;
  a.desl=a.dy>=0?a.dy:folhaElastico(a.dy);
  if(a.mexe){
    a.s.style.transform='translateY('+a.desl+'px)';
    if(a.bg)a.bg.style.opacity=String(folhaVeu(a));
  }
  a.s.classList.toggle('pronto',avisoFechaAoLargar(a,agora));
}
/* O browser não pode rolar o que a folha está a levar: um toque que agarrou
   pelo cabeçalho, ou pelo corpo a descer, trava o scroll (preventDefault).
   Sem isto, o browser tomava o gesto para si e mandava um pointercancel a
   meio. Um gesto a subir pelo corpo não se trava — é o scroll —, nem o de
   dois dedos.
   Recebe: e — o TouchEvent do touchmove (ouvido na .modal, modalLayer).
   Devolve: nada. */
function folhaToqueMove(e){
  const a=_folhaArr;if(!a||!e||e.cancelable===false)return;
  const t=e.touches&&e.touches.length===1?e.touches[0]:null;if(!t)return;
  if(!a.ativo&&a.zona!=='cab'){
    const dy=t.clientY-a.y0,dx=t.clientX-a.x0;
    if(dy<0||dy<Math.abs(dx))return;
  }
  e.preventDefault();
}
/* Um touchmove com passive:false faz cada toque na zona dele esperar pela
   thread principal antes de o browser rolar — e com fotos a descodificar,
   ou um repinte a meio, selecionar o nome de uma foto ou rolar o formulário
   ficava preso a isso. Por isso a .modal só o ouve quando a folha se pode
   agarrar pelo corpo: com a barra (até 520px) e o corpo no topo do scroll.
   Com o corpo rolado o corpo não agarra (folhaZona), e o cabeçalho e a barra
   não precisam dele: têm touch-action:none (estilos.css, as regiões da folha
   arrastável e das fotos rápidas). Corre ao abrir a janela e a cada scroll
   do corpo, e só mexe no ouvinte quando a resposta muda.
   Recebe: m — a .modal (do modalLayer).
   Devolve: true se fica a ouvir, false se não. */
function folhaOuvirToque(m){
  if(!m||typeof m.addEventListener!=='function')return false;
  const corpo=typeof m.querySelector==='function'?m.querySelector('.body'):null;
  const quer=folhaComBarra()&&!(corpo&&corpo.scrollTop>0);
  if(quer!==!!m._ouveToque){
    m._ouveToque=quer;
    if(quer)m.addEventListener('touchmove',folhaToqueMove,{passive:false});
    else m.removeEventListener('touchmove',folhaToqueMove,{passive:false});
  }
  return quer;
}
/* Tira os ouvintes do documento e esquece o arrasto.
   Devolve: nada. */
function folhaArrastoLargar(){
  document.removeEventListener('pointermove',folhaArrastoMove);
  document.removeEventListener('pointerup',folhaArrastoFim);
  document.removeEventListener('pointercancel',folhaArrastoFim);
  _folhaArr=null;
}
/* O gesto deixou de ser da folha (foi para o lado, subiu pelo corpo, ou a
   janela deixou de ser a de cima): larga-o e, se a folha tinha saído do
   sítio e ainda está aberta, devolve-a.
   Recebe: a — o arrasto.
   Devolve: nada. */
function folhaDesiste(a){
  folhaArrastoLargar();
  if(modalStack.indexOf(a.L)<0)return;
  if(a.ativo||a.base)folhaVoltaAoSitio(a);
  else janelasTapadas();
}
/* O dedo saiu: fecha a janela, se o gesto chegou para isso, ou devolve a
   folha ao sítio. Um pointercancel nunca fecha. Depois de um arrasto, o
   clique que o browser dispara engole-se (não carrega no X nem no que
   estiver por baixo).
   Recebe: e — o PointerEvent do pointerup ou do pointercancel.
   Devolve: nada. */
function folhaArrastoFim(e){
  const a=_folhaArr;if(!a||(e&&e.pointerId!==a.id))return;
  if(modalTop()!==a.L)return folhaDesiste(a);
  folhaArrastoLargar();
  if(!a.ativo){if(a.base)folhaVoltaAoSitio(a);else janelasTapadas();return}
  _folhaEngole=Date.now()+350;
  if(e&&e.type!=='pointercancel'&&avisoFechaAoLargar(a,avisoHora(e)))return folhaFecha(a);
  folhaVoltaAoSitio(a);
}
/* Fecha a janela largada em baixo, pelo closeModal('arrasto'). A saída
   (.sai, fecharComSaida) parte do transform que o dedo deixou — o
   folhaDesce só declara o fim —, e a .arrastada troca-lhe a curva pela
   --curva: o largar continua a velocidade do dedo (estilos.css, a região da
   folha arrastável). Se a janela ficou (a pergunta «Sair sem guardar?»
   abriu por cima), a folha volta ao sítio, por baixo dela.
   Recebe: a — o arrasto que acabou.
   Devolve: nada. */
function folhaFecha(a){
  a.s.classList.remove('arrastar');a.s.classList.remove('pronto');
  if(a.mexe)a.el.classList.add('arrastada');
  closeModal('arrasto');
  if(modalStack.indexOf(a.L)<0)return;
  a.el.classList.remove('arrastada');
  folhaVoltaAoSitio(a);
}
/* A folha volta ao sítio, a partir de onde o dedo a deixou (--medio,
   --curva-entra, como o aviso), e o véu escurece outra vez com ela. Sem
   movimento, ou sem deslocação, só assenta.
   Recebe: a — o arrasto.
   Devolve: nada. */
function folhaVoltaAoSitio(a){
  const s=a.s,bg=a.bg,de='translateY('+a.desl+'px)',veu=folhaVeu(a);
  s.classList.remove('arrastar');s.classList.remove('pronto');
  s.style.transform='';if(bg)bg.style.opacity='';
  // já no sítio: as que ela tapa podem esconder-se outra vez (janelasTapadas)
  if(!a.mexe||!a.desl||typeof s.animate!=='function')return janelasTapadas();
  const dur=msDoToken('--medio',200),curva=tokenTexto('--curva-entra','cubic-bezier(0,0,.2,1)');
  const an=s.animate([{transform:de},{transform:'none'}],{duration:dur,easing:curva});
  s._folhaAnim=an;
  if(bg&&typeof bg.animate==='function')s._folhaVeuAnim=bg.animate([{opacity:veu},{opacity:1}],{duration:dur,easing:curva});
  const fim=()=>{if(s._folhaAnim!==an)return;s._folhaAnim=null;s._folhaVeuAnim=null;janelasTapadas()};
  an.onfinish=fim;
  // a rede de sempre: num separador escondido o onfinish não chega
  setTimeout(fim,dur+120);
}
document.addEventListener('pointerdown',folhaPousar);
// o clique que o browser dá a seguir a um arrasto da folha não é um toque
document.addEventListener('click',e=>{
  if(!_folhaEngole)return;
  const engole=Date.now()<_folhaEngole;_folhaEngole=0;
  if(engole){e.stopPropagation();e.preventDefault()}
},true);
// o toque que chega enquanto uma janela ainda sai do ecrã não carrega na de baixo (cliqueASair)
document.addEventListener('click',e=>{if(cliqueASair(e,Date.now())){e.stopPropagation();e.preventDefault()}},true);
