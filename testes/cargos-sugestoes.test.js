// As sugestões são do admin, que as aceita ou recusa, e a ajuda é do suporte
// (KAN-505, lib/papeis.js:DAS_PESSOAS). Percorre cada leitura e cada escrita
// do back office e do bot, com cada cargo, com uma sugestão, um pedido de
// ajuda, um pedido sobre os dados e um erro, contra o SQL a sério.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';

import { vePedido, sqlDosPedidos, tiposDe, PAPEIS } from '../worker/src/lib/papeis.js';
import { handleInteraction } from '../worker/src/discord.js';
import { sqlPedidosAceites, juntaPedidos, planoDaSincronizacao, sqlSincronizar } from '../scripts/kanban.mjs';
import { ambiente, conta, pedir } from './lib/api.js';
import { MASTER, ADMIN, DEV, SUPORTE, ADMIN_E_DEV, SUPORTE_E_DEV, chamar, corpoDe } from './lib/equipa.js';

const PAR = generateKeyPairSync('ed25519');
const CHAVE = PAR.publicKey.export({ type: 'spki', format: 'der' }).slice(-32).toString('hex');
const fetchDeSempre = globalThis.fetch;
afterEach(() => { globalThis.fetch = fetchDeSempre; });

// Quem vê o quê, escrito à mão: se a regra mudar, muda-se aqui de propósito.
const VE = {
  ajuda: ['Mestre', 'Sofia', 'Sílvio'],
  sugestao: ['Mestre', 'Ana', 'Adélia'],
  dados: ['Mestre', 'Ana', 'Adélia', 'Sofia', 'Sílvio'],
  erro: ['Mestre', 'Dina', 'Adélia', 'Sílvio'],
};
const EQUIPA = [MASTER, ADMIN, DEV, SUPORTE, ADMIN_E_DEV, SUPORTE_E_DEV];

/* Uma base com um pedido de cada tipo, da mesma pessoa.
   Recebe: extra (opcional) — variáveis do ambiente.
   Devolve: promessa de { env, ana (a pessoa), id: { ajuda, sugestao, dados, erro } }. */
async function comPedidos(extra) {
  const env = ambiente(Object.assign({ ENV_NAME: undefined }, extra));
  const ana = await conta(env, 'Ana Prova');
  const id = { ajuda: 'aaaaaaaa-1', sugestao: 'bbbbbbbb-2', dados: 'cccccccc-3', erro: 'dddddddd-4' };
  for (const [tipo, kind, categoria] of [['ajuda', 'problema', 'user'], ['sugestao', 'sugestao', 'user'], ['dados', 'dados', 'user'], ['erro', 'problema', 'client']]) {
    await env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, fingerprint, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'O texto.', 'criado', ?, ?, ?, 1)`
    ).bind(id[tipo], ana.id, kind, 'Assunto ' + tipo, categoria, tipo === 'erro' ? 'fp' : null, Date.now()).run();
  }
  await env.DB.prepare("INSERT INTO pedidos_de_dados (ticket_id, user_id, direito, pedido_at, prazo_at) VALUES (?, ?, 'copia', 1, ?)").bind(id.dados, ana.id, Date.now() + 9e8).run();
  return { env, ana, id };
}
const linha = (env, id) => env.DB.prepare('SELECT * FROM tickets WHERE id = ?').bind(id).first();
const P = (id, acao) => '/api/equipa/pedidos/' + id + (acao ? '/' + acao : '');
const tomarE = async (env, eu, id, ...acoes) => {
  for (const [a, corpo] of [['atribuir', {}]].concat(acoes)) assert.equal((await chamar(env, eu, 'POST', P(id, a), corpo)).status, 200, a);
};

describe('KAN-505: quem vê cada pedido', () => {
  test('a regra para um pedido e a regra para uma lista dizem o mesmo, com todos os cargos', async () => {
    const { env } = await comPedidos();
    // um kind antigo que não se conhece conta como ajuda; a infraestrutura e a segurança também entram
    for (const [id, kind, c] of [['e1', 'outro', 'user'], ['e2', 'problema', 'server'], ['e3', 'problema', 'infra'], ['e4', 'problema', 'seguranca']]) {
      await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at) SELECT ?, id, ?, 'x', 'x', 'criado', ?, 1, 1 FROM users LIMIT 1").bind(id, kind, c).run();
    }
    const todos = (await env.DB.prepare('SELECT * FROM tickets').all()).results;
    for (const pap of PAPEIS.concat([['admin', 'dev'], ['suporte', 'dev'], [], 'comercial'])) {
      const lista = (await env.DB.prepare('SELECT id FROM tickets WHERE ' + sqlDosPedidos(pap)).all()).results.map((t) => t.id).sort();
      assert.deepEqual(lista, todos.filter((t) => vePedido(pap, t)).map((t) => t.id).sort(), String(pap));
    }
    assert.deepEqual(tiposDe('suporte'), ['ajuda', 'dados']);
    assert.deepEqual(tiposDe('admin'), ['sugestao', 'dados']);
    assert.equal(vePedido('suporte', { category: 'user', kind: 'outro' }), true);
  });

  for (const nome of ['producao', 'dev']) {
    test('a lista, a pesquisa, o número e o detalhe (' + nome + ')', async () => {
      const { env, id } = await comPedidos({ ENV_NAME: nome === 'dev' ? 'dev' : undefined });
      for (const eu of EQUIPA) {
        const ve = Object.keys(VE).filter((t) => VE[t].indexOf(eu.nome) > -1).map((t) => id[t]).sort();
        const lista = async (q) => (await corpoDe(await chamar(env, eu, 'GET', P('').slice(0, -1), null, q))).pedidos.map((p) => p.id).sort();
        assert.deepEqual(await lista(''), ve, eu.nome);
        assert.deepEqual(await lista('?tipo=pessoas&estado=abertos'), ve.filter((x) => x !== id.erro), eu.nome + ', pedidos');
        assert.deepEqual(await lista('?q=Assunto'), ve, eu.nome + ', pesquisa');
        for (const t of Object.keys(id)) {
          const veEste = VE[t].indexOf(eu.nome) > -1;
          assert.deepEqual(await lista('?q=' + encodeURIComponent('#' + id[t].slice(0, 8))), veEste ? [id[t]] : [], eu.nome + ', número de ' + t);
          assert.equal((await chamar(env, eu, 'GET', P(id[t]))).status, veEste ? 200 : 403, eu.nome + ' abre ' + t);
        }
      }
    });
  }

  test('quem não a vê não a toma, não responde, não aceita, não recusa, não anota, não junta e não abre a captura', async () => {
    for (const [tipo, de, fora] of [['sugestao', ADMIN, [SUPORTE, DEV, SUPORTE_E_DEV]], ['ajuda', SUPORTE, [ADMIN, DEV, ADMIN_E_DEV]]]) {
      const { env, id } = await comPedidos();
      await tomarE(env, de, id[tipo]);
      const antes = JSON.stringify(await linha(env, id[tipo]));
      for (const eu of fora) {
        for (const acao of ['atribuir', 'aceitar', 'recusar', 'responder', 'fechar', 'reabrir', 'nota', 'juntar', 'separar', 'enviar-a-todos', 'pedir-conta', 'categoria']) {
          const r = await chamar(env, eu, 'POST', P(id[tipo], acao), { texto: 'Um texto.', motivo: 'um motivo', a: 'KAN-1', categoria: 'client' });
          assert.equal(r.status, 403, eu.nome + ' ' + acao + ' ' + tipo);
        }
        assert.equal((await chamar(env, eu, 'GET', P(id[tipo], 'capturas/x'))).status, 404);
        assert.equal((await chamar(env, eu, 'GET', '/api/equipa/rasto/ticket/' + id[tipo])).status, 403);
      }
      assert.equal(JSON.stringify(await linha(env, id[tipo])), antes, 'nada mudou');
      assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM ticket_msgs').first()).n, 0);
    }
  });

  test('o admin toma, aceita, responde e conclui uma sugestão, e recusa outra com a justificação', async () => {
    const { env, id } = await comPedidos();
    await tomarE(env, ADMIN, id.sugestao, ['aceitar', { texto: 'Só nos contratos.' }], ['responder', { texto: 'Vamos fazer.' }], ['fechar', { texto: 'Está feito.' }]);
    const t = await linha(env, id.sugestao);
    assert.deepEqual([t.status, t.accepted_by, t.reply], ['concluido', 'a1', 'Está feito.']);
    const outra = await comPedidos();
    await tomarE(outra.env, ADMIN, outra.id.sugestao, ['recusar', { texto: 'Por agora, não.' }]);
    const r = await linha(outra.env, outra.id.sugestao);
    assert.deepEqual([r.status, r.refused_by, r.accepted_at, r.reply], ['concluido', 'a1', null, 'Por agora, não.']);
  });
});

describe('KAN-505: o que se vê à volta de um pedido', () => {
  test('os outros pedidos da pessoa e a contagem da ficha são só os que o cargo vê', async () => {
    const { env, ana, id } = await comPedidos();
    const outros = async (eu, qual) => { const d = await corpoDe(await chamar(env, eu, 'GET', P(qual))); return [d.outros.map((o) => o.id).sort(), d.quem.pedidos]; };
    assert.deepEqual(await outros(ADMIN, id.dados), [[id.sugestao], 2]);
    assert.deepEqual(await outros(SUPORTE, id.dados), [[id.ajuda], 2]);
    assert.deepEqual(await outros(MASTER, id.dados), [[id.ajuda, id.sugestao], 3]);
    // a ficha da pessoa abre-se a quem fala com ela: o suporte e o master
    const ficha = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pessoas/' + ana.id));
    assert.deepEqual(ficha.pedidos.map((p) => p.id).sort(), [id.ajuda, id.dados]);
    assert.equal(ficha.quem.pedidos, 2);
    assert.equal((await chamar(env, ADMIN, 'GET', '/api/equipa/pessoas/' + ana.id)).status, 403);
  });

  test('um pedido junto a outro: quem não vê o outro não lhe lê o assunto, não o junta e não lhe responde', async () => {
    const { env, id } = await comPedidos();
    const j = (eu, de, a) => chamar(env, eu, 'POST', P(de, 'juntar'), { a: '#' + a.slice(0, 8) });
    assert.equal((await j(SUPORTE, id.ajuda, id.sugestao)).status, 403);
    assert.equal((await linha(env, id.ajuda)).junto_a, null);
    assert.equal((await j(MASTER, id.ajuda, id.sugestao)).status, 200, 'o master vê os dois');
    const s = (await corpoDe(await chamar(env, SUPORTE, 'GET', P(id.ajuda)))).grupo;
    assert.deepEqual([s.principal, s.deOutro], [null, true]);
    assert.doesNotMatch(JSON.stringify(s), /Assunto/);
    const a = (await corpoDe(await chamar(env, ADMIN, 'GET', P(id.sugestao)))).grupo;
    assert.deepEqual(a.juntos, [], 'nem o contrário');
    const m = await corpoDe(await chamar(env, MASTER, 'GET', P(id.sugestao)));
    assert.deepEqual(m.grupo.juntos.map((x) => x.id), [id.ajuda]);
    assert.deepEqual([(await corpoDe(await chamar(env, MASTER, 'GET', P(id.ajuda)))).grupo.principal.id, m.grupo.deOutro], [id.sugestao, false]);
    const contados = async (eu) => (await corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pedidos'))).pedidos.find((p) => p.id === id.sugestao).juntos;
    assert.deepEqual([await contados(ADMIN), await contados(MASTER)], [0, 1]);
    await tomarE(env, ADMIN, id.sugestao, ['aceitar', {}]);
    assert.equal((await chamar(env, ADMIN, 'POST', P(id.sugestao, 'enviar-a-todos'), { texto: 'Feito.', vistos: [{ id: id.ajuda, ultima: '' }] })).status, 409);
    assert.equal((await linha(env, id.ajuda)).status, 'criado');
  });

  test('a autorização dada numa sugestão não abre a conta ao suporte', async () => {
    const { env, ana, id } = await comPedidos();
    await tomarE(env, MASTER, id.sugestao, ['aceitar', {}]);
    await env.DB.prepare(
      `INSERT INTO autorizacoes_equipa (id, user_id, created_at, expira_at, pedido_id, aceite_at, motivo) VALUES ('au1', ?, 1, ?, ?, 1, 'ver a renda')`
    ).bind(ana.id, Date.now() + 9e7, id.sugestao).run();
    const ver = (eu, corpo) => chamar(env, eu, 'POST', '/api/equipa/pessoas/' + ana.id + '/ver', corpo);
    assert.equal((await ver(SUPORTE, { pedidoId: id.sugestao })).status, 403);
    assert.equal((await ver(SUPORTE, {})).status, 409);
    const leitura = async (eu) => (await corpoDe(await chamar(env, eu, 'GET', '/api/equipa/pessoas/' + ana.id))).leitura;
    assert.deepEqual([(await leitura(SUPORTE)).autorizacoes, (await leitura(SUPORTE)).pode], [[], false]);
    assert.equal((await leitura(MASTER)).autorizacoes[0].pedidoId, id.sugestao);
    assert.equal((await ver(MASTER, {})).status, 201);
  });

  test('o rasto de quem só enviou uma sugestão não é do suporte', async () => {
    const { env, ana, id } = await comPedidos();
    await env.DB.prepare("INSERT INTO rasto_ids (pid, user_id, criado) VALUES ('P-ABC234', ?, 1)").bind(ana.id).run();
    const pid = 'P-ABC234';
    const estado = async (eu) => (await chamar(env, eu, 'GET', '/api/equipa/rasto/pessoa/' + pid)).status;
    assert.equal(await estado(SUPORTE), 200, 'com o pedido de ajuda, sim');
    await env.DB.prepare('DELETE FROM pedidos_de_dados').run();
    await env.DB.prepare('DELETE FROM tickets WHERE id <> ?').bind(id.sugestao).run();
    assert.equal(await estado(SUPORTE), 403);
    assert.equal(await estado(ADMIN), 200);
  });
});

describe('KAN-505: o aceite chega ao kanban do dev', () => {
  test('no back office do dev, aceitar uma sugestão cria o cartão com a etiqueta sugestao; recusar não cria nada', async () => {
    const { env, id } = await comPedidos({ ENV_NAME: 'dev' });
    await tomarE(env, MASTER, id.sugestao, ['aceitar', {}]);
    await tomarE(env, MASTER, id.ajuda, ['aceitar', {}]);
    const cartoes = (await env.DB.prepare('SELECT k.origem_id, k.coluna_id, e.etiqueta FROM kanban_cartoes k JOIN kanban_etiquetas e ON e.cartao_id = k.id ORDER BY k.origem_id').all()).results.map((c) => ({ ...c }));
    assert.deepEqual(cartoes, [
      { origem_id: id.ajuda, coluna_id: 'a-fazer', etiqueta: 'suporte' }, { origem_id: id.sugestao, coluna_id: 'a-fazer', etiqueta: 'sugestao' }]);
    const outra = await comPedidos({ ENV_NAME: 'dev' });
    await tomarE(outra.env, MASTER, outra.id.sugestao, ['recusar', { texto: 'Não.' }]);
    assert.equal((await outra.env.DB.prepare('SELECT COUNT(*) AS n FROM kanban_cartoes').first()).n, 0);
  });

  test('da produção, o sincronizar leva a aceite, com a etiqueta, e não leva a recusada nem a por decidir', async () => {
    const { env, ana, id } = await comPedidos();
    await tomarE(env, ADMIN, id.sugestao, ['aceitar', {}]);
    for (const [x, quando] of [['eeeeeeee-5', null], ['ffffffff-6', 9]]) {
      await env.DB.prepare("INSERT INTO tickets (id, user_id, kind, subject, body, status, category, refused_at, created_at, updated_at) VALUES (?, ?, 'sugestao', 'x', 'x', 'criado', 'user', ?, 1, 1)").bind(x, ana.id, quando).run();
    }
    const plano = planoDaSincronizacao(juntaPedidos((await env.DB.prepare(sqlPedidosAceites()).all()).results, []).pedidos, []);
    assert.deepEqual(plano.aMexer.map((x) => x.t.id), [id.sugestao]);
    const sql = sqlSincronizar(plano.aMexer, 5, () => crypto.randomUUID()).join('\n');
    assert.match(sql, /'sugestao'/);
    assert.doesNotMatch(sql, /'suporte'/);
  });
});

describe('KAN-505: o bot e o aviso', () => {
  /* Uma interação assinada, como o Discord a entrega.
     Recebe: env; quem — o id; tipo — 2 (comando) ou 3 (botão); data.
     Devolve: promessa do JSON da resposta. */
  async function interagir(env, quem, tipo, data) {
    const raw = JSON.stringify({ type: tipo, guild_id: 'G1', member: { user: { id: quem, username: quem }, roles: [] }, data });
    const ts = String(Math.floor(Date.now() / 1000));
    return (await handleInteraction(new Request('https://x.pt/api/discord', { method: 'POST', body: raw, headers: {
      'X-Signature-Ed25519': sign(null, Buffer.from(ts + raw), PAR.privateKey).toString('hex'), 'X-Signature-Timestamp': ts,
    } }), env, { waitUntil() {} })).json();
  }
  const cmd = (env, quem, name, o) => interagir(env, quem, 2, { name, options: Object.entries(o || {}).map(([n, value]) => ({ name: n, value })) });
  const BOT = { DISCORD_PUBLIC_KEY: CHAVE, DISCORD_MASTER: 'm1', DISCORD_ADMINS: 'a1', DISCORD_DEVS: 'd1', DISCORD_SUPORTE: 's1' };

  test('o /pedidos, o /pedido, o /responder, o /fechar e os botões seguem a mesma regra', async () => {
    const { env, id } = await comPedidos(BOT);
    const numeros = async (quem, o) => [...new Set(JSON.stringify(await cmd(env, quem, 'pedidos', o)).match(/(aaaaaaaa|bbbbbbbb|cccccccc|dddddddd)-\d/g) || [])].sort();
    assert.deepEqual(await numeros('a1'), [id.sugestao, id.dados]);
    assert.deepEqual(await numeros('a1', { categoria: 'user' }), [id.sugestao, id.dados]);
    assert.deepEqual(await numeros('s1'), [id.ajuda, id.dados]);
    assert.deepEqual(await numeros('m1'), [id.ajuda, id.sugestao, id.dados, id.erro]);
    assert.match((await cmd(env, 's1', 'pedidos', { categoria: 'client' })).data.content, /não vê pedidos/);
    for (const [quem, meu, outro, oQueE] of [['a1', id.sugestao, id.ajuda, /contado por alguém/], ['s1', id.ajuda, id.sugestao, /sugestão/]]) {
      for (const [n, o] of [['pedido', {}], ['responder', { texto: 'Olá.' }], ['fechar', { texto: 'Olá.' }]]) {
        const r = await cmd(env, quem, n, { id: outro, ...o });
        assert.match(r.data.content, /fora do papel/, quem + ' /' + n);
        assert.match(r.data.content, oQueE);
      }
      for (const b of ['tk:res:', 'tk:fim:']) assert.match((await interagir(env, quem, 3, { custom_id: b + outro })).data.content, /fora do papel/);
      assert.equal((await linha(env, outro)).status, 'criado');
      assert.match(JSON.stringify(await cmd(env, quem, 'pedido', { id: meu })), new RegExp(meu));
    }
    assert.equal((await interagir(env, 'a1', 3, { custom_id: 'tk:res:' + id.sugestao })).type, 7);
    const campo = async (quem) => (await cmd(env, quem, 'comandos')).data.embeds[0].fields[0].value;
    assert.match(await campo('a1'), /sugestão\n.*dados pessoais\n.*infraestrutura/);
    assert.doesNotMatch(await campo('s1'), /sugestão/);
  });

  test('o aviso de um pedido novo vai ao canal do cargo dele; sem canal de administração, ao do suporte', async () => {
    const enviados = [];
    globalThis.fetch = async (url) => { enviados.push(String(url)); return new Response(null, { status: 204 }); };
    const canais = { DISCORD_SUPORTE_WEBHOOK: 'https://discord.com/suporte', DISCORD_ADMIN_WEBHOOK: 'https://discord.com/admin' };
    for (const [kind, extra, para] of [['sugestao', canais, 'admin'], ['problema', canais, 'suporte'], ['sugestao', { ...canais, DISCORD_ADMIN_WEBHOOK: undefined }, 'suporte']]) {
      const env = ambiente({ ENV_NAME: undefined, ...extra });
      enviados.length = 0;
      const r = await pedir(env, await conta(env, 'Ana'), '/api/tickets', 'POST', { kind, subject: 'Uma ideia', body: 'O texto.' });
      assert.equal(r.status, 201);
      await new Promise((ok) => setTimeout(ok, 20));
      assert.deepEqual(enviados, ['https://discord.com/' + para], kind);
    }
  });
});
