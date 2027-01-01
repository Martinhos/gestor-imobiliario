// As permissões dos cargos: a lista canónica, as implicações entre elas, o
// que cada kind de registo exige, e as projeções que despem uma casa ou um
// registo para o que um cargo pode ver. Tudo puro — sem base, sem pedido —
// para o cliente (web/app/acessos.js) ter uma cópia igual e um teste as
// comparar. A regra da casa: o servidor decide, o cliente esconde.

// A lista canónica. A ordem é a ordem canónica: normalizarPerms devolve
// sempre nesta ordem, para duas listas iguais serem iguais em texto.
export const PERMS = [
  'tx.view', 'tx.add',
  'rec.view', 'rec.add',
  'visit.view', 'visit.add',
  'contract.view', 'contract.add',
  'tenant.view', 'tenant.add',
  'loan.view',
  'file.view', 'file.add',
  'report.view',
  'house.edit',
];

// O que cada permissão arrasta consigo. Aplica-se transitivamente:
// contract.add ⇒ rec.add ⇒ rec.view.
export const IMPLICA = {
  'tx.add': ['tx.view'],
  'rec.add': ['rec.view'],
  'visit.add': ['visit.view'],
  'contract.add': ['contract.view', 'rec.add'],
  'tenant.add': ['tenant.view'],
  'file.add': ['file.view'],
  'house.edit': ['loan.view', 'file.view'],
};

// kind de registo → prefixo da permissão (kind + '.view' para ver, '.add'
// para criar). Um kind fora daqui é 403 para qualquer colaborador.
export const KIND_PERM = { tx: 'tx', rec: 'rec', visit: 'visit', contract: 'contract', tenant: 'tenant' };

// Os cargos de exemplo que a UI oferece com «Usar este». Iguais no cliente
// (web/app/acessos.js), com a mesma forma: {nome, perms, sub}.
export const CARGOS_EXEMPLO = [
  { nome: 'Gestor de visitas',
    perms: ['visit.view', 'visit.add', 'tenant.view', 'tenant.add'],
    sub: 'Marca visitas e adiciona as fichas de quem quer arrendar.' },
  { nome: 'Contabilista',
    perms: ['tx.view', 'tx.add', 'rec.view', 'rec.add', 'contract.view', 'loan.view',
      'file.view', 'file.add', 'report.view'],
    sub: 'Regista movimentos e vê contratos, hipotecas e avaliação. Não mexe nas fichas.' },
  { nome: 'Ver tudo',
    perms: PERMS.filter((p) => p.endsWith('.view')),
    sub: 'Vê tudo sobre o imóvel, sem alterar nada.' },
];

// O nome de cada kind na frase de recusa («adicionar movimentos»).
const NOME_DO_KIND = { tx: 'movimentos', rec: 'planeados', visit: 'visitas', contract: 'contratos', tenant: 'inquilinos' };

// Uma permissão está na lista? Aceita um Set (o que acessoACasa devolve) ou
// um array (o que vem da base já normalizado).
// Recebe: perms — Set ou array de permissões; perm — a permissão a procurar.
// Devolve: true se está.
export function temPerm(perms, perm) {
  if (perms instanceof Set) return perms.has(perm);
  return Array.isArray(perms) && perms.includes(perm);
}

// O prefixo de permissão de um kind, sem cair no protótipo: 'constructor'
// vindo de fora devolvia uma função (docs/armadilhas.md).
// Recebe: kind — o kind do registo (texto vindo do cliente).
// Devolve: o prefixo ('tx', 'contract', ...) ou null quando o kind não tem cargo que o cubra.
export function permDoKind(kind) {
  return Object.prototype.hasOwnProperty.call(KIND_PERM, kind) ? KIND_PERM[kind] : null;
}

// Filtra pelo que existe em PERMS, aplica as implicações (transitivamente)
// e devolve na ordem canónica, sem repetidos. Lixo e não-strings caem.
// Recebe: lista — array de permissões, tal como vem do cliente (ou nada).
// Devolve: array de permissões válidas, com as implicadas, na ordem de PERMS.
export function normalizarPerms(lista) {
  const out = new Set();
  const poe = (p) => {
    if (out.has(p)) return;
    out.add(p);
    (IMPLICA[p] || []).forEach(poe);
  };
  (Array.isArray(lista) ? lista : []).forEach((p) => {
    if (typeof p === 'string' && PERMS.includes(p)) poe(p);
  });
  return PERMS.filter((p) => out.has(p));
}

// Pode ver os registos deste kind por inteiro?
// Recebe: perms — Set ou array de permissões; kind — o kind do registo.
// Devolve: true se tem KIND_PERM[kind] + '.view'.
export function podeVerKind(perms, kind) {
  const p = permDoKind(kind);
  return !!p && temPerm(perms, p + '.view');
}

// Pode criar registos deste kind (e editar/apagar os que criou)?
// Recebe: perms — Set ou array de permissões; kind — o kind do registo.
// Devolve: true se tem KIND_PERM[kind] + '.add'.
export function podeAddKind(perms, kind) {
  const p = permDoKind(kind);
  return !!p && temPerm(perms, p + '.add');
}

// Os registos deste kind chegam ao cliente, ainda que despidos? É podeVerKind
// mais o caso especial: contract.view traz os inquilinos dos contratos só
// com {id, name}.
// Recebe: perms — Set ou array de permissões; kind — o kind do registo.
// Devolve: true se algum registo deste kind vai na resposta.
export function kindVisivel(perms, kind) {
  return podeVerKind(perms, kind) || (kind === 'tenant' && temPerm(perms, 'contract.view'));
}

// Os kinds cujos registos se vão buscar à base para este cargo.
// Recebe: perms — Set ou array de permissões.
// Devolve: array de kinds (subconjunto das chaves de KIND_PERM), pode ser vazio.
export function kindsVisiveis(perms) {
  return Object.keys(KIND_PERM).filter((k) => kindVisivel(perms, k));
}

// Os campos da casa que só os donos escrevem (D08, D29, D33, D52): os
// comproprietários sem conta, o histórico das quotas, a venda e o
// subarrendamento. Um colaborador, mesmo com house.edit, não os muda
// (fundirCasa); os dois primeiros são quotas e nem os vê (projetarCasa). A
// afetação da caderneta (D71) é dado registal: vê-se e escreve-se como a
// morada.
const SO_DOS_DONOS = ['comproprietariosFora', 'quotasHist', 'vendido', 'subarrendamento'];

// Os campos da ficha do imóvel que só vão com uma permissão: os mesmos que o
// ecrã esconde sem ela (KAN-449). Sem loan.view, as hipotecas; sem
// file.view, as fotos; sem report.view, o valor de mercado, o de aquisição,
// o VPT e a data de aquisição (imovel.js:imvRegistais, o vRep); sem
// rec.view, as despesas fixas, o IMI, o condomínio, o seguro e o mês dele
// (imovel.js:imvFixas); sem house.edit, as notas, o anúncio e as tarefas.
// Uma só lista para a projeção e para a gravação (projetarCasa, fundirCasa),
// igual no cliente (web/app/acessos.js:CAMPOS_DA_CASA); um teste compara as
// duas e o que o ecrã esconde.
export const CAMPOS_DA_CASA = {
  'loan.view': ['loans'],
  'file.view': ['photos'],
  'report.view': ['value', 'purchase', 'vpt', 'purchaseDate'],
  'rec.view': ['imi', 'condominio', 'seguro', 'seguroMes'],
  'house.edit': ['notes', 'listing', 'tarefas'],
};

// O campo da ficha está fechado a este cargo (CAMPOS_DA_CASA)?
// Recebe: k — o nome do campo; perms — Set ou array de permissões.
// Devolve: true quando o cargo não tem a permissão de que o campo precisa.
function campoFechado(k, perms) {
  return Object.keys(CAMPOS_DA_CASA).some((p) => CAMPOS_DA_CASA[p].includes(k) && !temPerm(perms, p));
}

// A casa como um cargo a vê: sem os campos de CAMPOS_DA_CASA de cada
// permissão que o cargo não tem, e nunca as quotas (nem os comproprietários
// sem conta, nem o histórico delas). O que fica é o que qualquer colaborador
// vê: nome, morada, quartos, dados oficiais (a afetação incluída), a venda
// e o subarrendamento.
// Recebe: data — o JSON da casa já interpretado (objeto); perms — Set ou array.
// Devolve: um objeto novo, despido; data não é alterado.
export function projetarCasa(data, perms) {
  const d = Object.assign({}, data && typeof data === 'object' ? data : {});
  delete d.ownerShares;
  delete d.comproprietariosFora;
  delete d.quotasHist;
  Object.keys(d).forEach((k) => { if (campoFechado(k, perms)) delete d[k]; });
  return d;
}

// Um registo como um cargo o vê: inteiro quando vê o kind; um inquilino sem
// tenant.view mas com contract.view fica em {id, name}; o resto não vai.
// Recebe: kind — o kind do registo; data — o JSON já interpretado (objeto);
// perms — Set ou array de permissões.
// Devolve: o objeto a enviar (o próprio data, ou o {id, name}), ou null
// quando o registo não pode ir.
export function projetarRegisto(kind, data, perms) {
  if (podeVerKind(perms, kind)) return data;
  if (kind === 'tenant' && temPerm(perms, 'contract.view')) {
    return { id: data && data.id, name: (data && data.name) || '' };
  }
  return null;
}

// A ficha do imóvel que um colaborador com house.edit grava, fundida sobre a
// que está na base: só entram os campos que o cargo pode ver (CAMPOS_DA_CASA)
// — o cliente dele não tem o valor de mercado, o IMI nem as hipotecas, e
// gravar a casa inteira punha zeros por cima do que o dono escreveu. Donos e quotas nunca entram,
// nem os campos SO_DOS_DONOS (os comproprietários sem conta, o histórico das
// quotas, a venda e o subarrendamento): ficam como estão na base.
// Recebe: existenteStr — o JSON da casa na base, em texto; incoming — o
// objeto que o cliente mandou (já passado por cleanData); perms — Set ou array.
// Devolve: um objeto novo com a casa fundida, pronto a gravar.
export function fundirCasa(existenteStr, incoming, perms) {
  let base = {};
  try { const ex = JSON.parse(existenteStr); if (ex && typeof ex === 'object') base = ex; } catch (e) {}
  const out = Object.assign({}, base);
  const bloqueado = (k) =>
    k === 'ownerIds' || k === 'ownerShares' || SO_DOS_DONOS.includes(k) || campoFechado(k, perms);
  Object.keys(incoming || {}).forEach((k) => { if (!bloqueado(k)) out[k] = incoming[k]; });
  return out;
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
export function fusaoObjeto(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/* Dois valores de JSON iguais, sem olhar à ordem das chaves dos objetos. Uma
   chave com undefined conta como ausente.
   Recebe: a, b — os valores; n (opcional) — a profundidade a que se vai.
   Devolve: true quando são iguais (fundo de mais conta como diferentes). */
export function fusaoIguais(a, b, n) {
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
export function fusaoChave(x) {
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
export function fusaoIndice(l) {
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
export function fusaoOrdem(primeira, segunda, fica) {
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
export function fusaoLista(base, chega, atual, n) {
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
export function fusaoValor(base, chega, atual, n) {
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
export function fundirTres(base, chega, atual) {
  return fusaoValor(base, chega, atual, 0);
}
// </fusao>

/* A casa — ou o registo, de uma casa ou da conta — que um envio grava,
   fundida com a que está na base (fundirTres). A base vem do cliente só com
   os campos que ele mudou (os outros, iguais ao que manda, não seguem: poupa
   metade do pedido); um campo que a base tinha vazio vem a null, e um que ele
   removeu vem com o valor que a base lhe dava (e sai). Sem base (um cliente
   de antes da fusão, ou um pedido REST sem ela), nada sai e os campos que
   chegam ganham — o envio de uma cópia velha não apaga as fotos, as tarefas
   ou os documentos que outra conta adicionou. Um campo que não chega e que a
   base não tinha nunca sai (um colaborador não recebe o que o cargo não vê).
   Recebe: existenteStr — o JSON guardado, em texto; chega — o objeto que o
   cliente mandou (já passado por cleanData); base — os campos da base que
   mudaram (objeto já limpo), ou undefined.
   Devolve: um objeto novo, fundido, pronto a gravar. */
export function fundirCasaComBase(existenteStr, chega, base) {
  let atual = {};
  try { const ex = JSON.parse(existenteStr); if (fusaoObjeto(ex)) atual = ex; } catch (e) {}
  const b = fusaoObjeto(base) ? Object.assign({}, chega, base) : undefined;
  const out = fundirTres(b, chega, atual);
  return out === atual ? Object.assign({}, atual) : out;
}

// Os campos de um planeado que confirmar, silenciar, recusar e começar a
// partir de hoje tocam — os únicos que um colaborador com rec.add pode mudar
// num planeado que não criou. O desde é o chão que o «Começar a partir de
// hoje» e o «Recusar desta vez» deixam (web/app/planeados.js:recDesde): sem
// ele, o cursor da renda do contrato voltava aos meses largados no arranque
// seguinte, no aparelho do dono e no de quem colabora.
const CAMPOS_DE_CONFIRMAR = ['next', 'until', 'muted', 'desde'];

// O planeado de outrem que um colaborador com rec.add grava, fundido sobre o
// que está na base: só next, until, muted e desde entram (o que confirmar,
// silenciar, recusar e começar a partir de hoje tocam); nome, cadência, montante, imóvel, contrato e o resto ficam como o
// dono os deixou. Uma reescrita com amount/propertyId/tx diferentes não dá
// erro — simplesmente não tem efeito nesses campos, e o put do cliente que
// manda o planeado inteiro com o next avançado continua a passar.
// Recebe: existenteStr — o JSON do planeado na base, em texto; incoming — o
// objeto que o cliente mandou (já passado por cleanData).
// Devolve: um objeto novo com o planeado fundido, pronto a gravar; quando o
// JSON guardado não se lê, o próprio incoming (não há nada a preservar).
export function fundirPlaneado(existenteStr, incoming) {
  let base = null;
  try { const ex = JSON.parse(existenteStr); if (ex && typeof ex === 'object') base = ex; } catch (e) {}
  if (!base) return incoming;
  const out = Object.assign({}, base);
  CAMPOS_DE_CONFIRMAR.forEach((k) => {
    if (Object.prototype.hasOwnProperty.call(incoming || {}, k)) out[k] = incoming[k];
  });
  return out;
}

// Quantos dias tem um mês.
// Recebe: y — o ano (número); m — o mês 1-12 (número).
// Devolve: 28 a 31 (número).
function diasDoMes(y, m) {
  if (m === 2) return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28;
  return [4, 6, 9, 11].includes(m) ? 30 : 31;
}

// A data seguinte de um planeado pela cadência — a mesma aritmética do
// nextDate de web/app/planeados.js, em texto e sem Date (nunca toISOString:
// o worker não sabe o fuso de quem escreveu a data). Uma semana soma 7 dias;
// mês, trimestre e ano somam meses e prendem o dia ao último do mês de
// chegada (31 de janeiro + 1 mês = 28 ou 29 de fevereiro).
// Recebe: iso — a data de partida em AAAA-MM-DD (texto); every — a cadência:
// 'week', 'month', 'quarter' ou 'year' (qualquer outra conta como mês).
// Devolve: a data seguinte em AAAA-MM-DD, ou '' quando iso não tem essa forma.
export function proximaData(iso, every) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  let y = Number(m[1]), mes = Number(m[2]), dia = Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasDoMes(y, mes)) return '';
  if (every === 'week') {
    dia += 7;
    while (dia > diasDoMes(y, mes)) {
      dia -= diasDoMes(y, mes);
      mes += 1;
      if (mes > 12) { mes = 1; y += 1; }
    }
  } else {
    const n = every === 'year' ? 12 : every === 'quarter' ? 3 : 1;
    const total = mes - 1 + n;
    y += Math.floor(total / 12);
    mes = (total % 12) + 1;
    dia = Math.min(dia, diasDoMes(y, mes));
  }
  return y + '-' + String(mes).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
}

// Este planeado termina na próxima confirmação? É o que decide se um
// colaborador com rec.add pode apagar um planeado que não criou: o cliente
// (recAdvance) apaga-o quando é «uma só vez» ou quando o next seguinte passa
// o fim — e um del recusado ressuscitava o planeado ainda «por confirmar»,
// com o movimento a duplicar-se à segunda confirmação. Um planeado sem fim,
// ou cujo fim ainda não chegou, não termina — e esse continua a ser só do
// dono. Sem next legível não se sabe: não termina.
// Recebe: data — o JSON do planeado já interpretado (objeto; olha para every,
// next e end).
// Devolve: true quando every é 'once', ou quando há end e a data seguinte a
// next pela cadência é posterior a end.
export function planeadoTermina(data) {
  if (!data || typeof data !== 'object') return false;
  if (data.every === 'once') return true;
  if (typeof data.end !== 'string' || !data.end) return false;
  const seguinte = proximaData(data.next, data.every);
  return !!seguinte && seguinte > data.end;
}

/* De onde vem um planeado automático: o contrato de uma renda, a hipoteca de
   uma prestação. Um feito à mão, e os da ficha do imóvel (tx.propRec), não têm
   origem que um cargo esconda.
   Recebe: data — o JSON do planeado (objeto, ou null).
   Devolve: {perm, id} — a permissão que mostra a origem e o id dela —, ou null. */
function origemDoPlaneado(data) {
  const t = data && data.tx;
  if (!data || !data.auto || !t || typeof t !== 'object' || t.propRec) return null;
  // o contrato ganha ao tipo: é por ele, e não pelo kind, que a app o encontra (planeados.js:ctRecRepetidos)
  if (t.loanId || (t.kind === 'loan' && !t.contractId)) return { perm: 'loan.view', id: String(t.loanId || '') };
  return { perm: 'contract.view', id: String(t.contractId || '') };
}

/* Um colaborador pode apagar este planeado pelo que o cargo lhe mostra? Um
   automático, só quem vê de onde ele vem; e o de uma renda, só quem vê também os
   movimentos, que dizem se o contrato continua depois do termo
   (web/app/planeados.js:ctRendaDepoisDoTermo). Uma app de antes da KAN-588, num
   cargo que não mostra o contrato, tomava o planeado por órfão no arranque e
   mandava apagá-lo: a renda sumia ao dono, com a divisão e as notas. Aos outros
   só a base o deixa (planeadoSemRazao).
   Recebe: data — o JSON do planeado na base (objeto); perms — Set ou array
   de permissões.
   Devolve: true quando pode. */
export function podeApagarPlaneado(data, perms) {
  const o = origemDoPlaneado(data);
  return !o || (temPerm(perms, o.perm) && (o.perm !== 'contract.view' || temPerm(perms, 'tx.view')));
}

/* Um colaborador pode gravar este planeado com esta origem? Um automático
   novo, ou que passa a vir de outro contrato ou de outra hipoteca, só de quem
   a vê: a app cria-o a partir dela, e por isso nunca o faz noutro cargo. O que
   já lá está, com a mesma origem, grava-se: confirmá-lo é avançar a data.
   Recebe: antes — o JSON do planeado vivo na base (objeto, ou null num novo);
   dados — o que se vai gravar (objeto); perms — Set ou array de permissões.
   Devolve: true quando pode. */
export function podeCriarPlaneado(antes, dados, perms) {
  const o = origemDoPlaneado(dados), a = origemDoPlaneado(antes);
  return !o || temPerm(perms, o.perm) || (!!a && a.perm === o.perm && a.id === o.id);
}

// A forma de uma data AAAA-MM-DD inteira.
const DIA = /^\d{4}-\d{2}-\d{2}$/;

// Uma data AAAA-MM-DD, ou nada.
// Recebe: v — o valor. Devolve: o texto, ou ''.
const dia = (v) => (DIA.test(String(v || '')) ? String(v) : '');

// O mês que fica n meses depois de outro.
// Recebe: mes — 'AAAA-MM'; n — quantos meses (negativo para trás).
// Devolve: 'AAAA-MM'.
function mesMais(mes, n) {
  const t = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + n;
  return Math.floor(t / 12) + '-' + String((t % 12) + 1).padStart(2, '0');
}

// O dia de pagamento de um contrato num mês, preso ao último dia dele.
// Recebe: c — o contrato; mes — 'AAAA-MM'; campo — 'payDay' ou 'payDayTo'.
// Devolve: 'AAAA-MM-DD'.
function diaDePagar(c, mes, campo) {
  const de = Math.max(1, Math.min(31, Number(c.payDay) || 1));
  const d = campo === 'payDayTo' ? Math.max(de, Math.min(31, Number(c.payDayTo) || de)) : de;
  return mes + '-' + String(Math.min(d, diasDoMes(Number(mes.slice(0, 4)), Number(mes.slice(5, 7))))).padStart(2, '0');
}

/* O que uma receita de um contrato é para a conta das rendas. As categorias são
   de cada conta, e o servidor só conhece a marca do IRS (catIrs, que vale
   enquanto os nomes forem os dela) e os nomes de origem: o resto fica em dúvida.
   Recebe: t — {category, sub, catIrs} de uma receita.
   Devolve: 'sim', 'nao' ou 'talvez'. */
function ehRendaNaBase(t) {
  const cat = String(t.category || '').trim(), sub = String(t.sub || '').trim(), m = t.catIrs;
  const id = m && typeof m === 'object' && m.cat === cat && m.sub === sub ? String(m.id || '') : '';
  if (id) return id === 'rendas/caucao' || !/^rendas(\/|$)/.test(id) ? 'nao' : 'sim';
  if (sub === 'Caução') return 'nao';
  return !cat || cat === 'Rendas' ? 'sim' : 'talvez';
}

/* Arruma o que se leu da base para julgar os planeados de uma casa: os
   contratos vivos, os planeados vivos, e os meses de cada contrato com renda.
   Recebe: linhas — as da consulta (escritas.js:lerOrigens): {tipo: 'contract',
   'rec' ou 'tx', house_id, id, data}; num 'tx' o id é o do contrato e o data
   tem {mes, category, sub, catIrs, parcial}; casas — os ids das casas pedidas.
   Uma renda paga só em parte não fecha o mês, mas diz que o contrato continua
   (continuaDepoisDoTermo): fica à parte.
   Devolve: Map id da casa → {contratos, recs: Map id → objeto, pagos, talvez,
   parciais: Map contrato → Set de 'AAAA-MM'}. */
export function arrumarOrigens(linhas, casas) {
  const out = new Map(casas.map((id) => [id, { contratos: new Map(), recs: new Map(), pagos: new Map(), talvez: new Map(), parciais: new Map() }]));
  linhas.forEach((l) => {
    const b = out.get(l.house_id);
    let d = null;
    try { d = JSON.parse(l.data); } catch (e) {}
    if (!b || !d || typeof d !== 'object') return;
    if (l.tipo !== 'tx') { (l.tipo === 'rec' ? b.recs : b.contratos).set(l.id, d); return; }
    const q = ehRendaNaBase(d), onde = d.parcial ? b.parciais : q === 'sim' ? b.pagos : b.talvez;
    if (q === 'nao' || !d.mes) return;
    if (!onde.has(l.id)) onde.set(l.id, new Set());
    onde.get(l.id).add(d.mes);
  });
  return out;
}

// Os meses de um contrato com uma receita que é renda, ou que o pode ser.
// Recebe: b — as origens da casa (arrumarOrigens); cid — o id do contrato.
// Devolve: array de 'AAAA-MM'.
const mesesComRenda = (b, cid) => [...(b.pagos.get(cid) || []), ...(b.talvez.get(cid) || [])];

// O último dia de um contrato pelo que está escrito: o termo, ou o fim de uma
// renovação registada que vá para lá dele (web/app/irs.js:irsFimEfetivo).
// Recebe: c — o contrato. Devolve: 'AAAA-MM-DD', ou '' sem fim.
function termoDe(c) {
  const rs = ((c.fisco || {}).renovacoes), fins = (Array.isArray(rs) ? rs : []).map((r) => dia(r && r.fim));
  return dia(c.end) && [dia(c.end), ...fins].sort().pop();
}

/* O contrato continua depois do termo, pelo que está na base? Há uma receita
   dele num mês depois do fim escrito, mesmo paga só em parte, e ninguém o
   terminou (a mesma ideia de web/app/planeados.js:ctRendaDepoisDoTermo).
   Recebe: c — o contrato; cid — o id dele; b — as origens da casa.
   Devolve: true ou false. */
function continuaDepoisDoTermo(c, cid, b) {
  const fim = dia(c.end);
  if (!fim || c.active === false || dia(((c.fisco || {}).cessacao || {}).data)) return false;
  return [...mesesComRenda(b, cid), ...(b.parciais.get(cid) || [])].some((m) => m > fim.slice(0, 7));
}

/* O primeiro mês que o planeado da renda de um contrato pode pedir: o do início
   (depois das rendas antecipadas, ou o seguinte quando começa depois da janela
   de pagamento), o da compra da casa e o do «Começar a partir de hoje», o que
   vier depois. É o chão de web/app/planeados.js:syncContractRec.
   Recebe: c — o contrato; compra — a data de compra da casa ('' sem ela);
   desde — o chão do planeado ('' sem ele).
   Devolve: 'AAAA-MM', ou '' sem chão. */
function chaoDaRenda(c, compra, desde) {
  const ini = dia(c.start), adiantadas = Number(c.advance) > 0 ? Math.round(Number(c.advance)) : 0;
  const meses = [dia(desde).slice(0, 7)];
  if (ini) {
    const m = mesMais(ini.slice(0, 7), adiantadas);
    meses.push(!adiantadas && ini > diaDePagar(c, m, 'payDayTo') ? mesMais(m, 1) : m);
  }
  if (dia(compra)) {
    const m = compra.slice(0, 7);
    meses.push(diaDePagar(c, m, 'payDay') < compra ? mesMais(m, 1) : m);
  }
  return meses.sort().pop();
}

/* Este planeado automático já não tem razão de ser, pelo que está na base? O
   contrato ou a hipoteca já lá não estão, ou dizem por escrito que não o querem
   (terminado, sem renda, hipoteca paga, automático desligado); o termo passou e
   não há rendas de depois dele; a próxima data já passou do fim do contrato e a
   última renda dele está registada, ou foi dispensada pelo «desde»; ou há outro igual, que vai à frente dele. É o que a
   app do dono apagava ao abrir, e por isso qualquer cargo que grave planeados o
   pode apagar, seja de quem for: a resposta está na base e não no que a pessoa
   vê. Na dúvida, não.
   Recebe: rec — o JSON do planeado na base (objeto); id — o id dele; b — as
   origens da casa (arrumarOrigens); ficha — a ficha da casa (objeto); hoje —
   'AAAA-MM-DD'.
   Devolve: true ou false. */
export function planeadoSemRazao(rec, id, b, ficha, hoje) {
  const o = origemDoPlaneado(rec);
  if (!o || !o.id || !b || !ficha) return false;
  for (const [outro, r] of b.recs) {
    const x = outro !== id && origemDoPlaneado(r);
    if (x && x.perm === o.perm && x.id === o.id && String(r.next || '') >= String(rec.next || '')) return true;
  }
  if (o.perm === 'loan.view') {
    const l = (Array.isArray(ficha.loans) ? ficha.loans : []).find((x) => x && x.id === o.id);
    return !l || !(Number(l.outstanding) > 0) || l.autoRec === false;
  }
  const c = b.contratos.get(o.id);
  if (!c) return true;
  const acabou = dia(((c.fisco || {}).cessacao || {}).data);
  if (c.active === false || (acabou && acabou < hoje) || !(Number(c.rent) > 0) || c.autoRec === false) return true;
  const fim = acabou || termoDe(c);
  if (!fim || continuaDepoisDoTermo(c, o.id, b)) return false;
  if (fim < hoje) return true;
  if (!(dia(rec.next) > fim)) return false;
  const ultimo = diaDePagar(c, fim.slice(0, 7), 'payDay') <= fim ? fim.slice(0, 7) : mesMais(fim.slice(0, 7), -1);
  const desde = dia(rec.desde).slice(0, 7), dispensa = desde && desde <= mesMais(hoje.slice(0, 7), 1) ? rec.desde : '';
  return (b.pagos.get(o.id) || new Set()).has(ultimo) || ultimo < chaoDaRenda(c, ficha.purchaseDate, dispensa);
}

/* A origem deste planeado está viva nesta casa? Um planeado novo com o
   contrato de outra casa enganava a app do dono, que ficava com ele e largava o
   verdadeiro.
   Recebe: dados — o JSON do planeado (objeto); b — as origens da casa; ficha —
   a ficha da casa (objeto).
   Devolve: true quando está, ou quando o planeado não vem de lado nenhum. */
function origemViva(dados, b, ficha) {
  const o = origemDoPlaneado(dados);
  if (!o || !o.id) return true;
  if (!b) return false;
  return o.perm === 'loan.view' ? !!(ficha && Array.isArray(ficha.loans) && ficha.loans.some((l) => l && l.id === o.id)) : b.contratos.has(o.id);
}

/* Um colaborador pode dar a este contrato, ou a esta hipoteca, um planeado
   automático que ele ainda não tem? Só se a origem estiver viva nesta casa.
   Recebe: antes — o JSON do planeado vivo na base (objeto, ou null num novo);
   dados — o que se vai gravar (objeto); b — as origens da casa; ficha — a ficha
   da casa (objeto).
   Devolve: true quando pode. */
export function planeadoComOrigem(antes, dados, b, ficha) {
  const o = origemDoPlaneado(dados), a = origemDoPlaneado(antes);
  return (!!o && !!a && a.perm === o.perm && a.id === o.id) || origemViva(dados, b, ficha);
}

/* Um colaborador pode repor este planeado automático apagado, que outra pessoa
   criou? É o «Anular» depois de «Terminar» ou de «Apagar» o contrato: o planeado
   saiu por já não ter razão de ser (planeadoSemRazao), e volta a tê-la. Sem isto
   era recusado, e a app criava outro sem a divisão nem os comentários do dono.
   Pede o mesmo que criar um novo (ver a origem, e ela não ter outro), por isso
   não abre nada: só que o que volta é o do dono, com o que ele lá tinha. Uma
   prestação que o dono trocou por uma feita à mão não volta de um aparelho
   atrasado (web/app/planeados.js:syncLoanRec).
   Recebe: morto — o JSON do planeado apagado (objeto, ou null); dados — o que o
   cliente mandou (objeto); id — o id dele; b — as origens da casa; ficha — a
   ficha da casa (objeto); hoje — 'AAAA-MM-DD'; perms — Set ou array de
   permissões.
   Devolve: true quando pode. */
export function podeReporPlaneado(morto, dados, id, b, ficha, hoje, perms) {
  const o = origemDoPlaneado(dados), m = origemDoPlaneado(morto);
  return !!o && !!o.id && !!m && m.perm === o.perm && m.id === o.id && !!b
    && temPerm(perms, o.perm) && origemViva(dados, b, ficha) && !planeadoRepetido(null, dados, id, b)
    && !(o.perm === 'loan.view' && [...b.recs.values()].some((r) => !r.auto && r.tx && String(r.tx.loanId || '') === o.id))
    && !planeadoSemRazao(Object.assign({}, morto, { next: dados.next, desde: dados.desde }), id, b, ficha, hoje);
}

/* Já há outro planeado automático vivo desta origem? Cada contrato e cada
   hipoteca têm um só: com dois, a app do dono fica com o que vai mais à frente e
   larga o outro (web/app/planeados.js:ctRecRepetidos), e um inventado levava o
   verdadeiro.
   Recebe: antes — o JSON do planeado vivo na base (objeto, ou null num novo);
   dados — o que se vai gravar (objeto); id — o id dele; b — as origens da casa.
   Devolve: true quando há, e este não era já dessa origem. */
export function planeadoRepetido(antes, dados, id, b) {
  const o = origemDoPlaneado(dados), a = origemDoPlaneado(antes);
  if (!o || !o.id || !b || (a && a.perm === o.perm && a.id === o.id)) return false;
  return [...b.recs].some(([outro, r]) => {
    const x = outro !== id && origemDoPlaneado(r);
    return !!x && x.perm === o.perm && x.id === o.id;
  });
}

/* O planeado automático que um colaborador grava, acertado com o que está na
   base. Num planeado que não criou só entravam a data e o silêncio
   (fundirPlaneado), e ao renovar o contrato ou mudar a renda o planeado do dono
   ficava com o fim e o valor antigos; aqui entram também
   · o fim, quando é o do contrato que está na base (ou vazio, quando ele não
     tem fim ou continua depois do termo);
   · o valor da renda, quando com a retenção dá a renda do contrato; e o da
     prestação, que só a app sabe calcular, de quem pode mudar a hipoteca e vê
     as prestações pagas: quem muda a taxa já muda o valor ao dono.
   E a próxima renda só recua até onde a app do dono a levava: não para antes do
   chão do contrato (chaoDaRenda), nem para um mês que já tem renda. Passar para
   trás de um mês com renda é o Anular de uma confirmação, e só conta de quem vê
   os movimentos: uma app antiga sem eles fazia-o a cada arranque. Um recuo que
   não passa deixa a data de antes, e o resto grava-se.
   Recebe: antes — o JSON do planeado na base (objeto); chega — o que o cliente
   mandou, já fundido com a base; dados — o que se ia gravar (fundirPlaneado, ou
   o próprio chega); b — as origens da casa; ficha — a ficha da casa (objeto);
   perms — Set ou array de permissões.
   Devolve: o próprio dados, ou uma cópia acertada. */
export function planeadoAceite(antes, chega, dados, b, ficha, perms) {
  const o = origemDoPlaneado(antes);
  if (!o || !o.id || !b || !dados) return dados;
  const out = Object.assign({}, dados), ct = (chega && chega.tx) || {}, tx = (dados && dados.tx) || {};
  // o fim e o valor só contam num pedido que fala desta mesma origem
  const q = origemDoPlaneado(chega), mesma = !!q && q.perm === o.perm && q.id === o.id;
  const valor = (amount, retencao) => { out.tx = Object.assign({}, tx, { amount }, retencao === undefined ? {} : { retencao }); };
  if (o.perm === 'loan.view') {
    if (mesma && Number(ct.amount) > 0 && ct.amount !== tx.amount && ['loan.view', 'house.edit', 'tx.view'].every((p) => temPerm(perms, p))) valor(ct.amount);
    return out;
  }
  const c = b.contratos.get(o.id);
  if (c && mesma) {
    const fim = String(chega.end || '');
    const fins = [dia(c.end), dia(((c.fisco || {}).cessacao || {}).data)].filter(Boolean);
    if (fim !== String(dados.end || '') && (fim ? fins.includes(fim) : !fins.length || continuaDepoisDoTermo(c, o.id, b))) out.end = fim;
    const ret = Number(ct.retencao) || 0, renda = Number(c.rent) || 0;
    if (renda > 0 && ct.amount !== tx.amount && Math.abs((Number(ct.amount) || 0) + ret - renda) < 0.006 && (!ret || Number(tx.retencao) > 0)) valor(ct.amount, tx.retencao === undefined && !ret ? undefined : ret);
  }
  const de = dia(antes.next).slice(0, 7), para = dia(dados.next).slice(0, 7);
  if (!de || !para || para >= de) return out;
  const com = mesesComRenda(b, o.id);
  const passa = c && para >= chaoDaRenda(c, ficha && ficha.purchaseDate, dados.desde) && !com.includes(para)
    && (temPerm(perms, 'tx.view') || !com.some((m) => m > para && m < de));
  return passa ? out : Object.assign(out, { next: antes.next, until: antes.until || '' });
}

// A frase que explica a um colaborador por que a escrita não passou — o
// cliente mostra-a tal e qual num toast e tira o registo da base local.
// Recebe: motivo — 'add' (falta o .add do kind), 'proprio' (não criou o
// registo), 'origem' (apagar ou criar um planeado que vem de um contrato ou de
// uma hipoteca que não vê por inteiro), 'repetido' (um segundo planeado
// automático do mesmo contrato ou da mesma hipoteca), 'casa' (sem house.edit), 'kind' (kind sem cargo que o cubra),
// 'anexo' (junta anexos sem file.add) ou 'acesso'; kind (opcional) — o kind
// do registo, para a frase de 'add'.
// Devolve: a frase em português.
export function fraseRecusa(motivo, kind) {
  if (motivo === 'add') {
    return 'Sem permissão para adicionar ' + (NOME_DO_KIND[kind] || 'registos deste tipo') + ' neste imóvel.';
  }
  if (motivo === 'proprio') return 'Só podes alterar ou apagar o que tu criaste neste imóvel.';
  if (motivo === 'origem') return 'O teu cargo não mostra tudo sobre o contrato ou a hipoteca deste planeado: só o dono o adiciona ou apaga.';
  if (motivo === 'repetido') return 'Este contrato ou esta hipoteca já tem um planeado automático neste imóvel.';
  if (motivo === 'anexo') return 'Sem permissão para adicionar fotos e documentos neste imóvel.';
  if (motivo === 'casa') return 'Sem permissão para editar a ficha deste imóvel.';
  if (motivo === 'kind') return 'Sem permissão para alterar este tipo de registo neste imóvel.';
  return 'Sem acesso a esta casa.';
}
