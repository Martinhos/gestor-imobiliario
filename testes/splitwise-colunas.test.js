// Importar do Splitwise escolhendo a coluna de cada campo (KAN-185, ticket de
// QA 4d285156): na janela, a data, a descrição, o montante, a categoria e a
// moeda são seletores com as colunas do CSV, já escolhidos com o que a app
// adivinha. A escolha manda na pré-visualização, nas pessoas do grupo, na
// quota e no Importar; sem a data ou o montante não se importa; a mesma coluna
// em dois campos deixa o outro em «Nenhuma»; e um CSV novo volta ao
// adivinhado. Antes, a janela só dizia «Colunas: data → X…», e um cabeçalho que
// a app não conhecia (ou uma coluna a mais antes das pessoas) entrava errado.

import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, limpar, repor } from './arnes.js';

const app = carregarApp({ hoje: '2026-11-30' });
afterEach(() => repor(app));

/* O que a app diz e abre durante um teste: os toasts, a última janela e os
   erros junto dos campos.
   Devolve: {toasts, janela, erros}. */
function semEcra() {
  const dito = { toasts: [], janela: null, erros: [] };
  app.save = () => {};
  app.render = () => {};
  app.closeModal = () => {};
  app.closeAllModals = () => {};
  app.toast = (m) => { dito.toasts.push(m); };
  app.openModal = (titulo, corpo, pe) => { dito.janela = { titulo, corpo, pe }; };
  app.falhaCampo = (id, msg) => { dito.erros.push({ id, msg }); };
  return dito;
}

/* Um imóvel só da Ana. */
function base() {
  limpar(app);
  app.db.owners.push(app.normPerson({ id: 'ana', name: 'Ana' }));
  app.db.properties.push(app.normProp({ id: 'v1', name: 'T1 Graça', ownerIds: ['ana'] }));
}
beforeEach(() => base());

/* Lê o CSV pelo swParse (como o ficheiro escolhido) e responde à janela: o
   imóvel, a pergunta de quem não é dono e o «Só desde» em branco.
   Recebe: linhas — o cabeçalho e as linhas; naoDonos (opcional) — a resposta.
   Devolve: o que a app disse (semEcra). */
function abrir(linhas, naoDonos = '0') {
  const dito = semEcra();
  app.swParse(linhas.join('\n'));
  app.document.getElementById('sw_prop').value = 'v1';
  app.document.getElementById('sw_naoDonos').value = naoDonos;
  app.document.getElementById('sw_desde').value = '';
  return dito;
}

/* Escolhe uma coluna num seletor como o dedo: os cinco campos escondidos com
   a escolha de agora, o do campo com a coluna nova, e o swCampoMudou.
   Recebe: campo — 'data', 'desc', 'custo', 'cat' ou 'moeda'; i — a coluna (-1: «Nenhuma»).
   Devolve: nada. */
function escolher(campo, i) {
  const c = app.swColunas();
  for (const k of ['data', 'desc', 'custo', 'cat', 'moeda']) {
    app.document.getElementById('sw_col_' + k).value = c[k] > -1 ? String(c[k]) : '';
  }
  app.document.getElementById('sw_col_' + campo).value = i > -1 ? String(i) : '';
  app.swCampoMudou();
}
const doSplitwise = () => app.db.transactions.filter((t) => t.src === 'splitwise');
const campos = (c) => [c.data, c.desc, c.custo, c.cat, c.moeda];

describe('a janela tem um seletor por campo do movimento', () => {
  test('os cinco seletores, com as colunas pelo nome e o exemplo da primeira linha, já escolhidos com o adivinhado', () => {
    const dito = abrir(['Date,Description,Category,Cost,Currency,Ana', '2026-03-10,Condomínio março,Condomínio,60.00,EUR,0.00']);
    const h = dito.janela.corpo;
    for (const k of ['data', 'desc', 'custo', 'cat', 'moeda']) assert.match(h, new RegExp('<div class="sel" id="sel_sw_col_' + k + '">'), k);
    assert.match(h, /<label>Data <span class="req">\*<\/span><div class="sel" id="sel_sw_col_data">\s*<input type="hidden" id="sw_col_data" value="0">/);
    assert.match(h, /<label>Montante <span class="req">\*<\/span><div class="sel" id="sel_sw_col_custo">\s*<input type="hidden" id="sw_col_custo" value="3">/);
    assert.match(h, /<label>Descrição<div class="sel" id="sel_sw_col_desc">\s*<input type="hidden" id="sw_col_desc" value="1">/);
    assert.match(h, /<label>Categoria<div class="sel"/);
    assert.match(h, /<label>Moeda<div class="sel"/);
    assert.doesNotMatch(h, /Colunas: data →/, 'já não é só uma frase');
    assert.match(h, /Escolhe a coluna do CSV de cada campo: as despesas entram com estes campos./);
    assert.match(h, /As colunas depois da última escolhida são as das pessoas do grupo: <b>Ana<\/b>\./);
    const ops = [...app.window.__sel.sw_col_desc.options.map((o) => o.label)];
    assert.deepEqual(ops, ['Nenhuma', 'Date · 2026-03-10', 'Description · Condomínio março', 'Category · Condomínio', 'Cost · 60.00', 'Currency · EUR', 'Ana · 0.00']);
    assert.equal(app.window.__sel.sw_col_data.options[0].label, '—', 'a data não tem «Nenhuma»: escolhe-se');
    assert.equal(app.window.__sel.sw_col_custo.options[0].label, '—');
  });

  test('um exemplo comprido corta-se, e uma coluna sem nome diz qual é', () => {
    abrir(['Date,,Cost', '2026-03-10,Uma descrição bastante comprida para caber,60.00']);
    const ops = [...app.window.__sel.sw_col_desc.options.map((o) => o.label)];
    assert.equal(ops[2], 'Coluna 2 · Uma descrição bastan…');
  });
});

describe('um cabeçalho que a app não conhece deixa de ser beco sem saída', () => {
  const ficheiro = ['Quando,O quê,Tipo,Quanto,Divisa,Ana', '10/03/2026,Condomínio março,Condomínio,60.00,EUR,0.00'];

  test('a janela abre com a data e o montante por escolher, e o Importar não avança sem eles', () => {
    const dito = abrir(ficheiro);
    assert.deepEqual(campos(app.swColunas()), [-1, -1, -1, -1, -1]);
    assert.match(dito.janela.corpo, /<input type="hidden" id="sw_col_data" value="">/);
    assert.match(dito.janela.corpo, /Escolhe a coluna da data e a do montante para veres o que entra\./);
    app.swDo();
    assert.deepEqual(dito.erros, [{ id: 'sw_col_data', msg: 'Escolhe a coluna da data.' }]);
    escolher('data', 0);
    app.swDo();
    assert.deepEqual(dito.erros[1], { id: 'sw_col_custo', msg: 'Escolhe a coluna do montante.' });
    assert.equal(doSplitwise().length, 0);
  });

  test('escolhidas as colunas, entra com a data, a descrição, o montante, a categoria e a moeda delas', () => {
    const dito = abrir(ficheiro);
    escolher('data', 0); escolher('custo', 3); escolher('desc', 1); escolher('cat', 2); escolher('moeda', 4);
    assert.deepEqual(campos(app.swColunas()), [0, 1, 3, 2, 4]);
    assert.deepEqual([...app.swColunas().pessoas], [5], 'a Ana vem depois da última escolhida');
    assert.match(app.document.getElementById('swPrev').innerHTML, /1 despesa a importar · total <b>60,00\s?€<\/b>/);
    app.swDo();
    assert.deepEqual(doSplitwise().map((t) => [t.date, t.label, t.amount, t.category]), [['2026-03-10', 'Condomínio março', 60, 'Condomínio']]);
    assert.deepEqual(dito.toasts, ['1 despesa importada.']);
  });
});

describe('escolher outra coluna muda o que entra', () => {
  // uma coluna «Notas» antes das pessoas: a app adivinhava-a como uma pessoa do grupo
  const cab = 'Date,Description,Category,Cost,Currency,Notas,Ana,Tiago';
  const linhas = [cab, '2026-04-05,Despesa,General,300.00,EUR,Reparar o esquentador,150.00,-150.00',
    '2026-05-06,Despesa,General,80.00,EUR,Limpeza da escada,80.00,0.00'];

  test('a descrição de outra coluna, e a coluna deixa de contar como pessoa', () => {
    const dito = abrir(linhas, '');
    assert.deepEqual([...app.swColunas().pessoas], [5, 6, 7], 'antes: as Notas eram uma pessoa');
    assert.match(dito.janela.corpo, /<b>Notas<\/b>, <b>Ana<\/b> e <b>Tiago<\/b>/);
    escolher('desc', 5);
    const c = app.swColunas();
    assert.deepEqual([...c.pessoas], [6, 7], 'as pessoas recalculam');
    assert.match(app.document.getElementById('swCamposInfo').innerHTML, /pessoas do grupo: <b>Ana<\/b> e <b>Tiago<\/b>\./);
    assert.doesNotMatch(app.document.getElementById('swGrupo').innerHTML, /Notas/);
    assert.match(app.document.getElementById('swQuota').innerHTML, /A app lança o custo total/);
    // a categoria pela descrição nova (mapCat): o esquentador vai ao equipamento, a limpeza à limpeza
    assert.match(app.document.getElementById('swPrev').innerHTML, /Reparar o esquentador<\/td><td class="u-ta-left u-ws-normal">Mobiliário e equipamento › Eletrodomésticos/);
    app.document.getElementById('sw_naoDonos').value = '1';
    app.swRefresh();
    assert.match(app.document.getElementById('swGrupo').innerHTML, /id="sw_nd_7"[^>]*> Tiago/);
    assert.doesNotMatch(app.document.getElementById('swGrupo').innerHTML, /sw_nd_5/);
    app.document.getElementById('sw_nd_7').checked = true;
    app.swDo();
    assert.deepEqual(dito.erros, []);
    assert.deepEqual(doSplitwise().map((t) => [t.label, t.amount, t.category, t.sub]),
      [['Reparar o esquentador', 150, 'Mobiliário e equipamento', 'Eletrodomésticos'], ['Limpeza da escada', 80, 'Limpeza e jardim', 'Limpeza']]);
    assert.equal(doSplitwise()[0].swKey, app.normSwKey('2026-04-05|Reparar o esquentador|300.00|General'), 'a chave segue as colunas escolhidas');
  });

  test('o montante, a data e a moeda de outra coluna; sem moeda, conta como euro', () => {
    abrir(['Data do pagamento,Date,Description,Cost,Valor pago,Currency,Ana',
      '2026-06-01,2026-05-28,Canalizador,100.00,95.00,GBP,0.00']);
    assert.deepEqual(campos(app.swColunas()), [1, 2, 3, -1, 5]);
    escolher('data', 0); escolher('custo', 4); escolher('moeda', -1);
    const p = app.swPrepare({ pid: 'v1' });
    assert.deepEqual([...p.linhas.map((l) => [l.tipo, l.date, l.custo, l.moeda])], [['despesa', '2026-06-01', 95, 'EUR']]);
    escolher('moeda', 5);
    assert.deepEqual([...app.swPrepare({ pid: 'v1' }).linhas.map((l) => l.tipo)], ['moeda'], 'com a moeda, a GBP fica à espera do valor em euros');
  });

  test('a categoria de outra coluna vai ao mapCat; em «Nenhuma», só a descrição conta', () => {
    abrir(['Date,Description,Category,Cost,Currency,Tipo,Ana', '2026-02-10,Pagamento trimestral,General,120.00,EUR,Condomínio,0.00']);
    assert.equal(app.swPrepare({ pid: 'v1' }).linhas[0].category, 'Outros');
    escolher('cat', 5);
    assert.equal(app.swPrepare({ pid: 'v1' }).linhas[0].category, 'Condomínio');
    escolher('cat', -1);
    assert.equal(app.swPrepare({ pid: 'v1' }).linhas[0].category, 'Outros');
  });

  test('sem descrição, «Despesa Splitwise» e o aviso âmbar', () => {
    abrir(['Date,Description,Category,Cost,Currency,Ana', '2026-02-10,Canalizador,Maintenance,120.00,EUR,0.00']);
    escolher('desc', -1);
    assert.equal(app.swPrepare({ pid: 'v1' }).linhas[0].label, 'Despesa Splitwise');
    assert.match(app.document.getElementById('swCamposInfo').innerHTML, /Sem a coluna da descrição, as despesas ficam «Despesa Splitwise»/);
  });

  test('sem montante, o Importar não avança, com o erro junto do seletor', () => {
    const dito = abrir(['Date,Description,Category,Cost,Currency,Ana', '2026-02-10,Canalizador,Maintenance,120.00,EUR,0.00']);
    escolher('custo', -1);
    assert.match(app.document.getElementById('swPrev').innerHTML, /Escolhe a coluna da data e a do montante/);
    app.swDo();
    assert.deepEqual(dito.erros, [{ id: 'sw_col_custo', msg: 'Escolhe a coluna do montante.' }]);
    assert.equal(doSplitwise().length, 0);
  });
});

describe('a mesma coluna em dois campos', () => {
  test('o outro campo passa a «Nenhuma», e a janela diz qual', () => {
    abrir(['Date,Description,Category,Cost,Currency,Ana', '2026-02-10,Canalizador,Maintenance,120.00,EUR,0.00']);
    escolher('cat', 1);
    const c = app.swColunas();
    assert.equal(c.cat, 1);
    assert.equal(c.desc, -1, 'a descrição largou a coluna');
    assert.equal(app.document.getElementById('sw_col_desc').value, '', 'o seletor da descrição mostra «Nenhuma»');
    assert.match(app.document.getElementById('swCampoAviso').innerHTML, /«Description» era a coluna da descrição: a descrição ficou em «Nenhuma»\./);
    escolher('data', 3);
    assert.equal(app.swColunas().custo, -1);
    assert.match(app.document.getElementById('swCampoAviso').innerHTML, /class="small amber">«Cost» era a coluna do montante: o montante ficou por escolher./);
    assert.equal(app.swEscolher('custo', 3), 'data', 'devolve o campo que largou a coluna');
    assert.equal(app.swColunas().data, -1);
  });
});

describe('a escolha volta ao adivinhado a cada CSV novo', () => {
  test('o swParse repõe-na, e uma escolha de outro cabeçalho não vale', () => {
    const ficheiro = ['Date,Description,Category,Cost,Currency,Ana', '2026-02-10,Canalizador,Maintenance,120.00,EUR,0.00'];
    abrir(ficheiro);
    escolher('desc', -1); escolher('cat', 1);
    assert.deepEqual(campos(app.swColunas()), [0, -1, 3, 1, 4]);
    abrir(ficheiro);
    assert.deepEqual(campos(app.swColunas()), [0, 1, 3, 2, 4]);
    escolher('custo', 5);
    app.swHead = ['Date', 'Description', 'Category', 'Cost', 'Currency', 'Ana'];
    assert.deepEqual(campos(app.swColunas()), [0, 1, 3, 2, 4], 'outro cabeçalho, sem passar pelo swParse');
  });

  test('o caminho de hoje, sem mexer em nada, é o de antes', () => {
    const dito = abrir(['Date,Description,Category,Cost,Currency,Ana,Bruno', '', '2026-03-10,Condomínio,Condomínio,1000.00,EUR,500.00,-500.00', ' ,Total balance, , ,EUR,0.00,0.00']);
    const c = app.swColunas();
    assert.deepEqual([...campos(c), ...c.pessoas], [0, 1, 3, 2, 4, 5, 6]);
    app.swDo();
    assert.deepEqual(doSplitwise().map((t) => [t.date, t.label, t.amount, t.category, t.swKey]),
      [['2026-03-10', 'Condomínio', 1000, 'Condomínio', app.normSwKey('2026-03-10|Condomínio|1000.00|Condomínio')]]);
    assert.deepEqual(dito.toasts, ['1 despesa importada.']);
  });
});

describe('um CSV com os acentos estragados (codificado duas vezes) lê-se reparado', () => {
  /* O UTF-8 lido como Latin-1 e gravado outra vez em UTF-8, como o CSV do
     Splitwise que passou pelo WhatsApp («DescriÃ§Ã£o», «Martinho FÃ© Santos»). */
  const estragar = (s) => Buffer.from(s, 'utf8').toString('latin1');
  const DELE = ['Data,Descrição,Categoria,Custo,Moeda,Marina Martins,Martinho Fé Santos', ',,,,,,',
    '2025-11-02,Intermarché,Produtos de limpeza,9.98,EUR,4.99,-4.99',
    '2025-11-09,Detetor de água,Manutenção,20.46,EUR,-10.23,10.23',
    '2026-01-12,Sofá,Móveis,300,EUR,150,-150',
    '2026-10-20,Agua,Água,8.94,EUR,4.47,-4.47',
    '2025-11-20,Martinho F. pagou Marina M.,Pagamento,1261.8,EUR,-1261.8,1261.8',
    '2025-12-12,Liquidar todos os saldos,Geral,261.59,EUR,261.59,-261.59',
    ',,,,,,', '2026-11-30,Saldo total,,,EUR,655.49,-655.49'];

  test('o excerto do ficheiro do Martinho: o cabeçalho, as pessoas, as descrições e as categorias com acentos', () => {
    const texto = estragar(DELE.join('\r\n'));
    assert.match(texto, /DescriÃ§Ã£o/, 'controlo: o texto vem estragado');
    const dito = abrir([texto]);
    const c = app.swColunas();
    assert.deepEqual(campos(c), [0, 1, 3, 2, 4], 'as cinco colunas adivinhadas, a descrição incluída');
    assert.deepEqual(JSON.parse(JSON.stringify(c.pessoas.map((i) => app.swHead[i]))), ['Marina Martins', 'Martinho Fé Santos']);
    assert.match(dito.janela.corpo, /O ficheiro vinha com os acentos estragados \(gravado duas vezes, como acontece quando passa por algumas apps de mensagens\): a app corrigiu-os\./);
    const p = app.swPrepare({ pid: 'v1', desde: '' });
    const desp = JSON.parse(JSON.stringify(p.linhas.filter((l) => l.tipo === 'despesa').map((l) => [l.label, l.category, l.sub])));
    assert.deepEqual(desp, [['Intermarché', 'Limpeza e jardim', 'Limpeza'], ['Detetor de água', 'Manutenção e reparações', ''],
      ['Sofá', 'Mobiliário e equipamento', 'Mobiliário'], ['Agua', 'Água, luz e gás', 'Água']]);
    assert.equal(p.linhas.filter((l) => l.tipo === 'acerto').length, 2, 'o pagamento entre os dois e o «Liquidar todos os saldos» são acertos');
  });

  test('um CSV bom, com acentos de verdade, fica igual e a janela não diz nada', () => {
    const bom = DELE.join('\n');
    assert.equal(app.swRepararCodificacao(bom), bom);
    assert.equal(app.swRepararCodificacao('Data,Descrição\n2026-01-01,Ã© de propósito'), 'Data,Descrição\n2026-01-01,Ã© de propósito',
      'um «Ã©» no meio de texto bom não estraga o resto');
    const dito = abrir(DELE);
    assert.doesNotMatch(dito.janela.corpo, /acentos estragados/);
    assert.equal(app.swHead[1], 'Descrição');
  });

  test('o «â€™» do Windows-1252 também volta a «’», e um CSV só com ASCII não muda', () => {
    const w = Buffer.from('Data,Descrição\n2026-01-01,O ’Zé’ pagou', 'utf8');
    const cp = [...w].map((b) => ({ 0x80: '€', 0x82: '‚', 0x84: '„', 0x85: '…', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x96: '–', 0x97: '—', 0x99: '™' })[b] || String.fromCharCode(b)).join('');
    assert.notEqual(cp, 'Data,Descrição\n2026-01-01,O ’Zé’ pagou', 'controlo: vem estragado');
    assert.equal(app.swRepararCodificacao(cp), 'Data,Descrição\n2026-01-01,O ’Zé’ pagou');
    assert.equal(app.swRepararCodificacao('Date,Description\n2026-01-01,Rent'), 'Date,Description\n2026-01-01,Rent');
  });
});
