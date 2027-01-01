// As capturas de ecrã dos pedidos de ajuda (KAN-533): até 3 imagens no pedido
// novo e em cada mensagem da pessoa (lib/anexos-pedidos.js). O tipo lê-se dos
// bytes, abre-as só quem escreveu o pedido e quem na equipa o vê, e nenhuma
// fica para trás: nem quando o envio falha a meio, nem com a conta apagada.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarTudo, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, pedir, resp } from './lib/api.js';
import { purgeAccount } from '../worker/src/lib/acesso.js';
import { bater } from './lib/matriz-rotas.js';
import { MASTER, SUPORTE, DEV, chamar, corpoDe } from './lib/equipa.js';
import { guardarCaptura, MAX_CAPTURA, TETO_DAS_CAPTURAS, podarCapturas, apagarCapturasDoR2, apagarCapturasDaConta } from '../worker/src/lib/anexos-pedidos.js';
import { CSP_ANEXO } from '../worker/src/lib/http.js';
import { GUIAO } from '../worker/src/equipa-guiao.js';
import vm from 'node:vm';

const app = carregarTudo();
afterEach(() => repor(app));

const HORA = 3600000;
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 9]);
const WEBP = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 7]);

// envia uma captura (env, quem, bytes, tipo que o pedido diz): promessa de {status, ...o JSON}
const enviar = async (env, quem, bytes, tipo) => { const r = await bater(env, quem, 'PUT', '/api/tickets/capturas', bytes || PNG, { 'Content-Type': tipo || 'image/png' }); return { status: r.status, ...r.j }; };
// abre uma captura na app (env, quem, id): promessa da Response
const abrir = (env, quem, id) => pedir(env, quem, '/api/tickets/capturas/' + id);
// abre uma captura no back office (env, eu, pedido, id): promessa da Response
const abrirNaEquipa = (env, eu, pedido, id) => chamar(env, eu, 'GET', '/api/equipa/pedidos/' + pedido + '/capturas/' + id);
// um pedido novo com capturas (env, quem, capturas): promessa de {status, id, ...}
const criar = (env, quem, capturas) => resp(pedir(env, quem, '/api/tickets', 'POST', { subject: 'O gráfico não abre', body: 'Ficou em branco.', capturas }));
// uma mensagem num pedido (env, quem, id, capturas, reabrir): promessa de {status, ...}
const responder = (env, quem, id, capturas, reabrir) => resp(pedir(env, quem, '/api/tickets/' + id + '/mensagens', 'POST', { texto: 'Aqui está.', capturas, reabrir }));
// quantas linhas de capturas há e quantos ficheiros no R2 (env): promessa de [linhas, ficheiros]
const ha = async (env) => [(await env.DB.prepare('SELECT COUNT(*) AS n FROM pedido_capturas').first()).n, [...env.FILES.m.keys()].filter((k) => k.startsWith('pedidos/')).length];

describe('KAN-533: enviar uma captura', () => {
  test('PNG, JPEG e WebP entram, com o tipo lido dos bytes e não do que o pedido diz', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    for (const [bytes, tipo] of [[PNG, 'image/png'], [JPEG, 'image/jpeg'], [WEBP, 'image/webp']]) {
      const r = await enviar(env, A, bytes, 'text/html');
      assert.equal(r.status, 201, JSON.stringify(r));
      const f = await abrir(env, A, r.id);
      assert.equal(f.headers.get('Content-Type'), tipo);
      assert.deepEqual(new Uint8Array(await f.arrayBuffer()), bytes);
    }
  });

  test('o que não é uma dessas imagens não entra, mesmo que o pedido diga que é', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const falsos = ['<html><script>1</script></html>', '<svg xmlns="http://www.w3.org/2000/svg"/>', '%PDF-1.7', 'GIF89a'].map((t) => new TextEncoder().encode(t));
    for (const b of falsos) assert.equal((await enviar(env, A, b, 'image/png')).status, 415);
    assert.equal((await enviar(env, A, new Uint8Array(0))).status, 400);
    assert.deepEqual(await ha(env), [0, 0]);
  });

  test('10 MB passam, e mais um byte não', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const b = new Uint8Array(MAX_CAPTURA + 1); b.set(PNG);
    assert.equal((await enviar(env, A, b.subarray(0, MAX_CAPTURA))).status, 201);
    assert.equal((await enviar(env, A, b)).status, 413);
    const semTamanho = new Request('https://app.x.pt/api/tickets/capturas', { method: 'PUT', body: b });
    assert.equal(semTamanho.headers.get('Content-Length'), null);
    assert.equal((await guardarCaptura(env, semTamanho, A.id)).status, 413, 'também sem o pedido dizer o tamanho');
    assert.deepEqual(await ha(env), [1, 1]);
  });

  test('uma conta não enche o armazém: no teto, 413; outra conta continua a enviar', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    const r = await enviar(env, A);
    await env.DB.prepare('UPDATE pedido_capturas SET tamanho = ? WHERE id = ?').bind(TETO_DAS_CAPTURAS - PNG.length + 1, r.id).run();
    assert.equal((await enviar(env, A)).status, 413);
    assert.equal((await enviar(env, B)).status, 201);
  });

  test('a 41.ª captura numa hora leva 429', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    for (let i = 0; i < 40; i++) assert.equal((await enviar(env, A)).status, 201);
    assert.equal((await enviar(env, A)).status, 429);
  });

  test('o ficheiro não chega ao armazém: a linha não fica', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), put = env.FILES.put;
    env.FILES.put = async () => { throw new Error('R2 em baixo'); };
    const r = await Promise.resolve(enviar(env, A)).catch(() => ({ status: 500 }));
    env.FILES.put = put;
    assert.equal(r.status, 500);
    assert.deepEqual(await ha(env), [0, 0]);
  });

  test('a conta sai enquanto o ficheiro sobe: o ficheiro não fica', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), put = env.FILES.put.bind(env.FILES);
    env.FILES.put = async (...a) => { await put(...a); await env.DB.prepare('DELETE FROM pedido_capturas').run(); };
    assert.equal((await enviar(env, A)).status, 404);
    assert.deepEqual(await ha(env), [0, 0]);
  });
});

describe('KAN-533: as capturas vão com o pedido e com a mensagem', () => {
  test('cada uma fica onde foi enviada, pela ordem, para a pessoa e para a equipa', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const [a, b, c] = [await enviar(env, A), await enviar(env, A, JPEG), await enviar(env, A, WEBP)].map((r) => r.id);
    const p = await criar(env, A, [a, b]);
    assert.equal(p.status, 201, JSON.stringify(p));
    const r = await responder(env, A, p.id, [c]);
    assert.equal(r.status, 201, JSON.stringify(r));
    assert.deepEqual(r.tickets[0].capturas, [a, b]);
    assert.deepEqual(r.tickets[0].mensagens.map((m) => m.capturas), [[c]]);
    const d = await corpoDe(await chamar(env, SUPORTE, 'GET', '/api/equipa/pedidos/' + p.id));
    assert.deepEqual(d.capturas, [a, b]);
    assert.deepEqual(d.msgs.map((m) => m.capturas), [[c]]);
  });

  test('sem capturas, tudo como antes', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    const p = await criar(env, A);
    const r = await responder(env, A, p.id);
    assert.equal('capturas' in r.tickets[0], false);
    assert.equal('capturas' in r.tickets[0].mensagens[0], false);
  });

  test('a mensagem que reabre um pedido concluído também as leva', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), p = await criar(env, A);
    await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(p.id).run();
    const c = (await enviar(env, A)).id;
    const r = await responder(env, A, p.id, [c], true);
    assert.equal(r.status, 201, JSON.stringify(r));
    assert.deepEqual(r.tickets[0].mensagens[0].capturas, [c]);
  });

  test('a quarta não entra, nem no pedido nem na mensagem, e nada se grava', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), p = await criar(env, A);
    const quatro = []; for (let i = 0; i < 4; i++) quatro.push((await enviar(env, A)).id);
    assert.equal((await criar(env, A, quatro)).status, 400);
    assert.equal((await responder(env, A, p.id, quatro)).status, 400);
    const t = (await resp(pedir(env, A, '/api/tickets'))).tickets;
    assert.deepEqual(t.map((x) => x.mensagens.length), [0], 'nem um pedido nem uma mensagem a mais');
    assert.equal((await responder(env, A, p.id, quatro.slice(0, 3))).status, 201);
  });

  test('a captura de outra conta, uma já enviada e uma inventada param o envio, e dizem-no', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    const alheia = (await enviar(env, B)).id, usada = (await enviar(env, A)).id;
    const p = await criar(env, A, [usada]);
    for (const id of [alheia, usada, crypto.randomUUID()]) {
      const r = await responder(env, A, p.id, [id]);
      assert.equal(r.status, 409); assert.equal(r.erro, 'capturas');
    }
    for (const lista of ['x', [1], ["' OR 1=1"]]) assert.equal((await responder(env, A, p.id, lista)).status, 400);
    assert.deepEqual((await resp(pedir(env, A, '/api/tickets'))).tickets[0].mensagens, []);
    assert.equal((await abrir(env, B, alheia)).status, 200, 'a do Bruno continua dele');
  });

  test('a equipa conclui enquanto a pessoa envia: as capturas continuam soltas e seguem no envio a seguir', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), p = await criar(env, A), c = (await enviar(env, A)).id;
    const batch = env.DB.batch.bind(env.DB);
    env.DB.batch = async (ops) => { env.DB.batch = batch; await env.DB.prepare("UPDATE tickets SET status = 'concluido' WHERE id = ?").bind(p.id).run(); return batch(ops); };
    assert.equal((await responder(env, A, p.id, [c])).erro, 'concluido');
    const r = await responder(env, A, p.id, [c], true);
    assert.equal(r.status, 201, JSON.stringify(r));
    assert.deepEqual(r.tickets[0].mensagens[0].capturas, [c]);
  });
});

describe('KAN-533: quem abre uma captura', () => {
  test('a própria pessoa e quem vê os pedidos; para os outros não existe', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    const c = (await enviar(env, A)).id, p = await criar(env, A, [c]), outro = await criar(env, B);
    assert.equal((await abrir(env, A, c)).status, 200);
    assert.equal((await abrir(env, B, c)).status, 404);
    for (const eu of [MASTER, SUPORTE]) assert.equal((await abrirNaEquipa(env, eu, p.id, c)).status, 200);
    assert.equal((await abrirNaEquipa(env, DEV, p.id, c)).status, 404, 'o cargo que só vê erros');
    assert.equal((await abrirNaEquipa(env, SUPORTE, outro.id, c)).status, 404, 'só dentro do pedido onde está');
    assert.equal((await abrirNaEquipa(env, SUPORTE, p.id, (await enviar(env, A)).id)).status, 404, 'a que ainda não foi enviada');
    assert.equal((await abrir(env, A, 'x y')).status, 404);
  });

  test('os cabeçalhos são os dos anexos do kanban', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), c = (await enviar(env, A)).id, p = await criar(env, A, [c]);
    for (const r of [await abrir(env, A, c), await abrirNaEquipa(env, SUPORTE, p.id, c)]) {
      assert.equal(r.headers.get('Content-Security-Policy'), CSP_ANEXO);
      assert.equal(r.headers.get('X-Content-Type-Options'), 'nosniff');
      assert.equal(r.headers.get('Cache-Control'), 'private, no-store');
    }
  });
});

describe('KAN-533: nenhuma captura fica para trás', () => {
  test('remover antes de enviar apaga o ficheiro; depois de enviada, ou de outra conta, fica', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    const larga = (quem, id) => resp(pedir(env, quem, '/api/tickets/capturas/' + id, 'DELETE'));
    const solta = (await enviar(env, A)).id, presa = (await enviar(env, A)).id;
    await criar(env, A, [presa]);
    assert.equal((await larga(B, solta)).status, 404);
    assert.equal((await larga(A, presa)).status, 404);
    assert.deepEqual(await ha(env), [2, 2]);
    assert.equal((await larga(A, solta)).status, 200);
    assert.deepEqual(await ha(env), [1, 1]);
  });

  test('o armazém falha ao remover: a linha volta, e a poda da noite leva as duas', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), c = (await enviar(env, A)).id, apaga = env.FILES.delete;
    env.FILES.delete = async () => { throw new Error('R2 em baixo'); };
    assert.equal((await resp(pedir(env, A, '/api/tickets/capturas/' + c, 'DELETE'))).status, 200);
    assert.deepEqual(await podarCapturas(env, Date.now()), { ok: false, apagadas: 0 });
    env.FILES.delete = apaga;
    assert.deepEqual(await ha(env), [1, 1]);
    assert.deepEqual(await podarCapturas(env, Date.now()), { ok: true, apagadas: 1 });
    assert.deepEqual(await ha(env), [0, 0]);
  });

  test('a poda leva as soltas há mais de um dia e as de um pedido que já não existe, e mais nenhuma', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), agora = Date.now();
    const [velha, nova, presa, orfa] = [await enviar(env, A), await enviar(env, A), await enviar(env, A), await enviar(env, A)].map((r) => r.id);
    await criar(env, A, [presa]);
    const p = await criar(env, A, [orfa]);
    await env.DB.prepare('DELETE FROM tickets WHERE id = ?').bind(p.id).run();
    await env.DB.prepare('UPDATE pedido_capturas SET created_at = ? WHERE id IN (?, ?)').bind(agora - 24 * HORA - 1, velha, presa).run();
    await env.DB.prepare('UPDATE pedido_capturas SET created_at = ? WHERE id = ?').bind(agora - 24 * HORA, nova).run();
    assert.deepEqual(await podarCapturas(env, agora), { ok: true, apagadas: 2 });
    for (const [id, estado] of [[velha, 404], [orfa, 404], [nova, 200], [presa, 200]]) assert.equal((await abrir(env, A, id)).status, estado);
    assert.deepEqual(await ha(env), [2, 2]);
  });

  test('a conta apaga-se: as capturas dela saem da base e do armazém, e as das outras ficam', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    await criar(env, A, [(await enviar(env, A)).id]);
    await enviar(env, A);
    const doBruno = (await enviar(env, B)).id;
    await criar(env, B, [doBruno]);
    await env.DB.batch([apagarCapturasDaConta(env, A.id)]);
    await apagarCapturasDoR2(env, A.id);
    assert.deepEqual(await ha(env), [1, 1]);
    assert.equal((await abrir(env, B, doBruno)).status, 200);
  });

  test('o que sobrar de uma conta já apagada sai na poda da noite', async () => {
    const env = ambiente(), A = await conta(env, 'Ana');
    await criar(env, A, [(await enviar(env, A)).id]);
    await env.DB.prepare('UPDATE users SET deleted_at = 1 WHERE id = ?').bind(A.id).run();
    assert.deepEqual(await podarCapturas(env, Date.now()), { ok: true, apagadas: 1 });
    assert.deepEqual(await ha(env), [0, 0]);
  });

  test('apagar a conta leva logo as capturas, sem esperar pela noite', async () => {
    const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
    await criar(env, A, [(await enviar(env, A)).id]);
    await enviar(env, A); await enviar(env, B);
    await purgeAccount(env, A.id);
    assert.deepEqual(await ha(env), [1, 1]);
  });
});

/* A janela de responder aberta, com o servidor a fingir.
   Recebe: responde — (metodo, rota, corpo) => o que o api() devolve, ou um Error.
   Devolve: { L, pedidos: ['MÉTODO rota'], corpos, escolher(ficheiros) }. */
function janela(responde) {
  const pedidos = [], corpos = [], campos = {}, avisos = [];
  app.modalStack.length = 0;
  const abertas = janelasFalsas(app, 'render');
  const de = app.document.getElementById;
  app.document.getElementById = (id) => /^pm_/.test(id) ? (campos[id] = campos[id] || { id, value: '', textContent: '', addEventListener() {}, classList: { add() {}, remove() {} } }) : de.call(app.document, id);
  app.toast = (t) => avisos.push(t);
  app.api = async (m, rota, corpo) => { pedidos.push(m + ' ' + rota); corpos.push(corpo); const r = await responde(m, rota, corpo); if (r instanceof Error) throw r; return r; };
  app.URL.createObjectURL = (b) => 'blob:' + b.nome; app.URL.revokeObjectURL = () => {};
  app.CW.tickets = [{ id: 'p1', kind: 'problema', status: 'criado', subject: 's', body: 'b', respostas: [], mensagens: [] }];
  app.CW.pedidoResponder('p1');
  campos.pm_b.value = 'Aqui está.';
  const L = abertas[abertas.length - 1];
  return { L, pedidos, corpos, avisos, erro: () => campos.pm_e.textContent, escolher: (fs) => app.CW.capturasEscolhidas({ files: fs, value: 'x' }), caixa: (s) => L.el.querySelector(s) };
}
const imagem = (nome, o) => Object.assign({ nome, type: 'image/png', size: 1000 }, o);
const passar = () => new Promise((ok) => setTimeout(ok, 5));
const falha = (status, erro) => Object.assign(new Error('Falhou.'), { status, erro });

describe('KAN-533: na app', () => {
  test('o pedido novo e a resposta pedem capturas, e avisam do que podem mostrar', () => {
    const abertas = janelasFalsas(app, 'render');
    app.CW.tickets = [{ id: 'p1', kind: 'problema', status: 'criado', subject: 's', body: 'b' }];
    app.CW.newTicket('problema'); app.CW.pedidoResponder('p1');
    for (const L of abertas) {
      assert.match(L.b, /Adicionar captura/);
      assert.match(L.b, /accept="image\/png,image\/jpeg,image\/webp"/);
      assert.match(L.b, /pode mostrar nomes e montantes: se quiseres, recorta-a antes/);
    }
  });

  test('até três: a quarta, outro tipo e uma grande de mais dizem porquê, e as boas ficam', () => {
    const j = janela(() => ({}));
    j.escolher([imagem('a'), imagem('filme', { type: 'video/mp4' })]);
    assert.match(j.caixa('.tk-caps-erro').textContent, /Só entram imagens/);
    j.escolher([imagem('g', { size: 10 * 1024 * 1024 + 1 })]);
    assert.match(j.caixa('.tk-caps-erro').textContent, /até 10 MB/);
    j.escolher([imagem('b'), imagem('c'), imagem('d')]);
    assert.match(j.caixa('.tk-caps-erro').textContent, /até 3 capturas/);
    const html = j.caixa('.tk-caps-lista').innerHTML;
    assert.deepEqual(html.match(/blob:\w+/g), ['blob:a', 'blob:b', 'blob:c']);
    assert.match(html, /aria-label="Remover a captura 3"/);
    assert.equal(j.caixa('.tk-caps-mais').hidden, true);
    assert.deepEqual(j.pedidos, [], 'nada sobe antes de enviar');
    app.CW.capturaRemover(0);
    assert.deepEqual(j.caixa('.tk-caps-lista').innerHTML.match(/blob:\w+/g), ['blob:b', 'blob:c']);
    assert.equal(j.caixa('.tk-caps-mais').hidden, false);
  });

  test('sobem antes do texto, uma a uma, e a mensagem leva os ids pela ordem', async () => {
    let n = 0;
    const j = janela((m) => m === 'PUT' ? { id: 'c' + (++n) } : { tickets: [], marca: '' });
    j.escolher([imagem('a'), imagem('b')]);
    app.CW.pedidoEnviarMensagem(); app.CW.pedidoEnviarMensagem();
    await passar();
    assert.deepEqual(j.pedidos, ['PUT /api/tickets/capturas', 'PUT /api/tickets/capturas', 'POST /api/tickets/p1/mensagens']);
    assert.deepEqual([...j.corpos[2].capturas], ['c1', 'c2']);
    assert.equal(app.modalStack.length, 0);
  });

  test('a segunda falha: nada se envia, e tentar outra vez não repete a primeira', async () => {
    let n = 0;
    const j = janela((m) => m !== 'PUT' ? { tickets: [], marca: '' } : ++n === 2 ? falha(500) : { id: 'c' + n });
    j.escolher([imagem('a'), imagem('b')]);
    app.CW.pedidoEnviarMensagem(); await passar();
    assert.equal(j.erro(), 'Falhou.');
    assert.equal(j.pedidos.length, 2);
    app.CW.pedidoEnviarMensagem(); await passar();
    assert.deepEqual(j.pedidos.slice(2), ['PUT /api/tickets/capturas', 'POST /api/tickets/p1/mensagens']);
    assert.deepEqual([...j.corpos[3].capturas], ['c1', 'c3']);
  });

  test('o servidor já não tem uma captura: a vez seguinte envia-as de novo', async () => {
    let n = 0, primeira = true;
    const j = janela((m) => { if (m === 'PUT') return { id: 'c' + (++n) }; if (primeira) { primeira = false; return falha(409, 'capturas'); } return { tickets: [], marca: '' }; });
    j.escolher([imagem('a')]);
    app.CW.pedidoEnviarMensagem(); await passar();
    app.CW.pedidoEnviarMensagem(); await passar();
    assert.deepEqual([...j.corpos[j.corpos.length - 1].capturas], ['c2']);
  });

  test('fechar sem enviar apaga do servidor as que já tinham subido; depois de enviar, não', async () => {
    const j = janela((m) => m === 'PUT' ? { id: 'c1' } : falha(500));
    j.escolher([imagem('a')]);
    app.CW.pedidoEnviarMensagem(); await passar();
    j.L.aoFechar('x'); await passar();
    assert.equal(j.pedidos[j.pedidos.length - 1], 'DELETE /api/tickets/capturas/c1');
    const k = janela((m) => m === 'PUT' ? { id: 'c1' } : { tickets: [], marca: '' });
    k.escolher([imagem('a')]);
    app.CW.pedidoEnviarMensagem(); await passar();
    k.L.aoFechar(''); await passar();
    assert.ok(!k.pedidos.some((p) => /^DELETE/.test(p)), k.pedidos.join());
  });

  test('a janela fecha a meio e o envio falha: avisa, e não deixa nada no servidor', async () => {
    const j = janela(async (m) => { if (m === 'PUT') return { id: 'c1' }; await passar(); return m === 'POST' ? falha(500) : {}; });
    j.escolher([imagem('a')]);
    app.CW.pedidoEnviarMensagem();
    app.modalStack.pop(); j.L.aoFechar('x');
    await passar(); await passar(); await passar();
    assert.deepEqual(j.avisos, ['Falhou.']);
    assert.equal(j.pedidos[j.pedidos.length - 1], 'DELETE /api/tickets/capturas/c1');
  });

  test('na ficha, cada mensagem mostra as suas e abre a imagem; a que não chega diz-se', async () => {
    const idas = [];
    app.fetch = async (u) => { idas.push(u); return /m1/.test(u) ? { ok: false, status: 404 } : { ok: true, blob: async () => ({ nome: 'x' }) }; };
    app.URL.createObjectURL = () => 'blob:x';
    const x = { id: 'p1', kind: 'problema', status: 'criado', subject: 's', body: 'b', capturas: ['a1'], respostas: [], mensagens: [{ de: 'pessoa', texto: 't', at: 1, capturas: ['m1'] }], created_at: 1 };
    app.corpoDoPedidoAjuda(x); app.corpoDoPedidoAjuda(x);
    await passar();
    assert.deepEqual(idas, ['/api/tickets/capturas/a1', '/api/tickets/capturas/m1'], 'cada uma pede-se uma vez');
    const html = app.corpoDoPedidoAjuda(x);
    assert.match(html, /data-cap="a1"[^>]*><img src="blob:x"/);
    assert.match(html, /data-cap="m1"[^>]*><span class="small">Não abriu/);
    const abertas = janelasFalsas(app);
    app.CW.capturaVer('a1'); await passar();
    assert.match(abertas[0].b, /<img src="blob:x"/);
  });
});

test('KAN-533: no back office, a miniatura abre a imagem num separador novo', () => {
  const i = GUIAO.indexOf('function capturasDoFio'), fim = GUIAO.indexOf('\n}', i) + 2;
  const f = vm.runInNewContext('(' + GUIAO.slice(i, fim) + ')', { esc: (s) => String(s).replace(/"/g, '&quot;'), encodeURIComponent });
  assert.equal(f('p1', []), '');
  assert.match(f('p1', ['c1', 'c2']), /href="\/api\/equipa\/pedidos\/p1\/capturas\/c2" target="_blank" rel="noopener" aria-label="Abrir a captura 2 de 2/);
});
