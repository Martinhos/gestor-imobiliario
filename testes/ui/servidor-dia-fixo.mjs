// A entrada do worker para o percurso: o mesmo worker, com o relógio do dia
// fixo (relogio.js). Só os testes a passam ao wrangler, e o wrangler.toml não a
// conhece: nada disto chega a um ambiente publicado.
//
//   npx wrangler dev testes/ui/servidor-dia-fixo.mjs --local --port 8788 --var ENV_NAME:percurso
//
// Até o percurso o acertar, o servidor vive na hora verdadeira.

import { ROTA, trocarRelogio } from './relogio.js';
import worker from '../../worker/src/index.js';

export default {
  ...worker,
  // Recebe: o pedido, as ligações e o contexto do worker.
  // Devolve: a resposta do worker, ou «acertado» quando o pedido é o do relógio.
  async fetch(pedido, env, ctx) {
    if (new URL(pedido.url).pathname === ROTA && pedido.method === 'POST') {
      trocarRelogio(Number(await pedido.text()) || 0);
      return new Response('acertado');
    }
    return worker.fetch(pedido, env, ctx);
  },
};
