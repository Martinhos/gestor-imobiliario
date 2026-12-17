// A sessão da vista só de leitura da equipa (KAN-527): o cookie, o
// cabeçalho, a guarda central de escrita, a sessão de cada pedido e o fecho
// das vistas com a saída na auditoria. É a parte que o auth.js, a porta do
// dev (teste.js), o back office e o cron usam; as rotas e a página do bilhete
// ficam no worker/src/leitura.js, que diz o desenho todo. Vive à parte para
// não importar o auth.js (que a importa): só a lib da autorização, a da
// auditoria e a dos pedidos.

import { json, now } from './http.js';
import { auditar } from './auditoria.js';
import {
  DURACAO_VISTA_MS, PAPEIS_QUE_VEEM, vistaEmCurso, sessaoDaVista, fecharVistaNoFim, fecharVistasVencidas, fecharVistasDe,
  fecharBilhetesPorUsar, fecharVistasDaConta,
} from './autorizacao-equipa.js';
import { PAPEIS_DO_AMBIENTE, ambienteDaEquipa } from './papeis.js';

// o cabeçalho que a janela da vista manda em cada pedido, com o id da vista: sem ele o cookie não é ninguém
export const CABECALHO_LEITURA = 'X-Rendorium-Leitura';

const enc = new TextEncoder();
/* O SHA-256 de um texto, em hex: o mesmo do auth.js:sha256hex (que esta lib
   não importa, para não haver um ciclo).
   Recebe: s — o texto.
   Devolve: promessa do hash (64 hex). */
export async function hashDeLeitura(s) {
  const b = await crypto.subtle.digest('SHA-256', enc.encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// o nome do cookie: o __Host- só se aceita com Secure, Path=/ e sem Domain, vindo deste host
export const COOKIE_LEITURA = '__Host-gi_leitura';
// quanto vale o bilhete, do clique no back office ao botão da página: dois minutos
export const BILHETE_MS = 2 * 60 * 1000;
// os caminhos desta área
export const CAMINHO_ENTRAR = '/leitura/entrar';
export const CAMINHO_SAIR = '/api/leitura/sair';
// a forma de um id de vista (crypto.randomUUID)
const ID_VISTA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const HEX64 = /^[a-f0-9]{64}$/;
// os métodos que não escrevem
const SO_LER = ['GET', 'HEAD', 'OPTIONS'];
// o que a vista não toca com nenhum método, nem com um GET: o rasto (a escolha
// e o pseudónimo são da pessoa, e os cookies rd_* são do aparelho de quem é da
// equipa: o GET /api/rasto/escolha cruzava-os e escrevia), o consentimento, e
// o Lab (os tickets de QA, as contas de teste e os modelos), que escrevem
const FORA_DA_LEITURA = /^\/(?:api\/)?(?:rasto|consentimento|teste|qa|modelos)(?:\/|$)/;

/* Se um caminho é de uma parte que a vista não abre (FORA_DA_LEITURA). As
   barras repetidas contam como uma: as rotas encaminham pelos segmentos
   (split('/').filter(Boolean)), e um /api//qa chegava ao Lab.
   Recebe: caminho — o pathname. Devolve: true ou false. */
export function foraDaLeitura(caminho) {
  return FORA_DA_LEITURA.test(String(caminho || '').replace(/\/{2,}/g, '/'));
}

/* O Set-Cookie da sessão de leitura. Com segundos a 0 apaga-o.
   Recebe: token — o token ('' para apagar); segundos — o Max-Age.
   Devolve: a linha Set-Cookie (texto). */
export function cookieDeLeitura(token, segundos) {
  return COOKIE_LEITURA + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=' + Math.max(0, Math.floor(segundos));
}

/* O token de leitura que o pedido traz no cookie, com a forma certa.
   Recebe: request — o pedido.
   Devolve: o token (64 hex) ou null. */
export function tokenDeLeitura(request) {
  const m = /(?:^|;\s*)__Host-gi_leitura=([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('Cookie') || '');
  return m ? m[1] : null;
}

/* O pedido é da vista de leitura (traz o cabeçalho, com qualquer valor)?
   Recebe: request — o pedido.
   Devolve: true/false. */
export function pedidoDeLeitura(request) {
  return request.headers.has(CABECALHO_LEITURA);
}

/* A guarda central de escrita: um pedido com o cabeçalho da leitura que não
   seja GET, HEAD ou OPTIONS é recusado, em qualquer caminho (a API, o
   /consentimento, o /rasto, os anexos), menos o «Sair»; e o rasto, o
   consentimento e o Lab (FORA_DA_LEITURA) nem com um GET. O index.js
   pergunta-a logo a seguir à porta do dev, antes de qualquer rota.
   Recebe: request — o pedido; url — o URL dele.
   Devolve: a Response 403 { error, erro: 'so_leitura' }, ou null. */
export function guardaDeLeitura(request, url) {
  if (!pedidoDeLeitura(request)) return null;
  if (request.method === 'POST' && url.pathname === CAMINHO_SAIR) return null;
  if (foraDaLeitura(url.pathname)) {
    return json({ error: 'Esta parte não abre na vista só de leitura.', erro: 'so_leitura' }, 403);
  }
  if (SO_LER.indexOf(request.method) > -1) return null;
  return json({ error: 'Só leitura: nesta vista não se muda nada.', erro: 'so_leitura' }, 403);
}

/* A sessão de leitura de um pedido com o cabeçalho: o cookie leva à vista,
   o cabeçalho tem de ser o id dela, a vista está aberta, os 30 minutos não
   passaram, a autorização continua em vigor (vistaEmCurso, a cada pedido) e
   a conta existe e não está suspensa. Uma vista que passou o fim fecha-se
   aqui com a hora certa, e a saída fica na auditoria.
   Recebe: env — o ambiente do worker; request — o pedido; agora (opcional) — ms.
   Devolve: promessa da linha de users (id, email, name, sess_epoch,
   terms_version, created_at, email_verified_at) com token null e leitura
   { vistaId, fimAt, quem }, ou de null. */
export async function sessaoDeLeitura(env, request, agora) {
  const id = String(request.headers.get(CABECALHO_LEITURA) || '');
  const token = tokenDeLeitura(request);
  if (!token || !ID_VISTA.test(id)) return null;
  const s = await sessaoDaVista(env, await hashDeLeitura(token));
  if (!s || s.vistaId !== id || s.fimAt != null) return null;
  const t = agora == null ? now() : Number(agora);
  if (t >= s.inicioAt + DURACAO_VISTA_MS) {
    await fecharComRasto(env, s, t, 'a sessão de leitura chegou aos 30 minutos');
    return null;
  }
  if (!(await vistaEmCurso(env, s.vistaId, t))) {
    await fecharComRasto(env, s, t, 'a autorização da pessoa acabou');
    return null;
  }
  const user = await env.DB.prepare(
    'SELECT id, email, name, sess_epoch, terms_version, created_at, email_verified_at FROM users WHERE id = ? AND deleted_at IS NULL AND suspended_at IS NULL'
  ).bind(s.userId).first();
  if (!user) {
    await fecharComRasto(env, s, t, 'a conta deixou de estar ativa');
    return null;
  }
  return { ...user, token: null, leitura: { vistaId: s.vistaId, fimAt: s.inicioAt + DURACAO_VISTA_MS, quem: s.nome } };
}

/* A porta do dev deixa passar quem traz uma sessão de leitura em curso: nas
   páginas e nos ficheiros só com o cookie, e na API só com o cabeçalho certo
   (aí a identidade é só a da leitura). Nunca lança.
   Recebe: env; request; url.
   Devolve: promessa de true/false. */
export async function leituraNaPorta(env, request, url) {
  try {
    const token = tokenDeLeitura(request);
    if (!token) return false;
    const s = await sessaoDaVista(env, await hashDeLeitura(token));
    const t = now();
    if (!s || s.fimAt != null || t >= s.inicioAt + DURACAO_VISTA_MS) return false;
    if (!(await vistaEmCurso(env, s.vistaId, t))) return false;
    if (url.pathname.startsWith('/api/')) return request.headers.get(CABECALHO_LEITURA) === s.vistaId;
    return true;
  } catch (e) {
    return false;
  }
}

/* Fecha uma vista com o fim real e, se fechou, deixa a saída na auditoria.
   Recebe: env; s — a vista ({ vistaId ou id, userId, quem, nome, papel });
   t — o instante em ms; porque — o texto da saída.
   Devolve: promessa de true quando a fechou. */
export async function fecharComRasto(env, s, t, porque) {
  const id = s.vistaId || s.id;
  const r = await fecharVistaNoFim(env, id, t);
  if (!r) return false;
  await auditarSaida(env, Object.assign({}, s, { id, fimAt: r.fimAt }), porque);
  return true;
}

/* A linha conta.ver.sair de uma vista que fechou: em nome de quem a abriu,
   com a conta por alvo, o porquê, o id da vista e a hora do fim.
   Recebe: env; v — { id, userId, quem, nome, papel, fimAt }; porque — o texto.
   Devolve: promessa de true quando ficou escrita. */
export async function auditarSaida(env, v, porque) {
  const fim = v.fimAt == null ? '' : ' · fim ' + new Date(Number(v.fimAt)).toISOString();
  return auditar(env, { discordId: v.quem, nome: v.nome, papeis: [v.papel] }, 'conta.ver.sair', v.userId,
    porque + ' · vista ' + v.id + fim);
}

/* A varredura das vistas cujo fim já passou, fechadas com a hora certa e
   com a saída na auditoria — de uma conta, ou de todas. Primeiro as de
   bilhete por usar (ninguém entrou: fecham quando o bilhete deixou de
   valer), depois as dos 30 minutos e as da autorização acabada. Lança se a
   base falhar: o cron regista-o (index.js, op 'vistas').
   Recebe: env; agora (opcional) — ms; userId (opcional).
   Devolve: promessa do número de vistas fechadas. */
export async function varrerVistas(env, agora, userId) {
  const t = agora == null ? now() : Number(agora);
  const porUsar = await fecharBilhetesPorUsar(env, t, userId);
  for (const v of porUsar) await auditarSaida(env, v, 'o bilhete não chegou a ser usado');
  const fechadas = await fecharVistasVencidas(env, t, userId);
  for (const v of fechadas) {
    await auditarSaida(env, v, v.fimAt >= v.inicioAt + DURACAO_VISTA_MS
      ? 'a sessão de leitura chegou aos 30 minutos' : 'a autorização da pessoa acabou');
  }
  return porUsar.length + fechadas.length;
}

/* A varredura (varrerVistas) antes das listas das vistas: uma falha não
   pode travar a lista. Nunca lança.
   Recebe: env; agora (opcional) — ms; userId (opcional).
   Devolve: promessa do número de vistas fechadas (0 se falhou). */
export async function fecharVencidasComRasto(env, agora, userId) {
  try {
    return await varrerVistas(env, agora, userId);
  } catch (e) {
    return 0;
  }
}

/* As saídas de uma lista de vistas que outro gesto fechou (a pessoa removeu
   ou substituiu a autorização; quem as abriu saiu da equipa ou perdeu o
   cargo). Nunca lança.
   Recebe: env; vistas — [{ id, userId, quem, nome, papel, fimAt? }]; porque; t — ms.
   Devolve: promessa de nada. */
export async function auditarSaidas(env, vistas, porque, t) {
  for (const v of vistas || []) {
    try { await auditarSaida(env, Object.assign({ fimAt: t }, v), porque); } catch (e) { /* a saída já está na vista */ }
  }
}

/* A conta vista deixou de estar ativa (suspensa no back office, ou apagada):
   as vistas dela fecham já, com a saída na auditoria — as vencidas com o fim
   real, as outras agora. Nunca lança.
   Recebe: env; uid — a conta; porque — o texto da saída.
   Devolve: promessa do número de vistas fechadas. */
export async function fecharVistasDaContaComRasto(env, uid, porque) {
  try {
    const t = now();
    const vencidas = await varrerVistas(env, t, uid);
    const fechadas = await fecharVistasDaConta(env, uid, t);
    for (const v of fechadas) await auditarSaida(env, v, porque);
    return vencidas + fechadas.length;
  } catch (e) {
    return 0;
  }
}

/* O papel com que alguém da equipa abre uma vista neste ambiente: master
   quando o tem, senão suporte. Só contam os papéis do ambiente
   (lib/papeis.js:PAPEIS_DO_AMBIENTE): no dev é só o master, mesmo a quem
   tenha também o suporte. É a regra única de abrir e de continuar a ver.
   Recebe: env — o ambiente do worker (ENV_NAME); papeis — a lista de papéis.
   Devolve: 'master', 'suporte' ou null. */
export function papelQueAbre(env, papeis) {
  const ps = Array.isArray(papeis) ? papeis : [papeis];
  const aqui = PAPEIS_DO_AMBIENTE[ambienteDaEquipa(env)];
  return ['master', 'suporte'].find((p) => PAPEIS_QUE_VEEM.indexOf(p) > -1 && ps.indexOf(p) > -1 && (!aqui || aqui.indexOf(p) > -1)) || null;
}

/* Fecha as vistas de quem deixou de ter um papel que as abre neste ambiente
   (pelo Discord, pela base ou pela mudança de cargos no back office), com a
   saída na auditoria. Com o papel, não mexe em nada. Nunca lança.
   Recebe: env; quem — o id de equipa de quem as abriu; papeis — os papéis de
   agora; porque — o texto da saída.
   Devolve: promessa do número de vistas fechadas. */
export async function fecharSeJaNaoAbre(env, quem, papeis, porque) {
  if (papelQueAbre(env, papeis)) return 0;
  return fecharVistasDeQuem(env, quem, porque);
}

/* Fecha agora as vistas abertas por alguém da equipa e deixa a saída de cada
   uma na auditoria: saiu da equipa, perdeu o cargo que as abre, ou a sessão
   de equipa dele fechou. Nunca lança.
   Recebe: env; quem — o id de equipa de quem as abriu (o discordId da
   sessão, lib/equipa-membros.js:idDeEquipa); porque — o texto da saída.
   Devolve: promessa do número de vistas fechadas. */
export async function fecharVistasDeQuem(env, quem, porque) {
  try {
    if (!quem) return 0;
    const fechadas = await fecharVistasDe(env, quem, now());
    await auditarSaidas(env, fechadas, porque);
    return fechadas.length;
  } catch (e) {
    return 0;
  }
}

