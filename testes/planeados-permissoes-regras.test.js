// As regras com que o servidor julga os planeados de quem colabora, uma a uma
// (KAN-598): quem muda o valor, quem apaga, que retenção entra, qual de dois
// repetidos fica, até onde vai o contrato, o dia de pagar nos limites do mês e o
// que conta como renda na base. Cada uma pela rota /api/sync, ou pela função
// onde a rota não chega. E, na app, os sítios que deixam de falar de um planeado
// que já acabou.

import { test, describe, mock } from 'node:test';
import assert from 'node:assert/strict';
import { ambiente, conta, casa, registo, cargo, darCargo, sync } from './lib/api.js';
import { carregarApp, carregarBase, carregarTudo } from './arnes.js';
import { arrumarOrigens, podeApagarPlaneado, podeCriarPlaneado, planeadoComOrigem, podeReporPlaneado, planeadoRepetido, planeadoSemRazao, planeadoAceite, fraseRecusa } from '../worker/src/lib/permissoes.js';

const HOJE = '2027-01-05';
// o «hoje» do servidor é o relógio: fica parado, para as datas não dependerem do dia da corrida
mock.timers.enable({ apis: ['Date'], now: Date.parse(HOJE + 'T12:00:00Z') });

/* O planeado da renda do contrato C1, e o da prestação da hipoteca L1.
   Recebe: o (opcional) — campos do planeado; tx (opcional) — do movimento.
   Devolve: o JSON do planeado. */
const renda = (o, tx) => Object.assign({ id: 'R1', auto: true, name: 'Renda', every: 'month', next: '2027-01-01', until: '', end: '' }, o,
  { tx: Object.assign({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 500, propertyId: 'H1', contractId: 'C1' }, tx) });
const prestacao = (o, tx) => Object.assign({ id: 'R2', auto: true, name: 'Prestação', every: 'month', next: '2027-01-08', until: '', end: '' }, o,
  { tx: Object.assign({ kind: 'loan', amount: 300, propertyId: 'H1', loanId: 'L1' }, tx) });

/* Uma casa da Ana com o contrato C1 (sem fim, salvo dito) e a hipoteca L1, e o
   Bruno com um cargo nela.
   Recebe: perms — as permissões dele; o (opcional) — { ct: campos do contrato
   C1, ou null sem ele; casa: campos da ficha; recs: planeados da Ana (a renda,
   por omissão); meus: planeados do Bruno; contratos: outros, id → campos;
   rendas: receitas do C1, cada uma o mês ou os campos dela }.
   Devolve: promessa de { env, ana, bruno }. */
async function montar(perms, o = {}) {
  const env = ambiente();
  const ana = await conta(env, 'Ana', { plano: 'pro' }), bruno = await conta(env, 'Bruno', { plano: 'pro' });
  await casa(env, ana, 'H1', Object.assign({ loans: [{ id: 'L1', outstanding: 50000 }] }, o.casa));
  const ct = { propertyId: 'H1', rent: 500, start: '2026-01-01', end: '', payDay: 1, active: true, autoRec: true };
  if (o.ct !== null) await registo(env, 'H1', 'contract', 'C1', Object.assign({}, ct, o.ct), ana);
  for (const [id, c] of Object.entries(o.contratos || {})) await registo(env, 'H1', 'contract', id, Object.assign({}, ct, c), ana);
  for (const r of o.recs || [renda()]) await registo(env, 'H1', 'rec', r.id, r, ana);
  for (const r of o.meus || []) await registo(env, 'H1', 'rec', r.id, r, bruno);
  for (const [i, x] of (o.rendas || []).entries()) {
    const t = typeof x === 'string' ? { periodo: x } : x;
    await registo(env, 'H1', 'tx', 'T' + i, Object.assign({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', propertyId: 'H1', contractId: 'C1', amount: 500, date: (t.periodo || HOJE.slice(0, 7)) + '-02' }, t), ana);
  }
  await cargo(env, ana, 'Cargo', perms, 'G1');
  await darCargo(env, ana, bruno, 'G1', ['H1']);
  return { env, ana, bruno };
}

/* Um planeado como está na base.
   Recebe: x — o de montar; id. Devolve: promessa dos dados dele. */
const naBase = async (x, id = 'R1') => JSON.parse((await x.env.DB.prepare("SELECT data FROM records WHERE kind = 'rec' AND id = ?").bind(id).first()).data);

/* O Bruno grava um planeado: o que está na base com o que muda.
   Recebe: x; muda — campos do planeado; tx (opcional) — do movimento; id.
   Devolve: promessa do resultado do /api/sync. */
async function manda(x, muda, tx, id = 'R1') {
  const era = await naBase(x, id);
  const data = Object.assign({}, era, muda, { tx: Object.assign({}, era.tx, tx) });
  return (await sync(x.env, x.bruno, [{ op: 'put', scope: 'record', houseId: 'H1', kind: 'rec', id, data }]))[0];
}

/* O mesmo, quando a escrita passa: o que ficou.
   Recebe: como manda. Devolve: promessa do planeado na base. */
async function grava(x, muda, tx, id = 'R1') {
  const r = await manda(x, muda, tx, id);
  assert.equal(r.ok, true, r.error);
  return naBase(x, id);
}

/* O Bruno pede para apagar um planeado.
   Recebe: x; id. Devolve: promessa de true quando sai, false com um 403. */
async function apaga(x, id = 'R1') {
  const r = (await sync(x.env, x.bruno, [{ op: 'del', scope: 'record', houseId: 'H1', kind: 'rec', id }]))[0];
  if (!r.ok) assert.equal(r.status, 403, r.error);
  return !!r.ok;
}

/* Um planeado que não é de quem pede só sai, sem ver de onde vem, quando pela
   base já não tem razão de ser.
   Recebe: o — o de montar; id (opcional). Devolve: promessa de true ou false. */
const sobra = async (o, id) => apaga(await montar(['rec.add'], o), id);

describe('KAN-598: o valor da prestação planeada', () => {
  const PRECISA = ['loan.view', 'house.edit', 'tx.view'];
  test('muda com «Ver hipotecas», «Editar a ficha» e «Ver movimentos» juntas, e fica quando falta uma', async () => {
    for (const falta of [null, 'house.edit', 'tx.view']) {
      const x = await montar(['rec.add', ...PRECISA.filter((p) => p !== falta)], { recs: [prestacao()] });
      assert.equal((await grava(x, {}, { amount: 350 }, 'R2')).tx.amount, falta ? 300 : 350, 'sem ' + falta);
    }
    // num cargo, o «Editar a ficha» traz sempre o «Ver hipotecas»: sem ele só pela função
    const b = arrumarOrigens([], ['H1']).get('H1'), pede = prestacao({}, { amount: 350 });
    assert.equal(planeadoAceite(prestacao(), pede, prestacao(), b, {}, ['house.edit', 'tx.view']).tx.amount, 300);
  });
  test('um pedido que fala de outra hipoteca, ou que a põe a zero, não muda o valor', async () => {
    const x = await montar(['rec.add', ...PRECISA], { recs: [prestacao()], casa: { loans: [{ id: 'L1', outstanding: 5 }, { id: 'L2', outstanding: 5 }] } });
    for (const tx of [{ loanId: 'L2', amount: 350 }, { amount: 0 }]) {
      assert.deepEqual([(await grava(x, {}, tx, 'R2')).tx.amount, (await naBase(x, 'R2')).tx.loanId], [300, 'L1'], JSON.stringify(tx));
    }
  });
});

describe('KAN-598: apagar um planeado pelo que o cargo mostra', () => {
  test('o da prestação não pede «Ver movimentos», e o de uma renda pede', async () => {
    const VE = ['rec.add', 'loan.view', 'contract.view'], meus = [renda(), prestacao()];
    const x = await montar(VE, { recs: [], meus });
    assert.equal(await apaga(x, 'R2'), true);
    assert.equal(await apaga(x, 'R1'), false);
    assert.equal(await apaga(await montar([...VE, 'tx.view'], { recs: [], meus }), 'R1'), true);
  });
  test('um planeado sem a hipoteca ou o contrato ditos não sai a quem não os vê', async () => {
    assert.equal(await sobra({ recs: [prestacao({}, { loanId: undefined })] }, 'R2'), false);
    assert.equal(await sobra({ recs: [renda({}, { contractId: undefined })] }), false);
  });
  test('com hipoteca é prestação, com contrato é renda, e só sem os dois é o tipo que decide', () => {
    const HIPOTECA = ['loan.view'], CONTRATO = ['contract.view', 'tx.view'];
    for (const [tx, ve, naoVe] of [
      [{ kind: 'expense', loanId: 'L1' }, HIPOTECA, CONTRATO],
      [{ kind: 'loan', loanId: 'L1', contractId: 'C1' }, HIPOTECA, CONTRATO],
      [{ kind: 'loan', contractId: 'C1' }, CONTRATO, HIPOTECA],
      [{ kind: 'loan' }, HIPOTECA, CONTRATO],
      [{ kind: 'income' }, CONTRATO, HIPOTECA],
    ]) {
      const rec = { auto: true, tx };
      assert.deepEqual([podeApagarPlaneado(rec, ve), podeApagarPlaneado(rec, naoVe)], [true, false], JSON.stringify(tx));
    }
  });
  test('sem um movimento legível não há origem que o cargo esconda', () => {
    assert.equal(podeApagarPlaneado({ auto: true, tx: 'ilegível' }, []), true);
  });
  test('uma hipoteca e um contrato com o mesmo id são origens diferentes', () => {
    const ct = { auto: true, next: '2027-01-01', tx: { kind: 'income', contractId: 'X' } }, hip = { auto: true, next: '2027-02-01', tx: { kind: 'loan', loanId: 'X' } };
    const b = arrumarOrigens([{ tipo: 'rec', house_id: 'H1', id: 'R9', data: JSON.stringify(hip) }, { tipo: 'contract', house_id: 'H1', id: 'X', data: '{"rent":500,"end":""}' }], ['H1']).get('H1');
    assert.equal(podeCriarPlaneado(ct, hip, []), false);
    assert.equal(planeadoRepetido(null, ct, 'R1', b), false, 'o da hipoteca não ocupa o lugar do contrato');
    assert.equal(planeadoRepetido(ct, hip, 'R1', b), true, 'e mudar para a hipoteca já é outra origem');
    assert.equal(planeadoSemRazao(ct, 'R1', b, {}, HOJE), false);
    // o pedido traz o valor da renda do contrato X, mas fala da hipoteca X
    const com = (r, amount) => Object.assign({}, r, { tx: Object.assign({}, r.tx, { amount }) });
    assert.equal(planeadoAceite(com(ct, 100), com(hip, 500), com(ct, 100), b, {}, []).tx.amount, 100, 'o pedido de uma não muda o da outra');
  });
  test('cada recusa tem a sua frase', () => {
    const motivos = ['add', 'proprio', 'origem', 'repetido', 'anexo', 'casa', 'kind', 'acesso'];
    assert.equal(new Set(motivos.map((m) => fraseRecusa(m, 'rec'))).size, motivos.length);
  });
});

describe('KAN-598: o valor e a retenção da renda', () => {
  const VE = ['rec.add'];
  test('uma retenção não entra num planeado que não a tinha, nem num que a tinha a zero', async () => {
    for (const tinha of [undefined, 0]) {
      const x = await montar(VE, { recs: [renda({}, { retencao: tinha })] });
      const r = await grava(x, {}, { amount: 375, retencao: 125 });
      assert.deepEqual([r.tx.amount, r.tx.retencao], [500, tinha]);
    }
  });
  test('num que já a tinha entra, quando com o valor dá a renda do contrato', async () => {
    const x = await montar(VE, { ct: { rent: 600 }, recs: [renda({}, { amount: 375, retencao: 125 })] });
    let r = await grava(x, {}, { amount: 440, retencao: 150 });
    assert.deepEqual([r.tx.amount, r.tx.retencao], [375, 125], 'não soma a renda');
    r = await grava(x, {}, { amount: 450, retencao: 150 });
    assert.deepEqual([r.tx.amount, r.tx.retencao], [450, 150]);
  });
  test('quando deixa de se reter fica a zero, e quem nunca a teve não ganha o campo', async () => {
    const x = await montar(VE, { recs: [renda({}, { amount: 375, retencao: 125 })] });
    const r = await grava(x, {}, { amount: 500, retencao: 0 });
    assert.deepEqual([r.tx.amount, r.tx.retencao], [500, 0]);
    const y = await montar(VE, { ct: { rent: 550 } });
    const s = await grava(y, {}, { amount: 550 });
    assert.deepEqual([s.tx.amount, 'retencao' in s.tx], [550, false]);
  });
  test('um valor que não é a renda do contrato não entra, e um contrato sem renda não a põe a zero', async () => {
    for (const [rent, amount] of [[500, 450], [0, 0]]) {
      const x = await montar(VE, { ct: { rent } });
      assert.equal((await grava(x, {}, { amount })).tx.amount, 500, 'renda ' + rent);
    }
  });
  test('um pedido que fala de outro contrato não leva nem o valor nem o fim', async () => {
    const x = await montar(VE, { ct: { rent: 550, end: '2027-12-31' }, contratos: { C2: {} } });
    const r = await grava(x, { end: '2027-12-31' }, { contractId: 'C2', amount: 550 });
    assert.deepEqual([r.tx.contractId, r.tx.amount, r.end], ['C1', 500, '']);
  });
  test('confirmar continua a passar sem o contrato na base, e com um pedido que só leva a data', async () => {
    assert.equal((await grava(await montar(VE, { ct: null }), { next: '2027-02-01' })).next, '2027-02-01');
    const x = await montar(VE);
    const [r] = await sync(x.env, x.bruno, [{ op: 'put', scope: 'record', houseId: 'H1', kind: 'rec', id: 'R1', data: { id: 'R1', next: '2027-02-01' } }]);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual([(await naBase(x)).next, (await naBase(x)).tx.amount], ['2027-02-01', 500]);
  });
});

describe('KAN-598: de dois planeados da mesma origem, e de quem é cada um', () => {
  const dois = (a, b) => ({ recs: [renda(a), renda(Object.assign({ id: 'R3' }, b))] });
  test('o que fica atrás sai, e o que vai à frente fica', async () => {
    const o = dois({ next: '2027-01-01' }, { next: '2027-02-01' });
    assert.equal(await sobra(o, 'R3'), false);
    assert.equal(await sobra(o, 'R1'), true);
  });
  test('com o mesmo dia o repetido sai, e um sem data nunca vai à frente de um com ela', async () => {
    assert.equal(await sobra(dois({}, {}), 'R1'), true);
    const o = dois({}, { next: undefined });
    assert.equal(await sobra(o, 'R1'), false);
    assert.equal(await sobra(o, 'R3'), true);
  });
  test('o de outro contrato e um feito à mão não contam como repetidos', async () => {
    const o = { contratos: { C2: {} }, recs: [renda(), renda({ id: 'M1', auto: false, next: '2027-03-01' }), renda({ id: 'R3', next: '2027-02-01' }, { contractId: 'C2' })] };
    assert.equal(await sobra(o, 'R1'), false);
    const x = await montar(['rec.add', 'contract.view'], { contratos: { C2: {} }, recs: [renda(), renda({ id: 'M1', auto: false })] });
    const novo = renda({ id: 'R3' }, { contractId: 'C2' });
    const [r] = await sync(x.env, x.bruno, [{ op: 'put', scope: 'record', houseId: 'H1', kind: 'rec', id: 'R3', data: novo }]);
    assert.equal(r.ok, true, r.error);
  });
  test('o seu não muda para um contrato que já tem planeado, e um dos repetidos ainda se confirma', async () => {
    const x = await montar(['rec.add', 'contract.view'], { contratos: { C2: {} }, meus: [renda({ id: 'R3' }, { contractId: 'C2' })] });
    const r = await manda(x, {}, { contractId: 'C1' }, 'R3');
    assert.deepEqual([r.status, r.error], [403, fraseRecusa('repetido')]);
    const y = await montar(['rec.add'], dois({}, {}));
    assert.equal((await grava(y, { next: '2027-02-01' })).next, '2027-02-01');
  });
  test('quem não vê os contratos confirma o seu, e não o passa para outro contrato', async () => {
    const x = await montar(['rec.add'], { contratos: { C2: {} }, recs: [], meus: [renda()] });
    assert.equal((await grava(x, { next: '2027-02-01' })).next, '2027-02-01');
    const r = await manda(x, {}, { contractId: 'C2' });
    assert.deepEqual([r.status, r.error], [403, fraseRecusa('origem')]);
  });
  test('um planeado só passa a vir de uma origem que a casa tenha, e o que já vinha dela grava-se sem ela', () => {
    const b = arrumarOrigens([{ tipo: 'contract', house_id: 'H1', id: 'C1', data: '{"rent":500}' }], ['H1']).get('H1');
    const de = (id) => renda({}, { contractId: id }), pode = (antes, dados) => planeadoComOrigem(antes, dados, b, {});
    assert.equal(pode(null, de('C1')), true);
    assert.equal(pode(de('C9'), de('C9')), true, 'já vinha dele');
    assert.equal(pode(null, de('C9')), false);
    assert.equal(pode(null, prestacao()), false, 'nem de uma hipoteca, numa casa sem nenhuma');
    assert.equal(pode(de('C1'), de('C9')), false, 'outro contrato');
    assert.equal(pode(prestacao({}, { loanId: 'C9' }), de('C9')), false, 'a hipoteca com o mesmo id não é o contrato');
  });
  test('a hipoteca que conta é a do planeado, e não a primeira da ficha', async () => {
    const caso = (loans) => sobra({ casa: { loans }, recs: [prestacao()] }, 'R2');
    assert.equal(await caso([null, { id: 'L0', outstanding: 10 }, { id: 'L1', outstanding: 0 }]), true, 'a dela está paga');
    assert.equal(await caso([{ id: 'L0', outstanding: 0 }, { id: 'L1', outstanding: 10 }]), false, 'a dela está por pagar');
    assert.equal(await caso([{ id: 'L0', outstanding: 10 }]), true, 'a dela já não existe');
  });
});

describe('KAN-598: repor o planeado que saiu (o «Anular»)', () => {
  // o C2 e a hipoteca «C1» existem: recusa-se o apagado por ser de outra origem, e não por ela faltar
  const FICHA = { loans: [{ id: 'L1', outstanding: 10 }, { id: 'C1', outstanding: 10 }] };

  /* Se o planeado apagado R1 pode voltar, numa casa com os contratos C1 e C2.
     Recebe: morto — o que está apagado; dados — o que chega; o (opcional) —
     { ct: campos do contrato, recs: outros planeados vivos, pagas: meses com
     renda }. Devolve: true ou false. */
  function repor(morto, dados, o = {}) {
    const ct = JSON.stringify(Object.assign({ rent: 500, start: '2026-01-01', payDay: 1 }, o.ct));
    const linhas = ['C1', 'C2'].map((id) => ({ tipo: 'contract', house_id: 'H1', id, data: ct }))
      .concat((o.recs || []).map((r, i) => ({ tipo: 'rec', house_id: 'H1', id: 'V' + i, data: JSON.stringify(r) })),
        (o.pagas || []).map((mes) => ({ tipo: 'tx', house_id: 'H1', id: 'C1', data: JSON.stringify({ mes, category: 'Rendas' }) })));
    return podeReporPlaneado(morto, dados, 'R1', arrumarOrigens(linhas, ['H1']).get('H1'), FICHA, HOJE, ['contract.view', 'loan.view']);
  }

  test('só volta o automático da mesma origem, com ela dita', () => {
    assert.equal(repor(renda(), renda()), true);
    const semDita = renda({}, { contractId: undefined });
    for (const [que, morto, dados] of [
      ['nada apagado', null, renda()],
      ['o de outro contrato', renda({}, { contractId: 'C2' }), renda()],
      ['o de uma hipoteca com o mesmo id', prestacao({}, { loanId: 'C1' }), renda()],
      ['um feito à mão', renda(), renda({ auto: false })],
      ['sem o contrato dito', semDita, semDita],
    ]) assert.equal(repor(morto, dados), false, que);
  });
  test('uma prestação trocada por uma feita à mão não volta, e os outros feitos à mão não a prendem', () => {
    const mao = (tx) => ({ auto: false, next: '2027-02-01', tx });
    assert.equal(repor(prestacao(), prestacao(), { recs: [mao({ kind: 'loan', loanId: 'L1' })] }), false);
    assert.equal(repor(prestacao(), prestacao(), { recs: [mao({ kind: 'expense' }), mao(undefined)] }), true);
    assert.equal(repor(renda(), renda(), { recs: [mao({ kind: 'loan', loanId: 'C1' })] }), true, 'o id da hipoteca não é o do contrato');
  });
  test('julga-se pela data com que volta, e não pela que tinha quando saiu', () => {
    const o = { ct: { end: '2027-01-20' }, pagas: ['2027-01'] };
    const antes = renda({ next: '2027-01-01' }), depois = renda({ next: '2027-02-01' });
    assert.equal(repor(depois, antes, o), true);
    assert.equal(repor(antes, depois, o), false);
  });
});

describe('KAN-598: até onde vai o contrato', () => {
  const cessou = (data) => ({ fisco: { cessacao: { data } } });
  test('uma renovação registada leva o fim mais longe, e conta a que vai mais tarde', async () => {
    const com = (...fins) => sobra({ ct: { end: '2026-06-30', fisco: { renovacoes: fins.map((fim) => ({ fim })) } } });
    assert.equal(await com('2027-06-30', '2026-09-30'), false);
    assert.equal(await com('2026-09-30'), true);
    assert.equal(await com(), true);
  });
  test('no próprio dia do fim, ou da cessação, o planeado ainda não sai', async () => {
    assert.equal(await sobra({ ct: { end: HOJE } }), false);
    assert.equal(await sobra({ ct: cessou(HOJE) }), false);
    assert.equal(await sobra({ ct: { end: '2027-01-04' } }), true);
    assert.equal(await sobra({ ct: cessou('2027-01-04') }), true);
  });
  test('a cessação escrita manda, mesmo com rendas depois do termo', async () => {
    const o = { ct: Object.assign({ end: '2026-06-30' }, cessou('2027-03-31')), recs: [renda({ next: '2027-04-01' })], rendas: ['2026-07', '2027-03'] };
    assert.equal(await sobra(o), true);
    assert.equal(await sobra({ ct: o.ct }), false, 'e leva o fim para lá do termo escrito');
  });
  test('uma data de cessação ilegível não termina o contrato, nem lhe tapa o fim escrito', async () => {
    assert.equal(await sobra({ ct: cessou('2026-01-01 (anulada)') }), false);
    assert.equal(await sobra({ ct: Object.assign({ end: '2026-06-30' }, cessou('de 2026-01-01')) }), true);
  });
  test('o fim só se apaga num contrato sem termo ou que continua: não num terminado, nem num que cessou', async () => {
    const casos = [[{ active: false }, {}, '2026-06-30'], [cessou('2026-06-30'), {}, '2026-06-30'], [{ end: '' }, {}, ''], [{}, {}, ''], [{}, { parcial: true }, '']];
    for (const [ct, paga, fica] of casos) {
      const x = await montar(['rec.add'], { ct: Object.assign({ end: '2026-06-30' }, ct), recs: [renda({ end: '2026-06-30' })], rendas: [Object.assign({ periodo: '2026-08' }, paga)] });
      assert.equal((await grava(x, { end: '' })).end, fica, JSON.stringify([ct, paga]));
    }
  });
  test('a data da cessação entra como fim do planeado', async () => {
    const x = await montar(['rec.add'], { ct: cessou('2027-03-31') });
    assert.equal((await grava(x, { end: '2027-03-31' })).end, '2027-03-31');
  });
  test('a próxima data no próprio dia do fim ainda não passou dele', async () => {
    const o = (next) => ({ ct: { end: '2027-01-20', payDay: 20 }, recs: [renda({ next })], rendas: ['2027-01'] });
    assert.equal(await sobra(o('2027-01-20')), false);
    assert.equal(await sobra(o('2027-02-20')), true);
  });
  test('a renda do mês do fim só se deve quando o dia de pagar ainda lá cabe', async () => {
    const o = (paga) => ({ ct: { end: '2027-01-20', payDay: 25 }, recs: [renda({ next: '2027-01-25' })], rendas: [paga] });
    assert.equal(await sobra(o('2026-12')), true, 'a última era a de dezembro');
    assert.equal(await sobra(o('2027-01')), false);
  });
  test('a renda do primeiro mês do contrato ainda se deve', async () => {
    assert.equal(await sobra({ ct: { start: '2027-01-01', end: '2027-01-20' }, recs: [renda({ next: '2027-02-01' })] }), false);
  });
});

describe('KAN-598: até onde recua a próxima renda', () => {
  test('sem «Ver movimentos» não passa por cima de um mês com renda, e com ela passa', async () => {
    for (const [perms, rendas, para, fica] of [
      [['rec.add'], ['2026-10', '2027-01', '2027-03'], '2026-12-01', '2026-12-01'],
      [['rec.add'], ['2026-11'], '2026-10-01', '2027-01-01'],
      [['rec.add', 'tx.view'], ['2026-11'], '2026-10-01', '2026-10-01'],
    ]) {
      const x = await montar(perms, { rendas });
      assert.equal((await grava(x, { next: para })).next, fica, perms + ' ' + rendas);
    }
  });
  test('mudar o dia dentro do mês, ou andar para a frente, não é recuar', async () => {
    const x = await montar(['rec.add'], { recs: [renda({ next: '2027-01-08' })], rendas: ['2027-01', '2027-02'] });
    assert.equal((await grava(x, { next: '2027-01-01' })).next, '2027-01-01');
    assert.equal((await grava(x, { next: '2027-02-01' })).next, '2027-02-01');
  });
  test('um recuo que não passa devolve a data e o «até» de antes', async () => {
    for (const until of ['2027-01-08', '']) {
      const x = await montar(['rec.add'], { recs: [renda({ until })], rendas: ['2026-11'] });
      const r = await grava(x, { next: '2026-11-01', until: '2026-11-08' });
      assert.deepEqual([r.next, r.until], ['2027-01-01', until]);
    }
  });
});

describe('KAN-598: o dia de pagar nos limites do mês', () => {
  /* O planeado pede fevereiro; o Bruno recua-o para dezembro.
     Recebe: o — o de montar. Devolve: promessa de true quando dezembro passa. */
  async function dezembro(o) {
    const x = await montar(['rec.add', 'tx.view'], Object.assign({ recs: [renda({ next: '2027-02-01' })] }, o));
    return (await grava(x, { next: '2026-12-01' })).next === '2026-12-01';
  }
  test('o mês em que o contrato começa só conta enquanto a janela de pagamento não fechou', async () => {
    const janela = (payDay, payDayTo) => dezembro({ ct: { start: '2026-12-10', payDay, payDayTo } });
    assert.equal(await janela(1, 15), true, 'de 1 a 15');
    assert.equal(await janela(1), false, 'só a 1');
    assert.equal(await janela(20, 5), true, 'um «até» antes do «de» não encurta a janela');
  });
  test('o mês da compra da casa só conta quando o dia de pagar ainda não passou', async () => {
    const compra = (payDay, payDayTo) => dezembro({ casa: { purchaseDate: '2026-12-15' }, ct: { payDay, payDayTo } });
    assert.equal(await compra(1), false);
    assert.equal(await compra(1, 28), false, 'conta o primeiro dia da janela, e não o último');
    assert.equal(await compra(15), true, 'no próprio dia da compra');
    assert.equal(await compra(20), true);
  });
  test('o dia 29, 30 ou 31 prende-se ao último dia do mês, também em fevereiro', async () => {
    for (const [end, payDay, next, ultima] of [
      ['2027-04-30', 31, '2027-05-31', '2027-04'],
      ['2027-02-28', 30, '2027-03-30', '2027-02'],
      ['2027-02-28', 29, '2027-03-29', '2027-02'],
      ['2028-02-28', 29, '2028-03-29', '2028-01'],
      ['2028-02-29', 31, '2028-03-31', '2028-02'],
      ['2027-01-30', 31, '2027-01-31', '2026-12'],
      ['2027-01-20', 5, '2027-02-05', '2027-01'],
    ]) {
      assert.equal(await sobra({ ct: { end, payDay }, recs: [renda({ next })], rendas: [ultima] }), true, end + ' dia ' + payDay);
    }
  });
  test('o «a partir de» do planeado conta o mês, e não o dia', async () => {
    assert.equal(await dezembro({ recs: [renda({ next: '2027-01-01', desde: '2026-12-15' })] }), true);
    assert.equal(await dezembro({ recs: [renda({ next: '2027-02-01', desde: '2027-01-15' })] }), false);
  });
  test('os meses de renda paga adiantada não se voltam a pedir', async () => {
    const adiantada = (start, advance) => dezembro({ ct: { start, advance } });
    assert.equal(await adiantada('2026-11-01', 2), false);
    assert.equal(await adiantada('2026-11-01', 1), true);
    assert.equal(await adiantada('2026-11-20', 1), true, 'com uma adiantada, o dia do início já não conta');
  });
  test('um contrato sem data de início não prende a próxima renda', async () => {
    assert.equal(await dezembro({ ct: { start: '' } }), true);
  });
});

describe('KAN-598: o que conta como renda na base', () => {
  const marca = (category, sub, id, x) => Object.assign({ category, sub, catIrs: { cat: category, sub, id } }, x);
  const CASOS = {
    sim: [
      { category: 'Rendas', sub: 'Renda mensal' },
      { category: ' Rendas ', sub: 'Renda mensal' },
      { category: undefined, sub: undefined },
      marca('Arrendamentos', 'Mensal', 'rendas/renda-mensal'),
      marca('Arrendamentos', 'Mensal', 'rendas'),
      marca('Arrendamentos', '', 'rendas/renda-mensal', { sub: undefined }),
    ],
    talvez: [
      { category: 'Arrendamentos', sub: 'Mensal' },
      marca('Arrendamentos', 'Mensal', ''),
      // a categoria ou a subcategoria mudaram de nome depois da marca: ela já não vale
      marca('Arrendamentos', 'Mensal', 'rendas/renda-mensal', { category: 'Outras' }),
      marca('Arrendamentos', 'Mensal', 'rendas/renda-mensal', { sub: 'Outra' }),
    ],
    nao: [
      { category: 'Rendas', sub: 'Caução' },
      { category: ' Rendas ', sub: ' Caução ' },
      marca('Arrendamentos', 'Garantia', 'rendas/caucao'),
      marca('Arrendamentos', 'Juros', 'outras/juros'),
      marca('Arrendamentos', 'Mensal', 'outras-rendas'),
    ],
  };
  // «sim» fecha o último mês; «talvez» só diz que o contrato continua; «não» nem isso
  const fecha = (paga) => sobra({ ct: { end: '2027-01-20' }, recs: [renda({ next: '2027-02-01' })], rendas: [Object.assign({ periodo: '2027-01' }, paga)] });
  const acabou = (paga) => sobra({ ct: { end: '2026-06-30' }, rendas: [Object.assign({ periodo: '2026-08' }, paga)] });
  for (const [que, casos] of Object.entries(CASOS)) {
    test('pela categoria, pela subcategoria e pela marca do IRS: ' + que, async () => {
      for (const paga of casos) {
        assert.deepEqual([await fecha(paga), await acabou(paga)], [que === 'sim', que === 'nao'], JSON.stringify(paga));
      }
    });
  }
  test('todos os meses com renda ficam, venham por que ordem vierem', () => {
    const tx = (mes, x) => ({ tipo: 'tx', house_id: 'H1', id: 'C1', data: JSON.stringify(Object.assign({ mes, category: 'Rendas' }, x)) });
    const b = arrumarOrigens([tx('2027-01'), tx('2026-12'), tx('2026-11', { category: 'Outra' }), tx('2026-10', { category: 'Outra' })], ['H1']).get('H1');
    assert.deepEqual([...b.pagos.get('C1')], ['2027-01', '2026-12']);
    assert.deepEqual([...b.talvez.get('C1')], ['2026-11', '2026-10']);
  });
  test('uma linha ilegível, ou de uma casa que não se pediu, fica de fora sem rebentar', () => {
    const linha = (data, house_id = 'H1', tipo = 'contract') => ({ tipo, house_id, id: 'C' + data, data });
    const b = arrumarOrigens([linha('{'), linha('null'), linha('5'), linha('null', 'H1', 'tx'), linha('{}', 'H9'), linha('{"mes":"2027-01"}', 'H9', 'tx')], ['H1']);
    assert.deepEqual([...b.keys()], ['H1']);
    assert.deepEqual([b.get('H1').contratos.size, b.get('H1').pagos.size], [0, 0]);
  });
});

describe('KAN-598: na app, um planeado que já acabou deixa de se pedir', () => {
  const ACABADO = { next: '2027-01-01', end: '2026-12-31' };

  /* A app com a casa, o contrato C1 e o planeado dado.
     Recebe: r — o planeado, ou null sem ele. Devolve: a app. */
  function comPlaneado(r) {
    const app = carregarApp({ hoje: HOJE });
    app.db.properties = [app.normProp({ id: 'H1', name: 'Casa' })];
    app.db.contracts = [app.normContract({ id: 'C1', propertyId: 'H1', rent: 500, start: '2026-01-01', payDay: 1, active: true })];
    app.db.recurring = r ? [r] : [];
    return app;
  }

  /* Os lembretes que a app entrega ao telemóvel.
     Recebe: app; planeados. Devolve: os ids dos planeados lembrados. */
  function lembrados(app, planeados) {
    let lista = [];
    app.db.recurring = planeados;
    app.setTimeout = (f) => { f(); return 1; };
    app.clearTimeout = () => {};
    app.window.Android = { scheduleReminders: (j) => { lista = JSON.parse(j); } };
    app.scheduleReminders();
    return [...new Set(lista.map((x) => x.id.split('_')[1]))];
  }

  test('o telemóvel não lembra um planeado acabado, silenciado ou sem data', () => {
    const r = (id, o) => renda(Object.assign({ id, next: '2099-01-01' }, o));
    const app = comPlaneado(null);
    assert.deepEqual(lembrados(app, [r('vivo'), r('acabado', { end: '2098-12-31' }), r('calado', { muted: true }), r('semdata', { next: '' })]), ['vivo']);
  });
  test('sem os Planeados carregados, os lembretes saem na mesma', () => {
    assert.deepEqual(lembrados(carregarBase({ hoje: HOJE }), [renda({ next: '2099-01-01' })]), ['R1']);
  });
  test('a renda nova só sugere o mês de um planeado vivo e com uma data inteira', () => {
    /* O mês sugerido para uma renda registada hoje.
       Recebe: r — o planeado; pagas (opcional) — as datas de rendas já registadas.
       Devolve: 'AAAA-MM', ou ''. */
    const sugere = (r, pagas = []) => {
      const app = comPlaneado(r);
      app.db.transactions = pagas.map((date, i) => app.normTx({ id: 'T' + i, kind: 'income', category: 'Rendas', propertyId: 'H1', contractId: 'C1', amount: 500, date }));
      app.tForm = app.normTx({ kind: 'income', propertyId: 'H1', contractId: 'C1', date: HOJE });
      app.tForm._edit = false;
      app.txSugereMesDaRenda();
      return app.tForm.periodo;
    };
    assert.equal(sugere(renda()), '2027-01');
    assert.equal(sugere(null), '');
    assert.equal(sugere(renda(ACABADO)), '');
    assert.equal(sugere(renda({ muted: true })), '');
    assert.equal(sugere(renda({ next: '' })), '');
    assert.equal(sugere(renda({ next: '2027-01-01 ?' })), '');
    assert.equal(sugere(renda({ next: 'a 2027-01-01' }), [HOJE]), '');
  });
  test('a ficha da pessoa não diz nada da renda de um planeado acabado, silenciado ou sem data', () => {
    const estado = (r) => { const app = comPlaneado(r); return (app.pesRenda(app.db.contracts[0]) || {}).txt || ''; };
    assert.equal(estado(renda()), 'Renda em atraso');
    assert.equal(estado(renda({ next: '2027-02-01' })), 'Renda em dia');
    for (const r of [null, renda(ACABADO), renda({ muted: true }), renda({ next: '' })]) assert.equal(estado(r), '', JSON.stringify(r));
  });
  test('o cargo só está por saber no imóvel de outra pessoa, e enquanto não chega', () => {
    const app = carregarTudo({ hoje: HOJE });
    app.db.properties = [app.normProp({ id: 'H1', name: 'Minha' }), Object.assign(app.normProp({ id: 'H2', name: 'Dela' }), { _cargo: 'G1' })];
    app.CW.cargos = undefined;
    assert.equal(app.recCargoPorSaber('H1'), false);
    assert.equal(app.recCargoPorSaber('H2'), true);
    app.CW.cargos = { H2: { perms: [] } };
    assert.equal(app.recCargoPorSaber('H2'), false);
  });
});
