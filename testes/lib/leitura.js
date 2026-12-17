// As armações dos testes da vista só de leitura da equipa (KAN-527): abrir a
// vista pelo back office, gastar o bilhete no host da app e fazer pedidos com
// a sessão de leitura (o cookie __Host-gi_leitura e o cabeçalho
// X-Rendorium-Leitura), sempre pelo worker inteiro (index.js), como o browser.

import assert from 'node:assert/strict';
import worker from '../../worker/src/index.js';
import { chamar, corpoDe } from './equipa.js';
import { pedir, resp } from './api.js';

/* Um pedido ao worker inteiro, com os cabeçalhos dados.
   Recebe: env; metodo; url — o endereço completo; cabecalhos (opcional);
   corpo (opcional) — um objeto vai em JSON, um texto ou um FormData tal e qual.
   Devolve: a promessa da Response. */
export function aoWorker(env, metodo, url, cabecalhos, corpo) {
  const h = Object.assign({}, cabecalhos || {});
  let b = corpo;
  if (corpo !== undefined && typeof corpo !== 'string' && !(corpo instanceof FormData) && !(corpo instanceof Uint8Array)) {
    h['Content-Type'] = 'application/json';
    b = JSON.stringify(corpo);
  }
  return worker.fetch(new Request(url, { method: metodo, headers: h, body: b, redirect: 'manual' }), env, { waitUntil() {} });
}

/* A pessoa autoriza a equipa a ver a conta (a rota do KAN-528).
   Recebe: env; quem — a conta; prazo ('24h' por omissão).
   Devolve: a promessa do corpo da resposta. */
export const autorizarConta = (env, quem, prazo) =>
  resp(pedir(env, quem, '/api/conta/autorizacao-equipa', 'POST', { prazo: prazo || '24h' }));

/* Alguém da equipa abre a vista no back office: a rota devolve o endereço do bilhete.
   Recebe: env; eu — a sessão de equipa (testes/lib/equipa.js); uid — a
   conta; corpo (opcional) — { motivo, pedidoId }.
   Devolve: a promessa de {status, url?, ...}. */
export const pedirVista = async (env, eu, uid, corpo) =>
  corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pessoas/' + uid + '/ver', corpo || { motivo: 'Ver o erro do pedido' }));

/* Gasta um bilhete: o POST do formulário da página.
   Recebe: env; url — o endereço do bilhete (o da rota do back office);
   cabecalhos (opcional) — os do pedido (um cookie de leitura de antes).
   Devolve: a promessa de { status, token, vistaId, setCookie, location, cache, texto }. */
export async function gastarBilhete(env, url, cabecalhos) {
  const u = new URL(url);
  const f = new FormData();
  f.set('b', u.searchParams.get('b'));
  const r = await aoWorker(env, 'POST', u.origin + '/leitura/entrar', Object.assign({ Origin: 'null', 'Sec-Fetch-Site': 'same-origin' }, cabecalhos || {}), f);
  const setCookie = r.headers.get('Set-Cookie') || '';
  const location = r.headers.get('Location') || '';
  const m = /__Host-gi_leitura=([a-f0-9]{64})/.exec(setCookie);
  const v = /[?&]leitura=([0-9a-f-]{36})/.exec(location);
  return { status: r.status, token: m ? m[1] : null, vistaId: v ? v[1] : null, setCookie, location, cache: r.headers.get('Cache-Control'), texto: r.status === 303 ? '' : await r.text() };
}

/* A vista inteira: a pessoa autorizou, alguém da equipa abre-a e o bilhete
   gasta-se. Devolve a sessão de leitura, pronta a pedir.
   Recebe: env; eu — a sessão de equipa; uid — a conta; corpo (opcional) —
   o do pedido da vista.
   Devolve: a promessa de { vistaId, token, url, origem, pedir(metodo,
   caminho, corpo, extra) } — pedir manda o cookie e o cabeçalho (extra
   junta ou tira cabeçalhos: { semCabecalho: true }, { semCookie: true }). */
export async function abrirLeitura(env, eu, uid, corpo) {
  const v = await pedirVista(env, eu, uid, corpo);
  assert.equal(v.status, 201, 'a vista abre: ' + JSON.stringify(v));
  const g = await gastarBilhete(env, v.url);
  assert.equal(g.status, 303, 'o bilhete entra: ' + g.texto);
  const origem = new URL(v.url).origin;
  return {
    vistaId: g.vistaId, token: g.token, url: v.url, origem,
    pedir(metodo, caminho, c, extra) {
      const o = extra || {};
      const h = Object.assign({ Origin: origem }, o.cabecalhos || {});
      if (!o.semCookie) h.Cookie = '__Host-gi_leitura=' + g.token + (o.cookieExtra ? '; ' + o.cookieExtra : '');
      else if (o.cookieExtra) h.Cookie = o.cookieExtra;
      if (!o.semCabecalho) h['X-Rendorium-Leitura'] = o.outroId || g.vistaId;
      return aoWorker(env, metodo, origem + caminho, h, c);
    },
  };
}

/* As linhas da auditoria de uma ação, por ordem.
   Recebe: env; acao — 'conta.ver', 'conta.ver.sair'…
   Devolve: a promessa das linhas. */
export const linhasDe = async (env, acao) =>
  (await env.DB.prepare('SELECT * FROM audit_log WHERE acao = ? ORDER BY id').bind(acao).all()).results;
