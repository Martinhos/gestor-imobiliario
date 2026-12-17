// Um autenticador de chaves de acesso de faz-de-conta, para os testes da
// entrada da equipa (worker/src/equipa-chaves.js): credenciais ES256 geradas
// com o WebCrypto, e o clientDataJSON e o authenticatorData montados à mão,
// como um telemóvel os montaria. Deixa errar de propósito o que os testes
// precisam de ver recusado: a origem, o RP ID, o contador, a verificação da
// pessoa. Sem dependências: o CBOR mínimo (mapas, inteiros, textos e bytes)
// escreve-se aqui.

import { webcrypto } from 'node:crypto';

const sutil = (globalThis.crypto || webcrypto).subtle;
const aleatorio = (n) => (globalThis.crypto || webcrypto).getRandomValues(new Uint8Array(n));

/* base64url sem preenchimento.
   Recebe: a — Uint8Array ou ArrayBuffer.
   Devolve: o texto. */
export const b64 = (a) => Buffer.from(a instanceof ArrayBuffer ? new Uint8Array(a) : a).toString('base64url');
/* base64url para bytes.
   Recebe: s — o texto.
   Devolve: o Uint8Array. */
export const deB64 = (s) => new Uint8Array(Buffer.from(String(s), 'base64url'));

/* Junta pedaços de bytes.
   Recebe: partes — lista de Uint8Array.
   Devolve: o Uint8Array com tudo. */
function juntar(partes) {
  const n = partes.reduce((t, p) => t + p.length, 0);
  const o = new Uint8Array(n);
  let i = 0;
  for (const p of partes) { o.set(p, i); i += p.length; }
  return o;
}

/* O cabeçalho CBOR de um item: o tipo maior e o comprimento (ou o valor).
   Recebe: maior — 0 a 7; n — o número.
   Devolve: os bytes. */
function cabecalhoCbor(maior, n) {
  if (n < 24) return Uint8Array.of((maior << 5) | n);
  if (n < 256) return Uint8Array.of((maior << 5) | 24, n);
  if (n < 65536) return Uint8Array.of((maior << 5) | 25, n >> 8, n & 255);
  return Uint8Array.of((maior << 5) | 26, (n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255);
}

/* CBOR mínimo: inteiros, textos, bytes e mapas (um Map, para as chaves inteiras da COSE).
   Recebe: v — o valor.
   Devolve: os bytes. */
export function cbor(v) {
  if (typeof v === 'number') return v >= 0 ? cabecalhoCbor(0, v) : cabecalhoCbor(1, -1 - v);
  if (typeof v === 'string') { const t = new TextEncoder().encode(v); return juntar([cabecalhoCbor(3, t.length), t]); }
  if (v instanceof Uint8Array) return juntar([cabecalhoCbor(2, v.length), v]);
  const pares = v instanceof Map ? [...v.entries()] : Object.entries(v);
  return juntar([cabecalhoCbor(5, pares.length), ...pares.flatMap(([k, x]) => [cbor(k), cbor(x)])]);
}

/* Uma assinatura ECDSA crua (r||s, 64 bytes) do WebCrypto em DER, que é a forma
   que o WebAuthn manda.
   Recebe: cru — os 64 bytes.
   Devolve: os bytes DER. */
function derDaAssinatura(cru) {
  const inteiro = (b) => {
    let i = 0;
    while (i < b.length - 1 && b[i] === 0) i++;
    let x = b.slice(i);
    if (x[0] & 0x80) x = juntar([Uint8Array.of(0), x]);
    return juntar([Uint8Array.of(2, x.length), x]);
  };
  const r = inteiro(cru.slice(0, 32)), s = inteiro(cru.slice(32));
  return juntar([Uint8Array.of(0x30, r.length + s.length), r, s]);
}

/* O SHA-256 de uns bytes.
   Recebe: b — Uint8Array.
   Devolve: promessa do Uint8Array de 32 bytes. */
const sha256 = async (b) => new Uint8Array(await sutil.digest('SHA-256', b));

/* Um autenticador com uma chave descobrível (a última que criou), como um telemóvel.
   Recebe: base — {rpID, origem}: o que o browser poria (o host e a origem da página).
   Devolve: o autenticador {registar, entrar, credencial}. */
export function autenticador(base) {
  const a = { credencial: null, contador: 0 };

  /* O authenticatorData: o hash do RP ID, as bandeiras, o contador e, no registo, a credencial.
     Recebe: rpID; uv — com a verificação da pessoa; contador; credencial (opcional) — {idBytes, cose}.
     Devolve: promessa dos bytes. */
  async function dadosDoAutenticador(rpID, uv, contador, credencial) {
    const flags = 0x01 | (uv ? 0x04 : 0) | (credencial ? 0x40 : 0);
    const c = Uint8Array.of((contador >>> 24) & 255, (contador >> 16) & 255, (contador >> 8) & 255, contador & 255);
    const partes = [await sha256(new TextEncoder().encode(rpID)), Uint8Array.of(flags), c];
    if (credencial) {
      const n = credencial.idBytes.length;
      partes.push(new Uint8Array(16), Uint8Array.of(n >> 8, n & 255), credencial.idBytes, credencial.cose);
    }
    return juntar(partes);
  }

  /* Cria uma chave com as opções do servidor (o JSON de generateRegistrationOptions).
     Recebe: opcoes; o (opcional) — {origem, rpID, uv (true), tipo ('webauthn.create'), desafio}: para errar de propósito.
     Devolve: promessa do RegistrationResponseJSON. */
  a.registar = async (opcoes, o = {}) => {
    const par = await sutil.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk = await sutil.exportKey('jwk', par.publicKey);
    const cose = cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, deB64(jwk.x)], [-3, deB64(jwk.y)]]));
    const idBytes = aleatorio(32);
    const rpID = o.rpID || base.rpID;
    const cd = new TextEncoder().encode(JSON.stringify({
      type: o.tipo || 'webauthn.create', challenge: o.desafio || opcoes.challenge, origin: o.origem || base.origem, crossOrigin: false,
    }));
    const dados = await dadosDoAutenticador(rpID, o.uv !== false, 0, { idBytes, cose });
    const credencial = { id: b64(idBytes), par, userHandle: opcoes.user && opcoes.user.id };
    if (o.guardar !== false) { a.credencial = credencial; a.contador = 0; }
    return {
      id: credencial.id, rawId: credencial.id, type: 'public-key', clientExtensionResults: {},
      authenticatorAttachment: 'platform',
      response: {
        clientDataJSON: b64(cd), attestationObject: b64(cbor({ fmt: 'none', attStmt: {}, authData: dados })),
        transports: ['internal', 'hybrid'],
      },
    };
  };

  /* Entra com a chave guardada (a descobrível), com as opções do servidor.
     Recebe: opcoes — o JSON de generateAuthenticationOptions; o (opcional) —
     {origem, rpID, uv, contador (o que o autenticador diz; sem ele, sobe um),
     desafio, userHandle}: para errar de propósito.
     Devolve: promessa do AuthenticationResponseJSON. */
  a.entrar = async (opcoes, o = {}) => {
    const c = a.credencial;
    if (!c) throw new Error('o autenticador não tem chave');
    const contador = o.contador != null ? o.contador : (a.contador = a.contador + 1);
    const cd = new TextEncoder().encode(JSON.stringify({
      type: 'webauthn.get', challenge: o.desafio || opcoes.challenge, origin: o.origem || base.origem, crossOrigin: false,
    }));
    const dados = await dadosDoAutenticador(o.rpID || base.rpID, o.uv !== false, contador);
    const assinado = juntar([dados, await sha256(cd)]);
    const cru = new Uint8Array(await sutil.sign({ name: 'ECDSA', hash: 'SHA-256' }, c.par.privateKey, assinado));
    return {
      id: c.id, rawId: c.id, type: 'public-key', clientExtensionResults: {}, authenticatorAttachment: 'platform',
      response: {
        clientDataJSON: b64(cd), authenticatorData: b64(dados), signature: b64(derDaAssinatura(cru)),
        userHandle: o.userHandle !== undefined ? o.userHandle : c.userHandle,
      },
    };
  };
  return a;
}
