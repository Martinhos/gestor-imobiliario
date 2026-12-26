// O que se lê na Visão geral, na Avaliação, nas Projeções e nas Definições:
// a língua de um senhorio, com um nome só para cada coisa. Cada teste chama a
// função que escreve o texto e confere o que a pessoa lê.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, carregarTudo, elementos, limpar, repor } from './arnes.js';
import { janelasFalsas } from './lib/dom.js';

const app = carregarApp({ hoje: '2026-09-06' });
afterEach(() => repor(app));
// a app com a nuvem, para as apresentações de cada separador
const tudo = carregarTudo({ hoje: '2026-09-06' });
afterEach(() => repor(tudo));

/* O que se lê de um pedaço de HTML: sem etiquetas e com os espaços juntos.
   Recebe: html — o HTML. Devolve: o texto. */
const lido = (html) => String(html).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* Os avisos (toast) que a app escreve, por ordem, em vez de os pintar.
   Recebe: nada. Devolve: o array onde vão ficando. */
function avisos() {
  const a = [];
  app.toast = (t) => { a.push(t); };
  return a;
}

/* A apresentação de um separador, para uma conta com sessão, um imóvel e um movimento.
   Recebe: id — o separador; semMovimentos (opcional) — verdade para a conta sem movimentos, com os primeiros passos dispensados.
   Devolve: o que se lê nela (os títulos, os textos e as imagens). */
function apresentacao(id, semMovimentos) {
  limpar(tudo);
  tudo.CW.user = { id: 'EU', name: 'Maria Costa', email: 'eu@exemplo.pt' };
  tudo.CW._pulled = 1; tudo.CW._esperaFim = 1; tudo.CW.cargos = {}; tudo.CW.ambiente = 'percurso';
  tudo.localStorage.setItem('gi_passos_fora', '1');
  tudo.db.properties.push(tudo.normProp({ id: 'P9', name: 'T2 Paranhos' }));
  if (!semMovimentos) tudo.db.transactions.push(tudo.normTx({ id: 'M1', kind: 'income', amount: 950, date: tudo.today(), label: 'Renda', propertyId: 'P9', category: 'Rendas' }));
  return tudo.aprImagensDe(id).map((x) => lido(x.titulo + ' ' + x.texto + ' ' + x.html)).join('\n');
}

beforeEach(() => {
  limpar(app);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }), app.normPerson({ id: 'bruno', name: 'Bruno' }));
  app.db.properties.push(app.normProp({ id: 'casa', name: 'Casa', value: 200000, purchase: 150000, ownerIds: ['ana', 'bruno'] }),
    app.normProp({ id: 'casa2', name: 'Casa 2', value: 100000, purchase: 80000, ownerIds: ['ana', 'bruno'] }));
  app.db.groups.push(app.normGroup({ id: 'G', name: 'Arrendadas', kind: 'prop', ids: ['casa', 'casa2'] }));
});
const mov = (extra) => app.db.transactions.push(app.normTx(Object.assign({ kind: 'expense', amount: 200, date: '2026-03-15', propertyId: 'casa', paidBy: 'bruno' }, extra)));

describe('KAN-322: acertar as contas entre proprietários chama-se sempre «acerto»', () => {
  test('a janela conta os acertos no número certo e diz o nome com que ficam nos Movimentos', () => {
    const abertas = janelasFalsas(app, 'render', 'save');
    mov();
    app.settleModal(null);
    const um = lido(abertas[0].b);
    assert.match(um, /Vai ser registado 1 acerto, 100,00 € no total\. Os saldos ficam a zero\./);
    assert.match(um, /Cada acerto fica nos Movimentos com o nome «Transferência entre proprietários», e podes editá-lo lá\./);
    assert.doesNotMatch(um, /Acertos anteriores/, 'sem acertos ainda');
    mov({ propertyId: 'casa2' });
    mov({ kind: 'settle', amount: 20, paidBy: 'ana', toId: 'bruno' });
    app.settleModal(null);
    const dois = lido(abertas[1].b);
    assert.match(dois, /Vão ser registados 2 acertos, 180,00 € no total\./);
    assert.match(dois, /Acertos anteriores 15\/03\/2026 · Casa · Ana → Bruno 20,00 €/);
    assert.doesNotMatch(um + dois, /transferências|[Ll]iquid/);
    assert.match(lido(abertas[1].f), /Registar pagamentos/, 'o botão fica');
  });

  test('os avisos dizem quantos acertos ficaram, e que não há nada por acertar', () => {
    janelasFalsas(app, 'render', 'save');
    const a = avisos();
    mov();
    app.doSettle(null);
    assert.equal(app.db.transactions.at(-1).label, 'Transferência entre proprietários', 'o nome gravado não muda');
    mov(); mov({ propertyId: 'casa2' });
    app.doSettle(null);
    app.doSettle(null);
    app.settleModal(null);
    assert.deepEqual(a, ['1 acerto registado. Saldos a zero.', '2 acertos registados. Saldos a zero.', 'Não há contas por acertar.', 'Não há contas por acertar.']);
  });

  test('com as contas em dia, os cartões da Visão geral e da Avaliação dizem que está tudo acertado', () => {
    mov(); mov({ kind: 'settle', amount: 100, paidBy: 'ana', toId: 'bruno' });
    assert.match(lido(app.contasCard(null)), /Está tudo acertado: ninguém deve nada a ninguém\./);
    assert.match(lido(app.avaContasCard(app.metrics(2026, null, { share: true }), null, null)), /Está tudo acertado\./);
  });
});

describe('KAN-319: o ecrã inicial chama-se «Visão geral» em todos os textos dele', () => {
  test('sem movimentos, o filtro e o vazio dizem «Visão geral»', () => {
    assert.match(lido(app.dashBarVazia()), /o proprietário que a Visão geral mostra/);
    assert.match(lido(app.vDashboard()), /Os indicadores e os gráficos da Visão geral saem dos movimentos\./);
  });

  test('o botão do fim da página diz o que se personaliza', () => {
    mov();
    const { view } = elementos(app);
    view.innerHTML = app.vDashboard();
    app.dashDepois();
    assert.match(lido(view.innerHTML), /Personalizar a Visão geral$/);
    assert.doesNotMatch(lido(view.innerHTML), /[Pp]ainel|vista geral/);
  });

  test('a apresentação usa os mesmos nomes, com e sem movimentos', () => {
    assert.match(apresentacao('dashboard'), /Arruma a Visão geral à tua maneira No fim da página, Personalizar a Visão geral deixa-te arrastar os cartões/);
    assert.match(apresentacao('dashboard', true), /Os indicadores e os gráficos da Visão geral saem dos movimentos\./);
    assert.doesNotMatch(apresentacao('dashboard') + apresentacao('dashboard', true), /[Pp]ainel|vista geral/);
  });
});

describe('KAN-317: o «Pede atenção» diz em português corrente o que lá está', () => {
  test('a legenda do bloco e a apresentação', () => {
    app.db.properties[0].energyValid = app.pzAddDias(app.today(), 10);
    assert.match(lido(app.pedeAtencao()), /^Pede atenção Só o que precisa de ti: atrasos, prazos, pedidos e novidades\./);
    const a = apresentacao('dashboard');
    assert.match(a, /No cimo está só o que precisa de ti: os planeados por confirmar/);
    assert.doesNotMatch(a, /muda decisões/);
  });
});

describe('KAN-305: um ficheiro errado na cópia ou no Splitwise diz qual é o certo', () => {
  test('repor uma cópia: o que não é uma cópia, e uma a que faltam os dados', () => {
    const a = avisos();
    app.bkLoad('Date,Description,Cost');
    app.bkLoad('{"properties":[]}');
    assert.deepEqual(a, ['Isto não é uma cópia do Rendorium. Usa o ficheiro .json que guardaste nas Definições, inteiro.',
      'Faltam os imóveis ou os movimentos nesta cópia. Usa o ficheiro .json que guardaste nas Definições, inteiro.']);
    assert.equal(app.db.properties.length, 2, 'e nada muda');
  });

  test('importar do Splitwise: sem texto, e só com a linha dos títulos', () => {
    const a = avisos(), abertas = janelasFalsas(app);
    app.swParse('  ');
    app.swParse('Date,Description,Category,Cost,Currency');
    assert.deepEqual(a, ['O CSV está vazio. Escolhe o ficheiro que guardaste do Splitwise, ou cola o texto todo.',
      'Não há despesas para ler. Usa o CSV inteiro do Splitwise, com a linha dos títulos.']);
    assert.equal(abertas.length, 0);
    app.swParse('Date,Description,Category,Cost,Currency\n2026-03-01,Luz,Utilities,40.00,EUR');
    assert.equal(a.length, 2, 'um CSV certo não avisa');
    assert.equal(abertas.length, 1, 'e abre a janela da importação');
  });
});

describe('KAN-301: a dica do Splitwise diz o que fazer, sem adivinhar onde a pessoa está', () => {
  test('o cartão da importação', () => {
    const t = lido(app.vImport());
    assert.match(t, /Se o «Escolher ficheiro» não abrir nada, usa o «Colar o texto do CSV»\./);
    assert.match(t, /Escolher ficheiro Colar o texto do CSV/, 'são os nomes dos dois botões');
    assert.doesNotMatch(t, /fora do telemóvel/);
  });
});

describe('KAN-300: sem créditos, as Projeções dão a boa notícia sem exclamação', () => {
  test('o cartão da dívida', () => {
    const t = lido(app.livreDeDividas());
    assert.match(t, /^Não tens dívidas registadas\. Nenhum crédito em uso/);
    assert.doesNotMatch(t, /!/);
  });
});

describe('KAN-298: a folha de cálculo dos movimentos escreve «não» com til', () => {
  test('o recibo por emitir e o contrato que não se declara', () => {
    app.db.contracts.push(app.normContract({ id: 'C1', propertyId: 'casa', rent: 500, active: true, fisco: { estado: 'naoDeclarado' } }));
    mov({ kind: 'income', category: 'Rendas', contractId: 'C1', recibo: false });
    mov({ kind: 'income', category: 'Rendas', contractId: 'C1', recibo: true });
    const { linhas } = app.movimentosFolha();
    const nomes = Array.from(linhas[0], (c) => c.v ?? c), coluna = (l, n) => { const c = l[nomes.indexOf(n)]; return c.v ?? c; };
    assert.deepEqual([1, 2].map((i) => coluna(linhas[i], 'recibo')), ['não', 'sim']);
    assert.equal(coluna(linhas[1], 'contrato_fisco'), 'não declarado');
  });
});

describe('KAN-297: «Apagar tudo» chama sempre «aparelho» ao telemóvel ou computador', () => {
  test('sem sessão, a pergunta diz o que sai deste aparelho, e é o que sai', () => {
    let p = null;
    app.confirmModal = (t, txt, sim) => { p = { txt, sim }; };
    app.toast = app.render = app.save = () => {};
    app.db.settings.theme = 'dark';
    mov();
    app.wipe();
    assert.equal(p.txt, 'Isto apaga imóveis, contratos, pessoas, movimentos e definições deste aparelho.');
    assert.equal(app.db.properties.length, 2, 'nada sai antes do sim');
    p.sim();
    assert.deepEqual([app.db.properties, app.db.contracts, app.db.owners, app.db.transactions].map((x) => x.length), [0, 0, 0, 0]);
    assert.equal(app.db.settings.theme, 'dark', 'o tema fica');
  });

  test('com sessão, a janela só aponta os dois caminhos', () => {
    const abertas = janelasFalsas(app);
    app.window.CW = { user: { id: 'ana' } };
    try { app.wipe(); } finally { app.window.CW = undefined; }
    const t = lido(abertas[0].b);
    assert.match(t, /Para limpar só este aparelho, sai da conta primeiro/);
    assert.doesNotMatch(t, /dispositivo/);
    assert.equal(app.db.properties.length, 2);
  });
});

describe('KAN-261: as contas entre proprietários dizem de que imóveis são', () => {
  // a legenda ao lado do título do cartão
  const cabeca = (html) => /Contas entre proprietários<\/h[23]><span class="small">([^<]*)</.exec(html)[1].split(' · ')[0];
  test('o cartão da Visão geral e dos Movimentos: um imóvel, um grupo, um proprietário ou todos', () => {
    mov(); mov({ propertyId: 'casa2' });
    assert.equal(cabeca(app.contasCard('casa')), 'Neste imóvel');
    assert.equal(cabeca(app.contasCard('g:G')), 'Neste grupo');
    assert.equal(cabeca(app.contasCard('g:o:bruno')), 'Imóveis de Bruno');
    assert.equal(cabeca(app.contasCard('g:o:*')), 'Os meus imóveis');
    assert.equal(cabeca(app.contasCard(null)), 'Todos os imóveis');
  });

  test('o cartão da Avaliação diz o mesmo', () => {
    mov(); mov({ propertyId: 'casa2' });
    const de = (pid) => cabeca(app.avaContasCard(app.metrics(2026, pid, { share: true }), pid, null));
    assert.deepEqual(['casa', 'g:G', null].map(de), ['Neste imóvel', 'Neste grupo', 'Todos os imóveis']);
  });
});

describe('KAN-405: a Avaliação diz em português o que cada número é', () => {
  const SIGLAS = /\bNOI\b|\b[Yy]ield\b|[Cc]ap rate|\bLTV\b|\b[Ee]quity\b|alavancad|capitaliza/;
  // duas casas, uma arrendada por 1000 € e com uma dívida, e um ano com rendas e uma despesa
  const contas = () => {
    app.db.properties[0].loans = [{ id: 'L1', name: 'Aquisição', outstanding: 80000, years: 20, rate: 3, type: 'fixa', start: '2020-01-10' }];
    app.db.contracts.push(app.normContract({ id: 'C1', propertyId: 'casa', rent: 1000, active: true, start: '2026-01-01' }));
    mov({ kind: 'income', category: 'Rendas', amount: 9000 }); mov({ amount: 1800 });
  };

  test('os cartões, a conta e a tabela «Por imóvel», e o que cada coluna conta', () => {
    contas();
    const t = lido(app.vReports());
    for (const r of ['Património líquido', 'Rentabilidade bruta', 'Rentabilidade líquida', 'Dívida face ao valor', 'Resultado (sem o crédito)', 'Resultado anual (sem o crédito)']) assert.ok(t.includes(r), r);
    assert.match(t, /Resultado anual de 9\s600 € a dividir pelos 5,0% de rentabilidade que queres ter\./);
    assert.match(t, /Resultado: as rendas menos as despesas, sem as prestações da hipoteca\. Rentabilidade bruta: as rendas de um ano ÷ o valor\. Rentabilidade líquida: o resultado ÷ o valor\./);
    assert.doesNotMatch(t, SIGLAS);
    app.repProp = 'casa';
    assert.doesNotMatch(lido(app.vReports()), SIGLAS, 'nem na ficha de um imóvel');
  });

  test('os nomes condizem com a conta: a bruta é a renda sobre o valor, a líquida desconta as despesas', () => {
    contas();
    const m = app.metrics(2026, 'casa', { share: true });
    assert.equal(m.grossYield, 12000 / 200000);
    assert.equal(m.cap, (9000 - 1800) * 12 / 9 / 200000);
    assert.equal(m.ltv, 80000 / 200000);
  });

  test('os «porquês», a janela da evolução e o texto que se partilha', () => {
    contas();
    for (const k of ['yieldBruto', 'cap', 'ltv', 'aquisicao', 'valorRend', 'equity']) assert.doesNotMatch(app.WHY[k], SIGLAS, k);
    assert.match(app.WHY.ltv, /Com 40%, deves 40 € por cada 100 € de valor\./);
    const evo = app.evoValuation(app.db.properties[0], 'val');
    assert.doesNotMatch(evo.extraTitle + evo.note, SIGLAS);
    const r = app.reportText();
    assert.match(r, /Rentabilidade bruta 6,0% · rentabilidade líquida 3,2% .* dívida face ao valor 26,7%/);
    assert.doesNotMatch(r, SIGLAS);
  });

  test('a opção, na roda da Avaliação e nas Definições, chama-se «Rentabilidade que queres ter» e guarda na mesma chave', () => {
    const abertas = janelasFalsas(app, 'render', 'save');
    app.avaOpcoes();
    for (const t of [lido(abertas[0].b), lido(app.vDefaults())]) {
      assert.match(t, /Rentabilidade que queres ter/);
      assert.match(t, /em branco,? volta aos 5%/);
      assert.doesNotMatch(t, SIGLAS);
    }
    app.gravarValorPorOmissao({ value: '6' }, 'capTarget');
    assert.equal(app.db.settings.capTarget, 6);
  });

  test('a apresentação da Avaliação usa os nomes do ecrã', () => {
    const a = apresentacao('reports');
    assert.match(a, /o património líquido, a rentabilidade bruta e a líquida, e a dívida face ao valor/);
    assert.doesNotMatch(a, SIGLAS);
    assert.doesNotMatch(a, /CSV/, 'a exportação é uma folha de cálculo');
  });
});

describe('KAN-410: «Fluxo de caixa» em vez de «Cashflow», em todos os ecrãs da análise', () => {
  const INGLES = /cash ?flow|donut/i;
  const contas = () => {
    for (const id of ['casa', 'casa2']) { mov({ propertyId: id, kind: 'income', category: 'Rendas', amount: 900 }); mov({ propertyId: id, amount: 200 }); }
    app.db.contracts.push(app.normContract({ id: 'C1', propertyId: 'casa', rent: 900, active: true, start: '2026-01-01' }));
  };

  test('a Visão geral: o cartão, o acumulado e o «por imóvel»; as chaves da ordem guardada são as de sempre', () => {
    contas();
    const h = app.vDashboard(), t = lido(h);
    assert.match(h, /class="label">(?:<[^>]*>)*Fluxo de caixa</);
    assert.match(t, /Fluxo de caixa acumulado 2026/);
    assert.match(t, /Fluxo de caixa por imóvel/);
    assert.doesNotMatch(t, INGLES);
    // quem já arrumou a página não perde a ordem
    assert.match(h, /data-bloco="card:Cashflow acumulado"/);
    assert.match(h, /data-bloco="card:Cashflow por imóvel"/);
  });

  test('a Avaliação, as Projeções e o texto que se partilha', () => {
    contas();
    for (const [nome, h] of [['Avaliação', app.vReports()], ['Projeções', app.vProjections()], ['texto', app.reportText()]]) {
      assert.match(lido(h), /[Ff]luxo de caixa/, nome);
      assert.doesNotMatch(lido(h), INGLES, nome);
    }
  });

  test('o «porquê» diz a conta sem jargão', () => {
    assert.equal(app.WHY.cashflow, 'O que sobra do que entrou: a receita menos as despesas, as prestações e as amortizações antecipadas. ' +
      'Se for negativo, o que falta saiu do teu bolso. Uma amortização também conta como saída, embora baixe a dívida.');
    for (const k of Object.keys(app.WHY)) assert.doesNotMatch(app.WHY[k], INGLES, k);
  });

  test('as apresentações da Visão geral, da Avaliação e das Projeções', () => {
    for (const id of ['dashboard', 'reports', 'projections']) assert.doesNotMatch(apresentacao(id), INGLES, id);
    assert.match(apresentacao('dashboard'), /o fluxo de caixa, que é o que sobra\./);
  });
});
