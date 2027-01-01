/* O guia «Recibos de renda eletrónicos», em público (/guias/recibos-de-renda, KAN-199).
   ---------------------------------------
   Um senhorio que pesquisa «recibo de renda eletrónico portal das finanças»,
   «emitir recibo de renda», «recibo de renda com retenção», «recibos não
   aparecem no portal», «herança indivisa recibo de renda» ou «modelo 44» chega
   aqui (a procura sobe em fevereiro e março, com o Modelo 44 e o IRS). O guia
   responde pela ordem de quem passa recibos: 1. quem passa e de quê, 2. como
   se emite no Portal das Finanças, 3. a retenção na fonte, 4. a dispensa e o
   Modelo 44, 5. os comproprietários e a herança indivisa, 6. o papel, os
   enganos e as anulações, 7. o inquilino que não vê o recibo — e as fontes
   oficiais no fim. É informação, não uma função da app: o Rendorium não emite
   recibos nem fala com a AT. As chamadas à app dizem só o que a produção faz
   (a marca do recibo em cada renda e o aviso das que faltam, a dispensa e o
   aviso do Modelo 44, a retenção de cada renda no resumo do Anexo F).

   As regras saem só de fontes oficiais, abertas e lidas a 2026-12-03 (scope
   kanban-12-03-tarde, folha 1.7; as citações à letra em
   .unlazy/kanban-12-03-tarde/folha-1.7/pesquisa.md):
   - o Código do IRS no DR, versão consolidada: artigos 8.º (as rendas), 19.º
     e 22.º (a contitularidade), 78.º e 98.º (a retenção é um adiantamento),
     78.º-E (a dedução das rendas do inquilino), 101.º (a retenção de 25 % e
     de 10 %), 101.º-B (a dispensa de retenção, com os 25 € do Decreto-Lei
     n.º 49/2025) e 115.º (o recibo e o Modelo 44, com o fim de fevereiro do
     mesmo decreto-lei). O 78.º-E e o 101.º-B foram aditados pela Lei
     n.º 82-E/2014, e o documento consolidado do DR mostra primeiro o corpo
     dessa lei, com o texto de 2014 deles, sob o mesmo título e a mesma
     epígrafe: por isso as ligações destes dois abrem num pedaço de texto que
     só existe na redação em vigor (a alínea a) do n.º 1 do 78.º-E, a alínea d)
     do n.º 1 do 101.º-B), e não no título com a epígrafe (conferido também na
     página do Código na AT);
   - a Portaria n.º 98-A/2015 (artigos 5.º a 9.º) e a Portaria n.º 156/2018
     (o modelo do recibo e como se preenche) no DR; as Portarias n.º 6-B/2025/1 e
     n.º 480-A/2025/1 (o IAS de 2025 e de 2026); a Lei Geral Tributária
     (artigo 19.º, a caixa postal eletrónica), o Código do Imposto do Selo
     (artigo 60.º), o Código do IVA (artigo 53.º), o Código Civil (artigo
     787.º) e o Regime Geral das Infrações Tributárias (artigos 123.º e
     29.º, a dispensa da coima, KAN-429);
   - a Assembleia da República: as votações de 20 de novembro de 2026 no
     Orçamento do Estado para 2027, que aprovam o fim da retenção de 10 % das
     rendas moderadas, ainda por publicar a 19 de dezembro de 2026 (a mesma
     fonte do guia das rendas moderadas; KAN-354);
   - a AT: a página dos recibos de renda, a do contrato de arrendamento, a do
     óbito e da herança indivisa, o folheto do Modelo 44 (março de 2026), as
     perguntas frequentes das rendas, das despesas dedutíveis e do contrato e
     Imposto do Selo, e a informação vinculativa 29503 (2026-04-30).
   A portaria (artigo 8.º, n.º 1) e duas respostas da AT (1909, 3280) ainda
   dizem que o Modelo 44 vai até ao fim de janeiro: o guia segue a lei, que
   diz fevereiro desde 1 de julho de 2025, como a página e o folheto da AT.
   Quando o IAS de 2027 sair, revê-se a parte «dispensa». O Martinho verifica
   o guia antes de promover, como os outros. Escrito por tu, como o resto da
   casa. */

const DR = 'https://diariodarepublica.pt/dr/';
// os documentos consolidados do DR de onde saem os artigos (o texto inteiro, sempre na versão em vigor)
const CIRS = DR + 'legislacao-consolidada/lei/2014-70048167';
const P98A = DR + 'legislacao-consolidada/portaria/2015-71124567';
const LGT = DR + 'legislacao-consolidada/decreto-lei/1998-34438775';
const CIS = DR + 'legislacao-consolidada/lei/1999-34540175';
const CIVA = DR + 'legislacao-consolidada/decreto-lei/2008-34500675';
const CC = DR + 'legislacao-consolidada/decreto-lei/1966-34509075';
const RGIT = DR + 'legislacao-consolidada/lei/2001-34474475';
const AR_DOC = 'https://app.parlamento.pt/webutils/docs/doc.pdf?path=';
const AT = 'https://info.portaldasfinancas.gov.pt/pt/';
const AT_FAQ = AT + 'apoio_contribuinte/questoes_frequentes/pages/';
const AT_ARR = AT + 'apoio_ao_contribuinte/Cidadaos/Casa_e_propriedades/Arrendamento/';

/* Um pedaço de texto para um fragmento de texto (#:~:text=): em URL, e o
   hífen, a vírgula e o «&», que separam as partes do fragmento, também (como
   em guia-vista.js). Recebe: t — o texto. Devolve: o texto codificado. */
const noFragmento = (t) => encodeURIComponent(t).replace(/-/g, '%2D');

/* O endereço de um documento do DR aberto num artigo: o documento inteiro,
   com o título do artigo e a epígrafe, como o DR os escreve, num fragmento de
   texto (o mesmo desenho do guia-vista.js:noArtigo).
   Recebe: doc — o endereço; titulo — «Artigo 115.º»; epigrafe — a epígrafe.
   Devolve: o endereço. */
function noArtigo(doc, titulo, epigrafe) {
  return doc + '#:~:text=' + noFragmento(titulo) + '-,' + noFragmento(epigrafe);
}

export const GUIA = {
  slug: 'recibos-de-renda',
  h1: 'Recibos de renda eletrónicos: quem passa e como',
  descricao: 'Quem passa recibo de renda eletrónico, como se emite no Portal das Finanças, a retenção na fonte, a ' +
    'dispensa, o Modelo 44 e as heranças.',
  nomeCurto: 'Recibos de renda',
  chapeu: 'Guia · Arrendamento',
  sub: 'Quem passa recibo e de quê, os passos no Portal das Finanças, quando há retenção na fonte, quem está ' +
    'dispensado e entrega o Modelo 44, o que muda numa herança, e o que fazer quando o inquilino não vê o recibo.',
  paraQuem: 'Senhorios que recebem rendas em Portugal e as declaram no IRS como rendimentos prediais, a categoria F ' +
    '({artigo 8.º do Código do IRS|cirs8}). Não trata das rendas tributadas como atividade, na categoria B.',
  publicado: '2026-12-03',
  revisto: '2026-12-19',
  intro: 'Quem recebe rendas passa um recibo de cada pagamento, no modelo oficial, ou, em certos casos de dispensa, ' +
    'entrega uma declaração anual das rendas ({artigo 115.º, n.º 5, do Código do IRS|cirs115}). Aqui vês quem passa, como se ' +
    'emite, quando leva retenção, quem está dispensado, o que muda entre comproprietários e numa herança, e o que fazer ' +
    'quando o inquilino não vê o recibo.',
  resposta: 'Quem declara as rendas no IRS como rendimentos prediais passa um recibo de renda eletrónico, no Portal das ' +
    'Finanças, de tudo o que recebe do inquilino, incluindo a caução e os adiantamentos, no momento em que recebe ' +
    '({artigo 115.º, n.º 5, do Código do IRS|cirs115}; {página dos recibos de renda da Autoridade Tributária (AT)|atrecibos}). Há dispensa ' +
    'para quem tinha 65 anos ou mais a 31 de dezembro do ano anterior, para as rendas de um arrendamento rural e para ' +
    'quem não tem nem é obrigado a ter caixa postal eletrónica e recebeu em rendas, no ano anterior, até duas vezes o ' +
    'indexante dos apoios sociais (IAS), ou seja, 1 045 € nas rendas de 2025 ({Portaria n.º 98-A/2015, artigo 5.º|p98a5}; {folheto do Modelo 44 da AT|folheto44}). Quem tem dispensa pela idade ou pelas poucas rendas, e não passa ' +
    'recibos eletrónicos, entrega o Modelo 44 até ao fim de fevereiro do ano seguinte ({artigo 115.º, n.º 5, alínea ' +
    'b)|cirs115}).',
  perguntas: [
    { p: 'Como passar recibo de renda eletrónico no Portal das Finanças?',
      r: 'Entras no Portal das Finanças e vais a Arrendamento › Recibos de Renda › Emitir Recibo de Renda, onde ' +
        'aparecem os contratos das casas que arrendas ({perguntas frequentes da AT sobre as rendas, ' +
        '5938|atfaq}). Escolhes o contrato e indicas o período a que a renda respeita e a data em que a recebeste; o ' +
        'valor que aparece é o do contrato, e podes alterá-lo ({página dos recibos de renda da AT|atrecibos}). O contrato tem de ' +
        'estar registado no Portal das Finanças (vê {Como se emite no Portal das Finanças|#como-emitir}).' },
    { p: 'Quem está dispensado de passar recibos de renda eletrónicos?',
      // KAN-205-1: uma resposta que enumera é uma lista (os três casos da dispensa), com o mesmo texto
      r: [
        { p: 'Estão dispensados ({Portaria n.º 98-A/2015, artigo 5.º, n.os 2 e 3|p98a5}):' },
        { info: [
          'Quem tinha 65 anos ou mais a 31 de dezembro do ano anterior.',
          'As rendas de um arrendamento rural.',
          'Quem não tem nem é obrigado a ter caixa postal eletrónica e, ao mesmo tempo, recebeu no ano anterior até ' +
            'duas vezes o indexante dos apoios sociais (IAS) em rendas: 1 045 € nas rendas de 2025 ({folheto do Modelo 44 da AT|folheto44}).',
        ] },
        { p: 'A dispensa é de cada pessoa, e quem a tem pode passar recibos eletrónicos na mesma ({perguntas frequentes ' +
          'da AT, 1590|atfaq}; {artigo 5.º, n.º 4, da portaria|p98a5}).' },
      ] },
    { p: 'Até quando se entrega o Modelo 44?',
      r: 'Até ao fim de fevereiro do ano seguinte ao das rendas, desde 1 de julho de 2025; antes era até ao fim de ' +
        'janeiro ({artigo 115.º, n.º 5, alínea b), do Código do IRS|cirs115}; {Decreto-Lei n.º 49/2025|dl49}). Entrega-o ' +
        'quem tem dispensa dos recibos eletrónicos e não os passa, salvo nas rendas de um arrendamento rural, e só pela ' +
        'internet, no Portal das Finanças ({Portaria n.º 2/2024|p2de2024}; {folheto do Modelo 44 da AT|folheto44}). A portaria e algumas respostas da AT ' +
        'ainda dizem janeiro, mas vale a lei (vê {Quem está dispensado, e o Modelo 44|#dispensa}).' },
    { p: 'Quando é que o recibo de renda tem retenção na fonte?',
      r: 'Quando o inquilino tem, ou deve ter, contabilidade organizada, como uma empresa: retém 25 % da renda quando te ' +
        'paga, ou 10 % nas rendas com a taxa das rendas moderadas ({artigo 101.º, n.os 1 e 8, do Código do IRS|cirs101}). ' +
        'Não há retenção quando cada retenção seria inferior a 25 € ({artigo 101.º-B, n.º 1, alínea d)|cirs101b}). E podes ' +
        'dispensá-la, com a menção da lei no recibo, se contas receber no ano menos de 15 000 € de rendas e no ano ' +
        'anterior não chegaste a esse valor ({artigo 101.º-B, n.os 1 a 3|cirs101b}; {artigo 53.º do Código do IVA|civa53}). ' +
        'O Parlamento aprovou o fim desta retenção de 10 % no Orçamento do Estado para 2027 ({votações do Parlamento de 20 ' +
        'de novembro de 2026|vot20}). A 19 de dezembro de 2026, a lei ainda não estava publicada no Diário da República: até ' +
        'lá, vale a lei em vigor.' },
    { p: 'Quem passa o recibo de renda numa herança indivisa?',
      r: 'O cabeça de casal, em nome da herança, com o NIF da herança ({perguntas frequentes da AT sobre as rendas, ' +
        '5932|atfaq}). No IRS, cada herdeiro declara a sua quota das rendas, das despesas e das retenções ({página da AT ' +
        'sobre o óbito e a herança indivisa|atobito}). Se o cabeça de casal tem dispensa e não passa recibos eletrónicos, ' +
        'cada herdeiro entrega o Modelo 44 com a sua quota ({página dos recibos de renda da AT|atrecibos}).' },
    { p: 'O inquilino não vê o recibo de renda no Portal das Finanças: o que fazer?',
      r: 'Os recibos eletrónicos aparecem ao inquilino no e-fatura e no e-arrendamento do Portal das Finanças ' +
        '({perguntas frequentes da AT sobre deduções, 3280|atfaqded}). Se não aparecem, confirma que o emitiste, que o ' +
        'inquilino está no contrato e no recibo e, se tens dispensa, que entregas o Modelo 44 até ao fim de fevereiro (vê ' +
        '{Quando o inquilino não vê o recibo|#inquilino}). Importa ao inquilino: na dedução das rendas do IRS dele, a lei ' +
        'conta as rendas comunicadas pelo recibo eletrónico ou pelo Modelo 44 ({artigo 78.º-E, n.º 2, alínea b), do ' +
        'Código do IRS|cirs78e}).' },
    { p: 'Posso anular um recibo de renda eletrónico?',
      r: 'Podes, no Portal das Finanças, até ao fim do prazo de entrega do IRS do ano das rendas, por exemplo se o ' +
        'inquilino afinal não pagou ({Portaria n.º 98-A/2015, artigo 7.º, n.º 3|p98a7}; {perguntas frequentes da AT, ' +
        '3255|atfaq}). O recibo anulado deixa de contar para o IRS, e a AT avisa o inquilino ({artigo 7.º, n.os 4 e ' +
        '5|p98a7}).' },
    { p: 'O recibo de renda em papel ainda é válido?',
      r: 'Para quem é obrigado ao recibo eletrónico, o papel não o substitui: a lei pede o modelo oficial, que se emite ' +
        'no Portal das Finanças ({artigo 115.º, n.º 5, alínea a), do Código do IRS|cirs115}; {Portaria n.º 98-A/2015, ' +
        'artigo 6.º, n.º 1|p98a6}). Quem tem dispensa pode passá-lo em papel, e as rendas vão ao Modelo 44 ({folheto do ' +
        'Modelo 44 da AT|folheto44}). E quem paga tem sempre direito a quitação, mesmo depois de pagar ({artigo 787.º ' +
        'do Código Civil|cc787}).' },
  ],
  partes: [
    { id: 'quem-passa', titulo: 'Quem passa recibo, e de quê', blocos: [
      { p: 'Se recebes rendas e as declaras no IRS como rendimentos prediais, passas um recibo de quitação, em modelo ' +
        'oficial, de tudo o que o inquilino te paga, «ainda que a título de caução, adiantamento ou reembolso de ' +
        'despesas» ({artigo 115.º, n.º 5, alínea a), do Código do IRS|cirs115}). O modelo oficial é o recibo de renda ' +
        'eletrónico ({Portaria n.º 98-A/2015, artigo 5.º, n.º 1|p98a5}), e emite-se só no Portal das Finanças ({artigo ' +
        '6.º, n.º 1, da mesma portaria|p98a6}). Há casos de dispensa (vê {Quem está dispensado, e o Modelo ' +
        '44|#dispensa}).' },
      { grupo: 'O que leva recibo', blocos: [
        { info: [
          'Cada renda que recebes.',
          'A caução, que para a AT é renda: no recibo indicas como datas o início e o fim do contrato ({perguntas ' +
            'frequentes da AT sobre as rendas, 1910|atfaq}).',
          'Os adiantamentos de renda e os reembolsos de despesas que o inquilino te paga ({artigo 115.º, n.º 5, ' +
            'alínea a)|cirs115}).',
          'O aluguer dos móveis e equipamentos da casa arrendada, e a cedência do uso de uma parte do prédio, de um ' +
            'espaço para publicidade ou das partes comuns de um prédio em propriedade horizontal ({artigo 8.º, n.º 2, do ' +
            'Código do IRS|cirs8}; {perguntas frequentes da AT, 1571|atfaq}).',
        ] },
      ] },
      { grupo: 'Quando se passa', blocos: [
        { p: 'No momento em que recebes a renda, diz a AT ({página dos recibos de renda da AT|atrecibos}). O recibo é de quitação: ' +
          'num mês em que o inquilino não pagou, não se passa ({perguntas frequentes da AT, 1591|atfaq}).' },
        { p: 'Com vários inquilinos, não precisas de um recibo para cada um: o recibo leva os inquilinos do contrato. ' +
          'Podes deixar de fora quem não pagou, ou passar um recibo a cada um pela parte que pagou ({perguntas frequentes ' +
          'da AT, 1583|atfaq}).' },
        { p: 'Se a renda subiu pela atualização anual da lei, não tens de comunicar a renda nova: escreves o valor novo ' +
          'no próprio recibo ({perguntas frequentes da AT sobre o contrato e o Imposto do Selo, 5005|atfaqselo}).' },
        { nota: 'Se não passares o recibo', texto: 'Não passar recibos, ou passá-los fora dos prazos da lei, é punível ' +
          'com coima de 150 € a 3 750 € ({artigo 123.º, n.º 1, do Regime Geral das Infrações Tributárias|rgit123}). ' +
          'Mas a coima não se aplica se, nos cinco anos anteriores, não tiveste nenhuma condenação por uma infração tributária nem ' +
          'uma coima dispensada ou paga com redução ({artigo 29.º, n.º 1, do mesmo regime|rgit29}).' },
      ] },
      { p: 'Quem tributa as rendas como atividade, na categoria B, não passa recibo de renda: passa a fatura, a ' +
        'fatura-recibo ou o recibo da atividade ({artigo 115.º, n.º 1, alínea a), do Código do IRS|cirs115}; {Portaria ' +
        'n.º 98-A/2015, artigo 5.º, n.º 1|p98a5}). Este guia é para quem declara as rendas na categoria F.' },
      { fonte: 'cirs115', texto: 'Fonte principal: artigo 115.º do Código do IRS, Diário da República.' },
    ] },

    { id: 'como-emitir', titulo: 'Como se emite no Portal das Finanças', blocos: [
      { grupo: 'Antes do primeiro recibo', blocos: [
        { p: 'O recibo emite-se a partir do contrato registado no Portal das Finanças: a página dos recibos lista os ' +
          'contratos das casas que arrendas ({perguntas frequentes da AT sobre as rendas, 5938|atfaq}). Comunicar o contrato ' +
          'é obrigação tua, até ao fim do mês seguinte ao início do arrendamento ({artigo 60.º, n.os 1 e 2, do Código do ' +
          'Imposto do Selo|cis60}), e a comunicação regista-o na base de dados da AT ({resposta 5938 da AT|atfaq}).' },
        { p: 'Um contrato anterior a 1 de abril de 2015, com o imposto do selo pago a tempo, não tem de ser registado de ' +
          'novo, mas registá-lo no Portal facilita a emissão dos recibos ({perguntas frequentes da AT sobre o contrato e ' +
          'o Imposto do Selo, 1525|atfaqselo}).' },
        { p: 'Se compraste uma casa já arrendada, ou se o contrato está em nome de quem morreu, a mudança de senhorio ' +
          'não se faz no Portal: pede-se de preferência pelo e-balcão ({perguntas frequentes da AT sobre o contrato e o ' +
          'Imposto do Selo, 5028 e 5089|atfaqselo}).' },
      ] },
      { grupo: 'Os passos', blocos: [
        { p: 'Segundo a AT ({perguntas frequentes da AT sobre as rendas, 5938|atfaq}; {página dos recibos de ' +
          'renda da AT|atrecibos}):' },
        { info: [
          'Entras no {Portal das Finanças|ptentrada} com o NIF e a senha, o Cartão de Cidadão ou a Chave Móvel Digital.',
          'Vais a Arrendamento › Recibos de Renda › Emitir Recibo de Renda, ou escreves «emitir recibo de renda» na pesquisa do ' +
            'Portal. Aparecem os contratos das casas que arrendas.',
          'Escolhes o contrato e indicas o período a que a renda respeita e a data em que a recebeste.',
          'Confirmas o valor: aparece o do contrato, e podes alterá-lo.',
          'Indicas a taxa de retenção na fonte, se houver, ou a dispensa dela ({modelo do recibo de renda ' +
            'eletrónico, Portaria n.º 156/2018|p156}).',
        ] },
        { p: 'O recibo sai em duplicado: o original dá quitação ao inquilino e o duplicado fica para ti ({Portaria ' +
          'n.º 98-A/2015, artigo 6.º, n.º 3|p98a6}). Os recibos ficam no Portal durante 4 anos, para ti e para o ' +
          'inquilino: os dos últimos dois anos consultam-se logo, os mais antigos a pedido ({artigo 7.º, n.os 1 e 2, da ' +
          'mesma portaria|p98a7}).' },
      ] },
      { grupo: 'Se outra pessoa os emitir por ti', blocos: [
        { p: 'Podes autorizar outra pessoa a emitir os recibos em teu nome, como quem gere a casa ({Portaria ' +
          'n.º 98-A/2015, artigo 9.º, n.os 1 e 2|p98a9}). Num contrato comunicado pelo Modelo 2, identificas essa ' +
          'pessoa no quadro VII da declaração; num contrato anterior a 1 de abril de 2015, indicas o NIF dela no ' +
          'contrato, no Portal. A pessoa autorizada usa a senha dela e não vê os teus outros dados fiscais ({perguntas ' +
          'frequentes da AT sobre as rendas, 1588|atfaq}). Quem age por procuração leva os documentos que lhe dão os ' +
          'poderes a um serviço de finanças, que regista a autorização ({perguntas frequentes da AT, 3254|atfaq}).' },
        { p: 'Mesmo com outra pessoa a emiti-los, a falta de um recibo é sempre tua ({Portaria n.º 98-A/2015, artigo ' +
          '9.º, n.º 3|p98a9}).' },
      ] },
      { app: { titulo: 'Cada renda com o recibo marcado', texto: 'No Rendorium, cada renda de um contrato declarado ' +
        'fica com o recibo eletrónico emitido ou por emitir. A app avisa-te das rendas dos últimos três meses ainda sem ' +
        'recibo, e marcas o recibo como emitido no próprio aviso. Quem o emite és tu, no Portal das Finanças.' } },
      { fonte: 'p98a6', texto: 'Fonte principal: Portaria n.º 98-A/2015, artigo 6.º, Diário da República.' },
    ] },

    { id: 'retencao', titulo: 'Quando o inquilino retém IRS', blocos: [
      { p: 'Só retém IRS o inquilino que tem, ou deve ter, contabilidade organizada, como uma empresa ({artigo 101.º, ' +
        'n.º 1, do Código do IRS|cirs101}). Um inquilino que arrenda a casa para viver nela, sem contabilidade ' +
        'organizada, não retém nada. A taxa é:' },
      { info: [
        '25 % da renda, na regra ({artigo 101.º, n.º 1, alínea e)|cirs101}).',
        '10 % nas rendas com a taxa de 10 % das rendas moderadas ({artigo 101.º, n.º 1, alínea f)|cirs101}). O guia ' +
          '«{Renda moderada e RSAA|/guias/renda-moderada-e-rsaa}» explica que rendas são essas e o que é o RSAA, o Regime ' +
          'Simplificado de Arrendamento Acessível. O Parlamento aprovou o fim ' +
          'desta retenção no Orçamento do Estado para 2027 ({votações do Parlamento de 20 de novembro de 2026|vot20}); a 19 ' +
          'de dezembro de 2026, a lei ainda não estava publicada.',
      ] },
      { p: 'O inquilino retém quando te paga a renda, e entrega o imposto ao Estado até ao dia 20 do mês seguinte ' +
        '({artigo 101.º, n.º 8|cirs101}; {artigo 98.º, n.os 1 e 3, do Código do IRS|cirs98}). No recibo indicas a taxa ' +
        'de retenção, ou a dispensa dela ({modelo do recibo de renda eletrónico, Portaria n.º 156/2018|p156}). O que ' +
        'te retiveram é um adiantamento do teu IRS: abate-se ao imposto do ano ({artigo 78.º, n.º 2, do Código do ' +
        'IRS|cirs78}).' },
      { grupo: 'Quando não há retenção', blocos: [
        { info: [
          'Quando cada retenção seria inferior a 25 €, desde 1 de julho de 2025 ({artigo 101.º-B, n.º 1, alínea d), do ' +
            'Código do IRS|cirs101b}; {Decreto-Lei n.º 49/2025|dl49}).',
          'Quando contas receber no ano menos de 15 000 € de rendas, o limite do {artigo 53.º do Código do IVA|civa53}, e ' +
            'escreves no recibo: «Sem retenção, nos termos do n.º 1 do artigo 101.º-B do Código do IRS.» É uma escolha ' +
            'tua ({artigo 101.º-B, n.os 1 e 2|cirs101b}).',
        ] },
        { p: 'Esta segunda dispensa não a podes usar se no ano anterior recebeste 15 000 € ou mais, e acaba no mês ' +
          'seguinte àquele em que chegares ao limite ({artigo 101.º-B, n.º 3|cirs101b}).' },
      ] },
      { app: { titulo: 'A retenção de cada renda, somada', texto: 'No Rendorium, registas em cada renda o que o ' +
        'inquilino reteve, e a página do IRS soma as retenções de cada contrato no resumo do Anexo F do ano, com as ' +
        'rendas e os gastos. A app resume; quem declara és tu, no Portal das Finanças.' } },
      { fonte: 'cirs101', texto: 'Fonte principal: artigo 101.º do Código do IRS, Diário da República.' },
    ] },

    { id: 'dispensa', titulo: 'Quem está dispensado, e o Modelo 44', blocos: [
      { p: 'A lei dispensa do recibo eletrónico três casos ({Portaria n.º 98-A/2015, artigo 5.º, n.os 2 e 3|p98a5}; ' +
        '{perguntas frequentes da AT sobre as rendas, 5929|atfaq}):' },
      { tabela: {
        colunas: ['O caso', 'Recibo eletrónico', 'Modelo 44'],
        linhas: [
          ['Tinhas 65 anos ou mais a 31 de dezembro do ano anterior', 'Dispensado', 'Sim, até ao fim de fevereiro do ' +
            'ano seguinte'],
          ['Não tens caixa postal eletrónica, nem a lei te obriga a tê-la, e no ano anterior recebeste até duas vezes o IAS em ' +
            'rendas', 'Dispensado', 'Sim, até ao fim de fevereiro do ano seguinte'],
          ['Rendas de um contrato do Regime do Arrendamento Rural', 'Dispensado', 'Não, mas podes declará-las nele'],
          ['Todos os outros', 'Obrigatório, de cada pagamento', 'Não'],
        ],
        legenda: 'A dispensa do recibo de renda eletrónico e o Modelo 44, para quem não escolhe passar recibos.',
      } },
      { grupo: 'Os 65 anos', blocos: [
        { p: 'Conta a idade a 31 de dezembro do ano anterior ao das rendas ({Portaria n.º 98-A/2015, artigo 5.º, n.º 3, ' +
          'alínea b)|p98a5}). Esta dispensa vale mesmo que tenhas aderido à caixa postal eletrónica, o ViaCTT ' +
          '({perguntas frequentes da AT, 1573|atfaq}).' },
      ] },
      { grupo: 'Poucas rendas e sem caixa postal eletrónica', blocos: [
        { p: 'Têm de se juntar as duas condições ({Portaria n.º 98-A/2015, artigo 5.º, n.º 2|p98a5}):' },
        { cond: [
          'Não tens caixa postal eletrónica, nem a lei te obriga a tê-la. São obrigados, por exemplo, as empresas e quem ' +
            'está no regime normal do IVA ({artigo 19.º, n.º 12, da Lei Geral Tributária|lgt19}).',
          'No ano anterior recebeste até duas vezes o IAS, o indexante dos apoios sociais, em rendas; ou não recebeste ' +
            'rendas nesse ano e contas não passar esse valor.',
        ] },
        { p: 'Conta o IAS desse ano anterior ({perguntas frequentes da AT, 5929|atfaq}). Em 2026, conta o que recebeste em ' +
          '2025: até 1 045 €, duas vezes 522,50 € ({folheto do Modelo 44 da AT|folheto44}; {Portaria ' +
          'n.º 6-B/2025/1|ias2025}). Em 2027, conta o que recebeste em 2026: até 1 074,26 €, duas vezes 537,13 € ' +
          '({Portaria n.º 480-A/2025/1|ias2026}).' },
        { nota: 'Aderiste às notificações eletrónicas?', texto: 'A dispensa fala da caixa postal eletrónica. O domicílio ' +
          'fiscal eletrónico inclui também outras formas de notificação, como a da morada única digital ({artigo 19.º, ' +
          'n.º 2, da Lei Geral Tributária|lgt19}), e a lei não diz se aderir a uma delas te faz perder a dispensa. Se ' +
          'aderiste a alguma, confirma com a AT antes de deixares de passar recibos eletrónicos.' },
      ] },
      { grupo: 'O Modelo 44', blocos: [
        { p: 'Se tens dispensa e não passas recibos eletrónicos, entregas a declaração anual das rendas, o Modelo 44, ' +
          'com as rendas que recebeste no ano anterior, até ao fim de fevereiro ({artigo 115.º, n.º 5, alínea b), do ' +
          'Código do IRS|cirs115}). Era até ao fim de janeiro, e o {Decreto-Lei n.º 49/2025|dl49} passou o prazo para ' +
          'fevereiro desde 1 de julho de 2025. A portaria ainda diz janeiro ({Portaria n.º 98-A/2015, artigo 8.º, ' +
          'n.º 1|p98a8}), mas vale a lei, e a página da AT já diz fevereiro ({página dos recibos de renda da ' +
          'AT|atrecibos}).' },
        { p: 'Entrega-se só pela internet ({Portaria n.º 2/2024, artigo 2.º, n.º 2|p2de2024}; {folheto do Modelo 44 da ' +
          'AT|folheto44}): no {Portal das Finanças|ptentrada}, vais a Modelo 44 › Preencher Declaração, ou escreves «modelo 44» ' +
          'na pesquisa do Portal. A ' +
          '{Portaria n.º 98-A/2015|p98a8} ainda fala em papel, mas o modelo atual só se entrega pela internet. Se não ' +
          'tens senha do Portal, pede-a com tempo. As rendas de um arrendamento rural não te obrigam ao ' +
          'Modelo 44, mas podes declará-las nele ({Portaria n.º 98-A/2015, artigo 8.º, n.os 1 e 4|p98a8}).' },
        { p: 'A dispensa não te impede de passar recibos eletrónicos. Se escolheres passá-los, a partir do primeiro ' +
          'ficas com as regras de toda a gente, e emites no mesmo dia os recibos das rendas dos meses anteriores desse ' +
          'ano ({Portaria n.º 98-A/2015, artigo 5.º, n.º 4|p98a5}).' },
      ] },
      { app: { titulo: 'A dispensa, e o Modelo 44 a tempo', texto: 'Se tens dispensa, marca-a na página do IRS do ' +
        'Rendorium: as rendas sem recibo eletrónico deixam de contar como falta, e a app lembra-te do Modelo 44 das ' +
        'rendas do ano, até ao fim de fevereiro do ano seguinte.' } },
      { fonte: 'p98a5', texto: 'Fonte principal: Portaria n.º 98-A/2015, artigo 5.º, Diário da República.' },
    ] },

    { id: 'heranca-e-compropriedade', titulo: 'Comproprietários e herança indivisa', blocos: [
      { grupo: 'Uma casa de vários donos', blocos: [
        { p: 'O contrato identifica cada comproprietário e a sua quota. O recibo pode ser passado por um só, pela renda ' +
          'inteira, ou por cada um, pela sua parte ({perguntas frequentes da AT sobre as rendas, 1592|atfaq}). Um recibo ' +
          'pode ter vários senhorios, e quem o emite pode fazê-lo em nome dos outros, se eles o autorizaram ' +
          '({modelo do recibo de renda eletrónico, Portaria n.º 156/2018|p156}).' },
        { p: 'A dispensa é de cada um: o comproprietário com 65 anos ou mais está dispensado, e o que tem menos passa o ' +
          'recibo da sua parte, ou da renda inteira, se quiser ({perguntas frequentes da AT, 1590|atfaq}).' },
        { p: 'Numa casa que é bem comum do casal, na comunhão geral ou de adquiridos, a AT pede o Modelo 44 também ao ' +
          'cônjuge de quem tem a dispensa ({folheto do Modelo 44 da AT|folheto44}). A dispensa continua a ser de cada ' +
          'um: se só um de vós tem 65 anos, confirma com a AT como fica a parte do outro antes de deixares de passar ' +
          'recibos eletrónicos.' },
        { p: 'No IRS, as rendas de uma casa em comum contam para cada dono na proporção da sua quota, e as quotas ' +
          'presumem-se iguais quando não estão determinadas ({artigo 19.º do Código do IRS|cirs19}). Cada um declara a ' +
          'sua parte das rendas e das despesas ({artigo 22.º, n.º 2, alínea b)|cirs22}).' },
      ] },
      { grupo: 'Uma herança indivisa', blocos: [
        { p: 'Enquanto não há partilhas, quem arrenda é a herança, representada pelo cabeça de casal: o contrato fica em ' +
          'nome da herança, com o NIF dela, e os herdeiros não aparecem como senhorios ({perguntas frequentes da AT sobre ' +
          'o contrato e o Imposto do Selo, 5063|atfaqselo}). Os recibos passa-os o cabeça de casal, em nome da herança, ' +
          'com o NIF da herança ({perguntas frequentes da AT sobre as rendas, 5932|atfaq}). O NIF da herança pede-o o ' +
          'cabeça de casal no Portal das Finanças ({página da AT sobre o óbito e a herança indivisa|atobito}).' },
        { p: 'No IRS, cada herdeiro declara a sua quota das rendas, das despesas e das retenções, e o cabeça de casal não ' +
          'declara tudo ({página da AT sobre o óbito e a herança indivisa|atobito}). Se só alguns herdeiros recebem de ' +
          'facto as rendas, e isso se prova, são só esses que as declaram, e o recibo leva a renda inteira em nome deles ' +
          '({informação vinculativa, processo 29503|piv29503}). É a resposta a um caso concreto: confirma o teu com a AT.' },
        { p: 'A dispensa depende do cabeça de casal, que administra a herança. Se ele tem dispensa, por exemplo pelos 65 ' +
          'anos, e não passa recibos eletrónicos, cada herdeiro, incluindo ele, entrega o Modelo 44 com a sua quota das ' +
          'rendas ({página dos recibos de renda da AT|atrecibos}). Se ele não tem dispensa, os recibos são obrigatórios, ' +
          'mesmo que outro herdeiro tenha mais de 65 anos ({perguntas frequentes da AT, 1909|atfaq}).' },
        { p: 'Se o contrato estava em nome de quem morreu, o cabeça de casal comunica a alteração do senhorio no ' +
          'contrato ({página da AT sobre o óbito e a herança indivisa|atobito}). Não se faz no Portal: pede-se de ' +
          'preferência pelo e-balcão, ou num serviço de finanças ({perguntas frequentes da AT sobre o contrato e o ' +
          'Imposto do Selo, 5089|atfaqselo}).' },
      ] },
      { fonte: 'atfaq', texto: 'Fonte principal: perguntas frequentes da AT sobre as rendas.' },
    ] },

    { id: 'papel-e-erros', titulo: 'Recibos em papel, enganos e anulações', blocos: [
      { grupo: 'Recibos em papel', blocos: [
        { p: 'Quem é obrigado ao recibo eletrónico não cumpre com um recibo em papel: a lei pede o recibo em modelo ' +
          'oficial ({artigo 115.º, n.º 5, alínea a), do Código do IRS|cirs115}), e ele emite-se obrigatoriamente no ' +
          'Portal das Finanças ({Portaria n.º 98-A/2015, artigo 6.º, n.º 1|p98a6}).' },
        { p: 'Quem tem dispensa pode continuar com o papel: a AT fala dos recibos «emitidos em suporte papel por estarem ' +
          'abrangidos pela dispensa», e as rendas deles vão ao Modelo 44 ({folheto do Modelo 44 da AT|folheto44}).' },
        { p: 'Na lei civil, quem paga tem o direito de exigir quitação a quem recebe, e pode pedi-la mesmo depois de ' +
          'pagar ({artigo 787.º do Código Civil|cc787}).' },
      ] },
      { grupo: 'Enganos e anulações', blocos: [
        { p: 'Um recibo errado, ou passado de uma renda que afinal não foi paga, anula-se no Portal das Finanças, a ' +
          'pedido de quem o emitiu, até ao fim do prazo de entrega do IRS do ano das rendas ({Portaria n.º 98-A/2015, ' +
          'artigo 7.º, n.º 3|p98a7}; {perguntas frequentes da AT, 3255|atfaq}). O recibo anulado deixa de contar para o ' +
          'IRS, e a AT avisa quem consta nele como pagador ({artigo 7.º, n.os 4 a 6|p98a7}).' },
        { p: 'Se a renda foi mesmo recebida, continua a pedir recibo: depois de anulares o errado, passas o certo ' +
          '({artigo 115.º, n.º 5, alínea a), do Código do IRS|cirs115}). E o registo de um contrato com recibos emitidos ' +
          'só se anula depois de anulados os recibos ({perguntas frequentes da AT sobre o contrato e o Imposto do Selo, ' +
          '5070|atfaqselo}).' },
      ] },
      { fonte: 'p98a7', texto: 'Fonte principal: Portaria n.º 98-A/2015, artigo 7.º, Diário da República.' },
    ] },

    { id: 'inquilino', titulo: 'Quando o inquilino não vê o recibo', blocos: [
      { p: 'O recibo também conta para o inquilino. Na dedução das rendas da habitação permanente no IRS dele, 15 % das ' +
        'rendas até um limite, a lei conta as rendas comunicadas pelo recibo eletrónico ou pelo Modelo 44 ({artigo ' +
        '78.º-E, n.º 1, alínea a), e n.º 2, alínea b), do Código do IRS|cirs78e}). O inquilino vê os recibos emitidos em nome ' +
        'dele no e-fatura e no e-arrendamento do Portal das Finanças ({perguntas frequentes da AT sobre deduções, ' +
        '3280|atfaqded}).' },
      { grupo: 'Se o recibo não aparece', blocos: [
        { p: 'Vê, por esta ordem:' },
        { info: [
          'Se emitiste o recibo. A AT pede-o no momento em que recebes a renda ({página dos recibos de renda da ' +
            'AT|atrecibos}).',
          'Se o inquilino está no recibo. O recibo leva os inquilinos do registo do contrato, e pode deixar de fora um ' +
            'que não pagou ({perguntas frequentes da AT, 1583|atfaq}). Se o inquilino está mal identificado no contrato, ' +
            'a correção pede a declaração Modelo 2, pelo e-balcão ou num serviço de finanças ({página da AT sobre o ' +
            'contrato de arrendamento urbano|atcontrato}).',
          'Se tens dispensa. As rendas de quem passa recibos em papel chegam ao Portal pelo Modelo 44, depois de o ' +
            'entregares, até ao fim de fevereiro ({perguntas frequentes da AT sobre deduções, 3280|atfaqded}; {artigo ' +
            '115.º, n.º 5, alínea b), do Código do IRS|cirs115}).',
          'Se o contrato está registado no Portal. O recibo emite-se a partir dos contratos que lá estão ({perguntas ' +
            'frequentes da AT sobre as rendas, 5938|atfaq}). Se o senhorio não comunicar o contrato, o inquilino pode ' +
            'fazê-lo ele ({artigo 60.º, n.º 4, do Código do Imposto do Selo|cis60}).',
        ] },
        { p: 'Se as rendas não estiverem no Portal, o inquilino pode registá-las ele e validar os recibos que tem, para ' +
          'contarem nas deduções do IRS desse ano ({perguntas frequentes da AT sobre deduções, 3280|atfaqded}).' },
      ] },
      { fonte: 'cirs78e', texto: 'Fonte principal: artigo 78.º-E do Código do IRS, Diário da República.' },
    ] },

    { id: 'fontes', titulo: 'As fontes oficiais', blocos: [{ fontes: true }] },
  ],
  aviso: { titulo: 'O que este guia é', paragrafos: [
    'Este guia diz o que a lei e a AT dizem a 19 de dezembro de 2026, com a fonte de cada regra. Não é aconselhamento: ' +
      'não conhece o teu contrato. Num caso de fronteira, como uma herança ou uma dispensa duvidosa, confirma com a AT, ' +
      'com um advogado ou com um solicitador.',
    'O Rendorium não emite recibos nem comunica nada à AT: o recibo eletrónico e o Modelo 44 são teus, no Portal das ' +
      'Finanças. A app regista o que fizeste e lembra-te do que falta.',
  ] },
  fecho: { titulo: 'Nenhuma renda sem recibo', texto: 'Cria conta no Rendorium e regista as rendas que recebes: a app ' +
    'mostra as que ainda não têm recibo eletrónico, lembra-te do Modelo 44 se tiveres dispensa e, no fim do ano, monta ' +
    'o resumo do Anexo F com as rendas e as retenções. É grátis.' },
  fontes: [
    { id: 'cirs115', nome: 'Diário da República, Código do IRS, artigo 115.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 115.º', 'Emissão de recibos e faturas') },
    { id: 'cirs8', nome: 'Diário da República, Código do IRS, artigo 8.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 8.º', 'Rendimentos da categoria F') },
    { id: 'cirs19', nome: 'Diário da República, Código do IRS, artigo 19.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 19.º', 'Contitularidade de rendimentos') },
    { id: 'cirs22', nome: 'Diário da República, Código do IRS, artigo 22.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 22.º', 'Englobamento') },
    { id: 'cirs78', nome: 'Diário da República, Código do IRS, artigo 78.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 78.º', 'Deduções à coleta') },
    { id: 'cirs78e', nome: 'Diário da República, Código do IRS, artigo 78.º-E, versão consolidada', url: CIRS + '#:~:text=' + noFragmento('aprovado em anexo ao Decreto-Lei n.º 321-B/90') },
    { id: 'cirs98', nome: 'Diário da República, Código do IRS, artigo 98.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 98.º', 'Retenção na fonte - Regras gerais') },
    { id: 'cirs101', nome: 'Diário da República, Código do IRS, artigo 101.º, versão consolidada', url: noArtigo(CIRS, 'Artigo 101.º', 'Retenção sobre rendimentos de outras categorias') },
    { id: 'cirs101b', nome: 'Diário da República, Código do IRS, artigo 101.º-B, versão consolidada', url: CIRS + '#:~:text=' + noFragmento('Os rendimentos das categorias B, E e F, sempre que o montante de cada retenção seja inferior a') },
    { id: 'dl49', nome: 'Diário da República, Decreto-Lei n.º 49/2025, de 27 de março', url: DR + 'detalhe/decreto-lei/49-2025-912653926' },
    { id: 'civa53', nome: 'Diário da República, Código do IVA, artigo 53.º, versão consolidada', url: noArtigo(CIVA, 'Artigo 53.º', 'Âmbito de aplicação no território nacional') },
    { id: 'p98a5', nome: 'Diário da República, Portaria n.º 98-A/2015, de 31 de março, artigo 5.º, versão consolidada', url: noArtigo(P98A, 'Artigo 5.º', 'Âmbito de aplicação') },
    { id: 'p98a6', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 6.º, versão consolidada', url: noArtigo(P98A, 'Artigo 6.º', 'Emissão do recibo de renda eletrónico') },
    { id: 'p98a7', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 7.º, versão consolidada', url: noArtigo(P98A, 'Artigo 7.º', 'Consulta e anulação de recibo de renda eletrónico') },
    { id: 'p98a8', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 8.º, versão consolidada', url: noArtigo(P98A, 'Artigo 8.º', 'Declaração de rendas') },
    { id: 'p98a9', nome: 'Diário da República, Portaria n.º 98-A/2015, artigo 9.º, versão consolidada', url: noArtigo(P98A, 'Artigo 9.º', 'Cumprimento das obrigações em nome do sujeito passivo') },
    { id: 'p2de2024', nome: 'Diário da República, Portaria n.º 2/2024, de 3 de janeiro: o modelo da declaração Modelo 44', url: DR + 'detalhe/portaria/2-2024-836079146' },
    { id: 'p156', nome: 'Diário da República, Portaria n.º 156/2018, de 29 de maio: o modelo do recibo de renda eletrónico e como se preenche', url: DR + 'detalhe/portaria/156-2018-115407035' },
    { id: 'ias2025', nome: 'Diário da República, Portaria n.º 6-B/2025/1, de 6 de janeiro: o IAS de 2025', url: DR + 'detalhe/portaria/6-b-2025-902111932' },
    { id: 'ias2026', nome: 'Diário da República, Portaria n.º 480-A/2025/1, de 30 de dezembro: o IAS de 2026', url: DR + 'detalhe/portaria/480-a-2025-993056222' },
    { id: 'lgt19', nome: 'Diário da República, Lei Geral Tributária, artigo 19.º, versão consolidada', url: noArtigo(LGT, 'Artigo 19.º', 'Domicílio fiscal') },
    { id: 'cis60', nome: 'Diário da República, Código do Imposto do Selo, artigo 60.º, versão consolidada', url: noArtigo(CIS, 'Artigo 60.º', 'Contratos de arrendamento') },
    { id: 'cc787', nome: 'Diário da República, Código Civil, artigo 787.º, versão consolidada', url: noArtigo(CC, 'Artigo 787.º', '(Direito à quitação)') },
    { id: 'rgit123', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 123.º, versão consolidada', url: noArtigo(RGIT, 'Artigo 123.º', 'Violação do dever de emitir ou exigir recibos ou facturas') },
    { id: 'vot20', nome: 'Assembleia da República, resultado das votações do Plenário de 20 de novembro de 2026 no Orçamento do Estado para 2027', url: AR_DOC + 'wbPreX3yj8FuE67BvKUN6UYawrMw5NYaeAicDLGydjBpx4IgYMOdJPR0%2b2xZik7OhTFQdCqiCDRUfr2r%2ftgE7XPs%2f%2beHgVOlWPzB1TvOW8BjWrlV1RvYRkAb89s%2f87ax32QwDrn3hM063UgQRMAyYf2udiVZFHEjSG6rP506HTDarwxg%2fNyvV5b3jUr8Rzqk4lbty3yiTB1JGN4k2HHXWyaRf28fyO28NW%2fZFOtvjD6%2bwYiffIS122U5eYW7c85Mr5ITV4ZERjM5pZIXsNaLNlcBnVT3ydsr%2f%2bDMHul374DeLt5GBUBDzYaLeN7ou7Ey9w4b7AlaSIiFqnPMZwx3yZxOMLibvqot50jNItpLB%2fwpcfA0jjox62nc4z4vUkWY4gdV%2fMQmEz7oLej5GRV5%2bQ%3d%3d&fich=Resultado+das+vota%c3%a7%c3%b5es+-+20-11-2026.pdf&Inline=true' },
    { id: 'rgit29', nome: 'Diário da República, Regime Geral das Infrações Tributárias, artigo 29.º: a dispensa das coimas, versão consolidada', url: noArtigo(RGIT, 'Artigo 29.º', 'Dispensa das coimas') },
    { id: 'atrecibos', nome: 'AT, Apoio ao contribuinte: os recibos de renda, a dispensa e o Modelo 44', url: AT_ARR + 'Recibos/Paginas/default.aspx' },
    { id: 'atcontrato', nome: 'AT, Apoio ao contribuinte: o contrato de arrendamento urbano, a comunicação e as alterações', url: AT_ARR + 'Contrato%20urbano/Paginas/default.aspx' },
    { id: 'atfaq', nome: 'AT, perguntas frequentes: IRS, rendimentos, deduções e taxas, rendas', url: AT_FAQ + 'faqs-00356.aspx' },
    { id: 'atfaqded', nome: 'AT, perguntas frequentes: IRS, despesas dedutíveis à coleta', url: AT_FAQ + 'faqs-00346.aspx' },
    { id: 'atfaqselo', nome: 'AT, perguntas frequentes: arrendamento, Imposto do Selo, contrato', url: AT_FAQ + 'faqs-00015.aspx' },
    { id: 'folheto44', nome: 'AT, folheto «Modelo 44: declaração anual de rendas recebidas», março de 2026', url: AT + 'apoio_contribuinte/Folhetos_informativos/Documents/rendas_modelo_44.pdf' },
    { id: 'atobito', nome: 'AT, Apoio ao contribuinte: o óbito e a herança indivisa', url: AT + 'apoio_ao_contribuinte/Cidadaos/Dados_pessoais_familia/Familia/Obito/Paginas/default.aspx' },
    { id: 'ptentrada', nome: 'Portal das Finanças, a entrada («Iniciar Sessão»), que abre a tua área pessoal', url: 'https://sitfiscal.portaldasfinancas.gov.pt/geral/dashboard' },
    { id: 'piv29503', nome: 'AT, Informação Vinculativa, processo 29503: os rendimentos prediais de uma herança indivisa', url: AT + 'informacao_fiscal/informacoes_vinculativas/rendimento/cirs/Documents/PIV_29503.pdf' },
  ],
  calculadora: null,
};
