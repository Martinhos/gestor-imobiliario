/* =====================================================================
   Termos e Condições e Política de Privacidade.
   Ficam num ficheiro à parte por serem longos e mudarem por outras razões
   que não o código. Ao alterá-los, muda também TERMS_VERSION no worker
   (worker/src/lib/http.js — o api.js só a reexporta): as duas têm de ficar
   iguais, e há um teste que o verifica (testes/legal.test.js). Uma versão nova
   já não pede a aceitação: avisa-se com 30 dias e vale para quem continua a
   usar a app (KAN-582, worker/src/lib/termos.js). Antes de a publicar, lê
   «Uma versão nova dos Termos» no docs/armadilhas.md.

   ATENÇÃO: preenche a identificação de quem opera o serviço.

   Sobre a MORADA e o NIF: estão vazios por decisão do Martinho
   (2026-12-26), e os documentos escondem essas linhas sozinhos. O DL 7/2004
   (art. 10.º, n.º 1, b) e d)) pede o endereço geográfico e o NIF a quem
   presta um serviço em linha pago «ou pelo menos no âmbito de uma actividade
   económica» (art. 3.º, n.º 1). Se um projeto pessoal e gratuito está aí
   dentro é incerto e espera por um parecer (KAN-362). A partir do momento em
   que houver cobrança deixa de haver dúvida: morada e NIF publicados. Não
   tem de ser a morada de casa: um serviço de domiciliação dá uma morada
   comercial.

   Quem o lê: a app (um script do browser, em window.LEGAL) e as páginas
   públicas /termos e /privacidade, que o worker escreve no servidor a partir
   deste mesmo ficheiro (worker/src/legal-vista.js importa-o como módulo de
   efeito, e no worker não há window: fica no globalThis). Assim leem-se sem
   JavaScript, e continua a haver um texto só.
   ===================================================================== */
(typeof window !== 'undefined' ? window : globalThis).LEGAL = (function () {
  'use strict';

  var VERSION = '2027-01-02';
  var OPERADOR = 'Martinho Fé Santos';
  var MORADA = '';                       // apartado, escritório virtual ou sede
  var NIF = '';                          // obrigatório quando houver cobrança
  var EMAIL = 'general@rendorium.com';

  /* A VERSION é uma CHAVE: é ela que o servidor compara com a TERMS_VERSION
     para saber que versão vale para cada pessoa, e por isso fica em ISO. O que
     se ESCREVE nos documentos é outra coisa — lê-se como as outras datas da
     app, em dd/mm/aaaa (a regra vem de formato.js:dPT, que aqui não se pode
     chamar: este ficheiro é lido também pela página /termos e /privacidade do
     worker, worker/src/legal-vista.js, sem a app carregada). */
  var emPT = function (iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4); };
  var DATA = emPT(VERSION);
  // a versão que esta substituiu, que ainda vale 30 dias para quem já tinha conta: lê-se na página dela (VERSOES, em baixo)
  var ANTERIOR = '2027-01-01';
  /* A última vez que o texto mudou sem ser uma versão nova, à parte para
     a Política (ALTERADA) e para os Termos (ALTERADA_TERMOS).
     Na Política, a VERSION fica (o que se trata, a finalidade, o fundamento, a conservação,
     os destinatários e as transferências, o responsável e o modo de exercer os
     direitos são os mesmos, como diz o ponto 15). Nos Termos, só quando o
     texto explica melhor o que já dizia, sem mudar direitos, deveres, dados nem
     prazos; qualquer outra mudança sobe a VERSION (KAN-279, decisão do Martinho
     a 2026-12-26). Quem os relê tem de ver que mudou (o verificador legal do KAN-528, WP260
     pontos 29 a 31). Sobe com cada mudança do texto que não mexe na VERSION, e
     o testes/legal-privacidade-datas.test.js não deixa o texto mudar sem uma
     das duas datas subir (KAN-340: a de 07/12/2026 mudou o texto e não a data). */
  var ALTERADA = VERSION;
  var ALTERADA_TERMOS = VERSION;
  /* o que mudou nessa data, numa frase, logo a seguir à data: vazia enquanto a
     última alteração é a própria versão (o que ela traz está na MUDA) */
  var O_QUE_MUDOU = '';
  var O_QUE_MUDOU_TERMOS = '';

  /* O começo de um documento: a data em que entrou em vigor e, se o texto
     mudou depois sem ser uma versão nova, a última alteração e o que mudou.
     A seguir, a ligação para a versão anterior (docs/armadilhas.md, «Uma
     versão nova dos Termos»).
     Recebe: doc — 'termos' ou 'privacidade'; alterada — o dia da última
     alteração (AAAA-MM-DD); oQueMudou — a frase desse dia.
     Devolve: o HTML (texto), a acabar num espaço. */
  var topo = function (doc, alterada, oQueMudou) {
    var ha = alterada > VERSION;
    return '<b>Em vigor desde ' + DATA + '.' + (ha ? ' Última alteração: ' + emPT(alterada) + '.' : '') + '</b> ' +
      (ha ? oQueMudou + ' ' : '') +
      'Podes ler a <a href="/' + doc + '/' + ANTERIOR + '">versão anterior</a>, de ' + emPT(ANTERIOR) + '. ';
  };

  /* O que mudou em cada versão, em listas curtas, da mais velha para a mais
     nova: o ecrã que pede a aceitação e o que avisa de uma versão nova
     mostram-nas (cloud/ajuda.js:ecraDosTermos), para a pessoa saber o que muda sem reler
     os dois documentos (WP260 rev.01, pontos 29 a 31), e vão no email a quem
     ainda não aceitou (worker/src/lib/correio.js:cartaTermos). Quem saltou uma
     versão vê também as linhas dela (mudaDesde, KAN-570). Por isso, quando a
     VERSION sobe, junta-se uma entrada no fim e as outras ficam. Só entram as
     versões que chegaram à produção: uma que ficou pelo dev passa as linhas
     para a que a leva. Foi o que se fez na de 26/12/2026 (KAN-565), que traz
     também as linhas da de 19/12/2026 (KAN-338). */
  var MUDA = [
    { versao: '2026-12-26', linhas: [
      'Podes ter uma foto de perfil. Se entras com a conta Google, usamos a foto dela, que trocas ou removes em ' +
      '«O meu perfil». A foto tem de ser tua, ou uma que tenhas direito de usar.',
      'A foto só a vê quem tem uma partilha aceite contigo, e nunca quem só tem um convite, um pedido ou uma ligação ' +
      'por aceitar.',
      'Apagar a conta leva também os pedidos de ajuda que nos escreveste e as nossas respostas.',
      'Quando alguém atinge um limite de tentativas (por exemplo, ao errar a palavra-passe muitas vezes), guardamos o ' +
      'endereço IP ou a conta. Esse registo apaga-se 90 dias depois da última tentativa ou da última vez que a equipa o tratou.',
      'Dizemos quanto tempo ficam as cópias de segurança: até 12 meses. Os dados de uma conta apagada podem continuar ' +
      'nelas até lá.',
      'Dizemos o que leva a cópia dos teus dados, e como descarregas as fotos e os documentos.',
      'Explicamos como te podes opor ao que fazemos por interesse legítimo, como a segurança ou o uso da foto da conta ' +
      'Google.',
      'A página de entrada só fala com a Google quando tocas em «Continuar com o Google».',
      'Os Termos deixam de indicar a plataforma europeia de resolução de litígios em linha, que acabou.',
    ] },
    { versao: '2027-01-01', linhas: [
      'Das próximas vezes que estes documentos mudarem, avisamos-te na app e por email pelo menos 30 dias antes. Se ' +
      'continuares a usar a app a partir do dia que o aviso disser, a versão nova passa a valer para ti, sem a teres de aceitar outra vez.',
      'Se não concordares com uma mudança, podes guardar uma cópia dos teus dados e apagar a conta, sem custos. O que só ' +
      'vale com o teu sim, como o rasto de utilização ou um preço, continua a pedir-se à parte.',
      'Quando sai uma versão nova da app, mandamos-te um email com as novidades. Podes deixar de o receber quando ' +
      'quiseres, nas Definições ou na ligação que vai em cada email.',
      'O sino mostra, durante 90 dias, o que as outras pessoas mudaram nos imóveis e nos grupos que partilham contigo. ' +
      'Elas também veem o que tu mudaste neles.',
    ] },
    { versao: '2027-01-02', linhas: [
      'O registo de quem fez o quê na app (por exemplo, quem mudou as quotas de um imóvel, ou o que a nossa equipa fez na tua ' +
      'conta) passa a apagar-se ao fim de 2 anos. Antes não tinha prazo. Podes opor-te a ele: escreve para ' + EMAIL + '.',
      'Quando apagas a conta, o teu nome e o teu email saem logo desse registo.',
      'A sessão em cada aparelho renova-se enquanto usas a app: só acaba depois de 30 dias sem a abrires. Antes acabava 30 dias ' +
      'depois de entrares.',
      'Podes juntar capturas de ecrã aos pedidos de ajuda e continuar a conversa num pedido. Ficam guardadas com o pedido ' +
      'enquanto a tua conta existir, e a nossa equipa vê-as para te responder.',
      'Podes pedir uma cópia, a correção ou o apagamento dos teus dados, ou opor-te a um tratamento, num pedido «Os meus dados», na ' +
      'Ajuda. Respondemos no prazo de um mês. A cópia que te enviarmos fica no pedido até ao fim do 7.º dia, só para ti.',
      'O que apagas na app, como um imóvel, um contrato ou um movimento, sai da nossa base de dados ao fim de 30 dias. Antes ficava ' +
      'lá, sem se ver, enquanto tivesses conta. As cópias de segurança podem guardá-lo até 12 meses.',
      'A cópia dos teus dados, nas Definições, pode levar também as fotografias e os documentos. A que nos pedires traz ainda os teus ' +
      'pedidos de ajuda e o registo do que fizeste na app.',
      'Estas mudanças já valem para todos, sem os 30 dias: só te favorecem, ou só contam se as usares.',
      'As que se seguem valem para ti a partir do dia que o aviso disser.',
      'A Cloudflare conta as visitas às páginas, sem cookies e sem te identificar.',
      'Quando o servidor falha, a Cloudflare guarda durante 7 dias um registo técnico do erro, sem o teu nome, o teu email nem ' +
      'o endereço IP.',
      'Para tratar os pedidos de ajuda usamos o Claude, um assistente de inteligência artificial da Anthropic, que lê o texto do ' +
      'pedido sem o teu nome nem o teu email.',
      'Se aceitámos um pedido teu, o texto dele fica no quadro de tarefas da equipa, sem o teu nome nem o teu email, mesmo depois de ' +
      'apagares a conta.',
    ] },
  ];

  /* As linhas do que mudou depois da versão que a pessoa aceitou, das mais
     recentes para as mais antigas.
     Recebe: aceite (opcional) — a versão que aceitou (AAAA-MM-DD); sem ela,
     vão todas: mais vale repetir uma do que calar outra.
     Devolve: array de frases (texto, sem HTML). */
  var mudaDesde = function (aceite) {
    return MUDA.filter(function (m) { return !aceite || m.versao > aceite; }).reverse()
      .reduce(function (todas, m) { return todas.concat(m.linhas); }, []);
  };

  // monta a identificação com o que estiver preenchido, sem linhas vazias
  var ident = function () {
    var s = OPERADOR;
    if (MORADA) s += ', com morada de contacto em ' + MORADA;
    if (NIF) s += ', NIF ' + NIF;
    return s;
  };

  var h = function (t) { return '<h3 class="lg-h">' + t + '</h3>'; };
  var p = function (t) { return '<p>' + t + '</p>'; };
  var ul = function (items) {
    return '<ul>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>';
  };

  /* ---------------------- TERMOS E CONDIÇÕES ---------------------- */

  var TERMOS =
    p(topo('termos', ALTERADA_TERMOS, O_QUE_MUDOU_TERMOS) + 'Estes termos regulam a utilização do Rendorium ' +
      '(«a aplicação»), um serviço acessível em app.rendorium.com.') +

    h('1. Quem opera o serviço') +
    p('O serviço é operado por ' + ident() + '. Para qualquer questão relacionada com estes termos, ' +
      'com a tua conta ou com os teus dados, escreve para <b>' + EMAIL + '</b> — respondemos por essa via.') +

    h('2. O que a aplicação é — e o que não é') +
    p('A aplicação é uma <b>ferramenta de gestão</b> para quem tem imóveis arrendados: permite registar ' +
      'imóveis, contratos, inquilinos, movimentos financeiros e créditos, e ver indicadores sobre esse ' +
      'património.') +
    p('A aplicação <b>não é</b>:') +
    ul([
      '<b>Mediação imobiliária.</b> Não intermediamos arrendamentos nem compras e vendas, não procuramos ' +
      'inquilinos nem senhorios, e não recebemos qualquer comissão por negócios celebrados. Não exercemos ' +
      'atividade sujeita a licença AMI, a licença que a lei exige a quem faz mediação imobiliária.',
      '<b>Aconselhamento profissional.</b> Os valores, indicadores e projeções são estimativas calculadas a ' +
      'partir do que introduzes e de pressupostos simplificados. Não substituem contabilista certificado, ' +
      'advogado, solicitador nem intermediário de crédito.',
      '<b>Um serviço de pagamentos.</b> Não recebemos nem transferimos rendas. Os movimentos que registas ' +
      'são apontamentos teus, não transações reais.',
      '<b>Um serviço de arquivo garantido.</b> Guardamos os teus dados com cuidado, mas continuas ' +
      'responsável por manter as tuas próprias cópias de segurança.',
    ]) +
    p('Os modelos de contrato de arrendamento gerados em PDF são <b>minutas genéricas</b>, não validadas ' +
      'por advogado, que podem não refletir a legislação em vigor nem a tua situação concreta. Deves ' +
      'submetê-las a revisão profissional antes de as assinar. Não assumimos responsabilidade pelo ' +
      'conteúdo, validade ou consequências dos documentos gerados.') +
    /* A cláusula do IRS (2026-11-17, auditoria ao IRS): o texto que o Martinho
       aprovou, palavra por palavra. Não se reescreve sem ele, e mudá-lo sobe a
       versão dos dois lados; o testes/irs-termos-aviso.test.js confere-o à
       letra. O aviso curto da Declaração (irs.js:IRS_AVISO) diz o mesmo. */
    p('O resumo do IRS (a Declaração, o PDF, a folha de cálculo, o texto copiado e o guia) é um <b>apoio ao ' +
      'preenchimento</b>: faz-se com o que registas na aplicação e com as regras fiscais tal como as ' +
      'entendemos à data, que podem estar desatualizadas ou ser provisórias enquanto não sai o modelo ' +
      'oficial do ano. O imposto mostrado é uma estimativa. Não é aconselhamento fiscal nem substitui um ' +
      'contabilista certificado.') +
    p('A declaração é tua: confirmas cada valor no Portal das Finanças antes de a entregar, e és tu o ' +
      'responsável pelo que declaras. Não assumimos responsabilidade por imposto em falta, coimas, juros ' +
      'ou correções que resultem de uma declaração, mesmo que preenchida a partir da aplicação.') +
    p('As calculadoras dos guias, no site ou dentro de um assistente, dão estimativas pela regra geral da lei, com ' +
      'as fontes. Não substituem a leitura do contrato nem o aconselhamento de um profissional.') +

    h('3. Fase experimental (demonstração)') +
    p('A aplicação encontra-se em <b>fase experimental</b>: é uma versão de demonstração, disponibilizada ' +
      'tal como está, e evolui continuamente — funcionalidades podem mudar ou ser descontinuadas. Se uma ' +
      'mudança te prejudicar no uso da aplicação, avisamos-te antes, com tempo para guardares uma cópia dos teus dados, e ' +
      'podes sair sem custos.') +
    p('Fazemos cópias de segurança diárias, mas deves manter as tuas próprias cópias dos dados que te ' +
      'importam (Definições → Importar e cópias).') +

    h('4. Conta') +
    ul([
      'Tens de ter <b>pelo menos 18 anos</b> e capacidade para celebrar contratos.',
      'A conta é <b>pessoal</b>: és responsável por tudo o que nela acontece e por manter a palavra-passe ' +
      'em segredo. Avisa-nos assim que suspeitares de acesso indevido.',
      'Os dados que indicas têm de ser verdadeiros e atualizados.',
      'Podes apagar a conta a qualquer momento em <b>Definições → Segurança</b>.',
    ]) +
    p('Ao apagares a conta, os teus dados são eliminados e a tua identidade passa a aparecer como ' +
      '«Conta apagada» nas referências que existam nos dados de outros utilizadores — por exemplo, num ' +
      'movimento que tenhas pago numa casa partilhada. Os dados dessas outras pessoas não são apagados.') +

    h('5. Partilha entre utilizadores') +
    p('Podes ligar a tua conta à de outro utilizador e escolher que casas partilhas com ele. Ao fazê-lo, ' +
      'dás-lhe acesso a <b>tudo o que essa casa contém</b>: contratos, movimentos, documentos e fichas de ' +
      'pessoas associadas. Cada utilizador continua dono das casas que criou; a divisão de quotas entre ' +
      'comproprietários só muda com a confirmação de todos.') +
    p('Quem tem uma partilha aceite contigo vê também o teu nome e, se a tiveres, a tua foto de perfil. A foto tem ' +
      'de ser tua, ou uma que tenhas direito de usar.') +
    p('A partilha é uma decisão tua e da tua responsabilidade, incluindo quanto aos dados de terceiros ' +
      'que essa casa contenha.') +

    h('6. Utilização gratuita') +
    p('O Rendorium é um <b>projeto pessoal</b> e a utilização é <b>gratuita</b>: não há subscrições, ' +
      'pagamentos, escalões nem publicidade, e não há limites ao número de imóveis, contratos ou ' +
      'movimentos que podes criar.') +

    h('7. Utilização aceitável') +
    p('Não podes usar a aplicação para atividades ilegais, para guardar conteúdos que não tens direito de ' +
      'guardar, para tentar aceder a dados de outros utilizadores, para contornar limites técnicos, ' +
      'para sobrecarregar o serviço, nem para recolher dados de terceiros de forma automatizada. ' +
      'Podemos suspender ou encerrar contas que violem estas regras.') +

    h('8. Os teus conteúdos') +
    p('Os dados que introduzes continuam teus. Concedes-nos apenas a autorização técnica necessária para ' +
      'os alojar, processar e mostrar-te, e para os disponibilizar aos utilizadores com quem <b>tu</b> ' +
      'escolheste partilhá-los. Não os usamos para mais nada.') +
    p('O software, a marca, o desenho e os textos da aplicação são nossos e não podem ser copiados ou ' +
      'reutilizados sem autorização.') +

    h('9. Disponibilidade e responsabilidade') +
    p('Não garantimos que o serviço esteja sempre disponível, livre de erros ou que os resultados sejam ' +
      'exatos. Na medida máxima permitida por lei, não respondemos por danos indiretos, perda de dados, ' +
      'perda de lucros, nem por decisões tomadas com base na informação da aplicação, incluindo ' +
      'incumprimentos legais ou fiscais.') +
    p('Nada nestes termos exclui a responsabilidade que a lei não permite excluir, designadamente perante ' +
      'consumidores.') +

    h('10. Cessação') +
    p('Este acordo não tem prazo: dura enquanto tiveres conta. Podes deixar de usar a aplicação quando quiseres. Podemos encerrar ou suspender a tua conta em caso ' +
      'de violação destes termos, de exigência legal, ou de descontinuação do serviço — neste último caso, ' +
      'com aviso prévio razoável e tempo para exportares os teus dados.') +

    h('11. Alterações a estes termos') +
    p('Podemos alterar estes termos por uma destas razões:') +
    ul([
      'a lei, um tribunal ou uma autoridade obriga-nos a isso;',
      'a aplicação passa a ter uma funcionalidade nova, ou uma que já tinha muda ou acaba;',
      'é preciso para a segurança do serviço ou para travar abusos;',
      'muda uma empresa de que o serviço depende, ou as condições dela;',
      'é preciso corrigir um erro ou explicar melhor o que já dizíamos.',
    ]) +
    p('<b>Avisamos-te pelo menos 30 dias antes</b>, na aplicação e, se tiveres o email confirmado, também por email. O ' +
      'aviso diz o que muda e o dia em que a versão nova passa a valer para ti. Os 30 dias contam do primeiro aviso que te ' +
      'fizermos, e até esse dia vale a versão anterior. Se só abrires a aplicação depois desse dia, mostramos-te o aviso ' +
      'antes de a versão nova passar a valer para ti.') +
    p('<b>Se continuares a usar a aplicação a partir desse dia, passa a valer para ti a versão nova.</b> Usar é abrir a ' +
      'aplicação e servires-te dela. Ter só a conta criada não conta, nem abrir a aplicação só para guardar uma cópia dos ' +
      'teus dados e apagar a conta.') +
    p('Se não concordares, podes sair em qualquer altura, antes ou depois desse dia, sem custos: guarda uma cópia dos teus ' +
      'dados em <b>Definições → Importar e cópias</b> e apaga a conta em <b>Definições → Segurança</b>.') +
    p('Só vale logo, sem os 30 dias, o que a lei ou a segurança do serviço obrigarem a mudar já, e o que só te ' +
      'favorecer. Também aí te avisamos, com a razão.') +
    p('Há mudanças que só valem com um sim teu, pedido à parte: passares a pagar alguma coisa, as condições com que ' +
      'tratamos os dados de outras pessoas por ti (ponto 9 da Política de Privacidade) e tudo o que depende do teu ' +
      'consentimento. Continuar a usar a aplicação nunca conta como consentimento para usarmos os teus dados.') +
    p('No início destes termos está a data desta versão («Em vigor desde»). Vale desde esse dia para quem cria conta. Se ' +
      'já tinhas conta, vale para ti a partir do dia que o aviso disser, e até lá podes ler a versão anterior na ligação ' +
      'que pomos no início. Se o texto mudou depois sem ser uma versão nova, está lá também a «Última alteração», com o que mudou: só aparece quando explicamos melhor ' +
      'o que os termos já diziam, sem mudar os teus direitos nem os teus deveres.') +

    h('12. Lei aplicável e resolução de litígios') +
    p('Aplica-se a lei portuguesa. Em caso de litígio de consumo, podes recorrer a uma entidade de ' +
      'resolução alternativa de litígios de consumo, e também apresentar reclamação no <b>Livro de ' +
      'Reclamações eletrónico</b> em livroreclamacoes.pt.') +
    p('Sem prejuízo do foro que a lei atribua ao consumidor, é competente o foro da comarca do domicílio ' +
      'do prestador, ou seja, o tribunal da zona onde vive quem opera o serviço.');

  /* ------------------- POLÍTICA DE PRIVACIDADE ------------------- */

  // quanto dura a sessão (worker/src/auth.js:SESSION_TTL, renovarSessao e destroySession, KAN-590)
  var SESSAO = ' A sessão renova-se enquanto usas a app, e acaba depois de 30 dias sem a abrires (no máximo, 31) ou quando a ' +
    'terminas. Nos nossos servidores, o registo da sessão (o identificador da tua conta, quando entraste e quando se renovou) ' +
    'apaga-se, no máximo, 31 dias depois da última vez que se renovou. Quando terminas a sessão, fica durante 33 dias, no máximo, só um código que a distingue das outras, sem ligação à tua ' +
    'conta, para ela não voltar a servir (nas cópias de segurança, segue a regra do ponto 7). Se mudares a palavra-passe, terminares as sessões nos outros aparelhos ou apagares a ' +
    'conta, a sessão deixa logo de servir.';

  // os pedidos de ajuda, com a conversa e as capturas de ecrã (rotas/tickets.js, lib/anexos-pedidos.js, KAN-534 e KAN-533)
  var PEDIDOS = {
    dados: '<b>Pedidos de ajuda:</b> o que escreves no pedido e nas mensagens que juntas depois, as nossas respostas, a versão ' +
      'da app e o browser que usavas e, se as adicionares, até 3 capturas de ecrã em cada mensagem. Uma captura mostra o que ' +
      'estava no teu ecrã, que pode incluir nomes e montantes: podes recortá-la antes de a enviar. Antes de ' +
      'a guardarmos, tiramos-lhe a localização e os outros dados que a câmara lá deixa. Se pedires ajuda a partir ' +
      'de um erro, vai também o ecrã e a janela onde estavas e o aviso que apareceu, sem nomes nem números. Num pedido sobre ' +
      'os teus dados pessoais, guardamos também o direito que escolheste e a data-limite da resposta.',
    quem: 'escreveste, com as mensagens e as capturas de ecrã que juntaste, e os erros que a app nos comunicou;',
    prazo: 'Os pedidos de ajuda ficam, com as mensagens, as nossas respostas e as capturas de ecrã, enquanto a conta existir, e ' +
      'as capturas saem com eles quando apagas a conta. Uma captura que adicionaste e não chegaste a enviar apaga-se até 2 dias depois. ' +
      'Se nos pedires uma cópia dos teus dados, o ficheiro fica no teu pedido, só para ti, até ao fim do <b>7.º dia</b>: depois deixa de se ' +
      'poder descarregar e apaga-se até ao dia seguinte, ou logo que apagues a conta. As cópias de segurança não o levam.',
    direitos: 'Para tudo o resto, envia um pedido «Os meus dados» em <b>Definições → Ajuda e sugestões</b>, ou escreve para ' + EMAIL + '. ' +
      'Respondemos no prazo de um mês. Se o pedido for complexo, podemos precisar de mais dois meses: nesse caso dizemos-te porquê ' +
      'antes de o primeiro mês acabar.',
  };

  /* O que a política não dizia, ou dizia mal, sobre o que a app já fazia antes
     de 02/01/2027 (KAN-593): cada par tem a frase de agora e a que estava na
     versão anterior, para ela se poder dar tal como foi publicada (VERSOES).
     Cada frase tem de ser verdade sobre o código que está ao lado. */
  var ACERTOS = {
    // rotas/estado.js:handleState (o email de quem convida) e rotas/conexoes.js
    convite: ['Um convite por aceitar não dá acesso a nenhum imóvel: quem convida vê o teu nome, e quem é convidado vê o nome e o ' +
      'email de quem o convidou. Depois de aceite, veem os dois o email um do outro.', 'Um convite ainda não aceite não dá acesso a nada.'],
    // worker/src/auth.js:cookieDoAparelho (KAN-456)
    aparelho: ['<b>gi_aparelho</b> — guarda, durante 1 ano, que já entraste na tua conta neste aparelho, num código sem o teu nome nem o ' +
      'teu email. Serve para não ficares de fora quando alguém, noutro aparelho, tenta adivinhar a tua palavra-passe. É ' +
      'necessário para a segurança da conta.', ''],
    // worker/src/lib/acesso.js:purgarConta
    apagada: [' Ficam também, já sem o teu nome, as datas em que criaste a conta e confirmaste o email, e os serviços da aplicação que ' +
      'tinhas ligados.', ''],
    // web/cloud/rasto.js:rstAoErro
    erro: ['<b>que a página deu um erro</b>, nunca a mensagem dele;', ''],
    // o Cloudflare Web Analytics, que entra nas páginas pela Cloudflare (worker/src/index.js, a CSP)
    visitas: [' A Cloudflare conta as visitas às páginas, sem cookies e sem te identificar.', ''],
    // wrangler.toml ([observability]) e worker/src/lib/registos.js:registarErro (KAN-484)
    registos: ['Os registos técnicos do servidor ficam <b>7 dias</b> na Cloudflare. Dizem que parte do serviço falhou, quando e com que ' +
      'erro, e o endereço do pedido, que pode levar o identificador da tua conta, de um imóvel ou de um ficheiro, ou uma ligação ' +
      'tua, como a do calendário do telemóvel. Não escrevemos neles o teu nome, o teu email, o endereço IP nem os dados dos teus imóveis.', ''],
    // scripts/ticket.mjs, que é por onde ele lê os pedidos, e worker/src/lib/tapar.js (KAN-596)
    claude: ['Para tratar os pedidos de ajuda usamos o Claude, um assistente de inteligência artificial da Anthropic, que lê o texto do ' +
      'pedido sem o teu nome nem o teu email.', ''],
    // worker/src/lib/esvaziar-apagados.js (KAN-595)
    apagados: ['O que apagas na aplicação, como um imóvel, um contrato, um movimento, uma pessoa, um cargo ou um grupo, deixa logo de se ' +
      'ver. O conteúdo sai da base de dados ao fim de <b>30 dias</b>, e as cópias de segurança podem guardá-lo até 12 meses.', ''],
    // worker/src/lib/kanban.js:cartaoDoPedido (KAN-594)
    quadro: [' Se aceitámos um pedido teu, o texto dele fica no quadro de tarefas da equipa, sem o teu nome nem o teu email, mesmo ' +
      'depois de apagares a conta.', ''],
    // web/app/copias-anexos.js e worker/src/lib/copia-dos-dados.js (KAN-603)
    copia: ['guardas num ficheiro os imóveis, os contratos, as pessoas, os movimentos, as definições e, se quiseres, as fotografias e ' +
      'os documentos (a cópia que nos pedires traz também os teus pedidos de ajuda e o registo do que fizeste na aplicação);',
    'guardas num ficheiro os imóveis, os contratos, as pessoas, os movimentos e as definições, e as fotos e os ' +
      'documentos que adicionaste descarregam-se um a um, no «Descarregar» de cada um;'],
    // worker/src/lib/medidas.js, desligado enquanto o wrangler.toml não tiver o MEDIDAS
    contagens: ['Podemos guardar só contagens,', 'Guardamos só contagens,'],
  };

  /* O registo das ações (a audit_log, KAN-542), ponto a ponto: o que leva, para
     quê, quem o vê, quanto tempo fica e a oposição. À parte porque são também o
     que se tira para dar a versão de 01/01/2027 (VERSOES). Cada frase tem de ser
     verdade sobre worker/src/lib/auditoria.js (podarRegisto e tirarNomeDoRegisto). */
  var REGISTO = {
    dados: '<b>Registo das ações:</b> quem fez o quê na aplicação, e quando. Leva o nome e o identificador da conta de quem ' +
      'fez, a ação, e a conta, o imóvel, o grupo ou o pedido de ajuda em que foi feita. Entram as quotas, as saídas de ' +
      'imóveis, as ligações, as partilhas, os grupos, os cargos e as transferências, e o que a nossa equipa faz nas contas e nos ' +
      'pedidos de ajuda. Algumas ações levam também um pormenor: as quotas propostas, o nome do grupo ou do cargo, o ' +
      'email da conta, o que a equipa procurou, o motivo que escreveu ou o começo da resposta que deu.',
    fim: '<b>Guardar o registo das ações</b> (ponto 3), para a segurança do serviço e para podermos provar quem fez o quê — o ' +
      'nosso interesse legítimo (artigo 6.º, n.º 1, alínea f), do RGPD). Serve também para te mostrar as atualizações do ' +
      'sino e para decidir quem vê o teu perfil (ponto 5) — execução do contrato.',
    quem: 'o registo das ações (ponto 3), que só quem gere o serviço consulta; ',
    sino: 'Algumas vêm do registo das ações, que fica guardado mais tempo, como diz a seguir.',
    prazo: 'O registo das ações fica <b>2 anos</b>: cada linha apaga-se quando passam 2 anos da ação. Os pedidos da equipa ' +
      'para ver a tua conta e a lista de quem a viu têm um prazo mais curto, que está mais abaixo. Nas cópias de segurança, o ' +
      'registo segue a regra geral acima.',
    apagar: 'Quando apagas a conta, saem logo do registo das ações o teu nome, o teu email e os textos que te podiam ' +
      'identificar: os nomes dos grupos e dos cargos que escreveste, os motivos e as respostas da equipa, e o que ela ' +
      'procurou pelo teu nome ou email. Fica o que foi feito e quando, com o identificador da conta, até passarem os 2 anos.',
    depois: 'Depois dos 2 anos guardamos duas coisas de que a aplicação precisa. Uma é quando cada pessoa propôs ou aprovou ' +
      'as quotas de um imóvel, ou saiu dele, pela última vez, para decidir quem vê o teu perfil: fica enquanto existirem a ' +
      'conta e o imóvel. A outra é a nota de que foi a nossa equipa a mudar o email de uma conta que ainda não o tinha ' +
      'confirmado: fica enquanto a conta existir.',
    oposicao: 'o registo das ações, ',
  };

  var PRIVACIDADE =
    p(topo('privacidade', ALTERADA, O_QUE_MUDOU) +
      'Esta política explica que dados pessoais tratamos, porquê, ' +
      'durante quanto tempo e que direitos tens.') +

    h('1. Responsável pelo tratamento') +
    p(ident() + '. Contacto para assuntos de dados pessoais: <b>' + EMAIL + '</b>.') +

    h('2. Dois papéis diferentes — é importante') +
    p('Nesta aplicação há dois tipos de dados pessoais, com regimes distintos:') +
    ul([
      '<b>Os teus dados de utilizador.</b> Aqui somos nós o responsável pelo tratamento: decidimos ' +
      'porquê e como são tratados, e é isso que o resto desta política descreve.',
      '<b>Os dados de terceiros que tu introduzes</b> — inquilinos, fiadores, comproprietários. Aqui ' +
      '<b>o responsável és tu</b> e nós somos apenas subcontratante: limitamo-nos a alojá-los e a ' +
      'mostrá-los a quem tu autorizares. As condições dessa subcontratação estão no ponto 9.',
    ]) +

    h('3. Que dados tratamos') +
    ul([
      '<b>Conta:</b> email, nome, palavra-passe (guardada apenas como resumo criptográfico, um código ' +
      'que não deixa ler a palavra-passe, e nunca em texto) e, se entrares com o Google, o identificador da tua conta Google, o email e o nome que a Google nos ' +
      'devolve.',
      '<b>Perfil:</b> os dados que optares por preencher — telemóvel, NIF, cartão de cidadão e validade, ' +
      'data de nascimento, estado civil, nacionalidade e morada fiscal. Servem para te identificar como ' +
      'senhorio nos contratos que a app gera.',
      '<b>Foto de perfil</b>, se a tiveres: a que adicionares em «O meu perfil» ou, se entrares com o Google e não ' +
      'tiveres escolhido outra, a da tua conta Google. Guardamos uma imagem pequena. A que adicionas é cortada e ' +
      'reduzida no teu aparelho antes de subir, o que remove a localização e os outros dados que a câmara lá deixa.',
      '<b>Dados da tua atividade:</b> imóveis, contratos, movimentos, créditos, documentos e notas.',
      '<b>Dados técnicos:</b> endereço IP e registos de acesso, usados para segurança e para travar abusos, e, nas ' +
      'calculadoras usadas por assistentes, os valores que a calculadora precisa, usados só para a conta e não ' +
      'guardados (ponto 13).',
      '<b>Rasto de utilização</b>, só se aceitares: onde tocas e o que abres na app e em rendorium.com, ' +
      'debaixo de um identificador sem nome. Nunca o que escreves. Está explicado no ponto 12.',
      PEDIDOS.dados,
      '<b>Autorização à equipa para ver a tua conta</b>, só quando a equipa a pede num pedido de ajuda teu: o ' +
      'pedido de ajuda, quem da equipa pediu a autorização, quando e com que motivo, se autorizaste ou recusaste e quando, até quando vale, quando acabou e ' +
      'porquê e, cada vez que alguém da equipa vê a tua conta, o nome dessa pessoa, a hora a que entrou e a hora ' +
      'a que saiu e o motivo que a equipa registou.',
      '<b>Notificações no telemóvel</b>, só se usares a app para Android e disseres que as queres: o identificador que o ' +
      'serviço de notificações da Google (Firebase Cloud Messaging) dá à app nesse telemóvel, ligado à tua conta e ' +
      'à sessão em que a app o registou, quando o registou e, se for o caso, quando um aviso não chegou.',
      '<b>Atualizações do sino:</b> quem mudou ou apagou o quê nos imóveis e nos grupos que partilhas, e quando, sem os ' +
      'valores, e os avisos sobre a tua conta, também quando não queres as notificações no telemóvel.',
      REGISTO.dados,
      '<b>Emails de novidades:</b> se os queres receber ou não, quando o escolheste, que versão da app foi no último e ' +
      'quando, e o código da tua ligação «Deixar de receber».',
      '<b>Versões destes documentos:</b> que versão aceitaste e quando, quando te avisámos de uma versão nova, na app ' +
      'ou por email, e quando usaste a aplicação pela primeira vez depois de ela passar a valer.',
    ]) +
    p('Para criar a conta precisamos do teu email e de uma palavra-passe, ou da entrada com a conta Google: sem ' +
      'eles não a podemos criar. Nenhuma lei te obriga a dá-los. O nome, o perfil e o resto são opcionais e ' +
      'servem só para o que a app faz com eles (por exemplo, os contratos em PDF).') +

    h('4. Para quê e com que fundamento') +
    ul([
      '<b>Prestar o serviço</b> (criar a conta, guardar e sincronizar os teus dados, partilhar casas com ' +
      'quem indicares) — execução do contrato entre nós.',
      '<b>Mostrar a tua foto de perfil</b> a ti e a quem tem uma partilha aceite contigo (ponto 5), para saberem quem é ' +
      'quem. A que adicionas: execução do contrato, a teu pedido. A da tua conta Google, que entra sozinha: o ' +
      'interesse legítimo de quem partilha casas se reconhecer (artigo 6.º, n.º 1, alínea f), do ' +
      'Regulamento Geral sobre a Proteção de Dados, o RGPD). Não a usamos para mais nada, nem para reconhecimento facial. ' +
      'Podes trocá-la ou removê-la quando quiseres em <b>O meu perfil</b>, e a da Google não volta depois de a removeres.',
      '<b>Ler a FINE ou o contrato de um crédito</b> (a FINE é a Ficha de Informação Normalizada Europeia, que o ' +
      'banco te dá com a proposta de crédito), só quando o pedes no formulário da hipoteca: o PDF ' +
      'é passado a texto e lido por um modelo de inteligência artificial do Workers AI, da Cloudflare, ' +
      'para propor os valores da hipoteca, que confirmas antes de guardar. Nem o texto nem a resposta ficam ' +
      'guardados; o PDF fica só como anexo da hipoteca, como qualquer documento teu — execução do contrato, ' +
      'a teu pedido.',
      '<b>Segurança e prevenção de abusos</b> (limites de tentativas, registos de acesso) — interesse ' +
      'legítimo em manter o serviço a funcionar e protegido.',
      '<b>Cumprir obrigações legais</b> — quando alguma norma nos obrigar a conservar ou fornecer informação.',
      '<b>Comunicações sobre o serviço</b> (confirmação de email, avisos de segurança, as ' +
      'alterações aos termos e a esta política e os avisos dos movimentos planeados em atraso dos imóveis que ' +
      'geres; só estes últimos podes desligar, nas Definições) — execução do contrato. Publicidade, se a houver, só com o teu consentimento.',
      '<b>Contar-te por email as novidades da aplicação</b> (o que mudou em cada versão), se tiveres o email confirmado — ' +
      'o nosso interesse legítimo em que saibas o que a aplicação que usas passou a fazer (artigo 6.º, n.º 1, alínea f), ' +
      'do RGPD). Não levam publicidade nem medimos se os abres. Podes deixar de os receber quando quiseres, sem dizeres ' +
      'porquê, na ligação de cada email ou nas <b>Definições</b>.',
      '<b>Mostrar-te no sino o que mudou</b> nos imóveis e nos grupos que partilhas e os avisos sobre a tua conta — ' +
      'execução do contrato.',
      REGISTO.fim,
      '<b>Guardar que versão destes documentos vale para ti</b> e como te avisámos dela — o nosso interesse legítimo em ' +
      'poder provar o que ficou acordado entre nós (artigo 6.º, n.º 1, alínea f), do RGPD).',
      '<b>Mandar-te notificações para o telemóvel</b> na app para Android, só se disseres que as queres: o pedido da ' +
      'equipa para ver a tua conta num pedido de ajuda teu e outros avisos sobre a tua conta. Cada aviso leva só um ' +
      'título, uma frase curta e a ligação para a app, nunca dados dos teus imóveis, contratos ou inquilinos — ' +
      'execução do contrato, a teu pedido. Desligas quando quiseres em Definições → Comunicações, na app, ou nas ' +
      'definições de notificações do Android: a ' +
      'app deixa então de registar esse telemóvel e apaga o identificador. Também deixam de chegar a esse telemóvel ' +
      'quando terminas a sessão nele. Por estas notificações, só te mandamos novidades ou promoções com o teu ' +
      'consentimento, pedido à parte.',
      '<b>Perceber o que é difícil de usar e melhorar a app e a página</b> (o rasto de utilização do ' +
      'ponto 12) — o teu consentimento, que podes retirar quando quiseres.',
      '<b>Ver a tua conta para te ajudar com o que nos pediste</b>, só quando a equipa pede para a ver num pedido de ' +
      'ajuda teu e tu autorizas nesse pedido, em <b>Definições → Ajuda e sugestões</b> (recebes o pedido da equipa na app e por ' +
      'email), e só enquanto a autorização vale: até o pedido de ajuda ficar concluído ou até 7 dias depois de ' +
      'autorizares, o que vier primeiro — o teu consentimento (artigo 6.º, ' +
      'n.º 1, alínea a), do Regulamento Geral sobre a Proteção de Dados, o Regulamento (UE) 2016/679), que podes ' +
      'retirar a qualquer momento ao remover a autorização, sem afetar o que foi feito antes. Se não autorizares, ' +
      'respondemos na mesma ao teu pedido, com o que nos contares. A equipa vê só o que tu já vês na app. Quanto ' +
      'aos dados de terceiros que introduziste (ponto 9), a autorização é também a tua instrução para os vermos, ' +
      'só para te ajudar. Se o que vês incluir dados que outra pessoa partilhou contigo (um imóvel em ' +
      'compropriedade, por exemplo), vemo-los com as mesmas regras e só para responder ao teu pedido, com base no ' +
      'interesse legítimo de te ajudar (artigo 6.º, n.º 1, alínea f), do mesmo Regulamento).',
      '<b>Guardar o registo dos pedidos da equipa para ver a tua conta, das tuas respostas e de quem a viu</b> ' +
      'durante um ano depois de cada pedido acabar (ponto 7), para poderes ver quem a viu e para podermos provar, se for preciso, que só entrámos com a ' +
      'tua autorização — o nosso interesse legítimo e o teu (artigo 6.º, n.º 1, alínea f), do Regulamento Geral ' +
      'sobre a Proteção de Dados) e o dever de demonstrar o consentimento (artigo 7.º, n.º 1, do mesmo Regulamento).',
    ]) +
    p('Não fazemos decisões automatizadas com efeitos jurídicos sobre ti. O rasto de utilização (ponto 12) ' +
      'não é usado para decisões automáticas nem para te avaliar: serve só para perceber onde a interface ' +
      'confunde.') +

    h('5. Quem tem acesso') +
    p('Não vendemos dados pessoais nem os cedemos para fins publicitários. Recorremos aos seguintes ' +
      'subcontratantes:') +
    ul([
      '<b>Cloudflare, Inc.</b> — alojamento da aplicação, base de dados e sessões, e a leitura da FINE ou ' +
      'do contrato de um crédito (Workers AI), quando a pedes.' + ACERTOS.visitas[0],
      '<b>Google LLC</b> (Estados Unidos) — a entrega das notificações no telemóvel na app para Android (Firebase Cloud ' +
      'Messaging), só se as quiseres: recebe o identificador do telemóvel, o endereço IP dele e cada aviso, com o ' +
      'título, a frase e a ligação. Nunca recebe os dados dos teus imóveis, contratos ou inquilinos, por isso não ' +
      'trata dados de terceiros que introduzas (ponto 9).',
      '<b>Resend, Inc.</b> — envio dos emails do serviço (confirmações, avisos, novidades da aplicação e respostas do suporte).',
    ]) +
    p('Fora desta lista fica a <b>Google Ireland Ltd.</b>, como responsável pelo tratamento que faz: apenas se ' +
      'optares por entrar com a conta Google. Só quando tocas em «Continuar com o Google» é que a página fala com a ' +
      'Google, que trata essa entrada segundo a política de privacidade dela e nos devolve o identificador da tua ' +
      'conta Google, o teu email e o teu nome. Se a tua conta Google tiver foto, devolve-nos também o endereço dela, e é ' +
      'o nosso servidor que a vai buscar e guarda uma cópia, a cada entrada: nem o teu aparelho nem o de quem a vê ' +
      'pedem essa foto à Google.') +
    p('Os outros utilizadores só veem o que <b>tu</b> decidires partilhar: quem é comproprietário de um ' +
      'imóvel teu vê os dados desse imóvel e o teu perfil. Num imóvel que outra pessoa partilhou contigo, ' +
      'ela vê o teu nome, e o teu perfil só depois de o aceitares: confirmar uma divisão das quotas, entrar ' +
      'por um pedido ou por um grupo, ou aceitar uma transferência. Colaboradores veem só o que o cargo permite. ' +
      ACERTOS.convite[0] + ' Quem partilha contigo um imóvel ou um grupo vê também, no ' +
      'sino, o que mudaste nele, conforme o acesso que tem.') +
    p('A tua <b>foto de perfil</b> só a vê quem tem uma partilha aceite contigo: quem tem contigo uma ligação que os ' +
      'dois aceitaram, os membros dos grupos partilhados em que estás e, nas colaborações, quem te deu o cargo ou quem ' +
      'o recebeu de ti. Com um convite, um pedido ou uma ligação por aceitar, a foto não aparece. Quando a partilha acaba, a foto deixa de aparecer a essa ' +
      'pessoa. E não aparece a ninguém antes de aceitares a versão destes documentos que fala dela (26/12/2026). A ' +
      'nossa equipa não a vê quando a autorizas a ver a tua conta.') +
    p('Sem a tua autorização, a nossa equipa vê só o que precisa para gerir a tua conta e responder aos teus ' +
      'pedidos: o nome, o email, quando criaste a conta, se aceitaste os termos e como entras; os pedidos que nos ' +
      PEDIDOS.quem + ' as ligações a outras pessoas (o nome e o email delas) e as ' +
      'propostas de quotas por responder; quantos imóveis e registos tens, quando mexeste neles pela última vez e ' +
      'a versão da app que usas; os serviços que tens ligados; ' + REGISTO.quem + 'e os limites de tentativas que atingiste. O que ' +
      'tens dentro da app — os imóveis, os contratos, os movimentos, os documentos e o teu perfil — só o vê se a ' +
      'autorizares num pedido teu (ponto 4), e só enquanto a autorização vale. Entram apenas pessoas da equipa de suporte ou que ' +
      'gerem o serviço, vinculadas a sigilo, e só para ler: não podem mudar nem apagar nada, nem ver a tua ' +
      'palavra-passe, que nunca guardamos em texto. Cada entrada fica registada, com o nome de quem entrou e a ' +
      'hora, numa lista que vês na Ajuda. Quando removes a autorização, quando o teu pedido de ajuda fica ' +
      'concluído ou quando passam os 7 dias, quem estiver a ver a tua conta perde logo o acesso. Fora disto, só acedemos diretamente à base de dados quando é preciso para manter o serviço a ' +
      'funcionar e seguro, ou por obrigação legal.') +
    p(ACERTOS.claude[0]) +
    p('Se criares a ligação do calendário do telemóvel (Definições), quem tiver essa ligação vê o que ' +
      'escolheres que ela leve: as tuas tarefas por cumprir com dia (o nome da tarefa, o do imóvel ou do ' +
      'contrato, o dia e a hora), as visitas marcadas (o imóvel, o dia e a hora) e os movimentos planeados ' +
      '(o que são, como uma renda ou o IMI, e o imóvel, no dia em que vencem). Nunca as notas, os valores ' +
      'nem os nomes dos inquilinos ou de quem visita. ' +
      'É o calendário que escolheres (por exemplo, o Google Calendar) que a lê, de tempos a tempos. ' +
      'Guardamos só um resumo criptográfico da ligação, e podes trocá-la ou removê-la a qualquer momento: a ' +
      'antiga deixa logo de funcionar.') +

    h('6. Transferências fora da União Europeia') +
    p('Alguns destes prestadores podem tratar dados fora do Espaço Económico Europeu. Nesses casos, a ' +
      'transferência assenta em decisões de adequação da Comissão Europeia (reconhecem que um país protege os dados a ' +
      'um nível equivalente ao da União) ou em Cláusulas Contratuais-Tipo (um contrato com o texto aprovado pela ' +
      'Comissão, em que o prestador se obriga a proteger os dados dessa forma), com as garantias adicionais aplicáveis.') +
    p('A Google LLC, que entrega as notificações no telemóvel, está nos Estados Unidos e aderiu ao Quadro de Privacidade ' +
      'de Dados UE-EUA (Data Privacy Framework), reconhecido pela decisão de adequação da Comissão Europeia de 10 ' +
      'de julho de 2023. Na falta dele, valem as Cláusulas Contratuais-Tipo dos termos de tratamento de dados do ' +
      'Firebase.') +

    h('7. Durante quanto tempo') +
    ul([
      'Os dados da conta e da tua atividade são conservados enquanto a conta existir.',
      ACERTOS.apagados[0],
      PEDIDOS.prazo,
      'Ao apagares a conta, os dados são eliminados de imediato, com os pedidos de ajuda que nos escreveste e as ' +
      'nossas respostas, e a tua identidade sai da conta, que fica pseudonimizada: o nome passa a «Conta apagada» e o ' +
      'email e a palavra-passe são apagados, para as referências nos dados de outros utilizadores continuarem ' +
      'legíveis.' + ACERTOS.apagada[0] + ACERTOS.quadro[0] + ' Os erros técnicos que a app nos comunicou ficam, já sem ligação à tua ' +
      'conta, porque podem ter acontecido também a outras pessoas.',
      'As cópias de segurança da base de dados guardam o que lá estava no dia em que foram feitas: as diárias ' +
      'ficam <b>14 dias</b> e a do dia 1 de cada mês fica <b>12 meses</b>. Depois de apagares a conta, os teus dados ' +
      'podem por isso continuar nessas cópias até 12 meses, e saem quando sai a última cópia que os tem. As cópias ' +
      'não se usam no dia a dia: servem só para repor a base de dados depois de uma falha, e uma reposição pode ' +
      'trazer de volta os dados das contas apagadas depois de essa cópia ser feita.',
      'Os registos de segurança, como o endereço IP ou a conta de quem atinge um limite de tentativas, apagam-se ' +
      '<b>90 dias</b> depois da última tentativa ou da última vez que a equipa tratou o registo. Os contadores das ' +
      'tentativas apagam-se até uma hora depois de acabar ' +
      'a janela de cada limite.',
      ACERTOS.registos[0],
      'A foto de perfil apaga-se logo que a trocas, que a removes ou que apagas a conta. As cópias de segurança não ' +
      'levam a imagem.',
      'As atualizações do sino mostram-se durante <b>90 dias</b>. Quando apagas a conta, as tuas deixam de se ver, e nas ' +
      'dos outros o teu nome passa a «Conta apagada». ' + REGISTO.sino,
      REGISTO.prazo,
      REGISTO.apagar,
      REGISTO.depois,
      'A escolha sobre os emails de novidades e o registo da última versão destes documentos que aceitaste, de que te ' +
      'avisámos e que passou a valer pelo uso ficam enquanto a conta existir, e saem com ela.',
      'O rasto de utilização apaga-se ao fim de <b>90 dias</b>, logo que o recusares e logo que apagares a ' +
      'conta. As cópias de segurança não o levam.',
      'Os pedidos da equipa para ver a tua conta, a tua resposta e a lista de quem a viu ficam <b>um ano</b> ' +
      'depois de cada pedido acabar (por passarem os 7 dias, por recusares ou removeres a autorização, ou por o ' +
      'teu pedido de ajuda ficar concluído) e depois apagam-se, para poderes ver quem a viu e ' +
      'para podermos provar que só entrámos com a tua autorização. Saem logo que apagares a conta; nas cópias de ' +
      'segurança, seguem a regra geral acima.',
      'O identificador do telemóvel para os avisos fica enquanto os quiseres e tiveres sessão iniciada na app nesse ' +
      'telemóvel. Apaga-se dos nossos registos, e deixam logo de chegar avisos, quando os desligas, quando terminas ' +
      'a sessão, quando ela acaba (depois de 30 dias sem abrires a app), quando terminas as sessões nos outros aparelhos ou mudas a ' +
      'palavra-passe, quando a Google nos diz que já não vale (por exemplo, porque desinstalaste a app) e quando ' +
      'apagas a conta. Quando os desligas ou terminas a sessão, a app pede também à Google que o apague. Se não o ' +
      'puder pedir (por exemplo, porque desinstalaste a app), a Google apaga-o ao fim de 270 dias sem uso. Em ' +
      'qualquer dos casos, a Google remove-o dos sistemas dela, cópias incluídas, até 180 dias depois. Um aviso que ' +
      'não consiga entregar fica na Google no máximo um dia.',
    ]) +

    h('8. Os teus direitos') +
    p('Podes pedir <b>acesso</b> aos teus dados, <b>retificação</b>, <b>apagamento</b>, <b>limitação</b> ' +
      'do tratamento, <b>portabilidade</b> e <b>oposição</b>, e retirar consentimentos a qualquer momento. ' +
      'Na prática, a aplicação já te dá dois destes diretamente: em <b>Definições → Importar e cópias</b> ' +
      ACERTOS.copia[0] + ' e apagas a conta em ' +
      '<b>Definições → Segurança</b>. A foto de perfil não vai nesse ficheiro: está em <b>O meu perfil</b>, onde a ' +
      'trocas ou removes. A autorização ' +
      'à equipa para ver a tua conta está no pedido em que a deste, em <b>Definições → Ajuda e sugestões</b>, onde a removes ' +
      'quando quiseres, e quem a viu está na mesma página.') +
    p(PEDIDOS.direitos) +
    p('<b>Não queres os emails de novidades?</b> Podes opor-te a qualquer momento, sem custos e sem dizeres porquê. Toca ' +
      'em «Deixar de receber» em qualquer um desses emails e confirma na página que se abre, desliga-os nas ' +
      '<b>Definições</b> ou escreve para ' + EMAIL + '. ' +
      'Deixamos logo de os mandar. Os avisos sobre a tua conta, a segurança e estes documentos continuam a chegar.') +
    p('<b>Direito de oposição.</b> Podes opor-te a qualquer momento, por motivos relacionados com a tua situação ' +
      'particular, ao resto do que fazemos com base no interesse legítimo (ponto 4): a segurança e a prevenção de abusos, a ' +
      'vista dos dados que outra pessoa partilhou contigo quando respondemos a um pedido teu, ' + REGISTO.oposicao + 'o registo de quem ' +
      'viu a tua conta e o das versões destes documentos. À foto da tua conta Google opões-te ao removê-la em <b>O meu perfil</b>, sem dizeres porquê. ' +
      'Para o resto, escreve para ' + EMAIL + ', e deixamos de o fazer, a não ser que haja razões imperiosas e ' +
      'legítimas que prevaleçam sobre os teus interesses, direitos e liberdades, ou que seja preciso para ' +
      'declarar, exercer ou defender um direito num processo judicial.') +
    p('Para os restantes, escreve para ' + EMAIL + '. Se entenderes que os teus dados não estão a ser ' +
      'tratados corretamente, podes reclamar junto da <b>Comissão Nacional de Proteção de Dados</b> ' +
      '(cnpd.pt).') +

    h('9. Condições de subcontratação (artigo 28.º do RGPD)') +
    p('Quando introduzes dados de terceiros — o NIF de um inquilino, por exemplo — <b>és tu o responsável ' +
      'pelo tratamento</b> e nós somos subcontratante. Ao aceitares estes documentos, ficam acordadas as ' +
      'seguintes condições, que valem como contrato escrito entre nós:') +
    ul([
      '<b>Objeto e duração:</b> alojamento e processamento desses dados para te prestar o serviço, ' +
      'enquanto a tua conta existir.',
      '<b>Instruções:</b> tratamos os dados apenas segundo as tuas instruções, dadas através da utilização ' +
      'da aplicação (incluindo a autorização para a equipa ver a tua conta, pontos 4 e 5), e nunca para ' +
      'finalidades próprias.',
      '<b>Confidencialidade:</b> quem tem acesso está vinculado a sigilo.',
      '<b>Segurança:</b> aplicamos as medidas descritas no ponto 10.',
      '<b>Subcontratantes ulteriores</b> (as empresas a que nós recorremos para prestar o serviço): os listados no ponto 5, com autorização geral; qualquer alteração ' +
      'é comunicada com antecedência e podes opor-te, cessando o contrato.',
      '<b>Apoio:</b> ajudamos-te, na medida do razoável, a responder a pedidos de titulares e a cumprir as ' +
      'tuas obrigações de segurança e de notificação.',
      '<b>Violações de dados:</b> avisamos-te sem demora injustificada depois de termos conhecimento.',
      '<b>Fim do contrato:</b> ao apagares a conta, os dados são eliminados, salvo obrigação legal de ' +
      'conservação.',
      '<b>Auditoria:</b> disponibilizamos a informação necessária para demonstrar o cumprimento destas ' +
      'obrigações.',
    ]) +
    p('Recorda que, como responsável, cabe-te a ti ter fundamento legítimo para guardar esses dados, ' +
      'informar as pessoas em causa e recolher apenas o que for necessário.') +

    h('10. Segurança') +
    p('As palavras-passe são guardadas apenas como resumo criptográfico, que não as deixa ler e que é diferente em cada ' +
      'conta mesmo quando a palavra-passe é igual, a ligação é encriptada, ' +
      'as sessões podem ser revogadas em todos os aparelhos e o acesso aos dados é verificado a cada ' +
      'pedido. Ainda assim, nenhum sistema é infalível: usa uma palavra-passe única e forte, e mantém ' +
      'cópias dos teus registos.') +

    h('11. Cookies e armazenamento local') +
    ul([
      '<b>Cookie de sessão</b> — estritamente necessário para te manter com sessão iniciada. Não precisa ' +
      'de consentimento.' + SESSAO,
      ACERTOS.aparelho[0],
      '<b>Armazenamento local do navegador</b> — guarda os teus dados para a app funcionar offline, mais ' +
      'preferências como o tema e a página onde estavas. Fica no teu aparelho.',
      '<b>Na app para Android</b>, só se quiseres as notificações no telemóvel: o identificador dos avisos (ponto 3) ' +
      'fica guardado no telemóvel, pela app e pelo serviço de notificações da Google. É necessário para os avisos ' +
      'que pediste chegarem, e a app só o pede à Google depois do teu sim.',
      '<b>Google</b> — se tocares em «Continuar com o Google», esse serviço define cookies próprios, sujeitos à ' +
      'política de privacidade do Google. Antes desse toque, a página não fala com a Google.',
      '<b>rd_escolha</b> — guarda a tua resposta sobre o rasto de utilização (aceitar ou recusar) e quando a ' +
      'deste, durante 180 dias, para não voltarmos a perguntar. É necessário para respeitar essa resposta.',
      '<b>rd_vis</b> — só existe se aceitares: o identificador aleatório deste aparelho para o rasto de ' +
      'utilização (ponto 12), durante 180 dias. Recusar apaga-o.',
    ]) +
    p('O rd_escolha e o rd_vis valem em rendorium.com e em app.rendorium.com, para a resposta ser uma só. ' +
      'Não usamos cookies de publicidade, e o rd_vis é o único que mede a utilização, só com o teu ' +
      'consentimento.') +

    '<h3 class="lg-h" id="rasto-de-utilizacao">12. Rasto de utilização, só com o teu consentimento</h3>' +
    p('Se aceitares, na faixa de rendorium.com ou na pergunta da app, registamos como usas a app e a ' +
      'página, para percebermos o que é difícil de usar e o melhorarmos. Sem o teu sim não se regista ' +
      'nada, e a página nem carrega o código que o faz.') +
    p('O que fica registado:') +
    ul([
      '<b>onde tocas:</b> a posição na janela e o elemento em que tocaste (um botão, uma ligação), nunca o ' +
      'texto da página;',
      '<b>o que abres:</b> os ecrãs, as janelas e as páginas que abres e fechas, e as partes de ' +
      'rendorium.com que chegas a ver;',
      '<b>quando guardas</b>, e quando um campo dá erro ao guardar (qual o campo, nunca o valor);',
      ACERTOS.erro[0],
      '<b>quantos registos adicionas, editas ou removes</b>, e de que tipo (um imóvel, três movimentos), ' +
      'nunca o conteúdo deles;',
      '<b>o tamanho da janela</b> do aparelho.',
    ]) +
    p('<b>Nunca</b> registamos o que escreves, os valores dos campos nem os dados da tua conta e dos teus ' +
      'imóveis.') +
    p('<b>Com que identificador:</b> um código sem nome (por exemplo P-7K2QXM), sorteado ao acaso e não ' +
      'criado a partir da tua conta nem do teu email. Não é anónimo: se tiveres conta, o código fica ligado a ela, e ' +
      'o que se registou antes de entrares, no mesmo aparelho, junta-se-lhe.') +
    p('<b>Fundamento:</b> o teu consentimento (artigo 6.º, n.º 1, alínea a) do RGPD), que podes retirar a ' +
      'qualquer momento, sem afetar o que foi feito antes.') +
    p('<b>Quem vê:</b> só a equipa do Rendorium, no back office. Quem administra o serviço vê o rasto de ' +
      'todos e pode chegar à conta a que pertence; quem dá suporte só vê o de quem lhe abriu um pedido de ' +
      'ajuda. Não o partilhamos com mais ninguém nem o usamos para publicidade.') +
    p('<b>Durante quanto tempo:</b> cada registo apaga-se ao fim de <b>90 dias</b>. Apagar a conta apaga ' +
      'o rasto dela. As cópias de segurança diárias não levam o rasto.') +
    p('<b>Como mudar de ideias:</b> em rendorium.com, no fundo da página; na app, nas <b>Definições</b>. ' +
      'Vale a resposta mais recente: a que deres num sítio passa para o outro quando abrires a app nesse ' +
      'aparelho, para a conta e para o aparelho. Recusar depois de aceitar deixa de registar e <b>apaga ' +
      'logo</b> o que já se registou deste aparelho e, se tiveres sessão iniciada, da tua conta, com o ' +
      'identificador do aparelho.') +

    '<h3 class="lg-h" id="assistentes">13. As calculadoras nos assistentes (ChatGPT, Claude e outros)</h3>' +
    p('As calculadoras dos guias também se podem usar dentro de assistentes de inteligência artificial, pelo ' +
      'endereço https://rendorium.com/mcp (explicado em <a href="https://rendorium.com/assistentes">' +
      'rendorium.com/assistentes</a>). ' +
      'Quando um assistente usa uma calculadora, o pedido chega-nos dos servidores de quem gere o assistente ' +
      '(por exemplo a OpenAI ou a Anthropic), com os valores que a calculadora precisa (por exemplo, a renda ' +
      'atual) e o nome do assistente. Não recebemos a conversa nem quem és, e não precisas de conta.') +
    p('Não guardamos esses valores. ' + ACERTOS.contagens[0] + ' sem os valores nem o endereço IP: quantas vezes cada ' +
      'calculadora foi usada, por que assistente e se a conta deu certo. O endereço IP serve, no momento, para ' +
      'travar abusos (ponto 4) e não fica guardado por nós.') +
    p('O que escreves no assistente é tratado por quem o gere, segundo a política de privacidade dele.') +

    h('14. Menores') +
    p('O serviço destina-se a maiores de 18 anos. Não recolhemos conscientemente dados de menores; se ' +
      'soubermos que o fizemos, apagamo-los.') +

    h('15. Alterações') +
    p('No início desta política está a data desta versão («Em vigor desde»). Vale desde esse dia para quem cria conta. Se ' +
      'já tinhas conta, vale para ti a partir do dia que o aviso disser, e até lá podes ler a versão anterior na ligação ' +
      'que pomos no início. Se o texto mudou depois sem ser uma versão nova, está lá também a «Última alteração». «Em ' +
      'vigor desde» muda quando a política muda de forma ' +
      'significativa (o que tratamos, para quê, com que fundamento, durante quanto tempo, a quem os comunicamos ou ' +
      'para onde os transferimos, quem é o responsável e como exerces os teus direitos). Avisamos-te dessas mudanças ' +
      '<b>pelo menos 30 dias antes</b>, na aplicação e, se tiveres o email confirmado, por email, com o que muda e o dia ' +
      'em que passa a valer. Só vale logo o que a lei ou a segurança do serviço obrigarem a mudar já, e o que só te ' +
      'favorecer. Também aí te avisamos, com a razão. Se não concordares, podes guardar uma cópia dos teus dados e apagar ' +
      'a conta (ponto 8).') +
    p('Nunca passamos a usar os teus dados para um fim novo sem te avisarmos antes. Se esse fim precisar do teu ' +
      'consentimento, pedimos-to à parte, e continuar a usar a aplicação não conta como um sim. As condições do ponto 9 ' +
      'só mudam com o teu acordo expresso. A lista de empresas do ponto 5 pode mudar com aviso prévio, e podes opor-te, ' +
      'como diz o ponto 9.') +
    p('A «Última alteração» aparece ' +
      'quando o texto muda sem mudar nada disso, por exemplo para explicar melhor o que já fazemos, e vem com a ' +
      'data e o que mudou.');

  /* ---------------------- AS VERSÕES DE ANTES ---------------------- */

  /* As versões que já não são a de agora e continuam à mão, em
     /termos/AAAA-MM-DD e /privacidade/AAAA-MM-DD (worker/src/legal-vista.js:
     paginaLegal): a anterior ainda vale 30 dias para quem já tinha conta. Da
     mais nova para a mais velha, e cada uma só diz o que trocar no texto da
     versão a seguir à dela para dar o seu: pares [o texto da seguinte, o texto
     desta]. Quando a VERSION sobe, junta-se aqui no princípio a que estava, com
     os pares do que mudou, e a ANTERIOR passa a ser ela. O
     testes/legal-privacidade-datas.test.js confere, pelo resumo registado no
     dia, que cada uma dá o texto que se publicou, letra por letra. */
  var li = function (t) { return '<li>' + t + '</li>'; };
  var TROCAS = [
    { versao: '2027-01-01',
      termos: [[topo('termos', ALTERADA_TERMOS, O_QUE_MUDOU_TERMOS), '<b>Em vigor desde 01/01/2027.</b> ']],
      privacidade: [
        [topo('privacidade', ALTERADA, O_QUE_MUDOU), '<b>Em vigor desde 01/01/2027.</b> '],
        [li(REGISTO.dados), ''],
        [li(REGISTO.fim), ''],
        [REGISTO.quem, ''],
        [REGISTO.sino, 'Algumas vêm do registo das ações na aplicação (as quotas, os grupos, os cargos e o que a equipa fez na ' +
          'tua conta), que fica guardado depois disso, para a segurança e para sabermos quem mudou o quê.'],
        [li(REGISTO.prazo) + li(REGISTO.apagar) + li(REGISTO.depois), ''],
        [REGISTO.oposicao, ''],
        [SESSAO, ''],
        [li(PEDIDOS.dados), ''],
        [PEDIDOS.quem, 'escreveste e os erros que a app nos comunicou;'],
        [li(PEDIDOS.prazo), ''],
        [p(PEDIDOS.direitos), ''],
        ['quando ela acaba (depois de 30 dias sem abrires a app)', 'quando ela acaba (ao fim de 30 dias)'],
        ACERTOS.convite, ACERTOS.apagada, ACERTOS.contagens, ACERTOS.visitas, ACERTOS.quadro, ACERTOS.copia,
        [p(ACERTOS.claude[0]), ''],
        [li(ACERTOS.aparelho[0]), ''],
        [li(ACERTOS.erro[0]), ''],
        [li(ACERTOS.apagados[0]), ''],
        [li(ACERTOS.registos[0]), ''],
      ] },
  ];
  var trocar = function (texto, pares) {
    return pares.reduce(function (t, par) { return t.split(par[0]).join(par[1]); }, texto);
  };
  // versão (AAAA-MM-DD) → { termos, privacidade }, o HTML de cada documento nesse dia
  var VERSOES = {};
  TROCAS.reduce(function (seguinte, v) {
    return (VERSOES[v.versao] = { termos: trocar(seguinte.termos, v.termos), privacidade: trocar(seguinte.privacidade, v.privacidade) });
  }, { termos: TERMOS, privacidade: PRIVACIDADE });

  return { version: VERSION, termos: TERMOS, privacidade: PRIVACIDADE, email: EMAIL, operador: OPERADOR,
    mudancas: MUDA, muda: mudaDesde(), mudaDesde: mudaDesde, versoes: VERSOES };
})();
