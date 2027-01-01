/* O guia «Comunicar o contrato às Finanças», em público (/guias/comunicar-o-contrato, KAN-200).
   ---------------------------------------
   Um senhorio que pesquisa «como comunicar contrato de arrendamento nas
   finanças», «comunicar contrato prazo», «imposto do selo modelo 2», «imposto
   de selo arrendamento quem paga» ou «prazo para comunicar cessação» chega
   aqui. O guia responde pela ordem de quem acabou de arrendar: 1. o que se
   comunica e até quando (com a renovação e a comunicação de fevereiro dos
   contratos com a taxa reduzida pela duração), 2. o imposto do selo, quanto,
   quem paga e quando, e a dedução no Anexo F, 3. os passos no Portal das
   Finanças, 4. vários senhorios, casais e heranças, 5. o que acontece quando o
   senhorio não comunica (a comunicação do inquilino e as coimas) — e as
   fontes oficiais no fim. É informação, não uma função da app: o Rendorium
   não comunica contratos, não paga o selo e não fala com a AT. As chamadas à
   app dizem só o que a produção faz (os avisos do prazo do início, da
   cessação e de 15 de fevereiro em prazos.js:prazosDe; o aviso do selo que
   falta nos gastos em fisco-avisos.js:fiscoAvisos; o contrato em PDF em
   contrato-pdf.js:ctPdfDescarregar). Sem carta: comunicar o contrato é com a
   AT, não com a outra parte.

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-03 (scope
   kanban-12-03-noite, folha 1.3; as citações à letra em
   .unlazy/kanban-12-03-noite/folha-1.3/pesquisa.md):
   - o Código do Imposto do Selo no DR, versão consolidada: artigos 2.º (quem
     é sujeito passivo, os vários senhorios e a herança), 3.º (o encargo é do
     locador), 41.º e 44.º (quem paga e até quando), 60.º (a comunicação, com
     o n.º 4 da Lei n.º 56/2023) e a verba 2 da Tabela Geral (10 % da renda de
     um mês ou do aumento acordado);
   - a Portaria n.º 98-A/2015 (artigos 2.º a 5.º e 10.º: a declaração Modelo 2,
     onde se entrega, a liquidação), a Portaria n.º 106/2025/1 (a comunicação
     do inquilino, com efeitos desde 1 de agosto de 2025) e a Portaria
     n.º 110/2019 (a comunicação de 15 de fevereiro dos contratos com a taxa
     reduzida pela duração) no DR; o Código do IRS (artigos 41.º e 72.º) e o
     Regime Geral das Infrações Tributárias (artigos 28.º-A e 29.º, a
     notificação para regularizar e a dispensa da coima, na redação da Lei
     n.º 7/2021, em vigor desde 1 de janeiro de 2022, KAN-429; 30.º, 116.º e
     117.º);
   - o Decreto-Lei n.º 97/2026 (artigo 14.º, alínea a): desde 1 de setembro de
     2026, a isenção do selo dos contratos do Programa de Apoio ao
     Arrendamento lê-se como a dos contratos do RSAA; KAN-440, lido a
     2026-12-19);
   - a AT: a página do contrato de arrendamento urbano (os menus do Portal, o
     selo da renda mais alta e do aumento, o e-balcão), as perguntas
     frequentes «Arrendamento-Selo Contrato», as instruções da declaração
     Modelo 2 e as do Anexo F.
   A lei não fala da renovação no artigo 60.º: o guia diz o que a lei diz e
   manda confirmar com a AT. O verificador de guias proíbe «Modelo 2» nas
   perguntas frequentes, na resposta curta e nas chamadas à app (a regra das
   promessas da montra): aí o guia diz «a declaração do imposto do selo». O
   Martinho verifica o guia antes de promover, como os outros. Escrito por tu,
   como o resto da casa. */

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CIS = DR + 'legislacao-consolidada/lei/1999-34540175';
const P98A = DR + 'legislacao-consolidada/portaria/2015-71124567';
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const RGIT = DR + 'legislacao-consolidada/lei/2001-34474475';
const DL97 = DR + 'legislacao-consolidada/decreto-lei/2026-1124729375';
const AT = 'https://info.portaldasfinancas.gov.pt/pt/';
const AT_FAQ = AT + 'apoio_contribuinte/questoes_frequentes/pages/';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo).
   Recebe: doc — o endereço; titulo — «Artigo 60.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

export const GUIA = {
  slug: 'comunicar-o-contrato',
  h1: 'Comunicar o contrato de arrendamento às Finanças',
  descricao: 'Como e até quando comunicas o contrato de arrendamento às Finanças, o imposto do selo de 10 %, quem o ' +
    'paga, a alteração, a cessação e o inquilino.',
  nomeCurto: 'Comunicar o contrato',
  chapeu: 'Guia · Arrendamento',
  sub: 'O que se comunica e até quando, quanto é o imposto do selo e quem o paga, os passos no Portal das Finanças, o ' +
    'que muda com vários senhorios ou numa herança, e o que acontece quando o senhorio não comunica.',
  paraQuem: 'Senhorios de casas ou de outros espaços arrendados em Portugal, que comunicam o contrato à AT ({artigo ' +
    '60.º do Código do Imposto do Selo|cis60}). Não trata do arrendamento rural, que se comunica no serviço de ' +
    'finanças, com regras próprias ({perguntas frequentes da AT sobre o contrato e o Imposto do Selo, 5030|atfaqselo}).',
  publicado: '2026-12-03',
  revisto: '2026-12-03',
  intro: 'Cada contrato de arrendamento que começa, muda ou acaba comunica-se à AT, a Autoridade Tributária e ' +
    'Aduaneira, até ao fim do mês seguinte ({artigo 60.º, n.os 1 e 2, do Código do Imposto do Selo|cis60}). A ' +
    'comunicação faz-se na declaração Modelo 2 do Imposto do Selo. No início, e em cada aumento de renda acordado, ' +
    'paga-se também o imposto do selo, salvo num contrato isento. Aqui vês o que se comunica, quanto custa, como se faz no Portal das Finanças e o que ' +
    'acontece quando não se faz.',
  resposta: 'O senhorio comunica às Finanças (a Autoridade Tributária, AT) o início, as alterações e a cessação do contrato de arrendamento até ao fim do ' +
    'mês seguinte, numa declaração do imposto do selo, no Portal das Finanças ({artigo 60.º, n.os 1 e 2, do Código do ' +
    'Imposto do Selo|cis60}; {página do contrato de arrendamento da AT|atcontrato}). No início, paga de imposto do selo 10 % da renda ' +
    'de um mês, no mesmo prazo, salvo num contrato isento, como os do Regime Simplificado de Arrendamento Acessível ' +
    '(RSAA), que desde 1 de setembro de 2026 substitui o Programa de Apoio ao Arrendamento, e o imposto é dele, não do ' +
    'inquilino ({verba 2 da Tabela Geral do Código do Imposto do Selo|tgis2}; {artigo 41.º do Código do Imposto do ' +
    'Selo|cis41}; {artigo 7.º, n.º 1, alínea y)|cis7}; {Decreto-Lei n.º 97/2026, artigo 14.º, alínea a)|dl97a14}). ' +
    'Esse selo é um gasto que abate às rendas no ' +
    'Anexo F do IRS ({artigo 41.º, n.º 5, do Código do IRS|cirs41}).',
  perguntas: [
    { p: 'Como comunicar o contrato de arrendamento nas Finanças?',
      r: 'Entras no Portal das Finanças, vais a Arrendamento › Contratos › Comunicar Inicio e preenches a declaração do imposto do ' +
        'selo ({página do contrato de arrendamento da AT|atcontrato}). Quando a submetes, a AT liquida o imposto e emite ' +
        'o documento de cobrança, para pagares até ao fim do mês seguinte ao início do arrendamento ({perguntas ' +
        'frequentes da AT, 2870|atfaqselo}). Os passos e o que precisas à mão estão em {Como se comunica no Portal das ' +
        'Finanças|#no-portal}.' },
    { p: 'Qual é o prazo para comunicar o contrato de arrendamento?',
      r: 'Até ao fim do mês seguinte ao do início do arrendamento: um contrato que começa a 15 de janeiro de 2027 ' +
        'comunica-se até 28 de fevereiro de 2027 ({artigo 60.º, n.º 2, do Código do Imposto do Selo|cis60}). O mesmo ' +
        'prazo vale para as alterações e para a cessação, contado do mês em que acontecem, e para pagar o imposto do ' +
        'selo ({artigo 44.º, n.º 6|cis44}).' },
    { p: 'Quanto é o imposto do selo do contrato de arrendamento?',
      r: '10 % da renda de um mês: numa renda de 750 €, são 75 € ({verba 2 da Tabela Geral do Código do Imposto do Selo|tgis2}). ' +
        'Se o contrato prevê rendas diferentes ao longo do tempo, conta a mais alta, e num aumento de renda acordado com o ' +
        'inquilino pagas 10 % do aumento ({página do contrato de arrendamento da AT|atcontrato}). Não tens de comunicar a ' +
        'atualização anual pelo coeficiente da lei ({perguntas frequentes da AT, 5005|atfaqselo}).' },
    { p: 'Quem paga o imposto do selo do arrendamento?',
      r: 'O senhorio: pela lei, o imposto é um encargo dele, e é ele quem o paga ({artigo 3.º, n.º 3, alínea ' +
        'b), do Código do Imposto do Selo|cis3}; {artigo 41.º|cis41}). Com vários senhorios, há uma só liquidação, em ' +
        'nome de quem comunica, mas o encargo é de todos, na proporção de cada um ({página do contrato de arrendamento ' +
        'da AT|atcontrato}; {artigo 3.º, n.º 2|cis3}).' },
    { p: 'Qual é o prazo para comunicar a cessação do contrato de arrendamento?',
      r: 'Até ao fim do mês seguinte ao da cessação, no Portal das Finanças, em Comunicar Cessação ({artigo 60.º, n.º 2, ' +
        'do Código do Imposto do Selo|cis60}; {página do contrato de arrendamento da AT|atcontrato}). Também a cessação ' +
        'de um contrato anterior a 1 de abril de 2015 se comunica ({perguntas frequentes da AT, 1525 e 1526|atfaqselo}). ' +
        'Num contrato com a taxa de IRS reduzida pela duração, a data e o motivo comunicam-se ainda até 15 de fevereiro ' +
        'do ano seguinte ({Portaria n.º 110/2019, artigo 2.º|p110}).' },
    { p: 'O inquilino pode comunicar o contrato às Finanças?',
      r: 'Pode, desde 1 de agosto de 2025, se o senhorio não o fizer: a partir do dia seguinte ao fim do prazo do ' +
        'senhorio, o inquilino entrega no Portal das Finanças a sua própria comunicação, a CLS, com o contrato ' +
        'e os documentos que provam o que comunica ({Portaria n.º 106/2025/1, artigos 2.º e 3.º|p106}; {artigo 60.º, ' +
        'n.º 4, do Código do Imposto do Selo|cis60}). Para o inquilino é facultativa, e a obrigação continua a ser do ' +
        'senhorio.' },
    { p: 'O que acontece se não comunicar o contrato de arrendamento?',
      r: 'A falta da declaração, ou a entrega fora do prazo, é punível com coima de 150 € a 3 750 € ({artigo 116.º, ' +
        'n.º 1, do Regime Geral das Infrações Tributárias|rgit116}), o dobro se o senhorio é uma sociedade ({artigo ' +
        '26.º, n.º 4|rgit26}). Mas não há coima se, nos cinco anos anteriores, não tiveste nenhuma condenação por uma infração ' +
        'tributária nem uma coima dispensada ou paga com redução ({artigo 29.º, n.º 1, do mesmo regime|rgit29}), e, ' +
        'quando a AT sabe da falta, notifica-te para a regularizares em 30 dias ({artigo 28.º-A|rgit28a}). Sem esse ' +
        'benefício, se regularizares antes de um auto de notícia, de uma denúncia ou de uma inspeção, e ' +
        'pedires para pagar a coima, ela desce para 12,5 % do mínimo legal, e nunca menos de 25 € ({artigo 30.º, ' +
        'n.º 1|rgit30}; {artigo 26.º, n.º 3|rgit26}). E o inquilino pode comunicar o contrato ele ({artigo 60.º, n.º 4, do ' +
        'Código do Imposto do Selo|cis60}).' },
  ],
  partes: [
    { id: 'o-que-se-comunica', titulo: 'O que se comunica, e até quando', blocos: [
      { p: 'A lei manda o senhorio comunicar à AT os contratos de arrendamento e de subarrendamento, as promessas de ' +
        'arrendamento, e as alterações e a cessação de todos eles ({artigo 60.º, n.º 1, do Código do Imposto do ' +
        'Selo|cis60}). A comunicação faz-se na declaração Modelo 2 do Imposto do Selo, uma por cada contrato, alteração ' +
        'ou cessação ({Portaria n.º 98-A/2015, artigo 2.º, n.º 1|p98a2}), até ao fim do mês seguinte ao do facto ' +
        '({artigo 60.º, n.º 2|cis60}):' },
      { tabela: {
        colunas: ['O que aconteceu', 'Comunicas até', 'Imposto do selo'],
        linhas: [
          ['O contrato começou', 'O fim do mês seguinte ao do início', '10 % da renda de um mês'],
          ['Numa promessa de arrendamento, a casa foi entregue ao inquilino', 'O fim do mês seguinte ao da entrega',
            '10 % da renda de um mês'],
          ['O contrato mudou, por exemplo com um aumento de renda acordado', 'O fim do mês seguinte ao da alteração',
            '10 % do aumento de um mês, se a renda subiu'],
          ['O contrato acabou', 'O fim do mês seguinte ao da cessação', 'Nenhum'],
        ],
        legenda: 'Os prazos da comunicação à AT e o imposto do selo de cada caso.',
      } },
      { p: 'O prazo conta-se pelo mês, não pelos dias: um contrato que começa a 15 de janeiro de 2027 comunica-se até 28 ' +
        'de fevereiro de 2027, e um que começa a 31 de janeiro também. A data que conta é a do início do contrato, a que ' +
        'escreves na declaração ({instruções da declaração Modelo 2 da AT, campo 06|modelo2}).' },
      { grupo: 'O que não se comunica', blocos: [
        { info: [
          'A atualização anual da renda pelo coeficiente da lei: não é um aumento acordado, e a renda nova escreve-se no ' +
            'próprio recibo. Podes comunicá-la, se quiseres que os recibos já venham com o valor novo ({perguntas ' +
            'frequentes da AT sobre o contrato e o Imposto do Selo, 5005|atfaqselo}).',
          'O contrato de comodato, o empréstimo de uma casa sem pagar renda, que não está sujeito a esta comunicação ({perguntas frequentes da AT, ' +
            '5064|atfaqselo}).',
          'Um contrato que começou antes de 1 de abril de 2015, com o imposto do selo pago a tempo: não se regista de ' +
            'novo. Mas as alterações e a cessação dele comunicam-se, e registá-lo no Portal facilita os recibos de renda ' +
            'eletrónicos ({perguntas frequentes da AT, 1523 e 1525|atfaqselo}).',
        ] },
      ] },
      { grupo: 'A renovação', blocos: [
        { p: 'O {artigo 60.º|cis60} fala do início, das alterações e da cessação, e não da renovação, e nas páginas e nas respostas da AT ' +
          'que este guia cita não há uma regra da declaração Modelo 2 para ela. Se na renovação muda alguma coisa no contrato, como a renda, é uma ' +
          'alteração, e comunica-se até ao fim do mês seguinte ({perguntas frequentes da AT, 5069|atfaqselo}). Numa ' +
          'renovação sem mudanças, se tiveres dúvidas sobre o teu caso, confirma com a AT.' },
        { p: 'Há um caso em que a renovação se comunica sempre. Nos contratos de habitação permanente com a taxa de IRS ' +
          'reduzida pela duração, de 5 anos ou mais ({artigo 72.º, n.os 3 a 5, do Código do IRS|cirs72}), a redução ' +
          'depende de comunicares no Portal das Finanças, até 15 de fevereiro do ano seguinte, o contrato com o início e ' +
          'a duração, cada renovação e a sua duração, e a cessação com o motivo. Isto não substitui a declaração Modelo 2, ' +
          'que continua a ser pedida ({Portaria n.º 110/2019, artigo 2.º|p110}; {instruções do Anexo F da AT, quadro ' +
          '4.2|anexoF}).' },
      ] },
      { app: { titulo: 'Cada prazo com o dia certo', texto: 'No Rendorium, cada contrato novo tem o aviso da ' +
        'comunicação à AT com o dia-limite, o fim do mês seguinte ao início, até o marcares como declarado. Quando um ' +
        'contrato declarado acaba, a app avisa-te da cessação, com o mesmo prazo, e nos contratos com a taxa reduzida ' +
        'pela duração lembra-te do 15 de fevereiro. Quem comunica és tu, no Portal das Finanças.' } },
      { fonte: 'cis60', texto: 'Fonte principal: artigo 60.º do Código do Imposto do Selo, Diário da República.' },
    ] },

    { id: 'imposto-do-selo', titulo: 'O imposto do selo: quanto, quem paga e quando', blocos: [
      { p: 'O arrendamento paga imposto do selo à taxa de 10 %, «sobre a renda ou seu aumento convencional, ' +
        'correspondentes a um mês» ({verba 2 da Tabela Geral do Código do Imposto do Selo|tgis2}). Paga-se no início, sobre a ' +
        'renda de um mês, e outra vez em cada aumento de renda acordado, sobre o aumento de um mês. A atualização anual ' +
        'pelo coeficiente da lei não é um aumento acordado, e não tens de a comunicar ({perguntas frequentes da AT sobre o ' +
        'contrato e o Imposto do Selo, 5005|atfaqselo}).' },
      { grupo: 'Quanto pagas', blocos: [
        { info: [
          'Numa renda de 750 € por mês: 75 €.',
          'Num contrato com rendas diferentes ao longo do tempo, por exemplo 500 € no primeiro ano e 600 € depois: 10 % ' +
            'da renda mais alta, 60 €, mesmo que só valha mais tarde ({página do contrato de arrendamento da ' +
            'AT|atcontrato}).',
          'Num aumento acordado de 750 € para 800 €: 10 % do aumento, 5 € ({página do contrato de arrendamento da ' +
            'AT|atcontrato}).',
          'Numa renda anual: 10 % da renda de um mês, a do ano a dividir por 12 ({instruções da declaração Modelo 2 da ' +
            'AT, campo 29|modelo2}).',
          'Num arrendamento por menos de um mês, sem renovação, como umas férias: 10 % da renda do período todo ' +
            '({verba 2 da Tabela Geral do Código do Imposto do Selo|tgis2}).',
          'Num contrato de habitação do Regime Simplificado de Arrendamento Acessível (RSAA), que desde 1 de setembro ' +
            'de 2026 substitui o Programa de Apoio ao Arrendamento, ou de um programa público de habitação das Regiões ' +
            'Autónomas: nada, porque está isento. A lei isenta os contratos do programa e manda ler essa referência como ' +
            'feita ao RSAA ({artigo 7.º, n.º 1, alínea y), e artigo 8.º do Código do Imposto do Selo|cis7}; {Decreto-Lei ' +
            'n.º 97/2026, artigo 14.º, alínea a)|dl97a14}). Comunica-lo na mesma, e indicas a isenção na própria ' +
            'declaração. O guia «{Renda moderada e RSAA|/guias/renda-moderada-e-rsaa}» explica o RSAA.',
        ] },
      ] },
      { grupo: 'Quem paga', blocos: [
        { p: 'O senhorio. Pela lei, o imposto é um encargo dele, e é ele quem o paga ({artigo 3.º, n.º 3, alínea b), do Código ' +
          'do Imposto do Selo|cis3}; {artigo 41.º|cis41}). Num subarrendamento, é o inquilino que ' +
          'subarrenda.' },
        { p: 'Com vários senhorios, a comunicação dá uma só liquidação e um só documento de cobrança, em nome de quem ' +
          'comunica, mas o encargo é de todos ({página do contrato de arrendamento da AT|atcontrato}), repartido na ' +
          'proporção de cada um ({artigo 3.º, n.º 2, do Código do Imposto do Selo|cis3}).' },
      ] },
      { grupo: 'Quando e como se paga', blocos: [
        { p: 'Quando submetes a declaração, a AT liquida o imposto e emite o documento de cobrança ({Portaria ' +
          'n.º 98-A/2015, artigo 4.º|p98a4}). Pagas até ao fim do mês seguinte ao início do arrendamento, ou ao da ' +
          'alteração, o mesmo prazo da comunicação ({artigo 44.º, n.º 6, do Código do Imposto do Selo|cis44}; ' +
          '{perguntas frequentes da AT, 2870|atfaqselo}).' },
      ] },
      { grupo: 'No IRS', blocos: [
        { p: 'O imposto do selo do contrato é um gasto que abates às rendas no Anexo F do IRS, na coluna do imposto do ' +
          'selo ({instruções do Anexo F da AT|anexoF}). Conta no ano em que o pagaste, desde que o imóvel tenha dado ' +
          'rendas tributadas nesse ano ({artigo 41.º, n.º 5, do Código do IRS|cirs41}). O guia «{IRS das rendas|/guias/declarar-rendas}» explica ' +
          'os outros gastos que podes deduzir.' },
      ] },
      { app: { titulo: 'O selo no resumo do Anexo F', texto: 'Na página do IRS, o Rendorium avisa-te dos contratos ' +
        'declarados que começaram no ano, com o selo a pagar nesse ano, e que ainda não o têm nos gastos. O toque abre a despesa já ' +
        'preenchida, e o selo entra no resumo do Anexo F do ano. Quem o paga és tu, com o documento de cobrança da AT.' } },
      { fonte: 'tgis2', texto: 'Fonte principal: verba 2 da Tabela Geral do Código do Imposto do Selo, Diário da República.' },
    ] },

    { id: 'no-portal', titulo: 'Como se comunica no Portal das Finanças', blocos: [
      { grupo: 'Antes de começar', blocos: [
        { p: 'A declaração Modelo 2 entrega-se pela internet, no Portal das Finanças, com a tua senha ({Portaria ' +
          'n.º 98-A/2015, artigo 3.º, n.º 1|p98a3}; {perguntas frequentes da AT sobre o contrato e o Imposto do Selo, ' +
          '1524|atfaqselo}). Tem à mão ({instruções da declaração Modelo 2 da AT|modelo2}):' },
        { info: [
          'O artigo matricial do imóvel e, se for o caso, a fração. Se arrendas só uma parte, como um quarto, ' +
            'descreve-la.',
          'O NIF e a quota de cada senhorio, que somadas dão 1, e o regime de bens, se a casa é bem comum do casal.',
          'O NIF e o nome de cada inquilino.',
          'A data de início e, num contrato com prazo, a data do fim e se é renovável.',
          'A renda mensal, a renda mais alta que o contrato preveja, e as despesas do senhorio que o inquilino paga com ' +
            'a renda, como o condomínio.',
          'A finalidade: habitação permanente, habitação não permanente, como uma casa de férias, ou não habitacional.',
        ] },
      ] },
      { grupo: 'Os passos', blocos: [
        { p: 'Segundo a AT ({página do contrato de arrendamento da AT|atcontrato}; {perguntas frequentes da AT, ' +
          '2870|atfaqselo}):' },
        { info: [
          'Entras no {Portal das Finanças|ptentrada} e vais a Arrendamento › Contratos › Comunicar Inicio (é assim que o Portal o ' +
            'escreve), ou escreves «comunicar contrato» na pesquisa do Portal.',
          'Preenches a declaração com os dados do contrato e submetes.',
          'No momento da submissão, a AT liquida o imposto do selo e emite o documento de cobrança.',
          'Pagas até ao fim do mês seguinte ao do início do arrendamento.',
        ] },
        { p: 'A declaração conta como entregue no dia em que é validada e submetida ({Portaria n.º 98-A/2015, artigo ' +
          '10.º, n.º 2|p98a10}). O contrato fica com um número, que o Anexo F do IRS te pede ({instruções do Anexo F ' +
          'da AT|anexoF}), e o registo do contrato facilita a emissão dos recibos de renda eletrónicos ({perguntas ' +
          'frequentes da AT, 1525|atfaqselo}). O guia «{Recibos de renda|/guias/recibos-de-renda}» explica como se passam.' },
      ] },
      { grupo: 'Uma alteração ou a cessação', blocos: [
        { p: 'Uma alteração comunica-se no {Portal das Finanças|ptentrada}, em Arrendamento › Contratos › Comunicar Alteração, ' +
          'e a cessação em Arrendamento › Contratos › Comunicar Cessação ({página do contrato de arrendamento da AT|atcontrato}). Numa renda nova acordada, escolhes o ' +
          'contrato e indicas a data a partir da qual vale a renda nova e o valor; na cessação, a data em que o contrato ' +
          'terminou ({perguntas frequentes da AT, 5069 e 5068|atfaqselo}).' },
        { p: 'Mudar o senhorio, o inquilino, o imóvel ou o tipo de contrato não se faz no Portal: entregas a declaração ' +
          'Modelo 2 no e-balcão, em IMT/IS/IUC › I.Selo › Arrendamento-Selo Contrato, ou num serviço de finanças ' +
          '({página do contrato de arrendamento da AT|atcontrato}). É o caso de quem compra uma casa já arrendada, ou ' +
          'de um inquilino que morreu ({perguntas frequentes da AT, 5028 e 5029|atfaqselo}).' },
        { p: 'Um contrato registado por engano anula-se no {Portal das Finanças|ptentrada}, em Arrendamento › Contratos › ' +
          'Consultar Contratos, se ainda não tiver recibos ' +
          'emitidos; se tiver, anulas primeiro os recibos ({perguntas frequentes da AT, 5070|atfaqselo}).' },
      ] },
      { grupo: 'Num serviço de finanças', blocos: [
        { p: 'Em vez do Portal, podes entregar a declaração num serviço de finanças se estás num destes casos ({Portaria ' +
          'n.º 98-A/2015, artigo 3.º, n.º 2|p98a3}, e {artigo 5.º, n.os 2 e 3|p98a5}; {perguntas frequentes da AT, ' +
          '2959|atfaqselo}):' },
        { info: [
          'Tinhas 65 anos ou mais a 31 de dezembro do ano anterior.',
          'Não tens caixa postal eletrónica, nem a lei te obriga a tê-la, e, no ano anterior, recebeste em rendas até duas vezes ' +
            'o IAS, o indexante dos apoios sociais; ou não recebeste rendas nesse ano e contas não passar esse valor.',
        ] },
      ] },
      { fonte: 'atcontrato', texto: 'Fonte principal: página da AT sobre o contrato de arrendamento urbano.' },
    ] },

    { id: 'varios-senhorios', titulo: 'Vários senhorios, casais e heranças', blocos: [
      { p: 'Com mais de um senhorio, a declaração entregue por um deles, com a identificação dos outros, dispensa a dos ' +
        'outros ({Portaria n.º 98-A/2015, artigo 2.º, n.º 2|p98a2}), e cada um entra com a sua quota ({instruções da ' +
        'declaração Modelo 2 da AT, campo 24|modelo2}). Quem tem de pagar o imposto às Finanças, o «sujeito ' +
        'passivo», é quem entrega a declaração, mas qualquer dos senhorios pode ter de responder se a declaração faltar ({artigo 2.º, n.º 6, alínea ' +
        'a), do Código do Imposto do Selo|cis2}).' },
      { p: 'Depois, só quem entregou a declaração pode comunicar no Portal as alterações e a cessação. Se ele não puder, ' +
        'qualquer dos senhorios o faz, de preferência pelo e-balcão ({perguntas frequentes da AT sobre o contrato e o ' +
        'Imposto do Selo, 5087 e 5088|atfaqselo}).' },
      { grupo: 'Um casal', blocos: [
        { p: 'Numa casa que é bem comum do casal, a declaração entrega-a o cônjuge que consta da caderneta predial, com o ' +
          'NIF do outro ({perguntas frequentes da AT, 1530|atfaqselo}). Numa casa que os dois compraram antes de casar, ' +
          'ou num casamento com separação de bens, os dois são senhorios, cada um com a sua quota ({perguntas frequentes ' +
          'da AT, 1528 e 1529|atfaqselo}).' },
      ] },
      { grupo: 'Um comproprietário que arrenda só a sua parte', blocos: [
        { p: 'Se só um dos comproprietários dá de arrendamento uma parte do prédio, como o rés-do-chão de uma moradia, só ' +
          'ele aparece na declaração, com a quota 1/1, e descreve a parte arrendada ({perguntas frequentes da AT, ' +
          '2897|atfaqselo}).' },
      ] },
      { grupo: 'Uma herança indivisa', blocos: [
        { p: 'Enquanto não há partilhas, o senhorio é a herança, representada pelo cabeça de casal, que comunica o ' +
          'contrato e paga o imposto ({artigo 2.º, n.º 6, alínea b), do Código do Imposto do Selo|cis2}; {perguntas ' +
          'frequentes da AT, 2869|atfaqselo}). Na declaração, o senhorio é o NIF da herança, e os herdeiros não aparecem ' +
          'como senhorios. O cabeça de casal precisa de uma senha do Portal para o NIF da herança ou, se tiver 65 anos ou ' +
          'mais, pode ir a um serviço de finanças ({perguntas frequentes da AT, 5063|atfaqselo}).' },
        { p: 'Se o contrato estava em nome de quem morreu, comunica-se a mudança de senhorio, que não se faz no Portal: ' +
          'pede-se de preferência pelo e-balcão ({perguntas frequentes da AT, 5089|atfaqselo}).' },
      ] },
      { fonte: 'atfaqselo', texto: 'Fonte principal: perguntas frequentes da AT sobre o contrato e o Imposto do Selo.' },
    ] },

    { id: 'se-nao-comunicar', titulo: 'Se o senhorio não comunica: o inquilino e as coimas', blocos: [
      { grupo: 'O inquilino pode comunicar', blocos: [
        { p: 'Se o senhorio não comunica, a lei deixa o inquilino fazê-lo, numa declaração própria, desde 7 de outubro ' +
          'de 2023 ({artigo 60.º, n.º 4, do Código do Imposto do Selo|cis60}). Essa declaração existe desde 1 de agosto ' +
          'de 2025: é a CLS, a comunicação do inquilino ou do subarrendatário, aprovada pela {Portaria ' +
          'n.º 106/2025/1|p106}:' },
        { info: [
          'É facultativa para o inquilino, e só se entrega a partir do dia seguinte ao fim do prazo do senhorio ' +
            '({artigo 2.º, n.º 1, da portaria|p106}).',
          'Serve para o início, as alterações e a cessação, uma por cada contrato ou mudança ({artigo 2.º, n.os 1 e ' +
            '5|p106}).',
          'Entrega-se só pelo Portal das Finanças, com o motivo, o contrato e os documentos que provam o que se ' +
            'comunica ({artigo 2.º, n.os 2 e 3|p106}).',
        ] },
        { p: 'Serve para a AT cruzar a informação com a declaração do senhorio ({Portaria n.º 106/2025/1, ' +
          'preâmbulo|p106}). Não muda de quem é a obrigação: comunicar o contrato e pagar o imposto do selo continuam a ' +
          'ser do senhorio ({artigo 60.º, n.º 1, do Código do Imposto do Selo|cis60}; {artigo 41.º|cis41}).' },
      ] },
      { grupo: 'As coimas', blocos: [
        { p: 'A falta de uma declaração que a lei pede, ou a entrega fora do prazo, é punível com coima de 150 € a ' +
          '3 750 € ({artigo 116.º, n.º 1, do Regime Geral das Infrações Tributárias|rgit116}), o dobro se o senhorio é ' +
          'uma sociedade ({artigo 26.º, n.º 4|rgit26}). O mesmo valor tem a falta ' +
          'ou o atraso das comunicações que a lei pede ({artigo 117.º, n.º 1|rgit117}).' },
        { p: 'Mas a coima não se aplica se, nos cinco anos anteriores, não tiveste nenhuma condenação, por decisão definitiva, por ' +
          'uma infração tributária, nem uma coima dispensada ou paga com redução ({artigo 29.º, n.º 1, do Regime ' +
          'Geral das Infrações Tributárias|rgit29}). É assim desde 1 de janeiro de 2022 ({Lei n.º 7/2021, artigo 17.º, ' +
          'n.º 5|lei7}). Esta dispensa também conta para os cinco anos seguintes: numa segunda falta dentro desse ' +
          'tempo, já não a tens ({artigo 29.º, n.º 1, alínea b)|rgit29}).' },
        { p: 'Quando a AT sabe da falta, notifica-te para a regularizares em 30 dias, e diz-te na mesma notificação que ' +
          'podes pedir a coima reduzida ({artigo 28.º-A do Regime Geral das Infrações Tributárias|rgit28a}). Regulariza ' +
          'dentro desse prazo.' },
        { p: 'Sem esse benefício, se regularizares por tua iniciativa, antes de um auto de notícia, de uma denúncia ou de uma inspeção, e ' +
          'pedires para pagar a coima, ela desce para 12,5 % do mínimo legal, com um mínimo de 25 €. Pagas nos 30 dias ' +
          'depois de a AT te notificar a coima reduzida, com a falta regularizada no mesmo prazo ({artigo 30.º, n.os 1 e ' +
          '3, do Regime Geral das Infrações Tributárias|rgit30}; {artigo 26.º, n.º 3|rgit26}).' },
        { nota: 'Comunicar tarde não apaga o imposto', texto: 'Mesmo fora do prazo, a declaração continua a liquidar o ' +
          'imposto do selo, que pagas com o documento de cobrança ({Portaria n.º 98-A/2015, artigo 4.º|p98a4}). Se ' +
          'o atraso é de muito tempo, ou de vários contratos, fala com a AT ou com um contabilista antes de ' +
          'regularizar.' },
      ] },
      { fonte: 'p106', texto: 'Fonte principal: Portaria n.º 106/2025/1, Diário da República.' },
    ] },

    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este guia é', paragrafos: [
    'Este guia diz o que a lei e a AT dizem a 3 de dezembro de 2026, com a fonte de cada regra. Não é aconselhamento: ' +
      'não conhece o teu contrato. Num caso de fronteira, como uma herança, um contrato antigo ou uma comunicação ' +
      'atrasada, confirma com a AT, com um contabilista, com um advogado ou com um solicitador.',
    'O Rendorium não comunica contratos, não paga impostos por ti e não fala com a AT: a declaração e o imposto do selo ' +
      'são teus, no Portal das Finanças. A app regista o contrato, lembra-te do prazo do início e do da cessação e junta ' +
      'o selo ao resumo do Anexo F.',
  ] },
  fecho: { titulo: 'Cada contrato com os prazos à vista', texto: 'Cria conta no Rendorium e regista os teus ' +
    'contratos: a app gera o contrato em PDF a partir dos dados que preenches, avisa-te do prazo para comunicares o ' +
    'início e a cessação de cada contrato às Finanças, e do 15 de fevereiro dos contratos com a taxa reduzida, e, no ' +
    'fim do ano, junta o imposto do selo ao resumo do Anexo F. É grátis.' },
  fontes: [
    { id: 'cis60', nome: 'Diário da República, Código do Imposto do Selo, artigo 60.º, versão consolidada', url: noArtigo(CIS, 'Artigo 60.º', 'Contratos de arrendamento') },
    { id: 'cis2', nome: 'Diário da República, Código do Imposto do Selo, artigo 2.º, versão consolidada', url: noArtigo(CIS, 'Artigo 2.º', 'Incidência subjectiva') },
    { id: 'cis3', nome: 'Diário da República, Código do Imposto do Selo, artigo 3.º, versão consolidada', url: noArtigo(CIS, 'Artigo 3.º', 'Encargo do imposto') },
    { id: 'cis41', nome: 'Diário da República, Código do Imposto do Selo, artigo 41.º, versão consolidada', url: noArtigo(CIS, 'Artigo 41.º', 'Dever de pagamento') },
    { id: 'cis44', nome: 'Diário da República, Código do Imposto do Selo, artigo 44.º, versão consolidada', url: noArtigo(CIS, 'Artigo 44.º', 'Prazo e local de pagamento') },
    { id: 'cis7', nome: 'Diário da República, Código do Imposto do Selo, artigos 7.º e 8.º: as isenções e como se indicam, versão consolidada', url: noArtigo(CIS, 'Artigo 7.º', 'Outras isenções') },
    { id: 'dl97a14', nome: 'Diário da República, Decreto-Lei n.º 97/2026, de 20 de maio, artigo 14.º: as referências ao Programa de Apoio ao Arrendamento leem-se como feitas ao RSAA, versão consolidada', url: noArtigo(DL97, 'Artigo 14.º', 'Referências legais') },
    { id: 'tgis2', nome: 'Diário da República, Código do Imposto do Selo, Tabela Geral, verba 2, versão consolidada', url: CIS + '#:~:text=' + noFragmento('Arrendamento e subarrendamento, incluindo as alterações que envolvam aumento de renda') },
    { id: 'p98a2', nome: 'Diário da República, Portaria n.º 98-A/2015, de 31 de março, artigo 2.º, versão consolidada', url: noArtigo(P98A, 'Artigo 2.º', 'Formalidades da Comunicação') },
    { id: 'p98a3', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 3.º, versão consolidada', url: noArtigo(P98A, 'Artigo 3.º', 'Entrega da declaração Modelo 2') },
    { id: 'p98a4', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 4.º, versão consolidada', url: noArtigo(P98A, 'Artigo 4.º', 'Liquidação e pagamento do Imposto de Selo') },
    { id: 'p98a5', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 5.º, versão consolidada', url: noArtigo(P98A, 'Artigo 5.º', 'Âmbito de aplicação') },
    { id: 'p98a10', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 10.º, versão consolidada', url: noArtigo(P98A, 'Artigo 10.º', 'Cumprimento das obrigações por transmissão eletrónica de dados') },
    { id: 'p106', nome: 'Diário da República, Portaria n.º 106/2025/1, de 13 de março: a comunicação do contrato pelo inquilino', url: DR + 'detalhe/portaria/106-2025-910702650' },
    { id: 'p110', nome: 'Diário da República, Portaria n.º 110/2019, de 12 de abril: a comunicação dos contratos com a taxa reduzida pela duração', url: DR + 'detalhe/portaria/110-2019-122086336' },
    { id: 'cirs41', nome: 'Diário da República, Código do IRS, artigo 41.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 41.º', 'Deduções') },
    { id: 'cirs72', nome: 'Diário da República, Código do IRS, artigo 72.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 72.º', 'Taxas especiais') },
    { id: 'rgit116', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 116.º, versão consolidada', url: noArtigo(RGIT, 'Artigo 116.º', 'Falta ou atraso de declarações') },
    { id: 'rgit117', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 117.º, versão consolidada', url: noArtigo(RGIT, 'Artigo 117', 'Falta ou atraso na apresentação ou exibição de documentos ou de declarações e de comunicações') },
    { id: 'rgit28a', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 28.º-A: a notificação para regularizar, versão consolidada', url: noArtigo(RGIT, 'Artigo 28.º-A', 'Notificação para regularização') },
    { id: 'rgit29', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 29.º: a dispensa das coimas, versão consolidada', url: noArtigo(RGIT, 'Artigo 29.º', 'Dispensa das coimas') },
    { id: 'lei7', nome: 'Diário da República, Lei n.º 7/2021, de 26 de fevereiro: a dispensa das coimas do RGIT, em vigor desde 1 de janeiro de 2022 (artigo 17.º, n.º 5)', url: DR + 'detalhe/lei/7-2021-158368130' },
    { id: 'rgit30', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 30.º, versão consolidada', url: noArtigo(RGIT, 'Artigo 30.º', 'Direito à redução das coimas') },
    { id: 'rgit26', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 26.º, versão consolidada', url: noArtigo(RGIT, 'Artigo 26.º', 'Montante das coimas') },
    { id: 'atcontrato', nome: 'AT, Apoio ao contribuinte: o contrato de arrendamento urbano, a comunicação, o imposto do selo e as alterações', url: AT + 'apoio_ao_contribuinte/Cidadaos/Casa_e_propriedades/Arrendamento/Contrato%20urbano/Paginas/default.aspx' },
    { id: 'atfaqselo', nome: 'AT, perguntas frequentes: arrendamento, Imposto do Selo, contrato', url: AT_FAQ + 'faqs-00015.aspx' },
    { id: 'modelo2', nome: 'AT, instruções de preenchimento da declaração Modelo 2 do Imposto do Selo', url: AT + 'apoio_contribuinte/modelos_formularios/imposto_selo/Documents/Modelo_2_IS_Instrucoes.pdf' },
    { id: 'ptentrada', nome: 'Portal das Finanças, a entrada («Iniciar Sessão»), que abre a tua área pessoal', url: 'https://sitfiscal.portaldasfinancas.gov.pt/geral/dashboard' },
    { id: 'anexoF', nome: 'AT, Anexo F da declaração Modelo 3 e instruções de preenchimento, modelo em vigor desde janeiro de 2025', url: AT + 'apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_anexo_F.pdf' },
  ],
  calculadora: null,
};
