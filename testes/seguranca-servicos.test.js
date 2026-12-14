// Desligar um serviço na conta desliga-o também no servidor (KAN-371): com o
// Calendário desligado, criar ou trocar a ligação e mudar o que ela leva
// recusam com o 403 e a frase dos serviços desligados, e a ligação que já
// existia responde o mesmo 404 de uma que não existe (sem contar como lida);
// ver e remover continuam. Ligado outra vez, a mesma ligação volta a servir:
// desligar não apaga nada. Com os Créditos desligados (ou os Imóveis, de que
// eles precisam), a leitura da FINE recusa antes de ler o corpo e sem gastar
// leituras nem chamar o Workers AI. Contra o SQL a sério.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, desligar, ligarTudo, casa } from './lib/api.js';
import { handleApi } from '../worker/src/api.js';
import { FRASE_DESLIGADO, servicoDesligado } from '../worker/src/lib/servicos.js';

/* ------------------------------ armações ------------------------------- */

/* Cria a ligação de uma conta pela API.
   Recebe: env; quem.
   Devolve: o caminho da ligação (com o segredo). */
async function criarLigacao(env, quem) {
  const r = await resp(pedir(env, quem, '/api/conta/calendario', 'POST', {}));
  assert.equal(r.status, 200, JSON.stringify(r));
  return new URL(r.endereco).pathname;
}

/* Lê o iCalendar de um caminho, sem sessão.
   Recebe: env; caminho; method (opcional) — 'GET' ou 'HEAD'.
   Devolve: {status, texto}. */
async function lerLigacao(env, caminho, method = 'GET') {
  const r = await pedir(env, null, caminho, method, undefined, { 'CF-Connecting-IP': '10.1.2.' + Math.floor(Math.random() * 250) });
  return { status: r.status, texto: await r.text() };
}

/* Um Workers AI que só conta as chamadas (nenhum teste daqui deve chegar a ele).
   Devolve: o binding, com .chamadas. */
function aiQueConta() {
  const ai = { chamadas: 0 };
  ai.toMarkdown = async () => { ai.chamadas++; return { format: 'markdown', data: '' }; };
  ai.run = async () => { ai.chamadas++; return {}; };
  return ai;
}

/* Pede a leitura da FINE, como a app pede.
   Recebe: env; quem; bytes (Uint8Array).
   Devolve: promessa de {status, ...o JSON}. */
function lerFine(env, quem, bytes) {
  const h = { 'Content-Type': 'application/pdf', Authorization: 'Bearer ' + quem.token };
  return resp(handleApi(new Request('https://app.x.pt/api/creditos/fine', { method: 'POST', headers: h, body: bytes }), env, { waitUntil() {} }));
}

const PDF = new TextEncoder().encode('%PDF-1.7\n%conteúdo\n');

/* ------------------------------ o Calendário ------------------------------ */

describe('o Calendário desligado na conta', () => {
  test('a ligação que já existia dá o 404 de uma que não existe, e volta a servir quando se liga outra vez', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await casa(env, A, 'P1', { name: 'T2', tarefas: { itens: [{ id: 'K1', nome: 'Trocar o esquentador', dia: '2026-12-20' }] } });
    const caminho = await criarLigacao(env, A);
    const antes = await lerLigacao(env, caminho);
    assert.equal(antes.status, 200);
    assert.match(antes.texto, /^BEGIN:VCALENDAR/);
    const lidaAntes = (await env.DB.prepare('SELECT lida_em FROM calendario_ligacoes WHERE user_id = ?').bind(A.id).first()).lida_em;

    await desligar(env, A, 'calendar');
    const naoExiste = await lerLigacao(env, '/api/calendario/' + '0'.repeat(64) + '/tarefas.ics');
    const off = await lerLigacao(env, caminho);
    assert.equal(off.status, 404);
    assert.equal(off.texto, naoExiste.texto, 'a mesma frase de uma ligação que não existe');
    assert.doesNotMatch(off.texto, /VCALENDAR|Trocar/);
    assert.equal((await lerLigacao(env, caminho, 'HEAD')).status, 404, 'e o HEAD também');
    const lidaOff = (await env.DB.prepare('SELECT lida_em FROM calendario_ligacoes WHERE user_id = ?').bind(A.id).first()).lida_em;
    assert.equal(lidaOff, lidaAntes, 'desligado não conta como lida');
    assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE k LIKE 'calc:%'").first().then((x) => x.n), 1,
      'só a leitura de quando estava ligado contou para o limite da conta');

    await ligarTudo(env, A);
    const deNovo = await lerLigacao(env, caminho);
    assert.equal(deNovo.status, 200, 'a mesma ligação, sem a criar outra vez');
    assert.match(deNovo.texto, /Trocar o esquentador/);
  });

  test('criar, trocar e mudar o que leva recusam com o 403 dos serviços desligados; ver e remover continuam', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await desligar(env, A, 'calendar');
    const cria = await resp(pedir(env, A, '/api/conta/calendario', 'POST', {}));
    assert.equal(cria.status, 403);
    assert.equal(cria.error, FRASE_DESLIGADO('calendar'));
    assert.equal(cria.endereco, undefined);
    assert.equal(await env.DB.prepare('SELECT COUNT(*) AS n FROM calendario_ligacoes').first().then((x) => x.n), 0, 'nada criado');

    // com uma ligação de antes de desligar: trocar não a troca, mudar não a muda
    await ligarTudo(env, A);
    const caminho = await criarLigacao(env, A);
    const hashAntes = (await env.DB.prepare('SELECT segredo_hash FROM calendario_ligacoes WHERE user_id = ?').bind(A.id).first()).segredo_hash;
    await desligar(env, A, 'calendar');
    const troca = await resp(pedir(env, A, '/api/conta/calendario', 'POST', {}));
    assert.equal(troca.status, 403);
    assert.equal(troca.error, FRASE_DESLIGADO('calendar'));
    const muda = await resp(pedir(env, A, '/api/conta/calendario', 'PUT', { leva: ['tarefas'] }));
    assert.equal(muda.status, 403);
    assert.equal(muda.error, FRASE_DESLIGADO('calendar'));
    const linha = await env.DB.prepare('SELECT segredo_hash, leva FROM calendario_ligacoes WHERE user_id = ?').bind(A.id).first();
    assert.equal(linha.segredo_hash, hashAntes, 'a ligação não foi trocada');
    assert.equal(linha.leva, 'tarefas,visitas,planeados', 'nem mudou o que leva');
    assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE k LIKE 'calt:%' OR k LIKE 'calv:%'").first().then((x) => x.n), 1,
      'as recusas não gastam o limite das trocas (só a criação de antes)');

    const ve = await resp(pedir(env, A, '/api/conta/calendario'));
    assert.equal(ve.status, 200);
    assert.equal(ve.ativa, true);
    const remove = await resp(pedir(env, A, '/api/conta/calendario', 'DELETE'));
    assert.equal(remove.status, 200);
    assert.equal(remove.ativa, false);
    await ligarTudo(env, A);
    assert.equal((await lerLigacao(env, caminho)).status, 404, 'removida fica removida');
  });

  test('o Calendário de uma conta não mexe no de outra', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const B = await conta(env, 'Rui');
    const caminhoB = await criarLigacao(env, B);
    await desligar(env, A, 'calendar');
    assert.equal((await lerLigacao(env, caminhoB)).status, 200);
    assert.equal((await resp(pedir(env, B, '/api/conta/calendario', 'PUT', { leva: ['tarefas'] }))).status, 200);
  });
});

/* -------------------------------- a FINE ---------------------------------- */

describe('a leitura da FINE com os Créditos desligados', () => {
  test('recusa com o 403 dos serviços desligados, antes do corpo, sem gastar leituras nem chamar o Workers AI', async () => {
    const env = ambiente({ AI: aiQueConta() });
    const A = await conta(env, 'Ana');
    await desligar(env, A, 'credits');
    const r = await lerFine(env, A, PDF);
    assert.equal(r.status, 403);
    assert.equal(r.error, FRASE_DESLIGADO('credits'));
    // nem o tamanho nem a assinatura chegam a ser vistos
    assert.equal((await lerFine(env, A, new TextEncoder().encode('não é PDF'))).status, 403);
    assert.equal((await lerFine(env, A, new Uint8Array(5 * 1024 * 1024 + 1))).status, 403);
    assert.equal(env.AI.chamadas, 0);
    assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE k LIKE 'fine%'").first().then((x) => x.n), 0, 'nenhuma leitura gasta');
  });

  test('com os Imóveis desligados (os Créditos requerem-nos) também recusa, com o nome dos Créditos', async () => {
    const env = ambiente({ AI: aiQueConta() });
    const A = await conta(env, 'Ana');
    await desligar(env, A, 'properties');
    assert.equal(await servicoDesligado(env, A.id, 'credits'), true);
    const r = await lerFine(env, A, PDF);
    assert.equal(r.status, 403);
    assert.equal(r.error, FRASE_DESLIGADO('credits'));
    assert.equal(env.AI.chamadas, 0);
  });

  test('ligados outra vez, a leitura segue o caminho de sempre (o corpo que não é PDF volta a dar 415)', async () => {
    const env = ambiente({ AI: aiQueConta() });
    const A = await conta(env, 'Ana');
    await desligar(env, A, 'credits');
    assert.equal((await lerFine(env, A, new TextEncoder().encode('não é PDF'))).status, 403);
    await ligarTudo(env, A);
    const r = await lerFine(env, A, new TextEncoder().encode('não é PDF'));
    assert.equal(r.status, 415);
    // e outra conta, com tudo ligado, nunca foi travada
    const B = await conta(env, 'Rui');
    assert.equal((await lerFine(env, B, new TextEncoder().encode('não é PDF'))).status, 415);
  });
});

describe('servicoDesligado', () => {
  test('diz o serviço pedido, com o fecho, e ausência é ligado', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    assert.equal(await servicoDesligado(env, A.id, 'calendar'), false);
    await desligar(env, A, 'calendar');
    assert.equal(await servicoDesligado(env, A.id, 'calendar'), true);
    assert.equal(await servicoDesligado(env, A.id, 'credits'), false);
    await ligarTudo(env, A);
    assert.equal(await servicoDesligado(env, A.id, 'calendar'), false);
  });
});
