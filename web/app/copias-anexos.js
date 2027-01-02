/* ================= CÓPIAS COM OS ANEXOS =================
   «Guardar cópia» com as fotografias e os documentos (KAN-603): um .zip com o
   .json de sempre (copias.js) e a pasta Anexos, arrumada por imóvel. Monta-se
   no aparelho, e no servidor não fica nada. Uma conta pode ter 500 MB de
   anexos, por isso o zip nunca existe num só bloco em memória: é um Blob feito
   de partes, e cada parte é o Blob do próprio anexo, lido aos pedaços só para
   o CRC. Não se comprime: as fotografias e os PDF já vêm comprimidos.
   «Repor uma cópia» lê o mesmo zip, com os nomes e os tamanhos conferidos
   antes de se ler seja o que for: um ficheiro estragado dá uma frase. */

const COPIA_PEDACO=1048576;               // o que se lê de cada vez (1 MB)
const COPIA_APK_MAX=25*1048576;           // o maior ficheiro que o saveAs das APK até à 38.0 leva: o de um anexo
const COPIA_ANEXO_MAX=25*1048576;         // o limite de um anexo (anexos.js:takeFiles)
const COPIA_JSON_MAX=100*1048576;         // o maior .json que se abre de dentro de um zip
const COPIA_ENTRADAS_MAX=65000;           // o zip simples conta até 65 535 ficheiros
const COPIA_BYTES_MAX=4e9;                // e até 4 GB
/* o que se diz de cada ficheiro que não entrou na cópia, pela razão */
const COPIA_RAZOES={rede:'sem internet',apagado:'já não está guardado na conta',aparelho:'não está neste aparelho',
  servidor:'o servidor não respondeu',ler:'não se conseguiu ler',cheia:'a cópia chegou ao tamanho máximo'};
const COPIA_LISTA_DAS_FALTAS='Ficheiros em falta.txt';
/* a cópia que está a ser feita, ou null: a janela dela e o que já leu */
let _copia=null;

/* ---- os nomes ---- */

/* Parte um nome de ficheiro na extensão: só conta como extensão um ponto com
   até dez letras ou algarismos no fim.
   Recebe: nome — o nome.
   Devolve: {base, ext} — ext com o ponto, ou ''. */
function partirNome(nome){
  const m=/^(.+)(\.[A-Za-z0-9]{1,10})$/.exec(nome);
  return m?{base:m[1],ext:m[2]}:{base:nome,ext:''};
}
/* Um nome que o Windows, o macOS e o Android aceitam, e que nunca sai da pasta:
   os nomes vêm de outras pessoas. Saem as barras, os caracteres proibidos, os
   de controlo, os que trocam o sentido da leitura, e os pontos e espaços das
   pontas («..» incluído); os nomes que o Windows reserva levam um traço.
   Recebe: nome — o nome como está na app; reserva — o que fica se não sobrar
   nada; max (opcional) — quantos caracteres, 100 por omissão, sem perder a extensão.
   Devolve: o nome limpo (texto, nunca vazio). */
function nomeDeFicheiro(nome,reserva,max){
  let n=String(nome==null?'':nome);
  try{n=n.normalize('NFC')}catch(e){}
  n=n.replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
    .replace(/[\\/:*?"<>|]/g,'-').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g,'$1')
    .replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'');
  const p=partirNome(n),cabe=(max||100)-p.ext.length;
  n=Array.from(p.base).slice(0,cabe).join('').replace(/[. ]+$/,'')+p.ext;
  if(!n)return reserva;
  return /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])\s*(\.|$)/i.test(n)?'_'+n:n;
}
/* O mesmo nome, com um número se já houver um igual na pasta. O Windows e o
   macOS não distinguem maiúsculas, por isso aqui também não.
   Recebe: nome — já limpo; usados — o Set dos que a pasta já tem (fica com mais este).
   Devolve: o nome livre, ex.: «Recibo (2).pdf». */
function nomeLivre(nome,usados){
  const p=partirNome(nome);let n=nome,i=2;
  while(usados.has(n.toLowerCase()))n=p.base+' ('+(i++)+')'+p.ext;
  usados.add(n.toLowerCase());
  return n;
}

/* ---- o que vai na cópia ---- */

/* Os anexos de uma base, cada um no lugar que tem no zip: os mesmos que o
   allFileMetas conta, uma vez cada um, na pasta do imóvel a que pertencem (ou
   em «Sem imóvel»). Os de um imóvel em que só se colabora não vão, como na
   cópia deste aparelho (acessos.js:dbSoMeu); a que a equipa envia traz esses
   imóveis marcados com _collabId.
   Recebe: base — a base da cópia.
   Devolve: [{id, ficheiro (o caminho no zip), nome, tipo, tamanho}]. */
function anexosDaCopia(base){
  const pastas=new Map(),fora=new Set(),nomes=new Set(['sem imóvel']),vistos=new Set(),out=[];
  const usados=new Map(),lista=k=>Array.isArray(base[k])?base[k]:[];
  lista('properties').forEach(p=>{if(p._collabId)fora.add(p.id);else pastas.set(p.id,nomeLivre(nomeDeFicheiro(p.name,'Imóvel',60),nomes))});
  const junta=(fs,casa)=>(Array.isArray(fs)?fs:[]).forEach(f=>{
    if(!f||!f.id||vistos.has(f.id)||fora.has(casa))return;
    vistos.add(f.id);
    const pasta='Anexos/'+(pastas.get(casa)||'Sem imóvel');
    if(!usados.has(pasta))usados.set(pasta,new Set());
    out.push({id:String(f.id),ficheiro:pasta+'/'+nomeLivre(nomeDeFicheiro(f.name,'Ficheiro'),usados.get(pasta)),
      nome:String(f.name||'Ficheiro'),tipo:String(f.type||''),tamanho:Number(f.size)>0?Number(f.size):0});
  });
  lista('properties').forEach(p=>{junta(p.photos,p.id);(p.loans||[]).forEach(l=>junta(l&&l.files,p.id))});
  lista('contracts').forEach(c=>junta(c.files,c.propertyId));
  lista('transactions').forEach(t=>junta(t.files,t.propertyId));
  lista('tenants').forEach(t=>{
    const c=lista('contracts').find(x=>(x.tenantIds||[]).indexOf(t.id)>-1);
    junta(t.files,t.houseId||t._houseId||(c&&c.propertyId)||'');
  });
  lista('owners').forEach(o=>junta(o.files,''));
  return out;
}
/* As capturas de ecrã dos pedidos de ajuda que vêm na cópia da equipa
   (worker/src/lib/copia-dos-dados.js), na pasta «Pedidos de ajuda».
   Recebe: copia — a cópia lida.
   Devolve: [{id, ficheiro, nome, tipo, tamanho, captura: true}]. */
function capturasDaCopia(copia){
  const conta=(copia&&copia.copia&&copia.copia.daConta)||{},out=[];
  (Array.isArray(conta.pedidos)?conta.pedidos:[]).forEach((p,i)=>{
    const caps=[].concat(p.capturas||[],...(p.mensagens||[]).map(m=>m.capturas||[]));
    caps.forEach((x,k)=>{const nome='Pedido '+(i+1)+', captura '+(k+1)+({'image/png':'.png','image/webp':'.webp'}[x.tipo]||'.jpg');
      out.push({id:String(x.id),ficheiro:'Pedidos de ajuda/'+nome,nome,tipo:String(x.tipo||''),tamanho:Number(x.tamanho)||0,captura:true})});
  });
  return out;
}
/* Lê um anexo para a cópia. Sem nuvem, só há o que está neste aparelho; com
   ela, o que falta vem do servidor (cloud/anexos.js troca esta função).
   Recebe: a — o anexo (anexosDaCopia); sinal — o AbortSignal do «Parar».
   Devolve: promessa de {blob}, ou de {falta: uma chave de COPIA_RAZOES}. */
let lerAnexoDaCopia=(a,sinal)=>idbGet(a.id).then(b=>b?{blob:b}:{falta:'aparelho'});

/* ---- escrever o zip ---- */

/* Os bytes de um cabeçalho do zip, com os números em little-endian.
   Recebe: campos — [[bytes (2 ou 4), valor], …], pela ordem do formato.
   Devolve: o Uint8Array. */
function zipCampos(campos){
  const v=new DataView(new ArrayBuffer(campos.reduce((s,c)=>s+c[0],0)));let k=0;
  campos.forEach(c=>{if(c[0]===2)v.setUint16(k,c[1],true);else v.setUint32(k,c[1],true);k+=c[0]});
  return new Uint8Array(v.buffer);
}
/* Um zip que cresce ficheiro a ficheiro, sem compressão (como o
   copias.js:zipGuardar, que o faz de uma vez e só com texto). As partes são os
   próprios Blobs: o browser não os copia para a memória da página.
   Recebe: agora — a data que os ficheiros levam (Date).
   Devolve: {cabe(tamanho), junta(nome, blob, crc), fecha()} — o fecha dá o Blob do zip. */
function zipPorPartes(agora){
  const partes=[],centrais=[],enc=new TextEncoder();let pos=0,n=0,tamC=0;
  const hora=(agora.getHours()<<11)|(agora.getMinutes()<<5)|(agora.getSeconds()>>1);
  const dia=((agora.getFullYear()-1980)<<9)|((agora.getMonth()+1)<<5)|agora.getDate();
  return {
    cabe:tam=>n<COPIA_ENTRADAS_MAX&&pos+tamC+tam<COPIA_BYTES_MAX,
    junta(nome,blob,crc){
      const nm=enc.encode(nome),comum=[[2,20],[2,0x0800],[2,0],[2,hora],[2,dia],[4,crc],[4,blob.size],[4,blob.size],[2,nm.length],[2,0]];
      const local=zipCampos([[4,0x04034b50]].concat(comum));
      const central=zipCampos([[4,0x02014b50],[2,20]].concat(comum,[[2,0],[2,0],[2,0],[4,0],[4,pos]]));
      partes.push(local,nm,blob);centrais.push(central,nm);
      pos+=local.length+nm.length+blob.size;tamC+=central.length+nm.length;n++;
    },
    fecha(){
      const fim=zipCampos([[4,0x06054b50],[2,0],[2,0],[2,n],[2,n],[4,tamC],[4,pos],[2,0]]);
      return new Blob(partes.concat(centrais,[fim]),{type:'application/zip'});
    },
  };
}
/* O CRC-32 de um Blob, lido um pedaço de cada vez.
   Recebe: blob; parou (opcional) — diz se a pessoa mandou parar.
   Devolve: promessa do CRC (número). Rejeita se o Blob não se ler. */
async function crcDoBlob(blob,parou){
  let crc=0;
  for(let i=0;i<blob.size&&!(parou&&parou());i+=COPIA_PEDACO)
    crc=zipCrc32(new Uint8Array(await blob.slice(i,i+COPIA_PEDACO).arrayBuffer()),crc);
  return crc;
}

/* ---- a janela «Guardar cópia» ---- */

/* O «Guardar cópia» das Definições e dos ecrãs dos Termos. Chama-se pelo
   exportarSoMeu (definicoes.js), que troca a base pela só minha durante a
   chamada: é aqui, e já, que se tira a fotografia da base.
   Devolve: nada — abre a janela (abrirCopia). */
function guardarCopia(){
  if(soLeituraSemFicheiro())return;
  const base=Object.assign({},db);delete base.copia;
  abrirCopia(Object.assign({copia:cabecalhoDaCopia()},base));
}
/* Abre a janela que pergunta o que a cópia leva, com o tamanho de cada
   escolha. Sem anexos não há o que escolher: o .json sai logo.
   Recebe: copia — a cópia (o objeto do .json, com o cabeçalho), a deste
   aparelho ou a que a equipa enviou num pedido (cloud/ajuda.js:CW.copiaDescarregar).
   Devolve: nada. */
function abrirCopia(copia){
  if(soLeituraSemFicheiro())return;
  if(_copia&&modalStack.indexOf(_copia.L)>-1)return;   // dois toques seguidos: a janela já está aberta
  const json=JSON.stringify(copia,null,2),anexos=anexosDaCopia(copia).concat(capturasDaCopia(copia));
  if(!anexos.length)return entregarCopia(copia);
  const c=_copia={dados:JSON.parse(json),anexos,bytes:anexos.reduce((s,a)=>s+a.tamanho,0),tudo:true,fase:'escolha',parou:false};
  c.naoCabe=!!apkAntiga()&&c.bytes>COPIA_APK_MAX;
  if(c.naoCabe)c.tudo=false;
  const op=(k,nome,sub)=>`<button type="button" class="opt${(k==='tudo')===c.tudo?' on':''}" role="radio" aria-checked="${(k==='tudo')===c.tudo}"${k==='tudo'&&c.naoCabe?' disabled':''} data-v="${k}" data-toca="nada" data-click="copiaEscolher('${k}')"><b>${nome}</b><small>${sub}</small></button>`;
  const n=anexos.length;
  c.L=openModal('Guardar cópia',`<div class="form"><div class="seg" role="radiogroup" aria-label="O que a cópia leva">
      ${op('tudo','Com as fotografias e os documentos',`${n===1?'1 ficheiro':n+' ficheiros'}, cerca de ${kb(c.bytes+json.length)} (.zip)`)}
      ${op('dados','Só os dados',`${kb(json.length)} (.json)`)}</div>
    <p class="small">${c.naoCabe?COPIA_NAO_CABE:'Os ficheiros leem-se um a um. Deixa a app aberta até acabar.'}</p></div>`,
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="nada" data-click="copiaGuardar()">Guardar</button>`);
  c.L.aoFechar=()=>copiaLargar(c);
  // por cima do ecrã dos Termos, que tapava uma janela normal (estilos.css:.sobre-portao)
  if(document.getElementById('cwTerms')&&c.L.el.classList)c.L.el.classList.add('sobre-portao');
}
/* o que se diz numa APK que não escreve ficheiros grandes (apkAntiga) */
const COPIA_NAO_CABE='Esta versão da app para Android só guarda cópias até 25 MB. Para levares as fotografias e os documentos, instala a versão nova da app, ou entra na tua conta no browser. Os dados podes guardá-los já.';
/* A app corre numa APK sem a escrita aos pedaços (até à 38.0)? Essas só têm o
   saveAs, que leva o ficheiro inteiro em memória.
   Devolve: true numa dessas; false no browser e nas APK novas. */
function apkAntiga(){const A=window.Android;return !!(A&&A.saveAs)&&!A.copiaAbrir}
/* Escolhe o que a cópia leva.
   Recebe: k — 'tudo' ou 'dados'.
   Devolve: nada — marca a escolha na janela. */
function copiaEscolher(k){
  const c=_copia;if(!c||c.fase!=='escolha'||(k==='tudo'&&c.naoCabe))return;
  c.tudo=k==='tudo';
  [].slice.call(c.L.el.querySelectorAll('[role="radio"]')).forEach(b=>{
    const on=b.getAttribute('data-v')===k;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false')});
}
/* O «Guardar» da janela: só os dados saem logo, num .json; com os anexos,
   começa a leitura.
   Devolve: promessa que resolve quando a cópia foi entregue, parou, ou ficou
   à espera de uma decisão. */
function copiaGuardar(){
  const c=_copia;if(!c||c.fase!=='escolha'||soLeituraSemFicheiro())return Promise.resolve();
  if(!c.tudo){const d=c.dados;c.fase='fim';copiaFechar(c);entregarCopia(d);return Promise.resolve()}
  Object.assign(c,{zip:zipPorPartes(new Date()),porLer:c.anexos.slice(),faltas:[],indice:[],lidos:0,juntos:0,feitos:0,ctrl:new AbortController()});
  return copiaLer(c);
}
/* A janela da cópia fechou: se ainda lia, pára, e diz que não ficou ficheiro nenhum.
   Recebe: c — a cópia.
   Devolve: nada. */
function copiaLargar(c){
  const aLer=c.fase==='ler';
  c.parou=true;if(c.ctrl)c.ctrl.abort();
  if(_copia===c)_copia=null;
  if(aLer)toast(c.repor?'Parou. Os ficheiros que já voltaram ficam.':'A cópia parou. Não se guardou nenhum ficheiro.');
}
/* Fecha a janela da cópia, que pode já não ser a de cima.
   Recebe: c — a cópia.
   Devolve: nada. */
function copiaFechar(c){
  if(modalTop()===c.L)closeModal();
  else if(modalStack.indexOf(c.L)>-1){fillModal(c.L.el,c.L.title,'<div class="form"><p>Já acabou.</p></div>','<button class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>')}
}
/* Escreve na janela da cópia, mesmo que outra se tenha aberto por cima.
   Recebe: c — a cópia; corpo, pe — o HTML do corpo e do rodapé.
   Devolve: nada. */
function copiaMostrar(c,corpo,pe){if(!c.parou)fillModal(c.L.el,c.L.title,`<div class="form">${corpo}</div>`,pe)}
/* O ecrã do progresso: a barra, a conta e o «Parar».
   Recebe: c — a cópia; titulo — o que se está a fazer.
   Devolve: nada. */
function copiaProgresso(c,titulo){
  c.fase='ler';
  copiaMostrar(c,`<p role="status"><b>${titulo}</b></p>
    <progress class="qa-barra qa-barra-larga copia-barra" max="${c.anexos.length}" value="0" aria-label="${titulo}"></progress>
    <p class="small copia-conta"></p><p class="small">Deixa a app aberta até acabar.</p>`,
    '<button class="btn" data-toca="camada" data-click="closeModal()">Parar</button>');
  copiaConta(c);
}
/* Acerta a barra e a conta com o que já se leu.
   Recebe: c — a cópia (lidos, e feitos em bytes).
   Devolve: nada. */
function copiaConta(c){
  const b=c.L.el.querySelector('.copia-barra'),t=c.L.el.querySelector('.copia-conta'),n=c.anexos.length;
  if(b)b.value=c.lidos;
  if(t)t.textContent=c.lidos+' de '+n+(n===1?' ficheiro':' ficheiros')+(c.feitos?', '+kb(c.feitos):'');
}
/* Lê os anexos que faltam, um de cada vez, e acrescenta-os ao zip. Um que não
   se leia fica na lista dos que faltam e a leitura segue. No fim, com faltas,
   pergunta antes de entregar; sem elas, entrega.
   Recebe: c — a cópia.
   Devolve: promessa que resolve no fim. */
async function copiaLer(c){
  copiaProgresso(c,'A juntar os ficheiros');
  while(c.porLer.length&&!c.parou){
    const a=c.porLer[0],falta=await copiaJuntar(c,a);
    if(c.parou)return;
    c.porLer.shift();c.lidos++;
    if(falta)c.faltas.push(Object.assign({},a,{falta}));
    copiaConta(c);
  }
  if(c.parou)return;
  if(c.faltas.length)return copiaPerguntarFaltas(c);
  return copiaEntregar(c);
}
/* Lê um anexo e põe-no no zip.
   Recebe: c — a cópia; a — o anexo.
   Devolve: promessa de '' quando entrou, ou da razão por que não (uma chave de COPIA_RAZOES). */
async function copiaJuntar(c,a){
  try{
    const r=await lerAnexoDaCopia(a,c.ctrl.signal);
    if(!r.blob)return r.falta||'ler';
    if(!c.zip.cabe(r.blob.size))return 'cheia';
    const crc=await crcDoBlob(r.blob,()=>c.parou);
    if(c.parou)return '';
    c.zip.junta(a.ficheiro,r.blob,crc);c.feitos+=r.blob.size;c.juntos++;
    if(!a.captura)c.indice.push({id:a.id,ficheiro:a.ficheiro});
    return '';
  }catch(e){return 'ler'}
}
/* Diz o que não entrou, e porquê, antes de haver ficheiro: a pessoa tenta de
   novo ou guarda a cópia sem eles. Tentar de novo só aparece quando pode dar, e
   então é o botão principal: o outro deixa a cópia incompleta.
   Recebe: c — a cópia.
   Devolve: nada. */
function copiaPerguntarFaltas(c){
  const fs=c.faltas,n=fs.length,rede=fs.some(f=>f.falta==='rede'),outra=rede||fs.some(f=>f.falta==='servidor'||f.falta==='ler');
  c.fase='faltas';
  copiaMostrar(c,`<p role="status"><b>${n===1?'1 ficheiro não entrou na cópia':n+' ficheiros não entraram na cópia'}</b></p>
    <ul class="small">${fs.slice(0,8).map(f=>`<li>${esc(f.nome)}: ${COPIA_RAZOES[f.falta]}</li>`).join('')}${n>8?`<li>e mais ${n-8}</li>`:''}</ul>
    <p class="small">${rede?'Liga-te à internet e toca em «Tentar de novo». ':''}Se guardares assim, a lista vai dentro da cópia, em «${COPIA_LISTA_DAS_FALTAS}».</p>`,
    (outra?'':'<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button>')
    +`<button class="btn${outra?'':' primary'}" data-toca="nada" data-click="copiaSemEles()">Guardar sem ${n===1?'ele':'eles'}</button>`
    +(outra?'<button class="btn primary" data-toca="nada" data-click="copiaDeNovo()">Tentar de novo</button>':''));
}
/* O «Tentar de novo»: volta a ler só os que faltaram.
   Devolve: promessa que resolve no fim da leitura. */
function copiaDeNovo(){
  const c=_copia;if(!c||c.fase!=='faltas')return Promise.resolve();
  c.porLer=c.faltas;c.faltas=[];c.lidos-=c.porLer.length;
  return copiaLer(c);
}
/* O «Guardar sem eles»: entrega a cópia com a lista do que falta lá dentro.
   Devolve: promessa que resolve com a entrega. */
function copiaSemEles(){const c=_copia;return c&&c.fase==='faltas'?copiaEntregar(c):Promise.resolve()}
/* Fecha o zip: o .json, que leva no cabeçalho o lugar de cada anexo
   (copia.anexos, para a reposição), e a lista do que não entrou, se houver.
   Recebe: c — a cópia.
   Devolve: promessa do Blob do zip. */
async function copiaZip(c){
  c.dados.copia=Object.assign({},c.dados.copia,{anexos:c.indice});
  const textos=[[bkName(),JSON.stringify(c.dados,null,2)]];
  if(c.faltas.length)textos.push([COPIA_LISTA_DAS_FALTAS,'Estes ficheiros não entraram na cópia de '+dPT(today())+':\r\n\r\n'+c.faltas.map(f=>f.ficheiro+': '+COPIA_RAZOES[f.falta]).join('\r\n')+'\r\n']);
  for(const [nome,texto] of textos){const b=new Blob([texto]);c.zip.junta(nome,b,await crcDoBlob(b))}
  return c.zip.fecha();
}
/* Entrega o zip: no browser descarrega-o; na app para Android pergunta onde o
   guardar e escreve-o aos pedaços; numa APK antiga vai pelo saveAs, se couber.
   Se não ficar guardado, a janela di-lo e deixa tentar outra vez sem voltar a ler.
   Recebe: c — a cópia.
   Devolve: promessa que resolve quando o ficheiro foi entregue, ou não. */
async function copiaEntregar(c){
  if(soLeituraSemFicheiro())return;
  c.fase='entregar';
  let ok=false,guardado=true;
  try{
    if(!c.blob)c.blob=await copiaZip(c);
    if(c.parou)return;
    const nome=bkName().replace(/json$/,'zip'),A=window.Android;
    if(A&&A.copiaAbrir)ok=await copiaAosPedacos(c,nome);
    else if(apkAntiga()){
      if(c.blob.size>COPIA_APK_MAX)return copiaMostrar(c,`<p>${COPIA_NAO_CABE}</p>`,'<button class="btn primary" data-toca="camada" data-click="closeModal()">Fechar</button>');
      A.saveAs(nome,'application/zip',await blobEmBase64(c.blob));ok=true;guardado=false;
    }else{descarregarBlob(c.blob,nome);ok=true}
  }catch(e){ok=false}
  if(c.parou)return;
  if(ok){
    c.fase='fim';copiaFechar(c);
    return toast(guardado?'Cópia guardada, com '+(c.juntos===1?'1 ficheiro.':c.juntos+' ficheiros.'):'Escolhe onde guardar.');
  }
  c.fase='falhou';
  copiaMostrar(c,'<p role="status"><b>A cópia não ficou guardada</b></p><p class="small">Escolhe onde a guardar, num sítio com espaço livre. Os ficheiros já estão lidos.</p>',
    '<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="nada" data-click="copiaGuardarOutraVez()">Guardar</button>');
}
/* O «Guardar» depois de a entrega falhar: entrega o mesmo zip outra vez.
   Devolve: promessa que resolve com a entrega. */
function copiaGuardarOutraVez(){const c=_copia;return c&&c.fase==='falhou'?copiaEntregar(c):Promise.resolve()}
/* Um Blob em base64, sem o princípio «data:…;base64,».
   Recebe: blob.
   Devolve: promessa do texto. */
function blobEmBase64(blob){
  return new Promise((res,rej)=>{
    const r=new FileReader();
    r.onload=()=>{const s=String(r.result);res(s.slice(s.indexOf(',')+1))};
    r.onerror=()=>rej(r.error||new Error('o ficheiro não se leu'));
    r.readAsDataURL(blob);
  });
}
/* Escreve o zip na app para Android (MainActivity.java: copiaAbrir,
   copiaEscrever, copiaFechar): a pessoa escolhe o sítio, e o ficheiro vai 768 KB
   de cada vez, para nunca estar inteiro na memória. Parar ou falhar a meio
   apaga o que já se tinha escrito.
   Recebe: c — a cópia, com o blob; nome — o nome do ficheiro.
   Devolve: promessa de true quando ficou guardado. */
async function copiaAosPedacos(c,nome){
  const A=window.Android,P=COPIA_PEDACO*3/4;
  const aberto=await new Promise(res=>{window.__copiaDestino=ok=>res(!!ok);A.copiaAbrir(nome)});
  window.__copiaDestino=null;
  if(!aberto)return false;
  copiaProgresso(c,'A guardar o ficheiro');
  let bem=true;const barra=c.L.el.querySelector('.copia-barra');
  try{
    for(let i=0;i<c.blob.size&&bem&&!c.parou;i+=P){
      bem=A.copiaEscrever(await blobEmBase64(c.blob.slice(i,i+P)))===true;
      if(barra)barra.value=barra.max*Math.min(1,(i+P)/c.blob.size);
    }
  }catch(e){bem=false}
  const inteira=bem&&!c.parou;
  return A.copiaFechar(inteira)===true&&inteira;
}

/* ---- ler o zip, na reposição ---- */

/* Um erro com a frase que se mostra à pessoa.
   Recebe: frase.
   Devolve: o Error, com a frase em .frase. */
function erroDaCopia(frase){const e=new Error(frase);e.frase=frase;return e}
const COPIA_ESTRAGADA='Este .zip está estragado ou incompleto. Usa o ficheiro que guardaste nas Definições, sem o alterar.';
const COPIA_ILEGIVEL='Não foi possível ler os dados desta cópia. Usa o ficheiro que guardaste nas Definições, sem o alterar.';
const COPIA_ALTERADA='Este .zip não foi feito pelo Rendorium, ou foi alterado. Abre-o e escolhe o ficheiro .json que está lá dentro: voltam os dados, sem as fotografias e os documentos.';
/* Um pedaço de um ficheiro, para ler números dele.
   Recebe: f — o File; de, ate — as posições.
   Devolve: promessa do DataView. */
const zipVista=async(f,de,ate)=>new DataView(await f.slice(de,ate).arrayBuffer());
/* Lê a lista do que um zip tem, pelo diretório do fim, sem ler os ficheiros.
   Tudo o que lá vem é conferido contra o tamanho do ficheiro antes de se usar:
   quem o escreveu pode não ser a app. Só aceita o que a app escreve (sem
   compressão, sem palavra-passe, sem as extensões dos 4 GB).
   Recebe: f — o File.
   Devolve: promessa de um Map: o nome → {nome, pos, tam, crc, limite}. Rejeita
   com a frase (erroDaCopia). */
async function zipLer(f){
  const ini=Math.max(0,f.size-65557),v=await zipVista(f,ini,f.size);let k=v.byteLength-22;
  while(k>=0&&!(v.getUint32(k,true)===0x06054b50&&k+22+v.getUint16(k+20,true)===v.byteLength))k--;
  if(k<0)throw erroDaCopia(COPIA_ESTRAGADA);
  const n=v.getUint16(k+10,true),tam=v.getUint32(k+12,true),pos=v.getUint32(k+16,true);
  if(n>COPIA_ENTRADAS_MAX+2||tam>n*1024||pos+tam>ini+k)throw erroDaCopia(COPIA_ESTRAGADA);
  const d=await zipVista(f,pos,pos+tam),txt=new TextDecoder(),out=new Map();let i=0;
  for(let j=0;j<n;j++){
    if(i+46>tam||d.getUint32(i,true)!==0x02014b50)throw erroDaCopia(COPIA_ESTRAGADA);
    const nl=d.getUint16(i+28,true),seg=i+46+nl+d.getUint16(i+30,true)+d.getUint16(i+32,true);
    if(seg>tam)throw erroDaCopia(COPIA_ESTRAGADA);
    const e={nome:txt.decode(new Uint8Array(d.buffer,i+46,nl)),pos:d.getUint32(i+42,true),tam:d.getUint32(i+24,true),crc:d.getUint32(i+16,true),limite:pos};
    if(d.getUint16(i+10,true)!==0||d.getUint16(i+8,true)&1||d.getUint32(i+20,true)!==e.tam)throw erroDaCopia(COPIA_ALTERADA);
    if(e.pos+30+nl+e.tam>pos)throw erroDaCopia(COPIA_ESTRAGADA);
    out.set(e.nome,e);i=seg;
  }
  return out;
}
/* Um ficheiro de dentro do zip, com o CRC conferido.
   Recebe: f — o File do zip; e — a entrada (zipLer); tipo (opcional) — o tipo MIME.
   Devolve: promessa do Blob. Rejeita com a frase se não bater. */
async function zipTirar(f,e,tipo){
  const v=await zipVista(f,e.pos,e.pos+30);
  const de=v.byteLength===30&&v.getUint32(0,true)===0x04034b50?e.pos+30+v.getUint16(26,true)+v.getUint16(28,true):-1;
  if(de<0||de+e.tam>e.limite)throw erroDaCopia(COPIA_ESTRAGADA);
  const b=f.slice(de,de+e.tam,tipo||'');
  if(await crcDoBlob(b)!==e.crc)throw erroDaCopia(COPIA_ESTRAGADA);
  return b;
}
/* Abre o ficheiro que a pessoa escolheu para repor: o .zip com os anexos, ou o
   .json (e o .csv do Splitwise) de sempre. Decide pelo princípio do
   ficheiro, e não pelo nome.
   Recebe: f — o File.
   Devolve: promessa que resolve com a pergunta aberta, ou com o aviso do que falhou. */
async function reporFicheiro(f){
  let texto,nome=f.name,zip=null;
  try{
    const v=await zipVista(f,0,4),sig=v.byteLength===4?v.getUint32(0,true):0;
    if(sig===0x04034b50||sig===0x06054b50){const r=await abrirZipDaCopia(f);texto=r.texto;nome=r.nome;zip=r.zip}
    else texto=await f.text();
  }catch(e){return avisoComAjuda((e&&e.frase)||'Não foi possível ler o ficheiro.','copia-ler')}
  // um .json com a forma de uma cópia, mas com listas que não o são, rebenta a meio da leitura
  try{return await (zip?bkLoad(texto,nome,zip):window.__fileLoaded(nome,texto))}
  catch(e){return avisoComAjuda(COPIA_ILEGIVEL,'copia-ler')}
}
/* Tira de um zip o .json e a lista dos anexos que ele traz.
   Recebe: f — o File.
   Devolve: promessa de {texto, nome, zip: {n, frase(base), depois()}} — n,
   quantos anexos; frase, o que a pergunta diz deles (fraseDosAnexos); depois,
   o que os repõe a seguir aos dados. Rejeita com a frase. */
async function abrirZipDaCopia(f){
  const dentro=await zipLer(f),j=[...dentro.values()].find(e=>/^[^/\\]+\.json$/i.test(e.nome));
  if(!j)throw erroDaCopia('Este .zip não tem uma cópia do Rendorium. Usa o ficheiro que guardaste nas Definições.');
  if(j.tam>COPIA_JSON_MAX)throw erroDaCopia(COPIA_ESTRAGADA);
  const texto=await (await zipTirar(f,j)).text();
  let d=null;try{d=JSON.parse(texto)}catch(e){}
  const lista=anexosDoZip(d,dentro);
  return {texto,nome:j.nome,zip:{n:lista.length,frase:base=>fraseDosAnexos(base,lista),depois:()=>reporAnexos(f,lista)}};
}
/* O que a pergunta da reposição diz dos anexos do zip. Um registo que mudou
   depois da cópia fica como está (copias.js:planoDaReposicao), e um anexo que
   se apagou dele não volta: di-lo antes de a pessoa confirmar.
   Recebe: base — a que fica depois de repor; lista — anexosDoZip.
   Devolve: a frase, em texto sem nomes. */
function fraseDosAnexos(base,lista){
  const ids=new Set(allFileMetas(base).map(m=>m.id)),n=lista.length,fora=lista.filter(x=>!ids.has(x.id)).length;
  const traz='Traz '+(n===1?'1 ficheiro':n+' ficheiros'),um='o registo dele mudou depois da cópia.',varios='os registos deles mudaram depois da cópia.';
  if(fora===n)return traz+(n===1?', que não volta: '+um:', que não voltam: '+varios);
  return traz+(n===1?', e volta se a app já não o tiver.':', e voltam os que a app já não tem.')+(!fora?'':fora===1?' 1 não volta, porque '+um:' '+fora+' não voltam, porque '+varios);
}
/* Os anexos que um zip traz, pela lista do cabeçalho do .json
   (copia.anexos): só com um id de anexo e um ficheiro que o zip tem mesmo, e
   nunca maior do que um anexo pode ser.
   Recebe: d — a cópia lida (ou null); dentro — o Map do zipLer.
   Devolve: [{id, e}] — e, a entrada do zip. */
function anexosDoZip(d,dentro){
  const l=d&&d.copia&&Array.isArray(d.copia.anexos)?d.copia.anexos:[],vistos=new Set(),out=[];
  l.forEach(x=>{
    const id=x&&typeof x.id==='string'?x.id:'',e=x&&dentro.get(x.ficheiro);
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(id)||/^tn_/.test(id)||vistos.has(id)||!e||e.tam>COPIA_ANEXO_MAX)return;
    vistos.add(id);out.push({id,e});
  });
  return out;
}
/* A app ainda tem este anexo? Sem nuvem, é estar neste aparelho; com ela,
   também conta o que está na conta (cloud/anexos.js troca esta função).
   Recebe: id — o anexo.
   Devolve: promessa de true ou false. */
let anexoAindaExiste=id=>idbGet(id).then(b=>!!b);
/* Guarda neste aparelho um anexo que voltou da cópia. O idbPut, sem espaço,
   deixa-o só na memória, e a pessoa julgava que o tinha: aqui é uma falha.
   Recebe: id — o anexo; blob.
   Devolve: promessa; rejeita se não ficou guardado. */
let guardarAnexoReposto=(id,blob)=>idbPut(id,blob).then(()=>{if(memFiles[id]){delete memFiles[id];throw new Error(COPIA_SEM_ESPACO)}});
// a mensagem do erro de guardarAnexoReposto quando o aparelho está cheio
const COPIA_SEM_ESPACO='sem espaço';
/* Chama-se quando os anexos acabaram de voltar. A nuvem troca-a pela que os
   envia para a conta (cloud/anexos.js).
   Recebe: n — quantos voltaram.
   Devolve: o que se junta ao aviso de que voltaram ('' sem nuvem). */
let anexosRepostos=n=>'';
/* Repõe os anexos do zip, depois dos dados: só os que algum registo refere e
   que a app já não tem. Os que já lá estão não se mexem nem sobem outra vez.
   Com o aparelho cheio não se tenta guardar mais nenhum: só se contam os que faltam.
   Recebe: f — o File do zip; lista — anexosDoZip.
   Devolve: promessa que resolve no fim, com o aviso de quantos voltaram. */
async function reporAnexos(f,lista){
  const metas=new Map(allFileMetas().map(m=>[m.id,m])),quero=lista.filter(x=>metas.has(x.id));
  if(!quero.length)return toast('Cópia reposta.');
  const c=_copia={anexos:quero,lidos:0,parou:false,repor:true};
  c.L=openModal('Repor cópia','','');c.L.aoFechar=()=>copiaLargar(c);
  copiaProgresso(c,'A repor os ficheiros');
  let voltaram=0,maus=0,cheio=false;
  for(const x of quero){
    if(c.parou)break;
    try{
      if(!(await anexoAindaExiste(x.id))){
        if(cheio)throw new Error(COPIA_SEM_ESPACO);
        await guardarAnexoReposto(x.id,await zipTirar(f,x.e,metas.get(x.id).type));voltaram++;
      }
    }catch(e){maus++;cheio=cheio||(e&&e.message)===COPIA_SEM_ESPACO}
    c.lidos++;copiaConta(c);
  }
  let seguem='';
  if(voltaram){seguem=anexosRepostos(voltaram);render()}
  if(c.parou)return;
  c.fase='fim';copiaFechar(c);
  const n=k=>k===1?'1 ficheiro':k+' ficheiros';
  if(maus)return avisoComAjuda(`Cópia reposta, mas ${n(maus)} da cópia não ${maus===1?'voltou':'voltaram'}. Confirma se há espaço neste aparelho e repõe-a outra vez.`,'copia-repor');
  toast(voltaram?`Cópia reposta. ${voltaram===1?'Voltou':'Voltaram'} ${n(voltaram)}.${seguem}`:'Cópia reposta. Os ficheiros já cá estavam.',seguem?{ms:6000}:undefined);
}
