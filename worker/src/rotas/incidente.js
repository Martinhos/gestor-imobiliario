// O incidente que a app mostra numa faixa no topo (KAN-526): GET /api/incidente.
// Pública e só de leitura: não lê a sessão nem diz nada de ninguém, porque o
// aviso também é para quem não consegue entrar. Quem o liga, muda e desliga é
// o back office (equipa-incidente.js).

import { json, now } from '../lib/http.js';
import { registarErro } from '../lib/relatos.js';

/* A cache da resposta, em segundos: quem reabre a app várias vezes no mesmo
   minuto não volta a perguntar. É também o máximo que uma mudança demora a
   mais a chegar. */
export const CACHE_S = 60;

/* O incidente ligado neste momento.
   Recebe: env; agora (opcional) — em ms.
   Devolve: promessa da linha da tabela incidente, ou null sem nenhum (ou com o
   prazo passado). Lança se a base não responder. */
export async function incidenteAtual(env, agora = now()) {
  return env.DB.prepare(
    'SELECT id, texto, onde, ate, ligado_nome, ligado_em, mudado_nome, mudado_em FROM incidente WHERE um = 1 AND ate > ?'
  ).bind(agora).first();
}

/* A resposta para a app. Sem incidente vai vazia; com a base em baixo é um 503
   sem cache, e a app fica com o que já sabia (web/cloud/incidente.js:incLer).
   O agora deixa a app acertar o fim num aparelho com a hora errada.
   Recebe: c — { env, path, method }.
   Devolve: promessa da Response, { incidente: { id, texto, onde, ate } ou null, agora },
   ou null se o pedido não é este. */
export async function rotaIncidente({ env, path, method }) {
  if (path !== '/api/incidente' || method !== 'GET') return null;
  const agora = now();
  try {
    const i = await incidenteAtual(env, agora);
    return json({ incidente: i ? { id: i.id, texto: i.texto, onde: i.onde, ate: Number(i.ate) } : null, agora },
      200, { 'Cache-Control': 'public, max-age=' + CACHE_S });
  } catch (e) {
    registarErro('incidente', e);
    return json({ error: 'Não foi possível ler o incidente.' }, 503);
  }
}
