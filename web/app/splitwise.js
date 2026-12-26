/* ================= SPLITWISE =================
   A importação das despesas de um grupo do Splitwise (o CSV de «Export as
   spreadsheet»). Lança o custo total de cada linha — a Declaração é que
   reparte pela quota do imóvel (D122) —, com a categoria e a subcategoria que
   a app trata (mapCat, D123). Ficam de fora, contados na pré-visualização: os
   acertos entre as pessoas do grupo (D124), os custos negativos, que são
   reembolsos (D125), as linhas noutra moeda sem o valor em euros escrito
   (D129), as que já estão na base deste imóvel (pela chave da linha, swKey, e
   por multiplicidade — D126), as apagadas de propósito depois de importadas
   (na ficha do imóvel, p.swIgnoradas, para valerem a todas as contas dele — N102;
   as antigas nas definições, settings.swIgnoradas) e as de antes do «Só desde»
   (D127), listadas as que
   não estão no imóvel. Num grupo com quem não é dono (o inquilino), a janela
   pergunta quem e a parte dessas pessoas sai do custo (D11). O «Anular» anula
   só um lote meu, e diz quanto sai de cada ano (D128). A coluna do CSV de
   cada campo do movimento (data, descrição, montante, categoria, moeda)
   escolhe-se na janela, a partir do que a app adivinha (swEscolha, KAN-185). */
let swRows=null,swHead=null;
/* Os valores em euros escritos na janela para as linhas noutra moeda (D129),
   pelo índice da linha no CSV: ficam quando se muda o imóvel ou o «Só desde»,
   que voltam a desenhar a pré-visualização. */
let swEuros={};
/* A resposta à pergunta «o grupo tem alguém que não é dono?» (D11): resp ''
   (por responder), '0' (são todos donos) ou '1' (há quem não seja); nao, as
   colunas das pessoas que não são donas ({índice: true}). Volta ao princípio
   a cada CSV lido (swParse). */
let swGrupo={resp:'',nao:{}};
/* A coluna do CSV de cada campo do movimento, escolhida na janela (KAN-185):
   {head, data, desc, custo, cat, moeda}, cada campo um índice ou -1
   («Nenhuma»). Só vale para o cabeçalho com que foi feita (head, o próprio
   swHead): a cada CSV lido (swParse) volta ao que a app adivinha
   (swAdivinhar), como o swGrupo. null: o adivinhado. */
let swEscolha=null;
/* O CSV lido vinha com os acentos estragados (codificado duas vezes) e a app
   reparou-o (swRepararCodificacao): a janela di-lo. Volta a falso a cada CSV. */
let swReparado=false;
/* Os caracteres do Windows-1252 nos bytes 0x80–0x9F (os que não são do
   Latin-1), pelo byte de onde vieram: um texto em UTF-8 lido como
   Windows-1252 e gravado outra vez em UTF-8 traz «â€™» por «’». */
const SW_CP1252={'€':0x80,'‚':0x82,'ƒ':0x83,'„':0x84,'…':0x85,'†':0x86,'‡':0x87,'ˆ':0x88,'‰':0x89,
  'Š':0x8a,'‹':0x8b,'Œ':0x8c,'Ž':0x8e,'‘':0x91,'’':0x92,[String.fromCharCode(0x201C)]:0x93,[String.fromCharCode(0x201D)]:0x94,'•':0x95,'–':0x96,
  '—':0x97,'˜':0x98,'™':0x99,'š':0x9a,'›':0x9b,'œ':0x9c,'ž':0x9e,'Ÿ':0x9f};
/* Repara um CSV codificado duas vezes (KAN-185: o do Splitwise que passou
   pelo WhatsApp trazia «DescriÃ§Ã£o» e «Martinho FÃ© Santos» — o UTF-8 lido
   como Latin-1 e gravado outra vez em UTF-8 —, e a coluna da descrição e as
   categorias com acentos não se reconheciam). Só com a assinatura disso (um
   «Ã» ou «Â» seguido de um carácter dos bytes 0x80–0xBF): cada carácter
   volta ao byte de onde veio (o do Latin-1, ou o do Windows-1252 pelo
   SW_CP1252) e o todo lê-se como UTF-8 estrito. Se algum carácter não cabe
   num byte, ou os bytes não são UTF-8 válido, o texto fica como estava — um
   ficheiro bom com «ç» ou «ã» de verdade falha o UTF-8 estrito e não muda.
   Recebe: s — o texto do CSV.
   Devolve: o texto reparado, ou o mesmo. */
function swRepararCodificacao(s){
  const t=String(s||'');
  if(!/[ÂÃ][\u0080-¿ŒœŠšŸŽžƒˆ˜–-…‰‹›€™]/.test(t))return t;
  if(typeof TextDecoder!=='function')return t;
  const b=new Uint8Array(t.length);
  for(let i=0;i<t.length;i++){
    const c=t.charCodeAt(i),v=c<256?c:SW_CP1252[t[i]];
    if(v===undefined)return t;
    b[i]=v;
  }
  try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch(e){return t}
}
// Recebe o ficheiro escolhido no <input type=file>, lê-o como texto e passa-o ao swParse.
// Limpa o input para que escolher o mesmo ficheiro volte a disparar o evento.
// Recebe: input — o próprio elemento <input type=file> (usa input.files[0]).
// Devolve: nada — a leitura é assíncrona e desagua no swParse.
function swPick(input){const f=input.files&&input.files[0];if(!f)return;input.value='';const r=new FileReader();r.onload=()=>swParse(String(r.result));r.readAsText(f,'utf-8')}
// Alternativa ao seletor de ficheiros: modal com textarea para colar o conteúdo do CSV à mão.
// Devolve: nada — abre o modal.
function swPasteBox(){
  openModal('Colar CSV do Splitwise',`<div class="form"><div class="hint">Abre o CSV, copia tudo e cola aqui — incluindo a linha dos títulos.</div>
    <label>O CSV <span class="req">*</span><textarea id="swText" class="u-minh-120px u-font-13px-1p5-ui-monospace-menlo-monospace" placeholder="Ex: Date,Description,Category,Cost,Currency"></textarea></label></div>`,
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="camada" data-click="swParseColado()">Continuar</button>`);
}
/* O «Continuar» do swPasteBox: lê o textarea e entrega o texto ao swParse.
   Era um onclick com swParse(val('swText')), e o val é um const de topo — não
   está no window, e uma ação não lhe chega. A ação passa a chamar isto.
   Recebe: nada.
   Devolve: nada — o swParse abre o modal de mapeamento (ou avisa por toast). */
function swParseColado(){swParse(val('swText'))}
// Adivinha o separador do CSV pela linha de cabeçalho: conta vírgulas e pontos e vírgula fora de aspas e fica com o mais frequente.
// Recebe: line — a primeira linha do CSV (o cabeçalho), como texto.
// Devolve: o separador detetado, ';' ou ',' (string de um carácter).
function splitDelim(line){let q=false,c=0,s=0;for(const ch of line){if(ch==='"')q=!q;else if(!q){if(ch===',')c++;if(ch===';')s++}}return s>c?';':','}
/* Leitor de CSV completo: respeita campos entre aspas, aspas escapadas ("") e
   fins de linha \r\n. Recebe o texto e o separador (d) e devolve as linhas como
   arrays de células, já sem as linhas totalmente vazias.
   Recebe: text — o conteúdo do CSV como string; d — o separador de campos (',' ou ';').
   Devolve: array de linhas, cada linha um array de strings (as células). */
function parseCsv(text,d){
  const rows=[];let row=[],cur='',q=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){cur+='"';i++}else q=false}else cur+=c}
    else if(c==='"')q=true;else if(c===d){row.push(cur);cur=''}
    else if(c==='\n'){row.push(cur);rows.push(row);row=[];cur=''}
    else if(c!=='\r')cur+=c}
  if(cur!==''||row.length){row.push(cur);rows.push(row)}
  return rows.filter(r=>r.some(x=>String(x).trim()!==''));
}
// Ponto de entrada da importação (ficheiro ou colagem): analisa o CSV, guarda cabeçalho e
// linhas em swHead/swRows, põe a escolha das colunas no que a app adivinha (swEscolha) e abre o modal
// da importação. Avisa por toast se não houver nada aproveitável. Um CSV em que a app não acha a data
// ou o custo abre a janela na mesma, com esses seletores por escolher. Um CSV codificado duas vezes
// lê-se reparado (swRepararCodificacao), e a janela di-lo (swReparado).
// Recebe: text — o conteúdo do CSV como string (vindo do ficheiro ou da colagem).
// Devolve: nada — guarda o estado em swHead/swRows/swEscolha e abre o modal (ou avisa por toast).
function swParse(text){
  const bruto=String(text||'').trim();
  text=swRepararCodificacao(bruto);swReparado=text!==bruto;
  if(!text)return toast('O CSV está vazio. Escolhe o ficheiro que guardaste do Splitwise, ou cola o texto todo.');
  const rows=parseCsv(text,splitDelim(text.split('\n')[0]));
  if(rows.length<2)return toast('Não há despesas para ler. Usa o CSV inteiro do Splitwise, com a linha dos títulos.');
  swHead=rows[0].map(h=>String(h).trim());swRows=rows.slice(1);swEuros={};swGrupo={resp:'',nao:{}};
  swEscolha=Object.assign({head:swHead},swAdivinhar());closeAllModals();swMapModal();
}
/* Um cabeçalho do CSV na forma em que se compara: minúsculas, sem acentos e só
   letras — «Descrição» fica «descricao» (antes o «ã» saía e a coluna não se
   encontrava, D126).
   Recebe: h — o texto do cabeçalho (ou o nome procurado).
   Devolve: o texto reduzido. */
const swNomeCol=h=>deacc(h).replace(/[^a-z]/g,'');
// Índice da coluna cujo cabeçalho, na forma do swNomeCol, coincide com um dos nomes dados; -1 se nenhum.
// Recebe: ...names — nomes candidatos do cabeçalho (com ou sem acentos: ex.: 'data', 'descrição').
// Devolve: o índice (número) da primeira coluna que coincide, ou -1 se nenhuma.
const findCol=(...names)=>{const hs=(swHead||[]).map(swNomeCol);for(const n of names){const i=hs.indexOf(swNomeCol(n));if(i>-1)return i}return -1};
/* Os nomes de cada coluna do CSV nas línguas em que o Splitwise exporta (a
   exportação sai na língua da conta). */
const SW_COLS={data:['date','data','fecha','datum'],desc:['description','descrição','descripción','beschreibung','descrizione','libellé'],
  custo:['cost','custo','amount','valor','coste','costo','coût','kosten','betrag','importo','montant'],
  cat:['category','categoria','categoría','catégorie','kategorie'],moeda:['currency','moeda','moneda','devise','währung','valuta']};
/* O que a app adivinha de cada campo, pelo nome do cabeçalho nas línguas do
   Splitwise (SW_COLS): é a escolha com que a janela abre (swParse).
   Recebe: nada (lê o swHead).
   Devolve: {data, desc, custo, cat, moeda} — índices, -1 quando não acha. */
function swAdivinhar(){
  const c={};Object.keys(SW_COLS).forEach(k=>{c[k]=findCol(...SW_COLS[k])});
  return c;
}
/* As colunas do CSV: a de cada campo do movimento — a escolhida na janela
   (swEscolha, KAN-185), ou a adivinhada (swAdivinhar) quando a escolha é de
   outro cabeçalho ou ainda não há — e as das pessoas do grupo: as que vêm
   depois da última coluna escolhida, com o saldo de cada pessoa em cada linha
   (o que pagou menos o que lhe cabe). Uma coluna escolhida para um campo
   nunca é de uma pessoa. Sem a data ou sem o custo não se sabe onde acabam os
   campos, e não há pessoas.
   Recebe: nada (lê o swHead e o swEscolha).
   Devolve: {data, desc, custo, cat, moeda} — índices, -1 quando não há —, e
   pessoas — os índices das colunas das pessoas (array). */
function swColunas(){
  const n=(swHead||[]).length,e=swEscolha&&swEscolha.head===swHead?swEscolha:swAdivinhar(),c={};
  Object.keys(SW_COLS).forEach(k=>{const i=Number(e[k]);c[k]=Number.isInteger(i)&&i>=0&&i<n?i:-1});
  const usadas=Object.keys(SW_COLS).map(k=>c[k]).filter(i=>i>-1),depois=usadas.length?Math.max(...usadas):-1;
  c.pessoas=c.data<0||c.custo<0?[]:(swHead||[]).map((h,i)=>i).filter(i=>i>depois&&usadas.indexOf(i)<0&&String(swHead[i]||'').trim()!=='');
  return c;
}
/* Os campos do movimento que a janela da importação deixa escolher, pela
   ordem dos seletores: a chave do swColunas, o rótulo, como se diz numa frase
   («da data», «a data») e se é obrigatório (sem ele não se importa). */
const SW_CAMPOS=[{k:'data',nome:'Data',de:'da data',o:'a data',obrig:true},{k:'custo',nome:'Montante',de:'do montante',o:'o montante',obrig:true},
  {k:'desc',nome:'Descrição',de:'da descrição',o:'a descrição'},{k:'cat',nome:'Categoria',de:'da categoria',o:'a categoria'},{k:'moeda',nome:'Moeda',de:'da moeda',o:'a moeda'}];
/* O nome de uma coluna do CSV para ler: o cabeçalho, ou «Coluna N» quando
   ele vem vazio.
   Recebe: i — o índice da coluna.
   Devolve: o texto (sem escapar). */
const swNomeColuna=i=>String((swHead||[])[i]||'').trim()||'Coluna '+(i+1);
/* As opções do seletor de um campo: a vazia («—» num obrigatório, que fica
   por escolher; «Nenhuma» nos outros) e uma por coluna do CSV, com o nome do
   cabeçalho e o exemplo da primeira linha que tem essa coluna preenchida,
   cortado aos 20 caracteres, para se reconhecer a coluna.
   Recebe: f — o campo (um de SW_CAMPOS).
   Devolve: [{v, label}] para o sel(). */
function swOpcoesCampo(f){
  const ops=[{v:'',label:f.obrig?'—':'Nenhuma'}];
  (swHead||[]).forEach((h,i)=>{
    const r=(swRows||[]).find(x=>String(x[i]==null?'':x[i]).trim()!==''),ex=r?String(r[i]).trim():'';
    ops.push({v:String(i),label:swNomeColuna(i)+(ex?' · '+(ex.length>20?ex.slice(0,20)+'…':ex):'')});
  });
  return ops;
}
/* Os cinco seletores da janela, um por campo do movimento (KAN-185), cada um
   com a coluna de agora (swColunas): a Data e o Montante lado a lado, a
   Descrição sozinha (os exemplos dela são os mais compridos), a Categoria e
   a Moeda lado a lado; a .row empilha-os no telemóvel, e a .sw-campos
   alinha-os por cima quando um rótulo parte em duas linhas. Data e Montante
   com o asterisco: sem eles não se importa.
   Recebe: c — as colunas (swColunas).
   Devolve: o HTML (texto). */
function swCamposHtml(c){
  const um=f=>`<label>${f.nome}${f.obrig?' <span class="req">*</span>':''}${sel('sw_col_'+f.k,c[f.k]>-1?String(c[f.k]):'',swOpcoesCampo(f),'swCampoMudou','rascunho')}</label>`;
  return `<div class="row sw-campos">${um(SW_CAMPOS[0])}${um(SW_CAMPOS[1])}</div>${um(SW_CAMPOS[2])}<div class="row sw-campos">${um(SW_CAMPOS[3])}${um(SW_CAMPOS[4])}</div>`;
}
/* Uma lista de nomes para uma frase: «Ana», «Ana e Bruno», «Ana, Bruno e Tiago».
   Recebe: xs — os textos (já em HTML).
   Devolve: o texto. */
const swLista=xs=>xs.length<2?xs.join(''):xs.slice(0,-1).join(', ')+' e '+xs[xs.length-1];
/* O que a escolha das colunas dá, por baixo dos seletores: as pessoas do grupo
   (as colunas depois da última escolhida) e o aviso âmbar sem a descrição.
   Recebe: c — as colunas (swColunas).
   Devolve: o HTML (texto). */
function swCamposInfoHtml(c){
  const ps=c.pessoas.map(i=>'<b>'+esc(swNomeColuna(i))+'</b>');
  const pessoas=c.data<0||c.custo<0?''
    :ps.length?`<div class="hint">As colunas depois da última escolhida são as das pessoas do grupo: ${swLista(ps)}.</div>`
    :'<div class="hint">Não há colunas das pessoas do grupo depois da última escolhida.</div>';
  return pessoas+(c.desc<0?'<p class="small amber">Sem a coluna da descrição, as despesas ficam «Despesa Splitwise», e duas com a mesma data, custo e categoria só se distinguem por quantas são.</p>':'');
}
/* Escolhe a coluna de um campo (KAN-185). A mesma coluna não serve dois
   campos: o campo que a tinha passa a «Nenhuma». A escolha fica no swEscolha,
   presa ao cabeçalho de agora.
   Recebe: campo — 'data', 'desc', 'custo', 'cat' ou 'moeda'; i — o índice da coluna (-1: «Nenhuma»).
   Devolve: a chave do campo que largou a coluna, ou ''. */
function swEscolher(campo,i){
  const c=swColunas(),nova={head:swHead};let largou='';
  SW_CAMPOS.forEach(f=>{nova[f.k]=c[f.k]});
  nova[campo]=Number.isInteger(i)&&i>=0?i:-1;
  if(nova[campo]>-1)SW_CAMPOS.forEach(f=>{if(f.k!==campo&&nova[f.k]===nova[campo]){nova[f.k]=-1;largou=f.k}});
  swEscolha=nova;
  return largou;
}
/* Mostra um valor num sel() já desenhado sem chamar o onchange e sem trocar o
   nó (o campo escondido, o rótulo do botão e a opção marcada): trocar o nó
   tocado a meio do toque, dentro de um label, volta a abrir o menu
   (docs/armadilhas.md).
   Recebe: id — o id do sel(); v — o valor (texto).
   Devolve: nada. */
function swSelMostra(id,v){
  const cfg=(window.__sel||{})[id];if(!cfg)return;
  const i=cfg.options.findIndex(o=>!o.div&&String(o.v)===String(v));if(i<0)return;
  const inp=document.getElementById(id);if(inp)inp.value=String(v);
  const lab=document.getElementById('lab_'+id);if(lab)lab.textContent=cfg.options[i].label;
  const pop=document.getElementById('pop_'+id);
  if(pop&&typeof pop.querySelectorAll==='function')[].slice.call(pop.querySelectorAll('.selopt')).forEach(b=>{
    const j=Number(b.getAttribute('data-i')),oj=cfg.options[j];if(!oj)return;
    const d=selOpcaoDesenho(oj,j===i);b.className=d.cls;b.setAttribute('aria-selected',d.sel);b.innerHTML=d.miolo;
  });
}
/* Mudou um dos seletores das colunas (o onchange do sel): acha qual, pelo
   que difere da escolha de agora, escolhe-o (swEscolher), deixa em «Nenhuma»
   o campo que tinha a mesma coluna e di-lo por baixo dos seletores (âmbar
   quando é a data ou o montante, que fazem falta), larga o erro do seletor
   mudado, e refaz o resto da janela (swRefresh): as pessoas, a pergunta de
   quem não é dono, a quota e a pré-visualização.
   Recebe: nada (lê os campos escondidos sw_col_*).
   Devolve: nada. */
function swCampoMudou(){
  const c=swColunas();let campo='',i=-1;
  SW_CAMPOS.forEach(f=>{
    const e=document.getElementById('sw_col_'+f.k);if(!e||typeof e.value!=='string')return;
    const v=e.value===''?-1:Number(e.value);
    if(Number.isInteger(v)&&v!==c[f.k]&&!campo){campo=f.k;i=v}
  });
  if(!campo)return swRefresh();
  swGuardarEuros();swGuardarGrupo();
  const largou=swEscolher(campo,i),aviso=document.getElementById('swCampoAviso');
  const erro=document.getElementById('sw_col_'+campo+'-erro');if(erro)erro.remove();
  const inp=document.getElementById('sw_col_'+campo);
  if(inp){inp.classList.remove('err');inp.removeAttribute('aria-invalid');inp.removeAttribute('aria-describedby')}
  let txt='';
  if(largou){
    const f=SW_CAMPOS.find(x=>x.k===largou);swSelMostra('sw_col_'+largou,'');
    txt=`<p class="small${f.obrig?' amber':''}">«${esc(swNomeColuna(i))}» era a coluna ${f.de}: ${f.o} ficou ${f.obrig?'por escolher':'em «Nenhuma»'}.</p>`;
  }
  if(aviso)aviso.innerHTML=txt;
  swRefresh();
}
/* Os nomes do acerto do Splitwise (quando uma pessoa paga a outra o que lhe
   deve), na categoria ou na descrição, nas línguas em que a app lê os
   cabeçalhos (D124), já na forma do deacc — com o «Liquidar todos os saldos»
   («Settle all balances») do grupo inteiro, que o CSV do Martinho trazia em
   «Geral» (KAN-185). */
const SW_ACERTO=/^(payment|pagamento|pago|paiement|zahlung|settle up|settlement|settle all balances|acerto|acerto de contas|saldar|liquidacao|liquidar todos os saldos)$/;
/* Uma linha do CSV é um acerto entre as pessoas do grupo, e não uma despesa
   (D124)? Pelo nome da categoria ou da descrição (SW_ACERTO) e, como rede,
   pela forma: só duas pessoas com saldo na linha, simétricos e iguais ao
   custo, e uma descrição «X pagou a Y» / «X paid Y».
   Recebe: r — a linha (array de células); c — as colunas (swColunas); cat,
   desc — a categoria e a descrição (texto); custo — o custo (número).
   Devolve: true quando é um acerto. */
function swEhAcerto(r,c,cat,desc,custo){
  if(SW_ACERTO.test(deacc(cat).trim())||SW_ACERTO.test(deacc(desc).trim()))return true;
  const vs=(c.pessoas||[]).map(i=>num(r[i])).filter(v=>Math.abs(v)>=0.005);
  return vs.length===2&&Math.abs(vs[0]+vs[1])<0.01&&Math.abs(Math.abs(vs[0])-Math.abs(custo))<0.01&&
    /\b(pagou|paid|paye|bezahlt|pagato|pago a)\b/.test(deacc(desc));
}
/* A moeda de uma linha é o euro? Sem coluna da moeda, ou com ela vazia, conta
   como euro (o Splitwise exporta sempre a moeda; um CSV feito à mão não).
   Recebe: m — o texto da moeda.
   Devolve: true ou false. */
const swEmEuros=m=>{const s=String(m||'').trim().toUpperCase();return !s||s==='EUR'||s==='€'};
/* O imóvel tem outras contas que podem apagar as despesas importadas (é de
   outro dono, de colaboração, com comproprietários com conta ou com
   colaboradores)? As apagadas de propósito vivem na ficha do imóvel
   (p.swIgnoradas, N102) e valem para todas, por isso o «Só desde» por omissão
   já não depende disto; a pré-visualização diz «apagadas neste imóvel» e não
   «que apagaste» (swPrevHtml). Sem sessão não há outras contas.
   Recebe: p — o imóvel (aguenta null).
   Devolve: true ou false. */
function swCasaComOutros(p){
  if(!p||!meuId())return false;
  return ownersOfProp(p).length>1||!!p._sharedFrom||!!p._cargo||(Array.isArray(p._colaboradores)&&p._colaboradores.length>0);
}
/* O dia por omissão do «Só desde» (D127). As repetidas já se apanham pela
   chave da linha (swKey) e as apagadas de propósito pela lista do imóvel
   (swIgnoradasDoImovel — a de todas as contas da casa, N102): o corte por data
   só tirava as despesas lançadas tarde no Splitwise (com a data de antes da
   última importação), que são gastos que se deduzem. Por isso só corta por
   omissão quando o imóvel tem despesas do Splitwise importadas sem a chave (de
   antes de a app a guardar, cortadas pela quota — o casamento por data,
   descrição e valor não as apanha), e com a data só delas: o mais tardio entre
   o dia em que se fez a última dessas importações (o instante do lote, 'b' +
   ms) e o dia a seguir à mais recente delas. É assim também numa casa com
   outras contas. Sem nada a cortar, vazio: o ficheiro todo.
   Recebe: pid — o id do imóvel.
   Devolve: 'AAAA-MM-DD' ou ''. */
function swDesdeOmissao(pid){
  const ts=(db.transactions||[]).filter(t=>t&&t.src==='splitwise'&&t.propertyId===pid&&!t.swKey);
  const ds=ts.map(t=>String(t.date||'')).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const ms=ts.map(t=>Number(String(t.batch||'').slice(1))).filter(n=>n>0).sort((a,b)=>a-b).pop();
  const dois=x=>String(x).padStart(2,'0'),d=ms?new Date(ms):null;
  const doLote=d&&!isNaN(d.getTime())?d.getFullYear()+'-'+dois(d.getMonth()+1)+'-'+dois(d.getDate()):'';
  return [ds.length?addDays(ds[ds.length-1],1):'',doLote].sort().pop()||'';
}
/* O prazo da declaração de um ano já acabou (30 de junho do ano seguinte,
   irsAno(ano).entrega.ate)? É o que pinta a âmbar os anos da pré-visualização
   e do «Anular» (D127, D128): importar ou anular muda os gastos de uma
   declaração que pode já estar entregue.
   Recebe: ano — o ano dos rendimentos (número ou texto).
   Devolve: true ou false. */
function swAnoEntregue(ano){
  const v=irsAno(ano),ate=v&&v.entrega?String(v.entrega.ate||''):'';
  return /^\d{4}-\d{2}-\d{2}$/.test(ate)&&today()>ate;
}
/* Uma percentagem para ler: «50 %», «33,33 %».
   Recebe: f — a fração (0–1).
   Devolve: o texto. */
const swPct=f=>String(Math.round(f*10000)/100).replace('.',',')+' %';
/* A linha da quota na janela da importação (D122): a app lança o custo de
   cada despesa — o total, ou a parte dos donos quando o grupo tem quem não é
   dono (D11, swParteDosDonos) —, e a Declaração conta a tua quota do imóvel,
   sem campo para a escrever aqui (era aplicada duas vezes). Só quando a
   pessoa disse quem do grupo é dono (swGrupo) e há dois ou mais donos no
   grupo com o imóvel de um dono só na app (sem comproprietários sem conta
   escritos), manda escrever as quotas dos outros donos na ficha (D08), com o
   botão para a ficha quando o serviço dos imóveis está ligado. Antes, bastava
   o grupo ter duas pessoas — e quem lá tem o inquilino, e o escrevia como
   dono, cortava também as suas rendas.
   Recebe: pid — o id do imóvel escolhido; nPessoas — quantas pessoas tem o
   grupo (as colunas delas no CSV).
   Devolve: o HTML (texto), ou '' sem imóvel. */
function swQuotaHtml(pid,nPessoas){
  const p=pid?prop(pid):null;if(!p)return '';
  const donos=ownersOfProp(p),fora=quotasForaNaData(p,today()),eu=meuId()||(donos.length===1?donos[0]:'');
  const q=eu?Number(quotasFiscais(p,today())[eu]):NaN;
  const conta=isFinite(q)&&q>0?(q>=1-1e-9?' Na tua Declaração conta por inteiro: és o único dono.':` Na tua Declaração conta a tua quota deste imóvel, ${swPct(q)}.`)
    :' A Declaração reparte-o pelas quotas da ficha do imóvel.';
  const nao=swGrupo.resp==='1'?Object.keys(swGrupo.nao).filter(k=>swGrupo.nao[k]).length:0;
  const donosNoGrupo=swGrupo.resp==='0'?nPessoas:swGrupo.resp==='1'?Math.max(0,nPessoas-nao):0;
  const so=donos.length<=1&&!fora.length&&donosNoGrupo>=2;
  const custo=nao?'A app lança a parte dos donos de cada despesa: o custo menos a parte de quem não é dono, pelos saldos do Splitwise.'
    :'A app lança o custo total de cada despesa, como o Splitwise o exporta.';
  return `<div class="hint">${custo}${conta}</div>`+
    (so?`<p class="small amber">Disseste que o grupo do Splitwise tem ${donosNoGrupo} donos, e na app este imóvel só tem um. Escreve na ficha do imóvel as quotas dos outros donos, também dos que não têm conta: a Declaração conta só a tua parte.</p>`+
      (servicoLigado('properties')?`<div class="def-botoes"><button class="btn sm" data-toca="camada" data-click="swEscreverQuotas()">Escrever as quotas</button></div>`:''):'');
}
/* As colunas das pessoas do grupo que não são donas do imóvel (D11): as
   marcadas, quando a resposta é «Sim»; nenhuma, senão.
   Recebe: c — as colunas (swColunas).
   Devolve: array de índices de colunas. */
function swNaoDonos(c){return swGrupo.resp==='1'?((c&&c.pessoas)||[]).filter(i=>swGrupo.nao[i]):[]}
/* A pergunta da janela da importação (D11): num grupo de duas ou mais
   pessoas, se tem alguém que não é dono deste imóvel (o inquilino, ou outra
   pessoa) e, com o sim, quem — a parte dessas pessoas sai do custo de cada
   despesa (swParteDosDonos). Obrigatória: o custo total só é certo quando o
   grupo é o dos donos (CIRS art. 41.º: só se deduz o gasto suportado).
   Recebe: c — as colunas (swColunas).
   Devolve: o HTML (texto), ou '' num grupo de uma pessoa (ou sem as colunas delas). */
function swNaoDonosHtml(c){
  const ps=(c&&c.pessoas)||[];if(ps.length<2)return '';
  const quem=swGrupo.resp==='1'?`<div class="hint">Quem não é dono? A parte de cada um sai do custo de cada despesa.</div>`+
    ps.map(i=>`<label class="check"><input type="checkbox" id="sw_nd_${i}" data-change="swRefresh()"${swGrupo.nao[i]?' checked':''}> ${esc(String(swHead[i]||''))}</label>`).join(''):'';
  return `<label>O grupo do Splitwise tem alguém que não é dono deste imóvel? <span class="req">*</span>${sel('sw_naoDonos',swGrupo.resp,[{v:'',label:'—'},{v:'0',label:'Não, são todos donos'},{v:'1',label:'Sim, o inquilino ou outra pessoa'}],'swRefresh','rascunho')}</label>${quem}`;
}
/* Guarda em swGrupo o que está escolhido na janela — a pergunta e a caixa de
   cada pessoa —, antes de ela se voltar a desenhar.
   Devolve: nada. */
function swGuardarGrupo(){
  const e=document.getElementById('sw_naoDonos');if(e)swGrupo.resp=String(e.value||'');
  const c=swColunas();
  ((c&&c.pessoas)||[]).forEach(i=>{const x=document.getElementById('sw_nd_'+i);if(x&&swGrupo.resp==='1')swGrupo.nao[i]=!!x.checked});
}
/* O saldo de uma pessoa numa linha do CSV, em cêntimos arredondados: o que
   pagou menos o que lhe cabe.
   Recebe: r — a linha; i — a coluna da pessoa.
   Devolve: o número. */
const swSaldo=(r,i)=>Math.round(num(r[i])*100)/100;
/* A parte dos donos no custo de uma linha (D11; CIRS art. 41.º n.º 1: só se
   deduz o gasto suportado por quem declara): o custo menos o que cabe a quem
   não é dono. O CSV traz, por linha, o saldo de cada pessoa (o que pagou
   menos o que lhe cabe). Quando nenhuma das pessoas que não são donas tem
   saldo positivo, não pagaram nada, e o que lhes cabe é o que devem (o saldo
   ao contrário). Quando uma delas é a única a pagar (a única com saldo
   positivo), pagou o custo inteiro, e cabe-lhe o custo menos o saldo dela.
   Com os saldos todos a zero (uma despesa só de quem a pagou, sem se saber
   quem) ou com mais de uma pessoa a pagar e uma delas sem ser dona, não se
   sabe: fica de fora, listada.
   Recebe: r — a linha (array de células); c — as colunas (swColunas); custo —
   o custo da linha; nao — as colunas das pessoas que não são donas (swNaoDonos).
   Devolve: a parte dos donos (número, de 0 ao custo), ou null quando não se sabe. */
function swParteDosDonos(r,c,custo,nao){
  if(!nao||!nao.length)return custo;
  const ps=(c&&c.pessoas)||[],pagaram=ps.filter(i=>swSaldo(r,i)>0.004);
  if(!pagaram.length)return null;
  const pagouNaoDono=pagaram.filter(i=>nao.indexOf(i)>-1);
  if(pagouNaoDono.length&&pagaram.length>1)return null;
  const deles=nao.reduce((s,i)=>s+((pagouNaoDono[0]===i?custo:0)-swSaldo(r,i)),0);
  return Math.round(Math.min(custo,Math.max(0,custo-deles))*100)/100;
}
/* O botão «Escrever as quotas» da janela da importação: fecha-a e abre a
   ficha do imóvel escolhido, onde se escrevem as quotas (D08, D122).
   Recebe: nada (lê o imóvel escolhido).
   Devolve: nada — fecha as janelas e abre a ficha. */
function swEscreverQuotas(){
  const pid=val('sw_prop');closeAllModals();
  if(pid&&servicoLigado('properties'))propModal(pid);
}
/* Depois de ler o CSV: abre a janela da importação — os seletores da coluna
   de cada campo do movimento, já com a escolha de agora (swCamposHtml,
   KAN-185), as pessoas do grupo que daí saem (swCamposInfoHtml), o imóvel, a
   pergunta de quem do grupo não é dono (swNaoDonosHtml, D11), a linha da
   quota (swQuotaHtml), o «Só desde» (por omissão só quando há que cortar,
   swDesdeOmissao) e a pré-visualização (swPrevHtml).
   Devolve: nada — abre o modal de importação. */
function swMapModal(){
  const c=swColunas(),pid=(db.properties[0]||{}).id||'',desde=swDesdeOmissao(pid);
  openModal('Importar do Splitwise',`<div class="form">
    <div class="hint">Encontrei <b>${swRows.length}</b> ${swRows.length===1?'linha':'linhas'}. Escolhe a coluna do CSV de cada campo: as despesas entram com estes campos.</div>
    ${swReparado?'<div class="hint">O ficheiro vinha com os acentos estragados (gravado duas vezes, como acontece quando passa por algumas apps de mensagens): a app corrigiu-os.</div>':''}
    ${swCamposHtml(c)}
    <div id="swCampoAviso"></div>
    <div id="swCamposInfo">${swCamposInfoHtml(c)}</div>
    <label>Lançar em que imóvel? <span class="req">*</span>${sel('sw_prop',pid,db.properties.map(p=>({v:p.id,label:p.name})),'swPropMudou','rascunho')}</label>
    <div id="swGrupo">${swNaoDonosHtml(c)}</div>
    <div id="swQuota">${swQuotaHtml(pid,c.pessoas.length)}</div>
    <label>Só desde<input id="sw_desde" type="date" value="${esc(desde)}" data-change="swRefresh()"></label>
    <div class="hint">Só as despesas deste dia em diante; em branco, o ficheiro todo — as que já estão no imóvel ficam de fora na mesma.</div>
    <div class="divider"></div><div id="swPrev">${swPrevHtml(swPrepare({pid,desde,naoDonos:swNaoDonos(c)}))}</div></div>`,
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="dados" data-click="swDo()">Importar</button>`);
}
/* Mudou o imóvel na janela da importação: o «Só desde» passa ao desse imóvel
   (swDesdeOmissao) e a quota e a pré-visualização voltam a desenhar-se.
   Devolve: nada. */
function swPropMudou(){
  const e=document.getElementById('sw_desde');if(e)e.value=swDesdeOmissao(val('sw_prop'));
  swRefresh();
}
/* Guarda em swEuros o que está escrito nos campos dos euros das linhas noutra
   moeda (sw_eur_N), antes de a pré-visualização se voltar a desenhar.
   Devolve: nada. */
function swGuardarEuros(){
  const c=swColunas();if(c.moeda<0)return;
  (swRows||[]).forEach((r,i)=>{
    if(swEmEuros(r[c.moeda]))return;
    const e=document.getElementById('sw_eur_'+i);if(e)swEuros[i]=String(e.value||'');
  });
}
// Refaz as pessoas do grupo, a pergunta de quem não é dono, a linha da quota e a pré-visualização quando se
// muda a coluna de um campo, o imóvel, a resposta, o «Só desde» ou um valor em euros.
// Devolve: nada — redesenha no DOM.
function swRefresh(){
  swGuardarEuros();swGuardarGrupo();
  const c=swColunas(),pid=val('sw_prop');
  const inf=document.getElementById('swCamposInfo');if(inf)inf.innerHTML=swCamposInfoHtml(c);
  const g=document.getElementById('swGrupo');if(g)g.innerHTML=swNaoDonosHtml(c);
  const q=document.getElementById('swQuota');if(q)q.innerHTML=swQuotaHtml(pid,c.pessoas.length);
  const e=document.getElementById('swPrev');if(e)e.innerHTML=swPrevHtml(swPrepare({pid,desde:val('sw_desde'),euros:swEuros,naoDonos:swNaoDonos(c)}));
}
/* A chave de uma linha do Splitwise (t.swKey, D127): a data, a descrição, o
   custo total e a categoria do CSV — não muda quando a pessoa edita o
   movimento —, passada pelo dados.js:normSwKey, que é a forma em que se guarda.
   Recebe: iso — a data 'AAAA-MM-DD'; desc — a descrição; custo — o custo total
   (número); cat — a categoria do CSV.
   Devolve: o texto da chave. */
const swChave=(iso,desc,custo,cat)=>normSwKey([iso,desc,(Number(custo)||0).toFixed(2),cat].join('|'));
/* As linhas do CSV, uma a uma, com o que lhes acontece ao importar:
   · 'despesa' — entra, com o custo total (sem quota: a Declaração aplica a do
     imóvel, D122), a categoria e a subcategoria (mapCat, D123) e a chave;
   · 'moeda' — noutra moeda que não o euro: entra só com o valor em euros
     escrito (opts.euros; amount fica null sem ele, D129);
   · 'acerto' (D124), 'reembolso' — custo negativo (D125) —, 'semData';
   · 'repetida' — já está na base deste imóvel (a mesma chave, ou uma
     importada antes da chave com a mesma data, descrição e custo total),
     contada por multiplicidade e só contra a base de antes (D126): duas iguais
     no ficheiro e uma na base, entra uma;
   · 'ignorada' — apagada de propósito depois de importada, por quem quer que
     seja da casa (swIgnoradasDoImovel, N102); 'antes' — de antes do «Só desde»
     (D127), com jaNaBase quando, sem o corte, seria repetida ou ignorada;
   · com pessoas que não são donas (opts.naoDonos, D11): a despesa entra com a
     parte dos donos (swParteDosDonos; parteFora, o que saiu do custo, na moeda
     da linha, e foraEur, o mesmo em euros); 'deOutros' — cabe toda a quem não
     é dono; 'semParte' — os saldos não dizem quem a pagou.
   O «Total balance» do fim e as linhas a zero saltam-se sem contar.
   Recebe: opts (opcional) — {pid: o imóvel; desde: 'AAAA-MM-DD' ou ''; euros:
   {índice da linha: o valor em euros escrito}; naoDonos: as colunas das
   pessoas que não são donas (swNaoDonos)}.
   Devolve: {linhas: [{i, tipo, date, label, custo, moeda, amount, category,
   sub, col, swKey, jaNaBase?, parteFora?, foraEur?}], cols: as colunas (swColunas),
   antigas: quantas despesas do Splitwise sem chave tem o imóvel, comOutros: o
   imóvel tem outras contas (swCasaComOutros)}. */
function swPrepare(opts){
  const o=opts||{},c=swColunas(),pid=o.pid||'',euros=o.euros||{},nao=Array.isArray(o.naoDonos)?o.naoDonos:[];
  const desde=/^\d{4}-\d{2}-\d{2}$/.test(String(o.desde||''))?String(o.desde):'';
  const ignIds=swIgnoradasDoImovel(pid),ign={has:k=>ignIds.has(swIdDaChave(k))};
  /* o que já está na base deste imóvel, antes desta importação */
  const naBase=new Map(),antigas=[];
  (db.transactions||[]).forEach(t=>{
    if(!t||t.kind!=='expense'||!pid||t.propertyId!==pid)return;
    if(t.swKey)naBase.set(t.swKey,(naBase.get(t.swKey)||0)+1);
    else if(t.src==='splitwise')antigas.push(t);
  });
  const vistas=new Map(),linhas=[];
  (swRows||[]).forEach((r,i)=>{
    const cel=k=>c[k]>-1?String(r[c[k]]==null?'':r[c[k]]).trim():'';
    const desc=cel('desc'),data=cel('data'),catCsv=cel('cat'),moeda=cel('moeda').toUpperCase()||'EUR',custoTxt=cel('custo');
    if(!data){if(custoTxt&&num(custoTxt)!==0&&!/total|saldo/i.test(desc))linhas.push({i,tipo:'semData',date:'',label:desc||'Despesa Splitwise',custo:num(custoTxt),moeda});return}
    const custo=Math.round(num(custoTxt)*100)/100;if(!custo)return;
    const iso=dataExiste(data)?data:isoDate(data);
    const l={i,tipo:'despesa',date:iso||'',label:desc||'Despesa Splitwise',custo,moeda,amount:custo,category:'',sub:'',col:'',swKey:''};
    if(!iso){l.tipo='semData';linhas.push(l);return}
    if(swEhAcerto(r,c,catCsv,desc,custo)){l.tipo='acerto';linhas.push(l);return}
    if(custo<0){l.tipo='reembolso';linhas.push(l);return}
    const par=swNaConta(mapCat(catCsv,desc));
    l.category=par[0];l.sub=par[1];
    l.col=irsColunaDe(normTx({kind:'expense',category:l.category,sub:l.sub,amount:1})).col;
    l.swKey=swChave(iso,desc,custo,catCsv);
    const n=(vistas.get(l.swKey)||0)+1;vistas.set(l.swKey,n);
    /* uma despesa reposta pela Declaração (fisco-avisos.js:fiscoAvChaveSplitwise) tem a chave sem a
       categoria do CSV: conta como a mesma linha */
    const ja=(naBase.get(l.swKey)||0)+(catCsv?(naBase.get(swChave(iso,desc,custo,''))||0):0)+antigas.filter(t=>t.date===iso&&t.label===l.label&&Math.abs((Number(t.amount)||0)-custo)<0.005).length;
    if(desde&&iso<desde){l.tipo='antes';l.jaNaBase=ign.has(l.swKey)||n<=ja}
    else if(ign.has(l.swKey))l.tipo='ignorada';
    else if(n<=ja)l.tipo='repetida';
    else if(!swEmEuros(moeda)){l.tipo='moeda';const e=Math.round(num(euros[i])*100)/100;l.amount=e>0?e:null}
    /* a parte de quem não é dono sai do custo (D11) */
    if(nao.length&&(l.tipo==='despesa'||l.tipo==='moeda')){
      const parte=swParteDosDonos(r,c,custo,nao);
      if(parte==null)l.tipo='semParte';
      else if(parte<0.005)l.tipo='deOutros';
      else if(parte<custo){
        l.parteFora=Math.round((custo-parte)*100)/100;
        const antes=l.amount;
        if(l.tipo==='despesa')l.amount=parte;else if(l.amount>0)l.amount=Math.round(l.amount*parte/custo*100)/100;
        l.foraEur=antes>0?Math.round((antes-l.amount)*100)/100:0;
      }
    }
    linhas.push(l);
  });
  return {linhas,cols:c,antigas:antigas.length,comOutros:swCasaComOutros(pid?prop(pid):null)};
}
/* Uma linha da pré-visualização entra na base: uma despesa, ou uma linha
   noutra moeda com o valor em euros escrito.
   Recebe: l — uma linha do swPrepare.
   Devolve: true ou false. */
const swImporta=l=>l.tipo==='despesa'||(l.tipo==='moeda'&&l.amount>0);
// Normaliza "31/12/2024", "2024-12-31" ou "31.12.2024" para AAAA-MM-DD; assume dia primeiro quando o ano vem no fim.
// Uma data que não existe (o «12/31/2025» de um CSV à americana dava 2025-31-12) não passa (dados.js:dataExiste, N104): a linha fica 'semData'.
// Recebe: s — a data como texto, num desses formatos.
// Devolve: a data em "AAAA-MM-DD" (string), ou null se não a reconhecer ou se ela não existir.
function isoDate(s){
  const m=String(s).match(/(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{1,4})/);if(!m)return null;
  const a=m[1],b=m[2],c=m[3];
  const iso=a.length===4?`${a}-${b.padStart(2,'0')}-${c.padStart(2,'0')}`:c.length===4?`${c}-${b.padStart(2,'0')}-${a.padStart(2,'0')}`:null;
  return iso&&dataExiste(iso)?iso:null;
}
/* Do texto de uma categoria (ou de uma descrição) do Splitwise, em inglês ou
   em português, ao par [categoria, subcategoria] de origem da app — ou null
   quando não se percebe. Os transportes (o combustível, o estacionamento…) não
   são do imóvel e ficam em «Outros» antes de o «gas» do «Gas/fuel» os levar ao
   gás; o «gás» só fora deles. A prestação do crédito vai ao «Crédito à
   habitação» (não dedutível), o mobiliário e os eletrodomésticos ao
   «Mobiliário e equipamento» (não dedutíveis), a manutenção à «Manutenção e
   reparações» (D123).
   Recebe: s — o texto, já na forma do deacc (minúsculas, sem acentos).
   Devolve: [categoria, subcategoria] ou null. */
function swCatDoTexto(s){
  if(!s)return null;
  if(/condom/.test(s))return ['Condomínio',''];
  if(/mortgage|hipoteca|\bloan\b|emprestimo|credito (a|habitacao)|\bprestacao\b/.test(s))return ['Crédito à habitação','Prestação mensal'];
  if(/fuel|combust|gasolin|gasoleo|diesel|transport|\bcar\b|carro|parking|estaciona|taxi|uber|portage|\btolls?\b|\bbus\b|autocarro|train|comboio|flight|aviao|hotel|restaura|groceries|supermercado/.test(s))return ['Outros',''];
  if(/furni|mobil|\bmove(is|l)\b|sofa|colchao|mattress/.test(s))return ['Mobiliário e equipamento','Mobiliário'];
  if(/eletrodom|electrodom|appliance|electronic|eletronic|frigorifico|maquina de lavar|esquentador/.test(s))return ['Mobiliário e equipamento','Eletrodomésticos'];
  if(/water|\bagua\b/.test(s))return ['Água, luz e gás','Água'];
  if(/electricity|eletricidade|electricidade|\bluz\b/.test(s))return ['Água, luz e gás','Eletricidade'];
  if(/heat|aquec|\bgas\b/.test(s))return ['Água, luz e gás','Gás'];
  if(/\btv\b|internet|phone|telefone|telemovel|fibra/.test(s))return ['Água, luz e gás','Internet e TV'];
  if(/utilit/.test(s))return ['Água, luz e gás',''];
  if(/repair|maint|manuten|repar|\bobras?\b|canaliz|plumb|pintur|paint|eletricista|electrician/.test(s))return ['Manutenção e reparações',''];
  if(/insur|seguro/.test(s))return ['Seguros',''];
  if(/\btax|impost|\btaxas?\b/.test(s))return ['Impostos',''];
  if(/clean|limpez/.test(s))return ['Limpeza e jardim','Limpeza'];
  if(/trash|garbage|\blixo\b/.test(s))return ['Limpeza e jardim','Recolha de lixo'];
  if(/garden|jardim/.test(s))return ['Limpeza e jardim','Jardinagem'];
  return null;
}
/* Traduz uma linha do Splitwise para o par [categoria, subcategoria] de origem
   da app (D123). O IMI e o AIMI reconhecem-se na categoria ou na descrição, e
   vão às subcategorias que o IRS lê (o IMI ao campo do IMI; o AIMI ao quadro
   9, nunca gasto). Depois manda a categoria do Splitwise (swCatDoTexto) e, se
   ela não diz nada («General», a por omissão), a descrição. O resto fica em
   «Outros», que a Declaração deixa «a confirmar»: não conta até a pessoa
   escolher a coluna.
   Recebe: c — a categoria do Splitwise (texto, pode vir vazia); d (opcional) — a descrição.
   Devolve: o par [categoria, subcategoria] (array de duas strings; a subcategoria pode ser ''). */
function mapCat(c,d){
  const cat=deacc(c),txt=cat+' '+deacc(d);
  if(/\baimi\b|adicional ao imi/.test(txt))return ['Impostos','AIMI'];
  if(/\bimi\b/.test(txt))return ['Impostos','IMI'];
  return swCatDoTexto(cat)||swCatDoTexto(deacc(d))||['Outros',''];
}
/* O par de origem com os nomes desta conta: uma categoria (ou subcategoria)
   que o IRS lê pelo id (dados.js:CATS_IRS_ORIGEM, settings.catIds) e que a
   pessoa renomeou leva o nome dela — o IMI importado para «Impostos › IMI»
   numa conta onde se chama «Taxas › IMI» chega à mesma ao campo do IMI.
   Recebe: par — [categoria, subcategoria] de origem.
   Devolve: [categoria, subcategoria] desta conta (o par tal e qual quando não há id). */
function swNaConta(par){
  const cat=par[0],sub=par[1]||'',id=CATS_IRS_ORIGEM.cats[sub?cat+' / '+sub:cat];
  const st=db.settings||{},ids=(st.catIds||{}).cats||{},arv=st.cats||{};
  if(!id||catIrsId('cats',cat,sub)===id)return par;
  const k=Object.keys(ids).find(x=>ids[x]===id);if(!k)return par;
  if(!sub)return [k,''];
  const pai=Object.keys(arv).find(n=>k.indexOf(n+' / ')===0&&(arv[n]||[]).indexOf(k.slice(n.length+3))>-1);
  return pai?[pai,k.slice(pai.length+3)]:par;
}
/* «N despesas», «1 despesa» — e as outras palavras com o plural certo.
   Recebe: n — quantas; um, varios — a palavra no singular e no plural.
   Devolve: o texto «n palavra». */
const swN=(n,um,varios)=>n+' '+(n===1?um:varios);
/* As despesas por ano, para a pré-visualização e para o «Anular» (D127, D128):
   quantas e quanto em cada ano, com a âmbar os anos cujo prazo da declaração
   já acabou (swAnoEntregue).
   Recebe: ls — as despesas ({date, amount}); verbo — o que acontece aos gastos
   desse ano ('importar muda' ou 'anular muda').
   Devolve: o HTML (texto), um <p class="small"> por ano, do mais antigo para o mais recente. */
function swPorAnoHtml(ls,verbo){
  const anos={};
  ls.forEach(l=>{const a=String(l.date||'').slice(0,4);if(!/^\d{4}$/.test(a))return;const x=anos[a]||(anos[a]={n:0,v:0});x.n++;x.v+=Number(l.amount)||0});
  return Object.keys(anos).sort().map(a=>{
    const x=anos[a],txt=`${a}: ${swN(x.n,'despesa','despesas')}, ${euro2(x.v)}`;
    return swAnoEntregue(a)?`<p class="small amber">${txt} — o prazo da declaração de ${a} já acabou: se já a entregaste, ${verbo} os gastos dela.</p>`:`<p class="small">${txt}</p>`;
  }).join('');
}
/* As linhas do CSV numa tabela pequena (data, descrição, valor no CSV), até
   dez e o resto contado: as de antes do «Só desde» que não estão no imóvel
   (D127) e as que os saldos não dizem quem pagou (D11).
   Recebe: ls — as linhas do swPrepare.
   Devolve: o HTML (texto) da tabela. */
function swTabelaLinhas(ls){
  const valor=l=>swEmEuros(l.moeda)?euro2(l.custo):esc(l.custo.toFixed(2).replace('.',',')+' '+l.moeda);
  return `<div class="tablewrap"><table class="table"><thead><tr><th>Data</th><th>Descrição</th><th>Valor</th></tr></thead><tbody>
      ${ls.slice(0,10).map(l=>`<tr><td>${esc(dPT(l.date))}</td><td class="u-ta-left u-ws-normal">${esc(l.label)}</td><td>${valor(l)}</td></tr>`).join('')}
      ${ls.length>10?`<tr><td colspan="3" class="u-ta-left u-c-v-muted">…e mais ${ls.length-10}</td></tr>`:''}</tbody></table></div>`;
}
/* O HTML da pré-visualização: as despesas a importar (quantas e o total, por
   ano, D127), a parte de quem não é dono que saiu do custo (D11), as que
   ficam «a confirmar» (D123), a categoria e a coluna do Anexo F de cada
   grupo de linhas, as primeiras seis linhas, e o que fica de fora — os
   acertos (D124), os reembolsos (D125), as repetidas (D126), as apagadas de
   propósito, as de antes do «Só desde» (D127, com a lista das que não estão
   no imóvel: uma lançada tarde no Splitwise vê-se aqui), as que cabem só a
   quem não é dono e as que os saldos não dizem quem pagou (D11) — e as linhas
   noutra moeda, cada uma com o campo do valor em euros (D129). Sem a coluna
   da data ou a do montante escolhida (KAN-185), só o pedido de as escolher.
   Recebe: prep — o que o swPrepare devolve.
   Devolve: string de HTML da pré-visualização, pronta a inserir com innerHTML. */
function swPrevHtml(prep){
  const cs=prep&&prep.cols;
  if(cs&&(cs.data<0||cs.custo<0))return '<div class="hint">Escolhe a coluna da data e a do montante para veres o que entra.</div>';
  const ls=(prep&&prep.linhas)||[],imp=ls.filter(swImporta),de=t=>ls.filter(l=>l.tipo===t);
  const ps=[];
  if(imp.length){
    ps.push(`<div class="hint u-mb-8px">${swN(imp.length,'despesa a importar','despesas a importar')} · total <b>${euro2(sum(imp.map(r=>r.amount)))}</b></div>`);
    const tirado=sum(imp.map(l=>l.foraEur||0));
    if(tirado>0)ps.push(`<p class="small">Já sem a parte de quem não é dono, que sai do custo: ${euro2(tirado)} no total.</p>`);
    ps.push(swPorAnoHtml(imp,'importar muda'));
    const conf=imp.filter(l=>l.col==='confirmar');
    if(conf.length)ps.push(`<p class="small amber">${conf.length===1?'1 fica':conf.length+' ficam'} «a confirmar»: só ${conf.length===1?'conta':'contam'} na Declaração quando escolheres a coluna na ficha da despesa.</p>`);
    const grupos={};
    imp.forEach(l=>{const k=l.category+(l.sub?' › '+l.sub:''),g=grupos[k]||(grupos[k]={n:0,v:0,col:l.col});g.n++;g.v+=l.amount});
    ps.push(`<div class="tablewrap"><table class="table"><thead><tr><th>Categoria</th><th>Coluna no Anexo F</th><th>Despesas</th><th>Total</th></tr></thead><tbody>
      ${Object.keys(grupos).sort().map(k=>`<tr><td class="u-ta-left u-ws-normal">${esc(k)}</td><td class="u-ta-left u-ws-normal${grupos[k].col==='confirmar'?' amber':grupos[k].col==='nao'?' neg':''}">${esc(grupos[k].col==='nao'?'Não dedutível':irsColunaNome(grupos[k].col))}</td><td>${grupos[k].n}</td><td>${euro2(grupos[k].v)}</td></tr>`).join('')}</tbody></table></div>`);
    ps.push(`<div class="tablewrap"><table class="table"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Valor</th></tr></thead><tbody>
      ${imp.slice(0,6).map(r=>`<tr><td>${esc(dPT(r.date))}</td><td class="u-ta-left u-ws-normal">${esc(r.label)}</td><td class="u-ta-left u-ws-normal">${esc(r.category+(r.sub?' › '+r.sub:''))}</td><td>${euro2(r.amount)}</td></tr>`).join('')}
      ${imp.length>6?`<tr><td colspan="4" class="u-ta-left u-c-v-muted">…e mais ${imp.length-6}</td></tr>`:''}</tbody></table></div>`);
  }else ps.push(`<div class="hint">Nada para importar${ls.length?'':'. Confirma que exportaste o CSV do grupo'}.</div>`);
  const fora=[];
  const acertos=de('acerto');
  if(acertos.length)fora.push(`${swN(acertos.length,'acerto','acertos')} entre as pessoas do grupo (uma paga à outra o que lhe deve): não ${acertos.length===1?'é despesa':'são despesas'} da casa.`);
  const reemb=de('reembolso');
  if(reemb.length)fora.push(`${swN(reemb.length,'reembolso','reembolsos')} (custo negativo): ${reemb.map(l=>esc(l.label)+' '+euro2(l.custo)).join('; ')}. Um reembolso não é despesa: se abate a uma despesa (o seguro que pagou parte da obra), corrige o valor dela.`);
  const rep=de('repetida');
  if(rep.length)fora.push(`${swN(rep.length,'despesa que já estava importada','despesas que já estavam importadas')} neste imóvel.`);
  const ign=de('ignorada');
  if(ign.length)fora.push(prep&&prep.comOutros
    ?`${swN(ign.length,'despesa apagada','despesas apagadas')} neste imóvel depois de ${ign.length===1?'importada':'importadas'}, por ti ou por outra pessoa da casa.`
    :`${swN(ign.length,'despesa que apagaste','despesas que apagaste')} depois de ${ign.length===1?'a':'as'} importar.`);
  const antes=de('antes');
  if(antes.length)fora.push(`${swN(antes.length,'despesa','despesas')} de antes do «Só desde».`);
  const deOutros=de('deOutros');
  if(deOutros.length)fora.push(`${swN(deOutros.length,'despesa que cabe','despesas que cabem')} só a quem não é dono: não ${deOutros.length===1?'é gasto':'são gastos'} dos donos.`);
  const sem=de('semData');
  if(sem.length)fora.push(`${swN(sem.length,'linha sem uma data que se perceba','linhas sem uma data que se perceba')}.`);
  if(fora.length)ps.push(`<p class="small"><b>Ficam de fora:</b></p>`+fora.map(f=>`<p class="small">${f}</p>`).join(''));
  /* as de antes do «Só desde» que não estão no imóvel: uma despesa lançada
     tarde no Splitwise (com a data de antes da última importação) é uma
     destas, e deduz-se */
  const novasAntes=antes.filter(l=>!l.jaNaBase);
  if(novasAntes.length){
    ps.push(`<p class="small amber">${novasAntes.length===1?'Destas, 1 não está':'Destas, '+novasAntes.length+' não estão'} neste imóvel. Se ${novasAntes.length===1?'foi lançada':'alguma foi lançada'} no Splitwise depois da última importação, deixa o «Só desde» em branco para ${novasAntes.length===1?'a':'as'} importar:</p>`);
    ps.push(swTabelaLinhas(novasAntes));
  }
  /* as que os saldos do CSV não dizem quem pagou (D11) */
  const semParte=de('semParte');
  if(semParte.length){
    ps.push(`<p class="small amber">${swN(semParte.length,'despesa fica','despesas ficam')} de fora porque os saldos do Splitwise não dizem quem ${semParte.length===1?'a':'as'} pagou. Se ${semParte.length===1?'é gasto teu':'alguma é gasto teu'}, adiciona-${semParte.length===1?'a':'as'} à mão nos Movimentos, com a parte que pagaste:</p>`);
    ps.push(swTabelaLinhas(semParte));
  }
  if(prep&&prep.antigas&&rep.length+imp.length)ps.push(`<p class="small amber">Este imóvel tem ${swN(prep.antigas,'despesa importada','despesas importadas')} do Splitwise antes de a app guardar a linha de cada uma: se ${prep.antigas===1?'estiver':'estiverem'} no ficheiro com outro valor (cortado pela quota), volta${prep.antigas===1?'':'m'} a entrar. Confere o «Só desde».</p>`);
  const moeda=de('moeda');
  if(moeda.length){
    ps.push(`<p class="small"><b>${swN(moeda.length,'despesa noutra moeda','despesas noutra moeda')}:</b> escreve o valor em euros (o do extrato) para ${moeda.length===1?'a':'as'} importar; em branco, ${moeda.length===1?'fica':'ficam'} de fora.</p>`);
    ps.push(moeda.map(l=>`<label>${esc(l.label)} · ${esc(dPT(l.date))} · ${esc(l.custo.toFixed(2).replace('.',','))} ${esc(l.moeda)} — em euros<input id="sw_eur_${l.i}" type="text" inputmode="decimal" value="${esc(swEuros[l.i]||'')}" placeholder="Opcional" data-change="swRefresh()" autocomplete="off"></label>`).join(''));
  }
  return ps.join('');
}
/* Executa a importação: lança no imóvel escolhido as linhas que o swPrepare
   deixa entrar (swImporta), com o custo total (ou o valor em euros escrito,
   numa linha noutra moeda, e a moeda de origem nas notas), a categoria, a
   chave da linha (swKey) e o lote (batch, 'b' + o instante) que o undoImport
   anula. Sem a coluna da data ou a do montante escolhida não avança, com o
   erro junto do seletor (KAN-185). Não guarda nenhuma quota (D122). Num grupo de duas ou mais pessoas a
   pergunta de quem não é dono é obrigatória (D11), e com pessoas que não são
   donas cada despesa entra com a parte dos donos, com o custo do Splitwise e
   a parte que saiu nas notas. Um valor em euros escrito que não é um número
   maior que zero pára a importação, com o erro junto ao campo.
   Recebe: nada (lê a janela e o swRows).
   Devolve: nada — grava, fecha o modal, redesenha a vista e avisa por toast. */
function swDo(){
  if(!db.properties.length)return toast('Cria primeiro um imóvel.');
  const c=swColunas();
  if(c.data<0)return falhaCampo('sw_col_data','Escolhe a coluna da data.');
  if(c.custo<0)return falhaCampo('sw_col_custo','Escolhe a coluna do montante.');
  const pid=val('sw_prop');
  if(!pid||!prop(pid))return falhaCampo('sw_prop','Escolhe o imóvel.');
  swGuardarEuros();swGuardarGrupo();
  if((c.pessoas||[]).length>=2){
    if(swGrupo.resp!=='0'&&swGrupo.resp!=='1')return falhaCampo('sw_naoDonos','Diz se o grupo tem alguém que não é dono deste imóvel.');
    if(swGrupo.resp==='1'&&!swNaoDonos(c).length)return falhaCampo('sw_nd_'+c.pessoas[0],'Marca quem não é dono.');
  }
  const prep=swPrepare({pid,desde:val('sw_desde'),euros:swEuros,naoDonos:swNaoDonos(c)}),rows=prep.linhas.filter(swImporta);
  /* só os campos que estão à vista (as linhas noutra moeda que entrariam) */
  const mal=prep.linhas.find(l=>l.tipo==='moeda'&&String(swEuros[l.i]||'').trim()&&!(num(swEuros[l.i])>0));
  if(mal)return falhaCampo('sw_eur_'+mal.i,'Escreve o valor em euros, maior que zero, ou deixa em branco.');
  if(!rows.length)return toast('Nada para importar.');
  const batch='b'+Date.now();
  const valor=(v,m)=>v.toFixed(2).replace('.',',')+' '+(swEmEuros(m)?'€':m);
  rows.forEach(r=>{
    const notas=[];
    if(!swEmEuros(r.moeda)||r.parteFora)notas.push('No Splitwise: '+valor(r.custo,r.moeda)+'.');
    if(r.parteFora)notas.push('A parte de quem não é dono ('+valor(r.parteFora,r.moeda)+') ficou de fora.');
    db.transactions.push(normTx({kind:'expense',label:r.label,amount:r.amount,date:r.date,propertyId:pid,category:r.category,sub:r.sub,batch,src:'splitwise',swKey:r.swKey,
      notes:notas.join(' ')}));
  });
  const dup=prep.linhas.filter(l=>l.tipo==='repetida').length;
  save();closeModal();render();
  toast(`${swN(rows.length,'despesa importada','despesas importadas')}${dup?` · ${swN(dup,'repetida ignorada','repetidas ignoradas')}`:''}.`);
}
/* Um movimento é meu, para o «Anular a última importação» (D128)? Numa casa
   partilhada os movimentos chegam a cada participante com o lote de quem os
   importou: é meu o que eu criei (o _createdBy do servidor, ou o _author num
   registo sem ele), e todos sem sessão — sem nuvem não há casas partilhadas.
   Recebe: t — o movimento.
   Devolve: true ou false. */
function swMeu(t){
  const eu=meuId(),a=(t&&(t._createdBy||t._author))||'';
  return !eu||!a||a===eu;
}
/* As minhas importações do Splitwise: os lotes (batch) em que todos os
   movimentos são meus (swMeu), do mais antigo para o mais recente — o id é
   'b' + o instante em que se fez.
   Recebe: nada.
   Devolve: [{batch, txs}]. */
function swLotesMeus(){
  const por=new Map();
  (db.transactions||[]).forEach(t=>{if(!t||!t.batch)return;const l=por.get(t.batch)||[];l.push(t);por.set(t.batch,l)});
  return [...por.keys()].sort().filter(b=>por.get(b).every(swMeu)).map(b=>({batch:b,txs:por.get(b)}));
}
/* Anula a minha última importação (swLotesMeus, D128): a confirmação diz
   quantas despesas e quanto saem de cada ano, a âmbar os anos cujo prazo da
   declaração já acabou. Uma importação de outra pessoa da casa não se anula
   daqui. As despesas anuladas não vão à lista das apagadas de propósito
   (swIgnorar): podem voltar a importar-se.
   Devolve: nada — se for confirmado, grava e redesenha a vista. */
function undoImport(){
  const l=swLotesMeus().pop();
  if(!l)return toast('Não há importações tuas para anular.');
  const data=dataDoInstante(String(l.batch).slice(1));
  confirmModal('Anular importação',`Apagar ${l.txs.length===1?'a despesa':'as '+l.txs.length+' despesas'} da tua última importação${data?' ('+esc(data)+')':''}? ${l.txs.length===1?'Sai':'Saem'} dos gastos de cada ano:${swPorAnoHtml(l.txs,'anular muda')}`,()=>{
    db.transactions=db.transactions.filter(t=>t.batch!==l.batch);save();render();toast('Importação anulada.');
  });
}
/* As linhas do Splitwise apagadas de propósito que valem para um imóvel (N102):
   as da ficha dele (p.swIgnoradas — de quem quer que seja da casa) e as que
   ficaram nas minhas definições (settings.swIgnoradas: as de antes de a marca
   viver no imóvel, e as que não pude escrever na ficha), estas em qualquer
   imóvel, como sempre valeram.
   Recebe: pid — o id do imóvel ('' sem imóvel).
   Devolve: um Set dos ids (dados.js:swIdDaChave). */
function swIgnoradasDoImovel(pid){
  const p=pid?prop(pid):null,ids=new Set(normSwIgnoradasDaCasa(p&&p.swIgnoradas).map(x=>x.id));
  normSwIgnoradas((db.settings||{}).swIgnoradas).forEach(k=>{const id=swIdDaChave(k);if(id)ids.add(id)});
  return ids;
}
/* Lembra as linhas do Splitwise de movimentos apagados de propósito (D127): a
   reimportação do grupo não as repõe. Guarda-as na ficha do imóvel do
   movimento (p.swIgnoradas, com o dia — N102), para valerem a todas as contas
   da casa, a quem reimportar; quem não pode escrever na ficha (um colaborador
   sem «Editar a ficha»: o servidor recusava a casa inteira) ou um movimento
   sem imóvel guardam-nas nas definições, como antes. É quem apaga um movimento
   que chama (movimento.js) — o «Anular a última importação» não. Não grava:
   quem apaga grava.
   Recebe: ts — o movimento apagado, ou uma lista deles (os sem swKey não contam).
   Devolve: nada. */
function swIgnorar(ts){
  const nasDefs=[];
  [].concat(ts||[]).forEach(t=>{
    const k=t?normSwKey(t.swKey):'';if(!k)return;
    const p=t.propertyId?prop(t.propertyId):null;
    if(!p||!pode(p.id,'house.edit')){nasDefs.push(k);return}
    const l=normSwIgnoradasDaCasa(p.swIgnoradas),id=swIdDaChave(k);
    if(!l.some(x=>x.id===id))l.push({id:id,dia:today()});
    p.swIgnoradas=l;
  });
  if(nasDefs.length)db.settings.swIgnoradas=normSwIgnoradas((db.settings.swIgnoradas||[]).concat(nasDefs));
}
/* O contrário do swIgnorar, para o «Anular» de quem apagou: o movimento voltou
   e a linha dele deixa de estar entre as apagadas de propósito — na ficha do
   imóvel dele e nas definições.
   Recebe: ts — o movimento reposto, ou uma lista deles.
   Devolve: nada. */
function swDesignorar(ts){
  const lista=[].concat(ts||[]).filter(t=>t&&normSwKey(t.swKey));if(!lista.length)return;
  lista.forEach(t=>{
    const p=t.propertyId?prop(t.propertyId):null,id=swIdDaChave(t.swKey);
    if(p&&Array.isArray(p.swIgnoradas)&&p.swIgnoradas.some(x=>x&&x.id===id)&&pode(p.id,'house.edit'))p.swIgnoradas=normSwIgnoradasDaCasa(p.swIgnoradas).filter(x=>x.id!==id);
  });
  const ks=new Set(lista.map(t=>normSwKey(t.swKey)));
  if(normSwIgnoradas(db.settings.swIgnoradas).some(k=>ks.has(k)))db.settings.swIgnoradas=normSwIgnoradas(db.settings.swIgnoradas).filter(k=>!ks.has(k));
}
