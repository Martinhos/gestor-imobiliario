// A autorização que a pessoa dá à equipa para ver a sua conta, por 24 horas
// ou por 7 dias, e a lista das vezes que alguém da equipa a viu (KAN-528,
// migração 0040). As rotas da pessoa são as de rotas/autorizacao.js; a vista
// só de leitura do back office (KAN-527) usa autorizacaoAtiva, abrirVista,
// vistaEmCurso e fecharVista, e nunca abre uma vista sem autorização.
//
// Regras:
// · só há uma autorização em vigor por conta; autorizar de novo fecha a
//   anterior e abre outra, com o prazo a contar desse momento — nunca soma
//   prazos (a pessoa vê até quando vale, e é isso que escolheu);
// · nunca há autorização por omissão nem prolongamento automático: só a
//   rota POST, com o gesto da pessoa, chama autorizar;
// · remover fecha a autorização e as vistas abertas dela no mesmo instante;
// · o motivo de uma vista é da equipa: vistasDe só o traz a pedido.

import { now } from './http.js';

/* Os prazos que a pessoa pode escolher, em milissegundos (decisão do
   Martinho de 2026-12-16: 24 horas ou 7 dias). */
export const PRAZOS = { '24h': 24 * 3600 * 1000, '7d': 7 * 24 * 3600 * 1000 };

/* Quanto tempo a autorização e as vistas dela ficam depois de a autorização
   acabar (expirar ou ser removida): um ano. Serve à pessoa (vê quem viu nos
   últimos meses) e à prova de que a equipa só entrou com autorização. */
export const GUARDA_MS = 365 * 24 * 3600 * 1000;

// quantas vistas a lista da pessoa traz, das mais recentes para trás
const VISTAS_NA_LISTA = 50;

/* A autorização em vigor de uma conta: a que não foi removida e ainda não
   expirou no instante dado.
   Recebe: env — o ambiente do worker (env.DB); userId — o id da conta;
   agora (opcional) — o instante em ms (Date.now() por omissão).
   Devolve: promessa de { id, criadaAt, expiraAt } ou de null, sem nenhuma. */
export async function autorizacaoAtiva(env, userId, agora) {
  const t = agora == null ? now() : Number(agora);
  const r = await env.DB.prepare(
    `SELECT id, created_at, expira_at FROM autorizacoes_equipa
      WHERE user_id = ?1 AND removida_at IS NULL AND created_at <= ?2 AND expira_at > ?2
      ORDER BY expira_at DESC LIMIT 1`
  ).bind(String(userId), t).first();
  return r ? { id: r.id, criadaAt: r.created_at, expiraAt: r.expira_at } : null;
}

/* A pessoa autoriza a equipa a ver a conta por um dos PRAZOS. A anterior, se
   houver, fecha-se no mesmo instante (removida_at), e as vistas abertas dela
   também: a nova conta a partir de agora. Só se chama com o gesto da pessoa
   (rotas/autorizacao.js).
   Recebe: env; userId — o id da conta; prazo — '24h' ou '7d'; agora
   (opcional) — o instante em ms.
   Devolve: promessa de { id, criadaAt, expiraAt }, ou de null quando o prazo
   não é um dos PRAZOS. */
export async function autorizar(env, userId, prazo, agora) {
  if (!Object.prototype.hasOwnProperty.call(PRAZOS, prazo)) return null;
  const t = agora == null ? now() : Number(agora);
  const id = crypto.randomUUID();
  const expira = t + PRAZOS[prazo];
  await env.DB.batch([
    ...fecharTudo(env, String(userId), t),
    env.DB.prepare(
      'INSERT INTO autorizacoes_equipa (id, user_id, created_at, expira_at, removida_at) VALUES (?, ?, ?, ?, NULL)'
    ).bind(id, String(userId), t, expira),
  ]);
  return { id, criadaAt: t, expiraAt: expira };
}

/* A pessoa remove a autorização: a que estiver em vigor fecha-se agora, e as
   vistas abertas dela também.
   Recebe: env; userId — o id da conta; agora (opcional) — o instante em ms.
   Devolve: promessa de true quando havia uma em vigor, false quando não. */
export async function removerAutorizacao(env, userId, agora) {
  const t = agora == null ? now() : Number(agora);
  const ativa = await autorizacaoAtiva(env, userId, t);
  if (!ativa) return false;
  await env.DB.batch(fecharTudo(env, String(userId), t));
  return true;
}

/* As escritas que fecham a autorização em vigor de uma conta e as vistas
   abertas dela, no instante t (as vistas primeiro, enquanto a autorização
   ainda casa com a condição).
   Recebe: env; uid — o id da conta (texto); t — o instante em ms.
   Devolve: a lista de statements preparados, para um batch. */
function fecharTudo(env, uid, t) {
  return [
    env.DB.prepare(
      `UPDATE vistas_equipa SET fim_at = ?2
        WHERE fim_at IS NULL AND autorizacao_id IN (
          SELECT id FROM autorizacoes_equipa WHERE user_id = ?1 AND removida_at IS NULL AND expira_at > ?2)`
    ).bind(uid, t),
    env.DB.prepare(
      'UPDATE autorizacoes_equipa SET removida_at = ?2 WHERE user_id = ?1 AND removida_at IS NULL AND expira_at > ?2'
    ).bind(uid, t),
  ];
}

/* Alguém da equipa entra na conta: a vista fica na lista da pessoa. Só abre
   com a autorização em vigor dessa conta — um id de outra conta, uma
   removida ou uma expirada não abrem nada.
   Recebe: env; v — { userId, autorizacaoId, quem (o id de quem da equipa),
   nome (o nome dele nesse momento), papel (suporte ou master), motivo (texto
   interno, cortado a 300 caracteres), agora (opcional, ms) }.
   Devolve: promessa do id da vista (texto), ou de null sem a autorização em
   vigor. */
export async function abrirVista(env, v) {
  const o = v || {};
  const t = o.agora == null ? now() : Number(o.agora);
  const ativa = await autorizacaoAtiva(env, o.userId, t);
  if (!ativa || ativa.id !== o.autorizacaoId) return null;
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
   abriu continua em vigor (não foi removida, nem substituída, nem expirou).
   A vista do KAN-527 pergunta-o a cada pedido.
   Recebe: env; id — o id da vista; agora (opcional) — o instante em ms.
   Devolve: promessa de { userId, autorizacaoId, expiraAt } ou de null. */
export async function vistaEmCurso(env, id, agora) {
  const t = agora == null ? now() : Number(agora);
  const r = await env.DB.prepare(
    `SELECT v.user_id, v.autorizacao_id, a.expira_at FROM vistas_equipa v
       JOIN autorizacoes_equipa a ON a.id = v.autorizacao_id
      WHERE v.id = ? AND v.fim_at IS NULL AND a.removida_at IS NULL AND a.expira_at > ?`
  ).bind(String(id), t).first();
  return r ? { userId: r.user_id, autorizacaoId: r.autorizacao_id, expiraAt: r.expira_at } : null;
}

/* Fecha uma vista (quem da equipa saiu, ou a sessão acabou). Uma já fechada
   fica com a hora que tinha.
   Recebe: env; id — o id da vista; agora (opcional) — o instante em ms.
   Devolve: promessa de true quando a fechou, false quando já estava fechada
   ou não existe. */
export async function fecharVista(env, id, agora) {
  const t = agora == null ? now() : Number(agora);
  const r = await env.DB.prepare('UPDATE vistas_equipa SET fim_at = ? WHERE id = ? AND fim_at IS NULL')
    .bind(t, String(id)).run();
  return !!(r && r.meta && r.meta.changes);
}

/* As vistas de uma conta, da mais recente para trás (as últimas 50). Sem
   opcoes.comMotivo, o motivo não vem: é o que a pessoa vê.
   Recebe: env; userId — o id da conta; opcoes (opcional) — { comMotivo }.
   Devolve: promessa de [{ id, nome, papel, inicioAt, fimAt }] — com comMotivo,
   cada uma leva também quem e motivo. */
export async function vistasDe(env, userId, opcoes) {
  const com = !!(opcoes && opcoes.comMotivo);
  const rs = (await env.DB.prepare(
    `SELECT id, quem, nome, papel, motivo, inicio_at, fim_at FROM vistas_equipa
      WHERE user_id = ? ORDER BY inicio_at DESC LIMIT ${VISTAS_NA_LISTA}`
  ).bind(String(userId)).all()).results || [];
  return rs.map((r) => Object.assign(
    { id: r.id, nome: r.nome, papel: r.papel, inicioAt: r.inicio_at, fimAt: r.fim_at },
    com ? { quem: r.quem, motivo: r.motivo } : {}));
}

/* Apaga as autorizações que acabaram há mais de um ano (GUARDA_MS) e as
   vistas delas — de uma conta, ou de todas. Corre de caminho a cada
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
  try {
    const r = await env.DB.batch([
      ligar(env.DB.prepare(`DELETE FROM vistas_equipa WHERE autorizacao_id IN (${velhas})`)),
      ligar(env.DB.prepare(`DELETE FROM autorizacoes_equipa WHERE id IN (${velhas})`)),
    ]);
    return { ok: true, autorizacoes: (r[1] && r[1].meta && r[1].meta.changes) || 0 };
  } catch (e) {
    return { ok: false, autorizacoes: 0 };
  }
}

/* O que sai com a conta, para o lote de lib/acesso.js:purgarConta (tudo ou
   nada com o resto): as vistas primeiro, que apontam para as autorizações.
   Recebe: env; uid — o id da conta a apagar.
   Devolve: a lista de statements preparados (por esta ordem). */
export function apagarAutorizacoesDaConta(env, uid) {
  return [
    env.DB.prepare('DELETE FROM vistas_equipa WHERE user_id = ?').bind(uid),
    env.DB.prepare('DELETE FROM autorizacoes_equipa WHERE user_id = ?').bind(uid),
  ];
}
