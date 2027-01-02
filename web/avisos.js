/* Novidades de cada publicação.
   ------------------------------
   Ficheiro só de dados: é lido pela app e também pelo service worker (com
   importScripts), por isso não pode tocar em `document` nem em `window`.

   A versão não se escreve à mão em lado nenhum — é a da primeira entrada
   desta lista. Assim não há como publicar novidades e esquecer o número, nem
   subir o número sem dizer o que mudou.

   Cada secção declara que funcionalidades toca. É por funcionalidade e não
   por papel de propósito: quando houver permissões parciais, quem tiver
   acesso a uma funcionalidade vê o que lhe diz respeito, sem precisar de
   pertencer a um papel inteiro. */

var FUNCIONALIDADES = {
  app: 'A aplicação em geral',
  imoveis: 'Imóveis e portefólio',
  contratos: 'Contratos e inquilinos',
  movimentos: 'Movimentos e planeados',
  creditos: 'Créditos à habitação',
  partilha: 'Partilha entre proprietários',
  colaboradores: 'Colaboradores e cargos',
  anexos: 'Fotos e documentos',
  conta: 'Conta e entrada',
  suporte: 'Pedidos de ajuda',
};

var AVISOS = [
  {
    v: 162,
    data: '2027-01-02',
    titulo: 'A cópia dos teus dados leva as fotografias e os documentos',
    seccoes: [
      {
        titulo: 'Os teus dados',
        afeta: ['anexos', 'conta'],
        itens: [
          'Ao guardares uma cópia, nas Definições, podes levar também as fotografias e os documentos, num .zip com uma pasta por imóvel.',
          'Ao repores uma cópia dessas, cada imóvel, contrato ou movimento que voltar traz os ficheiros que tinha.',
          'Na app para Android, as cópias com mais de 25 MB de ficheiros precisam da versão 39.0, que se descarrega nas Definições.',
        ],
      },
    ],
  },
  {
    v: 161,
    data: '2027-01-01',
    titulo: 'Quando já se sabe de um problema, a app diz-to',
    seccoes: [
      {
        titulo: 'A app',
        afeta: ['app', 'suporte'],
        itens: [
          'Quando já se sabe de um problema, uma faixa no topo da app diz-te o que se passa e que já está a ser tratado.',
        ],
      },
      {
        titulo: 'Os teus dados',
        afeta: ['conta', 'suporte'],
        itens: [
          'O que apagas na app sai também da nossa base de dados ao fim de 30 dias.',
          'Quando reabres um pedido sobre os teus dados, a resposta passa a ter um mês a contar desse dia.',
        ],
      },
    ],
  },
  {
    v: 160,
    data: '2027-01-01',
    titulo: 'Pedir os teus dados, na Ajuda',
    seccoes: [
      {
        titulo: 'Pedidos de ajuda',
        afeta: ['suporte', 'conta'],
        itens: [
          'Na Ajuda já podes pedir uma cópia dos teus dados, a correção ou o apagamento, e vês até que dia te respondemos.',
          'A cópia que pedires chega ao próprio pedido, e só tu a descarregas, durante 7 dias.',
        ],
      },
    ],
  },
  {
    v: 159,
    data: '2027-01-01',
    titulo: 'Os pedidos de ajuda não se perdem nem se repetem',
    seccoes: [
      {
        titulo: 'Pedidos de ajuda',
        afeta: ['suporte'],
        itens: [
          'Se a ligação falhar ao enviar e tocares outra vez, a mensagem chega uma vez só.',
          'Se a sessão acabar a meio do envio, o texto está lá quando voltares a abrir a janela.',
          'As capturas vão sem a localização nem o modelo do telemóvel, e a app pergunta antes de fechar a janela com capturas por enviar.',
        ],
      },
    ],
  },
  {
    v: 158,
    data: '2027-01-01',
    titulo: 'As rendas planeadas com quem colabora contigo',
    seccoes: [
      {
        titulo: 'Planeados',
        afeta: ['movimentos', 'colaboradores'],
        itens: [
          'Quem colabora num imóvel teu já não apaga nem muda a data das tuas rendas planeadas só por abrir a app.',
          'Quem vê o contrato e os movimentos trata das rendas por ti, mesmo que não abras a app.',
          'A última renda de um contrato, confirmada por quem colabora, fica confirmada e deixa de mandar emails de atraso.',
        ],
      },
      {
        titulo: 'Colaboradores',
        afeta: ['colaboradores', 'movimentos'],
        itens: [
          'O que adicionaste e apagas num imóvel onde colaboras desaparece também ao dono, mesmo que não possas editar a ficha.',
        ],
      },
    ],
  },
  {
    v: 157,
    data: '2027-01-01',
    titulo: 'A app já não te pede para entrares todos os meses',
    seccoes: [
      {
        titulo: 'Conta',
        afeta: ['conta'],
        itens: [
          'Enquanto usares a app, a sessão mantém-se. Só tens de entrar outra vez se passares 30 dias sem a abrires, se terminares a sessão ou se mudares a palavra-passe noutro aparelho.',
          'O registo de quem fez o quê na app passa a apagar-se ao fim de 2 anos. Quando apagas a conta, o teu nome sai logo dele. Está na Política de Privacidade.',
        ],
      },
      {
        titulo: 'Análise',
        afeta: ['imoveis'],
        itens: [
          'No princípio do ano, a Avaliação usa os últimos 12 meses até entrar a primeira renda, em vez de dizer que o imóvel vale 0 €.',
        ],
      },
      {
        titulo: 'Agenda e Planeados',
        afeta: ['movimentos'],
        itens: [
          'Os planeados de dia 29, 30 ou 31 voltam ao dia certo depois de fevereiro, na Agenda e no calendário do telemóvel.',
          'A app que fica aberta de um dia para o outro passa sozinha ao dia, ao mês e ao ano novos.',
        ],
      },
      {
        titulo: 'Ajuda e sugestões',
        afeta: ['suporte'],
        itens: [
          'Podes responder nos teus pedidos de ajuda e, durante 30 dias, dizer que um pedido concluído não ficou resolvido.',
          'Podes juntar capturas de ecrã a um pedido de ajuda e a cada resposta.',
        ],
      },
    ],
  },
  {
    v: 156,
    data: '2027-01-01',
    titulo: 'Os Termos e a Política de Privacidade de 01/01/2027',
    seccoes: [
      {
        titulo: 'Conta',
        afeta: ['conta'],
        itens: [
          'Os Termos e a Política de Privacidade novos têm a data de 01/01/2027. A app pede-te que os aceites uma última vez, e o ecrã que os pede diz o que muda.',
        ],
      },
    ],
  },
  {
    v: 155,
    data: '2027-01-01',
    titulo: 'O contrato em PDF abre logo',
    seccoes: [
      {
        titulo: 'Contratos',
        afeta: ['contratos'],
        itens: [
          'O contrato em PDF e o acordo para acabar o contrato abrem logo, para os leres antes de os guardar ou enviar.',
          'Na app para Android é preciso a versão 38.0, que se descarrega nas Definições. Num browser que não mostra PDF, o ficheiro continua a descarregar.',
        ],
      },
    ],
  },
  {
    v: 154,
    data: '2027-01-01',
    titulo: 'O acordo para acabar o contrato, completo',
    seccoes: [
      {
        titulo: 'Contratos',
        afeta: ['contratos'],
        itens: [
          'O acordo para acabar o contrato passa a ter tudo: a vistoria, as chaves, as contas, o que se devolve e o que fica da caução, e a quitação dos dois lados.',
          'Traz também o auto de restituição da casa. Se a entrega for depois de assinarem o acordo, sai numa página à parte, para assinar nesse dia.',
        ],
      },
      {
        titulo: 'Definições',
        afeta: ['conta'],
        itens: [
          '«Comunicações» passou a ser uma página só dela, na Conta, com os emails e as notificações.',
        ],
      },
    ],
  },
  {
    v: 153,
    data: '2026-12-31',
    titulo: 'Tudo o que a app te manda, num só sítio',
    seccoes: [
      {
        titulo: 'Definições',
        afeta: ['conta'],
        itens: [
          'As Definições têm uma página nova, «Comunicações», com os avisos por email, as novidades por email e as notificações do telemóvel.',
          'Criar conta deixou de perguntar pelas novidades por email: começam ligadas, e desligas quando quiseres nessa página.',
        ],
      },
    ],
  },
  {
    v: 152,
    data: '2026-12-31',
    titulo: 'As novidades da app, agora por email',
    seccoes: [
      {
        titulo: 'Emails',
        afeta: ['conta'],
        itens: [
          'Quando sai uma versão nova, recebes um email com o que mudou. Desligas em Definições → Comunicações, ou na ligação de cada email, sem iniciar sessão.',
        ],
      },
      {
        titulo: 'Termos e Política de Privacidade',
        afeta: ['conta'],
        itens: [
          'Deixas de os aceitar a cada mudança. Avisamos-te 30 dias antes, na app e por email, e continuar a usar a app passa a contar como aceitar.',
          'O que precisa mesmo do teu sim, como o rasto de utilização ou as notificações no telemóvel, continua a pedir-se à parte.',
        ],
      },
    ],
  },
  {
    v: 151,
    data: '2026-12-31',
    titulo: 'Contratos que acabam quando combinas, e um sino que se lembra',
    seccoes: [
      {
        titulo: 'Contratos e imóveis',
        afeta: ['contratos', 'imoveis'],
        itens: [
          'Podes terminar um contrato num dia que ainda vem: continua em vigor até lá e depois termina sozinho. Até esse dia, podes mudá-lo ou desistir.',
          'Combinaste com o inquilino acabar antes do prazo? A app faz o acordo em PDF, pronto a assinar: está nas opções do contrato e em «Terminar contrato».',
          'Na ficha do imóvel, os dados da caderneta, do registo e da licença chamam-se agora «Dados oficiais».',
        ],
      },
      {
        titulo: 'Partilha entre proprietários',
        afeta: ['partilha', 'movimentos'],
        itens: [
          'Ao mudar as quotas de um imóvel, escolhes se os movimentos antigos ficam com as quotas antigas ou passam às novas. A app diz quantos são.',
          'O sino mostra o que as outras pessoas mudaram nos imóveis e nos grupos que partilhas, e guarda durante 90 dias o que já leste.',
        ],
      },
      {
        titulo: 'Conta e ajuda',
        afeta: ['conta', 'suporte'],
        itens: [
          'Quando não consegues fazer uma coisa, o aviso traz «Pedir ajuda»: abre a resposta, ou um pedido já escrito para enviares.',
          'O email de confirmar a conta tem um botão «Não fui eu»: se alguém usou o teu email, apagas essa conta em dois toques.',
          'Nos avisos, «Já vi» passou a «Fechar».',
        ],
      },
    ],
  },
  {
    v: 150,
    data: '2026-12-31',
    titulo: 'Partilhar e gerir pessoas, sem esperas',
    seccoes: [
      {
        titulo: 'Colaboradores',
        afeta: ['colaboradores'],
        itens: [
          'Ao mudar um cargo, criar ou apagar um convite e remover alguém, a lista muda logo que a ação fica feita.',
        ],
      },
      {
        titulo: 'Partilha entre proprietários',
        afeta: ['partilha'],
        itens: [
          'O mesmo ao ligar contas, partilhar imóveis, responder a uma divisão de quotas, transferir o controlo e sair de um imóvel.',
        ],
      },
    ],
  },
  {
    v: 149,
    data: '2026-12-31',
    titulo: 'Os grupos partilhados, mais rápidos e com volta atrás',
    seccoes: [
      {
        titulo: 'Grupos partilhados',
        afeta: ['partilha'],
        itens: [
          'Ao criar ou desativar a ligação, aceitar ou remover pessoas e adicionar ou remover imóveis, o ecrã muda logo que a ação fica feita.',
          'Se só tu estiveres num grupo partilhado teu, podes torná-lo privado outra vez, com os mesmos imóveis e movimentos.',
        ],
      },
    ],
  },
  {
    v: 148,
    data: '2026-12-31',
    titulo: 'O aviso de um anexo por enviar',
    seccoes: [
      {
        titulo: 'Fotos e documentos',
        afeta: ['anexos'],
        itens: [
          'Ao gravar, já não aparece o aviso de que ainda não foi enviada uma foto de um imóvel que outra pessoa partilhou contigo.',
        ],
      },
    ],
  },
  {
    v: 147,
    data: '2026-12-26',
    titulo: 'O aviso «Antes de começares»',
    seccoes: [
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'O aviso «Antes de começares» aparece uma só vez em cada aparelho. Já não volta quando os Termos são atualizados.',
        ],
      },
    ],
  },
  {
    v: 146,
    data: '2026-12-26',
    titulo: 'As despesas de uma casa sem contrato e o IRS',
    seccoes: [
      {
        titulo: 'Movimentos e IRS',
        afeta: ['app'],
        itens: [
          'Numa casa sem contrato, a ficha e o formulário de uma despesa dizem que não conta no IRS, e porquê, em todas as categorias.',
        ],
      },
      {
        titulo: 'Rendas por confirmar',
        afeta: ['app'],
        itens: [
          'No telemóvel, os botões de cada renda por confirmar ficam alinhados.',
          'A Agenda e os Contratos contam as rendas em atraso mês a mês, com o mesmo número do sino.',
        ],
      },
      {
        titulo: 'Partilha',
        afeta: ['partilha'],
        itens: [
          'Ao partilhar um imóvel acabado de adicionar, a janela mostra a tua quota e a da outra pessoa, em partes iguais.',
          'A janela de um grupo sem imóveis diz onde se cria um grupo partilhado: no +, em «Grupo» e em «Partilhado».',
        ],
      },
      {
        titulo: 'Hipotecas',
        afeta: ['app'],
        itens: [
          'O formulário e o calendário do telemóvel dizem sempre «hipoteca», e não «crédito».',
        ],
      },
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Com a letra do telemóvel no máximo, os separadores de Pessoas e de Grupos leem-se inteiros.',
          'Nos guias, o sinal de percentagem fica sempre na linha do número.',
        ],
      },
      {
        titulo: 'Primeiros passos',
        afeta: ['app'],
        itens: [
          'Numa conta criada sem nome, o passo do perfil fica por fazer até escreveres o teu nome.',
        ],
      },
    ],
  },
  {
    v: 145,
    data: '2026-12-26',
    titulo: 'O teu património com um nome só',
    seccoes: [
      {
        titulo: 'Análise',
        afeta: ['app'],
        itens: [
          'O valor de mercado menos a dívida chama-se «Património líquido» na Visão geral e na Avaliação.',
        ],
      },
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'No sino, os botões são mais altos no telemóvel e tocam-se melhor.',
          'Os Termos explicam as datas que têm no início.',
        ],
      },
    ],
  },
  {
    v: 144,
    data: '2026-12-26',
    titulo: 'As mesmas palavras em toda a app',
    seccoes: [
      {
        titulo: 'Contratos e inquilinos',
        afeta: ['contratos'],
        itens: [
          'Um contrato terminado antes do tempo tem agora «Retomar contrato», e o cartão do que há a comunicar chama-se «Finanças».',
        ],
      },
      {
        titulo: 'Análise e IRS',
        afeta: ['app'],
        itens: [
          'O IRS diz «as Finanças», e as siglas trazem o nome por extenso na primeira vez que aparecem.',
          'Ao escolher uma categoria ou uma coluna, a app diz se o movimento conta no IRS.',
        ],
      },
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Quando a app te manda a um sítio, diz o caminho completo: «Casas → Pessoas → Proprietários».',
          'Um registo novo fica «adicionado» e um que alteraste fica «guardado».',
        ],
      },
    ],
  },
  {
    v: 143,
    data: '2026-12-26',
    titulo: 'Textos mais claros em toda a app',
    seccoes: [
      {
        titulo: 'Movimentos e planeados',
        afeta: ['movimentos'],
        itens: [
          'Três rendas por receber contam como três: a app, o sino e o email dizem quantas são, de que meses e o total.',
          'Ao preencher rendas antigas, o mês que deixares vazio fica por pagar.',
          'Nomes mais claros nos movimentos: «Hipoteca», «Empréstimo recebido», «Devolução de empréstimo» e «Partes à escolha».',
        ],
      },
      {
        titulo: 'Imóveis e portefólio',
        afeta: ['imoveis'],
        itens: [
          'Partilha um imóvel a partir da ficha dele: toca no ⋯ e em «Partilhar».',
          'O IMI, o condomínio e o seguro têm entrada própria na ficha do imóvel, e a app diz quantos planeados nasceram.',
        ],
      },
      {
        titulo: 'Contratos e inquilinos',
        afeta: ['contratos'],
        itens: [
          'Os prazos na lista dos contratos dizem-se por palavras: «Aviso de não renovação tem de chegar até 31/10», «Comunicar às Finanças até 31/01».',
          'Num contrato não habitacional, escreves a atividade do inquilino, e ela sai no contrato em PDF como o único uso do imóvel.',
        ],
      },
      {
        titulo: 'Análise e IRS',
        afeta: ['app'],
        itens: [
          'Os indicadores passaram a ter nome em português: «Fluxo de caixa» em vez de «Cashflow», «Rentabilidade bruta» em vez de «Yield», «Dívida face ao valor» em vez de «LTV». As contas são as mesmas.',
          'O IRS explica as siglas das Finanças, como o VPT, o AIMI e o IAS, e diz «falta pagar» no imposto estimado.',
          'Os guias explicam os termos da lei e dizem em que ponto está cada proposta de lei.',
        ],
      },
      {
        titulo: 'Partilha entre proprietários',
        afeta: ['partilha', 'colaboradores'],
        itens: [
          'O sino avisa-te quando alguém quer ligar-se a ti, propõe novas quotas ou partilha uma casa contigo.',
          'O código que dás a alguém para partilharem casas chama-se «código de partilha» em todo o lado.',
        ],
      },
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'O ecrã da palavra-passe nova tem «Mostrar» e diz o que falta à palavra-passe enquanto a escreves.',
          'Ao apagar a conta, a palavra-passe só se pede a quem a tem.',
          'Os Termos e a Política de Privacidade explicam as siglas e os termos técnicos. O que dizem não mudou, e não tens de os aceitar outra vez.',
        ],
      },
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'A app para Android segue o tamanho de letra do teu telemóvel, até 130%. Precisa da versão 37.0 da app.',
          'Num telemóvel novo com rede lenta, a app espera pelos teus dados em vez de mostrar a conta vazia.',
          'Quando o servidor falha, a app diz o que fazer e que alterações ainda não foram enviadas.',
        ],
      },
    ],
  },
  {
    v: 142,
    data: '2026-12-26',
    titulo: 'Os Termos e a Política de Privacidade de 26/12/2026',
    seccoes: [
      {
        titulo: 'Conta',
        afeta: ['conta'],
        itens: [
          'Os Termos e a Política de Privacidade novos têm a data de 26/12/2026. A app pede-te que os aceites, e o ecrã que os pede diz o que muda.',
        ],
      },
    ],
  },
  {
    v: 141,
    data: '2026-12-25',
    titulo: 'Os Termos novos também por email',
    seccoes: [
      {
        titulo: 'Conta',
        afeta: ['conta'],
        itens: [
          'Quando houver uma versão nova dos Termos ou da Política de Privacidade, recebes um email com o que mudou, se tens o email confirmado e ainda não a aceitaste. A app continua a pedir-te que a aceites.',
        ],
      },
    ],
  },
  {
    v: 140,
    data: '2026-12-25',
    titulo: 'Alterar uma ligação',
    seccoes: [
      {
        titulo: 'Partilha e grupos',
        afeta: ['partilha', 'colaboradores'],
        itens: [
          'O botão «Rodar» de uma ligação de partilha, ou da de um grupo, chama-se agora «Alterar». Faz o mesmo: a ligação antiga deixa de funcionar e nasce outra.',
        ],
      },
    ],
  },
  {
    v: 139,
    data: '2026-12-25',
    titulo: 'Confirmar com um toque',
    seccoes: [
      {
        titulo: 'Movimentos planeados',
        afeta: ['movimentos'],
        itens: [
          'Na ficha de um planeado, o botão «Confirmar» regista logo o movimento, com a data de hoje. Para o veres antes, abre o menu ⋯ e escolhe «Rever e confirmar».',
        ],
      },
    ],
  },
  {
    v: 138,
    data: '2026-12-25',
    titulo: 'A tua foto de perfil',
    seccoes: [
      {
        titulo: 'Conta e partilha',
        afeta: ['conta', 'partilha', 'colaboradores'],
        itens: [
          'Podes ter uma foto de perfil: em «O meu perfil», escolhe «Adicionar foto». Só a vê quem tem uma partilha aceite contigo.',
          'Se entras com a conta Google, usamos a foto dela na próxima entrada. Podes trocá-la ou removê-la quando quiseres.',
        ],
      },
    ],
  },
  {
    v: 137,
    data: '2026-12-25',
    titulo: 'Categorias mais fáceis de ler',
    seccoes: [
      {
        titulo: 'Definições',
        afeta: ['movimentos'],
        itens: [
          'Em Definições › Categorias, etiquetas e IRS, as explicações das categorias passaram para um «?» ao lado do nome, com frases mais curtas.',
        ],
      },
    ],
  },
  {
    v: 136,
    data: '2026-12-25',
    titulo: 'Prédios anteriores a 1951',
    seccoes: [
      {
        titulo: 'Imóveis e contratos',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'Na ficha do imóvel, por baixo da licença de utilização, podes dizer que o prédio é anterior a 1951. O contrato em PDF passa a dizer que a licença não é exigível, sem teres de escrever nada. Junta-lhe um documento com a data da construção.',
        ],
      },
    ],
  },
  {
    v: 135,
    data: '2026-12-25',
    titulo: 'O que apagas não volta',
    seccoes: [
      {
        titulo: 'Movimentos e planeados',
        afeta: ['movimentos'],
        itens: [
          'O que apagaste já não volta a aparecer quando outro aparelho, teu ou de outro proprietário, abre a app muito tempo depois.',
          'Cada contrato fica com uma só renda planeada. Se tinhas duas do mesmo contrato, a mais antiga sai sozinha.',
        ],
      },
    ],
  },
  {
    v: 134,
    data: '2026-12-20',
    titulo: 'Pequenas correções',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Num browser que não deixa a app guardar-se para abrir sem rede, essa recusa já não chega à equipa como um erro da app.',
        ],
      },
    ],
  },
  {
    v: 133,
    data: '2026-12-19',
    titulo: 'Os modelos do contrato em PDF',
    seccoes: [
      {
        titulo: 'Contratos',
        afeta: ['contratos'],
        itens: [
          'O contrato em PDF sai com o modelo da finalidade: habitação permanente, habitação não permanente (com o motivo da transitoriedade, que passa a ser obrigatório) ou não habitacional (renovação de cinco anos).',
          'No formulário do contrato, junto das datas, escolhes se o contrato se renova no fim do prazo, e a cláusula do PDF segue essa escolha.',
          'A Finalidade pergunta-se também num contrato que ainda não comunicaste às Finanças.',
          'Num contrato com a data da celebração, o PDF diz essa data, e não o dia em que o geras.',
          'No PDF, o artigo da matriz tem frase própria, e uma licença «Não exigível» (prédio anterior a 1951) sai na frase que a lei aceita.',
          'Antes de gerar, os avisos dizem o que a lei pede: a licença, a matriz, o certificado energético e os dados das partes.',
        ],
      },
      {
        titulo: 'Declaração do IRS',
        afeta: ['movimentos'],
        itens: [
          'A nota do condomínio diz que o fundo comum de reserva é de pelo menos 10 % da tua parte nas outras despesas do condomínio.',
        ],
      },
    ],
  },
  {
    v: 132,
    data: '2026-12-19',
    titulo: 'A partilha e quem é dono',
    seccoes: [
      {
        titulo: 'Partilha',
        afeta: ['partilha'],
        itens: [
          'A partilha diz agora o que a app faz: quem aceita um convite passa a ver e a gerir os imóveis, e cada convite lembra quem convidar como dono e quem convidar como colaborador.',
        ],
      },
    ],
  },
  {
    v: 131,
    data: '2026-12-19',
    titulo: 'A Declaração do IRS e a lei',
    seccoes: [
      {
        titulo: 'Declaração do IRS',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Um subarrendamento num programa municipal de arrendamento acessível, ou no RSAA, fica isento: a diferença do quadro 5 fica fora do imposto estimado e o contrato vai ao quadro 6E, na página, no texto, na folha e no PDF. Num imóvel que arrendas e subarrendas, o PAA não conta, e «A tratar» diz porquê.',
          'Num imóvel subarrendado, a escolha da isenção do contrato só mostra as que valem no subarrendamento.',
          'As linhas do quadro 5 levam o n.º do campo (5001…), no cartão, no texto, na folha, no PDF e nas rendas de anos anteriores do quadro 8.',
          'Um contrato acabado pelo senhorio sem mudar de taxa diz, no quadro 10 e no PDF, que não há diferença nem juros a pagar.',
          'As regras de 2026 dizem que o Anexo F em vigor serve estes rendimentos e não tem onde assinalar os 10 % nem o RSAA.',
          'Nas rendas de 2027, a Declaração avisa que os 10 % dependem do Orçamento do Estado para 2027.',
          'O cartão do art. 41.º, nas Definições, diz também as obras dos 24 meses antes do arrendamento.',
          'O «?» da Receita, na Visão geral, diz o que o IRS faz com a caução.',
          'Num direito real de habitação duradoura, a app já não diz que a caução é renda nem que a devolução é gasto.',
          'As frases antigas das Novidades que a app já corrigiu levam uma nota com a regra que vale.',
        ],
      },
    ],
  },
  {
    v: 130,
    data: '2026-12-19',
    titulo: 'O aumento nas Projeções',
    seccoes: [
      {
        titulo: 'Projeções',
        afeta: ['app'],
        itens: [
          'Nas Projeções, a nota do aumento anual diz a regra da lei: sem cláusula no contrato, o coeficiente publicado todos os anos; com cláusula, vale a cláusula.',
        ],
      },
    ],
  },
  {
    v: 129,
    data: '2026-12-19',
    titulo: 'Privacidade e termos',
    seccoes: [
      {
        titulo: 'Privacidade e termos',
        afeta: ['conta', 'suporte'],
        itens: [
          'Os pedidos de ajuda que escreves ficam só no nosso suporte: a equipa recebe um aviso com o número do pedido e mais nada.',
          'Os registos de segurança, como o endereço de quem erra a palavra-passe muitas vezes, apagam-se ao fim de 90 dias.',
          'Apagar a conta apaga também os pedidos de ajuda que nos escreveste.',
          'A Política diz quanto tempo ficam as cópias de segurança: 14 dias as diárias, 12 meses as mensais.',
          'O ecrã dos termos novos tem «Guardar uma cópia», para levares os teus dados antes de decidires.',
          'A Política diz o que leva a cópia dos teus dados, e a janela de recusar os termos deixa descarregar as fotos e os documentos.',
          'As alterações aos termos avisam-se na app, no ecrã que pede que as aceites.',
          'A Política explica as datas do início: a da versão e a da última alteração.',
          'Os Termos deixam de indicar a plataforma europeia de litígios em linha, que acabou.',
          'No browser, a página de entrada só fala com a Google quando tocas em «Continuar com o Google».',
          'Os Termos e a Política foram atualizados: na próxima vez que abrires a app, vês o que muda e aceitas a versão nova.',
        ],
      },
    ],
  },
  {
    v: 128,
    data: '2026-12-19',
    titulo: 'Os prazos dos contratos',
    seccoes: [
      {
        titulo: 'Contratos',
        afeta: ['contratos'],
        itens: [
          'Num contrato não habitacional, a app já não pede a oposição nos cinco primeiros anos: diz até quando o senhorio não se pode opor.',
          'Um contrato de habitação não permanente, com o motivo escrito no contrato, ou com «não se renova» já não pede aviso de oposição: a app diz que acaba no fim do prazo.',
          'Num contrato que não se renova sozinho, o «Terminar» e o «Reativar» já não dizem que se renovou: perguntam se continuou por acordo.',
          'Novo campo «Última atualização da renda» no contrato: o aviso do aumento conta um ano depois dela.',
          'O aviso do Modelo 2 de um contrato RSAA ou PAA já não manda pagar o imposto do selo.',
          'O formulário do contrato avisa quando a caução passa de duas rendas, ou as rendas antecipadas passam de três.',
          'O aviso do cartão de cidadão a caducar diz o que a lei pede num contrato novo.',
        ],
      },
    ],
  },
  {
    v: 127,
    data: '2026-12-19',
    titulo: 'O IMI nas boas-vindas',
    seccoes: [
      {
        titulo: 'Boas-vindas',
        afeta: ['app'],
        itens: [
          'Nas boas-vindas, o IMI do exemplo aparece nas três prestações de maio, agosto e novembro, como nos Planeados.',
        ],
      },
    ],
  },
  {
    v: 126,
    data: '2026-12-19',
    titulo: 'Confirmar antes do dia',
    seccoes: [
      {
        titulo: 'Planeados',
        afeta: ['movimentos'],
        itens: [
          'Já podes confirmar um planeado antes do dia previsto: na ficha dele, toca em «Confirmar». O movimento fica com a data de hoje e o planeado passa para a data seguinte. O «Editar» está agora no menu ⋯ da ficha.',
        ],
      },
    ],
  },
  {
    v: 125,
    data: '2026-12-17',
    titulo: 'Notificações no telemóvel',
    seccoes: [
      {
        titulo: 'Notificações',
        afeta: ['app'],
        itens: [
          'O cartão em Definições › Notificações diz se ficaram mesmo ligadas e, se não deu, deixa tentar outra vez. Precisa da app para Android 36.0.',
        ],
      },
    ],
  },
  {
    v: 124,
    data: '2026-12-17',
    titulo: 'A Ajuda ao descer',
    seccoes: [
      {
        titulo: 'Ajuda',
        afeta: ['suporte'],
        itens: [
          'Na Ajuda, os cartões de «Como se faz» e das «Apresentações» já não aparecem ao lado do botão «Voltar» quando desces.',
        ],
      },
    ],
  },
  {
    v: 123,
    data: '2026-12-17',
    titulo: 'Notificações',
    seccoes: [
      {
        titulo: 'Notificações',
        afeta: ['app'],
        itens: [
          'Na app para Android, o que se passa na tua conta, como um pedido da equipa para a ver, pode chegar como notificação no telemóvel. Ativas na app; desligas em Definições › Notificações. Tocas na notificação e abres o sítio certo na app.',
        ],
      },
    ],
  },
  {
    v: 122,
    data: '2026-12-17',
    titulo: 'Os pedidos de ajuda',
    seccoes: [
      {
        titulo: 'Pedidos de ajuda',
        afeta: ['suporte'],
        itens: [
          'Quando a equipa pede para ver a tua conta num pedido de ajuda, diz para quê. O pedido aparece no sino, com o motivo, e abre-se no pedido, onde autorizas ou recusas.',
          'A lista dos teus pedidos fica em dia sozinha: um pedido concluído aparece concluído quando voltas à Ajuda.',
        ],
      },
    ],
  },
  {
    v: 121,
    data: '2026-12-17',
    titulo: 'O menu do Lab',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        soDev: true,
        itens: [
          'Na APK de dev, o menu do Lab só fala da última ida ao back office quando ela não abriu a app da equipa, numa frase curta, com «Ver os detalhes» para o resto.',
        ],
      },
    ],
  },
  {
    v: 120,
    data: '2026-12-17',
    titulo: 'Ver a tua conta, num pedido',
    seccoes: [
      {
        titulo: 'Pedidos de ajuda',
        afeta: ['suporte'],
        itens: [
          'Quando a equipa precisar de ver a tua conta para resolver um pedido teu, pede-to nesse pedido. Recebes o pedido na app e por email, e autorizas ou recusas lá. A autorização vale enquanto o pedido estiver aberto, até 7 dias, e acaba logo quando o pedido fica concluído. Podes removê-la quando quiseres.',
          'A Política de Privacidade diz-o nos pontos 3, 4, 5 e 7, e mostra no topo a data desta alteração.',
        ],
      },
    ],
  },
  {
    v: 119,
    data: '2026-12-17',
    titulo: 'O back office no Samsung',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        soDev: true,
        itens: [
          'Na APK de dev 34.0, o «Back office» do Lab abre a app do back office instalada pelo Samsung Internet, e o menu do Lab diz o que aconteceu na última ida.',
        ],
      },
    ],
  },
  {
    v: 118,
    data: '2026-12-17',
    titulo: 'A vista da equipa',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        soDev: true,
        itens: [
          'Na vista da equipa, quem vê a conta pode adicionar, mudar e remover como a pessoa, para experimentar. Nada fica: desaparece ao sair e a pessoa não o vê.',
        ],
      },
    ],
  },
  {
    v: 117,
    data: '2026-12-17',
    titulo: 'O Lab do dev',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        soDev: true,
        itens: [
          'No Lab, o «Email por confirmar» passou para os Modelos de dados: usa o modelo «Email por confirmar» para abrir o ecrã «Confirma o teu email».',
        ],
      },
    ],
  },
  {
    v: 116,
    data: '2026-12-17',
    titulo: 'Pequenas correções',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Na Política de Privacidade e nos Termos, o texto já não aparece por cima do botão «Voltar» quando desces.',
        ],
      },
    ],
  },
  {
    v: 115,
    data: '2026-12-16',
    titulo: 'Pequenas melhorias de segurança',
    seccoes: [
      {
        titulo: 'Colaboradores e cargos',
        afeta: ['colaboradores'],
        itens: [
          'Quem colabora sem «Adicionar fotos e documentos» já não vê os botões de adicionar fotos e documentos na ficha do imóvel, e as outras mudanças que faz na ficha passam a ficar guardadas.',
        ],
      },
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'Se achas que alguém entrou na tua conta antes de confirmares o email, o ecrã «Confirma o teu email» já te deixa terminar a sessão nos outros aparelhos e mudar a palavra-passe.',
        ],
      },
      {
        titulo: 'Pedidos de ajuda',
        afeta: ['suporte'],
        itens: [
          'A equipa pode pedir para ver a tua conta num pedido teu, para te ajudar mais depressa. Tu autorizas ou recusas nesse pedido. A equipa só vê, não muda nada, e tu vês quem viu e removes a autorização quando quiseres.',
          'Quando autorizas a equipa num pedido, o suporte pode abrir a tua conta só para ler, durante 30 minutos de cada vez, para ver o que tu vês. Cada vez fica na lista «Quem da equipa viu a tua conta», e remover a autorização ou concluir o pedido corta o acesso no mesmo instante.',
        ],
      },
    ],
  },
  {
    v: 114,
    data: '2026-12-14',
    titulo: 'Os teus dados mais protegidos',
    seccoes: [
      {
        titulo: 'Colaboradores e cargos',
        afeta: ['colaboradores'],
        itens: [
          'Os anexos que um colaborador juntou aos teus imóveis ficam contigo quando ele deixa de colaborar.',
          'Quem colabora sem «Ver valores e avaliação» deixa de ver o grupo dos valores na ficha do imóvel, e sem «Ver planeados» as despesas fixas: o servidor já não lhos manda.',
        ],
      },
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'Ao terminar sessão, a app pergunta se o aparelho é teu: se não for, os teus dados saem dele (continuam na tua conta), e o que ainda não tinha chegado à conta é enviado antes.',
          'Se alguém tentar muitas vezes entrar na tua conta, continuas a entrar no telemóvel e no computador onde já entraste antes.',
          '«Recusar e apagar a conta», no ecrã dos termos novos, pede agora a palavra-passe, como o «Apagar a minha conta» das Definições.',
          'Repor a palavra-passe pela ligação do email confirma também o teu email.',
        ],
      },
      {
        titulo: 'Partilha entre proprietários',
        afeta: ['partilha'],
        itens: [
          'Quem partilha um imóvel contigo só vê o teu NIF e o teu Cartão de Cidadão depois de confirmares uma divisão das quotas, ou de entrares por um pedido, um grupo ou uma transferência.',
        ],
      },
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'A app para Android deixa de entrar nas cópias de segurança automáticas do telemóvel: a tua sessão e os teus dados já não vão para a cópia na nuvem. Se usas a app sem conta, guarda as tuas cópias em Definições › Importar e cópias.',
        ],
      },
    ],
  },
  {
    v: 113,
    data: '2026-12-09',
    titulo: 'Contratos inativos',
    seccoes: [
      {
        titulo: 'Contratos e inquilinos',
        afeta: ['contratos'],
        itens: [
          'Um contrato desligado antes de começar aparece como «Inativo», e não como «Terminado», porque nunca esteve em vigor. Continua «Inativo» depois de passar o dia de início. Um contrato que esteve em vigor e foi desligado continua «Terminado».',
          'O filtro do estado, na lista dos contratos, tem também «Inativos».',
        ],
      },
    ],
  },
  {
    v: 112,
    data: '2026-12-09',
    titulo: 'O calendário do telemóvel leva tudo',
    seccoes: [
      {
        titulo: 'Imóveis e portefólio',
        afeta: ['imoveis'],
        itens: [
          'Uma ligação nova do calendário do telemóvel leva as tarefas, as visitas e os planeados, e o calendário chama-se Rendorium. Escolhes o que vai em Definições › Calendário do telemóvel.',
          'A página diz quando o calendário leu a ligação pela última vez: o que mudou depois chega lá na leitura seguinte, e o Google às vezes só lê ao fim de um dia.',
        ],
      },
    ],
  },
  {
    v: 111,
    data: '2026-12-07',
    titulo: 'A ajuda da parte de cada quarto',
    seccoes: [
      {
        titulo: 'Imóveis e portefólio',
        afeta: ['imoveis'],
        itens: [
          'O «?» da parte da casa de cada quarto, e o aviso da Declaração de um imóvel por quartos, citam a regra certa do Código do IRS e dizem que a área é um critério prudente, porque a lei não diz como se reparte uma casa por quartos.',
        ],
      },
    ],
  },
  {
    v: 110,
    data: '2026-12-07',
    titulo: 'O IMI nas prestações da tua nota de cobrança',
    seccoes: [
      {
        titulo: 'Movimentos e planeados',
        afeta: ['movimentos', 'imoveis'],
        itens: [
          'A AT manda a cada dono uma só nota de cobrança do IMI, com todos os prédios dele, e as prestações dependem do total. Os Planeados passam a fazer igual, com os teus imóveis que estão na app: dois imóveis de 300 € são três prestações em cada um. Um imóvel a meias conta metade na nota de cada dono, e as prestações que já pagaste ficam pagas.',
        ],
      },
    ],
  },
  {
    v: 109,
    data: '2026-12-07',
    titulo: 'Puxar para atualizar',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Puxa a página para baixo, no topo, para a atualizar ali mesmo: a app vai buscar o que mudou e fica onde estavas. Também na app do telemóvel.',
        ],
      },
    ],
  },
  {
    v: 108,
    data: '2026-12-07',
    titulo: 'Sem piscar nas janelas empilhadas',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Abrir uma janela por cima de outra (o «Editar» na ficha de um movimento, por exemplo) já não faz o ecrã piscar.',
        ],
      },
    ],
  },
  {
    v: 107,
    data: '2026-12-07',
    titulo: 'As janelas com o teclado',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'No telemóvel, com o teclado aberto, as janelas do movimento, do contrato e da tarefa deixam mais espaço ao formulário, e o campo onde escreves já não foge para debaixo do título.',
        ],
      },
    ],
  },
  {
    v: 106,
    data: '2026-12-07',
    titulo: 'A renovação proposta segue a lei',
    seccoes: [
      {
        titulo: 'Contratos e inquilinos',
        afeta: ['contratos'],
        itens: [
          'Ao renovar um contrato de habitação de um ou dois anos, a data proposta passa a ser a da lei: três anos (cinco num contrato não habitacional). Num contrato celebrado antes de 13 de fevereiro de 2019, continua a repetir a duração.',
        ],
      },
    ],
  },
  {
    v: 105,
    data: '2026-12-07',
    titulo: 'As visitas e os planeados no calendário do telemóvel',
    seccoes: [
      {
        titulo: 'Imóveis e portefólio',
        afeta: ['imoveis'],
        itens: [
          'Nas Definições › Calendário do telemóvel, escolhe o que a ligação leva: as tarefas, as visitas marcadas e os planeados (o que é e o imóvel, nunca os valores nem os nomes). A ligação é a mesma.',
        ],
      },
    ],
  },
  {
    v: 104,
    data: '2026-12-07',
    titulo: 'O calendário do telemóvel no Android',
    seccoes: [
      {
        titulo: 'Imóveis e portefólio',
        afeta: ['imoveis'],
        itens: [
          'No Android, a página do Calendário do telemóvel mostra só o «Copiar», com o caminho do Google Calendar: o «Abrir no calendário» fica no iPhone, no iPad e no Mac, onde funciona.',
        ],
      },
    ],
  },
  {
    v: 103,
    data: '2026-12-07',
    titulo: 'As tarefas com dia, no Calendário e no telemóvel',
    seccoes: [
      {
        titulo: 'Imóveis e portefólio',
        afeta: ['imoveis'],
        itens: [
          'As tarefas podem ter um dia, e uma hora se quiseres: aparecem no Calendário, e no calendário do telemóvel se o ligares em Definições › Calendário do telemóvel.',
        ],
      },
    ],
  },
  {
    v: 102,
    data: '2026-12-07',
    titulo: 'A caixa do pedido à vista com o teclado',
    seccoes: [
      {
        titulo: 'Pedidos de ajuda',
        afeta: ['suporte'],
        itens: [
          'No telemóvel, a caixa do pedido novo na Ajuda fica à vista por cima do teclado enquanto escreves.',
        ],
      },
    ],
  },
  {
    v: 101,
    data: '2026-12-07',
    titulo: 'Os teus pedidos de ajuda abrem-se',
    seccoes: [
      {
        titulo: 'Pedidos de ajuda',
        afeta: ['suporte'],
        itens: [
          'Na Ajuda e sugestões, tocar num pedido abre-o: vês o que escreveste e todas as respostas da equipa.',
        ],
      },
    ],
  },
  {
    v: 100,
    data: '2026-12-07',
    titulo: 'A app Android sem o topo por baixo da barra',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Na app Android (versão 29.0), os guias e os documentos legais deixam de ficar com o topo por baixo da barra do telemóvel.',
        ],
      },
    ],
  },
  {
    v: 99,
    data: '2026-12-03',
    titulo: 'O botão do Google de volta ao tamanho dele',
    seccoes: [
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'No browser, o botão «Continuar com o Google» do ecrã de entrada voltou ao tamanho normal no Chrome, no Safari e no Firefox: o «G» já não ocupa a largura do ecrã.',
        ],
      },
    ],
  },
  {
    v: 98,
    data: '2026-12-03',
    titulo: 'Os avisos ao inquilino contam pela chegada',
    seccoes: [
      {
        titulo: 'Contratos e inquilinos',
        afeta: ['contratos'],
        itens: [
          'No aviso do aumento anual da renda e no da oposição à renovação, a data é aquela até à qual a carta tem de chegar ao inquilino, e não a do envio: a lei conta o prazo a partir da receção. Envia-a com folga.',
        ],
      },
    ],
  },
  {
    v: 97,
    data: '2026-12-02',
    titulo: 'A versão da app para Android nas Definições',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Na app para Android, as Definições mostram a versão da app instalada e avisam quando há uma nova. A partir da versão 28.0, o botão «Descarregar a versão nova» descarrega-a sem sair da app, e basta tocar na notificação para a instalar.',
          'O ficheiro da app para Android passa a chamar-se Rendorium.apk.',
        ],
      },
    ],
  },
  {
    v: 96,
    data: '2026-12-02',
    titulo: 'A lista das contas Google na app para Android',
    seccoes: [
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'Na app para Android, «Continuar com o Google» abre a escolha de conta da Google própria para botões, que aparece também nos telemóveis onde a lista não abria. Precisa da versão 27.0 da app: descarrega-a nas Definições, no browser.',
        ],
      },
    ],
  },
  {
    v: 95,
    data: '2026-12-02',
    titulo: 'O teclado já não tapa o que escreves na app para Android',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Na app para Android, uma caixa de texto no fundo do ecrã sobe quando o teclado abre, em vez de ficar por baixo dele. Precisa da versão 26.0 da app: descarrega-a nas Definições, no browser.',
        ],
      },
    ],
  },
  {
    v: 94,
    data: '2026-12-02',
    titulo: 'O «Já vi» parece um botão',
    seccoes: [
      {
        titulo: 'O IRS',
        afeta: ['app'],
        itens: [
          'Em «A tratar antes de entregar», o «Já vi» e o «Mostrar» têm o contorno dos outros botões, para não se confundirem com o texto.',
        ],
      },
    ],
  },
  {
    v: 93,
    data: '2026-12-02',
    titulo: 'Fechar o aviso do reembolso do seguro',
    seccoes: [
      {
        titulo: 'O IRS',
        afeta: ['app'],
        itens: [
          'No aviso do reembolso do seguro, o botão «Não é» passou a dizer «Fechar». Faz o mesmo: esconde o aviso sem mudar a receita.',
        ],
      },
    ],
  },
  {
    v: 92,
    data: '2026-12-02',
    titulo: 'Entrar com o Google na app para Android',
    seccoes: [
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'Na app para Android, «Continuar com o Google» mostra a lista das tuas contas Google por cima da app, como nas outras apps, sem abrir o browser. Precisa da versão 25.0 da app: descarrega-a nas Definições.',
        ],
      },
    ],
  },
  {
    v: 91,
    data: '2026-12-02',
    titulo: 'O aviso do reembolso do seguro diz porque pergunta',
    seccoes: [
      {
        titulo: 'O IRS',
        afeta: ['app'],
        itens: [
          'O aviso do reembolso do seguro diz porque pergunta, põe as duas hipóteses lado a lado e tem «Não é», que o esconde sem mudar a receita.',
        ],
      },
    ],
  },
  {
    v: 90,
    data: '2026-12-02',
    titulo: 'A ficha de um movimento não muda de altura',
    seccoes: [
      {
        titulo: 'Movimentos',
        afeta: ['movimentos'],
        itens: [
          'A ficha de um movimento aberta da lista fica sempre com a mesma altura enquanto passas de um para outro com as setas: as setas ficam no mesmo sítio, e já não fechas a janela por engano.',
        ],
      },
    ],
  },
  {
    v: 89,
    data: '2026-12-01',
    titulo: 'A seleção dos Movimentos e o Google na app Android',
    seccoes: [
      {
        titulo: 'Movimentos',
        afeta: ['movimentos'],
        itens: [
          'Na seleção de vários movimentos, a barra de baixo tem só Editar e Apagar, no telemóvel e no computador: o Editar muda a categoria, a coluna do Anexo F e as etiquetas.',
          'Segurar um movimento a meio da lista já não leva a página ao topo, e a lista também fica no sítio quando sais da seleção ou aplicas uma mudança.',
        ],
      },
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'Na app Android, entrar com o Google já funciona: abre-se o browser por cima da app, escolhes a conta e voltas à app com a sessão iniciada. Precisas da versão nova da app.',
        ],
      },
    ],
  },
  {
    v: 88,
    data: '2026-11-30',
    titulo: 'As colunas do Splitwise e os avisos do IRS que se resolvem no sítio',
    seccoes: [
      {
        titulo: 'Movimentos',
        afeta: ['movimentos'],
        itens: [
          'Na importação do Splitwise escolhes a coluna do CSV de cada campo (data, descrição, montante, categoria e moeda), e um CSV feito à mão já se importa.',
          'Um CSV do Splitwise que chega com os acentos estragados (por ter passado por uma app de mensagens) lê-se direito, e o «Liquidar todos os saldos» já não entra como despesa.',
          'Na ficha de um movimento aberta da lista, passas ao anterior ou ao seguinte pelas setas do cabeçalho ou deslizando para o lado, sem fechar a janela.',
          'Na seleção dos Movimentos, escolhes a coluna do Anexo F de várias despesas de uma vez, no Editar, e o Aplicar tem Anular.',
        ],
      },
      {
        titulo: 'O IRS',
        afeta: ['app'],
        itens: [
          'O aviso do reembolso do seguro diz que se muda a Categoria e a Subcategoria, e com um só reembolso tem o botão «É uma indemnização», que faz a mudança.',
          'O aviso das despesas que a AT não aceita tem «Confirmar as N», que as marca como não dedutíveis e remove o aviso da lista.',
          'Os avisos cinzentos, que só informam, têm «Já vi»: saem da lista até mudarem, e «Mostrar» trá-los de volta.',
        ],
      },
    ],
  },
  {
    v: 87,
    data: '2026-11-30',
    titulo: 'A seta das janelas, os quartos em cartões e as rendas pagas em parte',
    seccoes: [
      {
        titulo: 'Janelas',
        afeta: ['app'],
        itens: [
          'Com várias janelas abertas umas sobre as outras, a seta no topo volta à anterior e o X fecha todas de uma vez.',
        ],
      },
      {
        titulo: 'O IRS',
        afeta: ['app'],
        itens: [
          'A página chama-se só «IRS»: além do Anexo F, tem o Anexo J e a categoria B.',
        ],
      },
      {
        titulo: 'Imóveis',
        afeta: ['imoveis'],
        itens: [
          'Num imóvel arrendado por quartos, cada quarto tem o seu cartão, com a parte da casa por baixo do título.',
          'O «É só meu» dos donos mostra que está a guardar, e um segundo toque já não manda outra vez.',
        ],
      },
      {
        titulo: 'Movimentos',
        afeta: ['movimentos'],
        itens: [
          'A coluna do Anexo F de uma despesa volta a escolher-se num menu, com a da categoria já escolhida.',
          'As rendas pagas só em parte entram no «Registar as rendas em falta» com o que falta delas já escrito.',
        ],
      },
    ],
  },
  {
    v: 86,
    data: '2026-11-28',
    titulo: 'O nome de qualquer freguesia e os movimentos numa folha de cálculo',
    seccoes: [
      {
        titulo: 'Imóveis',
        afeta: ['imoveis'],
        itens: [
          'O código da freguesia preenche o nome de qualquer freguesia do país, com a designação oficial do INE, além do distrito e do concelho.',
        ],
      },
      {
        titulo: 'Movimentos',
        afeta: ['movimentos'],
        itens: [
          'Os movimentos exportam-se numa folha de cálculo (.xlsx), que abre certa no Excel, no Numbers e no Google Sheets do telemóvel, com os valores como números.',
        ],
      },
      {
        titulo: 'Termos',
        afeta: ['app'],
        itens: [
          'Os Termos falam da folha de cálculo do Anexo F em vez do CSV: vais vê-los outra vez para os aceitares.',
        ],
      },
    ],
  },
  {
    v: 85,
    data: '2026-11-28',
    titulo: 'A situação fiscal no topo, a folha de cálculo do Anexo F e a parte de cada quarto',
    seccoes: [
      {
        titulo: 'A Declaração',
        afeta: ['app'],
        itens: [
          'A tua situação fiscal está no topo da página do IRS, numa ou duas linhas; as explicações estão num «?».',
          'Os números do topo abrem numa janela, com o que contam, em vez de esticarem a página.',
          'Copiar um valor dá-o sem espaços nem €, pronto a colar no Portal, e o NIF com os nove algarismos seguidos.',
          'O Anexo F exporta-se numa folha de cálculo (.xlsx), que abre certa também no Google Sheets do telemóvel: as linhas dos quadros, o que fica a tratar e a estimativa, cada um na sua folha.',
          'Sem rendas no ano, a página diz que contratos ainda não as têm e o que aparece com a primeira; um imóvel lá fora sem rendas tem o cartão do Anexo J a dizê-lo.',
          'Os valores dos cartões já não ficam cortados no telemóvel.',
        ],
      },
      {
        titulo: 'Imóveis',
        afeta: ['imoveis'],
        itens: [
          'Num imóvel por quartos, cada quarto tem a sua parte da casa (%), e a Declaração conta os gastos da casa pela soma dos quartos arrendados em cada dia.',
          'O código da freguesia preenche o distrito e o concelho (e a freguesia, quando a app sabe o nome) sem mexer no que escreveste.',
          'As escolhas de sim ou não dos formulários são todas interruptores.',
        ],
      },
      {
        titulo: 'Contratos e planeados',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Na ficha do contrato, a comunicação da duração às Finanças aparece à cabeça do «Perante a AT», com o botão para a marcar.',
          'Por baixo de «Este contrato tem alguma particularidade fiscal?», a app diz que isenção as datas do contrato permitem.',
          '«Escrever outra taxa» tem a forma de um botão, e o campo do imposto abre no lugar dele.',
          'Um encargo a cargo do inquilino suspende o planeado dele (fica em «Suspensos»), e volta quando o desligas.',
          'Uma renda paga em parte mostra o que fica em dívida, no «Por confirmar», no sino, na vista geral e nas fichas do contrato e do inquilino.',
        ],
      },
      {
        titulo: 'O guia do IRS',
        afeta: ['app'],
        itens: [
          'No guia de declarar as rendas, cada artigo abre o texto da lei no Diário da República.',
        ],
      },
    ],
  },
  {
    v: 84,
    data: '2026-11-26',
    titulo: 'A situação fiscal mais clara, o + no imóvel do filtro e o CSV para o Google Sheets',
    seccoes: [
      {
        titulo: 'A Declaração',
        afeta: ['app'],
        itens: [
          'O cartão da situação fiscal de cada ano diz em frases o que está escolhido e porque importa, com o botão «Mudar a situação fiscal».',
          'No CSV do Anexo F, os avisos e as notas vêm em secções à parte, depois de uma linha em branco, para não se confundirem com as linhas da declaração; e o ficheiro abre com os acentos certos também no Google Sheets.',
          'O ⋯ das categorias que o IRS usa já não tem o texto de ajuda: só as ações.',
        ],
      },
      {
        titulo: 'Movimentos e planeados',
        afeta: ['movimentos', 'imoveis'],
        itens: [
          'Com o filtro num só imóvel, o + já abre a receita ou a despesa nesse imóvel, ligada ao contrato.',
          'Um imóvel marcado como vendido deixa de mostrar os planeados depois da venda (a prestação do crédito, a renda do contrato e os outros); «Desfazer venda» devolve-os.',
        ],
      },
      {
        titulo: 'Partilha',
        afeta: ['partilha'],
        itens: [
          'Partilhar uma casa com a mesma divisão que já tinha deixou de pedir confirmação aos outros donos.',
        ],
      },
    ],
  },
  {
    v: 83,
    data: '2026-11-25',
    titulo: 'A data de celebração à vista, e um «?» em cada pergunta do IRS no contrato',
    seccoes: [
      {
        titulo: 'O contrato',
        afeta: ['contratos'],
        itens: [
          'A data de celebração escreve-se diretamente, sem «Foi assinado noutro dia». Num contrato novo vem com o dia de hoje; num que já tinhas vem com o início, e gravar sem mexer não muda nada.',
          'Se a data de celebração ficar depois do início, o contrato avisa logo por baixo, para corrigires se assinaram antes.',
          'As perguntas do IRS no contrato têm agora um «?» ao lado. Toca nele para leres a explicação; por baixo da pergunta fica só o que diz respeito a este contrato.',
        ],
      },
    ],
  },
  {
    v: 82,
    data: '2026-11-23',
    titulo: 'Formulários mais curtos, e a Declaração mais certa nas rendas, nas taxas e nos gastos',
    seccoes: [
      {
        titulo: 'O contrato',
        afeta: ['contratos'],
        itens: [
          'O formulário do contrato ficou mais curto: cada pergunta só aparece quando conta. «Já o comunicaste às Finanças?» responde-se com «Ainda não», «Sim, tem n.º» ou «Não vou declarar».',
          'Depois de «Sim, tem n.º», o contrato pede o n.º e a finalidade. O que é raro, como uma isenção ou rendas na categoria B, fica atrás de «Este contrato tem alguma particularidade fiscal?».',
          'O imposto sobre a renda já não é um campo à vista: a app usa a taxa do ano, e se quiseres outra tocas em «Escrever outra taxa».',
          'Os encargos que o inquilino paga abrem com uma pergunta, e a água, a luz e o gás escolhem-se numa só: pagos à parte, incluídos na renda ou não se aplica.',
          'Num prédio rústico, o contrato pergunta se é um arrendamento rural. As rendas dele não pedem recibo eletrónico.',
          'Um contrato que já acabou tem «Registar recebimento», para a renda em atraso ou a indemnização ficarem ligadas a ele.',
        ],
      },
      {
        titulo: 'As rendas',
        afeta: ['movimentos', 'contratos'],
        itens: [
          'O formulário da renda só mostra «Retido na fonte» quando o inquilino retém. Nos outros casos, tocas em «O inquilino reteve IRS?».',
          'A pergunta «Entrou menos do que a renda: porquê?» ganhou a retenção na fonte, e aparece também sem planeado, quando a renda fica abaixo da do contrato.',
          'Ao confirmar uma renda, há agora «Confirmar e emiti o recibo»: marca o recibo eletrónico no mesmo toque.',
          'O Confirmar pergunta o que muda a Declaração: o dia em que entrou a renda de janeiro, a retenção que a renda anterior teve, uma renda abaixo da do contrato e duas rendas no mesmo mês.',
          'Numa casa com vários contratos, a renda pede o contrato a que pertence, e numa receita nova escolhes o imóvel ou «Sem imóvel». Assim nenhuma renda fica fora da Declaração.',
          'A cedência de uso de uma parte do prédio, como um cartaz ou uma antena, pede o NIF de quem paga e o n.º da cedência, e pede recibo eletrónico como a renda.',
        ],
      },
      {
        titulo: 'As despesas',
        afeta: ['movimentos'],
        itens: [
          'Numa despesa, a coluna do Anexo F diz-se numa linha, com «Mudar». A escolha só aparece quando a categoria não decide sozinha.',
          'Numa casa com outros donos, dizes se a despesa é o total da casa ou só a tua parte. No IMI, a resposta é obrigatória.',
          'As obras sem subcategoria, a cozinha, a casa de banho e as remodelações passam a «a confirmar»: reparar o que existia deduz-se, o que acrescenta valor não. As que já tinhas aparecem em «A tratar».',
          'A ficha de cada despesa diz o que a Declaração faz com ela, por exemplo quando foi paga com a casa sem contrato.',
          'Os reembolsos contam na Declaração mesmo com «Reembolsos» fora dos totais: o do inquilino como renda, e os do seguro, do condomínio e do Estado a abater ao gasto que devolvem.',
          'As despesas do Splitwise que alguém da casa apagou já não voltam quando outra pessoa importa o grupo outra vez.',
        ],
      },
      {
        titulo: 'Os imóveis',
        afeta: ['imoveis'],
        itens: [
          'O formulário do imóvel pergunta só o que conta para ti. O que o Anexo F pede da caderneta fica num grupo à vista, e a ficha diz o que falta, com «Preencher».',
          'Um imóvel no estrangeiro marca-se com «O imóvel fica fora de Portugal», e os campos que só servem em Portugal saem do formulário.',
          'Num imóvel arrendado por quartos podes dizer que parte da casa se arrenda. Os gastos da casa contam só nessa parte.',
          'Quem subarrenda um quarto escreve a renda que paga por essa parte, e só essa abate na Declaração.',
          'Com «Uso próprio» e contratos ainda em vigor, o formulário avisa e oferece «Terminar o contrato».',
          'Por baixo do condomínio, a app explica o fundo comum de reserva: escreve a quota sem ele.',
        ],
      },
      {
        titulo: 'A Declaração',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'A Declaração começa pelo que se copia: os números, o que falta tratar e os quadros. A tua situação fiscal fica numa linha no fim, com «Mudar», e os prazos só aparecem quando há algum.',
          'Em «A tratar», alguns avisos resolvem-se no próprio sítio: «É só meu» no dos donos, «Marcar as N como emitidas» no dos recibos, e o do imposto do selo abre a despesa já preenchida.',
          'A renovação feita desde outubro de 2023 de um contrato de 2019 a 2023 passa a 13 %, como a AT. (Nota de 2026-12-19: para a AT, os 13 % são o caso de um contrato de 5 a 10 anos renovado pelo mesmo período (Ofício Circulado 20268/2024, ponto 8). As reduções contam-se como se a lei nova valesse desde o início, e um contrato de menos de 5 anos deixa de ter redução: renovado pela mesma duração, paga 25 %. A taxa de cada contrato está na ficha dele.)',
          'O limite dos 2 300 € das rendas a 10 % conta o que recebeste a dividir pelos meses do contrato no ano: pagar três meses de uma vez já não te faz perder os 10 %.',
          'Cada gasto vai ao contrato que estava em vigor quando o pagaste, e a renda recebida depois de venderes o imóvel já não se perde.',
          'O imposto estimado diz à vista que usa as taxas do continente e o que não estima. Num ano sem regras já não mostra um número.',
          'O PDF e o CSV seguem a ordem das colunas do impresso, dizem a resposta do quadro 4.2C, separam o Anexo J de cada titular na declaração conjunta e dizem que o quadro 8 é facultativo.',
          'A Declaração avisa agora as rendas registadas por estimativa, a renda sempre abaixo da do contrato, a caução devolvida num ano sem rendas e o código de uma freguesia que deixou de existir.',
        ],
      },
      {
        titulo: 'Os imóveis partilhados',
        afeta: ['imoveis', 'partilha'],
        itens: [
          'Quando alguém entra num grupo de imóveis, ou aceitas um pedido de partilha, a app pergunta desde quando a pessoa é dona: desde sempre ou desde um dia.',
          'Quando alguém sai de um grupo, é removido ou o grupo é apagado, quem fica com os imóveis recebe um aviso.',
          'O cartão das quotas responde-se na ficha do imóvel, com «É só meu» ou «Há outros donos».',
        ],
      },
      {
        titulo: 'Os prazos e os recibos',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'O aviso do recibo por emitir tem «Marcar como emitido»: um toque, com Anular.',
          'As rendas da categoria B e as de um arrendamento rural deixam de pedir recibo eletrónico. A categoria B usa a fatura da tua atividade.',
          'No formulário do inquilino, a retenção é uma pergunta de três respostas. Marcar que retém propõe a retenção na renda planeada.',
          'O guia do IRS explica os contratos longos de antes de 2023, o IMI pago com a casa vazia e o que pede cuidado na cozinha e na casa de banho.',
        ],
      },
    ],
  },
  {
    v: 81,
    data: '2026-11-23',
    titulo: 'A Declaração: o resumo de 2025, o quadro 10 e os imóveis partilhados',
    seccoes: [
      {
        titulo: 'O resumo de 2025 mudou',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'O resumo de 2025 muda com esta versão: a caução passa a contar como renda do ano em que a recebes, e o seguro multirriscos, o fundo de reserva, a reparação de eletrodomésticos, o notário e a avaliação deixaram de se deduzir, porque a AT não os aceita. «A tratar» mostra essas despesas e porque não contam.',
          'Se já entregaste a declaração de 2025 com números da app, confere-a com o resumo de agora e vê se precisas de entregar uma declaração de substituição.',
        ],
      },
      {
        titulo: 'Os contratos',
        afeta: ['contratos'],
        itens: [
          'Terminar um contrato cujo prazo já tinha acabado pergunta se ele continuou: com «Sim», a app regista as renovações e guarda o dia em que acabou mesmo.',
          'Ao terminar, podes registar logo a devolução da caução, que é um gasto do ano em que a devolves. Num contrato já terminado, a ficha pergunta se a devolveste.',
          'Com um inquilino empresa, o contrato pergunta só se identifica pelo nome quem lá mora. Se não identifica, a Declaração conta-o como não habitacional, e a ficha diz porquê.',
          'Se marcaste na app antiga a comunicação das rendas de um ano, a ficha do contrato pergunta agora o dia em que comunicaste a duração do contrato, em vez de dizer que foi fora do prazo.',
          'Apagar um contrato ou um inquilino com rendas de um ano ainda por declarar diz o que a Declaração perde e propõe terminar o contrato.',
        ],
      },
      {
        titulo: 'A Declaração',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'A Declaração mostra o quadro 10 dos contratos que acabaram, com a identificação do prédio, o titular e o inquilino, mesmo num ano sem rendas, e pede-te para confirmar o ano de início do benefício quando a app não o sabe. O PDF, o CSV e o texto dizem o mesmo.',
          'Na tributação conjunta com o cônjuge sem conta na app, podes dizer que os bens são comuns do casal: a parte dele entra numa linha própria.',
          '«A tratar» avisa quando um comproprietário saiu do imóvel, quando há uma divisão de quotas à espera de confirmação ou quotas que não somam 100 %, e quando há rendas de meses depois do fim de um contrato. As rendas depois do prazo num contrato sem redução deixam de ser uma falta.',
        ],
      },
      {
        titulo: 'Os imóveis partilhados',
        afeta: ['imoveis', 'partilha'],
        itens: [
          'Ao partilhar um imóvel, a app parte das quotas que já escreveste e pergunta desde quando a outra pessoa é dona: desde sempre ou desde um dia. A Declaração conta cada ano com quem era dono nesse ano.',
          'Num imóvel só teu, a pergunta dos outros donos fora da app está no próprio formulário. Contam os donos ou, havendo usufruto, os usufrutuários.',
          'Quando um comproprietário sai, apaga a conta ou apaga um imóvel que partilhavas, recebes um aviso com o dia e com quem ficou com a quota dele.',
        ],
      },
      {
        titulo: 'As categorias, as cópias e o Splitwise',
        afeta: ['movimentos', 'app'],
        itens: [
          'Mudar o nome a uma categoria que o IRS lê já não deixa de fora da Declaração as rendas e o IMI dos planeados, nem o que outra conta da mesma casa regista, e «Repor as de origem» devolve-lhes o nome de origem.',
          'Repor uma cópia de segurança com sessão iniciada já não apaga o que os comproprietários e os teus outros aparelhos registaram depois dela, e a pergunta diz a data da cópia e o que sai.',
          'Na importação do Splitwise, se o grupo tem o inquilino ou outra pessoa que não é dona, a app pergunta quem e lança só a parte dos donos. Uma despesa lançada tarde no Splitwise já não fica de fora.',
        ],
      },
    ],
  },
  {
    v: 80,
    data: '2026-11-18',
    titulo: 'A Declaração: os quadros raros, o Anexo J e a renda abaixo do recibo',
    seccoes: [
      {
        titulo: 'Os contratos',
        afeta: ['contratos'],
        itens: [
          'O contrato conhece o direito real de habitação duradoura (quadro 4.3), as rendas tributadas na categoria B, os prédios rústicos arrendados a entidades de gestão florestal (quadro 6C) e os imóveis fora de Portugal, com o imposto que pagaste lá. Num imóvel fora de Portugal, os prazos seguem a lei do país do imóvel.',
          'Podes marcar os encargos que ficam a cargo do inquilino (condomínio, IMI, seguro, água, luz e gás): o planeado desse encargo deixa de se pedir enquanto o contrato estiver em vigor.',
        ],
      },
      {
        titulo: 'Os imóveis',
        afeta: ['imoveis'],
        itens: [
          'O código da freguesia aceita as letras da AT (como 0302FE), e um código de uma união de freguesias desagregada em outubro de 2025 mostra as freguesias repostas e pede que o confirmes na caderneta.',
          'Podes marcar um imóvel reabilitado (quadro 6A), uma Loja com História (quadro 6B) e o país de um imóvel fora de Portugal (Anexo J).',
        ],
      },
      {
        titulo: 'As rendas',
        afeta: ['movimentos', 'contratos'],
        itens: [
          'Quando registas uma renda abaixo da do planeado, a app pergunta porquê. Um pagamento parcial deixa o resto em dívida. Uma comissão, uma obra ou um encargo descontado ficam com a renda inteira e a despesa à parte, como o IRS pede.',
        ],
      },
      {
        titulo: 'A Declaração',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'A Declaração mostra o quadro 4.3, os quadros 6A, 6B e 6C, as rendas de imóveis no estrangeiro para o Anexo J (sem estimativa do imposto) e as da categoria B à parte. O PDF, o CSV e o texto dizem o mesmo.',
          '«A tratar» pergunta pelas rendas abaixo do recibo e pelas recebidas antes do início do contrato, avisa das retenções de inquilinos particulares e dos códigos de freguesia que mudaram em 2025, e repõe num toque o custo total das despesas antigas do Splitwise. A nota da tributação conjunta passa a só informar.',
          'A simulação do englobamento saiu: o guia explica a escolha e o Portal das Finanças simula as duas.',
        ],
      },
    ],
  },
  {
    v: 79,
    data: '2026-11-18',
    titulo: 'A Declaração: cauções, reembolsos, quadro 5 e Splitwise',
    seccoes: [
      {
        titulo: 'Os contratos',
        afeta: ['contratos'],
        itens: [
          'O contrato pergunta o que a Declaração precisa de saber: a isenção das rendas antigas e do ex-alojamento local passado a arrendamento, o envio ao IHRU, se a renda inclui a água, a luz e o gás, o que se paga à parte e as obras antes do início.',
          'Ao guardar um contrato com rendas antecipadas ou caução, a app propõe registá-las com o dia em que as recebeste.',
        ],
      },
      {
        titulo: 'A Declaração',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'A caução conta no ano em que a recebes, tal como os reembolsos que o inquilino te paga e as indemnizações, que têm linha própria. As rendas que devolveste abatem. A caução não conta para o limite das rendas moderadas.',
          'Quem subarrenda tem o quadro 5. As colunas têm os nomes do impresso, os contratos antigos mostram a pergunta da atualização de 2023, e o quadro 9 lista os prédios.',
          '«A tratar» mostra as receitas que a app não conta como renda, os reembolsos do seguro, as despesas sem imóvel, as obras por confirmar e os imóveis em que falta dizer se há outros donos fora da app. O PDF, o CSV e o texto dizem o mesmo que a página.',
        ],
      },
      {
        titulo: 'Os movimentos',
        afeta: ['movimentos'],
        itens: [
          'A ficha de uma caução ou de um reembolso do inquilino diz se o recibo eletrónico já foi emitido, como a de uma renda.',
          'A importação do Splitwise lança o custo total de cada despesa e deixa a tua quota à Declaração. Reconhece o IMI, o AIMI, a prestação do crédito e os acertos entre vocês. Deixa de fora os reembolsos e as despesas noutra moeda, até escreveres o valor em euros. Não repete o que já importaste nem o que apagaste, e diz quanto entra em cada ano.',
        ],
      },
      {
        titulo: 'O guia do IRS',
        afeta: ['app'],
        itens: [
          'O guia «Declarar as rendas» diz o que não vai ao Anexo F (as rendas da categoria B e os imóveis fora de Portugal), que renda declaras quando uma gestora ou uma obra a desconta, a taxa de 5 % dos imóveis reabilitados e onde tirar o código da freguesia depois da reposição de 2025.',
        ],
      },
    ],
  },
  {
    v: 78,
    data: '2026-11-17',
    titulo: 'Contratos, prazos e Declaração: o que a AT pede',
    seccoes: [
      {
        titulo: 'Os contratos',
        afeta: ['contratos'],
        itens: [
          'Terminar um contrato pergunta o dia em que acabou e o motivo, e o fim do contrato fica o do prazo: a Declaração usa-os para o quadro 10 e para a taxa. Reativar já não apaga o fim, e com o prazo passado oferece renovar.',
          'A comunicação da duração às Finanças marca-se uma vez por contrato e por renovação, com o dia em que a fizeste. O início do contrato passa a ser obrigatório.',
          'Com um inquilino empresa num contrato de habitação, o contrato pergunta se identifica quem lá mora e proíbe a sublocação, que é o que a AT pede para ser habitação.',
        ],
      },
      {
        titulo: 'Os prazos da AT',
        afeta: ['contratos'],
        itens: [
          'Os prazos seguem a lei: a comunicação da duração pede-se uma vez por contrato e por renovação, a cessação só quando o contrato acabou mesmo, o recibo (também o da caução) no dia em que recebes, e a oposição à renovação com a antecedência do período. O envio ao IHRU e a comunicação de fevereiro marcam-se no próprio aviso.',
        ],
      },
      {
        titulo: 'As rendas e os planeados',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Confirmar uma renda de dezembro em janeiro pergunta o dia em que entrou: a renda conta no IRS do ano em que a recebes. Com retenção na fonte, a renda planeada guarda o que entra, e a retenção acompanha a renda.',
          'Uma renda registada pelo + já vem ligada ao contrato e à categoria Rendas, com o mês a que respeita; numa renda em atraso o mês é obrigatório. Na ficha de um inquilino empresa podes confirmar que ele não retém.',
        ],
      },
      {
        titulo: 'Os imóveis',
        afeta: ['imoveis', 'partilha'],
        itens: [
          'Na ficha do imóvel podes dizer quem mais é dono fora da app e a quota de cada um, e cada mudança das quotas fica com o dia em que começa: a Declaração usa a quota de cada dia.',
          'Um imóvel vendido marca-se no ⋯ da ficha: sai das listas e os planeados dele param no dia da venda, e as rendas ficam na Declaração dos anos em que foi teu.',
        ],
      },
      {
        titulo: 'As categorias',
        afeta: ['app'],
        itens: [
          'Mudar o nome a uma categoria que o IRS lê (as Rendas, o IMI, as Devoluções…) já não a faz sair da Declaração, e essas categorias já não se removem por engano. As colunas do Anexo F ganham «A confirmar em cada despesa», e as Projeções dizem que o IRS é sobre as rendas brutas.',
        ],
      },
      {
        titulo: 'A Declaração',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'A tua situação fiscal é de cada ano: ligar a tributação conjunta em 2026 já não muda 2025. Na conjunta escolhes o cônjuge e a tua letra no Rosto.',
          'Um ano com uma renovação a meio reparte as rendas pelas taxas de cada período; os contratos que acabaram vão ao quadro 10, com a regularização quando acabaram antes do prazo; e o imposto estimado já abate os prejuízos de anos anteriores.',
          'O AIMI conta inteiro para quem o pagou, sem lojas nem rústicos no quadro 9, e «A tratar» aponta os meses sem renda registada, a comunicação por fazer e os contratos terminados sem o dia em que acabaram. O PDF e o CSV dizem o mesmo que a página.',
        ],
      },
    ],
  },
  {
    v: 77,
    data: '2026-11-17',
    titulo: 'A Declaração revista: taxas, avisos e exportação',
    seccoes: [
      {
        titulo: 'Os termos',
        afeta: ['conta'],
        itens: [
          'Os Termos têm uma cláusula nova sobre o IRS: a Declaração, o PDF, o CSV e o guia ajudam-te a preencher o Anexo F, mas quem declara és tu, e o imposto é uma estimativa. Vais ver os termos novos para aceitar.',
        ],
      },
      {
        titulo: 'As taxas',
        afeta: ['contratos'],
        itens: [
          'Na Declaração, a taxa de cada contrato é a da lei do ano; a que escreveste no contrato aparece ao lado quando é outra.',
          'Cada renovação conta a partir da taxa da anterior, como faz a AT, e um ano com uma renovação a meio fica com as duas taxas. A comunicação da duração faz-se uma vez por contrato e por renovação, e já não se pede todos os anos.',
          'O limite dos 2 300 € das rendas moderadas mede-se com as rendas do ano, e não com a renda de hoje. As regras de 2025 e 2026 foram revistas: o quadro 10 com os códigos oficiais, os limites do arrendamento acessível da Portaria 454/2026/1, e a redução de 5 pontos por renda mais baixa também nos contratos de outubro a dezembro de 2023.',
        ],
      },
      {
        titulo: 'O resumo e os avisos',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'O imposto estimado faz-se titular a titular: a perda de um titular já não baixa o imposto do outro, e nenhuma linha mostra imposto negativo — aparece o prejuízo a reportar, com a condição dos 36 meses.',
          'As despesas sem regra e as que dependem do caso (os seguros, a água e a luz, os honorários, «Outros») só contam depois de escolheres a coluna do Anexo F, e a Declaração lista-as uma a uma. O AIMI nunca entra nos gastos.',
          'A Declaração avisa mais: contratos sem finalidade ou sem data de início, rendas depois do fim do contrato sem renovação, retenções que não batem com a renda, meses com duas rendas, rendas antecipadas por registar e rendas sem contrato, com o valor, porque também se declaram.',
          'Cada linha dos quadros traz o número do campo do Anexo F (4001, 4501…) para preencheres por esta ordem, e no fim da página há o aviso de que quem declara és tu, ao lado do CSV e do PDF.',
        ],
      },
      {
        titulo: 'O CSV',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'O CSV do Anexo F passa a ter vírgula decimal e duas casas (6147,00), e os códigos (freguesia, natureza, campo) saem com os zeros à esquerda. Se já tinhas uma folha montada sobre ele, confere as fórmulas: as colunas antigas estão no mesmo sítio, e há colunas e linhas novas no fim.',
        ],
      },
      {
        titulo: 'O guia',
        afeta: ['app'],
        itens: [
          'O guia do IRS das rendas está mais completo: a caução, as rendas isentas e os quadros onde se declaram, a dedução da renda da casa nova (quadro 4.4), o prazo das declarações de substituição e quem entrega o Modelo 44.',
        ],
      },
    ],
  },
  {
    v: 76,
    data: '2026-11-17',
    titulo: 'Sem zoom também no browser do telemóvel',
    seccoes: [
      {
        titulo: 'Telemóvel',
        afeta: ['app'],
        itens: [
          'A app aberta no browser do telemóvel já não amplia com a pinça, mesmo nos browsers que deixam ampliar qualquer página, como o Samsung Internet com o «Zoom manual» ligado.',
        ],
      },
    ],
  },
  {
    v: 75,
    data: '2026-11-17',
    titulo: 'Confirmar regista o movimento no dia de hoje',
    seccoes: [
      {
        titulo: 'Planeados',
        afeta: ['movimentos'],
        itens: [
          'Confirmar um planeado regista o movimento com a data do dia em que confirmas, e não com a data prevista. No «Rever» a data começa no dia de hoje e podes mudá-la.',
          'Um planeado confirmado depois do mês continua a ser desse mês: a renda de outubro confirmada em novembro fica com outubro no «Mês a que respeita».',
        ],
      },
      {
        titulo: 'Contratos',
        afeta: ['contratos'],
        itens: [
          'Na ficha de um contrato, os botões de registar as rendas já não se partem em várias linhas no telemóvel: quando não cabem lado a lado, cada um fica com a linha inteira.',
        ],
      },
    ],
  },
  {
    v: 74,
    data: '2026-11-15',
    titulo: 'A secção que abriu ao arrastar volta a fechar',
    seccoes: [
      {
        titulo: 'Tarefas',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'A arrastar uma tarefa, a secção recolhida que abre quando paras em cima dela volta a fechar se acabares por largar a tarefa noutro sítio.',
        ],
      },
    ],
  },
  {
    v: 73,
    data: '2026-11-14',
    titulo: 'Sem zoom no telemóvel e as rendas antigas na ficha',
    seccoes: [
      {
        titulo: 'Telemóvel',
        afeta: ['app'],
        itens: [
          'A app já não amplia no telemóvel: tocar num campo (na Ajuda ou em qualquer formulário) não faz zoom, e a pinça e o duplo toque também não.',
        ],
      },
      {
        titulo: 'Contratos',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Num contrato em vigor que começou há meses, a ficha tem «Registar as N rendas em falta» no cartão dos valores enquanto faltarem rendas desde o início: abre a janela para as registar de uma vez, com o valor de cada mês.',
        ],
      },
    ],
  },
  {
    v: 72,
    data: '2026-11-14',
    titulo: 'Secções dentro de secções',
    seccoes: [
      {
        titulo: 'Tarefas',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'As secções das tarefas funcionam como pastas: uma secção pode ter outras dentro, a qualquer profundidade, e a conta de cada uma soma tudo o que tem dentro.',
          'Ao criar uma secção, escreve o caminho com «/» (por exemplo, «Obras/Cozinha/Elétrica»): as que faltam criam-se umas dentro das outras. No «Mudar o nome», mudar o caminho leva a secção, com o que tem dentro, para outro sítio.',
          'Para mudar uma secção de sítio, arrasta-a pela pega do cabeçalho ou usa «Mover secção» no ⋯ dela.',
          'A arrastar uma tarefa ou uma secção, para uns instantes por cima do nome de uma secção recolhida e ela abre-se.',
        ],
      },
    ],
  },
  {
    v: 71,
    data: '2026-11-14',
    titulo: 'Rendas antigas, mês a mês',
    seccoes: [
      {
        titulo: 'Contratos',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Ao adicionar um contrato que já terminou, a app propõe registar as rendas dele de uma vez, ao valor do contrato. Se ficar para depois, a ficha do contrato tem o botão «Registar as rendas em falta».',
          'Na janela «Preencher períodos», cada mês tem o seu valor: muda o de um aumento ou de um mês diferente, e deixa vazio o que não foi pago. O total acompanha.',
          'Na ficha do contrato, o aviso de comunicar o contrato à AT (e o da comunicação de fevereiro) tem «Ver na ficha», que te leva ao cartão «Perante a AT».',
          'No formulário de uma renda, o recibo eletrónico emitido marca-se num interruptor maior, que se toca na linha inteira.',
        ],
      },
    ],
  },
  {
    v: 70,
    data: '2026-11-13',
    titulo: 'Anexos nos movimentos',
    seccoes: [
      {
        titulo: 'Movimentos',
        afeta: ['movimentos', 'anexos'],
        itens: [
          'Os movimentos passam a ter anexos: a fatura, o recibo ou o comprovativo, em imagem ou PDF. Adiciona-os no formulário do movimento, na secção «Anexos», antes dos Comentários.',
          'Numa despesa que conta no Anexo F, o formulário lembra-te de juntar a fatura: é o que as Finanças pedem se quiserem ver a despesa.',
          'Na ficha do movimento, os anexos ficam numa lista, e tocar abre cada um. Num movimento dividido por vários imóveis, o anexo vai com o movimento inteiro.',
        ],
      },
    ],
  },
  {
    v: 69,
    data: '2026-11-13',
    titulo: 'A Análise com abas',
    seccoes: [
      {
        titulo: 'Navegação',
        afeta: ['app'],
        itens: [
          'A Avaliação, as Projeções e o IRS · Anexo F passam a ter abas no topo, como as Casas e o Dinheiro. No telemóvel, desliza de lado para passar de um para o outro.',
          'No telemóvel, por baixo do nome da área, uma linha diz o estado do ecrã. Nos Contratos, quantos estão em vigor, a acabar e por começar.',
          'Sem rede, a faixa vermelha diz que as alterações por enviar sobem quando houver rede.',
          'Nas janelas com um botão só, o «Fechar» é azul em todas.',
        ],
      },
      {
        titulo: 'Menus',
        afeta: ['app'],
        itens: [
          'Um menu aberto junto à ponta esquerda do ecrã já não sai pelo lado. Era o caso do «Mover» na janela de um ticket.',
        ],
      },
    ],
  },
  {
    v: 68,
    data: '2026-11-12',
    titulo: 'O IRS das rendas, para toda a gente',
    seccoes: [
      {
        titulo: 'IRS · Anexo F',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Em Análise › IRS · Anexo F tens o resumo para preencheres o Anexo F: as rendas e os gastos de cada contrato arrumados pelos quadros 4.1 e 4.2, pela tua quota-parte, com o imposto estimado. A app resume; quem declara és tu, no Portal das Finanças.',
          'Em «A tratar antes de entregar» vês o que falta nos teus dados, como um NIF ou um artigo matricial. O CSV e o PDF estão no botão de partilha, e o «Guia» explica como declarar as rendas.',
        ],
      },
    ],
  },
  {
    v: 67,
    data: '2026-11-12',
    titulo: 'A hipoteca lê-se da FINE ou do contrato',
    seccoes: [
      {
        titulo: 'Créditos à habitação',
        afeta: ['creditos'],
        itens: [
          'No topo do formulário da hipoteca há «Ler a partir da FINE ou do contrato»: escolhes o PDF do banco e a app preenche o banco, o capital, o prazo, o tipo de taxa, as taxas, o indexante e as comissões, e adiciona aos produtos da hipoteca os produtos facultativos que o documento indicar, desligados. Confirmas antes de guardar, ou preenches à mão por baixo. Lês até 5 documentos por dia.',
        ],
      },
      {
        titulo: 'Política de privacidade',
        afeta: ['conta'],
        itens: [
          'A política de privacidade diz como se lê a FINE ou o contrato: só quando o pedes, por um modelo de inteligência artificial da Cloudflare, sem guardar o texto nem a resposta. Ao abrires a app, a versão nova aparece para aceitares.',
        ],
      },
    ],
  },
  {
    v: 66,
    data: '2026-11-12',
    titulo: 'O contrato em PDF sem anexos vazios',
    seccoes: [
      {
        titulo: 'Contrato em PDF',
        afeta: ['contratos'],
        itens: [
          'Um contrato sem fotografias já não fala do registo fotográfico: a lista dos anexos, as cláusulas e os títulos deixam-no de fora, e o auto de entrega de chaves passa a ser o Anexo II.',
        ],
      },
      {
        titulo: 'Escolhas nos formulários',
        afeta: ['app'],
        itens: [
          'Os nomes compridos de uma escolha, como os programas de isenção do IRS, leem-se inteiros: na lista partem em duas linhas em vez de ficarem cortados.',
        ],
      },
      {
        titulo: 'A leitura da FINE',
        afeta: ['creditos'],
        soDev: true,
        itens: [
          'Numa FINE de banco com muitas páginas, o valor do indexante, a taxa fixa e o spread, a prestação sem as vendas associadas facultativas e as comissões de reembolso antecipado leem-se das frases da própria ficha: o indexante já não fica por ler, e a prestação que se confere é a base.',
        ],
      },
    ],
  },
  {
    v: 65,
    data: '2026-11-11',
    titulo: 'Tarefas por guardar no aparelho',
    seccoes: [
      {
        titulo: 'Tarefas',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'As tarefas que adicionas ou mudas e ainda não guardaste ficam no aparelho: fechar a app não as perde. Voltam com o selo «Por enviar» até tocares em Guardar.',
        ],
      },
      {
        titulo: 'Janelas no telemóvel',
        afeta: ['app'],
        itens: [
          'Com o teclado aberto, a janela fica por cima dele: o título e o campo onde escreves ficam à vista desde o início, sem a janela fugir para cima.',
        ],
      },
    ],
  },
  {
    v: 64,
    data: '2026-11-11',
    titulo: 'Notas nas tarefas',
    seccoes: [
      {
        titulo: 'Tarefas',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'Cada tarefa de um imóvel ou de um contrato pode ter notas: escreve-as no formulário da tarefa. Na lista aparecem por baixo do nome, e a pesquisa também procura nelas.',
        ],
      },
    ],
  },
  {
    v: 63,
    data: '2026-11-10',
    titulo: 'A barra do IRS mais simples',
    seccoes: [
      {
        titulo: 'IRS · Anexo F',
        afeta: ['movimentos'],
        soDev: true,
        itens: [
          'O ano e o titular escolhem-se só no funil do cabeçalho, já não também na barra. O ponto do funil acende quando estás noutro ano que não o habitual.',
          'O CSV e o PDF estão no botão de partilha, numa janela com as duas opções. O «Partilhar resumo» em texto saiu.',
          'O guia de preenchimento abre no botão «Guia», com um livro, mais pequeno.',
        ],
      },
    ],
  },
  {
    v: 62,
    data: '2026-11-09',
    titulo: 'O contrato em PDF com a cara da app',
    seccoes: [
      {
        titulo: 'Contratos',
        afeta: ['contratos'],
        itens: [
          'O contrato em PDF tem agora a letra e o aspeto da app: o imóvel e as partes em cartões, o número de cada cláusula em destaque, as assinaturas lado a lado e o número da página em todas as folhas. O texto do contrato é o mesmo.',
        ],
      },
    ],
  },
  {
    v: 61,
    data: '2026-11-08',
    titulo: 'Fechar o «O que podes fazer»',
    seccoes: [
      {
        titulo: 'Colaboradores',
        afeta: ['colaboradores'],
        itens: [
          'O cartão «O que podes fazer», no topo da Visão geral de quem colabora, tem um X no canto. Fica fechado nesta conta e neste aparelho, e volta sozinho quando o teu cargo muda.',
        ],
      },
    ],
  },
  {
    v: 60,
    data: '2026-11-06',
    titulo: 'Criar é no +',
    seccoes: [
      {
        titulo: 'Créditos',
        afeta: ['creditos'],
        itens: [
          'O «Nova hipoteca» saiu de ao lado das hipotecas ativas. Uma hipoteca nova cria-se no + da barra de baixo, onde vem à cabeça, ou, no computador, no botão do cabeçalho.',
        ],
      },
      {
        titulo: 'Planeados',
        afeta: ['movimentos'],
        itens: [
          'Os planeados que crias têm o selo «personalizado», e o filtro do estado chama-lhes «Personalizados».',
          'O «Novo modelo» saiu de ao lado dos Modelos. Nos Planeados, o + põe o «Modelo» à cabeça, logo a seguir ao «Movimento recorrente».',
        ],
      },
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Uma lista que rola por cima da página, como as categorias nos filtros dos Movimentos, já não faz rolar a página por baixo quando chega ao fim. O mesmo nos menus, no menu lateral e nos ecrãs que cobrem a app.',
        ],
      },
    ],
  },
  {
    v: 59,
    data: '2026-11-06',
    titulo: 'A pesquisa deixa-te escrever',
    seccoes: [
      {
        titulo: 'Filtros das listas',
        afeta: ['app'],
        itens: [
          'Escrever na pesquisa no telemóvel já não faz o texto saltar nem repetir as sugestões do teclado, e a app deixa de congelar. Vale para os Movimentos e para todas as listas.',
        ],
      },
    ],
  },
  {
    v: 58,
    data: '2026-11-06',
    titulo: 'Os filtros mostram o que dizem',
    seccoes: [
      {
        titulo: 'Filtros das listas',
        afeta: ['app'],
        itens: [
          'Nos Movimentos, «Pago ou recebido por» mostra só os movimentos dessa pessoa. Os que não têm pessoa atribuída ficam de fora, e o interruptor deles só aparece sem pessoa escolhida.',
          'O «Limpar» aparece sempre que há alguma coisa para limpar, também no telemóvel e também só com a pesquisa.',
          'O Enter na pesquisa aplica logo e fecha o teclado.',
          'O painel dos filtros arruma-se em secções, com o «De» ao lado do «Até» e o «Ordenar por» ao lado da «Ordem».',
        ],
      },
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Nos menus de escolha, escolher uma opção fecha o menu de uma vez. No telemóvel, o menu voltava a abrir logo a seguir.',
        ],
      },
      {
        titulo: 'Créditos à habitação',
        afeta: ['creditos'],
        itens: [
          'Há um produto facultativo novo, «Redução de spread», para quando o banco baixa o spread só durante uns meses. Dizes quanto baixa e durante quantos meses, e a simulação, a ficha e os prazos mostram quando a prestação volta a subir.',
        ],
      },
    ],
  },
  {
    v: 57,
    data: '2026-11-04',
    titulo: 'O visto do menu acompanha a escolha',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Nos menus de escolha (o tipo de um produto facultativo, o indexante e os outros), o visto passa para a opção que escolhes. Antes ficava na que estava escolhida quando abriste o formulário.',
        ],
      },
      {
        titulo: 'A leitura da FINE',
        afeta: ['creditos'],
        soDev: true,
        itens: [
          'Numa FINE que escreve as condições «base» e «contratada», a hipoteca fica com as base (a taxa fixa e o spread sem produtos), o indexante como a ficha o escreve, e um produto «Todos os produtos facultativos» com as reduções da contratada.',
          'Uma prestação acima de 1 000 € já não se lê mil vezes mais pequena.',
        ],
      },
    ],
  },
  {
    v: 56,
    data: '2026-11-03',
    titulo: 'Abrir a app começa na visão geral',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Quando abres a app depois de a fechares, começa na Visão geral, onde quer que a tenhas deixado. Recarregar a página continua a manter-te onde estavas.',
        ],
      },
    ],
  },
  {
    v: 55,
    data: '2026-11-03',
    titulo: 'O cashflow acumulado é o do ano',
    seccoes: [
      {
        titulo: 'A aplicação em geral',
        afeta: ['app'],
        itens: [
          'Na Visão geral, o Cashflow acumulado mostra o ano corrente, de janeiro até hoje, com o ano no título. Já não recomeça a meio do gráfico. As entradas e saídas ao lado continuam nos últimos 12 meses.',
        ],
      },
    ],
  },
  {
    v: 54,
    data: '2026-11-02',
    titulo: 'Na mista, os produtos baixam também a taxa fixa',
    seccoes: [
      {
        titulo: 'Créditos à habitação',
        afeta: ['creditos'],
        itens: [
          'Numa hipoteca mista, um produto facultativo sem redução própria na taxa fixa baixa-a tanto como o spread: a prestação de agora desce logo que o ligas.',
        ],
      },
    ],
  },
  {
    v: 53,
    data: '2026-11-02',
    titulo: 'Os produtos facultativos ligam-se um a um na hipoteca',
    seccoes: [
      {
        titulo: 'Créditos à habitação',
        afeta: ['creditos'],
        itens: [
          'Cada hipoteca tem agora os seus produtos facultativos (seguro de vida, multirriscos, ordenado domiciliado…), cada um com a redução que dá. Liga os que tens e o spread ou a TAN em vigor desce sozinho; desliga um que cancelaste e volta a subir.',
          'O spread e a TAN que escreves são os sem produtos. O custo dos produtos não entra na hipoteca: regista-o à parte, como despesa.',
        ],
      },
      {
        titulo: 'A leitura da FINE',
        afeta: ['creditos'],
        soDev: true,
        itens: [
          'A leitura da FINE ou do contrato preenche a lista dos produtos facultativos com a redução de cada um, todos desligados, e deixa de perguntar «Tens os produtos facultativos deste crédito?».',
        ],
      },
    ],
  },
  {
    v: 52,
    data: '2026-11-01',
    titulo: 'Os produtos facultativos escolhem-se ao ler a FINE',
    seccoes: [
      {
        titulo: 'Créditos à habitação',
        afeta: ['creditos'],
        soDev: true,
        itens: [
          'Quando a FINE ou o contrato traz as condições sem e com os produtos facultativos, aparece «Tens os produtos facultativos deste crédito?». O Não vem escolhido; o Sim troca a TAN e o spread pelos bonificados.',
          'O custo dos produtos (seguros, cartão) não entra na hipoteca: regista-o à parte, como despesa.',
        ],
      },
    ],
  },
  {
    v: 51,
    data: '2026-11-01',
    titulo: 'A FINE lê-se sem os produtos facultativos',
    seccoes: [
      {
        titulo: 'Créditos à habitação',
        afeta: ['creditos'],
        soDev: true,
        itens: [
          'Ao ler a FINE ou o contrato, a app usa as condições sem os produtos facultativos (seguros, cartões, ordenado domiciliado): o spread, a TAN e a prestação base. A dica por baixo do botão di-lo.',
          'Deixa de aparecer «Preenchi N campos»: ficam o contorno azul e o que ficou por ler.',
        ],
      },
    ],
  },
  {
    v: 50,
    data: '2026-11-01',
    titulo: 'A hipoteca lê-se da FINE ou do contrato',
    seccoes: [
      {
        titulo: 'Créditos à habitação',
        afeta: ['creditos'],
        soDev: true,
        itens: [
          'No topo do formulário da hipoteca há «Ler a partir da FINE ou do contrato»: escolhes o PDF do banco e a app preenche o banco, o capital, o prazo, o tipo de taxa, as taxas e as comissões. Confirmas antes de guardar, ou preenches à mão por baixo. Se tiveres produtos facultativos associados ao crédito (seguros, cartões, ordenado domiciliado), não são tidos em conta: a app lê as condições sem eles.',
          'Os campos preenchidos ficam com o contorno azul até os mudares, e a app diz o que ficou por ler.',
          'Se a prestação que a app calcula não bater com a do documento, ou se o documento trouxer valores sem sentido num crédito, aparece um aviso para conferires.',
          'O PDF fica anexado à hipoteca. Só PDF com texto: uma digitalização preenche-se à mão. Até 5 leituras por dia.',
        ],
      },
    ],
  },
  {
    v: 49,
    data: '2026-11-01',
    titulo: 'Os gráficos mostram os últimos 12 meses',
    seccoes: [
      {
        titulo: 'Imóveis e portefólio',
        afeta: ['imoveis', 'movimentos'],
        itens: [
          'Os gráficos mês a mês da vista geral e da avaliação mostram os últimos 12 meses, com uma linha a separar dezembro de janeiro. Já não aparecem os meses que ainda não chegaram.',
          'A pequena linha de cada indicador da vista geral mostra os mesmos meses que o gráfico que se abre ao tocar-lhe.',
          'Nas entradas e saídas nenhum mês fica realçado, e o cashflow acumulado recomeça em janeiro.',
          'Nos movimentos, os gráficos dos totais seguem o período escolhido: um ano mostra os meses desse ano.',
        ],
      },
    ],
  },
  {
    v: 48,
    data: '2026-10-30',
    titulo: 'Confirmar o email, e começar os planeados hoje',
    seccoes: [
      {
        titulo: 'Conta e entrada',
        afeta: ['conta'],
        itens: [
          'Quem cria conta com email e palavra-passe recebe um email para o confirmar. Até lá a app funciona, com uma faixa a lembrar; passados 7 dias sem confirmar, só se entra depois de clicar na ligação do email.',
          'No ecrã de confirmação há «Pedir ajuda», para falares com a equipa se o email não chegar.',
          'As contas que já existiam e as que entram com o Google contam como confirmadas. Entrar com o Google numa conta por confirmar confirma-a e remove a palavra-passe que lá estivesse.',
        ],
      },
      {
        titulo: 'Planeados',
        afeta: ['movimentos', 'contratos', 'creditos'],
        itens: [
          'Um planeado com datas em falta tem «Começar a partir de hoje»: as datas antigas ficam por registar, sem criar movimentos, e o próximo passa para a primeira data a partir de hoje. Há Anular.',
          '«Recusar desta vez» numa renda de um contrato já não volta atrás quando abres a app outra vez.',
          'As opções do ⋯ já não partem em duas linhas.',
        ],
      },
    ],
  },
  {
    v: 47,
    data: '2026-10-29',
    titulo: 'Datas a partir da compra do imóvel',
    seccoes: [
      {
        titulo: 'Contratos, receitas e créditos',
        afeta: ['contratos', 'movimentos', 'creditos'],
        itens: [
          'Um contrato, uma receita ou uma hipoteca de um imóvel já não podem ter data antes da compra dele, quando a ficha tem a data de aquisição. As despesas continuam a poder ser de antes, como o sinal do contrato-promessa.',
          'O preenchimento das rendas em falta começa na compra, e não no início do contrato.',
          'Registar muitos movimentos de uma vez já não os envia aos poucos: vão todos no mesmo envio.',
        ],
      },
      {
        titulo: 'Apresentações',
        afeta: ['app'],
        itens: [
          'Quem fecha uma apresentação a meio escolhe entre voltar a ela ou não ver mais nenhuma. Se escolheres não ver mais, a de cada ecrã continua no «?».',
          'Os campos de valores e percentagens deixaram de mostrar sugestões de valores escritos antes.',
        ],
      },
      {
        titulo: 'O rasto de utilização',
        afeta: ['app', 'conta'],
        itens: [
          'Se aceitaste ajudar a melhorar o Rendorium, o rasto passa a contar também quantos registos adicionas, editas ou removes, e de que tipo (um imóvel, três movimentos). Nunca o conteúdo deles.',
          'A Política de Privacidade diz isto, e por isso os termos pedem uma nova aceitação.',
        ],
      },
    ],
  },
  {
    v: 46,
    data: '2026-10-29',
    titulo: 'A apresentação de cada ecrã no «?»',
    seccoes: [
      {
        titulo: 'Apresentações e ligação',
        afeta: ['app'],
        itens: [
          'O «?» no cabeçalho abre a apresentação do ecrã onde estás, para a reveres quando quiseres. Não aparece nas Definições.',
          'A Ajuda saiu do fundo do menu, onde fica o cartão da tua conta: está nas Definições, em «Ajuda e sugestões».',
          'A nuvem da sincronização saiu do cabeçalho. Quando não há ligação ao servidor aparece uma faixa vermelha por cima do ecrã, com quantas alterações esperam para ser enviadas, e sai sozinha quando a ligação volta.',
        ],
      },
    ],
  },
  {
    v: 45,
    data: '2026-10-29',
    titulo: 'Avisos por email dos movimentos em atraso',
    seccoes: [
      {
        titulo: 'Os planeados em atraso',
        afeta: ['movimentos', 'conta'],
        itens: [
          'Quando um movimento planeado fica em atraso, os proprietários do imóvel recebem um email com o imóvel, a data e o montante, e um botão que abre os Planeados. No máximo um email por dia, e só nos dias em que há atrasos novos; os que continuam em atraso vêm lembrados no mesmo email.',
          'Os colaboradores que veem os contratos do imóvel também recebem, só com o que o cargo deles deixa ver na app.',
          'Vem ligado. Desligas em Definições, «Avisos por email», ou pela ligação no fundo do próprio email.',
        ],
      },
      {
        titulo: 'Pequenas correções',
        afeta: ['app'],
        itens: [
          'Tocar em Ajuda na gaveta, já dentro das Definições, fecha a gaveta.',
          'Na Visão geral sem movimentos, o botão dos filtros abre um painel que diz porquê e leva ao primeiro movimento.',
        ],
      },
    ],
  },
  {
    v: 44,
    data: '2026-10-29',
    titulo: 'Ajudar a melhorar o Rendorium',
    seccoes: [
      {
        titulo: 'O rasto de utilização',
        afeta: ['app', 'conta'],
        itens: [
          'Podes ajudar-nos a melhorar o Rendorium: se aceitares, a app guarda onde tocas e que ecrãs abres, com um identificador sem o teu nome, para percebermos o que é difícil de usar. Nunca o que escreves nem os teus dados.',
          'A app pergunta uma vez. Mudas quando quiseres em Definições, «Ajudar a melhorar», e desligar apaga o que já foi registado. O que fica registado apaga-se ao fim de 90 dias.',
          'A Política de Privacidade explica tudo numa secção nova, e por isso os termos pedem uma nova aceitação.',
        ],
      },
    ],
  },
  {
    v: 43,
    data: '2026-10-27',
    titulo: 'A app apresenta-se, e o ícone fica cobalto',
    seccoes: [
      {
        titulo: 'Boas-vindas e apresentações',
        afeta: ['app'],
        itens: [
          'Quem cria conta é recebido com uma apresentação do essencial: como se adicionam um imóvel, um inquilino e um contrato, o que são os planeados e de onde vêm, e o que poupam os modelos.',
          'Cada separador explica-se uma vez, na primeira visita depois desta versão: um carrossel curto com o que mostra, como está arrumado e onde se toca. Fecha-se no ✕ ou no «Percebi», e não volta. Se fechares uma antes do fim, a app pergunta se queres continuar a vê-las.',
          'Reveem-se todas na Ajuda, em «Apresentações», onde também as podes marcar todas como vistas. Rever uma até ao fim conta como vista.',
        ],
      },
      {
        titulo: 'Visão geral e filtros',
        afeta: ['app', 'imoveis', 'contratos', 'movimentos', 'creditos', 'partilha'],
        itens: [
          'As entradas e saídas da Visão geral mostram o ano inteiro: os meses que faltam trazem, esbatido, o que os planeados preveem.',
          'O seletor da Visão geral filtra também por proprietário: os teus imóveis, ou os de cada pessoa com quem partilhas.',
          'Nos Contratos, nos Planeados e nos Créditos, o filtro do imóvel tem também os grupos de imóveis, depois dos imóveis.',
          'Tocar num aviso das casas partilhadas abre o imóvel e marca esse aviso como lido.',
          'Nas categorias, o «Fora dos totais» ligado fica a vermelho.',
        ],
      },
      {
        titulo: 'O ícone',
        afeta: ['app'],
        itens: [
          'O ícone da app passou a cobalto, a cor da marca.',
          'No iPhone, para o ver no ecrã principal, remove a app de lá e adiciona-a de novo. Na app Android, descarrega a app para Android nas Definições e instala por cima.',
        ],
      },
      {
        titulo: 'Pequenas correções',
        afeta: ['app', 'anexos', 'creditos', 'colaboradores', 'movimentos', 'imoveis', 'contratos'],
        itens: [
          'Quando adicionas um imóvel, um contrato, um movimento, uma visita, uma pessoa, uma hipoteca, um planeado ou um modelo, o aviso traz «Ver»: leva-te ao separador e abre o que acabaste de adicionar.',
          'Uma hipoteca que começa no futuro tem o plano de pagamento e a prestação planeada a começar no mês do início, e não hoje.',
          'Os movimentos do mesmo dia ficam pela ordem em que os adicionaste: o mais recente em cima.',
          'No telemóvel, as alterações por enviar mostram-se só no ícone da nuvem, e o cabeçalho deixa de saltar a cada gravação.',
          'Na janela de uma foto, o botão que a leva para o aparelho chama-se «Descarregar».',
          'A taxa de uma hipoteca variável ou mista mostra a soma arredondada: «2,15% + 0,95% = 3,1%», sem casas a mais.',
          'As frases que falam contigo já não presumem o género: «Colaboras com Maria em 3 imóveis», «Tens dispensa dos recibos de renda eletrónicos».',
        ],
      },
    ],
  },
  {
    v: 42,
    data: '2026-10-25',
    titulo: 'Transferir o controlo, e as fotos a chegar',
    seccoes: [
      {
        titulo: 'Transferir o controlo de um imóvel',
        afeta: ['imoveis', 'partilha'],
        itens: [
          'Num imóvel que criaste e que tem comproprietários, podes transferir o controlo na app a um deles: no ⋯ da ficha, ou selecionando vários nas Casas. Quem recebe passa a gerir as partilhas, os colaboradores e o apagar; tu continuas comproprietário, e nada muda nas quotas, nos grupos nem nos outros comproprietários.',
          'Todos os comproprietários têm de aceitar, no sino: o imóvel só passa quando todos aceitarem, e uma recusa faz cair o pedido. Até lá nada muda e podes cancelar. Os teus colaboradores nesse imóvel ficam com o mesmo cargo e passam a ser geridos por quem recebe.',
          'Quem ainda não estiver ligado a quem recebe fica ligado a ele ao aceitar.',
        ],
      },
      {
        titulo: 'Fotos',
        afeta: ['anexos'],
        itens: [
          'O nome de cada foto vê-se inteiro: um nome comprido passa para a linha de baixo, até três linhas.',
          'A arrastar uma foto para a reordenar, perto do topo ou do fundo do ecrã a janela rola sozinha, para a levares a qualquer lugar da lista.',
          'Enquanto as fotos descem noutro telemóvel, cada uma mostra um círculo a rodar até aparecer.',
        ],
      },
    ],
  },
  {
    v: 41,
    data: '2026-10-25',
    titulo: 'Nada se perde numa casa partilhada',
    seccoes: [
      {
        titulo: 'Duas contas na mesma casa',
        afeta: ['partilha', 'imoveis'],
        itens: [
          'Quando duas contas mexem na mesma casa, cada uma só muda o que mudou: as tarefas, as fotos e os campos que a outra adicionou ficam. Se as duas mudarem a mesma coisa, fica a última.',
          'O mesmo vale para os contratos, os movimentos, os planeados, as visitas e as fichas dos inquilinos: os documentos, as chaves e as tarefas que a outra conta adicionou já não desaparecem.',
          'Esta versão é obrigatória: as anteriores ainda gravavam a casa inteira por cima.',
        ],
      },
      {
        titulo: 'Tarefas',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'A lista de tarefas guarda-se de uma vez: marca, adiciona e arruma à vontade, e só o «Guardar» grava. Fechar com alterações pergunta antes de as deitar fora.',
        ],
      },
      {
        titulo: 'Fotos',
        afeta: ['anexos'],
        itens: [
          'Mudar o nome e a ordem das fotos ficou rápido no telemóvel: o campo já não foge do dedo e a foto largada pousa no lugar sem saltos.',
          'Noutro telemóvel, as fotos aparecem depressa: descem só as miniaturas, e a foto inteira só quando a abres.',
        ],
      },
    ],
  },
  {
    v: 40,
    data: '2026-10-17',
    titulo: 'Uma cara nova',
    seccoes: [
      {
        titulo: 'A mesma app, com outra cara',
        afeta: ['app'],
        itens: [
          'Cores novas: o cobalto para o que se carrega, um azul-noite na barra lateral, e o dinheiro com três cores que se distinguem também pela luz — o que entra a verde, o que sai a laranja, as prestações a roxo. O vermelho fica só para o que está em atraso, para os erros e para o que apaga.',
          'Letras novas, que vêm com a app e funcionam sem rede: a Geist no texto e a Bricolage Grotesque nos títulos e nos números grandes.',
          'Cartões com contorno e sem sombra, botões de 44 px, selos retangulares, e o tema escuro redesenhado com as mesmas cores, mais claras.',
          'Um campo que falta diz-o logo por baixo, a vermelho, e não só num aviso em baixo.',
        ],
      },
      {
        titulo: 'Cinco grupos, iguais no telemóvel e no computador',
        afeta: ['app'],
        itens: [
          'O menu passou a ter cinco grupos: Visão geral, Casas (Imóveis, Grupos, Contratos, Pessoas, Visitas), Dinheiro (Movimentos, Planeados, Créditos), Análise (Avaliação, Projeções) e Agenda. Em baixo, as Definições, a Ajuda e a tua conta.',
          'No telemóvel, a barra de baixo é Início, Casas, «+», Dinheiro e Agenda. Casas e Dinheiro abrem com separadores no topo, e lembram-se de onde ficaste.',
          'As Pessoas juntam os Inquilinos e os Proprietários, com um separador para cada.',
        ],
      },
      {
        titulo: '«Criar» e «Pede atenção»',
        afeta: ['app', 'movimentos'],
        itens: [
          'O botão «Criar» (na barra lateral e no «+» do telemóvel) abre uma folha com os cinco tipos de movimento, os teus modelos e os outros registos, com o do ecrã onde estás em primeiro. No computador, o botão principal de cada ecrã fica no cabeçalho («Novo movimento», «Novo contrato», …).',
          'O sino abre «Pede atenção»: o que está por confirmar (confirmas ali mesmo), os prazos legais e fiscais, os pedidos por responder e o que os outros fizeram nas casas partilhadas, com filtros por cima.',
          'O estado da sincronização vive no cabeçalho: Guardado, alterações por enviar, ou sem ligação.',
        ],
      },
      {
        titulo: 'Os ecrãs, um a um',
        afeta: ['app', 'imoveis', 'contratos', 'movimentos', 'creditos', 'partilha', 'conta'],
        itens: [
          'A Visão geral começa pelo que pede atenção, segue com os quatro números do ano, e arruma os gráficos e as contas entre proprietários em filas. Os prazos legais e fiscais mostram os quatro mais urgentes, e o resto está a um toque.',
          'Os Imóveis têm a foto de capa (ou um padrão com cor própria), o estado, três números e o que pede atenção. Os chips de cima filtram num toque, e a pesquisa também encontra os inquilinos. A ficha mostra tudo pela ordem em que se lê, com as ações rápidas por cima.',
          'Os Movimentos têm a pesquisa sempre à vista e chips para o período, o tipo, o imóvel e a categoria. No computador a lista é uma tabela com colunas; marcar uma caixa entra na seleção, e a barra de baixo diz quanto somam os selecionados.',
          'No formulário de um movimento o tipo escolhe-se num toque, o montante é grande, e o «pago por» escolhe-se num toque.',
          'Os Planeados abrem com o que vem de trás para registar de uma vez, os por confirmar (Confirmar, Rever, e o resto no ⋯), chips para filtrar e um selo que diz de onde vem cada um.',
          'Os Créditos mostram a dívida, as prestações e os juros até ao fim, um cartão por hipoteca, e no computador o plano ano a ano ao lado.',
          'O Calendário mostra o mês num cartão, com pontos nos dias com visitas e planeados, e o dia escolhido por baixo (ou ao lado, no computador).',
          'A Avaliação abre com o valor de mercado ao lado do valor por rendimento, as métricas em cartões e uma tabela por imóvel; tocar numa linha abre a avaliação desse imóvel. As Projeções ganharam o mesmo arranjo.',
          'Os Contratos aparecem por imóvel: no telemóvel uma linha por contrato, no computador uma tabela com o período, a renda, o imposto, a líquida e o que falta perante a AT. A ficha abre pelos prazos que pedem decisão (Renovar, Terminar), e «Contrato em PDF» mostra o que vai no documento e o que falta antes de o gerar.',
          'As Pessoas mostram cada inquilino numa linha com as iniciais, onde mora e a renda, e selos só do que importa (renda em atraso, cartão de cidadão a caducar). A ficha de um inquilino lê-se primeiro: onde mora, os contactos (tocas para ligar ou escrever), a identificação e os documentos.',
          'As Visitas separam as próximas das passadas, com o dia num bloco à esquerda e o estado num selo: agendada, realizada ou faltou.',
          'Os primeiros passos de uma conta nova são uma lista: o que já fizeste, o passo de agora com o botão que o faz, e quantos faltam.',
          'Entrar e criar conta, os termos novos, a ajuda, os pedidos ao suporte, as novidades e o tutorial guiado têm a cara nova. Recusar um pedido de partilha deixou de ser um botão vermelho: recusar não apaga nada.',
          'As Definições arrumam-se em Conta, Dinheiro e IRS, e App. As categorias, as etiquetas e as colunas do Anexo F vivem numa página só: Definições → Categorias, etiquetas e IRS. Convidar um colaborador abre uma janela, e o convite pronto mostra-se logo.',
        ],
      },
      {
        titulo: 'Fora da app',
        afeta: ['app', 'suporte'],
        itens: [
          'A página rendorium.com, os Termos e a Privacidade têm a cara nova.',
          'Os emails (o pedido de ajuda recebido, a resposta do suporte e o de repor a palavra-passe) também, e leem-se bem no telemóvel e no tema escuro do email.',
        ],
      },
      {
        titulo: 'Ajustes depois de usar',
        afeta: ['app', 'imoveis', 'contratos', 'movimentos', 'creditos', 'partilha', 'colaboradores', 'anexos'],
        itens: [
          'O plano de amortização de uma hipoteca mostra o primeiro ano mês a mês, prestação a prestação, e depois os anos seguintes somados, um por linha.',
          'As barras da dívida, nos Créditos, leem-se com o dedo, como os gráficos da Visão geral.',
          'Todas as listas filtram como os Movimentos: a pesquisa sempre à vista, os filtros mais usados em chips e o resto no botão ao lado da pesquisa, com o «Limpar» e o «Fechar» no topo. Nos Imóveis, nos Contratos e nos Planeados, o botão do cabeçalho é o «Selecionar vários».',
          'Nos Movimentos, filtras também pelas etiquetas: escolhes várias, e aparece o que tiver pelo menos uma.',
          'Os Colaboradores estão nas Pessoas, ao lado dos Inquilinos e dos Proprietários, com quantos são.',
          'As tarefas arrumam-se melhor: ao adicionar escolhes a secção, ou crias uma ali mesmo; as secções recolhem-se; e arrastas as tarefas pela pega para outra secção ou para entre duas tarefas.',
          'A nuvem do cabeçalho diz se a app está ligada ao servidor: laranja com um relógio enquanto liga, verde quando liga, vermelha com uma cruz sem ligação.',
          'Na ficha de um imóvel, «Movimentos» é o primeiro botão, em destaque e com quantos tem.',
          'No telemóvel, desliza de lado para passar de um separador ao seguinte nas Casas e no Dinheiro: dos Imóveis aos Contratos, dos Movimentos aos Planeados. As abas ficam no sítio, o realce passa de uma para a outra com o dedo, e vês o separador seguinte a entrar.',
          'O Início tem um ícone próprio, de quatro quadrados, e já não se confunde com as Casas. A marca no topo do menu voltou a ser a casa.',
          'Num modelo, o montante é opcional: em branco, escreves o valor quando usares o modelo.',
          'O «Pago por» mostra o nome inteiro de cada proprietário, em chips que passam à linha seguinte quando não cabem.',
          'No calendário, os dias do mês vizinho já não passam por cima da legenda enquanto arrastas.',
          'O fundo da barra lateral, com as Definições, a Ajuda e a tua conta, fica rente ao fundo do ecrã.',
          'O formulário do imóvel já não salta ao passar a uso próprio ou a imóvel inteiro.',
          'A escolha acesa dos seletores (o destino e o tipo do imóvel, o tipo do movimento, o tema) tem um contorno azul, e vê-se também no modo escuro do Samsung Internet.',
          'Na ficha de um imóvel, tocar na foto abre as fotos todas.',
          'Ao ver uma foto de um imóvel, desliza de lado para passar à seguinte; depois da última volta a primeira. No computador há setas.',
          'Marcar uma visita num quarto livre já vem com esse quarto escolhido.',
          'Num imóvel por quartos, a casa inteira ou um quarto arrendado escolhem-se se o contrato começar quando os dos quartos acabam; tocar em «livre a …» põe o início nessa data.',
          'No contrato, um contacto do senhorio com o nome ou o email comprido já não sai da caixa.',
          'O início e o fim de uma visita ficam lado a lado e enchem a linha por igual.',
          'Nos Planeados podes selecionar vários planeados (ou vários modelos) e silenciá-los, reativá-los ou apagá-los de uma vez. Tocar e segurar num deles começa a seleção com ele já marcado, como no resto da app.',
          'O «Selecionar vários» é uma caixa com um visto (☑).',
          'Selecionar vários é igual em toda a app: nos Movimentos, a barra de baixo diz quantos marcaste e mantém o Mudar categoria, as Etiquetas, o Editar e o Apagar.',
          'Os Inquilinos e as Visitas também se selecionam: tocar e segurar começa a seleção. Apagas vários inquilinos de uma vez, e marcas várias visitas como realizadas ou como falta, ou apagas várias.',
          'O cartão do «Anular» que aparece quando apagas alguma coisa desliza para baixo com o dedo, para veres o que está por trás.',
          'No calendário, um cartão «Por confirmar» mostra os planeados do número no ícone da Agenda, e confirmas ali mesmo.',
          'As Projeções e a Avaliação filtram por imóvel num chip, e o horizonte, o aumento das rendas, a inflação e o yield exigido estão na roda dentada do cabeçalho.',
          'Na Avaliação, partilhar e exportar o CSV estão num só botão de partilha, ao lado do chip do imóvel.',
          'A partilha com outras contas passou para Pessoas › Proprietários. Quem já está ligado a ti aparece na lista; por baixo ficam os convites por responder e o campo para ligar. Na ficha de cada um, «Editar casas partilhadas» adiciona e remove casas e propõe novas quotas, e o ⋯ ao lado do X remove a ligação.',
          'Em «Como se chega aos saldos», o movimento mais recente fica no topo e o mais antigo no fundo.',
          'Um menu ⋯ aberto fecha quando rolas a página ou carregas em Escape.',
          'Saiu o «Proprietário em foco»: os valores são sempre por inteiro. Para ver o que é de um proprietário, procura-o na pesquisa dos Imóveis ou abre a ficha dele.',
          'Tocar numa aba ou num botão já não o deixa realçado — nem depois de deslizares para o lado, nem depois de fechares uma janela.',
          'A lista dos Proprietários mostra só as outras contas com quem partilhas — uma casa em comum, uma ligação ou um grupo —, e tu já não apareces nela. Os proprietários deixam de se criar à mão: chegam pela partilha.',
          'Na ficha de outro proprietário, «Editar casas partilhadas» abre onde adicionas e removes as casas que partilhas com ele.',
          'As listas dos Imóveis, Inquilinos, Visitas e Contratos separam o que é teu, o que te partilham e onde colaboras, e o filtro «Origem» mostra só uma dessas partes.',
          'Os Grupos passaram para as Casas, a seguir aos Imóveis, e saíram das Definições. O cartão da tua conta, no fundo do menu, abre o teu perfil.',
          '«Conta e partilha» passou a «Segurança», só com a palavra-passe, as sessões e o apagar da conta. O teu id está agora em Pessoas › Proprietários, ao lado do campo para ligar.',
          'As secções «Os meus…» das listas aparecem sempre com o título, mesmo quando só há casas tuas.',
          'Num grupo de proprietários, o teu nome leva «(eu)» no fim — ao escolher quem adicionar, nos membros do grupo e no cartão dele.',
          'Os grupos selecionam-se como as outras listas: segura um cartão para marcar vários e apagá-los de uma vez. Um toque abre o grupo, e trocar entre Imóveis, Proprietários e Contratos sai da seleção.',
          'Para criar um grupo, usa o + em baixo: «Grupo» deixa-te escolher se é de imóveis, de proprietários, de contratos ou partilhado.',
          'No telemóvel, as janelas fecham-se a puxar para baixo, pela barra ou pelo título. Se tiveres alterações por guardar, a app pergunta primeiro.',
          'As abas das Casas e do Dinheiro têm cada uma a largura do seu nome, e as cinco das Casas cabem no ecrã sem teres de as arrastar para o lado.',
          'Apagar um imóvel em que colaboras remove-o da tua lista e retira as tuas permissões nele. O dono deixa de te ver como colaborador e recebe um aviso. Não se desfaz: para voltares, pedes-lhe um convite novo.',
          'Apagar um imóvel que alguém partilha contigo faz-te deixar de ser comproprietário dele. A tua quota é dividida pelos que ficam, na proporção das quotas deles, e todos recebem um aviso. Para voltares, quem o criou tem de o partilhar contigo outra vez.',
        ],
      },
    ],
  },
  {
    v: 39,
    data: '2026-10-12',
    titulo: 'A Declaração segue as regras de cada ano',
    seccoes: [
      {
        titulo: 'Uma versão das regras do IRS por ano',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'A página Declaração abre com o IRS do ano escolhido: os rendimentos de que ano são, quando se entregam, se o Anexo F desse ano já foi aprovado, e o que mudou nesse ano. Os rendimentos de 2026 já têm as regras de 2026 — marcadas como provisórias até a AT aprovar o modelo da declaração, no início de 2027.',
          'Em baixo, «Como preencher, passo a passo»: do rosto da declaração ao englobamento, com o que é de cada quadro do Anexo F.',
        ],
      },
      {
        titulo: 'As taxas certas para cada contrato',
        afeta: ['contratos'],
        itens: [
          'Desde 2026 as rendas de habitação até 2 300 € por mês pagam 10 % de IRS (Decreto-Lei 97/2026), em contratos novos e antigos, até 2029. A renda líquida, as projeções e a Declaração passam a contar com isso; um contrato longo que já pague menos pela duração fica com a taxa dele.',
          'Um arrendamento não habitacional (uma loja, um escritório, uma garagem à parte) paga 28 %, e não 25 %: escolhe a finalidade na secção Declaração do contrato. A redução pela duração passa a ser só da habitação permanente, conta as renovações registadas, e um contrato começado entre 2019 e outubro de 2023 fica com a taxa do regime desse tempo até renovar.',
          'Na ficha do contrato, o imposto diz porque é o que é: pela duração, renda moderada, não habitacional.',
        ],
      },
      {
        titulo: 'Um resumo do Anexo F mais certo',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Os contratos de habitação permanente com redução pela duração vão para o quadro 4.2, com as datas que o 4.2A pede; os outros ficam no 4.1.',
          'Os gastos de um imóvel com um contrato declarado e outro não declarado (ou com rendas sem contrato) já não caem todos no declarado: cada contrato leva a sua parte.',
          'Só contam os gastos pagos com o imóvel arrendado — o condomínio de um mês em que a casa estava vazia fica fora, e a página diz quantos ficaram. O IMI e o imposto do selo contam sempre no ano em que o imóvel deu rendas.',
          'Uma renda de um ano anterior recebida este ano aparece à parte, para o quadro 8; e um contrato que começou no ano sem o imposto do selo nos gastos é lembrado, porque é dedutível.',
          'À cabeça, o rendimento líquido e o imposto estimado, à taxa de cada contrato, com as retenções já pagas descontadas.',
        ],
      },
      {
        titulo: 'O contrato diz ao IRS o que as datas não dizem',
        afeta: ['contratos'],
        itens: [
          'Renova um contrato pelo «Renovar…» da ficha e a renovação fica guardada, com o fim novo; mudar a data de fim no formulário pergunta se é uma renovação ou uma correção.',
          'Marca na ficha a comunicação de fevereiro como feita, e o aviso desse ano desaparece.',
          'Indica a isenção do contrato (PAA, RSAA, programas municipais) e, nos contratos desde 2024, se a renda passa o limite do concelho ou é mais baixa do que a do contrato anterior — a taxa estimada acompanha. (Nota de 2026-12-19: superada na versão 77. O limite do concelho conta nos contratos desde 2024; a renda mais baixa do que a do contrato anterior conta nos contratos desde 7 de outubro de 2023.)',
          'Com o RSAA, a app lembra o envio ao IHRU até 15 de janeiro; com a dispensa dos recibos eletrónicos, lembra o Modelo 44.',
        ],
      },
      {
        titulo: 'A Declaração sabe a tua situação',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Diz no cartão «A tua situação» se entregas em conjunto (e quem é o titular A ou B) e se tens dispensa dos recibos: cada linha mostra o titular, e as Obrigações ganham o Modelo 44.',
          'Os quadros 4.2B, 4.2C, 6D e 9 (AIMI) aparecem quando se aplicam, e o 4.2A diz contrato a contrato se a comunicação de fevereiro foi feita.',
          'Escreve os outros rendimentos do agregado e a página simula se compensa englobar as rendas.',
        ],
      },
      {
        titulo: 'Listas de tarefas nos imóveis e nos contratos',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'A ficha de um imóvel e a de um contrato têm agora «Tarefas»: o que há para fazer nele, arrumado em secções (Obras, Documentos, o que quiseres), com cada tarefa marcada como cumprida ou por cumprir.',
          'Na lista pesquisas pelo nome da tarefa ou da secção, e filtras pela secção e pelas que estão por cumprir ou já cumpridas.',
        ],
      },
      {
        titulo: 'Selecionar movimentos sem a lista saltar',
        afeta: ['movimentos'],
        itens: [
          'Ao selecionar vários movimentos, a contagem e o «marcar tudo» vão para o cabeçalho, e a lista fica onde estava.',
        ],
      },
    ],
  },
  {
    v: 38,
    data: '2026-09-13',
    titulo: 'A app passa a ser feita de serviços',
    seccoes: [
      {
        titulo: 'Um grupo de casas partilha-se como grupo',
        afeta: ['partilha', 'imoveis'],
        itens: [
          'No separador Grupos, cada grupo de imóveis que já tens tem o botão «Partilhar» — ou cria-se um novo. Se um grupo ainda não se pode partilhar (está vazio, ou os imóveis são de outra pessoa), a app diz porquê e leva-te a editá-lo. Quem está no grupo é comproprietário de todas as casas dele — vê e edita contratos, movimentos e pessoas, e entra nas quotas — e uma casa que entre no grupo mais tarde chega logo a toda a gente. Antes partilhava-se casa a casa.',
          'Entra-se por uma ligação do dono do grupo, que vale sete dias e serve várias pessoas — mas ninguém entra sem o dono aceitar. Quem abre a ligação pede para entrar; o pedido aparece ao dono em «Pedidos por responder», no sino e na janela do grupo, com Aceitar e Recusar. Uma ligação enviada à pessoa errada já não dá acesso a nada.',
          'O dono vê quem entrou, remove, altera ou desativa a ligação, e apaga o grupo (as casas ficam). Cada membro pode adicionar ao grupo casas suas, e removê-las; ao sair do grupo, as casas que adicionou são removidas dele. O cartão «Grupos partilhados», no cimo do separador Grupos, lista os teus, os em que entraste e os pedidos à espera; o separador leva no menu quantos pedidos esperam a tua resposta.',
        ],
      },
      {
        titulo: 'O menu lateral arruma-se em secções que se recolhem',
        afeta: ['app'],
        itens: [
          'Património, Pessoas, Finanças e Análise passam a recolher-se com um toque no título, e a app lembra-se do que deixaste recolhido neste aparelho. A secção onde estás abre-se sozinha, e uma secção recolhida mostra no título os avisos que tem lá dentro.',
          'A Visão geral e o Calendário ficam ao cimo, sem secção, e as Definições ao fundo. Os Grupos saíram das Definições e passaram a separador próprio, em Património, ao lado dos Imóveis.',
          'Há uma secção nova, Análise, com as Projeções e a Avaliação. As Finanças ficam com os Movimentos, os Planeados, os Créditos e a Declaração. A Avaliação e a Declaração ganharam ícones próprios.',
        ],
      },
      {
        titulo: 'Os formulários dizem o que é obrigatório',
        afeta: ['app', 'imoveis', 'contratos', 'movimentos', 'conta'],
        itens: [
          'Em todos os formulários, os campos que não podem ficar em branco têm um asterisco vermelho — o nome de um grupo, de um imóvel, de uma pessoa, a renda, o montante de um movimento. Os outros dizem «Opcional».',
          'Os exemplos dentro dos campos começam por «Ex: » e são exemplos a sério; o que antes era uma instrução dentro do campo passou para o rótulo ou para uma nota por baixo, e os valores que contam quando deixas em branco (o imposto, o aumento, o prazo da hipoteca) estão escritos.',
          'O ecrã de entrar e de criar conta tem os nomes dos campos à vista, em vez de desaparecerem ao escrever.',
          'O capital em dívida de uma hipoteca passa a ser pedido também ao editar.',
        ],
      },
      {
        titulo: 'Os gráficos leem-se no canto, sem tapar o desenho',
        afeta: ['app'],
        itens: [
          'Ao percorrer um gráfico com o dedo, os valores da coluna aparecem num cartão fixo no canto de baixo, à direita, ao lado da legenda — já não tapam as barras mais altas. O cartão não muda de tamanho de mês para mês, e os nomes compridos (de um crédito, por exemplo) levam reticências sem cortar o valor.',
        ],
      },
      {
        titulo: 'O calendário arrasta-se e planeia',
        afeta: ['movimentos'],
        itens: [
          'O mês do calendário arrasta-se para os lados com o dedo (ou com o rato): o mês anterior e o seguinte espreitam enquanto arrastas, e um gesto rápido ou um quarto do caminho chegam para virar a página.',
          'O dia escolhido no calendário tem o botão «Adicionar movimento recorrente», com a primeira vez já nesse dia.',
        ],
      },
      {
        titulo: 'Selecionar vários movimentos desliza',
        afeta: ['movimentos'],
        itens: [
          'Ao segurar num movimento, o mês desliza para o meio do título e as caixas de marcar aparecem a desvanecer; ao cancelar, tudo volta ao sítio pelo mesmo caminho.',
        ],
      },
      {
        titulo: 'Um movimento de vários imóveis fica em cada imóvel',
        afeta: ['movimentos', 'partilha'],
        itens: [
          'Um movimento de um grupo de imóveis, ou de «Todos os imóveis», passa a ser guardado em partes, uma por imóvel, com a divisão que escolheste. Cada parte vive no seu imóvel, e por isso quem partilha esse imóvel contigo vê-a — nos movimentos, nos totais e nas contas entre proprietários. Antes ficava só contigo, e as contas de cada um não batiam certo.',
          'Na lista continua a ser uma linha só, com o total e «dividido por N imóveis»; com o filtro num imóvel, vês a parte dele e o total. Editar ou apagar mexe no movimento inteiro.',
          'As contas já gravadas deixam de mudar quando um grupo ganha ou perde um imóvel. Os movimentos de grupo que já tinhas partem-se sozinhos da próxima vez que abrires a app, com os mesmos valores.',
        ],
      },
      {
        titulo: 'A vista geral começa pela jornada',
        afeta: ['app'],
        itens: [
          'Enquanto não tens movimentos, a vista geral mostra a jornada — os primeiros passos numa fita, com o passo em que estás em destaque e o botão dele — e o portefólio quando já há imóveis, em vez de quatro indicadores a 0 € e dois gráficos vazios. O primeiro movimento traz os números.',
          'A jornada aparece também sem conta; com conta, o passo do perfil entra.',
        ],
      },
      {
        titulo: 'O movimento diz quem és e pode ficar sem imóvel',
        afeta: ['movimentos'],
        itens: [
          'Ao registar um movimento com mais do que um proprietário à escolha, o teu nome leva «(eu)» no fim — em «Pago por», «Recebido por», «Quem paga», «Quem recebe» e na divisão entre proprietários.',
          '«Todos os imóveis» e «Sem imóvel» passam a ser duas opções. «Todos os imóveis» divide o valor pelos imóveis que tinhas na data do movimento, e conta na avaliação de cada um. «Sem imóvel» conta só nos totais da vista geral, nunca num imóvel, e deixa de aparecer quando filtras os movimentos por um imóvel. Os movimentos sem imóvel que já tinhas ficam «Sem imóvel», e nenhum número muda.',
          'Num acerto entre proprietários, «Todos os imóveis» continua a ser o acerto de todas as contas.',
        ],
      },
      {
        titulo: 'O suporte pode desligar uma parte da app',
        afeta: ['app'],
        itens: [
          'O suporte pode desligar um separador numa conta e voltar a ligá-lo. Desligado, sai do menu e os dados dele ficam guardados; nada se apaga.',
          'Se abrires um separador desligado por um atalho antigo, a app diz-te qual é e que o suporte o liga.',
        ],
      },
      {
        titulo: 'Quem colabora vê logo o que pode fazer',
        afeta: ['colaboradores'],
        itens: [
          'A visão geral de quem colabora abre com «O que podes fazer»: um botão por cada coisa que o cargo deixa — marcar visita, adicionar inquilino, novo contrato, registar movimento, confirmar planeados, editar a ficha — e as próximas visitas.',
          'No telemóvel, a barra de baixo dá o lugar dos separadores que o cargo não abre aos que abre: um gestor de visitas tem as Visitas a um toque.',
          'A ficha do imóvel diz o que podes fazer nele e tem os botões; já não diz «só de leitura» a quem a pode editar. O cartão do imóvel, o menu ⋯ e «Imóveis onde colaboras» dizem o mesmo.',
          'Quem marca visitas tem nos primeiros passos «Marca a primeira visita», com o tutorial.',
          'Os Movimentos e os Planeados já não aparecem vazios a quem só vê hipotecas ou valores.',
        ],
      },
      {
        titulo: 'O IMI, o condomínio e o seguro vivem na ficha do imóvel',
        afeta: ['imoveis', 'movimentos'],
        itens: [
          'A ficha do imóvel ganhou «Despesas fixas do imóvel»: o IMI anual, a quota mensal do condomínio e o seguro anual. Cada valor cria sozinho um planeado que te pede confirmação na data — como a renda de um contrato e a prestação de uma hipoteca já faziam.',
          'O IMI sai nas prestações da lei: até 100 € numa só, em maio; de 100 a 500 € em maio e novembro; acima de 500 € em maio, agosto e novembro. O condomínio no dia 1 de cada mês; o seguro uma vez por ano, no mês que escolheres.',
          'As Projeções deixaram de adivinhar as despesas pelo histórico: uma obra de 5 000 € aparecia como se voltasse todos os anos. Agora contam os planeados de despesa (os da ficha e os que marcaste) a crescer com a inflação, e o IRS sobre as rendas à taxa de cada contrato — contado no ano das rendas, pago até 31 de agosto do ano seguinte.',
          'A página diz quanto gastaste no último ano em despesas de uma vez (obras, reparações), que não se projetam. A vista geral e a Avaliação continuam a somar todas as despesas.',
          'Mudar o nome a uma categoria já não a devolve aos totais nem lhe perde a coluna do IRS, e já não se pode dar a uma categoria o nome de outra.',
        ],
      },
      {
        titulo: 'Um + a meio da barra de baixo',
        afeta: ['app'],
        itens: [
          'No telemóvel, o botão redondo do canto deu lugar a uma tecla + em relevo a meio da barra de baixo, sempre no mesmo sítio. Abre a lista do que podes adicionar — movimento, imóvel, contrato, inquilino, visita, planeado, hipoteca — com a ação do ecrã onde estás em primeiro; quem colabora vê só o que o cargo lhe dá.',
          'No ecrã largo o botão do canto fica como estava.',
          'Cada lista vazia — imóveis, movimentos, inquilinos, proprietários, planeados, modelos, hipotecas, contratos — tem agora o botão verde da sua ação, como a vista geral já tinha, em vez de contar só com o botão do canto.',
        ],
      },
      {
        titulo: 'A partilha com portas à vista',
        afeta: ['partilha', 'colaboradores'],
        itens: [
          'Um pedido de partilha ou um convite de ligação que recebas aparece no topo da vista geral — mesmo numa conta acabada de criar — em «Pedidos por responder», com Aceitar e Recusar ali mesmo. Antes só se via em Definições → Conta e partilha.',
          'Ao escolher uma casa para partilhar com outro proprietário, as quotas de cada um definem-se na própria escolha, e a proposta de divisão segue logo com a partilha; ficam em partes iguais até o outro confirmar. Antes a pergunta só vinha depois, casa a casa.',
          'Em Colaboradores, quando ainda não há imóveis (ou cargos), o botão para os criar está ali — e sem imóveis o cartão «Colaboradores», que mandava criar uma ligação de convite que ainda não se pode criar, deixa de aparecer.',
        ],
      },
      {
        titulo: 'Um movimento de grupo mostra a parte, não o total',
        afeta: ['movimentos', 'partilha'],
        itens: [
          'Um movimento de um grupo de imóveis, visto com o filtro num imóvel do grupo ou num proprietário, mostrava o valor inteiro. Agora a lista mostra a parte que cabe a essa vista — e diz «parte de <grupo> · total …» — e o saldo do mês, os indicadores e a ordenação por montante contam a parte.',
          'A divisão entre os imóveis de um grupo e entre proprietários foi confirmada modo a modo. Dois arredondamentos corrigidos: a parte de um dono sem divisão escolhida podia diferir um cêntimo da ficha, e uma divisão «por valor» com valores acima do total somava um cêntimo a mais.',
        ],
      },
      {
        titulo: 'Os formulários dizem o que é opcional',
        afeta: ['app'],
        itens: [
          'Nos formulários, cada campo de texto que podes deixar em branco diz «Opcional»; onde o campo já mostrava um exemplo do formato (o IBAN, o NIF, o código postal), o exemplo fica e o rótulo diz «(opcional)». Os obrigatórios levam o asterisco.',
          'No iPhone, um campo de data vazio mostra «dd/mm/aaaa» em vez de ficar em branco — no Android e no Chrome já era assim.',
        ],
      },
      {
        titulo: 'Correções que se sentem',
        afeta: ['app'],
        itens: [
          'Com a conta iniciada, voltaram duas portas que tinham desaparecido das Definições: Definições → Filtros comuns e Definições → IRS e dedução.',
          'O que fizeres sem rede — um movimento novo, uma edição, uma remoção — sobrevive ao arranque seguinte e sobe quando a rede voltar. A primeira leitura do servidor chegava a passar-lhe por cima.',
          'Quando o servidor recusa um envio por estar ocupado, o selo fica em «por enviar» e diz-te o que ele respondeu, em vez de «Sem ligação».',
          'Os CSV abrem no Excel com os acentos certos, e uma célula que comece por = já não é lida como fórmula.',
          'Nos menus de escolha, as setas, o Home e o End andam pelas opções, e o Escape fecha só a lista.',
          'No iPhone, a app instalada pelo Safari passa a chamar-se Rendorium debaixo do ícone.',
        ],
      },
      {
        titulo: 'Contratos, visitas e rendas',
        afeta: ['contratos', 'movimentos', 'imoveis'],
        itens: [
          'O contrato em PDF deixou de ter cláusulas inventadas: sem dia de pagamento, sem rendas antecipadas ou sem IBAN, a frase que precisava delas sai; sem início, fim, senhorio ou morada, a app diz o que falta em vez de gerar o PDF.',
          'A renda do primeiro mês já não é dada como lançada só por haver a caução registada nesse mês — e uma renda paga no mês seguinte conta para o mês a que respeita.',
          'O menu do toque longo de uma visita agendada volta a abrir.',
          'No calendário e nos prazos, tocar num aviso abre a ficha do registo, para leres antes de editares.',
        ],
      },
      {
        titulo: 'Créditos e declaração',
        afeta: ['creditos', 'contratos', 'movimentos'],
        itens: [
          'O capital em dívida de uma hipoteca passa a sair do capital da data de início e dos pagamentos registados: dois aparelhos a gravar ao mesmo tempo já não o deixam errado.',
          'A amortização abre-se nos Créditos mesmo sem os Movimentos, e o fim da taxa fixa tem uma data só — a mesma no aviso e na simulação.',
          'O botão «Nova hipoteca» só aparece a quem pode criar uma, e só lista os imóveis onde pode.',
          'Na Declaração, as obras dos 24 meses antes de um contrato entram no primeiro ano em que ele tem rendas.',
        ],
      },
      {
        titulo: 'Conta, partilha e pedidos',
        afeta: ['conta', 'partilha', 'suporte'],
        itens: [
          'Errar a palavra-passe atual ao mudá-la já não te põe fora da conta.',
          'A sessão passa a viver num cookie protegido, que nenhum script da página consegue ler. Se o teu browser bloquear os cookies deste site, vais ter de entrar de cada vez que abrires a app.',
          'Num aparelho partilhado, a ligação de partilha de uma conta já não fica à vista de quem entrar a seguir.',
          'Se a lista dos teus pedidos de ajuda não carregar, a app diz-to e dá-te um botão para tentares de novo — em vez de dizer que nunca enviaste nenhum.',
        ],
      },
    ],
  },
  {
    v: 37,
    data: '2026-09-12',
    titulo: 'O IRS deixa de ser uma promessa',
    seccoes: [
      {
        titulo: 'Declaração: o Anexo F, linha a linha',
        afeta: ['app', 'contratos', 'movimentos'],
        itens: [
          'Há uma página nova, Declaração, em Finanças. Por cada ano e por cada proprietário, mostra as linhas do quadro 4.1 do Anexo F tal como a AT as pede: o contrato, o imóvel, os inquilinos, as rendas e as retenções na fonte.',
          'Os gastos do imóvel aparecem já repartidos pelas colunas do Anexo F — conservação, condomínio, IMI, selo, taxas e outros — a partir da categoria de cada despesa.',
          'As obras feitas nos 24 meses antes de o contrato começar, com a casa vazia, ficam à parte: são a coluna própria que o Anexo F lhes reserva.',
          'O que ainda falta para a declaração — um NIF, o código da freguesia, um estado por indicar — fica apontado linha a linha, em vez de se descobrir no Portal das Finanças.',
          'Podes exportar o resumo em CSV ou em texto, para o contabilista ou para ti.',
        ],
      },
      {
        titulo: 'O contrato diz o que é perante a AT',
        afeta: ['contratos'],
        itens: [
          'Cada contrato tem agora um estado perante a AT, com três respostas: por indicar, declarado, ou não declarado. A escolha é tua.',
          'Um contrato não declarado fica fora do resumo do Anexo F e dos prazos da AT, listado à parte, sem mais. A app não julga nem lembra.',
          'Um contrato declarado guarda o número que a AT lhe deu, a finalidade, a data de celebração e as renovações — o que o Modelo 2 e o quadro 4.2A do Anexo F pedem.',
        ],
      },
      {
        titulo: 'Imóveis e pessoas com o que a AT pergunta',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'A ficha do imóvel ganha o código da freguesia, o tipo de prédio, a tipologia, o valor patrimonial tributário e a data de aquisição. É o que identifica o prédio no Anexo F. (Nota de 2026-12-19: no Anexo F, o prédio identifica-se pelo código da freguesia, pelo tipo de prédio, pelo artigo matricial e pela fração ou secção; a tipologia, o valor patrimonial tributário e a data de aquisição servem outras contas, e não a identificação.)',
          'A ficha de uma pessoa ganha o país, para quem não tem NIF português, e a marca de reter na fonte, para os inquilinos que são empresas.',
          'Um NIF que não bate certo com o dígito de controlo avisa logo ao escrever, antes de ir para o contrato ou para a declaração.',
        ],
      },
      {
        titulo: 'Os movimentos sabem de IRS',
        afeta: ['movimentos'],
        itens: [
          'Uma renda pode dizer a que mês respeita e quanto o inquilino reteve na fonte — o que entrou e a renda ilíquida deixam de se confundir.',
          'Numa renda de contrato declarado marcas se o recibo eletrónico já foi emitido. Enquanto não estiver, a app lembra-te.',
          'Numa despesa podes escolher à mão a coluna do Anexo F, quando a categoria não chega. Essa escolha manda sobre a regra geral.',
        ],
      },
      {
        titulo: 'Os prazos da AT',
        afeta: ['app', 'contratos'],
        itens: [
          'Um contrato por indicar lembra o Modelo 2 até ao fim do mês seguinte ao início — e diz como calar o aviso: marca-o como declarado, ou como não declarado, na ficha.',
          'Um contrato declarado que terminou lembra a cessação, até ao fim do mês seguinte ao fim.',
          'As rendas dos últimos três meses sem recibo eletrónico avisam até ao fim do mês seguinte, e abrem o movimento para o marcares. (Nota de 2026-12-19: superada na versão 78. O recibo eletrónico emite-se no dia em que recebes a renda; o aviso é só o lembrete.)',
          'De 1 de abril a 30 de junho, o aviso do IRS leva-te à página Declaração com o Anexo F do ano anterior.',
          'Nos contratos declarados com taxa reduzida, o 15 de fevereiro avisa a tempo de comunicar a duração e as renovações. Sem isso perde-se a redução.',
        ],
      },
      {
        titulo: 'IRS e dedução, nas Definições',
        afeta: ['app', 'movimentos'],
        itens: [
          'Em Definições → Categorias, etiquetas e IRS dizes em que coluna do Anexo F cai cada categoria e subcategoria de pagamentos, com o que o artigo 41.º do CIRS deixa deduzir explicado em poucas linhas.',
          'As regras de origem já separam o que a lei deixa de fora — juros, mobiliário, eletrodomésticos, beneficiações — e podes repô-las quando quiseres.',
        ],
      },
    ],
  },
  {
    v: 36,
    data: '2026-09-12',
    titulo: 'A app volta a abrir para quem já a tinha',
    seccoes: [
      {
        titulo: 'O erro ao abrir a app',
        afeta: ['app'],
        itens: [
          'Quem já tinha usado a app neste aparelho podia dar com a página «Não é possível aceder a este site» ao abri-la. O defeito estava na forma como a app se guarda para abrir sem rede, e não nos teus dados: nada se perdeu.',
          'Se a app deste aparelho ainda mostrar esse erro, recarrega a página: a versão corrigida instala-se sozinha.',
        ],
      },
    ],
  },
  {
    v: 35,
    data: '2026-09-12',
    titulo: 'A barra de baixo passa a vidro',
    seccoes: [
      {
        titulo: 'Vidro por cima da página',
        afeta: ['app'],
        itens: [
          'No telemóvel, a barra de baixo passa a ser de vidro, como o cabeçalho: deixa ver, desfocado, o que vai passando por baixo. E os dois deixam atravessar as cores vivas, em vez de acinzentadas.',
          'A linha por baixo do cabeçalho só aparece quando já desceste na página. No topo não há nada por baixo dela para separar.',
        ],
      },
      {
        titulo: 'E segue o que pediste ao aparelho',
        afeta: ['app'],
        itens: [
          'Se pediste menos transparência nas definições do aparelho, o cabeçalho e a barra de baixo ficam sólidos.',
          'Se pediste mais contraste, as linhas que separam cartões, listas e campos ficam mais marcadas.',
        ],
      },
    ],
  },
  {
    v: 34,
    data: '2026-09-11',
    titulo: 'A app mexe-se melhor, e arranca mais segura',
    seccoes: [
      {
        titulo: 'As janelas fecham-se, em vez de desaparecerem',
        afeta: ['app'],
        itens: [
          'Uma janela — um formulário, a ficha de um registo, uma pergunta — entrava a deslizar e depois desaparecia de repente. Agora sai como entrou: desvanece-se, e no telemóvel desce por onde tinha subido.',
          'O painel dos filtros passa a abrir-se a partir do botão, como os outros menus, e fecha-se sozinho quando mudas de ecrã — deixou de ficar aberto por cima da lista quando voltavas. Os filtros que escolheste continuam lá; o que se fecha é só o painel.',
          'O botão de voltar ao topo aparece e sai a desvanecer, em vez de surgir e sumir de repente a meio da página a deslizar.',
        ],
      },
      {
        titulo: 'O calendário deixou de saltar',
        afeta: ['app'],
        itens: [
          'Tocar noutro dia trocava o cartão do que está marcado de um instante para o outro, e tudo o que estava por baixo saltava com ele. Agora o cartão cresce ou encolhe até ao tamanho do dia que escolheste.',
          'Ao mudar de mês, os dias viram a página para o lado a que foste e o cartão cresce para acolher o mês novo — incluindo os meses que precisam de uma sexta semana, que antes davam um salto.',
        ],
      },
      {
        titulo: 'E arranca mais segura',
        afeta: ['app'],
        itens: [
          'Quando a app se repara sozinha depois de um arranque falhado, passa a confirmar primeiro que há rede. Sem rede, o que está guardado no aparelho é a única cópia que existe, e apagá-la deixava-te sem app nenhuma até a ligação voltar.',
          'O aviso de atualização voltou a aparecer a quem está no ecrã de entrada — que é precisamente quem mais precisa dele, se ficou preso por causa de um erro entretanto corrigido.',
          'Uma atualização só entra quando chega inteira, e as duas primeiras leituras ao servidor passaram a partir ao mesmo tempo: a app fica pronta um pouco mais cedo.',
        ],
      },
    ],
  },
  {
    v: 33,
    data: '2026-09-09',
    titulo: 'Dois defeitos de ecrã grande',
    seccoes: [
      {
        titulo: 'As janelas deixaram de aparecer por trás do menu',
        afeta: ['app'],
        itens: [
          'Em ecrã grande, onde o menu lateral está sempre à vista, as janelas — confirmar um movimento, as novidades, adicionar um registo — apareciam por trás dele: o título ficava cortado e metade do conteúdo escondido. Agora ficam por cima, e o menu escurece enquanto a janela está aberta.',
        ],
      },
      {
        titulo: 'E o botão do menu deixou de trancar a página',
        afeta: ['app'],
        itens: [
          'Num telemóvel ou tablet a pedir a versão para computador, aparecia um botão de menu que não abria nada — e que deixava a página sem se poder deslizar. Nesses ecrãs o menu já está à vista, portanto o botão deixou de existir.',
        ],
      },
    ],
  },
  {
    v: 32,
    data: '2026-09-09',
    titulo: 'Uma correção de arranque, e os documentos com nome',
    seccoes: [
      {
        titulo: 'A app voltou a abrir',
        afeta: ['app'],
        itens: [
          'Houve arranques em que a app ficava num ecrã em branco, sem chegar a abrir. Acontecia quando uma atualização apanhava a app a meio de carregar: metade dos ficheiros vinha da versão nova e metade da anterior, e as duas metades não se entendem.',
          'Deixou de poder acontecer: uma atualização só entra quando está inteira. E se alguma vez o arranque falhar por outra razão, a app limpa o que tem guardado e recarrega sozinha, em vez de ficar em branco.',
        ],
      },
      {
        titulo: 'Os documentos dizem quem opera o serviço',
        afeta: ['conta'],
        itens: [
          'Os Termos e Condições e a Política de Privacidade passam a identificar quem trata os teus dados e como falar com essa pessoa — é o que a lei pede, e é o que te permite exercer os direitos que os próprios documentos prometem. Por isso a app pede a aceitação outra vez.',
          'E deixaram de viver só dentro da app: estão em rendorium.com/termos e rendorium.com/privacidade, para se poderem ler antes de criar conta.',
        ],
      },
      {
        titulo: 'Não há planos',
        afeta: ['app'],
        itens: [
          'A app deixou de ter escalões. Não há limites ao número de imóveis, contratos ou movimentos que podes criar, não há subscrições e não há cartão para pôr — e os Termos deixaram de prometer limites que não existem.',
        ],
      },
    ],
  },
  {
    v: 31,
    data: '2026-09-09',
    titulo: 'Colaboradores com cargos, e uma ligação em vez do id',
    seccoes: [
      {
        titulo: 'Convida quem te ajuda a gerir',
        afeta: ['colaboradores', 'partilha'],
        itens: [
          'Podes dar acesso a um imóvel, ou a vários, a quem não é dono: um contabilista, quem faz as visitas, um familiar que só quer ver. Não têm quota-parte nem entram nas contas entre proprietários.',
          'Cada colaborador tem um cargo, e cada cargo diz o que se pode ver e adicionar — movimentos, planeados, visitas, contratos, inquilinos, hipotecas, documentos, avaliação. Crias os cargos que quiseres, ou começas por um dos três prontos: Gestor de visitas, Contabilista, Ver tudo.',
          'O convite é uma ligação de uso único: escolhes o cargo e os imóveis, copias, envias. Quem a abrir entra (ou cria conta) e fica logo com o acesso. Tudo no menu, em Pessoas → Colaboradores.',
          'Quem adiciona um registo pode editá-lo e apagá-lo; o que é teu, só tu e os comproprietários mexem. O sino diz quem fez o quê, e com que cargo.',
        ],
      },
      {
        titulo: 'Partilhar por ligação',
        afeta: ['partilha'],
        itens: [
          'Em Definições → Conta e partilha há agora uma ligação permanente tua: quem a abrir escolhe que imóveis quer partilhar contigo e tu aceitas ou recusas cada pedido — sem escrever o id. Podes desativá-la quando quiseres.',
        ],
      },
      {
        titulo: 'As prestações reconhecem o crédito',
        afeta: ['creditos', 'movimentos'],
        itens: [
          'Um movimento criado a partir de uma prestação planeada já vem com a hipoteca certa preenchida — antes ficava sem crédito atribuído e tinhas de o escolher a cada mês.',
          'A prestação segue a divisão que escolheste no planeado: quem paga e por quem se divide passam para o movimento como estão.',
        ],
      },
      {
        titulo: 'Os cartões dos movimentos levam ao filtro',
        afeta: ['movimentos'],
        itens: [
          'Abrir um dos seis cartões de resumo — receitas, despesas, prestações, dívidas pagas e recebidas, saldo — dá-te agora o botão para ver só esses movimentos. O saldo mostra tudo.',
        ],
      },
      {
        titulo: 'A app responde ao toque',
        afeta: ['app'],
        itens: [
          'Tudo o que se toca reage: os botões, as opções, os separadores e os cartões afundam-se enquanto tens o dedo em cima. No telemóvel não havia sinal nenhum entre o toque e o resultado.',
          'As janelas sobem em vez de aparecerem feitas, os menus abrem do lado por onde nascem, as secções que abres deixam o conteúdo entrar e os gráficos desenham-se em vez de surgirem prontos.',
          'A navegação por teclado passa a mostrar onde está: o que se alcança com Tab ganha um contorno visível, também dentro da gaveta escura.',
          'Se pediste ao teu sistema menos movimento, não recebes nenhum — a app respeita essa definição em toda a parte.',
        ],
      },
      {
        titulo: 'Um contrato que ainda não começou',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Um contrato assinado para começar mais tarde deixa de contar como se já estivesse em vigor: não soma à renda do imóvel, não põe o imóvel como arrendado e não entra no yield nem na avaliação. Nas projeções conta a partir do mês em que começa — e um contrato que acaba a meio do horizonte deixa de contar depois disso.',
          'E passa a ver-se: leva o selo «por começar» na lista, tem filtro próprio, a ficha diz «Por começar · a 15-03-2028», e na ficha do inquilino aparece em «Vai morar em» em vez de «Contratos anteriores».',
          'A renda dele fica planeada para o mês e dia certos, e se mudares a data de início para mais tarde a renda planeada vai com ela.',
          'O cartão do imóvel deixa de dizer só «Vago» quando já está prometido: leva o selo «1 contrato por começar», com o inquilino, a renda e a data em que começa. Quem olha para a lista tem como saber antes de o anunciar outra vez.',
          'E o filtro dos inquilinos passa a ter três estados, em vez de dois: com contrato, com contrato por começar, e sem contrato. Quem assinou para 2028 caía em «Sem contrato», ao lado de um cartão que mostrava o contrato.',
        ],
      },
      {
        titulo: 'A renda acompanha o contrato',
        afeta: ['contratos', 'movimentos'],
        itens: [
          'Se corrigires as datas de um contrato, a renda planeada acompanha-o nos dois sentidos — para a frente e para trás — e nunca volta a pedir um mês que já tem um movimento desse contrato.',
          'Confirmar um planeado num mês que já foi lançado deixa de criar um movimento repetido: salta para o mês seguinte e diz que saltou.',
          'Os movimentos já confirmados não se mexem com o contrato — a data de um movimento diz quando o dinheiro entrou, e mudá-la mudava a receita do ano. Se algum ficar fora das datas novas, antes do início ou depois do fim, a app aponta-os para os poderes rever um a um.',
        ],
      },
      {
        titulo: 'Ver sem editar',
        afeta: ['app', 'colaboradores'],
        itens: [
          'O que não podes alterar abre agora numa ficha de leitura, com os dados escritos por extenso e um botão para editar quando tens permissão. Antes abria o formulário de edição com os campos apagados: mostrava tudo o que não podias fazer, e chamava-lhe leitura.',
          'São seis: o movimento, o contrato, o imóvel, a pessoa, a hipoteca e o planeado.',
        ],
      },
      {
        titulo: 'As datas leem-se como cá se escrevem',
        afeta: ['app'],
        itens: [
          'Em toda a app, 09/09/2026 — dia, mês e ano, por essa ordem. Nas listas, nas fichas, nos avisos, nos balões dos gráficos e na data que fica escrita nas notas de uma visita. Antes apareciam em vários sítios ao contrário, com o ano à frente.',
        ],
      },
      {
        titulo: 'Mudar de ecrã',
        afeta: ['app'],
        itens: [
          'Tocar num separador da barra de baixo vira o painel para o lado — para a direita se o separador está à direita, para a esquerda se está à esquerda. A gaveta não faz isso: ali os treze destinos estão agrupados por assunto e não têm lado.',
          'As listas deixaram de se refazer inteiras. Escrever na pesquisa, mudar um filtro ou confirmar um movimento mexe só nas linhas que mudaram — o resto fica quieto, e o que estavas a ler não salta.',
        ],
      },
      {
        titulo: 'A visão geral abre com tudo no sítio',
        afeta: ['app', 'movimentos'],
        itens: [
          'A variação face ao ano anterior aparece logo ao abrir, em vez de chegar um segundo depois, e o ano a que se refere passou para uma linha própria, onde cabe.',
          'O sino, o cartão dos movimentos por confirmar, o número nos Planeados e o cartão dos prazos deixaram de contar antes de o servidor responder. Havia cerca de um segundo em que apareciam notificações e movimentos por confirmar que não existiam — e num deles dava para carregar em «Confirmar» e criar a renda duas vezes.',
          'Num aparelho onde os teus dados ainda não chegaram — o primeiro acesso, uma janela anónima, ou uma segunda conta no mesmo aparelho — a app diz que está à espera do servidor, em vez de dizer que não tens nada registado.',
          'E os lembretes do telemóvel passam a ser refeitos com o que vem do servidor: uma renda confirmada no computador já não te avisa no telemóvel no dia seguinte.',
        ],
      },
      {
        titulo: 'As opções estão sempre no mesmo sítio',
        afeta: ['app'],
        itens: [
          'O botão que abre as opções de um registo — editar, duplicar, apagar, selecionar vários — é agora o mesmo em todas as listas: o mesmo desenho, o mesmo sítio e um alvo maior. Nos imóveis, inquilinos e planeados era mais pequeno e diferente do dos movimentos; não é preciso descobrir o toque longo para lá chegar.',
          'Os ecrãs que ainda não têm nada passam a dizer por onde se começa, com um botão: a avaliação e as projeções sem imóveis, os contratos e as hipotecas antes do primeiro imóvel.',
          'Um aviso já não tapa os botões de uma janela aberta, e o «Anular» que aparece depois de apagar alguma coisa é agora um botão a sério, e não texto sublinhado.',
        ],
      },
      {
        titulo: 'Se colaboras',
        afeta: ['colaboradores'],
        itens: [
          'Ao entrar, a app diz com quem colaboras, em que imóveis e com que cargo. Os cartões desses imóveis levam o selo «de Maria · Contabilista», e a vista geral avisa que os inclui, por inteiro.',
        ],
      },
    ],
  },
  {
    v: 30,
    data: '2026-09-07',
    titulo: 'Visitas, calendário, prazos, um sino, e as contas revistas',
    seccoes: [
      {
        titulo: 'Créditos antigos: as prestações que faltam, na hipoteca certa',
        afeta: ['creditos', 'movimentos'],
        itens: [
          'Ao criar uma hipoteca com início no passado, ou ao recuar o início de uma que já existe, a app pergunta se queres inserir as prestações em falta desde essa data. Ficam com os juros, o selo e o capital do plano, e o capital em dívida desce com elas, como se as confirmasses uma a uma.',
          'O capital em dívida é o da data de início: com as prestações registadas até hoje, o prazo restante e a prestação ficam certos.',
          'Com duas hipotecas no mesmo imóvel, o preenchimento das prestações antigas ia às vezes parar à hipoteca errada. Agora identifica a hipoteca pelo nome, banco e início, e um pagamento de crédito novo pede-te que escolhas a hipoteca em vez de assumir a primeira.',
        ],
      },
      {
        titulo: 'As contas revistas',
        afeta: ['movimentos', 'partilha', 'imoveis'],
        itens: [
          'A divisão «por ajuste» passa a ser o que o nome diz: um extra por cima da parte igual. Ao total tira-se a soma dos ajustes, o resto divide-se por todos e cada um soma o seu (15 € com 5 de extra para um de dois → 10 € e 5 €). Se tinhas movimentos guardados nesse modo, os saldos entre proprietários mudam — confere-os.',
          'Os rácios de rentabilidade (yield bruto, cap rate, sobre a aquisição, LTV) saem da vista geral e vivem só na Avaliação, com a explicação e a evolução ao toque.',
          'A avaliação por rendimento e o cap rate anualizam o ano corrente em vez de capitalizar só os meses já lançados; as cauções e os empréstimos recebidos deixam de contar como receita; as amortizações antecipadas aparecem à parte das prestações.',
          'Na vista por proprietário, os movimentos de grupo entram pela tua quota em cada imóvel; com um grupo em foco, a evolução e os saldos entre donos funcionam. «Pagar todas as dívidas» inclui os movimentos sem imóvel.',
          'A renda líquida de impostos usa por omissão a taxa especial de IRS conforme a duração do contrato (25 %, e 15/10/5 % nos contratos de 5, 10 e 20 anos ou mais) — é uma estimativa, e diz que é.',
          'O yield bruto compara rendas e valor sobre o mesmo conjunto de imóveis; a projeção parte das despesas do último ano completo (ou anualiza o corrente), e diz qual é a base.',
        ],
      },
      {
        titulo: 'Dois menus novos: Visitas e Calendário',
        afeta: ['imoveis', 'contratos'],
        itens: [
          'As visitas às casas têm agora registo próprio: quem vem (sem precisar de ficha — ainda não é inquilino), a que imóvel ou quarto, quando (com horas), o estado e o desfecho, e os teus comentários.',
          'Quando uma visita corre bem, o menu da visita converte-a numa ficha de inquilino num toque, com nome e contacto já preenchidos.',
          'O Calendário mostra o mês de relance: visitas agendadas e movimentos planeados, dia a dia. Tocar num dia realça-o e mostra por baixo da grelha o que ele tem — e há sempre o botão para marcar visita nesse dia.',
        ],
      },
      {
        titulo: 'Um sino com tudo o que pede atenção',
        afeta: ['app', 'movimentos'],
        itens: [
          'A vista geral ganha um sino de notificações: movimentos em atraso, por confirmar, prazos, e — novidade — o que os outros fizeram nas casas partilhadas contigo, com nome e hora.',
          '«Marcar tudo como lido» sincroniza entre aparelhos: ler num, cala o sino nos outros.',
          'Na barra de baixo do telemóvel, o Calendário tomou o lugar dos Planeados — que vivem lá dentro, dia a dia, e continuam no cartão «por confirmar» da vista geral.',
        ],
      },
      {
        titulo: 'A vista geral ganha o cartão «Prazos»',
        afeta: ['contratos', 'imoveis', 'creditos'],
        itens: [
          'O fim de cada contrato avisa com antecedência — incluindo a janela legal de oposição à renovação (120 dias), enquanto ainda vais a tempo. (Nota de 2026-12-19: superada na versão 78. A antecedência da oposição é a do prazo do contrato ou da renovação: 240 dias se for de seis anos ou mais, 120 de um a seis anos, 60 de seis meses a um ano, e um terço do prazo abaixo disso.)',
          'O aumento anual da renda avisa a tempo de o comunicar ao inquilino com os 30 dias de pré-aviso.',
          'A validade do cartão de cidadão de inquilinos e proprietários, e o certificado energético de cada imóvel, avisam antes de caducarem.',
          'Nos créditos mistos, o fim da fase de taxa fixa avisa com 90 dias — o momento certo para comparar propostas.',
          'Cada aviso pode ser silenciado; quando a data mudar (contrato renovado, documento novo), volta sozinho. Na app instalada, os prazos também chegam como notificações.',
        ],
      },
    ],
  },
  {
    v: 29,
    data: '2026-09-02',
    titulo: 'Nada se perde sem perguntar',
    seccoes: [
      {
        titulo: 'As janelas protegem o que escreveste',
        afeta: ['app'],
        itens: [
          'Fechar uma janela com alterações por guardar — no fundo escurecido, no X ou com o botão voltar — passa a perguntar primeiro. Um toque acidental deixou de deitar fora um formulário meio preenchido.',
          'Apagar uma fotografia ou um ficheiro passa a pedir confirmação, e o botão afastou-se do puxador de arrastar.',
        ],
      },
      {
        titulo: 'A app inteira anda a teclado',
        afeta: ['app'],
        itens: [
          'O menu, os cartões e as listas passaram a ser alcançáveis com Tab e a abrir com Enter.',
          'Dentro de uma janela, o foco fica na janela — e ao fechar volta para onde estava.',
          'As confirmações («Guardado», «Apagado») passam a ser anunciadas por leitores de ecrã.',
        ],
      },
      {
        titulo: 'Apagar com rede por baixo',
        afeta: ['movimentos', 'imoveis', 'contratos'],
        itens: [
          'Apagar um movimento deixa de perguntar — apaga e dá seis segundos de «Anular». Apagar um imóvel, um contrato ou uma seleção inteira continua a confirmar, mas também ganha o «Anular».',
          'Ao abrir, se a app estiver a atualizar-se, passa a dizê-lo: versão de destino e passo a passo, em vez de um recarregamento mudo.',
        ],
      },
      {
        titulo: 'Recuperar a palavra-passe, e respostas por email',
        afeta: ['conta', 'suporte'],
        itens: [
          '«Esqueci-me da palavra-passe» no ecrã de entrada: chega-te uma ligação por email, válida 1 hora, para definires uma nova — também serve a quem entra com o Google e quer ter palavra-passe.',
          'Quando respondemos a um pedido de ajuda, recebes um email — deixa de ser preciso ir à app ver se já há resposta.',
        ],
      },
      {
        titulo: 'A app passou a chamar-se Rendorium',
        afeta: ['app'],
        itens: [
          'Nome novo, casa nova: rendorium.com, com a app em app.rendorium.com. O endereço antigo continua a funcionar — nada muda para quem já a tem instalada.',
        ],
      },
      {
        titulo: 'Filtros comuns, datas e perguntas frequentes',
        afeta: ['app', 'movimentos'],
        itens: [
          'Filtros comuns: define um conjunto de escolhas com nome (Definições → Filtros comuns) e aplica-o num toque no funil de qualquer vista — cada uma usa o que lhe diz respeito.',
          'Os movimentos passam a filtrar-se entre datas (De/Até no funil).',
          'Definições → Perguntas frequentes: as dúvidas mais comuns, respondidas com o caminho concreto.',
          'O botão do topo dos documentos longos diz «Voltar» e acompanha o scroll.',
        ],
      },
      {
        titulo: 'O toque longo passou a significar uma coisa só',
        afeta: ['imoveis', 'contratos', 'movimentos'],
        itens: [
          'Segurar num cartão seleciona vários — nos movimentos, nos imóveis e nos contratos. As opções de um cartão vivem no botão ⋮.',
          'Imóveis e contratos podem apagar-se em massa: a confirmação diz quantos contratos e movimentos vão junto, e o «Anular» repõe tudo.',
        ],
      },
      {
        titulo: 'O teu perfil preenche-se sozinho',
        afeta: ['conta'],
        itens: [
          'O email da conta (do registo ou da Google) e o nome entram sozinhos nos campos vazios do perfil.',
        ],
      },
      {
        titulo: 'Filtros com um só feitio',
        afeta: ['app'],
        itens: [
          'Todos os painéis de filtro aplicam no momento: mexes, a lista muda logo atrás. «Limpar» à esquerda, «Fechar» à direita, em todo o lado.',
          'No modo de seleção, as ações desceram para uma barra em baixo, à mão do polegar.',
        ],
      },
      {
        titulo: 'Apagar tudo diz a verdade',
        afeta: ['app', 'conta'],
        itens: [
          'Com sessão iniciada, «Apagar tudo» apagava também na conta e nos outros aparelhos — dizendo «deste dispositivo». Agora explica as duas opções em vez de arriscar.',
        ],
      },
    ],
  },
  {
    v: 28,
    data: '2026-09-01',
    titulo: 'Tutoriais na ajuda, e a funcionar com janelas abertas',
    seccoes: [
      {
        titulo: 'Os tutoriais estão todos na ajuda',
        afeta: ['app'],
        itens: [
          'Em Definições → Ajuda e sugestões, secção “Como se faz”, com todos listados e o número de passos de cada.',
          'Deixa de ser preciso esperar que a app to ofereça, ou não ter dispensado o cartão dos primeiros passos.',
        ],
      },
      {
        titulo: 'Correções nos tutoriais',
        afeta: ['app'],
        itens: [
          'Um passo já não abre janelas por sua conta: aparecia uma a meio do tutorial sem ninguém ter pedido.',
          'Com uma janela aberta, o cartão do tutorial continua à vista e a funcionar. Antes desaparecia por baixo dela e não havia como continuar.',
          'Quem não quiser preencher os dados pode continuar o tutorial na mesma.',
        ],
      },
    ],
  },
  {
    v: 27,
    data: '2026-09-01',
    titulo: 'Primeiros passos e tutoriais',
    seccoes: [
      {
        titulo: 'Um caminho para quem chega',
        afeta: ['app'],
        itens: [
          'A vista geral passa a mostrar o que falta fazer: preencher o perfil, adicionar imóveis, registar contratos e confirmar movimentos.',
          'São sugestões, não obrigações — o cartão fecha-se e não volta.',
          'Cada passo tem um tutorial: um cartão que flutua por cima da app, com o que fazer, e que se pode percorrer para a frente e para trás.',
        ],
      },
      {
        titulo: 'Correções',
        afeta: ['app'],
        itens: [
          'O painel de filtros passa a acompanhar a página. Ficava preso ao topo e desaparecia ao primeiro deslize.',
          'Nos telemóveis com as barras do browser à mostra, o topo das janelas deixa de ficar escondido.',
        ],
      },
    ],
  },
  {
    v: 26,
    data: '2026-09-01',
    titulo: 'Tratar vários movimentos de uma vez',
    seccoes: [
      {
        titulo: 'Selecionar vários movimentos',
        afeta: ['movimentos'],
        itens: [
          'Toque longo num movimento entra em modo de seleção, já com esse marcado.',
          'Cada movimento tem a sua caixa, cada mês tem a sua, e há uma para marcar tudo.',
          'A caixa de marcar tudo e a do mês acompanham a página: numa lista longa já não é preciso voltar ao topo para marcar tudo.',
          'Com movimentos marcados, o botão do canto abre “Editar seleção” e “Eliminar seleção”, e o X ao lado sai da seleção.',
        ],
      },
      {
        titulo: 'Editar muitos de uma vez',
        afeta: ['movimentos'],
        itens: [
          'Podes mudar a categoria, a subcategoria e acrescentar etiquetas a todos os movimentos marcados ao mesmo tempo.',
          'Só se altera o que preencheres: o resto de cada movimento fica como está, e nenhuma etiqueta é removida.',
          'Eliminar em massa mostra quanto somam os movimentos antes de confirmar.',
        ],
      },
      {
        titulo: 'As opções de um movimento sozinho',
        afeta: ['movimentos'],
        itens: [
          'Passaram para um botão na própria linha, em vez do toque longo — que agora serve para selecionar.',
        ],
      },
      {
        titulo: 'Correções',
        afeta: ['app'],
        itens: [
          'Em Definições → Novidades, as secções abrem e fecham logo. Antes era preciso sair e voltar a entrar para ver a diferença.',
        ],
      },
    ],
  },
  {
    v: 25,
    data: '2026-09-01',
    titulo: 'A vista geral começa pelos números',
    seccoes: [
      {
        titulo: 'A vista geral volta a ser uma vista geral',
        afeta: ['app'],
        itens: [
          'Os movimentos por confirmar deixam de ocupar o ecrã todo: ficam recolhidos, com a contagem e o total à vista, e abrem-se com um toque.',
          'Assim a primeira coisa que vês ao abrir são os indicadores do teu património, que é para isso que a vista serve.',
          'Se preferires a lista sempre aberta, abre-a uma vez — fica assim nesse aparelho.',
        ],
      },
      {
        titulo: 'Movimentos por confirmar mais fáceis de ler',
        afeta: ['movimentos'],
        itens: [
          'A periodicidade (mensal, anual...) passou para junto da data, em vez de andar sozinha no canto.',
          'O cabeçalho passa a somar quanto está à espera de confirmação.',
        ],
      },
      {
        titulo: 'O ícone da app',
        afeta: ['app'],
        itens: [
          'A app instalada pelo browser passa a ter o mesmo ícone da versão Android — antes pareciam duas apps diferentes no ecrã inicial.',
        ],
      },
    ],
  },
  {
    v: 24,
    data: '2026-09-01',
    titulo: 'Vista geral arrumada, e a app passa a contar o que muda',
    seccoes: [
      {
        titulo: 'A vista geral está mais arrumada',
        afeta: ['app'],
        itens: [
          'Os cartões ficam em duas colunas no telemóvel e em quatro no computador. Deitando o telemóvel, os indicadores passam todos para a mesma linha.',
          'Os cartões da mesma fila passam a ter a mesma altura.',
          'A arrumar os cartões, deixaram de trocar de sítio sozinhos quando o dedo pára a meio caminho.',
          'A arrastar um cartão para junto da margem, a página acompanha — já dá para o levar do fundo até ao topo.',
          'O cartão dos movimentos por confirmar fecha-se com um toque, e fica como o deixaste.',
        ],
      },
      {
        titulo: 'Possíveis mais-valias no portefólio',
        afeta: ['imoveis'],
        itens: [
          'O cartão do portefólio passa a mostrar a diferença entre o valor de mercado e o de aquisição.',
          'Só contam os imóveis que têm os dois valores preenchidos — se faltar algum, o cartão diz quantos ficaram de fora.',
          'É o valor em bruto: ao vender, o que é tributado ainda desconta o IMT e o selo da compra, as obras dos últimos 12 anos e as despesas da venda.',
        ],
      },
      {
        titulo: 'O tema segue melhor o telemóvel',
        afeta: ['conta'],
        itens: [
          'O modo automático deixou de ficar preso no claro em alguns browsers.',
          'Nas definições, o botão do automático diz agora o que está a resolver — e, se o browser não estiver a passar a preferência, explica onde se liga.',
        ],
      },
      {
        titulo: 'Esta janela',
        afeta: ['app'],
        itens: [
          'A app passa a verificar se há versão nova quando a abres, e a instalá-la sozinha.',
          'Sempre que houver novidades, aparece este resumo — só com as partes que te dizem respeito.',
          'Podes voltar a lê-las a qualquer momento em Definições → Novidades.',
        ],
      },
    ],
  },
  {
    v: 23,
    data: '2026-08-31',
    titulo: 'Fotos e documentos na nuvem, e ajuda dentro da app',
    seccoes: [
      {
        titulo: 'Fotos e documentos deixam de viver só num aparelho',
        afeta: ['anexos'],
        itens: [
          'O que carregas passa a ficar guardado online e aparece nos teus outros aparelhos.',
          'Quem recebe uma casa partilhada passa a ver os documentos dela.',
          'Continuam a ficar também no aparelho, para a app abrir depressa e funcionar sem rede.',
        ],
      },
      {
        titulo: 'Pedir ajuda sem sair da app',
        afeta: ['suporte'],
        itens: [
          'Em Definições → Ajuda e sugestões podes contar um problema ou pedir uma melhoria.',
          'Vês ali as respostas e o estado de cada pedido.',
        ],
      },
    ],
  },
];

// A versão em vigor é a da entrada mais recente.
var VERSAO = AVISOS[0].v;

/* Versão mínima aceite. Subir isto obriga toda a gente a atualizar antes de
   continuar a usar a app — é para quando uma versão antiga passa a estar
   errada, não para empurrar novidades. */
var VERSAO_MINIMA = 158;

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AVISOS: AVISOS, VERSAO: VERSAO, VERSAO_MINIMA: VERSAO_MINIMA, FUNCIONALIDADES: FUNCIONALIDADES };
}
