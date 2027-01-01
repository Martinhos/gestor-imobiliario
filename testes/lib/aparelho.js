// Um aparelho a sério contra o servidor a sério: o cliente inteiro (arnes.js)
// com o fetch ligado às rotas do worker, sobre a base de api.js:ambiente. Serve
// os testes em que o que conta é o que uma conta faz à outra: o que o aparelho
// manda, o que o servidor aceita, e o que fica depois de o outro ler.

import vm from 'node:vm';
import { carregarTudo } from '../arnes.js';
import { handleApi } from '../../worker/src/api.js';

/* A app de uma conta, com o estado do servidor lido.
   Recebe: env — o ambiente do worker; quem — a conta (api.js:conta); o — { hoje
   — o dia, 'AAAA-MM-DD'; script (opcional) — código a correr por cima da app,
   como o de uma versão antiga }.
   Devolve: promessa da app; em __ops, as operações que mandou. */
export async function aparelho(env, quem, o = {}) {
  const app = carregarTudo({ hoje: o.hoje });
  if (o.script) vm.runInContext(o.script, app.__ctx);
  app.__ops = [];
  app.fetch = (url, p) => {
    if (url === '/api/sync') app.__ops.push(...JSON.parse(p.body).ops);
    return handleApi(new Request('https://app.exemplo.pt' + url, { method: (p && p.method) || 'GET', headers: p && p.headers, body: p && p.body }), env, { waitUntil() {} });
  };
  for (const n of ['toast', 'avisoComAjuda', 'setSyncBadge', 'render', 'buildNav', 'subirPendentes', 'closeAllModals']) app[n] = () => {};
  app.CW.user = { id: quem.id, name: quem.name, email: quem.email, token: quem.token };
  await ler(app);
  return app;
}

/* Lê o estado do servidor, sem deixar um envio agendado.
   Recebe: app. Devolve: promessa de nada. */
export async function ler(app) { await app.pullNow(true); app.clearTimeout(app.pushTimer); }

/* Envia o que houver, sem esperar pelo temporizador.
   Recebe: app. Devolve: promessa das operações que este envio mandou. */
export async function enviar(app) {
  const n = app.__ops.length;
  app.clearTimeout(app.pushTimer); await app.pushNow(); app.clearTimeout(app.pushTimer);
  return app.__ops.slice(n);
}
