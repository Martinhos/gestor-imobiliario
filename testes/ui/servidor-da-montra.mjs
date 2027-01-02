// A entrada do worker para medir as páginas públicas (lighthouse.mjs): o mesmo
// worker, a responder como em https://rendorium.com. Numa máquina local a raiz
// é a app, e fora de produção as páginas levam a pílula do QA e fecham-se aos
// motores de busca: nada disso é o que o Google vê. Só os testes a passam ao
// wrangler.

import worker from '../../worker/src/index.js';

export default {
  ...worker,
  // Recebe: o pedido, as ligações e o contexto do worker.
  // Devolve: a resposta que o worker dá em produção ao mesmo caminho.
  fetch(pedido, env, ctx) {
    const { pathname, search } = new URL(pedido.url);
    const comoEmProducao = new Proxy(env, { get: (alvo, nome) => (nome === 'ENV_NAME' ? undefined : Reflect.get(alvo, nome)) });
    return worker.fetch(new Request('https://rendorium.com' + pathname + search, pedido), comoEmProducao, ctx);
  },
};
