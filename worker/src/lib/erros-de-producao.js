/* Os erros de produção no back office do dev (KAN-507).

   O dev nunca lê a base da produção, e a produção nunca lê a do dev: só a da
   equipa (EQUIPA_DB) é das duas. A produção escreve lá uma linha por cada
   erro da app ou do servidor, sem dados de ninguém, e o dev lê-a. Quando
   alguém muda o estado no dev, o que fica escrito é um pedido; quem muda o
   erro é a produção, na próxima vez que ele acontecer ou à hora certa.

   Nada disto pode piorar o erro que se está a guardar: com a base da equipa em
   baixo, a produção guarda o erro na mesma e acerta a linha mais tarde. */

import { now } from './http.js';
import { auditar } from './auditoria.js';
import { ambienteDaEquipa } from './papeis.js';
import { limparTexto, registarErro } from './registos.js';

// As categorias que passam para o dev: a infraestrutura e a segurança são da produção.
export const CATEGORIAS_DO_DEV = ['client', 'server'];
// Os estados que se podem pedir do dev, e o nome da ação na auditoria.
export const ESTADOS_A_PEDIR = { resolucao: 'estado', concluido: 'fechar', criado: 'reabrir' };
// Quantos dias fica uma linha depois de o erro estar concluído.
export const DIAS_DEPOIS_DE_FECHADO = 90;
// Quantas linhas se acertam de cada vez, para caber nas consultas de uma execução.
const ACERTOS_POR_VEZ = 50;
// Quantos erros se comparam de cada vez.
const TETO_DE_LINHAS = 500;
const TETO_DA_MENSAGEM = 300;
const DIA_MS = 86400000;
const SQL_CATEGORIAS = "category IN ('client', 'server')";

/* ------------------------------ sem dados de ninguém ------------------------------ */

/* As palavras com maiúscula que uma mensagem de erro traz e não são um nome. O
   que não está aqui sai: uma palavra técnica a menos custa pouco, e um nome a
   mais não se desfaz. As que têm uma maiúscula pelo meio, um algarismo ou um
   «_» (TypeError, appendChild, D1_ERROR) passam sem estar na lista. */
const PALAVRAS_TECNICAS = new Set((
  'A An And Any Array Assertion Attempted Aborted Abort Bad Blob Body Boolean Browser Buffer Cache Cannot Can Canvas ' +
  'Chrome Class Client Connection Content Could Constructor Cookie Cross Database Date Discord Document Element Error ' +
  'Event Exception Expected Failed Failure Fetch File Firefox Forbidden Form Found Function Gateway Google Id If ' +
  "Can't Couldn't Didn't Doesn't Don't Isn't Won't " +
  'Illegal Image Importing In Input Int Internal Invalid Is It Json Key Keys Load Loading Location Map Maximum Memory ' +
  'Method Missing Module Mutation Navigator Network New No Node Not Null Number Object Of On Only Operation Or Origin ' +
  'Out Permission Play Promise Property Quota Range Read Reference Refused Regex Request Resource Response Rest Result ' +
  'Safari Script Security Server Service Session Set Socket Storage Stream String Style Symbol Syntax Table The This ' +
  'Time Timeout Token Too Transaction Type Unable Uncaught Undefined Unexpected Unhandled Unknown Unterminated Update ' +
  'Value Warning When While Window Worker Wrangler Write You ' +
  'Ainda Ao As Não Valor Este Esta Falha Falhou Falta Foi Já Linha Linhas Muitas Nada Nem Nenhum Nenhuma O Os Para Pedido Quando ' +
  'Sem Sessão Só Tenta Um Uma ' +
  'API CORS CPU CSP CSS CSV DB DNS DOM GET HEAD HTML HTTP HTTPS ID IRS ISO JS JSON KV MIME OK PATCH PDF PNG POST PUT ' +
  'PWA SQL SSL SVG TLS TTL UI URI URL UTF UUID XML ABORT CHECK COLUMN CONSTRAINT DELETE ERROR EXISTS FAILED FOREIGN FROM ' +
  'INSERT INTO KEY LIMIT NOT NULL PRIMARY SELECT SET SQLITE TABLE TOO UNIQUE UPDATE VALUES WHERE'
).split(' '));

// O que sai por ser de uma pessoa, antes das regras dos registos (registos.js:limparTexto)
const DE_PESSOAS = [
  [/\b(?:rua|avenida|av\.|travessa|praça|praceta|largo|estrada|alameda|beco|calçada|urbanização)\s+[^,;:()\n]{2,80}(?:,\s*(?:n\.?\s*º?\s*|lote\s+)?\d+[^\s,;]*)?/gi, '(morada)'],
  [/\b\d{4}-\d{3}\b(?!-)/g, '(código postal)'],
  [/\b[A-Z]{2}\d{2}(?:[ .]?[A-Z0-9]{4}){3,7}(?:[ .]?[A-Z0-9]{1,3})?\b/g, '(número)'],
  [/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/-]\d{1,2}[/-]\d{4}\b/g, '(data)'],
  [/\b\d[\d .]*,\d{2}\b(?:\s?€)?|\b\d+(?:\.\d+)?\s?€|€\s?\d[\d .,]*/g, '(valor)'],
];
// um texto entre aspas, sem confundir o apóstrofo de «can't» com uma abertura
const ENTRE_ASPAS = /(^|[^\p{L}\p{N}])(["'`«“‘])([^"'`»”’\n]*)(["'`»”’])(?![\p{L}\p{N}])/gu;
// o que se deixa entre aspas: o nome de uma variável, de um ficheiro, de uma marca
const IDENTIFICADOR = /^[\w$.\-[\]#<>/:]{1,60}$/;
const PALAVRA = "\\p{Lu}\\p{L}*(?:['’-]\\p{L}+)*";
const PALAVRA_COM_MAIUSCULA = new RegExp('(?<![\\p{L}\\p{N}_$./-])' + PALAVRA + '(?:\\s+(?:d[aeo]s?\\s+)?' + PALAVRA + ')*(?![\\p{L}\\p{N}_$(])', 'gu');

/* Se uma palavra com maiúscula é técnica: está na lista, ou tem a forma de um
   identificador (uma minúscula seguida de maiúscula, ou siglas coladas).
   Recebe: p — a palavra. Devolve: true ou false. */
function eTecnica(p) {
  return PALAVRAS_TECNICAS.has(p) || /\p{Ll}\p{Lu}|\p{Lu}{2}\p{Ll}/u.test(p);
}

/* A mensagem de um erro sem dados de ninguém: sem nomes, moradas, emails, NIF,
   IBAN, valores, datas, ids nem tokens, e sem o texto entre aspas que não
   seja o nome de uma variável. Um nome escrito todo em minúsculas e sem aspas
   não se distingue de outra palavra, e passa.
   Recebe: s — a mensagem tal como chegou (texto; nada vale '').
   Devolve: o texto limpo, numa linha, com 300 caracteres no máximo. */
export function limparErro(s) {
  let r = String(s == null ? '' : s).slice(0, 2000);
  for (const [re, por] of DE_PESSOAS) r = r.replace(re, por);
  r = limparTexto(r);
  r = r.replace(ENTRE_ASPAS, (tudo, antes, abre, dentro, fecha) =>
    antes + abre + (dentro === '…' || IDENTIFICADOR.test(dentro) ? dentro : '…') + fecha);
  r = r.replace(PALAVRA_COM_MAIUSCULA, (grupo) => {
    // «Cannot read» fica; «Ana Prova» e «JOSÉ» saem, e «Erro Ana» perde só o nome
    const palavras = grupo.split(/(\s+)/), sai = (p) => /^\p{Lu}/u.test(p) && !eTecnica(p);
    return palavras.map((p) => (sai(p) ? '(nome)' : p)).join('').replace(/\(nome\)(?:\s+(?:d[aeo]s?\s+)?\(nome\))+/g, '(nome)');
  });
  return r.replace(/\s+/g, ' ').trim().slice(0, TETO_DA_MENSAGEM) || '(sem mensagem)';
}

/* Onde o erro aconteceu: o nome do ficheiro e a linha do primeiro sítio da
   pilha. Mais nada da pilha sai da produção.
   Recebe: pilha — o detalhe guardado no pedido (texto).
   Devolve: { ficheiro, linha }, ou os dois a null quando não se sabe. */
export function sitioDoErro(pilha) {
  const m = /(?:^|[\s(/@])([A-Za-z][\w.-]{0,59}\.m?js)(?:\?[^\s:)]{0,80})?:(\d{1,7})\b/.exec(String(pilha == null ? '' : pilha));
  return m ? { ficheiro: m[1], linha: Number(m[2]) } : { ficheiro: null, linha: null };
}

/* O assunto de um pedido é a mensagem cortada a 140 caracteres
   (relatos.js:recordReport), e meio email ou meio NIF já não se reconhecem: o
   que ficou a meio no fim sai, e com ele uma aspa aberta que não fechou.
   Recebe: s — o assunto. Devolve: o texto, com «…» no fim quando se cortou. */
function semOFimCortado(s) {
  const t = String(s == null ? '' : s);
  if (t.length < 140) return t;
  return t.replace(/[\s\d.+-]*\S*$/, '').replace(/(^|[^\p{L}\p{N}])["'`«“‘][^"'`»”’]*$/u, '$1').trimEnd() + ' …';
}

/* A linha que a produção escreve na base da equipa.
   Recebe: t — o pedido da produção (linha de tickets), com pessoas.
   Devolve: o objeto com as colunas de erros_de_producao, sem as do pedido do dev. */
export function linhaDoErro(t) {
  return Object.assign({
    id: t.id, categoria: t.category, mensagem: limparErro(semOFimCortado(t.subject)),
    versao: /^[\w.-]{1,20}$/.test(String(t.versao || '')) ? String(t.versao) : null,
    n: t.n || 1, pessoas: t.pessoas || 0, estado: t.status, created_at: t.created_at, updated_at: t.updated_at,
  }, sitioDoErro(t.body));
}

/* ------------------------------ do lado da produção ------------------------------ */

/* Se um erro que o dev deu como concluído voltou a acontecer antes de a
   produção o concluir.
   Recebe: t — o pedido da produção; l — a linha da base da equipa, ou null.
   Devolve: true ou false. */
function voltouDepoisDoPedido(t, l) {
  return !!l && l.pedido_estado === 'concluido' && t.updated_at > l.pedido_at && t.status === l.estado && t.n > l.n;
}

/* O que fazer ao que o dev pediu. O dev pediu a olhar para a linha como ela
   estava: se o erro mudou de estado na produção depois disso, vale a produção;
   e um erro pedido como concluído que voltou a acontecer reabre, como reabre
   qualquer erro concluído que volta (relatos.js:recordReport).
   Recebe: t — o pedido da produção ({ status, n, updated_at }); l — a linha da
   base da equipa ({ estado, n, pedido_estado, pedido_at }), ou null.
   Devolve: o estado a aplicar, ou null quando não há nada a mudar. */
export function estadoAAplicar(t, l) {
  if (!l || !Object.prototype.hasOwnProperty.call(ESTADOS_A_PEDIR, l.pedido_estado || '')) return null;
  if (t.updated_at > l.pedido_at && t.status !== l.estado) return null;
  const novo = voltouDepoisDoPedido(t, l) ? 'criado' : l.pedido_estado;
  return novo === t.status ? null : novo;
}

/* Se este worker escreve os erros na base da equipa: só a produção, e só com
   a ligação.
   Recebe: env. Devolve: true ou false. */
function publica(env) {
  return ambienteDaEquipa(env) === 'producao' && !!env.EQUIPA_DB;
}

// um pedido de produção com quantas pessoas o apanharam
const SQL_DO_ERRO = `SELECT t.id, t.subject, t.body, t.category, t.status, t.n, t.versao, t.created_at, t.updated_at,
  (SELECT COUNT(*) FROM ticket_users x WHERE x.fingerprint = t.fingerprint) AS pessoas FROM tickets t`;

/* Aplica o que o dev pediu e escreve a linha do erro na base da equipa, numa
   passagem. O pedido só se apaga se ainda for o que se leu: um mais recente
   fica para a próxima.
   Recebe: env; id — o do pedido na produção.
   Devolve: promessa de { reabriu, aplicou } — se um erro dado como concluído no
   dev voltou, e o estado aplicado (ou null). */
async function acertarErro(env, id) {
  const ler = () => env.DB.prepare(SQL_DO_ERRO + ' WHERE t.id = ?').bind(id).first();
  let t = await ler();
  if (!t || CATEGORIAS_DO_DEV.indexOf(t.category) < 0) {
    await env.EQUIPA_DB.prepare('DELETE FROM erros_de_producao WHERE id = ?').bind(id).run();
    return { reabriu: false, aplicou: null };
  }
  const l = await env.EQUIPA_DB.prepare('SELECT * FROM erros_de_producao WHERE id = ?').bind(id).first();
  const novo = estadoAAplicar(t, l), reabriu = voltouDepoisDoPedido(t, l);
  if (novo) {
    const quem = { discordId: l.pedido_por, nome: l.pedido_por_nome, papel: 'dev' };
    // sem rasto não se mexe: o pedido fica onde está, para a próxima vez
    if (!(await auditar(env, quem, 'pedido.' + ESTADOS_A_PEDIR[novo], id, 'pedido no back office do dev'))) {
      return { reabriu: false, aplicou: null };
    }
    const r = await env.DB.prepare('UPDATE tickets SET status = ?, updated_at = ? WHERE id = ? AND status = ? AND updated_at = ?')
      .bind(novo, now(), id, t.status, t.updated_at).run();
    // o erro mudou entre a leitura e a escrita: quem o mudou passa por aqui a seguir, e decide com o que há
    if (!r.meta || r.meta.changes !== 1) return { reabriu: false, aplicou: null };
    t = await ler();
  }
  const d = linhaDoErro(t);
  const visto = l ? l.pedido_at : null;
  await env.EQUIPA_DB.prepare(
    `INSERT INTO erros_de_producao (id, categoria, mensagem, ficheiro, linha, versao, n, pessoas, estado, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET categoria = excluded.categoria, mensagem = excluded.mensagem, ficheiro = excluded.ficheiro,
       linha = excluded.linha, versao = excluded.versao, n = excluded.n, pessoas = excluded.pessoas, estado = excluded.estado,
       updated_at = excluded.updated_at,
       pedido_estado = CASE WHEN pedido_at IS ? THEN NULL ELSE pedido_estado END,
       pedido_por = CASE WHEN pedido_at IS ? THEN NULL ELSE pedido_por END,
       pedido_por_nome = CASE WHEN pedido_at IS ? THEN NULL ELSE pedido_por_nome END,
       pedido_at = CASE WHEN pedido_at IS ? THEN NULL ELSE pedido_at END`
  ).bind(d.id, d.categoria, d.mensagem, d.ficheiro, d.linha, d.versao, d.n, d.pessoas, d.estado, d.created_at, d.updated_at,
    visto, visto, visto, visto).run();
  return { reabriu, aplicou: novo };
}

/* Passa um erro da produção para a base da equipa, depois de ele já estar
   guardado. Fora da produção não faz nada. Nunca lança nem atrasa quem chama:
   corre à parte, e se a base da equipa não responder a hora certa acerta.
   Recebe: env; ctx (opcional) — o contexto de execução, onde o trabalho fica a
   correr (sem ele, espera-se); id — o do pedido; aoReabrir (opcional) — a
   função a chamar quando um erro dado como concluído no dev voltou.
   Devolve: promessa vazia. */
export async function publicarErro(env, ctx, id, aoReabrir) {
  if (!publica(env)) return;
  const trabalho = acertarErro(env, id)
    .then((r) => { if (r.reabriu && aoReabrir) return aoReabrir(); })
    .catch((e) => registarErro('erros de produção: a base da equipa não ficou a par', e));
  if (ctx && ctx.waitUntil) ctx.waitUntil(trabalho); else await trabalho;
}

/* O acerto da hora certa, na produção: aplica o que o dev pediu, passa o que
   ainda não passou (os erros de antes desta tabela, e os que falharam), tira
   as linhas dos pedidos que já não existem ou mudaram de categoria, e as dos
   concluídos há mais de 90 dias.
   Recebe: env; agora — o instante (ms).
   Devolve: promessa de { acertos, tirados, falhas, porFazer } (falhas: as que
   ficam para a próxima hora); fora da produção, null. */
export async function acertarErrosDeProducao(env, agora) {
  if (!publica(env)) return null;
  const corte = agora - DIAS_DEPOIS_DE_FECHADO * DIA_MS;
  const ts = (await env.DB.prepare(
    SQL_DO_ERRO + ` WHERE ${SQL_CATEGORIAS} AND (t.status <> 'concluido' OR t.updated_at >= ?) ORDER BY t.updated_at DESC LIMIT ?`
  ).bind(corte, TETO_DE_LINHAS).all()).results;
  const ls = (await env.EQUIPA_DB.prepare(
    'SELECT id, categoria, estado, n, pessoas, versao, updated_at, pedido_at FROM erros_de_producao ORDER BY (pedido_at IS NULL), updated_at DESC LIMIT ?'
  ).bind(TETO_DE_LINHAS).all()).results;
  const linhas = new Map(ls.map((l) => [l.id, l])), vistos = new Set(ts.map((t) => t.id));
  const igual = (t, l) => l.pedido_at == null && l.estado === t.status && l.n === t.n && l.pessoas === t.pessoas &&
    l.updated_at === t.updated_at && l.categoria === t.category;
  // primeiro o que alguém pediu e está à espera
  const pedidos = ls.filter((l) => l.pedido_at != null).map((l) => l.id);
  const mudados = ts.filter((t) => { const l = linhas.get(t.id); return !l || !igual(t, l); }).map((t) => t.id);
  // uma linha sem o seu pedido entre os lidos: apagado, de outra categoria, ou concluído há muito
  const soltas = ls.filter((l) => !vistos.has(l.id) && (l.estado !== 'concluido' || l.updated_at >= corte)).map((l) => l.id);
  const aFazer = [...new Set(pedidos.concat(mudados, soltas))];
  let falhas = 0;
  for (const id of aFazer.slice(0, ACERTOS_POR_VEZ)) {
    try { await acertarErro(env, id); } catch (e) { falhas++; registarErro('erros de produção: uma linha não se acertou', e); }
  }
  const poda = await env.EQUIPA_DB.prepare("DELETE FROM erros_de_producao WHERE estado = 'concluido' AND updated_at < ?").bind(corte).run();
  return {
    acertos: Math.min(aFazer.length, ACERTOS_POR_VEZ) - falhas, tirados: (poda.meta && poda.meta.changes) || 0,
    falhas, porFazer: Math.max(0, aFazer.length - ACERTOS_POR_VEZ),
  };
}

/* ------------------------------ do lado do dev ------------------------------ */

// O que distingue, no back office, o id de um erro de produção do de um pedido daqui.
export const PREFIXO_DE_PRODUCAO = 'prod-';
// o estado que se mostra: o que se pediu, enquanto a produção não o aplica
const SQL_ESTADO = 'COALESCE(pedido_estado, estado)';

/* Uma linha da base da equipa na forma de um pedido do back office.
   Recebe: l — a linha de erros_de_producao.
   Devolve: o objeto, com origem 'producao' e o id com o prefixo. */
function paraOBackOffice(l) {
  return {
    id: PREFIXO_DE_PRODUCAO + l.id, origem: 'producao', kind: 'problema', category: l.categoria, subject: l.mensagem,
    status: l.pedido_estado || l.estado, n: l.n, pessoas: l.pessoas, versao: l.versao, ficheiro: l.ficheiro, linha: l.linha,
    created_at: l.created_at, updated_at: l.updated_at,
    pedido: l.pedido_estado ? { estado: l.pedido_estado, antes: l.estado, em: l.pedido_at, por: l.pedido_por_nome || l.pedido_por } : null,
  };
}

/* Os erros de produção que entram na lista de erros do dev.
   Recebe: env; f — { cats (as categorias que o cargo vê), estado ('abertos',
   um estado, ou '' para todos), procura (texto), porId (o começo de um id, ou
   '') }.
   Devolve: promessa de { erros, falhou }: a lista, e se a base da equipa não
   respondeu (ou não há ligação). Na produção, e sem nenhuma destas
   categorias, a lista vem vazia. */
export async function errosDeProducao(env, f) {
  const cats = CATEGORIAS_DO_DEV.filter((c) => f.cats.indexOf(c) > -1);
  if (ambienteDaEquipa(env) === 'producao' || !cats.length) return { erros: [], falhou: false };
  const onde = ['categoria IN (SELECT value FROM json_each(?))'], vals = [JSON.stringify(cats)];
  if (f.porId) { onde.push('id LIKE ?'); vals.push(f.porId + '%'); }
  else {
    if (f.estado === 'abertos') onde.push(SQL_ESTADO + " <> 'concluido'");
    else if (f.estado) { onde.push(SQL_ESTADO + ' = ?'); vals.push(f.estado); }
    if (f.procura) { onde.push('(mensagem LIKE ? OR ficheiro LIKE ?)'); vals.push('%' + f.procura + '%', '%' + f.procura + '%'); }
  }
  try {
    const sql = 'SELECT * FROM erros_de_producao WHERE ' + onde.join(' AND ') + ' ORDER BY (' + SQL_ESTADO + " <> 'concluido') DESC, updated_at DESC LIMIT 100";
    return { erros: (await env.EQUIPA_DB.prepare(sql).bind(...vals).all()).results.map(paraOBackOffice), falhou: false };
  } catch (e) {
    registarErro('erros de produção: a lista não se leu', e);
    return { erros: [], falhou: true };
  }
}

/* Um erro de produção, para o abrir no dev.
   Recebe: env; id — com ou sem o prefixo; cats — as categorias que o cargo vê.
   Devolve: promessa de { erro } (o erro, null se não existe ou é de outro
   cargo) ou { falhou: true } quando a base da equipa não respondeu. */
export async function erroDeProducao(env, id, cats) {
  if (ambienteDaEquipa(env) === 'producao') return { erro: null };
  try {
    const l = await env.EQUIPA_DB.prepare('SELECT * FROM erros_de_producao WHERE id = ?')
      .bind(String(id).replace(/^prod-/, '')).first();
    return { erro: l && CATEGORIAS_DO_DEV.indexOf(l.categoria) > -1 && cats.indexOf(l.categoria) > -1 ? paraOBackOffice(l) : null };
  } catch (e) {
    registarErro('erros de produção: um erro não se leu', e);
    return { falhou: true };
  }
}

/* Deixa escrito o que se pede à produção para fazer a um erro. Voltar ao
   estado em que ele já está desfaz o pedido que houvesse.
   Recebe: env; eu — a sessão de equipa; id — com ou sem o prefixo; estado — um
   dos ESTADOS_A_PEDIR.
   Devolve: promessa de true quando ficou escrito, false se a linha já não existe. */
export async function pedirEstado(env, eu, id, estado) {
  const r = await env.EQUIPA_DB.prepare(
    `UPDATE erros_de_producao SET pedido_estado = CASE WHEN estado = ? THEN NULL ELSE ? END, pedido_at = CASE WHEN estado = ? THEN NULL ELSE ? END,
            pedido_por = CASE WHEN estado = ? THEN NULL ELSE ? END, pedido_por_nome = CASE WHEN estado = ? THEN NULL ELSE ? END WHERE id = ?`
  ).bind(estado, estado, estado, now(), estado, eu.discordId || '?', estado, eu.nome || '', String(id).replace(/^prod-/, '')).run();
  return !!(r.meta && r.meta.changes === 1);
}
