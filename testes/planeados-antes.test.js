// Um planeado confirma-se também antes do dia previsto (KAN-557, decisão do
// Martinho a 2026-12-19). Na ficha do planeado o rodapé diz «Confirmar»
// sempre que posso confirmar, e o «Editar» vai para o menu ⋯; o «Rever e
// confirmar» e o «Confirmar e emiti o recibo» do menu seguem a mesma regra.
// O que o rodapé e o menu fazem vive em planeados-confirmar-ficha.test.js.
// O movimento fica com a data de hoje (no formulário editável, nunca depois
// de hoje) e o mês previsto, e o planeado passa à ocorrência a seguir ao dia
// previsto. O «devido» não muda: a Agenda, o número da barra e os atrasos
// não contam os de antes do dia. No IRS a renda conta no ano em que se
// recebe (D22, N146): a de janeiro confirmada em dezembro é do ano de
// dezembro, sem perguntar o dia. Cada defeito tem aqui pelo menos um assert
// que falhava antes.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor, igual } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const jan = carregarApp({ hoje: '2027-01-20' });
afterEach(() => repor(jan));
const dez = carregarApp({ hoje: '2026-12-20' });
afterEach(() => repor(dez));
const cedo = carregarApp({ hoje: '2027-01-05' });
afterEach(() => repor(cedo));

/* espera que corra o que a app deixou para depois (as perguntas do Confirmar
   abrem depois de quem o chamou acabar) */
const tique = () => new Promise((r) => setTimeout(r, 0));

/* Uma conta com um imóvel meu, um inquilino e o contrato C1 declarado
   (1 000 €/mês, ao dia 8), com as janelas numa pilha observável e o que pinta
   e grava calado. Os avisos ficam em a.__avisos.
   Recebe: a — o contexto.
   Devolve: {c, janelas} — o contrato e as janelas abertas. */
function monta(a) {
  limpar(a);
  a.definirServicosDesligados([]);
  if (a.CW) { a.CW.cargos = {}; a.CW.user = null; a.CW._fillQueue = []; }
  a.modalStack.length = 0;
  const janelas = janelasFalsas(a, 'render', 'buildNav', 'save', 'refreshDetail');
  const avisos = [];
  a.toast = (m) => { avisos.push(m); };
  a.avisoComVer = (m) => { avisos.push(m); };
  a.__avisos = avisos;
  a.db.owners.push(a.normPerson({ id: 'eu', name: 'Eu' }));
  a.db.tenants.push(a.normPerson({ id: 't1', name: 'Inquilino', nif: '123456789' }));
  a.db.properties.push(a.normProp({ id: 'p1', name: 'T2 Arroios', ownerIds: ['eu'], use: 'investimento' }));
  const c = a.normContract({ id: 'C1', name: 'C1', propertyId: 'p1', tenantIds: ['t1'], rent: 1000, payDay: 8,
    start: '2025-01-01', active: true, fisco: { estado: 'declarado', numero: '999', finalidade: 'hp' } });
  a.db.contracts.push(c);
  return { c, janelas };
}

/* as rendas do contrato C1 de um mês a outro, cada uma no dia 8 do seu mês */
function rendas(a, de, ate) {
  let [y, m] = de.split('-').map(Number);
  for (;;) {
    const mes = y + '-' + String(m).padStart(2, '0');
    if (mes > ate) break;
    a.db.transactions.push(a.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 1000, contractId: 'C1',
      propertyId: 'p1', date: mes + '-08', recibo: true }));
    m++; if (m > 12) { m = 1; y++; }
  }
}

/* Um planeado de despesa no imóvel p1.
   Recebe: a — o contexto; extra — o que muda no planeado.
   Devolve: o planeado. */
function despesa(a, extra) {
  const r = a.normRec(Object.assign({ id: 'R1', name: 'Limpeza', every: 'month', next: '2027-02-05',
    tx: { kind: 'expense', category: 'Manutenção', label: 'Limpeza', amount: 30, propertyId: 'p1' } }, extra || {}));
  a.db.recurring.push(r);
  return r;
}

/* A ficha de um planeado, sem a abrir: o descritor que o recView dá ao
   abrirFicha, com o menu como a lista dos itens.
   Recebe: a — o contexto; id — o id do planeado.
   Devolve: {rodape, act, menu, corpo} — o rótulo e a ação do rodapé (ou null),
   os rótulos do menu e o HTML do corpo. */
function ficha(a, id) {
  let o = null;
  a.abrirFicha = (x) => { o = x; };
  a.menu = (nome, itens) => itens;
  a.recView(id);
  const itens = o.menu() || [];
  return { rodape: o.editar ? o.editar.rotulo : null, act: o.editar ? o.editar.act : '', menu: Array.from(itens, (x) => x.label), corpo: o.corpo() };
}

/* o total das rendas num ano da Declaração */
const rendasDoAno = (a, ano) => a.resumoFiscal(ano, 'eu').totais.rendas;

describe('KAN-557 · a ficha de um planeado antes do dia previsto', () => {
  test('a renda de fevereiro a 20 de janeiro: o rodapé diz Confirmar, e o Editar vai para o menu', () => {
    const { c } = monta(jan);
    rendas(jan, '2025-01', '2027-01');
    jan.syncAllContractRecs();
    const r = jan.ctRecOf(c);
    assert.equal(r.next, '2027-02-08', 'o planeado pede a renda de fevereiro');
    const f = ficha(jan, r.id);
    assert.equal(f.rodape, 'Confirmar');
    assert.equal(f.act, `quickConfirmRec('${r.id}')`, 'o rodapé confirma logo');
    assert.deepEqual(f.menu, ['Rever e confirmar', 'Confirmar e emiti o recibo', 'Silenciar', 'Editar', 'Apagar']);
    assert.match(f.corpo, /Em dia/, 'o Estado continua «Em dia»');
    assert.match(f.corpo, /Ainda não chegou o dia previsto\. Se já está pago, confirmar regista o movimento com a data de hoje, e o planeado passa para 08\/03\/2027\./);
  });

  test('o devido fica como estava, sem a linha de antes do dia', () => {
    const { c } = monta(jan);
    rendas(jan, '2025-01', '2026-12');
    jan.syncAllContractRecs();
    const r = jan.ctRecOf(c);
    assert.equal(r.next, '2027-01-08');
    const f = ficha(jan, r.id);
    assert.equal(f.rodape, 'Confirmar');
    assert.ok(f.menu.includes('Editar') && f.menu.includes('Rever e confirmar'), f.menu.join(' | '));
    assert.doesNotMatch(f.corpo, /Ainda não chegou o dia previsto/);
  });

  test('o que termina ao confirmar diz que chega ao fim', () => {
    monta(jan);
    const r = despesa(jan, { every: 'once' });
    assert.match(ficha(jan, r.id).corpo, /e o planeado chega ao fim\./);
  });

  test('quem não pode confirmar fica como hoje: o Editar no rodapé, e nada de Confirmar', () => {
    monta(jan);
    const r = despesa(jan);
    jan.window.CW = Object.assign(jan.window.CW || {}, { user: { id: 'eu' }, cargos: { p1: { dono: false, perms: ['rec.add'] } }, pessoas: {} });   // sem «Adicionar movimentos»
    const f = ficha(jan, r.id);
    assert.equal(f.rodape, 'Editar');
    assert.ok(!f.menu.some((x) => /Confirmar/.test(x)), f.menu.join(' | '));
    assert.doesNotMatch(f.corpo, /Ainda não chegou o dia previsto/);
  });

  test('depois da venda do imóvel também não', () => {
    monta(jan);
    jan.prop('p1').vendido = '2027-01-25';
    const r = despesa(jan);
    const f = ficha(jan, r.id);
    assert.equal(f.rodape, 'Editar');
    assert.ok(!f.menu.some((x) => /Confirmar/.test(x)), f.menu.join(' | '));
  });

  test('o devido não muda: o de antes do dia não conta na barra, na Agenda nem nos atrasos', () => {
    monta(jan);
    const r = despesa(jan);
    assert.equal(jan.recPorConfirmar(r), false);
    assert.equal(jan.recPodeConfirmarJa(r), true);
    assert.equal(jan.recPending().length, 0);
    assert.equal(jan.recActive().length, 0);
    assert.equal(jan.recIsLate(r), false);
  });
});

describe('KAN-557 · confirmar antes do dia previsto', () => {
  test('o Confirmar do rodapé: a data de hoje, o mês previsto, e o planeado passa à de março', () => {
    const { c } = monta(jan);
    rendas(jan, '2025-01', '2027-01');
    jan.syncAllContractRecs();
    const r = jan.ctRecOf(c);
    assert.equal(ficha(jan, r.id).act, `quickConfirmRec('${r.id}')`, 'é o do rodapé da ficha');
    const n = jan.db.transactions.length;
    jan.quickConfirmRec(r.id);
    assert.equal(jan.db.transactions.length, n + 1);
    const t = jan.db.transactions.at(-1);
    igual({ date: t.date, periodo: t.periodo }, { date: '2027-01-20', periodo: '2027-02' });
    assert.equal(jan.ctRecOf(c).next, '2027-03-08', 'a de março, e não a de fevereiro outra vez nem a de 20 de fevereiro');
    jan.syncAllContractRecs();
    assert.equal(jan.ctRecOf(c).next, '2027-03-08', 'o arranque seguinte não a faz recuar');
  });

  test('uma despesa com janela avança a partir do dia previsto, com a mesma largura', () => {
    monta(jan);
    const r = despesa(jan, { until: '2027-02-10' });
    assert.equal(ficha(jan, r.id).rodape, 'Confirmar');
    jan.quickConfirmRec(r.id);
    const t = jan.db.transactions.at(-1);
    igual({ date: t.date, periodo: t.periodo, amount: t.amount }, { date: '2027-01-20', periodo: '2027-02', amount: 30 });
    igual({ next: r.next, until: r.until }, { next: '2027-03-05', until: '2027-03-10' });
  });

  test('«Rever e confirmar» (o do menu ⋯): abre com a data de hoje e o mês previsto, e a data não passa de hoje', () => {
    const { c, janelas } = monta(jan);
    rendas(jan, '2025-01', '2027-01');
    jan.syncAllContractRecs();
    const r = jan.ctRecOf(c);
    assert.ok(ficha(jan, r.id).menu.includes('Rever e confirmar'), 'está no menu da ficha');
    jan.confirmRec(r.id);
    assert.equal(jan.txModo.modo, 'confirmar');
    igual({ date: jan.tForm.date, periodo: jan.tForm.periodo }, { date: '2027-01-20', periodo: '2027-02' });
    assert.match(janelas.at(-1).b, /id="t_date" type="date" value="2027-01-20"[^>]*max="2027-01-20"/, 'o campo não deixa escolher depois de hoje');
    const falhas = [];
    jan.falhaCampo = (id, m) => { falhas.push([id, m]); };
    jan.collectTx = () => {};
    const n = jan.db.transactions.length;
    jan.tForm.date = '2027-01-21';
    jan.onSave();
    assert.equal(jan.db.transactions.length, n, 'depois de hoje não grava');
    igual(falhas, [['t_date', 'A data de um movimento confirmado não pode ser depois de hoje.']]);
    jan.tForm.date = '2027-01-18';
    jan.onSave();
    const t = jan.db.transactions.at(-1);
    igual({ date: t.date, periodo: t.periodo }, { date: '2027-01-18', periodo: '2027-02' });
    assert.equal(jan.ctRecOf(c).next, '2027-03-08');
  });
});

describe('KAN-557 · o IRS de uma renda confirmada antes do dia (D22, N146)', () => {
  test('a renda de janeiro confirmada em dezembro: sem perguntar o dia, fica no IRS de dezembro', async () => {
    const { c, janelas } = monta(dez);
    rendas(dez, '2026-01', '2026-12');
    dez.syncAllContractRecs();
    const r = dez.ctRecOf(c);
    assert.equal(r.next, '2027-01-08');
    assert.equal(dez.recPedeODia(r), false, 'entrou até hoje, no ano de hoje');
    assert.equal(ficha(dez, r.id).rodape, 'Confirmar');
    const n = dez.db.transactions.length;
    dez.quickConfirmRec(r.id);
    await tique();
    assert.ok(!janelas.some((L) => L.t === 'Em que dia entrou?'), 'a pergunta do dia não abre');
    assert.equal(dez.db.transactions.length, n + 1);
    const t = dez.db.transactions.at(-1);
    igual({ date: t.date, periodo: t.periodo }, { date: '2026-12-20', periodo: '2027-01' });
    assert.equal(rendasDoAno(dez, 2026), 13000, 'a Declaração de 2026 conta as doze e a de janeiro, recebida em dezembro');
    assert.equal(rendasDoAno(dez, 2027), 0, 'a de 2027 não a conta');
    assert.equal(dez.ctRecOf(c).next, '2027-02-08');
  });

  test('pelo «Rever» também: o Guardar com a data de hoje não pergunta o dia', () => {
    const { c, janelas } = monta(dez);
    rendas(dez, '2026-01', '2026-12');
    dez.syncAllContractRecs();
    const r = dez.ctRecOf(c);
    dez.confirmRec(r.id);
    assert.equal(dez.txModo.modo, 'confirmar', 'abre logo o formulário');
    dez.collectTx = () => {};
    dez.onSave();
    assert.ok(!janelas.some((L) => L.t === 'Em que dia entrou?'), 'o Guardar não pergunta');
    const t = dez.db.transactions.at(-1);
    igual({ date: t.date, periodo: t.periodo }, { date: '2026-12-20', periodo: '2027-01' });
    assert.equal(rendasDoAno(dez, 2026), 13000);
  });

  test('a renda de janeiro antes do dia, em janeiro, continua a perguntar: pode ter entrado em dezembro (N146)', async () => {
    const { c, janelas } = monta(cedo);
    rendas(cedo, '2026-01', '2026-12');
    cedo.syncAllContractRecs();
    const r = cedo.ctRecOf(c);
    assert.equal(r.next, '2027-01-08');
    assert.equal(cedo.recPorConfirmar(r), false, 'ainda não é o dia');
    assert.equal(ficha(cedo, r.id).rodape, 'Confirmar');
    cedo.quickConfirmRec(r.id);
    await tique();
    assert.equal(janelas.at(-1).t, 'Em que dia entrou?');
  });
});
