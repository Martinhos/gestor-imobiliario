/* O cliente das chaves de acesso, no browser
   -----------------------------------------
   O JavaScript que fala com o navigator.credentials, como texto: entra em dois
   guiões — o /equipa/entrar.js (a página de entrada, a do convite e a da
   recuperação, de quem ainda não entrou; equipa-vista.js:GUIAO_ENTRADA) e o
   /equipa/guiao.js («A tua chave de acesso», com sessão;
   equipa-guiao.js:GUIAO). Um texto só, para as conversões não divergirem.

   Escrito à mão, sem o @simplewebauthn/browser: são duas chamadas e quatro
   conversões de base64url, e o pacote seria mais um recurso a servir. As
   opções chegam do servidor no formato JSON do WebAuthn (o que a
   @simplewebauthn/server gera) e as respostas voltam no mesmo formato (o que
   ela confere). Como os outros guiões: um String.raw sem crases nem cifrão com
   chaveta lá dentro (testes/equipa-guiao.test.js), e nada que dependa de
   módulos. */

export const CLIENTE_CHAVES = String.raw`
/* ------------------------- as chaves de acesso ------------------------- */

/* O browser tem chaves de acesso? O WebView da APK pode não ter o
   PublicKeyCredential: aí entra-se no browser ou na app instalada.
   Devolve: true ou false. */
function chavesNoAparelho() {
  try {
    return typeof window !== 'undefined' && typeof window.PublicKeyCredential === 'function' &&
      !!(navigator.credentials && navigator.credentials.create && navigator.credentials.get);
  } catch (e) { return false; }
}
/* base64url para bytes (o desafio, o id do membro, o id de uma chave).
   Recebe: s — o texto em base64url.
   Devolve: o ArrayBuffer. */
function bytesDeB64(s) {
  s = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  var b = atob(s), a = new Uint8Array(b.length);
  for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a.buffer;
}
/* Bytes para base64url, sem o preenchimento.
   Recebe: buf — um ArrayBuffer ou uma vista dele (ou nada).
   Devolve: o texto ('' sem bytes). */
function b64DeBytes(buf) {
  if (!buf) return '';
  var a = new Uint8Array(buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf), s = '';
  for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/* Cria uma chave de acesso neste aparelho com as opções do servidor (o JSON
   do generateRegistrationOptions), e devolve a resposta no formato que o
   servidor confere.
   Recebe: o — as opções.
   Devolve: promessa do RegistrationResponseJSON. */
function criarChaveNoAparelho(o) {
  var pk = Object.assign({}, o, {
    challenge: bytesDeB64(o.challenge),
    user: Object.assign({}, o.user, { id: bytesDeB64(o.user.id) }),
    excludeCredentials: (o.excludeCredentials || []).map(function (c) { return Object.assign({}, c, { id: bytesDeB64(c.id) }); }),
  });
  return navigator.credentials.create({ publicKey: pk }).then(function (c) {
    var r = c.response;
    return {
      id: c.id, rawId: b64DeBytes(c.rawId), type: c.type,
      authenticatorAttachment: c.authenticatorAttachment || undefined,
      clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {},
      response: {
        clientDataJSON: b64DeBytes(r.clientDataJSON), attestationObject: b64DeBytes(r.attestationObject),
        transports: r.getTransports ? r.getTransports() : [],
      },
    };
  });
}
/* Entra com uma chave de acesso deste aparelho (ou de um telemóvel ao lado):
   as opções do servidor (o JSON do generateAuthenticationOptions), sem lista
   de chaves — o browser mostra as que tem para este endereço.
   Recebe: o — as opções.
   Devolve: promessa do AuthenticationResponseJSON. */
function usarChaveDoAparelho(o) {
  var pk = Object.assign({}, o, {
    challenge: bytesDeB64(o.challenge),
    allowCredentials: (o.allowCredentials || []).map(function (c) { return Object.assign({}, c, { id: bytesDeB64(c.id) }); }),
  });
  return navigator.credentials.get({ publicKey: pk }).then(function (c) {
    var r = c.response;
    return {
      id: c.id, rawId: b64DeBytes(c.rawId), type: c.type,
      authenticatorAttachment: c.authenticatorAttachment || undefined,
      clientExtensionResults: c.getClientExtensionResults ? c.getClientExtensionResults() : {},
      response: {
        clientDataJSON: b64DeBytes(r.clientDataJSON), authenticatorData: b64DeBytes(r.authenticatorData),
        signature: b64DeBytes(r.signature), userHandle: r.userHandle ? b64DeBytes(r.userHandle) : undefined,
      },
    };
  });
}
/* O que dizer quando o aparelho não deu a chave: cancelar e o tempo a acabar
   dão o mesmo erro (NotAllowedError), por isso diz-se os dois.
   Recebe: e — o erro do navigator.credentials (ou do servidor, com message).
   Devolve: a frase. */
function erroDaChave(e) {
  var n = e && e.name;
  if (n === 'NotAllowedError' || n === 'AbortError') return 'Cancelaste, ou o tempo acabou. Tenta outra vez.';
  if (n === 'InvalidStateError') return 'Este aparelho já tem uma chave de acesso tua.';
  if (n === 'SecurityError') return 'Este endereço não pode usar chaves de acesso.';
  if (n === 'NotSupportedError') return 'Este aparelho não sabe criar chaves de acesso.';
  return e && e.message ? String(e.message) : 'Não deu. Tenta outra vez.';
}
`;
