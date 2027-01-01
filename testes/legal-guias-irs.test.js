// Os guias públicos do IRS das rendas dizem o que a lei diz (auditoria de
// Legalidade de 2026-12-10, épico KAN-256): o guia «IRS das rendas»
// (worker/src/guia-vista.js), «Renda moderada e RSAA», «Arrendar quartos» e o
// simulador do IRS das rendas (worker/src/guias/ e worker/src/lib/simulador-irs.js).
//
// O que aqui se guarda, um bloco por cartão:
// - KAN-354: os 10 % das rendas moderadas dizem-se com o fim aprovado no
//   Orçamento do Estado para 2027 e ainda por publicar, com a data em que se
//   viu o Diário da República e a fonte do Parlamento, sem chamar «proposta»
//   ao que já foi aprovado;
// - KAN-360: o estado do Orçamento no guia da renda moderada tem a data no
//   título, e o calendário da redação final já não se diz como futuro;
// - KAN-428: o simulador não diz que o RSAA é só para contratos celebrados
//   desde 1 de setembro de 2026: a lei não o decide, e o guia diz que se
//   confirma com o IHRU ou a AT;
// - KAN-421: a renda conta no ano em que se recebe (a D22): o simulador
//   aceita um contrato que começa em 2027 com rendas recebidas em 2026, e
//   mais meses de renda do que os do contrato;
// - KAN-433: os benefícios fiscais só caem com a dívida que continua por
//   regularizar no fim do prazo da audição, ou, na Segurança Social, na
//   consulta (EBF, artigo 14.º, n.º 7);
// - KAN-430, KAN-353, KAN-352 e KAN-351: o guia dos quartos tem o RSAA do
//   quarto (isento de IRS e de selo), as taxas dos contratos longos, o limite
//   dos 10 % fixado pelo salário mínimo de 2026 e a hospedagem;
// - KAN-350: as deduções à coleta que passam o imposto podem mudar a
//   diferença entre englobar e não englobar;
// - KAN-361: as letras no código da freguesia não são «desde 2025».

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { GUIA as QUARTOS } from '../worker/src/guias/arrendar-quartos.js';
import { GUIA as RM } from '../worker/src/guias/renda-moderada-e-rsaa.js';
import { GUIA as SIM } from '../worker/src/guias/simulador-irs-rendas.js';
import { GUIAS } from '../worker/src/guias/indice.js';
import { simularIrsDasRendas } from '../worker/src/lib/simulador-irs.js';
import { regrasIrs } from '../worker/src/lib/irs-regras.js';

const R = regrasIrs(2026);
const DECLARAR = GUIAS.find((g) => g.slug === 'declarar-rendas');

/* Todo o texto de um guia (ou de uma parte dele), junto, com os espaços que
   não quebram como espaços normais.
   Recebe: x — o guia ou uma parte. Devolve: o texto. */
function texto(x) {
  return JSON.stringify(x, (k, v) => (typeof v === 'function' ? undefined : v)).replace(/[  ]/g, ' ');
}

/* O calcular do simulador com os campos todos em branco menos os dados.
   Recebe: v — os campos com valor. Devolve: o resultado do calcular. */
const calcula = (v) => SIM.calculadora.calcular({ renda: null, quota: null, meses: null, despesas: null, fim: 'hp', inicio: null,
  prazo: null, declaracao: 'sozinho', outros: null, outros2: null, ...v });

/* A fonte de um guia pelo id. Recebe: g — o guia; id. Devolve: a fonte, ou undefined. */
const fonte = (g, id) => (g.fontes || []).find((f) => f.id === id);

describe('KAN-354: o fim dos 10 % aprovado e por publicar, com a data e a fonte', () => {
  const AVISO = /aprovou o fim (dos|destes|deles)( 10 %)?[^]*19 de dezembro de 2026[^]*não estava publicad/;

  test('o guia dos quartos diz o fim aprovado na pergunta frequente e na parte do IRS', () => {
    const pergunta = QUARTOS.perguntas.find((q) => /Que imposto/.test(q.p));
    assert.match(texto(pergunta.r), AVISO);
    const irs = QUARTOS.partes.find((p) => p.id === 'irs');
    const nota = irs.blocos.find((b) => b.nota && /acabar em 2027/.test(b.nota));
    assert.ok(nota, 'a nota «Os 10 % podem acabar em 2027» na parte do IRS');
    assert.match(nota.texto.replace(/[  ]/g, ' '), /a 19 de dezembro de 2026, o Orçamento não estava publicado no Diário da República/);
    assert.match(nota.texto, /\|vot20\}/);
    assert.ok(fonte(QUARTOS, 'vot20') && /parlamento\.pt/.test(fonte(QUARTOS, 'vot20').url));
  });

  test('o simulador já não chama «proposta» ao fim dos 10 %, no resultado e no guia', () => {
    const notas = texto(calcula({ renda: 750 }).notas);
    assert.match(notas, /Nas rendas de 2026 valem os 10 %/);
    assert.match(notas, AVISO);
    assert.doesNotMatch(notas, /proposta do Orçamento/);
    assert.doesNotMatch(texto(SIM.partes), /proposta do Orçamento do Estado para 2027/);
    assert.match(texto(SIM.partes.find((p) => p.id === 'opcoes')), AVISO);
    assert.ok(fonte(SIM, 'vot20'));
  });

  test('o guia do IRS das rendas tem a mesma reserva na linha dos 10 %', () => {
    assert.match(texto(DECLARAR.partes), AVISO);
    assert.ok(fonte(DECLARAR, 'vot20'));
  });
});

describe('KAN-360: o estado do Orçamento do Estado para 2027 com a data em que se viu', () => {
  const orcamento = RM.partes.find((p) => p.id === 'orcamento-2027');
  const estado = orcamento.blocos.find((b) => b.grupo && /estado da lei/.test(b.grupo));

  test('o título diz a data, e o «hoje» sem data já não está', () => {
    assert.equal(estado.grupo, 'O estado da lei a 26 de dezembro de 2026');
    assert.doesNotMatch(texto(RM), /estado da lei hoje/);
  });

  test('a redação final de 9 de dezembro já não se diz como por fazer', () => {
    const t = texto(estado);
    assert.doesNotMatch(t, /Faltam a redação final, que vai até/);
    assert.match(t, /marcava a redação final, o acerto do texto aprovado, até 9 de dezembro/);
    assert.match(t, /A 26 de dezembro de 2026, a lei do Orçamento do Estado para 2027 não estava publicada/);
    assert.match(t, /\|caloe\}/);
    assert.match(t, /\|lei74a1\}/);
  });

  test('as frases do estado da publicação têm todas a mesma data, e o aviso di-la', () => {
    const t = texto(RM);
    assert.doesNotMatch(t, /(publicad[ao]|publicar) a 3 de dezembro|A 3 de dezembro de 2026 a lei|Ainda não é lei: a 3 de/);
    assert.doesNotMatch(t, /19 de dezembro de 2026/, 'nenhuma ficou com a data de antes');
    assert.match(texto(RM.aviso), /o estado do Orçamento do Estado para 2027 a 26 de dezembro de 2026/);
  });
});

describe('KAN-428: o RSAA de um contrato de antes de 1 de setembro de 2026 fica por confirmar', () => {
  const rsaa = (v) => calcula({ renda: 800, ...v }).tabela.linhas[3][3];

  test('um contrato de junho de 2026 não lê «Não se aplica», lê o que a lei não decide', () => {
    const t = rsaa({ inicio: '2026-06-01', prazo: 5 });
    assert.doesNotMatch(t, /Não se aplica|só contratos celebrados desde/);
    assert.match(t, /^Por confirmar: a lei não diz se um contrato celebrado antes de 1 de setembro de 2026 pode entrar no RSAA/);
    assert.match(t, /confirma com o Instituto da Habitação e da Reabilitação Urbana \(IHRU\) ou com as Finanças/);
    assert.match(t, /As rendas de antes dessa data não ficam isentas/);
  });

  test('o controlo: o contrato do antigo programa continua isento, e um de outubro continua possível', () => {
    assert.match(rsaa({ inicio: '2020-01-01', prazo: 5 }), /Programa de Apoio ao Arrendamento, continua isento/);
    assert.match(rsaa({ inicio: '2026-10-01', prazo: 3 }), /^Só se o contrato estiver no RSAA/);
    assert.equal(simularIrsDasRendas({ rendaMensal: 800, finalidade: 'hp', inicio: '2026-06-01', prazo: 5 }, R).rsaa.possivel, false,
      'a conta não dá a isenção que a lei não decide');
  });

  test('sem o início, e na parte «O RSAA», a regra da celebração desde setembro já não está', () => {
    assert.doesNotMatch(rsaa({}), /só contratos celebrados desde/);
    const parte = texto(SIM.partes.find((p) => p.id === 'opcoes').seccoes.find((s) => s.id === 'rsaa'));
    assert.doesNotMatch(parte, /só conta para contratos celebrados desde então|pela data e pelo prazo/);
    assert.match(parte, /a lei não diz se pode entrar no RSAA: confirma com o Instituto da Habitação e da Reabilitação Urbana \(IHRU\) ou com a AT/);
    assert.match(parte, /\{Decreto-Lei n\.º 97\/2026, artigo 18\.º, n\.º 1, alínea c\)\|dl97a18\}/);
    assert.match(parte, /desde a celebração do contrato \(\{anexo III, artigo 6\.º, n\.os 3 e 4\|dl97x3\}\)/);
    assert.ok(fonte(SIM, 'dl97a18'));
  });
});

describe('KAN-421: a renda conta no ano em que se recebe, também a adiantada', () => {
  const simula = (e) => simularIrsDasRendas({ rendaMensal: 600, finalidade: 'hp', ...e }, R);

  test('um contrato que começa a 1 de janeiro de 2027, com a renda de janeiro paga na assinatura, tem uma renda de 2026', () => {
    const r = simula({ inicio: '2027-01-01', meses: 1 });
    assert.equal(r.erro, undefined, String(r.erro));
    assert.equal(r.bruto, 600);
    assert.equal(r.mesesDoContrato, 0);
    assert.equal(r.semEnglobar.taxa, 10);
    assert.equal(r.semEnglobar.imposto, 60);
    const c = calcula({ renda: 600, inicio: '2027-01-01', meses: 1 });
    assert.ok(c.notas.some((n) => /Contámos 1 renda recebida em 2026, antes de o contrato começar/.test(n) && /\|cirs8\}/.test(n)));
  });

  test('o mesmo contrato com 20 anos paga a taxa da duração do período inicial', () => {
    const r = simula({ inicio: '2027-01-01', prazo: 20, meses: 1 });
    assert.equal(r.semEnglobar.taxa, 5);
    assert.equal(r.semEnglobar.imposto, 30);
    assert.match(calcula({ renda: 600, inicio: '2027-01-01', prazo: 20, meses: 1 }).tabela.linhas[1][3], /o período inicial, de 1 de janeiro de 2027/);
  });

  test('sem as rendas recebidas, o contrato de 2027 pede-as, e já não diz que não contam', () => {
    const r = simula({ inicio: '2027-01-01' });
    assert.equal(r.campo, 'meses');
    assert.doesNotMatch(r.erro, /não contam para o IRS de 2026/);
    assert.match(r.erro, /escreve as rendas dele que recebeste em 2026/);
  });

  test('um contrato de março de 2026 aceita 11 rendas, e um de janeiro 13', () => {
    assert.equal(simula({ inicio: '2026-03-01', meses: 11 }).bruto, 6600);
    assert.equal(simula({ inicio: '2026-01-01', meses: 13 }).bruto, 7800);
    assert.doesNotMatch(String(simula({ inicio: '2026-03-15', meses: 11 }).erro), /no máximo/);
  });

  test('o controlo: em branco continuam a contar os meses do contrato, sem nota a mais', () => {
    const r = simula({ inicio: '2026-03-01' });
    assert.equal(r.meses, 10);
    assert.equal(r.semEnglobar.imposto, 600);
    assert.ok(!calcula({ renda: 600, inicio: '2026-03-01' }).notas.some((n) => /Contámos/.test(n)));
  });

  test('o campo pede as rendas recebidas, e o guia diz porquê, com a caução', () => {
    const campo = SIM.calculadora.campos.find((c) => c.nome === 'meses');
    assert.equal(campo.rotulo, 'Rendas recebidas em 2026, em meses');
    assert.ok(campo.max > 12, 'mais de 12 no primeiro ano');
    assert.match(campo.ajuda, /adiantadas/);
    const t = texto(SIM.partes);
    assert.match(t, /As rendas contam no IRS do ano em que as recebes \(\{artigo 8\.º, n\.º 1, do Código do IRS\|cirs8\}\)/);
    assert.match(t, /\{artigos 1075\.º, n\.º 2, e 1076\.º, n\.º 1, do Código Civil\|cc1075\}/);
    assert.match(t, /a caução que recebeste é renda do ano em que a recebes \(\{Ofício-Circulado n\.º 20256, de 7 de junho de 2023, ponto 4\|oc20256\}\)/);
    for (const id of ['cirs8', 'cc1075', 'oc20256']) assert.ok(fonte(SIM, id), id);
  });
});

describe('KAN-433: o momento das dívidas que fazem perder os benefícios é o do artigo 14.º, n.º 7, do EBF', () => {
  const MOMENTO = /impostos por pagar (no fim do ano )?que continuem por pagar quando acaba o prazo para te pronunciares sobre a liquidação do IRS[^]*?(com )?contribuições à Segurança Social por regularizar quando a tua situação é consultada/;

  test('o guia de declarar já não diz «no fim dele» como o único momento', () => {
    const t = texto(DECLARAR);
    assert.doesNotMatch(t, /só valem num ano se, no fim dele, não tiveres dívidas por regularizar/);
    assert.match(t, MOMENTO);
    assert.match(t, /Se pagares o imposto em dívida até ao fim desse prazo, não perdes o benefício/);
    assert.match(t, /\{artigo 14\.º, n\.os 5 a 7, do Estatuto dos Benefícios Fiscais\|ebf14\}/);
  });

  test('o guia da renda moderada di-lo nos 10 %, na parte deles e na isenção do RSAA', () => {
    const t = texto(RM);
    assert.doesNotMatch(t, /dívidas ao fisco ou à segurança social por pagar no fim do ano/);
    assert.doesNotMatch(t, /num ano em que acabes com impostos ou contribuições por pagar, sem os teres contestado/);
    assert.doesNotMatch(t, /impostos ou contribuições por pagar, sem os teres contestado com garantia, e a dívida/);
    assert.equal((t.match(new RegExp(MOMENTO.source, 'g')) || []).length, 3, 'as três frases');
    assert.match(t, /Se pagares o imposto em dívida até ao fim desse prazo, não perdes a isenção/);
  });
});

describe('KAN-430: o quarto no arrendamento acessível, isento de IRS e de selo', () => {
  const pergunta = QUARTOS.perguntas.find((q) => /Que imposto se paga por arrendar um quarto/.test(q.p));
  const parte = (id) => QUARTOS.partes.find((p) => p.id === id);

  test('a pergunta dos impostos já não diz «Dois» sem exceção, e aponta para as condições', () => {
    const t = texto(pergunta);
    assert.doesNotMatch(t, /"Dois, como numa casa inteira/);
    assert.match(t, /Em regra, dois, como numa casa inteira/);
    assert.match(t, /não paga nenhum dos dois se o contrato cumprir o Regime Simplificado de Arrendamento Acessível/);
    assert.match(t, /\|dl97x3\}[^]*\|cis7\}[^]*\|dl97a14\}/);
    assert.match(t, /\{O IRS dos quartos\|#irs\}/);
  });

  test('a parte do IRS dá as condições do quarto, com as fontes, e liga ao guia do RSAA', () => {
    const g = parte('irs').blocos.find((b) => b.grupo === 'Um quarto no arrendamento acessível (RSAA)');
    assert.ok(g, 'o grupo do RSAA');
    const t = texto(g);
    for (const frase of ['residência temporária', 'residência fiscal noutro concelho', 'acesso autónomo à entrada da casa, a uma casa de banho completa e à cozinha',
      'janela, varanda ou marquise para o exterior', 'pelo menos 3 meses', 'até ao limite do concelho', 'até 15 de janeiro do ano seguinte ao da celebração',
      'também não paga o imposto do selo', '/guias/renda-moderada-e-rsaa']) assert.ok(t.includes(frase), 'falta: ' + frase);
    assert.match(t, /\{Decreto-Lei n\.º 97\/2026, anexo III, artigos 3\.º a 6\.º\|dl97x3\}/);
    assert.match(t, /\|portaria454a2\}/);
  });

  test('a parte de comunicar o contrato diz que o selo não se paga no RSAA, sem o prometer', () => {
    const t = texto(parte('financas'));
    assert.match(t, /Se o contrato do quarto cumprir o Regime Simplificado de Arrendamento Acessível \(RSAA\)[^]*não paga este selo/);
    assert.match(t, /Comunicas o contrato às Finanças na mesma/);
  });

  test('as fontes novas estão na lista, no Diário da República', () => {
    for (const id of ['dl97x3', 'dl97a14', 'dl97a18', 'portaria454a2', 'cis7']) {
      assert.match(fonte(QUARTOS, id).url, /^https:\/\/diariodarepublica\.pt\/dr\//, id);
    }
  });
});

describe('KAN-353: os quartos com as taxas mais baixas dos contratos longos', () => {
  const pergunta = QUARTOS.perguntas.find((q) => /Que imposto se paga por arrendar um quarto/.test(q.p));
  const irs = QUARTOS.partes.find((p) => p.id === 'irs').blocos[0].p.replace(/[  ]/g, ' ');

  test('a pergunta já não dá «25 % fora disso» como a única taxa', () => {
    const t = texto(pergunta);
    assert.doesNotMatch(t, /25 % fora disso, ou englobado/);
    assert.match(t, /25 % fora disso, ou menos num contrato de habitação permanente de 5 anos ou mais/);
    assert.match(t, /salvo se a duração do contrato der menos/);
    assert.match(t, /\{artigo 72\.º, n\.os 2 a 5 e 13, do Código do IRS\|cirs72\}/);
  });

  test('a parte do IRS dá as reduções, com o limite do n.º 23, e os 10 % que cedem', () => {
    assert.match(irs, /15 % de 5 a 10 anos, 10 % de 10 a 20 anos e 5 % a partir de 20 anos \(\{artigo 72\.º, n\.os 3 a 5\|cirs72\}\)/);
    assert.match(irs, /\{artigo 72\.º, n\.º 23\|cirs72\}/);
    assert.match(irs, /pagam 10 %, salvo se a duração do contrato der menos \(\{artigo 45\.º-C, n\.º 1/);
  });
});

describe('KAN-352: o limite dos 10 % é o do salário mínimo previsto para 2026', () => {
  test('o guia dos quartos já não diz «2,5 salários mínimos», e diz de onde vêm os 2 300 €', () => {
    const t = texto(QUARTOS);
    assert.doesNotMatch(t, /2,5 salários mínimos/);
    assert.match(t, /Os 2 300 € são 2,5 vezes a retribuição mínima mensal prevista para 2026, de 920 €/);
    assert.match(t, /\{Decreto-Lei n\.º 97\/2026, artigo 2\.º, n\.º 2, alínea a\)\|dl97a2\}; \{Decreto-Lei n\.º 139\/2025, artigo 3\.º\|dl139\}/);
    assert.match(t, /não sobem com o salário mínimo dos anos seguintes, mas uma portaria pode atualizá-los/);
    assert.match(fonte(QUARTOS, 'dl97a2').url, /^https:\/\/diariodarepublica\.pt\/dr\//);
    assert.match(fonte(QUARTOS, 'dl139').url, /^https:\/\/diariodarepublica\.pt\/dr\/detalhe\/decreto-lei\/139-2025/);
  });
});

describe('KAN-351: a fronteira com o alojamento local também tem a hospedagem', () => {
  const al = QUARTOS.partes.find((p) => p.id === 'alojamento-local');
  const tabela = al.blocos.find((b) => b.tabela).tabela;

  test('a tabela dá os quartos na tua residência e a hospedagem, cada um com o número do artigo 3.º', () => {
    const onde = tabela.linhas.find((l) => l[0] === 'Onde')[2];
    assert.match(onde, /^Nos quartos, a tua residência e domicílio fiscal, com 3 quartos no máximo \(\{Decreto-Lei n\.º 128\/2014, artigo 3\.º, n\.º 7\|dl128a3\}\)/);
    assert.match(onde, /Na hospedagem, quartos numa fração, num prédio ou numa parte de prédio com utilização independente, sem o máximo de 3, mas até 9 quartos e 27 hóspedes \(\{artigo 11\.º, n\.º 1\|dl128a11\}\), como numa casa onde não moras \(\{artigo 3\.º, n\.º 4\|dl128a3\}\)/);
    assert.equal(tabela.colunas[2], 'Alojamento local em quartos ou em hospedagem');
  });

  test('a opção pela categoria F também não existe na hospedagem', () => {
    const t = texto(al);
    assert.match(t, /só nas modalidades moradia e apartamento, não nos quartos nem na hospedagem \(\{artigo 28\.º, n\.º 14, do Código do IRS\|cirs28\}\)/);
  });
});

describe('KAN-350: as deduções à coleta que passam o imposto perdem-se, e a diferença pode mudar', () => {
  const t = () => texto(SIM.partes);

  test('«Como se lê o resultado» já não diz «com uma exceção»', () => {
    assert.doesNotMatch(t(), /não mudam a diferença, com uma exceção/);
    assert.match(t(), /em regra, não mudam a diferença, salvo nos casos que estão em \{O que a estimativa deixa de fora\|#fora\}/);
  });

  test('«O que a estimativa deixa de fora» tem o segundo caso, com o n.º 3, e sem dizer para que lado', () => {
    assert.match(t(), /As deduções à coleta só abatem até ao imposto, e o que passa perde-se[^]*\{artigo 78\.º, n\.º 3, do Código do IRS\|cirs78\}/);
    assert.match(t(), /Se as tuas deduções passarem o imposto de uma das opções, a diferença entre as duas pode mudar\./);
    assert.doesNotMatch(t(), /500,50|diferença entre as opções fica mais pequena/);
  });
});

describe('KAN-361: as letras do código da freguesia não são «desde 2025»', () => {
  test('o guia de declarar diz o formato sem a data', () => {
    const t = texto(DECLARAR);
    assert.doesNotMatch(t, /desde 2025, às vezes duas letras/);
    assert.match(t, /o código da freguesia, de seis caracteres \(quatro algarismos e dois algarismos ou, nalgumas freguesias, duas letras, como mostra a \{tabela de correspondência das freguesias da AT\|reposicao\}\)/);
    assert.match(t, /\{AT, reposição das freguesias agregadas\|reposicao\}/);
  });
});

describe('Correções do verificador (2026-12-19)', () => {
  test('KAN-360 (verificador): o guia não fala do que dizem as notícias, que nenhuma fonte oficial decide', () => {
    const t = texto(RM);
    assert.doesNotMatch(t, /notícias/);
    assert.match(t, /Este guia diz só o que está nos documentos da Assembleia da República, da Presidência da República e do Diário da República, e muda quando a lei sair/);
  });

  test('KAN-351 (verificador): a hospedagem não tem o máximo de 3, mas tem o de 9 quartos e 27 hóspedes', () => {
    const al = QUARTOS.partes.find((p) => p.id === 'alojamento-local');
    const onde = al.blocos.find((b) => b.tabela).tabela.linhas.find((l) => l[0] === 'Onde')[2];
    assert.doesNotMatch(onde, /sem esse máximo, como/);
    assert.match(onde, /sem o máximo de 3, mas até 9 quartos e 27 hóspedes \(\{artigo 11\.º, n\.º 1\|dl128a11\}\)/);
    assert.match(fonte(QUARTOS, 'dl128a11').url, /^https:\/\/diariodarepublica\.pt\/dr\/legislacao-consolidada\/decreto-lei\/2014-56917875#:~:text=Artigo%2011\.%C2%BA-,Capacidade/);
  });

  test('KAN-353 (verificador): as taxas dos contratos longos só nos celebrados ou renovados desde 7 de outubro de 2023', () => {
    const t = texto(QUARTOS.perguntas.find((q) => /Que imposto se paga por arrendar um quarto/.test(q.p)));
    assert.match(t, /de 5 anos ou mais, celebrado ou renovado desde 7 de outubro de 2023; ou englobado/);
    const irs = texto(QUARTOS.partes.find((p) => p.id === 'irs').blocos[0]);
    assert.match(irs, /de 5 anos ou mais, celebrado ou renovado desde 7 de outubro de 2023 \(\{nota da Lei n\.º 56\/2023 ao artigo 72\.º do Código do IRS\|cirs72\}\): 15 % de 5 a 10 anos/);
  });

  test('KAN-430 (verificador): o fim transitório escrito no contrato, o acesso autónomo, e o selo devido fora do RSAA', () => {
    const g = texto(QUARTOS.partes.find((p) => p.id === 'irs').blocos.find((b) => b.grupo === 'Um quarto no arrendamento acessível (RSAA)'));
    assert.match(g, /como os estudos, escrito no contrato \(\{artigo 1095\.º, n\.º 3, do Código Civil\|cc1095\}\)/);
    assert.doesNotMatch(g, /acesso próprio/);
    assert.match(g, /Um quarto com acesso autónomo à entrada da casa, a uma casa de banho completa e à cozinha/);
    const selo = texto(QUARTOS.partes.find((p) => p.id === 'financas'));
    assert.match(selo, /Se o contrato não chegar a entrar no RSAA, o selo é devido \(\{verba 2 da Tabela Geral do Código do Imposto do Selo\|tgis2\}\)/);
  });

  test('KAN-433 (verificador): a garantia só quando a lei a exige, e o plano de prestações que se cumpre não conta', () => {
    const d = texto(DECLARAR);
    assert.match(d, /Contam as dívidas sem reclamação, impugnação ou oposição com garantia, quando a lei a exige, e fora de um plano de prestações autorizado que estejas a cumprir \(\{artigo 14\.º, n\.os 5 a 7/);
    const r = texto(RM);
    assert.doesNotMatch(r, /sem os teres contestado com garantia, (perdes|as rendas)/);
    assert.equal((r.match(/sem os teres contestado com garantia, quando a lei a exige, e fora de um plano de prestações autorizado que estejas a cumprir/g) || []).length, 2);
  });

  test('KAN-421 (verificador): a caução devolvida entra como gasto no ano da devolução', () => {
    assert.match(texto(SIM.partes), /Se a devolveres ao inquilino, entra como gasto no Anexo F do ano em que a devolves \(\{Ofício-Circulado n\.º 20256, ponto 6\|oc20256\}\)/);
  });
});
