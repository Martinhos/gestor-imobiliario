// A entrada do worker para medir uma conta grande (desempenho.mjs): a do dia
// fixo, a contar as consultas de cada pedido à D1. Só os testes a passam ao
// wrangler.
//
// Conta como a D1 conta no teto por invocação: cada first, all, run e raw é uma,
// e um batch inteiro é uma (docs/armadilhas.md, «A D1 tem um teto de consultas
// por invocação»). As do waitUntil também entram, mesmo depois da resposta.

import diaFixo from './servidor-dia-fixo.mjs';
import { contarConsultas } from './contar-consultas.mjs';

// Onde se leem as contagens. Só existe aqui.
const ROTA_CONSULTAS = '/__percurso/consultas';
let pedidos = [];

export default {
  ...diaFixo,
  // Recebe: o pedido, as ligações e o contexto do worker.
  // Devolve: a resposta do worker; na ROTA_CONSULTAS, [{rota, n}] desde a última leitura.
  async fetch(pedido, env, ctx) {
    const { pathname } = new URL(pedido.url);
    if (pathname === ROTA_CONSULTAS) {
      const ate = pedidos; pedidos = [];
      return Response.json(ate);
    }
    const conta = { rota: pedido.method + ' ' + pathname, n: 0 };
    if (pathname.startsWith('/api/')) pedidos.push(conta);
    const r = await diaFixo.fetch(pedido, contarConsultas(env, conta), ctx);
    /* dez mil movimentos sobem em mais de cinquenta pedidos, e o travão das
       gravações é de sessenta por quarto de hora: aqui não conta, que as voltas
       seguintes ainda gravam */
    if (pathname === '/api/sync') await env.DB.prepare("DELETE FROM rate_limits WHERE k LIKE 'w:%'").run();
    return r;
  },
};
