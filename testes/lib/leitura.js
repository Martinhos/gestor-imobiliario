// As armações dos testes da vista só de leitura da equipa (KAN-527): abrir a
// vista pelo back office, gastar o bilhete no host da app e fazer pedidos com
// a sessão de leitura (o cookie __Host-gi_leitura e o cabeçalho
// X-Rendorium-Leitura), sempre pelo worker inteiro (index.js), como o browser.

import assert from 'node:assert/strict';
import worker from '../../worker/src/index.js';
import { chamar, corpoDe } from './equipa.js';
import { pedir, resp } from './api.js';
import { pedirAutorizacao } from '../../worker/src/lib/autorizacao-equipa.js';
import { carregarTudo } from '../arnes.js';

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

/* A equipa pede para ver a conta num pedido da pessoa e ela autoriza (as
   rotas do KAN-528): o pedido é o último pedido aberto dela, ou um novo.
   Recebe: env; quem — a conta.
   Devolve: a promessa do corpo da resposta da pessoa, com o pedidoId. */
export async function autorizarConta(env, quem) {
  let t = await env.DB.prepare("SELECT id FROM tickets WHERE user_id = ? AND category = 'user' AND status <> 'concluido' ORDER BY created_at DESC LIMIT 1").bind(quem.id).first();
  if (!t) {
    await resp(pedir(env, quem, '/api/tickets', 'POST', { subject: 'Preciso de ajuda', body: 'Ajudem' }));
    t = await env.DB.prepare("SELECT id FROM tickets WHERE user_id = ? AND category = 'user' AND status <> 'concluido' ORDER BY created_at DESC LIMIT 1").bind(quem.id).first();
  }
  // o caminho do pedido: a equipa só pede num pedido tomado e aceite
  await env.DB.prepare("UPDATE tickets SET assignee = 's1', assignee_nome = 'Sofia', accepted_at = COALESCE(accepted_at, 1) WHERE id = ?").bind(t.id).run();
  await pedirAutorizacao(env, { userId: quem.id, pedidoId: t.id, quem: 's1', nome: 'Sofia', motivo: MOTIVO_DO_PEDIDO });
  const r = await resp(pedir(env, quem, '/api/conta/autorizacao-equipa/' + t.id, 'POST', { resposta: 'autorizar' }));
  return Object.assign(r, { pedidoId: t.id });
}

/* O motivo com que a equipa pediu para ver a conta nos cenários de
   autorizarConta (KAN-527-7): a vista e a linha conta.ver levam-no. */
export const MOTIVO_DO_PEDIDO = 'Ver porque a renda não aparece';

/* O caminho de um pedido até se poder pedir para ver a conta, pelas rotas do
   back office: quem é da equipa toma-o e aceita-o.
   Recebe: env; eu — a sessão de equipa; pedidoId.
   Devolve: a promessa do corpo da resposta do aceitar. */
export async function tomarEAceitar(env, eu, pedidoId) {
  const t = await corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + pedidoId + '/atribuir', {}));
  assert.equal(t.status, 200, 'tomar: ' + JSON.stringify(t));
  const a = await corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + pedidoId + '/aceitar', {}));
  assert.equal(a.status, 200, 'aceitar: ' + JSON.stringify(a));
  return a;
}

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

/* Um temporizador que não segura o processo: a vista arma ciclos de 15 e 30
   segundos e o fim dos 30 minutos, e o teste acaba antes.
   Recebe: armar — o setTimeout ou o setInterval do Node.
   Devolve: a função com a mesma forma. */
const semSegurar = (armar) => (f, ms, ...a) => { const t = armar(f, ms, ...a); if (t && t.unref) t.unref(); return t; };

/* A app inteira (web/app e web/cloud, como o index.html a carrega) numa
   janela da vista aberta por abrirLeitura, ligada ao worker inteiro: o
   leitura.js corre primeiro, com o ?leitura no endereço, e o arranque da
   vista lê a conta pelo /api/me e pelo /api/state. A rede, o disco e a
   ponte do aparelho são de faz-de-conta e contam tudo o que lhes chega.
   Recebe: env; vista — a de abrirLeitura.
   Devolve: a promessa de { app, rede, disco, idb, beacons, disparar(tipo),
   esperar(cond, ms) } — rede: cada pedido que saiu ({ metodo, caminho,
   cabecalho }); disco: cada escrita no localStorage e no sessionStorage
   verdadeiros; idb: as aberturas do IndexedDB verdadeiro; disparar: corre os
   ouvintes da janela (um toque); esperar: até cond() ser verdadeira. */
export async function appNaVista(env, vista) {
  const rede = [], disco = [], beacons = [], ouvintes = {}, idb = { aberturas: 0 };
  const gravador = (nome) => ({
    getItem: () => null,
    setItem: (k) => { disco.push(nome + ' ' + k); },
    removeItem: (k) => { disco.push(nome + ' -' + k); },
    clear: () => { disco.push(nome + ' clear'); },
  });
  const app = carregarTudo({
    antes(janela) {
      const busca = '?leitura=' + vista.vistaId;
      janela.location = { search: busca, origin: vista.origem, href: vista.origem + '/' + busca, pathname: '/', hostname: new URL(vista.origem).hostname, protocol: 'https:' };
      janela.localStorage = gravador('localStorage');
      janela.sessionStorage = gravador('sessionStorage');
      janela.indexedDB = { open() { idb.aberturas++; throw new Error('o IndexedDB verdadeiro'); } };
      janela.navigator = Object.assign({}, janela.navigator, { sendBeacon: (u) => { beacons.push(String(u)); return true; }, serviceWorker: { register() { disco.push('serviceWorker'); } } });
      janela.Response = Response;
      janela.Headers = Headers;
      janela.setTimeout = semSegurar(setTimeout);
      janela.setInterval = semSegurar(setInterval);
      janela.addEventListener = (t, f) => { (ouvintes[t] = ouvintes[t] || []).push(f); };
      /* a faixa e o ecrã do fim da vista existem só depois de criados (o
         arnês dá um elemento a qualquer id), e os elementos novos acham os
         filhos por uma classe ('.x'), como a faixa procura o texto dela */
      const criar = janela.document.createElement, doc = janela.document, porId = doc.getElementById, daVista = {};
      doc.getElementById = (id) => (id === 'leituraFaixa' || id === 'leituraFim' ? daVista[id] || null : porId(id));
      doc.createElement = (...a) => {
        const el = criar(...a);
        let id = '';
        Object.defineProperty(el, 'id', { get: () => id, set: (v) => { id = String(v); daVista[id] = el; } });
        el.querySelector = (sel) => el.children.find((c) => sel.charAt(0) === '.' && String(c.className || '').split(' ').includes(sel.slice(1))) || null;
        return el;
      };
      janela.document.createTextNode = (t) => ({ textContent: String(t) });
      janela.fetch = (entrada, init) => {
        const url = new URL(typeof entrada === 'string' ? entrada : String(entrada.url || entrada), vista.origem);
        const metodo = String((init && init.method) || 'GET').toUpperCase();
        const h = Object.fromEntries(new Headers((init && init.headers) || undefined));
        h.cookie = '__Host-gi_leitura=' + vista.token;
        h.origin = vista.origem;
        rede.push({ metodo, caminho: url.pathname + url.search, cabecalho: h['x-rendorium-leitura'] || '' });
        const corpo = metodo === 'GET' || metodo === 'HEAD' ? undefined : init && init.body;
        return worker.fetch(new Request(url.href, { method: metodo, headers: h, body: corpo, redirect: 'manual' }), env, { waitUntil() {} });
      };
    },
  });
  const esperar = async (cond, ms) => {
    const ate = Date.now() + (ms || 5000);
    while (!cond()) {
      if (Date.now() > ate) throw new Error('a vista não chegou lá a tempo');
      await new Promise((r) => setTimeout(r, 10));
    }
  };
  const disparar = (t) => (ouvintes[t] || []).forEach((f) => f({ type: t, target: null }));
  try {
    await esperar(() => app.CW && app.CW._pulled && app.CW.user);
  } catch (e) {
    const L = app.CW_LEITURA || {};
    throw new Error(e.message + ': acabada ' + L.acabada + ', conta ' + JSON.stringify(app.CW && app.CW.user) + ', pedidos ' + rede.map((p) => p.metodo + ' ' + p.caminho).join(' | '));
  }
  return { app, rede, disco, idb, beacons, disparar, esperar };
}

/* As linhas da auditoria de uma ação, por ordem.
   Recebe: env; acao — 'conta.ver', 'conta.ver.sair'…
   Devolve: a promessa das linhas. */
export const linhasDe = async (env, acao) =>
  (await env.DB.prepare('SELECT * FROM audit_log WHERE acao = ? ORDER BY id').bind(acao).all()).results;
