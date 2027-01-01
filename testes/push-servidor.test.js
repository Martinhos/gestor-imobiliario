// As notificações no telemóvel, do lado do servidor (KAN-527-6): o notificar
// fala com um FCM falso — o JWT assinado com uma chave gerada aqui, o pedido
// do token de acesso, o envio a cada aparelho, o UNREGISTERED que apaga o
// aparelho, e só esse — e sem o segredo não faz nada. Os avisos têm título e
// texto fixos por tipo, e levam o início do hash da sessão que registou o
// aparelho. As rotas do aparelho registam e largam só o da conta, só da APK
// deste servidor, e um aparelho é de uma conta só. Sair, terminar as sessões,
// o fim da sessão e apagar a conta largam-no.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { createSession } from '../worker/src/auth.js';
import { notificar, esquecerAcesso, mensagemLimpa, aparelhoAcabou, eFid, sha256hex, codigoDoErro, AVISOS, MAX_APARELHOS } from '../worker/src/lib/push.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';

const FID_A = 'cAAAAAAAAAAAAAAAAAAAAA';
const FID_B = 'dBBBBBBBBBBBBBBBBBBBBB';
const PROJETO = 'rendorium-teste';
const dec = new TextDecoder();

/* Um par de chaves RSA novo e o segredo FCM_CONTA_DE_SERVICO com a privada,
   como a consola da Firebase o dá (PKCS#8 em PEM).
   Devolve: promessa de { segredo, publica, kid, email }. */
async function contaDeTeste() {
  const par = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true, ['sign', 'verify']);
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', par.privateKey));
  const b64 = Buffer.from(der).toString('base64').replace(/(.{64})/g, '$1\n');
  const kid = 'kid-' + Math.random().toString(16).slice(2);
  const email = 'push-' + kid + '@' + PROJETO + '.iam.gserviceaccount.com';
  const segredo = JSON.stringify({
    type: 'service_account', project_id: PROJETO, private_key_id: kid, client_email: email,
    private_key: '-----BEGIN PRIVATE KEY-----\n' + b64 + '\n-----END PRIVATE KEY-----\n',
  });
  return { segredo, publica: par.publicKey, kid, email };
}

// base64url para bytes
const deB64url = (s) => new Uint8Array(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64'));

/* Um FCM falso no lugar do fetch, enquanto corre fn: o endpoint do token
   (confere o JWT) e o do envio (responde por FID, pelo mapa respostas).
   Recebe: cs — a de contaDeTeste; respostas — { fid: [status, corpo] }; fn.
   Devolve: promessa de { pedidos, jwts, envios } — o que o servidor pediu. */
async function comFcmFalso(cs, respostas, fn) {
  const antes = globalThis.fetch;
  const vistos = { pedidos: [], jwts: [], envios: [] };
  globalThis.fetch = async (url, o) => {
    vistos.pedidos.push(String(url));
    if (url === 'https://oauth2.googleapis.com/token') {
      const f = new URLSearchParams(o.body);
      assert.equal(o.method, 'POST');
      assert.equal(f.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');
      vistos.jwts.push(f.get('assertion'));
      return new Response(JSON.stringify({ access_token: 'acesso-de-teste', expires_in: 3600, token_type: 'Bearer' }), { status: 200 });
    }
    if (url === 'https://fcm.googleapis.com/v1/projects/' + PROJETO + '/messages:send') {
      assert.equal(o.headers.Authorization, 'Bearer acesso-de-teste');
      const corpo = JSON.parse(o.body);
      vistos.envios.push(corpo);
      const [st, j] = respostas[corpo.message.fid] || [200, { name: 'projects/' + PROJETO + '/messages/1' }];
      return new Response(JSON.stringify(j), { status: st });
    }
    throw new Error('pedido inesperado: ' + url);
  };
  try { await fn(); } finally { globalThis.fetch = antes; }
  return vistos;
}

/* Regista um aparelho de uma conta pela rota, como a APK.
   Recebe: env; quem; fid; ambiente (dev).
   Devolve: promessa de {status, ...}. */
const registar = (env, quem, fid, amb = 'dev') => resp(pedir(env, quem, '/api/push/aparelho', 'POST', { fid, ambiente: amb, plataforma: 'android' }));

// Os FID de uma conta, na base.
const fidsDe = (env, quem) => env.DB._db.prepare('SELECT fid FROM push_aparelhos WHERE user_id = ? ORDER BY fid').all(quem.id).map((l) => l.fid);

const AVISO = { tipo: 'equipa.pedir', ligacao: '/?pedido=P1' };

/* O que o console.error escreve enquanto corre fn.
   Recebe: fn — função (pode devolver promessa).
   Devolve: promessa da lista das linhas. */
async function registoDe(fn) {
  const antes = console.error;
  const linhas = [];
  console.error = (...a) => linhas.push(a.join(' '));
  try { await fn(); } finally { console.error = antes; }
  return linhas;
}

describe('o notificar (lib/push.js)', () => {
  test('sem o segredo não manda nada nem chama o FCM (só regista no sino)', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    assert.equal((await registar(env, ana, FID_A)).status, 200);
    let chamadas = 0;
    const antes = globalThis.fetch;
    globalThis.fetch = async () => { chamadas++; throw new Error('não devia chamar'); };
    try {
      const espera = [];
      const r = await notificar(env, { waitUntil: (p) => espera.push(p) }, ana.id, AVISO);
      assert.deepEqual(r, { enviadas: 0, falhadas: 0 });
      assert.equal(espera.length, 1, 'só o registo no sino, sem envio (KAN-381)');
      // um segredo que não é JSON (por exemplo, colado só até à primeira linha): nada, sem lançar, e
      // uma linha no registo, uma vez só e sem o valor
      const erroAntes = console.error;
      const registo = [];
      console.error = (...a) => registo.push(a.join(' '));
      try {
        const estragado = Object.assign({}, env, { FCM_CONTA_DE_SERVICO: '{\n  "type": "service_account", "private_key": "-----BEGIN' });
        assert.deepEqual(await notificar(estragado, null, ana.id, AVISO), { enviadas: 0, falhadas: 0 });
        assert.deepEqual(await notificar(Object.assign({}, env, { FCM_CONTA_DE_SERVICO: 'não é JSON' }), null, ana.id, AVISO), { enviadas: 0, falhadas: 0 });
      } finally { console.error = erroAntes; }
      assert.deepEqual(registo, ['FCM_CONTA_DE_SERVICO não é um JSON válido'], 'uma linha, sem o valor');
      assert.deepEqual(await notificar(Object.assign({}, env, { FCM_CONTA_DE_SERVICO: '{"project_id":"x"}' }), null, ana.id, AVISO), { enviadas: 0, falhadas: 0 });
    } finally { globalThis.fetch = antes; }
    assert.equal(chamadas, 0);
    assert.deepEqual(fidsDe(env, ana), [FID_A], 'o aparelho fica');
  });

  test('assina o JWT com a chave da conta de serviço, pede o token, manda a cada aparelho, e o UNREGISTERED apaga o aparelho', async () => {
    esquecerAcesso();
    const cs = await contaDeTeste();
    const env = ambiente({ FCM_CONTA_DE_SERVICO: cs.segredo });
    const ana = await conta(env, 'Ana');
    await registar(env, ana, FID_A);
    await registar(env, ana, FID_B);
    const espera = [];
    let r;
    const vistos = await comFcmFalso(cs, {
      [FID_B]: [404, { error: { code: 404, status: 'NOT_FOUND', message: 'Requested entity was not found.', details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }] } }],
    }, async () => {
      r = await notificar(env, { waitUntil: (p) => espera.push(p) }, ana.id, AVISO);
    });
    assert.deepEqual(r, { enviadas: 1, falhadas: 1 });
    assert.equal(espera.length, 1, 'corre no waitUntil');
    assert.deepEqual(await espera[0], r, 'a mesma promessa');

    // o JWT: RS256 com o kid, assinado com a chave de serviço, as afirmações certas
    assert.equal(vistos.jwts.length, 1);
    const [c64, a64, s64] = vistos.jwts[0].split('.');
    const cab = JSON.parse(dec.decode(deB64url(c64)));
    const af = JSON.parse(dec.decode(deB64url(a64)));
    assert.deepEqual(cab, { alg: 'RS256', typ: 'JWT', kid: cs.kid });
    assert.equal(af.iss, cs.email);
    assert.equal(af.scope, 'https://www.googleapis.com/auth/firebase.messaging');
    assert.equal(af.aud, 'https://oauth2.googleapis.com/token');
    assert.equal(af.exp - af.iat, 3600);
    assert.ok(Math.abs(af.iat * 1000 - Date.now()) < 60000);
    const certa = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cs.publica, deB64url(s64), new TextEncoder().encode(c64 + '.' + a64));
    assert.ok(certa, 'a assinatura confere com a chave pública');

    // o envio: só dados, ao FID, com prioridade alta; o título e o texto fixos
    // do tipo, e o início do hash da sessão que registou o aparelho
    assert.equal(vistos.envios.length, 2);
    const paraA = vistos.envios.find((e) => e.message.fid === FID_A);
    const s = (await sha256hex(ana.token)).slice(0, 16);
    assert.deepEqual(paraA, { message: { fid: FID_A, data: {
      tipo: 'equipa.pedir', titulo: 'A equipa pede para ver a tua conta', texto: 'Num pedido de ajuda teu. Lê o motivo e autoriza ou recusa na app.', ligacao: '/?pedido=P1', s,
    }, android: { priority: 'HIGH', ttl: '86400s' } } });
    assert.ok(!('notification' in paraA.message) && !('token' in paraA.message));

    assert.deepEqual(fidsDe(env, ana), [FID_A], 'o aparelho que o FCM já não conhece saiu');

    // o token de acesso guarda-se: o segundo aviso não pede outro
    const vistos2 = await comFcmFalso(cs, {}, async () => { r = await notificar(env, null, ana.id, AVISO); });
    assert.deepEqual(r, { enviadas: 1, falhadas: 0 });
    assert.equal(vistos2.jwts.length, 0, 'sem novo pedido de token');
  });

  test('outra falha não apaga o aparelho: fica a hora da falha, e o envio seguinte limpa-a; nunca lança', async () => {
    esquecerAcesso();
    const cs = await contaDeTeste();
    const env = ambiente({ FCM_CONTA_DE_SERVICO: cs.segredo });
    const ana = await conta(env, 'Ana');
    await registar(env, ana, FID_A);
    let r;
    const reg503 = await registoDe(() => comFcmFalso(cs, { [FID_A]: [503, { error: { code: 503, status: 'UNAVAILABLE', message: 'o FID ' + FID_A } }] },
      async () => { r = await notificar(env, null, ana.id, AVISO); }));
    assert.deepEqual(r, { enviadas: 0, falhadas: 1 });
    assert.deepEqual(reg503, ['FCM: envio falhou (HTTP 503, UNAVAILABLE)'], 'no registo só o código, nunca o corpo');
    const falha = () => env.DB._db.prepare('SELECT falha_at FROM push_aparelhos WHERE fid = ?').get(FID_A).falha_at;
    assert.ok(falha() > 0);
    // um 404 sem o UNREGISTERED (um projeto errado no segredo) e um 400 não apagam o aparelho
    for (const [st, j] of [[404, { error: { code: 404, status: 'NOT_FOUND', message: 'Requested entity was not found.' } }],
      [400, { error: { code: 400, status: 'INVALID_ARGUMENT', details: [{ errorCode: 'INVALID_ARGUMENT' }] } }]]) {
      await registoDe(() => comFcmFalso(cs, { [FID_A]: [st, j] }, async () => { r = await notificar(env, null, ana.id, AVISO); }));
      assert.deepEqual(r, { enviadas: 0, falhadas: 1 }, 'HTTP ' + st);
      assert.deepEqual(fidsDe(env, ana), [FID_A], 'HTTP ' + st + ': o aparelho fica');
    }
    await comFcmFalso(cs, {}, async () => { r = await notificar(env, null, ana.id, AVISO); });
    assert.deepEqual(r, { enviadas: 1, falhadas: 0 });
    assert.equal(falha(), null);
    // sem rede: conta como falhada, não rebenta
    const antes = globalThis.fetch;
    globalThis.fetch = async () => { throw new TypeError('sem rede'); };
    try {
      esquecerAcesso();
      const reg = await registoDe(async () => { assert.deepEqual(await notificar(env, null, ana.id, AVISO), { enviadas: 0, falhadas: 1 }); });
      assert.deepEqual(reg, ['FCM: envio falhou (TypeError)'], 'só o nome do erro');
    } finally { globalThis.fetch = antes; }
  });

  test('a Google recusa a conta de serviço: no registo, o código HTTP e o da Google, nunca o corpo nem a chave', async () => {
    esquecerAcesso();
    const cs = await contaDeTeste();
    const env = ambiente({ FCM_CONTA_DE_SERVICO: cs.segredo });
    const ana = await conta(env, 'Ana');
    await registar(env, ana, FID_A);
    const antes = globalThis.fetch;
    globalThis.fetch = async () => new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid JWT Signature: ' + cs.kid }), { status: 400 });
    let r;
    try {
      const reg = await registoDe(async () => { r = await notificar(env, null, ana.id, AVISO); });
      assert.deepEqual(reg, ['FCM: a Google recusou a conta de serviço (HTTP 400, invalid_grant)']);
      assert.ok(!reg.join('').includes(cs.kid) && !reg.join('').includes('PRIVATE'));
    } finally { globalThis.fetch = antes; }
    assert.deepEqual(r, { enviadas: 0, falhadas: 1 });
    assert.equal(codigoDoErro({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }), ', UNREGISTERED');
    assert.equal(codigoDoErro({ error: { message: 'texto livre com espaços' } }), '');
  });

  test('uma conta sem aparelhos não pede token nenhum', async () => {
    esquecerAcesso();
    const cs = await contaDeTeste();
    const env = ambiente({ FCM_CONTA_DE_SERVICO: cs.segredo });
    const ana = await conta(env, 'Ana');
    let r;
    const vistos = await comFcmFalso(cs, {}, async () => { r = await notificar(env, null, ana.id, AVISO); });
    assert.deepEqual(r, { enviadas: 0, falhadas: 0 });
    assert.equal(vistos.pedidos.length, 0);
  });

  test('a mensagem: o título e o texto fixos do tipo, um tipo desconhecido não sai, e a ligação só como caminho da app', async () => {
    assert.deepEqual(Object.keys(AVISOS), ['equipa.pedir']);
    assert.deepEqual(AVISOS['equipa.pedir'], { titulo: 'A equipa pede para ver a tua conta', texto: 'Num pedido de ajuda teu. Lê o motivo e autoriza ou recusa na app.' });
    // quem chama não escreve o texto: o que mandar a mais não chega à Google
    const m = mensagemLimpa({ tipo: 'equipa.pedir', titulo: 'Assunto da pessoa', texto: 'Inquilino Rui, 750 €', ligacao: '/?pedido=P1' });
    assert.deepEqual(m, { tipo: 'equipa.pedir', titulo: AVISOS['equipa.pedir'].titulo, texto: AVISOS['equipa.pedir'].texto, ligacao: '/?pedido=P1' });
    for (const tipo of [undefined, '', 'aviso', 'X Mau', 'toString', '__proto__', 'constructor']) assert.equal(mensagemLimpa({ tipo, ligacao: '/' }), null, String(tipo));
    for (const mau of ['//outro.pt', '/\\outro.pt', 'javascript:alert(1)', '?pedido=1', '/a b', 'https://outro.pt/']) {
      assert.equal(mensagemLimpa({ tipo: 'equipa.pedir', ligacao: mau }).ligacao, '/', mau);
    }
    // um tipo desconhecido não pede token nem manda nada
    esquecerAcesso();
    const cs = await contaDeTeste();
    const env = ambiente({ FCM_CONTA_DE_SERVICO: cs.segredo });
    const ana = await conta(env, 'Ana');
    await registar(env, ana, FID_A);
    let r;
    const vistos = await comFcmFalso(cs, {}, async () => { r = await notificar(env, null, ana.id, { tipo: 'outro.tipo', ligacao: '/' }); });
    assert.deepEqual([r, vistos.pedidos.length], [{ enviadas: 0, falhadas: 0 }, 0]);
    // o aparelho só sai com o 404 do UNREGISTERED
    const unreg = { error: { code: 404, status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } };
    assert.ok(aparelhoAcabou(404, unreg));
    assert.ok(aparelhoAcabou(404, { error: { errorCode: 'UNREGISTERED' } }));
    assert.ok(!aparelhoAcabou(404, null));
    assert.ok(!aparelhoAcabou(404, { error: { status: 'NOT_FOUND' } }));
    assert.ok(!aparelhoAcabou(400, { error: { details: [{ errorCode: 'UNREGISTERED' }] } }));
    assert.ok(!aparelhoAcabou(400, { error: { status: 'INVALID_ARGUMENT', details: [{ errorCode: 'INVALID_ARGUMENT' }] } }));
    assert.ok(eFid(FID_A) && !eFid('aAAAAAAAAAAAAAAAAAAAAA') && !eFid(FID_A + 'x') && !eFid('cAAAAAAAAAAAAAAAAAAA/A'));
  });
});

describe('as rotas do aparelho (rotas/push.js)', () => {
  test('registar pede sessão, um FID com a forma certa e o ambiente', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    assert.equal((await resp(pedir(env, null, '/api/push/aparelho', 'POST', { fid: FID_A, ambiente: 'dev' }))).status, 401);
    assert.equal((await resp(pedir(env, ana, '/api/push/aparelho', 'POST', { fid: 'token-antigo:APA91b', ambiente: 'dev' }))).status, 400);
    assert.equal((await resp(pedir(env, ana, '/api/push/aparelho', 'POST', { fid: FID_A, ambiente: 'outro' }))).status, 400);
    assert.equal((await resp(pedir(env, ana, '/api/push/aparelho', 'POST', { fid: FID_A, ambiente: 'dev', plataforma: 'ios' }))).status, 400);
    // a APK de produção não se regista no dev (e a de dev não se regista na produção)
    const deProducao = await resp(pedir(env, ana, '/api/push/aparelho', 'POST', { fid: FID_A, ambiente: 'producao' }));
    assert.deepEqual([deProducao.status, deProducao.error], [400, 'Esta app não é deste servidor.']);
    const prod = ambiente({ ENV_NAME: undefined });
    const rui = await conta(prod, 'Rui');
    assert.equal((await registar(prod, rui, FID_B, 'dev')).status, 400);
    assert.equal((await registar(prod, rui, FID_B, 'producao')).status, 200);
    assert.equal((await resp(pedir(env, ana, '/api/push/aparelho', 'GET'))).status, 404);
    assert.deepEqual(fidsDe(env, ana), []);
    assert.equal((await registar(env, ana, FID_A)).status, 200);
    const l = env.DB._db.prepare('SELECT * FROM push_aparelhos WHERE fid = ?').get(FID_A);
    assert.equal(l.user_id, ana.id);
    assert.equal(l.plataforma, 'android');
    assert.equal(l.ambiente, 'dev');
    assert.match(l.sessao_hash, /^[a-f0-9]{64}$/);
    assert.notEqual(l.sessao_hash, ana.token, 'nunca o token da sessão');
    // o fim da sessão, que se guarda 31 dias desde a última renovação (KAN-590)
    assert.ok(l.sessao_ate > Date.now() + 30 * 86400000 && l.sessao_ate <= Date.now() + 31 * 86400000 + 1000);
  });

  test('um aparelho é de uma conta só: quem entra a seguir no mesmo telemóvel fica com ele', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    const rui = await conta(env, 'Rui');
    await registar(env, ana, FID_A);
    await registar(env, rui, FID_A);
    assert.deepEqual(fidsDe(env, ana), []);
    assert.deepEqual(fidsDe(env, rui), [FID_A]);
  });

  test('largar só larga o da própria conta', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    const rui = await conta(env, 'Rui');
    await registar(env, ana, FID_A);
    const r = await resp(pedir(env, rui, '/api/push/aparelho', 'DELETE', { fid: FID_A }));
    assert.deepEqual([r.status, r.removido], [200, false]);
    assert.deepEqual(fidsDe(env, ana), [FID_A]);
    const r2 = await resp(pedir(env, ana, '/api/push/aparelho', 'DELETE', { fid: FID_A }));
    assert.deepEqual([r2.status, r2.removido], [200, true]);
    assert.deepEqual(fidsDe(env, ana), []);
  });

  test('o travão: 30 por hora, por conta', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    for (let i = 0; i < 30; i++) assert.equal((await registar(env, ana, FID_A)).status, 200);
    assert.equal((await registar(env, ana, FID_A)).status, 429);
  });

  test('no máximo ' + MAX_APARELHOS + ' aparelhos por conta: o mais antigo sai', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    for (let i = 0; i <= MAX_APARELHOS; i++) {
      await registar(env, ana, 'c' + String(i).padStart(21, '0'));
      env.DB._db.prepare('UPDATE push_aparelhos SET visto_at = ? WHERE fid = ?').run(i, 'c' + String(i).padStart(21, '0'));
    }
    await registar(env, ana, 'c' + String(MAX_APARELHOS).padStart(21, '0'));
    const fids = fidsDe(env, ana);
    assert.equal(fids.length, MAX_APARELHOS);
    assert.ok(!fids.includes('c' + '0'.repeat(21)), 'o mais antigo saiu');
  });
});

describe('o aparelho sai quando a sessão acaba, e com a conta', () => {
  test('sair larga o aparelho dessa sessão, e só esse (nem o da mesma conta noutro telemóvel)', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    const anaNoTablet = { id: ana.id, token: await createSession(env, ana.id, 0) };
    const outra = await conta(env, 'Bia');
    await registar(env, ana, FID_A);
    await registar(env, anaNoTablet, 'eCCCCCCCCCCCCCCCCCCCCC');
    await registar(env, outra, FID_B);
    assert.equal((await resp(pedir(env, ana, '/api/auth/logout', 'POST'))).status, 200);
    assert.deepEqual(fidsDe(env, ana), ['eCCCCCCCCCCCCCCCCCCCCC'], 'o da outra sessão da mesma conta fica');
    assert.deepEqual(fidsDe(env, outra), [FID_B]);
  });

  test('terminar as sessões (a época muda) e o fim da sessão: o notificar já não lhe manda, e apaga-o', async () => {
    esquecerAcesso();
    const cs = await contaDeTeste();
    const env = ambiente({ FCM_CONTA_DE_SERVICO: cs.segredo });
    const ana = await conta(env, 'Ana');
    const rui = await conta(env, 'Rui');
    await registar(env, ana, FID_A);
    await registar(env, rui, FID_B);
    env.DB._db.prepare('UPDATE users SET sess_epoch = sess_epoch + 1 WHERE id = ?').run(ana.id);
    env.DB._db.prepare('UPDATE push_aparelhos SET sessao_ate = ? WHERE fid = ?').run(Date.now() - 1, FID_B);
    let r1, r2;
    const vistos = await comFcmFalso(cs, {}, async () => {
      r1 = await notificar(env, null, ana.id, AVISO);
      r2 = await notificar(env, null, rui.id, AVISO);
    });
    assert.deepEqual([r1, r2], [{ enviadas: 0, falhadas: 0 }, { enviadas: 0, falhadas: 0 }]);
    assert.equal(vistos.envios.length, 0);
    assert.deepEqual([fidsDe(env, ana), fidsDe(env, rui)], [[], []]);
  });

  test('o registo de qualquer aparelho limpa, pelo índice e aos poucos, os das sessões que já acabaram, de todas as contas', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    const rui = await conta(env, 'Rui');
    const bia = await conta(env, 'Bia');
    await registar(env, ana, FID_A);
    await registar(env, rui, FID_B);
    // 60 aparelhos de sessões acabadas, de outra conta
    const velhos = Array.from({ length: 60 }, (_, i) => 'f' + String(i).padStart(21, '0'));
    const ins = env.DB._db.prepare(`INSERT INTO push_aparelhos (fid, user_id, plataforma, ambiente, sessao_hash, sess_epoch, sessao_ate, visto_at)
      VALUES (?, ?, 'android', 'dev', ?, 0, ?, 1)`);
    for (const f of velhos) ins.run(f, rui.id, 'h'.repeat(64), Date.now() - 1000);
    env.DB._db.prepare('UPDATE push_aparelhos SET sessao_ate = ? WHERE fid = ?').run(Date.now() - 1, FID_B);
    await registar(env, bia, 'eCCCCCCCCCCCCCCCCCCCCC');
    assert.equal(fidsDe(env, rui).length, 61 - 50, 'saem 50 de cada vez');
    await registar(env, bia, 'eCCCCCCCCCCCCCCCCCCCCC');
    assert.deepEqual([fidsDe(env, ana), fidsDe(env, rui), fidsDe(env, bia)], [[FID_A], [], ['eCCCCCCCCCCCCCCCCCCCCC']]);
    // a consulta da limpeza usa o índice do fim da sessão, sem percorrer a tabela
    const plano = env.DB._db.prepare('EXPLAIN QUERY PLAN SELECT fid FROM push_aparelhos WHERE sessao_ate < ? LIMIT 50').all(Date.now())
      .map((l) => l.detail).join(' | ');
    assert.match(plano, /USING (COVERING )?INDEX/, plano);
  });

  test('apagar a conta leva os aparelhos dela', async () => {
    const env = ambiente();
    const ana = await conta(env, 'Ana');
    const rui = await conta(env, 'Rui');
    await registar(env, ana, FID_A);
    await registar(env, rui, FID_B);
    await purgeAccount(env, ana.id);
    assert.deepEqual(fidsDe(env, ana), []);
    assert.deepEqual(fidsDe(env, rui), [FID_B], 'os dos outros ficam');
  });
});
