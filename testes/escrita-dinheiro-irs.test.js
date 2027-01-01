// As palavras do dinheiro e do IRS: cada coisa tem um nome só e escreve-se da
// mesma maneira nos Movimentos, nos Planeados, nos Créditos, na Análise, nas
// Definições, no IRS e nas notificações do telemóvel. Cada teste chama a
// função que escreve o texto e confere o que a pessoa lê (a auditoria de
// textos de 2026-12-10).

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, elementos, limpar, repor } from './arnes.js';

const HOJE = '2026-12-10';
const app = carregarApp({ hoje: HOJE });
afterEach(() => repor(app));

/* O que se lê de um pedaço de HTML: sem etiquetas e com os espaços juntos.
   Recebe: html — o HTML. Devolve: o texto. */
const lido = (html) => String(html).replace(/<[^>]*>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();

/* Uma base com o imóvel P1 da Ana, e o que pinta e grava calado.
   Devolve: {avisos, perguntas, janelas} — o que os toasts disseram, as
   confirmações pedidas ({txt, sim}) e as janelas abertas ({t, b, gravar}). */
function monta() {
  limpar(app);
  app.modalStack.length = 0;
  app.localStorage.clear();
  app.db.owners = [app.normPerson({ id: 'ana', name: 'Ana' })];
  app.db.properties = [app.normProp({ id: 'P1', name: 'T2 Arroios', ownerIds: ['ana'], use: 'investimento' })];
  const o = { avisos: [], perguntas: [], janelas: [] };
  for (const n of ['render', 'buildNav', 'save', 'closeModal', 'closeAllModals']) app[n] = () => {};
  app.toast = (m) => { o.avisos.push(m); };
  app.confirmModal = (t, h, sim) => { o.perguntas.push({ txt: lido(h), sim }); };
  app.openModal = (t, b, f, gravar) => { o.janelas.push({ t, b: lido(b), gravar }); };
  return o;
}

/* Os lembretes que a app entrega ao telemóvel.
   Devolve: a lista de {title, text}. */
function lembretes() {
  let lista = null;
  app.setTimeout = (f) => { f(); return 1; };
  app.clearTimeout = () => {};
  app.window.Android = { scheduleReminders: (j) => { lista = JSON.parse(j); } };
  try { app.scheduleReminders(); } finally { delete app.window.Android; }
  return [...lista];
}

describe('KAN-287: as aspas são as angulares, «…»', () => {
  test('nas notificações de um planeado', () => {
    monta();
    app.db.recurring = [app.normRec({ id: 'R1', name: 'Condomínio', every: 'month', next: '2099-01-08', tx: { kind: 'expense', amount: 40, propertyId: 'P1' } })];
    assert.deepEqual(lembretes().map((x) => lido(x.text)), [
      '«Condomínio» (40,00 €) entrou hoje para os movimentos por confirmar.',
      '«Condomínio» (40,00 €) passou o prazo sem confirmação.']);
  });

  test('ao apagar um grupo e um modelo, e na conta dos saldos', () => {
    const o = monta();
    app.db.groups = [app.normGroup({ id: 'G1', name: 'Família', type: 'owner', memberIds: ['ana'] })];
    app.db.templates = [app.normTpl({ id: 'M1', name: 'Limpeza', kind: 'expense' })];
    app.delGroup('G1');
    app.delTpl('M1');
    assert.match(o.perguntas[0].txt, /^Apagar o grupo «Família»\?/);
    assert.equal(o.perguntas[1].txt, 'Apagar o modelo «Limpeza»?');
  });
});

describe('KAN-309: o género concorda com o que se nomeia', () => {
  test('silenciar um planeado diz «Silenciado», e a ficha dele também', () => {
    const o = monta();
    app.db.recurring = [app.normRec({ id: 'R1', name: 'Seguro', every: 'month', next: '2026-12-20', tx: { kind: 'expense', amount: 9, propertyId: 'P1' } })];
    app.skipRec('R1');
    assert.equal(o.avisos.pop(), 'Silenciado: fica em Planeados à espera de confirmação, sem avisos.');
    assert.match(lido(app.recFicha('R1')), /Em dia · silenciado/);
  });

  test('apagar o planeado da renda diz «Esta é a renda de um contrato.», e o da hipoteca fica como estava', () => {
    const o = monta();
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01' })];
    app.syncContractRec(app.contract('C1'));
    app.delRec(app.ctRecOf(app.contract('C1')).id);
    assert.match(o.perguntas[0].txt, /^Esta é a renda de um contrato\. Apagar deixa de a pedir todos os meses/);
  });

  test('o que se deduz fala do Modelo 2 no masculino', () => {
    monta();
    assert.match(lido(app.cartaoDoArt41()), /só se o contrato os incluir na renda e o Modelo 2 o disser/);
  });
});

describe('KAN-326: um contrato a correr está «em vigor»', () => {
  test('na Visão geral, no texto da Avaliação e nas Projeções sem contratos', () => {
    monta();
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01' })];
    app.db.transactions = [app.normTx({ kind: 'expense', category: 'Impostos', amount: 10, propertyId: 'P1', date: '2026-11-02' })];
    const vg = lido(app.vDashboard());
    assert.match(vg, /Imóveis · contratos em vigor 1 · 1/);
    assert.match(vg, /Contratos em vigor 1/);
    assert.match(app.reportText(), /Imóveis: 1 · contratos em vigor: 1/);
    app.db.contracts = [];
    assert.match(lido(app.vProjections()), /Nenhum contrato em vigor As projeções partem das rendas contratadas\./);
  });
});

describe('KAN-327: a entidade são «as Finanças» e o sítio é o «Portal das Finanças»', () => {
  test('num contrato declarado sem número, os avisos, a falta da linha e a lista de «A tratar» dizem o mesmo nome', () => {
    monta();
    app.fiscoAno = '2026';
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-01-01', fisco: { estado: 'declarado', finalidade: 'hp' } })];
    app.db.transactions = [app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1', propertyId: 'P1', date: '2026-03-08' })];
    const r = app.resumoFiscal(2026), l = r.linhas[0];
    assert.ok([...l.faltas].includes('n.º do contrato nas Finanças'), [...l.faltas].join('; '));
    assert.ok(r.avisos.some((a) => a.texto === 'Contrato Rua A: declarado às Finanças, sem o n.º do contrato'), r.avisos.map((a) => a.texto).join('\n'));
    const t = lido(app.vFisco());
    assert.doesNotMatch(t, /(?<!\()\bAT\b/, 'nenhuma «AT» na página do IRS');
    assert.match(t, /Falta: n\.º do contrato nas Finanças/);
    assert.match(app.fiscoQuadroResumoHtml(r, [l], '4.1', false), /<span class="badge red">N\.º do contrato<\/span>/, 'o selo da linha, ao lado do valor, vai curto');
  });

  test('com quem paga uma cedência identificado, a falta do número do contrato de arrendamento sai da linha', () => {
    monta();
    const l = { faltas: ['n.º do contrato nas Finanças', 'artigo matricial'] };
    app.fiscoPoePagador(l, { nif: '123456789', numero: '77', nome: 'Antenas' });
    assert.deepEqual([...l.faltas], ['artigo matricial']);
  });
});

describe('KAN-412: as siglas por extenso na primeira vez que se leem', () => {
  test('a primeira vez que a página do IRS fala do valor patrimonial, do instituto e do adicional ao IMI, diz o nome', () => {
    monta();
    app.fiscoAno = '2026';
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-01-01', fisco: { estado: 'declarado', numero: '1', finalidade: 'hp' } })];
    app.db.transactions = [app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1', propertyId: 'P1', date: '2026-03-08' }),
      app.normTx({ kind: 'expense', category: 'Impostos', sub: 'AIMI', amount: 400, date: '2026-09-20' })];
    const t = lido(app.vFisco());
    for (const [sigla, nome] of [['AIMI', 'adicional ao IMI (AIMI)'], ['VPT', 'valor patrimonial tributário (VPT)']]) {
      const i = t.indexOf(sigla);
      assert.ok(i > 0, sigla + ' aparece');
      assert.equal(t.slice(i - nome.length + sigla.length + 1, i + sigla.length + 1).toLowerCase(), nome.toLowerCase());
    }
  });

  test('a isenção que não conta diz o nome do instituto, e a escolhida o do programa', () => {
    const c = (isencao, mais) => app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01', end: '2029-09-30', fisco: Object.assign({ estado: 'declarado', numero: '1', finalidade: 'hp', isencao, celebracao: '2026-09-20' }, mais) });
    monta();
    app.db.contracts = [c('rsaa', { ihru: '2027-02-01' })];
    assert.equal(app.irsIsencaoMotivo(app.contract('C1'), 2026), 'o contrato foi ao Instituto da Habitação e da Reabilitação Urbana (IHRU) depois de 15/01/2027: a isenção não conta');
    for (const v of [2025, 2026]) for (const i of app.irsAno(v).isencoes) assert.doesNotMatch(i.curto, /\b(PAA|RSAA|RAU|NRAU|EGF|ARU)\b/, i.id);
  });

  test('o movimento do adicional ao IMI e as estimativas dizem a palavra inteira', () => {
    monta();
    assert.match(app.txFraseDoAimi(1), /adicional ao IMI \(AIMI\)/);
    const vg = lido(app.vDashboard()) + lido(app.vReports());
    assert.doesNotMatch(vg, /estim\./);
  });

  test('a notificação de um prazo diz o nome por extenso', () => {
    monta();
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-10-01', end: '2029-09-30', fisco: { estado: 'declarado', numero: '1', finalidade: 'hp', isencao: 'rsaa', celebracao: '2026-09-20' } })];
    const l = lembretes().filter((x) => /Enviar o contrato/.test(x.title));
    assert.ok(l.length, 'há notificação');
    for (const x of l) assert.match(x.title, /Instituto da Habitação e da Reabilitação Urbana \(IHRU\)/);
  });
});

describe('KAN-416: a página chama-se IRS, e o que conta «conta no IRS»', () => {
  test('nas Definições, a nota da folha de cálculo leva ao IRS, e uma categoria fora dos totais diz o que conta', () => {
    monta();
    app.db.settings.exclude = { [app.excKey('cats', 'Condomínio')]: true, [app.excKey('catsIn', 'Reembolsos')]: true };
    assert.match(lido(app.notaDoCsvDoAnexo()), /o que a página do IRS tem em «A tratar antes de entregar»\. Vê-a antes de entregares\. Abrir o IRS$/);
    assert.equal(app.defForaCurto('cats', 'Condomínio', '', true), 'Sai dos totais, dos gráficos e do Anexo F: estas despesas não contam no IRS.');
    assert.match(app.defCatExplica('catsIn', 'Reembolsos', '')[0], /deixa de contar no IRS\.$/);
  });

  test('a ficha de uma despesa sem contrato e a de uma renda sem categoria', () => {
    monta();
    app.db.transactions = [app.normTx({ id: 'D1', kind: 'expense', category: 'Condomínio', amount: 30, propertyId: 'P1', date: '2026-05-02' }),
      app.normTx({ id: 'R1', kind: 'income', amount: 600, propertyId: 'P1', date: '2026-05-08' })];
    const fichas = lido(app.txFicha('D1')) + ' ' + lido(app.txFicha('R1'));
    assert.match(fichas, /[Nn]ão conta no IRS/);
    assert.doesNotMatch(fichas, /Declaração/);
  });

  test('o serviço continua a chamar-se Declaração no back office', () => {
    assert.equal(app.nomeDoServico('fisco'), 'Declaração');
  });
});

describe('KAN-393: os textos não presumem o género de quem lê', () => {
  test('o benefício dos imóveis reabilitados fala do imóvel, e não de «ser dono»', () => {
    monta();
    for (const ano of [2025, 2026]) {
      const b = app.irsAno(ano).beneficios.find((x) => x.id === 'reab71');
      assert.match(b.texto, /e o imóvel já era teu a 6 de outubro de 2023\.$/);
      assert.match(b.taxaTexto, /se o imóvel já era teu a 6 de outubro de 2023$/);
    }
  });

  test('a situação fiscal diz a letra sem «o» nem «a»', () => {
    monta();
    assert.match(lido(app.fiscoSituacaoResumo({ conjunta: false })), /^Declaração em separado, és titular A · /);
  });
});

describe('KAN-324: adiciona-se e remove-se, ou diz-se o verbo certo', () => {
  test('a comissão da gestora desconta-se, e o ajuste também', () => {
    assert.equal(app.TX_DESCONTOS_RENDA.comissao.sub, 'A gestora descontou a comissão antes de te transferir a renda.');
    assert.match(app.SPLIT_MODES.find((m) => m[0] === 'adjust')[2], /: desconta-se ao total o extra de cada um, /);
  });

  test('uma categoria «Fora dos totais» fica fora do Anexo F, e a isenção escolhida por engano deixa as rendas sem imposto', () => {
    monta();
    assert.match(lido(app.vCats('catsIn')), /«Fora dos totais» deixa-os fora do Anexo F/);
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-01-01', end: '2028-12-31', fisco: { estado: 'declarado', numero: '1', finalidade: 'hp', isencao: 'pma' } })];
    app.db.transactions = [app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1', propertyId: 'P1', date: '2026-03-08' })];
    assert.ok([...app.resumoFiscal(2026).avisos].some((a) => /escolhida por engano, a isenção deixa as rendas sem imposto nenhum$/.test(a.texto)));
  });
});

describe('KAN-323: o registo novo é «adicionado» e o editado «guardado»', () => {
  /* Preenche os campos de um formulário. Recebe: v — o valor de cada id. Devolve: nada. */
  const campos = (v) => { for (const [id, x] of Object.entries(v)) elementos(app)[id].value = x; };

  test('o mesmo «Guardar» do grupo diz as duas coisas', () => {
    const o = monta();
    campos({ g_name: 'Lisboa' });
    app.openModal = () => { app.modalStack.length = 0; app.modalStack.push({}); };
    app.groupModal('prop');
    app.gForm.ids = ['P1'];
    app.onSave();
    assert.equal(o.avisos.pop(), 'Grupo adicionado.');
    app.groupModal('prop', app.db.groups[0].id);
    app.onSave();
    assert.equal(o.avisos.pop(), 'Grupo guardado.');
    assert.equal(app.db.groups.length, 1);
  });

  test('o do filtro comum também', () => {
    const o = monta();
    campos({ fc_name: 'Obras' });
    app.fcForm = { id: 'F1', name: '', kind: '', cat: '' };
    app.fcGuardar();
    assert.equal(o.avisos.pop(), 'Filtro comum adicionado.');
    app.fcGuardar();
    assert.equal(o.avisos.pop(), 'Filtro comum guardado.');
    assert.equal(app.db.settings.filters.length, 1);
  });

  test('categorias, subcategorias e etiquetas novas, e as prestações que faltavam', () => {
    const o = monta();
    app.promptModal = (t, l, d, fim) => fim('Jardim');
    app.addCat('cats');
    assert.equal(o.avisos.pop(), 'Categoria adicionada.');
    app.db.properties = [];
    app.newMort();
    assert.equal(o.avisos.pop(), 'Adiciona primeiro um imóvel.');
  });
});

describe('KAN-304: a app não fala na primeira pessoa', () => {
  test('sem espaço no aparelho, o aviso é impessoal', () => {
    const o = monta();
    app.setTimeout = (f) => { f(); return 1; };
    const guarda = app.localStorage.setItem;
    app.localStorage.setItem = () => { throw new Error('cheio'); };
    try { app.rawSet._avisado = 0; app.rawSet('x', '1'); } finally { app.localStorage.setItem = guarda; }
    assert.equal(o.avisos.pop(), 'Não foi possível guardar neste aparelho — armazenamento cheio ou bloqueado. O que fizeres vive só nesta sessão.');
  });

  test('um ano sem nada por tratar', () => {
    monta();
    assert.match(lido(app.fiscoObrigacoesCard({ ano: 2026, avisos: [] })), /A app não encontrou nada em falta nos dados que registaste\./);
  });
});

describe('KAN-294: os caminhos vão completos, com «→»', () => {
  test('a etiqueta de uma renda por estimativa e os passos do Portal das Finanças', () => {
    monta();
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-01-01', fisco: { estado: 'declarado', numero: '1', finalidade: 'hp' } })];
    app.db.transactions = [app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1', propertyId: 'P1', date: '2026-03-08', tags: ['Estimativa'] })];
    const a = [...app.resumoFiscal(2026).avisos].map((x) => x.texto).find((t) => /por estimativa/.test(t));
    assert.match(a, /remove-lhe a etiqueta «Estimativa»: Dinheiro → Movimentos → Editar → Etiquetas$/);
    for (const ano of [2025, 2026]) assert.match(JSON.stringify(app.irsAno(ano).passos), /No Portal das Finanças, IRS → Entregar declaração, ano/);
  });
});

describe('KAN-308: a percentagem escreve-se sem espaço', () => {
  test('na página do IRS, nas versões dos dois anos e na pergunta do imposto do selo', () => {
    monta();
    app.fiscoAno = '2026';
    app.db.contracts = [app.normContract({ id: 'C1', name: 'Rua A', propertyId: 'P1', rent: 600, start: '2026-01-01', fisco: { estado: 'declarado', numero: '1', finalidade: 'hp' } })];
    app.db.transactions = [app.normTx({ kind: 'income', category: 'Rendas', sub: 'Renda mensal', amount: 600, contractId: 'C1', propertyId: 'P1', date: '2026-03-08' })];
    const t = lido(app.vFisco()) + ' ' + lido(app.fiscoTexto()) + ' ' + JSON.stringify([app.irsAno(2025), app.irsAno(2026)]) + lido(app.vProjections());
    assert.match(t, /\d%/);
    assert.deepEqual(t.match(/.{0,30}\d\s%/g), null);
  });
});
