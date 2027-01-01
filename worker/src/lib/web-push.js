/* O Web Push, só com o WebCrypto (KAN-513)
   ----------------------------------------
   Um aviso para um browser vai por um serviço de push que não é nosso (o da
   Google, o da Mozilla, o da Apple ou o da Microsoft). Três normas:
   · RFC 8291 e RFC 8188: o texto vai cifrado com as chaves do browser
     (aes128gcm), e o serviço não o lê (cifrar);
   · RFC 8292 (VAPID): cada envio leva um JWT assinado com a nossa chave, que
     é a que o browser aceitou ao ligar os avisos (autorizacaoVapid);
   · RFC 8030: o POST em si, com o tempo que o serviço guarda o aviso (enviarPush).

   O par de chaves vive no segredo VAPID_CHAVES, «<pública>.<privada>», as duas
   em base64url; faz-se com o scripts/gerar-vapid.mjs. Sem ele não sai nenhum
   push. Trocá-lo obriga cada aparelho a ligar os avisos outra vez, o que o
   back office faz sozinho quando a pessoa lá volta (equipa-avisos.js).

   O endereço de cada aparelho vem do browser de quem está na equipa, e é o
   worker que lhe faz o pedido: só se aceitam os serviços de push conhecidos
   (enderecoDePush), ao guardar e outra vez ao enviar. */

// a quem o serviço de push escreve se os nossos envios lhe derem problemas (RFC 8292, 2.1)
const CONTACTO = 'mailto:support@rendorium.com';
// quanto vale o JWT: a norma deixa até 24 horas
const JWT_DURA = 12 * 3600;
// quanto tempo o serviço guarda o aviso para um aparelho desligado: um dia
const TTL = 86400;
// quanto se espera por um serviço de push
const PRAZO_MS = 5000;
// o tamanho do registo cifrado (RFC 8188): vai um só, e o aviso é muito menor
const REGISTO = 4096;
const ENDERECO_MAX = 1000;

// os serviços de push dos browsers: o nome exato, ou o fim do nome quando cada aparelho tem o seu
const SERVICOS = ['fcm.googleapis.com'];
const FAMILIAS = ['.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com'];

const enc = new TextEncoder();

/* Bytes em base64url, sem «=».
   Recebe: v — Uint8Array ou ArrayBuffer.
   Devolve: o texto. */
export function paraB64(v) {
  return btoa(String.fromCharCode(...new Uint8Array(v))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/* Base64url (ou base64) em bytes.
   Recebe: t — o texto.
   Devolve: Uint8Array, ou null quando não é base64. */
export function deB64(t) {
  if (typeof t !== 'string' || !/^[A-Za-z0-9_+/-]+=*$/.test(t)) return null;
  try {
    return Uint8Array.from(atob(t.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  } catch (e) {
    return null;
  }
}

/* Vários pedaços de bytes num só.
   Recebe: partes — Uint8Array ou ArrayBuffer.
   Devolve: Uint8Array. */
function juntar(...partes) {
  const listas = partes.map((p) => new Uint8Array(p));
  const out = new Uint8Array(listas.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of listas) { out.set(p, i); i += p.length; }
  return out;
}

// uma chave pública P-256 por comprimir: 65 bytes, o primeiro é 4. Recebe: b — os bytes, ou null. Devolve: booleano.
const ePonto = (b) => !!b && b.length === 65 && b[0] === 4;

/* O par VAPID deste ambiente. Um segredo com outra forma vale como nenhum.
   Recebe: env — o ambiente do worker (VAPID_CHAVES).
   Devolve: { publica, privada } em base64url, ou null. */
export function chavesVapid(env) {
  const [publica, privada, mais] = String((env && env.VAPID_CHAVES) || '').trim().split('.');
  const d = deB64(privada);
  return mais === undefined && ePonto(deB64(publica)) && d && d.length === 32 ? { publica, privada } : null;
}

/* O endereço de um aparelho, só se é de um serviço de push conhecido: https,
   sem porta, sem credenciais, e de um nome da lista.
   Recebe: v — o que o browser mandou.
   Devolve: o endereço (texto), ou null. */
export function enderecoDePush(v) {
  if (typeof v !== 'string' || v.length > ENDERECO_MAX) return null;
  let u;
  try { u = new URL(v); } catch (e) { return null; }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return null;
  return SERVICOS.includes(u.hostname) || FAMILIAS.some((f) => u.hostname.endsWith(f)) ? u.href : null;
}

/* A subscrição que o browser dá (PushSubscription.toJSON), conferida: o
   endereço, a chave pública (um ponto da curva) e o segredo de 16 bytes.
   Recebe: v — { endpoint, keys: { p256dh, auth } }.
   Devolve: promessa de { endereco, p256dh, auth }, ou de null. */
export async function subscricaoLimpa(v) {
  const k = (v && v.keys) || {}, endereco = enderecoDePush(v && v.endpoint);
  const ponto = deB64(k.p256dh), auth = deB64(k.auth);
  if (!endereco || !ePonto(ponto) || !auth || auth.length !== 16) return null;
  try { await importarPublica(ponto); } catch (e) { return null; }
  return { endereco, p256dh: paraB64(ponto), auth: paraB64(auth) };
}

/* Uma chave pública P-256 para o acordo de chaves.
   Recebe: ponto — os 65 bytes.
   Devolve: promessa da CryptoKey; rejeita quando o ponto não é da curva. */
function importarPublica(ponto) {
  return crypto.subtle.importKey('raw', ponto, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
}

/* HKDF-SHA-256 (RFC 5869).
   Recebe: sal; material — o segredo; info; n — quantos bytes se querem.
   Devolve: promessa de um ArrayBuffer. */
async function hkdf(sal, material, info, n) {
  const k = await crypto.subtle.importKey('raw', material, 'HKDF', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, k, n * 8);
}

/* Cifra um texto para um aparelho (RFC 8291): só o browser dele o lê. Cada
   envio leva um par de chaves e um sal novos.
   Recebe: texto; ap — { p256dh, auth }; fixos (opcional) — { par (o
   CryptoKeyPair de quem envia), sal (16 bytes) }, para os vetores da norma.
   Devolve: promessa do corpo do pedido (Uint8Array): o cabeçalho com o sal e a
   chave pública de quem envia, e o registo cifrado. */
export async function cifrar(texto, ap, fixos) {
  const dele = deB64(ap.p256dh);
  const par = (fixos && fixos.par) || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const sal = (fixos && fixos.sal) || crypto.getRandomValues(new Uint8Array(16));
  const minha = await crypto.subtle.exportKey('raw', par.publicKey);
  const comum = await crypto.subtle.deriveBits({ name: 'ECDH', public: await importarPublica(dele) }, par.privateKey, 256);
  const material = await hkdf(deB64(ap.auth), comum, juntar(enc.encode('WebPush: info\0'), dele, minha), 32);
  const chave = await crypto.subtle.importKey('raw', await hkdf(sal, material, enc.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(sal, material, enc.encode('Content-Encoding: nonce\0'), 12);
  // o 2 no fim diz que é o último registo (RFC 8188, 2)
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, juntar(enc.encode(texto), [2]));
  const tamanho = new Uint8Array(4);
  new DataView(tamanho.buffer).setUint32(0, REGISTO);
  return juntar(sal, tamanho, [65], minha, cifrado);
}

/* O cabeçalho Authorization de um envio (RFC 8292): um JWT ES256 para a origem
   do serviço de push, e a nossa chave pública.
   Recebe: vapid — o par de chavesVapid; endereco — o do aparelho; agora — em ms.
   Devolve: promessa do texto «vapid t=…, k=…». */
export async function autorizacaoVapid(vapid, endereco, agora) {
  const ponto = deB64(vapid.publica);
  const chave = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: vapid.privada, x: paraB64(ponto.slice(1, 33)), y: paraB64(ponto.slice(33)),
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const parte = (o) => paraB64(enc.encode(JSON.stringify(o)));
  const porAssinar = parte({ typ: 'JWT', alg: 'ES256' }) + '.' +
    parte({ aud: new URL(endereco).origin, exp: Math.floor(agora / 1000) + JWT_DURA, sub: CONTACTO });
  const assinatura = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, enc.encode(porAssinar));
  return 'vapid t=' + porAssinar + '.' + paraB64(assinatura) + ', k=' + vapid.publica;
}

/* Manda um aviso a um aparelho. Não segue redirecionamentos, para a resposta
   de um serviço não levar o pedido a outro lado. Nunca lança.
   Recebe: vapid — o par de chavesVapid; ap — { endereco, p256dh, auth }; texto
   — o que o service worker recebe; agora — em ms.
   Devolve: promessa de 'ok', 'acabou' (404 ou 410: a subscrição já não existe)
   ou 'falhou'. */
export async function enviarPush(vapid, ap, texto, agora) {
  const endereco = enderecoDePush(ap.endereco);
  if (!endereco) return 'falhou';
  const corta = new AbortController(), relogio = setTimeout(() => corta.abort(), PRAZO_MS);
  try {
    const r = await fetch(endereco, {
      method: 'POST', redirect: 'manual', signal: corta.signal,
      headers: {
        Authorization: await autorizacaoVapid(vapid, endereco, agora),
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(TTL), Urgency: 'high',
      },
      body: await cifrar(texto, ap),
    });
    if (r.status === 404 || r.status === 410) return 'acabou';
    if (!r.ok) console.error('Web Push: o serviço recusou o envio (HTTP ' + Number(r.status) + ')');
    return r.ok ? 'ok' : 'falhou';
  } catch (e) {
    return 'falhou';
  } finally {
    clearTimeout(relogio);
  }
}
