/* ================= SALDOS ENTRE PROPRIETÁRIOS =================
   Cada movimento com "pago por" fica a favor de quem pagou, e o custo divide-se
   pelos proprietários do imóvel — em partes iguais, pelas quotas, ou pela divisão
   escolhida no próprio movimento. Receber uma renda é o inverso: quem recebeu
   passa a dever aos outros. Movimentos sem pagador indicado não entram nestas
   contas — de outra forma inventavam-se dívidas. Aqui estão as quotas, a divisão
   de um movimento pelos donos e pelos imóveis de um grupo, os saldos
   (ownerBalances), o plano de transferências que os acerta (settlePlan) e a
   janela «Como se chega aos saldos» (balancesDetail). */
/* Os proprietários de um imóvel que têm ficha.
   Recebe: p — o imóvel (objeto).
   Devolve: os ids dos proprietários do imóvel que têm ficha (array de strings). */
function ownersOfProp(p){return (p.ownerIds||[]).filter(id=>owner(id))}
/* quota-parte de cada proprietário (fração). Sem percentagens definidas: partes iguais.
   Recebe: p — o imóvel (objeto; aguenta null).
   Devolve: objeto {idDoDono: fração 0–1}; vazio se o imóvel não tiver donos com ficha. */
function sharesOf(p){return quotasEntre(ownersOfProp(p||{}),(p&&p.ownerShares)||{})}
/* As frações de uma lista de donos pelas percentagens escritas: a regra do
   sharesOf, sem olhar para as fichas (um dono que já saiu ou apagou a conta
   continua a contar num período antigo das quotas). O servidor tem a mesma
   (worker/src/lib/acesso.js:fracoesDasQuotas).
   Recebe: os — os ids dos donos (array); raw — o ownerShares ({id: percentagem}).
   Devolve: objeto {idDoDono: fração 0–1}; vazio sem donos. */
function quotasEntre(os,raw){
  const out={};if(!os.length)return out;
  raw=raw&&typeof raw==='object'?raw:{};
  const has=o=>Object.prototype.hasOwnProperty.call(raw,o)&&raw[o]!==undefined&&raw[o]!==null&&raw[o]!==''&&isFinite(Number(raw[o]))&&Number(raw[o])>=0;
  const given=os.filter(has),blank=os.filter(o=>!has(o));
  if(!given.length){os.forEach(o=>{out[o]=1/os.length});return out}
  const sumG=sum(given.map(o=>Number(raw[o])));
  /* quem não tem percentagem fica com o que falta até 100%, em partes iguais */
  const rest=blank.length?Math.max(0,100-sumG):0,tot=sumG+rest;
  if(!(tot>0)){os.forEach(o=>{out[o]=0});return out}
  os.forEach(o=>{out[o]=has(o)?Number(raw[o])/tot:(blank.length?rest/blank.length/tot:0)});
  return out;
}
/* ---------- As quotas com data e os comproprietários sem conta (D08, D29) ----------
   A quota de cada um muda com uma data. O que valia antes de cada mudança está
   em p.quotasHist — [{ate:'AAAA-MM-DD', ownerIds, ownerShares, fora}], o que
   valia até esse dia, inclusive —, e o de hoje é o ownerIds/ownerShares/
   comproprietariosFora do imóvel. Na nuvem só o servidor os escreve (a
   proposta, sair, uma conta apagada: worker/src/lib/acesso.js:aplicarQuotas);
   sem nuvem, o formulário do imóvel com quotasFecharPeriodo. O ownerShares é
   relativo entre as contas, como nos Saldos (o sharesOf não muda); os de fora
   (comproprietariosFora: null por confirmar, [] não há outros, ou
   [{id, nome, quota}] com a quota em % da casa inteira) abatem à casa toda:
   a quota fiscal de cada conta é ownerShares × (100 − soma dos de fora)/100.
   Um período pode levar a marca saldos ({ownerIds, ownerShares}): quem mudou
   as quotas escolheu que os movimentos antigos divididos por quotas ficassem
   como estavam, e os Saldos contam os desse período por essas quotas
   (quotasDosSaldos). Sem a marca contam pelas de hoje. A marca leva as quotas
   por extenso porque nem sempre são as do período: um período antigo sem ela
   contava pelas que valiam até à mudança. O IRS não a lê. */
/* Os comproprietários sem conta de um estado, limpos: só os que têm nome e
   quota entre 0 e 100.
   Recebe: v — o fora guardado (null, [] ou a lista).
   Devolve: null (por confirmar) ou a lista [{id, nome, quota}]. */
function quotasForaLimpos(v){
  if(!Array.isArray(v))return null;
  return v.filter(f=>f&&typeof f.nome==='string'&&f.nome.trim()&&isFinite(Number(f.quota))&&Number(f.quota)>0&&Number(f.quota)<100)
    .map(f=>({id:typeof f.id==='string'?f.id:'',nome:f.nome,quota:Number(f.quota)}));
}
/* Os períodos guardados de um imóvel, válidos e por ordem da data em que acabam.
   Recebe: p — o imóvel (aguenta null).
   Devolve: array de {ate, ownerIds, ownerShares, fora, saldos?} (cópias rasas). */
function quotasPeriodos(p){
  return ((p&&Array.isArray(p.quotasHist))?p.quotasHist:[])
    .filter(e=>e&&typeof e==='object'&&/^\d{4}-\d{2}-\d{2}$/.test(String(e.ate||'')))
    .map(e=>Object.assign({},e)).sort((a,b)=>a.ate<b.ate?-1:a.ate>b.ate?1:0);
}
/* O estado das quotas em vigor numa data: o primeiro período guardado que
   acaba nesse dia ou depois; sem nenhum (ou sem data), o de hoje.
   Recebe: p — o imóvel; data — 'AAAA-MM-DD' (vazio ou outra coisa: o de hoje).
   Devolve: {ownerIds, ownerShares, fora, atual} — atual true quando é o de hoje. */
function quotasEstadoNaData(p,data){
  const d=/^\d{4}-\d{2}-\d{2}/.test(String(data||''))?String(data).slice(0,10):'';
  const e=d?quotasPeriodos(p).find(x=>x.ate>=d):null;
  if(e)return {ownerIds:Array.isArray(e.ownerIds)?e.ownerIds:[],ownerShares:e.ownerShares||{},fora:quotasForaLimpos(e.fora),atual:false};
  return {ownerIds:(p&&p.ownerIds)||[],ownerShares:(p&&p.ownerShares)||{},fora:quotasForaLimpos(p&&p.comproprietariosFora),atual:true};
}
/* A quota fiscal de cada dono com conta numa data: a fração da casa inteira,
   com as quotas em vigor nesse dia e os de fora abatidos (CIRS art. 19.º).
   Hoje — ou sem histórico — são as do sharesOf (as dos Saldos) vezes o que os
   de fora deixam; num período antigo, as desse período, sem olhar para as
   fichas (quem saiu continua a contar nos dias em que era dono).
   Recebe: p — o imóvel (aguenta null); data — 'AAAA-MM-DD' do movimento (vazio: hoje).
   Devolve: objeto {idDoDono: fração 0–1 da casa inteira}; vazio sem donos. */
function quotasFiscais(p,data){
  if(!p)return {};
  const e=quotasEstadoNaData(p,data);
  const base=e.atual?sharesOf(p):quotasEntre([...new Set(e.ownerIds.filter(x=>typeof x==='string'&&x))],e.ownerShares);
  const fator=Math.max(0,100-Math.min(100,sum((e.fora||[]).map(f=>f.quota))))/100,out={};
  Object.keys(base).forEach(o=>{out[o]=base[o]*fator});
  return out;
}
/* Os comproprietários sem conta numa data, com a quota em % da casa inteira.
   Recebe: p — o imóvel (aguenta null); data — 'AAAA-MM-DD' (vazio: hoje).
   Devolve: array de {nome, quota} — vazio quando não há, e também quando
   está por confirmar (quotasForaConfirmados diz qual dos dois). */
function quotasForaNaData(p,data){
  if(!p)return [];
  return (quotasEstadoNaData(p,data).fora||[]).map(f=>({nome:f.nome,quota:f.quota}));
}
/* Os comproprietários sem conta numa data estão confirmados — a pessoa disse
   quem são, ou que não há outros (o «Só eu»).
   Recebe: p — o imóvel (aguenta null); data — 'AAAA-MM-DD' (vazio: hoje).
   Devolve: true/false (false quando estão por confirmar). */
function quotasForaConfirmados(p,data){
  return !!p&&quotasEstadoNaData(p,data).fora!==null;
}
/* Os dias de um ano em que as quotas fiscais de algum dono mudaram (o
   primeiro dia das novas). Só os que partem o ano: uma mudança a 1 de janeiro
   vale o ano inteiro, e não entra; um período guardado igual ao seguinte
   também não.
   Recebe: p — o imóvel (aguenta null); ano — o ano dos rendimentos (número ou texto).
   Devolve: array de 'AAAA-MM-DD', por ordem. */
function quotasMudaramNoAno(p,ano){
  const a=String(ano),out=[];
  if(!p||!/^\d{4}$/.test(a))return out;
  const igual=(x,y)=>{const k=[...new Set([...Object.keys(x),...Object.keys(y)])];return k.every(o=>Math.abs((x[o]||0)-(y[o]||0))<1e-9)};
  quotasPeriodos(p).forEach(e=>{
    const dia=addDays(e.ate,1);
    if(dia.slice(0,4)!==a||dia===a+'-01-01'||out.includes(dia))return;
    if(!igual(quotasFiscais(p,e.ate),quotasFiscais(p,dia)))out.push(dia);
  });
  return out.sort();
}
/* As quotas com que os Saldos contam os movimentos de uma data, quando quem
   mudou as quotas escolheu que ficassem como estavam (a marca saldos do
   período que cobre essa data).
   Recebe: p — o imóvel (aguenta null); data — a data do movimento.
   Devolve: {ownerIds, ownerShares}, ou null quando contam pelas de hoje (sem
   a marca, sem data, ou depois do último período). */
function quotasDosSaldos(p,data){
  if(!p||!Array.isArray(p.quotasHist)||!p.quotasHist.some(e=>e&&e.saldos))return null;
  const d=/^\d{4}-\d{2}-\d{2}/.test(String(data||''))?String(data).slice(0,10):'';
  const e=d?quotasPeriodos(p).find(x=>x.ate>=d):null;
  return (e&&e.saldos)||null;
}
/* As frações de um estado das quotas pelos donos que entram na divisão: a
   parte de quem já não é dono reparte-se pelos que ficam, na proporção deles
   (como a saída de um dono faz), para a soma dar sempre o total.
   Recebe: e — {ownerIds, ownerShares}, ou null; os — os ids dos donos.
   Devolve: array de frações pela ordem de os, a somar 1; null sem estado, ou
   quando nenhum deles tinha quota. */
function quotasPelosDonos(e,os){
  if(!e)return null;
  const q=quotasEntre([...new Set((e.ownerIds||[]).filter(x=>typeof x==='string'&&x))],e.ownerShares);
  const fr=os.map(o=>q[o]||0),tot=sum(fr);
  return tot>0?fr.map(x=>x/tot):null;
}
/* A marca saldos de um período, reduzida às frações: dois períodos com a
   mesma chave contam os movimentos da mesma maneira.
   Recebe: e — {ownerIds, ownerShares}, ou nada.
   Devolve: a chave (texto); '' sem marca. */
function quotasChaveDosSaldos(e){
  if(!e)return '';
  const q=quotasEntre([...new Set((e.ownerIds||[]).filter(x=>typeof x==='string'&&x))],e.ownerShares);
  return JSON.stringify(Object.keys(q).sort().map(o=>[o,Math.round(q[o]*1e9)]).filter(x=>x[1]));
}
/* Os movimentos antigos divididos por quotas que mudam com as quotas novas:
   os de antes do dia em que elas começam, sem divisão própria, cuja divisão
   pelos donos (ao cêntimo) é outra com as novas. Os de um período com a marca
   saldos já têm a escolha feita e ficam de fora. Os de grupo e de «Todos os
   imóveis» contam pela parte deste imóvel. Só vê os movimentos desta conta.
   Recebe: p — o imóvel com as quotas que acabam; novo — {ownerIds,
   ownerShares} das novas; desde — 'AAAA-MM-DD', o primeiro dia delas; entrada
   (opcional) — true quando respondem a quem acabou de entrar no imóvel: até
   ao fim do último período, as antigas são as dele.
   Devolve: os movimentos (array). */
function quotasMovimentosAntigos(p,novo,desde,entrada){
  const os=[...new Set(((novo&&novo.ownerIds)||[]).filter(Boolean))].sort(),d=String(desde||'');
  if(!p||os.length<2||!/^\d{4}-\d{2}-\d{2}$/.test(d))return [];
  const ult=entrada?quotasPeriodos(p).slice(-1)[0]:null;
  const novas=quotasPelosDonos(novo,os)||os.map(()=>1/os.length),hoje=quotasPelosDonos(p,os),antes=quotasPelosDonos(ult,os);
  return db.transactions.filter(t=>{
    const dia=String(t.date||''),modo=(t.split||{}).mode;
    if(!dia||dia>=d||(modo&&modo!=='quota')||['income','expense','loan'].indexOf(t.kind)<0)return false;
    const peso=txPropShare(t,p.id);if(!peso||quotasDosSaldos(p,dia))return false;
    const velhas=ult&&dia<=ult.ate?antes:hoje;if(!velhas)return false;
    const c=Math.round(Math.abs(Math.round((Number(t.amount)||0)*100))*peso),a=splitShares(c,velhas),b=splitShares(c,novas);
    return a.some((x,i)=>x!==b[i]);
  });
}
/* Fecha o período das quotas que acaba antes de desde, sem nuvem (na nuvem é
   o servidor: worker/src/lib/acesso.js:quotasComHistorico, a mesma regra):
   se desde vem depois do último período guardado, o estado antes entra no
   fim com ate = a véspera de desde; se cai dentro de um período guardado (uma
   correção, ou uma mudança com efeitos para trás), esse período acaba na
   véspera e os seguintes saem. Dois períodos seguidos iguais juntam-se.
   Com os movimentos antigos a ficar como estavam, cada período ainda sem a
   marca saldos leva as quotas com que eles contavam até aqui.
   Chama-se com o estado de antes de gravar as quotas novas no imóvel.
   Recebe: p — o imóvel (alterado: p.quotasHist); antes — o estado que acaba,
   {ownerIds, ownerShares, fora} (ou um imóvel, com o comproprietariosFora);
   desde — 'AAAA-MM-DD', o primeiro dia das quotas novas; movimentos
   (opcional) — o que acontece aos movimentos antigos divididos por quotas:
   'antigas' (ficam com as que acabam), 'entrada' (ficam com as do último
   período, as de antes de alguém entrar), ou 'novas' e nada (seguem as de hoje).
   Devolve: o p.quotasHist novo. */
function quotasFecharPeriodo(p,antes,desde,movimentos){
  const lista=quotasPeriodos(p);
  const valido=/^\d{4}-\d{2}-\d{2}$/.test(String(desde||''));
  const ate=valido?addDays(desde,-1):'';
  if(!p||!ate){if(p)p.quotasHist=lista;return lista}
  const a=antes||{},fora=a.fora!==undefined?a.fora:a.comproprietariosFora;
  const ids=[...new Set((Array.isArray(a.ownerIds)?a.ownerIds:[]).filter(x=>typeof x==='string'&&x))],sh={};
  ids.forEach(o=>{const v=(a.ownerShares||{})[o];if(v!==undefined&&v!==null&&v!==''&&isFinite(Number(v))&&Number(v)>=0)sh[o]=Number(v)});
  const marca=e=>({ownerIds:(e.ownerIds||[]).slice(),ownerShares:Object.assign({},e.ownerShares)});
  const ficam=movimentos==='antigas'||movimentos==='entrada',acaba={ownerIds:ids,ownerShares:sh};
  const deles=movimentos==='entrada'&&lista.length?lista[lista.length-1]:acaba;
  if(ficam)lista.forEach(e=>{if(!e.saldos)e.saldos=marca(deles)});
  const i=lista.findIndex(e=>e.ate>=ate);
  let out;
  if(i===-1)out=lista.concat([Object.assign({ate,ownerIds:ids,ownerShares:sh,fora:quotasForaLimpos(fora)},ficam?{saldos:marca(acaba)}:{})]);
  else{out=lista.slice(0,i+1);out[i].ate=ate}
  /* dois seguidos iguais: o primeiro sai (o segundo cobre os dois períodos) */
  const fiscal=e=>{const q=quotasEntre([...new Set((e.ownerIds||[]).filter(x=>typeof x==='string'&&x))],e.ownerShares),
    f=quotasForaLimpos(e.fora)||[],k=Math.max(0,100-sum(f.map(x=>x.quota)))/100;
    return JSON.stringify(Object.keys(q).sort().map(o=>[o,Math.round(q[o]*k*1e9)]).filter(x=>x[1]))+'|'+f.map(x=>x.nome.trim()+'|'+Math.round(x.quota*100)).sort().join(';')};
  p.quotasHist=out.filter((e,k)=>k===out.length-1||fiscal(e)!==fiscal(out[k+1])||quotasChaveDosSaldos(e.saldos)!==quotasChaveDosSaldos(out[k+1].saldos));
  return p.quotasHist;
}
// quota-parte (fração 0–1) do proprietário oid no imóvel p; 0 se não for dono.
// Recebe: p — o imóvel (objeto); oid — o id do proprietário.
// Devolve: a fração 0–1 desse dono; 0 se não for dono.
const shareOf=(p,oid)=>{const s=sharesOf(p);return s[oid]===undefined?0:s[oid]};
/* O imóvel tem percentagens escritas para algum dono.
   Recebe: p — o imóvel (aguenta null).
   Devolve: true/false. */
const hasShares=p=>Object.keys((p&&p.ownerShares)||{}).length>0;
/* fator a aplicar aos valores de um imóvel quando a vista está filtrada por proprietário
   Recebe: p — o imóvel (aguenta null).
   Devolve: a quota do dono filtrado (0–1); 1 sem filtro, com um grupo no filtro, ou
   sem imóvel. */
const sh=p=>(ownerFilter&&!ownerIsGrp()&&p)?shareOf(p,ownerFilter):1;
/* A quota do dono filtrado, em percentagem, para pôr ao lado de um valor.
   Recebe: p — o imóvel.
   Devolve: o texto, ex.: «50%»; '' sem filtro de proprietário. */
const shareText=p=>ownerFilter?pct(sh(p),0):'';
/* divide um total inteiro (cêntimos) pelas quotas, somando exatamente o total
   Recebe: total — o valor a dividir (inteiro, em cêntimos); shares — a fração de cada um (array de números).
   Devolve: array de inteiros (cêntimos), pela mesma ordem de shares, cuja soma dá exatamente o total. */
function splitShares(total,shares){
  const raw=shares.map(x=>total*x),out=raw.map(x=>Math.trunc(x));
  let rem=total-out.reduce((a,b)=>a+b,0);
  const idx=raw.map((x,i)=>({i,f:Math.abs(x-out[i])})).sort((a,b)=>b.f-a.f);
  const step=rem>0?1:-1;
  for(let k=0;k<Math.abs(rem)&&idx.length;k++)out[idx[k%idx.length].i]+=step;
  return out;
}
/* quanto cabe a cada dono (cêntimos, positivos) num movimento, conforme o modo de divisão:
   equal (partes iguais), quota (quota-parte), pct/percent (pesos ou percentagens próprias),
   amount (valores certos) ou adjust (um extra por cima da parte igual: ao total tira-se a
   soma dos ajustes, o resto divide-se em partes iguais por todos e cada um soma o seu)
   Pelas quotas são as de hoje, ou as antigas quando se escolheu que os
   movimentos dessa data ficassem com elas (quotasDosSaldos).
   Recebe: t — o movimento (objeto; usa t.amount, t.split e t.date); p — o imóvel (objeto; pode ser null
   e, sem quotas, a divisão cai em partes iguais); os — os ids dos donos (array de strings).
   Devolve: array de cêntimos (inteiros, positivos) por dono, pela ordem de os. */
function txSplitCents(t,p,os){
  const total=Math.abs(Math.round((Number(t.amount)||0)*100));
  const shares=sharesOf(p),fr=quotasPelosDonos(quotasDosSaldos(p,t.date),os)||os.map(o=>shares[o]||0);
  const sp=t.split||{},parts=sp.parts||{},get=o=>Math.max(0,Number(parts[o])||0);
  const eq=os.map(()=>1/os.length);
  if(sp.mode==='equal')return splitShares(total,eq);
  if(sp.mode==='pct'||sp.mode==='percent'){const w=os.map(get),tw=sum(w);return splitShares(total,tw>0?w.map(x=>x/tw):eq)}
  if(sp.mode==='amount'){
    const c=os.map(o=>Math.round(get(o)*100)),tc=sum(c),rem=total-tc;
    /* valores acima do total (dados antigos; o formulário recusa) repartem o total na
       proporção deles, ao cêntimo — arredondar cada um à escala perdia ou inventava um */
    if(rem<0)return splitShares(total,c.map(x=>x/tc));
    const rest=splitShares(rem,eq);return c.map((x,i)=>x+rest[i]);
  }
  if(sp.mode==='adjust'){
    /* o ajuste é um extra por cima da parte igual: tira-se ao total a soma dos ajustes,
       o que sobra divide-se em partes iguais por todos e cada um soma o seu
       (15 € com A=5: 10/2=5 → A 10, B 5). Em branco vale 0; negativos contam 0.
       Se os ajustes passarem o total (o formulário recusa, mas dados antigos podem
       trazê-lo), reparte-se o total na proporção dos ajustes para a soma bater certo. */
    const adj=os.map(o=>Math.round(get(o)*100)),ta=sum(adj),rem=total-ta;
    if(rem<0)return splitShares(total,adj.map(x=>x/ta));
    const rest=splitShares(rem,eq);return adj.map((x,i)=>x+rest[i]);
  }
  return splitShares(total,sum(fr)>0?fr:eq);
}
/* fração de um movimento que cabe a um dono (para a vista filtrada por proprietário)
   Recebe: t — o movimento (objeto); oid — o id do proprietário.
   Devolve: a fração 0–1 do valor do movimento que cabe a esse dono (a parte em cêntimos
   sobre o total); 0 se não for dono do imóvel. */
function txOwnerFrac(t,oid){
  const p=prop(t.propertyId);if(!p)return 0;
  const os=ownersOfProp(p);if(os.indexOf(oid)<0)return 0;
  /* sempre pelos cêntimos da divisão, também sem modo escolhido: a quota em fração
     (1/3 de 100 €) dava 33,33 a quem a ficha e as contas entre donos dão 33,34 */
  const total=Math.abs(Math.round((Number(t.amount)||0)*100));if(!total)return shareOf(p,oid);
  return txSplitCents(t,p,os)[os.indexOf(oid)]/total;
}
/* O modo de divisão de um movimento pelos donos, em palavras.
   Recebe: t — o movimento.
   Devolve: o texto ('em partes iguais', 'por ajuste'…); '' sem divisão escolhida. */
const splitLabel=t=>({equal:'em partes iguais',pct:'por partes à escolha',percent:'por percentagem',amount:'por valor',adjust:'por ajuste'})[(t.split||{}).mode]||'';
/* Os imóveis de «Todos os imóveis» numa data: os meus (dono ou comproprietário)
   onde posso adicionar movimentos, e que ainda eram meus nessa data —
   comprados até ela (ou sem data de compra) e não vendidos antes dela (no
   dia da venda ainda contam; D33, dados.js:imovelVendido). Os de colaboração
   ficam de fora: um movimento de todos os imóveis é das minhas contas, não
   das de outro dono. Sem data (um planeado ou um modelo, que só têm data ao
   registar), todos menos os já vendidos até hoje.
   Recebe: data (opcional) — 'AAAA-MM-DD'.
   Devolve: os imóveis (array de objetos de db.properties), pela ordem da base. */
function imoveisDeTodos(data){
  const d=String(data||'');
  return (db.properties||[]).filter(p=>souDono(p.id)&&pode(p.id,'tx.add')&&(!d||!p.purchaseDate||p.purchaseDate<=d)
    &&(d?!(p.vendido&&p.vendido<d):!imovelVendido(p)));
}
/* imóveis abrangidos por um movimento (o próprio, os do grupo, ou os de
   «Todos os imóveis» à data dele — imoveisDeTodos)
   Recebe: t — o movimento (objeto; usa t.propertyId, t.groupId ou t.todos com t.date).
   Devolve: os imóveis abrangidos (array de objetos); vazio se não apontar a nenhum. */
function txProps(t){
  if(t.propertyId){const p=prop(t.propertyId);return p?[p]:[]}
  if(t.groupId){const g=grp(t.groupId);return g?g.ids.map(prop).filter(Boolean):[]}
  if(t.todos)return imoveisDeTodos(t.date);
  return [];
}
/* divide o total (cêntimos) pelos imóveis do grupo, conforme o modo escolhido; em
   'adjust' o valor de cada imóvel é um extra por cima da parte igual, como entre donos
   Recebe: t — o movimento (objeto; usa t.psplit); ps — os imóveis do grupo (array de objetos);
   total — o valor a dividir (inteiro, em cêntimos).
   Devolve: array de cêntimos (inteiros) por imóvel, pela ordem de ps. */
function psplitCents(t,ps,total){
  const sp=t.psplit||{},parts=sp.parts||{},get=p=>Math.max(0,Number(parts[p.id])||0);
  const eq=ps.map(()=>1/ps.length);
  const by=f=>{const w=ps.map(f),tw=sum(w);return splitShares(total,tw>0?w.map(x=>x/tw):eq)};
  if(sp.mode==='value')return by(p=>Number(p.value)||0);
  if(sp.mode==='purchase')return by(p=>Number(p.purchase)||0);
  if(sp.mode==='pct')return by(get);
  if(sp.mode==='percent')return by(get);
  if(sp.mode==='amount'){const c=ps.map(p=>Math.round(get(p)*100)),tc=sum(c),rem=total-tc;
    if(rem<0)return splitShares(total,c.map(x=>x/tc));   /* acima do total: a mesma regra do txSplitCents */
    const rest=splitShares(rem,eq);return c.map((x,i)=>x+rest[i]);}
  if(sp.mode==='adjust'){/* extra por cima da parte igual — a mesma regra do txSplitCents */
    const adj=ps.map(p=>Math.round(get(p)*100)),ta=sum(adj),rem=total-ta;
    if(rem<0)return splitShares(total,adj.map(x=>x/ta));
    const rest=splitShares(rem,eq);return adj.map((x,i)=>x+rest[i]);}
  return splitShares(total,eq);
}
/* fração de um movimento que cabe a um imóvel (num grupo ou em «Todos os
   imóveis», a parte dele na divisão entre imóveis)
   Recebe: t — o movimento (objeto); pid — o id do imóvel.
   Devolve: a fração 0–1 do valor do movimento que cabe a esse imóvel. */
function txPropShare(t,pid){
  if(t.propertyId)return t.propertyId===pid?1:0;
  if(!t.groupId&&!t.todos)return 0;
  const ps=txProps(t),i=ps.findIndex(p=>p.id===pid);if(i<0)return 0;
  const total=Math.abs(Math.round((Number(t.amount)||0)*100));
  if(!total)return 1/ps.length;
  return psplitCents(t,ps,total)[i]/total;
}
/* peso do movimento numa vista: por imóvel (pid) ou no âmbito atual
   Recebe: t — o movimento (objeto); pid (opcional) — o id de um imóvel ou 'g:ID' de um grupo;
   vazio vale o âmbito atual.
   Devolve: número 0–1 — a fração do valor do movimento que conta nessa vista. */
function txW(t,pid){
  if(String(pid||'').startsWith('g:'))return sum(pidProps(pid).map(p=>txW(t,p.id)));
  if(pid)return txPropShare(t,pid);
  if(t.propertyId)return inScope(t.propertyId)?1:0;
  if(t.groupId||t.todos)return sum(txProps(t).filter(p=>inScope(p.id)).map(p=>txPropShare(t,p.id)));
  return ownerFilter?0:1;
}
/* donos (fichas) dos imóveis do grupo de um movimento, sem repetir
   Recebe: t — o movimento (objeto).
   Devolve: as fichas dos proprietários (array de objetos), sem repetidos. */
function txGroupOwners(t){
  const ids=[];txProps(t).forEach(p=>ownersOfProp(p).forEach(o=>{if(ids.indexOf(o)<0)ids.push(o)}));
  return ids.map(owner).filter(Boolean);
}
/* O modo de divisão de um movimento de grupo pelos imóveis, em palavras.
   Recebe: t — o movimento.
   Devolve: o texto ('pelo valor de mercado'…); '' sem divisão escolhida. */
const psplitLabel=t=>({equal:'em partes iguais',value:'pelo valor de mercado',purchase:'pelo valor de aquisição',pct:'por partes à escolha',percent:'por percentagem',amount:'por valor certo',adjust:'por ajuste'})[(t.psplit||{}).mode]||'';
/* Dois imóveis são frações do mesmo prédio em propriedade horizontal (CIRS
   art. 41.º n.º 3, N114) quando a ficha o diz: o mesmo artigo matricial
   urbano na mesma freguesia (o artigo é o do prédio; a fração é que as
   distingue), ou a mesma rua e o mesmo número de porta, sem códigos postais
   nem localidades diferentes. Sem esses dados não se adivinha: dois imóveis
   quaisquer de um grupo não são frações do mesmo prédio.
   Recebe: a, b — os imóveis.
   Devolve: true quando a ficha diz que são do mesmo prédio. */
function mesmoPredio(a,b){
  if(!a||!b||a.id===b.id)return false;
  const n=v=>String(v==null?'':v).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^0-9a-z]/g,'');
  const fa=n(a.freguesiaCodigo),ma=n(a.matrix);
  if(fa&&ma&&a.tipoPredio!=='R'&&b.tipoPredio!=='R'&&fa===n(b.freguesiaCodigo)&&ma===n(b.matrix))return true;
  const ra=n(a.street),pa=n(a.doorNumber);
  if(!ra||!pa||ra!==n(b.street)||pa!==n(b.doorNumber))return false;
  const igualOuFalta=(x,y)=>!x||!y||x===y;
  return igualOuFalta(n(a.postalCode),n(b.postalCode))&&igualOuFalta(n(a.locality),n(b.locality));
}
/* A frase da permilagem, por baixo dos modos da divisão de um movimento de
   grupo (ou de «Todos os imóveis») entre imóveis — quem a pinta é o
   movimento.js:psplitSect: quando dois ou mais dos imóveis são frações do
   mesmo prédio (mesmoPredio), os encargos comuns repartem-se pela
   permilagem de cada fração (CIRS art. 41.º n.º 3), e a divisão por omissão
   é em partes iguais. O modo «Partes à escolha» leva a permilagem tal como
   está no título (800 e 200 dão 80 % e 20 %), sem contas. Entre imóveis que
   não são frações do mesmo prédio, nada (a lei só fala delas).
   Recebe: ps — os imóveis da divisão (array de objetos; txProps).
   Devolve: o texto (por escapar), ou '' sem frações do mesmo prédio. */
function psplitFrasePermilagem(ps){
  const xs=(ps||[]).filter(Boolean),fr=xs.filter(p=>xs.some(q=>mesmoPredio(p,q)));
  if(fr.length<2)return '';
  return 'Frações do mesmo prédio ('+listaE(fr.map(p=>String(p.name||'Sem nome')))+'): os encargos comuns, como o condomínio, repartem-se pela permilagem de cada uma, a do título da propriedade horizontal (CIRS art. 41.º n.º 3). '
    +'Escolhe «Partes à escolha» e escreve a permilagem de cada fração — 800 e 200, por exemplo.';
}
/* o que entra nas contas entre donos: receitas, despesas e prestações com pessoa indicada.
   Dívidas a terceiros (recebidas ou pagas) ficam de fora — são de quem as contraiu.
   Recebe: t — o movimento.
   Devolve: true se conta nas contas entre donos. */
const countsBetweenOwners=t=>!!t.paidBy&&(t.kind==='income'||t.kind==='expense'||t.kind==='loan');
/* O efeito de uma parte de um lote nas contas entre donos: o mesmo que o
   movimento de grupo de onde ela vem tinha neste imóvel — quem pagou fica a
   crédito da parte inteira, e ela reparte-se pelos donos do imóvel pela
   divisão escolhida no lote, também com um dono só ou paga por quem não é
   dono do imóvel. Um movimento normal só conta entre dois ou mais donos e com
   quem pagou entre eles; a parte não, porque o lote não é deste imóvel, é dos
   imóveis todos — e partir um movimento de grupo não pode mudar os saldos de
   ninguém (a Ana paga 1 000 € de seguro a meias entre a casa dela e a da
   Carla: a Carla fica a dever 500 €, como ficava antes de partir). Uma parte
   que não mexe em ninguém (paga pelo único dono do imóvel) não entra: um
   «Todos os imóveis» de quem só tem imóveis seus não inventa um cartão de
   contas a zero.
   Recebe: t — a parte (amount, paidBy, kind, split); p — o imóvel dela; os — os
   ids dos donos do imóvel, ordenados; add — função (id do dono, cêntimos) que
   soma nas contas.
   Devolve: true se mexeu nas contas; false sem donos, com a parte a zero, ou
   quando o efeito é zero para todos. */
function efeitoDaParte(t,p,os,add){
  const c=Math.abs(Math.round((Number(t.amount)||0)*100));
  if(!os.length||!c)return false;
  const sign=isIn(t.kind)?-1:1,eff={},junta=(o,v)=>{eff[o]=(eff[o]||0)+v};
  junta(t.paidBy,c*sign);
  txSplitCents(t,p,os).forEach((x,i)=>junta(os[i],-x*sign));
  const ks=Object.keys(eff);
  if(!ks.some(k=>eff[k]))return false;
  ks.forEach(k=>add(k,eff[k]));
  return true;
}
/* efeito de cada movimento nos saldos (cêntimos por dono), para se poder conferir
   Recebe: pid (opcional) — o id de um imóvel ou 'g:ID' de um grupo; vazio vale o âmbito atual.
   Devolve: array de {t, p, os, eff}, ordenado por data — o movimento, o imóvel (ou só
   {name:…} nos movimentos de grupo/globais), os ids dos donos e o efeito em cêntimos por dono. */
function balanceLines(pid){
  /* as contas entre proprietários são dos proprietários: um imóvel onde só colaboro fica de fora */
  const props=pidProps(pid).filter(p=>souDono(p.id)),out=[];
  props.forEach(p=>{
    const os=ownersOfProp(p).slice().sort();
    /* os acertos deste imóvel contam sempre — com um só dono, ou entre quem não é dono dele:
       uma dívida de grupo paga por quem não é dono do imóvel salda-se com um acerto aqui */
    db.transactions.filter(t=>t.propertyId===p.id&&t.kind==='settle').forEach(t=>{
      const v=Math.round((Number(t.amount)||0)*100),eff={};os.forEach(o=>eff[o]=0);
      const add=(o,x)=>{if(!o)return;eff[o]=(eff[o]||0)+x};
      add(t.paidBy,v);add(t.toId,-v);
      out.push({t,p,os:Object.keys(eff).sort(),eff});
    });
    /* as partes de um lote pela regra do ownerBalances (efeitoDaParte) */
    db.transactions.filter(t=>t.propertyId===p.id&&t.lote&&countsBetweenOwners(t)).forEach(t=>{
      const eff={};os.forEach(o=>eff[o]=0);
      if(efeitoDaParte(t,p,os,(o,v)=>{eff[o]=(eff[o]||0)+v}))out.push({t,p,os:Object.keys(eff).sort(),eff});
    });
    if(os.length<2)return;
    db.transactions.filter(t=>t.propertyId===p.id&&!t.lote&&countsBetweenOwners(t)&&os.indexOf(t.paidBy)>-1).forEach(t=>{
      const eff={};os.forEach(o=>eff[o]=0);
      const sign=isIn(t.kind)?-1:1,total=Math.abs(Math.round((Number(t.amount)||0)*100));eff[t.paidBy]+=total*sign;txSplitCents(t,p,os).forEach((part,i)=>{eff[os[i]]-=part*sign});
      out.push({t,p,os,eff});
    });
  });
  db.transactions.filter(t=>!t.propertyId&&((t.groupId||t.todos)?countsBetweenOwners(t)&&txProps(t).some(p2=>props.some(p3=>p3.id===p2.id)):(countsBetweenOwners(t)||t.kind==='settle')&&!pid&&!ownerFilter)).forEach(t=>{
    const sign=isIn(t.kind)?-1:1,total=Math.abs(Math.round((Number(t.amount)||0)*100));
    const eff={},add=(o,v)=>{eff[o]=(eff[o]||0)+v};
    if(t.kind==='settle'){   /* acerto das dívidas globais (sem imóvel nem grupo): quem paga sobe, quem recebe desce */
      add(t.paidBy,total);add(t.toId,-total);
    }else if(t.groupId||t.todos){
      txProps(t).filter(p2=>props.some(p3=>p3.id===p2.id)).forEach(p2=>{
        const cP=Math.round(total*txPropShare(t,p2.id)),os2=ownersOfProp(p2).slice().sort();
        if(!os2.length||!cP)return;
        add(t.paidBy,cP*sign);
        txSplitCents(Object.assign({},t,{amount:cP/100}),p2,os2).forEach((part,i)=>add(os2[i],-part*sign));
      });
    }else{
      const os2=donosGlobais().map(o=>o.id).sort();if(!os2.length)return;
      add(t.paidBy,total*sign);
      txSplitCents(t,null,os2).forEach((part,i)=>add(os2[i],-part*sign));
    }
    if(Object.keys(eff).length)out.push({t,p:{name:t.groupId?('Grupo '+((grp(t.groupId)||{}).name||'')):'todos os imóveis'},os:Object.keys(eff).sort(),eff});
  });
  return out.sort((a,b)=>String(a.t.date).localeCompare(String(b.t.date)));
}
let _detailPid=null;
// se o modal "Como se chega aos saldos" estiver por cima, reabre-o para refletir dados frescos.
// Devolve: nada — fecha e reabre o modal quando é ele que está por cima.
function refreshDetail(){const t=modalTop();if(t&&t.title==='Como se chega aos saldos'){closeModal();balancesDetail(_detailPid)}}
/* abre o modal "Como se chega aos saldos": cada movimento que conta, o efeito em
   cêntimos por dono e o saldo acumulado até aí. O mais recente fica no topo e o
   mais antigo no fundo; o acumulado conta-se na mesma do mais antigo para a
   frente, e só a lista se mostra ao contrário. pid limita a um imóvel (vazio =
   âmbito atual). Tocar num movimento abre-o para editar; sem movimentos, só avisa.
   Recebe: pid (opcional) — o id de um imóvel; vazio vale o âmbito atual.
   Devolve: nada — abre o modal (ou mostra só um toast se não houver movimentos). */
function balancesDetail(pid){
  _detailPid=pid||null;
  const lines=balanceLines(pid);
  const ids=[];lines.forEach(l=>l.os.forEach(o=>{if(ids.indexOf(o)<0)ids.push(o)}));
  if(!lines.length)return toast('Ainda não há movimentos que contem para as contas.');
  const nm=o=>esc(((owner(o)||{}).name||'?').split(' ')[0]);
  /* o acumulado de cada linha conta-se por ordem de data; depois mostra-se do mais recente para o mais antigo */
  const run={};ids.forEach(o=>run[o]=0);
  const ate=lines.map(l=>{ids.forEach(o=>run[o]+=(l.eff[o]||0));return Object.assign({},run)});
  openModal('Como se chega aos saldos',`<div class="form">
    <div class="hint">Quem paga fica a receber a parte dos outros. Quem recebe fica a dever a parte dos outros. Positivo: a receber. Negativo: a pagar.</div>
    <div class="list u-g-7px">${lines.map((l,i)=>({l,saldo:ate[i]})).reverse().map(({l,saldo})=>{return `<div class="card tap u-p-10px-12px" data-click="txView('${jsq(l.t.id)}')">
      <div class="row-between"><b class="u-minw-0 u-ov-hidden u-to-ellipsis u-ws-nowrap">${esc(l.t.label)}</b><span class="small u-fx-0-0-auto">${dPT(l.t.date)}</span></div>
      <div class="small">${l.t.kind==='settle'?nm(l.t.paidBy)+' → '+nm(l.t.toId):(KIND[l.t.kind]||{}).short+' · '+(isIn(l.t.kind)?'recebeu ':'pagou ')+nm(l.t.paidBy)+(splitLabel(l.t)?' · '+splitLabel(l.t):quotasDosSaldos(l.p,l.t.date)?' · quotas antigas':' · quotas')}${!pid?' · '+esc(l.p.name):''} · <b>${euro2(l.t.amount)}</b></div>
      <div class="chips u-mt-6px">${ids.map(o=>`<span class="badge grey">${nm(o)} <b class="${l.eff[o]>0?'pos':l.eff[o]<0?'neg':''}">${l.eff[o]?(l.eff[o]>0?'+':'−')+euro2(Math.abs(l.eff[o])/100):'—'}</b> · saldo ${euro2(saldo[o]/100)}</span>`).join('')}</div></div>`}).join('')}</div>
    <div class="hint">«Saldo» é o acumulado até esse movimento: positivo a receber, negativo a pagar. Toca num movimento para o editar.</div></div>`,
    `<button class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>`);
}
/* saldos entre comproprietários, em euros por dono: quem pagou fica a crédito e a
   parte de cada um sai das quotas ou da divisão escolhida no movimento; as
   transferências acertam contas diretamente; as partes de um lote contam como
   o movimento de grupo de onde vêm (efeitoDaParte). pid limita a um imóvel ou grupo; sem
   pid vale o âmbito atual. Positivo é a receber, negativo a pagar.
   Recebe: pid (opcional) — o id de um imóvel ou 'g:ID' de um grupo; vazio vale o âmbito atual.
   Devolve: objeto {idDoDono: saldo em euros} — positivo a receber, negativo a pagar. */
function ownerBalances(pid){
  /* as contas entre proprietários são dos proprietários: um imóvel onde só colaboro fica de fora */
  const props=pidProps(pid).filter(p=>souDono(p.id)),cents={};
  const soma=(o,x)=>{if(!o)return;if(cents[o]===undefined)cents[o]=0;cents[o]+=x};
  props.forEach(p=>{
    const os=ownersOfProp(p).slice().sort();
    /* os acertos deste imóvel contam sempre — com um só dono, ou entre quem não é dono dele
       (uma dívida de grupo paga por quem não é dono do imóvel salda-se com um acerto aqui) */
    db.transactions.filter(t=>t.propertyId===p.id&&t.kind==='settle').forEach(t=>{
      const v=Math.round((Number(t.amount)||0)*100);
      soma(t.paidBy,v);soma(t.toId,-v);
    });
    /* as partes de um lote contam como contava o movimento de grupo de onde vêm
       (efeitoDaParte) — também num imóvel de um dono só, ou pago por quem não é
       dono dele */
    db.transactions.filter(t=>t.propertyId===p.id&&t.lote&&countsBetweenOwners(t)).forEach(t=>efeitoDaParte(t,p,os,soma));
    if(os.length<2)return;
    os.forEach(o=>{if(cents[o]===undefined)cents[o]=0});
    db.transactions.filter(t=>countsBetweenOwners(t)&&!t.lote&&t.propertyId===p.id&&os.indexOf(t.paidBy)>-1).forEach(t=>{
      const sign=isIn(t.kind)?-1:1,total=Math.abs(Math.round((Number(t.amount)||0)*100));
      cents[t.paidBy]+=total*sign;
      txSplitCents(t,p,os).forEach((part,i)=>{cents[os[i]]-=part*sign});
    });
  });
  /* sem imóvel: divide-se por todos os proprietários (e os acertos globais saldam-se aqui);
     com grupo (ou «Todos os imóveis», num que não se partiu): pelos donos de cada imóvel */
  db.transactions.filter(t=>!t.propertyId&&(countsBetweenOwners(t)||(t.kind==='settle'&&!t.groupId))).forEach(t=>{
    const sign=isIn(t.kind)?-1:1,total=Math.abs(Math.round((Number(t.amount)||0)*100));
    const add=(o,v)=>{if(cents[o]===undefined)cents[o]=0;cents[o]+=v};
    if(t.kind==='settle'){
      if(!pid&&!ownerFilter){add(t.paidBy,total);add(t.toId,-total)}
    }else if(t.groupId||t.todos){
      txProps(t).filter(p2=>props.some(p3=>p3.id===p2.id)).forEach(p2=>{
        const cP=Math.round(total*txPropShare(t,p2.id)),os=ownersOfProp(p2).slice().sort();
        if(!os.length||!cP)return;
        add(t.paidBy,cP*sign);
        txSplitCents(Object.assign({},t,{amount:cP/100}),p2,os).forEach((part,i)=>add(os[i],-part*sign));
      });
    }else if(!pid&&!ownerFilter){
      const os=donosGlobais().map(o=>o.id).sort();if(!os.length)return;
      add(t.paidBy,total*sign);
      txSplitCents(t,null,os).forEach((part,i)=>add(os[i],-part*sign));
    }
  });
  const bal={};Object.keys(cents).forEach(k=>{bal[k]=cents[k]/100});
  return bal;
}
/* menor número de transferências que zera os saldos
   Recebe: bal — os saldos por dono em euros (objeto {id: valor}, como o de ownerBalances).
   Devolve: array de {from, to, amount} — quem paga, quem recebe e quanto (euros, 2 casas). */
function settlePlan(bal){
  const cred=[],deb=[];
  Object.keys(bal).forEach(k=>{const v=bal[k];
    if(v>0.005)cred.push({id:k,v:v});else if(v<-0.005)deb.push({id:k,v:-v})});
  cred.sort((a,b)=>b.v-a.v);deb.sort((a,b)=>b.v-a.v);
  const out=[];let i=0,j=0;
  while(i<deb.length&&j<cred.length){
    const x=Math.min(deb[i].v,cred[j].v);
    if(x>0.005)out.push({from:deb[i].id,to:cred[j].id,amount:Math.round(x*100)/100});
    deb[i].v-=x;cred[j].v-=x;
    if(deb[i].v<=0.005)i++;
    if(cred[j].v<=0.005)j++;
  }
  return out;
}
/* O que está por acertar: a soma dos saldos a receber.
   Recebe: bal — os saldos por dono, em euros (o de ownerBalances).
   Devolve: euros (número). */
const debtTotal=bal=>sum(Object.keys(bal).map(k=>bal[k]>0?bal[k]:0));
/* O que está por acertar entre os donos de um imóvel.
   Recebe: pid — o id do imóvel (ou 'g:ID' de um grupo).
   Devolve: euros (número). */
const propDebt=pid=>debtTotal(ownerBalances(pid));
