// Ao mudar as quotas de um imóvel, escolhe-se o que acontece aos movimentos
// antigos divididos por quotas: ficam com as antigas (por omissão) ou passam
// às novas. A contagem, as duas escolhas nos saldos ao cêntimo, a pergunta no
// formulário e nas partilhas, e a proposta de ponta a ponta no servidor.
//
// E o nome do cartão e da dobra da ficha do imóvel com os dados da caderneta,
// do registo predial, da licença e do certificado energético.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

if (!globalThis.crypto) globalThis.crypto = webcrypto;

import { carregarTudo, limpar, repor, igual, elementos } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';
import { ambiente, conta, pedir, resp, estado, casa, comproprietario, registo, sync } from './lib/api.js';
import { quotasComHistorico } from '../worker/src/lib/acesso.js';

const HOJE = '2026-12-31';
const app = carregarTudo({ hoje: HOJE });
afterEach(() => repor(app));

/* o texto que se lê num HTML: sem etiquetas, com os espaços normais */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

describe('KAN-579: os «dados registais» chamam-se «Dados oficiais»', () => {
  test('no cartão da ficha, na dobra do formulário, na dica da freguesia e na permissão do cargo', () => {
    limpar(app);
    app.db.properties = [app.normProp({ id: 'P1', name: 'T1 Graça', use: 'investimento', registry: '15937', freguesiaCodigo: '110623', licence: 'Alvará n.º 26/2013' })];
    const p = app.prop('P1');
    const cartao = lido(app.imvRegistais(p, true));
    assert.match(cartao, /^Dados oficiais /);
    assert.match(cartao, /descrição predial n\.º 15937/, 'o que lá está não mudou');
    app.pForm = app.normProp(JSON.parse(JSON.stringify(p)));
    const form = app.propBody(), dobra = form.slice(form.indexOf('id="fold_reg"'), form.indexOf('id="fold_text"'));
    assert.match(lido(dobra), /Dados oficiais/);
    assert.match(app.ROTULOS['house.edit'].hint, /quartos, dados oficiais, hipotecas/);
    for (const t of [cartao, lido(form), app.ROTULOS['house.edit'].hint]) assert.doesNotMatch(t, /regist(r)?ais/i);
  });
});

/* ------------------------ KAN-580: os movimentos antigos ------------------------ */

const simples = (x) => JSON.parse(JSON.stringify(x));
const espera = () => new Promise((r) => setTimeout(r, 5));

/* A base sem nuvem: o P1 da Ana e do Bruno (50/50), o P2 dos mesmos, e os
   movimentos dados.
   Recebe: txs — os movimentos (o que mudar em cada um); casa — o que muda no P1.
   Devolve: o P1 da base. */
function local(txs, casa) {
  limpar(app);
  app.CW.user = null;
  app.db.owners = ['A', 'B', 'C'].map((id) => app.normPerson({ id, name: { A: 'Ana', B: 'Bruno', C: 'Carla' }[id] }));
  app.db.properties = [
    app.normProp(Object.assign({ id: 'P1', name: 'T1 Graça', ownerIds: ['A', 'B'], ownerShares: { A: 50, B: 50 } }, casa)),
    app.normProp({ id: 'P2', name: 'T2 Lapa', ownerIds: ['A', 'B'], ownerShares: { A: 50, B: 50 } }),
  ];
  app.db.transactions = (txs || []).map((t, i) => Object.assign({ id: 'T' + i, kind: 'expense', label: 'Obra', amount: 100, date: '2026-03-01', propertyId: 'P1', paidBy: 'A', split: null }, t));
  return app.prop('P1');
}
const novas = (A, B) => ({ ownerIds: ['A', 'B'], ownerShares: { A, B } });
const quais = (l) => simples(l.map((t) => t.id));

/* Muda as quotas do P1 sem nuvem, como o formulário o faz.
   Recebe: q — o ownerShares novo; desde; movimentos — a escolha.
   Devolve: nada. */
function muda(q, desde, movimentos) {
  const p = app.prop('P1'), antes = simples(p);
  p.ownerIds = Object.keys(q); p.ownerShares = q;
  app.imvFecharQuotas(p, antes, desde, movimentos);
  app.db.properties[0] = app.normProp(simples(p));   // como volta de uma cópia guardada
}
/* As partes de um movimento, e a prova de que somam o total. */
function partes(t, os = ['A', 'B']) {
  const c = simples(app.txSplitCents(t, app.prop('P1'), os));
  assert.equal(c.reduce((a, b) => a + b, 0), Math.round(t.amount * 100), 'a soma das partes dá o total ao cêntimo');
  return c;
}

describe('KAN-580: quantos movimentos antigos divididos por quotas mudam', () => {
  test('conta os de antes do dia, e só os divididos por quotas deste imóvel que mudam mesmo', () => {
    const p = local([
      { date: '2026-06-30' },                                              // T0: a véspera conta
      { date: '2026-07-01' },                                              // T1: o próprio dia já é das novas
      { split: { mode: 'quota' } },                                        // T2: quota escrita
      { split: { mode: 'equal' } },                                        // T3: divisão própria
      { split: { mode: 'percent', parts: { A: 10, B: 90 } } },             // T4: divisão própria
      { propertyId: 'P2' },                                                // T5: outro imóvel
      { kind: 'settle', toId: 'B' },                                       // T6: um acerto não se divide
      { kind: 'income', paidBy: '' },                                      // T7: sem pagador, conta nas vistas por pessoa
      { amount: 0 },                                                       // T8: nada a dividir
      { amount: 0.01 },                                                    // T9: um cêntimo fica no mesmo sítio
    ]);
    assert.deepEqual(quais(app.quotasMovimentosAntigos(p, novas(70, 30), '2026-07-01')), ['T0', 'T2', 'T7']);
    assert.deepEqual(quais(app.quotasMovimentosAntigos(p, novas(50, 50), '2026-07-01')), [], 'com as mesmas quotas não muda nada');
    assert.deepEqual(quais(app.quotasMovimentosAntigos(p, novas(70, 30), '')), []);
  });

  test('um movimento de grupo conta pela parte deste imóvel', () => {
    const p = local([{ propertyId: '', groupId: 'G1' }, { propertyId: '', groupId: 'G2' }]);
    app.db.groups = [{ id: 'G1', name: 'Dois', type: 'prop', ids: ['P1', 'P2'] }, { id: 'G2', name: 'Outro', type: 'prop', ids: ['P2'] }];
    assert.deepEqual(quais(app.quotasMovimentosAntigos(p, novas(70, 30), '2026-07-01')), ['T0']);
  });
});

describe('KAN-580: as duas escolhas nos saldos', () => {
  const TXS = [{ amount: 100.01, date: '2026-03-01' }, { amount: 100, date: '2026-08-01' }];

  test('sem escolha, tudo conta como antes: pelas quotas de hoje', () => {
    local(TXS); muda({ A: 70, B: 30 }, '2026-07-01');
    assert.equal(app.prop('P1').quotasHist[0].saldos, undefined, 'sem marca');
    assert.deepEqual(app.db.transactions.map((t) => partes(t)), [[7001, 3000], [7000, 3000]]);
    igual(app.ownerBalances('P1'), { A: 60, B: -60 });
  });

  test('«passam às quotas novas» dá o mesmo', () => {
    local(TXS); muda({ A: 70, B: 30 }, '2026-07-01', 'novas');
    assert.equal(app.prop('P1').quotasHist[0].saldos, undefined);
    igual(app.ownerBalances('P1'), { A: 60, B: -60 });
  });

  test('«ficam com as quotas antigas»: os de antes não mexem um cêntimo, os de depois seguem as novas', () => {
    local(TXS);
    const antes = partes(app.db.transactions[0]);
    muda({ A: 70, B: 30 }, '2026-07-01', 'antigas');
    assert.deepEqual(partes(app.db.transactions[0]), antes);
    assert.deepEqual(partes(app.db.transactions[1]), [7000, 3000]);
    igual(app.ownerBalances('P1'), { A: 80, B: -80 });
    const linhas = Object.fromEntries(app.balanceLines('P1').map((l) => [l.t.id, simples(l.eff)]));
    assert.deepEqual(linhas, { T0: { A: 5000, B: -5000 }, T1: { A: 3000, B: -3000 } }, 'o detalhe diz o mesmo que os saldos');
    assert.equal(app.txOwnerFrac(app.db.transactions[0], 'B'), 5000 / 10001, 'e a vista por pessoa também');
    igual(app.quotasFiscais(app.prop('P1'), '2026-03-01'), { A: 0.5, B: 0.5 }, 'o IRS conta pela data, como contava');
  });

  test('um movimento de grupo antigo fica com as quotas antigas na parte deste imóvel', () => {
    local([{ propertyId: '', groupId: 'G1', amount: 200 }]);
    app.db.groups = [{ id: 'G1', name: 'Dois', type: 'prop', ids: ['P1', 'P2'] }];
    igual(app.ownerBalances(null), { A: 100, B: -100 });
    muda({ A: 90, B: 10 }, '2026-07-01', 'antigas');
    igual(app.ownerBalances(null), { A: 100, B: -100 });
  });

  test('os acertos já feitos não mudam em nenhuma das escolhas', () => {
    for (const m of ['antigas', 'novas']) {
      local([{ kind: 'settle', paidBy: 'B', toId: 'A', amount: 50 }]);
      muda({ A: 70, B: 30 }, '2026-07-01', m);
      igual(app.ownerBalances('P1'), { A: -50, B: 50 }, m);
    }
  });
});

describe('KAN-580: duas mudanças seguidas', () => {
  const TXS = [{ date: '2026-02-01' }, { date: '2026-05-01' }, { date: '2026-09-01' }];
  const B = () => app.db.transactions.map((t) => partes(t)[1]);

  test('ficam e depois passam: só os da primeira escolha continuam presos', () => {
    local(TXS); muda({ A: 60, B: 40 }, '2026-04-01', 'antigas');
    assert.deepEqual(B(), [5000, 4000, 4000]);
    assert.deepEqual(quais(app.quotasMovimentosAntigos(app.prop('P1'), novas(90, 10), '2026-08-01')), ['T1'], 'o T0 já tem a escolha feita');
    muda({ A: 90, B: 10 }, '2026-08-01', 'novas');
    assert.deepEqual(B(), [5000, 1000, 1000]);
  });

  test('passam e depois ficam: os mais antigos ficam com as quotas por que contavam, e não com as do período deles', () => {
    local(TXS); muda({ A: 60, B: 40 }, '2026-04-01', 'novas');
    assert.deepEqual(B(), [4000, 4000, 4000]);
    muda({ A: 90, B: 10 }, '2026-08-01', 'antigas');
    assert.deepEqual(B(), [4000, 4000, 1000]);
  });

  test('uma mudança com data para trás apaga o período de onde as quotas vinham, e as contas ficam na mesma', () => {
    local(TXS); muda({ A: 60, B: 40 }, '2026-04-01');
    muda({ A: 90, B: 10 }, '2026-03-01', 'antigas');
    assert.deepEqual(B(), [4000, 1000, 1000], 'o de fevereiro contava 60/40 e continua');
    // voltar a 50/50, as do primeiro período: ele não se pode fundir com as de hoje
    local(TXS); muda({ A: 60, B: 40 }, '2026-04-01');
    muda({ A: 50, B: 50 }, '2026-03-01', 'antigas');
    assert.deepEqual(B(), [4000, 5000, 5000]);
  });

  test('um dono que sai: a parte dele nos movimentos presos reparte-se pelos que ficam, e soma o total', () => {
    local([{ amount: 100.01 }], { ownerIds: ['A', 'B', 'C'], ownerShares: { A: 50, B: 30, C: 20 } });
    muda({ A: 20, B: 40, C: 40 }, '2026-07-01', 'antigas');
    assert.deepEqual(partes(app.db.transactions[0], ['A', 'B', 'C']), [5001, 3000, 2000]);
    muda({ A: 50, B: 50 }, '2026-10-01');
    assert.deepEqual(partes(app.db.transactions[0]), [6251, 3750], '50 e 30 em 80');
  });
});

describe('KAN-580: a pergunta no formulário', () => {
  /* Abre o formulário do P1, muda as quotas e responde ao «Desde quando?». */
  function ateAPergunta(txs) {
    local(txs);
    const abertas = janelasFalsas(app, 'paintThumbs', 'render', 'save', 'buildNav');
    app.toast = () => {};
    app.imvQuotasDoFormulario = () => { app.pForm.ownerShares = { A: 70, B: 30 }; return {}; };
    app.collectProp = () => {};
    app.propModal('P1'); app.onSave();
    assert.equal(abertas.at(-1).t, 'Desde quando?');
    elementos(app).imv_desde.value = '2026-07-01'; app.onSave();
    return abertas;
  }

  test('diz quantos são e, sem mexer em nada, ficam com as quotas antigas', () => {
    const j = ateAPergunta([{}, {}, { split: { mode: 'equal' } }]).at(-1);
    assert.equal(j.t, 'Movimentos antigos');
    assert.match(lido(j.b), /^Há 2 movimentos de antes de .*2026 divididos por quotas\. O que lhes acontece\?/);
    assert.match(lido(j.b), /Ficam com as quotas antigas O que cada um tem a pagar ou a receber por eles não muda\. Passam às quotas novas Voltam a dividir-se, e o que cada um tem a pagar ou a receber por eles muda\./);
    assert.match(j.b, /aria-checked="true" data-v="ficam"/);
    app.onSave();
    assert.deepEqual(partes(app.db.transactions[0]), [5000, 5000]);
    assert.deepEqual(simples(app.prop('P1').ownerShares), { A: 70, B: 30 });
  });

  test('«Passam às quotas novas» refaz as contas; com um só, a frase é no singular', () => {
    const j = ateAPergunta([{}]).at(-1);
    assert.match(lido(j.b), /^Há 1 movimento de antes de .* dividido por quotas\. O que lhe acontece\? Fica com as quotas antigas/);
    app.imvMovimentosEscolher('passam'); app.onSave();
    assert.deepEqual(partes(app.db.transactions[0]), [7000, 3000]);
  });

  test('sem nenhum não se pergunta: grava logo', () => {
    const abertas = ateAPergunta([{ date: '2026-08-01' }, { split: { mode: 'equal' } }]);
    assert.equal(abertas.at(-1).t, 'Desde quando?', 'a última janela foi a do dia');
    assert.deepEqual(simples(app.prop('P1').ownerShares), { A: 70, B: 30 });
  });

  test('o Anular do «É só meu» e uma cópia guardada mantêm a escolha', () => {
    const p = local([{}], { comproprietariosFora: null });
    muda({ A: 70, B: 30 }, '2026-07-01', 'antigas');
    const marca = simples(app.prop('P1').quotasHist[0].saldos);
    assert.deepEqual(marca, { ownerIds: ['A', 'B'], ownerShares: { A: 50, B: 50 } });
    let anular = null;
    ['render', 'save'].forEach((n) => { app[n] = () => {}; });
    app.souDono = () => true; app.pode = () => true;
    app.comDesfazer = (f, volta) => { anular = volta; };
    app.imvSoMeu('P1');
    assert.deepEqual(simples(app.prop('P1').quotasHist[0].saldos), marca, 'a resposta não a apaga');
    anular();
    assert.deepEqual(simples(app.prop('P1').quotasHist[0].saldos), marca);
    assert.deepEqual(partes(app.db.transactions[0]), [5000, 5000]);
    assert.equal(p.id, 'P1');
  });
});

/* ------------------------------ com nuvem ------------------------------ */

const dadosDa = async (env) => JSON.parse((await env.DB.prepare("SELECT data FROM houses WHERE id = 'H1'").first()).data);
const propor = (env, quem, corpo) => resp(pedir(env, quem, '/api/houses/H1/proposal', 'POST', corpo));
const responder = (env, quem, r) => resp(pedir(env, quem, '/api/houses/H1/proposal/' + r, 'POST', {}));

/* A Ana e o Bruno a 50/50 no H1, com uma despesa de março paga pela Ana.
   Recebe: quotas — false deixa a casa sem quotas escritas (partes iguais).
   Devolve: {env, A, B}. */
async function doisDonos(quotas) {
  const env = ambiente(), A = await conta(env, 'Ana'), B = await conta(env, 'Bruno');
  await casa(env, A, 'H1', Object.assign({ name: 'T2 Benfica' }, quotas === false ? {} : { ownerIds: [A.id, B.id], ownerShares: { [A.id]: 50, [B.id]: 50 } }));
  await comproprietario(env, A, B, ['H1']);
  await registo(env, 'H1', 'tx', 'T1', { kind: 'expense', label: 'Obra', amount: 100.01, date: '2026-03-01', propertyId: 'H1', paidBy: A.id, split: null }, A.id);
  return { env, A, B };
}
/* A app de uma conta com o estado que o servidor lhe dá. */
async function appDe(env, quem) {
  const st = await estado(env, quem);
  limpar(app);
  app.CW.user = { id: quem.id, name: quem.name || '', email: '' };
  app.CW.state = st; app.db = app.rebuildDb(st);
  return st;
}

describe('KAN-580: a proposta, de ponta a ponta', () => {
  test('propor, ver com o número, aceitar: só então a escolha se aplica, e os dois veem o mesmo saldo', async () => {
    const { env, A, B } = await doisDonos();
    const r = await propor(env, A, { shares: { [A.id]: 70, [B.id]: 30 }, desde: '2026-07-01', movimentos: 'antigas' });
    assert.equal(r.applied, false);
    assert.equal((await dadosDa(env)).quotasHist, undefined, 'à espera, a casa não muda');
    const st = await appDe(env, B);
    assert.equal(st.proposals[0].movimentos, 'antigas');
    const p = app.prop('H1');
    assert.match(lido(app.imvQuotasDaProposta(p, p.ownerIds, st.proposals[0], B.id)), /Valem desde .*\. O movimento de antes de .*2026 dividido por quotas fica com as quotas antigas\.$/);
    app.db.transactions = [];
    assert.match(app.imvFraseDosMovimentos(p, st.proposals[0]), /^Os movimentos de antes de/, 'a quem não os vê, sem número');
    assert.equal((await responder(env, B, 'accept')).applied, true);
    const d = await dadosDa(env);
    assert.deepEqual(d.quotasHist, [{ ate: '2026-06-30', ownerIds: d.quotasHist[0].ownerIds, ownerShares: { [A.id]: 50, [B.id]: 50 }, fora: null, saldos: { ownerIds: d.quotasHist[0].ownerIds, ownerShares: { [A.id]: 50, [B.id]: 50 } } }]);
    for (const quem of [A, B]) {
      await appDe(env, quem);
      const s = simples(app.ownerBalances('H1'));
      assert.equal(Math.round((s[A.id] + s[B.id]) * 100), 0);
      assert.ok(Math.abs(Math.abs(s[B.id]) - 50) < 0.011, 'o Bruno deve metade: ' + s[B.id]);
    }
  });

  test('«novas» e uma proposta sem a escolha contam pelas de hoje; recusar não muda nada', async () => {
    for (const m of ['novas', undefined]) {
      const { env, A, B } = await doisDonos();
      await propor(env, A, { shares: { [A.id]: 70, [B.id]: 30 }, desde: '2026-07-01', movimentos: m });
      await responder(env, B, 'accept');
      assert.equal((await dadosDa(env)).quotasHist[0].saldos, undefined);
      await appDe(env, A);
      assert.equal(app.ownerBalances('H1')[B.id], -30);
    }
    const { env, A, B } = await doisDonos();
    const antes = await dadosDa(env);
    await propor(env, A, { shares: { [A.id]: 70, [B.id]: 30 }, desde: '2026-07-01', movimentos: 'antigas' });
    await responder(env, B, 'reject');
    assert.deepEqual(await dadosDa(env), antes);
    assert.equal((await estado(env, B)).proposals.length, 0);
  });

  test('uma proposta nova toma o lugar da anterior, também na escolha; uma escolha estranha é recusada', async () => {
    const { env, A, B } = await doisDonos();
    await propor(env, A, { shares: { [A.id]: 70, [B.id]: 30 }, desde: '2026-07-01', movimentos: 'antigas' });
    await propor(env, B, { shares: { [A.id]: 60, [B.id]: 40 }, desde: '2026-07-01' });
    assert.equal((await env.DB.prepare('SELECT movimentos FROM share_proposals').first()).movimentos, null);
    assert.equal((await propor(env, A, { shares: { [A.id]: 70, [B.id]: 30 }, movimentos: '<b>' })).status, 400);
  });

  test('quem entrou «desde um dia»: os de antes ficam como antes da partilha, e só com o sim do outro', async () => {
    const { env, A, B } = await doisDonos(false);
    const d = await dadosDa(env);
    d.quotasHist = [{ ate: '2026-12-30', ownerIds: [A.id], ownerShares: {}, fora: null, entrada: [B.id] }];
    await env.DB.prepare("UPDATE houses SET data = ? WHERE id = 'H1'").bind(JSON.stringify(d)).run();
    const corpo = { shares: { [A.id]: 50, [B.id]: 50 }, desde: '2026-10-01' };
    assert.equal((await propor(env, A, { ...corpo, movimentos: 'entrada' })).applied, false, 'a divisão é a de hoje, mas mexe em dinheiro');
    const st = await appDe(env, B), p = app.prop('H1');
    assert.equal(app.imvPropostaSemMudanca(p, st.proposals[0]), false);
    const h = lido(app.imvQuotasDaProposta(p, p.ownerIds, st.proposals[0], B.id));
    assert.doesNotMatch(h, /→/, 'sem «50% → 50%»');
    assert.match(h, /O movimento de antes de .* dividido por quotas fica como antes da partilha\. A divisão é a mesma: pede-se a confirmação porque muda o que cada um tem a pagar ou a receber por ele\.$/);
    assert.equal(app.ownerBalances('H1')[B.id], -50, 'até confirmar, conta como hoje');
    await responder(env, B, 'accept');
    await appDe(env, B);
    assert.equal(app.ownerBalances('H1')[B.id], 0, 'o Bruno não deve nada do que é de antes de entrar');
    // sem a escolha, a divisão igual aplica-se logo, como até aqui
    const e2 = await doisDonos(false);
    assert.equal((await propor(e2.env, e2.A, { shares: { [e2.A.id]: 50, [e2.B.id]: 50 }, desde: '2026-10-01', movimentos: 'novas' })).applied, true);
  });

  test('numa base ainda sem a coluna, propõe-se como antes, e a escolha não se perde calada', async () => {
    const { env, A, B } = await doisDonos();
    env.DB._db.exec('ALTER TABLE share_proposals DROP COLUMN movimentos');
    const shares = { [A.id]: 70, [B.id]: 30 };
    assert.equal((await propor(env, A, { shares, desde: '2026-07-01', movimentos: 'antigas' })).status, 409);
    assert.equal((await propor(env, A, { shares, desde: '2026-07-01' })).status, 201);
    assert.equal((await estado(env, B)).proposals.length, 1);
    assert.equal((await responder(env, B, 'accept')).applied, true);
  });

  test('um aparelho com a versão de antes não apaga a escolha ao gravar a ficha', async () => {
    const { env, A, B } = await doisDonos();
    await propor(env, A, { shares: { [A.id]: 70, [B.id]: 30 }, desde: '2026-07-01', movimentos: 'antigas' });
    await responder(env, B, 'accept');
    const d = await dadosDa(env), velha = simples(d);
    velha.name = 'T2 Benfica novo'; velha.quotasHist.forEach((e) => { delete e.saldos; });
    const [r] = await sync(env, A, [{ op: 'put', scope: 'house', houseId: 'H1', data: velha }]);
    assert.ok(r.ok, JSON.stringify(r));
    const agora = await dadosDa(env);
    assert.equal(agora.name, 'T2 Benfica novo');
    assert.deepEqual(agora.quotasHist, d.quotasHist);
  });

  test('o servidor e a app sem nuvem escrevem a mesma marca', () => {
    const S = (A, B) => ({ ownerIds: ['A', 'B'], ownerShares: { A, B }, fora: null });
    const h1 = { ate: '2026-03-31', ...S(50, 50) }, h2 = { ate: '2026-06-30', ...S(60, 40) };
    for (const [hist, antes, novo, desde] of [[[], S(50, 50), S(70, 30), '2026-07-01'], [[h1], S(60, 40), S(90, 10), '2026-08-01'],
      [[h1], S(60, 40), S(50, 50), '2026-03-01'], [[h1, h2], S(75, 25), S(10, 90), '2026-05-01']]) {
      for (const m of ['antigas', 'entrada', 'novas', undefined]) {
        local([]);
        const p = app.normProp({ id: 'P1', ...novo, quotasHist: simples(hist) });
        app.imvFecharQuotas(p, { ...antes, comproprietariosFora: null }, desde, m);
        assert.deepEqual(simples(p.quotasHist), quotasComHistorico(hist, antes, novo, desde, m), JSON.stringify([desde, m]));
      }
    }
  });
});

describe('KAN-580: propor no modal das partilhas', () => {
  test('pergunta antes de gravar, e a escolha segue na proposta com o dia', async () => {
    limpar(app);
    app.CW.user = { id: 'EU', name: 'Eu', email: '' };
    const st = {
      me: { id: 'EU' }, houses: [{ id: 'H1', ownerId: 'EU', ownerName: 'Eu', mine: true, participants: ['EU', 'RUI'], updatedAt: 1, data: { id: 'H1', name: 'Minha', ownerShares: { EU: 50, RUI: 50 }, comproprietariosFora: [] } }],
      records: [{ houseId: 'H1', kind: 'tx', id: 'T1', updatedAt: 1, data: { id: 'T1', kind: 'expense', label: 'Obra', amount: 80, date: '2026-01-02', propertyId: 'H1', paidBy: 'EU' } }],
      userRecords: [], profiles: [{ userId: 'RUI', name: 'Rui', data: null }], roles: [], collaborators: [], invites: [], people: [], proposals: [],
      connections: [{ id: 'K1', status: 'accepted', incoming: false, peer: { id: 'RUI', name: 'Rui', email: '' }, myShares: ['H1'], peerShares: [] }],
      shareLink: null, shareRequests: { incoming: [], outgoing: [] }, sharedGroupRequests: { incoming: [], outgoing: [] }, sharedGroups: [],
    };
    app.db = app.rebuildDb(st); app.CW.state = st;
    const api = [];
    app.api = (m, p, b) => { api.push([m, p, b && simples(b)]); return Promise.resolve({ ok: true, applied: false }); };
    app.pullNow = () => Promise.resolve(); app.toast = () => {};
    const abertas = janelasFalsas(app, 'paintThumbs', 'render', 'buildNav', 'save', 'setSyncBadge', 'subirPendentes');
    app.CW.sharesModal('K1');
    elementos(app).cw_sh_H1.checked = true;
    app.CW.shareProporAbrir('H1');
    elementos(app).cw_q_H1_EU.value = '75'; elementos(app).cw_q_H1_RUI.value = '25';
    abertas[0].onSave ? abertas[0].onSave() : app.onSave();
    assert.equal(abertas.at(-1).t, 'Movimentos antigos · Minha');
    assert.deepEqual(api, [], 'nada seguiu antes da resposta');
    app.onSave();
    await espera();
    assert.deepEqual(api.at(-1), ['POST', '/api/houses/H1/proposal', { shares: { EU: 75, RUI: 25 }, desde: HOJE, movimentos: 'antigas' }]);
  });
});
