// A equipa pede, num pedido de ajuda da pessoa, para ver a conta dela
// (KAN-528): só o suporte e o master pedem (no dev, só o master); a pessoa
// recebe o pedido na app e por email e autoriza ou recusa nesse pedido; vale
// enquanto o pedido estiver aberto, até 7 dias a contar de autorizar; concluir
// o pedido (por qualquer caminho) acaba com ela e fecha as vistas abertas;
// reabrir não a traz de volta; a pessoa remove-a quando quiser. A autorização
// geral (24 horas ou 7 dias, sem pedido) já não se dá. A vista do KAN-527 só
// abre com uma autorização de pedido em vigor. Apagar a conta e a poda de um
// ano levam tudo.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { MASTER, SUPORTE, DEV, ADMIN, SEM_CARGO, SUPORTE_E_DEV, chamar, corpoDe } from './lib/equipa.js';
import {
  autorizacaoAtiva, autorizacoesAtivas, pedirAutorizacao, aceitarAutorizacao, abrirVista, fecharVista, vistaEmCurso, vistasDe,
  podarAutorizacoes, PRAZO_MS, GUARDA_MS,
} from '../worker/src/lib/autorizacao-equipa.js';

const CAMINHO = '/api/conta/autorizacao-equipa';
const HORA = 3600 * 1000;
const DIA = 24 * HORA;

const fetchReal = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchReal; });

/* As linhas de uma tabela que são de uma conta.
   Recebe: env; tabela; uid.
   Devolve: promessa das linhas. */
const linhas = async (env, tabela, uid) =>
  (await env.DB.prepare('SELECT * FROM ' + tabela + ' WHERE user_id = ?').bind(uid).all()).results;

/* Um pedido de ajuda novo da pessoa, pela rota da app.
   Recebe: env; quem — a conta; assunto (opcional).
   Devolve: promessa do id do pedido. */
async function pedidoDe(env, quem, assunto) {
  const r = await resp(pedir(env, quem, '/api/tickets', 'POST', { subject: assunto || 'Não vejo a renda', body: 'Ajudem' }));
  assert.equal(r.status, 201, JSON.stringify(r));
  return r.id;
}

/* Um pedido aberto passa a tomado e aceite, na base (quem já o tem fica).
   Recebe: env; pedidoId; eu (opcional) — a sessão de equipa que o toma (o
   suporte, por omissão).
   Devolve: promessa de nada. */
async function tomadoEAceite(env, pedidoId, eu) {
  const quem = eu || SUPORTE;
  await env.DB.prepare(
    `UPDATE tickets SET assignee = COALESCE(assignee, ?), assignee_nome = COALESCE(assignee_nome, ?), accepted_at = COALESCE(accepted_at, ?)
      WHERE id = ? AND status <> 'concluido' AND refused_at IS NULL`
  ).bind(quem.discordId || '?', quem.nome || '', Date.now(), pedidoId).run();
}

/* O motivo de sempre, que a pessoa lê antes de autorizar (KAN-527-7). */
const MOTIVO = 'Ver porque a renda de março não aparece';

/* A equipa pede para ver a conta num pedido (a rota do back office). Só se
   pede num pedido tomado e aceite (pedidos-ordem.test.js prova a ordem pelas
   rotas): aqui, um pedido aberto que ainda não o esteja fica tomado por quem
   pede e aceite, na base.
   Recebe: env; eu — a sessão de equipa; pedidoId; motivo (opcional; MOTIVO
   por omissão).
   Devolve: promessa de {status, ...o JSON}. */
async function pedirConta(env, eu, pedidoId, motivo) {
  await tomadoEAceite(env, pedidoId, eu);
  return corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pedidos/' + pedidoId + '/pedir-conta', { motivo: motivo === undefined ? MOTIVO : motivo }));
}

/* A pessoa responde no pedido.
   Recebe: env; quem — a conta; pedidoId; resposta — 'autorizar' ou 'recusar'.
   Devolve: promessa de {status, ...o JSON}. */
const responder = (env, quem, pedidoId, resposta) => resp(pedir(env, quem, CAMINHO + '/' + pedidoId, 'POST', { resposta }));

/* O cenário de sempre: A com um pedido, a equipa pediu e A autorizou.
   Recebe: extra (opcional) — o que se junta ao env.
   Devolve: promessa de { env, A, pedidoId }. */
async function autorizada(extra) {
  const env = ambiente(extra);
  const A = await conta(env, 'Ana');
  const pedidoId = await pedidoDe(env, A);
  assert.equal((await pedirConta(env, MASTER, pedidoId)).status, 201);
  assert.equal((await responder(env, A, pedidoId, 'autorizar')).status, 201);
  return { env, A, pedidoId };
}

/* Abre a vista no back office.
   Recebe: env; eu; uid; corpo (opcional) — { motivo, pedidoId }.
   Devolve: promessa de {status, url?, ...}. */
const pedirVista = async (env, eu, uid, corpo) =>
  corpoDe(await chamar(env, eu, 'POST', '/api/equipa/pessoas/' + uid + '/ver', corpo || { motivo: 'Ver o erro do pedido' }));

describe('a equipa pede, num pedido da pessoa (KAN-528)', () => {
  test('só o suporte e o master pedem; os outros papéis levam 403 e nada fica pedido', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    for (const eu of [DEV, ADMIN, SEM_CARGO]) assert.equal((await pedirConta(env, eu, p)).status, 403, eu.nome);
    assert.equal((await linhas(env, 'autorizacoes_equipa', A.id)).length, 0);
    const r = await pedirConta(env, SUPORTE, p);
    assert.equal(r.status, 201, JSON.stringify(r));
    assert.equal(r.conta.estado, 'pedida');
    assert.equal(r.conta.pedidaNome, 'Sofia');
    // a auditoria leva o id do pedido e o motivo (texto da equipa); o assunto é texto da pessoa e não entra
    const a = await env.DB.prepare("SELECT * FROM audit_log WHERE acao = 'conta.pedir'").first();
    assert.equal(a.detalhe, 'pedido ' + p + ' · ' + MOTIVO);
    assert.equal(a.alvo, A.id);
    // o master também pede (noutro pedido)
    assert.equal((await pedirConta(env, MASTER, await pedidoDe(env, A))).status, 201);
  });

  test('no dev, só o master pede', async () => {
    const env = ambiente({ ENV_NAME: 'dev' });
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    assert.equal((await pedirConta(env, SUPORTE, p)).status, 403);
    assert.equal((await pedirConta(env, SUPORTE_E_DEV, p)).status, 403);
    assert.equal((await pedirConta(env, MASTER, p)).status, 201);
  });

  test('não se pede num erro, num pedido concluído, numa conta suspensa, nem duas vezes no mesmo pedido', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await env.DB.prepare(
      "INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) VALUES ('erro-1', ?, 'problema', 'x', 'y', 'criado', 'app', 1, 1)"
    ).bind(A.id).run();
    assert.ok((await pedirConta(env, MASTER, 'erro-1')).status >= 400, 'um erro da app não tem a quem pedir');
    const p = await pedidoDe(env, A);
    assert.equal((await pedirConta(env, MASTER, p)).status, 201);
    const outra = await pedirConta(env, MASTER, p);
    assert.equal(outra.status, 409, 'já há um à espera');
    assert.match(outra.error, /espera/);
    const fechado = await pedidoDe(env, A);
    await tomadoEAceite(env, fechado);
    assert.equal((await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/pedidos/' + fechado + '/fechar', {}))).status, 200);
    assert.equal((await pedirConta(env, MASTER, fechado)).status, 409, 'concluído');
    const p3 = await pedidoDe(env, A);
    await env.DB.prepare('UPDATE users SET suspended_at = 1 WHERE id = ?').bind(A.id).run();
    const suspensa = await pedirConta(env, MASTER, p3);
    assert.equal(suspensa.status, 409);
    assert.match(suspensa.error, /suspensa/);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM autorizacoes_equipa').first()).n, 1);
  });

  test('a pessoa recebe-o por email, com a ligação para o pedido na app', async () => {
    const env = ambiente({ RESEND_API_KEY: 'k' });
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A, 'A renda de março');
    const enviados = [];
    globalThis.fetch = async (url, opts) => { enviados.push(JSON.parse(opts.body)); return new Response('{"id":"x"}'); };
    assert.equal((await pedirConta(env, SUPORTE, p)).status, 201);
    assert.equal(enviados.length, 1);
    const e = enviados[0];
    assert.ok(JSON.stringify(e.to).includes(A.email), 'vai para a pessoa');
    assert.match(e.subject, /A equipa pede para ver a tua conta/);
    assert.ok(e.html.includes('/?pedido=' + p), 'a ligação abre o pedido');
    assert.ok(e.text.includes('/?pedido=' + p));
    assert.match(e.text, /7 dias/);
    // um email destes imita-se: diz que nunca se pede a palavra-passe (o verificador legal, art. 32.º)
    assert.match(e.text, /Nunca te pedimos a palavra-passe nem códigos por email\./);
    assert.ok(e.html.includes('Nunca te pedimos a palavra-passe nem códigos por email.'));
    assert.match(e.from, /support@/);
  });

  test('a pessoa vê o pedido na app; o back office vê «à espera da pessoa»', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    const antes = await resp(pedir(env, A, CAMINHO));
    assert.deepEqual(antes.pedidos, {});
    await pedirConta(env, SUPORTE, p);
    const lida = await resp(pedir(env, A, CAMINHO));
    assert.equal(lida.pedidos[p].estado, 'pedida');
    assert.deepEqual(Object.keys(lida.pedidos[p]).sort(), ['aceiteAt', 'assunto', 'estado', 'expiraAt', 'fimAt', 'motivo', 'pedidaAt']);
    assert.equal(lida.pedidos[p].motivo, MOTIVO, 'a pessoa lê o motivo antes de autorizar');
    assert.doesNotMatch(JSON.stringify(lida), /Sofia|s1/, 'a pessoa não recebe quem da equipa pediu');
    const d = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + p));
    assert.equal(d.conta.estado, 'pedida');
    assert.equal(d.conta.pode, false);
    assert.equal(d.conta.pedidaNome, 'Sofia');
  });
});

describe('a pessoa autoriza ou recusa no pedido', () => {
  test('autorizar: vale 7 dias a contar de autorizar, e a vista abre nesse pedido', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    await pedirConta(env, SUPORTE, p);
    const antes = Date.now();
    const r = await responder(env, A, p, 'autorizar');
    assert.equal(r.status, 201);
    const e = r.pedidos[p];
    assert.equal(e.estado, 'em-vigor');
    assert.ok(e.aceiteAt >= antes);
    assert.equal(e.expiraAt - e.aceiteAt, 7 * DIA);
    assert.equal(PRAZO_MS, 7 * DIA);
    const f = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pessoas/' + A.id));
    assert.equal(f.leitura.pode, true);
    assert.deepEqual(f.leitura.autorizacoes.map((a) => a.pedidoId), [p]);
    const d = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + p));
    assert.equal(d.conta.estado, 'em-vigor');
    assert.equal(d.conta.podeVer, true);
    assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'Ver a renda', pedidoId: p })).status, 201);
  });

  test('recusar: a vista não abre, e a equipa pode pedir outra vez', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    await pedirConta(env, SUPORTE, p);
    const r = await responder(env, A, p, 'recusar');
    assert.equal(r.status, 200);
    assert.equal(r.pedidos[p].estado, 'recusada');
    assert.equal((await pedirVista(env, SUPORTE, A.id)).status, 409);
    const d = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + p));
    assert.equal(d.conta.estado, 'recusada');
    assert.equal(d.conta.pode, true, 'pode pedir de novo');
    assert.equal((await responder(env, A, p, 'autorizar')).status, 404, 'recusado não se autoriza depois');
    assert.equal((await pedirConta(env, SUPORTE, p)).status, 201);
    assert.equal((await responder(env, A, p, 'autorizar')).status, 201);
  });

  test('uma resposta que não é autorizar nem recusar é recusada; sem pedido à espera, 404', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    assert.equal((await responder(env, A, p, 'autorizar')).status, 404, 'a equipa ainda não pediu');
    await pedirConta(env, SUPORTE, p);
    for (const resposta of ['', 'sim', '7d', undefined]) assert.equal((await responder(env, A, p, resposta)).status, 400, String(resposta));
    assert.equal((await linhas(env, 'autorizacoes_equipa', A.id))[0].aceite_at, null);
  });

  test('outra conta não responde nem remove no pedido de A', async () => {
    const { env, A, pedidoId } = await autorizada();
    const B = await conta(env, 'Bruno');
    const p2 = await pedidoDe(env, A);
    await pedirConta(env, SUPORTE, p2);
    assert.equal((await responder(env, B, p2, 'autorizar')).status, 404);
    assert.equal((await responder(env, B, p2, 'recusar')).status, 404);
    assert.equal((await resp(pedir(env, B, CAMINHO + '/' + pedidoId, 'DELETE'))).status, 404);
    assert.ok(await autorizacaoAtiva(env, A.id, Date.now(), pedidoId), 'a de A continua');
    const lidaB = await resp(pedir(env, B, CAMINHO));
    assert.deepEqual(lidaB.pedidos, {});
    assert.equal((await resp(pedir(env, null, CAMINHO))).status, 401);
  });

  test('um pedido sem resposta acaba ao fim de 7 dias, e já não se autoriza', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    const t0 = Date.now() - 7 * DIA - HORA;
    await tomadoEAceite(env, p);
    assert.ok(await pedirAutorizacao(env, { userId: A.id, pedidoId: p, quem: 's1', nome: 'Sofia', agora: t0 }));
    const lida = await resp(pedir(env, A, CAMINHO));
    assert.equal(lida.pedidos[p].estado, 'acabou');
    assert.equal((await responder(env, A, p, 'autorizar')).status, 404);
  });
});

describe('só nesse pedido, até 7 dias', () => {
  test('a vista abre só no pedido autorizado; com dois, quem abre escolhe', async () => {
    const { env, A, pedidoId } = await autorizada();
    const outro = await pedidoDe(env, A, 'Outro');
    const r1 = await pedirVista(env, SUPORTE, A.id, { motivo: 'Ver o outro', pedidoId: outro });
    assert.equal(r1.status, 409, 'o outro pedido não foi autorizado');
    assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'Sem pedido' })).status, 201, 'sem pedido, a única que vale');
    const v = (await env.DB.prepare('SELECT pedido_id FROM vistas_equipa').first());
    assert.equal(v.pedido_id, pedidoId);
    await pedirConta(env, SUPORTE, outro);
    await responder(env, A, outro, 'autorizar');
    const dois = await pedirVista(env, SUPORTE, A.id, { motivo: 'Sem pedido' });
    assert.equal(dois.status, 400);
    assert.match(dois.error, /Escolhe o pedido/);
    assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'Ver o outro', pedidoId: outro })).status, 201);
    assert.equal((await autorizacoesAtivas(env, A.id)).length, 2);
  });

  test('autorizacaoAtiva conta 7 dias a partir de autorizar, nem um milissegundo mais', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    const t0 = Date.now() - 2 * HORA;
    await tomadoEAceite(env, p);
    await pedirAutorizacao(env, { userId: A.id, pedidoId: p, quem: 's1', nome: 'Sofia', agora: t0 });
    const a = await aceitarAutorizacao(env, A.id, p, t0 + HORA);
    assert.equal(a.expiraAt, t0 + HORA + 7 * DIA);
    assert.ok(await autorizacaoAtiva(env, A.id, t0 + HORA + 7 * DIA - 1));
    assert.equal(await autorizacaoAtiva(env, A.id, t0 + HORA + 7 * DIA), null);
    assert.equal(await autorizacaoAtiva(env, A.id, t0 + HORA - 1), null, 'antes de autorizar não vale');
  });
});

describe('concluir o pedido acaba com a autorização', () => {
  for (const acao of ['fechar', 'recusar']) {
    test('«' + acao + '» no back office: acaba logo, fecha a vista aberta com a hora certa, e reabrir não a traz', async () => {
      const { env, A, pedidoId } = await autorizada();
      const r = await pedirVista(env, SUPORTE, A.id, { motivo: 'Ver a renda', pedidoId });
      assert.equal(r.status, 201);
      const vista = await env.DB.prepare('SELECT id FROM vistas_equipa').first();
      // a vista em curso (como depois de gastar o bilhete)
      assert.ok(await vistaEmCurso(env, vista.id));
      const c = await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/pedidos/' + pedidoId + '/' + acao, acao === 'recusar' ? { texto: 'Não é connosco' } : {}));
      assert.equal(c.status, 200, JSON.stringify(c));
      const t = (await env.DB.prepare('SELECT updated_at FROM tickets WHERE id = ?').bind(pedidoId).first()).updated_at;
      assert.equal(await vistaEmCurso(env, vista.id), null);
      assert.equal((await env.DB.prepare('SELECT fim_at FROM vistas_equipa WHERE id = ?').bind(vista.id).first()).fim_at, t);
      const sair = await env.DB.prepare("SELECT detalhe FROM audit_log WHERE acao = 'conta.ver.sair'").first();
      assert.match(sair.detalhe, /o pedido foi concluído · vista /);
      const [linha] = await linhas(env, 'autorizacoes_equipa', A.id);
      assert.equal(linha.fim_motivo, 'pedido');
      assert.equal(linha.removida_at, t);
      assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'Outra vez', pedidoId })).status, 409);
      assert.equal((await resp(pedir(env, A, CAMINHO))).pedidos[pedidoId].estado, 'acabou');
      // reabrir não a traz de volta
      assert.equal((await corpoDe(await chamar(env, MASTER, 'POST', '/api/equipa/pedidos/' + pedidoId + '/reabrir', {}))).status, 200);
      assert.equal(await autorizacaoAtiva(env, A.id), null);
      assert.equal((await pedirVista(env, SUPORTE, A.id, { motivo: 'Outra vez', pedidoId })).status, 409);
      const d = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + pedidoId));
      assert.equal(d.conta.estado, 'acabou');
      if (acao === 'fechar') assert.equal(d.conta.pode, true, 'reaberto, continua aceite e pode pedir outra vez');
      else {
        // recusar tira a aceitação: reaberto, decide-se de novo antes de pedir (o caminho do pedido)
        assert.equal(d.conta.pode, false);
        assert.match(d.conta.porque, /Aceita o pedido antes de pedir para ver a conta/);
      }
    });
  }

  test('por outro caminho (o bot, o script do ticket): o gatilho da base acaba com ela na mesma', async () => {
    const { env, A, pedidoId } = await autorizada();
    const v = await abrirVista(env, { userId: A.id, autorizacaoId: (await autorizacaoAtiva(env, A.id)).id, quem: 's1', nome: 'Sofia', papel: 'suporte', motivo: 'Ver' });
    assert.ok(await vistaEmCurso(env, v));
    const t = Date.now();
    await env.DB.prepare("UPDATE tickets SET status = 'concluido', updated_at = ? WHERE id = ?").bind(t, pedidoId).run();
    assert.equal(await autorizacaoAtiva(env, A.id), null);
    assert.equal(await vistaEmCurso(env, v), null, 'a vista deixa de valer no pedido seguinte');
    const [linha] = await linhas(env, 'autorizacoes_equipa', A.id);
    assert.equal(linha.removida_at, t);
    assert.equal(linha.fim_motivo, 'pedido');
  });

  test('um pedido à espera também acaba quando o pedido fica concluído', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    await pedirConta(env, SUPORTE, p);
    await chamar(env, MASTER, 'POST', '/api/equipa/pedidos/' + p + '/fechar', {});
    assert.equal((await responder(env, A, p, 'autorizar')).status, 404);
    assert.equal((await resp(pedir(env, A, CAMINHO))).pedidos[p].estado, 'acabou');
  });
});

describe('a pessoa remove quando quiser', () => {
  test('remover fecha logo a autorização e as vistas abertas; remover outra vez dá 404', async () => {
    const { env, A, pedidoId } = await autorizada();
    const v = await abrirVista(env, { userId: A.id, autorizacaoId: (await autorizacaoAtiva(env, A.id)).id, quem: 's1', nome: 'Sofia', papel: 'suporte', motivo: 'Ver' });
    const r = await resp(pedir(env, A, CAMINHO + '/' + pedidoId, 'DELETE'));
    assert.equal(r.status, 200);
    assert.equal(r.pedidos[pedidoId].estado, 'acabou');
    assert.equal(await vistaEmCurso(env, v), null);
    const [linha] = await linhas(env, 'autorizacoes_equipa', A.id);
    assert.equal(linha.fim_motivo, 'removida');
    assert.ok((await linhas(env, 'vistas_equipa', A.id))[0].fim_at);
    assert.match((await env.DB.prepare("SELECT detalhe FROM audit_log WHERE acao = 'conta.ver.sair'").first()).detalhe, /removeu a autorização/);
    assert.equal((await resp(pedir(env, A, CAMINHO + '/' + pedidoId, 'DELETE'))).status, 404);
  });
});

describe('a autorização geral já não se dá', () => {
  test('o POST e o DELETE sem pedido dão 410 e não escrevem nada', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    for (const prazo of ['24h', '7d']) {
      const r = await resp(pedir(env, A, CAMINHO, 'POST', { prazo }));
      assert.equal(r.status, 410, prazo);
      assert.match(r.error, /num pedido teu/);
    }
    assert.equal((await resp(pedir(env, A, CAMINHO, 'DELETE'))).status, 410);
    assert.equal((await linhas(env, 'autorizacoes_equipa', A.id)).length, 0);
    assert.equal((await pedirVista(env, SUPORTE, A.id)).status, 409);
  });

  test('uma autorização geral de antes (sem pedido) não abre a vista nem conta como em vigor', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const t = Date.now();
    await env.DB.prepare('INSERT INTO autorizacoes_equipa (id, user_id, created_at, expira_at) VALUES (?, ?, ?, ?)')
      .bind('geral-1', A.id, t - HORA, t + 6 * DIA).run();
    assert.equal(await autorizacaoAtiva(env, A.id), null);
    assert.equal(await abrirVista(env, { userId: A.id, autorizacaoId: 'geral-1', quem: 's1', nome: 'Sofia', papel: 'suporte', motivo: 'x' }), null);
    const f = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pessoas/' + A.id));
    assert.equal(f.leitura.pode, false);
    assert.match(f.leitura.porque, /não autorizou/);
    assert.equal((await pedirVista(env, SUPORTE, A.id)).status, 409);
  });
});

describe('os travões', () => {
  test('a equipa pede a mesma conta 3 vezes em 24 horas; à 4.ª, 429 e um ticket de segurança', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const ps = [];
    for (let i = 0; i < 4; i++) ps.push(await pedidoDe(env, A, 'Pedido ' + i));
    for (let i = 0; i < 3; i++) assert.equal((await pedirConta(env, SUPORTE, ps[i])).status, 201, 'pedido ' + i);
    const r = await pedirConta(env, SUPORTE, ps[3]);
    assert.equal(r.status, 429);
    assert.match(r.error, /3 vezes nas últimas 24 horas/);
    assert.equal((await linhas(env, 'autorizacoes_equipa', A.id)).length, 3);
    // a tentativa recusada também fica no rasto, com quem tentou (a auditoria vem antes do travão)
    const tentativas = (await env.DB.prepare("SELECT detalhe FROM audit_log WHERE acao = 'conta.pedir' AND alvo = ? ORDER BY id").bind(A.id).all()).results;
    assert.deepEqual(tentativas.map((l) => l.detalhe), ps.map((p) => 'pedido ' + p + ' · ' + MOTIVO));
    const seg = await env.DB.prepare("SELECT subject, body FROM tickets WHERE category = 'seguranca'").first();
    assert.ok(seg, 'o limite abre um ticket de segurança');
    assert.match(seg.subject, /pedidos da equipa para ver a conta/);
  });

  test('as respostas da pessoa contam no travão autz: (20 por hora)', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p = await pedidoDe(env, A);
    for (let i = 0; i < 20; i++) await responder(env, A, p, 'recusar');
    assert.equal((await responder(env, A, p, 'recusar')).status, 429);
  });
});

describe('as vistas da equipa (o contrato do KAN-527)', () => {
  test('a lista mostra quem viu e quando, da mais recente para trás, sem o motivo nem o id de quem viu', async () => {
    const { env, A } = await autorizada();
    const aut = await autorizacaoAtiva(env, A.id);
    const t = Date.now();
    const base = { userId: A.id, autorizacaoId: aut.id, quem: '99887766', papel: 'suporte', motivo: 'MOTIVO INTERNO: ver o pedido' };
    assert.equal(await abrirVista(env, Object.assign({ nome: 'Rita', agora: aut.criadaAt - 1 }, base)), null, 'antes de autorizar não abre');
    const v2 = await abrirVista(env, Object.assign({ nome: 'Rita', agora: t + 1000 }, base));
    const v3 = await abrirVista(env, Object.assign({ nome: 'Ana', agora: t + 2000 }, base));
    assert.ok(v2 && v3);
    assert.equal(await fecharVista(env, v2, t + 1500), true);
    assert.equal(await fecharVista(env, v2, t + 9000), false, 'uma fechada fica com a hora que tinha');
    const r = await resp(pedir(env, A, CAMINHO));
    assert.deepEqual(r.vistas.map((v) => v.nome), ['Ana', 'Rita']);
    assert.deepEqual(Object.keys(r.vistas[0]).sort(), ['fimAt', 'inicioAt', 'nome']);
    assert.equal(r.vistas[1].fimAt, t + 1500);
    assert.doesNotMatch(JSON.stringify(r), /MOTIVO INTERNO|99887766|suporte/);
    const comMotivo = await vistasDe(env, A.id, { comMotivo: true });
    assert.equal(comMotivo[0].motivo, 'MOTIVO INTERNO: ver o pedido');
  });

  test('a autorização de A não abre a conta de B', async () => {
    const { env, A } = await autorizada();
    const B = await conta(env, 'Bruno');
    const aut = await autorizacaoAtiva(env, A.id);
    assert.equal(await abrirVista(env, { userId: B.id, autorizacaoId: aut.id, quem: '1', nome: 'Ana', papel: 'suporte', motivo: '' }), null);
  });
});

describe('o que sai e quando', () => {
  test('apagar a conta leva as autorizações e as vistas', async () => {
    const env = ambiente();
    const PASSE = 'Uma-Passe-2026!';
    const A = await conta(env, 'Ana', { pass: PASSE });
    const B = await conta(env, 'Bruno');
    for (const q of [A, B]) {
      const p = await pedidoDe(env, q);
      await pedirConta(env, SUPORTE, p);
      await responder(env, q, p, 'autorizar');
      const v = await pedirVista(env, SUPORTE, q.id, { motivo: 'Ver a conta', pedidoId: p });
      assert.equal(v.status, 201, JSON.stringify(v));
    }
    const r = await resp(pedir(env, A, '/api/me', 'DELETE', { confirm: 'APAGAR', password: PASSE }));
    assert.equal(r.status, 200, JSON.stringify(r));
    assert.equal((await linhas(env, 'autorizacoes_equipa', A.id)).length, 0);
    assert.equal((await linhas(env, 'vistas_equipa', A.id)).length, 0);
    assert.equal((await linhas(env, 'autorizacoes_equipa', B.id)).length, 1, 'as de B ficam');
    assert.equal((await linhas(env, 'vistas_equipa', B.id)).length, 1);
    const verA = (await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE alvo = ? AND acao IN ('conta.ver', 'conta.ver.sair')").bind(A.id).first()).n;
    assert.equal(verA, 0, 'as linhas conta.ver de A saíram');
    const pedirDe = async (q) => (await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE alvo = ? AND acao = 'conta.pedir'").bind(q.id).first()).n;
    assert.equal(await pedirDe(A), 0, 'as linhas conta.pedir de A saíram');
    assert.equal(await pedirDe(B), 1, 'as de B ficam');
  });

  test('a poda leva as autorizações acabadas há mais de um ano e as vistas delas, e deixa as outras', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const p1 = await pedidoDe(env, A, 'Antigo');
    const p2 = await pedidoDe(env, A, 'Recente');
    const t0 = Date.UTC(2025, 0, 1, 10, 0);
    for (const pid of [p1, p2]) await tomadoEAceite(env, pid);
    await pedirAutorizacao(env, { userId: A.id, pedidoId: p1, quem: '1', nome: 'Ana', agora: t0 });
    const velha = await aceitarAutorizacao(env, A.id, p1, t0 + 1);
    const vv = await abrirVista(env, { userId: A.id, autorizacaoId: velha.id, quem: '1', nome: 'Ana', papel: 'suporte', motivo: '', agora: t0 + 2 });
    const t1 = t0 + GUARDA_MS;
    await pedirAutorizacao(env, { userId: A.id, pedidoId: p2, quem: '1', nome: 'Ana', agora: t1 });
    const recente = await aceitarAutorizacao(env, A.id, p2, t1 + 1);
    const vr = await abrirVista(env, { userId: A.id, autorizacaoId: recente.id, quem: '1', nome: 'Ana', papel: 'suporte', motivo: '', agora: t1 + 2 });
    const auditar = (acao, detalhe) => env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, '1', 'Ana', 'suporte', ?, ?, ?)").bind(t0 + 2, acao, A.id, detalhe).run();
    await auditar('conta.ver', 'vista ' + vv + ' · pedido ' + p1);
    await auditar('conta.ver.sair', 'saiu · vista ' + vv + ' · fim 2025-01-01T00:00:00.000Z');
    await auditar('conta.ver', 'vista ' + vr + ' · pedido ' + p2);
    // quem pediu: o pedido antigo, o recente e uma tentativa antiga que o travão recusou (sem autorização)
    const pediu = (at, detalhe) => env.DB.prepare("INSERT INTO audit_log (at, quem, nome, papel, acao, alvo, detalhe) VALUES (?, '1', 'Ana', 'suporte', 'conta.pedir', ?, ?)").bind(at, A.id, detalhe).run();
    await pediu(t0, 'pedido ' + p1 + ' · ' + MOTIVO);
    await pediu(t1, 'pedido ' + p2 + ' · ' + MOTIVO);
    await pediu(t0, 'pedido recusado-pelo-travao');
    const p = await podarAutorizacoes(env, t0 + 1 + PRAZO_MS + GUARDA_MS + 1);
    assert.deepEqual(p, { ok: true, autorizacoes: 1 });
    const audit = (await env.DB.prepare('SELECT acao, detalhe FROM audit_log WHERE alvo = ? ORDER BY id').bind(A.id).all()).results;
    assert.deepEqual(audit.map((l) => l.acao + ' ' + l.detalhe), ['conta.ver vista ' + vr + ' · pedido ' + p2, 'conta.pedir pedido ' + p2 + ' · ' + MOTIVO]);
    assert.deepEqual((await linhas(env, 'autorizacoes_equipa', A.id)).map((x) => x.id), [recente.id]);
    assert.deepEqual((await linhas(env, 'vistas_equipa', A.id)).map((x) => x.id), [vr]);
  });
});
