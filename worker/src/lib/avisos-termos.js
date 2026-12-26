/* O email das alterações aos Termos e à Política de Privacidade (KAN-364,
   decisão do Martinho a 2026-12-25).
   ------------------------------------------------------------------------
   A app já pede a aceitação de uma versão nova a quem a abre (o
   termos_por_aceitar do api.js). Quem não a abre só o sabia semanas depois;
   este email diz-lho, com o que mudou depois da versão que a pessoa aceitou
   (web/legal.js: mudaDesde). Vai a quem aceitou uma versão mais antiga do
   que a TERMS_VERSION e tem o email confirmado, uma vez por versão, e só em
   produção: o texto do dev muda muitas vezes antes de lá chegar.

   Corre no cron de hora a hora (index.js), só de manhã (horaDosTermos),
   depois dos avisos dos planeados em atraso (avisos-atraso.js). Uma versão
   que chega à produção à tarde só sai na manhã seguinte: há tempo de ver um
   erro no texto e de voltar atrás.

   São duas escritas, sejam quantos forem os emails. A primeira escolhe as
   pessoas e reserva-as (termos_avisados_em), e uma reserva vale 24 horas: por
   isso ninguém recebe o email de hora a hora, mesmo que tudo o que vem a
   seguir falhe. A segunda, no fim, grava a versão (termos_avisados) a quem o
   correio aceitou. O que ficar pelo meio — uma recusa, uma resposta que não
   chega, o worker a morrer — tenta-se outra vez no dia seguinte: antes um
   email repetido do que alguém que nunca soube. */

import { TERMS_VERSION } from './http.js';
import { emailTermos } from './correio.js';
import { emLisboa } from './avisos-atraso.js';

// Quantos emails destes por cada 24 horas: metade dos 100 por dia do plano
// gratuito do Resend, que também leva as confirmações e o repor da palavra-passe.
export const MAX_TERMOS_POR_DIA = 50;
// A espera entre dois emails: o Resend aceita poucos pedidos por segundo.
const PAUSA_ENTRE_EMAILS_MS = 600;
const DIA_MS = 86400000;

/* É hora de mandar o email dos Termos? Das 9h às 13h em Lisboa, que dão
   quatro execuções do cron e chegam para o teto de um dia.
   Recebe: agora — ms de época.
   Devolve: true das 9h às 12h59 em Lisboa. */
export function horaDosTermos(agora) {
  const h = Number(emLisboa(agora).hour);
  return h >= 9 && h < 13;
}

// Recebe: ms — quanto esperar. Devolve: a promessa que acaba ao fim desse tempo.
const espera = (ms) => (ms > 0 ? new Promise((fim) => setTimeout(fim, ms)) : null);

/* Um passo do cron: manda o email da versão em vigor a quem ainda não a
   aceitou nem foi avisado dela, até ao teto. Fica de fora quem apagou a
   conta, quem está suspenso (não a pode abrir para aceitar), quem não
   confirmou o email, as contas de teste e quem nunca aceitou versão nenhuma
   (a essa pessoa nada mudou). Quem falhou espera 24 horas e vai para o fim da
   fila, para um endereço que o correio recusa sempre não gastar o teto dos
   outros. Um envio sem resposta pode ter saído: repete-se logo, uma vez, com
   a mesma chave, que o Resend reconhece e não manda duas vezes. Não olha à
   hora: quem chama decide (horaDosTermos). Nunca lança.
   Recebe: env — o ambiente do worker; agora — ms de época; maximo — quantos
   emails esta execução ainda pode mandar; opcoes (opcional) — { pausa: ms
   entre dois emails (PAUSA_ENTRE_EMAILS_MS por omissão) }.
   Devolve: promessa de { ok, tentados, enviados, detalhe } — tentados é a
   quantas pessoas se tentou mandar (0 fora de produção, sem RESEND_API_KEY,
   com o teto gasto ou sem ninguém por avisar), e detalhe a linha do op_log. */
export async function avisarTermos(env, agora, maximo, opcoes) {
  const pausa = opcoes && opcoes.pausa != null ? opcoes.pausa : PAUSA_ENTRE_EMAILS_MS;
  const falhas = [], avisados = [];
  let tentados = 0;
  if (env.ENV_NAME || !env.RESEND_API_KEY || !(maximo > 0)) return { ok: true, tentados, enviados: 0, detalhe: '' };
  try {
    const { results } = await env.DB.prepare(
      `UPDATE users SET termos_avisados_em = ?2
        WHERE id IN (
          SELECT id FROM users
           WHERE terms_version < ?1 AND (termos_avisados IS NULL OR termos_avisados < ?1)
             AND (termos_avisados_em IS NULL OR termos_avisados_em <= ?5)
             AND email_verified_at IS NOT NULL AND deleted_at IS NULL AND suspended_at IS NULL AND test_owner IS NULL
           ORDER BY termos_avisados_em IS NOT NULL, id
           LIMIT MAX(0, MIN(?3, ?4 - (SELECT COUNT(*) FROM users WHERE termos_avisados_em > ?5))))
        RETURNING id, email, terms_version`
    ).bind(TERMS_VERSION, agora, maximo, MAX_TERMOS_POR_DIA, agora - DIA_MS).all();
    for (const p of results || []) {
      if (tentados++) await espera(pausa);
      const chave = 'termos/' + TERMS_VERSION + '/' + p.id;
      let r = await emailTermos(env, p.email, chave, p.terms_version);
      if (r.incerto) {
        await espera(pausa);
        r = await emailTermos(env, p.email, chave, p.terms_version);
      }
      if (r.enviado) avisados.push(p.id);
      else falhas.push(r.motivo || 'não enviado');
    }
  } catch (e) {
    falhas.push(String((e && e.message) || e));
  }
  if (avisados.length) {
    const gravar = () => env.DB.prepare(
      'UPDATE users SET termos_avisados = ?1 WHERE deleted_at IS NULL AND id IN (SELECT value FROM json_each(?2))'
    ).bind(TERMS_VERSION, JSON.stringify(avisados)).run();
    try {
      await gravar().catch(gravar);
    } catch (e) {
      falhas.push('os emails saíram mas a marca não se gravou, e repetem-se amanhã: ' + String((e && e.message) || e));
    }
  }
  const enviados = avisados.length;
  const ok = !falhas.length;
  return { ok, tentados, enviados, detalhe: 'versão ' + TERMS_VERSION + ': ' + tentados + (tentados === 1 ? ' pessoa, ' : ' pessoas, ') +
    enviados + (enviados === 1 ? ' email enviado' : ' emails enviados') +
    (ok ? '' : '; ' + falhas.length + (falhas.length === 1 ? ' falha: ' : ' falhas: ') + falhas[0]) };
}
