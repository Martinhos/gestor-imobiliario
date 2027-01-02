/* Sessao, sincronizacao com o servidor e reconstrucao dos dados locais — e,
   no fim, os embrulhos que ligam a base a isto (save, render, go, goSet). */
'use strict';

// sessão {id,name,email} — a chave vive em app/dados.js. A sessão em si vive no
// cookie HttpOnly; um token só fica cá nos fluxos de teste (api, largarTokenAntigo)
var LS_USER = LS_SESSAO;
var LS_OWNER = 'gi_cloud_owner'; // id do utilizador dono da cache local
var LS_LIGACAO = 'gi_ligacao_url';   // + '_<id>': o URL da ligação permanente, por conta (chaveDaLigacao)
// 3 minutos entre leituras: com 90 segundos, uma app aberta o dia todo
// sozinha consumia uma fatia enorme do plano gratuito da base de dados.
var PULL_MS = 180000;
/* Sem ninguém a mexer na app, as leituras espaçam-se: um separador esquecido
   aberto numa conta grande gastava sozinho perto de um quinto das leituras
   diárias da base. [inativo há mais de, ler de]: 10 min → de 10 em 10 min;
   1 h → de 30 em 30 min. Ao voltar, o primeiro toque põe o ciclo de 30 s a
   ler logo (já passou mais do que o PULL_MS). */
var PULL_INATIVO = [[3600000, 1800000], [600000, 600000]];
// a última vez que alguém tocou, escreveu ou rolou a app (marcarAtividade)
var ultimaAtividade = Date.now();

// O CW.state de quem ainda não recebeu nenhum estado: as listas todas com forma, vazias.
// Devolve: um objeto novo com a forma do estado.
function estadoVazio() {
  return { connections: [], roles: [], collaborators: [], invites: [], people: [], fotos: {}, sharedGroups: [], shareLink: null, shareRequests: { incoming: [], outgoing: [] },
    sharedGroupRequests: { incoming: [], outgoing: [] } };
}

var CW = (window.CW = {});
CW.user = null;
CW.state = estadoVazio();
CW.cargos = {};    // por imóvel: {dono, nome, perms} — vem de cargosDoEstado (web/app/acessos.js)
CW.pessoas = {};   // por id de utilizador: {name, kind, roleName} — quem não é proprietário mas tem nome

try { CW.user = JSON.parse(localStorage.getItem(LS_USER) || 'null'); } catch (e) {}
/* O tecto da espera arma-se AQUI, e não no startSync: o startSync só corre
   depois de o GET /api/me responder (cloud/entrada.js), e um pedido pendurado
   nunca chegava a armá-lo — a app ficava calada sem limite sobre o que já
   sabia. Com sessão, o primeiro estado tem seis segundos; passados eles, o que
   está no aparelho é o que há, e diz-se — salvo quando não há cá nada e o
   estado ainda vem a caminho (tectoDaEspera). */
var estadoNoAr = null;      // a última leitura do estado pedida que não falhou
var tectoPassou = false, tectoTimer = null;
if (CW.user) armarEspera();

// Fora do wrapper Android, o browser já desconta a barra de estado — o
// palpite de 28px do fitInsets() (pensado para o WebView antigo em ecrã
// inteiro) criava um espaço a mais no topo. Travamo-lo e repomos o env().
if (!window.Android) {
  window.__nativeInsets = 1; // fitInsets() passa a não fazer nada
  var rs = document.documentElement.style;
  ['--inset-top', '--inset-bottom', '--inset-left', '--inset-right'].forEach(function (k) {
    rs.removeProperty(k); // volta ao env(safe-area-inset-*) puro do CSS
  });
}

/* O tema é uma preferência do aparelho, não da conta: sincronizá-lo fazia
   um telemóvel em modo escuro herdar o "claro" escolhido noutro sítio. */
var LS_THEME = 'gi_theme';
// Tema guardado neste aparelho; 'auto' se nada houver ou se o localStorage falhar.
// Devolve: o tema em texto (o guardado, ou 'auto' na falta dele).
function localTheme() {
  try { return localStorage.getItem(LS_THEME) || 'auto'; } catch (e) { return 'auto'; }
}
// Sobrepõe o tema do aparelho ao que estiver em db.settings e aplica-o.
// Devolve: nada — escreve db.settings.theme e chama applyTheme().
function applyLocalTheme() {
  db.settings.theme = localTheme();
  applyTheme();
}
var _setTheme = setTheme;
setTheme = function (t) {
  try { localStorage.setItem(LS_THEME, t); } catch (e) {}
  _setTheme(t);
};
applyLocalTheme();

/* O retrato do servidor: chave -> resumo do JSON do que já lá está (ou
   '__obsoleto__', para o push seguinte apagar). É a base da diferença que o
   pushNow envia e da fusão que o applyState faz. Guardava o JSON inteiro — o
   localStorage levava tudo duas vezes (110 % da base, medido com 5000
   movimentos), e quando a quota rebentava o retrato vinha vazio no arranque
   seguinte: subia tudo outra vez e as remoções deixavam de se propagar. Para
   saber se uma entidade mudou chega a igualdade, e para isso chega o resumo. */
var snap = {};
var snapKey = function () { return 'gi_cloud_snap_' + (CW.user ? CW.user.id : ''); };

/* As bases: a versão do servidor que este aparelho leu por último de cada
   casa e de cada registo, na forma local (a da exportação: strip). Uma casa
   pelo id dela; um registo pela chave do retrato ('r:<casa>:<kind>:<id>',
   'u:<kind>:<id>' — os ids nunca têm ':', por isso não se confundem). É o
   que cada envio diz ter lido (pushNow, op.base) e o terceiro termo da fusão
   ao ler (fundirCasaLocal, fundirRegistoLocal). Refazem-se a cada estado
   aplicado e mudam a cada envio aceite. Sem elas, uma cópia velha (o
   aparelho que não abria a app há dias, ou uma versão nova que normaliza de
   outra maneira) subia inteira e apagava o que outra conta tinha adicionado.
   No aparelho guardam-se as das casas e as dos registos por enviar
   (basesPorEnviar, saveBases): as outras são iguais ao registo local, e no
   arranque tiram-se dele (loadBases). Guardar todas era levar outra vez a
   base inteira duas vezes para o localStorage (ver o retrato, abaixo). */
var bases = {};
var basesPorEnviar = {};   // chave do retrato -> 1: os registos cuja base tem de ficar no aparelho
var baseKey = function (id) { return 'gi_cloud_base_' + (id || (CW.user ? CW.user.id : '')); };

/* O resumo de um texto: 53 bits de mistura (duas somas multiplicativas
   entrelaçadas) mais o comprimento, com um '#' à frente para se distinguir
   do JSON dos retratos antigos. Duas versões diferentes de uma entidade darem
   o mesmo resumo é da ordem de uma em 2^53.
   Recebe: s — o texto (o JSON de uma entidade, ou a resposta do estado).
   Devolve: o resumo, em texto curto ('#…:…'). */
function resumoDeTexto(s) {
  s = String(s);
  var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return '#' + ((h2 & 0x1fffff) >>> 0).toString(36) + (h1 >>> 0).toString(36) + ':' + s.length.toString(36);
}

// Carrega do aparelho o retrato do servidor. Um retrato de uma versão anterior
// (com o JSON inteiro de cada entidade) passa a resumos aqui mesmo: o resumo
// do JSON guardado é o mesmo que o do JSON atual, se nada mudou. As bases das
// casas vêm com ele (loadBases).
// Devolve: nada — preenche a variável snap ({} se nada houver ou a leitura falhar).
function loadSnap() {
  try { snap = JSON.parse(localStorage.getItem(snapKey()) || '{}') || {}; } catch (e) { snap = {}; }
  Object.keys(snap).forEach(function (k) {
    var v = snap[k];
    if (typeof v === 'string' && v !== '__obsoleto__' && v.charAt(0) !== '#') snap[k] = resumoDeTexto(v);
  });
  loadBases();
}

/* Carrega do aparelho as bases, cada uma pela normalização desta versão
   (normProp, normContract, normTx… — normalizarDaChave), a mesma por que
   passou o objeto local ao carregar: uma versão nova que acrescenta um campo
   acrescenta-o aos dois, e a diferença não conta como «mudei aqui». As dos
   registos guardadas são as dos que estavam por enviar (basesPorEnviar). Os
   outros registos que o retrato diz iguais ao do servidor têm por base o
   próprio objeto local: é a versão do servidor, já nesta forma. Um que
   difere do retrato sem base guardada (uma cópia de uma versão de antes das
   bases, ou que esta versão normaliza de outra maneira) fica sem base: não
   sobe antes do primeiro estado (pushNow), e ao ler os campos simples são os
   do servidor e as listas juntam-se (fundirRegistoLocal).
   Devolve: nada — preenche bases e basesPorEnviar ({} se nada houver ou a leitura falhar). */
function loadBases() {
  var lidas = {};
  try { lidas = JSON.parse(localStorage.getItem(baseKey()) || '{}') || {}; } catch (e) { lidas = {}; }
  bases = {}; basesPorEnviar = {};
  // uma base por migrar guardada (das definições, de um contrato) é de uma leitura antiga: espera pela próxima (pushNow)
  migracoesLidasEm = 0; migracoesPorLer = false;
  Object.keys(lidas).forEach(function (id) {
    try {
      if (!lidas[id] || typeof lidas[id] !== 'object') return;
      var b = baseNaFormaLocal(id, lidas[id]);
      if (!b) return;
      bases[id] = b;
      if (id.indexOf(':') > -1) basesPorEnviar[id] = 1;
    } catch (e) {}
  });
  if (!CW.user) return;
  var map = {};
  try { map = exportEntities(); } catch (e) { return; }
  Object.keys(map).forEach(function (k) {
    var id = chaveDaBase(k);
    if (bases[id] || !(k in snap)) return;
    if (snap[k] === resumoDeTexto(JSON.stringify(map[k].data))) bases[id] = map[k].data;
  });
}

/* Uma base guardada (ou o que o servidor manda), na forma local desta versão:
   pela normalização do tipo (normalizarDaChave) e sem as chaves de trabalho
   (strip; numa casa, também sem os donos e as quotas; nas definições, sem o
   tema, que é do aparelho, e sem as migrações que o servidor ainda não
   tinha: definicoesDaBase; num contrato, com as comunicações por migrar
   quando o servidor as tinha assim: contratoDaBase).
   Recebe: id — a chave da base (o id de uma casa, ou a chave do retrato de
   um registo); v — o objeto.
   Devolve: o objeto na forma local, ou null quando o tipo não se conhece. */
function baseNaFormaLocal(id, v) {
  if (id.indexOf(':') < 0) return stripHouse(normProp(v));
  if (parseKey(id).kind === 'settings') return definicoesDaBase(v);
  if (parseKey(id).kind === 'contract') return contratoDaBase(v);
  var n = normalizarDaChave(parseKey(id), v);
  return n ? strip(n) : null;
}

/* Um registo pela normalização desta versão, pelo tipo da chave — a mesma
   por que o rebuildDb passa o que o servidor manda.
   Recebe: pk — o resultado de parseKey (de um registo); v — o objeto.
   Devolve: um objeto novo normalizado, ou null para um tipo que não se conhece. */
function normalizarDaChave(pk, v) {
  if (pk.kind === 'settings') {
    var s = Object.assign({}, blank.settings, v);
    fillCats(s);
    if (!Array.isArray(s.tags)) s.tags = TAGS0.slice();
    return s;
  }
  var norm = { contract: normContract, tx: normTx, rec: normRec, visit: normVisit, tenant: normPerson,
    profile: normPerson, tpl: normTpl, group: normGroup }[pk.kind];
  return norm ? norm(v) : null;
}

/* As migrações das definições com marca (web/app/dados.js:fillCats): a marca e
   os campos que cada uma muda. Correm em cada leitura (rebuildDb,
   normalizarDaChave), mas a marca não sobe sozinha: a base da fusão a três
   era a forma local já migrada, igual ao que este aparelho tem, e por isso o
   envio nunca levava nem a marca nem os valores migrados (fusaoValor: igual
   à base, fica o do servidor). Sem a marca no servidor, a leitura seguinte
   migrava outra vez — a escolha de propósito de «Outros gastos» numa das
   chaves do mapa voltava a «a confirmar», e a subcategoria nova removida
   voltava. Ver definicoesDaBase. */
var MIGRACOES_DAS_DEFINICOES = [
  { marca: 'catsV', campos: ['cats', 'catsIn', 'catIds'] },
  { marca: 'irsMapaV', campos: ['irsMapa'] }
];

/* O valor de uma marca de migração: um número > 0, ou 0 (sem marca, ou lixo),
   como o fillCats a lê.
   Recebe: v — a marca guardada.
   Devolve: o número. */
function marcaDe(v) {
  return Number(v) > 0 ? Number(v) : 0;
}

/* As migrações das definições que umas definições ainda não têm e outras já:
   as de cru com a marca abaixo da de migradas.
   Recebe: cru — as definições como estão (do servidor, ou uma base);
   migradas — as mesmas depois do fillCats (ou o que este aparelho tem).
   Devolve: a lista das entradas de MIGRACOES_DAS_DEFINICOES em falta ([] se nenhuma). */
function definicoesAbaixo(cru, migradas) {
  cru = fusaoObjeto(cru) ? cru : {};
  migradas = fusaoObjeto(migradas) ? migradas : {};
  return MIGRACOES_DAS_DEFINICOES.filter(function (m) { return marcaDe(cru[m.marca]) < marcaDe(migradas[m.marca]); });
}

/* As definições na forma local, como a base de u:settings:main (sem as
   chaves de trabalho nem o tema, que é do aparelho). Quando o servidor ainda
   não tem uma das migrações (a marca abaixo da desta versão), a base fica
   com a marca dele e, nos campos que a migração mudou, com o valor de antes
   dela: o envio seguinte leva a marca e os valores migrados, uma vez
   (baseParcial vê-os mudados), e o servidor deixa de migrar. Os outros
   campos ficam normalizados, como sempre — uma diferença só de forma não
   sobe. Idempotente: a base que isto dá, guardada e lida outra vez
   (loadBases), dá a mesma.
   Recebe: v — as definições como o servidor as tem (ou uma base guardada).
   Devolve: um objeto novo. */
function definicoesDaBase(v) {
  var pk = { kind: 'settings' }, cru = fusaoObjeto(v) ? v : {};
  var limpa = function (s) { s = strip(s); delete s.theme; return s; };
  var mig = limpa(normalizarDaChave(pk, cru));
  var abaixo = definicoesAbaixo(cru, mig);
  if (!abaixo.length) return mig;
  // as mesmas definições sem migrar: com as marcas já no fim, o fillCats só normaliza
  var fixo = Object.assign({}, cru);
  MIGRACOES_DAS_DEFINICOES.forEach(function (m) { fixo[m.marca] = mig[m.marca]; });
  var sem = limpa(normalizarDaChave(pk, fixo));
  abaixo.forEach(function (m) {
    if (cru[m.marca] === undefined) delete mig[m.marca]; else mig[m.marca] = JSON.parse(JSON.stringify(cru[m.marca]));
    m.campos.forEach(function (c) {
      if (fusaoIguais(mig[c], sem[c])) return;
      if (sem[c] === undefined) delete mig[c]; else mig[c] = sem[c];
    });
  });
  return mig;
}

/* As definições de uma base como o fillCats as deixa (migradas), sem as
   chaves de trabalho nem o tema: é a base da fusão ao ler (fundirRegistoLocal).
   O que este aparelho tem e o que o servidor manda já vêm migrados; com a
   base por migrar (definicoesDaBase), a migração contava como «mudei aqui» e
   desfazia o que outro aparelho escolheu depois de migrar.
   Recebe: b — a base das definições.
   Devolve: um objeto novo. */
function definicoesMigradas(b) {
  var s = strip(normalizarDaChave({ kind: 'settings' }, fusaoObjeto(b) ? b : {}));
  delete s.theme;
  return s;
}

/* A migração das comunicações de um contrato (web/app/dados.js:
   migrarComunicacoes, a marca fisco.comunicacoesV) que o servidor ainda não
   tem: a marca do contrato como está (cru) abaixo da do mesmo depois do
   normContract (migrado). Como as das definições, corre em cada leitura e
   não sobe sozinha: a base da fusão era a forma local já migrada, e o envio
   nunca levava a marca nem as chaves novas — desmarcar ou mudar a data de
   uma comunicação migrada voltava atrás na leitura seguinte. Ver
   comunicacoesPorMigrar.
   Recebe: cru — o contrato como o servidor o tem (ou uma base); migrado — o
   mesmo pelo normContract (ou o que este aparelho tem).
   Devolve: true quando cru ainda não tem a migração que migrado tem. */
function contratoAbaixo(cru, migrado) {
  var f = function (c) { return fusaoObjeto(c) && fusaoObjeto(c.fisco) ? c.fisco : {}; };
  return marcaDe(f(cru).comunicacoesV) < marcaDe(f(migrado).comunicacoesV);
}

/* Um contrato na forma local com as comunicações como o servidor as tem,
   quando ele ainda não tem a migração (contratoAbaixo): fisco.comunicacoes
   pela normalização mas sem migrar, e fisco.comunicacoesV a dele (sem ela,
   se ele não a tem). É a base da fusão desse contrato: o retrato fica o da
   forma migrada, e por isso nada sobe enquanto o contrato não mudar — cada
   aparelho migra igual ao ler —, mas o primeiro envio dele (uma alteração
   qualquer, de quem tem permissão) vê o bloco fiscal mudado (baseParcial) e
   leva a migração com a marca, uma vez. As marcas das comunicações por
   confirmar (fisco.comunicacoesPorConfirmar, que a migração escreve junto
   com a marca) vão também como o servidor as tem: sem isso a base era igual
   ao que o aparelho tem nesse campo, a fusão ficava com o do servidor (nada)
   e a marca perdia-se no primeiro envio — e a comunicacoesV já não deixava
   migrar outra vez. Os outros campos ficam como estão.
   Recebe: forma — o contrato na forma local (migrado, sem as chaves de
   trabalho); cru — o mesmo contrato como o servidor o tem.
   Devolve: a própria forma quando o servidor já tem a migração; senão, uma
   cópia. */
function comunicacoesPorMigrar(forma, cru) {
  if (!fusaoObjeto(forma) || !fusaoObjeto(forma.fisco) || !contratoAbaixo(cru, forma)) return forma;
  var out = JSON.parse(JSON.stringify(forma));
  var fc = fusaoObjeto(cru) && fusaoObjeto(cru.fisco) ? cru.fisco : {};
  var nf = normFisco(fc);
  out.fisco.comunicacoes = nf.comunicacoes;
  if (fc.comunicacoesV === undefined) delete out.fisco.comunicacoesV;
  else out.fisco.comunicacoesV = JSON.parse(JSON.stringify(fc.comunicacoesV));
  if (fc.comunicacoesPorConfirmar === undefined || (nf || {}).comunicacoesPorConfirmar === undefined) delete out.fisco.comunicacoesPorConfirmar;
  else out.fisco.comunicacoesPorConfirmar = JSON.parse(JSON.stringify(nf.comunicacoesPorConfirmar));
  return out;
}

/* Um contrato como a base dele (sem as chaves de trabalho), pela
   normalização desta versão e com as comunicações por migrar quando ainda o
   estão (comunicacoesPorMigrar). Idempotente: a base que isto dá, guardada e
   lida outra vez (loadBases), dá a mesma.
   Recebe: v — o contrato como o servidor o tem (ou uma base guardada).
   Devolve: um objeto novo. */
function contratoDaBase(v) {
  var cru = fusaoObjeto(v) ? v : {};
  return comunicacoesPorMigrar(strip(normContract(cru)), cru);
}

/* A base de um contrato como o normContract a deixa (migrada), quando estava
   por migrar: é a base da fusão ao ler (fundirRegistoLocal). O que este
   aparelho tem e o que o servidor manda já vêm migrados; com a base por
   migrar, a migração contava como «mudei aqui» e desfazia o que outro
   aparelho escolheu depois de migrar.
   Recebe: b — a base do contrato.
   Devolve: b, ou um objeto novo migrado. */
function contratoMigrado(b) {
  if (!fusaoObjeto(b)) return b;
  var m = strip(normContract(b));
  return contratoAbaixo(b, m) ? m : b;
}

/* Uma base de um contrato com as comunicações por migrar
   (comunicacoesPorMigrar): guarda-se no aparelho (saveBases).
   Recebe: id — a chave da base; b — a base.
   Devolve: true ou false. */
function basePorMigrar(id, b) {
  if (id.indexOf(':') < 0 || !fusaoObjeto(b) || parseKey(id).kind !== 'contract') return false;
  return contratoAbaixo(b, strip(normContract(b)));
}

/* Quando o applyState deu uma base sem as migrações do servidor (às
   definições, definicoesDaBase; a um contrato, comunicacoesPorMigrar), em
   ms; 0 sem nenhuma, ou numa página nova. Essa base é o que o servidor
   tinha NESSA leitura: um envio muito depois (o aparelho ficou sem rede, ou
   a app fechou e voltou a abrir) podia levar a migração por cima de uma
   escolha feita entretanto noutro aparelho que já tinha migrado — e a fusão
   do servidor não distingue «outros» por migrar de «outros» escolhido, nem
   a comunicação por migrar da que outro aparelho desmarcou. Passado
   MIGRACOES_FRESCAS_MS, as definições e os contratos com a base por migrar
   esperam pela leitura seguinte, que refaz a base (pushNow). */
var migracoesLidasEm = 0;
var MIGRACOES_FRESCAS_MS = 60000;

/* As definições da conta como o servidor as tem, no estado (o u:settings:main
   de userRecords; o rebuildDb lê as mesmas).
   Recebe: st — o estado de GET /api/state.
   Devolve: o objeto, ou null quando o estado não as traz. */
function definicoesDoEstado(st) {
  var r = ((st && st.userRecords) || []).filter(function (x) { return x && x.kind === 'settings'; }).pop();
  return r && fusaoObjeto(r.data) ? r.data : null;
}
var migracoesPorLer = false;   // o pushNow deixou uma base por migrar à espera de uma leitura (syncCycle lê já)

/* A chave da base de uma entidade: o id da casa, ou a chave do retrato.
   Recebe: k — a chave do retrato ('h:…', 'r:…', 'u:…').
   Devolve: a chave em bases. */
function chaveDaBase(k) {
  return k.charAt(0) === 'h' && k.charAt(1) === ':' ? k.slice(2) : k;
}

// Guarda as bases no aparelho, como o saveSnap guarda o retrato (sem sessão
// não grava; uma recusa do localStorage diz-se uma vez): as das casas, as
// dos registos por enviar (basesPorEnviar) e as dos contratos por migrar
// (basePorMigrar). Sem a base de um registo, o envio seguinte dele é o de
// sem base: junta, não remove; a de um registo igual ao retrato tira-se do
// próprio registo ao carregar (loadBases) — num contrato por migrar, essa
// sairia migrada, e a alteração seguinte não levava a migração.
// Devolve: nada — grava bases no localStorage.
function saveBases() {
  if (!CW.user) return;
  var guardar = {};
  Object.keys(bases).forEach(function (id) {
    if (id.indexOf(':') < 0 || basesPorEnviar[id] || basePorMigrar(id, bases[id])) guardar[id] = bases[id];
  });
  try { localStorage.setItem(baseKey(), JSON.stringify(guardar)); } catch (e) {
    if (saveBases._avisado) return;
    saveBases._avisado = 1;
    rastoPoe('bases por gravar: ' + ((e && e.name) || 'erro'));
    try { if (typeof reportErr === 'function') reportErr('As bases da sincronização não couberam no aparelho', String((e && e.message) || e)); } catch (x) {}
  }
}
// Guarda o retrato no aparelho. Se o localStorage recusar, a sincronização
// continua (o retrato vive em memória até ao fecho), mas não se cala: vai uma
// vez para o rasto e para o relato de erro — sem retrato no arranque seguinte,
// sobe tudo outra vez e as remoções feitas entretanto não se propagam.
// Sem sessão (um 401 a meio de um envio acabou com ela) não grava: a chave
// seria a de ninguém.
// Devolve: nada — grava snap no localStorage.
function saveSnap() {
  if (!CW.user) return;
  try { localStorage.setItem(snapKey(), JSON.stringify(snap)); } catch (e) {
    if (saveSnap._avisado) return;
    saveSnap._avisado = 1;
    rastoPoe('retrato por gravar: ' + ((e && e.name) || 'erro'));
    try { if (typeof reportErr === 'function') reportErr('O retrato da sincronização não coube no aparelho', String((e && e.message) || e)); } catch (x) {}
  }
}

/* ---------------- API ---------------- */

/* Quanto se espera por cada chamada, em ms. Sem tecto, um pedido pendurado (o
   wifi do hotel com portal cativo: o TCP aceita e a resposta não chega)
   trancava o envio até se recarregar a app — o pushNow só larga o `pushing`
   quando a cadeia acaba, e o syncCycle espera por ele para ler. O estado e o
   envio são os pedidos maiores (uma conta com anos de movimentos são MB, num
   telemóvel em 3G): têm mais margem — o tecto existe para largar, não para
   apressar. */
var TEMPO_API = { estado: 45000, sync: 45000, captura: 90000, outros: 20000 };
/* O que o api() diz quando não há frase do servidor para mostrar: sem rede,
   sem resposta a tempo, e com uma resposta que não é da app (uma página de
   erro em HTML). Quem chama mostra a mensagem do erro tal como chega. A
   Ajuda só se aponta a quem tem sessão: no ecrã de entrada não há como lá
   chegar. */
var FRASES_API = {
  semRede: 'Sem ligação ao servidor. Tenta daqui a pouco.',
  semTempo: 'O servidor não respondeu a tempo. Tenta daqui a pouco.',
  semFrase: 'O servidor não está a responder. Tenta daqui a pouco.',
  ajuda: ' Se continuar, conta-nos em «Ajuda e sugestões».',
  // uma gravação não se repete à mão: quem a voltasse a fazer ficava com o registo em dobro
  envio: 'O servidor não está a responder. O que mudaste fica guardado neste aparelho e envia-se sozinho.'
};
/* O que ainda pode sair com a app trancada pela versão mínima
   (novidades.js:gateAtualizar): o relato de erro e o terminar sessão, que não
   escrevem dados. */
var LIVRES_DA_TRANCA = { '/api/reports': 1, '/api/auth/logout': 1 };

/* A versão desta app (o VERSAO do avisos.js), para o X-Versao de cada
   pedido. O avisos.js pode não ter carregado (index.html): aí é 0, e o
   pedido segue sem o cabeçalho, como o de uma versão de antes dele.
   Recebe: nada.
   Devolve: o número da versão, ou 0. */
function versaoDestaApp() {
  try { var v = Number(VERSAO); return isFinite(v) && v > 0 ? v : 0; } catch (e) { return 0; }
}

/* Tranca a app porque esta versão está abaixo da mínima: o servidor recusou
   uma escrita com 426 (worker/src/rotas/estado.js), ou o /versao.json lido ao
   voltar a rede o diz (versaoMinimaAoVoltar). É a mesma tranca do arranque
   (novidades.js:gateAtualizar): nada que escreva sai, o envio agendado
   desarma-se, e o ecrã de atualizar tapa a app. O que ficou por enviar fica
   no aparelho e sobe depois de atualizar.
   Recebe: minima — a versão mais antiga aceite (0 quando não se sabe).
   Devolve: nada. */
function trancarPelaVersao(minima) {
  CW.trancado = true;
  try { clearTimeout(pushTimer); pushTimer = null; } catch (e) {}
  try { if (typeof gateAtualizar === 'function') gateAtualizar(minima > 0 ? minima : versaoDestaApp() + 1); } catch (e) {}
}

/* Quando se perguntou pela última vez a versão mínima (versaoMinimaAoVoltar), em ms. */
var versaoVistaEm = 0;
/* Ao voltar a rede (e ao voltar à frente, no máximo de 10 em 10 minutos):
   lê o /versao.json e, abaixo da mínima, tranca (trancarPelaVersao). O
   CW.verificarVersao (novidades.js) só corria no arranque, e uma app aberta
   sem rede, ou dias em segundo plano, escrevia com o código velho quando a
   rede voltava. Só a mínima: a versão nova, que o arranque descarrega e
   recarrega sozinho, não se instala aqui — recarregar a meio de um
   formulário perdia o que estava escrito. Sem rede não faz nada.
   Recebe: espacar (opcional) — true para não perguntar outra vez antes de 10 minutos.
   Devolve: Promise que resolve quando acabar (nunca rejeita). */
function versaoMinimaAoVoltar(espacar) {
  if (CW.trancado || !versaoDestaApp()) return Promise.resolve();
  if (espacar && Date.now() - versaoVistaEm < 600000) return Promise.resolve();
  versaoVistaEm = Date.now();
  return Promise.resolve().then(function () { return fetch('/versao.json', { cache: 'no-store' }); })
    .then(function (r) { return r && r.ok ? r.json() : null; })
    .then(function (d) {
      var m = Number(d && d.minima);
      if (isFinite(m) && m > versaoDestaApp()) trancarPelaVersao(m);
    })
    .catch(function () { /* sem rede: fica como está */ });
}

/* Os pedidos do estado a caminho (os AbortController deles), para os cancelar
   antes de mudar de sessão. O servidor renova a sessão na resposta do estado
   (worker/src/auth.js:renovarSessao), e uma que chegasse depois da de uma
   entrada ou de uma palavra-passe nova punha o cookie antigo por cima do novo
   e deixava a pessoa de fora. Um cancelado rejeita com .cancelado, mesmo que o
   corpo já viesse a meio (lerCorpo daria um estado vazio), e quem o pediu não
   o toma por falta de rede (leituraFalhou). */
var estadosACaminho = [];
/* Se um pedido muda a sessão deste aparelho: entrar, sair, mudar a
   palavra-passe, terminar as outras sessões, apagar a conta e trocar de conta
   de teste.
   Recebe: method, path — o pedido.
   Devolve: true ou false. */
function mudaASessao(method, path) {
  return method !== 'GET' && (path.indexOf('/api/auth/') === 0 || path.indexOf('/api/teste/') === 0 ||
    path === '/api/me/password' || path === '/api/me/sessions' || path === '/api/me');
}

/* Chamada à API. A sessão vai no cookie HttpOnly que o servidor põe ao entrar
   (credentials: 'same-origin'), e o token não se guarda no aparelho: um script
   na página não o lê. O Bearer só segue quando há um token cá — os fluxos de
   teste (?entrar=, o seletor de contas de teste) e as sessões guardadas antes
   de o token sair das respostas (largarTokenAntigo) — e com ele o
   X-Rendorium-Token: 1, para o servidor de teste devolver o token novo quando
   roda a sessão (sessaoRodada). Cada pedido diz a versão da app no X-Versao
   (versaoDestaApp): o servidor recusa com 426 a escrita de uma versão abaixo
   da mínima (worker/src/rotas/estado.js), e a app tranca como no arranque
   (trancarPelaVersao). Serializa 'data' em JSON (um Blob, como a foto de
   perfil, vai tal e qual), tem tempo-limite
   (TEMPO_API), e com a app trancada recusa o que escreve. Um 401 de sessão
   encerra a sessão local (sessaoCaiu). Resposta não-ok rejeita com um Error
   cuja mensagem vem do servidor e com .status preenchido. Quem chama mostra
   essa mensagem tal e qual: sem rede, e quando a resposta não traz a frase do
   servidor (uma página de erro da Cloudflare), a frase é a daqui
   (FRASES_API), nunca a do browser nem o número do erro.
   Recebe: method — o verbo HTTP ('GET', 'POST', …); path — o caminho do pedido
   (ex.: '/api/state'); data (opcional) — corpo do pedido, serializado em JSON, ou um Blob;
   opcoes (opcional) — {headers: cabeçalhos a juntar; comSelo: true na leitura
   do estado, que devolve o selo (ETag) e o resumo da resposta e aceita um 304}.
   Devolve: Promise com o JSON da resposta ({} se o corpo não for JSON) — com
   comSelo, {estado, selo, resumo}, ou {naoMudou: true} num 304; rejeita com
   esse Error quando a resposta não é ok, e sem .status quando não há
   resposta (sem rede, ou o tempo acabou). */
function api(method, path, data, opcoes) {
  opcoes = opcoes || {};
  if (CW.trancado && method !== 'GET' && !LIVRES_DA_TRANCA[path]) {
    var tr = new Error('Esta versão da app tem de ser atualizada antes de guardar.');
    tr.trancado = true;
    return Promise.reject(tr);
  }
  var opts = { method: method, headers: {}, credentials: 'same-origin' };
  if (versaoDestaApp()) opts.headers['X-Versao'] = String(versaoDestaApp());
  if (CW.user && CW.user.token) {
    opts.headers['Authorization'] = 'Bearer ' + CW.user.token;
    opts.headers['X-Rendorium-Token'] = '1';
  }
  var extra = opcoes.headers || {};
  Object.keys(extra).forEach(function (k) { opts.headers[k] = extra[k]; });
  if (opcoes.comSelo) opts.cache = 'no-store';   // quem decide é o selo, não a cache HTTP do browser
  if (typeof Blob === 'function' && data instanceof Blob) {
    opts.headers['Content-Type'] = data.type || 'application/octet-stream';
    opts.body = data;
  } else if (data !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(data);
  }
  var ctl = typeof AbortController === 'function' ? new AbortController() : null;
  if (ctl) opts.signal = ctl.signal;
  if (mudaASessao(method, path)) estadosACaminho.splice(0).forEach(function (c) { c.cancelado = true; try { c.abort(); } catch (e) {} });
  var eEstado = !!ctl && method === 'GET' && path === '/api/state';
  if (eEstado) estadosACaminho.push(ctl);
  var ms = path === '/api/state' ? TEMPO_API.estado : path === '/api/sync' ? TEMPO_API.sync : path === '/api/tickets/capturas' ? TEMPO_API.captura : TEMPO_API.outros;
  var seCancelado = function () {
    if (!ctl || !ctl.cancelado) return;
    var c = new Error('O pedido foi cancelado: a sessão está a mudar.');
    c.cancelado = true;
    throw c;
  };
  var pedido = fetch(path, opts).catch(function () { seCancelado(); rastoPoe(method + ' ' + path + ' → sem rede'); throw new Error(FRASES_API.semRede); }).then(function (r) {
    rastoPoe(method + ' ' + path + ' → ' + r.status);
    // um 304 não traz corpo: não há nada para ler, e nada para aplicar
    if (r.status === 304 && opcoes.comSelo) return { naoMudou: true };
    return lerCorpo(r, opcoes.comSelo).then(function (lido) {
      seCancelado();
      var j = lido.json;
      if (r.status === 401 && CW.user && sessaoCaiu(method, path, j)) sessionLost();
      if (!r.ok) {
        var e = new Error(j.error || FRASES_API.semFrase + (CW.user ? FRASES_API.ajuda : '')); e.status = r.status;
        if (j.erro) e.erro = j.erro;
        // uma versão abaixo da mínima: o servidor não grava, e a app tranca já
        if (r.status === 426) trancarPelaVersao(Number(j.minima) || 0);
        /* passaram os 7 dias sem confirmar o email: o servidor só deixa o
           essencial (worker/src/api.js:portaoDoEmail), e a app abre o ecrã
           que o diz (cloud/entrada.js:emailPorConfirmar) */
        if (r.status === 403 && j.erro === 'email_por_confirmar' && CW.user && typeof emailPorConfirmar === 'function') {
          try { emailPorConfirmar(); } catch (x) {}
        }
        /* os Termos em vigor por aceitar: o servidor só deixa ler e o
           essencial (worker/src/api.js:portaoDosTermos, KAN-338), e a app
           abre o ecrã deles (cloud/ajuda.js:showTermsGate) */
        if (r.status === 403 && j.erro === 'termos_por_aceitar' && CW.user && typeof showTermsGate === 'function') {
          try { showTermsGate(); } catch (x) {}
        }
        throw e;
      }
      if (!opcoes.comSelo) return j;
      var selo = '';
      try { selo = (r.headers && typeof r.headers.get === 'function' && r.headers.get('ETag')) || ''; } catch (x) {}
      return { estado: j, selo: selo, resumo: lido.resumo };
    });
  });
  if (eEstado) {
    var acabou = function () { var i = estadosACaminho.indexOf(ctl); if (i >= 0) estadosACaminho.splice(i, 1); };
    pedido.then(acabou, acabou);
  }
  return comTempoLimite(pedido, ms, ctl, method + ' ' + path);
}

/* O corpo de uma resposta, decomposto. Na leitura do estado lê-se o texto,
   porque é dele que sai o resumo que diz se alguma coisa mudou desde o último
   estado aplicado; nas outras, o JSON direto.
   Recebe: r — a resposta do fetch; comResumo — verdadeiro para calcular o resumo.
   Devolve: Promise com {json, resumo} — json é {} quando o corpo não é JSON. */
function lerCorpo(r, comResumo) {
  if (comResumo && typeof r.text === 'function') {
    return r.text().then(function (t) {
      var j = null;
      try { j = JSON.parse(t); } catch (e) {}
      return { json: j || {}, resumo: t ? resumoDeTexto(t) : '' };
    }, function () { return { json: {}, resumo: '' }; });
  }
  return r.json().catch(function () { return {}; }).then(function (j) { return { json: j || {}, resumo: '' }; });
}

/* Se um 401 quer dizer que a sessão acabou. Nas rotas de entrada nunca (aí é
   «email ou palavra-passe errados»); na mudança de palavra-passe e no apagar
   da conta, só com a frase da sessão — a palavra-passe atual errada também é
   um 401 (rotas/conta.js), e pôr alguém fora com «a sessão expirou» por se
   ter enganado nela era falso e deixava-o sem saber se a conta se apagou.
   Recebe: method, path — o pedido; j — o corpo da resposta.
   Devolve: true se a sessão caiu. */
function sessaoCaiu(method, path, j) {
  if (path.indexOf('/api/auth/') === 0) return false;
  var comPalavraPasse = path === '/api/me/password' || (method === 'DELETE' && path === '/api/me');
  return !comPalavraPasse || /^Sessão inválida/.test(String((j && j.error) || ''));
}

/* Dá um tecto a um pedido: passado o tempo, aborta o fetch (onde o browser
   sabe) e rejeita com um erro sem .status — que quem chama trata como falta
   de rede, porque para a pessoa é o que é. O temporizador sai assim que o
   pedido acaba.
   Recebe: pedido — a Promise do pedido; ms — o tecto; ctl — o AbortController
   (ou null); onde — 'MÉTODO caminho', para o rasto.
   Devolve: Promise que acaba como o pedido, ou rejeita no tecto. */
function comTempoLimite(pedido, ms, ctl, onde) {
  return new Promise(function (ok, falha) {
    var t = setTimeout(function () {
      rastoPoe(onde + ' → sem resposta');
      try { if (ctl) ctl.abort(); } catch (e) {}
      var e = new Error(FRASES_API.semTempo);
      e.semResposta = true;
      falha(e);
    }, ms);
    pedido.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); falha(e); });
  });
}

// O rasto do que a pessoa andava a fazer: as últimas chamadas à API e
// mudanças de ecrã, num anel de 10 entradas em memória. Vai no relato de
// cada erro — «rebentou em Movimentos» diz pouco; «depois de POST /api/sync
// → 500» diz onde procurar. Os segredos saem antes: um token (64
// hexadecimais — ligação de partilha, convite, entrada) no caminho fica
// mascarado. O relato fica na base e é anunciado no canal da equipa; a
// ligação permanente é justamente o que a app não volta a mostrar, e o
// servidor já a mascara nos relatos dele.
// Recebe: s — a entrada a registar (texto; corta-se a 80 caracteres).
// Devolve: nada — acrescenta ao anel CW._rasto.
function rastoPoe(s) {
  try {
    CW._rasto = CW._rasto || [];
    CW._rasto.push(String(s).replace(/[A-Fa-f0-9]{32,}/g, '…').slice(0, 80));
    if (CW._rasto.length > 10) CW._rasto.shift();
  } catch (e) {}
}

/* ---------------- sessão ---------------- */

// Grava a sessão (CW.user) no aparelho; sem sessão não faz nada.
// Devolve: nada — escreve LS_USER (e engole a recusa do localStorage).
function guardarSessao() {
  try { if (CW.user) localStorage.setItem(LS_USER, JSON.stringify(CW.user)); } catch (e) {}
}

// A chave do URL da ligação permanente de uma conta — por utilizador, como o
// retrato: num aparelho partilhado, a ligação de uma conta não pode ser a que
// a conta seguinte copia (colaboradores.js:ligacaoCopiar).
// Recebe: id (opcional) — o id da conta; sem ele, o da sessão.
// Devolve: a chave (texto).
function chaveDaLigacao(id) {
  return LS_LIGACAO + '_' + (id || (CW.user ? CW.user.id : ''));
}

/* O único ritual de saída: expirar, «Não sou eu», terminar sessão, recusar
   os termos e apagar a conta passam todos por aqui. Eram cinco listas de
   limpeza diferentes, e cada chave nova tinha de ser lembrada em cinco sítios
   — já faltava em dois (a ligação de partilha, os planeados perguntados).
   Sai sempre: a sessão, a página guardada, os planeados já perguntados, a
   ligação desta conta, o rasto, o estado em memória, os serviços desligados
   (eram desta conta), a faixa ou o ecrã do email por confirmar
   (cloud/entrada.js:largarEmailPorConfirmar) e o selo da nuvem (sem sessão não há ligação de que
   falar; cloud/entrada.js:setSyncBadge). Sem apagarDados, a base local e o retrato ficam
   (docs/design.md, «A app não afirma nem decide antes de saber»): quem diz que o aparelho é seu
   (cloud/partilha.js:CW.logout) encontra o que deixou quando volta a entrar, e o finishLogin
   larga-os quando entra outra conta. Com apagarDados (quem sai diz que o aparelho não é seu, ou
   a conta deixou de existir) saem também os dados da conta deste aparelho (apagarDadosDoAparelho):
   a base, o dono dela, o retrato, as bases, as tarefas por enviar (app/tarefas.js:tfRascChave),
   as outras chaves desta conta e os anexos guardados. Quem pede apagar com alguma coisa por enviar
   tem de o ter visto antes (porEnviarAoSair): o que aqui sai não volta.
   Recebe: o (opcional) — {avisarServidor: chamar o logout, que apaga o
   cookie; apagarDados: ver acima; outraPessoa: quem sai não é a pessoa da
   conta (entrada.js:naoSouEu), e o email dela não fica na entrada; mensagem:
   o que o ecrã de entrada diz}.
   Devolve: nada — limpa a sessão e mostra o ecrã de entrada. */
function encerrarSessao(o) {
  o = o || {};
  // na vista só de leitura da equipa, sair é sair da vista (app/leitura.js), sem apagar nada
  if (window.CW_LEITURA) { window.CW_LEITURA.sair(); return; }
  if (o.avisarServidor && CW.user) api('POST', '/api/auth/logout').catch(function () {});
  clearTimeout(pushTimer);
  pushTimer = null;
  // 'gi_est_asked' é o LS_ASKED de painel.js (os planeados por que já se perguntou)
  var chaves = [LS_USER, LS_PAGE, 'gi_est_asked', chaveDaLigacao()];
  // os dados da conta saem antes da sessão: as chaves dela levam o id dela
  if (o.apagarDados) apagarDadosDoAparelho(CW.user ? CW.user.id : '');
  chaves.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
  // a página onde se estava vive no sessionStorage (rememberPage)
  try { sessionStorage.removeItem(LS_PAGE); } catch (e) {}
  // o email fica escrito na entrada (entrada.js:showAuth), só em memória; não fica
  // quando os dados saem do aparelho, nem quando quem sai não é a pessoa da conta
  CW._emailDaEntrada = CW.user && !o.apagarDados && !o.outraPessoa ? CW.user.email || '' : '';
  CW.user = null;
  CW.tickets = null; CW._ticketsFalhou = false;
  CW._rasto = [];
  CW.state = estadoVazio(); CW.cargos = {}; CW.pessoas = {}; CW._pulled = 0;
  if (typeof CW.arrumarFotos === 'function') CW.arrumarFotos();   // as fotos de perfil eram desta conta
  if (typeof CW.arrumarCapturas === 'function') CW.arrumarCapturas();   // e as capturas dos pedidos dela
  seloAplicado = ''; resumoAplicado = '';
  // sem sessão a nuvem não diz nada; a próxima entrada volta a começar «A ligar»
  semLigacao = false; porLigar = true; porAceitar = 0;
  try { setSyncBadge(''); } catch (e) {}
  // e a faixa ou o ecrã do email por confirmar eram desta conta
  try { if (typeof largarEmailPorConfirmar === 'function') largarEmailPorConfirmar(); } catch (e) {}
  try { definirServicosDesligados([]); } catch (e) {}
  try { closeAllModals(); } catch (e) {}
  // a próxima entrada começa na visão geral, não onde se saiu
  tab = 'dashboard'; setPage = '';
  try { buildNav(); render(); } catch (e) {}
  CW.showAuthMode = 'login';
  showAuth(o.mensagem);
}

/* Os dados de uma conta saem deste aparelho: a base (em branco, como num
   aparelho novo, e as cópias de versões antigas dela, app/dados.js:OLDS), o
   dono dela, o retrato, as bases da sincronização e, em memória, o mesmo. E
   todas as chaves desta conta, pelo nome: as que acabam em «:<id>» ou
   «_<id>» (as tarefas por enviar, a ligação do calendário, as ligações dos
   grupos, os cartões fechados), para uma chave nova não ficar esquecida. E os
   anexos guardados neste aparelho (app/anexos.js:idb, a base 'gi_files'): os
   documentos dos inquilinos também são dados deles; os da conta continuam no
   servidor e voltam quando fazem falta. As preferências do aparelho (o tema,
   as dobras) ficam: não são da conta.
   Recebe: id — o id da conta que sai ('' sem sessão: sai só o que não tem nome).
   Devolve: nada. */
function apagarDadosDoAparelho(id) {
  var chaves = [LS_OWNER, snapKey(), baseKey(id)];
  try { if (typeof OLDS !== 'undefined') chaves = chaves.concat(OLDS); } catch (e) {}
  if (id) {
    // 'gi_tf_rascunhos:<conta>' é o LS_TF_RASCUNHOS de tarefas.js (as tarefas por enviar desta conta)
    chaves.push('gi_tf_rascunhos:' + id);
    var fim = [':' + id, '_' + id];
    try {
      for (var i = 0; i < (localStorage.length || 0); i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('gi_') === 0 && fim.some(function (f) { return k.slice(-f.length) === f; })) chaves.push(k);
      }
    } catch (e) {}
  }
  chaves.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
  db = JSON.parse(JSON.stringify(blank));
  rawSet(KEY, JSON.stringify(db));
  snap = {}; bases = {}; basesPorEnviar = {};
  try { if (typeof memFiles === 'object') Object.keys(memFiles).forEach(function (k) { delete memFiles[k]; }); } catch (e) {}
  try {
    if (typeof idb === 'function') {
      idb().then(function (d) { d.transaction('files', 'readwrite').objectStore('files').clear(); }).catch(function () {});
    }
  } catch (e) {}
}

/* O que se perde se os dados desta conta saírem agora do aparelho: as
   alterações que o servidor ainda não tem (pendentesLocais, o critério da
   faixa sem ligação: cloud/entrada.js:alteracoesPorEnviar), as listas de
   tarefas com alterações por guardar deste aparelho (app/tarefas.js:tfRascChave:
   só sobem quando se guardam na janela delas), os anexos a meio de subir
   (cloud/anexos.js:subirAnexo) e os que voltaram de uma cópia e ainda não
   chegaram à conta (cloud/anexos.js:repostosPorEnviar). É a conta da pergunta do «Terminar sessão»
   (cloud/partilha.js:CW.logout), feita na hora.
   Recebe: nada (lê a sessão, a base e o aparelho).
   Devolve: {alteracoes, tarefas, anexos, total} — números; tudo a 0 sem sessão. */
function porEnviarAoSair() {
  var r = { alteracoes: 0, tarefas: 0, anexos: 0, total: 0 };
  if (!CW.user) return r;
  try { r.alteracoes = pendentesLocais(CW.state || {}, null).n || 0; } catch (e) {}
  try {
    var t = JSON.parse(localStorage.getItem('gi_tf_rascunhos:' + CW.user.id) || '{}');
    if (t && typeof t === 'object' && !Array.isArray(t)) r.tarefas = Object.keys(t).length;
  } catch (e) {}
  // um anexo de uma cópia pode estar na lista dos repostos e já a subir: conta uma vez
  try { r.anexos = new Set(Object.keys(subindo).concat(repostosPorEnviar())).size; } catch (e) {}
  r.total = r.alteracoes + r.tarefas + r.anexos;
  return r;
}

// quanto tempo (ms) o «Terminar sessão» espera pelo envio do que falta, antes de dizer o que ficou
var ESPERA_ENVIO_AO_SAIR = 15000;

/* Envia já o que está por enviar, e espera que acabe (até
   ESPERA_ENVIO_AO_SAIR): quem vai apagar os dados deste aparelho perde o que
   a conta ainda não tem, por isso tenta-se primeiro. Um envio a meio acaba
   antes; o envio agendado parte já; e os anexos que o envio pôs a subir
   (subirPendentes), ou que voltaram de uma cópia (enviarRepostos), também se
   esperam. Sem rede, o envio falha depressa e a
   conta diz o que ficou.
   Recebe: nada.
   Devolve: Promise com o que ainda fica por enviar (porEnviarAoSair); nunca rejeita. */
function enviarAntesDeSair() {
  var ate = Date.now() + ESPERA_ENVIO_AO_SAIR;
  var espera = function (falta) {
    return new Promise(function (ok) {
      var olha = function () {
        if (!falta() || Date.now() > ate) return ok();
        setTimeout(olha, 150);
      };
      olha();
    });
  };
  var aEnviar = function () { return pushing; };
  var aSubir = function () { return porEnviarAoSair().anexos > 0; };
  if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
  return espera(aEnviar)
    .then(function () { return porEnviarAoSair().alteracoes ? pushNow() : null; })
    .then(function () { return espera(aEnviar); })
    .then(function () { enviarRepostos(); return espera(aSubir); })
    .then(function () { return porEnviarAoSair(); }, function () { return porEnviarAoSair(); });
}

// Deita fora a sessão local e volta ao ecrã de entrada, com aviso de expiração.
// Devolve: nada — o encerrarSessao limpa e mostra o ecrã de entrada.
function sessionLost() {
  // na vista só de leitura da equipa, a sessão que cai é a vista: o ecrã dela diz que acabou
  if (window.CW_LEITURA) { window.CW_LEITURA.acabou(); return; }
  encerrarSessao({ mensagem: 'A sessão expirou — inicia sessão de novo.' });
}

/* Depois de o servidor rodar a sessão (palavra-passe nova, terminar as
   outras sessões), o cookie já traz a nova. Um token no aparelho só se mantém
   se a sessão era de token e o servidor devolveu o novo (fora de produção,
   pedido com o X-Rendorium-Token); senão sai — o antigo deixou de valer e, com
   o Bearer à frente do cookie no servidor, punha a pessoa fora.
   Recebe: r — a resposta do servidor ({ok, token?}).
   Devolve: nada — acerta CW.user e grava-o. */
function sessaoRodada(r) {
  if (!CW.user) return;
  if (CW.user.token && r && r.token) CW.user.token = r.token;
  else delete CW.user.token;
  guardarSessao();
}

/* As sessões guardadas antes de o token sair das respostas trazem-no no
   aparelho, legível por qualquer script da página. No arranque pergunta-se
   ao servidor, só com o cookie, quem somos: se o cookie é da mesma conta, o
   token sai e a sessão passa a viver dele. Se não for (o seletor de contas de
   teste troca a sessão sem trocar o cookie) ou se não houver resposta, fica.
   Devolve: Promise com true quando o token saiu (nunca rejeita). */
function largarTokenAntigo() {
  if (!CW.user || !CW.user.token) return Promise.resolve(false);
  var id = CW.user.id;
  return fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (u) {
      if (!u || u.id !== id || !CW.user || CW.user.id !== id) return false;
      delete CW.user.token;
      guardarSessao();
      return true;
    })
    .catch(function () { return false; });
}

/* ---------------- exportação: db -> entidades do servidor ------------- */

// Cópia profunda sem as chaves de trabalho (as que começam por '_'):
// é esta a forma que segue para o servidor.
// Recebe: o — o objeto a limpar (tem de ser serializável em JSON).
// Devolve: cópia profunda do objeto, sem as chaves que começam por '_'.
function strip(o) {
  var c = JSON.parse(JSON.stringify(o));
  Object.keys(c).forEach(function (k) { if (k.charAt(0) === '_') delete c[k]; });
  return c;
}

// As quotas são geridas pelo servidor (propostas com confirmação): a casa
// exportada nunca as leva, para um cliente desatualizado não as reverter.
// Recebe: p — o imóvel (um objeto de db.properties).
// Devolve: cópia limpa (via strip) e ainda sem ownerIds nem ownerShares.
function stripHouse(p) {
  var c = strip(p);
  delete c.ownerIds;
  delete c.ownerShares;
  return c;
}

/* Um imóvel que é meu de raiz (criei-o eu): nem partilhado por outro nem de
   colaboração. É o critério de quem gere partilha, colaboradores, quotas e
   apagar — a decisão pura (souCriador) vive em web/app/acessos.js, que o
   index.html carrega sempre antes desta camada.
   Recebe: p — o imóvel (objeto de db.properties; aguenta null).
   Devolve: true se o imóvel é meu de raiz; false caso contrário. */
function cwMinha(p) {
  if (!p || p._sharedFrom || p._cargo) return false;
  return !!souCriador(p.id);
}

/* Se este utilizador pode enviar esta entidade ao servidor. Nos imóveis
   próprios ou em compropriedade, tudo; nos de colaboração, a ficha do imóvel
   só com house.edit e os registos só dos tipos cujo cargo dá «.add» (pode e
   KIND_PERM, de web/app/acessos.js) — o servidor recusava na mesma, mas
   poupa-se o pedido. Um tipo sem família de permissões nunca sobe dali.
   Recebe: houseId — o id do imóvel; kind (opcional) — o tipo do registo
   ('contract', 'tx', …); sem ele avalia-se a ficha do imóvel.
   Devolve: true se pode subir; false se não. */
function podeExportar(houseId, kind) {
  var p = (db.properties || []).find(function (x) { return x.id === houseId; });
  if (!p || !p._cargo) return true;
  if (!kind) return !!pode(houseId, 'house.edit');
  var fam = KIND_PERM[kind];
  return !!fam && !!pode(houseId, fam + '.add');
}

/* O que falta no aparelho, num imóvel partilhado, foi apagado aqui? Só se o
   imóvel cá está e o cargo deixa gravar este tipo de registo: sem ele, a pessoa
   deixou de ter acesso, ou o cargo encolheu, e nada se apaga. Contava a ficha
   que ia no envio, e sem «Editar a ficha» ela nunca vai: o que essa pessoa
   apagava ficava no servidor e voltava (KAN-597).
   Recebe: pk — a chave lida (parseKey), de um imóvel.
   Devolve: true quando se pode dizer ao servidor que foi apagado. */
function podeDizerApagado(pk) {
  return (db.properties || []).some(function (p) { return p.id === pk.houseId; })
    && podeExportar(pk.houseId, pk.scope === 'house' ? undefined : pk.kind);
}

/* O imóvel a que uma ficha de inquilino está presa: o campo houseId, que a
   app grava na ficha (criada a partir de uma visita, ou num imóvel de
   colaboração), ou a marca _houseId que o servidor põe ao vir de um registo
   de casa. Uma ficha só minha não tem nenhum dos dois.
   Recebe: t — a ficha do inquilino (aguenta null).
   Devolve: o id do imóvel (texto), ou '' quando a ficha não está presa a nenhum. */
function casaDaFicha(t) {
  return (t && (t.houseId || t._houseId)) || '';
}

/* Mapa completo do que este utilizador deve ter no servidor.
   chave -> {scope, houseId?, kind?, id?, data}
   Uma ficha de inquilino tem uma chave só. Presa a um imóvel (casaDaFicha, ou
   ligada por contrato) é um registo desse imóvel — r:<casa>:tenant:<id> — e é
   assim que a ficha que um colaborador com tenant.add cria («Converter em
   inquilino») chega ao dono, e as correções dele também. Sem imóvel, ou presa
   a um que já não está em db.properties (apagado — a ficha fica), é minha:
   u:tenant. Subia também como u:tenant quando presa a um imóvel meu, para não
   se perder ao apagar o imóvel; mas a cópia ganhava ao registo da casa no
   rebuildDb — o dono via sempre a versão velha do que o colaborador corrigia,
   e o que o colaborador apagava voltava a subir. Apagar o imóvel já a passa a
   u:tenant pela regra do imóvel que não existe.
   Devolve: esse mapa (objeto), montado a partir do db local já limpo por strip. */
function exportEntities() {
  var map = {};
  var owners = db.owners || [], tenants = db.tenants || [];
  var emImovel = {};   // as fichas que já sobem como registo de um imóvel
  (db.properties || []).forEach(function (p) {
    // num imóvel de colaboração só sobe o que o cargo deixa (podeExportar)
    if (podeExportar(p.id)) map['h:' + p.id] = { scope: 'house', houseId: p.id, data: stripHouse(p) };
    var persons = {};
    (db.contracts || []).forEach(function (c) {
      if (c.propertyId !== p.id) return;
      if (podeExportar(p.id, 'contract')) map['r:' + p.id + ':contract:' + c.id] = { scope: 'record', houseId: p.id, kind: 'contract', id: c.id, data: strip(c) };
      (c.tenantIds || []).forEach(function (tid) {
        var t = tenants.find(function (x) { return x.id === tid; });
        if (t) persons['tenant:' + tid] = t;
      });
    });
    // as fichas presas a este imóvel, mesmo sem contrato (podeExportar decide abaixo)
    tenants.forEach(function (t) {
      if (casaDaFicha(t) === p.id) persons['tenant:' + t.id] = t;
    });
    (db.transactions || []).forEach(function (t) {
      if (t.propertyId !== p.id || !podeExportar(p.id, 'tx')) return;
      map['r:' + p.id + ':tx:' + t.id] = { scope: 'record', houseId: p.id, kind: 'tx', id: t.id, data: strip(t) };
    });
    (db.recurring || []).forEach(function (r) {
      if (!(r.tx && r.tx.propertyId === p.id) || !podeExportar(p.id, 'rec')) return;
      map['r:' + p.id + ':rec:' + r.id] = { scope: 'record', houseId: p.id, kind: 'rec', id: r.id, data: strip(r) };
    });
    (db.visits || []).forEach(function (v) {
      if (v.propertyId !== p.id || !podeExportar(p.id, 'visit')) return;
      map['r:' + p.id + ':visit:' + v.id] = { scope: 'record', houseId: p.id, kind: 'visit', id: v.id, data: strip(v) };
    });
    Object.keys(persons).forEach(function (k) {
      var kind = k.split(':')[0], id = k.split(':')[1];
      if (!podeExportar(p.id, kind)) return;
      map['r:' + p.id + ':' + kind + ':' + id] = { scope: 'record', houseId: p.id, kind: kind, id: id, data: strip(persons[k]) };
      emImovel[id] = 1;
    });
  });
  (db.transactions || []).forEach(function (t) {
    if (t.propertyId) return;
    map['u:tx:' + t.id] = { scope: 'user', kind: 'tx', id: t.id, data: strip(t) };
  });
  (db.recurring || []).forEach(function (r) {
    if (r.tx && r.tx.propertyId) return;
    map['u:rec:' + r.id] = { scope: 'user', kind: 'rec', id: r.id, data: strip(r) };
  });
  (db.templates || []).forEach(function (x) { map['u:tpl:' + x.id] = { scope: 'user', kind: 'tpl', id: x.id, data: strip(x) }; });
  // um grupo partilhado vive no servidor nas tabelas dele (cloud/grupos.js),
  // nunca como registo meu: subi-lo como u:group era duplicá-lo — e o
  // u:group antigo de um grupo que se partilhou sai por diferença (applyState)
  (db.groups || []).forEach(function (x) {
    if (x._partilhado) return;
    map['u:group:' + x.id] = { scope: 'user', kind: 'group', id: x.id, data: strip(x) };
  });
  // os "proprietários" são os utilizadores: só o meu perfil é exportado
  var meOwner = CW.user && owners.find(function (o) { return o.id === CW.user.id; });
  if (meOwner) map['u:profile:main'] = { scope: 'user', kind: 'profile', id: 'main', data: strip(meOwner) };
  // as fichas minhas sobem como registo de utilizador — as que já subiram
  // como registo de um imóvel não (uma ficha, uma chave), nem as presas a um
  // imóvel de colaboração cujo cargo não as deixa subir: não são minhas. Uma
  // presa a um imóvel que já não está em db.properties (apagado) sobe aqui
  tenants.forEach(function (t) {
    if (t._sharedFrom || emImovel[t.id]) return;
    var h = casaDaFicha(t);
    if (h && !souDono(h) && prop(h)) return;
    map['u:tenant:' + t.id] = { scope: 'user', kind: 'tenant', id: t.id, data: strip(t) };
  });
  var st = strip(db.settings);
  delete st.theme;   // preferência do aparelho: fica de fora da sincronização
  map['u:settings:main'] = { scope: 'user', kind: 'settings', id: 'main', data: st };
  /* um serviço desligado nesta conta congela as chaves dele: nem sobem (o
     servidor recusava-as) nem se apagam (o pushNow salta-as também) — o
     estado do servidor manda, e volta a trazê-las quando o serviço religar */
  Object.keys(map).forEach(function (k) { if (chaveCongelada(map[k])) delete map[k]; });
  return map;
}

/* Uma entidade (ou uma chave do retrato, decomposta) de um serviço desligado
   nesta conta? Sem os Imóveis, as casas e os registos delas todos; senão, os
   kinds do serviço (web/app/servicos.js:kindDesligado).
   Recebe: e — {scope, kind} (uma entrada do mapa ou o resultado de parseKey).
   Devolve: true se está congelada, false se pode seguir. */
function chaveCongelada(e) {
  if (typeof kindDesligado !== 'function' || !e) return false;
  if (e.scope === 'house') return !servicoLigado('properties');
  if (e.scope === 'record') return !servicoLigado('properties') || kindDesligado(e.kind, 'record');
  return kindDesligado(e.kind, 'user');
}

// Decompõe uma chave do retrato ('h:...', 'r:...', 'u:...') em {scope, houseId?,
// kind?, id?} — o inverso das chaves que exportEntities() constrói.
// Recebe: k — a chave em texto ('h:casa', 'r:casa:tipo:id' ou 'u:tipo:id').
// Devolve: objeto {scope, houseId?, kind?, id?} com as partes da chave.
function parseKey(k) {
  var p = k.split(':');
  if (p[0] === 'h') return { scope: 'house', houseId: p[1] };
  if (p[0] === 'r') return { scope: 'record', houseId: p[1], kind: p[2], id: p.slice(3).join(':') };
  return { scope: 'user', kind: p[1], id: p.slice(2).join(':') };
}

/* ---------------- push ---------------- */

var pushing = false, pushAgain = false, pushTimer = null;
/* O selo (ETag) e o resumo do último estado aplicado nesta página. Dizem
   «o servidor está como estava quando o apliquei» — e deixam de o dizer
   assim que se envia alguma coisa, ou quando a sessão muda: aí a leitura
   seguinte é inteira. Não se guardam no aparelho: o CW.state (cargos,
   ligações, pedidos) só vive em memória, e a primeira leitura da página tem
   de o trazer. */
var seloAplicado = '', resumoAplicado = '';
/* As mudanças que uma ação fez no servidor sem passar pelo envio (pushNow):
   as dos grupos partilhados, dos colaboradores, das contas ligadas, das
   quotas e do controlo (aposAcao). Quantas foram nesta página, e
   a leitura que a última pediu (lerDepoisDaAcao). Uma leitura que saiu antes
   de uma delas traz o estado de antes, e não se aplica (pullNow). */
var mudancasDiretas = 0, leituraDaAcao = null;
var semLigacao = false;   // a última conversa com o servidor falhou por falta de rede
var porLigar = true;      // nesta sessão ainda nenhuma conversa com o servidor acabou
var ultimaTentativa = 0;  // quando começou a última tentativa de ligar (tentarLigar), em ms
var porAceitar = 0;       // quantas alterações o servidor não aceitou no último envio e seguem sozinhas (recusaPassageira)

/* Uma conversa com o servidor vai começar. Se a última falhou por falta de
   rede (semLigacao), ou se ainda nenhuma acabou nesta sessão (porLigar), é
   uma tentativa de ligar: o selo passa a «A ligar ao servidor…» — laranja,
   com o relógio — e fica até ela acabar, em 'ok' (ligou) ou em 'off'
   (caiuALigacao). Com a ligação de pé não mexe no selo: quem chama diz o seu
   (o 'pend' do envio, o 'recusa' do que ficou por aceitar).
   Recebe: nada.
   Devolve: true se é uma tentativa de ligar (e o selo ficou em 'liga'). */
function tentarLigar() {
  if (!semLigacao && !porLigar) return false;
  ultimaTentativa = Date.now();
  setSyncBadge('liga');
  return true;
}

/* O servidor respondeu — com dados, com um 304 ou com uma recusa (um 429,
   um 5xx): a ligação está de pé. O selo di-lo quem chama.
   Recebe: nada.
   Devolve: true se isto acabou uma tentativa de ligar (estava sem ligação ou
   por ligar), para quem chama saber se o selo tem de sair do 'liga'. */
function ligou() {
  var era = semLigacao || porLigar;
  semLigacao = false; porLigar = false;
  return era;
}

/* A conversa falhou sem resposta: sem rede, ou sem resposta a tempo
   (comTempoLimite). O selo fica vermelho, com a cruz, até à tentativa
   seguinte (o ciclo de 30 s, o voltar online ou à frente, o próximo envio).
   Sem sessão — ela acabou entretanto —, o selo não volta.
   Recebe: nada.
   Devolve: nada. */
function caiuALigacao() {
  semLigacao = true; porLigar = false;
  if (CW.user) setSyncBadge('off');
}

/* Uma recusa que passa sozinha: o servidor em baixo (5xx), gravações a mais
   (429) ou o imóvel a mudar ao mesmo tempo (409). O ciclo volta a enviar e
   acaba por entrar. As outras (sem permissão, um pedido inválido) não passam
   por esperar, e a faixa não o promete.
   Recebe: status — o código da resposta, ou o de uma operação do envio.
   Devolve: true/false. */
function recusaPassageira(status) {
  return status === 409 || status === 429 || status >= 500;
}

/* O selo de quando o servidor respondeu a uma leitura: «Guardado», salvo se o
   último envio ficou por aceitar. Sem isto a leitura a seguir ao envio
   recusado apagava a faixa que o dizia, e ela piscava a cada ciclo.
   Devolve: nada. */
function seloDaLeitura() {
  setSyncBadge(porAceitar ? 'recusa' : 'ok', porAceitar);
}

// Agenda um envio daqui a 1,2s, juntando alterações seguidas num só push.
// Com a app trancada pela versão mínima, ou na vista só de leitura da equipa
// (app/leitura.js), não arma nada.
// Devolve: nada — (re)arma o temporizador que chama pushNow.
function schedulePush() {
  if (!CW.user || CW.trancado || window.CW_LEITURA) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(function () { pushTimer = null; pushNow(); }, 1200);
}

// Manda já o envio que estava agendado — a app vai para segundo plano, e os
// 1,2 s podiam não chegar. O que não sair fica na base e no arranque seguinte
// sobe (o applyState funde-o), por isso isto é pressa, não rede de segurança.
// Devolve: nada — dispara o pushNow se havia um envio à espera.
function despacharJa() {
  if (!pushTimer) return;
  clearTimeout(pushTimer);
  pushTimer = null;
  pushNow();
}

// A descrição curta de um registo, para o meio de uma frase («Não foi possível
// guardar …»): o nome entre aspas («Renda de março»), que serve a qualquer
// género e número, ou o tipo com o artigo (a visita).
// Recebe: kind — o tipo ('tx', 'contract', 'rec', 'visit', 'tenant', 'house'); data — o registo.
// Devolve: um texto curto.
function descricaoDe(kind, data) {
  var d = data || {};
  var nomes = { tx: 'o movimento', contract: 'o contrato', rec: 'o planeado', visit: 'a visita', tenant: 'a ficha de inquilino', house: 'o imóvel' };
  var t = kind === 'tx' ? (d.label || d.category) : kind === 'visit' ? d.nomes : (d.name || d.label);
  return t ? '«' + String(t).slice(0, 60) + '»' : (nomes[kind] || 'o registo');
}

/* O servidor recusou um registo por falta de permissão (403 num put de
   registo, num imóvel onde sou colaborador): sai da base local e diz-se na
   hora. Sem isto a pessoa via o registo «guardado» e ele nunca subia. Sai
   também do retrato: o que falta cá não é uma remoção por enviar, e o
   próximo estado traz a versão do servidor, se existir.
   Recebe: o — a operação do push ({kind, id, houseId, data, _key}); erro — a
   frase do servidor (pode vir vazia; o toast diz a razão pela sua voz).
   Devolve: nada — mexe em db e junta a descrição à lista para o toast. */
function recusaRegisto(o, erro) {
  var reg = largarRegisto(o);
  pushNow._recusadosAgora = (pushNow._recusadosAgora || []).concat([descricaoDe(o.kind, reg || o.data)]);
}

/* Tira da base local, do retrato e das bases um registo que o servidor
   recusou (recusaRegisto, recusaPorValidacao): o que falta cá não é uma
   remoção por enviar, e o próximo estado traz a versão do servidor, se existir.
   Recebe: o — a operação do push ({kind, id, _key}).
   Devolve: o registo tirado, ou null se já lá não estava. */
function largarRegisto(o) {
  var lista = listaDe(o) || [];
  var i = -1;
  for (var k = 0; k < lista.length; k++) if (lista[k].id === o.id) { i = k; break; }
  var reg = i > -1 ? lista.splice(i, 1)[0] : null;
  delete snap[o._key];
  delete bases[chaveDaBase(o._key)]; delete basesPorEnviar[o._key];
  return reg;
}

/* O 403 de um serviço desligado nesta conta, distinguido do 403 de permissão
   num imóvel de colaboração: o servidor manda `servico` (rotas/sync.js), e a
   frase serve de rede para uma resposta sem ele.
   Recebe: r — o resultado de uma op do /api/sync ({ok, status, error, servico?}).
   Devolve: o id do serviço (string), ou '' quando não é uma recusa de serviço. */
function servicoRecusado(r) {
  if (!r || r.ok || r.status !== 403 || typeof servicoDe !== 'function') return '';
  if (r.servico && servicoDe(r.servico)) return r.servico;
  var frase = String(r.error || '');
  if (frase.indexOf('está desligado nesta conta') < 0) return '';
  var s = SERVICOS.find(function (x) { return frase.indexOf('O serviço ' + x.nome + ' ') > -1; });
  return s ? s.id : '';
}

/* A lista onde vive uma entidade do push (ou de uma chave do retrato,
   decomposta), pelo scope e pelo kind.
   Recebe: o — a operação do push, ou o resultado de parseKey ({scope, kind});
   d (opcional) — a base onde procurar (db por omissão).
   Devolve: o array da base (ou null para o que não é lista, como as definições). */
function listaDe(o, d) {
  d = d || db;
  if (o.scope === 'house') return d.properties;
  var listas = { contract: 'contracts', tx: 'transactions', rec: 'recurring', visit: 'visits', tenant: 'tenants', tpl: 'templates', group: 'groups' };
  return listas[o.kind] ? (d[listas[o.kind]] = d[listas[o.kind]] || []) : null;
}

/* O servidor recusou uma operação porque o serviço dela está desligado nesta
   conta — a pessoa escreveu (ou apagou) na janela entre o suporte desligar e
   o estado chegar. Um «put» sai da base local (o servidor nunca o teria;
   deixá-lo ficar era reenviá-lo a cada gravação e perdê-lo em silêncio no
   estado seguinte); um «del» não passa por feito — o registo continua no
   servidor, e volta ao aparelho com o estado em que o serviço religar (o
   retrato guarda resumos, não o registo, para o repor já). Em ambos, o
   serviço fica desligado já no aparelho (o estado seguinte confirma) e
   diz-se a razão certa, uma vez por serviço, no fim do envio.
   Recebe: o — a operação do push ({op, scope, kind, id, houseId, data, _key});
   sid — o id do serviço desligado.
   Devolve: nada — mexe em db e junta o aviso à lista do fim do envio. */
function recusaPorServico(o, sid) {
  var lista = listaDe(o);
  var i = -1;
  var id = o.scope === 'house' ? o.houseId : o.id;
  if (lista) for (var k = 0; k < lista.length; k++) if (lista[k].id === id) { i = k; break; }
  var nome;
  if (o.op === 'put') {
    var reg = i > -1 ? lista.splice(i, 1)[0] : null;
    delete snap[o._key];
    delete bases[chaveDaBase(o._key)]; delete basesPorEnviar[o._key];
    nome = descricaoDe(o.scope === 'house' ? 'house' : o.kind, reg || o.data);
  } else {
    nome = descricaoDe(o.scope === 'house' ? 'house' : o.kind, {});
  }
  pushNow._servicoAgora = (pushNow._servicoAgora || []).concat([{ servico: sid, nome: nome, op: o.op }]);
}

/* O servidor recusou gravar uma operação pela validação dos dados (422), por
   uma de três razões: uma data antes da compra do imóvel
   (worker/src/lib/escritas.js:recusaPelaCompra); um anexo novo numa ficha
   sem «Adicionar fotos e documentos» (worker/src/lib/escritas.js:recusaDosAnexosDaFicha);
   ou um campo de número ou de data com outra coisa lá dentro
   (worker/src/lib/escritas.js:validarOp, com worker/src/lib/tipos-dos-campos.js:camposComTipoErrado).
   Reenviá-la não muda nada: ficava a subir de 30 em 30
   segundos para sempre, com o selo em «por enviar». Como no 403 de
   permissão (recusaRegisto), um registo sai da base local e do retrato — o
   servidor nunca o teve assim; se já lá estava, o próximo estado traz a
   versão de lá. Um imóvel não sai: só o crédito recusado — um crédito novo
   antes da compra sai, e um cuja data recuou volta à data que o servidor tem
   (a base); o envio seguinte leva a ficha sem ele. Se não houver nada a
   corrigir cá (o aparelho e o servidor discordam), a ficha dá-se por
   enviada, e o estado seguinte acerta-a. Diz-se a frase do servidor, uma vez
   por envio, no fim (pushNow).
   Recebe: o — a operação do push ({op, scope, kind, id, houseId, data, _key,
   _res}); erro — a frase do servidor.
   Devolve: nada — mexe em db e junta o aviso à lista do fim do envio. */
function recusaPorValidacao(o, erro) {
  pushNow._invalidosAgora = (pushNow._invalidosAgora || []).concat([String(erro || 'Os dados não foram aceites pelo servidor.')]);
  if (o.scope !== 'house') { largarRegisto(o); return; }
  var p = (db.properties || []).find(function (x) { return x.id === o.houseId; });
  var b = bases[chaveDaBase(o._key)] || {};
  var compra = p && p.purchaseDate;
  var antes = {};
  (Array.isArray(b.loans) ? b.loans : []).forEach(function (l) { if (l && l.id) antes[l.id] = l.start || ''; });
  var mudou = false;
  if (p && compra) {
    p.loans = (p.loans || []).filter(function (l) {
      if (!l.start || l.start >= compra) return true;
      if (!(l.id in antes)) { mudou = true; return false; }
      if (antes[l.id] !== l.start) { l.start = antes[l.id]; mudou = true; }
      return true;
    });
  }
  if (!mudou) snap[o._key] = o._res;
}

/* Quantas operações de um envio ainda não chegaram ao servidor: os «put»
   cujo resumo o retrato ainda não tem, e os «del» que ainda lá estão.
   Recebe: ops — as operações do envio.
   Devolve: o número (para o selo «N por enviar»). */
function porEnviar(ops) {
  return ops.filter(function (o) { return o.op === 'put' ? snap[o._key] !== o._res : (o._key in snap); }).length;
}

/* Diz porque é que o envio inteiro ficou por aceitar: a frase do servidor
   (429: demasiadas gravações seguidas) ou, com ele em baixo (5xx), que o que
   se mudou fica guardado (FRASES_API.envio) — a mesma frase uma vez em cada cinco minutos: o
   ciclo volta a tentar de 30 em 30 segundos, e repeti-la era ruído.
   Uma recusa que não passa por esperar (recusaPassageira) leva «Pedir ajuda».
   Recebe: msg — a frase (pode vir vazia); erro (opcional) — o Error do envio.
   Devolve: nada — mostra o toast, ou não. */
function avisoDoServidor(msg, erro) {
  var m = String(msg || ''), agora = Date.now();
  if (avisoDoServidor._m === m && agora - (avisoDoServidor._t || 0) < 300000) return;
  avisoDoServidor._m = m; avisoDoServidor._t = agora;
  try {
    if (m && erro && !recusaPassageira(erro.status)) avisoComAjuda(m, 'envio-recusado', { ms: 6000, erro: erro });
    else toast(m || 'O servidor não aceitou o envio agora. Fica neste aparelho e segue depois.', { ms: 6000 });
  } catch (e) {}
}

/* Quantas operações vão num POST /api/sync: o máximo que o servidor aceita
   (worker/src/rotas/sync.js:MAX_OPS). Um pedido gasta as mesmas consultas à
   D1 com 1 operação ou com 200 (worker/src/lib/escritas.js:aplicarOps): as
   escritas vão num db.batch, que a D1 conta como UMA consulta no teto de 50
   por invocação do plano gratuito — «a db.batch() call counts as a single
   query against it, not one query per statement»
   (https://developers.cloudflare.com/d1/platform/limits/). Pedaços mais
   pequenos só gastavam mais pedidos do travão de ritmo (60 em 15 minutos,
   lib/limites.js) e mais escritas no contador dele. */
var LOTE_SYNC = 200;

/* Envia ao servidor a diferença entre o estado local e o retrato: 'put' do que
   mudou (casas primeiro, que os registos dependem delas) e 'del' do que
   desapareceu, em lotes de LOTE_SYNC. O put de uma casa ou de um registo leva a
   base (os campos que mudaram desde a versão do servidor que este aparelho
   leu, baseParcial), e o servidor funde em vez de gravar por cima
   (worker/src/lib/escritas.js:escreverCasa, worker/src/lib/escritas.js:gravarRegisto);
   o que é igual a essa versão não sobe. Atualiza o retrato e as bases à medida que o servidor
   aceita e acerta o selo de sincronização. Reentrante: se já está a enviar, fica marcado um novo
   envio para o fim. Com a app trancada pela versão mínima não envia nada — uma
   versão velha demais para se usar é velha demais para escrever, e este é o
   ponto único de escrita dos dados. A Promise devolvida nunca rejeita.
   Devolve: Promise que resolve quando o envio terminar (nunca rejeita). */
function pushNow() {
  // a vista só de leitura da equipa não envia nada (app/leitura.js)
  if (!CW.user || CW.trancado || window.CW_LEITURA) return Promise.resolve();
  if (pushing) { pushAgain = true; return Promise.resolve(); }
  pushing = true;
  var map = exportEntities();
  var ops = [];
  var sabeOServidor = !!CW._pulled;
  var acertouORetrato = false;
  var tinhaPorEnviar = Object.keys(basesPorEnviar).length;
  basesPorEnviar = {};
  // casas primeiro (os registos precisam da casa), remoções no fim
  Object.keys(map).forEach(function (k) {
    var rs = resumoDeTexto(JSON.stringify(map[k].data));
    if (snap[k] === rs) return;
    var op = Object.assign({ _key: k, _res: rs, op: 'put' }, map[k]);
    var b = bases[chaveDaBase(k)];
    /* uma casa ou um registo que o servidor já tem (está no retrato) e de que
       não há base — a primeira sessão depois de a base existir, uma cópia que
       esta versão normaliza de outra maneira — espera pelo primeiro estado,
       que a traz: subia sem base, com os campos de uma cópia que pode ser
       velha por cima dos do servidor */
    if (!b && (k in snap) && !sabeOServidor) return;
    /* as definições ou um contrato com uma base por migrar
       (definicoesDaBase, comunicacoesPorMigrar) de uma leitura que já não
       é fresca: a migração podia ir por cima do que outro aparelho
       escolheu entretanto. Esperam pela leitura seguinte (syncCycle lê
       já), que refaz a base — e a base fica no aparelho, para a fusão
       dessa leitura (reporPendentes) */
    // uma casa que o servidor ainda não tem (quotasQueNaoVieram)
    if (op.scope === 'house' && !(k in snap)) op._nova = true;
    var porMigrar = b && (k === 'u:settings:main' ? definicoesAbaixo(b, op.data).length > 0
      : op.kind === 'contract' && contratoAbaixo(b, op.data));
    if (porMigrar && !(migracoesLidasEm && Date.now() - migracoesLidasEm <= MIGRACOES_FRESCAS_MS)) {
      basesPorEnviar[k] = 1; migracoesPorLer = true;
      return;
    }
    if (b) {
      op.base = baseParcial(b, op.data);
      /* igual à versão do servidor que este aparelho leu: não há nada a
         enviar (difere do retrato só na forma — uma normalização nova) */
      if (!Object.keys(op.base).length) { snap[k] = rs; acertouORetrato = true; return; }
      if (op.scope !== 'house') basesPorEnviar[k] = 1;
    }
    ops.push(op);
  });
  // a base de um registo por enviar fica no aparelho já, antes do pedido:
  // se a app fechar a meio, o envio do arranque seguinte ainda a leva
  if (acertouORetrato) saveSnap();
  if (tinhaPorEnviar || Object.keys(basesPorEnviar).length) saveBases();
  ops.sort(function (a, b) {
    var w = function (o) { return o.scope === 'house' ? 0 : 1; };
    return w(a) - w(b);
  });
  var sharedHouses = {};
  (CW.state.houses || []).forEach(function (h) { if (!h.mine) sharedHouses[h.id] = 1; });
  /* o que vai subir agora e o que a pessoa tem por enviar: diz-se, em vez de
     ficar em silencio ate correr mal. Sem ligação (ou ainda por ligar), este
     envio é uma tentativa de ligar, e o selo diz isso primeiro */
  if (ops.length && !tentarLigar() && !porAceitar) setSyncBadge('pend', ops.length);
  /* As remoções por diferença esperam pelo primeiro estado. O retrato é por
     utilizador e não se apaga ao sair; o db é apagado no finishLogin quando
     quem entra é outra conta. Base vazia mais retrato cheio dava um «del»
     para tudo o que a conta tem no servidor — e bastava um save() na janela
     entre entrar e o estado chegar (o notifPartilha grava a marca de leitura
     logo na primeira contagem) para o push partir. Os «put» seguem: o que
     desapareceu espera pelo applyState, que refaz o retrato por inteiro
     (sabeOServidor, lá em cima). */
  var protecao = reposicaoEmCurso();
  Object.keys(snap).forEach(function (k) {
    if (k in map) return;
    if (!sabeOServidor) return;
    // o perfil nunca é apagado por diff (um restauro de cópia local não o traz)
    if (k === 'u:profile:main') { delete snap[k]; return; }
    var pk = parseKey(k);
    // uma chave de um serviço desligado nesta conta está congelada: não é o
    // cliente que a apaga — o applyState refaz o retrato pelo que o servidor tem
    if (chaveCongelada(pk)) return;
    // proteção contra "Recomeçar"/restauros: não apagar em bloco os dados de
    // casas dos outros — só remoções pontuais (a casa continua presente)
    if (sharedHouses[pk.houseId] && !podeDizerApagado(pk)) { delete snap[k]; return; }
    // e depois de repor uma cópia com sessão: o que a reposição tirou e é de
    // uma casa com outras pessoas, de outra conta ou mais recente do que a
    // cópia não sai do servidor — o estado seguinte devolve-o ao aparelho
    if (protecao && protecao.chaves[k] && protegidoNaReposicao(protecao, pk)) { delete snap[k]; return; }
    ops.push(Object.assign({ _key: k, op: 'del' }, pk));
  });
  if (!ops.length) {
    // o que o servidor não tinha aceitado já não está por enviar (desfez-se, ou veio de outro aparelho)
    if (porAceitar) { porAceitar = 0; if (!semLigacao) setSyncBadge('ok'); }
    if (protecao && reposicaoArmada === protecao) reposicaoArmada = null;   // a reposição não tinha nada a enviar
    pushing = false; return Promise.resolve();
  }
  // enviar muda o servidor (ou tenta): o selo do último estado deixa de valer
  seloAplicado = ''; resumoAplicado = '';

  var chain = Promise.resolve();
  for (var i = 0; i < ops.length; i += LOTE_SYNC) {
    (function (chunk) {
      chain = chain.then(function () {
        return api('POST', '/api/sync', {
          ops: chunk.map(function (o) {
            var x = { op: o.op, scope: o.scope, houseId: o.houseId, kind: o.kind, id: o.id, data: o.data };
            if (o.base) x.base = o.base;
            return x;
          }),
          // a sessão do rasto, para o servidor juntar o que este envio mudou
          // aos toques da mesma visita (lib/rasto.js:sessaoDoPedido); só com
          // o rasto ligado nesta conta
        }, typeof rstLigado === 'function' && rstLigado() && rstSessao ? { headers: { 'X-Rasto-Sessao': rstSessao } } : undefined).then(function (res) {
          (res.results || []).forEach(function (r, idx) {
            var o = chunk[idx];
            if (!o) return;
            var sid = servicoRecusado(r);
            if (o.op === 'put' && r.ok) {
              snap[o._key] = o._res;
              // o que subiu passa a ser o que este aparelho sabe que o servidor tem
              bases[chaveDaBase(o._key)] = o.data;
              delete basesPorEnviar[o._key];
              if (o._nova) lembrarQuotasDaCasaNova(o.houseId, o.data);
            }
            // um serviço desligado nesta conta: diz-se a razão certa, e não se insiste
            else if (sid) recusaPorServico(o, sid);
            else if (o.op === 'del' && (r.ok || r.status === 403 || r.status === 404)) {
              delete snap[o._key];
              delete bases[chaveDaBase(o._key)];
              delete basesPorEnviar[o._key];
            }
            // sem permissão num imóvel de colaboração: o registo não fica a fingir que subiu
            else if (o.op === 'put' && o.scope === 'record' && r.status === 403) recusaRegisto(o, r.error);
            // os dados não passam na validação (uma data antes da compra): não se insiste
            else if (o.op === 'put' && r.status === 422) recusaPorValidacao(o, r.error);
            else {
              pushNow._recusadas = (pushNow._recusadas || 0) + 1;
              if (recusaPassageira(r.status)) pushNow._passageiras = (pushNow._passageiras || 0) + 1;
            }
          });
        });
      });
    })(ops.slice(i, i + LOTE_SYNC));
  }
  return chain
    .then(function () {
      saveSnap(); saveBases();
      ligou();
      // o envio da reposição chegou ao servidor: a proteção dela acaba aqui
      if (protecao && reposicaoArmada === protecao) reposicaoArmada = null;
      /* um 200 com operações recusadas lá dentro ficava 'ok' para sempre,
         com o selo verde e os dados sem subir — e «Sem ligação» também não
         é: o servidor respondeu. Ficam por enviar, e o ciclo volta a tentar;
         as que passam sozinhas (recusaPassageira) dizem-se na faixa */
      var recusadas = pushNow._recusadas || 0; pushNow._recusadas = 0;
      porAceitar = pushNow._passageiras || 0; pushNow._passageiras = 0;
      setSyncBadge(porAceitar ? 'recusa' : recusadas ? 'pend' : 'ok', porAceitar || recusadas);
      var fora = pushNow._recusadosAgora || []; pushNow._recusadosAgora = [];
      if (fora.length) {
        try { rawSet(KEY, JSON.stringify(db)); render(); } catch (e) {}
        try {
          avisoComAjuda('Não foi possível guardar ' + fora[0] + ': sem permissão neste imóvel.' +
            (fora.length > 1 ? ' E mais ' + (fora.length - 1) + '.' : ''), 'sem-permissao', { ms: 6000 });
        } catch (e) {}
      }
      /* o que a validação do servidor recusou (recusaPorValidacao): já saiu
         (ou foi corrigido) cá, e diz-se a frase dele — uma vez por envio */
      var invalidos = pushNow._invalidosAgora || []; pushNow._invalidosAgora = [];
      if (invalidos.length) {
        try { rawSet(KEY, JSON.stringify(db)); render(); } catch (e) {}
        try {
          avisoComAjuda(invalidos[0] + ' Não foi guardado.' +
            (invalidos.length > 1 ? ' E mais ' + (invalidos.length - 1) + '.' : ''), 'envio-recusado', { ms: 7000 });
        } catch (e) {}
      }
      /* o que um serviço desligado recusou: o serviço fica desligado já no
         aparelho (o separador some, e não se volta a tentar), a base local
         acompanha, e diz-se a razão — uma vez por serviço */
      var porServico = pushNow._servicoAgora || []; pushNow._servicoAgora = [];
      if (porServico.length) {
        var ids = porServico.map(function (x) { return x.servico; });
        try { definirServicosDesligados(servicosDesligados().concat(ids)); } catch (e) {}
        try { if (!separadorLigado(tab)) { tab = primeiroSeparadorLigado(); setPage = ''; } } catch (e) {}
        try { rawSet(KEY, JSON.stringify(db)); buildNav(); render(); } catch (e) {}
        ids.filter(function (id, n) { return ids.indexOf(id) === n; }).forEach(function (id) {
          var dele = porServico.filter(function (x) { return x.servico === id; });
          var verbo = dele[0].op === 'del' ? 'apagar ' : 'guardar ';
          try {
            avisoComAjuda('Não foi possível ' + verbo + dele[0].nome + ': o serviço ' + nomeDoServico(id) + ' está desligado nesta conta.' +
              (dele.length > 1 ? ' E mais ' + (dele.length - 1) + '.' : ''), 'servico-desligado', { ms: 7000 });
          } catch (e) {}
        });
      }
      try { subirPendentes(); } catch (e) {}
    })
    .catch(function (e) {
      pushNow._recusadas = 0; pushNow._passageiras = 0;
      saveSnap(); saveBases();   // o que um lote anterior já fez subir fica marcado
      if (e && e.status) {
        /* o servidor respondeu e recusou o envio inteiro — 429 («Demasiadas
           gravações seguidas… os dados não se perdem»), 5xx. Não é falta de
           rede: com uma recusa que passa sozinha a faixa diz quantas ficaram
           por enviar, e um aviso diz porquê */
        ligou();
        var faltam = porEnviar(ops);
        porAceitar = recusaPassageira(e.status) ? faltam : 0;
        setSyncBadge(porAceitar ? 'recusa' : 'pend', faltam);
        /* o email por confirmar diz-se no ecrã dele (cloud/entrada.js); em
           aviso aparecia por cima da janela do «Pedir ajuda». A versão abaixo
           da mínima (426) também: o ecrã de atualizar já está por cima, e os
           termos por aceitar também (o ecrã deles está por cima) */
        if (e.erro !== 'email_por_confirmar' && e.erro !== 'termos_por_aceitar' && e.status !== 426) avisoDoServidor(e.status >= 500 ? FRASES_API.envio : e.message, e);
      } else {
        caiuALigacao();   // sem rede, ou sem resposta a tempo
      }
    })
    .then(function () {
      pushing = false;
      if (pushAgain) { pushAgain = false; schedulePush(); }
    });
}

/* ---------------- pull ---------------- */

var lastPull = 0;

// Se um id está num conjunto que pode vir como Set, array ou objeto (a forma
// de ownersIds depende de quem o montou).
// Recebe: conj — o conjunto (Set, array ou objeto {id: true}; aguenta null); id — o id.
// Devolve: true se está lá.
function temId(conj, id) {
  if (!conj) return false;
  if (typeof conj.has === 'function') return conj.has(id);
  if (Array.isArray(conj)) return conj.indexOf(id) > -1;
  return !!conj[id];
}

// Os colaboradores de um imóvel meu, lidos de st.collaborators (que só o dono recebe).
// Recebe: st — o estado; houseId — o id do imóvel.
// Devolve: array de {id, userId, name, roleId, roleName} (vazio quando não há).
function colaboradoresDe(st, houseId) {
  return (st.collaborators || []).filter(function (c) {
    return (c.houses || []).some(function (h) { return h.id === houseId; });
  }).map(function (c) {
    return { id: c.id, userId: c.userId, name: c.name || '', roleId: c.roleId, roleName: c.roleName || '' };
  });
}

/* Quem colabora num imóvel onde sou dono ou comproprietário: a lista que o
   servidor manda na própria casa (h.collaborators — vem também nas casas em
   compropriedade, para o comproprietário ver quem lá entra) ou, num servidor
   que ainda não a manda, a lista global do dono (só nas minhas).
   Recebe: st — o estado; h — a casa do estado ({id, mine, collaborators?}).
   Devolve: array de {id, userId, name, roleId, roleName} (vazio quando não há). */
function colaboradoresDaCasa(st, h) {
  if (Array.isArray(h.collaborators)) {
    return h.collaborators.map(function (c) {
      return { id: c.id, userId: c.userId, name: c.name || '', roleId: c.roleId || '', roleName: c.roleName || '' };
    });
  }
  return h.mine ? colaboradoresDe(st, h.id) : [];
}

/* Se este utilizador é um colaborador puro: tem cargo em imóveis meus e
   nenhuma casa em comum comigo (é o kind 'collab' de st.people). É o único
   que nunca vira ficha em db.owners.
   Recebe: uid — o id do utilizador.
   Devolve: true se é colaborador puro; false para donos, comproprietários e desconhecidos. */
function colaboradorPuro(uid) {
  var pe = CW.pessoas && CW.pessoas[uid];
  return !!(pe && pe.kind === 'collab');
}

/* Os grupos partilhados do estado (st.sharedGroups, rotas/estado.js) entram
   na base como grupos de imóveis (kind 'prop') marcados _partilhado, com o
   que a janela do grupo precisa: o dono (_dono, _donoNome), se é meu (_meu),
   os membros (_membros: [{id, name}]) e a ligação de convite (_ligacao:
   {ativo, expiresAt, uses}, só nos meus; null nos outros). As marcas começam
   por '_' e nunca sobem (strip); o grupo em si também não (exportEntities).
   Um grupo local (u:group) com o mesmo id cede ao partilhado: é a transição
   de um grupo privado que se partilhou (CW.grupoPartilhar) — o id fica, e os
   movimentos com groupId continuam a apontar para ele.
   Recebe: d — a base em construção (d.groups já com os u:group); st — o estado.
   Devolve: nada — mexe em d.groups. */
function gruposPartilhadosEm(d, st) {
  (st.sharedGroups || []).forEach(function (sg) {
    try {
      if (!sg || !sg.id) return;
      var casas = (sg.houses || []).map(function (h) { return h && h.id; }).filter(Boolean);
      var g = Object.assign(normGroup({ id: sg.id, kind: 'prop', name: sg.name || '', ids: casas }), {
        _partilhado: true, _dono: sg.ownerId || '', _donoNome: sg.ownerName || '', _meu: !!sg.mine,
        _membros: (sg.members || []).map(function (m) { return { id: m.id, name: m.name || '' }; }),
        _ligacao: sg.link || null,
      });
      var i = -1;
      for (var k = 0; k < d.groups.length; k++) if (d.groups[k].id === g.id) { i = k; break; }
      if (i < 0) d.groups.push(g); else d.groups[i] = g;
    } catch (e) { relatarIlegivel('u', { kind: 'group', id: sg && sg.id }, e); }
  });
}

/* As entidades dos grupos partilhados de uma base, na forma de entidadeDe
   ('group:<id>'). Um grupo partilhado está vivo mas não está na exportação:
   sem isto, o u:group antigo de um grupo que se partilhou parecia uma
   entidade que desapareceu — o pendentesLocais dava-o por remoção local e
   tirava da base o grupo partilhado com o mesmo id; e o applyState nunca o
   marcava obsoleto, e o registo velho ficava no servidor para sempre.
   Recebe: d — a base (db ou a refeita).
   Devolve: {'group:<id>': 1} para cada grupo _partilhado. */
function entidadesDosGruposPartilhados(d) {
  var out = {};
  ((d && d.groups) || []).forEach(function (g) { if (g && g._partilhado) out['group:' + g.id] = 1; });
  return out;
}

/* Reconstrói a base local inteira a partir do estado do servidor: casas com
   donos e quotas vindas de lá, registos por casa, dados do utilizador e
   perfis — os "proprietários" passam a ser os utilizadores com acesso.
   Os imóveis onde sou colaborador levam _cargo (e _sharedFrom); os meus e os
   em compropriedade levam _colaboradores; um colaborador nunca entra em
   ownerIds nem em db.owners — fica em CW.pessoas, só com o nome. Quem vem
   em profiles sem ser colaborador (comproprietário de outrora, conta apagada
   «[deleted]» referida num movimento) continua a virar ficha, só com o nome.
   Devolve o db novo, normalizado e filtrado por dropUnsafe; não toca no
   db global.
   Recebe: st — o estado vindo de GET /api/state ({houses, records, userRecords,
   profiles, collaborators, people, …}).
   Devolve: o db novo (objeto com a forma de blank), pronto a substituir o local. */
function rebuildDb(st) {
  var d = JSON.parse(JSON.stringify(blank));
  var myId = CW.user ? CW.user.id : '';
  var tenants = {}, tenantsAt = {}, tenantsMeus = {};
  var myProfile = null;
  // quem é o quê em cada imóvel: a parte pura vive em web/app/acessos.js
  var acessos = cargosDoEstado(st, myId);
  CW.cargos = acessos.cargos;
  CW.pessoas = acessos.pessoas;
  var ownersIds = acessos.ownersIds;
  (st.userRecords || []).forEach(function (r) {
    try {
      if (r.kind === 'settings') d.settings = Object.assign({}, blank.settings, r.data, { theme: localTheme() });
      else if (r.kind === 'profile') myProfile = r.data;
      else if (r.kind === 'tx') d.transactions.push(normTx(r.data));
      else if (r.kind === 'rec') d.recurring.push(normRec(r.data));
      else if (r.kind === 'tpl') d.templates.push(normTpl(r.data));
      else if (r.kind === 'group') d.groups.push(normGroup(r.data));
      else if (r.kind === 'tenant') { tenants[r.id] = normPerson(r.data); tenantsAt[r.id] = r.updatedAt || 0; tenantsMeus[r.id] = 1; }
      // kind 'owner' (modelo antigo) é ignorado: os proprietários são os utilizadores
    } catch (e) { relatarIlegivel('u', r, e); }
  });
  // os grupos partilhados, por cima dos u:group (um com o mesmo id cede)
  gruposPartilhadosEm(d, st);
  var houseOwner = {};
  (st.houses || []).forEach(function (h) {
    try {
      var p = normProp(h.data);
      if (!h.mine) { p._ownerUserId = h.ownerId; p._sharedFrom = h.ownerName || h.ownerId; }
      // colaborador: o cargo (para o selo e as decisões) e a linha de
      // colaboração (para o «Sair»); dono: quem colabora neste imóvel
      if (h.collab) {
        p._cargo = h.collab.roleName || 'Colaborador';
        if (h.collab.id) p._collabId = h.collab.id;
      }
      if (!h.collab) p._colaboradores = colaboradoresDaCasa(st, h);
      // os donos do imóvel são os utilizadores com acesso (dono + partilhas);
      // as quotas vêm do servidor e só mudam por proposta confirmada. Um
      // colaborador nunca está aqui — nem eu, num imóvel onde o sou.
      var parts = (h.participants || [h.ownerId]).filter(function (u) { return !(h.collab && u === myId); });
      p.ownerIds = parts.slice();
      var rawSh = (h.data && h.data.ownerShares) || {};
      var shr = {};
      parts.forEach(function (u) { var v = Number(rawSh[u]); if (isFinite(v) && v >= 0) shr[u] = v; });
      p.ownerShares = shr;
      houseOwner[h.id] = h;
      d.properties.push(p);
    } catch (e) { relatarIlegivel('h', h, e); }
  });
  (st.records || []).forEach(function (r) {
    try {
      var h = houseOwner[r.houseId], mine = h ? h.mine : false;
      // quem escreveu e quando, para o sino das notificações; os campos com
      // _ nunca voltam ao servidor (o strip tira-os no export)
      var marca = function (x) {
        if (r.author) x._author = r.author;
        if (r.updatedAt) x._atServidor = r.updatedAt;
        if (r.createdBy) x._createdBy = r.createdBy;   // quem criou: só ele (ou o dono) edita
        return x;
      };
      if (r.kind === 'contract') d.contracts.push(marca(normContract(r.data)));
      else if (r.kind === 'tx') d.transactions.push(marca(normTx(r.data)));
      else if (r.kind === 'rec') d.recurring.push(marca(normRec(r.data)));
      else if (r.kind === 'visit') d.visits.push(marca(normVisit(r.data)));
      else if (r.kind === 'tenant') {
        var per = marca(normPerson(r.data));
        // de outro dono — a menos que a ficha seja minha (criei-a eu, ou está
        // também nos meus registos): «Ficha de …» numa ficha minha era falso
        if (!mine && !tenantsMeus[r.id] && !(myId && r.createdBy === myId)) per._sharedFrom = h ? h.ownerName : '';
        // o imóvel da ficha: é por ele que se decide quem a edita e onde
        // se mostra. Fica na ficha (houseId, sobe com ela) e na marca do
        // servidor (_houseId), para o dono e o colaborador a verem no
        // imóvel certo
        per.houseId = r.houseId;
        per._houseId = r.houseId;
        /* A mesma ficha pode vir em mais do que uma chave: em dois imóveis
           (ligada por contratos nos dois), ou em u:tenant e aqui — a dupla que
           as versões anteriores faziam subir e que o push seguinte desfaz
           (exportEntities, applyState). Vale a escrita mais recente; quando é
           a cópia u:tenant, ficam nela as marcas do registo da casa (quem a
           criou, quem a escreveu), que a cópia não tem. */
        var antes = tenants[r.id], at = r.updatedAt || 0;
        if (!antes || at >= (tenantsAt[r.id] || 0)) { tenants[r.id] = per; tenantsAt[r.id] = at; }
        else ['_author', '_atServidor', '_createdBy'].forEach(function (k) { if (per[k] !== undefined && antes[k] === undefined) antes[k] = per[k]; });
      }
    } catch (e) { relatarIlegivel('r', r, e); }
  });
  // proprietários = utilizadores: eu (com o meu perfil) + os outros com perfil visível
  var ownersOut = {};
  var minePer = normPerson(myProfile || {});
  minePer.id = myId;
  if (!minePer.name) minePer.name = (CW.user && (CW.user.name || CW.user.email)) || '';
  ownersOut[myId] = minePer;
  // quem é referido em «pago por» ou num acerto de algum movimento (das
  // casas ou meu): ganha ficha mesmo que o servidor o marque colaborador —
  // o ex-comproprietário que pagou o condomínio e hoje só colabora
  var referidos = {};
  d.transactions.forEach(function (t) {
    if (t.paidBy) referidos[t.paidBy] = true;
    if (t.toId) referidos[t.toId] = true;
  });
  (st.profiles || []).forEach(function (pr) {
    if (pr.userId === myId) return;
    // um colaborador puro que nenhum movimento refere nunca vira ficha de
    // proprietário — fica em CW.pessoas, com o nome. Todos os outros
    // (comproprietários, ligações aceites e quem é referido em paidBy/toId
    // de movimentos: contas apagadas «[deleted]», ex-comproprietários, mesmo
    // que hoje sejam colaboradores) viram ficha só com o nome, para «Pago
    // por …», os acertos e o CSV continuarem legíveis
    if (!temId(ownersIds, pr.userId) && !referidos[pr.userId] && colaboradorPuro(pr.userId)) return;
    var per = normPerson(pr.data || {});
    per.id = pr.userId;
    per._userId = pr.userId;
    if (!per.name) per.name = pr.name || (CW.pessoas[pr.userId] || {}).name || pr.userId;
    ownersOut[pr.userId] = per;
  });
  d.owners = Object.keys(ownersOut).map(function (k) { return ownersOut[k]; });
  d.tenants = Object.keys(tenants).map(function (k) { return tenants[k]; });
  fillCats(d.settings);
  if (!Array.isArray(d.settings.tags)) d.settings.tags = TAGS0.slice();
  return dropUnsafe(d);
}

/* Acabou a espera pelo primeiro estado do servidor.

   Enquanto ela dura, a app não afirma nada que o servidor possa desmentir a
   seguir: sem isto, o sino contava rendas já confirmadas noutro aparelho e o
   cartão dos «por confirmar» anunciava-as, tudo a desaparecer um segundo
   depois (espera.js:sabemosOEstado). Mas a espera tem de ACABAR, e não só
   quando o servidor responde: sem rede, o que está no aparelho é tudo o que
   há, e calar o sino para sempre era trocar um erro de um segundo por um
   silêncio permanente.

   Distinto do CW._pulled de propósito: esse continua a dizer «o servidor
   falou», que é o que a página dos cargos precisa de saber para não confundir
   «não tens colaboradores» com «ainda não sabemos».
   Devolve: nada — levanta a espera e repinta, uma vez só. */
function fimDaEspera() {
  if (CW._esperaFim) return;
  CW._esperaFim = 1;
  try { buildNav(); render(); } catch (e) {}
}

/* Começa a contar os seis segundos da espera pelo primeiro estado. Corre no
   arranque com sessão e ao entrar numa conta.
   Devolve: nada — ao fim deles chama o tectoDaEspera. */
function armarEspera() {
  clearTimeout(tectoTimer);
  tectoPassou = false;
  tectoTimer = setTimeout(function () { tectoPassou = true; tectoDaEspera(); }, 6000);
}

/* Passados os seis segundos, a espera acaba — menos num caso: num aparelho
   sem nada desta conta (espera.js:aparelhoVazio) e com a leitura do estado
   ainda a caminho. Aí o que há a dizer é «À espera do servidor», e não uma
   conta vazia a quem tem doze imóveis: fica até ela responder (applyState) ou
   falhar, e o máximo é o tempo do próprio pedido (TEMPO_API.estado). Sem
   pedido no ar, ou com dados cá, os seis segundos valem como sempre.
   Devolve: nada — chama o fimDaEspera quando já não há por que esperar. */
function tectoDaEspera() {
  if (!tectoPassou || (estadoNoAr && aparelhoVazio())) return;
  fimDaEspera();
}
/* Um registo do servidor que não se deixa ler (a normalização rebentou): não
   entra na base — nem, por isso, na exportação —, fica congelado no servidor
   (o applyState não o dá por obsoleto) e vai no relato de erro, com a chave e
   sem os dados. Um catch vazio engolia-o, e o push seguinte apagava-o.
   Recebe: onde — 'h', 'r' ou 'u' (casa, registo de casa, registo meu); r —
   o registo tal como veio; e — o erro.
   Devolve: nada — relata (e nunca lança). */
function relatarIlegivel(onde, r, e) {
  try {
    if (typeof reportErr !== 'function') return;
    r = r || {};
    var chave = onde === 'h' ? 'h:' + r.id : onde === 'r' ? 'r:' + r.houseId + ':' + r.kind + ':' + r.id : 'u:' + r.kind + ':' + r.id;
    reportErr('Um registo do servidor não se deixou ler (' + (onde === 'h' ? 'house' : r.kind) + ')',
      chave + ' · ' + String((e && e.message) || e));
  } catch (x) {}
}

/* Os kinds que o cliente reconhece e decidiu deixar de exportar: o que o
   servidor ainda tem deles é apagado pelo push seguinte. 'owner' são os
   proprietários do modelo antigo — hoje os proprietários são os utilizadores. */
var KINDS_RETIRADOS = ['owner'];

// A identidade da entidade por trás de uma chave: a casa pelo id, e os
// registos pelo tipo e pelo id — o mesmo movimento é a mesma entidade em
// r:<casa>:tx e em u:tx, porque vivem na mesma lista da base.
// Recebe: pk — o resultado de parseKey.
// Devolve: um texto ('h:<id>' ou '<kind>:<id>').
function entidadeDe(pk) {
  return pk.scope === 'house' ? 'h:' + pk.houseId : pk.kind + ':' + pk.id;
}

// O objeto da base que uma chave exporta: a casa, o registo, as definições,
// o meu perfil.
// Recebe: d — a base; pk — o resultado de parseKey.
// Devolve: o objeto, ou null se não estiver lá.
function objetoDaChave(d, pk) {
  if (pk.scope === 'user' && pk.kind === 'settings') return d.settings || null;
  var perfil = pk.scope === 'user' && pk.kind === 'profile';
  var lista = perfil ? d.owners : listaDe(pk, d);
  var id = pk.scope === 'house' ? pk.houseId : perfil ? (CW.user ? CW.user.id : '') : pk.id;
  return (lista || []).find(function (x) { return x && x.id === id; }) || null;
}

/* Uma casa ou um registo que difere do retrato foi mesmo mexido neste
   aparelho? A prova é a base (a versão do servidor que ele leu) e uma
   diferença para ela. Sem base, ou igual a ela, é uma cópia velha ou uma
   normalização nova: a app que ficou semanas por abrir, e uma versão que
   entretanto acrescentou um campo (loadBases). As definições e o perfil não
   se apagam noutro aparelho: contam sempre.
   Recebe: k — a chave do retrato; data — o que a exportação lhe dá;
   porEntidade — o índice das bases (indiceDasBases).
   Devolve: true ou false. */
function mexidoAqui(k, data, porEntidade) {
  if (k === 'u:settings:main' || k === 'u:profile:main') return true;
  var b = baseDaEntidade(bases, k, porEntidade);
  if (b && parseKey(k).kind === 'contract') b = contratoMigrado(b);
  return !!b && Object.keys(baseParcial(b, data)).length > 0;
}

/* O que este aparelho tem e o servidor ainda não: a diferença entre a
   exportação local e o retrato — a conta do pushNow, feita ANTES de o estado
   novo substituir o db. Uma chave que o retrato não tem é nova daqui só se o
   servidor também não a tiver (senão, é do servidor: um registo de um imóvel
   de colaboração que o cargo não deixa subir não está no retrato, e a
   exportação do arranque, ainda sem os cargos em memória, mostra-o). Uma
   chave do retrato que a exportação já não tem só conta como remoção se a
   entidade desapareceu mesmo (não passou para outra chave — a ficha que
   passou de r: a u:, o movimento que mudou de imóvel), se não está congelada
   por um serviço desligado, e se não é de uma casa de outro dono que sumiu
   daqui (a proteção do pushNow contra «Recomeçar» e restauros). E sem nenhum
   registo na base, nenhuma remoção conta: base vazia com retrato cheio não é
   «apaguei tudo» (o travão do pushNow, testes/pre-pull.test.js).
   Uma casa ou um registo que o retrato tem e o servidor já não traz foi
   apagado noutro lado: só fica por enviar com a prova de que foi mexido aqui
   (mexidoAqui). Uma diferença sem prova é uma cópia velha, e enviá-la
   ressuscitava o que se apagou (KAN-568, testes/sync-copia-velha.test.js).
   As bases vão junto: o estado novo refá-las, e a fusão das casas e dos
   registos pendentes (reporPendentes) precisa das que este aparelho tinha.
   Recebe: st — o estado que vai ser aplicado; noServidor — {chave: 1} das
   chaves que ele traz, ou null quando só se conta o que falta enviar, sem
   uma leitura do servidor (porEnviarAoSair, entrada.js:alteracoesPorEnviar).
   Devolve: {puts: {chave: cópia do objeto local}, dels: {chave: 1}, n, bases}. */
function pendentesLocais(st, noServidor) {
  var map = exportEntities();
  // os grupos partilhados estão vivos sem estar na exportação (entidadesDosGruposPartilhados)
  var puts = {}, dels = {}, n = 0, registos = 0, vivas = entidadesDosGruposPartilhados(db);
  var basesAntes = bases, porEntidade = indiceDasBases(bases);
  Object.keys(map).forEach(function (k) {
    var pk = parseKey(k);
    vivas[entidadeDe(pk)] = 1;
    if (k !== 'u:settings:main' && k !== 'u:profile:main') registos++;
    if (!(k in snap) && noServidor && noServidor[k]) return;
    if (snap[k] === resumoDeTexto(JSON.stringify(map[k].data))) return;
    if ((k in snap) && noServidor && !noServidor[k] && !mexidoAqui(k, map[k].data, porEntidade)) return;
    var obj = objetoDaChave(db, pk);
    if (obj) { puts[k] = JSON.parse(JSON.stringify(obj)); n++; }
  });
  if (!registos) return { puts: puts, dels: dels, n: n, bases: basesAntes };
  var partilhadas = {};
  (st.houses || []).forEach(function (h) { if (!h.mine) partilhadas[h.id] = 1; });
  Object.keys(snap).forEach(function (k) {
    if (k in map || snap[k] === '__obsoleto__' || k === 'u:profile:main') return;
    var pk = parseKey(k);
    if (chaveCongelada(pk) || vivas[entidadeDe(pk)]) return;
    if (pk.houseId && partilhadas[pk.houseId] && !podeDizerApagado(pk)) return;
    dels[k] = 1; n++;
  });
  return { puts: puts, dels: dels, n: n, bases: basesAntes };
}

// <fusao>
/* A fusão a três de uma casa ou de um registo. Duas contas (ou dois
   aparelhos) gravam o mesmo JSON: cada envio diz que versão do servidor leu
   (a base), e o que chega funde-se com o que o servidor tem agora, campo a
   campo e item a item. O que não mudou desde a base fica como o servidor o
   tem; o que mudou ganha; um campo que a base tinha e não chega foi removido
   aqui e sai. Uma lista de objetos com id (as tarefas e as secções delas, as
   fotos, os quartos, as hipotecas e os documentos delas; num contrato também
   os documentos, o inventário, as chaves e as renovações; numa ficha, os
   documentos) junta-se pelo id: o que se adicionou de cada lado entra, só sai
   o que se removeu do lado que envia, e o mesmo campo mudado dos dois lados
   fica com o último a chegar. Sem base, nada sai (só se junta e muda). Este
   bloco vive igual, letra a letra, em worker/src/lib/permissoes.js e em
   web/cloud/nucleo.js (o cliente faz a mesma fusão ao ler), e
   testes/fusao-da-casa.test.js compara-os. */

// Até onde a fusão desce por objetos e listas; mais fundo, o que chega fica
// tal e qual (um JSON com milhares de níveis não rebenta a pilha).
var FUSAO_FUNDO = 16;

/* Um objeto simples: nem nulo, nem lista.
   Recebe: v — um valor de JSON.
   Devolve: true quando é um objeto simples. */
function fusaoObjeto(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/* Dois valores de JSON iguais, sem olhar à ordem das chaves dos objetos. Uma
   chave com undefined conta como ausente.
   Recebe: a, b — os valores; n (opcional) — a profundidade a que se vai.
   Devolve: true quando são iguais (fundo de mais conta como diferentes). */
function fusaoIguais(a, b, n) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b) || (n || 0) > FUSAO_FUNDO * 2) return false;
  var m = (n || 0) + 1, i;
  if (Array.isArray(a)) {
    if (a.length !== b.length) return false;
    for (i = 0; i < a.length; i++) if (!fusaoIguais(a[i], b[i], m)) return false;
    return true;
  }
  var ka = Object.keys(a).filter(function (k) { return a[k] !== undefined; });
  var kb = Object.keys(b).filter(function (k) { return b[k] !== undefined; });
  if (ka.length !== kb.length) return false;
  for (i = 0; i < ka.length; i++) {
    if (!Object.prototype.hasOwnProperty.call(b, ka[i]) || !fusaoIguais(a[ka[i]], b[ka[i]], m)) return false;
  }
  return true;
}

/* A chave de um item de uma lista com ids: o id com um 'k' à frente (assim
   nenhuma chave é '__proto__'), ou '' quando o item não tem id.
   Recebe: x — o item.
   Devolve: a chave (texto). */
function fusaoChave(x) {
  if (!fusaoObjeto(x)) return '';
  var id = x.id;
  if (typeof id === 'string' && id) return 'k' + id;
  if (typeof id === 'number' && isFinite(id)) return 'k' + id;
  return '';
}

/* O índice de uma lista de objetos com id, se o for: todos os itens com id e
   nenhum repetido. Uma lista vazia é uma lista com ids.
   Recebe: l — o valor.
   Devolve: {chave: item} (sem protótipo), ou null quando não é uma lista com ids. */
function fusaoIndice(l) {
  if (!Array.isArray(l)) return null;
  var out = Object.create(null);
  for (var i = 0; i < l.length; i++) {
    var k = fusaoChave(l[i]);
    if (!k || out[k]) return null;
    out[k] = l[i];
  }
  return out;
}

/* A ordem da lista fundida: a da primeira lista, e os itens que só a segunda
   tem encaixados logo antes do que se lhes seguia nela — ou no fim, se nada
   se lhes seguia (uma tarefa adicionada no fim fica no fim).
   Recebe: primeira, segunda — as duas listas; fica — {chave: item} dos itens
   que ficam.
   Devolve: as chaves, pela ordem final. */
function fusaoOrdem(primeira, segunda, fica) {
  var out = [], posto = Object.create(null), seguinte = '';
  primeira.forEach(function (x) {
    var k = fusaoChave(x);
    if (k && fica[k] && !posto[k]) { out.push(k); posto[k] = 1; }
  });
  for (var i = segunda.length - 1; i >= 0; i--) {
    var k = fusaoChave(segunda[i]);
    if (!k || !fica[k]) continue;
    if (!posto[k]) { out.splice(seguinte ? out.indexOf(seguinte) : out.length, 0, k); posto[k] = 1; }
    seguinte = k;
  }
  return out;
}

/* Uma lista de objetos com id, fundida item a item. Um item que só chega é
   novo daqui (ou o servidor removeu-o: aí só volta se foi mudado aqui); um que
   a base tinha e não chega foi removido aqui e sai; um que só o servidor tem
   fica; um que os três têm funde-se campo a campo. A ordem é a do que chega
   quando o cliente a mudou (ou sem base); senão, a do servidor.
   Recebe: base — a lista da base, ou null; chega — a que chega (com ids);
   atual — a do servidor ([] quando não há); n — a profundidade.
   Devolve: a lista nova. */
function fusaoLista(base, chega, atual, n) {
  var B = fusaoIndice(base), A = fusaoIndice(atual) || Object.create(null);
  var fica = Object.create(null);
  chega.forEach(function (c) {
    var k = fusaoChave(c), b = B ? B[k] : undefined, a = A[k];
    if (a === undefined) {
      if (b === undefined || !fusaoIguais(c, b)) fica[k] = c;
      return;
    }
    fica[k] = fusaoValor(b, c, a, n);
  });
  atual.forEach(function (a) {
    var k = fusaoChave(a);
    if (!k || fica[k] || (B && B[k])) return;
    fica[k] = a;
  });
  var C = fusaoIndice(chega);
  var daBase = B ? base.filter(function (x) { return !!C[fusaoChave(x)]; }).map(fusaoChave) : [];
  var daqui = B ? chega.filter(function (x) { return !!B[fusaoChave(x)]; }).map(fusaoChave) : [];
  var mudouAOrdem = !B || !fusaoIguais(daBase, daqui);
  return fusaoOrdem(mudouAOrdem ? chega : atual, mudouAOrdem ? atual : chega, fica)
    .map(function (k) { return fica[k]; });
}

/* Um valor fundido a três. O que não chega, ou chega igual à base, fica como
   o servidor o tem. Uma lista de objetos com id funde-se item a item
   (fusaoLista); dois objetos, campo a campo — e um campo que a base tinha,
   com valor, e não chega sai: foi removido aqui; o resto é o que chega.
   Recebe: base — o valor que o cliente leu (undefined: sem base); chega — o
   que o cliente manda; atual — o que o servidor tem; n — a profundidade.
   Devolve: o valor fundido (undefined quando não há nada). */
function fusaoValor(base, chega, atual, n) {
  if (chega === undefined || fusaoIguais(chega, base)) return atual;
  if (n > FUSAO_FUNDO) return chega;
  if (Array.isArray(chega)) {
    if (!fusaoIndice(chega) || (atual != null && !fusaoIndice(atual))) return chega;
    return fusaoLista(fusaoIndice(base) ? base : null, chega, Array.isArray(atual) ? atual : [], n + 1);
  }
  if (!fusaoObjeto(chega) || !fusaoObjeto(atual)) return chega;
  var b = fusaoObjeto(base) ? base : null, out = {};
  Object.keys(atual).forEach(function (k) { if (k !== '__proto__') out[k] = atual[k]; });
  Object.keys(chega).forEach(function (k) {
    if (k === '__proto__') return;
    var v = fusaoValor(b ? b[k] : undefined, chega[k], atual[k], n + 1);
    if (v === undefined) delete out[k]; else out[k] = v;
  });
  if (b) Object.keys(b).forEach(function (k) {
    if (k === '__proto__' || b[k] == null) return;
    if (!Object.prototype.hasOwnProperty.call(chega, k) || chega[k] === undefined) delete out[k];
  });
  return out;
}

/* A fusão a três de uma casa (ou de qualquer valor de JSON): a porta do bloco.
   Recebe: base — a versão que o cliente leu (undefined: sem base); chega — a
   que manda; atual — a que o servidor tem.
   Devolve: o valor fundido. */
function fundirTres(base, chega, atual) {
  return fusaoValor(base, chega, atual, 0);
}
// </fusao>

/* Os campos de uma casa que só o servidor escreve (worker/src/lib/acesso.js:
   CAMPOS_DAS_QUOTAS, preserveOwnership): os donos e as quotas entre as
   contas, os comproprietários sem conta e o histórico das quotas. Mudam
   pelas propostas, ao sair, ao deixar de partilhar e ao apagar uma conta —
   nunca pelo que este aparelho grava. */
var CAMPOS_DO_SERVIDOR = ['ownerIds', 'ownerShares', 'comproprietariosFora', 'quotasHist'];

/* O objeto local com o que é do servidor: as marcas (os campos com '_' —
   quem escreveu e quando, o cargo, de quem é) e, numa casa, os donos, as
   quotas, os de fora e o histórico delas (CAMPOS_DO_SERVIDOR), que só mudam
   no servidor: uma cópia velha deles aqui (uma casa mexida sem rede antes
   de uma proposta aceite) não fica por cima até à leitura seguinte, nem a
   lista dos de fora se junta à do servidor. O resto é o que foi escrito
   aqui e ainda não subiu.
   Recebe: local — o objeto deste aparelho; servidor — a versão da base refeita.
   Devolve: um objeto novo. */
function fundidoComServidor(local, servidor) {
  var doServidor = function (k) { return k.charAt(0) === '_' || CAMPOS_DO_SERVIDOR.indexOf(k) > -1; };
  var c = JSON.parse(JSON.stringify(local));
  Object.keys(c).forEach(function (k) { if (doServidor(k)) delete c[k]; });
  Object.keys(servidor || {}).forEach(function (k) { if (doServidor(k)) c[k] = servidor[k]; });
  return c;
}

/* Os campos de uma casa ou de um registo que mudaram desde a base, com o
   valor que a base lhes dava (null quando não lhes dava nenhum), e os que
   saíram, com o valor que tinham: é a base que o put leva. Os outros não
   seguem — no servidor, um campo que não vem na base é igual ao que chega
   (worker/src/lib/permissoes.js:fundirCasaComBase) —, e o pedido não dobra
   de tamanho (o tecto é de 256 KB por registo e de 2 MB por pedido).
   Recebe: base — a base (forma local); data — o que vai subir.
   Devolve: {campo: valor da base} só dos campos que mudaram ({} quando nada mudou). */
function baseParcial(base, data) {
  var out = {}, tem = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k) && o[k] !== undefined; };
  base = base || {}; data = data || {};
  Object.keys(data).forEach(function (k) {
    var b = tem(base, k) ? base[k] : undefined;
    if (!fusaoIguais(data[k], b)) out[k] = b === undefined ? null : b;
  });
  Object.keys(base).forEach(function (k) { if (base[k] != null && !tem(data, k)) out[k] = base[k]; });
  return out;
}

/* A base de quem não tem base: o próprio objeto local sem as listas com ids
   (a cada nível). Na fusão a três, o que é simples fica o do servidor — sem
   base, a diferença era quase sempre uma cópia velha, e não uma edição — e
   as listas com ids juntam-se: nada do que se adicionou aqui se perde.
   Recebe: v — o valor local.
   Devolve: o valor a usar como base (undefined no lugar de uma lista com ids). */
function baseSemListas(v) {
  if (Array.isArray(v)) return v.length && fusaoIndice(v) ? undefined : v;
  if (!fusaoObjeto(v)) return v;
  var out = {};
  Object.keys(v).forEach(function (k) {
    var x = baseSemListas(v[k]);
    if (x !== undefined && k !== '__proto__') out[k] = x;
  });
  return out;
}

/* Uma casa que mudou aqui e ainda não subiu, fundida com a que o servidor
   acabou de mandar e com a base deste aparelho: a mesma fusão a três que o
   servidor faz ao receber (fundirTres). O que outra conta adicionou (uma
   foto, uma tarefa) fica, o que se mudou aqui também. Sem base (a primeira
   leitura depois de a base existir), os campos simples ficam os do servidor
   e as listas juntam-se (baseSemListas). As marcas, os donos e as quotas são
   do servidor (fundidoComServidor).
   Recebe: local — a casa deste aparelho; servidor — a da base refeita;
   base — a base que este aparelho tinha (forma local), ou undefined.
   Devolve: uma casa nova, normalizada. */
function fundirCasaLocal(local, servidor, base) {
  var l = stripHouse(local), s = stripHouse(servidor);
  return fundidoComServidor(normProp(fundirTres(base || baseSemListas(l), l, s)), servidor);
}

/* Um registo (de uma casa ou da conta) que mudou aqui e ainda não subiu,
   fundido com o que o servidor acabou de mandar e com a base deste aparelho,
   como a casa (fundirCasaLocal): passa pela normalização do tipo, e as
   marcas são do servidor. Nas definições o tema fica de fora (é do
   aparelho), e a base entra migrada (definicoesMigradas; num contrato,
   contratoMigrado), como o local e o do servidor já vêm. Um tipo que esta
   versão não conhece fica como está aqui.
   Recebe: pk — o resultado de parseKey; local — o objeto deste aparelho;
   servidor — o da base refeita; base — a base que este aparelho tinha
   (forma local), ou undefined.
   Devolve: um objeto novo. */
function fundirRegistoLocal(pk, local, servidor, base) {
  var l = strip(local), s = strip(servidor);
  if (pk.kind === 'settings') { delete l.theme; delete s.theme; if (base) base = definicoesMigradas(base); }
  if (pk.kind === 'contract' && base) base = contratoMigrado(base);
  var f = normalizarDaChave(pk, fundirTres(base || baseSemListas(l), l, s));
  return fundidoComServidor(f || local, servidor);
}

/* A base de uma entidade entre as bases deste aparelho: pela chave, ou —
   num registo que mudou de chave aqui (o movimento passado para outro
   imóvel, a ficha que passou de u: a r:) — pela base com o mesmo tipo e id.
   Recebe: bs — as bases; k — a chave do retrato; porEntidade — o índice
   {'<kind>:<id>': chave da base}, feito uma vez por quem chama (indiceDasBases).
   Devolve: a base, ou undefined. */
function baseDaEntidade(bs, k, porEntidade) {
  var id = chaveDaBase(k);
  if (bs[id] || k.charAt(0) === 'h') return bs[id];
  var outra = porEntidade[entidadeDe(parseKey(k))];
  return outra ? bs[outra] : undefined;
}

/* O índice das bases dos registos por entidade (entidadeDe).
   Recebe: bs — as bases.
   Devolve: {'<kind>:<id>': chave da base}. */
function indiceDasBases(bs) {
  var out = {};
  Object.keys(bs).forEach(function (id) { if (id.indexOf(':') > -1) out[entidadeDe(parseKey(id))] = id; });
  return out;
}

/* Volta a pôr por cima da base refeita a partir do servidor o que ainda não
   lhe chegou (pendentesLocais): primeiro as remoções, depois o que é novo ou
   foi mexido aqui. Uma casa ou um registo que o servidor também tem não vai
   inteiro por cima: funde-se com o dele e com a base que este aparelho tinha
   (fundirCasaLocal, fundirRegistoLocal), para não esmagar o que outra conta
   lhe juntou ou mudou; o que o servidor não tem entra como está.
   Recebe: d — a base refeita (rebuildDb); pend — o resultado de pendentesLocais.
   Devolve: nada — mexe em d. */
function reporPendentes(d, pend) {
  var bs = pend.bases || {}, porEntidade = indiceDasBases(bs);
  Object.keys(pend.dels).forEach(function (k) {
    var pk = parseKey(k), lista = listaDe(pk, d);
    var id = pk.scope === 'house' ? pk.houseId : pk.id;
    if (!lista) return;
    for (var i = lista.length - 1; i >= 0; i--) if (lista[i] && lista[i].id === id) lista.splice(i, 1);
  });
  Object.keys(pend.puts).forEach(function (k) {
    var pk = parseKey(k), local = pend.puts[k];
    if (pk.scope === 'user' && pk.kind === 'settings') {
      d.settings = Object.assign(fundirRegistoLocal(pk, local, d.settings || {}, bs[k]), { theme: localTheme() });
      return;
    }
    var lista = pk.scope === 'user' && pk.kind === 'profile' ? d.owners : listaDe(pk, d);
    if (!lista) return;
    for (var i = 0; i < lista.length; i++) {
      if (!lista[i] || lista[i].id !== local.id) continue;
      lista[i] = pk.scope === 'house'
        ? fundirCasaLocal(local, lista[i], bs[pk.houseId])
        : fundirRegistoLocal(pk, local, lista[i], baseDaEntidade(bs, k, porEntidade));
      return;
    }
    lista.push(local);
  });
}

/* Adota o estado do servidor sem perder o que este aparelho ainda não lhe
   enviou. É uma fusão a três, com o retrato como base: o que aqui está igual
   ao retrato (não foi mexido desde a última conversa) passa a ser o que o
   servidor tem — incluindo desaparecer, se ele o apagou; o que é novo, foi
   editado ou foi apagado aqui (pendentesLocais) fica por cima, e o push
   seguinte envia-o. Substituía o db inteiro pelo do servidor: uma despesa
   registada sem rede na cave do prédio, o que se gravou nos 1,2 s antes de
   fechar a app, ou um envio que falhou com 429 ou 5xx desapareciam no
   arranque (ou na leitura seguinte), com o selo a dizer «Guardado». Numa
   edição dos dois lados só ganha o que mudou aqui: a casa e cada registo
   fundem-se campo a campo e item a item com o do servidor e com a base
   (fundirCasaLocal, fundirRegistoLocal), e as bases refazem-se com o que o
   servidor tem.
   Duas exceções, onde a base local não tem este retrato por base: se é de
   outra conta (LS_OWNER), o servidor manda e nada dela sobe; sem retrato (a
   primeira sessão desta conta no aparelho), os dados locais só sobem se o
   servidor estiver vazio — a migração de quem já usava a app sem conta —,
   senão manda o servidor, como sempre. Com retrato e o servidor vazio, o
   servidor vence o que aqui não mudou: é um «Recomeçar» feito noutro
   aparelho, que não se desfaz a partir deste.
   O retrato novo é o que o servidor tem, na forma local. O que o servidor tem
   e o cliente decidiu deixar de exportar fica marcado para o push apagar: os
   kinds retirados (KINDS_RETIRADOS) e as chaves antigas de uma entidade que
   vive noutra chave (a cópia u:tenant de uma ficha de imóvel). O que o
   cliente não sabe ler — um kind de uma versão mais nova, um registo que não
   normaliza — nunca: fica congelado, para a versão que o sabe ler. Nem o que
   não sobe por falta de permissão num imóvel de colaboração: isso é do dono.
   Uma casa nova que subiu com quotas escritas e voltou sem elas diz-se
   (quotasQueNaoVieram). Grava tudo no aparelho e redesenha.
   Recebe: st — o estado vindo de GET /api/state (o mesmo que rebuildDb
   recebe); selo, resumoSt (opcionais) — o ETag e o resumo da resposta, que a
   leitura seguinte usa para saber se mudou alguma coisa.
   Devolve: nada — substitui db e snap, grava no aparelho e redesenha. */
function applyState(st, selo, resumoSt) {
  var quem = CW.user ? CW.user.id : '';
  var dono = null;
  try { dono = localStorage.getItem(LS_OWNER); } catch (e) {}
  var serverKeys = {};
  (st.houses || []).forEach(function (h) { serverKeys['h:' + h.id] = 1; });
  (st.records || []).forEach(function (r) { serverKeys['r:' + r.houseId + ':' + r.kind + ':' + r.id] = 1; });
  (st.userRecords || []).forEach(function (r) { serverKeys['u:' + r.kind + ':' + r.id] = 1; });
  var vazio = !Object.keys(serverKeys).length;
  var comBase = Object.keys(snap).length > 0;
  // o que fica deste aparelho — antes de o estado novo mudar os cargos, os
  // serviços e o CW.state com que a exportação local se fez
  var pend = (dono && dono !== quem) || (!comBase && !vazio) ? null : pendentesLocais(st, serverKeys);
  CW._pulled = 1;   // já falámos com o servidor: o que estiver vazio está mesmo vazio
  CW._esperaFim = 1;   // e por isso a app já pode afirmar o que sabe
  // os campos novos do estado (cargos, colaboradores, convites, ligação,
  // pedidos, pessoas) ficam sempre com forma, venham ou não do servidor
  ['roles', 'collaborators', 'invites', 'people', 'connections', 'sharedGroups'].forEach(function (k) { if (!Array.isArray(st[k])) st[k] = []; });
  if (!st.shareLink || typeof st.shareLink !== 'object') st.shareLink = null;
  // a versão da foto de perfil de cada conta que posso ver (utilizadores.js:CW.fotoDaConta)
  if (!st.fotos || typeof st.fotos !== 'object' || Array.isArray(st.fotos)) st.fotos = {};
  if (!st.shareRequests || typeof st.shareRequests !== 'object') st.shareRequests = {};
  if (!Array.isArray(st.shareRequests.incoming)) st.shareRequests.incoming = [];
  if (!Array.isArray(st.shareRequests.outgoing)) st.shareRequests.outgoing = [];
  // os pedidos para entrar num grupo partilhado (rotas/grupos.js): os que me chegam, como dono, e os que fiz
  if (!st.sharedGroupRequests || typeof st.sharedGroupRequests !== 'object') st.sharedGroupRequests = {};
  if (!Array.isArray(st.sharedGroupRequests.incoming)) st.sharedGroupRequests.incoming = [];
  if (!Array.isArray(st.sharedGroupRequests.outgoing)) st.sharedGroupRequests.outgoing = [];
  CW.state = st;
  if (typeof CW.arrumarFotos === 'function') CW.arrumarFotos();
  // as casas novas que subiram com quotas escritas e voltaram sem elas (dito no fim)
  var quotasPerdidas = quotasQueNaoVieram(st);
  /* os serviços desligados nesta conta vêm no estado (servicos.desligados);
     sem o campo, está tudo ligado — e o separador onde estávamos, se ficou
     desligado, dá lugar ao primeiro que abre */
  if (typeof definirServicosDesligados === 'function') {
    definirServicosDesligados(st.servicos && Array.isArray(st.servicos.desligados) ? st.servicos.desligados : []);
    if (!separadorLigado(tab)) { tab = primeiroSeparadorLigado(); setPage = ''; }
  }
  db = rebuildDb(st);
  // o retrato novo: o que o servidor tem, na forma local normalizada
  snap = {};
  var map = exportEntities();
  // um grupo partilhado está vivo sem estar na exportação: o u:group antigo
  // de um grupo que se partilhou é a chave velha de uma entidade que passou a
  // viver noutra, e fica obsoleta (entidadesDosGruposPartilhados)
  var vivas = entidadesDosGruposPartilhados(db);
  // e as bases novas: cada casa e cada registo como o servidor os tem, na
  // forma local, antes de o que ficou por enviar lhes ir por cima
  // (pendentesLocais guardou as velhas)
  bases = {}; basesPorEnviar = {};
  Object.keys(map).forEach(function (k) {
    vivas[entidadeDe(parseKey(k))] = 1;
    if (!serverKeys[k]) return;
    snap[k] = resumoDeTexto(JSON.stringify(map[k].data));
    bases[chaveDaBase(k)] = map[k].data;
  });
  // as definições que o servidor ainda não tem migradas: a base é a dele sem
  // as migrações, e o envio seguinte leva-as, uma vez (definicoesDaBase)
  migracoesLidasEm = 0; migracoesPorLer = false;
  var defsDoServidor = definicoesDoEstado(st);
  if (defsDoServidor && bases['u:settings:main'] && definicoesAbaixo(defsDoServidor, db.settings).length) {
    var baseDefs = definicoesDaBase(defsDoServidor);
    bases['u:settings:main'] = baseDefs;
    snap['u:settings:main'] = resumoDeTexto(JSON.stringify(baseDefs));
    basesPorEnviar['u:settings:main'] = 1;
    migracoesLidasEm = Date.now();
  }
  // os contratos que o servidor ainda não tem migrados: a base fica com as
  // comunicações de antes da migração (comunicacoesPorMigrar), e o retrato
  // com a forma migrada — nada sobe enquanto o contrato não mudar, e a
  // primeira alteração leva a migração com ela
  (st.records || []).forEach(function (r) {
    if (!r || r.kind !== 'contract') return;
    var kc = 'r:' + r.houseId + ':contract:' + r.id;
    if (!bases[kc]) return;
    var bc = comunicacoesPorMigrar(bases[kc], r.data);
    if (bc === bases[kc]) return;
    bases[kc] = bc;
    migracoesLidasEm = Date.now();
  });
  // o que o servidor tem e o cliente decidiu deixar de exportar fica marcado
  // para o próximo push apagar; o que ele não sabe ler, e o que não sobe por
  // falta de permissão num imóvel de colaboração (é do dono), não
  Object.keys(serverKeys).forEach(function (k) {
    if (k in map) return;
    var pk = parseKey(k);
    if (pk.houseId && !podeExportar(pk.houseId, pk.kind)) return;
    var retirado = pk.scope !== 'house' && KINDS_RETIRADOS.indexOf(pk.kind) > -1;
    if (!retirado && !vivas[entidadeDe(pk)]) return;
    snap[k] = '__obsoleto__';
  });
  // e por cima, o que este aparelho ainda não enviou — e a base de cada
  // registo que ficou por enviar passa a ficar guardada no aparelho
  if (pend && pend.n) {
    reporPendentes(db, pend); dropUnsafe(db);
    Object.keys(pend.puts).forEach(function (k) { if (k.charAt(0) !== 'h' && bases[k]) basesPorEnviar[k] = 1; });
  }
  /* O capital em dívida das hipotecas deriva-se do capital do início e dos
     pagamentos (credito.js:acertarCreditos), e sobre a base já fundida: uma
     casa gravada por cima noutro aparelho traz o outstanding de antes da
     prestação que um terceiro registou. O retrato fica com o que o servidor
     tem, e por isso a casa corrigida sobe no envio seguinte — o servidor
     também fica certo. */
  acertarCreditos(db);
  seloAplicado = selo || ''; resumoAplicado = resumoSt || '';
  ligou();
  saveSnap(); saveBases();
  try { localStorage.setItem(LS_OWNER, quem); } catch (e) {}
  rawSet(KEY, JSON.stringify(db));
  /* os lembretes do telemóvel foram agendados no arranque, com o que estava
     no aparelho: uma renda confirmada noutro lado ainda avisava no dia certo,
     porque isto grava com rawSet e não com save(). Refazem-se com o estado
     que acabou de chegar (é adiado 400 ms lá dentro, não custa nada). */
  try { scheduleReminders(); } catch (e) {}
  applyLocalTheme(); buildNav(); render();
  seloDaLeitura();
  avisarQuotasQueNaoVieram(quotasPerdidas);
  schedulePush(); // envia o que ainda faltar no servidor
}

// Se a pessoa está a escrever num campo (de texto, uma área de texto, algo
// editável): a leitura de fundo não repinta por baixo dela — um campo das
// Definições, que só grava ao sair, era refeito a meio da frase.
// Devolve: true/false.
function aEscreverNumCampo() {
  try {
    var el = document.activeElement;
    if (!el || el === document.body) return false;
    if (el.isContentEditable) return true;
    var t = String(el.tagName || '').toUpperCase();
    if (t === 'TEXTAREA') return true;
    return t === 'INPUT' && !/^(checkbox|radio|button|submit|reset|range|file|color|image|hidden)$/i.test(el.type || '');
  } catch (e) { return false; }
}

/* Pede o estado ao servidor. Com condicional, manda o selo do último estado
   aplicado (If-None-Match): se nada mudou, o servidor responde 304 sem corpo
   e poupa a resposta e a reconstrução da base — mas não as leituras na D1: o
   servidor lê as linhas todas antes de calcular o selo. O que poupa leituras
   é ler menos vezes (intervaloDeLeitura). A primeira leitura da página nunca é
   condicional: o CW.state (cargos, ligações, pedidos) só vive em memória.
   Enquanto não falha, conta como leitura a caminho (tectoDaEspera): uma que
   respondeu está a caminho até ser aplicada, porque no arranque a aplicação
   espera pelo /api/me (cloud/entrada.js).
   Recebe: condicional — verdadeiro para mandar o selo, se o houver.
   Devolve: Promise com {estado, selo, resumo}, ou {naoMudou: true} num 304. */
function pedirEstado(condicional) {
  var cab = {}, este = estadoNoAr = {};
  if (condicional && seloAplicado) cab['If-None-Match'] = seloAplicado;
  return api('GET', '/api/state', undefined, { headers: cab, comSelo: true }).catch(function (e) {
    if (estadoNoAr === este) { estadoNoAr = null; tectoDaEspera(); }
    throw e;
  });
}

// O servidor está como estava no último estado aplicado: não há nada para
// refazer nem para repintar. Se esta leitura era uma tentativa de ligar (a
// última conversa tinha falhado por falta de rede), o «A ligar» acaba em
// «Guardado» — e vê-se se há por enviar. As bases por migrar à espera de
// uma leitura (migracoesPorLer: as definições, um contrato) têm-na: o
// servidor não mudou desde a base que o último estado lhes deu, e ela volta
// a valer.
// Devolve: nada.
function estadoIgual() {
  if (migracoesPorLer) {
    migracoesPorLer = false;
    if (migracoesLidasEm) { migracoesLidasEm = Date.now(); schedulePush(); }
  }
  if (!ligou()) return;
  seloDaLeitura();
  schedulePush();
}

/* Lê o estado depois de uma ação que o servidor já confirmou e que o ecrã já
   mostra (aposAcao, cloud/grupos.js:aposAcaoNoGrupo): a leitura só traz o que a app não
   podia saber (as quotas, os imóveis que se deixaram de ver). É inteira, sem
   o selo do último estado: o que está na base já não é o que esse estado
   trouxe. E uma leitura que já ia a caminho deixa de valer: respondia com o
   estado de antes da ação e desfazia-a no ecrã até à leitura seguinte.
   Recebe: nada.
   Devolve: Promise que resolve quando a leitura acabar (nunca rejeita). */
function lerDepoisDaAcao() {
  mudancasDiretas++;
  seloAplicado = ''; resumoAplicado = '';
  // quem a chama não espera por ela: uma falha aqui ficava por apanhar
  leituraDaAcao = Promise.resolve(pullNow(true)).catch(function () {});
  return leituraDaAcao;
}

/* O que se faz depois de cada ação que o servidor confirmou e que não passa
   pelo envio (os colaboradores, as contas ligadas, as quotas, o controlo de
   um imóvel, sair dele): muda já a base e o estado em memória com o que a
   resposta diz, grava, repinta, e só depois lê o estado, por trás
   (lerDepoisDaAcao). Ler tudo demora segundos numa conta cheia, e o aviso
   dizia «feito» com o ecrã ainda por mudar (KAN-574, KAN-576). Se essa
   leitura falhar, o ecrã já está certo e o ciclo seguinte lê.
   Recebe: mudar (opcional) — função que recebe o CW.state e o altera (e à
   base, db); sem ela, só repinta e lê.
   Devolve: Promise que resolve quando a leitura acabar (nunca rejeita). */
function aposAcao(mudar) {
  if (typeof mudar === 'function') mudar(CW.state);
  save(); buildNav(); render();
  return lerDepoisDaAcao();
}

/* Uma lista do estado em memória, sempre com forma: um estado de um servidor
   de antes pode não trazer o campo.
   Recebe: onde — o objeto que a tem (CW.state, ou uma parte dele); campo — o nome.
   Devolve: a lista (a própria, para se mexer nela). */
function listaDoEstado(onde, campo) {
  if (!Array.isArray(onde[campo])) onde[campo] = [];
  return onde[campo];
}

/* Os imóveis de que saí (ou que deixei de receber) saem já da base, com tudo
   o que é deles: os contratos, os movimentos, os planeados, as visitas e as
   fichas dos inquilinos presas a eles. As fichas têm de ir junto: uma presa
   a um imóvel que já não está na base passava a ser minha e subia
   (exportEntities). O retrato e as bases deles esquecem-se, para o envio
   seguinte não tomar a falta por um apagar meu: os registos ficam com o dono.
   Os imóveis saem também das casas recebidas de cada ligação e dos pedidos
   de transferência que me chegaram. O CW.state.houses fica como está até à
   leitura: é por ele que o pushNow sabe que a casa é de outra pessoa.
   Recebe: ids — os ids dos imóveis (array).
   Devolve: nada — mexe em db e em CW.state; quem chama repinta e lê (aposAcao). */
function casasQueDeixei(ids) {
  var sai = function (id) { return !!id && ids.indexOf(id) > -1; };
  var fica = function (lista, casaDe) { return (lista || []).filter(function (x) { return !sai(casaDe(x)); }); };
  var doImovel = function (x) { return x.propertyId; };
  db.properties = fica(db.properties, function (p) { return p.id; });
  db.contracts = fica(db.contracts, doImovel);
  db.transactions = fica(db.transactions, doImovel);
  db.visits = fica(db.visits, doImovel);
  db.recurring = fica(db.recurring, function (r) { return r.tx && r.tx.propertyId; });
  db.tenants = fica(db.tenants, casaDaFicha);
  if (sai(dashProp)) dashProp = '';
  if (sai(txProp)) txProp = '';
  Object.keys(snap).forEach(function (k) { if (sai(parseKey(k).houseId)) delete snap[k]; });
  [bases, basesPorEnviar].forEach(function (b) {
    Object.keys(b).forEach(function (k) { if (sai(k) || sai(parseKey(k).houseId)) delete b[k]; });
  });
  saveSnap(); saveBases();
  listaDoEstado(CW.state, 'connections').forEach(function (c) { c.peerShares = (c.peerShares || []).filter(function (h) { return !sai(h); }); });
  var t = CW.state.transfers;
  if (t && Array.isArray(t.incoming)) {
    t.incoming = t.incoming.filter(function (l) { l.houses = (l.houses || []).filter(function (h) { return h && !sai(h.id); }); return l.houses.length > 0; });
  }
}

/* Um imóvel em que se pôs já o que o servidor acabou de gravar nos campos que
   só ele escreve (CAMPOS_DO_SERVIDOR: os de fora e o histórico das quotas): a
   base deste aparelho fica com os mesmos, senão o envio seguinte mandava-os
   como uma edição feita aqui.
   Recebe: hid — o id do imóvel.
   Devolve: nada — mexe em bases. */
function camposDoServidorAqui(hid) {
  var p = prop(hid), b = bases[chaveDaBase('h:' + hid)];
  if (!p || !b) return;
  var c = stripHouse(p);
  CAMPOS_DO_SERVIDOR.forEach(function (k) { if (c[k] === undefined) delete b[k]; else b[k] = c[k]; });
}

// Lê o estado do servidor e adota-o. Com um modal aberto, ou alguém a
// escrever num campo, não faz nada (para não pisar uma edição a meio), salvo
// com force. Se uma ação mudou o servidor enquanto esta leitura ia a caminho
// (lerDepoisDaAcao), o que ela traz é de antes: não se aplica, e quem
// esperava por ela espera pela leitura da ação. Se nada mudou — um 304 ao selo, ou a mesma resposta que o
// último estado aplicado —, não refaz a base nem repinta: conta como leitura.
// Depois de uma falha a leitura é uma tentativa de ligar e o selo diz «A
// ligar» enquanto ela dura (tentarLigar); falhas põem-no a 'off'.
// Recebe: force (opcional) — verdadeiro para ler mesmo com um modal aberto.
// Devolve: Promise que resolve quando a leitura acabar (nunca rejeita).
function pullNow(force) {
  if (!CW.user) return Promise.resolve();
  if (!force && (modalStack.length || aEscreverNumCampo())) return Promise.resolve();
  var quem = CW.user.id, vez = mudancasDiretas;
  tentarLigar();
  return pedirEstado(true).then(function (x) {
    if (!CW.user || CW.user.id !== quem) return;   // a sessão mudou entretanto: o estado já não é de ninguém
    if (vez !== mudancasDiretas) return leituraDaAcao;
    lastPull = Date.now();
    if (x.naoMudou || (x.resumo && x.resumo === resumoAplicado)) return estadoIgual();
    applyState(x.estado, x.selo, x.resumo);
  }).catch(leituraFalhou);
}

/* Uma leitura do estado que não chegou: sem ligação, e acaba a espera. Se foi
   a app a cancelá-la por a sessão estar a mudar (estadosACaminho), não é falta
   de rede: o ciclo seguinte lê outra vez.
   Recebe: e — o erro. Devolve: nada. */
function leituraFalhou(e) {
  if (e && e.cancelado) return;
  caiuALigacao(); fimDaEspera();
}

// Guarda o momento de um toque, de uma tecla ou de um scroll: é por ele que o
// intervaloDeLeitura sabe se há alguém a usar a app.
// Devolve: nada.
function marcarAtividade() { ultimaAtividade = Date.now(); }

/* De quanto em quanto tempo se lê o estado agora: o PULL_MS com alguém a
   usar a app, mais espaçado quanto mais tempo ela estiver parada
   (PULL_INATIVO).
   Recebe: agora (opcional) — o instante, em ms (para os testes).
   Devolve: o intervalo em ms. */
function intervaloDeLeitura(agora) {
  var parado = (agora || Date.now()) - ultimaAtividade;
  for (var i = 0; i < PULL_INATIVO.length; i++) if (parado > PULL_INATIVO[i][0]) return PULL_INATIVO[i][1];
  return PULL_MS;
}

/* O dia em que o ecrã foi desenhado ('AAAA-MM-DD'; vazio antes do primeiro
   desenho): o render escreve-o, e o virarDia compara-o com o de hoje. */
var diaDesenhado = '';

/* A app aberta de um dia para o outro: se o dia mudou desde o último desenho,
   redesenha o ecrã, e com ele o ano, o mês, os atrasos e os prazos passam aos
   de hoje (KAN-586). Não recarrega: os números leem o relógio ao desenhar, e o
   que a pessoa escolheu (o ano, o mês, os filtros, a página) fica. Com uma
   janela aberta, alguém a escrever ou a app escondida, o desenho espera: o
   syncCycle volta a chamá-lo a cada 30 segundos e ao voltar à frente. O ano
   acerta-se já, para o que se abrir entretanto. Não precisa de rede.
   Devolve: nada. */
function virarDia() {
  acertarAno();
  if (!diaDesenhado || today() === diaDesenhado) return;
  if (document.hidden || modalStack.length || aEscreverNumCampo()) return;
  buildNav(); render();
}

// Um ciclo: redesenha se o dia mudou (virarDia), envia o que houver e, se a
// última leitura já passou o intervalo (intervaloDeLeitura) e nada está a ser editado, volta a ler. Sem ligação,
// cada ciclo é uma nova tentativa, sem esperar pelo intervalo — que depois
// de uma hora parada é de meia hora, e o selo ficava vermelho esse tempo todo
// com a rede já de volta —, salvo se o envio deste ciclo já tentou. Com o
// separador escondido só envia: ninguém está a ver, e voltar à frente lê.
// As bases por migrar que o envio deixou à espera de uma leitura
// (migracoesPorLer: as definições, um contrato) leem-se já, sem esperar pelo
// intervalo.
// Devolve: nada — dispara o push (e talvez o pull) e segue.
function syncCycle() {
  if (!CW.user) return;
  // trancado pelo ecrã de atualização forçada: uma versão velha demais para
  // se usar é velha demais para escrever (cloud/novidades.js:gateAtualizar)
  if (CW.trancado) return;
  virarDia();
  var desde = Date.now();
  pushNow().then(function () {
    enviarRepostos();   // os anexos de uma cópia que ainda não chegaram à conta
    if (document.hidden || modalStack.length || aEscreverNumCampo()) return;
    var ler = semLigacao ? ultimaTentativa < desde : Date.now() - lastPull > intervaloDeLeitura();
    if (ler || migracoesPorLer) {
      pullNow();
      if (typeof incLer === 'function') incLer(INC.espaco);   // o incidente da equipa (incidente.js), à boleia desta leitura
    }
  });
}

/* ---------------- arranque de sessão ---------------- */

/* Arranque da sessão: a primeira leitura ao servidor, fundida com o que o
   aparelho tem (applyState: o que ficou por enviar da sessão anterior fica
   por cima do servidor e sobe a seguir; a migração de quem usava a app sem
   conta, com o servidor vazio, sobe o que tinha). Liga, uma vez por página,
   o ciclo de 30s, as sincronizações ao voltar online ou à frente (com a
   versão mínima, versaoMinimaAoVoltar), e o envio imediato do que estava
   agendado quando a app vai para segundo plano.

   O `pedido` é a leitura já em curso, quando quem chama a mandou adiantar (o
   entrada.js dispara-a ao mesmo tempo que o /api/me, em vez de esperar por
   ele). Adianta-se o PEDIDO e não a APLICAÇÃO: o corpo do .then continua a
   correr onde sempre correu, depois do /api/me e depois do seed() dos dados
   de exemplo. É essa distinção que torna isto seguro — aplicar mais cedo
   apanhava o exemplo por gravar, e a migração do applyState (servidor vazio,
   dados locais) decidia com uma fotografia do db anterior ao seed.
   Recebe: pedido (opcional) — a promessa do pedirEstado já disparada; sem
   ela, pede aqui.
   Devolve: nada — dispara a primeira leitura e deixa os ciclos armados. */
function startSync(pedido) {
  loadSnap();
  var quem = CW.user ? CW.user.id : '';
  // a primeira leitura é a primeira tentativa de ligar: «A ligar» até ela acabar
  tentarLigar();
  (pedido || pedirEstado(false)).then(function (x) {
    if (!CW.user || CW.user.id !== quem || !x || x.naoMudou) return;
    lastPull = Date.now();
    applyState(x.estado, x.selo, x.resumo);
  }).catch(leituraFalhou);
  if (startSync._armado) return;   // entrar de novo na mesma página não arma um segundo ciclo
  startSync._armado = 1;
  setInterval(syncCycle, 30000);
  // ao voltar a rede e à frente, a versão mínima também (versaoMinimaAoVoltar)
  window.addEventListener('online', function () { versaoMinimaAoVoltar(); syncCycle(); });
  window.addEventListener('pagehide', despacharJa);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) despacharJa(); else { marcarAtividade(); versaoMinimaAoVoltar(true); syncCycle(); }
  });
  ['pointerdown', 'keydown', 'scroll'].forEach(function (ev) {
    document.addEventListener(ev, marcarAtividade, { capture: true, passive: true });
  });
}

/* ---------------- rede de segurança à entrada ---------------- */

/* Rede de segurança contra dados envenenados: a app escreve ids em dezenas
   de atributos e handlers, por isso qualquer registo cujo id não seja o
   formato que a app gera é deitado fora à entrada — venha ele do servidor,
   de uma cópia de segurança ou de um ficheiro importado. */
var SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
var SAFE_DATE = /^\d{4}-\d{2}-\d{2}$/;
var safe = function (o) { return !!o && SAFE_ID.test(String(o.id == null ? '' : o.id)); };

/* Deita fora, à entrada, tudo o que tenha id fora do formato que a app gera —
   registos e sub-listas das casas — e limpa as datas fora do ISO. Altera e
   devolve o próprio objeto.
   Recebe: d — a base de dados (com a forma de db) a filtrar; aguenta null.
   Devolve: o mesmo objeto d, já filtrado (ou o que veio, se vier vazio). */
function dropUnsafe(d) {
  if (!d) return d;
  ['contracts', 'transactions', 'recurring', 'templates', 'groups', 'owners', 'tenants'].forEach(function (k) {
    if (Array.isArray(d[k])) d[k] = d[k].filter(safe);
  });
  if (Array.isArray(d.properties)) {
    d.properties = d.properties.filter(safe);
    d.properties.forEach(function (p) {
      ['rooms', 'loans', 'photos'].forEach(function (k) {
        if (Array.isArray(p[k])) p[k] = p[k].filter(safe);
      });
      (p.loans || []).forEach(function (l) {
        if (Array.isArray(l.files)) l.files = l.files.filter(safe);
        // os produtos facultativos da hipoteca: o id vai para os ids dos campos e das ações do formulário
        if (Array.isArray(l.produtos)) l.produtos = l.produtos.filter(safe);
      });
    });
  }
  // datas entram cruas em texto: fora do formato ISO, não são datas
  (d.transactions || []).forEach(function (t) { if (t.date && !SAFE_DATE.test(t.date)) t.date = ''; });
  (d.recurring || []).forEach(function (r) {
    ['next', 'until', 'end'].forEach(function (k) { if (r[k] && !SAFE_DATE.test(r[k])) r[k] = ''; });
  });
  (d.contracts || []).forEach(function (c) {
    ['start', 'end'].forEach(function (k) { if (c[k] && !SAFE_DATE.test(c[k])) c[k] = ''; });
  });
  return d;
}
dropUnsafe(db);

/* ---------------- repor uma cópia com sessão ----------------
   Repor uma cópia antiga com sessão iniciada substituía a base inteira, e o
   envio seguinte apagava no servidor tudo o que a cópia não trazia — as
   rendas que o comproprietário registou depois dela, as dos outros
   aparelhos — e, na fusão a três, os valores antigos da cópia ganhavam (a
   cessação de um contrato voltava a vazia, e a Declaração do outro dono
   perdia as rendas). A reposição é registo a registo
   (copias.js:planoDaReposicao), com as regras daqui (regrasDaReposicao): lê
   a conta primeiro; o que o servidor tem mais recente do que a cópia fica
   como está; o que é de uma casa com outras pessoas (de outro dono, de
   colaboração, com comproprietários ou colaboradores) ou que outra conta
   criou ou escreveu nunca sai; o que a cópia tem e a conta já não tem volta,
   salvo o que outra conta criou numa casa com outras pessoas. E o envio que
   se segue não manda o «del» dessas chaves, mesmo que a conta tenha mudado
   entretanto (reposicaoArmada). */

/* O instante do servidor até onde este aparelho leu: a escrita mais recente
   do último estado (casas, registos, dados da conta). Vai no cabeçalho de
   cada cópia (cabecalhoDaCopia): o que o servidor escreveu depois é mais
   recente do que a cópia, medido pelo relógio do servidor (o do aparelho
   pode estar adiantado ou atrasado).
   Recebe: st (opcional) — o estado (CW.state por omissão).
   Devolve: os milissegundos, ou 0 sem nada lido. */
function servidorLidoAte(st) {
  st = st || CW.state || {};
  var m = 0;
  [st.houses, st.records, st.userRecords].forEach(function (l) {
    (l || []).forEach(function (x) { var t = Number(x && x.updatedAt) || 0; if (t > m) m = t; });
  });
  return m;
}

var _cabecalhoDaCopia = cabecalhoDaCopia;
/* O cabeçalho da cópia de segurança com sessão: o da base (copias.js) e,
   com um estado lido, o servidorAte (servidorLidoAte), que a reposição usa
   como fronteira do que é mais recente do que a cópia.
   Recebe: nada.
   Devolve: {feitaEm, servidorAte?}. */
cabecalhoDaCopia = function () {
  var c = _cabecalhoDaCopia();
  if (CW.user && CW._pulled) { var t = servidorLidoAte(); if (t) c.servidorAte = t; }
  return c;
};

/* O kind de cada lista da base (o inverso de listaDe), para a chave de
   entidade de um registo (entidadeNaReposicao). */
var KINDS_DAS_LISTAS = { contracts: 'contract', transactions: 'tx', recurring: 'rec', visits: 'visit', tenants: 'tenant', templates: 'tpl', groups: 'group' };

/* A chave de entidade de um registo da base, como a do entidadeDe: o mesmo
   registo em r: e em u: é a mesma entidade.
   Recebe: lista — a lista da base ('properties', 'contracts', …, ou
   'owners' para o meu perfil e 'settings' para as definições); x — o registo.
   Devolve: 'h:<id>', '<kind>:<id>', 'profile:main' ou 'settings:main'. */
function entidadeNaReposicao(lista, x) {
  if (lista === 'properties') return 'h:' + (x && x.id);
  if (lista === 'owners') return 'profile:main';
  if (lista === 'settings') return 'settings:main';
  return KINDS_DAS_LISTAS[lista] + ':' + (x && x.id);
}

/* O que o servidor sabe de cada entidade, para a reposição: quando a
   escreveu (pela chave de entidade; a ficha que vem em duas chaves fica com
   a escrita mais recente), que casas têm outras pessoas (de outro dono, de
   colaboração, com comproprietários ou com colaboradores), as de
   colaboração, e que registos outra conta criou ou escreveu.
   Recebe: st — o estado.
   Devolve: {em: {chave: ms}, comOutros: {casa: true}, colab: {casa: true},
   deOutros: {chave: true}}. */
function indiceDaReposicao(st) {
  var eu = CW.user ? CW.user.id : '';
  var em = {}, comOutros = {}, colab = {}, deOutros = {};
  var poe = function (k, t) { t = Number(t) || 0; if (!(k in em) || t > em[k]) em[k] = t; };
  (st.houses || []).forEach(function (h) {
    poe('h:' + h.id, h.updatedAt);
    if (h.collab) colab[h.id] = true;
    if (!h.mine || h.collab || (h.participants || []).length > 1 || (h.collaborators || []).length) comOutros[h.id] = true;
  });
  (st.records || []).forEach(function (r) {
    var k = r.kind + ':' + r.id;
    poe(k, r.updatedAt);
    if ((r.createdBy && r.createdBy !== eu) || (r.author && r.author !== eu)) deOutros[k] = true;
  });
  (st.userRecords || []).forEach(function (r) { poe(r.kind + ':' + r.id, r.updatedAt); });
  return { em: em, comOutros: comOutros, colab: colab, deOutros: deOutros };
}

var _regrasDaReposicao = regrasDaReposicao;
/* As regras da reposição com sessão iniciada (copias.js:planoDaReposicao;
   o porquê no cabeçalho desta secção). Sem sessão, as da base: nenhumas.
   Recebe: quando — o instante da cópia (copias.js:instanteDaCopia: ms, do
   relógio do aparelho; servidorAte, do relógio do servidor).
   Devolve: null sem sessão; senão {eu, ler(), antes(), manter(lista, atual,
   daCopia), sair(lista, atual), voltar(lista, daCopia), manterDefinicoes(),
   depois()}. */
regrasDaReposicao = function (quando) {
  if (!CW.user) return _regrasDaReposicao(quando);
  var q = quando || {};
  /* a fronteira: até onde o aparelho da cópia tinha lido o servidor (o
     relógio do servidor) ou, numa cópia sem isso, quando se fez (o relógio
     do aparelho; desde a meia-noite, numa cópia só com o dia no nome) */
  var lim = Number(q.servidorAte) || Number(q.ms) || 0;
  var ix = null;
  var indice = function () { return ix || (ix = indiceDaReposicao(CW.state || {})); };
  /* O servidor tem a entidade mais recente do que a cópia: escrita depois da
     versão que a cópia tem (o _atServidor dela, pelo mesmo relógio), ou
     depois da fronteira; sem nada com que medir, conta como mais recente. O
     que o servidor não tem (por enviar daqui) também: não é a cópia que o
     desfaz. */
  var maisRecente = function (k, daCopia) {
    var at = indice().em[k];
    if (!at) return true;
    var dela = daCopia ? Number(daCopia._atServidor) || 0 : 0;
    if (dela) return at > dela;
    return !lim || at > lim;
  };
  return {
    eu: CW.user.id,
    // lê a conta primeiro: as regras medem pelo que o servidor tem agora
    ler: function () { return pullNow(true); },
    // o que impede repor agora (o texto do aviso), ou '' para seguir
    antes: function () {
      ix = null;
      if (CW.trancado) return 'Esta versão da app tem de ser atualizada antes de repor uma cópia.';
      if (!CW._pulled || semLigacao) return 'Para repor uma cópia com sessão iniciada, a app tem de ler a tua conta primeiro. Liga-te à internet e tenta outra vez.';
      return '';
    },
    // nas duas: fica a de agora numa casa de colaboração ou quando o servidor a tem mais recente
    manter: function (lista, atual, daCopia) {
      var h = casaNaReposicao(lista, atual);
      if (h && indice().colab[h]) return true;
      return maisRecente(entidadeNaReposicao(lista, atual), daCopia);
    },
    // só agora: sai o que é só meu, e que o servidor já tinha antes da cópia
    sair: function (lista, atual) {
      var h = casaNaReposicao(lista, atual), k = entidadeNaReposicao(lista, atual), i = indice();
      if ((h && i.comOutros[h]) || i.deOutros[k]) return false;
      return !maisRecente(k, null);
    },
    // só na cópia: volta, salvo uma casa que não era minha ou o que outra conta criou numa casa com outras pessoas
    voltar: function (lista, daCopia) {
      if (lista === 'properties') return !daCopia._sharedFrom && !daCopia._cargo && !daCopia._ownerUserId;
      var h = casaNaReposicao(lista, daCopia);
      return !(h && indice().comOutros[h] && daCopia._createdBy && daCopia._createdBy !== CW.user.id);
    },
    manterDefinicoes: function () { return maisRecente('settings:main', null); },
    depois: function () { armarReposicao(lim); },
  };
};

/* O envio que se segue a uma reposição com sessão (copias.js:bkLoad): as
   chaves que ela tirou (no retrato e fora da exportação), a fronteira da
   cópia e até quando vale. Só essas se vigiam, e só até um envio chegar ao
   servidor (pushNow) — ou dez minutos, sem rede: o que a pessoa apagar
   depois sai como sempre. null sem reposição por enviar. */
var reposicaoArmada = null;

/* Arma a vigia do envio da reposição (reposicaoArmada), com a base nova já
   posta e antes de gravar.
   Recebe: lim — a fronteira da cópia (ms; 0 sem ela).
   Devolve: nada. */
function armarReposicao(lim) {
  var map = exportEntities(), chaves = {};
  Object.keys(snap).forEach(function (k) { if (!(k in map)) chaves[k] = 1; });
  reposicaoArmada = { lim: lim || 0, chaves: chaves, ate: Date.now() + 600000 };
}

/* A vigia do envio da reposição, se ainda vale, com o índice do servidor de
   agora (indiceDaReposicao) — para o pushNow.
   Recebe: nada.
   Devolve: {lim, chaves, ate, ix}, ou null. */
function reposicaoEmCurso() {
  var a = reposicaoArmada;
  if (!a) return null;
  if (Date.now() > a.ate) { reposicaoArmada = null; return null; }
  a.ix = indiceDaReposicao(CW.state || {});
  return a;
}

/* Uma remoção que o envio da reposição não manda: de uma casa com outras
   pessoas, de um registo que outra conta criou ou escreveu, ou de uma
   entidade mais recente no servidor do que a cópia (sem fronteira, todas).
   Recebe: a — o que reposicaoEmCurso devolve; pk — a chave decomposta (parseKey).
   Devolve: true quando não sai. */
function protegidoNaReposicao(a, pk) {
  var i = a.ix, k = entidadeDe(pk);
  if ((pk.houseId && i.comOutros[pk.houseId]) || i.deOutros[k]) return true;
  return !a.lim || (i.em[k] || 0) > a.lim;
}

/* ---------------- as quotas de uma casa nova ----------------
   Uma casa que sobe pela primeira vez (a migração dos dados de quem usava a
   app sem conta, ou uma casa que volta ao repor uma cópia) leva os
   comproprietários sem conta e o histórico das quotas que o aparelho tinha;
   o servidor aceita-os validados (worker/src/lib/acesso.js:preserveOwnership)
   e deixa cair o que não passa. Se a casa voltar sem eles, diz-se: calado, a
   Declaração passava a contar a casa por inteiro, ou com as quotas de agora
   nos anos de antes. */

/* As casas novas enviadas com quotas escritas, à espera do estado seguinte:
   id -> {nome, fora, hist}. */
var casasNovasComQuotas = {};

/* Lembra uma casa nova que subiu com os de fora (uma lista, mesmo vazia) ou
   com períodos no histórico das quotas (pushNow).
   Recebe: id — o id da casa; d — a ficha que subiu.
   Devolve: nada. */
function lembrarQuotasDaCasaNova(id, d) {
  d = d || {};
  var fora = Array.isArray(d.comproprietariosFora), hist = Array.isArray(d.quotasHist) && d.quotasHist.length > 0;
  if (id && (fora || hist)) casasNovasComQuotas[id] = { nome: String(d.name || ''), fora: fora, hist: hist };
}

/* As casas novas cujas quotas não voltaram no estado (applyState): os de
   fora vêm nulos, ou o histórico vem sem períodos, quando o aparelho os
   tinha. Cada casa lembrada sai da lista quando chega no estado.
   Recebe: st — o estado lido.
   Devolve: os nomes dessas casas (array). */
function quotasQueNaoVieram(st) {
  var nomes = [];
  (st.houses || []).forEach(function (h) {
    var e = casasNovasComQuotas[h.id];
    if (!e) return;
    delete casasNovasComQuotas[h.id];
    var d = fusaoObjeto(h.data) ? h.data : {};
    var semFora = e.fora && !Array.isArray(d.comproprietariosFora);
    var semHist = e.hist && !(Array.isArray(d.quotasHist) && d.quotasHist.length);
    if (semFora || semHist) nomes.push(e.nome || String(d.name || '') || 'uma casa');
  });
  return nomes;
}

/* O aviso das quotas que não voltaram (quotasQueNaoVieram), uma vez.
   Recebe: nomes — os nomes das casas.
   Devolve: nada. */
function avisarQuotasQueNaoVieram(nomes) {
  if (!nomes || !nomes.length) return;
  var onde = nomes.length === 1 ? nomes[0] : nomes.length === 2 ? nomes[0] + ' e em ' + nomes[1] : nomes[0] + ' e em mais ' + (nomes.length - 1) + ' casas';
  try {
    toast('As quotas que tinhas escritas em ' + onde + ' não vieram: confirma-as na ' + (nomes.length === 1 ? 'ficha do imóvel.' : 'ficha de cada imóvel.'), { ms: 8000 });
  } catch (e) {}
}

/* ---------------- embrulhos da base ----------------
   A base não sabe da nuvem: a nuvem embrulha-a por reatribuição (guarda a
   função anterior e põe outra no nome, que os onclick e o registo dos
   serviços resolvem na hora). Os que ligam a base à sincronização vivem aqui,
   no ficheiro dela: gravar agenda o envio, pintar pendura as decorações, e
   mudar de página lembra-a. */

// Cada gravação da base filtra os ids à entrada, grava e agenda o envio.
var _save = save;
save = function () {
  /* na vista da equipa (app/leitura.js) o save é o de sempre e é um ensaio:
     grava no localStorage da janela, que lá é memória, e o schedulePush não
     arma nada. O que se muda fica por cima de cada leitura do servidor (o
     applyState funde-o como o que está por enviar) e desaparece com a janela.
     Se o isolamento da janela falhou (app/leitura.js, bloqueada), não grava
     nada: o localStorage seria o verdadeiro */
  if (window.CW_LEITURA && window.CW_LEITURA.bloqueada) return;
  dropUnsafe(db);
  _save();
  schedulePush();
  // um contrato ou hipoteca que já vem de trás deixa meses por registar —
  // é dos Planeados (cloud/painel.js), e só com esse serviço ligado nesta conta
  clearTimeout(save._est);
  save._est = setTimeout(function () { try { if (servicoLigado('recurring') && typeof offerFill === 'function') offerFill(); } catch (e) {} }, 700);
};

var _render = render;
render = function () {
  acertarAno(); diaDesenhado = today();
  _render();
  try { decorateShared(); } catch (e) {}
  // os pendentes e a barra do painel vivem em cloud/painel.js (dos Planeados)
  try { if (servicoLigado('recurring') && typeof decoratePending === 'function') decoratePending(); } catch (e) {}
  try {
    if (CW.editMode && tab === 'dashboard' && typeof editBar === 'function') { view().classList.add('cw-edit'); editBar(); }
    if (typeof patchHdr === 'function') patchHdr();
  } catch (e) {}
};

/* Depois de cada render, pendura o selo «de <dono>» nos cartões dos imóveis
   que outra pessoa partilhou comigo (mexe no DOM já desenhado, sem
   re-render). Os selos do cargo («de <dono> · <cargo>», onde sou
   colaborador) e dos colaboradores («N colaboradores», nos meus) desenha-os
   a própria vista, com seloCargo e seloColaboradores (web/app/acessos.js).
   Devolve: nada — só acrescenta os selos ao DOM. */
function decorateShared() {
  (db.properties || []).forEach(function (p) {
    if (p._cargo || !p._sharedFrom) return;
    var texto = 'de ' + p._sharedFrom, titulo = 'Imóvel partilhado por ' + p._sharedFrom;
    var cards = document.querySelectorAll('[data-lp="prop:' + p.id + '"] .title');
    [].slice.call(cards).forEach(function (el) {
      if (el.querySelector('.cw-shared')) return;
      var b = document.createElement('span');
      b.className = 'badge grey cw-shared';
      b.style.marginLeft = '7px';
      b.textContent = texto;
      b.title = titulo;
      el.appendChild(b);
    });
  });
}

// Mudar de página no menu deve fechar qualquer modal aberto (imóvel,
// movimento, ...) em vez de o deixar por cima da página nova.
var _go = go;
go = function (id) {
  try { if (modalStack.length) closeAllModals(); } catch (e) {}
  try { if (CW.editMode && id !== 'dashboard') CW.exitEdit(true); } catch (e) {}
  // a barra de regresso só faz sentido enquanto se está nos Movimentos
  if (id !== 'transactions') CW._fromKpi = null;
  _go(id);
  rememberPage();
};

// recarregar a página devolve o utilizador ao sítio onde estava; abrir a app
// de novo (fechada, ou noutro separador) começa na visão geral. Por isso a
// página vive no sessionStorage, que é de cada sessão do separador e
// sobrevive ao recarregar, e não no localStorage, que sobrevivia a fechar.
var LS_PAGE = 'gi_page';
// Guarda em sessionStorage o separador atual (e a sub-página das definições), para o restorePage.
// Devolve: nada — grava no sessionStorage (e engole o erro, se ele não deixar).
function rememberPage() {
  try { sessionStorage.setItem(LS_PAGE, JSON.stringify({ tab: tab, set: setPage || '' })); } catch (e) {}
}
var _goSet = goSet;
/* Navegar dentro das Definições, a lembrar a página. A subpágina antiga dos
   Grupos é hoje uma aba das Casas: goSet('groups') — de um atalho, de uma
   ação antiga — vai para o separador, e não para uma subpágina sem porta.
   Recebe: p — a subpágina das Definições ('' volta ao menu).
   Devolve: nada — navega e grava a página. */
goSet = function (p) {
  if (p === 'groups') return go('groups');
  _goSet(p); rememberPage();
};

/* No arranque depois de recarregar, devolve o utilizador ao separador onde
   estava (o sessionStorage desta sessão); a app aberta de novo não tem página
   guardada e fica na visão geral. Ignora estados guardados que já não existem
   e não faz nada quando era só o painel inicial. A página guardada antes de
   os Grupos serem separador ({tab:'settings', set:'groups'}) abre o separador
   Grupos, nas Casas. A página que as versões anteriores deixavam no
   localStorage apaga-se, para não ficar lá esquecida.
   Devolve: nada — repõe o separador e repinta (ou não mexe em nada). */
function restorePage() {
  var s = null;
  try { localStorage.removeItem(LS_PAGE); } catch (e) {}
  try { s = JSON.parse(sessionStorage.getItem(LS_PAGE) || 'null'); } catch (e) {}
  if (s && s.tab === 'settings' && s.set === 'groups') s = { tab: 'groups', set: '' };
  if (!s || !s.tab || s.tab === 'dashboard' && !s.set) return;
  if (!TABS.some(function (t) { return t.id === s.tab; })) return;
  // um separador de um serviço desligado nesta conta não se restaura: fica-se no painel
  if (typeof separadorLigado === 'function' && !separadorLigado(s.tab)) return;
  tab = s.tab;
  setPage = s.tab === 'settings' ? (s.set || '') : '';
  buildNav(); render();
}
