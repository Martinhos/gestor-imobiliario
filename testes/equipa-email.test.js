// «Mudar o email» no back office (KAN-457): o email novo fica por confirmar,
// a ligação de confirmação vai para o novo e um aviso para o antigo, e o
// rasto diz que os dois saíram. As sessões ficam (se o pedido de troca for
// falso, terminá-las tirava a sessão ao dono). O Resend é um fetch fingido.
// Corre o worker inteiro (index.js) contra o SQL a sério.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import worker from '../worker/src/index.js';
import { criarBilhete } from '../worker/src/equipa.js';
import * as correio from '../worker/src/lib/correio.js';
import { ambiente, conta, pedir, resp } from './lib/api.js';

const ORIGEM = 'https://app.rendorium.com';
const DO_BACK_OFFICE = { Origin: ORIGEM, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', 'X-Rendorium-Equipa': '1' };

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

/* O Resend fingido: guarda cada email que o worker manda.
   Devolve: a lista dos corpos enviados ({to, subject, html, text}). */
function resend() {
  const enviados = [];
  globalThis.fetch = async (url, o) => {
    if (String(url) === 'https://api.resend.com/emails') {
      enviados.push(JSON.parse(o.body));
      return new Response('{"id":"x"}', { status: 200 });
    }
    return new Response('não fingido', { status: 404 });
  };
  return enviados;
}

/* A produção, com o correio ligado.
   Devolve: o env. */
const producao = () => ambiente({ ENV_NAME: undefined, RESEND_API_KEY: 're_teste', ASSETS: { fetch: async () => new Response('', { status: 404 }) } });

/* Um pedido ao worker inteiro.
   Recebe: env; caminho; o (opcional) — {method, headers, body}.
   Devolve: a promessa da Response. */
async function pedirAoWorker(env, caminho, o) {
  const op = o || {};
  const fundo = [];
  const r = await worker.fetch(new Request(ORIGEM + caminho, { method: op.method || 'GET', headers: op.headers || {}, body: op.body }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  return r;
}

/* Uma sessão de master pelo /equipa/entrar.
   Recebe: env.
   Devolve: a promessa do cookie «__Host-gi_equipa=…». */
async function sessaoDoMaster(env) {
  const b = await criarBilhete(env, { discordId: 'm1', nome: 'Mestre', papel: 'master', papeis: ['master'] });
  const f = new FormData();
  f.set('t', b.token);
  const r = await pedirAoWorker(env, '/equipa/entrar', { method: 'POST', body: f });
  return /__Host-gi_equipa=[a-f0-9]{64}/.exec(r.headers.get('Set-Cookie'))[0];
}

/* A ação de conta do back office, como o guião a manda.
   Recebe: env; cookie; id — a conta; valor — o email novo.
   Devolve: a promessa de {status, ...o JSON}. */
const mudarEmail = (env, cookie, id, valor) => resp(pedirAoWorker(env, '/api/equipa/pessoas/' + id + '/acao', {
  method: 'POST', headers: Object.assign({ Cookie: cookie }, DO_BACK_OFFICE),
  body: JSON.stringify({ acao: 'email', motivo: 'a pessoa escreveu a dizer que mudou de email', valor }),
}));

// Recebe: env; id. Devolve: a promessa da linha da conta.
const linha = (env, id) => env.DB.prepare('SELECT email, email_verified_at, sess_epoch FROM users WHERE id = ?').bind(id).first();

describe('mudar o email no back office', () => {
  test('o novo fica por confirmar, a confirmação vai para o novo e o aviso para o antigo; as sessões ficam', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const v = await conta(env, 'Vera');
    await env.DB.prepare('UPDATE users SET email_verified_at = ? WHERE id = ?').bind(Date.now() - 90 * 86400000, v.id).run();
    const antes = await linha(env, v.id);
    const enviados = resend();

    const r = await mudarEmail(env, cookie, v.id, 'Vera.Nova@Exemplo.pt');
    assert.equal(r.status, 200, JSON.stringify(r));
    const depois = await linha(env, v.id);
    assert.equal(depois.email, 'vera.nova@exemplo.pt');
    assert.equal(depois.email_verified_at, null, 'o email novo não fica dado como confirmado');
    assert.equal(depois.sess_epoch, antes.sess_epoch, 'as sessões ficam');
    assert.equal((await pedir(env, v, '/api/me')).status, 200, 'a sessão de antes continua a valer');
    assert.equal((await resp(pedir(env, v, '/api/me'))).emailConfirmado, false, 'e a app diz que falta confirmar');

    assert.deepEqual(enviados.map((e) => e.to[0]).sort(), [v.email, 'vera.nova@exemplo.pt'].sort(), 'dois emails, um a cada endereço');
    const confirmacao = enviados.find((e) => e.to[0] === 'vera.nova@exemplo.pt');
    const t = (/\?confirmar=([a-f0-9]{64})/.exec(confirmacao.text) || [])[1];
    assert.ok(t, 'a confirmação leva a ligação');
    assert.ok(confirmacao.text.startsWith('Confirma o teu email'));
    const aviso = enviados.find((e) => e.to[0] === v.email);
    assert.equal(aviso.subject, 'O email da tua conta mudou');
    assert.match(aviso.text, /vera\.nova@exemplo\.pt/, 'o aviso diz para onde passou');
    assert.match(aviso.text, /Se não foste tu a pedir, responde a este email/);
    assert.doesNotMatch(aviso.text, /ignora/, 'o aviso não manda ignorar');

    const rasto = await env.DB.prepare("SELECT detalhe FROM audit_log WHERE acao = 'conta.email.feito'").first();
    assert.match(rasto.detalhe, /pedido de confirmação ao novo enviado; aviso ao antigo enviado/, rasto.detalhe);
    assert.match(r.resultado, /por confirmar/);

    // a ligação do email confirma o endereço novo
    const ok = await pedir(env, null, '/api/auth/confirmar', 'POST', { t });
    assert.equal(ok.status, 200);
    assert.ok((await linha(env, v.id)).email_verified_at > 0, 'confirmado pela ligação');
  });

  test('sem correio (um servidor local), muda à mesma e o rasto diz que os emails não saíram', async () => {
    const env = ambiente({ ENV_NAME: undefined, ASSETS: { fetch: async () => new Response('', { status: 404 }) } });
    const cookie = await sessaoDoMaster(env);
    const v = await conta(env, 'Rui');
    const r = await mudarEmail(env, cookie, v.id, 'rui.novo@exemplo.pt');
    assert.equal(r.status, 200);
    assert.match(r.resultado, /pedido de confirmação ao novo não enviado \(sem RESEND_API_KEY\); aviso ao antigo não enviado \(sem RESEND_API_KEY\)/);
    assert.equal((await linha(env, v.id)).email_verified_at, null);
    assert.ok(await env.DB.prepare('SELECT 1 FROM email_verifications WHERE user_id = ? AND email = ? AND used_at IS NULL').bind(v.id, 'rui.novo@exemplo.pt').first(),
      'a ligação de confirmação existe na mesma');
  });

  test('o mesmo email que a conta já tem não mexe em nada', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const v = await conta(env, 'Ana');
    await env.DB.prepare('UPDATE users SET email_verified_at = 1 WHERE id = ?').bind(v.id).run();
    const enviados = resend();
    const r = await mudarEmail(env, cookie, v.id, v.email.toUpperCase());
    assert.equal(r.status, 400);
    assert.equal((await linha(env, v.id)).email_verified_at, 1, 'continua confirmado');
    assert.deepEqual(enviados, []);
  });

  test('as ligações de repor ainda por usar ficam anuladas: foram para o endereço antigo', async () => {
    const env = producao();
    const cookie = await sessaoDoMaster(env);
    const v = await conta(env, 'Rui');
    const agora = Date.now();
    await env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind('a'.repeat(64), v.id, agora, agora + 3600000).run();
    resend();
    const r = await mudarEmail(env, cookie, v.id, 'rui.novo@exemplo.pt');
    assert.equal(r.status, 200, JSON.stringify(r));
    const l = await env.DB.prepare('SELECT used_at FROM password_resets WHERE token_hash = ?').bind('a'.repeat(64)).first();
    assert.ok(l.used_at > 0, 'a ligação pedida antes da troca já não serve');
  });
});

describe('as cartas', () => {
  test('o aviso ao antigo: para onde passou, e o que fazer se não foi a pessoa', () => {
    const c = correio.cartaEmailMudou('novo@exemplo.pt');
    assert.equal(c.assunto, 'O email da tua conta mudou');
    assert.match(c.texto, /mudou deste endereço para novo@exemplo\.pt\./);
    assert.match(c.html, /<strong>novo@exemplo\.pt<\/strong>/);
    assert.match(c.texto, /responde a este email/);
    assert.equal(correio.cartaEmailMudou('<b>x</b>@y.pt').html.includes('<b>x</b>'), false, 'o endereço vai escapado');
  });

  test('a confirmação depois de uma mudança diz que o email mudou, e a de uma conta nova fica como era', () => {
    const mudou = correio.cartaConfirmarEmail('https://app.rendorium.com/?confirmar=' + 'a'.repeat(64), true);
    assert.match(mudou.texto, /O email da tua conta no Rendorium passou a ser este/);
    assert.doesNotMatch(mudou.texto, /Criaste uma conta/);
    const nova = correio.cartaConfirmarEmail('https://app.rendorium.com/?confirmar=' + 'a'.repeat(64));
    assert.match(nova.texto, /Criaste uma conta no Rendorium com este email/);
  });
});
