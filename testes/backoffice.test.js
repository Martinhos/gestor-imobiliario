// O back office: ações sobre contas, o fio dos pedidos, a operação e o
// rasto. É a parte da app onde a equipa mexe na vida de quem a usa — os
// testes correm o SQL a sério contra o esquema a sério (testes/lib/bd.js),
// porque aqui um JOIN errado não é um bug, é um incidente.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, novaConta, auditoria } from './lib/api.js';
import { chamar, corpoDe, MASTER, SUPORTE, DEV } from './lib/equipa.js';
import { auditar, registarOp } from '../worker/src/lib/auditoria.js';
import { getSessionUser, createSession } from '../worker/src/auth.js';

/* ------------------------------ armações ------------------------------- */
// a sessão de cada papel e a chamada às rotas vêm de testes/lib/equipa.js; o
// ambiente, a conta que o back office vê e o rasto, de testes/lib/api.js (o
// ambiente de lá está fora de produção, ENV_NAME: os testes podem usar dias < 30)

async function novoPedido(env, userId, extra) {
  const id = crypto.randomUUID();
  const o = Object.assign({ categoria: 'user', assunto: 'Ajuda', corpo: 'Não sei fazer X.' }, extra);
  await env.DB.prepare(
    `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at)
     VALUES (?, ?, 'problema', ?, ?, 'criado', ?, ?, ?)`
  ).bind(id, userId, o.assunto, o.corpo, o.categoria, Date.now(), Date.now()).run();
  return id;
}

/* ------------------------------- rasto ---------------------------------- */

describe('o rasto', () => {
  test('escreve quem, o quê e porquê', async () => {
    const env = ambiente();
    assert.equal(await auditar(env, MASTER, 'conta.plano', 'U1', 'pediu upgrade'), true);
    const r = await auditoria(env);
    assert.equal(r.length, 1);
    assert.equal(r[0].quem, 'm1');
    assert.equal(r[0].acao, 'conta.plano');
    assert.equal(r[0].detalhe, 'pediu upgrade');
  });

  test('uma base avariada não faz a auditoria mentir que escreveu', async () => {
    const env = { DB: { prepare() { throw new Error('em baixo'); } } };
    assert.equal(await auditar(env, MASTER, 'x', null, null), false);
  });

  test('o batimento das operações regista e poda o que é velho', async () => {
    const env = ambiente();
    await env.DB.prepare('INSERT INTO op_log (op, at, ok) VALUES (?, ?, 1)')
      .bind('copia', Date.now() - 100 * 86400000).run();
    await registarOp(env, 'copia', true, '{"linhas":5}');
    const r = (await env.DB.prepare('SELECT * FROM op_log').all()).results;
    assert.equal(r.length, 1, 'a execução com 100 dias foi podada');
    assert.equal(r[0].detalhe, '{"linhas":5}');
  });

  test('ver e procurar pessoas fica no rasto — é tocar em dados pessoais', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    await chamar(env, SUPORTE, 'GET', '/api/equipa/pessoas', null, '?q=pessoa');
    await chamar(env, SUPORTE, 'GET', '/api/equipa/pessoas/' + id);
    const acoes = (await auditoria(env)).map((x) => x.acao);
    assert.deepEqual(acoes, ['pessoa.procurar', 'pessoa.ver']);
  });

  test('entrar na ferramenta fica no rasto', async () => {
    const { criarBilhete, rotasEquipa } = await import('../worker/src/equipa.js');
    const env = ambiente();
    const b = await criarBilhete(env, { discordId: 'm1', nome: 'Mestre', papel: 'master' });
    const f = new FormData();
    f.set('t', b.token);
    await rotasEquipa({
      env, request: new Request('https://x.pt/equipa/entrar', { method: 'POST', body: f }),
      method: 'POST', path: '/equipa/entrar', url: new URL('https://x.pt/equipa/entrar'),
    });
    assert.ok((await auditoria(env)).some((x) => x.acao === 'equipa.entrar'));
  });

  test('mexer nos acessos do Discord fica no rasto', async () => {
    // o /access decide quem pode o quê: é a mudança mais sensível do bot
    const { readFileSync } = await import('node:fs');
    const bot = readFileSync(new URL('../worker/src/discord.js', import.meta.url), 'utf8');
    assert.match(bot, /'acesso\.mudar'/);
  });

  test('só o master lê o rasto', async () => {
    const env = ambiente();
    assert.equal((await chamar(env, SUPORTE, 'GET', '/api/equipa/auditoria')).status, 403);
    assert.equal((await chamar(env, MASTER, 'GET', '/api/equipa/auditoria')).status, 200);
  });
});

/* -------------------------- ações sobre contas -------------------------- */

describe('ações sobre contas', () => {
  test('são só do master', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    for (const eu of [SUPORTE, DEV]) {
      const r = await chamar(env, eu, 'POST', '/api/equipa/pessoas/' + id + '/acao',
        { acao: 'sessoes', motivo: 'porque sim' });
      assert.equal(r.status, 403, eu.papel);
    }
  });

  test('sem motivo não se mexe', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    const r = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'sessoes', motivo: 'ok' });
    assert.equal(r.status, 400);
  });

  test('definir palavra-passe: fraca é recusada, boa entra e mata as sessões antigas', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    const { createSession, getSessionUser, verifyPassword } = await import('../worker/src/auth.js');
    const antiga = await createSession(env, id, 0);

    const fraca = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'password', valor: '1234', motivo: 'pediu ajuda' });
    assert.equal(fraca.status, 400);

    const boa = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'password', valor: 'Trocada9!x', motivo: 'trancado fora, email inacessível' });
    assert.equal(boa.status, 200);
    const u = await env.DB.prepare('SELECT pass_hash, pass_salt, sess_epoch FROM users WHERE id = ?').bind(id).first();
    assert.ok(await verifyPassword('Trocada9!x', u.pass_salt, u.pass_hash), 'a nova entra');
    assert.equal(u.sess_epoch, 1, 'época subiu');
    const req = new Request('https://x.pt/api/state', { headers: { Authorization: 'Bearer ' + antiga } });
    assert.equal(await getSessionUser(env, req), null, 'a sessão antiga morreu');
    const rasto = await auditoria(env);
    assert.ok(!rasto.some((x) => String(x.detalhe || '').includes('Trocada9!x')), 'o segredo nunca toca no rasto');
  });

  test('criar conta: só o master, sem colisões, e com rasto', async () => {
    const env = ambiente();
    const nega = await chamar(env, SUPORTE, 'POST', '/api/equipa/pessoas',
      { email: 'nova@x.pt', password: 'Aa1!aaaa', motivo: 'quero lá saber' });
    assert.equal(nega.status, 403);

    const fraca = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas',
      { email: 'nova@x.pt', password: 'fraca', motivo: 'conta para a equipa' });
    assert.equal(fraca.status, 400);

    const r = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/pessoas',
      { email: 'Nova@X.pt', nome: 'Equipa', password: 'Aa1!aaaa', motivo: 'conta para a equipa' }));
    assert.equal(r.status, 200);
    assert.equal(r.email, 'nova@x.pt', 'o email normaliza');
    const criada = await env.DB.prepare('SELECT created_at, email_verified_at FROM users WHERE id = ?').bind(r.id).first();
    assert.ok(criada.email_verified_at > 0 && criada.email_verified_at === criada.created_at, 'nasce com o email confirmado');

    const daCasa = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas',
      { email: 'chefe@rendorium.com', password: 'Aa1!aaaa', motivo: 'conta interna' });
    assert.equal(daCasa.status, 400, 'os endereços da casa não são de contas');

    const repete = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas',
      { email: 'nova@x.pt', password: 'Aa1!aaaa', motivo: 'outra vez' });
    assert.equal(repete.status, 409, 'colisão recusada');
    const corpo = await corpoDe(repete);
    assert.match(String(corpo.error || ''), new RegExp(r.id), 'a recusa diz quem lá está');

    const acoes = (await auditoria(env)).map((x) => x.acao);
    assert.ok(acoes.indexOf('conta.criar.feito') > -1);
  });

  test('apagar exige o email exato — e depois apaga mesmo', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    const errado = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'apagar', valor: 'outra@x.pt', motivo: 'pediu para sair' });
    assert.equal(errado.status, 400, 'sem o email certo não se apaga nada');
    let u = await env.DB.prepare('SELECT email, deleted_at FROM users WHERE id = ?').bind(id).first();
    assert.equal(u.deleted_at, null);

    const certo = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'apagar', valor: u.email, motivo: 'pediu para sair (RGPD)' }));
    assert.equal(certo.status, 200);
    u = await env.DB.prepare('SELECT email, deleted_at FROM users WHERE id = ?').bind(id).first();
    assert.ok(u.deleted_at, 'lápide posta');
    assert.match(u.email, /^apagado-/, 'a identidade foi-se');
    const rasto = (await auditoria(env)).map((x) => x.acao);
    assert.ok(rasto.indexOf('conta.apagar.feito') > -1);
  });

  test('suspender trava a sessão que já estava aberta', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    const token = await createSession(env, id, 0);
    const pedido = new Request('https://x.pt/api/me', { headers: { Cookie: 'gi_session=' + token } });
    assert.ok(await getSessionUser(env, pedido), 'antes, entra');

    await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'suspender', motivo: 'conta comprometida' });
    assert.equal(await getSessionUser(env, pedido), null, 'depois, não');

    await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'reativar', motivo: 'falso alarme' });
    // reativar não ressuscita sessões antigas: o epoch subiu ao suspender
    assert.equal(await getSessionUser(env, pedido), null, 'a sessão velha morreu de vez');
    const u = await env.DB.prepare('SELECT suspended_at, sess_epoch FROM users WHERE id = ?').bind(id).first();
    assert.equal(u.suspended_at, null);
    assert.equal(u.sess_epoch, 1);
  });

  test('terminar sessões sobe o epoch e mata os tokens', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    const token = await createSession(env, id, 0);
    await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'sessoes', motivo: 'telemóvel perdido' });
    const pedido = new Request('https://x.pt/api/me', { headers: { Cookie: 'gi_session=' + token } });
    assert.equal(await getSessionUser(env, pedido), null);
  });

  test('limpar limites apaga só os da pessoa', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    const d = Date.now() + 900000;
    await env.DB.prepare('INSERT INTO rate_limits (k, n, expires_at) VALUES (?, 30, ?)').bind('acct:' + id, d).run();
    await env.DB.prepare('INSERT INTO rate_limits (k, n, expires_at) VALUES (?, 5, ?)').bind('login:1.2.3.4', d).run();
    const r = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'limpar-limites', motivo: 'ficou presa no login' }));
    assert.match(r.resultado, /\(1\)/);
    const resto = (await env.DB.prepare('SELECT k FROM rate_limits').all()).results;
    assert.deepEqual(resto.map((x) => x.k), ['login:1.2.3.4']);
  });

  test('mudar o email valida, recusa duplicados e normaliza', async () => {
    const env = ambiente();
    const a = await novaConta(env, { email: 'a@x.pt' });
    const b = await novaConta(env, { email: 'b@x.pt' });
    const acao = (valor) => chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + a + '/acao',
      { acao: 'email', valor, motivo: 'pediu por escrito' });
    assert.equal((await acao('isto não é um email')).status, 400);
    assert.equal((await acao('b@x.pt')).status, 400, 'já é de outra conta');
    const r = await corpoDe(await acao('  Novo@X.pt '));
    assert.equal(r.quem.email, 'novo@x.pt');
    assert.ok(b);
  });

  test('desligar o Google recusa numa conta só-Google', async () => {
    const env = ambiente();
    const soGoogle = await novaConta(env, { pass: '', google: 'g-123' });
    const comAmbos = await novaConta(env, { google: 'g-456' });
    const acao = (id) => chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'desligar-google', motivo: 'conta google comprometida' });
    assert.equal((await acao(soGoogle)).status, 400, 'trancava a pessoa fora');
    assert.equal((await acao(comAmbos)).status, 200, 'com password, pode');
    const u = await env.DB.prepare('SELECT google_sub FROM users WHERE id = ?').bind(comAmbos).first();
    assert.equal(u.google_sub, null);
  });

  test('numa conta apagada já não se mexe', async () => {
    const env = ambiente();
    const id = await novaConta(env);
    await env.DB.prepare('UPDATE users SET deleted_at = ? WHERE id = ?').bind(Date.now(), id).run();
    const r = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
      { acao: 'sessoes', motivo: 'tarde de mais' });
    assert.equal(r.status, 409);
  });

  test('a ficha diz como a pessoa entra', async () => {
    const env = ambiente();
    const id = await novaConta(env, { google: 'g-1' });
    const r = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pessoas/' + id));
    assert.equal(r.quem.entrada, 'password + google');
    assert.equal(r.master, true);
  });
});

/* ---------------------------- o fio dos pedidos -------------------------- */

describe('o fio dos pedidos', () => {
  test('uma resposta antiga sem fio continua visível na vista', async () => {
    // registos de antes do fio existir vivem só na coluna reply
    const { readFileSync } = await import('node:fs');
    const vista = readFileSync(new URL('../worker/src/equipa-guiao.js', import.meta.url), 'utf8');   // o guião do browser
    assert.match(vista, /registo antigo/);
  });

  test('responder pelo bot do Discord escreve no fio e no rasto', async () => {
    // senão uma resposta dada pelo Discord ficava invisível no back office
    const { readFileSync } = await import('node:fs');
    const bot = readFileSync(new URL('../worker/src/discord.js', import.meta.url), 'utf8');
    assert.match(bot, /INSERT INTO ticket_msgs/);
    assert.match(bot, /auditar\(env,/);
  });

  test('responder duas vezes guarda as duas; a app vê a última', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    // o caminho do pedido: responde-se depois de o tomar (equipa-api.js:foraDeOrdem)
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/atribuir');
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/responder', { texto: 'Primeira.' });
    const r = await corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/responder', { texto: 'Segunda.' }));
    assert.equal(r.msgs.length, 2, 'o fio guarda as duas');
    assert.equal(r.pedido.reply, 'Segunda.', 'a coluna que a app lê é a última');
    assert.equal(r.msgs[0].texto, 'Primeira.', 'e a primeira não se perdeu');
  });

  test('uma nota interna não toca na resposta que a pessoa vê', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/atribuir');
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/responder', { texto: 'Olá.' });
    const r = await corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/nota', { texto: 'parece o bug 42' }));
    assert.equal(r.pedido.reply, 'Olá.');
    assert.deepEqual(r.msgs.map((m) => m.tipo), ['resposta', 'nota']);
  });

  test('atribuir é tomar; repetir é largar', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    let r = await corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/atribuir'));
    assert.equal(r.pedido.assignee, 's1');
    assert.equal(r.pedido.assignee_nome, 'Sofia');
    r = await corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/atribuir'));
    assert.equal(r.pedido.assignee, null);
  });

  test('reclassificar move entre categorias técnicas', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env), { categoria: 'client' });
    const r = await corpoDe(await chamar(env, DEV, 'POST', '/api/equipa/pedidos/' + pid + '/categoria', { categoria: 'server' }));
    assert.equal(r.pedido.category, 'server');
  });

  test('mas nunca atravessa a fronteira do que a pessoa vê na app', async () => {
    /* A categoria 'user' é o interruptor da Ajuda de quem escreveu: tirar um
       pedido de lá fazia-o desaparecer (com a resposta) do ecrã da pessoa, e
       passar um erro para 'user' punha um stack trace na Ajuda de alguém. */
    const env = ambiente();
    const dePessoa = await novoPedido(env, await novaConta(env));
    const deErro = await novoPedido(env, await novaConta(env), { categoria: 'server', assunto: 'TypeError' });
    assert.equal((await chamar(env, MASTER, 'POST', '/api/equipa/pedidos/' + dePessoa + '/categoria', { categoria: 'server' })).status, 400);
    assert.equal((await chamar(env, MASTER, 'POST', '/api/equipa/pedidos/' + deErro + '/categoria', { categoria: 'user' })).status, 400);
  });

  test('atribuir não tem corrida: quem chega segundo fica a saber', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    // a Dina tomou primeiro (entre a leitura da Sofia e o clique dela)
    await env.DB.prepare('UPDATE tickets SET assignee = ?, assignee_nome = ? WHERE id = ?')
      .bind('d1', 'Dina', pid).run();
    const r = await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/atribuir');
    assert.equal(r.status, 409);
    assert.match((await r.json()).error, /Dina/);
  });

  test('a lista separa pedidos de pessoas e erros', async () => {
    const env = ambiente();
    const uid = await novaConta(env);
    await novoPedido(env, uid);
    await novoPedido(env, uid, { categoria: 'server', assunto: 'TypeError' });
    const pessoas = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas'));
    const erros = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=erros'));
    assert.deepEqual(pessoas.pedidos.map((p) => p.category), ['user']);
    assert.deepEqual(erros.pedidos.map((p) => p.category), ['server']);
  });

  test('cada ação no pedido deixa rasto', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    // o caminho do pedido: primeiro tomá-lo, depois responder
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/atribuir');
    await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + pid + '/responder', { texto: 'Olá.' });
    const acoes = (await auditoria(env)).map((x) => x.acao);
    assert.deepEqual(acoes, ['pedido.atribuir', 'pedido.responder']);
  });
});

/* ---------------- a decisão: aceitar ou recusar, e a proposta ------------- */

describe('aceitar e recusar os pedidos das pessoas', () => {
  const url = (pid, acao) => '/api/equipa/pedidos/' + pid + '/' + acao;

  test('aceitar regista quem e quando, e só uma vez', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    // só quem tomou o pedido o aceita (equipa-api.js:foraDeOrdem)
    await chamar(env, SUPORTE, 'POST', url(pid, 'atribuir'));
    const r = await corpoDe(await chamar(env, SUPORTE, 'POST', url(pid, 'aceitar'), {}));
    assert.equal(r.pedido.accepted_by, 's1');
    assert.equal(r.pedido.accepted_by_nome, 'Sofia');
    assert.ok(r.pedido.accepted_at > 0);
    assert.equal(r.pedido.accepted_changes, null);
    assert.equal(r.pedido.status, 'criado');
    assert.deepEqual(r.msgs, []);
    // a Dina chega segundo: fica a saber quem foi
    const de2 = await chamar(env, DEV, 'POST', url(pid, 'aceitar'), {});
    assert.equal(de2.status, 403);
    const outra = await chamar(env, MASTER, 'POST', url(pid, 'aceitar'), {});
    assert.equal(outra.status, 409);
    assert.match((await outra.json()).error, /Sofia/);
  });

  test('aceitar com alterações guarda-as e deixa uma nota interna', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    await chamar(env, SUPORTE, 'POST', url(pid, 'atribuir'));
    const r = await corpoDe(await chamar(env, SUPORTE, 'POST', url(pid, 'aceitar'), { texto: 'Só no telemóvel, e sem mudar o menu.' }));
    assert.equal(r.pedido.accepted_changes, 'Só no telemóvel, e sem mudar o menu.');
    assert.deepEqual(r.msgs.map((m) => [m.tipo, m.texto]), [['nota', 'Aceite com alterações: Só no telemóvel, e sem mudar o menu.']]);
    assert.deepEqual((await auditoria(env)).map((x) => x.acao), ['pedido.atribuir', 'pedido.aceitar']);
  });

  test('os erros não se aceitam nem se recusam', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env), { categoria: 'client', assunto: 'TypeError' });
    assert.equal((await chamar(env, MASTER, 'POST', url(pid, 'aceitar'), {})).status, 400);
    assert.equal((await chamar(env, MASTER, 'POST', url(pid, 'recusar'), { texto: 'não' })).status, 400);
  });

  test('recusar pede a justificação, fecha o pedido e responde à pessoa com ela', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    await chamar(env, SUPORTE, 'POST', url(pid, 'atribuir'));
    await chamar(env, SUPORTE, 'POST', url(pid, 'aceitar'), { texto: 'assim' });
    assert.equal((await chamar(env, SUPORTE, 'POST', url(pid, 'recusar'), { texto: '   ' })).status, 400);
    const r = await corpoDe(await chamar(env, SUPORTE, 'POST', url(pid, 'recusar'), { texto: 'Não vamos mudar isto agora.' }));
    assert.equal(r.pedido.status, 'concluido');
    assert.equal(r.pedido.reply, 'Não vamos mudar isto agora.');
    assert.equal(r.pedido.refused_by_nome, 'Sofia');
    assert.ok(r.pedido.refused_at > 0);
    // quem recusou desfaz a aceitação que havia
    assert.equal(r.pedido.accepted_at, null);
    assert.equal(r.pedido.accepted_changes, null);
    assert.equal(r.msgs.at(-1).tipo, 'resposta');
    assert.equal((await chamar(env, SUPORTE, 'POST', url(pid, 'recusar'), { texto: 'outra vez' })).status, 409);
    // recusado não se aceita; reabrir larga a recusa e deixa decidir de novo
    assert.equal((await chamar(env, SUPORTE, 'POST', url(pid, 'aceitar'), {})).status, 409);
    const aberto = await corpoDe(await chamar(env, SUPORTE, 'POST', url(pid, 'reabrir')));
    assert.equal(aberto.pedido.refused_at, null);
    assert.equal((await chamar(env, SUPORTE, 'POST', url(pid, 'aceitar'), {})).status, 200);
    assert.deepEqual((await auditoria(env)).map((x) => x.acao), ['pedido.atribuir', 'pedido.aceitar', 'pedido.recusar', 'pedido.reabrir', 'pedido.aceitar']);
  });

  test('a resposta proposta fica até alguém enviar uma resposta', async () => {
    const env = ambiente();
    const pid = await novoPedido(env, await novaConta(env));
    await env.DB.prepare('UPDATE tickets SET draft_reply = ?, draft_at = ? WHERE id = ?').bind('Já está corrigido.', 5, pid).run();
    const lista = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas'));
    assert.equal(lista.pedidos[0].proposta, 1);
    // uma nota interna não a larga
    let r = await corpoDe(await chamar(env, SUPORTE, 'POST', url(pid, 'nota'), { texto: 'vi' }));
    assert.equal(r.pedido.draft_reply, 'Já está corrigido.');
    // enviar (como estava ou mudada) larga-a; concluir é depois de tomar e aceitar
    await chamar(env, SUPORTE, 'POST', url(pid, 'atribuir'));
    await chamar(env, SUPORTE, 'POST', url(pid, 'aceitar'), {});
    r = await corpoDe(await chamar(env, SUPORTE, 'POST', url(pid, 'fechar'), { texto: 'Já está corrigido, obrigado.' }));
    assert.equal(r.pedido.draft_reply, null);
    assert.equal(r.pedido.draft_at, null);
    assert.equal(r.pedido.reply, 'Já está corrigido, obrigado.');
  });
});

/* ----------------------------- respostas-tipo ---------------------------- */

describe('o que não pode vazar', () => {
  test("a ação 'constructor' não devolve o env", async () => {
    /* ACOES_DE_CONTA[acao] a seco apanhava propriedades herdadas do
       protótipo: 'constructor' devolvia a função Object, que chamada com
       (env, ...) devolvia o env inteiro — segredos incluídos — como
       "resultado". */
    const env = ambiente();
    env.SEGREDO = 'DISCORD_BOT_TOKEN_FALSO';
    const id = await novaConta(env);
    for (const acao of ['constructor', 'toString', 'hasOwnProperty', '__proto__']) {
      const r = await chamar(env, MASTER, 'POST', '/api/equipa/pessoas/' + id + '/acao',
        { acao, motivo: 'tentativa de fuga' });
      assert.equal(r.status, 400, acao);
      assert.doesNotMatch(await r.text(), /FALSO/, acao + ' não vaza o env');
    }
  });

  test('a versão que vem do cliente vai escapada para o HTML da equipa', async () => {
    // a versao entra no ticket a partir do relato do cliente: é input hostil
    const { readFileSync } = await import('node:fs');
    const vista = readFileSync(new URL('../worker/src/equipa-guiao.js', import.meta.url), 'utf8');   // o guião do browser
    assert.doesNotMatch(vista, /\+ p\.versao/, 'nenhum p.versao sem esc()');
    assert.match(vista, /esc\(p\.versao\)/);
  });
});

describe('respostas-tipo', () => {
  test('criam-se, listam-se, e só o autor ou o master as apagam', async () => {
    const env = ambiente();
    const r = await corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/modelos',
      { titulo: 'Boas-vindas', texto: 'Olá! Obrigado por escreveres.' }));
    assert.equal(r.status, 201);
    const lista = await corpoDe(await chamar(env, DEV, 'GET', '/api/equipa/modelos'));
    assert.equal(lista.modelos.length, 1);
    assert.equal((await chamar(env, DEV, 'DELETE', '/api/equipa/modelos/' + r.id)).status, 403, 'a Dina não apaga o da Sofia');
    assert.equal((await chamar(env, MASTER, 'DELETE', '/api/equipa/modelos/' + r.id)).status, 200, 'o master sim');
  });
});

/* ------------------------------- operação ------------------------------- */

describe('a operação', () => {
  test('é de quem vê a infraestrutura', async () => {
    const env = ambiente();
    assert.equal((await chamar(env, SUPORTE, 'GET', '/api/equipa/operacao')).status, 403);
    assert.equal((await chamar(env, DEV, 'GET', '/api/equipa/operacao')).status, 403);
    assert.equal((await chamar(env, MASTER, 'GET', '/api/equipa/operacao')).status, 200);
  });

  test('o painel traz o batimento e o histórico das cópias', async () => {
    const env = ambiente();
    await registarOp(env, 'vigia', true);
    await registarOp(env, 'copia', false, 'rebentou');
    const r = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/operacao'));
    const ops = {};
    r.crons.forEach((c) => { ops[c.op] = c; });
    assert.equal(ops.vigia.ok, 1);
    assert.equal(ops.copia.ok, 0);
    assert.equal(r.historico.length, 1);
  });

  test('copiar agora escreve no R2, no batimento e no rasto', async () => {
    const env = ambiente();
    await novaConta(env);
    const r = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/operacao/copiar'));
    assert.equal(r.status, 200);
    assert.ok(r.copia.linhas > 0, 'copiou linhas');
    assert.equal([...env.FILES.m.keys()].length, 1, 'está no R2');
    const rasto = await auditoria(env);
    assert.equal(rasto[0].acao, 'operacao.copiar');
    const bat = await env.DB.prepare("SELECT * FROM op_log WHERE op = 'copia'").first();
    assert.match(bat.detalhe, /"manual":true/);
  });

  test('verificar uma cópia conta por tabela e bate certo com a base', async () => {
    const env = ambiente();
    await novaConta(env);
    await novaConta(env);
    await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/operacao/copiar'));
    const dia = new Date().toISOString().slice(0, 10);
    const r = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/operacao/copias/' + dia + '/resumo'));
    assert.equal(r.status, 200);
    assert.equal(r.tabelas.users, 2, 'as duas contas estão na cópia');
    assert.equal(r.vivas.users, 2, 'e a base viva concorda');
    assert.equal(r.irreconheciveis, 0, 'nenhuma linha ilegível');
  });

  test('descarregar uma cópia fica no rasto — é sair com a base toda', async () => {
    const env = ambiente();
    await novaConta(env);
    await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/operacao/copiar'));
    const dia = new Date().toISOString().slice(0, 10);
    const r = await chamar(env, MASTER, 'GET', '/api/equipa/operacao/copias/' + dia + '/descarregar');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('Content-Disposition'), /attachment/);
    assert.ok((await auditoria(env)).some((x) => x.acao === 'operacao.descarregar'));
  });
});

/* --------------------------- a conta suspensa ---------------------------- */

describe('a conta suspensa vista da app', () => {
  test('o login diz que está suspensa — mas só depois da password certa', async () => {
    // a frase está no rotas/auth.js depois de conferida a palavra-passe: dizer
    // "suspensa" a quem não provou ser o dono era contar o estado da conta
    // a estranhos. Aqui garante-se a ordem no próprio ficheiro. A conferência
    // chamava-se verifyPassword; com a pimenta (A.4-17) passou a
    // conferePalavra — a ordem que o teste guarda é a mesma.
    const { readFileSync } = await import('node:fs');
    const fonte = readFileSync(new URL('../worker/src/rotas/auth.js', import.meta.url), 'utf8');
    const verifica = fonte.indexOf('conferePalavra(env, String(b.password)');
    // a frase é uma constante (KAN-400): conta o primeiro sítio que a usa, e não o que a escreve
    const usos = [...fonte.matchAll(/FRASE_SUSPENSA(?! =)/g)].map((m) => m.index);
    assert.match(fonte, /const FRASE_SUSPENSA = 'Esta conta está suspensa\./);
    assert.ok(verifica > -1 && usos.length && usos[0] > verifica, 'a suspensão só se revela a quem tem a password');
  });
});
