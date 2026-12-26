/* ================= GRÁFICOS ================= */
const W=360;
/* dica interativa: funciona a toque e a rato
   Recebe: e — o evento de rato ou de toque, de onde saem as coordenadas (pode
   faltar: a dica cai então a meio do ecrã); txt — o texto a mostrar.
   Devolve: nada — mostra a dica por cima da página durante ~2 segundos. */
function chartTip(e,txt){
  /* num grafico que se le com o dedo, o balao seria uma segunda resposta ao
     mesmo toque — e logo a que se queria substituir. Cala-se ali e continua a
     servir onde nao ha leitor: o donut e as barras horizontais. */
  try{if(e&&e.target&&e.target.closest&&e.target.closest('.chartbox[data-lido]'))return}catch(x){}
  const t=document.getElementById('tip');if(!t)return;
  t.textContent=txt;t.classList.add('on');
  const x=(e&&(e.clientX||(e.touches&&e.touches[0]&&e.touches[0].clientX)))||window.innerWidth/2;
  const y=(e&&(e.clientY||(e.touches&&e.touches[0]&&e.touches[0].clientY)))||120;
  /* mede e encosta às margens em vez de sair do ecrã */
  t.style.left='0px';t.style.top='0px';
  const w=t.offsetWidth,h=t.offsetHeight;
  const left=Math.max(8,Math.min(window.innerWidth-w-8,x-w/2));
  let top=y-h-14;if(top<8)top=y+18;
  t.style.left=left+'px';t.style.top=top+'px';
  clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2200);
  if(e&&e.stopPropagation)e.stopPropagation();
}
/* Atraso da entrada de uma forma do gráfico, pelo seu lugar na fila.

   O orçamento é sempre o mesmo — 150ms entre a primeira e a última, porque um
   gráfico não pode demorar mais a desenhar-se do que a ser lido — e reparte-se
   por TODAS as formas. Antes eram seis degraus de 30ms e depois parava: com
   doze colunas, metade do gráfico subia em onda e a outra metade saltava toda
   junta no fim, e via-se — o lado direito comportava-se de outra maneira.
   O degrau nunca passa de 30ms, para uma lista curta não ficar preguiçosa.

   Vai escrito em cada forma porque em SVG as barras são irmãs dos elementos do
   eixo — um nth-child contava-os a eles também.
   Recebe: i — o índice da forma (0 é a primeira); n — quantas formas há ao
   todo (com menos de 2 não há onda nenhuma).
   Devolve: os milissegundos do atraso, em texto, para o data-atraso que o
   web/app/estilos-calculados.js passa a animation-delay no el.style; '' para
   a primeira, que não espera nada. */
const atrasoEntrada=(i,n)=>{
  if(!i||!(n>1))return '';
  return `${Math.round(i*Math.min(30,150/(n-1)))}`;
};

/* ================= LER COM O DEDO =================
   Um grafico que se le arrastando, em vez de um balao que foge.

   O balao (chartTip) aparecia debaixo do dedo e ia-se embora ao fim de 2,2s:
   a mao tapava o que se queria ler, o valor desaparecia antes de se poder
   comparar com o do lado, e ver outro mes obrigava a outro toque com o
   primeiro ja esquecido.

   Aqui o dedo percorre o grafico, uma guia acompanha a coluna mais proxima e
   os valores dessa coluna aparecem num cartao FIXO no canto superior direito,
   POR CIMA do desenho — no sitio onde a mao nao esta, e sem sair enquanto o
   dedo nao sair.

   O desenho e: uma «cabeca» em grelha — a legenda a esquerda e, a direita, o
   LUGAR da leitura (graficos.js:cabecaDaLeitura) — e, por baixo dela, a caixa
   do grafico. As duas vivem dentro de um contentor (.chartler), e e por ele
   que a leitura de um grafico se encontra (graficos.js:lugarDaLeitura).

   Chegou a ser uma faixa sobreposta ao TOPO do desenho, a largura toda: nao
   mexia na altura, mas tapava o que la estava — as barras mais altas, os
   valores do eixo — e em tres series partia em duas linhas por cima do
   grafico. Depois foi para um pe DEBAIXO do eixo, ao lado da legenda: ja nao
   tapava o desenho, mas no telemovel a mao vem de baixo, e o dedo que
   percorre o grafico tapava a leitura. Por cima do desenho, e com lugar
   proprio (nao sobreposta), nem a mao nem a leitura tapam nada.

   Tres regras, e o porque de cada uma:
   - O lugar EXISTE SEMPRE, invisivel sem leitura e com a altura da leitura:
     um grafico nao muda de altura so por alguem lhe tocar. A altura vem de
     um molde (.chartmolde) escondido no proprio lugar, com as mesmas linhas
     que a leitura vai ter; a leitura que se ve fica por cima dele, posta em
     absoluto, e nao conta para o tamanho.
   - A largura e FIXA enquanto se le. O molde leva TODOS os rotulos e, por
     serie, TODOS os valores escritos, empilhados no mesmo sitio
     (graficos.js:pilha) — o mais largo de cada e que da a largura ao lugar
     (fit-content, ate ~58% da cabeca), e a leitura so a herda. Sem isto o
     cartao «dancava» de mes para mes com o texto, e a legenda ao lado ia
     atras. Levou so o texto com MAIS LETRAS, e as letras nao tem todas a
     mesma largura: «jan» e «mai» tem tres, e o «mai» saia «m..» no grafico
     de linhas, porque o lugar era o do «jan».
     Os numeros vao em tabular-nums: «1 260 €» e «8 888 €» ocupam o mesmo.
   - O valor nunca se corta; o nome, sim, com reticencias — o nome inteiro
     esta na legenda, mesmo ao lado.

   «E se o nome do grafico for muito comprido?» O titulo do cartao (card(),
   vistas.js) esta noutra linha, la em cima, e nao colide com nada. O que
   colide sao os NOMES DAS SERIES — os creditos levam o nome que o senhorio
   lhes deu, e «Hipoteca do T2 de Campo de Ourique, Caixa» nao cabe ao lado
   de uma leitura num telemovel. Com um nome acima de CAB_NOME_CURTO letras,
   ou com mais de CAB_SERIES series, a cabeca EMPILHA
   (graficos.js:cabecaEmpilha): a legenda toma a largura toda e parte os
   nomes em linhas, e a leitura fica por baixo dela, encostada a direita e
   logo acima do desenho, com a largura que precisar.

   Com muitas series (> 4, so os creditos chegam la) a leitura mostra-as
   TODAS, uma por linha. Mostrar quatro e «+N» escondia precisamente o que o
   grafico existe para mostrar — a divida de cada credito, e o Total, que e
   o ultimo; duas colunas partiam ao meio a largura de nomes que ja sao o
   problema. Rolar nao: o dedo esta ocupado a percorrer o grafico. O preco e
   altura, e essa e constante — reservada desde o principio.

   Com uma serie so (sem legenda, e sem nome na leitura) a leitura e uma
   linha: o rotulo, a bolinha e o valor. Uma coluna com o mes por cima de um
   unico valor reservava uma linha vazia por cima de cada grafico de linhas. */
/* Quantas letras pode ter o nome de uma serie para a legenda caber ao lado da
   leitura, num telemovel de 375px: medido a 12,5px, «Prestações» com a bolinha
   ocupa ~85px e sobram ~120px a coluna da legenda. */
const CAB_NOME_CURTO=16;
/* A partir de quantas series a cabeca empilha: a leitura ao lado de uma
   legenda de cinco linhas espremia as duas. */
const CAB_SERIES=4;

/* Uma frase que diz o que o grafico mostra, para quem nao o ve.

   E a outra metade do que a divida das «paragens do Tab» pedia: em vez de
   vinte e quatro formas alcancaveis uma a uma e sem destino, o desenho tem uma
   descricao so.
   Recebe: titulo — o que o grafico mostra; labels — as etiquetas do eixo.
   Devolve: o atributo aria-label pronto a colar na tag do <svg>. */
function descricaoDoGrafico(titulo,labels){
  const n=(labels||[]).length;
  if(!n)return '';
  return ` aria-label="${esc(titulo+', de '+labels[0]+' a '+labels[n-1]+'. Percorre com o dedo para ler cada valor.')}"`;
}

/* O que o leitor precisa de saber sobre um grafico, guardado no proprio
   elemento para nao haver estado a viver noutro sitio.

   Guardam-se as POSICOES de cada coluna, e nao os limites do desenho. Chegou a
   guardar os limites, e a guia calculava o resto com a formula do grafico de
   linhas — onde os pontos se espalham de ponta a ponta. Num histograma as
   colunas ficam no meio de faixas iguais, que e outra conta, e a guia aparecia
   ao lado da coluna. Cada grafico ja sabe onde poe as suas colunas: passa-as.
   Guardam-se os valores JA ESCRITOS, e nao os numeros. A faixa escrevia tudo
   em euros, e o LTV e o «Sobre a aquisicao» sao racios: euro(0,42) arredonda
   para «0 €», e a leitura dizia zero em todos os pontos de um grafico que
   claramente nao dizia zero. Quem desenha e o unico que sabe se aquilo sao
   euros, uma percentagem ou uma contagem — e a funcao de formatar nao pode
   viajar, porque isto vai dentro de um atributo do HTML.
   Recebe: labels — as etiquetas do eixo; series — [{nome,cor,vals}]; xs — a
   posicao de cada coluna, em unidades do viewBox; fmt (opcional) — como
   escrever um valor, o mesmo que o grafico usa no eixo.
   Devolve: o atributo data-lido pronto a colar na tag, ou '' sem series. */
function dadosParaLer(labels,series,xs,fmt){
  if(!labels||!labels.length||!series||!series.length||!xs||!xs.length)return '';
  const d={W:W,xs:xs.map(x=>+x.toFixed(1)),rot:labels,s:seriesEscritas(series,fmt)};
  return ` data-lido="${esc(JSON.stringify(d))}"`;
}

/* As series com os valores ja escritos, na forma curta que viaja no data-lido
   e de que a cabeca tira o molde: os dois tem de ler exatamente o mesmo texto,
   senao o molde media uma leitura que nao e a que aparece.
   Recebe: series — [{nome,cor,vals}] (vals em numeros); fmt (opcional) — como
   escrever um valor (por omissao euro; se rebentar, cai no euro).
   Devolve: [{n,c,v}] — o nome, a cor e os valores em texto. */
function seriesEscritas(series,fmt){
  const F=fmt||euro;
  const escreve=v=>{try{return String(F(+v||0))}catch(e){return String(euro(+v||0))}};
  return (series||[]).map(x=>({n:x.nome||'',c:x.cor||'',v:(x.vals||[]).map(escreve)}));
}

/* Um pedaco da leitura: um texto so (a leitura de uma coluna) ou todos os
   textos que la podem aparecer, cada um no seu <span> (o molde). No molde, o
   CSS poe os <span> todos na mesma celula (estilos.css:.chartmolde), e o
   pedaco fica com a largura do mais LARGO — que nao e o de mais letras: «mai»
   e mais largo do que «jan».
   Recebe: x — o texto, ou a lista dos textos (repetidos contam uma vez).
   Devolve: o HTML, escapado. */
function pilha(x){
  const txt=v=>esc(String(v==null?'':v));
  if(!Array.isArray(x))return txt(x);
  return [...new Set(x.map(v=>String(v==null?'':v)))].map(v=>`<span>${txt(v)}</span>`).join('');
}

/* O interior de uma leitura: o rotulo e uma linha por serie (bolinha, nome,
   valor). Serve a leitura de cada coluna (graficos.js:mostrarColuna) e o
   molde que guarda o lugar (graficos.js:cabecaDaLeitura) — o mesmo HTML, para
   terem as mesmas linhas e a mesma altura.
   Os tres pedacos de cada linha sao filhos diretos da leitura, que e uma
   grelha de tres colunas: os valores alinham todos pela direita, na mesma
   coluna, seja qual for o comprimento do nome de cada serie.
   Recebe: rot — o rotulo da coluna (o mes, o ano), ou no molde a lista de
   todos; linhas — [{n,c,v}] com um valor ja escrito por serie (no molde, v
   e a lista de todos os valores da serie).
   Devolve: o HTML. Com uma serie sem nome, o rotulo faz de nome na unica
   linha (a leitura de uma linha so, .uma no CSS). */
function linhasDaLeitura(rot,linhas){
  const vl=x=>`<span class="lvl">${pilha(x.v)}</span>`;
  if(linhas.length===1&&!linhas[0].n)
    return `<b>${pilha(rot)}</b><i data-fundo="${esc(linhas[0].c)}"></i>${vl(linhas[0])}`;
  return `<b>${pilha(rot)}</b>`+linhas.map(x=>
    `<i data-fundo="${esc(x.c)}"></i><span class="lnm">${esc(x.n)}</span>${vl(x)}`).join('');
}

/* Se a cabeca de um grafico empilha: a legenda em cima, a toda a largura, e
   a leitura por baixo dela, no canto. Lado a lado, um nome comprido ou cinco
   linhas de legenda espremiam a leitura ou a legenda (o porque, no bloco «LER
   COM O DEDO» acima).
   Recebe: s — as series escritas, [{n,c,v}].
   Devolve: true quando empilha. */
function cabecaEmpilha(s){
  return s.length>CAB_SERIES||s.some(x=>x.n.length>CAB_NOME_CURTO);
}

/* O grafico pronto a ler: a cabeca com a legenda a esquerda e o lugar da
   leitura no canto superior direito e, por baixo, a caixa do desenho, as duas
   dentro do contentor por onde a leitura se encontra.
   O lugar leva o molde — todos os rotulos e, por serie, todos os valores,
   escondidos e empilhados (graficos.js:pilha) — que lhe da a altura e a
   largura desde a primeira pintura; e a leitura que se ve, vazia, por cima
   dele.
   Recebe: caixa — o HTML do .chartbox com o <svg>; labels — as etiquetas do
   eixo; series — [{nome,cor,vals}], as mesmas que foram para o data-lido;
   fmt (opcional) — como escrever os valores; leg — o HTML da legenda ('' sem
   legenda: o lugar fica sozinho, no canto direito por cima do desenho);
   ler (opcional) — o indice da coluna que a leitura mostra ANTES de alguem
   tocar (a Visao geral: o mes corrente, como o canvas escreve «out 2026 ·
   Receita … · Despesas …» por cima das barras). Com ele a leitura fica sempre
   acesa (.chartler.fixa), o dedo troca-a enquanto percorre e, ao largar, ela
   volta a essa coluna (graficos.js:largarLeitura). Sem ele, nasce vazia.
   Devolve: o HTML do contentor .chartler; sem colunas ou sem series, a caixa
   e a legenda como vieram, sem lugar nenhum (nao ha nada para ler). */
function cabecaDaLeitura(caixa,labels,series,fmt,leg,ler){
  const s=seriesEscritas(series,fmt);
  if(!labels||!labels.length||!s.length)return caixa+(leg||'');
  const molde=linhasDaLeitura(labels,s.map(x=>({n:x.n,c:x.c,v:x.v})));
  const uma=s.length===1&&!s[0].n?' uma':'';
  const i=Number.isInteger(ler)&&ler>=0&&ler<labels.length?ler:-1;
  const lida=i<0?'':linhasDaLeitura(labels[i],s.map(x=>({n:x.n,c:x.c,v:x.v[i]})));
  return `<div class="chartler${i<0?'':' fixa'}"${i<0?'':` data-ler="${i}"`}><div class="chartcab${cabecaEmpilha(s)?' empilhado':''}${leg?'':' so'}">${leg||''}`+
    `<div class="chartlugar"><div class="chartlido chartmolde${uma}" aria-hidden="true">${molde}</div>`+
    `<div class="chartlido${uma}"${i<0?'':` data-col="${i}"`}>${lida}</div></div></div>${caixa}</div>`;
}

/* A leitura que se ve de um grafico: na cabeca do mesmo grafico, e nao
   dentro da caixa — a cabeca e irma da caixa, e e o contentor que as junta.
   Recebe: caixa — o .chartbox.
   Devolve: o elemento da leitura (o .chartlido que nao e o molde), ou null
   num grafico sem cabeca. */
function lugarDaLeitura(caixa){
  const ler=caixa&&caixa.closest&&caixa.closest('.chartler');
  return ler&&ler.querySelector?ler.querySelector('.chartlugar>.chartlido:not(.chartmolde)'):null;
}

/* Onde e que o dedo esta, em indice de coluna.
   Recebe: caixa — o .chartbox; d — os dados guardados; cx — o x do ponteiro em
   pixeis do ecra.
   Devolve: o indice da coluna mais proxima, dentro dos limites. */
function colunaSobODedo(caixa,d,cx){
  const r=caixa.getBoundingClientRect();
  if(!r.width)return 0;
  const vx=(cx-r.left)/r.width*d.W;                 // pixeis do ecra -> unidades do desenho
  /* a mais proxima, e nao uma conta sobre os limites: as colunas de um
     histograma nao estao onde os pontos de uma linha estariam */
  let melhor=0,dist=Infinity;
  (d.xs||[]).forEach(function(x,i){const p=Math.abs(x-vx);if(p<dist){dist=p;melhor=i}});
  return melhor;
}

/* Mostra a coluna que o dedo escolheu: a guia no desenho e a leitura no
   canto da cabeca. A leitura so se reescreve quando a coluna muda — o dedo
   dispara dezenas de pointermove dentro da mesma coluna.
   Recebe: caixa — o .chartbox; i — o indice da coluna.
   Devolve: nada — mexe na guia dentro da caixa e na leitura da cabeca (num
   grafico sem cabeca, so na guia: a leitura nunca volta para cima do
   desenho). */
function mostrarColuna(caixa,i){
  let d;try{d=JSON.parse(caixa.getAttribute('data-lido')||'')}catch(e){return}
  if(!d)return;
  const x=(d.xs||[])[i];
  if(x==null)return;
  let guia=caixa.querySelector('.chartguia');
  if(!guia){guia=document.createElement('i');guia.className='chartguia';caixa.appendChild(guia)}
  guia.style.left=(x/d.W*100).toFixed(2)+'%';
  lerColuna(caixa,i,d);
  caixa.classList.add('a-ler');
}

/* Escreve na leitura da cabeca o rotulo e os valores de uma coluna, sem mexer
   na guia: e o que o dedo faz a cada coluna nova (graficos.js:mostrarColuna) e
   o que o largar faz para voltar a coluna fixa. So reescreve quando a coluna
   muda — o dedo dispara dezenas de pointermove dentro da mesma.
   Recebe: caixa — o .chartbox; i — o indice da coluna; d (opcional) — o
   data-lido ja lido (sem ele, le-se da caixa).
   Devolve: nada. */
function lerColuna(caixa,i,d){
  if(!d){try{d=JSON.parse(caixa.getAttribute('data-lido')||'')}catch(e){return}}
  if(!d||(d.xs||[])[i]==null)return;
  const lido=lugarDaLeitura(caixa);
  if(lido&&lido.getAttribute('data-col')!==String(i)){
    lido.innerHTML=linhasDaLeitura((d.rot||[])[i],(d.s||[]).map(x=>({n:x.n,c:x.c,v:(x.v||[])[i]})));
    lido.setAttribute('data-col',String(i));
  }
}

/* Larga a leitura: a guia sai e o grafico volta ao que era — a leitura
   apaga-se, ou, num grafico com coluna fixa (cabecaDaLeitura com ler), volta
   a essa coluna em vez de ficar na ultima que o dedo leu.
   Recebe: caixa — o .chartbox (com null nao faz nada).
   Devolve: nada. */
function largarLeitura(caixa){
  if(!caixa)return;
  caixa.classList.remove('a-ler');
  const ler=caixa.closest&&caixa.closest('.chartler');
  const fixa=ler&&typeof ler.getAttribute==='function'?ler.getAttribute('data-ler'):null;
  if(fixa!=null&&fixa!=='')lerColuna(caixa,Number(fixa));
}

/* Os gestos de ler, registados uma vez no documento: os graficos nascem e
   morrem a cada repintura, e ouvintes pendurados neles morriam com eles. */
document.addEventListener('pointerdown',function(e){
  const caixa=e.target.closest&&e.target.closest('.chartbox[data-lido]');
  if(!caixa)return;
  /* o gesto passa a ser da caixa do princípio ao fim: sem isto, o ponteiro
     anda a saltar de forma em forma e há quem lhe queira pegar pelo caminho */
  try{caixa.setPointerCapture(e.pointerId)}catch(x){}
  mostrarColuna(caixa,colunaSobODedo(caixa,JSON.parse(caixa.getAttribute('data-lido')),e.clientX));
},true);
/* segurar num gráfico é ler, não é pedir um menu */
document.addEventListener('contextmenu',function(e){
  if(e.target&&e.target.closest&&e.target.closest('.chartbox[data-lido]'))e.preventDefault();
});
document.addEventListener('pointermove',function(e){
  const caixa=document.querySelector('.chartbox.a-ler[data-lido]');
  if(!caixa||e.buttons===0&&e.pointerType!=='touch')return;
  mostrarColuna(caixa,colunaSobODedo(caixa,JSON.parse(caixa.getAttribute('data-lido')),e.clientX));
},true);
/* Só o dedo a levantar acaba a leitura. O pointerleave saiu da lista: ouvido
   em captura no documento, dispara ao passar de uma barra para a seguinte
   DENTRO do próprio gráfico, e a leitura piscava a meio do arrasto. */
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,function(){
  largarLeitura(document.querySelector('.chartbox.a-ler'));
},true));

/* mostra no máximo ~13 etiquetas para não ficarem ilegíveis
   Recebe: labels — array das etiquetas (strings) do eixo X.
   Devolve: novo array do mesmo tamanho, com '' nas posições que se escondem
   (alinhado ao fim: a última etiqueta aparece sempre). */
function thinLabels(labels){
  const n=labels.length,step=Math.ceil(n/13);
  if(step<=1)return labels.slice();
  return labels.map((l,i)=>((n-1-i)%step===0)?l:'');   /* alinhado ao último: o fim aparece sempre */
}
/* Um valor do eixo, curto, na unidade do eixo inteiro: em milhares («1,5k»,
   «−2k») quando a maior marca chega aos mil, senão por extenso; as casas são
   as que o passo pede, iguais em todas as marcas, e o zero é «0». O menos é
   o tipográfico (−), como o do money e o da leitura ao lado.
   Recebe: v — o número; passo — a distância entre as marcas; emK — verdadeiro
   para escrever em milhares.
   Devolve: o texto. */
function kfmt(v,passo,emK){
  if(!v)return '0';
  const d=emK?1000:1,p=(passo||1)/d;
  /* as casas do passo: 500 em milhares é 0,5 (uma casa), 250 é 0,25 (duas) */
  let casas=0;
  while(casas<3&&Math.abs(p*Math.pow(10,casas)-Math.round(p*Math.pow(10,casas)))>1e-6)casas++;
  const t=(Math.abs(v)/d).toFixed(casas).replace('.',',');
  return (v<0?'−':'')+t+(emK?'k':'');
}
/* As marcas «redondas» de um eixo: múltiplos de um passo de 1, 2 ou 5 vezes
   uma potência de dez (e 2,5 a partir dos milhares: «2,5k», nunca «0,25k»),
   dentro de [min, max] — com o zero, que é onde está a linha mais forte —, no
   máximo cinco. Partir o intervalo em quartos exatos dava «1,7k · 575 · −529
   · −1,6k», números que ninguém lê de relance.
   Recebe: min, max — os extremos do eixo (min < max).
   Devolve: {passo, vals} — o passo e os valores das marcas, de baixo para cima. */
function marcasDoEixo(min,max){
  let mag=Math.pow(10,Math.floor(Math.log10((max-min)/5)));
  for(let volta=0;volta<12;volta++,mag*=10){
    for(const f of mag>=1000?[1,2,2.5,5]:[1,2,5]){
      const passo=f*mag,a=Math.ceil(min/passo-1e-9),b=Math.floor(max/passo+1e-9);
      if(b-a+1<=5){const vals=[];for(let k=a;k<=b;k++)vals.push(Math.round(k*passo*1e6)/1e6);return {passo,vals}}
    }
  }
  return {passo:max-min,vals:[min,max]};
}
// Grelha e valores do eixo Y: as marcas redondas entre min e max
// (graficos.js:marcasDoEixo), cada uma à sua altura, formatadas com fmt (ou
// kfmt, na mesma unidade em todo o eixo).
// Recebe: min, max — os valores dos extremos do eixo (iguais: só a marca do
// fundo, com esse valor); x0, x1 — os limites
// horizontais da área do gráfico (unidades do viewBox); y0, y1 — os verticais
// (y0 em cima, y1 na base); fmt (opcional) — função que formata cada valor
// (sem ela usa-se kfmt).
// Devolve: o fragmento SVG (string) que os gráficos de linhas e de barras partilham.
function axisY(min,max,x0,x1,y0,y1,fmt){
  let g='';
  /* sem amplitude (uma série toda a zero) não há cinco marcas para dar: as
     marcas de 0 a 1, arredondadas, diziam «0, 0, 1, 1, 1». Fica o zero. */
  if(max===min)return `<line x1="${x0}" y1="${y1}" x2="${x1}" y2="${y1}" stroke="var(--line)" stroke-width="1"/>`+
    `<text x="${x0-6}" y="${(y1+3.2).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--muted)">${fmt?esc(fmt(min)):kfmt(min)}</text>`;
  /* cada marca no seu y proporcional, com a mesma conta do Y() de quem chama:
     o intervalo não se alarga aqui, senão as marcas desalinhavam dos dados */
  const m=marcasDoEixo(min,max),emK=Math.max(...m.vals.map(Math.abs))>=1000;
  m.vals.forEach(v=>{const y=y1-(y1-y0)*(v-min)/(max-min);
    g+=`<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x1}" y2="${y.toFixed(1)}" stroke="var(--line)" stroke-width="1"/>`;
    g+=`<text x="${x0-6}" y="${(y+3.2).toFixed(1)}" text-anchor="end" font-size="9" fill="var(--muted)">${fmt?esc(fmt(v)):kfmt(v,m.passo,emK)}</text>`});
  return g;
}
/* As divisões de um gráfico mês a mês: uma linha vertical tracejada entre
   duas colunas, onde um ano acaba e o seguinte começa (dez | jan), com o ano
   novo pequeno ao lado — o mesmo traço e a mesma letra das marcas das
   décadas. O ano fica por cima da área do desenho, na margem de cima: as
   barras chegam ao topo dela, e dentro dela o ano caía em cima da barra de
   janeiro. É um traço, na cor da frente, para se ver no escuro forçado do
   Samsung (design.md «Tema escuro e a regra do color-scheme»).
   Recebe: divisoes — array de {i, label} (i o índice da primeira coluna do
   ano novo; as que caem fora de 1..n−1 saltam-se); xDe — função i → o x da
   fronteira antes da coluna i; n — o número de colunas; y0, y1 — o topo e a
   base da área do desenho.
   Devolve: o fragmento SVG (string), vazio sem divisões. */
function divisoesSvg(divisoes,xDe,n,y0,y1){
  return (divisoes||[]).filter(d=>Number.isInteger(d.i)&&d.i>0&&d.i<n).map(d=>{const x=xDe(d.i);
    return `<line class="gdivisao" x1="${x.toFixed(1)}" y1="${y0}" x2="${x.toFixed(1)}" y2="${y1}" stroke="var(--line2)" stroke-width="1" stroke-dasharray="3 3"/>`+
      (d.label?`<text x="${(x+3).toFixed(1)}" y="${(y0-1.5).toFixed(1)}" font-size="8.5" fill="var(--muted)">${esc(d.label)}</text>`:'')}).join('');
}
/* Gráfico de linhas com área sombreada e dica em cada ponto. series=[{name,values,color}],
   labels no eixo X; o: h (altura), fmt (formatação dos valores, por omissão euro),
   area:false tira o sombreado, marks=[{i,label}] põe linhas verticais de referência,
   divisoes=[{i,label}] põe a linha a meio entre o ponto i−1 e o i, onde muda o
   ano (graficos.js:divisoesSvg),
   rotulos=[…] dá à leitura (e à descrição e às dicas) os rótulos por extenso quando
   o eixo os leva encurtados — o eixo das projeções diz «30», e a leitura «2030»;
   ler=i deixa a leitura acesa na coluna i antes de alguém tocar (cabecaDaLeitura);
   lerFmt escreve a leitura e as dicas de outra maneira que o eixo (a Visão
   geral lê o acumulado com os cêntimos, como o indicador «Fluxo de caixa», e o
   eixo fica curto).
   Substitui valores não finitos por 0 (mexe nos arrays recebidos).
   Recebe: series — array de séries {name, values, color} (values em números;
   color opcional, sai da paleta); labels — etiquetas do eixo X, uma por ponto;
   o (opcional) — as opções h, fmt, lerFmt, area, marks, divisoes, rotulos e ler descritas acima.
   Devolve: HTML pronto a inserir — a cabeça com o lugar da leitura no canto
   superior direito (graficos.js:cabecaDaLeitura) e, por baixo, o desenho;
   com mais de uma série, a legenda à esquerda desse lugar. */
function cLine(series,labels,o){
  o=o||{};const h=o.h||180,x0=44,x1=W-6,y0=10,y1=h-8,F=o.lerFmt||o.fmt||euro;
  /* o que a leitura diz de cada ponto: por extenso quando vem, senão o do eixo */
  const rot=labels.map((l,i)=>o.rotulos&&o.rotulos[i]!=null?o.rotulos[i]:l);
  series.forEach(s=>{s.values=s.values.map(v=>isFinite(v)?v:0)});
  const all=[].concat(...series.map(s=>s.values));
  let max=Math.max(0,...all),min=Math.min(0,...all);
  /* tudo a zero: o eixo só tem o zero (graficos.js:axisY), e a escala de 0 a 1
     serve só para pôr a linha no fundo */
  const plano=max===min;
  if(plano){max=max||1;min=Math.min(0,min)}
  const pad=(max-min)*.08;max+=pad;if(min<0)min-=pad;
  const X=i=>x0+(x1-x0)*(labels.length<2?0.5:i/(labels.length-1));
  const Y=v=>y1-(y1-y0)*((v-min)/(max-min));
  let g=plano?axisY(0,0,x0,x1,y0,y1,o.fmt):axisY(min,max,x0,x1,y0,y1,o.fmt);
  /* barras verticais no início de cada década */
  (o.marks||[]).forEach(m=>{
    if(m.i<0||m.i>=labels.length)return;
    g+=`<line x1="${X(m.i).toFixed(1)}" y1="${y0}" x2="${X(m.i).toFixed(1)}" y2="${y1}" stroke="var(--line2)" stroke-width="1" stroke-dasharray="3 3"/>`;
    g+=`<text x="${(X(m.i)+3).toFixed(1)}" y="${(y0+8).toFixed(1)}" font-size="8.5" fill="var(--muted)">${esc(m.label)}</text>`;
  });
  g+=divisoesSvg(o.divisoes,i=>(X(i-1)+X(i))/2,labels.length,y0,y1);
  if(min<0)g+=`<line x1="${x0}" y1="${Y(0).toFixed(1)}" x2="${x1}" y2="${Y(0).toFixed(1)}" stroke="var(--line2)"/>`;
  series.forEach((s,si)=>{
    const c=s.color||PAL[si%PAL.length];
    const pts=s.values.map((v,i)=>`${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    if(o.area!==false)g+=`<polygon points="${X(0).toFixed(1)},${Y(Math.max(min,0)).toFixed(1)} ${pts} ${X(s.values.length-1).toFixed(1)},${Y(Math.max(min,0)).toFixed(1)}" fill="${c}" opacity=".12"/>`;
    g+=`<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    s.values.forEach((v,i)=>{
      const tip=`${rot[i]}${series.length>1?' · '+s.name:''}: ${F(v)}`;
      if(s.values.length<=26)g+=`<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="2.6" fill="var(--card)" stroke="${c}" stroke-width="1.8"><title>${esc(tip)}</title></circle>`;
    });
  });
  /* rótulos do eixo X no próprio SVG, alinhados com os pontos (a régua HTML ficava desalinhada) */
  thinLabels(labels).forEach((l,i)=>{
    if(l==='')return;
    g+=`<text x="${X(i).toFixed(1)}" y="${h+8}" font-size="9" fill="var(--muted)" text-anchor="middle">${esc(l)}</text>`;
  });
  /* com uma serie so, a leitura nao repete o nome dela: e o do cartao */
  const ler=series.map((s,i)=>({nome:series.length>1?s.name:'',cor:s.color||PAL[i%PAL.length],vals:s.values}));
  return cabecaDaLeitura(`<div class="chartbox"${dadosParaLer(rot,ler,labels.map((_,i)=>X(i)),F)}><svg viewBox="0 0 ${W} ${h+13}" role="img"${descricaoDoGrafico(o.titulo||'Evolução',rot)}>${g}</svg></div>`,
    rot,ler,F,series.length>1?legend(series.map((s,i)=>({label:s.name,color:s.color||PAL[i%PAL.length]})),false):'',o.ler);
}
/* Barras empilhadas: cada grupo é um array de segmentos {label,value,color}, com os
   positivos a empilhar para cima e os negativos para baixo (rendas contra despesas).
   Recebe: groups — array de grupos, cada um o tal array de segmentos {label,
   value, color} (value em euros; negativo empilha para baixo); labels —
   etiquetas do eixo X, uma por grupo; o (opcional) — h é a altura do gráfico,
   destaque=i pinta por trás da coluna i a faixa suave do cobalto (o mês
   corrente, no canvas da Visão geral), ler=i deixa a leitura acesa nessa
   coluna antes de alguém tocar (cabecaDaLeitura), fmt escreve a leitura (o
   eixo fica curto, kfmt) e desceAoContrario empilha os negativos pela ordem
   inversa — a Visão geral põe as prestações (constantes) junto ao eixo e as
   despesas (as que variam) no fundo, como o canvas, sem trocar a ordem da
   legenda nem da leitura. previstoDe=i diz que as colunas de i em diante são
   previstas e não registadas (a Visão geral: os meses depois do corrente, com
   o que os planeados preveem): as barras delas esbatem (.gprevista), a
   legenda ganha a entrada «previsto» e a leitura, a descrição e as dicas
   dizem «nov · previsto» — o eixo fica «nov». divisoes=[{i,label}] põe a
   linha tracejada na fronteira antes da coluna i, onde muda o ano
   (graficos.js:divisoesSvg), e rotulos=[…] dá à leitura e às dicas os
   rótulos por extenso quando o eixo os leva curtos (o eixo «nov», a leitura
   «nov 2026»).
   Devolve: HTML — a cabeça: a legenda (junta-se a partir das etiquetas que
   aparecem nos segmentos) à esquerda e o lugar da leitura no canto superior
   direito (graficos.js:cabecaDaLeitura); e, por baixo, o desenho. */
function cBars(groups,labels,o){
  o=o||{};const h=o.h||190,x0=44,x1=W-6,y0=10,y1=h-8;
  const pv=Number.isInteger(o.previstoDe)&&o.previstoDe>=0&&o.previstoDe<groups.length?o.previstoDe:-1;
  const prevista=i=>pv>-1&&i>=pv;
  /* o que a leitura (e a dica e a descrição) diz de cada coluna: por extenso
     quando vem (rotulos, «nov 2026»), senão o do eixo */
  const rot=labels.map((l,i)=>{const r=o.rotulos&&o.rotulos[i]!=null?o.rotulos[i]:l;return prevista(i)?r+' · previsto':r});
  const tops=groups.map(g=>sum(g.filter(v=>v.value>0).map(v=>v.value)));
  const bots=groups.map(g=>sum(g.filter(v=>v.value<0).map(v=>v.value)));
  const max=Math.max(1,...tops),min=Math.min(0,...bots);
  const Y=v=>y1-(y1-y0)*((v-min)/(max-min));
  const bw=(x1-x0)/groups.length,w=Math.max(3,bw*.6);
  /* a faixa do destaque vai PRIMEIRO: em SVG pinta por cima quem vem depois, e
     assim a grelha e as barras ficam por cima dela; desce até aos rótulos do
     eixo, para o mês se ler dentro dela */
  const dx=Number.isInteger(o.destaque)&&o.destaque>=0&&o.destaque<groups.length?o.destaque:-1;
  let g=dx<0?'':`<rect class="gdestaque" x="${(x0+bw*dx+1).toFixed(1)}" y="${y0-6}" width="${Math.max(2,bw-2).toFixed(1)}" height="${(h+13-(y0-6)).toFixed(1)}" rx="6" fill="var(--accent-soft)"/>`;
  g+=axisY(min,max,x0,x1,y0,y1);
  g+=divisoesSvg(o.divisoes,i=>x0+bw*i,groups.length,y0,y1);
  g+=`<line x1="${x0}" y1="${Y(0).toFixed(1)}" x2="${x1}" y2="${Y(0).toFixed(1)}" stroke="var(--line2)"/>`;
  /* conta as colunas que chegam a desenhar alguma coisa, e não os meses: num
     ano com uma só despesa em dezembro, o índice do grupo dava-lhe o último
     degrau e a barra ficava 150ms invisível à espera de nada */
  let col=0;
  const colunas=groups.filter(g=>g.some(s=>s.value)).length;
  groups.forEach((grp,i)=>{
    const cx=x0+bw*i+bw/2;let up=0,dn=0;
    /* o atraso é da coluna e não do segmento: as parcelas de uma mesma coluna
       sobem juntas, senão a barra empilhada crescia aos bocados */
    const atraso=grp.some(s=>s.value)?atrasoEntrada(col++,colunas):'';
    const segs=o.desceAoContrario?grp.filter(s=>s.value>=0).concat(grp.filter(s=>s.value<0).reverse()):grp;
    /* a coluna prevista vai num <g> que a esbate inteira (estilos.css:.gprevista) */
    const emGrupo=prevista(i)&&grp.some(s=>s.value);
    if(emGrupo)g+='<g class="gprevista">';
    segs.forEach(seg=>{
      if(!seg.value)return;
      const a=seg.value>0?up:dn,b=a+seg.value;
      if(seg.value>0)up=b;else dn=b;
      const ya=Y(Math.max(a,b)),yb=Y(Math.min(a,b));
      const tip=`${rot[i]} · ${seg.label}: ${(o.fmt||euro)(Math.abs(seg.value))}`;
      /* «desce» = está abaixo da linha do zero, e por isso cresce a partir do
         TOPO. Sem isto crescia a partir do fundo do gráfico para cima, solta
         do eixo, e só assentava no fim (index.html:.gbar.desce). */
      /* sem onclick: quem le o valor e o dedo a percorrer o grafico, e cada
         forma com um toque proprio era mais uma paragem do Tab sem destino */
      g+=`<rect class="gbar${seg.value<0?' desce':''}" x="${(cx-w/2).toFixed(1)}" y="${ya.toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(1,yb-ya).toFixed(1)}" rx="2" fill="${seg.color}"${atraso?` data-atraso="${atraso}"`:''}><title>${esc(tip)}</title></rect>`;
    });
    if(emGrupo)g+='</g>';
  });
  const names=[];groups.forEach(g2=>g2.forEach(s=>{if(!names.some(n=>n.label===s.label))names.push({label:s.label,color:s.color})}));
  thinLabels(labels).forEach((l,i)=>{
    if(l==='')return;
    g+=`<text x="${(x0+bw*i+bw/2).toFixed(1)}" y="${h+8}" font-size="9" fill="var(--muted)" text-anchor="middle">${esc(l)}</text>`;
  });
  const ler=names.map(nm=>({nome:nm.label,cor:nm.color,
    vals:groups.map(gr=>sum(gr.filter(x=>x.label===nm.label).map(x=>x.value)))}));
  /* a entrada «previsto» da legenda: sem cor de série, a bolinha esbatida
     como as barras (estilos.css:.legend .li.prevista) */
  const leg=names.concat(pv>-1?[{label:'previsto',color:'',cls:'prevista'}]:[]);
  return cabecaDaLeitura(`<div class="chartbox"${dadosParaLer(rot,ler,groups.map((_,i)=>x0+bw*i+bw/2),o.fmt)}><svg viewBox="0 0 ${W} ${h+13}" role="img"${descricaoDoGrafico((o.titulo||'Entradas e saídas')+(pv>-1?' (previsto de '+labels[pv]+' em diante)':''),labels)}>${g}</svg></div>`,
    rot,ler,o.fmt,legend(leg,false),o.ler);
}
/* Anel de proporções com o total ao centro. items=[{label,value,color}] — valores ≤ 0
   ficam de fora. o: center substitui o texto central, sub é a linha pequena por baixo,
   onPick é o nome de uma função global chamada com a etiqueta da fatia (ou da legenda)
   em que se toca.
   Recebe: items — array de fatias {label, value, color} (value numérico; color
   opcional, sai da paleta); o (opcional) — as opções center, sub e onPick acima.
   Devolve: HTML com a legenda ao lado; "Sem dados." quando o total é zero. */
function cDonut(items,o){
  o=o||{};const S=150,th=26,r=(S-th)/2,c=S/2;
  items=items.filter(i=>i.value>0);
  const tot=sum(items.map(i=>i.value));
  if(!tot)return `<div class="hint">Sem dados.</div>`;
  let a=-Math.PI/2,g='';
  items.forEach((it,idx)=>{
    const col=it.color||PAL[idx%PAL.length],ang=it.value/tot*Math.PI*2;
    if(ang>=Math.PI*2-1e-6){g+=`<circle class="gdonut${o.onPick?' u-cur-pointer':''}" pathLength="1" cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-width="${th}" ${o.onPick?`data-toca="vista" data-click="${o.onPick}('${jsq(it.label)}')"`:''}/>`;return}
    const b=a+ang,L=ang>Math.PI?1:0;
    const tip=`${it.label}: ${euro(it.value)} (${pct(it.value/tot,0)})`;
    /* Sem balao: a legenda ao lado ja tem o rotulo, o valor e a percentagem
       de cada fatia, e o balao repetia-o a roubar o toque — que aqui tem uma
       acao a serio, entrar na categoria. E cada fatia com onclick era mais uma
       paragem do Tab que nao leva a lado nenhum. */
    const act=o.onPick?`data-toca="vista" data-click="${o.onPick}('${jsq(it.label)}')"`:'';
    g+=`<path class="gdonut${o.onPick?' u-cur-pointer':''}" pathLength="1" d="M${(c+r*Math.cos(a)).toFixed(2)} ${(c+r*Math.sin(a)).toFixed(2)} A${r} ${r} 0 ${L} 1 ${(c+r*Math.cos(b)).toFixed(2)} ${(c+r*Math.sin(b)).toFixed(2)}" fill="none" stroke="${col}" stroke-width="${th}" ${act}><title>${esc(tip)}</title></path>`;
    a=b;
  });
  g+=`<text x="${c}" y="${c-1}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">${o.center||euro(tot)}</text>`;
  /* a 10 e não a 8,5: num anel de 132px a 8,5 dava letra de 7px, abaixo do
     que se lê (o canvas tem a linha de baixo a 11px) */
  if(o.sub)g+=`<text x="${c}" y="${c+14}" text-anchor="middle" font-size="10" fill="var(--muted)">${esc(o.sub)}</text>`;
  return `<div class="donut">
    <div class="chartbox pie"><svg viewBox="0 0 ${S} ${S}" role="img">${g}</svg></div>
    <div class="leg">${legend(items.map((it,i)=>({label:it.label,color:it.color||PAL[i%PAL.length],value:euro(it.value),extra:pct(it.value/tot,0),
      act:o.onPick?`${o.onPick}('${jsq(it.label)}')`:''})),true)}</div></div>`;
}
// Barras horizontais em HTML puro (sem SVG): uma linha por item, com a largura
// proporcional ao maior valor absoluto e os negativos a laranja (dinheiro que
// sai é --out; o vermelho é só perigo). o.fmt formata os valores.
// Recebe: items — array de {label, value, color, sub} (value numérico; color
// opcional; sub opcional — a segunda parte do nome, mais apagada: «Ana · T2 Lisboa»);
// o (opcional) — fmt é a função que formata os valores (por omissão euro).
// Devolve: HTML (string) com as barras — ou "Sem dados." se a lista vier vazia.
function cHBars(items,o){
  o=o||{};if(!items.length)return `<div class="hint">Sem dados.</div>`;
  const max=Math.max(...items.map(i=>Math.abs(i.value)))||1;
  /* Sem balao: cada linha ja tem o nome e o valor escritos por cima da barra.
     O balao repetia-os, e o onclick que o trazia fazia de cada linha uma
     paragem do Tab sem destino. */
  return `<div class="legend u-g-11px">${items.map((it,i)=>{
    const neg=it.value<0,col=it.color||(neg?'var(--out)':PAL[i%PAL.length]);
    return `<div><div class="li u-mb-4px"><span class="nm u-c-v-ink">${esc(it.label)}${it.sub?` <span class="small">· ${esc(it.sub)}</span>`:''}</span>
      <span class="vl ${neg?'neg':''}">${o.fmt?o.fmt(it.value):euro(it.value)}</span></div>
      <div class="u-h-8px u-br-99px u-bg-v-chip u-ov-hidden">
      <i class="ghbar u-d-block u-h-100pc u-br-99px" data-largura="${(Math.abs(it.value)/max*100).toFixed(1)}" data-fundo="${col}" data-atraso="${atrasoEntrada(i,items.length)}"></i></div></div>`}).join('')}</div>`;
}
// Legenda com bolinha de cor. withVal acrescenta valor e percentagem; itens com "act" ficam clicáveis.
// Recebe: items — array de {label, color} e, conforme o caso, value (texto já
// formatado), extra (a percentagem), act (o código a correr ao tocar) e cls (uma
// classe a mais na linha; com color '', a bolinha fica com a cor que o CSS lhe der);
// withVal — verdadeiro para mostrar value e extra. O rótulo, o valor e a
// percentagem são texto e escapam-se aqui: quem chama passa-os crus.
// Devolve: HTML (string) da legenda.
function legend(items,withVal){
  return `<div class="legend">${items.map(i=>`<div class="li ${i.act?'tap':''}${i.cls?' '+i.cls:''}" ${i.act?`data-toca="vista" data-click="${i.act}"`:''}><span class="dot"${i.color!==''?` data-fundo="${i.color}"`:''}></span>
    <span class="nm">${esc(i.label)}</span>${withVal?`<span class="vl">${esc(i.value||'')}</span>${i.extra?`<span class="small u-minw-38px u-ta-right">${esc(i.extra)}</span>`:''}`:''}</div>`).join('')}</div>`;
}
