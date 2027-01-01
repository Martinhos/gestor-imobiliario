// Autenticação: hash de palavras-passe (PBKDF2 via WebCrypto, com pimenta
// opcional) e sessões em KV.

import { CABECALHO_LEITURA, sessaoDeLeitura } from './lib/sessao-leitura.js';

/* Quanto dura uma sessão sem uso, em segundos: os 30 dias que a app e a
   Política prometem, mais o dia que pode passar entre duas renovações
   (RENOVAR_APOS). Sem ele, quem abrisse a app na véspera de renovar ficava com
   menos de 30 dias. */
export const SESSION_TTL = 60 * 60 * 24 * 31;
// De quanto em quanto tempo uma sessão em uso se renova (em ms): uma escrita no KV por dia e por aparelho, no máximo.
export const RENOVAR_APOS = 86400 * 1000;
/* Quanto dura o cookie da sessão no browser, em segundos: 400 dias, o máximo
   que o Chrome aceita. Quem manda no prazo da sessão é o KV (SESSION_TTL), e o
   cookie não se volta a mandar em cada renovação: uma resposta atrasada punha o
   antigo por cima do de uma entrada acabada de fazer (KAN-590). Só se renova
   quando lhe falta pouco (RENOVAR_COOKIE_APOS, em ms). */
export const COOKIE_TTL = 60 * 60 * 24 * 400;
export const RENOVAR_COOKIE_APOS = 330 * 86400 * 1000;

/* 100 mil iterações é o máximo que o PBKDF2 dos Workers aceita (o valor que
   a documentação da Cloudflare dá para o Web Crypto): acima disso o workerd
   recusa com «Pbkdf2 failed: iteration counts above <máximo> are not
   supported» — src/workerd/api/crypto/pbkdf2.c++ no repositório do workerd;
   a mesma frase, com o máximo como variável, está no binário local
   node_modules/@cloudflare/workerd-windows-64/bin/workerd.exe (1.20260828.1).
   A OWASP pede 600 mil para PBKDF2-HMAC-SHA256; o custo que falta compensa-se
   com a pimenta — com PASS_PEPPER, uma cópia da base (vai para o R2 todos os
   dias) não dá hashes que se ataquem offline sem o segredo do worker. */
const PBKDF2_ITERATIONS = 100000;

const enc = new TextEncoder();

// Bytes (ArrayBuffer ou typed array) para base64, para guardar hash e salt como texto.
// Recebe: buf — os bytes a converter (ArrayBuffer ou typed array).
// Devolve: esses bytes como string em base64.
function toB64(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}

// Inverso de toB64: base64 para Uint8Array.
// Recebe: b64 — string em base64.
// Devolve: os bytes descodificados, num Uint8Array.
function fromB64(b64) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

// O que entra no PBKDF2: a palavra-passe em bytes, ou — com pimenta — o
// HMAC-SHA256(pimenta, palavra-passe), que só quem tem o segredo calcula.
// Recebe: password — a palavra-passe em claro; pimenta (opcional) — o
// segredo PASS_PEPPER.
// Devolve: promessa dos bytes a derivar (Uint8Array).
async function materialDaPalavra(password, pimenta) {
  if (!pimenta) return enc.encode(password);
  const k = await crypto.subtle.importKey('raw', enc.encode(pimenta), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(password)));
}

/* Deriva o hash PBKDF2-SHA256 (PBKDF2_ITERATIONS iterações) da palavra-passe.
   Sem saltB64 gera um salt novo (registo); com ele reusa-o (verificação). Com
   pimenta, o que entra no PBKDF2 é o HMAC da palavra-passe — é a versão 2
   (users.pass_v); sem ela, a versão 1, a de sempre.
   Recebe: password — a palavra-passe em claro; saltB64 (opcional) — o salt
   guardado, em base64, para reusar na verificação; pimenta (opcional) — o
   segredo PASS_PEPPER.
   Devolve: { hash, salt } ambos em base64, prontos a guardar. */
export async function hashPassword(password, saltB64, pimenta) {
  const salt = saltB64 ? fromB64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', await materialDaPalavra(password, pimenta), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return { hash: toB64(bits), salt: toB64(salt) };
}

// Confere a palavra-passe contra o hash guardado, comparando em tempo
// constante para não se poder medir por tempos onde a comparação falhou.
// Recebe: password — a palavra-passe em claro a testar; saltB64 — o salt
// guardado, em base64; expectedHashB64 — o hash guardado, em base64;
// pimenta (opcional) — o segredo PASS_PEPPER, para um hash da versão 2.
// Devolve: promessa de booleano — true se a palavra-passe corresponder.
export async function verifyPassword(password, saltB64, expectedHashB64, pimenta) {
  const esperado = String(expectedHashB64 || '');
  const { hash } = await hashPassword(password, saltB64, pimenta);
  if (hash.length !== esperado.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= hash.charCodeAt(i) ^ esperado.charCodeAt(i);
  return diff === 0;
}

// A palavra-passe nova como fica guardada: com PASS_PEPPER no worker vai com
// pimenta (pass_v 2); sem ele, como sempre (pass_v 1).
// Recebe: env — o ambiente do worker (PASS_PEPPER, opcional); password — a
// palavra-passe em claro.
// Devolve: promessa de { hash, salt, v } para pass_hash, pass_salt e pass_v.
export async function palavraNova(env, password) {
  const pimenta = String((env && env.PASS_PEPPER) || '');
  const { hash, salt } = await hashPassword(password, undefined, pimenta);
  return { hash, salt, v: pimenta ? 2 : 1 };
}

/* Confere a palavra-passe de uma conta: pela versão que a linha diz e, com a
   pimenta configurada, pela outra a seguir. Quem grava uma palavra-passe sem
   saber do pass_v (a ação do back office, as contas de teste) deixa um hash
   da versão 1 numa linha que pode dizer 2 — e essa pessoa não pode ficar à
   porta. Com pimenta, uma palavra-passe errada custa sempre dois PBKDF2, em
   qualquer conta; gastarComoUmaConta faz o mesmo quando o email não existe,
   para o tempo não dizer que contas há. Sem pimenta tenta-se só a versão 1:
   uma linha com um hash da versão 2 não entra até o segredo voltar.
   Recebe: env — o ambiente do worker (PASS_PEPPER, opcional); password — a
   palavra-passe em claro; user — a linha de users (pass_hash, pass_salt, pass_v).
   Devolve: promessa de { ok, refazer } — refazer diz que a linha deve ser
   regravada com palavraNova (fica na versão 2, com a pimenta). */
export async function conferePalavra(env, password, user) {
  const pimenta = String((env && env.PASS_PEPPER) || '');
  if (!user || !user.pass_hash) return { ok: false, refazer: false };
  const v2 = Number(user.pass_v) === 2;
  const provas = !pimenta ? [''] : v2 ? [pimenta, ''] : ['', pimenta];
  for (const p of provas) {
    if (await verifyPassword(password, user.pass_salt, user.pass_hash, p)) {
      return { ok: true, refazer: !!pimenta && !(v2 && p === pimenta) };
    }
  }
  return { ok: false, refazer: false };
}

// O custo de uma palavra-passe errada, para quando o email não existe: sem
// isto, a diferença no tempo de resposta dizia que emails têm conta.
// Recebe: env — o ambiente do worker (PASS_PEPPER, opcional); password — o
// que veio no pedido.
// Devolve: promessa de nada — só gasta o tempo.
export async function gastarComoUmaConta(env, password) {
  const pimenta = String((env && env.PASS_PEPPER) || '');
  await hashPassword(password);
  if (pimenta) await hashPassword(password, undefined, pimenta);
}

/* O token da sessão no corpo de uma resposta: só fora de produção
   (env.ENV_NAME) e só a quem o pede com X-Rendorium-Token: 1 — os fluxos de
   teste que vivem do Bearer. Em produção fica só o cookie HttpOnly: um token
   no corpo acabava no localStorage, onde qualquer script o lê, e o HttpOnly
   deixava de proteger alguma coisa. O Bearer continua a ser aceite
   (tokensDoPedido: o Bearer e, se já não servir, o cookie), para os
   clientes antigos.
   Recebe: env — o ambiente do worker; request — o pedido; token — o token da sessão.
   Devolve: { token } ou {} — para espalhar no JSON da resposta. */
export function tokenNoCorpo(env, request, token) {
  const pede = !!request && request.headers.get('X-Rendorium-Token') === '1';
  return env && env.ENV_NAME && pede ? { token } : {};
}

// O SHA-256 de um texto, em hexadecimal — o que fica na base em vez de um
// token (convites, ligação de partilha, reposição da palavra-passe).
// Recebe: s — o texto (o token em claro).
// Devolve: promessa da string hexadecimal (64 caracteres).
export async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', enc.encode(String(s)));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Token aleatório em hexadecimal (32 bytes por omissão → 64 caracteres, o formato que TOKEN_RE exige).
// Serve às sessões e também aos convites e à ligação de partilha (colaboradores.js).
// Recebe: bytes (opcional) — quantos bytes aleatórios gerar; 32 por omissão.
// Devolve: string hexadecimal com o dobro dos caracteres (64 por omissão).
export function randomToken(bytes = 32) {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Id curto e legível para partilhar com outros utilizadores (sem 0/O/1/I).
// Devolve: string de 8 caracteres, maiúsculas e dígitos desse alfabeto.
export function newUserId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const buf = crypto.getRandomValues(new Uint8Array(8));
  return [...buf].map((b) => alphabet[b % alphabet.length]).join('');
}

// Cria uma sessão em KV (expira ao fim de 30 dias sem uso: o renovarSessao
// volta a dar-lhe os 30 enquanto a app se usa) e devolve o token. O epoch
// gravado é o que permite revogar todas as sessões do utilizador de uma vez.
// Recebe: env — as bindings do worker (KV SESSIONS); userId — o id do dono da
// sessão; epoch (opcional) — o sess_epoch atual do utilizador (0 por omissão);
// agente (opcional) — o browser e o sistema, curtos, para a lista das
// sessões de teste do back office (sessoes-teste.js).
// Os metadados da chave (u, e, t, a: a conta, a época, a hora e o browser)
// deixam essa lista ler as sessões sem abrir cada valor; o c diz quando se
// mandou o cookie que dura COOKIE_TTL (as sessões de antes do KAN-590 não o
// têm: o cookie delas dura 30 dias).
// Devolve: promessa do token da sessão — string de 64 caracteres hexadecimais.
export async function createSession(env, userId, epoch = 0, agente = '') {
  const token = randomToken();
  const t = Date.now();
  const metadata = { u: userId, e: epoch, t, c: t };
  if (agente) metadata.a = String(agente).slice(0, 80);
  await env.SESSIONS.put(`sess:${token}`, JSON.stringify({ userId, epoch }), { expirationTtl: SESSION_TTL, metadata });
  return token;
}

/* Volta a dar o prazo inteiro a uma sessão em uso (KAN-590): no KV e nos
   avisos do telemóvel, que guardam à parte quando a sessão acaba
   (push_aparelhos). Até 2027-01-01 a sessão contava 30 dias do login e
   fechava-se a quem usava a app todos os dias. O api.js chama-a só no GET
   /api/state, que a app pede ao abrir e enquanto está aberta. Renovar nunca
   desfaz um fecho: o valor escrito leva o epoch com que a sessão passou, e uma
   que a pessoa fechou entretanto está em sessoes_fechadas (destroySession), que
   o sessaoDe confere em cada pedido. Nunca lança: se
   o KV recusar a escrita, a sessão fica com o prazo que tinha, e o pedido
   seguinte tenta outra vez.
   Recebe: env — as bindings do worker (KV SESSIONS e D1 DB); request — o
   pedido, para saber se a sessão veio no cookie; me — o utilizador de
   getSessionUser; t (opcional) — o instante em ms.
   Devolve: promessa do valor do Set-Cookie, ou de null quando não há nada a
   mandar, que é quase sempre: só vai quando o cookie está perto de acabar
   (RENOVAR_COOKIE_APOS) ou é de antes de durar 400 dias. */
export async function renovarSessao(env, request, me, t = Date.now()) {
  if (!me || me.leitura || !me.token) return null;
  const meta = me.sessaoMeta || {};
  if (t - (Number(meta.r || meta.t) || 0) < RENOVAR_APOS) return null;
  const epoch = me.sess_epoch || 0;
  const noCookie = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)gi_session=([a-f0-9]{64})/);
  const mandar = !!noCookie && noCookie[1] === me.token && t - (Number(meta.c) || 0) > RENOVAR_COOKIE_APOS;
  try {
    await env.SESSIONS.put(`sess:${me.token}`, JSON.stringify({ userId: me.id, epoch }),
      { expirationTtl: SESSION_TTL, metadata: { ...meta, u: me.id, e: epoch, r: t, ...(mandar ? { c: t } : {}) } });
  } catch (e) {
    return null;
  }
  try {
    await env.DB.prepare('UPDATE push_aparelhos SET sessao_ate = ? WHERE sessao_hash = ?')
      .bind(t + SESSION_TTL * 1000, await sha256hex(me.token)).run();
  } catch (e) {
    console.error('sessão: o prazo dos avisos do telemóvel não acompanhou a renovação');
  }
  return mandar ? sessionCookie(me.token) : null;
}

/* Fecha uma sessão (sair, ou a entrada que troca de conta). Apaga-a do KV e
   deixa-a em sessoes_fechadas: o KV pode demorar a saber noutra região, e um
   pedido que já ia a caminho podia renová-la a seguir (KAN-590). Basta um dos
   dois para ela deixar de valer, e só falha se falharem os dois. Uma sessão que
   o KV diz que não tem não se escreve na base: sem isso, tokens inventados
   enchiam-na. Se ele não responder, escreve-se.
   Recebe: env — as bindings do worker (KV SESSIONS e D1 DB); token — o da
   sessão a fechar (pode vir vazio ou null, ou já ter acabado).
   Devolve: promessa que resolve quando a sessão já não vale. */
export async function destroySession(env, token) {
  if (!token) return;
  const existe = await env.SESSIONS.get(`sess:${token}`).then((v) => !!v, () => true);
  const feitos = await Promise.allSettled([
    existe ? sha256hex(token).then((hash) => env.DB.prepare('INSERT OR REPLACE INTO sessoes_fechadas (hash, ate) VALUES (?, ?)')
      .bind(hash, Date.now() + SESSION_TTL * 1000 + 86400000).run()) : Promise.resolve(),
    env.SESSIONS.delete(`sess:${token}`),
  ]);
  if (existe ? feitos.every((f) => f.status === 'rejected') : feitos[1].status === 'rejected') throw feitos[1].reason;
}

/* Tira de sessoes_fechadas as que já não podem estar no KV (o cron de cada
   dia, index.js).
   Recebe: env; t (opcional) — o instante em ms.
   Devolve: promessa de quantas saíram. */
export async function podarSessoesFechadas(env, t = Date.now()) {
  const r = await env.DB.prepare('DELETE FROM sessoes_fechadas WHERE ate < ?').bind(t).run();
  return Number(r && r.meta && r.meta.changes) || 0;
}

// Valor do Set-Cookie da sessão (HttpOnly, Secure, SameSite=Lax); com
// expire=true devolve a variante que apaga o cookie, para o logout.
// Recebe: token — o token da sessão a pôr no cookie; expire (opcional) —
// true para a variante que apaga o cookie (Max-Age=0).
// Devolve: o valor do cabeçalho Set-Cookie, como string.
export function sessionCookie(token, expire = false) {
  const maxAge = expire ? 0 : COOKIE_TTL;
  return `gi_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

const TOKEN_RE = /^[a-f0-9]{64}$/;

/* O cabeçalho que a app manda em cada pedido da vista só de leitura da
   equipa (KAN-527), com o id da vista: sem ele, o cookie de leitura não conta
   (getSessionUser, lib/sessao-leitura.js). */
export { CABECALHO_LEITURA };

// Extrai o token do pedido: primeiro o cabeçalho Bearer, senão o cookie
// gi_session. Só aceita 64 hexadecimais; tudo o resto devolve null.
// Recebe: request — o Request recebido, de onde se leem os cabeçalhos.
// Devolve: o token (string de 64 hexadecimais) ou null.
export function readSessionToken(request) {
  const auth = request.headers.get('Authorization');
  if (auth && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    return TOKEN_RE.test(t) ? t : null;   // nada de chaves KV arbitrárias
  }
  const cookie = request.headers.get('Cookie') || '';
  const m = cookie.match(/(?:^|;\s*)gi_session=([a-f0-9]{64})/);
  return m ? m[1] : null;
}

// Os tokens que o pedido traz, pela ordem em que se tentam: o do Bearer e
// o do cookie gi_session (sem repetir), cada um com o formato certo. Sair
// fecha-os todos (rotas/auth.js), para não ficar viva no KV a sessão do
// cookie de um aparelho que ainda manda um Bearer antigo.
// Recebe: request — o Request recebido.
// Devolve: array de tokens (0, 1 ou 2).
export function tokensDoPedido(request) {
  const out = [];
  const auth = request.headers.get('Authorization');
  if (auth && auth.startsWith('Bearer ')) {
    const t = auth.slice(7).trim();
    if (TOKEN_RE.test(t)) out.push(t);
  }
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)gi_session=([a-f0-9]{64})/);
  if (m && !out.includes(m[1])) out.push(m[1]);
  return out;
}

/* Resolve o pedido num utilizador autenticado: token → sessão em KV → linha
   em users na D1. Tenta o Bearer e, se esse já não servir, o cookie: um
   aparelho com a versão anterior guarda o token no localStorage e manda-o
   em Bearer, e esse token cai quando a pessoa muda a palavra-passe ou sai
   dos outros aparelhos — a resposta já não traz o novo no corpo
   (tokenNoCorpo), mas o cookie novo chega, e é com ele que continua dentro.
   Recebe: env — as bindings do worker (KV SESSIONS e D1 DB); request — o
   Request recebido, de onde sai o token.
   Devolve: null se nenhum token levar a uma sessão válida (falta um elo, a
   conta está apagada ou suspensa, ou o sess_epoch já rodou — sessões
   revogadas); caso contrário devolve o utilizador (id, email, name,
   sess_epoch, terms_version, created_at, email_verified_at) com o token que
   serviu e os metadados da sessão (sessaoMeta) anexados. */
export async function getSessionUser(env, request) {
  /* A vista só de leitura da equipa (KAN-527, leitura.js): com o cabeçalho
     dela, a sessão é só a do cookie de leitura — nunca o Bearer nem o
     gi_session de quem é da equipa, que pode estar no mesmo browser. E só
     na /api/: fora dela (as páginas, a porta do dev, o /equipa) o cabeçalho
     não é ninguém, e a identidade da conta vista não existe. */
  if (request.headers.has(CABECALHO_LEITURA)) {
    let naApi = false;
    try { naApi = new URL(request.url).pathname.startsWith('/api/'); } catch (e) { naApi = false; }
    return naApi ? sessaoDeLeitura(env, request) : null;
  }
  for (const token of tokensDoPedido(request)) {
    const u = await sessaoDe(env, token);
    if (u) return u;
  }
  return null;
}

// Um token → a sessão em KV → a linha em users.
// Recebe: env — as bindings do worker; token — um token com o formato certo.
// Devolve: promessa do utilizador com o token e os metadados da sessão (os do
// createSession, mais o r de quando se renovou; {} se não os tiver), ou null.
async function sessaoDe(env, token) {
  const { value: raw, metadata } = await env.SESSIONS.getWithMetadata(`sess:${token}`);
  if (!raw) return null;
  // uma entrada estragada no KV é uma sessão inválida, não um 500
  let sessao = null;
  try { sessao = JSON.parse(raw); } catch (e) { return null; }
  const { userId, epoch } = sessao || {};
  if (!userId) return null;
  // contas apagadas ou suspensas, e uma sessão que a pessoa fechou
  // (destroySession), deixam de ter sessão válida, mesmo com o token na mão (suspender também sobe o sess_epoch, mas isto é a rede)
  const user = await env.DB.prepare(
    // created_at e email_verified_at: o portão do email (api.js:portaoDoEmail) e o /api/me leem-nos daqui, sem outra consulta
    `SELECT id, email, name, sess_epoch, terms_version, created_at, email_verified_at FROM users
      WHERE id = ? AND deleted_at IS NULL AND suspended_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM sessoes_fechadas WHERE hash = ?)`
  )
    .bind(userId, await sha256hex(token))
    .first();
  if (!user) return null;
  // sessões de antes da última revogação deixam de valer
  if ((user.sess_epoch || 0) !== (epoch || 0)) return null;
  return { ...user, token, sessaoMeta: metadata || {} };
}

/* ---------------------- o cookie do aparelho (KAN-456) ---------------------- */

/* Um aparelho onde uma conta já entrou guarda o cookie gi_aparelho: passado o
   limite das falhas por conta (rotas/auth.js), a palavra-passe certa só entra
   vinda de um aparelho conhecido, e quem sabe o email de alguém já não o
   deixa à porta no aparelho de sempre. Cada entrada do cookie é
   «<emitido em base 36>.<HMAC-SHA256 em base64url>», com o HMAC de
   «<id da conta>|<emitido>» — sem o id nem o email em claro. A chave do HMAC
   é a PASS_PEPPER passada por um HMAC com o rótulo ROTULO_DO_APARELHO
   (separação de domínio: nada assinado aqui serve para outra coisa). Sem
   PASS_PEPPER não há cookie (nada o assina) e a entrada fica como era. Até
   APARELHO_MAX contas por aparelho (um computador partilhado), a mais
   recente à frente. Só vai nas rotas da entrada (Path=/api/auth). */
export const APARELHO_COOKIE = 'gi_aparelho';
// A validade: um ano, renovada em cada entrada que dá certo (e conferida no servidor, não só no Max-Age).
export const APARELHO_TTL = 365 * 86400;
const APARELHO_MAX = 5;
const ROTULO_DO_APARELHO = 'rendorium/aparelho/v1';
const ENTRADA_RE = /^([0-9a-z]{1,11})\.([A-Za-z0-9_-]{43})$/;

// Bytes para base64url, sem «=» (o cookie do aparelho e o código da ligação do /test, teste.js:cifrarLigacao).
// Recebe: buf — ArrayBuffer ou typed array.
// Devolve: o texto.
export function b64url(buf) {
  return toB64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Inverso de b64url. Lança com um texto que não é base64 (o atob).
// Recebe: s — o texto em base64url.
// Devolve: Uint8Array.
export function deB64url(s) {
  const b = String(s).replace(/-/g, '+').replace(/_/g, '/');
  return fromB64(b + '='.repeat((4 - (b.length % 4)) % 4));
}

/* A chave que assina o cookie do aparelho: HMAC(PASS_PEPPER, rótulo).
   Recebe: env — o ambiente do worker (PASS_PEPPER).
   Devolve: promessa da CryptoKey (HMAC-SHA256, sign e verify), ou de null
   sem PASS_PEPPER. */
async function chaveDoAparelho(env) {
  const pimenta = String((env && env.PASS_PEPPER) || '');
  if (!pimenta) return null;
  const k0 = await crypto.subtle.importKey('raw', enc.encode(pimenta), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const derivada = await crypto.subtle.sign('HMAC', k0, enc.encode(ROTULO_DO_APARELHO));
  return crypto.subtle.importKey('raw', derivada, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

// As entradas do cookie do aparelho que o pedido traz, com o formato certo.
// Recebe: request — o Request.
// Devolve: array de textos (no máximo APARELHO_MAX).
function entradasDoAparelho(request) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)gi_aparelho=([^;]*)/);
  if (!m) return [];
  return m[1].split('~').filter((e) => ENTRADA_RE.test(e)).slice(0, APARELHO_MAX);
}

/* Se uma entrada do cookie é desta conta e ainda vale (a comparação do HMAC
   é a do crypto.subtle.verify, em tempo constante).
   Recebe: chave — a de chaveDoAparelho; userId — a conta; entrada — o texto;
   agora — ms de época.
   Devolve: promessa de booleano. */
async function entradaVale(chave, userId, entrada, agora) {
  const m = ENTRADA_RE.exec(entrada);
  if (!m) return false;
  const emitido = parseInt(m[1], 36);
  if (!(emitido > 0) || emitido + APARELHO_TTL * 1000 < agora || emitido > agora + 60000) return false;
  try {
    return await crypto.subtle.verify('HMAC', chave, deB64url(m[2]), enc.encode(String(userId) + '|' + m[1]));
  } catch (e) {
    return false;
  }
}

/* Se o pedido vem de um aparelho onde esta conta já entrou: alguma entrada
   do cookie gi_aparelho é dela e ainda vale. Confere todas, mesmo depois de
   achar uma (o tempo não diz qual era). Nunca lança.
   Recebe: env — o ambiente do worker (PASS_PEPPER); request — o pedido;
   userId — a conta ('' para nenhuma: dá false com o mesmo trabalho).
   Devolve: promessa de booleano (false sem PASS_PEPPER). */
export async function aparelhoConhecido(env, request, userId) {
  try {
    const chave = await chaveDoAparelho(env);
    if (!chave) return false;
    const agora = Date.now();
    let sim = false;
    for (const e of entradasDoAparelho(request)) if (await entradaVale(chave, userId, e, agora)) sim = true;
    return sim && !!userId;
  } catch (e) {
    return false;
  }
}

/* O Set-Cookie do aparelho para uma entrada que deu certo: a entrada desta
   conta à frente, emitida agora, e as das outras contas que o aparelho já
   trazia e ainda valem, até APARELHO_MAX. Nunca lança.
   Recebe: env — o ambiente do worker (PASS_PEPPER); request — o pedido (o
   cookie que já lá estava); userId — a conta que entrou; agora (opcional) —
   o instante de emissão, em ms (Date.now() por omissão).
   Devolve: promessa do valor do cabeçalho Set-Cookie, ou de null sem
   PASS_PEPPER. */
export async function cookieDoAparelho(env, request, userId, agora) {
  try {
    const chave = await chaveDoAparelho(env);
    if (!chave) return null;
    const t = agora == null ? Date.now() : agora;
    const emitido = t.toString(36);
    const mac = await crypto.subtle.sign('HMAC', chave, enc.encode(String(userId) + '|' + emitido));
    const lista = [emitido + '.' + b64url(mac)];
    const hoje = Date.now();
    for (const e of entradasDoAparelho(request)) {
      if (lista.length >= APARELHO_MAX) break;
      const m = ENTRADA_RE.exec(e);
      const ainda = m && parseInt(m[1], 36) + APARELHO_TTL * 1000 >= hoje;
      if (ainda && !(await entradaVale(chave, userId, e, hoje))) lista.push(e);
    }
    return `${APARELHO_COOKIE}=${lista.join('~')}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=${APARELHO_TTL}`;
  } catch (e) {
    return null;
  }
}

/* Junta o cookie do aparelho a uma resposta de uma entrada que deu certo
   (a resposta já leva o cookie da sessão: ficam dois Set-Cookie).
   Recebe: env — o ambiente do worker; request — o pedido; userId — a conta
   que entrou; resposta — a Response.
   Devolve: promessa da mesma Response, com o cookie quando há PASS_PEPPER. */
export async function comAparelho(env, request, userId, resposta) {
  const c = await cookieDoAparelho(env, request, userId);
  if (c) resposta.headers.append('Set-Cookie', c);
  return resposta;
}
