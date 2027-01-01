// A data de cima da Política acompanha o texto (KAN-340): a de 07/12/2026
// mudou o texto e deixou a data como estava. Cada versão do texto fica aqui
// registada com a data que a Política mostra; mudar o texto sem subir a
// data (a «Última alteração» ou o «Em vigor desde») e sem juntar a linha
// nova ao registo falha. Nos Termos, a «Última alteração» só serve para o que
// explica melhor sem mudar direitos nem deveres (KAN-279, decisão do
// Martinho a 2026-12-26), e diz-o; o resto sobe a versão. E o ponto 15 explica as duas datas. Os Termos
// deixam de mandar para a plataforma europeia de resolução de litígios em
// linha, que o Regulamento (UE) 2024/3228 extinguiu a 20 de julho de 2025
// (KAN-435).

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import '../web/legal.js';

const L = globalThis.LEGAL;

/* As versões do texto de cada documento, da mais velha para a mais nova: o
   dia que ele mostra em cima (AAAA-MM-DD) e o resumo do texto sem as datas
   (sha-256, 16 letras). Quando o texto mudar: sobe a ALTERADA (na
   Política) ou a ALTERADA_TERMOS (nos Termos), sem nova aceitação, ou a VERSION (pede nova aceitação) no
   web/legal.js e junta aqui uma linha com esse dia e o resumo que o teste
   mostra. Uma segunda mudança no mesmo dia, ainda por promover, troca só o
   resumo da última linha. */
const REGISTO = {
  privacidade: [
    { data: '2026-12-19', corpo: '9bd6675a9df65edc' },
    { data: '2026-12-26', corpo: '71ad2c6b7482146b' },
    { data: '2026-12-27', corpo: '651269d286e3bdd8' },
    { data: '2026-12-31', corpo: 'ccefee6c21c6c0a0' },
    { data: '2027-01-01', corpo: '554a5da3d846dad7' },
    { data: '2027-01-02', corpo: '9b31e30e879b4544' },
  ],
  termos: [
    { data: '2026-12-19', corpo: '4286e34abaa6eb25' },
    { data: '2026-12-26', corpo: '2118c19014287706' },
    { data: '2026-12-27', corpo: '8a8af500d9bce3c1' },
    { data: '2027-01-01', corpo: 'e55dcefa6d364765' },
    { data: '2027-01-02', corpo: 'dfa7a5d5bde43b3a' },
  ],
};

/* O resumo de um documento sem a data de cima (o «Em vigor desde» e a
   «Última alteração»; o que mudou conta, porque muda com a data).
   Recebe: html — o documento.
   Devolve: o resumo (16 letras hexadecimais). */
const resumo = (html) => createHash('sha256').update(html.replace(/^<p><b>Em vigor desde[^<]*<\/b> /, '<p>')).digest('hex').slice(0, 16);

/* O dia que um documento mostra em cima: a última alteração, se a houver, se
   não o «Em vigor desde».
   Recebe: html — o documento.
   Devolve: o dia (AAAA-MM-DD). */
function diaMostrado(html) {
  const m = /Última alteração: (\d{2})\/(\d{2})\/(\d{4})/.exec(html) || /Em vigor desde (\d{2})\/(\d{2})\/(\d{4})/.exec(html);
  return m[3] + '-' + m[2] + '-' + m[1];
}

describe('a data dos documentos acompanha o texto (KAN-340)', () => {
  for (const doc of ['privacidade', 'termos']) {
    const R = REGISTO[doc];
    test(doc + ': o texto de agora é o da última linha do registo', () => {
      assert.equal(resumo(L[doc]), R[R.length - 1].corpo,
        'o texto de «' + doc + '» mudou: sobe a data no web/legal.js e junta ao REGISTO.' + doc + ' { data, corpo: \'' + resumo(L[doc]) + '\' }');
    });

    test(doc + ': e a data de cima é a dessa linha', () => {
      assert.equal(diaMostrado(L[doc]), R[R.length - 1].data, 'o documento mostra outro dia do que o da última versão do texto');
    });

    test(doc + ': o registo só anda para a frente, e cada linha é um texto diferente', () => {
      for (let i = 1; i < R.length; i++) {
        assert.ok(R[i].data > R[i - 1].data, 'as datas sobem: ' + R[i].data);
        assert.notEqual(R[i].corpo, R[i - 1].corpo);
      }
    });
  }

  test('cada versão de antes que ainda se lê dá o texto que se publicou nesse dia, letra por letra', () => {
    const versoes = Object.keys(L.versoes);
    assert.ok(versoes.length, 'há pelo menos a anterior');
    for (const v of versoes) for (const doc of ['privacidade', 'termos']) {
      const linha = REGISTO[doc].filter((x) => x.data <= v).pop();
      assert.equal(resumo(L.versoes[v][doc]), linha.corpo, doc + ' de ' + v);
      assert.equal(diaMostrado(L.versoes[v][doc]), linha.data);
    }
  });

  test('sem subir a versão, cada documento mostra as duas datas e diz o que mudou; nos Termos, que os direitos e os deveres são os mesmos', () => {
    for (const doc of ['privacidade', 'termos']) {
      const topo = L[doc].slice(0, L[doc].indexOf('</p>')).replace(/<[^>]+>/g, '');
      assert.ok(topo.startsWith('Em vigor desde ' + L.version.split('-').reverse().join('/') + '.'), 'a data da aceitação fica sempre: ' + topo);
      if (diaMostrado(L[doc]) === L.version) { assert.doesNotMatch(topo, /Última alteração/); continue; }
      assert.ok(diaMostrado(L[doc]) > L.version, 'a alteração é depois da versão aceite');
      assert.match(topo, /Última alteração: \d{2}\/\d{2}\/\d{4}\. \S[^.]{20,}\(pontos? [\d, e]+\)\./, 'o que mudou, e em que pontos');
      if (doc === 'termos') assert.match(topo, /Os teus direitos e deveres não mudaram\./);
      else assert.match(topo, /O que fazemos com os teus dados não mudou\./);
    }
  });

  test('o ponto 15 explica as datas, e é verdade também quando só há uma', () => {
    // com a ALTERADA igual à VERSION, o topo mostra só o «Em vigor desde»: a frase não pode prometer duas
    assert.doesNotMatch(L.privacidade, /há duas datas/);
    assert.match(L.privacidade, /Se o texto mudou depois sem ser uma versão nova, está lá também a «Última alteração»\./);
    assert.match(L.privacidade, /A «Última alteração» aparece quando o texto muda sem mudar nada disso/);
    assert.doesNotMatch(L.privacidade, /A data no início indica a versão em vigor/);
  });

  test('o que é «significativo» leva o que o WP260 manda sempre comunicar (pontos 29 e 30)', () => {
    assert.match(L.privacidade, /muda de forma significativa \(o que tratamos, para quê, com que fundamento, durante quanto tempo, a quem os comunicamos ou para onde os transferimos, quem é o responsável e como exerces os teus direitos\)/);
  });
});

describe('o direito de oposição tem frase própria (KAN-340, RGPD 21.º/4)', () => {
  test('no ponto 8, à parte dos outros direitos, com o que se faz por interesse legítimo', () => {
    const P = L.privacidade;
    const oito = P.slice(P.indexOf('8. Os teus direitos'), P.indexOf('9. Condições de subcontratação'));
    assert.match(oito, /<p><b>Direito de oposição\.<\/b> Podes opor-te a qualquer momento, por motivos relacionados com a tua situação particular, ao resto do que fazemos com base no interesse legítimo \(ponto 4\)/);
    // cada tratamento por interesse legítimo do ponto 4 está na frase
    assert.match(oito, /a segurança e a prevenção de abusos, a vista dos dados que outra pessoa partilhou contigo quando respondemos a um pedido teu, o registo das ações, o registo de quem viu a tua conta e o das versões destes documentos/);
    // e o dos emails de novidades tem parágrafo próprio, antes, sem pedir razões (KAN-581, RGPD 21.º/2 e 3)
    assert.match(oito, /<p><b>Não queres os emails de novidades\?<\/b> Podes opor-te a qualquer momento, sem custos e sem dizeres porquê\./);
    assert.ok(oito.indexOf('Não queres os emails de novidades?') < oito.indexOf('Direito de oposição.</b>'));
    const quatro = P.slice(P.indexOf('4. Para quê e com que fundamento'), P.indexOf('5. Quem tem acesso'));
    assert.equal((quatro.match(/interesse\s+legítimo/g) || []).length, 7, 'sete tratamentos por interesse legítimo no ponto 4');
    // o quarto, a foto da conta Google, tem a oposição à mão: removê-la, sem escrever a ninguém (KAN-565)
    assert.match(oito, /À foto da tua conta Google opões-te ao removê-la em <b>O meu perfil<\/b>, sem dizeres porquê\./);
  });
});

describe('os Termos sem a plataforma europeia de litígios (KAN-435)', () => {
  test('o ponto 12 fica com a resolução alternativa e o Livro de Reclamações, sem a plataforma', () => {
    assert.doesNotMatch(L.termos, /plataforma\s+europeia|litígios em linha/);
    assert.match(L.termos, /podes recorrer a uma entidade de resolução alternativa de litígios de consumo/);
    assert.match(L.termos, /Livro de Reclamações eletrónico<\/b> em livroreclamacoes\.pt\./);
  });
});
