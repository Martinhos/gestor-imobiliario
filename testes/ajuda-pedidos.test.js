// Os pedidos de «Ajuda e sugestões» leem-se (KAN-229): na lista «Os teus
// pedidos» cada pedido é um botão que abre uma janela de leitura
// (ajuda.js:CW.pedidoAbrir), com o tipo, a data, o estado, o assunto, o que a
// pessoa escreveu e as respostas da equipa todas, pela ordem. O servidor
// (rotas/tickets.js:comAsRespostas) junta a cada pedido as respostas do fio,
// só o texto e a hora: nem as notas internas, nem quem respondeu, nem o fio
// de outra conta.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo } from './arnes.js';
import { ambiente, conta, pedir, resp } from './lib/api.js';

/* Um pedido com as respostas e uma nota interna, escritos direto na base,
   como o back office os escreve (equipa-api.js, o ticket_msgs e a reply).
   Recebe: env; dono — a conta; assunto; respostas — os textos, por ordem;
   nota (opcional) — uma nota interna pelo meio.
   Devolve: promessa do id do pedido. */
async function pedidoComFio(env, dono, assunto, respostas, nota) {
  const r = await resp(pedir(env, dono, '/api/tickets', 'POST', { kind: 'problema', subject: assunto, body: 'Linha um.\nLinha dois.' }));
  assert.equal(r.status, 201);
  let at = 1000;
  const msg = (tipo, texto) => env.DB.prepare(
    'INSERT INTO ticket_msgs (id, ticket_id, tipo, texto, autor, nome, papel, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(crypto.randomUUID(), r.id, tipo, texto, '99887766', 'Rita da Equipa', 'suporte', at++).run();
  for (const [i, t] of respostas.entries()) {
    await msg('resposta', t);
    if (nota && i === 0) await msg('nota', nota);
  }
  if (respostas.length) {
    await env.DB.prepare("UPDATE tickets SET status = 'resolucao', reply = ? WHERE id = ?").bind(respostas[respostas.length - 1], r.id).run();
  }
  return r.id;
}

describe('o GET /api/tickets traz as respostas de cada pedido (KAN-229)', () => {
  test('as respostas todas, pela ordem, só com o texto e a hora; as notas internas e quem respondeu não vão', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const id = await pedidoComFio(env, A, 'O recibo não abre', ['Estamos a ver.', 'Já está corrigido.'], 'NOTA INTERNA: ver o PDF');
    const r = await resp(pedir(env, A, '/api/tickets'));
    assert.equal(r.status, 200);
    const p = r.tickets.find((t) => t.id === id);
    assert.equal(p.body, 'Linha um.\nLinha dois.', 'o que a pessoa escreveu vem inteiro');
    assert.deepEqual(p.respostas.map((x) => x.texto), ['Estamos a ver.', 'Já está corrigido.']);
    assert.deepEqual(Object.keys(p.respostas[0]).sort(), ['at', 'texto'], 'nem o nome nem o id de quem respondeu');
    const tudo = JSON.stringify(r);
    assert.doesNotMatch(tudo, /NOTA INTERNA/);
    assert.doesNotMatch(tudo, /Rita da Equipa|99887766/);
  });

  test('o fio de outra conta não entra, e um pedido sem fio mas com reply fica com ela', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const B = await conta(env, 'Bruno');
    await pedidoComFio(env, B, 'O do Bruno', ['Resposta ao Bruno.']);
    const velho = await pedidoComFio(env, A, 'Um pedido de antes do fio', []);
    await env.DB.prepare("UPDATE tickets SET reply = 'Só a coluna reply.', updated_at = 5 WHERE id = ?").bind(velho).run();
    const semNada = await pedidoComFio(env, A, 'Sem resposta', []);
    const r = await resp(pedir(env, A, '/api/tickets'));
    assert.deepEqual(r.tickets.map((t) => t.subject).sort(), ['Sem resposta', 'Um pedido de antes do fio']);
    assert.doesNotMatch(JSON.stringify(r), /Bruno/);
    assert.deepEqual(r.tickets.find((t) => t.id === velho).respostas, [{ texto: 'Só a coluna reply.', at: 5 }]);
    assert.deepEqual(r.tickets.find((t) => t.id === semNada).respostas, []);
  });

  test('sem pedidos, uma consulta só (não se pergunta pelo fio de nada)', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const sqls = [];
    const prepare = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (s) => { sqls.push(s); return prepare(s); };
    const r = await resp(pedir(env, A, '/api/tickets'));
    env.DB.prepare = prepare;
    assert.deepEqual(r.tickets, []);
    assert.equal(sqls.filter((s) => /ticket_msgs/.test(s)).length, 0);
  });
});

/* A app com a Ajuda e uma janela de faz-de-conta que guarda o que abre.
   Devolve: {a, janelas}. */
function montar() {
  const a = carregarTudo();
  const janelas = [];
  a.openModal = (t, b, f) => { janelas.push({ t, b, f }); return null; };
  a.CW.tickets = [
    { id: '04d8b036-80ed-49f6-b5c7-8310686ee973', kind: 'problema', subject: 'O recibo <não> abre', body: 'Toquei em «Recibo».\n\nFicou em branco.',
      status: 'resolucao', reply: 'Já está corrigido.', created_at: Date.UTC(2026, 11, 5, 18, 51), updated_at: Date.UTC(2026, 11, 6, 10, 0),
      respostas: [{ texto: 'Estamos a ver.', at: Date.UTC(2026, 11, 5, 20, 5) }, { texto: 'Já está corrigido.', at: Date.UTC(2026, 11, 6, 10, 0) }] },
    { id: '37bc7136-8545-464d-9432-8dafa5e813b1', kind: 'sugestao', subject: 'Marcar rendas em atraso', body: 'Uma ideia.',
      status: 'criado', reply: null, created_at: Date.UTC(2026, 11, 6, 9, 0), updated_at: Date.UTC(2026, 11, 6, 9, 0), respostas: [] },
  ];
  return { a, janelas };
}

describe('tocar num pedido abre-o para ler (KAN-229)', () => {
  test('cada linha de «Os teus pedidos» é um botão que abre o pedido dela', () => {
    const { a } = montar();
    const h = a.vAjuda();
    const linhas = h.match(/<button type="button" class="aj-pedido"[^>]*>/g) || [];
    assert.equal(linhas.length, 2, 'as duas linhas tocam-se: ' + h.slice(0, 300));
    assert.match(linhas[0], /data-click="CW\.pedidoAbrir\('04d8b036-80ed-49f6-b5c7-8310686ee973'\)"/);
    assert.match(linhas[0], /data-toca="camada"/);
    // um <button> só leva spans: nada de div nem p lá dentro
    const dentro = h.split('<button type="button" class="aj-pedido"').slice(1).map((x) => x.slice(0, x.indexOf('</button>')));
    for (const d of dentro) assert.doesNotMatch(d, /<(div|p)\b/);
  });

  test('a janela tem o tipo, a data, o estado, o assunto, o texto e as respostas todas, e «Responder» em vez de editar', () => {
    const { a, janelas } = montar();
    a.CW.pedidoAbrir('04d8b036-80ed-49f6-b5c7-8310686ee973');
    assert.equal(janelas.length, 1);
    const { t, b, f } = janelas[0];
    assert.equal(t, 'Pedido #04D8B036', 'o número é o do email (correio.js:numeroPedido)');
    assert.match(b, /<span class="badge amber">Em resolução<\/span>/);
    assert.match(b, /Problema · 05\/12\/2026/);
    assert.match(b, /O recibo &lt;não&gt; abre/, 'o assunto, escapado');
    assert.match(b, /O que aconteceu<\/div><p class="aj-ler-texto">Toquei em «Recibo»\.\n\nFicou em branco\.<\/p>/);
    assert.match(b, /Respostas da equipa/);
    const respostas = b.match(/<div class="aj-resposta aj-ler-resp">[\s\S]*?<\/div>/g) || [];
    assert.equal(respostas.length, 2);
    assert.match(respostas[0], /05\/12\/2026, \d\d:05[\s\S]*Estamos a ver\./);
    assert.match(respostas[1], /Já está corrigido\./);
    assert.doesNotMatch(f, /Editar/, 'um pedido enviado não se edita');
    assert.match(f, /class="btn"[^>]*data-click="closeModal\(\)">Fechar</);
    assert.match(f, /class="btn primary"[^>]*data-click="CW\.pedidoResponder\('04d8b036-80ed-49f6-b5c7-8310686ee973'\)">Responder</);
  });

  test('sem resposta diz que ainda não há e onde vai chegar; uma sugestão leva o rótulo dela', () => {
    const { a, janelas } = montar();
    a.CW.pedidoAbrir('37bc7136-8545-464d-9432-8dafa5e813b1');
    const { b } = janelas[0];
    assert.match(b, /<span class="badge">Recebido<\/span>/);
    assert.match(b, /Sugestão · 06\/12\/2026/);
    assert.match(b, /A tua ideia<\/div>/);
    assert.match(b, /Ainda sem resposta\./);
    assert.doesNotMatch(b, /aj-ler-resp/);
  });

  test('um pedido que já não está na lista não abre nada', () => {
    const { a, janelas } = montar();
    a.CW.pedidoAbrir('nao-existe');
    assert.equal(janelas.length, 0);
  });
});
