// O que se lê nos Movimentos, nos Planeados e nos primeiros passos: as rendas
// em atraso contam-se uma a uma, um mês deixado vazio fica por pagar, e cada
// coisa tem um nome só (a auditoria de textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, carregarTudo, limpar, repor, igual } from './arnes.js';
import { ambiente, conta, casa, registo } from './lib/api.js';
import { atrasosPorPessoa, datasEmAtraso } from '../worker/src/lib/avisos-atraso.js';

const HOJE = '2026-12-10';
const app = carregarTudo({ hoje: HOJE });
afterEach(() => repor(app));
const base = carregarApp({ hoje: HOJE });
afterEach(() => repor(base));

const ESP = String.fromCharCode(160);
/* o texto que se lê num HTML: sem etiquetas, com os espaços normais */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').split(ESP).join(' ').replace(/\s+/g, ' ').trim();

/* Uma base com o imóvel P1, sem cargos, e o que pinta e grava calado. Os
   avisos ficam em a.__avisos.
   Recebe: a — o contexto.
   Devolve: nada. */
function monta(a) {
  limpar(a);
  a.definirServicosDesligados([]);
  if (a.CW) { a.CW.cargos = {}; a.CW.user = null; a.CW._fillQueue = []; a.CW._pulled = true; }
  a.modalStack.length = 0;
  a.localStorage.clear();
  a.db.owners = [a.normPerson({ id: 'eu', name: 'Eu' })];
  a.db.properties = [a.normProp({ id: 'P1', name: 'T2 Arroios', ownerIds: ['eu'], use: 'investimento' })];
  a.__avisos = [];
  ['render', 'buildNav', 'save', 'closeAllModals', 'closeModal'].forEach((n) => { a[n] = () => {}; });
  a.toast = (m) => { a.__avisos.push(m); };
  a.avisoComVer = (m) => { a.__avisos.push(m); };
}

/* Um contrato de 600 € desde 01/10/2026, com renda ao dia 8, e o planeado dele.
   Recebe: a — o contexto; extra (opcional) — campos do contrato.
   Devolve: {c, r}. */
function contrato(a, extra) {
  const c = a.normContract(Object.assign({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01', payDay: 8 }, extra));
  a.db.contracts = [c];
  a.syncContractRec(c);
  return { c, r: a.ctRecOf(c) };
}

/* A renda de um mês do contrato C1, registada.
   Recebe: a — o contexto; mes — 'AAAA-MM'; extra (opcional) — campos do movimento.
   Devolve: nada. */
function renda(a, mes, extra) {
  a.db.transactions.push(a.normTx(Object.assign({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1',
    propertyId: 'P1', date: mes + '-08', periodo: mes }, extra)));
}

/* Um planeado de despesa no P1.
   Recebe: a — o contexto; extra — os campos que mudam.
   Devolve: o planeado. */
function despesa(a, extra) {
  const r = a.normRec(Object.assign({ id: 'R1', name: 'Obra', every: 'once', next: '2026-12-01',
    tx: { kind: 'expense', category: 'Manutenção', label: 'Obra', amount: 85, propertyId: 'P1' } }, extra));
  a.db.recurring.push(r);
  return r;
}

describe('KAN-389: três rendas por pagar contam como três', () => {
  test('o cartão «Por confirmar» diz as três, o total e os meses', () => {
    monta(app);
    const { r } = contrato(app);
    assert.equal(r.next, '2026-10-08');
    app.localStorage.setItem('gi_pend_shut', '0');
    const t = lido(app.pendingCard(true));
    assert.match(t, /Por confirmar 3 rendas em atraso 1 800,00 € 3 à espera/);
    assert.match(t, /out, nov e dez por pagar · 1 800,00 €/);
    assert.match(t, /\+?600,00 € Em atraso/, 'a linha guarda o valor do que o Confirmar regista agora');
    assert.match(lido(app.recLinha(r)), /out, nov e dez por pagar · 1 800,00 €/);
    assert.match(lido(app.recFicha(r.id)), /Em atraso desde 08\/10\/2026 · out, nov e dez por pagar/);
    igual(app.recCracha(), { n: 3, aviso: false });
    assert.equal(app.recEmAtrasoTexto(app.recLate(), ['movimento', 'movimentos']), '3 rendas em atraso');
  });

  test('confirmar regista uma renda só, a de outubro, e ficam duas', () => {
    monta(app);
    const { r } = contrato(app);
    app.quickConfirmRec(r.id);
    assert.equal(app.db.transactions.length, 1);
    igual([app.db.transactions[0].periodo, app.db.transactions[0].amount, app.db.transactions[0].date], ['2026-10', 600, HOJE]);
    assert.equal(r.next, '2026-11-08');
    assert.match(lido(app.pendingCard(true)), /2 rendas em atraso 1 200,00 €/);
  });

  test('uma despesa que vence uma vez continua a ser uma', () => {
    monta(app);
    despesa(app);
    assert.match(lido(app.pendingCard(true)), /Por confirmar 1 em atraso −85,00 € 1 à espera/);
    assert.equal(app.recPorPagarTexto(app.db.recurring[0]), '');
    assert.equal(app.recEmAtrasoTexto(app.recLate(), ['movimento', 'movimentos']), '1 movimento em atraso');
  });

  test('com tudo em dia não há atraso nenhum', () => {
    monta(app);
    const { c } = contrato(app);
    ['2026-10', '2026-11', '2026-12'].forEach((m) => renda(app, m));
    app.syncContractRec(c);
    assert.equal(app.ctRecOf(c).next, '2027-01-08');
    assert.equal(app.pendingCard(true), '');
    assert.equal(app.recNEmAtraso(app.db.recurring), 0);
    igual(app.recCracha(), { n: 0, aviso: true });
  });

  test('a renda com o dia ainda dentro do prazo espera, e não está em atraso', () => {
    monta(app);
    const { r } = contrato(app, { payDayTo: 15 });
    igual(app.recDatasPorConfirmar(r), ['2026-10-08', '2026-11-08', '2026-12-08']);
    igual(app.recDatasEmAtraso(r), ['2026-10-08', '2026-11-08'], 'a de dezembro paga-se até dia 15');
    assert.match(lido(app.pendingCard(true)), /2 rendas em atraso 1 800,00 € 3 à espera/);
  });

  test('um mês já registado à mão não conta, e uma renda paga em parte conta o resto', () => {
    monta(app);
    const { r } = contrato(app);
    renda(app, '2026-11');
    igual(app.recDatasPorConfirmar(r), ['2026-10-08', '2026-12-08']);
    renda(app, '2026-12', { amount: 200, parcial: true });
    igual(app.recDatasPorConfirmar(r), ['2026-10-08', '2026-12-08']);
    assert.equal(app.recValorPorConfirmar(r), 1000);
  });

  test('só com os Planeados e sem a nuvem dá o mesmo', () => {
    monta(base);
    contrato(base);
    assert.equal(base.recNEmAtraso(base.recLate()), 3);
  });

  test('o email conta as mesmas datas', async () => {
    igual(datasEmAtraso({ every: 'month', next: '2026-10-08', until: '' }, HOJE), ['2026-10-08', '2026-11-08', '2026-12-08']);
    igual(datasEmAtraso({ every: 'month', next: '2026-10-08', until: '2026-10-15' }, HOJE), ['2026-10-08', '2026-11-08']);
    igual(datasEmAtraso({ every: 'month', next: '2026-08-31', until: '', end: '2026-10-31' }, HOJE), ['2026-08-31', '2026-09-30', '2026-10-31']);
    igual(datasEmAtraso({ every: 'once', next: '2026-12-01', until: '' }, HOJE), ['2026-12-01']);
    igual(datasEmAtraso({ every: 'month', next: '2027-01-08', until: '' }, HOJE), []);
    const env = ambiente();
    const D = await conta(env, 'Dona');
    await casa(env, D, 'h1', { name: 'T2 Arroios' });
    await registo(env, 'h1', 'rec', 'r1', { name: 'Renda', every: 'month', next: '2026-10-08', until: '', tx: { kind: 'income', label: 'Renda', amount: 600, contractId: 'C1' } }, D);
    await registo(env, 'h1', 'tx', 't1', { kind: 'income', category: 'Rendas', amount: 600, contractId: 'C1', date: '2026-12-02', periodo: '2026-11' }, D);
    const l = [...(await atrasosPorPessoa(env, HOJE)).get(D.id).values()].map((a) => a.linha);
    igual(l.map((x) => [x.data, x.montante, x.datas]), [['2026-10-08', 600, ['2026-10-08', '2026-12-08']]]);
  });
});

/* Regista o preenchimento de um planeado com estes valores escritos na janela.
   Recebe: r — o planeado; valores — um texto por linha ('' deixa-a vazia).
   Devolve: nada. */
function preencher(r, valores) {
  const antes = app.document.querySelectorAll, campos = valores.map((value) => ({ value }));
  app.document.querySelectorAll = (s) => (s === '#fill_lista input' ? campos : antes.call(app.document, s));
  try { app.CW.doFillMissed(r.id); } finally { app.document.querySelectorAll = antes; }
}
const registados = () => Array.from(app.db.transactions, (t) => t.periodo || t.date.slice(0, 7));

describe('KAN-388: um mês deixado vazio no preenchimento fica por pagar logo', () => {
  test('só outubro pago: novembro e dezembro ficam em atraso, e o arranque diz o mesmo', () => {
    monta(app);
    const { c, r } = contrato(app);
    assert.match(app.recRetroFaixa(), /vem de trás/);
    preencher(r, ['600', '', '']);
    igual(registados(), ['2026-10']);
    assert.equal(r.next, '2026-11-08');
    assert.match(lido(app.pendingCard(true)), /2 rendas em atraso 1 200,00 €/);
    assert.equal(app.recRetroFaixa(), '', 'a faixa não propõe como recebidos os meses que não foram pagos');
    app.syncContractRec(c);
    assert.equal(app.ctRecOf(c).next, '2026-11-08', 'recarregar não muda nada');
  });

  test('o primeiro mês vazio no meio dos outros: fica ele, e confirmá-lo não volta a pedir o que já está', () => {
    monta(app);
    const { r } = contrato(app);
    preencher(r, ['', '600', '600']);
    igual(registados(), ['2026-11', '2026-12']);
    assert.equal(r.next, '2026-10-08');
    assert.match(lido(app.pendingCard(true)), /1 renda em atraso 600,00 €/);
    app.quickConfirmRec(r.id);
    igual(registados(), ['2026-11', '2026-12', '2026-10']);
    assert.equal(r.next, '2027-01-08');
    assert.equal(app.pendingCard(true), '');
  });

  test('com todos preenchidos, tudo em dia', () => {
    monta(app);
    const { r } = contrato(app);
    preencher(r, ['600', '600', '600']);
    assert.equal(registados().length, 3);
    assert.equal(r.next, '2027-01-08');
    assert.equal(app.pendingCard(true), '');
  });

  test('uma despesa mensal: os últimos vazios ficam por confirmar; um vazio antes de um registado passa', () => {
    monta(app);
    const mensal = { every: 'month', next: '2026-10-01', desde: '' };
    preencher(despesa(app, mensal), ['85', '85', '']);
    assert.equal(app.db.recurring[0].next, '2026-12-01');
    monta(app);
    preencher(despesa(app, mensal), ['85', '', '85']);
    assert.equal(app.db.recurring[0].next, '2027-01-01', 'dezembro já está registado: não se pede outra vez');
  });

  test('uma despesa que vence uma vez regista-se e sai', () => {
    monta(app);
    preencher(despesa(app), ['85']);
    assert.equal(app.db.transactions.length, 1);
    assert.equal(app.db.recurring.length, 0);
  });

  test('a janela diz o que acontece a um mês vazio', () => {
    monta(app);
    const { r } = contrato(app);
    let corpo = '';
    app.openModal = (t, b) => { corpo = b; };
    app.CW.fillMissed(r.id);
    assert.match(lido(corpo), /Se um mês não foi pago, deixa-o vazio: fica por pagar\./);
  });
});

/* A lista dos primeiros passos, com sessão.
   Recebe: perfil (opcional) — a minha ficha de proprietário.
   Devolve: o HTML do cartão. */
function jornada(perfil) {
  app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt', token: 't' };
  app.CW._esperaFim = 1;
  if (perfil) app.db.owners.push(app.normPerson(Object.assign({ id: 'EU' }, perfil)));
  return app.jornadaInicial();
}

describe('KAN-387: o passo dos movimentos leva aonde está a renda por confirmar', () => {
  test('com uma renda por confirmar, diz de que mês é e abre os Planeados', () => {
    monta(app);
    contrato(app);
    const h = jornada({ name: 'Eu', nif: '123456789' });
    assert.match(lido(h), /Confirma a renda de outubro Está à tua espera nos Planeados\. Os números da Visão geral saem do que confirmas\. Ir para os planeados/);
    assert.match(h, /data-click="go\('recurring'\)">Ir para os planeados/);
  });

  test('sem nada por confirmar, leva aos Movimentos, como sempre', () => {
    monta(app);
    contrato(app, { start: '2027-02-01' });
    const h = jornada({ name: 'Eu', nif: '123456789' });
    assert.match(lido(h), /Confirma os primeiros movimentos É daqui que saem os números da Visão geral\. Ir para os movimentos/);
    assert.match(h, /data-click="go\('transactions'\)">Ir para os movimentos/);
  });

  test('uma despesa por confirmar leva aos Planeados, sem falar de renda', () => {
    monta(app);
    contrato(app, { start: '2027-02-01' });
    despesa(app);
    const h = jornada({ name: 'Eu', nif: '123456789' });
    assert.match(lido(h), /Confirma os primeiros movimentos Está à tua espera nos Planeados\./);
    assert.match(h, /data-click="go\('recurring'\)"/);
  });
});

describe('KAN-389: por baixo do contrato contam-se os meses, e não o planeado', () => {
  test('três meses por pagar da mesma renda são três', () => {
    monta(app);
    contrato(app);
    const r = app.normRec({ id: 'R9', name: 'Renda', next: '2026-08-08', every: 'month', tx: { kind: 'income', amount: 800, propertyId: 'P1', category: 'Rendas' } });
    app.db.recurring.push(r);
    const n = app.recNPorConfirmar([r]);
    assert.ok(n >= 2, 'há mais do que um mês por pagar: ' + n);
    assert.match(app.pendBlock([r]), new RegExp('>' + n + ' movimentos por confirmar<'));
  });
});

describe('KAN-386: o perfil fica feito com o nome, e o NIF está à vista', () => {
  test('com o nome e sem NIF, o passo está feito e diz o que falta', () => {
    monta(app);
    const h = jornada({ name: 'Eu' });
    assert.match(h, /<li class="jornada-passo feito"><span class="jornada-n" role="img" aria-label="Feito">[\s\S]*?Preenche o teu perfil/);
    assert.match(lido(h), /Nome preenchido\. O NIF entra nos contratos e no IRS: preenche-o quando quiseres\./);
  });

  test('sem nome na conta, o email no lugar dele não conta como nome', () => {
    monta(app);
    app.db.owners.push(app.normPerson({ id: 'EU', name: 'eu@exemplo.pt' }));
    app.CW.user = { id: 'EU', name: '', email: 'eu@exemplo.pt', token: 't' };
    app.CW._esperaFim = 1;
    const h = app.jornadaInicial();
    assert.match(h, /<li class="jornada-passo atual" aria-current="step">[\s\S]*?Preenche o teu perfil/);
    assert.doesNotMatch(lido(h), /Nome preenchido/);
    app.db.owners[app.db.owners.length - 1].name = 'Eu';
    assert.match(lido(app.jornadaInicial()), /Nome preenchido/, 'com o nome escrito no perfil, fica feito');
  });

  test('sem perfil nenhum, continua por fazer', () => {
    monta(app);
    assert.match(jornada(), /<li class="jornada-passo atual" aria-current="step">[\s\S]*?Preenche o teu perfil/);
  });

  test('no meu perfil o NIF vem antes da «Identificação», com a razão; na ficha de outra pessoa fica dentro dela', () => {
    monta(app);
    app.CW.user = { id: 'EU', name: 'Eu', email: 'eu@exemplo.pt', token: 't' };
    app.db.owners.push(app.normPerson({ id: 'EU', name: 'Eu' }), app.normPerson({ id: 'O2', name: 'Rui' }));
    let corpo = '';
    app.openModal = (t, b) => { corpo = b; };
    app.personModal('owner', 'EU');
    assert.ok(corpo.indexOf('id="pe_nif"') < corpo.indexOf('Identificação'), 'à vista');
    assert.equal(corpo.split('id="pe_nif"').length, 2, 'uma vez só');
    assert.match(lido(corpo), /Entra nos contratos e no IRS\. Se não o tens à mão, preenche-o depois\./);
    assert.match(corpo, /id="pe_nif" value="" placeholder="Ex: 123456789"/);
    app.personModal('owner', 'O2');
    assert.ok(corpo.indexOf('id="pe_nif"') > corpo.indexOf('Identificação'));
    assert.match(corpo, /id="pe_nif" value="" placeholder="Opcional"/);
  });
});

describe('KAN-407: a dica da renda diz uma regra só sobre o ano do IRS', () => {
  const dica = (campos) => {
    monta(app);
    contrato(app);
    app.db.recurring = [];
    app.txModo = { modo: 'tx' };
    app.tForm = app.normTx(Object.assign({ kind: 'income', category: 'Rendas', propertyId: 'P1', contractId: 'C1', date: HOJE }, campos));
    return lido(app.txFiscoSect());
  };
  test('na renda em atraso, o mês e a data servem para coisas diferentes', () => {
    const t = dica({ sub: 'Renda em atraso' });
    assert.match(t, /O mês diz de quando é a renda: se for de um ano anterior, entra nas rendas de anos anteriores\. A data é o dia em que a renda entrou, e decide em que ano do IRS conta\./);
    assert.doesNotMatch(t, /ano certo|Sem mês/);
  });
  test('nas outras, sem mês conta o da data', () => {
    assert.match(dica({ sub: 'Renda mensal' }), /Sem mês, conta o mês da data\. A data é o dia em que a renda entrou, e decide em que ano do IRS conta\./);
  });
});

describe('KAN-406: cada data de um planeado diz o que é', () => {
  test('os três rótulos e a dica', () => {
    monta(app);
    app.txModo = { modo: 'rec', every: 'month', until: '', recEnd: '' };
    app.tForm = app.normTx({ kind: 'expense', date: HOJE });
    const h = app.recSect();
    igual([...h.matchAll(/<label>([^<]*)<input id="(\w+)"/g)].map((m) => [m[1], m[2]]),
      [['Previsto para', 't_date'], ['Em atraso depois de', 't_until'], ['Termina a (opcional)', 't_recEnd']]);
    assert.match(lido(h), /No dia previsto, a app pede que o confirmes\. Sem data em «Em atraso depois de», fica em atraso no dia seguinte\. Depois de «Termina a», deixa de se repetir\./);
    // a dica diz a verdade: sem a segunda data, o atraso começa no dia seguinte
    const r = despesa(app, { every: 'month', next: HOJE, until: '' });
    assert.equal(app.recIsLate(r), false);
    r.next = '2026-12-09';
    assert.equal(app.recIsLate(r), true);
  });
});

describe('KAN-328: a subcategoria por escolher diz se faz falta', () => {
  test('no Condomínio é opcional; nos Seguros escolhe-se, e a dica diz porquê', () => {
    monta(app);
    app.txModo = { modo: 'tx' };
    const corpo = (category) => { app.tForm = app.normTx({ kind: 'expense', propertyId: 'P1', category, date: HOJE }); return app.txBody(); };
    // sem contrato, a dica diz antes que não conta no IRS, e porquê (KAN-416)
    assert.match(lido(corpo('Seguros')), /Não conta no IRS: o imóvel não tem contrato nem rendas em/);
    contrato(app);
    const cond = corpo('Condomínio'), seg = corpo('Seguros');
    assert.match(cond, /<label>Subcategoria \(opcional\)/);
    assert.match(lido(cond), /Sem subcategoria/);
    assert.match(seg, /<label>Subcategoria</);
    assert.match(lido(seg), /Escolhe a subcategoria[\s\S]*A subcategoria decide a coluna do Anexo F: escolhe-a, ou escolhe a coluna\./);
    assert.doesNotMatch(cond + seg, /indiferente|— escolhe —/);
  });
});

describe('KAN-311: a hipoteca chama-se hipoteca, e o tipo guardado é o mesmo', () => {
  test('o nome do tipo no formulário, na ficha, no «+» e nos filtros', () => {
    monta(app);
    app.txModo = { modo: 'tx' };
    app.tForm = app.normTx({ kind: 'loan', propertyId: 'P1', date: HOJE });
    const h = app.txTipoSegm(app.tForm);
    assert.match(h, /aria-checked="true" class="on prest" aria-label="Pagamento da hipoteca" title="Pagamento da hipoteca" data-toca="rascunho" data-click="txMudaTipo\('loan'\)">Hipoteca</);
    assert.equal(app.nomeDoTipo('loan'), 'Hipoteca');
    assert.equal(app.txNewWord('loan') + app.txTypeName('loan'), 'Novo pagamento da hipoteca');
    assert.equal(app.TX_TYPES.find((x) => x[0] === 'loan')[2], 'Pagamento da hipoteca');
    assert.equal(app.TX_FILTRO_TIPOS.find((x) => x[0] === 'loan')[1], 'Pagamentos da hipoteca');
    assert.equal(app.tForm.kind, 'loan', 'o guardado não muda');
  });
  test('um empréstimo recebido registado como receita diz quando se usa o outro tipo', () => {
    monta(app);
    app.txModo = { modo: 'tx' };
    app.tForm = app.normTx({ kind: 'income', category: 'Empréstimos recebidos', propertyId: 'P1', date: HOJE });
    assert.match(lido(app.txBody()), /Se tens de o devolver a uma pessoa, escolhe antes o tipo/);
    app.tForm = app.normTx({ kind: 'income', category: 'Rendas', propertyId: 'P1', date: HOJE });
    assert.doesNotMatch(lido(app.txBody()), /Se tens de o devolver/);
  });
});

describe('KAN-310: o modo das partes chama-se «Partes à escolha», e o guardado não muda', () => {
  test('nos dois seletores, no resumo e no aviso da permilagem', () => {
    monta(app);
    for (const modos of [app.SPLIT_MODES, app.PSPLIT_MODES]) {
      const m = modos.find((x) => x[0] === 'pct');
      assert.equal(m[1], 'Partes à escolha');
      assert.match(m[2], /^quem tem 2 (paga|leva) o dobro de quem tem 1 \(2 e 1 → 2\/3 e 1\/3\)$/);
      for (const id of ['percent', 'amount']) assert.match(modos.find((x) => x[0] === id)[2], /; têm de somar/);
      assert.doesNotMatch(JSON.stringify(modos), /a definir|devem somar/);
    }
    assert.equal(app.splitLabel({ split: { mode: 'pct', parts: { A: 2, B: 1 } } }), 'por partes à escolha');
    assert.equal(app.normTx({ kind: 'expense', split: { mode: 'pct', parts: { A: 2, B: 1 } } }).split.mode, 'pct');
  });
});

describe('KAN-303: um movimento que não se divide pelos imóveis diz o que fazer', () => {
  test('sem falar de ids, e a base fica como estava', () => {
    monta(app);
    app.db.properties = ['P1', 'P2'].map((id) => app.normProp({ id, name: id, ownerIds: [] }));
    app.db.transactions = [app.normTx({ id: app.parteId('T1', 'P2'), kind: 'expense', propertyId: 'P2', amount: 5, date: HOJE })];
    const r = app.partirMovimento(app.normTx({ id: 'T1', kind: 'expense', todos: true, amount: 100, date: HOJE }));
    assert.equal(r.erro, 'Não foi possível dividir este movimento pelos imóveis. Nada ficou gravado: regista-o de novo.');
    assert.equal(app.db.transactions.length, 1);
  });
});

describe('KAN-299: o empréstimo de uma pessoa tem um par de nomes, o mesmo em todo o lado', () => {
  test('no formulário, na ficha, no «+» e nos dois filtros', () => {
    monta(app);
    app.txModo = { modo: 'tx' };
    app.tForm = app.normTx({ kind: 'owed', propertyId: 'P1', date: HOJE, creditor: 'Pai' });
    const h = lido(app.txBody());
    assert.match(h, /Empréstimo recebido alguém me emprestou Devolução de empréstimo devolvo a essa pessoa/);
    assert.match(h, /Primeiro empréstimo de Pai\./);
    assert.equal(app.txNewWord('owed') + app.txTypeName('owed'), 'Novo empréstimo recebido');
    assert.equal(app.txNewWord('repay') + app.txTypeName('repay'), 'Nova devolução de empréstimo');
    igual(['owed', 'repay', 'debt'].map((k) => app.nomeDoTipo(k)), ['Empréstimo recebido', 'Devolução de empréstimo', 'Empréstimos']);
    const nos = (k) => app.TX_FILTRO_TIPOS.find((x) => x[0] === k)[1];
    igual([nos('owed'), nos('repay')], ['Empréstimos recebidos', 'Devoluções de empréstimos']);
    despesa(app);
    const planeados = lido(app.vRecurring());
    assert.match(planeados, /Empréstimos recebidos/);
    assert.match(planeados, /Devoluções de empréstimos/);
    assert.doesNotMatch(h + planeados, /Dívidas? (recebida|paga)|Pagamentos? de dívida/);
  });
});

describe('KAN-389: fora dos Planeados contam-se as mesmas datas', () => {
  /* O contrato de três meses por receber, com a nuvem calada.
     Devolve: o imóvel P1. */
  const tresMeses = () => {
    monta(app);
    contrato(app);
    app.db.settings.notifLidoAte = null;
    return app.db.properties[0];
  };

  test('o número do sino e a janela «Pede atenção»', () => {
    tresMeses();
    assert.equal(app.notifConta(), 3);
    const t = lido(app.atencaoCorpo().corpo);
    assert.match(t, /Por confirmar 3 /, 'o chip');
    assert.match(t, /3 · 3 rendas em atraso · 1 800,00 €/);
    assert.match(t, /out, nov e dez por pagar · 1 800,00 €/);
  });

  test('o selo do cartão na lista dos Imóveis e o cartão da ficha', () => {
    const p = tresMeses();
    assert.equal(lido(app.imvSeloPendentes(app.recActive())), '3 rendas em atraso');
    const t = lido(app.imvPorConfirmar(p, app.cargoDe(p.id)));
    assert.match(t, /^Por confirmar 3 /);
    assert.match(t, /out, nov e dez por pagar · 1 800,00 €/);
  });

  test('a linha da Visão geral e o cartão da Agenda', () => {
    tresMeses();
    assert.match(lido(app.pedeAtencao()), /3 por confirmar 3 rendas em atraso · 1 800,00 €/);
    assert.match(lido(app.vCalendar()), /Por confirmar 3 rendas em atraso/);
  });

  test('uma data só diz-se como sempre, sem os meses', () => {
    monta(app);
    despesa(app);
    assert.equal(lido(app.imvSeloPendentes(app.recActive())), '1 em atraso');
    const t = lido(app.atencaoCorpo().corpo);
    assert.match(t, /1 · 1 em atraso · 85,00 €/);
    assert.doesNotMatch(t, /por pagar/);
  });
});

describe('KAN-387: a Visão geral sem movimentos mostra o que pede atenção', () => {
  test('por cima dos primeiros passos; e nada quando não há nada a pedir', () => {
    monta(app);
    contrato(app);
    const h = app.vDashboard();
    assert.ok(h.includes('<!--jornada-->'), 'é a vista dos primeiros passos');
    const t = lido(h);
    assert.ok(t.indexOf('3 por confirmar') > -1, 'as rendas por confirmar estão à vista');
    assert.ok(h.indexOf('por confirmar') < h.indexOf('class="card jornada') || h.indexOf('class="card jornada') < 0);
    monta(app);
    assert.doesNotMatch(lido(app.vDashboard()), /por confirmar/);
  });
});
