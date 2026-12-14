// Os tickets de QA do ambiente de desenvolvimento — o servidor, contra o SQL a
// sério (testes/lib/bd.js) com a migração 0023. Prova que em produção (sem
// ENV_NAME) todas as rotas /api/qa respondem 404 sem lerem o corpo; o criar
// (válido, sem descrição, descrição longa de mais, gravidade inválida que fica
// nula, contexto que não é objeto, contexto cortado aos 16 KB pelos passos
// mais antigos do rasto e, sem rasto, pelas chaves maiores); o listar (abertos
// primeiro e depois os resolvidos, cada parte pela ordem certa, sem os
// removidos, com o autor, a imagem como sim/não e o contexto como objeto, e
// uma segunda conta a ver e a mexer no ticket da primeira); o remover e o
// repor (o Anular), e o repor recusado depois das 24 h; a limpeza das 24 h
// apaga a linha e a captura do R2 e deixa os removidos há menos tempo; o
// reabrir guarda a resolução; as colunas do kanban (o GET traz-as, o mover
// leva o ticket e o cartão, o cartão movido no kanban leva o ticket); a captura (tipo recusado e bytes que não são
// imagem com 415, grande de mais com 413, ticket inexistente ou removido com
// 404, a mesma imagem e o tipo de volta, sem cache); e o travão de 30 tickets
// por hora por pessoa; e os comentários (KAN-107: gravados no cartão com o
// autor, o ticket a Auto Tests de qualquer coluna, as recusas e o travão).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { ambiente, conta, pedir, resp } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { contextoParaGuardar, tipoDaImagem } from '../worker/src/rotas/qa.js';

/* ------------------------------ armações ------------------------------- */

// Um PNG de 1×1 de verdade (assinatura, IHDR, IDAT e IEND).
const PNG = Uint8Array.from(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'));

// Recebe: env; quem — a conta; corpo — o do POST /api/qa.
// Devolve: a promessa de {status, ...}.
const criar = (env, quem, corpo) => resp(pedir(env, quem, '/api/qa', 'POST', corpo));
// Recebe: env; quem — a conta.
// Devolve: a promessa da lista de tickets do GET /api/qa.
const listar = async (env, quem) => (await resp(pedir(env, quem, '/api/qa'))).tickets;

/* Sobe bytes como o cliente sobe a captura: PUT com o Content-Type dado.
   Recebe: env; quem — a conta; id — o ticket; bytes (Uint8Array); tipo.
   Devolve: a promessa da Response. */
function subir(env, quem, id, bytes, tipo) {
  return handleApi(new Request('https://app.x.pt/api/qa/' + id + '/imagem', {
    method: 'PUT',
    headers: { Authorization: 'Bearer ' + quem.token, 'Content-Type': tipo, 'Content-Length': String(bytes.byteLength) },
    body: bytes,
  }), env, { waitUntil() {} });
}

// Recebe: env; id — o ticket.
// Devolve: a promessa da linha de qa_tickets como está na base (ou null).
const daBase = async (env, id) => {
  const r = await env.DB.prepare('SELECT * FROM qa_tickets WHERE id = ?').bind(id).first();
  return r ? { ...r } : null;
};

// Recebe: env; id; campos — {coluna: valor} a escrever direto na linha.
// Devolve: a promessa do run.
const mexer = (env, id, campos) => {
  const ks = Object.keys(campos);
  return env.DB.prepare('UPDATE qa_tickets SET ' + ks.map((k) => k + ' = ?').join(', ') + ' WHERE id = ?')
    .bind(...ks.map((k) => campos[k]), id).run();
};

// Recebe: env; id — o ticket; campos — {coluna: valor} a escrever no cartão dele (coluna_id leva o ticket, pelo gatilho da 0029).
// Devolve: a promessa do run.
const mexerCartao = (env, id, campos) => {
  const ks = Object.keys(campos);
  return env.DB.prepare('UPDATE kanban_cartoes SET ' + ks.map((k) => k + ' = ?').join(', ') + " WHERE origem_tipo = 'qa' AND origem_id = ?")
    .bind(...ks.map((k) => campos[k]), id).run();
};

// Recebe: s — um texto.
// Devolve: os bytes dele em UTF-8.
const bytes = (s) => new TextEncoder().encode(s).length;

const HORA = 3600 * 1000;

/* ------------------------------- produção ------------------------------ */

describe('tickets de QA em produção', () => {
  test('sem ENV_NAME todas as rotas respondem 404 e nenhuma lê o corpo', async () => {
    const env = ambiente({ ENV_NAME: undefined });
    const a = await conta(env, 'Ana');
    const rotas = [
      ['POST', '/api/qa'], ['GET', '/api/qa'], ['DELETE', '/api/qa/x1'], ['POST', '/api/qa/x1/repor'],
      ['POST', '/api/qa/x1/reabrir'], ['PUT', '/api/qa/x1/imagem'], ['GET', '/api/qa/x1/imagem'],
    ];
    for (const [method, path] of rotas) {
      const comCorpo = method !== 'GET';
      const req = new Request('https://app.x.pt' + path, {
        method,
        headers: { Authorization: 'Bearer ' + a.token, 'Content-Type': 'application/json' },
        body: comCorpo ? JSON.stringify({ body: 'olá' }) : undefined,
      });
      const r = await handleApi(req, env, { waitUntil() {} });
      assert.equal(r.status, 404, method + ' ' + path);
      if (comCorpo) assert.equal(req.bodyUsed, false, method + ' ' + path + ' leu o corpo');
    }
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM qa_tickets').first();
    assert.equal(n.n, 0, 'nada se gravou');
  });

  test('um caminho que só começa por /api/qa não é destas rotas', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const r = await resp(pedir(env, a, '/api/qaz'));
    assert.equal(r.status, 404);
    assert.equal(r.error, 'Rota desconhecida.');
  });
});

/* -------------------------------- criar -------------------------------- */

describe('criar um ticket', () => {
  test('grava a descrição aparada, a gravidade, o contexto em JSON e quem o escreveu', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const r = await criar(env, a, { body: '  O botão some no escuro  ', severity: 'bloqueia', context: { ecra: { tab: 'casas' }, versao: 43 } });
    assert.equal(r.status, 201);
    assert.equal(r.ok, true);
    const l = await daBase(env, r.id);
    assert.equal(l.user_id, a.id);
    assert.equal(l.body, 'O botão some no escuro');
    assert.equal(l.severity, 'bloqueia');
    assert.deepEqual(JSON.parse(l.context), { ecra: { tab: 'casas' }, versao: 43 });
    assert.equal(l.status, 'a-fazer');
    assert.equal(l.image_key, null);
    assert.equal(l.removed_at, null);
    assert.ok(l.created_at > 0 && l.updated_at === l.created_at);
  });

  test('sem descrição (ou só espaços, ou não texto) é 400 «Escreve o que viste.»; acima de 4000 também recusa', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    for (const corpo of [{}, { body: '   \n ' }, { body: 42 }, { body: ['x'] }]) {
      const r = await criar(env, a, corpo);
      assert.equal(r.status, 400, JSON.stringify(corpo));
      assert.equal(r.error, 'Escreve o que viste.');
    }
    const nao = await resp(pedir(env, a, '/api/qa', 'POST', 'isto não é json'));
    assert.equal(nao.status, 400);
    const longo = await criar(env, a, { body: 'a'.repeat(4001) });
    assert.equal(longo.status, 400);
    assert.match(longo.error, /4000 caracteres/);
    const justo = await criar(env, a, { body: 'a'.repeat(4000) });
    assert.equal(justo.status, 201, '4000 cabe');
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM qa_tickets').first();
    assert.equal(n.n, 1);
  });

  test('uma gravidade fora das três fica nula; um contexto que não é objeto fica nulo', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    for (const severity of ['urgente', 'BLOQUEIA', 3, null, undefined]) {
      const r = await criar(env, a, { body: 'x', severity, context: { a: 1 } });
      assert.equal((await daBase(env, r.id)).severity, null, String(severity));
    }
    for (const g of ['bloqueia', 'incomoda', 'detalhe']) {
      const r = await criar(env, a, { body: 'x', severity: g });
      assert.equal((await daBase(env, r.id)).severity, g);
    }
    for (const context of ['texto', 7, ['a'], null]) {
      const r = await criar(env, a, { body: 'x', context });
      assert.equal((await daBase(env, r.id)).context, null, JSON.stringify(context));
    }
  });

  test('o contexto grande corta-se aos 16 KB pelos passos mais antigos do rasto', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const rasto = Array.from({ length: 400 }, (_, i) => 'passo ' + i + ' ' + 'ã'.repeat(60));
    const r = await criar(env, a, { body: 'x', context: { ecra: { tab: 'agenda' }, versao: 43, rasto } });
    const guardado = (await daBase(env, r.id)).context;
    assert.ok(bytes(guardado) <= 16 * 1024, 'cabe nos 16 KB: ' + bytes(guardado));
    const o = JSON.parse(guardado);
    assert.equal(o.cortado, true, 'diz que foi cortado');
    assert.deepEqual(o.ecra, { tab: 'agenda' }, 'o resto fica');
    assert.equal(o.versao, 43);
    assert.ok(o.rasto.length > 50 && o.rasto.length < 400, 'ficaram ' + o.rasto.length);
    assert.equal(o.rasto[o.rasto.length - 1], rasto[399], 'fica o passo mais recente');
    assert.deepEqual(o.rasto, rasto.slice(400 - o.rasto.length), 'saíram só os mais antigos, pela ordem');
    // e o mais que cabia: mais um passo já não cabia
    const maisUm = JSON.stringify({ ...o, rasto: rasto.slice(400 - o.rasto.length - 1) });
    assert.ok(bytes(maisUm) > 16 * 1024, 'não se cortou mais do que era preciso');
  });

  test('sem rasto que chegue, saem as chaves maiores; um contexto pequeno fica tal e qual', () => {
    const grande = { ecra: { tab: 'casas' }, agente: 'x'.repeat(20000), versao: 43, rasto: ['a'] };
    const o = JSON.parse(contextoParaGuardar(grande));
    assert.equal(o.cortado, true);
    assert.equal(o.agente, undefined, 'saiu a chave que não cabia');
    assert.deepEqual(o.ecra, { tab: 'casas' });
    assert.equal(o.versao, 43);
    const pequeno = { ecra: { tab: 'casas', ficha: null }, rasto: ['abrir'] };
    assert.equal(contextoParaGuardar(pequeno), JSON.stringify(pequeno), 'sem cortado quando cabe');
    assert.equal(grande.agente.length, 20000, 'o objeto de quem chamou não muda');
  });

  test('contextos hostis: milhares de chaves cortam-se depressa, e um aninhado sem fim não deita abaixo o ticket', async () => {
    const muitas = {};
    for (let i = 0; i < 40000; i++) muitas['k' + i] = 'v'.repeat(i % 50);
    const t0 = Date.now();
    const s = contextoParaGuardar(muitas);
    assert.ok(Date.now() - t0 < 2000, 'demorou ' + (Date.now() - t0) + ' ms');
    assert.ok(bytes(s) <= 16 * 1024);
    assert.equal(JSON.parse(s).cortado, true);

    const env = ambiente();
    const a = await conta(env, 'Ana');
    const fundo = '{"ecra":' + '['.repeat(200000) + ']'.repeat(200000) + '}';
    const corpo = '{"body":"aninhado","context":' + fundo + '}';
    const r = await resp(pedir(env, a, '/api/qa', 'POST', corpo));
    assert.equal(r.status, 201, 'o ticket grava-se');
    const l = await daBase(env, r.id);
    assert.equal(l.body, 'aninhado');
    assert.ok(l.context === null || bytes(l.context) <= 16 * 1024, 'o contexto ou cabe ou fica de fora');
  });
});

/* -------------------------------- listar ------------------------------- */

describe('listar os tickets', () => {
  test('abertos primeiro (o mais recente à frente), depois os resolvidos (o resolvido há menos tempo à frente), sem os removidos', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const ids = {};
    for (const n of ['abertoVelho', 'abertoNovo', 'resolvidoCedo', 'resolvidoTarde', 'removido']) {
      ids[n] = (await criar(env, a, { body: n })).id;
    }
    const t = Date.now();
    await mexer(env, ids.abertoVelho, { created_at: t - 5 * HORA });
    await mexer(env, ids.abertoNovo, { created_at: t - 1 * HORA });
    await mexerCartao(env, ids.resolvidoCedo, { coluna_id: 'human-tests' });
    await mexerCartao(env, ids.resolvidoTarde, { coluna_id: 'human-tests' });
    await mexer(env, ids.resolvidoCedo, { created_at: t - 1 * HORA, resolution: 'feito', resolved_at: t - 4 * HORA });
    await mexer(env, ids.resolvidoTarde, { created_at: t - 9 * HORA, resolution: 'feito', resolved_at: t - 2 * HORA });
    assert.equal((await resp(pedir(env, a, '/api/qa/' + ids.removido, 'DELETE'))).status, 200);
    const lista = await listar(env, a);
    assert.deepEqual(lista.map((x) => x.titulo), ['abertoNovo', 'abertoVelho', 'resolvidoTarde', 'resolvidoCedo']);
  });

  test('os abertos pela prioridade do cartão (a da gravidade ao nascer, e a que o kanban lhe der), e em cada uma o mais recente à frente (KAN-115)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const t = Date.now();
    const casos = [['semNovo', null, 1], ['detalhe', 'detalhe', 2], ['bloqueiaVelho', 'bloqueia', 9], ['incomoda', 'incomoda', 3],
      ['bloqueiaNovo', 'bloqueia', 4], ['semVelho', null, 8], ['resolvidoBloqueia', 'bloqueia', 1]];
    for (const [nome, grav, horas] of casos) {
      const id = (await criar(env, a, { body: nome, severity: grav || undefined })).id;
      if (nome.startsWith('resolvido')) await mexerCartao(env, id, { coluna_id: 'human-tests' });
      await mexer(env, id, nome.startsWith('resolvido')
        ? { created_at: t - horas * HORA, resolution: 'feito', resolved_at: t }
        : { created_at: t - horas * HORA });
    }
    let lista = await listar(env, a);
    // bloqueia → Mais alta (1), incomoda → Alta (2), sem → Média (3), detalhe → Baixa (4)
    assert.deepEqual(lista.map((x) => x.titulo), ['bloqueiaNovo', 'bloqueiaVelho', 'incomoda', 'semNovo', 'semVelho', 'detalhe', 'resolvidoBloqueia']);
    assert.deepEqual(lista.map((x) => x.prioridade), [1, 1, 2, 3, 3, 4, 1]);
    // a prioridade é a do cartão: o kanban muda-a e a pílula segue
    await mexerCartao(env, lista.find((x) => x.titulo === 'detalhe').id, { prioridade: 1 });
    lista = await listar(env, a);
    assert.deepEqual(lista.slice(0, 3).map((x) => x.titulo), ['detalhe', 'bloqueiaNovo', 'bloqueiaVelho']);
  });

  test('as colunas do kanban: A fazer, depois Auto Tests (cada uma por prioridade), depois Human Tests', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const t = Date.now();
    const casos = [['novoSem', null, 'a-fazer', 1], ['emDetalhe', 'detalhe', 'auto-tests', 1], ['resolvido', 'bloqueia', 'human-tests', 1],
      ['emBloqueia', 'bloqueia', 'auto-tests', 5], ['novoBloqueia', 'bloqueia', 'a-fazer', 9], ['emBloqueiaNovo', 'bloqueia', 'auto-tests', 2]];
    for (const [nome, grav, status, horas] of casos) {
      const id = (await criar(env, a, { body: nome, severity: grav || undefined })).id;
      // o resolvido e o em resolução de detalhe mexidos há menos tempo: a ordem não pode vir do updated_at
      await mexerCartao(env, id, { coluna_id: status, updated_at: nome === 'emDetalhe' ? t : t - 10 * HORA });
      await mexer(env, id, status === 'human-tests'
        ? { created_at: t - horas * HORA, resolution: 'feito', resolved_at: t + HORA }
        : { created_at: t - horas * HORA, updated_at: nome === 'emDetalhe' ? t : t - 10 * HORA });
    }
    const lista = await listar(env, a);
    assert.deepEqual(lista.map((x) => x.titulo), ['novoBloqueia', 'novoSem', 'emBloqueiaNovo', 'emBloqueia', 'emDetalhe', 'resolvido']);
    assert.equal(lista.find((x) => x.titulo === 'emDetalhe').status, 'auto-tests');
  });

  test('cada ticket traz o autor com nome e email, a imagem como sim/não e o contexto como objeto', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana Lopes');
    const comImg = (await criar(env, a, { body: 'com imagem', severity: 'detalhe', context: { ecra: { tab: 'casas', ficha: { tipo: 'casa', id: 'h1' } } } })).id;
    await criar(env, a, { body: 'sem imagem' });
    assert.equal((await subir(env, a, comImg, PNG, 'image/png')).status, 200);
    const lista = await listar(env, a);
    const t = lista.find((x) => x.id === comImg);
    assert.deepEqual(t.autor, { id: a.id, nome: 'Ana Lopes', email: a.email, discord: null });
    assert.equal(t.imagem, true);
    assert.deepEqual(t.context, { ecra: { tab: 'casas', ficha: { tipo: 'casa', id: 'h1' } } });
    assert.equal(t.severity, 'detalhe');
    assert.equal(t.status, 'a-fazer');
    assert.equal(t.resolution, null);
    assert.equal(t.resolved_at, null);
    assert.ok(t.created_at > 0 && t.updated_at >= t.created_at);
    assert.deepEqual(Object.keys(t).sort(), ['anexos', 'autor', 'body', 'cartao', 'context', 'created_at', 'id', 'imagem', 'pedido', 'prioridade', 'resolution', 'resolved_at', 'severity', 'status', 'ticket', 'tipo', 'titulo', 'updated_at']);
    assert.equal(t.tipo, 'erro');
    assert.equal(t.pedido, false);
    assert.match(t.cartao, /^KAN-\d+$/, 'o cartão que o ticket criou');
    assert.equal(t.ticket, true);
    assert.equal(t.titulo, 'com imagem');
    assert.equal(t.prioridade, 4, 'detalhe → Baixa');
    assert.match(t.body, /^com imagem\n\nTicket de QA #[0-9A-F]{8} · gravidade: detalhe\.$/, 'a descrição do cartão');
    const s = lista.find((x) => x.titulo === 'sem imagem');
    assert.equal(s.imagem, false);
    assert.equal(s.context, null);
    assert.equal(s.severity, null);
  });

  test('numa conta de teste o autor é a conta do Discord que pediu o /test, e fica depois de a conta sair', async () => {
    const env = ambiente();
    const t1 = await conta(env, 'Conta de teste');
    const t2 = await conta(env, 'Conta de teste');
    await env.DB.prepare('UPDATE users SET test_owner = ? WHERE id IN (?, ?)').bind('4242', t1.id, t2.id).run();
    await env.SESSIONS.put('teste:nome:4242', 'Martinho');
    const id1 = (await criar(env, t1, { body: 'com nome' })).id;
    await env.SESSIONS.delete('teste:nome:4242');
    const id2 = (await criar(env, t2, { body: 'sem nome na ligação' })).id;
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(t1.id).run();   // o /test limpar
    const lista = await listar(env, t2);
    assert.deepEqual(lista.find((x) => x.id === id1).autor.discord, { id: '4242', nome: 'Martinho' }, 'o nome guardou-se ao criar');
    assert.deepEqual(lista.find((x) => x.id === id2).autor.discord, { id: '4242', nome: '' }, 'sem nome, fica o id');
    assert.equal(lista.find((x) => x.id === id1).autor.nome, '', 'a conta de teste já saiu, o Discord fica');
  });

  test('sem o nome da ligação, o nome vem do bot: ao criar, e nos tickets que ficaram só com o id', async () => {
    const fetchReal = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (url, opts) => {
      pedidos.push({ url: String(url), auth: opts && opts.headers && opts.headers.Authorization });
      if (String(url) === 'https://discord.com/api/v10/users/4242') return new Response(JSON.stringify({ id: '4242', username: 'martinho', global_name: 'Martinho Santos' }));
      if (String(url) === 'https://discord.com/api/v10/users/5151') return new Response(JSON.stringify({ id: '5151', username: 'rui_qa', global_name: null }));
      return new Response('{}', { status: 404 });
    };
    try {
      const env = ambiente();
      const t1 = await conta(env, 'Conta de teste');
      const t2 = await conta(env, 'Conta de teste');
      await env.DB.prepare('UPDATE users SET test_owner = ? WHERE id = ?').bind('4242', t1.id).run();
      await env.DB.prepare('UPDATE users SET test_owner = ? WHERE id = ?').bind('5151', t2.id).run();
      // sem token, fica só o id (como num ticket criado antes desta versão)
      const antigo = (await criar(env, t2, { body: 'antes do bot' })).id;
      assert.equal((await daBase(env, antigo)).discord_nome, null);
      assert.equal(pedidos.length, 0, 'sem token não se pergunta nada');
      env.DISCORD_BOT_TOKEN = 'tok';
      const novo = (await criar(env, t1, { body: 'com o bot' })).id;
      assert.equal((await daBase(env, novo)).discord_nome, 'Martinho Santos', 'o nome de exibição');
      assert.equal(await env.SESSIONS.get('teste:nome:4242'), 'Martinho Santos', 'guardado no KV');
      assert.equal(pedidos[0].auth, 'Bot tok');
      const lista = await listar(env, t1);
      assert.deepEqual(lista.find((x) => x.id === antigo).autor.discord, { id: '5151', nome: 'rui_qa' }, 'sem nome de exibição, o de utilizador');
      assert.equal((await daBase(env, antigo)).discord_nome, 'rui_qa', 'e fica gravado na linha, para o qa.mjs');
      const n = pedidos.length;
      await listar(env, t1);
      await criar(env, t1, { body: 'outra vez' });
      assert.equal(pedidos.length, n, 'depois de saber, não pergunta outra vez');
    } finally {
      globalThis.fetch = fetchReal;
    }
  });

  test('todas as contas veem e mexem em todos os tickets', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const b = await conta(env, 'Bruno');
    const id = (await criar(env, a, { body: 'da Ana' })).id;
    const vistoPeloBruno = await listar(env, b);
    assert.deepEqual(vistoPeloBruno.map((x) => [x.id, x.autor.nome]), [[id, 'Ana']]);
    assert.equal((await resp(pedir(env, b, '/api/qa/' + id, 'DELETE'))).status, 200, 'o Bruno remove');
    assert.deepEqual(await listar(env, a), [], 'e sai para a Ana também');
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/repor', 'POST'))).status, 200, 'a Ana anula');
    assert.equal((await listar(env, b)).length, 1);
  });

  test('o teto é por coluna: um A fazer cheio não tira o lugar às outras, e os de fora contam-se (KAN-539)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const t = Date.now();
    const st = env.DB.prepare(
      `INSERT INTO kanban_cartoes (id, numero, tipo, titulo, descricao, coluna_id, posicao, prioridade, relator_id, relator_nome, created_at, updated_at)
       VALUES (?, ?, 'erro', ?, '', ?, ?, 3, 'claude', 'Claude', ?, ?)`);
    // o que se via no dev a 2026-12-14: o A fazer acima do teto, e a lista só com ele
    for (let i = 0; i < 305; i++) await st.bind('c' + i, 1000 + i, 'n' + i, 'a-fazer', i, t - i, t - i).run();
    for (let i = 0; i < 3; i++) await st.bind('h' + i, 2000 + i, 'h' + i, 'human-tests', i, t - i, t - i).run();
    await st.bind('w0', 3000, 'w0', 'auto-tests', 0, t, t).run();
    await st.bind('s0', 3001, 's0', 'staging', 0, t, t).run();
    await st.bind('d0', 3002, 'd0', 'para-depois', 0, t, t).run();
    const r = await resp(pedir(env, a, '/api/qa'));
    const quantos = (col) => r.tickets.filter((x) => x.status === col).length;
    assert.equal(quantos('a-fazer'), 300, 'A fazer para no teto');
    assert.equal(quantos('auto-tests'), 1, 'Auto Tests vem');
    assert.equal(quantos('human-tests'), 3, 'Human Tests vem');
    assert.equal(quantos('staging'), 1, 'Staging vem');
    assert.equal(quantos('para-depois'), 1, 'Para depois vem');
    assert.equal(r.tickets.find((x) => x.status === 'a-fazer').id, 'KAN-1000', 'os mais recentes de A fazer ficam');
    assert.ok(!r.tickets.some((x) => ['KAN-1300', 'KAN-1304'].includes(x.id)), 'os mais antigos de A fazer ficam de fora');
    const fora = Object.fromEntries(r.colunas.map((c) => [c.id, c.deFora]));
    assert.equal(fora['a-fazer'], 5, 'os cinco de fora contam-se');
    for (const id of ['auto-tests', 'human-tests', 'staging', 'adiado', 'para-depois', 'concluido']) assert.equal(fora[id], 0, id + ' sem nenhum de fora');
    // e a ordem de sempre: as colunas pela ordem do quadro, as de fim no fim
    const ordem = [...new Set(r.tickets.map((x) => x.status))];
    assert.deepEqual(ordem, ['a-fazer', 'auto-tests', 'human-tests', 'para-depois', 'staging']);
  });
});

/* ------------------------- remover, repor, limpar ---------------------- */

describe('remover, repor e a limpeza das 24 h', () => {
  test('remover é brando: sai da lista, fica na base com removed_at, e o repor devolve-o', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'x' })).id;
    const r = await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    assert.deepEqual(r, { status: 200, ok: true });
    assert.ok((await daBase(env, id)).removed_at > 0);
    assert.deepEqual(await listar(env, a), []);
    const outra = await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    assert.equal(outra.status, 404, 'já removido');
    assert.equal(outra.error, 'Ticket não encontrado.');
    assert.equal((await resp(pedir(env, a, '/api/qa/nao-existe', 'DELETE'))).status, 404);
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/repor', 'POST'))).status, 200);
    assert.equal((await daBase(env, id)).removed_at, null);
    assert.deepEqual((await listar(env, a)).map((x) => x.id), [id]);
    assert.equal((await resp(pedir(env, a, '/api/qa/nao-existe/repor', 'POST'))).status, 404);
    assert.equal((await resp(pedir(env, a, '/api/qa/a%27b', 'DELETE'))).status, 404, 'um id sem forma de id');
  });

  test('passadas 24 h o repor já não devolve o ticket', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'x' })).id;
    await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    await mexer(env, id, { removed_at: Date.now() - 25 * HORA });
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/repor', 'POST'))).status, 404);
  });

  test('o GET e o POST apagam de vez os removidos há mais de 24 h, com a captura; os de há menos ficam', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const velho = (await criar(env, a, { body: 'velho' })).id;
    const recente = (await criar(env, a, { body: 'recente' })).id;
    const outroVelho = (await criar(env, a, { body: 'outro velho' })).id;
    await subir(env, a, velho, PNG, 'image/png');
    await subir(env, a, recente, PNG, 'image/png');
    assert.ok(env.FILES.m.has('qa/' + velho) && env.FILES.m.has('qa/' + recente));
    for (const id of [velho, recente, outroVelho]) await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    await mexer(env, velho, { removed_at: Date.now() - 25 * HORA });
    await mexer(env, recente, { removed_at: Date.now() - 23 * HORA });

    await listar(env, a);   // o GET leva o velho
    assert.equal(await daBase(env, velho), null, 'a linha saiu');
    assert.equal(env.FILES.m.has('qa/' + velho), false, 'e a captura também');
    assert.ok(await daBase(env, recente), 'o de há 23 h ainda espera pelo Anular');
    assert.ok(env.FILES.m.has('qa/' + recente));

    await mexer(env, outroVelho, { removed_at: Date.now() - 30 * HORA });
    await criar(env, a, { body: 'novo' });   // e o POST também limpa
    assert.equal(await daBase(env, outroVelho), null);
  });

  test('uma falha do R2 na limpeza não deita abaixo o pedido e a linha fica para a próxima', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'x' })).id;
    await subir(env, a, id, PNG, 'image/png');
    await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    await mexer(env, id, { removed_at: Date.now() - 25 * HORA });
    const apagar = env.FILES.delete;
    env.FILES.delete = async () => { throw new Error('R2 em baixo'); };
    const r = await resp(pedir(env, a, '/api/qa'));
    assert.equal(r.status, 200);
    assert.ok(await daBase(env, id), 'a linha fica');
    env.FILES.delete = apagar;
    await listar(env, a);
    assert.equal(await daBase(env, id), null, 'e sai na passagem seguinte');
    assert.equal(env.FILES.m.has('qa/' + id), false);
  });
});

/* -------------------------------- reabrir ------------------------------ */

describe('reabrir', () => {
  test('volta aos abertos sem resolved_at e guarda a resolução', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'x' })).id;
    await mexerCartao(env, id, { coluna_id: 'human-tests' });
    await mexer(env, id, { resolution: 'Corrigido em abc123', resolved_at: Date.now() });
    assert.equal((await listar(env, a))[0].status, 'human-tests');
    const r = await resp(pedir(env, a, '/api/qa/' + id + '/reabrir', 'POST'));
    assert.deepEqual(r, { status: 200, ok: true });
    const t = (await listar(env, a))[0];
    assert.equal(t.status, 'a-fazer');
    assert.equal(t.resolved_at, null);
    assert.equal(t.resolution, 'Corrigido em abc123', 'a resolução anterior fica');
    assert.equal((await resp(pedir(env, a, '/api/qa/nao-existe/reabrir', 'POST'))).status, 404);
    await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/reabrir', 'POST'))).status, 404, 'removido não reabre');
  });
});

/* ------------------------------- a captura ----------------------------- */

describe('a captura de ecrã', () => {
  test('sobe e volta com os mesmos bytes, o tipo certo e sem cache', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const b = await conta(env, 'Bruno');
    const id = (await criar(env, a, { body: 'x' })).id;
    const r = await subir(env, a, id, PNG, 'image/png');
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
    assert.equal((await daBase(env, id)).image_key, 'qa/' + id);
    const g = await pedir(env, b, '/api/qa/' + id + '/imagem');
    assert.equal(g.status, 200, 'outra conta também a vê');
    assert.equal(g.headers.get('Content-Type'), 'image/png');
    assert.equal(g.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(g.headers.get('X-Content-Type-Options'), 'nosniff');
    assert.deepEqual(new Uint8Array(await g.arrayBuffer()), PNG);
  });

  test('o tipo vem dos bytes: JPEG e WebP aceites, e uma segunda captura substitui a primeira', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'x' })).id;
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
    const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 9, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 1, 2]);
    assert.equal((await subir(env, a, id, jpeg, 'image/jpeg')).status, 200);
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/imagem')).headers.get('Content-Type'), 'image/jpeg');
    assert.equal((await subir(env, a, id, webp, 'image/webp; charset=binary')).status, 200);
    const g = await pedir(env, a, '/api/qa/' + id + '/imagem');
    assert.equal(g.headers.get('Content-Type'), 'image/webp');
    assert.deepEqual(new Uint8Array(await g.arrayBuffer()), webp);
    assert.equal(tipoDaImagem(Uint8Array.from([0x89, 0x50])), null, 'curto de mais');
  });

  test('tipo recusado ou bytes que não são imagem: 415; grande de mais: 413; vazia: 400', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'x' })).id;
    const texto = await subir(env, a, id, PNG, 'text/html');
    assert.equal(texto.status, 415);
    assert.match((await texto.json()).error, /PNG, JPEG ou WebP/);
    const html = new TextEncoder().encode('<script>alert(1)</script>');
    assert.equal((await subir(env, a, id, html, 'image/png')).status, 415, 'o Content-Type não chega');
    const grande = new Uint8Array(3 * 1024 * 1024 + 1);
    grande.set(PNG);
    const g = await subir(env, a, id, grande, 'image/png');
    assert.equal(g.status, 413);
    assert.match((await g.json()).error, /3 MB/);
    const justa = new Uint8Array(3 * 1024 * 1024);
    justa.set(PNG);
    assert.equal((await subir(env, a, id, justa, 'image/png')).status, 200, '3 MB cabem');
    // um Content-Length que mente para baixo não passa: conta-se o que chegou
    const mente = await handleApi(new Request('https://app.x.pt/api/qa/' + id + '/imagem', {
      method: 'PUT', headers: { Authorization: 'Bearer ' + a.token, 'Content-Type': 'image/png' }, body: grande,
    }), env, { waitUntil() {} });
    assert.equal(mente.status, 413);
    assert.equal((await subir(env, a, id, new Uint8Array(0), 'image/png')).status, 400);
  });

  test('ticket inexistente ou removido: 404 a subir e a ver; sem captura: 404', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    assert.equal((await subir(env, a, 'nao-existe', PNG, 'image/png')).status, 404);
    assert.equal(env.FILES.m.size, 0, 'nada no R2');
    const id = (await criar(env, a, { body: 'x' })).id;
    const sem = await resp(pedir(env, a, '/api/qa/' + id + '/imagem'));
    assert.equal(sem.status, 404);
    assert.equal(sem.error, 'Este ticket não tem captura.');
    await subir(env, a, id, PNG, 'image/png');
    await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    assert.equal((await pedir(env, a, '/api/qa/' + id + '/imagem')).status, 404, 'removido não se vê');
    assert.equal((await subir(env, a, id, PNG, 'image/png')).status, 404, 'nem se sobe');
  });
});

/* -------------------------------- o travão ----------------------------- */

describe('o travão', () => {
  test('30 tickets por hora por pessoa; o 31.º é 429 e a outra conta continua', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const b = await conta(env, 'Bruno');
    for (let i = 0; i < 30; i++) assert.equal((await criar(env, a, { body: 't' + i })).status, 201, 'o ' + (i + 1) + '.º');
    const r = await criar(env, a, { body: 'mais um' });
    assert.equal(r.status, 429);
    assert.match(r.error, /Espera um pouco/);
    assert.equal((await criar(env, b, { body: 'do Bruno' })).status, 201);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM qa_tickets WHERE user_id = ?').bind(a.id).first();
    assert.equal(n.n, 30);
  });
});

/* --------------------------- as colunas do kanban ------------------------ */

describe('as colunas do kanban', () => {
  // Recebe: env; id — o ticket. Devolve: a promessa do cartão vivo dele ({numero, coluna_id, origem_estado}) ou null.
  const cartaoDe = async (env, id) => {
    const r = await env.DB.prepare("SELECT numero, coluna_id, origem_estado FROM kanban_cartoes WHERE origem_tipo = 'qa' AND origem_id = ? AND removed_at IS NULL").bind(id).first();
    return r ? { ...r } : null;
  };
  // Recebe: env; quem; id; coluna. Devolve: a promessa de {status, ...}.
  const mover = (env, quem, id, coluna) => resp(pedir(env, quem, '/api/qa/' + id + '/mover', 'POST', { coluna }));

  test('o GET traz as colunas pela ordem do quadro, e o ticket nasce em A fazer com o cartão lá', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'um' })).id;
    const r = await resp(pedir(env, a, '/api/qa'));
    assert.deepEqual(r.colunas.map((c) => c.id), ['a-fazer', 'auto-tests', 'human-tests', 'staging', 'adiado', 'concluido', 'para-depois']);
    assert.deepEqual(r.colunas.find((c) => c.id === 'concluido'), { id: 'concluido', nome: 'Produção', fim: true, deFora: 0 });
    assert.deepEqual(r.colunas.filter((c) => c.id === 'staging' || c.id === 'adiado'), [{ id: 'staging', nome: 'Staging', fim: true, deFora: 0 }, { id: 'adiado', nome: 'Adiado', fim: true, deFora: 0 }]);
    assert.equal(r.tickets[0].status, 'a-fazer');
    assert.equal((await cartaoDe(env, id)).coluna_id, 'a-fazer');
  });

  test('mover leva o ticket e o cartão para a coluna; o resolved_at acompanha; a resolução fica', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'para depois' })).id;
    await mexer(env, id, { resolution: 'tentei x' });
    assert.equal((await mover(env, a, id, 'human-tests')).status, 200);
    let q = await daBase(env, id);
    assert.equal(q.status, 'human-tests');
    assert.ok(q.resolved_at > 0, 'em Human Tests conta como resolvido');
    assert.equal((await cartaoDe(env, id)).coluna_id, 'human-tests');
    assert.equal((await mover(env, a, id, 'para-depois')).status, 200);
    q = await daBase(env, id);
    assert.equal(q.status, 'para-depois');
    assert.equal(q.resolved_at, null);
    assert.equal(q.resolution, 'tentei x');
    const k = await cartaoDe(env, id);
    assert.equal(k.coluna_id, 'para-depois');
    assert.equal(k.origem_estado, 'para-depois');
    // e de Concluído (uma coluna de fim) também sai
    assert.equal((await mover(env, a, id, 'concluido')).status, 200);
    assert.equal((await mover(env, a, id, 'auto-tests')).status, 200);
    assert.equal((await daBase(env, id)).status, 'auto-tests');
    assert.equal((await cartaoDe(env, id)).coluna_id, 'auto-tests');
  });

  test('uma coluna que o kanban não tem é 400; um ticket removido ou que não existe é 404', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'um' })).id;
    for (const c of ['nao-existe', '', null, 42, "a'; DROP"]) {
      const r = await mover(env, a, id, c);
      assert.equal(r.status, 400, String(c));
      assert.match(r.error, /coluna não existe/);
    }
    assert.equal((await daBase(env, id)).status, 'a-fazer');
    assert.equal((await mover(env, a, 'nao-existe', 'concluido')).status, 404);
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'))).status, 200);
    assert.equal((await mover(env, a, id, 'concluido')).status, 404);
  });

  test('um ticket de antes do kanban (sem cartão) não está na pílula, e ganha o cartão na coluna para onde vai', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'antigo', severity: 'bloqueia' })).id;
    await env.DB.prepare("DELETE FROM kanban_cartoes WHERE origem_tipo = 'qa'").run();
    await mexer(env, id, { status: 'concluido', resolved_at: 1 });
    assert.deepEqual(await listar(env, a), [], 'não está no kanban, não está na pílula');
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/reabrir', 'POST'))).status, 200);
    const k = await cartaoDe(env, id);
    assert.equal(k.coluna_id, 'a-fazer');
    const t = (await listar(env, a))[0];
    assert.equal(t.status, 'a-fazer');
    assert.equal(t.cartao, 'KAN-' + k.numero);
  });

  test('o cartão movido no kanban leva o ticket (e o resolved_at); um cartão removido deixa-o onde está', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'um' })).id;
    const k = await cartaoDe(env, id);
    const moveCartao = (col) => env.DB.prepare('UPDATE kanban_cartoes SET coluna_id = ?, updated_at = ? WHERE numero = ?').bind(col, Date.now(), k.numero).run();
    await moveCartao('human-tests');
    let q = await daBase(env, id);
    assert.equal(q.status, 'human-tests');
    assert.ok(q.resolved_at > 0);
    assert.equal((await cartaoDe(env, id)).origem_estado, 'human-tests');
    await moveCartao('concluido');
    const resolvido = (await daBase(env, id)).resolved_at;
    assert.equal((await daBase(env, id)).status, 'concluido');
    assert.equal(resolvido, q.resolved_at, 'de Human Tests a Concluído o resolved_at fica');
    await moveCartao('para-depois');
    q = await daBase(env, id);
    assert.equal(q.status, 'para-depois');
    assert.equal(q.resolved_at, null);
    // removido no kanban por SQL (sem a rota, que leva o ticket): o ticket fica; reposto, volta à coluna do cartão
    await env.DB.prepare('UPDATE kanban_cartoes SET removed_at = 1 WHERE numero = ?').bind(k.numero).run();
    await mover(env, a, id, 'auto-tests');
    assert.equal((await daBase(env, id)).status, 'auto-tests');
    assert.deepEqual(await listar(env, a), [], 'um cartão removido não está na pílula');
    await env.DB.prepare('UPDATE kanban_cartoes SET removed_at = NULL WHERE numero = ?').bind(k.numero).run();
    assert.equal((await daBase(env, id)).status, 'para-depois', 'reposto, o cartão manda');
  });

  test('a lista: as colunas pela ordem do quadro, Para depois antes de Staging e Adiado (as de fim no fim), e sem os de Produção (KAN-155)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const ids = {};
    for (const n of ['concluido', 'adiado', 'staging', 'para-depois', 'human-tests', 'a-fazer', 'auto-tests']) {
      ids[n] = (await criar(env, a, { body: n })).id;
      if (n !== 'a-fazer') assert.equal((await mover(env, a, ids[n], n)).status, 200);
    }
    assert.deepEqual((await listar(env, a)).map((t) => t.status), ['a-fazer', 'auto-tests', 'human-tests', 'para-depois', 'staging', 'adiado']);
    // o de Produção continua lá, só não está na pílula
    assert.equal((await daBase(env, ids.concluido)).status, 'concluido');
    // em Staging e em Adiado o ticket está resolvido (de fim), como em Produção
    for (const n of ['staging', 'adiado', 'concluido']) assert.ok((await daBase(env, ids[n])).resolved_at > 0, n);
  });
});

/* ------------------------------ os comentários ----------------------------- */

describe('os comentários de um ticket', () => {
  // Recebe: env; quem; id; texto. Devolve: a promessa de {status, ...}.
  const comentar = (env, quem, id, texto) => resp(pedir(env, quem, '/api/qa/' + id + '/comentarios', 'POST', { texto }));
  // Recebe: env; quem; id. Devolve: a promessa de {status, comentarios}.
  const comentarios = (env, quem, id) => resp(pedir(env, quem, '/api/qa/' + id + '/comentarios'));
  // Recebe: env; id — o ticket. Devolve: a promessa do cartão vivo dele, ou null.
  const cartaoDe = async (env, id) => {
    const r = await env.DB.prepare("SELECT id, numero, coluna_id, origem_estado, updated_at FROM kanban_cartoes WHERE origem_tipo = 'qa' AND origem_id = ? AND removed_at IS NULL").bind(id).first();
    return r ? { ...r } : null;
  };

  test('comentar grava no cartão com o autor, com as mudanças de linha, e passa ticket e cartão a A fazer de fora da fila; na fila ficam (KAN-107, KAN-140)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const b = await conta(env, 'Bruno');
    const id = (await criar(env, a, { body: 'O filtro some' })).id;
    for (const [col, para] of [['human-tests', 'a-fazer'], ['concluido', 'a-fazer'], ['para-depois', 'a-fazer'], ['auto-tests', 'auto-tests']]) {
      assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/mover', 'POST', { coluna: col }))).status, 200);
      await mexer(env, id, { resolution: 'tentei x' });
      const r = await comentar(env, b, id, '  Continua a falhar\r\nno escuro.  ');
      assert.equal(r.status, 201, col);
      assert.equal(r.coluna, para, col);
      const q = await daBase(env, id);
      assert.equal(q.status, para, 'de ' + col + ' para ' + para);
      assert.equal(q.resolved_at, null);
      assert.equal(q.resolution, 'tentei x', 'a resolução fica (a anterior)');
      const k = await cartaoDe(env, id);
      assert.equal(k.coluna_id, para);
      assert.equal(k.origem_estado, para);
      const h = await env.DB.prepare("SELECT antes, depois, autor_id, autor_nome FROM kanban_historico WHERE cartao_id = ? AND campo = 'coluna' ORDER BY id DESC LIMIT 1").bind(k.id).first();
      if (para !== col) assert.deepEqual({ ...h }, { antes: col, depois: para, autor_id: b.id, autor_nome: 'Bruno' }, 'a linha do histórico é de quem comentou');
      else assert.deepEqual([h.antes, h.depois], ['a-fazer', col], 'na fila, o comentário não deixa linha: a última é a do mover');
    }
    const r = await comentar(env, b, id, 'De novo');
    assert.equal(r.status, 201, 'na fila, comenta na mesma');
    assert.deepEqual([r.status, r.comentario.texto, r.comentario.autor, r.comentario.meu], [201, 'De novo', { id: b.id, nome: 'Bruno' }, true]);
    const k = await cartaoDe(env, id);
    const linhas = (await env.DB.prepare('SELECT autor_id, autor_nome, texto FROM kanban_comentarios WHERE cartao_id = ? ORDER BY created_at, rowid').bind(k.id).all()).results;
    assert.equal(linhas.length, 5);
    assert.deepEqual({ ...linhas[0] }, { autor_id: b.id, autor_nome: 'Bruno', texto: 'Continua a falhar\nno escuro.' });
    assert.equal(k.updated_at, r.comentario.created_at, 'o cartão sobe na última alteração');
    // a leitura: os do cartão, do mais antigo para o mais recente, com o meu de quem pede
    const lidos = await comentarios(env, a, id);
    assert.equal(lidos.status, 200);
    assert.equal(lidos.comentarios.length, 5);
    assert.deepEqual(Object.keys(lidos.comentarios[0]).sort(), ['anexos', 'autor', 'created_at', 'id', 'meu', 'texto', 'updated_at']);
    assert.equal(lidos.comentarios[4].texto, 'De novo');
    assert.equal(lidos.comentarios[4].meu, false, 'o Bruno escreveu-o, a Ana lê-o');
    assert.equal((await comentarios(env, b, id)).comentarios[4].meu, true);
    // a lista não os traz (só a janela de um ticket os pede)
    assert.equal('comentarios' in (await listar(env, a))[0], false);
  });

  test('um ticket sem cartão (de antes do kanban) ganha-o em A fazer, com o comentário; sem nenhum, a leitura é vazia (KAN-107)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'antigo', severity: 'bloqueia' })).id;
    await env.DB.prepare("DELETE FROM kanban_cartoes WHERE origem_tipo = 'qa'").run();
    await mexer(env, id, { status: 'concluido', resolved_at: 1 });
    assert.deepEqual((await comentarios(env, a, id)).comentarios, []);
    assert.equal((await comentar(env, a, id, 'Voltou a acontecer')).status, 201);
    const k = await cartaoDe(env, id);
    assert.equal(k.coluna_id, 'a-fazer');
    assert.equal((await daBase(env, id)).status, 'a-fazer');
    assert.deepEqual((await comentarios(env, a, id)).comentarios.map((c) => c.texto), ['Voltou a acontecer']);
    assert.equal((await listar(env, a))[0].cartao, 'KAN-' + k.numero);
  });

  test('sem ENV_NAME 404 sem ler o corpo; texto vazio ou longo 400; ticket removido ou que não existe 404; cartão removido 409; o travão (KAN-107)', async () => {
    const prod = ambiente({ ENV_NAME: undefined });
    const p = await conta(prod, 'Ana');
    for (const method of ['POST', 'GET']) {
      const req = new Request('https://app.x.pt/api/qa/x1/comentarios', {
        method, headers: { Authorization: 'Bearer ' + p.token, 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({ texto: 'olá' }) : undefined,
      });
      const r = await handleApi(req, prod, { waitUntil() {} });
      assert.equal(r.status, 404, method);
      assert.equal(req.bodyUsed, false, method + ' leu o corpo');
    }
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'um' })).id;
    for (const texto of ['', '   \n  ', undefined, 42, null]) {
      const r = await comentar(env, a, id, texto);
      assert.equal(r.status, 400, JSON.stringify(texto));
      assert.equal(r.error, 'Escreve o comentário.');
    }
    const longo = await comentar(env, a, id, 'x'.repeat(4001));
    assert.equal(longo.status, 400);
    assert.match(longo.error, /passa dos 4000 caracteres/);
    assert.equal((await comentar(env, a, id, '  ' + 'y'.repeat(4000) + '  ')).status, 201, 'os 4000 depois de aparar cabem');
    assert.equal((await daBase(env, id)).status, 'a-fazer', 'em A fazer, fica');
    assert.equal((await comentar(env, a, 'nao-existe', 'x')).status, 404);
    assert.equal((await comentarios(env, a, 'nao-existe')).status, 404);
    assert.equal((await comentar(env, a, 'a%27b', 'x')).status, 404, 'um id sem forma de id');
    // o cartão removido no kanban: o comentário não teria onde ficar, e o ticket fica onde está
    const id2 = (await criar(env, a, { body: 'dois' })).id;
    await env.DB.prepare("UPDATE kanban_cartoes SET removed_at = 1 WHERE origem_tipo = 'qa' AND origem_id = ?").bind(id2).run();
    const sem = await comentar(env, a, id2, 'x');
    assert.equal(sem.status, 409);
    assert.match(sem.error, /cartão deste ticket foi removido/);
    assert.equal((await daBase(env, id2)).status, 'a-fazer');
    // removido o ticket, 404
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'))).status, 200);
    assert.equal((await comentar(env, a, id, 'x')).status, 404);
    assert.equal((await comentarios(env, a, id)).status, 404);
    // o travão: 60 por hora por pessoa
    const id3 = (await criar(env, a, { body: 'três' })).id;
    await env.DB.prepare('INSERT OR REPLACE INTO rate_limits (k, n, expires_at) VALUES (?, 60, ?)').bind('qa-comentario:' + a.id, Date.now() + HORA).run();
    const travado = await comentar(env, a, id3, 'x');
    assert.equal(travado.status, 429);
    assert.equal((await daBase(env, id3)).status, 'a-fazer', 'travado, nada muda');
    const b = await conta(env, 'Bruno');
    assert.equal((await comentar(env, b, id3, 'x')).status, 201, 'a outra pessoa continua');
  });

  test('numa conta de teste o comentário é da pessoa do Discord, como no kanban (KAN-107)', async () => {
    const env = ambiente();
    const t1 = await conta(env, 'Conta de teste');
    await env.DB.prepare('UPDATE users SET test_owner = ? WHERE id = ?').bind('4242', t1.id).run();
    await env.SESSIONS.put('teste:nome:4242', 'Martinho');
    const id = (await criar(env, t1, { body: 'um' })).id;
    const r = await comentar(env, t1, id, 'Ainda falha');
    assert.deepEqual(r.comentario.autor, { id: '4242', nome: 'Martinho' });
    assert.equal((await comentarios(env, t1, id)).comentarios[0].meu, true);
  });
});

/* ------------------- a pílula é a vista dos Erros do kanban ------------------- */

describe('a pílula é a vista dos Erros do kanban (KAN-115)', () => {
  /* Um cartão escrito direto na base, como o kanban o deixa (sem passar pelas rotas do back office).
     Recebe: env; numero; campos — junta-se a um Erro em A fazer, prioridade 3, do Mestre.
     Devolve: a promessa do id do cartão. */
  const cartao = async (env, numero, campos) => {
    const c = Object.assign({ id: 'c' + numero, numero, tipo: 'erro', titulo: 'Cartão ' + numero, descricao: 'Descrição ' + numero, coluna_id: 'a-fazer',
      posicao: numero, prioridade: 3, relator_id: 'm1', relator_nome: 'Mestre', created_at: Date.now() - numero, updated_at: Date.now() - numero }, campos);
    const ks = Object.keys(c);
    await env.DB.prepare('INSERT INTO kanban_cartoes (' + ks.join(', ') + ') VALUES (' + ks.map(() => '?').join(', ') + ')').bind(...ks.map((k) => c[k])).run();
    return c.id;
  };
  // Recebe: env; numero. Devolve: a promessa da linha do cartão.
  const lido = async (env, numero) => ({ ...(await env.DB.prepare('SELECT * FROM kanban_cartoes WHERE numero = ?').bind(numero).first()) });
  // Recebe: env; quem. Devolve: a promessa do corpo do GET /api/qa em texto, tal como sai do servidor.
  const fetch1 = async (env, quem) => {
    const r = await pedir(env, quem, '/api/qa');
    return typeof r.text === 'function' ? r.text() : JSON.stringify(await r);
  };

  test('o GET traz todos os cartões vivos fora de Produção, de todos os tipos, e não traz os removidos nem os de Produção (KAN-155)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const qa = (await criar(env, a, { body: 'do QA', severity: 'bloqueia' })).id;
    await cartao(env, 501, { titulo: 'Erro à mão', prioridade: 2 });
    await cartao(env, 502, { tipo: 'tarefa', titulo: 'Uma tarefa' });
    await cartao(env, 503, { titulo: 'Erro removido', removed_at: 1 });
    await cartao(env, 505, { tipo: 'epico', titulo: 'Já em produção', coluna_id: 'concluido' });
    await cartao(env, 506, { tipo: 'historia', titulo: 'A ir no promove', coluna_id: 'staging' });
    await cartao(env, 507, { tipo: 'subtarefa', titulo: 'Fica no dev', coluna_id: 'adiado' });
    let lista = await listar(env, a);
    assert.deepEqual(lista.map((x) => [x.ticket ? 'qa' : x.cartao, x.tipo, x.ticket, x.prioridade]),
      [['qa', 'erro', true, 1], ['KAN-501', 'erro', false, 2], ['KAN-502', 'tarefa', false, 3], ['KAN-506', 'historia', false, 3], ['KAN-507', 'subtarefa', false, 3]],
      'A fazer pela prioridade, e as de fim no fim, sem Produção');
    const mao = lista.find((x) => x.cartao === 'KAN-501');
    assert.deepEqual(mao, {
      id: 'KAN-501', cartao: 'KAN-501', ticket: false, tipo: 'erro', pedido: false, titulo: 'Erro à mão', body: 'Descrição 501', prioridade: 2, status: 'a-fazer',
      severity: null, context: null, imagem: false, anexos: 0, resolution: null, resolved_at: null, created_at: mao.created_at, updated_at: mao.updated_at,
      autor: { id: 'm1', nome: 'Mestre', email: '', discord: null },
    });
    assert.equal(lista.find((x) => x.ticket).id, qa, 'o de QA leva o id do ticket');
    // o de QA que passa a Tarefa continua lá (já não é só para os Erros), com o ticket
    await env.DB.prepare("UPDATE kanban_cartoes SET tipo = 'tarefa' WHERE origem_id = ?").bind(qa).run();
    lista = await listar(env, a);
    assert.equal(lista.find((x) => x.ticket).tipo, 'tarefa');
    // e o que vai a Produção sai
    await env.DB.prepare("UPDATE kanban_cartoes SET coluna_id = 'concluido' WHERE numero = 506").run();
    assert.deepEqual((await listar(env, a)).map((x) => x.cartao).filter((c) => c === 'KAN-506'), []);
  });

  test('um cartão de um pedido vem só com a chave e o título, para toda a gente, e as rotas não lhe chegam (KAN-155)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const SEGREDO = 'O texto que a pessoa escreveu, com o email ana@exemplo.pt.';
    await cartao(env, 510, { tipo: 'historia', titulo: 'Exportar', descricao: SEGREDO, origem_tipo: 'pedido', origem_id: 'p1', prioridade: 1, relator_id: 'automatico', relator_nome: 'Sincronização' });
    // um cartão de um pedido em Human Tests, com a etiqueta suporte que a sincronização lhe põe
    await cartao(env, 511, { tipo: 'historia', titulo: 'Responder ao pedido', descricao: SEGREDO, origem_tipo: 'pedido', origem_id: 'p2', coluna_id: 'human-tests' });
    await env.DB.prepare("INSERT INTO kanban_etiquetas (cartao_id, etiqueta) VALUES ('c511', 'suporte')").run();
    const r = await fetch1(env, a);
    assert.doesNotMatch(r, /O texto que a pessoa escreveu|ana@exemplo/, 'o texto da pessoa nunca sai do servidor');
    const lista = JSON.parse(r).tickets;
    assert.deepEqual(lista.map((x) => [x.cartao, x.tipo, x.pedido, x.titulo, x.body, x.autor.nome, x.ticket]), [
      ['KAN-510', 'historia', true, 'Exportar', '', '', false],
      ['KAN-511', 'historia', true, 'Responder ao pedido', '', '', false],
    ]);
    for (const ch of ['KAN-510', 'KAN-511']) {
      assert.equal((await resp(pedir(env, a, '/api/qa/' + ch + '/comentarios'))).status, 404, ch + ': nem se leem os comentários');
      assert.equal((await resp(pedir(env, a, '/api/qa/' + ch + '/mover', 'POST', { coluna: 'staging' }))).status, 404, ch + ': nem se mexe nele');
    }
    assert.equal((await lido(env, 511)).coluna_id, 'human-tests');
  });

  test('um cartão com a etiqueta suporte e sem a origem de um pedido vem inteiro, e comenta-se e decide-se como os outros (KAN-238)', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    await cartao(env, 512, { tipo: 'erro', titulo: 'O email do pedido de ajuda', descricao: 'Achado da folha: o email diz responder na app.', coluna_id: 'human-tests' });
    await env.DB.prepare("INSERT INTO kanban_etiquetas (cartao_id, etiqueta) VALUES ('c512', 'suporte')").run();
    const item = (await listar(env, a)).find((x) => x.cartao === 'KAN-512');
    assert.deepEqual([item.pedido, item.tipo, item.body], [false, 'erro', 'Achado da folha: o email diz responder na app.']);
    assert.equal((await resp(pedir(env, a, '/api/qa/KAN-512/comentarios'))).status, 200, 'lê os comentários');
    const r = await resp(pedir(env, a, '/api/qa/KAN-512/comentarios', 'POST', { texto: 'Devo poder ver este ticket' }));
    assert.equal(r.status, 201);
    assert.equal(r.coluna, 'a-fazer', 'o comentário em Human Tests devolve-o a A fazer, como aos outros');
    assert.deepEqual(await resp(pedir(env, a, '/api/qa/KAN-512/mover', 'POST', { coluna: 'human-tests' })), { status: 200, ok: true });
  });

  test('num cartão sem ticket, comentar, mover, Enviar para produção e reabrir escrevem no cartão; remover e repor são 403; captura 404', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    await cartao(env, 520, { titulo: 'Sem ticket' });
    const k = (await lido(env, 520)).id;
    // comentar em A fazer: fica lá
    let r = await resp(pedir(env, a, '/api/qa/KAN-520/comentarios', 'POST', { texto: '  Visto no Samsung  ' }));
    assert.equal(r.status, 201);
    assert.equal(r.coluna, 'a-fazer');
    assert.deepEqual(r.comentario.autor, { id: a.id, nome: 'Ana' });
    const c = await resp(pedir(env, a, '/api/qa/kan-520/comentarios'));
    assert.deepEqual(c.comentarios.map((x) => [x.texto, x.meu]), [['Visto no Samsung', true]], 'os comentários do cartão (a chave em qualquer caixa)');
    // mover para Human Tests: o cartão vai, com a linha no histórico
    r = await resp(pedir(env, a, '/api/qa/KAN-520/mover', 'POST', { coluna: 'human-tests' }));
    assert.deepEqual(r, { status: 200, ok: true });
    assert.equal((await lido(env, 520)).coluna_id, 'human-tests');
    const hist = await env.DB.prepare("SELECT antes, depois, autor_id FROM kanban_historico WHERE cartao_id = ? AND campo = 'coluna'").bind(k).all();
    assert.deepEqual(hist.results.map((h) => ({ ...h })), [{ antes: 'a-fazer', depois: 'human-tests', autor_id: a.id }]);
    assert.equal((await listar(env, a))[0].status, 'human-tests');
    // comentar em Human Tests: volta a A fazer, como no kanban (KAN-140)
    r = await resp(pedir(env, a, '/api/qa/KAN-520/comentarios', 'POST', { texto: 'Ainda falha' }));
    assert.equal(r.coluna, 'a-fazer');
    assert.equal((await lido(env, 520)).coluna_id, 'a-fazer');
    // Enviar para produção: Staging, com o concluido_at (é de fim); reabrir: A fazer, sem ele
    assert.equal((await resp(pedir(env, a, '/api/qa/KAN-520/mover', 'POST', { coluna: 'staging' }))).status, 200);
    let l = await lido(env, 520);
    assert.equal(l.coluna_id, 'staging');
    assert.ok(l.concluido_at > 0);
    assert.ok((await listar(env, a))[0].resolved_at > 0, 'numa coluna de fim conta como resolvido');
    assert.equal((await resp(pedir(env, a, '/api/qa/KAN-520/reabrir', 'POST'))).status, 200);
    l = await lido(env, 520);
    assert.deepEqual([l.coluna_id, l.concluido_at], ['a-fazer', null]);
    // as recusas
    assert.equal((await resp(pedir(env, a, '/api/qa/KAN-520/mover', 'POST', { coluna: 'nao-existe' }))).status, 400);
    for (const [m, p] of [['DELETE', ''], ['POST', '/repor']]) {
      const x = await resp(pedir(env, a, '/api/qa/KAN-520' + p, m));
      assert.equal(x.status, 403, m + p);
      assert.match(x.error, /remove-se no kanban/);
    }
    assert.equal((await lido(env, 520)).removed_at, null, 'e o cartão fica');
    assert.equal((await resp(pedir(env, a, '/api/qa/KAN-520/imagem'))).status, 404);
    assert.equal((await resp(pedir(env, a, '/api/qa/KAN-520/comentarios', 'POST', { texto: '' }))).status, 400);
  });

  test('a chave de um removido, de um pedido ou que não existe é 404; a de uma Tarefa move-a; a de um cartão de QA vale o ticket', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    await cartao(env, 530, { tipo: 'tarefa' });
    await cartao(env, 531, { removed_at: 1 });
    await cartao(env, 532, { tipo: 'historia', origem_tipo: 'pedido', origem_id: 'p9' });
    for (const ch of ['KAN-531', 'KAN-532', 'KAN-999', 'KAN-0']) {
      assert.equal((await resp(pedir(env, a, '/api/qa/' + ch + '/mover', 'POST', { coluna: 'staging' }))).status, 404, ch);
    }
    assert.equal((await resp(pedir(env, a, '/api/qa/KAN-530/mover', 'POST', { coluna: 'adiado' }))).status, 200, 'uma Tarefa já está na pílula (KAN-155)');
    assert.equal((await lido(env, 530)).coluna_id, 'adiado');
    const id = (await criar(env, a, { body: 'do QA' })).id;
    const chave = (await listar(env, a)).find((x) => x.id === id).cartao;
    assert.equal((await resp(pedir(env, a, '/api/qa/' + chave + '/mover', 'POST', { coluna: 'human-tests' }))).status, 200);
    assert.equal((await daBase(env, id)).status, 'human-tests', 'pela chave, o ticket moveu-se (e o cartão com ele)');
    const com = await resp(pedir(env, a, '/api/qa/' + chave + '/comentarios', 'POST', { texto: 'x' }));
    assert.equal(com.coluna, 'a-fazer', 'e comenta como um ticket');
  });

  test('remover na pílula leva o cartão; o Anular repõe os dois; passadas 24 h não volta nenhum', async () => {
    const env = ambiente();
    const a = await conta(env, 'Ana');
    const id = (await criar(env, a, { body: 'um' })).id;
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'))).status, 200);
    const k = await env.DB.prepare('SELECT removed_at, removed_by FROM kanban_cartoes WHERE origem_id = ?').bind(id).first();
    assert.ok(k.removed_at > 0);
    assert.equal(k.removed_at, (await daBase(env, id)).removed_at);
    assert.equal(k.removed_by, a.id);
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/repor', 'POST'))).status, 200);
    assert.equal((await env.DB.prepare('SELECT removed_at FROM kanban_cartoes WHERE origem_id = ?').bind(id).first()).removed_at, null);
    assert.equal((await listar(env, a)).length, 1);
    await resp(pedir(env, a, '/api/qa/' + id, 'DELETE'));
    const velho = Date.now() - 25 * HORA;
    await mexer(env, id, { removed_at: velho });
    await env.DB.prepare('UPDATE kanban_cartoes SET removed_at = ? WHERE origem_id = ?').bind(velho, id).run();
    assert.equal((await resp(pedir(env, a, '/api/qa/' + id + '/repor', 'POST'))).status, 404);
    assert.ok((await env.DB.prepare('SELECT removed_at FROM kanban_cartoes WHERE origem_id = ?').bind(id).first()).removed_at > 0);
  });
});
