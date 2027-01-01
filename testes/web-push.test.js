// O Web Push do worker (worker/src/lib/web-push.js), contra os exemplos das
// normas: a cifra do RFC 8291 (que usa o RFC 8188), byte a byte, e a
// assinatura do RFC 8292. E o que protege o servidor: só se fala com os
// serviços de push conhecidos, sem seguir redirecionamentos, e uma subscrição
// que acabou distingue-se de uma que falhou. Os serviços de push são fingidos.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { autorizacaoVapid, chavesVapid, cifrar, deB64, enderecoDePush, enviarPush, paraB64, subscricaoLimpa } from '../worker/src/lib/web-push.js';
import { parNovo } from '../scripts/gerar-vapid.mjs';
import { abrir, browser } from './lib/browser-de-push.js';

const sutil = globalThis.crypto.subtle;
const fetchReal = globalThis.fetch, erroReal = console.error;
afterEach(() => { globalThis.fetch = fetchReal; console.error = erroReal; });
const texto = (b) => new TextDecoder().decode(b);

// o exemplo do RFC 8291, secção 5 e apêndice A (são valores públicos da norma)
const NORMA = {
  claro: 'When I grow up, I want to be a watermelon',
  p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-' + 'JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  publica: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMo' + 'ZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  privada: 'yfWPiYE-n46HLnH0KqZOF1' + 'fJJU3MYrct3AELtAQ-oRw',
  sal: 'DGv6ra1nlYgDCS1FRnbzlw',
  corpo: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml' +
    'mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT' +
    'pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};

/* Um par de chaves P-256 como jwk.
   Recebe: publica (65 bytes em base64url); privada (opcional, em base64url).
   Devolve: o jwk. */
const jwkDe = (publica, privada) => {
  const b = deB64(publica);
  return { kty: 'EC', crv: 'P-256', x: paraB64(b.slice(1, 33)), y: paraB64(b.slice(33)), ...(privada ? { d: privada } : {}) };
};

describe('KAN-513: a cifra de um aviso', () => {
  test('dá o corpo do exemplo do RFC 8291, byte a byte', async () => {
    const algo = { name: 'ECDH', namedCurve: 'P-256' };
    const par = { publicKey: await sutil.importKey('jwk', jwkDe(NORMA.publica), algo, true, []), privateKey: await sutil.importKey('jwk', jwkDe(NORMA.publica, NORMA.privada), algo, false, ['deriveBits']) };
    assert.equal(paraB64(await cifrar(NORMA.claro, NORMA, { par, sal: deB64(NORMA.sal) })), NORMA.corpo);
  });

  test('o browser a quem vai lê-o, com os acentos, e outro não', async () => {
    const a = await browser(), b = await browser();
    const corpo = await cifrar('Mensagem nova → ação', a.ap);
    assert.deepEqual(await abrir(corpo, a.par, a.auth), { claro: 'Mensagem nova → ação', fim: 2, registo: 4096 });
    await assert.rejects(abrir(corpo, b.par, b.auth));
    await assert.rejects(abrir(corpo, a.par, b.auth), 'sem o segredo certo também não');
  });

  test('cada envio leva um sal e um par de chaves novos', async () => {
    const a = await browser(), [x, y] = [await cifrar('igual', a.ap), await cifrar('igual', a.ap)];
    assert.notDeepEqual(x.slice(0, 16), y.slice(0, 16));
    assert.notDeepEqual(x.slice(21, 86), y.slice(21, 86));
  });
});

describe('KAN-513: a assinatura de um envio (RFC 8292)', () => {
  /* Confere um cabeçalho «vapid t=…, k=…» com a chave que ele traz.
     Recebe: cab. Devolve: promessa de { cabeca, corpo, chave, certa }. */
  async function ler(cab) {
    const m = /^vapid t=([^,]+), ?k=(.+)$/.exec(cab), [h, p, s] = m[1].split('.');
    const k = await sutil.importKey('jwk', jwkDe(m[2]), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return { cabeca: JSON.parse(texto(deB64(h))), corpo: JSON.parse(texto(deB64(p))), chave: m[2], certa: await sutil.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, deB64(s), new TextEncoder().encode(h + '.' + p)) };
  }

  test('o exemplo da norma confere com o mesmo leitor', async () => {
    const jwt = ['eyJ0eXAiOiJKV1QiLCJhbGciOiJFUzI1NiJ9',
      'eyJhdWQiOiJodHRwczovL3B1c2guZXhhbXBsZS5uZXQiLCJleHAiOjE0NTM1MjM3NjgsInN1YiI6Im1haWx0bzpwdXNoQGV4YW1wbGUuY29tIn0',
      'i3CYb7t4xfxCDquptFOepC9GAu_HLGkMlMuCGSK2rpiUfnK9ojFwDXb1JrErtmysazNjjvW2L9OkSSHzvoD1oA'].join('.');
    const r = await ler('vapid t=' + jwt + ', k=' + 'BA1Hxzyi1RUM1b5wjxsn7nGxAszw2u61m164i3MrAIxH' + 'F6YK5h4SDYic-dRuU_RCPCfA5aq9ojSwk5Y2EmClBPs');
    assert.equal(r.certa, true);
    assert.deepEqual([r.cabeca, Object.keys(r.corpo)], [{ typ: 'JWT', alg: 'ES256' }, ['aud', 'exp', 'sub']]);
  });

  test('a nossa vai assinada com a chave pública que leva, só para a origem do serviço e por menos de 24 horas', async () => {
    const par = chavesVapid({ VAPID_CHAVES: await parNovo() }), agora = 1_800_000_000_000;
    const r = await ler(await autorizacaoVapid(par, 'https://web.push.apple.com/segredo-do-aparelho', agora));
    assert.equal(r.certa, true);
    assert.equal(r.chave, par.publica);
    assert.deepEqual(r.cabeca, { typ: 'JWT', alg: 'ES256' });
    assert.deepEqual(r.corpo, { aud: 'https://web.push.apple.com', exp: agora / 1000 + 12 * 3600, sub: 'mailto:support@rendorium.com' });
  });

  test('um segredo com outra forma vale como nenhum', async () => {
    const bom = await parNovo(), [pub, priv] = bom.split('.');
    assert.deepEqual(chavesVapid({ VAPID_CHAVES: ' ' + bom + '\n' }), { publica: pub, privada: priv });
    for (const v of [undefined, '', pub, '.' + priv, bom + '.x', priv + '.' + pub, pub + '.' + priv.slice(4), 'não.é']) assert.equal(chavesVapid({ VAPID_CHAVES: v }), null, String(v));
    assert.equal(chavesVapid(null), null);
    const ponto = deB64(pub), outro = ponto.slice();
    outro[0] = 5;
    for (const p of [paraB64(ponto.slice(0, 64)), paraB64(outro)]) assert.equal(chavesVapid({ VAPID_CHAVES: p + '.' + priv }), null, 'a pública não é um ponto por comprimir');
  });
});

describe('KAN-513: o base64url', () => {
  test('lê com e sem «=», e o que não é base64 dá null', () => {
    for (const t of ['-_8=', '-_8', '+/8=']) assert.deepEqual([...deB64(t)], [251, 255], t);
    assert.deepEqual([...deB64('QQ==')], [65]);
    assert.equal(paraB64(new Uint8Array([251, 255, 254, 65])), '-__-QQ');
    for (const t of ['', 'A', 'QQ==x', 'Q Q', 'ção', undefined, null, 7, {}]) assert.equal(deB64(t), null, String(t));
  });
});

describe('KAN-513: a quem o servidor escreve', () => {
  test('só aos serviços de push dos browsers, por https', () => {
    for (const v of ['https://fcm.googleapis.com/fcm/send/a', 'https://updates.push.services.mozilla.com/wpush/v2/a', 'https://web.push.apple.com/a', 'https://db5p.notify.windows.com/w/?token=a']) assert.equal(enderecoDePush(v), v);
    for (const v of ['http://fcm.googleapis.com/a', 'https://fcm.googleapis.com:8443/a', 'https://eu:eu@fcm.googleapis.com/a', 'https://fcm.googleapis.com.exemplo.pt/a', 'https://exemplo.pt/fcm.googleapis.com',
      'https://outro.googleapis.com/a', 'https://falsopush.apple.com/a', 'https://169.254.169.254/latest', 'https://localhost/a', 'https://equipa.rendorium.com/api', 'não é um endereço', 7, null,
      'https://fcm.googleapis.com/' + 'a'.repeat(1000)]) assert.equal(enderecoDePush(v), null, String(v).slice(0, 60));
  });

  test('uma subscrição só serve com um ponto da curva e um segredo de 16 bytes', async () => {
    const { sub, ap } = await browser();
    assert.deepEqual(await subscricaoLimpa(sub), ap);
    const fora = new Uint8Array(65).fill(7); fora[0] = 4;
    const mau = [null, {}, { ...sub, endpoint: 'https://exemplo.pt/a' }, { ...sub, keys: { ...sub.keys, auth: paraB64(new Uint8Array(15)) } }, { ...sub, keys: { ...sub.keys, p256dh: paraB64(new Uint8Array(65)) } },
      { ...sub, keys: { ...sub.keys, p256dh: paraB64(fora) } }, { ...sub, keys: { ...sub.keys, p256dh: 'ção' } }, { ...sub, keys: { auth: sub.keys.auth } }];
    for (const v of mau) assert.equal(await subscricaoLimpa(v), null, JSON.stringify(v));
  });

  /* Um envio com o serviço de push a responder assim.
     Recebe: estado — o código HTTP, ou uma função que lança; endereco (opcional).
     Devolve: promessa de { r, pedidos }. */
  async function envio(estado, endereco) {
    const { ap } = await browser(), vapid = chavesVapid({ VAPID_CHAVES: await parNovo() }), pedidos = [], dito = [];
    console.error = (...a) => dito.push(a.join(' '));
    globalThis.fetch = async (url, o) => { pedidos.push({ url, o }); if (typeof estado === 'function') return estado(); return new Response(null, { status: estado, headers: estado === 307 ? { Location: 'https://exemplo.pt/' } : {} }); };
    return { r: await enviarPush(vapid, { ...ap, ...(endereco ? { endereco } : {}) }, 'olá', Date.now()), pedidos, dito };
  }

  test('o pedido leva a cifra, a assinatura e o tempo, e não segue redirecionamentos', async () => {
    const { r, pedidos, dito } = await envio(201), { url, o } = pedidos[0], h = new Headers(o.headers);
    assert.deepEqual([r, dito], ['ok', []]);
    assert.equal(h.get('content-type'), 'application/octet-stream');
    assert.equal(url, 'https://fcm.googleapis.com/fcm/send/abc');
    assert.deepEqual([o.method, o.redirect, h.get('content-encoding'), h.get('ttl'), h.get('urgency')], ['POST', 'manual', 'aes128gcm', '86400', 'high']);
    assert.match(h.get('authorization'), /^vapid t=\S+, k=\S+$/);
    assert.ok(!Buffer.from(o.body).includes('olá'), 'o texto não vai à vista');
  });

  test('404 e 410 dizem que acabou; o resto falha, sem lançar, e o registo não leva o endereço', async () => {
    assert.equal((await envio(404)).r, 'acabou');
    assert.equal((await envio(410)).r, 'acabou');
    for (const e of [307, 400, 403, 429, 500]) {
      const { r, pedidos, dito } = await envio(e);
      assert.deepEqual([r, pedidos.length], ['falhou', 1], String(e));
      assert.deepEqual(dito, ['Web Push: o serviço recusou o envio (HTTP ' + e + ')']);
    }
    assert.equal((await envio(() => { throw new Error('rede'); })).r, 'falhou');
  });

  test('um endereço mau que esteja na base não sai daqui', async () => {
    const { r, pedidos } = await envio(201, 'https://169.254.169.254/latest');
    assert.deepEqual([r, pedidos.length], ['falhou', 0]);
  });

  test('um serviço que não responde não prende o envio', { timeout: 15000 }, async (t) => {
    const { ap } = await browser(), vapid = chavesVapid({ VAPID_CHAVES: await parNovo() });
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const aFalar = new Promise((chegou) => { globalThis.fetch = (u, o) => new Promise((bom, mau) => { o.signal.addEventListener('abort', () => mau(new Error('cortado'))); chegou(); }); });
    const p = enviarPush(vapid, ap, 'olá', Date.now());
    await aFalar;
    t.mock.timers.tick(5000);
    assert.equal(await p, 'falhou');
  });
});
