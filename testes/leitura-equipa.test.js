// A equipa vê a conta de uma pessoa como ela a vê, só para ler, enquanto a
// autorização dela vale (KAN-527). Só o suporte e o master abrem (no dev, só
// o master), com o motivo e o pedido a que responde; a entrada é por um
// bilhete de uso único, curto e preso ao host da app; a sessão de leitura dura
// 30 minutos fixos, só vale com o cookie dela e o cabeçalho certo, e nenhuma
// escrita passa, em nenhuma rota da matriz, com a base igual. Remover a
// autorização, os 30 minutos, o «Sair», a janela fechada e quem a abriu sair
// da equipa ou perder o cargo fecham a vista com a hora certa, e cada entrada
// e saída fica na auditoria. A sessão própria de quem é da equipa, no mesmo
// browser, fica intacta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { MASTER, SUPORTE, DEV, ADMIN, SEM_CARGO, SUPORTE_E_DEV, chamar, corpoDe } from './lib/equipa.js';
import { aoWorker, autorizarConta, pedirVista, gastarBilhete, abrirLeitura, linhasDe, MOTIVO_DO_PEDIDO } from './lib/leitura.js';
import { MATRIZ, montar, retrato, SEGREDO } from './lib/matriz-rotas.js';
import { pedirAutorizacao, aceitarAutorizacao, DURACAO_VISTA_MS } from '../worker/src/lib/autorizacao-equipa.js';
import { fecharVencidasComRasto } from '../worker/src/leitura.js';
import { getSessionUser } from '../worker/src/auth.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import worker from '../worker/src/index.js';
import { getEquipa, COOKIE as COOKIE_EQUIPA } from '../worker/src/equipa.js';

const HORA = 3600 * 1000;

/* A linha da vista na base.
   Recebe: env; id — o id da vista.
   Devolve: a promessa da linha. */
const vistaNaBase = (env, id) => env.DB.prepare('SELECT * FROM vistas_equipa WHERE id = ?').bind(id).first();

/* O JSON de uma Response, ou null.
   Recebe: r — a Response.
   Devolve: a promessa do objeto. */
const jsonDe = async (r) => { try { return await r.json(); } catch (e) { return null; } };

/* Um cenário com uma conta autorizada: o ambiente, a pessoa A (com um
   pedido) e uma conta M de quem é da equipa, com sessão própria da app.
   Recebe: extra (opcional) — o que se junta ao env.
   Devolve: a promessa de { env, A, M, pedidoId }. */
async function cenario(extra) {
  const env = ambiente(extra);
  const A = await conta(env, 'Ana ' + SEGREDO);
  const M = await conta(env, 'Mestre na app');
  await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'Não vejo a renda', body: 'Ajudem' }));
  const t = await env.DB.prepare('SELECT id FROM tickets WHERE user_id = ?').bind(A.id).first();
  assert.equal((await autorizarConta(env, A)).status, 201);
  return { env, A, M, pedidoId: t.id };
}

describe('quem abre a vista, e com quê', () => {
  test('só o suporte e o master abrem; os outros papéis levam 403 e nada abre', async () => {
    const { env, A } = await cenario();
    for (const eu of [DEV, ADMIN, SEM_CARGO]) {
      const r = await pedirVista(env, eu, A.id);
      assert.equal(r.status, 403, eu.nome);
    }
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM vistas_equipa').first()).n, 0);
    for (const eu of [SUPORTE, MASTER]) {
      const r = await pedirVista(env, eu, A.id);
      assert.equal(r.status, 201, eu.nome);
      assert.match(r.url, /^https:\/\/x\.pt\/leitura\/entrar\?b=[a-f0-9]{64}$/);
    }
  });

  test('no dev, só o master: quem tem o suporte e o dev não abre', async () => {
    const { env, A } = await cenario({ ENV_NAME: 'dev' });
    assert.equal((await pedirVista(env, SUPORTE_E_DEV, A.id)).status, 403);
    assert.equal((await pedirVista(env, SUPORTE, A.id)).status, 403);
    assert.equal((await pedirVista(env, MASTER, A.id)).status, 201);
  });

  test('sem autorização, com ela expirada ou removida, recusa', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    assert.equal((await pedirVista(env, SUPORTE, A.id)).status, 409, 'sem autorização');
    const velho = await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'Antigo', body: 'x' }));
    const ha8dias = Date.now() - 8 * 24 * HORA;
    await pedirAutorizacao(env, { userId: A.id, pedidoId: velho.id, quem: 's1', nome: 'Sofia', agora: ha8dias });
    await aceitarAutorizacao(env, A.id, velho.id, ha8dias);
    assert.equal((await pedirVista(env, SUPORTE, A.id)).status, 409, 'expirada');
    const { pedidoId } = await autorizarConta(env, A);
    await resp(pedir(env, A, '/api/conta/autorizacao-equipa/' + pedidoId, 'DELETE'));
    assert.equal((await pedirVista(env, SUPORTE, A.id)).status, 409, 'removida');
    // a ficha diz porquê
    const f = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pessoas/' + A.id));
    assert.equal(f.leitura.pode, false);
    assert.match(f.leitura.porque, /não autorizou/);
    assert.equal(f.leitura.autorizacao, null);
  });

  test('o motivo é o do pedido para ver a conta (KAN-527-7); o pedido tem de ser da pessoa; sem isto, nem auditoria nem vista', async () => {
    const { env, A, pedidoId } = await cenario();
    const B = await conta(env, 'Bruno');
    await resp(pedir(env, B, '/api/tickets', 'POST', { subject: 'Outro', body: 'x' }));
    const deB = (await env.DB.prepare('SELECT id FROM tickets WHERE user_id = ?').bind(B.id).first()).id;
    assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'Ver o erro', pedidoId: deB })).status, 400);
    assert.equal((await linhasDe(env, 'conta.ver')).length, 0);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM vistas_equipa').first()).n, 0);
    // com o motivo do pedido, «Ver a conta» já não o pede: o que vier no corpo não conta
    const r = await pedirVista(env, SUPORTE, A.id, { pedidoId });
    assert.equal(r.status, 201, JSON.stringify(r));
    const [l] = await linhasDe(env, 'conta.ver');
    assert.equal(l.quem, 's1');
    assert.equal(l.alvo, A.id);
    const v = await env.DB.prepare('SELECT * FROM vistas_equipa').first();
    // a linha leva os ids e o motivo (texto da equipa); o assunto do pedido (texto da pessoa) não se copia
    assert.equal(l.detalhe, 'vista ' + v.id + ' · pedido ' + pedidoId + ' · ' + MOTIVO_DO_PEDIDO);
    assert.doesNotMatch(l.detalhe, /Não vejo|Preciso de ajuda/);
    assert.equal(v.pedido_id, String(pedidoId));
    assert.equal(v.motivo, MOTIVO_DO_PEDIDO);
    // a pessoa vê o nome, sem o motivo nem o pedido
    const lista = await resp(pedir(env, A, '/api/conta/autorizacao-equipa'));
    assert.deepEqual(Object.keys(lista.vistas[0]).sort(), ['fimAt', 'inicioAt', 'nome']);
    assert.equal(lista.vistas[0].nome, 'Sofia');
    // a ficha do back office traz o motivo e o pedido
    const f = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pessoas/' + A.id));
    assert.equal(f.leitura.vistas[0].motivo, MOTIVO_DO_PEDIDO);
    assert.equal(f.leitura.vistas[0].pedidoId, String(pedidoId));
    assert.equal(f.leitura.autorizacoes[0].motivo, MOTIVO_DO_PEDIDO);
    assert.equal(f.leitura.pode, true);
  });

  test('uma autorização de antes da 0044, sem motivo, ainda o pede, de 5 caracteres ou mais', async () => {
    const { env, A, pedidoId } = await cenario();
    await env.DB.prepare('UPDATE autorizacoes_equipa SET motivo = NULL').run();
    assert.equal((await pedirVista(env, SUPORTE, A.id, { pedidoId })).status, 400);
    assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'abc', pedidoId })).status, 400);
    assert.equal((await linhasDe(env, 'conta.ver')).length, 0);
    assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'Ver o erro da renda', pedidoId })).status, 201);
    const [l] = await linhasDe(env, 'conta.ver');
    assert.match(l.detalhe, / · Ver o erro da renda$/);
    assert.equal((await env.DB.prepare('SELECT motivo FROM vistas_equipa').first()).motivo, 'Ver o erro da renda');
  });

  test('sem a linha da auditoria não se abre nada', async () => {
    const { env, A } = await cenario();
    const preparar = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (sql) => {
      if (/INSERT INTO audit_log/.test(sql)) throw new Error('a auditoria caiu');
      return preparar(sql);
    };
    const r = await pedirVista(env, SUPORTE, A.id);
    env.DB.prepare = preparar;
    assert.equal(r.status, 500);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM vistas_equipa').first()).n, 0);
  });
});

describe('o bilhete', () => {
  test('o GET mostra e não gasta; o POST gasta uma vez só', async () => {
    const { env, A } = await cenario();
    const v = await pedirVista(env, SUPORTE, A.id);
    for (let i = 0; i < 2; i++) {
      const g = await aoWorker(env, 'GET', v.url);
      assert.equal(g.status, 200);
      const html = await g.text();
      assert.match(html, /Ver a conta de Ana SEGREDO-DE-A/);
      assert.match(html, /<form method="POST" action="\/leitura\/entrar">/);
      assert.equal(g.headers.get('Referrer-Policy'), 'no-referrer');
      assert.equal(g.headers.get('Cache-Control'), 'no-store, no-transform', 'sem cache e sem o beacon injetado pelo caminho');
    }
    const um = await gastarBilhete(env, v.url);
    assert.equal(um.status, 303);
    assert.equal(um.cache, 'no-store, no-transform', 'o 303 também, que leva o id da vista');
    assert.match(um.setCookie, /^__Host-gi_leitura=[a-f0-9]{64}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=(17\d\d|1800)$/);
    assert.match(um.location, /^\/\?leitura=[0-9a-f-]{36}$/);
    const dois = await gastarBilhete(env, v.url);
    assert.equal(dois.status, 410);
    assert.match(dois.texto, /já foi usada/);
    // a base só guarda os hashes
    const linha = await vistaNaBase(env, um.vistaId);
    assert.ok(!JSON.stringify(linha).includes(new URL(v.url).searchParams.get('b')));
    assert.ok(!JSON.stringify(linha).includes(um.token));
  });

  test('expira, e não passa noutro host', async () => {
    const { env, A } = await cenario();
    const v = await pedirVista(env, SUPORTE, A.id);
    const noutro = await gastarBilhete(env, v.url.replace('https://x.pt', 'https://outro.x.pt'));
    assert.equal(noutro.status, 410);
    assert.match(noutro.texto, /não existe/);
    await env.DB.prepare('UPDATE vistas_equipa SET bilhete_ate = ?').bind(Date.now() - 1).run();
    const tarde = await gastarBilhete(env, v.url);
    assert.equal(tarde.status, 410);
    assert.match(tarde.texto, /expirou/);
  });

  test('um formulário de outro sítio não entra', async () => {
    const { env, A } = await cenario();
    const v = await pedirVista(env, SUPORTE, A.id);
    for (const h of [{ Origin: 'https://mau.pt' }, { 'Sec-Fetch-Site': 'cross-site' }, { 'Sec-Fetch-Site': 'same-site' }]) {
      const r = await gastarBilhete(env, v.url, h);
      assert.equal(r.status, 403, JSON.stringify(h));
    }
    assert.equal((await gastarBilhete(env, v.url)).status, 303, 'o bilhete continua por gastar');
  });
});

describe('a sessão de leitura', () => {
  test('a identidade da conta vista só existe na /api/: fora dela o cabeçalho não é ninguém', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const h = { Cookie: '__Host-gi_leitura=' + L.token, 'X-Rendorium-Leitura': L.vistaId };
    const naApi = await getSessionUser(env, new Request(L.origem + '/api/me', { headers: h }));
    assert.equal(naApi && naApi.id, A.id);
    for (const c of ['/', '/equipa', '/t/entrar', '/paginas/x']) {
      assert.equal(await getSessionUser(env, new Request(L.origem + c, { headers: h })), null, c);
    }
  });

  test('com o cookie e o cabeçalho lê a conta da pessoa; sem um deles, não é ela', async () => {
    const { env, A, M } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const me = await jsonDe(await L.pedir('GET', '/api/me'));
    assert.equal(me.id, A.id);
    const st = await L.pedir('GET', '/api/state');
    assert.equal(st.status, 200);
    // só o cookie: não é ninguém, e com o gi_session de quem é da equipa é ele
    assert.equal((await L.pedir('GET', '/api/me', undefined, { semCabecalho: true })).status, 401);
    const proprio = await jsonDe(await L.pedir('GET', '/api/me', undefined, { semCabecalho: true, cookieExtra: 'gi_session=' + M.token }));
    assert.equal(proprio.id, M.id, 'a app normal, noutro separador, continua na conta dele');
    // o cabeçalho sem o cookie de leitura nunca cai para o gi_session nem para o Bearer
    assert.equal((await L.pedir('GET', '/api/me', undefined, { semCookie: true, cookieExtra: 'gi_session=' + M.token })).status, 401);
    assert.equal((await L.pedir('GET', '/api/me', undefined, { semCookie: true, cabecalhos: { Authorization: 'Bearer ' + M.token } })).status, 401);
    // outro id no cabeçalho
    assert.equal((await L.pedir('GET', '/api/me', undefined, { outroId: '00000000-0000-4000-8000-000000000000' })).status, 401);
    // a sessão de leitura não vale no back office
    assert.equal((await L.pedir('GET', '/api/equipa/eu')).status, 401);
  });

  test('ler a conta não gasta os travões da pessoa: os contadores são da vista', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    await env.DB.prepare('DELETE FROM rate_limits').run();
    assert.equal((await L.pedir('GET', '/api/conta/autorizacao-equipa')).status, 200);
    const ks = (await env.DB.prepare('SELECT k FROM rate_limits').all()).results.map((r) => r.k);
    assert.ok(ks.length > 0);
    for (const k of ks) assert.ok(k.startsWith('leitura:' + L.vistaId + ':'), k);
  });

  test('os anexos da conta abrem por GET com o cabeçalho; o cookie sozinho não abre nada, e nada se escreve', async () => {
    const m = await montar();
    const { env, A } = m;
    const h = await m.casa();
    const f = await m.anexo(h);
    const B = m.B;
    const hB = await m.casa(B);
    const fB = await m.anexo(hB, B);
    await autorizarConta(env, A);
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const ok = await L.pedir('GET', '/api/files/' + f);
    assert.equal(ok.status, 200);
    assert.equal((await L.pedir('GET', '/api/files/' + f, undefined, { semCabecalho: true })).status, 401, 'o cookie sozinho não é ninguém');
    assert.ok([403, 404].indexOf((await L.pedir('GET', '/api/files/' + fB)).status) > -1, 'o ficheiro de outra conta não abre');
    const antes = await retrato(env);
    for (const [metodo, caminho] of [['PUT', '/api/files/' + f + '?casa=' + h], ['DELETE', '/api/files/' + f], ['PUT', '/api/files/' + f + '/miniatura'], ['POST', '/api/files/' + f + '/prender?casa=' + h]]) {
      const r = await L.pedir(metodo, caminho, 'x');
      assert.equal(r.status, 403, metodo + ' ' + caminho);
    }
    assert.deepEqual(await retrato(env), antes);
  });
});

describe('nenhuma escrita passa, em nenhuma rota', () => {
  test('cada rota de escrita da matriz é recusada com a sessão de leitura, e a base fica igual', async () => {
    const m = await montar();
    await autorizarConta(m.env, m.A);
    const L = await abrirLeitura(m.env, MASTER, m.A.id);
    // o «Sair» da vista é a exceção, provada à parte mais abaixo
    const escritas = MATRIZ.filter((e) => e.tipo !== 'equipa' && e.rota !== 'POST /api/leitura/sair' && !/^(GET|HEAD) /.test(e.rota));
    assert.ok(escritas.length >= 80, 'rotas de escrita na matriz: ' + escritas.length);
    const passaram = [];
    for (const e of escritas) {
      let o = {};
      try { if (e.antes) await e.antes(m); if (e.criar) o = await e.criar(m, m.A); } catch (x) { o = {}; }
      let p;
      try { p = e.pedido(o, m.A, m); } catch (x) { p = [e.rota.split(' ')[0], e.rota.split(' ')[1].replace(/:\w+/g, 'x1')]; }
      const [metodo, caminho, corpo, cab] = p;
      if (metodo === 'GET' || metodo === 'HEAD') continue;
      const antes = await retrato(m.env);
      const r = await L.pedir(metodo, caminho, corpo, { cabecalhos: cab });
      const j = await jsonDe(r);
      if (r.status !== 403 || !j || j.erro !== 'so_leitura') passaram.push(e.rota + ' → ' + r.status);
      assert.deepEqual(await retrato(m.env), antes, e.rota + ': a base ficou igual');
    }
    assert.deepEqual(passaram, []);
  });

  test('cada leitura da matriz não escreve nada na base nem põe cookies, com os do rasto de quem é da equipa no browser', async () => {
    const m = await montar();
    await autorizarConta(m.env, m.A);
    const L = await abrirLeitura(m.env, MASTER, m.A.id);
    const leituras = MATRIZ.filter((e) => e.tipo !== 'equipa' && /^GET /.test(e.rota));
    assert.ok(leituras.length >= 20, 'leituras: ' + leituras.length);
    // a escolha do aparelho de quem é da equipa, mais recente do que qualquer uma da conta
    const doAparelho = 'rd_escolha=sim.' + (Date.now() + HORA) + '; rd_vis=' + 'ab'.repeat(16);
    const comCookie = [];
    for (const e of leituras) {
      let o = {};
      try { if (e.criar) o = await e.criar(m, m.A); } catch (x) { o = {}; }
      let p;
      try { p = e.pedido(o, m.A, m); } catch (x) { continue; }
      const antes = await retrato(m.env);
      const r = await L.pedir(p[0], p[1], undefined, { cabecalhos: p[3], cookieExtra: doAparelho });
      if (r.headers.get('Set-Cookie')) comCookie.push(e.rota);
      assert.deepEqual(await retrato(m.env), antes, e.rota + ': a leitura não escreveu');
    }
    assert.deepEqual(comCookie, [], 'nenhuma leitura pôs cookies');
  });

  test('o rasto, o consentimento e o Lab não abrem na vista, nem com um GET', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const doAparelho = 'rd_escolha=nao.' + (Date.now() + HORA) + '; rd_vis=' + 'cd'.repeat(16);
    const antes = await retrato(env);
    for (const caminho of ['/api/rasto/escolha', '/api/rasto', '/rasto', '/consentimento', '/api/qa', '/api/modelos', '/api/teste/contas',
      '/api//qa', '/api//qa/tickets', '/api//modelos', '//api/rasto/escolha', '/api//teste/contas']) {
      const r = await L.pedir('GET', caminho, undefined, { cookieExtra: doAparelho });
      const j = await jsonDe(r);
      assert.equal(r.status, 403, caminho);
      assert.equal(j && j.erro, 'so_leitura', caminho);
      assert.equal(r.headers.get('Set-Cookie'), null, caminho);
    }
    assert.deepEqual(await retrato(env), antes, 'a escolha do rasto da pessoa ficou como estava');
  });

  test('fora da API também: o consentimento, o rasto e os sair da app são recusados', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const antes = await retrato(env);
    for (const [metodo, caminho] of [['POST', '/consentimento'], ['POST', '/rasto'], ['POST', '/api/rasto'], ['POST', '/api/auth/logout'], ['POST', '/api/reports'], ['PATCH', '/api/me'], ['DELETE', '/api/me']]) {
      const r = await L.pedir(metodo, caminho, {});
      assert.equal(r.status, 403, metodo + ' ' + caminho);
    }
    assert.deepEqual(await retrato(env), antes);
  });
});

describe('a vista fecha, sempre com a hora certa', () => {
  test('remover a autorização corta no pedido seguinte; a saída fica na auditoria', async () => {
    const { env, A, pedidoId } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    assert.equal((await L.pedir('GET', '/api/me')).status, 200);
    const antes = Date.now();
    await resp(pedir(env, A, '/api/conta/autorizacao-equipa/' + pedidoId, 'DELETE'));
    assert.equal((await L.pedir('GET', '/api/me')).status, 401);
    const v = await vistaNaBase(env, L.vistaId);
    assert.ok(v.fim_at >= antes && v.fim_at <= Date.now());
    const [s] = await linhasDe(env, 'conta.ver.sair');
    assert.match(s.detalhe, /removeu a autorização · vista /);
    assert.equal(s.quem, 's1');
  });

  test('os 30 minutos cortam, e a vista fecha nos 30 minutos, não quando se reparou', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const inicio = Date.now() - DURACAO_VISTA_MS - 5 * 60 * 1000;
    await env.DB.prepare('UPDATE vistas_equipa SET inicio_at = ? WHERE id = ?').bind(inicio, L.vistaId).run();
    assert.equal((await L.pedir('GET', '/api/me')).status, 401);
    assert.equal((await vistaNaBase(env, L.vistaId)).fim_at, inicio + DURACAO_VISTA_MS);
    assert.match((await linhasDe(env, 'conta.ver.sair'))[0].detalhe, /30 minutos/);
  });

  test('a autorização que expira com a vista aberta fecha-a no fim dela', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const fim = Date.now() - 1000;
    await env.DB.prepare('UPDATE autorizacoes_equipa SET expira_at = ?').bind(fim).run();
    await env.DB.prepare('UPDATE vistas_equipa SET inicio_at = ?').bind(fim - 60000).run();
    assert.equal((await L.pedir('GET', '/api/me')).status, 401);
    assert.equal((await vistaNaBase(env, L.vistaId)).fim_at, fim);
  });

  test('sem mais pedidos, a lista da pessoa e o cron fecham as vistas vencidas com a hora certa', async () => {
    const { env, A } = await cenario();
    const L1 = await abrirLeitura(env, SUPORTE, A.id);
    const inicio = Date.now() - 2 * HORA;
    await env.DB.prepare('UPDATE vistas_equipa SET inicio_at = ? WHERE id = ?').bind(inicio, L1.vistaId).run();
    const lista = await resp(pedir(env, A, '/api/conta/autorizacao-equipa'));
    assert.equal(lista.vistas[0].fimAt, inicio + DURACAO_VISTA_MS);
    const L2 = await abrirLeitura(env, MASTER, A.id);
    await env.DB.prepare('UPDATE vistas_equipa SET inicio_at = ? WHERE id = ?').bind(inicio, L2.vistaId).run();
    assert.equal(await fecharVencidasComRasto(env, Date.now()), 1);
    assert.equal((await vistaNaBase(env, L2.vistaId)).fim_at, inicio + DURACAO_VISTA_MS);
    assert.equal((await linhasDe(env, 'conta.ver.sair')).length, 2);
  });

  test('um bilhete nunca usado não conta como 30 minutos de vista: fecha quando deixou de valer', async () => {
    const { env, A } = await cenario();
    const v = await pedirVista(env, SUPORTE, A.id);
    const linha = await env.DB.prepare('SELECT id, bilhete_ate FROM vistas_equipa').first();
    assert.equal(await fecharVencidasComRasto(env, linha.bilhete_ate + 1000), 1);
    assert.equal((await vistaNaBase(env, linha.id)).fim_at, linha.bilhete_ate);
    assert.match((await linhasDe(env, 'conta.ver.sair'))[0].detalhe, /o bilhete não chegou a ser usado/);
    assert.equal((await gastarBilhete(env, v.url)).status, 410);
  });

  test('suspender ou apagar a conta fecha a vista logo, com a saída na auditoria', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const r = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + A.id + '/acao', { acao: 'suspender', motivo: 'Fraude no pagamento' }));
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.ok((await vistaNaBase(env, L.vistaId)).fim_at > 0, 'fechada na hora da suspensão, sem esperar pelo próximo pedido');
    assert.match((await linhasDe(env, 'conta.ver.sair'))[0].detalhe, /a conta foi suspensa/);

    const B = await conta(env, 'Berta');
    assert.equal((await autorizarConta(env, B)).status, 201);
    const LB = await abrirLeitura(env, SUPORTE, B.id);
    await purgeAccount(env, B.id);
    /* a lista de quem viu sai com a conta (a Política, ponto 7): as linhas
       conta.ver e conta.ver.sair de B saem; as de A ficam */
    const deB = (await env.DB.prepare("SELECT acao FROM audit_log WHERE alvo = ? AND acao IN ('conta.ver', 'conta.ver.sair')").bind(B.id).all()).results;
    assert.deepEqual(deB, [], 'as linhas de quem viu a conta apagada saíram');
    assert.ok((await linhasDe(env, 'conta.ver')).some((l) => l.alvo === A.id), 'as de A ficam');
    assert.equal(await vistaNaBase(env, LB.vistaId), null, 'a vista sai com a conta');
  });

  test('uma falha da varredura no cron fica no op_log', async () => {
    const { env } = await cenario();
    const preparar = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (sql) => {
      if (/UPDATE vistas_equipa/.test(sql)) throw new Error('a base das vistas caiu');
      return preparar(sql);
    };
    const promessas = [];
    await worker.scheduled({ cron: '7 * * * *', scheduledTime: Date.now() }, env, { waitUntil(p) { promessas.push(p); } });
    await Promise.all(promessas);
    env.DB.prepare = preparar;
    const op = await env.DB.prepare("SELECT ok, detalhe FROM op_log WHERE op = 'vistas'").first();
    assert.ok(op, 'há a linha da falha');
    assert.equal(op.ok, 0);
    assert.match(op.detalhe, /a base das vistas caiu/);
  });

  test('o «Sair» só com o cookie fecha a vista, apaga o cookie de leitura e deixa a sessão da app intacta', async () => {
    const { env, A, M } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    const r = await L.pedir('POST', '/api/leitura/sair', undefined, { semCabecalho: true, cookieExtra: 'gi_session=' + M.token });
    assert.equal(r.status, 200);
    const j = await jsonDe(r);
    assert.deepEqual(j, { ok: true, fechou: true }, 'não devolve nada da conta');
    assert.equal(r.headers.get('Set-Cookie'), '__Host-gi_leitura=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0');
    assert.ok((await vistaNaBase(env, L.vistaId)).fim_at > 0);
    assert.match((await linhasDe(env, 'conta.ver.sair'))[0].detalhe, /«Sair»/);
    assert.equal((await L.pedir('GET', '/api/me')).status, 401);
    const proprio = await resp(pedir(env, M, '/api/me'));
    assert.equal(proprio.id, M.id, 'a sessão da app de quem é da equipa ficou');
    // uma segunda vez não fecha nada nem escreve
    const antes = await retrato(env);
    assert.deepEqual(await jsonDe(await L.pedir('POST', '/api/leitura/sair', undefined, { semCabecalho: true })), { ok: true, fechou: false });
    assert.deepEqual(await retrato(env), antes);
  });

  test('a janela fechada (o sendBeacon, sem cabeçalho) fecha com o seu porquê; de outra origem, não', async () => {
    const { env, A } = await cenario();
    const L = await abrirLeitura(env, SUPORTE, A.id);
    assert.equal((await L.pedir('POST', '/api/leitura/sair', undefined, { semCabecalho: true, cabecalhos: { Origin: 'https://mau.pt' } })).status, 403);
    assert.equal((await vistaNaBase(env, L.vistaId)).fim_at, null);
    await L.pedir('POST', '/api/leitura/sair?porque=janela', undefined, { semCabecalho: true });
    assert.match((await linhasDe(env, 'conta.ver.sair'))[0].detalhe, /janela da vista fechou/);
  });

  test('uma segunda vista no mesmo browser fecha a primeira', async () => {
    const { env, A } = await cenario();
    const L1 = await abrirLeitura(env, SUPORTE, A.id);
    const v2 = await pedirVista(env, SUPORTE, A.id);
    const g2 = await gastarBilhete(env, v2.url, { Cookie: '__Host-gi_leitura=' + L1.token });
    assert.equal(g2.status, 303);
    assert.ok((await vistaNaBase(env, L1.vistaId)).fim_at > 0);
    // o separador da primeira, já com o cookie novo, não lê a conta com o id antigo
    const r = await aoWorker(env, 'GET', L1.origem + '/api/me', { Cookie: '__Host-gi_leitura=' + g2.token, 'X-Rendorium-Leitura': L1.vistaId });
    assert.equal(r.status, 401);
  });

  test('quem a abriu sai da equipa, perde o cargo ou sai do back office: as vistas dele fecham', async () => {
    const { env, A } = await cenario();
    const novo = async (nome, cargos) => {
      const c = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/membros', { nome, cargos }));
      assert.ok(c.membro, JSON.stringify(c));
      return { id: c.membro.id, eu: { discordId: 'membro:' + c.membro.id, nome, papel: cargos[0], papeis: cargos } };
    };
    const s1 = await novo('Sara', ['suporte']);
    const L1 = await abrirLeitura(env, s1.eu, A.id);
    assert.equal((await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/membros/' + s1.id + '/remover', { motivo: 'Saiu da empresa' }))).status, 200);
    assert.ok((await vistaNaBase(env, L1.vistaId)).fim_at > 0, 'removido');
    assert.equal((await L1.pedir('GET', '/api/me')).status, 401);

    const s2 = await novo('Rui', ['suporte']);
    const L2 = await abrirLeitura(env, s2.eu, A.id);
    assert.equal((await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/membros/' + s2.id + '/cargos', { cargos: ['admin'], motivo: 'Mudou de área' }))).status, 200);
    assert.ok((await vistaNaBase(env, L2.vistaId)).fim_at > 0, 'perdeu o cargo');

    const s3 = await novo('Lia', ['suporte']);
    const L3 = await abrirLeitura(env, s3.eu, A.id);
    assert.equal((await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/membros/' + s3.id + '/cargos', { cargos: ['suporte', 'admin'], motivo: 'Mais uma área' }))).status, 200);
    assert.equal((await vistaNaBase(env, L3.vistaId)).fim_at, null, 'continua com o suporte: a vista fica');

    const saidas = await linhasDe(env, 'conta.ver.sair');
    assert.equal(saidas.length, 2);
    assert.match(saidas[0].detalhe, /removido da equipa/);
    assert.match(saidas[1].detalhe, /perdeu o cargo/);
  });
});

describe('perder o cargo pelo Discord também fecha as vistas', () => {
  const fetchReal = globalThis.fetch;
  /* Uma sessão de equipa do Discord por rever, no KV, e o Discord fingido a
     dizer os cargos de agora. Pede o back office com ela (getEquipa).
     Recebe: env; eu — a sessão; cargos — os do Discord agora.
     Devolve: a promessa da sessão que o getEquipa deu. */
  async function rever(env, eu, cargos) {
    const tok = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
    await env.SESSIONS.put('equipa:' + tok, JSON.stringify(Object.assign({ guildId: 'g1', desde: 1, verificadoEm: 1 }, eu)));
    globalThis.fetch = async (u) => String(u).endsWith('/guilds/g1/members/' + eu.discordId)
      ? new Response(JSON.stringify({ roles: cargos }), { status: 200 }) : new Response('{}', { status: 404 });
    try {
      return await getEquipa(env, new Request('https://x.pt/api/equipa/eu', { headers: { Cookie: COOKIE_EQUIPA + '=' + tok } }));
    } finally {
      globalThis.fetch = fetchReal;
    }
  }
  const LISTAS = { DISCORD_BOT_TOKEN: 'bot', DISCORD_MASTER: 'c-master', DISCORD_ADMINS: 'c-admin', DISCORD_SUPORTE: 'c-suporte', DISCORD_DEVS: 'c-dev' };

  test('na produção: de suporte e admin a só admin, a vista dele fecha com a saída na auditoria', async () => {
    const { env, A } = await cenario(Object.assign({ ENV_NAME: undefined }, LISTAS));
    const eu = { discordId: 'sa1', nome: 'Sónia', papel: 'suporte', papeis: ['admin', 'suporte'] };
    const L = await abrirLeitura(env, eu, A.id);
    const s = await rever(env, eu, ['c-admin']);
    assert.deepEqual(s && s.papeis, ['admin'], 'a sessão de equipa continua, só com o admin');
    assert.ok((await vistaNaBase(env, L.vistaId)).fim_at > 0);
    assert.equal((await L.pedir('GET', '/api/me')).status, 401);
    assert.match((await linhasDe(env, 'conta.ver.sair'))[0].detalhe, /perdeu o cargo/);
  });

  test('no dev, de master a suporte e dev: o suporte não abre contas no dev, a vista fecha', async () => {
    const { env, A } = await cenario(Object.assign({ ENV_NAME: 'dev' }, LISTAS));
    const eu = { discordId: 'm9', nome: 'Mia', papel: 'master', papeis: ['master', 'dev', 'suporte'] };
    const L = await abrirLeitura(env, eu, A.id);
    const s = await rever(env, eu, ['c-suporte', 'c-dev']);
    assert.ok(s && s.papeis.indexOf('master') < 0 && s.papeis.indexOf('suporte') > -1, JSON.stringify(s && s.papeis));
    assert.ok((await vistaNaBase(env, L.vistaId)).fim_at > 0);
  });

  test('com um cargo que ainda abre contas aqui, a vista fica', async () => {
    const { env, A } = await cenario(Object.assign({ ENV_NAME: undefined }, LISTAS));
    const eu = { discordId: 'sa2', nome: 'Saulo', papel: 'master', papeis: ['master', 'suporte'] };
    const L = await abrirLeitura(env, eu, A.id);
    await rever(env, eu, ['c-suporte']);
    assert.equal((await vistaNaBase(env, L.vistaId)).fim_at, null);
  });
});

describe('o dev, com a porta fechada', () => {
  /* Os assets fingidos: o «/» dá uma shell pequena, e contam-se os pedidos.
     Devolve: { pedidos, fetch }. */
  const assets = () => {
    const pedidos = [];
    return { pedidos, fetch: async (r) => { pedidos.push(new URL(r.url).pathname); return new Response('<!doctype html><title>app</title>', { status: 200, headers: { 'Content-Type': 'text/html' } }); } };
  };

  test('o bilhete passa a porta sozinho, e a vista só com o cookie de leitura (a API só com o cabeçalho)', async () => {
    const a = assets();
    const { env, A } = await cenario({ ENV_NAME: 'dev', PORTA_DEV: 'fechada', TESTE_CHAVE: 'chave-das-ligacoes', ASSETS: a });
    const v = await pedirVista(env, MASTER, A.id);
    assert.equal(v.status, 201);
    const pag = await aoWorker(env, 'GET', v.url);
    assert.equal(pag.status, 200, 'a página do bilhete abre sem sessão de teste');
    assert.match(await pag.text(), /Abrir a vista/);
    // sem nada, a porta fecha a app
    const fechada = await aoWorker(env, 'GET', 'https://x.pt/');
    assert.notEqual(fechada.status, 200);
    const g = await gastarBilhete(env, v.url);
    assert.equal(g.status, 303);
    const cookie = { Cookie: '__Host-gi_leitura=' + g.token };
    assert.equal((await aoWorker(env, 'GET', 'https://x.pt/?leitura=' + g.vistaId, cookie)).status, 200, 'a shell abre com o cookie');
    assert.equal((await aoWorker(env, 'GET', 'https://x.pt/api/me', Object.assign({ 'X-Rendorium-Leitura': g.vistaId }, cookie))).status, 200);
    assert.notEqual((await aoWorker(env, 'GET', 'https://x.pt/api/me', cookie)).status, 200, 'a API sem o cabeçalho não passa');
    // acabada a vista, a API deixa de a conhecer já (a porta das páginas
    // lembra-se da conferência uns segundos, como a das sessões de teste)
    await aoWorker(env, 'POST', 'https://x.pt/api/leitura/sair', Object.assign({ Origin: 'https://x.pt' }, cookie));
    assert.notEqual((await aoWorker(env, 'GET', 'https://x.pt/api/me', Object.assign({ 'X-Rendorium-Leitura': g.vistaId }, cookie))).status, 200);
  });

  test('um bilhete que não serve dá o 404 seco da porta, sem a página do Rendorium', async () => {
    const { env, A } = await cenario({ ENV_NAME: 'dev', PORTA_DEV: 'fechada', TESTE_CHAVE: 'chave-das-ligacoes', ASSETS: assets() });
    const v = await pedirVista(env, MASTER, A.id);
    const seco = (await aoWorker(env, 'GET', 'https://x.pt/')).status;
    const casos = ['https://x.pt/leitura/entrar', 'https://x.pt/leitura/entrar?b=' + 'f'.repeat(64)];
    for (const u of casos) {
      const r = await aoWorker(env, 'GET', u);
      assert.equal(r.status, seco, u);
      assert.doesNotMatch(await r.text(), /Rendorium|ligação|back office/i, u);
    }
    // gasto, o mesmo bilhete outra vez também dá o 404 seco (GET e POST)
    assert.equal((await gastarBilhete(env, v.url)).status, 303);
    assert.equal((await aoWorker(env, 'GET', v.url)).status, seco);
    assert.equal((await gastarBilhete(env, v.url)).status, seco);
  });
});
