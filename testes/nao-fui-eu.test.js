// O «Não fui eu» do email de confirmar: quem recebe o email de uma conta que
// não criou apaga-a. Abrir a ligação nunca apaga nada (há leitores de email
// que abrem todas), só o segundo pedido apaga, e uma conta com o email
// confirmado, ou com o email mudado pela equipa, nunca se apaga por aqui. As
// contas do servidor correm contra o SQL a sério (testes/lib/bd.js), com o
// fetch do Resend falso; o ecrã corre no arnês.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, casa, registo, comproprietario, estado } from './lib/api.js';
import { carregarTudo, repor } from './arnes.js';
import { handleApi } from '../worker/src/api.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';
import { cartaConfirmarEmail } from '../worker/src/lib/correio.js';
import { pedirConfirmacao } from '../worker/src/rotas/auth.js';

const DIA = 86400000;
const VER = '/api/auth/nao-fui-eu';
const APAGAR = '/api/auth/nao-fui-eu/apagar';
const fetchDeAntes = globalThis.fetch;
const errosDeAntes = console.error;
afterEach(() => { globalThis.fetch = fetchDeAntes; console.error = errosDeAntes; });
const app = carregarTudo();
afterEach(() => repor(app));

/* O Resend de faz-de-conta.
   Devolve: o array dos emails enviados ({to, subject, html, text}). */
function resendFalso() {
  const enviados = [];
  globalThis.fetch = async (url, op) => { enviados.push(JSON.parse(op.body)); return new Response('{"id":"e1"}', { status: 200 }); };
  return enviados;
}

// cada pedido vem de um IP novo, a não ser que se diga outro: o limite por IP não se mete
let ips = 0;

/* Um pedido à API, à espera do que ficou em fundo.
   Recebe: env; quem — a conta ({token}) ou null; rota; metodo; corpo; ip (opcional).
   Devolve: a promessa de {status, ...o JSON}. */
async function pede(env, quem, rota, metodo, corpo, ip) {
  const h = { 'CF-Connecting-IP': ip || '10.31.' + (++ips % 250) + '.' + ips, 'X-Rendorium-Token': '1', 'Content-Type': 'application/json' };
  if (quem) h.Authorization = 'Bearer ' + quem.token;
  const fundo = [];
  const r = await handleApi(new Request('https://app.x.pt' + rota, { method: metodo, headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) }),
    env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  let j = null;
  try { j = await r.json(); } catch (e) {}
  return Object.assign({ status: r.status }, j || {});
}
const post = (env, rota, t, ip) => pede(env, null, rota, 'POST', { t }, ip);

// A chave do «Não fui eu» dentro de um email. Recebe: email. Devolve: os 64 hex, ou null.
const chaveDe = (email) => (/[?&]nao-fui-eu=([a-f0-9]{64})/.exec(email.text) || [])[1] || null;

/* Alguém cria uma conta com o email de outra pessoa.
   Recebe: env; email (opcional).
   Devolve: a promessa de {quem: a conta de quem a criou, t: a chave do email, enviados}. */
async function usurpa(env, email = 'vitima@exemplo.pt') {
  const enviados = resendFalso();
  const r = await pede(env, null, '/api/auth/register', 'POST', { email, password: 'Forte#2026x', name: 'Outro', terms: TERMS_VERSION });
  assert.equal(r.status, 201);
  return { quem: { id: r.id, email, token: r.token }, t: chaveDe(enviados[0]), enviados };
}

// Recebe: env; id. Devolve: a promessa da linha da conta.
const linha = (env, id) => env.DB.prepare('SELECT email, name, deleted_at, email_verified_at FROM users WHERE id = ?').bind(id).first();

describe('KAN-394: o email de confirmar leva o «Não fui eu»', () => {
  const LIG = 'https://app.rendorium.com/?confirmar=' + 'a'.repeat(64);
  const NAO = 'https://app.rendorium.com/?nao-fui-eu=' + 'a'.repeat(64);

  test('em HTML são dois botões diferentes, e em texto as duas ligações por extenso', () => {
    const c = cartaConfirmarEmail(LIG);
    assert.match(c.html, new RegExp('<a [^>]*href="' + LIG.replace('?', '\\?') + '"[^>]*>Confirmar o email</a>'));
    const nao = new RegExp('<td class="rd-botao-sec"[^>]*><a [^>]*href="' + NAO.replace('?', '\\?') + '"[^>]*>Não fui eu</a>').exec(c.html);
    assert.ok(nao, 'o «Não fui eu» é o botão de contorno');
    assert.doesNotMatch(nao[0], /background/, 'sem o fundo do de confirmar');
    assert.ok(c.html.indexOf('>Confirmar o email<') < c.html.indexOf('>Não fui eu<'), 'o de confirmar vem primeiro');
    assert.ok(c.texto.includes('Confirmar o email:\n' + LIG));
    assert.ok(c.texto.includes('Não fui eu:\n' + NAO));
    for (const t of [c.html, c.texto]) assert.match(t, /Se não foste tu a criar esta conta, toca em «Não fui eu»\. Abre-se uma página onde podes apagá-la logo\./);
  });

  test('o email de uma mudança feita pela equipa não o leva, nem quando a pessoa pede outro', async () => {
    const c = cartaConfirmarEmail(LIG, true);
    for (const t of [c.html, c.texto]) {
      assert.doesNotMatch(t, /Não fui eu|nao-fui-eu/);
      assert.match(t, /Se não pediste esta mudança, responde a este email/);
    }
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const A = await conta(env, 'Ana');
    await env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo) VALUES (1, 'm', 'M', 'master', 'conta.email', ?)").bind(A.id).run();
    const enviados = resendFalso();
    assert.equal((await pede(env, A, '/api/me/confirmar/reenviar', 'POST')).status, 200);
    assert.doesNotMatch(enviados[0].text, /nao-fui-eu|Criaste uma conta/);
    assert.match(enviados[0].text, /O email da tua conta no Rendorium passou a ser este/);
  });
});

describe('KAN-394: abrir a ligação não apaga nada', () => {
  test('nem o GET da ligação, nem o GET das rotas, nem o pedido que a página faz ao abrir', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    const antes = JSON.stringify([await linha(env, quem.id), await env.DB.prepare('SELECT * FROM email_verifications').all()]);
    for (const rota of [VER, APAGAR]) {
      const r = await pede(env, null, rota + '?t=' + t, 'GET');
      assert.ok(r.status >= 400, rota + ' por GET deu ' + r.status);
    }
    for (let i = 0; i < 3; i++) assert.deepEqual(await post(env, VER, t), { status: 200, ok: true, email: 'vitima@exemplo.pt' });
    assert.equal(JSON.stringify([await linha(env, quem.id), await env.DB.prepare('SELECT * FROM email_verifications').all()]), antes, 'nada mudou na base');
    assert.equal((await pede(env, quem, '/api/me', 'GET')).status, 200, 'a conta continua a funcionar');
    assert.equal((await pede(env, null, '/api/auth/confirmar', 'POST', { t })).status, 200, 'e a ligação de confirmar continua a servir');
  });
});

describe('KAN-394: «Apagar a conta»', () => {
  test('apaga a conta, fecha as sessões de quem a criou, e o email fica livre', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    const { quem: outra } = await usurpa(env, 'outra@exemplo.pt');
    const noutroAparelho = await pede(env, null, '/api/auth/login', 'POST', { email: quem.email, password: 'Forte#2026x' });
    assert.equal(noutroAparelho.status, 200);
    await casa(env, quem, 'h1', { name: 'T1' });
    assert.deepEqual(await post(env, APAGAR, t), { status: 200, ok: true });
    const u = await linha(env, quem.id);
    assert.ok(u.deleted_at > 0);
    assert.equal(u.name, 'Conta apagada');
    assert.notEqual(u.email, quem.email);
    for (const s of [quem, noutroAparelho]) assert.equal((await pede(env, s, '/api/me', 'GET')).status, 401, 'a sessão já não vale');
    assert.equal((await pede(env, null, '/api/auth/login', 'POST', { email: quem.email, password: 'Forte#2026x' })).status, 401);
    assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM houses WHERE id = 'h1' AND deleted = 0").first()).n, 0, 'as casas dela saíram');
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM email_verifications WHERE email = ?').bind(quem.email).first()).n, 0, 'o email não fica guardado');
    assert.equal((await pede(env, outra, '/api/me', 'GET')).status, 200, 'a conta de outra pessoa não se mexe');
    assert.equal((await usurpa(env)).quem.email, 'vitima@exemplo.pt', 'e o dono do email pode criar a sua');
  });

  test('uma casa partilhada fica para o outro dono, com os registos e a quota inteira', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    const D = await conta(env, 'Dona');
    await casa(env, D, 'h1', { name: 'T2 Lisboa', ownerIds: [D.id, quem.id], ownerShares: { [D.id]: 60, [quem.id]: 40 } });
    await comproprietario(env, D, quem, ['h1']);
    await registo(env, 'h1', 'tx', 't1', { kind: 'expense', amount: 40, date: '2026-12-01' }, quem);
    assert.equal((await estado(env, quem)).houses.length, 1, 'quem usou o email via a casa');
    assert.equal((await post(env, APAGAR, t)).status, 200);
    const s = await estado(env, D);
    assert.equal(s.houses.length, 1, 'a casa continua');
    const h = JSON.parse((await env.DB.prepare("SELECT data FROM houses WHERE id = 'h1' AND deleted = 0").first()).data);
    assert.equal(h.name, 'T2 Lisboa');
    assert.deepEqual(h.ownerIds, [D.id]);
    assert.ok(!h.ownerShares || h.ownerShares[D.id] === 100, JSON.stringify(h.ownerShares));
    assert.equal(s.records.filter((r) => r.id === 't1' && !r.deleted).length, 1, 'e o movimento também');
  });

  test('se o apagar falhar, a ligação volta a servir e nada diz que ficou feito', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    const batch = env.DB.batch;
    const erros = [];
    console.error = (...a) => { erros.push(a.join(' ')); };
    env.DB.batch = async () => { throw new Error('D1 em baixo'); };
    const r = await post(env, APAGAR, t);
    env.DB.batch = batch;
    assert.equal(r.status, 500);
    assert.match(r.error, /Não foi possível apagar a conta agora\. Tenta outra vez/);
    assert.equal(erros.length, 1);
    assert.ok(!erros[0].includes(t), 'a chave não fica no registo');
    assert.equal((await linha(env, quem.id)).deleted_at, null);
    assert.equal((await post(env, APAGAR, t)).status, 200, 'à segunda apaga');
  });
});

describe('KAN-394: quando a ligação já não apaga', () => {
  /* As duas rotas recusam com o mesmo código, e a conta fica de pé.
     Recebe: env; t — a chave; estado — o fim do código; status; id (opcional) — a conta que tem de ficar.
     Devolve: a promessa da frase. */
  async function recusa(env, t, estadoDela, status, id) {
    const a = await post(env, VER, t), b = await post(env, APAGAR, t);
    for (const r of [a, b]) {
      assert.deepEqual([r.status, r.erro], [status, 'nao_fui_eu_' + estadoDela]);
      assert.deepEqual(Object.keys(r).sort(), ['erro', 'error', 'status'], 'sem o email de ninguém');
    }
    assert.equal(a.error, b.error);
    if (id) assert.equal((await linha(env, id)).deleted_at, null, 'a conta não se apagou');
    return a.error;
  }

  test('email já confirmado, pela ligação, pela Google ou pelo repor: nunca se apaga por aqui, e diz o que fazer', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    assert.equal((await pede(env, null, '/api/auth/confirmar', 'POST', { t })).status, 200);
    const frase = await recusa(env, t, 'confirmado', 409, quem.id);
    assert.match(frase, /Definições → Segurança → Apagar a conta/);
    assert.match(frase, /support@rendorium\.com/);
    // confirmado por outra via, com a ligação ainda por usar
    const { quem: q2, t: t2 } = await usurpa(env, 'dois@exemplo.pt');
    await env.DB.prepare('UPDATE users SET email_verified_at = 5 WHERE id = ?').bind(q2.id).run();
    await recusa(env, t2, 'confirmado', 409, q2.id);
    assert.equal((await pede(env, q2, '/api/me', 'GET')).status, 200, 'e a sessão continua');
  });

  test('confirmar e apagar ao mesmo tempo: só um dos dois ganha', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    const [c, a] = await Promise.all([pede(env, null, '/api/auth/confirmar', 'POST', { t }), post(env, APAGAR, t)]);
    assert.equal([c, a].filter((r) => r.status === 200).length, 1, c.status + ' e ' + a.status);
    const u = await linha(env, quem.id);
    assert.equal(!!u.deleted_at, a.status === 200);
    assert.ok(!(u.deleted_at && u.email_verified_at), 'nunca apagada e confirmada');
  });

  test('a conta já apagada, por esta ligação ou por quem a criou', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { t } = await usurpa(env);
    assert.equal((await post(env, APAGAR, t)).status, 200);
    assert.match(await recusa(env, t, 'apagada', 410), /Não precisas de fazer mais nada/);
    const { quem: q2, t: t2 } = await usurpa(env, 'dois@exemplo.pt');
    assert.equal((await pede(env, q2, '/api/me', 'DELETE', { confirm: 'APAGAR', password: 'Forte#2026x' })).status, 200);
    assert.match(await recusa(env, t2, 'velha', 410), /a conta pode já ter sido apagada/);
  });

  test('a ligação velha e uma chave inventada dizem o mesmo; cortada a meio, diz para a copiar inteira', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    await env.DB.prepare('UPDATE email_verifications SET expires_at = ?').bind(Date.now() - 1).run();
    const velha = await recusa(env, t, 'velha', 410, quem.id);
    assert.match(velha, /A ligação vale 7 dias/);
    assert.match(velha, /responde ao email que recebeste/);
    assert.equal(await recusa(env, 'c'.repeat(64), 'velha', 410), velha, 'não se diz a ninguém se há conta do outro lado');
    for (const mau of ['', 'abc', 'Z'.repeat(64), t.slice(0, 63), null]) for (const rota of [VER, APAGAR]) {
      const r = await post(env, rota, mau);
      assert.equal(r.status, 400, String(mau));
      assert.match(r.error, /não está completa/);
    }
  });

  test('com um email reenviado, o anterior aponta para o último, e o último apaga', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t: primeira } = await usurpa(env);
    const enviados = resendFalso();
    assert.equal((await pede(env, quem, '/api/me/confirmar/reenviar', 'POST')).status, 200);
    const ultima = chaveDe(enviados[0]);
    assert.ok(ultima && ultima !== primeira);
    assert.match(await recusa(env, primeira, 'substituida', 410, quem.id), /só o último serve/);
    assert.equal((await post(env, VER, ultima)).email, quem.email);
    assert.equal((await post(env, APAGAR, ultima)).status, 200);
    assert.equal((await post(env, VER, primeira)).status, 410);
  });

  test('uma conta com o email mudado pela equipa não se apaga, mesmo com a chave do email', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const A = await conta(env, 'Ana');
    await env.DB.prepare('UPDATE users SET created_at = ? WHERE id = ?').bind(Date.now() - 400 * DIA, A.id).run();
    await env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo) VALUES (1, 'm', 'M', 'master', 'conta.email', ?)").bind(A.id).run();
    const enviados = resendFalso();
    await pedirConfirmacao(env, { id: A.id, email: A.email, mudou: true }, 'https://app.x.pt');
    const t = /confirmar=([a-f0-9]{64})/.exec(enviados[0].text)[1];
    await recusa(env, t, 'velha', 410, A.id);
    // e a ligação de um email que já não é o da conta também não
    const { quem, t: t2 } = await usurpa(env);
    await env.DB.prepare("UPDATE users SET email = 'novo@exemplo.pt' WHERE id = ?").bind(quem.id).run();
    await recusa(env, t2, 'velha', 410, quem.id);
  });

  test('as tentativas têm o limite das outras rotas da entrada: 5 por IP em 15 minutos', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const { quem, t } = await usurpa(env);
    for (let i = 0; i < 5; i++) assert.equal((await post(env, i % 2 ? APAGAR : VER, 'd'.repeat(64), '10.99.0.1')).status, 410);
    for (const rota of [VER, APAGAR]) assert.equal((await post(env, rota, t, '10.99.0.1')).status, 429);
    assert.equal((await linha(env, quem.id)).deleted_at, null);
  });
});

describe('KAN-394: o ecrã «Não fui eu»', () => {
  const T = 'e'.repeat(64);
  const andar = () => new Promise((r) => setTimeout(r, 0));
  const ecra = () => app.document.getElementById('cwNaoFuiEu').innerHTML;

  /* Põe o ecrã como a ligação o abre, com o servidor de faz-de-conta.
     Recebe: responde — (rota) => o corpo, ou um Error para recusar.
     Devolve: a promessa das rotas pedidas, por ordem. */
  async function abre(responde) {
    const pedidos = [];
    app.api = (m, rota, corpo) => { pedidos.push([m, rota, corpo && corpo.t]); const r = responde(rota); return r instanceof Error ? Promise.reject(r) : Promise.resolve(r); };
    app.CW._naoFuiEu = { t: T, email: '' };
    app.CW.verNaoFuiEu();
    await andar();
    return pedidos;
  }

  test('ao abrir só pergunta: diz o email, o que acontece, e espera pelo toque', async () => {
    const pedidos = await abre(() => ({ ok: true, email: '<b>v</b>@exemplo.pt' }));
    assert.deepEqual(pedidos, [['POST', VER, T]], 'um pedido só, e não é o de apagar');
    const h = ecra();
    assert.match(h, /Não criaste esta conta\?/);
    assert.ok(h.includes('&lt;b&gt;v&lt;/b&gt;@exemplo.pt'), 'o email vai escapado');
    assert.match(h, /Não há volta atrás/);
    assert.match(h, /data-click="CW\.apagarNaoFuiEu\(\)">Apagar a conta</);
    assert.match(h, />Fui eu, manter a conta</);
  });

  test('o toque apaga uma vez, diz que ficou apagada, e fecha a sessão deste aparelho só se for dessa conta', async () => {
    for (const [email, sai] of [['Vitima@exemplo.pt', 1], ['minha@exemplo.pt', 0]]) {
      let saidas = 0;
      app.encerrarSessao = () => { saidas++; };
      app.CW.user = { id: 'U1', email };
      const pedidos = await abre(() => ({ ok: true, email: 'vitima@exemplo.pt' }));
      app.document.getElementById('cwnApagar').disabled = false;
      app.CW.apagarNaoFuiEu();
      app.CW.apagarNaoFuiEu();
      await andar();
      assert.deepEqual(pedidos.slice(1), [['POST', APAGAR, T]]);
      assert.match(ecra(), /Conta apagada[\s\S]*vitima@exemplo\.pt[\s\S]*foi apagada/);
      assert.equal(saidas, sai, email);
    }
  });

  test('cada recusa do servidor tem o seu título, e só uma falha passageira deixa tentar outra vez', async () => {
    const recusas = [['confirmado', 409, 'O email desta conta já está confirmado'], ['apagada', 410, 'Esta conta já foi apagada'],
      ['substituida', 410, 'Há um email mais recente'], ['velha', 410, 'Esta ligação já não serve']];
    for (const [cod, status, titulo] of recusas) {
      await abre(() => Object.assign(new Error('A frase do servidor.'), { status, erro: 'nao_fui_eu_' + cod }));
      assert.ok(ecra().includes('>' + titulo + '</h1>'), cod);
      assert.ok(ecra().includes('A frase do servidor.'));
      assert.doesNotMatch(ecra(), /Apagar a conta<|Tentar outra vez/, cod);
    }
    await abre(() => Object.assign(new Error('sem rede'), { semResposta: true }));
    assert.match(ecra(), /Sem ligação ao servidor[\s\S]*>Tentar outra vez</);
    await abre(() => Object.assign(new Error('Demasiadas tentativas. Espera uns minutos e tenta de novo.'), { status: 429 }));
    assert.match(ecra(), /Demasiadas tentativas[\s\S]*>Tentar outra vez</);
  });
});
