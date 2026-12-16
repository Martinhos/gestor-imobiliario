// O «Email por confirmar» do Lab: para testar no dev o ecrã «Confirma o teu
// email» (KAN-537) sem esperar 7 dias nem mexer na base, a conta de teste da
// sessão passa a ter o email por confirmar há 8 dias (POST
// /api/teste/email-por-confirmar), e com uma palavra-passe, se se quiser,
// para o «Mudar a palavra-passe» aparecer. Só fora de produção, só numa conta
// de teste com dono. Uma conta de teste com a palavra-passe que alguém lhe
// deu conta como qualquer conta com palavra-passe; as de antes de 2026-09-04,
// com um hash ao acaso que ninguém conhece, continuam a não contar. No Lab, a
// entrada só aparece na app numa conta de teste.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, pedir, resp, conta, auditoria } from './lib/api.js';
import { createSession } from '../worker/src/auth.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { carregarTudo } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const DIA = 86400000;
// quanto o Lab recua o created_at (worker/src/teste.js:RECUO_EMAIL_MS): um dia além dos 7 de graça
const RECUO = 8 * DIA;
const ROTA = '/api/teste/email-por-confirmar';
let seq = 0;

/* Uma conta de teste do /test, escrita na base como o teste.js a cria: sem
   palavra-passe, por confirmar, criada agora, com dono.
   Recebe: env; extra (opcional) — {dono, pass, confirmada, criada}.
   Devolve: {id, email, token}. */
async function contaDeTeste(env, extra) {
  const o = Object.assign({ dono: 'alice', pass: '', confirmada: false, criada: Date.now() }, extra);
  const id = 'T' + String(++seq).padStart(7, '0');
  const email = 'teste-' + id.toLowerCase() + '@teste.rendorium.com';
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, pass_hash, pass_salt, created_at, terms_version, terms_at, test_owner, email_verified_at)
     VALUES (?, ?, 'Conta de teste', ?, ?, ?, ?, 1, ?, ?)`
  ).bind(id, email, o.pass, o.pass ? 'c2FsdA==' : '', o.criada, TERMS_VERSION, o.dono, o.confirmada ? Date.now() : null).run();
  return { id, email, token: await createSession(env, id, 0) };
}

const linha = (env, id) => env.DB.prepare('SELECT created_at, email_verified_at, pass_hash FROM users WHERE id = ?').bind(id).first();

describe('a rota do Lab: o email por confirmar há 8 dias', () => {
  test('recua o created_at, apaga a confirmação, e o portão fecha no pedido seguinte; fica na auditoria', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env, { confirmada: true });
    assert.equal((await pedir(env, t, '/api/state')).status, 200, 'antes, a app abre');
    const r = await resp(pedir(env, t, ROTA, 'POST', {}));
    assert.equal(r.status, 200);
    assert.ok(r.confirmarAte < Date.now(), 'os 7 dias já passaram');
    const u = await linha(env, t.id);
    assert.ok(Math.abs(u.created_at - (Date.now() - RECUO)) < 60000, 'criada há 8 dias');
    assert.equal(u.email_verified_at, null, 'o email volta a estar por confirmar');
    const estado = await resp(pedir(env, t, '/api/state'));
    assert.equal(estado.status, 403);
    assert.equal(estado.erro, 'email_por_confirmar', 'o portão do servidor fecha');
    const me = await resp(pedir(env, t, '/api/me'));
    assert.equal(me.status, 200, 'a sessão continua');
    assert.ok(me.confirmarAte < Date.now());
    assert.equal(me.temPalavraPasse, false, 'sem palavra-passe no corpo, a conta continua sem ela');
    const a = (await auditoria(env)).find((x) => x.acao === 'teste.email');
    assert.ok(a, 'a linha na auditoria');
    assert.equal(a.alvo, t.id);
  });

  test('com uma palavra-passe: o /api/me diz temPalavraPasse, e mudar a palavra-passe pede-a e funciona com ela', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env);
    const PW = 'Lab-teste-1';
    assert.equal((await resp(pedir(env, t, ROTA, 'POST', { palavra: PW }))).status, 200);
    const me = await resp(pedir(env, t, '/api/me'));
    assert.equal(me.temPalavraPasse, true, 'o «Mudar a palavra-passe» do ecrã aparece');
    // apagar a conta pede-a também: quem a deu no Lab conhece-a
    const semPw = await resp(pedir(env, t, '/api/me', 'DELETE', { confirm: 'APAGAR' }));
    assert.equal(semPw.status, 401);
    assert.equal(semPw.error, 'Palavra-passe errada.', 'é a palavra-passe que falta, não a sessão');
    const errada = await resp(pedir(env, t, '/api/me/password', 'POST', { current: 'Outra-coisa-9', next: 'Nova-palavra-2' }));
    assert.equal(errada.status, 401, 'a atual pede-se, e errada não passa');
    const certa = await resp(pedir(env, t, '/api/me/password', 'POST', { current: PW, next: 'Nova-palavra-2' }));
    assert.equal(certa.status, 200, 'no portão, com a que se deu no Lab');
  });

  test('uma palavra-passe fraca é 400, e a conta fica como estava', async () => {
    const env = ambiente();
    const t = await contaDeTeste(env);
    const antes = await linha(env, t.id);
    const r = await resp(pedir(env, t, ROTA, 'POST', { palavra: 'curta' }));
    assert.equal(r.status, 400);
    assert.match(r.error, /8 caracteres/);
    assert.deepEqual(await linha(env, t.id), antes);
  });

  test('numa conta que não é de teste, ou de teste sem dono, é 403 e nada muda', async () => {
    const env = ambiente();
    const normal = await conta(env, 'Maria');
    const antes = await linha(env, normal.id);
    assert.equal((await pedir(env, normal, ROTA, 'POST', {})).status, 403);
    assert.deepEqual(await linha(env, normal.id), antes, 'uma conta a sério não se mexe');
    const orfa = await contaDeTeste(env, { dono: null });
    assert.equal((await pedir(env, orfa, ROTA, 'POST', {})).status, 403);
  });

  test('em produção não existe: sem ENV_NAME, ou com o producao de um wrangler local, é 404', async () => {
    for (const ENV_NAME of [undefined, 'producao']) {
      const env = ambiente({ ENV_NAME });
      const t = await contaDeTeste(env);
      const antes = await linha(env, t.id);
      assert.equal((await pedir(env, t, ROTA, 'POST', { palavra: 'Lab-teste-1' })).status, 404, String(ENV_NAME));
      assert.deepEqual(await linha(env, t.id), antes);
    }
  });
});

describe('a palavra-passe das contas de teste', () => {
  // o pass_hash das contas de teste de antes do dd4d893: 48 algarismos hexadecimais ao acaso
  const AO_ACASO = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718';

  test('uma de antes de 2026-09-04, com o hash ao acaso, continua sem palavra-passe que se peça', async () => {
    const env = ambiente();
    const velha = await contaDeTeste(env, { pass: AO_ACASO });
    assert.equal((await resp(pedir(env, velha, '/api/me'))).temPalavraPasse, false);
    const define = await resp(pedir(env, velha, '/api/me/password', 'POST', { next: 'Nova-palavra-2' }));
    assert.equal(define.status, 200, 'define uma sem a atual, que ninguém sabe');
    const outra = await contaDeTeste(env, { pass: AO_ACASO });
    const apaga = await resp(pedir(env, outra, '/api/me', 'DELETE', { confirm: 'APAGAR' }));
    assert.equal(apaga.status, 200, 'e apaga-se sem ela, como antes');
  });

  test('numa conta normal nada muda: o hash ao acaso não é uma exceção fora das de teste', async () => {
    const env = ambiente();
    const normal = await conta(env, 'Maria', { pass: 'Certa-palavra-1' });
    await env.DB.prepare('UPDATE users SET pass_hash = ? WHERE id = ?').bind(AO_ACASO, normal.id).run();
    assert.equal((await resp(pedir(env, normal, '/api/me'))).temPalavraPasse, true);
    assert.equal((await pedir(env, normal, '/api/me/password', 'POST', { next: 'Nova-palavra-2' })).status, 401);
  });
});

describe('a entrada do Lab', () => {
  /* A app com a nuvem e uma sessão, a API e as janelas observáveis.
     Recebe: email — o da conta.
     Devolve: {a, chamadas, abertas, recargas}. */
  function lab(email) {
    const a = carregarTudo();
    a.CW.user = { id: 'EU', name: 'Eu', email };
    const chamadas = [], recargas = [];
    a.api = (m, rota, corpo) => { chamadas.push([m, rota, corpo]); return Promise.resolve({ ok: true }); };
    a.location.reload = () => { recargas.push(1); };
    const abertas = janelasFalsas(a);
    return { a, chamadas, abertas, recargas };
  }
  const rotulos = (h) => [...h.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1].replace(/<svg[\s\S]*?<\/svg>/g, '').trim());

  test('o menu da pílula tem «Email por confirmar» na app numa conta de teste, e só aí', () => {
    const { a } = lab('teste-t1@teste.rendorium.com');
    const h = a.qaHtmlMenu(0);
    assert.ok(rotulos(h).includes('Email por confirmar'));
    assert.match(h, /class="qa-menu-email" data-toca="camada" data-click="closePops\(\);mdlEmailPorConfirmar\(\)"/);
    a.CW.user = { id: 'EU', name: 'Eu', email: 'maria@exemplo.pt' };
    assert.ok(!rotulos(a.qaHtmlMenu(0)).includes('Email por confirmar'), 'numa conta normal não');
  });

  test('a janela diz o que acontece, a palavra-passe é opcional, e o sim pede a rota e recarrega', async () => {
    const { a, chamadas, abertas, recargas } = lab('teste-t1@teste.rendorium.com');
    a.mdlEmailPorConfirmar();
    assert.equal(abertas.length, 1);
    const L = abertas[0];
    assert.equal(L.t, 'Email por confirmar');
    assert.match(L.b, /A conta passa a ter o email por confirmar há 8 dias e fica no ecrã «Confirma o teu email»\./);
    assert.match(L.b, /<label>Palavra-passe<input type="password" id="mdl_em_pw"[^>]*placeholder="Opcional">/);
    assert.match(L.f, /data-click="mdlEnviarEmailPorConfirmar\(\)">Deixar por confirmar</);
    const campo = { value: '' }, erro = { textContent: '' }, botao = { disabled: false, textContent: '' };
    a.document.getElementById = (id) => ({ mdl_em_pw: campo, mdl_em_e: erro, mdl_em_ok: botao })[id] || null;
    // fraca: fica junto do campo, sem pedir nada
    campo.value = 'curta';
    await a.mdlEnviarEmailPorConfirmar();
    assert.match(erro.textContent, /8 caracteres/);
    assert.equal(chamadas.length, 0);
    // vazia: só o email por confirmar
    campo.value = '';
    await a.mdlEnviarEmailPorConfirmar();
    assert.deepEqual(chamadas.at(-1).slice(0, 2), ['POST', ROTA]);
    assert.deepEqual(JSON.parse(JSON.stringify(chamadas.at(-1)[2])), {});
    assert.equal(recargas.length, 1, 'a app recarrega, e abre no ecrã do email');
    // com uma palavra-passe forte: vai no corpo
    a.mdlEmailPorConfirmar();
    campo.value = 'Lab-teste-1';
    await a.mdlEnviarEmailPorConfirmar();
    assert.deepEqual(JSON.parse(JSON.stringify(chamadas.at(-1)[2])), { palavra: 'Lab-teste-1' });
    assert.equal(recargas.length, 2);
  });

  test('numa conta normal a janela não abre', () => {
    const { a, abertas } = lab('maria@exemplo.pt');
    a.mdlEmailPorConfirmar();
    assert.equal(abertas.length, 0);
  });
});
