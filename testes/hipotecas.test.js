// Hipotecas: cada prestação vai parar à hipoteca certa (recorrências, prefill,
// preenchimento em bloco, apagar), e um crédito antigo — introduzido com o
// capital em dívida da data de início — fica com o prazo restante certo
// depois de inseridas as prestações desde então (só as registadas contam).
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, igual, perto, repor } from './arnes.js';

/* A app vive num dia fixo: as datas de início das hipotecas e as prestações
   vencidas contam-se a partir dele, e o que cada teste prova não muda com o
   dia em que a bateria corre (a regra do prazos.test.js). */
const HOJE = '2026-09-06';
const app = carregarApp({ hoje: HOJE });
beforeEach(() => { limpar(app); app.render = () => {}; app.buildNav = () => {}; app.toast = () => {}; });
afterEach(() => repor(app));

const hoje = app.today();
const ANO = Number(hoje.slice(0, 4)), MES = Number(hoje.slice(5, 7)), DIA = Number(hoje.slice(8, 10));
const mm = (n) => String(n).padStart(2, '0');
/* Uma data há n anos cuja prestação vence hoje (dia ≤ 28) ou venceu no 28
   deste mês (hoje é 29–31): em ambos os casos há exatamente 12n vencidas. */
const haAnos = (n) => DIA <= 28 ? `${ANO - n}-${mm(MES)}-${mm(DIA)}`
  : (MES === 12 ? `${ANO - n + 1}-01-28` : `${ANO - n}-${mm(MES + 1)}-28`);

const loan = (id, extra = {}) => app.normLoan(Object.assign({
  id, name: id.toUpperCase(), bank: 'Banco ' + id, outstanding: 100000, years: 30, type: 'fixa', rate: 3, stampTax: true,
}, extra));
const casa = (loans) => {
  app.db.owners.push(app.normPerson({ id: 'o1', name: 'Ana' }));
  const p = app.normProp({ id: 'p1', name: 'Casa', ownerIds: ['o1'], loans });
  app.db.properties.push(p);
  return p;
};
const A = () => app.findLoan(app.prop('p1'), 'a'), B = () => app.findLoan(app.prop('p1'), 'b');
const recDe = (id) => app.db.recurring.find((r) => r.auto && r.tx.loanId === id);
const somaCap = (r) => r.reduce((s, x) => s + x.principal, 0);
// n prestações registadas numa hipoteca, sem mexer no capital (história que já lá estava)
const registadas = (loanId, n) => { for (let i = 0; i < n; i++) app.db.transactions.push(app.normTx({ kind: 'loan', loanId, propertyId: 'p1', amount: 431.6, date: `${ANO - 1}-${mm((i % 12) + 1)}-01` })); };

describe('o loanBox da mista', () => {
  test('«Prestação a partir de …» conta a partir da próxima por pagar, mesmo com a deste mês registada', () => {
    limpar(app);
    const hoje = app.today(), Y = Number(hoje.slice(0, 4)), M = Number(hoje.slice(5, 7));
    const start = (Y - 2) + '-' + String(M).padStart(2, '0') + '-01';
    const l = app.normLoan({ id: 'lm', outstanding: 100000, years: 30, type: 'mista', rate: 2, fixedYears: 5, euribor: 3, spread: 1, start, stampTax: false });
    app.db.properties.push(app.normProp({ id: 'pm', name: 'Casa', loans: [l] }));
    // 24 prestações anteriores + a deste mês: a fase muda no mês 60 do crédito = mesmo mês, daqui a 3 anos
    for (let k = 0; k <= 24; k++) {
      let y = Y - 2, m = M + k; while (m > 12) { m -= 12; y++; }
      app.db.transactions.push(app.normTx({ kind: 'loan', loanId: 'lm', propertyId: 'pm', payType: 'prestacao', amount: 370, principal: 200, interest: 170, date: y + '-' + String(m).padStart(2, '0') + '-01' }));
    }
    const html = app.loanBox(l);
    assert.match(html, new RegExp('a partir de ' + app.MES[M - 1] + ' ' + (Y + 3)), 'o mês certo, não um a menos');
  });
});

describe('recorrências das hipotecas', () => {
  test('cada hipoteca ganha a sua recorrência com o loanId certo', () => {
    casa([loan('a', { start: haAnos(3) }), loan('b', { start: haAnos(1) })]);
    app.syncAllLoanRecs();
    assert.equal(app.db.recurring.length, 2);
    app.db.recurring.forEach((r) => {
      assert.ok(['a', 'b'].indexOf(r.tx.loanId) > -1);
      assert.equal(r.tx.propertyId, 'p1'); assert.equal(r.auto, true); assert.equal(r.tx.kind, 'loan');
      assert.ok(r.name.indexOf(r.tx.loanId.toUpperCase()) > -1, 'o nome identifica a hipoteca');
    });
    assert.notEqual(recDe('a').id, recDe('b').id);
  });

  test('confirmar a recorrência de B abate só em B', () => {
    casa([loan('a'), loan('b', { outstanding: 50000 })]);
    app.syncAllLoanRecs();
    const t = app.recTx(recDe('b'), `${ANO}-08-05`);
    app.applyLoan(t); app.db.transactions.push(t);
    assert.equal(t.loanId, 'b');
    perto(B().outstanding, 50000 - t.principal); perto(A().outstanding, 100000);
    assert.equal(app.loanPaidN(B()), 1); assert.equal(app.loanPaidN(A()), 0);
  });

  test('a recorrência traz a prestação do prazo restante pelas registadas, não do prazo inteiro', () => {
    casa([loan('a', { outstanding: 76019.81, start: haAnos(10) })]);
    registadas('a', 120);
    app.syncAllLoanRecs();
    perto(recDe('a').tx.amount, 421.60 + 76019.81 * 0.03 / 12 * 0.04, 0.06);
  });
});

describe('gravar o imóvel e a hipoteca', () => {
  let perguntas;
  beforeEach(() => {
    perguntas = [];
    // o onSave da app vive na janela de cima: uma camada falsa na pilha chega
    app.openModal = () => { const L = { el: {}, onSave: null }; app.modalStack.push(L); return L; };
    app.closeModal = () => { app.modalStack.pop(); };
    app.paintThumbs = () => {};
    app.collectProp = () => {};   // o DOM falso devolve '' em tudo: o formulário já está em pForm
    app.confirmModal = (t, txt, cb) => { perguntas.push(txt); cb(); };
    app.comDesfazer = () => {};
  });

  test('guardar o imóvel cria as recorrências das hipotecas e pergunta pelas prestações antigas', () => {
    app.db.owners.push(app.normPerson({ id: 'o1', name: 'Ana' }));
    app.propModal(null);
    app.pForm = app.normProp({ id: 'p1', name: 'Casa', ownerIds: ['o1'], loans: [loan('a', { start: haAnos(2) })] });
    app.onSave();
    assert.equal(app.db.properties.length, 1);
    assert.ok(recDe('a'), 'a recorrência nasce no mesmo save');
    assert.equal(perguntas.length, 1);
    const ins = app.db.transactions.filter((t) => (t.tags || []).indexOf('Estimativa') > -1);
    assert.equal(ins.length, 24);
    ins.forEach((t) => { assert.equal(t.loanId, 'a'); assert.equal(t.retro, undefined); });
    perto(A().outstanding, 100000 - somaCap(ins), 0.005);
    assert.ok(A().outstanding > 95000 && A().outstanding < 96000, '24 meses de 360 abatem uns 4 %: ' + A().outstanding);
  });

  test('com o automático desligado não há recorrência', () => {
    app.propModal(null);
    app.pForm = app.normProp({ id: 'p1', name: 'Casa', loans: [loan('a', { autoRec: false })] });
    app.onSave();
    assert.equal(app.db.recurring.length, 0);
  });

  test('uma hipoteca sem nome fica com o do banco, para a recorrência a identificar', () => {
    app.propModal(null);
    app.pForm = app.normProp({ id: 'p1', name: 'Casa', loans: [loan('a', { name: '' })] });
    app.onSave();
    assert.equal(A().name, 'Banco a');
    assert.ok(recDe('a').name.indexOf('Banco a') > -1);
  });

  test('inserir a hipoteca B pelo modal da hipoteca pergunta por B, não por A', () => {
    casa([loan('a', { start: haAnos(3) })]);
    app.syncAllLoanRecs();   // A já vive com recorrência há muito
    app.pForm = app.normProp(JSON.parse(JSON.stringify(app.prop('p1'))));
    const b = loan('b', { name: '', start: haAnos(1), outstanding: 40000 });
    app.pForm.loans.push(b);
    app.mortOpen('b', true);
    app.onSave();
    assert.ok(recDe('a') && recDe('b'), 'as duas têm recorrência');
    assert.equal(perguntas.length, 1, 'só pergunta pela hipoteca acabada de criar');
    assert.ok(/Banco b/.test(perguntas[0]), 'e diz qual é: ' + perguntas[0]);
    const ins = app.db.transactions.filter((t) => (t.tags || []).indexOf('Estimativa') > -1);
    assert.equal(ins.length, 12);
    ins.forEach((t) => assert.equal(t.loanId, 'b'));
    perto(A().outstanding, 100000, 0.001); perto(B().outstanding, 40000 - somaCap(ins), 0.005);
    assert.ok(B().outstanding < 40000, 'abateu em B');
  });

  test('recuar o início de A no modal da hipoteca só pergunta por A', () => {
    casa([loan('a', { start: haAnos(1) }), loan('b', { start: haAnos(1) })]);
    app.syncAllLoanRecs();
    app.pForm = app.normProp(JSON.parse(JSON.stringify(app.prop('p1'))));
    app.findLoan(app.pForm, 'a').start = haAnos(2);
    app.mortOpen('a', false);
    app.onSave();
    assert.equal(perguntas.length, 1);
    app.db.transactions.forEach((t) => assert.equal(t.loanId, 'a'));
    assert.equal(app.db.transactions.length, 24);
    assert.ok(A().outstanding < 100000, 'abateu em A'); perto(B().outstanding, 100000, 0.001);
  });
});

/* O relato de produção: a prestação nascida de um planeado saía sem crédito
   (não abatia capital nenhum) e a divisão definida na prestação planeada
   desaparecia a cada arranque, porque o sync despejava o modelo por cima. */
describe('o crédito e a divisão das prestações planeadas', () => {
  const doisDonos = () => { app.db.owners.push(app.normPerson({ id: 'o2', name: 'Bruno' })); app.prop('p1').ownerIds = ['o1', 'o2']; };
  const arranque = () => { app.syncAllContractRecs(); app.syncAllLoanRecs(); };
  const planeado = (tx, extra = {}) => {
    app.db.recurring.push(app.normRec(Object.assign({ id: 'rm', name: tx.label || 'Prestação', every: 'month', next: hoje, tx }, extra)));
    return app.db.recurring.find((r) => r.id === 'rm');
  };

  test('quem paga, a divisão, as etiquetas e as notas sobrevivem ao arranque', () => {
    casa([loan('a', { start: haAnos(1) })]); doisDonos();
    app.syncAllLoanRecs();
    const r = recDe('a');
    r.tx.paidBy = 'o2'; r.tx.split = { mode: 'percent', parts: { o1: 70, o2: 30 } };
    r.tx.tags = ['Dedutível']; r.tx.notes = 'combinado com o banco';
    arranque(); arranque();
    const r2 = recDe('a');
    assert.equal(r2.tx.paidBy, 'o2');
    igual(r2.tx.split, { mode: 'percent', parts: { o1: 70, o2: 30 } });
    igual(r2.tx.tags, ['Dedutível']);
    assert.equal(r2.tx.notes, 'combinado com o banco');
  });

  test('e sobrevivem a guardar a hipoteca', () => {
    casa([loan('a', { start: haAnos(1) })]); doisDonos();
    app.syncAllLoanRecs();
    recDe('a').tx.paidBy = 'o1';
    recDe('a').tx.split = { mode: 'amount', parts: { o1: 300, o2: 121.6 } };
    app.openModal = () => { const L = { el: { querySelector: () => null }, onSave: null }; app.modalStack.push(L); return L; };
    app.closeModal = () => { app.modalStack.pop(); };
    app.collectProp = () => {}; app.paintThumbs = () => {}; app.confirmModal = () => {};
    app.pForm = app.normProp(JSON.parse(JSON.stringify(app.prop('p1'))));
    app.findLoan(app.pForm, 'a').rate = 3.5;
    app.mortOpen('a', false);
    app.onSave();
    assert.equal(recDe('a').tx.paidBy, 'o1');
    igual(recDe('a').tx.split, { mode: 'amount', parts: { o1: 300, o2: 121.6 } });
  });

  test('o montante e o nome automático acompanham a hipoteca; um nome dado à mão fica', () => {
    casa([loan('a', { name: 'BPI' })]);
    app.syncAllLoanRecs();
    assert.ok(/BPI/.test(recDe('a').name));
    A().name = 'Millennium'; app.syncAllLoanRecs();
    assert.ok(/Millennium/.test(recDe('a').name), 'renomear a hipoteca renomeia o planeado automático');
    recDe('a').name = 'A minha prestação'; recDe('a').tx.label = 'A minha prestação';
    A().name = 'CGD'; app.syncAllLoanRecs();
    assert.equal(recDe('a').name, 'A minha prestação', 'o nome do utilizador não se perde');
    assert.equal(recDe('a').tx.loanId, 'a', 'mas o crédito continua a acertar');
  });

  test('um planeado de crédito sem hipoteca num imóvel com uma só viva gera o movimento certo', () => {
    casa([loan('a')]); doisDonos();
    const r = planeado({ kind: 'loan', label: 'Prestação da casa', amount: 421.6, propertyId: 'p1', paidBy: 'o2', split: { mode: 'equal', parts: {} } });
    assert.equal(app.recLoanId(r), 'a');
    assert.equal(app.recSemCredito(r), false);
    const t = app.recTx(r);
    assert.equal(t.loanId, 'a', 'o movimento identifica o crédito de onde vem');
    assert.equal(t.paidBy, 'o2', 'e herda quem paga');
    igual(t.split, { mode: 'equal', parts: {} }, 'e a divisão');
    app.applyLoan(t);
    assert.ok(A().outstanding < 100000, 'abate capital: ' + A().outstanding);
  });

  test('confirmar sem abrir dá o mesmo que abrir: o crédito certo e o capital abatido', () => {
    casa([loan('a')]); doisDonos();
    planeado({ kind: 'loan', label: 'Prestação da casa', amount: 421.6, propertyId: 'p1', paidBy: 'o1', split: { mode: 'percent', parts: { o1: 60, o2: 40 } } });
    app.quickConfirmRec('rm');
    assert.equal(app.db.transactions.length, 1);
    const t = app.db.transactions[0];
    assert.equal(t.loanId, 'a'); assert.equal(t.paidBy, 'o1');
    igual(t.split, { mode: 'percent', parts: { o1: 60, o2: 40 } });
    assert.ok(t.principal > 0 && A().outstanding < 100000);
  });

  test('com duas hipotecas vivas não adivinha: avisa e não confirma às cegas', () => {
    casa([loan('a'), loan('b')]);
    const r = planeado({ kind: 'loan', label: 'Prestação', amount: 400, propertyId: 'p1' });
    assert.equal(app.recLoanId(r), null);
    assert.equal(app.recSemCredito(r), true);
    assert.equal(app.recTx(r).loanId, null);
    let dito = ''; app.toast = (m) => { dito = m; };
    app.quickConfirmRec('rm');
    assert.equal(app.db.transactions.length, 0, 'não regista nada');
    assert.match(dito, /Falta escolher a hipoteca/);
    app.localStorage.setItem('gi_pend_shut', '0');   // o cartão só mostra as linhas quando está aberto
    assert.match(app.pendingCard(true), /Falta escolher a hipoteca: abre para escolher/);
    assert.ok(!/quickConfirmRec/.test(app.pendingCard(true)), 'e sem o botão de confirmar depressa');
    assert.match(app.vRecurring(), /Falta escolher a hipoteca: abre para escolher/);
  });

  test('a reparação do arranque liga o planeado órfão e não deixa dois para a mesma hipoteca', () => {
    casa([loan('a')]); doisDonos();
    planeado({ kind: 'loan', label: 'Prestação da casa', amount: 421.6, propertyId: 'p1', paidBy: 'o2', split: { mode: 'equal', parts: {} } });
    arranque();
    assert.equal(app.db.recurring.length, 1, 'o automático reconhece o do utilizador e não se duplica');
    const r = app.db.recurring[0];
    assert.equal(r.id, 'rm'); assert.equal(r.tx.loanId, 'a');
    assert.equal(r.tx.paidBy, 'o2');
    igual(r.tx.split, { mode: 'equal', parts: {} });
  });

  test('com duas hipotecas a reparação não inventa nenhuma', () => {
    casa([loan('a'), loan('b')]);
    planeado({ kind: 'loan', label: 'Prestação', amount: 400, propertyId: 'p1' });
    arranque();
    assert.equal(app.db.recurring.find((r) => r.id === 'rm').tx.loanId, null);
    assert.equal(app.db.recurring.length, 3, 'os dois automáticos nascem à mesma');
  });

  test('associar os pagamentos já registados sem crédito abate o capital, e o Anular repõe tudo', () => {
    casa([loan('a')]);
    app.db.transactions.push(
      app.normTx({ id: 't1', kind: 'loan', label: 'Prestação', amount: 421.6, propertyId: 'p1', date: `${ANO}-01-05` }),
      app.normTx({ id: 't2', kind: 'loan', label: 'Prestação', amount: 421.6, propertyId: 'p1', date: `${ANO}-02-05` }));
    const o = app.creditosOrfaos();
    assert.equal(o.length, 1); assert.equal(o[0].l.id, 'a'); assert.equal(o[0].txs.length, 2);
    assert.match(app.vCredits(), /2 pagamentos sem hipoteca associada/);
    let desfazer = null;
    app.comDesfazer = (m, fn) => { desfazer = fn; };
    app.confirmModal = (t, txt, cb) => cb();
    app.associarOrfaos('p1', 'a');
    app.db.transactions.forEach((t) => { assert.equal(t.loanId, 'a'); assert.ok(t.principal > 0); assert.ok(t.interest > 0); });
    assert.ok(A().outstanding < 100000, 'o capital em dívida desceu');
    assert.equal(app.creditosOrfaos().length, 0);
    desfazer();
    perto(A().outstanding, 100000, 0.001);
    app.db.transactions.forEach((t) => assert.equal(t.loanId, null));
  });
});

describe('formulário do movimento', () => {
  const form = (extra = {}) => { app.tForm = app.normTx(Object.assign({ kind: 'loan', propertyId: 'p1' }, extra)); app.tForm._edit = false; app.prefill(); return app.tForm; };

  test('prefill não escolhe uma hipoteca ao acaso quando há várias', () => {
    casa([loan('a'), loan('b')]);
    assert.equal(form().loanId, null);
    assert.equal(form({ loanId: 'b' }).loanId, 'b');
    assert.equal(form({ loanId: 'inexistente' }).loanId, null);
  });

  test('com uma só hipoteca viva escolhe-a; uma liquidada escolhida mantém-se', () => {
    casa([loan('a'), loan('b', { outstanding: 0 })]);
    assert.equal(form().loanId, 'a');
    assert.equal(form({ loanId: 'b' }).loanId, 'b');
  });

  test('a sugestão de montante segue a hipoteca escolhida', () => {
    casa([loan('a'), loan('b', { outstanding: 50000 })]);
    const t = form({ loanId: 'b' });
    perto(t.amount, Math.round(app.loanCalc(B()).total * 100) / 100, 0.005);
    assert.ok(/Prestação B · Casa/.test(t.label));
    assert.ok(!form().amount, 'sem hipoteca escolhida não se sugere valor');
  });

  test('uma despesa não oferece a categoria dos pagamentos de crédito', () => {
    casa([loan('a')]);
    app.tForm = app.normTx({ kind: 'expense', propertyId: 'p1' });
    assert.ok(!/Crédito à habitação/.test(app.txBody()));
    app.tForm = app.normTx({ kind: 'loan', propertyId: 'p1', loanId: 'a' });
    assert.ok(/Crédito à habitação/.test(app.txBody()));
  });

  test('o seletor pede a escolha com várias e denuncia uma hipoteca de outro imóvel', () => {
    casa([loan('a'), loan('b')]);
    app.tForm = app.normTx({ kind: 'loan', propertyId: 'p1' });
    assert.ok(/escolhe a hipoteca/.test(app.txBody()));
    app.tForm = app.normTx({ kind: 'loan', propertyId: 'p1', loanId: 'orfa' });
    assert.ok(/Hipoteca desconhecida/.test(app.txBody()));
  });
});

describe('datas em falta de um plano', () => {
  test('num contrato partem do início e saltam os meses já registados', () => {
    casa([]);
    const c = app.normContract({ id: 'c1', propertyId: 'p1', rent: 500, start: `${ANO - 1}-09-05`, payDay: 5 });
    app.db.contracts.push(c);
    app.db.recurring.push(app.normRec({ id: 'r', auto: true, name: 'Renda', every: 'month', next: hoje, tx: { kind: 'income', amount: 500, contractId: 'c1', propertyId: 'p1' } }));
    app.db.transactions.push(app.normTx({ kind: 'income', amount: 500, contractId: 'c1', propertyId: 'p1', date: `${ANO}-01-07` }));
    const d = app.datasEmFalta(app.db.recurring[0]);
    // o dia é o do plano (o de hoje, aqui); se ainda não chegou ao 5 em setembro, começa em outubro
    assert.equal(d[0].slice(0, 7), DIA >= 5 ? `${ANO - 1}-09` : `${ANO - 1}-10`);
    assert.ok(d.every((x) => x.slice(0, 7) !== `${ANO}-01`), 'janeiro já está registado');
    assert.ok(d.every((x) => x <= hoje));
    const meses = 4 + MES - (DIA < 5 ? 1 : 0);   // set…dez do ano passado + jan…hoje
    assert.equal(d.length, meses - 1, 'um por mês, menos janeiro');
  });

  test('sem contrato nem hipoteca partem do next', () => {
    app.db.recurring.push(app.normRec({ id: 'r', name: 'Quota', every: 'month', next: `${ANO - 1}-12-01`, tx: { kind: 'expense', amount: 20 } }));
    const d = app.datasEmFalta(app.db.recurring[0]);
    assert.equal(d[0], `${ANO - 1}-12-01`);
    assert.equal(d.length, MES + 1);
  });

  test('numa hipoteca são as prestações do plano: desde o início, até ao mês do primeiro registo', () => {
    casa([loan('b', { start: `${ANO - 1}-09-05` })]);
    app.db.recurring.push(app.normRec({ id: 'r', auto: true, name: 'Prestação', every: 'month', next: hoje, tx: { kind: 'loan', amount: 400, loanId: 'b', propertyId: 'p1' } }));
    app.db.transactions.push(app.normTx({ kind: 'loan', amount: 400, loanId: 'b', propertyId: 'p1', date: `${ANO}-01-07`, principal: 150 }));
    const d = app.datasEmFalta(app.db.recurring[0]);
    assert.deepEqual([...d], [`${ANO - 1}-09-05`, `${ANO - 1}-10-05`, `${ANO - 1}-11-05`, `${ANO - 1}-12-05`]);
    assert.equal(app.planoPrestacoesEmFalta(app.db.recurring[0]).length, 4);
  });
});

describe('preencher em bloco e apagar', () => {
  test('o preenchimento manual regista com o loanId do plano e abate só nessa hipoteca', () => {
    casa([loan('a'), loan('b', { start: haAnos(1), outstanding: 60000 })]);
    app.syncAllLoanRecs();
    app.comDesfazer = () => {};
    const r = recDe('b'), lista = app.planoPrestacoesEmFalta(r);
    assert.equal(lista.length, 12);
    app.inserirPrestacoesEmFalta(app.prop('p1'), B(), lista);
    const txs = app.db.transactions;
    assert.equal(txs.length, 12);
    txs.forEach((t) => { assert.equal(t.loanId, 'b'); assert.equal(t.retro, undefined); assert.ok(t.tags.indexOf('Estimativa') > -1); assert.ok(t.date < r.next); });
    perto(A().outstanding, 100000, 0.001); perto(B().outstanding, 60000 - somaCap(lista), 0.005);
    perto(B().outstanding, lista[11].bal, 0.005);
    assert.equal(app.loanPaidN(B()), 12); assert.equal(app.loanPaidN(A()), 0);
    assert.equal(app.planoPrestacoesEmFalta(r).length, 0, 'já não falta nada');
    perto(recDe('b').tx.amount, Math.round(app.loanCalc(B()).total * 100) / 100, 0.005, 'a recorrência acompanha');
  });

  test('apagar um pagamento repõe o capital na hipoteca certa — também numa inserida em bloco', () => {
    casa([loan('a'), loan('b', { start: haAnos(1), outstanding: 60000 })]);
    app.syncAllLoanRecs();
    app.closeAllModals = () => {}; app.comDesfazer = () => {};
    const t = app.recTx(recDe('b')); app.applyLoan(t); app.db.transactions.push(t);
    const dep = B().outstanding; assert.ok(dep < 60000);
    app.delTx(t.id);
    perto(B().outstanding, 60000); perto(A().outstanding, 100000);
    const lista = app.planoPrestacoesEmFalta(recDe('b'));
    app.inserirPrestacoesEmFalta(app.prop('p1'), B(), lista);
    const dep2 = B().outstanding, ins = app.db.transactions.filter((x) => x.loanId === 'b')[0];
    app.delTx(ins.id);
    perto(B().outstanding, dep2 + ins.principal, 0.005); perto(A().outstanding, 100000, 0.001);
  });

  test('editar: o registo em edição devolve o seu capital ao amortizável, seja qual for a origem', () => {
    casa([loan('b', { outstanding: 60000 })]);
    const n = app.normTx({ id: 'n', kind: 'loan', loanId: 'b', propertyId: 'p1', amount: 400, principal: 150, date: hoje });
    const e = app.normTx({ id: 'e', kind: 'loan', loanId: 'b', propertyId: 'p1', amount: 400, principal: 150, date: hoje, tags: ['Estimativa'] });
    app.db.transactions.push(n, e);
    perto(app.loanAvail(Object.assign({}, n, { _edit: true }), B()), 60150);
    perto(app.loanAvail(Object.assign({}, e, { _edit: true }), B()), 60150);
    perto(app.loanAvail(Object.assign({}, n, { _edit: false }), B()), 60000);
  });
});

describe('prazo restante de um crédito antigo', () => {
  test('100 000 € a 3 % por 30 anos há 10 anos: só com as prestações inseridas dá 240 meses e 421,60 €', () => {
    casa([loan('a', { start: haAnos(10) })]);
    app.comDesfazer = () => {};
    assert.equal(app.amort(A()).n, 360, 'sem nada registado, a app só sabe o prazo inteiro');
    const lista = app.loanPrestacoesEmFalta(A(), app.db.transactions, hoje);
    assert.equal(lista.length, 120);
    app.inserirPrestacoesEmFalta(app.prop('p1'), A(), lista);
    perto(A().outstanding, 76019.81, 0.05);
    const a = app.amort(A()), c = app.loanCalc(A());
    assert.equal(a.n, 240); assert.equal(c.n, 240);
    perto(c.base, 421.60, 0.05);
    assert.ok(Math.abs(a.totInt - 25165) < 60, 'juros até ao fim ≈ 25 165 €: ' + a.totInt);
    perto(a.rows[239].bal, 0, 0.5);
    assert.equal(a.esgotado, false);
  });

  test('só as registadas contam para o prazo; a data de início, por si, não', () => {
    casa([loan('a', { start: haAnos(1) })]);
    assert.equal(app.loanMes(A()), 0); assert.equal(app.amort(A()).n, 360);
    registadas('a', 6);
    assert.equal(app.loanMes(A()), 6);
    registadas('a', 10);
    assert.equal(app.loanMes(A()), 16);
    assert.equal(app.amort(A()).n, 344);
    app.db.transactions.push(app.normTx({ kind: 'loan', loanId: 'a', propertyId: 'p1', payType: 'amortizacao', amount: 5000, date: hoje }));
    assert.equal(app.loanMes(A()), 16, 'amortizações antecipadas não contam');
  });

  test('a fase da taxa e a comissão da mista seguem as prestações registadas', () => {
    casa([loan('a', { type: 'mista', rate: 2, fixedYears: 5, euribor: 3, spread: 1, start: haAnos(6), amortFeeFix: 2, amortFeeVar: 0.5 })]);
    assert.equal(app.loanCalc(A()).rate, 2, 'sem registadas está na fase fixa, começou quando começou');
    perto(app.amortFeeRate(A()), 0.02);
    registadas('a', 60);
    assert.equal(app.loanCalc(A()).rate, 4);
    assert.equal(app.amort(A()).rows[0].rate, 4);
    perto(app.amortFeeRate(A()), 0.005);
  });

  test('prazo esgotado pelas registadas com dívida por pagar: avisa em vez de fingir', () => {
    casa([loan('a', { years: 5, start: haAnos(7) }), loan('b', { start: haAnos(2) })]);
    registadas('a', 60); registadas('b', 24);
    const a = app.amort(A());
    assert.equal(a.n, 1); assert.equal(a.esgotado, true);
    assert.ok(/Prazo esgotado/.test(app.loanBox(A())));
    assert.ok(!/Prazo esgotado/.test(app.loanBox(B())));
    assert.ok(/336 prestações por pagar/.test(app.loanBox(B())));
  });

  test('a caixa da mista diz quando muda a prestação, descontando as registadas', () => {
    casa([loan('a', { type: 'mista', rate: 2, fixedYears: 5, euribor: 3, spread: 1, start: haAnos(2) })]);
    registadas('a', 24);
    const h = app.loanBox(A());
    const t0 = ANO * 12 + MES - 1 + 36;   // a fase muda daqui a 60 − 24 meses
    assert.ok(h.indexOf('a partir de ' + app.MES[t0 % 12] + ' ' + Math.floor(t0 / 12)) > -1, h);
    registadas('a', 48);
    assert.ok(!/Prestação a partir/.test(app.loanBox(A())), 'já na fase variável não há linha');
  });
});

/* Os defeitos que a revisão adversarial reproduziu sobre o arnês: cada teste
   refaz o cenário do achado com o mesmo número. */
describe('defeitos da revisão do crédito', () => {
  const planeado = (tx, extra = {}) => {
    app.db.recurring.push(app.normRec(Object.assign({ id: 'rm', name: tx.label || 'Prestação', every: 'month', next: hoje, tx }, extra)));
    return app.db.recurring.find((r) => r.id === 'rm');
  };
  // o mínimo de modais para os fluxos que pedem confirmação e deixam Anular
  const modais = () => {
    app.confirmModal = (t, txt, cb) => cb();
    app.closeAllModals = () => {};
    app.comDesfazer = () => {};
  };
  const carregaPForm = () => { app.pForm = app.normProp(JSON.parse(JSON.stringify(app.prop('p1')))); };

  test('1: um «Seguro de vida do crédito» não vira prestação da hipoteca nem cala a automática', () => {
    casa([]);
    const r = planeado({ kind: 'loan', label: 'Seguro de vida do crédito', amount: 32, propertyId: 'p1' });
    app.prop('p1').loans.push(loan('a'));
    app.syncAllLoanRecs();
    assert.equal(r.tx.loanId, null, 'a reparação do arranque não lhe dá a hipoteca');
    assert.ok(recDe('a'), 'e a prestação automática nasce à mesma');
    assert.equal(app.db.recurring.length, 2);
    perto(recDe('a').tx.amount, 431.60, 0.05);
    // o mesmo planeado já apontado à hipoteca (como a reparação antiga o deixava) também não a cala
    app.db.recurring = app.db.recurring.filter((x) => x.id === 'rm');
    r.tx.loanId = 'a';
    app.syncAllLoanRecs();
    assert.ok(recDe('a'), 'o seguro não é a prestação: a automática volta a nascer');
    // e uma prestação a sério, essa, continua a substituir a automática
    app.db.recurring = app.db.recurring.filter((x) => x.id === 'rm');
    r.tx.amount = 421.6;
    app.syncAllLoanRecs();
    assert.equal(app.db.recurring.length, 1, 'com a prestação do utilizador não se duplica');
    assert.equal(app.db.recurring[0].id, 'rm');
  });

  test('2: apagar a hipoteca A não reaponta o planeado dela para B', () => {
    casa([loan('a'), loan('b')]);
    const orfa = planeado({ kind: 'loan', label: 'Prestação de outro imóvel', amount: 421.6, propertyId: 'p1', loanId: 'zz' });
    assert.equal(app.recLoanId(orfa), null, 'um loanId que não é deste imóvel não cai na única viva');
    app.db.recurring = [];
    const r = planeado({ kind: 'loan', label: 'Prestação A', amount: 421.6, propertyId: 'p1', loanId: 'a' });
    modais();
    carregaPForm();
    app.delMort('a');
    assert.ok(app.db.recurring.some((x) => x.id === 'rm'), 'o planeado não se apaga');
    assert.equal(r.tx.loanId, null, 'perde a hipoteca apagada');
    assert.equal(app.recLoanId(r), null, 'e não herda a que sobrou');
    assert.equal(app.recSemCredito(r), true);
    assert.equal(app.recTx(r).loanId, null);
    let dito = ''; app.toast = (m) => { dito = m; };
    app.quickConfirmRec('rm');
    assert.equal(app.db.transactions.length, 0, 'não regista nada');
    assert.match(dito, /Falta escolher a hipoteca/);
    perto(B().outstanding, 100000, 0.001);
    assert.ok(recDe('b'), 'e B fica com a sua prestação automática');
  });

  test('3: os pagamentos que ficaram sem hipoteca ao apagar A não se oferecem a B', () => {
    casa([loan('a'), loan('b')]);
    [1, 2].forEach((i) => app.db.transactions.push(app.normTx({
      id: 't' + i, kind: 'loan', label: 'Prestação A', amount: 421.6, propertyId: 'p1', loanId: 'a',
      interest: 242, stamp: 9.6, principal: 170, date: `${ANO}-0${i}-05`,
    })));
    modais();
    carregaPForm();
    app.delMort('a');
    app.db.transactions.forEach((t) => { assert.equal(t.loanId, null); assert.equal(t.loanOff, true); });
    assert.equal(app.creditosOrfaos().length, 0, 'o capital deles foi abatido em A, não se abate outra vez em B');
    assert.ok(!/sem hipoteca associada/.test(app.vCredits()));
    perto(B().outstanding, 100000, 0.001);
    // um pagamento que nunca teve hipoteca continua a aparecer, e esse é verdade
    app.db.transactions.push(app.normTx({ id: 't3', kind: 'loan', label: 'Prestação', amount: 421.6, propertyId: 'p1', date: `${ANO}-03-05` }));
    const o = app.creditosOrfaos();
    assert.equal(o.length, 1); assert.equal(o[0].l.id, 'b');
    igual(o[0].txs.map((t) => t.id), ['t3']);
    assert.match(app.vCredits(), /1 pagamento sem hipoteca associada/);
  });

  test('4: a divisão que o utilizador deu à renda automática sobrevive ao arranque', () => {
    casa([]);
    app.db.owners.push(app.normPerson({ id: 'o2', name: 'Bruno' }));
    app.prop('p1').ownerIds = ['o1', 'o2'];
    app.db.contracts.push(app.normContract({ id: 'c1', name: 'Bruno', propertyId: 'p1', rent: 800, payDay: 5, start: `${ANO - 1}-01-05` }));
    app.syncAllContractRecs();
    const rendaDe = () => app.db.recurring.find((x) => x.auto && x.tx.contractId === 'c1');
    const r = rendaDe();
    assert.ok(r, 'a renda automática nasce');
    r.tx.split = { mode: 'percent', parts: { o1: 70, o2: 30 } };
    r.tx.paidBy = 'o2'; r.tx.tags = ['Dedutível']; r.tx.notes = 'transferência do inquilino';
    r.tx.category = 'Rendas'; r.tx.sub = 'Renda em atraso';
    app.syncAllContractRecs(); app.syncAllContractRecs();
    const r2 = rendaDe();
    igual(r2.tx.split, { mode: 'percent', parts: { o1: 70, o2: 30 } }, 'a divisão fica');
    assert.equal(r2.tx.paidBy, 'o2');
    igual(r2.tx.tags, ['Dedutível']);
    assert.equal(r2.tx.notes, 'transferência do inquilino');
    assert.equal(r2.tx.sub, 'Renda em atraso', 'a subcategoria escolhida à mão fica');
    perto(r2.tx.amount, 800, 0.001);
    // o autoName funciona como nas prestações: acompanha o contrato até haver um nome dado à mão
    app.contract('c1').name = 'Bruno e Ana';
    app.syncAllContractRecs();
    assert.equal(rendaDe().name, 'Renda Bruno e Ana');
    rendaDe().name = 'A renda da Casa'; rendaDe().tx.label = 'A renda da Casa';
    app.contract('c1').name = 'Ana';
    app.syncAllContractRecs();
    assert.equal(rendaDe().name, 'A renda da Casa', 'o nome do utilizador não se perde');
    assert.equal(rendaDe().tx.contractId, 'c1', 'mas o contrato continua a acertar');
  });

  test('5: associar em bloco não conta a própria prestação (a fase da taxa da mista)', () => {
    casa([loan('a', { type: 'mista', rate: 2, fixedYears: 1, euribor: 4, spread: 1, start: haAnos(1) })]);
    registadas('a', 11);
    app.db.transactions.push(app.normTx({ id: 'orf', kind: 'loan', label: 'Prestação', amount: 500, propertyId: 'p1', date: hoje }));
    modais();
    app.associarOrfaos('p1', 'a');
    const t = app.db.transactions.find((x) => x.id === 'orf');
    assert.equal(t.loanId, 'a');
    perto(t.interest, 166.67, 0.02, 'a 12.ª ainda está na fase fixa (2 %), como se fosse confirmada uma a uma');
    perto(t.principal, 326.66, 0.05);
    perto(A().outstanding, 100000 - t.principal, 0.005);
    assert.equal(A()._paidOfs, undefined, 'o acerto do cálculo não fica gravado na hipoteca');
  });

  test('6: sem capital que chegue, nenhum pagamento fica com a distribuição cortada', () => {
    casa([loan('a', { outstanding: 300 })]);
    app.syncAllLoanRecs();
    const recId = recDe('a').id;
    [1, 2].forEach((i) => app.db.transactions.push(app.normTx({
      id: 't' + i, kind: 'loan', label: 'Prestação', amount: 421.6, propertyId: 'p1', date: `${ANO}-0${i}-05`,
    })));
    modais();
    let dito = ''; app.toast = (m) => { dito = m; };
    app.associarOrfaos('p1', 'a');
    assert.match(dito, /não cabe/);
    app.db.transactions.forEach((t) => {
      assert.equal(t.loanId, null, 'nenhum se associa');
      assert.equal(t.principal, undefined);
    });
    perto(A().outstanding, 300, 0.001);
    // com um pagamento que cabe ao cêntimo, associa-se e o crédito liquida-se; o Anular repõe o planeado que lá estava
    app.db.transactions = app.db.transactions.filter((t) => t.id === 't1');
    app.db.transactions[0].amount = 300.78;
    let desfazer = null;
    app.comDesfazer = (m, fn) => { dito = m; desfazer = fn; };
    app.associarOrfaos('p1', 'a');
    perto(app.db.transactions[0].principal, 300, 0.005);
    perto(A().outstanding, 0, 0.005);
    assert.equal(recDe('a'), undefined, 'liquidado, o planeado automático desaparece');
    desfazer();
    perto(A().outstanding, 300, 0.001);
    assert.equal(app.db.transactions[0].loanId, null);
    assert.ok(recDe('a'), 'e o planeado volta');
    assert.equal(recDe('a').id, recId, 'o mesmo, não um novo');
  });

  test('7: uma hipoteca liquidada recusa a confirmação rápida com a frase do formulário', () => {
    casa([loan('a', { outstanding: 0 })]);
    planeado({ kind: 'loan', label: 'Prestação A', amount: 421.6, propertyId: 'p1', loanId: 'a' });
    let dito = ''; app.toast = (m) => { dito = m; };
    app.quickConfirmRec('rm');
    assert.equal(app.db.transactions.length, 0, 'não regista nada');
    assert.match(dito, /Esta hipoteca já está paga: não é possível associar novos pagamentos\./);
    app.localStorage.setItem('gi_pend_shut', '0');   // o cartão só mostra as linhas quando está aberto
    const card = app.pendingCard(true);
    assert.match(card, /Hipoteca já paga/);
    assert.ok(!/quickConfirmRec/.test(card), 'e sem o botão de confirmar depressa');
  });
});

describe('as taxas escrevem-se com as casas decimais todas', () => {
  /* era um bug: os campos das taxas liam-se pelo num(), que trata três casas
     depois do separador como milhares (a regra certa para euros) — uma TAN
     «1,125» gravava 1125. Passaram a ler-se pelo numTaxa (formato.js). */
  test('«1,125» no formulário da hipoteca grava 1,125 — e os euros continuam a ler milhares', () => {
    casa([loan('a', { type: 'mista' })]);
    app.openModal = () => { const L = { el: { querySelector: () => null }, onSave: null }; app.modalStack.push(L); return L; };
    app.closeModal = () => { app.modalStack.pop(); };
    app.confirmModal = () => {};
    app.mortModal('p1', 'a');
    const el = (k) => app.document.getElementById('l_' + k + '_a');
    el('rate').value = '1,125';
    el('eur').value = '3,406';   // a Euribor publica-se com três casas: é o caso real
    el('spr').value = '0,85';
    el('fvar').value = '0,25';
    el('out').value = '250.000';   // dinheiro: aqui as três casas SÃO milhares
    el('years').value = '30';
    app.onSave();
    const l = A();
    igual(l.rate, 1.125, 'a taxa fixa não vira milhares');
    igual(l.euribor, 3.406, 'a Euribor com três casas fica inteira');
    igual(l.spread, 0.85, 'o spread lê a vírgula como decimal');
    igual(l.amortFeeVar, 0.25, 'a comissão variável é uma percentagem, não euros');
    igual(l.capitalInicio, 250000, 'e o capital continua a ler «250.000» como duzentos e cinquenta mil');
  });
});

describe('o cartão dos por confirmar e a página dos Créditos na linguagem de 2026-10', () => {
  /* um planeado por confirmar, com o cartão aberto (fechado não mostra linhas) */
  const pendente = (id, tx, extra = {}) => {
    app.db.recurring.push(app.normRec(Object.assign({ id, name: tx.label || 'Planeado', every: 'month', next: hoje, tx }, extra)));
    app.localStorage.setItem('gi_pend_shut', '0');
  };
  const classe = (html, c) => new RegExp('class="(?:[^"]*\\s)?' + c + '(?:\\s[^"]*)?"').test(html);

  test('cada linha diz o nome, onde e quando, o valor com a cor e o selo; Confirmar, Rever e o ⋯ — sem a borda nem o vermelho', () => {
    casa([]);
    pendente('rc', { kind: 'expense', label: 'Condomínio', amount: 85, propertyId: 'p1' }, { until: '2026-09-10' });
    pendente('rr', { kind: 'income', label: 'Renda', amount: 425, propertyId: 'p1' }, { next: '2026-09-01', until: '2026-09-03' });
    const card = app.pendingCard(true);
    assert.ok(!classe(card, 'pend') && !classe(card, 'late'), 'a borda colorida à esquerda saiu');
    assert.doesNotMatch(card, /btn[^"]*danger/, 'nenhum botão vermelho: nada aqui destrói');
    assert.match(card, /<h3>Por confirmar<\/h3><span class="badge red">1 em atraso<\/span>/);
    assert.match(card, /2 à espera/);
    assert.ok(card.indexOf("recView('rr')") < card.indexOf("recView('rc')"), 'as em atraso primeiro');
    assert.match(card, /Casa · entre 06\/09 e 10\/09/, 'de onde é e quando');
    assert.match(card, /plan-num neg">−85,00/, 'o que sai a laranja, com o sinal');
    assert.match(card, /plan-num pos">425,00/, 'o que entra a verde');
    assert.match(card, /<span class="badge">Por confirmar<\/span>/);
    assert.match(card, /<span class="badge red">Em atraso<\/span>/);
    assert.match(card, /class="btn sm primary" data-toca="dados" data-click="quickConfirmRec\('rc'\)"/);
    assert.match(card, /data-click="confirmRec\('rc'\)">Rever<\/button>/);
    assert.match(card, /id="menu_pend_rc"[\s\S]*skipRec\('rc'\)[^<]*><svg[\s\S]*?Silenciar avisos/);
    assert.doesNotMatch(card, /Recusar/, 'sem a nuvem não há recusar');
  });

  test('o «Recusar desta vez» e o «Preencher» da nuvem vão para o ⋯, e o fecho por omissão fica', () => {
    casa([]);
    app.CW = { rejectRec() {}, fillMissed() {} };
    pendente('rv', { kind: 'expense', label: 'Limpeza', amount: 30, propertyId: 'p1' }, { next: '2026-06-05' });
    const card = app.pendingCard(true);
    const menu = card.slice(card.indexOf('id="menu_pend_rv"'));
    assert.match(menu, /data-click="closePops\(\);CW\.rejectRec\('rv'\)"[^>]*>[\s\S]*?Recusar desta vez/);
    assert.match(menu, /CW\.fillMissed\('rv'\)[^>]*>[\s\S]*?Preencher 4 em falta/);
    assert.doesNotMatch(card.slice(0, card.indexOf('id="menu_pend_rv"')), /rejectRec/, 'fora do ⋯ não há recusar');
    app.localStorage.removeItem('gi_pend_shut');
    const fechado = app.pendingCard(true);
    assert.match(fechado, /toca para ver/);
    assert.doesNotMatch(fechado, /quickConfirmRec|rejectRec/, 'fechado só o cabeçalho');
    assert.match(fechado, /pendToggle\(\)/);
  });

  test('a lista dos planeados: a periodicidade e a próxima data, o selo da origem e os chips', () => {
    casa([loan('a')]);
    app.syncAllLoanRecs();
    app.db.recurring.push(app.normRec({ id: 'rm', name: 'Limpeza das escadas', every: 'month', next: '2026-10-05', muted: true,
      tx: { kind: 'expense', label: 'Limpeza das escadas', amount: 30, propertyId: 'p1' } }));
    const html = app.vRecurring();
    assert.match(html, /<span class="badge loan">da hipoteca<\/span>/);
    assert.match(html, /mensal, dia 5 · próxima 05\/10/);
    assert.match(html, /<span class="badge grey">personalizado<\/span><span class="badge grey">Silenciado<\/span>/);
    // o estado é um chip do vistas.js:lfCabeca, com quantos há em cada escolha
    assert.match(html, /<span class="mov-chip"><div class="sel" id="sel_lfc_lrec_st">[\s\S]*?<span id="lab_lfc_lrec_st">Estado<\/span>/);
    assert.match(html, /id="pop_lfc_lrec_st"[\s\S]*?<span>Todos os estados · 2<\/span>[\s\S]*?<span>Automáticos \(contratos, hipotecas e imóveis\) · 1<\/span>[\s\S]*?<span>Personalizados · 1<\/span>[\s\S]*?<span>Silenciados · 1<\/span>/);
    app.recChip('muted');
    const so = app.vRecurring();
    assert.match(so, /data-lp="rec:rm"/);
    assert.doesNotMatch(so, /data-lp="rec:(?!rm)/, 'só os silenciados');
    assert.doesNotMatch(html, /class="fab"/, 'o «Novo recorrente» vive no cabeçalho');
  });

  test('os Créditos: o resumo, o cartão (tipo, taxa, prestação, em dívida, por pagar), o fim da taxa fixa e o plano numa caixa que rola', () => {
    casa([loan('a', { type: 'mista', rate: 2, fixedYears: 1, euribor: 3, spread: 1, start: '2025-01-10' }), loan('b', { outstanding: 0 })]);
    registadas('a', 10);
    const html = app.vCredits();
    assert.match(html, /Em dívida · 1 hipoteca ativa/);
    assert.match(html, /mortView\('p1','a'\)/);
    assert.match(html, /<span class="badge loan">Mista<\/span>/);
    assert.match(html, /prestações por pagar/);
    assert.match(html, /depois: /, 'a prestação de depois da fase fixa');
    const f = app.credFimFixa(A());
    assert.ok(f && f.dias > 7 && f.dias <= 90, 'a fase fixa acaba dentro da janela: ' + JSON.stringify(f));
    assert.match(html, new RegExp('badge amber cred-selo">Taxa fixa acaba em ' + f.dias + ' dias'));
    assert.match(html, /amortModal\('p1','a'\)">Plano<\/button>/);
    assert.match(html, /id="credDetalhe"/, 'o painel do computador');
    assert.match(html, /Liquidadas <span class="small">· 1/, 'as liquidadas atrás de um botão');
    assert.match(html, /<span class="badge grey">Liquidada<\/span>/);
    assert.doesNotMatch(html, /class="fab"/);
    const anos = app.yearRows(A()).yrs, plano = app.planoLinhas(A());
    const toda = app.credTabela(A());
    assert.equal(plano.meses.length, 12);
    assert.equal((toda.match(/<tr>/g) || []).length, 1 + 12 + plano.anos.length, 'o cabeçalho, os doze meses e um ano por linha');
    assert.match(toda, /<tr class="cred-tab-grupo"><th scope="rowgroup" colspan="6"><span>Anos seguintes<\/span>/);
    const curta = app.credTabela(A(), 10);
    assert.equal((curta.match(/<tr>/g) || []).length, 1 + 12 + 10, 'os doze meses e os dez primeiros anos');
    assert.match(curta, new RegExp('cred-tab-fim[\\s\\S]*' + anos[anos.length - 1].yr + ': '));
    assert.match(curta, /^<div class="cred-plano" role="region"/);
  });

  test('o total do cabeçalho soma com o sinal das linhas: o que entra menos o que sai, com a cor e o −', () => {
    casa([]);
    pendente('rc', { kind: 'expense', label: 'Condomínio', amount: 85, propertyId: 'p1' });
    pendente('rr', { kind: 'income', label: 'Renda', amount: 425, propertyId: 'p1' });
    let card = app.pendingCard(true);
    assert.match(card, /<b class="num plan-pend-total pos">340,00/, '425 − 85, e não 510');
    pendente('rp', { kind: 'loan', label: 'Prestação', amount: 693.02, propertyId: 'p1' });
    pendente('rt', { kind: 'settle', label: 'Acerto', amount: 1000, propertyId: 'p1' });
    card = app.pendingCard(true);
    assert.match(card, /<b class="num plan-pend-total neg">−353,02/, 'a prestação subtrai e a transferência conta zero');
    perto(app.pendTotal(app.db.recurring), -353.02);
  });

  test('o plano ano a ano conta por ano civil: a primeira linha leva só as prestações até dezembro', () => {
    casa([loan('a')]);
    app.syncAllLoanRecs();
    recDe('a').next = '2026-10-05';
    const linhas = app.amort(A()).rows, anos = app.yearRows(A()).yrs;
    const cap = (de, ate) => linhas.slice(de, ate).reduce((s, r) => s + r.cap, 0);
    assert.equal(anos[0].yr, 2026);
    perto(anos[0].cap, cap(0, 3), 0.01, 'em 2026 só entram out, nov e dez');
    perto(anos[0].bal, linhas[2].bal, 0.01, 'a dívida a 31/12/2026');
    assert.equal(anos[1].yr, 2027);
    perto(anos[1].cap, cap(3, 15));
    // 360 prestações de out 2026 a set 2056: a última linha é a de 2056, com nove
    assert.equal(anos.length, 31);
    anos.forEach((y, i) => assert.equal(y.yr, 2026 + i, 'cada linha com o seu ano'));
    perto(anos[30].cap, cap(351, 360));
    assert.equal(anos[30].bal, 0);
    const curta = app.credTabela(A(), 10);
    assert.match(curta, /cred-tab-fim[\s\S]*2056: /, 'o «…» acaba no ano da última prestação');
  });

  test('sem os Planeados, a primeira prestação do plano é a deste mês', () => {
    casa([loan('a')]);
    app.definirServicosDesligados(['recurring']);
    try {
      const linhas = app.amort(A()).rows, anos = app.yearRows(A()).yrs;
      assert.equal(anos[0].yr, 2026);
      perto(anos[0].cap, linhas.slice(0, 4).reduce((s, r) => s + r.cap, 0), 0.01, 'set, out, nov e dez');
      assert.equal(anos[anos.length - 1].yr, 2056, '360 prestações de set 2026 a ago 2056');
    } finally { app.definirServicosDesligados([]); }
  });

  test('o resumo e o gráfico de todas somam pelo ano de cada linha: a hipoteca que só paga no ano seguinte deve tudo no fim deste', () => {
    casa([loan('a'), loan('b', { outstanding: 50000, years: 10 })]);
    app.syncAllLoanRecs();
    recDe('a').next = '2026-10-05';
    recDe('b').next = '2027-01-05';
    const d = app.credDividaPorAno([A(), B()]);
    assert.equal(d.anos[0], 2026);
    assert.equal(d.anos[d.anos.length - 1], 2056);
    perto(d.por[1][0], 50000, 0.01, 'B não paga nada em 2026');
    perto(d.por[1][1], app.yearRows(B()).yrs[0].bal, 0.01, 'o fim de 2027 de B é a primeira linha dela');
    assert.equal(d.por[1][d.anos.indexOf(2037)], 0, 'B acaba em dez 2036');
    perto(d.somas[0], app.yearRows(A()).yrs[0].bal + 50000);
    const p = app.prop('p1');
    const resumo = app.credResumo([{ p, l: A() }, { p, l: B() }]);
    assert.match(resumo, /de 2026 a 2056, a descer/);
    assert.match(resumo, /<span>2026<\/span><span>Dívida no fim de cada ano<\/span><span>2056<\/span>/);
    assert.equal((resumo.match(/<rect /g) || []).length, 31);
    assert.match(resumo, /<rect class="agora" x="1"/, 'a barra de 2026 acesa');
    let rot = null;
    app.cLine = (series, labels) => { rot = { labels: [...labels], total: [...series[series.length - 1].values] }; return ''; };
    app.openModal = () => {};
    app.amortModal('p1', '');
    assert.equal(rot.labels[0], '2026');
    assert.equal(rot.labels[rot.labels.length - 1], '2056');
    perto(rot.total[0], d.somas[0], 0.01, 'o total do gráfico de todas é o mesmo');
  });

  test('o painel do computador tem «Plano» (o plano inteiro e o gráfico); a ficha chama ao custo «Juros e selo»', () => {
    casa([loan('a'), loan('b', { outstanding: 0 })]);
    const p = app.prop('p1');
    const det = app.credDetalhe({ p, l: A() });
    assert.match(det, /cred-det-acoes">[\s\S]*data-click="amortModal\('p1','a'\)">Plano<\/button>/);
    assert.doesNotMatch(app.credDetalhe({ p, l: B() }), /amortModal/, 'uma liquidada não tem plano');
    assert.match(app.mortFicha('p1', 'a'), /Juros e selo até ao fim/);
    A().stampTax = false;
    const sem = app.mortFicha('p1', 'a');
    assert.match(sem, /Juros até ao fim/);
    assert.doesNotMatch(sem, /Juros e selo/);
  });

  test('com filtros, os vazios dos Planeados e dos Modelos são o vazio dos filtros; com um chip de estado os Modelos saem', () => {
    casa([]);
    app.recChip(''); app.lf('lrec').q = '';
    app.db.recurring.push(app.normRec({ id: 'rm', name: 'Limpeza', every: 'month', next: '2026-10-05', tx: { kind: 'expense', label: 'Limpeza', amount: 30, propertyId: 'p1' } }));
    app.db.templates.push(app.normTpl({ id: 'm1', name: 'Luz', tx: { kind: 'expense', label: 'Luz', amount: 30, propertyId: 'p1' } }));
    app.recChip('muted');
    const so = app.vRecurring();
    assert.ok(so.includes(app.vazioFiltro()), 'nenhum silenciado: o vazio com «Limpar filtros»');
    assert.doesNotMatch(so, /<h2>Modelos<\/h2>|plan-modelo/, 'um modelo não tem estado: a secção sai');
    app.recChip('manual');
    assert.match(app.vRecurring(), /<h2>Modelos<\/h2>[\s\S]*tplView\('m1'\)/, 'os modelos são todos personalizados');
    app.recChip('');
    app.lf('lrec').q = 'zzz';
    const f = app.vRecurring();
    assert.equal(f.split(app.vazioFiltro()).length - 1, 2, 'com a pesquisa, os dois vazios com «Limpar filtros»');
    app.lf('lrec').q = '';
  });

  test('na Agenda, um planeado de todos os imóveis diz de onde é, como nos Planeados', () => {
    casa([]);
    app.db.recurring.push(app.normRec({ id: 'rt', name: 'Seguro de responsabilidade', every: 'month', next: hoje,
      tx: { kind: 'expense', label: 'Seguro de responsabilidade', amount: 20, todos: true } }));
    app.db.recurring.push(app.normRec({ id: 'rc', name: 'Condomínio', every: 'month', next: hoje,
      tx: { kind: 'expense', label: 'Condomínio', amount: 55, propertyId: 'p1' } }));
    const html = app.calDiaPanel(hoje);
    assert.match(html, /Seguro de responsabilidade<\/p><p class="small num">Todos os imóveis · mensal<\/p>/);
    assert.match(html, /Condomínio<\/p><p class="small num">Casa · mensal<\/p>/);
  });
});
