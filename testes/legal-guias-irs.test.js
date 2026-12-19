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
//   regularizar no fim do prazo da audição (EBF, artigo 14.º, n.º 7);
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
    assert.equal(estado.grupo, 'O estado da lei a 19 de dezembro de 2026');
    assert.doesNotMatch(texto(RM), /estado da lei hoje/);
  });

  test('a redação final de 9 de dezembro já não se diz como por fazer', () => {
    const t = texto(estado);
    assert.doesNotMatch(t, /Faltam a redação final, que vai até/);
    assert.match(t, /marcava a redação final até 9 de dezembro/);
    assert.match(t, /A 19 de dezembro de 2026, a lei do Orçamento do Estado para 2027 não estava publicada/);
    assert.match(t, /\|caloe\}/);
    assert.match(t, /\|lei74a1\}/);
  });

  test('as frases do estado da publicação têm todas a mesma data, e o aviso di-la', () => {
    const t = texto(RM);
    assert.doesNotMatch(t, /(publicad[ao]|publicar) a 3 de dezembro|A 3 de dezembro de 2026 a lei|Ainda não é lei: a 3 de/);
    assert.match(texto(RM.aviso), /o estado do Orçamento do Estado para 2027 a 19 de dezembro de 2026/);
  });
});
