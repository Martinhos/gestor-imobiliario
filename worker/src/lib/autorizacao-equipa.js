// A autorização que a pessoa dá à equipa para ver a sua conta, num pedido de
// ajuda dela, e a lista das vezes que alguém da equipa a viu (KAN-528,
// migrações 0040 e 0043; a decisão do Martinho de 2026-12-17: «Por pedido,
// até 7 dias»). A equipa pede num pedido (equipa-api.js, «Pedir para ver a
// conta»); a pessoa autoriza ou recusa no próprio pedido (rotas/autorizacao.js).
// A vista só de leitura do back office (KAN-527) usa autorizacaoAtiva,
// abrirVista, vistaEmCurso e fecharVista, e nunca abre uma vista sem
// autorização.
//
// Regras:
// · uma autorização é de um pedido de ajuda da pessoa (tickets, category
//   'user'); nunca há uma geral, nem por omissão, nem um prolongamento;
// · vale enquanto o pedido estiver aberto, até 7 dias (PRAZO_MS) a contar de
//   quando a pessoa autoriza; um pedido da equipa sem resposta caduca também
//   em 7 dias;
// · só uma viva (à espera ou em vigor) por pedido; acabada ou recusada, a
//   equipa pode pedir outra vez (com o travão autzp:, equipa-api.js);
// · concluir o pedido, por qualquer caminho, acaba com ela com a hora do
//   fecho (o gatilho autorizacao_fim_do_pedido da migração 0043), e reabri-lo
//   não a traz de volta;
// · remover fecha a autorização e as vistas abertas dela no mesmo instante;
// · a equipa só pede num pedido que alguém tomou e aceitou (o caminho de um
//   pedido: Tomar → Aceitar ou Recusar → Pedir para ver a conta → Concluir,
//   decisão do Martinho de 2026-12-17), e pede com um motivo (5 a 300
//   caracteres, migração 0044), que a pessoa lê antes de autorizar;
// · o motivo de uma vista é da equipa: vistasDe só o traz a pedido.

import { now } from './http.js';

/* Até quando vale uma autorização depois de a pessoa autorizar, e quanto
   tempo um pedido da equipa espera pela resposta: 7 dias (decisão do
   Martinho de 2026-12-17). Concluir o pedido corta antes. */
export const PRAZO_MS = 7 * 24 * 3600 * 1000;

/* Quanto tempo a autorização e as vistas dela ficam depois de a autorização
   acabar (expirar, ser removida ou recusada, ou o pedido ser concluído): um
   ano. Serve à pessoa (vê quem viu nos últimos meses) e à prova de que a
   equipa só entrou com autorização. */
export const GUARDA_MS = 365 * 24 * 3600 * 1000;

// quantas vistas a lista da pessoa traz, das mais recentes para trás
const VISTAS_NA_LISTA = 50;

/* Uma autorização em vigor no instante ?2, em SQL: a de um pedido, aceite pela
   pessoa, sem fim antes do prazo, dentro do prazo, e com o pedido (t) dela e
   por concluir — o JOIN é a segunda rede do gatilho da 0043. Usa os nomes a
   (autorizacoes_equipa) e t (tickets). */
const EM_VIGOR = `a.pedido_id IS NOT NULL AND a.aceite_at IS NOT NULL AND a.removida_at IS NULL
  AND a.aceite_at <= ?2 AND a.expira_at > ?2
  AND t.user_id = a.user_id AND t.category = 'user' AND t.status <> 'concluido'`;

/* O instante de referência: o dado, ou agora.
   Recebe: agora — ms, ou null/undefined.
   Devolve: o instante em ms. */
const instante = (agora) => (agora == null ? now() : Number(agora));

/* A autorização em vigor de uma conta: a de um pedido dado, ou, sem pedido, a
   que vale até mais tarde.
   Recebe: env — o ambiente do worker (env.DB); userId — o id da conta;
   agora (opcional) — o instante em ms (Date.now() por omissão); pedidoId
   (opcional) — só a desse pedido.
   Devolve: promessa de { id, pedidoId, criadaAt, expiraAt, motivo } (criadaAt:
   quando a pessoa autorizou; motivo: o que a equipa escreveu ao pedir, '' numa
   de antes da 0044) ou de null, sem nenhuma. */
export async function autorizacaoAtiva(env, userId, agora, pedidoId) {
  const t = instante(agora);
  const doPedido = pedidoId == null ? '' : ' AND a.pedido_id = ?3';
  const s = env.DB.prepare(
    `SELECT a.id, a.pedido_id, a.aceite_at, a.expira_at, a.motivo FROM autorizacoes_equipa a JOIN tickets t ON t.id = a.pedido_id
      WHERE a.user_id = ?1 AND ${EM_VIGOR}${doPedido}
      ORDER BY a.expira_at DESC LIMIT 1`
  );
  const r = await (pedidoId == null ? s.bind(String(userId), t) : s.bind(String(userId), t, String(pedidoId))).first();
  return r ? { id: r.id, pedidoId: r.pedido_id, criadaAt: r.aceite_at, expiraAt: r.expira_at, motivo: r.motivo || '' } : null;
}

/* As autorizações em vigor de uma conta, uma por pedido, com o assunto de
   cada pedido (a ficha do back office pergunta qual) e o motivo com que a
   equipa pediu (sem ele, o «Ver a conta» pede-o).
   Recebe: env; userId — o id da conta; agora (opcional) — ms.
   Devolve: promessa de [{ id, pedidoId, kind (o tipo do pedido, para quem
   chama ver se é de quem pergunta), assunto, criadaAt, expiraAt, motivo }],
   a que vale até mais tarde primeiro. */
export async function autorizacoesAtivas(env, userId, agora) {
  const rs = (await env.DB.prepare(
    `SELECT a.id, a.pedido_id, a.aceite_at, a.expira_at, a.motivo, t.subject, t.kind FROM autorizacoes_equipa a JOIN tickets t ON t.id = a.pedido_id
      WHERE a.user_id = ?1 AND ${EM_VIGOR}
      ORDER BY a.expira_at DESC LIMIT 20`
  ).bind(String(userId), instante(agora)).all()).results || [];
  return rs.map((r) => ({ id: r.id, pedidoId: r.pedido_id, kind: r.kind, assunto: r.subject || '', criadaAt: r.aceite_at, expiraAt: r.expira_at, motivo: r.motivo || '' }));
}

// o motivo de um pedido para ver a conta: de 5 a 300 caracteres, como nas ações de conta
export const MOTIVO_MIN = 5;
export const MOTIVO_MAX = 300;

/* A equipa pede para ver a conta num pedido: nasce à espera da pessoa, por
   PRAZO_MS, com o motivo. Num só statement, para dois pedidos ao mesmo tempo
   não nascerem dois e o pedido não mudar entre a leitura e a escrita: só num
   pedido de ajuda da pessoa, por concluir, tomado e aceite (sem recusa), e
   sem outra à espera ou em vigor nesse pedido. Quem chama confere o papel, a
   conta, o motivo e o travão.
   Recebe: env; o — { userId, pedidoId, quem (o id de equipa de quem pede),
   nome (o nome dele), motivo (o texto da equipa, cortado a MOTIVO_MAX), agora
   (opcional, ms) }.
   Devolve: promessa de { id, pedidoId, pedidaAt, expiraAt, motivo }, ou de
   null quando não pode nascer. */
export async function pedirAutorizacao(env, o) {
  const t = instante(o.agora);
  const id = crypto.randomUUID();
  const uid = String(o.userId), pid = String(o.pedidoId);
  const motivo = String(o.motivo || '').trim().slice(0, MOTIVO_MAX);
  const r = await env.DB.prepare(
    `INSERT INTO autorizacoes_equipa (id, user_id, created_at, expira_at, removida_at, pedido_id, pedida_por, pedida_nome, aceite_at, fim_motivo, motivo)
     SELECT ?1, ?2, ?3, ?4, NULL, ?5, ?6, ?7, NULL, NULL, ?8
      WHERE EXISTS (SELECT 1 FROM tickets WHERE id = ?5 AND user_id = ?2 AND category = 'user' AND status <> 'concluido'
                       AND assignee IS NOT NULL AND accepted_at IS NOT NULL AND refused_at IS NULL)
        AND NOT EXISTS (SELECT 1 FROM autorizacoes_equipa WHERE pedido_id = ?5 AND removida_at IS NULL AND expira_at > ?3)`
  ).bind(id, uid, t, t + PRAZO_MS, pid, String(o.quem || ''), String(o.nome || '').trim().slice(0, 80) || 'Equipa', motivo || null).run();
  if (!(r && r.meta && r.meta.changes)) return null;
  return { id, pedidoId: pid, pedidaAt: t, expiraAt: t + PRAZO_MS, motivo };
}

/* A pessoa autoriza, no pedido, o pedido da equipa que está à espera: passa
   a valer PRAZO_MS a contar de agora (ou até o pedido ser concluído). Só com
   o gesto dela (rotas/autorizacao.js), e só num pedido dela por concluir.
   Recebe: env; userId — a conta (a da sessão); pedidoId; agora (opcional) — ms.
   Devolve: promessa de { id, pedidoId, criadaAt, expiraAt }, ou de null
   quando não havia nada à espera nesse pedido dela. */
export async function aceitarAutorizacao(env, userId, pedidoId, agora) {
  const t = instante(agora);
  const r = await env.DB.prepare(
    `UPDATE autorizacoes_equipa SET aceite_at = ?3, expira_at = ?3 + ${PRAZO_MS}
      WHERE user_id = ?1 AND pedido_id = ?2 AND aceite_at IS NULL AND removida_at IS NULL AND expira_at > ?3
        AND EXISTS (SELECT 1 FROM tickets WHERE id = ?2 AND user_id = ?1 AND category = 'user' AND status <> 'concluido')
      RETURNING id, aceite_at, expira_at`
  ).bind(String(userId), String(pedidoId), t).first();
  return r ? { id: r.id, pedidoId: String(pedidoId), criadaAt: r.aceite_at, expiraAt: r.expira_at } : null;
}

/* A pessoa recusa, no pedido, o pedido da equipa que está à espera. Fica o
   registo de que recusou (a equipa vê «Recusado» e pode pedir outra vez).
   Recebe: env; userId — a conta; pedidoId; agora (opcional) — ms.
   Devolve: promessa de true quando havia um à espera, false quando não. */
export async function recusarAutorizacao(env, userId, pedidoId, agora) {
  const t = instante(agora);
  const r = await env.DB.prepare(
    `UPDATE autorizacoes_equipa SET removida_at = ?3, fim_motivo = 'recusada'
      WHERE user_id = ?1 AND pedido_id = ?2 AND aceite_at IS NULL AND removida_at IS NULL AND expira_at > ?3`
  ).bind(String(userId), String(pedidoId), t).run();
  return !!(r && r.meta && r.meta.changes);
}

/* A pessoa remove a autorização de um pedido: a que vale fecha-se agora
   ('removida'), e as vistas abertas dela também; uma ainda à espera fica
   recusada. As vistas que acabaram vão na resposta, para a saída ficar na
   auditoria (quem chama: rotas/autorizacao.js).
   Recebe: env; userId — a conta; pedidoId; agora (opcional) — ms.
   Devolve: promessa de { vistas: [{ id, userId, quem, nome, papel, inicioAt,
   fimAt }] } quando havia uma viva nesse pedido dela, ou de null. */
export async function removerAutorizacao(env, userId, pedidoId, agora) {
  const t = instante(agora);
  const a = await env.DB.prepare(
    `SELECT id FROM autorizacoes_equipa WHERE user_id = ?1 AND pedido_id = ?2 AND removida_at IS NULL AND expira_at > ?3
      ORDER BY created_at DESC LIMIT 1`
  ).bind(String(userId), String(pedidoId), t).first();
  if (!a) return null;
  const abertas = ((await env.DB.prepare(
    'SELECT id, user_id, quem, nome, papel, inicio_at, fim_at FROM vistas_equipa WHERE autorizacao_id = ? AND fim_at IS NULL'
  ).bind(a.id).all()).results || []).map((r) => Object.assign(daLinha(r), { fimAt: t }));
  await env.DB.batch([
    env.DB.prepare('UPDATE vistas_equipa SET fim_at = ?2 WHERE autorizacao_id = ?1 AND fim_at IS NULL').bind(a.id, t),
    env.DB.prepare(
      `UPDATE autorizacoes_equipa SET removida_at = ?2, fim_motivo = CASE WHEN aceite_at IS NULL THEN 'recusada' ELSE 'removida' END
        WHERE id = ?1 AND removida_at IS NULL AND expira_at > ?2`
    ).bind(a.id, t),
  ]);
  return { vistas: abertas };
}

/* O estado de uma linha de autorizacoes_equipa no instante t:
   'pedida' (a equipa pediu e espera pela pessoa), 'em-vigor', 'recusada' ou
   'acabou' (removida, o pedido concluído, o prazo, ou uma geral de antes).
   Recebe: r — a linha (com o status do pedido em r.status, quando o há);
   t — o instante em ms.
   Devolve: { estado, pedidaAt, aceiteAt, expiraAt, fimAt, motivo } — fimAt é
   quando acabou (null enquanto vive); motivo, o que a equipa escreveu ao pedir
   ('' numa de antes da 0044). */
function estadoDaLinha(r, t) {
  const viva = r.removida_at == null && r.expira_at > t && r.status !== 'concluido';
  let estado;
  if (viva) estado = r.aceite_at == null ? 'pedida' : 'em-vigor';
  else estado = r.fim_motivo === 'recusada' ? 'recusada' : 'acabou';
  const fim = viva ? null : (r.removida_at != null ? r.removida_at : Math.min(r.expira_at, t));
  return { estado, pedidaAt: r.created_at, aceiteAt: r.aceite_at == null ? null : r.aceite_at, expiraAt: r.expira_at, fimAt: fim, motivo: r.motivo || '' };
}

/* O estado do pedido de autorização de um pedido, para a equipa (o bloco «A
   conta da pessoa» no pedido): o último, com quem pediu e porque acabou.
   Recebe: env; pedidoId; agora (opcional) — ms.
   Devolve: promessa de { estado, pedidaAt, aceiteAt, expiraAt, fimAt, motivo,
   pedidaNome, fimMotivo } ou de null, quando nunca se pediu. */
export async function autorizacaoDoPedido(env, pedidoId, agora) {
  const r = await env.DB.prepare(
    `SELECT a.*, t.status FROM autorizacoes_equipa a LEFT JOIN tickets t ON t.id = a.pedido_id
      WHERE a.pedido_id = ? ORDER BY a.created_at DESC, a.rowid DESC LIMIT 1`
  ).bind(String(pedidoId)).first();
  if (!r) return null;
  return Object.assign(estadoDaLinha(r, instante(agora)), { pedidaNome: r.pedida_nome || '', fimMotivo: r.fim_motivo || null });
}

/* O estado de cada pedido de uma conta, para a pessoa: o último pedido de
   autorização de cada um, com o motivo que a equipa escreveu ao pedir (a
   pessoa lê-o antes de autorizar, KAN-527-7) e o assunto do pedido dela (o
   sino diz qual, sem ir buscar a lista dos pedidos), sem o nome de quem pediu
   (a equipa fala como equipa) nem o porquê interno do fim.
   Recebe: env; userId — a conta; agora (opcional) — ms.
   Devolve: promessa de { <pedidoId>: { estado, pedidaAt, aceiteAt, expiraAt,
   fimAt, motivo, assunto } }. */
export async function estadosDaConta(env, userId, agora) {
  const t = instante(agora);
  const rs = (await env.DB.prepare(
    `SELECT a.*, t.status, t.subject FROM autorizacoes_equipa a JOIN tickets t ON t.id = a.pedido_id
      WHERE a.user_id = ?1 AND t.user_id = ?1 ORDER BY a.created_at DESC, a.rowid DESC LIMIT 200`
  ).bind(String(userId)).all()).results || [];
  const porPedido = {};
  for (const r of rs) {
    if (!Object.prototype.hasOwnProperty.call(porPedido, r.pedido_id)) porPedido[r.pedido_id] = Object.assign(estadoDaLinha(r, t), { assunto: r.subject || '' });
  }
  return porPedido;
}

/* Fecha agora as vistas abertas das autorizações de um pedido (o pedido foi
   concluído ou recusado no back office: o gatilho da 0043 já acabou a
   autorização), cada uma com o mais cedo entre agora e o fim real.
   Recebe: env; pedidoId; agora (opcional) — ms.
   Devolve: promessa da lista das vistas fechadas ({ id, userId, quem, nome,
   papel, inicioAt, fimAt }), para a saída ficar na auditoria. */
export async function fecharVistasDoPedido(env, pedidoId, agora) {
  const t = instante(agora);
  const rs = (await env.DB.prepare(
    `UPDATE vistas_equipa SET fim_at = MIN(?1, ${FIM_REAL})
      WHERE fim_at IS NULL AND autorizacao_id IN (SELECT id FROM autorizacoes_equipa WHERE pedido_id = ?2)
      RETURNING id, user_id, quem, nome, papel, inicio_at, fim_at`
  ).bind(t, String(pedidoId)).all()).results || [];
  return rs.map(daLinha);
}

/* Alguém da equipa entra na conta: a vista fica na lista da pessoa. Só abre
   com uma autorização em vigor dessa conta — um id de outra conta, uma
   removida, uma expirada, uma à espera ou a de um pedido concluído não abrem
   nada.
   Recebe: env; v — { userId, autorizacaoId, quem (o id de quem da equipa),
   nome (o nome dele nesse momento), papel (suporte ou master), motivo (texto
   interno, cortado a 300 caracteres), agora (opcional, ms) }.
   Devolve: promessa do id da vista (texto), ou de null sem a autorização em
   vigor. */
export async function abrirVista(env, v) {
  const o = v || {};
  const t = instante(o.agora);
  const ativa = await env.DB.prepare(
    `SELECT a.id FROM autorizacoes_equipa a JOIN tickets t ON t.id = a.pedido_id
      WHERE a.user_id = ?1 AND a.id = ?3 AND ${EM_VIGOR}`
  ).bind(String(o.userId), t, String(o.autorizacaoId || '')).first();
  if (!ativa) return null;
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO vistas_equipa (id, user_id, autorizacao_id, quem, nome, papel, motivo, inicio_at, fim_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)`
  ).bind(
    id, String(o.userId), ativa.id, String(o.quem || ''), String(o.nome || '').trim().slice(0, 80) || 'Equipa',
    String(o.papel || ''), String(o.motivo || '').trim().slice(0, 300), t
  ).run();
  return id;
}

/* Se uma vista ainda pode continuar: está aberta e a autorização com que
   abriu continua em vigor (não foi removida, o pedido não foi concluído, não
   expirou). A vista do KAN-527 pergunta-o a cada pedido.
   Recebe: env; id — o id da vista; agora (opcional) — o instante em ms.
   Devolve: promessa de { userId, autorizacaoId, expiraAt } ou de null. */
export async function vistaEmCurso(env, id, agora) {
  const r = await env.DB.prepare(
    `SELECT v.user_id, v.autorizacao_id, a.expira_at FROM vistas_equipa v
       JOIN autorizacoes_equipa a ON a.id = v.autorizacao_id
       JOIN tickets t ON t.id = a.pedido_id
      WHERE v.id = ?1 AND v.fim_at IS NULL AND ${EM_VIGOR}`
  ).bind(String(id), instante(agora)).first();
  return r ? { userId: r.user_id, autorizacaoId: r.autorizacao_id, expiraAt: r.expira_at } : null;
}

/* Fecha uma vista (quem da equipa saiu, ou a sessão acabou). Uma já fechada
   fica com a hora que tinha.
   Recebe: env; id — o id da vista; agora (opcional) — o instante em ms.
   Devolve: promessa de true quando a fechou, false quando já estava fechada
   ou não existe. */
export async function fecharVista(env, id, agora) {
  const r = await env.DB.prepare('UPDATE vistas_equipa SET fim_at = ? WHERE id = ? AND fim_at IS NULL')
    .bind(instante(agora), String(id)).run();
  return !!(r && r.meta && r.meta.changes);
}

/* As vistas de uma conta, da mais recente para trás (as últimas 50). Sem
   opcoes.comMotivo, o motivo não vem: é o que a pessoa vê.
   Recebe: env; userId — o id da conta; opcoes (opcional) — { comMotivo }.
   Devolve: promessa de [{ id, nome, papel, inicioAt, fimAt }] — com comMotivo,
   cada uma leva também quem, motivo e pedidoId. */
export async function vistasDe(env, userId, opcoes) {
  const com = !!(opcoes && opcoes.comMotivo);
  const rs = (await env.DB.prepare(
    `SELECT id, quem, nome, papel, motivo, pedido_id, inicio_at, fim_at FROM vistas_equipa
      WHERE user_id = ? ORDER BY inicio_at DESC LIMIT ${VISTAS_NA_LISTA}`
  ).bind(String(userId)).all()).results || [];
  return rs.map((r) => Object.assign(
    { id: r.id, nome: r.nome, papel: r.papel, inicioAt: r.inicio_at, fimAt: r.fim_at },
    com ? { quem: r.quem, motivo: r.motivo, pedidoId: r.pedido_id || null } : {}));
}

/* ------------------- a vista só de leitura (KAN-527, 0042) -------------------
   A vista que alguém da equipa abre no back office dá um bilhete de uso
   único; o bilhete, gasto no host da app, abre uma sessão de leitura de
   DURACAO_VISTA_MS a contar do inicio_at, sem prolongar. Uma vista nunca
   fica aberta no registo para lá do fim real: o «Sair» fecha-a na hora, o
   remover da pessoa na hora da remoção (removerAutorizacao), o concluir do
   pedido na hora do fecho (fecharVistasDoPedido), e o fim dos 30 minutos ou
   da autorização com essa hora (fecharVistaNoFim, fecharVistasVencidas),
   nunca com a hora em que se reparou. */

// quanto dura uma sessão de leitura, fixa, a contar do clique no back office
export const DURACAO_VISTA_MS = 30 * 60 * 1000;
// os papéis da equipa que abrem a vista (decisão do Martinho, KAN-527)
export const PAPEIS_QUE_VEEM = ['suporte', 'master'];

/* O fim real de uma vista ainda aberta, em SQL: o mais cedo entre os 30
   minutos e o fim da autorização (removida ou expirada). Usa as colunas da
   vista (inicio_at, autorizacao_id). */
const FIM_REAL = `MIN(inicio_at + ${DURACAO_VISTA_MS}, (SELECT MIN(COALESCE(a.removida_at, a.expira_at), a.expira_at)
  FROM autorizacoes_equipa a WHERE a.id = vistas_equipa.autorizacao_id))`;

/* Desfaz uma vista acabada de abrir que não chegou a valer (a linha da
   auditoria não se escreveu): apaga-a, se ainda não tem bilhete nem sessão.
   Não entra na lista da pessoa, porque ninguém viu nada.
   Recebe: env; id — o id da vista.
   Devolve: promessa de true quando a apagou. */
export async function desfazerVista(env, id) {
  const r = await env.DB.prepare('DELETE FROM vistas_equipa WHERE id = ? AND fim_at IS NULL AND bilhete_hash IS NULL AND sessao_hash IS NULL')
    .bind(String(id)).run();
  return !!(r && r.meta && r.meta.changes);
}

/* Guarda na vista acabada de abrir o pedido a que responde e o bilhete que
   abre a sessão (só pelo hash), com a validade e o host onde se gasta.
   Recebe: env; id — o id da vista; o — { pedidoId (ou null), bilheteHash,
   bilheteAte (ms), host }.
   Devolve: promessa de true quando a vista estava aberta e ficou com o
   bilhete, false quando não. */
export async function prepararBilhete(env, id, o) {
  const r = await env.DB.prepare(
    `UPDATE vistas_equipa SET pedido_id = ?1, bilhete_hash = ?2, bilhete_ate = ?3, bilhete_host = ?4
      WHERE id = ?5 AND fim_at IS NULL AND sessao_hash IS NULL`
  ).bind(o.pedidoId == null ? null : String(o.pedidoId), String(o.bilheteHash), Number(o.bilheteAte), String(o.host), String(id)).run();
  return !!(r && r.meta && r.meta.changes);
}

/* O que um bilhete é, sem o gastar (a página do GET mostra-o).
   Recebe: env; bilheteHash — o hash do bilhete; host — o host do pedido;
   agora (opcional) — ms.
   Devolve: promessa de { estado: 'nao-existe' | 'usado' | 'expirou' |
   'acabou' } ou de { estado: 'bom', vistaId, userId, conta } (conta: o nome
   da conta vista). */
export async function verBilheteDeLeitura(env, bilheteHash, host, agora) {
  const t = agora == null ? now() : Number(agora);
  const r = await env.DB.prepare(
    `SELECT v.id, v.user_id, v.bilhete_ate, v.bilhete_host, v.sessao_hash, v.fim_at, u.name
       FROM vistas_equipa v JOIN users u ON u.id = v.user_id WHERE v.bilhete_hash = ?`
  ).bind(String(bilheteHash)).first();
  if (!r || r.bilhete_host !== String(host)) return { estado: 'nao-existe' };
  if (r.sessao_hash) return { estado: 'usado' };
  if (r.fim_at != null) return { estado: 'acabou' };
  if (!(r.bilhete_ate >= t)) return { estado: 'expirou' };
  if (!(await vistaEmCurso(env, r.id, t))) return { estado: 'acabou' };
  return { estado: 'bom', vistaId: r.id, userId: r.user_id, conta: r.name || '' };
}

/* Gasta o bilhete e abre a sessão de leitura, numa só instrução: dois
   pedidos com o mesmo bilhete, só um entra. Só com o bilhete por usar, no
   prazo, no host certo e com a vista aberta.
   Recebe: env; bilheteHash; sessaoHash — o hash do token novo da sessão;
   host — o host do pedido; agora (opcional) — ms.
   Devolve: promessa de { vistaId, userId, inicioAt } ou de null. */
export async function gastarBilheteDeLeitura(env, bilheteHash, sessaoHash, host, agora) {
  const t = agora == null ? now() : Number(agora);
  const r = await env.DB.prepare(
    `UPDATE vistas_equipa SET sessao_hash = ?1, bilhete_ate = NULL
      WHERE bilhete_hash = ?2 AND bilhete_host = ?3 AND bilhete_ate >= ?4
        AND sessao_hash IS NULL AND fim_at IS NULL
      RETURNING id, user_id, inicio_at`
  ).bind(String(sessaoHash), String(bilheteHash), String(host), t).first();
  return r ? { vistaId: r.id, userId: r.user_id, inicioAt: r.inicio_at } : null;
}

/* A sessão de leitura de um token (pelo hash), tal como está na base.
   Recebe: env; sessaoHash.
   Devolve: promessa de { vistaId, userId, nome, quem, papel, inicioAt,
   fimAt } ou de null. */
export async function sessaoDaVista(env, sessaoHash) {
  const r = await env.DB.prepare(
    'SELECT id, user_id, quem, nome, papel, inicio_at, fim_at FROM vistas_equipa WHERE sessao_hash = ?'
  ).bind(String(sessaoHash)).first();
  return r ? { vistaId: r.id, userId: r.user_id, quem: r.quem, nome: r.nome, papel: r.papel, inicioAt: r.inicio_at, fimAt: r.fim_at } : null;
}

/* Fecha uma vista que acabou sem «Sair» com a hora do fim real: o mais
   cedo entre agora, os 30 minutos e o fim da autorização. Uma já fechada
   fica com a hora que tinha.
   Recebe: env; id — o id da vista; agora (opcional) — ms.
   Devolve: promessa de { fimAt } quando a fechou, ou de null. */
export async function fecharVistaNoFim(env, id, agora) {
  const t = agora == null ? now() : Number(agora);
  const r = await env.DB.prepare(
    `UPDATE vistas_equipa SET fim_at = MIN(?1, ${FIM_REAL}) WHERE id = ?2 AND fim_at IS NULL RETURNING fim_at`
  ).bind(t, String(id)).first();
  return r ? { fimAt: r.fim_at } : null;
}

/* As vistas abertas cujo fim real já passou (os 30 minutos, ou a
   autorização acabada), fechadas com essa hora — de uma conta, ou de todas.
   Corre antes de cada lista das vistas e no cron de hora a hora.
   Recebe: env; agora (opcional) — ms; userId (opcional) — só desta conta.
   Devolve: promessa da lista das vistas fechadas: [{ id, userId, quem,
   nome, papel, inicioAt, fimAt }]. */
export async function fecharVistasVencidas(env, agora, userId) {
  const t = agora == null ? now() : Number(agora);
  const conta = userId == null ? '' : ' AND user_id = ?2';
  const s = env.DB.prepare(
    `UPDATE vistas_equipa SET fim_at = ${FIM_REAL}
      WHERE fim_at IS NULL AND ${FIM_REAL} <= ?1${conta}
      RETURNING id, user_id, quem, nome, papel, inicio_at, fim_at`
  );
  const rs = ((userId == null ? await s.bind(t).all() : await s.bind(t, String(userId)).all()).results) || [];
  return rs.map(daLinha);
}

/* As vistas cujo bilhete passou o prazo sem ser usado: ninguém entrou, e
   por isso fecham com a hora em que o bilhete deixou de valer (ou antes, se
   a autorização acabou antes), não como 30 minutos de vista.
   Recebe: env; agora (opcional) — ms; userId (opcional) — só desta conta.
   Devolve: promessa da lista das vistas fechadas (a forma do fecharVistasVencidas). */
export async function fecharBilhetesPorUsar(env, agora, userId) {
  const t = agora == null ? now() : Number(agora);
  const conta = userId == null ? '' : ' AND user_id = ?2';
  const s = env.DB.prepare(
    `UPDATE vistas_equipa SET fim_at = MIN(bilhete_ate, ${FIM_REAL})
      WHERE fim_at IS NULL AND sessao_hash IS NULL AND bilhete_ate IS NOT NULL AND bilhete_ate < ?1${conta}
      RETURNING id, user_id, quem, nome, papel, inicio_at, fim_at`
  );
  const rs = ((userId == null ? await s.bind(t).all() : await s.bind(t, String(userId)).all()).results) || [];
  return rs.map(daLinha);
}

/* Fecha agora as vistas abertas por alguém da equipa (saiu da equipa,
   perdeu o cargo, ou terminou a sessão de equipa).
   Recebe: env; quem — o id de equipa de quem as abriu; agora (opcional) — ms.
   Devolve: promessa da lista das vistas fechadas, como fecharVistasVencidas. */
export async function fecharVistasDe(env, quem, agora) {
  const t = agora == null ? now() : Number(agora);
  const rs = (await env.DB.prepare(
    `UPDATE vistas_equipa SET fim_at = MIN(?1, ${FIM_REAL}) WHERE quem = ?2 AND fim_at IS NULL
      RETURNING id, user_id, quem, nome, papel, inicio_at, fim_at`
  ).bind(t, String(quem)).all()).results || [];
  return rs.map(daLinha);
}

/* Fecha agora as vistas abertas de uma conta (a conta foi suspensa ou vai
   ser apagada), cada uma com o mais cedo entre agora e o fim real.
   Recebe: env; userId; agora (opcional) — ms.
   Devolve: promessa da lista das vistas fechadas. */
export async function fecharVistasDaConta(env, userId, agora) {
  const t = agora == null ? now() : Number(agora);
  const rs = (await env.DB.prepare(
    `UPDATE vistas_equipa SET fim_at = MIN(?1, ${FIM_REAL}) WHERE user_id = ?2 AND fim_at IS NULL
      RETURNING id, user_id, quem, nome, papel, inicio_at, fim_at`
  ).bind(t, String(userId)).all()).results || [];
  return rs.map(daLinha);
}

/* Uma linha de vistas_equipa no formato das listas acima.
   Recebe: r — a linha.
   Devolve: { id, userId, quem, nome, papel, inicioAt, fimAt }. */
function daLinha(r) {
  return { id: r.id, userId: r.user_id, quem: r.quem, nome: r.nome, papel: r.papel, inicioAt: r.inicio_at, fimAt: r.fim_at };
}

/* Apaga as autorizações que acabaram há mais de um ano (GUARDA_MS), as
   vistas delas e as linhas conta.ver e conta.ver.sair dessas vistas na
   audit_log (a Política, ponto 7: a lista de quem viu fica um ano e depois
   apaga-se), e as linhas conta.pedir com mais de um ano cujo pedido já não
   tem uma autorização guardada (as das tentativas que o travão recusou
   incluídas) — de uma conta, ou de todas. Corre de caminho a cada
   autorização nova da conta, e no cron diário para as contas que não voltam.
   Nunca lança.
   Recebe: env; agora (opcional) — o instante em ms; userId (opcional) — só
   desta conta.
   Devolve: promessa de { ok, autorizacoes } — quantas saíram. */
export async function podarAutorizacoes(env, agora, userId) {
  const limite = (agora == null ? now() : Number(agora)) - GUARDA_MS;
  const conta = userId == null ? '' : ' AND user_id = ?2';
  const velhas = `SELECT id FROM autorizacoes_equipa WHERE COALESCE(removida_at, expira_at) < ?1${conta}`;
  const ligar = (s) => (userId == null ? s.bind(limite) : s.bind(limite, String(userId)));
  const alvo = userId == null ? '' : ' AND alvo = ?2';
  try {
    const r = await env.DB.batch([
      ligar(env.DB.prepare(`DELETE FROM audit_log WHERE acao IN ('conta.ver', 'conta.ver.sair')
        AND alvo IN (SELECT user_id FROM vistas_equipa WHERE autorizacao_id IN (${velhas}))
        AND EXISTS (SELECT 1 FROM vistas_equipa v WHERE v.autorizacao_id IN (${velhas}) AND v.user_id = audit_log.alvo
          AND (' ' || COALESCE(audit_log.detalhe, '') || ' ') LIKE ('% vista ' || v.id || ' %'))`)),
      // o detalhe é «pedido <id>» (antes da 0044) ou «pedido <id> · <motivo>»
      ligar(env.DB.prepare(`DELETE FROM audit_log WHERE acao = 'conta.pedir' AND at < ?1${alvo}
        AND NOT EXISTS (SELECT 1 FROM autorizacoes_equipa a WHERE a.user_id = audit_log.alvo
          AND (COALESCE(audit_log.detalhe, '') = 'pedido ' || a.pedido_id
            OR COALESCE(audit_log.detalhe, '') LIKE 'pedido ' || a.pedido_id || ' %')
          AND COALESCE(a.removida_at, a.expira_at) >= ?1)`)),
      ligar(env.DB.prepare(`DELETE FROM vistas_equipa WHERE autorizacao_id IN (${velhas})`)),
      ligar(env.DB.prepare(`DELETE FROM autorizacoes_equipa WHERE id IN (${velhas})`)),
    ]);
    return { ok: true, autorizacoes: (r[3] && r[3].meta && r[3].meta.changes) || 0 };
  } catch (e) {
    return { ok: false, autorizacoes: 0 };
  }
}

/* O que sai com a conta, para o lote de lib/acesso.js:purgarConta (tudo ou
   nada com o resto): as linhas conta.pedir, conta.ver e conta.ver.sair da
   audit_log (a Política, ponto 7: o que a equipa pediu e a lista de quem viu
   saem logo com a conta), as vistas,
   que apontam para as autorizações, e as autorizações.
   Recebe: env; uid — o id da conta a apagar.
   Devolve: a lista de statements preparados (por esta ordem). */
export function apagarAutorizacoesDaConta(env, uid) {
  return [
    env.DB.prepare("DELETE FROM audit_log WHERE alvo = ? AND acao IN ('conta.pedir', 'conta.ver', 'conta.ver.sair')").bind(uid),
    env.DB.prepare('DELETE FROM vistas_equipa WHERE user_id = ?').bind(uid),
    env.DB.prepare('DELETE FROM autorizacoes_equipa WHERE user_id = ?').bind(uid),
  ];
}
