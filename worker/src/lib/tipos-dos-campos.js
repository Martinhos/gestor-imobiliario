/* Os campos de número e de data de um registo, e quais não o são (KAN-462).

   O /api/sync guarda o JSON de um registo tal como vem: o cleanData (http.js)
   só limpa o id e as chaves que começam por «_», e o tooBig o tamanho. Um
   colaborador com um cargo pequeno, ou um comproprietário, podia gravar HTML
   no dia do pagamento de um contrato ou na data de nascimento de um inquilino,
   e a app do dono pintava-o (a ficha e os formulários escapam agora esses
   valores, mas esta é a segunda porta). Aqui diz-se que campos conhecidos de
   número ou de data trazem outra coisa, para o validarOp (escritas.js) os
   recusar com 400.

   O que conta como número e como data é largo de propósito: a regra é não
   deixar entrar marcas de HTML, e não refazer as regras dos formulários. Os
   registos antigos e as cópias importadas trazem «5» em vez de 5, «2,5» com
   a vírgula, null num dia sem valor, e nada disso se recusa.
   - número: um número, true/false, null, o vazio, ou um texto só com
     algarismos, espaços, o sinal, o ponto, a vírgula, «%» e «€»;
   - data: um número (um instante), null, o vazio, ou um texto só com
     algarismos, espaços e os separadores de uma data ou de uma hora
     («2026-12-10», «10/12/2026», «09:30», «2026-12-10T09:30:00.000Z»).
   Um objeto ou uma lista num campo destes recusa-se sempre: o String de uma
   lista com um texto lá dentro é esse texto.

   Os ids dentro dos registos (os das hipotecas, dos quartos, do inventário)
   não entram aqui: o servidor recusa os de topo (badId) e a app troca os de
   dentro por um da forma certa à entrada (web/app/dados.js:idSeguro).

   O resto é texto livre e não se confere. A exceção é a atividade de um
   contrato não habitacional, que a app escreve no contrato em PDF: tem de ser
   um texto, até TEXTO_MAX letras (o limite do formulário: contrato.js:CT_ATIVIDADE_MAX). */
// @ts-check

const NUM = 'número';
const DATA = 'data';
const TEXTO = 'texto';
const TEXTO_MAX = 300;

/* Os campos de um movimento: o de um planeado e o de um modelo vêm dentro
   do «tx» deles. */
const DO_MOVIMENTO = {
  amount: NUM, retencao: NUM, date: DATA, periodo: DATA,
  'split.parts.*': NUM, 'psplit.parts.*': NUM,
};

/* Os campos de uma pessoa (a ficha de um inquilino; a de um proprietário
   tem a mesma forma). */
const DA_PESSOA = { birth: DATA, ccValid: DATA };

/** @param {string} pre @param {Record<string,string>} tabela @returns {Record<string,string>} */
/* Juntar um prefixo a cada caminho de uma tabela.
   Recebe: pre — o prefixo (por exemplo 'tx.'); tabela — {caminho: tipo}.
   Devolve: uma tabela nova com os caminhos prefixados. */
function prefixar(pre, tabela) {
  const out = {};
  for (const k of Object.keys(tabela)) out[pre + k] = tabela[k];
  return out;
}

/* Os campos conhecidos de cada kind, pelo caminho: «a.b» é um campo dentro
   de outro, «a[].b» o campo de cada elemento de uma lista, e «a.*» cada valor
   de um mapa. A casa é o kind 'house' (o validarOp chama-lhe assim). A lista
   saiu dos formulários (contrato.js:collectCt, pessoas.js, imovel.js,
   movimento.js, visitas.js, planeados.js) e dos normalizadores de dados.js. */
export const CAMPOS = {
  contract: {
    rent: NUM, taxRate: NUM, deposit: NUM, payDay: NUM, payDayTo: NUM, advance: NUM, increase: NUM,
    start: DATA, end: DATA, lastIncrease: DATA,
    'inventory[].qty': NUM, 'keys[].qty': NUM,
    'fisco.extrasMensais': NUM, 'fisco.rendaAnterior': NUM, 'fisco.impostoEstrangeiro.*': NUM,
    'fisco.celebracao': DATA, 'fisco.ihru': DATA, 'fisco.cessacao.data': DATA,
    'fisco.renovacoes[].inicio': DATA, 'fisco.renovacoes[].fim': DATA,
    'fisco.atividade': TEXTO,
  },
  tenant: DA_PESSOA,
  owner: DA_PESSOA,
  house: {
    value: NUM, purchase: NUM, vpt: NUM, imi: NUM, condominio: NUM, seguro: NUM, seguroMes: NUM,
    purchaseDate: DATA, energyValid: DATA, vendido: DATA,
    'ownerShares.*': NUM, 'rooms[].parte': NUM,
    'reabilitacao.inicio': DATA, 'reabilitacao.conclusao': DATA,
    'loans[].outstanding': NUM, 'loans[].years': NUM, 'loans[].rate': NUM, 'loans[].fixedYears': NUM,
    'loans[].euribor': NUM, 'loans[].spread': NUM, 'loans[].amortFeeFix': NUM, 'loans[].amortFeeVar': NUM,
    'loans[].start': DATA,
    'loans[].produtos[].spread': NUM, 'loans[].produtos[].tan': NUM, 'loans[].produtos[].meses': NUM,
  },
  tx: DO_MOVIMENTO,
  rec: Object.assign({ next: DATA, until: DATA, end: DATA }, prefixar('tx.', DO_MOVIMENTO)),
  tpl: prefixar('tx.', DO_MOVIMENTO),
  visit: { date: DATA, start: DATA, end: DATA },
};

const TEXTO_DE_NUMERO = /^[\s\d.,+\-%€  −]*$/;
const TEXTO_DE_DATA = /^[\s\d\-/.:TZ+]*$/;

/** @param {unknown} v @param {string} tipo @returns {boolean} */
/* Um valor serve para um campo do tipo dado?
   Recebe: v — o valor tal como veio; tipo — NUM, DATA ou TEXTO.
   Devolve: true quando serve (incluindo o vazio, null e a falta dele). */
export function valorServe(v, tipo) {
  if (v === undefined || v === null || v === '') return true;
  if (tipo === TEXTO) return typeof v === 'string' && v.length <= TEXTO_MAX;
  if (typeof v === 'number') return true;   // o JSON não traz NaN nem Infinity
  if (typeof v === 'boolean') return tipo === NUM;
  if (typeof v !== 'string') return false;
  return (tipo === NUM ? TEXTO_DE_NUMERO : TEXTO_DE_DATA).test(v);
}

/** @param {unknown} x @returns {boolean} */
/* É um objeto de JSON (e não uma lista nem null)?
   Recebe: x — qualquer valor.
   Devolve: true ou false. */
const objeto = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);

/** @param {any} x @param {string[]} passos @param {string} onde @param {(valor:unknown, caminho:string) => void} f @returns {void} */
/* Percorre um caminho dentro de um registo e chama f em cada valor que lá
   está. Um passo que não tem a forma esperada (uma lista que não é lista)
   não dá valores: isso não é HTML, e o cliente já o trata.
   Recebe: x — onde se está; passos — o resto do caminho, partido;
   onde — o caminho até aqui, para a mensagem; f — f(valor, caminho).
   Devolve: nada. */
function percorrer(x, passos, onde, f) {
  if (!passos.length) { f(x, onde); return; }
  if (!objeto(x)) return;
  const [p, ...resto] = passos;
  const junta = (k) => (onde ? onde + '.' : '') + k;
  if (p === '*') {
    for (const k of Object.keys(x)) percorrer(x[k], resto, junta(k), f);
  } else if (p.endsWith('[]')) {
    const nome = p.slice(0, -2), lista = Object.prototype.hasOwnProperty.call(x, nome) ? x[nome] : undefined;
    if (Array.isArray(lista)) lista.forEach((el, i) => percorrer(el, resto, junta(nome) + '[' + i + ']', f));
  } else if (Object.prototype.hasOwnProperty.call(x, p)) {
    percorrer(x[p], resto, junta(p), f);
  }
}

/** @param {string} kind @param {unknown} data @returns {string[]} */
/* Os campos conhecidos de um registo (de número, de data ou de texto curto)
   que trazem outra coisa.
   Recebe: kind — o kind do registo ('contract', 'tenant', 'tx', 'rec', 'tpl',
   'visit'; 'house' para a ficha de uma casa); data — o registo (já limpo pelo
   cleanData).
   Devolve: a lista dos caminhos com o valor errado (por exemplo
   ['payDay', 'loans[0].rate']); vazia quando está tudo bem, quando o kind não
   tem campos conhecidos ou quando o data não é um objeto. */
export function camposComTipoErrado(kind, data) {
  const tabela = Object.prototype.hasOwnProperty.call(CAMPOS, kind) ? CAMPOS[kind] : null;
  if (!tabela || !objeto(data)) return [];
  const mal = [];
  for (const caminho of Object.keys(tabela)) {
    const tipo = tabela[caminho];
    percorrer(data, caminho.split('.'), '', (v, onde) => { if (!valorServe(v, tipo)) mal.push(onde); });
  }
  return mal;
}

/** @param {string[]} mal @returns {string} */
/* A frase da recusa, para o error da resposta 400.
   Recebe: mal — a lista de camposComTipoErrado (não vazia).
   Devolve: o texto, com os três primeiros campos. */
export function fraseTipoErrado(mal) {
  const lista = mal.slice(0, 3).join(', ') + (mal.length > 3 ? '…' : '');
  if (mal.every((c) => c === 'fisco.atividade')) return 'A atividade do contrato tem de ser um texto até ' + TEXTO_MAX + ' letras.';
  return 'O registo traz texto onde se espera um número ou uma data (' + lista + ').';
}
