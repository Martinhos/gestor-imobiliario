/* Em que ponto está o cartão de um pedido, visto do back office de produção
   (KAN-504). O kanban vive na base do dev, que a produção não lê: o dev escreve
   na base da equipa (EQUIPA_DB) o número e a coluna de cada cartão, e mais
   nada, e a produção lê daí.

   O dev escreve depois de cada mudança no quadro, e à hora certa: um cartão
   movido pelo scripts/kanban.mjs, que fala com a base sem passar pelo worker,
   chega à produção nessa hora. */

import { ambienteDaEquipa } from './papeis.js';
import { KAN_PRODUCAO, chaveDe } from './kanban.js';
import { registarErro } from './relatos.js';

// Quantos dias fica a linha de um cartão depois de ele chegar a Produção.
export const DIAS_DEPOIS_DE_PRODUCAO = 180;
const DIA_MS = 86400000;

/* O que cada coluna quer dizer a quem atende, e se já pode responder. Uma
   coluna que não está aqui (as que o master cria) conta como «À espera». */
const PONTOS = {
  'auto-tests': ['Em curso', 'Está a ser feito. Ainda não chegou à app.'],
  'human-tests': ['Em testes', 'Está feito e a ser experimentado pela equipa. Ainda não chegou à app.'],
  staging: ['Pronto para a próxima versão', 'Está pronto, mas ainda não chegou à app. Chega na próxima versão.'],
  [KAN_PRODUCAO]: ['Em produção', 'Já está na app. Podes responder à pessoa.'],
};
const A_ESPERA = ['À espera', 'Ainda não está a ser feito. Não há data para dizer à pessoa.'];

/* O estado de um cartão nas palavras de quem atende.
   Recebe: coluna — o id da coluna do kanban.
   Devolve: { nome, frase }. */
export function pontoDoCartao(coluna) {
  const p = Object.prototype.hasOwnProperty.call(PONTOS, coluna) ? PONTOS[coluna] : A_ESPERA;
  return { nome: p[0], frase: p[1] };
}

/* Põe a base da equipa a par do quadro: escreve as colunas que mudaram, e tira
   os cartões removidos e os que estão em Produção há mais de 180 dias. Na
   produção não faz nada, que lá não há quadro.
   Recebe: env; agora — o instante (ms).
   Devolve: promessa de { mudaram, sairam }, ou de null na produção ou sem a
   ligação. Lança quando uma das bases falha. */
export async function passarCartoes(env, agora) {
  if (ambienteDaEquipa(env) === 'producao' || !env.EQUIPA_DB) return null;
  const cartoes = (await env.DB.prepare(
    `SELECT numero AS n, coluna_id AS c, CASE WHEN origem_tipo = 'pedido' THEN origem_id END AS p FROM kanban_cartoes
      WHERE removed_at IS NULL AND (coluna_id <> ? OR COALESCE(concluido_at, updated_at) >= ?)`
  ).bind(KAN_PRODUCAO, agora - DIAS_DEPOIS_DE_PRODUCAO * DIA_MS).all()).results;
  const lista = JSON.stringify(cartoes);
  const [escritos, tirados] = await env.EQUIPA_DB.batch([
    // o «WHERE 1» separa o SELECT do ON CONFLICT, que o SQLite confundia com um JOIN
    env.EQUIPA_DB.prepare(
      `INSERT INTO cartoes_do_kanban (numero, coluna, pedido_id, updated_at)
       SELECT json_extract(value, '$.n'), json_extract(value, '$.c'), json_extract(value, '$.p'), ? FROM json_each(?) WHERE 1
       ON CONFLICT(numero) DO UPDATE SET coluna = excluded.coluna, pedido_id = excluded.pedido_id, updated_at = excluded.updated_at
         WHERE coluna <> excluded.coluna OR pedido_id IS NOT excluded.pedido_id`
    ).bind(agora, lista),
    env.EQUIPA_DB.prepare("DELETE FROM cartoes_do_kanban WHERE numero NOT IN (SELECT json_extract(value, '$.n') FROM json_each(?))").bind(lista),
  ]);
  return { mudaram: (escritos.meta && escritos.meta.changes) || 0, sairam: (tirados.meta && tirados.meta.changes) || 0 };
}

/* passarCartoes depois de uma mudança no quadro: nunca lança, nem faz esperar
   quem mexeu no cartão. Se falhar, a hora certa acerta.
   Recebe: env; ctx (opcional) — o contexto de execução, onde o trabalho fica a
   correr (sem ele, espera-se).
   Devolve: promessa vazia. */
export async function avisarProducao(env, ctx) {
  const trabalho = passarCartoes(env, Date.now()).catch((e) => registarErro('kanban: a produção não ficou a par dos cartões', e));
  if (ctx && ctx.waitUntil) ctx.waitUntil(trabalho); else await trabalho;
}

/* O ponto em que está o cartão de um pedido: o que nasceu dele ou do principal
   a que está junto, ou aquele a que um dos dois foi ligado à mão. Com mais do
   que um, vale o mais atrasado: só se diz que está na app quando está tudo.
   Recebe: env; t — o pedido ({ id, junto_a, cartao }).
   Devolve: promessa de { chave ('KAN-12'), nome, frase }, ou de null sem cartão, no
   dev (onde o quadro está à mão) ou com a base da equipa em baixo. */
export async function pontoDoPedido(env, t) {
  if (ambienteDaEquipa(env) === 'dev' || !env.EQUIPA_DB) return null;
  try {
    const principal = t.junto_a ? await env.DB.prepare('SELECT cartao FROM tickets WHERE id = ?').bind(t.junto_a).first() : null;
    const ids = JSON.stringify([t.id, t.junto_a].filter(Boolean));
    const numeros = JSON.stringify([t.cartao, principal && principal.cartao].filter((n) => n != null).map(Number));
    const ls = (await env.EQUIPA_DB.prepare(
      `SELECT numero, coluna FROM cartoes_do_kanban
        WHERE pedido_id IN (SELECT value FROM json_each(?)) OR numero IN (SELECT value FROM json_each(?)) ORDER BY numero`
    ).bind(ids, numeros).all()).results;
    if (!ls.length) return null;
    const ordem = Object.keys(PONTOS);
    const l = ls.reduce((a, b) => (ordem.indexOf(b.coluna) < ordem.indexOf(a.coluna) ? b : a));
    return Object.assign({ chave: chaveDe(l.numero) }, pontoDoCartao(l.coluna));
  } catch (e) {
    registarErro('kanban: o ponto do cartão de um pedido não se leu', e);
    return null;
  }
}
