// O simulador das mais-valias de uma casa vendida em 2026 (KAN-203): os
// coeficientes da Portaria n.º 457/2026/1 (worker/src/lib/coeficientes-mais-valias.js),
// a conta (worker/src/lib/simulador-mais-valias.js) e o guia que a mostra
// (worker/src/guias/mais-valias-casa-arrendada.js).
//
// O que aqui se guarda:
// - uns quantos coeficientes contra o quadro da portaria, à letra, e que o
//   quadro cobre todos os anos até 2025 sem buracos nem sobreposições;
// - a regra dos «mais de 24 meses» do art. 50.º, nos dias da fronteira;
// - os três exemplos do guia, feitos à mão (a casa comprada em 2005 e
//   arrendada, a herdada, a vendida com prejuízo), contra a conta e contra o
//   texto da tabela do guia;
// - o valor patrimonial maior do que o preço, a parte de um comproprietário,
//   a casa adquirida antes de 1989 e a herança aberta antes de 1989;
// - o casal em conjunto declara as quotas dos dois (a parte é a do casal), e
//   o mínimo de existência do art. 70.º, que a venda faz perder a quem tem
//   salários ou pensões baixos, feitos à mão; e as regras que o texto diz
//   (os 12 meses da habitação própria, o seguro financeiro e os 7,5 %, a data
//   do contrato-promessa, a prova pelo art. 139.º do CIRC, o n.º 1 do art. 6.º
//   do Código do Imposto do Selo);
// - os erros dos dados que não fecham, e que a página se desenha com o
//   formulário por POST, sem estilos nem eventos em linha.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { regrasIrs } from '../worker/src/lib/irs-regras.js';
import { coletaPelosEscaloes, deducaoEspecifica } from '../worker/src/lib/simulador-irs.js';
import { COEFICIENTES, coeficienteDoAno, ANO_DAS_VENDAS, PORTARIA_COEFICIENTES } from '../worker/src/lib/coeficientes-mais-valias.js';
import { simularMaisValia, passouDos24Meses, somaMeses, abatimentoDoMinimo, minimoDeExistencia,
  tetoDoAgregadoDoMinimo } from '../worker/src/lib/simulador-mais-valias.js';
import { GUIA } from '../worker/src/guias/mais-valias-casa-arrendada.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { paginaGuia, lerCalculadora, textoDaResposta } from '../worker/src/guia-vista.js';

const R = regrasIrs(2026);

describe('os coeficientes da Portaria n.º 457/2026/1', () => {
  test('são os das vendas de 2026', () => {
    assert.equal(ANO_DAS_VENDAS, 2026);
    assert.equal(PORTARIA_COEFICIENTES.numero, '457/2026/1');
    assert.match(PORTARIA_COEFICIENTES.url, /^https:\/\/diariodarepublica\.pt\/dr\/detalhe\/portaria\/457-2026-/);
  });

  test('uns quantos anos, à letra do quadro da portaria', () => {
    // «Até 1903 5 708,67», «1925 a 1936 229,67», «1988 3,40», «1989 3,07», «2005 1,43», «2009 1,33»,
    // «2010 1,31», «2012 a 2015 1,23», «2018 a 2020 1,20», «2022 1,08», «2024 1,02», «2025 1,00»
    const quadro = { 1850: 5708.67, 1903: 5708.67, 1930: 229.67, 1988: 3.40, 1989: 3.07, 2005: 1.43, 2009: 1.33, 2010: 1.31,
      2012: 1.23, 2015: 1.23, 2019: 1.20, 2022: 1.08, 2024: 1.02, 2025: 1.00 };
    for (const [ano, c] of Object.entries(quadro)) assert.equal(coeficienteDoAno(Number(ano)), c, 'ano ' + ano);
    assert.equal(coeficienteDoAno(2026), null);
  });

  test('o quadro cobre 1904 a 2025 sem buracos nem sobreposições', () => {
    assert.equal(COEFICIENTES.length, 77);
    assert.equal(COEFICIENTES[0].de, null);
    assert.equal(COEFICIENTES[0].ate, 1903);
    for (let i = 1; i < COEFICIENTES.length; i++) {
      assert.equal(COEFICIENTES[i].de, COEFICIENTES[i - 1].ate + 1, 'linha ' + i);
      assert.ok(COEFICIENTES[i].ate >= COEFICIENTES[i].de);
    }
    assert.equal(COEFICIENTES.at(-1).ate, 2025);
  });
});

describe('a conta', () => {
  test('mais de 24 meses: o próprio dia dos 24 meses ainda não passou', () => {
    assert.equal(passouDos24Meses('2024-06-15', '2026-06-15'), false);
    assert.equal(passouDos24Meses('2024-06-15', '2026-06-16'), true);
    assert.equal(somaMeses('2024-02-29', 24), '2026-03-01');
    const base = { valorVenda: 200000, dataVenda: '2026-06-15', valorAquisicao: 150000 };
    assert.equal(simularMaisValia({ ...base, dataAquisicao: '2024-06-15' }, R).coeficiente, 1);
    assert.equal(simularMaisValia({ ...base, dataAquisicao: '2024-06-14' }, R).coeficiente, 1.02);
  });

  test('exemplo 1: comprada em 2005, arrendada, obras em 2018, sozinho com 30 000 €', () => {
    const r = simularMaisValia({ valorVenda: 220000, dataVenda: '2026-06-15', despesasVenda: 6000, origem: 'compra',
      dataAquisicao: '2005-03-10', valorAquisicao: 100000, despesasCompra: 4000, obras: 10000, outros: 30000 }, R);
    // 100 000 × 1,43 = 143 000; 220 000 − 143 000 − 20 000 = 57 000; 50 % = 28 500
    assert.equal(r.aquisicaoCorrigida, 143000);
    assert.equal(r.encargos, 20000);
    assert.equal(r.maisValia, 57000);
    assert.equal(r.tributavel, 28500);
    // 30 000 − 4 587,09 = 25 412,91 → × 30,6 % − 3 076,08 = 4 700,27; + 28 500 = 53 912,91 → × 44,6 % − 8 613,10 = 15 432,06
    assert.equal(r.englobamento.rcOutros, 25412.91);
    assert.equal(r.englobamento.impostoSem, 4700.27);
    assert.equal(r.englobamento.impostoCom, 15432.06);
    assert.equal(r.englobamento.imposto, 10731.79);
    // a mesma conta do simulador do IRS das rendas
    assert.equal(r.englobamento.deducao, deducaoEspecifica(R));
    assert.equal(Math.round(coletaPelosEscaloes(53912.91, false, R) * 100) / 100, 15432.06);
  });

  test('exemplo 2: herdada num óbito de 2012, em conjunto', () => {
    const r = simularMaisValia({ valorVenda: 150000, dataVenda: '2026-09-30', despesasVenda: 5000, origem: 'heranca',
      dataAquisicao: '2012-03-10', valorAquisicao: 80000, conjunta: true, outros: 25000, outros2: 20000 }, R);
    // 80 000 × 1,23 = 98 400; 150 000 − 98 400 − 5 000 = 46 600; 50 % = 23 300
    assert.equal(r.maisValia, 46600);
    assert.equal(r.tributavel, 23300);
    // 35 825,82: metade 17 912,91 → × 23,6 % − 1 459,85 = 2 767,60 → × 2 = 5 535,19
    // 59 125,82: metade 29 562,91 → × 34,6 % − 4 251,96 = 5 976,81 → × 2 = 11 953,61
    assert.equal(r.englobamento.rcOutros, 35825.82);
    assert.equal(r.englobamento.impostoSem, 5535.19);
    assert.equal(r.englobamento.impostoCom, 11953.61);
    assert.equal(r.englobamento.imposto, 6418.42);
  });

  test('exemplo 3: comprada em 2022, vendida com prejuízo', () => {
    const r = simularMaisValia({ valorVenda: 255000, dataVenda: '2026-04-10', despesasVenda: 7000, origem: 'compra',
      dataAquisicao: '2022-05-20', valorAquisicao: 250000, despesasCompra: 12000, outros: 30000 }, R);
    // 250 000 × 1,08 = 270 000; 255 000 − 270 000 − 19 000 = −34 000; 50 % reporta-se: 17 000
    assert.equal(r.maisValia, -34000);
    assert.equal(r.tributavel, 0);
    assert.equal(r.reporte, 17000);
    assert.equal(r.englobamento, null);
  });

  test('o valor patrimonial maior do que o preço é o valor de realização', () => {
    const r = simularMaisValia({ valorVenda: 100000, dataVenda: '2026-06-15', vptVenda: 120000, dataAquisicao: '2020-01-10',
      valorAquisicao: 90000 }, R);
    assert.equal(r.usouVpt, true);
    assert.equal(r.valorRealizacao, 120000);
    // 120 000 − 90 000 × 1,20 = 12 000
    assert.equal(r.maisValia, 12000);
    assert.equal(simularMaisValia({ valorVenda: 100000, dataVenda: '2026-06-15', vptVenda: 80000, dataAquisicao: '2020-01-10',
      valorAquisicao: 90000 }, R).usouVpt, false);
  });

  test('a parte de um comproprietário', () => {
    const r = simularMaisValia({ valorVenda: 220000, dataVenda: '2026-06-15', dataAquisicao: '2005-03-10', valorAquisicao: 100000,
      parte: 50 }, R);
    // (220 000 − 143 000) × 50 % = 38 500; conta 50 %: 19 250
    assert.equal(r.minha, 38500);
    assert.equal(r.tributavel, 19250);
  });

  test('antes de 1989 não paga; uma herança aberta depois paga', () => {
    const antes = simularMaisValia({ valorVenda: 300000, dataVenda: '2026-06-15', dataAquisicao: '1988-12-31', valorAquisicao: 5000 }, R);
    assert.equal(antes.antesDoIrs, true);
    assert.equal(antes.tributavel, 0);
    const depois = simularMaisValia({ valorVenda: 300000, dataVenda: '2026-06-15', origem: 'heranca', dataAquisicao: '1989-01-01',
      valorAquisicao: 5000 }, R);
    assert.equal(depois.antesDoIrs, false);
    // 5 000 × 3,07 = 15 350; 300 000 − 15 350 = 284 650; 50 % = 142 325
    assert.equal(depois.tributavel, 142325);
  });

  test('os dados que não fecham', () => {
    const ok = { valorVenda: 200000, dataVenda: '2026-06-15', dataAquisicao: '2010-01-01', valorAquisicao: 100000 };
    assert.equal(simularMaisValia({ ...ok, valorVenda: 0 }, R).campo, 'venda');
    assert.equal(simularMaisValia({ ...ok, dataVenda: '2025-12-31' }, R).campo, 'datavenda');
    assert.equal(simularMaisValia({ ...ok, dataAquisicao: '2026-07-01' }, R).campo, 'dataaquisicao');
    assert.equal(simularMaisValia({ ...ok, valorAquisicao: null }, R).campo, 'aquisicao');
    assert.equal(simularMaisValia({ ...ok, conjunta: true, outros: 20000 }, R).campo, 'outros2');
  });
});

describe('o casal em conjunto, o mínimo de existência e as regras do texto', () => {
  // comprada em 2000, obras de 2019, um casal em conjunto com 35 000 € e 28 000 € de salários
  const M7 = { valorVenda: 260000, dataVenda: '2026-10-20', despesasVenda: 8000, origem: 'compra', dataAquisicao: '2000-09-01',
    valorAquisicao: 80000, despesasCompra: 3500, obras: 12000, conjunta: true, outros: 35000, outros2: 28000 };
  // comprada em 2010, sozinho, 10 000 € de pensão
  const M10 = { valorVenda: 120000, dataVenda: '2026-08-01', despesasVenda: 4000, origem: 'compra', dataAquisicao: '2010-01-15',
    valorAquisicao: 60000, despesasCompra: 2500, outros: 10000 };
  const campos = (e) => ({ venda: e.valorVenda, datavenda: e.dataVenda, vpt: null, despvenda: e.despesasVenda ?? null, origem: e.origem,
    dataaquisicao: e.dataAquisicao, aquisicao: e.valorAquisicao, despcompra: e.despesasCompra ?? null, obras: e.obras ?? null,
    parte: e.parte ?? null, declaracao: e.conjunta ? 'conjunta' : 'sozinho', outros: e.outros ?? null, outros2: e.outros2 ?? null });

  test('em conjunto, a parte é a do casal: metade cada um é 100 e paga 18 694,68 €', () => {
    // 260 000 − 80 000 × 1,71 − 23 500 = 99 700; 50 % = 49 850; à mão, pelo art. 68.º n.º 2: 18 694,38 (−0,30 do método)
    const m7 = simularMaisValia(M7, R);
    assert.equal(m7.maisValia, 99700);
    assert.equal(m7.tributavel, 49850);
    assert.equal(m7.englobamento.imposto, 18694.68);
    // cada um tem metade, e a parte do casal é 50 + 50 = 100
    assert.equal(simularMaisValia({ ...M7, parte: 100 }, R).englobamento.imposto, 18694.68);
    // o casal que só tem metade da casa (a outra é de um irmão): metade, e o guia avisa que a parte é a do casal
    const g = GUIA.calculadora.calcular(campos({ ...M7, parte: 50 }));
    assert.ok(g.linhas.some((l) => /^A parte do casal/.test(l.rotulo)));
    assert.equal(g.linhas.find((l) => l.destaque).valor, 8425.32);
    assert.ok(g.notas.some((n) => /parte do casal/.test(n) && /soma das duas/.test(n)), g.notas.join('\n'));
    // sozinho, a parte é a tua, sem a nota
    const s = GUIA.calculadora.calcular(campos({ ...M7, conjunta: false, outros2: null, parte: 50 }));
    assert.ok(s.linhas.some((l) => /^A tua parte/.test(l.rotulo)));
    assert.ok(!s.notas.some((n) => /parte do casal/.test(n)));
    const campo = GUIA.calculadora.campos.find((c) => c.nome === 'parte');
    assert.match(campo.rotulo + ' ' + campo.ajuda, /casal/);
  });

  test('o mínimo de existência, pelas alíneas do art. 70.º n.º 2, sem saltos', () => {
    const d = deducaoEspecifica(R);
    // n.º 4 a): 2,2 × 14 × 537,13 = 16 543,60
    assert.equal(tetoDoAgregadoDoMinimo(R), 16543.6);
    // a): 12 880 − (4 587,09 + 250 / 0,122) = 6 243,73
    assert.equal(abatimentoDoMinimo(12000, d, R), 6243.73);
    assert.equal(abatimentoDoMinimo(12880, d, R), 6243.73);
    // d): não passa os brutos menos as deduções (10 000 − 4 587,09)
    assert.equal(abatimentoDoMinimo(10000, d, R), 5412.91);
    // b) e c) encostam-se em L (14 628,01), e a c) acaba no teto do simulador do IRS (≈ 15 886 €)
    assert.ok(Math.abs(abatimentoDoMinimo(14628.0, d, R) - abatimentoDoMinimo(14628.02, d, R)) < 0.05);
    assert.equal(abatimentoDoMinimo(15900, d, R), 0);
    // n.º 2: sem salários ou pensões predominantes, nada
    assert.equal(minimoDeExistencia([{ salarios: 6000, outros: 7000 }], R).motivo, 'predominancia');
    assert.equal(minimoDeExistencia([{ salarios: 10000, outros: 34900 }], R).motivo, 'teto');
  });

  test('com 10 000 € de pensão, a venda perde o mínimo e custa 3 935,80 €', () => {
    const r = simularMaisValia(M10, R);
    // sem a venda: 10 000 − 4 587,09 − 5 412,91 (o mínimo) = 0; imposto 0
    assert.equal(r.englobamento.minimoSem, 5412.91);
    assert.equal(r.englobamento.impostoSem, 0);
    // com a venda: 44 900 € brutos > 16 543,60 € (n.º 4 a)): sem mínimo; 5 412,91 + 17 450 = 22 862,91 → 3 935,80
    // (à mão, pelo art. 68.º n.º 2: 3 935,78; antes da correção o simulador dava 3 275,42)
    assert.equal(r.englobamento.minimoCom, 0);
    assert.equal(r.englobamento.rcCom, 22862.91);
    assert.equal(r.englobamento.imposto, 3935.8);
    const g = GUIA.calculadora.calcular(campos(M10));
    assert.equal(g.linhas.find((l) => l.destaque).valor, 3935.8);
    const notas = g.notas.join('\n');
    assert.match(notas, /mínimo de existência abate 5.412,91.€/);
    assert.match(notas, /deixa de se aplicar/);
    assert.doesNotMatch(notas, /pode baixar|mais baixo/);
  });

  test('uma herança com 12 000 € de pensão perde o mínimo; uma venda pequena guarda-o', () => {
    // sem a venda: 12 000 − 4 587,09 − 6 243,73 = 1 169,18 → 142,64; com ela, 83 612,91 → 28 768,58
    const r = simularMaisValia({ valorVenda: 180000, dataVenda: '2026-07-01', origem: 'heranca', dataAquisicao: '1996-04-01',
      valorAquisicao: 15000, outros: 12000 }, R);
    assert.equal(r.englobamento.impostoSem, 142.64);
    assert.equal(r.englobamento.imposto, 28625.94);
    // 3 000 € de mais-valia e 8 000 € de pensão: 11 000 € brutos, a pensão predomina, o mínimo continua e o IRS é zero
    const p = simularMaisValia({ valorVenda: 103000, dataVenda: '2026-08-01', dataAquisicao: '2025-01-15', valorAquisicao: 100000,
      outros: 8000 }, R);
    assert.equal(p.englobamento.minimoCom, 6243.73);
    assert.equal(p.englobamento.imposto, 0);
  });

  test('o texto diz as regras como a lei: os 12 meses, o seguro financeiro, a promessa, o art. 139.º do CIRC, o n.º 1 do art. 6.º do CIS', () => {
    const tudo = (JSON.stringify(GUIA) + GUIA.perguntas.map((q) => textoDaResposta(q.r)).join(' ')).replace(/ /g, ' ');
    // nenhum texto diz que o mínimo baixa o imposto
    assert.doesNotMatch(tudo, /pode baixar o teu imposto|o imposto pode ser mais baixo/);
    // os dois marcos dos 12 meses
    assert.ok(tudo.includes('ou antes da compra da nova casa, se a compraste primeiro'));
    assert.doesNotMatch(tudo, /Se deixaste de lá morar há mais de 12/);
    // o seguro financeiro e os 7,5 %
    assert.ok(tudo.includes('seguro financeiro do ramo vida'));
    assert.ok(tudo.includes('7,5 % do valor investido por ano'));
    // a data da venda com o contrato-promessa
    assert.match(GUIA.calculadora.campos.find((c) => c.nome === 'datavenda').ajuda, /contrato-promessa/);
    // sem «mesmo sem reinvestimento»
    assert.doesNotMatch(tudo, /mesmo sem reinvestimento/);
    // a prova pelo art. 139.º do CIRC
    assert.ok(tudo.includes('procedimento do Código do IRC que o {artigo 44.º, n.os 5 e 6|cirs44} prevê'));
    // o n.º 1 do art. 6.º do CIS
    assert.ok(tudo.includes('artigo 6.º, n.º 1, alínea e), do Código do Imposto do Selo'));
  });
});

describe('o guia', () => {
  const consulta = (o) => new URLSearchParams(o);
  const EX1 = { venda: '220000', datavenda: '2026-06-15', despvenda: '6000', origem: 'compra', dataaquisicao: '2005-03-10',
    aquisicao: '100000', despcompra: '4000', obras: '10000', declaracao: 'sozinho', outros: '30000' };

  test('a tabela dos exemplos diz os números da conta', () => {
    const ex = GUIA.partes.find((p) => p.id === 'exemplos').blocos.find((b) => b.tabela).tabela;
    // os números vão com o espaço fino que não quebra (U+202F), lidos aqui como espaços
    const texto = ex.linhas.flat().join(' ').replace(/ /g, ' ');
    for (const n of ['57 000,00 €', '28 500,00 €', '10 731,79 €', '46 600,00 €', '23 300,00 €', '6 418,42 €', '34 000,00 €', '17 000,00 €']) {
      assert.ok(texto.includes(n), n);
    }
    // nenhum número fica com um espaço normal, que se partia ao fim da linha
    assert.doesNotMatch(ex.linhas.flat().join(' '), /\d (\d{3}(?!\d)|€|%)/);
  });

  test('os números do texto são os das regras', () => {
    const tudo = (JSON.stringify(GUIA.partes) + GUIA.resposta + GUIA.perguntas.map((q) => textoDaResposta(q.r)).join(' '))
      .replace(/ /g, ' ');
    assert.ok(tudo.includes('2 300 €'));
    assert.equal(R.taxas.rendaModerada.limiteMensal, 2300);
    assert.ok(tudo.includes('4 587,09 €'));
    assert.ok(tudo.includes('1,43'));
  });

  test('a calculadora lê os campos e dá o exemplo 1', () => {
    const r = lerCalculadora(GUIA.calculadora, consulta(EX1));
    assert.ok(r.resultado, JSON.stringify(r.campos.filter((x) => x.erro)));
    const imposto = r.resultado.linhas.find((l) => l.destaque);
    assert.equal(imposto.valor, 10731.79);
  });

  test('um erro volta ao campo dele', () => {
    const r = lerCalculadora(GUIA.calculadora, consulta({ ...EX1, datavenda: '2025-06-15' }));
    assert.equal(r.resultado, null);
    assert.match(r.campos.find((x) => x.campo.nome === 'datavenda').erro, /vendas de 2026/);
  });

  test('a página desenha-se por POST, sem estilos nem eventos em linha', async () => {
    assert.equal(GUIA.calculadora.metodo, 'post');
    for (const q of [null, consulta(EX1), consulta({ ...EX1, origem: 'heranca', dataaquisicao: '1980-01-01' })]) {
      const html = await paginaGuia({ raiz: true, guia: GUIA, consulta: q, guias: [...GUIAS, GUIA] }).text();
      assert.match(html, /<form class="calc-form" method="post"/);
      assert.doesNotMatch(html, /\sstyle=|\son[a-z]+=/i);
      if (q && q.get('dataaquisicao') === '1980-01-01') assert.match(html, /antes de 1989/);
    }
  });
});
