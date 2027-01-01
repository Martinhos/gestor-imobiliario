// Os erros de produção no back office do dev (KAN-507,
// worker/src/lib/erros-de-producao.js). Dois ambientes, cada um com a sua base,
// e uma base da equipa comum: a produção escreve lá os erros sem dados de
// ninguém, o dev lê-os e pede o estado, e é a produção que o aplica.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { generateKeyPairSync, sign } from 'node:crypto';

import {
  limparErro, sitioDoErro, errosDeProducao, linhaDoErro, estadoAAplicar, acertarErrosDeProducao, publicarErro, DIAS_DEPOIS_DE_FECHADO,
} from '../worker/src/lib/erros-de-producao.js';
import { recordReport } from '../worker/src/lib/relatos.js';
import { handleInteraction } from '../worker/src/discord.js';
import { ambiente, conta } from './lib/api.js';
import { baseDaEquipa } from './lib/bd.js';
import { MASTER, ADMIN, DEV, SUPORTE, ADMIN_E_DEV, SUPORTE_E_DEV, chamar, corpoDe } from './lib/equipa.js';

const DIA = 86400000;
const erroDeSempre = console.error;
afterEach(() => { console.error = erroDeSempre; });

/* Os dois ambientes sobre a mesma base da equipa, com as consultas contadas.
   Devolve: { prod, dev, equipa, lidas } — lidas: o SQL que correu na base de cada um. */
function doisAmbientes() {
  console.error = () => {};
  const equipa = baseDaEquipa(), lidas = { prod: [], dev: [] };
  const conta1 = (base, onde) => new Proxy(base, {
    get: (b, k) => (k === 'prepare' ? (sql) => { onde.push(sql); return b.prepare(sql); } : typeof b[k] === 'function' ? b[k].bind(b) : b[k]),
  });
  const prod = ambiente({ ENV_NAME: undefined, EQUIPA_DB: equipa }), dev = ambiente({ ENV_NAME: 'dev', EQUIPA_DB: equipa });
  prod.DB = conta1(prod.DB, lidas.prod);
  dev.DB = conta1(dev.DB, lidas.dev);
  return { prod, dev, equipa, lidas };
}
const PILHA = 'TypeError: x\n    at abrir (https://rendorium.com/app/lista.js?v=160:42:7)\n    at https://rendorium.com/app/outra.js:1:1';
const erro = (env, msg, extra) => recordReport(env, null, 'client', msg || "Cannot read properties of undefined (reading 'nome')", PILHA, null, Object.assign({ versao: '160' }, extra));
const linhas = async (equipa) => (await equipa.prepare('SELECT * FROM erros_de_producao ORDER BY created_at').all()).results;
const bilhete = (env) => env.DB.prepare("SELECT * FROM tickets WHERE category <> 'user' LIMIT 1").first();
const rastoDe = async (env) => (await env.DB.prepare('SELECT quem, nome, papel, acao, alvo, detalhe FROM audit_log ORDER BY id').all()).results.map((l) => ({ ...l }));
const lista = async (env, eu, q) => corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pedidos', null, q || '?tipo=erros&estado=abertos'));
const R = (id) => '/api/equipa/erros-de-producao/' + id;
const pede = async (env, eu, id, estado) => corpoDe(await chamar(env, eu, 'POST', R(id), { estado }));
/* Quantos avisos saem para o Discord enquanto f corre.
   Recebe: env — ganha o endereço do canal; f — o que correr.
   Devolve: promessa do número. */
async function avisosDe(env, f) {
  const fetchDeSempre = globalThis.fetch;
  let n = 0;
  globalThis.fetch = async () => { n++; return new Response('{}'); };
  env.DISCORD_DEV_WEBHOOK = 'https://discord.test/api/webhooks/1/x';
  try { await f(); await new Promise((ok) => setTimeout(ok, 5)); } finally { globalThis.fetch = fetchDeSempre; }
  return n;
}
// põe o erro de produção no passado, para o que o dev pede ficar depois dele
const envelhece = async (prod, equipa, ms) => {
  await prod.DB.prepare('UPDATE tickets SET updated_at = updated_at - ?, created_at = created_at - ?').bind(ms, ms).run();
  await equipa.prepare('UPDATE erros_de_producao SET updated_at = updated_at - ?').bind(ms).run();
};
// põe o pedido do dev no passado, para o que acontecer a seguir ficar depois dele
const pedidoHa = (equipa, ms) => equipa.prepare('UPDATE erros_de_producao SET pedido_at = pedido_at - ?').bind(ms).run();

describe('KAN-507: a mensagem sai da produção sem dados de ninguém', () => {
  const N = ['123', '456', '789'].join(' ');
  for (const [nome, entra, sai] of [
    ['um erro comum fica inteiro', "Cannot read properties of undefined (reading 'nome')", "Cannot read properties of undefined (reading 'nome')"],
    ['os nomes técnicos ficam', "TypeError: Failed to execute 'appendChild' on 'Node'", "TypeError: Failed to execute 'appendChild' on 'Node'"],
    ['a base de dados fica', 'D1_ERROR: UNIQUE constraint failed: users.email: SQLITE_CONSTRAINT', 'D1_ERROR: UNIQUE constraint failed: users.email: SQLITE_CONSTRAINT'],
    ['o apóstrofo não abre aspas', "Can't find variable, it isn't there", "Can't find variable, it isn't there"],
    ['um nome', 'A conta de Ana Prova não abre', 'A conta de (nome) não abre'],
    ['um nome com partícula', 'Falhou Maria da Prova', 'Falhou (nome)'],
    ['um nome no começo', 'Ana não tem casa', '(nome) não tem casa'],
    ['um nome em maiúsculas', 'Falhou: JOSÉ PROVA', 'Falhou: (nome)'],
    ['um nome entre aspas', "Não há «Ana Prova» nem 'Rui'", "Não há «…» nem '(nome)'"],
    ['um texto entre aspas', 'Valor inválido: "casa da minha avó"', 'Valor inválido: "…"'],
    ['uma morada', 'Não achei Rua das Flores, n.º 12, 3.º esq.', 'Não achei (morada), 3.º esq.'],
    ['um código postal', 'sem freguesia em 1000-001', 'sem freguesia em (código postal)'],
    ['um email', 'falhou para ana@exemplo.pt', 'falhou para (email)'],
    ['um NIF', 'repetido: ' + N, 'repetido: (número)'],
    ['um IBAN', 'repetido: PT50 ' + ['0002', '0123', '1234', '5678', '9015', '4'].join(' '), 'repetido: (número)'],
    ['um valor', 'renda de 1 250,50 € repetida', 'renda de (valor) repetida'],
    ['uma data', 'nasceu a 01/02/1980', 'nasceu a (data)'],
    ['um token', 'GET /api/convite/' + 'ab'.repeat(32) + ' falhou', 'GET /api/convite/… falhou'],
    ['o texto que o JSON cita', 'Unexpected token, "ola ana" is not valid JSON', 'Unexpected token, "…" is not valid JSON'],
    ['mudanças de linha', 'linha um\n\n  linha dois', 'linha um linha dois'],
    ['nada', null, '(sem mensagem)'],
  ]) test(nome, () => assert.equal(limparErro(entra), sai));

  test('corta a 300 caracteres', () => assert.equal(limparErro('a b '.repeat(500)).length, 300));

  test('o que o corte do assunto deixou a meio não passa', () => {
    const linha = (fim) => linhaDoErro({ id: 'a', category: 'client', body: '', status: 'criado', created_at: 1, updated_at: 2, subject: ('falhou ' + 'a b '.repeat(40)).slice(0, 140 - fim.length) + fim }).mensagem;
    for (const fim of [' ana.prova@', ' ana.prov', ' 123 456 7', ' +351 912 3', ' "casa da minha av', ' «rua das fl']) {
      const m = linha(fim);
      assert.match(m, /^falhou a b .* …$/, fim);
      assert.doesNotMatch(m, /ana|\d|casa|rua|minha/, fim);
    }
    assert.equal(linhaDoErro({ id: 'a', category: 'client', subject: 'x is not a function' }).mensagem, 'x is not a function');
  });

  test('da pilha só saem o ficheiro e a linha do primeiro sítio', () => {
    assert.deepEqual(sitioDoErro(PILHA), { ficheiro: 'lista.js', linha: 42 });
    assert.deepEqual(sitioDoErro('at abrir (worker.mjs:7:1)'), { ficheiro: 'worker.mjs', linha: 7 });
    assert.deepEqual(sitioDoErro('sem sítio nenhum'), { ficheiro: null, linha: null });
    assert.deepEqual(sitioDoErro(null), { ficheiro: null, linha: null });
  });

  test('uma versão que não parece uma versão não passa', () => {
    const t = { id: 'a', category: 'client', subject: 'x', body: '', status: 'criado', created_at: 1, updated_at: 2 };
    assert.equal(linhaDoErro({ ...t, versao: '160' }).versao, '160');
    assert.equal(linhaDoErro({ ...t, versao: 'Ana Prova' }).versao, null);
    assert.equal(linhaDoErro({ ...t, versao: null }).versao, null);
    assert.deepEqual([linhaDoErro(t).n, linhaDoErro(t).pessoas], [1, 0]);
  });
});

describe('KAN-507: a produção passa os erros para a base da equipa', () => {
  test('uma linha por erro, sem a pilha, o contexto, a assinatura nem a conta', async () => {
    const { prod, equipa } = doisAmbientes();
    const ana = await conta(prod, 'Ana Prova');
    await recordReport(prod, null, 'client', 'Falhou a casa de Ana Prova', PILHA, ana.id, { versao: '160', contexto: 'ecrã casas' });
    await recordReport(prod, null, 'client', 'Falhou a casa de Ana Prova', PILHA, ana.id, { versao: '161' });
    const ls = await linhas(equipa), t = await bilhete(prod);
    assert.equal(ls.length, 1);
    assert.deepEqual({ ...ls[0], created_at: 0, updated_at: 0 }, {
      id: t.id, categoria: 'client', mensagem: 'Falhou a casa de (nome)', ficheiro: 'lista.js', linha: 42, versao: '161', n: 2, pessoas: 1,
      estado: 'criado', created_at: 0, updated_at: 0, pedido_estado: null, pedido_at: null, pedido_por: null, pedido_por_nome: null,
    });
    assert.equal(ls[0].updated_at, t.updated_at);
    const tudo = JSON.stringify(ls);
    for (const mau of ['Prova', 'ecrã', 'https', 'outra.js', ana.id, t.fingerprint]) assert.ok(!tudo.includes(mau), mau);
  });

  test('só os da app e do servidor, e só na produção', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await recordReport(prod, null, 'infra', 'a cópia falhou', '', null);
    await recordReport(prod, null, 'server', 'server em baixo', '', null);
    await recordReport(dev, null, 'client', 'erro do dev', '', null);
    await recordReport(ambiente({ ENV_NAME: 'percurso', EQUIPA_DB: equipa }), null, 'client', 'erro do percurso', '', null);
    assert.deepEqual((await linhas(equipa)).map((l) => l.mensagem), ['server em baixo']);
  });

  test('com a base da equipa em baixo, ou sem ligação, o erro fica guardado na mesma', async () => {
    const { prod } = doisAmbientes();
    const ditos = [];
    console.error = (x) => ditos.push(x);
    prod.EQUIPA_DB = { prepare() { throw new Error('em baixo'); } };
    await erro(prod);
    await erro(prod);
    assert.equal((await bilhete(prod)).n, 2);
    assert.ok(ditos.some((d) => /a base da equipa não ficou a par: em baixo/.test(d)));
    prod.EQUIPA_DB = undefined;
    await erro(prod);
    assert.equal((await bilhete(prod)).n, 3);
  });

  test('com o contexto de execução, corre à parte e quem chama não espera', async () => {
    const { prod, equipa } = doisAmbientes(), espera = [];
    await recordReport(prod, { waitUntil: (p) => espera.push(p) }, 'client', 'x is not a function', PILHA, null);
    assert.ok(espera.length >= 1);
    await Promise.all(espera);
    assert.equal((await linhas(equipa)).length, 1);
    // uma base que não responde nunca: quem guarda o erro não fica à espera dela
    const nunca = new Promise(() => {});
    prod.EQUIPA_DB = { prepare: () => ({ bind: () => ({ first: () => nunca, run: () => nunca }) }) };
    const r = await Promise.race([recordReport(prod, { waitUntil() {} }, 'client', 'x is not a function', PILHA, null).then(() => 'guardou'), new Promise((ok) => setTimeout(ok, 2000, 'ficou à espera'))]);
    assert.equal(r, 'guardou');
  });

  test('o que a equipa muda num erro em produção chega à linha, e uma mudança de categoria tira-a', async () => {
    const { prod, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod), P = '/api/equipa/pedidos/' + id;
    assert.equal((await chamar(prod, MASTER, 'POST', P + '/fechar', {})).status, 200);
    assert.equal((await linhas(equipa))[0].estado, 'concluido');
    assert.equal((await chamar(prod, MASTER, 'POST', P + '/reabrir', {})).status, 200);
    assert.equal((await linhas(equipa))[0].estado, 'criado');
    assert.equal((await chamar(prod, MASTER, 'POST', P + '/categoria', { categoria: 'infra' })).status, 200);
    assert.deepEqual(await linhas(equipa), []);
  });
});

test('KAN-507: o que se conclui no bot de produção chega à linha', async () => {
  const { prod, equipa } = doisAmbientes();
  await erro(prod);
  const par = generateKeyPairSync('ed25519');
  Object.assign(prod, { DISCORD_PUBLIC_KEY: par.publicKey.export({ type: 'spki', format: 'der' }).slice(-32).toString('hex'), DISCORD_MASTER: 'm1' });
  const raw = JSON.stringify({ type: 2, guild_id: 'G1', member: { user: { id: 'm1', username: 'm1' }, roles: [] },
    data: { name: 'fechar', options: [{ name: 'id', value: (await bilhete(prod)).id }, { name: 'texto', value: 'Corrigido.' }] } });
  const ts = String(Math.floor(Date.now() / 1000)), espera = [];
  await handleInteraction(new Request('https://x.pt/api/discord', { method: 'POST', body: raw, headers: {
    'X-Signature-Ed25519': sign(null, Buffer.from(ts + raw), par.privateKey).toString('hex'), 'X-Signature-Timestamp': ts,
  } }), prod, { waitUntil: (p) => espera.push(p) });
  await Promise.all(espera);
  assert.equal((await bilhete(prod)).status, 'concluido');
  assert.equal((await linhas(equipa))[0].estado, 'concluido');
});

describe('KAN-507: o dev vê os erros de produção, e só quem programa', () => {
  // quem vê os erros da app, escrito à mão (lib/papeis.js)
  const VE = [MASTER, DEV, ADMIN_E_DEV, SUPORTE_E_DEV], NAO_VE = [ADMIN, SUPORTE];

  test('na mesma lista dos do dev, cada um com a sua origem', async () => {
    const { prod, dev } = doisAmbientes();
    await erro(prod);
    await recordReport(dev, null, 'client', 'erro do dev', '', null);
    for (const eu of VE) {
      const d = await lista(dev, eu);
      assert.deepEqual(d.pedidos.map((p) => [p.subject, p.origem || 'dev']).sort(), [["Cannot read properties of undefined (reading 'nome')", 'producao'], ['erro do dev', 'dev']], eu.nome);
      assert.deepEqual([d.comProducao, d.semProducao], [true, false]);
    }
    for (const eu of NAO_VE) assert.ok(!(await lista(dev, eu)).pedidos.some((p) => p.origem), eu.nome);
  });

  test('abrir e pedir, com cada cargo; e a rota não existe na produção', async () => {
    const { prod, dev } = doisAmbientes();
    await erro(prod);
    const id = 'prod-' + (await bilhete(prod)).id;
    for (const eu of NAO_VE) {
      assert.equal((await chamar(dev, eu, 'GET', R(id))).status, 404, eu.nome);
      assert.equal((await pede(dev, eu, id, 'concluido')).status, 404, eu.nome);
    }
    for (const eu of VE) {
      const d = await corpoDe(await chamar(dev, eu, 'GET', R(id)));
      assert.deepEqual([d.status, d.erro.id, d.erro.ficheiro, d.erro.linha, d.erro.status, d.erro.pedido], [200, id, 'lista.js', 42, 'criado', null], eu.nome);
    }
    for (const eu of VE.concat(NAO_VE)) {
      const r = await corpoDe(await chamar(prod, eu, 'GET', R(id)));
      assert.deepEqual([r.status, r.error], [404, 'Rota desconhecida.']);
      assert.equal((await chamar(prod, eu, 'POST', R(id), { estado: 'concluido' })).status, 404);
    }
  });

  test('a lista da produção fica como era: nem marcas, nem repetidos', async () => {
    const { prod } = doisAmbientes();
    await erro(prod);
    const d = await lista(prod, MASTER);
    assert.deepEqual([d.pedidos.length, d.pedidos[0].origem, d.comProducao, d.semProducao], [1, undefined, false, false]);
    assert.deepEqual(await errosDeProducao(prod, { cats: ['client'], estado: '', procura: '', porId: '' }), { erros: [], falhou: false });
  });

  test('por concluir primeiro, e dentro disso o que mudou há menos tempo', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    for (const m of ['x um', 'x dois', 'x três']) await erro(prod, m);
    for (const [m, em, e] of [['x um', 10, 'criado'], ['x dois', 30, 'criado'], ['x três', 50, 'concluido']]) {
      await equipa.prepare('UPDATE erros_de_producao SET updated_at = ?, estado = ? WHERE mensagem = ?').bind(em, e, m).run();
    }
    for (const [m, em, e] of [['d um', 20, 'criado'], ['d dois', 40, 'concluido']]) {
      await recordReport(dev, null, 'client', m, '', null);
      await dev.DB.prepare('UPDATE tickets SET updated_at = ?, status = ? WHERE subject = ?').bind(em, e, m).run();
    }
    assert.deepEqual((await lista(dev, DEV, '?tipo=erros')).pedidos.map((p) => p.subject), ['x dois', 'd um', 'x um', 'x três', 'd dois']);
    assert.deepEqual((await lista(dev, DEV)).pedidos.map((p) => p.subject), ['x dois', 'd um', 'x um']);
    assert.deepEqual((await lista(dev, DEV, '?tipo=erros&estado=concluido')).pedidos.map((p) => p.subject), ['x três', 'd dois']);
  });

  test('a procura acha pela mensagem, pelo ficheiro e pelo número; a lista das pessoas e a dos meus não os traz', async () => {
    const { prod, dev } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod), n = async (q) => (await lista(dev, MASTER, q)).pedidos.length;
    assert.equal(await n('?tipo=erros&q=properties'), 1);
    assert.equal(await n('?tipo=erros&q=lista.js'), 1);
    assert.equal(await n('?tipo=erros&q=nada-disto'), 0);
    assert.equal(await n('?tipo=erros&q=' + encodeURIComponent('#' + id.slice(0, 8))), 1);
    assert.equal(await n('?tipo=erros&q=' + encodeURIComponent('#00000000')), 0);
    assert.equal(await n('?tipo=pessoas'), 0);
    assert.equal(await n('?tipo=erros&dono=meus'), 0);
  });

  test('com a base da equipa em baixo, a lista do dev sai e diz que faltam; abrir diz que não respondeu', async () => {
    const { dev } = doisAmbientes();
    await recordReport(dev, null, 'client', 'erro do dev', '', null);
    dev.EQUIPA_DB = undefined;
    const d = await lista(dev, DEV);
    assert.deepEqual([d.status, d.pedidos.length, d.semProducao], [200, 1, true]);
    assert.equal((await chamar(dev, DEV, 'GET', R('prod-x1'))).status, 503);
  });

  test('o dev nunca lê a base da produção, nem a produção a do dev', async () => {
    const { prod, dev, lidas } = doisAmbientes();
    await erro(prod);
    const id = 'prod-' + (await bilhete(prod)).id;
    lidas.prod.length = 0;
    await lista(dev, DEV);
    await pede(dev, DEV, id, 'concluido');
    assert.equal(lidas.prod.length, 0);
    lidas.dev.length = 0;
    await acertarErrosDeProducao(prod, Date.now());
    assert.equal(lidas.dev.length, 0);
  });
});

describe('KAN-507: o que o dev pede, a produção aplica', () => {
  test('o pedido fica escrito, com o rasto no dev, e a produção aplica-o à hora certa com quem pediu', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod);
    await envelhece(prod, equipa, 1000);
    const d = await pede(dev, DEV, 'prod-' + id, 'concluido');
    assert.deepEqual([d.status, d.erro.status, d.erro.pedido.estado, d.erro.pedido.antes, d.erro.pedido.por], [200, 'concluido', 'concluido', 'criado', 'Dina']);
    assert.equal((await bilhete(prod)).status, 'criado');
    assert.deepEqual(await rastoDe(dev), [{ quem: 'd1', nome: 'Dina', papel: 'dev', acao: 'erro-de-producao.fechar', alvo: 'prod-' + id, detalhe: 'criado → concluido' }]);
    assert.equal((await lista(dev, DEV)).pedidos.length, 0);

    assert.deepEqual(await acertarErrosDeProducao(prod, Date.now()), { acertos: 1, tirados: 0, falhas: 0, porFazer: 0 });
    assert.equal((await bilhete(prod)).status, 'concluido');
    assert.deepEqual(await rastoDe(prod), [{ quem: 'd1', nome: 'Dina', papel: 'dev', acao: 'pedido.fechar', alvo: id, detalhe: 'pedido no back office do dev' }]);
    const [l] = await linhas(equipa);
    assert.deepEqual([l.estado, l.pedido_estado, l.pedido_at, l.pedido_por, l.pedido_por_nome], ['concluido', null, null, null, null]);
    // e não há mais nada a fazer
    assert.equal((await acertarErrosDeProducao(prod, Date.now())).acertos, 0);
  });

  test('em resolução, e reabrir', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod);
    for (const [estado, acao] of [['resolucao', 'estado'], ['concluido', 'fechar'], ['criado', 'reabrir']]) {
      await envelhece(prod, equipa, 1000);
      assert.equal((await pede(dev, DEV, id, estado)).status, 200);
      await acertarErrosDeProducao(prod, Date.now());
      assert.equal((await bilhete(prod)).status, estado);
      assert.equal((await rastoDe(prod)).pop().acao, 'pedido.' + acao);
    }
  });

  test('pedir o estado em que ele já está recusa-se, e voltar atrás desfaz o pedido', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod);
    assert.equal((await pede(dev, DEV, id, 'criado')).status, 409);
    for (const mau of ['apagado', 'constructor', '', undefined]) assert.equal((await pede(dev, DEV, id, mau)).status, 400);
    assert.equal((await rastoDe(dev)).length, 0);
    await pede(dev, DEV, id, 'concluido');
    const d = await pede(dev, DEV, id, 'criado');
    assert.deepEqual([d.status, d.erro.status, d.erro.pedido], [200, 'criado', null]);
    assert.deepEqual([(await linhas(equipa))[0].pedido_at, (await linhas(equipa))[0].pedido_por], [null, null]);
  });

  test('sem auditoria não se pede, e sem auditoria a produção não aplica', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod);
    await dev.DB.prepare('ALTER TABLE audit_log RENAME TO fora').run();
    assert.equal((await pede(dev, DEV, id, 'concluido')).status, 500);
    assert.equal((await linhas(equipa))[0].pedido_at, null);
    await dev.DB.prepare('ALTER TABLE fora RENAME TO audit_log').run();
    await envelhece(prod, equipa, 1000);
    await pede(dev, DEV, id, 'concluido');
    await prod.DB.prepare('ALTER TABLE audit_log RENAME TO fora').run();
    await acertarErrosDeProducao(prod, Date.now());
    assert.equal((await bilhete(prod)).status, 'criado');
    assert.equal((await linhas(equipa))[0].pedido_estado, 'concluido', 'o pedido fica para a próxima');
  });

  test('o erro que volta aplica o que estava pedido, e um dado como concluído reabre e avisa', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    for (let i = 0; i < 4; i++) await erro(prod);
    const { id } = await bilhete(prod);
    await envelhece(prod, equipa, 5000);
    await pede(dev, DEV, id, 'resolucao');
    await pedidoHa(equipa, 1000);
    await erro(prod);
    assert.equal((await bilhete(prod)).status, 'resolucao');

    await envelhece(prod, equipa, 5000);
    await pede(dev, DEV, id, 'concluido');
    await pedidoHa(equipa, 1000);
    assert.equal(await avisosDe(prod, () => erro(prod)), 1, 'voltou depois de dado como concluído');
    const t = await bilhete(prod), [l] = await linhas(equipa);
    assert.deepEqual([t.status, t.n, l.estado, l.n, l.pedido_estado], ['criado', 6, 'criado', 6, null]);
    assert.equal(await avisosDe(prod, () => erro(prod)), 0, 'e a seguir é só mais uma vez');
  });

  test('um erro por tratar que volta depois de dado como concluído também avisa', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    for (let i = 0; i < 4; i++) await erro(prod);
    await envelhece(prod, equipa, 5000);
    await pede(dev, DEV, (await bilhete(prod)).id, 'concluido');
    await pedidoHa(equipa, 1000);
    assert.equal(await avisosDe(prod, () => erro(prod)), 1);
    assert.deepEqual([(await bilhete(prod)).status, (await linhas(equipa))[0].pedido_estado], ['criado', null]);
  });

  test('um erro que já ia ser avisado avisa-se uma vez só', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    await envelhece(prod, equipa, 5000);
    await pede(dev, DEV, (await bilhete(prod)).id, 'concluido');
    await pedidoHa(equipa, 1000);
    assert.equal(await avisosDe(prod, () => erro(prod)), 1);
    assert.equal((await bilhete(prod)).status, 'criado');
  });

  test('se o erro muda enquanto a produção aplica, o pedido não se aplica por cima e fica à espera', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod);
    await envelhece(prod, equipa, 5000);
    await pede(dev, DEV, id, 'concluido');
    const base = prod.DB;
    prod.DB = { batch: (x) => base.batch(x), prepare(sql) {
      const q = base.prepare(sql);
      if (!/^UPDATE tickets SET status = \?, updated_at = \? WHERE id = \? AND status/.test(sql)) return q;
      return { bind: (...a) => ({ run: async () => { await base.prepare("UPDATE tickets SET n = n + 1, updated_at = updated_at + 1").run(); return q.bind(...a).run(); } }) };
    } };
    await acertarErrosDeProducao(prod, Date.now());
    assert.deepEqual([(await bilhete(prod)).status, (await linhas(equipa))[0].pedido_estado], ['criado', 'concluido']);
    prod.DB = base;
    await acertarErrosDeProducao(prod, Date.now());
    assert.equal((await bilhete(prod)).status, 'concluido');
  });

  test('se o erro mudou na produção depois do pedido, vale a produção', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod);
    await envelhece(prod, equipa, 5000);
    await pede(dev, DEV, id, 'resolucao');
    await pedidoHa(equipa, 1000);
    await chamar(prod, MASTER, 'POST', '/api/equipa/pedidos/' + id + '/fechar', {});
    const [l] = await linhas(equipa);
    assert.deepEqual([(await bilhete(prod)).status, l.estado, l.pedido_estado], ['concluido', 'concluido', null]);
  });

  test('e se a produção o reabriu à mão e ele voltou, não se avisa como se fosse o pedido do dev', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    for (let i = 0; i < 4; i++) await erro(prod);
    const { id } = await bilhete(prod);
    await chamar(prod, MASTER, 'POST', '/api/equipa/pedidos/' + id + '/fechar', {});
    await chamar(prod, MASTER, 'POST', '/api/equipa/pedidos/' + id + '/responder', { texto: 'A ver.' });
    await envelhece(prod, equipa, 5000);
    await pede(dev, DEV, id, 'concluido');
    await pedidoHa(equipa, 1000);
    const ligada = prod.EQUIPA_DB;
    prod.EQUIPA_DB = undefined;
    await chamar(prod, MASTER, 'POST', '/api/equipa/pedidos/' + id + '/reabrir', {});
    prod.EQUIPA_DB = ligada;
    assert.equal(await avisosDe(prod, () => erro(prod)), 0);
    assert.deepEqual([(await bilhete(prod)).status, (await linhas(equipa))[0].pedido_estado], ['criado', null]);
  });

  test('a regra, caso a caso', () => {
    const t = { status: 'criado', n: 3, updated_at: 100 }, l = { estado: 'criado', n: 3, pedido_at: 200 };
    assert.equal(estadoAAplicar(t, null), null);
    assert.equal(estadoAAplicar(t, l), null);
    assert.equal(estadoAAplicar(t, { ...l, pedido_estado: 'constructor' }), null);
    assert.equal(estadoAAplicar(t, { ...l, pedido_estado: 'concluido' }), 'concluido');
    assert.equal(estadoAAplicar(t, { ...l, pedido_estado: 'criado' }), null, 'já está');
    // ocorrências de antes do pedido que ainda não tinham passado não o reabrem
    assert.equal(estadoAAplicar({ ...t, n: 5 }, { ...l, pedido_estado: 'concluido' }), 'concluido');
    assert.equal(estadoAAplicar({ ...t, status: 'resolucao' }, { ...l, pedido_estado: 'concluido' }), 'concluido');
    const r = { ...t, status: 'resolucao', updated_at: 300 }, lr = { ...l, estado: 'resolucao', pedido_estado: 'concluido' };
    assert.equal(estadoAAplicar({ ...r, n: 4 }, lr), 'criado', 'voltou depois de dado como concluído');
    assert.equal(estadoAAplicar(r, lr), 'concluido', 'mexeu-se nele sem voltar a acontecer');
    assert.equal(estadoAAplicar({ ...r, n: 4 }, { ...lr, pedido_estado: 'criado' }), 'criado');
    assert.equal(estadoAAplicar(r, l), null);
  });

  test('um pedido que chega enquanto a produção escreve não se perde', async () => {
    const { prod, dev, equipa } = doisAmbientes();
    await erro(prod);
    const { id } = await bilhete(prod);
    await envelhece(prod, equipa, 5000);
    const a_serio = equipa.prepare.bind(equipa);
    let uma = true;
    prod.EQUIPA_DB = { prepare(sql) {
      const q = a_serio(sql);
      if (!/^INSERT INTO erros_de_producao/.test(sql) || !uma) return q;
      uma = false;
      return { bind: (...a) => ({ run: async () => { await pede(dev, DEV, id, 'concluido'); return q.bind(...a).run(); } }) };
    } };
    await publicarErro(prod, null, id);
    assert.equal((await linhas(equipa))[0].pedido_estado, 'concluido');
  });
});

describe('KAN-507: o acerto da hora certa', () => {
  test('passa os erros de antes, acerta os que falharam e tira os que já não existem', async () => {
    const { prod, equipa } = doisAmbientes();
    const ligada = prod.EQUIPA_DB;
    prod.EQUIPA_DB = undefined;
    await erro(prod, 'x um');
    await erro(prod, 'x dois');
    prod.EQUIPA_DB = ligada;
    assert.deepEqual(await acertarErrosDeProducao(prod, Date.now()), { acertos: 2, tirados: 0, falhas: 0, porFazer: 0 });
    assert.equal((await linhas(equipa)).length, 2);
    await prod.DB.prepare("UPDATE tickets SET n = 9 WHERE subject = 'x um'").run();
    await prod.DB.prepare("DELETE FROM tickets WHERE subject = 'x dois'").run();
    assert.equal((await acertarErrosDeProducao(prod, Date.now())).acertos, 2);
    assert.deepEqual((await linhas(equipa)).map((l) => [l.mensagem, l.n]), [['x um', 9]]);
  });

  test('um concluído sai ao fim de 90 dias e não volta; um por concluir fica', async () => {
    const { prod, equipa } = doisAmbientes();
    assert.equal(DIAS_DEPOIS_DE_FECHADO, 90);
    await erro(prod, 'x fechado');
    await erro(prod, 'x aberto');
    const agora = Date.now();
    const fecha = async (em) => {
      await prod.DB.prepare("UPDATE tickets SET status = 'concluido', updated_at = ? WHERE subject = 'x fechado'").bind(em).run();
      await prod.DB.prepare("UPDATE tickets SET updated_at = 1 WHERE subject = 'x aberto'").run();
    };
    await fecha(agora - 89 * DIA);
    assert.equal((await acertarErrosDeProducao(prod, agora)).tirados, 0);
    assert.equal((await linhas(equipa)).length, 2);
    assert.deepEqual(await acertarErrosDeProducao(prod, agora + 2 * DIA), { acertos: 0, tirados: 1, falhas: 0, porFazer: 0 });
    assert.deepEqual((await linhas(equipa)).map((l) => l.mensagem), ['x aberto']);
    assert.deepEqual(await acertarErrosDeProducao(prod, agora + 2 * DIA), { acertos: 0, tirados: 0, falhas: 0, porFazer: 0 });
  });

  test('até 50 de cada vez, os pedidos do dev primeiro, e uma que falha não trava as outras', async () => {
    const { prod, equipa } = doisAmbientes();
    const ligada = prod.EQUIPA_DB;
    await erro(prod, 'x pedido');
    await equipa.prepare("UPDATE erros_de_producao SET pedido_estado = 'concluido', pedido_at = ?, pedido_por = 'd1'").bind(Date.now() + 1).run();
    prod.EQUIPA_DB = undefined;
    for (let i = 0; i < 60; i++) await erro(prod, 'x ' + i);
    prod.EQUIPA_DB = ligada;
    assert.deepEqual(await acertarErrosDeProducao(prod, Date.now()), { acertos: 50, tirados: 0, falhas: 0, porFazer: 11 });
    assert.equal((await prod.DB.prepare("SELECT status FROM tickets WHERE subject = 'x pedido'").first()).status, 'concluido');
    let n = 0;
    prod.EQUIPA_DB = { prepare(sql) { if (/^INSERT INTO/.test(sql) && ++n === 1) throw new Error('uma'); return equipa.prepare(sql); } };
    assert.deepEqual(await acertarErrosDeProducao(prod, Date.now()), { acertos: 10, tirados: 0, falhas: 1, porFazer: 0 });
  });

  test('fora da produção não faz nada, e o cron da hora certa chama-o', async () => {
    const { dev } = doisAmbientes();
    assert.equal(await acertarErrosDeProducao(dev, Date.now()), null);
    assert.match(fs.readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8'), /await acertarErrosDeProducao\(env, event\.scheduledTime/);
  });
});
