// O travão por conta e o aparelho conhecido: o travão por conta (30 em 15
// minutos) conta só as falhas, e passado o limite uma entrada com a
// palavra-passe certa só passa se vier de um aparelho onde esta conta já
// entrou (o cookie gi_aparelho, HttpOnly, assinado pelo servidor e preso à
// conta). Quem sabe o email de alguém já não o deixa à porta da própria conta
// no aparelho de sempre; um aparelho desconhecido continua travado, e sai
// pelo repor, que deixa o cookie. E o tempo não diz quem tem conta: uma
// entrada errada num email sem conta faz o mesmo trabalho que numa conta, e
// o repor responde antes de procurar a conta; o que se vê (o 409 do registo
// e a frase da conta só Google) fica como estava, por decisão. Contra o SQL
// a sério (testes/lib/bd.js).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto, createHash } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { entrarPelaGoogle } from '../worker/src/rotas/auth.js';
import { aparelhoConhecido, cookieDoAparelho, APARELHO_TTL } from '../worker/src/auth.js';
import { TERMS_VERSION } from '../worker/src/lib/http.js';

const PIMENTA = { PASS_PEPPER: 'pimenta-dos-testes' };

// Um POST à API como o index.js o faz, com o que fica em fundo esperado.
// Recebe: env; path; corpo; headers. Devolve: {status, json, cookies, aparelho}.
async function post(env, path, corpo, headers = {}) {
  const fundo = [];
  const r = await handleApi(new Request('https://app.x.pt' + path, {
    method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, headers), body: JSON.stringify(corpo),
  }), env, { waitUntil(p) { fundo.push(p); } });
  await Promise.all(fundo);
  let json = null;
  try { json = await r.json(); } catch (e) {}
  const cookies = r.headers.getSetCookie();
  const ap = cookies.find((c) => c.startsWith('gi_aparelho='));
  return { status: r.status, json, cookies, aparelho: ap ? ap.split(';')[0] : null, aparelhoInteiro: ap || null };
}

let ips = 0;
// Uma entrada de um IP novo (o travão por IP fica fora do caminho).
// Recebe: env; email; password; cookie (opcional). Devolve: o de post.
const entrar = (env, email, password, cookie) => post(env, '/api/auth/login', { email, password },
  Object.assign({ 'CF-Connecting-IP': '10.9.' + (Math.floor(++ips / 250) % 250) + '.' + (ips % 250) }, cookie ? { Cookie: cookie } : {}));

// n falhas de estranhos, de IPs diferentes, em paralelo.
// Recebe: env; email; n. Devolve: os estados por contagem.
async function falhas(env, email, n) {
  const rs = await Promise.all(Array.from({ length: n }, (_, i) => entrar(env, email, 'Errada#' + i)));
  const por = {};
  for (const r of rs) por[r.status] = (por[r.status] || 0) + 1;
  return por;
}

// Recebe: env; id. Devolve: o contador do travão por conta.
async function contador(env, id) {
  const r = await env.DB.prepare('SELECT n FROM rate_limits WHERE k = ?').bind('acct:' + id).first();
  return r ? r.n : null;
}

describe('o cookie do aparelho', () => {
  test('a entrada certa deixa-o: HttpOnly, Secure, SameSite=Lax, só nas rotas da entrada, 1 ano, sem o id nem o email', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const r = await entrar(env, A.email, 'Certa#2026');
    assert.equal(r.status, 200);
    assert.ok(r.cookies.some((c) => c.startsWith('gi_session=')), 'a sessão continua no seu cookie');
    assert.match(r.aparelhoInteiro, /^gi_aparelho=[0-9a-z]+\.[A-Za-z0-9_-]{43}; Path=\/api\/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000$/);
    assert.equal(APARELHO_TTL, 365 * 86400);
    assert.ok(!r.aparelho.includes(A.id) && !r.aparelho.toLowerCase().includes(A.email.split('@')[0]), 'sem dados pessoais em claro');
    // uma entrada errada não deixa nada
    assert.equal((await entrar(env, A.email, 'Errada#1')).aparelho, null);
  });

  test('o registo, a Google e o repor também o deixam', async () => {
    const env = ambiente(PIMENTA);
    const reg = await post(env, '/api/auth/register', { email: 'nova@exemplo.pt', password: 'Certa#2026', name: 'Nova', terms: TERMS_VERSION },
      { 'CF-Connecting-IP': '10.8.0.1' });
    assert.equal(reg.status, 201);
    assert.ok(reg.aparelho);
    const id = reg.json.id;
    assert.equal(await aparelhoConhecido(env, new Request('https://x/', { headers: { Cookie: reg.aparelho } }), id), true);
    // a Google
    const g = await entrarPelaGoogle({ env, request: new Request('https://app.x.pt/api/auth/google', { method: 'POST' }) },
      { sub: 'g-1', email: 'gui@exemplo.pt', name: 'Gui' });
    assert.equal(g.status, 200);
    assert.ok(g.headers.getSetCookie().some((c) => c.startsWith('gi_aparelho=')));
    // o repor confirmado
    const t = 'ab'.repeat(32);
    await env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(createHash('sha256').update(t).digest('hex'), id, Date.now(), Date.now() + 3600000).run();
    const rp = await post(env, '/api/auth/repor/confirmar', { t, password: 'Nova#20261' });
    assert.equal(rp.status, 200);
    assert.equal(await aparelhoConhecido(env, new Request('https://x/', { headers: { Cookie: rp.aparelho } }), id), true);
  });

  test('preso à conta: o de outra conta, um adulterado ou um expirado não servem; guarda até 5 contas', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const B = await conta(env, 'Bia', { pass: 'Certa#2027' });
    const deA = (await entrar(env, A.email, 'Certa#2026')).aparelho;
    const pedidoCom = (c) => new Request('https://x/', { headers: { Cookie: c } });
    assert.equal(await aparelhoConhecido(env, pedidoCom(deA), A.id), true);
    assert.equal(await aparelhoConhecido(env, pedidoCom(deA), B.id), false);
    // um carácter da assinatura trocado (o primeiro: o último tem bits que não contam)
    const mexido = deA.replace(/\.(.)/, (m, c) => '.' + (c === 'A' ? 'B' : 'A'));
    assert.equal(await aparelhoConhecido(env, pedidoCom(mexido), A.id), false);
    assert.equal(await aparelhoConhecido(env, pedidoCom(deA), A.id), true);
    // com outra pimenta (outro ambiente) não serve
    assert.equal(await aparelhoConhecido(ambiente({ PASS_PEPPER: 'outra' }), pedidoCom(deA), A.id), false);
    // expirado: a validade conta-se no servidor, não só no Max-Age
    const velho = await cookieDoAparelho(env, new Request('https://x/'), A.id, Date.now() - APARELHO_TTL * 1000 - 1000);
    assert.equal(await aparelhoConhecido(env, pedidoCom(velho.split(';')[0]), A.id), false);
    // as duas contas no mesmo aparelho
    const deAB = (await entrar(env, B.email, 'Certa#2027', deA)).aparelho;
    assert.equal(await aparelhoConhecido(env, pedidoCom(deAB), A.id), true);
    assert.equal(await aparelhoConhecido(env, pedidoCom(deAB), B.id), true);
    let c = deAB;
    for (let i = 0; i < 6; i++) {
      const X = await conta(env, 'X' + i, { pass: 'Certa#2026' });
      c = (await entrar(env, X.email, 'Certa#2026', c)).aparelho;
    }
    assert.equal(c.split('=')[1].split('~').length, 5, 'no máximo 5');
    assert.equal(await aparelhoConhecido(env, pedidoCom(c), A.id), false, 'a mais antiga saiu');
  });

  test('sem PASS_PEPPER não há cookie (nada assina) e a entrada funciona como antes', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const r = await entrar(env, A.email, 'Certa#2026');
    assert.equal(r.status, 200);
    assert.equal(r.aparelho, null);
    assert.equal(await cookieDoAparelho(env, new Request('https://x/'), A.id), null);
  });
});

describe('o travão por conta conta as falhas, e o aparelho conhecido passa', () => {
  test('o ataque do cartão: 40 falhas de estranhos, o dono no aparelho de sempre entra; num aparelho novo, 429', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Dono', { pass: 'Certa#2026' });
    const meu = (await entrar(env, A.email, 'Certa#2026')).aparelho;
    assert.deepEqual(await falhas(env, A.email, 40), { 401: 30, 429: 10 });
    assert.equal(await contador(env, A.id), 31);
    const tickets = (await env.DB.prepare("SELECT subject FROM tickets WHERE category = 'seguranca'").all()).results;
    assert.deepEqual(tickets.map((t) => t.subject), ['Limite atingido: tentativas de entrada numa conta · conta ' + A.id]);
    const novo = await entrar(env, A.email, 'Certa#2026');
    assert.equal(novo.status, 429);
    assert.match(novo.json.error, /^Demasiadas tentativas nesta conta\./);
    assert.match(novo.json.error, /Esqueci-me da palavra-passe/);
    const deSempre = await entrar(env, A.email, 'Certa#2026', meu);
    assert.equal(deSempre.status, 200, 'o dono no aparelho de sempre entra');
    // o atacante continua travado, e com o cookie do dono e a palavra-passe errada não entra
    assert.equal((await entrar(env, A.email, 'Errada#x')).status, 429);
    assert.equal((await entrar(env, A.email, 'Errada#y', meu)).status, 401);
  });

  test('o dono num aparelho novo sai pelo repor: a ligação confirmada deixa o cookie, e a entrada passa', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Dono', { pass: 'Certa#2026' });
    await falhas(env, A.email, 35);
    assert.equal((await entrar(env, A.email, 'Certa#2026')).status, 429);
    const t = 'cd'.repeat(32);
    await env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(createHash('sha256').update(t).digest('hex'), A.id, Date.now(), Date.now() + 3600000).run();
    const rp = await post(env, '/api/auth/repor/confirmar', { t, password: 'Nova#20261' });
    assert.equal(rp.status, 200);
    assert.ok(rp.aparelho);
    assert.equal((await entrar(env, A.email, 'Nova#20261', rp.aparelho)).status, 200);
  });

  test('só as falhas contam: uma entrada certa devolve o lugar que ocupou', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    for (let i = 0; i < 5; i++) assert.equal((await entrar(env, A.email, 'Errada#' + i)).status, 401);
    assert.equal(await contador(env, A.id), 5);
    for (let i = 0; i < 40; i++) assert.equal((await entrar(env, A.email, 'Certa#2026')).status, 200);
    assert.equal(await contador(env, A.id), 5, '40 entradas certas não gastam o travão');
  });

  test('o travão por IP continua a contar tudo, antes de conferir', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const ip = { 'CF-Connecting-IP': '10.7.7.7' };
    for (let i = 0; i < 10; i++) assert.equal((await post(env, '/api/auth/login', { email: A.email, password: 'Certa#2026' }, ip)).status, 200);
    assert.equal((await post(env, '/api/auth/login', { email: A.email, password: 'Certa#2026' }, ip)).status, 429);
  });
});

// O trabalho de um pedido: as instruções à D1 (o SQL de cada prepare) e os PBKDF2, contados.
// Recebe: env; fazer — a função que faz o pedido. Devolve: {sql, pbkdf2, r}.
async function medirTrabalho(env, fazer) {
  const sql = [];
  const prepare = env.DB.prepare.bind(env.DB);
  env.DB.prepare = (q) => { sql.push(String(q).replace(/\s+/g, ' ').trim()); return prepare(q); };
  const derivar = crypto.subtle.deriveBits;
  let pbkdf2 = 0;
  crypto.subtle.deriveBits = function (alg, ...resto) {
    if (alg && alg.name === 'PBKDF2') pbkdf2++;
    return derivar.call(this, alg, ...resto);
  };
  try {
    const r = await fazer();
    return { sql, pbkdf2, r };
  } finally {
    env.DB.prepare = prepare;
    crypto.subtle.deriveBits = derivar;
  }
}

describe('o tempo não diz quem tem conta (KAN-455, «Só o que não se vê»)', () => {
  test('uma entrada errada num email sem conta faz o mesmo trabalho que numa conta: as mesmas instruções à base e os mesmos cálculos', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const comConta = await medirTrabalho(env, () => entrar(env, A.email, 'Errada#1'));
    const semConta = await medirTrabalho(env, () => entrar(env, 'ninguem@exemplo.pt', 'Errada#1'));
    assert.equal(comConta.r.status, 401);
    assert.equal(semConta.r.status, 401);
    assert.deepEqual(semConta.r.json, comConta.r.json);
    assert.deepEqual(semConta.sql, comConta.sql, 'as mesmas instruções, pela mesma ordem');
    assert.ok(comConta.sql.some((q) => q.startsWith('INSERT INTO rate_limits')), 'o travão por conta escreve');
    assert.equal(comConta.pbkdf2, 2);
    assert.equal(semConta.pbkdf2, comConta.pbkdf2);
  });

  test('passado o limite, um email sem conta ouve o mesmo 429 de uma conta', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    for (const email of [A.email, 'ninguem@exemplo.pt']) {
      for (let i = 0; i < 30; i++) assert.equal((await entrar(env, email, 'Errada#' + i)).status, 401);
    }
    const a = await entrar(env, A.email, 'Errada#x');
    const n = await entrar(env, 'ninguem@exemplo.pt', 'Errada#x');
    assert.deepEqual([n.status, n.json], [a.status, a.json]);
    assert.equal(a.status, 429);
    const ts = (await env.DB.prepare("SELECT subject FROM tickets WHERE category = 'seguranca' ORDER BY subject").all()).results.map((x) => x.subject);
    assert.deepEqual(ts, ['Limite atingido: tentativas de entrada num email sem conta', 'Limite atingido: tentativas de entrada numa conta · conta ' + A.id]);
    const k = (await env.DB.prepare("SELECT k FROM rate_limits WHERE k LIKE 'acctx:%'").first()).k;
    assert.match(k, /^acctx:[0-9a-f]{64}$/, 'o email não fica em claro na base');
  });

  test('o repor responde antes de procurar a conta, de gravar e de mandar o email; com conta e sem conta, o mesmo trabalho até à resposta', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const A = await conta(env, 'Ana');
    // a procura da conta fica presa até se abrir a porta: a resposta não pode esperar por ela
    let abrir;
    const porta = new Promise((r) => { abrir = r; });
    const sql = [];
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (q) => {
      const texto = String(q).replace(/\s+/g, ' ').trim();
      sql.push(texto);
      const st = prepare(q);
      if (!/FROM users WHERE email/.test(texto)) return st;
      return { bind: (...a) => { const b = st.bind(...a); return { first: async () => { await porta; return b.first(); } }; } };
    };
    const antes = globalThis.fetch;
    const enviados = [];
    globalThis.fetch = async (url, opts) => {
      if (!String(url).startsWith('https://api.resend.com/')) throw new Error('fora do Resend: ' + url);
      enviados.push(JSON.parse(opts.body).to);
      return new Response('{"id":"x"}', { status: 200 });
    };
    const fundo = [];
    try {
      const pedido = async (email, ip) => {
        const desde = sql.length;
        let relogio;
        const r = await Promise.race([
          handleApi(new Request('https://app.x.pt/api/auth/repor', {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip }, body: JSON.stringify({ email }),
          }), env, { waitUntil(p) { fundo.push(p); } }),
          new Promise((pronto) => { relogio = setTimeout(() => pronto(null), 2000); }),
        ]);
        clearTimeout(relogio);
        if (!r) { abrir(); assert.fail('a resposta esperou pela procura da conta'); }
        return { status: r.status, json: await r.json(), sql: sql.slice(desde) };
      };
      const com = await pedido(A.email, '10.4.4.1');
      const sem = await pedido('ninguem@exemplo.pt', '10.4.4.2');
      assert.equal(com.status, 200);
      assert.deepEqual(sem.json, com.json);
      assert.deepEqual(sem.sql, com.sql, 'até à resposta, as mesmas instruções');
      assert.ok(!com.sql.some((q) => /password_resets|reporc|reporg/.test(q)), 'nada da conta antes da resposta');
      assert.equal(fundo.length, 2, 'o resto ficou em fundo');
      assert.deepEqual(enviados, [], 'a resposta saiu antes do envio');
      abrir();
      await Promise.all(fundo);
      assert.deepEqual(enviados, [[A.email]], 'em fundo, o email da conta sai (e só o dela)');
      assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM password_resets WHERE user_id = ?').bind(A.id).first()).n, 1);
    } finally {
      abrir();
      await Promise.all(fundo).catch(() => {});
      globalThis.fetch = antes;
      env.DB.prepare = prepare;
    }
  });

  test('o que se vê fica como estava (decisão do Martinho): o registo diz 409 e a conta só Google diz que entra com Google', async () => {
    const env = ambiente(PIMENTA);
    const A = await conta(env, 'Ana', { pass: 'Certa#2026' });
    const reg = await post(env, '/api/auth/register', { email: A.email, password: 'Outra#2026', name: 'X', terms: TERMS_VERSION }, { 'CF-Connecting-IP': '10.3.3.3' });
    assert.deepEqual([reg.status, reg.json && reg.json.error], [409, 'Já existe uma conta com este email.']);
    await env.DB.prepare("UPDATE users SET pass_hash = '', pass_salt = '' WHERE id = ?").bind(A.id).run();
    const g = await entrar(env, A.email, 'Qualquer#2026');
    assert.deepEqual([g.status, g.json && g.json.error], [401, 'Esta conta entra com o Google. Toca em «Continuar com o Google».']);
    const n = await entrar(env, 'ninguem@exemplo.pt', 'Qualquer#2026');
    assert.deepEqual([n.status, n.json && n.json.error], [401, 'Email ou palavra-passe errados.']);
  });
});
