// A data de cima da Política acompanha o texto (KAN-340): a de 07/12/2026
// mudou o texto e deixou a data como estava. Cada versão do texto fica aqui
// registada com a data que a Política mostra; mudar o texto sem subir a
// data (a «Última alteração» ou o «Em vigor desde») e sem juntar a linha
// nova ao registo falha. E o ponto 15 explica as duas datas. Os Termos
// deixam de mandar para a plataforma europeia de resolução de litígios em
// linha, que o Regulamento (UE) 2024/3228 extinguiu a 20 de julho de 2025
// (KAN-435).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import '../web/legal.js';

const L = globalThis.LEGAL;

/* As versões do texto da Política, da mais velha para a mais nova: o dia que
   a Política mostra (AAAA-MM-DD) e o resumo do corpo (sha-256, 16 letras).
   Quando o texto mudar: sobe a ALTERADA (ou a VERSION, se pede nova
   aceitação) no web/legal.js e junta aqui uma linha com esse dia e o resumo
   que o teste mostra. Uma segunda mudança no mesmo dia, ainda por promover,
   troca só o resumo da última linha. */
const REGISTO = [
  { data: '2026-12-19', corpo: 'a98a7bd465bac434' },
];

/* O corpo de um documento, sem o primeiro parágrafo (o das datas e do que
   mudou), e o seu resumo.
   Recebe: html — o documento.
   Devolve: o resumo (16 letras hexadecimais). */
const resumo = (html) => createHash('sha256').update(html.replace(/^<p>[\s\S]*?<\/p>/, '')).digest('hex').slice(0, 16);

/* O dia que a Política mostra em cima: a última alteração, se a houver, se
   não o «Em vigor desde».
   Recebe: html — a Política.
   Devolve: o dia (AAAA-MM-DD). */
function diaMostrado(html) {
  const m = /Última alteração: (\d{2})\/(\d{2})\/(\d{4})/.exec(html) || /Em vigor desde (\d{2})\/(\d{2})\/(\d{4})/.exec(html);
  return m[3] + '-' + m[2] + '-' + m[1];
}

describe('a data da Política acompanha o texto (KAN-340)', () => {
  test('o texto de agora é o da última linha do registo', () => {
    const ultima = REGISTO[REGISTO.length - 1];
    assert.equal(resumo(L.privacidade), ultima.corpo,
      'o texto da Política mudou: sobe a ALTERADA (ou a VERSION) no web/legal.js e junta ao REGISTO { data, corpo: \'' + resumo(L.privacidade) + '\' }');
  });

  test('e a data de cima é a dessa linha', () => {
    assert.equal(diaMostrado(L.privacidade), REGISTO[REGISTO.length - 1].data,
      'a Política mostra outro dia do que o da última versão do texto');
  });

  test('o registo só anda para a frente, e cada linha é um texto diferente', () => {
    for (let i = 1; i < REGISTO.length; i++) {
      assert.ok(REGISTO[i].data > REGISTO[i - 1].data, 'as datas sobem: ' + REGISTO[i].data);
      assert.notEqual(REGISTO[i].corpo, REGISTO[i - 1].corpo);
    }
  });

  test('o ponto 15 explica as duas datas', () => {
    assert.match(L.privacidade, /No início desta política há duas datas\. «Em vigor desde» é a da versão em vigor/);
    assert.match(L.privacidade, /«Última alteração» aparece quando o texto muda sem mudar nada disso/);
    assert.doesNotMatch(L.privacidade, /A data no início indica a versão em vigor/);
  });
});

describe('os Termos sem a plataforma europeia de litígios (KAN-435)', () => {
  test('o ponto 12 fica com a resolução alternativa e o Livro de Reclamações, sem a plataforma', () => {
    assert.doesNotMatch(L.termos, /plataforma\s+europeia|litígios em linha/);
    assert.match(L.termos, /podes recorrer a uma entidade de resolução alternativa de litígios de consumo/);
    assert.match(L.termos, /Livro de Reclamações eletrónico<\/b> em livroreclamacoes\.pt\./);
  });
});
