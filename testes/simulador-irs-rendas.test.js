// O simulador do IRS das rendas (KAN-197): a conta (worker/src/lib/simulador-irs.js)
// e o guia que a mostra (worker/src/guias/simulador-irs-rendas.js).
//
// O que aqui se guarda:
// - que o worker lê as regras do IRS de 2026 do próprio ficheiro da app
//   (web/app/irs-2026.js, por worker/src/lib/irs-regras.js) e que o objeto é
//   o mesmo que a app lê, campo a campo;
// - que, sem englobar, a taxa de cada troço do ano é a mesma que a app dá ao
//   mesmo contrato (irs.js:irsSegmentosDoAno), para muitos contratos: de
//   habitação permanente, não permanente e não habitacionais, com a renda
//   abaixo e acima do limite da renda moderada, celebrados antes de 2019, nas
//   regras de 2019 e nas de 2023, com prazos curtos e longos e com as
//   renovações automáticas do Código Civil;
// - o exemplo do Ofício-Circulado n.º 20268/2024 (contrato de 5 anos de
//   2019, renovado em 2024: 13 %);
// - o imposto dos escalões contra a regra da lei (art. 68.º n.º 2: o limite
//   do maior escalão à taxa média da coluna B, o resto à taxa normal A), a
//   taxa adicional de solidariedade e o quociente conjugal;
// - os três exemplos do guia, feitos à mão, contra a conta e contra o texto
//   da tabela do guia;
// - os erros dos dados que não fecham, e que nenhuma combinação de campos
//   parte a página;
// - o que a verificação fiscal independente do guia corrigiu: a renda
//   moderada medida pela renda inteira do contrato com a quota de um
//   comproprietário, o ano com uma renovação repartido pelos meses (com os
//   casos feitos à mão), a nota do Orçamento de 2027 sem «aprovou», as
//   regiões autónomas, o teto do mínimo de existência, o RSAA no
//   englobamento, no Programa de Apoio ao Arrendamento e na residência
//   temporária, e os números do texto tirados das regras.

import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { carregarApp, repor } from './arnes.js';
import { regrasIrs } from '../worker/src/lib/irs-regras.js';
import { simularIrsDasRendas, coletaPelosEscaloes, periodosDoContrato, deducaoEspecifica, referenciaDoMinimo, aoCentimo, tetoDoMinimo }
  from '../worker/src/lib/simulador-irs.js';
import { GUIA } from '../worker/src/guias/simulador-irs-rendas.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { paginaGuia, lerCalculadora } from '../worker/src/guia-vista.js';

const app = carregarApp({ hoje: '2026-12-07' });
afterEach(() => repor(app));
const R = regrasIrs(2026);
const copia = (x) => JSON.parse(JSON.stringify(x));

/* Um contrato da app com os períodos que o simulador tira do início e do
   prazo (o inicial e as renovações automáticas, no bloco fiscal).
   Recebe: inicio — 'AAAA-MM-DD'; prazo — anos; renda — euros por mês; fin — 'hp', 'hnp' ou 'nh'.
   Devolve: o contrato normalizado da app. */
function contratoDaApp(inicio, prazo, renda, fin) {
  const ps = periodosDoContrato(inicio, prazo, 2026);
  const c = app.normContract({ id: 'C1', name: 'Ensaio', propertyId: 'P1', rent: renda, start: inicio, end: ps[0].fim,
    fisco: { estado: 'declarado', finalidade: fin } });
  Object.assign(c.fisco, { celebracao: inicio, renovacoes: ps.slice(1).map((p, i) => ({ id: 'R' + i, inicio: p.inicio, fim: p.fim })) });
  return c;
}

/* A tabela do n.º 1 do art. 68.º na redação do Decreto-Lei n.º 212/2026, à
   letra do Diário da República: o limite de cada escalão, a taxa normal (A)
   e a média (B), em %. */
const ART68 = [
  { ate: 8342, normal: 12.2, media: 12.2 }, { ate: 12587, normal: 15.2, media: 13.212 }, { ate: 17838, normal: 20.7, media: 15.416 },
  { ate: 23089, normal: 23.6, media: 17.277 }, { ate: 29397, normal: 30.6, media: 20.136 }, { ate: 43090, normal: 34.6, media: 24.732 },
  { ate: 46566, normal: 43.1, media: 26.103 }, { ate: 86634, normal: 44.6, media: 34.658 }, { ate: null, normal: 48, media: null },
];

/* O imposto do art. 68.º pela regra do n.º 2: o limite do maior escalão que
   cabe no rendimento à taxa média dele, e o excedente à taxa normal do
   escalão seguinte. Recebe: rc — o rendimento coletável. Devolve: o imposto. */
function pelaLei(rc) {
  if (rc <= ART68[0].ate) return rc * ART68[0].normal / 100;
  let i = 0;
  while (ART68[i + 1].ate != null && rc > ART68[i + 1].ate) i++;
  return ART68[i].ate * ART68[i].media / 100 + (rc - ART68[i].ate) * ART68[i + 1].normal / 100;
}

/* Os troços de um ano com os seguidos da mesma taxa juntos num só (a app
   parte o ano em cada período mesmo quando a taxa não muda).
   Recebe: ts — [{de, ate, taxa}]. Devolve: [[de, ate, taxa]]. */
function juntos(ts) {
  const out = [];
  for (const t of ts) {
    const u = out[out.length - 1];
    if (u && u[2] === t.taxa) u[1] = t.ate;
    else out.push([t.de, t.ate, t.taxa]);
  }
  return out;
}

describe('as regras do simulador são as da app', () => {
  test('o worker lê o irs-2026.js da app, e o objeto é o mesmo que a app lê', () => {
    const daApp = copia(app.irsAno(2026));
    delete daApp.pedido; delete daApp.exato;
    assert.deepEqual(copia(R), daApp);
    assert.equal(R.taxas.rendaModerada.limiteMensal, 2300, 'controlo: o limite da renda moderada de 2026');
  });

  test('sem englobar, a taxa de cada troço de 2026 é a que a app dá ao mesmo contrato', () => {
    let vistos = 0, comReducao = 0, partidos = 0;
    for (const fin of ['hp', 'hnp', 'nh']) {
      for (const renda of [1000, 2500]) {
        for (const inicio of ['2015-03-01', '2019-02-01', '2020-07-15', '2021-06-01', '2022-01-10', '2023-06-01', '2023-10-07',
          '2024-02-01', '2025-11-30', '2026-03-01', '2026-09-15']) {
          for (const prazo of [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25]) {
            const s = simularIrsDasRendas({ rendaMensal: renda, finalidade: fin, inicio, prazo }, R);
            const a = copia(app.irsSegmentosDoAno(contratoDaApp(inicio, prazo, renda, fin), 2026));
            const onde = fin + ' ' + renda + ' € ' + inicio + ' ' + prazo + ' anos';
            assert.deepEqual(juntos(s.semEnglobar.trocos), juntos(a), onde);
            vistos++;
            if (s.duracao.aplica) comReducao++;
            if (s.semEnglobar.trocos.length > 1) partidos++;
          }
        }
      }
    }
    assert.ok(vistos > 700 && comReducao > 50 && partidos > 5, 'controlo: casos com redução e com o ano partido (' + [vistos, comReducao, partidos] + ')');
  });

  test('o exemplo do Ofício-Circulado n.º 20268/2024: 5 anos desde 1 de fevereiro de 2019, renovado em 2024, paga 13 %', () => {
    const s = simularIrsDasRendas({ rendaMensal: 2500, finalidade: 'hp', inicio: '2019-02-01', prazo: 5 }, R);
    assert.equal(s.semEnglobar.taxa, 13);
    assert.equal(s.semEnglobar.motivo, 'duracao');
    assert.deepEqual(s.duracao.trocos.map((t) => [t.inicioDoPeriodo, t.fimDoPeriodo]), [['2024-02-01', '2029-01-31']]);
  });

  test('a renovação automática: pelo mesmo prazo, ou por três anos se o prazo for mais curto', () => {
    assert.deepEqual(periodosDoContrato('2024-01-01', 1, 2026), [{ inicio: '2024-01-01', fim: '2024-12-31' }, { inicio: '2025-01-01', fim: '2027-12-31' }]);
    assert.deepEqual(periodosDoContrato('2016-05-01', 5, 2026).map((p) => p.inicio), ['2016-05-01', '2021-05-01', '2026-05-01']);
  });

  // KAN-233, decisão do Martinho: os três anos vieram com a Lei n.º 13/2019 (em vigor a 13 de fevereiro de 2019); um
  // contrato de antes renova-se pelo mesmo prazo, como na app (contrato.js:CT_LEI_13_2019)
  test('um contrato que começou antes de 13 de fevereiro de 2019 renova-se pelo mesmo prazo, mesmo que seja curto', () => {
    assert.deepEqual(periodosDoContrato('2018-03-01', 1, 2021).map((p) => [p.inicio, p.fim]),
      [['2018-03-01', '2019-02-28'], ['2019-03-01', '2020-02-29'], ['2020-03-01', '2021-02-28'], ['2021-03-01', '2022-02-28']]);
    assert.deepEqual(periodosDoContrato('2019-01-15', 2, 2026).map((p) => p.inicio),
      ['2019-01-15', '2021-01-15', '2023-01-15', '2025-01-15'], 'janeiro de 2019, antes da lei: dois anos de cada vez');
    assert.deepEqual(periodosDoContrato('2019-02-12', 1, 2026).map((p) => p.inicio).slice(0, 3),
      ['2019-02-12', '2020-02-12', '2021-02-12'], 'o último dia antes da lei');
    assert.deepEqual(periodosDoContrato('2019-02-13', 1, 2026).map((p) => p.inicio),
      ['2019-02-13', '2020-02-13', '2023-02-13', '2026-02-13'], 'o dia em que a lei entrou em vigor: três anos');
  });
});

describe('o englobamento estimado', () => {
  test('os escalões das regras dão o imposto da regra da lei, ao cêntimo arredondado da coluna B', () => {
    for (let rc = 0; rc <= 120000; rc += 137.37) {
      const sol = Math.max(0, rc - 80000) * 0.025;
      assert.ok(Math.abs(coletaPelosEscaloes(rc, false, R) - pelaLei(rc) - sol) < 0.5, 'rc ' + rc.toFixed(2));
    }
  });

  test('a taxa adicional de solidariedade e o quociente conjugal', () => {
    assert.ok(Math.abs(coletaPelosEscaloes(100000, false, R) - pelaLei(100000) - 500) < 0.5, '2,5 % sobre os 20 000 € acima de 80 000 €');
    const t300 = coletaPelosEscaloes(300000, false, R) - coletaPelosEscaloes(250000, false, R);
    assert.equal(aoCentimo(t300), aoCentimo(50000 * (0.48 + 0.05)), 'acima de 250 000 €, 48 % e 5 %');
    assert.equal(aoCentimo(coletaPelosEscaloes(60000, true, R)), aoCentimo(2 * coletaPelosEscaloes(30000, false, R)));
  });

  test('a dedução específica é 8,54 vezes o IAS de 2026, e a referência do mínimo de existência a maior das duas', () => {
    assert.equal(deducaoEspecifica(R), 4587.09);
    assert.equal(referenciaDoMinimo(R), 12880);
  });
});

/* Os três exemplos do guia, feitos à mão (as contas na pesquisa da folha):
   o caso, e o que cada número tem de dar. */
const EXEMPLOS = [
  { e: { rendaMensal: 750, despesas: 1200, finalidade: 'hp', outros: 20000 },
    liquido: 7800, sem: 780, taxa: 10, rcOutros: 15412.91, impostoSem: 2247.92, rcCom: 23212.91, impostoCom: 4027.07, eng: 1779.15,
    compensa: 'nao-englobar', diferenca: 999.15 },
  { e: { rendaMensal: 2500, despesas: 2000, finalidade: 'hp', inicio: '2019-02-01', prazo: 5, conjunta: true, outros: 30000, outros2: 25000 },
    liquido: 28000, sem: 3640, taxa: 13, rcOutros: 45825.82, impostoSem: 7895.19, rcCom: 73825.82, impostoCom: 17039.81, eng: 9144.62,
    compensa: 'nao-englobar', diferenca: 5504.62 },
  { e: { rendaMensal: 600, despesas: 700, finalidade: 'nh', outros: 14000 },
    liquido: 6500, sem: 1820, taxa: 28, rcOutros: 9412.91, impostoSem: 1180.5, rcCom: 15912.91, impostoCom: 2351.42, eng: 1170.92,
    compensa: 'englobar', diferenca: 649.08 },
];

/* Euros como o texto do guia os escreve, com o espaço normal nos milhares.
   Recebe: v — o valor. Devolve: o texto («1 779,15 €»). */
const eur = (v) => { const [i, d] = v.toFixed(2).split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ',' + d + ' €'; };

describe('os três exemplos do guia', () => {
  test('a conta dá os números feitos à mão', () => {
    for (const x of EXEMPLOS) {
      const r = simularIrsDasRendas(x.e, R);
      assert.equal(r.liquido, x.liquido);
      assert.equal(r.semEnglobar.taxa, x.taxa);
      assert.equal(r.semEnglobar.imposto, x.sem);
      assert.deepEqual([r.englobamento.rcOutros, r.englobamento.impostoSem, r.englobamento.rcCom, r.englobamento.impostoCom, r.englobamento.imposto],
        [x.rcOutros, x.impostoSem, x.rcCom, x.impostoCom, x.eng]);
      assert.equal(r.compensa, x.compensa);
      assert.equal(r.diferenca, x.diferenca);
    }
  });

  test('a tabela dos exemplos no guia escreve os mesmos números', () => {
    const tab = GUIA.partes.find((p) => p.id === 'exemplos').blocos.find((b) => b.tabela).tabela;
    EXEMPLOS.forEach((x, i) => {
      const linha = tab.linhas[i].join(' ').replace(/[  ]/g, ' '); // o guia escreve os números com o espaço fino
      for (const v of [x.sem, x.rcOutros, x.impostoSem, x.rcCom, x.impostoCom, x.eng, x.diferenca]) assert.ok(linha.includes(eur(v)), 'exemplo ' + (i + 1) + ': ' + eur(v));
    });
  });
});

describe('os dados que não fecham', () => {
  test('cada erro vai para o campo que o explica', () => {
    assert.equal(simularIrsDasRendas({ rendaMensal: 0, finalidade: 'hp' }, R).campo, 'renda');
    // KAN-421: um contrato que começa em 2027 pede as rendas recebidas em 2026, e já não se recusa
    assert.equal(simularIrsDasRendas({ rendaMensal: 500, finalidade: 'hp', inicio: '2027-01-01' }, R).campo, 'meses');
    assert.equal(simularIrsDasRendas({ rendaMensal: 500, finalidade: 'hp', prazo: 5 }, R).campo, 'inicio');
    // KAN-421: as rendas recebidas podem passar os meses do contrato (as adiantadas e as em atraso); o teto é só o do campo
    assert.equal(simularIrsDasRendas({ rendaMensal: 500, finalidade: 'hp', inicio: '2026-09-15', meses: 6 }, R).erro, undefined);
    const meses = simularIrsDasRendas({ rendaMensal: 500, finalidade: 'hp', inicio: '2026-09-15', meses: 25 }, R);
    assert.equal(meses.campo, 'meses');
    assert.match(meses.erro, /de 1 a 24 meses/);
    assert.equal(simularIrsDasRendas({ rendaMensal: 500, finalidade: 'hp', conjunta: true, outros: 10000 }, R).campo, 'outros2');
    assert.equal(simularIrsDasRendas({ rendaMensal: 500, finalidade: 'hp', inicio: '2026-09-15' }, R).meses, 4, 'em branco, os meses do contrato');
  });

  test('o RSAA só pode caber num contrato de habitação celebrado desde 1 de setembro de 2026, com o prazo mínimo', () => {
    const r = (e) => simularIrsDasRendas({ rendaMensal: 800, ...e }, R).rsaa;
    assert.equal(r({ finalidade: 'hp', inicio: '2026-10-01', prazo: 3 }).possivel, true);
    assert.equal(r({ finalidade: 'hp', inicio: '2026-10-01', prazo: 2 }).motivo, 'prazo');
    assert.equal(r({ finalidade: 'hp', inicio: '2026-08-31', prazo: 5 }).motivo, 'antes');
    assert.equal(r({ finalidade: 'nh', inicio: '2026-10-01', prazo: 5 }).motivo, 'nao-habitacional');
    assert.equal(r({ finalidade: 'hnp', inicio: '2026-10-01', prazo: 1 }).possivel, true, '3 meses na residência temporária');
  });

  test('nenhuma combinação dos campos parte a página, e o resultado diz sempre que é uma estimativa', () => {
    const valores = { renda: ['', '750', '2500', 'abc'], meses: ['', '3', '13'], despesas: ['', '9000'], fim: ['hp', 'nh', ''],
      inicio: ['', '2019-02-01', '2026-10-01', '31/02/2020'], prazo: ['', '5', '0'], declaracao: ['sozinho', 'conjunta'], outros: ['', '0', '50000'],
      outros2: ['', '20000'] };
    const nomes = Object.keys(valores);
    let n = 0, comResultado = 0;
    const antes = console.error;
    const erros = [];
    console.error = (...a) => erros.push(a.join(' '));
    try {
      for (let k = 0; k < 600; k++) {
        const q = new URLSearchParams(nomes.map((nome, j) => [nome, valores[nome][(k * (j + 3) + j * 7 + Math.floor(k / (j + 2))) % valores[nome].length]]));
        const lido = lerCalculadora(GUIA.calculadora, q);
        if (lido.resultado) {
          comResultado++;
          assert.match(lido.resultado.notas[0], /^É uma estimativa/);
        }
        n++;
      }
    } finally { console.error = antes; }
    assert.deepEqual(erros, [], 'nenhuma conta rebentou');
    assert.ok(n === 600 && comResultado > 30, 'controlo: ' + comResultado + ' com resultado');
  });

  test('a página desenha o resultado com a tabela das opções e a que se aplica em destaque', async () => {
    const h = await paginaGuia({ raiz: true, guia: GUIA, guias: [...GUIAS, GUIA],
      consulta: new URLSearchParams('renda=750&despesas=1200&fim=hp&declaracao=sozinho&outros=20000') }).text();
    assert.match(h, /<tr role="row" class="destaque"><th scope="row" role="rowheader">Renda moderada<\/th>/);
    assert.match(h, /É a que se aplica: contrato de habitação com a renda até 2 300 € por mês\./);
    assert.match(h, /<dt>O que compensa<\/dt><dd>Não englobar: pagas 999,15 € a menos\.<\/dd>/);
    assert.doesNotMatch(h, /calc-erro/);
  });
});

/* O calcular do guia com os campos todos em branco menos os dados.
   Recebe: v — os campos com valor. Devolve: o resultado do calcular. */
const calcula = (v) => GUIA.calculadora.calcular({ renda: null, quota: null, meses: null, despesas: null, fim: 'hp', inicio: null, prazo: null,
  declaracao: 'sozinho', outros: null, outros2: null, ...v });

/* Todo o texto do guia que a pessoa lê, junto (para procurar números). */
function textoDoGuia() {
  const out = [GUIA.paraQuem, GUIA.resposta, ...GUIA.perguntas.flatMap((q) => [q.p, ...(typeof q.r === 'string' ? [q.r] : q.r.flatMap((b) => b.p ? [b.p] : b.info))])];
  const blocos = (bs) => bs.forEach((b) => { for (const k of ['p', 'info', 'cond']) if (b[k]) out.push(...[].concat(b[k])); if (b.nota) out.push(b.texto, ...(b.cond || [])); });
  GUIA.partes.forEach((p) => { (p.intro || []).forEach((t) => out.push(t)); if (p.blocos) blocos(p.blocos); (p.seccoes || []).forEach((x) => blocos(x.blocos)); });
  return out.join('\n').replace(/[   ]/g, ' ');
}

describe('as regras que a verificação fiscal do guia acertou', () => {
  // verificação fiscal, S-1
  test('a renda moderada mede a renda inteira do contrato; o imposto é o da quota (3 000 € a 50 %: 25 %, e não 10 %)', () => {
    const r = simularIrsDasRendas({ rendaMensal: 3000, quota: 50, despesas: 600, finalidade: 'hp' }, R);
    assert.equal(r.bruto, 18000);
    assert.equal(r.liquido, 17400);
    assert.equal(r.moderada.aplica, false);
    assert.equal(r.moderada.motivo, 'acima');
    assert.equal(r.semEnglobar.taxa, 25);
    assert.equal(r.semEnglobar.imposto, 4350);
    const g = calcula({ renda: 3000, quota: 50, despesas: 600 });
    assert.match(g.tabela.linhas[2][3], /^Não se aplica: a renda do contrato passa os 2\s300\s€ por mês\.$/u);
    assert.equal(g.linhas[0].rotulo, 'A tua parte das rendas de 2026 (50 % de 12 meses)');
    // a quota não muda o teste do limite: 2 000 € a 50 % continua moderada, sobre os 12 000 € da parte
    const m = simularIrsDasRendas({ rendaMensal: 2000, quota: 50, finalidade: 'hp' }, R);
    assert.equal(m.moderada.aplica, true);
    assert.equal(m.semEnglobar.imposto, 1200);
    // em branco, 100 %; fora de 1 a 100, erro no campo
    assert.equal(simularIrsDasRendas({ rendaMensal: 1000, finalidade: 'hp' }, R).bruto, 12000);
    assert.equal(simularIrsDasRendas({ rendaMensal: 1000, quota: 0, finalidade: 'hp' }, R).campo, 'quota');
    const campo = GUIA.calculadora.campos.find((c) => c.nome === 'quota');
    assert.deepEqual([campo.tipo, campo.min, campo.max, campo.opcional], ['inteiro', 1, 100, true]);
    const p = GUIA.partes.find((x) => x.id === 'simulador').blocos[0].p;
    assert.match(p, /escreve a renda inteira do contrato e a tua quota/);
    assert.doesNotMatch(p, /só a tua parte da renda/);
  });

  // verificação fiscal, S-7 (os casos C4, C11 e o contrato de 2016)
  test('um ano com uma renovação reparte as rendas pelos meses de cada período', () => {
    // C4: 5 anos de 2021-07-01, renova a 2026-07-01: 6 meses a 23 % e 6 a 13 %
    const c4 = simularIrsDasRendas({ rendaMensal: 2400, despesas: 800, finalidade: 'hp', inicio: '2021-07-01', prazo: 5, outros: 40000 }, R);
    assert.deepEqual(c4.semEnglobar.trocos.map((t) => [t.taxa, t.mesesNoAno]), [[23, 6], [13, 6]]);
    assert.equal(c4.semEnglobar.imposto, 5040);
    assert.equal(c4.duracao.imposto, 5040);
    assert.equal(c4.englobamento.imposto, 11668.15, 'o englobamento não muda');
    // C11: 2 anos de 2021-07-01, renovado por 3 anos: 6 meses a 24 % e 6 a 25 %
    assert.equal(simularIrsDasRendas({ rendaMensal: 2400, finalidade: 'hp', inicio: '2021-07-01', prazo: 2 }, R).semEnglobar.imposto, 7056);
    // 5 anos de 2016-03-01, renovado a 2026-03-01: 2 meses a 25 % e 10 a 14 %
    assert.equal(simularIrsDasRendas({ rendaMensal: 2400, finalidade: 'hp', inicio: '2016-03-01', prazo: 5 }, R).semEnglobar.imposto, 4224);
    // uma renovação a meio do mês: o mês vai para o último troço que o toca, como a app (fisco-resumo.js:fiscoTrocoDaRenda)
    const meio = simularIrsDasRendas({ rendaMensal: 1000, finalidade: 'hp', inicio: '2021-07-15', prazo: 5 }, R);
    assert.deepEqual(meio.semEnglobar.trocos.map((t) => t.mesesNoAno), [6, 6]);
    const nota = calcula({ renda: 2400, despesas: 800, inicio: '2021-07-01', prazo: 5 }).notas.find((n) => /renova-se/.test(n));
    assert.match(nota, /reparte as rendas pelos meses de cada um/);
  });

  // verificação fiscal, S-2; desde o KAN-354 (2026-12-19), o fim aprovado diz-se como aprovado e ainda por publicar
  // (a proposta do S-2), e já não como «proposta», que o Parlamento votou a 20 de novembro de 2026
  test('a nota da renda moderada diz a lei em vigor, e o fim aprovado ainda por publicar', () => {
    const notas = calcula({ renda: 750 }).notas.join(' ');
    assert.match(notas, /Nas rendas de 2026 valem os 10 %: a lei em vigor dá-os às rendas de 2026 a 2029/);
    assert.match(notas, /a 19 de dezembro de 2026 a lei ainda não estava publicada/);
    assert.match(notas, /não diz que a mudança conta para as rendas de 2026/);
    assert.doesNotMatch(notas + textoDoGuia(), /proposta do Orçamento/);
  });

  // verificação fiscal, S-3
  test('as taxas do continente, e as regiões autónomas ditas no guia e no resultado', () => {
    assert.match(GUIA.paraQuem, /Açores/);
    assert.ok(calcula({ renda: 750 }).notas.some((n) => /Açores/.test(n) && /Madeira/.test(n)));
    const fora = GUIA.partes.find((x) => x.id === 'fora').blocos.find((b) => b.info).info.join(' ');
    assert.match(fora, /Açores/);
    assert.ok(GUIA.fontes.some((f) => f.id === 'dlr15a') && GUIA.fontes.some((f) => f.id === 'dlr17m'));
  });

  // verificação fiscal, S-4 (o caso C6)
  test('o mínimo de existência vai até perto de 16 000 €, conta as rendas e não chega a um agregado rico', () => {
    const t = tetoDoMinimo(R);
    assert.ok(Math.abs(t.L - 14628) < 0.02, String(t.L));
    assert.ok(Math.abs(t.teto - 15886.45) < 0.01, String(t.teto));
    const temNota = (v) => calcula(v).notas.some((n) => /mínimo de existência/.test(n));
    assert.equal(temNota({ renda: 3000, fim: 'nh', declaracao: 'conjunta', outros: 300000, outros2: 0 }), false, 'C6: acima de 2,2 × 14 × IAS');
    assert.equal(temNota({ renda: 100, fim: 'nh', outros: 13000 }), true, '13 000 € + 1 200 € de rendas');
    assert.equal(temNota({ renda: 300, outros: 13000 }), false, '13 000 € + 3 600 € de rendas passa o teto');
    assert.equal(temNota({ renda: 1500, outros: 5000 }), false, 'a maior parte vem das rendas');
    assert.match(textoDoGuia(), /até perto de 16 000 € no ano/);
  });

  // verificação fiscal, S-5, S-6 e S-9
  test('o RSAA no englobamento, o Programa de Apoio ao Arrendamento e a residência temporária', () => {
    const hnp = calcula({ renda: 800, fim: 'hnp', inicio: '2026-10-01', prazo: 1, outros: 9000 });
    assert.match(hnp.tabela.linhas[3][3], /para um fim transitório, com o inquilino com residência fiscal noutro concelho/);
    assert.match(hnp.tabela.linhas[4][3], /Se o contrato estiver no RSAA/);
    assert.doesNotMatch(calcula({ renda: 800, inicio: '2026-10-01', prazo: 3 }).tabela.linhas[3][3], /fim transitório/);
    assert.match(calcula({ renda: 800, inicio: '2020-01-01', prazo: 5 }).tabela.linhas[3][3], /Programa de Apoio ao Arrendamento, continua isento/);
    const txt = textoDoGuia();
    assert.match(txt, /\{Decreto-Lei n\.º 97\/2026, artigo 15\.º, n\.º 2\|dl97a15\}/);
    assert.match(txt, /entram na conta da taxa dos teus outros rendimentos/);
    assert.match(txt, /só vale num contrato para um fim transitório/);
  });

  // verificação fiscal, S-8
  test('as taxas pela duração e a solidariedade no texto saem das regras', () => {
    const reg = R.taxas.duracao.find((x) => !x.ate);
    const e = (m) => reg.escaloes.find((x) => x.meses === m);
    const pc = (v) => String(v).replace('.', ',') + ' %';
    const duracao = GUIA.partes.find((x) => x.id === 'opcoes').seccoes.find((x) => x.id === 'duracao').blocos.find((b) => b.info).info.join(' ')
      .replace(/[  ]/g, ' '); // o espaço fino dos números, como espaço
    const serie = [];
    for (let t = e(60).taxa - e(60).porRenovacao; t >= e(60).minimo; t -= e(60).porRenovacao) serie.push(pc(t));
    assert.match(duracao, new RegExp(' pontos: ' + pc(e(60).taxa)));
    assert.ok(duracao.includes(serie.slice(0, -1).join(', ') + ' e ' + serie.at(-1)), duracao);
    assert.ok(duracao.includes(pc(e(120).taxa)) && duracao.includes(pc(e(240).taxa)));
    assert.equal(duracao, 'De 5 a menos de 10 anos, 10 pontos: 15 %. Cada renovação com a mesma duração desce mais 2 pontos, até 10 ' +
      'pontos pelas renovações: 13 %, 11 %, 9 %, 7 % e 5 %. De 10 a menos de 20 anos, 15 pontos: 10 %. De 20 anos ou mais, 20 pontos: 5 %.',
    'controlo: o texto de hoje');
    const sol = R.englobamento.solidariedade;
    const eng = GUIA.partes.find((x) => x.id === 'opcoes').seccoes.find((x) => x.id === 'englobamento').blocos.find((b) => b.info).info.join(' ')
      .replace(/[   ]/g, ' ');
    const eu = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' €';
    for (const x of sol) assert.ok(eng.includes(pc(x.taxa)) && eng.includes(eu(x.acima)), eu(x.acima));
  });
});
