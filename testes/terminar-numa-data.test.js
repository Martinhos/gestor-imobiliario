// KAN-577: terminar um contrato num dia escolhido, também num que ainda vem.
// O fim marcado vive em fisco.cessacao com o contrato ligado: até ao dia
// (inclusive) está em vigor, no dia seguinte está terminado, sem gravar nada.
// A folha do «Terminar», o plano das rendas, os prazos, o IRS, o email dos
// atrasos, mudar o dia, desistir, e o que não pode apagar o dia marcado.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, igual, repor } from './arnes.js';
import { ambiente, conta, casa, registo } from './lib/api.js';
import { atrasosPorPessoa, depoisDoFimDoContrato } from '../worker/src/lib/avisos-atraso.js';

const HOJE = '2026-11-17';
const FIM = '2027-01-15';
const app = carregarApp({ hoje: HOJE });
afterEach(() => repor(app));

const copia = (x) => JSON.parse(JSON.stringify(x));

/* Um imóvel arrendado, com a renda planeada ao dia 8 de cada mês.
   Recebe: extra (opcional) — campos do contrato (o fisco junta-se ao de omissão).
   Devolve: o contrato guardado. */
function monta(extra) {
  limpar(app);
  const e = Object.assign({}, extra || {});
  const fisco = Object.assign({ estado: 'declarado', finalidade: 'hp', numero: '1234567' }, e.fisco || {});
  delete e.fisco;
  app.db.owners = [app.normPerson({ id: 'O1', name: 'Rui' })];
  app.db.tenants = [app.normPerson({ id: 'T1', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Lisboa', use: 'investimento', ownerIds: ['O1'] })];
  app.db.contracts = [app.normContract(Object.assign({ id: 'C1', name: 'Ana · T2', propertyId: 'P1', tenantIds: ['T1'], rent: 1000,
    start: '2024-03-01', end: '2029-02-28', payDay: 8, autoRec: true, fisco }, e))];
  app.db.transactions = [];
  app.db.recurring = [];
  app.foldState = {};
  return app.db.contracts[0];
}

/* O dia em que a app vive passa a ser este, até ao fim do teste.
   Recebe: d — 'AAAA-MM-DD'.
   Devolve: nada. */
function noDia(d) {
  app.Date = class extends Date {
    constructor(...a) { if (a.length) super(...a); else super(d + 'T12:00:00'); }
  };
}

/* Um DOM que só conhece os ids do mapa; cada elemento fica o mesmo entre
   chamadas, para se ver o que a folha lhe muda.
   Recebe: valores — {id: valor}; true é uma caixa marcada.
   Devolve: {id: elemento}. */
function domCom(valores) {
  const els = {};
  for (const [id, v] of Object.entries(valores)) {
    els[id] = { value: v === true ? 'on' : String(v), checked: v === true, hidden: false, textContent: '', innerHTML: '', className: '', attrs: {},
      firstChild: { nodeValue: '' }, classList: { add() {}, remove() {} }, addEventListener() {}, focus() {}, scrollIntoView() {},
      getAttribute: () => '', setAttribute(n, x) { this.attrs[n] = x; }, removeAttribute(n) { delete this.attrs[n]; } };
  }
  app.document.getElementById = (id) => els[id] || null;
  return els;
}

/* As janelas e o ecrã de fora: guarda-se o que se abriu, disse e falhou.
   Devolve: {abertas: [{t, b, f}], avisos, erros, desfazer}. */
function semEcra() {
  const o = { abertas: [], avisos: [], erros: [], desfazer: [] };
  app.openModal = (t, b, f) => { o.abertas.push({ t, b: String(b || ''), f: String(f || '') }); return {}; };
  for (const n of ['closeModal', 'closeAllModals', 'render', 'buildNav', 'save', 'paintThumbs']) app[n] = () => {};
  app.confirmModal = (t, m, fn) => { fn(); };
  app.toast = (m) => { o.avisos.push(String(m)); };
  app.falhaCampo = (id, m) => { o.erros.push(id + ': ' + m); };
  app.comDesfazer = (m, restaurar) => { o.avisos.push(String(m)); o.desfazer.push(restaurar); };
  return o;
}

const ultima = (o) => o.abertas[o.abertas.length - 1];
const rotulos = (c) => copia(app.ctTerminarOuReativar(c).map((i) => i.label));
const naLista = (c) => app.ctLinha(c, app.prop('P1'), app.ctContextoDaLista());
const planeado = () => app.db.recurring.find((r) => r.tx && r.tx.contractId === 'C1');

describe('KAN-577: a folha do «Terminar» aceita um dia que ainda vem', () => {
  test('com hoje, a folha é a de sempre, e o campo vai até ao termo', () => {
    const o = semEcra();
    monta({ deposit: 1000 });
    app.endContract('C1');
    const f = ultima(o);
    assert.match(f.b, /Acabou a <span class="req">\*<\/span><input id="c_cesData" type="date" value="2026-11-17" min="2024-03-01" max="2029-02-28"/);
    assert.match(f.b, /deixa de contar para as rendas e as projeções\. O fim do contrato \(28\/02\/2029\) fica como está/);
    assert.match(f.b, /escolhe o dia em que vai acabar, até 28\/02\/2029\./);
    assert.match(f.b, /<div id="c_cesCaucao"><div class="form">[\s\S]*Já devolvi a caução/);
    assert.match(f.f, /class="btn danger" id="c_cesOk"[^>]*>Terminar</);
  });

  test('escolher um dia depois de hoje muda a pergunta, a frase, o botão e esconde a caução; voltar a hoje repõe', () => {
    semEcra();
    monta({ deposit: 1000 });
    app.endContract('C1');
    const els = domCom({ c_cesData: FIM, c_cesMot: '02', c_cesNota: '', c_cesMotDica: '', c_cesRot: '', c_cesFrase: '', c_cesDica: '', c_cesCaucao: '', c_cesOk: '' });
    app.ctCessacaoNota();
    assert.equal(els.c_cesRot.firstChild.nodeValue, 'Acaba a ');
    assert.match(els.c_cesFrase.textContent, /continua em vigor até 15\/01\/2027, com esse dia incluído\. No dia seguinte passa a terminado sozinho, e deixa de haver rendas planeadas\./);
    assert.equal(els.c_cesDica.textContent, 'Até lá podes mudar o dia, ou desistir, nas opções do contrato.');
    assert.equal(els.c_cesCaucao.hidden, true);
    assert.equal(els.c_cesOk.textContent, 'Marcar o fim');
    assert.equal(els.c_cesOk.className, 'btn primary');
    assert.equal(els.c_cesData.attrs.max, '2029-02-28');
    els.c_cesData.value = HOJE;
    app.ctCessacaoNota();
    assert.equal(els.c_cesRot.firstChild.nodeValue, 'Acabou a ');
    assert.equal(els.c_cesCaucao.hidden, false);
    assert.equal(els.c_cesOk.textContent, 'Terminar');
    assert.equal(els.c_cesOk.className, 'btn danger');
  });

  test('gravar um dia que ainda vem marca o fim e deixa o contrato ligado, sem devolver a caução', () => {
    const o = semEcra();
    monta({ deposit: 1000 });
    domCom({ c_cesData: FIM, c_cesMot: '02', c_cesDev: true, c_devAmt: '1000', c_devData: HOJE });
    app.ctTerminarOk('C1');
    const c = app.contract('C1');
    assert.deepEqual(o.erros, []);
    assert.equal(c.active, true);
    igual(copia(c.fisco.cessacao), { data: FIM, motivo: '02' });
    assert.equal(c.end, '2029-02-28', 'o termo não muda');
    assert.equal(app.db.transactions.length, 0);
    assert.equal(o.avisos.pop(), 'O contrato termina a 15/01/2027. Até lá continua em vigor.');
    o.desfazer.pop()();
    igual(copia(app.contract('C1').fisco.cessacao), { data: '', motivo: '' }, 'o Anular desmarca');
  });

  test('os erros: depois do termo, antes do início e sem motivo', () => {
    const o = semEcra();
    monta();
    domCom({ c_cesData: '2029-03-01', c_cesMot: '02' });
    app.ctTerminarOk('C1');
    assert.match(o.erros.pop(), /^c_cesData: O prazo do contrato acaba a 28\/02\/2029: .*«Renovar…»/);
    domCom({ c_cesData: '2024-02-01', c_cesMot: '02' });
    app.ctTerminarOk('C1');
    assert.match(o.erros.pop(), /^c_cesData: .*01\/03\/2024/);
    domCom({ c_cesData: FIM, c_cesMot: '' });
    app.ctTerminarOk('C1');
    assert.match(o.erros.pop(), /^c_cesMot: Escolhe o motivo/);
    assert.equal(app.contract('C1').fisco.cessacao.data, '', 'nada se gravou');
  });

  test('um contrato sem fim aceita qualquer dia depois de hoje', () => {
    const o = semEcra();
    monta({ end: '' });
    app.endContract('C1');
    assert.doesNotMatch(ultima(o).b, /id="c_cesData"[^>]* max=/);
    assert.equal(app.ctTerminar('C1', '2040-01-31', '02'), '');
    assert.equal(app.ctFimMarcado(app.contract('C1')), '2040-01-31');
  });

  test('com o termo passado e a renovação registada na folha, o dia vai até ao fim dela', () => {
    const o = semEcra();
    monta({ start: '2021-07-01', end: '2026-06-30' });
    const campos = { c_cesData: '2027-03-31', c_cesMot: '02', c_cesRenov: '1', c_cesRenFim: '2027-06-30' };
    const els = domCom(campos);
    assert.equal(app.ctTerminarMax(app.contract('C1')), '2027-06-30');
    app.ctTerminarOk('C1');
    assert.deepEqual(o.erros, []);
    assert.equal(app.ctFimMarcado(app.contract('C1')), '2027-03-31');
    monta({ start: '2021-07-01', end: '2026-06-30' });
    els.c_cesData.value = '2027-07-31';
    app.ctTerminarOk('C1');
    assert.equal(o.erros.pop(), 'c_cesData: A renovação vai até 30/06/2027: escolhe um dia até lá.');
    els.c_cesRenov.value = '0';
    assert.equal(app.ctTerminarMax(app.contract('C1')), '2026-06-30');
  });

  test('um dia passado e o de hoje terminam logo, com o contrato desligado', () => {
    semEcra();
    for (const d of ['2026-10-31', HOJE]) {
      monta();
      assert.equal(app.ctTerminar('C1', d, '02'), '');
      const c = app.contract('C1');
      assert.equal(c.active, false, d);
      assert.equal(app.ctEstado(c), 'terminado', d);
      assert.equal(app.ctFimMarcado(c), '', d);
    }
  });
});

describe('KAN-577: o estado vem da data', () => {
  test('em vigor na véspera e no próprio dia, terminado no dia seguinte, sem gravar nada', () => {
    semEcra();
    monta();
    app.ctTerminar('C1', FIM, '02');
    const c = app.contract('C1'), antes = copia(c);
    for (const [d, estado, marcado] of [['2027-01-14', 'ativo', FIM], [FIM, 'ativo', FIM], ['2027-01-16', 'terminado', '']]) {
      noDia(d);
      assert.equal(app.ctEstado(c), estado, d);
      assert.equal(app.ctAcabou(c), estado === 'terminado', d);
      assert.equal(app.ctFimMarcado(c), marcado, d);
      assert.equal(app.irsCessacao(c).data, estado === 'terminado' ? FIM : '', d);
    }
    igual(copia(c), antes);
  });

  test('a lista e a ficha dizem que termina, e a que dia', () => {
    semEcra();
    monta();
    app.ctTerminar('C1', FIM, '02');
    const c = app.contract('C1');
    assert.match(naLista(c), /Em vigor · termina a 15\/01\/2027/);
    const ficha = app.ctTopoDaFicha(c, app.prop('P1'), []);
    assert.match(ficha, /termina daqui a 59 dias/);
    assert.match(ficha, /Termina a 15\/01\/2027, antes do termo\. Até lá continua em vigor\./);
    noDia(FIM);
    assert.match(naLista(c), /Em vigor · termina hoje/);
    noDia('2027-01-16');
    assert.doesNotMatch(naLista(c), /Em vigor/);
    assert.match(app.ctTopoDaFicha(c, app.prop('P1'), []), /Acabou a 15\/01\/2027, antes do termo\./);
  });

  test('a ficha do imóvel, a da pessoa e as projeções contam com o dia marcado, e não com o termo', () => {
    semEcra();
    monta();
    const c = app.contract('C1');
    assert.match(app.imvLinhaContrato(c, '', ''), /até 28\/02\/2029/);
    assert.equal(app.mesesEmVigor(c, 2027), 12);
    app.ctTerminar('C1', FIM, '02');
    assert.match(app.imvLinhaContrato(c, '', ''), /termina a 15\/01\/2027/);
    assert.match(app.pesLinhaContrato(c, 'ativo'), /termina a 15\/01\/2027/);
    assert.equal(app.mesesEmVigor(c, 2027), 1, 'só janeiro');
    assert.equal(app.mesesEmVigor(c, 2028), 0);
    app.db.properties[0].use = 'proprio';
    assert.match(app.imvUsoProprioAviso(app.prop('P1')), /até 15\/01\/2027/);
    noDia('2027-01-16');
    assert.match(app.pesLinhaContrato(c, 'findo'), /terminou a 15\/01\/2027/);
  });

  test('o menu: terminar, depois mudar o dia ou desistir, e retomar quando acaba', () => {
    semEcra();
    monta();
    assert.deepEqual(rotulos(app.contract('C1')), ['Terminar contrato']);
    app.ctTerminar('C1', FIM, '02');
    assert.deepEqual(rotulos(app.contract('C1')), ['Mudar o dia em que termina', 'Já não termina']);
    noDia('2027-01-16');
    assert.deepEqual(rotulos(app.contract('C1')), ['Retomar contrato']);
  });

  test('os prazos: diz que acaba, e não pede oposição nem diz que se renova', () => {
    semEcra();
    monta({ start: '2024-05-01', end: '2027-04-30' });
    const doContrato = () => copia(app.prazosDe(app.today())).filter((x) => ['oposicao', 'fim', 'aumento'].includes(x.tipo));
    assert.ok(doContrato().some((x) => x.tipo === 'oposicao' || x.tipo === 'fim'), 'sem fim marcado há prazo a avisar');
    app.ctTerminar('C1', FIM, '02');
    noDia('2027-01-10');
    const p = doContrato();
    assert.deepEqual(p.map((x) => [x.tipo, x.alvo]), [['fim', FIM]]);
    assert.match(p[0].sub, /É o dia que marcaste/);
    noDia('2027-01-16');
    assert.deepEqual(doContrato(), []);
  });

  test('o IRS: a cessação só é um facto depois do dia, e os anos passados não mudam', () => {
    semEcra();
    const c = monta();
    const taxas = [2024, 2025, 2026].map((a) => app.irsTaxa(c, a).taxa);
    app.ctTerminar('C1', FIM, '01');
    const m = app.contract('C1');
    assert.equal(app.irsFimReal(m), '2029-02-28', 'à espera, vale o termo');
    assert.deepEqual([2024, 2025, 2026].map((a) => app.irsTaxa(m, a).taxa), taxas);
    noDia('2027-01-16');
    assert.equal(app.irsFimReal(m), FIM);
    igual(copia(app.irsCessacao(m)), { data: FIM, motivo: '01' });
    assert.deepEqual([2024, 2025].map((a) => app.irsTaxa(m, a).taxa), taxas.slice(0, 2));
  });
});

describe('KAN-577: as rendas planeadas', () => {
  test('param no mês do dia marcado, acompanham a mudança do dia e voltam quando se desiste', () => {
    const o = semEcra();
    monta();
    app.syncContractRec(app.contract('C1'));
    const fimAntes = planeado().end;
    planeado().tx.category = 'Outra renda';
    app.ctTerminar('C1', FIM, '02');
    assert.equal(app.ctFimDoPlano(app.contract('C1')), FIM);
    assert.equal(planeado().end.slice(0, 7), '2027-01');
    app.ctTerminar('C1', '2027-03-20', '02');
    assert.equal(planeado().end.slice(0, 7), '2027-03');
    app.ctNaoTermina('C1');
    const c = app.contract('C1');
    igual(copia(c.fisco.cessacao), { data: '', motivo: '' });
    assert.equal(app.ctEstado(c), 'ativo');
    assert.equal(planeado().end, fimAntes);
    assert.equal(planeado().tx.category, 'Outra renda');
    assert.equal(o.avisos.pop(), 'O contrato já não termina a 20/03/2027.');
    o.desfazer.pop()();
    assert.equal(app.ctFimMarcado(app.contract('C1')), '2027-03-20', 'o Anular volta a marcar');
    assert.equal(app.contract('C1').fisco.cessacao.motivo, '02');
    assert.equal(planeado().end.slice(0, 7), '2027-03');
  });

  test('um fim antes da próxima renda tira o planeado, e o Anular devolve-o tal como estava', () => {
    const o = semEcra();
    monta({ start: '2026-11-10' });
    app.syncContractRec(app.contract('C1'));
    assert.equal(planeado().next, '2026-12-08');
    planeado().tx.category = 'Outra renda';
    const antes = copia(planeado());
    app.ctTerminar('C1', '2026-11-30', '02');
    assert.equal(planeado(), undefined);
    o.desfazer.pop()();
    igual(copia(planeado()), antes);
  });
});

describe('KAN-577: nada apaga o dia marcado', () => {
  test('guardar, ler de novo e passar por outro aparelho', () => {
    semEcra();
    monta();
    app.ctTerminar('C1', FIM, '02');
    const lido = app.normContract(copia(app.contract('C1')));
    igual(copia(lido.fisco.cessacao), { data: FIM, motivo: '02' });
    assert.equal(lido.active, true);
    igual(copia(app.normContract(copia(lido))), copia(lido), 'ler duas vezes dá o mesmo');
  });

  test('editar o contrato guarda-o, e as datas não passam por cima dele', () => {
    const o = semEcra();
    monta();
    app.ctTerminar('C1', FIM, '02');
    app.cForm = app.normContract(copia(app.contract('C1')));
    domCom({ c_rent: '1100', c_start: '2024-03-01', c_end: '2029-02-28', c_active: true });
    app.ctSaver()();
    assert.deepEqual(o.erros, []);
    assert.equal(app.contract('C1').rent, 1100);
    igual(copia(app.contract('C1').fisco.cessacao), { data: FIM, motivo: '02' });
    app.cForm = app.normContract(copia(app.contract('C1')));
    domCom({ c_rent: '1100', c_start: '2024-03-01', c_end: '2026-12-31', c_active: true });
    app.ctSaver()();
    assert.match(o.erros.pop() || '', /^c_end: O contrato tem o fim marcado para 15\/01\/2027/);
    assert.equal(app.contract('C1').end, '2029-02-28');
  });

  test('depois do dia, o formulário abre desligado, e retomar apaga o dia', () => {
    semEcra();
    monta();
    app.ctTerminar('C1', FIM, '02');
    noDia('2027-01-16');
    app.ctModal('C1');
    assert.equal(app.cForm.active, false);
    assert.equal(app.irsCessacao(app.cForm).data, FIM);
    app.reactivateContract('C1');
    igual(copia(app.contract('C1').fisco.cessacao), { data: '', motivo: '' }, 'retomar apaga a cessação');
    assert.equal(app.ctEstado(app.contract('C1')), 'ativo');
  });
});

describe('KAN-577: o email dos planeados em atraso', () => {
  test('não cobra rendas de depois do dia marcado, e continua a cobrar as de antes', async () => {
    assert.equal(depoisDoFimDoContrato('2026-10-08', '2026-10-01'), true);
    assert.equal(depoisDoFimDoContrato('2026-10-01', '2026-10-01'), false, 'o próprio dia ainda é do contrato');
    assert.equal(depoisDoFimDoContrato('2026-10-08', ''), false);
    assert.equal(depoisDoFimDoContrato('2026-10-08', 'amanhã'), false);
    const env = ambiente();
    const D = await conta(env, 'Dona');
    await casa(env, D, 'h1', { name: 'Casa' });
    const renda = (ct, next) => ({ name: 'Renda', every: 'monthly', next, until: '', muted: false,
      tx: { kind: 'income', amount: 500, label: 'Renda', contractId: ct } });
    const contrato = (cessacao) => ({ propertyId: 'h1', active: true, start: '2024-01-01', end: '2029-12-31', fisco: { cessacao } });
    await registo(env, 'h1', 'contract', 'acabou', contrato({ data: '2026-09-15', motivo: '02' }), D);
    await registo(env, 'h1', 'contract', 'marcado', contrato({ data: '2026-12-31', motivo: '02' }), D);
    await registo(env, 'h1', 'contract', 'semfim', contrato({ data: '', motivo: '' }), D);
    await registo(env, 'h1', 'rec', 'r1', renda('acabou', '2026-10-08'), D);
    await registo(env, 'h1', 'rec', 'r2', renda('marcado', '2026-10-08'), D);
    await registo(env, 'h1', 'rec', 'r3', renda('semfim', '2026-10-08'), D);
    await registo(env, 'h1', 'rec', 'r4', renda('acabou', '2026-09-08'), D);
    const m = await atrasosPorPessoa(env, '2026-10-29');
    const linhas = [...(m.get(D.id) || new Map()).values()].map((a) => a.recId + '/' + a.data).sort();
    assert.deepEqual(linhas, ['r2/2026-10-08', 'r3/2026-10-08', 'r4/2026-09-08']);
  });
});
