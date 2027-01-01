// Os campos das respostas-tipo (lib/respostas-tipo.js): a troca, e a recusa no
// servidor de uma resposta a uma pessoa com um campo por trocar. A troca existe
// também no guião do back office, e as duas correm aqui com os mesmos casos.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { SUPORTE, chamar, corpoDe } from './lib/equipa.js';
import * as servidor from '../worker/src/lib/respostas-tipo.js';

const { CLIENTE_RESPOSTAS, CAMPOS, primeiroNome, versaoDaApp } = servidor;
const cliente = new Function(CLIENTE_RESPOSTAS + '; return { trocarCampos, camposPorTrocar, fraseDosCampos, CAMPOS_TIPO };')();
const comVersao = (v) => ambiente({ ENV_NAME: '', ASSETS: { fetch: async () => new Response(JSON.stringify({ versao: v })) } });
const novo = async (env, quem, assunto) => (await resp(pedir(env, quem, '/api/tickets', 'POST', { subject: assunto, body: 'x' }))).id;
const rota = async (env, id, acao, corpo) => corpoDe(await chamar(env, SUPORTE, 'POST', '/api/equipa/pedidos/' + id + '/' + acao, corpo || {}));
const ver = async (env, id) => corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + id));
const fio = async (env, id) => (await env.DB.prepare("SELECT tipo, texto FROM ticket_msgs WHERE ticket_id = ? AND tipo = 'resposta' ORDER BY rowid").bind(id).all()).results.map((m) => m.texto);
const aceite = async (env, id) => { await rota(env, id, 'atribuir'); await rota(env, id, 'aceitar'); };

describe('KAN-520: trocar os campos', () => {
  const V = { nome: 'Ana', pedido: '#1A2B3C4D', versao: '158', eu: 'Sofia' };
  for (const [onde, f] of [['no servidor', servidor], ['no back office', cliente]]) {
    test(onde + ': troca os que têm valor, e deixa à vista os outros', () => {
      assert.equal(f.trocarCampos('Olá, [nome]. O [pedido] saiu na [versao]. [eu], [nome]', V), 'Olá, Ana. O #1A2B3C4D saiu na 158. Sofia, Ana');
      assert.equal(f.trocarCampos('[Nome] [VERSÃO] [ eu ]', V), 'Ana 158 Sofia', 'maiúsculas, acentos e espaços');
      assert.equal(f.trocarCampos('[nome] [morada] [constructor]', { nome: '' }), '[nome] [morada] [constructor]');
      assert.equal(f.trocarCampos('[nome]', { nome: "$& [eu]", eu: 'x' }), '$& [eu]', 'o valor entra como texto, e não se troca outra vez');
      assert.equal(f.trocarCampos(null, V), '');
    });
    test(onde + ': diz os que faltam, sem repetidos, e não confunde outros parênteses', () => {
      assert.deepEqual(f.camposPorTrocar('[nome] e [nome] e [Morada]'), ['[nome]', '[Morada]']);
      assert.deepEqual(f.camposPorTrocar('ligação {Ajuda|/ajuda}, [1], [], [duas palavras], (nome)'), []);
      assert.equal(f.fraseDosCampos(['[nome]']), 'Falta trocar [nome]: a pessoa recebia o texto assim.');
      assert.equal(f.fraseDosCampos(['[nome]', '[eu]']), 'Faltam trocar [nome], [eu]: a pessoa recebia o texto assim.');
    });
  }
  test('os dois lados têm os mesmos campos', () => assert.deepEqual(cliente.CAMPOS_TIPO, CAMPOS));
  test('o primeiro nome, e a versão que não se sabe', async () => {
    assert.deepEqual(['  Ana Maria Dias', 'Rui', '', null].map(primeiroNome), ['Ana', 'Rui', '', '']);
    assert.equal(await versaoDaApp({}, 'https://x.pt/'), '');
    assert.equal(await versaoDaApp(comVersao('texto'), 'https://x.pt/'), '');
  });
});

describe('KAN-520: no pedido', () => {
  test('o detalhe traz os valores do pedido aberto', async () => {
    const env = comVersao(158), A = await conta(env, 'Ana Maria'), id = await novo(env, A, 'um');
    assert.deepEqual((await ver(env, id)).campos, { nome: 'Ana', pedido: '#' + id.slice(0, 8).toUpperCase(), versao: '158', eu: 'Sofia' });
  });

  test('o servidor recusa responder, concluir e recusar com um campo por trocar, e não grava nada', async () => {
    const env = comVersao(158), A = await conta(env, 'Ana'), id = await novo(env, A, 'um');
    await aceite(env, id);
    for (const acao of ['responder', 'fechar', 'recusar']) {
      const r = await rota(env, id, acao, { texto: 'Olá, [nome]. Diz [Morada].' });
      assert.deepEqual([r.status, r.erro, r.campos], [400, 'campos-por-trocar', ['[nome]', '[Morada]']], acao);
    }
    assert.deepEqual(await fio(env, id), []);
    assert.equal((await rota(env, id, 'nota', { texto: 'falta o [nome]' })).status, 200, 'uma nota não vai para a pessoa');
    assert.equal((await rota(env, id, 'fechar', { texto: 'Olá, Ana.' })).status, 200);
  });

  test('enviar a todos troca os campos por cada pessoa', async () => {
    const env = comVersao(158), A = await conta(env, 'Ana Dias'), B = await conta(env, 'Bia Reis');
    const a = await novo(env, A, 'um'), b = await novo(env, B, 'dois');
    await rota(env, b, 'juntar', { a }); await aceite(env, a);
    const vistos = (await ver(env, a)).grupo.juntos.map((j) => ({ id: j.id, ultima: j.ultima }));
    const falha = await rota(env, a, 'enviar-a-todos', { texto: '[nome], vê [isto]', ultima: '', vistos });
    assert.deepEqual([falha.status, falha.campos], [400, ['[isto]']]);
    assert.deepEqual([await fio(env, a), await fio(env, b)], [[], []]);
    assert.equal((await rota(env, a, 'enviar-a-todos', { texto: '[nome], o [pedido] saiu na [versao]. [eu]', ultima: '', vistos })).enviados, 2);
    const esperado = (nome, id) => [nome + ', o #' + id.slice(0, 8).toUpperCase() + ' saiu na 158. Sofia'];
    assert.deepEqual([await fio(env, a), await fio(env, b)], [esperado('Ana', a), esperado('Bia', b)]);
  });

  test('uma pessoa do grupo sem nome trava o envio a todos, em vez de lhe chegar o campo', async () => {
    const env = comVersao(158), A = await conta(env, 'Ana'), B = await conta(env, 'Bia'), a = await novo(env, A, 'um'), b = await novo(env, B, 'dois');
    await env.DB.prepare("UPDATE users SET name = '' WHERE id = ?").bind(B.id).run();
    await rota(env, b, 'juntar', { a }); await aceite(env, a);
    const vistos = [{ id: b, ultima: '' }], r = await rota(env, a, 'enviar-a-todos', { texto: 'Olá, [nome].', ultima: '', vistos });
    assert.deepEqual([r.status, r.campos], [400, ['[nome]']]);
  });

  test('um nome entre parênteses retos não é um campo por trocar, e não trava o envio aos outros', async () => {
    const env = comVersao(158), A = await conta(env, 'Ana'), B = await conta(env, '[Ze]'), a = await novo(env, A, 'um'), b = await novo(env, B, 'dois');
    await rota(env, b, 'juntar', { a }); await aceite(env, a);
    const r = await rota(env, a, 'enviar-a-todos', { texto: 'Olá, [nome].', ultima: '', vistos: [{ id: b, ultima: '' }] });
    assert.deepEqual([r.status, r.enviados], [200, 2]);
    assert.deepEqual(await fio(env, b), ['Olá, [Ze].']);
  });

  test('um texto que só passa dos 2000 caracteres com os campos trocados recusa-se, em vez de chegar cortado', async () => {
    const env = comVersao(158), A = await conta(env, 'Ana'), B = await conta(env, 'Maria Madalena'), a = await novo(env, A, 'um'), b = await novo(env, B, 'dois');
    await env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind('M'.repeat(60), B.id).run();
    await rota(env, b, 'juntar', { a }); await aceite(env, a);
    const r = await rota(env, a, 'enviar-a-todos', { texto: '[nome] ' + 'x'.repeat(1985), ultima: '', vistos: [{ id: b, ultima: '' }] });
    assert.equal(r.status, 400, JSON.stringify(r));
    assert.match(r.error, /2000 caracteres/);
    assert.deepEqual([await fio(env, a), await fio(env, b)], [[], []]);
  });
});
