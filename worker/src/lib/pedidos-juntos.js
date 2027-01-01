/* Os pedidos de ajuda do mesmo problema, juntos (KAN-531, migração 0056).

   Um pedido junta-se a outro, o principal (tickets.junto_a), ou a um cartão
   do kanban (tickets.cartao). O grupo de um pedido são os que estão juntos a
   ele e os que estão ligados ao mesmo cartão, com os juntos a esses. Juntar é
   só uma marca: cada pessoa continua a ver o seu pedido e mais nada, porque a
   app nunca recebe estas colunas (rotas/tickets.js:pedidosDaPessoa). O que
   chega a todos é a resposta que alguém da equipa envia com «Enviar a todos».

   As instruções da resposta proposta (passosDaProposta) são também do
   scripts/ticket.mjs, que as corre na base da produção. */

import { now } from './http.js';
import { vePedido, sqlDosPedidos } from './papeis.js';

// quantos pedidos cabem num grupo: cada um é um email no mesmo «Enviar a todos»
export const MAX_JUNTOS = 20;
// até onde se mostra o que a pessoa escreveu, em cada pedido junto
const TRECHO = 220;

/* O número de um cartão do kanban escrito por alguém.
   Recebe: v — «KAN-12», «kan 12» ou «12».
   Devolve: o número, ou null quando não é um cartão. */
export function numeroDoCartao(v) {
  const m = /^(?:kan[\s-]*)?(\d{1,6})$/i.exec(String(v == null ? '' : v).trim());
  return m && Number(m[1]) > 0 ? Number(m[1]) : null;
}

/* A condição SQL de um pedido estar no grupo de outro, sem contar o próprio.
   É SQL fixo; leva quatro ?: o id do outro, o id outra vez, e duas vezes o
   cartão dele (null sem cartão, e então essa parte não apanha nada).
   Devolve: o SQL, sobre a linha t de tickets. */
function sqlNoGrupo() {
  return "t.category = 'user' AND t.id <> ? AND (t.junto_a = ? OR t.cartao = ? OR t.junto_a IN (SELECT c.id FROM tickets c WHERE c.cartao = ?))";
}

/* O grupo de um pedido, para o detalhe do back office.
   Recebe: env; t — o pedido (a linha de tickets); pap — os papéis de quem o
   abre: um pedido que eles não veem (lib/papeis.js:vePedido) não sai daqui.
   Devolve: promessa de { principal — { id, subject, status } quando este está
   junto a outro, ou null; deOutro — true quando esse outro não é destes
   papéis; cartao — o número, ou null; juntos — os outros do
   grupo, do mais antigo ao mais novo: { id, subject, status, nome (o email,
   numa conta sem nome), nomeDaConta, direto (se está junto a este mesmo), trecho — o último que a pessoa escreveu —,
   ultima — o id dessa mensagem ('' quando é o próprio pedido) —, nova — a
   pessoa escreveu depois da equipa } }. */
export async function grupoDoPedido(env, t, pap) {
  const principal = t.junto_a
    ? await env.DB.prepare('SELECT id, subject, status, category, kind FROM tickets WHERE id = ?').bind(t.junto_a).first() : null;
  const ve = !!principal && vePedido(pap, principal);
  const cartao = t.cartao == null ? null : Number(t.cartao);
  const rows = (await env.DB.prepare(
    `SELECT t.id, t.subject, t.body, t.status, t.junto_a, u.name AS nome, u.email,
            (SELECT m.id FROM ticket_msgs m WHERE m.ticket_id = t.id AND m.tipo = 'pessoa' ORDER BY m.rowid DESC LIMIT 1) AS ultima,
            (SELECT m.texto FROM ticket_msgs m WHERE m.ticket_id = t.id AND m.tipo = 'pessoa' ORDER BY m.rowid DESC LIMIT 1) AS escreveu,
            (SELECT m.tipo FROM ticket_msgs m WHERE m.ticket_id = t.id AND m.tipo IN ('resposta', 'pessoa') ORDER BY m.at DESC, m.rowid DESC LIMIT 1) AS ultima_de
       FROM tickets t LEFT JOIN users u ON u.id = t.user_id
      WHERE ${sqlNoGrupo()} AND ${sqlDosPedidos(pap)} ORDER BY (t.status = 'concluido'), t.created_at LIMIT 100`
  ).bind(t.id, t.id, cartao, cartao).all()).results || [];
  return {
    principal: ve ? { id: principal.id, subject: principal.subject, status: principal.status } : null,
    deOutro: !!principal && !ve,
    cartao,
    juntos: rows.map((r) => {
      const texto = String(r.escreveu || r.body || '').trim();
      return {
        id: r.id, subject: r.subject, status: r.status, nome: r.nome || r.email || '', nomeDaConta: r.nome || '', direto: r.junto_a === t.id,
        trecho: texto.length > TRECHO ? texto.slice(0, TRECHO - 1).trimEnd() + '…' : texto,
        ultima: r.ultima || '', nova: r.ultima_de === 'pessoa' && r.status !== 'concluido',
      };
    }),
  };
}

/* O que alguém escreveu em «Juntar a…» é que pedido?
   Recebe: env; comeco — o id, inteiro ou os primeiros algarismos, em
   minúsculas (equipa-api.js:idProcurado).
   Devolve: promessa da linha { id, category, kind, status, junto_a }, de null sem
   nenhum, ou de { varios: true } quando mais do que um começa assim. */
export async function pedidoPeloComeco(env, comeco) {
  const rows = (await env.DB.prepare(
    "SELECT id, category, kind, status, junto_a FROM tickets WHERE category = 'user' AND id LIKE ? LIMIT 2"
  ).bind(comeco + '%').all()).results || [];
  return rows.length > 1 ? { varios: true } : rows[0] || null;
}

/* Junta um pedido a outro. A escrita repete as condições todas: os dois por
   concluir, este livre e sem pedidos juntos a ele, o outro sem estar junto a
   ninguém, e lugar no grupo.
   Recebe: env; id — o pedido; principal — o pedido a que se junta.
   Devolve: promessa de true quando ficou junto. */
export async function juntarAoPedido(env, id, principal) {
  const r = await env.DB.prepare(
    `UPDATE tickets SET junto_a = ?
      WHERE id = ? AND id <> ? AND category = 'user' AND status <> 'concluido' AND junto_a IS NULL AND cartao IS NULL
        AND NOT EXISTS (SELECT 1 FROM tickets j WHERE j.junto_a = tickets.id)
        AND EXISTS (SELECT 1 FROM tickets p WHERE p.id = ? AND p.category = 'user' AND p.status <> 'concluido' AND p.junto_a IS NULL)
        AND (SELECT COUNT(*) FROM tickets j WHERE j.junto_a = ?) < ?`
  ).bind(principal, id, principal, principal, principal, MAX_JUNTOS - 1).run();
  return !!(r.meta && r.meta.changes >= 1);
}

/* Liga um pedido a um cartão do kanban.
   Recebe: env; id — o pedido; cartao — o número.
   Devolve: promessa de true quando ficou ligado. */
export async function juntarAoCartao(env, id, cartao) {
  const r = await env.DB.prepare(
    `UPDATE tickets SET cartao = ? WHERE id = ? AND category = 'user' AND status <> 'concluido' AND junto_a IS NULL
        AND (SELECT COUNT(*) FROM tickets j WHERE j.cartao = ? AND j.id <> ?) < ?`
  ).bind(cartao, id, cartao, id, MAX_JUNTOS - 1).run();
  return !!(r.meta && r.meta.changes >= 1);
}

/* Separa um pedido do principal ou do cartão. Não mexe em mais nada.
   Recebe: env; id — o pedido; de — 'pedido' ou 'cartao'.
   Devolve: promessa de true quando havia o que separar. */
export async function separar(env, id, de) {
  const r = await (de === 'cartao'
    ? env.DB.prepare('UPDATE tickets SET cartao = NULL WHERE id = ? AND cartao IS NOT NULL')
    : env.DB.prepare('UPDATE tickets SET junto_a = NULL WHERE id = ? AND junto_a IS NOT NULL')
  ).bind(id).run();
  return !!(r.meta && r.meta.changes >= 1);
}

/* Responde a todos os pedidos de um grupo e conclui-os, numa transação. Cada
   um só recebe a resposta se, no instante da escrita, ainda está por concluir,
   ainda é do grupo, e a pessoa não escreveu depois do que a equipa viu. Nenhum
   a recebe se o pedido de onde se envia deixou de estar tomado e aceite, ou se
   a pessoa dele escreveu entretanto. Os que ninguém tinha tomado ou aceitado
   ficam com quem envia e com a decisão do pedido de onde se envia.
   Recebe: env; eu — a sessão de equipa; t — o pedido de onde se envia (a
   linha de tickets); envios — [{ id, ultima, texto }], com o próprio pedido,
   até MAX_JUNTOS.
   Devolve: promessa dos ids a que a resposta chegou. */
export async function enviarATodos(env, eu, t, envios) {
  const agora = now(), quem = (eu && eu.discordId) || '?', nome = (eu && eu.nome) || '';
  const lista = JSON.stringify(envios.map((e) => ({ id: e.id, ultima: e.ultima || '', texto: e.texto, msg: crypto.randomUUID() })));
  const cartao = t.cartao == null ? null : Number(t.cartao);
  const ultima = (envios.find((e) => e.id === t.id) || {}).ultima || '';
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at)
       SELECT json_extract(j.value, '$.msg'), t.id, 'resposta', json_extract(j.value, '$.texto'), ?, ?, ?, ?
         FROM json_each(?) j JOIN tickets t ON t.id = json_extract(j.value, '$.id')
        WHERE t.status <> 'concluido' AND (t.id = ? OR (${sqlNoGrupo()}))
          AND NOT EXISTS (SELECT 1 FROM ticket_msgs n WHERE n.ticket_id = t.id AND n.tipo = 'pessoa'
                AND n.rowid > COALESCE((SELECT v.rowid FROM ticket_msgs v WHERE v.id = json_extract(j.value, '$.ultima')), 0))
          AND EXISTS (SELECT 1 FROM tickets p WHERE p.id = ? AND p.category = 'user' AND p.status <> 'concluido'
                AND p.assignee IS NOT NULL AND p.assignee <> '' AND p.accepted_at IS NOT NULL
                AND NOT EXISTS (SELECT 1 FROM ticket_msgs n WHERE n.ticket_id = p.id AND n.tipo = 'pessoa'
                      AND n.rowid > COALESCE((SELECT v.rowid FROM ticket_msgs v WHERE v.id = ?), 0)))`
    ).bind(quem, nome, (eu && eu.papel) || '', agora, lista, t.id, t.id, t.id, cartao, cartao, t.id, ultima),
    env.DB.prepare(
      `UPDATE tickets SET status = 'concluido', updated_at = ?, draft_reply = NULL, draft_at = NULL,
              reply = (SELECT json_extract(j.value, '$.texto') FROM json_each(?) j WHERE json_extract(j.value, '$.id') = tickets.id),
              assignee = COALESCE(NULLIF(assignee, ''), ?), assignee_nome = CASE WHEN COALESCE(assignee, '') = '' THEN ? ELSE assignee_nome END,
              accepted_by = CASE WHEN accepted_at IS NULL THEN ? ELSE accepted_by END,
              accepted_by_nome = CASE WHEN accepted_at IS NULL THEN ? ELSE accepted_by_nome END,
              accepted_at = COALESCE(accepted_at, ?)
        WHERE status <> 'concluido'
          AND id IN (SELECT m.ticket_id FROM ticket_msgs m WHERE m.id IN (SELECT json_extract(value, '$.msg') FROM json_each(?)))`
    ).bind(agora, lista, quem, nome, t.accepted_by, t.accepted_by_nome, agora, lista),
    // e uma linha na auditoria de cada um dos outros, com o pedido de onde se enviou (KAN-531)
    env.DB.prepare(
      `INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe)
       SELECT ?, ?, ?, ?, 'pedido.fechar', m.ticket_id, ? FROM ticket_msgs m
        WHERE m.id IN (SELECT json_extract(value, '$.msg') FROM json_each(?)) AND m.ticket_id <> ?`
    ).bind(agora, quem, nome, ((eu && eu.papeis) || [eu && eu.papel]).filter(Boolean).join('+'), 'com o pedido ' + t.id, lista, t.id),
  ]);
  const foram = await env.DB.prepare(
    "SELECT m.ticket_id AS id FROM ticket_msgs m WHERE m.id IN (SELECT json_extract(value, '$.msg') FROM json_each(?))"
  ).bind(lista).all();
  return (foram.results || []).map((r) => r.id);
}

/* A resposta que se propõe quando ninguém escreveu outra para o cartão.
   Recebe: versao — o número da versão que chegou à produção.
   Devolve: o texto. */
export function propostaDaVersao(versao) {
  return 'O que nos contaste neste pedido já está resolvido na versão ' + versao + ' da app. Fecha e volta a abrir a app para a receberes. Se continuar a acontecer, escreve-nos neste pedido.';
}

/* As instruções que deixam a mesma resposta proposta em todos os pedidos
   ligados a um cartão que chegou à produção: o que lhe deu origem, os ligados
   ao número dele, e os juntos a uns e a outros. Só nos que estão por concluir.
   Nada sai daqui para as pessoas: é a equipa que lê e envia. O pedido de
   origem fica também com o número do cartão, para o «Enviar a todos» os
   apanhar juntos.
   Recebe: p — { cartao — o número; origem — o id do pedido que deu origem ao
   cartão, ou ''; texto — a resposta; agora — ms; porCima — true quando o texto
   se escreveu para este cartão: troca também uma proposta que já lá esteja }.
   Devolve: a lista de { sql, params }, para uma transação. */
export function passosDaProposta({ cartao, origem, texto, agora, porCima }) {
  const grupo = '(cartao = ? OR id = ? OR junto_a IN (SELECT c.id FROM tickets c WHERE c.cartao = ? OR c.id = ?))';
  const quais = "category = 'user' AND status <> 'concluido' AND refused_at IS NULL AND " + grupo;
  const ids = [cartao, origem || '', cartao, origem || ''];
  return [
    { sql: "UPDATE tickets SET cartao = ? WHERE id = ? AND category = 'user' AND cartao IS NULL AND junto_a IS NULL", params: [cartao, origem || ''] },
    {
      sql: "UPDATE tickets SET draft_reply = ?, draft_at = ?, updated_at = ?, status = CASE WHEN accepted_at IS NOT NULL THEN 'resolucao' ELSE status END WHERE " + quais + (porCima ? '' : ' AND draft_reply IS NULL'),
      params: [texto, agora, agora].concat(ids),
    },
    {
      sql: "INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) SELECT ?, 'claude', 'Claude', 'script', 'pedido.propor', id, ? FROM tickets WHERE draft_at = ? AND " + quais,
      params: [agora, 'proposta do cartão KAN-' + cartao, agora].concat(ids),
    },
  ];
}
