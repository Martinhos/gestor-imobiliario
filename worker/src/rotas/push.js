// O aparelho das notificações no telemóvel (KAN-527-6): a APK regista aqui o
// identificador que o Firebase Cloud Messaging lhe deu (o FID), com a sessão da
// WebView, e larga-o. Quem manda as notificações é lib/push.js:notificar.
//
// A APK manda o pedido do nativo, com os cookies da WebView
// (android/.../Push.java:enviar): o FID nunca passa pela página.

import { json, err, body, now } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import { SESSION_TTL } from '../auth.js';
import { eFid, AMBIENTES, registarAparelho, largarAparelho } from '../lib/push.js';

const CAMINHO = '/api/push/aparelho';

/* O ambiente da APK que este servidor serve: a produção não tem ENV_NAME; o
   dev (e as provas locais) têm.
   Recebe: env — o ambiente do worker.
   Devolve: 'producao' ou 'dev'. */
export function ambienteDoServidor(env) {
  return env && env.ENV_NAME ? 'dev' : 'producao';
}

/* Quando a sessão do pedido acaba: a hora em que foi criada, ou renovada pela
   última vez (os metadados da chave no KV, auth.js:createSession e
   renovarSessao), mais os 30 dias. Sem os metadados, 30
   dias a partir de agora (o mais que ela pode durar).
   Recebe: env; token — o da sessão; t — o instante em ms.
   Devolve: promessa do instante em ms. */
async function fimDaSessao(env, token, t) {
  const limite = t + SESSION_TTL * 1000;
  try {
    if (token && env.SESSIONS && typeof env.SESSIONS.getWithMetadata === 'function') {
      const r = await env.SESSIONS.getWithMetadata('sess:' + token);
      const desde = r && r.metadata && Number(r.metadata.r || r.metadata.t);
      if (desde > 0) return Math.min(limite, desde + SESSION_TTL * 1000);
    }
  } catch (e) {
    // sem os metadados fica o limite
  }
  return limite;
}

/* As rotas do aparelho, da conta de quem pede (a sessão diz qual):
   · POST /api/push/aparelho { fid, ambiente: 'producao' | 'dev', plataforma?:
     'android' } — regista o aparelho nesta sessão (o mesmo FID de outra conta
     passa a ser desta); o ambiente tem de ser o deste servidor (a APK de dev
     só no dev, a de produção só na produção);
   · DELETE /api/push/aparelho { fid } — larga-o, só se for desta conta.
   As duas com o travão push: (30 por hora, por conta). Na vista só de leitura
   da equipa, o api.js já as recusou (não são GET).
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   path, method e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasPush(c) {
  const { env, request, path, method, me } = c;
  if (path !== CAMINHO || (method !== 'POST' && method !== 'DELETE')) return;
  if (!(await rateLimit(env, 'push:' + me.id, 30, 3600))) {
    return err(429, 'A app registou este telemóvel muitas vezes seguidas. Espera um pouco.');
  }
  const b = await body(request);
  const fid = b && typeof b === 'object' ? b.fid : '';
  if (!eFid(fid)) return err(400, 'Este telemóvel não mandou um identificador válido para as notificações.');

  if (method === 'DELETE') {
    return json({ ok: true, removido: await largarAparelho(env, me.id, fid) });
  }

  const ambiente = b.ambiente;
  if (AMBIENTES.indexOf(ambiente) < 0) return err(400, 'Falta dizer de que app vem o pedido.');
  if (ambiente !== ambienteDoServidor(env)) return err(400, 'Esta app não é deste servidor.');
  if (b.plataforma !== undefined && b.plataforma !== 'android') return err(400, 'Só a app para Android recebe notificações.');
  const t = now();
  await registarAparelho(env, me, fid, ambiente, await fimDaSessao(env, me.token, t), t);
  return json({ ok: true });
}
