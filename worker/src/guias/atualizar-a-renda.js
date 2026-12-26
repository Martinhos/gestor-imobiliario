/* O guia «Atualizar a renda em 2027», em público (/guias/atualizar-a-renda, KAN-195).
   ---------------------------------------
   Um senhorio que pesquisa «atualização de rendas 2027», «quanto pode o
   senhorio aumentar a renda» ou «coeficiente de 2027» chega aqui, e o guia
   responde pela ordem de quem vai atualizar: 1. se pode e com que regra,
   2. quanto em 2027 (com a calculadora), 3. como avisa o inquilino (com a
   carta), 4. os anos em que não atualizou, 5. as Finanças e o recibo, 6. os
   casos à parte (o contrato com regra própria, os contratos antigos, os não
   habitacionais, a renda acessível) — e as fontes oficiais no fim. É
   informação, não uma função da app: a app lembra a data do aviso e leva a
   renda nova aos planeados, e é isso que as chamadas à app dizem.

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-02 (scope
   guias-rendas, folha B; as citações à letra em
   .unlazy/guias-rendas/folha-B/pesquisa.md):
   - o Código Civil no DR, versão consolidada: artigo 1077.º (a regra
     supletiva da atualização, todo o n.º 2), 1064.º (a secção vale para todo
     o arrendamento urbano), 1069.º (a forma escrita) e 224.º (a declaração
     vale quando chega ao destinatário);
   - o NRAU (Lei n.º 6/2006) no DR, versão consolidada: artigos 9.º a 11.º
     (a forma das comunicações, a carta que volta, vários senhorios ou
     inquilinos), 24.º (o coeficiente, com a nota da Lei n.º 19/2022), 25.º
     (o arredondamento ao cêntimo de cima), 26.º, 27.º, 30.º, 35.º, 36.º e
     50.º (os contratos antigos);
   - a Lei n.º 56/2023, artigos 34.º, 54.º e 55.º (o contrato novo para a
     mesma casa) e o Decreto-Lei n.º 132/2023 (os contratos anteriores a
     1990: a renda, a compensação, a comunicação ao IHRU);
   - os avisos do INE no DR com os coeficientes de 2024 a 2027 (o de 2027, o
     Aviso n.º 24199/2026/2, de 1 de outubro de 2026: 1,0256) e a Lei
     n.º 19/2022, artigo 2.º (o 1,02 de 2023);
   - a Lei n.º 56/2023, artigo 35.º (os contratos anteriores a 1990 não
     transitam para o NRAU);
   - o Código do Imposto do Selo, artigo 60.º e verba 2 da Tabela Geral (o
     aumento combinado comunica-se e paga selo);
   - as FAQ 5005 e 5069 da AT (a atualização legal não se comunica; o
     aumento combinado sim);
   - o Decreto-Lei n.º 97/2026 (o RSAA, anexo III, artigos 3.º, 4.º e 7.º; a
     renda moderada, artigo 2.º; o fim do Programa de Apoio ao Arrendamento,
     artigos 14.º, 15.º, 17.º e 18.º).
   A 2026-12-03 (decisões do Martinho às perguntas da folha) entraram o
   limite da renda inicial de um contrato novo para a mesma casa (Lei
   n.º 56/2023, artigo 34.º, em vigor até 2029, sem revogação no DR) e a
   compensação aos senhorios dos contratos anteriores a 1990 (Decreto-Lei
   n.º 132/2023, que também limita a renda deles e manda comunicar a
   atualização ao IHRU); e o Programa de Apoio ao Arrendamento passou a ser
   dito como acabado a 1 de setembro de 2026 (Decreto-Lei n.º 97/2026,
   artigos 14.º, 15.º, 17.º e 18.º), em vez de citar o Decreto-Lei
   n.º 68/2019, revogado.
   A resposta curta e as perguntas frequentes (KAN-213, 2026-12-03) dizem
   só o que as partes já dizem, com as mesmas fontes, e ligam a elas; as
   perguntas são as das sugestões do Google (as citações em
   .unlazy/kanban-12-03/folha-2.2/pesquisa.md).
   Até 2026-12-03 nenhuma lei limitou a atualização de 2027 (a pesquisa do DR
   está na pesquisa.md); se o Orçamento do Estado para 2027 ou outra lei o
   fizer, é a primeira coisa a mudar aqui. Os 2,56 % são o limite da regra
   geral: uma cláusula escrita (10 %, por exemplo) vale acima deles (Código
   Civil, artigo 1077.º, n.º 1; em 2023 a Lei n.º 19/2022, artigo 2.º, n.os 2 e
   3, deixou de fora as cláusulas próprias), salvo nos contratos anteriores a
   1990 (Decreto-Lei n.º 132/2023, artigo 2.º), e com os limites do RSAA e da
   renda moderada a contar (KAN-209, 2026-12-03; as citações à letra em
   .unlazy/kanban-12-03/folha-1.2/pesquisa.md). Nenhuma lei fixa uma
   percentagem máxima para a cláusula (KAN-213-3, 2026-12-03), mas uma
   subida exagerada numa minuta que o inquilino não negociou pode ser nula
   (Decreto-Lei n.º 446/85, artigos 1.º, 12.º, 13.º e 22.º, n.º 1, alínea e)),
   a usura anula ou modifica o contrato (Código Civil, artigos 282.º e 283.º),
   e a renda 50 % acima do limite do concelho faz perder a redução do IRS
   pela duração (Código do IRS, artigo 72.º, n.º 23); as citações à letra em
   .unlazy/kanban-12-03-tarde/folha-1.5/pesquisa.md. O Martinho verifica o
   guia antes de promover, como os outros. Escrito por tu, como o resto da
   casa. */

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CC = DR + 'legislacao-consolidada/decreto-lei/1966-34509075';
const NRAU = DR + 'legislacao-consolidada/lei/2006-34578375';
const LEI19 = DR + 'legislacao-consolidada/lei/2022-202436963';
const LEI56 = DR + 'legislacao-consolidada/lei/2023-222471959';
const CIS = DR + 'legislacao-consolidada/lei/1999-34540175';
const DL97 = DR + 'legislacao-consolidada/decreto-lei/2026-1124729375';
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const CCG = DR + 'legislacao-consolidada/decreto-lei/1985-34436475';
// os diplomas publicados (sem versão consolidada) de que o guia cita artigos
const DL132 = DR + 'detalhe/decreto-lei/132-2023-835712411';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo; a epígrafe do Código
   Civil e do NRAU ainda vem na ortografia antiga, «Actualização»).
   Recebe: doc — o endereço; titulo — «Artigo 9.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

// o coeficiente de 2027 em décimas de milésima (1,0256), para a conta ser feita em inteiros
const COEF_2027 = 10256;

export const GUIA = {
  slug: 'atualizar-a-renda',
  h1: 'Atualizar a renda em 2027: quanto e como',
  descricao: 'Em 2027, sem outra regra no contrato, a renda pode subir até 2,56 %. Vê quando podes, quanto dá, como ' +
    'avisas o inquilino e o que fazer com os anos em atraso.',
  nomeCurto: 'Atualizar a renda',
  chapeu: 'Guia · Arrendamento',
  sub: 'Se o contrato não disser outra coisa, a renda pode subir até 2,56 % em 2027, uma vez por ano e com aviso ' +
    'escrito ao inquilino. Aqui vês se podes, quanto dá e como avisas, passo a passo.',
  paraQuem: 'Senhorios com casas, lojas ou escritórios arrendados em Portugal que querem atualizar a renda em 2027, ' +
    'com contrato escrito ou sem ele ({artigo 1077.º do Código Civil|cc1077}).',
  publicado: '2026-12-02',
  revisto: '2026-12-03',
  intro: 'A renda não sobe sozinha: és tu que a atualizas, se quiseres, e avisas o inquilino. O que podes fazer depende ' +
    'primeiro do contrato e, se ele não disser nada, da regra geral do {Código Civil|cc1077}. Este guia diz-te o que a ' +
    'lei diz, com a ligação para cada artigo no Diário da República e nas Finanças.',
  resposta: 'Em 2027, se o contrato não tiver outra regra, podes atualizar a renda até 2,56 %, mais os coeficientes ' +
    'de anos em que não atualizaste, até três anos atrás ({artigo 1077.º, n.º 2, alínea d), do Código Civil|cc1077}): ' +
    'multiplicas a renda pelo coeficiente de 1,0256 do {Aviso n.º 24199/2026/2|aviso2027}, e 1 000 € passam a ' +
    '1 025,60 €. Na regra ' +
    'geral, atualizas uma vez por ano, um ano depois do início do contrato ou da última atualização, e avisas o ' +
    'inquilino por escrito, com o coeficiente e a renda nova, pelo menos 30 dias antes ({artigo 1077.º, n.º 2, do ' +
    'Código Civil|cc1077}). Se o contrato tem uma cláusula de atualização, vale a cláusula. A lei não lhe fixa uma ' +
    'percentagem máxima, mas limita a renda em alguns contratos anteriores a 1990, e uma subida exagerada pode não ' +
    'valer ou custar-te benefícios fiscais ({artigo 1077.º, n.º 1|cc1077}; vê {Quanto podes subir em ' +
    '2027|#quanto-em-2027}).',
  perguntas: [
    { p: 'Como se calcula a atualização da renda em 2027?',
      r: 'Multiplicas a renda atual pelo coeficiente de 2027, 1,0256 ({Aviso n.º 24199/2026/2|aviso2027}), e ' +
        'arredondas para o cêntimo de cima ({artigo 25.º do NRAU|nrau25}): uma renda de 800 € passa a 820,48 €, mais ' +
        '20,48 € por mês. A {calculadora deste guia|#quanto-em-2027} faz a conta por ti. É a conta da regra geral: se ' +
        'o contrato tem uma cláusula de atualização, segue a cláusula.' },
    { p: 'O senhorio pode aumentar a renda mais do que 2,56 %?',
      // KAN-205-1 (2026-12-03): as maneiras e os limites em lista, com o mesmo texto partido
      r: [
        { p: 'Sem o acordo do inquilino, de duas maneiras:' },
        { info: [
          'Com uma cláusula escrita de atualização no contrato, que vale em vez dos 2,56 % e sem máximo na lei ' +
            '({artigo 1077.º, n.º 1, do Código Civil|cc1077}).',
          'Sem cláusula, juntando os coeficientes de anos em que não atualizaste, até três anos depois de os poderes ' +
            'aplicar (vê {Se não atualizaste nos anos anteriores|#anos-em-atraso}).',
        ] },
        { p: 'Com o acordo dele, uma renda mais alta é uma alteração do contrato, com regras próprias nas Finanças (vê ' +
          '{Um aumento combinado é outra coisa|#financas-e-recibo}).' },
        { p: 'Há limites:' },
        { info: [
          'Num contrato de habitação anterior a 1990 em que o inquilino provou um dos casos dos {artigos 35.º|nrau35} ' +
            'ou {36.º do NRAU|nrau36}, a renda não passa a de 28 de dezembro de 2023 com as atualizações pelo ' +
            'coeficiente ({Decreto-Lei n.º 132/2023, artigo 2.º|dl132}).',
          'No RSAA e na taxa de 10 % das rendas moderadas, uma subida maior pode fazer-te perder o benefício fiscal.',
        ] },
        { p: 'Há outros limites em {Quanto podes subir em 2027|#quanto-em-2027}.' },
      ] },
    { p: 'O senhorio pode aumentar a renda sem contrato escrito?',
      r: 'Sim, mas só pela regra geral: sem contrato escrito não há cláusula escrita de atualização, e por isso, ' +
        'por tua iniciativa, só a sobes pelo coeficiente, uma vez por ano e com aviso escrito de 30 dias ({artigo 1077.º do ' +
        'Código Civil|cc1077}). A lei pede que o contrato de arrendamento seja feito por escrito ({artigo 1069.º do ' +
        'Código Civil|cc1069}), e a falta dele não te dá mais margem para subir a renda.' },
    { p: 'A atualização da renda é sempre em janeiro?',
      r: 'Não: na regra geral, a primeira atualização pode pedir-se um ano depois do início do contrato e as ' +
        'seguintes um ano depois da anterior, por isso cada contrato tem a sua data ({artigo 1077.º, n.º 2, alínea ' +
        'b), do Código Civil|cc1077}). O coeficiente de 2027, 1,0256, é o das rendas novas de 2027; se a carta sai ' +
        'ainda em 2026, como para uma renda nova de janeiro, a lei não diz à letra qual vale, e o mais seguro é usar ' +
        'o de 2026, 1,0224 (vê {Quanto podes subir em 2027|#quanto-em-2027}). E a renda não sobe sozinha: sem a tua carta ' +
        'ao inquilino, fica como está.' },
    { p: 'Como aviso o inquilino do aumento da renda?',
      r: 'Por escrito e assinado por ti, por carta registada com aviso de receção ou entregue em mão, com o ' +
        'inquilino a assinar a tua cópia ({artigo 9.º do NRAU|nrau9}). Na regra geral, a carta diz o coeficiente e a ' +
        'renda nova, e tem de lhe chegar pelo menos 30 dias antes da renda nova ({artigo 1077.º, n.º 2, alínea c), do ' +
        'Código Civil|cc1077}); com uma cláusula, segue a antecedência que ela diz. Tens uma minuta em {Como avisas o ' +
        'inquilino|#avisar}. No Rendorium, com o aumento anual ' +
        'escrito no contrato, a app lembra-te, com semanas de folga, da data do aviso: 30 dias antes de um ano depois ' +
        'da última atualização (ou do aniversário do contrato, se a renda nunca foi atualizada).' },
    { p: 'Tenho de comunicar a atualização da renda às Finanças?',
      r: 'Não, se é a atualização pelo coeficiente legal: a renda nova vai diretamente no recibo de renda ' +
        'eletrónico, e só a comunicas se quiseres os recibos já preenchidos com ela ({FAQ 5005 da ' +
        'AT|faqarrendamento}). Um aumento combinado com o inquilino é outra coisa: comunica-se como alteração do ' +
        'contrato até ao fim do mês seguinte ({artigo 60.º do Código do Imposto do Selo|cis60}) e paga imposto do ' +
        'selo de 10 % sobre o aumento de um mês ({verba 2 da Tabela Geral do Código do Imposto do Selo|tgis}). Com uma cláusula que ' +
        'dá um aumento diferente do coeficiente, confirma com a AT (vê {O contrato tem a sua ' +
        'regra|#contrato-com-clausula}).' },
    { p: 'Não atualizei a renda nos últimos anos: posso recuperar?',
      r: 'Em parte, na regra geral: podes aplicar mais tarde o coeficiente de um ano em que não atualizaste, desde que não tenham ' +
        'passado mais de três anos sobre a data em que o podias ter aplicado pela primeira vez, mas não cobras para ' +
        'trás as rendas desses anos ({artigo 1077.º, n.º 2, alínea d), do Código Civil|cc1077}). Os coeficientes de ' +
        '2023 a 2027 e um exemplo com as contas estão em {Se não atualizaste nos anos anteriores|#anos-em-atraso}.' },
    { p: 'Como se atualizam as rendas anteriores a 1990?',
      r: 'Num contrato de habitação anterior a 18 de novembro de 1990 em que o inquilino provou um dos casos dos ' +
        '{artigos 35.º|nrau35} ou {36.º do NRAU|nrau36}, a renda pode ser ' +
        'atualizada todos os anos pelo coeficiente, mas não pode passar a que estava fixada a 28 de dezembro de ' +
        '2023, mais essas atualizações ({Decreto-Lei n.º 132/2023, artigo 2.º|dl132}). Se recebes do IHRU a ' +
        'compensação destes contratos, comunicas-lhe também a atualização até 30 dias depois de a comunicares ao ' +
        'inquilino ({artigo 8.º do mesmo decreto-lei|dl132}). Os contratos de habitação de 1990 a 2006 passaram para ' +
        'o NRAU e atualizam-se como os outros ({artigo 26.º do NRAU|nrau26}; vê {Contratos anteriores a 1990 e de ' +
        '1990 a 2006|#contratos-antigos}), e um anterior a 1990 que passou para o NRAU também: se não sabes em que ' +
        'caso está o teu, confirma com um advogado ou um solicitador.' },
  ],
  partes: [
    { id: 'podes-atualizar', titulo: 'Podes atualizar a renda?', blocos: [
      { p: 'Primeiro, o contrato. Se o contrato diz, por escrito, se e como a renda se atualiza, é isso que vale: outra ' +
        'percentagem, outra data, ou até que a renda não se atualiza ({artigo 1077.º, n.º 1, do Código Civil|cc1077}).' },
      { p: 'Se o contrato não diz nada, vale a regra geral ({artigo 1077.º, n.º 2|cc1077}):' },
      { info: [
        'Podes atualizar a renda uma vez por ano, com o coeficiente de atualização em vigor.',
        'A primeira atualização só se pode pedir um ano depois do início do contrato. As seguintes, um ano depois da ' +
          'atualização anterior.',
        'Avisas o inquilino por escrito, pelo menos 30 dias antes da renda nova, com o coeficiente e o valor dela.',
        'Se não atualizaste num ano, não podes cobrar para trás o que não pediste. Podes aplicar esse coeficiente mais ' +
          'tarde, até três anos depois da data em que o podias ter aplicado pela primeira vez.',
      ] },
      { p: 'A regra é a mesma para uma casa, uma loja ou um escritório: está na parte do Código Civil que vale para todo o ' +
        'arrendamento urbano ({artigo 1064.º|cc1064}), antes das regras especiais da habitação e dos outros fins.' },
      { grupo: 'E sem contrato escrito?', blocos: [
        { p: 'O contrato de arrendamento urbano deve ser feito por escrito ({artigo 1069.º do Código Civil|cc1069}). Se ' +
          'não há contrato escrito, também não há cláusula escrita de atualização, e por isso vale a regra geral: uma ' +
          'vez por ano, com o coeficiente e com aviso escrito de 30 dias ({artigo 1077.º|cc1077}). A falta de contrato ' +
          'escrito não te dá mais margem para subir a renda.' },
      ] },
      { nota: 'Não é automático', texto: 'A publicação do coeficiente não muda a renda de ninguém. Na regra geral, sem a ' +
        'tua carta ao inquilino, a renda fica como está.' },
      { fonte: 'cc1077', texto: 'Fonte principal: artigo 1077.º do Código Civil, Diário da República.' },
    ] },

    { id: 'quanto-em-2027', titulo: 'Quanto podes subir em 2027', blocos: [
      { p: 'O coeficiente de 2027 é 1,0256: na regra geral, a renda pode subir até 2,56 %. Foi publicado pelo Instituto Nacional de Estatística (INE) ' +
        'no {Aviso n.º 24199/2026/2, no Diário da República de 1 de outubro de 2026|aviso2027}.' },
      { p: 'Para saberes a renda nova, multiplicas a renda atual pelo coeficiente: 1 000 € × 1,0256 = 1 025,60 €. Se a ' +
        'conta não der cêntimos certos, a lei manda arredondar para o cêntimo de cima ({artigo 25.º do Novo Regime do Arrendamento Urbano, o NRAU|nrau25}): ' +
        '650,50 € × 1,0256 = 667,1528 €, e a renda nova é 667,16 €.' },
      { calculadora: true },
      { grupo: 'De onde vem o número', blocos: [
        { p: 'O coeficiente é a variação do índice de preços no consumidor, sem a habitação, nos últimos 12 meses com ' +
          'valores disponíveis a 31 de agosto. Calcula-o o INE, e o aviso sai no Diário da República até 30 de outubro ' +
          'de cada ano ({artigo 24.º do NRAU|nrau24}).' },
      ] },
      { grupo: 'Há algum limite em 2027?', blocos: [
        { p: 'Na regra geral, o limite é o próprio coeficiente: a renda sobe até 2,56 % ({artigo 1077.º, n.º 2, ' +
          'alínea a), do Código Civil|cc1077}). Só sobe mais se não atualizaste nos anos anteriores e ainda podes ' +
          'aplicar esses coeficientes ({artigo 1077.º, n.º 2, alínea d)|cc1077}; vê {Se não atualizaste nos anos ' +
          'anteriores|#anos-em-atraso}). Para 2027 não há outro limite. Em 2023 uma lei fixou o coeficiente em ' +
          '1,02, ou seja, 2 %, em vez do do INE ({Lei n.º 19/2022, artigo 2.º|lei19a2}), mas até 3 de dezembro de ' +
          '2026 o Diário da República não publicou nenhuma lei assim para 2027. Vale o coeficiente do aviso, 1,0256.' },
      ] },
      { grupo: 'E se o contrato diz mais, como 10 %?', blocos: [
        { p: 'Então vale o contrato. Se ele tem uma cláusula escrita de atualização, a renda sobe o que ela diz, na ' +
          'data que ela diz, e não os 2,56 % ({artigo 1077.º, n.º 1, do Código Civil|cc1077}). Com uma cláusula de ' +
          '10 % ao ano, uma renda de 1 000 € passa a 1 100 €. A lei não fixa uma percentagem máxima para a cláusula: ' +
          'o {artigo 1077.º|cc1077} deixa ao contrato a regra da atualização. Uma cláusula de 20, 30 ou 50 % ao ano ' +
          'pode valer, mas tem os limites e os riscos que vês a seguir.' },
        { p: 'Mesmo a lei de 2023 deixou de fora as cláusulas com regra própria: o 1,02 valeu «sem prejuízo de ' +
          'estipulação diferente entre as partes», e, entre os contratos com cláusula, só chegou aos que remetiam para ' +
          'o coeficiente ou para ' +
          'o aviso dele ({Lei n.º 19/2022, artigo 2.º, n.os 2 e 3|lei19a2}). Uma lei nova para 2027 pode dizer outra ' +
          'coisa: se sair, este guia muda.' },
        { p: 'Há contratos em que a lei limita a renda, ou em que uma subida maior te faz perder um benefício fiscal:' },
        { info: [
          'Num contrato de habitação anterior a 18 de novembro de 1990 em que o inquilino provou um dos casos dos ' +
            '{artigos 35.º|nrau35} ou {36.º do NRAU|nrau36}, a renda não pode passar a que estava fixada a 28 de ' +
            'dezembro de 2023, mais as atualizações pelo coeficiente ({Decreto-Lei n.º 132/2023, artigos 1.º e ' +
            '2.º|dl132}). Uma cláusula de 10 % não a deixa subir mais. Vê {Contratos anteriores ' +
            'a 1990 e de 1990 a 2006|#contratos-antigos}.',
          'Num contrato do RSAA, o Regime Simplificado de Arrendamento Acessível, a renda tem de ficar igual ou ' +
            'abaixo do limite da tipologia no concelho, e esse limite sobe todos os anos com o coeficiente ' +
            '({Decreto-Lei n.º 97/2026, anexo III, artigo 4.º|dl97x3}). Com 10 % ao ano, a renda pode passar o ' +
            'limite, e aí perdes a isenção de IRS desde esse momento: tens de o declarar e pagar a diferença do ' +
            'imposto, com juros compensatórios ({artigo 7.º, n.º 1|dl97x3}). Vê {Renda ' +
            'acessível e renda moderada|#renda-acessivel}.',
          'Com a taxa de IRS de 10 % das rendas moderadas, a renda mensal tem de ficar até 2,5 vezes a retribuição ' +
            'mínima mensal prevista para 2026 ({Decreto-Lei n.º 97/2026, artigo 2.º, n.º 2, alínea a)|dl97a2}). Uma ' +
            'subida maior pode fazer-te perder essa taxa.',
          'Num contrato de habitação permanente de 5 anos ou mais, a taxa de IRS das rendas desce pela duração ' +
            '({artigo 72.º, n.os 3 a 5, do Código do IRS|cirs72}). Num contrato celebrado desde 1 de janeiro de 2024, ' +
            'essa redução não se aplica se a renda passar em 50 % o limite de renda do concelho para a tipologia ' +
            '({artigo 72.º, n.º 23|cirs72}), que hoje é o limite do RSAA ({Decreto-Lei n.º 97/2026, artigo 14.º, ' +
            'alínea b)|dl97a14}). Uma subida grande pode fazer-te perder a redução: se a renda se aproxima desse ' +
            'limite, confirma com as Finanças (a Autoridade Tributária, AT).',
          'O limite de um contrato novo para a mesma casa é outro: vale para a renda inicial desse contrato, e não ' +
            'para as atualizações de um contrato em curso ({artigo 34.º da Lei n.º 56/2023|lei56a34}). Vê {Um ' +
            'contrato novo para a mesma casa|#contrato-novo}.',
        ] },
        { p: 'Mesmo fora destes contratos, uma cláusula de subidas muito altas pode não valer:' },
        { info: [
          'Num arrendamento para habitação feito com uma minuta que o inquilino só assinou, sem a poder negociar, a ' +
            'cláusula segue as regras das cláusulas contratuais gerais, as que já vêm escritas e que quem assina só pode ' +
            'aceitar ({Decreto-Lei n.º 446/85, artigo 1.º, n.os 1 e 2|dl446a1}). Nessas regras, consoante o caso, são ' +
            'proibidas as cláusulas que, em contratos de prestações sucessivas, os que se pagam período a período, como a ' +
            'renda, permitam aumentos de preço em prazos muito curtos ou aumentos exagerados ' +
            '({artigo 22.º, n.º 1, alínea e)|dl446a22}). ' +
            'Uma cláusula proibida é nula e, se o contrato se mantém, vale no lugar dela a regra geral do coeficiente ' +
            '({artigos 12.º e 13.º|dl446a12}). Se houver dúvida, és tu que tens de provar que a cláusula foi negociada ' +
            '({artigo 1.º, n.º 3|dl446a1}).',
          'Se a subida foi conseguida explorando a necessidade, a inexperiência, a ligeireza, a dependência, o estado ' +
            'mental ou a fraqueza de carácter do inquilino, para ' +
            'obter benefícios excessivos ou injustificados, o contrato pode ser anulado por usura, ou modificado pelo ' +
            'tribunal ({artigos 282.º e 283.º do Código Civil|cc282}).',
        ] },
        { p: 'Escreve a cláusula com clareza: a percentagem e a data. Como avisas o inquilino, com uma cláusula, está em ' +
          '{O contrato tem a sua regra|#contrato-com-clausula}. Se a cláusula não é clara, ou se a subida é grande, ' +
          'confirma o teu caso com um advogado ou um solicitador antes de enviares a carta.' },
      ] },
      { grupo: 'Que coeficiente usas', blocos: [
        { p: 'O de 2027 é para as rendas novas de 2027. A lei fala nos coeficientes «vigentes» ({artigo ' +
          '1077.º, n.º 2, alínea a)|cc1077}), e quando fixou o de 2023 falou no coeficiente «vigente no ano civil» ' +
          '({Lei n.º 19/2022, artigo 2.º, n.º 2|lei19a2}). Se a renda nova começa ainda em 2026, usas o de 2026, ' +
          '1,0224 ({Aviso n.º 23174/2025/2|aviso2026}). Se envias a carta em dezembro de 2026 para uma renda nova de ' +
          '2027, a lei não diz à letra qual vale: ligar o coeficiente ao ano da renda nova dá o de 2027; o mais seguro é ' +
          'usar o de 2026.' },
      ] },
      { app: { titulo: 'A data do aviso, lembrada a tempo', texto: 'No Rendorium, escreves no contrato o aumento anual ' +
        '(2,56 %, por exemplo) e a app avisa-te no Início, com semanas de folga, da data do aviso ao inquilino: 30 ' +
        'dias antes de um ano depois da última atualização (ou do aniversário do contrato), com a renda e a ' +
        'percentagem. Cada contrato com a sua data, sem contas ' +
        'de cabeça.' } },
      { fonte: 'aviso2027', texto: 'Fonte principal: Aviso n.º 24199/2026/2, Diário da República.' },
    ] },

    { id: 'avisar', titulo: 'Como avisas o inquilino', blocos: [
      { p: 'Na regra geral, a carta diz duas coisas: o coeficiente e a renda nova ({artigo 1077.º, n.º 2, alínea c), ' +
        'do Código Civil|cc1077}). E tem de chegar ao inquilino pelo menos 30 dias antes de a renda nova se vencer.' },
      { p: 'Conta os 30 dias a partir do dia em que o inquilino recebe a carta, e não do dia em que a envias: uma ' +
        'declaração para outra pessoa só produz efeitos quando chega ao poder dela ou quando ela a conhece ({artigo ' +
        '224.º, n.º 1, do Código Civil|cc224}). Envia-a com folga.' },
      { grupo: 'A forma da carta', blocos: [
        { p: 'As comunicações sobre a atualização da renda fazem-se por escrito, assinado por ti, e de uma destas formas ' +
          '({artigo 9.º do NRAU|nrau9}):' },
        { info: [
          'Por carta registada com aviso de receção ({artigo 9.º, n.º 1|nrau9}).',
          'Entregue em mão, com o inquilino a assinar a tua cópia, com a nota de que a recebeu ({artigo 9.º, n.º 6|nrau9}).',
        ] },
        { p: 'A carta vai para a casa arrendada, a não ser que o inquilino te tenha indicado outra morada por escrito ' +
          '({artigo 9.º, n.º 2|nrau9}), e leva a tua morada completa ({artigo 9.º, n.º 5|nrau9}). O email não está entre estas formas: se o usares, usa-o além ' +
          'da carta, e não em vez dela.' },
      ] },
      { grupo: 'Se há mais do que um senhorio ou inquilino', blocos: [
        { info: [
          'Se a casa é de mais do que um dono, a carta é assinada por todos, ou por quem os represente a todos. Sem ' +
            'isso, não produz efeitos ({artigo 11.º, n.º 1, do NRAU|nrau11}).',
          'Se há mais do que um inquilino, a carta vai para o que aparece primeiro no contrato, salvo se eles ' +
            'indicarem outro ({artigo 11.º, n.º 3|nrau11}).',
        ] },
      ] },
      { grupo: 'Se a carta volta para trás', blocos: [
        { p: 'A lei diz o que conta como entregue ({artigo 10.º do NRAU|nrau10}):' },
        { info: [
          'O inquilino recusou recebê-la: a carta conta como entregue ({artigo 10.º, n.º 1, alínea a)|nrau10}).',
          'O aviso de receção foi assinado por outra pessoa: também conta ({artigo 10.º, n.º 1, alínea b)|nrau10}).',
          'O inquilino não a levantou nos correios: envias outra carta registada com aviso de receção, 30 a 60 dias ' +
            'depois de enviares a primeira ({artigo 10.º, n.º 2, alínea c), e n.º 3|nrau10}). Se essa também voltar, conta como recebida no 10.º dia ' +
            'depois de a enviares ({artigo 10.º, n.º 4|nrau10}).',
        ] },
        { p: 'Quando tens de enviar a segunda carta, os 30 dias de antecedência só contam a partir do dia em que ela ' +
          'conta como recebida. A renda nova chega mais tarde.' },
      ] },
      { minuta: {
        titulo: 'Carta de atualização da renda',
        remetente: '[O teu nome]\n[A tua morada completa]',
        destinatario: '[Nome do inquilino]\n[Morada da casa arrendada]',
        data: '[Localidade], [data]',
        registo: 'Carta registada com aviso de receção',
        assunto: 'Assunto: atualização anual da renda',
        saudacao: '[Exmo. Senhor ou Exma. Senhora] [nome do inquilino],',
        corpo: [
          'Ao abrigo do artigo 1077.º, n.º 2, do Código Civil, comunico a atualização anual da renda do contrato de ' +
            'arrendamento de [data do contrato], relativo a [morada da casa arrendada].',
          'O coeficiente de atualização para 2027 é de 1,0256, publicado no Aviso n.º 24199/2026/2, no Diário da ' +
            'República de 1 de outubro de 2026.',
          'A renda mensal passa de [renda atual] € para [renda nova] € ([renda atual] € × 1,0256, arredondado ao ' +
            'cêntimo de cima, como manda o artigo 25.º do NRAU), a partir da renda de [mês e ano].',
          'Os restantes termos do contrato mantêm-se.',
        ],
        fecho: 'Com os melhores cumprimentos,',
        assinatura: '[Assinatura de cada senhorio]',
      } },
      { nota: 'Se o contrato tem a sua regra', texto: 'Esta carta é para a regra geral. Se o contrato tem uma cláusula ' +
        'de atualização, adapta-a: em vez do {artigo 1077.º, n.º 2|cc1077}, escreve «ao abrigo da cláusula [número] do ' +
        'contrato», e usa a percentagem e a data que ela diz ({artigo 1077.º, n.º 1, do Código Civil|cc1077}). Se a ' +
        'cláusula diz que a renda não se atualiza, não há carta a enviar.' },
      { nota: 'Se o aviso chega tarde', texto: 'Se o inquilino recebe a carta com menos de 30 dias até à data que ' +
        'escreveste, não contes com a renda nova nessa data: a lei pede os 30 dias de antecedência ({artigo 1077.º, ' +
        'n.º 2, alínea c)|cc1077}). Se o contrato tem a sua própria cláusula de atualização, segue a antecedência que ' +
        'ela diz, e envia a carta pela forma do {artigo 9.º do NRAU|nrau9}.' },
      { fonte: 'nrau9', texto: 'Fonte principal: artigos 9.º a 11.º do NRAU, Diário da República.' },
    ] },

    { id: 'anos-em-atraso', titulo: 'Se não atualizaste nos anos anteriores', blocos: [
      { p: 'Não perdes logo o coeficiente de um ano em que não atualizaste. Podes aplicá-lo mais tarde, desde que não ' +
        'tenham passado mais de três anos sobre a data em que o podias ter aplicado pela primeira vez. O que não ' +
        'recuperas são as rendas desses anos: a diferença não se cobra para trás ({artigo 1077.º, n.º 2, alínea d), do ' +
        'Código Civil|cc1077}).' },
      { tabela: {
        colunas: ['Ano', 'Coeficiente', 'Publicado em', 'Numa atualização em 2027'],
        linhas: [
          ['2023', '1,02 (2 %)', '{Lei n.º 19/2022, artigo 2.º|lei19a2}', 'Já não: passaram mais de três anos'],
          ['2024', '1,0694 (6,94 %)', '{Aviso n.º 20980-A/2023, de 30 de outubro de 2023|aviso2024}',
            'No limite: só se a renda nova começar até fazer três anos'],
          ['2025', '1,0216 (2,16 %)', '{Aviso n.º 23099/2024/2, de 18 de outubro de 2024|aviso2025}', 'Sim'],
          ['2026', '1,0224 (2,24 %)', '{Aviso n.º 23174/2025/2, de 19 de setembro de 2025|aviso2026}', 'Sim'],
          ['2027', '1,0256 (2,56 %)', '{Aviso n.º 24199/2026/2, de 1 de outubro de 2026|aviso2027}', 'É o deste ano'],
        ],
        legenda: 'Os coeficientes de atualização das rendas de 2023 a 2027, cada um da sua publicação no Diário da República.',
      } },
      { p: 'Os coeficientes aplicam-se um a seguir ao outro. Um exemplo: um contrato de março de 2024, com 700 € de renda, ' +
        'nunca atualizado. A primeira atualização era possível em março de 2025. Em março de 2027 podes aplicar os ' +
        'coeficientes de 2025, 2026 e 2027: 700 € × 1,0216 × 1,0224 × 1,0256 = 749,86 €, arredondado ao cêntimo de ' +
        'cima ({artigo 25.º do NRAU|nrau25}). O de 2024 não entra: nesse ano o contrato ainda não tinha um ano.' },
      { p: 'Na carta, indicas cada coeficiente que aplicas, com o aviso de cada um, e a renda nova que dá ({artigo ' +
        '1077.º, n.º 2, alínea c)|cc1077}).' },
      { nota: 'Perto dos três anos', texto: 'A contagem dos três anos faz-se a partir de uma data, e não do ano ' +
        'inteiro. Se o coeficiente de 2024 conta para a tua conta, confirma a data com um advogado ou um solicitador ' +
        'antes de enviares a carta. Na dúvida, deixa-o de fora.' },
      { fonte: 'cc1077', texto: 'Fonte principal: artigo 1077.º, n.º 2, alínea d), do Código Civil, Diário da República.' },
    ] },

    { id: 'financas-e-recibo', titulo: 'As Finanças e o recibo', blocos: [
      { p: 'Uma atualização pelo coeficiente legal não tem de ser comunicada às Finanças. A renda nova vai diretamente ' +
        'no recibo de renda eletrónico ({FAQ 5005 da AT|faqarrendamento}).' },
      { p: 'Podes comunicá-la na mesma, se quiseres: assim, a renda fica atualizada no contrato registado no Portal das ' +
        'Finanças e os recibos já aparecem preenchidos com o valor novo ({mesma FAQ da AT|faqarrendamento}).' },
      { grupo: 'Um aumento combinado é outra coisa', blocos: [
        { p: 'Se combinas com o inquilino uma renda acima da que o coeficiente dá, ou fora da cláusula do contrato, isso já ' +
          'não é uma atualização: é uma alteração do contrato. Sem a cláusula, por tua iniciativa só podes subir até ao coeficiente ' +
          '({artigo 1077.º, n.º 2, alínea a), do Código Civil|cc1077}). Com o acordo dele:' },
        { info: [
          'Comunicas a alteração às Finanças até ao fim do mês seguinte ao da alteração ({artigo 60.º, n.os 1 e 2, ' +
            'do Código do Imposto do Selo|cis60}). No {Portal das Finanças|ptentrada} é a opção Arrendamento › Contratos › Comunicar Alteração ' +
            '({FAQ 5069 da AT|faqarrendamento}).',
          'Pagas imposto do selo de 10 % sobre o aumento de um mês ({verba 2 da Tabela Geral do Código do Imposto do Selo|tgis}; ' +
            'quem paga é o senhorio, {artigo 41.º|cis41}): num aumento combinado de 50 € por mês, 5 €.',
          'Num contrato de habitação anterior a 1990 em que o inquilino provou um dos casos dos {artigos 35.º|nrau35} ' +
            'ou {36.º do NRAU|nrau36}, nem o acordo deixa a renda passar a que ' +
            'estava fixada a 28 de dezembro de 2023, mais as atualizações pelo coeficiente ({Decreto-Lei ' +
            'n.º 132/2023, artigo 2.º|dl132}; vê {Contratos anteriores a 1990 e de 1990 a 2006|#contratos-antigos}).',
        ] },
      ] },
      { app: { titulo: 'A renda nova, nos planeados', texto: 'Quando mudas a renda no contrato, no Rendorium, a renda ' +
        'planeada de cada mês passa a ser a nova, para confirmares quando o inquilino paga. Os meses já registados ' +
        'ficam como estão.' } },
      { fonte: 'faqarrendamento', texto: 'Fonte principal: FAQ 5005 e 5069 da AT, Portal das Finanças.' },
    ] },

    { id: 'casos-a-parte', titulo: 'Os casos à parte', intro: [
      'A regra geral não serve todos os contratos. Estes são os casos em que a lei diz outra coisa, ou em que a ' +
        'atualização tem um efeito que convém conhecer.',
    ], seccoes: [
      { id: 'contrato-com-clausula', titulo: 'O contrato tem a sua regra', blocos: [
        { p: 'Se o contrato tem uma cláusula escrita de atualização, segue-a na percentagem, na data e na antecedência ' +
          'do aviso ({artigo 1077.º, n.º 1, do Código Civil|cc1077}). As regras de cima, uma vez por ano, o aviso com ' +
          '30 dias e os três anos, são as que valem quando o contrato não diz nada ({artigo 1077.º, n.º 2|cc1077}).' },
        { p: 'Na forma, a lei pede carta registada com aviso de receção ou entrega em mão para as comunicações sobre a ' +
          'atualização da renda ({artigo 9.º, n.os 1 e 6, do NRAU|nrau9}). Mesmo que a cláusula fale noutra forma, como ' +
          'o email, usar uma destas é o caminho seguro.' },
        { p: 'Se a cláusula remete para o coeficiente legal sem dizer mais, usas o coeficiente do ano. Se ela não diz ' +
          'com que antecedência avisas, avisar com 30 dias é o caminho mais seguro.' },
        { p: 'Se a cláusula dá um aumento diferente do coeficiente, confirma com a AT se o tens de comunicar: a {FAQ ' +
          '5005 da AT|faqarrendamento} só fala na atualização da renda por imposição legal.' },
      ] },
      { id: 'contratos-antigos', titulo: 'Contratos anteriores a 1990 e de 1990 a 2006', blocos: [
        { p: 'Os contratos de habitação feitos no tempo do {Regime do Arrendamento Urbano, o RAU, aprovado em 1990|dl321b}, até ao ' +
          'NRAU, em 2006, passaram para o NRAU ({artigo 26.º, n.º 1, do NRAU|nrau26}). Atualizam-se como os outros: o que o ' +
          'contrato diz e, sem cláusula, a regra geral deste guia.' },
        { p: 'Os contratos de habitação anteriores ao RAU, celebrados antes de 18 de novembro de 1990 ({Decreto-Lei ' +
          'n.º 132/2023, preâmbulo|dl132}), têm regras próprias ({artigos 27.º e 28.º do NRAU|nrau27}):' },
        { info: [
          'A passagem para o NRAU, com uma renda nova proposta por ti, depende de uma carta com um conteúdo ' +
            'obrigatório: a renda, o tipo e a duração do contrato que propões, o valor do imóvel na caderneta predial ' +
            'e uma cópia dela, o prazo de 30 dias para a resposta, o que o inquilino pode responder, as circunstâncias ' +
            'que pode invocar e o que acontece se não responder. Sem estes elementos, a carta não produz efeitos ' +
            '({artigo 30.º|nrau30}). Esta carta não é a da atualização anual pelo coeficiente.',
          'Se o inquilino provou que o rendimento anual bruto corrigido do agregado fica abaixo de cinco retribuições ' +
            'mínimas nacionais anuais, o contrato não passa para o NRAU e a renda pode ser atualizada pelo coeficiente do ano ({artigo 35.º|nrau35}).',
          'Se provou um dos casos do {artigo 36.º|nrau36}, como ter 65 anos ou mais ou deficiência com incapacidade de 60 % ' +
            'ou mais, o contrato também não passa para o NRAU. O {artigo 36.º|nrau36} ainda descreve uma negociação da renda, ' +
            'mas, desde 28 de dezembro de 2023, a renda destes contratos não pode passar a que estava fixada nessa data, ' +
            'mais as atualizações anuais pelo coeficiente ({Decreto-Lei n.º 132/2023, artigo 2.º|dl132}). Antes de ' +
            'propores outra renda, fala com um advogado ou um solicitador.',
          'A {Lei n.º 56/2023, artigo 35.º, n.º 1|lei56a35}, determinou que os contratos destes dois casos não passam para ' +
            'o NRAU.',
          'Nestes contratos, a renda não pode passar a que estava fixada a 28 de dezembro de 2023, mas pode ser ' +
            'atualizada todos os anos pelo coeficiente ({Decreto-Lei n.º 132/2023, artigo 2.º, e artigo 19.º|dl132}).',
        ] },
        { grupo: 'A compensação aos senhorios', blocos: [
          { p: 'Num destes contratos, se a renda mensal é inferior a 1/15 do valor patrimonial tributário do imóvel, ' +
            'dividido por 12 meses, tens direito a uma compensação: um apoio mensal, não reembolsável, igual à diferença ' +
            'entre os dois valores ({Decreto-Lei n.º 132/2023, artigos 3.º a 5.º|dl132}). Sobre ela não há IRS nem ' +
            'contribuições para a segurança social ({artigo 15.º do mesmo decreto-lei|dl132}).' },
          { info: [
            'Pedes a compensação ao IHRU, o Instituto da Habitação e da Reabilitação Urbana, com a data do contrato, o ' +
              'caso dos {artigos 35.º|nrau35} ou {36.º do NRAU|nrau36}, a renda e o valor patrimonial do imóvel, cada um com o seu comprovativo ' +
              '({Decreto-Lei n.º 132/2023, artigo 6.º|dl132}). O pedido só produz efeitos desde o dia em que o ' +
              'submetes ({artigo 6.º, n.º 5, do decreto-lei|dl132}).',
            'A compensação dura 12 meses. Para continuar, mostras ao IHRU, antes de os 12 meses acabarem, que ' +
              'continuas nas condições ({Decreto-Lei n.º 132/2023, artigo 7.º|dl132}).',
            'Quando atualizas a renda, comunicas a atualização também ao IHRU, até 30 dias depois de a comunicares ao ' +
              'inquilino, e o montante da compensação é recalculado ({Decreto-Lei n.º 132/2023, artigo 8.º|dl132}). Se ' +
              'deixares passar um destes prazos, a compensação acaba ({artigo 10.º, alínea b), do decreto-lei|dl132}).',
          ] },
        ] },
        { p: 'As cartas de passagem para o NRAU têm regras mais apertadas: uma recusa ou um aviso de receção assinado por ' +
          'outra pessoa não contam como entrega, e há que enviar outra ({artigo 10.º, n.os 2 a 4, do NRAU|nrau10}); vão ' +
          'para todos os inquilinos ({artigo 11.º, n.º 4|nrau11}); e, se a casa é a casa de morada de família, para cada ' +
          'um dos cônjuges ({artigo 12.º|nrau12}).' },
        { p: 'Os arrendamentos não habitacionais mais antigos, anteriores ao regime de 1995, têm um regime parecido ' +
          '({artigos 50.º a 54.º do NRAU|nrau50}). Num contrato destes, fala com um advogado ou um solicitador antes de ' +
          'enviares a carta.' },
      ] },
      { id: 'nao-habitacional', titulo: 'Lojas, escritórios e outros fins', blocos: [
        { p: 'Num arrendamento não habitacional que não seja dos antigos, a atualização segue as mesmas regras de cima: o contrato ' +
          'primeiro e, sem cláusula, a regra geral do {artigo 1077.º do Código Civil|cc1077}, que vale para todo o ' +
          'arrendamento urbano ({artigo 1064.º|cc1064}). O coeficiente de 2027 é o mesmo, 1,0256 ({Aviso ' +
          'n.º 24199/2026/2|aviso2027}).' },
      ] },
      { id: 'contrato-novo', titulo: 'Um contrato novo para a mesma casa', blocos: [
        { p: 'Acabar um contrato e fazer outro para a mesma casa nem sempre deixa a renda nova livre. Até 31 de dezembro de 2029 ' +
          '({Lei n.º 56/2023, artigo 54.º, n.º 2|lei56a54}), a renda inicial de um contrato novo de habitação tem um ' +
          'limite próprio ({artigo 34.º da Lei n.º 56/2023|lei56a34}):' },
        { info: [
          'Vale para as casas onde vigorou um contrato de arrendamento celebrado nos cinco anos antes de a lei entrar em ' +
            'vigor, a 7 de outubro de 2023 ({artigo 34.º, n.º 1|lei56a34}; {artigo 55.º|lei56a55}).',
          'A renda inicial não pode passar a última renda do contrato anterior para a mesma casa, multiplicada por 1,02 ' +
            '({artigo 34.º, n.º 1|lei56a34}).',
          'Só se aplica quando a renda nova fica acima dos limites gerais de renda por tipologia para que a lei remete ' +
            '({artigo 34.º, n.º 2|lei56a34}). Desde 1 de setembro de 2026, as referências a esses limites valem como ' +
            'feitas aos limites máximos de renda do RSAA ({Decreto-Lei n.º 97/2026, artigo 14.º, alínea b)|dl97a14}).',
          'Se o contrato anterior não teve as atualizações que a lei permitia, podes ainda aplicar os coeficientes em ' +
            'falta, até três anos depois da data em que cada um se podia aplicar pela primeira vez, e o de 2023 conta como ' +
            '1,0543 ({artigo 34.º, n.os 3 e 4|lei56a34}). Cada coeficiente só se aplica uma vez em cada ano civil ' +
            '({artigo 34.º, n.º 6|lei56a34}).',
          'Se a casa teve obras de remodelação ou restauro profundos, atestadas pela câmara municipal, a renda inicial ' +
            'pode somar as despesas que pagaste com elas, até ao limite anual de 15 % ({artigo 34.º, n.º 5|lei56a34}).',
        ] },
        { p: 'Num caso destes, confirma a conta com um advogado ou um solicitador antes de fazeres o contrato novo.' },
      ] },
      { id: 'renda-acessivel', titulo: 'Renda acessível e renda moderada', blocos: [
        { info: [
          'Num contrato do Regime Simplificado de Arrendamento Acessível, o RSAA, a renda atualiza-se pelas regras gerais ' +
            '({Decreto-Lei n.º 97/2026, anexo III, artigo 3.º, n.º 3|dl97x3}), mas tem de ficar igual ou abaixo do limite ' +
            'da tipologia no concelho ({artigo 4.º, n.º 1|dl97x3}). Os limites também sobem todos os anos com o ' +
            'coeficiente ({artigo 4.º, n.º 2|dl97x3}). Se a renda passar o limite, perdes a isenção de IRS desde esse ' +
            'momento, e tens de o declarar e pagar a diferença do imposto, com juros compensatórios ({artigo 7.º, ' +
            'n.º 1|dl97x3}).',
          'O Programa de Apoio ao Arrendamento acabou a 1 de setembro de 2026 ({Decreto-Lei n.º 97/2026, artigos 17.º e ' +
            '18.º|dl97a17}). Os contratos dele que estavam em vigor mantêm os efeitos fiscais, com a regra do incumprimento ' +
            'do RSAA ({artigo 15.º, n.º 2, do mesmo decreto-lei|dl97a15}), e as referências aos limites de renda do ' +
            'programa valem como feitas aos limites do RSAA ({artigo 14.º do mesmo decreto-lei|dl97a14}). Antes de ' +
            'atualizares, confirma que a renda nova fica dentro desse limite.',
          'Se tens a taxa de IRS de 10 % das rendas moderadas, ela só vale com a renda mensal até 2,5 vezes a ' +
            'retribuição mínima mensal prevista para 2026 ({Decreto-Lei n.º 97/2026, artigo 2.º, n.º 2, alínea a)|dl97a2}). ' +
            'Antes de atualizares, confirma que a renda nova continua dentro desse limite.',
        ] },
      ] },
    ] },

    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este guia é', paragrafos: [
    'Este guia diz o que a lei diz a 3 de dezembro de 2026, com a fonte de cada regra. Não é aconselhamento: não ' +
      'conhece o teu contrato. Se ele tem uma cláusula que não percebes, se é anterior ao NRAU, de junho de 2006, ou se ' +
      'a carta voltou para ' +
      'trás, confirma o teu caso com um advogado ou um solicitador.',
  ] },
  fecho: { titulo: 'Cada contrato com a sua data', texto: 'Cria conta no Rendorium e adiciona os teus contratos: a app ' +
    'lembra-te do aviso de cada atualização, da oposição à renovação e dos recibos por emitir, e leva a renda nova ' +
    'para os planeados. É grátis.' },
  fontes: [
    { id: 'cc1077', nome: 'Diário da República, Código Civil, artigo 1077.º, versão consolidada', url: noArtigo(CC, 'Artigo 1077.º', 'Actualização de rendas') },
    { id: 'cc1064', nome: 'Diário da República, Código Civil, artigo 1064.º, versão consolidada', url: noArtigo(CC, 'Artigo 1064.º', 'Âmbito') },
    { id: 'cc1069', nome: 'Diário da República, Código Civil, artigo 1069.º, versão consolidada', url: noArtigo(CC, 'Artigo 1069.º', 'Forma') },
    { id: 'cc224', nome: 'Diário da República, Código Civil, artigo 224.º, versão consolidada', url: noArtigo(CC, 'Artigo 224.º', '(Eficácia da declaração negocial)') },
    { id: 'aviso2027', nome: 'Diário da República, Aviso n.º 24199/2026/2, de 1 de outubro: o coeficiente de atualização das rendas de 2027', url: DR + 'detalhe/aviso/24199-2026-1175645456' },
    { id: 'aviso2026', nome: 'Diário da República, Aviso n.º 23174/2025/2, de 19 de setembro: o coeficiente de atualização das rendas de 2026', url: DR + 'detalhe/aviso/23174-2025-935742337' },
    { id: 'aviso2025', nome: 'Diário da República, Aviso n.º 23099/2024/2, de 18 de outubro: o coeficiente de atualização das rendas de 2025', url: DR + 'detalhe/aviso/23099-2024-891337617' },
    { id: 'aviso2024', nome: 'Diário da República, Aviso n.º 20980-A/2023, de 30 de outubro: o coeficiente de atualização das rendas de 2024', url: DR + 'detalhe/aviso/20980-a-2023-223473619' },
    { id: 'lei19a2', nome: 'Diário da República, Lei n.º 19/2022, de 21 de outubro, artigo 2.º: o coeficiente de 2023, versão consolidada', url: noArtigo(LEI19, 'Artigo 2.º', 'Coeficiente de atualização de rendas') },
    { id: 'dl321b', nome: 'Diário da República, Decreto-Lei n.º 321-B/90, de 15 de outubro: o Regime do Arrendamento Urbano', url: DR + 'detalhe/decreto-lei/321-b-1990-667147' },
    { id: 'nrau9', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 9.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 9.º', 'Forma da comunicação') },
    { id: 'nrau10', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 10.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 10.º', 'Vicissitudes') },
    { id: 'nrau11', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 11.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 11.º', 'Pluralidade de senhorios ou de arrendatários') },
    { id: 'nrau12', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 12.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 12.º', 'Casa de morada de família') },
    { id: 'nrau24', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 24.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 24.º', 'Coeficiente de actualização') },
    { id: 'nrau25', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 25.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 25.º', 'Arredondamento') },
    { id: 'nrau26', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 26.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 26.º', 'Regime') },
    { id: 'nrau27', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 27.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 27.º', 'Âmbito') },
    { id: 'nrau30', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 30.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 30.º', 'Iniciativa do senhorio') },
    { id: 'nrau35', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 35.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 35.º', 'Arrendatário com RABC inferior a cinco RMNA') },
    { id: 'nrau36', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 36.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 36.º', 'Arrendatário com idade igual ou superior a 65 anos ou com deficiência com grau de incapacidade superior a 60 %') },
    { id: 'nrau50', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigos 50.º a 54.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 50.º', 'Iniciativa do senhorio') },
    { id: 'lei56a34', nome: 'Diário da República, Lei n.º 56/2023, de 6 de outubro, artigo 34.º: a renda dos novos contratos de arrendamento, versão consolidada', url: noArtigo(LEI56, 'Artigo 34.º', 'Renda dos novos contratos de arrendamento') },
    { id: 'lei56a54', nome: 'Diário da República, Lei n.º 56/2023, artigo 54.º: a produção de efeitos, versão consolidada', url: noArtigo(LEI56, 'Artigo 54.º', 'Produção de efeitos') },
    { id: 'lei56a55', nome: 'Diário da República, Lei n.º 56/2023, artigo 55.º: a entrada em vigor, versão consolidada', url: noArtigo(LEI56, 'Artigo 55.º', 'Entrada em vigor') },
    { id: 'lei56a35', nome: 'Diário da República, Lei n.º 56/2023, de 6 de outubro, artigo 35.º: os contratos anteriores a 1990, versão consolidada', url: noArtigo(LEI56, 'Artigo 35.º', 'Contratos anteriores a 1990') },
    { id: 'dl132', nome: 'Diário da República, Decreto-Lei n.º 132/2023, de 27 de dezembro: a compensação aos senhorios e a renda dos contratos de habitação anteriores a 1990', url: DL132 },
    { id: 'faqarrendamento', nome: 'AT, questões frequentes sobre o arrendamento e o Imposto do Selo: FAQ 5005 (a atualização legal) e FAQ 5069 (o aumento combinado)', url: 'https://info.portaldasfinancas.gov.pt/pt/apoio_contribuinte/questoes_frequentes/pages/faqs-00015.aspx' },
    { id: 'ptentrada', nome: 'Portal das Finanças, a entrada («Iniciar Sessão»), que abre a tua área pessoal', url: 'https://sitfiscal.portaldasfinancas.gov.pt/geral/dashboard' },
    { id: 'cis41', nome: 'Diário da República, Código do Imposto do Selo, artigo 41.º, versão consolidada', url: noArtigo(CIS, 'Artigo 41.º', 'Dever de pagamento') },
    { id: 'cis60', nome: 'Diário da República, Código do Imposto do Selo, artigo 60.º, versão consolidada', url: noArtigo(CIS, 'Artigo 60.º', 'Contratos de arrendamento') },
    { id: 'tgis', nome: 'Diário da República, Código do Imposto do Selo, Tabela Geral do Imposto do Selo (verba 2), versão consolidada', url: noArtigo(CIS, 'Anexo II', 'Tabela Geral do Imposto do Selo') },
    { id: 'dl97x3', nome: 'Diário da República, Decreto-Lei n.º 97/2026, anexo III: o Regime Simplificado de Arrendamento Acessível, versão consolidada', url: noArtigo(DL97, 'Anexo III', 'Regime simplificado de arrendamento acessível') },
    { id: 'dl97a2', nome: 'Diário da República, Decreto-Lei n.º 97/2026, de 20 de maio, artigo 2.º, versão consolidada', url: noArtigo(DL97, 'Artigo 2.º', 'Âmbito de aplicação') },
    { id: 'dl97a14', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 14.º: as referências legais, versão consolidada', url: noArtigo(DL97, 'Artigo 14.º', 'Referências legais') },
    { id: 'dl97a15', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 15.º: a norma transitória, versão consolidada', url: noArtigo(DL97, 'Artigo 15.º', 'Norma transitória') },
    { id: 'dl97a17', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigos 17.º e 18.º: a revogação do Decreto-Lei n.º 68/2019 e a produção de efeitos, versão consolidada', url: noArtigo(DL97, 'Artigo 17.º', 'Norma revogatória') },
    { id: 'cirs72', nome: 'Diário da República, Código do IRS, artigo 72.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 72.º', 'Taxas especiais') },
    { id: 'dl446a1', nome: 'Diário da República, Decreto-Lei n.º 446/85, de 25 de outubro, artigo 1.º: o âmbito do regime das cláusulas contratuais gerais, versão consolidada', url: noArtigo(CCG, 'Artigo 1.º', 'Âmbito de aplicação') },
    { id: 'dl446a12', nome: 'Diário da República, Decreto-Lei n.º 446/85, artigos 12.º e 13.º: a nulidade das cláusulas proibidas e a subsistência do contrato, versão consolidada', url: noArtigo(CCG, 'Artigo 12.º', '(Cláusulas proibidas)') },
    { id: 'dl446a22', nome: 'Diário da República, Decreto-Lei n.º 446/85, artigo 22.º: as cláusulas relativamente proibidas, versão consolidada', url: noArtigo(CCG, 'Artigo 22.º', 'Cláusulas relativamente proibidas') },
    { id: 'cc282', nome: 'Diário da República, Código Civil, artigos 282.º e 283.º: os negócios usurários, versão consolidada', url: noArtigo(CC, 'Artigo 282.º', '(Negócios usurários)') },
  ],
  calculadora: {
    titulo: 'Calcula a renda nova',
    campos: [{ nome: 'renda', rotulo: 'Renda atual, por mês', tipo: 'euros', exemplo: 'Ex: 650,00', opcional: false }],
    botao: 'Calcular',
    /* A renda atualizada pela regra geral em 2027: a renda × 1,0256, arredondada
       para o cêntimo de cima (NRAU, art. 25.º, n.º 1). A conta faz-se em
       cêntimos inteiros, para o arredondamento não depender da vírgula
       flutuante (1000 × 1,0256 dá 1025,6000000000001 em JavaScript, e o
       Math.ceil puxava-o para 1025,61).
       Recebe: valores — {renda}: a renda mensal atual em euros (número), ou
       null quando o campo veio vazio ou não se leu.
       Devolve: {erro} quando a renda falta, não é positiva ou é absurda; senão
       {linhas: [{rotulo, valor, tipo}], nota} — a renda nova e o aumento por
       mês em euros, o coeficiente em texto, e a nota do arredondamento. */
    calcular(valores) {
      const v = valores && valores.renda;
      if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return { erro: 'Escreve a renda atual, em euros.' };
      if (v >= 10000000) return { erro: 'Confirma a renda: escreve a renda de um mês, em euros.' };
      const atual = Math.round(v * 100);
      if (atual <= 0) return { erro: 'Escreve a renda atual, em euros.' };
      const n = atual * COEF_2027;
      const nova = Math.floor(n / 10000) + (n % 10000 ? 1 : 0);
      return {
        linhas: [
          { rotulo: 'Renda nova', valor: nova / 100, tipo: 'euros' },
          { rotulo: 'Aumento por mês', valor: (nova - atual) / 100, tipo: 'euros' },
          { rotulo: 'Coeficiente de 2027', valor: '1,0256, ou seja, mais 2,56 %', tipo: 'texto' },
        ],
        nota: 'Arredondada ao cêntimo de cima, como manda o artigo 25.º do NRAU. É a conta da regra geral: se o contrato ' +
          'tem outra regra de atualização, segue-a. A renda nova só vale depois de avisares o inquilino por escrito, ' +
          'com 30 dias de antecedência.',
      };
    },
  },
};
