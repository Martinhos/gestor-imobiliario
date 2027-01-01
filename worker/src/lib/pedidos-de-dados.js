/* Os pedidos sobre os dados pessoais (KAN-525, migração 0057): uma cópia, a
   correção, o apagamento, ou a oposição a um tratamento. São pedidos de ajuda
   como os outros (tickets, category 'user') com kind 'dados': não se aceitam
   nem se recusam, porque a lei obriga a responder no prazo de um mês, que pode
   ir até três se a pessoa for avisada no primeiro (RGPD, artigo 12.º, n.º 3).
   Quem os vê e quem os trata está em lib/papeis.js:DADOS_PESSOAIS. */

import { emLisboa, deLisboa } from './caixa-pedidos.js';

// quantos dias antes da data-limite o back office avisa
export const DIAS_DE_AVISO = 7;
const DIA = 86400000;

/* O que a pessoa pode pedir. assunto — o do pedido; texto — o corpo de quem não
   acrescenta nada; obrigatorio — sem uma explicação não se consegue responder. */
export const DIREITOS = {
  copia: { assunto: 'Os meus dados: uma cópia', texto: 'Quero uma cópia dos meus dados.' },
  corrigir: { assunto: 'Os meus dados: corrigir', obrigatorio: 'Escreve o que está errado e como deve ficar.' },
  apagar: { assunto: 'Os meus dados: apagar', texto: 'Quero que apaguem os meus dados.' },
  opor: { assunto: 'Os meus dados: opor-me a um tratamento', obrigatorio: 'Escreve a que te opões.' },
};

/* O direito que veio no corpo, só se é um dos da lista.
   Recebe: d — o texto.
   Devolve: a entrada de DIREITOS, ou null. */
export const direitoDe = (d) => (Object.prototype.hasOwnProperty.call(DIREITOS, String(d)) ? DIREITOS[d] : null);

/* A data-limite: o fim do mesmo dia, tantos meses de calendário depois, em
   Lisboa. Num mês que não tem esse dia, o fim do último dia dele: um pedido de
   31 de janeiro acaba a 28 (ou 29) de fevereiro.
   Recebe: ms — quando a pessoa pediu; meses.
   Devolve: o último milissegundo do dia, em ms. */
export function prazoDoPedido(ms, meses) {
  const d = new Date(emLisboa(ms)), mes = d.getUTCMonth() + meses;
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), mes + 1, 0)).getUTCDate();
  return deLisboa(Date.UTC(d.getUTCFullYear(), mes, Math.min(d.getUTCDate(), ultimo) + 1)) - 1;
}

/* O dia de uma data-limite, em Lisboa.
   Recebe: prazo — em ms.
   Devolve: 'AAAA-MM-DD'. */
export const diaDoPrazo = (prazo) => new Date(emLisboa(prazo)).toISOString().slice(0, 10);

/* Quanto falta para a data-limite, em dias do calendário de Lisboa.
   Recebe: prazo — a data-limite, em ms; agora.
   Devolve: { aviso: 'passou', 'perto' (DIAS_DE_AVISO dias ou menos) ou '',
   dias — os que faltam (negativo depois dela) }. */
export function avisoDoPrazo(prazo, agora) {
  const dias = Math.floor(emLisboa(prazo) / DIA) - Math.floor(emLisboa(agora) / DIA);
  return { aviso: dias < 0 ? 'passou' : dias <= DIAS_DE_AVISO ? 'perto' : '', dias };
}

/* Cria um pedido sobre os dados pessoais. O mesmo direito não se pede duas
   vezes ao mesmo tempo: um envio repetido, ou um segundo toque, não faz dois.
   Recebe: env; uid — a conta; direito — uma chave de DIREITOS; texto — o que a
   pessoa acrescentou (pode ser ''); context — a versão e o browser; agora.
   Devolve: promessa de { id, subject, prazo (ms) }, ou null quando já há um
   igual por concluir. */
export async function criarPedidoDeDados(env, uid, direito, texto, context, agora) {
  const d = DIREITOS[direito], id = crypto.randomUUID();
  const row = { id, subject: d.assunto, prazo: prazoDoPedido(agora, 1) };
  const [criado] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, context, created_at, updated_at)
       SELECT ?1, ?2, 'dados', ?3, ?4, 'criado', 'user', ?5, ?6, ?6
        WHERE NOT EXISTS (SELECT 1 FROM pedidos_de_dados p JOIN tickets t ON t.id = p.ticket_id
                           WHERE p.user_id = ?2 AND p.direito = ?7 AND t.status <> 'concluido')`
    ).bind(id, uid, d.assunto, texto || d.texto, context, agora, direito),
    env.DB.prepare(
      `INSERT INTO pedidos_de_dados (ticket_id, user_id, direito, pedido_at, prazo_at)
       SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM tickets WHERE id = ?1)`
    ).bind(id, uid, direito, agora, row.prazo),
  ]);
  return criado && criado.meta && criado.meta.changes >= 1 ? row : null;
}

/* O que um pedido sobre os dados tem a mais.
   Recebe: env; id — o pedido.
   Devolve: promessa da linha de pedidos_de_dados, ou null. */
export const dadosDoPedido = (env, id) => env.DB.prepare('SELECT * FROM pedidos_de_dados WHERE ticket_id = ?').bind(id).first();

// o pedido ainda se pode prorrogar: uma vez, antes da data-limite e por concluir. Devolve: o SQL, com dois ? (o pedido e a hora).
const sqlPorProrrogar = () => "ticket_id = ? AND prorrogado_at IS NULL AND prazo_at >= ? AND EXISTS (SELECT 1 FROM tickets t WHERE t.id = pedidos_de_dados.ticket_id AND t.status <> 'concluido')";
// a prorrogação deste mesmo lote pegou. Devolve: o SQL, com dois ? (o pedido e a hora).
const sqlProrrogado = () => 'EXISTS (SELECT 1 FROM pedidos_de_dados WHERE ticket_id = ? AND prorrogado_at = ?)';

/* Mais dois meses para responder: a pessoa fica avisada, com o motivo, na
   conversa do pedido. Só uma vez, e só antes de o primeiro mês acabar.
   Recebe: env; eu — a sessão de equipa; p — a linha de pedidos_de_dados; texto
   — o que a pessoa lê; agora.
   Devolve: promessa de true quando ficou feito. */
export async function prorrogar(env, eu, p, texto, agora) {
  const prazo = prazoDoPedido(p.pedido_at, 3);
  const [feito] = await env.DB.batch([
    env.DB.prepare(`UPDATE pedidos_de_dados SET prorrogado_at = ?, prazo_at = ? WHERE ${sqlPorProrrogar()}`).bind(agora, prazo, p.ticket_id, agora),
    env.DB.prepare(
      `INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) SELECT ?, ?, 'resposta', ?, ?, ?, ?, ? WHERE ${sqlProrrogado()}`
    ).bind(crypto.randomUUID(), p.ticket_id, texto, eu.discordId || '?', eu.nome || '', eu.papel || '', agora, p.ticket_id, agora),
    env.DB.prepare(`UPDATE tickets SET status = 'resolucao', reply = ?, updated_at = ? WHERE id = ? AND ${sqlProrrogado()}`).bind(texto, agora, p.ticket_id, p.ticket_id, agora),
  ]);
  return !!(feito && feito.meta && feito.meta.changes >= 1);
}

/* Quantos pedidos por concluir têm a data-limite perto, ou já passada.
   Recebe: env; agora.
   Devolve: promessa do número. */
export async function prazosAAcabar(env, agora) {
  const rows = (await env.DB.prepare(
    "SELECT p.prazo_at FROM pedidos_de_dados p JOIN tickets t ON t.id = p.ticket_id WHERE t.status <> 'concluido' AND p.prazo_at < ?"
  ).bind(agora + (DIAS_DE_AVISO + 2) * DIA).all()).results || [];
  return rows.filter((r) => avisoDoPrazo(r.prazo_at, agora).aviso).length;
}

/* As linhas dos pedidos que saíram com uma conta que se apaga, para a seguir ao
   DELETE deles (lib/acesso.js:apagarPedidosDaConta). As contas de teste do dev
   ficam com os pedidos, e por isso com estas.
   Recebe: env; uid — a conta.
   Devolve: a instrução. */
export const apagarPedidosDeDados = (env, uid) => env.DB.prepare(
  'DELETE FROM pedidos_de_dados WHERE user_id = ? AND NOT EXISTS (SELECT 1 FROM tickets t WHERE t.id = pedidos_de_dados.ticket_id)'
).bind(uid);
