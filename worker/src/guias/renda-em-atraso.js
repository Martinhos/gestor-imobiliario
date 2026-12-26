/* O guia «Renda em atraso: o que fazer, passo a passo», em público
   (/guias/renda-em-atraso, KAN-198).
   ---------------------------------------
   Um senhorio que pesquisa «renda em atraso o que fazer», «quantos meses de
   renda em atraso para despejo», «posso despejar inquilino por falta de
   pagamento», «renda em atraso multa» ou «balcão nacional do arrendamento»
   chega aqui, e o guia segue a ordem em que as coisas acontecem: 1. os
   primeiros dias de atraso, 2. o que podes cobrar (os 20 %), 3. a carta com
   o montante em dívida (com a minuta), 4. quando podes acabar o contrato,
   5. o despejo no Balcão do Arrendatário e do Senhorio, o antigo Balcão
   Nacional do Arrendamento (como funciona, o que acontece, as rendas pagas
   pelo Estado, o que mudou, a ação em tribunal), 6. cobrar a dívida (a
   execução, a injunção, o fiador), 7. o que nunca deves fazer — e as fontes
   oficiais no fim. É informação, não uma função da app: a app avisa dos
   atrasos e mostra o que está por receber, e é isso que as chamadas à app
   dizem; nunca escreve, envia ou trata do despejo.

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-03 (scope
   kanban-12-03-tarde, folha 1.6; as citações à letra em
   .unlazy/kanban-12-03-tarde/folha-1.6/pesquisa.md):
   - o Código Civil no DR, versão consolidada: artigos 1041.º (a mora, os
     20 %, os 8 dias, o fiador), 1042.º, 1039.º, 1075.º, 805.º e 806.º (o
     vencimento, a mora, os juros), 810.º e 812.º (a cláusula penal), 310.º
     (a prescrição), 1083.º, 1084.º, 1085.º, 1087.º, 1047.º e 1048.º (a
     resolução), 1037.º e 336.º (o que o senhorio não pode fazer), 634.º,
     638.º e 640.º (o fiador);
   - o NRAU (Lei n.º 6/2006) no DR, versão consolidada: artigos 9.º a 12.º
     (as comunicações; sem um senhorio ou sem um dos cônjuges, a lei diz
     «sob pena de ineficácia», 11.º, n.º 1, e 12.º, n.º 1; sem um dos
     inquilinos, o 11.º, n.º 4, não diz o efeito, e o guia não o inventa,
     KAN-359), 13.º-A e 13.º-B (o assédio, os serviços essenciais),
     14.º e 14.º-A (a ação de despejo, o título para as rendas), 15.º a
     15.º-S (o procedimento especial de despejo, com o 15.º-LA, a garantia do
     Estado), na redação da Lei n.º 56/2023 (artigo 54.º, os efeitos a 1 de
     janeiro e a 4 de fevereiro de 2024);
   - o Decreto-Lei n.º 1/2013 (o BAS), as Portarias n.os 49/2024 (como se
     apresenta o requerimento) e 50/2024 (a carência de meios), a Portaria
     n.º 291/2003 (os juros legais de 4 %), o Código de Processo Civil
     (artigos 1.º, 864.º e 865.º), o Código Penal (artigo 190.º) e o
     Decreto-Lei n.º 269/98 (a injunção);
   - o Parlamento: a Proposta de Lei n.º 103/XVII (os dois meses), numa
     comissão, à espera da especialidade, a 26 de dezembro de 2026. Se a lei sair, a parte
     «acabar-o-contrato», a secção «o-que-mudou», a resposta curta e a
     primeira pergunta são as primeiras coisas a rever.
   A carta (minuta) é a do montante em dívida (NRAU, artigo 14.º-A), e não a
   da resolução: essa tem forma própria (NRAU, artigo 9.º, n.º 7) e o guia
   manda fazê-la com um advogado, um solicitador ou um agente de execução.
   O Martinho verifica o guia antes de promover, como os outros. Escrito por
   tu, como o resto da casa. */

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CC = DR + 'legislacao-consolidada/decreto-lei/1966-34509075';
const NRAU = DR + 'legislacao-consolidada/lei/2006-34578375';
const LEI56 = DR + 'legislacao-consolidada/lei/2023-222471959';
const CPC = DR + 'legislacao-consolidada/lei/2013-34580575';
const CP = DR + 'legislacao-consolidada/decreto-lei/1995-34437675';
const DL1 = DR + 'legislacao-consolidada/decreto-lei/2013-222520426';
const P49 = DR + 'legislacao-consolidada/portaria/2024-852797156';
const DL269 = DR + 'legislacao-consolidada/decreto-lei/1998-121277212';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo; as epígrafes antigas do
   Código Civil vêm entre parênteses e na ortografia antiga, como no DR).
   Recebe: doc — o endereço; titulo — «Artigo 1041.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

export const GUIA = {
  slug: 'renda-em-atraso',
  h1: 'Renda em atraso: o que fazer, passo a passo',
  descricao: 'O inquilino não pagou a renda? Vê o que a lei te dá: os 20 %, a carta, quando acabas o contrato e o ' +
    'despejo no BAS, o antigo Balcão Nacional do Arrendamento.',
  nomeCurto: 'Renda em atraso',
  chapeu: 'Guia · Arrendamento',
  sub: 'Do primeiro dia de atraso ao despejo: o que podes cobrar, quando podes acabar o contrato e o que nunca deves ' +
    'fazer, com o artigo da lei de cada regra.',
  paraQuem: 'Senhorios com uma casa, uma loja ou um escritório arrendado em Portugal, com um inquilino que paga tarde ' +
    'ou deixou de pagar. As regras são as do arrendamento urbano em geral ({artigo 1083.º do Código Civil|cc1083}).',
  publicado: '2026-12-03',
  revisto: '2026-12-03',
  intro: 'Uma renda que não chega não te deixa entrar em casa do inquilino, cortar a água nem mudar a fechadura. ' +
    'Dá-te outros direitos: uma indemnização, a carta com a dívida e, a partir de certo ponto, acabar o contrato e ' +
    'pedir o despejo a quem o pode fazer. Este guia segue a ordem em que as coisas acontecem, com a ligação para cada ' +
    'artigo no Diário da República.',
  resposta: 'Se o inquilino não paga a renda no dia em que ela se vence, fica em mora, isto é, em atraso, e se não pagar nos 8 dias ' +
    'seguintes podes exigir-lhe as rendas em atraso e mais 20 % ({artigo 1041.º do Código Civil|cc1041}). Com três ' +
    'meses ou mais de mora, ou com mais de quatro atrasos de mais de 8 dias em 12 meses e a carta de aviso depois do ' +
    'terceiro, podes acabar o contrato por uma comunicação ao inquilino, a resolução ({artigo 1083.º, n.os 3, 4 e 6|cc1083}); no ' +
    'caso dos três meses, se ele pagar tudo no mês seguinte, a resolução fica sem efeito, uma única vez por contrato ' +
    '({artigo 1084.º|cc1084}). Se ele não sair, o despejo pede-se no Balcão do Arrendatário e do Senhorio, o antigo ' +
    'Balcão Nacional do Arrendamento ({artigo 15.º do Novo Regime do Arrendamento Urbano, o NRAU|nrau15}), e nunca se faz pelas próprias mãos.',
  perguntas: [
    { p: 'Quantos meses de renda em atraso para o despejo?',
      r: 'Três meses de mora, pela lei em vigor a 3 de dezembro de 2026: com a renda em atraso há três meses ou mais, ' +
        'podes acabar o contrato por uma comunicação ao inquilino ({artigo 1083.º, n.º 3, do Código Civil|cc1083}). ' +
        'Também podes com mais de quatro atrasos de mais de 8 dias em 12 meses, se o avisaste por carta registada ' +
        'com aviso de receção depois do terceiro ({artigo 1083.º, n.os 4 e 6|cc1083}). Se ele não sair, o despejo vem ' +
        'a seguir. Uma proposta de lei quer baixar os três meses para ' +
        'dois, mas ainda não é lei ({Proposta de Lei n.º 103/XVII|ppl103}).' },
    { p: 'Posso despejar o inquilino por falta de pagamento?',
      r: 'Podes acabar o contrato, mas não o podes despejar tu. Primeiro, a comunicação da resolução, com a forma que a ' +
        'lei pede ({artigo 9.º, n.º 7, do NRAU|nrau9}). Depois, se ele não sair, o procedimento especial de despejo no ' +
        'Balcão do Arrendatário e do Senhorio ({artigo 15.º do NRAU|nrau15}). Quem toma posse da casa é um agente de ' +
        'execução ou um notário, com a autorização do juiz ({artigo 15.º-J|nrau15j}).' },
    { p: 'A renda em atraso dá multa?',
      r: 'A lei dá-te uma indemnização de 20 % do que está em dívida, se o inquilino não pagar nos 8 dias a contar do ' +
        'atraso ({artigo 1041.º, n.os 1 e 2, do Código Civil|cc1041}). Com 650 € por pagar, são mais 130 €. Se acabares ' +
        'o contrato por causa da falta de pagamento, os 20 % deixam de ser devidos, e ficam os juros de mora ' +
        '({artigo 806.º|cc806}), à taxa dos juros legais, hoje 4 % ao ano ({Portaria n.º 291/2003|p291}).' },
    { p: 'O que é o Balcão Nacional do Arrendamento?',
      r: 'Era o nome da secretaria judicial onde corre o procedimento especial de despejo, em todo o país. Desde 4 de ' +
        'fevereiro de 2024 chama-se Balcão do Arrendatário e do Senhorio, o BAS ({artigo 15.º-A do NRAU|nrau15a}; ' +
        '{Decreto-Lei n.º 1/2013, artigo 2.º|dl1}; {Portaria n.º 50/2024|p50}). O requerimento entrega-se em linha, com o Cartão de Cidadão ou a ' +
        'Chave Móvel Digital, ou em papel numa secretaria de tribunal ({Portaria n.º 49/2024, artigo 3.º|p49}).' },
    { p: 'O senhorio pode cortar a água ou a luz ao inquilino que não paga?',
      r: 'Não. Cortar a água, a luz ou o gás para o inquilino sair é assédio no arrendamento, proibido ({artigo 13.º-A do ' +
        'NRAU|nrau13a}). O inquilino pode intimar-te a repor a ligação e, se não o fizeres nos 30 dias que a lei te dá, ' +
        'exigir-te 20 € por cada dia a mais, ou 30 € se ele tem 65 anos ou mais ou uma deficiência de 60 % ou mais ' +
        '({artigo 13.º-B, n.os 5 e 6|nrau13b}). Mudar a fechadura ou entrar na casa sem o consentimento dele também não: vê {O que ' +
        'nunca deves fazer|#erros-a-evitar}.' },
    { p: 'Posso exigir as rendas em atraso ao fiador?',
      r: 'Sim, depois de o notificares da dívida. Se o inquilino não paga nos 8 dias, tens 90 dias para notificar o ' +
        'fiador da mora e do que está em dívida, e só depois lhe podes exigir o pagamento ({artigo 1041.º, n.os 5 e 6, ' +
        'do Código Civil|cc1041}). Se o fiador não renunciou ao benefício da excussão nem se obrigou como principal ' +
        'pagador, pode recusar pagar enquanto não cobrares primeiro pelos bens do inquilino ({artigos 638.º e ' +
        '640.º|cc638}).' },
    { p: 'O inquilino pagou depois da carta de resolução: e agora?',
      r: 'Se a resolução foi por três meses de mora e ele pagou tudo no mês seguinte, as rendas em atraso e a ' +
        'indemnização de 20 %, a resolução fica sem efeito e o contrato continua ({artigos 1084.º, n.º 3|cc1084}, e ' +
        '{1042.º do Código Civil|cc1042}). Só o pode fazer uma vez em cada contrato ({artigo 1084.º, n.º 4|cc1084}). ' +
        'Se pagou só as rendas, sem os 20 %, fala com um advogado antes de avançares para o despejo. Se a resolução foi ' +
        'pelos atrasos repetidos, pagar não a desfaz ({artigo 1083.º, n.º 4|cc1083}).' },
  ],
  partes: [
    { id: 'primeiros-dias', titulo: 'Nos primeiros dias de atraso', blocos: [
      { p: 'A renda vence-se no dia que o contrato diz. Se o contrato não diz nada, numa renda mensal, cada renda vence-se ' +
        'no 1.º dia útil do mês anterior àquele a que diz respeito ({artigo 1075.º, n.º 2, do Código Civil|cc1075}).' },
      { p: 'Se a renda não chega nesse dia, o inquilino está em mora, sem precisares de o avisar: numa obrigação com ' +
        'prazo certo, a mora começa sem interpelação ({artigo 805.º, n.º 2, alínea a)|cc805}).' },
      { p: 'Nos 8 dias seguintes, ele ainda pode pagar só a renda. Se pagar dentro desse prazo, não há indemnização nem ' +
        'resolução por esse atraso ({artigo 1041.º, n.º 2|cc1041}).' },
      { grupo: 'Antes de mais, confirma o contrato', blocos: [
        { info: [
          'O dia do pagamento: é a partir dele que contas a mora e os 8 dias.',
          'Onde e como se paga: se o contrato não o diz, a lei diz que a renda se paga em casa do inquilino, e, se não ' +
            'foi paga, presume-se que não foste ou não mandaste receber ({artigo 1039.º do Código Civil|cc1039}). Aí, ' +
            'o atraso pode não contar contra ele. Um contrato com a transferência e o IBAN evita esta discussão.',
          'Se há fiador: tens um prazo para o avisar (vê {A carta ao inquilino|#a-carta}).',
        ] },
      ] },
      { grupo: 'O primeiro contacto', blocos: [
        { p: 'Antes de qualquer carta, muitas vezes basta perguntar. Uma mensagem ou um telefonema resolvem um ' +
          'esquecimento, e um acordo para pagar a dívida em prestações pode ser melhor do que um processo. Se combinarem ' +
          'prestações, escrevam o acordo, com as datas e os valores.' },
        { p: 'Receber as rendas novas não te faz perder o direito à indemnização nem à resolução pelas rendas que ficaram por ' +
          'pagar ({artigo 1041.º, n.º 4, do Código Civil|cc1041}).' },
      ] },
      { app: { titulo: 'Cada atraso, no dia em que acontece', texto: 'No Rendorium, a renda de cada contrato fica por ' +
        'confirmar no intervalo de pagamento que escreves no contrato, do dia 1 ao dia 8, por exemplo. Se o intervalo ' +
        'acaba sem a confirmares, passa a «Em atraso», a vermelho, e recebes um email no dia em que isso acontece, com ' +
        'o imóvel, a data e o valor.' } },
      { fonte: 'cc1041', texto: 'Fonte principal: artigo 1041.º do Código Civil, Diário da República.' },
    ] },

    { id: 'quanto-podes-cobrar', titulo: 'O que podes cobrar', blocos: [
      { p: 'Se o inquilino não paga nos 8 dias, podes exigir-lhe as rendas em atraso e uma indemnização igual a 20 % do ' +
        'que está em dívida ({artigo 1041.º, n.º 1, do Código Civil|cc1041}). São 20 % do valor em dívida, uma vez, e ' +
        'não 20 % por cada mês que passa.' },
      { p: 'Um exemplo: duas rendas de 650 € por pagar são 1 300 €. Os 20 % são 260 €, e o total que podes pedir é ' +
        '1 560 €.' },
      { info: [
        'Se acabares o contrato com base na falta de pagamento, os 20 % deixam de ser devidos ({artigo 1041.º, n.º 1|cc1041}). ' +
          'Ficam os juros de mora, desde o dia do atraso ({artigo 806.º do Código Civil|cc806}), à taxa dos juros ' +
          'legais, hoje 4 % ao ano ({Portaria n.º 291/2003|p291}).',
        'Enquanto ele não te pagar as rendas em atraso e os 20 %, podes recusar receber as rendas seguintes, e elas ' +
          'ficam também em dívida ({artigo 1041.º, n.º 3|cc1041}).',
        'As rendas em dívida prescrevem em cinco anos ({artigo 310.º, alínea b), do Código Civil|cc310}): não deixes a ' +
          'dívida arrastar.',
      ] },
      { nota: 'E uma multa maior no contrato?', texto: 'O contrato pode fixar à partida a indemnização pelo atraso, uma ' +
        'cláusula penal, mas um tribunal pode reduzi-la se for manifestamente excessiva ({artigo 812.º do Código ' +
        'Civil|cc812}). Antes de cobrares mais do que os 20 % da lei, confirma com um advogado ou um solicitador.' },
      { fonte: 'cc1041', texto: 'Fonte principal: artigo 1041.º do Código Civil, Diário da República.' },
    ] },

    { id: 'a-carta', titulo: 'A carta ao inquilino', blocos: [
      { p: 'A lei não te obriga a escrever ao inquilino para ele estar em mora ({artigo 805.º, n.º 2, do Código ' +
        'Civil|cc805}). Mas uma carta com o montante em dívida faz duas coisas que mais tarde vais querer:' },
      { info: [
        'O contrato, com o comprovativo da carta, é título executivo: podes ir diretamente à execução para cobrar as ' +
          'rendas, sem uma ação antes ({artigo 14.º-A do NRAU|nrau14a}).',
        'Se chegares ao despejo, só podes pedir as rendas no mesmo procedimento se comunicaste ao inquilino o montante ' +
          'em dívida ({artigo 15.º, n.º 6, do NRAU|nrau15}).',
      ] },
      { grupo: 'A forma da carta', blocos: [
        { p: 'A lei trata esta carta como uma carta registada, com regras próprias se voltar para trás ({artigo 10.º, ' +
          'n.º 2, alínea b), do NRAU|nrau10}). Envia-a passados os 8 dias, escrita e assinada por ti, por carta ' +
          'registada com aviso de receção. Como as outras comunicações do arrendamento, vai para a casa arrendada, a não ' +
          'ser que o inquilino te tenha indicado outra morada por escrito ({artigo 9.º, n.os 1 e 2|nrau9}).' },
        { info: [
          'Se a carta volta para trás, ou o aviso de receção vem assinado por outra pessoa, envias outra carta registada ' +
            'com aviso de receção, 30 a 60 dias depois da primeira. Se essa voltar, recusada ou por levantar, conta como ' +
            'recebida no 10.º dia depois de a enviares ({artigo 10.º, n.os 2 a 4, do NRAU|nrau10}).',
          'Se há mais do que um inquilino, a carta vai para todos ({artigo 11.º, n.º 4|nrau11}).',
          'Se a casa é de mais do que um dono, a carta é assinada por todos, ou por quem os represente a todos ' +
            '({artigo 11.º, n.º 1|nrau11}).',
          'Se a casa é a casa de morada de família do inquilino, vai uma carta para cada um dos cônjuges ({artigo 12.º, ' +
            'n.º 1, do NRAU|nrau12}).',
        ] },
      ] },
      { minuta: {
        titulo: 'Carta a pedir as rendas em atraso',
        remetente: '[O teu nome]\n[A tua morada completa]',
        destinatario: '[Nome do inquilino]\n[Morada da casa arrendada]',
        data: '[Localidade], [data]',
        registo: 'Carta registada com aviso de receção',
        assunto: 'Assunto: rendas em atraso e montante em dívida',
        saudacao: '[Exmo. Senhor ou Exma. Senhora] [nome do inquilino],',
        corpo: [
          'No contrato de arrendamento de [data do contrato], relativo a [morada da casa arrendada], estão por pagar as ' +
            'seguintes rendas:',
          '[Mês e ano]: [valor] €\n[Mês e ano]: [valor] €',
          'O montante em dívida é de [total] €. A este valor acresce a indemnização de 20 % prevista no artigo 1041.º, ' +
            'n.º 1, do Código Civil, de [20 % do total] €, num total de [total com a indemnização] €.',
          'Peço-lhe que pague este montante até [data], por transferência para o IBAN [o teu IBAN], ou que me contacte ' +
            'até essa data para combinarmos a forma de pagamento.',
          'Esta carta é a comunicação do montante em dívida, para os efeitos do artigo 14.º-A do Novo Regime do ' +
            'Arrendamento Urbano (Lei n.º 6/2006, de 27 de fevereiro). Se a dívida não for paga, reservo-me o direito de ' +
            'usar os meios que a lei me dá, incluindo, quando a lei o permitir, a resolução do contrato.',
        ],
        fecho: 'Com os melhores cumprimentos,',
        assinatura: '[Assinatura de cada senhorio]',
      } },
      { nota: 'Se há fiador', texto: 'Se o inquilino não paga nos 8 dias, tens 90 dias para notificar o fiador da mora e ' +
        'do que está em dívida. Sem essa notificação, não lhe podes exigir nada ({artigo 1041.º, n.os 5 e 6, do Código ' +
        'Civil|cc1041}). Para teres prova, envia-lhe uma carta com o mesmo conteúdo, também registada com aviso de ' +
        'receção.' },
      { nota: 'Esta carta não acaba o contrato', texto: 'É só o pedido da dívida. A carta da resolução é outra, tem forma ' +
        'própria e só é possível nos casos de {Quando podes acabar o contrato|#acabar-o-contrato}. Se mais tarde ' +
        'resolveres o contrato por esta falta, os 20 % deixam de ser devidos ({artigo 1041.º, n.º 1, do Código ' +
        'Civil|cc1041}).' },
      { app: { titulo: 'O que está em dívida, mês a mês', texto: 'Quando há mais do que uma renda por receber, ou uma ' +
        'paga só em parte, a ficha do contrato no Rendorium mostra-as mês a mês, cada uma com o seu valor, e o resto ' +
        'da que foi paga em parte como «em dívida». São os meses e os valores que escreves na carta.' } },
      { fonte: 'nrau14a', texto: 'Fonte principal: artigo 14.º-A do NRAU, Diário da República.' },
    ] },

    { id: 'acabar-o-contrato', titulo: 'Quando podes acabar o contrato', blocos: [
      { p: 'Acabar o contrato por incumprimento do inquilino chama-se resolução. Por falta de pagamento, a lei dá-te dois ' +
        'casos em que a resolução se faz por uma comunicação ao inquilino, sem tribunal ({artigo 1084.º, n.º 2, do Código ' +
        'Civil|cc1084}):' },
      { info: [
        'A mora dura há três meses ou mais, na renda ou nos encargos e despesas que são do inquilino ({artigo 1083.º, ' +
          'n.º 3, do Código Civil|cc1083}).',
        'O inquilino atrasou a renda mais de 8 dias, mais de quatro vezes em 12 meses, seguidas ou não ({artigo ' +
          '1083.º, n.º 4|cc1083}). Neste caso, só podes resolver se o avisaste por carta registada com aviso de receção, ' +
          'depois do terceiro atraso, de que é tua intenção acabar o contrato assim ({artigo 1083.º, n.º 6|cc1083}).',
      ] },
      { nota: 'Contar os três meses', texto: 'A lei fala numa mora igual ou superior a três meses ({artigo 1083.º, ' +
        'n.º 3|cc1083}): conta o tempo desde que a renda mais antiga por pagar se venceu, e não o número de rendas. Se ' +
        'essa renda se venceu a 8 de janeiro, os três meses só se completam em abril, mesmo com as rendas de fevereiro ' +
        'e de março também por pagar. Contar assim é o mais seguro. Se o que falta são partes de várias rendas, a forma ' +
        'de contar é discutível: confirma com um advogado ou um solicitador antes de resolveres o contrato.' },
      { grupo: 'Como se faz a comunicação', blocos: [
        { p: 'A comunicação diz, com os factos, a obrigação que o inquilino não cumpriu ({artigo 1084.º, n.º 2|cc1084}), ' +
          'e faz-se de uma destas formas ({artigo 9.º, n.º 7, do NRAU|nrau9}):' },
        { info: [
          'Por notificação avulsa, um pedido ao tribunal para notificar o inquilino.',
          'Em mão, por um advogado, um solicitador ou um agente de execução mandatado por ti, com o inquilino a assinar ' +
            'o original.',
          'Por carta registada com aviso de receção, assinada por ti, mas só se o contrato é escrito e fixa a ' +
            'morada para onde vão as cartas, o «domicílio convencionado».',
        ] },
        { p: 'Como a carta da dívida, a comunicação vai para todos os inquilinos ({artigo 11.º, n.º 4, do NRAU|nrau11}), ' +
          'para cada um dos cônjuges se a casa é a casa de morada de família ({artigo 12.º, n.º 1|nrau12}), e é ' +
          'assinada por todos os senhorios ({artigo 11.º, n.º 1|nrau11}). Se falta a assinatura de um senhorio, ou a ' +
          'comunicação a um dos cônjuges, a lei diz que a comunicação não produz efeitos ({artigo 11.º, n.º 1|nrau11}; ' +
          '{artigo 12.º, n.º 1|nrau12}). Se falta um dos inquilinos, a lei não diz o efeito: o seguro é ' +
          'não contares com ela. Nos dois casos, repete-a como deve ser, dentro do prazo para resolver ({artigo 1085.º, ' +
          'n.º 2, do Código Civil|cc1085}).' },
        { p: 'A forma errada pode deitar a resolução abaixo e atrasar tudo. É o passo em que vale a pena ter um advogado ' +
          'ou um solicitador.' },
      ] },
      { grupo: 'O mês que o inquilino ainda tem', blocos: [
        { p: 'No caso dos três meses, a resolução fica sem efeito se o inquilino pagar tudo no mês seguinte à ' +
          'comunicação ({artigo 1084.º, n.º 3|cc1084}): as rendas em atraso e a indemnização de 20 % ({artigo 1042.º, ' +
          'n.º 1, do Código Civil|cc1042}). Só o pode fazer uma vez em cada contrato ({artigo 1084.º, n.º 4|cc1084}). ' +
          'Se ele pagar só as rendas, sem os 20 %, fala com um advogado antes de avançares.' },
        { p: 'No caso dos atrasos repetidos, este mês não existe: pagar não desfaz a resolução ({artigo 1083.º, ' +
          'n.º 4|cc1083}).' },
        { p: 'Se a resolução se mantém, o inquilino tem de entregar a casa um mês depois dela, salvo outro prazo ' +
          'combinado ou fixado pelo tribunal ({artigo 1087.º do Código Civil|cc1087}).' },
      ] },
      { grupo: 'Não deixes passar o prazo', blocos: [
        { p: 'Nestes dois casos, a resolução tem de se fazer nos três meses seguintes a saberes do facto ({artigo 1085.º, ' +
          'n.º 2, do Código Civil|cc1085}). Numa falta que continua, o prazo não acaba antes de um ano depois de ela ' +
          'parar ({artigo 1085.º, n.º 3|cc1085}), mas como se aplica a uma dívida de rendas é discutível: na dúvida, age ' +
          'dentro dos três meses.' },
      ] },
      { grupo: 'E em tribunal?', blocos: [
        { p: 'A resolução também se pode pedir em tribunal ({artigo 1047.º do Código Civil|cc1047}), numa ação de despejo ' +
          '({artigo 14.º do NRAU|nrau14}). Aí, o inquilino evita a resolução se pagar ou depositar as rendas e os 20 % ' +
          'até ao fim do prazo da contestação, uma vez em cada contrato ({artigo 1048.º, n.os 1 e 2|cc1048}).' },
        { p: 'Com menos de três meses de mora, e fora dos atrasos repetidos, a resolução não se faz por comunicação: só um ' +
          'tribunal a pode decretar, se achar o incumprimento grave ({artigo 1083.º, n.º 2|cc1083}; {artigo 1084.º, ' +
          'n.º 1|cc1084}), e o resultado é incerto. Fala com um advogado antes.' },
      ] },
      { nota: 'Os três meses podem passar a dois', texto: 'Está no Parlamento uma proposta de lei que autoriza o Governo a ' +
        'mudar o regime do arrendamento. Uma das mudanças é baixar os três meses de mora para dois, e os atrasos ' +
        'repetidos para mais de três em 12 meses ou mais de quatro em 18 ({Proposta de Lei n.º 103/XVII|ppl103}). A 26 ' +
        'de dezembro de 2026 não é lei, e valem os três meses: a 30 de setembro, o Parlamento aprovou a ideia geral (a ' +
        'votação na generalidade), e a proposta está numa comissão, à espera da discussão artigo a artigo (a ' +
        'especialidade). Depois faltam essa votação, a votação final, a assinatura do Presidente da República, a publicação e a lei que o Governo fizer com essa autorização. ' +
        'Se a lei mudar, este guia muda.' },
      { fonte: 'cc1083', texto: 'Fonte principal: artigos 1083.º e 1084.º do Código Civil, Diário da República.' },
    ] },

    { id: 'despejo', titulo: 'O despejo, se o inquilino não sai', intro: [
      'Resolvido o contrato, se o inquilino não entrega a casa, o caminho é o procedimento especial de despejo, no Balcão ' +
        'do Arrendatário e do Senhorio, o BAS. Até 2024 chamava-se Balcão Nacional do Arrendamento.',
    ], seccoes: [
      { id: 'como-funciona', titulo: 'Como funciona o pedido', blocos: [
        { p: 'O procedimento especial de despejo serve para quando o inquilino não sai na data que a lei prevê, seja uma ' +
          'casa, uma loja ou um escritório ({artigo 15.º, n.º 1, do NRAU|nrau15}). Corre no BAS, com competência em ' +
          'todo o país ({artigo 15.º-A|nrau15a}; {Decreto-Lei n.º 1/2013, artigo 2.º|dl1}). O BAS juntou o antigo ' +
          'Balcão Nacional do Arrendamento e o serviço de injunção em matéria de arrendamento ({Portaria ' +
          'n.º 50/2024|p50}).' },
        { p: 'O que juntas ao pedido, numa resolução por falta de pagamento:' },
        { doc: [
          'O contrato de arrendamento e o comprovativo da comunicação da resolução ({artigo 15.º, n.º 2, alínea ' +
            'e)|nrau15}). Se a comunicação não chegou ao inquilino, o procedimento também é possível ({artigo 15.º, ' +
            'n.º 4|nrau15}).',
          'O comprovativo do imposto do selo do contrato, ou do IRS ou IRC dos últimos quatro anos com as rendas desta ' +
            'casa, salvo se o contrato for mais recente ({artigo 15.º-B, n.º 2, alínea h)|nrau15b}). Sem o selo pago ' +
            'nem as rendas declaradas, o procedimento não se pode usar ({artigo 15.º, n.º 5|nrau15}).',
          'A carta com o montante em dívida, se queres pedir também as rendas em atraso ({artigo 15.º, n.º 6|nrau15}; ' +
            '{Decreto-Lei n.º 1/2013, artigo 5.º, n.º 2|dl1}).',
          'O IBAN de uma conta tua, com o comprovativo ({artigo 15.º-B, n.º 2, alínea l)|nrau15b}).',
        ] },
        { info: [
          'No pedido indicas o agente de execução ou o notário que vai fazer a desocupação ({artigo 15.º-B, n.º 2, ' +
            'alínea j)|nrau15b}).',
          'Com vários inquilinos, ou se a casa é a casa de morada de família, o pedido vai contra todos os inquilinos e ' +
            'os dois cônjuges ({artigo 15.º-B, n.º 3|nrau15b}).',
          'Podes apresentá-lo tu, em linha, na Área de Serviços Digitais dos Tribunais, com o Cartão de Cidadão ou a ' +
            'Chave Móvel Digital, ou em papel numa secretaria de um tribunal ({Portaria n.º 49/2024, artigos 2.º e ' +
            '3.º|p49}).',
          'Só conta como apresentado no dia em que pagas a taxa de justiça, ou juntas o pedido de apoio judiciário ' +
            '({Portaria n.º 49/2024, artigo 6.º|p49}).',
        ] },
        { p: 'A comunicação da resolução e o pedido são onde mais se erra. Se o contrato não é escrito, ou se não tens a ' +
          'certeza de que a comunicação foi feita como a lei pede, fala com um advogado ou um solicitador antes de ' +
          'avançar.' },
      ] },
      { id: 'o-que-acontece', titulo: 'O que acontece depois', blocos: [
        { info: [
          'O BAS notifica o inquilino para, em 15 dias, sair da casa e pagar o que pediste, ou opor-se ({artigo 15.º-D, ' +
            'n.º 1, do NRAU|nrau15d}).',
          'Para se opor, ele paga a taxa de justiça e uma caução das rendas em atraso, até seis rendas, salvo se tiver ' +
            'apoio judiciário. Sem isso, a oposição conta como não feita ({artigo 15.º-F, n.os 5 e 6|nrau15f}). E precisa ' +
            'de advogado ({artigo 15.º-S, n.º 3|nrau15s}).',
          'Sem oposição, ou se ele não paga as rendas que se vão vencendo, o processo vai logo ao juiz, que decide a ' +
            'entrada imediata na casa e também o pedido das rendas ({artigo 15.º-EA, n.os 1 e 3|nrau15ea}; {artigo 15.º, ' +
            'n.º 10|nrau15}).',
          'Com oposição, o processo vai a tribunal, e daí em diante os dois lados precisam de advogado ({artigo 15.º-S, ' +
            'n.º 4|nrau15s}). A audiência faz-se nos 20 dias seguintes. Se a oposição perde, o inquilino tem 30 dias ' +
            'para entregar a casa ({artigo 15.º-I, n.os 1 e 11|nrau15i}).',
          'O procedimento é urgente ({artigo 15.º-S, n.º 10|nrau15s}).',
        ] },
        { grupo: 'A entrega da casa', blocos: [
          { p: 'Com a autorização do juiz, é o agente de execução ou o notário que toma posse da casa. Pode pedir a ajuda ' +
            'da polícia para abrir a porta e mudar a fechadura, e só entre as 7 e as 21 horas ({artigo 15.º-J, n.os 1, ' +
            '3 e 4, do NRAU|nrau15j}).' },
          { p: 'Os bens que ficarem são arrolados, e o inquilino tem 15 dias para os levar; depois, consideram-se ' +
            'abandonados ({artigo 15.º-K|nrau15k}).' },
          { p: 'A decisão que manda sair e condena nas rendas em atraso serve para as cobrar numa execução ({artigo ' +
            '15.º-J, n.º 5|nrau15j}).' },
        ] },
        { grupo: 'Quando a saída pode esperar', blocos: [
          { p: 'Numa casa de habitação, o inquilino pode pedir que a saída seja adiada, por razões sociais imperiosas, ' +
            'se a falta de pagamento se deve a carência de meios ou se tem uma deficiência com incapacidade acima de ' +
            '60 % ({artigo 15.º-M do NRAU|nrau15m}; {artigo 864.º do Código de Processo Civil|cpc864}). Decide o ' +
            'tribunal. O adiamento não passa de cinco meses e, no caso da carência de meios, as rendas desse tempo são ' +
            'pagas pelo Fundo de Socorro Social da Segurança Social ({artigos 864.º, n.º 3, e 865.º, n.º 4|cpc864}).' },
          { p: 'Se o inquilino recebe certas prestações sociais, como as de desemprego ou o rendimento social de ' +
            'inserção, o BAS deteta-o e avisa a câmara municipal, e a notificação diz-lhe a que serviços públicos se ' +
            'pode dirigir ({Portaria n.º 50/2024, artigos 2.º a 5.º|p50}).' },
        ] },
      ] },
      { id: 'rendas-pelo-estado', titulo: 'As rendas pagas pelo Estado', blocos: [
        { p: 'Desde 1 de janeiro de 2024 ({Lei n.º 56/2023, artigo 54.º, n.º 3|lei56a54}), o Estado paga as rendas que se ' +
          'vencem depois de acabar o prazo da oposição, quando tudo isto se junta ({artigo 15.º-LA, n.º 1, do ' +
          'NRAU|nrau15la}). Não são as rendas em atraso de antes: essas continuam a ser dívida do inquilino.' },
        { info: [
          'É uma casa arrendada para habitação, e a resolução foi pela falta de pagamento.',
          'Pediste as rendas em atraso no próprio procedimento ({artigo 15.º, n.º 6|nrau15}).',
          'O inquilino não pagou tudo no mês que a lei lhe dá ({artigo 1084.º, n.º 3, do Código Civil|cc1084}).',
          'O inquilino continua na casa.',
        ] },
        { p: 'O Instituto da Habitação e da Reabilitação Urbana (IHRU) paga para a conta que indicaste no pedido ({artigo 15.º-LA, n.º 2|nrau15la}; {Portaria ' +
          'n.º 49/2024, artigo 10.º|p49}), até 1,5 vezes a remuneração mínima mensal garantida, o salário mínimo, por ' +
          'mês, e 9 vezes no total ({artigo 15.º-LA, n.º 6|nrau15la}). Depois de receberes, já não podes ' +
          'desistir do procedimento ({artigo 15.º-LA, n.º 8|nrau15la}).' },
      ] },
      { id: 'o-que-mudou', titulo: 'O que mudou em 2024, e o que pode mudar', blocos: [
        { p: 'A {Lei n.º 56/2023|lei56a54} mudou o despejo a partir de 4 de fevereiro de 2024 ({artigo 54.º, n.º 1|lei56a54}):' },
        { info: [
          'O Balcão Nacional do Arrendamento passou a ser o Balcão do Arrendatário e do Senhorio ({artigo 15.º-A do ' +
            'NRAU|nrau15a}).',
          'Sem oposição, quem decide a entrada na casa é o juiz ({artigo 15.º-EA|nrau15ea}).',
        ] },
        { p: 'Um mês antes, a 1 de janeiro de 2024, começou a garantia do Estado (vê {As rendas pagas pelo ' +
          'Estado|#rendas-pelo-estado}). A 16 de fevereiro de 2024, a {Portaria n.º 50/2024|p50} fez a notificação ' +
          'dizer ao inquilino a que serviços sociais se pode dirigir.' },
        { p: 'Os três meses de mora e os oito dias não mudaram: os {artigos 1041.º|cc1041} e {1083.º do Código ' +
          'Civil|cc1083} não mudam desde 2019. A {Proposta de Lei n.º 103/XVII|ppl103} quer baixar os três meses para ' +
          'dois, mas a 26 de dezembro de 2026 não é lei: está no Parlamento, à espera da discussão artigo a artigo.' },
      ] },
      { id: 'acao-em-tribunal', titulo: 'A ação de despejo em tribunal', blocos: [
        { p: 'A ação de despejo é o processo comum, para os casos em que a lei manda ir a tribunal ({artigo 14.º, n.º 1, ' +
          'do NRAU|nrau14}): por exemplo, para resolver o contrato por um incumprimento que não seja um dos dois casos ' +
          'de {Quando podes acabar o contrato|#acabar-o-contrato} ({artigo 1084.º, n.º 1, do Código Civil|cc1084}). É um ' +
          'processo em tribunal: fala com um advogado.' },
        { info: [
          'Enquanto a ação corre, o inquilino tem de pagar ou depositar as rendas que se vão vencendo ({artigo 14.º, ' +
            'n.º 3|nrau14}).',
          'Se deixar de pagar dois meses ou mais, é notificado para pagar em 10 dias, e, se não o fizer, podes pedir o ' +
            'despejo imediato ({artigo 14.º, n.os 4 e 5|nrau14}).',
        ] },
      ] },
    ] },

    { id: 'cobrar-a-divida', titulo: 'Cobrar a dívida', blocos: [
      { p: 'Despejar e cobrar são coisas diferentes: o inquilino pode sair e deixar a dívida. Os caminhos para a cobrar:' },
      { info: [
        'A execução: o contrato, com o comprovativo da carta do montante em dívida, é título executivo para as rendas, ' +
          'os encargos e as despesas em atraso, e com ele pedes a cobrança em tribunal sem uma ação antes ({artigo ' +
          '14.º-A do NRAU|nrau14a}). Os 20 % não entram neste título.',
        'No procedimento especial de despejo: se pediste as rendas lá, a decisão do juiz serve para as executar ' +
          '({artigo 15.º-J, n.º 5, do NRAU|nrau15j}).',
        'A injunção: para dívidas de um contrato até 15 000 €, é a providência que dá força executiva a um ' +
          'requerimento ({Decreto-Lei n.º 269/98, artigo 1.º e artigo 7.º do anexo|dl269}).',
      ] },
      { grupo: 'O fiador', blocos: [
        { p: 'A fiança cobre a renda e as consequências da mora do inquilino ({artigo 634.º do Código Civil|cc634}), mas ' +
          'só a podes exigir depois de notificares o fiador nos 90 dias que a lei dá ({artigo 1041.º, n.os 5 e ' +
          '6|cc1041}).' },
        { p: 'O fiador pode recusar pagar enquanto não cobrares primeiro pelos bens do inquilino, a não ser que tenha ' +
          'renunciado a isso ou se tenha obrigado como principal pagador ({artigos 638.º e 640.º|cc638}). Vê o que diz ' +
          'o teu contrato.' },
      ] },
      { p: 'As rendas prescrevem em cinco anos ({artigo 310.º, alínea b), do Código Civil|cc310}). Para escolher o ' +
        'caminho e saber se compensa, fala com um advogado ou um solicitador.' },
    ] },

    { id: 'erros-a-evitar', titulo: 'O que nunca deves fazer', blocos: [
      { p: 'A lei proíbe fazer justiça pelas próprias mãos ({artigo 1.º do Código de Processo Civil|cpc1}). A força só é ' +
        'lícita quando é impossível recorrer a tempo aos tribunais e à polícia ({artigo 336.º do Código Civil|cc336}), ' +
        'e uma renda em atraso não é esse caso. Por isso:' },
      { info: [
        'Não cortes a água, a luz nem o gás. É assédio no arrendamento ({artigo 13.º-A do NRAU|nrau13a}): o inquilino ' +
          'pode intimar-te a repor a ligação e, passados os 30 dias que a lei te dá, exigir-te 20 € por cada dia a mais, ' +
          '30 € se ele tem 65 anos ou mais ou uma deficiência de 60 % ou mais ({artigo 13.º-B, n.os 1 e 4 a 6|nrau13b}).',
        'Não mudes a fechadura nem entres na casa sem o consentimento dele. Durante o contrato, não podes fazer nada ' +
          'que impeça ou diminua o uso da casa ({artigo 1037.º do Código Civil|cc1037}). E entrar sem consentimento na ' +
          'habitação de outra pessoa é crime, com pena de prisão até 1 ano, ou até 3 com arrombamento ou chave falsa ' +
          '({artigo 190.º do Código Penal|cp190}). No despejo, quem muda a fechadura é o agente de execução ou o ' +
          'notário ({artigo 15.º-J, n.º 3, do NRAU|nrau15j}).',
        'Não leves nem deites fora as coisas dele. No despejo, os bens são arrolados e ele tem 15 dias para os levar ' +
          '({artigo 15.º-K do NRAU|nrau15k}).',
        'Não ameaces nem cries um ambiente intimidativo ou hostil para ele sair: também é assédio ({artigo ' +
          '13.º-A|nrau13a}).',
        'Não envies a resolução por uma carta simples ou por email: tem a forma do {artigo 9.º, n.º 7, do NRAU|nrau9}.',
        'Não deixes passar os prazos: três meses para resolver ({artigo 1085.º do Código Civil|cc1085}) e cinco anos ' +
          'para cobrar ({artigo 310.º|cc310}).',
        'Não deixes o contrato fora das Finanças: sem o selo pago nem as rendas declaradas, não há procedimento especial ' +
          'de despejo ({artigo 15.º, n.º 5, do NRAU|nrau15}).',
        'Não uses o procedimento sem fundamento: respondes pelos danos e pagas uma multa de pelo menos 10 vezes a taxa ' +
          'de justiça ({artigo 15.º-R|nrau15r}).',
      ] },
      { fonte: 'nrau13a', texto: 'Fonte principal: artigo 13.º-A do NRAU, Diário da República.' },
    ] },

    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este guia é', paragrafos: [
    'Este guia diz o que a lei diz a 3 de dezembro de 2026, com a fonte de cada regra. Não é aconselhamento: não ' +
      'conhece o teu contrato nem o teu inquilino. Antes de resolveres o contrato ou de pedires o despejo, e sempre que o ' +
      'contrato é anterior ao NRAU, de junho de 2006, não é escrito ou tem cláusulas que não percebes, confirma o teu ' +
      'caso com um advogado ou ' +
      'um solicitador.',
  ] },
  fecho: { titulo: 'As rendas em dia, os atrasos à vista', texto: 'Cria conta no Rendorium e adiciona os teus ' +
    'contratos: cada renda fica por confirmar na data, passa a «Em atraso» se não chegar, recebes um email no dia em ' +
    'que isso acontece, e a ficha do contrato mostra o que está por receber, mês a mês. É grátis.' },
  fontes: [
    { id: 'cc1041', nome: 'Diário da República, Código Civil, artigo 1041.º (mora do inquilino), versão consolidada', url: noArtigo(CC, 'Artigo 1041.º', '(Mora do locatário)') },
    { id: 'cc1042', nome: 'Diário da República, Código Civil, artigo 1042.º (cessação da mora), versão consolidada', url: noArtigo(CC, 'Artigo 1042.º', 'Cessação da mora') },
    { id: 'cc1039', nome: 'Diário da República, Código Civil, artigo 1039.º (tempo e lugar do pagamento), versão consolidada', url: noArtigo(CC, 'Artigo 1039.º', '(Tempo e lugar do pagamento)') },
    { id: 'cc1075', nome: 'Diário da República, Código Civil, artigo 1075.º (o vencimento da renda), versão consolidada', url: noArtigo(CC, 'Artigo 1075.º', 'Disposições gerais') },
    { id: 'cc805', nome: 'Diário da República, Código Civil, artigo 805.º (momento da constituição em mora), versão consolidada', url: noArtigo(CC, 'Artigo 805.º', '(Momento da constituição em mora)') },
    { id: 'cc806', nome: 'Diário da República, Código Civil, artigo 806.º (os juros de mora), versão consolidada', url: noArtigo(CC, 'Artigo 806.º', '(Obrigações pecuniárias)') },
    { id: 'p291', nome: 'Diário da República, Portaria n.º 291/2003, de 8 de abril: a taxa dos juros legais, 4 %', url: DR + 'detalhe/portaria/291-2003-223663' },
    { id: 'cc812', nome: 'Diário da República, Código Civil, artigo 812.º (redução da cláusula penal), versão consolidada', url: noArtigo(CC, 'Artigo 812.º', '(Redução equitativa da cláusula penal)') },
    { id: 'cc310', nome: 'Diário da República, Código Civil, artigo 310.º (prescrição de cinco anos), versão consolidada', url: noArtigo(CC, 'Artigo 310.º', '(Prescrição de cinco anos)') },
    { id: 'cc1083', nome: 'Diário da República, Código Civil, artigo 1083.º (fundamento da resolução), versão consolidada', url: noArtigo(CC, 'Artigo 1083.º', 'Fundamento da resolução') },
    { id: 'cc1084', nome: 'Diário da República, Código Civil, artigo 1084.º (como opera a resolução), versão consolidada', url: noArtigo(CC, 'Artigo 1084.º', 'Modo de operar') },
    { id: 'cc1085', nome: 'Diário da República, Código Civil, artigo 1085.º (caducidade do direito de resolução), versão consolidada', url: noArtigo(CC, 'Artigo 1085.º', 'Caducidade do direito de resolução') },
    { id: 'cc1087', nome: 'Diário da República, Código Civil, artigo 1087.º (desocupação), versão consolidada', url: noArtigo(CC, 'Artigo 1087.º', 'Desocupação') },
    { id: 'cc1047', nome: 'Diário da República, Código Civil, artigo 1047.º (resolução judicial ou extrajudicial), versão consolidada', url: noArtigo(CC, 'Artigo 1047.º', 'Resolução') },
    { id: 'cc1048', nome: 'Diário da República, Código Civil, artigo 1048.º (falta de pagamento da renda), versão consolidada', url: noArtigo(CC, 'Artigo 1048.º', '(Falta de pagamento da renda ou aluguer)') },
    { id: 'cc1037', nome: 'Diário da República, Código Civil, artigo 1037.º (atos que impedem o gozo da casa), versão consolidada', url: noArtigo(CC, 'Artigo 1037.º', '(Actos que impedem ou diminuem o gozo da coisa)') },
    { id: 'cc336', nome: 'Diário da República, Código Civil, artigo 336.º (ação direta), versão consolidada', url: noArtigo(CC, 'Artigo 336.º', '(Acção directa)') },
    { id: 'cc634', nome: 'Diário da República, Código Civil, artigo 634.º (obrigação do fiador), versão consolidada', url: noArtigo(CC, 'Artigo 634.º', '(Obrigação do fiador)') },
    { id: 'cc638', nome: 'Diário da República, Código Civil, artigos 638.º a 640.º (benefício da excussão), versão consolidada', url: noArtigo(CC, 'Artigo 638.º', '(Benefício da excussão)') },
    { id: 'nrau9', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 9.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 9.º', 'Forma da comunicação') },
    { id: 'nrau10', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 10.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 10.º', 'Vicissitudes') },
    { id: 'nrau11', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 11.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 11.º', 'Pluralidade de senhorios ou de arrendatários') },
    { id: 'nrau12', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 12.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 12.º', 'Casa de morada de família') },
    { id: 'nrau13a', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 13.º-A (proibição de assédio), versão consolidada', url: noArtigo(NRAU, 'Artigo 13.º-A', 'Proibição de assédio') },
    { id: 'nrau13b', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 13.º-B (intimação para tomar providências), versão consolidada', url: noArtigo(NRAU, 'Artigo 13.º-B', 'Intimação para tomar providências') },
    { id: 'nrau14', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 14.º (ação de despejo), versão consolidada', url: noArtigo(NRAU, 'Artigo 14.º', 'Acção de despejo') },
    { id: 'nrau14a', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 14.º-A (título para pagamento de rendas), versão consolidada', url: noArtigo(NRAU, 'Artigo 14.º-A', 'Título para pagamento de rendas, encargos ou despesas') },
    { id: 'nrau15', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º (procedimento especial de despejo), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º', 'Procedimento especial de despejo') },
    { id: 'nrau15a', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-A (Balcão do Arrendatário e do Senhorio), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-A', 'Balcão do Arrendatário e do Senhorio') },
    { id: 'nrau15b', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-B (o requerimento de despejo), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-B', 'Apresentação, forma e conteúdo do requerimento de despejo') },
    { id: 'nrau15d', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-D (a notificação), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-D', 'Finalidade, conteúdo e efeito da notificação') },
    { id: 'nrau15ea', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-EA (não oposição), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-EA', 'Não oposição ao procedimento') },
    { id: 'nrau15f', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-F (oposição), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-F', 'Oposição') },
    { id: 'nrau15i', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-I (audiência e sentença), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-I', 'Audiência de julgamento e sentença') },
    { id: 'nrau15j', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-J (desocupação e rendas em atraso), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-J', 'Desocupação do locado e pagamento das rendas em atraso') },
    { id: 'nrau15k', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-K (destino dos bens), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-K', 'Destino dos bens') },
    { id: 'nrau15la', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-LA (garantia de pagamento), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-LA', 'Garantia de pagamento') },
    { id: 'nrau15m', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-M (suspensão da desocupação), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-M', 'Suspensão da desocupação do locado') },
    { id: 'nrau15r', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-R (uso indevido do procedimento), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-R', 'Uso indevido ou abusivo do procedimento') },
    { id: 'nrau15s', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-S (disposições finais), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-S', 'Disposições finais') },
    { id: 'lei56a54', nome: 'Diário da República, Lei n.º 56/2023, de 6 de outubro, artigo 54.º: a produção de efeitos, versão consolidada', url: noArtigo(LEI56, 'Artigo 54.º', 'Produção de efeitos') },
    { id: 'dl1', nome: 'Diário da República, Decreto-Lei n.º 1/2013, de 7 de janeiro, artigo 2.º: o Balcão do Arrendatário e do Senhorio, versão consolidada', url: noArtigo(DL1, 'Artigo 2.º', 'Balcão do Arrendatário e do Senhorio') },
    { id: 'p49', nome: 'Diário da República, Portaria n.º 49/2024, de 15 de fevereiro: o Balcão do Arrendatário e do Senhorio, versão consolidada', url: noArtigo(P49, 'Artigo 3.º', 'Apresentação do procedimento pelo requerente') },
    { id: 'p50', nome: 'Diário da República, Portaria n.º 50/2024, de 15 de fevereiro: os inquilinos em carência de meios no procedimento especial de despejo', url: DR + 'detalhe/portaria/50-2024-852762918' },
    { id: 'cpc864', nome: 'Diário da República, Código de Processo Civil, artigos 864.º e 865.º (diferimento da desocupação), versão consolidada', url: noArtigo(CPC, 'Artigo 864.º', 'Diferimento da desocupação de imóvel arrendado para habitação') },
    { id: 'cpc1', nome: 'Diário da República, Código de Processo Civil, artigo 1.º (proibição de autodefesa), versão consolidada', url: noArtigo(CPC, 'Artigo 1.º', 'Proibição de autodefesa') },
    { id: 'cp190', nome: 'Diário da República, Código Penal, artigo 190.º (violação de domicílio), versão consolidada', url: noArtigo(CP, 'Artigo 190.º', 'Violação de domicílio ou perturbação da vida privada') },
    { id: 'dl269', nome: 'Diário da República, Decreto-Lei n.º 269/98, de 1 de setembro: a injunção, versão consolidada', url: noArtigo(DL269, 'Artigo 1.º', 'Procedimentos especiais') },
    { id: 'ppl103', nome: 'Assembleia da República, Proposta de Lei n.º 103/XVII: a autorização para alterar o regime do arrendamento urbano', url: 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=377135' },
  ],
  calculadora: null,
};
