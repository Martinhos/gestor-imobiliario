/* O email das novidades (KAN-581, decisão do Martinho a 2026-12-31).
   ------------------------------------------------------------------------
   Quando uma versão nova chega à produção, cada pessoa recebe um email com o
   que mudou desde o último: a lista é a da app (web/avisos.js), sem texto
   próprio. Vai a quem tem o email confirmado e não os desligou, nas
   Definições ou pela ligação que cada email traz (rotas/novidades.js).

   Só recebe quem já aceitou a primeira versão da Política que o diz, que é a
   última que se aceita com um toque (termos.js:TERMOS_PASSAGEM). A de antes prometia que os avisos de novidades só iam
   com consentimento, e quem ainda só aceitou essa não os recebe.

   Corre no cron de hora a hora (index.js), só de manhã (avisos-termos.js:
   horaDosTermos), depois dos avisos de atraso e do email dos Termos, com os
   lugares que eles deixam. Uma versão que chega à produção à tarde só sai na
   manhã seguinte, e ninguém recebe dois em 24 horas: várias promoções no mesmo
   dia dão um email só, com tudo.

   As escritas são três, sejam quantos forem os emails, e a ordem é a do
   avisos-termos.js: reservar as pessoas, mandar, e só então marcar a versão a
   quem o correio aceitou. Antes delas, uma põe em dia quem não vai receber: as
   contas novas, que já nasceram nesta versão, e quem desligou os emails, para
   não receber o atrasado todo se os voltar a ligar. */

import avisos from '../../../web/avisos.js';
import { emailNovidades } from './correio.js';
import { TERMOS_PASSAGEM } from './termos.js';

// Quantos emails destes por cada 24 horas. O plano gratuito do Resend dá 100
// por dia, e os Termos podem levar 50 (avisos-termos.js:MAX_TERMOS_POR_DIA).
export const MAX_NOVIDADES_POR_DIA = 30;
// A espera entre dois emails: o Resend aceita poucos pedidos por segundo.
const PAUSA_ENTRE_EMAILS_MS = 600;
const DIA_MS = 86400000;

// Recebe: ms — quanto esperar. Devolve: a promessa que acaba ao fim desse tempo.
const espera = (ms) => (ms > 0 ? new Promise((fim) => setTimeout(fim, ms)) : null);

/* As novidades depois de uma versão, da mais recente para trás, sem as que só
   existem fora de produção (as secções soDev, cloud/novidades.js:afetaMe).
   Recebe: v — a versão até à qual a pessoa já sabe; lista (opcional) — as
   entradas (as do web/avisos.js por omissão).
   Devolve: array de { v, data, titulo, seccoes }, sem as que ficaram vazias. */
export function novidadesDesde(v, lista) {
  return (lista || avisos.AVISOS).filter((a) => a.v > v)
    .map((a) => ({ v: a.v, data: a.data, titulo: a.titulo, seccoes: (a.seccoes || []).filter((s) => !s.soDev) }))
    .filter((a) => a.seccoes.length);
}

/* Um passo do cron: manda as novidades a quem ainda não as recebeu, até ao
   teto. Fica de fora quem apagou a conta, quem está suspenso, quem não
   confirmou o email, as contas de teste, quem desligou estes emails e quem
   ainda não aceitou a Política que os diz. Quem falhou espera 24 horas e vai
   para o fim da fila. Um envio sem resposta pode ter saído: repete-se logo,
   uma vez, com a mesma chave, que o Resend reconhece e não manda duas vezes.
   Quem só tem novidades que não existem em produção fica em dia, sem email.
   Não olha à hora: quem chama decide. Nunca lança.
   Recebe: env — o ambiente do worker; agora — ms de época; maximo — quantos
   emails esta execução ainda pode mandar; opcoes (opcional) — { pausa: ms
   entre dois emails (PAUSA_ENTRE_EMAILS_MS por omissão); versao e lista: a
   versão em vigor e as entradas (as do web/avisos.js por omissão) }.
   Devolve: promessa de { ok, tentados, enviados, detalhe } — tentados é a
   quantas pessoas se tentou mandar (0 fora de produção, sem RESEND_API_KEY,
   com o teto gasto ou sem ninguém por avisar), e detalhe a linha do op_log. */
export async function avisarNovidades(env, agora, maximo, opcoes) {
  const o = opcoes || {};
  const pausa = o.pausa != null ? o.pausa : PAUSA_ENTRE_EMAILS_MS;
  const versao = o.versao || avisos.VERSAO;
  const falhas = [], emDia = [];
  let tentados = 0, enviados = 0;
  if (env.ENV_NAME || !env.RESEND_API_KEY || !(maximo > 0)) return { ok: true, tentados, enviados, detalhe: '' };
  try {
    await env.DB.prepare(
      `UPDATE users SET novidades_avisadas = ?1
        WHERE deleted_at IS NULL AND (novidades_avisadas IS NULL OR (novidades_email = 0 AND novidades_avisadas < ?1))`
    ).bind(versao).run();
    const { results } = await env.DB.prepare(
      `UPDATE users SET novidades_avisadas_em = ?2, novidades_chave = COALESCE(novidades_chave, lower(hex(randomblob(32))))
        WHERE id IN (
          SELECT id FROM users
           WHERE novidades_avisadas < ?1 AND novidades_email = 1 AND terms_version >= ?6
             AND (novidades_avisadas_em IS NULL OR novidades_avisadas_em <= ?5)
             AND email_verified_at IS NOT NULL AND deleted_at IS NULL AND suspended_at IS NULL AND test_owner IS NULL
           ORDER BY novidades_avisadas_em IS NOT NULL, id
           LIMIT MAX(0, MIN(?3, ?4 - (SELECT COUNT(*) FROM users WHERE novidades_avisadas_em > ?5))))
        RETURNING id, email, novidades_avisadas, novidades_chave`
    ).bind(versao, agora, maximo, MAX_NOVIDADES_POR_DIA, agora - DIA_MS, TERMOS_PASSAGEM).all();
    for (const p of results || []) {
      const novas = novidadesDesde(p.novidades_avisadas, o.lista);
      if (!novas.length) { emDia.push(p.id); continue; }
      if (tentados++) await espera(pausa);
      const chave = 'novidades/' + versao + '/' + p.id;
      let r = await emailNovidades(env, p.email, chave, novas, p.novidades_chave);
      if (r.incerto) {
        await espera(pausa);
        r = await emailNovidades(env, p.email, chave, novas, p.novidades_chave);
      }
      if (r.enviado) { enviados++; emDia.push(p.id); } else falhas.push(r.motivo || 'não enviado');
    }
  } catch (e) {
    falhas.push(String((e && e.message) || e));
  }
  if (emDia.length) {
    const gravar = () => env.DB.prepare(
      'UPDATE users SET novidades_avisadas = ?1 WHERE deleted_at IS NULL AND id IN (SELECT value FROM json_each(?2))'
    ).bind(versao, JSON.stringify(emDia)).run();
    try {
      await gravar().catch(gravar);
    } catch (e) {
      falhas.push('os emails saíram mas a marca não se gravou, e repetem-se amanhã: ' + String((e && e.message) || e));
    }
  }
  const ok = !falhas.length;
  return { ok, tentados, enviados, detalhe: 'v' + versao + ': ' + tentados + (tentados === 1 ? ' pessoa, ' : ' pessoas, ') +
    enviados + (enviados === 1 ? ' email enviado' : ' emails enviados') +
    (ok ? '' : '; ' + falhas.length + (falhas.length === 1 ? ' falha: ' : ' falhas: ') + falhas[0]) };
}
