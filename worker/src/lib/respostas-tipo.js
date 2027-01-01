/* Os campos das respostas-tipo (KAN-520): [nome], [pedido], [versao] e [eu].

   Ao escolher uma resposta-tipo, o back office troca-os pelos valores do pedido
   aberto. O que não tem valor fica à vista, e o servidor recusa qualquer
   resposta a uma pessoa com um campo por trocar (equipa-api.js). A escrita é
   em parênteses retos para não chocar com as ligações {texto|/caminho}.

   As três funções existem duas vezes, aqui e no CLIENTE_RESPOSTAS, que entra no
   guião do back office: o guião é texto e não importa módulos.
   testes/respostas-tipo.test.js corre as duas com os mesmos casos. */

// os campos, com o que cada um diz
export const CAMPOS = [
  ['nome', 'o nome da pessoa'], ['pedido', 'o número do pedido'], ['versao', 'a versão atual da app'], ['eu', 'o teu nome'],
];

// uma palavra só, entre parênteses retos: um campo, ou o que alguém deixou por preencher ([morada])
const CAMPO = /\[\s*([A-Za-zÀ-ÿ_]{1,20})\s*\]/g;

/* A forma como se compara o nome de um campo: [Versão] é o [versao].
   Recebe: s — o que está entre os parênteses.
   Devolve: o nome em minúsculas, sem acentos. */
function nomeDoCampo(s) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/* Troca os campos de um texto pelos valores. Um campo sem valor, ou que não
   existe, fica como estava.
   Recebe: texto; valores — { nome, pedido, versao, eu }, cada um em texto.
   Devolve: o texto. */
export function trocarCampos(texto, valores) {
  return String(texto || '').replace(CAMPO, (tudo, c) => {
    const n = nomeDoCampo(c), v = Object.prototype.hasOwnProperty.call(valores || {}, n) ? valores[n] : '';
    return v ? String(v) : tudo;
  });
}

/* Os campos que um texto ainda tem por trocar.
   Recebe: texto.
   Devolve: a lista, como estão escritos, sem repetidos. */
export function camposPorTrocar(texto) {
  return [...new Set(String(texto || '').match(CAMPO) || [])];
}

/* A frase de quem tenta enviar com campos por trocar.
   Recebe: faltam — a lista de camposPorTrocar.
   Devolve: a frase. */
export function fraseDosCampos(faltam) {
  return (faltam.length === 1 ? 'Falta trocar ' : 'Faltam trocar ') + faltam.join(', ') + ': a pessoa recebia o texto assim.';
}

/* O primeiro nome de alguém, que é como se cumprimenta.
   Recebe: nome — o nome da conta.
   Devolve: o primeiro nome, ou ''. */
export function primeiroNome(nome) {
  return String(nome || '').trim().split(/\s+/)[0] || '';
}

/* A versão atual da app, a do /versao.json deste deploy.
   Recebe: env — o ambiente do worker (os assets); url — o URL do pedido.
   Devolve: promessa do número em texto, ou de '' quando não se sabe (e então
   o [versao] fica por trocar). */
export async function versaoDaApp(env, url) {
  try {
    const r = await env.ASSETS.fetch(new Request(new URL('/versao.json', url).toString()));
    const v = r.ok ? Number((await r.json()).versao) : 0;
    return v > 0 ? String(v) : '';
  } catch (e) { return ''; }
}

export const CLIENTE_RESPOSTAS = String.raw`
/* ------------------- os campos das respostas-tipo (KAN-520) ------------------- */

// os campos e o que cada um diz (lib/respostas-tipo.js:CAMPOS)
var CAMPOS_TIPO = ${JSON.stringify(CAMPOS)};
var CAMPO_TIPO = /\[\s*([A-Za-zÀ-ÿ_]{1,20})\s*\]/g;
/* Troca os campos de um texto pelos valores; um campo sem valor fica como estava.
   Recebe: texto; valores — { nome, pedido, versao, eu }.
   Devolve: o texto. */
function trocarCampos(texto, valores) {
  return String(texto || '').replace(CAMPO_TIPO, function (tudo, c) {
    var n = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    var v = Object.prototype.hasOwnProperty.call(valores || {}, n) ? valores[n] : '';
    return v ? String(v) : tudo;
  });
}
/* Os campos que um texto ainda tem por trocar.
   Recebe: texto.
   Devolve: a lista, sem repetidos. */
function camposPorTrocar(texto) {
  return (String(texto || '').match(CAMPO_TIPO) || []).filter(function (c, i, l) { return l.indexOf(c) === i; });
}
/* A frase de quem tenta enviar com campos por trocar.
   Recebe: faltam — a lista.
   Devolve: a frase. */
function fraseDosCampos(faltam) {
  return (faltam.length === 1 ? 'Falta trocar ' : 'Faltam trocar ') + faltam.join(', ') + ': a pessoa recebia o texto assim.';
}
`;
