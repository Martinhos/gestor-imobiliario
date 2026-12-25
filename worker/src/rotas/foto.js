// A foto de perfil (KAN-565): ler a de uma conta, trocar a minha e removê-la.
// Quem pode ver a de quem decide-se em lib/foto.js:fotosQueVejo.

import { json, err, badId, CSP_ANEXO } from '../lib/http.js';
import { rateLimit } from '../lib/limites.js';
import {
  fotosQueVejo, guardarFoto, removerFoto, chaveDaFoto, eVersaoDeFoto, tipoDaFoto, lerAte, MAX_FOTO,
} from '../lib/foto.js';

// Quantas vezes por hora uma conta pode mudar a foto (trocar e remover contam juntos).
const MUDANCAS_POR_HORA = 30;

const TIPOS = new Set(['image/jpeg', 'image/png', 'image/webp']);
const FRASE_GRANDE = 'Essa foto é grande de mais. Escolhe outra.';

/* A mesma resposta para tudo o que não se mostra: a conta não existe, não tem
   foto, a versão já não é essa ou não há partilha aceite. Dizer qual era
   contar a estranhos quem tem conta e quem tem foto.
   Devolve: a Response 404. */
const semFoto = () => err(404, 'Foto não encontrada.');

/* As três rotas:
   · GET /api/foto/<conta>/<versão> — a imagem, se a posso ver e a versão é a
     que vale; os cabeçalhos são os dos anexos (files.js:handleFiles);
   · PUT /api/me/foto — a minha foto, com os bytes da imagem no corpo (JPEG,
     PNG ou WebP, conferidos pelos bytes, até MAX_FOTO);
   · DELETE /api/me/foto — remove a minha.
   Recebe: c — o contexto do pedido montado pelo handleApi (env, request,
   path, method, seg e o utilizador em c.me).
   Devolve: a Response da rota que casar com o pedido, ou nada (undefined)
   para o encaminhador tentar a seguinte. */
export async function rotasFoto(c) {
  const { env, request, path, method, seg, me } = c;

  if (seg[1] === 'foto' && seg.length === 4 && method === 'GET') {
    const id = seg[2], versao = seg[3];
    if (badId(id) || !eVersaoDeFoto(versao)) return semFoto();
    const vejo = await fotosQueVejo(env, me, [id]);
    if (vejo[id] !== versao) return semFoto();
    const obj = await env.FILES.get(chaveDaFoto(id, versao));
    if (!obj) return semFoto();
    const guardado = obj.httpMetadata && obj.httpMetadata.contentType;
    return new Response(obj.body, {
      headers: {
        'Content-Type': TIPOS.has(guardado) ? guardado : 'image/jpeg',
        'Content-Length': String(obj.size || 0),
        'Cache-Control': 'private, max-age=86400',
        'Content-Disposition': 'inline',
        'Content-Security-Policy': CSP_ANEXO,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (path === '/api/me/foto' && (method === 'PUT' || method === 'DELETE')) {
    if (!(await rateLimit(env, 'foto:' + me.id, MUDANCAS_POR_HORA, 3600))) {
      return err(429, 'Mudaste a foto muitas vezes seguidas. Espera um pouco e tenta de novo.');
    }
    if (method === 'DELETE') {
      return (await removerFoto(env, me.id)) ? json({ ok: true }) : err(409, 'Não deu para remover a foto. Tenta outra vez.');
    }
    if (Number(request.headers.get('Content-Length') || 0) > MAX_FOTO) return err(413, FRASE_GRANDE);
    const bytes = await lerAte(request.body, MAX_FOTO);
    if (!bytes) return err(413, FRASE_GRANDE);
    if (!bytes.length) return err(400, 'A foto veio vazia.');
    const tipo = tipoDaFoto(bytes);
    if (!tipo) return err(415, 'A foto tem de ser uma imagem JPEG, PNG ou WebP.');
    const versao = await guardarFoto(env, me.id, bytes, tipo, 'propria');
    return versao ? json({ ok: true, versao }) : err(409, 'Não deu para guardar a foto. Tenta outra vez.');
  }
}
