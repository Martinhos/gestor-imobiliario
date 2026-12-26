/* O guia «IMI e AIMI para senhorios», em público (/guias/imi-e-aimi, KAN-204).
   ---------------------------------------
   Um senhorio que pesquisa «imi quando se paga», «imi isenção», «aimi o que
   é», «aimi a partir de que valor» ou «aimi quando se paga» chega aqui. O
   Portal das Finanças e a imprensa respondem à pergunta em geral; o guia
   responde do lado de quem arrenda: 1. o IMI, quem o paga, quanto e quando
   (as prestações), 2. o que muda na taxa com a casa arrendada ou vazia (a
   redução dos arrendados, o triplo dos devolutos, as zonas de pressão
   urbanística), 3. as isenções que tocam a uma casa arrendada (e a da
   habitação própria, que acaba quando a casa passa a ser arrendada), 4. o
   AIMI, a partir de que valor, as taxas, os casais e as heranças, quando se
   paga, 5. o que cada um faz no IRS das rendas (o IMI nos gastos do Anexo F,
   o AIMI no quadro 9) — e as fontes oficiais no fim. É informação, não uma
   função da app: o Rendorium não paga impostos, não fala com a AT e não pede
   isenções. As chamadas à app dizem só o que a produção faz (o IMI da ficha
   do imóvel nas prestações da nota de cada dono, em planeados.js:imiPlanoDaCasa
   e syncPropRecs, com a frase de imovel.js:imvFraseImi; o IMI na coluna dele
   do resumo do Anexo F, dados.js:IRS_COLUNAS e irs-papeis.js:irsColunaDe; o
   cartão do quadro 9 em fisco-quadros.js:fiscoAimiCard, com a parte que
   abate estimada em fisco-titulares.js:fiscoAimi). Sem carta: o IMI e o AIMI
   são com a AT, não com o inquilino.

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-07 (scope
   kanban-12-07, folha 1.8; as citações à letra em
   .unlazy/kanban-12-07/folha-1.8/pesquisa.md):
   - o Código do IMI no DR, versão consolidada: artigos 8.º (quem paga, a 31
     de dezembro), 13.º (a declaração quando acaba uma isenção), 112.º (as
     taxas, a redução dos arrendados, o triplo dos devolutos, as zonas de
     pressão urbanística), 112.º-B (os devolutos nessas zonas), 113.º (a
     liquidação de fevereiro a abril; nada abaixo de 10 €), 119.º (o
     documento de cobrança), 120.º (as prestações), 121.º (os juros de mora)
     e 135.º-A a 135.º-I, 135.º-L e 135.º-M (o AIMI);
   - o Estatuto dos Benefícios Fiscais no DR: artigos 45.º (reabilitação),
     45.º-A (o Programa de Apoio ao Arrendamento, que a lei lê como o RSAA
     desde 1 de setembro de 2026), 46.º (a casa nova para arrendar e a
     habitação própria) e 46.º-A (os contratos anteriores ao RAU); o
     Decreto-Lei n.º 159/2006 (o que é um prédio devoluto);
   - o Decreto-Lei n.º 97/2026 no DR: artigos 14.º, alínea a) (as referências
     ao programa leem-se como feitas ao RSAA), 15.º, n.º 2 (os contratos que
     já estavam no programa mantêm os efeitos fiscais), 17.º (revoga o
     Decreto-Lei n.º 68/2019, que criou o programa) e 18.º, n.º 1 (desde 1 de
     setembro de 2026; KAN-444, lido a 2026-12-19);
   - o Código do IRS: artigos 41.º (o IMI é gasto, o AIMI não), 60.º (a
     declaração entrega-se de abril a junho do ano seguinte; o AIMI vai na
     declaração do ano em que foi liquidado, como diz o quadro 9 do modelo,
     que na regra é o ano a que respeita, KAN-427 e a correção do
     verificador) e 78.º (o AIMI abate à coleta);
   - a AT: a página «Imposto anual - IMI e AIMI», as perguntas frequentes
     das notas de cobrança do IMI e o Anexo F com as instruções (os gastos e o
     quadro 9).
   O exemplo das instruções do quadro 9 é anterior à taxa de 1,5 % do AIMI
   (2019): o guia não o repete e faz as contas pela lei e pela página da AT.
   O Martinho verifica o guia antes de promover, como os outros. Escrito por
   tu, como o resto da casa. */

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CIMI = DR + 'legislacao-consolidada/decreto-lei/2003-34499575';
const EBF = DR + 'legislacao-consolidada/decreto-lei/1989-34554075';
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const NRAU = DR + 'legislacao-consolidada/lei/2006-34578375';
const DL159 = DR + 'legislacao-consolidada/decreto-lei/2006-122349239';
const DL97 = DR + 'legislacao-consolidada/decreto-lei/2026-1124729375';
const DL68 = DR + 'legislacao-consolidada/decreto-lei/2019-150114015';
const AT = 'https://info.portaldasfinancas.gov.pt/pt/';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo).
   Recebe: doc — o endereço; titulo — «Artigo 120.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

export const GUIA = {
  slug: 'imi-e-aimi',
  h1: 'IMI e AIMI para senhorios: quando pagas e o que abates',
  descricao: 'Quem paga o IMI e quando, as prestações, as isenções de uma casa arrendada, o AIMI acima de 600 000 € ' +
    'e o que abates de cada um no IRS das rendas.',
  nomeCurto: 'IMI e AIMI',
  chapeu: 'Guia · Impostos do senhorio',
  sub: 'Quem paga o IMI, quanto e em que meses, o que muda numa casa arrendada ou vazia, as isenções que te podem ' +
    'tocar, o adicional ao IMI (AIMI) a partir de que valor, e o que cada um faz no IRS das rendas.',
  paraQuem: 'Senhorios, pessoas singulares, com casas ou outros prédios urbanos em Portugal, que pagam o IMI e, ' +
    'acima de 600 000 € em valor patrimonial, o AIMI ({artigo 135.º-C do Código do IMI|cimi135c}). Não trata das ' +
    'empresas nem do alojamento local.',
  publicado: '2026-12-07',
  revisto: '2026-12-19',
  intro: 'O IMI, o Imposto Municipal sobre Imóveis, paga-se todos os anos sobre o valor patrimonial tributário de cada ' +
    'prédio, o VPT, e é receita do município onde o prédio fica ({página do IMI e do ' +
    'AIMI da Autoridade Tributária (AT)|atimi}). O AIMI, o adicional ao IMI, é outro imposto, sobre a soma dos teus prédios, e só começa ' +
    'acima de 600 000 €, salvo nas casas devolutas. Arrendar uma casa, só por si, não te livra de nenhum dos dois, mas muda a taxa, as isenções e o que ' +
    'abates no IRS das rendas. Aqui vês tudo isso pela ordem do ano.',
  resposta: 'O IMI é de quem é dono do prédio a 31 de dezembro e paga-se no ano seguinte: numa prestação em maio até ' +
    '100 €, em maio e novembro até 500 €, e em maio, agosto e novembro acima disso ({artigo 8.º do Código do ' +
    'IMI|cimi8}; {artigo 120.º|cimi120}). O AIMI soma o valor patrimonial tributário (VPT) das casas e dos terrenos para construção que tens a 1 de ' +
    'janeiro, desconta 600 000 € (1 200 000 € a um casal que opte pela tributação conjunta; sem desconto nos prédios devolutos há mais de um ano ou em ruínas) e paga-se em setembro, ' +
    'a 0,7 % e mais acima dos 1 000 000 € ({artigos 135.º-C, 135.º-F e 135.º-H|cimi135c}). Nas rendas, o IMI pago ' +
    'no ano é um gasto do Anexo F, e o AIMI não é gasto, mas abate-se ao imposto, no quadro 9 ({artigo 41.º do ' +
    'Código do IRS|cirs41}; {artigo 135.º-I do Código do IMI|cimi135i}).',
  perguntas: [
    { p: 'O que é o AIMI?',
      r: 'É o Adicional ao Imposto Municipal sobre Imóveis: um imposto anual sobre a soma do valor patrimonial ' +
        'tributário dos prédios urbanos que tens a 1 de janeiro, só nas casas e nos terrenos para construção; as ' +
        'lojas, os escritórios e as indústrias ficam de fora ({artigo 135.º-B do Código do IMI|cimi135b}; {página do ' +
        'IMI e do AIMI da AT|atimi}). Paga-se à parte do IMI, e só a partir de certo valor (vê {O AIMI|#o-aimi}).' },
    { p: 'O AIMI é a partir de que valor?',
      r: 'Para uma pessoa singular ou uma herança indivisa, desconta-se 600 000 € à soma dos VPT: só paga quem passa ' +
        'disso ({artigo 135.º-C, n.º 2, do Código do IMI|cimi135c}). O desconto não vale para os prédios devolutos há mais de um ano, em ruínas ou parcialmente devolutos: ' +
        'esses pagam AIMI sobre o VPT deles, seja qual for a soma ({artigo 135.º-C, n.º 4|cimi135c}). Um casal que opte pela ' +
        'tributação conjunta soma os ' +
        'prédios dos dois e desconta 1 200 000 € ({artigo 135.º-D, n.º 1|cimi135d}). Numa pessoa singular, a taxa é ' +
        '0,7 %, 1 % na parte acima de 1 000 000 € e 1,5 % acima de 2 000 000 € ({artigo 135.º-F|cimi135f}).' },
    { p: 'Quando se paga o AIMI?',
      r: 'Em setembro do ano a que respeita. A AT liquida-o em junho, com os prédios e os donos que estão nas ' +
        'matrizes a 1 de janeiro, e envia o documento de cobrança até ao fim de agosto ({artigo 135.º-G, n.os 1 e 4, do ' +
        'Código do IMI|cimi135g}; {artigo 135.º-H, n.os 1 e 3|cimi135h}). Abaixo de 10 € não se cobra ({artigo ' +
        '135.º-L|cimi135l}).' },
    { p: 'Quando se paga o IMI?',
      r: [
        { p: 'No ano seguinte ao que respeita, conforme o valor ({artigo 120.º, n.º 1, do Código do IMI|cimi120}):' },
        { info: [
          'Até 100 €: tudo em maio.',
          'Mais de 100 € e até 500 €: em maio e em novembro.',
          'Mais de 500 €: em maio, em agosto e em novembro.',
        ] },
        { p: 'Acima de 100 €, a AT deixa pagar tudo em maio ({perguntas frequentes da AT sobre as notas de cobrança ' +
          'do IMI|atfaqimi}). Uma prestação que fique por pagar faz vencer logo as outras ({artigo 120.º, ' +
          'n.º 4|cimi120}).' },
      ] },
    { p: 'Uma casa arrendada tem isenção de IMI?',
      r: [
        { p: 'A isenção da habitação própria e permanente é para a casa onde vives, não para a que arrendas ({artigo ' +
          '46.º, n.º 1, do Estatuto dos Benefícios Fiscais|ebf46}). Uma casa arrendada pode estar isenta nestes ' +
          'casos:' },
        { info: [
          'Casa nova, na primeira transmissão, arrendada para habitação permanente, com VPT até 125 000 €: três anos, a ' +
            'pedido ({artigo 46.º, n.os 3 e 5|ebf46}).',
          'Prédio reabilitado nas condições da lei: três anos, mais cinco a pedido se estiver arrendado para ' +
            'habitação permanente e o município o aprovar ({artigo 45.º|ebf45}).',
          'Casa comprada, reabilitada ou construída para o Regime Simplificado de Arrendamento Acessível, o RSAA, que ' +
            'desde 1 de setembro de 2026 substitui o Programa de Apoio ao Arrendamento: três anos a contar da compra, ' +
            'mais cinco a pedido. Uma casa que já tinhas, sem a reabilitar para o RSAA, não fica isenta ({artigo 45.º-A, ' +
            'n.º 2|ebf45a}; {Decreto-Lei n.º 97/2026, artigo 14.º, alínea a)|dl97a14}).',
          'Contrato para habitação anterior ao RAU, o regime do arrendamento urbano de 1990, que não passou para o NRAU por causa dos rendimentos, da ' +
            'idade ou da deficiência do inquilino: enquanto o contrato durar ({artigo 46.º-A|ebf46a}).',
        ] },
        { p: 'As condições de cada uma estão em {As isenções que podem tocar a uma casa arrendada|#isencoes}.' },
      ] },
    { p: 'O IMI abate às rendas no IRS?',
      r: 'Sim. O IMI que pagaste no ano é um gasto que abates às rendas desse prédio no Anexo F, na coluna do IMI, desde ' +
        'que o prédio tenha dado rendas tributadas nesse ano ({artigo 41.º, n.º 5, do Código do IRS|cirs41}; ' +
        '{instruções do Anexo F da AT|anexoF}). Conta o que pagaste no ano das rendas, mesmo que seja o IMI do ano ' +
        'anterior.' },
    { p: 'O AIMI abate no IRS das rendas?',
      r: 'Não como gasto: a lei deixa-o de fora dos gastos das rendas ({artigo 41.º, n.º 1, do Código do IRS|cirs41}). ' +
        'Mas o AIMI dos prédios que te deram rendas abate-se ao próprio imposto, até à parte dele que corresponde às rendas, ' +
        'no quadro 9 do Anexo F ({artigo 78.º, n.º 1, alínea l)|cirs78}; {artigo 135.º-I do Código do IMI|cimi135i}; ' +
        '{instruções do Anexo F da AT, quadro 9|anexoF}).' },
  ],
  partes: [
    { id: 'o-imi', titulo: 'O IMI: quem paga, quanto e quando', blocos: [
      { grupo: 'Quem paga', blocos: [
        { p: 'O dono do prédio a 31 de dezembro do ano a que o imposto respeita ({artigo 8.º, n.º 1, do Código do ' +
          'IMI|cimi8}). Para a lei, presume-se dono quem está, ou devia estar, na matriz nesse dia ({artigo 8.º, n.º 4|cimi8}). Por isso, quem ' +
          'vende uma casa em junho já não paga o IMI desse ano: paga-o quem a comprou. Havendo usufruto, paga o ' +
          'usufrutuário ({artigo 8.º, n.º 2|cimi8}).' },
        { p: 'Arrendar a casa não muda quem paga: a AT liquida o IMI a quem consta da matriz a 31 de dezembro, não ao ' +
          'inquilino ({artigo 113.º, n.º 1, do Código do IMI|cimi113}).' },
      ] },
      { grupo: 'Quanto', blocos: [
        { p: 'O IMI é o VPT do prédio vezes a taxa do município. Nos prédios urbanos, cada município fixa todos os anos ' +
          'uma taxa entre 0,3 % e 0,45 % ({artigo 112.º, n.os 1 e 5, do Código do IMI|cimi112}), ou até 0,5 % nos ' +
          'municípios com um programa de apoio à economia local ou de ajustamento municipal ({artigo 112.º, ' +
          'n.º 18|cimi112}). Nos prédios rústicos a taxa é 0,8 % ({artigo 112.º, n.º 1, alínea a)|cimi112}).' },
        { p: 'Um exemplo: uma casa com 150 000 € de VPT, num município com a taxa de 0,35 %, paga 525 € de IMI. Se for o ' +
          'teu único prédio, como passa dos 500 €, paga-se em três prestações de 175 €.' },
      ] },
      { grupo: 'Quando', blocos: [
        { p: 'A AT liquida o IMI de cada ano entre fevereiro e abril do ano seguinte ({artigo 113.º, n.os 1 e 2, do ' +
          'Código do IMI|cimi113}) e envia o documento de cobrança até ao fim do mês anterior ao do pagamento ({artigo ' +
          '119.º, n.º 1|cimi119}). Pagas assim ({artigo 120.º, n.º 1|cimi120}):' },
        { tabela: {
          colunas: ['IMI do ano', 'Prestações', 'Meses'],
          linhas: [
            ['Até 100 €', 'Uma', 'Maio'],
            ['Mais de 100 € e até 500 €', 'Duas', 'Maio e novembro'],
            ['Mais de 500 €', 'Três', 'Maio, agosto e novembro'],
          ],
          legenda: 'As prestações do IMI pelo valor do ano de todos os teus prédios, pagas no ano seguinte.',
        } },
        { info: [
          'O valor que conta é o IMI do ano de todos os teus prédios somado, porque a AT manda uma só nota de cobrança com ' +
            'todos eles ({artigo 119.º, n.º 1, do Código do IMI|cimi119}): duas casas com 90 € cada fazem 180 €, em maio e ' +
            'em novembro.',
          'Acima de 100 €, podes pagar tudo em maio, se quiseres ({perguntas frequentes da AT sobre as notas de ' +
            'cobrança do IMI|atfaqimi}).',
          'Abaixo de 10 €, não há liquidação nem nada a pagar ({artigo 113.º, n.º 6, do Código do IMI|cimi113}).',
          'A nota de cobrança vê-se no Portal das Finanças, em Imposto Municipal sobre Imóveis › Consultar Notas de ' +
            'Cobrança, ou em A Minha Área › Pagamentos a decorrer ({página do IMI e do AIMI da AT|atimi}).',
          'Uma prestação que fique por pagar no prazo faz vencer logo as outras ({artigo 120.º, n.º 4, do Código do ' +
            'IMI|cimi120}), e o atraso paga juros de mora ({artigo 121.º|cimi121}).',
        ] },
      ] },
      { app: { titulo: 'As prestações do IMI nos Planeados', texto: 'No Rendorium, escreves o IMI do ano na ficha do ' +
        'imóvel, e a app reparte-o nas prestações da lei pelo total da nota de cobrança de cada dono, com os imóveis que estão na app ' +
        '(um imóvel a meias entra com metade na nota de cada um), e cria um planeado no fim de cada mês de pagamento, para ' +
        'confirmares quando pagas. A AT soma todos os teus prédios: se tens prédios fora da app, confirma o número de ' +
        'prestações na tua nota. Quem paga és tu, com a nota de cobrança da AT.' } },
      { fonte: 'cimi120', texto: 'Fonte principal: artigo 120.º do Código do IMI, Diário da República.' },
    ] },

    { id: 'arrendada-ou-vazia', titulo: 'Casa arrendada ou vazia: o que muda na taxa', blocos: [
      { p: 'A taxa do teu município pode mudar com o uso que dás à casa. A redução e as subidas que dependem do ' +
        'município saem de uma decisão da assembleia municipal, comunicada à AT até 31 de dezembro para valer no ano ' +
        'seguinte ({artigo 112.º, n.º 14, do Código do IMI|cimi112}). O triplo dos devolutos é da lei, mas são os ' +
        'municípios que identificam os prédios e os comunicam à AT ({artigo 112.º, n.º 16|cimi112}). Confirma no teu ' +
        'município o que está em vigor.' },
      { grupo: 'Casa arrendada', blocos: [
        { p: 'O município pode baixar até 20 % a taxa dos prédios urbanos arrendados, em freguesias ou zonas que ' +
          'escolhe ({artigo 112.º, n.º 7, do Código do IMI|cimi112}).' },
      ] },
      { grupo: 'Casa vazia', blocos: [
        { p: 'Um prédio urbano devoluto há mais de um ano, ou em ruínas, paga o triplo da taxa ({artigo 112.º, n.º 3, ' +
          'do Código do IMI|cimi112}). Devoluto é o prédio ou a fração desocupado durante um ano, com indícios como não ' +
          'ter contratos de água, luz, gás ou telecomunicações, ou consumos muito baixos ({Decreto-Lei n.º 159/2006, ' +
          'artigo 2.º|dl159}). Quem o identifica é o município, que te notifica do projeto de declaração, para te ' +
          'pronunciares, antes de decidir ({artigo 4.º|dl159}).' },
        { p: 'Há exceções: uma casa para estadas curtas na praia, no campo ou nas termas, para arrendamento temporário ou ' +
          'uso próprio, obras de reabilitação certificadas pelo ' +
          'município, uma casa acabada há menos de um ano, um alojamento local, ou um impedimento comprovado, como uma ' +
          'disputa em tribunal sobre a posse ({Decreto-Lei n.º 159/2006, artigo 3.º|dl159}). Uma casa desocupada há menos de ' +
          'um ano, entre dois contratos, ainda não é devoluta ({artigo 2.º, n.º 1|dl159}).' },
        { p: 'Nas zonas de pressão urbanística que o município delimite, o agravamento é maior: um devoluto há mais de ' +
          'um ano paga dez vezes a taxa, mais 20 % em cada ano seguinte, até 20 vezes, ou até 30 vezes se a assembleia municipal subir o limite para as ' +
          'casas de habitação que não estejam arrendadas para habitação nem sejam habitação própria e permanente ({artigo ' +
          '112.º-B, n.os 1 e 3, do Código do IMI|cimi112b}). E aí o município pode subir até 25 % a taxa de uma casa para habitação que não ' +
          'esteja arrendada para habitação nem seja a tua habitação própria e permanente ({artigo 112.º, n.º 19, ' +
          'alínea b)|cimi112}).' },
        { p: 'Um devoluto perde também o desconto dos 600 000 € no AIMI (vê {O AIMI|#o-aimi}).' },
      ] },
      { nota: 'Se o município te notificar', texto: 'A notificação do projeto de declaração de devoluto dá-te o direito ' +
        'de te pronunciares, e a decisão pode ser impugnada em tribunal ({Decreto-Lei n.º 159/2006, artigo 4.º, ' +
        'n.os 2 e 5|dl159}). Se a casa esteve arrendada ou em obras, junta as provas e fala com o município ou com um ' +
        'advogado.' },
      { fonte: 'cimi112', texto: 'Fonte principal: artigo 112.º do Código do IMI, Diário da República.' },
    ] },

    { id: 'isencoes', titulo: 'As isenções que podem tocar a uma casa arrendada', blocos: [
      { p: 'A isenção de IMI mais conhecida, a da habitação própria e permanente, é para a casa onde vives, com o teu ' +
        'domicílio fiscal ({artigo 46.º, n.os 1 e 9, do Estatuto dos Benefícios Fiscais|ebf46}). Numa casa que ' +
        'arrendas, contam estas:' },
      { grupo: 'Uma casa nova, para arrendar', blocos: [
        { p: 'Um prédio construído de novo, ampliado, melhorado ou comprado, quando é a primeira transmissão dele, fica ' +
          'isento de IMI na parte arrendada para habitação permanente do inquilino, durante três anos a contar do ' +
          'primeiro contrato de arrendamento ({artigo 46.º, n.º 3, do Estatuto dos Benefícios Fiscais|ebf46}). Num ' +
          'prédio ampliado ou melhorado, a isenção é só sobre o aumento do VPT ({artigo 46.º, n.º 4|ebf46}). Só vale com VPT até ' +
          '125 000 €, e o município pode estender a isenção mais dois anos ({artigo 46.º, n.º 5|ebf46}). É reconhecida ' +
          'pelo serviço de finanças, a pedido teu, com os documentos ({artigo 46.º, n.º 6, alínea b)|ebf46}).' },
        { p: 'A lei remete também para as condições do fim do {n.º 1 do artigo 46.º|ebf46}: a casa arrendada nos seis meses seguintes ' +
          'à compra ou ao fim das obras, e o pedido nos 60 dias depois disso. O mesmo número fala do limite de ' +
          'rendimento do agregado, de 153 300 €, e a AT aplica-o também a esta isenção ({folheto da AT para os ' +
          'proprietários|atfolheto}): conta com ele e confirma com a AT antes de pedir.' },
      ] },
      { grupo: 'Um prédio reabilitado', blocos: [
        { p: 'Um prédio concluído há mais de 30 anos, ou numa área de reabilitação urbana, reabilitado nos termos do ' +
          'regime da reabilitação urbana, de forma a subir dois níveis no estado de conservação, com nível bom no ' +
          'mínimo, e com os requisitos de eficiência energética, fica isento de IMI três anos a contar do ano do fim das ' +
          'obras. A isenção pode ser renovada por mais cinco anos, a pedido, se a casa estiver arrendada para habitação ' +
          'permanente ({artigo 45.º, n.os 1 e 2, do Estatuto dos Benefícios Fiscais|ebf45}), mas só se a assembleia ' +
          'municipal o aprovar ({artigo 45.º, n.º 6|ebf45}). O reconhecimento pede-se à câmara com a comunicação prévia ' +
          'ou com o pedido de licença das obras ({artigo 45.º, n.º 4|ebf45}).' },
      ] },
      { grupo: 'O arrendamento acessível (RSAA)', blocos: [
        { p: 'O Programa de Apoio ao Arrendamento acabou a 1 de setembro de 2026: o decreto-lei que o criou foi revogado ' +
          '({Decreto-Lei n.º 97/2026, artigos 17.º|dl97a17} e {18.º, n.º 1, alínea a)|dl97a18}). Desde essa data, a lei lê ' +
          'as referências ao programa como feitas ao Regime Simplificado de Arrendamento Acessível, o RSAA ({artigo 14.º, ' +
          'alínea a)|dl97a14}). As isenções do programa valem, por isso, para as casas do RSAA.' },
        { p: 'Uma casa comprada, reabilitada ou construída para o RSAA fica isenta de IMI três anos a contar do ano da ' +
          'compra, renováveis por mais cinco a pedido. A isenção cai se a casa não for arrendada no RSAA nos seis meses ' +
          'seguintes, ou se mudar de destino ({artigo 45.º-A, n.os 2 e 3, do Estatuto dos Benefícios Fiscais|ebf45a}, que ' +
          'ainda nomeia o programa). Estas casas também não pagam AIMI ({artigo 135.º-B, n.º 2, do Código do IMI|cimi135b}).' },
        // a correção do verificador (2026-12-19): o 15.º, n.º 2, guarda os efeitos do DL 68/2019, que eram a isenção de
        // IRS e de IRC das rendas (art. 20.º); a isenção de IMI é do EBF 45.º-A, que continua em vigor
        { p: 'Os contratos que já estavam no programa mantêm a isenção de IRS das rendas ({Decreto-Lei n.º 97/2026, ' +
          'artigo 15.º, n.º 2|dl97a15}; {Decreto-Lei n.º 68/2019, artigo 20.º, n.º 1|dl68a20}). A isenção de IMI do ' +
          '{artigo 45.º-A|ebf45a} não foi revogada e lê-se como feita ao RSAA ({Decreto-Lei n.º 97/2026, artigo 14.º, ' +
          'alínea a)|dl97a14}). Antes de contares com ela, confirma com a AT como se aplica à tua casa. O guia «{Renda moderada e RSAA|/guias/renda-moderada-e-rsaa}» explica as condições ' +
          'do RSAA.' },
      ] },
      { grupo: 'Um contrato anterior ao RAU', blocos: [
        { p: 'Um contrato de arrendamento para habitação feito antes do RAU, o regime do arrendamento urbano aprovado em ' +
          'outubro de 1990, que não passou para o regime de 2006 porque o rendimento anual do agregado do inquilino é inferior a cinco ' +
          'salários mínimos anuais, ou porque o inquilino tem 65 anos ou mais, ou uma ' +
          'deficiência de 60 % ou mais ({artigos 35.º e 36.º do Novo Regime do Arrendamento Urbano, o NRAU|nrau35}), dá isenção de IRS às rendas e de IMI ao ' +
          'imóvel, enquanto o contrato durar ({artigo 46.º-A do Estatuto dos Benefícios Fiscais|ebf46a}). Se é o teu ' +
          'caso, confirma com a AT como se aplica ao teu prédio.' },
      ] },
      { nota: 'A casa onde vivias passa a ser arrendada', texto: 'Se a casa tinha a isenção da habitação própria e ' +
        'permanente e a arrendas, a isenção acaba, porque deixou de ser a tua habitação ({artigo 46.º, n.º 8, do ' +
        'Estatuto dos Benefícios Fiscais|ebf46}). A lei manda-te declarar à AT o fim da isenção, no prazo de 30 dias ' +
        '({artigo 13.º, n.º 1, alínea g), e n.º 5, do Código do IMI|cimi13}). Sem isso, a AT liquida depois o IMI desde o ' +
        'ano em que a isenção acabou ({artigo 113.º, n.º 5|cimi113}).' },
      { fonte: 'ebf46', texto: 'Fonte principal: artigo 46.º do Estatuto dos Benefícios Fiscais, Diário da República.' },
    ] },

    { id: 'o-aimi', titulo: 'O AIMI: a partir de que valor, quanto e quando', blocos: [
      { grupo: 'Sobre o que incide', blocos: [
        { p: 'O AIMI é de quem é dono, usufrutuário ou superficiário de prédios urbanos em Portugal, a 1 de janeiro do ' +
          'ano a que respeita ({artigo 135.º-A, n.os 1 e 3, do Código do IMI|cimi135a}): repara que a data não é a do ' +
          'IMI. Incide sobre a soma do VPT desses prédios ({artigo 135.º-B, n.º 1|cimi135b}), mas ficam de fora:' },
        { info: [
          'Os prédios comerciais, industriais ou de serviços, e os classificados como «outros» ({artigo 135.º-B, ' +
            'n.º 2, do Código do IMI|cimi135b}). Entram as casas e os terrenos para construção ({página do IMI e do ' +
            'AIMI da AT|atimi}).',
          'As casas de habitação do RSAA, que desde 1 de setembro de 2026 substitui o Programa de Apoio ao Arrendamento ' +
            '({artigo 135.º-B, n.º 2|cimi135b}; {Decreto-Lei n.º 97/2026, artigo 14.º, alínea a)|dl97a14}).',
          'Os prédios que no ano anterior estiveram isentos de IMI ({artigo 135.º-C, n.º 3, alínea a)|cimi135c}).',
        ] },
        { p: 'Uma casa arrendada fora destes casos conta como as outras: arrendar não a deixa de fora do AIMI.' },
      ] },
      { grupo: 'A partir de que valor, e quanto', blocos: [
        { p: 'À soma do VPT a 1 de janeiro desconta-se 600 000 €, para uma pessoa singular ou uma herança indivisa ' +
          '({artigo 135.º-C, n.os 1 e 2, do Código do IMI|cimi135c}). Ao que sobra aplicam-se estas taxas, numa pessoa ' +
          'singular ({artigo 135.º-F, n.os 1 a 3|cimi135f}; {página do IMI e do AIMI da AT|atimi}):' },
        { tabela: {
          colunas: ['Soma do VPT', 'Taxa'],
          linhas: [
            ['Os primeiros 600 000 € (salvo os devolutos e as ruínas)', 'Não pagam'],
            ['A parte entre 600 000 € e 1 000 000 €', '0,7 %'],
            ['A parte entre 1 000 000 € e 2 000 000 €', '1 %'],
            ['A parte acima de 2 000 000 €', '1,5 %'],
          ],
          legenda: 'As taxas do AIMI de uma pessoa singular, pela soma do VPT. Na tributação conjunta de um casal, os valores são o dobro.',
        } },
        { info: [
          'O desconto não vale para os prédios urbanos devolutos há mais de um ano, em ruínas ou parcialmente devolutos: ' +
            'o VPT deles entra no AIMI sem os 600 000 € ({artigo 135.º-C, n.º 4, do Código do IMI|cimi135c}).',
        ] },
        { p: 'Um exemplo: com prédios que somam 1 200 000 € de VPT, pagas 0,7 % de 400 000 €, o que vai dos 600 000 € ' +
          'descontados até 1 000 000 €, mais 1 % dos 200 000 € acima de 1 000 000 €: 2 800 € mais 2 000 €, 4 800 € no ' +
          'total. Abaixo de 10 € não se cobra nada ({artigo 135.º-L do Código do IMI|cimi135l}).' },
      ] },
      { grupo: 'Casados e unidos de facto', blocos: [
        { p: 'Um casal pode optar pela tributação conjunta: soma os prédios dos dois e desconta 1 200 000 € ({artigo ' +
          '135.º-D, n.º 1, do Código do IMI|cimi135d}), com os escalões das taxas também a dobrar ({artigo 135.º-F, ' +
          'n.os 2 e 3|cimi135f}). No exemplo acima, se os 1 200 000 € forem de um casal com a opção, não há AIMI a ' +
          'pagar. Há uma só liquidação, e os dois respondem por ela ({artigo 135.º-G, n.º 2|cimi135g}).' },
        { info: [
          'A opção entrega-se no {Portal das Finanças|ptentrada}, em Adicional ao IMI › Entregar opção casados ou em união de ' +
            'facto, e a lei marca para a declaração de 1 de abril a 31 de maio ({artigo 135.º-D, n.º 4, do Código do IMI|cimi135d}). ' +
            'A opção vale até lhe renunciares ({artigo 135.º-D, n.º 6|cimi135d}).',
          'Sem a opção, um casal em comunhão de bens pode dizer, na mesma declaração conjunta, que prédios são de ' +
            'cada um e quais são comuns; sem ela, cada um paga pelos prédios que estão em nome dele na matriz ({artigo ' +
            '135.º-D, n.os 2 e 3|cimi135d}).',
          'Se te esqueceste, tens ainda 120 dias depois do fim do prazo de pagamento para fazer ou mudar a opção ' +
            '({artigo 135.º-M, n.º 1, do Código do IMI|cimi135m}).',
        ] },
      ] },
      { grupo: 'Uma herança indivisa', blocos: [
        { p: 'A herança indivisa paga como um todo, com o desconto dos 600 000 € (salvo nos devolutos e nas ruínas) e a taxa de 0,7 % ({artigo 135.º-C, ' +
          'n.º 2, alínea b), do Código do IMI|cimi135c}; {artigo 135.º-F, n.º 1|cimi135f}). Pode passar a pagar cada ' +
          'herdeiro pela sua quota se o cabeça de casal declarar os herdeiros e as quotas de 1 a 31 de março, e cada ' +
          'herdeiro as confirmar de 1 a 30 de abril, no {Portal das Finanças|ptentrada} ({artigo 135.º-E|cimi135e}): o cabeça de ' +
          'casal em Adicional ao IMI › Entregar declaração herança indivisa, e cada herdeiro em Adicional ao IMI › Entregar ' +
          'confirmação herdeiros.' },
      ] },
      { grupo: 'Quando se paga', blocos: [
        { p: 'A AT liquida o AIMI em junho do ano a que respeita, com os prédios e os donos das matrizes a 1 de janeiro ' +
          '({artigo 135.º-G, n.os 1 e 4, do Código do IMI|cimi135g}), envia o documento de cobrança até ao fim de ' +
          'agosto, com a lista dos prédios e o VPT de cada um, e pagas em setembro ({artigo 135.º-H, n.os 1 e ' +
          '3|cimi135h}). A lei marca um só mês para o pagamento, setembro.' },
      ] },
      { fonte: 'cimi135f', texto: 'Fonte principal: artigos 135.º-A a 135.º-M do Código do IMI, Diário da República.' },
    ] },

    { id: 'no-irs', titulo: 'O IMI e o AIMI no IRS das rendas', blocos: [
      { grupo: 'O IMI é um gasto', blocos: [
        { p: 'Às rendas de cada prédio abates os gastos que pagaste para as obter ({artigo 41.º, n.º 1, do Código do ' +
          'IRS|cirs41}), e o IMI é um deles. Conta o IMI pago no ano, desde que seja de um prédio, ou de parte dele, ' +
          'que deu rendas tributadas nesse ano ({artigo 41.º, n.º 5|cirs41}). No Anexo F vai na coluna «Imposto ' +
          'municipal sobre imóveis» da linha do prédio, e o valor é o que foi pago no ano a que as rendas respeitam ' +
          '({instruções do Anexo F da AT|anexoF}).' },
        { info: [
          'O IMI de 2026 paga-se em 2027: abate às rendas de 2027, se o prédio as der nesse ano.',
          'Se arrendas só uma parte do prédio com utilização independente, os encargos imputam-se pelo VPT dessa parte ' +
            'ou, sem ele, pela área ({instruções do Anexo F da AT|anexoF}).',
        ] },
      ] },
      { grupo: 'O AIMI abate ao imposto, no quadro 9', blocos: [
        { p: 'O AIMI não é um gasto das rendas: o {artigo 41.º, n.º 1, do Código do IRS|cirs41}, deixa-o de fora com ' +
          'todas as letras. Mas é uma dedução à coleta, ao próprio imposto ({artigo 78.º, n.º 1, alínea l)|cirs78}), ' +
          'para quem tem rendas de prédios urbanos sobre os quais o AIMI incidiu, até a um limite ({artigo 135.º-I, ' +
          'n.º 1, do Código do IMI|cimi135i}):' },
        { info: [
          'Se englobas as rendas, até à parte do imposto proporcional às rendas líquidas.',
          'Se não englobas, até ao imposto calculado à taxa especial do IRS (uma taxa fixa, fora dos escalões) que esse ' +
            'artigo indica. A conta fá-la a AT, na ' +
            'liquidação do IRS.',
        ] },
        { p: 'Declara-se no quadro 9 do Anexo F da declaração do ano em que o AIMI foi liquidado, que na regra é o ano a que ' +
          'respeita ({modelo e instruções do Anexo F, quadro 9|anexoF}): o AIMI de 2026, liquidado em junho e pago em setembro de 2026 ({artigos 135.º-G, n.º 4|cimi135g}, ' +
          'e {135.º-H, n.º 1, do Código do IMI|cimi135h}), vai na declaração dos rendimentos de 2026, que entregas de abril ' +
          'a junho de 2027 ({artigo 60.º, n.º 1, do Código do IRS|cirs60}).' },
        { p: 'No quadro 9 escreves cada prédio que deu rendas, com o ' +
          'campo do quadro 4 onde ficou e o VPT; no campo 9101, o AIMI total da liquidação; no 9102, o valor tributável ' +
          'de todos os prédios sobre os quais incidiu. Os números tiram-se da demonstração de liquidação do AIMI ' +
          '({instruções do Anexo F da AT, quadro 9|anexoF}). As deduções à coleta são só para residentes em Portugal ' +
          '({artigo 78.º, n.º 5, do Código do IRS|cirs78}).' },
      ] },
      { app: { titulo: 'O IMI e o AIMI no resumo do Anexo F', texto: 'Na página Declaração, o IMI pago no ano entra no ' +
        'resumo do Anexo F, na coluna do IMI de cada imóvel. O AIMI tem o cartão do quadro 9: os imóveis que deram ' +
        'rendas, com o VPT de cada um, os dois campos que copias da demonstração da AT e uma estimativa da parte que ' +
        'abate ao imposto. Quem declara és tu.' } },
      { p: 'O guia «{IRS das rendas|/guias/declarar-rendas}» explica os outros gastos que podes deduzir e como se preenche o resto do Anexo F.' },
      { fonte: 'cimi135i', texto: 'Fonte principal: artigo 135.º-I do Código do IMI, Diário da República.' },
    ] },

    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este guia é', paragrafos: [
    'Este guia diz o que a lei e a AT dizem a 19 de dezembro de 2026, com a fonte de cada regra. Não é aconselhamento: ' +
      'não conhece os teus prédios. A taxa do teu município, uma isenção ou uma declaração de devoluto dependem de ' +
      'factos que só tu, a AT ou o município sabem: confirma com eles, com um contabilista, com um advogado ou com um ' +
      'solicitador.',
    'O Rendorium não paga impostos por ti, não pede isenções e não fala com a AT: o IMI e o AIMI pagam-se com as notas ' +
      'de cobrança, no Portal das Finanças. A app reparte o IMI pelas prestações nos Planeados e junta o IMI e o AIMI ' +
      'ao resumo do Anexo F.',
  ] },
  fecho: { titulo: 'O IMI de cada casa no sítio certo', texto: 'Cria conta no Rendorium e regista os teus imóveis: o ' +
    'IMI de cada um fica nos Planeados, repartido pelos meses de pagamento, para confirmares quando pagas, e, no fim do ano, o IMI ' +
    'entra no resumo do Anexo F com os outros gastos, e o AIMI no cartão do quadro 9, que abate ao imposto. É grátis.' },
  fontes: [
    { id: 'cimi8', nome: 'Diário da República, Código do IMI, artigo 8.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 8.º', 'Sujeito passivo') },
    { id: 'cimi13', nome: 'Diário da República, Código do IMI, artigo 13.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 13.º', 'Inscrição nas matrizes') },
    { id: 'cimi112', nome: 'Diário da República, Código do IMI, artigo 112.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 112.º', 'Taxas') },
    { id: 'cimi112b', nome: 'Diário da República, Código do IMI, artigo 112.º-B, versão consolidada', url: noArtigo(CIMI, 'Artigo 112.º-B', 'Prédios devolutos localizados em zonas de pressão urbanística') },
    { id: 'cimi113', nome: 'Diário da República, Código do IMI, artigo 113.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 113.º', 'Competência e prazo da liquidação') },
    { id: 'cimi119', nome: 'Diário da República, Código do IMI, artigo 119.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 119.º', 'Documento de cobrança') },
    { id: 'cimi120', nome: 'Diário da República, Código do IMI, artigo 120.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 120.º', 'Prazo de pagamento') },
    { id: 'cimi121', nome: 'Diário da República, Código do IMI, artigo 121.º, versão consolidada', url: noArtigo(CIMI, 'Artigo 121.º', 'Juros de mora') },
    { id: 'cimi135a', nome: 'Diário da República, Código do IMI, artigo 135.º-A: o AIMI, quem paga, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-A', 'Incidência subjetiva') },
    { id: 'cimi135b', nome: 'Diário da República, Código do IMI, artigo 135.º-B: o AIMI, os prédios, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-B', 'Incidência objetiva') },
    { id: 'cimi135c', nome: 'Diário da República, Código do IMI, artigo 135.º-C: o AIMI, o valor e a dedução, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-C', 'Regras de determinação do valor tributável') },
    { id: 'cimi135d', nome: 'Diário da República, Código do IMI, artigo 135.º-D: o AIMI dos casados e unidos de facto, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-D', 'Sujeitos passivos casados ou em união de facto') },
    { id: 'cimi135e', nome: 'Diário da República, Código do IMI, artigo 135.º-E: o AIMI das heranças indivisas, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-E', 'Heranças indivisas') },
    { id: 'cimi135f', nome: 'Diário da República, Código do IMI, artigo 135.º-F: as taxas do AIMI, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-F', 'Taxa') },
    { id: 'cimi135g', nome: 'Diário da República, Código do IMI, artigo 135.º-G: a liquidação do AIMI, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-G', 'Forma e prazo da liquidação') },
    { id: 'cimi135h', nome: 'Diário da República, Código do IMI, artigo 135.º-H: o pagamento do AIMI, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-H', 'Pagamento') },
    { id: 'cimi135i', nome: 'Diário da República, Código do IMI, artigo 135.º-I: o AIMI no IRS, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-I', 'Dedução em IRS') },
    { id: 'cimi135l', nome: 'Diário da República, Código do IMI, artigo 135.º-L: os limites mínimos do AIMI, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-L', 'Limites mínimos') },
    { id: 'cimi135m', nome: 'Diário da República, Código do IMI, artigo 135.º-M: a correção das opções do AIMI, versão consolidada', url: noArtigo(CIMI, 'Artigo 135.º-M', 'Correção das opções') },
    { id: 'ebf45', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 45.º: prédios reabilitados, versão consolidada', url: noArtigo(EBF, 'Artigo 45.º', 'Prédios urbanos objecto de reabilitação') },
    { id: 'ebf45a', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 45.º-A: o Programa de Apoio ao Arrendamento, que se lê como o RSAA, versão consolidada', url: noArtigo(EBF, 'Artigo 45.º-A', 'Prédios urbanos destinados ao Programa de Apoio ao Arrendamento') },
    { id: 'dl97a14', nome: 'Diário da República, Decreto-Lei n.º 97/2026, de 20 de maio, artigo 14.º: as referências ao programa leem-se como feitas ao RSAA, versão consolidada', url: noArtigo(DL97, 'Artigo 14.º', 'Referências legais') },
    { id: 'dl97a15', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 15.º: os contratos que já estavam no programa, versão consolidada', url: noArtigo(DL97, 'Artigo 15.º', 'Norma transitória') },
    { id: 'dl68a20', nome: 'Diário da República, Decreto-Lei n.º 68/2019, de 22 de maio, artigo 20.º: a isenção de IRS e de IRC das rendas do programa, versão consolidada', url: noArtigo(DL68, 'Artigo 20.º', 'Regime fiscal') },
    { id: 'dl97a17', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 17.º: a revogação do Decreto-Lei n.º 68/2019, versão consolidada', url: noArtigo(DL97, 'Artigo 17.º', 'Norma revogatória') },
    { id: 'dl97a18', nome: 'Diário da República, Decreto-Lei n.º 97/2026, artigo 18.º: a produção de efeitos, versão consolidada', url: noArtigo(DL97, 'Artigo 18.º', 'Produção de efeitos') },
    { id: 'ebf46', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 46.º: habitação própria e arrendamento, versão consolidada', url: noArtigo(EBF, 'Artigo 46.º', 'Prédios urbanos construídos, ampliados, melhorados ou adquiridos a título oneroso, destinados a habitação') },
    { id: 'ebf46a', nome: 'Diário da República, Estatuto dos Benefícios Fiscais, artigo 46.º-A: os contratos anteriores ao RAU, versão consolidada', url: noArtigo(EBF, 'Artigo 46.º-A', 'Arrendamentos para habitação celebrados antes do Regime do Arrendamento Urbano') },
    { id: 'nrau35', nome: 'Diário da República, Novo Regime do Arrendamento Urbano, artigos 35.º e 36.º: os contratos antigos que não transitam, versão consolidada', url: noArtigo(NRAU, 'Artigo 35.º', 'Arrendatário com RABC inferior a cinco RMNA') },
    { id: 'dl159', nome: 'Diário da República, Decreto-Lei n.º 159/2006, de 8 de agosto: os prédios devolutos, versão consolidada', url: noArtigo(DL159, 'Artigo 2.º', 'Noção') },
    { id: 'cirs41', nome: 'Diário da República, Código do IRS, artigo 41.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 41.º', 'Deduções') },
    { id: 'cirs78', nome: 'Diário da República, Código do IRS, artigo 78.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 78.º', 'Deduções à coleta') },
    { id: 'cirs60', nome: 'Diário da República, Código do IRS, artigo 60.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 60.º', 'Prazo de entrega da declaração') },
    { id: 'ptentrada', nome: 'Portal das Finanças, a entrada («Iniciar Sessão»), que abre a tua área pessoal', url: 'https://sitfiscal.portaldasfinancas.gov.pt/geral/dashboard' },
    { id: 'atimi', nome: 'AT, Apoio ao contribuinte: Imposto anual, IMI e AIMI (quem paga, as taxas e os prazos)', url: AT + 'apoio_ao_contribuinte/Cidadaos/Casa_e_propriedades/Imposto_anual/Paginas/default.aspx' },
    { id: 'atfaqimi', nome: 'AT, perguntas frequentes: IMI e AIMI, pagamentos, notas de cobrança', url: AT + 'apoio_contribuinte/questoes_frequentes/Pages/faqs-00255.aspx' },
    { id: 'atfolheto', nome: 'AT, folheto «Os meus direitos e deveres como proprietário de um prédio»', url: AT + 'apoio_contribuinte/Folhetos_informativos/Documents/Proprietarios_de_predios_direitos_e_deveres.pdf' },
    { id: 'anexoF', nome: 'AT, Anexo F da declaração Modelo 3 e instruções de preenchimento, modelo em vigor desde janeiro de 2025', url: AT + 'apoio_contribuinte/modelos_formularios/irs/Documents/Mod_3_anexo_F.pdf' },
  ],
  calculadora: null,
};
