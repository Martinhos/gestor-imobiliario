// O que a ligação do calendário do telemóvel leva (KAN-240): as tarefas, as
// visitas marcadas e os planeados, à escolha de quem a tem, guardada com a
// ligação (migração 0038) e mudada sem a trocar. Uma ligação nova leva tudo
// (KAN-227), uma que já existia fica só com as tarefas, e trocar guarda a
// escolha; o calendário chama-se só pela marca. Cada evento leva o mínimo:
// a visita diz «Visita» e o imóvel, com o dia e as horas, e nunca quem visita
// nem o contacto; um planeado diz o que é pelo tipo («Renda a receber», «IMI,
// 2.ª prestação», «Condomínio»…) e o imóvel, no dia em que vence, e nunca o
// valor, os inquilinos nem o nome que lhe deram. Os que se repetem vão um a
// um, de um mês para trás a doze para a frente, até ao fim deles, à venda do
// imóvel, e sem os meses em que um contrato põe o encargo a cargo do
// inquilino. Quem colabora só leva as visitas e os planeados que o cargo vê,
// e nada de um serviço desligado. E a subpágina: um interruptor por cada um,
// só com a ligação ativa, que muda logo e volta atrás se o servidor recusar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { ambiente, conta, pedir, resp, casa, registo, dadoGlobal, cargo, darCargo, desligar } from './lib/api.js';
import {
  ESCOLHAS, lerEscolha, janelaDosPlaneados, eventoDaVisita, tipoDoPlaneado, eventosDoPlaneado, eventosDaConta,
  icsDasTarefas, MAX_POR_PLANEADO,
} from '../worker/src/lib/calendario-ics.js';
import { carregarApp } from './arnes.js';

const JANELA = janelaDosPlaneados('2026-12-07');
// um planeado com o que se troca por cima
const rec = (extra) => Object.assign({ id: 'R1', name: 'Renda Joana Silva', every: 'month', next: '2026-12-08', end: '', muted: false,
  tx: { kind: 'income', amount: 987.65, contractId: 'C1', propertyId: 'P1' } }, extra);
const op = (extra) => Object.assign({ janela: JANELA, onde: 'T2 Lisboa', vendido: '', contratos: [], nImi: 0 }, extra);

/* --------------------------- as peças sozinhas --------------------------- */

describe('a escolha e a janela', () => {
  test('lerEscolha: só os nomes que existem, pela ordem, sem repetidos; vazio vale', () => {
    assert.deepEqual(ESCOLHAS, ['tarefas', 'visitas', 'planeados']);
    assert.deepEqual(lerEscolha('planeados,tarefas,planeados,x'), ['tarefas', 'planeados']);
    assert.deepEqual(lerEscolha(['visitas', 'nada']), ['visitas']);
    assert.deepEqual(lerEscolha(''), []);
    assert.deepEqual(lerEscolha(null), []);
  });

  test('a janela dos planeados: um mês para trás e doze para a frente, sem o dia ficar preso no fim de fevereiro', () => {
    assert.deepEqual(janelaDosPlaneados('2026-12-07'), { de: '2026-11-06', ate: '2027-12-07' });
    assert.deepEqual(janelaDosPlaneados('2026-01-31'), { de: '2025-12-31', ate: '2027-01-31' });
    assert.deepEqual(janelaDosPlaneados('2028-02-29'), { de: '2028-01-29', ate: '2029-02-28' });
  });
});

describe('a visita', () => {
  test('«Visita» e o imóvel, o dia e as horas; nunca quem visita, o contacto nem os comentários', () => {
    const v = { id: 'V1', propertyId: 'P1', nomes: 'Rui Costa', contacto: '912 345 678 · rui@exemplo.pt', date: '2026-12-10',
      start: '18:30', end: '19:15', estado: 'agendada', resultado: '', notas: 'traz o fiador' };
    const e = eventoDaVisita(v, 'P1', 'T2 Lisboa');
    assert.deepEqual(e, { uid: 'visita-P1-V1', dia: '2026-12-10', hora: '18:30', fim: '19:15', resumo: 'Visita · T2 Lisboa' });
    const txt = icsDasTarefas([e], { agora: Date.UTC(2026, 11, 7) });
    assert.match(txt, /DTSTART;TZID=Europe\/Lisbon:20261210T183000\r\nDTEND;TZID=Europe\/Lisbon:20261210T191500/);
    assert.doesNotMatch(txt, /Rui|Costa|912|345|678|rui@|exemplo|fiador/);
  });

  test('só as agendadas com um dia que existe; sem hora é do dia todo; um fim antes do início não conta', () => {
    const base = { id: 'V', date: '2026-12-10', start: '10:00', end: '', estado: 'agendada' };
    for (const estado of ['realizada', 'faltou', 'cancelada']) assert.equal(eventoDaVisita(Object.assign({}, base, { estado }), 'P', 'C'), null, estado);
    assert.equal(eventoDaVisita(Object.assign({}, base, { date: '2026-02-30' }), 'P', 'C'), null);
    assert.equal(eventoDaVisita(Object.assign({}, base, { date: '' }), 'P', 'C'), null);
    assert.ok(eventoDaVisita(Object.assign({}, base, { estado: undefined }), 'P', 'C'), 'sem estado é agendada, como o normVisit');
    assert.equal(eventoDaVisita(Object.assign({}, base, { start: '' }), 'P', 'C').hora, '');
    assert.equal(eventoDaVisita(Object.assign({}, base, { end: '09:00' }), 'P', 'C').fim, '');
    assert.equal(eventoDaVisita(Object.assign({}, base, { start: '25:00' }), 'P', '').resumo, 'Visita');
  });
});

describe('o planeado', () => {
  test('o tipo diz o que é, nunca o nome que lhe deram', () => {
    assert.equal(tipoDoPlaneado(rec()), 'Renda a receber');
    assert.equal(tipoDoPlaneado({ tx: { kind: 'expense', propRec: 'imi', propRecN: 2 } }, 3), 'IMI, 2.ª prestação');
    assert.equal(tipoDoPlaneado({ tx: { kind: 'expense', propRec: 'imi', propRecN: 1 } }, 1), 'IMI');
    assert.equal(tipoDoPlaneado({ tx: { kind: 'expense', propRec: 'condominio' } }), 'Condomínio');
    assert.equal(tipoDoPlaneado({ tx: { kind: 'expense', propRec: 'seguro' } }), 'Seguro');
    assert.equal(tipoDoPlaneado({ tx: { kind: 'loan', loanId: 'L1', label: 'Prestação Casa da Joana' } }), 'Prestação da hipoteca');
    assert.equal(tipoDoPlaneado({ name: 'Pagar ao Sr. Manuel', tx: { kind: 'expense' } }), 'Despesa planeada');
    assert.equal(tipoDoPlaneado({ name: 'Acerto da Ana', tx: { kind: 'income' } }), 'Receita planeada');
    assert.equal(tipoDoPlaneado({}), 'Planeado');
  });

  test('mensal: uma ocorrência por mês na janela, do próximo vencimento em diante, com o dia preso ao fim do mês', () => {
    const ev = eventosDoPlaneado(rec({ next: '2026-12-31' }), op());
    assert.deepEqual(ev.slice(0, 3).map((e) => e.dia), ['2026-12-31', '2027-01-31', '2027-02-28']);
    assert.equal(ev[ev.length - 1].dia, '2027-11-30', 'até ao fim da janela (o 31, ou o último dia do mês, como a app)');
    assert.ok(ev.every((e) => e.hora === '' && e.resumo === 'Renda a receber · T2 Lisboa'));
    assert.equal(new Set(ev.map((e) => e.uid)).size, ev.length, 'um UID por ocorrência');
    assert.equal(ev[0].uid, 'planeado-R1-2026-12-31');
  });

  test('o próximo muito para trás só entra a partir do mês passado; uma vez só dá uma; o fim e a venda cortam', () => {
    assert.equal(eventosDoPlaneado(rec({ next: '2020-01-08' }), op())[0].dia, '2026-11-08');
    assert.deepEqual(eventosDoPlaneado(rec({ every: 'once', next: '2027-03-01' }), op()).map((e) => e.dia), ['2027-03-01']);
    assert.deepEqual(eventosDoPlaneado(rec({ every: 'once', next: '2026-10-01' }), op()), [], 'uma só vez, antes da janela');
    assert.deepEqual(eventosDoPlaneado(rec({ end: '2027-02-15' }), op()).map((e) => e.dia), ['2026-12-08', '2027-01-08', '2027-02-08']);
    assert.deepEqual(eventosDoPlaneado(rec(), op({ vendido: '2027-01-20' })).map((e) => e.dia), ['2026-12-08', '2027-01-08']);
    assert.deepEqual(eventosDoPlaneado(rec({ next: '2027-12-07' }), op()).map((e) => e.dia), ['2027-12-07'], 'o último dia da janela entra');
    assert.deepEqual(eventosDoPlaneado(rec({ next: '2027-12-08' }), op()), []);
  });

  test('os silenciados e os sem próximo vencimento não vão; um semanal fica pelo teto', () => {
    assert.deepEqual(eventosDoPlaneado(rec({ muted: true }), op()), []);
    assert.deepEqual(eventosDoPlaneado(rec({ next: '' }), op()), []);
    assert.deepEqual(eventosDoPlaneado(rec({ next: '2026-13-01' }), op()), []);
    const sem = eventosDoPlaneado(rec({ every: 'week', next: '2026-12-01' }), op());
    assert.ok(sem.length <= MAX_POR_PLANEADO && sem.length >= 52, String(sem.length));
    assert.equal(sem[1].dia, '2026-12-08');
  });

  test('um encargo a cargo do inquilino não se pede nos meses em que o contrato está em vigor', () => {
    const condo = { id: 'R2', every: 'month', next: '2026-12-01', tx: { kind: 'expense', propRec: 'condominio', propertyId: 'P1' } };
    const ct = { id: 'C1', start: '2026-06-01', end: '2027-03-31', active: true, encargosInquilino: ['condominio'] };
    const dias = eventosDoPlaneado(condo, op({ contratos: [ct] })).map((e) => e.dia);
    assert.equal(dias[0], '2027-04-01', 'de dezembro a março paga o inquilino');
    assert.equal(eventosDoPlaneado(condo, op({ contratos: [Object.assign({}, ct, { encargosInquilino: ['imi'] })] }))[0].dia, '2026-12-01', 'outro encargo não suspende');
    assert.equal(eventosDoPlaneado(condo, op({ contratos: [Object.assign({}, ct, { active: false })] }))[0].dia, '2026-12-01', 'terminado não suspende');
  });

  test('a renda leva o quarto do contrato, nunca o nome do contrato nem os inquilinos', () => {
    const ct = { id: 'C1', name: 'Contrato da Joana', roomId: 'Q2', tenantIds: ['I1'] };
    const ev = eventosDoPlaneado(rec(), op({ contratos: [ct], quartos: { Q2: 'Quarto 2' } }));
    assert.equal(ev[0].resumo, 'Renda a receber · T2 Lisboa · Quarto 2');
    assert.doesNotMatch(JSON.stringify(ev), /Joana|Silva|987/);
  });
});

/* ------------------------------ a conta ---------------------------------- */

/* Uma conta com um imóvel, um contrato com inquilino, visitas, planeados da
   casa e um sem imóvel, cheios do que não pode ir para o calendário.
   Recebe: env.
   Devolve: a promessa da conta. */
async function contaCheia(env) {
  const A = await conta(env, 'Ana Proprietária');
  await casa(env, A, 'P1', { name: 'T2 Lisboa', notes: 'a chave está com a vizinha', rooms: [{ id: 'Q2', name: 'Quarto 2' }],
    tarefas: { itens: [{ id: 'K1', nome: 'Pintar a sala', dia: '2026-12-10', notas: 'tinta da loja do Sr. Manuel' }] } });
  await registo(env, 'P1', 'tenant', 'I1', { name: 'Joana Silva', phone: '934 111 222', email: 'joana@exemplo.pt' }, A);
  await registo(env, 'P1', 'contract', 'C1', { name: 'Contrato da Joana', tenantIds: ['I1'], roomId: 'Q2', rent: 987.65, start: '2026-01-01' }, A);
  await registo(env, 'P1', 'visit', 'V1', { propertyId: 'P1', nomes: 'Rui Costa', contacto: '912 345 678', date: '2026-12-11', start: '18:30', end: '19:00', estado: 'agendada', notas: 'traz o fiador' }, A);
  await registo(env, 'P1', 'visit', 'V2', { propertyId: 'P1', nomes: 'Marta Reis', date: '2026-12-12', estado: 'realizada' }, A);
  await registo(env, 'P1', 'rec', 'R1', { name: 'Renda Joana Silva', every: 'month', next: '2026-12-08', auto: true,
    tx: { kind: 'income', amount: 987.65, label: 'Renda Joana Silva', contractId: 'C1', propertyId: 'P1' } }, A);
  await registo(env, 'P1', 'rec', 'R2', { name: 'IMI · T2 Lisboa (1.ª de 2)', every: 'year', next: '2027-05-31', auto: true,
    tx: { kind: 'expense', amount: 246.8, propRec: 'imi', propRecN: 1, propertyId: 'P1' } }, A);
  await registo(env, 'P1', 'rec', 'R3', { name: 'IMI · T2 Lisboa (2.ª de 2)', every: 'year', next: '2027-11-30', auto: true,
    tx: { kind: 'expense', amount: 246.8, propRec: 'imi', propRecN: 2, propertyId: 'P1' } }, A);
  await registo(env, 'P1', 'rec', 'R4', { name: 'Pagar ao Sr. Manuel', every: 'once', next: '2026-12-20',
    tx: { kind: 'expense', amount: 4321.09, propertyId: 'P1', notes: 'obra da cozinha' } }, A);
  await dadoGlobal(env, A, 'rec', 'U1', { name: 'Seguro de vida da Ana', every: 'once', next: '2026-12-15', tx: { kind: 'expense', amount: 55.5 } });
  return A;
}

// o que nunca pode aparecer: nomes, contactos, notas e valores dos dados de cima
const PROIBIDO = /Joana|Silva|Rui|Costa|Marta|Manuel|Ana|934|912|345|678|exemplo|rui@|joana@|fiador|vizinha|cozinha|tinta|987|4321|246|55[.,]5|€/;

describe('eventosDaConta, contra a base a sério', () => {
  test('com as três escolhas: as tarefas, a visita agendada e os planeados, com o mínimo em cada evento', async () => {
    const env = ambiente();
    const A = await contaCheia(env);
    const ev = await eventosDaConta(env, A.id, '2026-12-07', ['tarefas', 'visitas', 'planeados']);
    const ate = (d) => ev.filter((e) => e.dia <= d).map((e) => e.dia + ' ' + e.resumo);
    assert.deepEqual(ate('2026-12-20'), [
      '2026-12-08 Renda a receber · T2 Lisboa · Quarto 2',
      '2026-12-10 Pintar a sala · T2 Lisboa',
      '2026-12-11 Visita · T2 Lisboa',
      '2026-12-15 Despesa planeada',
      '2026-12-20 Despesa planeada · T2 Lisboa',
    ]);
    assert.ok(ev.some((e) => e.resumo === 'IMI, 1.ª prestação · T2 Lisboa' && e.dia === '2027-05-31'));
    assert.ok(ev.some((e) => e.resumo === 'IMI, 2.ª prestação · T2 Lisboa' && e.dia === '2027-11-30'));
    assert.equal(ev.filter((e) => e.resumo.startsWith('Renda')).length, 12, 'a renda, de dezembro a novembro');
    const txt = icsDasTarefas(ev, { agora: Date.UTC(2026, 11, 7) }).replace(/^DTSTAMP:.*\r\n/gm, '');
    assert.doesNotMatch(txt, PROIBIDO);
  });

  test('por omissão, e com só as tarefas, é o que era: nem visitas nem planeados', async () => {
    const env = ambiente();
    const A = await contaCheia(env);
    for (const leva of [undefined, ['tarefas']]) {
      assert.deepEqual((await eventosDaConta(env, A.id, '2026-12-07', leva)).map((e) => e.resumo), ['Pintar a sala · T2 Lisboa']);
    }
    assert.deepEqual(await eventosDaConta(env, A.id, '2026-12-07', []), [], 'nada escolhido, nada no calendário');
    assert.deepEqual((await eventosDaConta(env, A.id, '2026-12-07', ['visitas'])).map((e) => e.uid), ['visita-P1-V1']);
  });

  test('os serviços desligados: sem as Visitas não há visitas; sem os Planeados (ou os Movimentos) não há planeados; sem os Imóveis ficam os planeados sem imóvel', async () => {
    const env = ambiente();
    const A = await contaCheia(env);
    const tudo = ['tarefas', 'visitas', 'planeados'];
    await desligar(env, A, 'visits');
    assert.ok(!(await eventosDaConta(env, A.id, '2026-12-07', tudo)).some((e) => e.uid.startsWith('visita-')));
    await desligar(env, A, 'contracts');
    assert.ok((await eventosDaConta(env, A.id, '2026-12-07', tudo)).some((e) => e.resumo === 'Renda a receber · T2 Lisboa'), 'sem os contratos, sem o quarto');
    await desligar(env, A, 'properties');
    assert.deepEqual((await eventosDaConta(env, A.id, '2026-12-07', tudo)).map((e) => e.uid), ['planeado-U1-2026-12-15']);
    await desligar(env, A, 'transactions');
    assert.deepEqual(await eventosDaConta(env, A.id, '2026-12-07', tudo), [], 'os Planeados precisam dos Movimentos');
  });

  test('quem colabora leva as visitas com visit.view e os planeados com rec.view, e só os da casa onde colabora', async () => {
    const env = ambiente();
    const A = await contaCheia(env);
    const V = await conta(env, 'Vê visitas'), P = await conta(env, 'Vê planeados'), N = await conta(env, 'Nada');
    await cargo(env, A, 'Visitas', ['visit.view'], 'RV');
    await cargo(env, A, 'Planeados', ['rec.view'], 'RP');
    await cargo(env, A, 'Inquilinos', ['tenant.view'], 'RN');
    await darCargo(env, A, V, 'RV', ['P1']);
    await darCargo(env, A, P, 'RP', ['P1']);
    await darCargo(env, A, N, 'RN', ['P1']);
    const tudo = ['tarefas', 'visitas', 'planeados'];
    const uids = async (q) => (await eventosDaConta(env, q.id, '2026-12-07', tudo)).map((e) => e.uid.replace(/-\d{4}-\d{2}-\d{2}$/, ''));
    assert.deepEqual(await uids(V), ['visita-P1-V1']);
    const p = new Set(await uids(P));
    assert.deepEqual([...p].sort(), ['planeado-R1', 'planeado-R2', 'planeado-R3', 'planeado-R4'], 'os da casa, sem o sem imóvel da dona');
    assert.deepEqual(await uids(N), []);
    const rP = await eventosDaConta(env, P.id, '2026-12-07', tudo);
    assert.ok(rP.some((e) => e.resumo === 'Renda a receber · T2 Lisboa'), 'sem contract.view, a renda sem o quarto');
  });
});

/* ------------------------------- a rota ---------------------------------- */

describe('a escolha na rota', () => {
  test('uma ligação nova leva tudo e chama-se pela marca; mudar não troca a ligação, e trocar guarda a escolha (KAN-227)', async () => {
    const env = ambiente();
    const A = await contaCheia(env);
    const criada = await resp(pedir(env, A, '/api/conta/calendario', 'POST', {}));
    assert.deepEqual(criada.leva, ['tarefas', 'visitas', 'planeados'], 'uma ligação nova leva tudo');
    assert.equal((await env.DB.prepare('SELECT leva FROM calendario_ligacoes').first()).leva, 'tarefas,visitas,planeados');
    const caminho = new URL(criada.endereco).pathname;
    const hash = (await env.DB.prepare('SELECT segredo_hash FROM calendario_ligacoes').first()).segredo_hash;
    const ler = async () => (await pedir(env, null, caminho, 'GET', undefined, { 'CF-Connecting-IP': '10.3.0.' + Math.floor(Math.random() * 250) })).text();
    let txt = await ler();
    assert.match(txt, /SUMMARY:Visita · T2 Lisboa/);
    assert.match(txt, /SUMMARY:Renda a receber · T2 Lisboa · Quarto 2/);
    assert.match(txt, /X-WR-CALNAME:Rendorium( DEV)?\r\n/, 'só a marca');

    const mudou = await resp(pedir(env, A, '/api/conta/calendario', 'PUT', { leva: ['tarefas'] }));
    assert.equal(mudou.status, 200);
    assert.deepEqual(mudou.leva, ['tarefas']);
    assert.equal(mudou.endereco, undefined, 'o endereço não sai');
    assert.equal((await env.DB.prepare('SELECT segredo_hash FROM calendario_ligacoes').first()).segredo_hash, hash, 'a mesma ligação');
    txt = await ler();
    assert.doesNotMatch(txt, /Visita|Renda/);
    assert.match(txt, /X-WR-CALNAME:Rendorium( DEV)?\r\n/, 'só com as tarefas, também só a marca (era «· tarefas», e lia-se como um calendário só disso)');
    assert.doesNotMatch(txt, /· tarefas/);
    assert.deepEqual((await resp(pedir(env, A, '/api/conta/calendario'))).leva, ['tarefas']);

    // trocar guarda a escolha, mesmo a de menos do que tudo
    const reduzida = await resp(pedir(env, A, '/api/conta/calendario', 'POST', {}));
    assert.deepEqual(reduzida.leva, ['tarefas'], 'trocar não a devolve a tudo');
    assert.equal((await resp(pedir(env, A, '/api/conta/calendario', 'PUT', { leva: ['planeados', 'visitas', 'tarefas'] }))).leva.length, 3);
    const trocada = await resp(pedir(env, A, '/api/conta/calendario', 'POST', {}));
    assert.deepEqual(trocada.leva, ['tarefas', 'visitas', 'planeados']);
    // e nada escolhido é um calendário vazio que continua a servir
    assert.deepEqual((await resp(pedir(env, A, '/api/conta/calendario', 'PUT', { leva: [] }))).leva, []);
    const r = await pedir(env, null, new URL(trocada.endereco).pathname, 'GET', undefined, { 'CF-Connecting-IP': '10.4.0.1' });
    assert.equal(r.status, 200);
    assert.doesNotMatch(await r.text(), /BEGIN:VEVENT/);
  });

  test('a coluna nasce com as tarefas nas ligações que já lá estavam', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    await env.DB.prepare('INSERT INTO calendario_ligacoes (user_id, segredo_hash, criada_em) VALUES (?, ?, 1)').bind(A.id, 'f'.repeat(64)).run();
    assert.equal((await env.DB.prepare('SELECT leva FROM calendario_ligacoes').first()).leva, 'tarefas');
    assert.deepEqual((await resp(pedir(env, A, '/api/conta/calendario'))).leva, ['tarefas']);
  });

  test('o que não serve: sem ligação 404, uma escolha que não existe 400, sem sessão 401', async () => {
    const env = ambiente();
    const A = await conta(env, 'Ana');
    const sem = await resp(pedir(env, A, '/api/conta/calendario', 'PUT', { leva: ['tarefas'] }));
    assert.equal(sem.status, 404);
    assert.match(sem.error, /Ainda não tens a ligação/);
    await resp(pedir(env, A, '/api/conta/calendario', 'POST', {}));
    for (const corpo of [{ leva: ['contas'] }, { leva: 'tarefas' }, {}, { leva: ['tarefas', 'tarefas', 'visitas', 'planeados'] }, 'não é json']) {
      const r = await resp(pedir(env, A, '/api/conta/calendario', 'PUT', corpo));
      assert.equal(r.status, 400, JSON.stringify(corpo));
    }
    assert.deepEqual((await resp(pedir(env, A, '/api/conta/calendario'))).leva, ['tarefas', 'visitas', 'planeados'], 'ficou como estava');
    assert.equal((await resp(pedir(env, null, '/api/conta/calendario', 'PUT', { leva: [] }))).status, 401);
    assert.deepEqual(await resp(pedir(env, A, '/api/conta/calendario', 'DELETE')), { status: 200, ativa: false, criadaEm: null, lidaEm: null, leva: null });
  });
});

/* ---------------------------- a subpágina -------------------------------- */

/* A app com uma sessão e a ligação no estado dado, e a API fingida.
   Recebe: estado — o que o servidor diz; respostaPut — o que o PUT devolve
   (uma função do corpo), ou um erro para recusar.
   Devolve: {app, pedidos}. */
function app(estado, respostaPut) {
  const a = carregarApp();
  const pedidos = [];
  a.window.CW = { user: { id: 'U1' } };
  a.toast = () => {};
  a.api = (m, p, corpo) => {
    pedidos.push([m, p, corpo]);
    if (m === 'PUT') return respostaPut instanceof Error ? Promise.reject(respostaPut) : Promise.resolve(respostaPut(corpo));
    return Promise.resolve(estado);
  };
  a.calLig = { de: 'U1', estado: Object.assign({}, estado), aPedir: false, falhou: false, ocupado: false };
  return { app: a, pedidos };
}
const espera = () => new Promise((r) => setTimeout(r, 0));

describe('o que vai, na subpágina', () => {
  test('um interruptor por cada um, só com a ligação ativa; a frase de quem a vê segue a escolha', () => {
    const { app: a } = app({ ativa: true, criadaEm: 5, lidaEm: null, leva: ['tarefas'] });
    const h = a.vCalLigacao();
    assert.match(h, /<h3>O que vai para o calendário<\/h3>/);
    for (const id of ['tarefas', 'visitas', 'planeados']) {
      assert.match(h, new RegExp('<label class="check">[^]*?<input type="checkbox" role="switch" id="calLeva_' + id + '"'), id);
    }
    assert.match(h, /id="calLeva_tarefas" checked/);
    assert.doesNotMatch(h, /id="calLeva_visitas" checked/);
    assert.match(h, /Quem tiver a ligação vê as tuas tarefas por cumprir com dia \(o nome da tarefa, o imóvel ou o contrato, o dia e a hora\)\./);
    assert.match(h, /As notas nunca vão\. Os valores e os nomes dos inquilinos ou de quem visita também não\./);
    assert.equal(a.calLigResumo(), 'Ligado: as tarefas seguem para o calendário');
    a.calLig.estado.leva = ['tarefas', 'visitas', 'planeados'];
    assert.match(a.vCalLigacao(), /vê as tuas tarefas por cumprir com dia \([^)]*\), as visitas marcadas \(o imóvel, o dia e a hora\) e os planeados \(/);
    assert.equal(a.calLigResumo(), 'Ligado: as tarefas, as visitas e os planeados seguem para o calendário');
    a.calLig.estado.leva = [];
    assert.match(a.vCalLigacao(), /Por agora a ligação não leva nada\./);
    assert.equal(a.calLigResumo(), 'Ligado, sem nada escolhido para o calendário');
    a.calLig.estado = { ativa: false, criadaEm: null, lidaEm: null, leva: null };
    assert.doesNotMatch(a.vCalLigacao(), /O que vai para o calendário|calLeva_/, 'sem ligação não há escolha');
  });

  test('um serviço desligado não tem interruptor nem entra na frase', () => {
    const { app: a } = app({ ativa: true, criadaEm: 5, lidaEm: null, leva: ['tarefas', 'visitas', 'planeados'] });
    a.definirServicosDesligados(['visits']);
    const h = a.vCalLigacao();
    assert.doesNotMatch(h, /calLeva_visitas|visitas marcadas/);
    assert.match(h, /calLeva_planeados/);
    assert.equal(a.calLigResumo(), 'Ligado: as tarefas e os planeados seguem para o calendário');
  });

  test('ligar um muda logo e pede ao servidor; se ele recusar, volta ao que era', async () => {
    const { app: a, pedidos } = app({ ativa: true, criadaEm: 5, lidaEm: null, leva: ['tarefas'] }, (c) => ({ ativa: true, criadaEm: 5, lidaEm: null, leva: c.leva }));
    // o toque no interruptor deixa-o marcado antes do data-change
    a.document.getElementById('calLeva_planeados').checked = true;
    const p = a.calLigEscolher('planeados');
    assert.deepEqual([...a.calLig.estado.leva], ['tarefas', 'planeados'], 'muda logo');
    await p;
    assert.deepEqual(pedidos.filter((x) => x[0] === 'PUT').map((x) => [x[1], [...x[2].leva]]), [['/api/conta/calendario', ['tarefas', 'planeados']]]);
    assert.deepEqual([...a.calLig.estado.leva], ['tarefas', 'planeados']);
    a.document.getElementById('calLeva_tarefas').checked = false;
    await a.calLigEscolher('tarefas');
    assert.deepEqual([...a.calLig.estado.leva], ['planeados'], 'e desligar');

    const { app: b } = app({ ativa: true, criadaEm: 5, lidaEm: null, leva: ['tarefas'] }, new Error('Mudaste o que a ligação leva muitas vezes seguidas. Espera um pouco.'));
    const avisos = [];
    b.toast = (t) => avisos.push(t);
    b.document.getElementById('calLeva_visitas').checked = true;
    await b.calLigEscolher('visitas');
    await espera();
    assert.deepEqual([...b.calLig.estado.leva], ['tarefas'], 'voltou ao que era');
    assert.deepEqual(avisos, ['Mudaste o que a ligação leva muitas vezes seguidas. Espera um pouco.']);
    assert.equal(b.calLig.ocupado, false);
  });
});
