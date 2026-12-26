// Os outros guias públicos dizem o que a lei diz (auditoria de Legalidade de
// 2026-12-10, épico KAN-256): «IMI e AIMI», «Comunicar o contrato», «Recibos
// de renda», «Acabar o contrato», «Atualizar a renda», «Renda em atraso» e
// «Mais-valias de uma casa arrendada», com o simulador delas
// (worker/src/guias/ e worker/src/lib/simulador-mais-valias.js).
//
// O que aqui se guarda, um bloco por cartão:
// - KAN-444 e KAN-440: o Programa de Apoio ao Arrendamento acabou a 1 de
//   setembro de 2026 e a lei lê-o como o RSAA (Decreto-Lei n.º 97/2026,
//   artigos 14.º, 15.º, 17.º e 18.º): as isenções do IMI, do AIMI e do selo
//   dizem-se do RSAA, com a fonte;
// - KAN-427 e KAN-343: o AIMI vai na declaração do ano a que respeita, com o
//   exemplo dos anos, e não é um gasto das rendas;
// - KAN-429: sem coimas nem dispensas nos cinco anos anteriores, a falta não
//   leva coima (RGIT, artigo 29.º, n.º 1), e a AT notifica para regularizar;
// - KAN-432 e KAN-358: a fronteira dos contratos antigos é o NRAU, no fim de
//   junho de 2006, e a proteção dos 65 anos na denúncia para habitação cessa
//   com a transmissão por morte para um filho ou enteado depois dele;
// - KAN-359: a comunicação sem um senhorio ou sem um dos cônjuges não produz
//   efeitos, e repete-se dentro do prazo;
// - KAN-426: o reinvestimento indica-se na declaração do ano da venda e nas
//   dos três anos seguintes (CIRS, artigo 57.º, n.º 4, alínea a));
// - KAN-419: em conjunto, o simulador pergunta de quem é a casa e põe a
//   mais-valia nos rendimentos de quem é dono para o mínimo de existência,
//   pela conta e pelo formulário enviado por POST;
// - KAN-354: os 10 % de retenção dos recibos dizem-se com o fim aprovado no
//   Orçamento do Estado para 2027, ainda por publicar.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { GUIA as IMI } from '../worker/src/guias/imi-e-aimi.js';
import { GUIA as COM } from '../worker/src/guias/comunicar-o-contrato.js';
import { GUIA as REC } from '../worker/src/guias/recibos-de-renda.js';
import { GUIA as ACA } from '../worker/src/guias/acabar-o-contrato.js';
import { GUIA as ATR } from '../worker/src/guias/renda-em-atraso.js';
import { GUIA as ATU } from '../worker/src/guias/atualizar-a-renda.js';
import { GUIA as MV } from '../worker/src/guias/mais-valias-casa-arrendada.js';
import { simularMaisValia, daMaisValia, minimoDeExistencia } from '../worker/src/lib/simulador-mais-valias.js';
import { regrasIrs } from '../worker/src/lib/irs-regras.js';
import worker from '../worker/src/index.js';
import { ambiente } from './lib/api.js';

/* Todo o texto de um guia (ou de uma parte dele), junto, com os espaços que
   não quebram como espaços normais.
   Recebe: x — o guia ou uma parte. Devolve: o texto. */
function texto(x) {
  return JSON.stringify(x, (k, v) => (typeof v === 'function' ? undefined : v)).replace(/[  ]/g, ' ');
}

/* A fonte de um guia pelo id. Recebe: g — o guia; id. Devolve: a fonte, ou undefined. */
const fonte = (g, id) => (g.fontes || []).find((f) => f.id === id);

/* A parte de um guia pelo id. Recebe: g — o guia; id. Devolve: a parte. */
const parte = (g, id) => g.partes.find((p) => p.id === id);

// o documento consolidado do Decreto-Lei n.º 97/2026 no Diário da República
const DL97 = 'https://diariodarepublica.pt/dr/legislacao-consolidada/decreto-lei/2026-1124729375';

describe('KAN-444: o guia do IMI diz que o programa acabou e que as isenções valem para o RSAA', () => {
  test('nenhum dos três sítios dá o programa como em vigor sem o RSAA', () => {
    const pergunta = texto(IMI.perguntas.find((q) => /isenção de IMI/.test(q.p)));
    assert.match(pergunta, /Casa comprada, reabilitada ou construída para o Regime Simplificado de Arrendamento Acessível, o RSAA, que desde 1 de setembro de 2026 substitui o Programa de Apoio ao Arrendamento: três anos a contar da compra, mais cinco a pedido\. Uma casa que já tinhas, sem a reabilitar para o RSAA, não fica isenta \(\{artigo 45\.º-A, n\.º 2\|ebf45a\}; [^"]*\|dl97a14\}\)/);
    const isencoes = texto(parte(IMI, 'isencoes'));
    assert.doesNotMatch(isencoes, /"grupo":"O Programa de Apoio ao Arrendamento"/, 'o título do grupo já não é o do programa');
    assert.match(isencoes, /acabou a 1 de setembro de 2026[^"]*\|dl97a17\}[^"]*\|dl97a18\}[^"]*\|dl97a14\}/);
    assert.match(isencoes, /construída para o RSAA fica isenta de IMI/);
    assert.match(isencoes, /Os contratos que já estavam no programa mantêm a isenção de IRS das rendas \(\{Decreto-Lei n\.º 97\/2026, artigo 15\.º, n\.º 2\|dl97a15\}; \{Decreto-Lei n\.º 68\/2019, artigo 20\.º, n\.º 1\|dl68a20\}\)/, 'o 15.º, n.º 2, guarda a isenção de IRS');
    assert.match(isencoes, /A isenção de IMI do \{artigo 45\.º-A\|ebf45a\} não foi revogada e lê-se como feita ao RSAA/);
    assert.doesNotMatch(isencoes, /mantêm os efeitos fiscais que tinham/, 'o 15.º, n.º 2, não guarda a isenção de IMI');
    assert.match(fonte(IMI, 'dl68a20').url, /decreto-lei\/2019-150114015#:~:text=Artigo%2020\.%C2%BA-,Regime%20fiscal$/);
    assert.match(isencoes, /confirma com a AT/, 'o pedido da isenção fica por confirmar com a AT');
    assert.match(isencoes, /\{Renda moderada e RSAA\|\/guias\/renda-moderada-e-rsaa\}/);
    const aimi = texto(parte(IMI, 'o-aimi'));
    assert.match(aimi, /casas de habitação do RSAA[^"]*\{artigo 135\.º-B, n\.º 2\|cimi135b\}[^"]*\|dl97a14\}/);
  });

  test('a data do guia acompanha a revisão', () => {
    assert.equal(IMI.revisto, '2026-12-19');
    assert.match(texto(IMI.aviso), /dizem a 19 de dezembro de 2026/);
  });

  test('o programa nunca aparece sem dizer que acabou ou que o substitui o RSAA', () => {
    for (const [onde, t] of [['pergunta', texto(IMI.perguntas)], ['isenções', texto(parte(IMI, 'isencoes'))], ['AIMI', texto(parte(IMI, 'o-aimi'))]]) {
      for (const frase of t.split(/"(?:p|r|grupo)":"|","/)) {
        if (/Programa de Apoio ao Arrendamento/.test(frase)) {
          assert.match(frase, /acabou|substitui|nomeia o programa|já estavam no programa/, onde + ': ' + frase);
        }
      }
    }
  });

  test('as fontes do Decreto-Lei n.º 97/2026 abrem no artigo, no DR', () => {
    for (const [id, art] of [['dl97a14', 'Artigo%2014.%C2%BA'], ['dl97a15', 'Artigo%2015.%C2%BA'], ['dl97a17', 'Artigo%2017.%C2%BA'], ['dl97a18', 'Artigo%2018.%C2%BA']]) {
      const f = fonte(IMI, id);
      assert.ok(f, id);
      assert.ok(f.url.startsWith(DL97 + '#:~:text=' + art), id + ': ' + f.url);
    }
  });
});

describe('KAN-440: o guia de comunicar o contrato dá o RSAA como isento do selo', () => {
  test('a resposta à cabeça e o «Quanto pagas» falam do RSAA, com o Decreto-Lei n.º 97/2026 ao lado do Código do Selo', () => {
    assert.match(texto(COM.resposta), /contrato isento, como os do Regime Simplificado de Arrendamento Acessível \(RSAA\), que desde 1 de setembro de 2026 substitui o Programa de Apoio ao Arrendamento/);
    assert.match(texto(COM.resposta), /\|cis7\}; \{Decreto-Lei n\.º 97\/2026, artigo 14\.º, alínea a\)\|dl97a14\}/);
    const quanto = texto(parte(COM, 'imposto-do-selo'));
    assert.match(quanto, /Num contrato de habitação do Regime Simplificado de Arrendamento Acessível \(RSAA\)[^"]*nada, porque está isento[^"]*\|cis7\}; \{Decreto-Lei n\.º 97\/2026, artigo 14\.º, alínea a\)\|dl97a14\}/);
    assert.doesNotMatch(quanto, /Num contrato de habitação do Programa de Apoio ao Arrendamento/);
  });

  test('a fonte do artigo 14.º abre no artigo, no DR', () => {
    const f = fonte(COM, 'dl97a14');
    assert.ok(f && f.url.startsWith(DL97 + '#:~:text=Artigo%2014.%C2%BA'), f && f.url);
  });
});

describe('KAN-427: o AIMI declara-se na declaração do ano em que foi liquidado, com o exemplo dos anos', () => {
  test('a frase diz a declaração do ano da liquidação, que na regra é o ano a que respeita, com o exemplo de 2026', () => {
    const irs = texto(parte(IMI, 'no-irs'));
    assert.doesNotMatch(irs, /declaração do ano a que o AIMI respeita/, 'o critério do modelo é o ano da liquidação');
    assert.doesNotMatch(irs, /Anexo F, no ano em que o AIMI foi liquidado: cada prédio/, 'a frase de antes, sem o ano da declaração');
    assert.match(irs, /quadro 9 do Anexo F da declaração do ano em que o AIMI foi liquidado, que na regra é o ano a que respeita \(\{modelo e instruções do Anexo F, quadro 9\|anexoF\}\)/);
    assert.match(irs, /o AIMI de 2026, liquidado em junho e pago em setembro de 2026[^"]*vai na declaração dos rendimentos de 2026, que entregas de abril a junho de 2027/);
    assert.match(irs, /\|cimi135g\}[^"]*\|cimi135h\}[^"]*\{artigo 60\.º, n\.º 1, do Código do IRS\|cirs60\}/);
  });

  test('a fonte do artigo 60.º do Código do IRS existe e abre no artigo', () => {
    const f = fonte(IMI, 'cirs60');
    assert.ok(f && /#:~:text=Artigo%2060\.%C2%BA-,Prazo%20de%20entrega%20da%20declara%C3%A7%C3%A3o$/.test(f.url), f && f.url);
  });
});

describe('KAN-343: o fecho do guia do IMI não põe o AIMI entre os gastos', () => {
  test('o IMI vai com os outros gastos, e o AIMI no cartão do quadro 9, que abate ao imposto', () => {
    const fecho = texto(IMI.fecho);
    assert.doesNotMatch(fecho, /o IMI e o AIMI entram no resumo do Anexo F, ao lado das rendas e dos outros gastos/);
    assert.match(fecho, /o IMI entra no resumo do Anexo F com os outros gastos, e o AIMI no cartão do quadro 9, que abate ao imposto/);
  });

  test('em todo o guia, o AIMI nunca aparece ao lado dos «outros gastos»', () => {
    for (const frase of texto(IMI).split(/[.:]/)) {
      if (/outros gastos/.test(frase)) assert.doesNotMatch(frase.split(/, e o AIMI/)[0], /AIMI/, frase);
    }
  });
});

describe('KAN-429: sem coimas nem dispensas nos cinco anos anteriores, a falta não leva coima', () => {
  const DISPENSA = /não há coima se, nos cinco anos anteriores, não tiveste nenhuma condenação por uma infração tributária nem uma coima dispensada ou paga com redução \(\{artigo 29\.º, n\.º 1, do mesmo regime\|rgit29\}\)/;

  test('a pergunta frequente diz a dispensa e a notificação antes da coima reduzida', () => {
    const r = texto(COM.perguntas.find((q) => /não comunicar o contrato/.test(q.p)).r);
    assert.match(r, DISPENSA);
    assert.match(r, /notifica-te para a regularizares em 30 dias \(\{artigo 28\.º-A\|rgit28a\}\)/);
    assert.ok(r.indexOf('rgit29') < r.indexOf('12,5 %'), 'a dispensa vem antes da redução');
  });

  test('a parte «As coimas» diz a regra, a data, que a dispensa conta para os cinco anos, e a notificação', () => {
    const c = texto(parte(COM, 'se-nao-comunicar'));
    assert.match(c, /a coima não se aplica se, nos cinco anos anteriores[^"]*\|rgit29\}\)/);
    assert.match(c, /desde 1 de janeiro de 2022 \(\{Lei n\.º 7\/2021, artigo 17\.º, n\.º 5\|lei7\}\)/);
    assert.match(c, /Esta dispensa também conta para os cinco anos seguintes[^"]*\{artigo 29\.º, n\.º 1, alínea b\)\|rgit29\}/);
    assert.match(c, /notifica-te para a regularizares em 30 dias[^"]*\|rgit28a\}/);
    assert.match(c, /Sem esse benefício, se regularizares por tua iniciativa[^"]*12,5 %/);
  });

  test('o recibo em falta também diz a dispensa', () => {
    assert.match(texto(REC), /150 € a 3 750 €[^"]*\|rgit123\}\)\. Mas a coima não se aplica se, nos cinco anos anteriores[^"]*\|rgit29\}\)/);
  });

  test('as fontes abrem no artigo do RGIT e na Lei n.º 7/2021, no DR', () => {
    assert.match(fonte(COM, 'rgit29').url, /lei\/2001-34474475#:~:text=Artigo%2029\.%C2%BA-,Dispensa%20das%20coimas$/);
    assert.match(fonte(REC, 'rgit29').url, /lei\/2001-34474475#:~:text=Artigo%2029\.%C2%BA-,Dispensa%20das%20coimas$/);
    assert.match(fonte(COM, 'rgit28a').url, /Artigo%2028\.%C2%BA%2DA-,Notifica%C3%A7%C3%A3o%20para%20regulariza%C3%A7%C3%A3o$/);
    assert.equal(fonte(COM, 'lei7').url, 'https://diariodarepublica.pt/dr/detalhe/lei/7-2021-158368130');
  });
});

describe('KAN-432: a fronteira dos contratos antigos é o NRAU, no fim de junho de 2006', () => {
  test('nenhum guia põe a fronteira em «antes de 2006», «depois de 2006» ou «anterior a 2006»', () => {
    for (const g of [ACA, ATR, ATU]) {
      assert.doesNotMatch(texto(g), /(antes de|depois de|anterior a|entre 1990 e) 2006/, g.slug);
    }
  });

  test('os sítios do «Acabar o contrato» dizem o NRAU e o fim de junho, com o artigo 65.º', () => {
    const t = texto(ACA);
    assert.match(texto(ACA.perguntas), /Num contrato feito depois do NRAU, que entrou em vigor no fim de junho de 2006 \(\{artigo 65\.º, n\.º 2, do NRAU\|nrau65\}\)/);
    assert.match(texto(ACA.perguntas), /salvo num contrato de antes do NRAU, que entrou em vigor no fim de junho de 2006 \(\{artigo 65\.º, n\.º 2, do NRAU\|nrau65\}\), com um inquilino de 65 anos/);
    assert.match(texto(parte(ACA, 'denuncia')), /Num contrato sem prazo de antes do NRAU, que entrou em vigor no fim de junho de 2006[^"]*\|nrau65\}\), esta denúncia não é possível/);
    assert.match(t, /feitos no tempo do RAU, de 1990 até ao fim de junho de 2006/);
    assert.match(texto(ACA.aviso), /Num contrato anterior ao NRAU, de junho de 2006, ou celebrado antes de 13 de fevereiro de 2019/);
    assert.doesNotMatch(t, /27 de junho de 2006|28 de junho de 2006/, 'o dia não se fixa: o DR não é coerente');
    assert.match(fonte(ACA, 'nrau65').url, /lei\/2006-34578375#:~:text=Artigo%2065\.%C2%BA-,Entrada%20em%20vigor$/);
  });

  test('os avisos da renda em atraso e da atualização também', () => {
    assert.match(texto(ATR.aviso), /contrato é anterior ao NRAU, de junho de 2006/);
    assert.match(texto(ATU.aviso), /se é anterior ao NRAU, de junho de 2006/);
  });
});

describe('KAN-358: a proteção dos 65 anos na denúncia para habitação acaba com a transmissão para um filho', () => {
  test('a secção dos casos protegidos diz o artigo 26.º, n.º 5, e o 28.º, n.º 1, para os de antes do RAU', () => {
    const c = texto(parte(ACA, 'casos-protegidos'));
    assert.match(c, /Esta proteção na denúncia para habitação acaba se o contrato passou, por morte do inquilino, para um filho ou enteado depois de o NRAU entrar em vigor \(\{artigo 26\.º, n\.º 5, do NRAU\|nrau26\}\); nos contratos de antes do RAU também \(\{artigo 28\.º, n\.º 1\|nrau28\}\)/);
  });

  test('a pergunta frequente também o diz, numa oração curta', () => {
    const r = texto(ACA.perguntas.find((q) => /ir viver para a casa/.test(q.p)).r);
    assert.match(r, /protegido enquanto o contrato não passar, por morte, para um filho ou enteado depois do NRAU \(\{os casos protegidos\|#casos-protegidos\}; \{artigo 26\.º, n\.º 5\|nrau26\}\)/);
  });

  test('a secção «Para viveres na casa» também', () => {
    assert.match(texto(parte(ACA, 'denuncia')), /esta denúncia não é possível[^"]*Esta proteção acaba se o contrato passou, por morte do inquilino, para um filho ou enteado depois de o NRAU entrar em vigor \(\{artigo 26\.º, n\.º 5, do NRAU\|nrau26\}\)/);
  });

  test('o aviso de cinco anos não ganha a exceção: o n.º 5 só fala da alínea a)', () => {
    const c = texto(parte(ACA, 'casos-protegidos'));
    assert.doesNotMatch(c, /aviso de cinco anos[^"]*filho ou enteado[^"]*alínea c\)/);
  });
});

describe('KAN-359: a comunicação sem um senhorio ou sem um dos cônjuges não produz efeitos', () => {
  const RES = () => texto(ATR.partes);

  test('já não diz que a comunicação só não vale contra quem faltou', () => {
    assert.doesNotMatch(RES(), /a comunicação não vale contra ele/);
  });

  test('diz a consequência só onde a lei a escreve, a dúvida dos inquilinos, e o prazo para repetir', () => {
    const t = RES();
    assert.match(t, /Se falta a assinatura de um senhorio, ou a comunicação a um dos cônjuges, a lei diz que a comunicação não produz efeitos \(\{artigo 11\.º, n\.º 1\|nrau11\}; \{artigo 12\.º, n\.º 1\|nrau12\}\)/);
    assert.match(t, /Se falta um dos inquilinos, a lei não diz o efeito: o seguro é não contares com ela/);
    assert.match(t, /repete-a como deve ser, dentro do prazo para resolver \(\{artigo 1085\.º, n\.º 2, do Código Civil\|cc1085\}\)/);
    assert.doesNotMatch(t, /inquilinos[^"]{0,80}ineficaz/, 'dos inquilinos a lei não escreve a sanção');
  });
});

describe('KAN-426: o reinvestimento indica-se na declaração do ano da venda e nas dos três anos seguintes', () => {
  test('a lista das condições diz a regra com a letra do artigo 57.º, n.º 4, alínea a)', () => {
    const r = texto(parte(MV, 'reinvestimento'));
    assert.match(r, /dizes na declaração do ano da venda quanto queres reinvestir \(\{artigo 10\.º, n\.º 7, alíneas b\) e c\)\|cirs10\}\)\. As compras que fazes, indica-las nessa declaração e nas dos três anos seguintes \(\{artigo 57\.º, n\.º 4, alínea a\), do Código do IRS\|cirs57\}\)/);
  });

  test('a pergunta frequente aponta para a lista', () => {
    const r = texto(MV.perguntas.find((q) => /reinvestimento evita/.test(q.p)).r);
    assert.match(r, /\{as condições, e o que declaras no ano da venda e nos três seguintes\|#reinvestimento\}/);
  });

  test('a fonte do artigo 57.º abre no artigo, no DR', () => {
    assert.match(fonte(MV, 'cirs57').url, /#:~:text=Artigo%2057\.%C2%BA-,Declara%C3%A7%C3%A3o%20de%20rendimentos$/);
  });
});

describe('KAN-419: em conjunto, a mais-valia conta para o mínimo de existência de quem é dono', () => {
  const R = regrasIrs(2026);
  // uma compra de janeiro de 2025 vendida em junho de 2026 (sem coeficiente), em conjunto
  const venda = (preco, a, b, dono) => simularMaisValia({ valorVenda: preco, dataVenda: '2026-06-15', origem: 'compra',
    dataAquisicao: '2025-01-10', valorAquisicao: 100000, conjunta: true, outros: a, outros2: b, dono }, R).englobamento;

  test('a repartição: toda no dono de uma casa só dele, metades numa casa dos dois ou sem o campo', () => {
    assert.deepEqual(daMaisValia(12000, 2, 'tu'), [12000, 0]);
    assert.deepEqual(daMaisValia(12000, 2, 'conjuge'), [0, 12000]);
    assert.deepEqual(daMaisValia(12000, 2, 'dois'), [6000, 6000]);
    assert.deepEqual(daMaisValia(12000, 2, undefined), [6000, 6000]);
    assert.deepEqual(daMaisValia(12000, 1, 'tu'), [12000]);
  });

  test('6 000 € + 6 000 € e 12 100 € de mais-valia (fora do empate dos 50 %): em metades o mínimo cai; só de um, a lei dá 1 412,91 € ao outro', () => {
    const dois = venda(112100, 6000, 6000, 'dois');
    assert.equal(dois.minimoCom, 0);
    assert.equal(dois.motivoMinimoCom, 'predominancia');
    const soTu = venda(112100, 6000, 6000, 'tu');
    assert.equal(soTu.minimoCom, 1412.91);
    assert.equal(soTu.minimoCom, minimoDeExistencia([{ salarios: 6000, outros: 12100 }, { salarios: 6000, outros: 0 }], R).abatimento);
    assert.equal(venda(112100, 6000, 6000, 'conjuge').minimoCom, 1412.91);
    assert.equal(dois.imposto, 1082.85);
    assert.equal(soTu.imposto, 910.48);
    assert.ok(soTu.imposto < dois.imposto, 'aqui a casa só de um paga menos: ' + soTu.imposto + ' contra ' + dois.imposto);
    assert.deepEqual(venda(112100, 6000, 6000, undefined), dois, 'sem o campo, como dos dois');
  });

  test('9 000 € + 9 000 € e 8 000 € de mais-valia: o erro também vai para o outro lado', () => {
    const dois = venda(108000, 9000, 9000, 'dois');
    const soTu = venda(108000, 9000, 9000, 'tu');
    assert.equal(dois.minimoCom, 11863.46);
    assert.equal(soTu.minimoCom, 4412.91);
    assert.ok(soTu.imposto > dois.imposto, 'aqui a casa só de um paga mais: ' + soTu.imposto + ' contra ' + dois.imposto);
  });

  test('o formulário tem a pergunta, opcional e dos dois por omissão, e a conta do guia passa-a', () => {
    const campo = MV.calculadora.campos.find((c) => c.nome === 'dono');
    assert.ok(campo, 'o campo dono existe');
    assert.equal(campo.tipo, 'escolha');
    assert.equal(campo.omissao, 'dois');
    assert.equal(campo.opcional, true);
    assert.deepEqual(campo.opcoes.map((o) => o.valor), ['dois', 'tu', 'conjuge']);
    assert.match(campo.ajuda, /Num casamento com comunhão de bens, uma casa comprada depois do casamento é, na regra, dos dois, mesmo com um só nome na escritura \(\{artigo 1724\.º, alínea b\), do Código Civil\|cc1724\}\)/);
    assert.match(fonte(MV, 'cc1724').url, /decreto-lei\/1966-34509075#:~:text=Artigo%201724\.%C2%BA-,/);
    const v = { venda: 112100, datavenda: '2026-06-15', origem: 'compra', dataaquisicao: '2025-01-10', aquisicao: 100000,
      declaracao: 'conjunta', outros: 6000, outros2: 6000 };
    const r = MV.calculadora.calcular({ ...v, dono: 'tu' });
    assert.match(texto(r.notas), /de quem é dono, titular a titular \(toda em ti\)/);
    assert.match(texto(MV.calculadora.calcular({ ...v, dono: null }).notas), /numa casa dos dois, metade em cada um; se as partes não são iguais, a estimativa pode afastar-se/);
  });

  test('por POST, sem JavaScript: com o campo, a conta muda; sem ele, é a dos dois', async () => {
    const ASSETS = { fetch: async () => new Response('', { status: 404 }) };
    const pedir = async (corpo) => {
      const r = await worker.fetch(new Request('https://rendorium.com/guias/mais-valias-casa-arrendada', { method: 'POST', body: corpo,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), ambiente({ ASSETS, ENV_NAME: undefined }), { waitUntil() {} });
      return (await r.text()).replace(/[  ]/g, ' ');
    };
    const base = 'venda=112100&datavenda=2026-06-15&origem=compra&dataaquisicao=2025-01-10&aquisicao=100000&declaracao=conjunta&outros=6000&outros2=6000';
    const soTu = await pedir(base + '&dono=tu');
    assert.match(soTu, /class="calc-res/);
    assert.match(soTu, /toda em ti/);
    assert.match(soTu, /1 412,91/);
    const semCampo = await pedir(base);
    assert.match(semCampo, /class="calc-res/);
    assert.match(semCampo, /numa casa dos dois, metade em cada um/);
    assert.match(semCampo, /name="dono"/, 'o formulário que volta tem a pergunta');
  });

  test('o guia diz o que o simulador faz', () => {
    const t = texto(MV);
    assert.match(t, /a mais-valia conta nos rendimentos brutos de quem é dono, titular a titular \(\{artigo 70\.º, n\.os 2 e 5, do Código do IRS\|cirs70\}/);
    assert.match(t, /em conjunto, o simulador pergunta de quem é a casa/);
    assert.doesNotMatch(t, /põe metade/, 'adicionar e remover, nunca pôr e tirar');
  });
});

describe('KAN-354: os 10 % de retenção dos recibos dizem o fim aprovado e ainda por publicar', () => {
  test('a pergunta frequente da retenção diz o que o Parlamento aprovou e que até à publicação vale a lei em vigor', () => {
    const r = texto(REC.perguntas.find((q) => /retenção na fonte/.test(q.p)).r);
    assert.match(r, /O Parlamento aprovou o fim desta retenção de 10 % no Orçamento do Estado para 2027 \(\{votações do Parlamento de 20 de novembro de 2026\|vot20\}\)\. A 19 de dezembro de 2026, a lei ainda não estava publicada no Diário da República: até lá, vale a lei em vigor\./);
  });

  test('a lista das taxas já não diz só o que o Orçamento «pode mudar»', () => {
    const t = texto(REC);
    assert.doesNotMatch(t, /o que o Orçamento do Estado para 2027 pode mudar/);
    assert.match(t, /explica que rendas são essas e o que é o RSAA, o Regime Simplificado de Arrendamento Acessível\. O Parlamento aprovou o fim desta retenção no Orçamento do Estado para 2027 \(\{votações do Parlamento de 20 de novembro de 2026\|vot20\}\); a 19 de dezembro de 2026, a lei ainda não estava publicada\./);
  });

  test('a data do guia acompanha a frase de 19 de dezembro de 2026', () => {
    assert.equal(REC.revisto, '2026-12-19');
    assert.match(texto(REC.aviso), /dizem a 19 de dezembro de 2026/);
  });

  test('a fonte é a mesma do guia das rendas moderadas, no site do Parlamento', async () => {
    const { GUIA: RM } = await import('../worker/src/guias/renda-moderada-e-rsaa.js');
    assert.ok(fonte(REC, 'vot20'), 'a fonte vot20 existe');
    assert.equal(fonte(REC, 'vot20').url, fonte(RM, 'vot20').url);
    assert.match(fonte(REC, 'vot20').url, /^https:\/\/app\.parlamento\.pt\/webutils\/docs\/doc\.pdf\?path=/);
  });
});
