/* ================= CÓPIAS ================= */
// Nome do ficheiro da cópia de segurança do dia.
// Devolve: string — "gestor-imobiliario-<AAAA-MM-DD>.json", com a data de hoje.
const bkName=()=>'gestor-imobiliario-'+today()+'.json';
// Texto -> base64 passando por UTF-8 (o btoa sozinho rebenta com acentos); devolve '' se tudo falhar.
// Recebe: s — o texto a codificar (string).
// Devolve: string em base64; '' se tudo falhar.
function b64(s){
  try{const by=new TextEncoder().encode(s);let bin='';for(const b of by)bin+=String.fromCharCode(b);return btoa(bin)}
  catch(e){try{return btoa(unescape(encodeURIComponent(s)))}catch(e2){return ''}}
}
/* O cabeçalho de uma cópia de segurança, que vai no topo do JSON (copia): o
   instante em que se fez. É a data que a reposição diz, e a fronteira do que
   é mais recente do que a cópia (planoDaReposicao). Com sessão, a nuvem
   junta-lhe até onde este aparelho tinha lido o servidor (servidorAte, em
   cloud/nucleo.js), que é a fronteira medida pelo relógio do servidor.
   Recebe: nada.
   Devolve: {feitaEm: o instante em ISO 8601}. */
function cabecalhoDaCopia(){return {feitaEm:new Date().toISOString()}}
// Cópia de segurança: serializa a base inteira em JSON, com o cabeçalho (cabecalhoDaCopia) à frente, e entrega ao seletor de ficheiros do Android ou, no browser, descarrega o .json.
// É a cópia só com os dados: a das Definições também leva os anexos (copias-anexos.js:guardarCopia).
// Devolve: nada — entrega o ficheiro ao Android ou dispara a descarga.
function driveSave(){
  if(soLeituraSemFicheiro())return;
  const base=Object.assign({},db);delete base.copia;
  entregarCopia(Object.assign({copia:cabecalhoDaCopia()},base));
}
/* Entrega uma cópia a quem a pediu, no seletor de ficheiros do Android ou, no
   browser, descarregada: a deste aparelho (driveSave, e o «Só os dados» do
   copias-anexos.js:copiaGuardar) e a que a equipa enviou num pedido, quando
   não há anexos.
   Recebe: copia — o objeto, com o cabeçalho.
   Devolve: nada. */
function entregarCopia(copia){
  if(soLeituraSemFicheiro())return;
  const json=JSON.stringify(copia,null,2);
  if(window.Android&&window.Android.saveAs){window.Android.saveAs(bkName(),'application/json',b64(json));return toast('Escolhe onde guardar.')}
  download(bkName(),'application/json',json);
}
// Repor uma cópia: no Android abre o seletor de ficheiros nativo; no browser cai no modal de colar o JSON.
// Devolve: nada — abre o seletor nativo ou o modal de colar.
function driveOpen(){
  if(window.Android&&window.Android.openFile){window.Android.openFile('application/json');return toast('Escolhe a cópia.')}
  bkPasteBox();
}
// Chamada pelo lado Android depois de o utilizador escolher um ficheiro: .csv segue para a importação do Splitwise, o resto é tratado como cópia de segurança (com o nome, que diz o dia de uma cópia sem cabeçalho).
// Recebe: name — o nome do ficheiro escolhido (string; decide pelo sufixo); text — o conteúdo dele (string).
// Devolve: nada de útil — só encaminha o texto para a importação certa.
window.__fileLoaded=function(name,text){
  if(String(name||'').toLowerCase().endsWith('.csv'))return swParse(text);
  bkLoad(text,name);
};
// Modal com textarea para colar o conteúdo de uma cópia de segurança à mão.
// Devolve: nada — abre o modal; o Repor chama bkLoad com o que lá estiver.
function bkPasteBox(){
  openModal('Colar cópia de segurança',`<div class="form">
    <label>O conteúdo da cópia (.json) <span class="req">*</span><textarea id="bkText" class="u-minh-130px u-font-13px-1p5-ui-monospace-menlo-monospace" placeholder="Ex: {&quot;properties&quot;:[…],&quot;transactions&quot;:[…]}"></textarea></label></div>`,
    `<button class="btn" data-toca="camada" data-click="closeModal()">Cancelar</button><button class="btn primary" data-toca="dados" data-click="bkReporColado()">Repor</button>`);
}
/* Repõe a cópia colada na caixa do bkPasteBox. Era a ação do botão Repor, escrita
   no atributo de clique como bkLoad(val('bkText')): o val é um const de topo
   (componentes.js), e um const não está no window, por isso uma ação não lhe
   chega. Faz exatamente o mesmo — lê a caixa e entrega o texto ao bkLoad, que
   valida, pergunta e só então substitui a base.
   Devolve: nada — o bkLoad trata do resto (e não se devolve o que ele devolve). */
function bkReporColado(){bkLoad(val('bkText'))}
/* O instante de uma cópia: o do cabeçalho (copia.feitaEm, cabecalhoDaCopia,
   com o servidorAte que a nuvem lá pôs), ou o dia do nome do ficheiro
   (gestor-imobiliario-AAAA-MM-DD.json, desde a meia-noite: o que mudou nesse
   dia conta como mais recente do que a cópia), ou nenhum — uma cópia colada
   de antes do cabeçalho. Um instante no futuro conta como agora.
   Recebe: d — a cópia lida (o objeto do JSON); nome (opcional) — o nome do ficheiro.
   Devolve: {ms, dia, servidorAte} — ms, o instante em milissegundos (0 sem
   data); dia, 'AAAA-MM-DD' ('' sem data); servidorAte, os milissegundos do
   relógio do servidor até onde o aparelho da cópia tinha lido (0 sem eles). */
function instanteDaCopia(d,nome){
  const c=d&&d.copia&&typeof d.copia==='object'?d.copia:{};
  const dois=x=>String(x).padStart(2,'0');
  const doDia=t=>{const x=new Date(t);return x.getFullYear()+'-'+dois(x.getMonth()+1)+'-'+dois(x.getDate())};
  const sa=Number(c.servidorAte),servidorAte=isFinite(sa)&&sa>0?sa:0;
  const feita=Date.parse(String(c.feitaEm||''));
  if(isFinite(feita)&&feita>0){const ms=Math.min(feita,Date.now());return {ms,dia:doDia(ms),servidorAte}}
  const m=/gestor-imobiliario-(\d{4}-\d{2}-\d{2})/i.exec(String(nome||''));
  const t=m?new Date(m[1]+'T00:00:00').getTime():NaN;
  if(isFinite(t)&&t>0)return {ms:Math.min(t,Date.now()),dia:m[1],servidorAte};
  return {ms:0,dia:'',servidorAte};
}
/* As listas da base que a reposição junta registo a registo, pela ordem em
   que se decidem: os imóveis primeiro (um registo só volta para um imóvel
   que fica). */
const REPOR_LISTAS=['properties','contracts','transactions','recurring','visits','tenants','templates','groups'];
/* O imóvel de um registo, para a reposição: o próprio (numa casa), o
   propertyId (contratos, movimentos, visitas), o do movimento de um
   planeado, ou o da ficha de um inquilino presa a um imóvel. Os modelos e os
   grupos são da conta.
   Recebe: lista — o nome da lista da base ('properties', 'contracts', …); x — o registo.
   Devolve: o id do imóvel, ou '' quando o registo não é de nenhum. */
function casaNaReposicao(lista,x){
  if(!x||lista==='templates'||lista==='groups')return '';
  if(lista==='properties')return x.id||'';
  if(lista==='recurring')return (x.tx&&x.tx.propertyId)||'';
  if(lista==='tenants')return x.houseId||x._houseId||'';
  return x.propertyId||'';
}
/* As regras da reposição com sessão iniciada (planoDaReposicao). Sem nuvem
   não há: a cópia substitui a base deste aparelho, como sempre. A nuvem troca
   esta função pela dela (cloud/nucleo.js), que lê a conta primeiro e protege
   o que outros registaram e o que é mais recente do que a cópia; recebe o
   instante da cópia (instanteDaCopia).
   Devolve: null. */
function regrasDaReposicao(){return null}
/* O que repor uma cópia faz à base, calculado antes de se perguntar. Sem
   regras (sem sessão), a cópia substitui tudo. Com as regras da nuvem
   (regrasDaReposicao), registo a registo: o que está nas duas fica com a
   versão da cópia, salvo o que as regras mandam manter (o servidor tem-no
   mais recente do que a cópia); o que só a app tem sai só se as regras
   deixam (nunca o de uma casa com outras pessoas, nem o que mudou depois da
   cópia); o que só a cópia tem volta se as regras deixam e o imóvel dele
   fica. Um imóvel que sairia mas tem registos que ficam, fica. As definições
   e o meu perfil seguem a regra de manter; os outros proprietários vêm do
   servidor e ficam. Conta os movimentos que saem (por ano), os contratos que
   saem, o que volta e o que fica como estava.
   Recebe: atual — a base de agora; nova — a cópia já pelo normalizarBase (é
   mexida e devolvida); regras — null, ou {eu, manter(lista, atual, daCopia),
   sair(lista, atual), voltar(lista, daCopia), manterDefinicoes()}.
   Devolve: {db, saem: {tx, porAno: {'AAAA': n}, contratos}, voltam: {tx,
   contratos}, ficam} — ficam, os registos de agora que ficam como estão. */
function planoDaReposicao(atual,nova,regras){
  const saem={tx:0,porAno:{},contratos:0},voltam={tx:0,contratos:0};let ficam=0;
  const conta=(o,lista)=>{if(lista==='transactions')o.tx++;else if(lista==='contracts')o.contratos++};
  const sai=(lista,x)=>{
    conta(saem,lista);
    if(lista==='transactions'){const a=String(x.date||'').slice(0,4),k=/^\d{4}$/.test(a)?a:'';saem.porAno[k]=(saem.porAno[k]||0)+1}
  };
  const casas=new Set(),porSair=[];
  REPOR_LISTAS.forEach(lista=>{
    const agora=Array.isArray(atual[lista])?atual[lista]:[],daCopia=Array.isArray(nova[lista])?nova[lista]:[];
    const ids=new Set(agora.map(x=>x.id)),naCopia=new Set(daCopia.map(x=>x.id));
    if(!regras){
      agora.forEach(a=>{if(!naCopia.has(a.id))sai(lista,a)});
      daCopia.forEach(x=>{if(!ids.has(x.id))conta(voltam,lista)});
      return;
    }
    const porId=new Map(agora.map(x=>[x.id,x])),res=[];
    daCopia.forEach(x=>{
      const a=porId.get(x.id);
      if(a){if(regras.manter(lista,a,x)){res.push(a);ficam++}else res.push(x);return}
      const h=casaNaReposicao(lista,x);
      if(lista!=='properties'&&h&&!casas.has(h))return;
      if(regras.voltar(lista,x)){res.push(x);conta(voltam,lista)}
    });
    agora.forEach(a=>{
      if(naCopia.has(a.id))return;
      if(!regras.sair(lista,a)){res.push(a);ficam++;return}
      if(lista==='properties')porSair.push(a);else sai(lista,a);
    });
    nova[lista]=res;
    if(lista==='properties')res.forEach(p=>casas.add(p.id));
  });
  if(regras){
    // um imóvel que sairia, mas com registos que ficam, fica com eles
    const presos=new Set();
    REPOR_LISTAS.slice(1).forEach(lista=>(nova[lista]||[]).forEach(x=>{const h=casaNaReposicao(lista,x);if(h)presos.add(h)}));
    porSair.forEach(p=>{if(presos.has(p.id)){nova.properties.push(p);ficam++}});
    if(regras.manterDefinicoes())nova.settings=atual.settings;
    const meu=(nova.owners||[]).find(o=>o&&o.id===regras.eu);
    nova.owners=(atual.owners||[]).map(o=>o&&o.id===regras.eu&&meu&&!regras.manter('owners',o,meu)?meu:o);
  }
  return {db:nova,saem,voltam,ficam};
}
/* A pergunta da reposição: a data da cópia; com sessão, que muda a conta e
   os outros aparelhos, o que volta e o que fica como está; sem ela, os
   totais da cópia; e sempre quantos movimentos (por ano) e contratos saem.
   Recebe: d — a cópia lida; quando — instanteDaCopia; plano —
   planoDaReposicao; comSessao — true com sessão iniciada.
   Devolve: o HTML (texto) da pergunta, uma frase por linha. */
function perguntaDaReposicao(d,quando,plano,comSessao){
  const n=(k,um,varios)=>k+' '+(k===1?um:varios);
  const lista=(o,anos)=>{
    const ps=[];
    if(o.tx)ps.push(n(o.tx,'movimento','movimentos')+(anos?` (${anos})`:''));
    if(o.contratos)ps.push(n(o.contratos,'contrato','contratos'));
    return ps.join(' e ');
  };
  const linhas=[quando.dia?`Cópia de ${esc(dPT(quando.dia))}.`:'Esta cópia não diz quando foi feita.'];
  if(comSessao)linhas.push('Tens sessão iniciada: repor muda a tua conta e os teus outros aparelhos, não só este.'+(quando.dia||quando.servidorAte?'':' Sem a data, nada do que está na conta sai.'));
  else linhas.push(`Repor substitui os dados deste aparelho pelos da cópia: ${n(d.properties.length,'imóvel','imóveis')}, ${n(Array.isArray(d.contracts)?d.contracts.length:0,'contrato','contratos')} e ${n(d.transactions.length,'movimento','movimentos')}.`);
  const s=plano.saem,ns=s.tx+s.contratos;
  const anos=Object.keys(s.porAno).sort().map(a=>(a||'sem data')+': '+s.porAno[a]).join('; ');
  linhas.push(ns?`${ns===1?'Sai':'Saem'} ${lista(s,anos)}, que não ${ns===1?'está':'estão'} na cópia.`:'Não sai nenhum movimento nem contrato.');
  if(comSessao){
    const v=plano.voltam,nv=v.tx+v.contratos;
    if(nv)linhas.push(`${nv===1?'Volta':'Voltam'} ${lista(v,'')} da cópia, que já não ${nv===1?'está':'estão'} na conta.`);
    if(plano.ficam)linhas.push(plano.ficam===1?'Fica como está 1 registo mais recente do que a cópia, ou de uma casa com outras pessoas.'
      :`Ficam como estão ${plano.ficam} registos mais recentes do que a cópia, ou de casas com outras pessoas.`);
  }
  return linhas.join('<br>');
}
/* Repõe uma cópia de segurança: valida o JSON (tem de trazer imóveis e
   movimentos), calcula o que muda (planoDaReposicao) e pergunta-o
   (perguntaDaReposicao) — a data da cópia, quantos movimentos por ano e
   contratos saem e, com sessão, que muda a conta e os outros aparelhos — e
   só com o sim põe a base nova. A cópia passa pelo MESMO caminho do arranque
   (dados.js:normalizarBase): cada coleção normalizada e as migrações de todas
   as versões, para uma cópia antiga abrir como abriria do disco. Sem sessão,
   a cópia substitui a base deste aparelho. Com sessão, substituir tudo
   apagava no servidor o que outros participantes e outros aparelhos
   registaram depois da cópia, e punha por cima os valores antigos (a
   cessação de um contrato voltava a vazia): as regras da nuvem
   (regrasDaReposicao) leem a conta primeiro e a reposição é registo a
   registo; com o sim o plano refaz-se, porque a conta pode ter mudado
   enquanto se lia a pergunta. No fim grava, refaz a navegação e
   re-renderiza tudo.
   Recebe: text — o conteúdo da cópia (string com o JSON exportado); nome
   (opcional) — o nome do ficheiro (o dia de uma cópia sem cabeçalho); zip
   (opcional) — {n, frase(base), depois()} de uma cópia com anexos
   (copias-anexos.js:abrirZipDaCopia): quantos traz, o que a pergunta diz
   deles, e o que os repõe a seguir.
   Devolve: nada sem sessão; com sessão, a promessa da leitura da conta (que
   acaba com a pergunta aberta). */
function bkLoad(text,nome,zip){
  let d;try{d=JSON.parse(text)}catch(e){return avisoComAjuda('Isto não é uma cópia do Rendorium. Usa o ficheiro que guardaste nas Definições, inteiro.','copia-ler')}
  if(!d||!Array.isArray(d.properties)||!Array.isArray(d.transactions))return avisoComAjuda('Faltam os imóveis ou os movimentos nesta cópia. Usa o ficheiro que guardaste nas Definições, inteiro.','copia-ler');
  const quando=instanteDaCopia(d,nome);delete d.copia;
  const regras=regrasDaReposicao(quando);
  const planear=()=>planoDaReposicao(db,normalizarBase(JSON.parse(JSON.stringify(d))),regras);
  const perguntar=()=>{
    const falta=regras?regras.antes():'';
    if(falta)return avisoComAjuda(falta,'copia-repor');
    const plano=planear();
    const comAnexos=zip&&zip.n?'<br>'+zip.frase(plano.db):'';
    confirmModal('Repor cópia',perguntaDaReposicao(d,quando,plano,!!regras)+comAnexos,()=>{
      db=(regras?planear():plano).db;
      if(regras)regras.depois();
      if(servicoLigado('recurring')){syncAllContractRecs();syncAllLoanRecs();syncAllPropRecs()}   // os planeados automáticos são dos Planeados
      save();migrateInline();closeAllModals();applyTheme();buildNav();render();
      if(zip&&zip.n)return void zip.depois();
      toast('Cópia reposta.');
    });
  };
  if(regras)return regras.ler().then(perguntar);
  perguntar();
}
/* Descarrega "content" como ficheiro no browser (anexos.js:descarregarBlob, que
   revoga o URL da descarga anterior). Um CSV leva à frente a marca de ordem de
   bytes (U+FEFF): o Excel em Windows lê um .csv sem ela como ANSI, e
   «Condomínio», «Manutenção e reparações» e os nomes das pessoas chegavam ao
   contabilista com os acentos estragados. O LibreOffice também a lê; o Numbers
   ignora-a. Vale para todos os CSV da app, porque todos passam por aqui.
   Recebe: name — o nome do ficheiro a gravar; mime — o tipo MIME dele; content — o
   conteúdo (string ou Uint8Array; tirando a marca do CSV, vai tal e qual para o Blob).
   Devolve: nada — dispara a descarga. */
function download(name,mime,content){
  if(soLeituraSemFicheiro())return;
  const csv=typeof content==='string'&&/^text\/csv\b/i.test(String(mime||''));
  descarregarBlob(new Blob([csv?'﻿'+content:content],{type:mime}),name);
}
/* "bin" é uma string em que cada carácter é um byte (o PDF) — não pode passar por UTF-8
   Recebe: name — o nome do ficheiro; mime — o tipo MIME; bin — a string binária
   (um byte por carácter, 0–255).
   Devolve: nada — converte para Uint8Array e dispara a descarga. */
function downloadBytes(name,mime,bin){
  download(name,mime,bytesDe(bin));
}
/* Uma string binária em bytes.
   Recebe: bin — a string (um byte por carácter).
   Devolve: o Uint8Array. */
function bytesDe(bin){
  const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i)&255;
  return u;
}
/* Uma célula do CSV: entre aspas, com as aspas de dentro dobradas. E um texto
   que comece por = + - @, uma tabulação ou um retorno leva uma plica à frente:
   é assim que o Excel e o LibreOffice o leem como texto, e não como uma
   fórmula — um «=HYPERLINK(…)» numa nota que outra pessoa escreveu numa casa
   partilhada corria no computador de quem exporta. Os sinais de largura
   inteira (＝ ＋ － ＠), que o Excel de algumas línguas também lê como o
   começo de uma fórmula, levam-na igual. Os números vão tal e qual:
   um valor negativo é um número, não uma fórmula.
   Recebe: x — o valor da célula (texto, número ou vazio).
   Devolve: a célula pronta a juntar com ';' (string). */
function celulaCsv(x){
  let s=String(x==null?'':x);
  if(typeof x!=='number'&&/^[=+\-@\t\r＝＋－＠]/.test(s))s="'"+s;
  return '"'+s.split('"').join('""')+'"';
}
/* Uma célula com um código que tem de chegar ao Excel tal e qual: o código
   da freguesia (040810), a natureza (07), o número do campo (4001), o
   código de uma isenção (01), o n.º do contrato na AT, o quadro (4.1, que
   o Excel podia ler como uma data). Entre aspas só, o Excel abre um .csv e
   converte «040810» em 40810 e «07» em 7; escrito como ="040810", lê-o como
   o texto de uma fórmula e mostra os zeros. Só se faz assim com algarismos,
   letras maiúsculas e o ponto, dentro das aspas da fórmula (nada que uma
   fórmula possa usar); o resto vai pelo celulaCsv, com a plica se for preciso.
   Recebe: x — o código (texto ou número; vazio dá a célula vazia).
   Devolve: a célula pronta a juntar com ';' (string). */
function celulaCodigo(x){
  const s=String(x==null?'':x).trim();
  return /^[0-9A-Z.]{1,20}$/.test(s)?'="'+s+'"':celulaCsv(s);
}
/* Uma célula com um valor, como o Excel português o lê: vírgula decimal e o
   número de casas pedido (6147,00; 40,10), sem separador dos milhares e com
   o sinal de menos à frente quando é negativo. Só leva algarismos, a
   vírgula e o sinal: nunca é uma fórmula, por isso não leva a plica. Um
   valor que não é número vai vazio.
   Recebe: v — o valor (número ou texto com número); casas (opcional) — as
   casas decimais (2 por omissão; 0 para contagens). Com casas null, as que o
   valor tiver, até duas (25; 12,5), para as percentagens.
   Devolve: a célula pronta a juntar com ';' (string). */
function celulaNumero(v,casas){
  if(v==null||v===''||!isFinite(Number(v)))return '""';
  const n=Math.round(Number(v)*100)/100;
  const s=casas===null?String(n):n.toFixed(casas==null?2:casas);
  return '"'+(s==='-0'||/^-0[.,]?0*$/.test(s)?s.slice(1):s).replace('.',',')+'"';
}
/* ---- A folha de cálculo (.xlsx), escrita à mão ----
   O escritor das exportações em folha de cálculo: o Anexo F
   (fisco-exportar.js:fiscoXlsx, KAN-126-8) e os movimentos (movimentosXlsx,
   KAN-175). Uma folha é {nome, linhas: [[células]], larguras}; uma célula é
   {t:'s', v} (texto), {t:'c', v} (um código, também texto), {t:'n', v, casas}
   (um número) ou null (vazia). O CSV abria mal no Google Sheets do
   telemóvel, que o lia como Latin-1; o .xlsx abre certo no Excel, no
   Numbers e no Sheets, com os números como números. Um texto vai sempre na
   tabela de textos partilhados, nunca como fórmula: um «=HYPERLINK(…)» numa
   nota fica texto, sem a plica que o CSV pedia. */

/* O tipo MIME de uma folha de cálculo .xlsx, para o download. */
const XLSX_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/* Uma célula de texto da folha de cálculo (xlsxFicheiros).
   Recebe: x — o valor (nulo vale vazio).
   Devolve: {t:'s', v} — o texto. */
function xlsxTexto(x){return {t:'s',v:String(x==null?'':x)}}
/* Uma célula com um número, ao cêntimo: com casas por indicar (ou 2), sai
   com o formato de duas casas; com outras (0, null), no formato geral. Um
   valor que não é número fica vazio.
   Recebe: v — o valor (número ou texto com número); casas (opcional) — as
   casas decimais.
   Devolve: {t:'n', v, casas}, ou null. */
function xlsxNumero(v,casas){
  if(v==null||v===''||!isFinite(Number(v)))return null;
  return {t:'n',v:Math.round(Number(v)*100)/100,casas:casas};
}
/* O texto que vai dentro de um XML: escapa & < > " e tira os caracteres de
   controlo que o XML não aceita.
   Recebe: s — o texto.
   Devolve: o texto escapado (string). */
function xlsxXml(s){
  return String(s==null?'':s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
}
/* O nome de uma coluna da folha de cálculo: 0 → A, 25 → Z, 26 → AA.
   Recebe: i — o índice da coluna (a partir de 0).
   Devolve: as letras (string). */
function xlsxColuna(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s}
/* Os ficheiros de dentro do .xlsx (SpreadsheetML, ECMA-376), das folhas
   (as do fisco-exportar.js:fiscoXlsxFolhas, a dos movimentosXlsx): os
   textos e os códigos na tabela de textos partilhados (sharedStrings), como
   texto — os códigos guardam os zeros à esquerda —, e os euros como
   números, com o formato de duas casas (o 4 da norma, «#,##0.00», que cada
   programa mostra com os separadores da sua língua); as percentagens e as
   contagens como números, no formato geral. O cabeçalho de cada folha vai a
   negrito, fixo no topo. As datas não têm tipo próprio: vão como texto.
   Recebe: folhas — [{nome, linhas: [[células]], larguras}] (a 1.ª linha de
   cada folha é o cabeçalho).
   Devolve: [{nome, texto}] — o caminho dentro do zip e o XML (string). */
function xlsxFicheiros(folhas){
  const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n',NS='http://schemas.openxmlformats.org/';
  const textos=[],idx=new Map();
  const sst=v=>{if(!idx.has(v)){idx.set(v,textos.length);textos.push(v)}return idx.get(v)};
  const cel=(c,ref,cab)=>{
    if(!c)return '';
    if(c.t==='n')return `<c r="${ref}" s="${c.casas===undefined||c.casas===2?2:0}"><v>${c.v}</v></c>`;
    if(c.v==='')return '';
    return `<c r="${ref}" t="s"${cab?' s="1"':''}><v>${sst(c.v)}</v></c>`;
  };
  const folhaXml=f=>{
    const linhas=f.linhas.map((l,i)=>`<row r="${i+1}">${l.map((c,j)=>cel(c,xlsxColuna(j)+(i+1),i===0)).join('')}</row>`).join('');
    const cols=(f.larguras||[]).map((w,j)=>`<col min="${j+1}" max="${j+1}" width="${w}" customWidth="1"/>`).join('');
    return X+`<worksheet xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships">`
      +`<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      +(cols?`<cols>${cols}</cols>`:'')+`<sheetData>${linhas}</sheetData></worksheet>`;
  };
  const sheets=folhas.map((f,i)=>({nome:'xl/worksheets/sheet'+(i+1)+'.xml',texto:folhaXml(f)}));
  const ct='application/vnd.openxmlformats-officedocument.spreadsheetml';
  return [
    {nome:'[Content_Types].xml',texto:X+`<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
      +`<Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${ct}.sharedStrings+xml"/>`
      +folhas.map((f,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${ct}.worksheet+xml"/>`).join('')+`</Types>`},
    {nome:'_rels/.rels',texto:X+`<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${NS}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {nome:'xl/workbook.xml',texto:X+`<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${NS}officeDocument/2006/relationships"><sheets>`
      +folhas.map((f,i)=>`<sheet name="${xlsxXml(f.nome)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')+`</sheets></workbook>`},
    {nome:'xl/_rels/workbook.xml.rels',texto:X+`<Relationships xmlns="${NS}package/2006/relationships">`
      +folhas.map((f,i)=>`<Relationship Id="rId${i+1}" Type="${NS}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')
      +`<Relationship Id="rId${folhas.length+1}" Type="${NS}officeDocument/2006/relationships/styles" Target="styles.xml"/>`
      +`<Relationship Id="rId${folhas.length+2}" Type="${NS}officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`},
    {nome:'xl/styles.xml',texto:X+`<styleSheet xmlns="${NS}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>`
      +`<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>`
      +`<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>`
      +`<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>`
      +`<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`},
    ...sheets,
    /* os textos partilhados no fim: só depois das folhas se sabem todos */
    {nome:'xl/sharedStrings.xml',get texto(){return X+`<sst xmlns="${NS}spreadsheetml/2006/main" count="${textos.length}" uniqueCount="${textos.length}">`
      +textos.map(t=>`<si><t xml:space="preserve">${xlsxXml(t)}</t></si>`).join('')+`</sst>`}}
  ];
}
/* O CRC-32 de uma sequência de bytes (o do zip, polinómio 0xEDB88320).
   Recebe: b — os bytes (Uint8Array); antes (opcional) — o CRC do que vem para
   trás, quando os bytes chegam aos pedaços (copias-anexos.js:crcDoBlob).
   Devolve: o CRC (número sem sinal, 32 bits). */
function zipCrc32(b,antes){
  let t=zipCrc32.t;
  if(!t){t=zipCrc32.t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}}
  let c=((antes||0)^0xFFFFFFFF)>>>0;for(let i=0;i<b.length;i++)c=t[(c^b[i])&255]^(c>>>8);
  return (c^0xFFFFFFFF)>>>0;
}
/* Um zip sem compressão (o método 0, STORE), com o CRC de cada ficheiro: o
   que o .xlsx é por fora. A app não tem bibliotecas nem as carrega de fora
   (a CSP), e para uma folha destas não é preciso comprimir.
   Recebe: ficheiros — [{nome, texto}] (o texto vai em UTF-8).
   Devolve: os bytes do zip (Uint8Array). */
function zipGuardar(ficheiros){
  const enc=new TextEncoder(),partes=[],centrais=[];let pos=0;
  const u16=n=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
  /* a data e a hora de DOS de 1 de janeiro de 2026, 00:00 (o zip pede uma) */
  const hora=0,dia=((2026-1980)<<9)|(1<<5)|1;
  ficheiros.forEach(f=>{
    const nome=enc.encode(f.nome),dados=enc.encode(f.texto),crc=zipCrc32(dados);
    const cab=Uint8Array.from([...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(0),...u16(hora),...u16(dia),...u32(crc),...u32(dados.length),...u32(dados.length),...u16(nome.length),...u16(0)]);
    centrais.push(Uint8Array.from([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(hora),...u16(dia),...u32(crc),...u32(dados.length),...u32(dados.length),...u16(nome.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(pos)]),nome);
    partes.push(cab,nome,dados);pos+=cab.length+nome.length+dados.length;
  });
  const tamC=centrais.reduce((s,x)=>s+x.length,0);
  const fim=Uint8Array.from([...u32(0x06054b50),...u16(0),...u16(0),...u16(ficheiros.length),...u16(ficheiros.length),...u32(tamC),...u32(pos),...u16(0)]);
  const tudo=partes.concat(centrais,[fim]),out=new Uint8Array(tudo.reduce((s,x)=>s+x.length,0));
  let k=0;tudo.forEach(x=>{out.set(x,k);k+=x.length});
  return out;
}
/* Os bytes de um .xlsx: as folhas pelo xlsxFicheiros, dentro de um zip
   (zipGuardar).
   Recebe: folhas — [{nome, linhas, larguras}], como o xlsxFicheiros.
   Devolve: os bytes (Uint8Array), prontos para o download. */
function xlsxBytes(folhas){return zipGuardar(xlsxFicheiros(folhas))}
/* As colunas da folha dos movimentos, pela ordem de sempre: os nomes técnicos
   do CSV que esta folha substituiu, para não partir as folhas de cálculo que
   já os leem (KAN-175). */
const MOV_XLSX_COLUNAS=['data','descricao','tipo','valor','imovel','pago_por','recebido_por','divisao','quarto','inquilinos','categoria','subcategoria','etiquetas','credor','comentarios','capital','juros','selo',
  'mes_renda','retencao','recibo','coluna_irs','contrato_fisco','contrato_at'];
/* A folha «Movimentos» da exportação dos movimentos: o cabeçalho
   (MOV_XLSX_COLUNAS) e uma linha por movimento, com as colunas já
   traduzidas para nomes legíveis — imóvel, quem pagou, inquilinos,
   categoria. Os valores (valor, capital, juros, selo, retenção) vão como
   números, com duas casas; a data vai como texto AAAA-MM-DD (o escritor não
   tem datas); o resto como texto. No fim vai o que o IRS pede: o mês a que a
   renda respeita, a retenção na fonte, se o recibo eletrónico foi emitido
   (só nas rendas), a coluna do Anexo F (só nas despesas: com a Declaração
   ligada, o que ela faz à despesa — a coluna com que conta, ou porque fica
   de fora, como a ficha, fisco-resumo.js:fiscoDespesaNaDeclaracao, N113; sem
   ela, a regra da categoria, irs-papeis.js:irsColunaDe), e o estado fiscal e
   o número na AT do contrato a que o movimento está preso.
   Recebe: nada (lê a db do momento — o exportarSoMeu troca-a pela só minha).
   Devolve: a folha {nome, linhas, larguras}, para o xlsxBytes. */
function movimentosFolha(){
  const estadoFisco=c=>!c?'':ctDeclarado(c)?'declarado':ctNaoDeclarado(c)?'não declarado':'por indicar';
  const memo={};
  const colunaIrs=t=>{
    if(t.kind!=='expense')return '';
    const d=servicoLigado('fisco')?fiscoDespesaNaDeclaracao(t,memo):null;
    if(!d)return irsColunaNome(irsColunaDe(t).col);
    if(d.conta&&d.col)return d.col==='obras24'?'Obras dos 24 meses':irsColunaNome(d.col);
    return d.texto||irsColunaNome(irsColunaDe(t).col);
  };
  const T=xlsxTexto,N=v=>xlsxNumero(v);
  const linhas=db.transactions.map(t=>{const c=t.contractId?contract(t.contractId):null,p=prop(t.propertyId);
    return [T(t.date),T(t.label),T((KIND[t.kind]||{}).short||t.kind),N(t.amount),T(propName(t.propertyId)),
      T(t.paidBy&&owner(t.paidBy)?owner(t.paidBy).name:''),T(t.toId&&owner(t.toId)?owner(t.toId).name:''),T(splitLabel(t)),
      T(c&&c.roomId?roomName(p,c.roomId):''),T(c?ctNames(c):''),T(t.category||''),T(t.sub||''),T((t.tags||[]).join(' / ')),
      T(t.creditor||''),T(t.notes||''),N(t.principal||''),N(t.interest||''),N(t.stamp||''),
      T(t.periodo||''),N(t.retencao||''),T(ehRenda(t)?(t.recibo?'sim':'não'):''),T(colunaIrs(t)),
      T(estadoFisco(c)),T(c?fiscoDe(c).numero:'')]});
  const largas={descricao:32,comentarios:32,imovel:24,inquilinos:24,coluna_irs:26,categoria:20,subcategoria:20,etiquetas:18,divisao:18};
  return {nome:'Movimentos',linhas:[MOV_XLSX_COLUNAS.map(T)].concat(linhas),
    larguras:MOV_XLSX_COLUNAS.map(k=>largas[k]||Math.max(11,k.length+2))};
}
/* Exporta todos os movimentos numa folha de cálculo
   (movimentos-imobiliarios.xlsx, KAN-175), com a folha «Movimentos»
   (movimentosFolha): abre certa no Excel, no Numbers e no Google Sheets do
   telemóvel, que lia mal o CSV de antes. Pelo download da app, o mesmo do
   Anexo F (o Android descarrega os bytes como os dele).
   Devolve: nada — dispara a descarga. */
function movimentosXlsx(){
  download('movimentos-imobiliarios.xlsx',XLSX_MIME,xlsxBytes([movimentosFolha()]));
  toast('Folha de cálculo exportada.');
}
/* O nome antigo da exportação dos movimentos, que outros ecrãs ainda chamam
   (o botão do cabeçalho dos Movimentos, navegacao.js:ACAO_SECUNDARIA):
   exporta a folha de cálculo (movimentosXlsx).
   Devolve: o que o movimentosXlsx devolve. */
function downloadCsv(){return movimentosXlsx()}
// Partilha o relatório do portefólio por ordem de preferência: folha de partilha do Android, Web Share API, ou cópia para a área de transferência.
// A cópia recusada (sem permissão, a página sem foco) diz que falhou: a
// promessa rejeitava calada e não aparecia aviso nenhum — como o fisco.js faz
// com o resumo do Anexo F.
// Recebe: nada.
// Devolve: nada de útil — só o efeito de partilhar (ou copiar) o texto.
function shareReport(){
  if(soLeituraSemFicheiro())return;
  /* o relatório é da Avaliação: sem esse serviço nesta conta não há o que partilhar */
  const txt=servicoLigado('reports')?reportText():null;
  if(txt==null)return avisoComAjuda(hintServicoDesligado('reports'),'servico-desligado');
  if(window.Android&&window.Android.shareText)return window.Android.shareText('Avaliação do portefólio',txt);
  if(navigator.share)return navigator.share({title:'Avaliação do portefólio',text:txt}).catch(()=>{});
  if(navigator.clipboard)return navigator.clipboard.writeText(txt).then(()=>toast('Relatório copiado.'),()=>avisoComAjuda('Não foi possível copiar o relatório.','relatorio-copiar'));
  avisoComAjuda('Não foi possível partilhar.','relatorio-partilhar');
}
// Apagar tudo: limpa a base local (mantém o tema) após confirmação; com sessão iniciada recusa e aponta as alternativas seguras.
// Devolve: nada — com sessão iniciada só explica; sem sessão, apaga após o sim.
function wipe(){
  /* Com sessão iniciada, o sync propagava o apagão à conta e aos outros
     aparelhos — e a confirmação dizia que era só neste. Um botão que
     promete menos do que destrói não se corrige com texto: bloqueia-se, e
     aponta-se o caminho certo para cada intenção. */
  if(window.CW&&CW.user){
    openModal('Apagar tudo',
      `<div class="hint u-fs-14px">Com sessão iniciada, isto apagava os dados também
       na tua conta e nos outros aparelhos — não só neste.<br><br>
       · Para limpar só este aparelho, sai da conta primeiro (Definições → Segurança → Terminar sessão) e responde que o aparelho não é teu.<br>
       · Para apagar a conta e tudo o que lá está, usa Definições → Segurança → Apagar a conta.</div>`,
      '<button class="btn primary" data-toca="camada" data-click="closeModal()">Percebi</button>');
    return;
  }
  confirmModal('Apagar tudo','Isto apaga imóveis, contratos, pessoas, movimentos e definições deste aparelho.',()=>{
    const th=db.settings.theme;db=JSON.parse(JSON.stringify(blank));db.settings.theme=th;
    ownerFilter='';save();render();toast('Dados apagados.');
  });
}
