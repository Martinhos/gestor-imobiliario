/* Anexos: sobem para o servidor e voltam de la quando faltam no aparelho. */
'use strict';

/* ---------------------------------------------------------------------
   Anexos na nuvem. O armazenamento local continua a ser a primeira
   paragem — é o que faz a app abrir depressa e funcionar sem rede — mas
   tudo o que entra sobe também para o servidor, e o que falta localmente
   é buscado de lá. É assim que uma foto carregada no telemóvel aparece
   no computador, e que quem recebe uma casa partilhada vê os documentos.
   --------------------------------------------------------------------- */

var subindo = {};      // uploads em curso, para não repetir
var baixando = {};     // downloads em curso, para não pedir duas vezes
/* os anexos que esta sessão já tratou — subiram, desceram do servidor, ou
   não estão neste aparelho para subir: o subirPendentes salta-os. Antes subia os primeiros vinte
   anexos da conta inteiros a cada sincronização, os mesmos sempre — e o que
   estava para lá do vigésimo nunca era revisto */
var anexosTratados = {};

/* Os anexos que o servidor já tem sem ter sido este aparelho a enviá-los: os
   que desceram de lá (baixarAnexo) e os que ele recusou por já os ter, de
   outra conta (o 409 do subirAnexo). As fotos de um imóvel partilhado comigo
   ficam no aparelho quando se veem, e cada sessão tornava a enviá-las: o
   servidor recusava, e o aviso «O anexo «Entrada» ainda não foi enviado»
   aparecia ao gravar fosse o que fosse (KAN-575). Por isso a lista guarda-se no aparelho,
   uma por conta: a chave acaba no id dela, e sai com os dados da conta
   (nucleo.js:apagarDadosDoAparelho). */
var LS_NO_SERVIDOR = 'gi_anexos_no_servidor:';

// A lista guardada dos anexos que o servidor já tem (LS_NO_SERVIDOR).
// Devolve: array de ids ([] sem sessão, sem lista, ou com uma ilegível).
function anexosNoServidor() {
  if (!CW.user) return [];
  try {
    var l = JSON.parse(localStorage.getItem(LS_NO_SERVIDOR + CW.user.id) || '[]');
    return Array.isArray(l) ? l : [];
  } catch (e) { return []; }
}

/* O servidor já tem este anexo: não se envia, nem nesta sessão nem nas
   seguintes. A lista guardada fica só com os anexos que algum registo ainda
   refere (anexos.js:allFileMetas), para não crescer para sempre.
   Recebe: id — o id do anexo.
   Devolve: nada — sem espaço no aparelho, vale só nesta sessão. */
function anexoNoServidor(id) {
  anexosTratados[id] = 1;
  if (!CW.user) return;
  var vivos = {};
  (typeof allFileMetas === 'function' ? allFileMetas() : []).forEach(function (f) { if (f) vivos[f.id] = 1; });
  var lista = anexosNoServidor().filter(function (x) { return x !== id && vivos[x]; });
  if (vivos[id]) lista.push(id);
  try { localStorage.setItem(LS_NO_SERVIDOR + CW.user.id, JSON.stringify(lista)); } catch (e) {}
}

/* Os anexos que voltaram de uma cópia (copias-anexos.js:reporAnexos) e ainda
   não chegaram à conta. A lista guarda-se no aparelho, uma por conta (a chave
   acaba no id dela, e sai com os dados da conta, nucleo.js:apagarDadosDoAparelho):
   uma reposição grande leva mais do que uma sessão a subir, e o «Terminar
   sessão» tem de saber o que ainda só existe aqui (nucleo.js:porEnviarAoSair). */
var LS_POR_ENVIAR = 'gi_anexos_por_enviar:';
/* quantos sobem por hora: o servidor aceita 60 anexos novos (worker/src/files.js),
   e os outros dez ficam para o que a pessoa juntar entretanto */
var REPOSTOS_POR_HORA = 50;
var AVISO_DOS_REPOSTOS = 6000;   // quanto tempo (ms) fica à vista o aviso de que voltaram (copias-anexos.js:reporAnexos)
var repostos = {
  aEnviar: false,   // uma volta do enviarRepostos em curso
  subiram: [],      // quando subiu cada um da última hora (ms)
  esperaAte: 0,     // antes disto não se tenta outra vez
  recusados: {},    // id -> 1: o servidor não o aceita nesta sessão; continua na lista
  avisoAte: 0,      // até quando o aviso de que voltaram está à vista: o de que chegaram espera
};

// A lista guardada dos anexos repostos por enviar (LS_POR_ENVIAR).
// Devolve: array de ids ([] sem sessão, sem lista, ou com uma ilegível).
function listaDosRepostos() {
  if (!CW.user) return [];
  try {
    var l = JSON.parse(localStorage.getItem(LS_POR_ENVIAR + CW.user.id) || '[]');
    return Array.isArray(l) ? l : [];
  } catch (e) { return []; }
}

// Guarda a lista dos anexos repostos por enviar.
// Recebe: lista — os ids.
// Devolve: nada — sem espaço no aparelho, fica a lista que lá estava.
function guardarListaDosRepostos(lista) {
  try {
    if (lista.length) localStorage.setItem(LS_POR_ENVIAR + CW.user.id, JSON.stringify(lista));
    else localStorage.removeItem(LS_POR_ENVIAR + CW.user.id);
  } catch (e) {}
}

/* Os repostos que ainda faltam na conta e que algum registo refere: os de um
   registo que entretanto se apagou já não fazem falta a ninguém.
   Devolve: array de ids. */
function repostosPorEnviar() {
  var lista = listaDosRepostos();
  if (!lista.length) return lista;
  var vivos = {};
  allFileMetas().forEach(function (f) { if (f) vivos[f.id] = 1; });
  return lista.filter(function (id) { return vivos[id]; });
}

// O anexo chegou à conta: sai da lista dos repostos, se lá estava.
// Recebe: id — o id do anexo.
// Devolve: nada.
function repostoChegou(id) {
  var lista = listaDosRepostos();
  if (lista.indexOf(id) > -1) guardarListaDosRepostos(lista.filter(function (x) { return x !== id; }));
}

/* Envia para a conta os anexos que voltaram de uma cópia, um a um, até
   acabarem ou até o servidor pedir para esperar. Só parte depois de os
   registos lá estarem: um anexo de um imóvel que a conta ainda não tem é
   recusado. Chama-se no fim da reposição, em cada ciclo (nucleo.js:syncCycle)
   e antes de sair (nucleo.js:enviarAntesDeSair); o que não for agora vai
   depois, também noutra sessão. O que o servidor recusa fica na lista, sem se
   tentar outra vez nesta sessão (o subirAnexo diz porquê).
   Devolve: promessa que resolve no fim desta volta. */
function enviarRepostos() {
  if (!CW.user || CW.trancado || window.CW_LEITURA || repostos.aEnviar || pushing || Date.now() < repostos.esperaAte) return Promise.resolve();
  var falta = repostosPorEnviar().filter(function (id) { return !repostos.recusados[id]; });
  if (!falta.length || porEnviarAoSair().alteracoes) return Promise.resolve();
  var quem = CW.user.id, foram = 0;
  repostos.aEnviar = true;
  var seguinte = function () {
    var id = falta.shift();
    if (!id || !CW.user || CW.user.id !== quem) return null;
    var agora = Date.now();
    repostos.subiram = repostos.subiram.filter(function (t) { return t > agora - 3600000; });
    if (repostos.subiram.length >= REPOSTOS_POR_HORA) { repostos.esperaAte = repostos.subiram[0] + 3600000; return null; }
    return _idbGet(id).then(function (b) {
      if (!b) { repostoChegou(id); return seguinte(); }   // já não está neste aparelho: não há o que enviar
      return subirAnexo(id, b).then(function (estado) {
        if (estado === 409 || (estado >= 200 && estado < 300)) { repostos.subiram.push(Date.now()); foram++; return seguinte(); }
        if (estado === 400 || estado === 403 || estado === 413) { repostos.recusados[id] = 1; return seguinte(); }
        // sem rede tenta-se no ciclo seguinte; o resto pede que se espere
        if (estado) repostos.esperaAte = Date.now() + (estado === 429 ? 600000 : 60000);
        return null;
      });
    });
  };
  return Promise.resolve().then(seguinte).catch(function () {}).then(function () {
    repostos.aEnviar = false;
    if (!foram) return;
    setTimeout(function () {
      if (CW.user && CW.user.id === quem && !repostosPorEnviar().length) toast('Os ficheiros da cópia já estão todos na tua conta.');
    }, Math.max(0, repostos.avisoAte - Date.now()));
  });
}

/* As miniaturas na nuvem (files.js:handleMiniatura). A de 220px que este
   aparelho faz (componentes.js:miniaturaDoBlob, guardada como tn_<id>) sobe
   para /api/files/<id>/miniatura, e noutro aparelho o thumbSrc recebe-a de
   lá em vez de descarregar o original (o idbGet embrulhado, abaixo). Sobe
   depois do original — o servidor decide tudo pela linha dele —, e uma vez
   por sessão; quem a não pode escrever (um colaborador numa foto do dono)
   não volta a tentar. */
var miniaturasNaNuvem = {
  subidas: {},     // id -> 1: no servidor (subiu, desceu, ou recusada: não se tenta mais)
  subindo: {},     // PUT em curso
  aSeguir: {},     // id -> blob: chegou a meio de um PUT, vai a seguir
  porSubir: {},    // id -> 1: tentou e não chegou; o subirPendentes tenta de novo
  baixando: {},    // GET em curso: id -> promessa
  semNoServidor: {},   // o GET deu 404 nesta sessão: vai-se ao original sem perguntar outra vez
};

// O Authorization de quem tem sessão, para os pedidos dos anexos.
// Devolve: os cabeçalhos ({} sem token; o cookie vai na mesma).
function cabecalhosDaSessao() {
  var h = {};
  if (CW.user && CW.user.token) h['Authorization'] = 'Bearer ' + CW.user.token;
  return h;
}

// a que casa pertence um anexo, procurando quem o refere: as fotos e as
// hipotecas de um imóvel, os documentos de um contrato, a fatura de um
// movimento (casaDoMovimento), e os de uma ficha de inquilino presa a um
// imóvel (nucleo.js:casaDaFicha) ou a um contrato dele
// Recebe: id — o id do anexo (o mesmo que o IndexedDB usa).
// Devolve: o id da casa que o refere, ou null quando ninguém o refere.
function casaDoAnexo(id) {
  var tem = function (l) { return (l || []).some(function (f) { return f && f.id === id; }); };
  var casa = null;
  (db.properties || []).some(function (p) {
    var seu = tem(p.photos) || (p.loans || []).some(function (l) { return tem(l.files); });
    if (seu) { casa = p.id; return true; }
    return false;
  });
  if (casa) return casa;
  (db.contracts || []).some(function (c) {
    if (tem(c.files)) { casa = c.propertyId; return true; }
    return false;
  });
  if (casa) return casa;
  casa = casaDoMovimento(tem);
  if (casa) return casa;
  (db.tenants || []).some(function (t) {
    if (!tem(t.files)) return false;
    casa = (typeof casaDaFicha === 'function' && casaDaFicha(t)) || null;
    if (!casa) {
      var c = (db.contracts || []).find(function (k) { return (k.tenantIds || []).indexOf(t.id) > -1; });
      casa = (c && c.propertyId) || null;
    }
    return true;
  });
  // uma ficha presa a um imóvel que já saiu (apagado: a ficha fica) sobe solta, como antes
  var viva = casa && (db.properties || []).some(function (p) { return p.id === casa; });
  return viva ? casa : null;
}

/* A casa de um anexo de um movimento: a do imóvel do movimento. Um movimento
   sem imóvel não tem casa — vive nos registos de quem o registou —, e o
   anexo sobe solto: só quem o carregou o vê. Num movimento dividido (um lote:
   cada parte no seu imóvel, todas com a mesma lista de anexos) é a casa da
   ÚLTIMA parte pela ordem dos imóveis: é por essa ordem que as partes sobem
   (nucleo.js:exportEntities, nucleo.js:pushNow), e o servidor prende o anexo
   a cada parte que grava (worker/src/files.js:linkFiles) — fica a da última.
   Dizer outra fazia o PUT de cada sessão (subirPendentes, com ?casa=) mudá-lo
   de casa, e a gravação seguinte do lote devolvê-lo. Um comproprietário vê-o
   se partilhar essa casa (decisão do Martinho, 2026-11-13).
   Recebe: tem — a função que diz se uma lista de anexos tem este.
   Devolve: o id da casa (de um imóvel que está na base), ou null. */
function casaDoMovimento(tem) {
  var ordem = new Map();
  (db.properties || []).forEach(function (p, i) { ordem.set(p.id, i); });
  var casa = null;
  (db.transactions || []).forEach(function (t) {
    if (!t || !t.propertyId || !ordem.has(t.propertyId) || !tem(t.files)) return;
    if (casa === null || ordem.get(t.propertyId) > ordem.get(casa)) casa = t.propertyId;
  });
  return casa;
}

/* Sobe um anexo para o servidor (PUT /api/files/:id), a indicar a casa a que pertence
   para quem recebe a partilha o poder ler. Ignora miniaturas e uploads já em curso.
   Sem rede fica tudo local e tenta-se de novo na próxima sincronização; o que o
   servidor recusa diz-se num aviso (avisarAnexoRecusado), menos um 409: o
   servidor já tem o anexo, de outra conta (a foto de um imóvel partilhado que
   este aparelho descarregou), e não há nada a enviar nem a dizer.
   Uma foto começa a subir mal é escolhida (anexos.js:takeFiles), antes de o
   registo a referir: sobe sem casa, com o nome do ficheiro. Se, quando acaba,
   o registo já está gravado (casaDoAnexo encontra-o), pode ter chegado ao
   servidor antes dela e não a ter prendido — o prenderAnexo prende-a, sem a
   mandar outra vez. Depois do original sobe a miniatura (subirMiniatura).
   Recebe: id — o id do anexo; blob — o conteúdo, como Blob (o tipo MIME segue
   no cabeçalho).
   Devolve: promessa do estado da resposta (200, 409, 429…); 0 quando não
   chegou a haver uma (sem rede, sem sessão, ou já a subir). Nunca rejeita. */
function subirAnexo(id, blob) {
  if (!CW.user || subindo[id] || String(id).indexOf('tn_') === 0) return Promise.resolve(0);
  subindo[id] = 1;
  var meta = (typeof allFileMetas === 'function' ? allFileMetas() : [])
    .find(function (f) { return f.id === id; }) || {};
  var casa = casaDoAnexo(id);
  var h = cabecalhosDaSessao();
  h['X-Ficheiro-Tipo'] = blob.type || 'application/octet-stream';
  // acabada de escolher ainda não há meta: o nome do ficheiro (o File traz-o)
  h['X-Ficheiro-Nome'] = encodeURIComponent(meta.name || blob.name || '');
  return fetch('/api/files/' + encodeURIComponent(id) + (casa ? '?casa=' + encodeURIComponent(casa) : ''), {
    method: 'PUT', headers: h, body: blob, credentials: 'same-origin',
  }).then(function (r) {
    delete subindo[id];
    var estado = (r && r.status) || 0;
    if (estado === 409) { anexoNoServidor(id); repostoChegou(id); return estado; }
    if (r && !r.ok) avisarAnexoRecusado(r, id, meta.name || blob.name || '');
    if (!r || !r.ok) return estado;
    anexosTratados[id] = 1;
    repostoChegou(id);
    if (!casa) { var agora = casaDoAnexo(id); if (agora) prenderAnexo(id, agora); }
    subirMiniatura(id);
    return estado || 200;
  }).catch(function () { delete subindo[id]; return 0; });   // sem rede: fica local; sobe na próxima
}

/* O servidor recusou um anexo: sem o dizer, ele parecia guardado e nunca
   chegava aos outros aparelhos. Uma recusa que não se resolve por esperar —
   a conta sem espaço, a falta de permissão no imóvel, um ficheiro grande de
   mais — leva a razão que o servidor deu, uma vez por anexo em cada sessão
   (e uma só por cada leva: várias fotos escolhidas juntas têm a mesma
   razão). As outras (o servidor em baixo, anexos a mais seguidos, o email ou
   os termos por confirmar, que têm ecrã próprio) passam sozinhas: diz-se uma
   vez por sessão que o anexo segue depois.
   Recebe: r — a resposta do PUT; id — o id do anexo; nome — o nome do
   ficheiro ('' quando não se sabe).
   Devolve: nada — mostra o aviso, ou não. */
function avisarAnexoRecusado(r, id, nome) {
  var qual = nome ? 'O anexo «' + nome + '»' : 'Um anexo';
  r.json().catch(function () { return {}; }).then(function (j) {
    var definitiva = (r.status === 400 || r.status === 403 || r.status === 413) && j && j.error && !j.erro;
    if (definitiva) {
      var ditos = avisarAnexoRecusado._ditos = avisarAnexoRecusado._ditos || {};
      if (ditos[id]) return;
      ditos[id] = 1;
      if (Date.now() - (avisarAnexoRecusado._em || 0) < 6000) return;
      avisarAnexoRecusado._em = Date.now();
      avisoComAjuda(qual + ' ficou só neste aparelho. ' + j.error, 'anexo-recusado', { ms: 8000 });
      return;
    }
    if (avisarAnexoRecusado._espera) return;
    avisarAnexoRecusado._espera = 1;
    toast(qual + ' ainda não foi enviado. Fica guardado neste aparelho e segue sozinho mais tarde.', { ms: 6000 });
  }).catch(function () {});
}

/* O anexo subiu sem casa e o registo que o refere já está gravado: pede ao
   servidor para o prender a esse registo (files.js:handlePrender), com o nome
   que tem lá. Se a gravação ainda não tiver chegado, não há nada a prender e
   é ela que o prende quando chegar (files.js:linkFiles).
   Recebe: id — o id do anexo; casa — o id da casa que o refere.
   Devolve: nada — o pedido segue em fundo; uma falha engole-se (a próxima
   gravação do registo prende-o na mesma). */
function prenderAnexo(id, casa) {
  var meta = (typeof allFileMetas === 'function' ? allFileMetas() : [])
    .find(function (f) { return f.id === id; }) || {};
  var h = cabecalhosDaSessao();
  if (meta.name) h['X-Ficheiro-Nome'] = encodeURIComponent(meta.name);
  fetch('/api/files/' + encodeURIComponent(id) + '/prender?casa=' + encodeURIComponent(casa), {
    method: 'POST', headers: h, credentials: 'same-origin',
  }).catch(function () {});
}

/* Sobe a miniatura de uma foto (PUT /api/files/:id/miniatura), uma vez por
   sessão. Espera pelo original: com ele a subir, é o fim dele que a chama
   (subirAnexo); um 404 (o original ainda não chegou ao servidor) deixa-a para
   quando ele subir. Uma recusa (403: não é dele nem da casa dele; 400/413/415)
   não se repete. Uma miniatura que chega enquanto outra tentativa corre (o
   fim do original a ler o tn_ que ainda não estava guardado) fica para logo
   a seguir, em vez de se perder; uma que não chegou (sem rede, 429, 5xx, o
   original ainda por subir) fica em porSubir, e o subirPendentes volta a
   tentá-la depois da sincronização seguinte.
   Recebe: id — o id da foto (o original); tb (opcional) — o blob da
   miniatura; sem ele lê-se o tn_<id> deste aparelho.
   Devolve: nada — o PUT segue em fundo. */
function subirMiniatura(id, tb) {
  var mn = miniaturasNaNuvem;
  if (!CW.user || subindo[id] || mn.subidas[id]) return;
  if (mn.subindo[id]) { if (tb) mn.aSeguir[id] = tb; return; }
  mn.subindo[id] = 1;
  mn.porSubir[id] = 1;
  var fim = function () {
    delete mn.subindo[id];
    var seg = mn.aSeguir[id]; delete mn.aSeguir[id];
    if (seg && !mn.subidas[id]) subirMiniatura(id, seg);
  };
  (tb ? Promise.resolve(tb) : _idbGet('tn_' + id)).then(function (b) {
    if (!b) { delete mn.porSubir[id]; return fim(); }
    var h = cabecalhosDaSessao();
    h['X-Ficheiro-Tipo'] = b.type || 'image/jpeg';
    return fetch('/api/files/' + encodeURIComponent(id) + '/miniatura', {
      method: 'PUT', headers: h, body: b, credentials: 'same-origin',
    }).then(function (r) {
      // 404: o original ainda não está lá (sobe com ele); 429 e 5xx: na próxima
      if (r.ok || (r.status !== 404 && r.status !== 429 && r.status < 500)) { mn.subidas[id] = 1; delete mn.porSubir[id]; }
      if (r.ok) delete mn.semNoServidor[id];
      fim();
    });
  }).catch(fim);   // sem rede: sobe com o original, na próxima
}

/* Vai buscar ao servidor a miniatura de uma foto que este aparelho não tem
   (GET /api/files/:id/miniatura) e guarda-a como tn_<id>, sem a voltar a
   subir. Sem ela no servidor (as fotos de antes, ou um colaborador que não a
   pôde subir) dá null, e o thumbSrc cai no original, como antes; o 404
   fica lembrado na sessão.
   Recebe: id — o id da foto (o original).
   Devolve: promessa do Blob da miniatura, ou de null. */
function baixarMiniatura(id) {
  if (!CW.user || miniaturasNaNuvem.semNoServidor[id]) return Promise.resolve(null);
  if (miniaturasNaNuvem.baixando[id]) return miniaturasNaNuvem.baixando[id];
  miniaturasNaNuvem.baixando[id] = fetch('/api/files/' + encodeURIComponent(id) + '/miniatura', {
    headers: cabecalhosDaSessao(), credentials: 'same-origin',
  }).then(function (r) {
    if (r.status === 404) miniaturasNaNuvem.semNoServidor[id] = 1;
    return r.ok ? r.blob() : null;
  }).then(function (b) {
    delete miniaturasNaNuvem.baixando[id];
    if (b && b.size) { miniaturasNaNuvem.subidas[id] = 1; _idbPut('tn_' + id, b); return b; }
    return null;
  }).catch(function () { delete miniaturasNaNuvem.baixando[id]; return null; });
  return miniaturasNaNuvem.baixando[id];
}

// Vai buscar ao servidor um anexo que falta neste aparelho; guarda-o no IndexedDB para
// a próxima vez e devolve o blob — ou null sem sessão, sem rede ou sem o ficheiro lá.
// Recebe: id — o id do anexo que falta.
// Devolve: promessa do Blob — ou de null sem sessão, sem rede ou sem o
// ficheiro no servidor.
function baixarAnexo(id) {
  if (!CW.user) return Promise.resolve(null);
  if (baixando[id]) return baixando[id];
  baixando[id] = fetch('/api/files/' + encodeURIComponent(id), { headers: cabecalhosDaSessao(), credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.blob() : null; })
    .then(function (b) {
      delete baixando[id];
      if (b) { anexoNoServidor(id); _idbPut(id, b); }   // guarda para a próxima vez (e não o volta a subir)
      return b;
    })
    .catch(function () { delete baixando[id]; return null; });
  return baixando[id];
}

var _idbPut = idbPut, _idbGet = idbGet, _idbDel = idbDel;

/* Guardar no aparelho é também subir: o anexo para /api/files/:id, a
   miniatura (tn_<id>) para /api/files/:id/miniatura. */
idbPut = function (id, blob) {
  return _idbPut(id, blob).then(function (r) {
    var s = String(id);
    try { if (s.indexOf('tn_') === 0) subirMiniatura(s.slice(3), blob); else subirAnexo(id, blob); } catch (e) {}
    return r;
  });
};

/* O que falta no aparelho vem do servidor: a miniatura de uma foto primeiro
   (baixarMiniatura) — e, sem ela lá, o thumbSrc pede o original a seguir —,
   qualquer outro anexo inteiro (baixarAnexo). */
idbGet = function (id) {
  return _idbGet(id).then(function (b) {
    if (b) return b;
    var s = String(id);
    if (s.indexOf('tn_') === 0) return baixarMiniatura(s.slice(3));
    return baixarAnexo(id);
  });
};

/* Apagar um anexo é apagá-lo também no servidor; a miniatura dele sai lá com
   ele (files.js:handleFiles), por isso o tn_ só sai daqui. */
idbDel = function (id) {
  if (CW.user && String(id).indexOf('tn_') !== 0) {
    fetch('/api/files/' + encodeURIComponent(id), { method: 'DELETE', headers: cabecalhosDaSessao(), credentials: 'same-origin' })
      .catch(function () {});
  }
  return _idbDel(id);
};

// Depois de sincronizar, sobe o que ainda só existe neste aparelho: os anexos
// que esta sessão ainda não tratou (anexosTratados) e que não se sabe já no
// servidor (anexosNoServidor), vinte de cada vez — a sincronização seguinte
// trata dos vinte seguintes —, e as miniaturas que tentaram subir e não
// chegaram (miniaturasNaNuvem.porSubir). Os que voltaram de uma cópia têm a
// fila deles (enviarRepostos), que conta os que o servidor aceita por hora.
// Devolve: nada — dispara os uploads (até 20 de cada vez) em fundo.
function subirPendentes() {
  if (!CW.user) return;
  anexosNoServidor().forEach(function (id) { anexosTratados[id] = 1; });
  var metas = (typeof allFileMetas === 'function' ? allFileMetas() : []), naFila = {};
  listaDosRepostos().forEach(function (id) { naFila[id] = 1; });
  metas.filter(function (m) { return !anexosTratados[m.id] && !subindo[m.id] && !naFila[m.id]; }).slice(0, 20).forEach(function (m) {
    _idbGet(m.id).then(function (b) { if (b) subirAnexo(m.id, b); else anexosTratados[m.id] = 1; });
  });
  Object.keys(miniaturasNaNuvem.porSubir).slice(0, 20).forEach(function (id) { subirMiniatura(id); });
}

// Os embrulhos de save, render, go e goSet — os que ligam a base à
// sincronização — vivem em cloud/nucleo.js, com ela.

/* ---- a cópia dos dados com os anexos (copias-anexos.js) ---- */

/* Lê um anexo para a cópia: o deste aparelho ou, se faltar, o do servidor. O
   que vem de lá não se guarda aqui: uma cópia grande não enche o aparelho com
   fotografias que a pessoa nunca lá abriu, nem a cache do browser (no-store).
   Uma captura de um pedido de ajuda só está no servidor.
   Recebe: a — o anexo (copias-anexos.js:anexosDaCopia); sinal — o AbortSignal do «Parar».
   Devolve: promessa de {blob}, ou de {falta: uma chave de COPIA_RAZOES}. */
lerAnexoDaCopia = function (a, sinal) {
  return (a.captura ? Promise.resolve(null) : _idbGet(a.id)).then(function (b) {
    if (b) return { blob: b };
    if (!CW.user) return { falta: 'aparelho' };
    return fetch((a.captura ? '/api/tickets/capturas/' : '/api/files/') + encodeURIComponent(a.id), {
      headers: cabecalhosDaSessao(), credentials: 'same-origin', cache: 'no-store', signal: sinal,
    }).then(function (r) {
      if (!r.ok) return { falta: r.status === 404 ? 'apagado' : 'servidor' };
      return r.blob().then(function (x) { return { blob: x }; });
    }).catch(function () { return { falta: 'rede' }; });
  });
};

/* A app ainda tem este anexo, neste aparelho ou na conta? Ao servidor
   pergunta-se pelo ficheiro e larga-se a resposta antes de ele descer. Sem a
   cache do browser (no-store): os anexos ficam lá um dia, e um que se apagou
   noutro aparelho parecia ainda existir, e não voltava. Sem resposta, conta como não tendo: o anexo volta a este aparelho.
   Recebe: id — o anexo.
   Devolve: promessa de true ou false. */
anexoAindaExiste = function (id) {
  return _idbGet(id).then(function (b) {
    if (b || !CW.user) return !!b;
    var ctl = new AbortController();
    return fetch('/api/files/' + encodeURIComponent(id), { headers: cabecalhosDaSessao(), credentials: 'same-origin', cache: 'no-store', signal: ctl.signal })
      .then(function (r) { ctl.abort(); return r.ok; }, function () { return false; });
  });
};

/* Guarda no aparelho um anexo que voltou da cópia, sem o enviar já: o registo
   dele pode ainda não ter chegado à conta. Fica na lista dos que faltam lá
   (LS_POR_ENVIAR), e o enviarRepostos envia-o.
   Recebe: id — o anexo; blob.
   Devolve: promessa; rejeita se não ficou guardado. */
guardarAnexoReposto = function (id, blob) {
  return _idbPut(id, blob).then(function () {
    if (memFiles[id]) { delete memFiles[id]; throw new Error(COPIA_SEM_ESPACO); }
    delete anexosTratados[id];
    if (!CW.user) return;
    delete repostos.recusados[id];
    guardarListaDosRepostos(listaDosRepostos().filter(function (x) { return x !== id; }).concat(id));
    try { localStorage.setItem(LS_NO_SERVIDOR + CW.user.id, JSON.stringify(anexosNoServidor().filter(function (x) { return x !== id; }))); } catch (e) {}
  });
};

/* Os anexos voltaram todos: envia os registos e, a seguir, os anexos
   (enviarRepostos). Com um envio a meio, o ciclo seguinte trata deles.
   Recebe: n — quantos voltaram.
   Devolve: o que se junta ao aviso de que voltaram: com sessão, o aparelho
   tem-nos antes de a conta os ter. */
anexosRepostos = function (n) {
  if (!CW.user) return '';
  repostos.avisoAte = Date.now() + AVISO_DOS_REPOSTOS;
  pushNow().then(enviarRepostos);
  return (n === 1 ? ' Segue' : ' Seguem') + ' para a tua conta enquanto a app estiver aberta e com internet.';
};

// O «Repor uma cópia» escolhe o ficheiro com um <input>, também na app para
// Android: o seletor da ponte (MainActivity.java:openFile) só mostra texto e lê
// tudo como texto, e um .zip chegava estragado. Sem a nuvem fica o de copias.js.
// Devolve: nada — o ficheiro escolhido vai para o copias-anexos.js:reporFicheiro.
var _driveOpen = driveOpen;
driveOpen = function () {
  var inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.zip,.json,.csv,application/zip,application/json,text/csv';
  inp.style.display = 'none';
  document.body.appendChild(inp);
  inp.onchange = function () {
    var f = inp.files && inp.files[0];
    inp.remove();
    if (f) reporFicheiro(f);
  };
  inp.click();
};

// A guarda de «só o dono apaga o imóvel» vive agora em web/app/imovel.js
// (delProp com souDono): o embrulho que aqui havia saiu, para não haver duas.
