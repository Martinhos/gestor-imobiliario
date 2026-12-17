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
   remover da pessoa na hora da remoção (fecharTudo), e o fim dos 30 minutos
   ou da autorização com essa hora (fecharVistaNoFim, fecharVistasVencidas),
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

/* As vistas abertas de uma conta (para a saída ficar na auditoria quando a
   pessoa remove ou substitui a autorização).
   Recebe: env; userId.
   Devolve: promessa de [{ id, userId, quem, nome, papel, inicioAt, fimAt }]. */
export async function vistasAbertasDe(env, userId) {
  const rs = (await env.DB.prepare(
    'SELECT id, user_id, quem, nome, papel, inicio_at, fim_at FROM vistas_equipa WHERE user_id = ? AND fim_at IS NULL'
  ).bind(String(userId)).all()).results || [];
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
   apaga-se) — de uma conta, ou de todas. Corre de caminho a cada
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
      ligar(env.DB.prepare(`DELETE FROM audit_log WHERE acao IN ('conta.ver', 'conta.ver.sair')
        AND alvo IN (SELECT user_id FROM vistas_equipa WHERE autorizacao_id IN (${velhas}))
        AND EXISTS (SELECT 1 FROM vistas_equipa v WHERE v.autorizacao_id IN (${velhas}) AND v.user_id = audit_log.alvo
          AND (' ' || COALESCE(audit_log.detalhe, '') || ' ') LIKE ('% vista ' || v.id || ' %'))`)),
      ligar(env.DB.prepare(`DELETE FROM vistas_equipa WHERE autorizacao_id IN (${velhas})`)),
      ligar(env.DB.prepare(`DELETE FROM autorizacoes_equipa WHERE id IN (${velhas})`)),
    ]);
    return { ok: true, autorizacoes: (r[2] && r[2].meta && r[2].meta.changes) || 0 };
  } catch (e) {
    return { ok: false, autorizacoes: 0 };
  }
}

/* O que sai com a conta, para o lote de lib/acesso.js:purgarConta (tudo ou
   nada com o resto): as linhas conta.ver e conta.ver.sair da audit_log (a
   Política, ponto 7: a lista de quem viu sai logo com a conta), as vistas,
   que apontam para as autorizações, e as autorizações.
   Recebe: env; uid — o id da conta a apagar.
   Devolve: a lista de statements preparados (por esta ordem). */
export function apagarAutorizacoesDaConta(env, uid) {
  return [
    env.DB.prepare("DELETE FROM audit_log WHERE alvo = ? AND acao IN ('conta.ver', 'conta.ver.sair')").bind(uid),
    env.DB.prepare('DELETE FROM vistas_equipa WHERE user_id = ?').bind(uid),
    env.DB.prepare('DELETE FROM autorizacoes_equipa WHERE user_id = ?').bind(uid),
  ];
}
