/* Rasto do que a equipa faz e do que as máquinas fazem.
   ----------------------------------------------------
   Duas tabelas, duas perguntas:

   audit_log — quem fez o quê sobre quem, e porquê. Escreve-se em cada ação
   do back office e nas da app que mudam quem pode o quê: no primeiro
   desentendimento sobre "quem mudou isto?", ou o registo existe ou já não se
   reconstrói. Cada linha vive 2 anos (podarRegisto), e quando uma conta se
   apaga o nome dela e os textos que a podiam identificar saem das linhas que
   ficam (tirarNomeDoRegisto). É o que a Política promete no ponto 7 (KAN-542,
   decisão do Martinho de 2027-01-01). Quem ler daqui uma linha para decidir
   alguma coisa tem de saber que ela acaba.

   op_log — as operações agendadas deixam uma linha por execução. O alarme
   não é uma linha com erro: é a ausência de linhas novas, que era o que
   ninguém via quando o cron morria de todo. */

import { now } from './http.js';

// O horário do cron diário (a cópia da base e o resumo): o mesmo texto que o
// wrangler.toml agenda em [triggers] crons. O index.js compara o event.cron
// com ele — um prefixo de texto desalinhava-se sem erro nenhum ao mudar o
// horário lá — e testes/correcao-api.test.js confere que os dois batem.
// Mudar o horário é mudar os dois.
export const CRON_DIARIO = '0 9 * * *';

// Nunca lança: a auditoria não pode ser o motivo de uma ação falhar. Mas
// também não engole em silêncio — devolve se escreveu, e quem chama uma
// ação sensível pode recusar-se a agir sem rasto.
// Recebe: env — o ambiente do worker (D1 em env.DB); eu — quem age (objeto
// com discordId, nome e papeis ou papel); acao — o que fez (string curta);
// alvo (opcional) — sobre quem ou o quê; detalhe (opcional) — texto livre,
// cortado a 500 caracteres.
// Devolve: true se a linha ficou escrita, false se a escrita falhou.
export async function auditar(env, eu, acao, alvo, detalhe) {
  try {
    await env.DB.prepare(
      'INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(
      now(),
      String((eu && eu.discordId) || '?'),
      String((eu && eu.nome) || ''),
      ((eu && eu.papeis) || [(eu && eu.papel)]).filter(Boolean).join('+'),
      String(acao),
      alvo == null ? null : String(alvo),
      detalhe == null ? null : String(detalhe).slice(0, 500)
    ).run();
    return true;
  } catch (e) {
    return false;
  }
}

// Quantos anos vive uma linha do registo das ações, a contar da ação.
export const ANOS_DO_REGISTO = 2;
// Quantas linhas saem do registo em cada passagem do cron.
const PODA_POR_PASSAGEM = 5000;
// O nome que fica no lugar do de quem apagou a conta, o mesmo da lápide (acesso.js:purgarConta).
const SEM_NOME = 'Conta apagada';

/* As ações cujo detalhe só leva ids, resumos de ligações, quotas por id ou
   nomes de serviços da app. Nas outras o detalhe pode levar um nome, um email
   ou um texto (o nome de um grupo ou de um cargo, o motivo que a equipa
   escreveu, o começo de uma resposta), e sai quando a conta se apaga: uma
   ação nova que não entre aqui perde o detalhe, e não o contrário. */
const DETALHE_SEM_TEXTO = [
  'quotas.propor', 'quotas.aprovar', 'casa.sair', 'colab.sair', 'colab.remover', 'colab.convite.revogar',
  'transf.pedir', 'transf.aceitar', 'transf.cancelar', 'transf.recusar',
  'partilha.link.criar', 'partilha.link.rodar', 'partilha.pedido.criar', 'partilha.pedido.cancelar',
  'partilha.pedido.aceitar', 'partilha.pedido.recusar',
  'grupo.pedido.criar', 'grupo.pedido.cancelar', 'grupo.pedido.aceitar', 'grupo.pedido.recusar',
  'grupo.imoveis', 'grupo.remover-imovel', 'grupo.ligacao.criar', 'grupo.ligacao.rodar', 'grupo.sair', 'grupo.remover',
  'conta.servico.ligar', 'conta.servico.ligar.feito', 'conta.servico.desligar', 'conta.servico.desligar.feito',
].map((a) => "'" + a + "'").join(',');

/* O instante a partir do qual uma linha do registo ainda vive: o mesmo dia e
   a mesma hora, ANOS_DO_REGISTO anos antes. A 29 de fevereiro conta o dia 28: o
   ano de antes não tem 29, e o 1 de março tirava linhas antes do tempo.
   Recebe: agora — ms de época.
   Devolve: ms de época. */
function limiteDoRegisto(agora) {
  const d = new Date(agora), mes = d.getUTCMonth();
  d.setUTCFullYear(d.getUTCFullYear() - ANOS_DO_REGISTO);
  if (d.getUTCMonth() !== mes) d.setUTCDate(0);
  return d.getTime();
}

/* Apaga as linhas do registo com mais de ANOS_DO_REGISTO anos, até um teto por
   passagem (o cron de cada dia, index.js). A app lê duas coisas do registo sem
   prazo, e elas guardam-se onde pertencem antes de as linhas saírem, no mesmo
   lote (tudo ou nada): a última vez que cada pessoa propôs ou aprovou as
   quotas de um imóvel, e a última em que saiu dele (house_gestos, que o
   rotas/estado.js:perfisQueVejo lê), e que foi a equipa a mudar o email de uma
   conta que continua por confirmar (users.email_da_equipa, que o
   rotas/auth.js:sqlMudadoPelaEquipa lê). Só dos imóveis e das contas que ainda
   existem. Nunca lança.
   Recebe: env; agora (opcional) — a hora em ms.
   Devolve: promessa de { ok, apagadas }. */
export async function podarRegisto(env, agora = now()) {
  const limite = limiteDoRegisto(agora);
  try {
    const r = await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO house_gestos (house_id, user_id, quotas_em, saiu_em)
         SELECT a.alvo, a.quem, MAX(CASE WHEN a.acao = 'casa.sair' THEN 0 ELSE a.at END),
                MAX(CASE WHEN a.acao = 'casa.sair' THEN a.at ELSE 0 END)
           FROM audit_log a JOIN houses h ON h.id = a.alvo AND h.deleted = 0
           JOIN users u ON u.id = a.quem AND u.deleted_at IS NULL
          WHERE a.at < ? AND a.acao IN ('quotas.propor', 'quotas.aprovar', 'casa.sair')
          GROUP BY a.alvo, a.quem
         ON CONFLICT (house_id, user_id) DO UPDATE SET quotas_em = MAX(quotas_em, excluded.quotas_em),
           saiu_em = MAX(saiu_em, excluded.saiu_em)`
      ).bind(limite),
      env.DB.prepare(
        `UPDATE users SET email_da_equipa = 1 WHERE email_da_equipa = 0 AND deleted_at IS NULL AND email_verified_at IS NULL
           AND id IN (SELECT alvo FROM audit_log WHERE at < ? AND acao = 'conta.email')`
      ).bind(limite),
      env.DB.prepare(
        `DELETE FROM audit_log WHERE id IN (SELECT id FROM audit_log WHERE at < ? ORDER BY at LIMIT ${PODA_POR_PASSAGEM})`
      ).bind(limite),
    ]);
    return { ok: true, apagadas: Number(r[2] && r[2].meta && r[2].meta.changes) || 0 };
  } catch (e) {
    return { ok: false, apagadas: 0 };
  }
}

/* Um texto sem acentos, sem maiúsculas e sem espaços a mais, para comparar.
   Recebe: t — o texto.
   Devolve: o texto. */
const simples = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/* As palavras de um texto com três letras ou mais. De um email conta só o que
   vem antes do @: o resto é igual para muita gente.
   Recebe: t — o texto.
   Devolve: a lista. */
const palavras = (t) => simples(t).replace(/@\S*/g, ' ').split(/[^\p{L}\p{N}]+/u).filter((p) => p.length > 2);

/* Uma pesquisa de pessoas da equipa pode ter sido por esta pessoa? Sim quando
   é um bocado do nome ou do email dela, quando os traz lá dentro, ou quando
   uma palavra da pesquisa aparece neles. Na dúvida, sim: o que se perde é o
   texto de uma pesquisa.
   Recebe: pesquisa — o que a equipa escreveu; dela — os nomes e os emails da pessoa.
   Devolve: true ou false. */
function pesquisaDela(pesquisa, dela) {
  const q = simples(pesquisa), ps = palavras(pesquisa);
  return !!q && dela.map(simples).some((d) => d && (d.includes(q) || q.includes(d) ||
    ps.some((p) => palavras(d).some((w) => w.includes(p)))));
}

/* O que sai do registo das ações quando uma conta se apaga, para o lote de
   acesso.js:purgarConta (tudo ou nada com o resto). As linhas ficam, com o id
   da conta, a ação, o alvo e a hora. Saem:
   · o nome dela, nas linhas do que ela fez;
   · o detalhe, nas linhas do que ela fez e do que se fez na conta dela, menos
     nas ações que só lá põem ids (DETALHE_SEM_TEXTO);
   · o email com que a equipa criou a conta (o alvo de conta.criar), que passa
     ao id dela;
   · o detalhe das linhas dos pedidos de ajuda dela, e dos erros que a app dela
     comunicou (o começo das respostas e das notas da equipa);
   · o texto das pesquisas da equipa que podem ter sido por ela.
   Lê a base antes, e por isso corre antes de o lote mudar a conta.
   Recebe: env; uid — o id da conta; sem ele, todas as contas já apagadas e os
   pedidos que já não existem (limparRegistoDasApagadas).
   Devolve: promessa da lista de statements preparados. */
export async function tirarNomeDoRegisto(env, uid) {
  const todas = uid == null;
  const contas = todas ? 'SELECT id FROM users WHERE deleted_at IS NOT NULL' : 'SELECT ?1';
  const sql = (s) => (todas ? env.DB.prepare(s) : env.DB.prepare(s).bind(uid));
  const nomes = (await sql(
    `SELECT nome AS t FROM audit_log WHERE quem IN (${contas}) AND nome NOT IN ('', '${SEM_NOME}')
     UNION SELECT detalhe FROM audit_log WHERE alvo IN (${contas}) AND acao IN ('conta.criar.feito', 'conta.email.feito') AND detalhe IS NOT NULL
     UNION SELECT name FROM users WHERE id IN (${contas}) AND deleted_at IS NULL
     UNION SELECT email FROM users WHERE id IN (${contas}) AND deleted_at IS NULL`
  ).all()).results.map((r) => String(r.t || ''));
  // o detalhe de conta.email.feito é uma frase com os dois emails: de um texto com emails contam só eles
  const dela = nomes.flatMap((t) => (t.includes('@') ? (t.match(/[^\s@(]+@[^\s@),;]+/g) || []) : [t]));
  const pesquisas = dela.length
    ? (await env.DB.prepare("SELECT id, detalhe FROM audit_log WHERE acao = 'pessoa.procurar' AND detalhe IS NOT NULL").all()).results
      .filter((r) => pesquisaDela(r.detalhe, dela)).map((r) => r.id)
    : [];
  // a conta que nasceu de uma linha conta.criar é a do conta.criar.feito a seguir, da mesma pessoa da equipa e com o mesmo email
  const criada = `(SELECT f.alvo FROM audit_log f WHERE f.acao = 'conta.criar.feito' AND f.id > audit_log.id
    AND f.quem = audit_log.quem AND f.detalhe = audit_log.alvo ORDER BY f.id LIMIT 1)`;
  const out = [
    sql(`UPDATE audit_log SET alvo = ${criada}, detalhe = NULL WHERE acao = 'conta.criar' AND ${criada} IN (${contas})`),
    sql(`UPDATE audit_log SET detalhe = NULL WHERE detalhe IS NOT NULL AND acao NOT IN (${DETALHE_SEM_TEXTO})
      AND (quem IN (${contas}) OR alvo IN (${contas}))`),
    sql(`UPDATE audit_log SET nome = '${SEM_NOME}' WHERE nome NOT IN ('', '${SEM_NOME}') AND quem IN (${contas})`),
    sql(todas
      ? "UPDATE audit_log SET detalhe = NULL WHERE detalhe IS NOT NULL AND acao LIKE 'pedido.%' AND alvo NOT IN (SELECT id FROM tickets)"
      : "UPDATE audit_log SET detalhe = NULL WHERE detalhe IS NOT NULL AND alvo IN (SELECT id FROM tickets WHERE user_id = ?1)"),
  ];
  if (!todas) {
    // uma criação que falhou a seguir ao registo deixou o email sem conta: se é o desta, passa também ao id dela
    out.push(env.DB.prepare(`UPDATE audit_log SET alvo = ?1, detalhe = NULL WHERE acao = 'conta.criar' AND ${criada} IS NULL
      AND alvo = (SELECT email FROM users WHERE id = ?1)`).bind(uid));
  }
  if (pesquisas.length) {
    out.push(env.DB.prepare('UPDATE audit_log SET detalhe = NULL WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(pesquisas)));
  }
  return out;
}

/* O mesmo para as contas que já estão apagadas (o cron de cada dia, index.js):
   as que se apagaram antes de haver esta regra, e uma linha que se escreva
   depois de a conta sair. Nunca lança.
   Recebe: env.
   Devolve: promessa de { ok, linhas } — quantas mudaram. */
export async function limparRegistoDasApagadas(env) {
  try {
    const r = await env.DB.batch([...await tirarNomeDoRegisto(env),
      // e o nome que outra pessoa lhe deu num convite que ela aceitou, como na purgarConta
      env.DB.prepare("UPDATE collab_invites SET label = '', used_by = NULL WHERE used_by IN (SELECT id FROM users WHERE deleted_at IS NOT NULL)")]);
    return { ok: true, linhas: r.reduce((n, x) => n + (Number(x && x.meta && x.meta.changes) || 0), 0) };
  } catch (e) {
    return { ok: false, linhas: 0 };
  }
}

// Uma linha por execução de uma operação agendada (ou manual). A poda dos
// registos velhos vai de caminho: 90 dias chegam para ver tendências, e uma
// tabela de batimentos não pode crescer para sempre.
// Recebe: env — o ambiente do worker (D1 em env.DB); op — o nome da operação
// ('copia', 'vigia', 'resumo', ...); ok — se correu bem (vira 1/0 na tabela);
// detalhe (opcional) — texto livre, cortado a 500 caracteres.
// Devolve: true se o batimento ficou registado, false se falhou.
export async function registarOp(env, op, ok, detalhe) {
  try {
    const t = now();
    await env.DB.prepare(
      'INSERT INTO op_log (op, at, ok, detalhe) VALUES (?, ?, ?, ?)'
    ).bind(String(op), t, ok ? 1 : 0, detalhe == null ? null : String(detalhe).slice(0, 500)).run();
    await env.DB.prepare('DELETE FROM op_log WHERE at < ?').bind(t - 90 * 86400000).run();
    return true;
  } catch (e) {
    return false;   // um batimento que falha não pode travar a operação
  }
}
