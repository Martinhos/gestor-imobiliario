// A subscrição do calendário do telemóvel (KAN-227): uma ligação secreta da
// conta que serve as tarefas por cumprir com dia num iCalendar (RFC 5545).
// O texto: CRLF em todas as linhas, nenhuma com mais de 75 octetos (o UTF-8
// nunca partido), o escape de \ ; , e das mudanças de linha, o dia sem hora
// em VALUE=DATE e a hora no fuso de Lisboa com o VTIMEZONE dele — conferido
// por um leitor de iCalendar escrito aqui à letra da RFC. A rota, contra o
// SQL a sério: criar devolve o endereço uma vez e a base fica só com o hash;
// um segredo errado dá 404 sem pistas; trocar deixa a antiga sem servir, e
// remover também; o evento leva o nome da tarefa e do imóvel ou do contrato,
// nunca as notas nem os inquilinos; as cumpridas e as sem dia não vão; quem
// colabora sem poder editar a ficha não vê as tarefas do imóvel; os contratos
// só com contract.view; e com os Imóveis ou os Contratos desligados as deles
// não entram. E os limites de uso. Com as visitas e os planeados escolhidos
// (KAN-240, o resto em calendario-escolha.test.js), o ficheiro lido sem
// sessão continua a passar no leitor, e sem nomes nem valores. Na subpágina, o «Abrir no calendário» (o
// webcal://) só aparece no iPhone, no iPad e no Mac, onde subscreve: no
// Android, no Samsung Internet e na WebView da APK fica o «Copiar».

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, casa, registo, comproprietario, cargo, darCargo, desligar } from './lib/api.js';
import {
  escaparTexto, dobrarLinha, icsDasTarefas, eventosDoRegisto, horaIcs, diaSeguinte, tarefasDaConta,
} from '../worker/src/lib/calendario-ics.js';
import { LIMITE_CONTA, caminhoDaLigacao } from '../worker/src/rotas/calendario.js';
import { carregarApp } from './arnes.js';

const enc = new TextEncoder();

/* ------------------------- um leitor de iCalendar ------------------------ */

/* Lê um iCalendar à letra da RFC 5545 e falha com a razão quando não é: as
   linhas acabam em CRLF (nenhum LF sozinho), nenhuma passa dos 75 octetos, as
   continuações começam por um espaço ou tabulação, cada linha é
   «nome *(;param=valor) : valor», os BEGIN e END fecham pela ordem, o
   VCALENDAR tem VERSION:2.0 e PRODID, cada VEVENT tem UID, DTSTAMP e DTSTART,
   as datas e as horas têm o formato certo, e cada TZID tem o seu VTIMEZONE.
   Recebe: texto — o ficheiro.
   Devolve: {eventos: [{UID, DTSTART, DTSTART_params, SUMMARY…}], fusos, calendario}. */
function lerIcs(texto) {
  assert.ok(texto.endsWith('\r\n'), 'acaba em CRLF');
  assert.doesNotMatch(texto.replace(/\r\n/g, ''), /[\r\n]/, 'nenhum CR ou LF fora de um CRLF');
  const fisicas = texto.slice(0, -2).split('\r\n');
  for (const l of fisicas) assert.ok(enc.encode(l).length <= 75, 'linha com ' + enc.encode(l).length + ' octetos: ' + l);
  // desdobrar (3.1): um CRLF seguido de espaço ou tabulação desaparece com eles
  const logicas = [];
  for (const l of fisicas) {
    if (/^[ \t]/.test(l)) { assert.ok(logicas.length, 'continuação sem linha'); logicas[logicas.length - 1] += l.slice(1); } else logicas.push(l);
  }
  const pilha = [], eventos = [], fusos = new Set(), usados = new Set();
  let atual = null, calendario = {};
  for (const l of logicas) {
    const m = /^([A-Za-z0-9-]+)((?:;[A-Za-z0-9-]+=(?:"[^"]*"|[^;:,"]*)(?:,(?:"[^"]*"|[^;:,"]*))*)*):(.*)$/.exec(l);
    assert.ok(m, 'linha que não é «nome;param:valor»: ' + l);
    const nome = m[1].toUpperCase(), valor = m[3];
    const params = {};
    for (const p of m[2].split(';').filter(Boolean)) { const [k, v] = p.split('='); params[k.toUpperCase()] = v; }
    if (nome === 'BEGIN') {
      pilha.push(valor);
      if (valor === 'VEVENT') atual = {};
      continue;
    }
    if (nome === 'END') {
      assert.equal(pilha.pop(), valor, 'END:' + valor + ' fecha o que abriu');
      if (valor === 'VEVENT') {
        for (const k of ['UID', 'DTSTAMP', 'DTSTART']) assert.ok(atual[k], 'o VEVENT tem ' + k);
        eventos.push(atual); atual = null;
      }
      continue;
    }
    const onde = pilha[pilha.length - 1];
    if (onde === 'VCALENDAR') calendario[nome] = valor;
    if (onde === 'VTIMEZONE' && nome === 'TZID') fusos.add(valor);
    if (onde === 'VEVENT') {
      atual[nome] = nome === 'SUMMARY' ? desescapar(valor) : valor;
      atual[nome + '_params'] = params;
      if (nome === 'DTSTART' || nome === 'DTEND') {
        if (params.VALUE === 'DATE') assert.match(valor, /^\d{8}$/, nome + ' em DATE');
        else assert.match(valor, /^\d{8}T\d{6}Z?$/, nome + ' em DATE-TIME');
        if (params.TZID) { usados.add(params.TZID); assert.doesNotMatch(valor, /Z$/, 'com TZID não é UTC'); }
      }
      if (nome === 'DTSTAMP') assert.match(valor, /^\d{8}T\d{6}Z$/, 'o DTSTAMP em UTC');
      if (nome === 'SUMMARY') assert.doesNotMatch(valor.replace(/\\[\\;,nN]/g, ''), /[\\;,]/, 'o texto escapado: ' + valor);
    }
  }
  assert.equal(pilha.length, 0, 'tudo fechado');
  assert.equal(calendario.VERSION, '2.0');
  assert.ok(calendario.PRODID, 'o PRODID');
  for (const z of usados) assert.ok(fusos.has(z), 'o TZID ' + z + ' tem VTIMEZONE');
  return { eventos, fusos, calendario };
}

/* O valor de um TEXT sem o escape (3.3.11).
   Recebe: v — o valor como vem no ficheiro.
   Devolve: o texto. */
function desescapar(v) {
  return v.replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));
}

/* ------------------------------ o texto --------------------------------- */

describe('o iCalendar, à letra da RFC 5545', () => {
  test('o escape: a barra, o ponto e vírgula, a vírgula e as mudanças de linha; os controlos saem', () => {
    assert.equal(escaparTexto('a\\b;c,d\ne\r\nf\u0007'), 'a\\\\b\\;c\\,d\\ne\\nf');
    assert.equal(desescapar(escaparTexto('Obras; pintar, lixar \\ e\nlimpar')), 'Obras; pintar, lixar \\ e\nlimpar');
  });

  test('as linhas dobram-se a 75 octetos, sem partir o UTF-8, e desdobradas voltam ao que eram', () => {
    const longa = 'SUMMARY:' + 'Trocar o esquentador da cozinha · Casa de São João, à beira-mar ' + 'ção€𝄞'.repeat(20);
    const d = dobrarLinha(longa);
    const partes = d.split('\r\n');
    assert.ok(partes.length > 3);
    for (const p of partes) {
      assert.ok(enc.encode(p).length <= 75, enc.encode(p).length + ' octetos');
      assert.ok(!p.includes('�'));
    }
    assert.ok(partes.slice(1).every((p) => p.startsWith(' ')), 'cada continuação começa por um espaço');
    assert.equal(partes.map((p, i) => (i ? p.slice(1) : p)).join(''), longa);
    assert.equal(dobrarLinha('x'.repeat(75)), 'x'.repeat(75), '75 cabem');
    assert.equal(dobrarLinha('x'.repeat(76)), 'x'.repeat(75) + '\r\n x');
  });

  test('o dia sem hora é do dia todo; a hora fica no fuso de Lisboa, uma hora, e passa a meia-noite se for preciso', () => {
    assert.equal(horaIcs('2026-12-31', '23:30'), '20261231T233000');
    assert.equal(horaIcs('2026-12-31', '23:30', 60), '20270101T003000');
    assert.equal(diaSeguinte('2027-02-28'), '2027-03-01');
    const ev = eventosDoRegisto({ itens: [
      { id: 'K1', nome: 'Pagar o IMI, já; com \\ barra', dia: '2026-12-10' },
      { id: 'K2', nome: 'Ver a caldeira', dia: '2026-12-31', hora: '23:30' },
    ] }, 'imovel', 'P1', 'Casa, da Praia');
    const txt = icsDasTarefas(ev, { agora: Date.UTC(2026, 11, 7, 12, 0, 0), dominio: 'app.x.pt' });
    const { eventos, fusos, calendario } = lerIcs(txt);
    assert.ok(fusos.has('Europe/Lisbon'));
    assert.equal(calendario['X-WR-TIMEZONE'], 'Europe/Lisbon');
    const [a, b] = eventos;
    assert.equal(a.UID, 'tarefa-imovel-P1-K1@app.x.pt');
    assert.equal(a.DTSTART, '20261210');
    assert.equal(a.DTSTART_params.VALUE, 'DATE');
    assert.equal(a.DTEND, '20261211');
    assert.equal(a.SUMMARY, 'Pagar o IMI, já; com \\ barra · Casa, da Praia');
    assert.equal(a.DTSTAMP, '20261207T120000Z');
    assert.equal(b.DTSTART_params.TZID, 'Europe/Lisbon');
    assert.equal(b.DTSTART, '20261231T233000');
    assert.equal(b.DTEND, '20270101T003000');
  });

  test('sem eventos com hora não há VTIMEZONE; sem eventos, um calendário vazio que se lê', () => {
    assert.doesNotMatch(icsDasTarefas(eventosDoRegisto({ itens: [{ id: 'K', nome: 'x', dia: '2026-12-10' }] }, 'imovel', 'P', 'C')), /VTIMEZONE/);
    const vazio = lerIcs(icsDasTarefas([]));
    assert.equal(vazio.eventos.length, 0);
  });

  test('o evento leva o mínimo: as cumpridas, as sem dia e os dias que não existem não vão, e as notas nunca', () => {
    const ev = eventosDoRegisto({ itens: [
      { id: 'A', nome: 'Por fazer', dia: '2026-12-10', notas: 'O código da porta é QX-PORTA' },
      { id: 'B', nome: 'Feita', dia: '2026-12-10', feita: true },
      { id: 'C', nome: 'Sem dia' },
      { id: 'D', nome: 'Dia que não existe', dia: '2026-02-30' },
      { id: 'E', nome: 'Hora estragada', dia: '2026-12-11', hora: '25:00' },
    ] }, 'imovel', 'P1', 'T2');
    assert.deepEqual(ev.map((e) => e.uid), ['tarefa-imovel-P1-A', 'tarefa-imovel-P1-E']);
    assert.equal(ev[1].hora, '', 'uma hora estragada fica do dia todo');
    assert.doesNotMatch(icsDasTarefas(ev), /QX-PORTA|código/); // nada que um DTSTAMP possa ter (às 12:34, «1234» estava nele)
  });
});

/* ------------------------------- a rota --------------------------------- */

/* Cria a ligação de uma conta pela API.
   Recebe: env; quem.
   Devolve: {endereco, caminho, segredo}. */
async function criarLigacao(env, quem) {
  const r = await resp(pedir(env, quem, '/api/conta/calendario', 'POST', {}));
  assert.equal(r.status, 200, JSON.stringify(r));
  const u = new URL(r.endereco);
  return { endereco: r.endereco, caminho: u.pathname, segredo: u.pathname.split('/')[3] };
}

/* Lê o iCalendar de um caminho, sem sessão, de um IP dado.
   Recebe: env; caminho; ip (opcional).
   Devolve: {status, texto, tipo}. */
async function lerLigacao(env, caminho, ip = '10.0.0.' + Math.floor(Math.random() * 250)) {
  const r = await pedir(env, null, caminho, 'GET', undefined, { 'CF-Connecting-IP': ip });
  return { status: r.status, texto: await r.text(), tipo: r.headers.get('Content-Type') || '' };
}

describe('a ligação, contra a base a sério', () => {
  test('criar devolve o endereço uma vez, a base guarda só o hash, e o calendário lê as tarefas da conta', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await casa(env, A, 'P1', { name: 'T2 Lisboa', notes: 'notas da casa', tarefas: { itens: [
      { id: 'K1', nome: 'Trocar o esquentador', dia: '2026-12-10', hora: '10:00', notas: 'A chave está com o vizinho' },
      { id: 'K2', nome: 'Feita', dia: '2026-12-10', feita: true },
    ] } });
    await registo(env, 'P1', 'contract', 'C1', { name: '', tenantIds: ['I1'], tarefas: { itens: [{ id: 'T1', nome: 'Rever a caução', dia: '2026-12-11' }] } }, A);
    assert.deepEqual(await resp(pedir(env, A, '/api/conta/calendario')), { status: 200, ativa: false, criadaEm: null, lidaEm: null, leva: null });
    const l = await criarLigacao(env, A);
    assert.match(l.caminho, /^\/api\/calendario\/[a-f0-9]{64}\/tarefas\.ics$/);
    assert.equal(l.caminho, caminhoDaLigacao(l.segredo));
    const linha = await env.DB.prepare('SELECT * FROM calendario_ligacoes').first();
    assert.equal(linha.user_id, A.id);
    assert.match(linha.segredo_hash, /^[a-f0-9]{64}$/);
    assert.notEqual(linha.segredo_hash, l.segredo, 'na base fica o hash, nunca o segredo');
    const todas = JSON.stringify((await env.DB.prepare('SELECT * FROM calendario_ligacoes').all()).results);
    assert.ok(!todas.includes(l.segredo));

    const r = await lerLigacao(env, l.caminho);
    assert.equal(r.status, 200);
    assert.match(r.tipo, /^text\/calendar; charset=utf-8/);
    const { eventos } = lerIcs(r.texto);
    assert.deepEqual(eventos.map((e) => e.SUMMARY), ['Trocar o esquentador · T2 Lisboa', 'Rever a caução · Contrato · T2 Lisboa']);
    assert.doesNotMatch(r.texto, /vizinho|notas da casa|I1/, 'nem as notas, nem os inquilinos');
    const depois = await resp(pedir(env, A, '/api/conta/calendario'));
    assert.equal(depois.ativa, true);
    assert.ok(depois.lidaEm > 0, 'a página sabe que um calendário a leu');
    assert.equal(depois.endereco, undefined, 'o endereço não sai outra vez');
  });

  test('um segredo errado, mal formado ou de uma conta apagada dá o mesmo 404, sem pistas', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const l = await criarLigacao(env, A);
    const errado = await lerLigacao(env, caminhoDaLigacao('0'.repeat(64)));
    const curto = await lerLigacao(env, '/api/calendario/abc/tarefas.ics');
    const outro = await lerLigacao(env, '/api/calendario/' + l.segredo + '/outra.ics');
    for (const r of [errado, curto, outro]) {
      assert.equal(r.status, 404);
      assert.equal(r.texto, 'Esta ligação não serve.');
    }
    await env.DB.prepare('UPDATE users SET deleted_at = 1 WHERE id = ?').bind(A.id).run();
    const apagada = await lerLigacao(env, l.caminho);
    assert.deepEqual([apagada.status, apagada.texto], [404, 'Esta ligação não serve.']);
  });

  test('trocar a ligação deixa a antiga sem servir; remover também', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const l1 = await criarLigacao(env, A);
    assert.equal((await lerLigacao(env, l1.caminho)).status, 200);
    const l2 = await criarLigacao(env, A);
    assert.notEqual(l1.segredo, l2.segredo);
    assert.equal((await lerLigacao(env, l1.caminho)).status, 404, 'a antiga deixou de servir');
    assert.equal((await lerLigacao(env, l2.caminho)).status, 200);
    assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM calendario_ligacoes').first()).n, 1, 'uma ligação por conta');
    assert.equal((await resp(pedir(env, A, '/api/conta/calendario', 'DELETE'))).ativa, false);
    assert.equal((await lerLigacao(env, l2.caminho)).status, 404);
    assert.equal((await resp(pedir(env, null, '/api/conta/calendario'))).status, 401, 'a conta só com sessão');
  });

  test('as permissões: sem poder editar a ficha não vê as tarefas do imóvel; os contratos só com contract.view; comproprietário vê tudo', async () => {
    const env = ambiente();
    const D = await conta(env, 'Dona'), C = await conta(env, 'Colab'), V = await conta(env, 'Vê contratos'), S = await conta(env, 'Sócio');
    await casa(env, D, 'P1', { name: 'T2 Lisboa', tarefas: { itens: [{ id: 'K1', nome: 'Pintar', dia: '2026-12-10' }] } });
    await registo(env, 'P1', 'contract', 'C1', { tarefas: { itens: [{ id: 'T1', nome: 'Caução', dia: '2026-12-11' }] } }, D);
    await cargo(env, D, 'Visitas', ['visit.view', 'visit.add'], 'R1');
    await cargo(env, D, 'Contratos', ['contract.view'], 'R2');
    await darCargo(env, D, C, 'R1', ['P1']);
    await darCargo(env, D, V, 'R2', ['P1']);
    await comproprietario(env, D, S, ['P1']);
    const nomes = async (quem) => (await tarefasDaConta(env, quem.id)).map((e) => e.resumo);
    assert.deepEqual(await nomes(C), [], 'sem house.edit nem contract.view, nada');
    assert.deepEqual(await nomes(V), ['Caução · Contrato · T2 Lisboa'], 'só a do contrato');
    assert.deepEqual(await nomes(S), ['Pintar · T2 Lisboa', 'Caução · Contrato · T2 Lisboa'], 'o comproprietário vê tudo');
    await cargo(env, D, 'Fichas', ['house.edit'], 'R3');
    const E = await conta(env, 'Edita');
    await darCargo(env, D, E, 'R3', ['P1']);
    assert.deepEqual(await nomes(E), ['Pintar · T2 Lisboa'], 'com house.edit, as do imóvel');
    // pela rota: o colaborador de visitas recebe um calendário vazio
    const l = await criarLigacao(env, C);
    const r = await lerLigacao(env, l.caminho);
    assert.equal(r.status, 200);
    assert.equal(lerIcs(r.texto).eventos.length, 0);
    assert.doesNotMatch(r.texto, /Pintar|Caução/);
  });

  test('os serviços desligados: sem os Contratos, as deles saem; sem os Imóveis, nenhuma', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await casa(env, A, 'P1', { name: 'T2', tarefas: { itens: [{ id: 'K1', nome: 'Casa', dia: '2026-12-10' }] } });
    await registo(env, 'P1', 'contract', 'C1', { tarefas: { itens: [{ id: 'T1', nome: 'Contrato', dia: '2026-12-10' }] } }, A);
    const l = await criarLigacao(env, A);
    assert.equal(lerIcs((await lerLigacao(env, l.caminho)).texto).eventos.length, 2);
    await desligar(env, A, 'contracts');
    assert.deepEqual(lerIcs((await lerLigacao(env, l.caminho)).texto).eventos.map((e) => e.SUMMARY), ['Casa · T2']);
    await desligar(env, A, 'properties');
    const r = await lerLigacao(env, l.caminho);
    assert.equal(r.status, 200, 'a ligação continua a servir, vazia');
    assert.equal(lerIcs(r.texto).eventos.length, 0);
  });

  test('os limites: a mesma ligação lida sem fim dá 429, e o resto fica como estava', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const l = await criarLigacao(env, A);
    for (let i = 0; i < LIMITE_CONTA[0]; i++) assert.equal((await lerLigacao(env, l.caminho, '10.1.' + i + '.1')).status, 200);
    const r = await lerLigacao(env, l.caminho, '10.2.0.1');
    assert.equal(r.status, 429);
    assert.doesNotMatch(r.texto, /BEGIN:VCALENDAR/);
  });
});

describe('com as visitas e os planeados (KAN-240), lido sem sessão', () => {
  test('o iCalendar com as três escolhas segue a RFC 5545 e leva só o mínimo de cada evento', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana Proprietária');
    await casa(env, A, 'P1', { name: 'T2 Lisboa', tarefas: { itens: [{ id: 'K1', nome: 'Pintar', dia: '2026-12-10', notas: 'chave com a vizinha' }] } });
    await registo(env, 'P1', 'tenant', 'I1', { name: 'Joana Silva', phone: '934111222' }, A);
    await registo(env, 'P1', 'contract', 'C1', { name: 'Contrato da Joana', tenantIds: ['I1'], rent: 987.65 }, A);
    await registo(env, 'P1', 'visit', 'V1', { nomes: 'Rui Costa', contacto: 'rui@exemplo.pt', date: '2026-12-11', start: '18:30', end: '19:15', estado: 'agendada', notas: 'fiador' }, A);
    const proximo = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    await registo(env, 'P1', 'rec', 'R1', { name: 'Renda Joana Silva', every: 'month', next: proximo,
      tx: { kind: 'income', amount: 987.65, contractId: 'C1', propertyId: 'P1' } }, A);
    const l = await criarLigacao(env, A);
    assert.equal((await resp(pedir(env, A, '/api/conta/calendario', 'PUT', { leva: ['tarefas', 'visitas', 'planeados'] }))).status, 200);
    const r = await lerLigacao(env, l.caminho);
    assert.equal(r.status, 200);
    const { eventos, fusos } = lerIcs(r.texto);
    assert.ok(fusos.has('Europe/Lisbon'));
    const visita = eventos.find((e) => e.SUMMARY === 'Visita · T2 Lisboa');
    assert.ok(visita, 'a visita');
    assert.deepEqual([visita.DTSTART, visita.DTEND, visita.DTSTART_params.TZID], ['20261211T183000', '20261211T191500', 'Europe/Lisbon']);
    const rendas = eventos.filter((e) => e.SUMMARY === 'Renda a receber · T2 Lisboa');
    assert.ok(rendas.length >= 12 && rendas.length <= 13, rendas.length + ' rendas na janela');
    assert.ok(rendas.every((e) => e.DTSTART_params.VALUE === 'DATE'), 'do dia todo');
    assert.ok(eventos.some((e) => e.SUMMARY === 'Pintar · T2 Lisboa'));
    assert.doesNotMatch(r.texto.replace(/^DTSTAMP:.*\r\n/gm, ''), /Joana|Silva|Rui|Costa|rui@|exemplo|fiador|vizinha|934|987/);
  });
});

/* ---------------------------- a subpágina ------------------------------- */

// os user agents de cada aparelho, como o browser os manda
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  samsung: 'Mozilla/5.0 (Linux; Android 15; SM-A556B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36',
  apk: 'Mozilla/5.0 (Linux; Android 17; SM-A556B Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0.0.0 Mobile Safari/537.36',
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36',
  // o pedido de «site para computador» do Samsung Internet num telemóvel diz-se Linux
  samsungComputador: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Safari/537.36',
};

/* A subpágina com uma ligação ativa e o endereço guardado neste aparelho.
   Recebe: ua — o user agent.
   Devolve: o HTML de definicoes.js:vCalLigacao. */
function subpagina(ua) {
  const app = carregarApp();
  app.window.CW = { user: { id: 'U1' } };
  app.calLig = { de: 'U1', estado: { ativa: true, criadaEm: 5, lidaEm: null }, aPedir: false, falhou: false, ocupado: false };
  app.localStorage.setItem('gi_cal_ligacao:U1', JSON.stringify({ endereco: 'https://dev.rendorium.com' + caminhoDaLigacao('a'.repeat(64)), criadaEm: 5 }));
  app.navigator = { userAgent: ua };
  return app.vCalLigacao();
}

describe('o «Abrir no calendário», só onde subscreve', () => {
  test('o webcal:// sai no iPhone e no iPad; no Android, na APK e no computador fica o «Copiar» e o caminho do Google', () => {
    for (const k of ['iphone', 'ipad']) {
      const h = subpagina(UA[k]);
      assert.ok(h.includes('href="webcal://dev.rendorium.com/api/calendario/' + 'a'.repeat(64) + '/tarefas.ics"'), k);
      assert.match(h, /Abrir no calendário/, k);
      assert.match(h, /No iPhone, no iPad ou no Mac/, k);
    }
    for (const k of ['samsung', 'apk', 'chrome', 'samsungComputador']) {
      const h = subpagina(UA[k]);
      assert.doesNotMatch(h, /webcal:/, k + ': sem o webcal, que lá dá erro ou importa de uma vez');
      assert.doesNotMatch(h, /Abrir no calendário/, k);
      assert.ok(h.includes('data-click="calLigCopiar()"'), k + ': o Copiar fica');
      assert.ok(h.includes('calendar.google.com'), k + ': e o caminho do Google');
    }
  });
});
