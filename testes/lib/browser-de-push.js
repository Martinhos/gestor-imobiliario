// Um browser de faz-de-conta que recebe Web Push: as chaves dele e a decifra
// (RFC 8291 e RFC 8188), escritas à parte do código do worker para o conferirem.

import { webcrypto } from 'node:crypto';
import { paraB64 } from '../../worker/src/lib/web-push.js';

const sutil = webcrypto.subtle;
const texto = (b) => new TextDecoder().decode(b);

/* O que o browser faz a um aviso (RFC 8291, 3.4 e RFC 8188): decifra-o com a
   chave privada e o segredo dele. Escrito à parte do código do worker.
   Recebe: corpo — Uint8Array; par — o CryptoKeyPair do browser; auth — bytes.
   Devolve: promessa de { claro, registo, fim (o delimitador) }. */
export async function abrir(corpo, par, auth) {
  const hmac = async (k, d) => new Uint8Array(await sutil.sign('HMAC', await sutil.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), d));
  const junto = (...p) => new Uint8Array(Buffer.concat(p.map((x) => Buffer.from(x))));
  const sal = corpo.slice(0, 16), registo = new DataView(corpo.buffer, corpo.byteOffset + 16, 4).getUint32(0), n = corpo[20];
  const dela = corpo.slice(21, 21 + n), cifrado = corpo.slice(21 + n);
  const comum = new Uint8Array(await sutil.deriveBits({ name: 'ECDH', public: await sutil.importKey('raw', dela, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, par.privateKey, 256));
  const minha = new Uint8Array(await sutil.exportKey('raw', par.publicKey));
  const ikm = await hmac(await hmac(auth, comum), junto(Buffer.from('WebPush: info\0'), minha, dela, [1]));
  const prk = await hmac(sal, ikm);
  const cek = (await hmac(prk, junto(Buffer.from('Content-Encoding: aes128gcm\0'), [1]))).slice(0, 16);
  const iv = (await hmac(prk, junto(Buffer.from('Content-Encoding: nonce\0'), [1]))).slice(0, 12);
  const claro = new Uint8Array(await sutil.decrypt({ name: 'AES-GCM', iv }, await sutil.importKey('raw', cek, 'AES-GCM', false, ['decrypt']), cifrado));
  return { claro: texto(claro.slice(0, -1)), fim: claro[claro.length - 1], registo };
}

/* Um browser de faz-de-conta, com as chaves dele.
   Recebe: nome (opcional) — o fim do endereço dele no serviço de push.
   Devolve: promessa de { par, auth, ap (o aparelho como fica na base), sub (a PushSubscription em JSON) }. */
export async function browser(nome) {
  const par = await sutil.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const auth = webcrypto.getRandomValues(new Uint8Array(16));
  const keys = { p256dh: paraB64(await sutil.exportKey('raw', par.publicKey)), auth: paraB64(auth) }, endereco = 'https://fcm.googleapis.com/fcm/send/' + (nome || 'abc');
  return { par, auth, ap: { endereco, ...keys }, sub: { endpoint: endereco, keys } };
}
