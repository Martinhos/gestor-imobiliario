/* O guia «Acabar o contrato: oposição à renovação e denúncia», em público
   (/guias/acabar-o-contrato, KAN-201).
   ---------------------------------------
   Um senhorio que pesquisa «oposição à renovação pelo senhorio», «denúncia
   do contrato de arrendamento a termo certo pelo senhorio», «inquilino com
   mais de 65 anos» ou «minuta de denúncia» chega aqui, e o guia segue a
   pergunta que ele tem: 1. qual é o caminho (oposição num contrato com prazo
   certo, denúncia num de duração indeterminada), 2. a oposição à renovação
   (os prazos pela duração, a primeira renovação e os três anos, o inquilino
   que sai antes, o que mudou em 2019 e o que pode mudar), 3. a carta (a
   forma, quem assina e quem recebe, a carta que volta para trás, a minuta),
   4. a denúncia (com cinco anos de aviso, para habitação, para obras),
   5. os casos protegidos (65 anos ou mais e deficiência, nos contratos
   antigos, e o adiamento no despejo), 6. se o inquilino não sai — e as
   fontes oficiais no fim. É informação, não uma função da app: a app diz,
   em cada contrato com data de fim, até que dia a carta tem de chegar e
   avisa nos prazos (prazos.js:pzOposicao, contrato.js:ctFraseDoPrazo), e é
   isso que as chamadas à app dizem; nunca escreve, envia nem trata do
   despejo.

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-07 (scope
   kanban-12-07, folha 1.6; as citações à letra em
   .unlazy/kanban-12-07/folha-1.6/pesquisa.md):
   - o Código Civil no DR, versão consolidada: artigos 1079.º a 1081.º (as
     formas e os efeitos da cessação), 1094.º a 1104.º (os contratos com
     prazo certo e de duração indeterminada, a oposição e a denúncia),
     1110.º (o não habitacional, só de passagem), 1045.º, 1051.º e 1056.º (a
     restituição, a caducidade, a renovação por ficar), 224.º (a carta conta
     quando chega) e 336.º (a ação direta). A última alteração dos artigos
     1096.º, 1097.º, 1101.º, 1103.º e 1104.º é a Lei n.º 13/2019; a Lei
     n.º 56/2023 não lhes mexeu (as notas do DR);
   - o NRAU (Lei n.º 6/2006) no DR, versão consolidada: artigos 9.º a 12.º
     (as comunicações), 15.º e 15.º-M (o despejo, o adiamento), 26.º a 28.º
     e 36.º (os contratos antigos e os inquilinos com 65 anos ou mais ou com
     deficiência; o 26.º, n.º 5, tira a proteção da denúncia para habitação
     depois da transmissão por morte para um filho ou enteado, KAN-358), 59.º (a aplicação no tempo) e 65.º, n.º 2 (entrou em
     vigor 120 dias depois de publicado a 27 de fevereiro de 2006, no fim de
     junho: o DR diz 27 nas notas do Código Civil e 28 nas do NRAU, por isso
     o guia não fixa o dia; KAN-432);
   - a Lei n.º 13/2019, versão consolidada (artigos 2.º e 14.º), o Código de
     Processo Civil (artigos 1.º, 864.º e 865.º) e o Código do Imposto do
     Selo (artigo 60.º);
   - o Parlamento: a Proposta de Lei n.º 103/XVII, que acaba com a regra dos
     três anos e baixa os cinco anos da denúncia para três, ainda na
     especialidade a 7 de dezembro de 2026. Se a lei sair, as secções
     «os-tres-anos», «o-que-pode-mudar» e «com-aviso», a resposta curta e as
     perguntas são as primeiras coisas a rever.
   A carta (minuta) é a da oposição à renovação (artigo 1097.º, n.º 1), só
   com o que a lei pede: a identificação do contrato, a oposição e a data em
   que o contrato acaba. A denúncia para habitação ou para obras tem
   requisitos próprios, e o guia manda fazê-la com um advogado ou um
   solicitador. O Martinho verifica o guia antes de promover, como os
   outros. Escrito por tu, como o resto da casa. */

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CC = DR + 'legislacao-consolidada/decreto-lei/1966-34509075';
const NRAU = DR + 'legislacao-consolidada/lei/2006-34578375';
const LEI13 = DR + 'legislacao-consolidada/lei/2019-119397731';
const CPC = DR + 'legislacao-consolidada/lei/2013-34580575';
const CIS = DR + 'legislacao-consolidada/lei/1999-34540175';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo; as epígrafes antigas do
   Código Civil vêm entre parênteses e na ortografia antiga, como no DR).
   Recebe: doc — o endereço; titulo — «Artigo 1097.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

export const GUIA = {
  slug: 'acabar-o-contrato',
  h1: 'Acabar o contrato: oposição à renovação e denúncia',
  descricao: 'Queres acabar o arrendamento? A oposição à renovação e a denúncia pelo senhorio, os prazos de aviso, a ' +
    'carta e os inquilinos que a lei protege.',
  nomeCurto: 'Acabar o contrato',
  chapeu: 'Guia · Arrendamento',
  sub: 'Quando e como podes acabar um contrato de arrendamento sem culpa do inquilino: a oposição à renovação, a ' +
    'denúncia, os prazos e a carta, com o artigo da lei de cada regra.',
  paraQuem: 'Senhorios com uma casa arrendada para habitação em Portugal que querem que o contrato acabe no fim do ' +
    'prazo, ou acabar um contrato sem prazo. As regras são as do Código Civil para o arrendamento para habitação ' +
    '({artigo 1094.º do Código Civil|cc1094}).',
  publicado: '2026-12-07',
  revisto: '2026-12-07',
  intro: 'Um contrato de arrendamento não acaba só porque queres. Num contrato com prazo, impedes que ele se renove, ' +
    'com uma carta que tem de chegar a tempo. Num contrato sem prazo, só o podes denunciar nos casos que a lei dá. ' +
    'Este guia mostra os dois caminhos, os prazos de cada um e a carta, com a ligação para cada artigo no Diário da ' +
    'República.',
  resposta: 'Num contrato com prazo certo, o senhorio não o pode acabar a meio só porque quer: pode opor-se à ' +
    'renovação, com uma carta que tem de chegar ao inquilino pelo menos 240, 120 ou 60 dias antes do fim do prazo, ' +
    'conforme a duração, ou um terço dela nos contratos de menos de seis meses ({artigo 1097.º do Código Civil|cc1097}). ' +
    'Na primeira renovação, a oposição só produz efeitos quando o contrato faz três anos. Num contrato sem prazo, o ' +
    'senhorio denuncia-o com cinco anos de aviso, ou com seis meses para ir viver para a casa, ele ou um filho, ou para ' +
    'obras profundas, nas condições da lei ({artigos 1101.º e 1103.º|cc1101}). Nos contratos antigos, um inquilino com ' +
    '65 anos ou mais, ou com deficiência, pode estar protegido.',
  perguntas: [
    { p: 'Com quanto tempo de antecedência o senhorio tem de avisar que não renova o contrato?',
      r: 'Depende da duração do contrato, ou da renovação, que está a acabar: 240 dias se for de seis anos ou mais, 120 ' +
        'dias de um ano a menos de seis, 60 dias de seis meses a menos de um ano, e um terço da duração se for mais ' +
        'curta ({artigo 1097.º, n.os 1 e 2, do Código Civil|cc1097}). Contam-se para trás a partir do fim do prazo, e a ' +
        'carta tem de chegar ao inquilino até esse dia ({artigo 224.º, n.º 1|cc224}).' },
    { p: 'O senhorio pode denunciar um contrato de arrendamento com prazo certo?',
      r: 'A meio do prazo, só porque quer, não. Num contrato com prazo certo, a lei dá ao senhorio a oposição à ' +
        'renovação, no fim do prazo ({artigo 1097.º do Código Civil|cc1097}); a denúncia pelo senhorio é dos contratos ' +
        'de duração indeterminada ({artigo 1101.º|cc1101}). O contrato também acaba por acordo, ou por resolução se o ' +
        'inquilino não cumprir ({artigo 1079.º|cc1079}), e o contrato não pode afastar estas regras, salvo onde a lei ' +
        'o permite ({artigo 1080.º|cc1080}).' },
    { p: 'O senhorio pode opor-se à renovação se o inquilino tem mais de 65 anos?',
      r: 'Num contrato feito depois do NRAU, que entrou em vigor no fim de junho de 2006 ({artigo 65.º, n.º 2, do ' +
        'NRAU|nrau65}), o {artigo 1097.º do Código Civil|cc1097} não faz exceção pela idade nem ' +
        'pela deficiência. Nos contratos antigos é diferente: num contrato de duração limitada do tempo do RAU, se a 13 ' +
        'de fevereiro de 2019 o inquilino morava na casa há mais de 20 anos e tinha 65 anos ou mais, ou uma deficiência ' +
        'de 60 % ou mais, o senhorio só se pode opor à renovação para demolição ou obras profundas ({Lei n.º 13/2019, ' +
        'artigo 14.º, n.º 3|lei13a14}). Vê {os outros casos|#casos-protegidos}.' },
    { p: 'O que acontece se o senhorio não avisar a tempo?',
      r: 'O contrato renova-se no fim do prazo, por um período igual ao do contrato, ou de três anos se o contrato for ' +
        'mais curto, salvo se o contrato disser outra coisa ({artigo 1096.º, n.º 1, do Código Civil|cc1096}). A ' +
        'oposição fica para o fim dessa renovação, com a antecedência que ela pede ({artigo 1097.º|cc1097}).' },
    { p: 'Como se envia a carta de oposição à renovação?',
      r: 'Por escrito, assinada por ti, por carta registada com aviso de receção para a casa arrendada, ou entregue em ' +
        'mão com o inquilino a assinar a tua cópia ({artigo 9.º, n.os 1, 2 e 6, do NRAU|nrau9}). Vai para todos os ' +
        'inquilinos e é assinada por todos os senhorios ({artigo 11.º, n.os 1 e 4|nrau11}). Se voltar para trás, a lei ' +
        'manda enviar outra 30 a 60 dias depois ({artigo 10.º, n.os 2 e 3|nrau10}): envia a primeira com folga.' },
    { p: 'O inquilino pode sair antes do fim depois da carta do senhorio?',
      r: 'Pode. Depois de te opores à renovação, o inquilino pode acabar o contrato a qualquer momento, com pelo menos ' +
        '30 dias de aviso ({artigo 1098.º, n.º 4, do Código Civil|cc1098}). A saída produz efeitos no fim de um mês do ' +
        'calendário, a contar da comunicação ({artigo 1098.º, n.º 5|cc1098}).' },
    { p: 'Posso acabar o contrato de arrendamento para ir viver para a casa?',
      r: 'Num contrato sem prazo, sim, salvo num contrato de antes do NRAU, que entrou em vigor no fim de junho de ' +
        '2006 ({artigo 65.º, n.º 2, do NRAU|nrau65}), com um inquilino de 65 anos ou mais ou ' +
        'com uma das incapacidades da lei, protegido enquanto o contrato não passar, por morte, para um filho ou ' +
        'enteado depois do NRAU ({os casos protegidos|#casos-protegidos}; {artigo 26.º, n.º 5|nrau26}): é a denúncia para ' +
        'habitação, ' +
        'tua ou de um filho, com seis meses de aviso, o ' +
        'fundamento escrito na carta e um ano de renda pago ao inquilino, se tens a casa há mais de dois anos, ou a ' +
        'recebeste por herança, e quem vai lá viver, tu ou o teu filho, não tem há mais de um ano casa própria que ' +
        'lhe sirva no mesmo concelho, ou, em Lisboa e no Porto, nesses concelhos e nos que fazem fronteira com eles ({artigos 1101.º, 1102.º e 1103.º do Código Civil|cc1102}). Num contrato com prazo certo, é o ' +
        'que deixa a oposição à primeira renovação valer antes dos três anos ({artigo 1097.º, n.º 4|cc1097}). Em ' +
        'ambos, a casa tem de ter esse uso em três meses e por dois anos ({artigo 1103.º, n.º 5|cc1103}).' },
  ],
  partes: [
    { id: 'qual-o-caminho', titulo: 'Oposição ou denúncia: qual é o teu caso', blocos: [
      { p: 'Um arrendamento acaba de uma destas formas, ou por outras causas da lei ({artigo 1079.º do Código ' +
        'Civil|cc1079}):' },
      { info: [
        'Por acordo entre os dois.',
        'Por resolução: um dos dois acaba o contrato porque o outro falhou de forma grave, por exemplo com três meses de ' +
          'renda em atraso ({artigo 1083.º|cc1083}).',
        'Por caducidade: o contrato acaba por si, por exemplo no fim do prazo, se não se renova ({artigo 1051.º, alínea ' +
          'a)|cc1051}).',
        'Por denúncia: um dos dois acaba o contrato com um aviso feito com antecedência. O senhorio só o pode fazer num ' +
          'contrato sem prazo, e nos casos da lei ({artigos 1099.º|cc1099} e {1101.º|cc1101}).',
      ] },
      { p: 'Quando és tu a querer acabar, sem culpa do inquilino, o caminho depende do tipo de contrato ({artigo 1094.º, n.º 1|cc1094}):' },
      { info: [
        'Com prazo certo, de um, dois ou cinco anos, por exemplo: no fim do prazo o contrato renova-se sozinho, e para o ' +
          'acabares opões-te à renovação ({artigos 1096.º|cc1096} e {1097.º|cc1097}). É a {oposição à ' +
          'renovação|#oposicao}.',
        'De duração indeterminada, sem data de fim: acaba por denúncia, e o senhorio só o pode denunciar nos casos da ' +
          'lei ({artigos 1099.º|cc1099} e {1101.º|cc1101}). É a {denúncia|#denuncia}.',
      ] },
      { p: 'Se o contrato não diz nada sobre a duração, a lei considera-o feito com prazo certo, por cinco anos ' +
        '({artigo 1094.º, n.º 3, do Código Civil|cc1094}).' },
      { p: 'Se o inquilino não paga ou não cumpre o contrato, o caminho é outro, a resolução, e está no guia ' +
        '«{Renda em atraso|/guias/renda-em-atraso}».' },
      { nota: 'Os contratos que não se renovam', texto: 'Um contrato para habitação não permanente, ou para um fim ' +
        'transitório escrito nele, como o trabalho ou os estudos, pode ter menos de um ano e não se renova sozinho, a ' +
        'não ser que o contrato o diga ({artigo 1095.º, n.º 3, do Código Civil|cc1095}; {artigo 1096.º, n.º 2|cc1096}). ' +
        'Acaba no fim do prazo ({artigo 1051.º, alínea a)|cc1051}), sem carta de oposição. Mas se o inquilino continuar ' +
        'na casa um ano depois do fim, sem te opores, o contrato pode considerar-se renovado ({artigo 1056.º|cc1056}).' },
      { nota: 'E uma loja ou um escritório?', texto: 'Este guia é sobre casas para habitação. Num arrendamento para ' +
        'outros fins, as regras da duração e do fim são as que o contrato diz e, se não diz nada, as da habitação, com ' +
        'diferenças: por exemplo, nos primeiros cinco anos o senhorio não se pode opor à renovação ({artigo 1110.º, ' +
        'n.os 1 e 4, do Código Civil|cc1110}).' },
      { fonte: 'cc1094', texto: 'Fonte principal: artigos 1094.º a 1101.º do Código Civil, Diário da República.' },
    ] },

    { id: 'oposicao', titulo: 'A oposição à renovação, num contrato com prazo', intro: [
      'A oposição à renovação é a carta em que dizes ao inquilino que o contrato não se renova no fim do prazo. A lei ' +
        'pede que ela chegue a tempo e pela forma certa ({artigo 1097.º, n.º 1, do Código Civil|cc1097}), e não pede ' +
        'uma razão, a não ser na exceção de {A primeira renovação e os três anos|#os-tres-anos}.',
    ], seccoes: [
      { id: 'os-prazos', titulo: 'Quanto tempo antes', blocos: [
        { p: 'A antecedência depende da duração do contrato, ou da renovação, que está a acabar, e conta-se para trás a ' +
          'partir do fim do prazo ({artigo 1097.º, n.os 1 e 2, do Código Civil|cc1097}):' },
        { tabela: {
          colunas: ['O contrato ou a renovação que acaba dura', 'A carta chega ao inquilino pelo menos'],
          linhas: [
            ['6 anos ou mais', '240 dias antes do fim'],
            ['De 1 ano a menos de 6 anos', '120 dias antes do fim'],
            ['De 6 meses a menos de 1 ano', '60 dias antes do fim'],
            ['Menos de 6 meses', 'Um terço da duração antes do fim'],
          ],
          legenda: 'A antecedência mínima da carta do senhorio, pela duração do prazo que acaba',
        } },
        { p: 'Conta a partir do dia em que o inquilino recebe a carta, e não do dia em que a envias: uma declaração para ' +
          'outra pessoa só produz efeitos quando chega ao poder dela ou quando ela a conhece ({artigo 224.º, n.º 1, do ' +
          'Código Civil|cc224}).' },
        { p: 'Um exemplo: um contrato de três anos, celebrado e começado a 1 de fevereiro de 2025, acaba a 31 de janeiro ' +
          'de 2028. São 120 dias, e a carta tem de chegar ao inquilino até 3 de outubro de 2027. Envia-a com folga: se ' +
          'voltar para trás, a segunda carta só pode sair 30 dias depois, e, se também voltar, só conta como recebida ' +
          'no 10.º dia depois de enviada (vê {A carta|#a-carta}).' },
        { grupo: 'Se a carta não chega a tempo', blocos: [
          { p: 'O contrato renova-se no fim do prazo, por um período igual ao do contrato, ou de três anos se o contrato ' +
            'for mais curto, salvo se o contrato disser outra coisa ({artigo 1096.º, n.º 1, do Código Civil|cc1096}). ' +
            'Um contrato de um ano que nada diz sobre a renovação renova-se por três anos. A oposição fica para o fim da ' +
            'renovação, com a antecedência que ela pede.' },
        ] },
        { app: { titulo: 'O dia limite da carta, em cada contrato', texto: 'No Rendorium, quando escreves as datas de ' +
          'um contrato, a app diz-te até que dia a carta tem de chegar ao inquilino para o contrato não renovar, com os ' +
          '240, 120 ou 60 dias, ou o terço, pela duração, e, na primeira renovação, o dia em que a oposição produz ' +
          'efeitos. A 150 dias desse dia limite, o aviso «Oposição à renovação» aparece nos prazos e na ficha do ' +
          'contrato.' } },
      ] },
      { id: 'os-tres-anos', titulo: 'A primeira renovação e os três anos', blocos: [
        { p: 'Na primeira renovação, a tua oposição só produz efeitos quando passarem três anos desde a celebração do ' +
          'contrato, e o contrato continua em vigor até lá ({artigo 1097.º, n.º 3, do Código Civil|cc1097}). A carta ' +
          'continua a ter de chegar com a antecedência da tabela, contada do fim do prazo.' },
        { p: 'Um exemplo: um contrato de um ano, celebrado a 1 de março de 2026, acaba a 28 de fevereiro de 2027. Para te ' +
          'opores à renovação, a carta tem de chegar até 31 de outubro de 2026 (120 dias), mas o contrato só acaba ' +
          'quando fizer três anos, em março de 2029. Num contrato de três anos ou mais, celebrado no dia em que começou, ' +
          'esta regra não muda nada: os três anos já passaram no fim do prazo.' },
        { grupo: 'A exceção: a casa para ti ou para um filho', blocos: [
          { p: 'Os três anos não valem se precisas da casa para viveres nela, tu ou um filho ({artigo 1097.º, n.º 4, do ' +
            'Código Civil|cc1097}). A lei manda aplicar aqui, com as adaptações devidas, as regras da {denúncia para ' +
            'habitação|#habitacao-propria}: os requisitos e o ano de renda ao inquilino ({artigo 1102.º|cc1102}), a ' +
            'carta com seis meses de antecedência e o fundamento escrito, a casa com esse uso em três meses e por dois ' +
            'anos, e a indemnização de 10 anos de renda se não cumprires ({artigo 1103.º, n.os 1, 5 e 9|cc1103}).' },
          { p: 'A lei não diz quais são as adaptações. Antes de usares esta exceção, fala com um advogado ou um ' +
            'solicitador.' },
        ] },
      ] },
      { id: 'o-inquilino-pode-sair', titulo: 'Depois da tua carta, o inquilino pode sair antes', blocos: [
        { p: 'Quando te opões à renovação, o inquilino pode acabar o contrato a qualquer momento, com pelo menos 30 dias ' +
          'de aviso ({artigo 1098.º, n.º 4, do Código Civil|cc1098}), e a saída produz efeitos no fim de um mês do ' +
          'calendário, a contar da comunicação ({artigo 1098.º, n.º 5|cc1098}). Conta com isso: as rendas podem parar ' +
          'antes do fim que escreveste.' },
        { p: 'O inquilino também tem as suas regras, sem precisar da tua carta: pode opor-se à renovação com 120, 90 ou ' +
          '60 dias, ou um terço do prazo, conforme a duração ({artigo 1098.º, n.º 1|cc1098}), e, passado um terço do ' +
          'prazo, denunciar o contrato com 120 ou 60 dias ({artigo 1098.º, n.º 3|cc1098}). Se não respeitar o aviso, ' +
          'deve-te as rendas do tempo em falta, salvo em casos como o desemprego involuntário ({artigo 1098.º, ' +
          'n.º 6|cc1098}).' },
      ] },
      { id: 'o-que-pode-mudar', titulo: 'O que mudou em 2019, e o que pode mudar', blocos: [
        { p: 'A regra dos três anos e a renovação por três anos dos contratos curtos vêm da {Lei n.º 13/2019, artigo ' +
          '2.º|lei13a2}, em vigor desde 13 de fevereiro de 2019. Desde então, estes artigos não mudaram: no Diário da ' +
          'República, a última alteração dos {artigos 1096.º|cc1096}, {1097.º|cc1097}, {1101.º|cc1101} e {1103.º do ' +
          'Código Civil|cc1103} é essa lei.' },
        { p: 'Num contrato celebrado antes de 13 de fevereiro de 2019, a lei de 2019 não diz se estas duas regras se ' +
          'aplicam: as normas transitórias dela não falam disso ({Lei n.º 13/2019, artigo 14.º|lei13a14}). Se o teu ' +
          'contrato é desses, confirma com um advogado ou um solicitador antes de contares os prazos.' },
        { nota: 'A regra dos três anos pode acabar', texto: 'Está no Parlamento uma proposta de lei que autoriza o ' +
          'Governo a mudar o regime do arrendamento. Entre outras mudanças, quer acabar com a regra dos três anos, fazer ' +
          'a renovação por um período igual ao do contrato e, quando a primeira carta enviada a tempo não produz efeitos ' +
          'por um motivo que não é teu, fazer a segunda valer desde o dia em que enviaste a primeira ({Proposta de Lei ' +
          'n.º 103/XVII|ppl103}). A 26 de dezembro de 2026 não é lei, e valem as regras deste guia: a 30 de ' +
          'setembro, o Parlamento aprovou a ideia geral (a votação na generalidade), e a proposta está numa comissão, à ' +
          'espera da discussão artigo a artigo (a especialidade). Depois faltam essa votação, a votação final, a assinatura ' +
          'do Presidente da República, a publicação e a lei que o Governo fizer com essa autorização. Se a lei mudar, este ' +
          'guia muda.' },
        { fonte: 'cc1097', texto: 'Fonte principal: artigo 1097.º do Código Civil, Diário da República.' },
      ] },
    ] },

    { id: 'a-carta', titulo: 'A carta da oposição à renovação', blocos: [
      { p: 'A oposição à renovação é uma comunicação sobre o fim do contrato, e a lei pede-a por escrito, assinada por ' +
        'ti, de uma destas formas ({artigo 9.º do Novo Regime do Arrendamento Urbano, o NRAU|nrau9}):' },
      { info: [
        'Por carta registada com aviso de receção ({artigo 9.º, n.º 1|nrau9}).',
        'Entregue em mão, com o inquilino a assinar a tua cópia, com a nota de que a recebeu ({artigo 9.º, n.º 6|nrau9}).',
      ] },
      { p: 'A carta vai para a casa arrendada, a não ser que o inquilino te tenha indicado outra morada por escrito ' +
        '({artigo 9.º, n.º 2, do NRAU|nrau9}), e leva a tua morada completa ({artigo 9.º, n.º 5|nrau9}).' },
      { grupo: 'Quem assina e quem recebe', blocos: [
        { info: [
          'Se há mais do que um inquilino, a carta vai para todos ({artigo 11.º, n.º 4, do NRAU|nrau11}).',
          'Se a casa é de mais do que um dono, a carta é assinada por todos, ou por quem os represente a todos; senão, ' +
            'não produz efeitos ({artigo 11.º, n.º 1|nrau11}).',
          'Se a casa é a casa de morada de família do inquilino, vai uma carta para cada um dos cônjuges ({artigo 12.º, ' +
            'n.º 1, do NRAU|nrau12}).',
        ] },
      ] },
      { grupo: 'Se a carta volta para trás', blocos: [
        { p: 'Esta é a carta que mais tarde serve para pedir o despejo ({artigo 15.º, n.º 2, alínea c), do NRAU|nrau15}). ' +
          'Por isso, se voltar por não ter sido levantada, se for recusada ou se o aviso de receção vier assinado por ' +
          'outra pessoa, não contes com ela como recebida. (Se o contrato fixa a morada para onde vão as cartas, o ' +
          '«domicílio convencionado», a lei abre uma exceção, mas remete para a regra das cartas de resolução, as de ' +
          'acabar o contrato por incumprimento; mesmo com essa morada, envia a segunda carta.) ' +
          'Envias outra carta registada com aviso de receção, 30 a 60 dias depois da primeira, e, se essa voltar, ' +
          'recusada ou por levantar, conta como recebida no 10.º dia depois de a enviares ({artigo 10.º, n.os 1 a 4, do ' +
          'NRAU|nrau10}).' },
        { p: 'Conta com isto nos prazos: a segunda carta só pode sair 30 dias depois da primeira. Envia a primeira com ' +
          'folga, ou entrega-a em mão.' },
      ] },
      { minuta: {
        titulo: 'Carta de oposição à renovação do contrato',
        remetente: '[O teu nome]\n[A tua morada completa]',
        destinatario: '[Nome do inquilino: uma carta igual para cada inquilino e, na casa de morada de família, para cada um dos cônjuges]\n[Morada da casa arrendada]',
        data: '[Localidade], [data]',
        registo: 'Carta registada com aviso de receção',
        assunto: 'Assunto: oposição à renovação do contrato de arrendamento',
        saudacao: '[Exmo. Senhor ou Exma. Senhora] [nome do inquilino],',
        corpo: [
          'No contrato de arrendamento de [data do contrato], relativo a [morada da casa arrendada], o prazo [inicial ' +
            'ou da renovação em curso] termina a [data do fim do prazo].',
          'Ao abrigo do artigo 1097.º do Código Civil, comunico-lhe que me oponho à renovação do contrato, que cessa a ' +
            '[data em que o contrato acaba]. Nessa data, a casa deve ser desocupada e entregue.',
        ],
        fecho: 'Com os melhores cumprimentos,',
        assinatura: '[Assinatura de cada senhorio]',
      } },
      { nota: 'A data em que o contrato acaba', texto: 'Em regra, é o fim do prazo. Na primeira renovação de um contrato ' +
        'que ainda não tem três anos, é o dia em que faz três anos desde a celebração ({artigo 1097.º, n.º 3, do Código ' +
        'Civil|cc1097}; vê {A primeira renovação e os três anos|#os-tres-anos}). Se usas a exceção da casa para ti ou ' +
        'para um filho, a carta é outra, com o fundamento e seis meses de antecedência: escreve-a com um advogado ou um ' +
        'solicitador.' },
      { nota: 'Esta carta só serve para a oposição', texto: 'A denúncia de um contrato sem prazo tem outros prazos e ' +
        'outros requisitos (vê {A denúncia|#denuncia}). E acabar o contrato porque o inquilino não paga é a resolução, ' +
        'com outra forma, no guia «{Renda em atraso|/guias/renda-em-atraso}».' },
      { fonte: 'nrau9', texto: 'Fonte principal: artigos 9.º a 12.º do NRAU, Diário da República.' },
    ] },

    { id: 'denuncia', titulo: 'A denúncia, num contrato sem prazo', intro: [
      'Num contrato de duração indeterminada não há renovação: o contrato acaba por denúncia ({artigo 1099.º do Código ' +
        'Civil|cc1099}). O senhorio só o pode denunciar em três casos ({artigo 1101.º|cc1101}), e da denúncia não pode ' +
        'resultar um contrato com menos de dois anos, no total ({artigo 1103.º, n.º 10|cc1103}).',
    ], seccoes: [
      { id: 'com-aviso', titulo: 'Com cinco anos de aviso, sem razão', blocos: [
        { p: 'Podes denunciar o contrato sem dar uma razão, por uma comunicação ao inquilino com pelo menos cinco anos de ' +
          'antecedência sobre a data em que queres que acabe ({artigo 1101.º, alínea c), do Código Civil|cc1101}).' },
        { p: 'E tens de a confirmar, por outra comunicação, com um máximo de 15 meses e um mínimo de um ano de ' +
          'antecedência sobre essa data. Sem a confirmação, a denúncia não produz efeitos ({artigo 1104.º|cc1104}).' },
        { p: 'Depois da tua denúncia, o inquilino pode sair antes, com pelo menos 30 dias de aviso ({artigo 1100.º, ' +
          'n.º 2|cc1100}).' },
        { nota: 'Os cinco anos podem passar a três', texto: 'A {Proposta de Lei n.º 103/XVII|ppl103} quer baixar este ' +
          'aviso para três anos. A 7 de dezembro de 2026 não é lei.' },
      ] },
      { id: 'habitacao-propria', titulo: 'Para viveres na casa, tu ou um filho', blocos: [
        { p: 'Podes denunciar o contrato se precisas da casa para habitação tua ou de um filho ({artigo 1101.º, alínea a), ' +
          'do Código Civil|cc1101}), quando tudo isto se junta ({artigo 1102.º, n.os 1 e 3|cc1102}):' },
        { info: [
          'A casa é tua, por inteiro, em compropriedade ou em usufruto, há mais de dois anos, ou recebeste-a por herança, há ' +
            'qualquer tempo.',
          'Quem vai viver na casa, tu ou o teu filho, não tem há mais de um ano casa própria que lhe sirva no concelho ' +
            'da casa arrendada, ou, em Lisboa e no Porto, nesses concelhos e nos que fazem fronteira com eles.',
          'Pagas ao inquilino o equivalente a um ano de renda.',
        ] },
        { p: 'Num contrato sem prazo de antes do NRAU, que entrou em vigor no fim de junho de 2006 ({artigo 65.º, n.º 2, ' +
          'do NRAU|nrau65}), esta denúncia não é possível se, no dia em que produziria ' +
          'efeitos, o inquilino tem 65 anos ou mais ou uma das incapacidades da lei (vê {Inquilinos com 65 anos ou ' +
          'mais, ou com deficiência|#casos-protegidos}). Esta proteção acaba se o contrato passou, por morte do ' +
          'inquilino, para um filho ou enteado depois de o NRAU entrar em vigor ({artigo 26.º, n.º 5, do NRAU|nrau26}).' },
        { p: 'A comunicação chega ao inquilino pelo menos seis meses antes da data em que queres a casa livre e diz, de ' +
          'forma expressa, o fundamento; sem ele, não produz efeitos ({artigo 1103.º, n.º 1|cc1103}). Depois, tens de ' +
          'dar à casa esse uso em três meses e por pelo menos dois anos ({artigo 1103.º, n.º 5|cc1103}). Se não o ' +
          'fizeres, salvo por um motivo que não seja teu, deves ao inquilino 10 anos de renda ({artigo 1103.º, ' +
          'n.º 9|cc1103}).' },
      ] },
      { id: 'obras', titulo: 'Para demolir ou fazer obras profundas', blocos: [
        { p: 'Também podes denunciar o contrato para demolir a casa, ou para obras de remodelação ou restauro profundos ' +
          'que obriguem o inquilino a sair, se delas não resultar um local equivalente onde o arrendamento possa ' +
          'continuar ({artigo 1101.º, alínea b), do Código Civil|cc1101}). O que a lei pede:' },
        { info: [
          'A comunicação chega com pelo menos seis meses e diz o fundamento ({artigo 1103.º, n.º 1|cc1103}), com o ' +
            'comprovativo de que pediste à entidade competente o controlo prévio da obra e o termo de responsabilidade do técnico ' +
            'autor do projeto ({artigo 1103.º, n.º 2|cc1103}).',
          'Depois, confirmas a denúncia com o alvará ou o título da comunicação prévia e, se ele não o disser, com o ' +
            'documento da câmara que diz que a obra é deste tipo ({artigo 1103.º, n.º 3|cc1103}).',
          'Pagas uma indemnização de dois anos de renda, nunca menos de duas vezes 1/15 do valor patrimonial tributário ' +
            'da casa, ou garantes o realojamento do inquilino por três anos ou mais, por acordo; sem acordo em 30 dias, ' +
            'é a indemnização ({artigo 1103.º, n.os 6 e 7|cc1103}). Metade paga-se depois da confirmação e o resto na ' +
            'entrega da casa; senão, a denúncia não produz efeitos ({artigo 1103.º, n.º 8|cc1103}).',
          'Se a obra não começar nos seis meses depois de a casa ficar livre, salvo por um motivo que não seja teu, ' +
            'deves 10 anos de renda ({artigo 1103.º, n.º 9|cc1103}).',
        ] },
        { p: 'Esta denúncia tem ainda uma lei própria ({artigo 1103.º, n.º 11|cc1103}), com documentos da câmara e prazos ' +
          'encadeados. Trata dela com um advogado ou um solicitador.' },
        { fonte: 'cc1101', texto: 'Fonte principal: artigos 1101.º a 1104.º do Código Civil, Diário da República.' },
      ] },
    ] },

    { id: 'casos-protegidos', titulo: 'Inquilinos com 65 anos ou mais, ou com deficiência', blocos: [
      { p: 'Num contrato feito depois do NRAU, que entrou em vigor no fim de junho de 2006 ({artigo 65.º, n.º 2, do ' +
        'NRAU|nrau65}), as regras da oposição e da denúncia são as de cima para todos: ' +
        'os {artigos 1097.º|cc1097} e {1101.º do Código Civil|cc1101} não fazem exceção pela idade nem pela deficiência ' +
        'do inquilino. As proteções estão nas regras dos contratos antigos, que o NRAU guardou ({artigo 59.º, n.º 1, do ' +
        'NRAU|nrau59}):' },
      { info: [
        'Contratos para habitação feitos antes do RAU, o regime do arrendamento urbano de 1990: o senhorio não os pode denunciar com o aviso de ' +
          'cinco anos, tenha o inquilino a idade que tiver ({artigo 28.º, n.º 2, do NRAU|nrau28}), e a regra da ' +
          'denúncia para habitação do ponto seguinte vale também para eles ({artigo 28.º, n.º 1|nrau28}).',
        'Contratos sem duração limitada feitos no tempo do RAU, de 1990 até ao fim de junho de 2006: o aviso de cinco ' +
          'anos não vale se o inquilino tem 65 anos ou mais, ou uma deficiência com incapacidade de 60 % ou mais ({artigo 26.º, ' +
          'n.os 1 e 4, alínea c), do NRAU|nrau26}). E a denúncia para habitação, tua ou de um filho, também não, se ' +
          'no dia em que produziria efeitos o inquilino tem 65 anos ou mais, está reformado por invalidez absoluta, ' +
          'tem incapacidade total para o trabalho ou uma deficiência com incapacidade acima de dois terços ' +
          '({artigo 26.º, n.º 4, alínea a), do NRAU|nrau26}, que manda continuar a aplicar o {artigo 107.º do ' +
          'RAU|rau107}). Esta proteção na denúncia para habitação acaba se o contrato passou, por morte do inquilino, ' +
          'para um filho ou enteado depois de o NRAU entrar em vigor ({artigo 26.º, n.º 5, do NRAU|nrau26}); nos ' +
          'contratos de antes do RAU também ({artigo 28.º, n.º 1|nrau28}).',
        'Contratos de duração limitada do tempo do RAU: se a 13 de fevereiro de 2019 o inquilino morava na casa há mais ' +
          'de 20 anos e tinha 65 anos ou mais, ou uma deficiência de 60 % ou mais, o senhorio só se pode opor à ' +
          'renovação ou denunciar o contrato para demolição ou obras profundas ({Lei n.º 13/2019, artigo 14.º, ' +
          'n.º 3|lei13a14}).',
        'Contratos antigos que passaram para o NRAU por iniciativa do senhorio: se o inquilino morava lá há mais de 15 ' +
          'anos, provado por atestado da junta de freguesia, e tinha, na transição, 65 anos ou mais, ou uma deficiência ' +
          'de 60 % ou mais, o senhorio só se pode opor à renovação para demolição ou obras profundas, com os requisitos ' +
          'da {denúncia para habitação|#habitacao-propria} ({artigo 36.º, n.º 10, do NRAU|nrau36}; {artigo 1102.º do ' +
          'Código Civil|cc1102}).',
      ] },
      { p: 'Estas regras dependem de datas e de provas que o guia não conhece. Num contrato antigo, fala com um advogado ' +
        'ou um solicitador antes de enviares qualquer carta.' },
      { grupo: 'No despejo, em qualquer contrato', blocos: [
        { p: 'Numa casa de habitação, se o inquilino tem uma deficiência com incapacidade acima de 60 %, pode pedir ao ' +
          'tribunal que adie a saída, por razões sociais imperiosas ({artigo 864.º do Código de Processo Civil|cpc864}; ' +
          '{artigo 15.º-M do NRAU|nrau15m}). O juiz decide, a olhar também para a idade e a saúde de quem lá vive, e o ' +
          'adiamento não passa de cinco meses ({artigos 864.º, n.º 2, e 865.º, n.º 4|cpc864}).' },
      ] },
      { fonte: 'nrau26', texto: 'Fonte principal: artigos 26.º a 36.º do NRAU, Diário da República.' },
    ] },

    { id: 'se-nao-sai', titulo: 'Se o inquilino não sai', blocos: [
      { p: 'Quando o contrato acaba, a casa tem de ser desocupada e entregue logo, salvo outro dia combinado, com as ' +
        'reparações que sejam do inquilino ({artigo 1081.º, n.º 1, do Código Civil|cc1081}). Nos três meses antes, ele tem de a mostrar a quem a ' +
        'queira arrendar, num horário combinado contigo; sem acordo, nos dias úteis das 17h30 às 19h30 e ao sábado e ' +
        'ao domingo das 15 às 19 horas ({artigo 1081.º, n.os 3 e 4|cc1081}).' },
      { p: 'Se ele não sai, deve-te, como indemnização, o valor da renda até entregar a casa, e o dobro desde que fica em ' +
        'mora, isto é, em atraso na entrega ({artigo 1045.º do Código Civil|cc1045}).' },
      { p: 'Não o obrigues a sair pelas tuas mãos: a lei proíbe o recurso à força para fazer valer o teu direito ({artigo ' +
        '1.º do Código de Processo Civil|cpc1}), salvo quando é impossível recorrer a tempo aos meios normais ({artigo ' +
        '336.º do Código Civil|cc336}). O caminho é o procedimento especial de despejo, no Balcão do Arrendatário e do ' +
        'Senhorio, com o contrato e o comprovativo da tua carta de oposição ou de denúncia ({artigo 15.º, n.os 1 e 2, ' +
        'alíneas c) e d), do NRAU|nrau15}). Num contrato que não se renovava, basta o contrato escrito com o prazo ' +
        '({artigo 15.º, n.º 2, alínea b)|nrau15}).' },
      { p: 'O procedimento só se pode usar se o imposto do selo do contrato foi liquidado, ou se as rendas foram declaradas no IRS ' +
        'ou no IRC ({artigo 15.º, n.º 5, do NRAU|nrau15}). Como corre o pedido, o que acontece depois e o que nunca ' +
        'deves fazer estão no guia «{Renda em atraso|/guias/renda-em-atraso}».' },
      { p: 'Não deixes arrastar: se o inquilino continuar na casa um ano depois do fim, sem te opores, o contrato pode ' +
        'considerar-se renovado ({artigo 1056.º do Código Civil|cc1056}).' },
      { grupo: 'Depois de a casa ficar livre', blocos: [
        { p: 'O fim do contrato comunica-se às Finanças (a Autoridade Tributária, AT) até ao fim do mês seguinte ao da cessação ({artigo 60.º, n.os 1 e 2, do ' +
          'Código do Imposto do Selo|cis60}). Como se faz está no guia «{Comunicar o contrato|/guias/comunicar-o-contrato}».' },
      ] },
      { app: { titulo: 'O fim do prazo e a cessação, à vista', texto: 'No Rendorium, 60 dias antes do fim do prazo de ' +
        'cada contrato aparece o aviso «Fim do prazo do contrato». Depois do fim do prazo, o aviso continua lá até ' +
        'registares a renovação ou terminares o contrato. E quando terminas um contrato declarado, os prazos lembram-te de comunicar a cessação ' +
        'à AT até ao fim do mês seguinte.' } },
      { fonte: 'nrau15', texto: 'Fonte principal: artigo 15.º do NRAU, Diário da República.' },
    ] },

    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este guia é', paragrafos: [
    'Este guia diz o que a lei diz a 7 de dezembro de 2026, com a fonte de cada regra. Não é aconselhamento: não ' +
      'conhece o teu contrato nem o teu inquilino. Num contrato anterior ao NRAU, de junho de 2006, ou celebrado antes ' +
      'de 13 de fevereiro de ' +
      '2019, numa denúncia para habitação ou para obras, ou se o inquilino não sai, confirma o teu caso com um advogado ' +
      'ou um solicitador.',
  ] },
  fecho: { titulo: 'Cada contrato com o dia da carta', texto: 'Cria conta no Rendorium e adiciona os teus contratos: ' +
    'a app diz-te até que dia a carta de oposição de cada um tem de chegar ao inquilino, os prazos avisam-te antes, e o ' +
    'fim do prazo e a cessação ficam à vista. É grátis.' },
  fontes: [
    { id: 'cc1079', nome: 'Diário da República, Código Civil, artigo 1079.º (formas de cessação), versão consolidada', url: noArtigo(CC, 'Artigo 1079.º', 'Formas de cessação') },
    { id: 'cc1080', nome: 'Diário da República, Código Civil, artigo 1080.º (imperatividade), versão consolidada', url: noArtigo(CC, 'Artigo 1080.º', 'Imperatividade') },
    { id: 'cc1081', nome: 'Diário da República, Código Civil, artigo 1081.º (efeitos da cessação), versão consolidada', url: noArtigo(CC, 'Artigo 1081.º', 'Efeitos da cessação') },
    { id: 'cc1083', nome: 'Diário da República, Código Civil, artigo 1083.º (fundamento da resolução), versão consolidada', url: noArtigo(CC, 'Artigo 1083.º', 'Fundamento da resolução') },
    { id: 'cc1094', nome: 'Diário da República, Código Civil, artigo 1094.º (tipos de contratos), versão consolidada', url: noArtigo(CC, 'Artigo 1094.º', 'Tipos de contratos') },
    { id: 'cc1095', nome: 'Diário da República, Código Civil, artigo 1095.º (estipulação de prazo certo), versão consolidada', url: noArtigo(CC, 'Artigo 1095.º', 'Estipulação de prazo certo') },
    { id: 'cc1096', nome: 'Diário da República, Código Civil, artigo 1096.º (renovação automática), versão consolidada', url: noArtigo(CC, 'Artigo 1096.º', 'Renovação automática') },
    { id: 'cc1097', nome: 'Diário da República, Código Civil, artigo 1097.º (oposição à renovação pelo senhorio), versão consolidada', url: noArtigo(CC, 'Artigo 1097.º', 'Oposição à renovação deduzida pelo senhorio') },
    { id: 'cc1098', nome: 'Diário da República, Código Civil, artigo 1098.º (oposição à renovação ou denúncia pelo inquilino), versão consolidada', url: noArtigo(CC, 'Artigo 1098.º', 'Oposição à renovação ou denúncia pelo arrendatário') },
    { id: 'cc1099', nome: 'Diário da República, Código Civil, artigo 1099.º (contrato de duração indeterminada), versão consolidada', url: noArtigo(CC, 'Artigo 1099.º', 'Princípio geral') },
    { id: 'cc1100', nome: 'Diário da República, Código Civil, artigo 1100.º (denúncia pelo inquilino), versão consolidada', url: noArtigo(CC, 'Artigo 1100.º', 'Denúncia pelo arrendatário') },
    { id: 'cc1101', nome: 'Diário da República, Código Civil, artigo 1101.º (denúncia pelo senhorio), versão consolidada', url: noArtigo(CC, 'Artigo 1101.º', 'Denúncia pelo senhorio') },
    { id: 'cc1102', nome: 'Diário da República, Código Civil, artigo 1102.º (denúncia para habitação), versão consolidada', url: noArtigo(CC, 'Artigo 1102.º', 'Denúncia para habitação') },
    { id: 'cc1103', nome: 'Diário da República, Código Civil, artigo 1103.º (denúncia justificada), versão consolidada', url: noArtigo(CC, 'Artigo 1103.º', 'Denúncia justificada') },
    { id: 'cc1104', nome: 'Diário da República, Código Civil, artigo 1104.º (confirmação da denúncia), versão consolidada', url: noArtigo(CC, 'Artigo 1104.º', 'Confirmação da denúncia') },
    { id: 'cc1110', nome: 'Diário da República, Código Civil, artigo 1110.º (arrendamento para fins não habitacionais), versão consolidada', url: noArtigo(CC, 'Artigo 1110.º', 'Duração, denúncia ou oposição à renovação') },
    { id: 'cc1045', nome: 'Diário da República, Código Civil, artigo 1045.º (atraso na restituição da casa), versão consolidada', url: noArtigo(CC, 'Artigo 1045.º', '(Indemnização pelo atraso na restituição da coisa)') },
    { id: 'cc1051', nome: 'Diário da República, Código Civil, artigo 1051.º (casos de caducidade), versão consolidada', url: noArtigo(CC, 'Artigo 1051.º', '(Casos de caducidade)') },
    { id: 'cc1056', nome: 'Diário da República, Código Civil, artigo 1056.º (outra causa de renovação), versão consolidada', url: noArtigo(CC, 'Artigo 1056.º', '(Outra causa de renovação)') },
    { id: 'cc224', nome: 'Diário da República, Código Civil, artigo 224.º (eficácia da declaração), versão consolidada', url: noArtigo(CC, 'Artigo 224.º', '(Eficácia da declaração negocial)') },
    { id: 'cc336', nome: 'Diário da República, Código Civil, artigo 336.º (ação direta), versão consolidada', url: noArtigo(CC, 'Artigo 336.º', '(Acção directa)') },
    { id: 'nrau9', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 9.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 9.º', 'Forma da comunicação') },
    { id: 'nrau10', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 10.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 10.º', 'Vicissitudes') },
    { id: 'nrau11', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 11.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 11.º', 'Pluralidade de senhorios ou de arrendatários') },
    { id: 'nrau12', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 12.º, versão consolidada', url: noArtigo(NRAU, 'Artigo 12.º', 'Casa de morada de família') },
    { id: 'nrau15', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º (procedimento especial de despejo), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º', 'Procedimento especial de despejo') },
    { id: 'nrau15m', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 15.º-M (suspensão da desocupação), versão consolidada', url: noArtigo(NRAU, 'Artigo 15.º-M', 'Suspensão da desocupação do locado') },
    { id: 'nrau26', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 26.º (contratos do RAU), versão consolidada', url: noArtigo(NRAU, 'Artigo 26.º', 'Regime') },
    { id: 'nrau28', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 28.º (contratos de antes do RAU), versão consolidada', url: noArtigo(NRAU, 'Artigo 28.º', 'Regime') },
    { id: 'nrau36', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 36.º (inquilino com 65 anos ou mais ou com deficiência), versão consolidada', url: noArtigo(NRAU, 'Artigo 36.º', 'Arrendatário com idade igual ou superior a 65 anos ou com deficiência com grau de incapacidade superior a 60 %') },
    { id: 'nrau65', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 65.º (entrada em vigor), versão consolidada', url: noArtigo(NRAU, 'Artigo 65.º', 'Entrada em vigor') },
    { id: 'nrau59', nome: 'Diário da República, Novo Regime do Arrendamento Urbano (Lei n.º 6/2006), artigo 59.º (aplicação no tempo), versão consolidada', url: noArtigo(NRAU, 'Artigo 59.º', 'Aplicação no tempo') },
    { id: 'lei13a2', nome: 'Diário da República, Lei n.º 13/2019, de 12 de fevereiro, artigo 2.º (alteração ao Código Civil), versão consolidada', url: noArtigo(LEI13, 'Artigo 2.º', 'Alteração ao Código Civil') },
    { id: 'lei13a14', nome: 'Diário da República, Lei n.º 13/2019, de 12 de fevereiro, artigo 14.º (disposição transitória), versão consolidada', url: noArtigo(LEI13, 'Artigo 14.º', 'Disposição transitória') },
    { id: 'cpc1', nome: 'Diário da República, Código de Processo Civil, artigo 1.º (proibição de autodefesa), versão consolidada', url: noArtigo(CPC, 'Artigo 1.º', 'Proibição de autodefesa') },
    { id: 'cpc864', nome: 'Diário da República, Código de Processo Civil, artigos 864.º e 865.º (diferimento da desocupação), versão consolidada', url: noArtigo(CPC, 'Artigo 864.º', 'Diferimento da desocupação de imóvel arrendado para habitação') },
    { id: 'cis60', nome: 'Diário da República, Código do Imposto do Selo, artigo 60.º, versão consolidada', url: noArtigo(CIS, 'Artigo 60.º', 'Contratos de arrendamento') },
    { id: 'rau107', nome: 'Diário da República, Decreto-Lei n.º 329-B/2000, artigo 1.º (a redação do artigo 107.º do RAU, que o artigo 26.º do NRAU mantém)', url: 'https://diariodarepublica.pt/dr/detalhe/decreto-lei/329-b-2000-516973#:~:text=Artigo%20107.%C2%BA' },
    { id: 'ppl103', nome: 'Assembleia da República, Proposta de Lei n.º 103/XVII: a autorização para alterar o regime do arrendamento urbano', url: 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/DetalheIniciativa.aspx?BID=377135' },
  ],
};
