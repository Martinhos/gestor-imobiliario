// O que identifica uma pessoa, tapado: os emails, os telefones, os NIF e os
// IBAN de um texto livre, e o nome e o email da conta que o escreveu. Usam-no os scripts que o Claude corre (scripts/ticket.mjs,
// scripts/kanban.mjs, scripts/objetivos.mjs, KAN-596): a Política diz que ele
// lê o texto de um pedido sem o nome nem o email da pessoa. O back office não
// passa por aqui: a equipa continua a ver tudo.
//
// Tapa-se antes a mais do que a menos: um número qualquer de nove algarismos
// sai tapado. Versões, datas, horas, instantes em ms, ids e shas ficam. Um
// nome que não seja o da própria conta (o de um inquilino, por exemplo) não
// se distingue de outra palavra, e passa.

// os endereços da casa não são de ninguém de fora
const DA_CASA = /@(?:[a-z0-9-]+\.)*rendorium\.com$/i;
const EMAIL = /[\p{L}\p{N}._%+'-]+@(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}/giu;
// um IBAN escrito junto ou em grupos; quem decide se o é mesmo é o ibanNoInicio
const IBAN = /(?<![0-9a-z])[a-z]{2}\d{2}(?:[ .\u00a0-]?[a-z0-9]{1,4}){3,8}(?![0-9a-z])/gi;
// +351 912 345 678, 00 44 20 7946 0000 (o 00 não vale a meio de um uuid)
const INTERNACIONAL = /(?<![0-9a-z_+])(?:\+ ?\d{1,3}(?:[ .\u00a0()-]{0,2}\d){6,12}|(?<![0-9a-f]-)00 ?\d{1,3}(?:[ .\u00a0]?\d){6,12})(?![0-9a-z_])/gi;
// nove algarismos seguidos ou nos grupos em que se escrevem um telefone e um NIF, com ou sem 351/PT à frente
const S = '[ .\\u00a0-]';
const NOVE = new RegExp('(?:(?<=nif|nipc)|(?<![0-9a-f_]|\\d[.,:]))(?:(?<![0-9a-f]-)351' + S + '?|PT ?)?(?:'
  + ['\\d{9}', '\\d{3}' + S + '\\d{3}' + S + '\\d{3}', '[239]\\d' + S + '\\d{3}' + S + '\\d{2}' + S + '\\d{2}',
    '[239]\\d{2}' + S + '\\d{2}' + S + '\\d{2}' + S + '\\d{2}', '[239]\\d' + S + '\\d{7}', '[239]\\d' + S + '\\d{3}' + S + '\\d{4}',
    '[239]\\d{2}' + S + '\\d{6}', '[239]\\d' + S + '\\d{2}' + S + '\\d{2}' + S + '\\d{3}'].join('|')
  + ')(?![0-9a-z_]|[.,:]\\d)', 'gi');

/* O resto da divisão por 97 de um IBAN, como a norma manda: os quatro
   primeiros no fim, as letras a números.
   Recebe: iban — só letras e algarismos (texto).
   Devolve: 1 num IBAN certo. */
function resto97(iban) {
  let r = 0;
  for (const c of (iban.slice(4) + iban.slice(0, 4)).toUpperCase()) {
    const v = c >= 'A' ? String(c.charCodeAt(0) - 55) : c;
    for (const d of v) r = (r * 10 + Number(d)) % 97;
  }
  return r;
}

/* Quantos caracteres de um texto são um IBAN, a contar do início: um
   português (PT e 21 algarismos, mesmo com um engano lá dentro), ou de outro
   país com os algarismos de controlo certos. A seguir pode vir outra palavra.
   Recebe: t — o que o molde apanhou (texto).
   Devolve: o tamanho do IBAN no texto, ou 0. */
function ibanNoInicio(t) {
  for (let fim = t.length; fim >= 15; fim--) {
    if (!/[0-9a-z]/i.test(t[fim - 1]) || (fim < t.length && /[0-9a-z]/i.test(t[fim]))) continue;
    const limpo = t.slice(0, fim).replace(/[^0-9a-z]/gi, '');
    if (/^PT\d{20,23}$/i.test(limpo) || (limpo.length >= 15 && limpo.length <= 34 && resto97(limpo) === 1)) return fim;
  }
  return 0;
}

/* Um texto livre sem os contactos e os números de ninguém.
   Recebe: texto — o texto (ou null).
   Devolve: o texto com «[email]», «[IBAN]», «[telefone]» e «[telefone ou
   NIF]» no lugar deles; null fica null. */
export function tapar(texto) {
  if (texto === null || texto === undefined) return texto;
  return String(texto)
    .replace(EMAIL, (e) => (DA_CASA.test(e) ? e : '[email]'))
    .replace(IBAN, (t) => { const n = ibanNoInicio(t); return n ? '[IBAN]' + t.slice(n) : t; })
    .replace(INTERNACIONAL, '[telefone]')
    .replace(NOVE, '[telefone ou NIF]');
}

/* O que um script vai escrever no terminal, tapado. Um JSON tapa-se valor a
   valor (só os textos), para continuar a ler-se.
   Recebe: saida — o texto que ia para o terminal.
   Devolve: o texto tapado. */
export function taparSaida(saida) {
  const t = String(saida);
  if (/^\s*[[{]/.test(t)) {
    try { return JSON.stringify(JSON.parse(t), (k, v) => (typeof v === 'string' ? tapar(v) : v), 2) + (t.endsWith('\n') ? '\n' : ''); } catch (e) { /* não era JSON: tapa-se como texto */ }
  }
  return tapar(t);
}

// as colunas de texto livre que se leem com o nome e o email de quem escreveu (semAutor)
const TEXTO_LIVRE = ['subject', 'body', 'reply', 'context', 'accepted_changes', 'draft_reply', 'texto', 'resumo'];
// o nome e o email de quem escreveu, como se pedem à base só para os tapar; u é a tabela users na consulta
export const SQL_DO_AUTOR = 'u.name AS de_nome, u.email AS de_email';
// a mesma letra com e sem acento: «Falcao» é «Falcão»
const LETRAS = ['aáàâãä', 'eéèêë', 'iíìîï', 'oóòôõö', 'uúùûü', 'cç', 'nñ'];
const LETRA = '[\\p{L}\\p{N}\\p{M}]';
// o que liga os nomes, e que sozinho não é o nome de ninguém
const LIGACOES = ['de', 'da', 'do', 'das', 'dos', 'del', 'di', 'du', 'van', 'von', 'la', 'le'];

/* Um texto como molde de uma expressão regular: os sinais à letra, as letras
   com ou sem acento, e um espaço por quantos houver.
   Recebe: t — o texto.
   Devolve: o molde (texto). */
function molde(t) {
  return [...t.toLowerCase()].map((c) => {
    const grupo = LETRAS.find((g) => g.includes(c));
    return grupo ? '[' + grupo + ']' : c.replace(/[\\^$.*+?()[\]{}|/]/, '\\$&');
  }).join('').replace(/\s+/g, '\\s+');
}

/* Um texto livre sem os contactos de ninguém (tapar) nem o nome e o email de
   quem o escreveu: o nome inteiro e cada um dos nomes como palavra solta (quem
   se chama «Ana Maria Sá» também assina «Ana Sá»), em maiúsculas ou
   minúsculas, com ou sem acentos e com qualquer pontuação à volta («obrigada,
   ana», «(Ana)»). «Analisar» fica, e um «de» também. Um nome de uma só letra
   não conta. Um apelido que também é uma palavra («Costa») tapa-se na mesma.
   Recebe: texto — o texto (ou null); nome e email — os da conta (ou null).
   Devolve: o texto com «[nome]» e «[email]» no lugar deles; null fica null. */
export function taparDoAutor(texto, nome, email) {
  if (texto === null || texto === undefined) return texto;
  let t = String(texto).normalize('NFC');
  const e = String(email || '').normalize('NFC').trim(), n = String(nome || '').normalize('NFC').trim();
  // o email primeiro: senão o nome próprio tapava-se dentro dele e o resto ficava
  if (e) t = t.replace(new RegExp(`(?<!${LETRA}|[._%+'-])${molde(e)}(?!${LETRA}|[.-]${LETRA})`, 'giu'), '[email]');
  t = tapar(t);
  const nomes = [n].concat(n.split(/\s+/).filter((x) => !LIGACOES.includes(x.toLowerCase()))).filter((x) => x.length > 1).map(molde);
  return nomes.length ? t.replace(new RegExp(`(?<!${LETRA})(?:${nomes.join('|')})(?!${LETRA})`, 'giu'), '[nome]') : t;
}

/* Uma linha da base sem quem a escreveu: o texto livre passa pelo
   taparDoAutor, e o nome e o email (SQL_DO_AUTOR) saem dela. Quem lê da base
   chama isto antes de qualquer outra coisa, para nenhum dos dois chegar a uma
   saída, a um JSON ou a um erro.
   Recebe: linha — a da base; sem de_nome nem de_email, fica como está.
   Devolve: a linha (outra, se mudou). */
export function semAutor(linha) {
  if (!('de_nome' in linha || 'de_email' in linha)) return linha;
  const { de_nome: nome, de_email: email, ...l } = linha;
  if (nome || email) TEXTO_LIVRE.forEach((c) => { if (c in l) l[c] = taparDoAutor(l[c], nome, email); });
  return l;
}
