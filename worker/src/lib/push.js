// As notificações no telemóvel, pelo Firebase Cloud Messaging (KAN-527-6). O
// canal é geral: qualquer funcionalidade manda um aviso a uma conta com
// notificar(env, ctx, userId, { tipo, ligacao }), e ele chega a todos os
// aparelhos com a APK onde a conta tem sessão e disse que quer os avisos. O
// título e o texto são fixos, por tipo, no AVISOS daqui: um aviso novo passa
// por este ficheiro e pelo teste dele, e um tipo que não está lá não se manda.
// O primeiro é o pedido da equipa para ver a conta (KAN-528); a decisão do
// Martinho, de 2026-12-17, é que os próximos venham por aqui também.
//
// O servidor fala com a API HTTP v1 do FCM sem dependências: assina um JWT
// RS256 com a chave da conta de serviço (o segredo FCM_CONTA_DE_SERVICO, o
// JSON que a consola da Firebase dá; o projeto sai do project_id dele), troca-o
// por um token de acesso na Google (dura 1 hora e fica guardado na memória do
// worker até faltarem 5 minutos) e manda cada mensagem ao FID do aparelho (o
// campo fid: o token antigo do FCM está descontinuado). Sem o segredo, nada se
// manda e nada falha: a app funciona igual, sem notificações.
//
// As mensagens são só de dados (data), e é a APK que as mostra
// (android/.../PushServico.java): assim o canal, o ícone e a ligação são
// sempre os dela, com a app aberta ou fechada. Uma notificação leva um aviso
// curto e uma ligação dentro da app, nunca dados dos imóveis, dos contratos ou
// das pessoas: passa pela Google (a Política, pontos 3 e 5). Leva também o
// início do hash da sessão que registou o aparelho (s): a APK só a mostra se
// for o da sessão que tem agora, e senão larga o registo (Push.java).
//
// Os aparelhos vivem na tabela push_aparelhos (migração 0045): um aparelho é
// de uma conta só, e sai quando a sessão que o registou acaba (sair, 30 dias
// sem usar a app, terminar as sessões nos outros aparelhos, mudar a palavra-passe),
// quando o FCM diz que já não existe (404 com UNREGISTERED) e com a conta.
//
// Cada notificação fica primeiro registada para o sino da app
// (registarNotificacao, KAN-381; quem a lê é o lib/notificacoes.js), em todas
// as contas: com ou sem a APK, com ou sem o sim da pessoa, e também sem o
// segredo.

import { now } from './http.js';

// O FID (Firebase Installation ID): 22 carateres base64url, o primeiro de c a
// f (os 4 primeiros bits são 0111). A APK confere o mesmo (Push.java:eFid).
export const FID_RE = /^[cdef][A-Za-z0-9_-]{21}$/;
// Os ambientes da APK, um por flavor (android/app/build.gradle).
export const AMBIENTES = ['producao', 'dev'];
// Quantos aparelhos uma conta tem no máximo; o mais antigo sai quando entra outro.
export const MAX_APARELHOS = 10;
// O âmbito que a conta de serviço pede, e onde se troca o JWT pelo token de acesso.
const AMBITO = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
/* O endereço do envio da API HTTP v1, com o projeto da conta de serviço.
   Recebe: projeto — o project_id.
   Devolve: o endereço (texto). */
const ENVIO_URL = (projeto) => 'https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(projeto) + '/messages:send';
// Os avisos que se mandam, com o título e o texto fixos: nunca o texto de
// uma pessoa (o assunto de um pedido, um nome, um valor), que passava pela
// Google e aparecia no ecrã. Um tipo novo entra aqui, com o teste dele.
export const AVISOS = Object.freeze({
  'equipa.pedir': Object.freeze({ titulo: 'A equipa pede para ver a tua conta', texto: 'Num pedido de ajuda teu. Lê o motivo e autoriza ou recusa na app.' }),
});
// O teto da ligação (passa pela Google, e a APK confere-a outra vez).
const MAX_LIGACAO = 300;
// Quantos aparelhos de sessões já acabadas saem em cada registo, de todas as contas.
const LIMPEZA_POR_REGISTO = 50;
// Quanto tempo o FCM guarda a mensagem para um aparelho desligado: um dia.
const TTL = '86400s';

const enc = new TextEncoder();

/* É um FID com a forma certa?
   Recebe: v — o valor.
   Devolve: true ou false. */
export function eFid(v) {
  return typeof v === 'string' && FID_RE.test(v);
}

/* O SHA-256 de um texto, em hexadecimal (o que se guarda da sessão).
   Recebe: texto.
   Devolve: promessa do texto com 64 hexadecimais. */
export async function sha256hex(texto) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(String(texto)));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* Bytes (ou texto) em base64url, sem «=».
   Recebe: v — Uint8Array, ArrayBuffer ou texto.
   Devolve: o texto. */
function b64url(v) {
  const bytes = typeof v === 'string' ? enc.encode(v) : new Uint8Array(v);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Já se disse no registo que o segredo não é JSON: diz-se uma vez por worker,
// não a cada aviso.
let avisadoJsonInvalido = false;

/* A conta de serviço do segredo FCM_CONTA_DE_SERVICO, com o que o envio usa.
   Um segredo em falta, que não é JSON ou a que falta um campo dá null: nada
   se manda. O JSON estragado (por exemplo, colado só até à primeira linha)
   fica no registo uma vez, sem o valor.
   Recebe: env — o ambiente do worker.
   Devolve: { email, chavePem, kid, projeto } ou null. */
export function contaDeServico(env) {
  const bruto = env && env.FCM_CONTA_DE_SERVICO;
  if (!bruto || typeof bruto !== 'string') return null;
  let j = null;
  try { j = JSON.parse(bruto); } catch (e) {
    if (!avisadoJsonInvalido) { avisadoJsonInvalido = true; console.error('FCM_CONTA_DE_SERVICO não é um JSON válido'); }
    return null;
  }
  if (!j || typeof j !== 'object') return null;
  const email = typeof j.client_email === 'string' ? j.client_email : '';
  const chavePem = typeof j.private_key === 'string' ? j.private_key : '';
  const projeto = typeof j.project_id === 'string' ? j.project_id : '';
  if (!email || !projeto || chavePem.indexOf('PRIVATE KEY') < 0) return null;
  return { email, chavePem, kid: typeof j.private_key_id === 'string' ? j.private_key_id : '', projeto };
}

// O token de acesso guardado e a chave importada, por conta de serviço (o
// email e o kid): vivem na memória do worker, que se reaproveita entre pedidos.
let acesso = { chave: '', token: '', ate: 0 };
let chaveImportada = { chave: '', key: null };

/* Esquece o token de acesso guardado (um 401 do FCM: foi revogado ou a chave
   mudou), para o envio seguinte pedir outro.
   Devolve: nada. */
export function esquecerAcesso() {
  acesso = { chave: '', token: '', ate: 0 };
}

/* A chave privada da conta de serviço, importada para assinar (RS256). A PEM
   é PKCS#8 («BEGIN PRIVATE KEY»), como a consola a dá.
   Recebe: conta — a de contaDeServico.
   Devolve: promessa da CryptoKey. */
async function chaveDe(conta) {
  const id = conta.email + '|' + conta.kid + '|' + conta.chavePem.length;
  if (chaveImportada.chave === id && chaveImportada.key) return chaveImportada.key;
  const b64 = conta.chavePem.replace(/-----[A-Z ]+-----/g, '').replace(/\\n/g, '').replace(/\s+/g, '');
  const bin = atob(b64);
  const der = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) der[i] = bin.charCodeAt(i);
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  chaveImportada = { chave: id, key };
  return key;
}

/* O JWT que se troca pelo token de acesso: o cabeçalho RS256 (com o kid da
   chave), e as afirmações iss, scope, aud, iat e exp (1 hora, o máximo que a
   Google aceita).
   Recebe: conta — a de contaDeServico; t — o instante em ms.
   Devolve: promessa do JWT assinado (texto). */
export async function assinarJwt(conta, t) {
  const iat = Math.floor(t / 1000);
  const cab = { alg: 'RS256', typ: 'JWT' };
  if (conta.kid) cab.kid = conta.kid;
  const corpo = { iss: conta.email, scope: AMBITO, aud: TOKEN_URL, iat, exp: iat + 3600 };
  const aAssinar = b64url(JSON.stringify(cab)) + '.' + b64url(JSON.stringify(corpo));
  const assinatura = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await chaveDe(conta), enc.encode(aAssinar));
  return aAssinar + '.' + b64url(assinatura);
}

/* O token de acesso ao FCM: o guardado, se ainda faltam mais de 5 minutos
   para acabar; senão, um novo, pedido à Google com o JWT.
   Recebe: conta — a de contaDeServico; t — o instante em ms.
   Devolve: promessa do token (texto), ou de null quando a Google o recusa. */
async function tokenDeAcesso(conta, t) {
  const chave = conta.email + '|' + conta.kid;
  if (acesso.chave === chave && acesso.token && acesso.ate > t) return acesso.token;
  const jwt = await assinarJwt(conta, t);
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + encodeURIComponent(jwt),
  });
  let j = null;
  try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok) {
    console.error('FCM: a Google recusou a conta de serviço (HTTP ' + r.status + codigoDoErro(j) + ')');
    return null;
  }
  if (!j || typeof j.access_token !== 'string' || !j.access_token) return null;
  const dura = Math.max(60, Number(j.expires_in) || 3600);
  acesso = { chave, token: j.access_token, ate: t + (dura - 300) * 1000 };
  return j.access_token;
}

/* O que a notificação leva: o título e o texto fixos do tipo (AVISOS), e a
   ligação só como um caminho dentro da app («/…», nunca «//» nem outro
   endereço: a APK confere outra vez, Push.java:enderecoDaLigacao).
   Recebe: m — { tipo, ligacao }.
   Devolve: { tipo, titulo, texto, ligacao } (textos), ou null com um tipo
   que não está no AVISOS. */
export function mensagemLimpa(m) {
  const o = m && typeof m === 'object' ? m : {};
  const tipo = typeof o.tipo === 'string' ? o.tipo : '';
  if (!Object.prototype.hasOwnProperty.call(AVISOS, tipo)) return null;
  let ligacao = String(o.ligacao == null ? '' : o.ligacao).trim();
  if (!/^\/(?![/\\])[^\s\\]*$/.test(ligacao) || ligacao.length > MAX_LIGACAO) ligacao = '/';
  return { tipo, titulo: AVISOS[tipo].titulo, texto: AVISOS[tipo].texto, ligacao };
}

/* O início do hash da sessão que vai na mensagem (o campo s): a APK compara-o
   com o da sessão que tem (Push.java:daSessao).
   Recebe: sessaoHash — o SHA-256 da sessão, em hexadecimal.
   Devolve: os primeiros 16 hexadecimais (texto). */
export function prefixoDaSessao(sessaoHash) {
  return String(sessaoHash || '').slice(0, 16);
}

/* O corpo do envio a um aparelho: só dados, com prioridade alta (a APK
   mostra-a logo) e guardada um dia para um aparelho desligado.
   Recebe: fid; msg — a de mensagemLimpa; sessaoHash — o da sessão que
   registou o aparelho.
   Devolve: o objeto, para JSON. */
export function corpoDoEnvio(fid, msg, sessaoHash) {
  return {
    message: {
      fid,
      data: { tipo: msg.tipo, titulo: msg.titulo, texto: msg.texto, ligacao: msg.ligacao, s: prefixoDaSessao(sessaoHash) },
      android: { priority: 'HIGH', ttl: TTL },
    },
  };
}

/* O FCM disse que o aparelho já não existe? Só o 404 com o código
   UNREGISTERED (a app foi desinstalada, ou largou o registo): um 404 sem ele
   (um projeto errado no segredo) ou um 400 não apagam o aparelho.
   Recebe: status; j — o corpo da resposta (ou null).
   Devolve: true ou false. */
export function aparelhoAcabou(status, j) {
  const e = j && j.error;
  if (status !== 404 || !e) return false;
  if (e.errorCode === 'UNREGISTERED') return true;
  return Array.isArray(e.details) && e.details.some((d) => d && d.errorCode === 'UNREGISTERED');
}

/* O código de erro da Google numa resposta, para o registo: só um código de
   letras (o status, o errorCode dos detalhes, ou o error do OAuth), nunca a
   mensagem nem o corpo.
   Recebe: j — o corpo da resposta (ou null).
   Devolve: ', CODIGO', ou '' sem código. */
export function codigoDoErro(j) {
  const e = j && j.error;
  const cands = [];
  if (typeof e === 'string') cands.push(e);
  if (e && typeof e === 'object') {
    if (Array.isArray(e.details)) for (const d of e.details) if (d && d.errorCode) cands.push(d.errorCode);
    cands.push(e.errorCode, e.status);
  }
  const c = cands.find((v) => typeof v === 'string' && /^[A-Za-z_]{1,40}$/.test(v));
  return c ? ', ' + c : '';
}

/* Tira os aparelhos de sessões que já acabaram ou que a conta fechou (terminou
   as sessões nos outros aparelhos, ou mudou a palavra-passe), de todas as
   contas: o aparelhosDe só o faz quando há um aviso para mandar. É o cron de
   cada dia (index.js) que a chama.
   Recebe: env; t (opcional) — o instante em ms.
   Devolve: promessa de quantos saíram. */
export async function podarAparelhos(env, t = Date.now()) {
  const r = await env.DB.prepare(
    `DELETE FROM push_aparelhos WHERE sessao_ate < ?1 OR sess_epoch <> COALESCE(
       (SELECT sess_epoch FROM users WHERE id = push_aparelhos.user_id AND deleted_at IS NULL AND suspended_at IS NULL), -1)`
  ).bind(t).run();
  return Number(r && r.meta && r.meta.changes) || 0;
}

/* Os aparelhos de uma conta que ainda contam: antes de os ler, saem os da
   sessão que já acabou e os de uma época de sessões que já não é a da conta
   (terminou as sessões nos outros aparelhos, ou mudou a palavra-passe), e os
   todos de uma conta apagada ou suspensa.
   Recebe: env; userId; t — o instante em ms.
   Devolve: promessa da lista de { fid, sessao_hash }. */
async function aparelhosDe(env, userId, t) {
  await env.DB.prepare(
    `DELETE FROM push_aparelhos WHERE user_id = ?1 AND (sessao_ate < ?2 OR sess_epoch <> COALESCE(
       (SELECT sess_epoch FROM users WHERE id = ?1 AND deleted_at IS NULL AND suspended_at IS NULL), -1))`
  ).bind(userId, t).run();
  const r = await env.DB.prepare('SELECT fid, sessao_hash FROM push_aparelhos WHERE user_id = ? ORDER BY visto_at DESC LIMIT ?')
    .bind(userId, MAX_APARELHOS).all();
  return (r.results || []).map((l) => ({ fid: l.fid, sessao_hash: l.sessao_hash }));
}

/* Manda uma mensagem a um aparelho e trata da resposta: um envio certo apaga
   a falha anterior; um aparelho que já não existe sai; outra falha fica na
   falha_at (um 401 esquece o token de acesso, para o próximo envio pedir outro).
   No registo fica só o código HTTP e o da Google, nunca o corpo.
   Recebe: env; conta; token — o de acesso; ap — { fid, sessao_hash }; msg; t.
   Devolve: promessa de true (enviada) ou false (falhada). */
async function enviarUm(env, conta, token, ap, msg, t) {
  const fid = ap.fid;
  let r = null;
  try {
    r = await fetch(ENVIO_URL(conta.projeto), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(corpoDoEnvio(fid, msg, ap.sessao_hash)),
    });
  } catch (e) {
    r = null;
  }
  if (r && r.ok) {
    await env.DB.prepare('UPDATE push_aparelhos SET falha_at = NULL WHERE fid = ? AND falha_at IS NOT NULL').bind(fid).run();
    return true;
  }
  let j = null;
  if (r) { try { j = await r.json(); } catch (e) { j = null; } }
  if (r && aparelhoAcabou(r.status, j)) {
    await env.DB.prepare('DELETE FROM push_aparelhos WHERE fid = ?').bind(fid).run();
    return false;
  }
  console.error('FCM: envio falhou (' + (r ? 'HTTP ' + r.status + codigoDoErro(j) : 'sem resposta') + ')');
  if (r && r.status === 401) esquecerAcesso();
  await env.DB.prepare('UPDATE push_aparelhos SET falha_at = ? WHERE fid = ?').bind(t, fid).run();
  return false;
}

/* O envio a todos os aparelhos da conta, por notificar. Nunca lança.
   Recebe: env; userId; m — a mensagem.
   Devolve: promessa de { enviadas, falhadas }. */
async function enviarATodos(env, userId, m) {
  const out = { enviadas: 0, falhadas: 0 };
  let aps = [];
  try {
    const conta = contaDeServico(env);
    const msg = mensagemLimpa(m);
    if (!conta || !msg || !userId || !env.DB) return out;
    const t = now();
    aps = await aparelhosDe(env, String(userId), t);
    if (!aps.length) return out;
    const token = await tokenDeAcesso(conta, t);
    if (!token) { out.falhadas = aps.length; return out; }
    for (const ap of aps) {
      if (await enviarUm(env, conta, token, ap, msg, t)) out.enviadas++;
      else out.falhadas++;
    }
  } catch (e) {
    // um aviso que não sai nunca deita abaixo quem o mandou: os que faltavam
    // contam como falhados; no registo, só o nome do erro (uma chave estragada
    // dá DataError), nunca a mensagem
    console.error('FCM: envio falhou (' + String((e && e.name) || 'Error').slice(0, 40) + ')');
    out.falhadas = Math.max(0, aps.length - out.enviadas);
  }
  return out;
}

/* Regista no sino uma notificação do telemóvel, antes de ela sair e saia ou
   não: guarda o tipo e a ligação, nunca o assunto nem o motivo. A mesma
   ligação outra vez é a mesma linha, com a hora nova. Nunca lança.
   Recebe: env; userId — a conta; msg — a da mensagemLimpa; t
   (opcional) — a hora em ms.
   Devolve: promessa de true quando ficou registada. */
async function registarNotificacao(env, userId, msg, t = now()) {
  if (!env || !env.DB || !userId || !msg) return false;
  try {
    const onde = 'u:' + userId;
    await env.DB.prepare(
      `INSERT INTO notificacoes (id, onde, tipo, ligacao, created_at)
       SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM users WHERE id = ?6 AND deleted_at IS NULL)
       ON CONFLICT (id) DO UPDATE SET created_at = excluded.created_at`
    ).bind([onde, msg.tipo, msg.ligacao].join('|'), onde, msg.tipo, msg.ligacao, t, String(userId)).run();
    return true;
  } catch (e) {
    console.error('sino: o registo da notificação falhou (' + String((e && e.name) || 'Error').slice(0, 40) + ')');
    return false;
  }
}

/* Regista uma notificação no sino da conta (KAN-381) e depois manda-a a todos
   os aparelhos dela (a APK, com sessão). Nunca lança; sem o segredo
   FCM_CONTA_DE_SERVICO só regista. Com ctx, corre em ctx.waitUntil: quem
   chama pode responder já, e o resto acaba depois; sem ctx, quem chama espera
   pela promessa. Um tipo que não está no AVISOS não regista nem manda nada.
   Recebe: env; ctx (ou null); userId — a conta; { tipo, ligacao } — o tipo
   do aviso (ex.: 'equipa.pedir', com o título e o texto do AVISOS) e o
   caminho dentro da app que a notificação abre (ex.: '/?pedido=<id>').
   Devolve: promessa de { enviadas, falhadas }. */
export function notificar(env, ctx, userId, mensagem) {
  const p = registarNotificacao(env, userId, mensagemLimpa(mensagem)).then(() => enviarATodos(env, userId, mensagem));
  if (ctx && typeof ctx.waitUntil === 'function') {
    try { ctx.waitUntil(p); } catch (e) { /* sem waitUntil, a promessa corre na mesma */ }
  }
  return p;
}

/* Regista o aparelho da sessão: um FID novo entra, o mesmo FID de outra conta
   muda de dono (o aparelho é de quem tem a sessão nele agora), e o da mesma
   conta renova a sessão e a hora. No mesmo lote saem até LIMPEZA_POR_REGISTO
   aparelhos de sessões já acabadas, de todas as contas (pelo índice do
   sessao_ate, sem percorrer a tabela), e o mais antigo desta quando passa de
   MAX_APARELHOS. Os de uma época de sessões que já não é a da conta nunca
   recebem nada (aparelhosDe apaga-os antes de mandar) e saem, o mais tardar,
   quando a sessão deles acaba.
   Recebe: env; me — o utilizador da sessão (id, sess_epoch, token); fid;
   ambiente; sessaoAte — quando a sessão acaba (ms); t — o instante em ms.
   Devolve: promessa de nada. */
export async function registarAparelho(env, me, fid, ambiente, sessaoAte, t) {
  const sessaoHash = await sha256hex(me.token || '');
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO push_aparelhos (fid, user_id, plataforma, ambiente, sessao_hash, sess_epoch, sessao_ate, visto_at, falha_at)
       VALUES (?1, ?2, 'android', ?3, ?4, ?5, ?6, ?7, NULL)
       ON CONFLICT (fid) DO UPDATE SET user_id = excluded.user_id, plataforma = excluded.plataforma,
         ambiente = excluded.ambiente, sessao_hash = excluded.sessao_hash, sess_epoch = excluded.sess_epoch,
         sessao_ate = excluded.sessao_ate, visto_at = excluded.visto_at, falha_at = NULL`
    ).bind(fid, me.id, ambiente, sessaoHash, Number(me.sess_epoch) || 0, sessaoAte, t),
    env.DB.prepare(
      'DELETE FROM push_aparelhos WHERE fid IN (SELECT fid FROM push_aparelhos WHERE sessao_ate < ?1 LIMIT ?2)'
    ).bind(t, LIMPEZA_POR_REGISTO),
    env.DB.prepare(
      `DELETE FROM push_aparelhos WHERE user_id = ?1 AND fid NOT IN
         (SELECT fid FROM push_aparelhos WHERE user_id = ?1 ORDER BY visto_at DESC LIMIT ?2)`
    ).bind(me.id, MAX_APARELHOS),
  ]);
}

/* Larga um aparelho da conta (o DELETE da rota): só o dela.
   Recebe: env; uid; fid.
   Devolve: promessa de true quando saiu, false quando não era dela. */
export async function largarAparelho(env, uid, fid) {
  const r = await env.DB.prepare('DELETE FROM push_aparelhos WHERE fid = ? AND user_id = ?').bind(fid, uid).run();
  return Number(r && r.meta && r.meta.changes) > 0;
}

/* Sair da sessão larga os aparelhos que ela registou (o api.js chama-o no
   POST /api/auth/logout, com os tokens do pedido): a conta seguinte que entrar
   no mesmo telemóvel não recebe as notificações desta. Nunca lança.
   Recebe: env; tokens — os tokens de sessão do pedido.
   Devolve: promessa do número de aparelhos largados. */
export async function largarAparelhosDaSessao(env, tokens) {
  let n = 0;
  try {
    for (const tk of tokens || []) {
      if (!tk) continue;
      const r = await env.DB.prepare('DELETE FROM push_aparelhos WHERE sessao_hash = ?').bind(await sha256hex(tk)).run();
      n += Number(r && r.meta && r.meta.changes) || 0;
    }
  } catch (e) {
    // sem a tabela (uma base por migrar) ou a base em baixo: sair continua,
    // e a falha fica à vista (sem o erro, que pode levar dados)
    console.error('push: largar no sair falhou');
  }
  return n;
}

/* O que sai com a conta, para o lote de lib/acesso.js:purgarConta (tudo ou
   nada com o resto): os aparelhos dela.
   Recebe: env; uid — o id da conta a apagar.
   Devolve: a lista de statements preparados. */
export function apagarAparelhosDaConta(env, uid) {
  return [env.DB.prepare('DELETE FROM push_aparelhos WHERE user_id = ?').bind(uid)];
}
