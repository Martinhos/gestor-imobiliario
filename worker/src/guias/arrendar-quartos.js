/* O guia «Arrendar quartos: contrato, minuta e IRS», em público
   (/guias/arrendar-quartos, KAN-202).
   ---------------------------------------
   Um senhorio que pesquisa «contrato de arrendamento de quartos a
   estudantes», «minuta contrato quarto», «arrendamento de quartos
   legislação» ou «imposto sobre arrendamento de quartos» chega aqui. O
   guia segue a ordem de quem vai arrendar um quarto: 1. o contrato (um por
   quarto, escrito, o que tem de dizer, e quando a casa não é tua), 2. quanto
   tempo dura (a habitação permanente e a do estudante, como acaba), 3. as
   despesas partilhadas e a caução, 4. comunicar o contrato, o imposto do
   selo e os recibos do estudante deslocado, 5. o IRS (a categoria F, o que
   abate, a parte da casa onde vives), 6. a fronteira com o alojamento local
   (a categoria B), 7. uma proposta de contrato do quarto, curta e por
   partes — e as fontes oficiais no fim. É informação, não uma função da app:
   as chamadas à app dizem só o que a produção faz (o imóvel por quartos e um
   contrato por quarto em imovel.js e contrato.js:ctQuartosEstado; os avisos
   do prazo da comunicação em prazos.js:prazosDe; a parte da casa de cada
   quarto e os consumos incluídos na renda no resumo do Anexo F, em
   fisco-resumo.js:fiscoParteArrendada e contrato.js:ctConsumosValor).

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-07 (scope
   kanban-12-07, folha 1.7; as citações à letra em
   .unlazy/kanban-12-07/folha-1.7/pesquisa.md):
   - o Código Civil no DR, versão consolidada: artigos 1022.º e 1023.º (o que
     é arrendar), 1064.º (o arrendamento de parte do prédio), 1069.º (a forma
     escrita), 1095.º a 1098.º (o prazo, a renovação, a oposição e a denúncia),
     1076.º (a caução e a antecipação), 1078.º (os encargos e as despesas),
     1038.º, 1088.º e 1093.º (o inquilino que subarrenda ou tem hóspedes);
   - o Decreto-Lei n.º 160/2006 (artigos 2.º, 3.º e 5.º: o que o contrato tem
     de dizer), o NRAU (artigo 9.º: as cartas), o Código do Imposto do Selo
     (artigo 60.º e a verba 2 da Tabela Geral) e o Decreto-Lei n.º 128/2014
     (artigos 2.º a 4.º: o alojamento local, a modalidade «quartos» e a
     presunção), confirmado sem mudanças nesses artigos pelo Decreto-Lei
     n.º 151/2026;
   - o Código do IRS: artigos 4.º, 8.º, 28.º, n.º 14, 41.º, 72.º e 78.º-D
     (a dedução do estudante deslocado);
   - a AT: as instruções da declaração Modelo 2 (o campo 16, a parte
     arrendada), as do Anexo F, o folheto do arrendamento a estudante
     deslocado e as informações vinculativas dos processos 24206 (o
     arrendamento e o alojamento local), 1223/2018 (o alojamento local em
     quartos), 23002 e 28509 (a água, a luz, o gás e a Internet).
   Lidos de novo a 2026-12-19 (scope tickets-12-19, folha 2.4; as cópias em
   .unlazy/tickets-12-19/folha-2.4/fontes): as votações do Parlamento de 20
   de novembro de 2026 e o DR desse dia, sem o Orçamento do Estado para 2027
   (KAN-354); o Decreto-Lei n.º 97/2026 (artigos 14.º e 18.º e o anexo III, o
   RSAA de um quarto), a Portaria n.º 454/2026/1 (artigo 2.º, n.º 2) e o
   artigo 7.º, n.º 1, alínea y), do Código do Imposto do Selo (KAN-430).
   A lei não diz como se repartem os gastos da casa quando o senhorio mora
   nela e arrenda só um quarto (o artigo 41.º, n.º 4, do Código do IRS é o da
   parte com utilização independente): o guia diz a leitura prudente e que há
   dúvida. A minuta é uma proposta de contrato, com só o que o Decreto-Lei
   n.º 160/2006 pede; vai no bloco das cartas (guia-vista.js:blocosDaMinuta),
   com o tipo «contrato» (guia-vista.js:TIPOS_DE_MINUTA, KAN-235), para a
   página dizer «Este contrato é só uma proposta», «antes de o assinares» e
   «Copiar o contrato».
   O Martinho verifica o guia antes de promover, como os outros. Escrito por
   tu, como o resto da casa. */

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CC = DR + 'legislacao-consolidada/decreto-lei/1966-34509075';
const NRAU = DR + 'legislacao-consolidada/lei/2006-34578375';
const DL160 = DR + 'legislacao-consolidada/decreto-lei/2006-162450421';
const DL128 = DR + 'legislacao-consolidada/decreto-lei/2014-56917875';
const EBF = DR + 'legislacao-consolidada/decreto-lei/1989-34554075';
const CIS = DR + 'legislacao-consolidada/lei/1999-34540175';
const DL97 = DR + 'legislacao-consolidada/decreto-lei/2026-1124729375';
const P454 = DR + 'detalhe/portaria/454-2026-1179722108';
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const AT = 'https://info.portaldasfinancas.gov.pt/pt/';
const PIV = AT + 'informacao_fiscal/informacoes_vinculativas/rendimento/cirs/Documents/';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo; as epígrafes antigas do
   Código Civil vêm entre parênteses, como no DR).
   Recebe: doc — o endereço; titulo — «Artigo 1095.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

export const GUIA = {
  slug: 'arrendar-quartos',
  h1: 'Arrendar quartos: contrato, minuta e IRS',
  descricao: 'Como arrendas um quarto: o contrato e o que a lei pede, a duração para estudantes, as despesas, a ' +
    'caução, o IRS e uma proposta de contrato.',
  nomeCurto: 'Arrendar quartos',
  chapeu: 'Guia · Arrendamento',
  sub: 'Um contrato por quarto e o que ele tem de dizer, quanto tempo dura, quem paga a água e a luz, a caução, a ' +
    'comunicação às Finanças, o IRS e onde acaba o arrendamento e começa o alojamento local.',
  paraQuem: 'Senhorios que arrendam quartos de uma casa para habitação, a estudantes ou a quem trabalha, com ou sem o ' +
    'senhorio a morar lá. Não trata do alojamento local a turistas, que tem regime próprio ({Decreto-Lei n.º 128/2014, ' +
    'artigo 2.º|dl128a2}), além da fronteira entre os dois.',
  publicado: '2026-12-07',
  revisto: '2026-12-07',
  intro: 'Um quarto arrenda-se como uma casa: a lei do arrendamento vale para o arrendamento «total ou parcial» de ' +
    'prédios urbanos ({artigo 1064.º do Código Civil|cc1064}). Muda o que o contrato descreve, a parte da casa que o ' +
    'inquilino usa sozinho e a que partilha, e muda a conta do IRS. Aqui vês o contrato, a duração, as despesas, as ' +
    'Finanças, o IRS e uma proposta de contrato para adaptares.',
  resposta: 'Um quarto arrenda-se como parte da casa, com um contrato escrito por quarto, que diz qual é o quarto e ' +
    'as partes comuns que o inquilino pode usar ({artigo 1069.º do Código Civil|cc1069}; {Decreto-Lei n.º 160/2006, ' +
    'artigos 2.º e 3.º|dl160a3}). Para um estudante, o contrato pode durar menos de um ano, se o motivo estiver ' +
    'escrito, e não se renova sozinho, salvo acordo ({artigo 1095.º, n.º 3|cc1095}; {artigo 1096.º, n.º 2|cc1096}). As ' +
    'rendas são da categoria F do IRS; se prestas serviços de alojamento temporário, como num alojamento local, ' +
    'passam à categoria B ({artigo 8.º do Código do IRS|cirs8}; {informação vinculativa da Autoridade ' +
    'Tributária (AT), processo 24206|piv24206}).',
  perguntas: [
    { p: 'Como fazer um contrato de arrendamento de um quarto?',
      r: 'Por escrito, um por quarto, com a identificação das partes, a do quarto, os sítios da casa de uso comum, o fim, ' +
        'a licença de utilização, a renda e a data ({artigo 1069.º do Código Civil|cc1069}; {Decreto-Lei n.º 160/2006, ' +
        'artigos 2.º e 3.º|dl160a2}). Neste guia tens {uma proposta de contrato|#proposta-de-contrato} com só o que a ' +
        'lei pede, para adaptares ao teu caso.' },
    { p: 'O contrato de um quarto para estudante tem de ser de um ano?',
      r: 'Não. O mínimo de um ano não se aplica aos contratos para habitação não permanente ou para fins transitórios, ' +
        'como a educação e formação, desde que o motivo fique escrito no contrato ({artigo 1095.º, n.os 2 e 3, do Código ' +
        'Civil|cc1095}). Salvo acordo, esse contrato não se renova sozinho no fim do prazo ({artigo 1096.º, ' +
        'n.º 2|cc1096}).' },
    { p: 'Quem paga a água e a luz num quarto arrendado?',
      r: 'O que o contrato disser, por escrito. Se não disser nada, os consumos do local arrendado são do inquilino ' +
        '({artigo 1078.º, n.os 1 e 2, do Código Civil|cc1078}). Se estão incluídos na renda, escreve-o no contrato: para ' +
        'a AT, é uma das condições para os abateres no IRS ({informação vinculativa, processo 23002|piv23002}).' },
    { p: 'Que imposto se paga por arrendar um quarto?',
      r: [
        // KAN-430 (2026-12-19): um quarto no RSAA não paga nenhum dos dois, como diz a parte do IRS
        { p: 'Em regra, dois, como numa casa inteira:' },
        { info: [
          'O imposto do selo, 10 % da renda de um mês, no início do contrato ({verba 2 da Tabela Geral do Código do ' +
            'Imposto do Selo|tgis2}).',
          // KAN-353 (2026-12-19): as taxas mais baixas dos contratos longos, e os 10 % que cedem a uma mais baixa
          'O IRS das rendas, na categoria F: 10 % nas rendas de 2026 a 2029 de um contrato só para habitação com a ' +
            'renda até 2 300 € por mês, salvo se a duração do contrato der menos ({artigo 45.º-C do Estatuto dos ' +
            'Benefícios Fiscais|ebf45c}); 25 % fora disso, ou menos num contrato de habitação permanente de 5 anos ou ' +
            'mais, celebrado ou renovado desde 7 de outubro de 2023; ou englobado, se optares ({artigo 72.º, n.os 2 a 5 e 13, do Código do IRS|cirs72}).',
        ] },
        { p: 'Um quarto arrendado para residência temporária, por exemplo a um estudante de outro concelho, não paga ' +
          'nenhum dos dois se o contrato cumprir o Regime Simplificado de Arrendamento Acessível, o RSAA ({Decreto-Lei ' +
          'n.º 97/2026, anexo III, artigo 6.º, n.º 1|dl97x3}; {artigo 7.º, n.º 1, alínea y), do Código do Imposto do ' +
          'Selo|cis7}; {Decreto-Lei n.º 97/2026, artigo 14.º, alínea a)|dl97a14}). As condições estão em {O IRS dos ' +
          'quartos|#irs}.' },
        // KAN-354 (2026-12-19): o fim dos 10 %, aprovado e por publicar, como no guia «Renda moderada e RSAA»
        { p: 'O Parlamento aprovou o fim dos 10 % no Orçamento do Estado para 2027 ({votações do Parlamento de 20 de ' +
          'novembro de 2026|vot20}). A 19 de dezembro de 2026, a lei ainda não estava publicada no Diário da República: ' +
          'até lá valem os 10 %, e o texto aprovado não diz que a mudança conta para as rendas de 2026.' },
      ] },
    { p: 'Arrendar um quarto é alojamento local?',
      r: 'Não, se é um arrendamento: a cedência do quarto e os serviços ligados a ela são rendas da categoria F ' +
        '({artigo 8.º, n.º 2, do Código do IRS|cirs8}). É alojamento local quando prestas serviços de alojamento ' +
        'temporário, como a limpeza ou a receção, e a AT trata esses rendimentos como da categoria B ({Decreto-Lei ' +
        'n.º 128/2014, artigos 2.º a 4.º|dl128a4}; {informação vinculativa, processo 24206|piv24206}).' },
    { p: 'O estudante pode deduzir a renda do quarto no IRS?',
      r: 'Pode, no IRS da família, se tem até 25 anos e estuda, numa escola do sistema nacional de educação, a mais de 50 km da residência permanente dela: abate-se ' +
        '30 % da renda, até 400 € por ano ({artigo 78.º-D, n.os 1 e 11, do Código do IRS|cirs78d}). Para isso, o recibo de renda tem de dizer que o ' +
        'arrendamento é de estudante deslocado ({folheto da AT|atestudantes}).' },
    { p: 'Tenho de comunicar o contrato do quarto às Finanças?',
      r: 'Sim, cada contrato, até ao fim do mês seguinte ao do início ({artigo 60.º, n.os 1 e 2, do Código do Imposto ' +
        'do Selo|cis60}). Na declaração, descreves a parte arrendada, como o quarto ({instruções da declaração do ' +
        'imposto do selo, campo 16|modelo2}).' },
  ],
  partes: [
    { id: 'o-contrato', titulo: 'O contrato de um quarto', blocos: [
      { p: 'Arrendar é dar a alguém o gozo de uma casa, ou de parte dela, por um tempo e a troco de uma renda ' +
        '({artigos 1022.º e 1023.º do Código Civil|cc1022}). O quarto é a parte, e a lei do arrendamento urbano vale ' +
        'para ela como para a casa inteira ({artigo 1064.º|cc1064}). Quando arrendas quartos a pessoas diferentes, cada ' +
        'uma tem o seu contrato, com o seu quarto e a sua renda.' },
      { grupo: 'Escrito, e com o que a lei pede', blocos: [
        { p: 'O contrato de arrendamento urbano faz-se por escrito ({artigo 1069.º, n.º 1, do Código Civil|cc1069}). ' +
          'Tem de dizer ({Decreto-Lei n.º 160/2006, artigo 2.º|dl160a2}):' },
        { info: [
          'Quem são as partes: o nome, o número de identificação civil e o NIF de cada uma e, quando se aplica, a ' +
            'naturalidade, a data de nascimento e o estado civil.',
          'A morada do senhorio.',
          'Qual é o quarto e onde fica a casa: a lei fala do arrendado «ou da sua parte».',
          'O fim: habitação e, se é habitação não permanente, como a de um estudante, o motivo.',
          'A licença de utilização da casa, com o número, a data e quem a emitiu, ou a razão por que não é exigível.',
          'A renda e a data em que o contrato se assina.',
        ] },
        { p: 'Quando se aplicam, diz também os sítios que o inquilino usa sozinho e os de uso comum a que tem acesso, ' +
          'como a cozinha ou a sala, o artigo da matriz, o prazo e o regime da renda, o regulamento do condomínio, se o ' +
          'prédio estiver em propriedade horizontal, e as outras cláusulas que ' +
          'combinarem, por exemplo as regras da casa num regulamento anexo ({Decreto-Lei n.º 160/2006, artigo 3.º, ' +
          'n.º 1|dl160a3}). Ao contrato juntam-se, assinados pelas partes, esses regulamentos e um documento com o ' +
          'estado de conservação do quarto e da casa ({artigo 3.º, n.º 2|dl160a3}).' },
        { p: 'Faltar um destes elementos não torna o contrato inválido, se a falta se puder suprir ({Decreto-Lei ' +
          'n.º 160/2006, artigo 4.º|dl160a3}). Mas arrendar sem a licença de utilização, quando ela é exigível, pode dar ' +
          'uma coima ao senhorio não inferior a um ano de renda ({artigo 5.º, n.os 1 e 5|dl160a5}).' },
      ] },
      { grupo: 'Se a casa não é tua', blocos: [
        { p: 'Se és inquilino e queres arrendar um quarto da casa onde moras, isso é um subarrendamento: precisas da ' +
          'autorização do senhorio, por escrito, e de lhe comunicar o subarrendamento em 15 dias ({artigo 1038.º, ' +
          'alíneas f) e g), do Código Civil|cc1038}; {artigo 1088.º, n.º 1|cc1088}). Sem cláusula em contrário, a lei deixa ' +
          'o inquilino ter até três hóspedes, pessoas a quem dá habitação e presta serviços ou alimentos, mediante ' +
          'retribuição ({artigo 1093.º|cc1093}).' },
        { p: 'Então és tu, como sublocador, quem comunica o subarrendamento à AT e paga o imposto do selo ({artigo ' +
          '60.º, n.º 1, do Código do Imposto do Selo|cis60}; {verba 2 da Tabela Geral do Código do Imposto do Selo|tgis2}), e o contrato diz que ' +
          'arrendas com base no teu próprio contrato de arrendamento ({Decreto-Lei n.º 160/2006, artigo 3.º, n.º 1, ' +
          'alínea b)|dl160a3}). No IRS, a renda é só a diferença entre o que recebes e o que pagas ao senhorio, sem ' +
          'gastos a abater ({artigo 8.º, n.º 2, alínea c), do Código do IRS|cirs8}; {artigo 41.º, n.º 6|cirs41}), e ' +
          'vai para o quadro 5 do Anexo F ({instruções do Anexo F da AT|anexoF}).' },
      ] },
      { app: { titulo: 'Cada quarto com o seu contrato', texto: 'No Rendorium, marcas o imóvel como arrendado por ' +
        'quartos e dás nome a cada quarto. Cada contrato liga-se a um quarto, a ficha do imóvel mostra quantos estão ' +
        'arrendados, e cada contrato novo tem o aviso do prazo para o comunicares à AT. Quem comunica és tu, no Portal ' +
        'das Finanças.' } },
      { fonte: 'dl160a2', texto: 'Fonte principal: Decreto-Lei n.º 160/2006, artigos 2.º e 3.º, Diário da República.' },
    ] },

    { id: 'duracao', titulo: 'Quanto tempo dura, e como acaba', blocos: [
      { p: 'O prazo escreve-se no contrato ({artigo 1095.º, n.º 1, do Código Civil|cc1095}). Se o contrato não disser ' +
        'o prazo, conta como celebrado por cinco anos ({artigo 1094.º, n.º 3|cc1094}): num quarto de estudante, ' +
        'escreve sempre a data do fim. A regra muda conforme o ' +
        'quarto é a casa do inquilino ou uma habitação de passagem, como a de um estudante:' },
      { tabela: {
        colunas: ['O contrato', 'Duração', 'No fim do prazo'],
        linhas: [
          ['Habitação permanente', 'Pelo menos 1 ano, e no máximo 30 ({artigo 1095.º, n.º 2|cc1095})',
            'Renova-se sozinho, por igual período, ou por 3 anos se for mais curto, salvo acordo em contrário ({artigo ' +
              '1096.º, n.º 1|cc1096})'],
          ['Habitação não permanente ou fins transitórios, como a educação e formação, com o motivo escrito',
            'Sem mínimo ({artigo 1095.º, n.º 3|cc1095})',
            'Não se renova, salvo acordo em contrário ({artigo 1096.º, n.º 2|cc1096})'],
        ],
        legenda: 'A duração e a renovação de um contrato de quarto, conforme o fim.',
      } },
      { p: 'Um contrato de estudante que diz «para o ano letivo» e não combina a renovação acaba no dia escrito. Se o ' +
        'estudante ficar mais um ano no quarto sem te opores, o contrato considera-se renovado ({artigo 1056.º do ' +
        'Código Civil|cc1056}): para outro ano letivo, faz um contrato novo. Se o ' +
        'motivo não ficar escrito, a exceção não se aplica, e o prazo mais curto que um ano passa a um ano ' +
        '({artigo 1095.º, n.os 2 e 3|cc1095}).' },
      { grupo: 'Se o contrato se renova', blocos: [
        { p: 'Para não renovar, avisas o inquilino com esta antecedência, contada do fim do prazo ({artigo 1097.º, ' +
          'n.os 1 e 2, do Código Civil|cc1097}):' },
        { info: [
          '240 dias, num prazo de 6 anos ou mais.',
          '120 dias, num prazo de 1 ano a menos de 6.',
          '60 dias, num prazo de 6 meses a menos de 1 ano.',
          'Um terço do prazo, num prazo de menos de 6 meses.',
        ] },
        { p: 'A carta é assinada e vai registada com aviso de receção, ou entregue em mão, com o inquilino a assinar a ' +
          'cópia ({artigo 9.º, n.os 1 e 6, do Novo Regime do Arrendamento Urbano, o NRAU|nrau9}). Num contrato que se renova, a oposição do senhorio à primeira ' +
          'renovação só produz efeitos três anos depois da celebração, salvo para habitação do próprio ou dos filhos ' +
          '({artigo 1097.º, n.os 3 e 4|cc1097}). A lei não separa os contratos de estudante desta regra: se combinares a ' +
          'renovação, conta que ela se pode aplicar, e confirma com um advogado ou um solicitador antes de contares ' +
          'com o fim. O guia «{Acabar o contrato|/guias/acabar-o-contrato}» explica a oposição e a denúncia em pormenor.' },
      ] },
      { grupo: 'Se o inquilino sai antes', blocos: [
        { p: 'Passado um terço do prazo, o inquilino pode denunciar o contrato quando quiser, com 60 dias de aviso num ' +
          'contrato de menos de um ano, e 120 dias num de um ano ou mais. A denúncia produz efeitos no fim de um mês do ' +
          'calendário. Se avisar mais tarde, paga as rendas do aviso que faltou, salvo desemprego involuntário, ' +
          'incapacidade permanente para o trabalho ou morte, dele ou de quem viva com ele há mais de um ano ({artigo ' +
          '1098.º, n.os 3, 5 e 6, do Código Civil|cc1098}).' },
      ] },
      { fonte: 'cc1095', texto: 'Fonte principal: artigos 1095.º a 1098.º do Código Civil, Diário da República.' },
    ] },

    { id: 'despesas-e-caucao', titulo: 'As despesas partilhadas e a caução', blocos: [
      { grupo: 'A água, a luz, o gás e a Internet', blocos: [
        { p: 'Quem paga as despesas da casa combina-se por escrito, no contrato. Sem nada escrito, valem estas regras ' +
          '({artigo 1078.º do Código Civil|cc1078}):' },
        { info: [
          'Os consumos do local arrendado, como a água, a luz e o gás, são do inquilino.',
          'Cada despesa contrata-se em nome de quem a paga.',
          'Se o inquilino paga uma despesa contratada em nome do senhorio, o senhorio mostra-lhe o comprovativo do ' +
            'pagamento no prazo de um mês, e o inquilino paga a parte dele no fim do mês seguinte, com a renda.',
          'Se combinarem um valor fixo por mês para as despesas, as contas certas fazem-se de seis em seis meses.',
        ] },
        { p: 'Num quarto, se a água, a luz e a Internet são da casa toda e estão em nome do senhorio, escreve no ' +
          'contrato se estão incluídas na renda ou quanto paga cada inquilino.' },
      ] },
      { grupo: 'As despesas incluídas na renda, no IRS', blocos: [
        { p: 'Pagá-las não chega para as abateres às rendas. Para a AT, que analisou um contrato com estudantes, só ' +
          'contam quando ({informação vinculativa, processo 23002|piv23002}; {processo 28509|piv28509}):' },
        { cond: [
          'O contrato diz expressamente que estão incluídas no valor da renda.',
          'A declaração do imposto do selo diz, no campo do valor das despesas, que são do senhorio.',
          'Tens as faturas e a prova do pagamento.',
        ] },
        { p: 'No contrato que a AT analisou, a renda não as incluía expressamente, e a dedução foi recusada.' },
      ] },
      { grupo: 'A caução', blocos: [
        { p: 'Podes pedir uma caução, até ao valor de duas rendas, e combinar que o inquilino paga rendas adiantadas, ' +
          'por acordo escrito, até dois meses ({artigo 1076.º do Código Civil|cc1076}). Num quarto de 350 €, a caução ' +
          'vai, no máximo, a 700 €.' },
      ] },
      { fonte: 'cc1078', texto: 'Fonte principal: artigos 1076.º e 1078.º do Código Civil, Diário da República.' },
    ] },

    { id: 'financas', titulo: 'Comunicar o contrato, o imposto do selo e os recibos', blocos: [
      { p: 'Cada contrato de quarto comunica-se à AT até ao fim do mês seguinte ao do início, e o mesmo vale para as ' +
        'alterações e a cessação ({artigo 60.º, n.os 1 e 2, do Código do Imposto do Selo|cis60}). Na declaração, como ' +
        'só arrendas uma parte da casa, descreves a parte arrendada: a AT dá o exemplo do «arrendamento de quartos ' +
        'para habitação» ({instruções da declaração Modelo 2 da AT, campo 16|modelo2}).' },
      { p: 'No início, pagas imposto do selo de 10 % da renda de um mês: num quarto de 350 €, são 35 € ({verba 2 da ' +
        'Tabela Geral do Código do Imposto do Selo|tgis2}). O guia «{Comunicar o contrato|/guias/comunicar-o-contrato}» explica os passos no Portal ' +
        'das Finanças e os prazos.' },
      // KAN-430 (2026-12-19): o selo do RSAA. O Código do Imposto do Selo isenta os contratos do Programa de Apoio ao
      // Arrendamento, e o DL 97/2026 manda ler essa referência como feita ao RSAA; diz-se «se cumprir», porque o envio
      // ao IHRU pode ser depois do selo
      { p: 'Se o contrato do quarto cumprir o Regime Simplificado de Arrendamento Acessível (RSAA), que vês em {O IRS dos quartos|#irs}, não paga este selo: a lei ' +
        'isenta os contratos do Programa de Apoio ao Arrendamento ({artigo 7.º, n.º 1, alínea y), do Código do Imposto ' +
        'do Selo|cis7}), e manda ler essa referência como feita ao RSAA ({Decreto-Lei n.º 97/2026, artigo 14.º, alínea ' +
        'a)|dl97a14}). Comunicas o contrato às Finanças na mesma. Se o contrato não chegar a entrar no RSAA, o selo é ' +
        'devido ({verba 2 da Tabela Geral do Código do Imposto do Selo|tgis2}).' },
      { grupo: 'Um inquilino estudante', blocos: [
        { p: 'Um estudante com até 25 anos, numa escola do sistema nacional de educação a mais de 50 km da residência ' +
          'permanente da família, abate no IRS ' +
          'da família 30 % da renda, até 400 € por ano ({artigo 78.º-D, n.os 1, 3 e 11, do Código do IRS|cirs78d}). Para isso, o teu ' +
          'recibo de renda tem de dizer que o arrendamento é de estudante deslocado, e o estudante regista-se no Portal ' +
          'das Finanças, em cada ano, com o período em que está deslocado ({artigo 78.º-D, n.º 11, alínea b)|cirs78d}; {folheto da AT sobre o arrendamento a estudante ' +
          'deslocado|atestudantes}). O guia «{Recibos de renda|/guias/recibos-de-renda}» explica como os passas.' },
      ] },
      { fonte: 'cis60', texto: 'Fonte principal: artigo 60.º do Código do Imposto do Selo, Diário da República.' },
    ] },

    { id: 'irs', titulo: 'O IRS dos quartos', blocos: [
      { p: 'As rendas de um quarto são rendimentos prediais, da categoria F. Contam como renda o que recebes pela ' +
        'cedência do quarto e pelos serviços ligados a ela, e pelo aluguer dos móveis que estão no quarto ({artigo ' +
        '8.º, n.os 1 e 2, do Código do IRS|cirs8}). A taxa autónoma é de 25 % ({artigo 72.º, ' +
        // o verificador (2026-12-19): as reduções só nos contratos e nas renovações desde 7/10/2023 (Lei 56/2023, art. 50.º)
        'n.º 2|cirs72}), ou menos num contrato de habitação permanente de 5 anos ou mais, celebrado ou renovado desde 7 ' +
        'de outubro de 2023 ({nota da Lei n.º 56/2023 ao artigo 72.º do Código do IRS|cirs72}): 15 % de 5 a 10 anos, 10 % de ' +
        '10 a 20 anos e 5 % a partir de 20 anos ({artigo 72.º, n.os 3 a 5|cirs72}), salvo num contrato celebrado desde 1 ' +
        'de janeiro de 2024 com a renda mais de 50 % acima do limite do concelho para a tipologia ({artigo 72.º, ' +
        'n.º 23|cirs72}). As rendas que recebes de 2026 a 2029 de um contrato só para habitação, com a renda mensal ' +
        'até 2 300 €, pagam 10 %, salvo se a duração do contrato der menos ({artigo 45.º-C, n.º 1, do Estatuto dos ' +
        'Benefícios Fiscais|ebf45c}). Os 2 300 € são 2,5 vezes a retribuição mínima mensal prevista para 2026, de ' +
        // KAN-352 (2026-12-19): o limite fica no salário mínimo de 2026, e só uma portaria o atualiza
        '920 € ({Decreto-Lei n.º 97/2026, artigo 2.º, n.º 2, alínea a)|dl97a2}; {Decreto-Lei n.º 139/2025, artigo ' +
        '3.º|dl139}): não sobem com o salário mínimo dos anos seguintes, mas uma portaria pode atualizá-los pelo ' +
        'coeficiente de atualização das rendas ({Decreto-Lei n.º 97/2026, artigo 2.º, n.º 3|dl97a2}). ' +
        'Se a soma das rendas dos quartos da mesma casa passar desse valor, confirma com a AT. ' +
        'Também podes optar por englobar as rendas ({artigo 72.º, n.º 13|cirs72}). O guia «{Renda moderada e ' +
        'RSAA|/guias/renda-moderada-e-rsaa}» explica quando se aplicam os 10 % e a isenção do RSAA. Declaram-se no Anexo F, como arrendamento habitacional ' +
        '({instruções do Anexo F da AT|anexoF}).' },
      // KAN-354 (2026-12-19): a mesma nota do guia «Renda moderada e RSAA», com a data da verificação no DR
      { nota: 'Os 10 % podem acabar em 2027', texto: 'A 20 de novembro de 2026, a Assembleia da República aprovou, no ' +
        'Orçamento do Estado para 2027, uma norma que revoga a taxa de 10 % das rendas moderadas ({votações do Plenário ' +
        'da Assembleia da República de 20 de novembro de 2026|vot20}). Ainda não é lei: a 19 de dezembro de 2026, o ' +
        'Orçamento não estava publicado no Diário da República. Até lá vale a lei em vigor, que dá os 10 % às rendas de ' +
        '2026 a 2029, e o texto aprovado não diz que a mudança conta para trás. Se decides agora a renda ou o contrato ' +
        'de um quarto para 2027, lê antes o guia «{Renda moderada e RSAA|/guias/renda-moderada-e-rsaa}».' },
      // KAN-430 (2026-12-19): o quarto no RSAA, isento de IRS (DL 97/2026, anexo III, arts. 2.º a), 3.º n.º 1 b) e
      // n.º 2 b), 4.º, 5.º n.º 2 e 6.º n.os 1 e 3), como no guia «Renda moderada e RSAA»
      { grupo: 'Um quarto no arrendamento acessível (RSAA)', blocos: [
        { p: 'Desde 1 de setembro de 2026, as rendas de um quarto ficam isentas de IRS se o contrato cumprir o Regime ' +
          'Simplificado de Arrendamento Acessível, o RSAA ({Decreto-Lei n.º 97/2026, anexo III, artigos 2.º e 6.º, ' +
          'n.º 1|dl97x3}; {Decreto-Lei n.º 97/2026, artigo 18.º, n.º 1, alínea c)|dl97a18}). Num quarto, o RSAA pede ' +
          '({Decreto-Lei n.º 97/2026, anexo III, artigos 3.º a 6.º|dl97x3}):' },
        { cond: [
          // o verificador (2026-12-19): o fim tem de estar escrito no contrato (CC art. 1095.º n.º 3, «neles exarados»),
          // e o acesso é «autónomo», como no anexo III (a casa de banho pode ser partilhada)
          'Um contrato para residência temporária, para um fim especial transitório, como os estudos, escrito no ' +
            'contrato ({artigo 1095.º, n.º 3, do Código Civil|cc1095}), com o inquilino com a residência fiscal noutro ' +
            'concelho.',
          'Um quarto com acesso autónomo à entrada da casa, a uma casa de banho completa e à cozinha, e com janela, ' +
            'varanda ou marquise para o exterior.',
          'Um contrato de pelo menos 3 meses.',
          'A renda até ao limite do concelho para aquele quarto, uma parte do limite da casa pela área do quarto ' +
            '({Portaria n.º 454/2026/1, artigo 2.º, n.º 2|portaria454a2}).',
          'A cópia do contrato e o comprovativo da comunicação às Finanças enviados ao Instituto da Habitação e da Reabilitação Urbana (IHRU), na plataforma dele, até 15 ' +
            'de janeiro do ano seguinte ao da celebração.',
        ] },
        { p: 'Esse contrato também não paga o imposto do selo ({artigo 7.º, n.º 1, alínea y), do Código do Imposto do ' +
          'Selo|cis7}; {Decreto-Lei n.º 97/2026, artigo 14.º, alínea a)|dl97a14}). O guia «{Renda moderada e ' +
          'RSAA|/guias/renda-moderada-e-rsaa}» explica o RSAA todo, com o limite de cada quarto.' },
      ] },
      { grupo: 'O que abates às rendas', blocos: [
        { p: 'Abates os gastos de cada prédio ou parte de prédio que pagaste para obter as rendas, como as obras de ' +
          'conservação, o condomínio, o IMI e o imposto do selo. O mobiliário, os eletrodomésticos e os artigos de ' +
          'conforto ou decoração não se abatem, mesmo num quarto mobilado ({artigo 41.º, n.º 1, do Código do ' +
          'IRS|cirs41}; {instruções do Anexo F da AT|anexoF}). O IMI e o selo só contam no ano em que a parte da casa ' +
          'deu rendas tributadas ({artigo 41.º, n.º 5|cirs41}). O guia «{IRS das rendas|/guias/declarar-rendas}» explica cada gasto.' },
      ] },
      { grupo: 'Se moras na casa, ou se há quartos vazios', blocos: [
        { p: 'Os gastos abatem-se «relativamente a cada prédio ou parte de prédio», e só os que servem para obter as ' +
          'rendas ({artigo 41.º, n.º 1, do Código do IRS|cirs41}). A lei só diz como se repartem os encargos do ' +
          'condomínio quando arrendas uma parte com utilização independente, como um anexo com entrada própria: pelo valor patrimonial dessa parte ou, ' +
          'sem ele, pela área ({artigo 41.º, n.º 4|cirs41}). Um quarto não é uma parte com utilização independente, e ' +
          'para ele a lei não tem regra.' },
        { nota: 'A leitura prudente', texto: 'Se moras na casa, ou se há quartos vazios, abate só a parte dos gastos ' +
          'da casa que corresponde aos quartos arrendados, por exemplo pela área do quarto com a sua parte das zonas ' +
          'comuns, e guarda a conta que fizeste. Como a lei não fixa o critério, confirma o teu caso com a AT ou com um ' +
          'contabilista.' },
      ] },
      { app: { titulo: 'A parte de cada quarto no resumo do Anexo F', texto: 'No Rendorium, indicas a parte da casa ' +
        'de cada quarto, já com a sua parte das zonas comuns. Na página Declaração, os gastos da casa contam só na ' +
        'parte que estava arrendada, e a água, a luz e o gás só nos contratos que os têm incluídos na renda. O resumo ' +
        'do Anexo F sai com essa conta; quem declara és tu.' } },
      { fonte: 'cirs41', texto: 'Fonte principal: artigos 8.º e 41.º do Código do IRS, Diário da República.' },
    ] },

    { id: 'alojamento-local', titulo: 'Arrendamento ou alojamento local', blocos: [
      { p: 'Para a AT, a diferença está nos serviços. No arrendamento há só a cedência da casa, ou do quarto, que pode ' +
        'ser temporária. No alojamento local há uma prestação de serviços de alojamento: além da dormida, serviços como ' +
        'a limpeza, a receção ou outros de apoio, perto do que faz um hotel ({informação vinculativa da AT, processo ' +
        '24206, ponto 7|piv24206}).' },
      { tabela: {
        // KAN-351 (2026-12-19): os quartos do alojamento local também são a hospedagem, numa casa onde não moras
        colunas: ['Em quê', 'Arrendamento do quarto', 'Alojamento local em quartos ou em hospedagem'],
        linhas: [
          ['O que é', 'A cedência do quarto, por um tempo, a troco de renda ({artigo 1022.º do Código Civil|cc1022})',
            'Serviços de alojamento temporário, nomeadamente a turistas, a troco de remuneração ({Decreto-Lei ' +
              'n.º 128/2014, artigo 2.º|dl128a2})'],
          ['Onde', 'Uma parte de um prédio urbano ({artigo 1064.º do Código Civil|cc1064})', 'Nos quartos, a tua ' +
            'residência e domicílio fiscal, com 3 quartos no máximo ({Decreto-Lei n.º 128/2014, artigo 3.º, ' +
            'n.º 7|dl128a3}). Na hospedagem, quartos numa fração, num prédio ou numa parte de prédio com utilização ' +
            'independente, sem o máximo de 3, mas até 9 quartos e 27 hóspedes ({artigo 11.º, n.º 1|dl128a11}), como numa ' +
            'casa onde não moras ({artigo 3.º, n.º 4|dl128a3})'],
          ['O registo', 'O contrato comunicado à AT ({artigo 60.º do Código do Imposto do Selo|cis60})',
            'O registo de alojamento local ({informação vinculativa da AT, processo 24206, ponto 8|piv24206})'],
          ['No IRS', 'Categoria F ({artigo 8.º do Código do IRS|cirs8})',
            'Categoria B ({artigo 4.º, n.º 1, alínea h), do Código do IRS|cirs4}; {informação vinculativa, processo ' +
              '1223/2018|piv13682})'],
        ],
        legenda: 'O arrendamento de um quarto e o alojamento local em quartos ou em hospedagem, lado a lado.',
      } },
      { p: 'A lei presume que há alojamento local quando o quarto se anuncia como alojamento para turistas ou ' +
        'alojamento temporário, ou quando, mobilado e equipado, se oferece ao público com serviços como a limpeza, por ' +
        'menos de 30 dias. Um contrato de arrendamento comunicado às Finanças serve para mostrar que não é ' +
        '({Decreto-Lei n.º 128/2014, artigo 4.º, n.os 2 e 3|dl128a4}).' },
      { p: 'No alojamento local, a lei deixa optar pelas regras da categoria F só nas modalidades moradia e ' +
        'apartamento, não nos quartos nem na hospedagem ({artigo 28.º, n.º 14, do Código do IRS|cirs28}). E qualquer senhorio pode ' +
        'optar por tributar as rendas na categoria B, na declaração de início de atividade ou na de alterações ({artigo 4.º, n.º 1, alínea ' +
        'n), e n.º 5|cirs4}).' },
      { nota: 'No meio, a dúvida', texto: 'A lei conta como renda os serviços relacionados com a cedência do quarto ' +
        '({artigo 8.º, n.º 2, alínea a), do Código do IRS|cirs8}), mas a AT dá a limpeza como exemplo dos serviços do ' +
        'alojamento local ({processo 24206, ponto 7|piv24206}), e nenhuma das duas diz onde fica a linha. Se, além do ' +
        'quarto, dás refeições, mudas a roupa ou limpas os quartos, sobretudo a quem fica por pouco tempo, fala com um ' +
        'contabilista, ou pergunta à AT por escrito, antes de escolheres o anexo do IRS.' },
      { fonte: 'piv24206', texto: 'Fonte principal: informação vinculativa da AT, processo 24206.' },
    ] },

    { id: 'proposta-de-contrato', titulo: 'Uma proposta de contrato do quarto', blocos: [
      { p: 'Esta proposta tem só o que o {Decreto-Lei n.º 160/2006|dl160a2} pede, e as cláusulas que um quarto ' +
        'costuma precisar. É um ponto de partida, não um contrato feito: o que ele não disser segue o Código Civil. ' +
        'Troca o que está entre parênteses retos pelos teus dados e pela escolha do teu caso, e confirma o texto ' +
        'final com um advogado ou um solicitador se tiveres dúvidas.' },
      { minuta: {
        tipo: 'contrato',
        titulo: 'Contrato de arrendamento de um quarto',
        remetente: 'Senhorio: [nome completo]\nCartão de cidadão [número] · NIF [número]\nData de nascimento [data], natural de [naturalidade], [estado civil]\nMorada: [morada completa]',
        destinatario: 'Inquilino: [nome completo]\nCartão de cidadão [número] · NIF [número]\nData de nascimento ' +
          '[data], natural de [naturalidade], [estado civil]',
        data: '[Localidade], [dia] de [mês] de [ano]',
        assunto: 'Contrato de arrendamento urbano de parte de casa para habitação',
        saudacao: 'O senhorio e o inquilino acima identificados celebram este contrato de arrendamento, com as ' +
          'cláusulas seguintes:',
        corpo: [
          '1. O quarto. O senhorio dá de arrendamento ao inquilino o quarto [identificação do quarto, Ex: o quarto da ' +
            'frente, com janela para a rua] da casa em [morada completa], inscrita na matriz predial urbana da ' +
            'freguesia de [freguesia] sob o artigo [número], fração [letra, se houver].',
          '2. As partes comuns. O quarto é de uso exclusivo do inquilino, que pode usar também, em comum com os outros ' +
            'moradores, [a cozinha, a sala, a casa de banho e a lavandaria].',
          '3. O fim. O quarto destina-se a habitação [permanente ou não permanente] do inquilino. Na habitação não ' +
            'permanente, o motivo: [Ex: o inquilino é estudante na escola X no ano letivo de 2027/2028].',
          '4. A licença. A casa tem a licença de utilização n.º [número], de [data], emitida pela Câmara Municipal de ' +
            '[concelho].',
          '5. O prazo. O contrato dura [prazo], de [data de início] a [data do fim], e [renova-se ou não se renova] no ' +
            'fim do prazo.',
          '6. A renda. A renda é de [valor] € por mês, paga até ao dia [dia] de cada mês, por transferência para o ' +
            'IBAN [IBAN].',
          '7. As despesas. A água, a eletricidade, o gás e a Internet [estão incluídas na renda e ficam a cargo do ' +
            'senhorio, ou são pagas em parte pelo inquilino]. A parte do inquilino, [parte, se houver, Ex: um terço], paga-se com a renda ' +
            'do mês seguinte ao da comunicação do senhorio, contra o comprovativo do pagamento.',
          '8. A caução. O inquilino entrega [valor] € de caução, até ao valor de duas rendas, para garantir o ' +
            'cumprimento das suas obrigações, que o senhorio devolve no fim do contrato, descontado o que for devido.',
          '9. Os anexos. Fazem parte deste contrato, assinados pelas partes, o documento com o estado de conservação ' +
            'do quarto e da casa, [o regulamento do condomínio, se o prédio estiver em propriedade horizontal] e ' +
            '[o regulamento com as regras da casa, se houver].',
          '10. As comunicações. As cartas sobre o contrato vão para as moradas acima, e as do inquilino para [a morada ' +
            'do quarto, ou outra que ele indique].',
        ],
        fecho: 'Feito em dois exemplares, um para cada parte, que os assinam.',
        assinatura: 'O senhorio: [assinatura]\nO inquilino: [assinatura]',
      } },
      { p: 'O que cada cláusula cumpre: a 1, a identificação do arrendado e da matriz; a 2, os locais de uso privativo ' +
        'e comum; a 3, o fim e o motivo da habitação não permanente; a 4, a licença; a 5, o prazo; a 6, a renda; a 9, o ' +
        'documento do estado de conservação, o regulamento da propriedade horizontal e o das regras da casa; a 10, o domicílio para as comunicações ({Decreto-Lei ' +
        'n.º 160/2006, artigos 2.º e 3.º|dl160a3}). A 7 e a 8 vêm dos {artigos 1078.º|cc1078} e {1076.º do Código ' +
        'Civil|cc1076}. Numa casa construída antes do Regulamento Geral das Edificações Urbanas, de agosto de 1951, a ' +
        'cláusula 4 troca-se pela referência a um documento autêntico, como uma certidão, que prova a data ' +
        'de construção e vai em anexo ({Decreto-Lei n.º 160/2006, artigo 5.º, n.º 2|dl160a5}).' },
      { fonte: 'dl160a3', texto: 'Fonte principal: Decreto-Lei n.º 160/2006, artigos 2.º e 3.º, Diário da República.' },
    ] },

    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este guia é', paragrafos: [
    'Este guia diz o que a lei e a AT dizem a 7 de dezembro de 2026, com a fonte de cada regra. Não é aconselhamento: ' +
      'não conhece a tua casa nem o teu contrato. A proposta de contrato é só uma proposta. Num caso de fronteira, como ' +
      'a repartição dos gastos da casa onde moras ou serviços de alojamento, confirma com a AT, com um contabilista, ' +
      'com um advogado ou com um solicitador.',
    'O Rendorium não comunica contratos, não emite recibos e não fala com a AT: a comunicação, os ' +
      'recibos e a declaração são teus, no Portal das Finanças. A app organiza os quartos e os contratos, lembra-te do ' +
      'prazo para comunicares o início e a cessação de cada contrato e prepara o resumo do Anexo F.',
  ] },
  fecho: { titulo: 'Cada quarto, a sua renda e a sua parte', texto: 'Cria conta no Rendorium e adiciona a casa ' +
    'por quartos: cada quarto com o seu contrato e a sua renda, o prazo para comunicares à AT o início e a cessação de cada contrato à vista, e, no fim do ' +
    'ano, o resumo do Anexo F com os gastos na parte arrendada. É grátis.' },
  fontes: [
    { id: 'cc1022', nome: 'Diário da República, Código Civil, artigos 1022.º e 1023.º (noção de locação e de arrendamento), versão consolidada', url: noArtigo(CC, 'Artigo 1022.º', '(Noção)') },
    { id: 'cc1064', nome: 'Diário da República, Código Civil, artigo 1064.º (âmbito do arrendamento urbano), versão consolidada', url: noArtigo(CC, 'Artigo 1064.º', 'Âmbito') },
    { id: 'cc1069', nome: 'Diário da República, Código Civil, artigo 1069.º (forma), versão consolidada', url: noArtigo(CC, 'Artigo 1069.º', 'Forma') },
    { id: 'cc1056', nome: 'Diário da República, Código Civil, artigo 1056.º (outra causa de renovação), versão consolidada', url: noArtigo(CC, 'Artigo 1056.º', '(Outra causa de renovação)') },
    { id: 'cc1094', nome: 'Diário da República, Código Civil, artigo 1094.º (tipos de contratos), versão consolidada', url: noArtigo(CC, 'Artigo 1094.º', 'Tipos de contratos') },
    { id: 'cc1095', nome: 'Diário da República, Código Civil, artigo 1095.º (estipulação de prazo certo), versão consolidada', url: noArtigo(CC, 'Artigo 1095.º', 'Estipulação de prazo certo') },
    { id: 'cc1096', nome: 'Diário da República, Código Civil, artigo 1096.º (renovação automática), versão consolidada', url: noArtigo(CC, 'Artigo 1096.º', 'Renovação automática') },
    { id: 'cc1097', nome: 'Diário da República, Código Civil, artigo 1097.º (oposição à renovação pelo senhorio), versão consolidada', url: noArtigo(CC, 'Artigo 1097.º', 'Oposição à renovação deduzida pelo senhorio') },
    { id: 'cc1098', nome: 'Diário da República, Código Civil, artigo 1098.º (oposição à renovação ou denúncia pelo inquilino), versão consolidada', url: noArtigo(CC, 'Artigo 1098.º', 'Oposição à renovação ou denúncia pelo arrendatário') },
    { id: 'cc1076', nome: 'Diário da República, Código Civil, artigo 1076.º (antecipação de rendas e caução), versão consolidada', url: noArtigo(CC, 'Artigo 1076.º', 'Antecipação de rendas') },
    { id: 'cc1078', nome: 'Diário da República, Código Civil, artigo 1078.º (encargos e despesas), versão consolidada', url: noArtigo(CC, 'Artigo 1078.º', 'Encargos e despesas') },
    { id: 'cc1038', nome: 'Diário da República, Código Civil, artigo 1038.º (obrigações do inquilino), versão consolidada', url: noArtigo(CC, 'Artigo 1038.º', '(Enumeração)') },
    { id: 'cc1088', nome: 'Diário da República, Código Civil, artigo 1088.º (autorização do senhorio para subarrendar), versão consolidada', url: noArtigo(CC, 'Artigo 1088.º', 'Autorização do senhorio') },
    { id: 'cc1093', nome: 'Diário da República, Código Civil, artigo 1093.º (pessoas que podem residir no local arrendado), versão consolidada', url: noArtigo(CC, 'Artigo 1093.º', 'Pessoas que podem residir no local arrendado') },
    { id: 'dl160a2', nome: 'Diário da República, Decreto-Lei n.º 160/2006, de 8 de agosto, artigo 2.º: o conteúdo necessário do contrato, versão consolidada', url: noArtigo(DL160, 'Artigo 2.º', 'Conteúdo necessário') },
    { id: 'dl160a3', nome: 'Diário da República, Decreto-Lei n.º 160/2006, artigos 3.º e 4.º: o conteúdo eventual e a omissão de elementos, versão consolidada', url: noArtigo(DL160, 'Artigo 3.º', 'Conteúdo eventual') },
    { id: 'dl160a5', nome: 'Diário da República, Decreto-Lei n.º 160/2006, artigo 5.º: a licença de utilização, versão consolidada', url: noArtigo(DL160, 'Artigo 5.º', 'Licença de utilização') },
    { id: 'nrau9', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 9.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 9.º', 'Forma da comunicação') },
    { id: 'cis7', nome: 'Diário da República, Código do Imposto do Selo, artigo 7.º: as isenções, versão consolidada', url: noArtigo(CIS, 'Artigo 7.º', 'Outras isenções') },
    { id: 'cis60', nome: 'Diário da República, Código do Imposto do Selo, artigo 60.º, versão consolidada', url: noArtigo(CIS, 'Artigo 60.º', 'Contratos de arrendamento') },
    { id: 'tgis2', nome: 'Diário da República, Código do Imposto do Selo, Tabela Geral, verba 2, versão consolidada', url: CIS + '#:~:text=' + noFragmento('Arrendamento e subarrendamento, incluindo as alterações que envolvam aumento de renda') },
    { id: 'dl128a2', nome: 'Diário da República, Decreto-Lei n.º 128/2014, de 29 de agosto, artigo 2.º: a noção de alojamento local, versão consolidada', url: noArtigo(DL128, 'Artigo 2.º', 'Noção de estabelecimento de alojamento local') },
    { id: 'dl128a3', nome: 'Diário da República, Decreto-Lei n.º 128/2014, artigo 3.º: as modalidades do alojamento local, versão consolidada', url: noArtigo(DL128, 'Artigo 3.º', 'Modalidades') },
    { id: 'dl128a11', nome: 'Diário da República, Decreto-Lei n.º 128/2014, artigo 11.º: a capacidade do alojamento local, versão consolidada', url: noArtigo(DL128, 'Artigo 11.º', 'Capacidade') },
    { id: 'dl128a4', nome: 'Diário da República, Decreto-Lei n.º 128/2014, artigo 4.º: a prestação de serviços de alojamento e a presunção, versão consolidada', url: noArtigo(DL128, 'Artigo 4.º', 'Prestação de serviços de alojamento e aprovação de regulamento') },
    { id: 'cirs4', nome: 'Diário da República, Código do IRS, artigo 4.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 4.º', 'Atividades comerciais e industriais, agrícolas, silvícolas e pecuárias') },
    { id: 'cirs8', nome: 'Diário da República, Código do IRS, artigo 8.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 8.º', 'Rendimentos da categoria F') },
    { id: 'cirs28', nome: 'Diário da República, Código do IRS, artigo 28.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 28.º', 'Formas de determinação dos rendimentos') },
    { id: 'cirs41', nome: 'Diário da República, Código do IRS, artigo 41.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 41.º', 'Deduções') },
    { id: 'ebf45c', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 45.º-C, versão consolidada', url: noArtigo(EBF, 'Artigo 45.º-C', 'Rendimentos prediais no âmbito do arrendamento para habitação') },
    // KAN-354 (2026-12-19): as votações de 20 de novembro, as mesmas do guia «Renda moderada e RSAA»
    { id: 'vot20', nome: 'Assembleia da República, resultado das votações do Plenário de 20 de novembro de 2026 no Orçamento do Estado para 2027', url: 'https://app.parlamento.pt/webutils/docs/doc.pdf?path=wbPreX3yj8FuE67BvKUN6UYawrMw5NYaeAicDLGydjBpx4IgYMOdJPR0%2b2xZik7OhTFQdCqiCDRUfr2r%2ftgE7XPs%2f%2beHgVOlWPzB1TvOW8BjWrlV1RvYRkAb89s%2f87ax32QwDrn3hM063UgQRMAyYf2udiVZFHEjSG6rP506HTDarwxg%2fNyvV5b3jUr8Rzqk4lbty3yiTB1JGN4k2HHXWyaRf28fyO28NW%2fZFOtvjD6%2bwYiffIS122U5eYW7c85Mr5ITV4ZERjM5pZIXsNaLNlcBnVT3ydsr%2f%2bDMHul374DeLt5GBUBDzYaLeN7ou7Ey9w4b7AlaSIiFqnPMZwx3yZxOMLibvqot50jNItpLB%2fwpcfA0jjox62nc4z4vUkWY4gdV%2fMQmEz7oLej5GRV5%2bQ%3d%3d&fich=Resultado+das+vota%c3%a7%c3%b5es+-+20-11-2026.pdf&Inline=true' },
    { id: 'dl97a2', nome: 'Diário da República, Decreto-Lei n.º 97/2026, de 20 de maio, artigo 2.º, versão consolidada', url: noArtigo(DL97, 'Artigo 2.º', 'Âmbito de aplicação') },
    { id: 'dl139', nome: 'Diário da República, Decreto-Lei n.º 139/2025, de 29 de dezembro', url: DR + 'detalhe/decreto-lei/139-2025-992879809' },
    { id: 'dl97x3', nome: 'Diário da República, Decreto-Lei n.º 97/2026, anexo III: o Regime Simplificado de Arrendamento Acessível, versão consolidada', url: noArtigo(DL97, 'Anexo III', 'Regime simplificado de arrendamento acessível') },
    { id: 'dl97a14', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 14.º, versão consolidada', url: noArtigo(DL97, 'Artigo 14.º', 'Referências legais') },
    { id: 'dl97a18', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 18.º, versão consolidada', url: noArtigo(DL97, 'Artigo 18.º', 'Produção de efeitos') },
    { id: 'portaria454a2', nome: 'Diário da República, Portaria n.º 454/2026/1, artigo 2.º: as majorações e as partes de habitação', url: noArtigo(P454, 'Artigo 2.º', 'Limites máximos de renda por tipologia') },
    { id: 'cirs72', nome: 'Diário da República, Código do IRS, artigo 72.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 72.º', 'Taxas especiais') },
    // o título e a epígrafe do 78.º-D aparecem antes na redação antiga, no texto da Lei n.º 82-E/2014 que o DR mostra no topo:
    // o fragmento abre a alínea d) do n.º 1 em vigor, a do arrendamento do estudante deslocado
    { id: 'cirs78d', nome: 'Diário da República, Código do IRS, artigo 78.º-D, versão consolidada', url: CIRS + '#:~:text=' + noFragmento('Relativas a arrendamento de imóvel ou de parte de imóvel, a membros do agregado familiar') },
    { id: 'modelo2', nome: 'AT, instruções de preenchimento da declaração Modelo 2 do Imposto do Selo', url: AT + 'apoio_contribuinte/modelos_formularios/imposto_selo/Documents/Modelo_2_IS_Instrucoes.pdf' },
    { id: 'anexoF', nome: 'AT, Anexo F da declaração Modelo 3 e instruções de preenchimento, modelo em vigor desde janeiro de 2025', url: AT + 'apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_anexo_F.pdf' },
    { id: 'atestudantes', nome: 'AT, folheto informativo: arrendamento a estudante deslocado', url: AT + 'apoio_contribuinte/Folhetos_informativos/Documents/estudantes_deslocados_eletronico.pdf' },
    { id: 'piv24206', nome: 'AT, Informação Vinculativa, processo 24206: o contrato de arrendamento e o alojamento local no mesmo imóvel', url: PIV + 'PIV_24206.pdf' },
    { id: 'piv13682', nome: 'AT, Informação Vinculativa, processo 1223/2018: o alojamento local na modalidade de quartos', url: PIV + 'PIV_13682.pdf' },
    { id: 'piv23002', nome: 'AT, Informação Vinculativa, processo 23002: água, luz e gás num contrato com estudantes', url: PIV + 'PIV_23002.pdf' },
    { id: 'piv28509', nome: 'AT, Informação Vinculativa, processo 28509: água, eletricidade e Internet', url: PIV + 'PIV_28509.pdf' },
  ],
  calculadora: null,
};
