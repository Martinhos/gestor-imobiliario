// Um erro que chega ao Discord encontra-se no back office: o título do aviso
// liga ao pedido ou ao erro no back office do ambiente certo, e a procura da
// lista acha-o pelo id (o inteiro, o curto «#acfc9784» ou o começo dele) em
// qualquer separador e em qualquer estado. Antes, o aviso só dizia
// «report <id>» e a procura só olhava para o assunto, o corpo e quem escreveu,
// e só dentro do separador: colado em Pedidos, um erro dava «Nada para …».

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente } from './lib/api.js';
import { chamar, corpoDe, MASTER, SUPORTE } from './lib/equipa.js';
import { errorEmbed, ticketEmbed, limiteEmbed, ligacaoDaEquipa } from '../worker/src/notify.js';
import { idProcurado } from '../worker/src/equipa-api.js';

const ID = 'acfc9784-0d67-4004-97c7-ef1819e8485a';

describe('o aviso do Discord liga ao back office', () => {
  test('um erro abre em Erros, no back office do dev ou da produção', () => {
    const r = { id: ID, kind: 'client', message: 'falhou', n: 1, created_at: 1 };
    assert.equal(errorEmbed(r, { ENV_NAME: 'dev' }).url, 'https://dev.rendorium.com/equipa#erros/' + ID);
    assert.equal(errorEmbed(r, {}).url, 'https://app.rendorium.com/equipa#erros/' + ID);
    assert.equal(errorEmbed(r).url, undefined, 'sem ambiente, sem ligação');
    assert.equal(errorEmbed(r, { ENV_NAME: 'dev' }).footer.text, 'report ' + ID, 'o rodapé continua com o id');
  });

  test('um pedido abre em Pedidos, e um limite em Erros', () => {
    const t = { id: 'T1', kind: 'problema', subject: 'Ajuda', body: 'x', created_at: 1 };
    assert.equal(ticketEmbed(t, { id: 'u1', name: 'Ana' }, { ENV_NAME: 'dev' }).url, 'https://dev.rendorium.com/equipa#pedidos/T1');
    assert.equal(limiteEmbed({ id: 'L1', message: 'm', created_at: 1 }, {}).url, 'https://app.rendorium.com/equipa#erros/L1');
    assert.equal(ligacaoDaEquipa({}, 'erros', ''), undefined);
  });

  test('o embed sem ligação não leva o campo (o JSON do Discord fica limpo)', () => {
    const r = { id: ID, kind: 'server', message: 'm', n: 1, created_at: 1 };
    assert.equal('url' in JSON.parse(JSON.stringify(errorEmbed(r))), false);
  });
});

describe('a procura do back office pelo id', () => {
  test('reconhece o id inteiro, o curto, com ou sem «#», e um começo maior', () => {
    assert.equal(idProcurado(ID), ID);
    assert.equal(idProcurado('#ACFC9784'), 'acfc9784');
    assert.equal(idProcurado('acfc9784-0d6'), 'acfc9784-0d6');
    assert.equal(idProcurado('acfc978'), null, 'menos de 8 algarismos é texto');
    assert.equal(idProcurado('renda em atraso'), null);
    assert.equal(idProcurado(''), null);
    assert.equal(idProcurado(ID + 'ff'), null, 'mais comprido do que um id');
  });

  async function umErroEUmPedido(env) {
    const agora = Date.now();
    await env.DB.prepare(
      `INSERT OR IGNORE INTO users (id, email, name, pass_hash, pass_salt, created_at, deleted_at)
       VALUES ('SISTEMA', 'sistema@invalido', 'Sem utilizador', '', '', 0, 1)`
    ).run();
    await env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at)
       VALUES (?, 'SISTEMA', 'problema', 'Entrada com o Google na app: falhou', 'detalhe', 'criado', 'client', ?, ?)`
    ).bind(ID, agora, agora).run();
    await env.DB.prepare(
      `INSERT INTO tickets (id, user_id, kind, subject, body, status, category, created_at, updated_at)
       VALUES ('9c58e5d5-e588-415a-af44-3d98d3e67e4a', 'SISTEMA', 'problema', 'Ajuda', 'acfc9784 no texto', 'concluido', 'user', ?, ?)`
    ).bind(agora, agora).run();
  }

  test('colado em Pedidos, o id de um erro mostra o erro (e só ele)', async () => {
    const env = ambiente();
    await umErroEUmPedido(env);
    for (const q of [ID, 'acfc9784', '#acfc9784']) {
      const d = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null,
        '?tipo=pessoas&estado=abertos&q=' + encodeURIComponent(q)));
      assert.deepEqual(d.pedidos.map((p) => p.id), [ID], q);
      assert.equal(d.pedidos[0].category, 'client');
    }
  });

  test('em qualquer estado, e o papel continua a mandar no que se vê', async () => {
    const env = ambiente();
    await umErroEUmPedido(env);
    const fechado = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=erros&estado=abertos&q=9c58e5d5'));
    assert.deepEqual(fechado.pedidos.map((p) => p.id), ['9c58e5d5-e588-415a-af44-3d98d3e67e4a'], 'concluído e de outro separador');
    // o suporte não vê os erros técnicos: o id de um erro não lho mostra
    const suporte = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas&estado=&q=acfc9784'));
    assert.deepEqual(suporte.pedidos.map((p) => p.id), []);
  });

  test('um texto que não é um id procura como antes, dentro do separador', async () => {
    const env = ambiente();
    await umErroEUmPedido(env);
    const d = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas&estado=&q=Ajuda'));
    assert.deepEqual(d.pedidos.map((p) => p.id), ['9c58e5d5-e588-415a-af44-3d98d3e67e4a']);
    const e = await corpoDe(await chamar(env, MASTER, 'GET', '/api/equipa/pedidos', null, '?tipo=pessoas&estado=&q=Google'));
    assert.deepEqual(e.pedidos, [], 'o erro não aparece em Pedidos por texto');
  });
});
