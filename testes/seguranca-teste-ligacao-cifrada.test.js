// A ligação do /test é um código cifrado só (KAN-376, reaberto a 2026-12-15:
// «Quero-a curta, sem o meu nome»): /t/entrar?c=<código>, com a validade,
// as bandeiras, o id, o email e o nome do dev cifrados e autenticados
// (AES-GCM). Quem a vê não lê nada de quem a pediu; é mais curta do que a
// assinada; abre uma vez; um byte mexido, outra chave ou uma escrita não
// canónica do mesmo código não entram; o que vai dentro chega ao KV como
// antes. O formato assinado que a produção ainda emite continua a valer até
// ao promove.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { rotaTeste, ligacaoTeste, decifrarLigacao } from '../worker/src/teste.js';
import { ambiente } from './lib/api.js';
import { mexerNoCodigo, ligacaoExpirada, ligacaoAssinada } from './lib/ligacao-teste.js';

const CHAVE = 'chave-das-ligacoes';
const ORIGEM = 'https://dev.rendorium.com';
// o id e o nome do Discord da ligação que o Martinho colou no KAN-376
const ID = '334746880577634304';
const NOME = 'Martinho Santos';

// Recebe: extra (opcional) — o que se troca. Devolve: o env do dev, com a porta aberta.
const dev = (extra) => ambiente(Object.assign({ ENV_NAME: 'dev', TESTE_CHAVE: CHAVE }, extra || {}));

// Abre a ligação pela rota, como um browser. Recebe: env; lig — o URL. Devolve: a promessa da Response.
const abrir = (env, lig) => rotaTeste({ env, url: new URL(lig), request: new Request(lig) });

// Recebe: env. Devolve: a promessa de quantas contas há.
const contas = async (env) => (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n;

// Recebe: lig — o URL. Devolve: o código (o parâmetro c).
const codigoDe = (lig) => new URL(lig).searchParams.get('c');

describe('a ligação não mostra nada de quem a pediu', () => {
  test('é /t/entrar?c=<código> e mais nada: sem o id, o nome, o email nem os campos à vista', async () => {
    const env = dev();
    const lig = await ligacaoTeste(env, ORIGEM, true, false, ID, false, 'martinho@exemplo.pt', NOME);
    const u = new URL(lig);
    assert.equal(u.origin + u.pathname, ORIGEM + '/t/entrar');
    assert.deepEqual([...u.searchParams.keys()], ['c'], 'um parâmetro só');
    assert.match(codigoDe(lig), /^[A-Za-z0-9_-]+$/, 'base64url, sem «=»');
    for (const visivel of [ID, NOME, encodeURIComponent(NOME), 'Martinho', 'martinho', 'exemplo.pt', 'sig=', 'exp=', '&q=', '&n=', '&e=']) {
      assert.ok(!lig.includes(visivel), 'a ligação não leva «' + visivel + '»');
    }
    const dentro = await decifrarLigacao(env, codigoDe(lig));
    assert.deepEqual({ ...dentro, exp: undefined },
      { exp: undefined, dados: '1', manter: '0', limpar: '0', quem: ID, email: 'martinho@exemplo.pt', nome: NOME },
      'e vai tudo dentro do código');
  });

  test('é mais curta do que a assinada com os mesmos campos', async () => {
    const env = dev();
    const cifrada = await ligacaoTeste(env, ORIGEM, false, false, ID, false, '', NOME);
    const assinada = await ligacaoAssinada(env, ORIGEM, { quem: ID, nome: NOME, acaso: 'b6ada454d7b784b8' });
    assert.ok(cifrada.length < assinada.length, cifrada.length + ' < ' + assinada.length);
    assert.ok(cifrada.length < 160, 'a do Martinho tem ' + cifrada.length + ' caracteres');
  });

  test('a pior (email de 254, nome de 64 caracteres de 4 bytes) cabe folgada numa mensagem do Discord', async () => {
    const env = dev();
    const email = 'a'.repeat(240) + '@exemplo.pt.x';
    const lig = await ligacaoTeste(env, ORIGEM, true, true, 'x'.repeat(32), true, email, '\u{1F3E0}'.repeat(64));
    assert.ok(lig.length < 1200, lig.length + ' caracteres');
    assert.equal((await decifrarLigacao(env, codigoDe(lig))).email, email);
  });
});

describe('o código cifrado abre uma vez, e só se for nosso', () => {
  test('a primeira abertura entra; a segunda não', async () => {
    const env = dev();
    const lig = await ligacaoTeste(env, ORIGEM, false, false, ID, false, '', NOME);
    assert.equal((await abrir(env, lig)).status, 302);
    const outra = await abrir(env, lig);
    assert.equal(outra.status, 410);
    assert.match(await outra.text(), /já foi usada/);
    assert.equal(await contas(env), 1);
  });

  test('um byte mexido, no IV, no meio ou na etiqueta, é 403 e não cria nada', async () => {
    const env = dev();
    const lig = await ligacaoTeste(env, ORIGEM, false, false, ID, false, '', NOME);
    const total = Buffer.from(codigoDe(lig), 'base64url').length;
    for (const pos of [total, total - 5, 30, 16, 1]) {
      const r = await abrir(env, mexerNoCodigo(lig, pos));
      assert.equal(r.status, 403, 'o byte ' + (total - pos) + ' de ' + total);
    }
    assert.equal(await contas(env), 0);
    assert.equal((await abrir(env, lig)).status, 302, 'controlo: a genuína entra');
  });

  test('uma ligação de outra chave é 403', async () => {
    const lig = await ligacaoTeste(dev({ TESTE_CHAVE: 'outra-chave' }), ORIGEM, false, false, ID);
    const env = dev();
    assert.equal((await abrir(env, lig)).status, 403);
    assert.equal(await contas(env), 0);
  });

  test('a mesma ligação escrita de outra maneira (os bits que o base64 ignora) não abre outra vez', async () => {
    const env = dev();
    // um nome que deixe bits por usar no último carácter (o tamanho do código não é múltiplo de 3)
    let lig = '';
    for (let n = 1; n < 4 && !lig; n++) {
      const l = await ligacaoTeste(env, ORIGEM, false, false, ID, false, '', 'N'.repeat(n));
      if (Buffer.from(codigoDe(l), 'base64url').length % 3) lig = l;
    }
    assert.ok(lig, 'há um tamanho com bits por usar');
    const c = codigoDe(lig);
    const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    const outra = c.slice(0, -1) + ABC[ABC.indexOf(c.slice(-1)) ^ 1];
    assert.notEqual(outra, c);
    assert.deepEqual(Buffer.from(outra, 'base64url'), Buffer.from(c, 'base64url'), 'controlo: os mesmos bytes');
    assert.equal((await abrir(env, lig)).status, 302);
    assert.notEqual((await abrir(env, ORIGEM + '/t/entrar?c=' + outra)).status, 302, 'a outra escrita não entra');
    assert.equal(await contas(env), 1);
  });

  test('a expirada é 410, e o código com lixo ou curto demais é 400', async () => {
    const env = dev();
    assert.equal((await abrir(env, await ligacaoExpirada(env, ORIGEM, false))).status, 410);
    for (const c of ['', 'x', '%%%', 'A'.repeat(20), 'A'.repeat(2000)]) {
      assert.equal((await abrir(env, ORIGEM + '/t/entrar?c=' + c)).status, 400, '«' + c.slice(0, 8) + '»');
    }
    assert.equal(await contas(env), 0);
  });
});

describe('o que vai dentro do código chega como antes', () => {
  test('o email e o nome do dev vão para o KV, e as bandeiras mandam', async () => {
    const env = dev();
    const r = await abrir(env, await ligacaoTeste(env, ORIGEM, true, true, ID, false, 'Martinho@Exemplo.pt', NOME));
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('Location'), '/?entrou=1&exemplo=1', 'conta extra com dados de exemplo');
    assert.equal(await env.SESSIONS.get('teste:email:' + ID), 'martinho@exemplo.pt');
    assert.equal(await env.SESSIONS.get('teste:nome:' + ID), NOME);
    assert.equal((await env.DB.prepare('SELECT test_owner FROM users').first()).test_owner, ID);
  });
});

describe('o formato assinado da produção vale até ao promove', () => {
  test('a ligação assinada sem acaso (a que a produção emite hoje) entra uma vez; com acaso também', async () => {
    const env = dev();
    for (const acaso of ['', 'b6ada454d7b784b8']) {
      const lig = await ligacaoAssinada(env, ORIGEM, { quem: ID, nome: NOME, acaso });
      assert.equal((await abrir(env, lig)).status, 302, 'acaso «' + acaso + '»');
      assert.equal((await abrir(env, lig)).status, 410, 'e só uma vez');
    }
    assert.equal(await env.SESSIONS.get('teste:nome:' + ID), NOME);
  });
});
