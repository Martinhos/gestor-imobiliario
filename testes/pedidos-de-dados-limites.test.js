// Os pedidos sobre os dados pessoais e a cópia, do lado de quem os tenta partir
// (KAN-525, KAN-523): os cargos rota a rota, o que não pode sair do back office,
// o que apaga uma conta, e dois envios ao mesmo tempo.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { handleInteraction } from '../worker/src/discord.js';
import { ambiente, conta, pedir, resp, auditoria, casa, registo, estado, desligar, cargo, darCargo } from './lib/api.js';
import { MASTER, SUPORTE, ADMIN, DEV, ADMIN_E_DEV, SUPORTE_E_DEV, COMERCIAL, MARKETING, SEM_CARGO, chamar, corpoDe } from './lib/equipa.js';
import { autorizarConta, abrirLeitura, aoWorker } from './lib/leitura.js';
import { copiaDaConta, podarCopias } from '../worker/src/lib/copia-dos-dados.js';
import { rotasEstado } from '../worker/src/rotas/estado.js';

const producao = (x) => ambiente(Object.assign({ ENV_NAME: '' }, x));
const rota = async (env, eu, id, acao, corpo) => corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));
const pedirDados = (env, q, direito, texto) => resp(pedir(env, q, '/api/tickets/dados', 'POST', { direito, texto: texto || 'x', context: 'v' }));
const naApp = async (env, q, id) => (await resp(pedir(env, q, '/api/tickets'))).tickets.find((t) => t.id === id);
const escrever = (env, q, id, texto, reabrir) => resp(pedir(env, q, '/api/tickets/' + id + '/mensagens', 'POST', { texto, reabrir }));
const MOTIVO = { motivo: 'pediu no pedido' };
const noR2 = (env) => [...env.FILES.m.keys()].filter((k) => k.startsWith('copias-da-conta/'));
async function com(direito, eu) {
  const env = producao(), A = await conta(env, 'Ana'), r = await pedirDados(env, A, direito);
  assert.equal(r.status, 201);
  if (eu) assert.equal((await rota(env, eu, r.id, 'atribuir')).status, 200);
  return { env, A, id: r.id };
}

describe('autorização', () => {
  test('a tabela dos cargos, rota a rota', async () => {
    const TODOS = { MASTER, ADMIN, SUPORTE, DEV, ADMIN_E_DEV, SUPORTE_E_DEV, COMERCIAL, MARKETING, SEM_CARGO };
    const ver = ['MASTER', 'ADMIN', 'SUPORTE', 'ADMIN_E_DEV', 'SUPORTE_E_DEV'], tratar = ['MASTER', 'ADMIN', 'ADMIN_E_DEV'];
    const erradas = [];
    for (const [n, eu] of Object.entries(TODOS)) {
      for (const [acao, direito, corpo, quem] of [
        ['atribuir', 'copia', {}, ver], ['nota', 'copia', { texto: 'n' }, ver], ['responder', 'copia', { texto: 'r' }, ver],
        ['fechar', 'copia', { texto: 'r' }, ver], ['prorrogar', 'copia', { motivo: 'dez anos de registos' }, ver],
        ['copia', 'copia', MOTIVO, tratar], ['apagar-conta', 'apagar', null, tratar]]) {
        const { env, A, id } = await com(direito, acao === 'atribuir' ? null : MASTER);
        const s = (await rota(env, eu, id, acao, corpo || { valor: A.email, motivo: 'pediu no pedido' })).status;
        if ((s === 200) !== quem.includes(n) || (s !== 200 && s !== 403)) erradas.push([n, acao, s]);
      }
      const { env, A, id } = await com('copia', MASTER);
      const s = (await chamar(env, eu, 'GET', '/api/equipa/pedidos/' + id)).status;
      if ((s === 200) !== ver.includes(n)) erradas.push([n, 'GET', s]);
      const normal = (await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 's', body: 'b' }))).id;
      for (const acao of ['juntar', 'separar', 'enviar-a-todos', 'nota', 'prorrogar', 'copia', 'apagar-conta']) {
        const s2 = (await rota(env, eu, normal, acao, { a: 'KAN-1', texto: 'x', motivo: 'dez anos de registos', valor: A.email })).status;
        const veUser = ['MASTER', 'SUPORTE', 'SUPORTE_E_DEV'].includes(n);
        if (!veUser && s2 !== 403) erradas.push([n, 'normal/' + acao, s2]);
        if (['copia', 'apagar-conta', 'prorrogar'].includes(acao) && s2 === 200) erradas.push([n, 'normal/' + acao, s2]);
      }
    }
    assert.deepEqual(erradas, []);
  });
  test('sessão da app no back office, e sessão da equipa na app: nada', async () => {
    const { env, A, id } = await com('copia', MASTER);
    env.ASSETS = { fetch: async () => new Response('x', { status: 404 }) };
    await rota(env, MASTER, id, 'copia', MOTIVO);
    const cp = (await naApp(env, A, id)).dados.copia;
    for (const c of ['/api/equipa/pedidos/' + id, '/api/equipa/pedidos']) {
      const r = await aoWorker(env, 'GET', 'https://equipa.rendorium.com' + c, { Authorization: 'Bearer ' + A.token, Cookie: '__Host-gi_sess=' + A.token });
      assert.notEqual(r.status, 200, c);
    }
    const s = await aoWorker(env, 'GET', 'https://app.rendorium.com/api/tickets/copias/' + cp.id, { Cookie: '__Host-gi_equipa=' + 'a'.repeat(64) });
    assert.equal(s.status, 401);
  });
  test('a vista só de leitura a sério: lista os pedidos, e a cópia dá 403', async () => {
    const env = producao({ ASSETS: { fetch: async () => new Response('x', { status: 404 }) } }), A = await conta(env, 'Ana');
    const id = (await pedirDados(env, A, 'copia')).id;
    await rota(env, ADMIN, id, 'atribuir'); await rota(env, ADMIN, id, 'copia', MOTIVO);
    const cp = (await naApp(env, A, id)).dados.copia;
    await resp(pedir(env, A, '/api/tickets', 'POST', { subject: 'Preciso de ajuda', body: 'Ajudem' }));
    await autorizarConta(env, A);
    const v = await abrirLeitura(env, MASTER, A.id);
    for (const c of ['/api/tickets/copias/', '/api//tickets/copias/', '/api/tickets//copias/']) {
      const r = await v.pedir('GET', c + cp.id);
      assert.ok([403, 404].includes(r.status), c + ' ' + r.status);
      assert.doesNotMatch(await r.text(), /owners/);
    }
    const sem = await v.pedir('GET', '/api/tickets/copias/' + cp.id, undefined, { semCabecalho: true });
    assert.equal(sem.status, 401);
  });
});

describe('fugas', () => {
  const guarda = { log: console.log, error: console.error, warn: console.warn }, rede = globalThis.fetch;
  afterEach(() => { Object.assign(console, guarda); globalThis.fetch = rede; });
  test('o id e a chave da cópia não aparecem na auditoria, nos registos, nos emails nem no back office', async () => {
    const { env, A, id } = await com('copia', ADMIN), saiu = [];
    env.RESEND_API_KEY = ['re', 'x'].join('_');
    globalThis.fetch = async (u, o) => { saiu.push(String(o && o.body)); return new Response('{}'); };
    for (const k of Object.keys(guarda)) console[k] = (...a) => saiu.push(a.join(' '));
    const r1 = await rota(env, ADMIN, id, 'copia', MOTIVO);
    const cp = (await naApp(env, A, id)).dados.copia;
    for (const c of ['/api/equipa/pedidos/' + id, '/api/equipa/pedidos', '/api/equipa/pessoas/' + A.id]) saiu.push(await (await chamar(env, MASTER, 'GET', c)).text());
    saiu.push(JSON.stringify(r1), JSON.stringify(await auditoria(env)), JSON.stringify((await env.DB.prepare('SELECT * FROM ticket_msgs').all()).results), JSON.stringify((await env.DB.prepare('SELECT * FROM tickets').all()).results));
    Object.assign(console, guarda);
    assert.ok(saiu.length > 5 && cp.id);
    for (const s of saiu) assert.ok(!s.includes(cp.id) && !s.includes('copias-da-conta'), s.slice(0, 200));
  });
  test('c.tudo não se alcança de fora', async () => {
    const env = producao(), A = await conta(env, 'Ana');
    await casa(env, A, 'h1'); await registo(env, 'h1', 'visit', 'v1', { propertyId: 'h1' }, A); await desligar(env, A, 'visits');
    for (const [p, m, h] of [['/api/state?tudo=true&tudo=1', 'GET', {}], ['/api/state', 'GET', { tudo: 'true', 'X-Tudo': '1' }]]) {
      const r = await resp(pedir(env, A, p, m, undefined, h));
      assert.ok(!(r.records || []).some((x) => x.kind === 'visit'), p);
    }
  });
  test('a casa em que só se colabora não vai na cópia, tenha o cargo o que tiver', async () => {
    const env = producao(), A = await conta(env, 'Ana'), C = await conta(env, 'Caio');
    await casa(env, C, 'h3', { name: 'X', ownerShares: { [C.id]: 100 }, matriz: 'SEGREDO-MATRIZ', price: 123456 });
    await registo(env, 'h3', 'contract', 'c1', { propertyId: 'h3', rent: 999, tenantIds: ['t1'], notes: 'SEGREDO-CT' }, C);
    await registo(env, 'h3', 'tenant', 't1', { name: 'Rui', nif: 'SEGREDO-NIF' }, C);
    await registo(env, 'h3', 'tx', 'x1', { propertyId: 'h3', amount: 5, notes: 'SEGREDO-TX' }, C);
    await darCargo(env, C, A, await cargo(env, C, 'Visitas', ['visit.view'], 'vis'), ['h3']);
    const st = JSON.stringify(await estado(env, A));
    assert.ok(st.includes('"h3"') && !st.includes('SEGREDO-TX'), 'na app vê a casa, com o que o cargo deixa');
    const cp = await copiaDaConta(env, A, 1, rotasEstado);
    for (const s of ['SEGREDO-MATRIZ', 'SEGREDO-CT', 'SEGREDO-NIF', 'SEGREDO-TX', C.email]) assert.ok(!cp.includes(s), s);
    assert.ok(!cp.includes('h3'));
  });
});

describe('apagar a conta', () => {
  test('a pessoa escreve «afinal não» depois de o pedido abrir, e a conta não se apaga sem se ler', async () => {
    const { env, A, id } = await com('apagar', ADMIN);
    const d = await corpoDe(await chamar(env, ADMIN, 'GET', '/api/equipa/pedidos/' + id));
    const ultima = (d.msgs.filter((m) => m.tipo === 'pessoa').pop() || {}).id || '';
    assert.equal((await escrever(env, A, id, 'Afinal não apaguem nada.')).status, 201);
    const r = await rota(env, ADMIN, id, 'apagar-conta', { valor: A.email, motivo: 'pediu no pedido', ultima });
    assert.equal(r.status, 409, 'deu ' + r.status);
  });
  test('concluído, repetido, e outra conta: nada se apaga', async () => {
    const { env, A, id } = await com('apagar', ADMIN), B = await conta(env, 'Bia');
    const c = { valor: A.email, motivo: 'pediu no pedido' };
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', { ...c, valor: B.email })).status, 400);
    await rota(env, ADMIN, id, 'fechar', { texto: 'x' });
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', c)).status, 409);
    await rota(env, ADMIN, id, 'reabrir');
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', c)).status, 200);
    assert.equal((await rota(env, ADMIN, id, 'apagar-conta', c)).status, 404);
    assert.equal((await env.DB.prepare('SELECT deleted_at FROM users WHERE id = ?').bind(B.id).first()).deleted_at, null);
  });
  test('o que fica depois: nenhuma tabela nem o R2 com o id dela, fora a lápide e o registo', async () => {
    const { env, A, id } = await com('copia', ADMIN); const ap = (await pedirDados(env, A, 'apagar', 'O MEU TEXTO')).id;
    await rota(env, ADMIN, id, 'copia', MOTIVO); await rota(env, ADMIN, ap, 'atribuir');
    assert.equal((await rota(env, ADMIN, ap, 'apagar-conta', { valor: A.email, motivo: 'a Ana pediu' })).status, 200);
    const sobra = [];
    for (const { name } of env.DB._db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()) {
      for (const r of env.DB._db.prepare('SELECT * FROM "' + name + '"').all()) { const s = JSON.stringify(r); if (s.includes(A.id) || s.includes(A.email) || s.includes('O MEU TEXTO') || s.includes(ap) || s.includes(id)) sobra.push(name + ' ' + s.slice(0, 260)); }
    }
    assert.deepEqual(sobra.filter((s) => !/^(users|audit_log|rate_limits) /.test(s)), []);
    assert.deepEqual([...env.FILES.m.keys()], []);
    assert.ok(!sobra.some((s) => s.startsWith('audit_log') && (s.includes(A.email) || s.includes('"Ana"') && s.includes('"quem":"' + A.id))));
  });
});

describe('prazos', () => {
  test('no dia que se escreveu à pessoa («até 12/01»), a cópia ainda se descarrega ao fim do dia', async () => {
    const real = Date.now;
    try {
      const { env, A, id } = await com('copia', ADMIN);
      const t0 = Date.UTC(2027, 0, 5, 10); Date.now = () => t0;
      const r = await rota(env, ADMIN, id, 'copia', MOTIVO), cp = (await naApp(env, A, id)).dados.copia;
      assert.deepEqual([r.ate, cp.ate], ['12/01/2027', '2027-01-12']);
      Date.now = () => Date.UTC(2027, 0, 12, 15);
      assert.equal((await pedir(env, A, '/api/tickets/copias/' + cp.id)).status, 200, 'às 15h do último dia');
    } finally { Date.now = real; }
  });
  test('depois de prorrogar, não se conclui em silêncio', async () => {
    const { env, id } = await com('copia', SUPORTE);
    assert.equal((await rota(env, SUPORTE, id, 'prorrogar', { motivo: 'São dez anos de registos.' })).status, 200);
    const r = await rota(env, SUPORTE, id, 'fechar', {});
    assert.equal(r.status, 400, 'deu ' + r.status + ' ' + (r.pedido || {}).status);
  });
  test('reaberto pela pessoa, não se conclui em silêncio', async () => {
    const { env, A, id } = await com('copia', SUPORTE);
    await rota(env, SUPORTE, id, 'fechar', { texto: 'Aqui está.' });
    assert.equal((await escrever(env, A, id, 'Falta metade.', true)).status, 201);
    const r = await rota(env, SUPORTE, id, 'fechar', { ultima: (await env.DB.prepare("SELECT id FROM ticket_msgs WHERE tipo = 'pessoa'").first()).id });
    assert.equal(r.status, 400, 'deu ' + r.status);
  });
  test('a poda com o R2 em baixo guarda a linha, e tira-a na noite seguinte', async () => {
    const { env, id } = await com('copia', ADMIN); await rota(env, ADMIN, id, 'copia', MOTIVO);
    const del = env.FILES.delete, fim = Date.now() + 8 * 86400000, e0 = console.error; console.error = () => {};
    env.FILES.delete = async () => { throw new Error('R2'); };
    assert.equal((await podarCopias(env, fim)).ok, false); env.FILES.delete = del; console.error = e0;
    assert.equal(noR2(env).length, 1);
    assert.deepEqual(await podarCopias(env, fim), { ok: true, apagadas: 1 });
    assert.equal(noR2(env).length, 0);
  });
});

describe('concorrência', () => {
  test('o segundo envio lê antes de o primeiro gravar e escreve depois: não fica ficheiro sem linha', async () => {
    const { env, id } = await com('copia', ADMIN), prep = env.DB.prepare.bind(env.DB);
    let uma = false;
    env.DB.prepare = (sql) => {
      const q = prep(sql);
      if (/^SELECT id, tamanho, created_at, expira_at FROM copias_de_dados WHERE ticket_id/.test(sql) && !uma) {
        uma = true;
        const bind = q.bind;
        q.bind = (...a) => { const x = bind(...a), first = x.first; x.first = async () => { const antes = await first(); assert.equal((await rota(env, MASTER, id, 'copia', MOTIVO)).status, 200); return antes; }; return x; };
      }
      return q;
    };
    const e0 = console.error; console.error = () => {};
    assert.ok([200, 500].includes((await rota(env, ADMIN, id, 'copia', MOTIVO)).status)); console.error = e0;
    const l = (await env.DB.prepare('SELECT chave FROM copias_de_dados').all()).results.map((r) => r.chave);
    await podarCopias(env, Date.now() + 30 * 86400000);
    assert.equal(l.length, 1);
    assert.equal(noR2(env).length, 0);
  });
  test('uma segunda cópia que falha a gravar-se deixa a primeira, já prometida, como estava', async () => {
    const { env, A, id } = await com('copia', ADMIN), e0 = console.error, put = env.FILES.put;
    await rota(env, ADMIN, id, 'copia', MOTIVO);
    const cp = (await naApp(env, A, id)).dados.copia;
    console.error = () => {}; env.FILES.put = async () => { throw new Error('R2'); };
    assert.equal((await rota(env, ADMIN, id, 'copia', MOTIVO)).status, 500);
    console.error = e0; env.FILES.put = put;
    assert.deepEqual((await naApp(env, A, id)).dados.copia, cp);
    assert.equal((await pedir(env, A, '/api/tickets/copias/' + cp.id)).status, 200);
  });
  test('uma primeira cópia que falha a gravar-se não fica anunciada', async () => {
    const { env, A, id } = await com('copia', ADMIN), e0 = console.error;
    console.error = () => {}; env.FILES.put = async () => { throw new Error('R2'); };
    assert.equal((await rota(env, ADMIN, id, 'copia', MOTIVO)).status, 500); console.error = e0;
    assert.equal((await naApp(env, A, id)).dados.copia, null);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) n FROM copias_de_dados').first()).n, 0);
  });
});

const PAR = generateKeyPairSync('ed25519');
const PUB = PAR.publicKey.export({ type: 'spki', format: 'der' }).subarray(-32).toString('hex');
async function discord(env, corpo) {
  const ts = String(Math.floor(Date.now() / 1000)), raw = JSON.stringify(Object.assign({ member: { roles: ['R'], user: { id: 'm1', username: 'x' } } }, corpo));
  return (await handleInteraction(new Request('https://x/api/discord', { method: 'POST', body: raw, headers: {
    'X-Signature-Ed25519': sign(null, Buffer.from(ts + raw), PAR.privateKey).toString('hex'), 'X-Signature-Timestamp': ts } }), env, { waitUntil() {} })).json();
}
const AMB = { ENV_NAME: '', DISCORD_PUBLIC_KEY: PUB, DISCORD_MASTER: 'm1' };

test('pelo Discord, um pedido de dados por tomar e sem resposta não se conclui', async () => {
  const env = ambiente(AMB), A = await conta(env, 'Ana'), id = (await pedirDados(env, A, 'apagar')).id;
  await discord(env, { type: 3, data: { custom_id: 'tk:fim:' + id } });
  const t = await env.DB.prepare('SELECT status, reply, assignee FROM tickets WHERE id = ?').bind(id).first();
  assert.notEqual(t.status, 'concluido');
});
